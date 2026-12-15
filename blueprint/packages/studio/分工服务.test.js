import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import { setTimeout as 等 } from 'node:timers/promises'
import { 开信息库, 开节点, 关信息库, 节点Of } from '../defaults/src/index.js'
import { 分工MCP, 分工MCP脚本, 设分工接口 } from '../defaults/src/外部agent/分工MCP.js'
import { 外部范围, Pi桥路径 } from '../defaults/src/外部agent/程序.js'
import { 外部Agent们 } from '../defaults/src/外部agent/目录.js'
import { 创建Agent默认设置 } from '../defaults/src/外部agent/默认设置.js'
import { 写子代理模型 } from '../defaults/src/外部agent/开关.js'
import { 可派节点类型, 提交可派节点类型 } from '../defaults/src/外部agent/可派.js'
import { 子代理HTTP } from './src/子代理.js'
import { 方案换一个 } from '../canvas/方案.js'
import { JSON行连接 } from '../defaults/src/外部agent/ACP连接.js'
import { 许可, 隔离命令 } from '../defaults/src/隔离.js'
import { 平台HTTP } from './src/平台入口.js'
import { 开分工服务 } from './src/分工服务.js'
import { 树Of } from './src/新名册.js'

async function 测试目录(t) {
  const 原数据根 = process.env.BLUEPRINT_DATA_HOME
  const 存 = await mkdtemp(join(tmpdir(), 'blueprint-agent-catalog-'))
  process.env.BLUEPRINT_DATA_HOME = 存
  t.after(async () => {
    if (原数据根 === undefined) delete process.env.BLUEPRINT_DATA_HOME
    else process.env.BLUEPRINT_DATA_HOME = 原数据根
    await rm(存, { recursive: true, force: true })
  })
  const 本机 = 创建Agent默认设置(存)
  await 本机.write({ 开关: { dsh: true, codex: true, pi: true } })
  const 文件 = join(存, '测试.json')
  await writeFile(文件, JSON.stringify({ codex: { 通过: true }, pi: { 通过: true }, claudeCode: { 通过: true } }))
  return { 本机, 测试记录路径: () => 文件 }
}

test('七种外部 Agent 在项目隔离中能提交待确认方案，且凭据不能换节点或确认方案', async t => {
  const { 测试记录路径 } = await 测试目录(t)
  // 项目直接位于源码同一层，重现父目录隔离挡住 MCP 入口的情况。
  const 根 = await realpath(await mkdtemp(fileURLToPath(new URL('../../../分工服务测试项目-', import.meta.url))))
  const 库 = 开信息库(根, { 新建: true })
  const 变更 = []
  const 平台 = 平台HTTP((res, code, body) => {
    res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body))
  }, { projectRootOf: async ({ 项目 }) => 项目, onChange: 项目 => 变更.push(项目), 测试记录路径 })
  const 服务 = 开分工服务(平台)
  t.after(async () => {
    服务.关闭()
    设分工接口(() => process.env.BLUEPRINT_API || '')
    关信息库(根); await rm(根, { recursive: true, force: true })
  })
  设分工接口(服务.连接)
  for (const Agent of 外部Agent们) await t.test(Agent.名, async 子测 => {
    const 编号 = 开节点(库, { 类型: Agent.类型, 名字: Agent.名 })
    let 连接
    for (let i = 0; i < 50 && !连接; i++) { 连接 = 服务.连接(根, 编号); if (!连接) await 等(20) }
    assert.ok(连接, '本机分工服务已监听')
    const MCP = 分工MCP(根, 编号), 范围 = 外部范围(根, { 编号 }, Agent.key)
    assert.equal(许可(范围, 分工MCP脚本), await realpath(分工MCP脚本))
    assert.throws(() => 许可(范围, 分工MCP脚本, true), /WORKSPACE/)
    assert.throws(() => 许可(范围, fileURLToPath(new URL('./src/平台入口.js', import.meta.url))), /WORKSPACE/)
    if (Agent.key === 'pi') {
      assert.equal(许可(范围, Pi桥路径), await realpath(Pi桥路径))
      assert.throws(() => 许可(范围, Pi桥路径, true), /WORKSPACE/)
    }
    const spec = 隔离命令({ argv: [MCP.command, ...MCP.args], cwd: 根, env: { ...process.env, ...MCP.env } }, 范围)
    const 线 = JSON行连接(spec, '分工测试', (消息, 回) => 回(消息.id, 消息.error ? new Error(消息.error.message) : null, 消息.result))
    子测.after(() => 线.关())
    const 请 = (method, params) => 线.请({ jsonrpc: '2.0', method, params }, method, 5000)
    assert.equal((await 请('initialize', { protocolVersion: '2025-06-18' })).serverInfo.name, 'blueprint')
    const 列 = await 请('tools/list', {})
    const 提案工具 = 列.tools.find(项 => 项.name === 'propose_nodes')
    assert.deepEqual(提案工具.inputSchema.required, ['nodes'])
    const 参数 = 提案工具.inputSchema.properties.nodes.items.properties
    assert.deepEqual(参数.type.enum, ['普通', 'codex', 'pi'])
    assert.ok(!Object.hasOwn(参数, 'master'))
    assert.match(提案工具.description, /Codex（type=codex[\s\S]*Pi（type=pi/)
    assert.doesNotMatch(提案工具.description, /spark|plan|大师|专家|Claude Code/)
    const 操作前 = 树Of(根)
    const 预设 = await 请('tools/call', { name: 'propose_nodes', arguments: { nodes: [
      { key: 'design', name: '设计', type: 'pi', master: 'spark' },
    ] } })
    assert.equal(预设.isError, true)
    assert.match(预设.content[0].text, /只选择 Agent/)
    const 回 = await 请('tools/call', { name: 'propose_nodes', arguments: { nodes: [
      { key: 'world', name: '世界与环境设计', type: 'codex', description: '整理地图、场景与环境反馈' },
      { key: 'research', name: '地貌资料', type: 'pi', after: 'world' },
    ] } })
    assert.equal(回.isError, undefined, 回.content[0].text)
    assert.match(回.content[0].text, /摆给用户了/)
    const 树 = 树Of(根), 提案 = 树.方案们.find(项 => 项.提的 === 编号)
    assert.deepEqual(提案.节点们.map(项 => 项.类型), ['codex', 'pi'])
    assert.equal(提案.节点们[0].名字, '世界与环境设计')
    assert.equal(节点Of(库, 提案.节点们[0].编号), null)
    assert.deepEqual(Object.keys(树.节点们), Object.keys(操作前.节点们))

    const headers = { Authorization: `Bearer ${连接.凭据}`, 'Content-Type': 'application/json' }
    assert.equal((await fetch(连接.地址)).status, 403)
    for (const 操作 of [{ 动作: '确认方案', 号: 提案.号 }, { 动作: '摆方案', 编号: 'N999' }, { 动作: '摆方案', 项目: `${根}/其他项目` }]) {
      const 请求 = await fetch(连接.地址, { method: 'POST', headers, body: JSON.stringify({ 项目: 根, 编号, ...操作 }) })
      assert.equal(请求.status, 403)
    }
    assert.equal(树Of(根).方案们.length, 操作前.方案们.length + 1)
  })
  assert.deepEqual(变更, 外部Agent们.map(() => 根))
})

test('分工目录在提交和确认前更新，用户改派后按最终选择建节点', async t => {
  const { 本机, 测试记录路径 } = await 测试目录(t)
  const 根 = await mkdtemp(join(tmpdir(), 'blueprint-agent-proposal-'))
  const 库 = 开信息库(根, { 新建: true })
  t.after(() => { 关信息库(根); return rm(根, { recursive: true, force: true }) })
  const 编号 = 开节点(库, { 类型: 'codex', 名字: '项目策划' })
  const 平台 = 平台HTTP((res, code, body) => Object.assign(res, body), {
    projectRootOf: async () => 根, 测试记录路径,
    外部状态: async () => ({ 开关: 本机.readSync().开关, 就绪: { codex: true, pi: true } }),
  })
  async function 请求(动作) {
    const req = Readable.from([Buffer.from(JSON.stringify({ 项目: 根, 编号, ...动作 }))])
    req.method = 'POST'
    const 回 = {}
    await 平台(req, 回)
    return 回
  }
  const 摆 = { 动作: '摆方案', nodes: [
    { key: 'review', name: '核对资料', type: '普通' }, { key: 'visuals', name: '图表', type: 'codex', after: 'review' },
  ] }
  assert.equal((await 请求(摆)).ok, true)
  const [方] = 树Of(根).方案们
  const [核对, 图表] = 方.节点们
  await 本机.write({ 开关: { dsh: false, codex: true, pi: true } })
  assert.match((await 请求(摆)).message, /普通 现在开不了[\s\S]*Pi（type=pi/)
  const 确认 = { 动作: '确认方案', 号: 方.号 }
  assert.match((await 请求(确认)).message, /DeepSeek Harness 已关闭/)
  assert.equal(节点Of(库, 图表.编号), null)
  const 节点们 = 方案换一个(方.节点们, 核对.键, { ...核对, 类型: 'pi' })
  assert.equal((await 请求({ 动作: '改方案', 号: 方.号, 节点们 })).ok, true)
  await 本机.write({ 开关: { dsh: false, pi: true } })
  assert.match((await 请求(确认)).message, /Codex 尚未启用/)
  assert.equal(节点Of(库, 核对.编号), null)
  await 本机.write({ 开关: { dsh: false, codex: true, pi: true } })
  assert.equal((await 请求(确认)).ok, true)
  assert.equal(节点Of(库, 核对.编号).类型, 'pi')
  assert.equal(节点Of(库, 图表.编号).类型, 'codex')
  assert.equal(节点Of(库, 图表.编号).上一层, 核对.编号)
  assert.equal(节点Of(库, 图表.编号).会话, null)
})

test('网关断开、模型下架和恢复即时影响分工，确认只检测所选 Agent', async t => {
  const { 本机, 测试记录路径 } = await 测试目录(t)
  const 根 = await mkdtemp(join(tmpdir(), 'blueprint-magpie-proposal-'))
  const 库 = 开信息库(根, { 新建: true })
  t.after(() => { 关信息库(根); return rm(根, { recursive: true, force: true }) })
  const 编号 = 开节点(库, { 类型: 'codex', 名字: '项目策划' })
  const 文件 = 测试记录路径(), model = 'magpie:deepseek/flash'
  await 写子代理模型('pi', { model }, 根)
  await writeFile(文件, JSON.stringify({ codex: { 通过: true }, piMagpie: { 通过: true, model } }))
  const 检测 = [], 在线 = { 已连接: true, 模型们: [{ id: model }] }
  let 网关 = 在线
  const 读Magpie = async () => { 检测.push('magpie'); return 网关 }
  const json = (res, code, body) => Object.assign(res, body)
  const { 外部状态, 刷新已有测试 } = 子代理HTTP(json, { 默认设置: 本机, 测试记录路径, 读Magpie, 检测Magpie安装: () => null,
    检查: async key => { 检测.push(key); return { 程序: { 在: true }, 登录: true } } })
  const 平台 = 平台HTTP(json, { projectRootOf: async () => 根, 测试记录路径, 外部状态 })
  async function 请求(动作) {
    const req = Readable.from([Buffer.from(JSON.stringify({ 项目: 根, 编号, ...动作 }))])
    req.method = 'POST'
    const 回 = {}
    await 平台(req, 回)
    return 回
  }
  const 摆 = { 动作: '摆方案', nodes: [{ key: 'review', name: '核对资料', type: '普通' }] }
  assert.equal((await 请求(摆)).ok, true)
  const 确认 = { 动作: '确认方案', 号: 树Of(根).方案们[0].号 }
  await 本机.write({ 开关: { dsh: false, codex: true, pi: true } })
  assert.match((await 请求(确认)).message, /DeepSeek Harness 已关闭/)
  await 本机.write({ 开关: { codex: true, pi: true } })
  assert.equal((await 请求(确认)).ok, true)
  assert.deepEqual(检测, [], '纯 DSH 方案只读本机开关')
  assert.deepEqual((await 外部状态(根, { 键们: ['codex', 'codex'], 立即: true })).就绪, { codex: true })
  assert.deepEqual(检测.splice(0), ['codex'])
  const 核对 = () => 外部状态(根, { 键们: ['pi'], 立即: true }).then(状态 => 状态.就绪.pi)
  const 目录 = () => 可派节点类型(根, 文件)
  const 提交 = nodes => 提交可派节点类型(根, 文件, nodes, 读Magpie)
  网关 = { 已连接: false, 模型们: [] }
  await 刷新已有测试()
  assert.deepEqual(目录(), ['普通', 'codex'], '启动时排除已断开的网关模型')
  assert.deepEqual(检测.splice(0).sort(), ['magpie', 'pi'])
  网关 = 在线
  assert.equal(await 核对(), true)
  assert.deepEqual(目录(), ['普通', 'codex', 'pi'])
  assert.deepEqual(检测.splice(0), ['pi', 'magpie'])
  网关 = { 已连接: false, 模型们: [] }
  assert.deepEqual(await 提交([{ type: 'pi' }, { type: 'pi' }]), ['普通', 'codex'])
  assert.deepEqual(目录(), ['普通', 'codex'])
  assert.deepEqual(检测.splice(0), ['magpie'])
  assert.equal(await 核对(), false, '确认时不能复用 5 秒内仍在线的旧缓存')
  网关 = 在线
  assert.equal(await 核对(), true)
  assert.deepEqual(目录(), ['普通', 'codex', 'pi'])
  await 本机.write({ 开关: { dsh: false, pi: true } })
  网关 = { 已连接: true, 模型们: [{ id: 'magpie:deepseek/other' }] }
  assert.deepEqual(await 提交([{ name: '核对' }]), [], '仅剩 Pi，省略 type 也要检查模型是否还在')
  网关 = 在线
  assert.deepEqual(await 提交([{ type: 'pi' }]), ['pi'])
})
