/**
 * Codex 的额度剩多少（11-27 用户：「能不能在 codex 节点的输入框的模型选择的地方左边，有一个额度剩余的标志？」）。
 * 额度是账户的，不分项目、不分节点：按机器存最后一次读到的一份（`~/.blueprint/codex-额度.json`，带时间），对话页读这一份。
 * 从哪来（读额度不花模型调用）：
 * - 节点的 app-server 开着：它发 `account/rateLimits/updated`（只带变了的几样，并进上一份），一轮做完再 `account/rateLimits/read` 一次（Codex会话.js）。
 * - 没开着：对话页打开时 `读Codex额度()`，存的那份不新鲜就单独起一个 app-server，只 initialize、read，不开会话、不发话，读完就关。
 * 用 API key 登录、没有额度窗口、读不到：回 null，界面就不画，不报错。
 * 窗口有几个、各多长照 `windowDurationMins` 认，不认 primary／secondary 哪个是 5 小时（11-27 真机读到 primary 是一周、secondary 是空的）。
 */
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { homedir, tmpdir } from 'node:os'
import { 程序位置, 干净环境 } from './程序.js'
import { 读额度文件, 写额度文件 } from './额度文件.js'

/** 时限、新鲜多久（测试改小）。 */
export const Codex额度设置 = { 读等: 20_000, 新鲜: 60_000, 歇: 600_000 }
export const 额度文件 = () => process.env.BLUEPRINT_CODEX_LIMITS_FILE || join(homedir(), '.blueprint', 'codex-额度.json')

const 数 = v => typeof v === 'number' && Number.isFinite(v) ? v : null
/** 一个窗口：{ 用, 剩, 分钟, 重置（毫秒时间戳） }；没有 usedPercent → null。 */
function 窗Of(w) {
  const 用 = 数(w?.usedPercent)
  if (用 === null) return null
  const 分钟 = 数(w.windowDurationMins), 重置 = 数(w.resetsAt)
  return { 用: Math.max(0, Math.min(100, 用)), 剩: Math.max(0, Math.min(100, 100 - 用)), 分钟, 重置: 重置 === null ? null : 重置 * 1000 }
}

/**
 * 原样的 RateLimitSnapshot（Codex 那一桶）→ { 窗们（短的在前）, 计划, 用完了 }；一个窗口都没有 → null。
 * 优先认 rateLimitsByLimitId.codex，没有就用 rateLimits（老的单桶）。
 */
export function 规整额度(结果) {
  const 桶 = 结果?.rateLimitsByLimitId?.codex || 结果?.rateLimits || null
  if (!桶) return null
  const 窗们 = [桶.primary, 桶.secondary].map(窗Of).filter(Boolean)
    .sort((a, b) => (a.分钟 ?? Infinity) - (b.分钟 ?? Infinity))
  if (!窗们.length) return null
  return { 窗们, 计划: typeof 桶.planType === 'string' ? 桶.planType : null, 用完了: !!桶.rateLimitReachedType }
}

/** 通知只带变了的几样：并进上一份原样的桶（空的那几样留着上一份的）。 */
export function 并进(旧桶, 新桶) {
  const 并 = { ...(旧桶 || {}) }
  for (const [k, v] of Object.entries(新桶 || {})) if (v !== null && v !== undefined) 并[k] = v
  return 并
}

const 听众 = new Set()
export function 听Codex额度(fn) { 听众.add(fn); return () => 听众.delete(fn) }

/** 存的那份：{ 时, 桶（原样的 Codex 那一桶）, 额度（规整好的） }；没有、坏了 → null。 */
export const 存的额度 = () => 读额度文件(额度文件())

function 写(桶) {
  const 额度 = 规整额度({ rateLimits: 桶 })
  if (!额度) return null
  const 存 = 写额度文件(额度文件(), { 时: Date.now(), 桶, 额度 })
  for (const fn of 听众) { try { fn(额度) } catch { /* 听的人自己的错 */ } }
  return 存
}

/** `account/rateLimits/read` 的结果（整份 result）：存下来，回规整好的；没有窗口 → null，不动存的那份。 */
export function 记读到的(结果) {
  const 桶 = 结果?.rateLimitsByLimitId?.codex || 结果?.rateLimits
  return 桶 && 规整额度({ rateLimits: 桶 }) ? 写(桶).额度 : null
}
/** `account/rateLimits/updated` 的 params：只认 Codex 那一桶（limitId 不写或是 codex），并进上一份再存。 */
export function 记更新(参) {
  const 新 = 参?.rateLimits
  if (!新 || (新.limitId && 新.limitId !== 'codex')) return null
  const 并 = 并进(存的额度()?.桶, 新)
  return 规整额度({ rateLimits: 并 }) ? 写(并).额度 : null
}

/** 单独起一个 app-server 只为读额度：initialize → account/rateLimits/read → 关。读不到回 null。 */
function 起来读() {
  return new Promise(好 => {
    let child, 完 = false, 缓 = ''
    const 了 = 值 => { if (完) return; 完 = true; clearTimeout(时); try { child?.kill('SIGTERM') } catch { /* 已经没了 */ } 好(值) }
    const 时 = setTimeout(() => 了(null), Codex额度设置.读等)
    try {
      const where = 程序位置('codex')
      child = spawn(where.命令[0], [...where.命令.slice(1), 'app-server'], { cwd: tmpdir(), env: 干净环境(), stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true })
    } catch { 了(null); return }
    child.once('error', () => 了(null))
    child.once('close', () => 了(null))
    child.stdin.on('error', () => 了(null))
    const 发 = m => { try { child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n') } catch { 了(null) } }
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', 块 => {
      缓 += 块
      let i
      while ((i = 缓.indexOf('\n')) >= 0) {
        const 行 = 缓.slice(0, i); 缓 = 缓.slice(i + 1)
        let m; try { m = JSON.parse(行) } catch { continue }
        if (m.id === 1 && !m.method) { 发({ method: 'initialized' }); 发({ id: 2, method: 'account/rateLimits/read', params: { excludeResetCreditDetails: true } }) }
        else if (m.id === 2 && !m.method) 了(m.result ? 记读到的(m.result) : null)
        else if (m.id != null && m.method) 发({ id: m.id, error: { code: -32601, message: 'Blueprint 不处理这个请求' } })
      }
    })
    发({ id: 1, method: 'initialize', params: { clientInfo: { name: 'blueprint', version: '1' } } })
  })
}

let 读中 = null, 没读到于 = 0
/**
 * 给对话页：存的那份还新鲜（`新鲜` 毫秒内）就回它；不新鲜就起一个 app-server 读一次（同时只读一个）。
 * 回 { 额度, 时 } 或 null（读不到、没有窗口）。读不到时存的那份还在就回存的（带它的时间）。
 */
export async function 读Codex额度({ 新鲜 = Codex额度设置.新鲜, 只看存的 = false } = {}) {
  const 存 = 存的额度()
  if (存 && Date.now() - 存.时 < 新鲜) return { 额度: 存.额度, 时: 存.时 }
  // 只看存的（11-27 顶栏、输入框的定时刷新）：不起程序，有就回存的（跑着的节点会把它更新），没有就 null。
  if (只看存的) return 存 ? { 额度: 存.额度, 时: 存.时 } : null
  // 上回单独起程序没读到（API key 登录、这个账号拿不到用量）：Codex额度设置.歇 之内不再起，免得每分钟白起一个程序。
  if (Date.now() - 没读到于 < Codex额度设置.歇) return 存 ? { 额度: 存.额度, 时: 存.时 } : null
  读中 ||= 起来读().then(值 => { 没读到于 = 值 ? 0 : Date.now(); return 值 }).finally(() => { 读中 = null })
  const 新 = await 读中
  if (新) return { 额度: 新, 时: 存的额度()?.时 || Date.now() }
  return 存 ? { 额度: 存.额度, 时: 存.时 } : null
}
