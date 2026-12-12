/**
 * 在插槽页上就地改、新写节点身上的每一条（用户 11-15：「所有的都可以直接在这个工具页看到，都可以添加删除修改」）。
 *
 * 一条就是一个节点插件：在哪个时刻（段是 tactic，写一句什么时候）、放什么（文件夹里的 .md）。没有停不停（11-22 段二撤了关卡）。
 * 管多大（只这个节点、这一类型、全部节点）不在插件里，看块的文件夹放在框架的哪一层：按层存、按层拿走在 框架.js（`存到层`、`从层拿走`，11-18）。
 *
 * 都写在这个项目那一层（`.blueprint/plugins/`）：改的是自带的或用户那一层的，先把整个文件夹拷进项目那一层再改，
 * 同名的项目那一层盖住下面（插件目录.js），别的项目不受影响。带代码的插件拷过来时 `code:` 改指原来那份代码的绝对路径，
 * 代码照旧，它说的字（`钩.文字(...)` 从插件文件夹读）用拷过来改过的。带代码的那几条，时刻由代码定，这里只改字。
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, isAbsolute, join, resolve } from 'node:path'
import { parseDocument, stringify } from 'yaml'
import { 插件们, 项目夹, 读插件, 文字路径 } from './插件目录.js'
import { 块夹, 挪块, 新块夹, 位置Of, 是只读层, 拆块号 } from './框架.js'

/** 名字里带 `/` 的是框架里的一块（`范围/位置/块名`，框架.js）。 */
const 是块号 = 名 => String(名).includes('/')

/** 能放一条的时刻：键（插槽页的格键）→ 钩子的 when／match。开工、交出去前、中间（tactic）以外的都在「全程」。 */
export const 时刻们 = Object.freeze({
  start: { when: 'start' },
  tactic: { when: 'tactic' },
  'turn-start': { when: 'turn-start' },
  step: { when: 'step' },
  'turn-end': { when: 'turn-end' },
  'after-compaction': { when: 'after-compaction' },
  'tool:bash': { when: 'on-tool', match: { tools: ['bash'] } },
  'tool:write,edit': { when: 'on-tool', match: { tools: ['write', 'edit'] } },
})

/** 一个钩子（声明里的原样）落在哪个时刻键：和插槽页的格键一样。 */
export const 时刻键 = 钩 => 钩?.how === 'mount' ? 'mount'
  : 钩?.when === 'on-tool' ? `tool:${(钩.match?.tools || []).join(',')}${钩.match?.after ? ':after' : ''}`
  : 钩?.when === 'on-content' ? `content:${(钩.match?.keywords || []).join(',')}`
  : String(钩?.when ?? '')

export const 是程序 = 插 => (插?.钩们 || []).some(钩 => 钩?.run !== undefined)
const 夹里的 = (夹, 文件) => {
  const p = resolve(夹, String(文件))
  if (!p.startsWith(resolve(夹))) throw new Error(`文字文件出了插件文件夹：${文件}`)
  return p
}

/** 这一条说的字：[{ 文件, 文 }]，原样带注释。不带代码的是钩子 text 指的那几份；带代码的是文件夹里所有 .md（代码按名字读）。 */
export function 条文字们(插) {
  if (!插?.夹 || 插.底座) return []
  const 文件们 = 是程序(插)
    ? (() => { try { return readdirSync(插.夹).filter(名 => 名.endsWith('.md') && 名 !== 'PLUGIN.md').sort() } catch { return [] } })()
    : [...new Set((插.钩们 || []).map(钩 => 钩?.text).filter(Boolean).map(String))]
  return 文件们.map(文件 => {
    try { const p = 文字路径(插, 文件); return { 文件, 文: existsSync(p) ? readFileSync(p, 'utf8') : '' } } catch { return { 文件, 文: '' } }
  })
}

const 拆头 = 全文 => {
  const 文 = 全文.replace(/^﻿/, ''), 头 = 文.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
  if (!头) throw new Error('PLUGIN.md 开头没有声明')
  return { 声明: parseDocument(头[1]), 身: 文.slice(头[0].length) }
}
const 合头 = (声明, 身) => `---\n${声明.toString()}---\n${身.replace(/^(?!\n)/, '\n')}`

/** 把一条拷进项目那一层（已经在就原地）。返回 { 夹, 插 }。 */
function 拿到项目里(根, 名) {
  // 11-16 起块就在项目的框架里，原地改，不用拷。
  if (是块号(名)) {
    // 自带那层只读（11-24）：要改先由 框架.js 的 存到层 拷到别的一层，这里只改拷过去的那份。
    if (是只读层(拆块号(名).范围)) throw new Error('这一块是自带的：先选一层存，再改')
    const 夹 = 块夹(根, 名)
    if (!existsSync(join(夹, 'PLUGIN.md'))) throw new Error(`框架里没有这一块：${名}`)
    return { 夹, 插: 读插件(夹, '项目') }
  }
  const 原 = 插件们(根).get(String(名))
  if (!原 || 原.错们.length) throw new Error(`找不到这一条：${名}`)
  if (原.底座) throw new Error(`${名} 是底座的一种做法，在全局设置里选`)
  if (原.层 === '项目') return { 夹: 原.夹, 插: 原 }
  const 夹 = join(项目夹(根), 原.名)
  mkdirSync(项目夹(根), { recursive: true })
  cpSync(原.夹, 夹, { recursive: true })
  const 外头的 = (原.钩们 || []).map((钩, 第) => [第, 钩?.text]).filter(([, t]) => typeof t === 'string' && t.startsWith('@'))
  if ((typeof 原.代码 === 'string' && !isAbsolute(原.代码)) || 外头的.length) {
    const 路径 = join(夹, 'PLUGIN.md'), { 声明, 身 } = 拆头(readFileSync(路径, 'utf8'))
    if (typeof 原.代码 === 'string' && !isAbsolute(原.代码)) 声明.set('code', resolve(原.夹, 原.代码))
    // 引的是 `@提示词/…` 那一份（系统说明、岗位页）：整篇拷进来、改成引这里的，原件不动（11-16）。
    for (const [第, t] of 外头的) {
      writeFileSync(join(夹, basename(t)), readFileSync(文字路径(原, t), 'utf8'))
      声明.setIn(['hooks', 第, 'text'], basename(t))
    }
    writeFileSync(路径, 合头(声明, 身))
  }
  return { 夹, 插: 读插件(夹, '项目') }
}

/**
 * 改一条：标题、说的字（{ 文件: 文 }）；不带代码、只有一个钩子的还能改时刻、什么时候（段）。
 * 返回写到的文件夹。
 */
export function 改条(根, 名, { 标题, 字们 = {}, 时刻, 什么时候 } = {}) {
  const { 夹, 插 } = 拿到项目里(根, 名)
  const 路径 = join(夹, 'PLUGIN.md'), { 声明, 身 } = 拆头(readFileSync(路径, 'utf8'))
  if (标题 !== undefined) {
    const 题 = String(标题).trim()
    if (!题) throw new Error('要有个标题')
    声明.set('title', 题)
  }
  const 可改形 = !是程序(插) && (插.钩们 || []).length === 1
  if (可改形 && (时刻 !== undefined || 什么时候 !== undefined)) {
    const 原 = 声明.toJS().hooks[0]
    const 钩 = { ...原 }
    if (时刻 !== undefined) {
      const 到 = 时刻们[String(时刻)]
      if (!到) throw new Error(`不认识的时刻：${时刻}`)
      if ((原.when === 'tactic') !== (到.when === 'tactic')) throw new Error('段和到点就放的不能互相挪：段要写什么时候，到点就放的是系统定时')
      钩.when = 到.when; 钩.match = 到.match ? structuredClone(到.match) : undefined
    }
    if (什么时候 !== undefined && 钩.when === 'tactic') 钩.cue = String(什么时候).trim() || undefined
    // 在原来那段上逐个键改，没动的键和注释留着。
    const 节 = 声明.getIn(['hooks', 0])
    for (const 键 of new Set([...Object.keys(原), ...Object.keys(钩)])) {
      if (钩[键] === undefined) { if (键 in 原) 节.delete(键) }
      else if (JSON.stringify(钩[键]) !== JSON.stringify(原[键])) 节.set(键, 声明.createNode(钩[键]))
    }
  }
  for (const [原名, 文] of Object.entries(字们 || {})) {
    const 文件 = 原名.startsWith('@') ? basename(原名) : 原名
    if (!条文字们(插).some(字 => 字.文件 === 文件)) throw new Error(`${名} 没有这份字：${原名}`)
    writeFileSync(夹里的(夹, 文件), `${String(文 ?? '').replace(/\s+$/, '')}\n`)
  }
  writeFileSync(路径, 合头(声明, 身))
  const 新 = 读插件(夹, '项目')
  if (新.错们.length) throw new Error(`存完读不回来：${新.错们.join('；')}`)
  if (!是程序(新) && 新.钩们.some(钩 => 钩.text && !条文字们(新).find(字 => 字.文件 === 钩.text)?.文.trim())) throw new Error('要写放什么：空着这一条什么也不放')
  // 框架里的块换了时刻、落到别的位置，文件夹跟着挪（文件夹放在哪就是在哪）。返回新编号。
  return 是块号(名) ? 挪块(根, 名) : 夹
}

/** 新写一条，放在项目那一层（给了范围就放进框架那一层）。管给谁看范围，不在插件里写 kinds。返回插件名或块的编号。 */
export function 新条(根, { 标题, 时刻, 什么时候 = '', 文字 = '', 范围 = null }) {
  const 题 = String(标题 ?? '').trim(), 文 = String(文字 ?? '').replace(/\s+$/, '')
  const 到 = 时刻们[String(时刻)]
  if (!题) throw new Error('要有个标题')
  if (!到) throw new Error(`不认识的时刻：${时刻}`)
  const 段 = 到.when === 'tactic'
  if (!文.trim()) throw new Error(段 ? '段要写插什么：空着选择机不会挑它' : '要写放什么')
  const 目录 = 插件们(根), 前缀 = 段 ? 'stage' : 'item'
  let 名 = `${前缀}-${Date.now().toString(36)}`
  for (let i = 2; 目录.has(名) || (根 && existsSync(join(项目夹(根), 名))); i++) 名 = `${前缀}-${Date.now().toString(36)}-${i}`
  const 钩 = { when: 到.when, ...(到.match ? { match: structuredClone(到.match) } : {}), how: 'insert' }
  if (段 && String(什么时候).trim()) 钩.cue = String(什么时候).trim()
  钩.text = '放什么.md'
  const 声明 = {
    name: 名, title: 题, summary: 段 ? '一段，用户在插槽页写的。什么时候用由选择机选。' : '用户在插槽页写的一条。',
    icon: 段 ? 'tactic' : 'dot', version: 1, protocol: 1, hooks: [钩],
  }
  // 给了范围（11-16 起插槽页都给）：直接写进这个项目框架里那个范围、那个位置；返回块的编号。
  const 落处 = 范围 ? 新块夹(根, 范围, 位置Of({ 钩们: [钩] }), 名) : null
  if (!落处 && !根) throw new Error('没有项目也没给范围，不知道写到哪')
  const 夹 = 落处 ? 落处.夹 : join(项目夹(根), 名)
  mkdirSync(夹, { recursive: true })
  writeFileSync(join(夹, '放什么.md'), `${文}\n`)
  writeFileSync(join(夹, 'PLUGIN.md'), `---\n${stringify(声明)}---\n\n用户在插槽页新写的（${new Date().toISOString().slice(0, 10)}）。\n`)
  const 新 = 读插件(夹, '项目')
  if (新.错们.length) throw new Error(`写完读不回来：${新.错们.join('；')}`)
  return 落处 ? 落处.号 : 名
}
