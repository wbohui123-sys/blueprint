import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, utimes, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { Context } from '@deepseek-ai/cordis'
import llm, { LlmAdapter, createUserMessage } from '@deepseek-ai/dsh-llm'
import sessions from '@deepseek-ai/dsh-session'
import projections from '@deepseek-ai/dsh-session-projection'
import jsonl from '@deepseek-ai/dsh-session-persistence-jsonl'
import tools from '@deepseek-ai/dsh-tools'
import agents from '@deepseek-ai/dsh-agent'
import agentLoop from '@deepseek-ai/dsh-agent-loop'
import prompts from '@deepseek-ai/dsh-system-prompt'
import typert from '@deepseek-ai/dsh-typert-registry'
import { 导入来源列表, 外部会话列表, 读外部会话 } from './src/外部会话导入.js'
import { 创建导入环境, DSH对话消息, DSH对话设置 } from './src/本机会话来源.js'
import { 外部run过程 } from './src/外部run视图.js'
import { 树Of } from './src/新名册.js'
import { 对话记录相对 } from '../defaults/src/外部agent/Codex会话.js'
import { 节点动作, 平台HTTP } from './src/平台入口.js'
import { 子代理HTTP } from './src/子代理.js'
import { 会话服务 } from '../host/src/会话.js'
import { 接上 } from '../host/src/启停.js'
import { 创建Agent默认设置 } from '../defaults/src/外部agent/默认设置.js'
import { 开信息库, 关信息库, 开节点, 节点们, 节点Of, 记会话, 记项目信息 } from '../defaults/src/内核/index.js'
import { 开场段 } from '../defaults/src/看得到.js'

const id = 'a823aa72-e1da-47ab-ae9d-42398a01ccd4'

test('自动识别本机安装和曾使用的 Agent，读取原生与 Blueprint 保存的会话', async t => {
  const 家 = await mkdtemp(join(tmpdir(), 'blueprint-local-agent-import-'))
  const 项目 = join(家, '旧项目'), Pi目录 = join(家, 'Pi历史'), Kimi目录 = join(家, 'Kimi历史')
  await mkdir(项目, { recursive: true })
  t.after(async () => { 关信息库(项目); await rm(家, { recursive: true, force: true }) })
  const 库 = 开信息库(项目, { 新建: true })
  const 旧文件 = async (文件, 条们) => {
    await mkdir(dirname(文件), { recursive: true })
    await writeFile(文件, 条们.map(项 => JSON.stringify(项)).join('\n') + '\n')
  }
  for (const [类型, 谁] of [['antigravity', 'antigravity'], ['minimax-code', 'miniMaxCode'], ['grok', 'grok']]) {
    const 编号 = 开节点(库, { 类型, 名字: `${谁} 的项目对话` })
    const 文件 = join(项目, 对话记录相对(编号))
    const 内容 = [{ 类: '话', 谁: '你', 文: '继续整理资料' }, { 类: '话', 谁, 文: '这一轮的答案' },
      { 类: '话', 谁: '系统', 文: '内部记录' }, { 类: '命令', 谁, 文: '工具记录' },
      { 类: '结束', 状态: 'completed', model: `${谁}-model`, effort: 'high' }]
    await 旧文件(文件, 内容)
    if (谁 === 'grok') await 旧文件(join(dirname(文件), '对话-grok-history.jsonl'), 内容)
  }
  const 时间 = Date.now()
  await 旧文件(join(Pi目录, '项目', '会话.jsonl'), [
    { type: 'session', id: 'pi-thread', cwd: 项目, timestamp: 时间 },
    { type: 'message', id: 'user', parentId: null, message: { role: 'user', content: 'Pi 的旧问题' } },
    { type: 'message', id: 'old', parentId: 'user', message: { role: 'assistant', content: '未选中的旧分支' } },
    { type: 'message', id: 'new', parentId: 'user', message: { role: 'assistant', provider: 'deepseek', model: 'deepseek-old', thinkingLevel: 'low', content: [{ type: 'text', text: 'Pi 的当前分支' }] } },
    { type: 'model_change', id: 'model', parentId: 'new', provider: 'deepseek', modelId: 'deepseek-v4-pro' },
    { type: 'thinking_level_change', id: 'effort', parentId: 'model', thinkingLevel: 'medium' },
    { type: 'session_info', id: 'name', parentId: 'effort', name: 'Pi 历史标题' },
  ])
  const Kimi会话 = join(Kimi目录, 'wd_project', 'session_kimi-thread')
  await 旧文件(join(Kimi会话, 'state.json'), [{ id: 'kimi-thread', cwd: 项目, title: 'Kimi 历史标题', updatedAt: 时间 }])
  await 旧文件(join(Kimi会话, 'agents', 'main', 'wire.jsonl'), [
    { type: 'turn.prompt', origin: { kind: 'user' }, input: [{ type: 'text', text: 'Kimi 的旧问题' }], time: 时间 },
    { type: 'context.append_message', message: { role: 'user', content: '注入的内部内容' }, time: 时间 },
    { type: 'context.append_message', message: { role: 'assistant', content: [{ type: 'text', text: 'Kimi 的旧答案' }] }, time: 时间 },
  ])
  const Kimi日志 = join(Kimi会话, 'logs', 'kimi-code.log')
  await mkdir(dirname(Kimi日志), { recursive: true })
  await writeFile(Kimi日志, '2026-12-13T08:19:14.080Z INFO  llm config  turnStep=0.1 provider=openai model=kimi-for-coding modelAlias=kimi-code/kimi-for-coding thinkingEffort=max toolCount=1\n')
  const DSH = { id: 'session-old-dsh', title: 'DSH 历史标题', cwd: 项目, at: 时间 }
  const DSH消息 = DSH对话消息([
    { type: 'user/message', time: 时间, data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'DSH 的旧问题' }] } },
    { type: 'user/message', time: 时间, data: { source: { kind: 'subagent-settled' }, content: [{ type: 'text', text: '队员回报' }] } },
    { type: 'assistant/message', time: 时间, data: { message: { content: [{ type: 'text', text: 'DSH 的旧答案' }] } } },
  ])
  const 环境 = 创建导入环境({ 项目根们: async () => [项目], Pi目录, Kimi目录, 已安装: key => key === 'miniMaxCode',
    列出DSH: async () => [DSH], 读取DSH: async () => ({ ...DSH, 消息们: DSH消息 }) })
  const 来源 = (await 导入来源列表(环境)).filter(项 => !['codex', 'claudeCode'].includes(项.key))
  assert.deepEqual(来源.map(项 => [项.key, 项.范围]), [
    ['dsh', 'dsh'], ['antigravity', 'blueprint'], ['pi', 'local-and-blueprint'],
    ['kimiCode', 'local-and-blueprint'], ['miniMaxCode', 'blueprint'], ['grok', 'blueprint'],
  ])
  for (const [key, 搜索, 文本] of [
    ['dsh', 'DSH 历史', ['DSH 的旧问题', 'DSH 的旧答案']],
    ['pi', 'Pi 历史', ['Pi 的旧问题', 'Pi 的当前分支']],
    ['kimiCode', 'Kimi 历史', ['Kimi 的旧问题', 'Kimi 的旧答案']],
    ['antigravity', '旧项目', ['继续整理资料', '这一轮的答案']],
    ['miniMaxCode', '旧项目', ['继续整理资料', '这一轮的答案']],
    ['grok', '旧项目', ['继续整理资料', '这一轮的答案']],
  ]) {
    const { 会话们 } = await 外部会话列表(key, 0, 搜索, 环境)
    assert.equal(会话们.length, key === 'grok' ? 2 : 1)
    for (const 条 of 会话们) assert.deepEqual((await 读外部会话(key, 条.id, 环境)).消息们.map(项 => 项.text), 文本)
  }
  const 只安装 = 创建导入环境({ Pi目录: join(家, '无Pi历史'), Kimi目录: join(家, '无Kimi历史'), 已安装: key => key === 'miniMaxCode' })
  assert.ok((await 导入来源列表(只安装)).some(项 => 项.key === 'miniMaxCode'))
  assert.deepEqual(await 外部会话列表('miniMaxCode', 0, '', 只安装), { 会话们: [], 更多: false })
  assert.ok(!(await 导入来源列表(创建导入环境({ Pi目录: join(家, '无Pi历史'), Kimi目录: join(家, '无Kimi历史'), 已安装: () => false })))
    .some(项 => ['pi', 'grok', 'miniMaxCode'].includes(项.key)))
  const API = 平台HTTP((res, code, body) => Object.assign(res, { code, body }), {
    projectRootOf: async ({ 项目: 路 }) => { assert.equal(路, 项目); return 项目 },
    项目根们: async () => [项目], 列出DSH: 环境.列出DSH, 读取DSH: 环境.读取DSH,
  })
  const 调 = async (query, 目标 = 项目) => {
    const res = {}
    await API({ method: 'GET', headers: {}, url: '/studio/api/platform?' + new URLSearchParams({ 项目: 目标, ...query }) }, res)
    assert.equal(res.code, 200)
    return res.body.value
  }
  assert.ok((await 调({ 导入来源: '1' })).some(项 => 项.key === 'dsh'))
  assert.deepEqual((await 调({ 外部会话: 'grok', 搜索: '旧项目' })).会话们.map(项 => 项.title), ['grok 的项目对话', 'grok 的项目对话'])
  assert.equal((await 调({ 加节点: '1' }, '')).导入会话, true)
  assert.ok((await 调({ 导入来源: '1' }, '')).some(项 => 项.key === 'dsh'))
  assert.deepEqual((await 调({ 外部会话: 'dsh' }, '')).会话们, [DSH])
  const { 会话们: [旧对话] } = await 调({ 外部会话: 'antigravity' })
  assert.deepEqual(await 调({ 外部会话: 'antigravity', 预览导入会话: 旧对话.id }), {
    agent: 'Google Antigravity', model: 'antigravity-model', effort: 'high',
  })
  const 跨域 = {}
  await API({ method: 'GET', headers: { host: 'localhost', origin: 'http://other.test' }, url: '/studio/api/platform?导入来源=1' }, 跨域)
  assert.equal(跨域.code, 400)
  for (const [来源, 类型, model, effort] of [
    ['pi', 'pi', 'deepseek/deepseek-v4-pro', 'medium'], ['kimiCode', 'kimi-code', 'kimi-code/kimi-for-coding', 'max'],
    ['antigravity', 'antigravity', 'antigravity-model', 'high'], ['miniMaxCode', 'minimax-code', 'miniMaxCode-model', 'high'],
    ['grok', 'grok', 'grok-model', 'high'],
  ]) {
    const { 会话们: [会话] } = await 外部会话列表(来源, 0, '', 环境)
    const 导入 = await 节点动作(项目, { 动作: '导入外部会话', 来源, id: 会话.id }, { 导入环境: 环境 })
    assert.equal(导入.类型, 类型)
    assert.deepEqual(节点Of(库, 导入.编号).外部?.模型, model ? { model, effort } : undefined)
  }
})

test('Codex 分页前排除审查和队员会话，无标题时用用户首句', async t => {
  const 家 = await mkdtemp(join(tmpdir(), 'blueprint-import-codex-titles-'))
  const 旧家 = process.env.CODEX_HOME
  process.env.CODEX_HOME = 家
  t.after(async () => {
    if (旧家 === undefined) delete process.env.CODEX_HOME
    else process.env.CODEX_HOME = 旧家
    await rm(家, { recursive: true, force: true })
  })
  const 记录 = join(家, 'sessions', '2026', '12', '13')
  await mkdir(记录, { recursive: true })
  const 日期 = '2026-12-13T12:00:00Z'
  const 编号 = i => `a823aa72-e1da-47ab-ae9d-${String(i).padStart(12, '0')}`
  const 普通条目 = Array.from({ length: 41 }, (_, i) => ({
    id: 编号(i), thread_source: 'user', source: 'vscode', thread_name: i === 40 ? '' : i === 39 ? 'Guardian review' : `用户会话 ${String(i).padStart(2, '0')}`,
  }))
  const 审查 = { id: 编号(41), thread_source: 'guardian_review', source: { subagent: { other: 'guardian_review' } }, thread_name: 'Guardian review' }
  const 旧审查 = { id: 编号(42), source: { subagent: 'review' }, thread_name: '旧审查' }
  const 队员 = { id: 编号(43), thread_source: 'subagent', thread_name: '队员任务' }
  const 条目 = [...普通条目, 审查, 旧审查, 队员]
  await writeFile(join(家, 'session_index.jsonl'), 条目.filter(项 => 项.thread_name)
    .map(({ id, thread_name }) => JSON.stringify({ id, thread_name, updated_at: 日期 })).join('\n') + '\n')
  await Promise.all(条目.map(({ thread_name, ...payload }, i) => writeFile(
    join(记录, `rollout-2026-12-13T12-00-${String(i).padStart(2, '0')}-${payload.id}.jsonl`),
    [ { type: 'session_meta', payload: { ...payload, cwd: '/old/project' } },
      { type: 'response_item', payload: { type: 'message', role: 'user', content: '# AGENTS.md instructions\n项目设置' } },
      { type: 'event_msg', payload: { type: 'user_message', message: '整理上海资料\n 做成清单' } },
    ].map(项 => JSON.stringify({ timestamp: 日期, ...项 })).join('\n') + '\n',
  )))
  const 首页 = await 外部会话列表('codex', 0)
  assert.equal(首页.更多, true)
  assert.deepEqual(首页.会话们.map(项 => 项.id), 普通条目.slice(1).reverse().map(项 => 项.id))
  assert.deepEqual(首页.会话们.slice(0, 2).map(项 => 项.title), ['整理上海资料 做成清单', 'Guardian review'])
  const 后页 = await 外部会话列表('codex', 1)
  assert.equal(后页.更多, false)
  assert.deepEqual(后页.会话们.map(项 => 项.id), [编号(0)])
  const 搜索 = await 外部会话列表('codex', 0, '会话 ００ /OLD')
  assert.deepEqual(搜索.会话们.map(项 => 项.id), [编号(0)])
  assert.equal((await 外部会话列表('codex', 0, '整理上海')).会话们[0]?.id, 编号(40))
  assert.deepEqual((await 外部会话列表('codex', 0, 'Guardian review')).会话们.map(项 => 项.id), [编号(39)])
  assert.deepEqual((await 外部会话列表('codex', 1, '/old')).会话们.map(项 => 项.id), [编号(0)])
  assert.equal((await 读外部会话('codex', 编号(40))).标题, '整理上海资料 做成清单')
  for (const 项 of [审查, 旧审查, 队员]) await assert.rejects(读外部会话('codex', 项.id), /找不到这条外部会话/)
})

test('旧 Codex 会话按原 Agent 与最后一次模型档位导入，对话留在项目里', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'blueprint-import-'))
  t.after(async () => { 关信息库(根); await rm(根, { recursive: true, force: true }) })
  const codex = join(根, 'codex'), 日期 = '2026-11-10T10:00:00.000Z'
  const 旧家 = process.env.CODEX_HOME
  process.env.CODEX_HOME = codex
  t.after(() => { if (旧家 === undefined) delete process.env.CODEX_HOME; else process.env.CODEX_HOME = 旧家 })
  const 记录 = join(codex, 'sessions', '2026', '11', '10')
  await mkdir(记录, { recursive: true })
  await writeFile(join(codex, 'session_index.jsonl'), JSON.stringify({ id, thread_name: '旧任务', updated_at: 日期 }) + '\n')
  await writeFile(join(记录, `rollout-2026-11-10T10-00-00-${id}.jsonl`), [
    ['session_meta', { id, cwd: '/old/project', model_provider: 'openai' }],
    ['turn_context', { model: 'gpt-6.1-sol', effort: 'low' }],
    ['response_item', { type: 'message', role: 'developer', content: '旧系统指令' }],
    ['event_msg', { type: 'user_message', message: '检查现有目录' }],
    ['turn_context', { model: 'gpt-6.2-sol', effort: 'high' }],
    ['event_msg', { type: 'agent_message', message: '已经检查完毕' }],
    ['event_msg', { type: 'user_message', message: '下一轮还没有回答' }, '2026-11-10T10:01:00.000Z'],
  ].map(([type, payload, timestamp = 日期]) => JSON.stringify({ type, timestamp, payload })).join('\n') + '\n')

  assert.deepEqual((await 外部会话列表('codex', 0)).会话们, [{ id, title: '旧任务', cwd: '/old/project', at: Date.parse(日期) }])
  const 库 = 开信息库(根, { 新建: true })
  const 母节点 = 开节点(库, { 名字: '项目已有节点' })
  const 旧导错的 = 开节点(库, { 名字: '之前导错的旧任务' })
  记会话(库, 旧导错的, 'session-legacy')
  记项目信息(库, `导入会话:codex:${id}:${母节点}`, JSON.stringify({ 编号: 旧导错的, 会话: 'session-legacy' }))
  const 动作 = { 动作: '导入外部会话', 来源: 'codex', id, 上一层: 母节点 }
  const API = 平台HTTP((res, code, body) => Object.assign(res, { code, body }), {
    projectRootOf: async () => 根,
    外部状态: async () => ({ 开关: { codex: true, pi: true }, 就绪: { codex: true, pi: true } }),
  })
  const 调 = async 值 => {
    const res = {}
    await API({ method: 'POST', url: '/studio/api/platform', headers: { 'content-type': 'application/json' },
      async *[Symbol.asyncIterator]() { yield JSON.stringify({ 项目: 根, ...值 }) } }, res)
    assert.equal(res.body?.ok, true, JSON.stringify(res.body))
    return res.body.value
  }
  const [第一份, 第二份] = await Promise.all([调(动作), 调(动作)])
  assert.deepEqual(第二份, 第一份)
  assert.equal(第一份.会话, null)
  assert.equal(第一份.类型, 'codex')
  assert.equal(节点们(库).length, 3)
  assert.equal(节点Of(库, 旧导错的).会话, 'session-legacy')
  assert.equal(节点Of(库, 第一份.编号).上一层, 母节点)
  const 选模型 = { model: 'gpt-6.2-sol', effort: 'high' }
  const 节 = 树Of(根).节点们[第一份.编号]
  assert.deepEqual(节.外部模型, 选模型)
  assert.equal(节.状态, '交了')
  const 另一个 = await 调({ ...动作, 上一层: null })
  assert.notEqual(另一个.编号, 第一份.编号)
  assert.equal(节点Of(库, 另一个.编号).上一层, null)
  关信息库(根)
  assert.deepEqual((await 外部run过程(根, 第一份.编号)).选模型, 选模型)
  const 记录们 = (await 调({ 动作: 'Codex对话', 编号: 第一份.编号 })).条们
  assert.deepEqual(记录们.map(({ 谁, 文 }) => [谁, 文]), [['你', '检查现有目录'], ['codex', '已经检查完毕'], ['你', '下一轮还没有回答']])
  assert.match(开场段(根, 第一份.编号), /用户\n> 检查现有目录[\s\S]*助手\n> 已经检查完毕/)

  const 预览 = {}
  await API({ method: 'GET', headers: {}, url: '/studio/api/platform?' + new URLSearchParams({ 分支来源: 第一份.编号 }) }, 预览)
  assert.deepEqual(预览.body.value, { 可继承: true, 源会话: null, 时间: Date.parse(日期), 截至: 日期 })
  const 新建 = { 动作: '新建对话分支', 上一层: 第一份.编号, 截至: 预览.body.value.截至 }
  const 同源 = await 调({ ...新建, 类型: 'codex' })
  const 换Agent = await 调({ ...新建, 类型: 'pi', 外部模型: { model: 'vendor/model' } })
  assert.deepEqual([同源.名字, 换Agent.名字], ['旧任务分支1', '旧任务分支2'])
  const 重开库 = 开信息库(根)
  assert.deepEqual(节点Of(重开库, 同源.编号).外部, { 模型: 选模型 })
  assert.deepEqual(节点Of(重开库, 换Agent.编号).外部, { 模型: { model: 'vendor/model', effort: '' } })
  for (const 子 of [同源, 换Agent]) {
    assert.equal(子.继承了, true)
    const 开场 = 开场段(根, 子.编号)
    assert.equal(开场.split('已经检查完毕').length, 2, '已导入的回答只继承一份')
    assert.doesNotMatch(开场, /下一轮还没有回答/)
  }
  assert.deepEqual((await 调({ 动作: 'Codex对话', 编号: 第一份.编号 })).条们, 记录们)
})

test('旧 DSH 会话保留模型档位和原有角色，冷重开后可以续聊', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'blueprint-import-dsh-'))
  t.after(async () => { 关信息库(根); await rm(根, { recursive: true, force: true }) })
  const at = Date.parse('2026-11-10T10:00:00.000Z')
  const 模型 = { provider: 'offline-import', model: 'fixture', reasoningEffort: 'high' }
  const 事件们 = [
    { type: 'model/selection', data: 模型 },
    { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '检查现有目录' }] }, time: at },
    { type: 'assistant/message', data: { message: { source: 模型, content: [{ type: 'text', text: '已经检查完毕' }] } }, time: at },
  ]
  const 消息们 = DSH对话消息(事件们)
  const 导入环境 = 创建导入环境({ 读取DSH: async () => ({ id, at, title: '旧任务', cwd: '/old/project', 消息们, 设置: DSH对话设置(事件们, 消息们) }) })
  const 请求们 = []
  class 离线 extends LlmAdapter {
    async resolveModel(provider, model) { return { provider, id: model, name: model, reasoning: { efforts: [{ id: 'high', name: 'High' }], defaultEffort: 'high' } } }
    async *stream(request) {
      请求们.push(request)
      yield { type: 'block-start', index: 0, blockType: 'text' }
      yield { type: 'block-end', index: 0, block: { type: 'text', text: '续聊完成' } }
      yield { type: 'finish', reason: { kind: 'stop' } }
    }
  }
  async function 启动() {
    const ctx = new Context()
    for (const plugin of [llm, sessions, projections, tools, agents, prompts, typert]) await ctx.plugin(plugin)
    await ctx.plugin(jsonl, { root: join(根, 'dsh-sessions') })
    await ctx.plugin(agentLoop, { agents: [] })
    ctx.llm.registerAdapter(['offline-import'], new 离线())
    return ctx
  }
  const 库 = 开信息库(根, { 新建: true })
  const 母节点 = 开节点(库, { 名字: '项目已有节点' })
  记项目信息(库, '模型', JSON.stringify({ provider: 'offline-import', model: '不同的项目默认值' }))
  const 初次 = await 启动()
  const 摘 = 接上({ 会话: 会话服务(初次) })
  let 导入
  try {
    const 动作 = { 动作: '导入外部会话', 来源: 'dsh', id, 上一层: 母节点 }
    const [第一份, 第二份] = await Promise.all([节点动作(根, 动作, { 导入环境 }), 节点动作(根, 动作, { 导入环境 })])
    导入 = 第一份
    assert.deepEqual(第二份, 第一份)
    assert.equal(节点们(库).length, 2)
    assert.equal(节点们(库).find(项 => 项.编号 === 导入.编号).上一层, 母节点)
    assert.equal(初次.agents.get(导入.会话).status, 'idle')
    assert.deepEqual(树Of(根).节点们[导入.编号].模型, 模型)
    const 顶层 = await 节点动作(根, { ...动作, 上一层: null }, { 导入环境 })
    assert.notEqual(顶层.会话, 导入.会话)
    assert.equal(节点们(库).find(项 => 项.编号 === 顶层.编号).上一层, null)
    assert.equal(请求们.length, 0)
  } finally { 摘(); await 初次.fiber.dispose() }

  const 重开 = await 启动()
  try {
    const { agent } = await 重开.agents.resume({ resumeSessionId: 导入.会话,
      agentOptions: { provider: 'offline-import', model: 'fixture' } })
    assert.equal(agent.session.header.cwd, 根)
    agent.followup(createUserMessage({ content: [{ type: 'text', text: '继续收尾' }], source: { kind: 'user' } }))
    await agent.whenIdle()
    assert.equal(请求们.length, 1, JSON.stringify(agent.session.ownEvents().slice(-5)))
    assert.deepEqual(请求们[0].messages.filter(m => m.role === 'user' || m.role === 'assistant')
      .map(m => [m.role, m.content[0].text]), [
      ['user', '检查现有目录'], ['assistant', '已经检查完毕'], ['user', '继续收尾'],
    ])
    assert.ok(agent.session.ownEvents().some(e => e.type === 'turn/end' && e.data.turn === 2))
  } finally { await 重开.fiber.dispose() }
})

test('Claude Code 通过本地 SDK 列出并读取逐轮文字', async t => {
  const 夹 = await mkdtemp(join(tmpdir(), 'blueprint-import-claude-'))
  const 旧家 = process.env.CLAUDE_CONFIG_DIR
  process.env.CLAUDE_CONFIG_DIR = 夹
  t.after(async () => {
    if (旧家 === undefined) delete process.env.CLAUDE_CONFIG_DIR; else process.env.CLAUDE_CONFIG_DIR = 旧家
    await rm(夹, { recursive: true, force: true })
  })
  const cwd = '/old/project', 目录 = join(夹, 'projects', '-old-project')
  await mkdir(目录, { recursive: true })
  const user = '4c0c286d-3d4b-4535-9872-21a6a8d22c71'
  const assistant = 'ad654794-dc0a-4c97-a1c8-72458f50d95c'
  const 共 = { sessionId: id, cwd, timestamp: '2026-11-10T10:00:00.000Z', version: '2.0.0' }
  const 目标文件 = join(目录, id + '.jsonl')
  await writeFile(目标文件, [
    { ...共, type: 'user', uuid: user, parentUuid: null,
      message: { role: 'user', content: [{ type: 'text', text: 'Claude 旧问题' }] } },
    { ...共, type: 'assistant', uuid: assistant, parentUuid: user, effort: 'high', perTurnEffort: 'max',
      message: { role: 'assistant', model: 'claude-test', content: [{ type: 'text', text: 'Claude 旧答案' }] } },
  ].map(row => JSON.stringify(row)).join('\n') + '\n')
  assert.equal((await 外部会话列表('claudeCode', 0)).会话们[0]?.id, id)
  const 结果 = await 读外部会话('claudeCode', id)
  assert.deepEqual(结果.消息们.map(({ role, text }) => [role, text]), [
    ['user', 'Claude 旧问题'], ['assistant', 'Claude 旧答案'],
  ])
  assert.deepEqual(结果.设置, { model: 'claude-test', effort: 'max' })
  const 库 = 开信息库(夹, { 新建: true })
  t.after(() => 关信息库(夹))
  const 导入 = await 节点动作(夹, { 动作: '导入外部会话', 来源: 'claudeCode', id })
  assert.equal(导入.类型, 'claude-code')
  assert.deepEqual(节点Of(库, 导入.编号).外部.模型, 结果.设置)
  const 条们 = (await 节点动作(夹, { 动作: 'Codex对话', 编号: 导入.编号 })).条们
  assert.deepEqual(条们.map(条 => 条.谁), ['你', 'claude'])
  await utimes(目标文件, new Date(共.timestamp), new Date(共.timestamp))
  await Promise.all(Array.from({ length: 40 }, (_, i) => {
    const sessionId = `a823aa72-e1da-47ab-ae9d-${String(i).padStart(12, '0')}`
    const 条 = { ...共, sessionId, timestamp: '2026-11-11T10:00:00.000Z', type: 'user', uuid: user, parentUuid: null,
      message: { role: 'user', content: [{ type: 'text', text: `更新项目 ${i}` }] } }
    return writeFile(join(目录, sessionId + '.jsonl'), JSON.stringify(条) + '\n')
  }))
  assert.ok((await 外部会话列表('claudeCode', 0)).会话们.every(项 => 项.id !== id))
  const 搜索 = await 外部会话列表('claudeCode', 0, 'claude 旧问题')
  assert.deepEqual(搜索.会话们.map(项 => 项.id), [id])
})

test('单独关闭 Codex 的共享，已有 Codex 进程被拦截，Claude Code 仍可使用工具', async t => {
  const 夹 = await mkdtemp(join(tmpdir(), 'blueprint-share-tools-'))
  t.after(() => { 关信息库(夹); return rm(夹, { recursive: true, force: true }) })
  const 库 = 开信息库(夹, { 新建: true })
  const Codex = 开节点(库, { 名字: 'Codex', 类型: 'codex' })
  const Claude = 开节点(库, { 名字: 'Claude Code', 类型: 'claude-code' })
  const 设置 = 创建Agent默认设置(夹)
  assert.equal(设置.readSync().共享能力.codex, true)
  const json = (res, code, body) => Object.assign(res, { code, body })
  const switchAPI = 子代理HTTP(json, { 默认设置: 设置, 测试记录路径: join(夹, '测试.json') })
  const 保存 = {}
  await switchAPI({ method: 'POST', headers: { 'content-type': 'application/json' },
    async *[Symbol.asyncIterator]() { yield JSON.stringify({ key: '共享能力', agent: 'codex', on: false }) } }, 保存, '/api/subagents/switch')
  assert.equal(保存.body.value.共享能力.codex, false)
  await 设置.write({ 偏好: { dsh: '保留这个偏好' } })
  const 重新读 = 创建Agent默认设置(夹)
  assert.equal(重新读.readSync().共享能力.codex, false)
  assert.equal(重新读.readSync().共享能力.claudeCode, true)
  assert.equal(重新读.readSync().开关.dsh, true)
  const api = 平台HTTP(json, {
    projectRootOf: async () => 夹, 共享能力Of: () => 重新读.readSync().共享能力,
  })
  for (const 编号 of [Codex, Claude, null]) {
    const 列表 = {}, url = '/studio/api/platform?分工工具=1' + (编号 ? `&编号=${编号}` : '')
    await api({ method: 'GET', url }, 列表)
    assert.equal(列表.code, 200)
    assert.equal(列表.body.value.共享 === false, 编号 !== Claude)
  }
  for (const 动作 of ['递纸条', '摆方案', '媒体目录', '媒体调用']) {
    for (const 编号 of [Codex, Claude]) {
      const 结果 = {}
      await api({ method: 'POST', async *[Symbol.asyncIterator]() { yield Buffer.from(JSON.stringify({ 动作, 项目: 夹, 编号 })) } }, 结果)
      assert.equal(结果.code === 403, 编号 === Codex)
    }
  }
  await writeFile(join(夹, 'Agent默认设置.json'), JSON.stringify({ version: 1, 设置: { 共享能力: false } }))
  assert.ok(Object.values(重新读.readSync().共享能力).every(value => value === false), '旧的总开关关闭时各 Agent 都继承关闭')
})
