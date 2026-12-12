import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { 接运行状态 } from './src/运行状态.js'
import { seatTree, 瘦身 } from './src/index.js'
import { 回话停下 } from './src/借来的/杂项.js'

function harness() {
  const events = new EventEmitter(), agents = new Map(), frames = []
  const busy = new Map(), openTurns = new Map()
  let changes = 0
  const ctx = { on: (...args) => events.on(...args), agents: {
    get: id => agents.get(id), list: () => [...agents.values()],
  } }
  const state = 接运行状态(ctx, { busy, openTurns, send: frame => frames.push(frame), changed: () => changes++ })
  const start = (id, turn, time) => {
    const agent = { id, status: 'running' }
    agents.set(id, agent); busy.set(id, time); openTurns.set(id, turn)
    events.emit('agent/status', { agent, status: agent.status })
    return agent
  }
  return { events, agents, busy, openTurns, frames, state, start, changes: () => changes }
}

test('没有 turn/end 时，原生 idle 也撤掉计时、轮号与运行灯', () => {
  const h = harness(), agent = h.start('a', 3, 100)
  h.start('b', 1, 200)
  assert.deepEqual(h.state.全体(), [['a', 100], ['b', 200]])
  agent.status = 'idle'
  h.events.emit('agent/status', { agent, status: 'idle' })
  assert.equal(h.state.在跑('a'), false)
  assert.equal(h.state.起于('a'), 0)
  assert.equal(h.state.轮号('a'), undefined)
  assert.equal(h.busy.has('a'), false)
  assert.equal(h.openTurns.has('a'), false)
  assert.deepEqual(h.state.全体(), [['b', 200]])
  assert.deepEqual(h.frames, [{ type: 'blueprint.busy', session: 'a', busy: false }])
  assert.equal(h.changes(), 1)
  assert.equal(h.state.在跑('b'), true, '单节点停止不影响其他节点')
})

test('接口和重连读原生状态，过期时刻不能让已停或已释放的节点复活', () => {
  const h = harness(), agent = h.start('a', 3, 100)
  agent.status = 'idle' // 模拟消费者错过停止通知，Map 里还留着 turn/start。
  h.busy.set('missing', 50); h.openTurns.set('missing', 2)
  for (const id of ['a', 'missing']) {
    assert.equal(h.state.在跑(id), false)
    assert.equal(h.state.起于(id), 0)
    assert.equal(h.state.轮号(id), undefined)
  }
  assert.deepEqual(h.state.全体(), [])
  const fresh = { id: 'fresh', status: 'running' }
  h.agents.set(fresh.id, fresh)
  assert.deepEqual(h.state.全体(), [['fresh', 0]], '刚开跑尚无轮事件时，原生运行状态仍被列出')
})

test('会话释放清掉遗留状态；正常 turn/end 后的 idle 不重复刷新', () => {
  const h = harness(), agent = h.start('a', 3, 100)
  h.agents.delete(agent.id)
  h.events.emit('session/disposed', { id: agent.id })
  assert.deepEqual(h.state.全体(), [])
  assert.equal(h.frames.length, 1)
  h.events.emit('agent/status', { agent, status: 'idle' })
  assert.equal(h.frames.length, 1)

  const b = h.start('b', 2, 200)
  h.busy.set('b', 0); h.openTurns.delete('b') // 正常 turn/end 已通知。
  const beforeIdle = h.changes()
  b.status = 'idle'
  h.events.emit('agent/status', { agent: b, status: 'idle' })
  assert.equal(h.frames.length, 1)
  assert.equal(h.changes(), beforeIdle + 1, 'turn/end 时仍为 running，idle 必须再次校准总数')
  h.start('b', 3, 300)
  assert.equal(h.state.在跑('b'), true)
  assert.equal(h.state.起于('b'), 300)
  assert.equal(h.state.轮号('b'), 3)
})

test('点开已停节点使 Agent 留在内存时，树仍采用原生 idle，不被缺失的 turn/end 误导', () => {
  const ids = ['a', 'b']
  const by = new Map([
    ['a', { id: 'a', active: true, running: false }],
    ['b', { id: 'b', active: true, running: true, parentSession: 'a' }],
  ])
  const events = new Map(ids.map(id => [id, [{ type: 'turn/start', seq: 1, time: 100, data: { turn: 1 } }]]))
  const roster = new Map(ids.map((id, i) => [id, { id: String(i), 座位: 'run', 会话: id }]))
  const tree = seatTree(by, ids, 'a', events, null, roster, null, null, null, [], 'a', true)
  assert.equal(tree.nodes.find(node => node.node_id === 'a').带们[0].状态, 'stop')
  assert.equal(tree.nodes.find(node => node.node_id === 'b').带们[0].状态, 'run')
})

// 11-20 收敛：卡上的状态只认内核（名册那一行的 节点状态），dsh 只补"此刻在不在跑""是不是被停下了"（studio seatTree 的 显示态Of）。
// 原来这几条测的是从对话记录里猜状态（8–10 月的 状态OF：回完话没开工算待回答、收件箱里有它算待回答……），那套 11-20 撤了。
const 轮 = (turn, reason, seq) => [{ type: 'turn/start', seq, time: seq, data: { turn } },
  { type: 'turn/end', seq: seq + 1, time: seq + 1, data: { turn, reason } }]
const 说 = (seq, source) => ({ type: 'user/message', seq, time: seq, data: { role: 'user', content: [{ type: 'text', text: '你继续吧' }], source } })
const 按停 = { kind: 'aborted', reason: { kind: 'user' } }, 跑完 = { kind: 'completed' }, 切断 = { kind: 'interrupted' }
/** 一块 D1 的显示态：节点状态是内核给的，账是它的对话记录，在跑、总开关可以另给。 */
function 一块态(节点状态, 账 = [], { 在跑 = false, 脉搏开 = true } = {}) {
  const by = new Map([['chief', { id: 'chief', running: false }], ['d1', { id: 'd1', parentSession: 'chief', running: 在跑 }]])
  const roster = new Map([['chief', { id: '0', 座位: 'run', 会话: 'chief', 节点状态: '交了' }],
    ['d1', { id: 'D1', name: '声音', 座位: 'run', 会话: 'd1', 节点状态 }]])
  return seatTree(by, ['chief', 'd1'], 'chief', new Map([['d1', 瘦身([], 账, 0)]]), null, roster, null, null, null, [], 'chief', 脉搏开)
    .nodes.find(node => node.号 === 'D1').带们[0].状态
}

test('卡的状态照内核一一对应：没开始 灰、等你 待回答、等节点 等待、交了 完成、停了 停止、在做 运行', () => {
  assert.deepEqual(['没开始', '等你', '等节点', '交了', '停了', '在做'].map(s => 一块态(s, 轮(1, 跑完, 1))),
    ['idle', 'ask', 'wait', 'done', 'stop', 'run'])
})

test('在跑、手上还有开着的（在做、等你、等节点）画成运行；交了的、停了的在跑也照内核', () => {
  assert.deepEqual(['在做', '等你', '等节点', '交了', '停了'].map(s => 一块态(s, [], { 在跑: true })), ['run', 'run', 'run', 'done', 'stop'])
})

test('在做却没在跑：被你按停、出错切断、总开关关着画成停止；按停后你说了继续、正常跑完的不算停', () => {
  assert.equal(一块态('在做', 轮(4, 按停, 1)), 'stop')
  assert.equal(一块态('在做', 轮(4, 切断, 1)), 'stop')
  assert.equal(一块态('在做', 轮(4, { kind: 'aborted', reason: { kind: 'disposed' } }, 1)), 'stop', '桌面版退出时被作废的那一轮（11-21：P1 重启后画成了绿色在做）')
  assert.equal(一块态('在做', 轮(4, 跑完, 1), { 脉搏开: false }), 'stop')
  assert.equal(一块态('在做', [...轮(4, 按停, 1), 说(3, { kind: 'user' }), ...轮(5, 跑完, 4)]), 'run')
  assert.equal(一块态('在做', [...轮(4, 按停, 1), 说(3, { kind: 'plugin', plugin: 'blueprint-node-resume' }), ...轮(5, 跑完, 4)]), 'run')
  assert.equal(一块态('在做', [...轮(4, 按停, 1), ...轮(5, 跑完, 3)]), 'stop', '没有你续工，后台叫醒跑完的一轮不解除按停')
  assert.equal(一块态('在做', [...轮(4, 按停, 1), 说(3, { kind: 'user' }), ...轮(5, 跑完, 4), 说(6, { kind: 'plugin', plugin: 'blueprint-node', summary: 回话停下 })]), 'stop', '回话停下仍是停')
})

test('等你压过按停和切断：内核说它在等你，就画待回答（重启中断、手动停止都不遮住）', () => {
  assert.equal(一块态('等你', 轮(1, 切断, 1)), 'ask')
  assert.equal(一块态('等你', 轮(1, 按停, 1)), 'ask')
  assert.equal(一块态('等你', 轮(1, 跑完, 1), { 脉搏开: false }), 'ask')
})

// 11-20 真跑：D2 等你、D1 等 W1，卡上却画成 ✓——它们的影子（写经验的 shadow-）比主线晚跑完，被当成节点的一条线，状态换成了影子的。
function 带线的树(线号, { 线晚 = true } = {}) {
  const by = new Map([['chief', { id: 'chief', running: false }],
    ['d2', { id: 'd2', parentSession: 'chief', running: false, lastActive: 100 }],
    [线号, { id: 线号, parentSession: 'd2', running: false, lastActive: 线晚 ? 900 : 50 }]])
  const roster = new Map([['chief', { id: '0', 座位: 'run', 会话: 'chief', 节点状态: '交了' }],
    ['d2', { id: 'D2', name: '声音', 座位: 'run', 会话: 'd2', 节点状态: '等你' }]])
  const 账 = new Map([['d2', 轮(1, 跑完, 1)], [线号, 轮(1, 跑完, 800)]])
  return seatTree(by, ['chief', 'd2', 线号], 'chief', 账, null, roster, null, null, null, [], 'chief', true)
}

test('影子、选择机的分叉不上图，也不改节点的状态：影子比主线晚跑完，D2 照旧是等你', () => {
  for (const 线号 of ['shadow-1', 'selector-1']) {
    const tree = 带线的树(线号)
    const 卡 = tree.nodes.find(node => node.号 === 'D2')
    assert.equal(卡.带们[0].状态, 'ask', 线号)
    assert.equal(卡.带们[0].会话, 'd2', `${线号} 不算一条线，点进去还是主线`)
    assert.ok(!JSON.stringify(tree.nodes).includes(线号), `${线号} 不上图`)
  }
})

test('你分叉出来的线比主线晚：点进去开那条线，状态照旧是内核给这一块的', () => {
  const 卡 = 带线的树('fork-1').nodes.find(node => node.号 === 'D2')
  assert.equal(卡.带们[0].会话, 'fork-1')
  assert.equal(卡.带们[0].状态, 'ask')
})

test('瘦账只留续工与回话停下，其他消息不进，也不带正文', () => {
  const 瘦 = 瘦身([], [说(1, { kind: 'user' }), 说(2, { kind: 'plugin', plugin: 'blueprint-context' }), 说(3, { kind: 'user' })], 0)
  assert.deepEqual(瘦.filter(e => e.type === 'user/message').map(e => e.seq), [1, 3])
  assert.ok(瘦.every(e => !e.data?.content))
})

test('选择机的分叉、影子不算在跑：不单独列，也不算进 LIVE 的数（11-14）', () => {
  const h = harness()
  h.start('session-0', 1, 100)
  h.start('selector-5a42f', 1, 110)
  h.start('shadow-1', 1, 120)
  assert.deepEqual(h.state.全体(), [['session-0', 100]])
})

test('图纸工牌从会话瘦账读取最近一次助手回复的模型', () => {
  const by = new Map([['chief', { id: 'chief', running: false }], ['d1', { id: 'd1', parentSession: 'chief', running: false }]])
  const roster = new Map([
    ['chief', { id: '0', 座位: 'run', 会话: 'chief' }],
    ['d1', { id: 'D1', 座位: 'run', 会话: 'd1', 种类: 'owner', name: '产品' }],
  ])
  const message = (seq, source) => ({ type: 'assistant/message', seq, time: seq, data: { message: { source } } })
  const events = 瘦身([], [
    message(1, { provider: 'proxy', model: 'deepseek-v4' }),
    message(2, { provider: 'proxy', model: 'claude-opus' }),
    message(3, undefined),
  ], 0)
  const tree = seatTree(by, [...by.keys()], 'chief', new Map([['d1', events]]), null, roster,
    null, null, null, [], 'chief', true)
  assert.deepEqual(tree.nodes.find(node => node.号 === 'D1').带们[0].模型, { provider: 'proxy', model: 'claude-opus' })
})

test('studio 被 dsh 重载过（11-25，用户在对话框里换模型）：起来时照 dsh 此刻在跑的会话补上记录，重载前就在跑的节点停下也发一帧', () => {
  const events = new EventEmitter(), frames = [], busy = new Map(), openTurns = new Map()
  const 早就在跑 = { id: 'n5', status: 'running' }, 旁路 = { id: 'selector-x', status: 'running' }
  const agents = new Map([[早就在跑.id, 早就在跑], [旁路.id, 旁路]])
  const ctx = { on: (...args) => events.on(...args), agents: { get: id => agents.get(id), list: () => [...agents.values()] } }
  接运行状态(ctx, { busy, openTurns, send: frame => frames.push(frame), changed: () => {} })
  assert.ok(busy.has('n5') && !busy.has('selector-x'))
  早就在跑.status = 'idle'
  events.emit('agent/status', { agent: 早就在跑, status: 'idle' })
  assert.deepEqual(frames, [{ type: 'blueprint.busy', session: 'n5', busy: false }], '停了发一帧，图纸跟着重推')
})
