/**
 * 插件目录：按三层找插件文件夹，读 PLUGIN.md，校验，按需载入代码（平台说明 3.2—3.4）。
 *
 * 三层，同名的前面盖后面：这个项目的 `.blueprint/plugins/` → 用户自己的 `~/.blueprint/plugins/` → Blueprint 自带的（`blueprint/plugins/`）。
 * 一个插件文件夹里：PLUGIN.md（开头一段 YAML 声明，正文给人看）＋钩子用的文字文件＋可选的代码（`code:`）。
 * 声明里写了 `socket:` 的是全局底座的一种做法，在全局设置里选，不装在节点上。
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve, isAbsolute, dirname } from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { parse } from 'yaml'

export const 协议版本 = 1
// 11-22 段二撤了关卡，只给关卡用的 finish（交回前）跟着撤。
export const 时机们 = Object.freeze(['start', 'turn-start', 'step', 'turn-end', 'on-tool', 'on-content', 'after-compaction', 'tactic'])
export const 插法们 = Object.freeze(['insert', 'shadow', 'mount'])
// 旧声明仍能读取和导出。实际供给节点的只有静态开场文字与手边技能。
export const 是开场文字 = 钩 => 钩?.when === 'start' && 钩.run === undefined && (钩.how ?? 'insert') === 'insert' && !!钩.text
export const 是挂载技能 = 钩 => 钩?.how === 'mount' && 钩.run === undefined && ['start', 'turn-start', 'step'].includes(钩.when)
export const 是现行文字块 = 插 => !插?.错们?.length && (插?.钩们 || []).some(钩 => 是开场文字(钩) || 是挂载技能(钩))
// 11-13 晚撤了 messaging（节点间通信）；11-22 段二撤了关卡，交接验证（handover）、人的通道（human）跟着撤。
export const 底座们 = Object.freeze(['memory', 'workspace', 'merge', 'skills'])

/** bundle 根（`blueprint/`）：桌面版里各包是拷进 node_modules 的，先按包名找；源码里按相对位置。 */
export const bundle根 = (() => {
  try { return dirname(createRequire(import.meta.url).resolve('@blueprint/bundle/package.json')) } catch {}
  return fileURLToPath(new URL('../../../', import.meta.url))
})()
/** Blueprint 自带的那一层：bundle 根下的 `plugins/`。 */
export const 自带夹 = join(bundle根, 'plugins')
export const 用户夹 = () => join(homedir(), '.blueprint', 'plugins')
export const 项目夹 = 根 => join(resolve(根), '.blueprint', 'plugins')

const 名字规矩 = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const 旧提示插件 = new Set(['tactic-list', 'talk-reminder', 'image-review', 'experts'])

/** 拆开 PLUGIN.md：开头 `---` 之间是声明，后面是给人看的说明。 */
export function 拆声明(全文) {
  const 文 = String(全文 ?? '').replace(/^﻿/, '')
  const 头 = 文.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
  if (!头) throw new Error('PLUGIN.md 开头要有一段 --- 包起来的声明')
  return { 声明: parse(头[1]) ?? {}, 说明: 文.slice(头[0].length).trim() }
}

/** 校验一份声明，返回问题清单（空的就是对的）。 */
export function 校验(声明) {
  const 错 = []
  const 要 = (条件, 话) => { if (!条件) 错.push(话) }
  const d = 声明 && typeof 声明 === 'object' ? 声明 : {}
  要(名字规矩.test(String(d.name ?? '')), 'name 要写，小写字母、数字加连字符')
  for (const 字段 of ['title', 'summary']) 要(String(d[字段] ?? '').trim(), `${字段} 要写`)
  要(d.version !== undefined && d.version !== null && String(d.version).trim(), 'version 要写')
  要(Number(d.protocol) === 协议版本, `protocol 要写 ${协议版本}（现在认的插件协议版本）`)
  if (d.socket !== undefined) 要(底座们.includes(d.socket), `socket 只能是 ${底座们.join('、')}`)
  const 钩们 = d.hooks ?? []
  要(Array.isArray(钩们), 'hooks 要是一个列表')
  // 没有钩子的节点插件也行：它是个开关，由结构那边的代码查装没装（比如「眼前的全局层」）。
  ;(Array.isArray(钩们) ? 钩们 : []).forEach((钩, 第) => {
    const 叫 = `hooks 第 ${第 + 1} 个`
    要(钩 && typeof 钩 === 'object', `${叫} 要是一段声明`)
    if (!钩 || typeof 钩 !== 'object') return
    要(时机们.includes(钩.when), `${叫}：when 只能是 ${时机们.join('、')}`)
    if (钩.run !== undefined) { 要(String(钩.run).trim() && d.code, `${叫}：写了 run 就要有 code`); return }
    要(插法们.includes(钩.how ?? 'insert'), `${叫}：how 只能是 ${插法们.join('、')}`)
    要(钩.weight === undefined && 钩.gate === undefined, `${叫}：关卡撤了（weight、gate 不认）`)
    // 11-13 晚：记忆不再走影子（图景四），影子的结果只插回正文（note）或只记（none）。
    if (钩.how === 'shadow') 要(['note', 'none'].includes(钩.shadow ?? 'note'), `${叫}：shadow 只能是 note（下一轮插回正文）、none（只记）`)
    if (['on-tool'].includes(钩.when)) 要(Array.isArray(钩.match?.tools) && 钩.match.tools.length, `${叫}：on-tool 要写 match.tools（工具名）`)
    if (['on-content'].includes(钩.when)) 要(Array.isArray(钩.match?.keywords) && 钩.match.keywords.length, `${叫}：on-content 要写 match.keywords（说到哪几个词）`)
    // tactic（11-14 起，11-18 由 salience 改名）：一个钩子就是一条 Tactic，只插进正文；cue 是"什么时候"的一段说明，可以空着（空着用正文开头一段）。
    if (钩.when === 'tactic') {
      要((钩.how ?? 'insert') === 'insert', `${叫}：tactic 只能插进正文（how: insert）`)
      要(钩.cue === undefined || 钩.cue === null || typeof 钩.cue === 'string', `${叫}：cue 写一段话（什么时候插）`)
      要(钩.handback === undefined || 钩.handback === null || typeof 钩.handback === 'string', `${叫}：handback 写一段话（交回物是什么、怎么交回）`)
    }
    要(钩.text || 钩.how === 'mount', `${叫}：要写 text（用哪个文字文件）`)
  })
  return 错
}

/** 读一个插件文件夹。坏了的也返回，带着 `错们`，界面上照样列出来、说为什么用不了。`适用`＝声明的 `kinds`：只给这几种类型的节点。 */
export function 读插件(夹, 层) {
  const 路径 = join(夹, 'PLUGIN.md')
  try {
    const { 声明, 说明 } = 拆声明(readFileSync(路径, 'utf8'))
    const 错们 = 校验(声明)
    return {
      名: String(声明.name ?? ''), 标题: String(声明.title ?? ''), 一句: String(声明.summary ?? ''), 标志: String(声明.icon ?? 'dot'),
      独立提示: 声明.standalonePrompt === true,
      版本: String(声明.version ?? ''), 协议: Number(声明.protocol), 底座: 声明.socket ?? null,
      钩们: Array.isArray(声明.hooks) ? 声明.hooks : [], 设置: 声明.settings && typeof 声明.settings === 'object' ? 声明.settings : {},
      代码: 声明.code ?? null, 适用: Array.isArray(声明.kinds) ? 声明.kinds.map(String) : null,
      说明, 夹, 层, 错们,
    }
  } catch (e) {
    return { 名: '', 标题: '', 一句: '', 标志: 'dot', 版本: '', 协议: NaN, 底座: null, 钩们: [], 设置: {}, 代码: null, 适用: null, 说明: '', 夹, 层, 错们: [`PLUGIN.md 读不了：${e.message}`] }
  }
}

const 子夹们 = 夹 => {
  if (!existsSync(夹)) return []
  return readdirSync(夹).filter(名 => !名.startsWith('.')).map(名 => join(夹, 名))
    .filter(p => { try { return statSync(p).isDirectory() && existsSync(join(p, 'PLUGIN.md')) } catch { return false } })
}

/**
 * 这个项目看得到的全部插件：名 → 插件。同名的前面盖后面（项目 → 用户 → 自带）。
 * 文件夹名字和声明的 name 对不上时照声明认。没有 name 的（坏了的）用文件夹名登记，好让界面列出来。
 */
export function 插件们(根, { 夹们 = null } = {}) {
  const 层们 = 夹们 ?? [
    ...(根 ? [{ 层: '项目', 夹: 项目夹(根) }] : []),
    { 层: '用户', 夹: 用户夹() },
    { 层: '自带', 夹: 自带夹 },
  ]
  const 表 = new Map()
  for (const { 层, 夹 } of [...层们].reverse()) {
    for (const p of 子夹们(夹)) {
      const 插 = 读插件(p, 层)
      if (旧提示插件.has(插.名)) continue
      表.set(插.名 || p.split(/[\\/]/).pop(), 插)
    }
  }
  return 表
}

/**
 * 默认搭配给模型看的页（`packages/defaults/提示词/`）。一个钩子的 text 写成 `@提示词/节点/director.md`，就直接用那一份（11-16：
 * 系统说明、岗位页这些用户自己在那里写，插槽页上它们也是一块；同一份字只在一处，不拷两份）。在项目里改它时，那一份整篇拷进项目那一层（条.js）。
 */
// 跟宿主引用 defaults 同一个相对位置：源码里是 packages/defaults，装成插件时是 node_modules/@blueprint/defaults（11-21）。
export const 提示词夹 = fileURLToPath(new URL('../../defaults/提示词', import.meta.url))
const 外头前缀 = '@提示词/'
/** 钩子 text 指的那个文件的真路径：插件文件夹里的，或 `@提示词/…`。出了各自的夹就报错。 */
export function 文字路径(插件, 文件) {
  const 写 = String(文件)
  const [夹, 名] = 写.startsWith(外头前缀) ? [提示词夹, 写.slice(外头前缀.length)] : [插件.夹, 写]
  const p = resolve(夹, 名)
  if (!p.startsWith(resolve(夹))) throw new Error(`${插件.名} 的文字文件出了它该在的夹：${文件}`)
  return p
}

/** 一个钩子用的文字：插件文件夹里的文件（或 `@提示词/…`），现读，去掉注释。 */
export function 钩子文字(插件, 文件) {
  if (!文件) return ''
  return readFileSync(文字路径(插件, 文件), 'utf8').replace(/<!--[\s\S]*?-->/g, '').trim()
}

const 代码缓存 = new Map()

/**
 * 载入插件的代码。`code:` 写相对插件文件夹的路径（`./code.js`），或者一个包：`{ package: '名字' }`。
 * 同一份只载一次。
 */
export async function 载代码(插件) {
  if (!插件?.代码) return null
  const 写的 = 插件.代码
  const 地址 = typeof 写的 === 'string'
    ? pathToFileURL(isAbsolute(写的) ? 写的 : resolve(插件.夹, 写的)).href
    : String(写的.package ?? '')
  if (!地址) throw new Error(`${插件.名} 的 code 没写对`)
  if (!代码缓存.has(地址)) 代码缓存.set(地址, import(地址))
  return 代码缓存.get(地址)
}
