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
 * 系统自带的大师卡在仓库 `blueprint/大师/<名字>/MASTER.md`（11-22：plan 是其中一张），和用户的一起列出来、标"系统自带"；
 * 用户有同名的，用户的优先。自带的不在这里改：改就是在用户那一层另存一张同名的。
 * 删自带的（11-25 用户：「专家页，收藏按钮右边加删除键」）＝在这台电脑上藏起来：名字记在用户那一层的 `.删掉的.json`，仓库里那张不动；
 * 以后再存一张同名的就又出来。plan、spark 是首页两个入口用的，删不了（改过的删掉只是回到自带的）。
 *
 * 图上加节点选类型"专家"时选一位，节点的 `专家` 栏记大师的名字；开工时读岗位页和带的技能全文（`看得到.js` 的 专家段）。
 * 带 dsh 插件（比如 Blender）这一版没做：dsh 插件现在是整个 profile 一起装、每个节点都有，没有按节点挂的办法。
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { parse, stringify } from 'yaml'
import { bundle根 } from './插件目录.js'
import { Agent按类型, 外部Agent们 } from '../../defaults/src/外部agent/目录.js'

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

/** 首页入口用的两张，删不了。 */
export const 固定大师们 = Object.freeze(['plan', 'spark'])
const 藏单 = () => join(大师夹(), '.删掉的.json')
const 读藏 = () => { try { const v = JSON.parse(readFileSync(藏单(), 'utf8')); return new Set(Array.isArray(v) ? v.map(清).filter(Boolean) : []) } catch { return new Set() } }
const 记藏 = 们 => { mkdirSync(大师夹(), { recursive: true }); writeFileSync(藏单(), JSON.stringify([...们].sort(), null, 2) + '\n') }

const 一夹的 = 夹 => existsSync(夹) ? readdirSync(夹).filter(名 => !名.startsWith('.')).map(名 => 读大师(join(夹, 名))).filter(Boolean) : []
/** 所有大师：名 → 大师（自带的带 `自带: true`），照名字排；同名的用户的优先。 */
export function 大师们() {
  const 们 = new Map()
  for (const 大 of 一夹的(大师夹())) if (!们.has(大.名)) 们.set(大.名, 大)
  const 藏 = 读藏()
  for (const 大 of 一夹的(自带大师夹)) if (!们.has(大.名) && !藏.has(大.名)) 们.set(大.名, { ...大, 自带: true })
  return new Map([...们].sort(([a], [b]) => a.localeCompare(b)))
}

export const 大师Of = 名 => 大师们().get(清(名)) || null
export const 节点外部模型Of = 节 => 节?.外部?.模型 ?? (节?.专家 ? 大师Of(节.专家)?.外部模型们[节.类型] : null)

/**
 * 存一张大师卡（都存在用户那一层）。`原名` 写了是改那一张（改了名字就挪文件夹；改的是自带的，就在用户那一层另存一张，自带那张不动）；
 * 没写是新建，同名的已经有了就退回。
 * 用到它的节点记的是名字：改名以后，旧名字的节点就找不到这张卡了（开工时照实说）。返回存好的大师。
 * `模型`（12-04）：不给（undefined）就留着原来那张卡上的；给 null＝跟项目。
 */
export function 存大师({ 原名 = null, 名, 一句 = '', 技能们 = [], 岗位页 = '', Agent, 模型, 外部模型们 } = {}) {
  const 新名 = 认大师名(名), 旧名 = 清(原名) || null
  if (Agent != null && Agent !== 'dsh' && !Object.hasOwn(Agent按类型, Agent)) throw new Error('没有这个 Agent')
  const 们 = 大师们()
  if (旧名 && !们.has(旧名)) throw new Error(`没有大师「${旧名}」`)
  if (新名 !== 旧名 && 们.has(新名) && !们.get(新名).自带) throw new Error(`已经有一位「${新名}」了，换个名字`)
  if (!旧名 && 们.get(新名)?.自带) throw new Error(`已经有一位系统自带的「${新名}」了，要改就点开它改`)
  const 根夹 = 大师夹()
  mkdirSync(根夹, { recursive: true })
  const 夹 = join(根夹, 新名)
  if (旧名 && 旧名 !== 新名 && !们.get(旧名).自带) renameSync(们.get(旧名).夹, 夹)
  mkdirSync(夹, { recursive: true })
  const 技 = [...new Set((Array.isArray(技能们) ? 技能们 : []).map(清).filter(Boolean))]
  const 旧 = 们.get(旧名)
  const 跑 = 固定大师们.includes(新名) ? 'dsh' : 大师AgentOf(Agent ?? 旧?.Agent)
  const 模 = 模型 === undefined ? 旧?.模型 : 大师模型Of(模型)
  const 外模 = 外部模型们 === undefined ? (旧?.外部模型们 || {}) : 大师外部模型们Of(外部模型们)
  const 头 = stringify({ name: 新名, summary: 清(一句).slice(0, 600), skills: 技, ...(跑 !== 'dsh' ? { agent: 跑 } : {}),
    ...(模 ? { model: 模 } : {}), ...(Object.keys(外模).length ? { externalModels: 外模 } : {}) }).trimEnd()
  writeFileSync(join(夹, 'MASTER.md'), `---\n${头}\n---\n\n${清(岗位页).slice(0, 20000)}\n`)
  const 藏 = 读藏()
  if (藏.delete(新名)) 记藏(藏)
  return 读大师(夹)
}

/**
 * 删一张大师卡。用户的删整个文件夹；自带的（除了 plan、spark）记进藏单、在这台电脑上不再列出，用户那一层有同名的一起删。
 * 用到它的节点留着，开工时照实说找不到。
 */
export function 删大师(名) {
  const 大 = 大师Of(名)
  if (!大) throw new Error(`没有大师「${清(名)}」`)
  const 固定 = 固定大师们.includes(大.名)
  if (大.自带 && 固定) throw new Error(`「${大.名}」是系统自带的，删不了`)
  if (!大.自带) rmSync(大.夹, { recursive: true, force: true })
  const 有自带 = existsSync(join(自带大师夹, 大.名, 'MASTER.md')) || 一夹的(自带大师夹).some(x => x.名 === 大.名)
  if (有自带 && !固定) { const 藏 = 读藏(); 藏.add(大.名); 记藏(藏) }
  return { 名: 大.名 }
}
