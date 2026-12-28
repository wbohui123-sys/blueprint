import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, utimes, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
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
import { ACP连接 } from '../defaults/src/外部agent/ACP连接.js'
import { 节点动作, 平台HTTP } from './src/平台入口.js'
import { 子代理HTTP } from './src/子代理.js'
import { 会话服务 } from '../host/src/会话.js'
import { 接上 } from '../host/src/启停.js'
import { 创建Agent默认设置 } from '../defaults/src/外部agent/默认设置.js'
import { 开信息库, 关信息库, 开节点, 节点们, 节点Of, 记会话, 记项目信息 } from '../defaults/src/内核/index.js'
import { 开场段 } from '../defaults/src/看得到.js'

const id = 'a823aa72-e1da-47ab-ae9d-42398a01ccd4'

test('七家原生历史共用导入入口，保留问答且不启动新轮次', async t => {
  const 家 = await mkdtemp(join(tmpdir(), 'blueprint-native-agent-import-'))
  const 根 = join(家, '导入目标'), 旧工作区 = join(家, '原工作区')
  const 数据 = join(家, '本机数据'), Qwen运行根 = join(家, 'Qwen 会话')
  await Promise.all([mkdir(根), mkdir(旧工作区)])
  const 库 = 开信息库(根, { 新建: true })
  t.after(async () => { 关信息库(根); await rm(家, { recursive: true, force: true }) })
  const at = '2026-11-14T12:00:00Z', 时 = Date.parse(at)
  const 写记录 = async (文件, 条们) => {
    await mkdir(dirname(文件), { recursive: true })
    await writeFile(文件, 条们.map(条 => JSON.stringify(条)).join('\n') + '\n')
  }
  const text = text => ({ type: 'text', text })
  const 原生行 = (sessionId, type, content, 其他) => ({ sessionId, type, cwd: 旧工作区, timestamp: at, message: { role: type, content }, ...其他 })
  await 写记录(join(家, 'Qoder 配置', 'projects', '旧工作区', 'qoder-history.jsonl'), [
    原生行('qoder-history', 'user', 'Qoder 提问'),
    原生行('qoder-history', 'user', [{ type: 'tool_result', content: '工具结果' }]),
    原生行('qoder-history', 'assistant', [text('Qoder 回复')]),
  ])
  await 写记录(join(家, '.codebuddy', 'projects', '旧工作区', 'codebuddy-history.jsonl'), [
    原生行('codebuddy-history', 'user', 'CodeBuddy 提问'),
    原生行('codebuddy-history', 'assistant', [text('子代理')], { isSidechain: true }),
    原生行('codebuddy-history', 'assistant', [{ type: 'thinking', thinking: '内部推理' }, text('CodeBuddy 回复')]),
  ])
  await 写记录(join(Qwen运行根, 'projects', '旧工作区', 'chats', 'archive', 'qwen-history.jsonl'), [
    原生行('qwen-history', 'user', null, {
      message: { role: 'user', parts: [{ text: 'Qwen 提问' }, { text: '<qwen:user-prompt-submit-context>内部钩子</qwen:user-prompt-submit-context>' }] },
      systemPayload: { displayText: 'Qwen 提问', hookContext: '内部钩子' },
    }),
    原生行('qwen-history', 'user', null, { subtype: 'agent_mention', message: { parts: [{ text: '内部提醒' }] } }),
    原生行('qwen-history', 'assistant', null, { model: 'qwen-example', message: { role: 'model', parts: [{ text: '思考', thought: true }, { text: 'Qwen 回复' }] } }),
  ])
  await 写记录(join(家, '.copilot', 'session-state', 'copilot-history', 'events.jsonl'), [
    { type: 'session.start', data: { sessionId: 'copilot-history', context: { cwd: 旧工作区 }, model: 'example-copilot' } },
    { type: 'user.message', timestamp: at, data: { content: 'Copilot 提问', transformedContent: '注入内容' } },
    { type: 'user.message', data: { content: '技能上下文', source: 'skill-example' } },
    { type: 'assistant.message', data: { content: '子代理回复', parentToolCallId: 'tool-call' } },
    { type: 'assistant.message', timestamp: at, data: { content: 'Copilot 回复' } },
  ])
  const 建会话库 = async (文件, 建) => {
    await mkdir(dirname(文件), { recursive: true })
    const db = new DatabaseSync(文件)
    try { 建(db) } finally { db.close() }
  }
  const Devin库 = join(数据, 'devin', 'cli', 'sessions.db')
  await 建会话库(Devin库, db => {
    db.exec(`CREATE TABLE sessions (id TEXT, title TEXT, working_directory TEXT, model TEXT, created_at INTEGER,
        last_activity_at INTEGER, hidden INTEGER, main_chain_id TEXT);
      CREATE TABLE message_nodes (row_id INTEGER PRIMARY KEY, session_id TEXT, node_id TEXT, parent_node_id TEXT,
        chat_message TEXT, created_at INTEGER);`)
    db.prepare('INSERT INTO sessions VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run('devin-history', 'Devin 历史', 旧工作区, 'devin-example', 时 / 1000, 时 / 1000, 0, '当前回答')
    const 写 = db.prepare('INSERT INTO message_nodes (session_id, node_id, parent_node_id, chat_message, created_at) VALUES (?, ?, ?, ?, ?)')
    const 话 = (id, 母, role, content, metadata) => 写.run('devin-history', id, 母, JSON.stringify({ role, content, metadata }), 时 / 1000)
    话('提问', null, 'user', 'Devin 提问', { is_user_input: true })
    话('旧回答', '提问', 'assistant', '旧分支')
    话('内部', '提问', 'user', '工具注入', { is_user_input: false })
    话('当前回答', '内部', 'assistant', 'Devin 回复')
  })
  const OpenCode库 = join(数据, 'opencode', 'opencode.db')
  await 建会话库(OpenCode库, db => {
    db.exec(`CREATE TABLE session (id TEXT, parent_id TEXT, directory TEXT, title TEXT, time_updated INTEGER);
      CREATE TABLE message (id TEXT, session_id TEXT, time_created INTEGER, data TEXT);
      CREATE TABLE part (id TEXT, message_id TEXT, session_id TEXT, data TEXT);
      CREATE TABLE session_v2 AS SELECT * FROM session WHERE 0;
      CREATE TABLE session_message (id TEXT, session_id TEXT, type TEXT, seq INTEGER, time_created INTEGER, data TEXT);
      CREATE TABLE session_part (message_id TEXT, session_id TEXT, ordinal INTEGER, type TEXT, data TEXT);`)
    db.prepare('INSERT INTO session VALUES (?, NULL, ?, ?, ?)').run('ses_legacy', 旧工作区, 'OpenCode 旧版', 时 - 1)
    db.prepare('INSERT INTO session_v2 VALUES (?, NULL, ?, ?, ?)').run('ses_modern', 旧工作区, 'OpenCode 新版', 时)
    const 旧 = db.prepare('INSERT INTO message VALUES (?, ?, ?, ?)'), 块 = db.prepare('INSERT INTO part VALUES (?, ?, ?, ?)')
    for (const [i, role, 文] of [[1, 'user', 'OpenCode 旧版提问'], [2, 'assistant', 'OpenCode 旧版回复']]) {
      旧.run('message-' + i, 'ses_legacy', 时 + i, JSON.stringify({ role }))
      块.run('part-' + i, 'message-' + i, 'ses_legacy', JSON.stringify(text(文)))
    }
    块.run('工具', 'message-2', 'ses_legacy', JSON.stringify({ type: 'tool' }))
    const 新 = db.prepare('INSERT INTO session_message VALUES (?, ?, ?, ?, ?, ?)')
    新.run('提问', 'ses_modern', 'user', 1, 时, JSON.stringify({ text: 'OpenCode 提问' }))
    新.run('回复', 'ses_modern', 'assistant', 2, 时 + 1, JSON.stringify({ content: [] }))
    db.prepare('INSERT INTO session_part VALUES (?, ?, ?, ?, ?)').run('回复', 'ses_modern', 1, 'text', JSON.stringify({ text: 'OpenCode 回复' }))
  })

  const ACP脚本 = join(家, '历史回放ACP.mjs')
  await writeFile(ACP脚本, `
    import { createInterface } from 'node:readline'
    const [cwd, at] = process.argv.slice(2)
    const 发 = 消息 => console.log(JSON.stringify({ jsonrpc: '2.0', ...消息 }))
    const 更新 = (sessionId, sessionUpdate, messageId, text) => 发({
      method: 'session/update', params: { sessionId, update: { sessionUpdate, messageId, content: { type: 'text', text } } },
    })
    for await (const 行 of createInterface({ input: process.stdin })) {
      const { id, method, params } = JSON.parse(行)
      if (method === 'initialize') {
        发({ id, result: { protocolVersion: 1, agentCapabilities: { loadSession: true, sessionCapabilities: { list: {}, resume: {} } } } })
      } else if (method === 'session/list') {
        const sessionId = params.cursor ? 'trae-second-page' : 'trae-first-page'
        发({ id, result: { sessions: [{ sessionId, cwd, updatedAt: at, title: params.cursor ? 'TRAE 历史' : '其他会话' }], nextCursor: params.cursor ? null : '继续' } })
      } else if (method === 'session/load' && params.sessionId === 'trae-second-page' && params.cwd === cwd && !params.mcpServers.length) {
        更新(params.sessionId, 'user_message_chunk', '提问', 'TRAE 提问')
        更新('different-session', 'user_message_chunk', '意外更新', '别的会话')
        更新(params.sessionId, 'agent_message_chunk', '答复', 'TRAE ')
        更新(params.sessionId, 'agent_thought_chunk', '思考', '内部推理')
        更新(params.sessionId, 'agent_message_chunk', '答复', '回复')
        发({ id, result: {} })
      } else {
        发({ id, error: { code: -32601, message: 'Unexpected request: ' + method } })
      }
    }
  `)
  const 用连接 = async (Agent, 更新, 读取) => {
    assert.equal(Agent.key, 'trae')
    const 连接 = ACP连接({ argv: [process.execPath, ACP脚本, 旧工作区, at], cwd: 家, env: {} }, { 更新 })
    try {
      const { agentCapabilities } = await 连接.请('initialize', { protocolVersion: 1 }, 3000)
      return await 读取(连接, agentCapabilities, 家)
    } finally { await 连接.关() }
  }
  const 环境 = 创建导入环境({ 根, Pi目录: join(家, '无Pi'), Kimi目录: join(家, '无Kimi'),
    项目根们: () => [根], 已安装: key => key === 'trae', 原生选项: {
      主目录: 家, 环境: { XDG_DATA_HOME: 数据, QWEN_RUNTIME_DIR: Qwen运行根, QODER_CONFIG_DIR: join(家, 'Qoder 配置') }, 用连接,
    },
  })
  const 原生们 = [
    ['trae', 'trae', 'TRAE'], ['qoder', 'qoder', 'Qoder'], ['codeBuddy', 'codebuddy', 'CodeBuddy'],
    ['qwenCode', 'qwen-code', 'Qwen'], ['copilot', 'copilot', 'Copilot'], ['devin', 'devin', 'Devin'], ['openCode', 'opencode', 'OpenCode'],
  ]
  const 来源 = new Map((await 导入来源列表(环境)).map(条 => [条.key, 条.范围]))
  for (const [key, 类型, 名] of 原生们) {
    assert.equal(来源.get(key), 'local-and-blueprint')
    const { 会话们: [条] } = await 外部会话列表(key, 0, 名, 环境)
    assert.equal(条.cwd, 旧工作区)
    const 历史 = [名 + ' 提问', 名 + ' 回复']
    assert.deepEqual((await 读外部会话(key, 条.id, 环境)).消息们.map(项 => [项.role, 项.text]), [['user', 历史[0]], ['assistant', 历史[1]]])
    const 加入 = await 节点动作(根, { 动作: '导入外部会话', 来源: key, id: 条.id }, { 导入环境: 环境 })
    assert.equal(加入.类型, 类型)
    assert.equal(加入.会话, null)
    const 本地 = (await readFile(join(根, 对话记录相对(加入.编号)), 'utf8')).trim().split('\n').map(JSON.parse)
    assert.deepEqual(本地.map(条 => 条.文), 历史)
  }
  const { 会话们: [旧版] } = await 外部会话列表('openCode', 0, '旧版', 环境)
  assert.deepEqual((await 读外部会话('openCode', 旧版.id, 环境)).消息们.map(项 => 项.text), ['OpenCode 旧版提问', 'OpenCode 旧版回复'])
})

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
  const 原生选项 = { 主目录: 家, 环境: {} }
  const 环境 = 创建导入环境({ 项目根们: async () => [项目], Pi目录, Kimi目录, 原生选项, 已安装: key => key === 'miniMaxCode',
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
  const 只安装 = 创建导入环境({ Pi目录: join(家, '无Pi历史'), Kimi目录: join(家, '无Kimi历史'), 原生选项, 已安装: key => key === 'miniMaxCode' })
  assert.ok((await 导入来源列表(只安装)).some(项 => 项.key === 'miniMaxCode'))
  assert.deepEqual(await 外部会话列表('miniMaxCode', 0, '', 只安装), { 会话们: [], 更多: false })
  assert.ok(!(await 导入来源列表(创建导入环境({ Pi目录: join(家, '无Pi历史'), Kimi目录: join(家, '无Kimi历史'), 原生选项, 已安装: () => false })))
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
    [ { type: 'session_meta', payload: { ...payload, cwd: i === 39 ? 'D:\\研发 项目\\old\\project' : '/old/project' } },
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
  assert.deepEqual((await 外部会话列表('codex', 0, 'd:/研发 项目/old/project')).会话们.map(项 => 项.id), [编号(39)])
  assert.deepEqual((await 外部会话列表('codex', 1, '/old')).会话们.map(项 => 项.id), [编号(0)])
  assert.equal((await 读外部会话('codex', 编号(40))).标题, '整理上海资料 做成清单')
  for (const 项 of [审查, 旧审查, 队员]) await assert.rejects(读外部会话('codex', 项.id), /找不到这条外部会话/)
})

test('旧 Codex 会话按原 Agent 与最后一次模型档位导入，对话留在项目里', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'Blueprint 对话导入 Codex-'))
  t.after(async () => { 关信息库(根); await rm(根, { recursive: true, force: true }) })
  const codex = join(根, 'codex'), 日期 = '2026-11-10T10:00:00.000Z'
  const 旧家 = process.env.CODEX_HOME
  process.env.CODEX_HOME = codex
  t.after(() => { if (旧家 === undefined) delete process.env.CODEX_HOME; else process.env.CODEX_HOME = 旧家 })
  const 记录 = join(codex, 'sessions', '2026', '11', '10')
  await mkdir(记录, { recursive: true })
  await writeFile(join(codex, 'session_index.jsonl'), JSON.stringify({ id, thread_name: '旧任务', updated_at: 日期 }) + '\n')
  await writeFile(join(记录, `rollout-2026-11-10T10-00-00-${id}.jsonl`), [
    ['session_meta', { id, cwd: 根, model_provider: 'openai' }],
    ['turn_context', { model: 'gpt-6.1-sol', effort: 'low' }],
    ['response_item', { type: 'message', role: 'developer', content: '旧系统指令' }],
    ['event_msg', { type: 'user_message', message: '检查现有目录' }],
    ['turn_context', { model: 'gpt-6.2-sol', effort: 'high' }],
    ['event_msg', { type: 'agent_message', message: '已经检查完毕' }],
    ['event_msg', { type: 'user_message', message: '下一轮还没有回答' }, '2026-11-10T10:01:00.000Z'],
  ].map(([type, payload, timestamp = 日期]) => JSON.stringify({ type, timestamp, payload })).join('\n') + '\n')

  assert.deepEqual((await 外部会话列表('codex', 0)).会话们, [{ id, title: '旧任务', cwd: 根, at: Date.parse(日期) }])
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

  const 图库 = 开信息库(根)
  const 另一子节点 = 开节点(图库, { 名字: '另一子节点', 上一层: 母节点 })
  const 孙节点 = 开节点(图库, { 名字: '孙节点', 上一层: 另一子节点 })
  const 导入母节点 = { 动作: '导入前置会话', 来源: 'codex', id, 插在前面: 第一份.编号 }
  const [并行母, 同时提交] = await Promise.all([调(导入母节点), 调(导入母节点)])
  assert.deepEqual(同时提交, 并行母)
  assert.deepEqual(await 调(导入母节点), 并行母, '同一位置的重复导入沿用已有节点')
  assert.ok(![第一份.编号, 另一个.编号].includes(并行母.编号), '普通导入与导入母节点各有自己的卡')
  const 图 = 树Of(根)
  assert.equal(图.节点们[并行母.编号].上一层, null)
  assert.ok(图.节点们[并行母.编号].并行母组)
  assert.equal(图.节点们[并行母.编号].并行母组, 图.节点们[母节点].并行母组)
  assert.deepEqual(图.连线们.filter(线 => 线.从 === 并行母.编号).map(线 => 线.到).sort(),
    [第一份.编号, 另一子节点].sort())
  assert.equal(图.节点们[孙节点].上一层, 另一子节点)
  assert.deepEqual((await 调({ 动作: 'Codex对话', 编号: 并行母.编号 })).条们, 记录们)

  const 并行导入 = { 动作: '导入并行会话', 来源: 'codex', id, 上一层: 并行母.编号, 并行目标: 第一份.编号 }
  const 并行子 = await 调(并行导入)
  assert.deepEqual(await 调(并行导入), 并行子)
  assert.deepEqual(树Of(根).节点们[母节点].下一层们, [第一份.编号, 并行子.编号, 另一子节点])
  assert.deepEqual(树Of(根).连线们.filter(线 => 线.到 === 并行子.编号).map(线 => 线.从).sort(), [母节点, 并行母.编号].sort())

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
  const 根 = await mkdtemp(join(tmpdir(), 'Blueprint 对话导入 DSH-'))
  t.after(async () => { 关信息库(根); await rm(根, { recursive: true, force: true }) })
  const at = Date.parse('2026-11-10T10:00:00.000Z')
  const 模型 = { provider: 'offline-import', model: 'fixture', reasoningEffort: 'high' }
  const 事件们 = [
    { type: 'model/selection', data: 模型 },
    { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '检查现有目录' }] }, time: at },
    { type: 'assistant/message', data: { message: { source: 模型, content: [{ type: 'text', text: '已经检查完毕' }] } }, time: at },
  ]
  const 消息们 = DSH对话消息(事件们)
  const 导入环境 = 创建导入环境({ 读取DSH: async () => ({ id, at, title: '旧任务', cwd: 根, 消息们, 设置: DSH对话设置(事件们, 消息们) }) })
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
    const 独立位置 = { x: -250, y: 430 }
    const 顶层 = await 节点动作(根, { ...动作, 上一层: null, 独立: true, 独立位置 }, { 导入环境 })
    assert.notEqual(顶层.会话, 导入.会话)
    assert.equal(节点们(库).find(项 => 项.编号 === 顶层.编号).上一层, null)
    assert.deepEqual(树Of(根).节点们[顶层.编号].独立摆放, 独立位置)

    const 导入前置 = { 动作: '导入前置会话', 来源: 'dsh', id, 插在前面: 母节点 }
    const 图纸结构 = () => {
      const { 根们, 节点们, 连线们 } = 树Of(根)
      return { 根们, 节点们: Object.values(节点们).map(({ 编号, 上一层, 序, 独立摆放, 并行母组 }) =>
        ({ 编号, 上一层, 序, 独立摆放, 并行母组 })), 连线们 }
    }
    const 原图 = 图纸结构()
    let 暂存编号
    await assert.rejects(节点动作(根, 导入前置, { 导入环境, 开: async (_, 编号) => {
      暂存编号 = 编号
      assert.deepEqual(图纸结构(), 原图, '会话准备期间应保留原来的图纸结构')
      throw new Error('模拟会话保存失败')
    } }), /模拟会话保存失败/)
    assert.ok(暂存编号, '导入已尝试保存会话')
    assert.equal(节点Of(库, 暂存编号), null)
    assert.deepEqual(图纸结构(), 原图)

    const 前置 = await 节点动作(根, 导入前置, { 导入环境 })
    assert.notEqual(前置.会话, 顶层.会话)
    assert.equal(初次.agents.get(前置.会话).status, 'idle')
    assert.equal(节点Of(库, 母节点).上一层, 前置.编号)
    assert.equal(节点Of(库, 导入.编号).上一层, 母节点)
    assert.deepEqual(树Of(根).连线们.filter(线 => 线.从 === 前置.编号), [{ 从: 前置.编号, 到: 母节点 }])
    const 并行导入 = { 动作: '导入并行会话', 来源: 'dsh', id, 上一层: 前置.编号, 并行目标: 母节点 }
    const 新图 = 图纸结构()
    await assert.rejects(节点动作(根, 并行导入, { 导入环境, 开: async () => {
      assert.deepEqual(图纸结构(), 新图)
      throw new Error('并行会话保存失败')
    } }), /并行会话保存失败/)
    assert.deepEqual(图纸结构(), 新图)
    const 并行 = await 节点动作(根, 并行导入, { 导入环境 })
    assert.deepEqual(树Of(根).节点们[并行.编号].下一层们, [导入.编号])
    assert.deepEqual(树Of(根).节点们[前置.编号].下一层们, [母节点, 并行.编号])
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
