import { 开信息库 } from '../内核/库.js'
import { 改外部, 节点Of } from '../内核/节点.js'
import { 节点外部模型Of } from '../../../host/src/大师.js'
import { Agent按类型 } from './目录.js'
import { 安全Agent模型名 } from './开关.js'

const 档位提示 = '请选择此节点的思考强度，再开始工作'

export function 外置节点选项(节点) {
  const 选 = 节点外部模型Of(节点)
  const model = 选?.model || 节点?.外部?.model
  return { model: 安全Agent模型名(Agent按类型[节点?.类型]?.key, model) ? model : '', effort: 选?.effort || '' }
}

export function 完成节点选项(选, 目录) {
  const model = 选.model || 目录?.当前?.model
  if (!model) throw new Error('请选择此节点的模型，再开始工作')
  const 行 = 目录?.模型们?.find(项 => 项.id === model)
  const 档们 = 行?.档们 ?? (目录?.当前?.model === model ? 目录.档们 : undefined)
  const effort = 选.effort || 行?.默认档 || (目录?.当前?.model === model ? 目录.默认档 : '') || (档们?.length === 1 ? 档们[0] : '')
  if (!effort && (!Array.isArray(档们) || 档们.length)) throw new Error(档位提示)
  return { model, effort }
}

/** 只保存仍属于本次读取的设置，避免盖掉读取期间用户的新选择。 */
export function 记外置节点选项(根, 节点, 选) {
  const 库 = 开信息库(根)
  const 现 = 节点Of(库, 节点.编号)
  if (现?.类型 !== 节点.类型 || 现?.隐藏 || 现?.专家 !== 节点.专家 ||
      JSON.stringify(现?.外部?.模型 ?? null) !== JSON.stringify(节点.外部?.模型 ?? null))
    throw new Error('节点模型已变更，请重新开始')
  if (现.外部?.模型?.model === 选.model && (现.外部.模型.effort || '') === 选.effort) return 选
  改外部(库, 节点.编号, 外 => ({ ...外, 模型: 选 }))
  return 选
}
