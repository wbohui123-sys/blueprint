import { readdir, readFile } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
import { join, basename } from 'node:path'
import { homedir } from 'node:os'
import { createAssistantMessage, createUserMessage } from '@deepseek-ai/dsh-llm'
import { Codex家, 读头 } from '../../defaults/src/外部agent/Codex队员文件.js'
import { 加载ClaudeSDK } from '../../defaults/src/外部agent/程序.js'
import { Agent目录 } from '../../defaults/src/外部agent/目录.js'
import { 本机会话适配, 创建导入环境 } from './本机会话来源.js'

const 页长 = 40
const 会话号格式 = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const 历史文件 = /^rollout-.*\.jsonl$/
const 读JSON = 字 => { try { return JSON.parse(字) } catch { return null } }
const 文Of = 内容 => typeof 内容 === 'string' ? 内容 : (Array.isArray(内容) ? 内容 : [])
  .filter(块 => ['text', 'input_text', 'output_text'].includes(块?.type) && typeof 块.text === 'string')
  .map(块 => 块.text).join('\n')
const 时间Of = 值 => Number.isFinite(值) ? 值 : Date.parse(值)
const 消息 = (role, text, at, model = '', effort = '') => ({ role, text, at: 时间Of(at), model, effort })
const 短标题 = 字 => 字.replace(/\s+/g, ' ').trim().slice(0, 60)
const 是环境提示 = 字 => /^\s*(<environment_context>|# AGENTS\.md instructions)/.test(字)
const Codex内部会话 = 头 => 头.thread_source === 'guardian_review' || 头.thread_source === 'subagent' || 头.source?.subagent != null

async function 目录(路径) {
  try { return await readdir(路径, { withFileTypes: true }) }
  catch (error) { if (error.code === 'ENOENT') return []; throw error }
}

async function Codex文件们(家, 深度 = 3) {
  const 项们 = await 目录(家)
  if (深度 === 0) return 项们.filter(项 => 项.isFile() && 历史文件.test(项.name)).map(项 => join(家, 项.name))
  const 子们 = 项们.filter(项 => 项.isDirectory() && /^\d+$/.test(项.name))
  return (await Promise.all(子们.map(项 => Codex文件们(join(家, 项.name), 深度 - 1)))).flat()
}

async function Codex列表(页, { 指定, 匹配 } = {}) {
  const 家 = Codex家()
  const 文件们 = (await Promise.all([Codex文件们(join(家, 'sessions')), Codex文件们(join(家, 'archived_sessions'), 0)])).flat()
  文件们.sort((a, b) => basename(b).localeCompare(basename(a)))
  const 索引 = new Map()
  const 字 = await readFile(join(家, 'session_index.jsonl'), 'utf8').catch(error => {
    if (error.code === 'ENOENT') return ''
    throw error
  })
  for (const 行 of 字.split('\n')) {
    const 项 = 读JSON(行)
    if (项?.id) 索引.set(项.id, 项)
  }
  const 候选 = [], 已读 = new Set()
  let 命中 = 0
  for (const 文件 of 文件们) {
    if (指定 && !文件.endsWith(`-${指定}.jsonl`)) continue
    const 头 = 读头(文件)
    if (!会话号格式.test(头?.id || '') || (指定 && 头.id !== 指定) || Codex内部会话(头) || 已读.has(头.id)) continue
    已读.add(头.id)
    const 项 = 索引.get(头.id)
    const 会话 = { id: 头.id, title: typeof 项?.thread_name === 'string' ? 项.thread_name.trim() : '', cwd: 头.cwd || '',
      at: 时间Of(项?.updated_at ?? 头.timestamp) || 0, 文件 }
    if (匹配) {
      会话.title ||= await Codex首句标题(文件)
      if (!匹配(会话)) continue
    }
    if (命中++ < 页 * 页长) continue
    候选.push(会话)
    if (指定 || 候选.length > 页长) break
  }
  if (指定 || 匹配) return 候选
  return Promise.all(候选.map(async 项 => 项.title ? 项 : { ...项, title: await Codex首句标题(项.文件) }))
}

async function Codex首句标题(文件) {
  const 流 = createReadStream(文件, { encoding: 'utf8' })
  const 行们 = createInterface({ input: 流, crlfDelay: Infinity })
  try {
    for await (const 行 of 行们) {
      const 记录 = 读JSON(行), 项 = 记录?.payload
      const 字 = 记录?.type === 'event_msg' && 项?.type === 'user_message' ? 文Of(项.message)
        : 记录?.type === 'response_item' && 项?.type === 'message' && 项.role === 'user' ? 文Of(项.content) : ''
      if (字.trim() && !是环境提示(字)) return 短标题(字)
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  } finally { 流.destroy() }
  return ''
}

async function 读Codex(文件) {
  const 流 = createReadStream(文件, { encoding: 'utf8' })
  const 行们 = createInterface({ input: 流, crlfDelay: Infinity })
  const 会话 = [], 备用 = []
  let 设置, provider
  for await (const 行 of 行们) {
    const 记录 = 读JSON(行), 项 = 记录?.payload
    if (!项) continue
    if (记录.type === 'session_meta') provider = 项.model_provider || provider
    if (记录.type === 'turn_context' && typeof 项.model === 'string' && 项.model) {
      const model = (项.model_provider || provider) === 'blueprint_magpie' && !项.model.startsWith('magpie:') ? `magpie:${项.model}` : 项.model
      设置 = { model, effort: 项.effort }
    }
    const 这一条 = (role, text) => {
      const 已用 = role === 'assistant' ? 设置 : null
      return 消息(role, text, 记录.timestamp, 已用?.model, 已用?.effort)
    }
    if (记录.type === 'event_msg' && (项.type === 'user_message' || 项.type === 'agent_message')) {
      const role = 项.type === 'user_message' ? 'user' : 'assistant'
      if (typeof 项.message === 'string' && 项.message.trim()) 会话.push(这一条(role, 项.message))
    } else if (记录.type === 'response_item' && 项.type === 'message' && ['user', 'assistant'].includes(项.role)) {
      const text = 文Of(项.content)
      if (text.trim() && !是环境提示(text)) 备用.push(这一条(项.role, text))
    }
  }
  return { 设置, 消息们: 会话.some(项 => 项.role === 'user') && 会话.some(项 => 项.role === 'assistant') ? 会话 : 备用.length ? 备用 : 会话 }
}

/** Claude SDK 返回经过筛选的消息，原始 JSONL 的档位在同一条消息的外层。 */
async function Claude历史档位(id, uuid) {
  if (!uuid) return ''
  const 根 = join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects')
  for (const 项 of await 目录(根)) {
    if (!项.isDirectory()) continue
    const 流 = createReadStream(join(根, 项.name, `${id}.jsonl`), { encoding: 'utf8' })
    const 行们 = createInterface({ input: 流, crlfDelay: Infinity })
    try {
      for await (const 行 of 行们) {
        const 条 = 读JSON(行)
        if (条?.uuid === uuid && 条.type === 'assistant') return 条.perTurnEffort || 条.effort || ''
      }
    } catch (error) { if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error }
    finally { 流.destroy() }
  }
  return ''
}

const 原生来源 = {
  codex: {
    名: 'Codex',
    列表: (页, 匹配) => Codex列表(页, { 匹配 }),
    async 读取(id) {
      const [项] = await Codex列表(0, { 指定: id })
      if (!项) return null
      return { ...项, ...await 读Codex(项.文件) }
    },
  },
  claudeCode: {
    名: 'Claude Code',
    async 列表(页, 匹配) {
      const { listSessions } = await 加载ClaudeSDK()
      const 起 = 页 * 页长
      if (!匹配) return (await listSessions({ limit: 页长 + 1, offset: 起 })).map(Claude摘要)
      return (await listSessions()).map(Claude摘要).filter(匹配).slice(起, 起 + 页长 + 1)
    },
    async 读取(id) {
      const { getSessionInfo, getSessionMessages } = await 加载ClaudeSDK()
      const 项 = await getSessionInfo(id)
      if (!项) return null
      const 原话们 = (await getSessionMessages(id, 项.cwd ? { dir: 项.cwd } : {}))
        .filter(条 => !条.parent_tool_use_id && ['user', 'assistant'].includes(条.type))
      const 消息们 = 原话们
        .map(条 => 消息(条.type, 文Of(条.message?.content), 条.timestamp, 条.message?.model))
        .filter(条 => 条.text.trim())
      const 最近 = 原话们.findLast(条 => 条.type === 'assistant' && 条.message?.model && 条.message.model !== '<synthetic>')
      const 设置 = 最近 ? { model: 最近.message.model,
        effort: 最近.perTurnEffort || 最近.effort || await Claude历史档位(id, 最近.uuid) } : undefined
      return { ...Claude摘要(项), 消息们, 设置 }
    },
  },
}
const Claude摘要 = 项 => ({ id: 项.sessionId, title: 项.customTitle || 项.summary || '',
  cwd: 项.cwd || '', at: 项.lastModified || 0 })
const 来源们 = new Map(Agent目录.map(Agent => {
  const 原生 = Object.hasOwn(原生来源, Agent.key) ? 原生来源[Agent.key] : null
  return [Agent.key, { 名: Agent.名, 类型: Agent.类型 || '普通', ...(原生 || 本机会话适配(Agent)) }]
}))
const 来源Of = key => {
  const 来源 = 来源们.get(key)
  if (!来源) throw new Error('不支持这个会话来源')
  return 来源
}

export async function 导入来源列表(环境 = 创建导入环境()) {
  const 结果 = await Promise.allSettled([...来源们.entries()].map(async ([key, 来源]) => {
    const 可见 = key === 'dsh' ? !!环境.读取DSH
      : 来源.名单 ? 环境.已安装(key) || (await 来源.名单(环境)).length > 0
      : (await 来源.列表(0, null)).length > 0
    return 可见 ? { key, 名: 来源.名, 范围: 来源.范围 || 'local' } : null
  }))
  return 结果.flatMap(项 => 项.status === 'fulfilled' && 项.value ? [项.value] : [])
}

export async function 外部会话列表(key, 页, 搜索 = '', 环境 = 创建导入环境()) {
  const 规整 = 字 => 字.normalize('NFKC').toLowerCase()
  const 词们 = 规整(搜索).trim().split(/\s+/).filter(Boolean)
  const 匹配 = 词们.length ? ({ title, cwd }) => {
    const 摘要 = 规整(`${title}\n${cwd}`)
    return 词们.every(词 => 摘要.includes(词))
  } : null
  const 来源 = 来源Of(key)
  const 起 = 页 * 页长
  const 们 = 来源.名单
    ? (await 来源.名单(环境)).filter(匹配 || (() => true)).slice(起, 起 + 页长 + 1)
    : await 来源.列表(页, 匹配)
  return { 会话们: 们.slice(0, 页长).map(({ id, title, cwd, at }) => ({ id, title, cwd, at })), 更多: 们.length > 页长 }
}

export async function 读外部会话(key, id, 环境 = 创建导入环境()) {
  const 来源 = 来源Of(key)
  const 编号格式 = 来源.名单 ? /^[\w.:-]{1,200}$/ : 会话号格式
  if (typeof id !== 'string' || !编号格式.test(id)) throw new Error('会话编号无效')
  const 项 = await 来源.读取(id, 环境)
  if (!项) throw new Error('找不到这条外部会话')
  if (!项.消息们.length) throw new Error('这条会话没有可导入的文字')
  const 标题 = 项.title || 项.消息们.find(条 => 条.role === 'user')?.text || 来源.名
  return { ...项, 类型: 来源.类型, 名: 来源.名, 标题: 短标题(标题) || 来源.名 }
}

/** 用 DSH 的消息与 surface 规则生成历史，导入过程不执行这些轮次。 */
export function 外部会话事件(来源, 会话) {
  const 事件 = []
  let turn = 0, step = 0, at = 会话.at, 当前轮 = false
  const 记 = (type, data, surface) => {
    事件.push({ type, data, seq: 事件.length, time: Number.isFinite(at) ? at : Date.now(),
      ...(surface ? { surfaceOp: 'append' } : {}) })
  }
  const 收轮 = () => 记('turn/end', { turn, reason: { kind: step ? 'completed' : 'interrupted' } })
  for (const 条 of 会话.消息们) {
    if (!当前轮 || (条.role === 'user' && step)) {
      if (当前轮) 收轮()
      at = 条.at || at
      turn++
      step = 0
      当前轮 = true
      记('turn/start', { turn })
    }
    at = 条.at || at
    const content = [{ type: 'text', text: 条.text }]
    if (条.role === 'user') {
      记('user/message', createUserMessage({ content, source: { kind: 'user' } }), true)
    } else {
      step++
      记('step/start', { turn, step })
      const message = createAssistantMessage({ content, source: { provider: 条.provider || 来源, model: 条.model || 来源 } })
      记('assistant/message', { turn, step, message, stream: [] }, true)
      记('step/end', { turn, step })
    }
  }
  if (当前轮) 收轮()
  return 事件
}
