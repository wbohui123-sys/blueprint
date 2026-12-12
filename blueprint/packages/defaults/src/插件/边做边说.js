/**
 * 插件「边做边说」（talk-reminder）：这一轮里连着三步以上没写字，离上次写字（或这一轮开头、上次提醒）过了一分钟，
 * 这一步塞一句提醒（流 144，照 Claude Code）。塞的话对话里不显示，只给模型看。
 */
import { 该说一声 } from '../会话事件.js'

const 提醒过 = new Map()

function 说一声(钩) {
  const 会话 = 钩.agent.session.id, 们 = 钩.agent.session.ownEvents?.() || [], 现在 = Date.now()
  if (!该说一声(们, 现在, 提醒过.get(会话))) return null
  提醒过.set(会话, 现在)
  return { insert: 钩.文字('提醒.md') }
}

export const hooks = { 说一声 }
