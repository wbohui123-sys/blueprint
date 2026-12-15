/**
 * 会话器（11-22 自由蓝图）：节点编号 ↔ dsh 会话。宿主开始一个节点时用它开会话、送话、插话。它只做、不判，只记节点上的"会话"那一栏。
 *
 * - 开、送都经宿主给的会话服务（`api.会话`，host 的 会话.js），整条路用假 dsh 测得了。
 * - 没有会话就开一个干净的：不从别的节点分叉（用户：「不带母节点的对话」），不挂在谁下面；`谁` 写了一个节点编号，就用它的模型。
 *   例外（11-23 用户要的「继承上下文」开关）：`叉自`（上一层的 agent）＋`种子`（它做完的那段事件）给了，就从那里分叉，模型照它。
 * - 新开的会话先把号记到节点上再开：会话开起来那一刻（agent/created）宿主就认得出它是哪个节点。
 * - 同一个节点的事排成一队（`排`）。
 * - 编号 → 会话另记一份在内存里（`记住`）：删节点的事件到的时候节点已经不在表里了，宿主还要认得出它那个会话。
 */
import { randomUUID } from 'node:crypto'
import { 开信息库 } from './内核/库.js'
import { 节点Of, 会话的节点, 记会话, 带队吗, 节点模型, 设节点模型 } from './内核/节点.js'
import { 是外部worker, 外部worker在跑 } from './外部agent/外部worker.js'
import { 大师Of } from '../../host/src/大师.js'

const 喊 = (说, e) => console.log(`Blueprint: ⚠️ ${说}${e ? ` —— ${(e && e.message) || e}` : ''}`)
const 键 = (根, 编号) => `${根}\u0000${编号}`

// ── 编号 ↔ 会话（内存里的一份；节点表里的"会话"那一栏是正本） ─────────────────────────────

const 会话们 = new Map()
const 编号们 = new Map()
/** 记下这个节点的会话（开会话时、宿主每一步认出节点时）。 */
export function 记住(根, 编号, 会话) {
  if (!根 || !编号 || !会话) return
  会话们.set(键(根, 编号), String(会话))
  编号们.set(String(会话), { 根, 编号: String(编号) })
}
/** 这个会话是哪个项目的哪个节点（删了的也认得）：{ 根, 编号 } 或 null。 */
export const 会话的编号 = 会话 => 编号们.get(String(会话 ?? '')) ?? null
/** 这个节点的会话号：表里的，表里没有（删了）用内存里那一份。 */
export function 会话号Of(根, 编号) {
  const 库 = 开信息库(根)
  return (库 && 节点Of(库, 编号)?.会话) || 会话们.get(键(根, 编号)) || null
}

// ── 排队：同一个节点的事一件一件做 ─────────────────────────────────────────

const 队们 = new Map()
/** 把 `做`（async）排在这个节点的队尾；回它的结果。出错只喊一声，不拖住后面的。 */
export function 排(根, 编号, 做) {
  const k = 键(根, 编号)
  const 前 = 队们.get(k) || Promise.resolve()
  const 这 = 前.then(做).catch(e => { 喊(`${编号} 的会话没处理好`, e) })
  队们.set(k, 这)
  这.finally(() => { if (队们.get(k) === 这) 队们.delete(k) })
  return 这
}
/** 这个节点队里的事都做完（测试、收尾用）。 */
export const 排完 = (根, 编号) => 队们.get(键(根, 编号)) ?? Promise.resolve()
/** 所有节点队里的事都做完（测试用）。 */
export async function 都排完() { while (队们.size) await Promise.all([...队们.values()]) }

// ── 会话器 ──────────────────────────────────────────────────────────────

/**
 * 一个项目的会话器。`api` 是宿主给的（要 `api.会话`，可选 `api.技能们Of`、`api.话`）。
 * - `活着的(编号)`：内存里的 agent；不在 → undefined。
 * - `在跑(编号)`：有一轮在跑（外部节点看它的进程）。
 * - `拿(编号, { 谁, 叉自, 种子 })`：有会话就取（不在内存里就接上），没有就新开一个（给了 `叉自`＋`种子` 就分叉，不然干净的）。回 agent。
 * - `叫醒(编号, 文, { 谁 })`：让它跑一轮，`文` 是送进去的那段话。
 * - `插(编号, 文)`：它在跑，塞进它下一步。
 */
/** 专家节点那张自定义节点卡上设的模型（12-04）；不是专家、卡找不到、卡上没设 → null。 */
export const 卡上模型 = 节 => { if (节?.类型 !== '专家' || !节.专家) return null; try { return 大师Of(节.专家)?.模型 ?? null } catch { return null } }
export function 会话器Of(api, 根) {
  const 库Of = () => 开信息库(根)
  const 活着的 = 编号 => api.会话.活着的(会话号Of(根, 编号))
  /** 用谁的模型：写了一个节点编号、它在内存里，就用它的；否则 null（默认模型）。 */
  const 调用者Of = 谁 => (谁 ? 活着的(谁) : null) ?? null
  const 技能们Of = 节 => { try { return api.技能们Of?.(根, { 编号: 节.编号, 类型: 节.类型 }, []) ?? [] } catch { return [] } }
  async function 拿(编号, { 谁 = null, 叉自 = null, 种子 = [], 导入历史 } = {}) {
    const 库 = 库Of()
    const 节 = 库 && 节点Of(库, 编号)
    if (!节) throw new Error(`没有节点 ${编号}`)
    if (节.会话) {
      记住(根, 编号, 节.会话)
      return (await api.会话.拿(节.会话, { 根, 调用者: 调用者Of(谁), 技能们: 技能们Of(节), 团队: 带队吗(节) })).agent
    }
    const 新号 = `session-${randomUUID()}`
    记会话(库, 编号, 新号)
    记住(根, 编号, 新号)
    let r
    const 分叉 = 叉自 && 种子?.length ? { 叉自, 种子 } : null
    const 母节点 = 分叉 && 会话的节点(库, 叉自.session.id)
    const 已存 = 节点模型(库, 编号)
    const 自己的 = 已存 ?? 卡上模型(节) ?? (母节点 ? 节点模型(库, 母节点.编号) : null)
    if (!已存 && 自己的) 设节点模型(库, 编号, 自己的)
    const 思考 = 自己的?.reasoningEffort || null
    try { r = await api.会话.拿(null, { 根, 调用者: 调用者Of(谁), 技能们: 技能们Of(节), 新号, 思考, 团队: 带队吗(节), ...(自己的 ? { 模型: 自己的 } : {}), ...分叉, ...(导入历史 ? { 导入历史 } : {}) }) } catch (e) { 记会话(库, 编号, null); throw e }
    // 会话服务换了号（不该有）才改记；这期间别人给它记了别的会话，不盖回去。
    if (节点Of(库, 编号)?.会话 === 新号 && r.会话 && r.会话 !== 新号) { 记会话(库, 编号, r.会话); 记住(根, 编号, r.会话) }
    return r.agent
  }
  return {
    活着的,
    在跑(编号) {
      const 库 = 库Of(), 节 = 库 && 节点Of(库, 编号)
      if (是外部worker(节)) return 外部worker在跑(根, 编号)
      const a = 活着的(编号)
      return !!a && a.status !== undefined && a.status !== 'idle'
    },
    拿,
    async 叫醒(编号, 文, { 谁 = null } = {}) { api.会话.唤醒(await 拿(编号, { 谁 }), 文) },
    async 插(编号, 文) { const a = 活着的(编号); if (a) a.steer?.(api.话 ? api.话(文) : 文) },
  }
}
