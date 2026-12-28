/**
 * 驾驶舱的读写（平台说明 3.5、四、五、六）：界面读项目的框架（插槽页，系统文档/框架/）、底座、预设、专家；
 * 写框架里的块（放、拿走、挪、改、新写、调设置）、选底座、配专家、存预设。底座和专家在 系统文档/装配.json。
 * 图上的节点（11-22 自由蓝图，工单 2.5）：加、改、挪、删（先预览会一起删掉哪些）、开始、暂停。节点在内核（defaults 的 `内核/`），开始和暂停在宿主。
 *
 * 认项目：`项目`（项目文件夹的完整路径；零节点的新项目只能这样认）或 `session`（项目里任何一个节点的会话）。
 * GET  /studio/api/platform?项目=|session=           → 平台视图
 * GET  /studio/api/platform?模板目录=1               → 首页和我的图纸共用的本机模板
 * GET  /studio/api/platform?项目=&加节点=1            → 加节点要的：可选的大师、外部 agent 开没开
 * GET  /studio/api/platform?项目=&版本=编号           → 这个位置的版本们（段三，只在版本框打开时调）
 * POST /studio/api/platform {项目|session, 动作, ...} → 节点的动作回它自己的结果；插槽页的动作回新的平台视图。改完都推图纸。
 * 专家自己那一层的插槽（11-23，修改专家页的「高级」）：不认项目，认 `大师`。
 * GET  /studio/api/platform?大师=<名>                → 大师插槽视图（形状同平台视图，节点们只有一项，编号是 `master:<名>`）
 * POST /studio/api/platform {大师, 动作, ...}         → 装、卸、拿走、改条、新条，都只动这位专家那一层；回新的大师插槽视图（带 结果）
 */
import { 记录作品使用 } from './商店状态.js'
import { 保存文字图纸 } from './文字图纸.js'
import { 首次写入, 新建作品, 已改编 } from './私人作品.js'
import { 作品身份, 存快照, 卡片公开状态, 资产指纹, 关联版本项目 } from '../../host/src/资产版本.js'
import { 译 } from './界面语言.js'
import { 插件们, 读装配, 选底座, 配专家, 撤专家, 有效专家, 底座做法们, 选的做法, 预设们, 存成预设, 专家们, 默认设置, 条文字们, 是程序, 改条, 新条,
  框架块们, 节点块们, 线Of, 存到层, 从层拿走, 放回块, 拆块号, 架子, 放块, 拿走块, 设块设置, 层块们, 另存一份, 是只读层, 专家线Of } from '../../host/src/index.js'
import { 是开场文字, 是挂载技能, 是现行文字块, 钩子文字 } from '../../host/src/插件目录.js'
import { 不要记们 } from '../../host/src/框架.js'
import { 带队吗, 跑它的 } from '../../defaults/src/内核/节点.js'
import { 自带技能们, 读技能 } from '../../host/src/专家.js'
import { 记原话 } from '../../defaults/src/记忆/流水.js'
import { 开始, 暂停, 开对话, 继承开对话, 现在的api, 外部说Of } from '../../host/src/启停.js'
import { 同步节点模型 } from '../../host/src/模型.js'
import { 分工说明, 分工参数, 摆方案, 纸条说明, 纸条参数, 递纸条 } from '../../host/src/分工工具.js'
import { 媒体目录, 媒体调用, 外部媒体参数 } from '../../host/src/媒体工具.js'
import { 读项目名称, 采用起的名, 采用节点名, 等起名 } from './借来的/项目名称.js'
import { Codex技能目录, Codex分叉, Codex在跑, Codex现场, 读Codex对话, 读Codex队员对话, 对话记录相对, 记对话 } from '../../defaults/src/外部agent/Codex会话.js'
import { Claude技能名们, Claude分叉, Claude在跑, Claude现场 } from '../../defaults/src/外部agent/Claude会话.js'
import { 读Codex额度 } from '../../defaults/src/外部agent/Codex额度.js'
import { 读Claude额度 } from '../../defaults/src/外部agent/Claude额度.js'
import { 读DeepSeek余额 } from './DeepSeek余额.js'
import { basename as 夹名 } from 'node:path'
import { 大师们, 大师Of, 存大师, 删大师, 回收大师们, 恢复大师, 固定大师们, 岗位指纹 } from '../../host/src/大师.js'
import { existsSync as 有文件, readFileSync as 读节点来源, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join as 接路径, relative as 接相对, dirname } from 'node:path'
import { 未完成图纸, 保存图纸编辑稿, 丢弃图纸草稿, 是编辑夹 } from './图纸编辑稿.js'
import { 模板们, 模板行, 存成模板, 删模板, 用模板, 模板Of, 回收模板们, 恢复模板, 来源图纸 } from '../../host/src/模板.js'
import { 规范项目附件, 保存项目附件, 附件需求原话, 项目请求上限 } from './借来的/项目附件.js'
import { 节选, 改节, 工具说明 } from '../../defaults/src/页.js'
import { 开场段, 节点开场材料, 保存蓝图提示, 开工话, 继续话 } from '../../defaults/src/看得到.js'
import { 分支上下文, 存分支上下文 } from '../../defaults/src/内核/分支上下文.js'
import { 默认分支名, 根们, 独立摆放, 设独立摆放, 摆放独立节点, 并行接入, 挪成母节点, 卡片偏移, 设卡片偏移, 摆放分支卡片, 并行母组Of, 直接母节点们, 开暂存导入节点, 完成暂存导入, 连线们, 保存图纸拖放 } from '../../defaults/src/内核/节点.js'
import { 图纸关系 } from '../../defaults/src/内核/图纸关系.js'
import { 节点规格 } from '../../defaults/src/内核/节点规格.js'
import { 分支名字上限 } from '../../defaults/src/内核/分支命名.js'
import { 队员Of, 队员们, 删队员, 是队员号, 开信息库, 节点Of, 节点模型, 设节点模型, 节点们, 上一层们, 开节点, 改节点, 挪节点, 连下面, 删节点, 写节点文件, 节点文件, 改外部, 总管Of, 改方案, 确认方案, 撤方案, 回收件, 看过, 版本们, 重置, 切版本, 下一个编号, 说话算开始, 标记, 事务, 现在的会话 } from '../../defaults/src/index.js'
import { 回收节点们, 恢复节点, 永久删除节点, 回收队员们, 恢复队员, 永久删除队员 } from '../../defaults/src/内核/index.js'
import { Agent按类型, 外部Agent们 } from '../../defaults/src/外部agent/目录.js'
import { ACP分叉, ACP在跑, ACP现场, ACP选择权限 } from '../../defaults/src/外部agent/ACP会话.js'
import { 执行者们, 外部模型Of } from '../../defaults/src/外部agent/开关.js'
import { 外置键Of, 可派节点类型, 提交可派节点类型 } from '../../defaults/src/外部agent/可派.js'
import { 方案Of, 关闭方案提醒 } from '../../defaults/src/内核/方案.js'
import { 关闭收件提醒 } from '../../defaults/src/内核/收件.js'
import { 项目模型, 设项目模型, 是外部类型, 状态表 } from './新名册.js'
import { 会话的模型 } from './名册视图.js'
import { 会话观察 } from './实时输出.js'
import { 项目信息, 记项目信息 } from '../../defaults/src/内核/库.js'
import { validateConnectionRequest } from './连接.js'
import { 导入来源列表, 外部会话列表, 读外部会话, 外部会话事件, 读Codex原生提示, 旧DSH系统原文 } from './外部会话导入.js'
import { 创建导入环境, DSH对话设置 } from './本机会话来源.js'

export const 底座名 = { memory: '记忆', workspace: '工作空间与隔离', merge: '合并', skills: '全局技能' }

/**
 * 一个钩子给界面的样子（11-14 夜插槽页按时刻画）：挂在哪个时刻、怎么插、会不会停下、按哪些工具或词触发。
 * 代码钩子（run）的插法由代码定，记 null；它要画成会停下，就在声明里写 weight: gate、gate.by（宿主跑代码钩子时不看这两样）。
 */
export const 钩子行 = 钩 => ({
  时机: String(钩?.when ?? ''),
  插法: 钩?.run !== undefined ? null : String(钩?.how ?? 'insert'),
  停: (钩?.weight ?? 'info') === 'gate' ? String(钩?.gate?.by ?? 'user') : null,
  工具们: Array.isArray(钩?.match?.tools) ? 钩.match.tools.map(String) : null,
  之后: !!钩?.match?.after,
  词们: Array.isArray(钩?.match?.keywords) ? 钩.match.keywords.map(String) : null,
  什么时候: typeof 钩?.cue === 'string' ? 钩.cue : null,
  // 节点前的块照这个排（11-16 开场拆成块）。
  顺序: Number.isFinite(Number(钩?.order)) ? Number(钩.order) : null,
})

export const 插件行 = (插, 名 = 插.名) => ({
  名, 原名: 插.名, 独立提示: 插.独立提示, 范围: 插.范围 ?? null, 位置: 插.位置 ?? null, 标题: 插.标题 || 插.名, 一句: 插.一句, 标志: 插.标志, 层: 插.层, 底座: 插.底座, 适用: 插.适用, 错们: 插.错们,
  关卡: 插.钩们.some(钩 => (钩.weight ?? 'info') === 'gate'),
  钩们: (Array.isArray(插.钩们) ? 插.钩们 : []).filter(钩 => 钩 && typeof 钩 === 'object').map(钩子行),
  // 说的字（原文）和带不带代码：插槽页点开一条就地改（11-15）。层是「项目」时改的就是这个项目自己那份。
  字们: 条文字们(插), 程序: 是程序(插),
  设置: Object.entries(插.设置 || {}).map(([键, 值]) => ({ 键, 默认: 默认设置({ 设置: { [键]: 值 } })[键], 说明: 值 && typeof 值 === 'object' && !Array.isArray(值) ? String(值.description ?? '') : '' })),
})

const 面板插件行 = (插, 名) => 插件行({ ...插, 钩们: 插.钩们.filter(钩 => 是开场文字(钩) || 是挂载技能(钩)) }, 名)
const 面板架子 = () => [...架子(null).values()].filter(是现行文字块).map(插 => 面板插件行(插, `架子:${插.名}`))

/**
 * 给界面的一份。不是 Blueprint 项目 → null（零节点的项目照样给：目录、底座、预设都在）。
 * 插槽页照项目的框架（`系统文档/框架/`，host 框架.js）：目录＝框架里的每一块（名＝块的编号 `范围/位置/块名`）＋架子上的（名＝`架子:插件名`）；
 * 每个节点的插件们＝它有效的块（所有节点、它这种类型、它自己）。节点照树排。
 */
export async function 平台视图(根, { ctx, 编号, session, 共享能力 = {}, 单节点 = false } = {}) {
  if (!根) return null
  const 库 = 开信息库(根)
  if (!库) return null
  // 节点面板只需要当前节点的有效插槽。旧客户端仍拿完整视图，同次读取的各节点共享一份框架。
  const 局部 = 单节点 && 编号 != null
  const 装配 = 读装配(根), 目录 = 局部 ? null : 插件们(根), 块们 = 框架块们(根)
  const 快照 = { 块们, 不要: 不要记们(根) }
  const 大师表 = 大师们(), 专家表 = 专家们(根)
  const 节们 = 局部 ? [节点Of(库, 编号)].filter(节 => 节 && !节.隐藏) : 节点们(库)
  const 选中 = 编号 != null ? 节们.find(节 => 节.编号 === String(编号)) : session ? 节们.find(节 => 节.会话 === session) : null
  const [模型显示, 运行模型] = 选中 ? await Promise.all([
    节点模型显示(ctx, 库, 选中, 大师表), 节点运行模型(ctx, 选中),
  ]) : []
  return {
    预设: 装配.preset,
    目录: [...[...块们.values()].filter(是现行文字块).map(块 => 面板插件行(块, 块.号)), ...面板架子()],
    底座: 局部 ? [] : Object.entries(底座做法们(根, 目录)).map(([键, 们]) => ({ 键, 名: 底座名[键] || 键, 做法们: 们.map(插件行), 选: 选的做法(根, 键, { 装配, 目录 })?.名 ?? null })),
    预设们: 局部 ? [] : [...预设们().values()].map(预 => ({ 名: 预.名, 标题: 预.标题, 一句: 预.一句, 层: 预.层 })),
    专家们: [...专家表.values()].map(专 => ({ 名: 专.名, 一句: 专.一句 })),
    自带技能们: 自带技能们().map(技 => ({ 名: 技.name, 说明: 技.description })),
    节点们: 节们.map(节 => {
      const 上面们 = 上一层们(库, 节.编号).reverse(), 位 = { 编号: 节.编号, 类型: 节.类型, 专家: 节.专家 || null }
      // 三层：插件们＝它收到的（最近的一份；盖住了上面哪层）；不要们＝上面有、这条线上说了不要的（图上划掉的块）。
      const { 有效, 不要 } = 节点块们(根, 位, 线Of(位), 快照)
      const 大 = 节.专家 && 大师Of(节.专家, 大师表)
      const 外部 = Agent按类型[节.类型]
      return { 编号: 节.编号, 类型: 节.类型, 名字: 节.名字, 描述: 节.描述 || '', 上一层: 节.上一层 ?? null, 会话: 节.会话 || '', 大师: 大?.名 || 节.专家 || '', 上面们, 线: 线Of(位),
        Agent: 外部?.名 || 'dsh', 模型: 外部 ? 节.外部?.模型 ?? null : 节点模型(库, 节.编号) ?? 大?.模型 ?? null,
        ...(节 === 选中 ? {
          模型显示, 运行模型, 团队协作: 带队吗(节),
          ...(外部 ? { 共享工具: 共享能力[外部.key] !== false } : {}),
        } : {}),
        岗位可改: !!大, 岗位技能们: 大?.技能们 ?? (专家表.has(节.专家) ? [节.专家] : []),
        插件们: 有效.filter(项 => 是现行文字块(项.插)).map(({ plugin, settings, 来自, 范围, 盖, 盖号, 盖范围, 顶范围 }) => ({ plugin, settings, 来自, 范围, 盖, 盖号, 盖范围, 顶范围 })),
        不要们: 不要.filter(项 => 是现行文字块(项.插)).map(({ plugin, 来自, 范围, 在, 在范围 }) => ({ plugin, 来自, 范围, 在, 在范围 })),
        专家们: 有效专家(装配, 位, 上面们), 自己的专家: 装配.experts[节.编号] || [] }
    }),
  }
}

// 运行记录和下次配置分开读取，改选模型不会改变已完成的调用。
async function 节点运行模型(ctx, 节) {
  if (Agent按类型[节.类型]) {
    const { model, effort } = 节.外部 || {}
    return model || effort ? { model: model || '', effort: effort || '' } : null
  }
  if (!节.会话 || !ctx) return null
  try {
    const id = String(节.会话)
    const agent = (ctx.agents ?? ctx.get?.('agents'))?.get?.(id)
    const 最近调用 = events => {
      // 思考档记录在请求头，回复来源可能只含模型。不能把上个模型的档位套给这条回复。
      const 请求 = events.findLastIndex(e => e.type === 'request/header')
      const 配置 = events[请求]?.data?.header?.config
      const 回复 = events.findLastIndex(e => e.type === 'assistant/message' || e.type === 'session/end-seed')
      const 来源 = events[回复]?.data?.message?.source
      if (回复 > 请求 && 来源?.model && (来源.model !== 配置?.model || 来源.reasoningEffort))
        return { model: 来源.model, reasoningEffort: 来源.reasoningEffort || '' }
      return 配置?.model ? { model: 配置.model, reasoningEffort: 配置.reasoningEffort || '' } : null
    }
    if (agent?.session?.ownEvents) return 最近调用(agent.session.ownEvents())
    const query = ctx.get?.('sessionQuery')
    if (query?.observeSession) return await 会话观察(query, id, source => 最近调用(source.events))
  } catch { /* 历史缺失时只展示已知配置。 */ }
  return null
}

async function 节点模型显示(ctx, 库, 节, 大师表) {
  const 外部 = Agent按类型[节.类型]
  if (外部) {
    const 岗位 = 节.专家 && 大师Of(节.专家, 大师表)
    return 节.外部?.模型 ?? 岗位?.外部模型们?.[节.类型] ?? (节.外部?.model ? { model: 节.外部.model } : null)
  }
  const 已选 = 节点模型(库, 节.编号)
  if (已选) return 模型档位显示(ctx, 已选)
  let 会话模型
  if (ctx && 节.会话) {
    try {
      const agent = (ctx.agents ?? ctx.get?.('agents'))?.get?.(String(节.会话))
      会话模型 = agent?.model?.current?.() ?? agent?.options
    } catch { /* 读取下方的会话记录。 */ }
    if (!会话模型?.provider || !会话模型?.model) 会话模型 = await 会话的模型(ctx, 节.会话, { 读全局: false })
    if (会话模型) return 模型档位显示(ctx, 会话模型)
  }
  const 岗位模型 = 节.专家 && 大师Of(节.专家, 大师表)?.模型
  if (!节.会话 && 岗位模型) return 模型档位显示(ctx, 岗位模型)
  let 建议 = 项目模型(库)
  if (!建议) {
    try { 建议 = (ctx?.get?.('agentDefaultModel') ?? ctx?.agentDefaultModel)?.currentSelection?.() } catch { /* 当前没有可读的模型。 */ }
  }
  // 开会话时项目建议只提供模型，思考档按该模型的能力解析。
  return 模型档位显示(ctx, 建议 && { provider: 建议.provider, model: 建议.model })
}

async function 模型档位显示(ctx, 选择) {
  if (!选择?.provider || !选择?.model) return null
  const { provider, model, reasoningEffort } = 选择
  if (reasoningEffort) return { provider, model, reasoningEffort }
  try {
    const 能力 = await ctx?.get?.('llm')?.resolveModelInfo?.(provider, model, AbortSignal.timeout(2000))
    if (能力?.reasoning?.defaultEffort) return { provider, model, reasoningEffort: 能力.reasoning.defaultEffort }
    if (能力 && !能力.reasoning?.efforts?.length) return { provider, model, 档位状态: '无档位' }
    if (能力) return { provider, model, 档位状态: '未选' }
  } catch { /* 模型仍可显示，档位等下一次读取。 */ }
  return { provider, model, 档位状态: '未读取' }
}

async function 大师模型显示(ctx, 视图) {
  const 节 = 视图.节点们[0]
  节.模型显示 = await 模型档位显示(ctx, 节.模型)
  return 视图
}

/**
 * 一位专家自己那一层的插槽（11-23）：形状照平台视图，节点们只有一项（编号 `master:<名>`，线只有这一层），目录是这一层的块加架子。
 * 专家要在大师们里（自带的也算）；这一层所有项目共用，存在 `~/.blueprint/masters/<名>/框架/`。
 */
const 插槽指纹 = 大 => {
  const 夹 = 接路径(大.夹, '框架')
  return 有文件(夹) ? 资产指纹(夹) : ''
}
export function 大师插槽视图(名) {
  const 大 = 大师Of(名)
  if (!大) throw new Error(`没有这位专家：${名}`)
  if (大.Agent !== 'dsh') throw new Error('高级插槽仅适用于 DeepSeek Harness')
  // 11-24 逐层查找：用户那层（master:<名>）只放改过的块，下面是自带卡带的（builtin-master:<名>，只读）。
  const 范围 = `master:${大.名}`, 线 = 专家线Of(大.名)
  const { 有效, 不要 } = 节点块们(null, null, 线)
  const 块们 = 线.flatMap(层 => [...层块们(null, 层).values()])
  return {
    大师: 大.名, 插槽指纹: 插槽指纹(大), 已有稿:已改编(作品身份(大.夹,大.名).原作,false), 预设: null, 底座: [], 预设们: [], 专家们: [],
    目录: [...块们.filter(是现行文字块).map(块 => 面板插件行(块, 块.号)), ...面板架子()],
    节点们: [{ 编号: 范围, 类型: '专家', 名字: 大.名, 描述: 大.一句 || '', 上一层: null, 会话: '', 大师: 大.名, 上面们: [], 线,
      Agent: 大.Agent, 模型: 大.模型 ?? null, 岗位可改: true, 岗位技能们: 大.技能们,
      插件们: 有效.filter(项 => 是现行文字块(项.插)).map(({ plugin, settings, 来自, 范围, 盖, 盖号, 盖范围, 顶范围 }) => ({ plugin, settings, 来自, 范围, 盖, 盖号, 盖范围, 顶范围 })),
      不要们: 不要.filter(项 => 是现行文字块(项.插)).map(({ plugin, 来自, 范围, 在, 在范围 }) => ({ plugin, 来自, 范围, 在, 在范围 })), 专家们: [], 自己的专家: [] }],
  }
}

/** 专家那一层的动作：只认这位专家的两层（自带的只读：改它＝拷到用户那层再改，删它＝在用户那层说不要）。回 { 视图, 结果 }。 */
export async function 大师插槽动作(要) {
  const 大 = 大师们().get(String(要.大师 ?? ''))
  if (!大) throw new Error(`没有这位专家：${要.大师}`)
  if (大.Agent !== 'dsh') throw new Error('高级插槽仅适用于 DeepSeek Harness')
  const 范围 = `master:${大.名}`, 线 = 专家线Of(大.名)
  if (要.基于 != null && 要.基于 !== 插槽指纹(大))
    throw Object.assign(new Error('插槽已在别处修改，请重新打开'), { 码:409 })
  if (!大.自带 && 作品身份(大.夹,大.名).原作) {
    return 首次写入(大,false,大.名,要.已有稿,async (name,取消)=>{
      const 插件 = 要.插件?.startsWith(范围+'/') ? 'master:'+name+要.插件.slice(范围.length) : 要.插件
      const 回 = await 大师插槽动作({...要,大师:name,插件,层:'master:'+name,到:'master:'+name})
      if (回.插槽指纹 === 插槽指纹(大)) { 取消(); return 大师插槽视图(大.名) }
      return {...回,私人稿:大师行(大师Of(name))}
    })
  }
  if (!大.自带) 存快照(大.夹, null, null, { auto:要.自动 === true, important:要.动作 === '拿走' || 要.动作 === '卸' })
  const 这层的 = 号 => { const 块号 = String(号 ?? ''); if (!线.includes(拆块号(块号).范围)) throw new Error(`不是这位专家那一层的块：${块号}`); return 块号 }
  /** 要动的这一块在用户那层的一份（自带的先拷过来）。 */
  const 用户那份 = 号 => 拆块号(号).范围 === 范围 ? 号 : 另存一份(null, 号, 范围)
  let 回 = null
  switch (要.动作) {
    case '装': {
      const 名 = String(要.插件)
      if (名.startsWith('架子:')) { 回 = { 插件: 放块(null, 范围, 名.slice(3)) }; if (要.设置 && Object.keys(要.设置).length) 设块设置(null, 回.插件, 要.设置) }
      else { 回 = { 插件: 用户那份(这层的(名)) }; 设块设置(null, 回.插件, 要.设置 || {}) }
      break
    }
    // 拿走（11-24 每块只有一份）：层＝它住的那一份（自带的换成用户那层对应的）；没说就是这位专家那一层。
    case '卸': case '拿走': {
      const 层 = 要.层 && 线.includes(String(要.层)) && !是只读层(String(要.层)) ? String(要.层) : 范围
      从层拿走(null, 拆块号(这层的(要.插件)).名, 层, 线); break
    }
    case '放回': 放回块(null, 拆块号(String(要.插件)).名, 要.层 && 线.includes(String(要.层)) && !是只读层(String(要.层)) ? String(要.层) : 范围); break
    case '改条': {
      // 到：它住的那一份（11-24 每块只有一份；自带的换成用户那层对应的）；没说就是这位专家那一层。
      const 到 = 要.到 && 线.includes(String(要.到)) && !是只读层(String(要.到)) ? String(要.到) : 范围
      const 号 = 存到层(null, 这层的(要.插件), 到, 线, 号 => 改条(null, 号, { 标题: 要.标题, 字们: 要.字们, 时刻: 要.时刻, 什么时候: 要.什么时候, 停: 要.停 }))
      if (要.设置 && Object.keys(要.设置).length) 设块设置(null, 号, 要.设置)
      回 = { 插件: 号 }
      break
    }
    case '新条': {
      const 号 = 新条(null, { 标题: 要.标题, 时刻: 要.时刻, 什么时候: 要.什么时候, 停: 要.停, 文字: 要.文字, 独立提示: 要.独立提示 === true, 范围 })
      if (要.设置 && Object.keys(要.设置).length) 设块设置(null, 号, 要.设置)
      回 = { 插件: 号 }
      break
    }
    default: throw new Error(`专家那一层不认识这个动作：${要.动作}`)
  }
  return { ...大师插槽视图(大.名), 结果: 回 }
}

/**
 * 「dsh 自带」那块里的技能（11-24 用户：「我要所有 prompt 类的都必须出现在这个界面」）：这个节点看得到的技能目录（名字＋一句），
 * 和每个技能被读进来时模型拿到的正文。没有 skill 工具时照实说：目录不会摆给模型，它也读不了。
 */
async function 技能段(ctx, agent, 有工具) {
  const 头 = '## 技能'
  const 技 = agent.ctx?.get?.('skills') ?? ctx.get?.('skills')
  if (!技?.snapshot) return `${头}\n\n这个节点拿不到 dsh 的技能注册表，一个技能也没挂上。`
  const 信号 = AbortSignal.timeout(10_000)
  let cwd
  try { cwd = await (agent.ctx?.get?.('workingDirectory') ?? ctx.get?.('workingDirectory'))?.ensure?.(agent, 信号) } catch {}
  const 查 = { ...(cwd ? { cwd } : {}), signal: 信号, scope: agent }
  let 们 = []
  try { 们 = (await 技.snapshot(查)).skills ?? [] } catch (e) { return `${头}\n\n技能目录读不出：${e?.message || e}` }
  const 说工具 = 有工具 ? '模型开头收到这份目录，要用哪个就用 skill 工具读进正文。'
    : '⚠️ 这个节点没有 skill 工具：下面这份目录不会摆给模型，它也读不了任何一个。'
  if (!们.length) return `${头}\n\n${说工具}\n\n（目录是空的）`
  const 目录 = 们.map(技能 => `- ${技能.name}：${String(技能.description ?? '').trim()}`).join('\n')
  const 正文们 = []
  for (const 技能 of 们) {
    let 文 = ''
    try { const 全 = await 技.get(技能.name, 查); 文 = String(全?.content ?? 全?.body ?? 全?.instructions ?? '').trim() } catch (e) { 文 = `（读不出：${e?.message || e}）` }
    正文们.push(`### ${技能.name}\n\n${文 || '（没有正文）'}`)
  }
  return `${头}（${们.length} 个）\n\n${说工具}\n\n${目录}\n\n## 技能正文（模型用 skill 读进来时拿到的）\n\n${正文们.join('\n\n')}`
}

/** 「开场」那一块能改的三段（字在 defaults/提示词/开场.md）。 */
const 开场段名们 = ['开场', '开工', '继续']
const 开场字 = () => Object.fromEntries(开场段名们.map(名 => [名, 节选('开场.md', 名)]))

/** 插槽页保存、删掉时选的「所有项目」那一档（11-24）＝ host 框架.js 的 everywhere 那一层（用户那层的预设）。 */
const 所有项目 = 'everywhere'

const 读身体 = async (req, 上限 = 64 * 1024) => {
  const chunks = []; let size = 0
  for await (const chunk of req) { size += Buffer.byteLength(chunk); if (size > 上限) throw Object.assign(new Error('请求过长'), { 码: 413 }); chunks.push(Buffer.from(chunk)) }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
}

function 岗位技能正文(根, 名) {
  return 专家们(根).get(名)?.正文 || '（找不到 Skill 正文）'
}

/**
 * Prompt 面板的预览读开场材料。已停用的执行时机无需拼装或运行代码来预览。
 */
export async function 块现在的字(ctx, 根, 编号, 块) {
  const 库 = 开信息库(根)
  const 节 = 库 && 节点Of(库, String(编号))
  if (!节) throw new Error('找不到这一块')
  if (块 === '@node-prompt') return 节点开场材料(根, 节.编号)?.节点 ?? ''
  if (块 === '@blueprint-prompt' || 块 === '@graph-prompt') {
    const 材料 = 节点开场材料(根, 节.编号, { 继承对话: false })
    return 块 === '@blueprint-prompt' ? 材料?.蓝图 ?? '' : 材料?.图纸 ?? ''
  }
  if (块 === '@agent-prompt') {
    if (节.类型 === 'codex') return 读Codex原生提示(现在的会话(节))
    if (Agent按类型[节.类型] || !节.会话) return ''
    const agent = (ctx?.agents ?? ctx?.get?.('agents'))?.get?.(String(节.会话))
    const 系统原文 = events => events.findLast(e => e.type === 'system/message')?.data?.message?.content
      ?.filter(块 => 块.type === 'text').map(块 => 块.text).join('\n')
    const 记录 = agent?.session?.ownEvents ? 系统原文(agent.session.ownEvents())
      : ctx?.get?.('sessionQuery')?.observeSession
        ? await 会话观察(ctx.get('sessionQuery'), String(节.会话), source => 系统原文(source.events)).catch(() => '')
        : ''
    if (记录) return 记录
    if (!agent) return 旧DSH系统原文(根, String(节.会话))
    const sp = agent.loopCtx?.get?.('systemPrompt') ?? ctx?.get?.('systemPrompt')
    if (!sp?.assemble) return ''
    const { renderPrompt } = await import('@deepseek-ai/dsh-system-prompt')
    return renderPrompt(await sp.assemble({ agent, scope: agent }))
  }
  // 11-24 用户：「我要所有 prompt 类的都必须出现在这个界面」——开场（每个节点第一句话前面那段）和程序在事件上插进来的话，原来插槽页上看不到。
  if (块 === '@open') return [String(await 开场段(根, 节.编号) ?? '').trim(),
    '——第一次开工，接在后面——', 开工话(), '——停过再开始，接在后面——', 继续话()].join('\n\n')
  if (块.startsWith('builtin-skill:')) {
    return 自带技能们().find(技 => 技.name === 块.slice('builtin-skill:'.length))?.content || '（找不到 Skill 正文）'
  }
  if (块.startsWith('role-skill:')) {
    const 名 = 块.slice('role-skill:'.length)
    const 大 = 节.专家 && 大师Of(节.专家)
    if (!(大 ? 大.技能们.includes(名) : 节.专家 === 名)) throw new Error('这个节点没有带这份 Skill')
    return 岗位技能正文(根, 名)
  }
  if (块 === '@dsh' || 块 === '@dsh-prompt') {
    if (!节.会话) return '这一块还没开工（没有会话），开工以后可以查看 dsh 实际给它的内容。'
    const agent = ctx?.get?.('agents')?.get(String(节.会话))
    if (!agent) return '这条会话当前未加载。打开节点对话后，可以回到这里查看预览。'
    const sp = agent.loopCtx?.get?.('systemPrompt') ?? ctx.get?.('systemPrompt')
    if (!sp?.assemble) return '读不到这个会话的系统提示。'
    const { renderPrompt, renderContextSnapshot } = await import('@deepseek-ai/dsh-system-prompt')
    const 组 = await sp.assemble({ agent, scope: agent })
    const 工具们 = (组.tools || []).map(工 => `### ${工.name}\n\n${String(工.description ?? '').trim()}`)
    return [`## 系统提示\n\n${renderPrompt(组)}`, `## 运行环境和项目说明\n\n${renderContextSnapshot(组)}`, `## 工具（${工具们.length} 把）\n\n${工具们.join('\n\n')}`,
      块 === '@dsh' ? await 技能段(ctx, agent, (组.tools || []).some(工 => 工.name === 'skill')) : '']
      .filter(段 => 段.split('\n\n').slice(1).join('').trim()).join('\n\n')
  }
  const 位 = { ...节, 专家: 节.专家 || null }
  const 插 = 节点块们(根, 位).有效.find(项 => 项.plugin === 块)?.插
  if (!是现行文字块(插)) throw new Error(`这个节点没有这一块：${块}`)
  return 插.钩们.filter(钩 => 是开场文字(钩) || 是挂载技能(钩)).map(钩 => 钩子文字(插, 钩.text)).join('\n\n')
}

/** 大师卡给界面的样子。`仓库` 标出供固定入口使用的节点。 */
function 节点商店来源(大) {
  if (大.自带 || !大.夹) return {}
  const 信息 = { ...作品身份(大.夹,大.名), ...卡片公开状态(大.夹) }
  const 文件 = 接路径(大.夹, '.商店.json')
  if (有文件(文件)) try {
    const 记录 = JSON.parse(读节点来源(文件, 'utf8'))
    if (记录.kind === 'node' && typeof 记录.version === 'string') {
      if (!记录.copy) { 信息.商店版本 = 记录.version; 信息.商店编号 = 记录.id }
      if (记录.protected) 信息.受保护 = true
      if (Array.isArray(记录.categories)) 信息.商店分类 = 记录.categories.filter(x => typeof x === 'string')
    }
  } catch { /* 来源标记损坏不影响编辑。 */ }
  return 信息
}
export const 大师行 = 大 => { const 仓库 = !!大.自带 || 固定大师们.includes(大.名)
  return { 名: 大.名, 一句: 大.一句, 技能们: 大.技能们, 岗位页: 大.岗位页, Agent: 大.Agent, 模型: 大.模型 || null,
    岗位指纹: 大.夹 && 岗位指纹(大),
    外部模型们: 大.外部模型们, 自带: !!大.自带, 仓库, ...节点商店来源(大) } }

/**
 * 图纸上加 Worker 的框要的（11-21）：哪几家外部 agent 打开了（有几个页签）、DSH 开没开（大师由它做）、有哪些大师。
 * 首页和项目都用本机的外部 agent 开关及就绪状态。
 */
const 外部可选 = (状态, key) => 状态?.开关?.[key] === true && 状态?.就绪?.[key] === true
export async function 检查模板环境(节点们, 项目模型, { 外部状态, 验外部模型, 模型目录 }) {
  const 外部 = [...new Set(节点们.map(x => Agent按类型[x.类型]).filter(Boolean))]
  const 对话 = 节点们.filter(x => !Agent按类型[x.类型])
  const 状态 = await 外部状态(null, { 立即: true, 键们: 外部.map(x => x.key) })
  const 缺的 = 外部.filter(x => !外部可选(状态, x.key)).map(x => x.名)
  if (对话.length && 状态?.开关?.dsh === false) 缺的.push('DeepSeek Harness')
  if (缺的.length) return { settingsTab: 'agents', message: `这些 Agent 尚未就绪：${缺的.join('、')}` }
  const 已查 = new Set()
  for (const 节 of 节点们) {
    const Agent = Agent按类型[节.类型], 选 = 节.外部模型
    if (!验外部模型 || !Agent || !选) continue
    const 查 = JSON.stringify([Agent.key, 选.model, 选.effort])
    if (已查.has(查)) continue
    已查.add(查)
    try { await 验外部模型(Agent.key, 选.model, 选.effort) }
    catch (error) { return { settingsTab: 'agents', message: `「${节.名字}」的模型设置不可用，请重新选择。 ${error.message}` } }
  }
  if (!对话.length) return null

  const 目录 = await 模型目录()
  const 可用 = new Set(目录.routableProviders)
  const 不可用 = 对话.filter(x => {
    const 选 = x.模型 ?? 项目模型 ?? 目录.default
    if (!选 || !可用.has(选.provider)) return true
    const 组 = 目录.groups?.find(g => g.id === 选.provider)
    return !!组?.models?.length && !组.models.some(m => m.id === 选.model)
  })
  if (!不可用.length) return null
  const 名字 = 不可用.slice(0, 3).map(x => x.名字).join('、') + (不可用.length > 3 ? `等 ${不可用.length} 个节点` : '')
  return { settingsTab: 'media', message: `「${名字}」的对话模型不可用，请连接所需模型，或在节点上重新选择` }
}

const 模板目录 = () => [...模板们().values()].map(模板行)

export function 加节点选项(根, 状态 = null, 仅入口 = false) {
  const 外部们 = 外部Agent们.filter(项 => 外部可选(状态, 项.key)).map(项 => ({ 键: 项.executor, 名字: 项.名 }))
  const dsh = 状态?.开关?.dsh !== false
  if (仅入口) return { 外部们, dsh, 导入会话: true }
  // 模板（11-22 主页讨论）：开母节点时面板多一栏「模板」，列出能用的；还没项目也照常列。
  let 模们 = []
  try { 模们 = 模板目录() } catch {}
  // 下一个编号（11-23 面板卡顶写「建好之后的编号」）：内核照"编号到"算，删掉过的号不再用；还没项目就是 N0（11-26 第一个节点是 N0）。
  let 下一个 = 'N0'
  try { const 库 = 根 && 开信息库(根); if (库) 下一个 = 下一个编号(库) } catch {}
  return { 外部们, dsh, 大师们: [...大师们().values()].map(大师行), 模板们: 模们, 下一个编号: 下一个, 导入会话: true }
}

/**
 * 一个位置的版本们（段三 2.3）：内核的版本表＋从 dsh 会话取的几栏（标题、最后动、在跑；取不到就不给）。
 * 切回后的状态沿用名册判法，预览不写版本记录。
 */
export async function 版本视图(根, 编号, 会话简况 = () => ({})) {
  const 库 = 开信息库(根)
  if (!库) throw new Error('这个文件夹不是 Blueprint 项目')
  const 节 = 节点Of(库, String(编号))
  if (!节) throw new Error(`没有节点 ${编号}`)
  const 们 = [], 外 = 是外部类型(节.类型)
  const 状态Of = 状态表(库, x => x.在跑, x => x.跑过 !== false, x => x.断了)
  for (const 版 of 版本们(库, String(编号))) {
    let 况 = {}
    try { 况 = (await 会话简况(String(版.会话))) || {} } catch { /* 取不到就不给 */ }
    const 切换后状态 = 状态Of(外 ? { ...节, 外部: { state: 'done' } } : { ...节, 会话: 版.会话, 在跑: 况.在跑, 跑过: 况.跑过, 断了: 况.断了 }, { 切版后: true })
    们.push({ 第几版: 版.第几版, 会话: 版.会话, 时间: 版.时间, 当前: !!版.当前, 切换后状态,
      ...(况.标题 ? { 标题: String(况.标题) } : {}), ...(况.最后动 ? { 最后动: 况.最后动 } : {}), 在跑: !!况.在跑 })
  }
  return { 版本们: 们 }
}

/**
 * 左窗「大师」页签（11-21，所有项目共用，host 的 `大师.js`）：
 * GET  /studio/api/masters                              → { 大师们 }
 * POST /studio/api/masters {动作: '存', 原名?, 名, 一句, 技能们, 岗位页, 模型?} → { 大师, 大师们 }（模型不带＝留着原来的，null＝跟项目）
 * POST /studio/api/masters {动作: '删', 名}             → { 大师们 }
 */
export function 大师HTTP(json) {
  return async (req, res) => {
    try {
      const 列 = () => {
        const 行们 = [...大师们().values()].map(大师行)
        const 来源键 = x => JSON.stringify([x.store,x.id])
        const 稿们 = new Map()
        for (const x of 行们) if (x.改编自 && x.作品标识) {
          const key=来源键(x.改编自)
          if(!稿们.has(key)) 稿们.set(key,[])
          稿们.get(key).push(x.作品标识)
        }
        for (const x of 行们) if(x.原作) x.已有稿=稿们.get(来源键(x.原作)) || []
        return 行们
      }
      if (req.method === 'GET') return json(res, 200, { ok: true, value: { 大师们: 列(),
        ...(new URL(req.url || '/', 'http://localhost').searchParams.has('trash') ? { 回收站: 回收大师们() } : {}) } })
      const 要 = await 读身体(req)
      if (要.动作 === '存') {
        const 外部模型们 = 要.外部模型们 === undefined ? undefined : Object.fromEntries(外部Agent们.map(({ 类型 }) =>
          [类型, 外部模型Of(要.外部模型们?.[类型], 类型)]))
        const 参数 = { 原名: 要.原名 || null, 名: 要.名, 一句: 要.一句, 技能们: 要.技能们, 岗位页: 要.岗位页,
          Agent: 要.Agent, 模型: 要.模型, 外部模型们, 基于: 要.基于, 自动: 要.自动 === true }
        const 原 = 要.原名 && 大师们().get(要.原名)
        const 来源 = 原 && !原.自带 && 作品身份(原.夹,原.名).原作
        if (来源 && 要.基于 != null && 岗位指纹(原) !== 要.基于)
          throw Object.assign(new Error('节点已变化，请重新打开'),{码:409})
        const 大 = 来源 ? 首次写入(原,false,要.名,要.已有稿,(name,取消)=>{
          const 之前 = 岗位指纹(大师Of(name))
          const 新 = 存大师({...参数,原名:name,名:name,基于:之前})
          if (要.名 === 原.名 && 岗位指纹(新) === 之前) {取消();return 原}
          return 新
        }) : !参数.原名 && 要.独立新建 === true ? 新建作品(false,参数.名,名=>存大师({...参数,名})) : 存大师(参数)
        return json(res, 200, { ok: true, value: { 大师: 大师行(大), 大师们: 列() } })
      }
      if (要.动作 === '恢复') { 恢复大师(要.回收键); return json(res, 200, { ok:true, value:{ 大师们:列(), 回收站:回收大师们() } }) }
      if (要.动作 === '删') { 删大师(要.名); return json(res, 200, { ok: true, value: { 大师们: 列() } }) }
      return json(res, 400, { ok: false, message: `不认识的动作：${要.动作}` })
    } catch (e) {
      return json(res, e.码 || 400, { ok: false, message: e.message || String(e) })
    }
  }
}

const 长度 = (值, 上限) => 值 === undefined || 值 === null ? undefined : String(值).slice(0, 上限)
const 编号Of = 要 => { const 号 = String(要.编号 ?? '').trim(); if (!号) throw new Error('没说哪个节点'); return 号 }
const 方案号Of = 要 => { const 号 = String(要.号 ?? '').trim(); if (!号) throw new Error('没说哪份方案'); return 号 }
const 收件号Of = 要 => { const 号 = String(要.号 ?? '').trim(); if (!号) throw new Error('没说回哪一件'); return 号 }
/** 没写描述时用关键信息的第一行（11-22 晚：新建节点界面不再写描述，分工表和卡上还要有一行字）。 */
const 第一行 = 文 => String(文 ?? '').split('\n').map(行 => 行.trim()).find(Boolean) || ''

/** 上一层：null、没写、空串都是根。 */
const 上一层Of = 要 => 要.上一层 === null || 要.上一层 === undefined || 要.上一层 === '' ? null : String(要.上一层)

// 单独的动作名让旧服务明确拒绝，避免忽略并行目标、在根层误建独立卡。
const 并行新建 = new Map([['新建并行节点', '加节点'], ['导入并行会话', '导入外部会话'], ['新建并行对话分支', '新建对话分支']])
function 并行请求(库, 要) {
  const 并行目标 = String(要.并行目标 ?? '').trim()
  const 锚 = 节点Of(库, 并行目标)
  if (!锚 || 锚.隐藏) throw new Error('请选择要并行的节点')
  if (要.插在前面 != null || 要.独立) throw new Error('请选择一个新建位置')
  const 上一层 = 要.上一层 === undefined ? 锚.上一层 : 上一层Of(要)
  if (上一层 !== 锚.上一层 && !直接母节点们(库, 锚).some(母 => 母.编号 === 上一层)) throw new Error('图纸结构已变化，请重试')
  return { ...要, 动作: 并行新建.get(要.动作), 并行目标, 上一层 }
}

const 外部回答者 = 类型 => 类型 === 'claude-code' ? 'claude' : Agent按类型[类型].key

function 外部承接话(母, 条们) {
  const 回答者 = 外部回答者(母.类型)
  return 条们.filter(条 => 条.类 === '话' && (条.谁 === '你' || 条.谁 === 回答者)).flatMap(条 => {
    const 附件 = (条.附件们 || []).map(件 => 件.path).filter(Boolean)
    const 文 = [条.文, ...附件].filter(Boolean).join('\n')
    return 文.trim() ? [{ 谁: 条.谁 === '你' ? '用户' : '助手', 文 }] : []
  })
}

function 内置承接话(事件们) {
  return 事件们.flatMap(事件 => {
    const 内容 = 事件.type === 'assistant/message' ? 事件.data?.message?.content
      : 事件.type === 'user/message' && 事件.data?.source?.kind === 'user' ? 事件.data.content : null
    const 文 = (Array.isArray(内容) ? 内容 : []).filter(块 => 块?.type === 'text').map(块 => 块.text).join('\n')
    return 文.trim() ? [{ 谁: 事件.type === 'assistant/message' ? '助手' : '用户', 文 }] : []
  })
}

/**
 * 图上的节点（工单 2.5）。回这个动作自己的结果；动了结构的由内核记事件（分工表跟着重写、节点下一轮开头看到）。
 * - 加节点：建节点、把关键信息写进节点的文件（`.blueprint/节点/<编号>.md`）；不开工。回 { 编号 }。
 *   没给描述就用关键信息的第一行；外部节点（codex、claude-code）带了 `外部模型: { model, effort }` 就存进节点「外部」那一栏的 `模型`（宿主开外部程序时读）。
 *   dsh 节点（普通、专家）带了 `模型: { provider, model, reasoningEffort? }`（12-04 面板上挑的）就存成它自己的模型（内核 `设节点模型`），开会话时盖过项目模型。
 *   带了 `继承上下文: true`、接在一个节点后面（11-23 面板右上角的开关）：新节点的会话从上一层做完的最后一轮分叉（宿主的 `继承开对话`），
 *   还是不开工；回 { 编号, 继承了 }（分不了，比如上一层还没跑完过一轮、是外部节点，`继承了` 是 false，节点照样建好）。
 * - 删节点：连后面一起删；删之前把其中在跑的停掉（删了的节点不该还在跑）。回 { 编号们 }。
 * - 开对话：还没开过会话的节点，点进去对它说话之前先把会话开好（宿主的 `开对话`，不叫它跑）。回 { 会话 }。
 * - 分工方案（段二 2.4）：改方案（用户在面板上改了，整份换掉）、确认方案（照方案真的建节点、不开工；宿主听到确认会告诉提的那个节点）、撤方案（用户点"不要"）。
 * - 回收件（段二 2.6）：你在收件箱里回了一件；宿主听到会把你的话送给那个节点。
 * - 重置（段三 2.3）：给了节点文件就先写，再调内核的 `重置`（给了描述就改描述；会话清空，旧的留在版本里；宿主听到会停旧会话）。不开工。
 * - 切版本（段三 2.3）：这个位置换成第几版（节点的 `会话` 指向那一版）；原来那一版在跑就让它在后台跑完。对总管的编号也能用。
 * - 对总管说：收件箱输入框里说的话，给总 agent。图上没有节点时先建一个普通节点：
 *   没会话就开一个干净的（宿主的 `开对话`，开场照放），再把话当用户的话送进它的会话（`说`，index.js 给：走 dsh 的 sessionController.prompt）。回 { 编号, 会话 }。
 * - 用模板（11-22 主页讨论）：照模板开一棵新的树（最上面一排），全部停着。回 { 编号（根）, 编号们 }。存成模板：把一棵树（给母节点的编号）存进用户那一层。删模板：删用户存的。
 * - 对节点说（11-23 主页输入框）：和「对总管说」一样，先开好它的会话（宿主的 `开对话`），再把话当用户的话送进去。回 { 编号, 会话 }。
 *   带了 `附件们: [{ name, data(base64) }]`（主页输入框照旧版的「插入文件 / 图片」）：先存进项目的 素材/Brief/（旧版同一套小工具，合计 20 MB），话后面附上它们的链接。
 * - 设模型：保存项目的模型建议，供新节点选择。回 { ok, 换了 }。
 * - 读Codex额度、读Claude额度（11-27）：Codex／Claude Code 节点对话页输入框左边、图纸顶栏那个额度圆环用（Claude 的多一个 警告）。带 `只看存的: true` 不起程序、只回存的那份。回 { 额度: { 窗们: [{ 用, 剩, 分钟, 重置（毫秒） }], 计划, 用完了 } | null, 时 }，窗们短的在前。
 * - 标记（11-27）：卡上的标记钮，`开: true` 按亮、`false` 按灭；存进节点的「标记」那一栏，退出再开还在。只管卡的颜色：不改状态、不进收件箱、不叫醒节点，模型看不到。回 { 标记 }。
 * - 设外部模型（11-26）：Codex、Claude Code 节点自己的模型和强度（外部.模型），对话页输入框里换；null＝跟项目。回 { ok, 模型 }。
 */
/**
 * 队员（11-27，内核 队员.js）：节点自己开出来的子 agent。用户：「只能删除或者开始暂停」「规则逻辑他们原本什么逻辑就是什么逻辑」。
 * 开始、暂停、对它说话都走它原生的那条路（`队员控制`，index.js 给：dsh 是 subagents 的 interruptByUser／prompt）；删是图上不再画它（先停下，会话留着）。
 * 别的动作（改、挪、换版本、标记）队员没有。
 */
async function 队员动作(根, 库, 要, 控) {
  const 员 = 队员Of(库, 编号Of(要))
  if (!员 || 员.删了) throw new Error(`没有队员 ${编号Of(要)}`)
  const 要控 = () => { if (!控?.[员.由]) throw new Error(`${员.编号} 是 ${员.由} 开的队员，这里还停不了、说不了话`); return 控[员.由] }
  switch (要.动作) {
    case '暂停': await 要控().停(员, 根); return { ok: true }
    case '开始': await 要控().说(员, '继续', 根); return { ok: true }
    case '对节点说': {
      const 话 = String(要.话 ?? '').trim()
      if (!话) throw new Error('要写说什么')
      await 要控().说(员, 话, 根)
      return { 编号: 员.编号, 会话: 员.会话 }
    }
    case '开对话': return { 会话: 员.会话 }
    // Codex、Claude Code 自己开的队员（11-27）：对话记在 外部run/<队员编号>/对话.jsonl，和外部节点同一个格式，对话页按队员编号读。
    case 'Codex对话': return { ok: true, 条们: 员.由 === 'dsh' ? [] : 员.由 === 'codex' ? 读Codex队员对话(员) : await 读Codex对话(根, 员.编号) }
    case '删节点预览': { const 们 = 队员们(库).filter(别 => 别.编号 === 员.编号 || 别.编号.startsWith(员.编号 + '.')); return { 编号们: 们.map(别 => 别.编号), 名字们: 们.map(别 => 别.名字) } }
    case '删节点': {
      try { await 控?.[员.由]?.停(员, 根) } catch { /* 没在跑、停不了都照样删 */ }
      return { 编号们: 删队员(库, 员.编号) }
    }
    default: throw new Error('队员只能开始、暂停、删除')
  }
}

// 仅记录选入项目时的版本。项目仍按原来的专家引用执行，回看来源不会改动项目。
async function 记录来源节点(库, 根, 编号, 名) {
  const 键 = '来源节点:' + 编号
  try {
    if (项目信息(库, 键)) 记项目信息(库, 键, 'null')
    if (!名 || 是编辑夹(根) || 有文件(接路径(根,'.图纸大师来源'))) return
    const 大 = 大师Of(名, 大师们({ 只读: true }))
    if (!大 || 大.自带 || 固定大师们.includes(大.名)) return
    const key = 存快照(大.夹, null, null, { important:true })
    const 名称 = await 读项目名称(根).catch(() => null), 节 = 节点Of(库, 编号)
    if (节?.专家 !== 名) return
    const 随首节点 = 默认项目夹.test(夹名(根)) && 编号 === '0' && (!名称?.name || 名称.name === 夹名(根))
    const 项目名 = (随首节点 && 节.名字) || 名称?.name || 夹名(根)
    记项目信息(库, 键, JSON.stringify({ name: 大.名, ...关联版本项目(大, 项目名, { key }) }))
    记录作品使用(大,'node',根,编号)
  } catch (e) { console.warn('Blueprint: 无法记录节点来源', e?.message || e) }
}
function 来源节点(库, 编号) {
  if (!库 || !节点Of(库, 编号)?.专家) return null
  try {
    const { name, id, key } = JSON.parse(项目信息(库, '来源节点:' + 编号))
    if (typeof name === 'string' && typeof id === 'string' && typeof key === 'string') return { name, id, key }
  } catch { /* 旧项目没有版本来源 */ }
  return null
}

/** 不知道会话跑没跑过时（测试、没接上宿主）的保守判法：开过会话就算开工过。图纸后台传进来的是和卡上状态同一张表的判法。 */
const 保守没开始 = (根, 节) => 状态表(开信息库(根), () => false, x => !!x.会话)(节) === '没开始'
/** 建项目时自动给的文件夹名（新项目.js 空名字）。打开的已有文件夹、模板草稿、你自己起了名的不在此列。 */
const 默认项目夹 = /^新项目( \d+)?$/
/** 新项目开出第一个节点：项目名就用它的名字（11-29 用户：「新项目的初始名字，就是第一个节点的名字」）；你改过项目名就不动（「除非用户自己修改了」）。文件夹不改名。 */
export async function 项目随首节点(根) {
  if (!默认项目夹.test(夹名(根))) return
  const 首 = 总管Of(开信息库(根))
  const 名 = [...String(首?.名字 ?? '').replace(/\s+/g, ' ').trim()].slice(0, 60).join('')
  if (名) await 采用节点名(根, 名, 首.编号)
}
export async function 节点动作(根, 要, 依赖) {
  // 只在这一下之前图上一个节点都没有时起名：以后再加节点、删了首节点换别人当头，项目名都不跟着换。
  const 库 = 开信息库(根)
  const 头一个 = ['加节点', '导入外部会话', '对总管说', '用模板'].includes(要.动作) && !!库 && !总管Of(库)
  const 果 = await 做节点动作(根, 要, 依赖)
  if (头一个) await 项目随首节点(根).catch(e => console.log(`Blueprint: ⚠️ 项目没跟着第一个节点起名 —— ${e?.message || e}`))
  return 果
}
const 导入中 = new Map()

function 导入模型Of(设置, 类型) {
  const 值 = { model: '', effort: '' }
  for (const 栏 of Object.keys(值)) {
    try { 值[栏] = 外部模型Of({ [栏]: 设置?.[栏] }, 类型)?.[栏] || '' }
    catch { /* 历史记录里格式不兼容的字段留给该 Agent 的默认设置。 */ }
  }
  return 值.model || 值.effort ? 值 : null
}

function 导入会话设置(外部) {
  const 设置 = 是外部类型(外部.类型) ? 导入模型Of(外部.设置, 外部.类型) : 外部.设置
  return { agent: 外部.名, model: 设置?.model || '', effort: 设置?.effort || 设置?.reasoningEffort || '' }
}

async function 读分支截点(根, 库, 母, 会话, 读母会话, { 截至, 截至序号 } = {}) {
  const 外置 = 是外部类型(母.类型)
  const 记录 = 外置 ? await 读Codex对话(根, 母.编号) : 会话 && 读母会话 ? await 读母会话(会话) : []
  const 截 = !会话 ? -1 : 外置
    ? 记录.findLastIndex(条 => 条.类 === '结束' && 条.状态 === 'completed' && (!截至 || 条.at === 截至))
    : 记录.findLastIndex(条 => 条.type === 'turn/end' && 条.data?.reason?.kind === 'completed'
      && (截至序号 == null || 条.seq === 截至序号))
  if (截 >= 0 || 截至序号 != null) return { 记录, 截 }

  // 导入或跨 Agent 继承的文本可以先存在本项目，首次开工才开原生会话。
  const 前文 = 分支上下文(库, 母.编号)
  const 末答 = 前文?.话们.findLastIndex(条 => 条.谁 === '助手') ?? -1
  if (末答 < 0) return { 记录, 截 }
  const 记录末答 = 外置 && 记录.findLast(条 => 条.类 === '话' && 条.谁 === 外部回答者(母.类型) && 条.at <= 前文.截至)
  const 时间 = 记录末答?.at || 前文.截至
  if (截至 && 截至 !== 时间) return { 记录, 截 }
  return { 快照: { 截至: 时间, 话们: 前文.话们.slice(0, 末答 + 1) } }
}

async function 分支来源预览(根, 库, 编号, 读母会话) {
  const 母 = 节点Of(库, 编号)
  if (!母 || 母.隐藏) throw new Error('找不到可以分叉的母节点')
  const 源会话 = 现在的会话(母)
  const { 记录, 截, 快照 } = await 读分支截点(根, 库, 母, 源会话, 读母会话)
  if (快照) {
    const 时间 = Date.parse(快照.截至)
    return { 可继承: true, 源会话, 时间: Number.isFinite(时间) ? 时间 : null,
      ...(快照.截至 ? { 截至: 快照.截至 } : {}) }
  }
  if (截 < 0) return { 可继承: false }
  const 末 = 记录[截]
  const 外置 = 是外部类型(母.类型)
  const 时间 = 外置 ? Date.parse(末.at) : 末.time
  const 模型 = 外置 ? null : DSH对话设置(记录)
  return { 可继承: true, 源会话, 时间: Number.isFinite(时间) ? 时间 : null,
    ...(typeof 末.at === 'string' && 末.at ? { 截至: 末.at } : {}),
    ...(!外置 && Number.isSafeInteger(末.seq) ? { 截至序号: 末.seq } : {}),
    ...(模型 ? { 模型 } : {}) }
}

/** 外部历史先存为本项目的对话，首次发话时交给同一 Agent 接着做。 */
function 存外部导入(库, 外部, 编号, 文件) {
  const 回答者 = 外部回答者(外部.类型)
  const 条们 = 外部.消息们.map(({ role, text, at, model, effort }) => ({
    谁: role === 'user' ? '你' : 回答者, 类: '话', 文: text,
    at: new Date(Number.isFinite(at) ? at : 外部.at || Date.now()).toISOString(),
    ...(model ? { model } : {}), ...(effort ? { effort } : {}),
  }))
  const 模型 = 导入模型Of(外部.设置, 外部.类型)
  const 完成 = 条们.some(条 => 条.谁 === 回答者)
  改外部(库, 编号, () => ({ ...(完成 ? { state: 'done' } : {}), ...(模型 ? { 模型, ...模型 } : {}) }))
  存分支上下文(库, 编号, { 母: 外部.名, 截至: 条们.at(-1).at, 话们: 外部承接话({ 类型: 外部.类型 }, 条们) })
  mkdirSync(dirname(文件), { recursive: true })
  writeFileSync(文件, 条们.map(条 => JSON.stringify(条)).join('\n') + '\n')
}

async function 导入会话(根, 库, 要, 开, 导入环境) {
  const { 来源, id } = 要, 上一层 = 上一层Of(要)
  const 前置 = 要.动作 === '导入前置会话'
  const 插在前面 = 前置 ? String(要.插在前面 ?? '').trim() : null
  const 并行目标 = 要.并行目标, 定位 = 前置 || 并行目标 != null
  if (typeof 来源 !== 'string' || typeof id !== 'string') throw new Error('请选择一条外部会话')
  const 目标 = 前置 ? 节点Of(库, 插在前面) : null
  if (前置 && (!目标 || 目标.隐藏)) throw new Error('请选择前置节点要连向的目标')
  const 存档键 = 前置 ? `导入前置会话:${JSON.stringify([来源, id, 插在前面])}`
    : 并行目标 != null ? `导入并行会话:${JSON.stringify([来源, id, 并行目标])}`
    : `导入会话:${来源}:${id}${上一层 ? `:${上一层}` : ''}`
  const 锁 = `${根}\0${存档键}`
  if (导入中.has(锁)) return 导入中.get(锁)
  const 这次 = (async () => {
    const 原 = JSON.parse(项目信息(库, 存档键) || 'null')
    const 节 = 原 ? 节点Of(库, 原.编号) : null
    const 仍在原位 = 节 && !节.隐藏 && (前置 ? 直接母节点们(库, 目标).some(母 => 母.编号 === 节.编号)
      : 并行目标 != null ? 节.上一层 === 节点Of(库, 并行目标)?.上一层 && 并行母组Of(库, 节.编号) === 并行母组Of(库, 并行目标)
      : 节.上一层 === 上一层)
    if (仍在原位 && 原.类型 === 节.类型 && (是外部类型(节.类型) || 节.会话 === 原.会话)) return 原
    if (仍在原位 && 来源 === 'dsh' && 节.类型 === '普通' && 节.会话 === 原.会话) return { ...原, 类型: 节.类型 }
    const 外部 = await 读外部会话(来源, id, 导入环境)
    const 类型 = 外部.类型, 标题 = 外部.标题
    const 卡片 = { 名字: 标题, 描述: `${外部.名}${外部.cwd ? ` · ${外部.cwd}` : ''}`.slice(0, 600) }
    const 建 = () => {
      const 编号 = 开节点(库, { ...卡片, 类型, 上一层, 插在前面, 并行目标 })
      if (!定位 && 要.独立 === true && 上一层 == null) 设独立摆放(库, 编号, 要.独立位置 ?? {})
      return 编号
    }
    const 登记 = (编号, 会话) => {
      const 结果 = { 编号, 类型, 会话, 标题 }
      记项目信息(库, 存档键, JSON.stringify(结果))
      return 结果
    }
    if (是外部类型(类型)) {
      let 文件
      try {
        return 事务(库, () => {
          const 编号 = 建()
          文件 = 接路径(根, 对话记录相对(编号))
          存外部导入(库, 外部, 编号, 文件)
          return 登记(编号, null)
        })
      } catch (error) {
        if (文件) rmSync(文件, { force: true })
        throw error
      }
    }
    const 导入历史 = 外部会话事件(来源, 外部)
    const 编号 = 事务(库, () => {
      const 新 = 定位 ? 开暂存导入节点(库, 卡片) : 建()
      if (外部.设置?.provider && 外部.设置?.model) 设节点模型(库, 新, 外部.设置)
      return 新
    })
    try {
      const 会话 = await 开(根, 编号, { 导入历史, 标题 })
      if (!定位) return 登记(编号, 会话)
      return 事务(库, () => {
        完成暂存导入(库, 编号, { 上一层, 插在前面, 并行目标 })
        return 登记(编号, 会话)
      })
    } catch (error) {
      if (节点Of(库, 编号) && 连下面(库, 编号).length === 1) 删节点(库, 编号, { 回收: false })
      throw error
    }
  })()
  导入中.set(锁, 这次)
  try { return await 这次 } finally { 导入中.delete(锁) }
}

function 保留拖动前的位置(库, 位置们, 原根们) {
  if (位置们 == null) return
  if (!Array.isArray(位置们)) throw new Error('图纸位置无效')
  for (const 点 of 位置们) {
    const 节 = 节点Of(库, 点?.编号)
    if (!原根们.delete(点?.编号) || !节 || 节.隐藏 || 节.上一层 != null) throw new Error('图纸结构已变化，请重试')
    设独立摆放(库, 节.编号, { x: 点.x, y: 点.y })
  }
}

function 保存拖放(库, 验证, 写) {
  if (!验证) return 写()
  return 事务(库, () => {
    const 读 = () => 图纸关系(节点们(库).map(n => ({ ...n, 并行母组: 并行母组Of(库, n.编号) })), 连线们(库))
    if (读() !== 验证.之前) throw new Error('图纸结构已变化，请重试')
    const 值 = 写()
    if (读() !== 验证.之后) throw new Error('图纸结构已变化，请重试')
    return 值
  })
}

async function 做节点动作(根, 要, { 说, 会话查询, 开 = 开对话, 继承 = 继承开对话, 没开始 = 保守没开始, 队员 = null, 读母会话, 导入环境, 测试记录路径,
  外部分叉 = { codex: Codex分叉, 'claude-code': Claude分叉 } } = {}) {
  const 库 = 开信息库(根)
  if (!库) throw new Error('这个文件夹不是 Blueprint 项目')
  if (要.动作 === '改节点连线') return 保存图纸拖放(库, 编号Of(要), {
    关系落点: { 直连: true, 编辑: 要.方向, 节点们: 要.节点们 }, 拖放验证: 要.拖放验证,
  })
  if (要.动作 === '图纸拖放' || (要.关系落点 && ['挪节点', '并行接入', '挪成母节点', '摆放独立节点'].includes(要.动作))) {
    return 保存图纸拖放(库, 编号Of(要), 要)
  }
  if (并行新建.has(要.动作)) 要 = 并行请求(库, 要)
  const 存落点 = 写 => 保存拖放(库, 要.拖放验证, 写)
  if (是队员号(要.编号) && ['开始', '暂停', '删节点', '删节点预览', '对节点说', '标记', '改节点', '挪节点', '摆放独立节点', '接入独立节点', '并行接入', '挪成母节点', '摆放单张卡片', '重置', '切版本', '开对话', 'Codex对话'].includes(要.动作)) return 队员动作(根, 库, 要, 队员)
  switch (要.动作) {
    case '导入前置会话':
    case '导入外部会话': return 导入会话(根, 库, 要, 开, 导入环境)
    case 'ACP权限': {
      ACP选择权限(根, 编号Of(要), 要.请求, 要.选项 ?? null)
      return { ok: true }
    }
    case '外部对话分支':
    case '新建对话分支': {
      const 母 = 节点Of(库, 上一层Of(要))
      const 母外置 = 是外部类型(母?.类型)
      if (!母 || 母.隐藏 || (要.动作 === '外部对话分支' && !母外置)) throw new Error('找不到可以分叉的母节点')
      const 类型 = 要.动作 === '外部对话分支' ? 母.类型 : 要.类型 ?? (母外置 ? 母.类型 : '普通')
      const 外置 = 是外部类型(类型), 同Agent = 母外置 ? 母.类型 === 类型 : !外置
      if (!外置 && 类型 !== '普通') throw new Error('分支 Agent 无效')
      const 名字Of = () => 长度(要.名字, 分支名字上限)?.trim() || 默认分支名(库, 母)
      const 当前会话 = 现在的会话(母)
      if (要.源会话 && 要.源会话 !== 当前会话) throw new Error('母节点的对话已切换，请重新分叉')
      const 外模型 = 外置 && (要.外部模型 === undefined && 同Agent ? 母.外部?.模型 : 外部模型Of(要.外部模型, 类型))
      const 母前文 = 分支上下文(库, 母.编号)
      const 核对母会话 = () => {
        const 现在的母 = 节点Of(库, 母.编号)
        if (!现在的母 || 现在的母.隐藏 || 现在的母.类型 !== 母.类型 || 现在的会话(现在的母) !== 当前会话) {
          throw new Error('母节点的对话已切换，请重新分叉')
        }
      }
      const 建分支 = () => {
        const 名字 = 名字Of()
        const 编号 = 开节点(库, { 类型, 名字, 上一层: 母.编号, 分支: true, 并行目标: 要.并行目标 })
        if (外模型) 改外部(库, 编号, 外 => ({ ...外, 模型: 外模型 }))
        if (!外置 && 要.模型?.provider && 要.模型?.model) 设节点模型(库, 编号, 要.模型)
        return { 编号, 名字, 类型 }
      }
      const 存文字分支 = (前文, 截至) => 事务(库, () => {
        核对母会话()
        if (!前文.length) throw new Error('母节点还没有可继承的已完成对话')
        const 子 = 建分支()
        存分支上下文(库, 子.编号, { 母: 母.编号, 截至, 话们: 前文 })
        return { ...子, 继承了: true }
      })
      const 换Agent分支 = (话们, 截至) => 存文字分支([...(母前文?.话们 ?? []), ...话们], 截至)

      const { 记录, 截, 快照 } = await 读分支截点(根, 库, 母, 当前会话, 读母会话, 要)
      if (快照) return 存文字分支(快照.话们, 快照.截至)
      if (截 < 0) throw new Error('母节点还没有可继承的已完成对话')
      if (!母外置) {
        const 末 = 记录[截]
        if (!同Agent) {
          return 换Agent分支(内置承接话(记录.slice(0, 截 + 1)), Number.isFinite(末.time) ? new Date(末.time).toISOString() : null)
        }
        核对母会话()
        const 子 = 事务(库, 建分支)
        let 会话 = null
        try { 会话 = await 继承(根, 子.编号, 母.编号, { 截至: 末.seq, 源会话: 当前会话 }) }
        catch (e) { console.log(`Blueprint: ⚠️ ${子.编号} 没继承上 ${母.编号} 的上下文 —— ${e?.message || e}`) }
        if (会话 && 母前文) 存分支上下文(库, 子.编号, 母前文, { 加入开场: false })
        return { ...子, 会话, 继承了: !!会话 }
      }

      const 条们 = 记录
      if (!同Agent) return 换Agent分支(外部承接话(母, 条们.slice(0, 截 + 1)), 条们[截].at)
      const Codex = 类型 === 'codex', ACP = Agent按类型[类型]?.驱动 === 'ACP'
      const 锚 = 条们[截].分叉锚
      // 旧记录缺少原生锚点，先在原生历史里按该轮最后一句回答定位。
      const 前轮 = 条们.findLastIndex((条, i) => i < 截 && 条.类 === '结束')
      const 末句 = !锚 && 条们.slice(前轮 + 1, 截).findLast(条 => 条.类 === '话' && 条.谁 === (Codex ? 'codex' : 'claude'))?.文?.trim()
      const 在跑 = ACP ? ACP在跑 : Codex ? Codex在跑 : Claude在跑
      const 预览仍最新 = 要.源会话 && 截 === 条们.findLastIndex(条 => 条.类 === '结束' && 条.状态 === 'completed')
      const 用最新 = (!要.截至 || 预览仍最新) && !在跑(根, 母.编号) && (母.外部?.state === 'done' || 母.外部?.分支)
      const 分叉 = 外部分叉[母.类型] || (ACP ? ACP分叉 : null)
      if (!分叉) throw new Error('这个 Agent 没有提供会话分叉')
      const 前缀锚 = ACP ? 条们.slice(0, 截 + 1).map(条 => 条.分叉锚).filter(Boolean) : undefined
      const { 会话, 锚点, 末锚 } = await 分叉(根, 母, 锚, 名字Of(), { 末句, 用最新, 前缀锚 })
      if (!会话 || 会话 === 当前会话) throw new Error('外部 Agent 没有返回独立的分支会话')
      const 已用 = 条们[截].model || 条们[截].effort ? 条们[截]
        : 母.外部?.state === 'done' && 截 === 条们.findLastIndex(条 => 条.类 === '结束') ? 母.外部 : null
      return 事务(库, () => {
        核对母会话()
        const 子 = 建分支(), { 编号 } = 子
        改外部(库, 编号, 外 => ({ ...外, [Codex ? '线程' : '会话']: 会话, 分支: true,
          ...(已用?.model ? { model: 已用.model } : {}), ...(已用?.effort ? { effort: 已用.effort } : {}) }))
        if (母前文) 存分支上下文(库, 编号, 母前文, { 加入开场: false })
        const 文件 = 接路径(根, 对话记录相对(编号))
        mkdirSync(dirname(文件), { recursive: true })
        writeFileSync(文件, 条们.slice(0, 截 + 1).map(({ 分叉锚, ...条 }, i) => {
          const 新锚 = i === 截 && 末锚 ? 末锚 : 锚点.get(分叉锚)
          return JSON.stringify(新锚 ? { ...条, 分叉锚: 新锚 } : 条)
        }).join('\n') + '\n')
        return { ...子, 继承了: true }
      })
    }
    case '添加前置节点':
    case '插入前置节点':
    case '加节点': {
      const 关键信息 = String(要.关键信息 ?? '').trim()
      const 外模型 = 是外部类型(要.类型) ? 外部模型Of(要.外部模型, 要.类型) : null
      const 描述 = String(要.描述 ?? '').trim() ? 要.描述 : 第一行(关键信息)
      const 插在前面 = 要.插在前面 == null ? null : String(要.插在前面).trim()
      if (要.动作 !== '加节点' && !插在前面) throw new Error('请选择前置节点要连向的目标')
      const 从 = 上一层Of(要)
      const 要继承 = 插在前面 == null && 要.继承上下文 === true && 从 && !是外部类型(要.类型)
      const 母 = 要继承 && 要.分支 === true ? 节点Of(库, 从) : null
      const 分支 = !!母 && !是外部类型(母.类型)
      const 编号 = 事务(库, () => {
        const 编号 = 开节点(库, { 类型: 要.类型 || '普通', 名字: 长度(要.名字, 60), 描述: 长度(描述, 600), 上一层: 从, 专家: 要.大师 || null, 分支, 插在前面, 并行目标: 要.并行目标, 直连: 要.直连 === true ? true : undefined })
        if (要.独立 === true && 从 == null && 插在前面 == null) 设独立摆放(库, 编号, 要.独立位置 ?? {})
        if (外模型) 改外部(库, 编号, 外 => ({ ...外, 模型: 外模型 }))
        // 开会话时优先用节点自己的模型，没设就用项目模型。
        if (!是外部类型(要.类型) && 要.模型?.provider && 要.模型?.model) 设节点模型(库, 编号, 要.模型)
        if (关键信息) 写节点文件(根, 编号, 关键信息.slice(0, 20_000))
        return 编号
      })
      if (要.大师) await 记录来源节点(库, 根, 编号, 要.大师)
      // 你亲手写给它的关键信息，算你对它说的第一句，进原话流水（11-28，要求账记 31：风之旅人的需求只在 N0 的文件里，dreaming 读不到）。
      if (关键信息) { try { 记原话(根, 编号, { 你说: 关键信息.slice(0, 20_000), 节点名: 节点Of(库, 编号)?.名字 || '', 类: '写给节点' }) } catch (e) { console.log(`Blueprint: ⚠️ ${编号} 的关键信息没记进流水 —— ${e?.message || e}`) } }
      if (要继承) {
        let 会话 = null
        try { 会话 = await 继承(根, 编号, 从) } catch (e) { console.log(`Blueprint: ⚠️ ${编号} 没继承上 ${从} 的上下文 —— ${e?.message || e}`) }
        return { 编号, 继承了: !!会话 }
      }
      return { 编号 }
    }
    case '改节点': {
      const 改 = { 名字: 长度(要.名字, 60), 描述: 长度(要.描述, 600), 类型: 要.类型, 专家: 要.大师 }
      for (const 栏 of Object.keys(改)) if (改[栏] === undefined) delete 改[栏]
      // 换类型（11-26 卡顶的「换类型」）：只给还没开工的换——开工过的，它的对话、外部程序的会话都是照原来那种开的。
      const 节 = 节点Of(库, 编号Of(要))
      if (节 && (改.类型 !== undefined || 改.专家 !== undefined)) {
        const 型 = 改.类型 ?? 节.类型, 岗位 = Object.hasOwn(改, '专家') ? 改.专家 : 节.专家
        const 名字 = 改.名字 ?? 节.名字
        const 规格 = 节点规格(型, 岗位, 名字)
        if (规格.类型 !== 型 || 规格.大师 !== 岗位) {
          改.类型 = 规格.类型
          改.专家 = 规格.大师
          if (规格.名字 !== 名字) 改.名字 = 规格.名字
        }
      }
      const 换了 = 节 && ((改.类型 !== undefined && 改.类型 !== 节.类型) || (改.专家 !== undefined && (改.专家 || null) !== (节.专家 || null)))
      if (换了 && !(await 没开始(根, 节))) throw new Error(`${节.编号}「${节.名字}」已经开工过，不能换类型；要换就新建一个`)
      const 类型 = 改.类型 ?? 节?.类型, 外置 = 是外部类型(类型)
      const 外模型 = 外置 && 要.外部模型 !== undefined ? 外部模型Of(要.外部模型, 类型) : undefined
      const 关键信息 = typeof 要.关键信息 === 'string' && 节 ? 要.关键信息.trim().slice(0, 20_000) : undefined
      const 原来 = 关键信息 !== undefined ? 节点文件(根, 节.编号) : ''
      // 手工节点的卡片摘要由关键信息首行派生，随文本一起更新；方案等另写的摘要照旧。
      if (关键信息 !== undefined && 关键信息 !== 原来 && 改.描述 === undefined) {
        const 首行 = 第一行(原来)
        if (!节.描述 || 节.描述 === 首行.slice(0, 600) || 节.描述 === [...首行].slice(0, 25).join('')) {
          改.描述 = [...第一行(关键信息)].slice(0, 25).join('')
        }
      }
      const 改了 = 事务(库, () => {
        const 改了 = 改节点(库, 编号Of(要), 改)
        if (要.蓝图提示 !== undefined) {
          if (换了 || 要.蓝图Agent !== 跑它的(节.类型)) throw new Error('节点的 Agent 已改变，请重新打开节点')
          保存蓝图提示(根, 库, 节, 要.蓝图提示)
          改了.push('蓝图提示')
        }
        if (外置) {
          设节点模型(库, 节.编号, null)
          if (外模型 !== undefined) {
            改外部(库, 节.编号, ({ 模型, ...余 }) => 外模型 ? { ...余, 模型: 外模型 } : 余)
            改了.push('外部模型')
          }
        } else if (要.模型 !== undefined) {
          设节点模型(库, 节.编号, 要.模型)
          改了.push('模型')
        }
        if (关键信息 !== undefined) {
          写节点文件(根, 节.编号, 关键信息)
          改了.push('关键信息')
        }
        return 改了
      })
      if (换了 && 改.专家 !== undefined && 改.专家 !== 节.专家) await 记录来源节点(库, 根, 节.编号, 改.专家)
      if (!外置 && 节?.会话 && 改了.includes('模型')) {
        const api = 现在的api()
        const agent = api?.会话.活着的(节.会话)
        try { if (agent) await 同步节点模型(api.ctx, agent, 根, 节.编号) }
        catch (e) { console.log(`Blueprint: ⚠️ 节点模型没同步 —— ${e?.message || e}`) }
      }
      // 仍记录用户新增的原话，保留现有开场与记忆机制。
      if (关键信息 && 关键信息 !== 原来) try { 记原话(根, 节.编号, { 你说: 关键信息, 节点名: 节点Of(库, 节.编号)?.名字 || 节.名字, 类: '写给节点' }) } catch (e) { console.log(`Blueprint: ⚠️ ${节.编号} 的关键信息没记进流水 —— ${e?.message || e}`) }
      return { 改了 }
    }
    case '摆放独立节点': return 存落点(() => ({ 位置: 摆放独立节点(库, 编号Of(要), 要) }))
    case '摆放单张卡片': return 事务(库, () => ({ 偏移: 设卡片偏移(库, 编号Of(要), { x: 要.x, y: 要.y }) }))
    case '摆放分支卡片': return 存落点(() => 摆放分支卡片(库, 编号Of(要), 要.偏移们))
    case '挪成母节点': return 存落点(() => ({ 挪了: 挪成母节点(库, 编号Of(要), 要) }))
    case '并行接入': return 存落点(() => 事务(库, () => {
      const 编号 = 编号Of(要)
      const 原根们 = 要.保留根位置 != null && new Set(根们(库).map(n => n.编号))
      const 挪了 = 并行接入(库, 编号, 要)
      if (挪了 && 要.清除卡片偏移 === true) 设卡片偏移(库, 编号, 卡片偏移(库, 要.并行目标))
      if (挪了) 保留拖动前的位置(库, 要.保留根位置, 原根们)
      return { 挪了 }
    }))
    case '接入独立节点':
    case '挪节点': return 存落点(() => 事务(库, () => {
      const 号 = 编号Of(要), 上一层 = 上一层Of(要)
      if (要.动作 === '接入独立节点') {
        const 节 = 节点Of(库, 号)
        if (!节 || 节.隐藏 || 节.上一层 != null) throw new Error('这个节点已不再独立摆放')
        if (!上一层) throw new Error('请选择要接到的节点')
      }
      const 分支 = 要.归位分支 === true ? 连下面(库, 号).filter(id => !节点Of(库, id)?.隐藏) : null
      const 起点 = 分支 && 卡片偏移(库, 号)
      const 原根们 = 要.保留根位置 != null && new Set(根们(库).map(n => n.编号))
      const 挪了 = 挪节点(库, 号, { 上一层, 序: 要.序 ?? null, 断开前置: 要.断开前置, 同行归位: 要.同行归位 })
      if (挪了 && 起点) {
        for (const id of 分支) {
          const { x = 0, y = 0 } = 卡片偏移(库, id) ?? {}
          设卡片偏移(库, id, { x: x - 起点.x, y: y - 起点.y })
        }
      } else if (挪了 && 要.清除卡片偏移 === true) 设卡片偏移(库, 号, null)
      // 两棵树合并时保留目标树在图纸上的位置。要是目标已经换了树，整次操作回滚。
      if (挪了 && 要.目标根位置 != null) {
        const 根号 = 上一层们(库, 号).at(-1)
        const { 编号, x, y } = 要.目标根位置
        const 组 = 根号 && 并行母组Of(库, 根号), 代表 = 组 && 根们(库).find(n => 并行母组Of(库, n.编号) === 组)?.编号
        if (!根号 || (根号 !== 编号 && 代表 !== 编号)) throw new Error('图纸位置无效')
        设独立摆放(库, 代表 || 根号, { x, y })
      }
      if (挪了) 保留拖动前的位置(库, 要.保留根位置, 原根们)
      return { 挪了 }
    }))
    case '整理独立节点': return 事务(库, () => {
      for (const { 编号 } of 根们(库)) if (独立摆放(库, 编号)?.x != null) 设独立摆放(库, 编号, {})
      for (const { 编号 } of 节点们(库)) if (卡片偏移(库, 编号)) 设卡片偏移(库, 编号, null)
      return {}
    })
    case '恢复节点': {
      const 编号 = 编号Of(要)
      return { 编号们: 是队员号(编号) ? 恢复队员(库, 编号) : 恢复节点(库, 编号) }
    }
    case '永久删除节点': {
      const 编号 = 编号Of(要)
      return { 编号们: 是队员号(编号) ? 永久删除队员(库, 编号) : 永久删除节点(库, 编号) }
    }
    case '删节点预览': {
      const 编号们 = 连下面(库, 编号Of(要))
      if (!编号们.length) throw new Error(`没有节点 ${编号Of(要)}`)
      return { 编号们, 名字们: 编号们.map(号 => 节点Of(库, 号)?.名字 || '') }
    }
    case '删节点': {
      const 编号们 = 连下面(库, 编号Of(要))
      for (const 号 of 编号们) await 暂停(根, 号).catch(() => {})
      return { 编号们: 删节点(库, 编号Of(要)) }
    }
    case '开始': await 开始(根, 编号Of(要)); return { ok: true }
    case '暂停': await 暂停(根, 编号Of(要)); return { ok: true }
    // 标记只管颜色；循环在库里执行，连续点击不会因前端尚未重画而漏掉一档。
    case '标记': return { 标记: 标记(库, 编号Of(要), 要.循环 === true ? '循环' : 要.开 === true) }
    // Codex 节点输入框左边的额度（11-27）：账户的、按机器存一份；不新鲜就单独起 app-server 读一次（不开会话、不花模型调用）。读不到回 null，界面不画。
    case '读Codex额度': { const 读 = await 读Codex额度({ 只看存的: 要.只看存的 === true }); return { 额度: 读?.额度 ?? null, 时: 读?.时 ?? null } }
    // Claude Code 节点同一个圆环（11-27）：账户的、按机器存一份；不新鲜就起一次 claude 只发 initialize 和 get_usage（不发话、不花模型调用）。
    case '读Claude额度': { const 读 = await 读Claude额度({ 只看存的: 要.只看存的 === true }); return { 额度: 读?.额度 ?? null, 时: 读?.时 ?? null } }
    case '开对话': return { 会话: await 开对话(根, 编号Of(要)) }
    case '改方案': {
      if (!Array.isArray(要.节点们)) throw new Error('方案的节点们要是一列')
      改方案(库, 方案号Of(要), 要.节点们.slice(0, 50))
      return { 改了: true }
    }
    case '确认方案': return { 新节点们: 确认方案(库, 方案号Of(要)) }
    case '撤方案': 撤方案(库, 方案号Of(要)); return { ok: true }
    case '重置': {
      const 号 = 编号Of(要)
      if (!节点Of(库, 号)) throw new Error(`没有节点 ${号}`)
      if (要.节点文件 !== undefined && 要.节点文件 !== null) await 写节点文件(根, 号, String(要.节点文件).slice(0, 20_000))
      重置(库, 号, 要.描述 === undefined || 要.描述 === null ? {} : { 描述: String(要.描述).slice(0, 600) })
      return { ok: true }
    }
    case '切版本': {
      const 第几版 = Number(要.第几版)
      if (!Number.isInteger(第几版) || 第几版 < 1) throw new Error('第几版要是 1 起的整数')
      切版本(库, 编号Of(要), 第几版)
      return { ok: true }
    }
    case '对总管说': {
      const 话 = String(要.话 ?? '').trim()
      if (!话) throw new Error('要写说什么')
      // 总 agent（11-23 晚撤了 superagent）＝最上面一排第一个；图上一个节点都没有就先开一个通用节点（和主页第一句一样，11-24 用户「第一句话开通用节点」）。
      const 编号 = 总管Of(库)?.编号 || 开节点(库, { 类型: '普通', 名字: 话.split('\n').map(行 => 行.trim()).find(Boolean).slice(0, 20), 上一层: null })
      const 会话 = await 开(根, 编号)
      await 说(会话, 话.slice(0, 20_000))
      return { 编号, 会话 }
    }
    // 主页点模板先画预览，第一次开始、说话时才建项目（12-02）：带着预览上改过的那一份（节点们）来。
    case '用模板': return await 用模板(根, String(要.名 ?? ''), Array.isArray(要.节点们) ? {
      节点们: 要.节点们, 连线们: Array.isArray(要.连线们) ? 要.连线们 : undefined, 图纸方向: 要.图纸方向,
    } : {})
    case '保存文字图纸': return 保存文字图纸(根,库,要,会话查询)
    case '存成模板': return { 模板: 模板行({ ...存成模板(根, 编号Of(要), { 名: 要.名, 一句: 长度(要.一句, 600) ?? '', 覆盖: 要.覆盖 === true, 默认方向: 要.默认方向 }), 层: '用户' }) }
    case '另存模板副本':
    case '存图成模板': return 保存图纸编辑稿(根,{ ...要, 名:String(要.名 ?? ''), 一句:长度(要.一句,600) ?? '' })
    case '删模板': return 删模板(String(要.名 ?? ''))
    // 纸条（11-29 构 203；12-01 从队员那一段挪到这里：原来放错了地方，节点递纸条报「不认识的动作」）：递纸条＝Codex、Claude Code 节点经 MCP 递一张，
    // 12-01 构 211 起递了就送（等送到才回）、reply 选要不要回话；用户点的"送过去""不送"撤了。
    case '递纸条': return { 文: await 递纸条(根, 编号Of(要), { to: 要.to, text: 要.text, reply: 要.reply }) }
    case '摆方案': {
      // Codex、Claude Code 节点通过 Blueprint 的 MCP 服务摆分工方案（11-26 用户：「做吧，用 MCP」）：它们被关在项目里、碰不到信息库，
      // MCP 服务把参数原样送到这里，和普通节点的 propose_nodes 同一份校验和回执（分工工具.js）。回 { 文 }：回执，原样给它。
      const nodes = 要.nodes ?? []
      return { 文: 摆方案(根, 编号Of(要), nodes, await 提交可派节点类型(根, 测试记录路径?.(), nodes)) }
    }
    case '对节点说': {
      const 话 = String(要.话 ?? '').trim(), 号 = 编号Of(要)
      if (!话) throw new Error('要写说什么')
      if (!节点Of(库, 号)) throw new Error(`没有节点 ${号}`)
      const 附件 = 要.附件们 ? 规范项目附件(要.附件们) : []
      // Codex 节点（11-25 改走 app-server 会话）：在做就插进这一轮，没在做就开一轮；第一次开会话带上开场。Claude Code 节点（11-26）同一套。
      // 11-26 用户：「codex 和 Claude code 的输入框类似普通节点，也包含附件选模型与强度功能」——附件和普通节点一样存进 素材/Brief、话后面列出路径；
      // 带了 外部模型 就先存成这个节点的模型（这一轮起用；在做时插的话，下一轮起用）。
      const 类型 = 节点Of(库, 号).类型
      if (是外部类型(类型)) {
        const ACP = Agent按类型[类型]?.驱动 === 'ACP'
        if (要.外部模型 !== undefined) { const 选 = 外部模型Of(要.外部模型, 类型); 改外部(库, 号, 外 => { const { 模型, ...余 } = 外 || {}; return 选 ? { ...余, 模型: 选 } : 余 }) }
        await 保存项目附件(根, 附件)
        // 送给它的是话＋附件链接（和普通节点一样）；对话记录里分开记原话和附件，对话页画成附件卡。
        const 原话 = 话.slice(0, 20_000), 文 = 附件需求原话(原话, 附件), 开场 = await 开场段(根, 号)
        const 选项 = { 开场, ...(附件.length ? { 记成: { 文: 原话, 附件们: 附件.map(f => ({ name: f.name, path: f.path })) } } : {}) }
        // 停着（最后点的是暂停）又被你直接说话叫起来：算点了开始，做完卡上是「交了」（11-26 真跑 N42 做完了还是「停了」）。
        说话算开始(库, 号)
        const 回 = await 外部说Of(类型)(根, 号, 文, 选项)
        return { 编号: 号, 会话: null, [ACP ? 'ACP' : 类型 === 'codex' ? 'Codex' : 'Claude']: 回 }
      }
      if (typeof 说 !== 'function') throw new Error('这里送不了话（没接 dsh 的会话）')
      await 保存项目附件(根, 附件)
      const 会话 = await 开(根, 号)
      await 说(会话, 附件需求原话(话.slice(0, 20_000), 附件))
      if (总管Of(库)?.编号 === 号) void 首句起名(根, 号, 会话, 话).catch(e => console.log(`Blueprint: ⚠️ ${号} 没起成名字 —— ${e?.message || e}`))
      return { 编号: 号, 会话 }
    }
    case '设图纸方向': {
      if (要.方向 !== '横' && 要.方向 !== '竖') throw new Error('图纸方向只能是横或竖')
      记项目信息(库, '图纸方向', 要.方向)
      return { 图纸方向: 要.方向 }
    }
    case '设模型': {
      const 存 = 设项目模型(库, { provider: 要.provider, model: 要.model, reasoningEffort: 要.reasoningEffort })
      return { ok: true, 换了: [], 模型: 存 }
    }
    case '设外部模型': {
      // 对话页的模型和强度属于节点，下一轮起用。
      const 号 = 编号Of(要), 节 = 节点Of(库, 号)
      if (!节) throw new Error(`没有节点 ${号}`)
      if (!是外部类型(节.类型)) throw new Error(`${号} 不是外置节点`)
      const 选 = 外部模型Of(要.外部模型, 节.类型)
      改外部(库, 号, 外 => { const { 模型, ...余 } = 外 || {}; return 选 ? { ...余, 模型: 选 } : 余 })
      return { ok: true, 模型: 选 }
    }
    case 'Codex对话': {
      // 11-25：Codex 节点的对话页照这份画（11-26 Claude Code 节点同一份格式，谁＝claude，也走这里）（你说的、它说的、命令、改的文件、出的图、出错、结束）。
      const 编号 = 编号Of(要)
      const 节 = 节点Of(库, 编号)
      if (!节) throw new Error(`没有节点 ${编号}`)
      const 现场 = 节.类型 === 'codex' ? Codex现场(根, 编号) : 节.类型 === 'claude-code' ? Claude现场(根, 编号) : ACP现场(根, 编号)
      const 条们 = await 读Codex对话(根, 编号)
      const 现场条们 = 现场?.条们 || []
      if (现场条们.length) {
        const 已保存 = new Set(条们.map(条 => 条.步骤ID).filter(Boolean))
        条们.push(...现场条们.filter(条 => !已保存.has(条.步骤ID)))
      }
      return { ok: true, 条们, ...(现场?.权限们?.length ? { 权限们: 现场.权限们 } : {}),
        ...(现场?.运行进度 ? { 运行进度: 现场.运行进度 } : {}) }
    }
    case '看过': {
      // 滚到底确认已看过结果。待回答的问题继续留在收件箱。
      if (!节点Of(库, 编号Of(要))) throw new Error(`没有节点 ${编号Of(要)}`)
      return { ok: true, 看过: 看过(库, 编号Of(要)) }
    }
    case '关闭收件提醒': {
      if (!Array.isArray(要.号们) || !要.号们.length || 要.号们.some(号 => typeof 号 !== 'string' || !/^[QF]\d+$/.test(号))) {
        throw new Error('没有可以关闭的收件提醒')
      }
      const 号们 = new Set(要.号们)
      return 事务(库, () => {
        关闭收件提醒(库, 号们)
        关闭方案提醒(库, 号们)
        return { ok: true }
      })
    }
    case '回收件': {
      const 话 = String(要.话 ?? '').trim()
      if (!话) throw new Error('要写回什么')
      回收件(库, 收件号Of(要), 话.slice(0, 20_000))
      return { ok: true }
    }
    default: return undefined
  }
}

/** 简介最多几个字（11-25 用户：「简介不超过 12 个字」，11-26 改成 25；和宿主 propose_nodes 那条一样）。 */
const 简介上限 = 25
/**
 * 第一句话起名（11-25 用户：「我希望第一个节点的名字和简介是自己起的，且这个名字就是项目名字，且简介不超过 12 个字」）：
 * 项目名还没人起过（建项目时的默认，或刚照这个节点抄的，见 项目随首节点）时，第一个节点收到话以后单调一次模型（宿主的 判官Of，照 dsh 起会话标题的做法），
 * 回来的名字给第一个节点和项目（文件夹不改名），简介给第一个节点（截到 25 个字，11-26 由 12 改）；会话标题跟着换。项目名起过（自动、手动）就不动，所以只起一次。
 */
const 还没起名 = async (根, 号) => 等起名(await 读项目名称(根), 根, 号)
async function 首句起名(根, 号, 会话, 话) {
  if (!await 还没起名(根, 号)) return
  const api = 现在的api(), agent = api?.会话?.活着的?.(会话)
  if (!agent || !api.会话.判官Of) return
  const 回 = await api.会话.判官Of(agent)(节选('起名.md', '起名'), String(话).slice(0, 4000))
  const 块 = /\{[\s\S]*\}/.exec(String(回 ?? ''))?.[0]
  let 值 = {}
  try { 值 = JSON.parse(块 || '{}') } catch { return }
  const 一行 = 字 => String(字 ?? '').replace(/\s+/g, ' ').trim()
  const 名字 = [...一行(值.name)].slice(0, 20).join(''), 简介 = [...一行(值.summary)].slice(0, 简介上限).join('')
  if (!名字) return
  if (!await 还没起名(根, 号)) return
  const 库 = 开信息库(根)
  if (!节点Of(库, 号)) return
  改节点(库, 号, { 名字, ...(简介 ? { 描述: 简介 } : {}) })
  await 采用起的名(根, 名字, 号)
  api.会话.标?.(agent, `${号} ${名字}`)
}

// 只在点开目录时查询。原文由当前节点的目录按名称解析，前端不能指定文件路径。
async function 节点技能目录(ctx, 根, 节, 技能总表行, 原文名) {
  const 目录 = async (范围, 们, 读原文, 部分失败 = false) => {
    const 表 = new Map()
    for (const 技 of 们) {
      if (技.name && !表.has(技.name) && 技.invocation?.modelInvocable !== false) 表.set(技.name, 技)
    }
    if (原文名 != null) {
      const 技 = 表.get(原文名)
      if (!技 || !读原文 || 技.可读 === false) throw new Error('此节点无法读取这份 Skill')
      return { 文: await 读原文(技) }
    }
    return { 范围, 部分失败, 技能们: [...表.values()].map(技 => ({
      名: 技.name, 说明: String(技.description || ''), 可读: !!读原文 && 技.可读 !== false,
    })) }
  }
  if (节.类型 === 'codex') {
    const { 技能, 部分失败 } = await Codex技能目录(根)
    const 们 = 技能.map(技 => ({ ...技, 可读: !!技.path && 夹名(技.path) === 'SKILL.md' }))
    return 目录('项目', 们, 技 => 读技能(技.path)?.正文 || '', 部分失败)
  }
  if (节.类型 === 'claude-code') {
    const 名们 = Claude技能名们(根, 节.编号)
    if (名们) return 目录('会话', 名们.map(name => ({ name })))
  }
  if (Agent按类型[节.类型]) return { 范围: '未提供' }
  const agent = 节.会话 && (ctx?.agents ?? ctx?.get?.('agents'))?.get?.(String(节.会话))
  const 注册表 = agent && (agent.ctx?.get?.('skills') ?? ctx.get?.('skills'))
  if (注册表?.snapshot) {
    const signal = AbortSignal.timeout(8000)
    const 工作目录 = agent.ctx?.get?.('workingDirectory') ?? ctx.get?.('workingDirectory')
    const cwd = await 工作目录?.ensure?.(agent, signal) || 根
    const 查 = { cwd, scope: agent, signal }
    const { skills } = await 注册表.snapshot(查)
    return 目录('会话', skills, async 技 => {
      const 全 = await 注册表.get(技.name, 查)
      return 全?.content ?? 全?.body ?? 全?.instructions ?? ''
    })
  }
  if (!技能总表行) return { 范围: '未提供' }
  const 行们 = (await 技能总表行(根)).filter(行 => 行.开)
  return 目录('项目', 行们.map(行 => ({ name: 行.名, description: 行.说, 文: 行.文 })),
    async 技 => 技.文 ?? (await ctx.get('skills')?.get?.(技.name, { cwd: 根 }))?.content ?? '')
}

export function 外部工具可用(共享能力, 根, 编号) {
  const 库 = 根 && 编号 ? 开信息库(根) : null
  const Agent = 库 && Agent按类型[节点Of(库, String(编号))?.类型]
  // 旧桥接进程获取目录时可能还没带节点号。此时只在所有 Agent 都允许时列出工具。
  return Agent ? 共享能力[Agent.key] !== false : Object.values(共享能力).every(Boolean)
}

const 分工动作 = new Set(['摆方案', '递纸条', '媒体目录', '媒体调用'])

export function 平台HTTP(json, { projectRootOf, onChange, ctx, 外部状态 = async () => null, 会话简况 = () => ({}), 说, 项目根们 = async () => [],
  列出DSH, 读取DSH, 技能总表行, 没开始 = null, 队员 = null, 共享能力Of = () => ({}), 测试记录路径 }) {
  const 导入环境Of = 根 => 创建导入环境({ 根, 列出DSH, 读取DSH,
    项目根们: async () => [...new Set([根, ...await 项目根们()].filter(Boolean))] })
  const 读母会话 = 会话 => 会话观察(ctx?.get('sessionQuery'), 会话, source => source.events)
  return async (req, res, 来源) => {
    // 通用 HTTP 路由传路径字符串，只有本地分工服务传已鉴权的项目和节点。
    const 分工节点 = typeof 来源 === 'string' ? null : 来源
    try {
      if (req.method === 'GET') {
        const 问 = 分工节点 ? new URLSearchParams({ 分工工具: '1', 项目: 分工节点.根, 编号: 分工节点.编号 }) : new URL(req.url ?? '/', 'http://localhost').searchParams
        if (问.has('模板分工')) {
          const 节点 = 模板Of(问.get('模板分工'))?.节点们.find(x => x.键 === 问.get('编号'))
          if (!节点) return json(res, 404, { ok: false, message: '找不到这个模板节点' })
          return json(res, 200, { ok: true, value: 节点.描述 })
        }
        if (问.has('模板目录')) return json(res, 200, { ok: true, value: { 模板们: 模板目录() } })
        if (问.has('图纸草稿')) return json(res, 200, { ok:true, value:未完成图纸() })
        if (问.has('模板名称')) return json(res, 200, { ok:true, value:[...模板们().keys()] })
        if (问.has('模板回收站')) return json(res, 200, { ok: true, value: 回收模板们() })
        if (问.get('大师')) {
          const 名 = 问.get('大师'), 块 = 问.get('块')
          if (块?.startsWith('role-skill:')) {
            const 技 = 块.slice('role-skill:'.length)
            if (!大师Of(名)?.技能们.includes(技)) throw new Error('这位专家没有带这份 Skill')
            return json(res, 200, { ok: true, value: { 文: 岗位技能正文(null, 技) } })
          }
          return json(res, 200, { ok: true, value: await 大师模型显示(ctx, 大师插槽视图(名)) })
        }
        if (问.has('开场字')) return json(res, 200, { ok: true, value: 开场字() })
        // 顶栏的 DeepSeek 余额（11-28）：账号的，不分项目；走 dsh 自己的 deepseekAccount（DeepSeek余额.js）。
        if (问.has('DeepSeek余额')) return json(res, 200, { ok: true, value: await 读DeepSeek余额(ctx).catch(() => ({ 失败: true })) })
        const 项目 = 问.get('项目'), session = 问.get('session')
        if (问.has('加节点')) {
          const 根 = 项目 || session ? await projectRootOf({ 项目, session }) : null
          const 仅入口 = 问.has('仅入口')
          const 状态 = await 外部状态(根, { 仅入口 })
          return json(res, 200, { ok: true, value: 加节点选项(根, 状态, 仅入口) })
        }
        if (问.has('导入来源') || 问.has('外部会话')) {
          validateConnectionRequest(req)
          // 首页可在建项目之前浏览会话；附带项目时仍核对该项目。
          const 根 = 项目 || session ? await projectRootOf({ 项目, session }) : null
          if ((项目 || session) && (!根 || !开信息库(根))) throw new Error('找不到这个项目')
          const 环境 = 导入环境Of(根)
          if (问.has('导入来源')) return json(res, 200, { ok: true, value: await 导入来源列表(环境) })
          if (问.has('预览导入会话')) return json(res, 200, { ok: true, value:
            导入会话设置(await 读外部会话(问.get('外部会话'), 问.get('预览导入会话'), 环境)) })
          const 页 = Number(问.get('页') || 0)
          if (!Number.isSafeInteger(页) || 页 < 0) throw new Error('页码无效')
          return json(res, 200, { ok: true, value: await 外部会话列表(问.get('外部会话'), 页, 问.get('搜索') ?? '', 环境) })
        }
        const 根0 = await projectRootOf({ 项目, session })
        if (问.has('来源图纸')) {
          validateConnectionRequest(req)
          const 库 = 根0 && 开信息库(根0)
          if (!库) throw new Error('找不到这个项目')
          return json(res, 200, { ok:true, value:来源图纸(库) })
        }
        if (问.has('分支来源')) {
          validateConnectionRequest(req)
          const 库 = 根0 && 开信息库(根0)
          if (!库) throw new Error('找不到这个项目')
          return json(res, 200, { ok: true, value: await 分支来源预览(根0, 库, 问.get('分支来源'), 读母会话) })
        }
        if (问.has('节点回收站')) {
          validateConnectionRequest(req)
          const 库 = 根0 && 开信息库(根0)
          if (!库) throw new Error('找不到这个项目')
          return json(res, 200, { ok: true, value: [
            ...回收节点们(库),
            ...回收队员们(库).map(员 => ({ 编号: 员.编号, 名字: 员.名字 || 员.编号, 类型: 员.由, 队员: true })),
          ] })
        }
        if (问.has('节点技能')) {
          validateConnectionRequest(req)
          const 库 = 根0 && 开信息库(根0)
          const 节 = 库 && 节点Of(库, 问.get('节点技能'))
          if (!节 || 节.隐藏) throw new Error('找不到节点')
          const value = await 节点技能目录(ctx, 根0, 节, 技能总表行, 问.get('技能原文'))
          return json(res, 200, { ok: true, value })
        }
        // 外部节点 MCP 服务与详情页共用这份项目工具说明。
        if (问.has('分工工具')) {
          if (!外部工具可用(共享能力Of(), 根0, 问.get('编号'))) return json(res, 200, { ok: true, value: { 共享: false } })
          const 能 = 可派节点类型(根0, 测试记录路径?.())
          return json(res, 200, { ok: true, value: { description: 分工说明(根0, 能), inputSchema: 分工参数(能), 纸条: { description: 纸条说明(), inputSchema: 纸条参数 },
            媒体: { 目录: { description: 工具说明('media_catalog'), inputSchema: { type: 'object', properties: {}, additionalProperties: false } }, 调用: { description: 工具说明('media_call'), inputSchema: 外部媒体参数 } } } })
        }
        if (问.get('看') && 问.get('块')) return json(res, 200, { ok: true, value: { 文: await 块现在的字(ctx, 根0, 问.get('看'), 问.get('块')) } })
        if (问.has('来源节点')) return json(res, 200, { ok: true, value: 来源节点(开信息库(根0), 问.get('来源节点')) })
        if (问.get('版本')) return json(res, 200, { ok: true, value: await 版本视图(根0, 问.get('版本'), 会话简况) })
        if (问.get('节点文件')) {
          const 库 = 开信息库(根0), 号 = 问.get('节点文件')
          if (!库 || !节点Of(库, 号)) throw new Error(`没有节点 ${号}`)
          return json(res, 200, { ok: true, value: { 文字: String(await 节点文件(根0, 号) ?? '') } })
        }
        return json(res, 200, { ok: true, value: await 平台视图(根0, { ctx, 编号: 问.get('编号'), session, 共享能力: 共享能力Of(), 单节点: 问.get('单节点') === '1' }) })
      }
      const 要 = await 读身体(req, 项目请求上限)
      if (分工节点 && (!分工动作.has(要?.动作) || 要.项目 !== 分工节点.根 || 要.编号 !== 分工节点.编号))
        return json(res, 403, { ok: false, message: '当前 MCP 会话无权执行此操作' })
      const 基本动作 = 并行新建.get(要.动作) ?? 要.动作
      if (['导入外部会话', '导入前置会话', '恢复节点', '永久删除节点', '保存文字图纸'].includes(基本动作)) validateConnectionRequest(req)
      // 插槽页上改「开场」（11-24 用户：「开场也要能改」）：开场.md 里开场、开工、继续三段，所有节点共用这一份。
      if (要.动作 === '改开场') { for (const 名 of 开场段名们) if (typeof 要.段们?.[名] === 'string') 改节('开场.md', 名, 要.段们[名]); return json(res, 200, { ok: true, value: 开场字() }) }
      // 专家页改的（专家那层、所有专家、所有项目）开着的项目里都看得到：每个项目推一下图纸（11-24 用户：「存到所有项目后开着的项目也要刷新」）。
      if (要.大师 && !要.项目 && !要.session) {
        const 值 = await 大师模型显示(ctx, await 大师插槽动作(要))
        for (const 别 of await 项目根们()) onChange?.(别)
        return json(res, 200, { ok: true, value: 值 })
      }
      // 主页模板卡上的「删除」（11-24）：模板是所有项目共用的，不用项目。
      if (要.动作 === '丢弃图纸草稿') {
        validateConnectionRequest(req)
        return json(res, 200, { ok:true, value:丢弃图纸草稿(要) })
      }
      if (要.动作 === '删模板' && !要.项目 && !要.session) return json(res, 200, { ok: true, value: 删模板(String(要.名 ?? '')) })
      if (要.动作 === '恢复模板' && !要.项目 && !要.session) return json(res, 200, { ok: true, value: 恢复模板(要.回收键) })
      const 根 = 分工节点?.根 || await projectRootOf({ 项目: 要.项目, session: 要.session })
      if (!根) return json(res, 400, { ok: false, message: '找不到这个项目' })
      if (分工动作.has(要.动作) && !外部工具可用(共享能力Of(), 根, 要.编号)) {
        return json(res, 403, { ok: false, message: '已关闭此 Agent 的 Blueprint 工具共享' })
      }
      // Codex、Claude Code 节点经 MCP 用媒体 API（11-30，要求账构 206）：和 DeepSeek 节点那两把同一份，key 留在后台，出的东西落进这个项目。
      if (要.动作 === '媒体目录' || 要.动作 === '媒体调用') {
        const 库 = 开信息库(根)
        if (!库 || !节点Of(库, String(要.编号 ?? ''))) return json(res, 400, { ok: false, message: `没有节点 ${要.编号}` })
        const 值 = 要.动作 === '媒体目录' ? await 媒体目录(ctx) : await 媒体调用(ctx, 要.参数 && typeof 要.参数 === 'object' ? 要.参数 : {}, { root: 根, signal: AbortSignal.timeout(310_000) })
        // 出的东西记进它的对话记录（和 Codex 自己出的图一样一条"图"），对话里当场看得到、文件廊里也有（11-30：新项目 32 的 Claude 出了图，哪里都看不到）。
        const agent = Agent按类型[节点Of(库, String(要.编号)).类型]
        const 谁 = agent?.驱动 === 'ACP' ? agent.key : agent?.类型 === 'codex' ? 'codex' : 'claude'
        for (const 件 of 值.files || []) await 记对话(根, String(要.编号), { 谁, 类: '图', 文件: 接相对(根, 件.path) })
        return json(res, 200, { ok: true, value: { 文: JSON.stringify(值) } })
      }
      const 新建 = ['加节点', '添加前置节点', '插入前置节点'].includes(基本动作)
      if (新建 || ['改节点', '确认方案', '新建对话分支'].includes(基本动作)) {
        const 库 = 开信息库(根)
        const 方案 = 库 && 要.动作 === '确认方案' ? 方案Of(库, 要.号) : null
        const 换Agent = 基本动作 === '新建对话分支' && 库 && 节点Of(库, 上一层Of(要))?.类型 !== 要.类型
        const 类型们 = 方案?.状态 === '待定' ? 方案.节点们.filter(项 => !项.删 && (!项.改 || 节点Of(库, 项.改)?.类型 !== 项.类型)).map(项 => 项.类型)
          : 新建 || 换Agent || (要.动作 === '改节点' && 库 && 节点Of(库, String(要.编号 ?? ''))?.类型 !== 要.类型) ? [要.类型] : []
        const 键们 = 类型们.filter(型 => Object.hasOwn(外置键Of, 型)).map(型 => 外置键Of[型])
        const 方案用DSH = 方案 && 类型们.includes('普通')
        if (键们.length || 方案用DSH) {
          const 状态 = await 外部状态(根, { 立即: true, 键们 })
          if (方案用DSH && 状态?.开关?.dsh === false) throw new Error('DeepSeek Harness 已关闭，请在方案中改选 Agent 或到 Agent 选择开启')
          const 不可选 = Object.values(执行者们).find(执 => 键们.includes(执.开关) && !外部可选(状态, 执.开关))
          if (不可选) throw new Error(`${不可选.名字} 尚未启用或未就绪，请到 Agent 选择检查`)
        }
      }
      const 节点的 = await 节点动作(根, 要, { 说, ...(基本动作==='保存文字图纸' ? { 会话查询:ctx?.get('sessionQuery') } : {}), ...(没开始 ? { 没开始 } : {}), 队员, 读母会话, 测试记录路径,
        ...(['导入外部会话', '导入前置会话'].includes(基本动作) ? { 导入环境: 导入环境Of(根) } : {}) })
      if (节点的 !== undefined) {
        if (基本动作 !== 'Codex对话' && 基本动作 !== '删节点预览') onChange?.(根)
        return json(res, 200, { ok: true, value: 节点的 })
      }
      let 回 = null
      /** 动了所有项目那层：别的项目没自己改过的马上就看到（逐层查找，11-24），推一下它们的图纸。 */
      const 推开 = async () => { const 们 = await 项目根们(); for (const 别 of 们) if (别 !== 根) onChange?.(别); return { 所有项目: true } }
      const 是所有项目层 = 层 => /^(everywhere|master:)/.test(String(层 ?? ''))  // 用户那层（所有项目、某位专家）别的项目也看得到
      /** 这个节点这条线上的三层（所有节点、它这种类型、它自己）：按层存、按层拿走都照它认。 */
      const 线的 = 编号 => {
        const 库 = 开信息库(根), 节 = 库 && 节点Of(库, String(编号 ?? ''))
        if (!节) throw new Error('找不到这个节点')
        return 线Of({ 编号: 节.编号, 类型: 节.类型, 专家: 节.专家 || null })
      }
      switch (要.动作) {
        // 框架里的块（11-16）：「装」从架子放一块进 位置 那个范围（插件写 `架子:名`），或给已有的块调设置；「卸」拿走那一块（挪进 框架回收）。
        case '装': {
          const 名 = String(要.插件)
          if (名.startsWith('架子:')) { 回 = { 插件: 放块(根, String(要.位置 || 'project'), 名.slice(3)) }; if (要.设置 && Object.keys(要.设置).length) 设块设置(根, 回.插件, 要.设置) }
          // 自带的块调设置（11-24）：先拷一份到本项目，设置写在那份上。
          else { const 号 = 是只读层(拆块号(名).范围) ? 另存一份(根, 名, 'project') : 名; 设块设置(根, 号, 要.设置 || {}); 回 = { 插件: 号 } }
          break
        }
        case '卸': 拿走块(根, String(要.插件)); break
        // 按层拿走（11-18）：只这个节点不要／这一类都不要／全部节点都不要。上面一层还有这一块，就在 层 那里留一个「不要」记号（图上划掉，放得回来）。
        // 层＝everywhere 就是「所有项目都不要」（11-24 起它是真的一层：用户那层的预设）。
        case '拿走': {
          回 = 从层拿走(根, 拆块号(String(要.插件)).名, String(要.层), 线的(要.编号))
          if (是所有项目层(要.层)) 回 = { ...回, ...(await 推开()) }
          break
        }
        case '放回': 放回块(根, 拆块号(String(要.插件)).名, String(要.层)); break
        case '选底座': 选底座(根, String(要.键), String(要.做法)); break
        case '配专家': 配专家(根, String(要.编号), String(要.专家)); break
        case '撤专家': 撤专家(根, String(要.编号), String(要.专家)); break
        // 插槽页上就地改、新写每一条（11-15，host 的 条.js）：改的存进这个项目那一层。保存时选存到哪一层（到）。
        case '改条': {
          const 原号 = String(要.插件), 到 = 要.到 ? String(要.到) : null
          const 改 = 号 => 改条(根, 号, { 标题: 要.标题, 字们: 要.字们, 时刻: 要.时刻, 什么时候: 要.什么时候, 停: 要.停 })
          // 到＝everywhere 就是「存到所有项目」（11-24 起是真的一层）；没说到哪、这块又是自带的，存到本项目。
          const 层 = 到 || (是只读层(拆块号(原号).范围) ? 'project' : null)
          const 号 = 层 && 层 !== 拆块号(原号).范围 ? 存到层(根, 原号, 层, 线的(要.编号), 改) : 改(原号)
          if (要.设置 && Object.keys(要.设置).length) 设块设置(根, 号, 要.设置)
          回 = { 插件: 号, ...(是所有项目层(层) ? await 推开() : {}) }
          break
        }
        case '新条': {
          const 库 = 开信息库(根), 节 = 库 && 节点Of(库, String(要.编号 ?? ''))
          if (!节) throw new Error('找不到这个节点')
          const 位 = String(要.位置 || `node:${节.编号}`)
          const 号 = 新条(根, { 标题: 要.标题, 时刻: 要.时刻, 什么时候: 要.什么时候, 停: 要.停, 文字: 要.文字, 独立提示: 要.独立提示 === true, 范围: 位 })
          if (要.设置 && Object.keys(要.设置).length) 设块设置(根, 号, 要.设置)
          回 = { 插件: 号, ...(是所有项目层(位) ? await 推开() : {}) }
          break
        }
        case '存预设': 回 = { 夹: 存成预设(根, { 名: 要.名, 标题: 要.标题, 一句: 要.一句 }) }; break
        default: return json(res, 400, { ok: false, message: `不认识的动作：${要.动作}` })
      }
      onChange?.(根)
      return json(res, 200, { ok: true, value: { ...(await 平台视图(根, { ctx, 编号: 要.编号, session: 要.session, 共享能力: 共享能力Of(), 单节点: 要.单节点 === '1' })), 结果: 回 } })
    } catch (e) {
      // 内核不碰界面语言，它的报错在这里翻译。
      const 说 = e.message === '目标需要有其他子节点' ? 译('目标需要有其他子节点') : e.message || String(e)
      return json(res, e.码 || 400, { ok: false, message: 说 })
    }
  }
}
