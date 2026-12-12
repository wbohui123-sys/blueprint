/**
 * 全局底座（平台说明 四）：每样一个项目只选一种做法。一种做法就是一个声明里写了 `socket:` 的插件。
 * 选了哪种记在装配的 `sockets` 里；没选的，用预设里写的；预设也没写，用找到的第一种。
 */
import { 底座们, 插件们, 载代码 } from './插件目录.js'
import { 读装配 } from './装配.js'

/** 每样底座能选的做法：键 → [插件]。 */
export function 底座做法们(根, 目录 = 插件们(根)) {
  const 表 = Object.fromEntries(底座们.map(键 => [键, []]))
  for (const 插 of 目录.values()) if (插.底座 && 表[插.底座] && !插.错们.length) 表[插.底座].push(插)
  return 表
}

/** 这个项目这一样底座用的是哪种做法（插件）；一种都没有 → null。 */
export function 选的做法(根, 键, { 装配 = 读装配(根), 目录 = 插件们(根) } = {}) {
  const 们 = 底座做法们(根, 目录)[键] || []
  const 选 = 装配.sockets[键]
  return 们.find(插 => 插.名 === 选) || 们[0] || null
}

/** 这一样底座的代码（模块）；没有做法或做法没代码 → null。 */
export async function 底座代码(根, 键, 选项) {
  const 插 = 选的做法(根, 键, 选项)
  return 插 ? 载代码(插) : null
}
