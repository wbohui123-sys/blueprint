/**
 * 节点信息页（11-22 自由蓝图）：读项目的 `信息.db` 和节点的文件。
 * 分段：它是谁（类型、接在谁后面、描述）、它的文件（`.blueprint/节点/<编号>.md`，建节点时写的关键信息）、
 * 接在它后面的。清单是接在它后面的那一层。状态是五个之一（新名册.js 的 状态表；此刻在不在跑由 index.js 传进来）。
 */
import { 开信息库, 节点Of, 下一层们, 节点文件, 节点文件相对 } from '../../defaults/src/index.js'
import { 状态表, 等你什么表 } from './新名册.js'

const 类型名 = { 普通: '普通节点', codex: 'Codex 节点', 'claude-code': 'Claude Code 节点' }
// 自定义节点写它那一类的名字（11-30 用户：「该彻底」，不再说专家节点、大师）。
const 类型字 = 节 => 节.类型 === '专家' && 节.专家 ? `${节.专家}节点` : 类型名[节.类型] || 节.类型

function 它是谁(库, 节) {
  const 上 = 节.上一层 ? 节点Of(库, 节.上一层) : null
  return [
    `${节.编号}「${节.名字}」，${类型字(节)}，${上 ? `接在 ${上.编号}「${上.名字}」后面` : '在最上面一排'}。`,
    节.描述 ? `描述：${节.描述}` : '',
  ].filter(Boolean).join('\n')
}

export async function 读节点信息(root, id, 在跑 = () => false, 跑过 = () => true, 断了 = () => false) {
  const 库 = 开信息库(String(root))
  if (!库) throw new Error('这个项目没有节点信息')
  const 节 = 节点Of(库, String(id))
  if (!节) throw new Error(`没有节点 ${id}`)
  const 后面 = 下一层们(库, 节.编号), 状态 = 状态表(库, 在跑, 跑过, 断了)
  let 文件 = ''
  try { 文件 = String(await 节点文件(String(root), 节.编号) ?? '').trim() } catch { /* 没有文件就空着 */ }
  const 上 = 节.上一层 ? 节点Of(库, 节.上一层) : null
  const 简介 = n => ({ id: n.编号, name: n.名字 || '', kind: n.类型, session: n.会话 || '', state: 状态(n) })
  // 等你的时候是要回答还是要确认（11-25，和树上一样）：对话页滑到底时，要确认的就算看过了。
  const 等你什么 = 状态(节) === '等你' ? 等你什么表(库)(节.编号) : ''
  return {
    ...简介(节), 描述: 节.描述 || '', 大师: 节.专家 || '', ...(等你什么 ? { 等你什么 } : {}),
    // 对话页顶上那张「节点信息」卡（11-25）：交代给它的话（节点文件全文，和它在项目里的相对路径，「看全文」打开用）。
    文件, 文件位: 文件 ? 节点文件相对(节.编号, root).replace(/\\/g, '/') : '',
    parent: 上 ? 简介(上) : null,
    segments: [
      { key: 'other', title: '它是谁', text: 它是谁(库, 节) },
      { key: 'other', title: '它的文件', text: 文件 || '还没有' },
      后面.length ? { key: 'children', title: '接在它后面的', text: 后面.map(n => `- ${n.编号} ${n.名字}（${类型字(n)}，${状态(n)}）`).join('\n') } : null,
    ].filter(Boolean),
    list: 后面.map(n => ({ id: n.编号, text: n.名字, from: 节.编号, status: 状态(n) })),
  }
}

/** `/api/node-information?项目=|session=&id=` 读节点信息。 */
export function 节点信息HTTP(json, { 项目根Of, 在跑Of = () => () => false, 跑过 = () => true, 断了 = () => false }) {
  return async (req, res, url) => {
    if (req.method !== 'GET') return json(res, 405, { ok: false, message: '只能读取节点信息' })
    try {
      const root = await 项目根Of({ 项目: url.searchParams.get('项目'), session: url.searchParams.get('session') })
      return json(res, 200, { ok: true, value: await 读节点信息(root, url.searchParams.get('id'), 在跑Of(root), 跑过, 断了) })
    } catch (error) { return json(res, 200, { ok: false, message: String(error?.message || error) }) }
  }
}
