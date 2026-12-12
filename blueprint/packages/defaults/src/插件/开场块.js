/**
 * 节点前程序现拼的几块（插件 experts、tactic-list 的代码都指这里）。
 * 写好的字（总纲）是不带代码的插件，text 引 `@提示词/…`。11-22 晚意义撤了（meaning 插件、`意义.js` 在 `回收站/驾驶舱-2026-11-22/`）；
 * 记忆开场（项目记忆夹的挂载）段四撤了，11-27 记忆目录换成最近原话、11-30 又撤了，开场只摆 dreaming 两页，在【开场】里（`看得到.js` 的 开场段）。
 * 【开场】那一段（名字、位置、分工表、节点的文件）不在这里：宿主放在最前面（`看得到.js` 的 开场段）。
 * 开场时的块只算字、不记账（插槽页要预览"现在给它的是哪段"）。
 */
import { 开信息库 } from '../内核/库.js'
import { 节点Of } from '../内核/节点.js'
import { 专家段 } from '../看得到.js'
import { 读提示 } from '../页.js'

const 拿 = 场 => { const 库 = 开信息库(场.根); const 节 = 库 && 节点Of(库, 场.节点?.编号); return { 库, 节 } }
const 插 = 文 => (String(文 ?? '').trim() ? { insert: String(文).trim() } : null)

export const hooks = {
  /** Selector（11-19，构 101）：这个节点装着两页以上 tactic 才放；{{几段}} 每页一行，什么时候＝cue，交回什么＝handback（host/src/selector.js 的 应对们）。 */
  分段开场: async 场 => {
    const { 应对们 } = await import('../../../host/src/selector.js')
    const 们 = 应对们(场, {})
    if (们.length < 2) return null
    const 行们 = 们.map(应 => `- **${应.标题}**　什么时候：${应.提示 || '看这一页的开头'}。${应.交回 ? `交回：${应.交回}。` : ''}`)
    return 插(读提示('分段说明.md').replace('{{几段}}', 行们.join('\n')))
  },
  /** 专家节点：读它那位大师的卡和技能全文。 */
  专家开场: 场 => { const { 库, 节 } = 拿(场); return 节 ? 插(专家段(库, 节)) : null },
}
