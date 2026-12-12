/**
 * 节点会话旁边分出来的旁路：选择机每轮判一次的分叉（`selector-`）、影子（`shadow-`），号头见 host/src/影子.js。
 * 它们只回一段字、判完就关，不单独列、不算进 LIVE 的数（11-14 真跑：分叉认不出是哪个节点，列成一行 "blueprint"）。
 * 后端 Briefing 压现状的那一种（`briefing-`）11-18 跟着 Briefing 撤了。
 */
export const 旁路号头们 = Object.freeze(['selector-', 'shadow-'])
export const 是旁路 = id => 旁路号头们.some(头 => String(id).startsWith(头))

/** 运行与否读 dsh 的 Agent；两张 Map 只保留当前轮的时刻与编号。 */
export function 接运行状态(ctx, { busy, openTurns, send, changed }) {
  const 在跑 = id => ctx.agents.get(String(id))?.status === 'running'
  const 起于 = id => 在跑(id) ? busy.get(String(id)) || 0 : 0
  const 轮号 = id => 在跑(id) ? openTurns.get(String(id)) : undefined
  const 全体 = () => [...ctx.agents.list()].filter(agent => agent.status === 'running' && !是旁路(agent.id))
    .map(agent => [String(agent.id), 起于(agent.id)])

  const 停稳 = id => {
    id = String(id)
    const 要通知 = !!busy.get(id) || openTurns.has(id)
    busy.delete(id)
    openTurns.delete(id)
    if (要通知) {
      send({ type: 'blueprint.busy', session: id, busy: false })
    }
    // turn/end 发帧时 Agent 可能仍是 running；idle 再核对一次顶栏总数。
    changed()
  }
  // 11-25：起来时照 dsh 此刻在跑的会话把 busy 补上。studio 被 dsh 重载过（比如用户在对话框里换了模型，dsh 改写配置），
  // 新的这一份 busy 原来是空的：重载前就在跑的节点停下时 要通知 为假、不发帧，图纸不重推，卡上一直写「在做」。
  try { for (const agent of ctx.agents.list()) if (agent.status === 'running' && !是旁路(agent.id) && !busy.has(String(agent.id))) busy.set(String(agent.id), Date.now()) } catch { /* 没有注册表就算了 */ }
  // 取消或异常可能没有留下 turn/end，原生 idle 仍是实际停止的依据。
  ctx.on('agent/status', ({ agent, status }) => {
    if (status !== 'running') 停稳(agent.id)
  })
  ctx.on('session/disposed', session => 停稳(session.id))

  return { 在跑, 起于, 轮号, 全体 }
}
