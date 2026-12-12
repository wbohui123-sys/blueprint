import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const 源 = readFileSync(new URL('./界面模式.js', import.meta.url), 'utf8')

function 起(存着 = null) {
  const 存 = new Map(存着 ? [['blueprint.mode', 存着]] : [])
  const 槽们 = []
  const context = vm.createContext({
    document: { documentElement: { dataset: {} }, title: '' },
    localStorage: { getItem: k => 存.get(k) ?? null, setItem: (k, v) => 存.set(k, v) },
    react: { useSyncExternalStore: (_订, 取) => 取(), createElement: (type, props) => ({ type, props }), useEffect: 做 => { 做() } },
    AppFrame: 'AppFrame', BlueprintFrame: 'BlueprintFrame', use界面语言: () => {}, 译: 句 => 句,
  })
  vm.runInContext(源 + '\nthis.api = { 切界面, 是dsh界面, 按界面, BlueprintModeFrame, 注册界面切换, 订界面模式 };', context)
  const 选过 = []
  const ctx = { slots: { inject: (_名, 挂) => 挂(), register: (选项, 件) => 槽们.push({ 选项, 件 }) },
    get: name => name === 'layout' ? { selectPanel: id => { 选过.push(id) } } : undefined }
  context.api.注册界面切换(ctx)
  return { ...context.api, 存, 页: context.document, 槽们, 选过 }
}

test('界面模式：装上默认是 dsh 原样（11-21 用户：装上 dsh 还是原样）；本机没记过就是 dsh', () => {
  const 界 = 起()
  assert.equal(界.页.documentElement.dataset.bpMode, 'dsh')
  assert.equal(界.BlueprintModeFrame({}).type, 'AppFrame')
})

test('界面模式：记过 Blueprint 就是 Blueprint；切到 dsh 改页面标记、标题、记在本机，框架和改装处都画原生那份，订阅的人收到通知', () => {
  const 界 = 起('blueprint')
  assert.equal(界.页.documentElement.dataset.bpMode, 'blueprint')
  assert.equal(界.BlueprintModeFrame({}).type, 'BlueprintFrame')
  const 包 = 界.按界面('原生', '改过')
  assert.equal(包({}).type, '改过')
  let 通知 = 0
  界.订界面模式(() => { 通知++ })
  界.切界面('dsh')
  assert.equal(通知, 1)
  assert.equal(界.是dsh界面(), true)
  assert.equal(界.页.documentElement.dataset.bpMode, 'dsh')
  assert.equal(界.页.title, 'DeepSeek Harness')
  assert.equal(界.存.get('blueprint.mode'), 'dsh')
  assert.equal(界.BlueprintModeFrame({}).type, 'AppFrame')
  assert.equal(包({}).type, '原生')
  界.切界面('dsh')
  assert.equal(通知, 1, '同一种不再通知')
})

test('界面模式：上次停在 dsh，打开还是 dsh；切回的入口在 dsh 侧栏插件／自动化任务那一列（12-02），点了退回对话再切进 Blueprint', () => {
  const 界 = 起('dsh')
  assert.equal(界.页.documentElement.dataset.bpMode, 'dsh')
  assert.deepEqual(界.槽们.map(槽 => 槽.选项.name), ['main', 'sidebar.panellist'], '对话顶栏不再放')
  const [页, 项] = 界.槽们
  assert.equal(项.选项.id, 页.选项.key, '侧栏那一项点了 selectPanel(id)，要有同 key 的 main 页')
  const 画布 = readFileSync(new URL('../canvas/画布.js', import.meta.url), 'utf8')
  const 画布键 = [...画布.matchAll(/name: ["']main["'], key: ["']([^"']+)["']/g)].map(m => m[1])
  assert.ok(画布键.length > 0)
  assert.ok(!画布键.includes(页.选项.key), '和画布的 main 登记重名会把图纸顶掉（12-02 白屏）')
  assert.ok(项.选项.order > 10, '排在自动化任务后面')
  assert.equal(项.选项.label(), 'Blueprint')
  assert.equal(项.件({ size: 16 }).type, 'svg')
  页.件({})
  assert.deepEqual(界.选过, [null], '先退回对话，下次切回 dsh 不停在空页上')
  assert.equal(界.是dsh界面(), false)
  assert.equal(界.存.get('blueprint.mode'), 'blueprint')
})

test('从 dsh 切回 Blueprint 一律停在主页（11-28 用户：「一律回主页」），不照 dsh 开着的对话进项目', () => {
  const 框 = readFileSync(new URL('./框架.js', import.meta.url), 'utf8')
  const 起 = 框.indexOf('if (从dsh切回.current)'), 段 = 框.slice(起, 框.indexOf('}', 起))
  assert.ok(起 > 0)
  assert.match(段, /actions\.showBlueprintHome\(\)/)
  assert.doesNotMatch(段, /openProject/)
})
