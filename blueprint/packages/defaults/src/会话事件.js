/**
 * 读节点会话里的事件（dsh 的 session.ownEvents）用的几样小工具，和几个插件共用的状态。
 */
import { createUserMessage } from '@deepseek-ai/dsh-llm'

export const 来路 = 'plugin:blueprint'
export const 话 = 文 => createUserMessage({ content: [{ type: 'text', text: String(文) }], source: { kind: 来路 } })
export const 喊 = (说, e) => console.log(`Blueprint: ⚠️ ${说}${e ? ` —— ${(e && e.message) || e}` : ''}`)
export const 根Of = agent => agent?.session?.header?.cwd || null

/** 一轮只提醒一次。 */
export const 提醒过 = new Map()

export const 用户原话 = 们 => (们 || []).filter(m => m.source?.kind === 'user')
  .map(m => (m.content || []).filter(b => b.type === 'text').map(b => b.text).join('')).join('\n').trim()

export const 文字Of = e => (e?.data?.message?.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n\n').trim()

/**
 * 它这一轮最后说的话：从最后一次调工具、或最后一次进来话（叫回它的那一句）往后写的字接成一段；那以后没写字，就取这一轮最后一段字。
 * 用户起头的那一轮，宿主交掉用户派的那件时用；系统替它交时（内核的 一轮停下）当交的话。
 */
export function 这一轮最后说的(agent) {
  const 们 = agent?.session?.ownEvents?.() || []
  const 末 = 们.findLastIndex(e => e.type === 'turn/end')
  let 后 = [], 最后 = ''
  for (const e of 们.slice(末 + 1)) {
    if (e.type === 'user/message') { 后 = []; continue }
    if (e.type !== 'assistant/message') continue
    const 字 = 文字Of(e)
    if (字) 最后 = 字
    if ((e.data?.message?.content || []).some(b => b.type === 'tool-call')) 后 = []
    else if (字) 后.push(字)
  }
  return 后.join('\n\n') || 最后
}

/**
 * 上一步问了用户（11-21，构 125）：这一轮最后一步写了字，又调 assign 派给用户一件答或定，派成了。
 * 宿主照它在下一步之前收掉这一轮——问了就停，不再调一次模型（用户：「现在每次问我之后都要再 think 一下……问了就停下」）。
 * 只派了、没写字的不算：问题和选项要在对话里，派完它还得把话写出来。
 */
export function 上一步问了用户(们) {
  们 = 们 || []
  const 起 = 们.findLastIndex(e => e.type === 'step/start')
  if (起 < 0) return false
  const 这步 = 们.slice(起), 说的 = 这步.filter(e => e.type === 'assistant/message')
  if (!说的.some(e => 文字Of(e))) return false
  const 成了 = new Set(这步.filter(e => e.type === 'tool/result' && !(e.data?.isError || e.data?.message?.isError))
    .map(e => e.data?.message?.toolCallId ?? e.data?.callId))
  return 说的.some(e => (e.data?.message?.content || []).some(b => {
    if (b.type !== 'tool-call' || b.name !== 'assign' || !成了.has(b.id)) return false
    let a = b.arguments ?? b.input ?? b.args
    try { a = typeof a === 'string' ? JSON.parse(a) : a } catch { return false }
    return ['用户', '你', 'user'].includes(String(a?.to ?? '').trim()) && ['答', '定'].includes(String(a?.kind ?? '').trim())
  }))
}

/** 它这一轮说过的全部的字（段与段之间空一行）。 */
export function 这一轮说的(agent) {
  const 们 = agent?.session?.ownEvents?.() || []
  const 末 = 们.findLastIndex(e => e.type === 'turn/end')
  return 们.slice(末 + 1).filter(e => e.type === 'assistant/message').map(文字Of).filter(Boolean).join('\n\n')
}

/** 这一轮里调过某几把工具没有。 */
export const 这一轮调过 = (agent, 轮, 名们) => (agent?.session?.ownEvents?.() || []).some(e => e.type === 'assistant/message' && e.data?.turn === 轮
  && (e.data?.message?.content || []).some(b => b.type === 'tool-call' && 名们.includes(b.name)))

/** 上一步 read_image 看了哪几张（file_path）。 */
export function 刚看的图(们) {
  const 末 = (们 || []).filter(e => e.type === 'assistant/message').at(-1)
  return (末?.data?.message?.content || []).filter(b => b.type === 'tool-call' && b.name === 'read_image').map(b => {
    const a = b.arguments ?? b.input ?? b.args
    try { return String((typeof a === 'string' ? JSON.parse(a) : a)?.file_path || '') } catch { return '' }
  }).filter(Boolean)
}

/** 这一轮里连着三步以上没写字，离上次写字（或这一轮开头、上次提醒）过了一分钟（流 144）。 */
export function 该说一声(们, 现在, 上次提醒 = 0) {
  const 起 = 们.findLastIndex(e => e.type === 'turn/start')
  let 从 = 起 >= 0 ? 们[起].time ?? 0 : 0, 步 = 0
  for (const e of 们.slice(起 + 1)) {
    if (e.type !== 'assistant/message') continue
    if ((e.data?.message?.content || []).some(b => b.type === 'text' && String(b.text).trim())) { 从 = e.time ?? 从; 步 = 0 } else 步++
  }
  return 步 >= 3 && 现在 - Math.max(从, 上次提醒) >= 60_000
}
