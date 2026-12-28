/**
 * 事件（11-22 自由蓝图）：只增不改的一本账——序号、时间、谁、做了什么、哪个节点、一句话，外加这一种事件带的几样（`带`）。
 * 记下以后（事务提交了）发给进程里的听众：分工表、界面刷新都只听这里。
 */
import { 现在, 提交后, 根Of库 } from './库.js'

/** 事件的种类。每种带什么写在 README。 */
// “重置”标记节点开始一版空白对话，沿用旧项目的事件名。
export const 事件种类们 = Object.freeze(['开节点', '改节点', '挪节点', '改连线', '删节点', '恢复节点', '永久删除节点', '开始', '暂停', '提分工', '确认分工', '撤分工', '放收件', '回收件', '转收件', '重置', '切版本', '提纸条', '送纸条', '撤纸条', '回纸条'])
/** 结构事件：图上的结构变了（节点下一轮开头会看到新的分工表）。 */
export const 结构事件们 = Object.freeze(['开节点', '改节点', '挪节点', '改连线', '删节点', '恢复节点'])
/** 一句话最多几个字。 */
export const 句上限 = 50
/** 把一句话收成一行、截到上限；空的 → null。 */
export function 截句(话) {
  const 字 = [...String(话 ?? '').replace(/\s+/g, ' ').trim()]
  if (!字.length) return null
  return 字.length > 句上限 ? `${字.slice(0, 句上限).join('')}…` : 字.join('')
}

const 读带 = 文 => { try { const 值 = 文 ? JSON.parse(文) : {}; return 值 && typeof 值 === 'object' ? 值 : {} } catch { return {} } }
const 行成事件 = (行, 库) => 行 ? {
  序: Number(行.序), 时间: 行.时间, 谁: 行.谁, 种类: 行.种类, 节点: 行.节点 ?? null,
  一句话: 行.一句话 ?? null, 带: 读带(行.带), 根: 根Of库(库),
} : null

// ── 听众 ────────────────────────────────────────────────────────────────

const 听众们 = new Set()

/**
 * 听某几种事件：`种类们` 是一种、几种，或 '*'（全部）。`fn(事件, 库)` 在事件记下、事务提交以后调；它出错只喊一声，不影响内核。
 * 返回取消的函数。
 */
export function 听(种类们, fn) {
  const 要 = 种类们 === '*' ? null : new Set([种类们].flat().map(String))
  if (要) for (const 种 of 要) if (!事件种类们.includes(种)) throw new Error(`没有这种事件：${种}`)
  const 听众 = { 要, fn }
  听众们.add(听众)
  return () => { 听众们.delete(听众) }
}

function 发(事件, 库) {
  for (const { 要, fn } of [...听众们]) {
    if (要 && !要.has(事件.种类)) continue
    try {
      const 回 = fn(事件, 库)
      if (回 && typeof 回.catch === 'function') 回.catch(e => 喊(`听「${事件.种类}」的出错`, e))
    } catch (e) { 喊(`听「${事件.种类}」的出错`, e) }
  }
}
const 喊 = (说, e) => console.log(`Blueprint 内核: ⚠️ ${说}${e ? ` —— ${(e && e.message) || e}` : ''}`)

// ── 记、查 ───────────────────────────────────────────────────────────────

/**
 * 记一条事件：{ 谁, 种类, 节点?, 一句话?, 带? }。一句话截到 50 字。返回这一条（带序号）。
 * 结构事件由内核的节点操作记；开始、暂停由宿主记（用户点了开始／暂停）；提分工、确认分工、撤分工由方案的操作记（`方案.js`）；放收件、回收件、转收件由收件箱的操作记（`收件.js`）；切版本由节点的版本操作记（`节点.js`）。
 */
export function 记事件(库, { 谁, 种类, 节点 = null, 一句话 = null, 带 = null }) {
  if (!事件种类们.includes(种类)) throw new Error(`没有这种事件：${种类}`)
  const 带文 = 带 && Object.keys(带).length ? JSON.stringify(带) : null
  const 序 = Number(库.prepare('INSERT INTO "事件" ("时间", "谁", "种类", "节点", "一句话", "带") VALUES (?, ?, ?, ?, ?, ?)')
    .run(现在(), String(谁), 种类, 节点 === null || 节点 === undefined ? null : String(节点), 截句(一句话), 带文).lastInsertRowid)
  const 事件 = 事件Of(库, 序)
  提交后(库, () => 发(事件, 库))
  return 事件
}

export const 事件Of = (库, 序) => 行成事件(库.prepare('SELECT * FROM "事件" WHERE "序" = ?').get(Number(序)), 库)

/** 最新一条的序号；还没有 → 0。给了 `种类` 只看那几种。 */
export function 最新序(库, { 种类 = null } = {}) {
  const 们 = 种类 ? [种类].flat() : null
  const 句 = 们 ? `SELECT MAX("序") AS 序 FROM "事件" WHERE "种类" IN (${们.map(() => '?').join(', ')})` : 'SELECT MAX("序") AS 序 FROM "事件"'
  return Number(库.prepare(句).get(...(们 || [])).序 || 0)
}

/**
 * 查事件，按序从小到大：
 * - `从`：序号大于它的；`种类`：一种或几种；`节点`：谁 是它、或 节点 是它的；
 * - `有一句话`：只要带一句话的（流水）；`最近`：只取最后几条（还是从小到大排）。
 */
export function 事件们(库, { 从 = 0, 种类 = null, 节点 = null, 有一句话 = false, 最近 = null } = {}) {
  const 条件 = ['"序" > ?'], 值 = [Number(从) || 0]
  if (种类) { const 们 = [种类].flat(); 条件.push(`"种类" IN (${们.map(() => '?').join(', ')})`); 值.push(...们) }
  if (节点 !== null && 节点 !== undefined) { 条件.push('("谁" = ? OR "节点" = ?)'); 值.push(String(节点), String(节点)) }
  if (有一句话) 条件.push('"一句话" IS NOT NULL')
  const 句 = `SELECT * FROM "事件" WHERE ${条件.join(' AND ')}`
  const 行们 = 最近
    ? 库.prepare(`SELECT * FROM (${句} ORDER BY "序" DESC LIMIT ?) ORDER BY "序"`).all(...值, Number(最近))
    : 库.prepare(`${句} ORDER BY "序"`).all(...值)
  return 行们.map(行 => 行成事件(行, 库))
}
