import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const source = readFileSync(new URL('./节点信息.js', import.meta.url), 'utf8')
const treeFind = (node, match) => {
    if (!node || typeof node !== 'object') return null
    if (match(node)) return node
    for (const child of [...(node.children || []).flat(Infinity), ...Object.values(node.props || {}).filter(value => value?.type)]) {
        const found = treeFind(child, match)
        if (found) return found
    }
    return null
}
const plain = value => JSON.parse(JSON.stringify(value))
const yieldTurn = () => new Promise(resolve => setImmediate(resolve))
function harness() {
    const requests = [], replies = [], events = [], states = new Map()
    let active = '', cursor = 0
    const context = vm.createContext({
        h: (type, props, ...children) => ({ type, props: props || {}, children }),
        react: { Fragment: 'fragment', useRef: v => ({ current: v }), useEffect() {},
            useState(initial) {
                const row = states.get(active) || []; states.set(active, row)
                const index = cursor++; if (!(index in row)) row[index] = typeof initial === 'function' ? initial() : initial
                return [row[index], value => { row[index] = typeof value === 'function' ? value(row[index]) : value }]
            }, useSyncExternalStore: (_subscribe, get) => get() },
        译: (value, values) => value.replace(/\{([^}]+)\}/g, (placeholder, key) => values?.[key] ?? placeholder),
        setTimeout, clearTimeout, window: { dispatchEvent: event => events.push(event.detail) },
        CustomEvent: function (name, { detail }) { this.type = name; this.detail = detail },
        fetch: (url, options) => new Promise(resolve => { requests.push({ url, body: JSON.parse(options.body) }); replies.push(resolve) }),
    })
    vm.runInContext(source + '\nthis.Info = BlueprintNodeInformation; this.Summary = BlueprintNodeSummary; this.Model = BlueprintNodeModelFields; this.Cover = 节点信息覆盖;', context)
    const render = (info, view = 'info', options = {}) => {
        active = view; cursor = 0
        return context.Info({ info, doc: { root: '/project', id: info.id, session: 'session-' + info.id }, ...options })
    }
    const response = (ok = true) => ({ ok, json: async () => ok ? { ok: true, value: {} } : { ok: false, message: '写入失败' } })
    return { context, render, requests, events, replies, response, shared: context.__blueprintShared }
}
const makeInfo = (id, state, extra = {}) => ({ id, state, name: '节点', 文件: '已有岗位', Agent: 'dsh', Agent名: 'DeepSeek Harness', 模型: null, ...extra })
const field = (panel, type) => treeFind(panel, child => child.type === type)

function 读资料环境() {
    const ui = harness(), reads = []
    Object.assign(ui.context, {
        document: Object.assign(new EventTarget(), { hidden: false }), AbortController,
        readStudio: (api, args, signal) => new Promise(resolve => reads.push({ api, args, signal, done: value => resolve({ value }) })),
    })
    vm.runInContext(`
        this.cache = 节点资料缓存;
        this.key = doc => 节点资料键(doc.root, doc.id, doc);
        this.subscribe = (doc, fn) => 关注节点资料(doc.root, doc.id, key(doc), fn);
        this.view = doc => useBlueprintNodeInformation(doc, true);
        this.bytes = () => 节点资料字节;
    `, ui.context)
    return { ...ui, reads, doc: { root: '/project', id: 'N2', 当前版: 1 } }
}

test('批量预热不创建会话，切项目、切版本和主动失效都不会复用过期资料', async () => {
    const { context, shared, reads, doc } = 读资料环境()
    const nodes = [{ 号: 'N2', 当前版: 1 }, { 号: 'N3', 灰: true }, { 号: 'N4', 队员: true }]
    shared.warmNodeInformation(doc.root, nodes, { immediate: true })
    assert.equal(reads.length, 1)
    assert.equal(reads[0].api, 'node-information')
    assert.deepEqual(JSON.parse(reads[0].args.ids), ['N2'])
    reads[0].done([makeInfo('N2', '交了', { 文件: '刚预热的原文' })])
    await yieldTurn()
    assert.equal(context.view(doc).result.文件, '刚预热的原文')
    assert.equal(context.view({ ...doc, 当前版: 2 }).result, undefined)
    assert.equal(context.view({ ...doc, root: '/other' }).result, undefined)
    shared.warmNodeInformation(doc.root, nodes, { immediate: true })
    assert.equal(reads.length, 1)
    shared.invalidateNodeInformation(doc.root, doc.id)
    assert.equal(context.view(doc).result, undefined)
    shared.warmNodeInformation(doc.root, nodes, { immediate: true })
    shared.invalidateNodeInformation(doc.root)
    reads[1].done([makeInfo('N2', '停了')])
    await yieldTurn()
    assert.equal(context.cache.size, 0)
    assert.equal(context.bytes(), 0)
})

test('对话和信息页共用在途读取，旧确认不能直接标记看过，迟到的预热不能覆盖前台原文', async t => {
    const { context, shared, reads, doc } = 读资料环境()
    shared.warmNodeInformation(doc.root, [doc], { immediate: true })
    const chat = [], editor = []
    const leaveChat = context.subscribe(doc, data => chat.push(data))
    const leaveEditor = context.subscribe(doc, data => editor.push(data))
    assert.equal(reads.length, 2)
    assert.equal(reads[1].args.id, doc.id)
    leaveChat()
    assert.equal(reads[1].signal.aborted, false)
    reads[1].done(makeInfo(doc.id, '等你', { 文件: '新原文', 等你什么: '确认' }))
    reads[0].done([makeInfo(doc.id, '交了', { 文件: '旧原文' })])
    await yieldTurn()
    leaveEditor()
    assert.equal(editor.at(-1).result.文件, '新原文')
    assert.equal(editor.at(-1).verified, true)
    const reOpen = context.subscribe(doc, data => chat.push(data))
    t.after(reOpen)
    assert.equal(chat.at(-1).result.文件, '新原文')
    assert.equal(chat.at(-1).verified, false)
    shared.invalidateNodeInformation(doc.root, doc.id)
    assert.equal(reads[2].signal.aborted, true)
    reads[3].done(makeInfo(doc.id, '交了', { 文件: '外部更改' }))
    reads[2].done(makeInfo(doc.id, '等你', { 等你什么: '确认' }))
    await yieldTurn()
    assert.equal(chat.at(-1).result.文件, '外部更改')
    assert.equal(chat.at(-1).result.等你什么, undefined)
})

test('刷新不清除正在编辑的节点原文，已保存的内容在离开后仍可热读', async () => {
    const { context, shared, reads, doc, render, response, replies } = 读资料环境()
    const data = []
    const leave = context.subscribe(doc, x => data.push(x))
    reads[0].done(makeInfo(doc.id, '在做', { 文件: '原文', 描述: '原文' }))
    await yieldTurn()
    const 编辑 = () => field(render(data.at(-1).result, 'file', { doc, part: 'file' }), 'textarea')
    编辑().props.onChange({ target: { value: '自己的草稿' } })
    shared.invalidateNodeInformation(doc.root, doc.id)
    reads[1].done(makeInfo(doc.id, '停了', { 文件: '外部原文', 描述: '外部原文' }))
    await yieldTurn()
    assert.equal(编辑().props.value, '自己的草稿')
    leave()
    const 保存 = shared.flushNodeInformation(doc.root, doc.id)
    replies[0](response())
    await 保存
    assert.equal(context.view(doc).result.文件, '自己的草稿')
    assert.equal(context.view(doc).result.描述, '自己的草稿')
})

test('节点缓存限制总条数和原文占用，失败或取消预热后可以重新读取', async () => {
    const { context, shared, reads, doc } = 读资料环境()
    const stop = shared.warmNodeInformation(doc.root, [doc], { immediate: true })
    stop()
    assert.equal(reads[0].signal.aborted, true)
    reads[0].done([makeInfo(doc.id, '停了')])
    await yieldTurn()
    assert.equal(context.cache.get(context.key(doc))?.info, null)
    for (let i = 0; i < 26; i++) {
        const nodes = Array.from({ length: 8 }, (_, j) => ({ id: 'N' + (i * 8 + j), 当前版: 1 }))
        shared.warmNodeInformation(doc.root, nodes, { immediate: true })
        reads.at(-1).done(nodes.map(n => makeInfo(n.id, '交了')))
        await yieldTurn()
    }
    assert.equal(context.cache.size, 192)
    const big = Array.from({ length: 8 }, (_, j) => ({ id: 'N' + (300 + j) }))
    shared.warmNodeInformation(doc.root, big, { immediate: true })
    reads.at(-1).done(big.map(n => makeInfo(n.id, '交了', { 文件: '长'.repeat(850_000) })))
    await yieldTurn()
    assert.ok(context.bytes() > 0 && context.bytes() <= 12 * 1024 * 1024)
    assert.ok(context.cache.size < 192)
})

test('对话摘要优先展示节点简介，保留从交代原文生成的简介全文', () => {
    const { context } = harness()
    const 文件 = '# N14 壁画与符文故事（Codex）\n\n这个世界没有文字，故事用壁画讲述。\n画出每个房间的叙事线索。'
    const info = makeInfo('N14', '没开始', { name: '壁画与符文故事', 文件, 描述: '绘制壁画和符文' })
    const 简介 = context.Summary({ info })
    assert.equal(field(简介, 'p').children[0], info.描述)
    assert.equal(treeFind(简介, node => node.children.includes('关键信息')), null)

    const 交代 = { ...info, 描述: '这个世界没有文字' }
    const 原文 = context.Summary({ info: 交代 })
    assert.equal(field(原文, 'p').children[0], '这个世界没有文字，故事用壁画讲述。\n画出每个房间的叙事线索。')
    assert.equal(交代.文件, 文件)
})

test('对话摘要保留上游与修改入口，空节点无需摘要', () => {
    const { context } = harness()
    let edits = 0
    const info = makeInfo('N14', '没开始', { 描述: '', 文件: '' })
    const onEdit = () => edits++
    assert.equal(context.Summary({ info, onEdit }), null)

    const summary = context.Summary({ info: { ...info, parent: { id: 'N1', name: '世界设定' } }, onEdit })
    const upstream = treeFind(summary, node => node.props.className === 'bni-intro-from')
    assert.equal(upstream.children[0], '接着 N1「世界设定」 的活')
    const edit = field(summary, 'button')
    assert.equal(edit.children[0], '修改')
    edit.props.onClick()
    assert.equal(edits, 1)
})

test('对话摘要各状态都只读，修改交给信息页，队员保持只读', () => {
    const ui = harness()
    for (const state of ['没开始', '在做', '交了']) {
        const info = makeInfo('N1', state)
        let edit = 0
        const summary = ui.context.Summary({ info, onEdit: () => edit++ })
        assert.equal(field(summary, 'form'), null)
        assert.equal(field(summary, 'textarea'), null)
        assert.equal(field(summary, 'input'), null)
        assert.equal(field(summary, 'p').children[0], '已有岗位')
        field(summary, 'button').props.onClick()
        assert.equal(edit, 1)
        assert.equal(field(ui.render(info), 'textarea').props['data-bni-file'], '')
    }
    const teammate = ui.render(makeInfo('N3.1','在做',{ 队员: true }), 'teammate')
    assert.equal(teammate.props['data-kind'], 'teammate'); assert.equal(field(teammate, 'textarea'), null)
    assert.equal(ui.requests.length,0)
})

test('摘要只显示已保存的信息，返回前等待最新编辑且写入严格串行', async () => {
    const ui = harness(), info = makeInfo('N8','没开始')
    const summary = () => field(ui.context.Summary({ info: ui.events.reduce((saved, event) => ui.context.Cover(saved, event.patch), info) }), 'p').children[0]
    const initial = ui.render(info)
    field(initial, 'textarea').props.onChange({ target: { value: '第一次编辑' } })
    assert.equal(field(ui.render(info), 'textarea').props.value, '第一次编辑')
    assert.equal(summary(), '已有岗位')
    field(initial, 'textarea').props.onBlur()
    assert.deepEqual(ui.requests[0], { url: '/studio/api/platform', body: { 项目: '/project', 动作: '改节点', 编号: 'N8', 关键信息: '第一次编辑' } })
    const second = ui.render(info)
    field(second, 'textarea').props.onChange({ target: { value: '最新编辑' } })
    const flush = ui.shared.flushNodeInformation('/project','N8')
    assert.equal(ui.requests.length,1)
    assert.equal(ui.shared.nodeInformationPending('/project','N8'), true)
    ui.replies[0](ui.response()); await yieldTurn()
    assert.equal(ui.requests.length,2)
    assert.equal(ui.requests[1].body.关键信息,'最新编辑')
    assert.equal(field(ui.render(info),'textarea').props.value, '最新编辑')
    ui.replies[1](ui.response()); await flush
    assert.equal(ui.shared.nodeInformationPending('/project','N8'), false)
    assert.equal(summary(), '最新编辑')
    assert.deepEqual(ui.events.map(event => event.patch.关键信息), ['第一次编辑','最新编辑'])
})

test('外部模型立即保存；失败保留草稿并阻止启动，随后可重试', async () => {
    const ui = harness(), info = makeInfo('N9', '没开始', { Agent: 'claude-code', AgentKey: 'claudeCode', 外部模型: null })
    const model = treeFind(ui.render(info), child => child.type === ui.context.Model)
    model.props.onChange({ model: 'sonnet', effort: 'high' })
    const first = ui.shared.flushNodeInformation('/project','N9')
    assert.deepEqual(ui.requests[0].body.外部模型, { model: 'sonnet', effort: 'high' })
    ui.replies[0](ui.response(false)); await assert.rejects(first,/写入失败/)
    const after = ui.render(info)
    assert.equal(treeFind(after, n => n.props.role === 'alert').children[0], '写入失败')
    assert.equal(ui.shared.nodeInformationPending('/project','N9'), true)
    const second = ui.shared.flushNodeInformation('/project','N9')
    ui.replies[1](ui.response()); await second
    assert.deepEqual(plain(ui.shared.nodeInformationExternalModel('/project','N9')), { model: 'sonnet', effort: 'high' })
    assert.equal(ui.shared.nodeInformationPending('/project','N9'), false)
})

test('节点 Prompt 和节点设置分别呈现，共用原来的保存队列', async () => {
    const ui = harness(), info = makeInfo('N7', '没开始')
    const core = () => ui.render(info, 'core', { part: 'core' })
    const file = () => ui.render(info, 'file', { part: 'file' })
    assert.equal(field(file(), 'textarea').props.value, '已有岗位')
    assert.equal(field(core(), 'textarea'), null)
    assert.equal(field(core(), 'input'), null)
    assert.ok(treeFind(core(), node => node.type === ui.context.Model))
    assert.equal(field(file(), 'input'), null)
    assert.equal(treeFind(file(), node => node.type === ui.context.Model), null)
    field(file(), 'textarea').props.onChange({ target: { value: '先检查简报' } })
    assert.equal(field(file(), 'textarea').props.value, '先检查简报')
    assert.equal(field(ui.render(info, 'core', { part: 'core', editingName: true }), 'input').props.value, '节点')
    const 保存 = ui.shared.flushNodeInformation('/project', 'N7')
    assert.equal(ui.requests[0].body.关键信息, '先检查简报')
    ui.replies[0](ui.response())
    await 保存
    assert.equal(field(file(), 'textarea').props.value, '先检查简报')
})
