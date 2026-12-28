/**
 * 模板保存一组相连的节点、分工、摆放与模型设置。TEMPLATE.yaml 记录 nodes 和 direction，
 * 附带的大师卡保存在 大师/。普通归属树由 after 与 parallelGroup 表示，
 * 有独立连线时用 links 保存全部实际连接。文字图纸还可保存经验，活动会话和运行状态留在项目里。
 */
import { 读节点文字, 规整图纸文字, 图纸文字入包, 安放图纸文字, 文字附卡过滤 } from './图纸文字.js'
import { 存快照, 改编来源, 附卡过滤, 可删资产, 作品身份, 卡片公开状态, 资产指纹, 改副本名, 关联版本项目 } from './资产版本.js'
import { 类型们, 节点们 as 图上节点, 独立摆放, 设独立摆放, 连线们 as 图上连线, 连节点, 并行母组Of, 设并行母组, 卡片偏移, 设卡片偏移, 节点模型, 设节点模型, 改外部 } from '../../defaults/src/内核/节点.js'
import { 外部模型Of } from '../../defaults/src/外部agent/开关.js'
import { Agent按类型 } from '../../defaults/src/外部agent/目录.js'
import { 图纸可达, 图纸层级 } from '../../defaults/src/内核/图纸关系.js'
import { 节点规格, 是旧内置岗位 } from '../../defaults/src/内核/节点规格.js'
import { createHash, randomUUID } from 'node:crypto'
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { parse, stringify } from 'yaml'
import { bundle根 } from './插件目录.js'
import { 导入本机示例 } from './示例导入.js'
import { 大师夹, 大师们, 大师Of, 认大师名 } from './大师.js'
import { 开信息库, 事务, 节点Of, 开节点, 节点文件, 节点文件相对, 写节点文件, 项目信息, 记项目信息 } from '../../defaults/src/内核/index.js'

export const 模板节点上限 = 300

// 旧版模板和在线目录的缩略图一律横排。
export function 模板方向Of(direction) {
  if (direction === undefined || direction === 'horizontal') return '横'
  if (direction === 'vertical') return '竖'
  throw new Error('图纸方向无效')
}
export function 模板方向入包(方向) {
  if (方向 === '横') return 'horizontal'
  if (方向 === '竖') return 'vertical'
  throw new Error('图纸方向无效')
}

/** 用户存的模板。测试时可以用环境变量 BLUEPRINT_TEMPLATES_DIR 换掉。 */
export const 用户模板夹 = () => process.env.BLUEPRINT_TEMPLATES_DIR || join(homedir(), '.blueprint', 'templates')
/** 系统自带的模板（仓库里）。 */
export const 自带模板夹 = join(bundle根, '模板')
const 模板回收夹 = () => join(用户模板夹(), '.回收站')
/** 每份图纸有各自的编辑画布，未完成的草稿也可重开。项目列表不展示这些画布。 */
export const 模板草稿夹 = () => process.env.BLUEPRINT_TEMPLATE_DRAFTS_DIR || join(homedir(), '.blueprint', '模板草稿')

const 清 = v => String(v ?? '').trim()

/** 模板名也是文件夹名，规矩和大师卡一样。 */
export const 认模板名 = 名 => { try { return 认大师名(名) } catch (e) { throw new Error(String(e.message).replace('大师要写名字', '模板要写名字')) } }

/** 读一个模板文件夹：{ 名, 一句, 节点们, 大师们（带着的卡名）, 夹 }；读不了、不成一棵树 → null。 */
export function 读模板(夹) {
  try {
    const 原 = parse(readFileSync(join(夹, 'TEMPLATE.yaml'), 'utf8')) ?? {}
    const 名 = 清(原.name)
    if (!名) return null
    const 节点们 = 规整节点们(原.nodes, { 连线们: 原.links })
    const 卡夹 = join(夹, '大师')
    const 带的 = existsSync(卡夹) ? readdirSync(卡夹).filter(x => !x.startsWith('.') && !是旧内置岗位(x) && existsSync(join(卡夹, x, 'MASTER.md'))) : []
    return { 名, 一句: 清(原.summary), 图纸方向: 模板方向Of(原.direction), 节点们,
      ...(原.links != null ? { 连线们: 规整模板连线(原.links, 节点们) } : {}), 大师们: 带的, 夹 }
  } catch { return null }
}

/** 模板内的组号只在这一份模板中有效。落库时按成员的实际编号新建组。 */
function 模板母组们(节点们) {
  const 组们 = new Map()
  for (const x of 节点们) if (x.并行母组) {
    if (!组们.has(x.并行母组)) 组们.set(x.并行母组, [])
    组们.get(x.并行母组).push(x)
  }
  for (const 们 of 组们.values()) {
    if (们.length < 2 || 们.some(x => x.接在 !== 们[0].接在)) throw new Error('并行母节点要在同一层，至少有两个成员')
  }
  return 组们
}

export function 模板模型Of(值) {
  if (值 == null) return null
  const { provider, model, reasoningEffort } = 值
  const 合法 = 字 => typeof 字 === 'string' && !!字.trim() && 字.length <= 200 && !/[\x00-\x1f\x7f]/.test(字)
  if (!合法(provider) || !合法(model) || (reasoningEffort != null && !合法(reasoningEffort))) throw new Error('节点模型设置无效')
  return { provider: provider.trim(), model: model.trim(), ...(reasoningEffort ? { reasoningEffort: reasoningEffort.trim() } : {}) }
}

function 模板位置(位置, 可自动 = false) {
  if (位置 == null) return null
  if (typeof 位置 !== 'object' || Array.isArray(位置)) throw new Error('图纸位置无效')
  if (可自动 && !Object.keys(位置).length) return {}
  const { x, y } = 位置
  if (![x, y].every(n => Number.isSafeInteger(n) && Math.abs(n) <= 10_000_000)) throw new Error('图纸位置无效')
  return { x, y }
}

function 模板节点设置(节, 类型) {
  const 模型 = Agent按类型[类型] ? null : 模板模型Of(节.模型 ?? 节.model)
  const 外部模型 = Agent按类型[类型] ? 外部模型Of(节.外部模型 ?? 节.externalModel, 类型) : null
  const 独立摆放 = 模板位置(节.独立摆放 ?? 节.position, true)
  const 卡片偏移 = 模板位置(节.卡片偏移 ?? 节.offset)
  return { ...(模型 ? { 模型 } : {}), ...(外部模型 ? { 外部模型 } : {}),
    ...(独立摆放 ? { 独立摆放 } : {}), ...(卡片偏移 ? { 卡片偏移 } : {}) }
}

export function 模板节点设置入包(节) {
  return { ...图纸文字入包(节), ...(节.模型 ? { model: 节.模型 } : {}), ...(节.外部模型 ? { externalModel: 节.外部模型 } : {}),
    ...(节.独立摆放 ? { position: 节.独立摆放 } : {}), ...(节.卡片偏移 ? { offset: 节.卡片偏移 } : {}) }
}

export function 规整模板连线(原们, 节点们) {
  const 节点上限 = Math.max(模板节点上限, 节点们.length)
  if (!Array.isArray(原们) || 原们.length > 节点上限 * (节点上限 - 1) / 2) throw new Error('模板连线数量无效')
  const 键们 = 节点们.map(x => x.键), 在 = new Set(键们), 已有线 = new Set()
  const 线们 = []
  for (const 线 of 原们) {
    const 从 = 清(线?.从 ?? 线?.from), 到 = 清(线?.到 ?? 线?.to)
    if (!在.has(从) || !在.has(到)) throw new Error('连线两端都必须是模板里的节点')
    const 键 = JSON.stringify([从, 到])
    if (已有线.has(键)) continue
    已有线.add(键)
    线们.push({ 从, 到 })
  }
  图纸层级(键们, 线们)
  return 线们
}

function 同一张图(节点们, 连线们, 起点) {
  const 邻居 = new Map(节点们.map(x => [x.键, []])), 各组首张 = new Map()
  const 接 = (甲, 乙) => { 邻居.get(甲).push(乙); 邻居.get(乙).push(甲) }
  for (const { 从, 到 } of 连线们) 接(从, 到)
  for (const { 键, 并行母组 } of 节点们) if (并行母组) {
    if (各组首张.has(并行母组)) 接(键, 各组首张.get(并行母组))
    else 各组首张.set(并行母组, 键)
  }
  return 图纸可达(邻居, [起点])
}

/** 旧模板按归属树读取，带实际连线的模板验证其协作图。 */
export function 规整节点们(原们, { 连线们 } = {}) {
  if (!Array.isArray(原们) || !原们.length) throw new Error('模板里一个节点都没有')
  const 们 = 原们.map((x, i) => {
    const 并行母组 = 清(x?.parallelGroup ?? x?.并行母组)
    const { 类型, 大师, 名字 } = 节点规格(清(x?.type ?? x?.类型) || '普通', 清(x?.master ?? x?.大师) || null, 清(x?.name ?? x?.名字).slice(0, 60))
    return {
      键: 清(x?.key ?? x?.键) || `n${i + 1}`, 名字, 类型,
      ...(/^[0-9a-f-]{36}$/.test(x?.stableId ?? x?.稳定标识) ? { 稳定标识:x.stableId ?? x.稳定标识 } : {}),
      大师, 描述: 清(x?.description ?? x?.描述).slice(0, 20_000), 接在: 清(x?.after ?? x?.接在) || null,
      ...(并行母组 ? { 并行母组 } : {}), ...模板节点设置(x ?? {}, 类型), ...规整图纸文字(x ?? {}),
    }
  })
  const 键们 = new Set()
  for (const x of 们) {
    if (键们.has(x.键)) throw new Error(`模板里有两个「${x.键}」`)
    键们.add(x.键)
    if (!x.名字) throw new Error('模板里有节点没写名字')
    if (!类型们.includes(x.类型)) throw new Error(`「${x.名字}」的类型「${x.类型}」不认识`)
    if (x.类型 === '专家' && !x.大师) throw new Error(`「${x.名字}」是专家，要写哪位大师`)
    if (x.类型 === '普通') x.大师 = null
  }
  const 根们 = 们.filter(x => !x.接在)
  模板母组们(们)
  if (连线们 == null && 根们.length !== 1 && (!根们[0]?.并行母组 || 根们.some(x => x.并行母组 !== 根们[0].并行母组))) throw new Error('一个模板只能有一个根节点或一组并行母节点')
  for (const x of 们) if (x.接在 && !键们.has(x.接在)) throw new Error(`「${x.名字}」接在「${x.接在}」后面，可模板里没有它`)
  const 排 = [], 走 = (x, 路) => { if (路.has(x.键)) throw new Error('模板里接成了一个圈'); 排.push(x); for (const 下 of 们.filter(y => y.接在 === x.键)) 走(下, new Set([...路, x.键])) }
  for (const 根 of 根们) 走(根, new Set())
  if (排.length !== 们.length) throw new Error('模板里有节点接不到根上')
  if (连线们 != null) 规整模板连线(连线们, 排) // 显式连线也能描述独立的工作节点。
  return 排
}

const 商店记录名 = '.商店.json'
function 读商店记录(夹) {
  try {
    const 记录 = JSON.parse(readFileSync(join(夹, 商店记录名), 'utf8'))
    if (记录?.kind === 'blueprint' && typeof 记录.id === 'string' && typeof 记录.version === 'string') return 记录
  } catch { /* 自建模板没有商店来源。 */ }
  return null
}

// 进入编辑草稿时节点会重新编号，只比较名字、分工、内容和相对连接关系。
export function 模板内容指纹(模) {
  const 序号 = new Map(模.节点们.map((节, i) => [节.键, i]))
  const 组号 = new Map()
  const 节点 = 模.节点们.map(节 => {
    if (节.并行母组 && !组号.has(节.并行母组)) 组号.set(节.并行母组, 组号.size)
    const 设置 = 模板节点设置入包(节)
    return [节.名字, 节.类型, 节.大师, 节.描述, 序号.get(节.接在), 组号.get(节.并行母组),
      ...(Object.keys(设置).length ? [设置] : [])]
  })
  const 实际线 = 模.连线们?.map(x => [序号.get(x.从), 序号.get(x.到)].join(':')).sort()
  const 结构线 = 模板结构线(模.节点们).map(x => [序号.get(x.从), 序号.get(x.到)].join(':')).sort()
  const 内容 = [模.名, 模.一句, 节点, ...(实际线 && JSON.stringify(实际线) !== JSON.stringify(结构线) ? [实际线] : [])]
  // 保持旧横排模板的指纹，避免已安装的图纸在升级后全部被标为已修改。
  if (模.图纸方向 === '竖') 内容.push('vertical')
  return createHash('sha256').update(JSON.stringify(内容)).digest('hex')
}

function 模板结构线(节点们) {
  const 按键 = new Map(节点们.map(x => [x.键, x])), 组们 = 模板母组们(节点们)
  return 节点们.flatMap(x => {
    const 母 = 按键.get(x.接在)
    return 母 ? (组们.get(母.并行母组) ?? [母]).map(n => ({ 从: n.键, 到: x.键 })) : []
  })
}

function 模板来源(模) {
  const 记录 = 读商店记录(模.夹)
  if (!记录) return { 系统: false }
  if (记录.copy) return { 系统:false, ...(记录.protected ? {受保护:true} : {}) }
  return { 系统: false, ...(记录.protected ? {受保护:true} : {}), 商店版本: 记录.version, 商店编号: 记录.id, 已修改: !!记录.templateHash && 记录.templateHash !== 模板内容指纹(模) }
}

const 一夹的 = 夹 => existsSync(夹) ? readdirSync(夹).filter(x => !x.startsWith('.')).map(x => 读模板(join(夹, x))).filter(Boolean) : []
const 导入示例模板 = () => 导入本机示例({
  根: 用户模板夹(), 例夹: 自带模板夹, 类型: '模板', 认名: 认模板名, 读取: 一夹的,
  旧回收键: 名 => '模板-0-旧版示例-' + 名,
})

/** 所有模板按名字排列，示例和自建模板使用同一个本机库。 */
export function 模板们({ 只读 = false } = {}) {
  if (!只读) 导入示例模板()
  const 们 = new Map()
  for (const 模 of 一夹的(用户模板夹())) if (!们.has(模.名)) 们.set(模.名, { ...模, 层: '用户' })
  return new Map([...们].sort(([a], [b]) => a.localeCompare(b)))
}
export const 模板Of = 名 => 模板们().get(清(名)) || null

/** 给界面的模板名称、说明、来源和节点结构。 */
export const 模板行 = 模 => ({ 名: 模.名, 一句: 模.一句, 图纸方向: 模.图纸方向, ...模板来源(模), ...作品身份(模.夹,模.名), ...卡片公开状态(模.夹),
  updated: lstatSync(join(模.夹, 'TEMPLATE.yaml'), { throwIfNoEntry: false })?.mtimeMs ?? 0,
  ...(模.连线们 ? { 连线们: 模.连线们 } : {}),
  节点们: 模.节点们.map(x => ({ 键: x.键, 名字: x.名字, 类型: x.类型, 大师: x.大师, 接在: x.接在,
    ...(x.并行母组 ? { 并行母组: x.并行母组 } : {}), ...模板节点设置(x, x.类型), 描述: 卡上一行(x.描述) })) })

/** 写给这个节点的话（11-24 修）：它自己的文件整段（加节点面板里的「关键信息」就写在那里）；没有文件才用卡上那一行。原来只存卡上那一行，后面全丢了。 */
function 写给它的话(根, 节) {
  const 路 = 节点文件相对(节.编号,根), 文件 = join(根,路)
  if (lstatSync(文件,{throwIfNoEntry:false})?.isFile() && realpathSync(文件) === join(realpathSync(根),路)) {
    const 文 = 清(节点文件(根,节.编号))
    if (文) return 文
  }
  // 外部会话的卡片可能自动带有 “Agent · 本机工作路径”。
  return 清(节.描述).replace(/ · (?:\/|[a-z]:[\\/]|\\\\).*$/i,'')
}
/** 卡上那一行：写给它的话的第一行，最多 80 字（和加节点面板的 描述Of 一样）。 */
const 卡上一行 = 话 => String(话 || '').split('\n').map(行 => 行.trim()).find(Boolean)?.slice(0, 80) || ''

/**
 * 把图上一棵树存成模板（存在用户那一层）。`编号` 要是母节点（不接在别人后面）。同名的用户模板已经有了就退回，除非 `覆盖`。
 * 树里用到的用户自己的大师卡整张带上；系统自带的卡不带（谁那里都有）。回存好的模板。
 */
export function 存成模板(根, 编号, { 名, 一句 = '', 覆盖 = false, 原名 = '', 副本来源 = '', 整图 = false, 默认方向 = '竖', 自动 = false, 对话们 } = {}) {
  const 模名 = 认模板名(名)
  const 库 = 开信息库(根)
  if (!库) throw new Error('这个文件夹不是 Blueprint 项目')
  const 头 = 节点Of(库, 编号)
  const direction = 模板方向入包(项目信息(库, '图纸方向') ?? 默认方向)
  if (!头 || 头.隐藏) throw new Error(`没有节点 ${清(编号)}`)
  if (头.上一层 && !整图) throw new Error('只能把一棵树的母节点存成模板')
  const 全图 = 图上节点(库).filter(节 => !节.隐藏 && (!对话们 || 对话们.has(节.编号))).map(节 => ({
    ...节, 键: 节.编号, 并行母组: 并行母组Of(库, 节.编号),
  }))
  const 可见 = new Set(全图.map(x => x.编号))
  const 全线 = 图上连线(库).filter(x => 可见.has(x.从) && 可见.has(x.到))
  const 连通 = 同一张图(全图, 全线, 头.编号)
  const 范围 = 整图 && (对话们 || 项目信息(库,'保留独立图纸节点')) ? 可见 : 连通
  if (整图 && 范围.size !== 全图.length) throw Object.assign(new Error('图上有多组未连接的节点，请连成一张图再保存'), { 仅草稿:true })
  if (范围.size > 模板节点上限) throw Object.assign(new Error(`一张模板最多支持 ${模板节点上限} 个节点`), { 仅草稿:true })
  // 画布重新打开时工作编号会变化。稳定标识只用于本地版本对照，不随市场下载包传播。
  const 标识们 = 整图 ? JSON.parse(项目信息(库,'模板节点标识') || '{}') : {}
  const 们 = [], 组们 = new Map()
  const 卡们 = 大师们()
  for (const 节 of 全图) if (范围.has(节.编号)) {
    const 组 = 节.并行母组, 描述 = 写给它的话(根, 节)
    const 项 = { key: 节.编号, name: 节.名字, type: 节.类型,
      stableId: 标识们[节.编号] ??= randomUUID(),
      ...读节点文字(根,库,节.编号,对话们?.get(节.编号),节.专家 && 大师Of(节.专家,卡们)),
      ...(节.专家 ? { master: 节.专家 } : {}), ...(描述 ? { description: 描述 } : {}),
      ...(范围.has(节.上一层) ? { after: 节.上一层 } : {}),
      ...模板节点设置入包({ 模型: 节点模型(库, 节.编号), 外部模型: 节.外部?.模型,
        独立摆放: 独立摆放(库, 节.编号), 卡片偏移: 卡片偏移(库, 节.编号) }) }
    们.push(项)
    if (组) {
      if (!组们.has(组)) 组们.set(组, [])
      组们.get(组).push(项)
    }
  }
  // 组里只剩一张卡时，原来的其他成员可能还在回收站，模板只保留图上仍并行的成员。
  for (const 组 of 组们.values()) if (组.length > 1) for (const 项 of 组) 项.parallelGroup = 组[0].key
  const links = 全线.filter(x => 范围.has(x.从) && 范围.has(x.到)).map(x => ({ from: x.从, to: x.到 }))
  const 规范 = 规整节点们(们, { 连线们: links })
  const 归属线 = new Set(模板结构线(规范).map(x => JSON.stringify([x.从, x.到])))
  const 需存实际线 = 范围.size !== 连通.size || links.length !== 归属线.size || links.some(x => !归属线.has(JSON.stringify([x.from, x.to])))
  导入示例模板()
  let 副本记录, 副本夹
  if (副本来源) {
    const 模们 = 模板们(), 来源 = 模们.get(副本来源)
    if (!来源) throw new Error('找不到原模板，请重新打开')
    const 名字键 = 文 => 文.normalize('NFC').toLowerCase()
    if (覆盖 || 原名 || [...模们.keys()].some(文 => 名字键(文) === 名字键(模名))) throw new Error('名称已被使用，请换一个名字')
    // 副本不继承发布身份，受保护图纸仍然禁止再次发布。
    副本夹 = 来源.夹
    const 记录 = 读商店记录(来源.夹)
    if (!记录 && existsSync(join(来源.夹, 商店记录名))) throw new Error('无法确认模板来源')
    if (记录?.protected) 副本记录 = { kind:'blueprint', id:randomUUID(), version:记录.version, protected:true, copy:true }
  }
  if (项目信息(库,'受限图纸') === '1' && !副本记录)
    副本记录 = {kind:'blueprint', id:randomUUID(), version:'1', protected:true, copy:true}
  const 夹 = join(用户模板夹(), 模名)
  const 已有 = existsSync(夹)
  if (已有 && !覆盖) throw new Error(`已经有一个模板叫「${模名}」了，换个名字`)
  const 原模板 = 原名 && 原名 !== 模名 ? 模板Of(原名) : null
  const 旧夹 = 原模板?.夹 ?? (已有 ? 夹 : null)
  const 商店记录 = 旧夹 && 读商店记录(旧夹)
  // 先写完整副本，写入失败时原模板和附带的岗位仍可用。
  mkdirSync(用户模板夹(), { recursive: true })
  const 临时 = join(用户模板夹(), '.保存模板-' + randomUUID())
  const 备份 = join(用户模板夹(), '.替换模板-' + randomUUID())
  mkdirSync(临时)
  try {
    for (const 大名 of new Set(们.map(x => x.master).filter(Boolean))) {
      // 现有图纸里带的岗位不能因同名本机岗位后来改名、编辑或删除而被自动替换。
      const 附卡 = (旧夹 || 副本夹) && join(旧夹 || 副本夹, '大师', 认大师名(大名))
      if (附卡 && existsSync(join(附卡, 'MASTER.md'))) {
        cpSync(附卡, join(临时, '大师', 大名), { recursive: true, filter: 附卡过滤 })
        continue
      }
      const 卡 = 大师Of(大名,卡们)
      if (卡 && 卡.名 !== 大名) for (const 节 of 们) if (节.master === 大名) 节.master = 卡.名
      if (卡 && !卡.自带) cpSync(卡.夹, join(临时, '大师', 卡.名), { recursive: true, filter: 对话们 ? 文字附卡过滤(卡.夹) : 附卡过滤 })
    }
    writeFileSync(join(临时, 'TEMPLATE.yaml'), stringify({ name: 模名, summary: 清(一句).slice(0, 600), direction, nodes: 们,
      ...(需存实际线 ? { links } : {}) }))
    if (副本记录 && !商店记录?.protected) {
      writeFileSync(join(临时, 商店记录名), JSON.stringify(副本记录) + '\n')
    } else if (商店记录) {
      // 旧版只记录了商品身份，第一次编辑前补上本地内容基准。
      商店记录.templateHash ??= 模板内容指纹(读模板(旧夹))
      writeFileSync(join(临时, 商店记录名), JSON.stringify(商店记录) + '\n')
    }
    if (旧夹) {
      const 已删 = (读模板(旧夹)?.节点们.length || 0) - 们.length
      if (自动 && 资产指纹(旧夹) === 资产指纹(临时)) return 读模板(旧夹)
      存快照(旧夹, null, 临时, { auto:自动, important:已删 >= 2 })
    }
    if (旧夹) renameSync(旧夹, 备份)
    try { renameSync(临时, 夹) }
    catch (error) {
      if (旧夹) renameSync(备份, 旧夹)
      throw error
    }
  } finally { rmSync(临时, { recursive: true, force: true }) }
  if (旧夹) rmSync(备份, { recursive: true, force: true })
  if (整图) 记项目信息(库, '模板节点标识', JSON.stringify(标识们))
  return 读模板(夹)
}

/**
 * 编辑模板那张蓝图上的「保存模板」：图上只能有一棵树，整棵存进用户那一层。`原名`＝改的是哪个模板（新建的没有）：
 * 同名保存会更新当前模板，换名会移动模板及其已有版本记录。
 */
export function 存图成模板(根, { 名, 一句 = '', 原名 = '', 副本来源 = '', 默认方向, 自动 = false } = {}) {
  const 库 = 开信息库(根)
  if (!库) throw new Error('这个文件夹不是 Blueprint 项目')
  const 头 = 图上节点(库)[0]
  if (!头) throw Object.assign(new Error('图上还没有节点，先加几个再存'), { 仅草稿:true })
  const 新名 = 认模板名(名), 旧 = 清(原名)
  return 存成模板(根, 头.编号, { 名: 新名, 一句, 覆盖: 新名 === 旧, 原名: 旧, 副本来源, 整图: true, 默认方向, 自动 })
}

function 回收项们() {
  导入示例模板()
  const 项们 = []
  const 根 = 模板回收夹()
  if (!existsSync(根)) return 项们
  if (!lstatSync(根).isDirectory()) throw new Error('模板回收站目录异常')
  for (const 项 of readdirSync(根, { withFileTypes: true })) {
    if (!项.isDirectory() || !项.name.startsWith('模板-')) continue
    const 模 = 读模板(join(根, 项.name))
    if (模) 项们.push({ 模: { ...模, 层: '用户' }, 回收键: 项.name, 删除时间: Number(项.name.split('-')[1]) || 0 })
  }
  return 项们
}

export const 回收模板们 = () => 回收项们()
  .map(({ 模, 回收键, 删除时间 = 0 }) => ({ ...模板行(模), 回收键, 删除时间 }))
  .sort((甲, 乙) => 乙.删除时间 - 甲.删除时间)

/** 保留模板及其附卡，用独立的回收键区分历次删除的同名模板。 */
export function 删模板(名) {
  const 模 = 模板Of(名)
  if (!模) throw new Error(`没有模板「${清(名)}」`)
  可删资产(模.夹)
  const 根 = 模板回收夹()
  mkdirSync(根, { recursive: true })
  if (!lstatSync(根).isDirectory() || !lstatSync(模.夹).isDirectory()) throw new Error('模板目录异常')
  renameSync(模.夹, join(根, `模板-${Date.now()}-${randomUUID()}`))
  return { 名: 模.名 }
}

export function 恢复模板(回收键) {
  const 项 = 回收项们().find(项 => 项.回收键 === 回收键)
  if (!项) throw new Error('回收站里找不到这个模板')
  const { 模 } = 项
  const 目标 = join(用户模板夹(), 认模板名(模.名))
  if (模板Of(模.名) || existsSync(目标)) throw new Error(`已有同名模板「${模.名}」，请先将它改名再恢复`)
  renameSync(模.夹, 目标)
  return { 名: 模.名 }
}

/**
 * 照模板在这张蓝图上开一棵新的树（最上面一排），全部停着。同名同内容的附卡直接复用，有改动则另存，保护本地修改。
 * 写给每个节点的那份先放模板里这个位置的描述（它一开始就知道自己管什么）。回 { 编号（根）, 编号们 }。
 */
export function 准备应用模板(名, { 节点们: 改过的, 连线们, 图纸方向, 记版本 = false } = {}) {
  const 模 = 模板Of(名)
  if (!模) throw new Error(`没有模板「${清(名)}」`)
  const 节点们 = 改过的 ? 规整预览节点们(改过的, 模) : 模.节点们
  const 本机 = 大师们(), 附卡 = new Set(模.大师们)
  for (const 节 of 节点们) if (节.大师 && !附卡.has(节.大师)) {
    const 卡 = 大师Of(节.大师,本机)
    if (!卡) throw new Error(`节点「${节.名字}」缺少岗位卡「${节.大师}」，请在图上重新选择`)
    节.大师 = 卡.名
  }
  const 母组们 = 模板母组们(节点们)
  const 结构线 = 模板结构线(节点们)
  const 指定线 = 连线们 ?? (改过的 ? null : 模.连线们)
  const 线们 = 规整模板连线(指定线 ?? [...结构线,
    ...节点们.flatMap(x => x.前置目标 ? [{ 从: x.键, 到: x.前置目标 }] : [])], 节点们)
  const 方向 = 图纸方向 ?? 模.图纸方向
  if (方向 !== '横' && 方向 !== '竖') throw new Error('图纸方向无效')
  return { 模, 节点们, 母组们, 线们, 图纸方向: 方向, ...(记版本 ? { 源指纹:资产指纹(模.夹) } : {}) }
}

// 新建项目时锁定原图纸版本，预览中的临时调整只留在本项目里。编辑草稿不登记为使用项目。
export async function 使用项目图纸(根, 计划, 项目名) {
  const { 模,源指纹 } = 计划
  if (源指纹 !== 资产指纹(模.夹)) throw new Error('图纸已变化，请重新打开再试')
  const key = 存快照(模.夹,null,null,{ important:true })
  const 套用 = await 应用已准备模板(根,计划)
  const 来源 = { name:模.名, ...关联版本项目(模,项目名,{ key }) }
  记项目信息(开信息库(根),'来源图纸',JSON.stringify(来源))
  return 套用
}

export function 来源图纸(库) {
  try {
    const { name,id,key } = JSON.parse(项目信息(库,'来源图纸') || '{}')
    if (typeof name === 'string' && name && typeof id === 'string' && /^[0-9a-f-]{36}$/.test(id)
       && typeof key === 'string' && /^历史-\d{13}-[a-f0-9]{64}$/.test(key)) return { name,id,key }
  } catch { /* 旧项目或记录损坏时不展示入口。 */ }
  return null
}

// 旧项目只记过本机版本号。找回开工时的快照，避免同名图纸升级后把改编挂错版本。
export function 项目改编来源(库) {
  const 记录 = 项目信息(库,'图纸改编自')
  if (记录) return JSON.parse(记录)
  const 来源 = 来源图纸(库)
  if (!来源) return null
  const 夹 = join(用户模板夹(),'.版本库',来源.id,来源.key)
  if (!existsSync(join(夹,商店记录名))) return null
  const 商店 = 读商店记录(夹)
  if (!商店 || !来源.key.endsWith(资产指纹(夹))) throw new Error('无法确认旧项目的图纸来源')
  if (商店.protected) 记项目信息(库,'受限图纸','1')
  const 身份 = 作品身份(夹,来源.name)
  return 身份.原作 || 身份.改编自
}

export async function 用模板(根, 名, 选项) {
  return 应用已准备模板(根, 准备应用模板(名, 选项))
}

export async function 应用已准备模板(根, { 模, 节点们, 母组们, 线们, 图纸方向 }) {
  const 库 = 开信息库(根)
  if (!库) throw new Error('这个文件夹不是 Blueprint 项目')
  const 已有 = 大师们()
  const 要用的 = new Set(节点们.map(节 => 节.大师))
  for (const 原名 of 模.大师们) if (要用的.has(原名)) {
    const 来源 = join(模.夹, '大师', 认大师名(原名))
    let 卡名 = 原名
    // 旧名仍是旧项目的入口。附带的历史节点另取名安装，不能抢占改名前的引用。
    const 本机 = 大师Of(原名,已有)
    if (本机 && (本机.名 !== 原名 || 资产指纹(本机.夹) !== 资产指纹(来源))) {
      const 摘要 = 资产指纹(来源).slice(0,8)
      for (let i = 0; ; i++) {
        const 尾 = '（' + 摘要 + (i ? '-' + i : '') + '）'
        卡名 = 原名.slice(0, 40 - 尾.length) + 尾
        if (!大师Of(卡名,已有)) break
        if (!已有.has(卡名)) continue
        const 旧 = 已有.get(卡名).夹
        const 暂 = join(大师夹(), '.比较-' + randomUUID())
        try {
          cpSync(来源, 暂, { recursive: true, filter: 附卡过滤 })
          改副本名(暂, 卡名)
          if (资产指纹(旧) === 资产指纹(暂)) break
        } finally { rmSync(暂, { recursive:true, force:true }) }
      }
      for (const 节 of 节点们) if (节.大师 === 原名) 节.大师 = 卡名
    }
    if (已有.has(卡名)) continue
    // 即便本地同名目录里缺了 MASTER.md，也不能将模板附卡混写进去。
    mkdirSync(大师夹(), { recursive: true })
    const 卡夹 = join(大师夹(), 卡名)
    try { mkdirSync(卡夹) } catch (e) {
      if (e.code === 'EEXIST') throw new Error(`本地已有节点目录「${卡名}」，请检查后再打开图纸`)
      throw e
    }
    try {
      // 目标目录已由本次 mkdir 独占。只复制目录内的条目，避免新版 Node 把空目录本身判为重名。
      for (const 文件 of readdirSync(来源)) {
        cpSync(join(来源, 文件), join(卡夹, 文件), {
          recursive: true, force: false, errorOnExist: true, filter: 附卡过滤
        })
      }
      改副本名(卡夹, 卡名)
    } catch (e) { rmSync(卡夹, { recursive: true, force: true }); throw e }
  }
  const 原作 = 改编来源(模,true)
  const 商店 = 读商店记录(模.夹)
  if (!商店 && existsSync(join(模.夹,商店记录名))) throw new Error('无法确认图纸来源')
  const 放置 = await 在库安放模板节点(根, 库, 节点们, 母组们, 线们, 图纸方向)
  if (商店?.protected) 记项目信息(库,'受限图纸','1')
  if (原作 && !项目信息(库,'图纸改编自')) 记项目信息(库,'图纸改编自',JSON.stringify(原作))
  if (模.连线们 && 同一张图(模.节点们,模.连线们,模.节点们[0].键).size !== 模.节点们.length)
    记项目信息(库,'保留独立图纸节点','1')
  return 放置
}

/** 已规整的节点结构直接放进草稿项目，等用户把整张图存成个人模板。 */
export async function 安放模板节点(根, 节点们) {
  const 库 = 开信息库(根)
  if (!库) throw new Error('这个文件夹不是 Blueprint 项目')
  return 在库安放模板节点(根, 库, 节点们, 模板母组们(节点们), 模板结构线(节点们))
}

async function 在库安放模板节点(根, 库, 节点们, 母组们, 线们, 图纸方向) {
  const 号们 = new Map()
  事务(库, () => {
    // 新项目与编辑草稿继承模板方向。追加到已有图纸时保留当前画布的方向。
    if (图纸方向 && !项目信息(库, '图纸方向') && !图上节点(库).length) 记项目信息(库, '图纸方向', 图纸方向)
    for (const x of 节点们) {
      const 号 = 开节点(库, { 类型: x.类型, 名字: x.名字, 描述: 卡上一行(x.描述), 上一层: x.接在 ? 号们.get(x.接在) : null, 专家: x.大师 })
      号们.set(x.键, 号)
      安放图纸文字(根,库,号,x)
      if (!x.接在 && x.独立摆放) 设独立摆放(库, 号, x.独立摆放)
      if (x.卡片偏移) 设卡片偏移(库, 号, x.卡片偏移)
      if (x.模型) 设节点模型(库, 号, x.模型)
      if (x.外部模型) 改外部(库, 号, 外 => ({ ...外, 模型: x.外部模型 }))
    }
    const 标识们 = JSON.parse(项目信息(库,'模板节点标识') || '{}')
    for (const x of 节点们) if (x.稳定标识) 标识们[号们.get(x.键)] = x.稳定标识
    记项目信息(库, '模板节点标识', JSON.stringify(标识们))
    for (const 组 of 母组们.values()) 设并行母组(库, 组.map(x => 号们.get(x.键)))
    const 模板号 = new Set(号们.values())
    const 实际 = new Set(线们.map(线 => JSON.stringify([号们.get(线.从), 号们.get(线.到)])))
    const 已连 = 图上连线(库).filter(x => 模板号.has(x.从) && 模板号.has(x.到))
    const 移除 = 库.prepare('DELETE FROM "连线" WHERE "从" = ? AND "到" = ?')
    let 直连 = 已连.length !== 实际.size
    for (const { 从, 到 } of 已连) if (!实际.has(JSON.stringify([从, 到]))) {
      移除.run(从, 到)
      直连 = true
    }
    for (const 线 of 线们) {
      const 从 = 号们.get(线?.从), 到 = 号们.get(线?.到)
      连节点(库, 从, 到)
    }
    if (直连) 记项目信息(库, '图纸直连', '1')
  })
  for (const x of 节点们) if (x.描述) await 写节点文件(根, 号们.get(x.键), x.描述)
  const 编号们 = 节点们.map(x => 号们.get(x.键))
  return { 编号: 编号们[0], 编号们, 键们: Object.fromEntries(节点们.map(x => [x.键, 号们.get(x.键)])) }
}

/**
 * 主页点模板先只在空白页上画一棵预览树（12-02 用户：「点开模板，一个对话都没启动，就不默认新建项目」「改名加节点不算开始」），
 * 用户在预览上改名、加、删、挪都只改界面里那一份；第一次开始、说话时才建项目，带着改过的这一份来。
 * 和存模板的规矩比，这里允许好几个根（预览上可以加一个新的第一层）；没写描述的照模板里同一个键的整段补（界面只拿到卡上一行）。
 * 回照树先后排好的 [{ 键, 名字, 类型, 大师, 描述, 接在 }]；不对就抛错。
 */
export function 规整预览节点们(原们, 模) {
  if (!Array.isArray(原们) || !原们.length) throw new Error('预览里一个节点都没有')
  if (原们.length > 模板节点上限) throw new Error(`一张模板最多支持 ${模板节点上限} 个节点`)
  const 原位 = new Map((模?.节点们 || []).map(x => [x.键, x]))
  const 们 = 原们.map((x, i) => {
    const 键 = 清(x?.键 ?? x?.key) || `p${i + 1}`
    const 描述 = x?.描述 != null ? 清(x.描述).slice(0, 20_000) : 清(原位.get(键)?.描述)
    const 前置目标 = 清(x?.前置目标)
    const 并行母组 = 清(x?.并行母组)
    const { 类型, 大师, 名字 } = 节点规格(清(x?.类型 ?? x?.type) || '普通', 清(x?.大师 ?? x?.master) || null, 清(x?.名字 ?? x?.name).slice(0, 60))
    return { 键, 名字, 类型, 大师,
      描述, 接在: 清(x?.接在 ?? x?.after) || null, ...(并行母组 ? { 并行母组 } : {}),
      ...模板节点设置(x ?? {}, 类型), ...规整图纸文字(原位.get(键) ?? {}),
      ...(前置目标 ? { 前置目标 } : {}) }
  })
  const 键们 = new Set()
  for (const x of 们) {
    if (键们.has(x.键)) throw new Error(`预览里有两个「${x.键}」`)
    键们.add(x.键)
    if (!x.名字) throw new Error('预览里有节点没写名字')
    if (!类型们.includes(x.类型)) throw new Error(`「${x.名字}」的类型「${x.类型}」不认识`)
    if (x.类型 === '专家' && !x.大师) throw new Error(`「${x.名字}」是专家，要写哪位大师`)
    if (x.类型 === '普通') x.大师 = null
  }
  for (const x of 们) if (x.接在 && !键们.has(x.接在)) throw new Error(`「${x.名字}」接在「${x.接在}」后面，可预览里没有它`)
  for (const x of 们) if (x.前置目标 && !键们.has(x.前置目标)) throw new Error(`「${x.名字}」的前置连线目标不在预览里`)
  const 排 = [], 走 = (x, 路) => { if (路.has(x.键)) throw new Error('预览里接成了一个圈'); 排.push(x); for (const 下 of 们.filter(y => y.接在 === x.键)) 走(下, new Set([...路, x.键])) }
  for (const 根 of 们.filter(x => !x.接在)) 走(根, new Set())
  if (排.length !== 们.length) throw new Error('预览里有节点接不到第一层上')
  return 排
}
