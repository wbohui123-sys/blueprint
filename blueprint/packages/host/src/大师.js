/**
 * 大师（11-21，用户：「加节点的时候增加一个选择条，可以选择已经设计好的专家。比如一个搭载了 pptskill 的 ppt 大师……」
 * 「所有项目共用」）：一张大师卡＝名字、一句（加节点面板里给用户看、分工时给节点看：什么时候选它、它做什么）、带的技能、给它自己看的岗位页。
 * 存在用户的 `~/.blueprint/masters/<名字>/MASTER.md`（和预设 `~/.blueprint/presets/` 一样，所有项目共用）：
 *
 *   ---
 *   name: PPT 大师
 *   summary: 做演示文稿……要出 PPT 的活交给它
 *   skills: [pptx]
 *   model: { provider: zai, model: glm-5.3, reasoningEffort: medium }   # 可选（12-04）：用它开的节点默认照这个模型和思考程度
 *   ---
 *   岗位页正文
 *
 * 包内示例从 `blueprint/大师/<名字>/MASTER.md` 一次性导入本机库，可改名、移入回收站和恢复。
 * 图纸大师供固定入口使用，按本机同名卡、发行包的顺序读取。
 *
 * 图上加节点选类型"专家"时选一位，节点的 `专家` 栏记大师的名字；开工时读岗位页和带的技能全文（`看得到.js` 的 专家段）。
 * 带 dsh 插件（比如 Blender）这一版没做：dsh 插件现在是整个 profile 一起装、每个节点都有，没有按节点挂的办法。
 */
import { createHash, randomUUID } from 'node:crypto'
import { 作品身份, 存快照, 可删资产, 版本库, 根据版本标识查找 } from './资产版本.js'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { parse, stringify } from 'yaml'
import { bundle根 } from './插件目录.js'
import { 导入本机示例 } from './示例导入.js'
import { Agent按类型, 外部Agent们 } from '../../defaults/src/外部agent/目录.js'
import { 是旧内置岗位 } from '../../defaults/src/内核/节点规格.js'

/** 放大师卡的地方。测试时可以用环境变量 BLUEPRINT_MASTERS_DIR 换掉。 */
export const 大师夹 = () => process.env.BLUEPRINT_MASTERS_DIR || join(homedir(), '.blueprint', 'masters')
/** 系统自带的大师卡（仓库里）。 */
export const 自带大师夹 = join(bundle根, '大师')

const 清 = v => String(v ?? '').trim()
const 大师AgentOf = 值 => Object.hasOwn(Agent按类型, 值) ? 值 : 'dsh'
function 大师外部模型们Of(值) {
  return Object.fromEntries(外部Agent们.flatMap(({ 类型 }) => {
    const 选项 = 值?.[类型]
    const model = typeof 选项?.model === 'string' ? 选项.model.trim().slice(0, 200) : ''
    const effort = typeof 选项?.effort === 'string' ? 选项.effort.trim().slice(0, 200) : ''
    return model || effort ? [[类型, { model, effort }]] : []
  }))
}
/** 名字也是文件夹名：不许空、不许带斜杠、不许点开头，最长 40 字。 */
export function 认大师名(名) {
  const 文 = 清(名).replace(/\s+/g, ' ')
  if (!文) throw new Error('大师要写名字')
  if (文.length > 40) throw new Error('名字最长 40 个字')
  if (/[\\/:*?"<>|\u0000]/.test(文) || 文.startsWith('.')) throw new Error('名字里不能有 / \\ : * ? " < > | ，也不能用点开头')
  return 文
}

/** 大师卡上的模型（12-04 用户：「自定义节点，模型和思考等级应该也是可以被选择的，不同自定义节点可以有不同的模型和思维等级」）：
 *  { provider, model, reasoningEffort? }；没写、写得不全 → null（跟项目）。 */
export function 大师模型Of(值) {
  const 字 = v => typeof v === 'string' && v.trim() && v.length <= 200 && !/[\x00-\x1f]/.test(v) ? v.trim() : ''
  const provider = 字(值?.provider), model = 字(值?.model), effort = 字(值?.reasoningEffort)
  return provider && model ? { provider, model, ...(effort ? { reasoningEffort: effort } : {}) } : null
}

/** 读一个文件夹里的 MASTER.md：{ 名, 一句, 技能们, 岗位页, 模型, 夹 }；读不了 → null。 */
export function 读大师(夹) {
  try {
    const 全 = readFileSync(join(夹, 'MASTER.md'), 'utf8')
    const 头 = 全.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
    const 声明 = 头 ? parse(头[1]) ?? {} : {}
    const 名 = 清(声明.name)
    if (!名) return null
    const 技能们 = (Array.isArray(声明.skills) ? 声明.skills : []).map(清).filter(Boolean)
    return { 名, 一句: 清(声明.summary), 技能们: [...new Set(技能们)], 岗位页: 头 ? 全.slice(头[0].length).trim() : 全.trim(),
      Agent: 固定大师们.includes(名) ? 'dsh' : 大师AgentOf(声明.agent), 模型: 大师模型Of(声明.model), 外部模型们: 大师外部模型们Of(声明.externalModels), 夹 }
  } catch { return null }
}

export const 图纸大师名 = '图纸大师'
/** 固定入口使用的内置大师。 */
export const 固定大师们 = Object.freeze([图纸大师名])
const 藏单 = () => join(大师夹(), '.删掉的.json')
const 读藏 = () => { try { const v = JSON.parse(readFileSync(藏单(), 'utf8')); return new Set(Array.isArray(v) ? v.map(清).filter(Boolean) : []) } catch { return new Set() } }
const 记藏 = 们 => { mkdirSync(大师夹(), { recursive: true }); writeFileSync(藏单(), JSON.stringify([...们].sort(), null, 2) + '\n') }

const 一夹的 = 夹 => existsSync(夹) ? readdirSync(夹).filter(名 => !名.startsWith('.')).map(名 => 读大师(join(夹, 名)))
  .filter(大 => 大 && !是旧内置岗位(大.名)) : []
// 图纸里未随附的内置节点，按发行包中的声明查找，不受本机同名卡和隐藏设置影响。
export const 自带大师Of = 名 => 一夹的(自带大师夹).find(大 => 大.名 === 名) || null
const 导入示例节点 = () => 导入本机示例({
  根: 大师夹(), 例夹: 自带大师夹, 类型: '节点', 认名: 认大师名, 读取: 一夹的,
  旧回收键: 名 => '旧版示例-' + 名, 跳过: 固定大师们,
})
/** 本机节点和系统固定节点，照名字排序。 */
export function 大师们({ 只读 = false } = {}) {
  if (!只读) 导入示例节点()
  const 们 = new Map()
  for (const 大 of 一夹的(大师夹())) if (!们.has(大.名)) 们.set(大.名, 大)
  const 藏 = 读藏()
  for (const 大 of 一夹的(自带大师夹)) if (固定大师们.includes(大.名) && !们.has(大.名) && !藏.has(大.名))
    们.set(大.名, { ...大, 自带: true })
  return new Map([...们].sort(([a], [b]) => a.localeCompare(b)))
}

// 已有项目按旧名引用节点。只把旧名映射到同一份资产，副本或同名替代品不继承旧引用。
const 旧名文件 = () => join(大师夹(), '.节点旧名.json')
function 旧名表() {
  try { return new Map(JSON.parse(readFileSync(旧名文件(), 'utf8'))) }
  catch (error) { if (error.code === 'ENOENT') return new Map(); throw error }
}
function 旧名对应(名, 表) {
  if (!名 || !existsSync(旧名文件())) return null
  const id = 旧名表().get(名)
  return id ? 根据版本标识查找(表 || 大师们({ 只读:true }),id) : null
}
export const 大师Of = (名, 表 = 大师们()) => 是旧内置岗位(清(名)) ? null : 表.get(清(名)) || 旧名对应(清(名),表)
export const 大师现名 = 名 => 旧名对应(名)?.名 || 名
// 岗位页和高级插槽可独立写入，岗位编辑只核对自己读取的文件。
export const 岗位指纹 = 大 => createHash('sha256').update(readFileSync(join(大.夹, 'MASTER.md'))).digest('hex')
function 原子写入(文件, 内容) {
  const 暂 = join(大师夹(), '.写节点-' + randomUUID())
  try {
    writeFileSync(暂, 内容, { mode:0o600, flag:'wx', flush:true })
    renameSync(暂,文件)
  } finally { rmSync(暂,{force:true}) }
}
export const 节点外部模型Of = 节 => 节?.外部?.模型 ?? (节?.专家 ? 大师Of(节.专家)?.外部模型们[节.类型] : null)

/**
 * 存一张大师卡（都存在用户那一层）。`原名` 写了是改那一张（改了名字就挪文件夹；改的是自带的，就在用户那一层另存一张，自带那张不动）；
 * 没写是新建，同名的已经有了就退回。
 * 老项目保留原名，读取时通过版本标识定位改名后的节点。返回存好的大师。
 * `模型`（12-04）：不给（undefined）就留着原来那张卡上的；给 null＝跟项目。
 */
export function 存大师({ 原名 = null, 名, 一句 = '', 技能们 = [], 岗位页 = '', Agent, 模型, 外部模型们, 基于, 自动 = false } = {}) {
  const 新名 = 认大师名(名), 旧名 = 清(原名) || null
  if (是旧内置岗位(新名)) throw new Error('这是已经停用的内置岗位名，请使用其他名字')
  if (Agent != null && Agent !== 'dsh' && !Object.hasOwn(Agent按类型, Agent)) throw new Error('没有这个 Agent')
  const 们 = 大师们()
  const 旧 = 们.get(旧名)
  if (旧名 && 基于 != null && (!旧 || 岗位指纹(旧) !== 基于))
    throw Object.assign(new Error('节点已在别处修改，请重新打开或另存副本'), { 码:409 })
  if (自动 && 旧名 && 新名 !== 旧名) throw new Error('修改节点名称后请确认保存')
  if (清(岗位页).length > 20000) throw new Error('岗位页最长 20000 个字')
  if (旧名 && !们.has(旧名)) throw new Error(`没有大师「${旧名}」`)
  if (!旧名 && 们.get(新名)?.自带) throw new Error(`已经有一位系统自带的「${新名}」了，要改就点开它改`)
  if (新名 !== 旧名 && 们.has(新名)) throw new Error(`已经有一位「${新名}」了，换个名字`)
  const 已用 = 新名 !== 旧名 && 旧名对应(新名, 们)
  if (已用 && 已用 !== 旧) throw new Error(`「${新名}」是「${已用.名}」的旧名称，请换个名字`)
  const 根夹 = 大师夹()
  mkdirSync(根夹, { recursive: true })
  const 改名 = 旧 && !旧.自带 && 新名 !== 旧名
  const 夹 = 旧 && !旧.自带 && !改名 ? 旧.夹 : join(根夹, 新名)
  if (existsSync(夹)) {
    if (!lstatSync(夹).isDirectory()) throw new Error('节点目录异常')
    // 大小写不敏感的磁盘和无法解析的旧卡不能绕过同名检查。系统卡可能仅有本机插槽。
    const 同一份 = 旧 && !旧.自带 && realpathSync(夹) === realpathSync(旧.夹)
    if (!同一份 && (改名 || existsSync(join(夹, 'MASTER.md')))) throw new Error('本机已有同名节点，请换个名字')
  }
  const 技 = [...new Set((Array.isArray(技能们) ? 技能们 : []).map(清).filter(Boolean))]
  const 跑 = 固定大师们.includes(新名) ? 'dsh' : 大师AgentOf(Agent ?? 旧?.Agent)
  const 模 = 模型 === undefined ? 旧?.模型 : 大师模型Of(模型)
  const 外模 = 外部模型们 === undefined ? (旧?.外部模型们 || {}) : 大师外部模型们Of(外部模型们)
  const 头 = stringify({ name: 新名, summary: 清(一句).slice(0, 600), skills: 技, ...(跑 !== 'dsh' ? { agent: 跑 } : {}),
    ...(模 ? { model: 模 } : {}), ...(Object.keys(外模).length ? { externalModels: 外模 } : {}) }).trimEnd()
  const 正文 = `---\n${头}\n---\n\n${清(岗位页)}\n`
  if (旧 && !旧.自带) {
    if (!改名 && readFileSync(join(夹,'MASTER.md'),'utf8') === 正文) return 旧
    存快照(旧.夹, null, null, { auto:自动, important:改名 })
    if (改名) {
      const 表 = 旧名表()
      表.set(旧名,版本库(旧.夹).id)
      原子写入(旧名文件(),JSON.stringify([...表]))
      renameSync(旧.夹,夹)
    }
  } else mkdirSync(夹, { recursive: true })
  try { 原子写入(join(夹, 'MASTER.md'), 正文) }
  catch (error) { if (改名) renameSync(夹,旧.夹); throw error }
  const 藏 = 读藏()
  if (藏.delete(新名)) 记藏(藏)
  return 读大师(夹)
}

/**
 * 把本机节点移到回收站；移除固定节点的本机覆盖时会恢复到发行包版本。
 * 用到它的节点留着，开工时照实说找不到。
 */
export function 删大师(名) {
  const 大 = 大师们().get(清(名))
  if (!大) throw new Error(`没有大师「${清(名)}」`)
  if (大.自带) throw new Error(`「${大.名}」是系统自带的，删不了`)
  可删资产(大.夹)
  mkdirSync(回收夹(), { recursive:true })
  renameSync(大.夹, join(回收夹(), Date.now() + '-' + randomUUID()))
  return { 名: 大.名 }
}

const 回收夹 = () => join(大师夹(), '.回收站')
export function 回收大师们() {
  导入示例节点()
  if (!existsSync(回收夹())) return []
  return readdirSync(回收夹()).filter(key => /^\d{13}-[a-f0-9-]{36}$/.test(key) || key.startsWith('旧版示例-')).sort().reverse().flatMap(回收键 => {
    const 大 = 读大师(join(回收夹(), 回收键))
    return 大 ? [{ ...作品身份(大.夹,大.名), 回收键, 名:大.名, 一句:大.一句, 技能们:大.技能们, Agent:大.Agent }] : []
  })
}
export function 恢复大师(键) {
  const 大 = 回收大师们().find(x => x.回收键 === 键)
  if (!大) throw new Error('回收站没有这个节点')
  const 目标 = join(大师夹(), 认大师名(大.名))
  if (existsSync(目标) || 大师Of(大.名)) throw new Error('已有同名节点，请先重命名')
  renameSync(join(回收夹(), 键), 目标)
  const 藏 = 读藏()
  if (藏.delete(大.名)) 记藏(藏)
}
