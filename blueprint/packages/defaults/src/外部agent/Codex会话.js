/**
 * Codex 节点的会话（11-25 用户：「外置节点为什么不能设计成普通节点的对话流呢？」「先做 Codex，照这个做」）。
 * 原来用一次性的 `codex exec`：给一段话、闷头做完、进程退出，中途插不进话，下次也不记得上次。现在照 ChatGPT 里的 Codex 那样
 * 用它的长驻服务 `codex app-server`（JSON-RPC，一行一条）：一个节点一条 Codex 会话（thread），会话号记在节点表「外部」的 `线程`；
 * - 用户说话（`Codex说`）：没在做就开一轮（turn/start），在做就插进这一轮（turn/steer），它下一步就看到。
 * - 第一次开这条会话时，话前面带上 Blueprint 的【开场】（它是谁、在图上哪、文件夹在哪）；之后只送用户的话。
 * - 暂停（`Codex停`）：turn/interrupt，会话留着，下次接着。
 * - 一轮做完：最后那段话有问号挂「待回答」，没有挂「待确认」（和 dsh 节点同一条规则，构 181）。
 * - 对话记在 `系统文档/外部run/<编号>/对话.jsonl`，一行一条（你说的、它说的、跑的命令、改的文件、出的图、出错），对话页照它画。
 * - 服务进程闲 10 分钟关掉（会话在 Codex 自己的 ~/.codex 里，下次 thread/resume 接上）；Codex 会话也会出现在用户的 Codex 历史里。
 * 套着和节点一样的边界（外部范围），~/.codex 整个放行写（会话、状态库要落在那里才接得上）。不再自己开 Codex 的沙箱（我们已经关住了），审批一律不问。
 *
 * 队员（11-27 用户：「所有对话，节点，都必须上图」「规则逻辑他们原本什么逻辑就是什么逻辑」「改成看文件吧」）：Codex 自己开的队员
 * 照 Codex 自己存的记录文件认（Codex队员文件.js），记进内核的队员表（编号 N5.1）；对话页也照那个文件画。队员怎么开、怎么等、怎么交回都照 Codex 自己的。
 * 这里只多做三件：看文件记下来；还有队员在做就不关服务（原来带队的一轮做完就关，正在做的队员会跟着被杀掉）；卡上暂停、开始、说话（只在用户点了才）打到那条 thread 上。
 */
import { spawn } from 'node:child_process'
import { appendFile, mkdir, readFile, copyFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, basename, extname, isAbsolute, relative } from 'node:path'
import { homedir } from 'node:os'
import { 开信息库, 文档夹 } from '../内核/库.js'
import { 节点Of, 改外部, 记看到结构 } from '../内核/节点.js'
import { 待你的, 放收件, 改收件类 } from '../内核/收件.js'
import { 隔离命令 } from '../隔离.js'
import { 喊 } from '../会话事件.js'
import { 读子代理开关, 安全名 } from './开关.js'
import { 程序位置, 干净环境, 外部范围 } from './程序.js'
import { Codex的分工MCP参数 } from './分工MCP.js'
import { 记更新 as 记额度更新, 记读到的 as 记读到的额度 } from './Codex额度.js'
import { 记原话, 记一轮 } from '../记忆/流水.js'
import { 记快照 } from '../快照.js'
import { 结构变了话 } from '../看得到.js'
import { 记队员, 记队员结束 } from '../内核/队员.js'
import { 回纸条们 } from '../内核/纸条.js'
import { 找队员, 读队员记录, 队员文件, 读头 } from './Codex队员文件.js'

/** 时限（测试改小）。 */
export const Codex会话设置 = { 请求等: 120_000, 盯队员: 2_000 }

export const 对话记录相对 = 编号 => join(文档夹, '外部run', String(编号), '对话.jsonl')
const 会话们 = new Map(), 起中 = new Map()
const 键 = (根, 编号) => `${根}#${编号}`
const 库Of = 根 => 开信息库(根)
const 改 = (根, 编号, 改法) => { const 库 = 库Of(根); return 库 && 节点Of(库, 编号) ? 改外部(库, 编号, 改法) : null }

const 听众 = new Set()
function 变了() { for (const fn of 听众) { try { fn() } catch { /* 听的人自己的错 */ } } }
export function 听Codex变化(fn) { 听众.add(fn); return () => 听众.delete(fn) }

/** 节点自己选的模型（外部.模型），没有就照项目「Agent 选择」页的 Codex 那一格。名字只认字母、数字和 . _ : -。 */
function 模型Of(根, 节) {
  const 取 = 值 => typeof 值 === 'string' && 安全名.test(值.trim()) ? 值.trim() : ''
  const 自己 = 节?.外部?.模型 || {}
  let 项目 = {}
  try { 项目 = 读子代理开关(根).模型?.codex || {} } catch { /* 读不到照 Codex 自己的默认 */ }
  return { model: 取(自己.model) || 取(项目.model), effort: 取(自己.effort) || 取(项目.effort) }
}

/** 对话记录追加一行。用户说的话（谁＝你、类＝话）另记进原话流水，带上它在这之前对你说的最后一段话（11-27，要求账记 25）。 */
async function 记(根, 编号, 行) {
  const 路 = join(根, 对话记录相对(编号))
  await mkdir(join(根, 文档夹, '外部run', String(编号)), { recursive: true })
  if (行?.谁 === '你' && 行.类 === '话') {
    try {
      const 它说 = (await 读Codex对话(根, 编号)).filter(r => (r.谁 === 'codex' || r.谁 === 'claude') && r.类 === '话').at(-1)?.文 || ''
      const 库 = 库Of(根)
      记原话(根, 编号, { 你说: 行.文, 它说, 节点名: (库 && 节点Of(库, String(编号))?.名字) || '' })
    } catch (error) { 喊(`${编号} 没记下原话`, error) }
  }
  await appendFile(路, JSON.stringify({ at: new Date().toISOString(), ...行 }) + '\n')
}

/** 外部节点的对话记录（Codex、Claude Code 同一个格式）：追加一行、读出来。 */
export const 记对话 = (...参) => 记(...参)
export const 读对话 = (...参) => 读Codex对话(...参)

/** 读这个节点的对话记录：[{ at, 谁: '你'|'codex'|'系统', 类, 文, … }]。没有 → []。 */
/** Codex 队员的对话（11-27）：照 Codex 自己的记录文件画，找不到文件是 []。 */
export function 读Codex队员对话(员) { const 文件 = 队员文件(String(员?.会话 || '')); return 文件 ? 读队员记录(文件)?.条们 || [] : [] }

export async function 读Codex对话(根, 编号) {
  try { return (await readFile(join(根, 对话记录相对(编号)), 'utf8')).split('\n').filter(Boolean).map(行 => { try { return JSON.parse(行) } catch { return null } }).filter(Boolean) }
  catch (error) { if (error.code === 'ENOENT') return []; throw error }
}

/** 起一个 app-server（这个节点一个），初始化好。 */
async function 起服务(根, 编号) {
  const where = 程序位置('codex'), 范围 = 外部范围(根, { 编号 }, 'codex')
  范围.写 = [...范围.写, join(process.env.CODEX_HOME || join(homedir(), '.codex'))]
  // 挂上 Blueprint 的 MCP 服务（只有 propose_nodes），它就能和普通节点一样摆分工方案（11-26）。
  // Codex 自带的记忆照用户自己的设置（11-30，要求账记 42：「Codex 记忆开不开是用户自己的事，我们不管」；11-27 起关过）。
  const spec = 隔离命令({ argv: [...where.命令, 'app-server', ...Codex的分工MCP参数(根, 编号)], cwd: 范围.根, env: 干净环境() }, 范围)
  const child = spawn(spec.argv[0], spec.argv.slice(1), { cwd: spec.cwd, env: spec.env, stdio: ['pipe', 'pipe', 'pipe'], detached: true })
  await new Promise((ok, bad) => { child.once('spawn', ok); child.once('error', bad) })
  const 会 = { 根, 编号, child, 号: 0, 等: new Map(), 线程: null, 回合: null, 最后说: '', 开: Date.now(), 错尾: '', 空间: 范围.根, 队: Promise.resolve(), 完了: new Set(), 子们: new Map() }
  let 缓 = ''
  child.stdout.setEncoding('utf8')
  child.stdout.on('data', 块 => { 缓 += 块; let i; while ((i = 缓.indexOf('\n')) >= 0) { 收(会, 缓.slice(0, i)); 缓 = 缓.slice(i + 1) } })
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', 块 => { 会.错尾 = (会.错尾 + 块).slice(-4000) })
  // 进程刚退时往里写会是异步的 EPIPE（try 接不住）：这里吞掉，等着的请求由 退了 一起回错。
  child.stdin.on('error', () => {})
  child.once('close', code => 退了(会, code))
  会.请 = (method, params) => new Promise((ok, bad) => {
    const id = ++会.号
    const 时 = setTimeout(() => { 会.等.delete(id); bad(new Error(`Codex 没回 ${method}`)) }, Codex会话设置.请求等)
    会.等.set(id, { ok: v => { clearTimeout(时); ok(v) }, bad: e => { clearTimeout(时); bad(e) } })
    try { child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n') } catch (error) { clearTimeout(时); 会.等.delete(id); bad(error) }
  })
  会.告 = (method, params) => { try { child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method, ...(params ? { params } : {}) }) + '\n') } catch { /* 进程没了 */ } }
  await 会.请('initialize', { clientInfo: { name: 'blueprint', version: '1' } })
  会.告('initialized')
  return 会
}

async function 拿会话(根, 编号) {
  const k = 键(根, 编号)
  const 有 = 会话们.get(k)
  if (有) return 有
  if (起中.has(k)) return 起中.get(k)
  const p = 起服务(根, 编号).then(会 => { 会话们.set(k, 会); return 会 }).finally(() => 起中.delete(k))
  起中.set(k, p)
  return p
}

/** 接上这个节点的 Codex 会话：记过会话号就 resume，接不上（被删了）就开新的。回是不是新开的。 */
async function 接线程(会, 节, 模型) {
  if (会.线程) return false
  const 共 = { cwd: 会.空间, approvalPolicy: 'never', sandbox: 'danger-full-access', ...(模型.model ? { model: 模型.model } : {}) }
  const 旧 = 节.外部?.线程
  if (旧) {
    try { const r = await 会.请('thread/resume', { ...共, threadId: 旧 }); if (r?.result?.thread?.id) { 会.线程 = r.result.thread.id; return false } } catch { /* 接不上，开新的 */ }
  }
  const r = await 会.请('thread/start', 共)
  const id = r?.result?.thread?.id
  if (!id) throw new Error(`Codex 没开成会话：${r?.error?.message || '没回会话号'}`)
  会.线程 = id
  改(会.根, 会.编号, e => ({ ...e, 线程: id }))
  return true
}

/** 收它的一行：回给我们的请求结果、它来问的（一律回不支持，免得卡住）、通知。 */
function 收(会, 行) {
  if (!行.trim()) return
  let m
  try { m = JSON.parse(行) } catch { return }
  if (m.id != null && !m.method) {
    const 等 = 会.等.get(m.id)
    if (等) { 会.等.delete(m.id); 等.ok(m) }
    return
  }
  if (m.id != null && m.method) {
    try { 会.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Blueprint 不处理这个请求' } }) + '\n') } catch { /* 进程没了 */ }
    return
  }
  // 一条一条排着处理：记录要照它发来的先后写。
  会.队 = 会.队.then(() => 通知(会, m.method, m.params || {})).catch(error => 喊(`Codex 节点 ${会.编号} 记录出错`, error))
}

const 刚才 = (会, 文) => 改(会.根, 会.编号, e => ({ ...e, last: { at: new Date().toISOString(), 文: String(文).slice(0, 120) } }))

/**
 * Codex 自己出的图存在它的 ~/.codex/generated_images 里，项目外面：对话页、文件廊都看不到，要等它做完自己拷进项目、在话里点名才出来。
 * 11-26 用户：「能不能他生一张就能看一张，文件廊就同步？」——出一张就拷一份进项目的 素材/AI生成/（和 media_call 出的图同一处），记录里写项目里的路径。
 * 拷不成照旧记原路径。
 */
async function 拷进项目(根, 源) {
  try {
    if (!isAbsolute(源) || !existsSync(源)) return 源
    const 相 = relative(根, 源)
    if (相 && !相.startsWith('..') && !isAbsolute(相)) return 相
    const 夹 = join(根, '素材', 'AI生成')
    await mkdir(夹, { recursive: true })
    const 扩 = extname(源), 名 = basename(源, 扩)
    let 目标 = join(夹, 名 + 扩)
    for (let i = 2; existsSync(目标); i++) 目标 = join(夹, `${名}-${i}${扩}`)
    await copyFile(源, 目标)
    return relative(根, 目标)
  } catch (error) { 喊('Codex 出的图没拷进项目', error); return 源 }
}

/** 一项做完了，记进这一块（节点或队员）的对话记录。回一句"刚才在做什么"（没有 → ''）。话另放进 `说了`。 */
async function 记一项(根, 编号, 项, 说了 = () => {}) {
  if (项.type === 'agentMessage' && String(项.text || '').trim()) { 说了(项.text); await 记(根, 编号, { 谁: 'codex', 类: '话', 文: 项.text }); return 项.text }
  if (项.type === 'commandExecution') { await 记(根, 编号, { 谁: 'codex', 类: '命令', 文: String(项.command || ''), 码: 项.exitCode ?? null }); return `跑 ${项.command}` }
  if (项.type === 'fileChange') { const 们 = (项.changes || []).map(c => ({ 路径: c.path, 改法: c.kind?.type || '' })); await 记(根, 编号, { 谁: 'codex', 类: '改文件', 文件们: 们 }); return `改 ${们.map(x => x.路径).join('、')}` }
  if (项.type === 'imageGeneration' && 项.savedPath) { const 文件 = await 拷进项目(根, 项.savedPath); await 记(根, 编号, { 谁: 'codex', 类: '图', 文件, ...(文件 !== 项.savedPath ? { 原: 项.savedPath } : {}) }); return `出图 ${文件}` }
  if (项.type === 'webSearch') await 记(根, 编号, { 谁: 'codex', 类: '查', 文: String(项.query || '') })
  return ''
}

const 有人在做 = 会 => !!会.回合 || [...会.子们.values()].some(子 => 子.回合)

/**
 * 认队员只看 Codex 自己存的记录文件（11-27 用户：「改成看文件吧」；Codex队员文件.js）：不问 Codex、不接它的会话，碰不到队员之间的对话和配合。
 * 前三次真跑靠它发来的通知认，写法每次都对不上，一个没认出，带队的一做完服务就被关掉，队员全被打断。
 * 扫一遍：找带队的（和已认出的队员）开的新文件，记进队员表；再看每个队员文件最后一轮是在做、做完还是被打断。
 */
function 扫一次(会) {
  const 库 = 库Of(会.根)
  if (!库) return
  // 只为对队员说话起的服务没接带队的 thread（会.线程 是空的）：照样看已认出的队员、找它们再开的。
  const 父们 = [...(会.线程 ? [会.线程] : []), ...会.子们.keys()]
  for (const 找到 of 找队员(父们, { 自从: 会.开 - 60_000 })) {
    if (会.子们.has(找到.id)) continue
    const 父 = 找到.父 === 会.线程 ? 会.编号 : 会.子们.get(找到.父)?.编号
    if (!父) continue
    会.子们.set(找到.id, { 编号: 记队员(库, { 父, 会话: 找到.id, 由: 'codex', 名字: 找到.名字, ...(找到.父 === 会.线程 ? { 版: 会.线程 } : {}) }), 回合: null, 文件: 找到.文件 })
    变了()
  }
  for (const [线, 子] of 会.子们) {
    const 读 = 读队员记录(子.文件)
    if (!读) continue
    if (读.状态 === 'running' && !子.回合) { 子.回合 = 读.这一轮 || '在做'; 记队员(库, { 会话: 线 }); 变了() }
    else if (读.状态 === 'running') 子.回合 = 读.这一轮 || 子.回合
    else if (子.回合 && (读.状态 === 'done' || 读.状态 === 'stopped')) { 子.回合 = null; 记队员结束(库, 线, 读.状态 === 'done' ? 'completed' : 'aborted'); 变了() }
  }
}

/** 带队的在做、或者还有队员在做的时候，每隔一会儿扫一遍；都不做了就收工。服务退了就停。 */
function 盯队员(会) {
  if (会.盯) return
  会.盯 = setInterval(async () => {
    if (会.child.exitCode !== null || 会.child.killed) { clearInterval(会.盯); 会.盯 = null; return }
    try { 扫一次(会) } catch (error) { 喊(`Codex 节点 ${会.编号} 的队员没扫成`, error) }
    if (!会.回合 && !有人在做(会)) { clearInterval(会.盯); 会.盯 = null; await 收工(会) }
  }, Codex会话设置.盯队员)
  会.盯.unref?.()
}

/** 带队的和队员都做完了：读一次额度（不花模型调用；最多等 3 秒），关服务。下次说话再起、接上会话。 */
async function 收工(会) {
  if (会.收了) return
  会.收了 = true
  // 先从表里拿掉：这 3 秒里你再说话就起新的，不送进这个要关的。
  if (会话们.get(键(会.根, 会.编号)) === 会) 会话们.delete(键(会.根, 会.编号))
  if (会.child.exitCode === null && !会.child.killed) await Promise.race([会.请('account/rateLimits/read', { excludeResetCreditDetails: true }).then(r => { if (r?.result) 记读到的额度(r.result) }), new Promise(好 => setTimeout(好, 3000))]).catch(() => {})
  // 服务只在有人做的时候开着（11-26：做完、暂停以后它和它开的帮手进程还挂着，当前运行里列成四条残留）。
  关(会)
  变了()
}

async function 通知(会, 名, 参) {
  // 别的 thread（它开的队员）来的不管：队员照它自己的记录文件认（扫一次）。
  if (参.threadId && 参.threadId !== 会.线程) return
  if (名 === 'turn/started') { if (!会.完了.has(参.turn?.id)) 会.回合 = 参.turn?.id || 会.回合; 盯队员(会); 变了(); return }
  if (名 === 'item/completed') {
    const 项 = 参.item || {}
    const 句 = await 记一项(会.根, 会.编号, 项, 话 => { 会.最后说 = 话 })
    if (句) { 刚才(会, 句); if (项.type === 'agentMessage' || 项.type === 'imageGeneration') 变了() }
    return
  }
  if (名 === 'error') { await 记(会.根, 会.编号, { 谁: '系统', 类: '错', 文: String(参.error?.message || 参.error || ''), 再试: !!参.willRetry }); return }
  // 额度（11-27）：账户的，按机器存一份，对话页输入框左边画剩多少。
  if (名 === 'account/rateLimits/updated') { 记额度更新(参); return }
  if (名 === 'thread/tokenUsage/updated') { 改(会.根, 会.编号, e => ({ ...e, usage: 参.tokenUsage || 参.usage || e.usage })); return }
  if (名 === 'turn/completed') {
    const 状 = 参.turn?.status || 'completed'
    if (参.turn?.id) 会.完了.add(参.turn.id)
    会.回合 = null
    const 原因 = 状 === 'failed' ? String(参.turn?.error?.message || 'Codex 这一轮没做成') : ''
    await 记(会.根, 会.编号, { 谁: '系统', 类: '结束', 状态: 状, ...(原因 ? { 文: 原因 } : {}) })
    改(会.根, 会.编号, e => ({ ...e, state: 状 === 'completed' ? 'done' : 状 === 'interrupted' ? 'stopped' : 'blocked', endedAt: new Date().toISOString(),
      ...(原因 ? { reason: 原因 } : {}) }))
    记快照(会.根, 会.编号, 状 === 'completed' ? '做完一轮' : 状 === 'interrupted' ? '停下' : '出错停下', 会.最后说)
    if (状 === 'completed') 挂收件(会.根, 会.编号, /[?？]/.test(会.最后说) ? '答' : '定')
    // 要回话的纸条（12-01 构 211）：这一轮做完，最后说的话送回递纸条的节点。
    if (状 === 'completed') { try { const 库 = 库Of(会.根); if (库) 回纸条们(库, String(会.编号), 会.最后说) } catch (error) { 喊(`Codex 节点 ${会.编号} 的纸条回话没记上`, error) } }
    // 原话流水（11-28，要求账记 25）：做完的一轮，记它最后对你说的话。
    if (状 === 'completed') { try { const 库 = 库Of(会.根); 记一轮(会.根, 会.编号, { 它说: 会.最后说, 节点名: (库 && 节点Of(库, 会.编号)?.名字) || '' }) } catch (error) { 喊(`Codex 节点 ${会.编号} 这一轮没记进流水`, error) } }
    会.最后说 = ''
    // 还有队员在做就先不关（11-27）：关了它们会跟着被杀掉。先扫一遍（刚开出来的可能还没认出），最后一个做完时盯着的那边收工。
    try { 扫一次(会) } catch (error) { 喊(`Codex 节点 ${会.编号} 的队员没扫成`, error) }
    if (有人在做(会)) { 盯队员(会); 变了(); return }
    await 收工(会)
  }
}

/** 一轮做完：和 dsh 节点一样挂收件（有一件就换类）。 */
function 挂收件(根, 编号, 类) {
  try {
    const 库 = 库Of(根)
    if (!库 || !节点Of(库, 编号)) return
    const 有 = 待你的(库).find(件 => 件.节点 === String(编号))
    if (有) { if (有.类 !== 类) 改收件类(库, 有.号, 类) } else 放收件(库, String(编号), 类, '')
  } catch (error) { 喊(`Codex 节点 ${编号} 的收件没挂上`, error) }
}

/** 关掉服务：先从表里拿掉（马上再说话就起新的，不用这个正在退的）；整组发 SIGTERM，它开的 node_repl、code-mode-host 跟着退。 */
function 关(会) {
  if (会.盯) { clearInterval(会.盯); 会.盯 = null }
  if (会话们.get(键(会.根, 会.编号)) === 会) 会话们.delete(键(会.根, 会.编号))
  try { process.kill(-会.child.pid, 'SIGTERM') } catch { try { 会.child.kill('SIGTERM') } catch { /* 已经没了 */ } }
}
function 退了(会, code) {
  const k = 键(会.根, 会.编号)
  if (会话们.get(k) === 会) 会话们.delete(k)
  const 尾 = 会.错尾.trim().split('\n').pop()
  for (const 等 of 会.等.values()) 等.bad(new Error(`Codex 的程序退出了（${code ?? '没有退出码'}）${尾 ? `：${尾}` : ''}`))
  会.等.clear()
  const 库 = 库Of(会.根)
  for (const [线, 子] of 会.子们) {
    if (!子.回合) continue
    子.回合 = null
    if (库) 记队员结束(库, 线, 'aborted')
    void 记(会.根, 子.编号, { 谁: '系统', 类: '错', 文: `Codex 的程序中途退出了（${code ?? '没有退出码'}）` }).catch(() => {})
  }
  // 重置、切版本、删节点关掉的（Codex关）：不记出错、不改状态（这个节点已经换了一版，记了会落进新那一版的记录里）。
  if (会.关掉) { 会.回合 = null; 变了(); return }
  if (会.回合) {
    会.回合 = null
    const 原因 = `Codex 的程序中途退出了（${code ?? '没有退出码'}）${会.错尾 ? `：${会.错尾.trim().split('\n').pop()}` : ''}`
    改(会.根, 会.编号, e => ({ ...e, state: 'blocked', reason: 原因, endedAt: new Date().toISOString() }))
    void 记(会.根, 会.编号, { 谁: '系统', 类: '错', 文: 原因 }).catch(() => {})
  }
  变了()
}

/**
 * 用户（或开始按钮）对这个 Codex 节点说一句。`开场`：第一次开会话时放在话前面的【开场】。`谁`：记录里写谁说的（开始按钮送的是"系统"）。
 * 在做就插进这一轮（回 'steer'），没在做就开一轮（回 'start'）。`记成`：记录里那一行换成这几样（输入框带附件时：文＝用户原话、附件们＝[{ name, path }]）。
 */
export async function Codex说(根, 编号, 话, { 开场 = '', 谁 = '你', 记成 = null } = {}) {
  编号 = String(编号)
  const 文 = String(话 ?? '').trim()
  if (!文) throw new Error('要写说什么')
  const 库 = 库Of(根), 节 = 库 && 节点Of(库, 编号)
  if (!节 || 节.类型 !== 'codex') throw new Error(`${编号} 不是 Codex 节点`)
  const 模型 = 模型Of(根, 节)
  let 会
  const 新起 = !会话们.has(键(根, 编号))
  try { 会 = await 拿会话(根, 编号) } catch (error) {
    改(根, 编号, e => ({ ...e, state: 'blocked', reason: `Codex 的程序没起来：${error.message || error}` })); 变了(); throw error
  }
  let 新开
  try { 新开 = await 接线程(会, 节, 模型) } catch (error) {
    // 接会话时程序退了、Codex 回错：卡上写原因（11-28 全部启动时 N8–N10 只弹了一句「程序退出了」，卡上还是停了，看不出为什么）。
    改(根, 编号, e => ({ ...e, state: 'blocked', reason: error.message || String(error) })); 变了(); throw error
  }
  // 这一次才起的服务：上一轮跟着旧进程没了（重启、程序退了）。resume 时它报来的那一轮是旧的，不能往里插话，开新的一轮（11-26 真跑 N45 重启后说「继续」没动静）。
  if (新起) 会.回合 = null
  await 记(根, 编号, { 谁, 类: '话', 文, ...(记成 || {}) })
  // 图上的结构变过（开、改、挪、删节点）：话前面带上新的分工表（11-30，要求账记 39；新开的会话开场里已经有了）。
  const 带开场 = 新开 && String(开场).trim()
  if (带开场) 记看到结构(库, 编号)
  const 结构话 = 带开场 ? '' : 结构变了话(根, 编号)
  const input = [{ type: 'text', text: 新开 && String(开场).trim() ? `${String(开场).trim()}\n\n${文}` : 结构话 ? `${结构话}\n\n${文}` : 文 }]
  if (会.回合) {
    const r = await 会.请('turn/steer', { threadId: 会.线程, expectedTurnId: 会.回合, input })
    if (!r?.error) return 'steer'
  }
  // 项目快照（11-29，要求账构 204）：开始前、停下时各存一版，不用等。
  记快照(根, 编号, '开始前')
  // 先记成在做再发：它很快做完的话，完成的通知可能比这里的回执先到，不能让"在做"盖掉"做完"。
  会.起于 = Date.now()
  改(根, 编号, e => ({ ...e, executor: 'codex', state: 'running', startedAt: new Date().toISOString(), model: 模型.model, effort: 模型.effort, reason: undefined }))
  变了()
  let r
  try { r = await 会.请('turn/start', { threadId: 会.线程, input, ...(模型.model ? { model: 模型.model } : {}), ...(模型.effort ? { effort: 模型.effort } : {}) }) }
  catch (error) { r = { error: { message: error.message || String(error) } } }
  if (r?.error) { 关(会); 改(根, 编号, e => ({ ...e, state: 'blocked', reason: r.error.message })); 变了(); throw new Error(r.error.message || 'Codex 没开成这一轮') }
  const 这轮 = r?.result?.turn?.id
  if (这轮 && !会.完了.has(这轮) && !会.回合) 会.回合 = 这轮
  return 'start'
}

/** 暂停：打断这一轮（会话留着）。没在做回 false。 */
export async function Codex停(根, 编号, 停因 = '停下') {
  const 会 = 会话们.get(键(根, String(编号)))
  if (!会) return false
  // 停带队的就连它在做的队员一起停（11-28 用户定：Codex 不让外面直接叫它的队员，队员卡上不放开始、暂停，队员归带队的管）。
  const 在做的队员 = [...会.子们.entries()].filter(([, 子]) => 子.回合)
  if (!会.回合 && !在做的队员.length) { 关(会); return false }
  // 打断不成（Codex 回错、轮号读不到）就关服务：带队的和队员跟着进程一起停。
  let 停不了 = false
  const 打断 = async (threadId, turnId) => {
    if (!turnId) { 停不了 = true; return }
    try { const r = await 会.请('turn/interrupt', { threadId, turnId }); if (r?.error) 停不了 = true } catch { 停不了 = true }
  }
  if (会.回合) { await 记(根, String(编号), { 谁: '系统', 类: '停', 文: 停因 }); await 打断(会.线程, 会.回合) }
  for (const [线, 子] of 在做的队员) { await 记(根, 子.编号, { 谁: '系统', 类: '停', 文: 停因 }); await 打断(线, 这一轮(线)) }
  if (停不了) 关(会)
  return true
}

/** 队员是哪个节点带的：编号第一段（N5.1.2 → N5），Codex 的服务开在那个节点名下。 */
const 带队的 = 员 => String(员.编号).split('.')[0]
const 子会话 = (根, 员) => { const 会 = 会话们.get(键(根, 带队的(员))); const 子 = 会?.子们.get(String(员.会话)); return 子 ? { 会, 子 } : null }

/** 队员这一轮的号：照它的记录文件（task_started 写着）。不在做 → null。 */
const 这一轮 = 线 => { const 文件 = 队员文件(线), 读 = 文件 && 读队员记录(文件); return 读?.状态 === 'running' ? 读.这一轮 : null }

/** 这个 Codex 队员此刻有没有一轮在做。 */
export const Codex队员在跑 = (根, 员) => !!子会话(根, 员)?.子.回合

/** 卡上暂停一个 Codex 队员：打断它这一轮（它带队的照 Codex 自己的规矩接着）。没在做回 false。 */
export async function Codex队员停(根, 员, 停因 = '停下') {
  const 有 = 子会话(根, 员)
  if (!有?.子.回合) return false
  await 记(根, 员.编号, { 谁: '系统', 类: '停', 文: 停因 })
  const 轮 = 这一轮(String(员.会话))
  if (!轮) throw new Error(`${员.编号} 这一轮的号读不到，停不了`)
  await 有.会.请('turn/interrupt', { threadId: String(员.会话), turnId: 轮 })
  return true
}

/** 对一个 Codex 队员说一句（卡上的开始送"继续"）：服务没开就开（开在带队的节点名下）、接上它那条 thread；在做就插进这一轮，没在做就开一轮。 */
export async function Codex队员说(根, 员, 话) {
  const 文 = String(话 ?? '').trim()
  if (!文) throw new Error('要写说什么')
  const 库 = 库Of(根), 节 = 库 && 节点Of(库, 带队的(员))
  if (!节 || 节.类型 !== 'codex') throw new Error(`${员.编号} 不是 Codex 节点带的队员`)
  const 线 = String(员.会话), 模型 = 模型Of(根, 节)
  const 会 = await 拿会话(根, 节.编号)
  const 文件 = 队员文件(线)
  if (!会.子们.has(线)) 会.子们.set(线, { 编号: 员.编号, 回合: null, 文件 })
  const 子 = 会.子们.get(线)
  const 轮 = 这一轮(线)
  const input = [{ type: 'text', text: 文 }]
  // 在做就插进它这一轮；没在做就接上它那条 thread（只在用户点了才接）开一轮。话会记进它自己的记录文件，对话页照文件画。
  if (轮) { const r = await 会.请('turn/steer', { threadId: 线, expectedTurnId: 轮, input }); if (!r?.error) return 'steer' }
  const 关了吧 = () => { if (!有人在做(会)) 关(会) }
  // Codex 要先接上带队的、再接队员（11-28 真跑 N8.1：直接接回「cannot resume an unloaded … sub-agent through its parent」，接着开一轮报 thread not found）。
  // 照记录文件头上的 parent_thread_id 一路往上找到最上面的带队的，从上往下逐个接；已经接着的再接一次也没事。
  const 链 = [线]
  for (let 头 = 读头(文件 || ''); 头?.parent_thread_id && 链.length < 10; 头 = 读头(队员文件(String(头.parent_thread_id)) || '')) 链.unshift(String(头.parent_thread_id))
  for (const id of 链) {
    let r
    try { r = await 会.请('thread/resume', { threadId: id, cwd: 会.空间, approvalPolicy: 'never', sandbox: 'danger-full-access', ...(模型.model ? { model: 模型.model } : {}) }) }
    catch (error) { r = { error: { message: error.message || String(error) } } }
    if (r?.error) { 关了吧(); throw new Error(`接不上 ${员.编号} 的 Codex 会话：${r.error.message || '没回'}`) }
  }
  const r = await 会.请('turn/start', { threadId: 线, input, ...(模型.model ? { model: 模型.model } : {}), ...(模型.effort ? { effort: 模型.effort } : {}) })
  if (r?.error) { 关了吧(); throw new Error(r.error.message || `${员.编号} 没开成这一轮`) }
  子.回合 = r?.result?.turn?.id || '在做'
  记队员(库, { 会话: 线 })
  盯队员(会); 变了()
  return 'start'
}

/** 这一块此刻有没有一轮在做（启动中也算）。 */
export const Codex在跑 = (根, 编号) => !!会话们.get(键(根, String(编号)))?.回合 || 起中.has(键(根, String(编号)))

/** 关掉这一块的服务进程（删节点、重置）；会话号要不要清由调用的人定。 */
export function Codex关(根, 编号) { const 会 = 会话们.get(键(根, String(编号))); if (会) { 会.关掉 = true; 关(会) } }

/** 这个项目的 Codex 会话全关（删项目、退出）。回编号们。 */
export function 关项目Codex(根) {
  const 们 = [...会话们.values()].filter(会 => 会.根 === 根)
  for (const 会 of 们) 关(会)
  return 们.map(会 => 会.编号)
}

/** Live 用：开着服务的 Codex 节点（服务只在做的时候开着）。它开的帮手进程是它的子进程，跟着它算，不列成残留。 */
export const Codex清单 = () => [...会话们.values()].map(会 => ({ 根: 会.根, id: 会.编号, pid: 会.child.pid, 起于: 会.起于 || 会.开, 执行者: 'Codex' }))

// 服务进程退出时一起关掉。
process.once('exit', () => { for (const 会 of 会话们.values()) 关(会) })
