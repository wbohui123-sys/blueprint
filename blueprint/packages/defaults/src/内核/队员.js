/**
 * 队员（11-27）：节点自己开出来的子 agent——dsh 的 subagent（team 节点的队员就是它）、以后还有 Codex、Claude Code 自己开的。
 * 用户：「所有对话，节点，都必须上图，且必须用户可以自己停止暂停像一个普通节点那样显示和控制」；「我们就是前端匹配，规则逻辑他们原本什么逻辑就是什么逻辑」；
 * 队员卡上「只能删除或者开始暂停」。
 *
 * 所以队员不是节点：不进分工表、不进别的节点的开场、宿主不往它的会话里插任何东西，它照 dsh（Codex、Claude Code）自己的规矩跑；
 * 这里只替图纸记着有这么一个、是谁开的、叫什么、最后一次怎么收的尾。开始、暂停、说话走它们原生的那条路（studio 的平台入口）。
 *
 * - 编号：开它的那个节点的编号后面接 .1、.2……（N5.1），按开出来的先后，删了的不再用。开它的是队员（队员再开的）就接在那个队员后面（N5.1.1）。
 * - 父：开它的节点（或队员）的编号。父不在图上了（删了），它也不画。
 * - 会话：它自己的会话号（dsh 子会话；Codex 是 thread、Claude Code 是 task）。一个会话只记一次，再报来只补名字、清掉"结束"。
 * - 由：dsh、codex、claude-code。
 * - 结束：最后一次收尾的原因（dsh 的 stopReason：completed、aborted、error……）；在跑的时候清空。
 * - 删了：0 在图上，1 在回收站，2 永久移出图纸。保留序号以便原生会话再次上报时仍识别为同一个队员。
 * - 版（11-28）：开它的节点当时用的是哪条会话。那个节点重置、切到别的版本以后，图上只画现在这一版开的队员，切回去又画出来（空＝以前记的，一直画）。
 * 改这张表不记事件（不是结构变化，节点看不到它）。
 */
import { 事务, 现在, 文 } from './库.js'
import { 节点Of, 现在的会话 } from './节点.js'

const 行成队员 = 行 => 行 ? { 编号: 行.编号, 父: 行.父, 会话: 行.会话, 由: 行.由 || 'dsh', 名字: 行.名字 || '', 结束: 行.结束 ?? null, 删了: !!行.删了, 版: 行.版 ?? null, 时间: 行.时间 } : null

export const 队员Of = (库, 编号) => 行成队员(库.prepare('SELECT * FROM "队员" WHERE "编号" = ?').get(String(编号 ?? '')))
export const 会话的队员 = (库, 会话) => 行成队员(库.prepare('SELECT * FROM "队员" WHERE "会话" = ?').get(String(会话 ?? '')))
/** 编号像 N5.1 这种（节点编号后面接点和数字）。 */
export const 是队员号 = 编号 => /^N\d+(\.\d+)+$/.test(String(编号 ?? ''))

export const 回收队员们 = 库 => 库.prepare('SELECT * FROM "队员" WHERE "删了" = 1 ORDER BY "rowid" DESC').all().map(行成队员)

export function 恢复队员(库, 编号) {
  return 事务(库, () => {
    const 员 = 行成队员(库.prepare('SELECT * FROM "队员" WHERE "编号" = ? AND "删了" = 1').get(String(编号)))
    if (!员) throw new Error('回收站里没有这个队员')
    const 父 = 节点Of(库, 员.父)
    const 能恢复 = 是队员号(员.父) ? 队员们(库).some(别 => 别.编号 === 员.父)
      : 父 && !父.隐藏 && (!员.版 || 员.版 === 现在的会话(父))
    if (!能恢复) throw new Error('请先恢复队员所属的节点，并切到它原来的版本')
    库.prepare('UPDATE "队员" SET "删了" = 0 WHERE "编号" = ?').run(员.编号)
    return [员.编号]
  })
}

export function 永久删除队员(库, 编号) {
  const 号 = String(编号)
  if (!库.prepare('UPDATE "队员" SET "删了" = 2 WHERE "编号" = ? AND "删了" = 1').run(号).changes)
    throw new Error('回收站里没有这个队员')
  return [号]
}

/** 图上该画的队员：没删的、父还在（父是节点就看节点在不在，父是队员就看那个队员该不该画）。按开出来的先后。`父` 给了只要这一个的。 */
export function 队员们(库, 父 = null, 节点表 = null) {
  const 全 = 库.prepare('SELECT * FROM "队员" WHERE "删了" = 0 ORDER BY "rowid"').all().map(行成队员)
  const 按号 = new Map(全.map(员 => [员.编号, 员]))
  // 父是节点的，还要是那个节点现在这一版开的（版空的以前记的照旧画）。
  const 这一版 = 员 => {
    if (是队员号(员.父)) return true
    const 节 = 节点表 ? 节点表.get(员.父) : 节点Of(库, 员.父)
    return !!节 && (!员.版 || 员.版 === 现在的会话(节))
  }
  const 在 = (员, 深 = 0) => 深 < 20 && 这一版(员) && (!是队员号(员.父) || (按号.has(员.父) && 在(按号.get(员.父), 深 + 1)))
  return 全.filter(员 => 在(员) && (父 === null || 员.父 === String(父)))
}

/**
 * 记一个队员：父是开它的节点（或队员）的编号。这个会话记过了就只补名字（给了、和原来不一样）、清掉"结束"（又跑起来了），回原来的编号。
 * 父不存在 → 抛错。
 */
export function 记队员(库, { 父, 会话, 由 = 'dsh', 名字 = '', 版 = null } = {}) {
  return 事务(库, () => {
    const 号 = 文(String(会话 ?? '')), 父号 = 文(String(父 ?? ''))
    if (!号) throw new Error('队员要有会话')
    const 旧 = 会话的队员(库, 号)
    if (旧) {
      const 名 = 文(String(名字 ?? ''))
      库.prepare('UPDATE "队员" SET "名字" = ?, "结束" = NULL WHERE "会话" = ?').run(名 || 旧.名字, 号)
      return 旧.编号
    }
    if (!(是队员号(父号) ? 队员Of(库, 父号) : 节点Of(库, 父号))) throw new Error(`没有 ${父号}，记不了它开的队员`)
    const 几 = 库.prepare('SELECT COUNT(*) AS n FROM "队员" WHERE "父" = ?').get(父号).n
    const 编号 = `${父号}.${Number(几) + 1}`
    // 没给"版"就照父节点此刻用的那条会话记（父是队员的不用记，跟着它的父走）。
    const 这版 = 版 ?? (是队员号(父号) ? null : 现在的会话(节点Of(库, 父号)))
    库.prepare('INSERT INTO "队员" ("编号", "父", "会话", "由", "名字", "时间", "版") VALUES (?, ?, ?, ?, ?, ?, ?)').run(编号, 父号, 号, String(由 || 'dsh'), 文(String(名字 ?? '')), 现在(), 这版 ? String(这版) : null)
    return 编号
  })
}

/** 只补名字（dsh 的名录晚一步才写）。没记过这个会话 → false。 */
export function 记队员名字(库, 会话, 名字) {
  const 名 = 文(String(名字 ?? ''))
  if (!名) return false
  return 库.prepare('UPDATE "队员" SET "名字" = ? WHERE "会话" = ?').run(名, String(会话 ?? '')).changes > 0
}

/** 这一次收尾了：记原因（completed、aborted、error……）。没记过这个会话 → false。 */
export function 记队员结束(库, 会话, 结束) {
  return 库.prepare('UPDATE "队员" SET "结束" = ? WHERE "会话" = ?').run(文(String(结束 ?? '')) || 'completed', String(会话 ?? '')).changes > 0
}

/** 用户在卡上删掉：连它开的队员一起不画（会话照旧留着）。回删掉的编号们。 */
export function 删队员(库, 编号) {
  return 事务(库, () => {
    if (!队员Of(库, 编号)) throw new Error(`没有队员 ${编号}`)
    const 们 = [], 走 = 号 => { 们.push(号); for (const 下 of 库.prepare('SELECT "编号" FROM "队员" WHERE "父" = ?').all(号)) 走(下.编号) }
    走(String(编号))
    for (const 号 of 们) 库.prepare('UPDATE "队员" SET "删了" = 1 WHERE "编号" = ? AND "删了" = 0').run(号)
    return 们
  })
}
