/**
 * 节点看不到 dsh 的「交给 Codex／Claude Code 做」两把工具（subagent_codex、subagent_claude_code）。
 * 11-27 撤过一次：交出去的 Codex 没有本地会话，图上画不出来、用户停不了（「所有对话，节点，都必须上图」）；要 Codex、Claude Code 做事就开对应的节点。
 * 11-30 改成在节点自己身上藏：用户在插件页启用了官方的 Codex／Claude Code 插件，它们会把这两把工具挂成全局的；
 * 补丁层按插件安装先后叠，Blueprint 管不了用户先装哪个，所以不靠补丁，开节点时按 dsh 的「按智能体限制工具」拿掉。
 *   restrict：rc.5 里点名还不存在的工具会报错（0.2.3 起不报），所以逐个试，没有的跳过；
 *   guard：节点开着时才启用官方插件（热加载）的那一刻 restrict 拿不到，执行时再拦一道。
 */
export const 不给节点的工具 = Object.freeze(['subagent_codex', 'subagent_claude_code'])

export function 藏外部委派工具(ctx) {
  const tools = ctx.tools
  if (!tools) return
  for (const 名 of 不给节点的工具) {
    try { tools.restrict({ deny: [名] }) } catch { /* 这把工具这会儿还没有 */ }
  }
  if (typeof tools.guard === 'function') {
    tools.guard(exec => 不给节点的工具.includes(exec?.name)
      ? '这个工具交出去的对话上不了蓝图。要 Codex 或 Claude Code 做事，请用户开一个 Codex 或 Claude Code 节点。'
      : undefined)
  }
}
