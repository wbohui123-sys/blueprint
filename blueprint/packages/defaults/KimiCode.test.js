import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Kimi分叉锚, Kimi历史分叉, Kimi账号额度, Kimi额度窗口 } from './src/外部agent/KimiCode.js'

const 选中时间 = Date.UTC(2026, 11, 13, 12)
const 对话 = (时间, 轮次, { status = 'ended', text = '同一个问题' } = {}) => ({
  ordinal: 轮次 + 10, turn_number: 轮次, status, outcome: 'completed',
  items: [{ type: 'user_message', placement: 'opener', origin: { kind: 'user' }, text, created_at: new Date(时间).toISOString() }],
})
const 响应 = data => Response.json({ code: 0, data })
const 准备 = (origin = 'http://127.0.0.1:51515') => ({
  argv: [process.execPath, '-e', `console.log(${JSON.stringify(JSON.stringify({ origin, token: 'test-token' }))}); setInterval(() => {}, 1000)`],
  env: process.env,
})

test('Kimi 只读调用托管账号额度并保留真实的剩余、零额度和重置时间', async t => {
  const resetAt = '2030-01-01T00:00:00Z'
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.pathname, '/api/v1/oauth/usage')
    assert.equal(url.searchParams.get('provider'), 'managed:kimi-code')
    assert.equal(options.method, undefined)
    assert.equal(options.headers.authorization, 'Bearer test-token')
    return 响应({ kind: 'ok', quota: { usages: { limit5h: { usedRatio: .25, resetAt }, monthTotal: { usedRatio: 1 }, monthCode: {} } } })
  })
  assert.deepEqual(Kimi额度窗口(await Kimi账号额度(准备())), [
    { 键: '5h', 剩: 75, 重置: Date.parse(resetAt) },
    { 键: 'month', 剩: 0, 重置: null },
  ])
  assert.deepEqual(Kimi额度窗口({ kind: 'error' }), [])
})

test('Kimi Code 跨页找到指定的已完成轮次，保留继承轮次的分叉位置', async t => {
  const 早一轮 = Kimi分叉锚('另一个问题', 选中时间 - 1001, 选中时间 - 999)
  const 选中 = Kimi分叉锚('同一个问题', 选中时间 - 1, 选中时间 + 1)
  const 后一轮 = Kimi分叉锚('同一个问题', 选中时间 + 999, 选中时间 + 1001)
  const 请求们 = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.origin, 'http://127.0.0.1:51515')
    assert.equal(options.headers.authorization, 'Bearer test-token')
    assert.equal(options.redirect, 'error')
    请求们.push([url.pathname, url.searchParams.get('before_ordinal')])
    if (options.method === 'POST') {
      assert.deepEqual(JSON.parse(options.body), { turn_index: 19, title: '我的分支' })
      return 响应({ id: 'child' })
    }
    return url.searchParams.get('before_ordinal') === '30' ? 响应({
      turns: [对话(选中时间 - 1000, 17, { text: '另一个问题' }), 对话(选中时间, 19)], has_more: false,
    }) : 响应({ turns: [对话(选中时间 + 1000, 20)], has_more: true })
  })
  const 分支 = await Kimi历史分叉({ spec: 准备(), sessionId: 'mother', 锚: 选中, 名字: '我的分支', 前缀锚: [早一轮, 后一轮] })
  assert.deepEqual(请求们, [
    ['/api/v1/sessions/mother/agents/main/turns', null],
    ['/api/v1/sessions/mother/agents/main/turns', '30'],
    ['/api/v1/sessions/mother:fork', null],
  ])
  assert.equal(分支.会话, 'child')
  assert.equal(分支.末锚, 选中)
  assert.equal(分支.锚点.get(早一轮), 早一轮)
  assert.equal(分支.锚点.has(后一轮), false)
})

test('Kimi Code 无法唯一确认已完成的轮次时不创建分支', async t => {
  let 检测到请求 = false
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.method, undefined)
    const turns = 检测到请求 ? [对话(选中时间, 3, { status: 'running' })] : [对话(选中时间, 2), 对话(选中时间 + 1, 3)]
    检测到请求 = true
    return 响应({ turns, has_more: false })
  })
  const 参数 = { spec: 准备(), sessionId: 'mother', 锚: Kimi分叉锚('同一个问题', 选中时间 - 1, 选中时间 + 1) }
  await assert.rejects(Kimi历史分叉(参数), /无法.*唯一确认/)
  await assert.rejects(Kimi历史分叉(参数), /无法.*唯一确认/)
})

test('Kimi Code 会话服务仅接受本机回环地址', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new Error('不应发送请求') })
  const 锚 = Kimi分叉锚('同一个问题', 选中时间 - 1, 选中时间 + 1)
  await assert.rejects(Kimi历史分叉({ spec: 准备('http://example.com:51515'), sessionId: 'mother', 锚 }), /本地会话服务/)
  assert.equal(fetch.mock.callCount(), 0)
})
