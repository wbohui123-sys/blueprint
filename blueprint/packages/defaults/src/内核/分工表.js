/**
 * 节点在文件夹里的两样东西（11-22 自由蓝图，工单 2.2）：都在项目文件夹的 `.blueprint/` 下，节点读得到（`系统文档/` 节点读不到）。
 *
 * - 分工表 `.blueprint/分工表.md`：机器跟着图写，每次结构事件（开、改、挪、删）以后重写整份。
 *   按树排的每个节点一行：编号名字、类型、接在谁后面、缩略（影子写的，段四；没有就写描述）。用户：「分工表是机械程序整理的，但是具体的缩略版内容，我觉得可以影子来运」。
 *   影子写了新的缩略（`记缩略`）也重写，但不记事件、不算结构变了。
 * - 节点的文件 `.blueprint/节点/<编号>.md`（没有就认 `<编号>-名字.md` 这样以编号开头的那份，`节点文件相对`）：这个节点做什么、边界、要交什么。用户按加号开的，就是用户写的那几句关键信息
 *   （后台建节点时写）；段二起分工的 skill 开的由开它的节点写。删节点时跟着删。
 *
 * 不写在跑／停着（11-22 主会话定）：节点干活用不着别人的运行状态；卡上的状态看 dsh，这里另算一份只会对不上。
 * 这个模块一载入就听内核的事件（内核的 index.js 带着它），宿主、后台不用自己写分工表。
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { 开信息库, 你 } from './库.js'
import { 听, 事件们, 结构事件们, 记事件 } from './事件.js'
import { 节点Of, 根们, 归属子节点, 直接母节点们, 节点叫法 } from './节点.js'

export const 蓝图夹 = '.blueprint'
export const 分工表相对 = join(蓝图夹, '分工表.md')
export const 分工表路径 = 根 => join(resolve(String(根)), 分工表相对)
/**
 * 节点的文件在 `.blueprint/节点/` 里认哪一份：`<编号>.md`；没有它，认文件名以编号开头、编号后面不接数字的那一份
 * （比如 `N4-剧情与流程.md`，不会认到 `N40…`）。11-26 真跑：plan 写成带名字的文件名，系统只找 `N4.md`，
 * 开场里「写给你的」是空的、节点信息页看不到，节点靠自己翻文件夹才读到。给了根才去找；读、写、删都走这里。
 */
export function 节点文件相对(编号, 根 = null) {
  const 号 = String(编号), 正 = join(蓝图夹, '节点', `${号}.md`)
  if (!根) return 正
  const 夹 = join(resolve(String(根)), 蓝图夹, '节点')
  if (existsSync(join(夹, `${号}.md`))) return 正
  let 名们 = []
  try { 名们 = readdirSync(夹).filter(名 => 名.endsWith('.md') && 名.startsWith(号) && !/^\d/.test(名.slice(号.length))).sort() } catch {}
  return 名们.length ? join(蓝图夹, '节点', 名们[0]) : 正
}
export const 节点文件路径 = (根, 编号) => join(resolve(String(根)), 节点文件相对(编号, 根))

/** 用户最后一次点的是开始（没点过、点的是暂停 → false）。 */
export const 开着吗 = (库, 编号) => 事件们(库, { 种类: ['开始', '暂停'], 节点: String(编号), 最近: 1 }).at(-1)?.种类 === '开始'
/**
 * 用户直接对一个停着的节点（最后点的是暂停）说话：它接着做了，算点了开始（记"开始"，带 说话）；原来就开着不记。回记了没有。
 * 11-26 真跑：N42（Codex）按了暂停，又直接对它说话，它做完了，卡上还是"停了"（状态只看最后一个开始／暂停）。
 */
export function 说话算开始(库, 编号) {
  if (!库 || 事件们(库, { 种类: ['开始', '暂停'], 节点: String(编号), 最近: 1 }).at(-1)?.种类 !== '暂停') return false
  记事件(库, { 谁: 你, 种类: '开始', 节点: String(编号), 带: { 说话: true } })
  return true
}

const 一行 = 字 => String(字 ?? '').replace(/\s+/g, ' ').trim()
const 号名 = 节 => `${节.编号}「${节.名字}」`

/** 分工表的文字：按树排，每个节点一行，接在谁后面的缩进两格。项目没有库、图上没有节点 → ''。 */
export function 分工表文字(根) {
  const 库 = 根 ? 开信息库(根) : null
  if (!库) return ''
  const 行们 = []
  const 放 = (节, 层) => {
    const 类 = 节点叫法(节)
    const 母们 = 直接母节点们(库, 节)
    const 上 = 母们.length ? `，接在 ${母们.map(号名).join('、')}后面` : ''
    const 述 = 一行(节.缩略) || 一行(节.描述)
    行们.push(`${'  '.repeat(层)}- ${号名(节)}（${类}${上}）${述 ? `：${述}` : ''}`)
    for (const 下 of 归属子节点(库, 节.编号)) 放(下, 层 + 1)
  }
  for (const 根节 of 根们(库)) 放(根节, 0)
  return 行们.join('\n')
}

const 写文件 = (路径, 字) => {
  mkdirSync(dirname(路径), { recursive: true })
  const 临时 = `${路径}.${process.pid}.tmp`
  writeFileSync(临时, 字)
  renameSync(临时, 路径)
}

/** 重写 `.blueprint/分工表.md`。项目没有库 → 不写，回 false。 */
export function 写分工表(根) {
  if (!根 || !开信息库(根)) return false
  const 字 = 分工表文字(根)
  写文件(分工表路径(根), 字 ? `${字}\n` : '')
  return true
}

/** 这个节点的文件；没有 → ''。 */
export function 节点文件(根, 编号) {
  try { return readFileSync(节点文件路径(根, 编号), 'utf8').trim() } catch { return '' }
}
/** 写这个节点的文件（整份）。 */
export function 写节点文件(根, 编号, 文字, { 原样 = false } = {}) {
  if (原样) { 写文件(节点文件路径(根, 编号), String(文字 ?? '')); return }
  const 字 = String(文字 ?? '').trim()
  写文件(节点文件路径(根, 编号), 字 ? `${字}\n` : '')
}

/** 缩略（11-30 起机器从每轮最后的话取，`记忆/流水.js` 的 记一轮；原来影子写）：和原来一样就不写（回 false）；写了重写分工表（不记事件，不算结构变了）。 */
export function 记缩略(根, 编号, 文字) {
  const 库 = 根 ? 开信息库(根) : null
  const 节 = 库 && 节点Of(库, 编号)
  const 字 = String(文字 ?? '').trim()
  if (!节 || !字 || 字 === 节.缩略) return false
  库.prepare('UPDATE "节点" SET "缩略" = ? WHERE "编号" = ?').run(字, 节.编号)
  写分工表(根)
  return true
}

const 喊 = (说, e) => console.log(`Blueprint 分工表: ⚠️ ${说}${e ? ` —— ${(e && e.message) || e}` : ''}`)

// 听内核：结构变了，重写分工表；删掉的节点，它的文件一起删。
听(结构事件们, 事件 => {
  if (!事件.根) return
  if (事件.种类 === '删节点' && 事件.节点) {
    try { rmSync(节点文件路径(事件.根, 事件.节点), { force: true }) } catch (e) { 喊(`${事件.节点} 的文件没删掉`, e) }
  }
  try { 写分工表(事件.根) } catch (e) { 喊('分工表没写成', e) }
})
