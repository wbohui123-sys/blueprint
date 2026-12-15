/**
 * 节点（11-22 自由蓝图）：只有节点，全部平级。每个节点有名字、描述、类型，接在谁后面（上一层；null＝根，最上面一排）。
 * 连线只表示位置和关系，不表示谁管谁：谁都能开、改、挪、删任何一个。
 *
 * - 类型四个：普通、专家、codex、claude-code。专家节点记着它是哪位大师（专家）；plan 是系统自带的一张大师卡，建 plan 节点＝专家、大师 plan
 *   （11-22 晚用户：「plan 节点是专家节点的一种，是系统级自带的专家节点」）。
 * - 编号 N0、N1、N2……往上数（第一个是 N0，11-26），删了的不再用（事件里还指着它）。
 * - 挪：带着后面的一起走（后面的上一层不变，跟着它走就是了）；可以挪成根；不能挪到自己后面。
 * - 删：连后面的一起删。
 * - 开、改、挪、删各记一条结构事件；节点的"结构到"记它上次看到的是第几号结构事件（`结构变了吗`）。
 *
 * - 开它的（段五）：谁开的这个节点——用户（`你`），或提方案的那个节点（确认方案时记）。
 *   总 agent（11-23 晚，撤了 superagent）：最上面一排的第一个节点，不是一种类型；"隐藏"那一栏留着、不再用。
 * 会话、外部、缩略是别的部件记的账（宿主、外部 agent、影子），内核只替它们存着，改了不记事件。
 * 标记：无、黄、红三态，只管卡的颜色；不改状态、不进收件箱、不叫醒节点、模型看不到，也不记事件。
 * 版本（段三）：这个位置开过的每一个会话都是一版（`记会话` 顺手记）；切版本换指向并记一条事件，不算结构事件。
 */
import { Agent按类型, 外部Agent们 } from '../外部agent/目录.js'
import { existsSync, readFileSync } from 'node:fs'
import { 事务, 现在, 文, 你, 项目信息, 记项目信息, 根Of库 } from './库.js'
import { 记事件, 事件们, 最新序, 结构事件们 } from './事件.js'
import { 归入分支版本, 撤回分支版本, 删分支上下文 } from './分支上下文.js'
import { 分支默认名称 } from './分支命名.js'
import { 节点文件路径, 写节点文件 } from './分工表.js'

export const 类型们 = Object.freeze(['普通', '专家', ...外部Agent们.map(项 => 项.类型)])
/** 跑这个节点的程序：普通、专家是 DeepSeek（dsh 会话，记在"会话"），codex、claude-code 是外部 agent（记在"外部"）。 */
export const 跑它的 = 类型 => Object.hasOwn(Agent按类型, 类型) ? 类型 : 'dsh'
/** 给人、给模型看的叫法（11-23 用户：普通的叫 agent，专家叫 expert；plan 是系统自带、名字固定的 expert）。 */
export const 类型名 = Object.freeze({ 普通: 'agent', 专家: 'expert', ...Object.fromEntries(外部Agent们.map(项 => [项.类型, 项.名])) })
/** 一个节点的叫法：agent、它那一类的名字（plan、spark、Blender 建模……）、Codex、Claude Code（卡顶标签、分工表、开场都用这一套）。
    11-30 用户：「图上卡顶的 expert 也改」「我觉得就是节点名字，类型的名字」「该彻底」——不再写 expert · 大师名。 */
export const 节点叫法 = 节 => 节?.类型 === '专家' && 节.专家 ? 节.专家 : 类型名[节?.类型] ?? 节?.类型

const 读外部 = 值 => { try { const 外 = 值 ? JSON.parse(值) : null; return 外 && typeof 外 === 'object' ? 外 : null } catch { return null } }
const 行成节点 = 行 => 行 ? {
  编号: 行.编号, 类型: 行.类型, 名字: 行.名字, 描述: 行.描述 ?? '', 上一层: 行.上一层 ?? null, 序: Number(行.序) || 0,
  会话: 行.会话 ?? null, 专家: 行.专家 ?? null, 结构到: Number(行.结构到) || 0, 缩略: 行.缩略 ?? '', 开它的: 行.开它的 ?? 你, 隐藏: !!行.隐藏, 外部: 读外部(行.外部), 标记: !!行.标记, ...(Number(行.标记) === 2 ? { 标记色: 'red' } : {}), 时间: 行.时间,
} : null

const 先后 = 'ORDER BY "序", "rowid"'

export const 节点Of = (库, 编号) => 行成节点(库.prepare('SELECT * FROM "节点" WHERE "编号" = ?').get(String(编号 ?? '')))
/** 这个会话是哪个节点；不是节点 → null。 */
export function 会话的节点(库, 会话, { 含旧版 = false } = {}) {
  const 号 = String(会话 ?? '')
  const 当前 = 库.prepare('SELECT * FROM "节点" WHERE "会话" = ?').get(号)
  if (当前 || !含旧版) return 行成节点(当前)
  return 行成节点(库.prepare(`SELECT 节点.* FROM "节点" AS 节点 JOIN "版本" AS 版本 ON 版本."节点" = 节点."编号"
    WHERE 版本."会话" = ? AND 版本."程序" IS NULL`).get(号))
}
/** 图上的全部节点，照树排（根照先后，每个根后面跟着它的子树）；隐藏的不在。 */
export function 节点们(库) {
  const 们 = []
  const 放 = 节 => { 们.push(节); for (const 下 of 下一层们(库, 节.编号)) 放(下) }
  for (const 根 of 根们(库)) 放(根)
  return 们
}
/** 最上面一排（隐藏的不在）。 */
export const 根们 = 库 => 库.prepare(`SELECT * FROM "节点" WHERE "上一层" IS NULL AND "隐藏" = 0 ${先后}`).all().map(行成节点)
/** 直接接在它后面的。 */
export const 下一层们 = (库, 编号) => 库.prepare(`SELECT * FROM "节点" WHERE "上一层" = ? ${先后}`).all(String(编号)).map(行成节点)

export function 分支节点们(库) {
  // 旧分支按创建时的默认名识别；新分支用创建事件里的标记。
  const 分支们 = new Set()
  for (const { 节点, 带 } of 事件们(库, { 种类: '开节点' })) {
    const 名 = typeof 带.名字 === 'string' ? 带.名字 : ''
    const 旧名 = ['对话分支', 'Conversation branch', 'Branch conversation'].includes(名) || 名.endsWith(' · 分支')
    if (带.分支 === true || (带.上一层 && 旧名)) 分支们.add(节点)
  }
  return 分支们
}

export function 默认分支名(库, 母) {
  const 分支们 = 分支节点们(库)
  const 子们 = 下一层们(库, 母.编号).map(子 => ({ 名字: 子.名字, 分支: 分支们.has(子.编号) || 子.外部?.分支 === true }))
  return 分支默认名称(母, 子们)
}
/** 从它直接的上一层一层层往上到根（不含它自己）。 */
export function 上一层们(库, 编号) {
  const 们 = []
  for (let x = 节点Of(库, 编号)?.上一层; x && !们.includes(x); x = 节点Of(库, x)?.上一层) 们.push(x)
  return 们
}
/** 它和它后面所有的编号（它自己在第一个，后面照树的先后）。 */
export function 连下面(库, 编号) {
  const 们 = []
  const 走 = 号 => { 们.push(号); for (const 下 of 下一层们(库, 号)) 走(下.编号) }
  if (节点Of(库, 编号)) 走(String(编号))
  return 们
}

const 号名 = 节 => `${节.编号}「${节.名字}」`
const 要节点 = (库, 编号) => { const 节 = 节点Of(库, 编号); if (!节) throw new Error(`没有节点 ${编号}`); return 节 }
const 要类型 = 类型 => { if (!类型们.includes(类型)) throw new Error(`类型只有 ${类型们.join('、')}：没有「${类型}」`); return 类型 }
const 谁Of = 谁 => 文(谁 ?? '') || 你
/** 上一层：null、undefined、空字符串都是根；写了就得是图上的一个节点（隐藏的后面不接）。 */
const 认上一层 = (库, 上一层) => {
  const 号 = 文(上一层 === null || 上一层 === undefined ? '' : String(上一层))
  if (!号) return null
  if (要节点(库, 号).隐藏) throw new Error(`${号}不在图上，后面不接节点`)
  return 号
}
/** 开它的：不写是用户；写了就得是一个节点。 */
const 认开它的 = (库, 开它的) => {
  const 号 = 文(开它的 === null || 开它的 === undefined ? '' : String(开它的))
  if (!号 || 号 === 你) return 你
  要节点(库, 号)
  return 号
}
const 这一层 = (库, 上一层) => 上一层 === null ? 根们(库) : 下一层们(库, 上一层)

// 第一个节点是 N0，后面的从 N1 往上数（11-26 用户：「我希望系统第一个节点是 n0，不是 n1，后面的节点从 n1 开始」）。
// 一个号都没发过（编号到没记、库里也没节点）才是 0；发过就是用过的最大号加一，删掉过的号不再用。
const 下一个号 = 库 => {
  const 有的 = 库.prepare('SELECT "编号" FROM "节点"').all().map(行 => Number(String(行.编号).slice(1))).filter(Number.isInteger)
  const 到 = 项目信息(库, '编号到')
  if ((到 === null || 到 === '') && !有的.length) return 0
  return Math.max(到 === null || 到 === '' ? -1 : Number(到), ...有的, -1) + 1
}
/** 下一个节点会拿到的编号（只看不占；加节点面板显示用，11-23）。删掉过的号不再用，所以不是"现有最大号加一"。 */
export const 下一个编号 = 库 => `N${下一个号(库)}`
function 新编号(库) {
  const 号 = 下一个号(库)
  记项目信息(库, '编号到', 号)
  return `N${号}`
}
/**
 * 先占一个号（11-26 系统发号，用户：「我需要这个标号与节点高度固定」）：分工方案摆出来时就给每个新节点发号，
 * 确认时用这个号建（`开节点` 的 `编号`）。占了没用上（方案没要、面板上删了那一项）就空着，不再发给别人。
 */
export const 占编号 = 库 => 事务(库, () => 新编号(库))

/**
 * 开一个节点，排在那一层最后（记"开节点"事件），返回编号。
 * `上一层` 不写是根。专家节点要写 `专家`（大师名），名字不写就用它。`开它的` 不写是用户（段五）。`谁` 不写是用户。
 * `分支` 记下节点是否由对话分叉创建，改名后仍能辨认。
 */
export function 开节点(库, { 类型 = '普通', 名字, 描述 = '', 上一层 = null, 专家 = null, 开它的 = null, 谁 = null, 编号: 占的 = null, 分支 = false } = {}) {
  return 开一个(库, { 类型, 名字, 描述, 上一层, 专家, 开它的, 谁, 隐藏: false, 占的, 分支 })
}

/** 用先占好的号（`占编号` 发过的）：格式对、已经发过（不大于"编号到"）、图上没有、事件里没开过。 */
function 认占的(库, 号) {
  const 编号 = 文(String(号))
  const 数 = /^N(\d+)$/.exec(编号)?.[1]
  if (数 === undefined || Number(数) > Number(项目信息(库, '编号到') ?? -1)) throw new Error(`编号「${编号}」不是系统发过的号`)
  if (节点Of(库, 编号)) throw new Error(`编号 ${编号} 已经有节点了`)
  if (库.prepare(`SELECT 1 FROM "事件" WHERE "种类" = '开节点' AND "节点" = ? LIMIT 1`).get(编号)) throw new Error(`编号 ${编号} 用过了，不再用`)
  return 编号
}

function 开一个(库, { 类型, 名字, 描述, 上一层, 专家, 开它的, 谁, 隐藏, 占的 = null, 分支 }) {
  return 事务(库, () => {
    要类型(类型)
    const 上 = 隐藏 ? null : 认上一层(库, 上一层)
    const 开 = 认开它的(库, 开它的)
    const 大师 = 类型 === '普通' ? '' : 文(专家 ?? '')
    if (类型 === '专家' && !大师) throw new Error('专家节点要写是哪位大师（专家）')
    const 名 = 文(名字 ?? '') || 大师
    if (!名) throw new Error('要写名字')
    const 序 = 隐藏 ? 0 : Math.max(-1, ...这一层(库, 上).map(节 => 节.序)) + 1
    const 编号 = 占的 ? 认占的(库, 占的) : 新编号(库)
    库.prepare('INSERT INTO "节点" ("编号", "类型", "名字", "描述", "上一层", "序", "专家", "开它的", "隐藏", "时间") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(编号, 类型, 名, 文(描述 ?? '') || null, 上, 序, 大师 || null, 开, 隐藏 ? 1 : 0, 现在())
    记事件(库, { 谁: 谁Of(谁), 种类: '开节点', 节点: 编号, 带: { 类型, 名字: 名, 上一层: 上,
      ...(开 !== 你 ? { 开它的: 开 } : {}), ...(隐藏 ? { 隐藏: true } : {}), ...(上 && 分支 === true ? { 分支: true } : {}) } })
    return 编号
  })
}

// ── 总 agent（段五的收件箱总管；11-23 晚撤了 superagent）：最上面一排的第一个节点 ─────

/** 用户：「superagent 就是，我想干什么只和他说，他来分工，分工之后就不用管了」「口子认，第一次确认，不上图」；
 *  11-23 晚：「就是不让用户有多一个superagent节点 是什么的认知成本。这个应该是总节点执行之后自带的工具」
 *  「把superagent 撤掉，然后给总 agent一个附加工具就好了，以及角色说明」。
 *  所以没有特殊类型：最上面一排排第一的那个就是总 agent（挪了先后，换的就是它）。收件箱跟着它；函数名照旧叫总管。 */
/** 这张蓝图的总 agent（最上面一排第一个）；图上还没有节点 → null。 */
/** 一个节点新开会话时默认的思考程度（11-24 用户：「spark 和 plan 默认思考是 low，worker 默认是 high」）：spark、plan 两张自带卡 low，别的都 high。 */
export const 默认思考 = 节 => 节?.类型 === '专家' && (节.专家 === 'spark' || 节.专家 === 'plan') ? 'low' : 'high'
/** team 节点（11-25 用户：「team：AI 自己带团队做」「把 team 变成一种新的专家节点」）：专家卡是自带的 team。它的会话打开 dsh 自带的智能体团队（宿主 `会话.拿` 的 `团队`）。 */
export const 带队吗 = 节 => 节?.类型 === '专家' && 节.专家 === 'team'
/**
 * 节点自己的模型（12-04 用户：新建节点时 dsh 那张能方便地换 DeepSeek、GLM、MiniMax、Kimi）：只对 dsh 节点（普通、专家）有用，
 * 存在项目信息键 `节点模型:<编号>`，一段 JSON `{ provider, model, reasoningEffort? }`；没设＝跟项目的模型。宿主新开它的会话时用它，盖过项目模型。
 * 会话开起来以后在对话里换模型照旧是 dsh 自己那一套，不回写这里。
 */
const 节点模型键 = 编号 => `节点模型:${编号}`
const 模型字 = 值 => typeof 值 === 'string' && 值.trim() && 值.length <= 200 && !/[\x00-\x1f]/.test(值) ? 值.trim() : ''
export function 节点模型(库, 编号) {
  try {
    const 值 = JSON.parse(项目信息(库, 节点模型键(编号)) || 'null')
    const provider = 模型字(值?.provider), model = 模型字(值?.model), effort = 模型字(值?.reasoningEffort)
    return provider && model ? { provider, model, ...(effort ? { reasoningEffort: effort } : {}) } : null
  } catch { return null }
}
/** 设节点自己的模型；给 null（或缺 provider、model）＝回到跟项目。回存下的那份或 null。 */
export function 设节点模型(库, 编号, 模型) {
  const provider = 模型字(模型?.provider), model = 模型字(模型?.model), effort = 模型字(模型?.reasoningEffort)
  const 存 = provider && model ? { provider, model, ...(effort ? { reasoningEffort: effort } : {}) } : null
  记项目信息(库, 节点模型键(编号), JSON.stringify(存))
  return 存
}
export const 总管Of = 库 => 行成节点(库.prepare(`SELECT * FROM "节点" WHERE "上一层" IS NULL AND "隐藏" = 0 ${先后} LIMIT 1`).get())
/** 这个节点归不归总 agent：顺着"开它的"往上找，找到总 agent 就是（它自己不算）。 */
export function 归总管吗(库, 编号) {
  const 总 = 总管Of(库)
  if (!总 || String(编号) === 总.编号) return false
  const 走过 = new Set()
  for (let x = 节点Of(库, 编号)?.开它的; x && x !== 你 && !走过.has(x); x = 节点Of(库, x)?.开它的) {
    if (x === 总.编号) return true
    走过.add(x)
  }
  return false
}

/**
 * 改节点：给什么改什么（名字、描述、类型、专家；写空字符串是清掉，名字不能清）。有变才记"改节点"事件，带改了哪几栏。
 * 改成专家要有大师；改成别的类型，专家那一栏清掉。回改了的栏（没变 → []）。
 */
export function 改节点(库, 编号, { 名字, 描述, 类型, 专家, 谁 = null } = {}) {
  return 事务(库, () => {
    const 节 = 要节点(库, 编号)
    const 新 = { 名字: 节.名字, 描述: 节.描述 || null, 类型: 节.类型, 专家: 节.专家 }
    if (名字 !== undefined) { 新.名字 = 文(名字 ?? ''); if (!新.名字) throw new Error('名字不能空') }
    if (描述 !== undefined) 新.描述 = 文(描述 ?? '') || null
    if (类型 !== undefined) 新.类型 = 要类型(类型)
    if (专家 !== undefined) 新.专家 = 文(专家 ?? '') || null
    if (新.类型 === '专家' && !新.专家) throw new Error('专家节点要写是哪位大师（专家）')
    if (新.类型 === '普通' || (新.类型 !== 节.类型 && 跑它的(新.类型) !== 'dsh' && 专家 === undefined)) 新.专家 = null
    const 改了 = Object.keys(新).filter(栏 => (新[栏] ?? null) !== ((栏 === '描述' ? 节.描述 || null : 节[栏]) ?? null))
    if (!改了.length) return []
    库.prepare(`UPDATE "节点" SET ${改了.map(栏 => `"${栏}" = ?`).join(', ')} WHERE "编号" = ?`).run(...改了.map(栏 => 新[栏]), 节.编号)
    // 换了跑它的程序（DeepSeek ↔ Codex ↔ Claude Code）：原来那个程序的会话接不到新程序上，清掉，下次开工是一个干净的开头
    // （11-26 真跑：plan 把开过会话的普通／专家节点改成 Codex，节点还挂着 DeepSeek 的会话，图上一确认就显示"交了"）。
    // 旧会话留在版本表里，换回原来的程序还看得到。
    const 换程序 = 跑它的(节.类型) !== 跑它的(新.类型) && (节.会话 || 节.外部)
    if (换程序) 库.prepare('UPDATE "节点" SET "会话" = NULL, "外部" = NULL, "结构到" = 0 WHERE "编号" = ?').run(节.编号)
    记事件(库, { 谁: 谁Of(谁), 种类: '改节点', 节点: 节.编号, 带: { 改了, ...(换程序 ? { 旧会话: 节.会话 ?? null, 旧外部会话: 节.外部?.线程 ?? 节.外部?.会话 ?? null, ...(节.外部 ? { 旧外部: 节.外部 } : {}) } : {}) } })
    return 改了
  })
}

/**
 * 挪节点：接到 `上一层` 后面（null 是成根），排在那一层第 `序` 个（从 0 起；不写排最后）。后面的节点跟着走。
 * 不能挪到它自己或它后面的节点后面。同一层里换先后也走这里。挪了记"挪节点"事件、回 true；没变 → false。
 */
export function 挪节点(库, 编号, { 上一层 = null, 序 = null, 谁 = null } = {}) {
  return 事务(库, () => {
    const 节 = 要节点(库, 编号)
    if (节.隐藏) throw new Error(`${号名(节)}不在图上，挪不了`)
    const 上 = 认上一层(库, 上一层)
    if (上 !== null && 连下面(库, 节.编号).includes(上)) throw new Error(`${号名(节)}不能挪到它自己或它后面的节点后面`)
    const 别的 = 这一层(库, 上).filter(x => x.编号 !== 节.编号).map(x => x.编号)
    const 位 = 序 === null || 序 === undefined || 序 === '' ? 别的.length : Math.max(0, Math.min(别的.length, Math.trunc(Number(序)) || 0))
    const 原来 = 这一层(库, 节.上一层).map(x => x.编号)
    别的.splice(位, 0, 节.编号)
    if (上 === 节.上一层 && 别的.join('\u0000') === 原来.join('\u0000')) return false
    库.prepare('UPDATE "节点" SET "上一层" = ? WHERE "编号" = ?').run(上, 节.编号)
    别的.forEach((号, i) => 库.prepare('UPDATE "节点" SET "序" = ? WHERE "编号" = ?').run(i, 号))
    记事件(库, { 谁: 谁Of(谁), 种类: '挪节点', 节点: 节.编号, 带: { 从: 节.上一层, 到: 上, 序: 位 } })
    return true
  })
}

/**
 * 删节点：连后面的一起删，各记一条"删节点"事件（带它删掉前的类型、名字、上一层；后面跟着删的带 `跟着`）。
 * 版本表、收件表里它们的几行一起删。回删掉的编号（从最底下往上）。
 */
export function 删节点(库, 编号, { 谁 = null, 回收 = true } = {}) {
  return 事务(库, () => {
    const 节 = 要节点(库, 编号)
    const 删的 = 连下面(库, 节.编号).reverse()
    const 批次 = 最新序(库) + 1, 时间 = 现在()
    for (const 号 of 删的) {
      const 那 = 节点Of(库, 号)
      if (回收 && !那.隐藏) {
        const 节点 = 库.prepare('SELECT * FROM "节点" WHERE "编号" = ?').get(号)
        const 版本 = 库.prepare('SELECT * FROM "版本" WHERE "节点" = ?').all(号)
        const 收件 = 库.prepare('SELECT * FROM "收件" WHERE "节点" = ?').all(号)
        const 分支 = 项目信息(库, `分支上下文:${号}`)
        const 根 = 根Of库(库), 路径 = 根 && 节点文件路径(根, 号)
        const 文档 = 路径 && existsSync(路径) ? readFileSync(路径, 'utf8') : null
        库.prepare('INSERT INTO "节点回收" VALUES (?, ?, ?, ?)').run(号, 批次, 时间, JSON.stringify({ 节点, 版本, 收件, 分支, 文档 }))
      }
      库.prepare('DELETE FROM "节点" WHERE "编号" = ?').run(号)
      库.prepare('DELETE FROM "版本" WHERE "节点" = ?').run(号)
      库.prepare('DELETE FROM "收件" WHERE "节点" = ?').run(号)
      删分支上下文(库, 号)
      记事件(库, { 谁: 谁Of(谁), 种类: '删节点', 节点: 号, 带: { 类型: 那.类型, 名字: 那.名字, 上一层: 那.上一层,
        ...(!回收 || 那.隐藏 ? { 回收: false } : {}), ...(号 === 节.编号 ? {} : { 跟着: 节.编号 }) } })
    }
    return 删的
  })
}

const 读回收行 = 行 => ({ ...行, ...JSON.parse(行.内容) })
function 旧删除记录(库) {
  const 已看 = new Set()
  return 事件们(库, { 种类: ['删节点', '恢复节点', '永久删除节点'] }).reverse().filter(事件 => {
    if (已看.has(事件.节点)) return false
    已看.add(事件.节点)
    return 事件.种类 === '删节点' && 事件.带.回收 !== false && /^N\d+$/.test(事件.节点)
  })
}

/** 历史硬删除只保留事件里的基本资料。 */
export function 回收节点们(库) {
  const 条目 = 库.prepare('SELECT * FROM "节点回收" ORDER BY "批次" DESC').all().map(读回收行)
  const 有副本 = new Set(条目.map(行 => 行.编号))
  return [
    ...条目.map(({ 节点, 时间 }) => ({ 编号: 节点.编号, 名字: 节点.名字, 类型: 节点.类型, 时间 })),
    ...旧删除记录(库).filter(事件 => !有副本.has(事件.节点) && !节点Of(库, 事件.节点))
      .map(({ 节点, 带, 时间 }) => ({ 编号: 节点, 名字: 带.名字 || 节点, 类型: 带.类型, 时间, 旧记录: true })),
  ].sort((a, b) => String(b.时间).localeCompare(String(a.时间)))
}

/** 删除回收副本，保留事件上的编号，避免旧删除记录再次出现在列表里。 */
export function 永久删除节点(库, 编号) {
  return 事务(库, () => {
    const 号 = String(编号)
    if (!/^N\d+$/.test(号) || 节点Of(库, 号)) throw new Error(`回收站里没有节点 ${号}`)
    const 删了 = 库.prepare('DELETE FROM "节点回收" WHERE "编号" = ?').run(号).changes
    if (!删了 && !旧删除记录(库).some(事件 => 事件.节点 === 号)) throw new Error(`回收站里没有节点 ${号}`)
    库.prepare('DELETE FROM "项目信息" WHERE "键" = ?').run(节点模型键(号))
    记事件(库, { 谁: 你, 种类: '永久删除节点', 节点: 号 })
    return [号]
  })
}

function 写回行(库, 表, 栏名, 行们) {
  if (!行们.length) return
  const 栏 = 栏名.split(' ')
  const 写 = 库.prepare(`INSERT INTO "${表}" (${栏.map(名 => '"' + 名 + '"').join(', ')}) VALUES (${栏.map(() => '?').join(', ')})`)
  for (const 行 of 行们) 写.run(...栏.map(名 => 行[名] ?? null))
}

export function 恢复节点(库, 编号) {
  return 事务(库, () => {
    const 号 = String(编号)
    if (!/^N\d+$/.test(号) || 节点Of(库, 号)) throw new Error(`不能恢复节点 ${号}`)
    const 原 = 库.prepare('SELECT * FROM "节点回收" WHERE "编号" = ?').get(号)
    let 们
    if (原) {
      const 同批 = 库.prepare('SELECT * FROM "节点回收" WHERE "批次" = ?').all(原.批次).map(读回收行)
      们 = []
      const 放 = 行 => {
        们.push(行)
        for (const 下 of 同批.filter(别 => 别.节点.上一层 === 行.编号)) 放(下)
      }
      放(读回收行(原))
    } else {
      const 旧 = 旧删除记录(库).find(事件 => 事件.节点 === 号)
      if (!旧) throw new Error(`回收站里没有节点 ${号}`)
      const 类型 = 类型们.includes(旧.带.类型) && 旧.带.类型 !== '专家' ? 旧.带.类型 : '普通'
      们 = [{ 编号: 号, 节点: { 编号: 号, 名字: 旧.带.名字 || 号, 类型, 上一层: 旧.带.上一层,
        序: 0, 结构到: 0, 开它的: 你, 隐藏: 0, 标记: 0, 时间: 旧.时间 }, 版本: [], 收件: [] }]
    }
    const 根 = 根Of库(库)
    for (const { 节点, 版本, 收件, 分支, 文档 } of 们) {
      const 上 = 节点Of(库, 节点.上一层)
      写回行(库, '节点', '编号 类型 名字 描述 上一层 序 会话 专家 结构到 缩略 开它的 隐藏 外部 标记 时间',
        [{ ...节点, 上一层: 上 && !上.隐藏 ? 上.编号 : null }])
      写回行(库, '版本', '节点 第几版 会话 时间 程序', 版本)
      写回行(库, '收件', '号 节点 类 给 内容 状态 回的话 时间 回时', 收件)
      if (分支) 记项目信息(库, `分支上下文:${节点.编号}`, 分支)
      if (根 && 文档 != null && !existsSync(节点文件路径(根, 节点.编号))) 写节点文件(根, 节点.编号, 文档, { 原样: true })
      库.prepare('DELETE FROM "节点回收" WHERE "编号" = ?').run(节点.编号)
      记事件(库, { 谁: 你, 种类: '恢复节点', 节点: 节点.编号 })
    }
    return 们.map(行 => 行.编号)
  })
}

// ── 结构变了吗 ─────────────────────────────────────────────────────────

/** 这个节点上次看到结构以后，图上的结构变过没有（开、改、挪、删）。 */
export const 结构变了吗 = (库, 编号) => { const 节 = 节点Of(库, 编号); return !!节 && 最新序(库, { 种类: 结构事件们 }) > 节.结构到 }
/** 记下它看到了现在的结构（开场、插了新的分工表以后）。 */
export function 记看到结构(库, 编号) {
  库.prepare('UPDATE "节点" SET "结构到" = ? WHERE "编号" = ?').run(最新序(库, { 种类: 结构事件们 }), String(编号))
}

// ── 版本（段三）：这个位置开过的每一个会话都是一版，节点的"会话"指向图上现在显示的那一版 ─────────────

/** 宿主：这个节点的会话号；null 清掉。会话号在这个位置的版本里还没有，顺手记成新的一版。不记事件。 */
export function 记会话(库, 编号, 会话) {
  const 号 = 会话 === null || 会话 === undefined ? null : String(会话)
  事务(库, () => {
    if (号 === null) 撤回分支版本(库, 编号, 节点Of(库, 编号)?.会话)
    库.prepare('UPDATE "节点" SET "会话" = ? WHERE "编号" = ?').run(号, String(编号))
    if (!号 || !节点Of(库, 编号)) return
    记一版(库, 编号, 号)
  })
}

/**
 * 外部节点（Codex、Claude Code）的会话号：记在"外部"里（Codex 是 线程、Claude Code 是 会话）。不是外部节点、还没开 → null。
 */
export const 外部会话号 = 节 => 跑它的(节?.类型) === 'dsh' ? null : (节?.外部?.线程 || 节?.外部?.会话 || null)
const 外部会话键 = 类型 => 类型 === 'codex' ? '线程' : '会话'
/** 一个节点现在用的是哪条会话：DeepSeek 节点是"会话"，外部节点是"外部"里的那个号。 */
export const 现在的会话 = 节 => 跑它的(节?.类型) === 'dsh' ? 节?.会话 ?? null : 外部会话号(节)

/** 记成新的一版（这个会话在这个位置还没记过才记）。版本表的"程序"：DeepSeek 是空，外部节点写 codex／claude-code（换过类型的旧版本接不上，不混在一起列）。 */
function 记一版(库, 编号, 号, 程序 = null) {
  if (!号 || 库.prepare('SELECT 1 FROM "版本" WHERE "节点" = ? AND "会话" = ?').get(String(编号), String(号))) return
  const 第几版 = Number(库.prepare('SELECT MAX("第几版") AS n FROM "版本" WHERE "节点" = ?').get(String(编号)).n || 0) + 1
  库.prepare('INSERT INTO "版本" ("节点", "第几版", "会话", "时间", "程序") VALUES (?, ?, ?, ?, ?)').run(String(编号), 第几版, String(号), 现在(), 程序)
  归入分支版本(库, 编号, 号)
}

/** 这个位置的全部版本，第几版从小到大：[{ 第几版, 会话, 时间, 当前 }]。只列和现在这种程序一样的（DeepSeek 的列 DeepSeek 的，Codex 的列 Codex 的）。 */
export function 版本们(库, 编号) {
  const 节 = 节点Of(库, 编号)
  const 程 = 节 && 跑它的(节.类型) !== 'dsh' ? 节.类型 : null
  const 现 = 现在的会话(节)
  // 11-28 以前就开着的外部节点：现在这条会话还没记成版本，补成一版（不然卡上没有版本钮）。
  if (程 && 现) 记一版(库, 节.编号, 现, 程)
  // 第几版按这种程序自己数（换过类型的，Codex 的第一条也是 v1）；表里存的号是整个位置一起数的。
  return 同程序的版(库, 编号, 程).map((行, i) => ({ 第几版: i + 1, 会话: 行.会话, 时间: 行.时间, 当前: !!现 && 行.会话 === 现 }))
}
const 同程序的版 = (库, 编号, 程) => 库.prepare(`SELECT * FROM "版本" WHERE "节点" = ? AND ${程 ? '"程序" = ?' : '"程序" IS NULL'} ORDER BY "第几版"`).all(...(程 ? [String(编号), 程] : [String(编号)]))

/** 切版本：节点的"会话"指向那一版的会话，记"切版本"（`带: { 第几版, 会话 }`）。已经是那一版 → 不记，回 false。 */
export function 切版本(库, 编号, 第几版, { 谁 = null } = {}) {
  return 事务(库, () => {
    const 节 = 要节点(库, 编号)
    const 外 = 跑它的(节.类型) !== 'dsh'
    const 行 = 同程序的版(库, 节.编号, 外 ? 节.类型 : null)[Number(第几版) - 1]
    if (!行) throw new Error(`${号名(节)}没有第 ${第几版} 版`)
    const 旧 = 现在的会话(节)
    if (行.会话 === 旧) return false
    if (外) 库.prepare('UPDATE "节点" SET "外部" = ? WHERE "编号" = ?').run(JSON.stringify({ ...(节.外部?.模型 ? { 模型: 节.外部.模型 } : {}), [外部会话键(节.类型)]: 行.会话, state: 'done' }), 节.编号)
    else 库.prepare('UPDATE "节点" SET "会话" = ? WHERE "编号" = ?').run(行.会话, 节.编号)
    记事件(库, { 谁: 谁Of(谁), 种类: '切版本', 节点: 节.编号, 带: { 第几版: Number(行.第几版), 会话: 行.会话, 旧会话: 旧 } })
    return true
  })
}

// ── 别的部件记在节点上的账（不记事件） ─────────────────────────────────────────

/**
 * 标记：传「循环」按无→黄→红→无切换；原有 true／false 调用仍表示黄／无。库里存 0／1／2，旧黄标无需迁移。
 * 只改这一栏：不记事件（分工表不重写、节点不被叫醒），别的动作（开始、暂停、改节点、切版本）都不碰它。回现在亮不亮；没有这个节点就报错。
 */
export function 标记(库, 编号, 开) {
  const 节 = 要节点(库, 编号)
  if (开 === '循环') 库.prepare('UPDATE "节点" SET "标记" = ("标记" + 1) % 3 WHERE "编号" = ?').run(节.编号)
  else 库.prepare('UPDATE "节点" SET "标记" = ? WHERE "编号" = ?').run(开 ? 1 : 0, 节.编号)
  return 节点Of(库, 节.编号).标记
}

/** 外部 agent：改它做到哪了的那一段（`改(旧, 节)` 回新的一份）。回新的那一份；没有这个节点 → null。 */
export function 改外部(库, 编号, 改) {
  return 事务(库, () => {
    const 节 = 节点Of(库, 编号)
    if (!节) return null
    const 新 = 改(节.外部 || {}, 节)
    库.prepare('UPDATE "节点" SET "外部" = ? WHERE "编号" = ?').run(新 ? JSON.stringify(新) : null, String(编号))
    // 外部程序报来了新的会话号（Codex 的 线程、Claude Code 的 会话）：记成这个位置的一版（11-28，和 DeepSeek 节点的 记会话 一样）。
    if (跑它的(节.类型) !== 'dsh') 记一版(库, 节.编号, 新?.[外部会话键(节.类型)], 节.类型)
    return 新 ? JSON.parse(JSON.stringify(新)) : null
  })
}
