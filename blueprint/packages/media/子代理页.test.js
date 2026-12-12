import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const source = readFileSync(new URL('../../../viewer/界面语言.js', import.meta.url), 'utf8').replace(/^export /gm, '') + '\n' + readFileSync(new URL('./子代理页.js', import.meta.url), 'utf8')
const tick = () => new Promise(setImmediate)
const clone = value => JSON.parse(JSON.stringify(value))
const catalog = { codex: { 模型们: [
  { id: 'gpt-6.1-sol', 名字: 'GPT-6.1-Sol', 默认档: 'low', 档们: ['low', 'max'] },
  { id: 'gpt-6-astra', 名字: 'GPT-6-Astra', 默认档: 'medium', 档们: ['low', 'medium'] },
] }, claudeCode: { 模型们: [{ id: '', 名字: '跟随账号默认' }, { id: 'sonnet', 名字: 'Sonnet' }], 档们: ['low', 'high'] } }
const globalCatalog = { groups: [{ id: 'deepseek', models: [
  { id: 'flash', name: 'Flash', reasoning: { efforts: [{ id: 'high' }] } },
  { id: 'pro', name: 'Pro', reasoning: { efforts: [{ id: 'high' }] } },
] }] }
const initial = () => ({ 开关: { dsh: true, codex: true, claudeCode: false },
  模型: { codex: { model: 'gpt-6.1-sol', effort: 'max' }, claudeCode: { model: '', effort: '' } },
  偏好: { dsh: '程序', codex: '视觉', claudeCode: '设计' }, 全局模型: { provider: 'deepseek', model: 'flash', reasoningEffort: 'high' },
  检查: Object.fromEntries(['codex', 'claudeCode'].map(key => [key, { 程序: { 在: true }, 登录: true, 说明: '已登录' }])),
  测试: { codex: { 通过: true }, claudeCode: { 通过: true } } })
const walk = tree => !tree || typeof tree !== 'object' ? [] : [tree, ...(tree.children || []).flat(Infinity).flatMap(walk)]
const textOf = tree => !tree ? '' : typeof tree === 'object' ? (tree.children || []).flat(Infinity).map(textOf).join(' ') : String(tree)

function fixture(storage = new Map(), states = new Map([['project', initial()], ['defaults', initial()]])) {
  const calls = [], pendingModels = [], pendingTries = [], pendingChecks = []
  let holdModels = false, holdTries = false, holdChecks = false, failModels = false, failSave = false
  const context = vm.createContext({
    window: new EventTarget(), Event,
    sessionStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    setInterval, clearInterval,
    h: (type, props, ...children) => ({ type, props: props || {}, children }),
    fetch: async (url, options = {}) => {
      const body = options.body ? JSON.parse(options.body) : undefined
      calls.push({ url, body })
      let value
      if (url.split('?')[0].endsWith('/models')) {
        assert.match(url, /\?refresh=1$/, '每次打开都让后台重查（11-25）')
        if (holdModels) value = await new Promise((resolve, reject) => pendingModels.push({ resolve, reject }))
        else if (failModels) throw new Error('模型服务暂时不可用')
        else value = clone(catalog)
      } else if (url.endsWith('/rpc')) value = clone(globalCatalog)
      else {
        const session = body?.session || new URL(url, 'http://local').searchParams.get('session') || 'defaults'
        value = clone(states.get(session) || initial())
        value.开关 = clone((states.get('defaults') || initial()).开关)
        value.就绪 = Object.fromEntries(['codex', 'claudeCode'].map(key => [key,
          value.检查?.[key]?.程序?.在 === true && value.检查[key].登录 === true && value.测试?.[key]?.通过 === true]))
        if (url.endsWith('/check') && holdChecks) value = await new Promise(resolve => pendingChecks.push(() => resolve(value)))
        if (url.endsWith('/try') && holdTries) value = await new Promise(resolve => pendingTries.push(() => resolve(value)))
        if (url.endsWith('/save') || url.endsWith('/defaults')) {
          if (failSave) return { json: async () => ({ ok: false, message: '保存失败，请重试' }) }
          const { session: _, 改动, ...settings } = body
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
  vm.runInContext(source + '\nthis.Page = 子代理页;', context)
  function mount(props = { sessionId: 'project' }) {
    const hooks = []; let cursor = 0, effects = []
    const React = {
      useSyncExternalStore: (subscribe, read) => read(),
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
      const tree = context.Page(props)
      effects.forEach(effect => effect())
      return tree
    }
    const find = predicate => walk(render()).find(predicate)
    const control = label => find(node => node.props['aria-label'] === label)
    const save = () => find(node => node.type === 'button' && /保存/.test(textOf(node)))
    const blur = label => control(label).props.onBlur()
    render()
    return { props, render, control, save, blur, text: () => textOf(render()),
      unmount: () => hooks.forEach(hook => hook.cleanup?.()) }
  }
  return { mount, calls, states, storage, pendingModels, pendingTries, pendingChecks,
    holdChecks: value => { holdChecks = value }, holdModels: value => { holdModels = value }, holdTries: value => { holdTries = value }, failModels: value => { failModels = value }, failSave: value => { failSave = value } }
}

test('首次明确显示加载状态；重新打开和刷新页面直接显示完整旧目录，刷新失败仍保留', async () => {
  const f = fixture(); f.holdModels(true)
  const first = f.mount(); await tick()
  assert.match(first.text(), /正在加载模型列表/)
  assert.equal(first.control('Codex用的模型').props.disabled, true)
  f.pendingModels.shift().resolve(clone(catalog)); await tick()
  assert.equal(first.control('Codex用的模型').children.flat().length, 2)
  first.unmount()
  const second = f.mount()
  assert.equal(second.control('Codex用的模型').children.flat().length, 2, '设置请求返回前目录就已完整')
  assert.equal(second.control('什么时候优先用 DSH agent').props.disabled, true, '原设置返回前不允许用空草稿覆盖')
  await tick(); f.pendingModels.shift().reject(new Error('暂时断网')); await tick()
  assert.equal(second.control('Codex用的模型').children.flat().length, 2)
  assert.equal(second.control('Codex用的模型').props.disabled, false)
  assert.match(second.text(), /仍显示上次的列表/)
  second.unmount()
  const reload = fixture(f.storage); reload.holdModels(true)
  const restored = reload.mount()
  assert.equal(restored.control('Codex用的模型').children.flat().length, 2)
  restored.unmount(); reload.pendingModels.shift().resolve(clone(catalog)); await tick()
})

test('没有保存按钮（11-26）：开关、两种模型一改就存；偏好打字不存、离开输入框才存；检测不存', async () => {
  const f = fixture(), page = f.mount(); await tick()
  assert.equal(page.save(), undefined, '页上没有保存按钮')
  const codexCard = () => walk(page.render()).find(node => node.props['aria-label'] === 'Codex')
  const claudeCard = walk(page.render()).find(node => node.props['aria-label'] === 'Claude Code')
  const statusText = card => textOf(walk(card).find(node => node.props.className === 'bpa-switch-status'))
  assert.equal(statusText(codexCard()), '已启用')
  assert.equal(statusText(claudeCard), '已停用', '检测通过不等于已启用')
  page.control('允许 Blueprint 把活交给 DSH agent').props.onClick(); await tick()
  assert.equal(f.states.get('defaults').开关.dsh, false, '在项目里拨动开关也写进本机设置')
  page.control('Codex用的模型').props.onChange({ target: { value: 'gpt-6-astra' } }); await tick()
  assert.deepEqual(f.states.get('project').模型.codex, { model: 'gpt-6-astra', effort: 'medium' })
  page.control('DSH agent 用的模型（项目的全局模型）').props.onChange({ target: { value: 'deepseek|pro' } }); await tick()
  assert.equal(f.states.get('project').全局模型.model, 'pro')
  const 存了 = () => f.calls.filter(call => call.url.endsWith('/save')).length
  assert.equal(存了(), 3)
  page.control('什么时候优先用 Codex').props.onChange({ target: { value: '  新的视觉偏好  ' } }); await tick()
  assert.equal(f.states.get('project').偏好.codex, '视觉', '打字时不存')
  assert.equal(存了(), 3)
  const codex = walk(page.render()).find(node => node.props['aria-label'] === 'Codex')
  await walk(codex).find(node => node.type === 'button' && textOf(node) === '检测').props.onClick(); await tick()
  assert.equal(存了(), 3, '检测不存')
  page.blur('什么时候优先用 Codex'); await tick()
  assert.equal(f.states.get('project').偏好.codex, '新的视觉偏好', '离开输入框就存（去掉首尾空白）')
  assert.equal(存了(), 4)
  page.blur('什么时候优先用 Codex'); await tick()
  assert.equal(存了(), 4, '没改过不再存')
  assert.match(page.text(), /已保存/); assert.doesNotMatch(page.text(), /未保存/)
  assert.doesNotMatch(page.text(), /离开输入框|派活的节点照这段话|三盏灯都亮了才能改|都通过了|程序和登录都好了|跟图纸顶上的全局模型/)
  page.unmount()
})

test('存不进去：回到存着的那份，页顶说原因；没离开输入框就关掉，偏好照旧', async () => {
  const f = fixture(), unsaved = f.mount(); await tick()
  unsaved.control('什么时候优先用 Codex').props.onChange({ target: { value: '未提交的偏好' } })
  unsaved.unmount()
  const page = f.mount(); await tick()
  assert.equal(page.control('什么时候优先用 Codex').props.value, '视觉')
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

test('主页设置保存本机开关和新建模型偏好，已有项目只同步开关', async () => {
  const f = fixture(), props = { 新项目: true }, page = f.mount(props); await tick()
  page.control('什么时候优先用 Codex').props.onChange({ target: { value: '新建时沿用的偏好' } }); page.blur('什么时候优先用 Codex'); await tick()
  page.control('允许 Blueprint 把活交给 DSH agent').props.onClick(); await tick()
  page.control('Codex用的模型').props.onChange({ target: { value: 'gpt-6-astra' } }); await tick()
  assert.equal(f.states.get('defaults').偏好.codex, '新建时沿用的偏好')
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
    assert.equal(reopened.control('什么时候优先用 Codex').props.value, '新建时沿用的偏好')
    assert.equal(reopened.control('Codex用的模型').props.value, 'gpt-6-astra')
    assert.equal(reopened.control('Codex的思考程度').props.value, 'medium')
    reopened.unmount()
  }
  assert.equal(f.calls.some(call => call.url.endsWith('/save')), false)
})

test('检测返回前切换项目，旧响应不能覆盖新项目的设置或编辑状态', async () => {
  const f = fixture(), page = f.mount(); await tick()
  f.holdTries(true)
  const codex = walk(page.render()).find(node => node.props['aria-label'] === 'Codex')
  const checking = walk(codex).find(node => node.type === 'button' && textOf(node) === '检测').props.onClick()
  await tick()
  f.states.set('other-project', { ...initial(), 偏好: { ...initial().偏好, codex: '另一个项目的偏好' } })
  page.props.sessionId = 'other-project'; page.render(); await tick()
  f.pendingTries.shift()(); await checking; await tick()
  assert.equal(page.control('什么时候优先用 Codex').props.value, '另一个项目的偏好')
  assert.equal(f.calls.some(call => call.url.endsWith('/save')), false)
  page.unmount()
})

test('存下的偏好文字不能被较晚返回的初始检测旧快照覆盖', async () => {
  for (const props of [{ 新项目: true }, { sessionId: 'project' }]) {
    const f = fixture(); f.holdChecks(true)
    const page = f.mount(props); await tick()
    assert.equal(f.pendingChecks.length, 1)
    page.control('什么时候优先用 Codex').props.onChange({ target: { value: '保存之后必须留在界面的偏好' } })
    page.blur('什么时候优先用 Codex'); await tick()
    assert.equal(page.control('什么时候优先用 Codex').props.value, '保存之后必须留在界面的偏好')
    const 写 = f.calls.find(call => call.url.endsWith('/save') || call.url.endsWith('/defaults'))
    assert.deepEqual(写.body.改动, { 开关: {}, 模型: {}, 偏好: { codex: '保存之后必须留在界面的偏好' } })
    f.pendingChecks.shift()(); await tick()
    assert.equal(page.control('什么时候优先用 Codex').props.value, '保存之后必须留在界面的偏好', '检测的旧快照只更新就绪状态')
    page.unmount()
  }
})

test('历史开关已开但没登录时显示暂不可用，关掉后不能重新打开', async () => {
  const f = fixture()
  const 值 = initial()
  值.开关.claudeCode = true
  值.检查.claudeCode.登录 = false
  f.states.set('defaults', 值)
  const page = f.mount({ 新项目: true }); await tick()
  const 开关 = () => page.control('允许 Blueprint 把活交给 Claude Code')
  assert.match(page.text(), /已开启，暂不可用/)
  assert.equal(开关().props['aria-checked'], true)
  开关().props.onClick(); await tick()
  assert.equal(开关().props['aria-checked'], false)
  assert.equal(开关().props.disabled, true)
  page.unmount()
})

test('其他入口关闭本机开关后，旧项目的偏好草稿不会重新打开它', async () => {
  const f = fixture(), project = f.mount(), defaults = f.mount({ 新项目: true })
  await tick()
  project.control('什么时候优先用 Codex').props.onChange({ target: { value: '项目里的视觉偏好' } })
  defaults.control('允许 Blueprint 把活交给 Codex').props.onClick(); await tick()
  assert.equal(project.control('允许 Blueprint 把活交给 Codex').props['aria-checked'], false)
  assert.equal(project.control('什么时候优先用 Codex').props.value, '项目里的视觉偏好')
  project.blur('什么时候优先用 Codex'); await tick()
  assert.deepEqual(f.calls.find(call => call.url.endsWith('/save')).body.改动.开关, {})
  assert.equal(f.states.get('defaults').开关.codex, false)
  project.unmount(); defaults.unmount()
})

test('存着的 Codex 模型不在这个账号的目录里（11-25 真跑：gpt-6.1-sol 用 ChatGPT 登录用不了）：换成目录里的并存下，下拉只列能用的，不另写提示', async () => {
  const f = fixture(); f.holdModels(true)
  const page = f.mount(); await tick()
  f.pendingModels.shift().resolve({ ...clone(catalog), codex: { 模型们: [clone(catalog).codex.模型们[1]] } }); await tick()
  page.render(); await tick(); page.render()
  const 下拉 = page.control('Codex用的模型')
  assert.equal(下拉.props.value, 'gpt-6-astra', '换成目录里的内置默认')
  assert.deepEqual(下拉.children.flat().map(option => option.props.value), ['gpt-6-astra'], '存着的 gpt-6.1-sol 不硬塞进去')
  assert.equal(page.control('Codex的思考程度').props.value, 'medium', '思考程度回到这个模型自带的那档')
  assert.doesNotMatch(page.text(), /用不了/)
  assert.deepEqual(f.states.get('project').模型.codex, { model: 'gpt-6-astra', effort: 'medium' }, '换了就存进项目')
  assert.equal(f.calls.filter(call => call.url.endsWith('/save')).length, 1, '只存一次')
})
