/**
 * 分工工具 propose_nodes 的里子（11-26 从 节点插件.js 抽出来）：说明、参数、校验、摆方案、回执，两处共用——
 * - 普通、专家节点：宿主挂在 dsh 会话里的工具（节点插件.js 的 分工Of）；
 * - 外置 Agent 节点：Blueprint 的 MCP 服务（分工MCP.mjs），开它们时挂上去。
 * 这里不碰 dsh，只读写项目的信息库和几个文件，MCP 服务在单独的进程里也能用。
 */
import { 开信息库, 节点Of, 提方案, 方案Of, 节点文件相对, 提纸条, 撤纸条, 纸条上限 } from '../../defaults/src/内核/index.js'
import { 送纸条 } from './启停.js'
import { 工具说明 } from '../../defaults/src/页.js'
import { Agent目录 } from '../../defaults/src/外部agent/目录.js'
import { 读子代理开关 } from '../../defaults/src/外部agent/开关.js'
import { 项目模型 } from './模型.js'

/** 节点简介（卡上那一句）最多几个字（11-26 由 12 改成 25，要求账构 186）。 */
export const 简介上限 = 25

const 参数们 = new Map()
/** 没有可用 Agent 时仍能改名或删除已有节点，避免生成空 enum。 */
export function 分工参数(类型们 = ['普通']) {
  const 键 = 类型们.join(',')
  if (!参数们.has(键)) 参数们.set(键, { type: 'object', additionalProperties: false, required: ['nodes'], properties: {
    nodes: { type: 'array', minItems: 1, items: { type: 'object', additionalProperties: false, required: ['key'], properties: {
      key: { type: 'string', description: '方案里的临时名，同一份方案里不重复' },
      node: { type: 'string', description: '改或删图上已有的节点时写它的编号（改：只写要改的几样，不写 after）' },
      delete: { type: 'boolean', description: '写 true＝删掉 node 这个节点，连接在它后面的一起删；别的几样不用写' },
      name: { type: 'string' },
      ...(类型们.length ? { type: { type: 'string', enum: 类型们, description: '新节点填所选 Agent 对应的 type，改已有节点时可省略' } } : {}),
      description: { type: 'string', maxLength: 简介上限, description: `一句简介，不超过 ${简介上限} 个字（卡上显示这一句）` },
      after: { type: 'string', description: '接在谁后面：已有节点的编号，或这份方案里另一项的 key；不写就接在你后面' },
    } } },
  } })
  return 参数们.get(键)
}

/** 只列新节点会用到的项目默认值，提方案的节点可能有自己单独选的模型。 */
function 分工目录(根, 类型们) {
  if (!类型们.length) return '当前没有可用 Agent，请用户在「Agent 选择」检查。仍可改名或删除已有节点。'
  const { 模型, 偏好 } = 读子代理开关(根)
  const 行们 = Agent目录.filter(项 => 类型们.includes(项.类型 || '普通')).map(项 => {
    const 选 = 项.类型 ? 模型[项.key] : 项目模型(根)
    // DSH 新节点的档位由模型能力补齐，旧项目保存的 reasoningEffort 不会传给新节点。
    const 档 = 项.类型 ? 选?.effort : null
    const 详情 = [`type=${项.类型 || '普通'}`, 选?.model || '沿用 Agent 默认模型', 档, 偏好[项.key]].filter(Boolean)
    return `- ${项.名}（${详情.join(' · ')}）`
  })
  return 行们.join('\n')
}

export function 分工说明(根, 类型们 = ['普通'], 说明Of = 工具说明) {
  return 说明Of('propose_nodes').replace('{Agent目录}', () => 分工目录(根, 类型们))
}

/** 提交时按当前目录校验整份方案。只剩一家时兼容旧调用省略 type。 */
export function 摆方案(根, 编号, nodes = [], 类型们 = ['普通']) {
  const 库 = 根 ? 开信息库(根) : null
  if (!库 || !节点Of(库, 编号)) throw new Error(`${编号} 不是这个项目图上的节点`)
  if (!Array.isArray(nodes)) throw new Error('nodes 要是一个列表')
  // 11-25 用户：「简介不超过 12 个字，包括 plan 节点新建分工的时候」（11-26 改成 25）。超了退回去让它改短（不一定照 maxLength 拦）。
  const 长的 = nodes.filter(项 => [...String(项?.description ?? '')].length > 简介上限).map(项 => 项.name || 项.key)
  if (长的.length) throw new Error(`简介不超过 ${简介上限} 个字：${长的.join('、')} 的太长了，改短再摆。`)
  const 节点们 = nodes.map(项 => {
    if (!项 || typeof 项 !== 'object') throw new Error('nodes 每项要写节点信息')
    const 改 = String(项.node ?? '').trim()
    if (改 && 项.delete === true) return { 键: 项.key, 删: 改 }
    if (String(项.master ?? '').trim()) throw new Error(`分工只选择 Agent，请去掉 master，按目录填写 type。\n${分工目录(根, 类型们)}`)
    let 类型 = String(项.type ?? '').trim()
    if (!类型 && !改 && 类型们.length === 1) 类型 = 类型们[0]
    if (!类型 && !改) throw new Error(`请为「${项.name || 项.key}」选择 Agent，填写 type。\n${分工目录(根, 类型们)}`)
    if (类型 && !类型们.includes(类型)) throw new Error(`${类型} 现在开不了，请按「Agent 选择」的当前目录重新选择。\n${分工目录(根, 类型们)}`)
    return { 键: 项.key, ...(改 ? { 改 } : {}), 名字: 项.name, 类型,
      描述: 项.description ?? '', ...(项.after ? { 接在: 项.after } : {}) }
  })
  const 号 = 提方案(库, 编号, 节点们)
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
