/**
 * dreaming（11-27 段二，要求账记 28、29）：只读原话流水，每次整份重写两份——这个项目那份、用户这个人那份；开场摆它们（`../看得到.js`）。
 * 用户：「然后再来一个 dreaming，我们想好 dreaming 的时间就可以了，dreaming 只看全部流水」「dreaming 写一个文件，包括核心诉求，问题场景，阶段进展，
 * 关键意见之类的」「启动时间应该是几选一，满足条件就来一次」「做第二段 dreaming，说明你写初稿」。
 *
 * - 读：这个项目的全部流水（两边：用户说的、节点在他说之前对他说的；节点那段截到前 `它说截` 字，总量超过 `输入上限` 时更早的只留用户的话），
 *   加"他这个人"现在那页，和他上次整理这页以后在所有项目里新说的话（每句带节点上一句的开头；只带最近 `他话上限` 字）。都从旧到新。
 * - 写：照【dreaming】的格子回【项目】【用户这个人】两块；项目那份写进项目的 `.blueprint/项目记忆.md`，每次整份换掉；
 *   这个人那份写进流水夹里的 `用户这个人.md`，是在现在那页上增删（11-30，要求账记 41）：没有新话就不送、回了也不写；回空的算不用改。
 *   这个人那页整理到哪一句记在 `.梦.json` 的 `用户这个人` 下。文件第一行记整理的时间。
 * - 什么时候做（满足一个，11-30 记 40 收成三条）：用户 `静等` 没再说话、上次以后有新的（平常）；这个项目自上次以后用户又说了 `用户字` 字
 *   （他一直在说、闲不下来）；节点又做完了 `轮` 轮（他不在、节点一直在跑）。两次之间至少隔 `间隔`；没有新的不做；同一时间只跑一个。
 * - 调模型的那一下由宿主给（`设做梦的问`：host 起来时交进来，照项目的模型、没设照 dsh 默认）；没给就不做（测试、没有模型的时候）。
 * 上次做到哪记在流水夹里的 `.梦.json`（文件夹 → { 上次: 开始做的时间, 到: 读到的最后一句的时间, 等: 有没做的、正等着 }）。
 * - 重开（11-30）：等着的那次是内存里的定时器，DeepSeek Harness 一重开就没了（新项目 28：说完 23 分钟重开，一次没做）。所以有没做的时候记 `等`，
 *   宿主交进问以后隔 `重开等` 把记着 `等`、文件夹还在的项目都查一遍：早该做的马上做，没到的照常定时。从没等过的旧项目不碰。
 */
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { 全部原话, 原话行, 流水夹路径, 听记原话, 蓝图名, 本地时间 } from './流水.js'
import { 段, 填 } from './文字.js'

/** 时限和字数（测试改小）。 */
export const 梦设置 = { 用户字: 2000, 轮: 10, 静等: 30 * 60_000, 间隔: 60 * 60_000, 它说截: 3000, 输入上限: 100_000, 他话上限: 30_000, 重开等: 60_000 }

const 默认喊 = (说, e) => console.log(`Blueprint dreaming: ⚠️ ${说}${e ? ` —— ${(e && e.message) || e}` : ''}`)
let 问 = null, 喊 = 默认喊, 重开查 = null
/** 定时器最多等 24 天多（再长 node 会当成 1 毫秒）。 */
const 限 = ms => Math.min(ms, 2 ** 31 - 1)
/** 宿主交进来：`fn(根, 系统, 文)` 调一次模型、回它写的字。`喊` 报错用。交 null 就不做。交进来以后隔 `重开等` 接上重开前等着的。 */
export function 设做梦的问(fn, 报 = 默认喊) {
  问 = typeof fn === 'function' ? fn : null; 喊 = typeof 报 === 'function' ? 报 : 默认喊
  clearTimeout(重开查); 重开查 = null
  if (!问) return
  重开查 = setTimeout(() => { 重开查 = null; 接上等着的() }, 限(梦设置.重开等))
  重开查.unref?.()
}
/** 重开前记着 `等`、文件夹还在的项目，各查一次。回查了哪些。 */
export function 接上等着的() {
  const 们 = Object.entries(读状态()).filter(([夹, 态]) => 态?.等 && existsSync(夹)).map(([夹]) => 夹)
  for (const 夹 of 们) 查(夹)
  return 们
}

export const 项目记忆文件Of = 根 => join(resolve(String(根)), '.blueprint', '项目记忆.md')
export const 用户这个人文件 = () => join(流水夹路径(), '用户这个人.md')
const 状态文件 = () => join(流水夹路径(), '.梦.json')

function 读状态() { try { return JSON.parse(readFileSync(状态文件(), 'utf8')) || {} } catch { return {} } }
function 写状态(文件夹, 值) {
  const 全 = 读状态(); 全[文件夹] = { ...(全[文件夹] || {}), ...值 }
  写文件(状态文件(), JSON.stringify(全, null, 1))
}
/** 记下这个项目有没有没做的（变了才写）。 */
function 记等(夹, 有) { if (Boolean(读状态()[夹]?.等) !== 有) 写状态(夹, { 等: 有 }) }
function 写文件(路径, 文) {
  mkdirSync(join(路径, '..'), { recursive: true })
  const 临时 = `${路径}.${process.pid}.tmp`
  writeFileSync(临时, 文)
  renameSync(临时, 路径)
}

/**
 * 页头（11-30，要求账记 43）：和 Claude Code 的记忆、cookbook 一样的 name／description／metadata，哪种记忆都认得。
 * 项目那页的 description 是它第一行那一句；他这个人那页是固定的一句。
 */
const 一行 = 文 => String(文 ?? '').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`#>]+/g, '').replace(/\s+/g, ' ').trim()
export const 这个人说明 = '用户怎么判断、怎么跟他协作（换个项目也成立的）'
const 头 = (时间, 名, 说) => `---\nname: ${名}\ndescription: ${一行(说)}\nmetadata: dreaming ${本地时间(时间)}，系统读原话流水整理的\n---\n\n`
const 项目页头 = (时间, 根, 正文) => 头(时间, `项目记忆：${蓝图名(根)}`, [...一行(String(正文).split('\n').find(行 => 一行(行)) || '')].slice(0, 80).join(''))
/** 读一份：{ 文, 时间, 名, 说 }；没有、空的 → null。 */
function 读一份(路径) {
  let 文
  try { 文 = readFileSync(路径, 'utf8') } catch { return null }
  const 页头 = 文.match(/^---\n([\s\S]*?)\n---\n*/)
  const 头里 = 名 => 页头?.[1].match(new RegExp(`^${名}:\\s*(.*)$`, 'm'))?.[1].trim() || ''
  const 正文 = (页头 ? 文.slice(页头[0].length) : 文).trim()
  if (!正文) return null
  return { 文: 正文, 时间: 头里('metadata').match(/dreaming (\S+?)，/)?.[1] || '', 名: 头里('name'), 说: 头里('description') || 一行(正文.split('\n')[0]).slice(0, 80) }
}
export const 读项目记忆 = 根 => 读一份(项目记忆文件Of(根))
export const 读用户这个人 = () => 读一份(用户这个人文件())

/**
 * 开场【记忆目录】那几行（11-30，记 43）：他这个人那页，加别的项目最近整理过的那页（最多 `个数` 个，按改的先后）。
 * 回 [{ 名, 说, 路径 }]；这个项目自己的那页不在里面（开场里全文摆着）。
 */
export function 记忆目录(根, 个数 = 12) {
  const 本 = resolve(String(根)), 们 = []
  const 人 = 读用户这个人()
  if (人) 们.push({ 名: '用户这个人', 说: 人.说 || 这个人说明, 路径: 用户这个人文件() })
  const 别的 = Object.keys(读状态()).filter(夹 => 夹 !== 这个人键 && 夹 !== 本).map(夹 => {
    const 路径 = 项目记忆文件Of(夹)
    try { return { 夹, 路径, 改于: statSync(路径).mtimeMs } } catch { return null }
  }).filter(Boolean).sort((a, b) => b.改于 - a.改于).slice(0, 个数)
  for (const { 夹, 路径 } of 别的) { const 页 = 读一份(路径); if (页) 们.push({ 名: `项目「${蓝图名(夹)}」`, 说: 页.说, 路径 }) }
  return 们
}

const 时刻 = 条 => Date.parse(条.时间) || 0
const 长 = 文 => [...String(文 ?? '')].length

/** 这个项目上次以后的：{ 新们（从旧到新）, 用户字, 轮（节点自然做完的轮数）, 上次, 最后 }。 */
export function 欠的(根, 全们 = 全部原话()) {
  const 夹 = resolve(String(根)), 态 = 读状态()[夹] || {}
  const 到 = Date.parse(态.到 || '') || 0
  const 新们 = 全们.filter(条 => 条.文件夹 === 夹 && 时刻(条) > 到).sort((a, b) => 时刻(a) - 时刻(b))
  return { 新们, 用户字: 新们.reduce((和, 条) => 和 + 长(条.你说), 0),
    轮: 新们.filter(条 => 条.类 === '一轮').length, 上次: Date.parse(态.上次 || '') || 0, 最后: 新们.length ? 时刻(新们.at(-1)) : 0 }
}

/** 该不该做：{ 做: 为什么 } ／ { 等: 还要等多少毫秒 } ／ null（没有新的、还没到）。 */
export function 该做吗(根, 现在 = Date.now()) {
  const 欠 = 欠的(根)
  if (!欠.新们.length) return null
  const 因 = 欠.用户字 >= 梦设置.用户字 ? `用户又说了 ${欠.用户字} 字`
    : 欠.轮 >= 梦设置.轮 ? `节点又做完了 ${欠.轮} 轮`
    : 现在 - 欠.最后 >= 梦设置.静等 ? `他 ${Math.round((现在 - 欠.最后) / 60_000)} 分钟没再说话` : ''
  if (!因) return null
  const 差 = 欠.上次 + 梦设置.间隔 - 现在
  return 差 > 0 ? { 等: 差 } : { 做: 因 }
}

const 两位 = n => String(n).padStart(2, '0')
const 时间文 = iso => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${两位(d.getMonth() + 1)}-${两位(d.getDate())} ${两位(d.getHours())}:${两位(d.getMinutes())}` }
const 截 = (文, 字数) => { const 字 = [...String(文 ?? '').trim()]; return 字.length > 字数 ? `${字.slice(0, 字数).join('')}…（后面略）` : 字.join('') }

const 这个人键 = '用户这个人'
/**
 * 他上次整理"他这个人"以后在所有项目里新说的：{ 们（从旧到新，最近 `他话上限` 字以内）, 一共, 到（最新那句的时间，ms） }。
 * 还没整理过就是他说过的全部（照样只带最近的）。
 */
export function 他的新话(全们 = 全部原话()) {
  const 到 = Date.parse(读状态()[这个人键]?.到 || '') || 0
  const 新 = 全们.filter(条 => String(条.你说 ?? '').trim() && 时刻(条) > 到).sort((a, b) => 时刻(b) - 时刻(a))
  const 们 = []
  let 字 = 0
  for (const 条 of 新) {
    const 行长 = 长(原话行(条))
    if (们.length && 字 + 行长 > 梦设置.他话上限) break
    们.unshift(条); 字 += 行长
  }
  return { 们, 一共: 新.length, 到: 新.length ? 时刻(新[0]) : 0 }
}

/**
 * 送给模型的那一句：这个项目的对话（两边，从旧到新）；后面附"他这个人"现在那页，和他上次整理以后在所有项目里新说的话，段头写明来自几个项目、
 * 各占多少句（11-28：九成来自一个项目时，模型分不清哪些只是那个项目的要求）。做完一轮的那条写"它（做完一轮）"；他接着说的那句，
 * "它"和刚记的那一轮一样就不再重复。
 */
export function 拼(根, 全们 = 全部原话()) {
  const 夹 = resolve(String(根))
  const 本 = 全们.filter(条 => 条.文件夹 === 夹).sort((a, b) => 时刻(a) - 时刻(b))
  const 刚交 = new Map()
  const 块们 = 本.map(条 => {
    const 原 = String(条.它说 ?? '').trim(), 重 = 条.类 !== '一轮' && 原 && 刚交.get(条.节点) === 原
    if (条.类 === '一轮') 刚交.set(条.节点, 原)
    return { 条, 它: 重 ? '' : 截(原, 梦设置.它说截) }
  })
  const 块文 = ({ 条, 它 }) => {
    const 他 = String(条.你说 ?? '').trim()
    if (!他 && !它) return ''
    const 它名 = 条.类 === '一轮' ? '它（做完一轮）' : '它', 他名 = 条.类 === '写给节点' ? '他（建节点时写给它）' : '他'
    return `### ${时间文(条.时间)} · ${条.节点}${条.节点名 ? `「${条.节点名}」` : ''}\n${它 ? `${它名}：${它}` : ''}${它 && 他 ? '\n' : ''}${他 ? `${他名}：${他}` : ''}`
  }
  // "他这个人"：现在那页，加他上次整理以后新说的（11-30 记 41；只带最近 `他话上限` 字，记 36）。
  const 新 = 他的新话(全们), 他说的 = 新.们, 全 = 他说的.map(条 => 原话行(条)), 现页 = 读用户这个人()
  const 各项目 = new Map()
  for (const 条 of 他说的) { const 键 = 条.文件夹 || 条.项目 || ''; const 有 = 各项目.get(键) || { 名: 条.项目 || '', 数: 0 }; 有.数++; 各项目.set(键, 有) }
  const 分布 = [...各项目.values()].sort((a, b) => b.数 - a.数).map(({ 名, 数 }) => `「${名}」${数} 句`).join('、')
  // 太长（两段一起算）：从最早的起，节点那段拿掉，只留用户的话。
  let 总 = 块们.reduce((和, 块) => 和 + 长(块文(块)), 0) + 全.reduce((和, 行) => 和 + 长(行), 0)
  for (const 块 of 块们) { if (总 <= 梦设置.输入上限) break; if (!块.它) continue; 总 -= 长(块.它); 块.它 = '' }
  return `# 项目「${蓝图名(根)}」里的对话（${本.length} 条）\n\n${块们.map(块文).filter(Boolean).join('\n\n')}\n\n`
    + (现页 ? `# "他这个人"现在那页\n\n${现页.文}\n\n` : `# "他这个人"还没有那页\n\n`)
    + (全.length
      ? `# 他上次整理以后在所有项目里新说的话（${全.length < 新.一共 ? `一共 ${新.一共} 句，这里只带最近的 ` : ''}${全.length} 句，来自 ${各项目.size} 个项目：${分布}）\n\n${全.join('\n')}`
      : `# 他上次整理以后没有新说的话：二这次不写`)
}

/**
 * 他这个人那页的增删由程序做（11-30 记 45）：模型只回"加：…""删：…"几行，程序照着改现在那页——删照抄的那条（对不上的不删），加的接在后面。
 * 11-30 真跑：让模型交回整页、在上面改，flash 只回了新加的一条，前面十条全没了。回 { 页, 改了 }。
 */
export function 照增删改(现文, 回文) {
  const 平 = 行 => String(行).replace(/^\s*[-*•]\s*/, '').replace(/\s+/g, ' ').trim()
  let 行们 = String(现文 ?? '').split('\n').filter(行 => 行.trim())
  let 改了 = false
  for (const 原 of String(回文 ?? '').split('\n')) {
    const m = 平(原).match(/^(加|删)\s*[:：]\s*(.+)$/)
    if (!m) continue
    const 条 = 平(m[2])
    if (!条 || 条 === '……') continue
    if (m[1] === '删') { const 前 = 行们.length; 行们 = 行们.filter(行 => 平(行) !== 条); 改了 ||= 行们.length !== 前 }
    else if (!行们.some(行 => 平(行) === 条)) { 行们.push(`- ${条}`); 改了 = true }
  }
  return { 页: 行们.join('\n'), 改了 }
}

/** 拆它回的格子：{ 项目, 这个人 }；去掉包着的 ```，格子行后面的半句说明不要。 */
export function 拆梦(回) {
  const 文 = String(回 ?? '').trim().replace(/^```[^\n]*\n([\s\S]*?)\n?```$/, '$1')
  const 取 = re => (文.match(re)?.[1] ?? '').trim().replace(/^……$/, '')
  return { 项目: 取(/【项目】[^\n]*\n([\s\S]*?)(?=【用户这个人】|$)/), 这个人: 取(/【用户这个人】[^\n]*\n([\s\S]*)$/) }
}

let 跑着 = null
const 待 = new Set(), 定时们 = new Map()

/** 做一次（不查条件）。回 { 项目, 这个人 } 或 null（没有问、没有新的、没做成）。 */
export async function 做梦(根, 因 = '') {
  if (!问) return null
  if (跑着) { 待.add(resolve(String(根))); return null }
  const 夹 = resolve(String(根)), 开始 = new Date().toISOString()
  const 全们 = 全部原话(), 欠 = 欠的(根, 全们), 新 = 他的新话(全们)
  if (!欠.新们.length) return null
  跑着 = 夹
  try {
    写状态(夹, { 上次: 开始 })
    const 回 = await 问(根, 填(段('dreaming'), { project: 蓝图名(根) }), 拼(根, 全们))
    const 两份 = 拆梦(回)
    if (!两份.项目 && !两份.这个人) { 喊(`${蓝图名(根)} 的 dreaming 没照格子回${因 ? `（${因}）` : ''}`); return null }
    if (两份.项目) 写文件(项目记忆文件Of(根), 项目页头(开始, 根, 两份.项目) + 两份.项目 + '\n')
    // 这个人那页：只在送了新话时改；回空的算不用改。送过的新话都算整理过了。
    if (!新.们.length) 两份.这个人 = ''
    // 他这个人那页：回的是"加：""删："几行，程序在现在那页上改；没改动就不写（11-30 记 45）。
    if (两份.这个人) {
      const { 页, 改了 } = 照增删改(读用户这个人()?.文 || '', 两份.这个人)
      if (改了 && 页.trim()) 写文件(用户这个人文件(), 头(开始, '用户这个人', 这个人说明) + 页 + '\n')
    }
    if (新.们.length) 写状态(这个人键, { 到: new Date(新.到).toISOString() })
    写状态(夹, { 到: new Date(欠.最后).toISOString() })
    return 两份
  } catch (e) { 喊(`${蓝图名(根)} 的 dreaming 没做成`, e); return null }
  finally {
    跑着 = null
    const 下 = [...待]; 待.clear()
    for (const 别 of 下) 查(别)
  }
}

/** 查一次：该做就做；要等就定时再查；还没到，定一个"静等"以后的再查（他一直不说话就算闲下来）。 */
export function 查(根) {
  if (!问 || !根) return
  const 夹 = resolve(String(根))
  clearTimeout(定时们.get(夹))
  const 判 = 该做吗(夹)
  const 定 = ms => { const t = setTimeout(() => { 定时们.delete(夹); 查(夹) }, 限(Math.max(1000, ms))); t.unref?.(); 定时们.set(夹, t) }
  const 有新 = () => { const 有 = 欠的(夹).新们.length > 0; 记等(夹, 有); return 有 }
  if (判?.做) { 记等(夹, true); void 做梦(夹, 判.做).then(() => { if (有新()) 定(梦设置.静等) }); return }
  if (判?.等) { 记等(夹, true); return 定(判.等) }
  if (有新()) 定(梦设置.静等 + 1000)
}

听记原话(根 => 查(根))

/** 测试用：等跑着的做完；清掉定时器。 */
export async function 等梦() { for (let i = 0; i < 500 && 跑着; i++) await new Promise(好 => setTimeout(好, 10)) }
export function 停梦() { for (const t of 定时们.values()) clearTimeout(t); 定时们.clear(); 待.clear(); clearTimeout(重开查); 重开查 = null }
