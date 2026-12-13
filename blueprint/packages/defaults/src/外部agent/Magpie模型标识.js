const 前缀 = 'magpie:'
const 模型ID = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$/
const 已适配 = new Set(['claudeCode', 'codex', 'pi'])

export const Magpie已适配 = key => 已适配.has(key)
export const 用Magpie模型 = (key, model) => Magpie已适配(key) && !!Magpie模型ID(model)

export function Magpie模型ID(model) {
  if (typeof model !== 'string' || !model.startsWith(前缀)) return ''
  const id = model.slice(前缀.length)
  return 模型ID.test(id) ? id : ''
}
