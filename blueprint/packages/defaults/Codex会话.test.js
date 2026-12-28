// Codex 节点走 app-server 会话（11-25；11-26 服务只在做的时候开着）：开一轮、插话、打断、接着上一轮的会话、做完挂收件、对话记录。用一个假的 app-server。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { existsSync, mkdtempSync, rmSync, mkdirSync, realpathSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 开信息库, 关信息库, 节点Of, 开节点, 待你的, 开场段 } from './src/index.js'
import { 改外部 } from './src/内核/节点.js'
import { 程序覆盖 } from './src/外部agent/程序.js'
import { 写子代理模型 } from './src/外部agent/开关.js'
import { Codex说, Codex停, Codex在跑, Codex现场, Codex分叉, Codex技能目录, Codex当前模型, Codex连接参数, 读Codex对话, 关项目Codex, Codex清单, 对话记录相对, WindowsCodex沙箱参数 } from './src/外部agent/Codex会话.js'

const 在mac = process.platform === 'darwin'
const 歇 = ms => new Promise(好 => setTimeout(好, ms))
async function 等到(条件, 说) { for (let i = 0; i < 300; i++) { if (await 条件()) return; await 歇(20) } throw new Error(`等不到：${说}`) }

function 搭(t, 剧本) {
  // 假程序、Codex 家放在项目外另开的临时目录：项目的上一级在边界里读不到。
  const 外 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-codex会话-'))), 根 = join(外, '项目'), 夹 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-codex假-'))), 家 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-codex家-')))
  mkdirSync(根)
  const 记 = join(夹, 'calls.jsonl'), 程序 = join(夹, 'app-server.mjs')
  writeFileSync(join(夹, '剧本.json'), JSON.stringify(剧本))
  writeFileSync(程序, `
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
const 剧本 = JSON.parse(readFileSync(${JSON.stringify(join(夹, '剧本.json'))}, 'utf8'))
const 档 = ${JSON.stringify(join(夹, 'threads.json'))}
const 线程们 = existsSync(档) ? JSON.parse(readFileSync(档, 'utf8')) : {}
const 存 = () => writeFileSync(档, JSON.stringify(线程们))
const out = m => process.stdout.write(JSON.stringify(m) + '\\n')
let 缓 = '', 回合 = null, 线 = 'T1', 第 = 0
const 告 = (method, params) => out({ method, params: { threadId: 线, ...params } })
const 完 = (状 = 'completed') => {
  const turn = { id: 回合, status: 状, items: [] }
  线程们[线].turns.push(turn); 存()
  回合 = null
  告('turn/completed', { turn })
}
process.stdin.on('data', d => { 缓 += d; let i; while ((i = 缓.indexOf('\\n')) >= 0) { const l = 缓.slice(0, i); 缓 = 缓.slice(i + 1); if (!l.trim()) continue
  const m = JSON.parse(l), p = m.params || {}
  const 回 = result => out({ id: m.id, result })
  const 沙箱 = { type: p.sandbox === 'workspace-write' && !剧本[0]?.无沙箱 ? 'workspaceWrite' : 'dangerFullAccess' }
  appendFileSync(${JSON.stringify(记)}, JSON.stringify({ method: m.method, params: m.params, argv: process.argv.slice(2), 网关令牌: !!process.env.BLUEPRINT_MAGPIE_TOKEN }) + '\\n')
  const 原 = 线程们[p.threadId] || { id: 'T1', modelProvider: 'openai', turns: [{ id: 'U1', status: 'completed' }, { id: 'U2', status: 'completed' }] }
  if (m.method === 'initialize') 回({ userAgent: 'fake' })
  else if (m.method === 'skills/list') 回({ data: [{ cwd: p.cwds[0], skills: [{name:'review'}, {name:'off', enabled:false}], errors: [{message:'broken'}] }] })
  else if (m.method === 'config/read') 回({ config: { model: 'codex-host', model_reasoning_effort: 'ultra' } })
  else if (m.method === 'thread/start') {
    const thread = { id: 'T1', modelProvider: p.modelProvider || 'openai', turns: [] }
    线程们.T1 = thread; 存(); 回({ thread, sandbox: 沙箱 })
  } else if (m.method === 'thread/resume') 回({ thread: 原, sandbox: 沙箱 })
  else if (m.method === 'thread/read') 回({ thread: 原 })
  else if (m.method === 'thread/fork') {
    const id = 'T' + (Object.keys(线程们).length + (线程们.T1 ? 1 : 2))
    const turns = p.lastTurnId ? 原.turns.slice(0, 原.turns.findIndex(turn => turn.id === p.lastTurnId) + 1) : 原.turns
    const thread = { id, modelProvider: p.modelProvider || 原.modelProvider, turns: turns.map(turn => ({ ...turn, id: 'Fork' + turn.id })) }
    线程们[id] = thread; 存(); 回({ thread, sandbox: 沙箱 })
  } else if (m.method === 'turn/start') {
    第 = readFileSync(${JSON.stringify(记)}, 'utf8').split('\\n').filter(l => l.includes('"turn/start"')).length
    const 幕 = 剧本[Math.min(第 - 1, 剧本.length - 1)]
    if (幕.fail) { out({ id: m.id, error: { message: '本轮无法启动' } }); continue }
    线 = p.threadId; 回合 = 'U' + 第
    回({ turn: { id: 回合, status: 'inProgress', items: [] } })
    告('turn/started', { turn: { id: 回合 } })
    if (幕.实际) 告('thread/settings/updated', { threadSettings: 幕.实际 })
    if (幕.流) {
      告('item/started', { turnId: 回合, item: { type: 'reasoning', id: 'think' } })
      const 等检查 = (文件, 做) => {
        const 钟 = setInterval(() => { if (existsSync(文件)) { clearInterval(钟); 做() } }, 10)
      }
      等检查('Codex思考已读取', () => {
        告('item/completed', { turnId: 回合, item: { type: 'reasoning', id: 'think' } })
        告('item/started', { turnId: 回合, item: { type: 'commandExecution', id: 'cmd' } })
        等检查('Codex工具已读取', () => {
          告('item/completed', { turnId: 回合, item: { type: 'commandExecution', id: 'cmd', command: 'printf fixture', exitCode: 0 } })
          告('item/agentMessage/delta', { turnId: 回合, itemId: 'answer', delta: '半段' })
          等检查('Codex正文已读取', () => {
            告('item/completed', { turnId: 回合, item: { type: 'agentMessage', id: 'answer', text: 幕.say } })
            完()
          })
        })
      })
    } else if (!幕.hang) setTimeout(() => {
      告('item/completed', { turnId: 回合, item: { type: 'fileChange', changes: [{ path: 'a.txt', kind: { type: 'add' } }] } })
      if (幕.img) {
        const savedPath = ${JSON.stringify(家)} + '/' + 幕.img
        writeFileSync(savedPath, 'png')
        告('item/completed', { turnId: 回合, item: { type: 'imageGeneration', savedPath } })
      }
      告('item/completed', { turnId: 回合, item: { type: 'agentMessage', text: 幕.say } })
      完()
    }, 30)
  } else if (m.method === 'turn/steer') {
    回({ turnId: 回合 })
    setTimeout(() => { 告('item/completed', { turnId: 回合, item: { type: 'agentMessage', text: '收到插话，做好了。' } }); 完() }, 30)
  } else if (m.method === 'turn/interrupt') { 回({}); 完('interrupted') }
  else if (m.id != null) 回({})
} })
`)
  程序覆盖.set('codex', { 命令: [process.execPath, 程序] })
  const 原家 = process.env.CODEX_HOME; process.env.CODEX_HOME = 家
  t.after(async () => { 关项目Codex(根); await 歇(50); 程序覆盖.delete('codex'); if (原家 === undefined) delete process.env.CODEX_HOME; else process.env.CODEX_HOME = 原家; 关信息库(根); for (const 夹们 of [外, 夹, 家]) rmSync(夹们, { recursive: true, force: true }) })
  const 库 = 开信息库(根, { 新建: true })
  const 号 = 开节点(库, { 类型: 'codex', 名字: '美术概念' })
  改外部(库, 号, 外 => ({ ...外, 模型: { model: 'codex-fixture', effort: 'medium' } }))
  return { 根, 库, 号, 家, 调用们: () => { try { return readFileSync(记, 'utf8').trim().split('\n').map(l => JSON.parse(l)) } catch { return [] } } }
}

test('Codex 技能只查询当前项目，不创建线程，排除停用项并保留部分失败状态', { skip: !在mac }, async t => {
  const { 根, 调用们 } = 搭(t, [])
  assert.deepEqual(await Codex技能目录(根), { 技能: [{ name: 'review' }], 部分失败: true })
  const 调用 = 调用们()
  assert.deepEqual(调用.find(m => m.method === 'skills/list').params.cwds, [根])
  assert.ok(!调用.some(m => m.method.startsWith('thread/') || m.method.startsWith('turn/')))
})

test('Codex 原生连接在 macOS 上启用系统代理，保留调用方的网络环境', async () => {
  const env = { HTTPS_PROXY: 'http://127.0.0.1:7897', NO_PROXY: 'localhost' }
  const 连接 = await Codex连接参数('gpt-6.2-astra', env)
  assert.deepEqual(连接, { 参数: 在mac ? ['--enable', 'respect_system_proxy'] : [], env, model: 'gpt-6.2-astra', provider: '' })
})

test('Codex 活动工具和正文分片在本轮结束前可见，完整回复沿用同一行', { skip: !在mac }, async t => {
  const { 根, 库, 号 } = 搭(t, [{ 流: true, say: '半段变成完整回复。' }])
  await Codex说(根, 号, '检查运行进度')
  await 等到(() => Codex现场(根, 号)?.运行进度.阶段 === '思考', '思考')
  writeFileSync(join(根, 'Codex思考已读取'), '')
  await 等到(() => Codex现场(根, 号)?.运行进度.工具名们.includes('Bash'), '运行命令')
  writeFileSync(join(根, 'Codex工具已读取'), '')
  await 等到(() => Codex现场(根, 号)?.条们.some(条 => 条.文 === '半段'), '正文分片')
  const { 步骤ID } = Codex现场(根, 号).条们.find(条 => 条.文 === '半段')
  assert.ok(!(await 读Codex对话(根, 号)).some(条 => 条.步骤ID === 步骤ID))
  writeFileSync(join(根, 'Codex正文已读取'), '')
  await 等到(() => 节点Of(库, 号).外部?.state === 'done', '完成')
  assert.deepEqual((await 读Codex对话(根, 号)).filter(条 => 条.步骤ID === 步骤ID).map(条 => 条.文), ['半段变成完整回复。'])
  assert.equal(Codex现场(根, 号), null)
})

test('Codex 用 Magpie 模型时继续历史，同源换模型沿用会话，网关离线后可切回原生', { skip: !在mac }, async t => {
  const { 根, 库, 号, 家, 调用们 } = 搭(t, [{ say: '原生。' }, { say: '网关。', 实际: { model: 'vendor/first' } }, { say: '另一模型。' }, { say: '切回。' }])
  let 已连接 = true
  const 网关 = createServer((req, res) => {
    res.writeHead(已连接 && req.url === '/api/hello' ? 200 : 503, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ name: 'magpie' }))
  })
  await new Promise((resolve, reject) => { 网关.once('error', reject); 网关.listen(0, '127.0.0.1', resolve) })
  const 原设置夹 = process.env.XDG_CONFIG_HOME
  process.env.XDG_CONFIG_HOME = 家
  t.after(async () => {
    if (原设置夹 === undefined) delete process.env.XDG_CONFIG_HOME
    else process.env.XDG_CONFIG_HOME = 原设置夹
    await new Promise(resolve => 网关.close(resolve))
  })
  const port = 网关.address().port
  mkdirSync(join(家, 'magpie'))
  writeFileSync(join(家, 'magpie', 'settings.json'), JSON.stringify({ port }))
  assert.deepEqual(await Codex当前模型(根, { model: 'magpie:vendor/first' }),
    { model: 'magpie:vendor/first', effort: 'ultra' })
  assert.ok(调用们().find(调用 => 调用.method === 'config/read').argv.includes('model="vendor/first"'))
  const 说完 = async (话, 线程) => {
    await Codex说(根, 号, 话)
    await 等到(() => 节点Of(库, 号).外部?.state === 'done' && !Codex清单().some(会 => 会.根 === 根), 话)
    assert.equal(节点Of(库, 号).外部.线程, 线程)
  }

  await 写子代理模型('codex', { model: 'cosmetic-project-default', effort: 'ultra' }, 根)
  改外部(库, 号, e => ({ ...e, 模型: { model: 'codex-original', effort: 'low' } }))
  await 说完('原生提问', 'T1')
  改外部(库, 号, e => ({ ...e, 模型: { model: 'magpie:vendor/first', effort: 'high' } }))
  await 说完('通过 Magpie 继续', 'T2')
  const 第一次网关 = 调用们().find(调用 => 调用.method === 'turn/start' && 调用.网关令牌)
  assert.equal(第一次网关.params.model, 'vendor/first')
  assert.equal(第一次网关.params.effort, 'high')
  assert.ok(第一次网关.argv.includes(`model_providers.blueprint_magpie.base_url="http://127.0.0.1:${port}/v1"`))
  assert.ok(!第一次网关.argv.includes('respect_system_proxy'))
  assert.equal(节点Of(库, 号).外部.model, 'magpie:vendor/first')
  assert.ok(existsSync(join(根, 对话记录相对(号), '..', '对话-T1.jsonl')))
  assert.deepEqual((await 读Codex对话(根, 号)).filter(行 => 行.分叉锚).map(行 => 行.分叉锚), ['ForkU1', 'U2'])

  改外部(库, 号, e => ({ ...e, 模型: { model: 'magpie:vendor/second', effort: 'low' } }))
  await 说完('在 Magpie 内换模型', 'T2')
  assert.equal(调用们().find(调用 => 调用.method === 'thread/resume').params.threadId, 'T2')
  assert.equal(调用们().filter(调用 => 调用.method === 'turn/start').at(-1).params.effort, 'low')
  const 历史 = await 读Codex对话(根, 号)
  已连接 = false
  await assert.rejects(Codex说(根, 号, '网关离线'), /Magpie 未连接/)
  assert.equal(节点Of(库, 号).外部.线程, 'T2')
  assert.deepEqual(await 读Codex对话(根, 号), 历史)
  改外部(库, 号, e => ({ ...e, 模型: { model: 'codex-native', effort: 'medium' } }))
  await 说完('回到原生', 'T3')
  assert.deepEqual(调用们().filter(调用 => 调用.method === 'thread/fork').map(调用 => 调用.params.modelProvider), ['blueprint_magpie', 'openai'])
  assert.deepEqual(调用们().filter(调用 => 调用.method === 'turn/start').map(调用 => [调用.params.model, 调用.网关令牌]),
    [['codex-original', false], ['vendor/first', true], ['vendor/second', true], ['codex-native', false]])
  assert.deepEqual((await 读Codex对话(根, 号)).filter(行 => 行.谁 === '你').map(行 => 行.文), ['原生提问', '通过 Magpie 继续', '在 Magpie 内换模型', '回到原生'])
})

test('Codex 用原生线程接口从指定轮次分叉，保持待机', { skip: !在mac }, async t => {
  const { 根, 号, 调用们 } = 搭(t, [])
  const 回 = await Codex分叉(根, { 编号: 号, 外部: { 线程: 'T1' } }, 'U1')
  assert.equal(回.会话, 'T2')
  assert.equal(回.锚点.get('U1'), 'ForkU1')
  const calls = 调用们()
  assert.deepEqual(calls.map(c => c.method), ['initialize', 'initialized', 'thread/read', 'thread/fork'])
  assert.equal(calls.at(-1).params.lastTurnId, 'U1')
  assert.equal(Codex在跑(根, 号), false)
})

test('Codex 会话：第一次开会话带开场、之后只送用户的话；做完挂收件（有问号待回答、没有待确认）；对话记录有你说的、它说的、改的文件', { skip: !在mac && '项目边界只在 macOS 上做得到' }, async t => {
  const { 根, 库, 号, 调用们 } = 搭(t, [{ say: '三张概念图出好了。', img: 'gen.png', 实际: { model: 'codex-actual', effort: 'high' } }, { say: '要换成雨夜吗？', img: 'gen.png' }])
  const 开场 = 开场段(根, 号)
  assert.equal(await Codex说(根, 号, '先出主角', { 开场 }), 'start')
  const 服务 = Codex清单().find(x => x.根 === 根)
  assert.ok(服务?.pid && 服务.起于 > 0, '在做的时候当前运行里有它（带起点）')
  await 等到(() => !Codex在跑(根, 号) && 节点Of(库, 号).外部?.state === 'done', '第一轮做完')
  assert.deepEqual(Codex清单().filter(x => x.根 === 根), [], '做完服务就关，不挂着')
  await 等到(() => { try { process.kill(服务.pid, 0); return false } catch { return true } }, '服务进程退了')
  const 一 = 调用们().find(c => c.method === 'turn/start')
  assert.equal(一.params.input[0].text, 开场 + '\n\n先出主角')
  assert.equal(调用们().find(c => c.method === 'thread/start').params.approvalPolicy, 'never')
  assert.deepEqual(调用们()[0].argv, ['app-server', ...(在mac ? ['--enable', 'respect_system_proxy'] : [])], '启动参数允许系统代理并保留 Codex 自己的记忆偏好')
  assert.equal(节点Of(库, 号).外部.线程, 'T1', '会话号记下')
  assert.deepEqual(待你的(库).map(件 => 件.类), ['定'])
  assert.equal(await Codex说(根, 号, '再来一版', { 开场: '不该再带' }), 'start')
  await 等到(() => 待你的(库)[0]?.类 === '答', '第二轮做完、换成待回答')
  const 二 = 调用们().filter(c => c.method === 'turn/start')[1]
  assert.equal(二.params.input[0].text, '再来一版', '接着的会话不再带开场')
  assert.equal(调用们().find(c => c.method === 'thread/resume')?.params.threadId, 'T1', '第二轮重起服务、接着原来的会话')
  const 条们 = await 读Codex对话(根, 号)
  assert.deepEqual(条们.map(x => [x.谁, x.类]), [['你', '话'], ['codex', '改文件'], ['codex', '图'], ['codex', '话'], ['系统', '结束'], ['你', '话'], ['codex', '改文件'], ['codex', '图'], ['codex', '话'], ['系统', '结束']])
  // 出的图一出来就拷进项目（11-26）：同名的另起一个名字，原来那份不动。
  assert.deepEqual(条们.filter(x => x.类 === '图').map(x => x.文件), ['素材/AI生成/gen.png', '素材/AI生成/gen-2.png'])
  assert.equal(readFileSync(join(根, '素材/AI生成/gen-2.png'), 'utf8'), 'png')
  assert.equal(条们[0].文, '先出主角', '记录里只有用户的话，不带开场')
  assert.deepEqual([条们[4].model, 条们[4].effort], ['codex-actual', 'high'])
  assert.deepEqual(await Codex当前模型(根, { model: 'codex-selected' }), { model: 'codex-selected', effort: 'ultra' })
})

test('Windows Codex 开启、恢复和分叉均使用写入沙箱，拒绝未确认沙箱的会话', { skip: process.platform !== 'win32' }, async t => {
  const { 根, 号, 库, 调用们 } = 搭(t, [{ say: '第一轮。' }, { say: '第二轮。' }])
  assert.equal(await Codex说(根, 号, '第一次'), 'start')
  await 等到(() => 节点Of(库, 号).外部?.state === 'done' && !Codex在跑(根, 号), '首轮完成')
  assert.equal(await Codex说(根, 号, '续聊'), 'start')
  await 等到(() => 节点Of(库, 号).外部?.state === 'done' && !Codex在跑(根, 号), '续聊完成')
  assert.ok((await Codex分叉(根, 节点Of(库, 号), 'U1', '分支')).会话)
  for (const 方法 of ['thread/start', 'thread/resume', 'thread/fork']) {
    const 请求 = 调用们().find(调用 => 调用.method === 方法)
    assert.equal(请求.params.sandbox, 'workspace-write')
    assert.deepEqual(请求.argv.slice(-4), WindowsCodex沙箱参数())
  }
  for (const 请求 of 调用们().filter(调用 => 调用.method === 'turn/start')) {
    assert.equal(请求.params.sandboxPolicy.type, 'workspaceWrite')
    assert.deepEqual(请求.params.sandboxPolicy.writableRoots, [根])
  }
})

test('Windows Codex 缺少工作区写入沙箱时不会下发用户任务', { skip: process.platform !== 'win32' }, async t => {
  const { 根, 号, 调用们 } = 搭(t, [{ 无沙箱: true }])
  await assert.rejects(Codex说(根, 号, '不应发送'), /未确认 Windows 工作区写入沙箱/)
  assert.ok(调用们().some(调用 => 调用.method === 'thread/start'))
  assert.ok(!调用们().some(调用 => 调用.method === 'turn/start'))
})

test('Codex 选 Low 时，开线程和恢复线程后的每一轮都显式使用 Low', { skip: !在mac }, async t => {
  const { 根, 库, 号, 调用们 } = 搭(t, [{ say: '第一轮。' }, { say: '第二轮。' }])
  const model = 'codex-selected'
  assert.equal((await Codex当前模型(根, { model })).effort, 'ultra')
  改外部(库, 号, 外 => ({ ...外, 模型: { model, effort: 'low' } }))
  for (const 话 of ['开始', '继续']) {
    await Codex说(根, 号, 话)
    await 等到(() => 节点Of(库, 号).外部.state === 'done' && !Codex清单().some(会 => 会.根 === 根), 话)
  }
  const 调用 = 调用们().filter(c => ['thread/start', 'thread/resume', 'turn/start'].includes(c.method))
  assert.deepEqual(调用.map(({ method, params }) => [method, params.model, params.effort ?? params.config?.model_reasoning_effort]), [
    ['thread/start', model, 'low'], ['turn/start', model, 'low'],
    ['thread/resume', model, 'low'], ['turn/start', model, 'low'],
  ])
  assert.equal(节点Of(库, 号).外部.effort, 'low')
})

test('Codex 会话：在做的时候说话插进这一轮（steer）；暂停打断（interrupt），状态成停了；服务关了以后再说话接着原来的会话（resume）', { skip: !在mac && '项目边界只在 macOS 上做得到' }, async t => {
  const { 根, 库, 号, 调用们 } = 搭(t, [{ hang: true }])
  await Codex说(根, 号, '做一张', { 开场: '开场' })
  assert.equal(Codex在跑(根, 号), true)
  assert.equal(await Codex说(根, 号, '顺便加个太阳'), 'steer')
  await 等到(() => !Codex在跑(根, 号), '插话后做完')
  assert.equal(调用们().find(c => c.method === 'turn/steer').params.input[0].text, '顺便加个太阳')
  await Codex说(根, 号, '再做一张')
  assert.equal(await Codex停(根, 号), true)
  await 等到(() => 节点Of(库, 号).外部?.state === 'stopped', '打断以后停了')
  关项目Codex(根); await 歇(200)
  await Codex说(根, 号, '接着做')
  const 接 = 调用们().find(c => c.method === 'thread/resume')
  assert.equal(接?.params.threadId, 'T1', '服务重起以后接着原来的会话')
  await Codex停(根, 号)
})

test('Codex 会话：送话时只补自己的新关系，成功后不重复', { skip: !在mac && '项目边界只在 macOS 上做得到' }, async t => {
  const { 根, 库, 号, 调用们 } = 搭(t, [{ say: '好了。' }])
  await Codex说(根, 号, '先出主角', { 开场: '你是图上的「美术概念」。' })
  await 等到(() => !Codex在跑(根, 号) && 节点Of(库, 号).外部?.state === 'done', '第一轮做完')
  开节点(库, { 名字: '后来的地图', 上一层: 号 })
  await Codex说(根, 号, '再来一版', { 开场: '不该再带' })
  await 等到(() => !Codex在跑(根, 号) && 调用们().filter(c => c.method === 'turn/start').length === 2, '第二轮做完')
  const 二 = 调用们().filter(c => c.method === 'turn/start')[1].params.input[0].text
  assert.ok(二.includes('后来的地图') && 二.endsWith('\n\n再来一版') && !二.includes('不该再带'), '带上自己的新关系')
  开节点(库, { 名字: '无相邻关系的节点' })
  await Codex说(根, 号, '第三版', { 开场: '不该再带' })
  await 等到(() => 调用们().filter(c => c.method === 'turn/start').length === 3, '第三轮发出')
  assert.equal(调用们().filter(c => c.method === 'turn/start')[2].params.input[0].text, '第三版', '没再变：只送用户的话')
})

test('Codex 拒绝启动本轮时，下一轮会重新发送未送达的关系', { skip: !在mac }, async t => {
  const { 根, 库, 号, 调用们 } = 搭(t, [{ say: '先完成。' }, { fail: true }, { say: '重试成功。' }])
  await Codex说(根, 号, '先开始', { 开场: 开场段(根, 号) })
  await 等到(() => !Codex在跑(根, 号) && 节点Of(库, 号).外部?.state === 'done', '先完成一轮')
  开节点(库, { 名字: '美术上游', 插在前面: 号 })
  await assert.rejects(Codex说(根, 号, '这一轮发不出'), /本轮无法启动/)
  await Codex说(根, 号, '重试')
  await 等到(() => !Codex在跑(根, 号) && 节点Of(库, 号).外部?.state === 'done', '重试完成')
  const 发送 = 调用们().filter(c => c.method === 'turn/start').map(c => c.params.input[0].text)
  for (const 内容 of 发送.slice(1)) assert.match(内容, /直接上游 .*美术上游/)
})
