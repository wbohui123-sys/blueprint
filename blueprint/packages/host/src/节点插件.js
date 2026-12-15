/**
 * 宿主接进 dsh 的那一个插件（协议 第五节）：挂在节点的 preset 上（`blueprint/agent.cordis.yml`），所有 Blueprint 节点的事件都经过它。
 *
 * 它做的事（11-22 自由蓝图：节点全部平级，什么时候跑只看用户，见 `启停.js`）：
 * - 开张时把自带、用户两层里带代码的插件载进来：底座的做法跑一次 `apply`，所有代码插件的工具注册上；
 *   工具调用时再看这个节点能不能用（底座选的是不是这一种、节点装没装这个插件）。另注册一把：分工的 `propose_nodes`（把方案摆给用户），
 *   所有 dsh 节点都有。11-25 撤了 `hand_back`（用户：「我要最简洁的方式」）：分段的节点一段做完就自然停下等用户，下一轮开头选择机照他的话挑哪一段。11-25 撤了 `start_nodes`、总 agent 的 `assign_work`
 *   （用户：「整个撤掉，assign_work 也撤」）：节点只建结构、写说明，开工只有用户在图上点；要 AI 自己带队做，开 team 节点。
 * - 收件箱（11-24 晚撤了 to_user）：节点一轮自然跑完停下，收件箱自动挂一件「待回复」（同一节点只挂一件）；按停、出错、被重置的不挂。
 * - 用户直接在节点对话里说话：它待用户的几件收件都算回了（内核 `你开口`）。用户在收件箱输入框对总 agent 说的也一样。
 * - 一轮停下（turn-end）的钩子场里多两样信号（段四，记忆插件靠它决定叫不叫影子、叫哪一份）：`改了文件`（这一轮有写、改文件的工具调用成功了）、
 *   `用户开口`（这一轮由用户的话起头，或这一轮里用户插过话、调过 `你开口`）。
 * - 每一轮开头：会话第一步（和压缩以后）把【开场】放在最前面，后面跟「节点前」的块；结构变了，插【结构变了】（新的分工表）；
 *   各块的 turn-start；选择机挑这一轮的页（`selector.js`）。
 * - 每一步、每一轮停、每次调工具，照框架现查该跑哪些钩子（`钩子.js`），把结果落到 dsh 上：追加的话、拒绝、引导、不许、补充。没有关卡（11-22 段二撤了）。
 * - 节点开会话时挂上技能：装的"挂着"插件，加上仓库 `blueprint/技能/` 里的（分工 skill 在这里）。
 * - 影子的会话不跑钩子，它要调工具一律拦下。
 */
import { 插件们, 载代码 } from './插件目录.js'
import { 读装配, 有效专家 } from './装配.js'
import { 有效块 } from './框架.js'
import { 跑钩子, 挂着的 } from './钩子.js'
import { 选的做法, 底座代码, 底座做法们 } from './底座.js'
import { 会话服务, 话 } from './会话.js'
import { 开影子, 影子们, 分叉问, 分叉写 } from './影子.js'
import { 专家们, 自带技能们 } from './专家.js'
import { 装媒体工具 } from './媒体工具.js'
import { 挑应对, 忘了上次, 应对来路 } from './selector.js'
import { 接上, 删掉的会话, 记住 } from './启停.js'
import { 开信息库, 会话的节点, 节点Of, 节点模型, 设节点模型, 记看到结构, 放收件, 待你的, 你开口, 改收件类, 说话算开始, 回纸条们, 事务, 开节点, 记会话, 跑它的 } from '../../defaults/src/内核/index.js'
import { 默认分支名 } from '../../defaults/src/内核/节点.js'
import { 分支上下文, 存分支上下文 } from '../../defaults/src/内核/分支上下文.js'
import { 简介上限, 分工参数, 分工说明, 摆方案, 纸条参数, 纸条说明, 递纸条 } from './分工工具.js'
import { 会话器Of } from '../../defaults/src/会话器.js'
import { 开场段, 结构变了话 } from '../../defaults/src/看得到.js'
import { 工具说明 } from '../../defaults/src/页.js'
import { 测试记录文件, 可派节点类型, 提交可派节点类型 } from '../../defaults/src/外部agent/可派.js'
import { 记原话, 记一轮 } from '../../defaults/src/记忆/流水.js'
import { 记快照 } from '../../defaults/src/快照.js'
import { 设做梦的问 } from '../../defaults/src/记忆/梦.js'
import { 项目模型, 校验节点模型, 固定节点模型, 选单会话模型 } from './模型.js'
import { BlockAssembler } from '@deepseek-ai/dsh-llm'
import { 文字Of, 这一轮最后说的 } from '../../defaults/src/会话事件.js'
import { 藏外部委派工具 } from './外部委派.js'

export const name = 'blueprint-host'
export const inject = ['tools']

const 喊 = (说, e) => console.log(`Blueprint: ⚠️ ${说}${e ? ` —— ${(e && e.message) || e}` : ''}`)
const 根Of = agent => agent?.session?.header?.cwd || null
/** 节点简介（卡上那一行）最多几个字（11-25 用户：「简介不超过 12 个字」；11-26 改成 25：「25 个字差不多？」——卡上简介能写满两行，不然第二行空着）。住在 分工工具.js。 */
export { 简介上限 }
const 只回一段字 = Object.freeze({
  schema: { type: 'object', additionalProperties: false, required: ['文'], properties: { 文: { type: 'string' } } },
  render: (_参数, 值) => [{ type: 'text', text: String(值.文) }],
})
const 用户原话 = 们 => (们 || []).filter(m => ['user', 'api'].includes(m.source?.kind))
  .map(m => (m.content || []).filter(b => b.type === 'text').map(b => b.text).join('')).join('\n').trim()

/**
 * 节点正跑着时用户在它的对话里说话：插进这一轮（`steer`，下一步就送到），不排到下一轮（11-21）。排队那次真跑：
 * 回答等了 18 分钟才送到，期间它撤了那道题、问了新的，回答被当成新题的答案。只改节点会话；普通 dsh 会话照 dsh 自己的设置
 * （用户 11-21：装上 dsh 还是原样）。dsh 收用户的话时调会话的 followup（排队）或 steer（插进），这里给节点会话的 followup 套一层。
 */
export function 忙时插话(agent) {
  if (typeof agent?.followup !== 'function' || typeof agent.steer !== 'function' || agent.followup.blueprint插话) return
  const 原 = agent.followup.bind(agent)
  const 改 = message => agent.status === 'running' && message?.source?.kind === 'user' ? agent.steer(message) : 原(message)
  改.blueprint插话 = true
  agent.followup = 改
}

/** 给钩子、框架看的节点：编号、类型、名字、上一层、专家。 */
export const 钩子节点 = 节 => 节 && { 编号: 节.编号, 类型: 节.类型, 名字: 节.名字, 上一层: 节.上一层 ?? null, 专家: 节.专家 ?? null }

/** 这个会话是哪个节点（`钩子节点` 那几样）；不是 → null。只认节点表里记着的会话。 */
export function 认节点(agent) {
  const 根 = 根Of(agent)
  const 库 = 根 && 开信息库(根)
  return 钩子节点(库 && 会话的节点(库, agent.session.id)) || null
}

/** dsh 的用户分叉已经按所选事件截好历史，把这条会话挂到原节点下面。 */
function 分叉挂到图上(agent, source) {
  const 会话 = agent?.session, 头 = 会话?.header
  if (source !== 'startup' || !头?.isSeeded || !头.parentSession || 头.origin || 头.delegationDepth || !会话.id.startsWith('session-')) return
  const 库 = 头.cwd && 开信息库(头.cwd)
  if (!库) return
  const 母 = 会话的节点(库, 头.parentSession, { 含旧版: true })
  if (!母 || 母.隐藏 || 跑它的(母.类型) !== 'dsh') return
  事务(库, () => {
    if (会话的节点(库, 会话.id, { 含旧版: true })) return
    const 名字 = 默认分支名(库, 母)
    const 编号 = 开节点(库, { 名字, 上一层: 母.编号, 分支: true })
    记会话(库, 编号, 会话.id)
    const 模型 = 节点模型(库, 母.编号)
    if (模型) 设节点模型(库, 编号, 模型)
    const 上下文 = 分支上下文(库, 母.编号, { 会话: 头.parentSession })
    if (上下文) 存分支上下文(库, 编号, 上下文, { 加入开场: false })
  })
}


/**
 * 给代码插件用的那一套（插件的 `apply(api)`、`hooks.x(钩)`、工具的 `run(api, 参数, exec)` 都拿到它）。
 * 只读的东西都是现算：插件目录、框架、底座做法每次调用时现读，改了不用重启。
 */
export function 宿主api(ctx) {
  const 会话 = 会话服务(ctx)
  const api = {
    ctx, 会话, 喊, 话, 根Of, 插件们, 读装配, 有效块, 有效专家, 选的做法, 底座做法们, 底座代码, 专家们, 认节点,
    /** 从一个节点做完的那几轮分叉出去，照一段话写一页，回它写的字（影子.js 的 分叉写）。 */
    分叉写: 场 => 分叉写(ctx, { 喊, ...场, 收: 场.收 }),
    /** 一个项目的会话器（编号 ↔ 会话：活着的、在跑、拿）。 */
    会话器: 根 => 会话器Of(api, 根),
    /** 这个节点（{编号,类型}）的框架里有没有某个插件（按声明的名字认）。 */
    装了(根, 节点, _上面们, 插件名) { return 有效块(根, 节点).some(项 => 项.插.名 === 插件名) },
    /** 这个节点框架里某个插件的设置（声明里的默认值合上块里 设置.json 的）；没有 → null。 */
    设置Of(根, 节点, _上面们, 插件名) {
      const 项 = 有效块(根, 节点).find(项 => 项.插.名 === 插件名)
      if (!项) return null
      const 默认 = Object.fromEntries(Object.entries(项.插?.设置 || {}).map(([键, 值]) => [键, 值 && typeof 值 === 'object' && !Array.isArray(值) && 'default' in 值 ? 值.default : 值]))
      return { ...默认, ...项.settings }
    },
    /** 节点开会话时要挂的技能：装的"挂着"插件＋仓库 `blueprint/技能/` 里的。用户的技能（~/.dsh/skills，Skill 页签那些）由预设里的 dsh skill-filesystem 自己挂（11-23）。 */
    技能们Of(根, 节点, _上面们) {
      let 挂 = []
      try { 挂 = 挂着的({ 根, 节点, 上面们: [] }) } catch (e) { 喊('挂着的技能没算出来', e) }
      return [...挂, ...自带技能们().filter(技 => !挂.some(已 => 已.name === 技.name))]
    },
  }
  return api
}

export async function apply(ctx) {
  const api = 宿主api(ctx)
  藏外部委派工具(ctx)
  const 底座们Of = 根 => Object.keys(底座做法们(根)).map(键 => 选的做法(根, 键)).filter(Boolean)
  接上(api, ctx)
  // Blueprint 节点复用原生选模菜单，只写回这个节点和会话。
  ctx.inject?.(['sessionController'], scope => scope.effect(() => {
    const 控制器 = scope.get('sessionController')
    const 原选模 = 控制器?.selectModel
    if (typeof 原选模 !== 'function') return
    const 选模 = async function (请求) {
      const id = String(请求.sessionId)
      const session = ctx.agents?.get(id)?.session || ctx.sessions?.get(id)
      let 根 = session?.header?.cwd
      if (!根 && !session) {
        let 观察
        try {
          观察 = await scope.get('sessionQuery')?.observeSession?.(id)
          根 = 观察?.header?.cwd
        } catch { /* 原生入口处理无法读取的会话。 */ }
        finally { 观察?.[Symbol.dispose]?.() }
      }
      const 库 = 根 && 开信息库(根)
      const 节点 = 库 && 会话的节点(库, id)
      if (!节点 || 跑它的(节点.类型) !== 'dsh') return 原选模.call(this, 请求)
      const selected = await 校验节点模型(ctx, 请求)
      await ctx.get('llm').resolveCallConfig(selected)
      const { error } = await 选单会话模型(控制器, id, selected)
      if (error) throw error
      设节点模型(库, 节点.编号, selected)
      return { selected }
    }
    控制器.selectModel = 选模
    return () => { if (控制器.selectModel === 选模) 控制器.selectModel = 原选模 }
  }))
  ctx.on('agent/request', async ({ agent, signal }, next) => {
    const 请求 = await next()
    const 根 = 根Of(agent), 节点 = 根 && 认节点(agent)
    if (!节点 || 跑它的(节点.类型) !== 'dsh') return 请求
    const 选 = await 固定节点模型(ctx, 根, 节点.编号, 请求, signal)
    const { reasoningEffort, ...其余 } = 请求
    return { ...其余, ...选 }
  }, { prepend: true })
  // dreaming（11-27 段二，要求账记 28）：调一次模型，不挂在哪个节点的会话上。模型照这个项目选的，没选照 dsh 的默认；用到时现取 llm。
  设做梦的问(async (根, 系统, 文) => {
    const llm = ctx.get('llm')
    if (!llm) throw new Error('dsh 没有 llm 服务')
    const 选 = 项目模型(根) || ctx.get('agentDefaultModel')?.currentSelection?.()
    if (!选?.provider || !选?.model) throw new Error('不知道用哪个模型')
    const signal = AbortSignal.timeout(10 * 60_000)
    const call = await llm.prepareCall({ provider: 选.provider, model: 选.model, maxTokens: 12_000 }, signal)
    const 组 = new BlockAssembler()
    for await (const 片 of call.stream({ ...call.config, messages: [话(文)], system: 系统, signal })) 组.push(片)
    return 组.blocks().filter(块 => 块.type === 'text').map(块 => 块.text).join('')
  }, 喊)

  // ── 节点会话开起来时：忙时插话；记下编号 ↔ 会话 ──
  ctx.on('agent/created', async ({ agent, source }) => {
    try { 挂分工(agent) } catch (e) { 喊('分工工具没挂上', e) }
    try {
      分叉挂到图上(agent, source)
      const 节点 = 根Of(agent) && 认节点(agent)
      if (!节点) return
      忙时插话(agent)
      记住(根Of(agent), 节点.编号, agent.session.id)
    } catch (e) { 喊('节点开会话时出错', e) }
  })

  /** 工具的说明在 `提示词/工具.md`；那一段还没写，先用名字顶着、喊一声（不让整个宿主起不来）。 */
  const 说明Of = 名 => { try { return 工具说明(名) } catch (e) { 喊(`工具 ${名} 没有说明`, e); return 名 } }
  /** 只给 Blueprint 节点的一把工具：认出节点（影子、不是节点的会话用不了），`做(现场, 参数)` 回给模型的字。 */
  const 节点工具定义 = (name, parameters, 做) => ({
    name, description: 说明Of(name), output: 只回一段字, isConcurrencySafe: () => false, parameters,
    execute: async (args, exec) => {
      const agent = exec.agent
      if (影子们.has(agent?.session?.id)) throw new Error('影子只写字，不调工具')
      const 现场 = 现场Of(agent)
      if (!现场) throw new Error('这个会话不是 Blueprint 的节点')
      return { 文: await 做(现场, args || {}) }
    },
  })
  const 节点工具 = (...参) => ctx.tools.register(节点工具定义(...参))

  // ── 分工（段二，「把拍节点功能变成 skill，所有节点都能自己调用」）：系统只做节点做不了的——把方案摆给用户（11-25 起不再让节点开工）。
  //    用户确认以后真的建节点（后台调内核的 确认方案），提的那个节点收到新节点的编号（启停.js 听 确认分工）。
  // 说明、参数和实际提交都按当前项目读取可用 Agent，与外置 MCP 共用同一份规则。
  const 记录文件 = () => { try { return 测试记录文件((ctx.root?.get?.('sessionPersistence') ?? ctx.get?.('sessionPersistence'))?.root) } catch { return null } }
  const 可派 = 根 => 可派节点类型(根, 记录文件())
  const 分工Of = 根 => {
    const 定义 = 节点工具定义('propose_nodes', 分工参数(), async (现场, { nodes = [] }) =>
      摆方案(现场.根, 现场.节点.编号, nodes, await 提交可派节点类型(现场.根, 记录文件(), nodes)))
    Object.defineProperties(定义, {
      description: { enumerable: true, get: () => 分工说明(根, 可派(根), 说明Of) },
      parameters: { enumerable: true, get: () => 分工参数(可派(根)) },
    })
    return 定义
  }
  ctx.tools.register(分工Of(null))
  // 纸条（11-29 构 203；12-01 构 211）：递了就送（启停.js 送纸条），reply 选要不要回话。
  const 纸条定义 = 节点工具定义('pass_note', 纸条参数, (现场, 参) => 递纸条(现场.根, 现场.节点.编号, 参))
  Object.defineProperty(纸条定义, 'description', { enumerable: true, get: () => 纸条说明(说明Of) })
  ctx.tools.register(纸条定义)
  /** 会话开起来时：在项目里的（节点、它的分叉、影子都算，同一个项目同一份说明，前缀对得上缓存）在它自己的作用域挂一份认这个项目的。 */
  const 挂了分工 = new WeakSet()
  const 挂分工 = agent => {
    const 根 = 根Of(agent)
    if (!agent || 挂了分工.has(agent) || !根 || !开信息库(根)) return
    const 工具 = agent.ctx?.get?.('tools')
    if (typeof 工具?.register !== 'function') return
    工具.register(分工Of(根))
    挂了分工.add(agent)
  }

  // ── 收件箱（段二 2.6；11-24 用户：「所有的都应该直接在对话中显示……让节点变成带协作状态，系统收件箱自动识别……」）：
  //    11-24 晚撤了 to_user（调完 dsh 还要给模型一步，节点只好多说一句）：节点一轮自然跑完停下，收件箱自动挂一件「待回复」，
  //    见下面「每一轮停」。用户按停、出错、被重置的那一轮 dsh 不走 turn-stopping，不挂。同一节点已经有一件待回复不再挂。用户在它对话里开口就清掉（你开口）。
  //    11-25 用户：分「带回答」和「带确认」——「用问号做吧」：这一轮最后那段话里有问号（? 或 ？）＝在问用户，挂「答」；
  //    没有＝交出东西请他看，挂「定」。两样都是他看过就算完成（内核 看过；11-26 起「答」也是，用户选甲）。最后那段话读不到当「答」。
  //    同一节点已经挂着一件：类一样不动，不一样换成这一次的（内核 改收件类）。
  const 停下的类 = agent => {
    const 们 = agent?.session?.ownEvents?.() || []
    for (let i = 们.length - 1; i >= 0; i--) {
      if (们[i]?.type === 'turn/start') break
      if (们[i]?.type !== 'assistant/message') continue
      const 文 = (们[i].data?.message?.content || []).filter(块 => 块.type === 'text').map(块 => 块.text).join('').trim()
      if (文) return /[?？]/.test(文) ? '答' : '定'
    }
    return '答'
  }
  const 挂待回复 = (根, 编号, 类 = '答') => {
    const 库 = 开信息库(根)
    if (!节点Of(库, 编号)) return null
    const 有 = 待你的(库).find(件 => 件.节点 === 编号)
    if (有) { if (有.类 !== 类) 改收件类(库, 有.号, 类); return 有.号 }
    return 放收件(库, 编号, 类, '')
  }


  // ── 媒体工具（11-25 搬回 1.1.8 的 media_catalog／media_call：左窗「媒体 API」页配的服务，硅基流动文生图在里面） ──
  装媒体工具(ctx, { 说明Of, 根Of })

  // ── 带代码的插件：底座的做法跑 apply，工具都注册上 ──
  for (const 插 of 插件们(null).values()) {
    if (插.错们.length) { if (插.名) 喊(`插件 ${插.名} 用不了：${插.错们.join('；')}`); continue }
    if (!插.代码) continue
    let 模块
    try { 模块 = await 载代码(插) } catch (e) { 喊(`插件 ${插.名} 的代码载不进来`, e); continue }
    if (typeof 模块.apply === 'function') {
      try { await 模块.apply({ ...api, 插件: 插 }) } catch (e) { 喊(`插件 ${插.名} 的 apply 出错`, e) }
    }
    for (const 工 of 模块.tools || []) {
      ctx.tools.register({
        name: 工.name,
        description: typeof 工.description === 'function' ? 工.description() : String(工.description ?? ''),
        output: 工.output ?? 只回一段字, isConcurrencySafe: () => false,
        parameters: 工.parameters,
        execute: async (args, exec) => {
          const agent = exec.agent
          if (影子们.has(agent?.session?.id)) throw new Error('影子只写字，不调工具')
          const 根 = 根Of(agent)
          if (!根) throw new Error('这个会话没有工作目录，不是 Blueprint 项目')
          能用吗(插, 根, agent)
          const 回 = await 工.run({ ...api, 插件: 插, 根, agent }, args || {}, exec)
          return typeof 回 === 'string' ? { 文: 回 } : 回
        },
      })
    }
  }

  /** 这把工具这个节点能不能用：底座的做法要是这个项目选的那一种；节点插件要装在这个节点上。 */
  function 能用吗(插, 根, agent) {
    if (插.底座) {
      if (选的做法(根, 插.底座)?.名 !== 插.名) throw new Error(`这个项目的「${插.底座}」没选「${插.标题}」，这把工具用不了`)
      return
    }
    const 节点 = 认节点(agent)
    if (!节点) throw new Error('这个会话不是 Blueprint 的节点')
    if (!api.装了(根, 节点, [], 插.名)) throw new Error(`你没装「${插.标题}」，这把工具用不了`)
  }

  /** 认出这个 agent 是哪个节点；不是 Blueprint 节点（或是影子）→ null。 */
  function 现场Of(agent, 多 = {}) {
    if (!agent || 影子们.has(agent.session?.id)) return null
    const 根 = 根Of(agent)
    const 节点 = 根 && 认节点(agent)
    if (!节点) return null
    return { 根, 节点, 上面们: [], agent, 这一步: {}, ...多 }
  }

  const 运行时 = { api, 喊, 开影子: 场 => { 开影子(ctx, { ...场, 喊 }) } }
  const 选项Of = 现场 => ({ 底座们: 底座们Of(现场.根) })
  /** 选择机判的那一次：从节点会话分叉（和节点看同一份 context）；没有模型服务就不判。 */
  const 判Of = (现场, 进来的) => async 题 => {
    try { if (!ctx.get('llm')) return '' } catch { return '' }
    return 分叉问(ctx, { agent: 现场.agent, 根: 现场.根, 进来的, 问: 题, 喊 })
  }

  // ── 这一轮的两样信号（段四）：会话 → { 改了文件, 用户开口 }；每一轮第一步清零。 ──
  const 改文件的工具 = new Set(['write', 'edit'])
  const 这一轮 = new Map()
  const 信号Of = 会话 => { if (!这一轮.has(会话)) 这一轮.set(会话, { 改了文件: false, 用户开口: false }); return 这一轮.get(会话) }

  // ── 每一步 ──
  const 看到的压缩 = new Map()
  ctx.on('agent/pre-step', async (payload, next) => {
    const d = await next()
    if (d?.kind !== 'enter') return d
    const agent = payload.agent, 会话 = agent?.session?.id
    // 删了的节点：它这一步之前那一步做完了，不再走。
    if (删掉的会话.has(会话)) return { kind: 'reject' }
    let 现场
    try { 现场 = 现场Of(agent, { turn: payload.turn, step: payload.step, messages: d.messages, 进来的: payload.messages }) } catch (e) { 喊('认不出节点', e); return d }
    if (!现场) return d
    const { 根 } = 现场, 编号 = 现场.节点.编号
    if (payload.step === 1) 这一轮.set(会话, { 改了文件: false, 用户开口: false })
    const 们 = agent.session.ownEvents?.() || []
    const 时机们 = []
    const 开头 = payload.step === 1 && 们.findLast(e => e.type === 'turn/end' || e.type === 'session/end-seed')?.type !== 'turn/end'
    const 压 = 们.filter(e => e.type === 'compaction/end').length
    const 压过 = 压 > (看到的压缩.get(会话) ?? 压)
    看到的压缩.set(会话, 压)
    if (压过) 时机们.push('after-compaction')
    if (payload.step === 1) 时机们.push('turn-start')
    // 项目快照（11-29，要求账构 204）：每一轮开始前、自然做完时各存一版，不用等。
    if (payload.step === 1) 记快照(根, 编号, '开始前')
    const 新话 = 用户原话(d.messages)
    if (新话) {
      现场.新话 = 新话; 时机们.push('on-content')
      信号Of(会话).用户开口 = true
      try { 你开口(开信息库(根), 编号, 新话) } catch (e) { 喊(`${编号} 没记下用户开口`, e) }
      // 原话流水（11-27，要求账记 25）：你说的这句，连同它在你说之前对你说的最后一段话，原样记下。
      try {
        const 它说 = 们.filter(e => e.type === 'assistant/message').map(文字Of).filter(Boolean).at(-1) || ''
        记原话(根, 编号, { 你说: 新话, 它说, 节点名: 节点Of(开信息库(根), 编号)?.名字 || '' })
      } catch (e) { 喊(`${编号} 没记下原话`, e) }
      // 停着的节点被你直接说话叫起来：算点了开始，做完卡上是「交了」不是「停了」（11-26）。
      try { 说话算开始(开信息库(根), 编号) } catch (e) { 喊(`${编号} 没记下开始`, e) }
    }
    时机们.push('step')
    const 前 = [], 加 = []
    // 【开场】在最前面，后面跟「节点前」的块（when: start）；会话第一步和压缩以后各放一次。开场里有分工表，结构算看过了。
    if (开头 || 压过) {
      try {
        const 开场 = String((await 开场段(根, 编号, { 继承对话: 开头 })) ?? '').trim()
        if (开场) 前.push(话(开场))
        const 果 = await 跑钩子('start', 现场, 运行时, 选项Of(现场))
        前.push(...果.话们, ...果.追加.map(t => 话(t)))
        记看到结构(开信息库(根), 编号)
      } catch (e) { 喊(`${编号} 的开场没拼出来`, e) }
    } else {
      // 结构变了（开、改、挪、删节点）：每一步都查。一轮开头插在最前面；跑到一半的，插在这一步进来的话后面，下一步就读到
      // （11-23 用户：「每一次新建一个节点，代表了一种权责变更，所有平级节点与上级节点都会在下一次任务的时候或者任务进行中时候收到」）。
      try {
        const 变了 = String((await 结构变了话(根, 编号)) ?? '').trim()
        if (变了) { (payload.step === 1 ? 前 : 加).push(话(变了)); 记看到结构(开信息库(根), 编号) }
      } catch (e) { 喊(`${编号} 的分工表没插上`, e) }
    }
    try {
      for (const 时机 of 时机们) {
        const 果 = await 跑钩子(时机, 现场, 运行时, 选项Of(现场))
        if (果.拒绝) return { kind: 'reject' }
        加.push(...果.话们, ...果.追加.map(t => 话(t)))
        if (果.引导.length) agent.steer?.(话(果.引导.join('\n\n')))
      }
    } catch (e) { 喊(`${编号} 这一步的插件出错`, e) }
    // 选择页（每一轮第一步，selector.js）：一页就插这一页；两页以上从节点会话分叉问"下一步应该做什么？"，选中的接在这一步进来的话后面。
    if (payload.step === 1) {
      try {
        if (压过) 忘了上次(根, 编号)
        const 应 = await 挑应对(现场, { 选项: 选项Of(现场), 判: 判Of(现场, [...前, ...(d.messages || []), ...加]), 喊 })
        // 还在同一段：挑应对回 null，什么都不插（11-26 撤了【还在】提醒，构 192）。
        if (应) 加.push(话(应.文, 应对来路, { 应对: 应.名 }))
      } catch (e) { 喊(`${编号} 的选择机出错`, e) }
    }
    return 前.length || 加.length ? { ...d, messages: [...前, ...(d.messages || []), ...加] } : d
  })

  // ── 每一轮停：只跑 turn-end 的钩子（要它再跑一步的塞一句进去） ──
  //    没有要它再跑一步的，这一轮就自然跑完了：收件箱挂一件「待回复」（11-24 晚撤 to_user）。
  ctx.on('agent/turn-stopping', async ({ agent, turn, signal }) => {
    let 现场
    try {
      现场 = 现场Of(agent, { turn, ...信号Of(agent.session.id) })
      if (!现场) return
      const 果 = await 跑钩子('turn-end', 现场, 运行时, 选项Of(现场))
      if (果.引导.length) { agent.steer(话(果.引导.join('\n\n'))); return }
    } catch (e) { 喊('这一轮停的时候插件出错', e) }
    if (!现场 || signal?.aborted) return
    记快照(现场.根, 现场.节点.编号, '做完一轮', 这一轮最后说的(agent))
    try { 挂待回复(现场.根, 现场.节点.编号, 停下的类(agent)) } catch (e) { 喊(`${现场.节点.编号} 的待回复没挂上`, e) }
    // 要回话的纸条（12-01 构 211）：这一轮做完，最后说的话送回递纸条的节点（宿主听"回纸条"去送）。
    try { 回纸条们(开信息库(现场.根), 现场.节点.编号, 这一轮最后说的(agent)) } catch (e) { 喊(`${现场.节点.编号} 的纸条回话没记上`, e) }
    // 原话流水（11-28，要求账记 25）：自然做完的一轮，记它这一轮最后对你说的话，dreaming 读得到进展。
    try { 记一轮(现场.根, 现场.节点.编号, { 它说: 这一轮最后说的(agent), 节点名: 节点Of(开信息库(现场.根), 现场.节点.编号)?.名字 || '' }) } catch (e) { 喊(`${现场.节点.编号} 这一轮没记进流水`, e) }
  })

  // ── 调工具：按工具触发的钩子（代码插件可以不许）、补充的话 ──
  const 待补 = new Map()
  ctx.on('tools/pre-execute', async (exec, next) => {
    if (影子们.has(exec.agent?.session?.id)) return { kind: 'deny', reason: '影子只写字，不调工具。' }
    const d = await next()
    if (d?.kind !== 'allow') return d
    try {
      const 现场 = 现场Of(exec.agent, { exec, turn: exec.agent?.turn })
      if (!现场) return d
      const 果 = await 跑钩子('on-tool', 现场, 运行时, 选项Of(现场))
      if (果.不许) return { kind: 'deny', reason: 果.不许 }
      if (果.补充.length && exec.callId) 待补.set(exec.callId, 果.补充)
    } catch (e) { 喊('调工具前的插件出错', e) }
    return d
  })
  ctx.on('tools/post-execute', async (exec, result, next) => {
    const d = await next()
    // 写、改文件成功了：这一轮算改了文件（被插件拦下、工具报错的不算）。
    if (改文件的工具.has(exec.name) && d?.kind === 'accept' && !result?.isError && exec.agent?.session?.id && !影子们.has(exec.agent.session.id)) 信号Of(exec.agent.session.id).改了文件 = true
    try {
      const 补 = 待补.get(exec.callId) || []
      待补.delete(exec.callId)
      const 现场 = 现场Of(exec.agent, { exec, result, 之后: true, turn: exec.agent?.turn })
      if (现场) 补.push(...(await 跑钩子('on-tool', 现场, 运行时, 选项Of(现场))).补充)
      if (!补.length || d?.kind !== 'accept') return d
      return { ...d, additionalContexts: [...(d.additionalContexts || []), ...补.map(t => 话(t))] }
    } catch (e) { 喊('调完工具的插件出错', e); return d }
  })
}
