import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
import { open, realpath } from 'node:fs/promises'
import { basename, extname } from 'node:path'
import {
  开信息库, 节点们, 节点Of, 现在的会话, 跑它的, 并行母组Of, 节点文件相对, 连线们, 项目信息, 事件们, 事件Of,
  收件Of, 纸条Of, 你,
} from '../../defaults/src/内核/index.js'
import { 对话记录相对 } from '../../defaults/src/外部agent/Codex会话.js'
import { 安全产物文件 } from './产物.js'
import { 外部run实时产物 } from './外部run产物.js'
import { 允许产物路径, 网页入口, 项目内产物路径 } from './借来的/产物.js'

const 节点上限 = 160
const 会话上限 = 24
const 外部节点上限 = 12
const 项目记忆路径 = '.blueprint/项目记忆.md'
const 可读产物 = new Set(['.md', '.markdown', '.txt', '.html', '.htm', '.csv', '.json', '.yaml', '.yml'])
const 敏感路径 = /(?:^|\/)(?:id_(?:rsa|ed25519|ecdsa)|credentials?(?:\.[^/]*)?|secrets?(?:\.[^/]*)?|service[-_]account[^/]*|[^/]*\.(?:pem|key|p12|pfx))(?:\/|$)/i
const 凭据赋值 = /(["']?\b(?:api[_ -]?key|secret(?:[_ -]?key)?|password|passwd|private[_ -]?key|(?:access|refresh|auth)[_ -]?(?:token|code)|authorization|cookie)\b["']?\s*[:=]\s*)(?:"[^"\r\n]*"|'[^'\r\n]*'|[^\s，。;]+)/gi
const hash = 字 => createHash('sha256').update(String(字)).digest('hex').slice(0, 16)

function 摘录(值, 上限) {
  if (typeof 值 !== 'string') return ''
  const 字 = 值.slice(0, 上限 * 6)
    .replace(/-----BEGIN [^\r\n-]*PRIVATE KEY-----[\s\S]*?(?:-----END [^\r\n-]*PRIVATE KEY-----|$)/g, '［凭据已略］')
    .replace(/\bBearer\s+[\w.+/~=-]+|\bsk-[\w-]{16,}/gi, '［凭据已略］')
    .replace(凭据赋值, '$1［凭据已略］')
    .replace(/([?&](?:token|key|secret|signature|password)=)[^\s&#)\]]+/gi, '$1［凭据已略］')
    .trim()
  return 限长(字, 上限)
}

const 限长 = (字, 上限) => 字.length > 上限 ? 字.slice(0, 上限) + '…' : 字
const 产物内路径 = 路径 => 允许产物路径(路径) && !敏感路径.test(路径)
const 时间 = 值 => typeof 值 === 'number' ? 值 : Date.parse(值) || 0

async function 读有界文件(根, 相对, 字数, { 固定 = false, 保留格式 = false } = {}) {
  try {
    const 文件 = await 安全产物文件(根, 相对, { preview: !固定 })
    const 真实相对 = 项目内产物路径(await realpath(根), 文件)
    if (固定 ? 真实相对 !== 相对.replaceAll('\\', '/') : !产物内路径(真实相对)) return ''
    const 句柄 = await open(文件, constants.O_RDONLY | constants.O_NONBLOCK)
    try {
      if (!(await 句柄.stat()).isFile()) return ''
      const buffer = Buffer.alloc(字数 * 4)
      const { bytesRead } = await 句柄.read(buffer, 0, buffer.length, 0)
      const 文字 = buffer.subarray(0, bytesRead).toString('utf8').replace(/^\uFEFF/, '')
      return 保留格式 ? 限长(文字, 字数) : 摘录(文字, 字数)
    } finally { await 句柄.close() }
  } catch { return '' }
}

function 项目库(根) {
  const 库 = 开信息库(根)
  if (!库) throw new Error('这个文件夹不是 Blueprint 项目')
  return 库
}

function 在范围内(节, 排除节点) {
  return !!节 && !节.隐藏 && 节.编号 !== 排除节点 && !(节.类型 === '专家' && 节.专家 === '图纸大师')
}

async function 目标与记忆Of(根, 节点) {
  const 记忆 = await 读有界文件(根, 项目记忆路径, 4200, { 固定: true })
  const 名称 = await 读有界文件(根, '系统文档/项目名称.json', 2000, { 固定: true, 保留格式: true })
  let 项目 = {}
  try { 项目 = JSON.parse(名称) ?? {} } catch { /* 未命名项目仍可从现有节点读取目标线索 */ }
  const 文 = 记忆.replace(/^---\r?\n[\s\S]*?\r?\n---\s*/, '')
  return { 项目名: 摘录(项目.name, 80) || 摘录(节点?.名字, 80) || 摘录(basename(根), 80),
    项目说明: 摘录(项目.说明, 240), 项目记忆: 文, ...(文 ? { 证据号: '项目记忆' } : {}) }
}

const 用户原话事件 = 事件 => 事件?.type === 'user/message' && 事件.data?.source?.kind === 'user'
const 正文Of = 内容 => Array.isArray(内容) ? 内容.filter(块 => 块?.type === 'text').map(块 => 块.text).join('\n') : 内容

function 原话Of(事件们, 序位, 起点, 节, 上限) {
  const 事件 = 事件们[序位]
  if (!用户原话事件(事件) || !Number.isSafeInteger(事件.seq)) return null
  const 字 = 摘录(正文Of(事件.data.content), 上限)
  if (!字) return null
  const 回 = { 证据号: `原话:${节.编号}:${hash(现在的会话(节))}:${事件.seq}`, 节点: 节.编号, 时间: 时间(事件.time), 原话: 字 }
  // 「可以」这样的确认需要上一轮正文，原话和当时供用户判断的说法各保留其作者。
  for (let i = 序位 - 1; i >= 起点; i--) {
    const 之前 = 事件们[i]
    if (用户原话事件(之前)) break
    if (之前?.type !== 'assistant/message') continue
    const 回应 = 摘录(正文Of(之前.data?.message?.content), Math.min(上限, 420))
    if (回应) return { ...回, 此前节点说法: 回应 }
  }
  return 回
}

function 产物Of(ref, 节, 根) {
  if (!ref || typeof ref.path !== 'string') return null
  const 网页 = 网页入口(ref.path)
  const 路径 = 网页 ? '' : 项目内产物路径(根, ref.path)
  if (!网页 && !产物内路径(路径)) return null
  return {
    证据号: `产物:${节.编号}:${hash(`${现在的会话(节) ?? 节.外部?.log ?? ''}\0${网页 || 路径}`)}`, 节点: 节.编号, 时间: 时间(ref.time),
    名称: 摘录(ref.title, 120) || (网页 ? '网页产物' : basename(路径)),
    类别: 网页 ? 'web' : 摘录(ref.kind, 32), 记录: 摘录(ref.source, 40),
    ...(路径 ? { 路径 } : {}), ...(ref.declaration?.description ? { 说明: 摘录(ref.declaration.description, 320) } : {}),
  }
}

function 项目动作Of(库, 事件, 在图上, 上限) {
  if (!事件 || !在图上.has(事件.节点)) return null
  const 共同 = { 证据号: `动作:${事件.序}`, 节点: 事件.节点, 时间: 时间(事件.时间), 种类: 事件.种类 }
  if (事件.种类 === '确认分工' && 事件.谁 === 你) {
    const 新节点们 = Array.isArray(事件.带.新节点们) ? 事件.带.新节点们 : []
    return { ...共同, 新节点: 新节点们.filter(项 => 在图上.has(项?.编号)).map(项 => 项.编号) }
  }
  if (事件.种类 === '回收件' && 事件.谁 === 你 && !事件.带.替你) {
    const 件 = 收件Of(库, 事件.带.号)
    if (件?.节点 !== 事件.节点) return null
    return { ...共同, 类别: 件.类, 所回应: 摘录(件.内容, 上限), 用户回话: 摘录(件.回的话, 上限) }
  }
  if (事件.种类 === '送纸条') {
    const 条 = 纸条Of(库, 事件.带.号)
    if (条?.到 === 事件.节点 && 在图上.has(条.从)) {
      return { ...共同, 从: 条.从, 到: 条.到, 内容: 摘录(条.内容, 上限) }
    }
  }
  if (事件.种类 === '回纸条' && 在图上.has(事件.谁)) {
    return { ...共同, 从: 事件.谁, 到: 事件.节点, 内容: 摘录(事件.带.话, 上限) }
  }
  return null
}

const 新到的 = (a, b) => b.时间 - a.时间
const 交付先 = (a, b) => Number(b.记录 === '交付入口') - Number(a.记录 === '交付入口') || 新到的(a, b)

async function 节点会话(根, 节, 会话产物引用) {
  const id = 现在的会话(节)
  if (!id || typeof 会话产物引用 !== 'function') return null
  return 会话产物引用({ id }, 根)
}

const 是外部节点 = 节 => 跑它的(节.类型) !== 'dsh'

async function 外部索引在项目内(根, 路径) {
  const 相对 = 项目内产物路径(根, 路径)
  if (!相对 || 相对 !== 路径.replaceAll('\\', '/')) return false
  try {
    const 文件 = await 安全产物文件(根, 路径)
    return 项目内产物路径(await realpath(根), 文件) === 相对
  } catch (错误) { return 错误.code === 'ENOENT' }
}

async function 外部产物(根, 节, 读取外部产物) {
  const 索引 = [对话记录相对(节.编号), 节.外部?.log].filter(Boolean)
  for (const 路径 of 索引) if (typeof 路径 !== 'string' || !await 外部索引在项目内(根, 路径)) return []
  const { 文件们 = [] } = await 读取外部产物(根, 节.编号)
  return 文件们.filter(文件 => !文件.已删除)
    .map(文件 => 产物Of({ path: 文件.位置, title: 文件.名字 && basename(文件.名字), kind: 文件.类型,
      time: 文件.修改于, source: '外部工作过程文件' }, 节, 根)).filter(Boolean)
}

/** 项目限定的证据摘要，保留可回读的 ID。项目原话和已记录的动作分别提供。 */
export async function 图纸大师上下文(根, { 会话产物引用, 排除节点, 读取外部产物 = 外部run实时产物 } = {}) {
  const 库 = 项目库(根)
  const 全部 = 节点们(库).filter(节 => 在范围内(节, 排除节点))
  const 全编号 = new Set(全部.map(节 => 节.编号))
  const 母 = 节 => !全编号.has(节.上一层)
  const 所选 = 全部.length <= 节点上限 ? 全部 : [...全部.filter(母), ...全部.filter(节 => !母(节))].slice(0, 节点上限)
  const 在图上 = new Set(所选.map(节 => 节.编号))
  const 这棵的连线 = 连线们(库).filter(线 => 在图上.has(线.从) && 在图上.has(线.到))
  const 取近 = 事件们(库, { 种类: ['确认分工', '回收件', '送纸条', '回纸条'], 最近: 80 }).reverse()
    .map(事件 => 项目动作Of(库, 事件, 在图上, 220)).filter(Boolean)
  const 节点简表 = []
  const 职责上限 = Math.min(480, Math.floor(19_000 / Math.max(所选.length, 1)))
  for (const 节 of 所选) {
    const 职责 = await 读有界文件(根, 节点文件相对(节.编号, 根), 职责上限, { 固定: true })
    const 并行母组 = 并行母组Of(库, 节.编号)
    节点简表.push({ 证据号: `节点:${节.编号}`, 编号: 节.编号, 名字: 摘录(节.名字, 80), 类型: 节.类型,
      ...(节.专家 ? { 大师: 摘录(节.专家, 100) } : {}), ...(在图上.has(节.上一层) ? { 上一层: 节.上一层 } : {}),
      ...(并行母组 ? { 并行母组 } : {}), 职责: 职责 || 摘录(节.描述, 职责上限) })
  }
  const 可读会话 = 所选.filter(节 => !是外部节点(节) && 现在的会话(节))
  可读会话.sort((a, b) => Number(母(b)) - Number(母(a)) || 时间(b.时间) - 时间(a.时间))
  const 根节点原话 = [], 原话们 = [], 产物们 = [], 未读节点 = []
  for (const 节 of 可读会话.slice(0, 会话上限)) {
    let 会话
    try { 会话 = await 节点会话(根, 节, 会话产物引用) } catch { /* 该账本当前不可读 */ }
    if (!会话) { 未读节点.push(节.编号); continue }
    const 事件 = 会话.events || []
    const 起点 = Number.isSafeInteger(会话.inherited) ? Math.max(0, 会话.inherited) : 0
    if (母(节)) {
      for (let i = 起点; i < 事件.length; i++) {
        const 引用 = 原话Of(事件, i, 起点, 节, 420)
        if (!引用) continue
        根节点原话.push(引用)
        break
      }
    }
    for (let i = 事件.length - 1, 数 = 0; i >= 起点 && 数 < 2; i--) {
      const 引用 = 原话Of(事件, i, 起点, 节, 420)
      if (!引用) continue
      原话们.push(引用)
      数++
    }
    产物们.push(...(会话.refs || []).map(ref => 产物Of(ref, 节, 根)).filter(Boolean).sort(交付先).slice(0, 12))
  }
  const 外部节点们 = 所选.filter(是外部节点)
    .sort((a, b) => Number(!!b.外部) - Number(!!a.外部) || 时间(b.时间) - 时间(a.时间))
  const 外部样本 = 外部节点们.slice(0, 外部节点上限)
  for (const 节 of 外部样本) {
    const 资料 = await 外部产物(根, 节, 读取外部产物).catch(() => [])
    产物们.push(...资料.slice(0, 12))
  }
  const 看得见的产物 = []
  const 已收产物 = new Set()
  for (const 项 of 产物们.sort(交付先)) {
    const 键 = 项.路径 || 项.证据号
    if (已收产物.has(键)) continue
    if (项.路径) {
      try {
        const 真实 = await 安全产物文件(根, 项.路径, { preview: true })
        if (!产物内路径(项目内产物路径(await realpath(根), 真实))) continue
      } catch { continue }
    }
    看得见的产物.push(项)
    已收产物.add(键)
    if (看得见的产物.length === 30) break
  }
  const 用户操作 = 取近.filter(项 => !项.从).slice(0, 12)
  const 用户原话 = new Map([...根节点原话.slice(0, 6), ...原话们.sort(新到的).slice(0, 20)]
    .map(项 => [项.证据号, 项]))
  return {
    目标与记忆: await 目标与记忆Of(根, 全部[0]), 节点们: 节点简表, 连线们: 这棵的连线.slice(0, 540),
    用户决定线索: [...用户操作, ...用户原话.values()].sort(新到的),
    交接记录: 取近.filter(项 => 项.从).slice(0, 12), 产物们: 看得见的产物,
    范围: { 节点总数: 全部.length, 已纳入节点: 所选.length, 当前会话数: 可读会话.length,
      已读会话数: Math.min(会话上限, 可读会话.length) - 未读节点.length, 未读节点,
      外部节点数: 外部节点们.length, 已查看外部节点数: 外部样本.length,
      关系模式: 项目信息(库, '图纸直连') === '1' ? '图纸直连' : '树与并行母组', 连线有截取: 这棵的连线.length > 540 },
  }
}

export function 图纸大师来源号(快照) {
  return new Set([快照?.目标与记忆, ...['节点们', '用户决定线索', '交接记录', '产物们'].flatMap(键 => 快照?.[键] || [])]
    .map(项 => 项?.证据号).filter(Boolean))
}

/** 只追出当前项目登记过的资料。网页保留登记说明，避免在提炼过程中请求第三方。 */
export async function 图纸大师证据(根, 证据号, { 会话产物引用, 排除节点, 读取外部产物 = 外部run实时产物 } = {}) {
  const 库 = 项目库(根)
  if (证据号 === '项目记忆') return await 目标与记忆Of(根)
  const 匹配 = /^(节点|原话|产物):(N\d+)(?::([\da-f]+))?(?::(\d+))?$/.exec(String(证据号))
  if (匹配) {
    const [, 类别, 编号, 摘要号, 序] = 匹配
    const 节 = 节点Of(库, 编号)
    if (在范围内(节, 排除节点)) {
      if (类别 === '节点' && !摘要号) return { 证据号, 节点: 编号, 名字: 摘录(节.名字, 80),
        职责: await 读有界文件(根, 节点文件相对(编号, 根), 3500, { 固定: true }) || 摘录(节.描述, 3500) }
      if (类别 === '原话' && 摘要号 !== hash(现在的会话(节))) throw new Error('这条原话不属于节点当前的会话，请重新读取项目证据')
      const 外部 = 是外部节点(节)
      const 会话 = 外部 ? null : await 节点会话(根, 节, 会话产物引用).catch(() => null)
      if (类别 === '原话' && 序 && 会话) {
        const 起点 = Number.isSafeInteger(会话.inherited) ? Math.max(0, 会话.inherited) : 0
        const 事件 = 会话.events || []
        const 序位 = 事件.findIndex((项, i) => i >= 起点 && 项.seq === Number(序))
        const 返回 = 原话Of(事件, 序位, 起点, 节, 2800)
        if (返回) return 返回
      }
      if (类别 === '产物') {
        const 产物们 = 外部 ? await 外部产物(根, 节, 读取外部产物).catch(() => [])
          : (会话?.refs || []).map(ref => 产物Of(ref, 节, 根)).filter(Boolean).sort(交付先)
        const 项 = 产物们.find(项 => 项.证据号 === 证据号)
        if (项) {
          const 摘要 = 项.路径 && 可读产物.has(extname(项.路径).toLowerCase())
            ? await 读有界文件(根, 项.路径, 3200) : ''
          return { ...项, ...(摘要 ? { 正文摘录: 摘要 } : {}) }
        }
      }
    }
  }
  const 动作 = /^动作:(\d+)$/.exec(String(证据号))
  if (动作) {
    const 在图上 = new Set(节点们(库).filter(节 => 在范围内(节, 排除节点)).map(节 => 节.编号))
    const 记录 = 项目动作Of(库, 事件Of(库, Number(动作[1])), 在图上, 2800)
    if (记录) return 记录
  }
  throw new Error('这条图纸证据已不可用，请先重新读取当前项目的证据索引')
}
