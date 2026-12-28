/**
 * 外部节点（11-22 自由蓝图）：类型是 codex、claude-code 的节点没有 DeepSeek 会话，由这里替它跑官方命令行。
 * 用户：「把 codex 和 Claude code 的子节点功能加回去」（11-18）；11-22 起不再由任务驱动：用户点开始，宿主把【开场】＋【开工】
 * （跑过的送【继续】）拼成一段交进来（`开工外部worker(根, 编号, 话)`），这里在项目里、套着和节点一样的边界启动它；用户点暂停就停进程。
 * 每次开始都是一个新进程，没有接着上一次的对话。
 *
 * - 每次启动先把实际传入的完整 prompt 和模型记进 `系统文档/外部run/<编号>/第N次.jsonl`，再原样记录它吐出的每一步；
 *   不在跑命令 30 分钟、在跑命令 2 小时没动静就停掉它。
 * - 做完：它最后说的话、系统看到的（改过的文件、跑过的命令、用量）记在节点表那一行的「外部」（`lastHandoff`、`lastReport`）。
 *   不交任务（没有任务了）；别的节点要它的结果，读文件夹里的文件。
 * - 出错分三类（1.1.8 实测）：服务忙或网断自动再试一次；登录、额度、模型、程序这类要用户处理的，停着、记下原因（`reason`）；
 *   别的（活太大、很久没动静、没说话就退出）照实记"没做到"。不自动换 DeepSeek。
 *
 * 「外部」记它到哪了：第几次（attempt）、state（running 在做／retrying 等自动再试／blocked 停着等处理／done 做完了）、进程号、
 * 用量、Claude Code 自己报的额度。进程只活在这个服务进程里；Blueprint 重起、按暂停以后，图上画成停着，用户再点开始重新开一次。
 *
 * 11-25 起 Codex 节点不走这里的 `codex exec`，改走 `Codex会话.js`（app-server：一条会话、随时插话、接着上一轮）；
 * 11-26 起 Claude Code 节点也不走这里的 `claude -p`，改走 `Claude会话.js`（流式输入，同一套对话流）。这里的一次性跑法现在没有节点在用。
 * 下面几个对外的查询（在跑、停、清单、听变化）把两边会话一起算上，用的人不用分。
 */
import { spawn, execFile } from 'node:child_process'
import { mkdir, appendFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { 开信息库, 文档夹 } from '../内核/库.js'
import { 节点Of, 改外部 } from '../内核/节点.js'
import { 隔离命令 } from '../隔离.js'
import { 喊 } from '../会话事件.js'
import { 执行者们, 启动参数Of, 安全名 } from './开关.js'
import { 程序位置, 干净环境, 外部范围, 外部环境 } from './程序.js'
import { 过程步骤, 刚才 } from './过程.js'
import { Codex说, Codex在跑, Codex停, 关项目Codex, Codex清单, 听Codex变化 } from './Codex会话.js'
import { 外部Agent们 } from './目录.js'
import { 节点外部模型Of } from '../../../host/src/大师.js'
import { ACP说, ACP在跑, ACP停, ACP清单, 听ACP变化 } from './ACP会话.js'
import { Claude说, Claude在跑, Claude停, 关项目Claude, Claude清单, 听Claude变化 } from './Claude会话.js'

const 跑命令 = promisify(execFile)

/** 时限都可调（测试改小）。不按总时长算，在动就不掐。 */
export const 外部worker设置 = { 静默: 30 * 60_000, 命令静默: 2 * 3_600_000, 重试等: 60_000, 巡查: 60_000, 收尾等: 10_000, 刚才间隔: 15_000 }

/** 节点类型 → 执行者（`开关.js` 的 执行者们）。 */
export const 类型的执行者 = Object.freeze(Object.fromEntries(外部Agent们.map(项 => [项.类型, 项.executor])))
export const 外部执行者Of = 节 => Object.hasOwn(类型的执行者, 节?.类型) ? 执行者们[类型的执行者[节.类型]] : null
export const 是外部worker = 节 => !!外部执行者Of(节)

export const 外部记录夹相对 = 编号 => join(文档夹, '外部run', String(编号))

const 在跑 = new Map(), 启动中 = new Map(), 收尾中 = new Set()
const 键 = (根, 编号) => `${根}#${编号}`
const 库Of = 根 => 开信息库(根)
const 改 = (根, 编号, 改法) => { const 库 = 库Of(根); return 库 ? 改外部(库, 编号, 改法) : null }
const 丢 = (obj = {}, keys) => Object.fromEntries(Object.entries(obj || {}).filter(([k]) => !keys.includes(k)))

// 服务进程退出时，正在做的一起停掉；节点表里还记着 running，用户再点开始重新开一次。
let 退出钩子
function 装退出钩子() {
  if (退出钩子) return
  退出钩子 = () => { for (const 跑 of 在跑.values()) 杀组(跑.child.pid, 'SIGTERM') }
  process.once('exit', 退出钩子)
}
function 杀组(pid, signal) {
  if (!pid) return
  try { process.kill(-pid, signal) } catch { try { process.kill(pid, signal) } catch { /* 已经没了 */ } }
}

/** 上一个服务进程留下、还活着的那个程序（节点表里记着进程号）：确认是 Codex／Claude Code 才停，不误伤别的进程。 */
async function 停掉遗留(pid) {
  if (!pid) return
  try { process.kill(pid, 0) } catch { return }
  try {
    const { stdout } = await 跑命令('/bin/ps', ['-o', 'command=', '-p', String(pid)])
    if (!/codex|claude/i.test(stdout)) return
  } catch { return }
  杀组(pid, 'SIGTERM')
}

/**
 * 开始一个外部节点：`话` 是宿主拼好的第一句话（【开场】＋【开工】或【继续】）。在跑、正在启动就不动。
 * @returns {Promise<boolean>} 这次启动了没有
 */
export function 开工外部worker(根, 编号, 话) {
  编号 = String(编号)
  const key = 键(根, 编号)
  if (启动中.has(key)) return 启动中.get(key)
  const task = 开工(根, 编号, String(话 ?? '')).finally(() => { if (启动中.get(key) === task) 启动中.delete(key) })
  启动中.set(key, task)
  return task
}

/**
 * 节点自己选的模型（界面存在「外部」的 `模型`：`{ model, effort }`）。
 * 名字会接进启动参数，只认字母、数字和 . _ : -（同 `开关.js`），不合的那一格当没写。
 */
export function 节点的模型(节) {
  const 原 = 节点外部模型Of(节)
  const 取 = 值 => typeof 值 === 'string' && 安全名.test(值.trim()) ? 值.trim() : ''
  const 选 = { model: 取(原?.model), effort: 取(原?.effort) }
  return 选.model || 选.effort ? 选 : null
}

async function 开工(根, 编号, prompt) {
  const key = 键(根, 编号)
  if (在跑.has(key)) return false
  const 库 = 库Of(根), 节 = 库 && 节点Of(库, 编号), 执行者 = 外部执行者Of(节)
  if (!执行者 || !prompt.trim()) return false
  // Windows 的权限由各自的会话启动器提供，旧的一次性入口沿用同一个会话。
  if (process.platform === 'win32') {
    const 说 = 节.类型 === 'codex' ? Codex说 : 节.类型 === 'claude-code' ? Claude说 : ACP说
    return Boolean(await 说(根, 编号, prompt, { 谁: '系统' }))
  }
  const 模型 = 节点的模型(节)
  if (!模型?.model || !模型.effort) throw new Error('请选择此节点的模型和思考强度，再开始工作')
  const ext = 节.外部 || {}
  const 次 = (ext.attempt || 0) + 1
  // 11-25 用户：「用户可以随便构建外置节点」——「Agent 选择」页的开关只管节点分工能不能派它，用户自己建的照常开工。
  await 停掉遗留(ext.pid)
  const 夹 = join(根, 外部记录夹相对(编号))
  await mkdir(夹, { recursive: true })
  const 记录 = join(夹, `第${次}次.jsonl`), 开始 = new Date()
  改(根, 编号, 旧 => ({ ...丢(旧, ['pid', 'reason', 'stopReason', 'endedAt', 'last', 'result']), attempt: 次, state: 'running', executor: 类型的执行者[节.类型],
    model: 模型.model || '', effort: 模型.effort || '', startedAt: 开始.toISOString(), log: join(外部记录夹相对(编号), `第${次}次.jsonl`),
    // 自动再试只试一次；用户点开始的，重新算。
    ...(ext.state === 'retrying' ? {} : { retried: false }) }))
  let child, 范围
  try {
    await appendFile(记录, 行文({ blueprint: 'input', attempt: 次, executor: 执行者.名字, startedAt: 开始.toISOString(),
      model: 模型.model || '', effort: 模型.effort || '', prompt, node: { id: 编号, name: 节.名字 } }))
    const where = 程序位置(执行者.开关)
    范围 = 外部范围(根, { 编号 }, 执行者.开关)
    const argv = 执行者.开关 === 'codex'
      ? [...where.命令, 'exec', ...启动参数Of('codex', 模型), '--ignore-user-config', '--ignore-rules', '--json', '--ephemeral',
        '--skip-git-repo-check', '--dangerously-bypass-approvals-and-sandbox', prompt]
      : [...where.命令, '-p', prompt, '--output-format', 'stream-json', '--verbose',
        '--permission-mode', 'bypassPermissions', '--no-session-persistence', '--setting-sources', 'project', '--strict-mcp-config',
        '--disable-slash-commands', '--tools', 'Bash,Read,Edit,Write,Glob,Grep', ...启动参数Of('claudeCode', 模型)]
    const spec = 隔离命令({ argv, cwd: 范围.根, env: 干净环境() }, 范围)
    spec.env = 外部环境(执行者.开关, spec.env)
    child = spawn(spec.argv[0], spec.argv.slice(1), { cwd: spec.cwd, env: spec.env, stdio: ['ignore', 'pipe', 'pipe'], detached: true })
    await new Promise((ok, bad) => { child.once('spawn', ok); child.once('error', bad) })
  } catch (error) {
    await appendFile(记录, 行文({ blueprint: 'start-failed', message: String(error.message || error) })).catch(() => {})
    await 停着(根, 编号, 次, `${执行者.名字} 的程序没启动起来：${error.message || error}`)
    return false
  }
  装退出钩子()
  const 跑 = { child, 次, 停因: null, 开始: 开始.getTime(), 执行者: 执行者.名字, prompt }
  在跑.set(key, 跑)
  变了()
  改(根, 编号, e => e.attempt === 次 ? { ...e, pid: child.pid } : e)
  void 盯着(根, 编号, 跑, { 执行者, 记录, 开始, 模型, 空间: 范围.根 }).catch(error => 喊(`外部节点 ${编号} 收尾出错`, error))
  return true
}

const 行文 = value => JSON.stringify({ at: new Date().toISOString(), ...value }) + '\n'

/** 读它吐出的每一步，记下来；同时看它在不在动、最后说了什么。 */
async function 盯着(根, 编号, 跑, { 执行者, 记录, 开始, 模型, 空间 }) {
  const 态 = { 最后动静: Date.now(), 在用: new Map(), 命令们: [], 文件们: new Set(), 最后说: '', 失败: '', 失败码: null, 用量: null, 额度: null, 静默: false }
  let 缓 = '', 错 = '', 写 = Promise.resolve(), 上次刚才 = 0
  const 记 = text => { 写 = 写.then(() => appendFile(记录, text)).catch(() => {}) }
  // 卡上第二行的「刚才：…」：节点表里记最后一步，最多 15 秒写一次，写了喊一声让图纸重读。
  const 记刚才 = event => {
    const 文 = 刚才(过程步骤([{ event }], { 空间 }))
    if (!文 || Date.now() - 上次刚才 < 外部worker设置.刚才间隔) return
    上次刚才 = Date.now()
    写 = 写.then(() => { 改(根, 编号, e => e.attempt === 跑.次 ? { ...e, last: { at: new Date().toISOString(), 文 } } : e); 变了() }).catch(() => {})
  }
  const 收一行 = line => {
    if (!line.trim()) return
    态.最后动静 = Date.now()
    let event
    try { event = JSON.parse(line) } catch { 记(行文({ text: line })); return }
    记(行文({ event }))
    读一步(执行者.开关, event, 态, 空间)
    记刚才(event)
  }
  跑.child.stdout.setEncoding('utf8')
  跑.child.stdout.on('data', chunk => { 缓 += chunk; let i; while ((i = 缓.indexOf('\n')) >= 0) { 收一行(缓.slice(0, i)); 缓 = 缓.slice(i + 1) } })
  跑.child.stderr.setEncoding('utf8')
  跑.child.stderr.on('data', chunk => { 错 = (错 + chunk).slice(-8000) })
  const 巡查 = setInterval(() => {
    const 限 = 态.在用.size ? 外部worker设置.命令静默 : 外部worker设置.静默
    if (Date.now() - 态.最后动静 > 限 && !跑.停因) { 态.静默 = true; 杀组(跑.child.pid, 'SIGTERM'); setTimeout(() => 杀组(跑.child.pid, 'SIGKILL'), 外部worker设置.收尾等).unref() }
  }, 外部worker设置.巡查)
  巡查.unref()
  const code = await new Promise(done => 跑.child.once('close', done))
  clearInterval(巡查)
  if (缓.trim()) 收一行(缓)
  const 噪音 = /failed to install system skills|failed to write models cache|failed to renew cache TTL/
  const 错要 = 错.split('\n').filter(l => l.trim() && !噪音.test(l)).slice(-20).join('\n')
  记(行文({ blueprint: 'ended', code, ...(错要 ? { stderr: 错要 } : {}), ...(跑.停因 ? { stopped: 跑.停因 } : {}), ...(态.静默 ? { silent: true } : {}) }))
  await 写
  // 进程退出到结果落进节点表还要一小会儿：这段算它还在做（不然界面先画一下停着再变做完）。只记在内存里。
  const key = 键(根, 编号)
  if (!跑.停因) 收尾中.add(key)
  try {
    if (在跑.get(key) === 跑) { 在跑.delete(key); 变了() }
    跑.结束?.()
    if (跑.停因) return
    const 库 = 库Of(根), 现在 = 库 && 节点Of(库, 编号)
    // 做的时候被删了、换了类型、又开了一次，就不记。
    if (!现在 || 现在.外部?.attempt !== 跑.次 || !是外部worker(现在)) return
    const 用时 = Date.now() - 开始.getTime()
    改(根, 编号, e => ({ ...e, endedAt: new Date().toISOString(), ...(态.用量 ? { usage: 态.用量 } : {}), ...(态.额度 ? { quota: 态.额度 } : {}) }))
    const 判 = 分类(执行者, 模型, { ...态, code, 错: 错要 })
    const 证 = { 执行者, 模型, 态, 用时, 次: 跑.次, 记录相对: 现在.外部.log }
    if (判.类 === '完成') return 做完(根, 编号, 'achieved', 判.说, 证)
    if (判.类 === '重试' && !现在.外部.retried) {
      改(根, 编号, e => ({ ...e, state: 'retrying', retried: true, stopReason: `上次连不上服务（${判.原因}），系统自动再试一次` }))
      setTimeout(() => { void 开工外部worker(根, 编号, 跑.prompt).catch(error => 喊(`外部节点 ${编号} 自动再试没起来`, error)) }, 外部worker设置.重试等).unref()
      return
    }
    if (判.类 === '重试' || 判.类 === '等用户') return await 停着(根, 编号, 跑.次, 判.原因)
    const 说 = 态.最后说.trim()
    return 做完(根, 编号, 'unmet', `${判.原因}${说 ? `\n\n它最后说的：\n${说.slice(0, 4000)}` : ''}`, 证)
  } finally { if (收尾中.delete(key)) 变了() }
}

/** 一步一步看：Codex 的 JSONL 事件、Claude Code 的 stream-json 事件。 */
function 读一步(key, event, 态, 空间) {
  const 相对 = path => { const p = String(path || ''); return 空间 && p.startsWith(`${空间}/`) ? p.slice(空间.length + 1) : p }
  if (key === 'codex') {
    const item = event.item || {}
    if (event.type === 'item.started' && item.type === 'command_execution') 态.在用.set(item.id, item.command)
    if (event.type === 'item.completed' && item.type === 'command_execution') {
      态.在用.delete(item.id); 态.命令们.push({ 命令: String(item.command || ''), 码: item.exit_code ?? null })
    }
    if (event.type === 'item.completed' && item.type === 'file_change') for (const c of item.changes || []) if (c?.path) 态.文件们.add(相对(c.path))
    if (event.type === 'item.completed' && item.type === 'agent_message' && typeof item.text === 'string') 态.最后说 = item.text
    if (event.type === 'turn.completed') 态.用量 = { ...event.usage }
    if (event.type === 'turn.failed') 态.失败 = String(event.error?.message || '这一步失败了')
    if (event.type === 'error' && typeof event.message === 'string') 态.失败 = event.message
    return
  }
  if (event.type === 'assistant') for (const block of event.message?.content || []) {
    if (block.type === 'tool_use') {
      态.在用.set(block.id, block.name === 'Bash' ? String(block.input?.command || '') : null)
      if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(block.name) && block.input?.file_path) 态.文件们.add(相对(block.input.file_path))
    }
    if (block.type === 'text' && block.text?.trim()) 态.最后说 = block.text
  }
  if (event.type === 'user') for (const block of event.message?.content || []) {
    if (block.type !== 'tool_result') continue
    const 命令 = 态.在用.get(block.tool_use_id)
    态.在用.delete(block.tool_use_id)
    if (命令) 态.命令们.push({ 命令, 码: block.is_error ? '出错' : 0 })
  }
  if (event.type === 'rate_limit_event' && event.rate_limit_info) 态.额度 = 额度Of(event.rate_limit_info)
  if (event.type === 'result') {
    态.用量 = { ...(event.usage || {}), ...(event.total_cost_usd !== undefined ? { cost_usd: event.total_cost_usd } : {}),
      ...(event.num_turns !== undefined ? { turns: event.num_turns } : {}) }
    if (event.is_error) { 态.失败 = String(event.result || event.error || event.subtype || '出错了'); 态.失败码 = event.api_error_status ?? null }
    else if (typeof event.result === 'string' && event.result.trim()) 态.最后说 = event.result
  }
}
const 额度Of = info => ({ at: new Date().toISOString(), ...Object.fromEntries(Object.entries(info.unifiedWindows || {})
  .map(([name, w]) => [name, { used: w?.utilization ?? null, resetsAt: w?.resetsAt ?? null }])), ...(info.status ? { status: info.status } : {}) })

/** 做完怎么办：完成／重试／等用户／没做到。完成带它最后说的（`说`）。 */
export function 分类(执行者, 模型, 态) {
  if (态.静默) return { 类: '没做到', 原因: `${执行者.名字} 很久没有动静（不在跑命令时 ${分钟(外部worker设置.静默)}、在跑命令时 ${分钟(外部worker设置.命令静默)}），系统停掉了它。` }
  if (态.code === 0 && !态.失败 && 态.最后说.trim()) return { 类: '完成', 说: 态.最后说.trim() }
  const 话 = [态.失败, 态.错].filter(Boolean).join('\n'), 码 = 态.失败码 ?? (/"status"\s*:\s*(\d{3})/.exec(话)?.[1] ? Number(/"status"\s*:\s*(\d{3})/.exec(话)[1]) : null)
  const 一句 = 摘句(态.失败 || 态.错)
  if (码 === 401 || 码 === 403 || /unauthori[sz]ed|not logged in|log ?in again|authentication|oauth|invalid[^\n]{0,20}token|token[^\n]{0,20}(expired|invalid)/i.test(话)) {
    return { 类: '等用户', 原因: `${执行者.名字} 的登录过期了或没登录（${一句}）：要用户到左窗「Agent 选择」页重新登录` }
  }
  if (码 === 429 || /usage.?limit|rate.?limit|quota|out of credits|insufficient|billing|limit reached/i.test(话)) {
    return { 类: '等用户', 原因: `${执行者.名字} 的额度用完了或被限流（${一句}）：等额度恢复` }
  }
  if (/model/i.test(话) && /not supported|not found|does not exist|may not exist|invalid|unrecognized/i.test(话)) {
    return { 类: '等用户', 原因: `${执行者.名字} 用不了选的模型（${模型.model || '默认'}）：要用户到左窗「Agent 选择」页换一个模型` }
  }
  if ((码 !== null && 码 >= 500) || 码 === 529 || /overloaded|internal server|service unavailable|bad gateway|timed? ?out|ECONNRESET|ENOTFOUND|EAI_AGAIN|stream disconnected|connection (reset|refused|closed)|network/i.test(话)) {
    return { 类: '重试', 原因: `${执行者.名字} 连不上服务（${一句}）` }
  }
  if (/context.?window|context length|too long|max.?tokens/i.test(话)) return { 类: '没做到', 原因: `这件活对 ${执行者.名字} 一次做来太大，上下文撑满了（${一句}）。` }
  return { 类: '没做到', 原因: `${执行者.名字} 没说结果就结束了（退出码 ${态.code}${一句 ? `：${一句}` : ''}）。` }
}
const 分钟 = ms => ms >= 3_600_000 ? `${Math.round(ms / 3_600_000)} 小时` : `${Math.round(ms / 60_000)} 分钟`
function 摘句(text = '') {
  const 原 = String(text).trim()
  try { const v = JSON.parse(原); const m = v?.error?.message || v?.message; if (m) return String(m).slice(0, 200) } catch { /* 不是 JSON */ }
  return 原.split('\n').filter(Boolean).pop()?.slice(0, 200) || ''
}

/** 停着等处理（登录、额度、模型、程序没起来、用户关掉了它）：记下原因。用户处理好再点开始。 */
async function 停着(根, 编号, 次, 原因) {
  改(根, 编号, e => e.attempt === 次 || !e.attempt ? { ...e, state: 'blocked', reason: 原因, pid: undefined } : e)
  变了()
}

const 结论句 = { achieved: '做到了', unmet: '没做到' }
export const 系统补线 = '——以下由系统补上——'
/** 做完的报告：结论、它最后说的，后面是系统看到的。 */
export const 报告文 = (结论, 说, 补) => [`结论：${结论句[结论] || 结论}`, 说.trim() || '（它没说话）', 补].filter(Boolean).join('\n\n')

/** 做完了（做到、没做到都算）：它说的和系统补的证据记进「外部」。 */
function 做完(根, 编号, 结论, 说, { 执行者, 模型, 态, 用时, 次, 记录相对 }) {
  const 补 = 证据(执行者, 模型, { 态, 用时, 次, 记录相对 })
  改(根, 编号, e => ({ ...e, state: 'done', pid: undefined, result: 结论, lastHandoff: 说.trim(), lastReport: 报告文(结论, 说, 补) }))
  变了()
}

function 证据(执行者, 模型, { 态, 用时, 次, 记录相对 }) {
  const 行们 = [系统补线,
    `执行者：${[执行者.名字, 模型.model, 模型.effort].filter(Boolean).join(' · ')} · 第 ${次} 次 · 用时 ${时长(用时)}`]
  const 文件们 = [...态.文件们]
  行们.push(文件们.length ? `它改过的文件（${文件们.length}，照它报的；跑命令改的不在里面）：${文件们.slice(0, 30).join('、')}${文件们.length > 30 ? ` 等 ${文件们.length} 个` : ''}` : '它改过的文件：它没报（跑命令改的不在里面）')
  const 命令们 = [...态.命令们.filter(c => c.码 !== 0), ...态.命令们.filter(c => c.码 === 0)].slice(0, 15)
  if (命令们.length) {
    行们.push(`跑过的命令（${态.命令们.length} 条，没成功的在前）：`)
    for (const c of 命令们) 行们.push(`- ${c.码 === 0 ? '成功' : c.码 === null ? '没结束' : `失败（${c.码}）`}：${c.命令.replace(/\s+/g, ' ').slice(0, 160)}`)
  }
  const 量 = 用量文(态.用量)
  if (量) 行们.push(`用量：${量}`)
  if (记录相对) 行们.push(`过程记录：${记录相对}`)
  return 行们.join('\n')
}
const 时长 = ms => ms >= 3_600_000 ? `${Math.floor(ms / 3_600_000)} 小时 ${Math.round((ms % 3_600_000) / 60_000)} 分` : ms >= 60_000 ? `${Math.floor(ms / 60_000)} 分 ${Math.round((ms % 60_000) / 1000)} 秒` : `${Math.round(ms / 1000)} 秒`
const 万 = n => n >= 10_000 ? `${(n / 10_000).toFixed(1)} 万` : String(n)
export function 用量文(u) {
  if (!u) return ''
  const 入 = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0)
  const 缓存 = u.cached_input_tokens ?? u.cache_read_input_tokens ?? 0
  const 文 = `输入 ${万(入)} token${缓存 ? `（其中缓存 ${万(缓存)}）` : ''}，输出 ${万(u.output_tokens || 0)}`
  return u.cost_usd !== undefined ? `${文}；它自己估约 ${Number(u.cost_usd).toFixed(2)} 美元（订阅账号不按这个扣）` : 文
}

/**
 * 停掉一个正在做的（用户点暂停、删掉这一块、删项目）。停因记下来。
 * @returns {Promise<boolean>} 有没有在做
 */
export async function 停外部worker(根, 编号, 停因) {
  if (Codex在跑(根, 编号)) return Codex停(根, 编号, 停因)
  if (Claude在跑(根, 编号)) return Claude停(根, 编号, 停因)
  if (ACP在跑(根, 编号)) return ACP停(根, 编号, 停因)
  const key = 键(根, String(编号)), 跑 = 在跑.get(key)
  if (!跑) return false
  跑.停因 = 停因
  const 结束 = new Promise(done => { 跑.结束 = done })
  杀组(跑.child.pid, 'SIGTERM')
  const 硬杀 = setTimeout(() => 杀组(跑.child.pid, 'SIGKILL'), 外部worker设置.收尾等)
  await 结束
  clearTimeout(硬杀)
  try { 改(根, 编号, e => e.attempt === 跑.次 ? { ...e, stopReason: 停因, pid: undefined } : e) } catch { /* 库没了（删项目） */ }
  return true
}

/** 这个项目里正在做的全停掉（删项目、退出）。 */
export async function 停项目外部worker(根, 停因) {
  const ids = [...在跑.keys()].filter(key => key.startsWith(`${根}#`)).map(key => key.slice(根.length + 1))
  ids.push(...ACP清单().filter(项 => 项.根 === 根).map(项 => 项.id))
  await Promise.all(ids.map(id => 停外部worker(根, id, 停因)))
  return [...ids, ...关项目Codex(根), ...关项目Claude(根)]
}

/** 界面和测试用：这一块此刻有没有进程在做。 */
export const 外部worker在跑 = (根, 编号) => 在跑.has(键(根, String(编号))) || Codex在跑(根, 编号) || Claude在跑(根, 编号) || ACP在跑(根, 编号)
/** 界面用：进程已经退出、交回还没落进节点表（收尾那一小会儿），画成还在做。 */
export const 外部worker收尾中 = (根, 编号) => 收尾中.has(键(根, String(编号)))

/** Live 用：此刻正在做的全部外部节点（各项目一起），带进程号好认出它的进程组。 */
export const 外部worker清单 = () => [...[...在跑].map(([key, 跑]) => {
  const at = key.lastIndexOf('#')
  return { 根: key.slice(0, at), id: key.slice(at + 1), pid: 跑.child.pid, 起于: 跑.开始, 执行者: 跑.执行者, 停因: 跑.停因 }
}), ...Codex清单(), ...Claude清单(), ...ACP清单()]

/** 开工、结束、砖上那句「刚才」变了各喊一声，Live 和图纸跟着重读；返回取消函数。 */
const 听众 = new Set()
function 变了() { for (const fn of 听众) { try { fn() } catch { /* 听的人自己的错不拖垮外部节点 */ } } }
export function 听外部worker变化(fn) { 听众.add(fn); const 退 = [听Codex变化(fn), 听Claude变化(fn), 听ACP变化(fn)]; return () => { 听众.delete(fn); 退.forEach(取消 => 取消()) } }
