import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// 桥自己的配置放在本次进程的临时位置，ZCode 原生账号、模型和会话目录照旧。
export function ZCode启动环境(env, 临时目录) {
  const 配置根 = join(临时目录, 'Blueprint-ZCode-ACP')
  const 配置目录 = join(配置根, 'zcode-acp')
  mkdirSync(配置目录, { recursive: true, mode: 0o700 })
  writeFileSync(join(配置目录, 'config.json'), JSON.stringify({ remote: { enabled: false }, debug: false }), { mode: 0o600 })
  return {
    ...env,
    XDG_CONFIG_HOME: 配置根,
    ZCODE_ACP_REMOTE: '0',
    ZCODE_ACP_REMOTE_TOKEN: '',
    ZCODE_ACP_DEBUG: '0',
    ZCODE_ACP_RUNTIME: 'node',
  }
}

// 桥有时用本轮临时 UUID 发送文本，ZCode 的原生消息 ID 使用 msg_ 前缀。
export function ZCode分叉锚(messageId) {
  return typeof messageId === 'string' && messageId.length > 4 && messageId.startsWith('msg_') ? messageId : null
}

// ZCode 的原生 session/fork 接受消息位置，桥在 ACP 参数的顶层转发 target。
export function ZCode分叉参数(锚) {
  return { target: 锚 ? { kind: 'message', messageId: 锚 } : { kind: 'latestCheckpoint' } }
}

export function ZCode分叉结果(回) {
  const 会话 = 回?.forkedSessionId
  if (typeof 会话 !== 'string' || !会话) throw new Error('ZCode 没有返回分叉会话 ID')
  const 锚点 = new Map()
  // 子会话的消息 ID 会重新生成。只沿用原生快照中给出的消息关系。
  const 消息们 = 回.snapshot?.messages || []
  for (const { info } of 消息们) {
    const 原生来源 = info?.metadata?.forkOrigin
    if (原生来源 && 回.parentSessionId && 原生来源.sessionId === 回.parentSessionId && typeof 原生来源.messageId === 'string' && typeof info.messageId === 'string') {
      锚点.set(原生来源.messageId, info.messageId)
    }
  }
  // 0.16.5 的 assistant 快照省略 metadata，当前分叉的时间线仍提供选定消息的新锚。
  let 末锚 = null
  if (回.targetMessageId && 回.parentSessionId) {
    const 段 = 消息们.flatMap(项 => 项.parts || []).findLast(项 => 项.type === 'timeline' && 项.timelineType === 'session_fork' &&
      项.parentSessionId === 回.parentSessionId && 项.targetMessageId === 回.targetMessageId && typeof 项.anchorMessageId === 'string')
    if (段) {
      末锚 = 段.anchorMessageId
      锚点.set(回.targetMessageId, 末锚)
    }
  }
  return { 会话, 锚点, 末锚 }
}
