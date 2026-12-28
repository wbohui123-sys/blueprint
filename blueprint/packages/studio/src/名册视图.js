/**
 * 名册的只读界面投影（2026-11-09 重写）：界面原样，数据从新系统的 `信息.db` 来（`新名册.js` 折成一行一个节点）。
 * 这里把那一行再折成图纸认的「旧行」，画树的 `seatTree()` 不用动。导出的名字和旧版一一对应。
 *
 * 11-22 自由蓝图：只有节点、全部平级，没有 0 号。图纸的树不走这里了（`新名册.js` 的 `树Of`，工单 2.5）；
 * 这里只剩对话页、身份这几样还在读的旧形状。
 */
import { dirname, join } from 'node:path'
import * as 新 from './新名册.js'
import { 开信息库 } from '../../defaults/src/index.js'
import { 用户停下的 } from './借来的/杂项.js'
import { 创建名册读缓存 } from './名册读缓存.js'
import { 会话观察, 会话目录 } from './实时输出.js'
import { 译 } from './界面语言.js'

export const 文档夹名 = 新.文档夹名
/** 旧的 0 号：新结构里没有，留一个永远对不上的值。 */
export const Blueprint号 = '0'
export const 父号 = (号, 名册) => (名册?.rows || []).find(r => r.id === String(号))?.parent ?? null
/** 旧弧的「同层还没做完」那一句 —— 新系统里不会出现，留一个永远对不上的值。 */
export const 同层还没做完 = Symbol('同层还没做完')

const 根Of柜 = (柜) => dirname(String(柜))
const 读界面名册 = 创建名册读缓存()
const 一行 = (s, n) => {
  const a = [...String(s || '').split('\n')[0].trim()]
  return a.length > n ? `${a.slice(0, n).join('')}…` : a.join('')
}

/** 会话 → 它所在项目的 `系统文档/`（会话自己的 cwd 就是项目文件夹）。 */
export function 文档夹(ctx, id) {
  const cwd = ctx.sessions.get(String(id))?.header?.cwd
  if (!cwd) throw new Error(`会话 ${id} 没有工作目录 —— 认不出是哪个项目`)
  return join(String(cwd), 新.文档夹名)
}

export function 显示类型(_m, _id) { return 'print' }
/** 座位早撤了，一律空表。 */
export async function 座位们Of(_柜) { return [] }

/** 新名册的一行 → 图纸原来认的那一行。 */
function 旧行(r, m) {
  const parent = r.parent
  /* 接在谁后面：连线只表示位置，不表示谁管谁；根写空。 */
  const 爹 = parent ? (m?.rows.find(x => x.id === parent)?.name || parent) : ''
  const 目标全 = String(r.goal || '')
  return {
    id: r.id,
    name: 一行(r.name, 24),
    类型: r.role,
    /* 类型：普通、plan、专家、codex、claude-code。 */
    种类: r.kind, 类型名: r.类型 || '', 岗位: '',
    /* 你在图上加的、上一级还没定章程的那一块（11-18）：卡上写"等上一级定它做什么"。 */
    灰: r.gray === true,
    /* 它下面一层（编号）：图纸照这个画树上的线。 */
    派给: [...(r.gave || [])],
    关联: null,
    /* 内核算的六个状态之一、等节点时在等谁、它指着的那一页；Worker 的结果发回哪块 Owner。待判 11-18 撤了（换成收件箱里的"看"）。 */
    节点状态: r.state || '', 等谁: [...(r.waitFor || [])], 页: r.page || '', 为: r.for || '', 待判: [...(r.待判 || [])],
    /* 交给 Codex／Claude Code 做的 Worker（11-18，1.1.8 搬回）：顶栏标短名，砖照「外部」那一份画（index.js 的 外部态、外部两行）。 */
    执行者: r.external?.短名 || '',
    执行者全名: r.external?.执行者 || '',
    外部: r.external || null,
    问题: r.status === '完成' ? r.external?.问题 || '' : '',
    阶段: '',
    草稿: false,
    会话: r.session || '',
    工作内容: 一行(r.task, 40),
    /* 卡上第二行（11-17）：它最近一次带的那一句（流水里它做的最后一行）。 */
    最近说: 一行(r.say, 50),
    验收标准: 爹 ? 译('交给 {who}', { who: 爹 }) : '',
    理解: r.task || '',
    预期: '',
    目标: 一行(目标全.replace(/^[\s#>*\-+＋•]+/, '').replace(/\*\*|`/g, ''), 60),
    目标全,
    状态: r.status,
    p: '',
    等依赖: [],
    交付结论: r.status !== '完成' ? '' : r.external?.结论 ? 译('已交回·{result}', { result: r.external.结论 === 'achieved' ? 译('达成') : 译('未达成') }) : 译('已交回'),
    交回: (r.status === '完成' && r.external?.交回) || r.handoff || '',
    偏差: '',
    parent,
    前置: [],
    等前置: [],
    start: 'ready',
    等开工孩子: [],
    等条件: [],
    等待原因: '',
    等纸条: [],
    等孩子: r.status === '开工' ? [...(r.waiting || [])] : [],
    result: '',
    交给: 爹,
    文档: '',
    /* 驾驶舱（11-13）：卡上的插件小标志、专家。"点开始"11-18 撤了。 */
    插件们: r.插件们 || [], 专家们: r.专家们 || [], 序: r.order || 0,
  }
}

/**
 * 会话归哪个项目（11-22）：工作目录是 Blueprint 项目文件夹的会话，带上 `项目`（那个文件夹）和 `项目名称`；节点的会话再带上 `节点`（编号）。
 * 节点都是干净的会话、互不分叉，不再按名册补 parentSession，也没有 projectRootSession（没有 0 号了）。不改账本。
 */
export async function 项目会话(rows) {
  const { resolve } = await import('node:path')
  const { 读项目名称, 项目显示名 } = await import('./借来的/项目名称.js')
  const groups = new Map()
  for (const row of rows) if (row.cwd) {
    const root = resolve(String(row.cwd))
    if (!groups.has(root)) groups.set(root, [])
    groups.get(root).push(row)
  }
  const projections = new Map(), errors = new Map()
  await Promise.all([...groups].map(async ([root, sessions]) => {
    let m
    try { m = await 读界面名册(root) }
    catch (e) { errors.set(root, String(e.message || e)); return }
    if (!m) return
    let naming
    try { naming = await 读项目名称(root) } catch (error) { errors.set(root, String(error.message || error)) }
    const 名字 = 项目显示名(naming, '')
    const 节点号 = new Map(m.rows.filter(r => r.session).map(r => [r.session, r.id]))
    for (const s of sessions) projections.set(s.id, { 项目: root, ...(名字 ? { 项目名称: 名字 } : {}),
      ...(节点号.has(s.id) ? { 节点: 节点号.get(s.id) } : {}) })
  }))
  return rows.map(r => {
    const projection = projections.get(r.id)
    const row = projection ? { ...r, ...projection } : r
    const error = r.cwd && errors.get(resolve(String(r.cwd)))
    return error ? { ...row, 名册错误: error } : row
  })
}

/** 旧工作文档里的「图景」段；新系统没有工作文档，留着给调用方用。 */
export function 图景Of(全文) {
  const 行们 = String(全文 || '').split('\n')
  const i = 行们.findIndex((l) => /^\s*#{1,6}\s*(\*\*)?图景/.test(l))
  if (i < 0) return ''
  const 尾 = 行们.findIndex((l, j) => j > i && /^\s*#{1,6}\s/.test(l))
  return 行们.slice(i + 1, 尾 < 0 ? undefined : 尾).join('\n').trim()
}

async function 行们Of(柜) {
  const m = await 读界面名册(根Of柜(柜))
  return m ? m.rows.map(r => 旧行(r, m)) : []
}

/** 旧名册：一格一行。 */
export const 名册 = 行们Of
export const 现行们 = 行们Of
export const 取现行 = (x) => x
export async function 扫() { return [] }
/** 某一格的「分工手册」→ 名册文件（点开看的是 信息.db）。 */
export async function 现行(柜, 号, 种类) {
  return 种类 === '分工手册' || 种类 === '登记' ? { 文件: 新.名册文件名 } : null
}
export const 是身份 = () => false
export const 拆信封行 = () => null
export const 全名 = (种类, 名称) => `${种类}·${名称}`
export const 默认座位 = () => ''

/** 旧版节点用 wait 等用户下一句话时写的那一项；新系统问用户走 dsh 的提问卡（dsh 自己标「等你回答」）。 */
export const 等用户输入 = '用户输入'

/** 谁在等谁：它派出去、还没交回的。它此刻是不是停着，调用方拿 dsh 的事实再筛。 */
export async function 等着的(柜) {
  const m = await 读界面名册(根Of柜(柜))
  const 出 = new Map()
  for (const r of m?.rows || []) if (r.status === '开工' && r.waiting?.length) 出.set(r.id, [...r.waiting])
  return 出
}
export const 关停了的 = () => new Map()
export const 交齐的 = (行们) => new Set((行们 || []).filter((r) => r.状态 === '完成').map((r) => String(r.id)))
export function 欠着的(_座, 号, 行们) {
  const r = (行们 || []).find((x) => String(x.id) === String(号))
  return r && r.状态 !== '完成' ? [{ 类: '交付', 说: '还没交付' }] : []
}
export const 待返工 = () => false
export const 被接出 = () => false
export const 接续 = () => null
export const 用户叫停的 = 用户停下的

/* 模型：新系统里每个节点照叫醒它的那个节点的模型开（宿主），项目没有单独的模型表。
   一个会话用哪个模型，dsh 自己记着（modelSelection：下一轮要用的，没另选过就是上一轮用的）；还没跑过一轮的照 dsh 默认模型。
   这和 dsh 自带模型下拉是同一个答案。
   只读不捞：冷会话读的是存档，不把它变成活 Agent。会话读不出来 → null，界面照实说读取中；
   从不抛错——画树那一路也调它，读模型出事不许连累整张图纸。 */
export async function 会话的模型(ctx, id, { 读全局 = true } = {}) {
  if (!id) return null
  let 选
  try {
    选 = await 会话观察(ctx.get('sessionQuery'), String(id),
      source => source.projections?.values?.modelSelection?.next ?? null, { projectionMode: 'all' })
    if (读全局) 选 ||= (ctx.get?.('agentDefaultModel') ?? ctx.agentDefaultModel)?.currentSelection?.()
  } catch { return null }
  return 选?.provider && 选?.model
    ? { provider: 选.provider, model: 选.model, ...(选.reasoningEffort ? { reasoningEffort: String(选.reasoningEffort) } : {}) }
    : null
}
/** 会话所在的项目文件夹；认不出 → ''。 */
async function 根Of会话(ctx, id) {
  try { return 根Of柜(文档夹(ctx, id)) } catch {}
  try { const cwd = await 会话目录(ctx.get('sessionQuery'), String(id)); return cwd ? String(cwd) : '' } catch { return '' }
}
/** 项目的模型（段二 2.8）：会话所在项目设过默认模型就是它，没设照这个会话自己的。从不抛错。 */
export async function 全局模型(ctx, id, 已认项目) {
  try {
    const 根 = 已认项目 || (id ? await 根Of会话(ctx, id) : '')
    const 库 = 根 && 开信息库(根)
    const 模型 = 库 && 新.项目模型(库)
    if (模型) return 模型
    if (!id && 已认项目) return (ctx.get?.('agentDefaultModel') ?? ctx.agentDefaultModel)?.currentSelection?.() ?? null
  } catch { /* 读不出就照会话的 */ }
  return 会话的模型(ctx, id)
}
/** 改项目的模型（旧的 RPC `模型.改`、Agent 选择页的 DSH 卡还走这里）：存成会话所在项目的默认模型，和 platform 的 `设模型` 同一份。 */
export async function 改模型(ctx, id, 模型, 已认项目) {
  const 根 = 已认项目 || await 根Of会话(ctx, id)
  const 库 = 根 && 开信息库(根)
  if (!库) throw new Error('认不出这个会话是哪个项目')
  const 存 = 新.设项目模型(库, 模型 || {})
  return 存
}

/** 这个会话是哪个节点：`{号, 身份, 行, 座位}`；不是节点 → null。 */
export async function 我是谁(ctx, id) {
  let 柜
  try { 柜 = 文档夹(ctx, id) } catch {
    try {
      const cwd = await 会话目录(ctx.get('sessionQuery'), String(id))
      if (!cwd) return null
      柜 = join(String(cwd), 文档夹名)
    } catch { return null }
  }
  const m = await 读界面名册(根Of柜(柜))
  const r = m?.rows.find(x => x.session === String(id))
  if (!r) return null
  return { 号: r.id, 身份: r.kind, 行: 旧行(r, m), 座位: 显示类型(m, r.id) }
}

/** 对冷节点说话之前，dsh 自己会把会话捞回来。 */
export async function 捞醒() {}

/** 旧版给界面看「模型读了哪些提示词文件」；新系统的页由 info 插件现拼，这一格先空着。 */
export function 读到的文件() { return [] }
export const 壳文 = () => ''

/** 旧版的座位记忆（现状、经验、历任）；新系统没有，给一份空的，图纸不画那一格。 */
export async function 座位记忆Of(根) {
  if (!(await 读界面名册(String(根)))) return null
  return { 现状: '', 经验数: 0, 经验目录: '', 历任: [], 项目模式: '' }
}
