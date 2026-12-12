/**
 * 记忆页签的接口（11-27 起读原话流水，取代段四 2.5 的记忆页）：所有蓝图共用的 `~/.blueprint/流水/`（环境变量 `BLUEPRINT_STREAM_DIR` 可换；
 * 一个项目一个文件、一行一句，defaults 的 `记忆/流水.js` 管存法）。用户：「撤掉记忆页；……全部流水放在一个所有节点都能读的地方」。
 * 这里只读、删一句，不碰文件格式。
 *
 * GET  /studio/api/memory                         → { 原话们: [{ 号, 时间, 项目, 文件夹, 节点, 节点名, 它说, 你说 }] }，从新到旧，最多 `上限` 句
 * POST /studio/api/memory { 动作: '删', 号 }      → { ok: true }（没有这一句也回 ok，删没删到在 删了）
 */
import { 全部原话, 删原话 } from '../../defaults/src/记忆/流水.js'

/** 默认接 defaults 的原话流水（`记忆/流水.js`）。 */
export const 默认记忆 = { 原话们: 全部原话, 删: 删原话 }
/** 页签一次最多给多少句。 */
export const 上限 = 1000

/** 号：一行字母数字和横线，40 个以内。 */
export function 验号(值) {
  const 号 = typeof 值 === 'string' ? 值.trim() : ''
  if (!号 || !/^[A-Za-z0-9-]{1,40}$/.test(号)) throw new Error('要写是哪一句（号）')
  return 号
}

const 时刻 = 值 => { const 数 = typeof 值 === 'number' ? 值 : Date.parse(String(值 ?? '')); return Number.isFinite(数) ? 数 : 0 }

/** 流水，从新到旧，最多 `上限` 句。 */
export async function 原话视图(记 = 默认记忆) {
  const 们 = (await 记.原话们() || []).map(条 => ({
    号: String(条.号 ?? ''), 时间: 条.时间 ?? '', 项目: String(条.项目 ?? ''), 文件夹: String(条.文件夹 ?? ''),
    节点: String(条.节点 ?? ''), 节点名: String(条.节点名 ?? ''), 它说: String(条.它说 ?? ''), 你说: String(条.你说 ?? ''),
  }))
  return { 原话们: 们.sort((a, b) => 时刻(b.时间) - 时刻(a.时间)).slice(0, 上限) }
}

const 读身体 = async (req, 上限字节 = 64 * 1024) => {
  const chunks = []; let size = 0
  for await (const chunk of req) { size += Buffer.byteLength(chunk); if (size > 上限字节) throw Object.assign(new Error('请求过长'), { 码: 413 }); chunks.push(Buffer.from(chunk)) }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
}

export function 记忆HTTP(json, 记 = 默认记忆) {
  return async (req, res) => {
    try {
      if (req.method === 'GET') return json(res, 200, { ok: true, value: await 原话视图(记) })
      const 求 = await 读身体(req)
      if (求.动作 === '删') return json(res, 200, { ok: true, value: { ok: true, 删了: !!(await 记.删(验号(求.号))) } })
      return json(res, 400, { ok: false, message: `不认识的动作：${求.动作}` })
    } catch (e) {
      return json(res, e.码 || 400, { ok: false, message: e.message || String(e) })
    }
  }
}
