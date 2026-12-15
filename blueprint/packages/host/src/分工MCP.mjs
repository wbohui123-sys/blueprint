/**
 * Blueprint 的 MCP 服务（11-26 用户：「有没有办法让 codex 和 Claude code agent也能开系统节点？」「做吧，用 MCP」）：
 * 四把工具：propose_nodes，11-29 加的 pass_note（递纸条；12-01 起递了就送、可选要回话），11-30 加的 media_catalog、media_call（媒体 API，后台去调，要求账构 206）。Codex、Claude Code 节点开起来时挂上去（defaults 外部agent/分工MCP.js 拼启动参数）。
 *
 * 它跑在外部节点的隔离里：只能碰项目，碰不到 `系统文档`（信息库在那里），所以这里不读写库，只当传话的——
 * 说明和参数向 Blueprint 后台要（GET …/platform?分工工具&项目=），调用原样送过去（POST 动作 摆方案）。
 * 两样都和普通节点那把同一份（host/src/分工工具.js）。
 *
 * 走 MCP 的 stdio：一行一条 JSON-RPC。环境：BLUEPRINT_API（后台 platform 接口的地址）、BLUEPRINT_ROOT（项目）、BLUEPRINT_NODE（哪个节点）。
 */
import { createInterface } from 'node:readline'

const 接口 = process.env.BLUEPRINT_API || '', 根 = process.env.BLUEPRINT_ROOT || '', 编号 = process.env.BLUEPRINT_NODE || ''
const 凭据 = process.env.BLUEPRINT_MCP_TOKEN
const 出 = m => { try { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n') } catch { /* 对面关了 */ } }
const 没连上 = '现在连不上 Blueprint（它没开着，或者这个节点不是从 Blueprint 开的），这把工具用不了。'

async function 问(请) {
  if (!接口) throw new Error(没连上)
  let 回
  const headers = 凭据 ? { Authorization: `Bearer ${凭据}` } : {}
  if (请.送) headers['Content-Type'] = 'application/json'
  try { 回 = await (await fetch(接口 + (请.查 || ''), { headers, redirect: 'error', ...(请.送 ? { method: 'POST', body: JSON.stringify(请.送) } : {}) })).json() }
  catch { throw new Error(没连上) }
  if (!回?.ok) throw new Error(String(回?.message || '没办成'))
  return 回.value
}

async function 工具们() {
  let 值 = {}
  try { 值 = await 问({ 查: '?' + new URLSearchParams({ 分工工具: '1', 项目: 根, 编号 }) }) } catch { /* 连不上：几把都只写连不上 */ }
  if (值.共享 === false) return []
  const 连不上的 = { description: 没连上, inputSchema: { type: 'object', properties: {} } }
  return [
    { name: 'propose_nodes', ...(值.description ? { description: 值.description, inputSchema: 值.inputSchema } : 连不上的) },
    { name: 'pass_note', ...(值.纸条 || 连不上的) },
    { name: 'media_catalog', ...(值.媒体?.目录 || 连不上的) },
    { name: 'media_call', ...(值.媒体?.调用 || 连不上的) },
  ]
}

// 工具 → 送给后台的那一件。
const 动作们 = {
  propose_nodes: 参 => ({ 动作: '摆方案', 项目: 根, 编号, nodes: 参?.nodes ?? [] }),
  pass_note: 参 => ({ 动作: '递纸条', 项目: 根, 编号, to: 参?.to, text: 参?.text, ...(参?.reply !== undefined ? { reply: 参.reply } : {}) }),
  media_catalog: () => ({ 动作: '媒体目录', 项目: 根, 编号 }),
  media_call: 参 => ({ 动作: '媒体调用', 项目: 根, 编号, 参数: 参 ?? {} }),
}

async function 处理(m) {
  const { id, method, params = {} } = m
  if (id === undefined || id === null) return // 通知（initialized 之类），不用回
  if (method === 'initialize') return 出({ id, result: { protocolVersion: params.protocolVersion || '2025-06-18', capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'blueprint', version: '1' } } })
  if (method === 'ping') return 出({ id, result: {} })
  if (method === 'tools/list') return 出({ id, result: { tools: await 工具们() } })
  if (method === 'tools/call') {
    if (!Object.hasOwn(动作们, params.name)) return 出({ id, result: { content: [{ type: 'text', text: `没有这把工具：${params.name}` }], isError: true } })
    try {
      const 值 = await 问({ 送: 动作们[params.name](params.arguments) })
      return 出({ id, result: { content: [{ type: 'text', text: String(值?.文 ?? '') }] } })
    } catch (error) {
      return 出({ id, result: { content: [{ type: 'text', text: String(error?.message || error) }], isError: true } })
    }
  }
  return 出({ id, error: { code: -32601, message: `Blueprint 不处理 ${method}` } })
}

createInterface({ input: process.stdin }).on('line', 行 => {
  if (!行.trim()) return
  let m
  try { m = JSON.parse(行) } catch { return 出({ id: null, error: { code: -32700, message: '读不懂这一行' } }) }
  处理(m).catch(error => { if (m?.id != null) 出({ id: m.id, error: { code: -32603, message: String(error?.message || error) } }) })
})
