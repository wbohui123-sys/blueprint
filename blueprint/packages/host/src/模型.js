/**
 * 项目的模型（11-22 段二 2.8，用户在画布工具条上要回"模型选择"）：存在项目信息键 `模型`，一段 JSON `{ provider, model, reasoningEffort? }`
 * （后台 platform 的 `设模型` 写）。没设就照 dsh 的默认。
 *
 * - 新开的节点会话用它（`会话.js` 的 拿）。
 * - `换模型(根, 模型)`：这个项目里已经开着会话的 dsh 节点，下一轮换成 `模型`（不给就用项目存的那份）；外部节点、自己挑了模型的节点（内核 `节点模型`）不管。走 dsh 单条会话的那一步
 *   （sessionController 的 `selectForNextRequest`：记一条 `model/selection`、交给下一次请求），不走 `selectModel`——
 *   那一条还会把这次选择存成 dsh 的全局默认（studio `设会话思考` 也是这么做的）。
 */
import { 开信息库, 项目信息, 节点们, 节点模型 } from '../../defaults/src/内核/index.js'
import { 是外部worker } from '../../defaults/src/外部agent/外部worker.js'
import { 现在的api } from './启停.js'
import { 卡上模型 } from '../../defaults/src/会话器.js'

const 字 = 值 => typeof 值 === 'string' && 值.trim() ? 值.trim() : ''

/** 这个项目的模型；没设、读不懂 → null。 */
export function 项目模型(根) {
  try {
    const 库 = 根 && 开信息库(根)
    const 值 = 库 && JSON.parse(项目信息(库, '模型') || 'null')
    if (!字(值?.provider) || !字(值?.model)) return null
    return { provider: 字(值.provider), model: 字(值.model), ...(字(值.reasoningEffort) ? { reasoningEffort: 字(值.reasoningEffort) } : {}) }
  } catch { return null }
}

/** 已经开着会话的 dsh 节点下一轮换成 `模型`（`{ provider, model, reasoningEffort? }`，不给就用项目存的那份）。回换了的编号们；都没有 → []。 */
export async function 换模型(根, 模型 = null) {
  const api = 现在的api()
  if (!api) throw new Error('宿主还没起来')
  const 选 = 字(模型?.provider) && 字(模型?.model)
    ? { provider: 字(模型.provider), model: 字(模型.model), ...(字(模型.reasoningEffort) ? { reasoningEffort: 字(模型.reasoningEffort) } : {}) }
    : 项目模型(根)
  if (!选) return []
  const 总管 = api.ctx.get?.('sessionController')
  if (typeof 总管?.agents?.selectForNextRequest !== 'function' || typeof 总管.agents.resolveAgent !== 'function') throw new Error('这个 dsh 没有单条会话的模型选择')
  // 照 dsh 认的样子定下来（思考档模型不认就报出来）。
  const 定 = await api.ctx.get('llm').resolveCallConfig(选)
  const 选择 = { provider: 定.provider, model: 定.model, ...(定.reasoningEffort === undefined ? {} : { reasoningEffort: String(定.reasoningEffort) }) }
  const 换了 = []
  const 库 = 开信息库(根)
  for (const 节 of 节点们(库)) {
    // 自己有模型的（12-04：新建时挑的，或它那张自定义节点卡上设的）不跟项目换：你给它定的 GLM、Kimi，不会因为换了项目模型被改回去。
    if (!节.会话 || 是外部worker(节) || 节点模型(库, 节.编号) || 卡上模型(节)) continue
    const 找 = await 总管.agents.resolveAgent(String(节.会话))
    if (找?.error || !找?.agent) { api.喊?.(`${节.编号} 的会话找不到，没换模型`, 找?.error); continue }
    总管.agents.selectForNextRequest(找.agent, 选择)
    换了.push(节.编号)
  }
  return 换了
}
