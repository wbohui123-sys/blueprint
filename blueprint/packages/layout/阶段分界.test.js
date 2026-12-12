import { 界面模式桩 } from './界面模式桩.js'
// 阶段分界线（2026-10-19 用户定：左侧黑签、只写英文、只在换阶段的地方画）：11-14 起认选择机换的段——每轮开头插进来的那一段
// （来源 plugin:blueprint-selector、带应对名），线插在引出它的那行开头下面；hand_back 交回一段时的工具结果（meta 带应对名），线画在那一行之后。
// dsh 对话列表不显示插入的上下文，插进来的那一段只在存储里、不在 order 里。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const source = readFileSync(new URL('./对话.js', import.meta.url), 'utf8')
// 生成时和旧对话的两个函数拼在一起（同 对话.test.js）。
const legacy = readFileSync(new URL('../../../viewer/stream-render.js', import.meta.url), 'utf8')
const take = name => { const start = legacy.indexOf(`  function ${name}(`); return legacy.slice(start, legacy.indexOf('\n  }', start) + 4) }
function load() {
  const react = { Fragment: 'Fragment', createContext: () => ({ Provider: 'Provider' }), useContext: () => null,
    useRef: current => ({ current }), useLayoutEffect: () => {}, useEffect: () => {}, useCallback: fn => fn }
  const context = vm.createContext({ ...界面模式桩, h: (type, props, ...children) => ({ type, props, children }), react,
    BlueprintChatMaterials: 'Materials', ChatFlow: 'ChatFlow', 连接对话滚动: () => {},
    require: () => ({ createSnapshotStore: value => ({ getSnapshot: () => value, subscribe: () => () => {}, set: () => {} }) }) })
  vm.runInContext([take('verbOf'), take('参数里的文件'), source, 'this.api = { 阶段切换, 同一切换, 插阶段线, 注册对话呈现 };'].join('\n'), context)
  return context.api
}
const plain = value => JSON.parse(JSON.stringify(value))
// 照 installed dsh 的 chatNode 形状：key、kind、anchorSeq、location（第几轮）、visibility、data。
let seq = 0
const 节点 = (key, kind, turn, data, visibility = 'visible') => ({ key, kind, anchorSeq: ++seq, visibility,
  location: { kind: 'step', turn: { turn }, step: { step: 1 } }, data: { seq, ...data } })
// 系统节点每轮开头选择机插进来的那一段（来源 plugin:blueprint-selector、带应对名）；hand_back 的工具结果（meta 里带应对名）。
const 段 = (key, turn, 名) => 节点(key, 'context', turn, { content: [{ type: 'text', text: '# 一段\n\n这是你现在这一段。' }], source: { kind: 'plugin:blueprint-selector', 应对: 名 } }, 'hidden')
const 交回 = (key, turn, 名) => 节点(key, 'tool-call', turn, { root: { kind: 'tool-result', callId: key, name: 'hand_back', meta: 名 ? { 应对: 名 } : {}, content: [], subCalls: [] } })
const 旧插页 = (key, turn, text) => 节点(key, 'context', turn, { content: [{ type: 'text', text }], source: { kind: 'plugin:blueprint-thinking-opening' } }, 'hidden')
const 叫醒 = (key, turn, text = '<goal_round>') => 节点(key, 'turn-trigger', turn, { content: [{ type: 'text', text }], source: { kind: 'goal' } })
const 用户 = (key, turn, text) => 节点(key, 'user', turn, { content: [{ type: 'text', text }], source: { kind: 'user' } })
const 回答 = (key, turn) => 节点(key, 'assistant-step', turn, { blocks: [] })
function 快照(nodes) {
  const byKey = new Map(nodes.map(n => [n.key, n]))
  return { order: nodes.filter(n => n.visibility === 'visible').map(n => n.key), nodes: { get: key => byKey.get(key), values: () => [...byKey.values()] } }
}
// Director 的几轮：开了它（定向）→ 叫醒（策略制定）→ 没选中 → 你说话（又回定向）→ 你自己打的【环节】字、旧选择机的插页都不算 → 策略制定连着两轮只画一条。
const 一段对话 = () => 快照([
  叫醒('t1', 1, '0「塔防」开了你：看 [[notes/0/D.md]]。'), 段('s1', 1, 'orient'), 回答('a1', 1),
  叫醒('t2', 2), 段('s2', 2, 'strategy'), 回答('a2', 2),
  叫醒('t3', 3), 回答('a3', 3),
  用户('u4', 4, '换个方向'), 段('s4', 4, 'orient'), 回答('a4', 4),
  用户('u5', 5, '【环节：reply】我自己打的字不算'), 回答('a5', 5),
  用户('u6', 6, '接着'), 旧插页('o6', 6, '【环节：plan】\n\n# 校准定稿（plan）'), 回答('a6', 6),
  用户('u7', 7, '再想想'), 段('s7', 7, 'strategy'), 回答('a7', 7),
  叫醒('t8', 8), 段('s8', 8, 'strategy'), 回答('a8', 8),
])

const 线 = (stage, note = '') => ({ stage, note })

test('选择机插进来的那一段记在引出它的那行开头上，线上写应对名；没选中的轮、同一段连着、你自己打的字、旧选择机的插页都不算', () => {
  const { 阶段切换 } = load()
  assert.deepEqual(plain([...阶段切换(一段对话())]), [['t1', 线('orient')], ['t2', 线('strategy')], ['u4', 线('orient')], ['u7', 线('strategy')]])
  assert.equal(阶段切换(undefined).size, 0)
})

test('hand_back 交回一段：下一段是工具结果（meta 带应对名），线画在 hand_back 那一行之后；选 0 的交回不画；后面还没有行就画在最后', () => {
  const { 阶段切换, 插阶段线 } = load()
  const 快 = 快照([用户('k1', 1, '做一个塔防'), 段('e1', 1, 'probe'), 回答('a1', 1), 交回('h1', 1, 'propose'), 回答('a2', 1),
    交回('h2', 1, null), 回答('a3', 1), 交回('h3', 1, 'execution')])
  const 切换 = 阶段切换(快)
  assert.deepEqual(plain([...切换].map(([键, 线]) => [String(键).replace(/^seq:\d+$/, 'seq'), 线.stage])),
    [['k1', 'probe'], ['seq', 'propose'], ['seq', 'execution']])
  const entries = ['k1', 'a1', 'h1', 'a2', 'h2', 'a3', 'h3'].map(key => ({ kind: 'node', key }))
  const out = 插阶段线(entries, entries.map(e => ({ row: e.key })), 快.nodes, 切换)
  assert.deepEqual(plain(out.map(r => r.row ?? `线:${r.children[0].children[0]}`)),
    ['k1', '线:probe', 'a1', 'h1', '线:propose', 'a2', 'h2', 'a3', 'h3', '线:execution'])
  // 过程组：组键里带着第一条的键，线画在整个组之后。
  const 组 = [{ kind: 'node', key: 'k1' }, { kind: 'group', key: JSON.stringify(['process', 'a1', null]) }, { kind: 'group', key: JSON.stringify(['process', 'a2', null]) }]
  const 组出 = 插阶段线(组, 组.map(e => ({ row: e.key })), 快.nodes, 切换)
  assert.deepEqual(plain(组出.map(r => r.row ?? `线:${r.children[0].children[0]}`)), ['k1', '线:probe', 组[1].key, '线:propose', 组[2].key, '线:execution'])
})

test('同一份 order 直接用上次的结果（流式输出不重扫）；内容一样的两份算同一份', () => {
  const { 阶段切换, 同一切换 } = load()
  const 快 = 一段对话(), 第一次 = 阶段切换(快)
  assert.equal(阶段切换({ ...快, nodes: { get: () => undefined, values: () => [] } }), 第一次)
  const 又一份 = 阶段切换(一段对话())
  assert.notEqual(又一份, 第一次)
  assert.equal(同一切换(第一次, 又一份), true)
  assert.equal(同一切换(第一次, new Map([['t1', 线('orient')]])), false)
  const 改了段 = new Map([...第一次].map(([键, 值]) => [键, 键 === 'u7' ? 线('orient') : 值]))
  assert.equal(同一切换(第一次, 改了段), false)
})

test('线插在那一轮开头那几行（叫醒行、用户的话）之后、过程组之前；没换段的轮不插', () => {
  const { 阶段切换, 插阶段线 } = load()
  const 快 = 一段对话(), 切换 = 阶段切换(快)
  // 对话列里的行：开头单独一行，过程组用组键（成员不在这里看）。
  const entries = [
    { kind: 'node', key: 't2' }, { kind: 'group', key: 'g2' }, { kind: 'node', key: 'a2' },
    { kind: 'node', key: 't3' }, { kind: 'group', key: 'g3' },
    { kind: 'node', key: 'u4' }, { kind: 'group', key: 'g4' },
    { kind: 'node', key: 'u5' }, { kind: 'node', key: 'a5' },
    { kind: 'node', key: 't8' }, { kind: 'group', key: 'g8' },
  ]
  const rows = entries.map(e => ({ row: e.key }))
  const out = 插阶段线(entries, rows, 快.nodes, 切换)
  assert.deepEqual(plain(out.map(r => r.row ?? `线:${r.children[0].children[0]}`)),
    ['t2', '线:strategy', 'g2', 'a2', 't3', 'g3', 'u4', '线:orient', 'g4', 'u5', 'a5', 't8', 'g8'])
  const 线条 = out[1]
  assert.equal(线条.props.className, 'bp-phase-line')
  assert.equal(线条.props.key, 'bp-phase:t2')
  assert.equal(线条.children[1], null, '线上只有应对名')
})

test('一轮几条开头连着（几张叫醒卡）时线在最后一条之后；刚开始的一轮后面没有行时线在末尾；没有换阶段表原样返回', () => {
  const { 插阶段线 } = load()
  const 快 = 快照([叫醒('x1', 3), 叫醒('x2', 3), 回答('y', 3), 用户('z', 4, '新的一句')])
  const 切换 = new Map([[3, 线('orient')], [4, 线('strategy')]])
  const entries = ['x1', 'x2', 'y', 'z'].map(key => ({ kind: 'node', key }))
  const out = 插阶段线(entries, entries.map(e => ({ row: e.key })), 快.nodes, 切换)
  assert.deepEqual(plain(out.map(r => r.row ?? `线:${r.children[0].children[0]}`)), ['x1', 'x2', '线:orient', 'y', 'z', '线:strategy'])
  const rows = [{ row: 'x1' }]
  assert.equal(插阶段线([{ kind: 'node', key: 'x1' }], rows, 快.nodes, null), rows)
})

test('对话流外面套上这一份换阶段表', () => {
  const api = load()
  const native = { options: {}, component: () => null }
  const slots = { entries: name => name === 'conversation.chat.flow' ? [native] : [], subscribe: () => () => {}, inject: () => {} }
  const ctx = { get: () => undefined, effect: fn => fn(), slots }
  api.注册对话呈现({ ...ctx, inject: (_deps, callback) => callback(ctx) })
  const 快 = 一段对话()
  const 画出 = native.component({ sessionId: 's', t: key => key, useChat: select => select(快) })
  // 外面还套着交接、材料两层：找值是换阶段表的那一层。
  const 找 = node => !node || typeof node !== 'object' ? null : typeof node.props?.value?.get === 'function' && 'size' in node.props.value ? node : (node.children || []).map(找).find(Boolean) ?? null
  const 提供 = 找(画出)
  assert.equal(提供.type, 'Provider')
  assert.equal(提供.props.value.get('u4').stage, 'orient')
  assert.equal(提供.children[0].type, 'ChatFlow')
})

test('生成的 client.js 在 ChatFlow 收尾插线，过程组原样', () => {
  const client = readFileSync(new URL('./client.js', import.meta.url), 'utf8')
  assert.equal(client.split('return [...插阶段线(entries, rows, nodeStore, 阶段切换表), h(NativeChatFlow,').length, 2)
  assert.equal(client.includes('h(阶段线'), false)
})

// 11-11 流 147：节点身份那一行（系统发给它的最新一页里"你是……"那句，去掉会变的两处）是对话开头第一块，跟着对话滚；"这一段"的说明不在线这里（过程组下面那张卡，对话.test.js 管）。
test('身份那一行是对话开头第一块；分界线照旧只有段名', () => {
  const { 阶段切换, 插阶段线, 同一切换 } = load()
  const 系统页 = (key, turn, text) => 节点(key, 'turn-trigger', turn, { content: [{ type: 'text', text }], source: { kind: 'plugin:blueprint' } })
  const 快 = 快照([系统页('w1', 1, '# 系统说明\n\n你是 M1「塔防负责人」，Mission（流程对齐团队），superagent 开的。角色：制作人。现在这一段：orient。\n\n# 你是 Mission'),
    段('o1', 1, 'orient'), 回答('a1', 1),
    系统页('w2', 2, '你是 M1「塔防负责人」，Mission（流程对齐团队），superagent 开的。角色：制作人。现在这一段：execute。\n\n# execute'),
    段('o2', 2, 'execute'), 回答('a2', 2)])
  const 切换 = 阶段切换(快)
  assert.deepEqual(plain([...切换]), [['w1', 线('orient')], ['w2', 线('execute')]])
  assert.equal(切换.身份, '你是 M1「塔防负责人」，Mission（流程对齐团队），superagent 开的。角色：制作人。')
  assert.equal(同一切换(切换, new Map([...切换])), false, '身份不一样就不是同一份')
  const entries = [{ kind: 'node', key: 'w1' }, { kind: 'group', key: 'g1' }, { kind: 'node', key: 'w2' }, { kind: 'group', key: 'g2' }]
  const out = 插阶段线(entries, entries.map(e => ({ row: e.key })), 快.nodes, 切换)
  assert.deepEqual(plain(out.map(r => r.row ?? r.props.className)), ['bp-node-ident', 'w1', 'bp-phase-line', 'g1', 'w2', 'bp-phase-line', 'g2'])
})
