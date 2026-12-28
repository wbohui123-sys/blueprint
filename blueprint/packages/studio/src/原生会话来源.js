import { execFile } from 'node:child_process'
import { readFile, stat } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { promisify } from 'node:util'
import { Agent按键 } from '../../defaults/src/外部agent/目录.js'
import { 用ACP历史连接 } from '../../defaults/src/外部agent/ACP会话.js'
import { ACP当前模型 } from '../../defaults/src/外部agent/ACP模型.js'
import { 干净环境, 程序位置 } from '../../defaults/src/外部agent/程序.js'
import { 忽略不存在, 目录, 文件状态, 读JSON, 时间Of, 取消息, 文Of, 短标题, 读记录 } from './会话记录.js'

const 执行 = promisify(execFile)
const 字Of = 值 => typeof 值 === 'string' ? 值 : ''
const 有字 = 值 => typeof 值 === 'string' && !!值.trim()
const 聊天角色 = role => role === 'user' || role === 'assistant'
const 行数组 = 值 => Array.isArray(值) ? 值 : []
const 有效历史号 = 值 => 有字(值) && 值.length <= 512 && !/[\x00-\x1f]/.test(值)
const 文本块 = 内容 => 文Of(Array.isArray(内容) ? 内容.filter(块 => !块?.thought && !块?.synthetic && !块?.ignored) : 内容)
const 原生键 = new Set(['trae', 'qoder', 'codeBuddy', 'qwenCode', 'copilot', 'devin', 'openCode'])
export const 有原生历史来源 = key => 原生键.has(key)

async function 项目里的记录(根, 子夹们) {
  const 项目们 = (await 目录(根)).filter(项 => 项.isDirectory() && !项.name.startsWith('.'))
  return (await Promise.all(项目们.flatMap(项 => 子夹们.map(async 子夹 => {
    const 夹 = join(根, 项.name, 子夹)
    return (await 目录(夹)).filter(项 => 项.isFile() && 项.name.endsWith('.jsonl')).map(项 => join(夹, 项.name))
  })))).flat()
}

async function Copilot记录(根) {
  const 项们 = await 目录(根)
  return 项们.flatMap(项 => 项.isDirectory() ? [join(根, 项.name, 'events.jsonl')]
    : 项.isFile() && 项.name.endsWith('.jsonl') ? [join(根, 项.name)] : [])
}

function Qwen文字(行) {
  const 文字块 = 行数组(行.message?.parts).filter(块 => !块?.thought && typeof 块?.text === 'string').map(块 => 块.text)
  if (行.type !== 'user') return 文字块.join('\n')
  const 尾部是钩子 = 文字块.length > 1 &&
    /^<qwen:user-prompt-submit-context>[\s\S]*<\/qwen:user-prompt-submit-context>$/.test(文字块.at(-1).trim())
  const 展示文 = 行.systemPayload?.displayText
  if (typeof 展示文 === 'string' && (typeof 行.systemPayload.hookContext === 'string' || 尾部是钩子)) return 展示文
  return (尾部是钩子 ? 文字块.slice(0, -1) : 文字块).join('\n')
}

function 文件消息(key, 行, 当前模型) {
  if (key === 'copilot') {
    const 项 = 行.data
    if (项?.parentToolCallId || 字Of(项?.source).startsWith('skill-')) return null
    const role = 行.type === 'user.message' ? 'user' : 行.type === 'assistant.message' ? 'assistant' : ''
    return role ? 取消息(role, 文Of(项?.content), 行.timestamp, 项?.model || 当前模型) : null
  }
  const { type, message, subtype } = 行
  if (!聊天角色(type) || 行.isSidechain || 行.isMeta || 行.isSynthetic || 行.parent_tool_use_id) return null
  if (key === 'qwenCode') {
    if (type === 'user' && ['agent_mention', 'agent_message'].includes(subtype)) return null
    return 取消息(type, Qwen文字(行), 行.timestamp, 行.model || message?.model)
  }
  if (message?.role && message.role !== type) return null
  return 取消息(type, 文本块(message?.content), 行.timestamp, message?.model)
}

async function 读会话文件(key, 文件, 状态, 只摘要 = false) {
  const 会话 = { 文件, 原会话: '', title: '', cwd: '', at: 状态.mtimeMs }
  const 消息们 = []
  let 首句 = '', 有消息 = false, 模型
  for await (const 行 of 读记录(文件)) {
    const 会话数据 = 行.data || {}
    会话.原会话 ||= 字Of(行.sessionId || (行.type === 'session.start' ? 会话数据.sessionId : ''))
    会话.cwd ||= 字Of(行.cwd || 会话数据.context?.cwd || 会话数据.cwd)
    if (['session_meta', 'session.start'].includes(行.type)) 会话.title ||= 字Of(会话数据.title)
    if (['custom-title', 'session.title_changed'].includes(行.type) || 行.subtype === 'custom_title')
      会话.title = 字Of(行.customTitle ?? 行.title ?? 会话数据.title) || 会话.title
    if (['session.start', 'session.model_change'].includes(行.type)) 模型 = 会话数据.newModel || 会话数据.model || 模型
    const 消息 = 文件消息(key, 行, 模型)
    if (!有字(消息?.text)) continue
    有消息 = true
    if (消息.role === 'user') 首句 ||= 消息.text
    if (!只摘要) 消息们.push({ ...消息, at: 消息.at || 会话.at })
  }
  if (!有消息) return null
  会话.原会话 ||= key === 'copilot' && basename(文件) === 'events.jsonl' ? basename(dirname(文件)) : basename(文件, '.jsonl')
  const model = 消息们.findLast(项 => 项.role === 'assistant' && 有字(项.model))?.model || 模型
  return { ...会话, title: 会话.title || 短标题(首句), ...(只摘要 ? {} : { 消息们, 设置: model ? { model } : undefined }) }
}

const 文件摘要缓存 = new Map()
async function 文件摘要(key, 文件) {
  const 状态 = await 文件状态(文件)
  if (!状态?.isFile() || !状态.size) return null
  const 缓存键 = JSON.stringify([key, 文件]), 版本 = `${状态.mtimeMs}:${状态.size}`
  const 上次 = 文件摘要缓存.get(缓存键)
  if (上次?.版本 === 版本) return 上次.值
  const 值 = await 读会话文件(key, 文件, 状态, true)
  if (文件摘要缓存.size >= 1500) 文件摘要缓存.delete(文件摘要缓存.keys().next().value)
  文件摘要缓存.set(缓存键, { 版本, 值 })
  return 值
}

async function 文件名单(key, 文件们) {
  const 项们 = []
  for (let i = 0; i < 文件们.length; i += 12) {
    项们.push(...(await Promise.all(文件们.slice(i, i + 12).map(文件 => 文件摘要(key, 文件)))).filter(Boolean))
  }
  return 项们
}

async function 用会话库(文件, 读取) {
  if (!(await 文件状态(文件))?.isFile()) return null
  const db = new DatabaseSync(文件, { readOnly: true })
  try { return 读取(db) }
  finally { db.close() }
}

const Devin时间 = 值 => Number.isFinite(值) && 值 < 1e12 ? 值 * 1000 : 时间Of(值)
function Devin名单(db, 数据库) {
  return db.prepare(`SELECT id, title, working_directory AS cwd, last_activity_at AS at, created_at, model, main_chain_id
    FROM sessions WHERE COALESCE(hidden, 0) = 0 AND EXISTS (SELECT 1 FROM message_nodes WHERE session_id = sessions.id)`).all()
    .map(({ id, at, created_at, ...项 }) => ({ ...项, 原会话: id, 数据库, at: Devin时间(at || created_at) }))
}

function 读Devin(db, 项) {
  const 行们 = db.prepare(`SELECT node_id, parent_node_id, chat_message, created_at
    FROM message_nodes WHERE session_id = ? ORDER BY created_at, row_id`).all(项.原会话)
  const 索引 = new Map(行们.map(行 => [行.node_id, 行]))
  const 活动分支 = []
  let id = 项.main_chain_id
  while (索引.has(id)) {
    const 行 = 索引.get(id)
    索引.delete(id)
    活动分支.push(行)
    id = 行.parent_node_id
  }
  const 消息们 = (活动分支.length ? 活动分支.reverse() : 行们).flatMap(行 => {
    const 文 = 读JSON(行.chat_message)
    if (!聊天角色(文?.role) || !有字(文.content) || (文.role === 'user' && 文.metadata?.is_user_input === false)) return []
    return [取消息(文.role, 文.content, Devin时间(行.created_at), 文.metadata?.generation_model)]
  })
  return { ...项, 消息们, 设置: 项.model ? { model: 项.model } : undefined }
}

function OpenCode名单(db) {
  const 表们 = db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name IN ('session', 'session_v2') ORDER BY name DESC").all()
  return 表们.flatMap(({ name }) => db.prepare(`SELECT id AS 原会话, directory AS cwd, title, time_updated AS at
    FROM ${name} WHERE parent_id IS NULL`).all().map(项 => ({ ...项, 新版: name === 'session_v2' })))
}

function OpenCode消息(info, parts) {
  if (!聊天角色(info?.role)) return []
  const 文 = 文本块(parts)
  return 有字(文) ? [取消息(info.role, 文, info.time?.created, info.modelID || info.model?.modelID)] : []
}

function 读旧OpenCode(db, 项) {
  const 行们 = db.prepare('SELECT id, time_created, data FROM message WHERE session_id = ? ORDER BY time_created, id').all(项.原会话)
  const 取块 = db.prepare('SELECT data FROM part WHERE message_id = ? AND session_id = ? ORDER BY id')
  return 行们.flatMap(行 => {
    const info = 读JSON(行.data)
    return OpenCode消息(info && { ...info, time: { created: 行.time_created } },
      取块.all(行.id, 项.原会话).map(块 => 读JSON(块.data)))
  })
}

function 读新OpenCode(db, 项) {
  const 行们 = db.prepare(`SELECT id, type, time_created, data FROM session_message
    WHERE session_id = ? AND type IN ('user', 'assistant') ORDER BY seq`).all(项.原会话)
  const 有分块表 = db.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'session_part'").get()
  const 取块 = 有分块表 ? db.prepare('SELECT type, data FROM session_part WHERE message_id = ? AND session_id = ? ORDER BY ordinal') : null
  return 行们.flatMap(行 => {
    const data = 读JSON(行.data)
    const 分块 = 取块?.all(行.id, 项.原会话).map(块 => ({ ...读JSON(块.data), type: 块.type }))
    const 文 = 行.type === 'user' ? 字Of(data?.text) : 文本块(分块?.length ? 分块 : data?.content)
    const model = data?.model?.id || data?.model?.modelID
    return 有字(文) ? [取消息(行.type, 文, 行.time_created, model)] : []
  })
}

async function OpenCode命令(参数) {
  const argv = 程序位置('openCode').命令
  const { stdout } = await 执行(argv[0], [...argv.slice(1), ...参数], {
    cwd: tmpdir(), env: { ...干净环境('openCode'), OPENCODE_PURE: '1', OPENCODE_DISABLE_PROJECT_CONFIG: '1' },
    timeout: 8000, maxBuffer: 32 * 1024 * 1024, windowsHide: true,
  })
  return JSON.parse(stdout)
}

function ACP消息收集(项) {
  const 消息们 = [], 编号 = new Map()
  let configOptions
  return {
    更新({ sessionId, update } = {}) {
      if (sessionId !== 项.原会话) return
      if (update?.sessionUpdate === 'config_option_update') configOptions = update.configOptions
      const role = update?.sessionUpdate === 'user_message_chunk' ? 'user'
        : update?.sessionUpdate === 'agent_message_chunk' ? 'assistant' : null
      const text = update?.content?.type === 'text' && update.content.text
      if (!role || typeof text !== 'string' || !text) return
      const id = update.messageId
      const 最后 = 消息们.at(-1)
      const 原 = id ? 编号.get(id) : 最后?.role === role && !最后.id ? 最后 : null
      if (原) 原.text += text
      else {
        const 消息 = { ...取消息(role, text, update.timestamp || 项.at), id }
        消息们.push(消息)
        if (id) 编号.set(id, 消息)
      }
    },
    结果(回) {
      return { ...项, 消息们: 消息们.filter(条 => 有字(条.text)), 设置: ACP当前模型({ ...回, configOptions: 回?.configOptions ?? configOptions }) }
    },
  }
}

async function ACP名单(Agent, 根, 用连接) {
  return 用连接(Agent, undefined, async (连接, 能力) => {
    if (能力.loadSession !== true || !能力.sessionCapabilities?.list) return []
    const 列出 = async 参数 => {
      const 们 = [], 游标们 = new Set()
      let cursor
      do {
        const 回 = await 连接.请('session/list', { ...参数, ...(cursor ? { cursor } : {}) }, 5000)
        们.push(...行数组(回?.sessions))
        游标们.add(cursor)
        cursor = 字Of(回?.nextCursor)
      } while (cursor && !游标们.has(cursor))
      return 们
    }
    // 部分 Agent 需要先给项目路径才能枚举。
    let 会话们 = await 列出({}).catch(error => {
      if (根 && error.code === -32602) return []
      throw error
    })
    if (!会话们.length && 根) 会话们 = await 列出({ cwd: 根 })
    return 会话们.filter(项 => 有效历史号(项?.sessionId)).map(项 => ({
      ACP: true, 原会话: 项.sessionId, title: 字Of(项.title), cwd: 字Of(项.cwd), at: 时间Of(项.updatedAt),
    }))
  })
}

async function 读取ACP(Agent, 项, 用连接) {
  const 收 = ACP消息收集(项)
  return 用连接(Agent, 收.更新, async (连接, 能力, 临时) => {
    if (能力.loadSession !== true) return null
    const 工作区 = isAbsolute(项.cwd) && (await stat(项.cwd).catch(忽略不存在))?.isDirectory()
    const cwd = 工作区 ? 项.cwd : 临时
    const 回 = await 连接.请('session/load', { sessionId: 项.原会话, cwd, mcpServers: [] }, 15000)
    return 收.结果(回)
  })
}

export function 创建原生历史来源({ 根, 已安装, 主目录 = homedir(), 环境 = process.env, 用连接 = 用ACP历史连接,
  OpenCode运行 = OpenCode命令 } = {}) {
  const 数据 = 环境.XDG_DATA_HOME || join(主目录, '.local', 'share')
  const 展开 = 目录 => resolve(根 || 主目录, 目录.replace(/^~(?=[\\/]|$)/, () => 主目录))
  const Agent家 = key => {
    const 项 = Agent按键[key]
    return 展开(环境[项.会话存储变量] || join(主目录, ...项.会话存储))
  }
  const 取Qwen文件 = async () => {
    const 家 = Agent家('qwenCode')
    const 配置 = await readFile(join(家, 'settings.json'), 'utf8').then(读JSON, error => { 忽略不存在(error); return null })
    const 路 = 环境.QWEN_RUNTIME_DIR || 配置?.advanced?.runtimeOutputDir
    const 家们 = [...new Set([路 && 展开(路), 家].filter(Boolean))]
    return (await Promise.all(家们.map(目录 => 项目里的记录(join(目录, 'projects'), ['chats', 'chats/archive'])))).flat()
  }
  const 主存储 = {
    qoder: () => 项目里的记录(环境.QODER_PROJECTS_DIR ? 展开(环境.QODER_PROJECTS_DIR) : join(Agent家('qoder'), 'projects'), ['transcript', '']),
    codeBuddy: () => 项目里的记录(join(Agent家('codeBuddy'), 'projects'), ['']),
    qwenCode: 取Qwen文件,
    copilot: () => Copilot记录(join(Agent家('copilot'), 'session-state')),
  }
  const SQLite名单 = async key => {
    if (key === 'devin') {
      const 基础 = 环境.XDG_DATA_HOME || (process.platform === 'win32' ? 环境.APPDATA || join(主目录, 'AppData', 'Roaming') : 数据)
      const 数据库 = join(基础, 'devin', 'cli', 'sessions.db')
      return await 用会话库(数据库, db => Devin名单(db, 数据库)) || []
    }
    if (key === 'openCode') {
      const 库们 = ['opencode.db', 'opencode-next.db'].map(名 => join(数据, 'opencode', 名))
      const 项们 = (await Promise.all(库们.map(async 数据库 =>
        (await 用会话库(数据库, OpenCode名单) || []).map(项 => ({ ...项, 数据库 }))))).flat()
      if (项们.length) return 项们.sort((a, b) => b.at - a.at || Number(b.新版) - Number(a.新版))
      if (!已安装(key)) return []
      const 结果 = await OpenCode运行(['session', 'list', '--format', 'json'])
      return 行数组(结果).map(项 => ({ 原会话: 项.id, cwd: 项.directory || 项.cwd, title: 项.title, at: 项.updated ?? 项.time?.updated }))
    }
    return []
  }
  return {
    async 名单(key) {
      if (!有原生历史来源(key)) return []
      const 文件们 = Object.hasOwn(主存储, key) ? await 主存储[key]() : null
      const 们 = 文件们 ? await 文件名单(key, 文件们) : await SQLite名单(key)
      if (们.length || !已安装(key)) return 们.filter(项 => 有效历史号(项.原会话))
      return ACP名单(Agent按键[key], 根, 用连接)
    },
    async 读取(key, 项) {
      if (项.ACP) return 读取ACP(Agent按键[key], 项, 用连接)
      if (项.文件) {
        const 状态 = await 文件状态(项.文件)
        return 状态?.isFile() ? 读会话文件(key, 项.文件, 状态) : null
      }
      if (key === 'devin') return 用会话库(项.数据库, db => 读Devin(db, 项))
      if (key !== 'openCode' || !/^ses_[\w-]+$/.test(项.原会话)) return null
      if (项.数据库) {
        const 消息们 = await 用会话库(项.数据库, db => 项.新版 ? 读新OpenCode(db, 项) : 读旧OpenCode(db, 项)).catch(error => {
          if (error.code === 'ERR_SQLITE_ERROR' && /no such (table|column)/.test(error.message)) return null
          throw error
        })
        if (消息们?.length) return { ...项, 消息们 }
      }
      if (!已安装(key)) return null
      // OpenCode 1.x 的 export 在顶层，2.x 在 session 子命令下。
      const 导出 = await OpenCode运行(['session', 'export', 项.原会话]).catch(() => OpenCode运行(['export', 项.原会话]))
      const 消息们 = 行数组(导出?.messages).flatMap(行 => OpenCode消息(行?.info, 行?.parts))
      return { ...项, 消息们 }
    },
  }
}
