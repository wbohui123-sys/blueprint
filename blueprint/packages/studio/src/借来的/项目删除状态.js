// 从旧系统 node/src/项目删除状态.js 拷来（2026-11-09 搬回 Blueprint 前端时，旧包不复活，只拷这些纯小工具）。
// 只合并正在执行的删除，磁盘目录仍是项目是否存在的权威。
import { 目录键 } from '../../../defaults/src/项目路径.js'
export const 删除中的项目 = new Set()
export const 删除请求路径 = root => 目录键(root)
export const 项目删除中 = root => !!root && 删除中的项目.has(删除请求路径(root))
