// 从旧系统 node/src/项目删除状态.js 拷来（2026-11-09 搬回 Blueprint 前端时，旧包不复活，只拷这些纯小工具）。
// 只合并正在执行的删除，磁盘目录仍是项目是否存在的权威。
import { resolve } from 'node:path'
export const 删除中的项目 = new Set()
export const 项目删除中 = root => !!root && 删除中的项目.has(resolve(root))
