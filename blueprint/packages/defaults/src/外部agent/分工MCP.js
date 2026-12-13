/**
 * 给 Codex、Claude Code 节点挂上 Blueprint 的 MCP 服务（host/src/分工MCP.mjs：propose_nodes、pass_note、media_catalog、media_call 四把，后两把 11-30 加；11-26 用户：「做吧，用 MCP」）。
 * 这里只拼启动它要的三样：用哪个程序跑、跑哪个脚本、带哪些环境（后台接口在哪、哪个项目、哪个节点）。
 * 程序用跑 Blueprint 的这一个（桌面版里是 Electron，带 ELECTRON_RUN_AS_NODE 当 node 用；直接 node 跑也不碍事）。
 * 后台接口的地址由 studio 告诉这里（`设分工接口`：它知道自己开在哪个端口）；没告诉就不挂（测试、没有后台的时候）。
 */
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'

export const 分工MCP脚本 = fileURLToPath(new URL('../../../host/src/分工MCP.mjs', import.meta.url))
/** 在 MCP 配置里的名字：Codex 里是 blueprint 这个服务的 propose_nodes，Claude Code 里叫 mcp__blueprint__propose_nodes。 */
export const 分工MCP名 = 'blueprint'

let 接口Of = () => process.env.BLUEPRINT_API || ''
/** studio 起来以后告诉这里：platform 接口的完整地址（`http://127.0.0.1:<端口>/studio/api/platform`）。 */
export function 设分工接口(fn) { if (typeof fn === 'function') 接口Of = fn }

/** { command, args, env }：这个项目这个节点的那一份；后台接口不知道 → null（不挂）。 */
export function 分工MCP(根, 编号) {
  let 接口 = ''
  try { 接口 = String(接口Of(根, 编号) || '') } catch {}
  if (!接口) return null
  const env = { ELECTRON_RUN_AS_NODE: '1', BLUEPRINT_API: 接口, BLUEPRINT_ROOT: String(根), BLUEPRINT_NODE: String(编号), HOME: process.env.HOME || homedir() }
  return { command: process.execPath, args: [分工MCP脚本], env }
}

/** Codex app-server 的 `-c` 覆盖：值照 TOML 写（JSON 的字符串写法也是合法的 TOML 字符串）。不挂 → []。 */
export function Codex的分工MCP参数(根, 编号) {
  const 服 = 分工MCP(根, 编号)
  if (!服) return []
  const 串 = v => JSON.stringify(String(v)), 前 = `mcp_servers.${分工MCP名}`
  return ['-c', `${前}.command=${串(服.command)}`, '-c', `${前}.args=[${服.args.map(串).join(', ')}]`,
    '-c', `${前}.env={ ${Object.entries(服.env).map(([k, v]) => `${k} = ${串(v)}`).join(', ')} }`,
    // 媒体生成最多要 5 分钟（后台 310 秒就停），Codex 默认 60 秒就当工具超时（11-30，构 206）。
    '-c', `${前}.tool_timeout_sec=320`]
}

/** Claude Code 的 `--mcp-config=<JSON>`（配 --strict-mcp-config：只认这一个）。写成一个带等号的参数，免得它把后面的参数也当成配置。不挂 → []。 */
export function Claude的分工MCP参数(根, 编号) {
  const 服 = 分工MCP(根, 编号)
  if (!服) return []
  return [`--mcp-config=${JSON.stringify({ mcpServers: { [分工MCP名]: { type: 'stdio', command: 服.command, args: 服.args, env: 服.env } } })}`]
}
