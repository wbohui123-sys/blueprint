import { 项目信息, 记项目信息 } from './库.js'
import { 节点Of, 现在的会话 } from './节点.js'

const 键Of = 编号 => `分支上下文:${编号}`

function 读存档(库, 编号) {
  const 字 = 项目信息(库, 键Of(编号))
  try { return 字 === null ? null : JSON.parse(字) } catch { return null }
}

/** 新分支的快照。没有会话时先存着，等第一次会话登记成版本再归到该版本。 */
export function 存分支上下文(库, 编号, 记录, { 加入开场 = true } = {}) {
  const 节 = 节点Of(库, 编号)
  if (!节) throw new Error(`没有节点 ${编号}`)
  记项目信息(库, 键Of(编号), JSON.stringify({ 记录, 加入开场, 会话: 现在的会话(节) }))
}

export function 分支上下文(库, 编号, { 用于开场 = false, 会话 } = {}) {
  const 存档 = 读存档(库, 编号)
  if (!存档 || (用于开场 && !存档.加入开场)) return null
  const 该版 = 会话 === undefined ? 现在的会话(节点Of(库, 编号)) : 会话
  return 该版 === 存档.会话 ? 存档.记录 : null
}

export function 归入分支版本(库, 编号, 会话) {
  const 存档 = 读存档(库, 编号)
  if (存档 && 存档.会话 === null) 记项目信息(库, 键Of(编号), JSON.stringify({ ...存档, 会话: String(会话) }))
}

/** 宿主开会话失败、撤回预记的会话号后，下次重试仍读到原来的快照。 */
export function 撤回分支版本(库, 编号, 会话) {
  const 存档 = 读存档(库, 编号)
  if (会话 && 存档?.会话 === 会话) 记项目信息(库, 键Of(编号), JSON.stringify({ ...存档, 会话: null }))
}

/** 重置还没产生会话的分支时，待继承的快照和这次草稿一起清掉。 */
export function 清待用分支上下文(库, 编号) {
  if (读存档(库, 编号)?.会话 === null) 删分支上下文(库, 编号)
}

export function 删分支上下文(库, 编号) {
  库.prepare('DELETE FROM "项目信息" WHERE "键" = ?').run(键Of(编号))
}
