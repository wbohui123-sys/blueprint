/**
 * 影子（平台说明 3.1 `shadow`，协议 3.5 第 4 条）：从节点到上一个 `turn/end` 为止的对话分叉一条旁路，
 * 让旁路照一段话做一件事，只回字；结果由调的那一方用（插回节点、写成经验）。
 *
 * 不走 subagent：自己 `agents.create({ seed })`，不进子任务列表、不算被拥有；preset 照节点一样，工具列表不变，前缀才对得上缓存。
 * 影子要调工具，宿主一律拦下（节点插件.js 的 tools/pre-execute），所以它碰不到文件。影子的会话不跑 Blueprint 的钩子。
 *
 * 三种用法：
 * - `开影子`：钩子写了 `shadow` 的插件，节点这一轮做完、空闲了，照插件的话做一件事（note 下一轮插回节点，none 只记）。
 * - `分叉问`：选择机判的那一次。节点这一轮刚开头、还在跑，同样从上一个 `turn/end` 分叉，把这一轮进来的话和问题合成一句送进去。
 * - `分叉写`：经验（11-18 收敛设计稿第八节）。11-22 起影子停着（自由蓝图段四重定），现在没有人调它。
 */
import { randomUUID } from 'node:crypto'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { 话, 挑模型, 预设名, 来路 } from './会话.js'

/** 影子会话的号：钩子和工具看见它就让开。 */
export const 影子们 = new Set()
/** 影子（开影子、分叉写）的号头：运行面板不单独列它、不算进 LIVE（studio 的 旁路号头们 认 `shadow-`）。 */
export const 影子号头 = 'shadow-'

const 末段字 = agent => {
  const 们 = (agent.session.ownEvents?.() || []).filter(e => e.type === 'assistant/message')
  return (们.at(-1)?.data?.message?.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim()
}

/** 到上一个 turn/end 为止的事件（seq 就是下标，照 dsh 的 fork 做法）。没有做完的一轮 → 空。 */
export function 做完的前缀(agent) {
  const 们 = agent.session.snapshotEvents?.() || agent.session.ownEvents?.() || []
  const 末 = 们.findLast(e => e.type === 'turn/end')
  return 末 === undefined ? [] : 们.slice(0, Number(末.seq ?? 们.indexOf(末)) + 1)
}

/**
 * 开一条影子。返回影子回的字（失败返回 null，不抛）。`去`：note 下一轮插回节点，none 只记（page 11-13 晚撤了）。
 */
export async function 开影子(ctx, { agent, 根, 节点, 插件, 钩, 文, 喊 = () => {} }) {
  try {
    await agent.whenIdle?.()
    const seed = 做完的前缀(agent)
    if (!seed.length) return null
    const 号 = `${影子号头}${randomUUID()}`
    影子们.add(号)
    const 柄 = await ctx.root.agents.create({
      sessionId: 号, seed, inheritedEventCount: seed.length,
      meta: { cwd: 根, parentSession: agent.session.id, isSeeded: true, agentPreset: 预设名 },
      agentOptions: 挑模型(agent.options),
      setup: async 子ctx => { 子ctx.get('agentPresets')?.composeFrom(子ctx, agent.ctx) },
    })
    const 影 = ctx.root.agents.get(号)
    影.followup(话(`【影子：${插件.标题}】你是 ${节点.编号} 旁边的影子，只回一段字，不调工具。\n\n${文}`))
    await 影.whenIdle?.()
    const 回 = 末段字(影)
    try { await 柄?.dispose?.() } catch {}
    if (!回) return null
    const 去 = 钩.shadow ?? 'note'
    if (去 === 'note') agent.inject(话(`【${插件.标题}】${回}`))
    return 回
  } catch (e) { 喊(`${节点?.编号} 的影子没做成`, e); return null }
}

/** 选择机分叉的号头：运行面板不单独列它、不算进 LIVE（studio 的 running）。 */
export const 分叉号头 = 'selector-'

/**
 * 分叉不思考（11-14 真跑：分叉用 High 想了 469 token，在纠结"要不要顺便把活干了"；用户：「salience不要低思考，直接不思考」）。
 * 模型支持 `off` 就用 off（DeepSeek 请求里 `thinking: disabled`）；不支持的照节点的走，免得这一问直接报错。
 * 消息、系统、工具都不变；思考关掉以后前缀还命中不命中缓存，要真跑看（离线验不了）。
 */
export async function 分叉思考(ctx, 路) {
  try {
    const 模型 = await ctx.get?.('llm')?.resolveModelInfo?.(路.provider, 路.model)
    if (模型?.reasoning?.efforts?.some(档 => 档.id === 'off')) return { ...路, reasoningEffort: 'off' }
  } catch { /* 查不到就照节点的 */ }
  return 路
}

/** 分叉写出第一段字就回（不等它那一轮 turn/end）：听 dsh 的 `session/event`，认这个分叉的第一条带字的 `assistant/message`。 */
function 等第一句(ctx, 号) {
  let 好, 关 = () => {}
  const 有了 = new Promise(r => { 好 = r })
  try {
    const off = ctx.on?.('session/event', (session, event) => {
      if (String(session?.id) !== 号 || event?.type !== 'assistant/message') return
      const 字 = (event.data?.message?.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim()
      if (字) 好(字)
    })
    if (typeof off === 'function') 关 = off
  } catch { /* 听不了就等它停下 */ }
  return { 有了, 关 }
}

/**
 * dsh 的会话一开就落盘（没有不落盘的选项，也没有删会话的接口），分叉每轮一份会越堆越多：判完、它停下 dispose 以后，删掉它的会话目录
 * （存档服务算出来的路径，最后一级得正好是这个分叉的号）和投影缓存里那一份。删不掉就留着，不影响什么。
 */
export async function 删分叉存档(ctx, 号, 头) {
  if (!号.startsWith(分叉号头)) return
  const { rm } = await import('node:fs/promises')
  const { basename, dirname, join } = await import('node:path')
  const 存 = ctx.root?.get?.('sessionPersistence') ?? ctx.get?.('sessionPersistence')
  if (!存 || typeof 存.locate !== 'function' || !头) return
  const 目录 = dirname(String(存.locate(头)?.path || ''))
  if (basename(目录) !== 号) return
  await rm(目录, { recursive: true, force: true })
  // 投影缓存：`<dsh 数据目录>/storages/session_projcache/sessions/<号>.json`（会话目录是 `<dsh 数据目录>/sessions/<项目>/<号>`）。
  const 数据目录 = dirname(dirname(dirname(目录)))
  await rm(join(数据目录, 'storages', 'session_projcache', 'sessions', `${号}.json`), { force: true })
}

/**
 * 判完以后在后台收拾分叉：还在跑就停下，关掉，删掉落盘的那一份。节点不等这些。
 * 关会话要用 `agents.create` 交回的句柄（`dispose` 只在句柄上，agent 自己没有；11-14 以前这里和影子都调 agent 上的，从没关掉过）。
 */
async function 收场(ctx, 号, 柄, 喊) {
  try {
    const 叉 = 柄?.agent ?? ctx.root.agents.get(号)
    const 头 = 叉?.session?.header
    if (叉) {
      if (叉.status && 叉.status !== 'idle') { try { 叉.cancel?.({ kind: 'user' }) } catch {} ; await 叉.whenIdle?.() }
      await 柄?.dispose?.()
    }
    await 删分叉存档(ctx, 号, 头 && { ...头, id: 号 })
  } catch (e) { 喊(`选择机的分叉 ${号} 没收拾干净`, e) } finally { 影子们.delete(号) }
}

/**
 * 从节点此刻的 context 分叉问一句（选择机用，11-14）：seed 是到上一个 `turn/end` 为止的事件（还没做完过一轮就不带 seed），
 * 再把这一轮进来的话（开场、用户的话、通知、这一步插件加的）和问题合成一句送进去。preset 照节点组装，工具也照节点收掉同样那几把
 * （`收`），前缀才对得上缓存；调工具一律拦下。回的是它写的第一段字；不进节点的对话。没做成抛错。
 * 11-14 真跑后：
 * - 写出第一段字就回，不等它那一轮 turn/end；
 * - 会话头 `delegationDepth: 1`：dsh 的 workspace-changes 不给委派出来的会话拍工作区快照（它的工具本来就全拦下，拍了也没用）；
 * - 不思考（`分叉思考`）；
 * - 判完在后台停下、dispose、删掉落盘的那一份（`收场`）。
 */
export async function 分叉问(ctx, { agent, 根, 进来的 = [], 问, 收 = () => {}, 喊 = () => {} }) {
  const seed = 做完的前缀(agent)
  const 号 = `${分叉号头}${randomUUID()}`
  影子们.add(号)
  const 听 = 等第一句(ctx, 号)
  let 柄
  try {
    const 路 = await 分叉思考(ctx, 挑模型(agent.options))
    柄 = await ctx.root.agents.create({
      sessionId: 号, ...(seed.length ? { seed, inheritedEventCount: seed.length } : {}),
      meta: { cwd: 根, parentSession: agent.session.id, isSeeded: seed.length > 0, delegationDepth: 1, agentPreset: 预设名 },
      agentOptions: 路,
      setup: async 子ctx => { 子ctx.get('agentPresets')?.composeFrom(子ctx, agent.ctx) },
    })
    const 叉 = ctx.root.agents.get(号)
    收(叉)
    const 块们 = [...进来的.flatMap(m => m?.content || []), { type: 'text', text: String(问) }]
    叉.followup(createUserMessage({ content: 块们, source: { kind: 来路 } }))
    return await Promise.race([听.有了, Promise.resolve(叉.whenIdle?.()).then(() => 末段字(叉))])
  } finally {
    听.关()
    void 收场(ctx, 号, 柄, 喊)
  }
}

const 歇 = ms => new Promise(好 => setTimeout(好, ms))

/**
 * 从节点做完的那几轮分叉，让影子照一段话写一份字（经验用，11-18；记忆底座的 `触发.js` 经宿主 api 的 `分叉写` 调）：seed 到上一个
 * `turn/end`（还没做完过一轮就不带 seed；节点还在这一轮里的，调的一方先等它停下）；preset 照节点组装，工具照节点收（`收`），
 * 调工具一律拦下；思考照节点的。等它这一轮做完，回它最后写的那段字（没写出来 → ''）。
 * 和选择机的分叉不同：等整轮、不关思考、会话留着不删（标题 `标题`，真跑以后能翻出来看它读了什么、写了什么）。没做成抛错。
 */
export async function 分叉写(ctx, { agent, 根, 文, 标题 = '', 收 = null, 喊 = () => {} }) {
  const seed = 做完的前缀(agent)
  const 号 = `${影子号头}${randomUUID()}`
  影子们.add(号)
  let 柄, 叉
  try {
    柄 = await ctx.root.agents.create({
      sessionId: 号, ...(seed.length ? { seed, inheritedEventCount: seed.length } : {}),
      meta: { cwd: 根, parentSession: agent.session.id, isSeeded: seed.length > 0, delegationDepth: 1, agentPreset: 预设名 },
      agentOptions: 挑模型(agent.options),
      setup: async 子ctx => { 子ctx.get('agentPresets')?.composeFrom(子ctx, agent.ctx) },
    })
    叉 = ctx.root.agents.get(号)
    try { 收?.(叉) } catch (e) { 喊('分叉的工具没照节点收', e) }
    if (标题) { try { ctx.get?.('sessionTitle')?.rename(叉.session, 标题) } catch {} }
    // whenIdle 可能在这一轮还没起来时就回了：数它自己的 turn/end，多了一个才算做完。
    const 轮末 = () => (叉.session.ownEvents?.() || []).filter(e => e.type === 'turn/end').length
    const 之前 = 轮末()
    叉.followup(话(文))
    for (let i = 0; i < 600; i++) {
      await 叉.whenIdle?.()
      if (轮末() > 之前) break
      await 歇(i < 20 ? 50 : 1000)
    }
    return 末段字(叉)
  } finally {
    try {
      if (叉?.status && 叉.status !== 'idle') { 叉.cancel?.({ kind: 'user' }); await 叉.whenIdle?.() }
      await 柄?.dispose?.()
    } catch (e) { 喊(`分叉 ${号} 没关上`, e) }
    影子们.delete(号)
  }
}

/**
 * 交回一段时（hand_back），节点还在这一轮里：dsh 的分叉只能带到上一个 `turn/end`（进行中的那一轮不平衡，当不了种子，
 * 见 dsh 的 subagent-fork-in-process），所以这一轮到现在的放进送去的那一句：进来的话原样，它说的字和调了哪把工具各一行，工具结果不带。
 */
export function 这一轮到现在(agent) {
  const 们 = agent.session.snapshotEvents?.() || agent.session.ownEvents?.() || []
  const 末 = 们.findLast(e => e.type === 'turn/end')
  const 这轮 = 末 === undefined ? 们 : 们.slice(Number(末.seq ?? 们.indexOf(末)) + 1)
  const 出 = []
  for (const e of 这轮) {
    if (e.type === 'user/message') { if (e.data?.content?.length) 出.push({ content: e.data.content }) }
    else if (e.type === 'assistant/message') {
      const 块们 = (e.data?.message?.content || []).flatMap(b =>
        b.type === 'text' && String(b.text ?? '').trim() ? [{ type: 'text', text: `你：${b.text}` }]
          : b.type === 'tool-call' ? [{ type: 'text', text: `你调了 ${b.name}` }] : [])
      if (块们.length) 出.push({ content: 块们 })
    }
  }
  return 出
}
