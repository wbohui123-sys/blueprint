/**
 * 分工工具 propose_nodes 的里子（11-26 从 节点插件.js 抽出来）：说明、参数、校验、摆方案、回执，两处共用——
 * - 普通、专家节点：宿主挂在 dsh 会话里的工具（节点插件.js 的 分工Of）；
 * - Codex、Claude Code 节点：Blueprint 的 MCP 服务（分工MCP.mjs），开它们时挂上去（11-26 用户：「有没有办法让 codex 和 Claude code agent也能开系统节点？」「做吧，用 MCP」）。
 * 这里不碰 dsh，只读写项目的信息库和几个文件，MCP 服务在单独的进程里也能用。
 */
import { 开信息库, 节点Of, 提方案, 方案Of, 节点文件相对, 提纸条, 撤纸条, 纸条上限 } from '../../defaults/src/内核/index.js'
import { 送纸条 } from './启停.js'
import { 工具说明 } from '../../defaults/src/页.js'
import { 外部Agent们 } from '../../defaults/src/外部agent/目录.js'
import { 能派外置们, 外置键Of } from '../../defaults/src/外部agent/可派.js'
import { 读子代理开关 } from '../../defaults/src/外部agent/开关.js'
import { 大师们 } from './大师.js'

/** 节点简介（卡上那一句）最多几个字（11-26 由 12 改成 25，要求账构 186）。 */
export const 简介上限 = 25
/** 外部节点类型在 propose_nodes 里的写法。 */
export const 外置名 = Object.freeze(Object.fromEntries(外部Agent们.map(项 => [项.类型, 项.类型])))

/** 这个项目此刻能派的外部节点：「Agent 选择」页打开了、本机测试记录还通过（defaults 外部agent/可派.js）。读不到 → []。 */
export const 可派外置 = (根, 记录文件) => { try { return 根 ? 能派外置们(根, 记录文件) : [] } catch { return [] } }

const 参数们 = new Map()
/** propose_nodes 的参数（JSON Schema）：type 的可选值照能派的外部节点现算。 */
export function 分工参数(们 = []) {
  const 键 = 们.join(',')
  if (!参数们.has(键)) 参数们.set(键, { type: 'object', additionalProperties: false, required: ['nodes'], properties: {
    nodes: { type: 'array', minItems: 1, items: { type: 'object', additionalProperties: false, required: ['key'], properties: {
      key: { type: 'string', description: '方案里的临时名，同一份方案里不重复' },
      node: { type: 'string', description: '改或删图上已有的节点时写它的编号（改：只写要改的几样，不写 after）' },
      delete: { type: 'boolean', description: '写 true＝删掉 node 这个节点，连接在它后面的一起删；别的几样不用写' },
      name: { type: 'string' },
      type: { type: 'string', enum: ['普通', '专家', ...们] },
      master: { type: 'string', description: '类型是专家时写哪位大师' },
      description: { type: 'string', maxLength: 简介上限, description: `一句简介，不超过 ${简介上限} 个字（卡上显示这一句）` },
      after: { type: 'string', description: '接在谁后面：已有节点的编号，或这份方案里另一项的 key；不写就接在你后面' },
    } } },
  } })
  return 参数们.get(键)
}

/** 能派的外部节点那一句：是什么，加上用户在「Agent 选择」页写的选择偏好（1.18 那一栏）。 */
function 外部一句(根, 们) {
  if (!们.length) return ''
  let 偏好 = {}
  try { 偏好 = 读子代理开关(根).偏好 || {} } catch {}
  const 说偏好 = 们.map(型 => [型, String(偏好[外置键Of[型]] ?? '').trim()]).filter(([, 字]) => 字).map(([型, 字]) => `用户对 ${外置名[型]} 的选择偏好：${字}`)
  return `${们.map(型 => 外置名[型]).join('、')} 是外部的 agent，能连着干几个小时，做的过程中收不到消息。${说偏好.length ? 说偏好.join('；') + '。' : ''}`
}
// 专家目录（11-25 用户：「plan 开节点的时候能看到专家节点的目录……吗」，要求账构 179）：自带和用户那层都列，同名用用户的（大师们()），每次现读。
const 专家目录 = () => { try { return [...大师们().values()].map(大 => `- ${大.名}：${大.一句 || '（没写）'}`).join('\n') } catch { return '' } }

/** propose_nodes 的说明：`工具.md`【propose_nodes】，填上能派的类型、外部节点那一句、专家目录。 */
export function 分工说明(根, 们 = [], 说明Of = 工具说明) {
  return 说明Of('propose_nodes').replaceAll('{类型们}', ['普通', '专家', ...们].join('、')).replaceAll('{外部}', 外部一句(根, 们))
    .replaceAll('{专家们}', 专家目录() || '（还没有大师）')
}

/**
 * 摆一份方案：查一遍（没打开的外部类型、简介太长、没有这位大师都退回，抛错），交内核 提方案（新节点当场发号），回执写给提的节点。
 * `能` 是这个项目此刻能派的外部节点（`可派外置`）。
 */
export function 摆方案(根, 编号, nodes = [], 能 = []) {
  const 库 = 根 ? 开信息库(根) : null
  if (!库 || !节点Of(库, 编号)) throw new Error(`${编号} 不是这个项目图上的节点`)
  if (!Array.isArray(nodes)) throw new Error('nodes 要是一个列表')
  const 不能 = [...new Set(nodes.map(项 => 项?.type).filter(型 => 型 in 外置名 && !能.includes(型)))]
  if (不能.length) throw new Error(`${不能.join('、')} 现在开不了：这个项目在「Agent 选择」页里没打开它（或者检测时灯灭了）。换成普通或专家节点再摆。`)
  // 11-25 用户：「简介不超过 12 个字，包括 plan 节点新建分工的时候」（11-26 改成 25）。超了退回去让它改短（不一定照 maxLength 拦）。
  const 长的 = nodes.filter(项 => [...String(项?.description ?? '')].length > 简介上限).map(项 => 项.name || 项.key)
  if (长的.length) throw new Error(`简介不超过 ${简介上限} 个字：${长的.join('、')} 的太长了，改短再摆。`)
  // 写了不存在的大师就退回（原来照样建，开工时只读到"这份技能现在找不到了"），报错里列能选的。
  const 有的 = [...大师们().keys()]
  const 错名 = [...new Set(nodes.filter(项 => (项?.type === '专家' || 项?.node) && String(项.master ?? '').trim() && !有的.includes(String(项.master).trim())).map(项 => String(项.master).trim()))]
  if (错名.length) throw new Error(`没有这位大师：${错名.join('、')}。能选的：${有的.join('、')}。`)
  const 号 = 提方案(库, 编号, nodes.map(项 => ({
    键: 项.key, ...(项.node ? (项.delete === true ? { 删: 项.node } : { 改: 项.node }) : {}), 名字: 项.name, 类型: 项.type, ...(项.master ? { 大师: 项.master } : {}), 描述: 项.description ?? '', ...(项.after ? { 接在: 项.after } : {}),
  })))
  // 11-26 系统发号（用户：「我需要这个标号与节点高度固定」）：摆出来就占好编号，回执里列给它，它照编号写各节点的那份。
  const 新们 = (方案Of(库, 号)?.节点们 || []).filter(项 => 项.编号)
  const 清单 = 新们.map(项 => `- ${项.键} → ${项.编号}「${项.名字}」：${节点文件相对(项.编号).replace(/\\/g, '/')}`).join('\n')
  return 新们.length
    ? `方案 ${号} 摆给用户了。新节点的编号已经定了，确认后就用这些号、以后也不会变：\n${清单}\n照这些编号把写给每个新节点的那份写进上面的文件，写完这一轮停下。他确认了节点就建出来，你这一件就完了。`
    : `方案 ${号} 摆给用户了。他确认了，改和删才生效，你这一件就完了；这一轮停下。`
}

// ── 纸条（11-29 构 203；12-01 构 211）：用户「就是节点有路径可以送纸条，并选择是否需要回复」「不要有点送过去这种东西」。
// 和分工一样两处共用：dsh 节点挂在宿主，Codex、Claude Code 节点走同一个 MCP 服务。递了就送（启停.js 送纸条），送不到作废、报回去。

export const 纸条参数 = Object.freeze({ type: 'object', additionalProperties: false, required: ['to', 'text'], properties: {
  to: { type: 'string', description: '收纸条的节点编号' },
  text: { type: 'string', maxLength: 纸条上限, description: `纸条的话，不超过 ${纸条上限} 个字` },
  reply: { type: 'boolean', description: '要不要它做完把话回给你' },
} })
export const 纸条说明 = (说明Of = 工具说明) => 说明Of('pass_note')

/** 递一张纸条、马上送到；回执写给递的节点。`送` 是宿主送纸条的那一步（测试换掉）。 */
export async function 递纸条(根, 编号, { to, text, reply } = {}, { 送 = 送纸条 } = {}) {
  const 库 = 根 ? 开信息库(根) : null
  if (!库 || !节点Of(库, 编号)) throw new Error(`${编号} 不是这个项目图上的节点`)
  const 到 = String(to ?? '').trim()
  const 要回 = reply === true || reply === 'true'
  const 号 = 提纸条(库, 编号, 到, text, { 要回 })
  try { await 送(根, 号) } catch (e) {
    try { 撤纸条(库, 号, String(编号)) } catch { /* 已经定了 */ }
    throw new Error(`纸条没送到 ${到}：${(e && e.message) || e}`)
  }
  return 要回 ? `纸条 ${号} 送到 ${到} 了。它这一轮做完，最后说的话会送回给你。` : `纸条 ${号} 送到 ${到} 了。不用等。`
}
