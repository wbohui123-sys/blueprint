// 外部节点的对话页：认是哪家、对话里点到的项目文件、用时小字。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { 生成表单 } from './表单生成.mjs'
import { 时长文 } from './外部run页数据.js'
import { 外部Agent们 } from '../defaults/src/外部agent/目录.js'
const 界面语言 = readFileSync(new URL('../../../viewer/界面语言.js', import.meta.url), 'utf8').replace(/^export /gm, '');

function 页() {
  const context = vm.createContext({ h: (type, props, ...children) => ({ type, props, children }), react: {} })
  vm.runInContext(界面语言 + '\n' + readFileSync(new URL('./外部run页.js', import.meta.url), 'utf8') + '\nthis.外部家Of = 外部家Of; this.Codex条文件 = Codex条文件; this.Codex改过的 = Codex改过的; this.Codex拆指令 = Codex拆指令; this.Codex内嵌行 = Codex内嵌行; this.Codex打开 = Codex打开; this.Codex开卡 = Codex开卡;', context)
  return context
}

test('认是哪家：Claude Code 节点照 claude 画、名字写 Claude Code；其余照 Codex', () => {
  const { 外部家Of } = 页()
  assert.deepEqual({ ...外部家Of({ 类型: 'claude-code' }) }, { 谁: 'claude', 名: 'Claude Code', 角标: 'CLAUDE CODE' })
  assert.equal(外部家Of({ 外部: { 执行者: 'Claude Code' } }).谁, 'claude')
  assert.equal(外部家Of({ 类型: 'codex' }).名, 'Codex')
})

test('对话里点到的项目文件：改的（删掉的不算）、出的图、当前 Agent 话里链出来和反引号点名的；项目外的不算', () => {
  const { Codex条文件 } = 页(), 根 = '/p/项目'
  assert.deepEqual([...Codex条文件({ 类: '改文件', 文件们: [{ 路径: '/p/项目/a.md', 改法: 'update' }, { 路径: '/p/项目/b.md', 改法: 'delete' }] }, 根, 'claude')], ['a.md'])
  assert.deepEqual([...Codex条文件({ 类: '图', 文件: '/p/项目/图/c.png' }, 根, 'claude')], ['图/c.png'])
  assert.deepEqual([...Codex条文件({ 类: '话', 谁: 'claude', 文: '写好了 [清单](./清单.md)，图在 `/p/项目/d.png`，参考 `/etc/hosts`' }, 根, 'claude')], ['清单.md', 'd.png'])
  assert.deepEqual([...Codex条文件({ 类: '话', 谁: '你', 文: '看看 `e.md`' }, 根, 'claude')], [])
})

test('用时', () => {
  assert.equal(时长文(4_000_000), '1 小时 7 分')
  assert.equal(时长文(192_000), '3 分 12 秒')
  assert.equal(时长文(null), '')
})

test('要查还在不在的：改过、新建过的和出的图（项目里的），删掉那条和项目外的不查', () => {
  const { Codex改过的 } = 页(), 根 = '/p/项目'
  assert.deepEqual([...Codex改过的([
    { 类: '改文件', 文件们: [{ 路径: '/p/项目/a.md', 改法: 'add' }, { 路径: '/p/项目/b.md', 改法: 'delete' }, { 路径: '/p/项目/a.md', 改法: 'update' }] },
    { 类: '图', 文件: '/p/项目/素材/AI生成/c.png' }, { 类: '图', 文件: '/Users/x/.codex/d.png' }, { 类: '话', 谁: 'codex', 文: '`e.md`' },
  ], 根)], ['a.md', '素材/AI生成/c.png'])
})

const 字 = node => node == null ? '' : typeof node === 'string' ? node : (node.children || []).map(字).join('')

test('每种外部 Agent 点名的现有草稿都在对应回复下显示文件卡', async t => {
  const 草稿 = '文章/2027年，AI不会裁掉你，它只是不再招你.md'
  const 文件 = { path: 草稿, available: true, kind: 'document' }
  const 回复 = `初稿已经写好了，放在项目里：\n\n\`${草稿}\``
  for (const { key, 类型, 名, 短名, 驱动 } of 外部Agent们) await t.test(名, () => {
    const ctx = 页()
    const 谁 = 类型 === 'claude-code' ? 'claude' : key
    const 条们 = [{ 类: '话', 谁, 文: 回复 }, { 类: '话', 谁: '你', 文: `我先看 \`${草稿}\`` }]
    let 首个状态 = true
    ctx.react = {
      useState(v) {
        if (首个状态) { 首个状态 = false; return [条们, () => {}] }
        return [typeof v === 'function' ? new Map([[草稿, 文件]]) : v, () => {}]
      },
      useRef: v => ({ current: v }), useEffect() {}, useLayoutEffect() {}, useMemo: f => f(),
    }
    Object.assign(ctx, { use界面语言() {}, 文件查询: () => null, use已删文件: () => new Set(), BlueprintNodeText: 'NodeText' })
    vm.runInContext('this.Chat = BlueprintCodexChat; this.FileCard = BlueprintCodexFileCard;', ctx)
    const 外部 = { 执行者: 名, 短名, ...(驱动 === 'ACP' ? { ACP: key } : {}) }
    const 页面 = ctx.Chat({ node: { root: '/p', id: 'N0', 类型, 外部 } })
    const 行们 = 页面.children[1].children[0].children.flat(Infinity).filter(Boolean)
    const 卡们 = 行们.filter(行 => 行.props?.className === 'bp-chat-materials bpm-artifacts')
    assert.equal(卡们.length, 1)
    const 卡位 = 行们.indexOf(卡们[0])
    assert.equal(行们[卡位 - 1].children[0].props.source, 回复)
    assert.equal(卡们[0].children[0][0].type, ctx.FileCard)
    assert.equal(卡们[0].children[0][0].props.item, 文件)
  })
})

test('Windows 对话卡片、存在检查和点击打开使用同一个项目相对路径', () => {
  const { Codex条文件, Codex改过的, Codex打开 } = 页(), 根 = 'D:\\工作 空间\\蓝图\\'
  const 稿 = '文章/初稿.md', 写入 = { 类: '改文件', 文件们: [{ 路径: 根 + '文章\\初稿.md' }] }
  const 回复 = 文 => [...Codex条文件({ 类: '话', 谁: 'pi', 文 }, 根, 'pi')]
  assert.deepEqual(回复('[文章](<d:/工作 空间/蓝图/文章/初稿.md:12:3>)'), [稿])
  assert.deepEqual(回复('[文章](D:/工作%20空间/蓝图/文章/初稿.md#L9)'), [稿])
  assert.deepEqual(回复('[文章](.\\文章\\初稿.md)'), [稿])
  assert.deepEqual([...Codex改过的([写入], 根)], [稿])
  const 共享 = '\\\\资料库\\共享 目录\\蓝图'
  assert.deepEqual([...Codex条文件({ 类: '图', 文件: 共享 + '\\预览\\封面.png' }, 共享, 'pi')], ['预览/封面.png'])
  const 开过 = [], 开 = (路, options) => 开过.push([路, options?.line])
  Codex打开(根, 根 + '文章\\初稿.md:12:3', 开)
  for (const 路 of ['C:/工作 空间/蓝图/初稿.md', 'D:/工作 空间/蓝图旧/初稿.md', '..\\初稿.md', 'https://站点/初稿.md', 共享 + '\\初稿.md']) {
    assert.deepEqual(回复('[文章](<' + 路 + '>)'), [])
    Codex打开(根, 路, 开)
  }
  assert.deepEqual(开过, [[稿, 12]])
})

test('实际节点 Markdown 把 Windows 链接和反引号文件交给项目入口，保留跳转行号', async () => {
  const 根 = 'D:\\工作 空间\\蓝图', 稿 = 根 + '\\文章\\初稿.md'
  const { Codex打开 } = 页(), 开过 = [], 链接 = []
  const document = {
    createElement: tag => ({
      tag, closest: () => null, appendChild: child => child,
      addEventListener(type, handler) { if (type === 'click') 链接.push({ tag, handler }) },
    }),
    createTextNode: text => text,
  }
  const 渲染 = vm.runInNewContext((await 生成表单()).code + '\nrenderNodeMarkdown', { document, URL })
  const 文 = `[初稿](<${稿}:12>) 和 \`${稿}\` [脚本](javascript:alert(1))`
  渲染(document.createElement('div'), 文, 路 => Codex打开(根, 路, (path, opts) => 开过.push([path, opts?.line])))
  assert.deepEqual(链接.map(x => x.tag), ['a', 'code'])
  for (const { handler } of 链接) handler({ stopPropagation() {}, preventDefault() {} })
  assert.deepEqual(开过, [['文章/初稿.md', 12], ['文章/初稿.md', undefined]])
})

test('带行号的链接：去掉 :21、:21:5、#L21-L30 再找文件，跳到那一行；项目里的绝对路径换成相对的，存在检查也按去掉行号的路径', async () => {
  const { Codex打开, Codex条文件 } = 页(), 根 = '/p/新项目 26', 开过 = []
  const 开 = (路, options) => { 开过.push([路, options?.line]) }
  await Codex打开(根, `${根}/设计/03-空间与六幕.md:21`, 开)
  await Codex打开(根, './清单.md#L3-L9', 开)
  await Codex打开(根, '地图/a.md:4:2', 开)
  await Codex打开(根, 'b.md', 开)
  assert.deepEqual(开过, [['设计/03-空间与六幕.md', 21], ['清单.md', 3], ['地图/a.md', 4], ['b.md', undefined]])
  assert.deepEqual([...Codex条文件({ 类: '话', 谁: 'codex', 文: `看 [《空间与六幕》](<${根}/设计/03-空间与六幕.md:21>)` }, 根, 'codex')], ['设计/03-空间与六幕.md'])
})

test('Codex 的内嵌组件：visualize 画成一行「看图：名字」、点了打开项目里的文件，不露原文；认不出的只说显示不了；没吐完的不画', () => {
  const { Codex拆指令, Codex内嵌行, Codex条文件, Codex改过的 } = 页(), 根 = '/p/新项目 26'
  const 文 = `先看这张：visualize{"path":"${根}/地图/old-town-to-port-scale-study.html"} 再说widget{"x":1}`
  const 段们 = Codex拆指令(文)
  assert.deepEqual([...段们.map(段 => 段.指令 ?? 'text')], ['text', 'visualize', 'text', 'widget'])
  assert.ok(段们.every(段 => 段.指令 !== undefined || !/[-]|path/.test(段.文)), '正文里不留私用区字符和 JSON')
  const 看过 = [], 看 = 路 => 看过.push(路)
  const 图 = Codex内嵌行(段们[1], 1, { 根, 家名: 'Codex', 删了: new Set(), 看 })
  assert.equal(字(图), '看图：old-town-to-port-scale-study.html ↗')
  assert.doesNotMatch(JSON.stringify(图), /\{\\"path||/)
  图.children[0].props.onClick()
  assert.deepEqual(看过, ['地图/old-town-to-port-scale-study.html'])
  const 删 = Codex内嵌行(段们[1], 1, { 根, 家名: 'Codex', 删了: new Set(['地图/old-town-to-port-scale-study.html']), 看 })
  assert.match(删.props.className, /is-gone/)
  assert.equal(字(删), '看图：old-town-to-port-scale-study.html已删除')
  assert.equal(字(Codex内嵌行(段们[3], 3, { 根, 家名: 'Codex', 删了: new Set(), 看 })), '（Codex 的一个内嵌组件，这里显示不了）')
  assert.equal(Codex内嵌行(Codex拆指令('visualize{"pa')[0], 0, { 根, 家名: 'Codex', 删了: new Set(), 看 }), null)
  assert.deepEqual([...Codex条文件({ 类: '话', 谁: 'codex', 文 }, 根, 'codex')], ['地图/old-town-to-port-scale-study.html'])
  assert.deepEqual([...Codex改过的([{ 类: '话', 谁: 'codex', 文 }], 根)], ['地图/old-town-to-port-scale-study.html'])
})

test('外部节点对话里的文件卡：接上了就走和普通节点同一套打开（启动的不进文件页），没接上照旧进文件页', async () => {
  const { Codex开卡 } = 页(), 走了 = []
  const item = { path: '打开雨夜光影样街.command', kind: 'playable', available: true }
  await Codex开卡(item, { onOpenMaterial: it => 走了.push(['材料', it.path]), onOpen: 路 => 走了.push(['文件页', 路]) })
  await Codex开卡(item, { onOpen: 路 => 走了.push(['文件页', 路]) })
  assert.deepEqual(走了, [['材料', '打开雨夜光影样街.command'], ['文件页', '打开雨夜光影样街.command']])
})

test('额度圆环（11-27，Codex、Claude Code 共用）：不写字、亮的那段是最短窗口剩的比例；不到 30% 黄、不到 10% 红，警告至少黄、用完了红；停上去每个窗口一行；过期的窗口不算；读不到不画', () => {
  const ctx = 页()
  ctx.react = { useState: v => [v, () => {}], useEffect: () => {}, useRef: v => ({ current: v }) }
  vm.runInContext('this.外窗名 = 外窗名; this.外额度说明 = 外额度说明; this.Q = (...a) => { const e = BlueprintAgentQuota(...a); return e && e.type(e.props); }; this.设额度 = (家, v) => { 外额度们[家] = v; };', ctx)
  assert.deepEqual([300, 10080, 1440 * 3, 90, null].map(m => ctx.外窗名(m)), ['5 小时', '一周', '3 天', '90 分钟', '额度'])
  const 画 = (谁 = 'codex') => ctx.Q({ 谁, 平台: async () => ({}), 编号: 'N1', 在跑: false })
  const 弧 = 环 => 环.children[1].children[1]
  const 未来 = Date.now() + 3_600_000
  ctx.设额度('codex', null)
  assert.equal(画(), null, '读不到（API key 登录、没有窗口）就不画')
  ctx.设额度('codex', { 窗们: [{ 用: 69, 剩: 31, 分钟: 10080, 重置: null }], 用完了: false })
  const 一 = 画()
  assert.equal(一.props['data-level'], undefined, '剩 31%：正常色')
  assert.equal(一.props.title, '一周窗口剩 31%')
  assert.ok(!JSON.stringify(一.children).includes('31%'), '圈上不写字，数只在停上去的提示里')
  const [亮, 周] = 弧(一).props.strokeDasharray.split(' ').map(Number)
  assert.ok(Math.abs(亮 / 周 - 0.31) < 0.01, '亮着的那段是剩下的比例')
  ctx.设额度('claude', { 窗们: [{ 用: 75, 剩: 25, 分钟: 300, 重置: 未来 }, { 用: 40, 剩: 60, 分钟: 10080, 重置: 未来 + 1 }], 用完了: false, 警告: false })
  const 二 = 画('claude')
  assert.equal(二.props['data-level'], 'yellow', '5 小时剩 25%：黄')
  const 行们 = 二.props.title.split('\n')
  assert.match(行们[0], /^5 小时窗口剩 25%，.+ 重置$/)
  assert.match(行们[1], /^一周窗口剩 60%，.+ 重置$/)
  assert.match(二.props['aria-label'], /^Claude Code 额度：/)
  assert.equal(画().props.title, '一周窗口剩 31%', '两家各是各的')
  ctx.设额度('claude', { 窗们: [{ 用: 95, 剩: 5, 分钟: 300, 重置: 未来 }], 用完了: false })
  assert.equal(画('claude').props['data-level'], 'red', '不到 10%：红')
  ctx.设额度('claude', { 窗们: [{ 用: 10, 剩: 90, 分钟: 300, 重置: 未来 }], 警告: true })
  assert.equal(画('claude').props['data-level'], 'yellow', 'allowed_warning：剩得再多也至少黄')
  assert.match(画('claude').props.title, /快到额度上限了/)
  ctx.设额度('claude', { 窗们: [{ 用: 10, 剩: 90, 分钟: 300, 重置: 未来 }], 用完了: true })
  assert.equal(画('claude').props['data-level'], 'red', 'rejected：直接红')
  ctx.设额度('claude', { 窗们: [{ 用: 100, 剩: 0, 分钟: 300, 重置: Date.now() - 1000 }, { 用: 40, 剩: 60, 分钟: 10080, 重置: 未来 }] })
  assert.match(画('claude').props.title, /^一周窗口剩 60%/, '5 小时那份已经过了重置时间，不算，圈画一周的')
  ctx.设额度('claude', { 窗们: [{ 用: 100, 剩: 0, 分钟: 300, 重置: Date.now() - 1000 }] })
  assert.equal(画('claude'), null, '全过期了就不画')
})

test('队员（11-27）：图纸的树里带队员标记的会话记下来（换一棵树就照新的）；它对话页的输入框只说话——发话走平台「对节点说」、停走「暂停」，没有附件、模型、额度', async () => {
  const ctx = 页()
  ctx.document = { styleSheets: [] }
  ctx.react = { useState: v => [typeof v === 'function' ? v() : v, () => {}], useRef: v => ({ current: v }), useEffect: () => {}, useLayoutEffect: () => {}, useMemo: f => f() }
  vm.runInContext('this.登记队员会话 = 登记队员会话; this.队员会话Of = 队员会话Of; this.T = BlueprintTeammateComposer;', ctx)
  ctx.登记队员会话({ project: '/p', nodes: [{ 号: 'N1', 会话: 's1' }, { 号: 'N1.1', 队员: true, 会话: 'c1', 名字: '写测试' }, { 号: 'N1.2', 队员: true, 会话: '' }] })
  assert.deepEqual({ ...ctx.队员会话Of('c1') }, { 根: '/p', 编号: 'N1.1', 名字: '写测试' })
  assert.equal(ctx.队员会话Of('s1'), null, '普通节点的会话照 dsh 原样')
  ctx.登记队员会话({ project: '/p', nodes: [] })
  assert.equal(ctx.队员会话Of('c1'), null, '图上删了：不再接管')
  ctx.登记队员会话({ project: '/p', nodes: [{ 号: 'N1.1', 队员: true, 会话: 'c1', 名字: '写测试' }] })
  const 发们 = []
  ctx.fetch = async (url, init) => { 发们.push([url, JSON.parse(init.body)]); return { json: async () => ({ ok: true, value: {} }) } }
  const 外 = ctx.T({ matched: ctx.队员会话Of('c1'), session: { running: true } })
  const 组 = 外.type(外.props)
  const 全 = JSON.stringify(组, (k, v) => typeof v === 'function' ? undefined : v)
  assert.ok(!/bpx-c-add|bpx-c-model|bpx-c-quota/.test(全), '没有附件、模型、额度')
  assert.match(组.props.className, /bpx-c-teammate/)
  // 在做、框里没字：发送键是停止键，走平台「暂停」。
  const 找 = (n, 判) => { if (!n || typeof n !== 'object') return null; if (判(n)) return n; for (const c of [].concat(n.children || [], n.props?.children || [])) { const r = 找(c, 判); if (r) return r; } return null }
  const 停钮 = 找(组, n => n.props?.className?.includes?.('bpx-c-send') && n.props['aria-label'] === '停止')
  assert.ok(停钮)
  await 停钮.props.onClick()
  assert.deepEqual(发们.map(([u, b]) => [u, b.动作, b.编号, b.项目]), [['/studio/api/platform', '暂停', 'N1.1', '/p']])
})

test('Pi 对话从 Pi 目录选模型和思考强度，保存到当前节点', async () => {
  const ctx = 页(), 状态 = [], 请求 = [], 保存 = [], 生效 = []
  ctx.document = { styleSheets: [] }
  let 下标 = 0
  ctx.react = {
    useState: v => { const i = 下标++; if (!(i in 状态)) 状态[i] = typeof v === 'function' ? v() : v; return [状态[i], x => { 状态[i] = x }] },
    useEffect: f => 生效.push(f), useLayoutEffect: () => {}, useRef: v => ({ current: v }),
  }
  ctx.fetch = async url => {
    请求.push(url)
    return { json: async () => ({ ok: true, value: { pi: {
      当前: { model: 'provider-a/same', effort: 'low' },
      模型们: [
        { id: 'provider-a/same', provider: 'provider-a', 名字: '同名模型 · provider-a', 档们: ['low', 'high'] },
        { id: 'provider-b/same', provider: 'provider-b', 名字: '同名模型 · provider-b', 档们: ['low', 'high'] },
        { id: 'magpie:provider-b/same', 名字: '同名模型 · provider-b', 来源: 'magpie', 档们: ['off', 'low'] },
      ],
    } } }) }
  }
  vm.runInContext('this.Composer = BlueprintExternalComposer;', ctx)
  const 参数 = { 家: { 谁: 'pi', 名: 'Pi', ACP: true }, 头: {}, 只说话: true, 套: true, 编号: 'N71',
    平台: async 要 => { 保存.push(JSON.parse(JSON.stringify(要))); return { 模型: 要.外部模型 } } }
  const 画 = () => { 下标 = 0; return ctx.Composer(参数) }
  const 找 = (树, 判) => {
    if (Array.isArray(树)) return 树.map(x => 找(x, 判)).find(Boolean);
    if (!树 || typeof 树 !== 'object') return null;
    return 判(树) ? 树 : 找(树.children, 判);
  }
  const 按 = 条件 => 找(画(), n => n.type === 'button' && 条件(n)).props.onClick()
  const 等 = () => new Promise(resolve => setImmediate(resolve))
  画(); 生效[0](); await 等()
  assert.deepEqual(请求, ['/studio/api/subagents/models?agent=pi'])
  assert.ok(!找(画(), n => n.type?.name === 'BlueprintAgentQuota'))
  assert.equal(找(画(), n => n.props['aria-haspopup'] === 'menu').props.title, '同名模型 · provider-a')

  // Explicit effort saves both model and effort on this node.
  按(n => n.props['aria-haspopup'] === 'menu')
  按(n => 字(n).includes('思考强度'))
  assert.equal(找(画(), n => n.props.title === 'Low').props['aria-checked'], false)
  assert.doesNotMatch(字(画()), /跟随|默认/)
  按(n => n.props.title === 'High')
  await 等()
  assert.deepEqual(保存.at(-1), { 动作: '设外部模型', 编号: 'N71', 外部模型: { model: 'provider-a/same', effort: 'high' } })

  按(n => n.props['aria-haspopup'] === 'menu')
  按(n => 字(n).startsWith('模型'))
  const Magpie组 = 找(画(), n => n.props.role === 'group' && 字(n).startsWith('Magpie'))
  assert.ok(Magpie组)
  按(n => n.props.title === '同名模型 · provider-b')
  await 等()
  assert.deepEqual(保存.at(-1), { 动作: '设外部模型', 编号: 'N71', 外部模型: { model: 'provider-b/same', effort: 'high' } })
  按(n => n.props['aria-haspopup'] === 'menu')
  按(n => 字(n).startsWith('模型'))
  找(找(画(), n => n.props.role === 'group' && 字(n).startsWith('Magpie')), n => n.props.title === '同名模型 · provider-b').props.onClick()
  await 等()
  assert.deepEqual(保存.at(-1), { 动作: '设外部模型', 编号: 'N71', 外部模型: { model: 'magpie:provider-b/same', effort: '' } })
  按(n => n.props['aria-haspopup'] === 'menu')
  const 思考行 = 找(画(), n => n.props.role === 'menuitem' && 字(n).startsWith('思考强度'))
  assert.match(字(思考行), /请选择思考强度/)
})

test('Codex 对话读取所选模型的有效档位，点选已显示的 Low 也会保存', async () => {
  const ctx = 页(), 状态 = [], 请求 = [], 保存 = [], 生效 = [];
  const 模型 = 'codex-selected';
  ctx.document = { styleSheets: [] };
  let 下标 = 0;
  ctx.react = {
    useState: 初 => { const i = 下标++; if (!(i in 状态)) 状态[i] = 初; return [状态[i], x => { 状态[i] = x; }]; },
    useEffect: f => 生效.push(f), useLayoutEffect() {}, useRef: v => ({ current: v }),
  };
  ctx.fetch = async url => {
    请求.push(url);
    return { json: async () => ({ ok: true, value: { codex: {
      当前: { model: 模型, effort: 'low' },
      模型们: [{ id: 模型, 档们: ['low', 'ultra'], 默认档: 'low' }],
    } } }) };
  };
  vm.runInContext('this.Composer = BlueprintExternalComposer;', ctx);
  const 参数 = { 家: { 谁: 'codex', 名: 'Codex' }, 头: { model: 模型, effort: 'ultra', 选模型: { model: 模型, effort: '' } },
    编号: 'N1', 平台: async 要 => { 保存.push(JSON.parse(JSON.stringify(要))); return { 模型: 要.外部模型 }; } };
  const 画 = () => { 下标 = 0; return ctx.Composer(参数); };
  const 找 = (树, 判) => Array.isArray(树) ? 树.map(n => 找(n, 判)).find(Boolean) :
    树 && typeof 树 === 'object' ? (判(树) ? 树 : 找(树.children, 判)) : null;
  const 等 = () => new Promise(setImmediate);
  画(); 生效[0](); await 等();
  assert.deepEqual(请求, ['/studio/api/subagents/models?agent=codex&model=codex-selected']);
  const 选模型 = () => 找(画(), n => n.props['aria-haspopup'] === 'menu');
  assert.match(选模型().props.title, /Low/);
  选模型().props.onClick();
  找(画(), n => n.props.role === 'menuitem' && 字(n).startsWith('推理等级')).props.onClick();
  const Low = 找(画(), n => n.props.title === 'Low');
  assert.equal(Low.props['aria-checked'], true);
  Low.props.onClick(); await 等();
  assert.deepEqual(保存, [{ 动作: '设外部模型', 编号: 'N1', 外部模型: { model: 模型, effort: 'low' } }]);
});

test('Antigravity 对话区分节点的下轮设置与正在运行的档位', () => {
  const ctx = 页()
  ctx.document = { styleSheets: [] }
  ctx.react = {
    useState: v => [typeof v === 'function' ? v() : v, () => {}], useEffect: () => {},
    useLayoutEffect: () => {}, useRef: v => ({ current: v }),
  }
  vm.runInContext('this.Composer = BlueprintExternalComposer;', ctx)
  const 参数 = { 家: { 谁: 'antigravity', 名: 'Google Antigravity', ACP: true },
    头: { model: 'gemini-pro', effort: 'high', 选模型: { model: 'gemini-flash', effort: 'low' } }, 只说话: true, 套: true, 编号: 'N71' }
  const 下轮 = ctx.Composer(参数)
  assert.match(字(下轮), /gemini-flash.*Low/)
  assert.doesNotMatch(字(下轮), /跟随|默认/)
  参数.头.在跑 = true
  assert.match(字(ctx.Composer(参数)), /gemini-pro.*High/)
})

test('Codex、Claude Code 的队员（11-27）：只有 dsh 的队员接管 dsh 输入框；对话页按队员编号读、在不在做照图上的；带队的话画成「带队的说」；输入框只说话，Claude 的写明交给带队的转达', async () => {
  const ctx = 页()
  ctx.document = { styleSheets: [], hidden: false }
  let 第几 = 0
  const 条们 = [{ 谁: '带队', 类: '话', 文: '去查一下接口', at: '1' }, { 谁: 'claude', 类: '话', 文: '查好了', at: '2' }]
  ctx.react = { useState: v => [第几++ === 0 ? 条们 : typeof v === 'function' ? v() : v, () => {}], useRef: v => ({ current: v }), useEffect: () => {}, useLayoutEffect: () => {}, useMemo: f => f() }
  Object.assign(ctx, { use界面语言: () => {}, 文件查询: () => null, use已删文件: () => new Set(), BlueprintNodeText: 'NodeText' })
  vm.runInContext('this.登记队员会话 = 登记队员会话; this.队员会话Of = 队员会话Of; this.队员Of = 队员Of; this.Chat = BlueprintCodexChat;', ctx)
  ctx.登记队员会话({ project: '/p', nodes: [{ 号: 'N5', 类型: 'claude-code', 会话: '' }, { 号: 'N5.1', 队员: true, 由: 'claude-code', 类型: 'claude-code', 会话: 'task-1', 名字: '查接口', 上一层: 'N5', 状态: '在做' },
    { 号: 'N6.1', 队员: true, 由: 'codex', 类型: 'codex', 会话: 'thread-1', 上一层: 'N6', 状态: '交了' }] })
  assert.equal(ctx.队员会话Of('task-1'), null, 'Claude 的 task 号不是 dsh 会话')
  assert.equal(ctx.队员会话Of('thread-1'), null, 'Codex 的 thread 不是 dsh 会话')
  assert.deepEqual({ ...ctx.队员Of('/p', 'N5.1') }, { 由: 'claude-code', 状态: '在做', 名字: '查接口', 带队: 'N5' })
  const 页面 = ctx.Chat({ node: { root: '/p', id: 'N5.1', 队员: true, 外部: { 执行者: 'Claude Code' } }, pin: null })
  const 全 = JSON.stringify(页面, (k, v) => typeof v === 'function' ? undefined : v)
  assert.match(全, /N5 开的队员/)
  assert.match(全, /bpx-c-lead/); assert.match(全, /带队的说/); assert.match(全, /去查一下接口/)
  const 找 = (n, 判) => { if (!n || typeof n !== 'object') return null; if (判(n)) return n; for (const c of [].concat(n.children || [], n.props?.children || [])) { const r = 找(c, 判); if (r) return r; } return null }
  const 框 = 找(页面, n => n.props?.编号 === 'N5.1' && n.props?.平台)
  assert.deepEqual([框.props.只说话, 框.props.套, 框.props.占位], [true, true, '话会交给带队的 N5 转达'])
  const 组 = 框.type(框.props), 组全 = JSON.stringify(组, (k, v) => typeof v === 'function' ? undefined : v)
  assert.ok(!/bpx-c-add|bpx-c-model|bpx-c-quota/.test(组全), '没有附件、模型、额度')
  assert.match(组.props.className, /bp-chat-body/); assert.match(组全, /data-composer-seat/); assert.match(组全, /话会交给带队的 N5 转达/)
})

test('外置 Agent 共用一条实时重试状态，恢复后清除，最终失败只显示一次', () => {
  const ctx = 页()
  let 第几, 条们, 头
  ctx.react = { useState: v => { const i = 第几++; return [i === 0 ? 条们 : i === 1 ? 头 : typeof v === 'function' ? v() : v, () => {}] },
    useRef: v => ({ current: v }), useEffect() {}, useLayoutEffect() {}, useMemo: f => f() }
  Object.assign(ctx, { use界面语言() {}, 文件查询: () => null, use已删文件: () => new Set(), BlueprintNodeText: 'NodeText' })
  vm.runInContext('this.Chat = BlueprintCodexChat;', ctx)
  const t = n => `2026-12-15T07:04:${String(n).padStart(2, '0')}Z`
  const 重连 = [
    { 谁: '系统', 类: '错', 文: 'Reconnecting... 2/5', 再试: true, at: t(21) },
    { 谁: '系统', 类: '错', 文: 'Reconnecting... 5/5', 再试: true, at: t(40) },
  ]
  const 画 = (node, 记录, 在跑 = true, 开始 = t(0)) => {
    条们 = 记录; 头 = { 在跑, startedAt: 开始 }; 第几 = 0
    const 页面 = ctx.Chat({ node: { root: '/p', id: 'N0', ...node } })
    const 行们 = (页面.children[1].children[0].children || []).flat(Infinity).filter(Boolean)
    return {
      状态: 行们.filter(n => n.props?.role === 'status').map(字),
      错误: 行们.filter(n => n.props?.className === 'bpx-c-bad').map(字),
    }
  }
  const Codex = { 类型: 'codex' }
  const 插话 = { 谁: '你', 类: '话', 文: '继续查', at: t(41) }
  assert.deepEqual(画(Codex, [...重连, 插话]), { 状态: ['正在重连… 5/5'], 错误: [] })
  assert.deepEqual(画(Codex, 重连, true, t(45)), { 状态: ['进行中…'], 错误: [] }, '旧一轮的重连不带入新一轮')
  assert.deepEqual(画(Codex, [...重连, { 谁: 'codex', 类: '查', 文: '数据来源', at: t(51) }]), { 状态: ['进行中…'], 错误: [] })
  assert.deepEqual(画(Codex, [...重连, { 类: '停', 文: '停下', at: t(45) }], false), { 状态: [], 错误: [] })
  const Claude = { 类型: 'claude-code' }
  const ACP = { 外部: { 执行者: 'MiniMax Code', ACP: 'miniMaxCode' } }
  for (const [node, 谁] of [[Claude, 'claude'], [ACP, 'miniMaxCode']]) {
    const 重试 = { 类: '错', 文: 'Temporary upstream issue', 再试: true, at: t(21) }
    assert.deepEqual(画(node, [重试]), { 状态: ['正在重试…'], 错误: [] })
    assert.deepEqual(画(node, [重试, { 谁, 类: '话', 文: '继续执行', at: t(25) }]), { 状态: ['进行中…'], 错误: [] })
    const 失败 = { 类: '错', 文: '连接中断', at: t(28) }
    const 结束 = { 类: '结束', 状态: 'failed', at: t(29) }
    assert.deepEqual(画(node, [重试, 失败, 结束], false), { 状态: [], 错误: ['出错了：连接中断'] })
    assert.deepEqual(画(node, [重试, { ...结束, 文: '连接中断' }], false), { 状态: [], 错误: ['这一轮没做成：连接中断'] })
  }
})

test('外置 Agent 实时显示思考、并行工具和正在输出的正文，工具过程可展开', () => {
  const ctx = 页()
  let 第几, 条们, 头
  ctx.react = { useState: v => { const i = 第几++; return [i === 0 ? 条们 : i === 1 ? 头 : typeof v === 'function' ? v() : v, () => {}] },
    useRef: v => ({ current: v }), useEffect() {}, useLayoutEffect() {}, useMemo: f => f() }
  Object.assign(ctx, { use界面语言() {}, 文件查询: () => null, use已删文件: () => new Set(), BlueprintNodeText: 'NodeText' })
  vm.runInContext('this.Chat = BlueprintCodexChat;', ctx)
  const node = { root: '/p', id: 'N4', 类型: 'pi', 外部: { ACP: 'pi', 执行者: 'Pi' } }
  const 画 = (阶段, 记录) => {
    const 工具名们 = 记录.flatMap(条 => (条.工具们 || []).filter(项 => 项.状态 === '执行中').map(项 => 项.名))
    第几 = 0; 条们 = 记录; 头 = { 在跑: true, 运行进度: { 阶段, 工具名们 } }
    return ctx.Chat({ node }).children[1].children[0].children.flat(Infinity).filter(Boolean)
  }
  const 状态字 = 行们 => 字(行们.find(行 => 行.props?.role === 'status'))
  assert.equal(状态字(画('等待', [])), '等待模型响应…')
  assert.equal(状态字(画('思考', [])), '正在思考…')
  const 工具 = { 类: '工具过程', 工具们: [{ 名: 'bash', 状态: '执行中' }, { 名: 'read', 状态: '执行中' }] }
  assert.equal(状态字(画('工具', [工具])), '正在运行 2 个工具…')
  工具.工具们[1].状态 = '失败'
  const 行们 = 画('工具', [工具])
  assert.equal(状态字(行们), '正在运行 bash…')
  const 过程 = 行们.find(行 => 行.type === 'details')
  assert.equal(过程.props['data-bad'], '')
  assert.equal(字(过程.children[0]), '调用工具 2 次')
  工具.工具们[0].状态 = '完成'
  const 输出 = 画('输出', [工具, { 类: '话', 谁: 'pi', 文: '先给你看一段' }])
  assert.equal(状态字(输出), '正在输出…')
  assert.equal(输出.find(行 => 行.props?.className === 'bpx-c-it').children[0].props.source, '先给你看一段')
})

test('外部 ACP 对话从带原生锚点的完成轮次分叉，并打开新节点', async () => {
  const ctx = 页()
  let 第几 = 0
  const 条们 = [{ 类: '结束', 状态: 'completed', at: '第一轮', 分叉锚: 'minimax:turn-1' },
    { 类: '结束', 状态: 'failed', at: '第二轮' },
    { 类: '结束', 状态: 'completed', at: '第三轮' }]
  ctx.react = { useState: v => [第几++ === 0 ? 条们 : typeof v === 'function' ? v() : v, () => {}], useRef: v => ({ current: v }), useEffect() {}, useLayoutEffect() {}, useMemo: f => f() }
  Object.assign(ctx, { use界面语言() {}, 文件查询: () => null, use已删文件: () => new Set(), BlueprintNodeText: 'NodeText' })
  const 调用 = [], 新 = { 编号: 'N2', 名字: '剧本 · 分支', 类型: 'minimax-code' }
  ctx.fetch = async (_url, 参) => { 调用.push(JSON.parse(参.body)); return { json: async () => ({ ok: true, value: 新 }) } }
  vm.runInContext('this.Chat = BlueprintCodexChat;', ctx)
  const { promise, resolve } = Promise.withResolvers()
  const 页面 = ctx.Chat({ node: { root: '/p', id: 'N1', 外部: { 执行者: 'MiniMax Code', ACP: 'miniMaxCode' } },
    pin: null, onOpenBranch: resolve })
  const 找分叉 = 组 => {
    if (!组 || typeof 组 !== 'object') return []
    if (组.type === 'button' && 组.children?.includes('分叉')) return [组]
    return (组.children || []).flat(Infinity).flatMap(找分叉)
  }
  const 按钮们 = 找分叉(页面)
  assert.equal(按钮们.length, 1)
  按钮们[0].props.onClick()
  assert.deepEqual(await promise, 新)
  assert.deepEqual(调用, [{ 动作: '外部对话分支', 上一层: 'N1', 截至: '第一轮', 项目: '/p' }])
})

test('外部节点切版本：对话页听画布那一声，是这个节点就马上重读，别的节点不动', () => {
  const ctx = 页()
  ctx.document = { styleSheets: [], hidden: false }
  const 听们 = [], 设们 = []
  ctx.window = { addEventListener: (名, f) => 听们.push([名, f]), removeEventListener: () => {} }
  let 第几 = 0
  ctx.react = { useState: v => { const i = 第几++; return [typeof v === 'function' ? v() : v, x => 设们.push([i, x])] }, useRef: v => ({ current: v }),
    useEffect: f => { f() }, useLayoutEffect: () => {}, useMemo: f => f() }
  ctx.fetch = () => new Promise(() => {}); ctx.setTimeout = () => 0; ctx.clearTimeout = () => {}
  ctx.AbortController = class { constructor() { this.signal = { aborted: false } } abort() {} }
  Object.assign(ctx, { use界面语言: () => {}, 文件查询: () => null, use已删文件: () => new Set(), BlueprintNodeText: 'NodeText' })
  vm.runInContext('this.Chat = BlueprintCodexChat;', ctx)
  ctx.Chat({ node: { root: '/p', id: 'N4', 外部: { 执行者: 'Codex' } }, pin: null })
  const 听 = 听们.find(([名]) => 名 === 'blueprint:external-reload')?.[1]
  assert.ok(听, '对话页在听')
  const 前 = 设们.length
  听({ detail: { root: '/p', id: 'N5' } })
  assert.equal(设们.length, 前, '别的节点不动')
  听({ detail: { root: '/p', id: 'N4' } })
  assert.equal(设们.slice(前).filter(([i]) => i === 5).length, 1, '这个节点：重读一次')
  assert.equal(设们.find(([i]) => i === 0)?.[1], null, '旧版本正文已清除')
  assert.equal(设们.find(([i]) => i === 3)?.[1].length, 0, '旧版本权限已清除')
})

function 外部读取场景() {
  const ctx = 页(), 请求 = [], 状态 = [], 定时 = new Map(), 清理 = [], 听 = new Map()
  const 事件 = { addEventListener: (name, f) => 听.set(name, f), removeEventListener: name => 听.delete(name) }
  Object.assign(ctx, { document: { ...事件, hidden: false }, window: 事件, AbortController, URLSearchParams,
    fetch: (url, { signal }) => new Promise(resolve => 请求.push({
      url, signal, async 返回(value) { resolve({ json: async () => value }); await new Promise(setImmediate) },
    })),
    setTimeout: (f, ms) => { 定时.set(f, ms); return f }, clearTimeout: f => 定时.delete(f),
    use界面语言() {}, 文件查询: () => null, use已删文件: () => new Set(),
  })
  ctx.react = {
    useState(value) {
      const i = 状态.length
      状态.push(typeof value === 'function' ? value() : value)
      return [状态[i], x => { 状态[i] = typeof x === 'function' ? x(状态[i]) : x }]
    },
    useRef: current => ({ current }), useEffect: f => { const off = f(); if (off) 清理.push(off) },
    useLayoutEffect() {}, useMemo: f => f(),
  }
  const node = { root: '/p', id: 'N3', 外部: { 执行者: 'Pi', ACP: 'pi' } }
  ctx.BlueprintCodexChat({ node })
  return { 请求, 状态, 定时, 换版: () => 听.get('blueprint:external-reload')({ detail: node }), 退出: () => 清理.forEach(off => off()) }
}

test('概况和材料迟到时对话仍先显示并继续刷新，概况不能抹掉较新的进度', async () => {
  const { 请求, 状态, 定时, 退出 } = 外部读取场景()
  const [对话, 概况, 材料] = 请求
  assert.match(对话.url, /platform$/)
  const 记录 = [{ 类: '话', 谁: 'pi', 文: '第一条' }]
  await 对话.返回({ ok: true, value: { 条们: 记录, 运行进度: { 阶段: '工具' } } })
  assert.equal(状态[0], 记录)
  assert.equal(状态[1].在跑, true)
  assert.deepEqual([...定时.values()], [550])
  定时.keys().next().value()
  assert.equal(请求.length, 4)
  assert.equal(请求[3].url, 对话.url)
  await 请求[3].返回({ ok: true, value: { 条们: [...记录], 运行进度: { 阶段: '输出' } } })
  assert.equal(状态[0], 记录, '相同内容保留原数组')
  await 概况.返回({ ok: true, value: { 在跑: false, model: 'model' } })
  assert.equal(状态[1].运行进度.阶段, '输出')
  assert.equal(状态[1].在跑, true)
  await 材料.返回({ ok: true, items: [{ path: '成果.md' }] })
  assert.ok(状态[6].has('成果.md'))
  退出()
  assert.equal(定时.size, 0)
})

test('切版本或离开外部节点时立即中断三路读取，晚到的权限、旧对话和材料均无效', async () => {
  for (const 操作 of ['换版', '退出']) {
    const 场景 = 外部读取场景(), { 请求, 状态, 定时 } = 场景
    场景[操作]()
    assert.equal(请求.length, 3)
    assert.ok(请求.every(x => x.signal.aborted))
    await 请求[0].返回({ ok: true, value: { 条们: [{ 文: '旧记录' }], 权限们: [{ id: '旧权限' }] } })
    await 请求[1].返回({ ok: true, value: { 在跑: true } })
    await 请求[2].返回({ ok: true, items: [{ path: '旧成果.md' }] })
    assert.equal(状态[0], null)
    assert.equal(状态[1], null)
    assert.equal(状态[3].length, 0)
    assert.equal(状态[6].size, 0)
    assert.equal(定时.size, 0)
  }
})

test('外置节点读对话失败时仍刷新完成状态，恢复后显示结束记录', async () => {
  const ctx = 页()
  const 定时们 = new Set(), 状态 = []
  let 序 = 0, 时 = 0, 在跑 = true
  const 旧条们 = [{ 谁: 'pi', 类: '话', 文: '还在做' }]
  const 新条们 = [...旧条们, { 谁: 'pi', 类: '结束', 状态: 'completed' }]
  let 对话响应 = { ok: true, value: { 条们: 旧条们, 运行进度: { 阶段: '工具' } } }
  Object.assign(ctx, { document: { hidden: false }, window: { addEventListener() {}, removeEventListener() {} }, AbortController, URLSearchParams,
    Date: class extends Date { static now() { return 时 } }, setTimeout: f => { 定时们.add(f); return f }, clearTimeout: f => 定时们.delete(f),
    use界面语言() {}, 文件查询: () => null, use已删文件: () => new Set() })
  ctx.react = {
    useState(初始) {
      const i = 序++
      状态[i] = typeof 初始 === 'function' ? 初始() : 初始
      return [状态[i], 值 => { 状态[i] = typeof 值 === 'function' ? 值(状态[i]) : 值 }]
    },
    useRef: current => ({ current }), useEffect: f => { f() }, useLayoutEffect() {}, useMemo: f => f(),
  }
  ctx.fetch = async url => ({ json: async () => url.includes('external-run') ? { ok: true, value: { 在跑 } } :
    url.includes('/materials?') ? { ok: true, items: [] } : 对话响应 })
  vm.runInContext('this.Chat = BlueprintCodexChat;', ctx)
  const 下一次 = async () => { 时 += 2100; for (const f of [...定时们]) f(); await new Promise(setImmediate) }
  ctx.Chat({ node: { root: '/p', id: 'N3', 外部: { 执行者: 'Pi', ACP: 'pi' } } })
  await new Promise(setImmediate)
  assert.equal(状态[1].在跑, true)
  assert.equal(状态[0], 旧条们)
  在跑 = false
  对话响应 = { ok: false, message: "Cannot read properties of null (reading '条们')" }
  await 下一次()
  assert.equal(状态[1].在跑, false)
  assert.equal(状态[1].运行进度, undefined)
  assert.equal(状态[0], 旧条们)
  assert.match(状态[2], /条们/)
  对话响应 = { ok: true, value: null }
  await 下一次()
  assert.equal(状态[2], '暂时无法读取对话记录')
  对话响应 = { ok: true, value: { 条们: 新条们 } }
  await 下一次()
  assert.equal(状态[0], 新条们)
  assert.equal(状态[2], '')
})

test('顶栏额度只画本机已开启且就绪的账号，额度未返回时显示占位', () => {
  const ctx = 页()
  let 开着 = [], 效们 = []
  ctx.react = { useState: v => [Array.isArray(v) ? 开着 : v, () => {}], useEffect: f => { 效们.push(f) }, useRef: v => ({ current: v }), useMemo: f => f(), Fragment: 'F' }
  ctx.setInterval = (f, ms) => { ctx.每 = [f, ms]; return 1 }; ctx.clearInterval = () => {}
  vm.runInContext('this.条 = BlueprintToolbarQuotas; this.一 = BlueprintToolbarQuota; this.设额度 = (家, v) => { 外额度们[家] = v; };', ctx)
  assert.deepEqual(ctx.条({ root: '/p' }).children, [null, null], '都没打开：什么都不画')
  开着 = ['claudeCode']
  const 们 = ctx.条({ root: '/p' }).children
  assert.deepEqual(们.map(x => x?.props?.家 || null), [null, 'claude'], '只开了 Claude Code 就只画它')
  ctx.设额度('claude', null)
  效们 = []
  const 发们 = []
  ctx.fetch = async (url, init) => { 发们.push(JSON.parse(init.body)); return { json: async () => ({ ok: true, value: { 额度: null } }) } }
  const 空 = ctx.一({ 家: 'claude', root: '/p' })
  const 空文 = JSON.stringify(空)
  assert.match(空文, /Claude Code 额度/, '开着就一直在：写清是什么')
  assert.match(空文, /—/); assert.match(空.props.title, /点开看 Claude Code 额度的详情/); assert.equal(空.props.role, 'button')
  效们.forEach(f => f())
  assert.deepEqual(发们.map(b => [b.动作, b.项目, !!b.只看存的]), [['读Claude额度', '/p', false]], '打开时读一次')
  ctx.每[0]()
  assert.deepEqual(发们.map(b => !!b.只看存的), [false, true], '之后每分钟只看存的，不起程序')
  assert.equal(ctx.每[1], 60_000)
  ctx.设额度('codex', { 窗们: [{ 用: 75, 剩: 25, 分钟: 300, 重置: null }] })
  const 格 = ctx.一({ 家: 'codex', root: '/p' })
  assert.equal(格.props['data-level'], 'yellow')
  assert.match(JSON.stringify(格), /Codex 额度/)
  assert.match(JSON.stringify(格), /剩 25%/)
  assert.equal(格.children[1].children[0].props.家, 'codex', '后面是圆环')
})

test('新 Agent 共用顶栏额度入口，真实零额度和其他账号的查看方式可以同时显示', () => {
  const ctx = 页()
  ctx.react = {
    useState: v => [Array.isArray(v) ? ['codex', 'kimiCode', 'miniMaxCode', 'antigravity', 'pi', 'grok'] :
      v === false ? true : { 窗们: [{ 键: '5h', 剩: 0 }] }, () => {}],
    useEffect: () => {}, useRef: v => ({ current: v }), Fragment: 'F',
  }
  vm.runInContext('this.条 = BlueprintToolbarQuotas;', ctx)
  const [分组] = ctx.条({ root: '/p' }).children
  const 页面 = 分组.type(分组.props)
  const 内容 = JSON.stringify(页面)
  assert.match(内容, /剩 0%/)
  assert.match(内容, /MiniMax Code/)
  assert.match(内容, /Antigravity CLI 输入 \/usage/)
  assert.match(内容, /额度由所选模型的服务商提供/)
  assert.match(内容, /grok\.com\/dashboard\/usage/)
  assert.equal(页面.props['data-level'], 'red')
})

test('顶栏独立读取本机状态，旧响应不能把已关闭的额度加回来', async () => {
  const ctx = 页(), 请求们 = [], 监听 = new Map()
  let 开着 = [], effect
  ctx.react = { useState: () => [开着, update => { 开着 = typeof update === 'function' ? update(开着) : update }],
    useEffect: fn => { effect = fn }, Fragment: 'F' }
  ctx.setInterval = () => 1; ctx.clearInterval = () => {}
  ctx.window = {
    addEventListener: (name, fn) => 监听.set(name, fn),
    removeEventListener: name => 监听.delete(name),
  }
  ctx.fetch = url => new Promise(resolve => 请求们.push({ url, resolve }))
  vm.runInContext('this.条 = BlueprintToolbarQuotas;', ctx)
  const 显示 = root => ctx.条({ root }).children.map(x => x?.props?.家 || null)
  const 回 = (i, 开关, 就绪) => 请求们[i].resolve({ ok: true, json: async () => ({ ok: true, value: { 开关, 就绪 } }) })
  assert.deepEqual(显示('/旧项目'), [null, null])
  const 清理 = effect()
  const 较新 = 监听.get('blueprint-agents-changed')()
  assert.deepEqual(请求们.map(r => r.url), ['/studio/api/subagents/status', '/studio/api/subagents/status'])
  回(1, { codex: true, claudeCode: false }, { codex: true, claudeCode: true })
  await 较新
  回(0, { codex: false, claudeCode: true }, { codex: false, claudeCode: true })
  await new Promise(setImmediate)
  assert.deepEqual(显示('/另一个项目'), ['codex', null])
  const 再查 = 监听.get('focus')()
  回(2, { codex: true, claudeCode: true }, { codex: true, claudeCode: false })
  await 再查
  assert.deepEqual(显示('/另一个项目'), ['codex', null])
  清理()
  assert.equal(监听.size, 0)
})

// 11-28 用户：「这个条还是能点开吧，能看一下具体的信息」——点开的小面板。
test('顶栏额度点开的面板：每个窗口一行（按模型的带名字）、套餐和读到的时间、和别处共用；没读到说为什么', () => {
  const ctx = 页()
  vm.runInContext('this.面板 = 外额度面板;', ctx)
  const 远 = Date.now() + 3600_000
  const 文 = JSON.stringify(ctx.面板({ 家: 'claude', 谁: 'Claude Code', 额: { 窗们: [{ 用: 75, 剩: 25, 分钟: 300, 重置: 远 }, { 用: 7, 剩: 93, 分钟: 10080, 重置: 远 }, { 用: 6, 剩: 94, 分钟: 10080, 重置: 远, 名: 'Fable' }], 计划: 'max', 时: Date.now() } }))
  for (const 字 of ['5 小时', '一周', 'Fable 一周', '25%', '93%', '94%', '套餐 max', '读到的', '共用', '不是这个项目花的钱', '只算用这个模型的部分']) assert.ok(文.includes(字), 字)
  assert.match(文, /"data-level":"yellow"/, '快到底的那一行变色')
  const 空 = JSON.stringify(ctx.面板({ 家: 'codex', 谁: 'Codex', 额: null }))
  assert.match(空, /还没读到：Codex 节点跑一轮以后就有/)
  assert.match(空, /ChatGPT 账号/)
})

// 11-28 用户：「怎么还剩 92% 是这个颜色」——提醒是一周窗口的，5 小时圆环不该跟着黄。
test('额度颜色跟着各自的窗口：5 小时剩 92% 不黄，一周的提醒写明是一周', () => {
  const ctx = 页()
  ctx.react = { useState: v => [v, () => {}], useEffect() {}, useRef: v => ({ current: v }), useMemo: f => f(), Fragment: 'F' }
  vm.runInContext('this.一 = BlueprintToolbarQuota; this.面板 = 外额度面板; this.设额度 = (家, v) => { 外额度们[家] = v; };', ctx)
  const 远 = Date.now() + 3600_000
  const 额 = { 窗们: [{ 用: 8, 剩: 92, 分钟: 300, 重置: 远, 状态: 'allowed' }, { 用: 33, 剩: 67, 分钟: 10080, 重置: 远, 状态: 'allowed_warning' }], 计划: 'max', 用完了: false, 警告: true }
  ctx.设额度('claude', 额)
  assert.equal(ctx.一({ 家: 'claude', root: '/p' }).props['data-level'], undefined)
  const 文 = JSON.stringify(ctx.面板({ 家: 'claude', 谁: 'Claude Code', 额 }))
  assert.match(文, /一周窗口快到上限了/)
  assert.doesNotMatch(文, /5 小时窗口快到上限了/)
  assert.match(文, /"data-level":"yellow"},"children":\["67%"\]/)
})
