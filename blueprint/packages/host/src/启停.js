/**
 * 开始和暂停（11-22 自由蓝图）：节点什么时候跑只看用户——点开始、直接对它说话（段二起还有分工 skill 开出来的节点）。没有叫醒、停下的规则。
 *
 * - `开始(根, 编号)`：没有会话就开一个干净的（不分叉）；送【开工】（还没跑过）或【继续】（跑过、现在停着）。
 *   【开场】不在这里放：宿主在会话第一步（和压缩以后）放在最前面（`节点插件.js`），用户直接对它说话也一样。
 *   外部节点（类型 codex、claude-code）没有 dsh 会话：把【开场】＋【开工】（跑过的是【继续】）当第一句话交给它们的程序，Codex、Claude Code 走各自的会话（11-25、11-26），接着上一次。
 * - `暂停(根, 编号)`：停掉这一轮（`api.会话.停`）；外部节点停进程。
 * - 删节点：删掉的节点的会话记下来，它下一步不让走（`节点插件.js` 的 pre-step）；外部节点停进程。
 * - 确认分工（段二；11-25 用户：「节点把图纸放出来就可以停止了，点击确认，然后自己工作就好了……plan 节点可以直接变成已完成状态」）：
 *   用户在面板上确认了一份方案，提方案的那个节点这一件就完了：不叫醒它、不送话；它挂着的待回复算回了，卡上成「交了」。
 *   它下次开口时照常读到【结构变了】（新的分工表）。用户点"不要"什么都不送，它照旧等你。
 * - 回收件（段二 2.6）：用户在收件箱里回了一件，给放它的那个节点送【用户回了】，同样停着开一轮、在跑插进去。
 *   用户直接在节点对话里说话也会把它待你的几件算回了（内核 `你开口`），那句话它已经看到了，不再送。
 * - 重置（段三）：旧会话（`带.旧会话`）在跑就先停下（照暂停的停法）；外部节点停进程。新的一版照旧等用户开始或开口才开
 *   （节点的 `会话` 已经清空，`开始` 开干净的；会话器开会话时 `记会话`，内核顺手记成新的一版）。
 *   切版本不用做什么：原来那一版在跑，就让它在后台跑完。
 * - 收件箱的总管（段五，设计稿第十二节）：总管开的节点（和它们再开的）放的收件先给总管——宿主把【有人找你】送给总管；
 *   11-25 用户「关掉，每份都要我确认」：谁提的分工方案都等用户确认，总管确认过一次以后直接确认那条撤了。
 * - `继承开对话(根, 编号, 从)`（11-23 加节点面板的「继承上下文」开关）：新节点的会话从「从」那个节点做完的最后一轮分叉（dsh 原生 fork，
 *   前缀对得上缓存），不叫它跑。继承来的那段不算它自己的（dsh 的 ownEvents 跳过继承前缀），所以它第一轮开头照样放它自己的【开场】，
 *   点开始送【开工】，状态是没开始。分不了（「从」是外部节点、没开过会话、还没做完过一轮；新节点是外部节点）就什么都不开，回 null，以后照常开干净的。
 * - 进程里所有项目共用一份听众；宿主的插件可能装了好几份（每个节点的 preset 上一份），只装一个听众，用最后装上、还活着的那一份宿主。
 */
import { 听, 开信息库, 节点Of, 记事件, 你, 方案Of, 收件Of, 你开口, 要送的纸条, 记送到 } from '../../defaults/src/内核/index.js'
import { 会话器Of, 排, 会话号Of, 记住 } from '../../defaults/src/会话器.js'
import { 开场段, 开工话, 继续话, 用户回了话, 填 } from '../../defaults/src/看得到.js'
import { 节选 } from '../../defaults/src/页.js'
import { 是外部worker, 开工外部worker, 停外部worker, 外部worker在跑 } from '../../defaults/src/外部agent/外部worker.js'
import { Codex说, Codex关 } from '../../defaults/src/外部agent/Codex会话.js'
import { Claude说, Claude关 } from '../../defaults/src/外部agent/Claude会话.js'
import { 改外部 } from '../../defaults/src/内核/节点.js'
import { 换对话记录 } from '../../defaults/src/外部agent/对话版本.js'
import { 做完的前缀 } from './影子.js'

const 喊 = (说, e) => console.log(`Blueprint: ⚠️ ${说}${e ? ` —— ${(e && e.message) || e}` : ''}`)


// ── 宿主们：听众只装一个，用最后装上、还活着的那一份宿主的 api ─────────────────────────────

const 宿主们 = []
let 取消听 = null
/** 宿主插件 apply 时接上；它被卸下（cordis 的 effect 收尾）时摘掉。 */
export function 接上(api, ctx) {
  const 项 = { api }
  宿主们.push(项)
  if (!取消听) {
    const 们 = [听('删节点', 删了), 听('确认分工', 确认了), 听('放收件', 放了), 听('回收件', 回了), 听('重置', 重置了), 听('切版本', 切版本了), 听('回纸条', 纸条回了)]
    取消听 = () => 们.forEach(取消 => 取消())
  }
  const 摘 = () => {
    const i = 宿主们.indexOf(项)
    if (i >= 0) 宿主们.splice(i, 1)
    if (!宿主们.length && 取消听) { 取消听(); 取消听 = null }
  }
  try { if (typeof ctx?.effect === 'function') ctx.effect(() => 摘, 'blueprint 启停') } catch (e) { 喊('启停没挂上收尾', e) }
  return 摘
}
/** 最后装上、还活着的那一份宿主的 api（模型.js 也用）。 */
export const 现在的api = () => 宿主们.at(-1)?.api ?? null

const 找 = (根, 编号) => {
  const api = 现在的api(), 库 = 开信息库(根), 节 = 库 && 节点Of(库, String(编号 ?? ''))
  if (!api) throw new Error('宿主还没起来')
  if (!节) throw new Error(`没有节点 ${编号}`)
  return { api, 库, 节 }
}
const 记 = (库, 种类, 编号) => { try { 记事件(库, { 谁: 你, 种类, 节点: 编号 }) } catch (e) { 喊(`没记下${种类}`, e) } }

/**
 * 用户点开一个还没开过会话的节点：只把会话开好、不叫它跑（它等你开口或点开始）。外部节点没有对话。回会话号。
 */
export async function 开对话(根, 编号) {
  const { api, 节 } = 找(根, 编号)
  if (节.会话) return 节.会话
  if (是外部worker(节)) throw new Error('交给外部 agent 的节点没有对话')
  const agent = await 排(根, 节.编号, () => 会话器Of(api, 根).拿(节.编号))
  const 会话 = agent?.session?.id || 会话号Of(根, 节.编号)
  if (!会话) throw new Error(`${节.编号} 的对话没开成`)
  return 会话
}

/** 加节点时勾了「继承上下文」：从上一层那个节点做完的最后一轮分叉出新节点的会话，不叫它跑。分不了回 null（不开会话）。 */
export async function 继承开对话(根, 编号, 从) {
  const { api, 节 } = 找(根, 编号)
  if (节.会话) return 节.会话
  if (是外部worker(节) || !从) return null
  const 母 = 节点Of(开信息库(根), String(从))
  if (!母 || 是外部worker(母) || !母.会话) return null
  const 器 = 会话器Of(api, 根)
  const 母agent = await 器.拿(母.编号)
  const 种子 = 母agent ? 做完的前缀(母agent) : []
  if (!种子.length) return null
  const agent = await 排(根, 节.编号, () => 器.拿(节.编号, { 叉自: 母agent, 种子 }))
  return agent?.session?.id || 会话号Of(根, 节.编号) || null
}

/** 用户点开始（11-25 撤了 start_nodes，只有用户点）。已经在跑就不动。回这次开了没有。 */
export async function 开始(根, 编号) {
  const { api, 库, 节 } = 找(根, 编号)
  if (是外部worker(节)) {
    if (外部worker在跑(根, 节.编号)) return false
    // Codex（11-25 改走 app-server 会话）：开场只在第一次开会话时带上，之后接着它自己的会话；记录里这句算"系统"说的。
    if (节.类型 === 'codex') {
      记(库, '开始', 节.编号)
      await Codex说(根, 节.编号, 节.外部?.线程 || 节.外部?.state ? 继续话() : 开工话(), { 开场: await 开场段(根, 节.编号), 谁: '系统' })
      return true
    }
    // Claude Code（11-26 照 Codex 改走会话）：同上，会话号在「外部」的 会话。
    if (节.类型 === 'claude-code') {
      记(库, '开始', 节.编号)
      await Claude说(根, 节.编号, 节.外部?.会话 || 节.外部?.state ? 继续话() : 开工话(), { 开场: await 开场段(根, 节.编号), 谁: '系统' })
      return true
    }
    const 第一句 = [await 开场段(根, 节.编号), 节.外部?.state ? 继续话() : 开工话()].filter(s => String(s ?? '').trim()).join('\n\n')
    记(库, '开始', 节.编号)
    await 开工外部worker(根, 节.编号, 第一句)
    return true
  }
  return !!(await 排(根, 节.编号, async () => {
    const 器 = 会话器Of(api, 根)
    if (器.在跑(节.编号)) return false
    const agent = await 器.拿(节.编号)
    const 跑过 = (agent?.session?.ownEvents?.() || []).some(e => e.type === 'turn/end')
    记(库, '开始', 节.编号)
    api.会话.唤醒(agent, 跑过 ? 继续话() : 开工话())
    return true
  }))
}

/** 给一个节点送一段系统的话（纸条、纸条回话）：在跑就插进这一轮，停着就开一轮（记"开始"）。外部节点走它们自己的会话。不进用户的原话流水。 */
async function 送到(根, 编号, 文) {
  const { api, 库, 节 } = 找(根, 编号)
  if (是外部worker(节)) {
    if (节.类型 !== 'codex' && 节.类型 !== 'claude-code') throw new Error(`${节.编号} 收不了纸条`)
    if (!外部worker在跑(根, 节.编号)) 记(库, '开始', 节.编号)
    const 说 = 节.类型 === 'codex' ? Codex说 : Claude说
    await 说(根, 节.编号, 文, { 开场: await 开场段(根, 节.编号), 谁: '系统' })
    return
  }
  await 排(根, 节.编号, async () => {
    const 器 = 会话器Of(api, 根)
    if (器.在跑(节.编号)) return 器.插(节.编号, 文)
    记(库, '开始', 节.编号)
    await 器.叫醒(节.编号, 文)
  })
}

const 在送 = new Set()
/**
 * 节点递了纸条就送（12-01 构 211，原来要用户点"送过去"）：送给收件的节点；要回话的接上【纸条要回】。
 * 送到了才记成送了；送不出去抛错，纸条还在待定（递纸条那边作废、报回给递的节点）。
 */
export async function 送纸条(根, 号) {
  const 键 = `${根}|${号}`
  if (在送.has(键)) return
  在送.add(键)
  try {
    const 库0 = 开信息库(根)
    if (!库0) throw new Error('这个项目的信息库没开')
    const 条 = 要送的纸条(库0, 号)
    const 文 = [填(节选('开场.md', '纸条'), { 谁: 号名(节点Of(库0, 条.从)) || 条.从, 内容: 条.内容 }), 条.要回 ? 节选('开场.md', '纸条要回') : ''].filter(Boolean).join('\n\n')
    await 送到(根, 条.到, 文)
    记送到(库0, 号)
  } finally { 在送.delete(键) }
}

/** 要回话的纸条，收的节点这一轮做完了（内核 回纸条们 记"回纸条"）：把它最后说的话送回递的节点，叫醒它。 */
function 纸条回了(事件) {
  const 根 = 事件?.根, 编号 = 事件?.节点, 带 = 事件?.带 || {}
  if (!根 || !编号 || !带.号) return
  const 库 = 开信息库(根)
  const 文 = 填(节选('开场.md', '纸条回话'), { 谁: 号名(库 && 节点Of(库, 带.从)) || 带.从 || '', 号: 带.号, 话: String(带.话 ?? '').trim() || '（它没说话）' })
  void 送到(根, 编号, 文).catch(e => 喊(`纸条 ${带.号} 的回话没送到 ${编号}`, e))
}

/** 用户点暂停：停掉这一轮。没在跑就不动。 */
export async function 暂停(根, 编号) {
  const { api, 库, 节 } = 找(根, 编号)
  if (是外部worker(节)) {
    if (!外部worker在跑(根, 节.编号)) return
    记(库, '暂停', 节.编号)
    await 停外部worker(根, 节.编号, '停下')
    return
  }
  const agent = api.会话.活着的(会话号Of(根, 节.编号))
  if (!agent || agent.status === 'idle' || agent.status === undefined) return
  记(库, '暂停', 节.编号)
  api.会话.停(agent)
}

/** 重置：旧会话在跑就先停下；外部节点停进程。 */
function 重置了(事件) {
  const 根 = 事件?.根, 编号 = 事件?.节点, 旧 = 事件?.带?.旧会话, api = 现在的api()
  if (!根 || !编号 || !api) return
  if (外部worker在跑(根, 编号)) void 停外部worker(根, String(编号), '这个节点重置了').catch(e => 喊(`外部节点 ${编号} 没停下`, e))
  // Codex 节点重置＝新的一版：关掉它的服务、忘掉会话号，下次开工开一条新会话。
  const 库 = 开信息库(根), 节 = 库 && 节点Of(库, String(编号))
  // 外部节点重置＝新的一版（内核已经忘了它的会话号）：关掉程序，把这一版的对话记录收起来，下次开始是空的、开新会话。
  if (节?.类型 === 'codex' || 节?.类型 === 'claude-code') {
    if (节.类型 === 'codex') Codex关(根, String(编号)); else Claude关(根, String(编号))
    try { 换对话记录(根, String(编号), 旧) } catch (e) { 喊(`外部节点 ${编号} 的对话记录没收起来`, e) }
  }
  const agent = 旧 && api.会话.活着的(String(旧))
  if (agent && agent.status !== 'idle' && agent.status !== undefined) api.会话.停(agent)
}

/** 切版本（11-28 外部节点也能切）：外部节点关掉程序（一个节点只开一个，正在做的这一版停下），换上那一版的对话记录。DeepSeek 节点不用做什么。 */
function 切版本了(事件) {
  const 根 = 事件?.根, 编号 = 事件?.节点
  if (!根 || !编号) return
  const 库 = 开信息库(根), 节 = 库 && 节点Of(库, String(编号))
  if (节?.类型 !== 'codex' && 节?.类型 !== 'claude-code') return
  if (节.类型 === 'codex') Codex关(根, String(编号)); else Claude关(根, String(编号))
  try { 换对话记录(根, String(编号), 事件.带?.旧会话, 事件.带?.会话) } catch (e) { 喊(`外部节点 ${编号} 的对话记录没换过来`, e) }
}

/** 删了的节点的会话：它在跑的这一步做完，下一步不让走（节点表里已经没有它了，宿主认不出它是谁）。 */
export const 删掉的会话 = new Set()

/** 删节点（连后面一起删，每个删掉的节点一条事件；带里有 `编号们` 的也认）：记下会话，外部节点停进程。 */
function 删了(事件) {
  const 根 = 事件?.根
  if (!根) return
  const 们 = [...new Set([事件.节点, ...(Array.isArray(事件.带?.编号们) ? 事件.带.编号们 : [])].filter(Boolean).map(String))]
  for (const 号 of 们) {
    const 会话 = 会话号Of(根, 号)
    if (会话) 删掉的会话.add(会话)
    if (外部worker在跑(根, 号)) void 停外部worker(根, 号, '这个节点被删了').catch(e => 喊(`外部节点 ${号} 没停下`, e))
    Codex关(根, 号)
    Claude关(根, 号)
  }
}

/** 给一个节点送一段话：停着就开一轮，在跑就插进这一轮。外部节点调不了我们的工具，不会走到这里，碰到也不送。 */
export function 送给(根, 编号, 取文) {
  const api = 现在的api(), 库 = 开信息库(根), 节 = 库 && 节点Of(库, 编号)
  if (!api || !节 || 是外部worker(节)) return
  void 排(根, 节.编号, async () => {
    const 文 = String((await 取文()) ?? '').trim()
    if (!文) return
    const 器 = 会话器Of(api, 根)
    if (器.在跑(节.编号)) await 器.插(节.编号, 文)
    else await 器.叫醒(节.编号, 文)
  })
}

const 号名 = 节 => 节 ? `${节.编号}「${节.名字}」` : ''
/** 【有人找你】：总管开的节点放来一件（`{谁}` `{问}` `{号}`）。 */
export const 有人找你话 = (库, 件) => 填(节选('开场.md', '有人找你'), { 谁: 号名(节点Of(库, 件.节点)) || 件.节点, 问: 件.内容, 号: 件.号 })
/** 【总管回了】：总 agent 替用户答了，送给放它的那个节点（`{问}` `{回}`）。 */
export const 总管回了话 = (件, 回) => 填(节选('开场.md', '总管回了'), { 问: 件.内容, 回: String(回 ?? '') })

/** 确认分工：提方案的那个节点这一件完了，不叫醒它；它挂着的待回复算回了（卡上成「交了」）。 */
function 确认了(事件) {
  const 根 = 事件?.根, 号 = 事件?.带?.号, 库 = 根 && 开信息库(根), 方 = 库 && 号 && 方案Of(库, 号)
  if (!方) return
  try { 你开口(库, 方.提的, '') } catch (e) { 喊(`${方.提的} 的待回复没清掉`, e) }
}

/** 放收件：给的是总管，把【有人找你】送给它。给用户的不用送谁。 */
function 放了(事件) {
  const 根 = 事件?.根, 号 = 事件?.带?.号, 给 = 事件?.带?.给
  if (!根 || !号 || !给 || 给 === 你) return
  送给(根, 给, () => { const 库 = 开信息库(根), 件 = 库 && 收件Of(库, 号); return 件 ? 有人找你话(库, 件) : '' })
}

/** 回收件：用户回的，给放它的那个节点送【用户回了】。用户是直接对它开口回的（带.开口），那句话它已经看到了，不送；
 *  总管替用户回的（谁不是用户）由它的 reply_item 送【总管回了】，这里不再送。 */
function 回了(事件) {
  const 根 = 事件?.根, 号 = 事件?.带?.号
  if (!根 || !号 || 事件.带.开口 || 事件.带.看过 || !事件.节点 || (事件.谁 && 事件.谁 !== 你)) return
  送给(根, 事件.节点, () => 用户回了话(根, 号))
}

export { 记住 }
