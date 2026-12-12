/**
 * 插件「看图请你看」（image-review）：节点 read_image 看自己做出来的画面，正是它在替用户判好不好看的时候，可截图判断不了感受（流 153）。
 * 一轮提醒一次；只管它能写的地方（项目里）或它自己那份临时目录里的图（流 155）。装在哪几种节点由插件声明定。
 */
import { join, resolve } from 'node:path'
import { 范围Of, 在内, 真路径, 系统临时目录 } from '../隔离.js'
import { 刚看的图, 根Of } from '../会话事件.js'
import { 开信息库 } from '../内核/库.js'
import { 会话的节点 } from '../内核/节点.js'

const 看图提醒过 = new Map()

const 是它做的 = (env, 图们) => {
  const 范围 = 范围Of(env.库, env.根, env.节)
  const 自己的 = [...范围.写, join(系统临时目录(), 'blueprint', 范围.编号 || '项目')]
  return 图们.some(图 => { try { const 实际 = 真路径(resolve(范围.根, 图)); return 自己的.some(p => 在内(p, 实际)) } catch { return false } })
}

function 看图(钩) {
  const 会话 = 钩.agent.session.id
  const 图们 = 刚看的图(钩.agent.session.ownEvents?.() || [])
  if (!图们.length || 看图提醒过.get(会话) === 钩.turn) return null
  const 根 = 根Of(钩.agent), 库 = 根 && 开信息库(根)
  const env = { 根, 库, 节: 库 && 会话的节点(库, 钩.agent.session.id) }
  if (!env.节 || !是它做的(env, 图们)) return null
  看图提醒过.set(会话, 钩.turn)
  return { insert: 钩.文字('提醒.md') }
}

export const hooks = { 看图 }
