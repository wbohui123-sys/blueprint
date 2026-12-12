// Codex 节点走 app-server 会话（11-25；11-26 服务只在做的时候开着）：开一轮、插话、打断、接着上一轮的会话、做完挂收件、对话记录。用一个假的 app-server。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, mkdirSync, realpathSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 开信息库, 关信息库, 节点Of, 开节点, 待你的 } from './src/index.js'
import { 程序覆盖 } from './src/外部agent/程序.js'
import { Codex说, Codex停, Codex在跑, 读Codex对话, 关项目Codex, Codex清单 } from './src/外部agent/Codex会话.js'

const 在mac = process.platform === 'darwin'
const 歇 = ms => new Promise(好 => setTimeout(好, ms))
async function 等到(条件, 说) { for (let i = 0; i < 300; i++) { if (await 条件()) return; await 歇(20) } throw new Error(`等不到：${说}`) }

function 搭(t, 剧本) {
  // 假程序、Codex 家放在项目外另开的临时目录：项目的上一级在边界里读不到。
  const 外 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-codex会话-'))), 根 = join(外, '项目'), 夹 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-codex假-'))), 家 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-codex家-')))
  mkdirSync(根)
  const 记 = join(夹, 'calls.jsonl'), 程序 = join(夹, 'app-server.mjs')
  writeFileSync(join(夹, '剧本.json'), JSON.stringify(剧本))
  writeFileSync(程序, `
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
const 剧本 = JSON.parse(readFileSync(${JSON.stringify(join(夹, '剧本.json'))}, 'utf8'))
const out = m => process.stdout.write(JSON.stringify(m) + '\\n')
let 缓 = '', 回合 = null, 第 = 0
const 完 = (状 = 'completed') => { const id = 回合; 回合 = null; out({ method: 'turn/completed', params: { threadId: 'T1', turn: { id, status: 状, items: [] } } }) }
process.stdin.on('data', d => { 缓 += d; let i; while ((i = 缓.indexOf('\\n')) >= 0) { const l = 缓.slice(0, i); 缓 = 缓.slice(i + 1); if (!l.trim()) continue
  const m = JSON.parse(l); appendFileSync(${JSON.stringify(记)}, JSON.stringify({ method: m.method, params: m.params, argv: process.argv.slice(2) }) + '\\n')
  if (m.method === 'initialize') out({ id: m.id, result: { userAgent: 'fake' } })
  else if (m.method === 'thread/start') out({ id: m.id, result: { thread: { id: 'T1' } } })
  else if (m.method === 'thread/resume') out({ id: m.id, result: { thread: { id: m.params.threadId } } })
  else if (m.method === 'turn/start') { 第 = readFileSync(${JSON.stringify(记)}, 'utf8').split('\\n').filter(l => l.includes('"turn/start"')).length; const 幕 = 剧本[Math.min(第 - 1, 剧本.length - 1)]; 回合 = 'U' + 第; out({ id: m.id, result: { turn: { id: 回合, status: 'inProgress', items: [] } } }); out({ method: 'turn/started', params: { threadId: 'T1', turn: { id: 回合 } } })
    if (!幕.hang) setTimeout(() => { out({ method: 'item/completed', params: { threadId: 'T1', turnId: 回合, item: { type: 'fileChange', changes: [{ path: 'a.txt', kind: { type: 'add' } }] } } }); if (幕.img) { writeFileSync(${JSON.stringify(家)} + '/' + 幕.img, 'png'); out({ method: 'item/completed', params: { threadId: 'T1', turnId: 回合, item: { type: 'imageGeneration', savedPath: ${JSON.stringify(家)} + '/' + 幕.img } } }) } out({ method: 'item/completed', params: { threadId: 'T1', turnId: 回合, item: { type: 'agentMessage', text: 幕.say } } }); 完() }, 30) }
  else if (m.method === 'turn/steer') { out({ id: m.id, result: { turnId: 回合 } }); setTimeout(() => { out({ method: 'item/completed', params: { threadId: 'T1', turnId: 回合, item: { type: 'agentMessage', text: '收到插话，做好了。' } } }); 完() }, 30) }
  else if (m.method === 'turn/interrupt') { out({ id: m.id, result: {} }); 完('interrupted') }
  else if (m.id != null) out({ id: m.id, result: {} })
} })
`)
  程序覆盖.set('codex', { 命令: [process.execPath, 程序] })
  const 原家 = process.env.CODEX_HOME; process.env.CODEX_HOME = 家
  t.after(async () => { 关项目Codex(根); await 歇(50); 程序覆盖.delete('codex'); if (原家 === undefined) delete process.env.CODEX_HOME; else process.env.CODEX_HOME = 原家; 关信息库(根); for (const 夹们 of [外, 夹, 家]) rmSync(夹们, { recursive: true, force: true }) })
  const 库 = 开信息库(根, { 新建: true })
  const 号 = 开节点(库, { 类型: 'codex', 名字: '美术概念' })
  return { 根, 库, 号, 调用们: () => { try { return readFileSync(记, 'utf8').trim().split('\n').map(l => JSON.parse(l)) } catch { return [] } } }
}

test('Codex 会话：第一次开会话带开场、之后只送用户的话；做完挂收件（有问号待回答、没有待确认）；对话记录有你说的、它说的、改的文件', { skip: !在mac && '项目边界只在 macOS 上做得到' }, async t => {
  const { 根, 库, 号, 调用们 } = 搭(t, [{ say: '三张概念图出好了。', img: 'gen.png' }, { say: '要换成雨夜吗？', img: 'gen.png' }])
  assert.equal(await Codex说(根, 号, '先出主角', { 开场: '你是图上的「美术概念」。' }), 'start')
  const 服务 = Codex清单().find(x => x.根 === 根)
  assert.ok(服务?.pid && 服务.起于 > 0, '在做的时候当前运行里有它（带起点）')
  await 等到(() => !Codex在跑(根, 号) && 节点Of(库, 号).外部?.state === 'done', '第一轮做完')
  assert.deepEqual(Codex清单().filter(x => x.根 === 根), [], '做完服务就关，不挂着')
  await 等到(() => { try { process.kill(服务.pid, 0); return false } catch { return true } }, '服务进程退了')
  const 一 = 调用们().find(c => c.method === 'turn/start')
  assert.equal(一.params.input[0].text, '你是图上的「美术概念」。\n\n先出主角')
  assert.equal(调用们().find(c => c.method === 'thread/start').params.approvalPolicy, 'never')
  assert.deepEqual(调用们()[0].argv, ['app-server'], 'Codex 自带的记忆照用户自己的设置，不替它关（11-30）')
  assert.equal(节点Of(库, 号).外部.线程, 'T1', '会话号记下')
  assert.deepEqual(待你的(库).map(件 => 件.类), ['定'])
  assert.equal(await Codex说(根, 号, '再来一版', { 开场: '不该再带' }), 'start')
  await 等到(() => 待你的(库)[0]?.类 === '答', '第二轮做完、换成待回答')
  const 二 = 调用们().filter(c => c.method === 'turn/start')[1]
  assert.equal(二.params.input[0].text, '再来一版', '接着的会话不再带开场')
  assert.equal(调用们().find(c => c.method === 'thread/resume')?.params.threadId, 'T1', '第二轮重起服务、接着原来的会话')
  const 条们 = await 读Codex对话(根, 号)
  assert.deepEqual(条们.map(x => [x.谁, x.类]), [['你', '话'], ['codex', '改文件'], ['codex', '图'], ['codex', '话'], ['系统', '结束'], ['你', '话'], ['codex', '改文件'], ['codex', '图'], ['codex', '话'], ['系统', '结束']])
  // 出的图一出来就拷进项目（11-26）：同名的另起一个名字，原来那份不动。
  assert.deepEqual(条们.filter(x => x.类 === '图').map(x => x.文件), ['素材/AI生成/gen.png', '素材/AI生成/gen-2.png'])
  assert.equal(readFileSync(join(根, '素材/AI生成/gen-2.png'), 'utf8'), 'png')
  assert.equal(条们[0].文, '先出主角', '记录里只有用户的话，不带开场')
})

test('Codex 会话：在做的时候说话插进这一轮（steer）；暂停打断（interrupt），状态成停了；服务关了以后再说话接着原来的会话（resume）', { skip: !在mac && '项目边界只在 macOS 上做得到' }, async t => {
  const { 根, 库, 号, 调用们 } = 搭(t, [{ hang: true }])
  await Codex说(根, 号, '做一张', { 开场: '开场' })
  assert.equal(Codex在跑(根, 号), true)
  assert.equal(await Codex说(根, 号, '顺便加个太阳'), 'steer')
  await 等到(() => !Codex在跑(根, 号), '插话后做完')
  assert.equal(调用们().find(c => c.method === 'turn/steer').params.input[0].text, '顺便加个太阳')
  await Codex说(根, 号, '再做一张')
  assert.equal(await Codex停(根, 号), true)
  await 等到(() => 节点Of(库, 号).外部?.state === 'stopped', '打断以后停了')
  关项目Codex(根); await 歇(200)
  await Codex说(根, 号, '接着做')
  const 接 = 调用们().find(c => c.method === 'thread/resume')
  assert.equal(接?.params.threadId, 'T1', '服务重起以后接着原来的会话')
  await Codex停(根, 号)
})

test('Codex 会话（11-30 记 39）：图上的结构变过，下一次送话前面带上新的分工表；送过一次就算看到了', { skip: !在mac && '项目边界只在 macOS 上做得到' }, async t => {
  const { 根, 库, 号, 调用们 } = 搭(t, [{ say: '好了。' }])
  await Codex说(根, 号, '先出主角', { 开场: '你是图上的「美术概念」。' })
  await 等到(() => !Codex在跑(根, 号) && 节点Of(库, 号).外部?.state === 'done', '第一轮做完')
  开节点(库, { 名字: '后来的地图', 上一层: 号 })
  await Codex说(根, 号, '再来一版', { 开场: '不该再带' })
  await 等到(() => !Codex在跑(根, 号) && 调用们().filter(c => c.method === 'turn/start').length === 2, '第二轮做完')
  const 二 = 调用们().filter(c => c.method === 'turn/start')[1].params.input[0].text
  assert.ok(二.includes('后来的地图') && 二.endsWith('\n\n再来一版') && !二.includes('不该再带'), '带上新的分工表，不带开场')
  await Codex说(根, 号, '第三版', { 开场: '不该再带' })
  await 等到(() => 调用们().filter(c => c.method === 'turn/start').length === 3, '第三轮发出')
  assert.equal(调用们().filter(c => c.method === 'turn/start')[2].params.input[0].text, '第三版', '没再变：只送用户的话')
})
