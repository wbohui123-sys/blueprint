/**
 * 外部节点的对话记录跟着版本走（11-28 用户选「和 DeepSeek 节点完全一样」：外部节点也能重置、切回旧版本）。
 * 现在这一版的记录在 `系统文档/外部run/<编号>/对话.jsonl`（对话页、外部节点的程序都只认这一份）；别的版本的收在同一个夹里的 `对话-<会话号>.jsonl`。
 * 换版本＝把现在这份收起来（按旧会话号），再把要切去的那一版的拿出来（没有就是空的，从头记）。
 */
import { existsSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { 文档夹 } from '../内核/库.js'

const 安全 = 号 => String(号).replace(/[^\w.-]/g, '_')
export function 换对话记录(根, 编号, 旧号, 新号 = null) {
  const 夹 = join(根, 文档夹, '外部run', String(编号)), 现 = join(夹, '对话.jsonl')
  if (旧号 && existsSync(现)) renameSync(现, join(夹, `对话-${安全(旧号)}.jsonl`))
  const 那版 = 新号 && join(夹, `对话-${安全(新号)}.jsonl`)
  if (那版 && existsSync(那版)) renameSync(那版, 现)
}
