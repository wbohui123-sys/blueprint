/**
 * 原话流水（11-27 段一，要求账记 25、26）：记忆页撤了，用户说过的话由机器原样存下来，就是记忆。
 * 用户：「或者能不能不要记忆了，直接把这个极短对话流变成记忆」「撤掉记忆页；开场摆最近2000 字你的原话，每句带出处和节点上一句的开头+时间；
 * 全部流水放在一个所有节点都能读的地方」。
 *
 * - 一条：用户说的一句（`你说`）＋节点在他说这句之前对他说的那段话（`它说`，整段存，过长截断）＋时间、项目、文件夹、节点编号和名字、一个号。
 *   用户建节点、改节点时亲手写的关键信息也算他对那个节点说的（`类: '写给节点'`，11-28，要求账记 31）。
 *   节点每自然做完一轮，也记一条它这一轮最后对他说的话（`记一轮`，`类: '一轮'`，`你说` 空；11-28）：他说得少的时候，dreaming 也读得到进展。
 * - 三种节点都记：常规／专家在宿主认出用户开口那一步（`host/src/节点插件.js`），Codex、Claude Code 在对话记录写下"你"那一行时
 *   （`外部agent/Codex会话.js` 的 记对话）。不调模型。
 * - 放在所有蓝图共用的 `~/.blueprint/流水/`（测试用 `BLUEPRINT_STREAM_DIR` 换），一个项目一个文件（文件夹名.jsonl），一行一条，只追加。
 *   节点只读得到（`../隔离.js`）；用户在后台能删一句（`删原话`）。
 * - 开场不摆（11-27 摆最近 2000 字原话，11-30 撤了，要求账记 34）：开场只摆 dreaming 那两页。
 * 第二段的 dreaming（`梦.js`）读这里的全部流水，写两份文件进开场；记了一句就喊它（`听记原话`）。
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { homedir, tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { 文档夹 } from '../内核/库.js'
import { 记缩略 } from '../内核/分工表.js'

/** 一行原话（dreaming 附的"所有项目里他说的话"）前面摆节点那段话的多少字。 */
export const 它说开头字数 = 40
/** 节点那段话最多存多少字（太长的报告只留前面）。 */
export const 它说上限 = 20_000

/** 在 node 的测试运行器里跑、又没指定夹（NODE_TEST_CONTEXT）：放进临时目录，测试里"用户说话"的假场景写不进真的流水。 */
export const 流水夹路径 = () => process.env.BLUEPRINT_STREAM_DIR
  || (process.env.NODE_TEST_CONTEXT ? join(tmpdir(), `bp-流水-测试-${process.pid}`) : join(homedir(), '.blueprint', '流水'))

/** 这张蓝图叫什么：界面上的项目名（`系统文档/项目名称.json`），没有就是文件夹名。 */
export function 蓝图名(根) {
  try {
    const 记 = JSON.parse(readFileSync(join(根, 文档夹, '项目名称.json'), 'utf8'))
    if (typeof 记?.name === 'string' && 记.name.trim()) return 记.name.trim()
  } catch {}
  return basename(String(根))
}

/** 一个项目的流水文件：文件夹名去掉路径符号。 */
const 文件名Of = 根 => `${(basename(resolve(String(根))).replace(/[\/\\\u0000-\u001f]/g, ' ').trim().replace(/^\.+/, '') || '项目')}.jsonl`
export const 流水文件Of = 根 => join(流水夹路径(), 文件名Of(根))

function 追加(根, 条) {
  mkdirSync(流水夹路径(), { recursive: true })
  appendFileSync(流水文件Of(根), JSON.stringify(条) + '\n')
  for (const 听 of 听众) { try { 听(根, 条) } catch { /* 听的人自己的错不拖垮记原话 */ } }
  return 条
}
/**
 * 写进文件给节点看的时间：本机时间带时区（2026-11-29T00:35:12.345+09:00），和开场里显示的一致。原来存世界时（…Z），节点直接读流水
 * 看到的比开场早 9 小时（11-29 用户：「把时间格式改掉」）。照样能 Date.parse、能比先后。
 */
export function 本地时间(时间) {
  const d = new Date(时间), 分差 = -d.getTimezoneOffset(), 两 = n => String(Math.trunc(Math.abs(n))).padStart(2, '0')
  const 墙上 = new Date(d.getTime() + 分差 * 60_000).toISOString().slice(0, -1)
  return `${墙上}${分差 < 0 ? '-' : '+'}${两(分差 / 60)}:${两(分差 % 60)}`
}
const 头Of = (根, 编号, 节点名, 时间) => ({
  号: randomUUID().slice(0, 12), 时间: 本地时间(时间), 项目: 蓝图名(根), 文件夹: resolve(String(根)), 节点: String(编号 ?? ''), 节点名: String(节点名 ?? ''),
})

/**
 * 记一句：`你说` 空就不记，回 null；回记下的那一条。`类` 只有 '写给节点'（建节点、改节点时写的关键信息）要写，平常说话不写。
 * @param {string} 根 项目文件夹
 * @param {string} 编号 节点编号
 * @param {{ 你说: string, 它说?: string, 节点名?: string, 时间?: Date|string, 类?: string }} 句
 */
export function 记原话(根, 编号, { 你说, 它说 = '', 节点名 = '', 时间 = new Date(), 类 = '' } = {}) {
  const 文 = String(你说 ?? '').trim()
  if (!文 || !根) return null
  return 追加(根, { ...头Of(根, 编号, 节点名, 时间), ...(类 ? { 类 } : {}), 它说: String(它说 ?? '').trim().slice(0, 它说上限), 你说: 文 })
}

/** 节点自然做完一轮：记它这一轮最后对用户说的话（`你说` 空）。没说话就不记，回 null。 */
export function 记一轮(根, 编号, { 它说, 节点名 = '', 时间 = new Date() } = {}) {
  const 文 = String(它说 ?? '').trim()
  if (!文 || !根) return null
  // 分工表、卡上的缩略（11-30，要求账记 37）：取这一轮最后说的第一段，不再叫影子写。
  try { 记缩略(根, String(编号), 缩略Of(文)) } catch {}
  return 追加(根, { ...头Of(根, 编号, 节点名, 时间), 类: '一轮', 它说: 文.slice(0, 它说上限), 你说: '' })
}

/** 缩略多长。 */
export const 缩略上限 = 80
/** 一轮最后说的话 → 缩略：第一段，去掉链接、加粗、代码这类记号，并成一行，截到 `缩略上限`。 */
export function 缩略Of(文) {
  const 段 = String(文 ?? '').trim().split(/\n\s*\n/)[0] || ''
  const 平 = 段.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`#>]+/g, '').replace(/\s+/g, ' ').trim()
  const 字 = [...平]
  return 字.length > 缩略上限 ? `${字.slice(0, 缩略上限).join('')}…` : 平
}

/** 记了一条（一句话、做完一轮）就喊一声（dreaming 靠它查要不要做，`梦.js`）。回取消函数。 */
const 听众 = new Set()
export function 听记原话(fn) { 听众.add(fn); return () => 听众.delete(fn) }

function 读一个(文件) {
  let 文
  try { 文 = readFileSync(join(流水夹路径(), 文件), 'utf8') } catch { return [] }
  return 文.split('\n').filter(Boolean).map(行 => { try { return JSON.parse(行) } catch { return null } }).filter(条 => 条 && (条.你说 || 条.它说))
}
const 文件们 = () => { try { return readdirSync(流水夹路径()).filter(名 => 名.endsWith('.jsonl') && !名.startsWith('.')) } catch { return [] } }
const 时刻 = 条 => Date.parse(条.时间) || 0

/**
 * 全部流水（用户说的、做完一轮的），所有项目一起，从新到旧。没有 → []。
 * `项目` 换成那个文件夹现在的名字（11-28：项目是做到一半才起的名，前面几句记的还是"新项目 N"）；文件夹没了就留记下时的名字。
 */
export function 全部原话() {
  const 名们 = new Map()
  const 现名 = 条 => {
    if (!条.文件夹) return 条.项目
    if (!名们.has(条.文件夹)) 名们.set(条.文件夹, existsSync(条.文件夹) ? 蓝图名(条.文件夹) : 条.项目)
    return 名们.get(条.文件夹)
  }
  return 文件们().flatMap(读一个).map(条 => ({ ...条, 项目: 现名(条) })).sort((a, b) => 时刻(b) - 时刻(a))
}

const 一行 = 文 => String(文 ?? '').replace(/\s+/g, ' ').trim()
const 两位 = n => String(n).padStart(2, '0')
const 时间文 = iso => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${两位(d.getMonth() + 1)}-${两位(d.getDate())} ${两位(d.getHours())}:${两位(d.getMinutes())}` }
const 截 = (文, 字数) => { const 字 = [...文]; return 字.length > 字数 ? `${字.slice(0, 字数).join('')}…` : 文 }

/** 开场里的一行：时间 · 项目 · 节点｜它：「开头」｜你：「原话」。 */
export function 原话行(条, 你说 = 条.你说) {
  const 它 = 一行(条.它说)
  const 谁 = `${条.节点 || ''}${条.节点名 ? `「${条.节点名}」` : ''}`
  const 你 = 条.类 === '写给节点' ? '你（建节点时写给它）' : '你'
  return `- ${[时间文(条.时间), 条.项目, 谁].filter(Boolean).join(' · ')}｜${它 ? `它：「${截(它, 它说开头字数)}」｜` : ''}${你}：「${一行(你说)}」`
}

/** 用户在后台删一句（按号）。回删没删到。 */
export function 删原话(号) {
  号 = String(号 ?? '').trim()
  if (!号) return false
  for (const 文件 of 文件们()) {
    const 路径 = join(流水夹路径(), 文件)
    let 行们
    try { 行们 = readFileSync(路径, 'utf8').split('\n').filter(Boolean) } catch { continue }
    const 留 = 行们.filter(行 => { try { return JSON.parse(行).号 !== 号 } catch { return true } })
    if (留.length === 行们.length) continue
    const 临时 = `${路径}.${process.pid}.tmp`
    writeFileSync(临时, 留.length ? 留.join('\n') + '\n' : '')
    renameSync(临时, 路径)
    return true
  }
  return false
}
