import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MiniMax分叉锚, MiniMax历史分叉 } from './src/外部agent/MiniMaxCode.js'

const 模拟服务 = String.raw`
import { createInterface } from 'node:readline'
import assert from 'node:assert/strict'

const 场景 = process.argv[1]
const 传输 = 'desktopService/transport'
const 发送 = 消息 => process.stdout.write(JSON.stringify(消息) + '\n')
const 回 = (id, result) => 发送({ id, result })
const 发帧 = (id, 帧) => 发送({ method: 传输, params: { frame: { id, ...帧 } } })
const 回答 = (msg_id, turn_id) => ({ msg_id, turn_id, role: 'assistant', actions: { fork: true } })

let 已初始化 = false
createInterface({ input: process.stdin }).on('line', line => {
  const { id, method, params } = JSON.parse(line)
  if (method === 'initialize') {
    assert.equal(params.capabilities.desktopService.transportProtocolVersion, 2)
    回(id, { protocolVersion: 1, capabilities: { desktopService: { transportProtocolVersion: 2, transportMethod: 传输 } } })
    return
  }
  if (method === 'initialized') {
    已初始化 = true
    return
  }
  const 请求 = params?.frame
  if (请求?.type === 'stream-credit') return
  assert.equal(method, 传输)
  assert.ok(已初始化)
  assert.equal(请求.type, 'request')
  const 路径 = new URL(请求.url, 'http://localhost')
  let 数据
  if (请求.method === 'GET') {
    assert.equal(路径.pathname, '/minimax-desktop/api/v1/session/source-session/message')
    const 游标 = 路径.searchParams.get('before')
    数据 = 游标 === 'before-newest'
      ? { messages: 场景 === '缺少目标' ? [] : [回答('first-answer', 'first-turn')], has_more: false }
      : { messages: [回答('later-answer', 'later-turn')], has_more: true, next_cursor: 'before-newest' }
  } else {
    assert.equal(请求.method, 'POST')
    assert.equal(路径.pathname, '/minimax-desktop/api/v1/session/source-session/fork')
    assert.equal(请求.headers['content-type'], 'application/json')
    const 参数 = JSON.parse(请求.body)
    assert.equal(参数.assistant_message_id, 'first-answer')
    assert.equal(参数.create_isolated_worktree, false)
    assert.equal(参数.title, '第一轮分支')
    数据 = { session: { session_id: 'child-session', title: '第一轮分支' },
      source_display_message_id: 场景 === '错答' ? 'later-answer' : 'first-answer' }
  }
  const 内容 = Buffer.from(JSON.stringify(数据))
  发帧(请求.id, { type: 'response-start', status: 200 })
  const 断点 = Math.max(1, 内容.indexOf(Buffer.from('第')) + 1)
  for (const 分段 of [内容.subarray(0, 断点), 内容.subarray(断点)]) {
    发帧(请求.id, { type: 'stream-chunk', payload: { encoding: 'base64', data: 分段.toString('base64') } })
  }
  发帧(请求.id, { type: 'stream-done' })
  回(id, { accepted: true, requestId: 请求.id })
})
`

const specOf = 场景 => ({ argv: [process.execPath, '--input-type=module', '--eval', 模拟服务, 场景], cwd: process.cwd() })
const 参数 = { sessionId: 'source-session', 锚: 'minimax:first-turn', 名字: '第一轮分支', 前缀锚: ['minimax:earlier-turn', 'minimax:first-turn', '无锚'] }

test('MiniMax 使用 ACP 回包中的原生轮次，包括续跑的最后一轮', () => {
  const 回 = { stopReason: 'end_turn', _meta: { 'minimax-code/turn': { turnId: 'first-turn', continuationTurnIds: ['next-turn', 'final-turn'] } } }
  assert.equal(MiniMax分叉锚(回), 'minimax:final-turn')
  assert.equal(MiniMax分叉锚({ ...回, stopReason: 'cancelled' }), null)
  assert.equal(MiniMax分叉锚({ stopReason: 'end_turn' }), null)
})

test('MiniMax 按原生轮次翻页查找并从所选回答分叉', async () => {
  assert.deepEqual(await MiniMax历史分叉({ ...参数, spec: specOf('正常') }), {
    会话: 'child-session', 末锚: 'minimax:first-turn',
    锚点: new Map([['minimax:earlier-turn', 'minimax:earlier-turn'], ['minimax:first-turn', 'minimax:first-turn']]),
  })
})

test('MiniMax 找不到轮次或未确认分叉位置时明确报错', async () => {
  await assert.rejects(MiniMax历史分叉({ ...参数, spec: specOf('缺少目标') }), /无法.*确认所选轮次/)
  await assert.rejects(MiniMax历史分叉({ ...参数, spec: specOf('错答') }), /没有确认所选轮次的独立分支/)
})
