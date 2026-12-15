import { 界面模式桩 } from './界面模式桩.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const source = readFileSync(new URL('./对话.js', import.meta.url), 'utf8')
const legacy = readFileSync(new URL('../../../viewer/stream-render.js', import.meta.url), 'utf8')
const take = name => {
  const start = legacy.indexOf(`  function ${name}(`)
  return legacy.slice(start, legacy.indexOf('\n  }', start) + 4)
}
function adapter() {
  const react = { useState: v => [typeof v === 'function' ? v() : v, () => {}], useEffect: () => {}, useMemo: fn => fn(), useRef: current => ({ current }), useCallback: fn => fn }
  const context = vm.createContext({ ...界面模式桩, 译: (text, values = {}) => text.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? ''), h: (type, props, ...children) => ({ type, props, children }), react,
    require: () => ({ createSnapshotStore: value => ({ getSnapshot: () => value }) }) })
  vm.runInContext([take('verbOf'), take('参数里的文件'), source,
    'this.adapter = { index: 过程索引, register: 注册对话呈现, 文件行: 过程文件行 };'].join('\n'), context)
  return { ...context.adapter, register(ctx) {
    // 交接现在声明导航服务；这些测试只验证原槽的装饰与还原，服务本身由交接测试覆盖。
    return context.adapter.register({ ...ctx, inject: (_deps, callback) => callback(ctx) })
  } }
}
const plain = value => JSON.parse(JSON.stringify(value))

test('生成的消息槽把呈现设置传给 DSH 0.3 的助手正文', () => {
  const client = readFileSync(new URL('./client.js', import.meta.url), 'utf8')
  const start = client.indexOf('const ChatNodeSeat =')
  assert.ok(start >= 0)
  const seat = client.slice(start, client.indexOf('//#endregion', start))
  const context = vm.createContext({
    react: { memo: fn => fn, useState: init => [init()], useMemo: fn => fn(), useCallback: fn => fn, useEffect() {} },
    react_jsx_runtime: { jsx: (type, props) => ({ type, props }) },
    _deepseek_ai_dsh_client_store: { createSnapshotStore: () => ({}) },
    _deepseek_ai_dsh_client_ui_primitives: { JsonBlock() {} },
    ChatView_module_css_default: { flowItem: 'flow' },
    turnOf$1: () => 1, turnDataOf: () => null, turnProcessAlwaysOpen: () => false,
  })
  vm.runInContext(seat + '\nthis.ChatNodeSeat = ChatNodeSeat', context)
  const usePresentation = select => select({ foldCompletedTurns: false, foldedReplies: 'all' })
  const row = context.ChatNodeSeat({
    nodeKey: 'step', groupPart: 'response', usePresentation, useChatNodeBottom: () => true, useChatNodeProcess: () => undefined,
    useChatNode: () => ({ key: 'step', kind: 'assistant-step', data: { blocks: [{ kind: 'text', text: '一条已完成的回复' }] } }),
    useStore: select => select({}), useGroupAction: () => ({}), t: key => key,
    renderSlot: (_name, owner, { hookContext }) => ({
      text: owner.node.data.blocks[0].text, foldedReplies: hookContext.usePresentation(policy => policy.foldedReplies),
    }),
  })
  assert.deepEqual(row.props.children, { text: '一条已完成的回复', foldedReplies: 'all' })
})

function tool(id, name, args, extra = {}) {
  return { callId: id, kind: 'tool-result', name: 'call_tool', call: { argsRaw: JSON.stringify({ name, arguments: args }) }, ...extra }
}
function indexOf(rows) {
  const nodes = new Map(rows.map((root, i) => [String(i), { kind: 'tool-call', data: { root } }]))
  return plain(adapter().index({ nodes }, [...nodes.keys()].map(key => ({ key }))))
}

test('原生 call_tool 只按内层工具计数，失败与未落盘文件不冒充交付', () => {
  const result = indexOf([
    tool('written', 'file_write', { path: '作品/游戏.html' }),
    tool('failed', 'file_edit', { path: '失败.html' }, { isError: true }),
    { callId: 'running', name: 'file_write', phase: 'start', argsRaw: '{"path":"尚未写入.html"}' },
    tool('finish', 'finish', { handoff: '交回标题\n完整原文', result: 'achieved' }),
  ])
  assert.deepEqual(result.counts, { write: 2, edit: 1, call: 1 })
  assert.equal(result.failed, 1)
  assert.deepEqual(result.files, [['作品/游戏.html', 'write']])
  assert.deepEqual(result.handoffs, [{ id: 'finish', title: '交回标题', text: '交回标题\n完整原文' }])
})

// 11-11 流 135、143、147：交一段的说明（next 的 summary）照交回的样子画一张，标"这一段"、默认展开；没写 summary 的 next 不画。
test('next 的 summary 画成"这一段"那张卡', () => {
  const result = indexOf([tool('n1', 'next', { summary: '我是这件事的制作人\n先做一小块给你看', to: 'execute' }), tool('n2', 'next', { to: 'execute' })])
  assert.deepEqual(result.handoffs, [{ id: 'n1', title: '我是这件事的制作人', text: '我是这件事的制作人\n先做一小块给你看', stage: true }])
})

test('文件列表、子调用去重及原记录保持原样', () => {
  const nested = tool('nested', 'file_write', { path: '["甲.html","乙.js"]' })
  const root = tool('root', 'exec', {}, { subCalls: [nested, nested] })
  const before = JSON.stringify(root)
  const result = indexOf([root, nested])
  assert.deepEqual(result.files, [['甲.html', 'write'], ['乙.js', 'write']])
  assert.deepEqual(result.counts, { run: 1, write: 1 })
  assert.equal(JSON.stringify(root), before)
})

// 10-23 黑暗之魂 boss 战 1 号：finish 带 ask_user 停下等用户，正文没写问题，对话里只看见一个「交回」。
// 11-07 起问题就是正文、ask_user 只写 true：组外不另摆问题（橙色标记画在正文上），也不画成交回；false 照常是交回。
test('finish、next 的 ask_user 为 true：不另摆问题、不画成交回；为 false 照常是交回', () => {
  const result = indexOf([
    { callId: 'ask', kind: 'tool-result', name: 'finish', call: { argsRaw: JSON.stringify({ handoff: '第一轮交付', ask_user: true }) } },
    tool('next-ask', 'next', { handoff: '阶段报告', ask_user: true }),
    tool('done', 'finish', { handoff: '交回标题', ask_user: false }),
  ])
  assert.deepEqual(result.asks, [])
  assert.deepEqual(result.handoffs, [{ id: 'done', title: '交回标题', text: '交回标题' }])
})

test('正文在问：同一步调了 next／finish、ask_user 为 true（经 call_tool 也算）才在正文上画橙色标记', () => {
  const context = vm.createContext({ h: (type, props) => ({ type, props }), require: () => ({}) })
  vm.runInContext([take('verbOf'), take('参数里的文件'), source, 'this.在问 = 正文在问;'].join('\n'), context)
  const step = (...blocks) => ({ data: { blocks: [{ kind: 'text', text: '我猜是冷光写实那种，对吗？' }, ...blocks] } })
  const call = (name, args) => ({ kind: 'tool-call', callId: name, name, argsRaw: JSON.stringify(args) })
  assert.equal(context.在问(step(call('next', { handoff: '问', ask_user: true }))), true)
  assert.equal(context.在问(step(call('call_tool', { name: 'finish', arguments: { ask_user: true } }))), true)
  assert.equal(context.在问(step(call('next', { handoff: '交', ask_user: false }))), false)
  assert.equal(context.在问(step(call('read', { ask_user: true }))), false)
  assert.equal(context.在问(step()), false)
})

// 11-06 星际塔防：0 号交图景又带了问题，用户只看到问题、看不到被问的那一页。关键审核停下时回执跟着卡，对话照卡摆。
test('关键审核停下：等你回答摆的是回执里那张卡', () => {
  const 卡 = '【方案审核】0 Blueprint 推了几处……\n\n它照你的话画的理想图景：\n# 星环防线\n\n还想问你：合你要的吗？'
  const result = indexOf([tool('card', 'next', { picture: '# 星环防线', ask_user: true },
    { content: [{ type: 'text', text: `这一步先停下。（这一问记作 Q1。）\n\n摆给用户的是这一张：\n${卡}` }] })])
  assert.deepEqual(result.asks, [{ id: 'card', text: 卡 }])
  assert.deepEqual(result.workRecords, ['Q1'])
})

// 11-07：0 号派出以后，divide 回执里那一行「已交给……」画成分割线；没有这一行的（dock 往下开台）不画。
test('0 号派出：divide 回执里的「已交给……」画成分割线，别的 divide 不画', () => {
  const 行 = '已交给 1 号 游戏制作人。接下来可以说新的事；要聊这件，在图上点它，直接跟它说。'
  const result = indexOf([tool('d0', 'divide', { blocks: [{ key: '塔防', name: '游戏制作人' }] }, { content: [{ type: 'text', text: `定稿已写入本节点文档的结构。\n派出：1\n${行}` }] }),
    tool('d1', 'divide', { blocks: [] }, { content: [{ type: 'text', text: '定稿已写入本节点文档的结构。\n派出：2' }] })])
  assert.deepEqual(result.dispatched, [{ id: 'd0', text: 行 }])
})

test('失败的 finish 不显示交回，损坏参数仍可显示计数', () => {
  const result = indexOf([tool('bad', 'finish', { handoff: '没有送达' }, { isError: true }),
    tool('deleted', 'file_delete', { path: '已删除.html' }),
    { kind: 'tool-result', callId: 'null', name: 'call_tool', call: { argsRaw: 'null' } },
    { kind: 'tool-result', callId: 'broken', name: 'file_write', call: { argsRaw: '{' } }])
  assert.deepEqual(result.handoffs, [])
  assert.deepEqual(result.files, [])
  assert.equal(result.failed, 1)
})

test('节点上下文按问答、审核及已交付事项编号定位，未接受的交付不做锚点', () => {
  const receipt = text => [{ type: 'text', text }]
  const result = indexOf([
    tool('question', 'next', { ask_user: true, items_done: [{ id: 'L2' }] }, { content: receipt('这一步先停下。（这一问记作 Q12。）') }),
    tool('review', 'next', {}, { content: receipt('记进了等他回来看的单子（V4），照你推的往下做。') }),
    tool('deliver', 'finish', { items_done: [{ id: 'L7' }] }, { content: receipt('交回了。') }),
    tool('changed', 'next', { wrong_stage: true, items_done: [{ id: 'L9' }] }),
    tool('error', 'finish', { items_done: [{ id: 'L8' }] }, { isError: true }),
  ])
  assert.deepEqual(result.workRecords, ['Q12', 'V4', 'L7'])
})

test('原入口晚加载、替换与卸载时装饰可恢复，原 inject/store/子槽不动', () => {
  const entries = new Map(), listeners = new Map(), disposers = []
  const ctx = {
    effect(effect) { disposers.push(effect()) },
    slots: {
      entries: name => entries.get(name) || [],
      subscribe(name, fn) { const list = listeners.get(name) || []; list.push(fn); listeners.set(name, list); return () => {} },
      inject() {},
    },
  }
  adapter().register(ctx)
  const native = { component: () => null, options: { priority: 0 }, children: { nativeNode: {} }, inject: () => ({}), store: {} }
  const original = native.component, inject = native.inject, children = native.children, store = native.store
  entries.set('conversation.chat.flow', [native])
  for (const sync of listeners.get('conversation.chat.flow')) sync()
  assert.notEqual(native.component, original)
  assert.equal(native.inject, inject)
  assert.equal(native.children, children)
  assert.equal(native.store, store)
  entries.set('conversation.chat.flow', [])
  for (const sync of listeners.get('conversation.chat.flow')) sync()
  assert.equal(native.component, original)
  for (const dispose of disposers.reverse()) dispose?.()
})

test('真实空会话不挂载 Hero，无会话时不产生新会话界面，原生对话与子槽参数保留', () => {
  const listeners = new Map(), disposers = [], calls = []
  const native = { component: () => null, options: {}, children: {}, inject: {} }
  const original = native.component
  adapter().register({ effect: effect => { disposers.push(effect()) }, slots: {
    entries: name => name === 'main.conversation' ? [native] : [],
    subscribe: (name, callback) => { listeners.set(name, callback); return () => listeners.delete(name) }, inject() {},
  } })
  const content = { hero: true, phase: 'hero', variant: 'main' }, slots = { views: { native: true } }
  const renderer = (...args) => { calls.push(args); return 'native content' }
  assert.equal(native.component({ renderFactorySlot: renderer }), null)
  assert.equal(calls.length, 0)
  const rendered = native.component({ sessionId: 'real-empty-avatar', renderFactorySlot: renderer, retained: 'original' })
  assert.equal(rendered.type, original); assert.equal(rendered.props.retained, 'original')
  assert.equal(rendered.props.renderFactorySlot('conversation.content', content, slots), 'native content')
  assert.deepEqual(plain(calls[0][1]), { hero: false, phase: 'active', variant: 'main' })
  assert.equal(calls[0][2], slots); assert.equal(content.hero, true)
  rendered.props.renderFactorySlot('conversation.content', { hero: false, phase: 'settling' }, slots)
  assert.equal(calls[1][1].phase, 'settling')
  rendered.props.renderFactorySlot('unrelated.factory', content, slots)
  assert.equal(calls[2][1], content)
  for (const dispose of disposers.reverse()) dispose?.()
  assert.equal(native.component, original); assert.equal(listeners.size, 0)
})

test('Blueprint 输入框的模型入口固定为图标，沿用原生选择器及其参数', () => {
  const 原生模型 = () => null
  const entry = { component: 原生模型, options: {} }
  const disposers = []
  adapter().register({ effect: effect => { disposers.push(effect()) }, slots: {
    entries: name => name === 'conversation.input.model' ? [entry] : [],
    subscribe: () => () => {}, inject() {},
  } })
  for (const locked of [true, false]) {
    const props = { locked }
    const model = entry.component(props)
    assert.deepEqual(plain(model.props.style), {
      display: 'contents', '--dsh-composer-model-text-display': 'none', '--dsh-composer-model-icon-display': 'block',
    })
    assert.equal(model.children[0].type, 原生模型)
    assert.equal(model.children[0].props, props)
  }
  for (const dispose of disposers.reverse()) dispose?.()
  assert.equal(entry.component, 原生模型)
})

test('用量圆环在统计就绪前占位，就绪后显示真实百分比和详情入口', () => {
  const client = readFileSync(new URL('./client.js', import.meta.url), 'utf8')
  const start = client.indexOf('const NativeContextMeter =')
  const end = 'return ContextMeter; })();'
  const element = (type, props) => ({ type, props })
  let open = false
  const context = vm.createContext({
    译: text => text, 锚定位置: () => ({}),
    react: { useState: () => [open, value => { open = value }], useRef: () => ({ current: null }), useEffect() {} },
    react_jsx_runtime: { jsx: element, jsxs: element },
    _deepseek_ai_dsh_client_ui_primitives: { useDismissOnOutsidePointer() {}, Tooltip: 'tooltip' },
  })
  vm.runInContext(client.slice(start, client.indexOf(end, start) + end.length) + '\nthis.Meter = NativeContextMeter', context)
  const render = pressure => context.Meter({
    useProjection: key => key === 'contextPressure' ? pressure : undefined,
    t: (_key, { percent }) => `上下文已用 ${percent}`,
  })
  const button = tree => tree.props.children[0].props.children
  for (const pressure of [undefined, { pressureTokens: 1214 }]) {
    const placeholder = button(render(pressure))
    assert.equal(placeholder.props.disabled, true)
    assert.equal(placeholder.props['aria-label'], '暂无上下文用量')
    assert.equal(placeholder.props.children[0].props.children[1].props.visibility, 'hidden')
    assert.equal(placeholder.props.children[1].props.children, '—')
  }
  const ready = button(render({ pressureTokens: 2000, contextWindow: 100000 }))
  assert.equal(ready.props.disabled, false)
  assert.equal(ready.props['aria-haspopup'], 'dialog')
  assert.equal(ready.props.children[1].props.children, '2%')
  ready.props.onClick()
  assert.equal(open, true)
  assert.equal(button(render(undefined)).props.disabled, true, '投影暂时消失时保留占位并收起详情入口')
})

test('写过又删掉的文件：状态写已删除、点了只说一句不打开；还在的照旧打开', () => {
  const 文件行 = adapter().文件行, 开过 = [], 错 = []
  const 字 = node => typeof node === 'string' ? node : (node?.children || []).map(字).join('')
  const 删 = 文件行({ path: '.blueprint/节点/N3-城市地图.md', verb: 'write', 删了: true, openFile: path => 开过.push(path), setError: text => 错.push(text) })
  assert.match(删.props.className, /is-gone/)
  assert.equal(删.props['aria-disabled'], 'true')
  assert.match(字(删), /N3-城市地图\.md已删除/)
  删.props.onClick()
  assert.deepEqual(开过, [])
  assert.deepEqual(错, ['这个文件已经删掉了'])
  const 在 = 文件行({ path: 'a/b.md', verb: 'edit', 删了: false, openFile: path => 开过.push(path), setError: text => 错.push(text) })
  assert.doesNotMatch(在.props.className, /is-gone/)
  assert.match(字(在), /b\.md已修改/)
  在.props.onClick()
  return Promise.resolve().then(() => Promise.resolve()).then(() => assert.deepEqual(开过, ['a/b.md']))
})
