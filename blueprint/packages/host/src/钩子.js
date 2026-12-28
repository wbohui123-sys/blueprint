// 框架文件兼容旧声明。只读取静态开场文字和挂载的 Skill。
import { 是开场文字, 是挂载技能, 钩子文字 } from './插件目录.js'
import { 有效块 } from './框架.js'

/** 声明里 settings 写的默认值：{ 名: { default: 值 } } 或直接 { 名: 值 }。 */
export function 默认设置(插件) {
  return Object.fromEntries(Object.entries(插件.设置 || {}).map(([键, 值]) => [键, 值 && typeof 值 === 'object' && !Array.isArray(值) && 'default' in 值 ? 值.default : 值]))
}

function 文字钩子({ 根, 节点 }, 能读) {
  if (!根) return []
  return 有效块(根, 节点).flatMap(({ 插 }) =>
    插.错们.length || (插.适用 && !插.适用.includes(节点.类型)) ? []
      : 插.钩们.filter(能读).map(钩 => ({ 插, 钩 })))
    .sort((a, b) => Number(a.钩.order ?? 100) - Number(b.钩.order ?? 100))
}

/** 旧规则属于 Blueprint 全文。单独添加的 Prompt 保持独立，避免被全文覆盖或重复装入。 */
export function 开场文字分组(现场) {
  const 规则 = [], 提示 = []
  for (const { 插, 钩 } of 文字钩子(现场, 是开场文字)) {
    const 文 = 钩子文字(插, 钩.text).trim()
    if (!文) continue
    if (插.独立提示) 提示.push([插.标题 || 插.名, 文])
    else 规则.push(文)
  }
  return { 规则, 提示 }
}

export function 开场规则(现场) {
  return 开场文字分组(现场).规则
}

/** 旧项目在不同时间位置保存过 Skill，仍按原来的先后挂载。 */
export function 挂着的(现场) {
  const 顺序 = ['start', 'turn-start', 'step']
  return 文字钩子(现场, 是挂载技能)
    .sort((a, b) => 顺序.indexOf(a.钩.when) - 顺序.indexOf(b.钩.when))
    .map(({ 插, 钩 }) => ({ name: 插.名, description: 插.一句, content: 钩子文字(插, 钩.text) }))
}
