import { readFileSync } from 'node:fs'
import { 作者文件 } from './版本发布.js'
import { 安全商店地址, 有界JSON, 本机安装版本, 商店标识有效 } from './商店入口.js'

const 参数表 = {
  activity: [],
  seen: ['through'],
  list: ['sort', 'filter', 'period', 'page', 'focusReviewId'],
  replies: ['reviewId', 'page', 'focusReplyId'],
  save: ['positive', 'text', 'author', 'reviewId', 'updatedAt'],
  delete: ['reviewId', 'updatedAt'],
  vote: ['reviewId', 'vote'],
  reply: ['reviewId', 'replyId', 'text', 'author', 'updatedAt'],
  deleteReply: ['reviewId', 'replyId', 'updatedAt'],
  report: ['reviewId', 'replyId'],
  moderate: ['reviewId', 'replyId', 'decision'],
}
const 错误 = (status, message) => Object.assign(new Error(message), { status })
const 对象 = value => !!value && typeof value === 'object' && !Array.isArray(value)
const 作品有效 = ({kind, id}) => ['blueprint', 'node'].includes(kind) && 商店标识有效(id)
const 评价编号 = id => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id)
const 正整数 = n => Number.isSafeInteger(n) && n > 0

function 同源请求({ headers }) {
  if (!/^application\/json(?:;|$)/i.test(headers['content-type'] || '')) return false
  if (headers['sec-fetch-site'] && headers['sec-fetch-site'] !== 'same-origin') return false
  if (!headers.origin) return true
  try {
    const origin = new URL(headers.origin)
    return origin.host === headers.host && ['http:', 'https:'].includes(origin.protocol)
  } catch { return false }
}

async function 读评价请求(req,地址) {
  let 大小 = 0
  const 数据 = []
  for await (const part of req) {
    大小 += Buffer.byteLength(part)
    if (大小 > 16384) throw 错误(413, '评价请求过长')
    数据.push(Buffer.from(part))
  }
  let body
  try { body = JSON.parse(Buffer.concat(数据).toString()) }
  catch { throw 错误(400, '评价请求不是有效 JSON') }
  if (!对象(body) || typeof body.action !== 'string' || !Object.hasOwn(参数表, body.action)) throw 错误(400, '评价请求无效')
  if (body.action === 'activity') {
    if (Object.keys(body).length !== 1) throw 错误(400, '互动请求无效')
    return body
  }
  if (!作品有效(body) || (body.action === 'seen' && !正整数(body.through)) ||
    (body.focusReviewId !== undefined && !评价编号(body.focusReviewId)) ||
    (body.focusReplyId !== undefined && !评价编号(body.focusReplyId))) throw 错误(400, '评价请求无效')
  const 允许 = ['kind', 'id', 'action', ...参数表[body.action]]
  if (!Object.keys(body).every(k => 允许.includes(k) && ['number', 'boolean', 'string'].includes(typeof body[k]))) {
    throw 错误(400, '评价参数无效')
  }
  // 只有新界面和本机代理都支持无倾向评价时，才向商店声明这项能力。
  if (body.action === 'list' && ['likes','newest'].includes(body.sort)) body.textReviews = true
  if (body.action === 'save') {
    const version = 本机安装版本(body.kind, body.id,地址)
    if (version) body.version = version
    else if (!body.reviewId) throw 错误(403, '请先使用再发表评价')
  }
  return body
}

// 列表里仅向本机界面建议一个署名。只有用户提交评价或回复时才发送所选署名。
async function 默认署名(读作者) {
  let 定时
  try {
    const 名 = await Promise.race([读作者?.(), new Promise(resolve => { 定时 = setTimeout(resolve, 1200) })])
    return typeof 名 === 'string' ? 名.trim().slice(0, 60).replace(/[\uD800-\uDBFF]$/, '') : ''
  } catch { return '' }
  finally { clearTimeout(定时) }
}

// 自建商店的返回值也按公开协议逐项取出，不转发额外的身份、投票或举报明细。
const 要 = 条件 => { if (!条件) throw 错误(502, '商店返回的评价无效') }
const 数量 = n => Number.isSafeInteger(n) && n >= 0
const 开关 = v => typeof v === 'boolean'
function 互动行(项) {
  要(对象(项) && 作品有效(项))
  const { kind, id, name, reviewId, replyId, reviews, replies, helpful, through, at, isAuthor } = 项
  要(typeof name === 'string' && name.trim() && name.length <= 40 && !/[\x00-\x1f\x7f]/.test(name) &&
    评价编号(reviewId) && (replyId === undefined || 评价编号(replyId)) &&
    [reviews,replies,helpful].every(数量) && (reviews || replies || helpful) &&
    正整数(through) && 数量(at) && at <= 8.64e15 && 开关(isAuthor))
  return { kind, id, name, reviewId, ...(replyId ? { replyId } : {}), reviews, replies, helpful, through, at, isAuthor }
}
function 评价行(项, 回复) {
  要(对象(项))
  const { id, author, text, createdAt, updatedAt, mine, hidden, reported, reportCount } = 项
  要(评价编号(id) && typeof author === 'string' && author.length <= 60 &&
    typeof text === 'string' && text.length <= (回复 ? 1000 : 2000) && [mine, hidden, reported].every(开关) &&
    [createdAt, updatedAt].every(数量) && createdAt <= updatedAt && updatedAt <= 8.64e15 &&
    (reportCount === undefined || 数量(reportCount)))
  const 行 = { id, author, text, createdAt, updatedAt, mine, hidden, reported, reportCount }
  if (回复) {
    要(开关(项.isAuthor))
    return { ...行, isAuthor:项.isAuthor }
  }
  const { version, positive, helpful, unhelpful, vote, replyCount } = 项
  要(商店标识有效(version) && (positive === undefined || 开关(positive)) &&
    [helpful, unhelpful, replyCount].every(数量) && [-1,0,1].includes(vote))
  return { ...行, version, ...(positive === undefined ? {} : {positive}), helpful, unhelpful, vote, replyCount }
}
function 公开结果(data, {action, kind, id}) {
  要(对象(data))
  const { items, page, pages, total } = data
  if (action === 'activity') {
    要(Array.isArray(items) && items.length <= 1000)
    return { items:items.map(互动行) }
  }
  if (action !== 'list' && action !== 'replies') {
    要(data.ok === true)
    if (action !== 'reply' || page === undefined) return { ok:true }
    要(数量(page) && page > 0)
    return { ok:true, page }
  }
  const 回复 = action === 'replies'
  要(Array.isArray(items) && items.length <= (回复 ? 10 : 5) && [page, pages, total].every(数量) && page > 0 && page <= pages)
  const 结果 = { items:items.map(项 => 评价行(项, 回复)), page, pages, total }
  if (回复) return 结果
  if (data.activity !== undefined) {
    结果.activity = 互动行(data.activity)
    要(结果.activity.kind === kind && 结果.activity.id === id)
  }
  const { summary, operator, isAuthor, mine, reportedCount, currentVersion } = data
  要(对象(summary) && 开关(operator) && 开关(isAuthor) && 商店标识有效(currentVersion) &&
    (reportedCount === undefined || 数量(reportedCount)))
  const { positive, recentTotal, recentPositive } = summary
  要([summary.total, positive, recentTotal, recentPositive].every(数量) && positive <= summary.total &&
    recentTotal <= summary.total && recentPositive <= Math.min(positive, recentTotal))
  return { ...结果, operator, isAuthor, reportedCount, currentVersion, mine:mine === null ? null : 评价行(mine,false),
    summary:{ total:summary.total, positive, recentTotal, recentPositive } }
}

async function 请求评价(地址, body, 请求) {
  const 查询互动 = body.action === 'activity'
  if (查询互动 && !地址?.trim()) return { items:[] }
  if (!地址?.trim()) throw 错误(503, '本机示例商店不支持在线评价')
  const url = new URL('reviews', 地址)
  if (!安全商店地址(url) || url.username || url.password) throw 错误(502, '评价需要 HTTPS 商店地址')
  // 与发布共用同一商店的身份。凭据只发往配置中的固定路径，不采纳页面的地址或认证头。
  // 后台刷新不为从未参与过商店的用户创建凭据或发起远程请求。
  const 文件 = 作者文件(new URL('manage', url), !查询互动 && body.action !== 'seen')
  if (!文件) {
    if (查询互动) return { items:[] }
    throw 错误(409, '商店身份已变化，请刷新后再试')
  }
  const key = readFileSync(文件, 'utf8').trim()
  if (!/^[A-Za-z0-9_-]{43}$/.test(key)) throw 错误(500, '无法读取商店身份')
  const 回 = await 请求(url, { method:'POST', headers:{ Authorization:'Bearer ' + key, 'Content-Type':'application/json' },
    body:JSON.stringify(body), redirect:'error', cache:'no-store', signal:AbortSignal.timeout(10000) })
  const data = await 有界JSON(回)
  if (!回.ok) {
    const message = typeof data?.message === 'string' && data.message.length <= 200 && !data.message.includes(key)
      ? data.message : '暂时无法处理评价'
    throw 错误(回.status, message)
  }
  const 结果 = 公开结果(data, body)
  要(!JSON.stringify(结果).includes(key))
  return 结果
}

export function 评价HTTP(json, catalogUrl, 读作者, 请求 = globalThis.fetch) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    if (req.method !== 'POST') return json(res, 405, { ok:false, message:'评价仅支持 POST 请求' })
    if (!同源请求(req)) return json(res, 403, { ok:false, message:'评价只接受本机页面的 JSON 请求' })
    try {
      const 地址 = process.env.BLUEPRINT_STORE_CATALOG_URL ?? catalogUrl
      const body = await 读评价请求(req,地址)
      const [value, defaultAuthor] = await Promise.all([
        请求评价(process.env.BLUEPRINT_STORE_CATALOG_URL ?? catalogUrl, body, 请求),
        body.action === 'list' ? 默认署名(读作者) : null,
      ])
      if (body.action === 'list') {
        value.installedVersion = 本机安装版本(body.kind, body.id,地址)
        value.defaultAuthor = defaultAuthor
      }
      return json(res, 200, { ok:true, value })
    } catch (e) {
      return json(res, e.status || 502, { ok:false, message:e.status ? e.message : '评价服务暂不可用，请稍后刷新' })
    }
  }
}
