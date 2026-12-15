import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { JSON行连接 } from './ACP连接.js'
import { ACP模型标识 } from './ACP模型.js'
import { Magpie模型ID } from './Magpie.js'

const 标识有效 = id => typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/.test(id)
const 普通思考档 = ['off', 'minimal', 'low', 'medium', 'high']
const 扩展思考档 = ['xhigh', 'max']
// Pi 的模型对象会显式禁用部分常规档位。扩展档位须由服务商给出映射。
function 思考档Of(模型) {
  if (!模型.reasoning) return ['off']
  const 映射 = 模型.thinkingLevelMap ?? {}
  return [
    ...普通思考档.filter(档 => 映射[档] !== null),
    ...扩展思考档.filter(档 => 映射[档] != null),
  ]
}

function 模型编号Of(模型, Magpie) {
  const { provider, id } = 模型 ?? {}
  if (!ACP模型标识(provider) || provider.includes('/') || !ACP模型标识(id)) return ''
  if (Magpie?.provider === provider) {
    if (模型.baseUrl !== Magpie.config.baseUrl) throw new Error('Pi 没有应用 Blueprint 的 Magpie 网关')
    return Magpie模型ID('magpie:' + id) ? 'magpie:' + id : ''
  }
  const 完整id = provider + '/' + id
  return ACP模型标识(完整id) ? 完整id : ''
}

// Pi RPC 在进程内使用自己的会话模型，对上层提供与 ACP 相同的会话操作。
export function Pi连接(spec, { 更新 = () => {} } = {}, 会话目录, Magpie = null) {
  let sessionId, 回合
  const 线 = JSON行连接(spec, 'Pi', (行, 回) => {
    if (行.type === 'response') return 回(行.id, 行.success ? null : new Error(行.error || 'Pi 请求失败'), 行.data)
    if (!回合) return
    const 事件 = 行.assistantMessageEvent
    const 发更新 = update => 更新({ sessionId, update })
    if (行.type === 'message_update') {
      if (事件?.type === 'thinking_start' || 事件?.type === 'thinking_delta') 发更新({ sessionUpdate: 'agent_thought_chunk' })
      if (事件?.type === 'text_start' || 事件?.type === 'text_delta') 发更新({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 事件.delta || '' } })
    }
    if (行.type === 'tool_execution_start' && typeof 行.toolCallId === 'string' && typeof 行.toolName === 'string') {
      发更新({ sessionUpdate: 'tool_call', toolCallId: 行.toolCallId, title: 行.toolName, status: 'in_progress' })
    }
    if (行.type === 'tool_execution_end' && typeof 行.toolCallId === 'string') {
      发更新({ sessionUpdate: 'tool_call_update', toolCallId: 行.toolCallId, status: 行.isError ? 'failed' : 'completed' })
    }
    if (行.type === 'agent_end') {
      const 最后一条 = 行.messages?.findLast(条 => 条.role === 'assistant')
      回合.错误 = 最后一条?.stopReason === 'error' ? new Error(最后一条.errorMessage || 'Pi 模型运行失败') : null
      回合.停因 = 最后一条?.stopReason === 'length' ? 'max_tokens' : 最后一条?.stopReason === 'aborted' ? 'cancelled' : 'end_turn'
    }
    if (行.type === 'agent_settled') 回合.完(行.aborted ? { stopReason: 'cancelled' }
      : { stopReason: 回合.停因 || 'end_turn', error: 回合.错误 })
  }, error => 回合?.完({ error }))
  const 请Pi = (type, 参数, 时限) => 线.请({ type, ...参数 }, type, 时限)
  const 当前模型 = async 时限 => {
    const 状态 = await 请Pi('get_state', {}, 时限)
    const model = 模型编号Of(状态?.model, Magpie)
    return model ? { model, effort: ACP模型标识(状态?.thinkingLevel) ? 状态.thinkingLevel : '' } : null
  }
  const 模型目录 = async 时限 => {
    const { models } = await 请Pi('get_available_models', {}, 时限)
    const 目录 = new Map()
    for (const 模型 of Array.isArray(models) ? models : []) {
      const 完整id = 模型编号Of(模型, Magpie)
      if (完整id && !目录.has(完整id)) 目录.set(完整id, {
        id: 完整id, provider: 模型.provider,
        名字: (typeof 模型.name === 'string' && 模型.name.trim() ? 模型.name : 模型.id) + ' · ' + 模型.provider,
        档们: 思考档Of(模型),
      })
    }
    return [...目录.values()]
  }
  const 设模型 = async ({ provider, model, effort }, 时限) => {
    const MagpieID = Magpie模型ID(model)
    if (MagpieID && !effort) effort = 'off'
    if (provider && model && !MagpieID && !model.startsWith(provider + '/')) model = provider + '/' + model
    const 原来 = await 当前模型(时限)
    const 换模型 = !!model && model !== 原来?.model
    if (换模型) {
      if (MagpieID) {
        if (!Magpie) throw new Error('Pi 的 Magpie 网关还没有加载')
        await 请Pi('set_model', { provider: Magpie.provider, modelId: MagpieID }, 时限)
      } else {
        const 分割 = ACP模型标识(model) ? model.indexOf('/') : -1
        if (分割 < 1 || 分割 === model.length - 1) throw new Error('Pi 模型需要服务商和模型编号')
        await 请Pi('set_model', { provider: model.slice(0, 分割), modelId: model.slice(分割 + 1) }, 时限)
      }
    }
    const 换思考档 = !!effort && (换模型 || effort !== 原来?.effort)
    if (换思考档) {
      const { levels } = await 请Pi('get_available_thinking_levels', {}, 时限)
      if (!levels?.includes(effort)) throw new Error('所选 Pi 模型不提供此思考强度')
      await 请Pi('set_thinking_level', { level: effort }, 时限)
    }
    const 实际 = 换模型 || 换思考档 ? await 当前模型(时限) : 原来
    if ((model && model !== 实际?.model) || (effort && effort !== 实际?.effort)) throw new Error('Pi 没有应用所选的模型或思考强度')
    return 实际
  }
  const 取会话 = async () => {
    const 状态 = await 请Pi('get_state')
    if (!标识有效(状态?.sessionId)) throw new Error('Pi 没有返回会话 ID')
    sessionId = 状态.sessionId
    return { sessionId }
  }
  const 会话文件Of = async id => {
    if (!标识有效(id)) throw new Error('Pi 会话 ID 无效')
    const 文件们 = await readdir(会话目录, { withFileTypes: true })
    const 文件 = 文件们.find(项 => 项.isFile() && 项.name.endsWith('_' + id + '.jsonl'))
    return 文件 ? join(会话目录, 文件.name) : null
  }
  const 接会话 = async id => {
    const 文件 = await 会话文件Of(id)
    if (!文件) throw new Error('找不到 Pi 会话，请检查会话文件')
    const 回 = await 请Pi('switch_session', { sessionPath: 文件 })
    if (回?.cancelled || (await 取会话()).sessionId !== id) throw new Error('Pi 未接上原来的会话')
    return { sessionId }
  }
  const 发话 = async (params, 时限) => {
    let 完
    const 等结果 = new Promise(resolve => { 完 = resolve })
    回合 = { 完 }
    const 钟 = setTimeout(() => 完({ error: new Error('Pi 本轮响应超时') }), 时限)
    try {
      const 回 = await 请Pi('prompt', { message: params.prompt.map(块 => 块.text).join('\n\n') }, Math.min(时限, 30_000))
      if (回?.disposition === 'handled') return { stopReason: 'end_turn' }
      const 结果 = await 等结果
      if (结果.error) throw 结果.error
      if (结果.stopReason === 'end_turn') {
        const { leafId } = await 请Pi('get_entries')
        if (标识有效(leafId)) 更新({ sessionId, update: { sessionUpdate: 'agent_message_chunk', messageId: leafId, content: { type: 'text', text: '' } } })
      }
      return 结果
    } finally { clearTimeout(钟); 回合 = null }
  }
  const 分叉 = async params => {
    const 母 = params.sessionId, 锚 = params._meta?.messageId
    await 接会话(母)
    if (锚) {
      if (!标识有效(锚)) throw new Error('Pi 的分叉位置无效')
      const { commands } = await 请Pi('get_commands')
      if (!commands?.some(项 => 项.name === 'blueprint-fork' && 项.source === 'extension')) throw new Error('Pi 没有加载 Blueprint 的历史分叉功能')
      const 回 = await 请Pi('prompt', { message: '/blueprint-fork ' + 锚 })
      if (回?.disposition !== 'handled') throw new Error('Pi 未执行历史分叉')
    } else {
      const 回 = await 请Pi('clone')
      if (回?.cancelled) throw new Error('Pi 取消了分叉')
    }
    const 子 = await 取会话()
    if (子.sessionId === 母) throw new Error('Pi 没有生成独立的分支会话')
    const { entries, leafId } = await 请Pi('get_entries')
    if (锚 && leafId !== 锚) throw new Error('Pi 分支没有落在所选轮次')
    if (params.title) await 请Pi('set_session_name', { name: params.title })
    return { ...子, 锚点: new Map(entries.map(({ id }) => [id, id])) }
  }
  const 请 = async (method, params, 时限 = 30_000) => {
    switch (method) {
      case 'initialize':
        await 取会话()
        await 请Pi('get_entries').catch(error => {
          if (/unknown command|not supported/i.test(error.message)) throw new Error('当前 Pi 版本缺少历史会话接口，请更新 Pi')
          throw error
        })
        return { protocolVersion: 1, agentCapabilities: { sessionCapabilities: { resume: {}, fork: {} } } }
      case 'session/new': return 取会话()
      case 'session/resume': return 接会话(params.sessionId)
      case 'session/prompt': return 发话(params, 时限)
      case 'session/fork': return 分叉(params)
      default: throw new Error('Pi 不支持 ' + method)
    }
  }
  return {
    请, 模型目录, 当前模型, 设模型,
    会话已保存: async id => !!(await 会话文件Of(id)),
    通知: method => { if (method === 'session/cancel') void 请Pi('abort', {}, 3000).catch(() => {}) },
    关: 线.关,
    get pid() { return 线.pid },
  }
}
