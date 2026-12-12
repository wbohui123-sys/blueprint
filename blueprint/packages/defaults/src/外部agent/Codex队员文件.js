/**
 * 看 Codex 自己存的记录文件认队员（11-27 用户：「改成看文件吧」）。只读，不给 Codex 发任何东西，碰不到它队员之间的对话和配合。
 *
 * Codex 每开一个会话（节点自己的、它开的队员）都在 `~/.codex/sessions/年/月/日/rollout-<时刻>-<thread 号>.jsonl` 存一份，一行一条：
 * - 第一行 session_meta：id、parent_thread_id（谁开的它）、source.subagent.thread_spawn（是 spawn 出来的队员）、agent_path（/root/xxx）、
 *   agent_nickname、subagent_history_start_ordinal（队员的文件开头抄了一份带队的记录，从这一序号起才是它自己的）。
 * - 之后 event_msg 的 task_started／task_complete／turn_aborted 是一轮开始、做完、被打断；item_completed 是做完的一项
 *   （UserMessage、AgentMessage、CommandExecution、FileChange……）；response_item 的 agent_message 是别的 agent 发给它的话（带队的交代）。
 * 11-27 在本机 Codex 0.171 的记录上核过这些写法。带队的交代给队员的话（spawn_agent、send_message 的 message）Codex 存的是加密的，读不出原文，只记得到有这么一条——空的就不画。
 */
import { readdirSync, statSync, openSync, readSync, closeSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

export const Codex家 = () => process.env.CODEX_HOME || join(homedir(), '.codex')

const 两位 = n => String(n).padStart(2, '0')
/** 这几天的记录夹（文件按本地日期放；跨过半夜要连前一天的一起看）。 */
export function 记录夹们(家 = Codex家(), 天数 = 2, 现在 = new Date()) {
  const 们 = []
  for (let i = 0; i < 天数; i++) {
    const d = new Date(现在.getTime() - i * 86_400_000)
    们.push(join(家, 'sessions', String(d.getFullYear()), 两位(d.getMonth() + 1), 两位(d.getDate())))
  }
  return 们
}

/** 读文件第一行（session_meta）。读不到 → null。 */
export function 读头(文件) {
  let fd
  try {
    fd = openSync(文件, 'r')
    const 块 = Buffer.alloc(256 * 1024), n = readSync(fd, 块, 0, 块.length, 0)
    const 字 = 块.subarray(0, n).toString('utf8'), i = 字.indexOf('\n')
    const 行 = JSON.parse(i >= 0 ? 字.slice(0, i) : 字)
    return 行?.type === 'session_meta' ? 行.payload || null : null
  } catch { return null } finally { if (fd !== undefined) try { closeSync(fd) } catch {} }
}

/** 一份头是不是 spawn 出来的队员（review、compact 这些 Codex 内部用的不算）。 */
export const 是队员头 = 头 => !!(头?.parent_thread_id && (头.source?.subagent?.thread_spawn || 头.thread_source === 'subagent' && 头.agent_path))
/** 卡上的名字：agent_path 最后一段（/root/rain_asset → rain_asset），没有用昵称。 */
export const 队员名 = 头 => String(头?.agent_path || '').split('/').filter(Boolean).at(-1) || 头?.agent_nickname || ''

const 头们 = new Map() // 文件 → 头（null＝不是会话文件），文件只认一次
/**
 * 找这几条 thread（`父们`，带队的和已经认出的队员）开的队员：只看 `自从`（毫秒）以后改过的文件。
 * 回 [{ id, 父, 名字, 文件 }]，按文件名（开出来的先后）排。
 */
export function 找队员(父们, { 自从 = 0, 家 = Codex家(), 现在 = new Date() } = {}) {
  const 要 = new Set([...父们].map(String)), 回 = []
  for (const 夹 of 记录夹们(家, 2, 现在)) {
    let 名们 = []
    try { 名们 = readdirSync(夹).filter(名 => 名.startsWith('rollout-') && 名.endsWith('.jsonl')).sort() } catch { continue }
    for (const 名 of 名们) {
      const 文件 = join(夹, 名)
      if (!头们.has(文件)) {
        try { if (statSync(文件).mtimeMs < 自从) continue } catch { continue }
        头们.set(文件, 读头(文件))
      }
      const 头 = 头们.get(文件)
      if (是队员头(头) && 要.has(String(头.parent_thread_id))) 回.push({ id: String(头.id), 父: String(头.parent_thread_id), 名字: 队员名(头), 文件 })
    }
  }
  return 回
}

const 文件们 = new Map() // thread 号 → 文件
/** 一个队员的记录文件：按 thread 号在最近几天的夹里找（文件名以 -<号>.jsonl 结尾）。找不到 → null。 */
export function 队员文件(id, { 家 = Codex家(), 天数 = 14 } = {}) {
  const 记着 = 文件们.get(String(id))
  if (记着) return 记着
  for (const 夹 of 记录夹们(家, 天数)) {
    try {
      const 名 = readdirSync(夹).find(名 => 名.endsWith(`-${id}.jsonl`))
      if (名) { 文件们.set(String(id), join(夹, 名)); return join(夹, 名) }
    } catch { /* 这一天没有 */ }
  }
  return null
}

const 去头 = 文 => { const 行们 = String(文 || '').split('\n'); let i = 0; while (i < 行们.length && /^(Message Type|Task name|Sender|Recipient|From|To|Payload):/i.test(行们[i])) i++; return 行们.slice(i).join('\n').trim() }
const 段字 = 内容 => (内容 || []).map(c => c?.text || '').join('').trim()

/**
 * 读一个队员自己的那一段：{ 状态: 'running'|'done'|'stopped'|'none', 这一轮（在做的那一轮的号）, 条们（对话页的格式，和外部节点的 对话.jsonl 一样）}。
 * 读不到 → null。
 */
const 读过 = new Map() // 文件 → { 版: 改的时刻和大小, 果 }：文件没变就不重读（扫的时候每 2 秒问一次）
export function 读队员记录(文件) {
  let 版
  try { const 态 = statSync(文件); 版 = `${态.mtimeMs}|${态.size}` } catch { return null }
  if (读过.get(文件)?.版 === 版) return 读过.get(文件).果
  const 果 = 读一份(文件)
  if (果) 读过.set(文件, { 版, 果 })
  return 果
}
function 读一份(文件) {
  let 字
  try { 字 = readFileSync(文件, 'utf8') } catch { return null }
  const 行们 = 字.split('\n')
  let 头 = null
  try { 头 = JSON.parse(行们[0]).payload } catch { return null }
  const 起 = Number(头?.subagent_history_start_ordinal) || 0, 我 = String(头?.agent_path || '')
  const 条们 = []
  let 状态 = 'none', 这一轮 = null
  for (const 行 of 行们.slice(1)) {
    if (!行.trim()) continue
    let d
    try { d = JSON.parse(行) } catch { continue }
    if (typeof d.ordinal === 'number' && d.ordinal < 起) continue
    const p = d.payload || {}, at = d.timestamp
    if (d.type === 'event_msg' && p.type === 'task_started') { 状态 = 'running'; 这一轮 = p.turn_id || p.turn_attribution?.turn_id || null; continue }
    if (d.type === 'event_msg' && p.type === 'task_complete') { 状态 = 'done'; 这一轮 = null; 条们.push({ at, 谁: '系统', 类: '结束', 状态: 'completed' }); continue }
    if (d.type === 'event_msg' && p.type === 'turn_aborted') { 状态 = 'stopped'; 这一轮 = null; 条们.push({ at, 谁: '系统', 类: '结束', 状态: 'interrupted' }); continue }
    if (d.type === 'response_item' && p.type === 'agent_message' && (!我 || p.recipient === 我)) { const 文 = 去头(段字(p.content)); if (文) 条们.push({ at, 谁: '带队', 类: '话', 文 }); continue }
    if (d.type !== 'event_msg' || p.type !== 'item_completed') continue
    const 项 = p.item || {}
    if (项.type === 'UserMessage') { const 文 = 段字(项.content); if (文) 条们.push({ at, 谁: '你', 类: '话', 文 }) }
    else if (项.type === 'AgentMessage') { const 文 = 段字(项.content); if (文) 条们.push({ at, 谁: 'codex', 类: '话', 文 }) }
    else if (项.type === 'CommandExecution') 条们.push({ at, 谁: 'codex', 类: '命令', 文: Array.isArray(项.command) ? String(项.command.at(-1) ?? '') : String(项.command || ''), 码: 项.exit_code ?? null })
    else if (项.type === 'FileChange') { const 们 = Object.entries(项.changes || {}).map(([路径, 改]) => ({ 路径, 改法: 改?.type || '' })); if (们.length) 条们.push({ at, 谁: 'codex', 类: '改文件', 文件们: 们 }) }
    else if (项.type === 'WebSearch') 条们.push({ at, 谁: 'codex', 类: '查', 文: String(项.query || '') })
  }
  return { 状态, 这一轮, 条们 }
}

/** 测试用：忘掉认过的文件。 */
export function 忘掉文件() { 头们.clear(); 文件们.clear(); 读过.clear() }
