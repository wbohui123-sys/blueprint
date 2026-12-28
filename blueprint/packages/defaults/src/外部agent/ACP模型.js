// 模型和思考档是 Agent 自己给出的标识。目录只返回能安全复用为配置值的行。
export const ACP模型标识 = 值 => typeof 值 === 'string' && !!值 && 值.length <= 512 &&
  !/[\x00-\x1f\x7f-\x9f\u2028\u2029]/.test(值)
// ACP 允许 Agent 不公布模型选择器。此值只在 Blueprint 内表示沿用 CLI 的实际默认配置。
export const ACP原生默认模型 = 'blueprint:agent-default'

const 列 = 值 => Array.isArray(值) ? 值 : []
const 思考选项名 = /^(?:thought[ _-]?level|thinking[ _-]?(?:level|effort)|reasoning[ _-]?(?:level|effort))$/i
const 配置Of = (会话, 分类) => {
  const 选项们 = 列(会话?.configOptions).filter(项 => 项?.type === 'select' && ACP模型标识(项.id))
  const 标准选项 = 选项们.find(项 => 项.category === 分类) || 选项们.find(项 => 项.id === 分类)
  return 标准选项 || (分类 === 'thought_level' ? 选项们.find(项 => 思考选项名.test(项.category) || 思考选项名.test(项.id)) : undefined)
}
const 值们Of = 选项 => 列(选项?.options).flatMap(项 => Array.isArray(项?.options) ? 项.options : [项])

export function ACP当前模型(会话) {
  const model = 配置Of(会话, 'model')?.currentValue ?? 会话?.models?.currentModelId
  const effort = 配置Of(会话, 'thought_level')?.currentValue
  return ACP模型标识(model) ? { model, effort: ACP模型标识(effort) ? effort : '' } : null
}

export function ACP配置模型目录(会话) {
  const 模型 = 配置Of(会话, 'model')
  const 值们 = 模型 ? 值们Of(模型).map(项 => [项?.value, 项?.name])
    : 列(会话?.models?.availableModels).map(项 => [项?.modelId, 项?.name])
  let 当前 = ACP当前模型(会话)
  const 思考 = 配置Of(会话, 'thought_level')
  const 档们 = [...new Set(值们Of(思考).map(项 => 项?.value).filter(ACP模型标识))]
  const 默认档 = 档们.includes(思考?.defaultValue) ? 思考.defaultValue : 档们.length === 1 ? 档们[0] : ''
  const 模型们 = new Map()
  for (const [id, 名字] of 值们) {
    if (ACP模型标识(id) && !模型们.has(id)) 模型们.set(id, {
      id, 名字: typeof 名字 === 'string' && 名字.trim() ? 名字 : id,
      ...(当前?.model === id ? { 档们, ...(默认档 ? { 默认档 } : {}) } : {}),
    })
  }
  if (!当前 && !模型们.size) {
    当前 = { model: ACP原生默认模型, effort: ACP模型标识(思考?.currentValue) ? 思考.currentValue : '' }
  }
  if (当前 && !模型们.has(当前.model)) {
    const 名字 = 当前.model === ACP原生默认模型 ? '原生默认模型' : 当前.model
    模型们.set(当前.model, { id: 当前.model, 名字, 档们, ...(默认档 ? { 默认档 } : {}) })
  }
  return { 模型们: [...模型们.values()], 当前, 档们, ...(默认档 ? { 默认档 } : {}) }
}

export async function ACP配置模型(连接, 会话, { model, effort }, 时限) {
  const { sessionId } = 会话
  const 设 = async (当前, 分类, value) => {
    const 选项 = 配置Of(当前, 分类)
    if (选项?.currentValue === value) return 当前
    if (!值们Of(选项).some(项 => 项?.value === value)) throw new Error('当前 Agent 不提供此模型或思考档')
    const 回 = await 连接.请('session/set_config_option', { sessionId, configId: 选项.id, value }, 时限)
    if (列(回?.configOptions).find(项 => 项?.id === 选项.id)?.currentValue !== value) throw new Error('Agent 没有应用所选的模型或思考档')
    return { ...当前, configOptions: 回.configOptions }
  }
  let 当前 = 会话
  if (model === ACP原生默认模型) {
    if (ACP配置模型目录(当前).当前?.model !== ACP原生默认模型) throw new Error('Agent 已提供可选模型，请重新选择')
  } else if (model) {
    const 模型 = 配置Of(当前, 'model')
    if (模型) 当前 = await 设(当前, 'model', model)
    else {
      const { 模型们: 目录 } = ACP配置模型目录(当前)
      if (目录.length && !目录.some(项 => 项.id === model)) throw new Error('当前 Agent 不提供此模型')
      if (当前.models?.currentModelId !== model) {
        const 回 = await 连接.请('session/set_model', { sessionId, modelId: model }, 时限)
        当前 = { ...当前, ...回, models: { ...当前.models, currentModelId: model, ...回?.models } }
      }
    }
  }
  if (effort) 当前 = await 设(当前, 'thought_level', effort)
  return 当前
}
