import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readdir, readFile, lstat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline'
import { Agent按类型 } from '../../defaults/src/外部agent/目录.js'
import { Pi设置目录, 程序位置 } from '../../defaults/src/外部agent/程序.js'
import { 对话记录相对 } from '../../defaults/src/外部agent/Codex会话.js'
import { 开信息库, 节点们, 现在的会话 } from '../../defaults/src/内核/index.js'
import { Magpie模型提供方 } from '../../defaults/src/外部agent/Magpie.js'

const 忽略不存在 = error => {
  if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error
}
const 目录 = path => readdir(path, { withFileTypes: true }).catch(error => { 忽略不存在(error); return [] })
const 文件状态 = path => lstat(path).catch(忽略不存在)
const 读JSON = text => { try { return JSON.parse(text) } catch { return null } }
const 时间Of = 值 => Number.isFinite(值) ? 值 : Date.parse(值) || 0
const 记录号 = (...部分) => createHash('sha256').update(部分.join('\0')).digest('hex')
const 安全版本 = 号 => String(号).replace(/[^\w.-]/g, '_')
const 取消息 = (role, text, at, model, provider) => ({ role, text, at: 时间Of(at), model, provider })
const 文Of = content => typeof content === 'string' ? content
  : (Array.isArray(content) ? content : []).filter(块 => 块?.type === 'text' && typeof 块.text === 'string').map(块 => 块.text).join('\n')

export function DSH对话消息(事件) {
  return 事件.flatMap(条 => {
    if (条.type === 'user/message' && ['user', 'plugin:blueprint'].includes(条.data?.source?.kind)) {
      const 文 = 文Of(条.data.content)
      return 文.trim() ? [取消息('user', 文, 条.time)] : []
    }
    if (条.type !== 'assistant/message') return []
    const 项 = 条.data?.message, 文 = 文Of(项?.content)
    return 文.trim() ? [取消息('assistant', 文, 条.time, 项.source?.model, 项.source?.provider)] : []
  })
}

export function DSH对话设置(事件, 消息们) {
  const 选 = 事件.findLast(条 => 条.type === 'model/selection' && 条.data?.provider && 条.data?.model)?.data
    || (消息们 ?? DSH对话消息(事件)).findLast(条 => 条.role === 'assistant' && 条.provider && 条.model)
  return 选 && { provider: 选.provider, model: 选.model, reasoningEffort: 选.reasoningEffort }
}

async function* 读记录(文件) {
  const 流 = createReadStream(文件, { encoding: 'utf8' })
  const 行们 = createInterface({ input: 流, crlfDelay: Infinity })
  try {
    for await (const 行 of 行们) { const 记录 = 读JSON(行); if (记录) yield 记录 }
  } catch (error) { 忽略不存在(error) }
  finally { 流.destroy() }
}

export function 本机已安装(key) {
  try { return !!程序位置(key).命令?.length } catch { return false }
}

async function 项目保存的对话(项目根们) {
  const 候选 = await Promise.all((await 项目根们?.() ?? []).map(async cwd => {
    const 库 = 开信息库(cwd)
    if (!库) return []
    return (await Promise.all(节点们(库).map(async 节 => {
      const Agent = Agent按类型[节.类型]
      if (Agent?.驱动 !== 'ACP') return []
      const 现 = 对话记录相对(节.编号), 夹 = join(cwd, dirname(现))
      const 项们 = await 目录(夹)
      return (await Promise.all(项们.filter(项 => 项.isFile() && /^对话(?:-[\w.-]+)?\.jsonl$/.test(项.name)).map(async 项 => {
        const 文件 = join(夹, 项.name), 状态 = await 文件状态(文件)
        if (!状态?.isFile() || !状态.size) return null
        const 原会话 = 项.name === '对话.jsonl' ? 现在的会话(节) : 项.name.slice(3, -6)
        const 版本 = 原会话 ? 安全版本(原会话) : 项.name
        const 当前 = 项.name === '对话.jsonl' ? 节.外部 : null
        const 设置 = 当前 && { model: 当前.model || 当前.模型?.model, effort: 当前.effort || 当前.模型?.effort }
        return { id: 记录号(Agent.key, cwd, 节.编号, 版本), 来源: Agent.key, 原会话, 文件, cwd, title: 节.名字 || '', at: 状态.mtimeMs, 设置 }
      }))).filter(Boolean)
    }))).flat()
  }))
  return 候选.flat()
}

async function 读项目对话(项) {
  const 消息们 = []
  let 设置 = 项.设置
  for await (const 行 of 读记录(项.文件)) {
    if (行.model || 行.effort) 设置 = { model: 行.model || 设置?.model,
      effort: 行.effort || ((!行.model || 行.model === 设置?.model) ? 设置?.effort : undefined) }
    if (行.类 !== '话' || typeof 行.文 !== 'string' || !行.文.trim()) continue
    if (行.谁 === '你' || 行.谁 === 项.来源)
      消息们.push(取消息(行.谁 === '你' ? 'user' : 'assistant', 行.文, 行.at, 行.model))
  }
  return { ...项, 设置, 消息们 }
}

async function Pi文件们(根, 深度 = 3) {
  const 项们 = await 目录(根)
  const 本层 = 项们.filter(项 => 项.isFile() && 项.name.endsWith('.jsonl')).map(项 => join(根, 项.name))
  if (!深度) return 本层
  const 下层 = await Promise.all(项们.filter(项 => 项.isDirectory() && !项.name.startsWith('.')).map(项 => Pi文件们(join(根, 项.name), 深度 - 1)))
  return 本层.concat(...下层)
}

const Pi摘要缓存 = new Map()
async function Pi项目(文件, 模式 = '详情', 状态) {
  let 头, 叶, 标题 = '', 首句 = '', 有话 = false
  const 记录 = new Map()
  for await (const 行 of 读记录(文件)) {
    if (!头) {
      if (行.type !== 'session' || typeof 行.id !== 'string') return null
      头 = 行
      if (模式 === '头') return 头
    } else if (模式 === '详情' && 行.id) { 叶 = 行.id; 记录.set(行.id, 行) }
    else if (模式 === '摘要' && 行.type === 'message' && ['user', 'assistant'].includes(行.message?.role)) {
      const 文 = 文Of(行.message.content).trim()
      有话 ||= !!文
      if (行.message.role === 'user') 首句 ||= 文
    }
    if (行.type === 'session_info' && typeof 行.name === 'string' && 行.name.trim()) 标题 = 行.name.trim()
  }
  if (!头) return null
  const 摘要 = { id: 记录号('pi', 头.id), 原会话: 头.id, cwd: 头.cwd || '',
    at: (状态 ?? await 文件状态(文件))?.mtimeMs || 时间Of(头.timestamp) }
  const 短句 = 文 => 文.replace(/\s+/g, ' ').trim().slice(0, 60)
  if (模式 === '摘要') return 有话 ? { ...摘要, title: 标题 || 短句(首句) } : null
  const 消息们 = []
  const 走过 = new Set()
  let 模型, effort
  while (叶 && !走过.has(叶)) {
    const 行 = 记录.get(叶)
    if (!行) break
    走过.add(叶)
    const 项 = 行.message, 文 = 文Of(项?.content)
    if (!模型 && 行.type === 'model_change' && 行.provider && 行.modelId) 模型 = [行.provider, 行.modelId]
    if (!模型 && 项?.role === 'assistant' && 项.provider && 项.model) 模型 = [项.provider, 项.model]
    if (!effort && 行.type === 'thinking_level_change') effort = 行.thinkingLevel
    if (!effort && 项?.role === 'assistant') effort = 项.thinkingLevel
    if (行.type === 'message' && ['user', 'assistant'].includes(项?.role) && 文.trim())
      消息们.push(取消息(项.role, 文, 项.timestamp ?? 行.timestamp, 项.model))
    叶 = 行.parentId
  }
  消息们.reverse()
  if (!消息们.length) return null
  const model = 模型 ? (模型[0] === Magpie模型提供方 ? `magpie:${模型[1]}` : 模型.join('/')) : ''
  return { ...摘要, title: 标题 || 短句(消息们.find(项 => 项.role === 'user')?.text || ''), 消息们, 设置: { model, effort } }
}

async function Pi摘要(文件) {
  const 状态 = await 文件状态(文件)
  if (!状态?.isFile()) return null
  const 版本 = `${状态.mtimeMs}:${状态.size}`
  const 已有 = Pi摘要缓存.get(文件)
  if (已有?.版本 === 版本) return 已有.摘要
  const 摘要 = await Pi项目(文件, '摘要', 状态)
  if (Pi摘要缓存.size >= 1000) Pi摘要缓存.delete(Pi摘要缓存.keys().next().value)
  Pi摘要缓存.set(文件, { 版本, 摘要 })
  return 摘要
}

async function Kimi项目们(根) {
  const 夹们 = (await 目录(根)).filter(项 => 项.isDirectory() && !项.name.startsWith('.'))
  return (await Promise.all(夹们.map(async 夹 => {
    const 路 = join(根, 夹.name)
    const 项们 = (await 目录(路)).filter(项 => 项.isDirectory() && 项.name.startsWith('session_'))
    return (await Promise.all(项们.map(async 项 => {
      const 夹 = join(路, 项.name), 文件 = join(夹, 'agents', 'main', 'wire.jsonl')
      const 状态 = await 文件状态(文件)
      if (!状态?.isFile() || !状态.size) return null
      const 元数据 = 读JSON(await readFile(join(夹, 'state.json'), 'utf8').catch(error => { 忽略不存在(error); return '' }))
      if (typeof 元数据?.id !== 'string') return null
      return { id: 记录号('kimiCode', 元数据.id), 原会话: 元数据.id, 文件, 日志: join(夹, 'logs', 'kimi-code.log'), cwd: 元数据.cwd || '',
        title: 元数据.title || 元数据.lastPrompt?.replace(/\s+/g, ' ').trim().slice(0, 60) || '', at: 时间Of(元数据.updatedAt) || 状态.mtimeMs }
    }))).filter(Boolean)
  }))).flat()
}

async function 读Kimi(项) {
  const 消息们 = []
  for await (const 行 of 读记录(项.文件)) {
    if (行.type === 'turn.prompt' && 行.origin?.kind === 'user') {
      const 文 = 文Of(行.input)
      if (文.trim()) 消息们.push(取消息('user', 文, 行.time))
    } else if (行.type === 'context.append_message' && 行.message?.role === 'assistant') {
      const 文 = 文Of(行.message.content)
      if (文.trim()) 消息们.push(取消息('assistant', 文, 行.time))
    }
  }
  let 设置
  // 原生 wire 记录只存对话，Kimi 每一步的模型和思考强度在本会话的日志里。
  const 日志 = await readFile(项.日志, 'utf8').catch(error => { 忽略不存在(error); return '' })
  for (const 行 of 日志.split('\n')) {
    if (!/\bINFO\s+llm config\s/.test(行)) continue
    const model = /\bmodelAlias=(\S+)/.exec(行)?.[1] || /\bmodel=(\S+)/.exec(行)?.[1]
    const effort = /\bthinkingEffort=(\S+)/.exec(行)?.[1]
    if (model || effort) 设置 = { model, effort }
  }
  return { ...项, 消息们, 设置 }
}

export function 创建导入环境({ 项目根们, 列出DSH, 读取DSH,
  Pi目录 = join(Pi设置目录(), 'sessions'), Kimi目录 = join(homedir(), '.kimi-code', 'sessions'), 已安装 = 本机已安装 } = {}) {
  let 项目对话
  return { 列出DSH, 读取DSH, Pi目录, Kimi目录, 已安装, 项目对话们: () => 项目对话 ??= 项目保存的对话(项目根们) }
}

export function 本机会话适配(Agent) {
  const key = Agent.key
  if (key === 'dsh') return { 范围: 'dsh', 名单: 环境 => 环境.列出DSH?.() ?? [],
    读取: (id, 环境) => 环境.读取DSH?.(id) }
  const 项目们 = async 环境 => (await 环境.项目对话们()).filter(项 => 项.来源 === key)
  const 原生们 = async 环境 => {
    if (key === 'pi') {
      const 文件们 = await Pi文件们(环境.Pi目录), 们 = []
      for (let i = 0; i < 文件们.length; i += 16) 们.push(...await Promise.all(文件们.slice(i, i + 16).map(Pi摘要)))
      return 们.filter(Boolean)
    }
    if (key === 'kimiCode') return Kimi项目们(环境.Kimi目录)
    return []
  }
  const 有原生 = key === 'pi' || key === 'kimiCode'
  return {
    范围: 有原生 ? 'local-and-blueprint' : 'blueprint',
    async 名单(环境) {
      const [原生, 项目] = await Promise.all([原生们(环境), 项目们(环境)])
      const 原生会话 = new Set(原生.map(项 => 项.原会话))
      return [...new Map(原生.map(项 => [项.id, 项])).values(), ...项目.filter(项 => !原生会话.has(项.原会话))]
        .sort((a, b) => b.at - a.at)
    },
    async 读取(id, 环境) {
      if (key === 'pi') {
        for (const 文件 of await Pi文件们(环境.Pi目录)) {
          const 头 = await Pi项目(文件, '头')
          if (头 && 记录号('pi', 头.id) === id) return Pi项目(文件)
        }
      } else if (key === 'kimiCode') {
        const 项 = (await Kimi项目们(环境.Kimi目录)).find(条 => 条.id === id)
        if (项) {
          const 会话 = await 读Kimi(项)
          if (会话.设置?.model && 会话.设置?.effort) return 会话
          const 项目记录 = (await 项目们(环境)).find(条 => 条.原会话 === 项.原会话)
          if (!项目记录) return 会话
          const 设置 = (await 读项目对话(项目记录)).设置
          return { ...会话, 设置: { model: 会话.设置?.model || 设置?.model, effort: 会话.设置?.effort || 设置?.effort } }
        }
      }
      const 项 = (await 项目们(环境)).find(条 => 条.id === id)
      return 项 ? 读项目对话(项) : null
    },
  }
}
