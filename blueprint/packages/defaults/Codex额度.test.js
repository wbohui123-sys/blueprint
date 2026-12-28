// Codex 额度（11-27）：规整（窗口照长短排）、通知只带变了的几样并进上一份、按机器存一份、不新鲜才单独起 app-server 读；
// 节点的会话开着时收 account/rateLimits/updated、一轮做完读一次。全用假的 app-server，不调模型。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, realpathSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 规整额度, 并进, 记更新, 记读到的, 存的额度, 读Codex额度, Codex额度设置 } from './src/外部agent/Codex额度.js'
import { 程序覆盖 } from './src/外部agent/程序.js'
import { Codex说, Codex在跑, 关项目Codex } from './src/外部agent/Codex会话.js'
import { 开信息库, 关信息库, 开节点, 改外部 } from './src/index.js'

const 在mac = process.platform === 'darwin'
const 歇 = ms => new Promise(好 => setTimeout(好, ms))
async function 等到(条件, 说) { for (let i = 0; i < 300; i++) { if (await 条件()) return; await 歇(20) } throw new Error(`等不到：${说}`) }

/** 存的那份换到临时文件；假 app-server（`回` 是 account/rateLimits/read 回什么：result 或 { error }）。 */
function 搭(t, { 回 = null, 推 = null } = {}) {
  const 夹 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-codex额度-')))
  const 原 = process.env.BLUEPRINT_CODEX_LIMITS_FILE
  process.env.BLUEPRINT_CODEX_LIMITS_FILE = join(夹, '额度.json')
  const 记 = join(夹, 'calls.jsonl'), 程序 = join(夹, 'app-server.mjs')
  writeFileSync(join(夹, '回.json'), JSON.stringify({ 回, 推 }))
  writeFileSync(程序, `
import { appendFileSync, readFileSync } from 'node:fs'
const { 回, 推 } = JSON.parse(readFileSync(${JSON.stringify(join(夹, '回.json'))}, 'utf8'))
const out = m => process.stdout.write(JSON.stringify(m) + '\\n')
let 缓 = ''
process.stdin.on('data', d => { 缓 += d; let i; while ((i = 缓.indexOf('\\n')) >= 0) { const l = 缓.slice(0, i); 缓 = 缓.slice(i + 1); if (!l.trim()) continue
  const m = JSON.parse(l); appendFileSync(${JSON.stringify(记)}, JSON.stringify({ method: m.method, params: m.params }) + '\\n')
  if (m.method === 'initialize') out({ id: m.id, result: { userAgent: 'fake' } })
  else if (m.method === 'account/rateLimits/read') out(回 && 回.error ? { id: m.id, error: 回.error } : { id: m.id, result: 回 })
  else if (m.method === 'thread/start') out({ id: m.id, result: { thread: { id: 'T1' } } })
  else if (m.method === 'turn/start') { out({ id: m.id, result: { turn: { id: 'U1', status: 'inProgress', items: [] } } }); out({ method: 'turn/started', params: { threadId: 'T1', turn: { id: 'U1' } } })
    setTimeout(() => { if (推) out({ method: 'account/rateLimits/updated', params: { rateLimits: 推 } }); out({ method: 'item/completed', params: { threadId: 'T1', turnId: 'U1', item: { type: 'agentMessage', text: '好了。' } } }); out({ method: 'turn/completed', params: { threadId: 'T1', turn: { id: 'U1', status: 'completed', items: [] } } }) }, 30) }
  else if (m.id != null) out({ id: m.id, result: {} })
} })
`)
  程序覆盖.set('codex', { 命令: [process.execPath, 程序] })
  const 原新鲜 = Codex额度设置.新鲜
  t.after(() => { 程序覆盖.delete('codex'); Codex额度设置.新鲜 = 原新鲜; if (原 === undefined) delete process.env.BLUEPRINT_CODEX_LIMITS_FILE; else process.env.BLUEPRINT_CODEX_LIMITS_FILE = 原; rmSync(夹, { recursive: true, force: true }) })
  return { 夹, 调用们: () => { try { return readFileSync(记, 'utf8').trim().split('\n').map(l => JSON.parse(l)) } catch { return [] } } }
}

// 11-27 真机读到的样子（ChatGPT.app 自带的 Codex 0.171）：primary 是一周，secondary 是空的。
const 真机样 = { rateLimits: { limitId: 'codex', primary: { usedPercent: 69, windowDurationMins: 10080, resetsAt: 1796193618 }, secondary: null, planType: 'prolite', rateLimitReachedType: null },
  rateLimitsByLimitId: { codex: { limitId: 'codex', primary: { usedPercent: 69, windowDurationMins: 10080, resetsAt: 1796193618 }, secondary: null, planType: 'prolite', rateLimitReachedType: null } } }

test('规整：窗口照长短排（不认 primary 就是 5 小时）；剩＝100−用；重置换成毫秒；优先 Codex 那一桶；一个窗口都没有 → null', () => {
  assert.deepEqual(规整额度(真机样), { 窗们: [{ 用: 69, 剩: 31, 分钟: 10080, 重置: 1796193618000 }], 计划: 'prolite', 用完了: false })
  const 两个 = 规整额度({ rateLimits: { primary: { usedPercent: 10, windowDurationMins: 10080 }, secondary: { usedPercent: 85, windowDurationMins: 300, resetsAt: 100 }, rateLimitReachedType: 'rate_limit_reached' } })
  assert.deepEqual(两个.窗们.map(w => [w.分钟, w.剩]), [[300, 15], [10080, 90]], '短的在前')
  assert.equal(两个.用完了, true)
  assert.equal(规整额度({ rateLimits: { primary: { usedPercent: 1 } }, rateLimitsByLimitId: { codex: { primary: { usedPercent: 50, windowDurationMins: 300 } } } }).窗们[0].剩, 50)
  for (const 空 of [null, {}, { rateLimits: {} }, { rateLimits: { primary: null, secondary: null, credits: { hasCredits: true } } }]) assert.equal(规整额度(空), null)
})

test('通知只带变了的几样：并进上一份（空的留着上一份）；别的桶不认', t => {
  搭(t)
  assert.deepEqual(并进({ primary: { usedPercent: 1 }, planType: 'plus' }, { primary: { usedPercent: 2 }, planType: null }), { primary: { usedPercent: 2 }, planType: 'plus' })
  assert.equal(记读到的(真机样).窗们[0].剩, 31)
  assert.equal(记更新({ rateLimits: { limitId: 'codex', primary: { usedPercent: 75, windowDurationMins: 10080 }, planType: null } }).窗们[0].剩, 25)
  assert.equal(存的额度().额度.计划, 'prolite', '通知里空的计划留着上一份')
  assert.equal(存的额度().桶.primary.resetsAt, undefined, '窗口整个换成新来的')
  assert.equal(记更新({ rateLimits: { limitId: 'other', primary: { usedPercent: 99 } } }), null)
  assert.equal(存的额度().额度.窗们[0].剩, 25, '别的桶不动存的那份')
  assert.equal(记读到的({ rateLimits: {} }), null, 'API key 登录这种没有窗口的：不存')
})

test('读Codex额度：存的那份新鲜就直接回，不起程序；不新鲜单独起 app-server，只 initialize、read（不开会话、不发话），存下来；读不到回 null', async t => {
  const { 调用们 } = 搭(t, { 回: 真机样 })
  assert.equal(存的额度(), null)
  const 一 = await 读Codex额度()
  assert.equal(一.额度.窗们[0].剩, 31)
  assert.deepEqual(调用们().map(c => c.method), ['initialize', 'initialized', 'account/rateLimits/read'])
  assert.ok(存的额度().时 > 0, '按机器存了一份，带时间')
  await 读Codex额度()
  assert.equal(调用们().length, 3, '新鲜的不再起程序')
  Codex额度设置.新鲜 = 0
  await Promise.all([读Codex额度(), 读Codex额度()])
  assert.equal(调用们().filter(c => c.method === 'initialize').length, 2, '同时只起一个')
})

test('读Codex额度：读出错、没有窗口（API key 登录）、程序起不来都回 null，不报错', async t => {
  搭(t, { 回: { error: { code: -32600, message: 'not logged in with ChatGPT' } } })
  assert.equal(await 读Codex额度(), null)
  搭(t, { 回: { rateLimits: { primary: null, secondary: null } } })
  assert.equal(await 读Codex额度(), null)
  程序覆盖.set('codex', { 命令: ['/没有这个程序'] })
  assert.equal(await 读Codex额度(), null)
})

test('节点的 Codex 会话开着：收 account/rateLimits/updated 存下来；一轮做完再读一次（读出错就留着通知那份）', { skip: !在mac && '项目边界只在 macOS 上做得到' }, async t => {
  const 推 = { limitId: 'codex', primary: { usedPercent: 40, windowDurationMins: 300, resetsAt: 200 }, secondary: { usedPercent: 10, windowDurationMins: 10080 } }
  const { 调用们 } = 搭(t, { 回: { error: { code: -1, message: '读不到' } }, 推 })
  const 外 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-codex额度项目-'))), 根 = join(外, '项目'), 家 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-codex额度家-')))
  mkdirSync(根)
  const 原家 = process.env.CODEX_HOME; process.env.CODEX_HOME = 家
  t.after(async () => { 关项目Codex(根); await 歇(50); if (原家 === undefined) delete process.env.CODEX_HOME; else process.env.CODEX_HOME = 原家; 关信息库(根); for (const x of [外, 家]) rmSync(x, { recursive: true, force: true }) })
  const 库 = 开信息库(根, { 新建: true })
  const 号 = 开节点(库, { 类型: 'codex', 名字: '美术' })
  改外部(库, 号, 外 => ({ ...外, 模型: { model: 'codex-fixture', effort: 'medium' } }))
  await Codex说(根, 号, '画一张', { 开场: '开场' })
  await 等到(() => !Codex在跑(根, 号) && 调用们().some(c => c.method === 'account/rateLimits/read'), '一轮做完、读了一次额度')
  assert.equal(存的额度()?.额度?.窗们?.[0]?.剩, 60, '通知那份存下来了；做完那次读出错，不动它')
  assert.deepEqual(存的额度().额度.窗们.map(w => w.分钟), [300, 10080])
  assert.ok(existsSync(process.env.BLUEPRINT_CODEX_LIMITS_FILE))
})

test('只看存的（11-27 顶栏、输入框的定时刷新）：不起程序；有存的回存的（多旧都回），没有回 null', async t => {
  const { 调用们 } = 搭(t, { 回: 真机样 })
  assert.equal(await 读Codex额度({ 只看存的: true }), null)
  assert.equal(调用们().length, 0, '没起程序')
  记读到的(真机样)
  Codex额度设置.新鲜 = 0
  assert.equal((await 读Codex额度({ 只看存的: true })).额度.窗们[0].剩, 31)
  assert.equal(调用们().length, 0)
})
