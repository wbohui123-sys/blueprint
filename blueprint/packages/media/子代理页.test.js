import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { Agent目录, Agent管理目录 } from '../defaults/src/外部agent/目录.js'

const source = readFileSync(new URL('../../../viewer/界面语言.js', import.meta.url), 'utf8').replace(/^export /gm, '') + '\n' + readFileSync(new URL('./子代理页.js', import.meta.url), 'utf8')
const tick = () => new Promise(setImmediate)
const clone = value => JSON.parse(JSON.stringify(value))
const catalog = { codex: { 模型们: [
  { id: 'gpt-6.1-sol', 名字: 'GPT-6.1-Sol', 默认档: 'low', 档们: ['low', 'max'] },
  { id: 'gpt-6-astra', 名字: 'GPT-6-Astra', 默认档: 'medium', 档们: ['low', 'medium'] },
], 当前: { model: 'gpt-6.1-sol', effort: 'max' } }, claudeCode: { 模型们: [{ id: 'sonnet', 名字: 'Sonnet' }], 档们: ['low', 'high'],
  设置: { model: '', effort: '' }, 当前: { model: 'claude-sonnet-4-6', effort: 'high' } } }
const acpCatalog = {
  antigravity: { 模型们: [{ id: 'gemini-pro', 名字: 'Gemini Pro', 档们: ['low', 'high'] },
    { id: 'gemini-flash', 名字: 'Gemini Flash', 档们: ['low', 'high'] }], 当前: { model: 'gemini-pro', effort: 'high' } },
  pi: { 模型们: [{ id: 'vendor/model', 名字: 'Pi Model', 档们: ['off', 'high'] },
    { id: 'vendor/another', 名字: 'Another Pi Model', 档们: ['off', 'high'] }], 当前: { model: 'vendor/model', effort: 'off' } },
}
const globalCatalog = { groups: [{ id: 'deepseek', models: [
  { id: 'flash', name: 'Flash', reasoning: { efforts: [{ id: 'high' }] } },
  { id: 'pro', name: 'Pro', reasoning: { efforts: [{ id: 'low' }, { id: 'high' }] } },
] }] }
const initial = () => ({ 开关: { dsh: true, ...Object.fromEntries(Agent目录.filter(项 => 项.类型).map(项 => [项.key, false])), codex: true },
  模型: { codex: { model: 'gpt-6.1-sol', effort: 'max' }, claudeCode: { model: '', effort: '' } },
  偏好: { dsh: '程序', codex: '视觉', claudeCode: '设计' }, 全局模型: { provider: 'deepseek', model: 'flash', reasoningEffort: 'high' },
  检查: Object.fromEntries(['codex', 'claudeCode'].map(key => [key, { 程序: { 在: true }, 登录: true, 说明: '已登录' }])),
  测试: { codex: { 通过: true }, claudeCode: { 通过: true } } })
const walk = tree => !tree || typeof tree !== 'object' ? [] : [tree, ...(tree.children || []).flat(Infinity).flatMap(walk)]
const textOf = tree => !tree ? '' : typeof tree === 'object' ? (tree.children || []).flat(Infinity).map(textOf).join(' ') : String(tree)
const 详情Of = 行 => 行.children.find(node => node?.props.className === 'bpa-detail')

function fixture(storage = new Map(), states = new Map([['project', initial()], ['defaults', initial()]])) {
  const calls = [], pendingModels = [], pendingTries = [], pendingChecks = [], scrolled = []
  const intervals = []
  let holdModels = false, holdTries = false, holdChecks = false, failModels = false, failSave = false, failModelApply = false
  let magpie = { 已连接: false, 已安装: false, 模型们: [] }, magpieOn = true
  let dshModels = globalCatalog
  const context = vm.createContext({
    window: new EventTarget(), Event, AbortSignal,
    document: { getElementById: id => ({ scrollIntoView: () => scrolled.push(id) }) },
    Agent管理目录,
    sessionStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    setInterval(callback, interval) {
      intervals.push(interval)
      return setInterval(callback, interval).unref()
    },
    clearInterval,
    h: (type, props, ...children) => ({ type, props: props || {}, children }),
    fetch: async (url, options = {}) => {
      const body = options.body ? JSON.parse(options.body) : undefined
      calls.push({ url, body })
      let value
      if (url.split('?')[0].endsWith('/magpie') || url.endsWith('/magpie/connect') || url.endsWith('/magpie/switch')) {
        if (url.endsWith('/magpie/switch')) {
          if (body.on && (!magpie.已连接 || magpie.目录失败 || !magpie.模型们.length)) {
            return { json: async () => ({ ok: false, message: 'Magpie 不可用', value: { ...clone(magpie), 已启用: magpieOn } }) }
          }
          magpieOn = body.on
        }
        value = { ...clone(magpie), 已启用: magpieOn }
      }
      else if (url.split('?')[0].endsWith('/models')) {
        const params = new URL(url, 'http://local').searchParams
        assert.equal(params.get('refresh'), '1', '每次打开都让后台重查（11-25）')
        const key = params.get('agent')
        if (holdModels) value = await new Promise((resolve, reject) => pendingModels.push({ resolve, reject }))
        else if (failModels) throw new Error('模型服务暂时不可用')
        else value = key ? { [key]: clone(acpCatalog[key]) } : clone(catalog)
      } else if (url.endsWith('/rpc')) value = clone({ ...dshModels, default: states.get('defaults').DSH默认模型 || initial().全局模型 })
      else if (url.endsWith('/connections/default')) {
        if (failSave) return { json: async () => ({ ok: false, message: '保存失败，请重试' }) }
        value = clone(body)
        states.set('defaults', { ...states.get('defaults'), DSH默认模型: value })
      }
      else {
        const session = body?.session || new URL(url, 'http://local').searchParams.get('session') || 'defaults'
        value = clone(states.get(session) || initial())
        value.开关 = clone((states.get('defaults') || initial()).开关)
        value.共享能力 = clone(states.get('defaults')?.共享能力 || {})
        value.常驻 = clone(states.get('defaults')?.常驻 || {})
        if (url.endsWith('/switch') && body?.key === '共享能力') {
          value.共享能力[body.agent] = body.on
          states.set('defaults', { ...states.get('defaults'), 共享能力: clone(value.共享能力) })
        }
        if (url.endsWith('/switch') && body?.key === '常驻') {
          if (failSave) return { json: async () => ({ ok: false, message: '保存失败，请重试' }) }
          if (body.on) value.常驻[body.agent] = true
          else delete value.常驻[body.agent]
          states.set('defaults', { ...states.get('defaults'), 常驻: clone(value.常驻) })
        }
        value.就绪 = Object.fromEntries(Agent目录.filter(item => item.类型).map(({ key, 驱动 }) => {
          const 检查 = value.检查?.[key]
          return [key, 检查?.程序?.在 === true && (检查.登录 === true || (驱动 === 'ACP' && 检查.登录 == null)) && value.测试?.[key]?.通过 === true]
        }))
        if (url.endsWith('/check') && body?.key === 'antigravity' && value.拒绝检测) {
          return { json: async () => ({ ok: false, message: '没有这家 Agent' }) }
        }
        if (url.endsWith('/check') && holdChecks) value = await new Promise(resolve => pendingChecks.push(() => resolve(value)))
        if (url.endsWith('/try') && holdTries) value = await new Promise(resolve => pendingTries.push(() => resolve(value)))
        if (url.endsWith('/save') || url.endsWith('/defaults')) {
          if (failSave) return { json: async () => ({ ok: false, message: '保存失败，请重试' }) }
          const { session: _, 改动, ...settings } = body
          if (failModelApply && settings.全局模型) {
            states.set(session, { ...states.get(session), 全局模型: settings.全局模型 })
            return { json: async () => ({ ok: false, message: '模型已保存，但已有会话没有更新' }) }
          }
          value = { ...value, ...settings, ...Object.fromEntries(['开关', '模型', '偏好'].map(key => [key, { ...value[key], ...改动[key] }])) }
          if (!value.开关.codex && !value.开关.claudeCode) value.开关.dsh = true
          if (url.endsWith('/save')) {
            if (Object.hasOwn(value, '新建默认一致')) value.新建默认一致 = true
            states.set('defaults', { ...clone(states.get('defaults') || initial()), 开关: clone(value.开关), 模型: clone(value.模型), 偏好: clone(value.偏好) })
            states.set(session, { ...clone(value), 开关: clone(states.get(session).开关) })
          } else {
            states.set(session, clone(value))
          }
        }
      }
      return { json: async () => ({ ok: true, value }) }
    },
  })
  vm.runInContext(source + '\nthis.Page = 子代理页; this.Source = Magpie连接;', context)
  function mount(props = { sessionId: 'project' }, withApi = false) {
    const hooks = []; let cursor = 0, effects = []
    const React = {
      useSyncExternalStore: (subscribe, read) => read(),
      useId: () => 'shared-tools-description',
      Fragment: 'Fragment',
      useState(initial) {
        const index = cursor++
        if (!(index in hooks)) hooks[index] = { value: typeof initial === 'function' ? initial() : initial }
        return [hooks[index].value, next => { hooks[index].value = typeof next === 'function' ? next(hooks[index].value) : next }]
      },
      useRef(initial) { const index = cursor++; return hooks[index] ||= { current: initial } },
      useEffect(effect, deps) {
        const index = cursor++, previous = hooks[index]
        if (!previous || deps.some((value, offset) => !Object.is(value, previous.deps[offset]))) {
          hooks[index] = { deps, cleanup: previous?.cleanup }
          effects.push(() => { hooks[index].cleanup?.(); hooks[index].cleanup = effect() })
        }
      },
    }
    const render = () => {
      context.React = React; cursor = 0; effects = []
      const agent = context.Page(props)
      const tree = withApi ? { type: 'fixture', props: {}, children: [agent, context.Source({ active: true })] } : agent
      effects.forEach(effect => effect())
      return tree
    }
    const find = predicate => walk(render()).find(predicate)
    const control = label => find(node => node.props['aria-label'] === label)
    const 添加 = () => find(node => node.props.className === 'bpa-add').props.onClick()
    const save = () => find(node => node.type === 'button' && /保存/.test(textOf(node)))
      render()
    return { props, render, control, 添加, save, text: () => textOf(render()),
      unmount: () => hooks.forEach(hook => hook.cleanup?.()) }
  }
  return { mount, calls, states, storage, pendingModels, pendingTries, pendingChecks, scrolled,
    magpie: value => { magpie = { 适配执行者: ['codex', 'claudeCode', 'pi'], ...value } },
    dshModels: value => { dshModels = { groups: [...globalCatalog.groups, ...value] } },
    intervals, focus: () => context.window.dispatchEvent(new Event('focus')),
    failModelApply: value => { failModelApply = value },
    holdChecks: value => { holdChecks = value }, holdModels: value => { holdModels = value }, holdTries: value => { holdTries = value }, failModels: value => { failModels = value }, failSave: value => { failSave = value } }
}

test('API 页展示 Magpie 和三种独立的会员账号入口', () => {
  const 媒体源码 = readFileSync(new URL('./媒体页.js', import.meta.url), 'utf8');
  const 开始 = 媒体源码.indexOf('    function 会员卡('), 结束 = 媒体源码.indexOf('//#子代理页', 开始);
  let 状态下标 = 0;
  const context = vm.createContext({
    React: { Fragment: 'Fragment', useState: 初 => [状态下标++ === 0 ? { providers: [], quick: [] } : 初], useEffect() {}, useRef() {} },
    h: (type, props, ...children) => ({ type, props: props || {}, children }),
    译: text => text, use界面语言: () => 'zh', 媒体类们: () => [], Magpie连接: 'Magpie连接',
  });
  const 页 = vm.runInContext(媒体源码.slice(开始, 结束) + '\n媒体页({ active: true });', context);
  assert.ok(walk(页).some(node => node.type === 'h3' && textOf(node) === '共享模型来源'));
  assert.equal(walk(页).find(node => node.type === 'Magpie连接')?.props.active, true);
  const 区 = walk(页).find(node => node.type?.name === '会员区')
  const 卡片 = walk(区.type(区.props)).filter(node => node.type?.name === '会员卡')
  assert.deepEqual(卡片.map(item => item.props.id), ['kling-cn', 'kling-global', 'jimeng-cn'])
  assert.equal(区.type({...区.props, 搜词:'seedance'}).children[1].children[0][0].props.id, 'jimeng-cn')
});

test('即梦卡片先填写单次上限，再授权，已连接后能修改或断开', async () => {
  const source = readFileSync(new URL('./媒体页.js', import.meta.url), 'utf8')
  const states = [], calls = []
  let index, effect
  const context = vm.createContext({
    React: {
      useState(value) {
        const i = index++
        if (!(i in states)) states[i] = value
        return [states[i], next => { states[i] = typeof next === 'function' ? next(states[i]) : next }]
      },
      useEffect(fn) { effect = fn },
    },
    h: (type, props, ...children) => ({type, props:props || {}, children}),
    译: text => text, 地区: () => 'zh-CN',
    接口发: async (path, body) => {
      calls.push({path,...body})
      return {id:body.id, connected:body.action === 'login', models:['seedance'], count:1, updated:Date.now()}
    },
  })
  const card = vm.runInContext(source.slice(source.indexOf('    function 会员卡('),source.indexOf('    function 会员区(')) + '\n会员卡',context)
  const render = () => { index=0; return walk(card({id:'jimeng-cn',名称:'即梦',active:true})) }
  const button = name => render().find(node=>node.type==='button' && textOf(node)===name)
  render().find(node=>node.type==='button').props.onClick()
  effect()
  await tick()
  assert.equal(button('登录并授权').props.disabled,true)
  render().find(node=>node.type==='input').props.onChange({target:{value:'40'}})
  assert.equal(button('登录并授权').props.disabled,false)
  await button('登录并授权').props.onClick()
  assert.deepEqual(calls.at(-1),{path:'membership',id:'jimeng-cn',action:'login',ceiling:40})
  assert.ok(button('断开并退出') && button('保存上限'))
})

test('Magpie 整条可独立展开，已连接时启停与窗口聚焦会更新模型', async () => {
  const 设置 = initial(), 模型 = { id: 'magpie:group/design', 名字: 'Design', 来源: 'magpie' }
  设置.模型.claudeCode.model = 模型.id
  设置.开关.claudeCode = true
  设置.测试.claudeCode = { 通过: true, model: 模型.id }
  设置.检查.claudeCode.登录 = false
  const f = fixture(new Map(), new Map([['project', 设置], ['defaults', 设置]]))
  f.magpie({ 已安装: true, 已连接: true, 模型们: [模型] })
  const page = f.mount(undefined, true)
  await tick()
  page.control('Claude Code 的设置').props.onClick()
  const 模型在 = () => walk(page.control('Claude Code用的模型')).some(node => node.type === 'optgroup' && node.props.label === 'Magpie')
  assert.ok(模型在())
  assert.equal(page.control('连接 Magpie'), undefined)
  const 开关 = () => page.control('使用 Magpie')
  const 横条 = () => page.control('Magpie 的设置')
  const 行 = () => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 'Magpie')
  assert.doesNotMatch(textOf(行()), /刷新/)
  const 详情 = () => 详情Of(行())
  const [横条按钮, 启用按钮] = 行().children[0].children
  assert.equal(横条按钮.props['aria-label'], 'Magpie 的设置')
  assert.equal(启用按钮.props['aria-label'], '使用 Magpie')
  assert.equal(详情().props.hidden, true)
  横条().props.onClick()
  assert.equal(详情().props.hidden, false)
  assert.deepEqual(walk(详情()).filter(node => node.props.role === 'listitem').map(node => node.props['data-passed']), ['', '', ''])
  横条().props.onClick()
  assert.equal(详情().props.hidden, true)
  assert.equal(开关().props.role, 'switch')
  assert.equal(开关().props['aria-checked'], true)
  开关().props.onClick(); await tick()
  assert.equal(开关().props['aria-checked'], false)
  assert.equal(详情().props.hidden, true)
  assert.equal(模型在(), false)
  assert.match(page.text(), /已停用/)
  开关().props.onClick(); await tick()
  assert.equal(开关().props['aria-checked'], true)
  assert.ok(模型在())
  f.magpie({ 已安装: true, 已连接: false, 模型们: [] })
  const 查Magpie的请求 = () => f.calls.filter(项 => 项.url.startsWith('/studio/api/subagents/magpie')).map(项 => 项.url)
  f.focus()
  await tick()
  assert.deepEqual(f.intervals, [])
  assert.equal(开关().props.disabled, false)
  assert.equal(开关().props['aria-checked'], false)
  assert.equal(模型在(), false)
  assert.match(page.text(), /已安装，未连接/)
  开关().props.onClick()
  assert.equal(详情().props.hidden, false)
  f.magpie({ 已安装: true, 已连接: true, 模型们: [模型] })
  page.control('连接 Magpie').props.onClick()
  await tick()
  assert.ok(模型在())
  assert.match(page.text(), /测试通过/)
  assert.doesNotMatch(page.text(), /已安装，未连接/)
  assert.deepEqual(查Magpie的请求(), [
    '/studio/api/subagents/magpie?refresh=1',
    '/studio/api/subagents/magpie/switch',
    '/studio/api/subagents/magpie/switch',
    '/studio/api/subagents/magpie?refresh=1',
    '/studio/api/subagents/magpie/connect',
  ])
  page.unmount()
})

test('Magpie 未就绪时开关打开连接步骤，目录刷新和启用失败在展开区反馈', async () => {
  const f = fixture(), page = f.mount(undefined, true)
  await tick()
  const 开关 = () => page.control('使用 Magpie')
  const 横条 = () => page.control('Magpie 的设置')
  const 行 = () => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 'Magpie')
  const 详情 = () => 详情Of(行())
  const 已通过 = () => walk(详情()).filter(node => node.props.role === 'listitem').map(node => node.props['data-passed'] === '')
  assert.equal(开关().props.disabled, false)
  assert.equal(开关().props['aria-checked'], false)
  assert.deepEqual(walk(行().children[0]).filter(node => node.type === 'button' || node.type === 'a')
    .map(node => node.props['aria-label']), ['Magpie 的设置', '使用 Magpie'])
  assert.equal(详情().props.hidden, true)
  开关().props.onClick()
  assert.equal(详情().props.hidden, false)
  assert.equal(开关().props['aria-controls'], 横条().props['aria-controls'])
  assert.deepEqual(已通过(), [false, false, false])
  assert.ok(walk(详情()).some(node => node.props.href === 'https://usemagpie.ai/'))
  assert.ok(walk(详情()).some(node => node.props['aria-label'] === '连接 Magpie'))
  assert.equal(f.calls.some(call => call.url.endsWith('/switch') || call.url.endsWith('/connect')), false)
  for (const 状态 of [{ 已连接: true, 已安装: true, 模型们: [] }, { 已连接: true, 已安装: true, 模型们: [], 目录失败: true }]) {
    f.magpie(状态); f.focus(); await tick()
    assert.equal(开关().props.disabled, false)
    assert.equal(开关().props['aria-checked'], false)
    assert.deepEqual(已通过(), [true, true, false])
  }
  f.magpie({ 已连接: true, 已安装: true, 模型们: [{ id: 'magpie:group/test' }] })
  const 请求数 = f.calls.length
  walk(详情()).find(node => node.type === 'button' && textOf(node) === '刷新状态').props.onClick()
  await tick()
  assert.ok(f.calls.slice(请求数).some(call => call.url.endsWith('/magpie?refresh=1') && !call.body))
  assert.deepEqual(已通过(), [true, true, true])
  assert.equal(开关().props.disabled, false)
  开关().props.onClick(); await tick()
  assert.equal(开关().props['aria-checked'], false)
  assert.equal(开关().props.disabled, false)
  横条().props.onClick()
  assert.equal(详情().props.hidden, true)
  f.magpie({ 已连接: false, 已安装: true, 模型们: [] })
  开关().props.onClick(); await tick()
  assert.equal(开关().props.disabled, false)
  assert.equal(开关().props['aria-checked'], false)
  assert.equal(详情().props.hidden, false)
  assert.deepEqual(已通过(), [true, false, false])
  assert.ok(page.control('连接 Magpie'))
  assert.match(textOf(walk(详情()).find(node => node.props.role === 'alert')), /Magpie 不可用/)
  page.unmount()
})

test('Magpie 未运行可照常选原生模型，连接后只在已适配的菜单显示，断开后可切回', async () => {
  const f = fixture()
  const 设置 = f.states.get('project')
  Object.assign(f.states.get('defaults').开关, { claudeCode: true, pi: true, antigravity: true })
  设置.检查.pi = { 程序: { 在: true }, 登录: false }
  设置.检查.antigravity = { 程序: { 在: true }, 登录: true }
  const page = f.mount(undefined, true)
  await tick()
  page.control('Magpie 的设置').props.onClick()
  page.control('Claude Code 的设置').props.onClick()
  page.control('Pi 的设置').props.onClick()
  page.control('Google Antigravity 的设置').props.onClick()
  assert.match(page.text(), /未连接/)
  assert.ok(walk(page.render()).some(node => node.type === 'a' && node.props.href === 'https://usemagpie.ai/'))
  const 分组 = label => walk(page.control(label)).find(node => node.type === 'optgroup' && node.props.label === 'Magpie')
  const DSH模型下拉 = '新节点的建议模型'
  assert.equal(分组('Claude Code用的模型'), undefined)
  const 模型 = { id: 'magpie:deepseek/chat', 名字: 'DeepSeek Chat', 档们: ['high'], 来源: 'magpie' }
  f.magpie({ 已连接: false, 已安装: true, 模型们: [], 连接问题: 'not-ready' })
  page.control('连接 Magpie').props.onClick()
  await tick()
  assert.match(page.text(), /已安装，未连接/)
  assert.match(page.text(), /还没连上/)
  assert.equal(walk(page.render()).some(node => node.type === 'a' && node.props.href === 'https://usemagpie.ai/'), false)
  assert.deepEqual(f.calls.findLast(项 => 项.url.endsWith('/magpie/connect')).body, {})
  f.magpie({ 已连接: true, 已安装: true, 模型们: [模型] })
  f.dshModels([{ id: 'blueprint-magpie', models: [{ id: 'deepseek/chat', name: 'DeepSeek Chat' }] }])
  page.control('连接 Magpie').props.onClick()
  page.render()
  await tick()
  for (const agent of ['Claude Code', 'Codex', 'Pi']) {
    assert.deepEqual(分组(agent + '用的模型').children.flat().map(选项 => 选项.props.value), [模型.id])
    assert.equal(page.control(agent + '用的模型').props.disabled, false)
  }
  assert.equal(分组('Google Antigravity用的模型'), undefined)
  page.control('DeepSeek Harness 的设置').props.onClick()
  await tick()
  assert.equal(分组(DSH模型下拉).children.flat()[0].props.value, 'blueprint-magpie|deepseek/chat')
  const DSH行 = () => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 'DeepSeek Harness')
  const DSH摘要 = () => textOf(DSH行().children[0])
  page.control(DSH模型下拉).props.onChange({ target: { value: 'blueprint-magpie|deepseek/chat' } })
  await tick()
  assert.match(DSH摘要(), /DeepSeek Chat/)
  page.control('Claude Code用的模型').props.onChange({ target: { value: 模型.id } })
  await tick()
  assert.equal(f.states.get('project').模型.claudeCode.model, 模型.id)
  f.magpie({ 已连接: false, 已安装: true, 模型们: [] })
  f.focus()
  page.render()
  await tick()
  assert.equal(分组('Claude Code用的模型'), undefined)
  assert.deepEqual(分组(DSH模型下拉).children.flat().map(选项 => [选项.props.value, 选项.props.disabled]), [['blueprint-magpie|deepseek/chat', true]])
  assert.match(DSH摘要(), /DeepSeek Chat|deepseek\/chat/)
  assert.match(page.text(), /此 Magpie 模型暂不可用/)
  const Claude模型 = page.control('Claude Code用的模型')
  assert.ok(walk(Claude模型).filter(节点 => 节点.type === 'option').every(节点 => 节点.props.value))
  const 恢复 = walk(page.render()).find(节点 => 节点.type === 'button' && textOf(节点) === '恢复为 Agent 默认')
  assert.ok(恢复)
  恢复.props.onClick()
  await tick()
  assert.equal(f.states.get('project').模型.claudeCode.model, '')
})

test('Codex 已开但只测过原生模型时，明确显示所选 Magpie 模型待检测', async () => {
  const f = fixture(), 模型 = { id: 'magpie:codex/gpt-test', 名字: 'GPT Test', 来源: 'magpie' }
  const 设置 = f.states.get('project')
  设置.模型.codex = { model: 模型.id, effort: '' }
  设置.测试.codex = { 通过: true, model: 'gpt-test' }
  f.magpie({ 已连接: true, 已安装: true, 模型们: [模型] })
  const page = f.mount()
  await tick()
  page.control('Codex 的设置').props.onClick()
  const Codex = () => walk(page.render()).find(行 => 行.type === 'section' && 行.props['aria-label'] === 'Codex')
  const 灯 = () => walk(Codex()).filter(项 => 项.props.className === 'bpa-checkpoint')
  assert.match(textOf(Codex()), /模型待测试/)
  assert.doesNotMatch(textOf(Codex()), /暂不可用/)
  assert.deepEqual(灯().map(项 => textOf(项).trim()), ['已安装', '原生账号：已登录', '测试通过'])
  assert.ok(灯().every(项 => 项.props['data-passed'] === ''))
  await walk(Codex()).find(项 => 项.type === 'button' && textOf(项) === '检测').props.onClick()
  assert.deepEqual(f.calls.findLast(请求 => 请求.url.endsWith('/try')).body,
    { key: 'codex', session: 'project', model: '', effort: '' })
  await walk(Codex()).find(项 => 项.type === 'button' && textOf(项) === '检测模型').props.onClick()
  assert.deepEqual(f.calls.findLast(请求 => 请求.url.endsWith('/try')).body,
    { key: 'codex', session: 'project', model: 模型.id, effort: '' })
  设置.原生测试 = { codex: 设置.测试.codex }
  设置.测试.codex = { 通过: true, model: 模型.id }
  await walk(Codex()).find(项 => 项.type === 'button' && textOf(项) === '检测模型').props.onClick()
  assert.equal(page.control('允许 Blueprint 把活交给 Codex').props['aria-checked'], true)
  assert.ok(灯().every(项 => 项.props['data-passed'] === ''))
  assert.match(textOf(Codex()), /模型测试通过/)
  page.unmount()
})

test('通过检测的 Codex 在 Magpie 停用时也能关掉再打开', async () => {
  const f = fixture(), 设置 = f.states.get('defaults');
  const model = 'magpie:codex/gpt-test';
  设置.模型.codex = { model, effort: '' };
  设置.测试.codex = { model, 通过: true };
  设置.原生测试 = { codex: { model: 'gpt-6.1-sol', 通过: true } };
  设置.可启用 = { codex: true };
  f.magpie({ 已连接: true, 已安装: true, 模型们: [{ id: model }] });
  const page = f.mount({ 系统设置: true }, true);
  await tick();
  page.control('使用 Magpie').props.onClick();
  await tick();
  const Codex = () => page.control('允许 Blueprint 把活交给 Codex');
  Codex().props.onClick();
  await tick();
  assert.equal(Codex(), undefined);
  page.添加();
  await page.control('启用 Codex').props.onClick();
  await tick();
  assert.equal(Codex().props['aria-checked'], true);
  assert.equal(page.control('使用 Magpie').props['aria-checked'], false);
  assert.deepEqual(f.calls.filter(call => call.url.endsWith('/defaults')).map(call => call.body.改动), [
    { 开关: { codex: false }, 模型: {} }, { 开关: { codex: true }, 模型: {} },
  ]);
  const 卡 = () => walk(page.render().children[0]).find(node => node.type === 'section' && node.props['aria-label'] === 'Codex');
  assert.ok(!walk(page.render().children[0]).some(node => node.props['aria-label'] === '使用 Magpie'));
  assert.match(textOf(卡().children[0]), /Codex/);
  page.control('Codex 的设置').props.onClick();
  const 详情 = 详情Of(卡());
  const 进度 = walk(详情).find(node => node.props.role === 'list');
  assert.doesNotMatch(textOf(进度), /Magpie/);
  assert.match(textOf(进度), /原生账号：已登录.*测试通过/);
  assert.match(textOf(详情), /此 Magpie 模型暂不可用/);
  page.unmount();
});

test('共享工具在各外部 Agent 的详情里独立设置，并显示用途', async () => {
  const f = fixture()
  f.states.get('defaults').开关.claudeCode = true
  const page = f.mount(); await tick()
  const 行 = label => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === label)
  const 共享行 = label => walk(行(label)).find(node => node.props.className === 'bpa-share')
  const 开关 = label => walk(共享行(label)).find(node => node.props.role === 'switch')
  assert.equal(共享行('DeepSeek Harness'), undefined)
  page.control('Codex 的设置').props.onClick()
  page.control('Claude Code 的设置').props.onClick()
  assert.match(textOf(共享行('Codex')), /分工、纸条和媒体工具/)
  开关('Codex').props.onClick(); await tick()
  assert.deepEqual(f.calls.findLast(x => x.url.endsWith('/switch')).body,
    { session: 'project', key: '共享能力', agent: 'codex', on: false })
  assert.equal(开关('Codex').props['aria-checked'], false)
  assert.equal(开关('Claude Code').props['aria-checked'], true)
  assert.notEqual(开关('Codex').props['aria-describedby'], 开关('Claude Code').props['aria-describedby'])
})

test('首次明确显示加载状态；重新打开和刷新页面直接显示完整旧目录，刷新失败仍保留', async () => {
  const f = fixture(); f.holdModels(true)
  const first = f.mount(); await tick()
  assert.match(first.text(), /正在加载模型列表/)
  assert.equal(first.control('Codex用的模型').props.disabled, true)
  f.pendingModels.shift().resolve(clone(catalog)); await tick()
  assert.equal(first.control('Codex用的模型').children.flat().length, 2)
  first.unmount()
  const second = f.mount()
  assert.equal(second.control('Codex用的模型'), undefined, '先等本机启用名单返回')
  await tick()
  assert.equal(second.control('Codex用的模型').children.flat().length, 2, '模型刷新返回前沿用缓存目录')
  await tick(); f.pendingModels.shift().reject(new Error('暂时断网')); await tick()
  assert.equal(second.control('Codex用的模型').children.flat().length, 2)
  assert.equal(second.control('Codex用的模型').props.disabled, false)
  assert.match(second.text(), /仍显示上次的列表/)
  second.unmount()
  const reload = fixture(f.storage); reload.holdModels(true)
  const restored = reload.mount()
  await tick()
  assert.equal(restored.control('Codex用的模型').children.flat().length, 2)
  restored.unmount(); reload.pendingModels.shift().resolve(clone(catalog)); await tick()
})

test('开关和默认模型即改即存，Agent 管理页没有选择偏好', async () => {
  const f = fixture(), page = f.mount(); await tick()
  assert.equal(page.save(), undefined, '页上没有保存按钮')
  const codexCard = () => walk(page.render()).find(node => node.props['aria-label'] === 'Codex')
  const claudeCard = walk(page.render()).find(node => node.props['aria-label'] === 'Claude Code')
  const statusText = card => textOf(walk(card).find(node => node.props.className === 'bpa-switch-status'))
  assert.equal(statusText(codexCard()), 'GPT-6.1-Sol')
  assert.equal(claudeCard, undefined, '检测通过但未启用的 Agent 留在目录')
  page.control('允许 Blueprint 把活交给 DSH agent').props.onClick(); await tick()
  assert.equal(f.states.get('defaults').开关.dsh, false, '在项目里拨动开关也写进本机设置')
  page.control('Codex用的模型').props.onChange({ target: { value: 'gpt-6-astra' } }); await tick()
  assert.deepEqual(f.states.get('project').模型.codex, { model: 'gpt-6-astra', effort: 'medium' })
  page.control('新节点的建议模型').props.onChange({ target: { value: 'deepseek|pro' } }); await tick()
  assert.equal(f.states.get('project').全局模型.model, 'pro')
  const 存了 = () => f.calls.filter(call => call.url.endsWith('/save')).length
  assert.equal(存了(), 3)
  assert.doesNotMatch(page.text(), /选择偏好/)
  assert.ok(walk(page.render()).every(node => node.type !== 'textarea'))
  assert.deepEqual(f.states.get('project').偏好, initial().偏好)
  assert.equal(f.calls.filter(call => call.url.endsWith('/save')).every(call => !('偏好' in call.body.改动)), true)
  const codex = walk(page.render()).find(node => node.props['aria-label'] === 'Codex')
  await walk(codex).find(node => node.type === 'button' && textOf(node) === '检测').props.onClick(); await tick()
  assert.equal(存了(), 3, '检测不存')
  assert.match(page.text(), /已保存/); assert.doesNotMatch(page.text(), /未保存/)
  assert.doesNotMatch(page.text(), /离开输入框|派活的节点照这段话|三盏灯都亮了才能改|都通过了|程序和登录都好了|跟图纸顶上的全局模型/)
  page.unmount()
})

test('存不进去：回到存着的那份，页顶说原因', async () => {
  const f = fixture(), page = f.mount(); await tick()
  f.failSave(true)
  page.control('允许 Blueprint 把活交给 DSH agent').props.onClick(); await tick()
  assert.equal(f.states.get('defaults').开关.dsh, true)
  assert.equal(page.control('允许 Blueprint 把活交给 DSH agent').props['aria-checked'], true, '开关回到存着的样子，不停在没存进去的位置')
  assert.match(page.text(), /保存失败，请重试/)
  f.failSave(false)
  page.control('允许 Blueprint 把活交给 DSH agent').props.onClick(); await tick()
  assert.equal(f.states.get('defaults').开关.dsh, false)
  assert.doesNotMatch(page.text(), /保存失败/)
  page.unmount()
})

test('DSH 项目模型已保存但会话更新失败时，显示已保存的模型和错误', async () => {
  const f = fixture(), page = f.mount(); await tick()
  f.failModelApply(true)
  const 下拉 = () => page.control('新节点的建议模型')
  下拉().props.onChange({ target: { value: 'deepseek|pro' } }); await tick()
  assert.equal(下拉().props.value, 'deepseek|pro')
  assert.match(page.text(), /已有会话没有更新/)
  page.unmount()
})

test('主页设置保存本机开关和新建默认模型，已有项目只同步开关', async () => {
  const f = fixture(), props = { 系统设置: true }, page = f.mount(props); await tick()
  page.control('允许 Blueprint 把活交给 DSH agent').props.onClick(); await tick()
  page.control('Codex用的模型').props.onChange({ target: { value: 'gpt-6-astra' } }); await tick()
  assert.equal(f.states.get('defaults').开关.dsh, false)
  assert.deepEqual(f.states.get('defaults').模型.codex, { model: 'gpt-6-astra', effort: 'medium' })
  assert.deepEqual(f.states.get('project'), initial(), '已有项目不跟着改')
  const project = f.mount(); await tick()
  assert.equal(project.control('允许 Blueprint 把活交给 DSH agent').props['aria-checked'], false)
  assert.equal(project.control('Codex用的模型').props.value, initial().模型.codex.model)
  project.unmount()
  page.unmount()
  for (const reopened of [f.mount(props), fixture(new Map(), f.states).mount(props)]) {
    await tick()
    assert.equal(reopened.control('Codex用的模型').props.value, 'gpt-6-astra')
    assert.equal(reopened.control('Codex的思考程度').props.value, 'medium')
    reopened.unmount()
  }
  assert.equal(f.calls.some(call => call.url.endsWith('/save')), false)
})

test('系统设置可选择 DSH 的模型和思考档，保存到新项目默认并在重开时读回', async () => {
  const f = fixture(), props = { 系统设置: true }, page = f.mount(props)
  await tick()
  page.control('DeepSeek Harness 的设置').props.onClick()
  const 模型 = () => page.control('DSH 直接对话的默认模型')
  const 思考 = () => page.control('DSH agent 的思考程度')
  assert.equal(模型().props.disabled, false)
  assert.equal(模型().props.value, 'deepseek|flash')
  assert.equal(思考().props.value, 'high')
  模型().props.onChange({ target: { value: 'deepseek|pro' } }); await tick()
  assert.equal(模型().props.value, 'deepseek|pro')
  assert.equal(思考().props.value, 'high')
  思考().props.onChange({ target: { value: 'low' } }); await tick()
  assert.equal(思考().props.value, 'low')
  f.failSave(true)
  思考().props.onChange({ target: { value: 'high' } }); await tick()
  assert.equal(思考().props.value, 'low')
  assert.match(page.text(), /保存失败，请重试/)
  f.failSave(false)
  思考().props.onChange({ target: { value: '' } }); await tick()
  assert.equal(思考().props.value, '')
  assert.deepEqual(f.states.get('defaults').DSH默认模型, { provider: 'deepseek', model: 'pro' })
  assert.deepEqual(f.states.get('project'), initial())
  assert.equal(f.calls.filter(call => call.url.endsWith('/connections/default')).length, 4)
  assert.equal(f.calls.some(call => call.url.endsWith('/save') || call.url.endsWith('/defaults')), false)
  page.unmount()

  const reopened = fixture(new Map(), f.states).mount(props)
  await tick()
  assert.equal(reopened.control('DSH 直接对话的默认模型').props.value, 'deepseek|pro')
  assert.equal(reopened.control('DSH agent 的思考程度').props.value, '')
  reopened.unmount()
})

test('检测返回前切换项目，旧响应不能覆盖新项目的设置或编辑状态', async () => {
  const f = fixture(), page = f.mount(); await tick()
  f.holdTries(true)
  const codex = walk(page.render()).find(node => node.props['aria-label'] === 'Codex')
  const checking = walk(codex).find(node => node.type === 'button' && textOf(node) === '检测').props.onClick()
  await tick()
  const 另一个项目 = initial()
  另一个项目.模型.codex.effort = 'low'
  f.states.set('other-project', 另一个项目)
  page.props.sessionId = 'other-project'; page.render(); await tick()
  f.pendingTries.shift()(); await checking; await tick()
  assert.equal(page.control('Codex的思考程度').props.value, 'low')
  assert.equal(f.calls.some(call => call.url.endsWith('/save')), false)
  page.unmount()
})

test('存下的模型不能被较晚返回的初始检测旧快照覆盖', async () => {
  for (const props of [{ 系统设置: true }, { sessionId: 'project' }]) {
    const f = fixture(); f.holdChecks(true)
    const page = f.mount(props); await tick()
    assert.equal(f.pendingChecks.length, 1)
    page.control('Codex用的模型').props.onChange({ target: { value: 'gpt-6-astra' } }); await tick()
    assert.equal(page.control('Codex用的模型').props.value, 'gpt-6-astra')
    const 写 = f.calls.find(call => call.url.endsWith('/save') || call.url.endsWith('/defaults'))
    assert.deepEqual(写.body.改动, { 开关: {}, 模型: { codex: { model: 'gpt-6-astra', effort: 'medium' } } })
    f.pendingChecks.shift()(); await tick()
    assert.equal(page.control('Codex用的模型').props.value, 'gpt-6-astra', '检测的旧快照只更新就绪状态')
    page.unmount()
  }
})

test('已开启的 Agent 登录失效后留在主列表，能重新登录或从详情停用', async () => {
  const f = fixture()
  const 值 = initial()
  值.开关.claudeCode = true
  值.检查.claudeCode.登录 = false
  f.states.set('defaults', 值)
  const page = f.mount({ 系统设置: true }); await tick()
  const 开关 = () => page.control('允许 Blueprint 把活交给 Claude Code')
  const 展开钮 = () => page.control('Claude Code 的设置')
  const 行 = () => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 'Claude Code')
  assert.match(textOf(行().children[0]), /待登录.*重新登录/)
  assert.equal(详情Of(行()).props.hidden, true)
  展开钮().props.onClick()
  assert.equal(开关().props['aria-checked'], true)
  开关().props.onClick(); await tick()
  assert.equal(行(), undefined)
  page.添加()
  assert.match(textOf(行().children[0]), /待登录.*登录/)
  assert.equal(开关(), undefined)
  assert.equal(展开钮().props['aria-expanded'], false)
  assert.deepEqual(f.calls.filter(call => call.url.endsWith('/defaults')).map(call => call.body.改动.开关), [{ claudeCode: false }])
  assert.equal(f.calls.some(call => call.url.endsWith('/login') || call.url.endsWith('/try')), false)
  page.unmount()
})

test('没有常驻项时主列表显示内置和已启用的 Agent，目录按安装状态排列并支持搜索', async () => {
  const f = fixture(), 值 = f.states.get('defaults')
  值.目录 = [...Agent管理目录].reverse()
  值.开关.dsh = false
  值.开关.pi = true
  值.开关.grok = true
  值.检查.pi = { 程序: { 在: true }, 登录: true }
  值.测试.pi = { 通过: true }
  值.检查.claudeCode.登录 = false
  值.检查.antigravity = { 程序: { 在: true }, 登录: false }
  值.检查.kimiCode = { 程序: { 在: true }, 登录: true }
  值.检查.grok = { 程序: { 在: false } }
  值.检查.miniMaxCode = { 程序: { 在: false } }
  const page = f.mount({ 系统设置: true })
  const 顺序 = () => Array.from(walk(page.render()).find(node => node.props.className === 'bpa-roster').children.flat(),
    行 => 行.props['aria-label'])
  assert.deepEqual(顺序(), ['DeepSeek Harness'])
  await tick()
  assert.deepEqual(顺序(), ['DeepSeek Harness', 'Codex', 'Pi', 'Grok Build'])
  page.control('Codex 的设置').props.onClick()
  const 开关 = () => page.control('允许 Blueprint 把活交给 Codex')
  assert.equal(开关().props['aria-checked'], true)
  开关().props.onClick()
  assert.deepEqual(顺序(), ['DeepSeek Harness', 'Codex', 'Pi', 'Grok Build'])
  await tick()
  assert.deepEqual(顺序(), ['DeepSeek Harness', 'Pi', 'Grok Build'])
  page.添加()
  assert.deepEqual(顺序().slice(0, 4), ['Codex', 'Claude Code', 'Google Antigravity', 'Kimi Code'])
  assert.ok(!顺序().includes('Pi'))
  const 搜索 = () => page.control('搜索 Agent')
  搜索().props.onChange({ target: { value: '  qOdEr  ' } })
  assert.deepEqual(顺序(), ['Qoder'])
  f.states.get('defaults').检查.qoder = { 程序: { 在: true }, 登录: null }
  const 刷新 = walk(page.render()).find(node => node.type === 'button' && textOf(node) === '刷新状态')
  await 刷新.props.onClick()
  assert.match(textOf(walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 'Qoder').children[0]), /待检测/)
  assert.equal(f.calls.some(call => call.url.endsWith('/try')), false)
  搜索().props.onChange({ target: { value: '不存在的 Agent' } })
  assert.match(page.text(), /没有匹配的 Agent/)
  walk(page.render()).find(node => node.type === 'button' && textOf(node) === '返回').props.onClick()
  assert.deepEqual(顺序(), ['DeepSeek Harness', 'Pi', 'Grok Build'])
  page.unmount()
})

test('目录勾选的 Agent 在各项目及重开后常驻，取消勾选可移除未启用项', async () => {
  const f = fixture(), 项目 = f.states.get('project')
  项目.检查.claudeCode.登录 = false
  项目.检查.qoder = { 程序: { 在: false }, 登录: null }
  f.states.set('defaults', clone(项目))
  const page = f.mount(), 系统 = f.mount({ 系统设置: true })
  await tick()
  page.添加()
  const 勾选框 = 名 => page.control(`常驻 ${名}`)
  const 保存前 = f.calls.length
  assert.equal(勾选框('Claude Code').props.type, 'checkbox')
  assert.equal(勾选框('Claude Code').props.checked, false)
  await 勾选框('Claude Code').props.onChange({ target: { checked: true } })
  await 勾选框('Qoder').props.onChange({ target: { checked: true } })
  assert.equal(勾选框('Claude Code').props.checked, true)
  assert.equal(page.control('Claude Code 的设置').props['aria-expanded'], false)
  assert.equal(系统.control('常驻 Claude Code').props.checked, true)
  walk(page.render()).find(node => node.type === 'button' && textOf(node) === '返回').props.onClick()
  for (const 名 of ['Claude Code', 'Qoder']) {
    const 行 = walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 名)
    assert.equal(walk(行.children[0]).find(node => node.type === 'input').props.checked, true)
    assert.equal(page.control(`允许 Blueprint 把活交给 ${名}`), undefined)
  }
  assert.deepEqual(f.calls.slice(保存前).map(call => call.body), [
    { key: '常驻', agent: 'claudeCode', on: true, session: 'project' },
    { key: '常驻', agent: 'qoder', on: true, session: 'project' },
  ])
  page.unmount(); 系统.unmount()

  const reopened = fixture(f.storage, f.states).mount()
  await tick()
  assert.equal(reopened.control('常驻 Qoder').props.checked, true)
  await reopened.control('常驻 Qoder').props.onChange({ target: { checked: false } })
  assert.equal(reopened.control('Qoder 的设置'), undefined)
  assert.equal(reopened.control('常驻 Claude Code').props.checked, true)
  reopened.添加()
  assert.equal(reopened.control('常驻 Qoder').props.checked, false)
  reopened.unmount()
})

test('各 Agent 整条标题可展开或收起，启用开关独立操作', async () => {
  const f = fixture()
  f.states.get('defaults').开关.claudeCode = true
  f.states.get('project').测试.claudeCode = { 通过: true }
  const page = f.mount()
  await tick()
  const 行 = 名 => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 名)
  const 行头 = () => 行('Codex').children.find(node => node.type === 'header')
  const 详情 = (名 = 'Codex') => 详情Of(行(名))
  const 开关 = () => walk(行头()).find(node => node.props.role === 'switch')
  const 设置 = (名 = 'Codex') => page.control(`${名} 的设置`)

  for (const 名 of ['DeepSeek Harness', 'Codex', 'Claude Code']) {
    const 标题 = 行(名).children[0]
    const [横条, 启用] = 标题.children
    assert.equal(横条.type, 'button')
    assert.equal(横条.props['aria-expanded'], false)
    assert.ok(textOf(横条).includes(名))
    const 状态 = walk(横条).find(node => node.props.id === 横条.props['aria-describedby'])
    assert.ok(textOf(状态).trim())
    assert.equal(启用.props.role, 'switch')
    assert.deepEqual(walk(标题).filter(node => node.type === 'button' || node.type === 'a'), [横条, 启用])
  }
  assert.equal(详情().props.hidden, true)
  设置().props.onClick()
  设置('Claude Code').props.onClick()
  assert.equal(详情().props.hidden, false)
  assert.equal(详情('Claude Code').props.hidden, false)
  assert.equal(设置().props['aria-expanded'], true)
  assert.equal(设置('Claude Code').props['aria-expanded'], true)
  const 详情开关 = walk(详情()).filter(node => node.props.role === 'switch')
  assert.equal(详情开关.length, 1)
  assert.ok(详情开关[0].props['aria-describedby'], '详情中的开关只负责工具共享')
  const 诊断 = walk(详情()).find(node => node.type === 'details')
  assert.equal(诊断.props.open, undefined)
  assert.equal(textOf(诊断.children[0]), '诊断')
  设置().props.onClick()
  assert.equal(详情().props.hidden, true)
  assert.equal(详情('Claude Code').props.hidden, false)
  assert.equal(f.calls.some(call => call.url.endsWith('/save')), false)
  开关().props.onClick(); await tick()
  assert.equal(行('Codex'), undefined)
  assert.deepEqual(f.calls.filter(call => call.url.endsWith('/save')).map(call => call.body.改动.开关), [{ codex: false }])
  page.unmount()
})

test('目录随连接进度显示登录、检测和启用，启用成功回到主列表', async () => {
  const f = fixture(), 项目 = f.states.get('project')
  项目.检查.claudeCode = { 程序: { 在: true, 版本: '2.1.263' }, 登录: false, 说明: '未登录' }
  delete 项目.测试.claudeCode
  const page = f.mount()
  await tick()
  page.添加()
  const 行 = () => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 'Claude Code')
  const 状态条 = () => walk(行()).find(node => node.props.className === 'bpa-checkpoints')
  const 灯 = () => walk(状态条()).filter(node => node.props.role === 'listitem')
  const 已通过 = () => 灯().map(node => node.props['data-passed'] === '')
  const 开关 = () => page.control('允许 Blueprint 把活交给 Claude Code')
  page.control('Claude Code 的设置').props.onClick()
  assert.match(textOf(状态条()), /已安装\s+2\.1\.263\s+待登录\s+待测试/)
  assert.deepEqual(已通过(), [true, false, false])
  assert.equal(灯()[1].props['aria-current'], 'step')
  assert.doesNotMatch(textOf(行()), /未登录/)

  const 刷新 = walk(行()).find(node => node.type === 'button' && textOf(node) === '刷新状态')
  项目.检查.claudeCode.登录 = true
  await 刷新.props.onClick()
  assert.match(textOf(状态条()), /已登录\s+待测试/)
  assert.deepEqual(已通过(), [true, true, false])
  assert.ok(f.calls.some(call => call.url.endsWith('/check') && call.body.key === 'claudeCode'))
  assert.equal(f.calls.some(call => call.url.endsWith('/try')), false)

  项目.测试.claudeCode = { 通过: false, 说明: '试跑超时' }
  const 检测 = () => walk(行()).find(node => node.type === 'button' && textOf(node) === '检测')
  await 检测().props.onClick()
  assert.deepEqual(已通过(), [true, true, false])
  assert.equal(灯()[2].props['aria-current'], 'step')
  assert.match(textOf(行()), /试跑超时/)

  项目.测试.claudeCode = { 通过: true }
  f.holdTries(true)
  const 试跑 = 检测().props.onClick()
  await tick()
  assert.equal(灯()[2].props['data-checking'], '')
  assert.deepEqual(已通过(), [true, true, false])
  f.pendingTries.shift()()
  await 试跑
  assert.deepEqual(已通过(), [true, true, true])
  assert.equal(开关(), undefined)
  assert.equal(f.calls.some(call => call.url.endsWith('/save')), false)
  await page.control('启用 Claude Code').props.onClick(); await tick()
  assert.equal(page.control('搜索 Agent'), undefined)
  assert.equal(开关().props['aria-checked'], true)
  assert.deepEqual(f.calls.find(call => call.url.endsWith('/save')).body.改动.开关, { claudeCode: true })
  page.unmount()
})

test('启用时后台发现登录失效，展开该 Agent 并显示最新连接进度', async () => {
  const f = fixture(), page = f.mount()
  f.states.get('project').测试.claudeCode = { 通过: true }
  await tick()
  page.添加()
  f.states.get('project').检查.claudeCode.登录 = false
  f.failSave(true)
  await page.control('启用 Claude Code').props.onClick(); await tick()
  const 行 = walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 'Claude Code')
  assert.equal(page.control('启用 Claude Code'), undefined)
  assert.equal(page.control('Claude Code 的设置').props['aria-expanded'], true)
  assert.match(textOf(行), /保存失败，请重试/)
  assert.deepEqual(walk(行).filter(node => node.props.role === 'listitem').map(node => node.props['data-passed'] === ''), [true, false, false])
  page.unmount()
})

test('添加页直接提供 Antigravity 检测与 Pi 安装指南', async () => {
  const f = fixture(), 值 = f.states.get('project')
  值.检查.antigravity = { 程序: { 在: true }, 登录: null }
  值.检查.pi = { 程序: { 在: false }, 登录: null }
  值.目录 = [...Agent目录, { key: 'future-agent', 名: '将来的 Agent', 驱动: '待接入' }]
  const page = f.mount()
  await tick()
  page.添加()
  const 行 = name => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === name)
  page.control('Google Antigravity 的设置').props.onClick()
  const 检测 = walk(行('Google Antigravity').children[0]).find(node => node.type === 'button' && textOf(node) === '检测')
  assert.match(textOf(行('Google Antigravity')), /待检测/)
  await 检测.props.onClick()
  assert.ok(f.calls.some(call => call.url.endsWith('/try') && call.body.key === 'antigravity'))
  assert.match(textOf(行('Pi')), /未安装/)
  page.control('Pi 的设置').props.onClick()
  assert.equal(walk(行('Pi').children[0]).find(node => node.type === 'a')?.props.href, 'https://pi.dev/')
  assert.match(textOf(行('将来的 Agent')), /待接入/)
  assert.equal(walk(行('将来的 Agent')).some(node => node.type === 'button' || node.type === 'a'), false)
  page.unmount()
})

test('外部 ACP Agent 的目录行各自显示检测和安装入口', async () => {
  const f = fixture(), 项目 = f.states.get('project')
  项目.检查.kimiCode = { 程序: { 在: true }, 登录: null }
  项目.检查.miniMaxCode = { 程序: { 在: false }, 登录: null }
  项目.检查.grok = { 程序: { 在: false }, 登录: null }
  项目.检查.zcode = { 程序: { 在: false }, 登录: null }
  项目.检查.doubaoWork = { 程序: { 在: false }, 登录: null }
  const 新Agent们 = Agent目录.filter(项 => ['trae', 'qoder', 'codeBuddy', 'qwenCode', 'copilot', 'devin', 'openCode'].includes(项.key))
  for (const 项 of 新Agent们) 项目.检查[项.key] = { 程序: { 在: false }, 登录: null }
  const page = f.mount()
  await tick()
  page.添加()
  const 找行 = 名 => {
    const 行 = walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 名)
    assert.ok(行, `Agent 管理列出 ${名}`)
    return 行
  }
  assert.match(textOf(找行('Kimi Code').children[0]), /待检测/)
  page.control('Kimi Code 的设置').props.onClick()
  const 检测 = walk(找行('Kimi Code').children[0]).find(node => node.type === 'button' && textOf(node) === '检测')
  assert.ok(检测)
  await 检测.props.onClick()
  assert.ok(f.calls.some(call => call.url.endsWith('/try') && call.body.key === 'kimiCode'))

  for (const 名 of ['MiniMax Code', 'Grok Build', 'ZCode', '豆包工作', ...新Agent们.map(项 => 项.名)]) {
    assert.match(textOf(找行(名).children[0]), /未安装 CLI/)
    assert.equal(page.control(`允许 Blueprint 把活交给 ${名}`), undefined)
    page.control(`${名} 的设置`).props.onClick()
    const 详情 = 详情Of(找行(名))
    assert.equal(详情.props.hidden, false)
    const 安装 = walk(找行(名).children[0]).find(node => node.type === 'a' && textOf(node) === '安装 CLI')
    assert.ok(安装)
    assert.equal(安装.props.href, Agent目录.find(项 => 项.名 === 名).安装页)
    assert.equal(安装.props.target, '_blank')
    const 灯 = walk(详情).filter(node => node.props.role === 'listitem')
    assert.deepEqual(灯.map(node => node.props['data-passed'] === ''), [false, false, false])
    assert.equal(灯[0].props['aria-current'], 'step')
  }
  assert.equal(f.calls.some(call => call.url.endsWith('/save')), false)
  page.unmount()
})

test('Kimi Code 展开后可显式启动中国大陆授权，原登录入口仍可用', async () => {
  const f = fixture()
  f.states.get('project').检查.kimiCode = { 程序: { 在: true }, 登录: false }
  const page = f.mount()
  await tick()
  page.添加()
  const 行 = () => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 'Kimi Code')
  page.control('Kimi Code 的设置').props.onClick()
  const 按钮 = 名 => walk(行()).find(node => node.type === 'button' && textOf(node) === 名)
  await 按钮('中国大陆登录').props.onClick()
  await 按钮('登录').props.onClick()
  assert.deepEqual(f.calls.filter(call => call.url.endsWith('/login')).map(call => call.body), [
    { key: 'kimiCode', region: 'mainland-cn' }, { key: 'kimiCode' },
  ])
  page.unmount()
})

test('打开设置显示四家的实际模型和思考强度，Pi 和 Antigravity 可保存明确的选择', async () => {
  const f = fixture(), 项目 = f.states.get('project')
  Object.assign(f.states.get('defaults').开关, { claudeCode: true, antigravity: true, pi: true })
  项目.检查.antigravity = { 程序: { 在: true }, 登录: null }
  项目.检查.pi = { 程序: { 在: true }, 登录: null }
  const page = f.mount()
  await tick()
  for (const 名 of ['Google Antigravity', 'Pi']) page.control(`${名} 的设置`).props.onClick()
  page.render()
  await tick()
  assert.equal(page.control('Codex用的模型').props.value, 'gpt-6.1-sol')
  assert.equal(page.control('Codex的思考程度').props.value, 'max')
  assert.equal(page.control('Claude Code用的模型').props.value, 'claude-sonnet-4-6')
  assert.equal(page.control('Claude Code的思考程度').props.value, 'high')
  assert.match(page.text(), /Gemini Pro.*High/)
  assert.match(page.text(), /Pi Model.*关闭思考/)
  assert.equal(walk(page.render()).filter(node => node.props?.className === 'bpa-k' && ['默认模型', '测试模型', '新节点的建议模型'].includes(textOf(node))).length,
    5)
  const requests = f.calls.filter(call => call.url.includes('/models?')).map(call => new URL(call.url, 'https://local').searchParams)
  assert.ok(requests.every(q => q.get('session') === 'project'))
  assert.deepEqual(new Set(requests.map(q => q.get('agent'))), new Set([null, 'antigravity', 'pi']))
  assert.equal(f.calls.some(call => call.url.endsWith('/save')), false)
  for (const [key, 名, 当前, model] of [['pi', 'Pi', 'vendor/model', 'vendor/another'], ['antigravity', 'Google Antigravity', 'gemini-pro', 'gemini-flash']]) {
    const 下拉 = () => page.control(名 + '用的模型')
    assert.equal(下拉().props.title, '模型')
    assert.equal(下拉().props.disabled, false)
    assert.equal(下拉().props.value, 当前)
    assert.deepEqual(下拉().children.flat().map(项 => 项.props.value), [当前, model])
    下拉().props.onChange({ target: { value: 当前 } }); await tick()
    assert.equal(f.states.get('project').模型[key], undefined)
    下拉().props.onChange({ target: { value: model } }); await tick()
    assert.equal(下拉().props.value, model)
    assert.deepEqual(f.states.get('project').模型[key], { model, effort: '' })
    page.control(名 + '的思考程度').props.onChange({ target: { value: 'high' } }); await tick()
    assert.deepEqual(f.states.get('project').模型[key], { model, effort: 'high' })
  }
  page.unmount()
})

test('设置页区分模型默认、没有可选档位，以及目录读取失败', async () => {
  const f = fixture()
  f.states.get('defaults').开关.claudeCode = true
  f.holdModels(true)
  const 项目模型 = f.states.get('project').模型
  项目模型.codex = { model: 'gpt-6.1-sol', effort: '' }
  项目模型.claudeCode = { model: 'sonnet', effort: '' }
  const page = f.mount()
  await tick()
  f.pendingModels.shift().resolve({
    codex: { 模型们: [{ id: 'gpt-6.1-sol', 档们: ['low', 'high'] }] },
    claudeCode: { 模型们: [{ id: 'sonnet', 档们: [] }] },
  })
  await tick()
  const 档位 = 名 => page.control(名 + '的思考程度')
  assert.deepEqual(档位('Codex').children.flat().filter(Boolean).map(textOf), ['模型默认', 'Low', 'High'])
  assert.equal(档位('Codex').props.disabled, false)
  assert.equal(textOf(档位('Claude Code')), '未提供档位')
  assert.equal(档位('Claude Code').props.disabled, true)
  assert.equal(f.calls.some(call => call.url.endsWith('/save')), false)
  page.unmount()

  const 失败 = fixture()
  失败.states.get('defaults').开关.claudeCode = true
  失败.failModels(true)
  失败.states.get('project').模型.claudeCode = { model: 'sonnet', effort: '' }
  const 失败页 = 失败.mount()
  await tick()
  assert.equal(textOf(失败页.control('Claude Code的思考程度')), '未读取到')
  失败页.unmount()
})

test('Pi 待登录时显示登录步骤，重检会验证终端登录结果', async () => {
  const f = fixture(), 值 = f.states.get('project')
  值.检查.pi = { 程序: { 在: true, 版本: '1.10.0' }, 登录: null }
  值.测试.pi = { 通过: false, 需要登录: true, 说明: 'No API key found. See: /local/pi/docs/providers.md' }
  const page = f.mount()
  await tick()
  page.添加()
  page.control('Pi 的设置').props.onClick()
  const Pi行 = () => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 'Pi')
  const 灯 = () => walk(Pi行()).filter(node => node.props.role === 'listitem')
  assert.match(textOf(Pi行()), /在 Pi 终端输入 \/login，选择 OpenCode Go、GitHub Copilot/)
  assert.doesNotMatch(textOf(Pi行()), /No API key|providers\.md/)
  assert.deepEqual(灯().map(node => node.props['data-passed'] === ''), [true, false, false])
  await walk(Pi行().children[0]).find(node => node.type === 'button' && textOf(node) === '登录').props.onClick()
  const 检测 = walk(Pi行().children[0]).find(node => node.type === 'button' && textOf(node) === '检测')
  assert.ok(检测)
  值.测试.pi = { 通过: true }
  await 检测.props.onClick()
  assert.deepEqual(f.calls.filter(call => call.body?.key === 'pi').map(call => call.url), [
    '/studio/api/subagents/login', '/studio/api/subagents/check', '/studio/api/subagents/try',
  ])
  assert.ok(灯().every(node => node.props['data-passed'] === ''))
  page.unmount()
})

test('Antigravity 丢失检测结果时退出加载状态，重试可显示安装入口', async () => {
  const f = fixture(), 值 = f.states.get('project')
  f.holdChecks(true)
  const page = f.mount()
  await tick()
  page.添加()
  const 行 = () => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 'Google Antigravity')
  const 重试 = () => walk(行().children[0]).find(node => node.type === 'button' && textOf(node) === '重试')
  assert.match(textOf(行().children[0]), /检测中/)
  f.holdChecks(false)
  f.pendingChecks.shift()()
  await tick()
  assert.match(textOf(行().children[0]), /状态暂不可用/)
  assert.doesNotMatch(textOf(行().children[0]), /检测中/)
  page.control('Google Antigravity 的设置').props.onClick()
  await 重试().props.onClick()
  assert.match(textOf(行()), /服务未返回此 Agent 的检测结果/)

  值.检查.antigravity = { 程序: { 在: false, 说明: '找不到 agy' }, 登录: null }
  await 重试().props.onClick()
  assert.match(textOf(行().children[0]), /未安装 CLI/)
  const 安装 = walk(行().children[0]).find(node => node.type === 'a' && textOf(node) === '安装 CLI')
  assert.equal(安装?.props.href, 'https://antigravity.google/docs/getting-started/?tab=cli#setup')
  assert.equal(安装.props.target, '_blank')
  assert.equal(f.calls.some(call => call.url.endsWith('/try') && call.body.key === 'antigravity'), false)
  page.unmount()
})

test('Antigravity 已开启但 CLI 丢失时明确显示未安装 CLI 和对应入口', async () => {
  const f = fixture()
  const 值 = f.states.get('defaults')
  值.开关.antigravity = true
  值.检查.antigravity = { 程序: { 在: false }, 登录: null }
  const page = f.mount({ 系统设置: true })
  await tick()
  const 行 = () => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 'Google Antigravity')
  assert.match(textOf(行().children[0]), /未安装 CLI/)
  page.control('Google Antigravity 的设置').props.onClick()
  assert.equal(walk(行().children[0]).some(node => node.type === 'a' && textOf(node) === '安装 CLI'), true)
  page.unmount()
})

test('旧后端缺少 Antigravity 时仍列出官网安装入口，展开后提示重启', async () => {
  const f = fixture()
  delete f.states.get('defaults').开关.antigravity
  f.states.get('project').目录 = Agent目录.filter(item => item.key !== 'antigravity')
  const page = f.mount()
  await tick()
  page.添加()
  const 行 = () => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 'Google Antigravity')
  assert.match(textOf(行().children[0]), /需重启/)
  page.control('Google Antigravity 的设置').props.onClick()
  const 安装 = walk(行().children[0]).find(node => node.type === 'a' && textOf(node) === '安装 CLI')
  assert.equal(安装?.props.href, 'https://antigravity.google/docs/getting-started/?tab=cli#setup')
  assert.match(textOf(行()), /重启 Blueprint 后可检测此 Agent/)
  assert.equal(walk(行()).some(node => node.type === 'button' && textOf(node) === '重试'), false)
  page.unmount()
})

test('后端拒绝检测 Antigravity 时显示重启提示和官网入口', async () => {
  const f = fixture()
  f.states.get('project').拒绝检测 = true
  const page = f.mount()
  await tick()
  page.添加()
  const 行 = () => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 'Google Antigravity')
  page.control('Google Antigravity 的设置').props.onClick()
  const 重试 = walk(行().children[0]).find(node => node.type === 'button' && textOf(node) === '重试')
  await 重试.props.onClick()
  assert.match(textOf(行().children[0]), /需重启/)
  assert.doesNotMatch(textOf(行()), /没有这家 Agent/)
  assert.equal(walk(行().children[0]).some(node => node.type === 'a' && textOf(node) === '安装 CLI'), true)
  page.unmount()
})

test('其他入口关闭本机开关后，保存项目模型不会重新打开它', async () => {
  const f = fixture(), project = f.mount(), defaults = f.mount({ 系统设置: true })
  await tick()
  defaults.control('允许 Blueprint 把活交给 Codex').props.onClick(); await tick()
  assert.equal(project.control('允许 Blueprint 把活交给 Codex'), undefined)
  project.添加()
  project.control('Codex用的模型').props.onChange({ target: { value: 'gpt-6-astra' } }); await tick()
  assert.deepEqual(f.calls.find(call => call.url.endsWith('/save')).body.改动.开关, {})
  assert.equal(f.states.get('defaults').开关.codex, false)
  project.unmount(); defaults.unmount()
})

test('Codex 目录缺少当前项目模型时仍显示已存设置，直到用户选择另一项才保存', async () => {
  const f = fixture(); f.holdModels(true)
  const page = f.mount(); await tick()
  f.pendingModels.shift().resolve({ ...clone(catalog), codex: { 模型们: [clone(catalog).codex.模型们[1]] } }); await tick()
  page.render(); await tick(); page.render()
  const 下拉 = page.control('Codex用的模型')
  assert.equal(下拉.props.value, 'gpt-6.1-sol')
  assert.deepEqual(下拉.children.flat().map(option => [option.props.value, !!option.props.disabled]), [['gpt-6.1-sol', true], ['gpt-6-astra', false]])
  assert.equal(page.control('Codex的思考程度').props.value, 'max')
  assert.equal(f.calls.filter(call => call.url.endsWith('/save')).length, 0)
  下拉.props.onChange({ target: { value: 'gpt-6-astra' } }); await tick()
  assert.deepEqual(f.states.get('project').模型.codex, { model: 'gpt-6-astra', effort: 'medium' })
  assert.equal(f.calls.filter(call => call.url.endsWith('/save')).length, 1)
  page.unmount()
})
