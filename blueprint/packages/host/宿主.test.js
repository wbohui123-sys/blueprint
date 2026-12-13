// 宿主（11-22 自由蓝图段一 B）：插件、框架、钩子照旧，范围按类型；节点什么时候跑只看用户（开始、暂停、直接对它说话），
// 会话第一步放【开场】、结构变了插【结构变了】。用假 dsh 走：假 dsh 照 dsh 的顺序跑一轮（pre-step → 模型 → 调工具 → 下一步 → turn-stopping），
// 模型由每个节点的剧本代替。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises'
import { realpathSync as 真路径之, readFileSync as 读之 } from 'node:fs'
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 插件们, 校验, 拆声明 } from './src/插件目录.js'
import { 读装配, 预设们 } from './src/装配.js'
import { 放块, 有效块, 线Of, 范围夹, 框架夹, 确保框架, 节点块们, 存到层, 从层拿走, 拿走块, 层块们, 大师框架夹, 块夹 } from './src/框架.js'
import { 新条, 改条 } from './src/条.js'
import { 跑钩子, 要跑的 } from './src/钩子.js'
import { 底座做法们 } from './src/底座.js'
import { 底座们 } from './src/插件目录.js'
import { 技能夹们, 自带技能夹, 专家们 } from './src/专家.js'
import { apply as 宿主apply, 宿主api } from './src/节点插件.js'
import { 大师们, 存大师, 删大师 } from './src/大师.js'
import { 开始, 暂停, 开对话, 继承开对话, 送纸条 } from './src/启停.js'
import { 换模型, 项目模型 } from './src/模型.js'
import { 开信息库, 关信息库, 节点Of, 会话的节点, 开节点, 挪节点, 删节点, 事件们, 方案Of, 待定方案们, 确认方案, 撤方案, 待你的, 收件Of, 回收件, 记项目信息, 版本们, 重置, 切版本, 待总管的, 节点们 as 全部节点, 待定纸条们, 纸条Of } from '../defaults/src/内核/index.js'
import { 分支上下文, 存分支上下文 } from '../defaults/src/内核/分支上下文.js'
import { 全部原话 } from '../defaults/src/记忆/流水.js'
import { 都排完 } from '../defaults/src/会话器.js'
import { 写子代理开关, 写选择偏好 } from '../defaults/src/外部agent/开关.js'
import { 开工话, 继续话 } from '../defaults/src/看得到.js'

async function 新项目(t) {
  const 根 = await mkdtemp(join(tmpdir(), 'bp-host-'))
  t.after(() => { 关信息库(根); return rm(根, { recursive: true, force: true }) })
  return 根
}

const 文Of = m => (m?.content || []).filter(b => b.type === 'text').map(b => b.text).join('')
const 用户说 = 文 => ({ content: [{ type: 'text', text: 文 }], source: { kind: 'user' } })
const 歇 = () => new Promise(好 => setImmediate(好))

/**
 * 假的 dsh：工具、钩子、会话注册表、问人。会话照 dsh 的顺序跑：followup 进收件、没在跑就开一轮；一轮里每一步先过 pre-step（拒了就结束这一轮），
 * 再问这个节点的剧本 `模型们[编号]({ 轮, 步, 文 })`：回 `{ 调: [[工具名, 参数], …] }` 就调工具、接着下一步；回 `{ 说 }`（或什么都不回）就停，
 * 过 turn-stopping，有 steer 进来的再跑一步。每个会话记下每一轮每一步看到的字（`轮们`）、这一轮被拒在第几步。
 */
async function 假dsh(t, 根, { 模型们 = {}, 服务们 = {} } = {}) {
  const 工具 = new Map(), 钩子 = {}, 会话们 = new Map(), 收尾们 = []
  t.after(() => { for (const 收 of 收尾们) 收?.() })
  const 库 = () => 开信息库(根)
  const 编号Of = agent => 会话的节点(库(), agent.session.id)?.编号 ?? null
  const 链 = (名, 末) => (钩子[名] || []).reduceRight((下, fn) => (...a) => fn(...a, () => 下(...a)), 末)
  const 都调 = async (名, ...a) => { for (const fn of 钩子[名] || []) await fn(...a) }

  async function 跑一轮(agent) {
    const 轮 = ++agent.轮数
    agent.事件们.push({ type: 'turn/start', turn: 轮 })
    const 这轮 = { 轮, 步们: [], 拒在: null }
    agent.轮们.push(这轮)
    let 进来 = agent.收件.splice(0), 步 = 0
    for (;;) {
      步++
      if (agent.砍了) { agent.砍了 = false; 这轮.砍在 = 步; break }
      const d = await 链('agent/pre-step', async () => ({ kind: 'enter', messages: 进来 }))({ agent, messages: 进来, step: 步, turn: 轮 })
      if (d.kind === 'reject') { 这轮.拒在 = 步; break }
      const 文 = d.messages.map(文Of).join('\n\n')
      这轮.步们.push(文)
      const 回 = (await 模型们[编号Of(agent)]?.({ 轮, 步, 文, agent })) || {}
      if (回.调?.length) {
        for (const [名, 参] of 回.调) 这轮.回执 = [...(这轮.回执 || []), await 调(名, 参, agent)]
        进来 = agent.插进.splice(0)
        // 照 dsh：工具调了 concludeTurn，记下结果这一轮就收尾（照常过 turn-stopping），不再给模型一步。
        if (!这轮.回执.some(执 => 执.停)) continue
        这轮.收在 = 步
        await 都调('agent/turn-stopping', { agent, turn: 轮 })
        if (agent.插进.length) { 进来 = agent.插进.splice(0); continue }
        break
      }
      agent.事件们.push({ type: 'assistant/message', data: { turn: 轮, message: { content: [{ type: 'text', text: 回.说 ?? '好的' }] } } })
      await 都调('agent/turn-stopping', { agent, turn: 轮 })
      if (agent.插进.length) { 进来 = agent.插进.splice(0); continue }
      break
    }
    agent.事件们.push({ type: 'turn/end', turn: 轮 })
  }
  function 开跑(agent) {
    agent.status = 'running'
    let 放
    agent.闲 = new Promise(好 => { 放 = 好 })
    setImmediate(async () => {
      try { do { await 跑一轮(agent) } while (agent.收件.length) } catch (e) { agent.出错 = e; console.log('假 dsh 跑一轮出错', e) } finally { agent.status = 'idle'; 放() }
    })
  }
  const 新agent = (id, meta = {}, options = {}, seed = []) => {
    const 事件们 = []
    const agent = {
      id, options, status: 'idle', 事件们, 种子: seed, 收件: [], 插进: [], 轮们: [], 轮数: 0, 闲: Promise.resolve(), 收掉: [], 局部工具: new Map(),
      session: { id, header: { ...meta, cwd: meta.cwd ?? 根 }, ownEvents: () => 事件们, snapshotEvents: () => [...seed, ...事件们], append: (type, data) => { 事件们.push({ type, data }) } },
      ctx: { get: 名 => 名 === 'tools' ? { restrict: r => { agent.收掉 = r.deny }, register: 工 => { agent.局部工具.set(工.name, 工); return () => agent.局部工具.delete(工.name) } } : undefined },
      followup(m) { this.收件.push(m); if (this.status === 'idle') 开跑(this) },
      steer(m) { this.插进.push(m) }, inject() {}, cancel() { this.砍了 = true; this.被砍 = true },
      whenIdle() { return this.闲 },
    }
    会话们.set(id, agent)
    return agent
  }
  const 预设们 = { composeFrom() {}, async mount() {} }
  const agents = {
    get: id => 会话们.get(id),
    async create({ sessionId, meta, agentOptions, seed, setup }) {
      const a = 新agent(sessionId, meta, agentOptions, seed || [])
      await setup?.({ get: 名 => 名 === 'agentPresets' ? 预设们 : undefined }, a)
      await 都调('agent/created', { agent: a, source: 'startup' })
      return { agent: a }
    },
    async resume({ resumeSessionId, setup }) {
      const a = 新agent(resumeSessionId, { cwd: 根 })
      await setup?.({ get: 名 => 名 === 'agentPresets' ? 预设们 : undefined }, a)
      await 都调('agent/created', { agent: a, source: 'resume' })
      return { agent: a }
    },
  }
  const ctxTools = { register: t => 工具.set(t.name, t), get: 名 => 工具.get(名), execute: async () => ({ content: [] }) }
  const 服务 = {
    tools: ctxTools,
    sessionTitle: { rename() {} },
    ...服务们,
  }
  const ctx = {
    tools: ctxTools,
    on: (名, fn) => { (钩子[名] ||= []).push(fn) }, get: 名 => 服务[名], root: { agents },
    effect: fn => { 收尾们.push(fn()) },
  }
  await 宿主apply(ctx)
  let 号 = 0
  async function 调(名, args, agent) {
    const exec = { name: 名, arguments: args, agent, callId: `c${++号}`, turn: agent.轮数 }
    const 前 = await 链('tools/pre-execute', async () => ({ kind: 'allow' }))(exec)
    if (前.kind !== 'allow') return { 不许: 前.reason }
    let 回
    let 停 = false
    try { 回 = await (agent.局部工具?.get(名) ?? 工具.get(名)).execute(args, { agent, concludeTurn: () => { 停 = true } }) } catch (e) { return { 错: e.message } }
    const 后 = await 链('tools/post-execute', async () => ({ kind: 'accept' }))(exec, 回)
    return { 文: 回.文, 补: (后.additionalContexts || []).map(文Of).join('\n'), ...(停 ? { 停: true } : {}) }
  }
  /** 等到都停下：所有会话都闲着、收件是空的。 */
  async function 静下来() {
    for (let i = 0; i < 400; i++) {
      await 都排完(); await 歇()
      const 们 = [...会话们.values()]
      if (们.every(a => a.status === 'idle' && !a.收件.length)) {
        await Promise.all(们.map(a => a.闲)); await 歇(); await 都排完()
        if ([...会话们.values()].every(a => a.status === 'idle' && !a.收件.length)) return
      }
    }
    throw new Error('静不下来')
  }
  const 会话Of = 编号 => 会话们.get(节点Of(库(), 编号)?.会话)
  return { ctx, 工具, 会话们, 新agent, 调, 会话Of, 静下来, 都调 }
}

// N0 当它已经发过：这份测试照旧从 N1 数（11-26 起第一个节点是 N0，内核.test.js 另有一条测它）
const 新库 = 根 => { const 库 = 开信息库(根, { 新建: true }); 记项目信息(库, '编号到', 0); return 库 }
/** 给某一层放三页段（测试自己的，默认模板里没有段）：Vision、Ground、Dialogue。 */
async function 放三页(根, 范夹) {
  确保框架(根)
  for (const [序, 名, 题] of [['10', 'vision', 'Vision'], ['20', 'ground', 'Ground'], ['30', 'dialogue', 'Dialogue']]) {
    const 夹 = join(框架夹(根), 范夹, '轮前', `${序}-${名}`)
    await mkdir(夹, { recursive: true })
    await writeFile(join(夹, 'PLUGIN.md'), `---\nname: ${名}\ntitle: ${题}\nsummary: 测试的一段\nversion: 1\nprotocol: 1\nhooks:\n  - when: tactic\n    text: 页.md\n    cue: ${题} 的时候\n---\n`)
    await writeFile(join(夹, '页.md'), `# ${题}\n\n这一段做 ${题}。`)
  }
}

// ── 插件、装配、钩子 ─────────────────────────────────────────────────────

test('插件目录：自带的插件都读得出来、校验都过；岗位、派活、改组织、solo、意义、vision、关卡那些插件搬走了；底座没有交接验证、人的通道；默认预设在', () => {
  const 们 = 插件们(null)
  for (const 插 of 们.values()) assert.deepEqual(插.错们, [], `${插.名} 的声明`)
  for (const 名 of ['system-guide', 'experts', 'talk-reminder', 'tactic-list']) assert.ok(们.has(名), 名)
  for (const 名 of ['role-chief', 'role-owner', 'role-worker', 'dispatch-list', 'divide-owner', 'divide-chief', 'restructure-chief', 'restructure-owner', 'cocreate-solo', 'solo-note', 'structure-now', 'plan-nod', 'role-plan', 'meaning', 'vision', 'ground', 'dialogue', 'ask-before-command', 'check-before-return', 'look-before-return', 'no-handover-check']) assert.ok(!们.has(名), `${名} 撤了`)
  for (const 插 of 们.values()) for (const 型 of 插.适用 || []) assert.ok(['普通', '专家', 'codex', 'claude-code'].includes(型), `${插.名} 的 kinds 写的是类型：${型}`)
  assert.deepEqual([...底座们], ['memory', 'workspace', 'merge', 'skills'], '交接验证、人的通道跟着关卡撤了')
  assert.ok(!('messaging' in 底座做法们(null, 们)), '节点间通信不是底座')
  assert.ok(预设们().has('default'))
})

test('校验：缺字段、时机不认、写了关卡、on-tool 没写工具名，都说出来；finish 时机、handover／human／messaging 底座不认', () => {
  assert.deepEqual(校验({ name: 'a', title: 'A', summary: 's', version: 1, protocol: 1, hooks: [{ when: 'start', text: 'x.md' }] }), [])
  const 错 = 校验({ name: 'A b', title: '', version: 1, protocol: 2, hooks: [{ when: 'later' }, { when: 'turn-end', weight: 'gate', gate: { by: 'user' }, text: 'x' }, { when: 'on-tool', text: 'x' }] })
  for (const 词 of ['name', 'title', 'summary', 'protocol', 'when', '关卡撤了', 'match.tools']) assert.ok(错.some(e => e.includes(词)), `报了 ${词}：${错.join('｜')}`)
  assert.ok(校验({ name: 'a', title: 'A', summary: 's', version: 1, protocol: 1, hooks: [{ when: 'finish', text: 'x' }] }).some(e => e.includes('when')), 'finish 时机撤了')
  for (const 底 of ['messaging', 'handover', 'human']) assert.ok(校验({ name: 'a', title: 'A', summary: 's', version: 1, protocol: 1, socket: 底 }).some(e => e.includes('socket')), 底)
  assert.throws(() => 拆声明('没有声明'), /---/)
})

test('装配和框架按类型：默认只有所有节点那几块（系统说明、专家、说话提醒、页单）；类型有自己的一夹（专家、codex、claude-code），普通和 plan 没有', async t => {
  const 根 = await 新项目(t)
  const 装配 = 读装配(根)
  assert.equal(装配.preset, 'default')
  const 名们 = 节 => 有效块(根, 节).map(项 => 项.插.名).sort()
  for (const 型 of ['普通', '专家', 'codex', 'claude-code']) assert.deepEqual(名们({ 编号: 'N1', 类型: 型 }), ['experts', 'system-guide', 'tactic-list', 'talk-reminder'], 型)
  // 11-24 逐层查找：所有节点那级是 自带、所有项目、本项目三层；类型那级同理。
  assert.deepEqual(线Of({ 编号: 'N1', 类型: '普通' }), ['builtin', 'everywhere', 'project', 'node:N1'])
  assert.deepEqual(线Of({ 编号: 'N2', 类型: '专家' }), ['builtin', 'everywhere', 'project', 'builtin-kind:专家', 'everywhere-kind:专家', 'kind:专家', 'node:N2'])
  assert.deepEqual(线Of({ 编号: 'N4', 类型: 'claude-code' }), ['builtin', 'everywhere', 'project', 'builtin-kind:claude-code', 'everywhere-kind:claude-code', 'kind:claude-code', 'node:N4'])
  assert.equal(范围夹('kind:专家'), '专家')
  assert.equal(范围夹('kind:codex'), 'codex')
  assert.throws(() => 范围夹('kind:普通'), /没有自己的一夹/)
  assert.throws(() => 范围夹('kind:plan'), /没有自己的一夹/, 'plan 不是类型')
})

test('大师卡：系统自带的（plan）和用户的一起列，标自带；用户同名的优先；改自带的另存在用户那一层；自带的删不了', async t => {
  const 夹 = await mkdtemp(join(tmpdir(), 'bp-masters-'))
  const 原 = process.env.BLUEPRINT_MASTERS_DIR
  process.env.BLUEPRINT_MASTERS_DIR = 夹
  t.after(() => { if (原 === undefined) delete process.env.BLUEPRINT_MASTERS_DIR; else process.env.BLUEPRINT_MASTERS_DIR = 原; return rm(夹, { recursive: true, force: true }) })
  assert.equal(大师们().get('plan')?.自带, true, 'plan 是系统自带的')
  存大师({ 名: 'PPT 大师', 一句: '做演示' })
  for (const 名 of ['plan', 'PPT 大师']) assert.ok(大师们().has(名), 名)
  assert.equal(大师们().has('总管'), false, '总管那张卡撤了（11-23 晚撤了 superagent）')
  assert.throws(() => 存大师({ 名: 'plan' }), /系统自带/, '新建不能和自带的同名')
  assert.throws(() => 删大师('plan'), /删不了/)
  const 改 = 存大师({ 原名: 'plan', 名: 'plan', 一句: '我改过的', 岗位页: '我的 plan' })
  assert.ok(改.夹.startsWith(夹), '改自带的存在用户那一层')
  assert.equal(大师们().get('plan').自带, undefined, '用户的优先')
  assert.equal(大师们().get('plan').一句, '我改过的')
  删大师('plan')
  assert.equal(大师们().get('plan')?.自带, true, '删了用户那张，回到自带的')
  // 11-25：随 Blueprint 带的其余几位删了＝在这台电脑上藏起来；再存一张同名的又出来。plan、spark 删不了。
  assert.equal(大师们().get('Blender 建模（案例）')?.自带, true)
  删大师('Blender 建模（案例）')
  assert.equal(大师们().has('Blender 建模（案例）'), false, '自带的删了就不列')
  assert.throws(() => 删大师('spark'), /删不了/)
  存大师({ 名: 'Blender 建模（案例）', 一句: '我自己的' })
  assert.equal(大师们().get('Blender 建模（案例）').一句, '我自己的', '再存同名的又出来，用户的')
  删大师('Blender 建模（案例）')
  assert.equal(大师们().has('Blender 建模（案例）'), false, '删用户那张，自带的也还藏着')
})

test('大师卡的模型（12-04）：存进 MASTER.md；再存不带模型就留着，给 null 清掉', async t => {
  const 夹 = await mkdtemp(join(tmpdir(), 'bp-masters-'))
  const 原 = process.env.BLUEPRINT_MASTERS_DIR
  process.env.BLUEPRINT_MASTERS_DIR = 夹
  t.after(() => { if (原 === undefined) delete process.env.BLUEPRINT_MASTERS_DIR; else process.env.BLUEPRINT_MASTERS_DIR = 原; return rm(夹, { recursive: true, force: true }) })
  const 存 = 存大师({ 名: 'PPT 大师', 一句: '做演示', 模型: { provider: 'zai', model: 'glm-5.3', reasoningEffort: 'medium' } })
  assert.deepEqual(存.模型, { provider: 'zai', model: 'glm-5.3', reasoningEffort: 'medium' })
  assert.match(readFileSync(join(存.夹, 'MASTER.md'), 'utf8'), /model:/)
  存大师({ 原名: 'PPT 大师', 名: 'PPT 大师', 一句: '改了一句' })
  assert.deepEqual(大师们().get('PPT 大师').模型, { provider: 'zai', model: 'glm-5.3', reasoningEffort: 'medium' }, '不带模型＝留着')
  存大师({ 原名: 'PPT 大师', 名: 'PPT 大师', 模型: { provider: 'zai' } })
  assert.equal(大师们().get('PPT 大师').模型, null, '写不全＝跟项目')
  assert.equal(大师们().get('plan').模型, null, '自带的没设')
})

test('钩子：声明式的插进正文、按工具补一句；装在哪就只在哪；kinds 按类型挑', async t => {
  const 根 = await 新项目(t)
  const 夹 = join(根, '.blueprint', 'plugins', 'say-hello')
  await mkdir(夹, { recursive: true })
  await writeFile(join(夹, 'PLUGIN.md'), '---\nname: say-hello\ntitle: 打招呼\nsummary: 每轮开头说一句\nversion: 1\nprotocol: 1\nhooks:\n  - when: turn-start\n    text: 话.md\n  - when: on-tool\n    match: { tools: [bash] }\n    text: 话.md\n---\n说明\n')
  await writeFile(join(夹, '话.md'), '你好，先想清楚再动手。')
  放块(根, 'node:N1', 'say-hello')
  const 现场 = { 根, 节点: { 编号: 'N1', 类型: '普通' }, 上面们: [], agent: { session: { id: 's' } }, turn: 1 }
  const 运行时 = {}
  assert.deepEqual((await 跑钩子('turn-start', 现场, 运行时)).追加, ['你好，先想清楚再动手。'])
  const 工具前 = await 跑钩子('on-tool', { ...现场, exec: { name: 'bash' } }, 运行时)
  assert.deepEqual([工具前.补充, 工具前.不许], [['你好，先想清楚再动手。'], null])
  assert.deepEqual((await 跑钩子('on-tool', { ...现场, exec: { name: 'read_file' } }, 运行时)).补充, [], '别的工具不管')
  assert.equal(要跑的('turn-start', { ...现场, 节点: { 编号: 'N2', 类型: '普通' } }).filter(x => x.插件.名 === 'say-hello').length, 0, '只装在 N1')
  // kinds 写了类型的，别的类型就算放在它身上也不跑。
  const 夹2 = join(根, '.blueprint', 'plugins', 'expert-only')
  await mkdir(夹2, { recursive: true })
  await writeFile(join(夹2, 'PLUGIN.md'), '---\nname: expert-only\ntitle: 只给专家\nsummary: x\nversion: 1\nprotocol: 1\nkinds: [专家]\nhooks:\n  - when: step\n    text: 话.md\n---\n')
  await writeFile(join(夹2, '话.md'), '只给专家')
  放块(根, 'project', 'expert-only')
  assert.deepEqual((await 跑钩子('step', { ...现场, 节点: { 编号: 'N5', 类型: '专家' } }, 运行时)).追加.filter(s => s === '只给专家'), ['只给专家'])
  assert.deepEqual((await 跑钩子('step', 现场, 运行时)).追加.filter(s => s === '只给专家'), [])
})

// ── 开始、暂停、开场、结构变了 ──────────────────────────────────────────────────

test('工具：注册 propose_nodes（和代码插件的）；内核的八把、写意义的 meaning、to_user（11-24 晚）、start_nodes 和 assign_work（11-25）撤了；不收谁的工具', async t => {
  const 根 = await 新项目(t)
  const d = await 假dsh(t, 根)
  for (const 名 of ['propose_nodes', 'pass_note']) assert.ok(d.工具.has(名), 名)
  for (const 名 of ['hand_back', 'start_nodes', 'assign_work', 'to_user', 'meaning', 'assign', 'deliver', 'retract', 'tell', 'open_node', 'set_charter', 'close_node', 'delete_node']) assert.ok(!d.工具.has(名), `${名} 撤了`)
  const 库 = 新库(根)
  const 号 = 开节点(库, { 类型: '普通', 名字: '画图' })
  await 开对话(根, 号)
  assert.deepEqual(d.会话Of(号).收掉, [], '不按类型收工具')
})

test('建好的节点不开工；点开始：开干净的会话，第一步最前面是【开场】、后面跟节点前的块，送【开工】；跑过、停着再点开始送【继续】，不再放开场；在跑时点开始不动', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  const 跑的 = []
  const d = await 假dsh(t, 根, { 模型们: { N1: ({ 文 }) => { 跑的.push(文); return { 说: '做好了' } } } })
  const 号 = 开节点(库, { 类型: '普通', 名字: '画图', 描述: '画地图' })
  assert.equal(号, 'N1')
  await d.静下来()
  assert.equal(节点Of(库, 号).会话, null, '建好不开会话、不跑')
  await 开始(根, 号)
  await d.静下来()
  const a = d.会话Of(号)
  assert.ok(a, '开了会话')
  assert.deepEqual(a.种子, [], '干净的，不分叉')
  const 第一步 = a.轮们[0].步们[0]
  assert.ok(第一步.includes('N1「画图」'), '开场里有它是谁')
  assert.ok(第一步.indexOf('N1「画图」') < 第一步.indexOf(开工话().trim()), '开场在最前面，开工在后面')
  assert.ok(第一步.trim().endsWith(开工话().trim()), '送的是【开工】')
  assert.ok(事件们(库, { 种类: '开始' }).some(e => e.节点 === 号), '记了开始')
  await 开始(根, 号)
  await d.静下来()
  const 第二轮 = a.轮们[1].步们[0]
  assert.ok(第二轮.includes(继续话().trim()), '跑过再开始送【继续】')
  assert.ok(!第二轮.includes('N1「画图」'), '不再放开场')
  assert.equal(跑的.length, 2)
})

test('继承上下文（11-23）：新节点的会话从上一层做完的那段分叉、不跑；开始时第一步放它自己的【开场】、送【开工】；上一层没做完过一轮就不开', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  const d = await 假dsh(t, 根, { 模型们: { N1: () => ({ 说: '地图定了' }), N2: () => ({ 说: '好' }) } })
  const 母 = 开节点(库, { 类型: '普通', 名字: '地图' })
  const 早 = 开节点(库, { 类型: '普通', 名字: '太早', 上一层: 母 })
  assert.equal(await 继承开对话(根, 早, 母), null, '上一层还没会话：不开')
  assert.equal(节点Of(库, 早).会话, null)
  await 开始(根, 母)
  await d.静下来()
  const 子 = 开节点(库, { 类型: '普通', 名字: '关卡', 上一层: 母 })
  const 会话 = await 继承开对话(根, 子, 母)
  await d.静下来()
  assert.ok(会话 && 节点Of(库, 子).会话 === 会话, '开了会话、记在节点上')
  const a = d.会话Of(子)
  assert.deepEqual(a.种子, d.会话Of(母).session.snapshotEvents(), '种子是上一层做完的那段')
  assert.equal(a.轮们.length, 0, '不跑')
  await 开始(根, 子)
  await d.静下来()
  const 第一步 = a.轮们[0].步们[0]
  assert.ok(第一步.includes(`${子}「关卡」`), '第一步放它自己的开场')
  assert.ok(第一步.trim().endsWith(开工话().trim()), '送的是开工')
  assert.equal(await 继承开对话(根, 子, 母), 会话, '有会话了再调：回原来那个')
})

test('轮尾原生分叉在原节点下面建独立节点，保留所选轮次和原生会话', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  const d = await 假dsh(t, 根, { 模型们: { N1: ({ 轮 }) => ({ 说: `第 ${轮} 轮` }) } })
  const 母 = 开节点(库, { 类型: '普通', 名字: '地图' })
  const 跨Agent前缀 = { 母: 'N0', 截至: null, 话们: [{ 谁: '用户', 文: '来自另一 Agent 的地图对话' }] }
  存分支上下文(库, 母, 跨Agent前缀)
  await 开始(根, 母)
  await d.静下来()
  const 母agent = d.会话Of(母)
  assert.match(母agent.轮们[0].步们[0], /来自另一 Agent 的地图对话/)
  const 第一轮 = 母agent.session.snapshotEvents()
  await 开始(根, 母)
  await d.静下来()
  assert.ok(母agent.session.snapshotEvents().length > 第一轮.length)

  const 原生分叉 = (sessionId, parentSession, meta = {}) => d.ctx.root.agents.create({
    sessionId, seed: 第一轮, meta: { cwd: 根, parentSession, isSeeded: true, agentPreset: 'blueprint', ...meta },
  })
  const { agent: 分支 } = await 原生分叉('session-turn-branch', 母agent.session.id)
  const 子 = 会话的节点(库, 分支.session.id)
  assert.equal(子?.上一层, 母)
  assert.equal(子.类型, '普通')
  assert.equal(子.名字, `${母}.1`)
  assert.deepEqual(分支上下文(库, 子.编号), 跨Agent前缀)
  assert.equal(分支上下文(库, 子.编号, { 用于开场: true }), null)
  assert.equal(事件们(库, { 种类: '开节点', 节点: 子.编号 })[0].带.分支, true)
  assert.deepEqual(分支.session.snapshotEvents(), 第一轮, '沿用原生分叉的历史截面')
  assert.equal(分支.轮们.length, 0, '创建分支时保持待机')
  assert.equal(节点Of(库, 母).会话, 母agent.session.id)

  const { agent: 再分支 } = await 原生分叉('session-nested-branch', 分支.session.id)
  assert.equal(会话的节点(库, 再分支.session.id)?.上一层, 子.编号, '只继承过上下文的分支也能继续分叉')
  重置(库, 母)
  const { agent: 旧版分支 } = await 原生分叉('session-old-version-branch', 母agent.session.id)
  const 旧版后代 = 会话的节点(库, 旧版分支.session.id)
  assert.equal(旧版后代?.上一层, 母, '旧版会话仍指向原节点')
  assert.equal(旧版后代.名字, `${母}.2`)
  assert.deepEqual(分支上下文(库, 旧版后代.编号), 跨Agent前缀)

  const 原数量 = 全部节点(库).length
  await d.都调('agent/created', { agent: 分支, source: 'startup' })
  const 旧分叉 = d.新agent('session-resumed-branch', { cwd: 根, parentSession: 母agent.session.id, isSeeded: true }, {}, 第一轮)
  await d.都调('agent/created', { agent: 旧分叉, source: 'resume' })
  await 原生分叉('shadow-internal-branch', 母agent.session.id)
  await 原生分叉('session-subagent-branch', 母agent.session.id, { origin: 'subagent' })
  await 原生分叉('session-delegated-branch', 母agent.session.id, { delegationDepth: 1 })
  assert.equal(全部节点(库).length, 原数量, '重复通知、恢复和内部会话不会新建节点')

  const 面板子 = 开节点(库, { 类型: '普通', 名字: '面板分支', 上一层: 子.编号 })
  assert.ok(await 继承开对话(根, 面板子, 子.编号))
  assert.equal(全部节点(库).length, 原数量 + 1, '面板已建的子节点只绑定它自己的会话')
})

test('用户直接对没开工的节点说话：第一步照样先放【开场】；之后开、挪节点（结构变了），它下一轮最前面插【结构变了】，没变不插', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  const d = await 假dsh(t, 根, { 模型们: { N1: () => ({ 说: '好' }) } })
  const 号 = 开节点(库, { 类型: '专家', 专家: 'plan', 名字: '总策划' })
  await 开对话(根, 号)
  const a = d.会话Of(号)
  a.followup(用户说('我们做个塔防'))
  await d.静下来()
  const 第一步 = a.轮们[0].步们[0]
  assert.ok(第一步.indexOf('N1「总策划」') >= 0 && 第一步.indexOf('N1「总策划」') < 第一步.indexOf('我们做个塔防'), '开场在用户的话前面')
  开节点(库, { 类型: '普通', 名字: '美术', 上一层: 号 })
  a.followup(用户说('接着说'))
  await d.静下来()
  const 第二轮 = a.轮们[1].步们[0]
  assert.ok(第二轮.indexOf('N2「美术」') >= 0 || 第二轮.includes('美术'), '插了新的分工表')
  assert.ok(第二轮.indexOf('美术') < 第二轮.indexOf('接着说'), '插在这一轮最前面')
  a.followup(用户说('再说一句'))
  await d.静下来()
  assert.ok(!a.轮们[2].步们[0].includes('美术'), '没变不插')
  挪节点(库, 'N2', { 上一层: null })
  a.followup(用户说('又一句'))
  await d.静下来()
  assert.ok(a.轮们[3].步们[0].includes('美术'), '挪了也算结构变了')
})

test('跑到一半图上开了新节点：下一步就读到【结构变了】（插在这一步进来的话后面），同一轮不再重复插', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  const d = await 假dsh(t, 根, { 模型们: { N1: ({ 步 }) => {
    if (步 === 1) { 开节点(库, { 类型: '普通', 名字: '关卡', 上一层: 'N1' }); return { 调: [['没有这把', {}]] } }
    if (步 === 2) return { 调: [['没有这把', {}]] }
    return { 说: '好' }
  } } })
  const 号 = 开节点(库, { 类型: '普通', 名字: '地图' })
  await 开始(根, 号)
  await d.静下来()
  const 步们 = d.会话Of(号).轮们[0].步们
  assert.ok(!步们[0].includes('「关卡」'), '第一步还没有')
  assert.ok(步们[1].includes('关卡'), '第二步读到新的分工表')
  assert.ok(!步们[2].includes('关卡'), '看过了，第三步不再插')
})

test('暂停：停掉这一轮（这一步之后不再走），记一条暂停；没在跑不动', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  let 放行
  const 卡住 = new Promise(好 => { 放行 = 好 })
  let 进了 = false
  const d = await 假dsh(t, 根, { 模型们: { N1: async ({ 步 }) => { if (步 === 1) { 进了 = true; await 卡住; return { 调: [['没有这把', {}]] } } return { 说: '不该到这' } } } })
  const 号 = 开节点(库, { 类型: '普通', 名字: '画图' })
  await 开始(根, 号)
  for (let i = 0; i < 100 && !进了; i++) await 歇()
  assert.ok(进了, '第一步在跑')
  await 暂停(根, 号)
  放行()
  await d.静下来()
  const a = d.会话Of(号)
  assert.ok(a.被砍, '调了停')
  assert.equal(a.轮们[0].步们.length, 1, '第二步没走')
  assert.ok(事件们(库, { 种类: '暂停' }).some(e => e.节点 === 号))
  const 暂停几条 = 事件们(库, { 种类: '暂停' }).length
  await 暂停(根, 号)
  assert.equal(事件们(库, { 种类: '暂停' }).length, 暂停几条, '没在跑不记')
})

test('删节点（连后面一起删）：正在跑的这一步做完，下一步不让走', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  let 放行
  const 卡住 = new Promise(好 => { 放行 = 好 })
  let 进了 = false
  const d = await 假dsh(t, 根, { 模型们: { N2: async ({ 步 }) => { if (步 === 1) { 进了 = true; await 卡住; return { 调: [['没有这把', {}]] } } return { 说: '不该到这' } } } })
  const 一 = 开节点(库, { 类型: '普通', 名字: '游戏' })
  const 二 = 开节点(库, { 类型: '普通', 名字: '美术', 上一层: 一 })
  await 开始(根, 二)
  for (let i = 0; i < 100 && !进了; i++) await 歇()
  assert.ok(进了, '第一步在跑')
  const a = d.会话Of(二)
  删节点(库, 一)
  放行()
  await d.静下来()
  assert.equal(a.轮们[0].拒在, 2, '下一步被拒')
  assert.equal(节点Of(库, 二), null, '后面的跟着删了')
})

test('分段的节点（11-25 撤了 hand_back）：一段做完自然停下；收件箱挂待回复；用户回了下一轮开头选择机再挑', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  const d = await 假dsh(t, 根, { 模型们: { N1: () => ({ 说: '这一段定了：……你看行不行？' }) } })
  const 策 = 开节点(库, { 类型: '普通', 名字: '总策划' })
  await 放三页(根, 策)
  await 开始(根, 策)
  await d.静下来()
  const a = d.会话Of(策)
  assert.equal(a.轮们[0].步们.length, 1, '没有第二步')
  assert.deepEqual(待你的(库).map(件 => 件.节点), [策], '停下等用户，收件箱挂一件')
})

test('专家这一层（11-23）：master:<名> 排在类型和节点之间、存在专家自己的文件夹里、所有项目共用；没有项目也能写；按层存、按层拿走照常', async t => {
  const 根 = await 新项目(t), 根2 = await 新项目(t)
  const 夹 = await mkdtemp(join(tmpdir(), 'bp-masters-'))
  const 原 = process.env.BLUEPRINT_MASTERS_DIR
  process.env.BLUEPRINT_MASTERS_DIR = 夹
  t.after(() => { if (原 === undefined) delete process.env.BLUEPRINT_MASTERS_DIR; else process.env.BLUEPRINT_MASTERS_DIR = 原; return rm(夹, { recursive: true, force: true }) })
  const 专 = { 编号: 'N1', 类型: '专家', 专家: 'ppt大师' }, 普 = { 编号: 'N2', 类型: '普通' }
  assert.deepEqual(线Of(专), ['builtin', 'everywhere', 'project', 'builtin-kind:专家', 'everywhere-kind:专家', 'kind:专家', 'builtin-master:ppt大师', 'master:ppt大师', 'node:N1'])
  assert.deepEqual(线Of(普), ['builtin', 'everywhere', 'project', 'node:N2'])
  const 号 = 新条(null, { 标题: '版式', 时刻: 'start', 文字: '十六比九', 范围: 'master:ppt大师' })
  assert.ok(号.startsWith('master:ppt大师/节点前/'), 号)
  assert.ok(块夹(null, 号).startsWith(大师框架夹('ppt大师')), '存在专家自己的文件夹里')
  assert.equal(层块们(null, 'master:ppt大师').size, 1)
  for (const r of [根, 根2]) assert.ok(有效块(r, 专).some(项 => 项.plugin === 号 && 项.来自 === '专家 ppt大师'), '哪个项目的这位专家都收到')
  assert.ok(!有效块(根, 普).some(项 => 项.plugin === 号), '别的节点收不到')
  const 份 = 存到层(根, 号, 'node:N1', 线Of(专))
  assert.equal(有效块(根, 专).find(项 => 项.plugin === 份)?.盖范围, 'master:ppt大师', '只存到这个节点：盖住专家那份')
  从层拿走(根, 块夹(null, 号).split('/').pop(), 'node:N1', 线Of(专))
  assert.ok(节点块们(根, 专).不要.some(项 => 项.在范围 === 'node:N1' && 项.范围 === 'master:ppt大师'), '这个节点说不要：留记号')
  assert.ok(有效块(根2, 专).some(项 => 项.plugin === 号), '别的项目照收')
  拿走块(null, 号)
  assert.equal(层块们(null, 'master:ppt大师').size, 0)
  assert.ok(readdirSync(join(夹, 'ppt大师', '框架回收')).length > 0, '进专家自己的回收')
  assert.throws(() => 大师框架夹('../x'), /专家名不对/)
})

// ── 分工（段二）：propose_nodes 摆方案，用户确认了送给提的那个节点；开工只有用户点（11-25 撤了 start_nodes） ─────────────────

test('技能：仓库 blueprint/技能/ 进技能夹（排最后），分工 skill 挂到每个节点的会话上', async t => {
  const 根 = await 新项目(t)
  assert.equal(技能夹们(根).at(-1), 自带技能夹)
  assert.ok(专家们(根).has('divide'), '分工 skill 读得到')
  const d = await 假dsh(t, 根)
  const 库 = 新库(根)
  const 号 = 开节点(库, { 类型: '普通', 名字: '游戏' })
  const 挂过 = []
  d.ctx.root.agents.create = (原 => async 参 => 原({ ...参, setup: async (子, a) => { await 参.setup?.({ get: 名 => 名 === 'skills' ? { register: 技 => 挂过.push(技.name) } : 子.get(名) }, a) } }))(d.ctx.root.agents.create)
  await 开对话(根, 号)
  assert.ok(挂过.includes('divide'), `挂上了：${挂过.join('、')}`)
})

test('技能：用户技能夹（Skill 页签那个；测试用 BLUEPRINT_SKILLS_DIR 换）在技能夹里排在 ~/.dsh 那几处前面；Blueprint 不另挂（dsh 的 skill-filesystem 自己挂）；预设里有 skill-filesystem、tool-skill（11-23）', async t => {
  const 根 = await 新项目(t)
  const 夹 = await mkdtemp(join(tmpdir(), 'bp-skills-'))
  const 原 = process.env.BLUEPRINT_SKILLS_DIR
  process.env.BLUEPRINT_SKILLS_DIR = 夹
  t.after(() => { if (原 === undefined) delete process.env.BLUEPRINT_SKILLS_DIR; else process.env.BLUEPRINT_SKILLS_DIR = 原; return rm(夹, { recursive: true, force: true }) })
  await mkdir(join(夹, 'ppt')); await writeFile(join(夹, 'ppt', 'SKILL.md'), '---\nname: ppt\ndescription: 做幻灯片\n---\n正文')
  assert.equal(技能夹们(根)[2], 夹, '项目那两处之后就是它')
  assert.ok(专家们(根).has('ppt'), '专家能挑到它')
  const d = await 假dsh(t, 根)
  const 号 = 开节点(新库(根), { 类型: '普通', 名字: '游戏' })
  const 挂过 = []
  d.ctx.root.agents.create = (原 => async 参 => 原({ ...参, setup: async (子, a) => { await 参.setup?.({ get: 名 => 名 === 'skills' ? { register: 技 => 挂过.push(技.name) } : 子.get(名) }, a) } }))(d.ctx.root.agents.create)
  await 开对话(根, 号)
  assert.ok(挂过.includes('divide') && !挂过.includes('ppt'), `Blueprint 只挂自带的：${挂过.join('、')}`)
  const 预设 = readFileSync(new URL('../../agent.cordis.yml', import.meta.url), 'utf8')
  for (const 名 of ['@deepseek-ai/dsh-skill-filesystem', '@deepseek-ai/dsh-tool-skill']) assert.ok(预设.includes(名), `预设里有 ${名}`)
})

test('propose_nodes 的外置选项跟随本机开关和测试结果，拒绝未开启的类型', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  const 存 = await mkdtemp(join(tmpdir(), 'bp-store-'))
  t.after(() => rm(存, { recursive: true, force: true }))
  const 原数据根 = process.env.BLUEPRINT_DATA_HOME
  process.env.BLUEPRINT_DATA_HOME = 存
  t.after(() => {
    if (原数据根 === undefined) delete process.env.BLUEPRINT_DATA_HOME
    else process.env.BLUEPRINT_DATA_HOME = 原数据根
  })
  const d = await 假dsh(t, 根, { 服务们: { sessionPersistence: { root: join(存, 'sessions') } } })
  assert.deepEqual(d.工具.get('propose_nodes').parameters.properties.nodes.items.properties.type.enum, ['普通', '专家'], '全局那份只有普通、专家')
  const 号 = 开节点(库, { 类型: '普通', 名字: '总策划' })
  await 开对话(根, 号)
  const 工 = d.会话Of(号).局部工具.get('propose_nodes')
  assert.ok(工, '节点会话自己身上挂了一份认这个项目的')
  const 可选 = () => 工.parameters.properties.nodes.items.properties.type.enum
  assert.deepEqual(可选(), ['普通', '专家'], '没打开、没测过：一家都不出现')
  assert.ok(!/codex|claude-code|\{/.test(工.description), '说明里也没有，占位都填掉了')
  const 摆 = 型 => d.调('propose_nodes', { nodes: [{ key: 'a', name: '工程师', type: 型, description: '写代码' }] }, d.会话Of(号))
  assert.match((await 摆('codex')).错, /codex 现在开不了[\s\S]*Agent 选择/)
  await mkdir(join(存, 'storages', 'blueprint_agents'), { recursive: true })
  await writeFile(join(存, 'storages', 'blueprint_agents', '测试.json'), JSON.stringify({ codex: { 通过: true }, claudeCode: { 通过: true } }))
  await 写子代理开关('codex', true, 根)
  assert.deepEqual(可选(), ['普通', '专家'], '历史项目开关和通过的测试都不能代替本机开启')
  const { 创建Agent默认设置 } = await import('../defaults/src/外部agent/默认设置.js')
  await 创建Agent默认设置(存).write({ 开关: { codex: true } })
  await 写选择偏好('codex', '前端、图片', 根)
  assert.deepEqual(可选(), ['普通', '专家', 'codex'], '打开了 codex：它进来；Claude Code 没打开不进')
  assert.match(工.description, /type 写 普通、专家、codex 之一[\s\S]*codex 是外部的 agent[\s\S]*用户对 codex 的选择偏好：前端、图片/)
  assert.match((await 摆('codex')).文, /摆给用户了/)
  assert.match((await 摆('claude-code')).错, /claude-code 现在开不了/)
  await writeFile(join(存, 'storages', 'blueprint_agents', '测试.json'), JSON.stringify({ claudeCode: { 通过: true } }))
  assert.deepEqual(可选(), ['普通', '专家'], '开关开着但检测时灯灭了（测试记录作废）：也不出现')
})

test('propose_nodes：记成待定的方案、回执说不用等；用户确认后（11-25）提的那个节点不叫醒、待回复算回了；不要就什么都不送；start_nodes 回开了哪些、哪些没有', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  const 收到 = []
  const d = await 假dsh(t, 根, { 模型们: {
    N2: ({ 轮, 步, 文 }) => { 收到.push(文); return 轮 === 1 && 步 === 1 ? { 调: [['propose_nodes', { nodes: [
      { key: '美术', name: '美术', type: '普通', description: '画画' },
      { key: 'boss', name: 'boss 一', type: '普通', description: '做 boss', after: '美术' },
    ] }]] } : { 说: '收到' } },
    N3: () => ({ 说: '美术开工了' }),
  } })
  // 最上面一排第一个是总 agent，它的方案确认过一次以后直接确认；这里测普通节点，先开一个占住第一个。
  开节点(库, { 类型: '普通', 名字: '先开的' })
  const 游戏 = 开节点(库, { 类型: '普通', 名字: '游戏' })
  await 开始(根, 游戏)
  await d.静下来()
  const a = d.会话Of(游戏)
  assert.match(a.轮们[0].回执[0].文, /方案 F1 摆给用户了[\s\S]*这一件就完了/)
  // 11-26 系统发号：回执里列出占好的编号和该写的文件
  assert.match(a.轮们[0].回执[0].文, /- 美术 → N3「美术」：\.blueprint\/节点\/N3\.md\n- boss → N4「boss 一」：\.blueprint\/节点\/N4\.md/)
  const [方] = 待定方案们(库)
  assert.deepEqual([方.号, 方.提的, 方.节点们.map(项 => [项.键, 项.类型, 项.接在 ?? null])], ['F1', 游戏, [['美术', '普通', null], ['boss', '普通', '美术']]])
  assert.match((await d.调('propose_nodes', { nodes: [{ key: 'x', name: 'x', type: '专家', description: '' }] }, a)).错, /大师/, '验不过的退回给它')
  // 用户确认（11-25）：节点建出来（不开工）；提的那个节点这一件就完了——不叫醒、不送话，它的待回复算回了
  assert.ok(待你的(库).some(件 => 件.节点 === 游戏), '摆完停下，挂着待回复')
  const 新 = 确认方案(库, 'F1')
  await d.静下来()
  assert.equal(a.轮们.length, 1, '不叫醒它')
  assert.ok(!待你的(库).some(件 => 件.节点 === 游戏), '待回复算回了（卡上成「交了」）')
  for (const { 编号 } of 新) assert.equal(节点Of(库, 编号).会话 ?? null, null, '新节点不开工')
  // 不要：什么都不送
  await d.调('propose_nodes', { nodes: [{ key: 'y', name: '音效', type: '普通', description: '' }] }, a)
  const [二] = 待定方案们(库)
  撤方案(库, 二.号)
  await d.静下来()
  assert.equal(a.轮们.length, 1, '撤了不送')
  // 确认以后新节点建好、停着：没有 start_nodes，开工只有用户点（11-25）
  const boss = 新.find(项 => 项.键 === 'boss').编号
  assert.ok(!d.工具.has('start_nodes'))
  assert.ok(!d.会话Of(boss)?.轮们?.length, 'boss 没开工')
})

test('媒体工具（11-25 搬回 1.1.8）：media_catalog 列出 媒体 API 页配的硅基流动；media_call 生成图片存进项目 素材/AI生成，key 走凭据', async t => {
  const { createServer } = await import('node:http')
  const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a7a40000000049454e44ae426082', 'hex')
  let 收到 = null
  const 服 = createServer(async (req, res) => {
    if (req.url.endsWith('/images/generations')) {
      let 体 = ''; for await (const 块 of req) 体 += 块
      收到 = { 体: JSON.parse(体), key: req.headers.authorization }
      res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ images: [{ url: `http://127.0.0.1:${服.address().port}/图.png` }] })); return
    }
    res.setHeader('content-type', 'image/png'); res.end(PNG)
  })
  await new Promise(好 => 服.listen(0, '127.0.0.1', 好))
  t.after(() => 服.close())
  const 连接 = { 'media-siliconflow': { name: '硅基流动 · 图片', baseURL: `http://127.0.0.1:${服.address().port}/v1`, api: 'siliconflow-image', apiKeyEnv: 'SILICONFLOW_API_KEY',
    models: [{ id: 'Tongyi-MAI/Z-Image-Turbo', name: 'Z-Image-Turbo', operations: ['image.generate'], description: '文生图', defaults: { image_size: '1280x1280' } }] } }
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  const d = await 假dsh(t, 根, { 服务们: {
    settings: { writable: true, describe: () => [{ ns: 'blueprint-media', revision: 1, value: { connections: 连接 } }] },
    sessionQuery: { observeSession: async () => ({ events: [], [Symbol.dispose]() {} }) },
    credentials: { describe: async () => ({ configured: true, writable: false }), resolve: async ref => ref === 'SILICONFLOW_API_KEY' ? { value: 'sk-test-key', source: 'env' } : undefined },
  } })
  const 号 = 开节点(库, { 类型: '普通', 名字: '美术' })
  await 开对话(根, 号)
  const a = d.会话Of(号)
  const 目录回 = await d.调('media_catalog', {}, a)
  assert.ok(!目录回.错, 目录回.错)
  const 目录 = JSON.parse(目录回.文)
  assert.deepEqual(目录.services.map(x => [x.connection, x.model, x.protocol]), [['media-siliconflow', 'Tongyi-MAI/Z-Image-Turbo', 'siliconflow-image']])
  const 回 = await d.调('media_call', { action: 'run', connection: 'media-siliconflow', model: 'Tongyi-MAI/Z-Image-Turbo', operation: 'image.generate', prompt: '雨夜霓虹的外滩', name: '外滩夜景' }, a)
  assert.ok(!回.错, 回.错)
  const 果 = JSON.parse(回.文)
  assert.equal(收到.体.image_size, '1280x1280'); assert.equal(收到.体.prompt, '雨夜霓虹的外滩'); assert.equal(收到.key, 'Bearer sk-test-key')
  assert.equal(果.files.length, 1)
  assert.match(果.files[0].path, /素材\/AI生成\/外滩夜景-1\.png$/)
  assert.ok(真路径之(果.files[0].path).startsWith(真路径之(根)), '存在项目里')
  assert.deepEqual(读之(果.files[0].path), PNG)
})

test('propose_nodes 的专家目录（11-25，构 179）：说明里列出每位大师（自带和用户那层，同名用用户的），用户加一张卡目录跟着变；写了没有的大师退回、报错里列能选的', async t => {
  const 夹 = await mkdtemp(join(tmpdir(), 'bp-masters-'))
  const 原 = process.env.BLUEPRINT_MASTERS_DIR
  process.env.BLUEPRINT_MASTERS_DIR = 夹
  t.after(() => { if (原 === undefined) delete process.env.BLUEPRINT_MASTERS_DIR; else process.env.BLUEPRINT_MASTERS_DIR = 原; return rm(夹, { recursive: true, force: true }) })
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  const d = await 假dsh(t, 根)
  const 说明 = () => String(d.工具.get('propose_nodes').description)
  assert.match(说明(), /能选的大师[\s\S]*- plan：[\s\S]*- spark：/)
  assert.ok(!说明().includes('{专家们}'))
  assert.ok(!说明().includes('- PPT 大师：'))
  存大师({ 名: 'PPT 大师', 一句: '做演示' })
  assert.match(说明(), /- PPT 大师：做演示/, '用户加一张，目录跟着变')
  const 号 = 开节点(库, { 类型: '专家', 专家: 'plan', 名字: 'plan' })
  await 开对话(根, 号)
  const a = d.会话Of(号)
  const 错 = await d.调('propose_nodes', { nodes: [{ key: 'x', name: '画师', type: '专家', master: '不存在的大师', description: '画画' }] }, a)
  assert.match(错.错, /没有这位大师：不存在的大师。能选的：[^。]*PPT 大师/)
  assert.deepEqual(待定方案们(库), [])
  const 对 = await d.调('propose_nodes', { nodes: [{ key: 'x', name: '演示', type: '专家', master: 'PPT 大师', description: '做演示' }] }, a)
  assert.match(对.文, /摆给用户了/)
})

test('propose_nodes 改已有节点（11-25）：node 写编号、只写要改的；说明里讲了怎么改、spark 也是大师；确认了才改', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  const d = await 假dsh(t, 根)
  assert.match(String(d.工具.get('propose_nodes').description), /要改图上已有的节点[\s\S]*node 写它的编号[\s\S]*spark、plan 也是大师/)
  const 策 = 开节点(库, { 类型: '专家', 专家: 'plan', 名字: 'plan' }), 考 = 开节点(库, { 类型: '普通', 名字: '考据', 描述: '查街', 上一层: 策 })
  await 开对话(根, 策)
  const a = d.会话Of(策)
  const 错 = await d.调('propose_nodes', { nodes: [{ key: 'a', node: 考, master: '没这位' }] }, a)
  assert.match(错.错, /没有这位大师：没这位/)
  const 回 = await d.调('propose_nodes', { nodes: [{ key: 'a', node: 考, type: '专家', master: 'spark' }] }, a)
  assert.match(回.文, /摆给用户了/)
  assert.equal(节点Of(库, 考).类型, '普通', '没确认不改')
  确认方案(库, 待定方案们(库)[0].号)
  assert.deepEqual([节点Of(库, 考).类型, 节点Of(库, 考).专家, 节点Of(库, 考).名字, 节点Of(库, 考).描述], ['专家', 'spark', '考据', '查街'])
})

test('propose_nodes 的简介不超过 25 个字（11-25 定 12，11-26 改 25）：超了退回去、不摆方案；25 个字照摆', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  const d = await 假dsh(t, 根)
  const 号 = 开节点(库, { 类型: '专家', 专家: 'plan', 名字: 'plan' })
  await 开对话(根, 号)
  const a = d.会话Of(号)
  const 长 = await d.调('propose_nodes', { nodes: [{ key: 'x', name: '美术', type: '普通', description: '一'.repeat(26) }] }, a)
  assert.match(长.错, /简介不超过 25 个字：美术/)
  assert.deepEqual(待定方案们(库), [])
  const 好 = await d.调('propose_nodes', { nodes: [{ key: 'x', name: '美术', type: '普通', description: '一'.repeat(25) }] }, a)
  assert.match(好.文, /摆给用户了/)
  assert.equal(待定方案们(库).length, 1)
})

test('确认分工时提的那个节点在跑（11-25）：不另开一轮、不送话；它下一步照常从【结构变了】看到新节点', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  let 放行, 进了 = false
  const 卡住 = new Promise(好 => { 放行 = 好 })
  const d = await 假dsh(t, 根, { 模型们: { N1: async ({ 步 }) => {
    if (步 === 1) return { 调: [['propose_nodes', { nodes: [{ key: '甲', name: '甲', type: '普通', description: '' }] }]] }
    if (步 === 2) { 进了 = true; await 卡住; return { 调: [['没有这把', {}]] } }
    return { 说: '好' }
  } } })
  const 号 = 开节点(库, { 类型: '普通', 名字: '游戏' })
  await 开始(根, 号)
  for (let i = 0; i < 100 && !进了; i++) await 歇()
  确认方案(库, 'F1')
  for (let i = 0; i < 20; i++) await 歇()
  放行()
  await d.静下来()
  const a = d.会话Of(号)
  assert.equal(a.轮们.length, 1, '没另开一轮')
  assert.ok(a.轮们[0].步们[2].includes('甲'), '下一步看到新节点')
})

// ── 收件箱（段二 2.6；11-24 晚撤了 to_user）：节点一轮自然跑完停下，收件箱自动挂一件「待回复」；用户直接对它说话就清掉 ─────────────────

test('节点一轮自然跑完：收件箱自动挂一件待回复（不带字）；连停两次只有一件', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  const d = await 假dsh(t, 根, { 模型们: { N1: () => ({ 说: '要红的还是蓝的？' }) } })
  const 号 = 开节点(库, { 类型: '普通', 名字: '美术' })
  await 开始(根, 号)
  await d.静下来()
  assert.deepEqual(待你的(库).map(件 => [件.号, 件.节点, 件.内容]), [['Q1', 号, '']])
  // 收件箱还没回，它又跑了一轮、又停了（再点一次开始，送的是继续话，不是用户的话）：不再挂第二件
  await 开始(根, 号)
  await d.静下来()
  assert.equal(d.会话Of(号).轮们.length, 2, '确实又跑了一轮')
  assert.deepEqual(待你的(库).map(件 => 件.号), ['Q1'])
})

test('停下分「带回答」「带确认」（11-25「用问号做吧」）：最后那段话有问号挂答、没有挂定；同一节点再停换成新的类', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  let 话 = '做好了，三张样张在 美术/ 下面。'
  const d = await 假dsh(t, 根, { 模型们: { N1: () => ({ 说: 话 }) } })
  const 号 = 开节点(库, { 类型: '普通', 名字: '美术' })
  await 开始(根, 号)
  await d.静下来()
  assert.deepEqual(待你的(库).map(件 => [件.节点, 件.类]), [[号, '定']], '没有问号：带确认')
  话 = '要红的还是蓝的?'
  await 开始(根, 号)
  await d.静下来()
  assert.deepEqual(待你的(库).map(件 => [件.节点, 件.类]), [[号, '答']], '有问号：换成带回答，还是一件')
})

test('用户按停的那一轮不挂待回复（dsh 不走 turn-stopping）', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  const d = await 假dsh(t, 根, { 模型们: { N1: ({ 步, agent }) => { if (步 === 1) { agent.cancel(); return { 调: [['没有这把', {}]] } } return { 说: '不该到这' } } } })
  const 号 = 开节点(库, { 类型: '普通', 名字: '美术' })
  await 开始(根, 号)
  await d.静下来()
  assert.equal(d.会话Of(号).轮们[0].砍在, 2, '第二步前停掉了')
  assert.deepEqual(待你的(库), [])
})

test('用户直接对节点说话：它的待回复就清掉（回的话是这句），不再另送一遍', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  const d = await 假dsh(t, 根, { 模型们: { N1: () => ({ 说: '好' }) } })
  const 号 = 开节点(库, { 类型: '普通', 名字: '美术' })
  await 开始(根, 号)
  await d.静下来()
  assert.equal(收件Of(库, 'Q1').状态, '待你')
  const a = d.会话Of(号)
  a.followup(用户说('就用红色'))
  await d.静下来()
  assert.equal(收件Of(库, 'Q1').状态, '回了')
  assert.equal(收件Of(库, 'Q1').回的话, '就用红色')
  assert.equal(a.轮们.length, 2, '没有另送【用户回了】多开一轮')
  // 这一轮它又自然停下：新挂一件
  assert.deepEqual(待你的(库).map(件 => 件.号), ['Q2'])
})

// ── 项目的模型（段二 2.8） ─────────────────────────────────────────────────

test('项目的模型：新开的会话用它（开的时候带上、记一条 model/selection）；没设照默认；换模型让开着会话的 dsh 节点下一轮换，外部的、没开会话的不管', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  const 选过 = []
  const d = await 假dsh(t, 根, { 服务们: {
    llm: { resolveCallConfig: async 选 => ({ ...选, reasoningEffort: 选.reasoningEffort ?? 'high' }) },
    sessionController: { agents: {
      resolveAgent: async id => (d.会话们.has(id) ? { agent: d.会话们.get(id) } : { error: new Error('没有') }),
      selectForNextRequest: (agent, 选) => 选过.push([agent.id, 选]),
    } },
  } })
  const 甲 = 开节点(库, { 类型: '普通', 名字: '甲' })
  await 开对话(根, 甲)
  assert.deepEqual(d.会话Of(甲).options, { reasoningEffort: 'high' }, '没设模型照默认；思考照节点种类（通用 high，11-24）')
  assert.equal(项目模型(根), null)
  assert.deepEqual(await 换模型(根), [], '没设不换')
  记项目信息(库, '模型', JSON.stringify({ provider: 'deepseek', model: 'v4-pro' }))
  const 乙 = 开节点(库, { 类型: '普通', 名字: '乙' })
  await 开对话(根, 乙)
  assert.deepEqual(d.会话Of(乙).options, { provider: 'deepseek', model: 'v4-pro', reasoningEffort: 'high' }, '新开的带上项目模型')
  assert.deepEqual(d.会话Of(乙).事件们.find(e => e.type === 'model/selection')?.data, { provider: 'deepseek', model: 'v4-pro', reasoningEffort: 'high' }, '记一条 dsh 原生的 model/selection')
  开节点(库, { 类型: '普通', 名字: '没开会话' }); 开节点(库, { 类型: 'codex', 名字: '外部' })
  assert.deepEqual((await 换模型(根)).sort(), [甲, 乙].sort())
  assert.deepEqual(选过.map(([id]) => id).sort(), [节点Of(库, 甲).会话, 节点Of(库, 乙).会话].sort())
  assert.deepEqual(选过[0][1], { provider: 'deepseek', model: 'v4-pro', reasoningEffort: 'high' }, '照 dsh 认的样子定下来')
  选过.length = 0
  assert.equal((await 换模型(根, { provider: 'deepseek', model: 'v4-flash', reasoningEffort: 'off' })).length, 2)
  assert.deepEqual(选过[0][1], { provider: 'deepseek', model: 'v4-flash', reasoningEffort: 'off' }, '给了模型就用给的')
  // DSH 0.3 由活会话直接记录选择，旧版本才调用 controller 的方法。
  const controller = d.ctx.get('sessionController')
  delete controller.agents.selectForNextRequest
  for (const 号 of [甲, 乙]) {
    const agent = d.会话Of(号)
    agent.model = { select: 选 => agent.session.append('model/selection', 选) }
  }
  const GPT = { provider: 'blueprint-magpie', model: 'codex/gpt-test', reasoningEffort: 'medium' }
  assert.deepEqual((await 换模型(根, GPT)).sort(), [甲, 乙].sort())
  assert.deepEqual(d.会话Of(甲).事件们.findLast(e => e.type === 'model/selection')?.data, GPT)
  记项目信息(库, '模型', JSON.stringify({ provider: 'deepseek', model: 'v4-pro', reasoningEffort: 'max' }))
  const 想 = 开节点(库, { 类型: '专家', 专家: 'spark', 名字: 'spark' }), 划 = 开节点(库, { 类型: '专家', 专家: 'plan', 名字: 'plan' }), 做 = 开节点(库, { 类型: '专家', 专家: '美术设计', 名字: '美术' })
  for (const 号 of [想, 划, 做]) await 开对话(根, 号)
  assert.deepEqual([想, 划, 做].map(号 => d.会话Of(号).options.reasoningEffort), ['low', 'low', 'high'], 'spark、plan 默认 low，别的 high，盖过项目存的思考程度')
  记项目信息(库, '模型', JSON.stringify({ provider: 'deepseek', model: 'v4-pro' }))
})

test('项目没选模型、也没有调用者（11-30：Claude Code 节点摆的普通节点）：新开的会话照 dsh 的默认模型，并记一条 model/selection', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  const d = await 假dsh(t, 根, { 服务们: { agentDefaultModel: { currentSelection: () => ({ provider: 'deepseek', model: 'v4-flash', reasoningEffort: 'low' }) } } })
  const 号 = 开节点(库, { 类型: '普通', 名字: '素材流水线' })
  await 开对话(根, 号)
  assert.deepEqual(d.会话Of(号).options, { provider: 'deepseek', model: 'v4-flash', reasoningEffort: 'high' }, '带上默认模型；思考照节点种类')
  assert.deepEqual(d.会话Of(号).事件们.find(e => e.type === 'model/selection')?.data, { provider: 'deepseek', model: 'v4-flash', reasoningEffort: 'high' })
})

test('Magpie 模型的思考档按项目所选开新会话，没选时沿用 Magpie 的默认值', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  const d = await 假dsh(t, 根)
  for (const 选 of [{ provider: 'blueprint-magpie', model: 'gateway/with-effort', reasoningEffort: 'medium' },
    { provider: 'blueprint-magpie', model: 'gateway/default-effort' }]) {
    记项目信息(库, '模型', JSON.stringify(选))
    const 号 = 开节点(库, { 类型: '普通', 名字: 选.model })
    await 开对话(根, 号)
    assert.deepEqual(d.会话Of(号).options, 选)
    assert.deepEqual(d.会话Of(号).事件们.find(e => e.type === 'model/selection')?.data, 选)
  }
})

test('team 节点（11-25）：它的会话打开 dsh 的智能体团队（agentTeams.setEnabled 只对它）；别的节点不开；dsh 没有这项服务也照样开会话', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  const 开过 = []
  const d = await 假dsh(t, 根, { 服务们: { agentTeams: { setEnabled: async (agent, on) => { 开过.push([agent.id, on]) } } } })
  const 队 = 开节点(库, { 类型: '专家', 专家: 'team', 名字: 'team' }), 划 = 开节点(库, { 类型: '专家', 专家: 'plan', 名字: 'plan' }), 做 = 开节点(库, { 类型: '普通', 名字: '美术' })
  for (const 号 of [队, 划, 做]) await 开对话(根, 号)
  assert.deepEqual(开过, [[节点Of(库, 队).会话, true]])
  assert.equal(d.会话Of(队).options.reasoningEffort, 'high', 'team 照 worker 一样 high')
  const 根2 = await 新项目(t)
  const 库2 = 新库(根2)
  await 假dsh(t, 根2)
  const 队2 = 开节点(库2, { 类型: '专家', 专家: 'team', 名字: 'team' })
  await 开对话(根2, 队2)
  assert.ok(节点Of(库2, 队2).会话, '没有 agentTeams 也开得出会话')
})

// ── 重置和版本（段三） ─────────────────────────────────────────────────

test('重置：旧会话在跑就先停下；新的一版不开工，点开始才开一个干净的会话、开场照放、记成第 2 版；切版本切回去不动在跑的', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  let 放行, 进了 = false
  const 卡住 = new Promise(好 => { 放行 = 好 })
  const d = await 假dsh(t, 根, { 模型们: { N1: async ({ 轮, 步 }) => {
    if (轮 === 1 && 步 === 1 && !进了) { 进了 = true; await 卡住; return { 调: [['没有这把', {}]] } }
    return { 说: '好' }
  } } })
  const 号 = 开节点(库, { 类型: '普通', 名字: '前端' })
  await 开始(根, 号)
  for (let i = 0; i < 100 && !进了; i++) await 歇()
  const 旧 = d.会话Of(号)
  assert.deepEqual(版本们(库, 号).map(版 => [版.第几版, 版.会话, 版.当前]), [[1, 旧.id, true]], '开会话就是第 1 版')
  重置(库, 号, { 描述: '只管前端' })
  放行()
  await d.静下来()
  assert.ok(旧.被砍, '旧会话在跑，先停下')
  assert.equal(旧.轮们[0].步们.length, 1, '这一步做完不再走')
  assert.equal(节点Of(库, 号).会话 ?? null, null, '新的一版还没开')
  await 开始(根, 号)
  await d.静下来()
  const 新 = d.会话Of(号)
  assert.notEqual(新.id, 旧.id)
  assert.deepEqual(新.种子, [], '干净的，不带旧对话')
  assert.ok(新.轮们[0].步们[0].includes('N1「前端」') && 新.轮们[0].步们[0].includes(开工话().trim()), '开场照放，送开工')
  assert.deepEqual(版本们(库, 号).map(版 => [版.第几版, 版.会话, 版.当前]), [[1, 旧.id, false], [2, 新.id, true]])
  // 切回第 1 版：宿主不动谁；对它开口，进的是第 1 版的会话
  切版本(库, 号, 1)
  await d.静下来()
  assert.equal(节点Of(库, 号).会话, 旧.id)
  旧.followup(用户说('接着聊'))
  await d.静下来()
  assert.equal(旧.轮们.length, 2, '切回去的那一版接着能聊')
})

// ── 一轮停下的两样信号、影子（段四） ─────────────────────────────────────────

/** 给一个节点放一块测试用的代码插件：每轮停下把场里的 改了文件、用户开口 记进 globalThis 的一张表。 */
async function 放记信号的(根, 编号) {
  const 夹 = join(根, '.blueprint', 'plugins', 'record-signals')
  await mkdir(夹, { recursive: true })
  await writeFile(join(夹, 'code.mjs'), 'export const hooks = { 记: async 钩 => { (globalThis.信号记录 ||= []).push({ 编号: 钩.节点.编号, 改了文件: 钩.改了文件, 用户开口: 钩.用户开口 }) } }\n')
  await writeFile(join(夹, 'PLUGIN.md'), '---\nname: record-signals\ntitle: 记信号\nsummary: 测试\nversion: 1\nprotocol: 1\ncode: ./code.mjs\nhooks:\n  - when: turn-end\n    run: 记\n---\n')
  放块(根, `node:${编号}`, 'record-signals')
}

test('一轮停下：钩子的场里有 改了文件（写、改文件成功了才算）和 用户开口（用户的话起头或这一轮插过话）', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  globalThis.信号记录 = []
  t.after(() => { delete globalThis.信号记录 })
  const 剧本 = []
  const d = await 假dsh(t, 根, { 模型们: { N1: ({ 步 }) => (剧本[0]?.[步 - 1] ?? { 说: '好' }) } })
  d.ctx.tools.register({ name: 'write', execute: async () => ({ 文: '写好了' }) })
  d.ctx.tools.register({ name: 'edit', execute: async () => ({ 文: '没改成', isError: true }) })
  const 号 = 开节点(库, { 类型: '普通', 名字: '画图' })
  await 放记信号的(根, 号)
  // 点开始、写了文件：改了文件，用户没开口
  剧本[0] = [{ 调: [['write', { path: 'a.txt', content: 'x' }]] }]
  await 开始(根, 号)
  await d.静下来()
  // 用户开口、改文件没改成：用户开口，没改文件
  剧本[0] = [{ 调: [['edit', { path: 'a.txt' }]] }]
  d.会话Of(号).followup(用户说('换个颜色'))
  await d.静下来()
  // 再点开始、什么都没写：两样都没有（信号每轮清零）
  剧本[0] = []
  await 开始(根, 号)
  await d.静下来()
  assert.deepEqual(globalThis.信号记录.map(({ 改了文件, 用户开口 }) => [改了文件, 用户开口]), [[true, false], [false, true], [false, false]])
})

test('分叉写（影子用）：从节点做完的那几轮分叉、号头 shadow-；影子那边不放开场、不跑 Blueprint 插件，调工具一律拦下；回它最后写的字', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  globalThis.信号记录 = []
  t.after(() => { delete globalThis.信号记录 })
  const d = await 假dsh(t, 根, { 模型们: {
    N1: () => ({ 说: '画好了' }),
    null: ({ 步 }) => (步 === 1 ? { 调: [['write', { path: 'b.txt' }]] } : { 说: '【缩略】在画地图' }),
  } })
  d.ctx.tools.register({ name: 'write', execute: async () => ({ 文: '写好了' }) })
  const 号 = 开节点(库, { 类型: '普通', 名字: '画图' })
  await 放记信号的(根, 号)
  await 开始(根, 号)
  await d.静下来()
  const 节点会话 = d.会话Of(号)
  const 记前 = globalThis.信号记录.length
  const 字 = await 宿主api(d.ctx).分叉写({ agent: 节点会话, 根, 文: '照格子回' })
  assert.equal(字, '【缩略】在画地图')
  const 影 = [...d.会话们.values()].find(a => a.id.startsWith('shadow-'))
  assert.ok(影, '号头 shadow-')
  assert.ok(影.种子.some(e => e.type === 'turn/end'), '带着节点做完的那几轮')
  assert.equal(影.轮们[0].步们[0], '照格子回', '不放开场、不插别的')
  assert.match(影.轮们[0].回执[0].不许, /影子只写字/, '调工具拦下')
  assert.equal(globalThis.信号记录.length, 记前, '影子停下不跑 Blueprint 插件')
})

// ── 总 agent（段五的收件箱总管；11-23 晚撤了 superagent：最上面一排第一个） ─────────────────────────────────────────────────

test('总 agent：没有自己的工具了（11-24 reply_item、escalate_item 撤了，11-25 assign_work 撤了）；它提的方案每份都等用户确认（11-25 撤了确认过一次以后直接确认）', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  const d = await 假dsh(t, 根, { 模型们: { N1: ({ 轮, 步 }) => (轮 === 1 && 步 === 1 ? { 调: [['propose_nodes', { nodes: [{ key: '美术', name: '美术', type: '普通', description: '画画' }] }]] } : { 说: '好' }) } })
  const 总 = 开节点(库, { 类型: '普通', 名字: '总' })
  const 普 = 开节点(库, { 类型: '普通', 名字: '自己开的' })
  await 开对话(根, 总); await 开对话(根, 普)
  assert.ok(!d.会话Of(总).局部工具.has('reply_item') && !d.会话Of(总).局部工具.has('escalate_item'), '收件箱和总 agent 没关系了')
  assert.ok(!d.会话Of(总).局部工具.has('assign_work') && !d.工具.has('assign_work'), 'assign_work 撤了（11-25）')
  // 用户在收件箱对总管说：它摆第一份方案，等用户确认
  d.会话Of(总).followup(用户说('做个塔防'))
  await d.静下来()
  const [一] = 待定方案们(库)
  assert.equal(一?.提的, 总, '第一份等确认')
  确认方案(库, 一.号)
  await d.静下来()
  // 第二份照样等确认
  await d.调('propose_nodes', { nodes: [{ key: '音效', name: '音效', type: '普通', description: '' }] }, d.会话Of(总))
  await d.静下来()
  assert.deepEqual(待定方案们(库).map(方 => 方.提的), [总], '确认过一次以后也等确认')
  assert.ok(!全部节点(库).some(节 => 节.名字 === '音效'), '没确认就不建')
})

test('纸条（12-01 构 211）：pass_note 递了就送，收的节点开一轮、看得到原话；要回话的，它做完最后说的话送回递的节点、叫醒它；不进用户的原话流水', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  let 第 = 0
  const d = await 假dsh(t, 根, { 模型们: {
    N1: () => { 第++; if (第 === 1) return { 调: [['pass_note', { to: 'N2', text: '沙尘粒子减半', reply: true }]] }; return { 说: 第 === 2 ? '递了。' : '收到回话。' } },
    N2: () => ({ 说: '减好了。' }),
  } })
  const 甲 = 开节点(库, { 类型: '普通', 名字: '性能' }), 乙 = 开节点(库, { 类型: '普通', 名字: '沙' })
  await 开始(根, 甲)
  await d.静下来()
  assert.equal(纸条Of(库, 'P1').状态, '送了', '不用谁点，递了就送')
  assert.deepEqual(待定纸条们(库), [])
  const 收 = d.会话Of(乙)
  assert.match(收.轮们[0].步们[0], /N1「性能」递来一张纸条：\n\n沙尘粒子减半\n\n它要你回话/)
  assert.equal(事件们(库, { 种类: ['开始'], 节点: 乙 }).length, 1)
  const 递的 = d.会话Of(甲)
  assert.equal(递的.轮们.length, 2, '收的节点做完，递的节点被叫醒一轮')
  assert.match(递的.轮们[1].步们[0], /N2「沙」做完了你递的纸条 P1，它最后说：\n\n减好了。/)
  assert.ok(纸条Of(库, 'P1').回时, '回过了，不再回')
  assert.equal(事件们(库, { 种类: ['回纸条'] }).length, 1)
  assert.equal(全部原话().filter(条 => String(条.你说).includes('沙尘粒子减半')).length, 0, '系统送的话不算用户说的')
  await assert.rejects(() => 送纸条(根, 'P1'), /已经送了/)
})

test('纸条（12-01 构 211）：不要回话的，收的节点做完不叫醒递的节点；递给图上没有的节点报回去', async t => {
  const 根 = await 新项目(t)
  const 库 = 新库(根)
  let 第 = 0
  const d = await 假dsh(t, 根, { 模型们: {
    N1: () => { 第++; if (第 === 1) return { 调: [['pass_note', { to: 'N2', text: '营地要重摆' }], ['pass_note', { to: 'N9', text: 'x' }]] }; return { 说: '递了。' } },
    N2: () => ({ 说: '摆好了。' }),
  } })
  const 甲 = 开节点(库, { 类型: '普通', 名字: '性能' }), 乙 = 开节点(库, { 类型: '普通', 名字: '沙' })
  await 开始(根, 甲)
  await d.静下来()
  assert.equal(纸条Of(库, 'P1').状态, '送了')
  assert.equal(d.会话Of(乙).轮们.length, 1)
  assert.equal(d.会话Of(甲).轮们.length, 1, '不要回话，不叫醒')
  assert.equal(事件们(库, { 种类: ['回纸条'] }).length, 0)
})

