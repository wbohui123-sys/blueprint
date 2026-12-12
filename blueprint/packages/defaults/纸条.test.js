// 纸条（11-29 构 203；12-01 构 211）：递了就送（送不到作废、报回去），reply 选要不要回话；收的节点做完记"回纸条"；删节点时还待定的作废；Codex、Claude Code 经 MCP 走同一把。
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { 开信息库, 关信息库, 开节点, 删节点, 提纸条, 待定纸条们, 纸条Of, 记送到, 撤纸条, 事件们, 纸条上限, 回纸条们 } from './src/内核/index.js'
import { 递纸条, 纸条说明, 纸条参数 } from '../host/src/分工工具.js'
import { 分工MCP脚本 } from './src/外部agent/分工MCP.js'

function 项目(t) {
  const 根 = mkdtempSync(join(tmpdir(), 'bp-纸条-'))
  const 库 = 开信息库(根, { 新建: true })
  t.after(() => { 关信息库(根); rmSync(根, { recursive: true, force: true }) })
  const a = 开节点(库, { 类型: '普通', 名字: '性能' }), b = 开节点(库, { 类型: 'codex', 名字: '沙' })
  return { 根, 库, a, b }
}

test('递纸条：递了就送，送到记"送纸条"；送不到作废、报回给递的节点；定过的不能再定', async t => {
  const { 根, 库, a, b } = 项目(t)
  const 送过 = []
  const 送 = async (根1, 号) => { 送过.push(号); 记送到(库, 号) }
  assert.equal(await 递纸条(根, a, { to: b, text: ' 把沙尘粒子减半 ' }, { 送 }), `纸条 P1 送到 ${b} 了。不用等。`)
  assert.deepEqual(送过, ['P1'])
  assert.deepEqual([纸条Of(库, 'P1').内容, 纸条Of(库, 'P1').状态, 纸条Of(库, 'P1').要回], ['把沙尘粒子减半', '送了', false])
  assert.match(await 递纸条(根, a, { to: b, text: '要回话', reply: true }, { 送 }), /最后说的话会送回给你/)
  assert.equal(纸条Of(库, 'P2').要回, true)
  await assert.rejects(() => 递纸条(根, a, { to: b, text: 'x' }, { 送: async () => { throw new Error('程序没起来') } }), new RegExp(`纸条没送到 ${b}：程序没起来`))
  assert.equal(纸条Of(库, 'P3').状态, '不送')
  assert.deepEqual(待定纸条们(库), [])
  assert.deepEqual(事件们(库, { 种类: ['提纸条', '送纸条', '撤纸条'] }).map(事 => 事.种类), ['提纸条', '送纸条', '提纸条', '送纸条', '提纸条', '撤纸条'])
  assert.throws(() => 记送到(库, 'P1'), /已经送了/)
  assert.throws(() => 撤纸条(库, 'P3'), /已经作废/)
})

test('回纸条们：收的节点做完，送了、要回话、没回过的记"回纸条"（节点＝递的那个，带它最后说的话）；只回一次；不要回话的不回', t => {
  const { 库, a, b } = 项目(t)
  const 要 = 提纸条(库, a, b, '减半', { 要回: true }), 不要 = 提纸条(库, a, b, '看看'), 没送 = 提纸条(库, a, b, '还没送', { 要回: true })
  记送到(库, 要); 记送到(库, 不要)
  assert.deepEqual(回纸条们(库, a, '不是收的那个'), [])
  assert.deepEqual(回纸条们(库, b, '减好了。'), [要])
  assert.deepEqual(事件们(库, { 种类: ['回纸条'] }).map(事 => [事.节点, 事.带]), [[a, { 号: 要, 从: b, 话: '减好了。' }]])
  assert.ok(纸条Of(库, 要).回时)
  assert.deepEqual(回纸条们(库, b, '又一轮'), [], '回过就不再回')
  assert.equal(纸条Of(库, 没送).回时, null)
})

test('退回：递给自己、没有那个节点、空的、太长的', async t => {
  const { 根, 库, a, b } = 项目(t)
  const 送 = async () => { throw new Error('不该送') }
  await assert.rejects(() => 递纸条(根, a, { to: a, text: 'x' }, { 送 }), /不能递给自己/)
  await assert.rejects(() => 递纸条(根, a, { to: 'N99', text: 'x' }, { 送 }), /图上没有节点 N99/)
  await assert.rejects(() => 递纸条(根, a, { to: b, text: '  ' }, { 送 }), /空的/)
  await assert.rejects(() => 递纸条(根, a, { to: b, text: '字'.repeat(纸条上限 + 1) }, { 送 }), /改短/)
  assert.deepEqual(待定纸条们(库), [])
  assert.match(纸条说明(), /马上送到/)
  assert.ok(纸条参数.properties.reply)
})

test('收的节点删了：还待定的纸条作废', t => {
  const { 库, a, b } = 项目(t)
  提纸条(库, a, b, 'x')
  删节点(库, b)
  assert.deepEqual(待定纸条们(库), [])
  assert.equal(纸条Of(库, 'P1').状态, '不送')
})

test('MCP 服务：两把工具；pass_note 原样送后台的"递纸条"', async t => {
  const 收到 = []
  const 服 = createServer((req, res) => {
    let 体 = ''
    req.on('data', d => { 体 += d }).on('end', () => {
      if (req.method === 'POST') { 收到.push(JSON.parse(体)); return res.end(JSON.stringify({ ok: true, value: { 文: '纸条 P1 摆给用户了' } })) }
      res.end(JSON.stringify({ ok: true, value: { description: '分工', inputSchema: { type: 'object' }, 纸条: { description: 纸条说明(), inputSchema: 纸条参数 } } }))
    })
  })
  await new Promise(好 => 服.listen(0, '127.0.0.1', 好))
  const 子 = spawn(process.execPath, [分工MCP脚本], { env: { ...process.env, BLUEPRINT_API: `http://127.0.0.1:${服.address().port}/p`, BLUEPRINT_ROOT: '/x', BLUEPRINT_NODE: 'N1' } })
  t.after(() => { 子.kill(); 服.close() })
  let 缓 = ''
  const 回们 = []
  子.stdout.on('data', d => { 缓 += d; const 行们 = 缓.split('\n'); 缓 = 行们.pop(); 回们.push(...行们.filter(Boolean).map(l => JSON.parse(l))) })
  const 问 = async (id, method, params) => {
    子.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n')
    for (let i = 0; i < 300; i++) { const 回 = 回们.find(r => r.id === id); if (回) return 回.result; await new Promise(好 => setTimeout(好, 10)) }
    throw new Error('没回')
  }
  assert.deepEqual((await 问(1, 'tools/list', {})).tools.map(x => x.name), ['propose_nodes', 'pass_note', 'media_catalog', 'media_call'])
  const 回 = await 问(2, 'tools/call', { name: 'pass_note', arguments: { to: 'N2', text: '减半', reply: true } })
  assert.equal(回.content[0].text, '纸条 P1 摆给用户了')
  assert.deepEqual(收到, [{ 动作: '递纸条', 项目: '/x', 编号: 'N1', to: 'N2', text: '减半', reply: true }])
})
