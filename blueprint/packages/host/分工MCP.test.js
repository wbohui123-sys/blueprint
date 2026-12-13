// Blueprint 的 MCP 服务（11-26，Codex、Claude Code 节点用来摆分工方案）：照 MCP 的 stdio 一行一条，说明向后台要、调用原样送后台。用一个假的后台。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'

const 脚本 = fileURLToPath(new URL('./src/分工MCP.mjs', import.meta.url))

function 假后台(t, 回) {
  const 收到 = []
  const 服 = createServer(async (req, res) => {
    let 体 = ''; for await (const 块 of req) 体 += 块
    const 这次 = { 方法: req.method, 路: req.url, 体: 体 ? JSON.parse(体) : null }
    收到.push(这次)
    res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(回(这次)))
  })
  t.after(() => 服.close())
  return new Promise(好 => 服.listen(0, '127.0.0.1', () => 好({ 地址: `http://127.0.0.1:${服.address().port}/studio/api/platform`, 收到 })))
}

function 开(t, env) {
  const 子 = spawn(process.execPath, [脚本], { env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'pipe'] })
  t.after(() => 子.kill())
  let 缓 = ''; const 等着 = new Map()
  子.stdout.setEncoding('utf8')
  子.stdout.on('data', 块 => { 缓 += 块; let i; while ((i = 缓.indexOf('\n')) >= 0) { const m = JSON.parse(缓.slice(0, i)); 缓 = 缓.slice(i + 1); 等着.get(m.id)?.(m); 等着.delete(m.id) } })
  let 号 = 0
  return (method, params) => new Promise(好 => { const id = ++号; 等着.set(id, 好); 子.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n') })
}

test('MCP 服务：initialize、tools/list 向后台要说明和参数、tools/call 原样送后台（动作 摆方案，带项目和节点），回执原样回', async t => {
  const 后台 = await 假后台(t, 这次 => 这次.方法 === 'GET'
    ? { ok: true, value: { description: '把一份分工方案摆给用户……', inputSchema: { type: 'object', required: ['nodes'], properties: { nodes: { type: 'array' } } } } }
    : 这次.体.nodes.length ? { ok: true, value: { 文: '方案 F3 摆给用户了。\n- a → N9「美术」：.blueprint/节点/N9.md' } } : { ok: false, message: '方案里至少要有一个节点' })
  const 问 = 开(t, { BLUEPRINT_API: 后台.地址, BLUEPRINT_ROOT: '/项目/甲', BLUEPRINT_NODE: 'N5' })
  const 初 = await 问('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'codex', version: '1' } })
  assert.equal(初.result.protocolVersion, '2025-06-18')
  assert.ok(初.result.capabilities.tools)
  const 列 = await 问('tools/list', {})
  assert.deepEqual(列.result.tools.map(x => x.name), ['propose_nodes', 'pass_note', 'media_catalog', 'media_call'])
  assert.equal(列.result.tools[0].description, '把一份分工方案摆给用户……')
  assert.deepEqual(列.result.tools[0].inputSchema.required, ['nodes'])
  const 查 = new URL(后台.收到[0].路, 'http://x').searchParams
  assert.ok(查.has('分工工具') && 查.get('项目') === '/项目/甲' && 查.get('编号') === 'N5', '按这个项目、节点查可用工具')
  const 调 = await 问('tools/call', { name: 'propose_nodes', arguments: { nodes: [{ key: 'a', name: '美术', type: '普通' }] } })
  assert.equal(调.result.isError, undefined)
  assert.match(调.result.content[0].text, /^方案 F3 摆给用户了。\n- a → N9「美术」/)
  assert.deepEqual(后台.收到.at(-1).体, { 动作: '摆方案', 项目: '/项目/甲', 编号: 'N5', nodes: [{ key: 'a', name: '美术', type: '普通' }] })
  const 错 = await 问('tools/call', { name: 'propose_nodes', arguments: { nodes: [] } })
  assert.equal(错.result.isError, true, '后台退回的照原因回给它')
  assert.equal(错.result.content[0].text, '方案里至少要有一个节点')
  assert.equal((await 问('tools/call', { name: '别的', arguments: {} })).result.isError, true)
  assert.equal((await 问('resources/list', {})).error.code, -32601)
})

test('MCP 服务：没有后台地址也起得来，列出工具，调用时说连不上', async t => {
  const 问 = 开(t, { BLUEPRINT_API: '', BLUEPRINT_ROOT: '/项目/甲', BLUEPRINT_NODE: 'N5' })
  assert.deepEqual((await 问('tools/list', {})).result.tools.map(x => x.name), ['propose_nodes', 'pass_note', 'media_catalog', 'media_call'])
  const 调 = await 问('tools/call', { name: 'propose_nodes', arguments: { nodes: [{ key: 'a', name: 'a' }] } })
  assert.equal(调.result.isError, true)
  assert.match(调.result.content[0].text, /连不上 Blueprint/)
})

test('MCP 服务（11-30 构 206）：media_catalog、media_call 说明照后台给的，调用送后台（动作 媒体目录、媒体调用，参数原样），回执原样回', async t => {
  const 后台 = await 假后台(t, 这次 => 这次.方法 === 'GET'
    ? { ok: true, value: { description: '分工', inputSchema: { type: 'object' }, 媒体: { 目录: { description: '列出媒体服务', inputSchema: { type: 'object', properties: {} } }, 调用: { description: '调媒体服务', inputSchema: { type: 'object', properties: { prompt: { type: 'string' } } } } } } }
    : { ok: true, value: { 文: JSON.stringify({ 动作: 这次.体.动作 }) } })
  const 问 = 开(t, { BLUEPRINT_API: 后台.地址, BLUEPRINT_ROOT: '/项目/甲', BLUEPRINT_NODE: 'N5' })
  const 列 = (await 问('tools/list', {})).result.tools
  assert.equal(列.find(x => x.name === 'media_call').description, '调媒体服务')
  assert.deepEqual(Object.keys(列.find(x => x.name === 'media_call').inputSchema.properties), ['prompt'])
  assert.equal((await 问('tools/call', { name: 'media_catalog', arguments: {} })).result.content[0].text, '{"动作":"媒体目录"}')
  await 问('tools/call', { name: 'media_call', arguments: { operation: 'image.generate', prompt: '废土王国', name: '王城' } })
  assert.deepEqual(后台.收到.at(-1).体, { 动作: '媒体调用', 项目: '/项目/甲', 编号: 'N5', 参数: { operation: 'image.generate', prompt: '废土王国', name: '王城' } })
})
