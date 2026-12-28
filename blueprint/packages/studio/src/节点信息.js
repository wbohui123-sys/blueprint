/**
 * 节点信息页（11-22 自由蓝图）：读项目的 `信息.db` 和节点的文件。
 * 分段：它是谁（类型、接在谁后面、描述）、它的文件（`.blueprint/节点/<编号>.md`，建节点时写的关键信息）、
 * 接在它后面的。清单是接在它后面的那一层。状态是五个之一（新名册.js 的 状态表；此刻在不在跑由 index.js 传进来）。
 */
import { lstat, readFile } from 'node:fs/promises'
import { 开信息库, 节点Of, 连线们, 节点文件路径, 节点文件相对, 节点模型, 跑它的 } from '../../defaults/src/index.js'
import { 并行母组成员 } from '../../defaults/src/内核/节点.js'
import { 蓝图编辑内容 } from '../../defaults/src/看得到.js'
import { Agent按键, Agent按类型 } from '../../defaults/src/外部agent/目录.js'
import { 大师Of } from '../../host/src/大师.js'
import { 状态表, 等你什么表, 项目模型 } from './新名册.js'

const 类型名 = { 普通: '普通节点', codex: 'Codex 节点', 'claude-code': 'Claude Code 节点' }
// 自定义节点写它那一类的名字（11-30 用户：「该彻底」，不再说专家节点、大师）。
const 类型字 = 节 => 节.类型 === '专家' && 节.专家 ? `${节.专家}节点` : 类型名[节.类型] || 节.类型

function 它是谁(节, 上游) {
  const 名单 = 上游.map(上 => `${上.编号}「${上.名字}」`).join('、')
  return [
    `${节.编号}「${节.名字}」，${类型字(节)}，${名单 ? `接在 ${名单}后面` : '在最上面一排'}。`,
    节.描述 ? `描述：${节.描述}` : '',
  ].filter(Boolean).join('\n')
}

// 预热只读摘要和可编辑的原文，不查会话、状态、角色目录，也不创建会话。过大或不确定的文件等选中再读。
async function 读节点摘要们(root, ids) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 8 || !ids.every(id => typeof id === 'string' && id.length <= 128))
    throw new Error('请提供至多 8 个节点编号')
  const 库 = 开信息库(String(root))
  if (!库) throw new Error('这个项目没有节点信息')
  const rows = await Promise.all([...new Set(ids)].map(async id => {
    const 节 = 节点Of(库, id)
    if (!节 || 节.隐藏) return null
    const 上 = 节.上一层 && 节点Of(库, 节.上一层)
    const path = 节点文件路径(root, 节.编号)
    let 文件 = ''
    try {
      const stat = await lstat(path)
      if (!stat.isFile() || stat.size > 96 * 1024) return null
      文件 = (await readFile(path, 'utf8')).trim()
    } catch (error) { if (error.code !== 'ENOENT') return null }
    return { id: 节.编号, name: 节.名字, kind: 节.类型, session: 节.会话 || '', Agent: 跑它的(节.类型), 描述: 节.描述 || '', 文件,
      parent: 上 ? { id: 上.编号, name: 上.名字 } : null }
  }))
  return rows.filter(Boolean)
}

export async function 读节点信息(root, id, 在跑 = () => false, 跑过 = () => true, 断了 = () => false) {
  const 库 = 开信息库(String(root))
  if (!库) throw new Error('这个项目没有节点信息')
  const 节 = 节点Of(库, String(id))
  if (!节) throw new Error(`没有节点 ${id}`)
  const 线们 = 连线们(库, 节.编号)
  const 后面 = 线们.filter(线 => 线.从 === 节.编号).map(线 => 节点Of(库, 线.到))
    .sort((a, b) => Number(b.上一层 === 节.编号) - Number(a.上一层 === 节.编号) || a.序 - b.序)
  const 状态Of = 状态表(库, 在跑, 跑过, 断了), 已查 = new Map()
  const 状态 = n => {
    if (!已查.has(n.编号)) 已查.set(n.编号, 状态Of(n))
    return 已查.get(n.编号)
  }
  let 文件 = ''
  try { 文件 = (await readFile(节点文件路径(root, 节.编号), 'utf8')).trim() } catch { /* 没有文件就空着 */ }
  const 上 = 节.上一层 ? 节点Of(库, 节.上一层) : null
  const 上游 = 线们.filter(线 => 线.到 === 节.编号).map(线 => 节点Of(库, 线.从)).filter(Boolean)
  const 简介 = n => {
    const 外部 = Agent按类型[n.类型]
    return { id: n.编号, name: n.名字 || '', kind: n.类型, session: n.会话 || '', state: 状态(n),
      ...(外部 ? { 外部: { 执行者: 外部.名, 短名: 外部.短名, model: n.外部?.model || '', effort: n.外部?.effort || '',
        ...(外部.驱动 === 'ACP' ? { ACP: 外部.key } : {}) } } : {}) }
  }
  const Agent = 跑它的(节.类型), 家 = Agent === 'dsh' ? Agent按键.dsh : Agent按类型[Agent]
  const 大师 = 节.专家 ? 大师Of(节.专家) : null
  const 当前外模型 = 节.外部?.model || 节.外部?.effort ? { model: 节.外部.model || '', effort: 节.外部.effort || '' } : null
  const 预设外模型 = 大师?.外部模型们?.[Agent]
  const 建议外模型 = 预设外模型?.model || 预设外模型?.effort ? 预设外模型 : 当前外模型
  // 等你的时候是要回答还是要确认（11-25，和树上一样）：对话页滑到底时，要确认的就算看过了。
  const 等你什么 = 状态(节) === '等你' ? 等你什么表(库)(节.编号) : ''
  return {
    ...简介(节), 描述: 节.描述 || '', 大师: 节.专家 || '', ...(等你什么 ? { 等你什么 } : {}),
    Agent, AgentKey: 家.key, Agent名: 家.名, 外部ACP: 家.驱动 === 'ACP',
    模型: Agent === 'dsh' ? 节点模型(库, 节.编号) : null,
    建议模型: Agent === 'dsh' ? 大师?.模型 ?? 项目模型(库) : null,
    外部模型: Agent !== 'dsh' ? 节.外部?.模型 ?? null : null,
    外部当前模型: Agent !== 'dsh' ? 当前外模型 : null,
    建议外部模型: Agent !== 'dsh' ? 建议外模型 : null,
    岗位页: 大师?.岗位页 || '',
    ...蓝图编辑内容(root, 库, 节),
    // 已有 dsh 自定义节点的技能绑定只供查看。Skill 系统继续按原有方式运行。
    技能们: 节.类型 === '专家' ? 大师?.技能们 || [] : [],
    // 对话页顶上那张「节点信息」卡（11-25）：交代给它的话（节点文件全文，和它在项目里的相对路径，「看全文」打开用）。
    文件, 文件位: 文件 ? 节点文件相对(节.编号, root).replace(/\\/g, '/') : '',
    parent: 上 ? 简介(上) : null,
    连线们: 线们, 上游: 上游.map(简介), 下游: 后面.map(简介),
    并行伙伴: 并行母组成员(库, 节.编号).filter(n => n.编号 !== 节.编号).map(简介),
    segments: [
      { key: 'other', title: '它是谁', text: 它是谁(节, 上游) },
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
      if (url.searchParams.has('ids')) return json(res, 200, { ok: true, value: await 读节点摘要们(root, JSON.parse(url.searchParams.get('ids'))) })
      return json(res, 200, { ok: true, value: await 读节点信息(root, url.searchParams.get('id'), 在跑Of(root), 跑过, 断了) })
    } catch (error) { return json(res, 200, { ok: false, message: String(error?.message || error) }) }
  }
}
