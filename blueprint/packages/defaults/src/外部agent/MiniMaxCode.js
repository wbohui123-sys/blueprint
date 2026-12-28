import { randomUUID } from 'node:crypto'
import { JSON行连接 } from './ACP连接.js'

export const MiniMax会话服务参数 = Object.freeze(['app-server', '--stdio', '--foreground'])

const 传输 = 'desktopService/transport'
const 会话路径 = id => `/minimax-desktop/api/v1/session/${encodeURIComponent(id)}`
const 原生版本提示 = 'MiniMax Code 历史分叉需要支持本地会话服务的 CLI，已验证 0.8.8'
const 有ID = id => typeof id === 'string' && /^[\w-]{1,180}$/.test(id)
const 读锚 = 锚 => typeof 锚 === 'string' && 锚.startsWith('minimax:') && 有ID(锚.slice(8)) ? 锚.slice(8) : null

export function MiniMax分叉锚(回) {
  const 轮 = 回?._meta?.['minimax-code/turn']
  const id = (Array.isArray(轮?.continuationTurnIds) ? 轮.continuationTurnIds.at(-1) : undefined) ?? 轮?.turnId
  return 回?.stopReason === 'end_turn' && 有ID(id) ? `minimax:${id}` : null
}

// app-server 在 JSON-RPC 握手后把 DesktopService 响应拆成通知。
function MiniMax会话连接(spec) {
  let 在等
  const 线 = JSON行连接(spec, 'MiniMax Code', (消息, 回, 发) => {
    if (消息.jsonrpc !== undefined && 消息.jsonrpc !== '2.0') return
    if (!消息.method) {
      回(消息.id, 消息.error ? new Error(消息.error.message) : null, 消息.result)
      return
    }
    const 帧 = 消息.params?.frame
    if (消息.method !== 传输 || !在等 || 帧?.id !== 在等.id) return
    if (帧.type === 'response-start') 在等.状态 = 帧.status
    if (帧.type === 'stream-chunk') {
      const 内容 = 帧.payload
      const 数据 = typeof 内容 === 'string' ? Buffer.from(内容)
        : 内容?.encoding === 'base64' && typeof 内容.data === 'string' ? Buffer.from(内容.data, 'base64') : null
      if (!数据 || (在等.长度 += 数据.length) > 16 * 1024 * 1024) 在等.reject(new Error('MiniMax Code 返回了无效的会话数据'))
      else {
        在等.分段.push(数据)
        发({ jsonrpc: '2.0', method: 传输, params: { frame: { type: 'stream-credit', id: 帧.id, headers: {}, credits: 1 } } })
      }
    }
    if (帧.type === 'stream-done') 在等.resolve()
    if (帧.type === 'stream-error') 在等.reject(new Error(帧.message || 'MiniMax Code 会话服务读取失败'))
  }, error => 在等?.reject(error))
  const 请 = (method, params) => 线.请({ jsonrpc: '2.0', method, params }, method, 20_000)
  const 初始化 = async () => {
    const 回 = await 请('initialize', { protocolVersion: 1, clientInfo: { name: 'blueprint', version: '1.0' },
      capabilities: { desktopService: { transportProtocolVersion: 2, binaryPayloadEncodings: ['base64'] } } }).catch(() => null)
    const 能力 = 回?.capabilities?.desktopService
    if (回?.protocolVersion !== 1 || 能力?.transportProtocolVersion !== 2 || 能力?.transportMethod !== 传输) throw new Error(原生版本提示)
    线.发({ jsonrpc: '2.0', method: 'initialized', params: {} })
  }
  const 请求 = async (method, url, body) => {
    const id = randomUUID()
    const 等 = { id, 状态: null, 分段: [], 长度: 0 }
    在等 = 等
    let 钟
    const 结果 = new Promise((resolve, reject) => {
      Object.assign(等, { resolve, reject })
      钟 = setTimeout(() => reject(new Error('MiniMax Code 会话服务请求超时')), 30_000)
    })
    try {
      const headers = { accept: 'application/json' }
      if (body !== undefined) headers['content-type'] = 'application/json'
      const frame = { type: 'request', id, method, url, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }
      await Promise.all([请(传输, { frame }).then(回 => {
        if (回?.accepted !== true || 回.requestId !== id) throw new Error('MiniMax Code 会话服务未受理请求')
      }), 结果])
      const 状态 = 等.状态
      if (状态 === 404 || 状态 === 501) throw new Error(原生版本提示)
      if (!Number.isInteger(状态) || 状态 < 200 || 状态 >= 300) throw new Error(`MiniMax Code 会话请求失败（HTTP ${状态 ?? '未知'}）`)
      return JSON.parse(Buffer.concat(等.分段).toString('utf8'))
    } finally {
      clearTimeout(钟)
      在等 = undefined
    }
  }
  return { 初始化, 请求, 关: 线.关 }
}

async function 查回答(请求, 路径, 轮次) {
  const 游标们 = new Set()
  let 游标
  while (true) {
    const 参数 = new URLSearchParams({ limit: '50', tool_result_inline_bytes: '0' })
    if (游标) 参数.set('before', 游标)
    const 页 = await 请求('GET', `${路径}/message?${参数}`)
    if (!Array.isArray(页?.messages)) throw new Error('MiniMax Code 没有返回可核对的会话消息')
    const 回答 = 页.messages.findLast(条 => 条?.turn_id === 轮次 && 条.role === 'assistant' && 条.actions?.fork === true && 有ID(条.msg_id))
    if (回答) return 回答.msg_id
    if (!页.has_more) throw new Error('无法在 MiniMax Code 中确认所选轮次的分叉位置')
    游标 = 页.next_cursor
    if (typeof 游标 !== 'string' || !游标 || 游标们.has(游标)) throw new Error('MiniMax Code 返回了无效的会话页码')
    游标们.add(游标)
  }
}

export async function MiniMax历史分叉({ spec, sessionId, 锚, 名字, 前缀锚 = [] }) {
  const 轮次 = 读锚(锚)
  if (!轮次 || !有ID(sessionId)) throw new Error('这一轮缺少可核对的 MiniMax Code 分叉位置')
  const { 请求, 初始化, 关 } = MiniMax会话连接(spec)
  try {
    await 初始化()
    const 路径 = 会话路径(sessionId)
    const assistant_message_id = await 查回答(请求, 路径, 轮次)
    const 回 = await 请求('POST', `${路径}/fork`, {
      assistant_message_id, client_request_id: randomUUID(), create_isolated_worktree: false,
      use_suggested_title: !名字, ...(名字 ? { title: 名字 } : {}),
    })
    const 会话 = 回?.session?.session_id
    if (!有ID(会话) || 会话 === sessionId || 回?.source_display_message_id !== assistant_message_id) throw new Error('MiniMax Code 没有确认所选轮次的独立分支')
    // 原生分叉逐条复制已经确认的前缀，保留轮次和消息 ID。
    return { 会话, 锚点: new Map(前缀锚.filter(读锚).map(原锚 => [原锚, 原锚])), 末锚: 锚 }
  } finally { await 关() }
}
