import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ZCode启动环境, ZCode分叉锚, ZCode分叉参数, ZCode分叉结果 } from '../defaults/src/外部agent/ZCode.js'

test('ZCode 桥的私有配置关闭远程，保留原生数据位置', () => {
  const 临时 = mkdtempSync(join(tmpdir(), 'Blueprint-ZCode-test-'))
  try {
    const 原环境 = { XDG_CONFIG_HOME: '/用户配置', ZCODE_HOME: '/账号/.zcode', ZCODE_ACP_REMOTE: '1', ZCODE_ACP_REMOTE_TOKEN: 'example' }
    const env = ZCode启动环境(原环境, 临时)
    assert.equal(原环境.XDG_CONFIG_HOME, '/用户配置')
    assert.equal(env.ZCODE_HOME, 原环境.ZCODE_HOME)
    assert.equal(env.ZCODE_ACP_REMOTE, '0')
    assert.equal(env.ZCODE_ACP_REMOTE_TOKEN, '')
    assert.equal(env.ZCODE_ACP_RUNTIME, 'node')
    assert.deepEqual(JSON.parse(readFileSync(join(env.XDG_CONFIG_HOME, 'zcode-acp', 'config.json'), 'utf8')), { remote: { enabled: false }, debug: false })
  } finally { rmSync(临时, { recursive: true, force: true }) }
})

test('ZCode 历史分叉按原生消息 ID 传入 target，结果仅继承原生快照确认的锚', () => {
  assert.equal(ZCode分叉锚('msg_abc123'), 'msg_abc123')
  assert.equal(ZCode分叉锚('12345678-abcd-0000-0000-123456789abc'), null)
  assert.deepEqual(ZCode分叉参数('选定消息'), { target: { kind: 'message', messageId: '选定消息' } })
  assert.deepEqual(ZCode分叉参数(), { target: { kind: 'latestCheckpoint' } })
  const 回 = {
    forkedSessionId: '子会话', parentSessionId: '母会话', targetMessageId: '选定消息',
    snapshot: { messages: [
      { info: { messageId: '子用户消息', metadata: { forkOrigin: { sessionId: '母会话', messageId: '母用户消息' } } } },
      { info: { messageId: '其他消息', metadata: { forkOrigin: { sessionId: '先祖会话', messageId: '旧消息' } } } },
      { parts: [{ type: 'timeline', timelineType: 'session_fork', parentSessionId: '母会话', targetMessageId: '选定消息', anchorMessageId: '子选定消息' }] },
    ] },
  }
  assert.deepEqual(ZCode分叉结果(回), { 会话: '子会话', 锚点: new Map([['母用户消息', '子用户消息'], ['选定消息', '子选定消息']]), 末锚: '子选定消息' })
  assert.deepEqual(ZCode分叉结果({ forkedSessionId: '子会话', snapshot: { messages: [{ info: { messageId: '子消息' } }] } }), { 会话: '子会话', 锚点: new Map(), 末锚: null })
  assert.throws(() => ZCode分叉结果({}), /没有返回分叉会话 ID/)
})
