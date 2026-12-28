/** 节点的模型设置和项目提供的模型候选。 */
import { 开信息库, 项目信息, 节点模型, 设节点模型 } from '../../defaults/src/内核/index.js'

const 字 = 值 => typeof 值 === 'string' && 值.trim() ? 值.trim() : ''

export async function 选单会话模型(总管, id, 选择) {
  const agents = 总管?.agents
  const 回 = typeof agents?.resolveAgent === 'function' ? await agents.resolveAgent(id) : await 总管?.resolveAgent?.(id)
  if (!回 || 回.error || ('agent' in 回 && !回.agent)) return { error: 回?.error || new Error('找不到这条会话') }
  const agent = 回.agent ?? 回
  if (typeof agent.model?.select === 'function') {
    if (typeof agents?.serializeImageAdmission === 'function') await agents.serializeImageAdmission(agent, () => agent.model.select(选择))
    else await agent.model.select(选择)
  } else if (typeof agents?.selectForNextRequest === 'function') await agents.selectForNextRequest(agent, 选择)
  else throw new Error('这个 dsh 没有单条会话的模型选择')
  return { agent }
}

/** 仅从模型能力补齐思考档，项目和原生设置只提供模型候选。 */
export async function 校验节点模型(ctx, 选, signal) {
  const provider = 字(选?.provider), model = 字(选?.model), 指定档 = 字(选?.reasoningEffort)
  if (!provider || !model) throw new Error('请选择此节点的模型，再开始工作')
  if (指定档) return { provider, model, reasoningEffort: 指定档 }
  const 能力 = await ctx.get('llm').resolveModelInfo(provider, model, signal)
  const 档位 = 能力.reasoning
  if (档位?.efforts?.length && !档位.defaultEffort) throw new Error('请选择此节点的思考强度，再开始工作')
  return { provider, model, ...(档位?.defaultEffort ? { reasoningEffort: 档位.defaultEffort } : {}) }
}

export async function 固定节点模型(ctx, 根, 编号, 会话建议, signal) {
  const 库 = 开信息库(根)
  const 已选 = 节点模型(库, 编号)
  const 建议 = 会话建议?.provider && 会话建议?.model ? 会话建议
    : 项目模型(根) ?? ctx.get('agentDefaultModel')?.currentSelection?.()
  const 选 = await 校验节点模型(ctx, 已选 ?? { provider: 建议?.provider, model: 建议?.model }, signal)
  signal?.throwIfAborted()
  const 现 = 节点模型(库, 编号)
  if (JSON.stringify(现) !== JSON.stringify(已选)) throw new Error('节点模型已变更，请重新开始')
  if (JSON.stringify(已选) !== JSON.stringify(选)) 设节点模型(库, 编号, 选)
  return 选
}

/** 新版 dsh 在准备每一步时固定模型，节点的档位需要提前写入会话。 */
export async function 同步节点模型(ctx, agent, 根, 编号, signal) {
  if (typeof agent?.model?.select !== 'function') return
  const 选 = await 固定节点模型(ctx, 根, 编号, agent.model.current(), signal)
  await agent.model.select(选)
}

/** 这个项目的模型；没设、读不懂 → null。 */
export function 项目模型(根) {
  try {
    const 库 = 根 && 开信息库(根)
    const 值 = 库 && JSON.parse(项目信息(库, '模型') || 'null')
    if (!字(值?.provider) || !字(值?.model)) return null
    return { provider: 字(值.provider), model: 字(值.model), ...(字(值.reasoningEffort) ? { reasoningEffort: 字(值.reasoningEffort) } : {}) }
  } catch { return null }
}

