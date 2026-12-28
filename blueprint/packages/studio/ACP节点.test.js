import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { realpathSync } from 'node:fs'
import { join } from 'node:path'
import { homedir, tmpdir } from 'node:os'
import { setTimeout as 等 } from 'node:timers/promises'
import { 开信息库, 关信息库, 开节点, 节点Of, 下一层们 } from '../defaults/src/内核/index.js'
import { 外部范围, 程序覆盖 } from '../defaults/src/外部agent/程序.js'
import { 真路径 } from '../defaults/src/隔离.js'
import { ACP在跑, ACP试跑, ACP停, ACP模型目录 } from '../defaults/src/外部agent/ACP会话.js'
import { ACP原生默认模型 } from '../defaults/src/外部agent/ACP模型.js'
import { 写子代理设置 } from '../defaults/src/外部agent/开关.js'
import { Pi连接 } from '../defaults/src/外部agent/Pi连接.js'
import { Agent按键, 外部Agent们 } from '../defaults/src/外部agent/目录.js'
import { 设分工接口 } from '../defaults/src/外部agent/分工MCP.js'
import { 节点动作 } from './src/平台入口.js'
import { 检查一个, 登录命令, 试跑子代理 } from './src/子代理.js'

test('Kimi 中国大陆登录在原生登录命令上显式指定区域', t => {
  程序覆盖.set('kimiCode', { 命令: [process.execPath, 'Kimi CLI'], 登录: ['login'] })
  t.after(() => 程序覆盖.delete('kimiCode'))
  const 通常登录 = 登录命令('kimiCode')
  assert.match(通常登录, /'Kimi CLI' 'login'$/)
  assert.equal(登录命令('kimiCode', 'mainland-cn'), `${通常登录} '--region' 'mainland-cn'`)
  assert.throws(() => 登录命令('kimiCode', 'other'), /登录区域无效/)
  assert.throws(() => 登录命令('pi', 'mainland-cn'), /登录区域无效/)
})

test('TRAE 同时使用共享目录和自定义的私有会话目录', async t => {
  const 根 = realpathSync(await mkdtemp(join(tmpdir(), 'Blueprint-TRAE沙箱测试-')))
  const 私有 = join(根, 'TRAE私有会话')
  const 旧 = process.env.TRAECLI_HOME
  process.env.TRAECLI_HOME = 私有
  t.after(async () => {
    if (旧 === undefined) delete process.env.TRAECLI_HOME
    else process.env.TRAECLI_HOME = 旧
    await rm(根, { recursive: true, force: true })
  })
  const 范围 = 外部范围(根, null, 'trae')
  assert.ok(范围.写.includes(私有))
  assert.ok(范围.写.includes(真路径(join(homedir(), '.trae'))))
})

const 假ACP = String.raw`
import { createInterface } from 'node:readline'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { setTimeout as 等 } from 'node:timers/promises'
const 发 = row => console.log(JSON.stringify({ jsonrpc: '2.0', ...row }))
const 加载 = id => JSON.parse(readFileSync(id + '.json', 'utf8'))
const 存 = (id, turns) => writeFileSync(id + '.json', JSON.stringify(turns))
const Kimi = process.argv[2] === 'kimi'
const Grok = process.argv[2]?.startsWith('grok')
const ZCode = process.argv[2] === 'zcode'
const 豆包 = process.argv[2] === 'doubaoWork'
const 检查分工配置 = params => {
  if (process.argv[3] !== 'check-blueprint-mcp') return
  const [服] = params.mcpServers || []
  const 环境 = new Map(服?.env?.map(项 => [项.name, 项.value]) || [])
  if (服?.name !== 'blueprint' || !服.args?.[0]?.endsWith('分工MCP.mjs') ||
      环境.get('BLUEPRINT_ROOT') !== process.cwd() || 环境.get('BLUEPRINT_API') !== 'http://127.0.0.1:5555/tools' ||
      环境.get('BLUEPRINT_MCP_TOKEN') !== 'scoped-fixture-' + 环境.get('BLUEPRINT_NODE')) throw Error('ACP 会话缺少当前节点的分工接口')
}
if (Grok && process.argv.includes('--version')) { console.log('Grok Build 2.0.5'); process.exit(0) }
if (Grok && (process.env.XAI_API_KEY || process.env.GROK_DISABLE_API_KEY_AUTH !== '1')) throw Error('Grok Build 不应使用按量 API Key')
if (Kimi && process.argv[3] === 'web') {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1')
    const 路径 = /^\/api\/v1\/sessions\/([\w-]+)(\/agents\/main\/turns|:fork)$/.exec(url.pathname)
    if (!路径 || req.headers.authorization !== 'Bearer kimi-fixture-token') { res.writeHead(404).end(); return }
    const [, 会话, 操作] = 路径, 原轮次 = 加载(会话)
    let data
    if (req.method === 'GET' && 操作 === '/agents/main/turns') {
      const turns = 原轮次.map(({ text, at }, i) => ({
        status: 'ended', outcome: 'completed', turn_number: i, ordinal: i,
        items: [{ type: 'user_message', placement: 'opener', origin: { kind: 'user' }, text, created_at: at }],
      }))
      data = { turns, has_more: false }
    } else if (req.method === 'POST' && 操作 === ':fork') {
      let body = ''
      for await (const chunk of req) body += chunk
      const { turn_index } = JSON.parse(body)
      if (!Number.isInteger(turn_index) || !原轮次[turn_index]) { res.writeHead(422).end(); return }
      const 子 = randomUUID()
      存(子, 原轮次.slice(0, turn_index + 1))
      data = { id: 子 }
    } else { res.writeHead(404).end(); return }
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ code: 0, data }))
  })
  server.listen(0, '127.0.0.1', () => 发({ origin: 'http://127.0.0.1:' + server.address().port, token: 'kimi-fixture-token' }))
  await new Promise(() => {})
}
const 读 = createInterface({ input: process.stdin })
let 待, 已开, 当前模型 = 'host/default', 当前档 = 'low', 已认证 = !Grok
const 配置 = () => process.argv[2] === 'native-default' ? [] : [
  { id: '模型开关', category: 'model', type: 'select', currentValue: 当前模型,
    options: [{ group: 'models', name: 'Models', options: [
      { value: 'host/default', name: 'Default model' }, { value: 'host/selected', name: 'Selected model' },
    ] }] },
  { id: 'reasoningEffort', type: 'select', currentValue: 当前档,
    options: [{ value: 当前模型 === 'host/selected' ? 'medium' : 'low' }, { value: 'high', name: 'High' }] },
]
for await (const line of 读) {
  const { id, method, params, result } = JSON.parse(line)
  const 回 = result => 发({ id, result })
  const 进度 = update => 发({ method: 'session/update', params: { sessionId: 已开, update } })
  const 更新 = (text, messageId) => 进度({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text }, ...(Kimi ? {} : { messageId }) })
  switch (method) {
    case 'initialize': {
      const authMethods = [{ id: 'xai.api_key' }]
      if (Grok && process.argv[2] !== 'grok-api-only') authMethods.push({ id: 'cached_token' })
      回({ protocolVersion: 1, agentCapabilities: { loadSession: true, sessionCapabilities: 豆包 ? {} : { resume: {}, fork: {} } }, ...(Grok ? { authMethods } : {}) })
      break
    }
    case 'authenticate':
      if (!Grok || params.methodId !== 'cached_token' || params._meta?.headless !== true) throw Error('Grok Build 需要用本机账号在后台认证')
      if (process.argv[2] === 'grok-expired') { 发({ id, error: { code: -32000, message: 'Login expired' } }); break }
      已认证 = true; 回({}); break
    case 'session/new':
      if (!已认证) throw Error('未认证')
      if (process.cwd().includes('Blueprint-Agent登录检测-')) throw Error('检测登录时不能创建会话')
      检查分工配置(params)
      已开 = randomUUID(); 存(已开, []); 回({ sessionId: 已开, configOptions: 配置() }); break
    case 'session/load':
    case 'session/resume':
      if (!已认证) throw Error('未认证')
      // ZCode 分叉先恢复母会话；这次操作本身不执行节点任务。
      if (!ZCode || params.mcpServers?.length) 检查分工配置(params)
      已开 = params.sessionId; 加载(已开); 回({ configOptions: 配置() }); break
    case 'session/fork': {
      const 母 = 加载(params.sessionId), 锚 = ZCode ? params.target?.messageId : params._meta?.['jetbrains.air.fork']?.messageId
      if (ZCode && (已开 !== params.sessionId || params.target?.kind !== 'message')) throw Error('ZCode 分叉须接回原生会话，并按消息指定位置')
      const 截 = 锚 ? 母.findIndex(turn => turn.id === 锚) + 1 : 母.length
      if (锚 && !截) throw Error('未知锚点')
      const 子 = randomUUID()
      存(子, 母.slice(0, 截))
      回(ZCode ? { forkedSessionId: 子 } : { sessionId: 子 }); break
    }
    case 'session/set_config_option':
      if (process.argv[2] === 'native-default') throw Error('CLI 没有模型配置选项')
      if (params.sessionId !== 已开) throw Error('配置需要有效会话')
      if (params.configId === '模型开关') { 当前模型 = params.value; 当前档 = 当前模型 === 'host/selected' ? 'medium' : 'low' }
      else if (params.configId === 'reasoningEffort') 当前档 = params.value
      else throw Error('必须用 Agent 声明的配置编号')
      回({ configOptions: 配置() }); break
    case 'session/prompt': {
      if (process.cwd().includes('Blueprint-Agent模型-')) throw Error('模型目录请求不能发起对话')
      if (已开 !== params.sessionId) throw Error('没有接上会话')
      const 话 = params.prompt[0].text, 前 = 加载(已开)
      if (process.argv[2] === 'structure-test') {
        writeFileSync('ACP收到的整条消息.txt', 话)
        if (话.endsWith('拒收结构测试')) { 发({ id, error: { code: -32000, message: '测试拒收' } }); break }
        if (话.endsWith('收下后等待结构变化')) {
          const 限 = Date.now() + 5000
          while (!existsSync('ACP等待期间已修改结构') && Date.now() < 限) await 等(15)
          if (!existsSync('ACP等待期间已修改结构')) throw Error('没有收到结构变化测试信号')
        }
      }
      if (话.endsWith('检查过程')) {
        const 等检查 = async 文件 => {
          const 限 = Date.now() + 5000
          while (!existsSync(文件) && Date.now() < 限) await 等(15)
          if (!existsSync(文件)) throw Error('未检查：' + 文件)
        }
        进度({ sessionUpdate: 'agent_thought_chunk', content: { type: 'text', text: '内部测试内容' } })
        await 等检查('ACP思考已读取')
        进度({ sessionUpdate: 'tool_call', toolCallId: 'fixture-tool', title: '搜索', status: 'pending' })
        await 等检查('ACP待执行已读取')
        进度({ sessionUpdate: 'tool_call_update', toolCallId: 'fixture-tool', status: 'in_progress' })
        await 等检查('ACP运行已读取')
        进度({ sessionUpdate: 'tool_call_update', toolCallId: 'fixture-tool', title: '搜索结果', content: [] })
        进度({ sessionUpdate: 'tool_call_update', toolCallId: 'fixture-tool', status: 'completed' })
        更新('初步结果', 'turn-fixture')
        await 等检查('ACP正文已读取')
        更新('发布。', 'turn-fixture'); 回({ stopReason: 'end_turn' })
      } else if (话.endsWith('检查权限')) {
        更新('正在等待许可', '待检测')
        待 = id
        发({ id: 'permission', method: 'session/request_permission', params: { sessionId: 已开,
          toolCall: { title: 'Write note', rawInput: { path: 'note.txt' } }, options: [{ name: 'Allow once', optionId: 'yes', kind: 'allow_once' }] } })
      } else if (话.endsWith('暂停我')) {
        待 = id
        更新('未完成', '不要继承')
      } else {
        const 锚 = (ZCode ? 'msg_' : 'turn-') + (前.length + 1)
        if (话.endsWith('检查模型')) 更新(当前模型 + ' · ' + 当前档, 锚)
        else { 更新('ok ', 锚); 更新(String(前.length + 1), 锚) }
        存(已开, [...前, { id: 锚, ...(Kimi ? { text: 话, at: new Date().toISOString() } : {}) }]); 回({ stopReason: 'end_turn' })
      }
      break
    }
    case 'session/cancel': 发({ id: 待, result: { stopReason: 'cancelled' } }); break
    default:
      if (id === 'permission' && result?.outcome?.optionId === 'yes') 发({ id: 待, result: { stopReason: 'end_turn' } })
  }
}
`

async function 等到(fn) {
  const 限 = Date.now() + 5000
  while (Date.now() < 限) {
    const 回 = await fn()
    if (回) return 回
    await 等(15)
  }
  throw new Error('等待 ACP 响应超时')
}

test('原生 ACP Agent 开始和续聊携带分工工具，工具状态与正文进入对话', async t => {
  const 临时 = realpathSync(await mkdtemp(join(tmpdir(), 'blueprint-acp-live-progress-')))
  设分工接口((根, 编号) => ({ 地址: 'http://127.0.0.1:5555/tools', 凭据: `scoped-fixture-${编号}` }))
  t.after(async () => { 设分工接口(() => process.env.BLUEPRINT_API || ''); await rm(临时, { recursive: true, force: true }) })
  for (const Agent of 外部Agent们.filter(项 => 项.驱动 === 'ACP' && 项.转接 !== 'Pi RPC')) await t.test(Agent.名, async 子测 => {
    const 根 = join(临时, Agent.类型)
    await mkdir(根)
    const 模式 = { kimiCode: 'kimi', grok: 'grok' }[Agent.key] || Agent.key
    // 沙箱允许读取已启动的程序及同目录资源。
    const 本地程序 = join(根, 'ACP进度测试程序.mjs')
    await writeFile(本地程序, 假ACP)
    开信息库(根, { 新建: true })
    程序覆盖.set(Agent.key, { 命令: [process.execPath, 本地程序, 模式, 'check-blueprint-mcp'] })
    const 做 = (动作, 要) => 节点动作(根, { 动作, ...要 })
    const { 编号 } = await 做('加节点', { 类型: Agent.类型, 名字: Agent.名, 外部模型: { model: 'host/default', effort: 'low' } })
    子测.after(async () => { await ACP停(根, 编号); 程序覆盖.delete(Agent.key); 关信息库(根) })
    const 读 = () => 做('Codex对话', { 编号 })
    const 等阶段 = 阶段 => 等到(async () => { const 当前 = await 读(); return 当前.运行进度?.阶段 === 阶段 && 当前 })
    await 做('对节点说', { 编号, 话: '检查过程' })
    assert.ok(!JSON.stringify(await 等阶段('思考')).includes('内部测试内容'))
    await writeFile(join(根, 'ACP思考已读取'), '')
    const 待执行 = await 等阶段('等待工具')
    assert.deepEqual(待执行.条们.at(-1).工具们, [{ 名: '搜索', 状态: '待执行' }])
    await writeFile(join(根, 'ACP待执行已读取'), '')
    const 工具 = await 等阶段('工具')
    assert.deepEqual(工具.运行进度.工具名们, ['搜索'])
    await writeFile(join(根, 'ACP运行已读取'), '')
    const 正文 = await 等阶段('输出')
    assert.equal(正文.条们.at(-1).文, '初步结果')
    await writeFile(join(根, 'ACP正文已读取'), '')
    await 等到(() => !ACP在跑(根, 编号))
    const { 条们, 运行进度 } = await 读()
    assert.equal(运行进度, undefined)
    assert.deepEqual(条们.filter(条 => 条.谁 === Agent.key).map(条 => 条.文 || 条.工具们), [[{ 名: '搜索结果', 状态: '完成' }], '初步结果发布。'])
    await 做('对节点说', { 编号, 话: '续聊' })
    await 等到(() => !ACP在跑(根, 编号))
    assert.equal((await 读()).条们.at(-1)?.状态, 'completed')
    if (Agent.key === 'doubaoWork') assert.equal((await 读()).条们.at(-1)?.分叉锚, undefined)
    if (Agent.key === 'zcode') {
      await 做('对节点说', { 编号, 话: '第三轮' })
      await 等到(() => !ACP在跑(根, 编号))
      const 截点 = (await 读()).条们.filter(条 => 条.分叉锚).at(0)
      assert.match(截点.分叉锚, /^msg_/)
      const { 编号: 子 } = await 做('外部对话分支', { 上一层: 编号, 截至: 截点.at })
      子测.after(() => ACP停(根, 子))
      assert.notEqual(节点Of(开信息库(根), 子).外部.会话, 节点Of(开信息库(根), 编号).外部.会话)
      await 做('对节点说', { 编号: 子, 话: '子节点续聊' })
      await 等到(() => !ACP在跑(根, 子))
      assert.equal((await 做('Codex对话', { 编号: 子 })).条们.at(-1)?.状态, 'completed')
    }
  })
})

test('ACP Agent 未公布模型选择器时，使用原生默认模型启动并续聊', async t => {
  const 临时 = realpathSync(await mkdtemp(join(tmpdir(), 'blueprint-acp-native-default-')))
  const 根 = join(临时, '项目')
  await mkdir(根)
  const 程序 = join(根, 'ACP默认模型测试程序.mjs')
  await writeFile(程序, 假ACP)
  开信息库(根, { 新建: true })
  程序覆盖.set('qoder', { 命令: [process.execPath, 程序, 'native-default'] })
  t.after(async () => { 程序覆盖.delete('qoder'); 关信息库(根); await rm(临时, { recursive: true, force: true }) })
  const 目录 = await ACP模型目录(Agent按键.qoder)
  assert.deepEqual(目录.当前, { model: ACP原生默认模型, effort: '' })
  assert.deepEqual(目录.模型们, [{ id: ACP原生默认模型, 名字: '原生默认模型', 档们: [] }])
  const 做 = (动作, 要) => 节点动作(根, { 动作, ...要 })
  const { 编号 } = await 做('加节点', { 类型: 'qoder', 名字: '原生默认节点', 外部模型: 目录.当前 })
  for (const 话 of ['第一次执行', '继续任务']) {
    await 做('对节点说', { 编号, 话 })
    await 等到(() => !ACP在跑(根, 编号))
    assert.equal((await 做('Codex对话', { 编号 })).条们.at(-1)?.状态, 'completed')
  }
})

test('ACP 节点流式回答、跨启动续聊、原生历史分叉、授权和取消', async t => {
  const 临时 = realpathSync(await mkdtemp(join(tmpdir(), 'blueprint-acp-project-')))
  const 根 = join(临时, '项目')
  await mkdir(根)
  const 程序 = join(根, '测试ACP程序.mjs')
  await writeFile(程序, 假ACP)
  程序覆盖.set('antigravity', { 命令: [process.execPath, 程序] })
  const 库 = 开信息库(根, { 新建: true })
  t.after(async () => {
    for (const 节 of [节点Of(库, 'N0'), ...下一层们(库, 'N0')].filter(Boolean)) await ACP停(根, 节.编号)
    程序覆盖.delete('antigravity')
    关信息库(根)
    await rm(临时, { force: true, recursive: true })
  })
  assert.deepEqual(await ACP模型目录(Agent按键.antigravity), {
    模型们: [{ id: 'host/default', 名字: 'Default model', 档们: ['low', 'high'] },
      { id: 'host/selected', 名字: 'Selected model' }],
    当前: { model: 'host/default', effort: 'low' },
    档们: ['low', 'high'],
  })
  assert.deepEqual(await ACP模型目录(Agent按键.antigravity, { model: 'host/selected' }), {
    模型们: [{ id: 'host/default', 名字: 'Default model' },
      { id: 'host/selected', 名字: 'Selected model', 档们: ['medium', 'high'] }],
    当前: { model: 'host/selected', effort: 'medium' },
    档们: ['medium', 'high'],
  })
  assert.deepEqual(await ACP试跑(Agent按键.antigravity, 根, '检测'), { 文: 'ok 1', stopReason: 'end_turn' })
  const 默认模型 = { model: 'host/selected', effort: 'medium' }
  await 写子代理设置(根, { 模型: { antigravity: 默认模型 } })
  assert.deepEqual(await ACP试跑(Agent按键.antigravity, 根, '检查模型', 默认模型), { 文: 'host/selected · medium', stopReason: 'end_turn' })
  const 做 = (动作, 要 = {}) => 节点动作(根, { 动作, ...要 })
  const { 编号: 母 } = await 做('加节点', { 类型: 'antigravity', 名字: '母节点', 外部模型: 默认模型 })
  const 说 = (编号, 话) => 做('对节点说', { 编号, 话 })
  const 读 = 编号 => 做('Codex对话', { 编号 })
  const 做完 = 编号 => 等到(() => !ACP在跑(根, 编号))
  const { 编号: 未选档 } = await 做('加节点', { 类型: 'antigravity', 名字: '旧节点', 外部模型: { model: 'host/selected' } })
  await 说(未选档, '验证没有配置档位时的提示'); await 做完(未选档)
  assert.match(节点Of(库, 未选档).外部.reason, /请选择此节点的思考强度/)
  assert.ok(!(await 读(未选档)).条们.some(条 => 条.谁 === 'antigravity' && 条.类 === '话'))
  const { 编号: 模型节点 } = await 做('加节点', { 类型: 'antigravity', 名字: '模型节点', 上一层: 母, 外部模型: { model: 'host/selected', effort: 'high' } })
  await 说(模型节点, '检查模型'); await 做完(模型节点)
  await 说(模型节点, '续聊时检查模型'); await 做完(模型节点)
  assert.deepEqual((await 读(模型节点)).条们.filter(条 => 条.谁 === 'antigravity').map(条 => 条.文),
    ['host/selected · high', 'host/selected · high'])
  assert.equal(节点Of(库, 模型节点).外部.model, 'host/selected')
  assert.deepEqual((await 读(模型节点)).条们.filter(条 => 条.类 === '结束').map(条 => [条.model, 条.effort]),
    [['host/selected', 'high'], ['host/selected', 'high']])
  await 说(母, '第一轮'); await 做完(母)
  assert.equal(节点Of(库, 母).外部.model, 'host/selected')
  assert.equal(节点Of(库, 母).外部.effort, 'medium')
  const 会话 = 节点Of(库, 母).外部.会话
  const 第一轮 = (await 读(母)).条们.at(-1)
  assert.equal(第一轮.分叉锚, 'turn-1')
  assert.deepEqual([第一轮.model, 第一轮.effort], ['host/selected', 'medium'])
  await 说(母, '第二轮'); await 做完(母)
  assert.equal(节点Of(库, 母).外部.会话, 会话)
  const { 编号: 子 } = await 做('外部对话分支', { 上一层: 母, 截至: 第一轮.at })
  assert.equal(节点Of(库, 子).上一层, 母)
  assert.notEqual(节点Of(库, 子).外部.会话, 会话)
  await 说(子, '在子节点续聊'); await 做完(子)
  assert.deepEqual((await 读(子)).条们.filter(条 => 条.谁 === 'antigravity').map(条 => 条.文), ['ok 1', 'ok 2'])
  await 说(母, '检查权限')
  const 现场 = await 等到(async () => { const 回 = await 读(母); return 回.权限们?.length && 回 })
  assert.equal(现场.条们.at(-1).文, '正在等待许可')
  await 做('ACP权限', { 编号: 母, 请求: 现场.权限们[0].id, 选项: 'yes' })
  await 做完(母)
  await 说(母, '暂停我')
  await 等到(async () => (await 读(母)).条们.at(-1)?.文 === '未完成')
  assert.equal(await ACP停(根, 母), true)
  assert.equal((await 读(母)).条们.at(-1).状态, 'cancelled')
})

test('ACP 开场和续聊会送当前节点关系，拒收后重试，发送途中新增的关系留到下一轮', async t => {
  const 临时 = realpathSync(await mkdtemp(join(tmpdir(), 'blueprint-acp-node-relations-')))
  const 根 = join(临时, '项目')
  await mkdir(根)
  const 程序 = join(根, 'ACP结构测试程序.mjs')
  await writeFile(程序, 假ACP)
  程序覆盖.set('antigravity', { 命令: [process.execPath, 程序, 'structure-test'] })
  const 库 = 开信息库(根, { 新建: true })
  const 母 = 开节点(库, { 名字: '原来的策划节点' })
  const 做 = (动作, 要) => 节点动作(根, { 动作, ...要 })
  const { 编号 } = await 做('加节点', { 类型: 'antigravity', 名字: '角色设定节点', 上一层: 母,
    外部模型: { model: 'host/default', effort: 'low' } })
  let 分叉
  t.after(async () => {
    for (const id of [编号, 分叉].filter(Boolean)) await ACP停(根, id)
    程序覆盖.delete('antigravity')
    关信息库(根)
    await rm(临时, { recursive: true, force: true })
  })
  const 消息 = () => readFile(join(根, 'ACP收到的整条消息.txt'), 'utf8')
  const 说 = (话, id = 编号) => 做('对节点说', { 编号: id, 话 })
  const 等完 = (id = 编号) => 等到(() => !ACP在跑(根, id))
  const 说完 = async (话, id = 编号, 状态 = 'completed') => {
    await 说(话, id)
    await 等完(id)
    const { 条们 } = await 做('Codex对话', { 编号: id })
    assert.equal(条们.at(-1)?.状态, 状态, JSON.stringify(条们.slice(-2)))
    return 消息()
  }
  const 首次 = await 说完('首次开场')
  assert.match(首次, /角色设定节点/)
  assert.match(首次, /原来的策划节点/)
  const { 条们 } = await 做('Codex对话', { 编号 })
  const 第一轮 = 条们.at(-1)
  assert.equal(第一轮.状态, 'completed')
  assert.equal(await 说完('关系不变时继续'), '关系不变时继续')

  开节点(库, { 名字: '并行调研节点', 并行目标: 母 })
  assert.match(await 说完('拒收结构测试', 编号, 'failed'), /并行调研节点/)
  await 说('收下后等待结构变化')
  const 发送时 = await 等到(async () => {
    const 话 = await 消息()
    return 话.endsWith('收下后等待结构变化') && 话
  })
  assert.match(发送时, /并行调研节点/)
  assert.doesNotMatch(发送时, /运行期间新增的前置/)
  开节点(库, { 名字: '运行期间新增的前置', 并行目标: 母 })
  await writeFile(join(根, 'ACP等待期间已修改结构'), '')
  await 等完()
  assert.match(await 说完('继续并接收新关系'), /运行期间新增的前置/)
  assert.equal(await 说完('接收后继续'), '接收后继续')

  分叉 = (await 做('外部对话分支', { 上一层: 编号, 截至: 第一轮.at })).编号
  assert.ok(节点Of(库, 分叉).外部.会话, '分叉已绑定原生会话')
  assert.notEqual(节点Of(库, 分叉).外部.会话, 节点Of(库, 编号).外部.会话)
  const 分叉首次 = await 说完('分叉中继续', 分叉)
  assert.match(分叉首次, /角色设定节点/)
  assert.ok(分叉首次.includes(分叉))
  assert.equal(await 说完('分叉里接收后继续', 分叉), '分叉里接收后继续')
})

test('Kimi 用 ACP 续聊，按指定轮次创建原生子会话，子会话还可以再次从继承轮次分叉', async t => {
  const 临时 = realpathSync(await mkdtemp(join(tmpdir(), 'blueprint-kimi-project-')))
  const 根 = join(临时, '项目')
  await mkdir(根)
  const 程序 = join(根, 'Kimi协议测试程序.mjs')
  await writeFile(程序, 假ACP)
  程序覆盖.set('kimiCode', { 命令: [process.execPath, 程序, 'kimi'] })
  const 库 = 开信息库(根, { 新建: true })
  t.after(async () => {
    程序覆盖.delete('kimiCode')
    关信息库(根)
    await rm(临时, { force: true, recursive: true })
  })
  const 做 = (动作, 要) => 节点动作(根, { 动作, ...要 })
  const { 编号: 母 } = await 做('加节点', { 类型: 'kimi-code', 名字: 'Kimi 母节点', 外部模型: { model: 'host/default', effort: 'low' } })
  const 说完 = async (编号, 话) => {
    await 做('对节点说', { 编号, 话 })
    await 等到(() => !ACP在跑(根, 编号))
    const { 条们 } = await 做('Codex对话', { 编号 })
    assert.equal(条们.at(-1).状态, 'completed')
    return 条们
  }
  const 会话Of = 编号 => 节点Of(库, 编号).外部.会话
  const 回答 = 条们 => 条们.filter(条 => 条.谁 === 'kimiCode').map(条 => 条.文)
  const 第一轮 = (await 说完(母, '问同一个问题')).at(-1)
  const 原会话 = 会话Of(母)
  assert.match(第一轮.分叉锚, /^kimi:/)
  assert.deepEqual(回答(await 说完(母, '问同一个问题')), ['ok 1', 'ok 2'])
  assert.equal(会话Of(母), 原会话)
  const { 编号: 子 } = await 做('外部对话分支', { 上一层: 母, 截至: 第一轮.at })
  assert.equal(节点Of(库, 子).上一层, 母)
  assert.notEqual(会话Of(子), 原会话)
  assert.deepEqual(回答(await 说完(子, '子节点续聊')), ['ok 1', 'ok 2'])
  const { 编号: 孙 } = await 做('外部对话分支', { 上一层: 子, 截至: 第一轮.at })
  assert.notEqual(会话Of(孙), 会话Of(子))
  assert.deepEqual(回答(await 说完(孙, '继承轮次再分叉')), ['ok 1', 'ok 2'])
  assert.deepEqual(回答(await 说完(母, '母节点继续独立聊天')), ['ok 1', 'ok 2', 'ok 3'])
})

test('Kimi 检测区分套餐不可用和凭证失效', async t => {
  const 临时 = realpathSync(await mkdtemp(join(tmpdir(), 'Blueprint-Kimi检测-')))
  const 程序 = join(临时, 'Kimi套餐检测测试程序.mjs')
  t.after(async () => {
    程序覆盖.delete('kimiCode')
    await rm(临时, { recursive: true, force: true })
  })
  await writeFile(程序, `
    import { createInterface } from 'node:readline'
    for await (const line of createInterface({ input: process.stdin })) {
      const { id, method } = JSON.parse(line)
      if (method === 'initialize') console.log(JSON.stringify({ jsonrpc: '2.0', id, result: {
        protocolVersion: 1, agentCapabilities: { loadSession: true },
      } }))
      if (method === 'session/new') console.log(JSON.stringify({ jsonrpc: '2.0', id, result: { sessionId: 'test-session' } }))
      if (method === 'session/prompt') console.log(JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32000, message: process.argv[2] } }))
    }
  `)
  const 检测 = message => {
    程序覆盖.set('kimiCode', { 命令: [process.execPath, 程序, message] })
    return 试跑子代理('kimiCode')
  }
  const 套餐 = await 检测('Authentication required: Your current subscription does not have access to Kimi Code right now.')
  assert.equal(套餐.通过, false)
  assert.equal(套餐.需要登录, false)
  assert.match(套餐.说明, /当前订阅无法使用 Kimi Code/)
  const 凭证 = await 检测('Authentication failed: 401 Invalid Authentication')
  assert.equal(凭证.通过, false)
  assert.equal(凭证.需要登录, true)
})

test('Grok Build 用本机账号检测并查询模型，开节点后在原生会话继续说', async t => {
  const 临时 = realpathSync(await mkdtemp(join(tmpdir(), 'Blueprint-Grok-项目-')))
  const 根 = join(临时, '项目'), 程序 = join(根, 'Grok协议测试程序.mjs')
  await mkdir(根)
  await writeFile(程序, 假ACP)
  const 原Key = process.env.XAI_API_KEY
  process.env.XAI_API_KEY = '测试用按量Key'
  const 覆盖 = 模式 => 程序覆盖.set('grok', { 命令: [process.execPath, 程序, 模式], 登录: ['login'], 版本参数: ['--version'] })
  const 库 = 开信息库(根, { 新建: true })
  t.after(async () => {
    程序覆盖.delete('grok')
    if (原Key === undefined) delete process.env.XAI_API_KEY
    else process.env.XAI_API_KEY = 原Key
    关信息库(根)
    await rm(临时, { force: true, recursive: true })
  })

  覆盖('grok-api-only')
  const 未登录 = await 检查一个('grok')
  assert.deepEqual([未登录.程序.在, 未登录.登录], [true, false])
  assert.match(未登录.说明, /请先登录 Grok Build 账号/)

  覆盖('grok-expired')
  assert.equal((await 检查一个('grok')).登录, false)
  覆盖('grok')
  const 已登录 = await 检查一个('grok')
  assert.deepEqual([已登录.程序.版本, 已登录.登录], ['Grok Build 2.0.5', true])
  const { 模型们 } = await ACP模型目录(Agent按键.grok)
  assert.deepEqual(模型们.map(项 => 项.id), ['host/default', 'host/selected'])
  assert.deepEqual(await ACP试跑(Agent按键.grok, 根, '检测'), { 文: 'ok 1', stopReason: 'end_turn' })

  const 做 = (动作, 要) => 节点动作(根, { 动作, ...要 })
  const { 编号 } = await 做('加节点', { 类型: 'grok', 名字: 'Grok 节点', 外部模型: { model: 'host/default', effort: 'low' } })
  const 会话Of = () => 节点Of(库, 编号).外部.会话
  await 做('对节点说', { 编号, 话: '第一轮' })
  await 等到(() => !ACP在跑(根, 编号))
  const 原会话 = 会话Of()
  assert.ok(原会话, 节点Of(库, 编号).外部?.reason)
  await 做('对节点说', { 编号, 话: '第二轮' })
  await 等到(() => !ACP在跑(根, 编号))
  assert.equal(会话Of(), 原会话)
  const { 条们 } = await 做('Codex对话', { 编号 })
  assert.deepEqual(条们.filter(条 => 条.谁 === 'grok').map(条 => 条.文), ['ok 1', 'ok 2'])
})

test('Pi 模型切换验证原生服务商、Magpie 网关和实际思考强度', async () => {
  const 假Pi = String.raw`
    import { createInterface } from 'node:readline'
    let model = { provider: 'custom', id: 'models/same' }, thinkingLevel = 'off'
    for await (const line of createInterface({ input: process.stdin })) {
      const { id, type, provider, modelId, level } = JSON.parse(line)
      const response = { id, type: 'response', command: type, success: true }
      if (type === 'get_state') response.data = { model, thinkingLevel }
      else if (type === 'get_available_models') response.data = { models: [
        { provider: 'custom', id: 'models/same', name: 'Same name' },
        { provider: 'second', id: 'models/same', name: 'Same name', reasoning: true,
          thinkingLevelMap: { minimal: null, xhigh: 'xhigh', max: null } },
        { provider: 'invalid/key', id: 'ambiguous' },
      ] }
      else if (type === 'get_available_thinking_levels') response.data = { levels: ['off', 'low', 'medium', 'high', 'xhigh'] }
      else if (type === 'set_model' && model.provider !== provider && provider === 'second' && modelId === 'models/same') {
        model = { provider, id: modelId }
        response.data = model
      } else if (type === 'set_model' && provider === 'blueprint-magpie' && ['group/smoke-route', 'group/wrong-gateway'].includes(modelId)) {
        model = { provider, id: modelId, baseUrl: modelId.endsWith('smoke-route') ? 'http://127.0.0.1:3425/v1' : 'https://example.invalid/v1' }
      } else if (type === 'set_thinking_level' && (model.provider === 'second' && ['high', 'xhigh'].includes(level) ||
        model.provider === 'blueprint-magpie' && level === 'off')) {
        thinkingLevel = level
      } else {
        response.success = false
        response.error = 'Pi 收到错误的模型命令'
      }
      console.log(JSON.stringify(response))
    }
  `
  const Magpie = { provider: 'blueprint-magpie', config: { baseUrl: 'http://127.0.0.1:3425/v1' } }
  const Pi = Pi连接({ argv: [process.execPath, '--input-type=module', '-e', 假Pi] }, {}, tmpdir(), Magpie)
  try {
    assert.deepEqual(await Pi.模型目录(5000), [
      { id: 'custom/models/same', provider: 'custom', 名字: 'Same name · custom', 档们: ['off'] },
      { id: 'second/models/same', provider: 'second', 名字: 'Same name · second', 档们: ['off', 'low', 'medium', 'high', 'xhigh'] },
    ])
    assert.deepEqual(await Pi.当前模型(), { model: 'custom/models/same', effort: 'off' })
    assert.deepEqual(await Pi.设模型({ model: 'second/models/same', effort: 'high' }), { model: 'second/models/same', effort: 'high' })
    assert.deepEqual(await Pi.设模型({ model: 'second/models/same', effort: 'high' }), { model: 'second/models/same', effort: 'high' })
    await assert.rejects(Pi.设模型({ effort: 'max' }), /不提供此思考强度/)
    assert.deepEqual(await Pi.设模型({ effort: 'xhigh' }), { model: 'second/models/same', effort: 'xhigh' })
    await assert.rejects(Pi.设模型({ model: 'models/same' }), /错误的模型命令/)
    assert.deepEqual(await Pi.设模型({ model: 'magpie:group/smoke-route' }), { model: 'magpie:group/smoke-route', effort: 'off' })
    assert.deepEqual(await Pi.设模型({ model: 'second/models/same', effort: 'high' }), { model: 'second/models/same', effort: 'high' })
    await assert.rejects(Pi.设模型({ model: 'magpie:group/wrong-gateway' }), /没有应用 Blueprint 的 Magpie 网关/)
  } finally { Pi.关() }
})
