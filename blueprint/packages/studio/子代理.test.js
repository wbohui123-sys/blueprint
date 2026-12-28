// 外部节点三盏灯（11-25）：检测查出程序不在或没登录，这家的测试记录作废（宿主靠"测试记录还通过"判能不能派这家）。
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile, mkdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { 子代理HTTP, 查Magpie安装 } from './src/子代理.js'
import { 平台HTTP } from './src/平台入口.js'
import { 创建Agent默认设置 } from '../defaults/src/外部agent/默认设置.js'
import { 外部Agent们 } from '../defaults/src/外部agent/目录.js'
import { 读子代理开关, 写子代理设置 } from '../defaults/src/外部agent/开关.js'
import { 开信息库, 关信息库, 节点们 } from '../defaults/src/index.js'
import { 可派外置们, 测试记录文件 } from '../defaults/src/外部agent/可派.js'

const 假默认 = { read: async () => ({ 开关: {}, 模型: { codex: {}, claudeCode: {} } }), write: async () => {} }
const 请求 = (method, body) => ({ method, url: '/x', async *[Symbol.asyncIterator]() { if (body) yield JSON.stringify(body) } })
const 适配执行者 = ['codex', 'claudeCode', 'pi']
const 测试接口 = (响应, 依赖) => 子代理HTTP(响应, {
  读Magpie: async () => ({ 已连接: false, 模型们: [] }), 检测Magpie安装: () => null, ...依赖,
})

test('加节点入口只读已启用且通过测试的记录，不等程序和网关，完整检查可撤下失效入口', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'blueprint-agent-preview-'))
  t.after(() => rm(根, { recursive: true, force: true }))
  const 文件 = join(根, '测试.json'), model = 'magpie:deepseek/flash'
  await writeFile(文件, JSON.stringify({
    codex: { 通过: true }, piMagpie: { 通过: true, model }, claudeCode: { 通过: true }, kimiCode: { 通过: false },
  }))
  const 开关 = { codex: true, pi: true, claudeCode: false, kimiCode: true }
  const 模型 = { pi: { model } }
  const 检测 = []
  const json = (_, code, body) => body.value
  const agents = 测试接口(json, {
    默认设置: { read: async () => ({ 开关, 模型 }) }, 测试记录路径: 文件,
    检查: async key => { 检测.push(key); return { 程序: { 在: true }, 登录: false } },
    读Magpie: async () => { 检测.push('网关'); return { 已连接: false, 模型们: [] } },
  })
  const 平台 = 平台HTTP(json, { projectRootOf: async () => 根, 外部状态: agents.外部状态 })
  const 预读 = (参数 = '') => 平台({ method: 'GET', url: '/studio/api/platform?加节点=1&仅入口=1' + 参数 })
  const 页 = await 预读()
  assert.deepEqual(页.外部们.map(x => x.键), ['codex', 'pi'])
  assert.deepEqual(Object.keys(页).sort(), ['外部们', 'dsh', '导入会话'].sort())
  await 写子代理设置(根, { 模型: { pi: { model: 'magpie:other/model' } } })
  assert.deepEqual((await 预读('&项目=当前')).外部们.map(x => x.键), ['codex'])
  assert.deepEqual(检测, [])
  const 实时 = await agents.外部状态(null)
  assert.equal(实时.就绪.codex, false)
  assert.equal(实时.就绪.pi, false)
  assert.deepEqual((await 预读()).外部们, [])
})

test('Agent 常驻独立于启用状态，按本机设置保存并在各项目读取', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'blueprint-pinned-agents-'))
  t.after(() => rm(根, { recursive: true, force: true }))
  const 建接口 = () => 测试接口((res, _status, body) => { res.body = body }, {
    默认设置: 创建Agent默认设置(根), 项目根Of: async () => 根,
  })
  let http = 建接口()
  const 请求接口 = async (path, body) => {
    const res = {}
    await http({ ...请求(body ? 'POST' : 'GET', body), url: path,
      headers: { host: 'local', origin: 'http://local', 'content-type': 'application/json' } }, res, path.split('?')[0])
    return res.body
  }
  const 勾选 = (agent, on, session) => 请求接口('/api/subagents/switch', { key: '常驻', agent, on, session })
  assert.deepEqual((await 请求接口('/api/subagents')).value.常驻, {})
  assert.equal((await 勾选('dsh', true)).ok, false)
  const 保存 = await Promise.all([勾选('claudeCode', true, '项目'), 勾选('qoder', true)])
  assert.ok(保存.every(项 => 项.ok))
  await 请求接口('/api/subagents/defaults', { 改动: { 偏好: { dsh: '普通工作' } } })
  http = 建接口()
  const 主列表 = (await 请求接口('/api/subagents?session=另一个项目')).value
  assert.deepEqual(主列表.常驻, { claudeCode: true, qoder: true })
  assert.equal(主列表.开关.claudeCode, false)
  assert.equal(主列表.开关.qoder, false)
  assert.deepEqual((await 勾选('qoder', false)).value.常驻, { claudeCode: true })
})

test('Magpie 安装与网关分开检测，连接按钮才打开已安装的桌面应用', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'blueprint-magpie-installed-'))
  t.after(() => rm(根, { recursive: true, force: true }))
  const 应用 = join(根, 'magpie.app')
  const 查安装 = () => 查Magpie安装({ 应用目录们: [根], 平台: 'darwin', 环境: { HOME: 根, PATH: '' } })
  const 打开了 = []
  const 模型 = { id: 'magpie:group/test', 名字: 'Test', 档们: [] }
  let 在线 = false, 模型们 = [模型], 目录失败 = false
  const http = 测试接口((res, _status, body) => { res.body = body }, {
    默认设置: 创建Agent默认设置(根), 检测Magpie安装: 查安装,
    读Magpie: async () => ({ 已连接: 在线, 模型们: 在线 && !目录失败 ? 模型们 : [], ...(目录失败 ? { 目录失败 } : {}) }),
    打开Magpie: async path => { 打开了.push(path); 在线 = true },
  })
  const call = async (path, method = 'GET', origin = 'http://local', body) => {
    const res = {}
    await http({ ...请求(method, body), url: path, headers: { host: 'local', origin, 'content-type': 'application/json' } },
      res, path.split('?')[0])
    return res.body
  }
  assert.deepEqual((await call('/api/subagents/magpie')).value, { 已启用: true, 已连接: false, 已安装: false, 模型们: [], 适配执行者 })
  await mkdir(join(应用, 'Contents', 'MacOS'), { recursive: true })
  await writeFile(join(应用, 'Contents', 'MacOS', 'magpie'), '')
  assert.deepEqual((await call('/api/subagents/magpie?refresh=1')).value, { 已启用: true, 已连接: false, 已安装: true, 模型们: [], 适配执行者 })
  assert.equal((await call('/api/subagents/magpie/connect', 'POST', 'http://elsewhere')).ok, false)
  assert.deepEqual(打开了, [])
  const 结果 = (await call('/api/subagents/magpie/connect', 'POST')).value
  assert.deepEqual(结果, { 已启用: true, 已连接: true, 已安装: true, 模型们: [模型], 适配执行者 })
  assert.deepEqual(打开了, [应用])
  const 切换 = '/api/subagents/magpie/switch'
  assert.equal((await call(切换, 'POST', 'http://elsewhere', { on: false })).ok, false)
  assert.deepEqual((await call(切换, 'POST', 'http://local', { on: false })).value,
    { ...结果, 已启用: false })
  const 默认 = 创建Agent默认设置(根)
  await 默认.write({ 开关: { codex: true } })
  assert.equal((await 默认.read()).Magpie启用, false, '保存其他 Agent 的开关不改变 Magpie 开关')
  assert.equal((await call('/api/subagents/magpie/connect', 'POST')).value.已启用, false)
  assert.deepEqual(打开了, [应用])
  const 尝试启用 = () => call(切换, 'POST', 'http://local', { on: true })
  在线 = false
  const 离线 = await 尝试启用()
  assert.equal(离线.ok, false)
  assert.equal(离线.value.已连接, false)
  assert.equal(离线.value.已启用, false)
  assert.deepEqual((await call('/api/subagents/magpie/connect', 'POST')).value, { ...结果, 已启用: false })
  assert.deepEqual(打开了, [应用, 应用])
  目录失败 = true
  assert.match((await 尝试启用()).message, /目录暂不可用/)
  目录失败 = false
  模型们 = []
  assert.match((await 尝试启用()).message, /没有可用模型/)
  assert.equal((await 默认.read()).Magpie启用, false)
  模型们 = [模型]
  assert.deepEqual((await 尝试启用()).value, 结果)
})

test('Claude Code 的 Magpie 模型可单独设定和检测，未登录原生账号也可派工', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'blueprint-magpie-settings-'))
  t.after(() => rm(根, { recursive: true, force: true }))
  const 文件 = join(根, 'Agent检测.json')
  const 默认设置 = 创建Agent默认设置(根)
  const 行 = { id: 'magpie:group/design', 名字: 'Design', 档们: ['high'], 来源: 'magpie' }
  const 网关 = { 已连接: true, 模型们: [行] }
  const 试过 = []
  const http = 测试接口((res, status, body) => Object.assign(res, { status, body }), {
    默认设置, 测试记录路径: 文件, 项目根Of: async () => 根,
    检查: async () => ({ 程序: { 在: true }, 登录: false }),
    查Claude模型: async ({ 设置 }) => 设置.model === 行.id
      ? { 当前: { model: 行.id, effort: 'high' } }
      : { 模型们: [{ id: 'sonnet', 名字: 'Sonnet' }] },
    读Magpie: async () => 网关,
    试跑: async (key, { 设置 }) => { 试过.push({ key, ...设置 }); return { 通过: true } },
  })
  const call = async (url, body) => {
    const res = {}
    await http({ ...请求(body ? 'POST' : 'GET', body), url }, res, url.split('?')[0])
    return res.body
  }
  const 模型 = { model: 行.id, effort: 'high' }
  assert.deepEqual((await call('/api/subagents/magpie')).value, { ...网关, 已启用: true, 已安装: true, 适配执行者 })
  const 另查 = (await call('/api/subagents/models?agent=claudeCode&session=项目&model=' + encodeURIComponent(行.id))).value.claudeCode
  assert.deepEqual(另查.当前, 模型)
  assert.deepEqual(另查.模型们.map(row => row.id), ['sonnet', 行.id])
  assert.equal((await call('/api/subagents/save', { session: '项目', 改动: { 模型: { claudeCode: 模型 } } })).ok, true)
  assert.equal((await call('/api/subagents/switch', { session: '项目', key: 'claudeCode', on: true })).ok, false)
  assert.equal((await call('/api/subagents/try', { key: 'claudeCode', session: '项目', ...模型 })).value.就绪.claudeCode, true)
  assert.deepEqual(试过, [{ key: 'claudeCode', ...模型 }])
  assert.equal((await call('/api/subagents/switch', { session: '项目', key: 'claudeCode', on: true })).ok, true)
  const 目录 = (await call('/api/subagents/models?agent=claudeCode&session=项目')).value.claudeCode
  assert.deepEqual(目录.模型们.map(row => row.id), ['sonnet', 行.id])
  assert.deepEqual(可派外置们(文件), [])
  assert.deepEqual(可派外置们(文件, { claudeCode: 模型 }), ['claude-code'])
  网关.已连接 = false
  网关.模型们 = []
  await call('/api/subagents/magpie?refresh=1')
  assert.equal((await call('/api/subagents?session=项目')).value.就绪.claudeCode, false)
})

test('Codex 和 Pi 共享 Magpie 目录，各自检测网关模型并保留原生目录', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'blueprint-magpie-model-selection-'))
  t.after(() => rm(根, { recursive: true, force: true }))
  const 默认 = 创建Agent默认设置(根)
  const 行 = { id: 'magpie:group/shared', 名字: 'Shared', 档们: ['high', 'ultra'], 来源: 'magpie' }
  const 网关 = { 已连接: true, 模型们: [行] }
  const Codex模型 = { id: 'gpt-test', 名字: 'GPT Test', 档们: ['medium'] }
  const Pi模型 = { id: 'provider/shared', 名字: 'Shared', 档们: ['off'] }
  const Pi查询 = [], 试过 = []
  const http = 测试接口((res, status, body) => Object.assign(res, { status, body }), {
    默认设置: 默认, 项目根Of: async () => 根,
    检查: async () => ({ 程序: { 在: true }, 登录: false }),
    查模型: async () => [Codex模型], 查Codex当前: async ({ 设置 }) => ({
      当前: 设置.model === 行.id ? { model: 行.id, effort: 'ultra' } : { model: Codex模型.id, effort: 'medium' },
    }),
    查ACP模型: async (agent, { model }) => {
      assert.equal(agent.key, 'pi')
      Pi查询.push(model)
      return model === 行.id ? { 模型们: [Pi模型, { ...行 }], 当前: { model, effort: 'off' } }
        : { 模型们: [Pi模型], 当前: { model: Pi模型.id, effort: 'off' } }
    },
    读Magpie: async () => 网关,
    试跑: async (key, { 设置 }) => { 试过.push([key, 设置]); return { 通过: true } },
  })
  const call = async (url, body) => {
    const res = {}
    await http({ ...请求(body ? 'POST' : 'GET', body), url }, res, url.split('?')[0])
    return res.body
  }
  const path = '/api/subagents'
  const 项目原设置 = (await call(path + '/models?agent=codex&session=项目')).value.codex.设置
  const 另查 = (await call(path + '/models?agent=codex&session=项目&model=' + encodeURIComponent(行.id))).value.codex
  assert.deepEqual(另查.当前, { model: 行.id, effort: 'ultra' })
  assert.deepEqual(另查.设置, 项目原设置, '单独查询不应改掉项目默认模型')
  assert.equal((await call(path + '/save', { session: '项目', 改动: { 模型: { codex: { model: 行.id } } } })).ok, true)
  assert.deepEqual((await call(path + '/models?agent=codex&session=项目')).value.codex.当前, { model: 行.id, effort: 'ultra' })
  const Pi网关 = (await call(path + '/models?agent=pi&session=项目&model=' + encodeURIComponent(行.id))).value.pi
  assert.deepEqual(Pi网关.当前, { model: 行.id, effort: 'off' })
  assert.deepEqual(Pi网关.模型们, [Pi模型, { ...行, 档们: ['off', 'high'] }])
  const 模型 = { codex: { model: 行.id, effort: 'high' }, pi: { model: 行.id, effort: 'off' } }
  assert.equal((await call(path + '/save', { session: '项目', 改动: { 模型 } })).ok, true)
  const { codex } = (await call(path + '/models?agent=codex&session=项目')).value
  assert.deepEqual(codex.模型们, [Codex模型, 行])
  assert.deepEqual(codex.当前, 模型.codex)
  const { pi } = (await call(path + '/models?agent=pi&session=项目&model=' + encodeURIComponent(行.id))).value
  assert.deepEqual(pi.模型们, [Pi模型, { ...行, 档们: ['off', 'high'] }])
  assert.deepEqual(pi.当前, 模型.pi)
  assert.deepEqual(Pi查询, [行.id])
  for (const key of Object.keys(模型)) {
    const body = { key, session: '项目', ...模型[key] }
    assert.equal((await call(path + '/try', body)).value.就绪[key], true)
  }
  assert.deepEqual(试过, Object.entries(模型))
  assert.equal((await call(path + '/model', { session: '项目', key: 'antigravity', ...模型.codex })).ok, false)
  await 默认.write({ ...await 默认.read(), Magpie启用: false })
  const 保存Codex开关 = on => call(path + '/save', { session: '项目', 改动: { 开关: { codex: on } } })
  assert.equal((await 保存Codex开关(false)).value.开关.codex, false)
  const 已开启 = (await 保存Codex开关(true)).value
  assert.equal(已开启.开关.codex, true)
  assert.equal(已开启.可启用.codex, true)
  assert.equal(已开启.就绪.codex, false)
  assert.equal(已开启.原生测试.codex, null)
  assert.equal(已开启.测试.codex.通过, true)
  assert.deepEqual(已开启.模型.codex, 模型.codex)
  assert.equal((await 默认.read()).Magpie启用, false)
  assert.deepEqual((await call(path + '/models?agent=codex&session=项目')).value.codex.模型们, [Codex模型])
  await 默认.write({ ...await 默认.read(), Magpie启用: true })
  assert.equal((await call(path + '?session=项目')).value.就绪.codex, true)
  assert.deepEqual(试过, Object.entries(模型), '打开开关不重复跑模型检测')
  网关.已连接 = false
  网关.模型们 = []
  await call(path + '/magpie?refresh=1')
  assert.equal((await call(path + '?session=项目')).value.就绪.codex, false)
  assert.equal((await call(path + '/model', { session: '项目', key: 'pi', model: Pi模型.id })).ok, true)
  assert.equal((await call(path + '?session=项目')).value.就绪.pi, false, 'Magpie 的试跑记录不能当作原生试跑通过')
})

test('首页模型目录按 Agent 列出，仅读取已启用且通过检测的账号模型', async t => {
  const 夹 = await mkdtemp(join(tmpdir(), 'blueprint-home-models-'))
  t.after(() => rm(夹, { recursive: true, force: true }))
  const 文件 = join(夹, '测试.json')
  await writeFile(文件, JSON.stringify({ codex: { 通过: true }, claudeCode: { 通过: true }, antigravity: { 通过: true }, pi: { 通过: true } }))
  const 开关 = { codex: true, claudeCode: false, antigravity: true, pi: true }
  const 查询 = []
  const Codex = [{ id: 'gpt-test', 名字: 'GPT Test', 默认档: 'medium', 档们: ['medium', 'high'] }]
  const Antigravity = [{ id: 'gemini-test', 名字: 'Gemini Test', 档们: ['low', 'high'] }]
  const Anti当前 = { model: 'gemini-test', effort: 'high' }
  const 接口 = 测试接口((res, _code, body) => { res.body = body }, {
    默认设置: { read: async () => ({ 开关, 模型: { codex: { model: 'gpt-test' } } }) },
    测试记录路径: 文件,
    检查: async () => ({ 程序: { 在: true }, 登录: true }),
    查模型: async () => { 查询.push('codex'); return Codex },
    查Codex当前: async () => null,
    查Claude模型: async () => null,
    查ACP模型: async Agent => {
      查询.push(Agent.key)
      if (Agent.key === 'pi') throw new Error('无法读取模型')
      return { 模型们: Antigravity, 当前: Anti当前 }
    },
  })
  const 读 = async (path = '/api/subagents/home-models') => {
    const res = {}
    await 接口(请求('GET'), res, path)
    assert.equal(res.body.ok, true, res.body.message)
    return res.body.value
  }
  const [首次, 同时] = await Promise.all([读(), 读()])
  assert.deepEqual(首次, 同时)
  assert.deepEqual(首次.外部们.map(项 => 项.key), 外部Agent们.map(项 => 项.key))
  const 项Of = (value, key) => value.外部们.find(项 => 项.key === key)
  assert.deepEqual(项Of(首次, 'codex'), { key: 'codex', 可用: true, 模型们: Codex, 当前: { model: 'gpt-test', effort: '' } })
  assert.deepEqual(项Of(首次, 'claudeCode'), { key: 'claudeCode', 可用: false, 模型们: [], 当前: null })
  assert.deepEqual(项Of(首次, 'antigravity'), { key: 'antigravity', 可用: true, 模型们: Antigravity, 当前: Anti当前 })
  assert.deepEqual(项Of(首次, 'pi'), { key: 'pi', 可用: true, 模型们: [], 当前: null })
  assert.deepEqual(查询.sort(), ['antigravity', 'codex', 'pi'])

  开关.claudeCode = true
  开关.antigravity = false
  const 改开关后 = await 读()
  assert.deepEqual(项Of(改开关后, 'antigravity'), { key: 'antigravity', 可用: false, 模型们: [], 当前: null })
  const Claude = 项Of(改开关后, 'claudeCode').模型们
  assert.ok(Claude.every(行 => 行.id))
  assert.ok(Claude.find(项 => 项.id === 'sonnet').档们.includes('high'))
  assert.deepEqual((await 读('/api/subagents/models')).codex.模型们, Codex)
  assert.deepEqual(查询.sort(), ['antigravity', 'codex', 'pi'], '并发读取和复用缓存不会重复启动 Agent')
})

test('新外部 Agent 兼容旧设置，启用后进入首页和节点目录', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'blueprint-coding-agents-'))
  t.after(() => rm(根, { recursive: true, force: true }))
  const 新Agent们 = {
    kimiCode: { executor: 'kimi-code', 模型: { id: 'kimi/code', 名字: 'Kimi 测试模型', 档们: ['high'] } },
    miniMaxCode: { executor: 'minimax-code', 模型: { id: 'minimax/code', 名字: 'MiniMax 测试模型', 档们: ['high'] } },
    grok: { executor: 'grok', 模型: { id: 'grok-4.7', 名字: 'Grok 4.7', 档们: ['high'] } },
    zcode: { executor: 'zcode', 模型: { id: 'zcode/test-model', 名字: 'ZCode 测试模型', 档们: ['high'] } },
    doubaoWork: { executor: 'doubao-work', 模型: { id: 'doubao/test-model', 名字: '豆包测试模型', 档们: ['high'] } },
    trae: { executor: 'trae', 模型: { id: 'trae/test-model', 名字: 'TRAE 测试模型', 档们: ['high'] } },
    qoder: { executor: 'qoder', 模型: { id: 'qoder/test-model', 名字: 'Qoder 测试模型', 档们: ['high'] } },
    codeBuddy: { executor: 'codebuddy', 模型: { id: 'codebuddy/test-model', 名字: 'CodeBuddy 测试模型', 档们: ['high'] } },
    qwenCode: { executor: 'qwen-code', 模型: { id: 'qwen/test-model', 名字: 'Qwen 测试模型', 档们: ['high'] } },
    copilot: { executor: 'copilot', 模型: { id: 'copilot/test-model', 名字: 'Copilot 测试模型', 档们: ['high'] } },
    devin: { executor: 'devin', 模型: { id: 'devin/test-model', 名字: 'Devin 测试模型', 档们: ['high'] } },
    openCode: { executor: 'opencode', 模型: { id: 'opencode/test-model', 名字: 'OpenCode 测试模型', 档们: ['high'] } },
  }
  const 旧模型 = { model: 'legacy-codex-model', effort: 'medium' }
  await writeFile(join(根, 'Agent默认设置.json'), JSON.stringify({
    version: 1, 设置: { 开关: { dsh: true, codex: false, claudeCode: false }, 模型: { codex: 旧模型 } },
  }))
  const 默认 = 创建Agent默认设置(根), 查询 = [], 测试 = []
  const json = (res, _status, body) => { res.body = body }
  const Agents = 测试接口(json, {
    默认设置: 默认,
    检查: async () => ({ 程序: { 在: true }, 登录: null }),
    试跑: async key => { 测试.push(key); return { 通过: true } },
    查ACP模型: async Agent => {
      查询.push(Agent.key)
      const 模型 = 新Agent们[Agent.key].模型
      return { 模型们: [模型], 当前: { model: 模型.id, effort: 'high' } }
    },
  })
  const 平台 = 平台HTTP(json, { projectRootOf: async () => null, 外部状态: Agents.外部状态 })
  const 请求接口 = async (path, body, handler = Agents) => {
    const res = {}
    await handler({ ...请求(body ? 'POST' : 'GET', body), url: '/studio' + path }, res, path.split('?')[0])
    return res.body
  }
  const 首页读 = async () => (await 请求接口('/api/subagents/home-models')).value.外部们
  const 节点可选 = async () => (await 请求接口('/api/platform?加节点=1', undefined, 平台)).value.外部们.map(项 => 项.键)
  const 首次 = await 默认.read()
  assert.deepEqual(首次.模型.codex, 旧模型)
  const 首页初值 = await 首页读()
  for (const key of Object.keys(新Agent们)) {
    assert.equal(首次.开关[key], false)
    assert.deepEqual(首次.模型[key], { model: '', effort: '' })
    assert.deepEqual(首页初值.find(项 => 项.key === key), { key, 可用: false, 模型们: [], 当前: null })
    const 提前启用 = await 请求接口('/api/subagents/switch', { key, on: true })
    assert.equal(提前启用.ok, false)
    assert.match(提前启用.message, /还没测试通过/)
  }
  assert.deepEqual(查询, [])
  assert.deepEqual(await 节点可选(), [])

  for (const key of Object.keys(新Agent们)) {
    assert.equal((await 请求接口('/api/subagents/try', { key })).value.就绪[key], true)
    assert.equal((await 首页读()).find(项 => 项.key === key).可用, false)
    assert.equal((await 请求接口('/api/subagents/switch', { key, on: true })).ok, true)
  }
  const 首页待选 = await 首页读()
  for (const [key, { 模型 }] of Object.entries(新Agent们)) {
    assert.deepEqual(首页待选.find(项 => 项.key === key), {
      key, 可用: true, 模型们: [模型], 当前: { model: 模型.id, effort: 'high' },
    })
    assert.equal((await 创建Agent默认设置(根).read()).开关[key], true)
  }
  assert.deepEqual(测试, Object.keys(新Agent们))
  assert.deepEqual([...new Set(查询)].sort(), Object.keys(新Agent们).sort())
  assert.deepEqual(await 节点可选(), Object.values(新Agent们).map(项 => 项.executor))
  assert.deepEqual((await 默认.read()).模型.codex, 旧模型)
})

test('模型目录按项目读实际启动设置，查询 Antigravity 另一模型不覆盖当前模型', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'blueprint-agent-model-project-'))
  t.after(() => rm(根, { recursive: true, force: true }))
  await 写子代理设置(根, { 模型: { codex: { model: 'project-gpt', effort: 'high' }, claudeCode: { model: 'sonnet' } } })
  const 查了 = []
  const 接口 = 测试接口((res, _code, body) => { res.body = body }, {
    默认设置: 假默认,
    项目根Of: async session => { assert.equal(session, 'project-session'); return 根 },
    认项目: async ({ 项目 }) => { assert.equal(项目, 根); return 根 },
    查模型: async () => [],
    查Claude模型: async ({ 根: cwd, 设置 }) => {
      assert.equal(cwd, 根)
      assert.equal(设置.model, 'sonnet')
      return { 当前: { model: 'claude-sonnet-test', effort: 'medium' }, 模型们: [{ id: 'claude-sonnet-test', 名字: 'Claude Sonnet' }] }
    },
    查ACP模型: async (_Agent, { model }) => {
      查了.push(model)
      return { 当前: { model: model || 'gemini-default', effort: model ? 'low' : 'high' }, 档们: ['low', 'high'] }
    },
  })
  const 读 = async query => {
    const res = {}
    await 接口({ ...请求('GET'), url: `/studio/api/subagents/models?${query}` }, res, '/api/subagents/models')
    assert.equal(res.body.ok, true, res.body.message)
    return res.body.value
  }
  assert.deepEqual((await 读(`agent=codex&project=${encodeURIComponent(根)}`)).codex.当前, { model: 'project-gpt', effort: 'high' })
  assert.deepEqual((await 读('agent=claudeCode&session=project-session')).claudeCode.当前, { model: 'claude-sonnet-test', effort: 'medium' })
  assert.deepEqual((await 读('agent=antigravity&model=gemini-other')).antigravity.当前, { model: 'gemini-other', effort: 'low' })
  assert.deepEqual((await 读('agent=antigravity')).antigravity.当前, { model: 'gemini-default', effort: 'high' })
  await 读('agent=antigravity&model=gemini-other')
  assert.deepEqual(查了, ['gemini-other', ''])
})

test('Pi 节点模型目录含默认模型和思考档，单独读取并复用缓存', async () => {
  const 目录 = {
    模型们: [{ id: 'team/compatible/instruct', 名字: '测试模型', 档们: ['off', 'medium', 'high'] }],
    当前: { model: 'team/compatible/instruct', effort: 'medium' },
  }
  const 查询 = []
  const 接口 = 测试接口((res, _code, body) => { res.body = body }, {
    默认设置: 假默认,
    查模型: async () => { assert.fail('读取 Pi 时不能启动 Codex') },
    查ACP模型: async Agent => { 查询.push(Agent.key); return 目录 },
  })
  const 读Pi = async (刷新 = false) => {
    const res = {}
    const req = { ...请求('GET'), url: '/studio/api/subagents/models?agent=pi' + (刷新 ? '&refresh=1' : '') }
    await 接口(req, res, '/api/subagents/models')
    return res.body
  }
  assert.deepEqual(await 读Pi(), { ok: true, value: { pi: 目录 } })
  assert.deepEqual(await 读Pi(), { ok: true, value: { pi: 目录 } })
  assert.deepEqual(查询, ['pi'])
  await 读Pi(true)
  assert.deepEqual(查询, ['pi', 'pi'])
})

test('已启用的 Pi 添加套餐后，重新检测会刷新首页模型目录', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'blueprint-pi-subscription-models-'))
  t.after(() => rm(根, { recursive: true, force: true }))
  const 文件 = join(根, '测试记录.json')
  await writeFile(文件, JSON.stringify({ pi: { 通过: true } }))
  let 模型们 = [{ id: 'github-copilot/shared' }]
  const 接口 = 测试接口((res, _status, body) => { res.body = body }, {
    默认设置: { read: async () => ({ 开关: { pi: true }, 模型: {} }) },
    测试记录路径: 文件,
    检查: async () => ({ 程序: { 在: true }, 登录: null }),
    试跑: async () => ({ 通过: true }),
    查ACP模型: async () => ({ 模型们, 当前: { model: 模型们[0].id } }),
  })
  const 调用 = async (path, body) => {
    const res = {}
    await 接口(请求(body ? 'POST' : 'GET', body), res, '/api/subagents/' + path)
    assert.equal(res.body.ok, true, res.body.message)
    return res.body.value
  }
  const 首页Pi = async () => (await 调用('home-models')).外部们.find(项 => 项.key === 'pi')
  assert.deepEqual((await 首页Pi()).模型们, 模型们)
  模型们 = [...模型们, { id: 'opencode-go/shared' }]
  assert.equal((await 首页Pi()).模型们.length, 1)
  await 调用('try', { key: 'pi' })
  assert.deepEqual((await 首页Pi()).模型们, 模型们)
})

test('管理页可以保存 Pi 和 Antigravity 的项目默认模型并校验思考档', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'blueprint-acp-default-models-'))
  t.after(() => rm(根, { recursive: true, force: true }))
  const defaults = 创建Agent默认设置(join(根, '本机设置'))
  const 模型 = { pi: { model: 'team/compatible/instruct', effort: 'high' }, antigravity: { model: 'gemini-pro', effort: 'low' } }
  const 接口 = 测试接口((res, _status, body) => { res.body = body }, {
    默认设置: defaults,
    项目根Of: async () => 根,
    查ACP模型: async ({ key }) => {
      const { model, effort } = 模型[key]
      return { 模型们: [{ id: model, 档们: [effort] }], 当前: { model, effort: 'medium' } }
    },
  })
  const 调用 = async (rel, method, body) => {
    const res = {}
    await 接口({ ...请求(method, body), url: '/studio' + rel }, res, rel.split('?')[0])
    return res.body
  }
  const 保存 = await 调用('/api/subagents/save', 'POST', { session: 'project', 改动: { 模型 } })
  assert.equal(保存.ok, true, 保存.message)
  for (const [key, 选] of Object.entries(模型)) {
    assert.deepEqual(读子代理开关(根).模型[key], 选)
    assert.deepEqual((await defaults.read()).模型[key], 选)
    const 目录 = await 调用('/api/subagents/models?session=project&agent=' + key, 'GET')
    assert.deepEqual(目录.value[key].当前, 选)
  }
  const 拒绝 = await 调用('/api/subagents/save', 'POST', { session: 'project',
    改动: { 模型: { pi: { ...模型.pi, effort: 'unsupported' } } } })
  assert.equal(拒绝.ok, false)
  assert.deepEqual(读子代理开关(根).模型.pi, 模型.pi)
})

test('账号状态失效时丢掉在途旧目录，重新试跑成功后首页读取新账号模型', async () => {
  let 登录 = true, 查了几次 = 0, 回旧目录
  const 新账号 = [{ id: 'new-account', 名字: '新账号模型' }]
  const 旧查询已开始 = new Promise(完成 => { 回旧目录 = 完成 })
  const 接口 = 测试接口((res, _code, body) => { res.body = body }, {
    默认设置: { read: async () => ({ 开关: { codex: true } }) },
    检查: async () => ({ 程序: { 在: true }, 登录 }),
    试跑: async () => ({ 通过: true }),
    查Claude模型: async () => null,
    查模型: () => {
      查了几次++
      if (查了几次 === 1) return new Promise(完成 => { 回旧目录(完成) })
      return 查了几次 === 2 ? [{ id: 'login-in-progress', 名字: '登录中的模型' }] : 新账号
    },
  })
  const 请求接口 = async (path, body) => {
    const res = {}
    await 接口(请求(body ? 'POST' : 'GET', body), res, path)
    assert.equal(res.body.ok, true, res.body.message)
    return res.body.value
  }
  const 旧目录 = 请求接口('/api/subagents/models')
  const 完成旧查询 = await 旧查询已开始
  登录 = false
  await 请求接口('/api/subagents/check', { key: 'codex' })
  assert.equal((await 请求接口('/api/subagents/models')).codex.模型们[0].id, 'login-in-progress')
  登录 = true
  await 请求接口('/api/subagents/check', { key: 'codex' })
  await 请求接口('/api/subagents/try', { key: 'codex', model: '', effort: '' })
  const 首页 = await 请求接口('/api/subagents/home-models')
  assert.deepEqual(首页.外部们.find(项 => 项.key === 'codex').模型们, 新账号)
  完成旧查询([{ id: 'old-account', 名字: '旧账号模型' }])
  assert.deepEqual((await 旧目录).codex.模型们, [])
  assert.deepEqual((await 请求接口('/api/subagents/models')).codex.模型们, 新账号)
  assert.equal(查了几次, 3)
})

test('检测（11-25）：程序不在或没登录，这家的测试记录作废；三盏灯全绿的才进可派名单', async t => {
  const 夹 = await mkdtemp(join(tmpdir(), 'bp-agents-'))
  t.after(() => rm(夹, { recursive: true, force: true }))
  const 文件 = 测试记录文件(join(夹, 'sessions'))
  assert.equal(文件, join(夹, 'storages', 'blueprint_agents', '测试.json'))
  await mkdir(dirname(文件), { recursive: true })
  await writeFile(文件, JSON.stringify({ codex: { 通过: true }, claudeCode: { 通过: true } }))
  assert.deepEqual(可派外置们(文件), ['codex', 'claude-code'])
  const 状态 = { codex: { 程序: { 在: true }, 登录: true }, claudeCode: { 程序: { 在: true }, 登录: false } }
  const 回们 = []
  const 接口 = 测试接口((res, code, body) => 回们.push(body), { 测试记录路径: 文件, 默认设置: 假默认, 项目根Of: async () => null, 检查: async key => 状态[key] })
  await 接口(请求('POST', { key: 'codex' }), {}, '/api/subagents/check')
  assert.ok(回们.at(-1).ok)
  assert.deepEqual(JSON.parse(await readFile(文件, 'utf8')).codex, { 通过: true }, '程序、登录都亮：codex 的记录留着')
  await 接口(请求('POST', { key: 'claudeCode' }), {}, '/api/subagents/check')
  const 记录 = JSON.parse(await readFile(文件, 'utf8'))
  assert.equal(记录.claudeCode, undefined, '没登录：Claude Code 的测试记录作废')
  assert.deepEqual(可派外置们(文件), ['codex'], '只有 codex 还在可派名单里')
  状态.codex = { 程序: { 在: false, 说明: '找不到' }, 登录: null }
  await 接口(请求('POST', {}), {}, '/api/subagents/check')
  assert.deepEqual(可派外置们(文件), [], '两家一起查：程序不在的也作废')
  assert.deepEqual(可派外置们(null), [], '没有记录文件：一家都不派')
})

test('初次使用时外置节点都关闭，在任一项目开启后跨项目和重启保留', async t => {
  const dataRoot = await mkdtemp(join(tmpdir(), 'blueprint-agent-state-'))
  const 甲 = join(dataRoot, '旧项目'), 乙 = join(dataRoot, '另一个项目'), 文件 = join(dataRoot, '测试.json')
  t.after(() => { 关信息库(甲); 关信息库(乙); return rm(dataRoot, { recursive: true, force: true }) })
  for (const 项目 of [甲, 乙]) {
    await mkdir(项目)
    开信息库(项目, { 新建: true })
  }
  const 默认 = 创建Agent默认设置(dataRoot)
  const 外部都关 = Object.fromEntries(外部Agent们.map(项 => [项.key, false]))
  const 都关 = { dsh: true, ...外部都关 }
  assert.deepEqual((await 默认.read()).开关, 都关)
  await 写子代理设置(甲, { 开关: { codex: false, claudeCode: true } })
  await 写子代理设置(乙, { 开关: { codex: true, claudeCode: false } })
  await writeFile(文件, JSON.stringify({ codex: { 通过: true }, claudeCode: { 通过: true } }))
  const 登录 = { codex: true, claudeCode: false }
  const json = (res, _code, body) => { res.body = body }
  const 重启 = () => {
    const agents = 测试接口(json, { 默认设置: 创建Agent默认设置(dataRoot), 测试记录路径: 文件,
      项目根Of: async session => [甲, 乙].includes(session) ? session : null,
      检查: async key => ({ 程序: { 在: true }, 登录: 登录[key] }),
      试跑: async key => ({ 通过: key === 'pi' }) })
    const platform = 平台HTTP(json, { projectRootOf: async ({ 项目 }) => 项目, 外部状态: agents.外部状态 })
    return { agents, platform }
  }
  const call = async (handler, url, body) => {
    const res = {}
    await handler({ ...请求(body ? 'POST' : 'GET', body), url }, res, url.split('?')[0].replace('/studio', ''))
    return res.body
  }
  const 首次 = 重启()
  await 首次.agents.刷新已有测试()
  assert.deepEqual((await call(首次.agents, '/api/subagents/status')).value.开关, 都关)
  const 读设置 = (agents, 项目 = '') => call(agents, `/api/subagents?session=${encodeURIComponent(项目)}`).then(response => response.value)
  const 可选 = (platform, 项目 = '') => call(platform, `/studio/api/platform?项目=${encodeURIComponent(项目)}&加节点=1`)
    .then(response => response.value.外部们.map(x => x.键))
  for (const 项目 of ['', 甲, 乙]) {
    assert.deepEqual((await 读设置(首次.agents, 项目)).开关, 都关)
    assert.deepEqual(await 可选(首次.platform, 项目), [])
  }
  const 保存偏好 = await call(首次.agents, '/api/subagents/save', { session: 甲, 改动: { 偏好: { dsh: '修改旧项目偏好' } } })
  assert.equal(保存偏好.ok, true)
  assert.deepEqual((await 默认.read()).开关, 都关)
  const 拒绝 = await call(首次.agents, '/api/subagents/save', { session: 甲, 改动: { 开关: { claudeCode: true } } })
  assert.equal(拒绝.ok, false)
  assert.match(拒绝.message, /还没登录/)
  assert.equal((await call(首次.agents, '/api/subagents?session=不存在')).ok, false)
  const 开启 = await call(首次.agents, '/api/subagents/save', { session: 甲, 改动: { 开关: { codex: true } } })
  assert.equal(开启.ok, true)
  const { agents, platform } = 重启()
  assert.deepEqual((await call(agents, '/api/subagents/status')).value, { 开关: { ...都关, codex: true }, 就绪: { ...外部都关, codex: true } })
  for (const 项目 of ['', 甲, 乙]) {
    assert.deepEqual(await 可选(platform, 项目), ['codex'])
    assert.deepEqual((await 读设置(agents, 项目)).开关, { ...都关, codex: true })
  }
  assert.equal(读子代理开关(甲).开关.claudeCode, true, '不用改写旧项目的历史开关')
  const 创建 = (项目, 类型) => call(platform, '/studio/api/platform', { 项目, 动作: '加节点', 类型, 名字: '外置节点' })
  assert.equal((await 创建(乙, 'claude-code')).ok, false)
  assert.equal((await 创建(乙, 'codex')).ok, true)
  登录.codex = false
  assert.equal((await 创建(乙, 'codex')).ok, false)
  assert.equal(节点们(开信息库(乙)).length, 1)
  assert.equal((await call(agents, '/api/subagents/switch', { session: 乙, key: 'codex', on: false })).ok, true)
  assert.deepEqual((await call(agents, '/api/subagents/status')).value.开关, 都关)
  assert.deepEqual((await 读设置(agents, 甲)).开关, 都关)
  assert.deepEqual(await 可选(platform, 甲), [])

  assert.equal((await call(agents, '/api/subagents/switch', { key: 'pi', on: true })).ok, false)
  const Pi检测 = await call(agents, '/api/subagents/try', { key: 'pi', session: 乙 })
  assert.equal(Pi检测.value.就绪.pi, true)
  assert.equal((await call(agents, '/api/subagents/switch', { key: 'pi', on: true })).ok, true)
  assert.deepEqual(await 可选(platform, 甲), ['pi'])
  const Pi节点 = await 创建(乙, 'pi')
  assert.equal(Pi节点.ok, true)
  assert.equal(节点们(开信息库(乙)).find(节 => 节.编号 === Pi节点.value.编号)?.类型, 'pi')
})
