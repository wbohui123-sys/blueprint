import test from 'node:test'
import assert from 'node:assert/strict'
import 子进程 from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, realpath, rm, writeFile, mkdir } from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as 等 } from 'node:timers/promises'

const 假Pi = String.raw`
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'
import { setTimeout as 等 } from 'node:timers/promises'

if (process.argv.includes('--version')) {
  console.log('1.10.0')
  process.exit(0)
}

assert.equal(process.env.BLUEPRINT_TEST_WINDOWS_ACL, '1', 'Pi 节点必须由测试 ACL runner 启动')
const 配置目录 = process.env.PI_CODING_AGENT_DIR
assert.deepEqual(readdirSync(配置目录).sort(), ['auth.json', 'models.json', 'settings.json'])
const 配置Of = 文件 => JSON.parse(readFileSync(join(配置目录, 文件), 'utf8'))
const 登录 = 配置Of('auth.json')
assert.deepEqual(登录.local, { type: 'api_key', key: 'test-only-account' })
assert.equal(登录.oauthFixture.account, 'private-fixture-account')
assert.deepEqual(配置Of('settings.json'), { defaultProvider: 'local', defaultModel: 'model' })
const 参数 = process.argv.slice(2)
assert.equal(参数[参数.indexOf('--mode') + 1], 'rpc')
const 会话目录 = 参数[参数.indexOf('--session-dir') + 1]
let sessionId = randomUUID(), entries = [], thinkingLevel = 'off'
const 模型们 = 配置Of('models.json').providers.local.models.map(item => ({ ...item, provider: 'local' }))
let model = 模型们[0]
const 每档 = ['off', 'low', 'medium', 'high']
const 命令们 = new Map()
const { default: 装桥 } = await import(pathToFileURL(参数[参数.indexOf('--extension') + 1]))
const 服务们 = new Map()
装桥({ registerMcpServer: (name, config) => 服务们.set(name, config), registerCommand: (name, command) => 命令们.set(name, command) })
async function 检查分工() {
  const { command, args, env } = 服务们.get('blueprint')
  assert.equal(env.ELECTRON_RUN_AS_NODE, '1')
  assert.equal(env.BLUEPRINT_ROOT, process.cwd())
  const 桥 = spawn(command, args, { env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'inherit'], timeout: 5000 })
  const 行 = createInterface({ input: 桥.stdout })[Symbol.asyncIterator]()
  const 请 = async (id, method, params) => {
    桥.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n')
    const 回 = JSON.parse((await 行.next()).value)
    assert.equal(回.id, id)
    assert.equal(回.error, undefined)
    return 回.result
  }
  try {
    const 握手 = await 请(1, 'initialize', { protocolVersion: '2025-06-18' })
    assert.equal(握手.serverInfo.name, 'blueprint')
    桥.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n')
    const { tools } = await 请(2, 'tools/list', {})
    const 提案 = tools.find(tool => tool.name === 'propose_nodes')
    const 节点参数 = 提案.inputSchema.properties.nodes.items.properties
    assert.deepEqual(节点参数.type.enum, ['普通', 'pi'])
    assert.ok(!Object.hasOwn(节点参数, 'master'))
    const 回执 = await 请(3, 'tools/call', { name: 'propose_nodes', arguments: { nodes: [
      { key: 'review', name: '资料核对', type: 'pi' },
    ] } })
    assert.equal(回执.isError, undefined, 回执.content[0].text)
    assert.match(回执.content[0].text, /摆给用户了/)
  } finally { 桥.stdin.end() }
}
const 存 = () => writeFileSync(join(会话目录, 'Pi测试_' + sessionId + '.jsonl'), JSON.stringify({ sessionId, entries }))
const 发 = 行 => process.stdout.write(JSON.stringify(行) + '\n')
async function 等检查(文件) {
  const 限 = Date.now() + 5000
  while (!existsSync(文件) && Date.now() < 限) await 等(15)
  assert.ok(existsSync(文件), 文件)
}
for await (const line of createInterface({ input: process.stdin })) {
  const { id, type, ...params } = JSON.parse(line)
  const 回 = data => 发({ id, type: 'response', command: type, success: true, data })
  switch (type) {
    case 'get_state': 回({ sessionId, model, thinkingLevel }); break
    case 'get_available_models': 回({ models: 模型们 }); break
    case 'get_entries': 回({ entries, leafId: entries.at(-1)?.id }); break
    case 'get_available_thinking_levels': 回({ levels: 每档 }); break
    case 'set_model':
      model = 模型们.find(item => item.provider === params.provider && item.id === params.modelId)
      assert.ok(model)
      回({ model }); break
    case 'set_thinking_level': thinkingLevel = params.level; 回({}); break
    case 'get_commands': 回({ commands: [...命令们.keys()].map(name => ({ name, source: 'extension' })) }); break
    case 'set_session_name': 回({}); break
    case 'switch_session': {
      const saved = JSON.parse(readFileSync(params.sessionPath, 'utf8'))
      sessionId = saved.sessionId; entries = saved.entries
      回({ cancelled: false }); break
    }
    case 'prompt': {
      const [命令, 锚] = params.message.split(' ')
      if (命令 === '/blueprint-fork') {
        await 命令们.get('blueprint-fork').handler(锚, {
          sessionManager: { getEntry: id => entries.find(item => item.id === id) },
          fork(id, { position }) {
            assert.equal(position, 'at')
            entries = entries.slice(0, entries.findIndex(entry => entry.id === id) + 1)
            sessionId = randomUUID()
            存()
          },
        })
        回({ disposition: 'handled' }); break
      }
      const 检测 = params.message.endsWith('只回复两个字母：ok')
      if (检测) {
        // 模拟 Pi 续期，同时尝试更改不允许写回的字段和其他凭据。
        writeFileSync(join(配置目录, 'auth.json'), JSON.stringify({
          local: { type: 'api_key', key: 'sandbox-replacement-not-persisted' },
          oauthFixture: { type: 'oauth', access: 'fixture-access-new', refresh: 'fixture-refresh-new', expires: 200,
            account: 'sandbox-account-not-persisted' },
        }))
      }
      const 文 = 检测 ? 'ok' : 'Windows Pi reply ' + (entries.length + 1)
      const item = { id: randomUUID(), text: 文 }
      entries.push(item)
      存()
      回({ disposition: 'accepted' })
      if (params.message.endsWith('第一轮')) {
        if (entries.length === 1) await 检查分工()
        发({ type: 'message_update', assistantMessageEvent: { type: 'thinking_delta', delta: '内部测试内容' } })
        await 等检查('Pi思考已读取')
        发({ type: 'tool_execution_start', toolCallId: 'tool-bash', toolName: 'bash', args: { command: '测试参数' } })
        发({ type: 'tool_execution_start', toolCallId: 'tool-read', toolName: 'read' })
        await 等检查('Pi工具已读取')
        发({ type: 'tool_execution_end', toolCallId: 'tool-read', isError: true })
        发({ type: 'tool_execution_end', toolCallId: 'tool-bash', isError: false })
        发({ type: 'message_update', assistantMessageEvent: { type: 'text_delta', delta: 文.slice(0, 7) } })
        await 等检查('Pi正文已读取')
        发({ type: 'message_update', assistantMessageEvent: { type: 'text_delta', delta: 文.slice(7) } })
      } else 发({ type: 'message_update', assistantMessageEvent: { type: 'text_delta', delta: 文 } })
      发({ type: 'agent_end', messages: [{ role: 'assistant', stopReason: 'stop' }] })
      发({ type: 'agent_settled', aborted: false }); break
    }
    default: throw Error('测试 Pi 不认识指令 ' + type)
  }
}
`

const 假ACL = String.raw`
import { spawn } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { once } from 'node:events'

export const workspaceWriteSid = () => 'S-1-5-21-1000'
export const tempWriteSid = () => 'S-1-5-21-1001'
export class AclSandbox {
  constructor(options) { this.options = options }
  async init() {}
  dispose() {}
  spawn({ command, args, cwd, stdio }) {
    appendFileSync(process.env.BLUEPRINT_TEST_WINDOWS_ACL_LOG,
      JSON.stringify({ options: this.options, cwd, args, stdio, fork: process.env.BLUEPRINT_PI_FORK,
        config: process.env.PI_CODING_AGENT_DIR }) + '\n')
    const child = spawn(command, args, { cwd, stdio, env: { ...process.env, BLUEPRINT_TEST_WINDOWS_ACL: '1' } })
    return { pid: child.pid, async wait() {
      const [exitCode] = await once(child, 'exit')
      return { exitCode, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) }
    } }
  }
}
`

test('Windows Pi 经项目 ACL 启动，检测模型、通过 MCP 提交待确认方案、跨进程续聊并从指定轮次分叉', async t => {
  const 临时 = await realpath(await mkdtemp(join(tmpdir(), 'Blueprint-Windows-Pi-')))
  let 恢复 = () => {}, 清理项目 = async () => {}
  t.after(async () => {
    try { await 清理项目() }
    finally {
      恢复()
      await rm(临时, { force: true, recursive: true })
    }
  })
  const 根 = join(临时, '项目 A'), Pi配置 = join(临时, '用户 Pi 配置'), 其他项目 = join(临时, '项目 B')
  const 专用配置 = join(Pi配置, 'blueprint-windows')
  await Promise.all([根, 其他项目, join(专用配置, 'extensions')].map(path => mkdir(path, { recursive: true })))
  const 程序 = join(临时, 'Pi协议测试.mjs'), ACL库 = join(临时, 'WindowsACL测试.mjs')
  const 定向模块 = join(临时, 'WindowsACL模块替身.mjs'), 启动记录 = join(临时, 'WindowsACL启动记录.jsonl')
  const 禁写记录 = join(临时, 'WindowsACL禁写记录.jsonl'), Windows根 = join(临时, 'Windows系统根')
  const 持久凭据 = join(专用配置, 'auth.json')
  const 种子凭据 = {
    local: { type: 'api_key', key: 'test-only-account' },
    oauthFixture: { type: 'oauth', access: 'fixture-access-old', refresh: 'fixture-refresh-old', expires: 100,
      account: 'private-fixture-account' },
  }
  await Promise.all([
    writeFile(程序, 假Pi), writeFile(ACL库, 假ACL),
    writeFile(join(Pi配置, 'auth.json'), JSON.stringify({ local: { type: 'api_key', key: '別的用户配置' } })),
    writeFile(持久凭据, JSON.stringify(种子凭据)),
    writeFile(join(专用配置, 'models.json'), JSON.stringify({ providers: { local: { models: [
      { id: 'model', name: 'Local', reasoning: true }, { id: 'alternate', name: 'Alternate', reasoning: true },
    ] } } })),
    writeFile(join(专用配置, 'settings.json'), JSON.stringify({ defaultProvider: 'local', defaultModel: 'model' })),
    writeFile(join(专用配置, 'extensions', '不得加载.mjs'), 'throw new Error("不应把持久扩展复制给刚启动的 Pi")'),
    writeFile(join(专用配置, '其它账户缓存.json'), '{}'),
    writeFile(定向模块, `import 子进程 from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { registerHooks, syncBuiltinESMExports } from 'node:module'
Object.defineProperty(process, 'platform', { value: 'win32' })
process.env.SystemRoot = ${JSON.stringify(Windows根)}
const exec = 子进程.execFileSync
子进程.execFileSync = (程序, 参数, 选项) => {
  if (程序 === ${JSON.stringify(join(Windows根, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'))}) {
    appendFileSync(${JSON.stringify(禁写记录)}, JSON.stringify({ args: 参数,
      dirs: JSON.parse(选项.env.BLUEPRINT_ACL_PROTECTED_DIRS), sid: 选项.env.BLUEPRINT_ACL_WRITE_SID }) + '\\n')
    return Buffer.alloc(0)
  }
  return exec(程序, 参数, 选项)
}
syncBuiltinESMExports()
registerHooks({ resolve(specifier, context, next) {
  if (specifier === '@deepseek-ai/dsh-sandbox-windows-acl' || /[\\\\/]dsh-sandbox-windows-acl[\\\\/]lib[\\\\/]index\\.js$/.test(specifier)) {
    return { url: ${JSON.stringify(pathToFileURL(ACL库).href)}, shortCircuit: true }
  }
  return next(specifier, context)
} })
`),
  ])
  const 平台 = Object.getOwnPropertyDescriptor(process, 'platform')
  const 启动 = 子进程.spawn
  const 临时环境 = { PI_CODING_AGENT_DIR: Pi配置, BLUEPRINT_TEST_WINDOWS_ACL_LOG: 启动记录, BLUEPRINT_DATA_HOME: 临时 }
  const 原环境 = Object.fromEntries(Object.keys(临时环境).map(key => [key, process.env[key]]))
  Object.defineProperty(process, 'platform', { value: 'win32' })
  Object.assign(process.env, 临时环境)
  子进程.spawn = (命令, 参数, 选项) => 启动(命令, 参数?.[0]?.endsWith('WindowsAgent启动.mjs')
    ? ['--import', pathToFileURL(定向模块).href, ...参数] : 参数, 选项)
  syncBuiltinESMExports()
  恢复 = () => {
    子进程.spawn = 启动
    syncBuiltinESMExports()
    Object.defineProperty(process, 'platform', 平台)
    for (const [key, value] of Object.entries(原环境)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }

  const { Agent按键 } = await import('../defaults/src/外部agent/目录.js')
  const { ACP在跑, ACP现场, ACP模型目录, ACP停 } = await import('../defaults/src/外部agent/ACP会话.js')
  const { 程序覆盖, Pi项目会话目录 } = await import('../defaults/src/外部agent/程序.js')
  const { 开信息库, 关信息库, 节点Of, 文档夹 } = await import('../defaults/src/内核/index.js')
  const { 节点动作, 平台HTTP } = await import('./src/平台入口.js')
  const { 开分工服务 } = await import('./src/分工服务.js')
  const { 设分工接口 } = await import('../defaults/src/外部agent/分工MCP.js')
  const { 创建Agent默认设置 } = await import('../defaults/src/外部agent/默认设置.js')
  const { 树Of } = await import('./src/新名册.js')
  const { 检查一个, 试跑子代理 } = await import('./src/子代理.js')
  程序覆盖.set('pi', { 命令: [process.execPath, 程序], 登录: [], 版本参数: ['--version'] })
  const 库 = 开信息库(根, { 新建: true }), 编号们 = []
  清理项目 = async () => {
    for (const 编号 of 编号们) await ACP停(根, 编号)
    程序覆盖.delete('pi')
    关信息库(根)
  }

  const { 程序: 安装, 登录命令 } = await 检查一个('pi')
  assert.deepEqual([安装.在, 安装.版本], [true, '1.10.0'])
  assert.ok(登录命令.includes(专用配置), 'Windows 登录写入独立的凭据目录')
  const 目录 = await ACP模型目录(Agent按键.pi, { 根, model: 'local/alternate' })
  assert.deepEqual(目录.模型们.map(项 => 项.id), ['local/model', 'local/alternate'])
  assert.deepEqual(目录.当前, { model: 'local/alternate', effort: 'off' })
  const 试跑 = await 试跑子代理('pi', { 设置: { model: 'local/alternate', effort: 'high' } })
  assert.equal(试跑.通过, true, 试跑.说明)
  const 等续期限 = Date.now() + 5000
  let 续期结果 = JSON.parse(await readFile(持久凭据, 'utf8'))
  while (续期结果.oauthFixture.expires !== 200 && Date.now() < 等续期限) {
    await 等(15)
    续期结果 = JSON.parse(await readFile(持久凭据, 'utf8'))
  }
  assert.deepEqual(续期结果, {
    ...种子凭据,
    oauthFixture: { ...种子凭据.oauthFixture, access: 'fixture-access-new', refresh: 'fixture-refresh-new', expires: 200 },
  }, '退出时只保存现有登录的正常 OAuth 续期')

  const 做 = (动作, 参数) => 节点动作(根, { 动作, ...参数 })
  const 会话Of = 编号 => 节点Of(库, 编号).外部.会话
  const 说完 = async (编号, 话) => {
    await 做('对节点说', { 编号, 话 })
    const 限 = Date.now() + 5000
    while (ACP在跑(根, 编号) && Date.now() < 限) await 等(15)
    const { 条们 } = await 做('Codex对话', { 编号 })
    assert.equal(条们.at(-1)?.状态, 'completed', JSON.stringify(条们.slice(-3)))
    return 条们
  }
  const 回答 = 条们 => 条们.filter(条 => 条.谁 === 'pi' && 条.类 === '话').map(条 => 条.文)
  const { 编号: 母 } = await 做('加节点', { 类型: 'pi', 名字: 'Windows Pi', 外部模型: { model: 'local/alternate', effort: 'off' } })
  编号们.push(母)
  await 创建Agent默认设置().write({ 开关: { dsh: true, pi: true, codex: true } })
  const 测试记录 = join(临时, 'Agent检测记录.json')
  await writeFile(测试记录, JSON.stringify({ pi: { 通过: true }, codex: { 通过: false } }))
  let 监听错误
  const 服务 = 开分工服务(平台HTTP((res, code, body) => {
    res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body))
  }, { projectRootOf: async ({ 项目 }) => 项目, 测试记录路径: () => 测试记录 }), error => { 监听错误 = error })
  t.after(() => { 服务.关闭(); 设分工接口(() => process.env.BLUEPRINT_API || '') })
  for (let i = 0; i < 50 && !监听错误 && !服务.连接(根, 母); i++) await 等(20)
  assert.ifError(监听错误)
  assert.ok(服务.连接(根, 母), '本机分工服务已监听')
  设分工接口(服务.连接)
  const 读 = () => 做('Codex对话', { 编号: 母 })
  const 等阶段 = async (阶段, 就绪 = () => true) => {
    const 限 = Date.now() + 5000
    while (Date.now() < 限) {
      const 当前 = await 读()
      if (当前.运行进度?.阶段 === 阶段 && 就绪(当前.条们)) return 当前
      await 等(15)
    }
    assert.fail(`Pi 没有进入${阶段}阶段`)
  }
  await 做('对节点说', { 编号: 母, 话: '第一轮' })
  const 思考中 = await 等阶段('思考')
  const [方案] = 树Of(根).方案们
  assert.equal(方案.提的, 母)
  assert.deepEqual(方案.节点们.map(项 => [项.名字, 项.类型]), [['资料核对', 'pi']])
  assert.equal(节点Of(库, 方案.节点们[0].编号), null, '用户确认前不创建节点')
  assert.deepEqual(回答(思考中.条们), [])
  assert.ok(!JSON.stringify(思考中).includes('内部测试内容'))
  await writeFile(join(根, 'Pi思考已读取'), '')
  const 工具中 = await 等阶段('工具', 条们 => 条们.at(-1)?.工具们?.length === 2)
  const 运行中 = 工具中.条们.at(-1)
  assert.equal(运行中.类, '工具过程')
  assert.deepEqual(运行中.工具们, [{ 名: 'bash', 状态: '执行中' }, { 名: 'read', 状态: '执行中' }])
  await writeFile(join(根, 'Pi工具已读取'), '')
  const 输出中 = await 等阶段('输出', 条们 => 回答(条们).length > 0)
  assert.deepEqual(回答(输出中.条们), ['Windows'])
  await writeFile(join(根, 'Pi正文已读取'), '')
  const 首轮截止 = Date.now() + 5000
  while (ACP在跑(根, 母) && Date.now() < 首轮截止) await 等(15)
  const 已完成 = await 读(), 第一轮 = 已完成.条们.at(-1)
  assert.equal(第一轮?.状态, 'completed')
  assert.equal(已完成.运行进度, undefined)
  assert.deepEqual(ACP现场(根, 母), { 条们: [], 权限们: [] })
  const 保存的工具 = 已完成.条们.filter(条 => 条.步骤ID === 运行中.步骤ID)
  assert.deepEqual(保存的工具.map(条 => 条.工具们), [[{ 名: 'bash', 状态: '完成' }, { 名: 'read', 状态: '失败' }]])
  assert.deepEqual(回答(已完成.条们), ['Windows Pi reply 1'])
  const 母会话 = 会话Of(母)
  assert.ok(第一轮.分叉锚)
  assert.ok(母会话)
  assert.deepEqual(回答(await 说完(母, '第二轮')), ['Windows Pi reply 1', 'Windows Pi reply 2'])
  assert.equal(会话Of(母), 母会话)
  const 分叉 = async (上, 名字) => {
    const { 编号 } = await 做('外部对话分支', { 上一层: 上, 截至: 第一轮.at, 名字 })
    编号们.push(编号)
    assert.equal(节点Of(库, 编号).上一层, 上)
    assert.notEqual(会话Of(编号), 会话Of(上))
    return 编号
  }
  const 子 = await 分叉(母, '子节点')
  assert.deepEqual(回答(await 说完(子, '接着第一轮')), ['Windows Pi reply 1', 'Windows Pi reply 2'])
  const 孙 = await 分叉(子, '孙节点')
  assert.deepEqual(回答(await 说完(孙, '接着继承的第一轮')), ['Windows Pi reply 1', 'Windows Pi reply 2'])
  assert.deepEqual(回答(await 说完(母, '母节点第三轮')), ['Windows Pi reply 1', 'Windows Pi reply 2', 'Windows Pi reply 3'])

  const 启动们 = (await readFile(启动记录, 'utf8')).trim().split('\n').map(line => JSON.parse(line))
  assert.equal(启动们.length, 9, '模型查询、试跑、续聊与分叉都经过 ACL')
  assert.equal(启动们.filter(启动 => 启动.fork === '1').length, 2)
  const 禁写们 = (await readFile(禁写记录, 'utf8')).trim().split('\n').map(line => JSON.parse(line))
  assert.equal(禁写们.length, 7, '试跑和查询模型不改现有项目的权限')
  for (const { args, dirs, sid } of 禁写们) {
    assert.deepEqual(dirs, [join(根, 文档夹)])
    assert.deepEqual(args.slice(0, -1), ['-NoProfile', '-NonInteractive', '-EncodedCommand'])
    assert.equal(sid, 'S-1-5-21-1000', '只拒绝沙箱能力 SID 写入系统文档')
  }
  const 在目录内 = (目录, 文件) => {
    const 路径 = relative(目录, 文件)
    return !isAbsolute(路径) && 路径 !== '..' && !路径.startsWith('..' + sep)
  }
  const 持久目录 = Pi项目会话目录(根)
  for (const [i, { options, cwd, args, stdio, config }] of 启动们.entries()) {
    assert.equal(stdio, 'inherit')
    assert.equal(options.mode, 'workspace-write')
    assert.ok(config !== options.tempDir && 在目录内(options.tempDir, config), 'Pi 仅读取和修改本次启动的配置副本')
    const 会话目录 = args[args.indexOf('--session-dir') + 1]
    const 可写 = [...options.writableDirs, options.tempDir].filter(Boolean)
    assert.ok(可写.some(dir => 在目录内(dir, 会话目录)),
      'ACL 必须允许写入本次 Pi 会话目录')
    assert.ok(!可写.some(dir => [其他项目, Pi配置, 专用配置, dirname(根)].some(path => 在目录内(dir, path))),
      'ACL 不应将其它项目、全局 Pi 凭据或父目录设为可写')
    if (i >= 2) {
      assert.equal(cwd, 根)
      assert.ok(可写.includes(根), '正常节点应能写入当前项目')
      assert.equal(会话目录, 持久目录, '正常节点和分叉复用这个项目的持久会话目录')
    } else {
      assert.ok(!可写.some(dir => 在目录内(dir, 根) || 在目录内(dir, 持久目录)),
        '模型查询和测试不应拿到真实工作区及历史会话的写权限')
    }
  }
  const 临时目录们 = 启动们.map(({ options }) => options.tempDir)
  assert.equal(new Set(临时目录们).size, 启动们.length, '每次启动都使用独立私有临时目录')
  const 限 = Date.now() + 5000
  while (临时目录们.some(dir => existsSync(dir)) && Date.now() < 限) await 等(15)
  assert.ok(临时目录们.every(dir => !existsSync(dir)), 'ACL 进程退出后应清理私有临时目录')
  assert.ok(existsSync(持久目录), '临时文件清理应保留项目会话')
})
