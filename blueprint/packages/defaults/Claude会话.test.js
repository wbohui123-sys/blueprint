// Claude Code 节点走会话（11-26，照 Codex）：开一轮、插话、暂停、--resume 接着上一轮、做完挂收件、对话记录、做完程序就退。用一个假的 claude。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, mkdirSync, realpathSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { 开信息库, 关信息库, 节点Of, 开节点, 待你的, 改外部, 开场段 } from './src/index.js'
import { 程序覆盖 } from './src/外部agent/程序.js'
import { 写子代理设置 } from './src/外部agent/开关.js'
import { 查Magpie } from './src/外部agent/Magpie.js'
import { Claude说, Claude停, Claude在跑, Claude现场, 查Claude模型, 读Claude对话, 关项目Claude, Claude清单 } from './src/外部agent/Claude会话.js'

const 在mac = process.platform === 'darwin'
const 歇 = ms => new Promise(好 => setTimeout(好, ms))
async function 等到(条件, 说) { for (let i = 0; i < 300; i++) { if (await 条件()) return; await 歇(20) } throw new Error(`等不到：${说}`) }

function 搭(t, 剧本) {
  const 外 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-claude会话-'))), 根 = join(外, '项目'), 夹 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-claude假-'))), 家 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-claude家-')))
  mkdirSync(根)
  const 记 = join(夹, 'calls.jsonl'), 程序 = join(夹, 'claude.mjs')
  writeFileSync(join(夹, '剧本.json'), JSON.stringify(剧本))
  // 假 claude：stream-json 一行一条；同一个进程里排着的话做完一条再做下一条；输入关了、手上没活就退。
  writeFileSync(程序, `
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
const 剧本 = JSON.parse(readFileSync(${JSON.stringify(join(夹, '剧本.json'))}, 'utf8'))
const 记 = ${JSON.stringify(记)}
const out = m => process.stdout.write(JSON.stringify(m) + '\\n')
const argv = process.argv.slice(2), at = argv.indexOf('--resume'), 会话 = at >= 0 ? argv[at + 1] : 'S1'
if (at >= 0 && argv[at + 1] === '丢了') { process.stderr.write('No conversation found with session ID: 丢了\\n'); out({ type: 'result', subtype: 'error_during_execution', is_error: true, num_turns: 0, session_id: '丢了' }); setTimeout(() => process.exit(1), 20) }
let 缓 = '', 忙 = false, 排 = [], 关了 = false, 挂着 = null
const 第几 = () => readFileSync(记, 'utf8').split('\\n').filter(l => l.includes('"type":"user"')).length
const 完 = () => { 忙 = false; out({ type: 'result', subtype: 'success', is_error: false, result: '', session_id: 会话, usage: { output_tokens: 3 } }); 下一个() }
const 下一个 = () => { if (排.length) 做(排.shift()); else if (关了) process.exit(0) }
function 做(m) {
  忙 = true
  const 幕 = 剧本[Math.min(第几() - 1, 剧本.length - 1)]
  out({ type: 'system', subtype: 'init', session_id: 会话 })
  if (幕.hang && !挂着) { 挂着 = m; return }
  if (幕.流) {
    if (!argv.includes('--include-partial-messages')) throw Error('没有启用流式事件')
    const 流 = event => out({ type: 'stream_event', event, parent_tool_use_id: null })
    const 等检查 = (文件, 做) => {
      const 钟 = setInterval(() => { if (existsSync(文件)) { clearInterval(钟); 做() } }, 10)
    }
    流({ type: 'message_start', message: { id: 'message-tool' } })
    流({ type: 'content_block_start', index: 0, content_block: { type: 'thinking' } })
    等检查('Claude思考已读取', () => {
      const 工具 = { type: 'tool_use', id: 'read', name: 'Read' }
      流({ type: 'content_block_start', index: 1, content_block: 工具 })
      等检查('Claude工具准备已读取', () => {
        out({ type: 'assistant', message: { id: 'message-tool', content: [工具] } })
        等检查('Claude工具已读取', () => {
          out({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'read' }] } })
          流({ type: 'message_start', message: { id: 'message-answer' } })
          流({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: '半段' } })
          等检查('Claude正文已读取', () => {
            out({ type: 'assistant', message: { id: 'message-answer', content: [{ type: 'text', text: 幕.say }] } })
            完()
          })
        })
      })
    }); return
  }
  setTimeout(() => {
    out({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 't1', name: 'Write', input: { file_path: process.cwd() + '/a.txt' } }, { type: 'tool_use', id: 't2', name: 'Bash', input: { command: 'ls' } }] } })
    out({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't2', is_error: false }] } })
    out({ type: 'assistant', message: { content: [{ type: 'text', text: 幕.say }] } })
    完()
  }, 30)
}
process.stdin.on('data', d => { 缓 += d; let i; while ((i = 缓.indexOf('\\n')) >= 0) { const l = 缓.slice(0, i); 缓 = 缓.slice(i + 1); if (!l.trim()) continue
  const m = JSON.parse(l); appendFileSync(记, JSON.stringify({ ...m, argv, 网关: process.env.ANTHROPIC_BASE_URL }) + '\\n')
  if (m.type === 'control_request' && m.request.subtype === 'initialize') out({ type: 'control_response', response: { subtype: 'success', request_id: m.request_id, response: { models: [{ value: 'opus', resolvedModel: 'claude-opus-test[1m]', displayName: 'Opus', supportedEffortLevels: ['low', 'high'] }] } } })
  else if (m.type === 'control_request' && m.request.subtype === 'get_settings') {
    const model = argv.includes('--model') && process.env.ANTHROPIC_BASE_URL ? argv[argv.indexOf('--model') + 1] : 'claude-opus-test[1m]';
    out({ type: 'control_response', response: { subtype: 'success', request_id: m.request_id, response: { applied: { model, effort: 'high' } } } })
  }
  else if (m.type === 'control_request' && m.request.subtype === 'interrupt') { out({ type: 'control_response', response: { subtype: 'success', request_id: m.request_id } }); 排 = []; if (挂着) { 挂着 = null; out({ type: 'result', subtype: 'error_during_execution', is_error: true, session_id: 会话 }); 忙 = false; 下一个() } }
  else if (m.type === 'user') {
    if (挂着) { 挂着 = null; out({ type: 'assistant', message: { content: [{ type: 'text', text: '收到插话，做好了。' }] } }); 完() }
    else if (忙) 排.push(m); else 做(m)
  }
} })
process.stdin.on('end', () => { 关了 = true; if (!忙 && !排.length) process.exit(0) })
`)
  writeFileSync(记, '')
  程序覆盖.set('claudeCode', { 命令: [process.execPath, 程序] })
  const 原家 = process.env.CLAUDE_CONFIG_DIR; process.env.CLAUDE_CONFIG_DIR = 家
  t.after(async () => { 关项目Claude(根); await 歇(50); 程序覆盖.delete('claudeCode'); if (原家 === undefined) delete process.env.CLAUDE_CONFIG_DIR; else process.env.CLAUDE_CONFIG_DIR = 原家; 关信息库(根); for (const 夹们 of [外, 夹, 家]) rmSync(夹们, { recursive: true, force: true }) })
  const 库 = 开信息库(根, { 新建: true })
  const 号 = 开节点(库, { 类型: 'claude-code', 名字: '架构' })
  改外部(库, 号, 外 => ({ ...外, 模型: { model: 'sonnet', effort: 'low' } }))
  const 调用们 = () => readFileSync(记, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l))
  return { 根, 库, 号, 调用们, 话们: () => 调用们().filter(c => c.type === 'user') }
}

test('Claude Code 活动工具和正文分片在本轮结束前可见，完整回复沿用同一行', { skip: !在mac }, async t => {
  const { 根, 库, 号 } = 搭(t, [{ 流: true, say: '半段变成完整回复。' }])
  await Claude说(根, 号, '检查运行进度')
  await 等到(() => Claude现场(根, 号)?.运行进度.阶段 === '思考', '思考')
  writeFileSync(join(根, 'Claude思考已读取'), '')
  await 等到(() => Claude现场(根, 号)?.运行进度.阶段 === '等待工具', '准备工具参数')
  writeFileSync(join(根, 'Claude工具准备已读取'), '')
  await 等到(() => Claude现场(根, 号)?.运行进度.工具名们.includes('Read'), '读取文件')
  writeFileSync(join(根, 'Claude工具已读取'), '')
  await 等到(() => Claude现场(根, 号)?.条们.some(条 => 条.文 === '半段'), '正文分片')
  const { 步骤ID } = Claude现场(根, 号).条们.find(条 => 条.文 === '半段')
  assert.ok(!(await 读Claude对话(根, 号)).some(条 => 条.步骤ID === 步骤ID))
  writeFileSync(join(根, 'Claude正文已读取'), '')
  await 等到(() => 节点Of(库, 号).外部?.state === 'done', '完成')
  assert.deepEqual((await 读Claude对话(根, 号)).filter(条 => 条.步骤ID === 步骤ID).map(条 => 条.文), ['半段变成完整回复。'])
  assert.equal(Claude现场(根, 号), null)
})

test('Magpie 网关在同一端口重启后恢复目录，Claude 节点可接回原生会话',
  { skip: !在mac && '项目边界只在 macOS 上做得到' }, async t => {
    const { 根, 库, 号, 话们 } = 搭(t, [{ say: '做完了。' }])
    const 原生网关 = process.env.ANTHROPIC_BASE_URL
    const 原配置 = process.env.XDG_CONFIG_HOME
    const 配置 = join(根, '本机网关配置')
    mkdirSync(join(配置, 'magpie'), { recursive: true })
    process.env.XDG_CONFIG_HOME = 配置
    let 名 = 'Design'
    const 网关 = createServer((req, res) => {
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify(req.url === '/api/hello' ? { name: 'magpie' } : { data: [{ id: 'group/design', display_name: 名 }] }))
    })
    const 启动 = async port => { 网关.listen(port, '127.0.0.1'); await once(网关, 'listening') }
    const 停止 = () => new Promise((resolve, reject) => 网关.close(error => error ? reject(error) : resolve()))
    t.after(async () => {
      if (原配置 === undefined) delete process.env.XDG_CONFIG_HOME
      else process.env.XDG_CONFIG_HOME = 原配置
      if (网关.listening) await 停止()
    })
    await 启动(0)
    const port = 网关.address().port
    writeFileSync(join(配置, 'magpie', 'settings.json'), JSON.stringify({ port }))
    t.mock.method(globalThis, 'fetch', async () => { throw new Error('模拟 DSH 的全局网络通道失效') })
    const 模型 = 'magpie:group/design'
    assert.equal((await 查Magpie()).模型们[0]?.名字, 'Design')
    assert.deepEqual((await 查Claude模型({ 根, 设置: { model: 模型 } })).当前, { model: 模型, effort: 'high' })
    await 写子代理设置(根, { 模型: { claudeCode: { model: 'opus', effort: 'max' } } })
    改外部(库, 号, e => ({ ...e, 模型: { model: 模型, effort: 'low' } }))
    assert.equal(await Claude说(根, 号, '走 Magpie'), 'start')
    await 等到(() => 节点Of(库, 号).外部?.state === 'done', '通过 Magpie 做完')
    const [首轮] = 话们()
    assert.equal(首轮.argv[首轮.argv.indexOf('--model') + 1], 'group/design')
    assert.equal(首轮.argv[首轮.argv.indexOf('--effort') + 1], 'low')
    assert.equal(new URL(首轮.网关).hostname, '127.0.0.1')
    assert.equal(节点Of(库, 号).外部.model, 模型)
    await 停止()
    assert.equal((await 查Magpie()).已连接, false)
    await assert.rejects(Claude说(根, 号, '再试一轮'), /Magpie 未连接/)
    assert.equal(话们().length, 1)
    名 = 'Design after restart'
    await 启动(port)
    assert.equal((await 查Magpie()).模型们[0]?.名字, 名)
    await Claude说(根, 号, '重开 Magpie 后接着做')
    await 等到(() => 节点Of(库, 号).外部?.state === 'done', '网关重开后做完')
    assert.equal(话们()[1].argv[话们()[1].argv.indexOf('--resume') + 1], 'S1')
    改外部(库, 号, e => ({ ...e, 模型: { model: 'sonnet', effort: 'low' } }))
    await Claude说(根, 号, '用原生模型接着做')
    await 等到(() => 节点Of(库, 号).外部?.state === 'done', '通过原生模型做完')
    const 原生 = 话们()[2]
    assert.equal(原生.网关, 原生网关)
    assert.equal(原生.argv[原生.argv.indexOf('--model') + 1], 'sonnet')
    assert.equal(原生.argv[原生.argv.indexOf('--resume') + 1], 'S1')
  })

test('Claude Code 会话：第一次带开场、之后 --resume 只送用户的话；做完程序就退；挂收件（有问号待回答、没有待确认）；对话记录', { skip: !在mac && '项目边界只在 macOS 上做得到' }, async t => {
  const { 根, 库, 号, 调用们, 话们 } = 搭(t, [{ say: '模块拆好了。' }, { say: '要不要把接口也改了？' }])
  const 开场 = 开场段(根, 号)
  assert.equal(await Claude说(根, 号, '先拆模块', { 开场 }), 'start')
  const 程序 = Claude清单().find(x => x.根 === 根)
  assert.ok(程序?.pid && 程序.起于 > 0, '在做的时候当前运行里有它')
  await 等到(() => !Claude在跑(根, 号) && 节点Of(库, 号).外部?.state === 'done', '第一轮做完')
  await 等到(() => { try { process.kill(程序.pid, 0); return false } catch { return true } }, '程序退了')
  assert.equal(调用们()[0].type, 'control_request', '先 initialize')
  assert.equal(话们()[0].message.content[0].text, 开场 + '\n\n先拆模块')
  assert.ok(!话们()[0].argv.includes('--resume') && 话们()[0].argv.includes('--input-format'))
  assert.equal(节点Of(库, 号).外部.会话, 'S1', '会话号记下')
  assert.deepEqual(待你的(库).map(件 => 件.类), ['定'])
  assert.equal(await Claude说(根, 号, '再看一遍', { 开场: '不该再带' }), 'start')
  await 等到(() => 待你的(库)[0]?.类 === '答', '第二轮做完、换成待回答')
  assert.equal(话们()[1].message.content[0].text, '再看一遍', '接着的会话不再带开场')
  assert.deepEqual(话们()[1].argv.slice(话们()[1].argv.indexOf('--resume'), 话们()[1].argv.indexOf('--resume') + 2), ['--resume', 'S1'])
  const 条们 = await 读Claude对话(根, 号)
  assert.deepEqual(条们.map(x => [x.谁, x.类]), [['你', '话'], ['claude', '改文件'], ['claude', '命令'], ['claude', '话'], ['系统', '结束'],
    ['你', '话'], ['claude', '改文件'], ['claude', '命令'], ['claude', '话'], ['系统', '结束']])
  assert.equal(条们[1].文件们[0].路径, 'a.txt', '路径记成项目里的相对路径')
  assert.equal(条们[0].文, '先拆模块', '记录里只有用户的话，不带开场')
  assert.deepEqual([条们[4].model, 条们[4].effort], ['claude-opus-test[1m]', 'high'])
  assert.deepEqual(await 查Claude模型({ 根 }), {
    模型们: [{ id: 'claude-opus-test[1m]', 名字: 'Opus', 档们: ['low', 'high'] }],
    当前: { model: 'claude-opus-test[1m]', effort: 'high' },
  })
  assert.equal(话们().length, 2)
})

test('Claude Code 会话：在做的时候说话送进这一轮；暂停打断，状态成停了；再说话接着原来的会话', { skip: !在mac && '项目边界只在 macOS 上做得到' }, async t => {
  const { 根, 库, 号, 话们 } = 搭(t, [{ hang: true }])
  await Claude说(根, 号, '做一版', { 开场: '开场' })
  await 等到(() => 节点Of(库, 号).外部?.会话 === 'S1', '起来了')
  开节点(库, { 名字: '模块验收', 上一层: 号 })
  assert.equal(await Claude说(根, 号, '顺便加注释'), 'steer')
  await 等到(() => 节点Of(库, 号).外部?.state === 'done' && !Claude在跑(根, 号), '插话后做完')
  assert.match(话们()[1].message.content[0].text, /直接下游 [^\n]*模块验收[^\n]*\n\n顺便加注释$/)
  assert.equal(话们().length, 2, '插话送进同一个程序，没有另起')
  await Claude说(根, 号, '再做一版')
  await 等到(() => Claude在跑(根, 号) && 节点Of(库, 号).外部?.state === 'running', '第三句开工')
  await 歇(100)
  assert.equal(await Claude停(根, 号), true)
  await 等到(() => 节点Of(库, 号).外部?.state === 'stopped' && !Claude在跑(根, 号), '打断以后停了')
  assert.deepEqual((await 读Claude对话(根, 号)).slice(-2).map(x => [x.类, x.状态 || '']), [['停', ''], ['结束', 'interrupted']])
  await Claude说(根, 号, '接着做')
  assert.ok(话们().at(-1).argv.includes('--resume'), '接着原来的会话')
  await Claude停(根, 号)
})

test('Claude Code 会话：记着的会话接不上（被删了），忘掉它、带上开场开一条新的', { skip: !在mac && '项目边界只在 macOS 上做得到' }, async t => {
  const { 根, 库, 号, 话们 } = 搭(t, [{ say: '好了。' }])
  改外部(库, 号, e => ({ ...e, 会话: '丢了', state: 'done' }))
  const 开场 = 开场段(根, 号)
  await Claude说(根, 号, '接着做', { 开场 })
  await 等到(() => 节点Of(库, 号).外部?.会话 === 'S1' && 节点Of(库, 号).外部?.state === 'done', '新开的会话做完')
  assert.equal(话们().at(-1).message.content[0].text, 开场 + '\n\n接着做')
  assert.ok(!话们().at(-1).argv.includes('--resume'))
})
