// 给 Codex、Claude Code 节点挂 Blueprint 的 MCP 服务（11-26）：后台地址知道了才挂；Codex 用 -c 覆盖（TOML），Claude Code 用一个 --mcp-config=JSON。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { 分工MCP, 分工MCP脚本, 设分工接口, Codex的分工MCP参数, Claude的分工MCP参数 } from './src/外部agent/分工MCP.js'

test('Windows 项目盘符、共享目录和空格在 Codex 与 Claude 的分工配置中完整保留', t => {
  t.after(() => 设分工接口(() => process.env.BLUEPRINT_API || ''))
  设分工接口(() => ({ 地址: 'http://127.0.0.1:5000/tools', 凭据: 'node-fixture-credential' }))
  for (const 根 of ['D:\\工作 空间\\雾海灯歌', '\\\\资料库\\共享 目录\\雾海灯歌']) {
    const 服 = 分工MCP(根, 'N0')
    assert.equal(服.env.BLUEPRINT_ROOT, 根)
    const 码 = Codex的分工MCP参数(根, 'N0')
    assert.ok(码.some(值 => 值.includes('BLUEPRINT_ROOT = ' + JSON.stringify(根))))
    const [参数] = Claude的分工MCP参数(根, 'N0')
    const 配置 = JSON.parse(参数.slice('--mcp-config='.length)).mcpServers.blueprint
    assert.deepEqual(配置.env, 服.env)
    assert.deepEqual(配置.args, [分工MCP脚本])
  }
})

test('分工 MCP 的启动参数：后台地址不知道就不挂；知道了带上项目、节点、地址，脚本在', t => {
  t.after(() => 设分工接口(() => process.env.BLUEPRINT_API || ''))
  设分工接口(() => '')
  assert.equal(分工MCP('/项目/甲 乙', 'N5'), null)
  assert.deepEqual(Codex的分工MCP参数('/项目/甲 乙', 'N5'), [])
  assert.deepEqual(Claude的分工MCP参数('/项目/甲 乙', 'N5'), [])
  设分工接口(() => ({ 地址: 'http://127.0.0.1:5000/tools', 凭据: 'node-fixture-credential' }))
  assert.ok(existsSync(分工MCP脚本), '脚本在')
  const 服 = 分工MCP('/项目/甲 乙', 'N5')
  assert.equal(服.command, process.execPath)
  assert.deepEqual(服.args, [分工MCP脚本])
  assert.equal(服.env.BLUEPRINT_ROOT, '/项目/甲 乙'); assert.equal(服.env.BLUEPRINT_NODE, 'N5'); assert.equal(服.env.ELECTRON_RUN_AS_NODE, '1')
  assert.equal(服.env.BLUEPRINT_API, 'http://127.0.0.1:5000/tools')
  assert.equal(服.env.BLUEPRINT_MCP_TOKEN, 'node-fixture-credential')
  const 码 = Codex的分工MCP参数('/项目/甲 乙', 'N5')
  assert.deepEqual(码.filter((_, i) => i % 2 === 0), ['-c', '-c', '-c', '-c'])
  assert.equal(码.at(-1), 'mcp_servers.blueprint.tool_timeout_sec=320', '媒体生成最多 5 分钟，Codex 默认 60 秒就算超时（11-30）')
  assert.equal(码[1], `mcp_servers.blueprint.command=${JSON.stringify(process.execPath)}`)
  assert.equal(码[3], `mcp_servers.blueprint.args=[${JSON.stringify(分工MCP脚本)}]`)
  assert.match(码[5], /^mcp_servers\.blueprint\.env=\{ .*BLUEPRINT_ROOT = "\/项目\/甲 乙".*BLUEPRINT_NODE = "N5".* \}$/)
  assert.match(码[5], /BLUEPRINT_MCP_TOKEN = "node-fixture-credential"/)
  const [一] = Claude的分工MCP参数('/项目/甲 乙', 'N5')
  assert.ok(一.startsWith('--mcp-config='), '一个带等号的参数，不吞后面的')
  assert.deepEqual(JSON.parse(一.slice('--mcp-config='.length)), { mcpServers: { blueprint: { type: 'stdio', command: 服.command, args: 服.args, env: 服.env } } })
})
