// 从旧系统 context/src/程序协助.js、node/src/通用工具.js、node/src/纸条等待.js、node/src/规则.js、prompt/src/项目技能.js、prompt/src/index.js 的几段 拷来（2026-11-09 搬回 Blueprint 前端时，旧包不复活，只拷这些纯小工具）。
import { 消息来自 } from './消息协议.js'

/** dsh 原生帮手的两种开法（程序协助.js）。 */
export const 子run提供方们 = Object.freeze(['spawn', 'fork'])

/** 模型常把入口再包一层 call_tool，剥掉看实际调的那一把（通用工具.js）。 */
const 是调用 = value => value !== null && typeof value === 'object' && !Array.isArray(value)
  && typeof value.name === 'string' && Object.hasOwn(value, 'arguments')
function 剥外壳(args) {
  let actual = args
  while (actual?.name === 'call_tool' && 是调用(actual.arguments)) actual = actual.arguments
  return actual
}
export function 展开工具调用(name, args) {
  let parsed = args
  try { if (typeof parsed === 'string') parsed = JSON.parse(parsed) } catch { return { name, arguments: args } }
  if (name === 'call_tool' && typeof parsed?.name === 'string' && parsed.arguments && typeof parsed.arguments === 'object') {
    const actual = 剥外壳(parsed)
    return { name: actual.name, arguments: actual.arguments }
  }
  return { name, arguments: args }
}

/** 仅供读旧账本（纸条等待.js）。 */
export const 纸条等待事件 = 'blueprint/waiting-for-notes'
export const 条件等待事件 = 'blueprint/waiting-for-conditions'

/** 读事件判状态的纯函数（规则.js）。新系统的账本里没有这些标记，判出来是 false，无害。 */
export const 回话停下 = 'blueprint-reply-stop'
export const 是回话停下 = message => message?.role === 'user' && message.source?.summary === 回话停下
export const 用户回话 = 'blueprint-user-reply'
export const 是用户回话 = message => message?.role === 'user' && message.source?.summary === 用户回话
const 开工的工具 = new Set(['next', 'dispatch', 'finish'])
export function 调的工具(data) {
  if (data?.name !== 'call_tool') return data?.name
  try { const a = typeof data.arguments === 'string' ? JSON.parse(data.arguments) : data.arguments; return a?.name } catch { return undefined }
}
export const 是开工调用 = e => e?.type === 'tool/call' && 开工的工具.has(调的工具(e.data))
export function 等用户回话的(事件们) {
  const 们 = 事件们 || []
  let 头 = -1
  for (let i = 们.length - 1; i >= 0; i--) if (们[i]?.type === 'turn/start') { 头 = i; break }
  if (头 < 0) return false
  const 这轮 = 们.slice(头 + 1), 尾 = 这轮.findLastIndex(e => e?.type === 'turn/end')
  if (这轮[尾]?.data?.reason?.kind !== 'completed') return false
  const 标记 = 这轮.slice(0, 尾).findLastIndex(e => e?.type === 'user/message' && (是用户回话(e.data) || 是回话停下(e.data)))
  return 标记 >= 0 && !这轮.slice(标记 + 1, 尾).some(是开工调用)
}
export const 用户续工来路 = 'blueprint-node-resume'
export const 是用户续工输入 = message => !!message && (message.role === undefined || message.role === 'user')
  && (['user', 'api'].includes(message.source?.kind) || 消息来自(message, `plugin:${用户续工来路}`))
export function 用户停下的(事件们) {
  for (let i = 事件们.length - 1; i >= 0; i--) {
    const e = 事件们[i]
    if (e?.type === 'user/message' && 是用户续工输入(e.data)) return false
    if (e?.type === 'user/message' && 是回话停下(e.data)) return true
    if (!e || e.type !== 'turn/end') continue
    const r = e.data && e.data.reason
    if (r?.kind === 'aborted' && r.reason?.kind === 'user') return true
  }
  return false
}

/** 技能页过滤用的常量表（项目技能.js、prompt/index.js）。 */
export const 退役技能名 = Object.freeze(['orient', 'what', 'how', 'execute'])
export const 节点本体技能名 = Object.freeze([])
