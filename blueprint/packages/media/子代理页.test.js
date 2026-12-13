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
  { id: 'pro', name: 'Pro', reasoning: { efforts: [{ id: 'high' }] } },
] }] }
const initial = () => ({ 开关: { dsh: true, ...Object.fromEntries(Agent目录.filter(项 => 项.类型).map(项 => [项.key, false])), codex: true },
  模型: { codex: { model: 'gpt-6.1-sol', effort: 'max' }, claudeCode: { model: '', effort: '' } },
  偏好: { dsh: '程序', codex: '视觉', claudeCode: '设计' }, 全局模型: { provider: 'deepseek', model: 'flash', reasoningEffort: 'high' },
  检查: Object.fromEntries(['codex', 'claudeCode'].map(key => [key, { 程序: { 在: true }, 登录: true, 说明: '已登录' }])),
  测试: { codex: { 通过: true }, claudeCode: { 通过: true } } })
const walk = tree => !tree || typeof tree !== 'object' ? [] : [tree, ...(tree.children || []).flat(Infinity).flatMap(walk)]
const textOf = tree => !tree ? '' : typeof tree === 'object' ? (tree.children || []).flat(Infinity).map(textOf).join(' ') : String(tree)

function fixture(storage = new Map(), states = new Map([['project', initial()], ['defaults', initial()]])) {
  const calls = [], pendingModels = [], pendingTries = [], pendingChecks = []
  const intervals = []
  let holdModels = false, holdTries = false, holdChecks = false, failModels = false, failSave = false, failModelApply = false
  let magpie = { 已连接: false, 已安装: false, 模型们: [] }, magpieOn = true
  let dshModels = globalCatalog
  const context = vm.createContext({
    window: new EventTarget(), Event, AbortSignal,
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
        if (url.endsWith('/magpie/switch')) magpieOn = body.on
        value = magpieOn ? { ...clone(magpie), 已启用: true } : { 已启用: false, 已连接: false, 模型们: [] }
      }
      else if (url.split('?')[0].endsWith('/models')) {
        const params = new URL(url, 'http://local').searchParams
        assert.equal(params.get('refresh'), '1', '每次打开都让后台重查（11-25）')
        const key = params.get('agent')
        if (holdModels) value = await new Promise((resolve, reject) => pendingModels.push({ resolve, reject }))
        else if (failModels) throw new Error('模型服务暂时不可用')
        else value = key ? { [key]: clone(acpCatalog[key]) } : clone(catalog)
      } else if (url.endsWith('/rpc')) value = clone(dshModels)
      else {
        const session = body?.session || new URL(url, 'http://local').searchParams.get('session') || 'defaults'
        value = clone(states.get(session) || initial())
        value.开关 = clone((states.get('defaults') || initial()).开关)
        value.共享能力 = clone(states.get('defaults')?.共享能力 || {})
        if (url.endsWith('/switch') && body?.key === '共享能力') {
          value.共享能力[body.agent] = body.on
          states.set('defaults', { ...states.get('defaults'), 共享能力: clone(value.共享能力) })
        }
        value.就绪 = Object.fromEntries(['codex', 'claudeCode'].map(key => [key,
          value.检查?.[key]?.程序?.在 === true && value.检查[key].登录 === true && value.测试?.[key]?.通过 === true]))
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
  vm.runInContext(source + '\nthis.Page = 子代理页;', context)
  function mount(props = { sessionId: 'project' }) {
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
      const tree = context.Page(props)
      effects.forEach(effect => effect())
      return tree
    }
    const find = predicate => walk(render()).find(predicate)
    const control = label => find(node => node.props['aria-label'] === label)
    const save = () => find(node => node.type === 'button' && /保存/.test(textOf(node)))
      render()
    return { props, render, control, save, text: () => textOf(render()),
      unmount: () => hooks.forEach(hook => hook.cleanup?.()) }
  }
  return { mount, calls, states, storage, pendingModels, pendingTries, pendingChecks,
    magpie: value => { magpie = { 适配执行者: ['codex', 'claudeCode', 'pi'], ...value } },
    dshModels: value => { dshModels = { groups: [...globalCatalog.groups, ...value] } },
    intervals, focus: () => context.window.dispatchEvent(new Event('focus')),
    failModelApply: value => { failModelApply = value },
    holdChecks: value => { holdChecks = value }, holdModels: value => { holdModels = value }, holdTries: value => { holdTries = value }, failModels: value => { failModels = value }, failSave: value => { failSave = value } }
}

test('Magpie 已连接只显示最右侧的开关，开关和窗口聚焦更新模型，无轮询', async () => {
  const 设置 = initial(), 模型 = { id: 'magpie:group/design', 名字: 'Design', 来源: 'magpie' }
  设置.模型.claudeCode.model = 模型.id
  设置.开关.claudeCode = true
  设置.测试.claudeCode = { 通过: true, model: 模型.id }
  设置.检查.claudeCode.登录 = false
  const f = fixture(new Map(), new Map([['project', 设置], ['defaults', 设置]]))
  f.magpie({ 已安装: true, 已连接: true, 模型们: [模型] })
  const page = f.mount()
  await tick()
  page.control('Claude Code 的设置').props.onClick()
  const 模型在 = () => walk(page.control('Claude Code用的模型')).some(node => node.type === 'optgroup' && node.props.label === 'Magpie')
  assert.ok(模型在())
  assert.equal(page.control('连接 Magpie'), undefined)
  assert.doesNotMatch(page.text(), /刷新/)
  const 开关 = () => page.control('使用 Magpie')
  const 操作区 = walk(page.render()).find(node => node.props.className === 'bpa-magpie-actions')
  assert.equal(操作区.children.at(-1).props['aria-label'], '使用 Magpie')
  assert.equal(开关().props.role, 'switch')
  assert.equal(开关().props['aria-checked'], true)
  开关().props.onClick(); await tick()
  assert.equal(开关().props['aria-checked'], false)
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
  assert.equal(模型在(), false)
  assert.match(page.text(), /已安装，未连接/)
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

test('Magpie 未运行可照常选原生模型，连接后只在已适配的菜单显示，断开后可切回', async () => {
  const f = fixture()
  const 设置 = f.states.get('project')
  设置.检查.pi = { 程序: { 在: true }, 登录: false }
  设置.检查.antigravity = { 程序: { 在: true }, 登录: true }
  const page = f.mount()
  await tick()
  page.control('Claude Code 的设置').props.onClick()
  page.control('Pi 的设置').props.onClick()
  page.control('Google Antigravity 的设置').props.onClick()
  assert.match(page.text(), /未连接/)
  assert.ok(walk(page.render()).some(node => node.type === 'a' && node.props.href === 'https://usemagpie.ai/'))
  const 分组 = label => walk(page.control(label)).find(node => node.type === 'optgroup' && node.props.label === 'Magpie')
  const DSH模型下拉 = 'DSH agent 用的模型（项目的全局模型）'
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
  page.control('Claude Code用的模型').props.onChange({ target: { value: 模型.id } })
  await tick()
  assert.equal(f.states.get('project').模型.claudeCode.model, 模型.id)
  f.magpie({ 已连接: false, 已安装: true, 模型们: [] })
  f.focus()
  page.render()
  await tick()
  assert.equal(分组('Claude Code用的模型'), undefined)
  assert.equal(分组(DSH模型下拉), undefined)
  assert.match(page.text(), /此 Magpie 模型暂不可用/)
  page.control('Claude Code用的模型').props.onChange({ target: { value: '' } })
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
  const Codex = () => walk(page.render()).find(行 => 行.type === 'section' && 行.props['aria-label'] === 'Codex')
  assert.match(textOf(Codex()), /Magpie 待检测/)
  assert.doesNotMatch(textOf(Codex()), /暂不可用/)
  await walk(Codex()).find(项 => 项.type === 'button' && textOf(项) === '检测').props.onClick()
  assert.deepEqual(f.calls.findLast(请求 => 请求.url.endsWith('/try')).body,
    { key: 'codex', session: 'project', model: 模型.id, effort: '' })
  设置.测试.codex = { 通过: true, model: 模型.id }
  await walk(Codex()).find(项 => 项.type === 'button' && textOf(项) === '检测').props.onClick()
  assert.match(textOf(Codex()), /已启用/)
  page.unmount()
})

test('共享工具在各外部 Agent 的详情里独立设置，并显示用途', async () => {
  const f = fixture(), page = f.mount(); await tick()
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
  assert.equal(second.control('Codex用的模型').children.flat().length, 2, '设置请求返回前目录就已完整')
  assert.equal(second.control('Codex用的模型').props.disabled, true, '原设置返回前不允许用空草稿覆盖')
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

test('开关和默认模型即改即存，Agent 管理页没有选择偏好', async () => {
  const f = fixture(), page = f.mount(); await tick()
  assert.equal(page.save(), undefined, '页上没有保存按钮')
  const codexCard = () => walk(page.render()).find(node => node.props['aria-label'] === 'Codex')
  const claudeCard = walk(page.render()).find(node => node.props['aria-label'] === 'Claude Code')
  const statusText = card => textOf(walk(card).find(node => node.props.className === 'bpa-switch-status'))
  assert.equal(statusText(codexCard()), '已启用')
  assert.equal(statusText(claudeCard), '未打开', '检测通过后仍显示开关状态')
  page.control('允许 Blueprint 把活交给 DSH agent').props.onClick(); await tick()
  assert.equal(f.states.get('defaults').开关.dsh, false, '在项目里拨动开关也写进本机设置')
  page.control('Codex用的模型').props.onChange({ target: { value: 'gpt-6-astra' } }); await tick()
  assert.deepEqual(f.states.get('project').模型.codex, { model: 'gpt-6-astra', effort: 'medium' })
  page.control('DSH agent 用的模型（项目的全局模型）').props.onChange({ target: { value: 'deepseek|pro' } }); await tick()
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
  const 下拉 = () => page.control('DSH agent 用的模型（项目的全局模型）')
  下拉().props.onChange({ target: { value: 'deepseek|pro' } }); await tick()
  assert.equal(下拉().props.value, 'deepseek|pro')
  assert.match(page.text(), /已有会话没有更新/)
  page.unmount()
})

test('主页设置保存本机开关和新建默认模型，已有项目只同步开关', async () => {
  const f = fixture(), props = { 新项目: true }, page = f.mount(props); await tick()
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
  for (const props of [{ 新项目: true }, { sessionId: 'project' }]) {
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

test('列表行可直接启停，各 Agent 的设置详情能同时展开并独立收起', async () => {
  const f = fixture(), page = f.mount()
  await tick()
  const 行 = 名 => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 名)
  const 行头 = () => 行('Codex').children.find(node => node.type === 'header')
  const 详情 = (名 = 'Codex') => 行(名).children.find(node => node?.props.className === 'bpa-detail')
  const 开关 = () => walk(行头()).find(node => node.props.role === 'switch')
  const 设置 = (名 = 'Codex') => page.control(`${名} 的设置`)

  assert.equal(textOf(设置()), '')
  assert.equal(详情().props.hidden, true)
  开关().props.onClick(); await tick()
  assert.equal(开关().props['aria-checked'], false)
  assert.equal(详情().props.hidden, true)
  assert.deepEqual(f.calls.filter(call => call.url.endsWith('/save')).map(call => call.body.改动.开关), [{ codex: false }])

  设置().props.onClick()
  设置('Claude Code').props.onClick()
  assert.equal(详情().props.hidden, false)
  assert.equal(详情('Claude Code').props.hidden, false)
  assert.equal(设置().props['aria-expanded'], true)
  assert.equal(设置('Claude Code').props['aria-expanded'], true)
  const 详情开关 = walk(详情()).filter(node => node.props.role === 'switch')
  assert.equal(详情开关.length, 1)
  assert.ok(详情开关[0].props['aria-describedby'], '详情中的开关只负责工具共享')
  开关().props.onClick(); await tick()
  assert.equal(开关().props['aria-checked'], true)
  assert.equal(详情().props.hidden, false)
  设置().props.onClick()
  assert.equal(详情().props.hidden, true)
  assert.equal(详情('Claude Code').props.hidden, false)
  page.unmount()
})

test('就绪行汇总程序和登录状态，刷新状态时只检查本机', async () => {
  const f = fixture(), 项目 = f.states.get('project')
  项目.检查.claudeCode = { 程序: { 在: true, 版本: '2.1.263' }, 登录: false, 说明: '未登录' }
  delete 项目.测试.claudeCode
  const page = f.mount()
  await tick()
  const 行 = () => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 'Claude Code')
  const 状态条 = () => walk(行()).find(node => node.props.className === 'bpa-checkpoints')
  assert.match(textOf(状态条()), /已安装\s+2\.1\.263\s+待登录\s+待测试/)
  assert.doesNotMatch(textOf(行()), /未登录/)

  const 刷新 = walk(行()).find(node => node.type === 'button' && textOf(node) === '刷新状态')
  项目.检查.claudeCode.登录 = true
  await 刷新.props.onClick()
  assert.match(textOf(状态条()), /已登录\s+待测试/)
  assert.ok(f.calls.some(call => call.url.endsWith('/check') && call.body.key === 'claudeCode'))
  assert.equal(f.calls.some(call => call.url.endsWith('/try')), false)
  page.unmount()
})

test('Antigravity 已安装时可直接检测，Pi 未安装时提供安装指南', async () => {
  const f = fixture(), 值 = f.states.get('project')
  值.检查.antigravity = { 程序: { 在: true }, 登录: null }
  值.检查.pi = { 程序: { 在: false }, 登录: null }
  值.目录 = [...Agent目录, { key: 'future-agent', 名: '将来的 Agent', 驱动: '待接入' }]
  const page = f.mount()
  await tick()
  const 行 = name => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === name)
  const 检测 = walk(行('Google Antigravity')).find(node => node.type === 'button' && textOf(node) === '检测')
  assert.match(textOf(行('Google Antigravity')), /待检测/)
  await 检测.props.onClick()
  assert.ok(f.calls.some(call => call.url.endsWith('/try') && call.body.key === 'antigravity'))
  assert.match(textOf(行('Pi')), /未安装/)
  assert.equal(walk(行('Pi')).find(node => node.type === 'a')?.props.href, 'https://pi.dev/')
  assert.match(textOf(行('将来的 Agent')), /待接入/)
  assert.equal(walk(行('将来的 Agent')).some(node => node.type === 'button' || node.type === 'a'), false)
  page.unmount()
})

test('Kimi Code、MiniMax Code、Grok Build 在 Agent 管理里各自显示检测和安装入口', async () => {
  const f = fixture(), 项目 = f.states.get('project')
  项目.检查.kimiCode = { 程序: { 在: true }, 登录: null }
  项目.检查.miniMaxCode = { 程序: { 在: false }, 登录: null }
  项目.检查.grok = { 程序: { 在: false }, 登录: null }
  const page = f.mount()
  await tick()
  const 行头 = 名 => {
    const 行 = walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 名)
    assert.ok(行, `Agent 管理列出 ${名}`)
    return 行.children[0]
  }
  assert.match(textOf(行头('Kimi Code')), /待检测/)
  const 检测 = walk(行头('Kimi Code')).find(node => node.type === 'button' && textOf(node) === '检测')
  assert.ok(检测)
  await 检测.props.onClick()
  assert.ok(f.calls.some(call => call.url.endsWith('/try') && call.body.key === 'kimiCode'))

  const MiniMax = Agent目录.find(项 => 项.key === 'miniMaxCode')
  assert.match(textOf(行头('MiniMax Code')), /未安装/)
  const 安装 = walk(行头('MiniMax Code')).find(node => node.type === 'a' && textOf(node).startsWith('安装'))
  assert.ok(MiniMax.安装页)
  assert.equal(安装?.props.href, MiniMax.安装页)
  assert.equal(安装?.props.target, '_blank')
  assert.equal(page.control('允许 Blueprint 把活交给 MiniMax Code').props.disabled, true)
  assert.match(textOf(行头('Grok Build')), /未安装 CLI/)
  assert.equal(walk(行头('Grok Build')).find(node => node.type === 'a')?.props.href, Agent目录.find(项 => 项.key === 'grok').安装页)
  assert.equal(page.control('允许 Blueprint 把活交给 Grok Build').props.disabled, true)
  page.unmount()
})

test('Kimi Code 展开后可显式启动中国大陆授权，原登录入口仍可用', async () => {
  const f = fixture()
  f.states.get('project').检查.kimiCode = { 程序: { 在: true }, 登录: false }
  const page = f.mount()
  await tick()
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
  assert.equal(walk(page.render()).filter(node => node.props?.className === 'bpa-k' && textOf(node) === '默认模型').length,
    Agent目录.filter(项 => 项.驱动 !== '待接入').length)
  const requests = f.calls.filter(call => call.url.includes('/models?')).map(call => new URL(call.url, 'https://local').searchParams)
  assert.ok(requests.every(q => q.get('session') === 'project'))
  assert.deepEqual(new Set(requests.map(q => q.get('agent'))), new Set([null, 'antigravity', 'pi']))
  assert.equal(f.calls.some(call => call.url.endsWith('/save')), false)
  for (const [key, 名, 当前, model] of [['pi', 'Pi', 'vendor/model', 'vendor/another'], ['antigravity', 'Google Antigravity', 'gemini-pro', 'gemini-flash']]) {
    const 下拉 = () => page.control(名 + '用的模型')
    assert.equal(下拉().props.title, '默认模型')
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

test('Pi 待登录时显示登录步骤，重检会验证终端登录结果', async () => {
  const f = fixture(), 值 = f.states.get('project')
  值.检查.pi = { 程序: { 在: true, 版本: '1.10.0' }, 登录: null }
  值.测试.pi = { 通过: false, 需要登录: true, 说明: 'No API key found. See: /local/pi/docs/providers.md' }
  const page = f.mount()
  await tick()
  page.control('Pi 的设置').props.onClick()
  const Pi行 = () => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 'Pi')
  assert.match(textOf(Pi行()), /在 Pi 终端输入 \/login，选择 OpenCode Go、GitHub Copilot/)
  assert.doesNotMatch(textOf(Pi行()), /No API key|providers\.md/)
  const 检测 = walk(Pi行()).find(node => node.type === 'button' && textOf(node) === '检测')
  assert.ok(检测)
  await 检测.props.onClick()
  assert.deepEqual(f.calls.filter(call => call.body?.key === 'pi').map(call => call.url), [
    '/studio/api/subagents/check', '/studio/api/subagents/try',
  ])
  page.unmount()
})

test('Antigravity 丢失检测结果时退出加载状态，重试可显示安装入口', async () => {
  const f = fixture(), 值 = f.states.get('project')
  f.holdChecks(true)
  const page = f.mount()
  await tick()
  const 行 = () => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 'Google Antigravity')
  const 重试 = () => walk(行().children[0]).find(node => node.type === 'button' && textOf(node) === '重试')
  assert.match(textOf(行().children[0]), /检测中/)
  f.holdChecks(false)
  f.pendingChecks.shift()()
  await tick()
  assert.match(textOf(行().children[0]), /状态暂不可用/)
  assert.doesNotMatch(textOf(行().children[0]), /检测中/)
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
  const page = f.mount({ 新项目: true })
  await tick()
  const 行头 = walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 'Google Antigravity').children[0]
  assert.match(textOf(行头), /未安装 CLI/)
  assert.equal(walk(行头).some(node => node.type === 'a' && textOf(node) === '安装 CLI'), true)
  page.unmount()
})

test('旧后端缺少 Antigravity 时仍列出官网安装入口，展开后提示重启', async () => {
  const f = fixture()
  delete f.states.get('defaults').开关.antigravity
  f.states.get('project').目录 = Agent目录.filter(item => item.key !== 'antigravity')
  const page = f.mount()
  await tick()
  const 行 = () => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 'Google Antigravity')
  const 安装 = walk(行().children[0]).find(node => node.type === 'a' && textOf(node) === '安装 CLI')
  assert.equal(安装?.props.href, 'https://antigravity.google/docs/getting-started/?tab=cli#setup')
  assert.match(textOf(行().children[0]), /需重启/)
  page.control('Google Antigravity 的设置').props.onClick()
  assert.match(textOf(行()), /重启 Blueprint 后可检测此 Agent/)
  assert.equal(walk(行()).some(node => node.type === 'button' && textOf(node) === '重试'), false)
  page.unmount()
})

test('后端拒绝检测 Antigravity 时显示重启提示和官网入口', async () => {
  const f = fixture()
  f.states.get('project').拒绝检测 = true
  const page = f.mount()
  await tick()
  const 行 = () => walk(page.render()).find(node => node.type === 'section' && node.props['aria-label'] === 'Google Antigravity')
  const 重试 = walk(行().children[0]).find(node => node.type === 'button' && textOf(node) === '重试')
  await 重试.props.onClick()
  assert.match(textOf(行().children[0]), /需重启/)
  assert.doesNotMatch(textOf(行()), /没有这家 Agent/)
  assert.equal(walk(行().children[0]).some(node => node.type === 'a' && textOf(node) === '安装 CLI'), true)
  page.unmount()
})

test('其他入口关闭本机开关后，保存项目模型不会重新打开它', async () => {
  const f = fixture(), project = f.mount(), defaults = f.mount({ 新项目: true })
  await tick()
  defaults.control('允许 Blueprint 把活交给 Codex').props.onClick(); await tick()
  assert.equal(project.control('允许 Blueprint 把活交给 Codex').props['aria-checked'], false)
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
