/**
 * 模板（11-22 主页讨论，工单 `草稿/驾驶舱/主页与模板-工单-2026-11-22.md` 第 6 条）：存起来的一棵树，下次新开母节点时整棵开出来。
 * 用户：「图纸模板只能在创建母节点的时候加载。当然一张图纸可能有好几个母节点」「一棵树」「起头节点不一定是 plan，按图纸自己定」「蓝图就是蓝图，新的这个就叫模板」。
 *
 * 一个模板＝一个文件夹：
 *   TEMPLATE.yaml   name、summary（什么时候选它）、nodes：每个位置 { key, name, type, master?, description?, after? }，
 *                   after 是同一份里另一项的 key，不写＝这棵树的根（只能有一个根）。根就是先开口的那个。
 *   大师/<名>/MASTER.md   树里用到的、用户自己存的大师卡（系统自带的不带）。
 * 只记队伍长什么样：不带对话、版本、事件、收件箱、文件夹里的文件、写给节点的那份。
 *
 * 放哪：系统自带的在 `blueprint/模板/<名>/`，用户存的在 `~/.blueprint/templates/<名>/`（和大师卡、预设一样，所有项目共用）；同名用户的优先。
 * 用：整棵建成新的一棵树（最上面一排），全部停着；复印不是链接，开出来以后各改各的。带来的大师卡同名的已经有了（用户的、自带的）就用已有的，不覆盖。
 */
import { 类型们 } from '../../defaults/src/内核/节点.js'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { parse, stringify } from 'yaml'
import { bundle根 } from './插件目录.js'
import { 大师夹, 大师们, 认大师名 } from './大师.js'
import { 开信息库, 事务, 节点Of, 根们, 下一层们, 开节点, 节点文件, 写节点文件 } from '../../defaults/src/内核/index.js'

/** 用户存的模板。测试时可以用环境变量 BLUEPRINT_TEMPLATES_DIR 换掉。 */
export const 用户模板夹 = () => process.env.BLUEPRINT_TEMPLATES_DIR || join(homedir(), '.blueprint', 'templates')
/** 系统自带的模板（仓库里）。 */
export const 自带模板夹 = join(bundle根, '模板')
/**
 * 编辑模板用的那张空白蓝图放在这里（11-24 用户：「新建模板就是打开一张空页面，右上角有一个保存模板按钮，然后我自己噼里啪啦添加一大堆」）。
 * 一次只留一张：再新建／修改一个模板，旧的整个清掉。不在项目保存位置里，顶栏的项目列表、主页最近都不列它。测试时用 BLUEPRINT_TEMPLATE_DRAFTS_DIR 换掉。
 */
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
    const 节点们 = 规整节点们(原.nodes)
    const 卡夹 = join(夹, '大师')
    const 带的 = existsSync(卡夹) ? readdirSync(卡夹).filter(x => !x.startsWith('.') && existsSync(join(卡夹, x, 'MASTER.md'))) : []
    return { 名, 一句: 清(原.summary), 节点们, 大师们: 带的, 夹 }
  } catch { return null }
}

/** 节点们照 key 查一遍：类型对、专家有大师、after 指得到、只有一个根、不成环。不对就抛错。回 [{ 键, 名字, 类型, 大师, 描述, 接在 }]，根在最前、照树的先后。 */
export function 规整节点们(原们) {
  if (!Array.isArray(原们) || !原们.length) throw new Error('模板里一个节点都没有')
  const 们 = 原们.map((x, i) => ({
    键: 清(x?.key ?? x?.键) || `n${i + 1}`, 名字: 清(x?.name ?? x?.名字).slice(0, 60), 类型: 清(x?.type ?? x?.类型) || '普通',
    大师: 清(x?.master ?? x?.大师) || null, 描述: 清(x?.description ?? x?.描述).slice(0, 20_000), 接在: 清(x?.after ?? x?.接在) || null,
  }))
  const 键们 = new Set()
  for (const x of 们) {
    if (键们.has(x.键)) throw new Error(`模板里有两个「${x.键}」`)
    键们.add(x.键)
    if (!x.名字) throw new Error('模板里有节点没写名字')
    if (!类型们.includes(x.类型)) throw new Error(`「${x.名字}」的类型「${x.类型}」不认识`)
    if (x.类型 === '专家' && !x.大师) throw new Error(`「${x.名字}」是专家，要写哪位大师`)
    if (x.类型 !== '专家') x.大师 = null
  }
  const 根们 = 们.filter(x => !x.接在)
  if (根们.length !== 1) throw new Error('一个模板是一棵树：只能有一个节点不接在别人后面')
  for (const x of 们) if (x.接在 && !键们.has(x.接在)) throw new Error(`「${x.名字}」接在「${x.接在}」后面，可模板里没有它`)
  const 排 = [], 走 = (x, 路) => { if (路.has(x.键)) throw new Error('模板里接成了一个圈'); 排.push(x); for (const 下 of 们.filter(y => y.接在 === x.键)) 走(下, new Set([...路, x.键])) }
  走(根们[0], new Set())
  if (排.length !== 们.length) throw new Error('模板里有节点接不到根上')
  return 排
}

/**
 * 删自带的（11-25 用户：「首页模板这里，删除怎么点不了」）＝在这台电脑上藏起来：名字记在用户那一层的 `.删掉的.json`，仓库里那份不动；
 * 以后存一个同名的模板，它就不算藏着了。
 */
const 藏单 = () => join(用户模板夹(), '.删掉的.json')
const 读藏 = () => { try { const v = JSON.parse(readFileSync(藏单(), 'utf8')); return new Set(Array.isArray(v) ? v.map(清).filter(Boolean) : []) } catch { return new Set() } }
const 记藏 = 们 => { mkdirSync(用户模板夹(), { recursive: true }); writeFileSync(藏单(), JSON.stringify([...们].sort(), null, 2) + '\n') }

const 一夹的 = (夹, 层) => existsSync(夹) ? readdirSync(夹).filter(x => !x.startsWith('.')).map(x => 读模板(join(夹, x))).filter(Boolean).map(模 => ({ ...模, 层 })) : []
/** 所有模板：名 → 模板（带 `层`：自带、用户），照名字排；同名的用户的优先。 */
export function 模板们() {
  const 们 = new Map()
  for (const 模 of 一夹的(用户模板夹(), '用户')) if (!们.has(模.名)) 们.set(模.名, 模)
  const 藏 = 读藏()
  for (const 模 of 一夹的(自带模板夹, '自带')) if (!们.has(模.名) && !藏.has(模.名)) 们.set(模.名, 模)
  return new Map([...们].sort(([a], [b]) => a.localeCompare(b)))
}
export const 模板Of = 名 => 模板们().get(清(名)) || null

/** 给界面的样子：名、一句、自带不自带、树（每个位置的名字、类型、大师、接在谁）。 */
export const 模板行 = 模 => ({ 名: 模.名, 一句: 模.一句, 系统: 模.层 === '自带',
  节点们: 模.节点们.map(x => ({ 键: x.键, 名字: x.名字, 类型: x.类型, 大师: x.大师, 接在: x.接在, 描述: 卡上一行(x.描述) })) })

/** 写给这个节点的话（11-24 修）：它自己的文件整段（加节点面板里的「关键信息」就写在那里）；没有文件才用卡上那一行。原来只存卡上那一行，后面全丢了。 */
const 写给它的话 = (根, 节) => 清(节点文件(根, 节.编号)) || 清(节.描述)
/** 卡上那一行：写给它的话的第一行，最多 80 字（和加节点面板的 描述Of 一样）。 */
const 卡上一行 = 话 => String(话 || '').split('\n').map(行 => 行.trim()).find(Boolean)?.slice(0, 80) || ''

/**
 * 把图上一棵树存成模板（存在用户那一层）。`编号` 要是母节点（不接在别人后面）。同名的用户模板已经有了就退回，除非 `覆盖`。
 * 树里用到的用户自己的大师卡整张带上；系统自带的卡不带（谁那里都有）。回存好的模板。
 */
export function 存成模板(根, 编号, { 名, 一句 = '', 覆盖 = false } = {}) {
  const 模名 = 认模板名(名)
  const 库 = 开信息库(根)
  if (!库) throw new Error('这个文件夹不是 Blueprint 项目')
  const 头 = 节点Of(库, 编号)
  if (!头) throw new Error(`没有节点 ${清(编号)}`)
  if (头.上一层) throw new Error('只能把一棵树的母节点存成模板')
  const 们 = [], 走 = (节, 接在) => { 们.push({ key: 节.编号, name: 节.名字, type: 节.类型, ...(节.类型 === '专家' && 节.专家 ? { master: 节.专家 } : {}), ...(写给它的话(根, 节) ? { description: 写给它的话(根, 节) } : {}), ...(接在 ? { after: 接在 } : {}) }); for (const 下 of 下一层们(库, 节.编号)) 走(下, 节.编号) }
  走(头, null)
  规整节点们(们)
  const 夹 = join(用户模板夹(), 模名)
  if (existsSync(夹)) {
    if (!覆盖) throw new Error(`已经有一个模板叫「${模名}」了，换个名字`)
    rmSync(夹, { recursive: true, force: true })
  }
  mkdirSync(夹, { recursive: true })
  const 藏 = 读藏()
  if (藏.delete(模名)) 记藏(藏)
  const 卡们 = 大师们()
  for (const 大名 of new Set(们.map(x => x.master).filter(Boolean))) {
    const 卡 = 卡们.get(大名)
    if (卡 && !卡.自带) cpSync(卡.夹, join(夹, '大师', 大名), { recursive: true })
  }
  writeFileSync(join(夹, 'TEMPLATE.yaml'), stringify({ name: 模名, summary: 清(一句).slice(0, 600), nodes: 们 }))
  return 读模板(夹)
}

/**
 * 编辑模板那张蓝图上的「保存模板」：图上只能有一棵树，整棵存进用户那一层。`原名`＝改的是哪个模板（新建的没有）：
 * 名字没换就覆盖它（改系统自带的＝存一份同名的用户模板，以后用户的优先）；换了名字，原来那个是用户存的就删掉（等于改名），自带的留着。
 */
export function 存图成模板(根, { 名, 一句 = '', 原名 = '' } = {}) {
  const 库 = 开信息库(根)
  if (!库) throw new Error('这个文件夹不是 Blueprint 项目')
  const 树们 = 根们(库)
  if (!树们.length) throw new Error('图上还没有节点，先加几个再存')
  if (树们.length > 1) throw new Error(`一个模板是一棵树，图上现在有 ${树们.length} 棵：把别的接到一棵下面，或者删掉再存`)
  const 新名 = 认模板名(名), 旧 = 清(原名)
  const 模 = 存成模板(根, 树们[0].编号, { 名: 新名, 一句, 覆盖: 新名 === 旧 })
  if (旧 && 旧 !== 新名 && 模板Of(旧)?.层 === '用户') 删模板(旧)
  return 模
}

/** 删一个模板。用户存的删掉文件夹（盖着同名自带的，自带的就回来）；自带的在这台电脑上藏起来。 */
export function 删模板(名) {
  const 模 = 模板Of(名)
  if (!模) throw new Error(`没有模板「${清(名)}」`)
  if (模.层 === '自带') { const 藏 = 读藏(); 藏.add(模.名); 记藏(藏) }
  else rmSync(模.夹, { recursive: true, force: true })
  return { 名: 模.名 }
}

/**
 * 照模板在这张蓝图上开一棵新的树（最上面一排），全部停着。带来的大师卡，同名的已经有了就用已有的，没有的装进用户那一层。
 * 写给每个节点的那份先放模板里这个位置的描述（它一开始就知道自己管什么）。回 { 编号（根）, 编号们 }。
 */
export async function 用模板(根, 名, { 节点们: 改过的 } = {}) {
  const 模 = 模板Of(名)
  if (!模) throw new Error(`没有模板「${清(名)}」`)
  const 库 = 开信息库(根)
  if (!库) throw new Error('这个文件夹不是 Blueprint 项目')
  const 节点们 = 改过的 ? 规整预览节点们(改过的, 模) : 模.节点们
  const 已有 = 大师们()
  for (const 卡名 of 模.大师们) if (!已有.has(卡名)) cpSync(join(模.夹, '大师', 卡名), join(大师夹(), 卡名), { recursive: true })
  const 号们 = new Map()
  事务(库, () => {
    for (const x of 节点们) 号们.set(x.键, 开节点(库, { 类型: x.类型, 名字: x.名字, 描述: 卡上一行(x.描述), 上一层: x.接在 ? 号们.get(x.接在) : null, 专家: x.大师 }))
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
  const 模描述 = new Map((模?.节点们 || []).map(x => [x.键, x.描述]))
  const 们 = 原们.map((x, i) => {
    const 键 = 清(x?.键 ?? x?.key) || `p${i + 1}`
    const 描述 = x?.描述 != null ? 清(x.描述).slice(0, 20_000) : 清(模描述.get(键))
    return { 键, 名字: 清(x?.名字 ?? x?.name).slice(0, 60), 类型: 清(x?.类型 ?? x?.type) || '普通', 大师: 清(x?.大师 ?? x?.master) || null, 描述, 接在: 清(x?.接在 ?? x?.after) || null }
  })
  const 键们 = new Set()
  for (const x of 们) {
    if (键们.has(x.键)) throw new Error(`预览里有两个「${x.键}」`)
    键们.add(x.键)
    if (!x.名字) throw new Error('预览里有节点没写名字')
    if (!类型们.includes(x.类型)) throw new Error(`「${x.名字}」的类型「${x.类型}」不认识`)
    if (x.类型 === '专家' && !x.大师) throw new Error(`「${x.名字}」是专家，要写哪位大师`)
    if (x.类型 !== '专家') x.大师 = null
  }
  for (const x of 们) if (x.接在 && !键们.has(x.接在)) throw new Error(`「${x.名字}」接在「${x.接在}」后面，可预览里没有它`)
  const 排 = [], 走 = (x, 路) => { if (路.has(x.键)) throw new Error('预览里接成了一个圈'); 排.push(x); for (const 下 of 们.filter(y => y.接在 === x.键)) 走(下, new Set([...路, x.键])) }
  for (const 根 of 们.filter(x => !x.接在)) 走(根, new Set())
  if (排.length !== 们.length) throw new Error('预览里有节点接不到第一层上')
  return 排
}
