// 用真实 dsh 循环和离线模型验证旧节点的提示词升级。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as 宿主 from './src/节点插件.js'
import { 框架夹, 确保框架 } from './src/框架.js'
import { 开信息库, 关信息库, 开节点, 记会话, 节点Of, 设节点模型, 写节点文件, 记项目信息 } from '../defaults/src/内核/index.js'

/** 给 N1 放旧选择页段（测试自己的）。 */
async function 放旧选择页(根, 范夹 = 'N1') {
  确保框架(根)
  for (const [序, 名, 题] of [['10', 'vision', 'Vision'], ['20', 'ground', 'Ground'], ['30', 'dialogue', 'Dialogue']]) {
    const 夹 = join(框架夹(根), 范夹, '轮前', `${序}-${名}`)
    await mkdir(夹, { recursive: true })
    await writeFile(join(夹, 'PLUGIN.md'), `---\nname: ${名}\ntitle: ${题}\nsummary: 测试的一段\nversion: 1\nprotocol: 1\nhooks:\n  - when: tactic\n    text: 页.md\n    cue: ${题} 的时候\n---\n`)
    await writeFile(join(夹, '页.md'), `<!-- 注释 -->\n# ${题}\n\n这一段做 ${题}。`)
  }
}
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

async function 起(t) {
  const 根 = await mkdtemp(join(tmpdir(), 'bp-selector-dsh-'))
  const ctx = new sdk.cordis.Context(), 请求们 = []
  t.after(async () => { await ctx.fiber.dispose(); 关信息库(根); await rm(根, { recursive: true, force: true }) })
  for (const 名 of ['dsh-llm', 'dsh-session', 'dsh-session-projection', 'dsh-system-prompt', 'dsh-tools', 'dsh-agent', 'dsh-typert-registry']) await ctx.plugin(sdk[名].default)
  await ctx.plugin(sdk['dsh-agent-loop'].default, { agents: [] })
  await ctx.plugin(sdk['dsh-goal'].default)
  await ctx.plugin(sdk['dsh-goal-round-driver'])
  class 离线 extends sdk['dsh-llm'].LlmAdapter {
    // 假模型照 DeepSeek 认这几档思考（不认的 dsh 直接报错）。
    async resolveModel(provider, model) { return { provider, id: model, name: model, reasoning: { efforts: ['off', 'low', 'high', 'max'].map(id => ({ id, name: id })), defaultEffort: 'high' } } }
    async *stream(options) {
      请求们.push(options)
      const 块 = { type: 'text', text: '好的' }
      yield { type: 'block-start', index: 0, blockType: 块.type }
      yield { type: 'block-end', index: 0, block: 块 }
      yield { type: 'finish', reason: { kind: 'stop' } }
    }
  }
  ctx.llm.registerAdapter(['selector-fixture'], new 离线())
  await ctx.plugin(宿主)
  const 库 = 开信息库(根, { 新建: true })
  记项目信息(库, '编号到', 0) // N0 当它已经发过：这份测试照旧从 N1 数（11-26 起第一个节点是 N0，内核.test.js 另有一条测它）
  开节点(库, { 类型: '普通', 名字: 'plan', 描述: '画面长什么样' })
  开节点(库, { 类型: '普通', 名字: '地图', 上一层: 'N1' })
  // 模拟磁盘上还没升级过的两个节点。
  const 设旧角色 = 库.prepare('UPDATE "节点" SET "类型" = ?, "专家" = ? WHERE "编号" = ?')
  设旧角色.run('专家', 'plan', 'N1')
  设旧角色.run('专家', 'spark', 'N2')
  写节点文件(根, 'N1', '用户给旧节点写的目标')
  await 放旧选择页(根)
  await 放旧选择页(根, 'N2')
  const 提醒 = join(框架夹(根), 'N1', '轮中', 'old-talk-reminder')
  await mkdir(提醒, { recursive: true })
  await writeFile(join(提醒, 'PLUGIN.md'), '---\nname: talk-reminder\ntitle: 边做边说\nsummary: 旧提示\nversion: 1\nprotocol: 1\nhooks:\n  - when: step\n    text: 提醒.md\n---\n')
  await writeFile(join(提醒, '提醒.md'), '不应再插的旧提醒')
  const 新规则 = join(框架夹(根), 'N1', '节点前', 'new-project-rule')
  await mkdir(新规则, { recursive: true })
  await writeFile(join(新规则, 'PLUGIN.md'), '---\nname: new-project-rule\ntitle: 现行规则\nsummary: 开场规则\nversion: 1\nprotocol: 1\nhooks:\n  - when: start\n    text: 规则.md\n---\n')
  await writeFile(join(新规则, '规则.md'), '现在生效的 Blueprint 规则')
  const 节们 = {}
  for (const 号 of ['N1', 'N2']) {
    const id = sdk['dsh-session'].SessionId(`s-${号}-${根.split('/').at(-1)}`)
    记会话(库, 号, id)
    设节点模型(库, 号, { provider: 'selector-fixture', model: 'offline', reasoningEffort: 'high' })
    节们[号] = (await ctx.agents.create({ sessionId: id, meta: { cwd: 根 }, agentOptions: { provider: 'selector-fixture', model: 'offline', reasoningEffort: 'high' } })).agent
  }
  return { ctx, 根, 库, 节们, 请求们 }
}

test('旧 Plan 和 Spark 按普通节点跑，保留节点内容且不会调用选择机或旧提醒', async t => {
  const { 库, 节们, 请求们 } = await 起(t)
  for (const [编号, 节] of Object.entries(节们)) {
    assert.equal(节点Of(库, 编号).类型, '普通')
    assert.equal(节点Of(库, 编号).专家, null)
    assert.equal(节点Of(库, 编号).会话, 节.session.id)
  }
  assert.equal(节点Of(库, 'N1').名字, '未命名节点')
  assert.equal(节点Of(库, 'N2').名字, '地图')

  节们.N1.followup(说('开工'))
  await 等(() => 请求们.length >= 1 && 节们.N1.status === 'idle')
  assert.equal(请求们.length, 1)
  const 首次 = JSON.stringify(请求们[0].messages)
  assert.match(首次, /未命名节点/)
  assert.match(首次, /Blueprint Prompt.*现在生效的 Blueprint 规则/s)
  assert.match(首次, /节点 Prompt.*用户给旧节点写的目标/s)

  节们.N1.followup(说('继续'))
  await 等(() => 请求们.length >= 2 && 节们.N1.status === 'idle')
  节们.N2.followup(说('画一张地图'))
  await 等(() => 请求们.length >= 3 && 节们.N2.status === 'idle')
  assert.equal(请求们.length, 3)
  assert.doesNotMatch(JSON.stringify(请求们.map(请求 => 请求.messages)), /下一步应该做什么|这一段做 |不应再插的旧提醒/)
  assert.doesNotMatch(JSON.stringify(请求们[2].messages), /现在生效的 Blueprint 规则/)
  const 开场 = 节们.N1.session.ownEvents().filter(事件 => 事件.type === 'user/message' && 事件.data?.source?.form === '节点开场')
  assert.equal(开场.length, 1)
})
