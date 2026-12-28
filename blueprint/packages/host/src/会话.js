/**
 * 会话服务：开节点会话、送话、插话、放话、改标题、停、单调一次模型，全落在 dsh 原生接口上
 * （agents.create／resume、followup、steer、inject、sessionTitle.rename、cancel、llm.prepareCall）。
 *
 * 节点开会话时由这里装上 Blueprint 的 preset，再挂上它装的"挂着"的技能和配的专家（协议 3.5 第 7 条：在 setup 里给这一个节点注册）。
 * 编号和会话怎么对上是结构的事，不在这里。
 */
import { randomUUID } from 'node:crypto'
import { Context } from '@deepseek-ai/cordis'
import { createUserMessage, BlockAssembler } from '@deepseek-ai/dsh-llm'
import { Magpie模型提供方 } from '../../defaults/src/外部agent/Magpie.js'
import { 项目模型, 同步节点模型 } from './模型.js'

export const 预设名 = 'blueprint'
export const 来路 = 'plugin:blueprint'
export const 话 = (文, 来源 = 来路, 多 = {}) => createUserMessage({ content: [{ type: 'text', text: String(文) }], source: { ...多, kind: 来源 } })
export const 挑模型 = (o = {}) => Object.fromEntries(['provider', 'model', 'reasoningEffort'].filter(k => o[k]).map(k => [k, o[k]]))
const 喊 = (说, e) => console.log(`Blueprint: ⚠️ ${说}${e ? ` —— ${(e && e.message) || e}` : ''}`)

/**
 * `技能们Of(根, 会话或null, 调用者)` 由宿主给：返回这个节点开会话时要挂的 [{ name, description, content }]。
 */
export function 会话服务(ctx, { 技能们Of = () => [] } = {}) {
  const 应用 = Context.root ? ctx[Context.root] ?? ctx : ctx.root ?? ctx
  const 注册表 = () => 应用.agents

  async function 挂技能(子ctx, 技能们) {
    const skills = 子ctx.get?.('skills')
    if (!skills || !技能们.length) return
    for (const 技 of 技能们) {
      try { skills.register({ name: 技.name, description: 技.description || 技.name, content: 技.content, source: 'blueprint' }) } catch (e) { 喊(`技能 ${技.name} 没挂上`, e) }
    }
  }

  /** dsh 的智能体团队：打开这个会话的（只能是树根）。dsh 没有这项服务、设不上，喊一声，不挡开会话。 */
  async function 开团队(agent) {
    if (!agent) return
    try {
      const 团 = ctx.get?.('agentTeams')
      if (!团?.setEnabled) { 喊('dsh 没有智能体团队（agentTeams），team 节点带不了队员'); return }
      await 团.setEnabled(agent, true)
    } catch (e) { 喊('team 节点的智能体团队没打开', e) }
  }

  return {
    /** 活着的会话；不在内存里 → undefined。 */
    活着的: 会话 => 会话 ? 注册表().get(String(会话)) : undefined,

    /**
     * 拿一个节点的会话：有会话号就取（不在内存里就 resume），没有就新开一个。
     * 返回 { agent, 会话, 新开 }。`调用者` 是这次动手的节点的 agent：新开的挂在它下面、照它的模型。
     * `新号`：新开时用这个会话号（调用方先把号记到节点上，会话开起来那一刻宿主就认得出它）。
     * `叉自`、`种子`（11-18 拆分）：新开的从 `叉自` 那个会话做完的那段分叉（`种子` 是那段事件，`影子.js` 的 做完的前缀），
     * preset 和模型照 `叉自`，前缀才对得上缓存。
     * 开会话时给出模型建议，节点自己的配置优先。
     */
    // 思考档来自节点自己的选择，未设置时由模型能力提供。
    // `团队`（11-25）：team 节点的会话打开 dsh 自带的智能体团队（`agentTeams.setEnabled`，和模型菜单里「启用智能体团队协作」那个开关是同一件事），
    // 记在它自己的会话里；它派出的子 agent 就是队员，任务表、任务表的界面都是 dsh 的。新开、接上、在内存里的都设一次（设过不重复记）。
    // `模型`（12-04）：节点自己挑的模型（内核 `节点模型`），新开时盖过项目模型；分叉（继承上下文）也照它——你明着挑了，就不为对上缓存改回上一层的。
    async 拿(会话, { 根, 调用者 = null, 技能们 = null, 新号 = null, 叉自 = null, 种子 = [], 思考 = null, 团队 = false, 模型 = null, 导入历史 } = {}) {
      const 技们 = 技能们 ?? 技能们Of(根, 会话, 调用者)
      const 带队 = async 果 => { if (团队) await 开团队(果.agent); return 果 }
      if (会话) {
        const 活着 = 注册表().get(String(会话))
        if (活着) return 带队({ agent: 活着, 会话: String(会话), 新开: false })
        const handle = await 注册表().resume({
          resumeSessionId: String(会话), agentOptions: 挑模型(调用者?.options),
          setup: async 子ctx => { await 子ctx.get('agentPresets')?.mount(子ctx, 预设名); await 挂技能(子ctx, 技们) },
        })
        return 带队({ agent: handle.agent, 会话: String(会话), 新开: false })
      }
      const 新 = 新号 ? String(新号) : `session-${randomUUID()}`
      const 叉 = 叉自 && 种子?.length ? 叉自 : null
      const 照 = 叉 ?? 调用者
      // 项目没选、调用者也没模型（11-30 新项目 32：Claude Code 的 N0 摆的普通节点 N2，没有调用者会话）：照 dsh 的默认，和 dsh 自己新开对话一样。
      // 不然会话里没有模型，一开始就报「has no provider/model」。
      const 有 = o => !!(o?.provider && o?.model)
      const 默认 = () => { try { const 选 = ctx.get?.('agentDefaultModel')?.currentSelection?.(); return 有(选) ? 挑模型(选) : null } catch { return null } }
      const 建议 = 叉 ? null : 项目模型(根) ?? (有(照?.options) ? null : 默认())
      const 项目的0 = 有(模型) ? 挑模型(模型) : 建议 && { provider: 建议.provider, model: 建议.model }
      const 路 = 项目的0 ?? 挑模型({ provider: 照?.options?.provider, model: 照?.options?.model })
      const 选 = 思考 && 路.provider !== Magpie模型提供方 ? { ...路, reasoningEffort: 思考 } : 路
      await 注册表().create({
        sessionId: 新,
        ...(叉 ? { seed: 种子, inheritedEventCount: 种子.length } : 导入历史 ? { seed: 导入历史 } : {}),
        meta: { cwd: 根, agentPreset: 预设名, ...(调用者 ? { parentSession: 调用者.session.id } : {}), ...(叉 ? { isSeeded: true } : {}) },
        agentOptions: 选,
        setup: async 子ctx => {
          const 预设们 = 子ctx.get('agentPresets')
          if (照?.ctx) 预设们?.composeFrom(子ctx, 照.ctx)
          else await 预设们?.mount(子ctx, 预设名)
          await 挂技能(子ctx, 技们)
        },
      })
      const 开的 = 注册表().get(新)
      if (项目的0) {
        try {
          if (typeof 开的?.model?.select === 'function') await 开的.model.select(开的.model.current() ?? 选)
          else 开的?.session?.append?.('model/selection', 选)
        } catch (e) { 喊('项目的模型没记进会话', e) }
      }
      return 带队({ agent: 开的, 会话: 新, 新开: true })
    },

    /** 送一轮话、让它跑。 */
    async 唤醒(agent, 文, { 根, 编号 } = {}) {
      if (根 && 编号) {
        try { await 同步节点模型(ctx, agent, 根, 编号) } catch (e) { 喊('节点模型没同步', e) }
      }
      return agent.followup(话(文))
    },
    /** 新信息要现在给它：在跑就插进下一步，没跑就叫醒。 */
    插(agent, 文) { if (agent.status && agent.status !== 'idle') agent.steer(话(文)); else agent.followup(话(文)) },
    /** 放一句话进它的会话，不让它跑：它下一步才读到。 */
    告诉(agent, 文) { try { agent?.inject(话(文)) } catch (e) { 喊('话没放进去', e) } },
    标(agent, 标题) { if (!agent) return; try { ctx.get('sessionTitle')?.rename(agent.session, 标题) } catch (e) { 喊('标题没改上', e) } },
    保存: agent => 应用.sessions.flush(agent.session),
    停(agent) { if (agent && agent.status !== 'idle') agent.cancel({ kind: 'user' }) },

    /**
     * 单调一次模型（照 dsh 起会话标题的做法：llm.prepareCall ＋ stream），不带对话、不带工具。用调用者那个节点的模型。
     * 回的是模型写的字；调不成就抛错。
     */
    判官Of(调用者) {
      return async (系统, 文) => {
        const llm = ctx.get('llm')
        const 路 = 挑模型(调用者?.options)
        if (!llm) throw new Error('dsh 没有 llm 服务')
        if (!路.provider || !路.model) throw new Error('不知道用哪个模型')
        const signal = AbortSignal.timeout(90_000)
        const call = await llm.prepareCall({ provider: 路.provider, model: 路.model, maxTokens: 4000 }, signal)
        const 组 = new BlockAssembler()
        for await (const 片 of call.stream({ ...call.config, messages: [话(文)], system: 系统, signal })) 组.push(片)
        return 组.blocks().filter(块 => 块.type === 'text').map(块 => 块.text).join('')
      }
    },
  }
}
