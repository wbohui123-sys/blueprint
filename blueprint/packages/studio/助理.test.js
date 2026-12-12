import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { 创建帮助助理, 助理组装名 } from './src/助理.js'

// 假会话总管：记下每次 create；`冲突` 里的会话号按 dsh 的预设冲突报错。
function 假总管({ 冲突 = new Set() } = {}) {
  const 建过 = []
  return { 建过, create: async request => {
    建过.push(request)
    if (冲突.has(request.sessionId)) throw Object.assign(new Error('session runs agent preset "blueprint"'), { code: 'agent-preset/conflict' })
    return { sessionId: request.sessionId, agentPreset: request.agentPreset }
  } }
}

async function 场地(t, 说明 = '# 帮助助理\n') {
  const root = await mkdtemp(join(tmpdir(), 'blueprint-assistant-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const 数据根 = join(root, '数据'), 文字路径 = join(root, 'prompt')
  await mkdir(join(文字路径, '助理'), { recursive: true })
  await writeFile(join(文字路径, '助理', 'AGENTS.md'), 说明)
  return { 数据根, 文字路径 }
}

test('第一次打开：在 助理/ 里开一条 cordis 会话、开权限一次、记下会话号，说明抄进工作目录', async t => {
  const { 数据根, 文字路径 } = await 场地(t)
  const 总管 = 假总管(), 改过 = []
  const 助理 = 创建帮助助理({ 数据根, 文字路径, 会话总管: () => 总管, 改权限: async id => { 改过.push(id) } })
  const { sessionId, 目录 } = await 助理.打开()
  assert.equal(目录, join(数据根, '助理'))
  assert.deepEqual(总管.建过, [{ sessionId, cwd: 目录, agentPreset: 助理组装名 }])
  assert.equal(助理组装名, 'cordis')
  assert.deepEqual(改过, [sessionId])
  assert.equal(await readFile(join(目录, 'AGENTS.md'), 'utf8'), '# 帮助助理\n')
  assert.deepEqual(JSON.parse(await readFile(join(数据根, '助理会话.json'), 'utf8')), { version: 1, sessionId })
})

test('再打开接着同一条，不再改权限；说明改了就跟着换', async t => {
  const { 数据根, 文字路径 } = await 场地(t)
  const 总管 = 假总管(), 改过 = []
  const 助理 = 创建帮助助理({ 数据根, 文字路径, 会话总管: () => 总管, 改权限: async id => { 改过.push(id) } })
  const 第一次 = await 助理.打开()
  await writeFile(join(文字路径, '助理', 'AGENTS.md'), '# 新版说明\n')
  const 第二次 = await 助理.打开()
  assert.equal(第二次.sessionId, 第一次.sessionId)
  assert.equal(总管.建过.length, 2)
  assert.deepEqual(改过, [第一次.sessionId])
  assert.equal(await readFile(join(第一次.目录, 'AGENTS.md'), 'utf8'), '# 新版说明\n')
})

test('新对话另开一条，以后打开都接新的', async t => {
  const { 数据根, 文字路径 } = await 场地(t)
  const 总管 = 假总管(), 改过 = []
  const 助理 = 创建帮助助理({ 数据根, 文字路径, 会话总管: () => 总管, 改权限: async id => { 改过.push(id) } })
  const 旧 = await 助理.打开()
  const 新 = await 助理.打开({ 新对话: true })
  assert.notEqual(新.sessionId, 旧.sessionId)
  assert.equal((await 助理.打开()).sessionId, 新.sessionId)
  assert.deepEqual(改过, [旧.sessionId, 新.sessionId])
})

test('同时点两下只开一条', async t => {
  const { 数据根, 文字路径 } = await 场地(t)
  const 总管 = 假总管()
  const 助理 = 创建帮助助理({ 数据根, 文字路径, 会话总管: () => 总管, 改权限: async () => {} })
  const [a, b] = await Promise.all([助理.打开(), 助理.打开()])
  assert.equal(a.sessionId, b.sessionId)
  assert.equal(总管.建过.length, 1)
})

test('记着的会话预设对不上就另开一条；别的错照原样报', async t => {
  const { 数据根, 文字路径 } = await 场地(t)
  await mkdir(数据根, { recursive: true })
  await writeFile(join(数据根, '助理会话.json'), JSON.stringify({ version: 1, sessionId: 'session-old' }))
  const 总管 = 假总管({ 冲突: new Set(['session-old']) })
  const 助理 = 创建帮助助理({ 数据根, 文字路径, 会话总管: () => 总管, 改权限: async () => {} })
  const { sessionId } = await 助理.打开()
  assert.notEqual(sessionId, 'session-old')
  assert.equal(JSON.parse(await readFile(join(数据根, '助理会话.json'), 'utf8')).sessionId, sessionId)

  const 坏 = 创建帮助助理({ 数据根, 文字路径, 改权限: async () => {},
    会话总管: () => ({ create: async () => { throw Object.assign(new Error('disk full'), { code: 'gateway/internal' }) } }) })
  await assert.rejects(坏.打开(), /disk full/)
})

test('没有 sessionController 时说清楚开不了', async t => {
  const { 数据根, 文字路径 } = await 场地(t)
  const 助理 = 创建帮助助理({ 数据根, 文字路径, 会话总管: () => undefined, 改权限: async () => {} })
  await assert.rejects(助理.打开(), /帮助助理开不了/)
})

test('新开的那条记默认思考档 low，接着旧的那条不再改；记不上也照样打开', async t => {
  const { 数据根, 文字路径 } = await 场地(t)
  const 总管 = 假总管(), 设过 = []
  const 助理 = 创建帮助助理({ 数据根, 文字路径, 会话总管: () => 总管, 改权限: async () => {}, 设思考: async (id, 档) => { 设过.push([id, 档]) } })
  const 第一次 = await 助理.打开()
  await 助理.打开()
  const 新 = await 助理.打开({ 新对话: true })
  assert.deepEqual(设过, [[第一次.sessionId, 'low'], [新.sessionId, 'low']])

  const 坏 = 创建帮助助理({ 数据根, 文字路径, 会话总管: () => 假总管(), 改权限: async () => {}, 设思考: async () => { throw new Error('model gone') } })
  const warn = console.warn; console.warn = () => {}
  try { assert.ok((await 坏.打开({ 新对话: true })).sessionId) } finally { console.warn = warn }
})

// 假 sessionQuery：会话头带 cwd；标题、正文照 dsh 的形状回。`text` 过滤照 dsh 的字面子串、不分大小写。
function 假查询(会话们) {
  const 有 = id => 会话们.find(s => s.id === id)
  return {
    filterSessions: async filters => {
      const dirs = filters.find(f => f.kind === 'cwd').values
      return 会话们.filter(s => dirs.includes(s.cwd)).map(s => ({ header: { id: s.id, cwd: s.cwd, createdAt: s.createdAt, origin: s.origin }, live: false, persisted: true }))
    },
    readTitleSnapshots: async ids => ids.map(id => ({ sessionId: id, status: 'fulfilled', value: { session: {}, ...(有(id).title ? { title: { title: 有(id).title } } : {}) } })),
    filterEvents: async (id, filters) => {
      const types = filters.find(f => f.kind === 'type').values, text = filters.find(f => f.kind === 'text')?.text
      return 有(id).events.filter(e => types.includes(e.type) && (!text || e.text.toLowerCase().includes(text.toLowerCase())))
    },
  }
}

test('历史：按工作目录把助理以前的对话都列出来，新的在上；没标题用第一句，空对话、别处的会话、子代理不列', async t => {
  const { 数据根, 文字路径 } = await 场地(t)
  const 目录 = join(数据根, '助理')
  const 会话们 = [
    { id: 'a', cwd: 目录, createdAt: 1, title: '怎么加 API', events: [{ type: 'user/message', text: 'API 在哪里加' }, { type: 'assistant/message', text: '在设置里的模型那一页' }] },
    { id: 'b', cwd: 目录, createdAt: 2, events: [{ type: 'user/message', text: '  节点\n报错了  ' }, { type: 'assistant/message', text: '我看看日志' }] },
    { id: 'c', cwd: 目录, createdAt: 3, events: [] },
    { id: 'd', cwd: '/别的项目', createdAt: 4, title: '别处', events: [{ type: 'user/message', text: 'API' }] },
    { id: 'e', cwd: 目录, createdAt: 5, origin: 'subagent', title: '子代理', events: [{ type: 'user/message', text: 'API' }] },
  ]
  const 总管 = { ...假总管(), list: async () => ({ items: [{ sessionId: 'a', updatedAt: 50 }, { sessionId: 'b', updatedAt: 20 }, { sessionId: 'c', updatedAt: 99, blank: true }] }) }
  const 助理 = 创建帮助助理({ 数据根, 文字路径, 会话总管: () => 总管, 改权限: async () => {}, 会话查询: () => 假查询(会话们) })
  await mkdir(目录, { recursive: true })
  assert.deepEqual(await 助理.列出(), [
    { sessionId: 'a', 标题: '怎么加 API', 时间: 50 },
    { sessionId: 'b', 标题: '节点 报错了', 时间: 20 },
  ])
})

test('删一条：走 dsh 归档、停下还在跑的，之后不再列；删的是记着的那条，下次打开另开新的', async t => {
  const { 数据根, 文字路径 } = await 场地(t)
  const 目录 = join(数据根, '助理')
  const 会话们 = [
    { id: 'a', cwd: 目录, createdAt: 1, title: '甲', events: [] },
    { id: 'b', cwd: 目录, createdAt: 2, title: '乙', events: [] },
    { id: 'other', cwd: '/别处', createdAt: 3, title: '别处', events: [] },
  ]
  const 归档过 = []
  const 工作区 = { archivedSessionIds: [], archiveSession: async (id, options) => { 归档过.push([id, options.stopActivity]); 工作区.archivedSessionIds = [...工作区.archivedSessionIds, id] } }
  const 总管 = 假总管()
  const 助理 = 创建帮助助理({ 数据根, 文字路径, 会话总管: () => 总管, 改权限: async () => {}, 会话查询: () => 假查询(会话们), 工作区: () => 工作区 })
  await 助理.打开({ sessionId: 'b' })
  await 助理.删除('a')
  assert.deepEqual((await 助理.列出()).map(r => r.sessionId), ['b'])
  assert.equal((await 助理.打开()).sessionId, 'b')
  await 助理.删除('b')
  assert.deepEqual(归档过, [['a', true], ['b', true]])
  assert.deepEqual(await 助理.列出(), [])
  assert.notEqual((await 助理.打开()).sessionId, 'b')
  await assert.rejects(助理.删除('other'), /找不到/)
  await assert.rejects(助理.打开({ sessionId: 'a' }), /找不到/)
  const 没工作区 = 创建帮助助理({ 数据根, 文字路径, 会话总管: () => 总管, 改权限: async () => {}, 会话查询: () => 假查询(会话们) })
  await assert.rejects(没工作区.删除('a'), /删不了/)
})

test('点历史里的一条：接上那条并记下，以后打开接它；不是助理的会话不接', async t => {
  const { 数据根, 文字路径 } = await 场地(t)
  const 目录 = join(数据根, '助理')
  const 会话们 = [{ id: 'old', cwd: 目录, createdAt: 1, title: '以前的', events: [] }, { id: 'other', cwd: '/别处', createdAt: 2, title: '别处', events: [] }]
  const 总管 = 假总管(), 改过 = []
  const 助理 = 创建帮助助理({ 数据根, 文字路径, 会话总管: () => 总管, 改权限: async id => { 改过.push(id) }, 会话查询: () => 假查询(会话们) })
  await 助理.打开()
  const 接上 = await 助理.打开({ sessionId: 'old' })
  assert.equal(接上.sessionId, 'old')
  assert.deepEqual(总管.建过.at(-1), { sessionId: 'old', cwd: 目录, agentPreset: 助理组装名 })
  assert.equal((await 助理.打开()).sessionId, 'old')
  assert.equal(改过.length, 1)
  await assert.rejects(助理.打开({ sessionId: 'other' }), /找不到/)
  assert.equal((await 助理.打开()).sessionId, 'old')
})

test('没挂 sessionQuery 时说清楚历史翻不出来', async t => {
  const { 数据根, 文字路径 } = await 场地(t)
  const 助理 = 创建帮助助理({ 数据根, 文字路径, 会话总管: () => 假总管(), 改权限: async () => {} })
  await assert.rejects(助理.列出(), /以前的对话翻不出来/)
})
