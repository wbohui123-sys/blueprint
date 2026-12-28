// Claude Code 额度（11-27）：get_usage 的回规整成和 Codex 一样的样子、rate_limit_event 照 rateLimitType 并进、按机器存一份、
// 不新鲜才单独起一次 claude（只发 initialize、get_usage，不发 user 消息）、读不到歇一会儿；节点在跑时收 rate_limit_event。全用假的 claude，不调模型。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 规整Claude桶, 记Claude额度事件, 记Claude用量, 存的Claude额度, 读Claude额度, Claude额度设置, 读用量环境 } from './src/外部agent/Claude额度.js'
import { 程序覆盖 } from './src/外部agent/程序.js'
import { Claude说, Claude在跑, 关项目Claude } from './src/外部agent/Claude会话.js'
import { 开信息库, 关信息库, 开节点, 改外部 } from './src/index.js'

const 在mac = process.platform === 'darwin'
const 歇 = ms => new Promise(好 => setTimeout(好, ms))
async function 等到(条件, 说) { for (let i = 0; i < 300; i++) { if (await 条件()) return; await 歇(20) } throw new Error(`等不到：${说}`) }

/** 存档换到临时文件；假 claude：`用量` 是 get_usage 回什么（response），`事件` 是收到 user 消息时先报的 rate_limit_event。 */
function 搭(t, { 用量 = null, 事件 = null } = {}) {
  const 夹 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-claude额度-')))
  const 原 = process.env.BLUEPRINT_CLAUDE_LIMITS_FILE
  process.env.BLUEPRINT_CLAUDE_LIMITS_FILE = join(夹, '额度.json')
  const 记 = join(夹, 'calls.jsonl'), 程序 = join(夹, 'claude.mjs')
  writeFileSync(join(夹, '回.json'), JSON.stringify({ 用量, 事件 }))
  writeFileSync(记, '')
  writeFileSync(程序, `
import { appendFileSync, readFileSync } from 'node:fs'
const { 用量, 事件 } = JSON.parse(readFileSync(${JSON.stringify(join(夹, '回.json'))}, 'utf8'))
const out = m => process.stdout.write(JSON.stringify(m) + '\\n')
let 缓 = ''
process.stdin.on('data', d => { 缓 += d; let i; while ((i = 缓.indexOf('\\n')) >= 0) { const l = 缓.slice(0, i); 缓 = 缓.slice(i + 1); if (!l.trim()) continue
  const m = JSON.parse(l); appendFileSync(${JSON.stringify(记)}, JSON.stringify({ type: m.type, subtype: m.request?.subtype, request: m.request }) + '\\n')
  if (m.type === 'control_request' && m.request.subtype === 'initialize') out({ type: 'control_response', response: { subtype: 'success', request_id: m.request_id, response: {} } })
  else if (m.type === 'control_request' && m.request.subtype === 'get_usage') out(用量 && 用量.error ? { type: 'control_response', response: { subtype: 'error', request_id: m.request_id, error: 用量.error } } : { type: 'control_response', response: { subtype: 'success', request_id: m.request_id, response: 用量 } })
  else if (m.type === 'user') { out({ type: 'system', subtype: 'init', session_id: 'S1' }); if (事件) out({ type: 'rate_limit_event', rate_limit_info: 事件, uuid: 'u', session_id: 'S1' }); out({ type: 'assistant', message: { content: [{ type: 'text', text: '好了。' }] } }); out({ type: 'result', subtype: 'success', is_error: false, result: '', session_id: 'S1' }) }
} })
process.stdin.on('end', () => process.exit(0))
`)
  程序覆盖.set('claudeCode', { 命令: [process.execPath, 程序] })
  const 原设 = { ...Claude额度设置 }
  t.after(() => { 程序覆盖.delete('claudeCode'); Object.assign(Claude额度设置, 原设); if (原 === undefined) delete process.env.BLUEPRINT_CLAUDE_LIMITS_FILE; else process.env.BLUEPRINT_CLAUDE_LIMITS_FILE = 原; rmSync(夹, { recursive: true, force: true }) })
  return { 夹, 调用们: () => readFileSync(记, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) }
}

const 未来 = '2026-12-01T05:00:00.000Z'
const 订阅样 = { session: {}, subscription_type: 'max', rate_limits_available: true, rate_limits: { five_hour: { utilization: 35, resets_at: 未来 }, seven_day: { utilization: 80, resets_at: null }, seven_day_opus: { utilization: 99, resets_at: null } }, behaviors: null }

test('规整：只认 5 小时和一周两个窗口，短的在前；剩＝100−用；状态 allowed_warning 是警告、rejected 是用完了；一个窗口都没有 → null', () => {
  const 额 = 规整Claude桶({ seven_day: { 用: 80, 重置: null, 状态: 'allowed_warning' }, five_hour: { 用: 35, 重置: 5 } }, 'max')
  assert.deepEqual(额, { 窗们: [{ 用: 35, 剩: 65, 分钟: 300, 重置: 5 }, { 用: 80, 剩: 20, 分钟: 10080, 重置: null, 状态: 'allowed_warning' }], 计划: 'max', 用完了: false, 警告: true }, '状态跟着各自的窗口（11-28）')
  assert.equal(规整Claude桶({ five_hour: { 用: 100, 状态: 'rejected' } }).用完了, true)
  for (const 空 of [null, {}, { five_hour: { 状态: 'allowed' } }, { seven_day_opus: { 用: 1 } }]) assert.equal(规整Claude桶(空), null)
})

test('get_usage：可用、有窗口才存（resets_at ISO 换成毫秒）；API key（rate_limits_available false）、rate_limits 是 null（11-27 真机就是这样）、格式不对都不存', t => {
  搭(t)
  for (const 坏 of [null, { rate_limits_available: false, rate_limits: null }, { rate_limits_available: true, rate_limits: null }, { rate_limits_available: true, rate_limits: 'x' }, { rate_limits_available: true, rate_limits: { five_hour: { utilization: null } } }]) assert.equal(记Claude用量(坏), null)
  assert.equal(存的Claude额度(), null)
  const 额 = 记Claude用量(订阅样)
  assert.deepEqual(额.窗们.map(w => [w.分钟, w.剩, w.重置]), [[300, 65, Date.parse(未来)], [10080, 20, null]])
  assert.equal(额.计划, 'max')
  assert.ok(存的Claude额度().时 > 0)
})

test('rate_limit_event：照 rateLimitType 分开并进（别的窗口留着）；状态跟着记；认不得的类型不动；get_usage 之后状态还在', t => {
  搭(t)
  assert.equal(记Claude额度事件({ status: 'allowed', rateLimitType: 'seven_day_opus', utilization: 99 }), null, '按模型分的不画')
  记Claude额度事件({ status: 'allowed', rateLimitType: 'five_hour', utilization: 40, resetsAt: Date.parse(未来) / 1000 })
  const 额 = 记Claude额度事件({ status: 'allowed_warning', rateLimitType: 'seven_day', utilization: 85 })
  assert.deepEqual(额.窗们.map(w => [w.分钟, w.剩, w.重置]), [[300, 60, Date.parse(未来)], [10080, 15, null]])
  assert.equal(额.警告, true)
  assert.equal(记Claude额度事件({ status: 'rejected', rateLimitType: 'five_hour' }).用完了, true, '只带状态也记，用量留着上一份')
  assert.equal(存的Claude额度().额度.窗们[0].剩, 60)
  const 后 = 记Claude用量(订阅样)
  assert.deepEqual([后.窗们[0].剩, 后.用完了, 后.警告], [65, true, true], 'get_usage 换了用量，同一期、回里没写级别：状态留着事件记的')
})

test('读Claude额度：新鲜就回存的不起程序；不新鲜单独起一次 claude，只发 initialize、get_usage（skip_behaviors），不发 user 消息；读不到歇一会儿不再起', async t => {
  const { 调用们 } = 搭(t, { 用量: 订阅样 })
  const 一 = await 读Claude额度()
  assert.equal(一.额度.窗们[0].剩, 65)
  assert.deepEqual(调用们().map(c => c.subtype || c.type), ['initialize', 'get_usage'])
  assert.equal(调用们()[1].request.skip_behaviors, true)
  assert.ok(!调用们().some(c => c.type === 'user'), '不发话')
  await 读Claude额度()
  assert.equal(调用们().length, 2, '新鲜的不再起程序')
})

test('读Claude额度：rate_limits 是 null、出错、程序起不来都回 null（有存的就回存的）；没读到以后歇着不再起', async t => {
  const { 调用们 } = 搭(t, { 用量: { rate_limits_available: true, rate_limits: null } })
  Claude额度设置.歇 = 0
  assert.equal(await 读Claude额度(), null)
  记Claude额度事件({ status: 'allowed', rateLimitType: 'five_hour', utilization: 10 })
  Claude额度设置.新鲜 = 0
  assert.equal((await 读Claude额度()).额度.窗们[0].剩, 90, '读不到就回跑着时事件记下的那份')
  程序覆盖.set('claudeCode', { 命令: ['/没有这个程序'] })
  assert.equal((await 读Claude额度()).额度.窗们[0].剩, 90)
  Claude额度设置.歇 = 600_000
  程序覆盖.delete('claudeCode')
  const 次数 = 调用们().length
  await 读Claude额度(); await 读Claude额度()
  assert.equal(调用们().length, 次数, '刚没读到：歇着，不再起程序')
})

test('节点在跑：收 rate_limit_event 存进按机器的那份', { skip: !在mac && '项目边界只在 macOS 上做得到' }, async t => {
  搭(t, { 事件: { status: 'allowed_warning', rateLimitType: 'five_hour', utilization: 72, resetsAt: 1_800_000_000 } })
  const 外 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-claude额度项目-'))), 根 = join(外, '项目'), 家 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-claude额度家-')))
  mkdirSync(根)
  const 原家 = process.env.CLAUDE_CONFIG_DIR; process.env.CLAUDE_CONFIG_DIR = 家
  t.after(async () => { 关项目Claude(根); await 歇(50); if (原家 === undefined) delete process.env.CLAUDE_CONFIG_DIR; else process.env.CLAUDE_CONFIG_DIR = 原家; 关信息库(根); for (const x of [外, 家]) rmSync(x, { recursive: true, force: true }) })
  const 库 = 开信息库(根, { 新建: true })
  const 号 = 开节点(库, { 类型: 'claude-code', 名字: '架构' })
  改外部(库, 号, 外 => ({ ...外, 模型: { model: 'sonnet', effort: 'low' } }))
  await Claude说(根, 号, '看一下', { 开场: '开场' })
  await 等到(() => !Claude在跑(根, 号) && 存的Claude额度(), '做完、额度记下')
  assert.deepEqual([存的Claude额度().额度.窗们[0].剩, 存的Claude额度().额度.警告], [28, true])
})

test('只看存的：不起程序；有存的回存的，没有回 null', async t => {
  const { 调用们 } = 搭(t, { 用量: 订阅样 })
  assert.equal(await 读Claude额度({ 只看存的: true }), null)
  记Claude额度事件({ status: 'allowed', rateLimitType: 'five_hour', utilization: 10 })
  Claude额度设置.新鲜 = 0
  assert.equal((await 读Claude额度({ 只看存的: true })).额度.窗们[0].剩, 90)
  assert.equal(调用们().length, 0, '没起程序')
})

// 11-28：用户 ~/.zshrc 设了 CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1，get_usage 的 rate_limits 一直是 null；读用量的进程换成具体的几个开关。
test('读用量环境：总开关换成具体开关，没设就原样', () => {
  const 换 = 读用量环境({ PATH: '/bin', CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1' })
  assert.equal('CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC' in 换, false)
  assert.deepEqual(换, { PATH: '/bin', DISABLE_TELEMETRY: '1', DISABLE_ERROR_REPORTING: '1', DISABLE_AUTOUPDATER: '1', DISABLE_BUG_COMMAND: '1' })
  assert.deepEqual(读用量环境({ PATH: '/bin' }), { PATH: '/bin' })
})

// 11-28 真机回了 model_scoped（按模型另算的一周额度，如 Fable）：接在两个窗口后面，带模型名；圆环照旧看最短的。
test('get_usage 的 model_scoped：存成按模型的一周窗口，带名字，排在后面', t => {
  搭(t)
  const 额 = 记Claude用量({ rate_limits_available: true, subscription_type: 'max', rate_limits: {
    five_hour: { utilization: 75, resets_at: '2099-01-01T00:00:00Z' }, seven_day: { utilization: 7, resets_at: null },
    model_scoped: [{ display_name: 'Fable', utilization: 6, resets_at: '2099-01-02T00:00:00Z' }, { display_name: '', utilization: 3 }, { display_name: 'X', utilization: null }] } })
  assert.deepEqual(额.窗们.map(w => [w.名 ?? '', w.分钟, w.剩]), [['', 300, 25], ['', 10080, 93], ['Fable', 10080, 94]])
  assert.equal(额.窗们[2].重置, Date.parse('2099-01-02T00:00:00Z'))
  assert.equal(记Claude额度事件({ status: 'allowed', rateLimitType: 'five_hour', utilization: 80 }).窗们[2].名, 'Fable', '事件并进时按模型那份留着')
})

// 11-28 用户：「Claude 显示不准」——我们 5 小时剩 47%，官方已用 89%：跑着时只带状态的事件一直把时间刷新，第一次读到的数永远「新鲜」。
test('只带状态的事件不刷新读到的时间；定时只看存的时，存的超过「顶多」没换数就真读一次', async t => {
  const { 夹, 调用们 } = 搭(t, { 用量: 订阅样 })
  记Claude额度事件({ status: 'allowed', rateLimitType: 'five_hour', utilization: 53 })
  const 文件 = join(夹, '额度.json'), 旧 = JSON.parse(readFileSync(文件, 'utf8'))
  writeFileSync(文件, JSON.stringify({ ...旧, 时: 旧.时 - 600_000 }))
  记Claude额度事件({ status: 'allowed', rateLimitType: 'five_hour' })
  assert.equal(存的Claude额度().时, 旧.时 - 600_000, '只带状态：时间不动')
  Claude额度设置.顶多 = 3_600_000
  assert.equal((await 读Claude额度({ 只看存的: true })).额度.窗们[0].剩, 47, '没过顶多：回存的、不起程序')
  assert.equal(调用们().length, 0)
  Claude额度设置.顶多 = 300_000; Claude额度设置.歇 = 0
  const 新 = await 读Claude额度({ 只看存的: true })
  assert.equal(新.额度.窗们[0].剩, 65, '过了顶多：真读到 get_usage 的数')
  assert.ok(调用们().some(c => c.subtype === 'get_usage'))
  assert.ok(Date.now() - 存的Claude额度().时 < 5000)
})

// 11-28 真机：rate_limit_event 的 utilization 是 0–1 的小数（allowed_warning 时 0.92），原来当成 0.92% 存，显示剩 99%。
test('rate_limit_event 的 utilization 是小数：换成百分数存', t => {
  搭(t)
  const 额 = 记Claude额度事件({ status: 'allowed_warning', rateLimitType: 'five_hour', utilization: 0.92, resetsAt: 1_800_000_000 })
  assert.deepEqual([额.窗们[0].用, 额.窗们[0].剩, 额.警告], [92, 8, true])
  assert.equal(记Claude额度事件({ status: 'rejected', rateLimitType: 'five_hour', utilization: 1 }).窗们[0].剩, 0, '1 是用满')
})

// 11-28 用户：「怎么还剩 92% 是这个颜色」——一周窗口的提醒挂在整份上，5 小时圆环也黄了；状态跟窗口走，get_usage 的 limits 级别最新，换了新一期清掉旧提醒。
test('get_usage 的 limits 级别覆盖旧状态；换了新一期清掉旧提醒；状态跟着各自的窗口', t => {
  搭(t)
  记Claude额度事件({ status: 'allowed_warning', rateLimitType: 'seven_day', utilization: 0.33, resetsAt: Date.parse('2099-01-08T00:00:00Z') / 1000 })
  记Claude额度事件({ status: 'allowed_warning', rateLimitType: 'five_hour', utilization: 0.9, resetsAt: Date.parse('2099-01-01T00:00:00Z') / 1000 })
  const 额 = 记Claude用量({ rate_limits_available: true, rate_limits: {
    five_hour: { utilization: 8, resets_at: '2099-01-01T05:00:00.5Z' }, seven_day: { utilization: 33, resets_at: '2099-01-08T00:00:00.123Z' },
    limits: [{ kind: 'session', severity: 'normal' }, { kind: 'weekly_scoped', severity: 'warning', scope: { model: {} } }] } })
  assert.deepEqual(额.窗们.map(w => [w.分钟, w.状态 ?? null]), [[300, 'allowed'], [10080, 'allowed_warning']], '5 小时照 limits 是 normal；一周没写级别、同一期，留着事件的')
  const 新期 = 记Claude用量({ rate_limits_available: true, rate_limits: { seven_day: { utilization: 1, resets_at: '2099-01-15T00:00:00Z' } } })
  assert.equal(新期.窗们[1].状态, undefined, '一周换了新一期：旧提醒清掉')
  assert.equal(新期.警告, false)
})
