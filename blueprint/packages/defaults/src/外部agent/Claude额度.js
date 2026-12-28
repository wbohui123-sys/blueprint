/**
 * Claude Code 的额度剩多少（11-27 用户：「Claude Code 节点也加一个额度标志」）：和 Codex额度.js 同一个样子，喂给输入框里同一个圆环。
 * 额度是账户的：按机器存最后一份（`~/.blueprint/claude-额度.json`，带时间），不分项目、不分节点。
 * 从哪来（都不花模型调用）：
 * - 节点在跑：stream-json 会出 `{ type: 'rate_limit_event', rate_limit_info }`（SDKRateLimitInfo：status、rateLimitType、utilization 0–1 的小数（11-28 真机）、resetsAt 秒），
 *   Claude会话.js 收到就照 rateLimitType 分开并进存的那份（`记事件`）。
 * - 没在跑：对话页打开时 `读Claude额度()`，存的那份不新鲜就单独起一次 claude（stream-json），只发 initialize 和 get_usage（skip_behaviors），
 *   不发 user 消息，读完就关。回的是 SDKControlGetUsageResponse：rate_limits_available ＋ rate_limits.five_hour／seven_day（utilization 0–100、resets_at ISO）。
 * SDK 自己标了 EXPERIMENTAL：读不到、格式不对、用 API key 登录（rate_limits_available 是 false）一律回 null，界面不画，不报错。
 * 11-27 真机（随包 2.1.263、Max 订阅）读过：rate_limits_available 是 true，但 rate_limits 是 null（等 4 秒再读也是）——那就只靠跑着时的 rate_limit_event。
 * 11-28 查清：null 是因为用户 ~/.zshrc 里 `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1`（插件版后台继承了），这个总开关连用量接口都不问；
 * 跑着时的 rate_limit_event 额度够时只有 status、rateLimitType，没有 utilization，也存不下。所以读用量这一个进程把总开关换成四个具体的
 * （遥测、错误上报、自动更新、bug 命令照旧关着），去掉后同一台机器读得到 five_hour／seven_day。节点真跑照用户原来的设置，不动。
 */
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { homedir, tmpdir } from 'node:os'
import { 程序位置, 干净环境 } from './程序.js'
import { 读额度文件, 写额度文件 } from './额度文件.js'

/** 时限、新鲜多久（测试改小）。 */
// 顶多：定时只看存的那份时，存的数超过这么久没换过就照样真读一次（11-28：只看存的会一直挂着第一次读到的数）。
export const Claude额度设置 = { 读等: 20_000, 新鲜: 60_000, 歇: 600_000, 顶多: 300_000 }
export const Claude额度文件 = () => process.env.BLUEPRINT_CLAUDE_LIMITS_FILE || join(homedir(), '.blueprint', 'claude-额度.json')

/** 认的两个窗口和它们多长（分钟）；别的（按模型分的一周、超额）不画。 */
const 窗长 = { five_hour: 300, seven_day: 10080 }
const 数 = v => typeof v === 'number' && Number.isFinite(v) ? v : null
const 状态们 = ['allowed', 'allowed_warning', 'rejected']

/**
 * 存的桶：{ five_hour: { 用, 重置（毫秒）, 状态? }, seven_day: {…} } → 规整好的 { 窗们（短的在前）, 计划, 用完了, 警告 }；一个窗口都没有 → null。
 * 和 Codex额度.js 的 规整额度 同一个样子，界面一套画法。
 */
export function 规整Claude桶(桶, 计划 = null) {
  const 窗们 = Object.entries(窗长).map(([类, 分钟]) => {
    const w = 桶?.[类], 用 = 数(w?.用)
    // `状态` 跟着各自的窗口走（11-28 用户：「怎么还剩 92% 是这个颜色」——一周窗口的提醒把 5 小时那个圆环也染黄了）。
    return 用 === null ? null : { 用: Math.max(0, Math.min(100, 用)), 剩: Math.max(0, Math.min(100, 100 - 用)), 分钟, 重置: 数(w.重置), ...(状态们.includes(w.状态) ? { 状态: w.状态 } : {}) }
  }).filter(Boolean)
  // 按模型另算的一周额度（11-28 真机回了 model_scoped：[{ display_name: 'Fable', utilization: 6, resets_at }]）：接在后面，`名` 是模型名；圆环照旧看最短的那个。
  for (const w of Array.isArray(桶?.按模型) ? 桶.按模型 : []) {
    const 用 = 数(w?.用)
    if (用 === null || typeof w.名 !== 'string' || !w.名) continue
    窗们.push({ 用: Math.max(0, Math.min(100, 用)), 剩: Math.max(0, Math.min(100, 100 - 用)), 分钟: 10080, 重置: 数(w.重置), 名: w.名.slice(0, 40) })
  }
  if (!窗们.length) return null
  const 态们 = Object.keys(窗长).map(类 => 桶?.[类]?.状态).filter(Boolean)
  return { 窗们, 计划: typeof 计划 === 'string' ? 计划 : null, 用完了: 态们.includes('rejected'), 警告: 态们.includes('allowed_warning') }
}

const 听众 = new Set()
export function 听Claude额度(fn) { 听众.add(fn); return () => 听众.delete(fn) }
export const 存的Claude额度 = () => 读额度文件(Claude额度文件())

/**
 * `时` 是用量数最后一次换新的时间（11-28 用户：「Claude 显示不准」——我们 5 小时剩 47%，官方已用 89%）：
 * 跑着时的 rate_limit_event 额度够时只带 status、不带 utilization，原来每来一条都把 `时` 刷成现在，
 * 第一次读到的数就一直「新鲜」、不再起程序读。只带状态的那种保留原来的 `时`。
 */
function 写(桶, 计划, 换了数 = true) {
  const 额度 = 规整Claude桶(桶, 计划)
  if (!额度) return null
  const 旧时 = 换了数 ? null : 存的Claude额度()?.时
  写额度文件(Claude额度文件(), { 时: 旧时 || Date.now(), 桶, 计划, 额度 })
  for (const fn of 听众) { try { fn(额度) } catch { /* 听的人自己的错 */ } }
  return 额度
}

/** 跑着时的 rate_limit_event（rate_limit_info）：照 rateLimitType 并进存的那份。认不得的类型、没有 utilization 的只记状态（有那个窗口才记）。 */
export function 记Claude额度事件(信息) {
  const 类 = 信息?.rateLimitType
  if (!信息 || !窗长[类]) return null
  const 旧 = 存的Claude额度(), 桶 = { ...(旧?.桶 || {}) }, 原 = 桶[类] || {}
  // 事件里的 utilization 是 0–1 的小数（11-28 真机：allowed_warning 时报 0.92＝用了 92%），get_usage 的才是 0–100；这里换成百分数再存。
  const 原用 = 数(信息.utilization), 用 = 原用 === null ? null : 原用 <= 1 ? Math.round(原用 * 1000) / 10 : 原用, 重置 = 数(信息.resetsAt)
  桶[类] = { ...原, ...(用 !== null ? { 用 } : {}), ...(重置 !== null ? { 重置: 重置 * 1000 } : {}), ...(状态们.includes(信息.status) ? { 状态: 信息.status } : {}) }
  return 写(桶, 旧?.计划 ?? null, 用 !== null)
}

/**
 * get_usage 的回（response）：可用、有窗口才存；别的回 null，不动存的那份。
 * 状态（11-28）：回里的 `limits` 每个窗口带 severity（session＝5 小时、weekly_all＝一周；normal／warning），有就照它，比跑着时事件留下的新；
 * 没有就留着事件记的，但窗口换了新一期（重置时间差出一分钟以上；每次回的秒以下都不一样）就把上一期的提醒清掉。
 */
const 级到状态 = { normal: 'allowed', warning: 'allowed_warning' }
const 种到窗 = { session: 'five_hour', weekly_all: 'seven_day' }
export function 记Claude用量(回) {
  if (!回 || 回.rate_limits_available !== true || !回.rate_limits || typeof 回.rate_limits !== 'object') return null
  const 旧 = 存的Claude额度(), 桶 = { ...(旧?.桶 || {}) }
  let 有 = false
  for (const 类 of Object.keys(窗长)) {
    const w = 回.rate_limits[类], 用 = 数(w?.utilization)
    if (用 === null) continue
    const 重置 = typeof w.resets_at === 'string' && Number.isFinite(Date.parse(w.resets_at)) ? Date.parse(w.resets_at) : null
    const { 状态: 旧态, ...旧窗 } = 桶[类] || {}
    const 级 = (Array.isArray(回.rate_limits.limits) ? 回.rate_limits.limits : []).find(x => 种到窗[x?.kind] === 类 && !x.scope)
    const 态 = 用 >= 100 ? 'rejected' : 级到状态[级?.severity] || (旧窗.重置 && 重置 && Math.abs(旧窗.重置 - 重置) > 60_000 ? null : 旧态)
    桶[类] = { ...旧窗, 用, 重置, ...(态 ? { 状态: 态 } : {}) }
    有 = true
  }
  const 按模型 = (Array.isArray(回.rate_limits.model_scoped) ? 回.rate_limits.model_scoped : []).map(w => ({
    名: typeof w?.display_name === 'string' ? w.display_name : '', 用: 数(w?.utilization),
    重置: typeof w?.resets_at === 'string' && Number.isFinite(Date.parse(w.resets_at)) ? Date.parse(w.resets_at) : null,
  })).filter(w => w.名 && w.用 !== null).slice(0, 6)
  if (按模型.length) { 桶.按模型 = 按模型; 有 = true }
  return 有 ? 写(桶, typeof 回.subscription_type === 'string' ? 回.subscription_type : 旧?.计划 ?? null) : null
}

/** 读用量那个进程的环境：总开关 CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC 换成它管的几个具体开关（见文件头 11-28）；没设总开关就原样。 */
export function 读用量环境(env = 干净环境()) {
  const { CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: 总开关, ...别的 } = env
  return 总开关 ? { ...别的, DISABLE_TELEMETRY: '1', DISABLE_ERROR_REPORTING: '1', DISABLE_AUTOUPDATER: '1', DISABLE_BUG_COMMAND: '1' } : 别的
}

/** 单独起一次 claude 只为读用量：initialize → get_usage → 关输入、关程序。不发 user 消息。读不到回 null。 */
function 起来读() {
  return new Promise(好 => {
    let child, 完 = false, 缓 = ''
    const 了 = 值 => { if (完) return; 完 = true; clearTimeout(时); try { child?.stdin.end() } catch { /* 已经没了 */ } try { child?.kill('SIGTERM') } catch { /* 已经没了 */ } 好(值) }
    const 时 = setTimeout(() => 了(null), Claude额度设置.读等)
    try {
      const where = 程序位置('claudeCode')
      child = spawn(where.命令[0], [...where.命令.slice(1), '-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose',
        '--setting-sources', 'project', '--strict-mcp-config', '--disable-slash-commands'],
      { cwd: tmpdir(), env: 读用量环境(), stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true })
    } catch { 了(null); return }
    child.once('error', () => 了(null))
    child.once('close', () => 了(null))
    child.stdin.on('error', () => {})
    const 发 = m => { try { child.stdin.write(JSON.stringify(m) + '\n') } catch { 了(null) } }
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', 块 => {
      缓 += 块
      let i
      while ((i = 缓.indexOf('\n')) >= 0) {
        const 行 = 缓.slice(0, i); 缓 = 缓.slice(i + 1)
        let m; try { m = JSON.parse(行) } catch { continue }
        if (m.type !== 'control_response') continue
        const r = m.response || {}
        if (r.request_id === 'bp-init') 发({ type: 'control_request', request_id: 'bp-usage', request: { subtype: 'get_usage', skip_behaviors: true } })
        else if (r.request_id === 'bp-usage') 了(r.subtype === 'success' ? 记Claude用量(r.response) : null)
      }
    })
    发({ type: 'control_request', request_id: 'bp-init', request: { subtype: 'initialize' } })
  })
}

let 读中 = null, 没读到于 = 0
/**
 * 给对话页：存的那份新鲜就回它；不新鲜起一次 claude 读（同时只读一个）。读不到时存的那份还在就回存的（带它的时间；跑着时事件记的那份就是这样留下来的）。
 * 回 { 额度, 时 } 或 null。
 */
export async function 读Claude额度({ 新鲜 = Claude额度设置.新鲜, 只看存的 = false } = {}) {
  const 存 = 存的Claude额度()
  if (存 && Date.now() - 存.时 < 新鲜) return { 额度: 存.额度, 时: 存.时 }
  // 只看存的（11-27 顶栏、输入框的定时刷新）：不起程序，有就回存的（跑着的节点会把它更新），没有就 null。
  // 存的超过 顶多 没换过数就照样往下真读（跑着的节点额度够时不报数，光靠它会一直是旧的）。
  if (只看存的 && (!存 || Date.now() - 存.时 < Claude额度设置.顶多)) return 存 ? { 额度: 存.额度, 时: 存.时 } : null
  // 上回单独起程序没读到（API key 登录、这个账号拿不到用量）：Claude额度设置.歇 之内不再起，免得每分钟白起一个程序。
  if (Date.now() - 没读到于 < Claude额度设置.歇) return 存 ? { 额度: 存.额度, 时: 存.时 } : null
  读中 ||= 起来读().then(值 => { 没读到于 = 值 ? 0 : Date.now(); return 值 }).finally(() => { 读中 = null })
  const 新 = await 读中
  if (新) return { 额度: 新, 时: 存的Claude额度()?.时 || Date.now() }
  return 存 ? { 额度: 存.额度, 时: 存.时 } : null
}
