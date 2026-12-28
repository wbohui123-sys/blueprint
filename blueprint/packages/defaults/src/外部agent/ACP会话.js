import { randomUUID } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 开信息库, 现在 } from '../内核/库.js'
import { 节点Of, 改外部 } from '../内核/节点.js'
import { 准备节点关系 } from '../看得到.js'
import { 系统临时目录, 隔离命令, 真路径 } from '../隔离.js'
import { Agent按类型 } from './目录.js'
import { 程序位置, 干净环境, 外部范围, 试跑范围, 外部临时目录, PiWindows设置目录, Pi会话根, Pi项目会话目录, Pi桥路径 } from './程序.js'
import { 记对话, 记对话多条 } from './Codex会话.js'
import { 分工MCP, 分工MCP名 } from './分工MCP.js'
import { ACP连接 } from './ACP连接.js'
import { ACP当前模型, ACP配置模型目录, ACP配置模型 } from './ACP模型.js'
import { 外置节点选项, 完成节点选项, 记外置节点选项 } from './节点模型.js'
import { Magpie不经代理 } from './Magpie.js'
import { Pi连接 } from './Pi连接.js'
import { PiMagpie配置 } from './PiMagpie.js'
import { Kimi会话服务参数, Kimi分叉锚, Kimi历史分叉, Kimi账号额度, Kimi额度窗口 } from './KimiCode.js'
import { MiniMax会话服务参数, MiniMax分叉锚, MiniMax历史分叉 } from './MiniMaxCode.js'
import { ZCode启动环境, ZCode分叉参数, ZCode分叉结果, ZCode分叉锚 } from './ZCode.js'
import { WindowsAgent进程 } from './WindowsAgent进程.js'
import { 准备PiWindows配置 } from './PiWindows配置.js'

const 会话服务 = {
  kimiCode: { 参数: Kimi会话服务参数, 分叉: Kimi历史分叉, 锚: (_, 文, 开始) => Kimi分叉锚(文, 开始, Date.now()) },
  miniMaxCode: { 参数: MiniMax会话服务参数, 分叉: MiniMax历史分叉, 锚: MiniMax分叉锚 },
}

// 用量接口有响应即确认了 OAuth，即使账户没有返回额度窗口。其他登录类型留给试跑判断。
let Kimi账号缓存
export function 查Kimi账号(Agent, { 刷新 = false } = {}) {
  if (Kimi账号缓存?.待) return Kimi账号缓存.待
  if (!刷新 && Kimi账号缓存?.截至 > Date.now()) return Promise.resolve(Kimi账号缓存.值)
  const 缓存 = {}
  Kimi账号缓存 = 缓存
  缓存.待 = (async () => {
    let 临时
    try {
      临时 = await mkdtemp(join(tmpdir(), 'Blueprint-Kimi额度-'))
      const { spec } = ACP进程(Agent, 临时, null, { 试跑: true, 参数: Kimi会话服务参数 })
      const 回 = await Kimi账号额度(spec)
      if (回?.kind !== 'ok') return null
      const 窗们 = Kimi额度窗口(回)
      return { 登录: true, 额度: 窗们.length ? { 窗们 } : null }
    } catch { return null }
    finally { if (临时) await rm(临时, { recursive: true, force: true }).catch(() => {}) }
  })().then(值 => {
    缓存.值 = 值
    缓存.截至 = Date.now() + 120_000
    缓存.待 = null
    return 值
  })
  return 缓存.待
}

export async function 读Kimi额度(Agent, 选项) {
  return (await 查Kimi账号(Agent, 选项))?.额度 ?? null
}

const 活着 = new Map(), 听众 = new Set()
const 键 = (根, 编号) => JSON.stringify([根, String(编号)])
const 变了 = () => { for (const fn of 听众) { try { fn() } catch {} } }
export function 听ACP变化(fn) { 听众.add(fn); return () => 听众.delete(fn) }
export const ACP在跑 = (根, 编号) => 活着.has(键(根, 编号))
export const ACP清单 = () => [...活着.values()].map(轮 => ({ 根: 轮.根, id: 轮.编号, pid: 轮.连接?.pid, 起于: 轮.起, 执行者: 轮.Agent.名 }))

function ACP进程(Agent, 根, 编号, { 试跑 = false, 分叉 = false, 目录临时, 参数 = Agent.参数, Magpie = null } = {}) {
  const Pi = Agent.转接 === 'Pi RPC'
  const Windows = process.platform === 'win32'
  if (Pi && !Windows && process.platform !== 'darwin') throw new Error('Pi 节点需要 macOS 或 Windows 的项目沙箱')
  const 节点范围 = 外部范围(根, { 编号 }, Agent.key)
  const 范围 = 试跑 ? { ...试跑范围(根, Agent.key), 写: 节点范围.写 } : 节点范围
  if (试跑 && !Pi) 范围.读.push(...节点范围.读.filter(路径 => 路径 !== 范围.根 && 范围.写.includes(路径)))
  if (目录临时 && 范围.根 !== 目录临时) {
    范围.写 = [目录临时, ...范围.写.filter(路径 => 路径 !== 范围.根)]
    范围.读.push(目录临时)
  }
  if (试跑 && Pi) {
    范围.读.push(真路径(Pi桥路径))
    范围.护.push(Pi会话根())
    范围.写 = 范围.写.filter(路径 => 路径 !== Pi项目会话目录(范围.根))
  }
  const where = 程序位置(Agent.key), 环境 = 干净环境(Agent.key)
  const env = Magpie ? Magpie不经代理(环境) : 环境
  if (Agent.key === 'grok') env.GROK_DISABLE_API_KEY_AUTH = '1'
  if (Agent.key === 'doubaoWork') env.DOUBAO_CLI_NO_UPDATE_CHECK = '1'
  const 加参数 = process.platform === 'darwin' ? [] : (Agent.非Mac隔离参数 || [])
  const MCP = 编号 ? 分工MCP(根, 编号) : null
  let 会话目录, 临时目录, 私有配置
  const 清理 = () => rmSync(临时目录, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
  try {
    if (Windows) {
      临时目录 = mkdtempSync(join(系统临时目录(), Pi ? 'Blueprint-Pi-' : 'Blueprint-ACP-'))
      if (Pi) {
        私有配置 = 准备PiWindows配置(PiWindows设置目录(), 临时目录)
        env.PI_CODING_AGENT_DIR = 私有配置.路径
      }
    }
    if (Pi) {
      会话目录 = 试跑 ? join(临时目录 || 目录临时 || 范围.根, 'Pi试跑会话') : Pi项目会话目录(范围.根)
      mkdirSync(会话目录, { recursive: true, mode: 0o700 })
      加参数.push('--session-dir', 会话目录, '--extension', Pi桥路径)
      delete env.BLUEPRINT_PI_MCP
      delete env.BLUEPRINT_PI_FORK
      delete env.BLUEPRINT_PI_MAGPIE
      if (MCP) env.BLUEPRINT_PI_MCP = JSON.stringify(MCP)
      if (分叉) env.BLUEPRINT_PI_FORK = '1'
      if (Magpie) env.BLUEPRINT_PI_MAGPIE = JSON.stringify(Magpie)
    }
    let spec = 隔离命令({ argv: [...where.命令, ...参数, ...加参数], cwd: 范围.根, env }, 范围)
    if (Agent.key === 'zcode') spec = { ...spec, env: ZCode启动环境(spec.env, 临时目录 || spec.env.TMPDIR || 外部临时目录(范围)) }
    if (Windows) {
      const 可写目录 = Pi ? (试跑 ? [] : [范围.根, 会话目录]) : 范围.写
      for (const 路径 of 可写目录) mkdirSync(路径, { recursive: true })
      spec = {
        ...WindowsAgent进程(spec, { 项目: 范围.根, 可写目录, 临时目录, 写权身份: Agent.key,
          禁写目录: 试跑 ? [] : 范围.禁, 宿主入口: process.argv[1] }),
        退出后: code => {
          try { if (code === 0) 私有配置?.保存续期() } finally { 清理() }
        },
      }
    }
    const mcpServers = MCP ? [{ name: 分工MCP名, command: MCP.command, args: MCP.args,
      env: Object.entries(MCP.env).map(([name, value]) => ({ name, value: String(value) })) }] : []
    return { spec, 会话目录, 项目: { cwd: spec.cwd, mcpServers } }
  } catch (error) {
    if (临时目录) 清理()
    throw error
  }
}

function 起连接(Agent, 根, 编号, 回调, 选项) {
  const { spec, 会话目录, 项目 } = ACP进程(Agent, 根, 编号, 选项)
  const 连接 = 会话目录 ? Pi连接(spec, 回调, 会话目录, 选项?.Magpie) : ACP连接(spec, 回调)
  return { 连接, 项目 }
}

async function 初始化(连接, 时限) {
  const 回 = await 连接.请('initialize', { protocolVersion: 1, clientCapabilities: {}, clientInfo: { name: 'blueprint', version: '1.0' } }, 时限)
  if (回?.protocolVersion !== 1) throw new Error('这个 Agent 的 ACP 协议版本暂不支持')
  return 回
}

async function 认证账号(Agent, 连接, authMethods, 时限) {
  if (!Agent.ACP账号认证 || !authMethods?.length) return null
  // Grok 的 ACP 可以分别选择本机账号和按量 Key。这里沿用它的本机账号。
  if (!authMethods.some(方式 => 方式.id === Agent.ACP账号认证)) {
    throw Object.assign(new Error(`请先登录 ${Agent.名} 账号`), { code: -32000 })
  }
  await 连接.请('authenticate', { methodId: Agent.ACP账号认证, _meta: { headless: true } }, 时限)
  return true
}

async function 握手(Agent, 连接) {
  const { agentCapabilities = {}, authMethods } = await 初始化(连接)
  await 认证账号(Agent, 连接, authMethods)
  return agentCapabilities
}

export async function 用ACP历史连接(Agent, 更新, 读取) {
  const 临时 = await mkdtemp(join(tmpdir(), 'Blueprint-ACP历史-'))
  let 连接
  try {
    const 开 = 起连接(Agent, 临时, null, { 更新 }, { 试跑: true })
    连接 = 开.连接
    const { agentCapabilities = {} } = await 初始化(连接, 5000)
    return await 读取(连接, agentCapabilities, 开.项目.cwd)
  } finally {
    await 连接?.关()
    await rm(临时, { recursive: true, force: true })
  }
}

export async function ACP检查账号(Agent) {
  const 临时 = await mkdtemp(join(tmpdir(), 'Blueprint-Agent登录检测-'))
  let 连接
  try {
    ({ 连接 } = 起连接(Agent, 临时, null, undefined, { 试跑: true }))
    const 时限 = 5000
    const { authMethods } = await 初始化(连接, 时限)
    return await 认证账号(Agent, 连接, authMethods, 时限)
  } finally {
    await 连接?.关()
    await rm(临时, { recursive: true, force: true })
  }
}

async function 开会话(连接, 项目, 能力, 会话, 时限) {
  if (!会话) {
    const 回 = await 连接.请('session/new', 项目, 时限)
    if (typeof 回?.sessionId !== 'string' || !回.sessionId) throw new Error('ACP Agent 没有返回会话 ID')
    return 回
  }
  const 方法 = 能力.sessionCapabilities?.resume ? 'session/resume' : 'session/load'
  if (方法 === 'session/load' && !能力.loadSession) throw new Error('这个 Agent 无法接续保存的会话')
  return { ...(await 连接.请(方法, { sessionId: 会话, ...项目 }, 时限)), sessionId: 会话 }
}

export async function ACP模型目录(Agent, { model, 根 } = {}) {
  const 临时 = await mkdtemp(join(tmpdir(), 'Blueprint-Agent模型-'))
  let 连接
  try {
    let 配置更新
    const Magpie = Agent.转接 === 'Pi RPC' ? await PiMagpie配置(model) : null
    const 开 = 起连接(Agent, 根 || 临时, null, { 更新: params => {
      if (params?.update?.sessionUpdate === 'config_option_update') 配置更新 = params.update.configOptions
    } }, { 试跑: true, Magpie, ...(根 ? { 目录临时: 临时 } : {}) })
    连接 = 开.连接
    const 时限 = 8000
    if (连接.模型目录) {
      const [模型们, 当前] = await Promise.all([
        连接.模型目录(时限), model ? 连接.设模型({ model }, 时限) : 连接.当前模型(时限),
      ])
      return { 模型们, 当前 }
    }
    const 能力 = await 握手(Agent, 连接)
    const 会话 = await 开会话(连接, 开.项目, 能力, null, 时限)
    try {
      const 初始 = 配置更新 ? { ...会话, configOptions: 配置更新 } : 会话
      return ACP配置模型目录(model ? await ACP配置模型(连接, 初始, { model }, 时限) : 初始)
    }
    finally {
      const 参数 = { sessionId: 会话.sessionId }
      if (能力.sessionCapabilities?.close) await 连接.请('session/close', 参数, 1000).catch(() => {})
      if (能力.sessionCapabilities?.delete) await 连接.请('session/delete', 参数, 1000).catch(() => {})
    }
  } finally {
    await 连接?.关()
    await rm(临时, { recursive: true, force: true })
  }
}

export function ACP现场(根, 编号) {
  const 轮 = 活着.get(键(根, 编号))
  if (!轮) return { 条们: [], 权限们: [] }
  const 权限们 = [...轮.权限.values()].map(({ 回, ...选 }) => 选)
  return { 条们: 轮.已写 ? [] : 轮.条们.slice(), 权限们,
    运行进度: { 阶段: 权限们.length ? '授权' : 轮.阶段, 工具名们: [...轮.工具索引.values()].filter(项 => 项.状态 === '执行中').map(项 => 项.名) } }
}

const 工具状态 = new Map([['pending', '待执行'], ['in_progress', '执行中'], ['completed', '完成'], ['failed', '失败']])
function 记过程更新(轮, update) {
  const 步骤 = (类, 内容) => {
    const 最后 = 轮.条们.at(-1)
    if (最后?.类 === 类) return 最后
    const 新 = { at: 现在(), 步骤ID: randomUUID(), 谁: 轮.Agent.key, 类, ...内容 }
    轮.条们.push(新)
    return 新
  }
  switch (update?.sessionUpdate) {
    case 'agent_thought_chunk': 轮.阶段 = '思考'; break
    case 'agent_message_chunk': {
      const 文 = update.content?.text
      if (update.content?.type !== 'text' || typeof 文 !== 'string') break
      if (文) {
        步骤('话', { 文: '' }).文 += 文
        轮.阶段 = '输出'
      } else if (!update.messageId) 轮.阶段 = '输出'
      break
    }
    case 'tool_call':
    case 'tool_call_update': {
      const id = update.toolCallId
      if (typeof id !== 'string' || !id) break
      let 工具 = 轮.工具索引.get(id)
      if (!工具) {
        if (update.sessionUpdate !== 'tool_call') break
        工具 = { 名: '', 状态: '待执行' }
        步骤('工具过程', { 工具们: [] }).工具们.push(工具)
        轮.工具索引.set(id, 工具)
      }
      if (typeof update.title === 'string' && update.title.trim()) 工具.名 = update.title.trim().replace(/\s+/g, ' ').slice(0, 160)
      工具.状态 = 工具状态.get(update.status) || 工具.状态
      const 状态们 = [...轮.工具索引.values()].map(项 => 项.状态)
      if (状态们.includes('执行中')) 轮.阶段 = '工具'
      else if (状态们.includes('待执行')) 轮.阶段 = '等待工具'
      else if (轮.阶段 === '工具' || 轮.阶段 === '等待工具') 轮.阶段 = '等待'
      break
    }
  }
}

export function ACP选择权限(根, 编号, 请求, 选项) {
  const 轮 = 活着.get(键(根, 编号)), 待 = 轮?.权限.get(请求)
  if (!待) throw new Error('这条权限请求已经结束')
  if (选项 != null && !待.options.some(option => option.optionId === 选项)) throw new Error('没有这个权限选项')
  轮.权限.delete(请求)
  待.回(选项 == null ? { outcome: 'cancelled' } : { outcome: 'selected', optionId: 选项 })
}

function 收权限(轮, params, 回) {
  const options = (Array.isArray(params?.options) ? params.options : []).filter(项 =>
    typeof 项?.optionId === 'string' && typeof 项?.name === 'string').map(({ optionId, name, kind }) => ({ optionId, name, kind }))
  if (!options.length || 轮.停止 || 轮.作废) return 回({ outcome: 'cancelled' })
  const id = randomUUID()
  const 工具 = params?.toolCall
  const 详情 = 工具?.rawInput ?? (工具?.content?.length ? 工具.content : null)
  轮.权限.set(id, { id, 标题: String(工具?.title || '需要权限'),
    详情: 详情 == null ? '' : typeof 详情 === 'string' ? 详情.slice(0, 12000) : JSON.stringify(详情, null, 2).slice(0, 12000), options, 回 })
  变了()
}

export function ACP说(根, 编号, 话, { 开场 = '', 谁 = '你', 记成 = null } = {}) {
  编号 = String(编号)
  const 节 = 节点Of(开信息库(根), 编号), Agent = Agent按类型[节?.类型]
  if (Agent?.驱动 !== 'ACP') throw new Error('这个节点没有 ACP Agent')
  const key = 键(根, 编号)
  if (活着.has(key)) throw new Error('这一轮还在进行，完成或暂停后可以继续')
  const 轮 = { 根, 编号, Agent, 原会话: 节.外部?.会话 || null, 会话: null, 起: Date.now(), 开始: 现在(),
    文: '', 锚: null, 权限: new Map(), 停止: '', 作废: false, 已写: false, 连接: null, 阶段: '连接', 条们: [], 工具索引: new Map() }
  let 已绑定 = 轮.原会话, 确认中
  活着.set(key, 轮)
  变了()
  const 库 = 开信息库(根)
  const 改 = fn => {
    const 现 = 节点Of(库, 编号)
    if (!轮.作废 && 现?.类型 === 节.类型 && (现.外部?.会话 || null) === 已绑定) return 改外部(库, 编号, fn)
  }
  const 绑定会话 = () => {
    if (已绑定 !== 轮.会话 && 改(旧 => ({ ...旧, 会话: 轮.会话 }))) 已绑定 = 轮.会话
  }
  const 记实际 = 实际 => {
    轮.实际 = 实际
    改(旧 => ({ ...旧, model: 实际?.model || '', effort: 实际?.effort || '' }))
  }
  // Pi 先分配 ID，写入首条消息后才创建会话文件。先用内存中的 ID 收消息或暂停，
  // 确认文件已经出现才关联版本，让模型校验失败或开工前暂停的节点仍能重新开始。
  const 确认会话 = async () => {
    if (!轮.连接?.会话已保存 || !轮.会话 || 已绑定 === 轮.会话 || 轮.作废) return
    if (await 轮.连接.会话已保存(轮.会话)) 绑定会话()
  }
  const 跑 = async () => {
    let 错, 结束 = 'failed', 停原因 = ''
    let 本轮关系
    try {
      const 选 = 外置节点选项(节)
      if (!选.model) throw new Error('请选择此节点的模型，再开始工作')
      const Magpie = Agent.转接 === 'Pi RPC' ? await PiMagpie配置(选.model) : null
      if (轮.停止 || 轮.作废) return
      const { 连接, 项目 } = 起连接(Agent, 根, 编号, {
        更新: params => {
          const 更新 = params?.update
          const 会话 = 轮.会话 || 轮.原会话
          if (会话 && params?.sessionId !== 会话) return
          if (更新?.sessionUpdate === 'config_option_update' && Array.isArray(更新.configOptions)) {
            轮.配置 = 更新.configOptions
            return
          }
          if (!轮.会话 || 轮.作废) return
          记过程更新(轮, 更新)
          if (更新?.sessionUpdate !== 'agent_message_chunk' || 更新.content?.type !== 'text' || typeof 更新.content.text !== 'string') return
          确认中 ??= 确认会话().catch(() => {})
          轮.文 += 更新.content.text
          const messageId = 更新.messageId ?? 更新._meta?.messageId
          const 锚 = Agent.key === 'zcode' ? ZCode分叉锚(messageId) : Agent.历史分叉 ? messageId : null
          if (typeof 锚 === 'string' && 锚) 轮.锚 = 锚
        },
        权限: (params, 回) => 收权限(轮, params, 回),
      }, { Magpie })
      轮.连接 = 连接
      const 能力 = await 握手(Agent, 连接)
      const 已接 = await 开会话(连接, 项目, 能力, 轮.原会话)
      const 会话 = 已接.sessionId
      if (轮.停止 || 轮.作废) return
      轮.会话 = 会话
      if (!轮.停止 && !轮.作废) {
        if (连接.当前模型) {
          const 目录 = 选.effort ? null : { 模型们: await 连接.模型目录() }
          const 模型 = 完成节点选项(选, 目录)
          const 实际 = await 连接.设模型(模型)
          记外置节点选项(根, 节, 模型)
          记实际(实际)
        } else {
          const 初始 = 轮.配置 ? { ...已接, configOptions: 轮.配置 } : 已接
          const 模型配置 = await ACP配置模型(连接, 初始, { model: 选.model })
          const 模型 = 完成节点选项(选, ACP配置模型目录(模型配置))
          const 配置 = await ACP配置模型(连接, 模型配置, { effort: 模型.effort })
          记外置节点选项(根, 节, 模型)
          轮.配置 = 配置.configOptions
          轮.模型会话 = 配置
          记实际(ACP当前模型(配置))
        }
      }
      if (轮.停止 || 轮.作废) return
      if (!连接.会话已保存) 绑定会话()
      改(旧 => ({ ...旧, state: 'running', startedAt: 轮.开始, endedAt: '', reason: '', stopReason: '' }))
      await 记对话(根, 编号, { 谁, 类: '话', 文: 话, ...记成 })
      if (轮.停止 || 轮.作废) return
      const 首次开场 = 轮.原会话 ? '' : 开场
      本轮关系 = 准备节点关系(根, 编号, { 开场: 首次开场, 会话 })
      const 内容 = [首次开场, 本轮关系.更新, 话].filter(Boolean).join('\n\n')
      const 服务 = 会话服务[Agent.key]
      const 发于 = Date.now()
      轮.阶段 = '等待'
      const 回 = await 连接.请('session/prompt', { sessionId: 会话, prompt: [{ type: 'text', text: 内容 }] }, 30 * 60_000)
      if (服务 && 回?.stopReason === 'end_turn') 轮.锚 = 服务.锚(回, 内容, 发于)
      if (!服务 && !能力.sessionCapabilities?.fork) 轮.锚 = null
      if (轮.模型会话 && 轮.配置 !== 轮.模型会话.configOptions) {
        const 实际 = ACP当前模型({ ...轮.模型会话, configOptions: 轮.配置 })
        if (实际) 记实际(实际)
      }
      停原因 = 回?.stopReason || ''
      结束 = 轮.停止 || 停原因 === 'cancelled' ? 'cancelled' : 停原因 === 'end_turn' ? 'completed' : 'failed'
      if (结束 === 'failed') 错 = new Error(停原因 || 'ACP Agent 没有返回本轮结束原因')
      if (结束 === 'completed' && 能力.sessionCapabilities?.close) {
        await 连接.请('session/close', { sessionId: 会话 }, 3000).catch(() => {})
      }
    } catch (error) { 错 = error }
    finally {
      clearTimeout(轮.停钟)
      轮.阶段 = '保存'
      for (const 工具 of 轮.工具索引.values()) if (工具.状态 === '执行中' || 工具.状态 === '待执行') 工具.状态 = '中断'
      if (轮.停止) 结束 = 'cancelled'
      await 轮.连接?.关()
      try {
        await 确认中
        await 确认会话().catch(() => {})
        if (!轮.作废) {
          const 现 = 节点Of(库, 编号)
          if (!轮.停止 && 结束 === 'completed' && 现?.类型 === 节.类型 && 现.外部?.会话 === 轮.会话) {
            try { 本轮关系?.已送(轮.会话) }
            catch (e) { console.log(`Blueprint ACP ${编号} 的关系送达记录：${e.message}`) }
          }
          await 记对话多条(根, 编号, 轮.条们)
          轮.已写 = true
          if (错 && !轮.停止) await 记对话(根, 编号, { 类: '错', 文: 错.message })
          if (轮.会话 && !轮.作废) await 记对话(根, 编号, { 类: '结束', 状态: 结束,
            用时: Date.now() - 轮.起, ...(结束 === 'completed' ? 轮.实际 : {}),
            ...(轮.锚 && 结束 === 'completed' ? { 分叉锚: 轮.锚 } : {}) })
          改(旧 => ({ ...旧, state: 结束 === 'completed' ? 'done' : 结束 === 'cancelled' ? 'stopped' : 'blocked', endedAt: 现在(),
            reason: 轮.停止 || 错?.message || '', lastReport: 轮.文 }))
        }
      } finally { if (活着.get(key) === 轮) 活着.delete(key); 变了() }
    }
  }
  轮.完成 = 跑().catch(error => console.log('Blueprint ACP ' + 编号 + '：' + error.message))
  return true
}

export async function ACP停(根, 编号, 停因 = '停下') {
  const 轮 = 活着.get(键(根, 编号))
  if (!轮) return false
  if (!轮.停止) {
    轮.停止 = 停因
    for (const 待 of 轮.权限.values()) 待.回({ outcome: 'cancelled' })
    轮.权限.clear()
    if (轮.会话) {
      轮.连接.通知('session/cancel', { sessionId: 轮.会话 })
      轮.停钟 = setTimeout(() => 轮.连接.关(), 3000)
    } else 轮.连接?.关()
  }
  await 轮.完成
  return true
}

export function ACP关(根, 编号) {
  const key = 键(根, 编号), 轮 = 活着.get(key)
  if (!轮) return
  轮.作废 = true
  活着.delete(key)
  轮.连接?.关()
}

export async function ACP试跑(Agent, 根, 话, 模型 = {}) {
  let 文 = '', sessionId
  const Magpie = Agent.转接 === 'Pi RPC' ? await PiMagpie配置(模型.model) : null
  const { 连接, 项目 } = 起连接(Agent, 根, null, {
    更新: params => {
      const 更新 = params?.update
      if (sessionId && params.sessionId === sessionId && 更新?.sessionUpdate === 'agent_message_chunk' && 更新.content?.type === 'text') 文 += 更新.content.text
    },
  }, { 试跑: true, Magpie })
  try {
    const 能力 = await 握手(Agent, 连接)
    if (!能力.loadSession && !能力.sessionCapabilities?.resume) throw new Error('这个 Agent 没有提供可接续的会话')
    const 会话 = await 开会话(连接, 项目, 能力, null)
    sessionId = 会话.sessionId
    if (模型.model || 模型.effort) {
      if (连接.设模型) await 连接.设模型(模型)
      else await ACP配置模型(连接, 会话, 模型)
    }
    const 回 = await 连接.请('session/prompt', { sessionId, prompt: [{ type: 'text', text: 话 }] }, 60_000)
    return { 文, stopReason: 回?.stopReason }
  } finally { await 连接.关() }
}

export async function ACP分叉(根, 母, 锚, 名字, { 用最新, 前缀锚 } = {}) {
  const Agent = Agent按类型[母.类型], sessionId = 母.外部?.会话
  if (!sessionId) throw new Error('母节点还没有 ACP 会话')
  if (!锚 && !用最新) throw new Error('这一轮缺少 Agent 提供的原生分叉位置')
  const 服务 = 会话服务[Agent.key]
  if (锚 && 服务) {
    const { spec } = ACP进程(Agent, 根, null, { 参数: 服务.参数 })
    return 服务.分叉({ spec, sessionId, 锚, 名字, 前缀锚 })
  }
  const { 连接, 项目 } = 起连接(Agent, 根, null, undefined, { 分叉: true })
  try {
    const 能力 = await 握手(Agent, 连接)
    if (!能力.sessionCapabilities?.fork) throw new Error(Agent.名 + ' 当前版本未提供会话分叉')
    if (Agent.key === 'zcode') {
      await 开会话(连接, 项目, 能力, sessionId)
      return ZCode分叉结果(await 连接.请('session/fork', { ...项目, sessionId, ...ZCode分叉参数(锚) }))
    }
    if (锚 && !Agent.历史分叉 && !用最新) throw new Error(Agent.名 + ' 未提供指定轮次的分叉')
    const _meta = 锚 && Agent.历史分叉 ? Agent.历史分叉(锚) : null
    const 回 = await 连接.请('session/fork', { ...项目, sessionId, ...(Agent.转接 === 'Pi RPC' && 名字 ? { title: 名字 } : {}), ...(_meta ? { _meta } : {}) })
    return { 会话: 回?.sessionId, 锚点: 回?.锚点 || new Map(), 末锚: null }
  } finally { await 连接.关() }
}
