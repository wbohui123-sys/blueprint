// 选择机（11-14）：通用选择机。装着两页以上选择页的节点每一轮开头从自己的会话分叉问"下一步应该做什么？"，回序号，选中的应对插进来；
// 11-22 起默认模板里没有段（vision、ground 撤了）：这里给 N1 放三页测试用的（Vision、Ground、Dialogue），N2 没有，不问。
// 前两条只测 selector.js；后面几条照真组装挂：真的 agent 循环、真的宿主插件，只有模型是离线脚本。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as 宿主 from './src/节点插件.js'
import { 应对们, 判题, 认选中, 挑应对, 忘了上次, 段尾 } from './src/selector.js'
import { 放块, 框架夹, 确保框架 } from './src/框架.js'
import { 开信息库, 关信息库, 开节点, 记会话, 事件们, 最新序, 记项目信息 } from '../defaults/src/内核/index.js'

/** 给 N1 放三页段（测试自己的）。 */
async function 放三页(根, 范夹 = 'N1') {
  确保框架(根)
  for (const [序, 名, 题] of [['10', 'vision', 'Vision'], ['20', 'ground', 'Ground'], ['30', 'dialogue', 'Dialogue']]) {
    const 夹 = join(框架夹(根), 范夹, '轮前', `${序}-${名}`)
    await mkdir(夹, { recursive: true })
    await writeFile(join(夹, 'PLUGIN.md'), `---\nname: ${名}\ntitle: ${题}\nsummary: 测试的一段\nversion: 1\nprotocol: 1\nhooks:\n  - when: tactic\n    text: 页.md\n    cue: ${题} 的时候\n---\n`)
    await writeFile(join(夹, '页.md'), `<!-- 注释 -->\n# ${题}\n\n这一段做 ${题}。`)
  }
}
async function 新项目(t) {
  const 根 = await mkdtemp(join(tmpdir(), 'bp-selector-'))
  t.after(() => { 关信息库(根); return rm(根, { recursive: true, force: true }) })
  const 库 = 开信息库(根, { 新建: true })
  记项目信息(库, '编号到', 0) // N0 当它已经发过：这份测试照旧从 N1 数（11-26 起第一个节点是 N0，内核.test.js 另有一条测它）
  开节点(库, { 类型: '普通', 名字: '美术' }); 开节点(库, { 类型: '普通', 名字: '地图', 上一层: 'N1' })
  await 放三页(根)
  return { 根, 库 }
}
const 现场Of = (根, 编号, 类型) => ({ 根, 节点: { 编号, 类型 }, 上面们: [] })

test('应对：照框架装着（N1 三页：Vision、Ground、Dialogue），次序照文件夹名；没装的没有', async t => {
  const { 根 } = await 新项目(t)
  const 名们 = (编号, 类型) => 应对们(现场Of(根, 编号, 类型)).map(应 => 应.名)
  assert.deepEqual(名们('N1', '普通'), ['vision', 'ground', 'dialogue'])
  for (const 型 of ['普通', '专家', 'codex', 'claude-code']) assert.deepEqual(名们('N2', 型), [], `${型} 默认没有段`)
  const 页们 = 应对们(现场Of(根, 'N1', '普通'))
  assert.deepEqual(页们.map(应 => 应.标题), ['Vision', 'Ground', 'Dialogue'])
  assert.match(页们[0].文, /^# Vision\n\n/, '插的是正文，文件头的注释不插')
  for (const 应 of 页们) {
    assert.ok(!应.文.includes('<!--'), `${应.名} 的注释不插`)
    assert.equal(typeof 应.提示, 'string', '什么时候插（cue）由用户写，可以空着')
  }
})

test('问法：只问"下一步应该做什么？"，选项每行"序号. 标题：什么时候"；认序号，0 或认不出不选；同一个不连着插、压缩以后忘掉；只装一页不问、直接插；判不成不插', async t => {
  const { 根 } = await 新项目(t)
  const 问过 = []
  const 判 = 回 => async 题 => { 问过.push(题); if (回 instanceof Error) throw 回; return 回 }
  const N1 = 现场Of(根, 'N1', '普通')

  const 题 = 判题(应对们(N1))
  assert.match(题, /^下一步应该做什么？\n\n1\. Vision：[^\n]+\n2\. Ground：[^\n]+\n3\. Dialogue：[^\n]+\n\n只回答一个选项的序号；都不合适，回答 0。/,
    '选项每行"序号. 标题：什么时候"；没有节点是谁、新话这些——分叉里都有')
  assert.equal(判题([{ 标题: '空着', 提示: '', 文: '# 空着\n\n正文开头' }]).split('\n')[2], '1. 空着：# 空着 正文开头', 'cue 空着用正文开头一段')
  assert.equal(判题([{ 标题: '进任务单', 提示: '来了新任务', 文: 'x' }]).split('\n')[2], '1. 进任务单：来了新任务')

  const 一 = await 挑应对(N1, { 判: 判('2') })
  assert.equal(一.名, 'ground')
  assert.match(一.文, /^# Ground\n\n[\s\S]*\n\n这是你现在这一段：Ground。/, '正文后面接段尾（构 103）')
  assert.equal(问过[0], 题)
  // 还在同一段：什么都不插，整页还在对话里（11-26 撤了【还在】提醒，构 192）
  assert.equal(await 挑应对(N1, { 判: 判('2') }), null, '刚插过，还在对话里：不插、也不提醒')
  // 没写 handback 的页：段尾、提醒只说做完就停下等用户（11-25 撤了 hand_back）
  assert.equal(段尾({ 标题: '自己加的', 交回: '' }), '这是你现在这一段：自己加的。做完就停下，等用户确认；他回了，系统给你下一段。')
  // 交回（hand_back 写 next，构 105）：刚交回的那一段不列进选项，从别的几页里挑
  const 交回前 = 问过.length
  const 下一段 = await 挑应对(N1, { 判: 判('2'), 交回: true })
  assert.ok(!问过[交回前].includes('Ground：'), '刚交回的 Ground 不在选项里')
  assert.match(问过[交回前], /\n1\. Vision：[^\n]+\n2\. Dialogue：/)
  assert.equal(下一段.名, 'dialogue', '去掉 Ground 以后的第 2 个')
  assert.ok(!下一段.还在)
  assert.equal((await 挑应对(N1, { 判: 判('选 1。') })).名, 'vision')
  assert.equal(await 挑应对(N1, { 判: 判('0') }), null)
  assert.equal(await 挑应对(N1, { 判: 判('4') }), null, '超出（装着三页）')
  assert.equal(await 挑应对(N1, { 判: 判('都不像') }), null)
  assert.equal(await 挑应对(N1, { 判: 判('1') }), null, '又选 Vision：还在这一段，不插')
  忘了上次(根, 'N1')
  assert.equal((await 挑应对(N1, { 判: 判('1') })).名, 'vision', '压缩以后再插一次')
  assert.equal((await 挑应对(N1, { 判: 判('3') })).名, 'dialogue', '换一页就插')
  // 换了会话（重置成新一版、切版本，11-26 真跑）：新会话里没见过那一页，选中上一版插过的也插整页
  const 第二版 = { ...N1, agent: { session: { id: 'session-v2' } } }
  const 新版 = await 挑应对(第二版, { 判: 判('3') })
  assert.ok(!新版.还在 && /^# Dialogue/.test(新版.文), '新会话插整页，不是一句「还在」')
  assert.equal(await 挑应对(第二版, { 判: 判('3') }), null, '同一个新会话里再选中，才不插')

  // 只装着一页（11-15：一页就是每一轮，不问、不分段）：直接插、不接段尾；刚插过就不再插。给普通节点 N2 单装一页。
  const 夹 = join(根, '.blueprint', 'plugins', 'one-page')
  await mkdir(夹, { recursive: true })
  await writeFile(join(夹, 'PLUGIN.md'), '---\nname: one-page\ntitle: 一页\nsummary: 只这一页\nversion: 1\nprotocol: 1\nhooks:\n  - when: tactic\n    text: 一页.md\n---\n')
  await writeFile(join(夹, '一页.md'), '<!-- 注释 -->\n# 一页\n\n就做这一件。')
  放块(根, 'node:N2', 'one-page')
  const N2 = 现场Of(根, 'N2', '普通')
  assert.equal(应对们(N2).length, 1)
  const 问前 = 问过.length
  const 那页 = await 挑应对(N2, { 判: 判('0') })
  assert.match(那页.文, /^# 一页\n\n/, '一页不分段：插的是正文')
  assert.ok(!那页.文.includes('<!--'), '注释不插')
  assert.ok(!那页.文.includes('hand_back'))
  assert.equal(await 挑应对(N2, { 判: 判('1') }), null)
  assert.equal(问过.length, 问前, '没问')
  忘了上次(根, 'N2')
  assert.equal((await 挑应对(N2, { 判: 判('0') })).名, 那页.名, '压缩以后再插一次，还是不问')
  assert.equal(问过.length, 问前)

  // 没装选择页的不问；判不成这一轮不插。
  assert.equal(await 挑应对(现场Of(根, 'N3', '普通'), { 判: 判('1') }), null)
  assert.equal(问过.length, 问前)
  const 喊过 = []
  assert.equal(await 挑应对(N1, { 判: 判(new Error('断了')), 喊: 话 => 喊过.push(话) }), null)
  assert.deepEqual(喊过, ['N1 的选择机没判成'])
  assert.equal(认选中(' 2 ', 应对们(N1)).名, 'ground')
})

const require = createRequire(new URL('../../package.json', import.meta.url))
const 名们 = ['cordis', 'dsh-llm', 'dsh-session', 'dsh-session-projection', 'dsh-system-prompt', 'dsh-tools', 'dsh-agent',
  'dsh-agent-loop', 'dsh-typert-registry', 'dsh-goal', 'dsh-goal-round-driver']
const sdk = Object.fromEntries(await Promise.all(名们.map(async 名 => [名, await import(pathToFileURL(require.resolve('@deepseek-ai/' + 名)).href)])))
const 说 = 文 => sdk['dsh-llm'].createUserMessage({ content: [{ type: 'text', text: 文 }], source: { kind: 'user' } })
const 等 = async (条件, 话 = '没在预期时间内收束', 毫秒 = 8000) => {
  const 止 = Date.now() + 毫秒
  while (Date.now() < 止) { if (await 条件()) return; await new Promise(好 => setTimeout(好, 10)) }
  assert.fail(话)
}

/**
 * 起一个真的 dsh、装上宿主，开 N1（装着三页）、N2（没装选择页）两个会话。`节点回(谁, 第几次)`：节点自己的请求回什么块（默认一句字）；
 * `判回(第几次)`：分叉问的那一次回什么（默认 2）。分叉问认最后一句里的"下一步应该做什么？"。
 */
async function 起(t, { 节点回 = () => ({ type: 'text', text: '好的' }), 判回 = () => '2', 节点思考, 摆ctx = () => {} } = {}) {
  const 根 = await mkdtemp(join(tmpdir(), 'bp-selector-dsh-'))
  const ctx = new sdk.cordis.Context(), 节点请求 = [], 判过 = [], 次 = {}, 影子问过 = []
  t.after(async () => { await ctx.fiber.dispose(); 关信息库(根); await rm(根, { recursive: true, force: true }) })
  for (const 名 of ['dsh-llm', 'dsh-session', 'dsh-session-projection', 'dsh-system-prompt', 'dsh-tools', 'dsh-agent', 'dsh-typert-registry']) await ctx.plugin(sdk[名].default)
  await ctx.plugin(sdk['dsh-agent-loop'].default, { agents: [] })
  await ctx.plugin(sdk['dsh-goal'].default)
  await ctx.plugin(sdk['dsh-goal-round-driver'])
  class 离线 extends sdk['dsh-llm'].LlmAdapter {
    // 假模型照 DeepSeek 认这几档思考（不认的 dsh 直接报错）。
    async resolveModel(provider, model) { return { provider, id: model, name: model, reasoning: { efforts: ['off', 'low', 'high', 'max'].map(id => ({ id, name: id })), defaultEffort: 'high' } } }
    async *stream(options) {
      // 经验的影子（段二 C：节点一轮停下、交了东西时从它的会话分叉，最后一句"你是…的影子，和它同一份对话"）：回"不变"，不算节点的请求。
      if (JSON.stringify(options.messages.at(-1)).includes('的影子，和它同一份对话')) {
        影子问过.push(options)
        yield { type: 'block-start', index: 0, blockType: 'text' }
        yield { type: 'block-end', index: 0, block: { type: 'text', text: '不变' } }
        yield { type: 'finish', reason: { kind: 'stop' } }
        return
      }
      const 是判 = JSON.stringify(options.messages.at(-1)).includes('下一步应该做什么？')
      // 认是哪个节点：开场（第一条用户话）里最先出现的编号就是它自己（不绑开场的措辞）。
      const 谁 = /N\d+/.exec(JSON.stringify(options.messages.find(m => m.role === 'user')?.content ?? ''))?.[0] ?? '?'
      ;(是判 ? 判过 : 节点请求).push({ 谁, options })
      const 块 = 是判 ? { type: 'text', text: String(判回(判过.length)) } : 节点回(谁, 次[谁] = (次[谁] ?? 0) + 1)
      yield { type: 'block-start', index: 0, blockType: 块.type }
      yield { type: 'block-end', index: 0, block: 块 }
      yield { type: 'finish', reason: { kind: 块.type === 'tool-call' ? 'tool-calls' : 'stop' } }
    }
  }
  ctx.llm.registerAdapter(['selector-fixture'], new 离线())
  摆ctx(ctx)
  await ctx.plugin(宿主)
  const 库 = 开信息库(根, { 新建: true })
  记项目信息(库, '编号到', 0) // N0 当它已经发过：这份测试照旧从 N1 数（11-26 起第一个节点是 N0，内核.test.js 另有一条测它）
  开节点(库, { 类型: '普通', 名字: '美术', 描述: '画面长什么样' }); 开节点(库, { 类型: '普通', 名字: '地图', 上一层: 'N1' })
  await 放三页(根)
  const 节们 = {}
  for (const 号 of ['N1', 'N2']) {
    const id = sdk['dsh-session'].SessionId(`s-${号}-${根.split('/').at(-1)}`)
    记会话(库, 号, id)
    节们[号] = (await ctx.agents.create({ sessionId: id, meta: { cwd: 根 }, agentOptions: { provider: 'selector-fixture', model: 'offline', ...(节点思考 ? { reasoningEffort: 节点思考 } : {}) } })).agent
  }
  return { ctx, 根, 库, 节们, 节点请求, 判过 }
}
const 对现实 = '# Ground'  // 插进来的那一页（第 2 页）的标题；正文由用户改，测试不绑字
const 次数 = (文, 词) => 文.split(词).length - 1
const 文 = 请 => JSON.stringify(请.options.messages)
const 除去末句 = 请 => JSON.stringify(请.options.messages.slice(0, -1))
const 工具名 = 请 => JSON.stringify((请.options.tools || []).map(工 => 工.name).sort())
const 系统 = 请 => { const [头] = 请.options.messages; assert.equal(头.role, 'system'); return JSON.stringify(头.content) }
let 号 = 0
const 调 = (name, args) => ({ type: 'tool-call', id: sdk['dsh-llm'].ToolCallId(`call-${++号}`), name, arguments: JSON.stringify(args) })

test('真 dsh：从装着三页的节点的会话分叉问，和它看同一份 context（系统、工具、前缀都一样），选中的接在进来的话后面；判完不进它的对话；下一轮还选它不再插；普通节点不问', async t => {
  const { 节们, 节点请求, 判过 } = await 起(t)

  节们.N1.followup(说('开工'))
  await 等(() => 节点请求.length === 1 && 节们.N1.status === 'idle', 'N1 没跑完第一轮')
  assert.equal(判过.length, 1)
  const [判一] = 判过, [N一] = 节点请求
  assert.equal(判一.谁, 'N1', '分叉里有 N1 的开场')
  assert.match(文(判一), /N1[\s\S]*开工[\s\S]*下一步应该做什么？[\s\S]*1\. Vision：[\s\S]*2\. Ground：[\s\S]*3\. Dialogue：[\s\S]*只回答一个选项的序号/)
  assert.equal(系统(判一), 系统(N一), '系统提示一样')
  assert.equal(工具名(判一), 工具名(N一), '工具一样')
  for (const 名 of ['assign', 'deliver', 'open_node', 'set_charter']) assert.ok(!JSON.parse(工具名(N一)).includes(名), `内核的 ${名} 撤了`)
  assert.ok(!JSON.parse(工具名(N一)).includes('hand_back'), 'hand_back 11-25 撤了：一段做完自然停下，下一轮开头再挑')
  assert.equal(N一.谁, 'N1')
  assert.ok(文(N一).indexOf(对现实) > 文(N一).indexOf('开工'), '选中的那一个接在进来的话后面')
  assert.ok(!文(N一).includes('下一步应该做什么'), '判完不进它的对话')
  const 插的 = 节们.N1.session.ownEvents().filter(e => e.type === 'user/message' && e.data?.source?.kind === 'plugin:blueprint-selector')
  assert.equal(插的.length, 1)
  assert.equal(插的[0].data.source.应对, 'ground', '来源带应对名，对话页认它画线')
  assert.match(插的[0].data.content[0].text, /^# Ground[\s\S]*\n\n这是你现在这一段：Ground。/, '正文后面接段尾')

  节们.N1.followup(说('接着'))
  await 等(() => 节点请求.length === 2 && 节们.N1.status === 'idle', 'N1 没跑完第二轮')
  assert.equal(判过.length, 2, '每一轮开头问一次')
  const 判二 = 判过[1], N二 = 节点请求[1]
  // 这一轮还选它：节点这边什么都不加（11-26 撤了【还在】）：前缀比到「接着」之前那一条。
  assert.equal(除去末句(判二), JSON.stringify(N二.options.messages.slice(0, -1)), '分叉的前缀就是 N1 这一轮的前缀（命中缓存）')
  assert.match(JSON.stringify(判二.options.messages.at(-1)), /接着[\s\S]*下一步应该做什么？/)
  assert.equal(次数(文(N二), 对现实), 1, '还选它：不再插整页，对话里还是那一份')
  assert.ok(!文(N二).includes('你还在'), '还选它：不插提醒（11-26 撤了）')
  assert.ok(!节们.N1.session.ownEvents().some(e => JSON.stringify(e).includes('下一步应该做什么')), 'N1 的转录里没有判的那一次')

  节们.N2.followup(说('画一张地图'))
  await 等(() => 节点请求.length === 3 && 节们.N2.status === 'idle', 'N2 没跑完')
  assert.equal(节点请求[2].谁, 'N2')
  assert.equal(判过.length, 2, 'N2 没装选择页，不问')
})

test('真 dsh：分叉不思考（off）、会话头 delegationDepth 1（workspace-changes 不给它拍快照）；写出序号就放节点走，不等分叉那一轮停下；判完在后台停下、dispose', async t => {
  const 分叉停 = []
  const { ctx, 节们, 节点请求, 判过 } = await 起(t, {
    节点思考: 'high',
    // 学 workspace-changes：一轮要停时等它拍完快照。这里给分叉那一轮停下拖 3 秒，节点不该等它。
    摆ctx: ctx => ctx.on('agent/turn-stopping', async ({ agent }) => {
      if (!String(agent.session.id).startsWith('selector-')) return
      分叉停.push(agent.session.header.delegationDepth)
      await new Promise(好 => setTimeout(好, 3000))
    }),
  })
  const 起时 = Date.now()
  节们.N1.followup(说('开工'))
  await 等(() => 节点请求.length === 1, 'N1 没发出请求')
  const 用时 = Date.now() - 起时
  assert.ok(用时 < 2000, `节点没等分叉那一轮停下（用了 ${用时} 毫秒）`)
  assert.equal(判过[0].options.reasoningEffort, 'off', '分叉不思考（用户 11-14：「salience不要低思考，直接不思考」）')
  assert.equal(节点请求[0].options.reasoningEffort, 'high', '节点自己照旧')
  await 等(() => 分叉停.length === 1, '分叉那一轮没停')
  assert.deepEqual(分叉停, [1], '分叉的会话头 delegationDepth 是 1')
  await 等(() => ![...ctx.root.agents.list?.() ?? []].some(a => String(a.session?.id ?? a.id ?? a).startsWith('selector-')) && 节们.N1.status === 'idle', '分叉没收拾掉', 8000)
})

test('删分叉存档：只删存档服务算出来、最后一级正好是这个分叉号的会话目录，连投影缓存那一份；别的不碰', async t => {
  const { mkdir, writeFile } = await import('node:fs/promises')
  const { existsSync } = await import('node:fs')
  const { 删分叉存档 } = await import('./src/影子.js')
  const 根 = await mkdtemp(join(tmpdir(), 'bp-selector-rm-'))
  t.after(() => rm(根, { recursive: true, force: true }))
  const 号 = 'selector-1234', 会话目录 = join(根, 'sessions', '--proj--', 号), 缓存 = join(根, 'storages', 'session_projcache', 'sessions')
  await mkdir(会话目录, { recursive: true }); await mkdir(缓存, { recursive: true })
  await writeFile(join(会话目录, 'log.v4.jsonl'), '{}'); await writeFile(join(缓存, `${号}.json`), '{}'); await writeFile(join(缓存, 'session-x.json'), '{}')
  const 存 = { locate: 头 => ({ path: join(根, 'sessions', '--proj--', 头.id, 'log.v4.jsonl') }) }
  const ctx = { root: { get: 名 => (名 === 'sessionPersistence' ? 存 : undefined) } }
  await 删分叉存档(ctx, 'session-x', { id: 'session-x' })
  assert.ok(existsSync(join(缓存, 'session-x.json')), '不是分叉的不删')
  await 删分叉存档({ root: { get: () => ({ locate: () => ({ path: join(根, 'sessions', '--proj--', 'session-y', 'log.v4.jsonl') }) }) } }, 号, { id: 号 })
  assert.ok(existsSync(会话目录), '路径的最后一级对不上号，不删')
  await 删分叉存档(ctx, 号, { id: 号 })
  assert.ok(!existsSync(会话目录), '分叉的会话目录删了')
  assert.ok(!existsSync(join(缓存, `${号}.json`)), '投影缓存那一份删了')
  assert.ok(existsSync(join(缓存, 'session-x.json')), '别的缓存不碰')
})
