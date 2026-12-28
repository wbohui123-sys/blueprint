// Codex 自己开的队员上图（11-27「改成看文件吧」）：照 Codex 自己存的记录文件认队员、看状态、画对话；还有队员在做就不关服务；
// 卡上停和说（只在用户点了才）打到它那条 thread 上。用一个假的 app-server，记录文件照本机 Codex 0.171 的写法造。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, mkdirSync, realpathSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 开信息库, 关信息库, 开节点, 改外部, 队员们, 会话的队员 } from './src/index.js'
import { 程序覆盖 } from './src/外部agent/程序.js'
import { Codex说, Codex停, Codex在跑, 关项目Codex, Codex清单, Codex队员在跑, Codex队员说, Codex会话设置, 读Codex队员对话 } from './src/外部agent/Codex会话.js'
import { 记录夹们, 忘掉文件 } from './src/外部agent/Codex队员文件.js'

const 在mac = process.platform === 'darwin'
const 歇 = ms => new Promise(好 => setTimeout(好, ms))
async function 等到(条件, 说) { for (let i = 0; i < 300; i++) { if (await 条件()) return; await 歇(20) } throw new Error(`等不到：${说}`) }
const 行 = (type, payload, ordinal) => JSON.stringify({ timestamp: new Date().toISOString(), ordinal, type, payload }) + '\n'

test('Codex 队员：看记录文件认出来（review 这类不算）、名字用 agent_path；带队的做完、队员没做完就不关服务；文件写了做完才收工；停和说打到它那条 thread；对话照文件画', { skip: !在mac && '项目边界只在 macOS 上做得到' }, async t => {
  const 原 = Codex会话设置.盯队员; Codex会话设置.盯队员 = 50; t.after(() => { Codex会话设置.盯队员 = 原 })
  const 外 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-codex队员-'))), 根 = join(外, '项目'), 夹 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-codex假-'))), 家 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-codex家-')))
  mkdirSync(根)
  const 今天 = 记录夹们(家, 1)[0]
  mkdirSync(今天, { recursive: true })
  const 子文件 = join(今天, 'rollout-2026-11-27T23-29-26-C1.jsonl'), 审文件 = join(今天, 'rollout-2026-11-27T23-29-27-R1.jsonl')
  const 记 = join(夹, 'calls.jsonl'), 程序 = join(夹, 'app-server.mjs')
  // 带队的（T1）一轮里：Codex 写出队员 C1 的记录文件（开头抄一段带队的，从序号 3 起才是它自己的）和一个 review 的文件，带队的马上做完；C1 一直在做。
  writeFileSync(程序, `
import { appendFileSync, writeFileSync } from 'node:fs'
const out = m => process.stdout.write(JSON.stringify(m) + '\\n')
const 行 = (type, payload, ordinal) => JSON.stringify({ timestamp: new Date().toISOString(), ordinal, type, payload }) + '\\n'
let 缓 = '', 号 = 0
process.stdin.on('data', d => { 缓 += d; let i; while ((i = 缓.indexOf('\\n')) >= 0) { const l = 缓.slice(0, i); 缓 = 缓.slice(i + 1); if (!l.trim()) continue
  const m = JSON.parse(l); appendFileSync(${JSON.stringify(记)}, JSON.stringify({ method: m.method, params: m.params }) + '\\n')
  if (m.method === 'initialize') out({ id: m.id, result: {} })
  else if (m.method === 'thread/start') out({ id: m.id, result: { thread: { id: 'T1' } } })
  else if (m.method === 'thread/resume') out({ id: m.id, result: { thread: { id: m.params.threadId } } })
  else if (m.method === 'turn/start' && m.params.threadId === 'T1') {
    const id = 'U' + (++号); out({ id: m.id, result: { turn: { id } } }); out({ method: 'turn/started', params: { threadId: 'T1', turn: { id } } })
    writeFileSync(${JSON.stringify(子文件)}, JSON.stringify({ type: 'session_meta', payload: { id: 'C1', parent_thread_id: 'T1', agent_path: '/root/rain_asset', agent_nickname: 'Mill', thread_source: 'subagent', source: { subagent: { thread_spawn: { parent_thread_id: 'T1', depth: 1 } } }, subagent_history_start_ordinal: 3 } }) + '\\n'
      + 行('event_msg', { type: 'item_completed', item: { type: 'AgentMessage', content: [{ type: 'Text', text: '带队的旧话' }] } }, 1)
      + 行('event_msg', { type: 'task_started', turn_id: 'K1' }, 3)
      + 行('response_item', { type: 'agent_message', author: '/root', recipient: '/root/rain_asset', content: [{ type: 'input_text', text: 'Message Type: NEW_TASK\\nTask name: /root/rain_asset\\nSender: /root\\nPayload:\\n去找十张雨夜街景' }] }, 4)
      + 行('event_msg', { type: 'item_completed', item: { type: 'CommandExecution', command: ['/bin/zsh', '-lc', 'ls 素材'], exit_code: 0 } }, 5))
    writeFileSync(${JSON.stringify(审文件)}, JSON.stringify({ type: 'session_meta', payload: { id: 'R1', parent_thread_id: 'T1', source: { subagent: 'review' } } }) + '\\n')
    out({ method: 'item/completed', params: { threadId: 'T1', item: { type: 'agentMessage', text: '派了一个人去找。' } } })
    out({ method: 'turn/completed', params: { threadId: 'T1', turn: { id, status: 'completed' } } }) }
  else if (m.method === 'turn/start') { out({ id: m.id, result: { turn: { id: 'K2' } } }); appendFileSync(${JSON.stringify(子文件)}, 行('event_msg', { type: 'task_started', turn_id: 'K2' }, 20) + 行('event_msg', { type: 'item_completed', item: { type: 'UserMessage', content: [{ type: 'text', text: m.params.input[0].text }] } }, 21)) }
  else if (m.method === 'turn/interrupt') { out({ id: m.id, result: {} }); appendFileSync(${JSON.stringify(子文件)}, 行('event_msg', { type: 'turn_aborted', turn_id: m.params.turnId, reason: 'interrupted' }, 22)) }
  else if (m.id != null) out({ id: m.id, result: {} })
} })
`)
  程序覆盖.set('codex', { 命令: [process.execPath, 程序] })
  const 原家 = process.env.CODEX_HOME; process.env.CODEX_HOME = 家
  t.after(async () => { 关项目Codex(根); await 歇(50); 程序覆盖.delete('codex'); if (原家 === undefined) delete process.env.CODEX_HOME; else process.env.CODEX_HOME = 原家; 关信息库(根); 忘掉文件(); for (const x of [外, 夹, 家]) rmSync(x, { recursive: true, force: true }) })
  const 库 = 开信息库(根, { 新建: true })
  const 号 = 开节点(库, { 类型: 'codex', 名字: '网络素材收集' })
  改外部(库, 号, 外 => ({ ...外, 模型: { model: 'codex-fixture', effort: 'medium' } }))
  const 调用们 = () => readFileSync(记, 'utf8').trim().split('\n').map(l => JSON.parse(l))

  await Codex说(根, 号, '带个人去找素材', { 开场: '开场' })
  await 等到(() => 会话的队员(库, 'C1') && !Codex在跑(根, 号), '认出队员、带队的做完')
  const 员 = 会话的队员(库, 'C1')
  assert.equal(员.编号, `${号}.1`); assert.equal(员.名字, 'rain_asset'); assert.equal(员.由, 'codex')
  assert.equal(会话的队员(库, 'R1'), null, 'review 不是队员')
  await 歇(200)
  assert.equal(Codex队员在跑(根, 员), true)
  assert.equal(Codex清单().filter(x => x.根 === 根).length, 1, '队员还在做，服务不关')
  assert.ok(!调用们().some(c => c.method === 'thread/resume' || c.method === 'thread/read'), '平时一句都不问 Codex')
  // 对话照文件画：只画它自己那一段（抄来的带队旧话不画），带队交代的去掉头。
  assert.deepEqual(读Codex队员对话(员).map(x => [x.谁, x.文]), [['带队', '去找十张雨夜街景'], ['codex', 'ls 素材']])
  // 暂停带队的（11-28 起队员卡上不放暂停）：带队的这一轮做完了，在做的队员一起停，打到 C1、轮号照文件。
  assert.equal(await Codex停(根, 号), true)
  const 停 = 调用们().find(c => c.method === 'turn/interrupt')
  assert.deepEqual([停.params.threadId, 停.params.turnId], ['C1', 'K1'])
  await 等到(() => 会话的队员(库, 'C1').结束 === 'aborted' && Codex清单().filter(x => x.根 === 根).length === 0, '文件写了被打断、收工')
  // 服务关了再对它说：起服务、接上 C1、开一轮；它又在做了。
  assert.equal(await Codex队员说(根, 员, '再找五张'), 'start')
  assert.deepEqual(调用们().filter(c => c.method === 'thread/resume').map(c => c.params.threadId), ['T1', 'C1'], '先接带队的、再接队员（Codex 不让直接接没加载的队员）')
  await 等到(() => Codex队员在跑(根, 员) && 会话的队员(库, 'C1').结束 === null, '又在做了')
  await 等到(() => 读Codex队员对话(员).at(-1)?.文 === '再找五张', '你说的话照文件画出来')
  appendFileSync(子文件, 行('event_msg', { type: 'task_complete', turn_id: 'K2' }, 23))
  await 等到(() => 会话的队员(库, 'C1').结束 === 'completed' && Codex清单().filter(x => x.根 === 根).length === 0, '做完、收工')
  assert.equal(队员们(库).length, 1)
})
