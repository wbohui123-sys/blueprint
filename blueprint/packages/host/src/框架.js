/**
 * 节点框架：节点身上的块是一层层找出来的（11-24 改成「逐层查找、不拷贝」，用户：「改成逻辑最简洁高效不会出错的版本」）。
 *
 * 一块住在某一层的一个文件夹里：<层的底>/<位置>/<块名>/（位置＝节点前 | 轮前 | 轮中 | 轮后；块＝一个插件文件夹，PLUGIN.md＋它的字＋可选代码，设置值在 设置.json）。
 * 一个节点这条线上的层，从远到近（`线Of`）：
 *   builtin           自带：仓库 blueprint/presets/<这个项目的预设>/框架/所有节点（只读，永远不写）
 *   everywhere        所有项目：~/.blueprint/presets/<预设>/框架/所有节点（只放改过的块）
 *   project           本项目：<项目>/系统文档/框架/所有节点（只放在这个项目里改过的块）
 *   builtin-kind:<型> / everywhere-kind:<型> / kind:<型>   一种类型的三层（自带、所有项目、本项目；普通没有自己的一夹）
 *   builtin-master:<名> / master:<名>   专家节点那位专家的两层：自带卡带的 blueprint/大师/<名>/框架/（只读）、用户那层 ~/.blueprint/masters/<名>/框架/
 *   node:<编号>       只这个节点：<项目>/系统文档/框架/<编号>
 * 同名（块名＝文件夹名）的几份是同一块：节点收到最近的一份；某一层放一个同名、只有 `不要` 文件的夹，那一层往下就收不到上面那份。
 * 项目建出来框架是空的；仓库里自带的字改了，所有项目马上看到。改一块＝在要的那一层写一份；自带那层要改，就先拷一份到那一层再改（`存到层`）。
 * 11-16 到 11-24 上午那版是建项目时把预设整棵拷进项目（`确保框架`），专家层第一次写把自带的整份拷过去（`备好专家层`），都撤了；
 * 已经拷进旧项目里的那些照旧当「本项目」那层用（不迁移）。架子（还没放进来的现成块）是 `blueprint/plugins/`。
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { realpathSync } from 'node:fs'
import { parseDocument } from 'yaml'
import { 自带夹, 插件们, 读插件, 文字路径, 是现行文字块 } from './插件目录.js'
import { 读装配, 用户预设夹, 自带预设夹, 类型夹名, 全部夹名 } from './装配.js'
import { 大师夹, 自带大师夹, 大师现名 } from './大师.js'
import { 节点规格, 是旧内置岗位 } from '../../defaults/src/内核/节点规格.js'

// 11-22 段二撤了关卡：节点后（交回前，finish）只放关卡，跟着撤。
export const 位置们 = Object.freeze(['节点前', '轮前', '轮中', '轮后'])
export { 类型夹名, 全部夹名 }
const 夹名类型 = Object.fromEntries(Object.entries(类型夹名).map(([型, 名]) => [名, 型]))
/** 自带预设带的那棵框架（`blueprint/presets/<名>/框架/`）。 */
export const 预设框架夹 = 名 => join(自带预设夹, String(名), '框架')
export const 框架夹 = 根 => join(resolve(根), '系统文档', '框架')
const 回收夹 = 根 => join(resolve(根), '系统文档', '框架回收')

const 合法大师名 = 名 => { const n = String(名 ?? '').trim(); if (!n || /[\\/]/.test(n) || n === '.' || n === '..') throw new Error(`专家名不对：${名}`); return n }
/** 专家用户那层（`master:<名>`）：`~/.blueprint/masters/<名>/框架`。名字不能带路径。 */
export const 大师框架夹 = 名 => join(大师夹(), 合法大师名(名), '框架')
/** 系统自带的专家卡带的框架（`builtin-master:<名>`：`blueprint/大师/<名>/框架`，只读）。 */
export const 自带大师框架夹 = 名 => join(自带大师夹, 合法大师名(名), '框架')

/** 这个项目用的预设（新项目是 default）。 */
const 预Of = 根 => { let 预 = null; if (根) try { 预 = 读装配(根).preset } catch {} return String(预 || 'default') }
/** 自带那层的底：仓库里这个预设的框架，没有（用户自己存的预设）就用自带的 default。 */
const 自带底 = 根 => { const 夹 = 预设框架夹(预Of(根)); return existsSync(夹) ? 夹 : 预设框架夹('default') }
/** 所有项目那层的底：用户那层这个预设的框架。 */
export const 所有项目底 = 根 => join(用户预设夹(), 预Of(根), '框架')

/** 拆开一层的名字：{ 源: 自带|用户|项目, 底: 所有|类型|专家|节点, 名 }。 */
const 前缀们 = [['builtin-kind:', '自带', '类型'], ['everywhere-kind:', '用户', '类型'], ['kind:', '项目', '类型'],
  ['builtin-master:', '自带', '专家'], ['master:', '用户', '专家'], ['node:', '项目', '节点']]
export function 拆范围(范围) {
  const s = String(范围 ?? '')
  if (s === 'builtin') return { 源: '自带', 底: '所有', 名: '' }
  if (s === 'everywhere') return { 源: '用户', 底: '所有', 名: '' }
  if (s === 'project') return { 源: '项目', 底: '所有', 名: '' }
  for (const [前, 源, 底] of 前缀们) if (s.startsWith(前) && s.length > 前.length) return { 源, 底, 名: s.slice(前.length) }
  throw new Error(`不认识的一层：${s}`)
}
/** 拼回一层的名字。 */
const 范围Of = (源, 底, 名 = '') => 底 === '所有' ? { 自带: 'builtin', 用户: 'everywhere', 项目: 'project' }[源]
  : 底 === '节点' ? `node:${名}` : 底 === '专家' ? `${源 === '自带' ? 'builtin-' : ''}master:${名}`
  : `${{ 自带: 'builtin-', 用户: 'everywhere-', 项目: '' }[源]}kind:${名}`
/** 自带的那几层只读。 */
export const 是只读层 = 范围 => { try { return 拆范围(范围).源 === '自带' } catch { return false } }
/** 专家那两层（用户的、自带的）。 */
export const 是专家层 = 范围 => { try { return 拆范围(范围).底 === '专家' } catch { return false } }
/** 一层排在线上第几（从远到近）：先按管多大（所有、类型、专家、节点），同样大的按 自带、所有项目、本项目。 */
const 次 = 范围 => { const { 源, 底 } = 拆范围(范围); return { 所有: 0, 类型: 1, 专家: 2, 节点: 3 }[底] * 3 + { 自带: 0, 用户: 1, 项目: 2 }[源] }
export { 次 as 层次 }

/** 类型的一夹的名字；没有自己一夹的类型（普通）放不了。 */
const 类型夹 = 型 => { const 夹 = 类型夹名[型]; if (!夹) throw new Error(`「${型}」没有自己的一夹，只有所有节点`); return 夹 }
/** 一层的文件夹（读写都照它；写之前先看 `是只读层`）。 */
export function 层底(根, 范围) {
  const { 源, 底, 名 } = 拆范围(范围)
  if (底 === '专家') return 源 === '自带' ? 自带大师框架夹(名) : 大师框架夹(名)
  if (!根 && 源 === '项目') throw new Error('没有项目，找不到这一层')
  const 子 = 底 === '所有' ? 全部夹名 : 底 === '类型' ? 类型夹(名) : 名
  if (底 === '节点' && 源 !== '项目') throw new Error(`不认识的一层：${范围}`)
  return join(源 === '自带' ? 自带底(根) : 源 === '用户' ? 所有项目底(根) : 框架夹(根), 子)
}
/** 要往这一层写：自带的不让写。 */
export const 层夹 = (根, 范围) => { if (是只读层(范围)) throw new Error('自带的那一层只读：要改先存到本项目或所有项目'); return 层底(根, 范围) }
/** 这一层拿走的块进哪：专家那层进专家文件夹的 框架回收，所有项目那层进用户预设的，别的进项目的。 */
const 回收夹Of = (根, 范围) => { const { 源, 底, 名 } = 拆范围(范围)
  return 底 === '专家' ? join(大师夹(), 合法大师名(名), '框架回收') : 源 === '用户' ? join(dirname(所有项目底(根)), '框架回收') : 回收夹(根) }

/** 范围（`project`、`kind:<类型>`、`node:<编号>`）↔ 项目里的文件夹名（插件、旧代码用）。 */
export function 范围夹(范围) {
  const { 源, 底, 名 } = 拆范围(范围)
  if (源 !== '项目') throw new Error('这一层不在项目文件夹里')
  return 底 === '所有' ? 全部夹名 : 底 === '类型' ? 类型夹(名) : 名
}
/** 一块的编号：`范围/位置/块名`，插槽页和接口都用它认一块。 */
export const 块号 = (范围, 位置, 名) => `${范围}/${位置}/${名}`
export const 拆块号 = 号 => { const [范围, 位置, ...名] = String(号).split('/'); return { 范围, 位置, 名: 名.join('/') } }
/** Windows 检出的符号链接和打包后的内置块可以是一个指向内置插件的路径文件。 */
function 预设块原件(夹) {
  const 相对 = relative(自带预设夹, 夹), 段 = 相对.split(sep)
  if (段.length !== 5 || 段[0] === '..' || isAbsolute(相对) || 段[1] !== '框架' || !位置们.includes(段[3])) return null
  const 状态 = statSync(夹, { throwIfNoEntry: false })
  if (!状态?.isFile() || 状态.size > 256) return null
  const 目标 = /^(?:\.\.\/){5}plugins\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(readFileSync(夹, 'utf8').trim())
  return 目标 ? join(自带夹, 目标[1]) : null
}
const 块原件 = (范围, 夹) => 是只读层(范围) ? (预设块原件(夹) || 夹) : 夹
/** 一块的文件夹（读用；要写先看它是不是只读层）。 */
export const 块夹 = (根, 号) => {
  const { 范围, 位置, 名 } = 拆块号(号)
  return 块原件(范围, join(层底(根, 范围), 位置, 名))
}

/** 一块的主钩子落在哪个位置（文件夹放在哪就该是哪）。 */
export function 位置Of(插) {
  const 钩们 = 插?.钩们 || []
  if (钩们.some(钩 => 钩?.when === 'tactic')) return '轮前'
  if (钩们.some(钩 => 钩?.when === 'start' || 钩?.when === 'after-compaction')) return '节点前'
  if (钩们.some(钩 => 钩?.when === 'turn-end')) return '轮后'
  return '轮中'
}

// 照名字排：块的先后就是文件夹名的先后（预设的框架里写成 10-、20- 开头）。
const 子项 = 夹 => { try { return readdirSync(夹).filter(名 => !名.startsWith('.')).sort() } catch { return [] } }
const 子夹 = 夹 => { try { return 子项(夹).filter(名 => statSync(join(夹, 名)).isDirectory()) } catch { return [] } }

/** 读一块：插件＋范围、位置、编号、设置值；文件夹放的位置和它的钩子对不上，记进错们。 */
function 读块(夹, 范围, 位置, 名) {
  const 插 = 读插件(夹, '项目')
  if (!插.错们.length && 位置Of(插) !== 位置) 插.错们 = [...插.错们, `放在「${位置}」，可它的钩子是「${位置Of(插)}」的`]
  let 设置值 = {}
  try { 设置值 = JSON.parse(readFileSync(join(夹, '设置.json'), 'utf8')) } catch {}
  return { ...插, 号: 块号(范围, 位置, 名), 块名: 名, 范围, 位置, 设置值 }
}

/** 每一层的文件夹：[{ 范围, 夹 }]——有项目时：自带、所有项目、本项目的几层；再加每位专家的两层。 */
function 层们(根) {
  const 们 = []
  const 一底 = (源, 底夹) => { for (const 名 of 子夹(底夹)) {
    const 底 = 名 === 全部夹名 ? '所有' : 夹名类型[名] ? '类型' : '节点'
    if (底 === '节点' && 源 !== '项目') continue
    们.push({ 范围: 范围Of(源, 底, 底 === '类型' ? 夹名类型[名] : 名), 夹: join(底夹, 名) })
  } }
  // 没有项目（专家页）：自带、所有项目两层照 default 预设找。
  一底('自带', 自带底(根)); 一底('用户', 所有项目底(根)); if (根) 一底('项目', 框架夹(根))
  for (const 名 of 子夹(自带大师夹)) if (!是旧内置岗位(名) && existsSync(join(自带大师夹, 名, '框架'))) 们.push({ 范围: `builtin-master:${名}`, 夹: join(自带大师夹, 名, '框架') })
  for (const 名 of 子夹(大师夹())) if (!是旧内置岗位(名) && existsSync(join(大师夹(), 名, '框架'))) 们.push({ 范围: `master:${名}`, 夹: join(大师夹(), 名, '框架') })
  return 们
}

/** 一层里的块：编号 → 块。 */
export function 层块们(根, 范围) {
  const 表 = new Map(), 底 = 层底(根, 范围)
  for (const 位置 of 位置们) for (const 名 of 子项(join(底, 位置))) {
    const 夹 = 块原件(范围, join(底, 位置, 名))
    if (!existsSync(join(夹, 'PLUGIN.md'))) continue
    const 块 = 读块(夹, 范围, 位置, 名)
    表.set(块.号, 块)
  }
  return 表
}

/** 看得到的全部块（自带、所有项目、本项目，加各位专家的两层）：编号 → 块。没有项目就只有专家那几层。 */
export function 框架块们(根) {
  const 表 = new Map()
  for (const { 范围 } of 层们(根)) for (const [号, 块] of 层块们(根, 范围)) 表.set(号, 块)
  return 表
}

// ── 逐层（11-18 用户：保存、删掉都能选层，看的时候分得清每块是哪一层的；11-24 往远处多接了「所有项目」「自带」两层）──
// 「不要」也是一个文件夹：同名、里面只有一个叫 `不要` 的空文件，放在哪一层，那一层往下就收不到上面那一份。
const 不要记 = '不要'
const 来自Of = 范围 => { const { 源, 底, 名 } = 拆范围(范围)
  if (底 === '节点') return 名
  if (底 === '专家') return 源 === '自带' ? `专家 ${名}（自带）` : `专家 ${名}`
  const 大 = 底 === '所有' ? '' : `所有 ${名}`
  return 源 === '自带' ? (大 ? `自带 · ${大}` : '自带') : 源 === '用户' ? (大 ? `所有项目 · ${大}` : '所有项目') : (大 || '整个项目') }
/** 一个节点这条线上的几层，从远到近（见文件开头）。 */
export function 线Of(节点) {
  const { 类型, 大师 } = 节点规格(节点.类型, 节点.专家)
  return ['builtin', 'everywhere', 'project',
    ...(类型夹名[类型] ? [`builtin-kind:${类型}`, `everywhere-kind:${类型}`, `kind:${类型}`] : []),
    ...(类型 === '专家' && 大师 ? [`builtin-master:${大师}`, `master:${大师现名(大师)}`] : []), `node:${节点.编号}`]
}
/** 一位专家自己那一页的线（11-24 用户：「context 的槽位也不全」）：和项目里这位专家的节点一样从所有节点、专家这一类接下来，只是没有本项目、只这个节点两层。 */
export const 专家线Of = 名 => ['builtin', 'everywhere', 'builtin-kind:专家', 'everywhere-kind:专家', `builtin-master:${名}`, `master:${名}`]

/** 框架里的「不要」记号：[{ 范围, 位置, 名, 夹 }]。 */
export function 不要记们(根) {
  const 们 = []
  for (const { 范围, 夹: 底 } of 层们(根)) for (const 位置 of 位置们) for (const 名 of 子夹(join(底, 位置))) {
    const 夹 = join(底, 位置, 名)
    if (!existsSync(join(夹, 'PLUGIN.md')) && existsSync(join(夹, 不要记))) 们.push({ 范围, 位置, 名, 夹, 不要: true })
  }
  return 们
}

/**
 * 一个节点这条线上的每一块：{ 有效, 不要 }。`线` 不给就照 `线Of(节点)`（专家自己那一页给 `专家线Of`）。
 * 有效＝它收到的：[{ plugin: 编号, settings, 来自, 范围, 插, 盖, 盖号, 盖范围, 顶范围 }]，从远到近；近的一份盖住了远的，
 * `盖` 是远的那层（给人看的字）、`盖号` 是那一份的编号。顶范围＝这块真住着的最远一层。
 * 不要＝上面有、这条线上说了不要的：[{ plugin: 上面那一份的编号, 来自, 范围, 在, 在范围, 插 }]，`在` 是说不要的那一层。
 */
export function 节点块们(根, 节点, 线 = 线Of(节点), 快照 = null) {
  const 全 = [...(快照?.块们 ?? 框架块们(根)).values()].filter(块 => 线.includes(块.范围)).sort((a, b) => 次(a.范围) - 次(b.范围))
  const 按名 = new Map()
  for (const 块 of 全) { const 层们 = 按名.get(块.块名) || []; 层们[次(块.范围)] = 块; 按名.set(块.块名, 层们) }
  // 上面没有那一块的「不要」什么也挡不住，不算。
  for (const 记 of 快照?.不要 ?? 不要记们(根)) if (线.includes(记.范围) && 按名.has(记.名)) 按名.get(记.名)[次(记.范围)] = 记
  const 有效 = [], 不要 = []
  for (const 层们 of 按名.values()) {
    const 有 = 层们.filter(Boolean), 近 = 有[有.length - 1]
    const 上 = 有.slice(0, -1).reverse().find(层 => !层.不要) || null
    const 顶范围 = 有.find(层 => !层.不要)?.范围 ?? null
    if (近.不要) { if (上) 不要.push({ plugin: 上.号, 来自: 来自Of(上.范围), 范围: 上.范围, 在: 来自Of(近.范围), 在范围: 近.范围, 插: 上 }) }
    else 有效.push({ plugin: 近.号, settings: 近.设置值, 来自: 来自Of(近.范围), 范围: 近.范围, 插: 近,
      盖: 上 ? 来自Of(上.范围) : null, 盖号: 上 ? 上.号 : null, 盖范围: 上 ? 上.范围 : null, 顶范围 })
  }
  return { 有效, 不要 }
}

/** 一个节点有效的块（它收到的）：同一块几层都有时只算最近的一份；说了不要的不算。 */
export const 有效块 = (根, 节点) => 节点块们(根, 节点).有效

/**
 * 把一个插件文件夹放进框架（从架子、从预设的框架）：整夹拷（链接跟到原件），引 `@提示词/…` 的字落成块里的文件，
 * 相对路径的代码改指原件的绝对路径（拷过来代码照旧跑）。返回新块的文件夹。
 */
export function 落块(源夹, 目标夹) {
  const 真源 = realpathSync(预设块原件(源夹) || 源夹)
  if (!statSync(真源).isDirectory()) throw new Error(`框架里没有这一块：${源夹}`)
  mkdirSync(dirname(目标夹), { recursive: true })
  // 「不要」记号（预设里这一类型说了不要的）：没有 PLUGIN.md，照样拷过来。
  if (!existsSync(join(真源, 'PLUGIN.md'))) { cpSync(真源, 目标夹, { recursive: true, dereference: true }); return 目标夹 }
  const 原 = 读插件(真源, '源')
  cpSync(真源, 目标夹, { recursive: true, dereference: true })
  const 路径 = join(目标夹, 'PLUGIN.md'), 全文 = readFileSync(路径, 'utf8').replace(/^﻿/, '')
  const 头 = 全文.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
  if (!头) return 目标夹
  const 声明 = parseDocument(头[1])
  let 动了 = false
  if (typeof 原.代码 === 'string' && !isAbsolute(原.代码)) { 声明.set('code', resolve(真源, 原.代码)); 动了 = true }
  ;(原.钩们 || []).forEach((钩, 第) => {
    const t = 钩?.text
    if (typeof t !== 'string' || !t.startsWith('@')) return
    writeFileSync(join(目标夹, basename(t)), readFileSync(文字路径(原, t), 'utf8'))
    声明.setIn(['hooks', 第, 'text'], basename(t)); 动了 = true
  })
  if (动了) writeFileSync(路径, `---\n${声明.toString()}---\n${全文.slice(头[0].length).replace(/^(?!\n)/, '\n')}`)
  return 目标夹
}

/** 项目的框架文件夹在不在：11-24 起建项目不拷任何块，只建空文件夹（块都从远处的层找）。 */
export function 确保框架(根) {
  const 底 = 框架夹(根)
  mkdirSync(底, { recursive: true })
  return 底
}

/** 架子：还没放进来的现成块（`blueprint/plugins/`，底座的做法不算）。名 → 插件。 */
export function 架子(根) {
  return new Map([...插件们(根).entries()].filter(([, 插]) => 插.名 && !插.底座))
}

const 名不撞 = (夹, 名) => { let 新 = 名; for (let i = 2; existsSync(join(夹, 新)); i++) 新 = `${名}-${i}`; return 新 }

/** 从架子放一块到某个范围：位置照它的钩子定。返回新块的编号。 */
export function 放块(根, 范围, 架上名) {
  const 插 = 架子(根).get(String(架上名))
  if (!插) throw new Error(`架子上没有：${架上名}`)
  if (插.钩们.length && !是现行文字块(插)) throw new Error(`旧插入点已停用：${插.标题}`)
  if (插.适用 && 范围.startsWith('kind:') && !插.适用.includes(范围.slice(5))) throw new Error(`${插.标题} 只给 ${插.适用.join('、')} 用`)
  const 位置 = 位置Of(插), 位夹 = join(层夹(根, 范围), 位置)
  const 名 = 名不撞(位夹, 插.名)
  落块(插.夹, join(位夹, 名))
  return 块号(范围, 位置, 名)
}

/** 拿走一块：挪进 `系统文档/框架回收/`（找得回来），不直接删。 */
export function 拿走块(根, 号) {
  if (是只读层(拆块号(号).范围)) throw new Error('自带的块拿不走：要不收它，用「不要」')
  const 夹 = 块夹(根, 号), 收 = 回收夹Of(根, 拆块号(号).范围)
  if (!existsSync(夹)) throw new Error(`框架里没有这一块：${号}`)
  const 去 = join(收, `${new Date().toISOString().replace(/[:.]/g, '-')}-${String(号).replace(/[\\/:]/g, '_')}`)
  mkdirSync(收, { recursive: true })
  renameSync(夹, 去)
  return 去
}

/** 挪一块：换范围（管多大），或照它现在的钩子换位置。返回新编号。 */
export function 挪块(根, 号, { 范围 } = {}) {
  const 原 = 拆块号(号), 夹 = 块夹(根, 号)
  if (是只读层(原.范围)) throw new Error('自带的块挪不动')
  if (!existsSync(夹)) throw new Error(`框架里没有这一块：${号}`)
  const 新范围 = 范围 || 原.范围, 新位置 = 位置Of(读插件(夹, '项目'))
  if (新范围 === 原.范围 && 新位置 === 原.位置) return 号
  const 位夹 = join(层夹(根, 新范围), 新位置), 名 = 名不撞(位夹, 原.名)
  mkdirSync(位夹, { recursive: true })
  renameSync(夹, join(位夹, 名))
  return 块号(新范围, 新位置, 名)
}

const 进回收 = (根, 夹, 记名, 范围) => {
  const 收 = 回收夹Of(根, 范围)
  mkdirSync(收, { recursive: true })
  const 去 = join(收, 名不撞(收, `${new Date().toISOString().replace(/[:.]/g, '-')}-${String(记名).replace(/[\\/:]/g, '_')}`))
  renameSync(夹, 去)
  return 去
}
/** 某一层里叫这个名字的那个文件夹（真块或「不要」记号，哪个位置都找）；没有 → null。 */
function 层里的(根, 范围, 名) {
  const 底 = 层底(根, 范围)
  for (const 位置 of 位置们) {
    const 夹 = 块原件(范围, join(底, 位置, 名))
    if (statSync(夹, { throwIfNoEntry: false })?.isDirectory()) return { 夹, 位置, 不要: !existsSync(join(夹, 'PLUGIN.md')) }
  }
  return null
}
// 自带那层永远不动。
const 清层 = (根, 范围, 名) => { if (是只读层(范围)) return; const 有 = 层里的(根, 范围, 名); if (!有) return; if (有.不要) rmSync(有.夹, { recursive: true, force: true }); else 进回收(根, 有.夹, 块号(范围, 有.位置, 名), 范围) }

/**
 * 另存一份：把这一块整夹拷一份到 `范围` 那一层，同名，原来那份不动；返回新那份的编号。调用的人接着在新那份上改。
 * 往近处存（只存到这个节点……），或者原来那份在只读的自带那层（11-24：改自带的＝先拷到要的那一层）。
 * 拷的时候引 `@提示词/…` 的字落成块里的文件、相对路径的代码改指原件（落块）。那一层原来同名的（或「不要」记号）先清掉。
 */
export function 另存一份(根, 号, 范围) {
  const 原 = 拆块号(号), 夹 = 块夹(根, 号)
  if (!statSync(夹, { throwIfNoEntry: false })?.isDirectory()) throw new Error(`框架里没有这一块：${号}`)
  if (次(范围) <= 次(原.范围) && !是只读层(原.范围)) throw new Error('另存一份只能往近处存')
  清层(根, 范围, 原.名)
  const 去 = join(层夹(根, 范围), 原.位置, 原.名)
  落块(夹, 去)
  return 块号(范围, 原.位置, 原.名)
}

/**
 * 往大存（存到这一类型、存到全部节点）：这一块挪到 `范围` 那一层，成为那一层的那一份；
 * 这条线（`线`：这个节点的三层，从远到近）上比它小的同名几份和「不要」并掉（真块进回收），那一层原来的一份也进回收。
 * 别的节点、别的类自己的那一份不动。返回新编号。
 */
export function 并到层(根, 号, 范围, 线) {
  const 原 = 拆块号(号), 夹 = 块夹(根, 号)
  if (!existsSync(夹)) throw new Error(`框架里没有这一块：${号}`)
  if (!线.includes(范围) || !线.includes(原.范围) || 次(范围) >= 次(原.范围)) throw new Error('并到层只能往这条线上大的一层存')
  if (是只读层(原.范围) || 是只读层(范围)) throw new Error('自带的那一层只读')
  const 位置 = 位置Of(读插件(夹, '项目'))
  const 暂 = `${夹}.挪`
  renameSync(夹, 暂)
  for (const 层 of 线) if (次(层) >= 次(范围)) 清层(根, 层, 原.名)
  const 去 = join(层夹(根, 范围), 位置, 原.名)
  mkdirSync(dirname(去), { recursive: true })
  renameSync(暂, 去)
  return 块号(范围, 位置, 原.名)
}

/**
 * 从某一层拿走一块（只这个节点不要、这一类型都不要、全部节点都不要）：这条线上 `范围` 和比它小的几层里同名的都清掉（真块进回收）；
 * 更大的一层还有这一块，就在 `范围` 那层留一个「不要」记号（图上是划掉的一块，放得回来）。返回 { 记号: 有没有留 }。
 */
export function 从层拿走(根, 名, 范围, 线) {
  if (!线.includes(范围)) throw new Error(`不在这条线上：${范围}`)
  if (是只读层(范围)) throw new Error('自带的那一层只读：要不收它，在近一点的层说不要')
  const 上 = 线.filter(层 => 次(层) < 次(范围)).map(层 => 层里的(根, 层, 名)).filter(有 => 有 && !有.不要).pop() || null
  const 动过 = 线.filter(层 => 次(层) >= 次(范围)).some(层 => 层里的(根, 层, 名))
  if (!上 && !动过) throw new Error(`框架里没有这一块：${名}`)
  for (const 层 of 线) if (次(层) >= 次(范围)) 清层(根, 层, 名)
  if (!上) return { 记号: false }
  const 夹 = join(层夹(根, 范围), 上.位置, 名)
  mkdirSync(夹, { recursive: true })
  writeFileSync(join(夹, 不要记), '')
  return { 记号: true }
}

/**
 * 存到某一层（插槽页保存时选的）：就是原来那层 → 就地改；原来那份在自带那层（只读）→ 拷一份到 `到` 再改，
 * 这条线上比 `到` 近的同名几份清掉（不然它们盖住新存的）；比原来近 → 先另存一份、改那一份（原来的不动）；比原来远 → 改完并上去。
 * 存到所有项目＝写进用户那层一份，本项目这条线上近的几份并掉（11-24：只写一个地方，别的项目没自己改过的自然看到）。
 * `改`：编号 => 改完的编号（条.js 的 改条）。返回新编号。
 */
export function 存到层(根, 号, 到, 线, 改 = 号 => 号) {
  const 原范围 = 拆块号(号).范围
  if (到 && 是只读层(到)) throw new Error('自带的那一层只读：存到本项目或所有项目')
  if (!到 || 到 === 原范围) { if (是只读层(原范围)) throw new Error('这一块是自带的：选一层存'); return 改(号) }
  if (!线.includes(到) || !线.includes(原范围)) throw new Error(`不在这条线上：${到}`)
  if (是只读层(原范围)) {
    for (const 层 of 线) if (次(层) > 次(到)) 清层(根, 层, 拆块号(号).名)
    const 份 = 另存一份(根, 号, 到)
    try { return 改(份) } catch (e) { rmSync(块夹(根, 份), { recursive: true, force: true }); throw e }
  }
  if (次(到) < 次(原范围)) return 并到层(根, 改(号), 到, 线)
  const 份 = 另存一份(根, 号, 到)
  try { return 改(份) } catch (e) { rmSync(块夹(根, 份), { recursive: true, force: true }); throw e }
}

/** 放回来：拿掉某一层的「不要」记号，那一层往下又收到上面那一份。 */
export function 放回块(根, 名, 范围) {
  const 有 = 层里的(根, 范围, 名)
  if (!有 || !有.不要) throw new Error(`这一层没有说不要这一块：${名}`)
  rmSync(有.夹, { recursive: true, force: true })
}

/** 改一块的设置值（写进块里的 设置.json，合进原来的）。 */
export function 设块设置(根, 号, 设置 = {}) {
  if (是只读层(拆块号(号).范围)) throw new Error('自带的块改不了设置：先存一份到本项目')
  const 夹 = 块夹(根, 号), 文件 = join(夹, '设置.json')
  let 旧 = {}
  try { 旧 = JSON.parse(readFileSync(文件, 'utf8')) } catch {}
  writeFileSync(文件, `${JSON.stringify({ ...旧, ...设置 }, null, 2)}\n`)
}

/** 新写一块的文件夹放在哪：范围＋位置下一个不撞名的空位。 */
export function 新块夹(根, 范围, 位置, 名) {
  const 位夹 = join(层夹(根, 范围), 位置)
  mkdirSync(位夹, { recursive: true })
  const 新 = 名不撞(位夹, 名)
  return { 夹: join(位夹, 新), 号: 块号(范围, 位置, 新) }
}

/** 删掉框架（测试、重建用）。 */
export const 删框架 = 根 => rmSync(框架夹(根), { recursive: true, force: true })
