/** 商店只分发数据。目录中的模板、岗位页和文字插槽转换成 Blueprint 已有的本地文件格式。 */
import { lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { stringify } from 'yaml'
import { 大师夹, 大师们, 大师Of, 读大师, 认大师名, 大师模型Of, 固定大师们 } from '../../host/src/大师.js'
import { 用户模板夹, 模板们, 读模板, 认模板名, 规整节点们, 规整预览节点们, 模板内容指纹, 模板节点上限, 模板节点设置入包, 规整模板连线, 模板方向Of } from '../../host/src/模板.js'
import { 资产指纹 as 文件指纹, 记旧作, 发布标记, 作品身份 } from '../../host/src/资产版本.js'
import { 时刻们 } from '../../host/src/条.js'
import { 读插件 } from '../../host/src/插件目录.js'
import { Agent按类型 } from '../../defaults/src/外部agent/目录.js'
import { 类型们 } from '../../defaults/src/内核/节点.js'
import { Windows保留文件名 } from './借来的/Windows文件名.js'
import { 最近使用版本, 商店键, 本机书架, 本机收藏, 设置本机收藏, 是本机收藏, 首次记账, 待同步收藏, 合并收藏 } from './商店状态.js'
import { 读市场账号编号, 给商店账号请求 } from './市场账号.js'

const 本地目录 = new URL('./商店目录.json', import.meta.url)
const 记录文件 = '.商店.json'
const 商店响应上限 = 2 * 1024 * 1024
export const 单件作品上限 = 16 * 1024 * 1024
const 排行请求限时 = 1000
const 目录地址 = Symbol('商店目录地址')
const 环回地址 = new Set(['127.0.0.1', '[::1]', 'localhost'])
export const 安全商店地址 = url => url.protocol === 'https:' || (url.protocol === 'http:' && 环回地址.has(url.hostname))
const 插槽时机 = Object.freeze({
  节点前: { when: 'start', key: 'start' },
  轮前: { when: 'tactic', key: 'tactic' },
  轮中: { when: 'step', key: 'step' },
  轮后: { when: 'turn-end', key: 'turn-end' },
})

const 错误 = (message, 码 = 400) => Object.assign(new Error(message), { 码 })
const 要 = (条件, 话) => { if (!条件) throw new Error(话) }
const 对象 = 值 => 值 !== null && typeof 值 === 'object' && !Array.isArray(值)
function 文字(值, 栏, 上限, 可空 = false) {
  要(typeof 值 === 'string', `${栏} 必须是文字`)
  const 文 = 值.trim()
  要((可空 || 文.length > 0) && 文.length <= 上限 && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(文), `${栏} 内容无效`)
  return 文
}
function 文字列表(值, 栏, 上限 = 200) {
  要(Array.isArray(值) && 值.length <= 100, `${栏} 必须是文字列表`)
  return [...new Set(值.map(项 => 文字(项, 栏, 上限)))]
}
const 识别式 = /^[a-zA-Z0-9][a-zA-Z0-9._+-]{0,99}$/
export const 商店标识有效 = 值 => typeof 值 === 'string' && 识别式.test(值)
function 标识(值, 栏) {
  要(商店标识有效(值), `${栏} 无效`)
  return 值
}
function 文件夹名(值, 认名 = 认大师名) {
  const 名 = 认名(文字(值, '名称', 40))
  要(!Windows保留文件名(名) && !/[\x00-\x1f\x7f]/.test(名), '名称不能作为本地文件夹名')
  return 名
}

function 检查上架日期(日期) {
  要(typeof 日期 === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(日期), 'publishedAt 必须是 YYYY-MM-DD 日期')
  const UTC = new Date(`${日期}T00:00:00.000Z`)
  要(Number.isFinite(UTC.valueOf()) && UTC.toISOString().slice(0, 10) === 日期, 'publishedAt 日期无效')
  return 日期
}

function 图纸标签(标签们) {
  if (标签们 === undefined) return {}
  要(Array.isArray(标签们) && 标签们.length <= 4, '图纸标签必须是最多 4 项的文字列表')
  const tags = 文字列表(标签们, '图纸标签', 24)
  要(tags.every(标签 => !/[\t\r\n\u2028\u2029]/.test(标签)), '图纸标签须为单行文字')
  return tags.length ? { tags } : {}
}

function 条目头(项, { 适用任务可省 = false } = {}) {
  要(对象(项), '商店条目必须是对象')
  return {
    id: 标识(项.id, 'id'), name: 文件夹名(项.name), version: 标识(项.version, 'version'),
    summary: 文字(项.summary, '简介', 600), author: 文字(项.author, '作者', 100),
    categories: 文字列表(项.categories, '情境', 50),
    ...图纸标签(项.tags),
    ...(适用任务可省 && 项.scenario == null ? {} : { scenario: 文字(项.scenario, '适用任务', 2000, 适用任务可省) }),
    ...(项.publishedAt === undefined ? {} : { publishedAt: 检查上架日期(项.publishedAt) }),
  }
}

function 检查节点(项) {
  const 头 = 条目头(项)
  要(!固定大师们.includes(头.name), '商店节点不能使用系统固定角色名称')
  要(typeof 项.agent === 'string' && (项.agent === 'dsh' || Object.hasOwn(Agent按类型, 项.agent)), `不认识的 Agent：${项.agent}`)
  const model = 项.model == null ? null : 大师模型Of(项.model)
  要(项.model == null || model, '模型设置无效')
  const skills = 文字列表(项.skills, 'Skill')
  要(skills.every(名 => !/[\\/\x00-\x1f]/.test(名) && !名.startsWith('.')), 'Skill 名称无效')
  const 原插槽 = 项.slots ?? []
  要(Array.isArray(原插槽) && 原插槽.length <= 40, '插槽必须是文字条目列表')
  const slots = 原插槽.map(槽 => {
    要(对象(槽) && typeof 槽.stage === 'string' && Object.hasOwn(插槽时机, 槽.stage), '插槽位置无效')
    if (槽.timing != null) 要(typeof 槽.timing === 'string' && Object.hasOwn(时刻们, 槽.timing), '插槽触发时刻无效')
    return { ...(槽.timing ? { timing: 槽.timing } : {}), stage: 槽.stage, name: 文字(槽.name, '插槽名称', 100), text: 文字(槽.text, '插槽正文', 20000),
      ...(槽.stage === '轮前' && 槽.cue ? { cue: 文字(槽.cue, '段的适用情境', 1000) } : {}) }
  })
  return { ...头, role: 文字(项.role, '岗位职责', 20000), deliverable: 文字(项.deliverable, '交付', 2000),
    agent: 项.agent, ...(model ? { model } : {}), skills, software: 文字列表(项.software, '软件'), ...(slots.length ? { slots } : {}) }
}

function 检查方向({ direction }) {
  if (direction === undefined) return {}
  模板方向Of(direction)
  return { direction }
}

function 检查图纸(项, 节点索引) {
  const 头 = 条目头(项)
  要(Array.isArray(项.nodes) && 项.nodes.length <= 模板节点上限, '图纸节点数量无效')
  const 原节点们 = 项.nodes.map(节点 => {
    要(对象(节点) && 类型们.includes(节点.type), '图纸节点类型无效')
    要(节点.type !== '普通' || 节点.master == null, '普通节点不能引用岗位卡')
    return { key: 标识(节点.key, '节点 key'), name: 文字(节点.name, '图纸节点名称', 60), type: 节点.type,
      ...(节点.master != null ? { master: 文件夹名(节点.master) } : {}),
      ...(节点.after != null && 节点.after !== '' ? { after: 标识(节点.after, '上层节点') } : {}),
      ...(节点.parallelGroup != null && 节点.parallelGroup !== '' ? { parallelGroup: 标识(节点.parallelGroup, '并行母组') } : {}),
      model: 节点.model, externalModel: 节点.externalModel, position: 节点.position, offset: 节点.offset,
      experience: 节点.experience, promptBlocks: 节点.promptBlocks, skillTexts: 节点.skillTexts,
      description: 文字(节点.description ?? '', '节点分工', 20000, true) }
  })
  const 规范 = 规整节点们(原节点们, { 连线们: 项.links })
  const nodes = 规范.map(节点 => ({
    key: 节点.键, name: 节点.名字, type: 节点.类型, description: 节点.描述,
    ...(节点.大师 ? { master: 节点.大师 } : {}), ...(节点.接在 ? { after: 节点.接在 } : {}),
    ...(节点.并行母组 ? { parallelGroup: 节点.并行母组 } : {}),
    ...模板节点设置入包(节点),
  }))
  const 用到的 = new Map()
  let 需区分同名 = false
  for (const 节点 of nodes) if (节点.master) {
    if (固定大师们.includes(节点.master) && 节点.type === '专家') continue
    const 候选 = 节点索引.get(节点.master) || []
    let 卡 = 候选[0]
    if (候选.length > 1) {
      需区分同名 = true
      const 符合 = 候选.filter(x => Array.isArray(项.masters)
        ? 项.masters.some(ref => ref?.id === x.id) : x.author === 头.author)
      要(符合.length === 1, '同名节点需要明确依赖 id 和版本：' + 节点.master)
      卡 = 符合[0]
    }
    要(卡, `图纸「${头.name}」缺少节点「${节点.master}」的岗位卡`)
    要(节点.type === (卡.agent === 'dsh' ? '专家' : 卡.agent), `图纸节点「${节点.name}」的 Agent 和岗位卡不一致`)
    用到的.set(卡.id, 卡.version)
  }
  // 运营目录可以写明每个岗位卡的版本；包内示例都明确固定了依赖。发布图纸新版本时可随之升级。
  if (项.masters !== undefined) {
    要(Array.isArray(项.masters) && 项.masters.length === 用到的.size, '图纸的节点依赖不完整')
    const 指定 = new Map(项.masters.map(卡 => {
      要(对象(卡), '节点依赖无效')
      return [标识(卡.id, '依赖 id'), 标识(卡.version, '依赖版本')]
    }))
    要(指定.size === 用到的.size && [...用到的].every(([id, version]) => 指定.get(id) === version), '图纸的节点依赖版本不匹配')
  }
  const links = 项.links == null ? null : 规整模板连线(项.links, 规范).map(x => ({ from: x.从, to: x.到 }))
  return { ...头, ...检查方向(项), output: 文字(项.output, '预期产出', 2000), dependencies: 文字列表(项.dependencies, '依赖'), nodes,
    ...(需区分同名 ? { masters: [...用到的].map(([id,version]) => ({ id,version })) } : {}),
    ...(links ? { links } : {}) }
}

function 检查目录形状(原) {
  要(对象(原) && Array.isArray(原.nodes) && Array.isArray(原.blueprints), '目录缺少图纸或节点列表')
  要(原.nodes.length + 原.blueprints.length <= 1000, '目录条目过多')
}
function 节点索引Of(nodes) {
  const 索引 = new Map()
  for (const 卡 of nodes) {
    if (!索引.has(卡.name)) 索引.set(卡.name, [])
    索引.get(卡.name).push(卡)
  }
  return 索引
}
// 基础目录中的图纸只引用目录岗位；用户单独发布的同名节点不能替换图纸依赖。
export function 图纸附卡(项, nodes) {
  const 依赖 = 项.masters && new Map(项.masters.map(ref => [ref.id,ref.version]))
  const 按名 = 节点索引Of(nodes.filter(x => !x.packaged && x.access !== 'restricted' && (!依赖 || 依赖.get(x.id) === x.version)))
  const 名们 = new Set(项.nodes.map(x => x.master).filter(名 => 名 && !固定大师们.includes(名)))
  return [...名们].map(名 => {
    const 卡们 = 按名.get(名)
    要(卡们?.length === 1, '无法确定图纸依赖的节点：' + 名)
    return 卡们[0]
  })
}
function 核对作者名称(们) {
  const 键 = s => s.trim().replace(/\s+/g,' ').normalize('NFC').toLowerCase()
  要(new Set(们.map(x => JSON.stringify([键(x.author),键(x.name)]))).size === 们.length, '同一作者的商店内容重名')
}
function 核对目录Id(blueprints, nodes) {
  for (const 们 of [blueprints, nodes]) 要(new Set(们.map(项 => 项.id)).size === 们.length, '目录中存在重复的 id')
}

/** 运营者的完整目录与下载包使用同一套内容校验。 */
export function 校验商店目录(原) {
  检查目录形状(原)
  const nodes = 原.nodes.map(检查节点)
  const 节点索引 = 节点索引Of(nodes)
  const blueprints = 原.blueprints.map(项 => 检查图纸(项, 节点索引))
  核对作者名称(nodes)
  核对作者名称(blueprints)
  核对目录Id(blueprints, nodes)
  return { blueprints, nodes }
}

function 检查预览图(项) {
  const 原节点们 = 项.nodes ?? []
  要(Array.isArray(原节点们) && 原节点们.length <= 模板节点上限, '图纸预览节点数量无效')
  const nodes = 原节点们.map(节 => {
    要(对象(节) && (节.type == null || 类型们.includes(节.type)), '图纸预览节点类型无效')
    return { key: 标识(节.key, '预览节点 key'), name: 文字(节.name, '预览节点名称', 60),
      ...(节.type == null ? {} : { type: 节.type }),
      ...(节.after != null && 节.after !== '' ? { after: 标识(节.after, '预览上层节点') } : {}),
      ...(节.parallelGroup != null && 节.parallelGroup !== '' ? { parallelGroup: 标识(节.parallelGroup, '预览并行母组') } : {}) }
  })
  const 规范 = nodes.length ? 规整预览节点们(nodes.map(({ key, name, after }) => ({ key, name, after }))) : []
  const links = 项.links == null ? null : 规整模板连线(项.links, 规范).map(x => ({ from: x.从, to: x.到 }))
  要(项.nodeCount == null || (Number.isInteger(项.nodeCount) && 项.nodeCount >= nodes.length && 项.nodeCount <= 模板节点上限), '图纸节点总数无效')
  return { nodes, ...检查方向(项), ...(links ? { links } : {}), ...(项.nodeCount == null ? {} : { nodeCount: 项.nodeCount }) }
}

function 公开发布记录(项) {
  if (!项.packaged || !Array.isArray(项.releaseHistory)) return {}
  const releaseHistory = []
  for (const 行 of 项.releaseHistory.slice(0,5)) {
    if (!对象(行)) continue
    try {
      const version = 标识(行.version,'版本')
      if (releaseHistory.some(x => x.version === version)) continue
      releaseHistory.push({ version,date:检查上架日期(行.date),notes:文字(行.notes ?? '','更新说明',500,true) })
    } catch { /* 个别历史说明异常时仍可浏览、安装当前版本。 */ }
  }
  return releaseHistory.length ? { releaseHistory } : {}
}

// 这些字段只供浏览和排序。来源与评价来自服务端，不从安装包推断。
function 作品关系(项) {
  const {source,recentUses,reviewsSummary:评价} = 项
  return {
    ...(source?.id !== 项.id && 商店标识有效(source?.id) && 商店标识有效(source?.version)
      ? { source:{ id:source.id, version:source.version } } : {}),
    ...(Number.isFinite(recentUses) && recentUses>=0 ? {recentUses} : {}),
    ...(Number.isSafeInteger(评价?.total) && Number.isSafeInteger(评价?.positive) && 评价.positive>=0 && 评价.total>=评价.positive
      ? {reviewsSummary:{total:评价.total,positive:评价.positive}} : {}),
  }
}
function 公开条目(项, kind, 检查完整项) {
  要(对象(项) && (项.access === undefined || 项.access === 'free' || 项.access === 'restricted'), '商店条目的访问类型无效')
  const 预览 = 项.preview == null ? {} : { preview: 文字(项.preview, '预览', 20000, true) }
  if (!项.packaged && 项.access !== 'restricted') {
    const 完整 = 检查完整项(项)
    要(!完整.nodes?.some(x=>x.experience || x.promptBlocks || x.skillTexts),'含节点文字的图纸需要按作品单独下载')
    return { ...完整, ...作品关系(项), ...预览, ...(项.access === 'free' ? { access: 'free' } : {}) }
  }
  const 头 = 条目头(项, { 适用任务可省: true })
  if (kind === 'node') 要(!固定大师们.includes(头.name), '商店节点不能使用系统固定角色名称')
  const 图纸预览 = kind === 'blueprint' ? {
    ...检查预览图({ ...项, links: 项.packaged && 项.access === 'free' ? 项.links : undefined }),
    ...(项.packaged && 项.textBlueprint===true ? {textBlueprint:true} : {}),
    ...(项.packaged && 项.dependencies != null ? { dependencies: 文字列表(项.dependencies, '依赖') } : {}) } : {}
  const agent = kind === 'node' && 项.packaged && (项.agent === 'dsh' || Object.hasOwn(Agent按类型, 项.agent)) ? 项.agent : null
  const 展示 = 项.packaged && /^[a-f0-9-]{36}$/.test(头.id) && typeof 项.showcase?.key === 'string' &&
    /^[a-f0-9-]{36}$/.test(项.showcase.key) ? { showcase:{ key:项.showcase.key, cover:项.showcase.cover === true } } : {}
  return { ...头, ...预览, ...展示, ...作品关系(项), ...公开发布记录(项), access: 项.access === 'free' ? 'free' : 'restricted',
    ...(项.packaged ? { packaged: true } : {}), ...(agent ? { agent } : {}), ...图纸预览 }
}

/** 受限内容由独立下载包提供，目录接口只取明确可公开的字段。 */
export function 校验公开商店目录(原) {
  检查目录形状(原)
  const nodes = 原.nodes.map(项 => 公开条目(项, 'node', 检查节点))
  const 免费岗位卡 = 节点索引Of(nodes.filter(项 => !项.packaged && 项.access !== 'restricted'))
  const blueprints = 原.blueprints.map(项 => 公开条目(项, 'blueprint', 完整项 => 检查图纸(完整项, 免费岗位卡)))
  核对作者名称(nodes)
  核对作者名称(blueprints)
  // 单个新条目异常时保留原目录，所有下载包仍走完整校验。
  if (原.releases) for (const [key, kind, list] of [['blueprints','blueprint',blueprints],['nodes','node',nodes]]) {
    if (!Array.isArray(原.releases[key])) continue
    for (const row of 原.releases[key]) {
      if (!row?.packaged || list.some(x => x.id === row.id)) continue
      try { list.push(公开条目(row, kind)) } catch {}
    }
  }
  核对目录Id(blueprints, nodes)
  return { blueprints, nodes }
}

export async function 有界JSON(回, 上限 = 商店响应上限) {
  if (Number(回.headers.get('content-length') || 0) > 上限) {
    await 回.body?.cancel().catch(() => {})
    throw new Error('商店响应超过大小上限')
  }
  const 片们 = []; let 字节 = 0
  for await (const 片 of 回.body || []) {
    字节 += 片.byteLength
    要(字节 <= 上限, '商店响应超过大小上限')
    片们.push(片)
  }
  try { return JSON.parse(Buffer.concat(片们).toString('utf8')) }
  catch { throw new Error('商店响应不是有效的 JSON') }
}

function 目录网址(地址) {
  const url = new URL(地址)
  要(['https:', 'http:'].includes(url.protocol) && !url.username && !url.password, '请输入有效的 HTTP 或 HTTPS 目录地址')
  return url
}

async function 远程目录(地址, 请求) {
  try {
    const url = 目录网址(地址)
    const 回 = await 请求(url, { signal: AbortSignal.timeout(10000), redirect: 'error', headers: { Accept: 'application/json' } })
    要(回.ok, `服务器返回 HTTP ${回.status}`)
    return { url, 内容: await 有界JSON(回) }
  } catch (e) { throw 错误(`无法读取远程商店目录：${e.message}`, 502) }
}

export async function 读取商店目录({ catalogUrl, 请求 = globalThis.fetch } = {}) {
  const 地址 = process.env.BLUEPRINT_STORE_CATALOG_URL ?? catalogUrl
  const source = typeof 地址 === 'string' && 地址.trim() ? 'remote' : 'bundled'
  try {
    if (source === 'bundled') return { source, ...校验公开商店目录(JSON.parse(readFileSync(本地目录, 'utf8'))) }
    const { url, 内容 } = await 远程目录(地址.trim(), 请求)
    return { source, [目录地址]: url, ...校验公开商店目录(内容) }
  } catch (e) {
    throw e.码 ? e : 错误(`商店目录无效：${e.message}`, source === 'remote' ? 502 : 500)
  }
}

const 资产指纹 = ({ access, preview, publishedAt, tags, showcase, source, recentUses, reviewsSummary, ...内容 }) => createHash('sha256').update(JSON.stringify(内容)).digest('hex')
function 来源记录(夹) {
  try {
    const 路 = join(夹, 记录文件)
    if (!lstatSync(夹).isDirectory() || !lstatSync(路).isFile()) return null
    return JSON.parse(readFileSync(路, 'utf8'))
  } catch { return null }
}
// 旧客户端可能下载过同一版却没有保留节点文字，升级后应重新取得完整作品。
export const 含节点文字 = 本地 => !!本地?.节点们?.some(x=>x.经验?.length || x.提示块?.length || x.技能文本?.length)
const 含文字包 = 项 => 项.textBlueprint || 项.nodes?.some(x=>x.experience?.length || x.promptBlocks?.length || x.skillTexts?.length)
function 已获取(项, kind, 本地们, store) {
  const 需要文字 = kind==='blueprint' && 含文字包(项)
  return [...本地们.values()].filter(本地 => !本地.自带 && 本地.层 !== '自带' && (() => {
    const 来自 = 来源记录(本地.夹)
    return (!store || 作品身份(本地.夹).原作?.store === store) && 来自?.kind === kind && !来自.copy && 来自.id === 项.id && 来自.version === 项.version && (!需要文字 || 含节点文字(本地))
  })())
}
function 获取次数(表, id) {
  const 次 = 对象(表) && Object.hasOwn(表, id) ? 表[id] : 0
  return Number.isSafeInteger(次) && 次 >= 0 ? 次 : 0
}
function 本机商店版本(本地们, kind, store) {
  const 结果 = new Map()
  for (const 资产 of 本地们.values()) {
    if (资产.自带) continue
    const 来源 = 来源记录(资产.夹)
    if (store && 来源?.store && 来源.store !== store) continue
    if (来源?.kind !== kind || 来源.copy || typeof 来源.id !== 'string' || typeof 来源.version !== 'string') continue
    if (!结果.has(来源.id)) 结果.set(来源.id, [])
    结果.get(来源.id).push({ name: 资产.名, version: 来源.version, cache:来源.cache,store:来源.store })
  }
  for (const 已装 of 结果.values()) 已装.sort((a, b) => b.version.localeCompare(a.version, undefined, { numeric: true }))
  return 结果
}

// 兼容旧评价字段。新客户端只认成功使用，旧版保留本机原安装凭据。
export function 本机安装版本(kind, id, 地址) {
  const store = 商店键(地址)
  const 使用 = 最近使用版本(store,kind,id)
  if (使用 && 商店标识有效(使用)) return 使用
  const 本地们 = kind === 'blueprint' ? 模板们({ 只读:true }) : 大师们({ 只读:true })
  return 本机商店版本(本地们, kind).get(id)?.find(项 => !项.cache && (!项.store || 项.store === store || 项.store === 商店键()) && 商店标识有效(项.version))?.version ?? null
}

export function 核对旧作品(目录,store=商店键(目录[目录地址])) {
  const 统计 = {node:0,blueprint:0,保留:0}
  for (const [kind,列表] of [['node',大师们],['blueprint',模板们]]) {
    for(const x of 列表({只读:true}).values()) {
      const 记 = 来源记录(x.夹)
      if (!记 || 记.localHash || 记.copy || 记.kind!==kind || 记.protected) continue
      try {
        const 项 = 目录[kind+'s'].find(t=>t.id===记.id && t.version===记.version && !t.packaged && t.access!=='restricted')
        if (!项 || 记.fingerprint!==资产指纹(项) || 发布标记(x.夹)?.active) {统计.保留++;continue}
        let 相同 = kind==='node' ? 原版岗位(项,x) : 记.templateHash===模板内容指纹(x)
        if (kind==='blueprint' && 相同) {
          const 依赖 = 图纸附卡(项,目录.nodes)
          相同 = 依赖.length===x.大师们.length && x.大师们.every(名=>{
            const 卡 = 读大师(join(x.夹,'大师',名))
            return 卡 && 依赖.some(n=>原版岗位(n,卡))
          })
        }
        if (!相同) {统计.保留++;continue}
        记旧作(x.夹,{store,id:记.id,version:记.version,fingerprint:记.fingerprint,name:项.name,author:项.author})
        统计[kind]++
      } catch {统计.保留++}
    }
  }
  return 统计
}

export function 商店视图(目录, 排行 = {}, 账号 = 读市场账号编号(目录[目录地址]?.href)) {
  const store = 商店键(目录[目录地址])
  核对旧作品(目录,store)
  const 收藏 = 本机收藏(store,账号)
  const 行 = (项们, kind, 本地们, 次数表) => {
    const 本机 = 本机商店版本(本地们, kind,store)
    const 原件 = new Map(), 稿们 = new Map(), 可用 = new Set()
    for (const x of 本地们.values()) {
      if (x.自带 || x.层==='自带') continue
      const {作品标识,原作,改编自,显示名} = 作品身份(x.夹,x.名)
      if (作品标识 && 发布标记(x.夹)?.active) 原件.set(作品标识,x.名)
      if (原作?.store === store) 可用.add(x.名)
      if (改编自?.store === store && 作品标识) {
        if (!稿们.has(改编自.id)) 稿们.set(改编自.id,[])
        稿们.get(改编自.id).push({name:x.名,title:显示名 || x.名,version:改编自.version,at:lstatSync(x.夹).mtimeMs})
      }
    }
    return 项们.map(项 => {
      const 版本们 = (本机.get(项.id) || []).filter(x=>!项.textBlueprint || x.version!==项.version || 含节点文字(本地们.get(x.name)))
      const 已装 = 版本们.find(x=>可用.has(x.name) && x.version===项.version) ?? 版本们.find(x=>可用.has(x.name)) ?? 版本们[0]
      const drafts = (稿们.get(项.id) || []).sort((a,b)=>b.at-a.at)
      return { ...项, store, ownName:原件.get(项.id), drafts, ready:已装 && 可用.has(已装.name), installedName: 已装?.name ?? null, ...(已装 ? { installedVersion: 已装.version } : {}),
        acquisitions: 获取次数(次数表, 项.id), favorite: 是本机收藏(收藏, kind, 项.id) }
    })
  }
  return { source: 目录.source, ...(账号 && {viewerId:账号}),
    blueprints: 行(目录.blueprints, 'blueprint', 模板们({ 只读: true }), 排行?.blueprints),
    nodes: 行(目录.nodes, 'node', 大师们({ 只读: true }), 排行?.nodes) }
}

function 路径存在(路) { try { lstatSync(路); return true } catch (e) { if (e.code === 'ENOENT') return false; throw e } }
const 名字键 = 名 => 名.normalize('NFC').toLowerCase()
function 安装名(名称, 根, 们, 认名) {
  const 占用 = new Set([...们.keys()].map(名字键))
  for (let i = 0; ; i++) {
    const 尾 = i === 0 ? '' : i === 1 ? '（商店）' : `（商店 ${i}）`
    const 新名 = 认名(名称.slice(0, 40 - 尾.length).trimEnd() + 尾)
    if (占用.has(名字键(新名)) || 路径存在(join(根, 新名))) continue
    // 旧项目仍然会通过旧名查找改名后的节点。新下载的节点和附卡都要避开这个名字。
    if (认名 === 认大师名 && 大师Of(新名, 们)) continue
    return 新名
  }
}

function 写记录(夹, kind, 项, 模板, 归属) {
  const 记录 = { ...归属, kind, name:项.name, author:项.author, localHash:文件指纹(夹,true), ...(项.showcase?.cover ? {showcase:{cover:true,key:项.showcase.key}} : {}), ...(kind === 'node' ? { categories: 项.categories } : {}), ...(项.protected ? { protected: true } : {}), id: 项.id, version: 项.version, fingerprint: 资产指纹(项) }
  if (模板) 记录.templateHash = 模板内容指纹(模板)
  writeFileSync(join(夹, 记录文件), JSON.stringify(记录, null, 2) + '\n', { flag: 'wx' })
}
function 槽文件(项, 槽, 顺序) {
  const { when, key } = 插槽时机[槽.stage]
  const 块名 = `store-${key}-${顺序 + 1}`
  const 插件 = { name: 块名, title: 槽.name, summary: `来自 ${项.name} 的文字插槽`, icon: when === 'tactic' ? 'tactic' : 'dot',
    version: 1, protocol: 1, hooks: [{ when, ...(槽.timing ? 时刻们[槽.timing] : {}), how: 'insert', text: '放什么.md', ...(when === 'tactic' && 槽.cue ? { cue: 槽.cue } : {}) }] }
  return { path: join('框架', 槽.stage, 块名), 声明: `---\n${stringify(插件)}---\n`, 正文: `${槽.text}\n` }
}
function 大师文件(项, 名) {
  const 头 = stringify({ name: 名, summary: 项.summary, skills: 项.skills, ...(项.agent !== 'dsh' ? { agent: 项.agent } : {}), ...(项.model ? { model: 项.model } : {}) }).trimEnd()
  return `---\n${头}\n---\n\n${项.role}\n`
}
function 写岗位卡(夹, 项, 名, 归属) {
  writeFileSync(join(夹, 'MASTER.md'), 大师文件(项, 名), { flag: 'wx' })
  for (const [序, 槽] of (项.slots || []).entries()) {
    const 文件 = 槽文件(项, 槽, 序), 位置 = join(夹, 文件.path)
    mkdirSync(位置, { recursive: true })
    writeFileSync(join(位置, 'PLUGIN.md'), 文件.声明, { flag: 'wx' })
    writeFileSync(join(位置, '放什么.md'), 文件.正文, { flag: 'wx' })
    const 插 = 读插件(位置, '用户')
    要(!插.错们.length, `无法读取节点插槽：${插.错们.join('；')}`)
  }
  写记录(夹, 'node', 项,null,归属)
  要(读大师(夹)?.名 === 名, '下载的岗位卡无法读取')
}
function 原版岗位(项, 本地) {
  try {
    if (来源记录(本地.夹)?.fingerprint !== 资产指纹(项) || readFileSync(join(本地.夹, 'MASTER.md'), 'utf8') !== 大师文件(项, 本地.名)) return false
    const 文件数 = (项.slots || []).length
    if (文件数 !== 0 || 路径存在(join(本地.夹, '框架'))) {
      const 实际文件 = readdirSync(join(本地.夹, '框架'), { recursive: true, withFileTypes: true }).filter(项 => !项.isDirectory())
      if (实际文件.length !== 文件数 * 2 || 实际文件.some(项 => !项.isFile())) return false
    }
    return (项.slots || []).every((槽, 序) => {
      const 文件 = 槽文件(项, 槽, 序), 位置 = join(本地.夹, 文件.path)
      return readFileSync(join(位置, 'PLUGIN.md'), 'utf8') === 文件.声明 && readFileSync(join(位置, '放什么.md'), 'utf8') === 文件.正文
    })
  } catch { return false }
}

/** 创建全新文件夹，不覆盖用户的同名卡或模板；本次有任何一个写失败就清理本次新建的文件夹。 */
function 新资产夹(根, 名, 新建的) {
  mkdirSync(根, { recursive: true })
  const 夹 = join(根, 名)
  mkdirSync(夹)
  新建的.push(夹)
  return 夹
}

function 目录条目(目录, { kind, id, version }) {
  要(kind === 'blueprint' || kind === 'node', '不认识的商店内容类型')
  const 项 = (kind === 'blueprint' ? 目录.blueprints : 目录.nodes).find(项 => 项.id === id)
  if (!项) throw 错误('商店中没有这项内容', 404)
  if (项.version !== version) throw 错误('这项内容的版本已更新，请刷新商店后再获取', 409)
  return 项
}

function 安装商店条目(目录, { kind, id, version, action, store = 商店键(目录[目录地址]) }) {
  const 归属 = { store, ...(action==='prepare' ? {cache:true} : {}) }
  const 项 = 目录条目(目录, { kind, id, version })
  const 本地大师 = 大师们(), 本地模板 = kind === 'blueprint' ? 模板们() : null
  const 已有 = 已获取(项, kind, kind === 'node' ? 本地大师 : 本地模板,归属.cache && store)[0]
  if (已有) return { value: { name: 已有.名, kind, id, version }, 已新装: false }
  if (项.access === 'restricted') throw 错误('这项内容需要授权码', 401)
  const 新建的 = []
  try {
    let name
    if (kind === 'node') {
      name = 安装名(项.name, 大师夹(), 本地大师, 认大师名)
      写岗位卡(新资产夹(大师夹(), name, 新建的), 项, name,归属)
    } else {
      const 附卡 = new Map()
      for (const 卡 of 图纸附卡(项, 目录.nodes)) {
        const 原名 = 卡.name
        const 本地 = 已获取(卡, 'node', 本地大师,归属.cache && store).find(已有 => 原版岗位(卡, 已有))
        const 名 = 本地?.名 ?? 安装名(卡.name, 大师夹(), 本地大师, 认大师名)
        if (!本地) {
          const 卡夹 = 新资产夹(大师夹(), 名, 新建的)
          写岗位卡(卡夹, 卡, 名,归属)
          本地大师.set(名, 读大师(卡夹))
        }
        附卡.set(原名, { 卡, 名 })
      }
      name = 安装名(项.name, 用户模板夹(), 本地模板, 认模板名)
      const 夹 = 新资产夹(用户模板夹(), name, 新建的)
      const nodes = 项.nodes.map(节点 => ({ ...节点, ...(附卡.has(节点.master) ? { master: 附卡.get(节点.master).名 } : {}) }))
      writeFileSync(join(夹, 'TEMPLATE.yaml'), stringify({ name, summary: 项.summary, direction: 项.direction ?? 'horizontal', nodes,
        ...(项.links ? { links: 项.links } : {}) }), { flag: 'wx' })
      for (const { 卡, 名 } of 附卡.values()) {
        const 卡夹 = join(夹, '大师', 名)
        mkdirSync(卡夹, { recursive: true })
        写岗位卡(卡夹, 卡, 名,归属)
      }
      const 模板 = 读模板(夹)
      要(模板?.名 === name, '下载的图纸模板无法读取')
      写记录(夹, 'blueprint', 项, 模板,归属)
    }
    return { value: { name, kind, id, version }, 已新装: true }
  } catch (e) {
    for (const 夹 of 新建的.reverse()) try { rmSync(夹, { recursive: true, force: true }) } catch { /* 保留安装错误 */ }
    throw e
  }
}

export const 获取商店条目 = (目录, 要取) => 安装商店条目(目录, 要取).value

function 校验授权包(包, kind, 公开项) {
  要(对象(包) && 对象(包.resource), '缺少授权资源')
  const 附卡 = 包.nodes ?? []
  if (kind === 'node') 要(Array.isArray(附卡) && 附卡.length === 0, '岗位卡下载包不应包含其他岗位卡')
  const 目录 = 校验商店目录(kind === 'node' ? { blueprints: [], nodes: [包.resource] } : { blueprints: [包.resource], nodes: 附卡 })
  const 项 = kind === 'node' ? 目录.nodes[0] : 目录.blueprints[0]
  要(项.id === 公开项.id && 项.version === 公开项.version && 项.name === 公开项.name, '授权资源与公开目录不匹配')
  if (kind === 'blueprint') {
    要(!公开项.textBlueprint || 含文字包(项), '图纸缺少节点文字，请重新下载')
    const 用到的 = new Set(项.nodes.map(节 => 节.master).filter(名 => 名 && !固定大师们.includes(名)))
    要(目录.nodes.length === 用到的.size, '附卡与图纸不匹配')
  }
  if (公开项.access === 'restricted') for (const row of [...目录.nodes,...目录.blueprints]) row.protected = true
  return 目录
}

function 授权码Of(值) {
  const 码 = typeof 值 === 'string' ? 值.trim() : 值
  if (码 == null || 码 === '') throw 错误('这项内容需要授权码', 401)
  if (typeof 码 !== 'string' || 码.length > 512 || !/^[A-Za-z0-9._~+\/-]+=*$/.test(码)) throw 错误('授权码格式无效')
  return 码
}

async function 下载授权资源(地址, 项, { kind, id, version, accessCode }, 请求) {
  const 码 = 项.access === 'restricted' ? 授权码Of(accessCode) : null
  if (!地址) throw 错误('当前商店未配置授权下载服务', 503)
  const url = new URL('download', 地址)
  if (!安全商店地址(url)) throw 错误('授权下载需要 HTTPS 商店地址', 502)
  let 回
  try {
    回 = await 请求(url, { method: 'POST', signal: AbortSignal.timeout(10000), redirect: 'error', cache: 'no-store',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(码 ? { Authorization: `Bearer ${码}` } : {}) },
      body: JSON.stringify({ kind, id, version }) })
  } catch { throw 错误('无法连接商店授权下载服务，请稍后重试', 502) }
  if (!回.ok) {
    await 回.body?.cancel().catch(() => {})
    if (回.status === 401) throw 错误('授权码无效或已失效', 401)
    if (回.status === 403) throw 错误('这张授权码无法获取此内容', 403)
    if (回.status === 404 || 回.status === 409) throw 错误('这项内容暂时无法下载，请刷新商店后重试', 回.status)
    if (回.status === 429) throw 错误('授权下载请求过于频繁，请稍后重试', 429)
    throw 错误('商店授权下载暂不可用，请稍后重试', 502)
  }
  try { return 校验授权包(await 有界JSON(回, 单件作品上限), kind, 项) }
  catch { throw 错误('商店返回的授权内容无效，请刷新商店后重试', 502) }
}

function 排行地址(目录) {
  const 地址 = 目录[目录地址]
  return 地址 && 安全商店地址(地址) ? new URL('ranking', 地址) : null
}

async function 读排行(地址, 请求 = globalThis.fetch) {
  if (!地址) return null
  try {
    const 目录 = 目录网址(地址)
    if (!安全商店地址(目录)) return null
    const url = new URL('ranking', 目录)
    const 回 = await 请求(url, { method: 'GET', signal: AbortSignal.timeout(排行请求限时), redirect: 'error', cache: 'no-store', headers: { Accept: 'application/json' } })
    if (回.ok) return await 有界JSON(回)
    await 回.body?.cancel().catch(() => {})
  } catch { /* 排行不可用时目录仍然可浏览。 */ }
  return null
}

async function 上报首次获取(目录, { kind, id, version }, 请求) {
  const url = 排行地址(目录)
  if (!url) return
  try {
    if (!首次记账({ kind, id, version })) return
    const 回 = await 请求(url, { method: 'POST', signal: AbortSignal.timeout(排行请求限时), redirect: 'error', cache: 'no-store',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, id, version }) })
    if (回.ok) {
      const n = (await 有界JSON(回))?.count
      if (Number.isSafeInteger(n) && n > 0) return n
    } else await 回.body?.cancel().catch(() => {})
  } catch { /* 排行上报失败不影响已完成的本地安装。 */ }
}

async function 获取请求的资源(目录, 要取, 请求 = globalThis.fetch) {
  const 项 = 目录条目(目录, 要取)
  let 完整目录 = 目录
  要取.store = 商店键(目录[目录地址])
  if (项.access === 'restricted' || 项.packaged) {
    const { kind, id, version } = 要取
    const 已有 = 已获取(项, kind, kind === 'node' ? 大师们({ 只读: true }) : 模板们({ 只读: true }),要取.action==='prepare' && 要取.store)[0]
    if (已有) return { name: 已有.名, kind, id, version }
    完整目录 = await 下载授权资源(目录[目录地址], 项, 要取, 请求)
  }
  const { value, 已新装 } = 安装商店条目(完整目录, 要取)
  const acquisitions = 已新装 && 要取.action!=='prepare' ? await 上报首次获取(目录, value, 请求) : undefined
  return acquisitions === undefined ? value : { ...value, acquisitions }
}

async function 读商店请求(req) {
  const 片们 = []; let 长度 = 0
  for await (const 片 of req) {
    const buf = Buffer.from(片)
    长度 += buf.length
    if (长度 > 16 * 1024) throw 错误('请求过长', 413)
    片们.push(buf)
  }
  let 要取
  try { 要取 = JSON.parse(Buffer.concat(片们).toString('utf8')) } catch { throw 错误('请求不是 JSON') }
  要(对象(要取), '商店请求无效')
  要(要取.kind === 'blueprint' || 要取.kind === 'node', '不认识的商店内容类型')
  if (要取.action === 'library') return {action:'library',kind:要取.kind,expectedId:要取.expectedId,localOnly:要取.localOnly===true}
  if (要取.action === 'folder') {
    要(['create','rename','delete','toggle'].includes(要取.op),'收藏夹操作无效')
    if (要取.id) 标识(要取.id,'id')
    return 要取
  }
  if (要取.action === 'favorite') {
    要(typeof 要取.favorite === 'boolean' && Object.keys(要取).every(键 => ['action', 'kind', 'id', 'favorite','preview','expectedId'].includes(键)), '收藏请求无效')
    return { action: 'favorite', kind: 要取.kind, id: 标识(要取.id, 'id'), favorite: 要取.favorite, preview:要取.preview, expectedId:要取.expectedId }
  }
  要((要取.action===undefined || 要取.action==='prepare') && Object.keys(要取).every(键 => ['kind', 'id', 'version', 'accessCode','action'].includes(键)), '获取请求无效')
  return { action:要取.action, kind: 要取.kind, id: 标识(要取.id, 'id'), version: 标识(要取.version, 'version'), accessCode: 要取.accessCode }
}

// 同一账号的请求按顺序确认。匿名、本机商店和旧服务仍使用本机收藏。
const 收藏请求中 = new Map()
function 同步收藏({catalogUrl,请求=globalThis.fetch},store,账号,写入=false) {
  if (!账号) return
  const 键 = store+':'+账号
  const 上次 = 收藏请求中.get(键)
  if (上次 && !写入) return 上次
  const 本次 = (上次 || Promise.resolve()).then(async ()=>{
    if (读市场账号编号(catalogUrl)!==账号) return
    const 队列 = 待同步收藏(store,账号).filter(x=>商店标识有效(x.id))
    if (写入 && !队列.length) return
    const 时限 = AbortSignal.timeout(1800)
    const 发送 = (url,opts) => 请求(url,{...opts,signal:AbortSignal.any([时限,opts.signal])})
    do {
      const 批次 = 队列.splice(0,200)
      const changes = 批次.map(({kind,id,favorite})=>({kind,id,favorite}))
      const 回 = await 给商店账号请求(catalogUrl,{action:'favorites',changes},发送,账号)
      if (!Array.isArray(回?.favorites) || 回.favorites.length>10000 ||
        !回.favorites.every(x=>['blueprint','node'].includes(x?.kind) && 商店标识有效(x.id))) return
      合并收藏(store,账号,批次,回.favorites)
    } while (队列.length && !时限.aborted)
  }).catch(()=>{ /* 离线或旧服务不影响本机保存，下次浏览重试待确认项。 */ }).finally(()=>{
    if (收藏请求中.get(键)===本次) 收藏请求中.delete(键)
  })
  收藏请求中.set(键,本次)
  return 本次
}

export function 商店HTTP(json, 选项 = {}) {
  const 当前商店 = () => 商店键(process.env.BLUEPRINT_STORE_CATALOG_URL ?? 选项.catalogUrl)
  const 当前账号 = () => 读市场账号编号(选项.catalogUrl)
  // 只短暂复用公开目录和排行。安装、收藏和草稿状态仍按当前账号从本机重新投影。
  let 浏览中, 快照
  async function 浏览(允许复用) {
    const 地址 = process.env.BLUEPRINT_STORE_CATALOG_URL ?? 选项.catalogUrl
    const store = 当前商店(), 账号 = 当前账号()
    if (允许复用 && 快照?.store === store && 快照.账号 === 账号 && Date.now() < 快照.过期) return 快照
    if (浏览中?.store === store && 浏览中.账号 === 账号) return 浏览中.请求
    const 请求 = Promise.all([读取商店目录(选项), 读排行(地址,选项.请求), 同步收藏(选项,store,账号)])
      .then(([目录,排行]) => {
        const 结果 = { store, 账号, 目录, 排行, 过期: Date.now() + 20000 }
        if (浏览中?.请求 === 请求 && 目录.source === 'remote') 快照 = 结果
        return 结果
      }).finally(() => { if (浏览中?.请求 === 请求) 浏览中 = null })
    浏览中 = { store, 账号, 请求 }
    return 请求
  }
  // 离线启动也能核对旧版内置目录。不能可靠匹配的内容一律按私人稿保留。
  try {
    const 账号 = 当前账号()
    if (账号) 本机收藏(当前商店(),账号)
    核对旧作品(校验公开商店目录(JSON.parse(readFileSync(本地目录,'utf8'))),当前商店())
  } catch { /* 单个来源异常不影响启动 */ }
  return async (req, res) => {
    try {
      if (req.method === 'GET') {
        const {目录,排行,账号} = await 浏览(req.headers?.['x-blueprint-gallery'] === '1')
        const 本人 = 当前账号()
        // 首次浏览与自动建号可同时进行。已有身份的请求不能读到切换后的收藏。
        if (账号 && 账号!==本人) throw 错误('市场账号已切换，请刷新',409)
        return json(res, 200, { ok: true, value: 商店视图(目录,排行,本人) })
      }
      if (req.method !== 'POST') return json(res, 405, { ok: false, message: '不支持的请求方法' })
      const 要取 = await 读商店请求(req)
      if (['library','folder','favorite'].includes(要取.action)) {
        const store = 当前商店(), 账号 = 当前账号()
        if (要取.expectedId!==undefined && 要取.expectedId!==账号) throw 错误('市场账号已切换，请刷新',409)
        let value
        if (要取.action==='favorite') {
          try { value = 设置本机收藏(要取,store,账号) }
          catch { throw 错误('无法保存本机收藏',500) }
        }
        // Myhub 先读本机书架，公开目录请求已负责同步。分组和单独打开书架仍沿用原流程。
        if (要取.action!=='folder' && !要取.localOnly) await 同步收藏(选项,store,账号,!!value)
        if (当前账号()!==账号) throw 错误('市场账号已切换，请刷新',409)
        return json(res,200,{ok:true,value:value ?? {...本机书架(要取,store,账号),viewerId:账号}})
      }
      const 目录 = await 读取商店目录(选项)
      const value = await 获取请求的资源(目录, 要取, 选项.请求)
      快照 = 浏览中 = null
      return json(res, 200, { ok: true, value })
    } catch (e) { return json(res, e.码 || 400, { ok: false, message: e.message || String(e) }) }
  }
}
