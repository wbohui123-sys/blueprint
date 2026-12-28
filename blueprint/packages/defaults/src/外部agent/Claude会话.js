/**
 * Claude Code 节点的会话（11-26 用户：「Claude Code 节点也照这个做」——照 Codex会话.js 那套对话流）。
 * 原来用一次性的 `claude -p <话>`：闷头做完、进程退出，中途插不进话，下次也不记得上次（还带着 --no-session-persistence）。
 * 现在用它的流式输入（`--input-format stream-json`，和 Claude Agent SDK 一样，一行一条）：
 * - 一个节点一条 Claude Code 会话，会话号（它自己报的 session_id）记在节点表「外部」的 `会话`；下次开 `--resume` 接上。
 * - 用户说话（`Claude说`）：没在做就起程序、送这句；在做就把这句写进它的输入，它排着做（这一轮里或接着下一轮）。
 * - 第一次开这条会话时，话前面带上 Blueprint 的【开场】；之后只送用户的话。
 * - 暂停（`Claude停`）：送 interrupt（连排着的一起取消），会话留着，下次接着。
 * - 程序只在做的时候开着（和 Codex 一样，11-26）：它报这一轮的结果（result）就关上输入，排着的话它做完自己退出；
 *   输入关了以后才到的话先记着，等它退了用 --resume 再起一次送过去。
 * - 做完：最后那段话有问号挂「待回答」，没有挂「待确认」（构 181）；出错照 外部worker 的 分类 说原因（登录、额度、模型……）。
 * - 对话记在 `系统文档/外部run/<编号>/对话.jsonl`（和 Codex 同一个格式，谁＝'claude'），对话页照它画。
 * 套着和节点一样的边界（外部范围），~/.claude 整个放行写（会话要落在那里才接得上）；Claude Code 会话也会出现在用户的 Claude Code 历史里。
 *
 * 队员（11-27 用户：「Claude Code 的队员也一起上图」「规则逻辑他们原本什么逻辑就是什么逻辑」）：工具里加上 Claude Code 自己的 Agent，
 * 它开的子 agent（task_started）记进内核的队员表（编号 N5.1），带 --forward-subagent-text 把队员的整段对话也转出来，记在 `外部run/<队员编号>/对话.jsonl`。
 * 卡上暂停一个队员送 stop_task；开始、说话照 Claude Code 原本的规矩只能经带它的节点：把话送给带队的，由它接着安排。
 */
import { spawn } from 'node:child_process'
import { 关进程树 } from './关进程树.js'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { homedir, tmpdir } from 'node:os'
import { 开信息库 } from '../内核/库.js'
import { 节点Of, 改外部 } from '../内核/节点.js'
import { 待你的, 放收件, 改收件类 } from '../内核/收件.js'
import { 隔离命令 } from '../隔离.js'
import { 喊 } from '../会话事件.js'
import { 安全名, 安全Agent模型名, 启动参数Of, 执行者们 } from './开关.js'
import { 程序位置, 干净环境, 外部范围, 外部环境, 加载ClaudeSDK } from './程序.js'
import { JSON行连接 } from './ACP连接.js'
import { ClaudeWindows进程 } from './ClaudeWindows沙箱.js'
import { Claude的分工MCP参数 } from './分工MCP.js'
import { 记对话, 读对话 } from './Codex会话.js'
import { 分类 } from './外部worker.js'
import { 记Claude额度事件 } from './Claude额度.js'
import { 记队员, 记队员结束 } from '../内核/队员.js'
import { 回纸条们 } from '../内核/纸条.js'
import { 记一轮 } from '../记忆/流水.js'
import { 记快照 } from '../快照.js'
import { 准备节点关系 } from '../看得到.js'
import { 外置节点选项, 完成节点选项, 记外置节点选项 } from './节点模型.js'
import { MagpieClaude环境, Magpie模型ID, Magpie运行模型, Magpie模型档 } from './Magpie.js'
import { 建原生运行进度, 接正文分片, 原生运行现场 } from './原生运行进度.js'

/** 时限（测试改小）：暂停以后多久还没退就强关。 */
export const Claude会话设置 = { 停等: 5_000 }

const 会话们 = new Map(), 起中 = new Map()
const 键 = (根, 编号) => `${根}#${编号}`
const 库Of = 根 => 开信息库(根)
const 改 = (根, 编号, 改法) => { const 库 = 库Of(根); return 库 && 节点Of(库, 编号) ? 改外部(库, 编号, 改法) : null }

const 听众 = new Set()
function 变了() { for (const fn of 听众) { try { fn() } catch { /* 听的人自己的错 */ } } }
export function 听Claude变化(fn) { 听众.add(fn); return () => 听众.delete(fn) }

export const 读Claude对话 = 读对话

/** SDK 复制持久化会话，并回填它为分支消息分配的新 UUID。 */
export async function Claude分叉(根, 母, 轮, 名字, { 末句, 用最新 } = {}) {
  const 会话 = 母.外部?.会话
  if (!会话) throw new Error('母节点没有 Claude Code 会话')
  const { forkSession, getSessionMessages } = await 加载ClaudeSDK()
  const dir = 外部范围(根, 母, 'claudeCode').根
  const 旧 = await getSessionMessages(会话, { dir })
  const 匹配 = 轮 ? [] : 旧.filter(m => m.type === 'assistant' && 末句 && Array.isArray(m.message?.content)
    && m.message.content.some(块 => 块.type === 'text' && 块.text?.trim() === 末句))
  const 截 = 轮 ? 旧.findIndex(m => m.uuid === 轮)
    : 匹配.length === 1 ? 旧.indexOf(匹配[0]) : 用最新 ? 旧.findLastIndex(m => m.type === 'assistant') : -1
  if (截 < 0) throw new Error('Claude Code 找不到可分叉的已完成轮次')
  const { sessionId } = await forkSession(会话, { dir, upToMessageId: 旧[截].uuid, title: 名字 })
  if (!sessionId || sessionId === 会话) throw new Error('Claude Code 没有返回独立的分支会话')
  const 新 = await getSessionMessages(sessionId, { dir })
  if (新.length !== 截 + 1) throw new Error('Claude Code 没有在所选轮次分叉')
  return { 会话: sessionId, 末锚: 新.at(-1).uuid, 锚点: new Map(旧.slice(0, 截 + 1).map((m, i) => [m.uuid, 新[i].uuid])) }
}

function Claude命令(根, 编号, 参数, { 保存会话 = true } = {}) {
  const where = 程序位置('claudeCode'), 范围 = 外部范围(根, { 编号 }, 'claudeCode')
  范围.写 = [...范围.写, process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude')]
  const argv = [...where.命令, '-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose',
    '--setting-sources', 'project', '--strict-mcp-config', ...参数]
  const spec = 隔离命令({ argv, cwd: 范围.根, env: 干净环境() }, 范围)
  if (process.platform === 'win32') return ClaudeWindows进程(spec, 范围, { 保存会话 })
  spec.env = 外部环境('claudeCode', spec.env)
  return spec
}

const Claude请求 = subtype => ({ type: 'control_request', request: { subtype } })
const Claude实际 = applied => typeof applied?.model === 'string' && applied.model
  ? { model: applied.model, effort: typeof applied.effort === 'string' ? applied.effort : '' } : null

/** 仅初始化并读程序实际应用的设置，不发送用户消息。 */
export async function 查Claude模型({ 根, 设置 } = {}) {
  const 临时 = await mkdtemp(join(tmpdir(), 'Blueprint-Claude模型-'))
  let 线, spec
  try {
    spec = Claude命令(根 || 临时, null, ['--no-session-persistence', ...启动参数Of('claudeCode', 设置)], { 保存会话: false })
    if (process.platform !== 'win32') Object.assign(spec.env, { TMPDIR: 临时, TMP: 临时, TEMP: 临时, CLAUDE_CODE_TMPDIR: 临时 })
    spec.env = await MagpieClaude环境(设置?.model, spec.env)
    线 = JSON行连接(spec, 'Claude Code', (m, 回) => {
      if (m.type !== 'control_response') return
      const r = m.response
      回(Number(r?.request_id), r?.subtype === 'success' ? null : new Error(r?.error || 'Claude Code 无法读取模型设置'), r?.response)
    }, undefined, (消息, id) => ({ ...消息, request_id: String(id) }))
    const 初始 = await 线.请(Claude请求('initialize'), 'Claude Code 初始化', 6000)
    const 已用 = await 线.请(Claude请求('get_settings'), 'Claude Code 模型设置', 3000).catch(() => null)
    const 实际 = Claude实际(已用?.applied), 网关模型 = Magpie模型ID(设置?.model)
    const 当前 = 网关模型 ? (实际?.model === 网关模型 ? { ...实际, model: 设置.model } : null) : 实际
    const 模型们 = new Map()
    for (const 行 of 初始?.models || []) {
      const id = 行.resolvedModel || 行.value
      if (行.value === 'default' || typeof id !== 'string' || !安全Agent模型名('claudeCode', id) || 模型们.has(id)) continue
      const 档们 = Array.isArray(行.supportedEffortLevels) ? 行.supportedEffortLevels.filter(档 => typeof 档 === 'string' && 安全名.test(档)) : undefined
      模型们.set(id, { id, 名字: 行.displayName || id, 档们,
        ...(档们?.includes(行.defaultEffort) ? { 默认档: 行.defaultEffort } : {}) })
    }
    if (当前 && !模型们.has(当前.model)) {
      const 默认 = 初始?.models?.find(行 => 行.resolvedModel === 当前.model)
      模型们.set(当前.model, { id: 当前.model, 名字: 当前.model, 档们: 默认?.supportedEffortLevels })
    }
    return { 模型们: [...模型们.values()], 当前 }
  } finally {
    if (线) await 线.关()
    else spec?.退出后?.()
    await rm(临时, { recursive: true, force: true })
  }
}

/** 起程序：带着会话号就 --resume。 */
async function 起程序(根, 编号, 会话号, 模型) {
  const spec = Claude命令(根, 编号, ['--include-partial-messages', '--permission-mode', 'bypassPermissions', ...Claude的分工MCP参数(根, 编号),
    '--disable-slash-commands', '--tools', 'Bash,Read,Edit,Write,Glob,Grep,Agent', '--forward-subagent-text', ...启动参数Of('claudeCode', 模型),
    ...(会话号 ? ['--resume', 会话号] : [])])
  let child
  try {
    const env = await MagpieClaude环境(模型.model, spec.env)
    child = spawn(spec.argv[0], spec.argv.slice(1), { cwd: spec.cwd, env, stdio: ['pipe', 'pipe', 'pipe'],
      detached: process.platform !== 'win32', windowsHide: true })
    await new Promise((ok, bad) => { child.once('spawn', ok); child.once('error', bad) })
  } catch (error) {
    spec.退出后?.()
    throw error
  }
  if (spec.退出后) child.once('close', () => {
    try { spec.退出后() } catch (error) { 喊(`Claude Code 节点 ${编号} 清理临时目录出错`, error) }
  })
  const 会 = { 根, 编号, child, 空间: spec.cwd, 会话号, 收口: false, 后话: [], 最后说: '', 末果: null, 停因: null, 错尾: '', 用了: new Map(),
    起于: Date.now(), 队: Promise.resolve(), 号: 0, 子们: new Map(), 开子的: new Map(), 实际: null,
    Magpie模型: Magpie模型ID(模型.model) ? 模型.model : '', 进度: 建原生运行进度(), 流消息: '' }
  let 缓 = ''
  child.stdout.setEncoding('utf8')
  child.stdout.on('data', 块 => { 缓 += 块; let i; while ((i = 缓.indexOf('\n')) >= 0) { 收(会, 缓.slice(0, i)); 缓 = 缓.slice(i + 1) } })
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', 块 => { 会.错尾 = (会.错尾 + 块).slice(-4000) })
  child.once('close', code => { if (缓.trim()) 收(会, 缓); 会.队 = 会.队.then(() => 退了(会, code)).catch(error => 喊(`Claude Code 节点 ${编号} 收尾出错`, error)) })
  child.stdin.on('error', () => { /* 它退了还在写 */ })
  写(会, { ...Claude请求('initialize'), request_id: `bp-${++会.号}` })
  会.设置请求 = `bp-${++会.号}`
  写(会, { ...Claude请求('get_settings'), request_id: 会.设置请求 })
  return 会
}

const 写 = (会, 行) => { try { 会.child.stdin.write(JSON.stringify(行) + '\n'); return true } catch { return false } }

async function 送话(会, 文, 开场 = '') {
  const 会话 = 会.会话号
  const 关系 = 准备节点关系(会.根, 会.编号, { 开场, 会话 })
  const 文本 = [开场, 关系.更新, 文].filter(Boolean).join('\n\n')
  const 行 = { type: 'user', message: { role: 'user', content: [{ type: 'text', text: 文本 }] }, parent_tool_use_id: null, session_id: 会话 || '' }
  const 送了 = await new Promise(回 => {
    try { 会.child.stdin.write(JSON.stringify(行) + '\n', 错 => 回(!错)) }
    catch { 回(false) }
  })
  if (送了 && (开场 || 关系.更新)) {
    const 线程 = 会.会话号 || 会话
    if (线程) 关系.已送(线程)
    else 会.关系待记 = 关系.已送
  }
  return 送了
}

function 收(会, 行) {
  if (!行.trim()) return
  let m
  try { m = JSON.parse(行) } catch { return }
  // 一条一条排着处理：记录要照它发来的先后写。
  会.队 = 会.队.then(() => 一步(会, m)).catch(error => 喊(`Claude Code 节点 ${会.编号} 记录出错`, error))
}

const 刚才 = (会, 文) => 改(会.根, 会.编号, e => ({ ...e, last: { at: new Date().toISOString(), 文: String(文).slice(0, 120) } }))
const 相对 = (会, p) => { const s = String(p || ''); return s.startsWith(`${会.空间}/`) ? s.slice(会.空间.length + 1) : s }
const 改文件工具 = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])

/** 队员（11-27）：Claude Code 开的子 agent。task_id 是它的会话号（stop_task 用），tool_use_id 认它转出来的话（parent_tool_use_id）。 */
const 子按工具 = (会, 工具号) => 工具号 ? [...会.子们.values()].find(子 => 子.工具 === 工具号) || null : null
function 认子(会, m) {
  if (!m.task_id || m.ambient || m.skip_transcript || (m.task_type && m.task_type !== 'local_agent' && !m.subagent_type)) return null
  if (会.子们.has(m.task_id)) return 会.子们.get(m.task_id)
  const 库 = 库Of(会.根)
  if (!库) return null
  const 父子 = 子按工具(会, 会.开子的.get(m.tool_use_id))
  const 编号 = 记队员(库, { 父: 父子?.编号 || 会.编号, 会话: m.task_id, 由: 'claude-code', 名字: String(m.description || m.subagent_type || '').slice(0, 60), ...(!父子 && 会.会话号 ? { 版: 会.会话号 } : {}) })
  const 子 = { 编号, 工具: m.tool_use_id || null, 在做: true }
  会.子们.set(m.task_id, 子)
  return 子
}
function 子收尾(会, 子, 结束) {
  if (!子.在做) return
  子.在做 = false
  const 库 = 库Of(会.根)
  if (库) 记队员结束(库, [...会.子们].find(([, 别]) => 别 === 子)?.[0], 结束)
}

function Claude流事件(会, 事件) {
  if (!事件) return
  if (事件.type === 'message_start') { 会.流消息 = 事件.message?.id || ''; 会.进度.阶段 = '等待'; return }
  if (事件.type === 'content_block_start') {
    const 块 = 事件.content_block
    if (['thinking', 'redacted_thinking'].includes(块?.type)) 会.进度.阶段 = '思考'
    if (块?.type === 'text' && 会.流消息) 接正文分片(会.进度, 'claude', `${会.流消息}:${事件.index}`, 块.text ?? '')
    if (块?.type === 'tool_use') 会.进度.阶段 = '等待工具'
  }
  if (事件.type === 'content_block_delta') {
    if (事件.delta?.type === 'thinking_delta') 会.进度.阶段 = '思考'
    if (事件.delta?.type === 'text_delta' && 会.流消息) 接正文分片(会.进度, 'claude', `${会.流消息}:${事件.index}`, 事件.delta.text)
  }
}

/** 一条 assistant／user 消息记进这一块（节点或队员）的对话。`头`：是带队的节点自己（只有它改"刚才"、记最后一段话）。 */
async function 记消息(会, 编号, m, 头) {
  const { 根 } = 会
  if (m.type === 'assistant') {
    for (const 块 of m.message?.content || []) {
      if (块.type === 'text' && String(块.text || '').trim()) {
        const 消息id = m.message.id || 会.流消息
        const 已显示 = 头 && 消息id ? [...会.进度.正文].find(([id, 条]) => id.startsWith(消息id + ':') && 块.text.startsWith(条.文)) : null
        if (头) 会.最后说 = 块.text
        await 记对话(根, 编号, { 谁: 'claude', 类: '话', 文: 块.text, ...(已显示 ? { 步骤ID: 已显示[1].步骤ID } : {}) })
        if (已显示) 会.进度.正文.delete(已显示[0])
        if (头) 刚才(会, 块.text)
        变了()
      }
      else if (块.type === 'tool_use') {
        if (头 && 块.id && typeof 块.name === 'string') 会.进度.工具.set(块.id, 块.name)
        if (块.name === 'Agent' || 块.name === 'Task') 会.开子的.set(块.id, m.parent_tool_use_id || null)
        if (块.name === 'Bash') 会.用了.set(块.id, String(块.input?.command || ''))
        else if (改文件工具.has(块.name) && (块.input?.file_path || 块.input?.notebook_path)) {
          const 路径 = 相对(会, 块.input.file_path || 块.input.notebook_path)
          await 记对话(根, 编号, { 谁: 'claude', 类: '改文件', 文件们: [{ 路径, 改法: 块.name === 'Write' ? 'write' : 'update' }] })
          if (头) 刚才(会, `改 ${路径}`)
        }
      }
    }
    return
  }
  for (const 块 of m.message?.content || []) {
    if (块.type !== 'tool_result') continue
    if (头 && 会.进度.工具.delete(块.tool_use_id) && !会.进度.工具.size) 会.进度.阶段 = '等待'
    if (!会.用了.has(块.tool_use_id)) continue
    const 命令 = 会.用了.get(块.tool_use_id)
    会.用了.delete(块.tool_use_id)
    await 记对话(根, 编号, { 谁: 'claude', 类: '命令', 文: 命令, 码: 块.is_error ? '出错' : 0 })
    if (头) 刚才(会, `跑 ${命令}`)
  }
}

async function 一步(会, m) {
  const { 根, 编号 } = 会
  if (会.关掉) return
  if (m.type === 'stream_event') { if (!m.parent_tool_use_id) Claude流事件(会, m.event); return }
  if (m.type === 'control_response' && m.response?.request_id === 会.设置请求) {
    const 实际 = Claude实际(m.response.response?.applied)
    if (实际) {
      会.实际 = { ...实际, model: 会.Magpie模型 || 会.回答模型 || 实际.model }
      改(根, 编号, e => ({ ...e, ...会.实际 })); 变了()
    }
    return
  }
  if (m.type === 'system' && m.subtype === 'task_started') { const 子 = 认子(会, m); if (子 && m.prompt) await 记对话(根, 子.编号, { 谁: '带队', 类: '话', 文: String(m.prompt) }); 变了(); return }
  if (m.type === 'system' && (m.subtype === 'task_notification' || m.subtype === 'task_updated')) {
    const 子 = 会.子们.get(m.task_id), 状 = m.status || m.patch?.status
    if (子 && ['completed', 'failed', 'stopped', 'killed'].includes(状)) {
      await 记对话(根, 子.编号, { 谁: '系统', 类: '结束', 状态: 状 === 'completed' ? 'completed' : 状 === 'failed' ? 'failed' : 'interrupted', ...(m.summary ? { 文: String(m.summary).slice(0, 400) } : {}) })
      子收尾(会, 子, 状 === 'completed' ? 'completed' : 状 === 'failed' ? 'error' : 'aborted'); 变了()
    }
    return
  }
  if ((m.type === 'assistant' || m.type === 'user') && m.parent_tool_use_id) { const 子 = 子按工具(会, m.parent_tool_use_id); if (子) await 记消息(会, 子.编号, m, false); return }
  if (m.type === 'system' && m.subtype === 'init') {
    会.进度.阶段 = '等待'
    if (m.session_id) 会.会话号 = m.session_id
    if (Array.isArray(m.skills)) 会.技能名们 = m.skills.filter(名 => typeof 名 === 'string' && 名)
    if (typeof m.model === 'string' && m.model) 会.实际 = { ...会.实际, model: 会.Magpie模型 || m.model }
    改(根, 编号, e => ({ ...e, ...(会.会话号 ? { 会话: 会.会话号 } : {}), ...会.实际 })); 变了()
    if (会.会话号 && 会.关系待记) {
      会.关系待记(会.会话号)
      会.关系待记 = null
    }
    return
  }
  if (m.type === 'assistant' || m.type === 'user') {
    if (m.type === 'assistant') {
      if (m.uuid) 会.分叉锚 = m.uuid
      const model = m.message?.model
      if (typeof model === 'string' && model && model !== '<synthetic>') {
        会.回答模型 = model
        const 实际模型 = 会.实际?.model === `${model}[1m]` ? 会.实际.model : model
        会.实际 = { ...会.实际, model: 会.Magpie模型 || 实际模型 }
        改(根, 编号, e => ({ ...e, ...会.实际 }))
      }
    }
    await 记消息(会, 编号, m, true); return
  }
  if (m.type === 'rate_limit_event' && m.rate_limit_info) {
    const 信 = m.rate_limit_info
    改(根, 编号, e => ({ ...e, quota: { at: new Date().toISOString(), ...(信.status ? { status: 信.status } : {}), ...(信.rateLimitType ? { type: 信.rateLimitType } : {}) } }))
    // 额度（11-27）：账户的，照 rateLimitType 分开并进按机器存的那份，对话页输入框左边的圆环读它。
    try { 记Claude额度事件(信) } catch (error) { 喊('Claude Code 的额度没记上', error) }
    return
  }
  if (m.type === 'result') {
    会.末果 = m
    会.进度.阶段 = '保存'
    会.进度.工具.clear()
    if (m.usage || m.total_cost_usd !== undefined) 改(根, 编号, e => ({ ...e, usage: { ...(m.usage || {}), ...(m.total_cost_usd !== undefined ? { cost_usd: m.total_cost_usd } : {}) } }))
    // 这一轮报完了：关上输入。排着的话它做完自己退出；之后才到的话等它退了再起一次。
    if (!会.收口) { 会.收口 = true; try { 会.child.stdin.end() } catch { /* 已经没了 */ } }
  }
}

/** 一轮做完：和 dsh 节点一样挂收件（有一件就换类）。 */
function 挂收件(根, 编号, 类) {
  try {
    const 库 = 库Of(根)
    if (!库 || !节点Of(库, 编号)) return
    const 有 = 待你的(库).find(件 => 件.节点 === String(编号))
    if (有) { if (有.类 !== 类) 改收件类(库, 有.号, 类) } else 放收件(库, String(编号), 类, '')
  } catch (error) { 喊(`Claude Code 节点 ${编号} 的收件没挂上`, error) }
}

async function 退了(会, code) {
  const { 根, 编号 } = 会, k = 键(根, 编号)
  clearTimeout(会.强关)
  if (会话们.get(k) === 会) 会话们.delete(k)
  for (const 子 of 会.子们.values()) if (子.在做) { await 记对话(根, 子.编号, { 谁: '系统', 类: '结束', 状态: 'interrupted' }); 子收尾(会, 子, 'aborted') }
  const 库 = 库Of(根), 节 = 库 && 节点Of(库, 编号)
  if (!节 || 节.类型 !== 'claude-code' || 会.关掉) { 变了(); return }
  // 暂停以后、它还没退，用户又说了话：新的一轮已经起了，旧的只记一笔停了，不改状态。
  if ((会话们.has(k) && 会话们.get(k) !== 会) || 起中.has(k)) { await 记对话(根, 编号, { 谁: '系统', 类: '结束', 状态: 'interrupted' }); 变了(); return }
  // 输入关了以后才到的话：接着这条会话再起一次。
  if (会.后话.length && !会.停因) {
    const 话们 = 会.后话.splice(0)
    try { await 开一轮(根, 编号, 话们.join('\n\n'), { 会话号: 会.会话号 }) } catch (error) { 喊(`Claude Code 节点 ${编号} 接着做没起来`, error) }
    return
  }
  const 果 = 会.末果
  // --resume 接不上（会话被删了、换了机器）：忘掉会话号，带上开场开一条新的。
  // 实测（2.1.263）：接不上时它在 stderr 说 No conversation found，再报一条 is_error 的 result（num_turns 0）才退。
  if ((!果 || (果.is_error && !果.num_turns)) && !节?.外部?.分支 && 会.会话号 && /no conversation found|session.{0,40}not found/i.test(会.错尾) && 会.首话) {
    改(根, 编号, e => { const { 会话, ...余 } = e || {}; return 余 })
    try { await 开一轮(根, 编号, 会.首话, { 开场: 会.开场 }) } catch (error) { 喊(`Claude Code 节点 ${编号} 重开会话没起来`, error) }
    return
  }
  let 状, 原因 = ''
  if (会.停因) 状 = 'interrupted'
  else {
    const 判 = 分类(执行者们.claude_code, 外置节点选项(节), {
      code: 果 && !果.is_error ? 0 : (code ?? 1), 失败: 果?.is_error ? String(果.result || 果.error || 果.subtype || '出错了') : (果 ? '' : '它没说完就退出了'),
      失败码: 果?.api_error_status ?? null, 错: 会.错尾.split('\n').filter(l => l.trim()).slice(-20).join('\n'), 最后说: 会.最后说 || String(果?.result || ''), 静默: false,
    })
    if (判.类 === '完成') 状 = 'completed'
    else { 状 = 'failed'; 原因 = 判.原因 }
  }
  await 记对话(根, 编号, { 谁: '系统', 类: '结束', 状态: 状, ...(会.分叉锚 ? { 分叉锚: 会.分叉锚 } : {}), ...(状 === 'completed' ? 会.实际 : {}), ...(原因 ? { 文: 原因 } : {}) })
  改(根, 编号, e => ({ ...e, state: 状 === 'completed' ? 'done' : 状 === 'interrupted' ? 'stopped' : 'blocked', endedAt: new Date().toISOString(),
    pid: undefined, ...(原因 ? { reason: 原因 } : {}), ...(会.停因 ? { stopReason: 会.停因 } : {}) }))
  记快照(根, 编号, 状 === 'completed' ? '做完一轮' : 状 === 'interrupted' ? '停下' : '出错停下', 会.最后说)
  if (状 === 'completed') 挂收件(根, 编号, /[?？]/.test(会.最后说) ? '答' : '定')
  // 要回话的纸条（12-01 构 211）：这一轮做完，最后说的话送回递纸条的节点。
  if (状 === 'completed') { try { const 库 = 开信息库(根); if (库) 回纸条们(库, String(编号), 会.最后说) } catch (error) { 喊(`Claude Code 节点 ${编号} 的纸条回话没记上`, error) } }
  // 原话流水（11-28，要求账记 25）：做完的一轮，记它最后对你说的话。
  if (状 === 'completed') { try { const 库 = 开信息库(根); 记一轮(根, 编号, { 它说: 会.最后说, 节点名: (库 && 节点Of(库, 编号)?.名字) || '' }) } catch (error) { 喊(`Claude Code 节点 ${编号} 这一轮没记进流水`, error) } }
  变了()
}

/** 起程序、送第一句、记成在做。 */
async function 开一轮(根, 编号, 文, { 开场 = '', 会话号 } = {}) {
  const k = 键(根, 编号)
  const 库 = 库Of(根), 节 = 库 && 节点Of(库, 编号)
  const 选 = 外置节点选项(节)
  if (!选.model) throw new Error('请选择此节点的模型，再开始工作')
  let 目录
  if (!选.effort) {
    if (Magpie模型ID(选.model)) {
      const 行 = await Magpie运行模型(选.model)
      目录 = { 模型们: [{ ...行, 档们: Magpie模型档('claudeCode', 行) }] }
    } else 目录 = await 查Claude模型({ 根, 设置: { model: 选.model } })
  }
  const 模型 = 记外置节点选项(根, 节, 完成节点选项(选, 目录))
  const 号 = 会话号 !== undefined ? 会话号 : (节?.外部?.会话 || null)
  const 实际开场 = 号 ? '' : String(开场 ?? '').trim()
  // 项目快照（11-29，要求账构 204）：开始前、停下时各存一版，不用等。
  记快照(根, 编号, '开始前')
  改(根, 编号, e => ({ ...e, executor: 'claude_code', state: 'running', startedAt: new Date().toISOString(), model: 模型.model, effort: 模型.effort, reason: undefined, stopReason: undefined }))
  变了()
  const p = 起程序(根, 编号, 号, 模型)
  起中.set(k, p)
  let 会
  try { 会 = await p } catch (error) {
    改(根, 编号, e => ({ ...e, state: 'blocked', reason: `Claude Code 的程序没起来：${error.message || error}` })); 变了(); throw error
  } finally { 起中.delete(k) }
  Object.assign(会, { 首话: 文, 开场 })
  会话们.set(k, 会)
  改(根, 编号, e => ({ ...e, pid: 会.child.pid }))
  await 送话(会, 文, 实际开场)
  变了()
  return 会
}

/**
 * 用户（或开始按钮）对这个 Claude Code 节点说一句。`开场`：第一次开会话时放在话前面的【开场】。`谁`：记录里写谁说的。
 * 在做就送进它的输入（回 'steer'），没在做就起程序开一轮（回 'start'）。`记成` 同 Codex说。
 */
export async function Claude说(根, 编号, 话, { 开场 = '', 谁 = '你', 记成 = null } = {}) {
  编号 = String(编号)
  const 文 = String(话 ?? '').trim()
  if (!文) throw new Error('要写说什么')
  const 库 = 库Of(根), 节 = 库 && 节点Of(库, 编号)
  if (!节 || 节.类型 !== 'claude-code') throw new Error(`${编号} 不是 Claude Code 节点`)
  const k = 键(根, 编号)
  if (起中.has(k)) { try { await 起中.get(k) } catch { /* 没起来就当没在做 */ } }
  await 记对话(根, 编号, { 谁, 类: '话', 文, ...(记成 || {}) })
  const 会 = 会话们.get(k)
  if (会 && !会.停因) {
    if (!会.收口 && await 送话(会, 文)) return 'steer'
    会.后话.push(文)
    return 'steer'
  }
  await 开一轮(根, 编号, 文, { 开场 })
  return 'start'
}

/** 暂停：打断这一轮（排着的一起取消），会话留着。没在做回 false。 */
export async function Claude停(根, 编号, 停因 = '停下') {
  const 会 = 会话们.get(键(根, String(编号)))
  if (!会 || 会.停因) return false
  会.停因 = 停因
  会.后话 = []
  await 记对话(根, String(编号), { 谁: '系统', 类: '停', 文: 停因 })
  if (!写(会, { type: 'control_request', request_id: `bp-${++会.号}`, request: { subtype: 'interrupt', cancel_queued: true } })) 关(会)
  // 打断以后它报 result、我们关上输入它就退；万一没退，过一会儿强关。
  会.强关 = setTimeout(() => 关(会), Claude会话设置.停等)
  会.强关.unref?.()
  return true
}

function 关(会) {
  关进程树(会.child)
}

const 子会话 = (根, 员) => { const 会 = 会话们.get(键(根, String(员.编号).split('.')[0])); const 子 = 会?.子们.get(String(员.会话)); return 子 ? { 会, 子 } : null }
/** 这个 Claude Code 队员此刻在不在做。 */
export const Claude队员在跑 = (根, 员) => !!子会话(根, 员)?.子.在做
/** 卡上暂停一个 Claude Code 队员：stop_task（Claude Code 自己的停法，带它的节点会收到它停了）。没在做回 false。 */
export async function Claude队员停(根, 员, 停因 = '停下') {
  const 有 = 子会话(根, 员)
  if (!有?.子.在做) return false
  await 记对话(根, 员.编号, { 谁: '系统', 类: '停', 文: 停因 })
  if (!写(有.会, { type: 'control_request', request_id: `bp-${++有.会.号}`, request: { subtype: 'stop_task', task_id: String(员.会话) } })) throw new Error('Claude Code 的程序已经退了')
  return true
}
/**
 * 对一个 Claude Code 队员说一句（卡上的开始送"继续"）：Claude Code 里队员只听带它的那个，所以话送给带队的节点，由它接着安排；队员的对话里也记一笔。
 */
export async function Claude队员说(根, 员, 话) {
  const 文 = String(话 ?? '').trim()
  if (!文) throw new Error('要写说什么')
  await 记对话(根, 员.编号, { 谁: '你', 类: '话', 文 })
  return Claude说(根, String(员.编号).split('.')[0], `用户在图上对你开的队员「${员.名字 || 员.编号}」说：${文}`, { 记成: { 文: `（对队员 ${员.编号}）${文}` } })
}

/** 这一块此刻有没有在做（启动中也算）。 */
export const Claude在跑 = (根, 编号) => 会话们.has(键(根, String(编号))) || 起中.has(键(根, String(编号)))
export function Claude技能名们(根, 编号) {
  return 会话们.get(键(根, String(编号)))?.技能名们
}

export function Claude现场(根, 编号) {
  const 会 = 会话们.get(键(根, 编号))
  if (会) return 原生运行现场(会.进度)
  return 起中.has(键(根, 编号)) ? { 条们: [], 运行进度: { 阶段: '连接' } } : null
}

/** 关掉这一块的程序（删节点、重置）：不记结束、不改状态；会话号要不要清由调用的人定。 */
export function Claude关(根, 编号) {
  const 会 = 会话们.get(键(根, String(编号)))
  if (!会) return
  会.关掉 = true
  关(会)
}

/** 这个项目的 Claude Code 程序全关（删项目、退出）。回编号们。 */
export function 关项目Claude(根) {
  const 们 = [...会话们.values()].filter(会 => 会.根 === 根)
  for (const 会 of 们) { 会.关掉 = true; 关(会) }
  return 们.map(会 => 会.编号)
}

/** Live 用：开着程序的 Claude Code 节点（程序只在做的时候开着）。它开的命令是它的子进程，跟着它算。 */
export const Claude清单 = () => [...会话们.values()].map(会 => ({ 根: 会.根, id: 会.编号, pid: 会.child.pid, 起于: 会.起于, 执行者: 'Claude Code' }))

// 服务进程退出时一起关掉。
process.once('exit', () => { for (const 会 of 会话们.values()) 关(会) })
