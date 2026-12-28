/** 左窗「Agent 选择」页的接口：三家的开关（DSH 只在有外部开着时能关）、Codex／Claude Code 的检测（程序、登录、测试三盏灯）、登录入口，三家的选择偏好；DSH 卡的模型就是项目的全局模型（读模型表，改走 RPC 的 模型.改）。
 * 测试＝用当时选的模型真跑一句；结果本机共用、每家记最近一次（10-18 用户：换模型不用重新测），存在 dsh 存储里，重启也在，重新登录就作废。
 * 程序用随 Blueprint 固定的那一份（defaults 的 外部agent/程序.js，外部 Worker 用的也是它），登录沿各自原生的位置，这里只读不改。
 * 11-18 从 1.1.8 搬回来（用户：「把 codex 和 Claude code 的子节点功能加回去……界面和 1.18 版本一样」）：接口和 1.1.8 一样，页面（media 的 子代理页.js）没动；
 * 换了的只有出处：开关、程序、边界在 @blueprint/defaults；项目的全局模型是 0 号会话的那一份（`全局模型Of` 由 index.js 给），新版在对话里换，这里只显示。 */
import { execFile } from 'node:child_process'
import { realpathSync, statSync } from 'node:fs'
import { writeFile, mkdtemp, readFile, rm, mkdir, rename } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { join, dirname } from 'node:path'
import { homedir, tmpdir } from 'node:os'
import { setTimeout as 等待 } from 'node:timers/promises'
import { 开终端跑, 终端命令 } from './借来的/开终端.js'
import { 默认子代理开关, 默认子代理模型, 读子代理开关, 写子代理模型, 写选择偏好, 验子代理设置, 写子代理设置, 子代理开关路径, 启动参数Of, 安全Agent模型名 } from '../../defaults/src/外部agent/开关.js'
import { 隔离命令 } from '../../defaults/src/隔离.js'
import { 程序位置, 干净环境, 试跑范围, 外部环境, PiWindows设置目录 } from '../../defaults/src/外部agent/程序.js'

import { Agent管理目录, Agent按键, 外部Agent们 } from '../../defaults/src/外部agent/目录.js'
import { validateConnectionRequest } from './连接.js'
import { ACP检查账号, ACP模型目录, ACP试跑, 查Kimi账号, 读Kimi额度 } from '../../defaults/src/外部agent/ACP会话.js'
import { ACP模型标识 } from '../../defaults/src/外部agent/ACP模型.js'
import { 解析豆包登录状态 } from '../../defaults/src/外部agent/DoubaoWork.js'
import { 查Claude模型 as 查Claude模型目录 } from '../../defaults/src/外部agent/Claude会话.js'
import { Codex当前模型, Codex连接参数, WindowsCodex沙箱参数 } from '../../defaults/src/外部agent/Codex会话.js'
import { 查Magpie, MagpieClaude环境, Magpie关闭提示, Magpie已适配, Magpie模型档, Magpie测试键, 用Magpie模型 } from '../../defaults/src/外部agent/Magpie.js'
import { 记分工网关 } from '../../defaults/src/外部agent/可派.js'
import { 找命令 } from './软件.js'

const 名字 = Object.fromEntries(外部Agent们.map(项 => [项.key, 项.名]))
const Magpie适配执行者 = Object.keys(名字).filter(Magpie已适配)
const 是ACP = key => Agent按键[key]?.驱动 === 'ACP'

export { 程序位置 } from '../../defaults/src/外部agent/程序.js'

export function 查Magpie安装({ 环境 = process.env, 平台 = process.platform,
  应用目录们 = ['/Applications', join(homedir(), 'Applications')] } = {}) {
  if (平台 === 'darwin') {
    for (const 目录 of 应用目录们) for (const 名 of ['magpie.app', 'Magpie.app']) {
      const 应用 = join(目录, 名)
      try {
        if (statSync(join(应用, 'Contents', 'MacOS', 'magpie')).isFile()) return { 应用 }
      } catch { /* 继续找其他安装位置 */ }
    }
  }
  const 命令 = 找命令('magpie', 环境, { platform: 平台 })
  return 命令 ? { 命令 } : null
}

function 打开Magpie应用(应用) {
  return new Promise((resolve, reject) => {
    execFile('/usr/bin/open', ['-a', 应用], { timeout: 4000 }, error => error ? reject(error) : resolve())
  })
}

function 跑(argv, timeout = 20000) {
  return new Promise(done => execFile(argv[0], argv.slice(1), { env: 干净环境(), timeout, maxBuffer: 1 << 20, windowsHide: true },
    (error, stdout, stderr) => done({ code: error ? (typeof error.code === 'number' ? error.code : -1) : 0,
      stdout: String(stdout || ''), stderr: String(stderr || ''), 超时: !!error?.killed, 出错: error && typeof error.code !== 'number' ? error.message : '' })))
}

/** `codex login status`：退出码 0 是已登录，输出说用哪种方式。 */
export function 解析Codex状态({ code, stdout, stderr, 超时, 出错 }) {
  const text = `${stdout}\n${stderr}`.trim()
  if (超时) return { 登录: null, 说明: '检查超时' }
  if (出错) return { 登录: null, 说明: 出错 }
  if (code === 0) return { 登录: true, 说明: /ChatGPT/i.test(text) ? 'ChatGPT 账号' : /api key/i.test(text) ? 'API Key' : text.split('\n')[0] }
  if (/not logged in/i.test(text)) return { 登录: false, 说明: '未登录' }
  return { 登录: null, 说明: text.split('\n').pop() || `退出码 ${code}` }
}

/** `claude auth status --json`：JSON 里的 loggedIn 为准。 */
export function 解析Claude状态({ code, stdout, stderr, 超时, 出错 }) {
  if (超时) return { 登录: null, 说明: '检查超时' }
  if (出错) return { 登录: null, 说明: 出错 }
  let value
  try { value = JSON.parse(stdout) } catch { return { 登录: null, 说明: `${stdout}\n${stderr}`.trim().split('\n').pop() || `退出码 ${code}` } }
  if (!value.loggedIn) return { 登录: false, 说明: '未登录' }
  const 订阅 = value.subscriptionType ? ` · ${value.subscriptionType[0].toUpperCase()}${value.subscriptionType.slice(1)} 订阅` : ''
  const 方式 = value.authMethod === 'claude.ai' ? `Claude 账号${订阅}` : value.authMethod === 'console' || value.authMethod === 'apiKey' ? 'Anthropic Console（API 计费）' : String(value.authMethod || '已登录')
  return { 登录: true, 说明: 方式, 账号: value.email || '' }
}

export async function 检查一个(key, { 刷新 = false } = {}) {
  let where
  try { where = 程序位置(key) } catch (error) { return { 程序: { 在: false, 说明: error.message }, 登录: null, 说明: '程序不在，查不了登录' } }
  if (是ACP(key)) {
    const Agent = Agent按键[key]
    const [版本, 状态] = await Promise.all([跑([...where.命令, ...where.版本参数], 10000),
      key === 'kimiCode' ? 查Kimi账号(Agent, { 刷新 }).then(账号 => 账号?.登录 ? { code: 0 } : null)
      : Agent.ACP账号认证 ? ACP检查账号(Agent).then(登录 => 登录 === true ? { code: 0 } : null, error => ({
        code: error.code === -32000 || 要登录(error.message) ? 1 : -1, 出错: error.message,
      })) : where.状态 ? 跑([...where.命令, ...where.状态], 10000) : null])
    const 登录 = 状态?.code === 0 ? true : 状态?.code === 1 ? false : null
    return { 程序: { 在: 版本.code === 0, 版本: 版本.stdout.trim(), 说明: 版本.出错 || 版本.stderr.trim() },
      登录, 说明: 状态?.出错 || 状态?.stdout?.trim() || 状态?.stderr?.trim() || '',
      ...(key === 'doubaoWork' ? 解析豆包登录状态(状态 || {}) : {}), 登录命令: 登录命令(key) }
  }
  const [status, version] = await Promise.all([跑([...where.命令, ...where.状态]), where.版本参数 ? 跑([...where.命令, ...where.版本参数], 10000) : null])
  const 版本 = where.版本 || version?.stdout.trim().split(/\s+/)[0] || null
  return { 程序: { 在: true, 版本 }, 登录命令: 登录命令(key), ...(key === 'codex' ? 解析Codex状态(status) : 解析Claude状态(status)) }
}

/** 两边一起查：程序在不在、版本、登录了没有、用哪种方式。 */
export async function 检查子代理() {
  const 项们 = await Promise.all(外部Agent们.map(async 项 => [项.key, await 检查一个(项.key)]))
  return { ...Object.fromEntries(项们), 时间: Date.now() }
}

/* ───────── 试一次：用节点实际会用的程序和同一套项目沙箱，真跑一句最小的话 ─────────
   登录状态只说明本机存着登录信息；令牌失效、模型不支持、沙箱拦写入，都要真跑才看得出来。 */
const 试跑问题 = '只回复两个字母：ok'
const 有ok = text => /(^|[^a-z])ok([^a-z]|$)/i.test(String(text || '').trim())
const 要登录 = text => /(401|unauthori[sz]ed|authenticat|api key|\/login|not logged in|请先登录)/i.test(String(text || ''))
const Kimi套餐不可用 = /subscription does not have access to Kimi Code/i
const Kimi额度或权限错误 = /\b(?:402|403|429)\b|usage limit|insufficient (?:credit|balance)|credit balance|quota (?:exhausted|exceeded)|额度耗尽|余额不足|无使用权限/i

/** codex exec：退出码 0、写出的最后回答里有 ok 算跑通；失败取服务端报错原文。 */
export function 解析Codex试跑({ code, stdout = '', stderr = '', answer = '', 超时, 出错 }) {
  if (超时) return { 通过: false, 说明: '试跑超时' }
  if (出错) return { 通过: false, 说明: 出错 }
  if (code === 0 && 有ok(answer)) return { 通过: true, 说明: '回复了 ok' }
  const text = `${stdout}\n${stderr}`
  const 原文 = [...text.matchAll(/ERROR:\s*(\{.*\})/g)].map(m => { try { const v = JSON.parse(m[1]); return v.error?.message || v.message } catch { return '' } }).find(Boolean)
    || text.split('\n').map(line => line.trim()).filter(line => /error|denied|not permitted|unauthori/i.test(line)).pop()
    || `退出码 ${code}`
  return { 通过: false, 说明: 原文, ...(要登录(原文) ? { 需要登录: true } : {}) }
}

/** claude -p --output-format json：is_error 为准；401、令牌或 Key 失效提示重新登录。 */
export function 解析Claude试跑({ code, stdout = '', stderr = '', 超时, 出错 }) {
  if (超时) return { 通过: false, 说明: '试跑超时' }
  if (出错) return { 通过: false, 说明: 出错 }
  let value
  try { value = JSON.parse(stdout) } catch { return { 通过: false, 说明: `${stderr}\n${stdout}`.trim().split('\n').pop() || `退出码 ${code}` } }
  if (!value.is_error && 有ok(value.result)) return { 通过: true, 说明: '回复了 ok' }
  const 原文 = String(value.result || value.subtype || `退出码 ${code}`)
  return { 通过: false, 说明: 原文, ...(value.api_error_status === 401 || 要登录(原文) ? { 需要登录: true } : {}) }
}

// 输入当场关掉：codex exec 见到管道输入会一直等它结束。
const 跑在 = (spec, timeout) => new Promise(done => {
  const 开始 = Date.now()
  const child = execFile(spec.argv[0], spec.argv.slice(1), { env: spec.env, cwd: spec.cwd, timeout, maxBuffer: 1 << 21, windowsHide: true },
    (error, stdout, stderr) => done({ code: error ? (typeof error.code === 'number' ? error.code : -1) : 0,
      stdout: String(stdout || ''), stderr: String(stderr || ''), 超时: !!(error?.killed || error?.signal) || Date.now() - 开始 >= timeout,
      出错: error && typeof error.code !== 'number' && !error.killed && !error.signal ? error.message : '' }))
  child.stdin?.end()
})

/** 设置：这次试哪个模型、几档（新建项目表单还没有项目，直接给；项目里给的是那个项目选的）。 */
export async function 试跑子代理(key, { 管理端口, 设置 = {} } = {}) {
  const where = 程序位置(key), 根 = realpathSync(await mkdtemp(join(tmpdir(), 'Blueprint-子代理试跑-')))
  const 开始 = Date.now()
  try {
    // 和外部 Worker 同一个程序、同一套边界（项目根换成这个用完就删的临时目录）、同样接上的模型参数。
    const 范围 = 试跑范围(根, key)
    const 套 = (argv, env = 干净环境()) => {
      const spec = 隔离命令({ argv, cwd: 根, env }, 范围)
      return { ...spec, env: 外部环境(key, spec.env) }
    }
    let 结果
    if (是ACP(key)) {
      try {
        const { 文, stopReason } = await ACP试跑(Agent按键[key], 根, 试跑问题, 设置)
        const 通过 = stopReason === 'end_turn' && 有ok(文)
        结果 = { 通过, 说明: 通过 ? '试跑通过' : 'Agent 没有完成试跑' }
      } catch (error) {
        const 套餐不可用 = key === 'kimiCode' && Kimi套餐不可用.test(error.message)
        const 额度或权限 = key === 'kimiCode' && (套餐不可用 || Kimi额度或权限错误.test(error.message))
        const 需要登录 = !额度或权限 && (error.code === -32000 || 要登录(error.message) || (key === 'pi' && /no (?:model|credentials)/i.test(error.message)))
        const 说明 = 套餐不可用 ? '当前订阅无法使用 Kimi Code。' : 需要登录 ? Agent按键[key].登录提示 || error.message : error.message
        结果 = { 通过: false, 说明, 需要登录 }
      }
    } else if (key === 'codex') {
      try {
        const 回答 = join(根, '回答.txt')
        const 连接 = await Codex连接参数(设置.model, 干净环境())
        const 参数 = [...连接.参数, ...启动参数Of('codex', 连接.provider ? { effort: 设置.effort } : 设置)]
        const 权限参数 = process.platform === 'win32' ? WindowsCodex沙箱参数() : ['--dangerously-bypass-approvals-and-sandbox']
        const run = await 跑在(套([...where.命令, 'exec', ...参数, '--skip-git-repo-check', '--ephemeral',
          ...权限参数, '-o', 回答, 试跑问题], 连接.env), 120000)
        结果 = 解析Codex试跑({ ...run, answer: await readFile(回答, 'utf8').catch(() => '') })
      } catch (error) { 结果 = { 通过: false, 说明: error.message } }
    } else {
      const spec = 套([...where.命令, '-p', 试跑问题, '--max-turns', '1', '--output-format', 'json',
        ...(process.platform === 'win32' ? ['--tools', '', '--no-session-persistence'] : []), ...启动参数Of('claudeCode', 设置)])
      try {
        spec.env = await MagpieClaude环境(设置.model, spec.env)
        结果 = 解析Claude试跑(await 跑在(spec, 120000))
      } catch (error) { 结果 = { 通过: false, 说明: error.message } }
    }
    return { ...结果, model: 设置.model || '', effort: 设置.effort || '', 用时: Date.now() - 开始, 时间: Date.now() }
  } finally { await rm(根, { recursive: true, force: true }) }
}

/* ───────── 可选的模型和思考程度 ───────── */
// Claude Code 明确支持的模型别名和 --effort 档位。
export const Claude模型们 = Object.freeze([
  { id: 'fable', 名字: 'Fable' }, { id: 'opus', 名字: 'Opus' }, { id: 'sonnet', 名字: 'Sonnet' },
])
export const Claude档们 = Object.freeze(['low', 'medium', 'high', 'xhigh', 'max'])

/** `codex debug models` 的目录：只留列给用户看的那几个，带各自支持的思考档位和默认档。 */
export function 解析Codex模型(text) {
  const value = JSON.parse(text), rows = Array.isArray(value) ? value : value?.models || []
  return rows.filter(row => row?.slug && (row.visibility === undefined || row.visibility === 'list')).map(row => ({
    id: row.slug, 名字: row.display_name || row.slug, 默认档: row.default_reasoning_level || '',
    档们: (row.supported_reasoning_levels || []).map(level => typeof level === 'string' ? level : level?.effort).filter(Boolean),
  }))
}

/** 查 Codex 这个账号能用的模型：在和外部 Worker 一样的边界里跑，不改用户 ~/.codex 里的缓存。 */
async function 查Codex模型() {
  const where = 程序位置('codex'), 根 = realpathSync(await mkdtemp(join(tmpdir(), 'Blueprint-子代理模型-')))
  try {
    const spec = 隔离命令({ argv: [...where.命令, 'debug', 'models'], cwd: 根, env: 干净环境() }, 试跑范围(根, 'codex'))
    const run = await 跑在({ ...spec, env: 外部环境('codex', spec.env) }, 60000)
    if (run.code !== 0) throw new Error(run.超时 ? '查模型超时' : (run.stderr || run.stdout).trim().split('\n').pop() || `退出码 ${run.code}`)
    return 解析Codex模型(run.stdout)
  } finally { await rm(根, { recursive: true, force: true }) }
}

export const 登录命令 = (key, region) => {
  if (region !== undefined && (key !== 'kimiCode' || region !== 'mainland-cn')) throw new Error('登录区域无效')
  const where = 程序位置(key)
  if (key === 'zcode') return process.platform === 'darwin' ? 终端命令(['/usr/bin/open', '-a', 'ZCode'], process.platform) : ''
  const env = key === 'pi' && process.platform === 'win32' ? { PI_CODING_AGENT_DIR: PiWindows设置目录() } : undefined
  return 终端命令([...where.命令, ...where.登录, ...(region ? ['--region', region] : [])], process.platform, env)
}

/** 开一个终端窗口跑原生登录（macOS 终端、Windows PowerShell）；登录走对方自己的网页流程，Blueprint 不经手凭据。 */
async function 开终端登录(key, region) {
  const command = 登录命令(key, region)
  if (key === 'zcode') {
    if (process.platform === 'darwin') await new Promise((resolve, reject) => {
      execFile('/usr/bin/open', ['-a', 'ZCode'], error => error ? reject(error) : resolve())
    })
    return command
  }
  try {
    await 开终端跑({ 名字: `登录-${key}`, 开头: `正在用 ${是ACP(key) ? '' : 'Blueprint 自带的 '}${名字[key]} 登录……`, 命令: command,
      结尾: '结束后回到 Blueprint，「Agent 选择」页会自动刷新。这个窗口可以关掉。' })
  } catch (error) {
    if (region) throw new Error(`${error.message} ${command}`)
    throw error
  }
  return command
}

/* ───────── 测试记录：哪家 → 最近一次测试的结果（带当时的模型和思考程度） ─────────
   换模型不用重新测（10-18 用户）；重新登录才作废。 */
export const 测试结果Of = (记录, key) => typeof 记录?.[key]?.通过 === 'boolean' ? 记录[key] : null
const 已通过Agent检测 = (记录, key) => 测试结果Of(记录, key)?.通过 === true
  || (Magpie已适配(key) && 测试结果Of(记录, Magpie测试键(key))?.通过 === true)
const 可测试 = (key, 检查) => 检查?.程序?.在 === true && (检查.登录 === true || (是ACP(key) && 检查.登录 == null))
const 用Magpie = (key, 设置) => 用Magpie模型(key, 设置?.model)
const 就绪Of = (检查, 测试, 范围) => Object.fromEntries(范围.map(key => [key,
  可测试(key, 检查?.[key]) && 测试结果Of(测试, key)?.通过 === true]))

const 项目设置栏 = ['模型', '偏好']
const 设置栏 = ['开关', ...项目设置栏]
const 合并设置 = (旧, 改动) => 验子代理设置(Object.fromEntries(设置栏.map(栏 => [栏, { ...旧[栏], ...改动?.[栏] }])))
const 项目设置差异 = (旧, 新) => Object.fromEntries(项目设置栏.map(栏 => [栏, Object.fromEntries(Object.entries(新[栏])
  .filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(旧[栏]?.[key])))]))

/** 项目根Of：会话号 → 项目文件夹（studio 的项目文件夹()）。模型、思考程度、偏好按项目存；开关和就绪状态本机共用。
 * 测试记录路径：记测试结果的文件（不给就只记在内存里）。默认设置：新建项目沿用的那一份（defaults 的 外部agent/默认设置.js）。
 * 全局模型Of：会话号 → 项目的全局模型（0 号会话的那一份）。试跑、检查一个：测试换假的用。 */
export function 子代理HTTP(json, { 管理端口, 项目根Of, 认项目, 测试记录路径, 保存全局模型, 默认设置, 全局模型Of = async () => null,
  试跑 = 试跑子代理, 检查 = 检查一个, 查模型 = 查Codex模型, 查ACP模型 = ACP模型目录, 查Claude模型 = 查Claude模型目录,
  查Codex当前 = async ({ 根, 设置 }) => ({ 当前: await Codex当前模型(根, 设置) }),
  读Magpie = 查Magpie, 检测Magpie安装 = 查Magpie安装, 打开Magpie = 打开Magpie应用,
  装 = async () => { throw new Error('这里装不了，请到侧栏「插件」的官方插件里安装') } } = {}) {
  if (!默认设置) throw new Error('子代理HTTP 要给 默认设置')
  let 上次 = null, 状态序 = 0, codex模型 = null, 测试 = null, 正在读测试 = null, 正在存测试 = Promise.resolve()
  let Magpie目录 = null, Magpie待返回 = null, Magpie查于 = 0, Magpie连接中 = null, Magpie安装 = null
  const 查Magpie状态 = async (刷新 = false) => {
    if (Magpie待返回) return Magpie待返回
    if (!刷新 && Magpie目录 && Date.now() - Magpie查于 < 5000) return Magpie目录
    Magpie待返回 = Promise.resolve().then(读Magpie).catch(() => ({ 已连接: false, 模型们: [] })).then(结果 => {
      记分工网关(结果)
      Magpie安装 = 结果.已连接 ? null : 检测Magpie安装()
      Magpie目录 = { ...结果, 已安装: 结果.已连接 || !!Magpie安装 }
      Magpie查于 = Date.now()
      return Magpie目录
    }).finally(() => { Magpie待返回 = null })
    return Magpie待返回
  }
  const 已停用Magpie = { 已启用: false, 已连接: false, 模型们: [] }
  const Magpie已启用 = async () => (await 默认设置.read()).Magpie启用 !== false
  const MagpieOf = async (刷新 = false) => await Magpie已启用() ? { ...await 查Magpie状态(刷新), 已启用: true } : 已停用Magpie
  const Magpie面板状态 = async 状态 => ({ ...状态, 已启用: await Magpie已启用(), 适配执行者: Magpie适配执行者 })
  const 连接Magpie = () => {
    if (Magpie连接中) return Magpie连接中
    Magpie连接中 = (async () => {
      let 结果 = await 查Magpie状态(true)
      if (结果.已连接) return 结果
      if (!Magpie安装?.应用) return { ...结果, 连接问题: 结果.已安装 ? 'start-manually' : 'not-installed' }
      try { await 打开Magpie(Magpie安装.应用) }
      catch { return { ...结果, 连接问题: 'open-failed' } }
      const 截止 = Date.now() + 8000
      do {
        结果 = await 查Magpie状态(true)
        if (结果.已连接) return 结果
        await 等待(500)
      } while (Date.now() < 截止)
      return { ...结果, 连接问题: 'not-ready' }
    })().finally(() => { Magpie连接中 = null })
    return Magpie连接中
  }
  const 端口 = () => typeof 管理端口 === 'function' ? 管理端口() : 管理端口
  const 记录文件 = () => typeof 测试记录路径 === 'function' ? 测试记录路径() : 测试记录路径
  const 读测试 = async () => {
    if (测试) return 测试
    正在读测试 ||= (async () => {
      const file = 记录文件()
      try { 测试 = file ? JSON.parse(await readFile(file, 'utf8')) : {} } catch { 测试 = {} }
      if (!测试 || typeof 测试 !== 'object' || Array.isArray(测试)) 测试 = {}
      return 测试
    })()
    return 正在读测试
  }
  const 改测试 = 改 => {
    const next = 正在存测试.then(async () => {
      const 旧 = await 读测试(), 新 = { ...旧 }
      if (!改(新)) return
      const file = 记录文件()
      if (file) {
        await mkdir(dirname(file), { recursive: true })
        const 临时 = `${file}.${randomUUID()}.tmp`
        try { await writeFile(临时, JSON.stringify(新, null, 2)); await rename(临时, file) }
        finally { await rm(临时, { force: true }) }
      }
      测试 = 新
      状态序++
    })
    正在存测试 = next.catch(() => {})
    return next
  }
  // Codex 的模型目录跟账号走，十分钟内不重查；要刷新带 refresh=1。
  const Codex模型目录 = 刷新 => {
    if (codex模型?.待) return codex模型.待
    if (!刷新 && codex模型?.到期 > Date.now()) return codex模型.结果
    const 新 = {}
    新.待 = Promise.resolve().then(() => 查模型(端口()))
      .then(模型们 => ({ 模型们 }), error => ({ 模型们: [], 错: error.message }))
      .then(结果 => {
        if (codex模型 !== 新) return { 模型们: [] }
        新.结果 = 结果
        新.到期 = Date.now() + 600_000
        return 结果
      }).finally(() => { 新.待 = null })
    codex模型 = 新
    return 新.待
  }
  const ACP模型缓存 = new Map()
  function 读ACP模型(Agent, 根, 刷新 = false, model = '') {
    const 键 = JSON.stringify([Agent.key, 根, model])
    const 旧 = ACP模型缓存.get(键)
    if (旧?.待) return 旧.待
    if (!刷新 && 旧?.到期 > Date.now()) return 旧.结果
    for (const [id, 项] of ACP模型缓存) if (项.到期 <= Date.now()) ACP模型缓存.delete(id)
    const 新 = {}
    新.待 = Promise.resolve().then(() => 查ACP模型(Agent, { model, 根: 根 || undefined }))
      .then(结果 => ({ 当前: null, ...结果, 模型们: Array.isArray(结果?.模型们) ? 结果.模型们 : [] }),
        error => ({ 模型们: [], 当前: null, 错: error.message }))
      .then(结果 => {
        if (ACP模型缓存.get(键) !== 新) return { 模型们: [], 当前: null }
        新.结果 = 结果
        新.到期 = Date.now() + (结果.模型们.length ? 60_000 : 15_000)
        return 结果
      }).finally(() => { 新.待 = null })
    ACP模型缓存.set(键, 新)
    return 新.待
  }
  const 原生模型缓存 = new Map()
  const 读原生模型 = (key, 根, 设置, 刷新) => {
    const 查当前 = key === 'codex' ? 查Codex当前 : 查Claude模型
    if (key === 'codex' && 设置.model && 设置.effort) return null
    const 键 = JSON.stringify([key, 根, 设置.model, 设置.effort])
    const 旧 = 原生模型缓存.get(键)
    if (旧 && (!刷新 || 旧.待) && 旧.到期 > Date.now()) return 旧.结果
    for (const [id, 项] of 原生模型缓存) if (项.到期 <= Date.now()) 原生模型缓存.delete(id)
    const 新 = { 到期: Date.now() + 60_000, 待: true }
    新.结果 = Promise.resolve().then(() => 查当前({ 根: 根 || undefined, 设置 }))
      .catch(error => ({ 错: error?.message || String(error) })).finally(() => { 新.待 = false })
    原生模型缓存.set(键, 新)
    return 新.结果
  }
  const 目录Of = async (key, 根, 刷新, model = '', 本机) => {
    const 设置 = ((根 ? 读子代理开关(根) : 本机 ?? await 默认设置.read()).模型?.[key] ?? 默认子代理模型[key]) || {}
    const 网关目录 = Magpie已适配(key) ? MagpieOf().then(网关 => 网关.模型们.map(行 => ({
      ...行, 档们: Magpie模型档(key, 行),
    }))) : []
    if (是ACP(key)) {
      const Agent = Agent按键[key]
      const 查询模型 = model || 设置.model || ''
      const 查询Magpie = 用Magpie模型(key, 查询模型)
      const [目录, 网关] = await Promise.all([读ACP模型(Agent, 根, 刷新, 查询模型), 网关目录])
      if (查询Magpie) {
        const 原生 = 目录.错 ? (await 读ACP模型(Agent, 根, false)).模型们 : 目录.模型们
        const 当前档 = 目录.当前?.model === 查询模型 ? 目录.当前.effort : ''
        const 已选档 = 设置.model === 查询模型 ? 设置.effort : ''
        return { ...目录, 错: 网关.some(行 => 行.id === 查询模型) ? 目录.错 : '此 Magpie 模型暂不可用',
          设置, 模型们: [...原生.filter(行 => !用Magpie模型(key, 行.id)), ...网关],
          当前: { model: 查询模型, effort: 已选档 || 当前档 || '' } }
      }
      if (查询模型 && 目录.错) {
        const { 模型们 } = await 读ACP模型(Agent, 根, false)
        return { ...目录, 模型们: [...模型们, ...网关], 设置 }
      }
      const 模型们 = 网关.length ? [...目录.模型们, ...网关] : 目录.模型们
      if (model || (!设置.model && !设置.effort) || 目录.错) return { ...目录, 模型们 }
      const 生效模型 = 设置.model || 目录.当前?.model || ''
      const 生效档 = 设置.effort || (生效模型 === 目录.当前?.model ? 目录.当前.effort : '') || ''
      return { ...目录, 模型们, 设置, 当前: 生效模型 || 生效档 ? { model: 生效模型, effort: 生效档 } : null }
    }
    const 继承Codex项目档 = key === 'codex' && !用Magpie模型(key, model) && !用Magpie模型(key, 设置.model)
    const 查询设置 = model && model !== 设置.model ? { model, effort: 继承Codex项目档 ? 设置.effort || '' : '' } : 设置
    const Magpie = 用Magpie(key, 查询设置)
    const Claude网关 = Magpie && key === 'claudeCode'
    const [目录, 读取, 网关, Claude实际] = await Promise.all([key === 'codex' ? Codex模型目录(刷新) : null,
      读原生模型(key, 根, Claude网关 ? { model: '', effort: '' } : 查询设置, 刷新), 网关目录,
      Claude网关 && !查询设置.effort ? 读原生模型(key, 根, 查询设置, 刷新) : null])
    const 帐号 = Claude网关 ? Claude实际?.当前 : 读取?.当前
    const 模型们 = (目录?.模型们 || 读取?.模型们 || Claude模型们.map(项 => ({ ...项, 档们: Claude档们 }))).filter(项 => 项.id)
    模型们.push(...网关)
    const 生效模型 = Magpie ? 查询设置.model : 帐号?.model || 设置.model || ''
    const 档们 = key === 'claudeCode' ? 读取?.档们 ?? Claude档们 : undefined
    const 帐号档 = !Magpie || 帐号?.model === 生效模型 ? 帐号?.effort : ''
    const 生效档 = 帐号档 || 查询设置.effort || (key === 'codex' ? '' : 模型们.find(项 => 项.id === 生效模型)?.默认档) || ''
    const 错 = Claude网关 ? Claude实际?.错 : 目录?.错 || 读取?.错
    return { ...目录, ...读取, 错, 模型们, 设置,
      当前: 生效模型 || 生效档 ? { model: 生效模型, effort: 生效档 } : null, ...(档们 ? { 档们 } : {}) }
  }
  const 清模型 = key => {
    if (key === 'codex') codex模型 = null
    for (const id of ACP模型缓存.keys()) if (id.startsWith(`["${key}",`)) ACP模型缓存.delete(id)
    for (const id of 原生模型缓存.keys()) if (id.startsWith(`["${key}",`)) 原生模型缓存.delete(id)
  }
  // DSH 卡的模型就是项目的全局模型：一并带回，页面不另问。读的时候记下这个项目是哪个会话问的，保存以后再读还用它。
  const 会话们 = new Map()
  const 全局模型 = async 根 => { try { return 根 && 会话们.has(根) ? await 全局模型Of(会话们.get(根), 根) : null } catch { return null } }
  const 就绪状态 = async (设置, 记录, 范围 = Object.keys(名字), 刷新 = false) => {
    const 键们 = 范围.filter(key => 用Magpie(key, 设置.模型?.[key]))
    const 就绪 = 就绪Of(上次, 记录, 范围)
    if (!键们.length) return { 检查: 上次, 测试: 记录, 就绪 }
    const 网关 = await MagpieOf(刷新)
    const 测试 = { ...记录 }
    for (const key of 键们) {
      const 模型 = 设置.模型[key].model, 已测 = 记录[Magpie测试键(key)]
      测试[key] = 已测?.model === 模型 ? 已测 : null
      就绪[key] = 上次?.[key]?.程序?.在 === true && 网关.模型们.some(行 => 行.id === 模型) && 测试[key]?.通过 === true
    }
    return { 检查: 上次, 测试, 就绪 }
  }
  const 读 = async 根 => {
    const 模型 = await 全局模型(根), 记录 = await 读测试()
    const 默认 = await 默认设置.read()
    const 设置 = 根 ? { ...读子代理开关(根), 开关: 默认.开关, 共享能力: 默认.共享能力, 常驻: 默认.常驻 } : 默认
    const 原生测试 = Object.fromEntries(Object.keys(名字).map(key => [key, 测试结果Of(记录, key)]))
    const 可启用 = Object.fromEntries(Object.keys(名字).map(key => [key, 已通过Agent检测(记录, key)]))
    return { ...设置, 目录: Agent管理目录, ...(根 ? { 新建默认一致: JSON.stringify(验子代理设置(设置)) === JSON.stringify(验子代理设置(默认)) } : {}),
      ...await 就绪状态(设置, 记录), 原生测试, 可启用, 状态序, 项目: !!根, 全局模型: 模型 }
  }
  // 模型和偏好本次改了哪几项，就把哪几项记为新项目的初始值。
  const 项目保存结果 = async (根, 改动) => {
    let 默认保存错误
    if (项目设置栏.some(栏 => Object.keys(改动[栏]).length)) {
      try { await 默认设置.write(合并设置(await 默认设置.read(), 改动)) }
      catch (error) { 默认保存错误 = error.message }
    }
    return { ...(await 读(根)), ...(默认保存错误 ? { 默认保存错误 } : {}) }
  }
  const 根Of = async session => {
    if (!session) return null
    const 根 = await 项目根Of(String(session))
    if (!根) throw new Error('找不到这个项目')
    会话们.set(根, String(session))
    return 根
  }
  const 查询根 = 查询 => {
    const project = 查询.get('project'), session = 查询.get('session')
    return project && 认项目 ? 认项目({ 项目: project, session }) : 根Of(project || session)
  }
  const 要根 = async session => { const 根 = await 根Of(session); if (!根) throw new Error('先打开一个项目再改'); return 根 }
  const 验模型 = async (key, model, effort, 根 = null) => {
    if (typeof model === 'string' && model.startsWith('magpie:')) {
      if (!用Magpie模型(key, model)) throw new Error('这个 Agent 无法使用所选的 Magpie 模型')
      const 网关 = await MagpieOf()
      if (!网关.已启用) throw new Error(Magpie关闭提示)
      if (!网关.已连接) throw new Error('Magpie 未连接，请先启动 Magpie')
      const 行 = 网关.模型们.find(项 => 项.id === model)
      if (!行) throw new Error('这个模型已不在 Magpie 的模型列表中')
      if (effort && !Magpie模型档(key, 行).includes(effort)) throw new Error('当前模型不提供此思考强度')
      return
    }
    if (key === 'codex') {
      const 列表 = (await Codex模型目录(false)).模型们, 这个 = 列表.find(row => row.id === model)
      if (model && 列表.length && !这个) throw new Error(`Codex 没有「${model}」这个模型`)
      if (这个 && effort && 这个.档们.length && !这个.档们.includes(effort)) throw new Error(`${这个.名字} 没有「${effort}」这一档`)
    } else if (key === 'claudeCode') {
      if (effort && !Claude档们.includes(effort)) throw new Error(`Claude Code 没有「${effort}」这一档`)
    } else if (是ACP(key)) {
      if (!model && !effort) return
      if ((model && !ACP模型标识(model)) || (effort && !ACP模型标识(effort))) throw new Error('外部 Agent 的模型或思考强度无效')
      const 目录 = await 读ACP模型(Agent按键[key], 根, false, model)
      if (目录.错) throw new Error(目录.错)
      const 行 = 目录.模型们.find(项 => 项.id === (model || 目录.当前?.model))
      if (model && !行 && model !== 目录.当前?.model) throw new Error('当前 Agent 不提供此模型')
      if (effort && !(行?.档们 ?? 目录.档们 ?? []).includes(effort)) throw new Error('当前模型不提供此思考强度')
    } else throw new Error('没有这家 Agent')
  }
  // 带 key 只查那一家（页面上点那张卡的「检测」）；两家的结果合在一份里。
  // 查出来程序不在或没登录（登录灯不亮），这家以前的测试结果就不算数了，删掉：测试记录还通过＝最近一次三盏灯全绿，
  // 宿主照它决定节点能不能派这家（defaults 外部agent/可派.js；11-25 用户「三个灯全绿的时候才进入可排节点名单」）。
  const 待测 = new Map()
  const 清测试 = key => {
    待测.delete(key)
    清模型(key)
    return 改测试(记录 => Object.hasOwn(记录, key) && delete 记录[key])
  }
  const 查着 = new Map(), 查于 = new Map()
  const 查 = async (key, 用近期结果 = false) => {
    if (!key) {
      await Promise.all(Object.keys(名字).map(k => 查(k, 用近期结果)))
      return 上次
    }
    if (!Object.hasOwn(名字, key)) throw new Error('没有这家 Agent')
    if (查着.has(key)) return 查着.get(key)
    if (用近期结果 && Date.now() - (查于.get(key) ?? 0) < 15000) return 上次
    const 这次 = (async () => {
      const 这家 = await 检查(key, { 刷新: !用近期结果 })
      if (!可测试(key, 这家)) await 清测试(key)
      if (Magpie已适配(key) && !这家.程序?.在) await 清测试(Magpie测试键(key))
      查于.set(key, Date.now())
      状态序++
      return (上次 = { ...上次, [key]: 这家, 时间: Date.now() })
    })().finally(() => 查着.delete(key))
    查着.set(key, 这次)
    return 这次
  }
  const 外部状态 = async (根, { 立即 = false, 键们, 仅入口 = false } = {}) => {
    const 读开关 = async () => (await 默认设置.read()).开关
    // 画布预读只用本机最近通过的记录。打开表单和提交仍走下面的实时检查。
    if (仅入口 && !立即) {
      const 默认 = await 默认设置.read(), 记录 = await 读测试()
      const { 模型 } = 根 ? 读子代理开关(根) : 默认
      const 就绪 = {}
      for (const key of Object.keys(名字)) {
        if (!默认.开关[key]) continue
        if (用Magpie(key, 模型?.[key])) {
          const model = 模型[key].model, 测 = 记录[Magpie测试键(key)]
          就绪[key] = 默认.Magpie启用 !== false && 测?.通过 === true && 测.model === model
            && (!Magpie目录 || Magpie目录.模型们.some(项 => 项.id === model))
        } else 就绪[key] = 测试结果Of(记录, key)?.通过 === true
      }
      return { 开关: 默认.开关, 就绪 }
    }
    const 开关 = await 读开关()
    // 确认方案只重查实际选中的外部 Agent。仅用 DSH 时只需本机开关。
    const 范围 = Object.keys(名字).filter(key => !键们 || 键们.includes(key))
    if (!范围.length) return { 开关, 就绪: {} }
    await Promise.all(范围.filter(key => 开关[key]).map(key => 查(key, !立即)))
    const { 就绪 } = await 就绪状态(根 ? 读子代理开关(根) : await 默认设置.read(), await 读测试(), 范围, 立即)
    return { 开关: await 读开关(), 就绪 }
  }
  const 首页模型目录 = async 根 => {
    const { 开关, 就绪 } = await 外部状态(根)
    const 本机 = await 默认设置.read()
    const 外部们 = await Promise.all(外部Agent们.map(async Agent => {
      const { key } = Agent, 可用 = 开关[key] === true && 就绪[key] === true
      const { 模型们, 当前, 档们 } = 可用 ? await 目录Of(key, 根, false, '', 本机) : { 模型们: [], 当前: null }
      return { key, 可用, 模型们, 当前, ...(档们 ? { 档们 } : {}) }
    }))
    return { 外部们 }
  }
  const 刷新已有测试 = async () => {
    const 记录 = await 读测试()
    const 检测 = Object.keys(名字).filter(key => 已通过Agent检测(记录, key)).map(key => 查(key, true))
    if (Magpie适配执行者.some(key => 记录[Magpie测试键(key)]?.通过)) 检测.push(MagpieOf())
    await Promise.all(检测)
  }
  const 验开启 = async (key, 设置) => {
    if (!Object.hasOwn(名字, key)) throw new Error('没有这家 Agent')
    const now = (await 查(key))[key]
    if (!now.程序.在) throw new Error(`${名字[key]} 程序不在：${now.程序.说明}`)
    // 开关保留用户对 Agent 的选择。模型和网关的实时可用性由就绪状态判断。
    if (已通过Agent检测(await 读测试(), key)) return
    if (用Magpie(key, 设置.模型?.[key])) throw new Error('请先用选中的 Magpie 模型通过检测')
    if (!可测试(key, now)) throw new Error(`${名字[key]} 还没登录或登录状态查不清，先重新登录`)
    throw new Error(`${名字[key]} 还没测试通过，先点「检测」`)
  }
  const 验设置变化 = async (设置, 旧, 根 = null) => {
    for (const key of Object.keys(名字)) {
      const 选 = 设置.模型[key], 前 = 旧.模型[key]
      if (选?.model !== 前?.model || 选?.effort !== 前?.effort) await 验模型(key, 选.model, 选.effort, 根)
      if (设置.开关[key] && !旧.开关[key]) await 验开启(key, 设置)
    }
  }
  const 体 = async req => { let body = ''; for await (const chunk of req) body += chunk; return JSON.parse(body || '{}') }
  let 正在保存 = Promise.resolve()
  const 排队保存 = fn => {
    const next = 正在保存.then(fn)
    正在保存 = next.catch(() => {})
    return next
  }
  const http = async (req, res, rel) => {
    try {
      if (rel === '/api/subagents/status' && req.method === 'GET') return json(res, 200, { ok: true, value: await 外部状态() })
      if (rel === '/api/subagents/magpie' && req.method === 'GET') {
        const 刷新 = new URL(req.url, 'http://x').searchParams.get('refresh') === '1'
        return json(res, 200, { ok: true, value: await Magpie面板状态(await 查Magpie状态(刷新)) })
      }
      if (rel === '/api/subagents/magpie/connect' && req.method === 'POST') {
        validateConnectionRequest(req)
        return json(res, 200, { ok: true, value: await Magpie面板状态(await 连接Magpie()) })
      }
      if (rel === '/api/subagents/magpie/switch' && req.method === 'POST') {
        validateConnectionRequest(req)
        const { on } = await 体(req)
        if (typeof on !== 'boolean') throw new Error('Magpie 开关值无效')
        return await 排队保存(async () => {
          const 状态 = await 查Magpie状态(true)
          if (on && (!状态.已连接 || 状态.目录失败 || !状态.模型们.length)) {
            const message = !状态.已连接 ? '请先连接 Magpie' : 状态.目录失败 ? '模型目录暂不可用' : '还没有可用模型'
            return json(res, 200, { ok: false, message, value: await Magpie面板状态(状态) })
          }
          await 默认设置.write({ ...await 默认设置.read(), Magpie启用: on })
          return json(res, 200, { ok: true, value: await Magpie面板状态(状态) })
        })
      }
      if (rel === '/api/subagents/quota' && req.method === 'GET') {
        const { 开关, 就绪 } = await 外部状态()
        const kimiCode = 开关.kimiCode && 就绪.kimiCode
          ? await 读Kimi额度(Agent按键.kimiCode, { 刷新: new URL(req.url, 'http://x').searchParams.get('refresh') === '1' }) : null
        return json(res, 200, { ok: true, value: { kimiCode } })
      }
      if (rel === '/api/subagents/home-models' && req.method === 'GET') {
        const 根 = await 查询根(new URL(req.url, 'http://x').searchParams)
        return json(res, 200, { ok: true, value: await 首页模型目录(根) })
      }
      if (rel === '/api/subagents' && req.method === 'GET') return json(res, 200, { ok: true, value: await 读(await 根Of(new URL(req.url, 'http://x').searchParams.get('session'))) })
      if (rel === '/api/subagents/check' && req.method === 'POST') { const { session, key } = await 体(req); await 查(key); return json(res, 200, { ok: true, value: await 读(await 根Of(session)) }) }
      if (rel === '/api/subagents/defaults' && req.method === 'POST') return await 排队保存(async () => {
        const body = await 体(req), 旧 = await 默认设置.read()
        const 设置 = body.改动 ? 合并设置(旧, body.改动) : 验子代理设置(body)
        await 验设置变化(设置, 旧)
        await 默认设置.write(设置)
        return json(res, 200, { ok: true, value: await 读(null) })
      })
      if (rel === '/api/subagents/save' && req.method === 'POST') return await 排队保存(async () => {
        const body = await 体(req), 根 = await 要根(body.session), 旧 = 读子代理开关(根)
        const 本机 = await 默认设置.read(), 原 = { ...旧, 开关: 本机.开关 }
        // 只有明确修改的开关才写入本机设置。旧版整份项目快照只用于模型和偏好。
        const 设置 = body.改动 ? 合并设置(原, body.改动) : 验子代理设置({ ...body, 开关: 本机.开关 })
        await 验设置变化(设置, 原, 根)
        const 改动 = 项目设置差异(旧, 设置)
        const 改项目 = 项目设置栏.some(栏 => Object.keys(改动[栏]).length)
        const 改开关 = Object.keys(默认子代理开关).some(key => 设置.开关[key] !== 本机.开关[key])
        const 全局 = body.全局模型, 前全局 = await 全局模型(根)
        const 改全局 = 全局 && ['provider', 'model', 'reasoningEffort'].some(key => (全局[key] || '') !== (前全局?.[key] || ''))
        if (改全局 && !保存全局模型) throw new Error('项目模型服务还没加载')
        if (改项目) await 写子代理设置(根, { ...设置, 开关: 旧.开关 })
        try {
          if (改全局) await 保存全局模型(String(body.session), 全局, 根)
          if (改开关) await 默认设置.write(合并设置(本机, { ...改动, 开关: 设置.开关 }))
        }
        catch (error) {
          if (改项目) {
            if (旧.设过) await 写子代理设置(根, 旧)
            else await rm(子代理开关路径(根), { force: true })
          }
          throw error
        }
        return json(res, 200, { ok: true, value: 改开关 ? await 读(根) : await 项目保存结果(根, 改动) })
      })
      if (rel === '/api/subagents/switch' && req.method === 'POST') return await 排队保存(async () => {
        const { key, on, session, agent } = await 体(req), 根 = await 根Of(session)
        if (key === '共享能力' || key === '常驻') {
          validateConnectionRequest(req)
          if (typeof on !== 'boolean' || !外部Agent们.some(项 => 项.key === agent)) throw new Error(`没有这个外部 Agent 的${key === '共享能力' ? '共享设置' : '常驻设置'}`)
          const 本机 = await 默认设置.read()
          await 默认设置.write({ ...本机, [key]: { ...本机[key], [agent]: on } })
          return json(res, 200, { ok: true, value: await 读(根) })
        }
        if (!Object.hasOwn(默认子代理开关, key) || typeof on !== 'boolean') throw new Error('没有这个开关')
        const 旧 = await 默认设置.read(), 新 = 合并设置(旧, { 开关: { [key]: on } })
        if (新.开关[key] !== on) throw new Error('外部 Agent 都关着时，DeepSeek Harness 不能关')
        await 验设置变化(根 ? { ...新, 模型: 读子代理开关(根).模型 } : 新, 根 ? { ...旧, 模型: 读子代理开关(根).模型 } : 旧, 根)
        await 默认设置.write(新)
        return json(res, 200, { ok: true, value: await 读(根) })
      })
      if (rel === '/api/subagents/try' && req.method === 'POST') {
        // 带 model／effort 就试这一组（新建项目表单），否则试这个项目选的。
        const body = await 体(req), { key, session } = body, 根 = await 根Of(session)
        if (!Object.hasOwn(名字, key)) throw new Error('没有这家 Agent')
        const 设置 = 'model' in body || 'effort' in body ? { model: String(body.model ?? ''), effort: String(body.effort ?? '') } : (根 ? 读子代理开关(根) : await 默认设置.read()).模型[key] || {}
        const 当前检查 = (await 查(key, true))[key]
        const Magpie = 用Magpie(key, 设置)
        if (设置.model?.startsWith('magpie:')) await 验模型(key, 设置.model, 设置.effort, 根)
        if (Magpie || 是ACP(key) ? !当前检查?.程序?.在 : !可测试(key, 当前检查)) return json(res, 200, { ok: true, value: await 读(根) })
        const 测试键 = Magpie ? Magpie测试键(key) : key
        const 本次 = Symbol(key)
        待测.set(测试键, 本次)
        try {
          const 结果 = await 试跑(key, { 管理端口: 端口(), 设置 })
          await 改测试(记录 => {
            if (待测.get(测试键) !== 本次) return false
            // 丢掉登录期间读到的目录。Pi 保留现有登录也能添加其他套餐。
            if (结果.通过 && (key === 'pi' || !测试结果Of(记录, key)?.通过)) 清模型(key)
            记录[测试键] = Magpie ? { ...结果, model: 设置.model } : 结果
            return true
          })
        } finally { if (待测.get(测试键) === 本次) 待测.delete(测试键) }
        return json(res, 200, { ok: true, value: await 读(根) })
      }
      if (rel === '/api/subagents/models' && req.method === 'GET') {
        const 查询 = new URL(req.url, 'http://x').searchParams
        const key = 查询.get('agent'), 刷新 = 查询.get('refresh') === '1'
        if (key && !Object.hasOwn(名字, key)) throw new Error('没有这家 Agent')
        const model = 查询.get('model') || ''
        const 可查模型 = 是ACP(key) || ['codex', 'claudeCode'].includes(key)
        if (model && (!可查模型 || !安全Agent模型名(key, model))) throw new Error('外部 Agent 模型无效')
        const 根 = await 查询根(查询)
        const keys = key ? [key] : ['codex', 'claudeCode']
        const value = Object.fromEntries(await Promise.all(keys.map(async key => [key, await 目录Of(key, 根, 刷新, model)])))
        return json(res, 200, { ok: true, value })
      }
      if (rel === '/api/subagents/model' && req.method === 'POST') return await 排队保存(async () => {
        const { key, model = '', effort = '', session } = await 体(req), 根 = await 要根(session)
        await 验模型(key, model, effort, 根)
        const 旧 = 读子代理开关(根), 新 = await 写子代理模型(key, { model, effort }, 根)
        return json(res, 200, { ok: true, value: await 项目保存结果(根, 项目设置差异(旧, 新)) })
      })
      if (rel === '/api/subagents/pref' && req.method === 'POST') return await 排队保存(async () => {
        const { key, text, session } = await 体(req), 根 = await 要根(session)
        const 旧 = 读子代理开关(根), 新 = await 写选择偏好(key, text, 根)
        return json(res, 200, { ok: true, value: await 项目保存结果(根, 项目设置差异(旧, 新)) })
      })
      // 程序不在（dsh 不随装 Codex、Claude Code）：请 dsh 装和当前版本同一份的提供方包，只装不启用（11-30，借来的/装提供方.js）。装完重新检查这一家。
      if (rel === '/api/subagents/install' && req.method === 'POST') {
        const { session, key } = await 体(req)
        const 结果 = await 装(key)
        await 查(key)
        return json(res, 200, { ok: true, value: { ...(await 读(await 根Of(session))), 安装: 结果 } })
      }
      if (rel === '/api/subagents/login' && req.method === 'POST') {
        const { key, region } = await 体(req)
        const 命令 = await 开终端登录(key, region)
        // 重新登录以后，这家以前的测试结果都不再算数
        await 清测试(key)
        查于.delete(key)
        return json(res, 200, { ok: true, value: { 命令 } })
      }
      return json(res, 404, { ok: false, message: '没有这条 Agent 选择的接口' })
    } catch (error) { return json(res, 200, { ok: false, message: error.message }) }
  }
  return Object.assign(http, { 外部状态, 验模型, 刷新已有测试 })
}
