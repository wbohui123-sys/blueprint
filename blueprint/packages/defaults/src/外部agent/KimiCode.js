import { createHash } from 'node:crypto'
import { JSON行连接 } from './ACP连接.js'

export const Kimi会话服务参数 = Object.freeze(['web', '--json', '--host', '127.0.0.1', '--port', '0'])

const 摘要 = 文 => createHash('sha256').update(文).digest('hex')

// Kimi 的 ACP 回包没有轮次编号。将实际发送的文本和请求时段保存在本地，
// 分叉时再向 Kimi 查询对应的原生已完成轮次。
export function Kimi分叉锚(文, 开始, 结束) {
  return `kimi:${开始}:${结束}:${摘要(文)}`
}

function 读锚(锚) {
  if (typeof 锚 !== 'string') return null
  const 匹配 = /^kimi:(\d+):(\d+):([a-f\d]{64})$/.exec(锚)
  if (!匹配) return null
  const 开始 = Number(匹配[1]), 结束 = Number(匹配[2])
  return Number.isSafeInteger(开始) && Number.isSafeInteger(结束) && 开始 <= 结束
    ? { 开始, 结束, 摘要: 匹配[3] } : null
}

function 是轮次(轮, 锚) {
  if (轮?.status !== 'ended' || 轮.outcome !== 'completed' || !Number.isSafeInteger(轮.turn_number) || 轮.turn_number < 0) return false
  return Array.isArray(轮.items) && 轮.items.some(项 => {
    if (项?.type !== 'user_message' || 项.placement !== 'opener' || 项.origin?.kind !== 'user' || typeof 项.text !== 'string') return false
    const 时间 = Date.parse(项.created_at)
    return 时间 >= 锚.开始 && 时间 <= 锚.结束 && 摘要(项.text) === 锚.摘要
  })
}

function 本机地址(地址) {
  try {
    const url = new URL(地址)
    return url.protocol === 'http:' && url.hostname === '127.0.0.1' && url.port && url.pathname === '/' &&
      !url.username && !url.password && !url.search && !url.hash ? url.origin : null
  } catch { return null }
}

async function 查原生轮次(请求, 路径, 锚们) {
  const 命中 = new Map()
  let 上页
  while (true) {
    const 页 = await 请求(`${路径}?page_size=100${上页 === undefined ? '' : `&before_ordinal=${上页}`}`)
    if (!Array.isArray(页?.turns) || typeof 页.has_more !== 'boolean') throw new Error('Kimi Code 没有返回可核对的轮次')
    for (const 轮 of 页.turns) for (const [原锚, 锚] of 锚们) {
      if (是轮次(轮, 锚)) 命中.set(原锚, 命中.has(原锚) ? null : 轮.turn_number)
    }
    if (!页.has_more) return 命中
    const 最早 = 页.turns[0]?.ordinal
    if (!Number.isSafeInteger(最早) || 最早 < 0 || (上页 !== undefined && 最早 >= 上页)) throw new Error('Kimi Code 返回了无效的轮次页码')
    上页 = 最早
  }
}

async function 用Kimi服务(spec, 操作) {
  let 进程, 钟
  const 启动失败 = () => new Error('Kimi Code 无法启动本地会话服务，请检查 CLI 版本')
  try {
    const { origin, token } = await new Promise((resolve, reject) => {
      钟 = setTimeout(() => reject(启动失败()), 15_000)
      const env = { ...(spec.env || process.env), KIMI_DISABLE_TELEMETRY: '1', KIMI_CODE_NO_AUTO_UPDATE: '1' }
      进程 = JSON行连接({ ...spec, env }, 'Kimi Code', 消息 => {
        if (!消息.origin) return
        const origin = 本机地址(消息.origin)
        if (origin && typeof 消息.token === 'string' && /^[\w-]+$/.test(消息.token)) resolve({ origin, token: 消息.token })
        else reject(启动失败())
      }, () => reject(启动失败()))
    })
    clearTimeout(钟)
    const signal = AbortSignal.timeout(40_000)
    const 请求 = async (路径, body) => {
      const headers = { authorization: `Bearer ${token}` }
      const 方法 = body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }
      if (body !== undefined) headers['content-type'] = 'application/json'
      const 回 = await fetch(new URL(路径, origin), { ...方法, headers, signal, redirect: 'error' })
      if (!回.ok) throw new Error(`Kimi Code 会话请求失败（HTTP ${回.status}）`)
      const data = await 回.json()
      if (data?.code !== 0) throw new Error('Kimi Code 会话请求失败')
      return data.data
    }
    return await 操作(请求)
  } finally {
    clearTimeout(钟)
    await 进程?.关()
  }
}

export function Kimi账号额度(spec) {
  return 用Kimi服务(spec, 请求 => 请求('/api/v1/oauth/usage?provider=managed%3Akimi-code'))
}

export function Kimi额度窗口(结果) {
  if (结果?.kind !== 'ok') return []
  const 用量 = 结果.quota?.usages
  return Object.entries({ limit5h: '5h', limit7d: 'week', monthTotal: 'month', monthCode: 'codeMonth' }).flatMap(([key, 键]) => {
    const 窗 = 用量?.[key]
    if (!Number.isFinite(窗?.usedRatio)) return []
    const 重置 = Date.parse(窗.resetAt)
    return [{ 键, 剩: 100 - Math.max(0, Math.min(100, 窗.usedRatio * 100)), 重置: Number.isFinite(重置) ? 重置 : null }]
  })
}

export async function Kimi历史分叉({ spec, sessionId, 锚, 名字, 前缀锚 = [] }) {
  const 目标 = 读锚(锚)
  if (!目标) throw new Error('这一轮缺少可核对的 Kimi Code 分叉位置')
  const 锚们 = new Map([[锚, 目标]])
  for (const 原锚 of 前缀锚) {
    const 已读 = 读锚(原锚)
    if (已读) 锚们.set(原锚, 已读)
  }
  return 用Kimi服务(spec, async 请求 => {
    const 路径 = `/api/v1/sessions/${encodeURIComponent(sessionId)}`
    const 命中 = await 查原生轮次(请求, `${路径}/agents/main/turns`, 锚们)
    const turn_index = 命中.get(锚)
    if (turn_index == null) throw new Error('无法在 Kimi Code 中唯一确认选中的已完成轮次')
    const 回 = await 请求(`${路径}:fork`, { turn_index, ...(名字 ? { title: 名字 } : {}) })
    if (typeof 回?.id !== 'string' || !回.id || 回.id === sessionId) throw new Error('Kimi Code 没有返回独立的分支会话')
    // Kimi 保留所选轮次之前的原生历史记录及时间戳，因此复用已核对的锚。
    const 锚点 = new Map([...命中].filter(([, 原生轮次]) => 原生轮次 != null && 原生轮次 <= turn_index).map(([锚]) => [锚, 锚]))
    return { 会话: 回.id, 锚点, 末锚: 锚 }
  })
}
