/**
 * 装配：这个项目开局用的哪个预设、底座每样选了哪种做法、专家配给了谁（平台说明 四、五）。存在项目的 `系统文档/装配.json`：
 *   { version, preset, sockets: { memory: 'dreaming-memory' }, experts: { D1: ['blender'] } }
 * 11-16 起节点身上的块不在这里记：项目的 `系统文档/框架/` 就是全部（框架.js，用户：「前端显示与后端文件就是一个东西」）。
 * 没有装配文件时，照预设建一份（`预设们`）；预设里的块是同一个文件夹下的 `框架/`（自带的默认预设用 `blueprint/presets/default/框架/`）。
 */
import { 外部Agent们 } from '../../defaults/src/外部agent/目录.js'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { parse } from 'yaml'
import { bundle根 } from './插件目录.js'

export const 装配版本 = 1
export const 装配路径 = 根 => join(resolve(根), '系统文档', '装配.json')
export const 自带预设夹 = join(bundle根, 'presets')
/** 用户存的预设。测试时可以用环境变量 BLUEPRINT_PRESETS_DIR 换掉。 */
export const 用户预设夹 = () => process.env.BLUEPRINT_PRESETS_DIR || join(homedir(), '.blueprint', 'presets')

// 11-16 起节点身上的块在项目的框架里（框架.js），装配只剩：开局用的哪个预设、底座选了哪种、专家配给谁。
const 空装配 = () => ({ version: 装配版本, preset: null, sockets: {}, experts: {} })


/** 把读来的（或预设里写的）规整成一样的形状。 */
export function 规整(原) {
  const 装 = 空装配()
  if (!原 || typeof 原 !== 'object') return 装
  装.preset = 原.preset ?? null
  for (const [键, 值] of Object.entries(原.sockets ?? {})) if (值) 装.sockets[键] = String(值)
  for (const [号, 列] of Object.entries(原.experts ?? {})) 装.experts[号] = (Array.isArray(列) ? 列 : []).map(String).filter(Boolean)
  return 装
}

// ── 预设 ─────────────────────────────────────────────────────────────────────

/** 读一个预设文件夹（里面一份 PRESET.yaml）。 */
export function 读预设(夹, 层) {
  const 原 = parse(readFileSync(join(夹, 'PRESET.yaml'), 'utf8')) ?? {}
  return { 名: String(原.name ?? ''), 标题: String(原.title ?? 原.name ?? ''), 一句: String(原.summary ?? ''), 层, 夹, 装配: 规整({ ...原, preset: 原.name }) }
}

/** 看得到的预设：用户的盖自带的。 */
export function 预设们() {
  const 表 = new Map()
  for (const [层, 夹] of [['自带', 自带预设夹], ['用户', 用户预设夹()]]) {
    if (!existsSync(夹)) continue
    for (const 名 of readdirSync(夹)) {
      if (!existsSync(join(夹, 名, 'PRESET.yaml'))) continue
      try { const 预 = 读预设(join(夹, 名), 层); if (预.名) 表.set(预.名, 预) } catch {}
    }
  }
  return 表
}

/**
 * 框架里一种类型的文件夹叫什么（`系统文档/框架/<这个名字>/`）；`框架.js` 也从这里拿（11-22 自由蓝图）。
 * 类型四个：普通、专家、codex、claude-code（plan 是专家的一张系统自带大师卡，不是类型）；`普通` 没有自己的一夹，只有 `所有节点`。
 */
export const 类型夹名 = Object.freeze({ 专家: '专家', ...Object.fromEntries(外部Agent们.map(项 => [项.类型, 项.类型])) })
/** 装在整个项目（所有节点）上的那一夹。 */
export const 全部夹名 = '所有节点'

/**
 * 把现在这个项目另存成一个新预设（用户那一层）：底座选了什么写进 PRESET.yaml，框架整棵（只拷"所有节点"和各类型的，单个节点的不带）
 * 拷进同一个文件夹的 `框架/`，以后新项目选它就照它找（框架.js 逐层找）。跑着改的不写回原来的（用户 11-12）。
 */
export function 存成预设(根, { 名, 标题, 一句 = '' }) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(名 ?? ''))) throw new Error('预设的名字用小写字母、数字加连字符')
  const 装 = 读装配(根)
  const 夹 = join(用户预设夹(), 名)
  mkdirSync(夹, { recursive: true })
  const 文 = [`name: ${名}`, `title: ${JSON.stringify(标题 || 名)}`, `summary: ${JSON.stringify(一句)}`, `sockets: ${JSON.stringify(装.sockets)}`].join('\n')
  writeFileSync(join(夹, 'PRESET.yaml'), `${文}\n`)
  // 11-24 起框架逐层找：项目那层只放这个项目改过的，所有项目那层（用户那层的同名预设）放到处改过的；
  // 新预设拿这两层合起来（项目的盖住所有项目的），下面照旧是自带的（框架.js：用户自己存的预设没有自带同名的，用自带的 default）。
  const 位置们 = ['节点前', '轮前', '轮中', '轮后']
  for (const 源 of [join(用户预设夹(), String(装.preset || 'default'), '框架'), join(resolve(根), '系统文档', '框架')]) {
    if (!existsSync(源)) continue
    for (const 范名 of readdirSync(源)) {
      if (范名.startsWith('.') || ![全部夹名, ...Object.values(类型夹名)].includes(范名)) continue
      for (const 位置 of 位置们) {
        const 位夹 = join(源, 范名, 位置)
        if (!existsSync(位夹)) continue
        for (const 名 of readdirSync(位夹)) {
          if (名.startsWith('.')) continue
          for (const 别 of 位置们) rmSync(join(夹, '框架', 范名, 别, 名), { recursive: true, force: true })
          cpSync(join(位夹, 名), join(夹, '框架', 范名, 位置, 名), { recursive: true, dereference: true })
        }
      }
    }
  }
  return 夹
}

// ── 读写 ─────────────────────────────────────────────────────────────────────

const 缓存 = new Map()

/** 读这个项目的装配。没有文件：照 `默认预设` 建一份（预设找不到就是空的）。 */
export function 读装配(根, { 默认预设 = 'default' } = {}) {
  const 路径 = 装配路径(根)
  if (!existsSync(路径)) {
    const 预 = 预设们().get(默认预设)
    const 装 = 预 ? structuredClone(预.装配) : 空装配()
    写装配(根, 装)
    return structuredClone(装)
  }
  const 文 = readFileSync(路径, 'utf8')
  const 旧 = 缓存.get(路径)
  if (旧 && 旧.文 === 文) return structuredClone(旧.装)
  const 装 = 规整(JSON.parse(文))
  缓存.set(路径, { 文, 装 })
  return structuredClone(装)
}

/** 整份写回（先写临时文件再换名，写一半不会坏）。 */
export function 写装配(根, 装) {
  const 路径 = 装配路径(根)
  mkdirSync(dirname(路径), { recursive: true })
  const 文 = `${JSON.stringify({ ...规整(装), version: 装配版本 }, null, 2)}\n`
  const 临 = `${路径}.${process.pid}.tmp`
  writeFileSync(临, 文)
  renameSync(临, 路径)
  缓存.delete(路径)
}

export function 选底座(根, 底座, 做法) {
  const 装配 = 读装配(根)
  装配.sockets[String(底座)] = String(做法)
  写装配(根, 装配)
  return 装配
}

export function 配专家(根, 编号, 专家) {
  const 装配 = 读装配(根), 列 = (装配.experts[String(编号)] ||= [])
  if (!列.includes(String(专家))) 列.push(String(专家))
  写装配(根, 装配)
  return 装配
}

export function 撤专家(根, 编号, 专家) {
  const 装配 = 读装配(根), 列 = 装配.experts[String(编号)] || []
  装配.experts[String(编号)] = 列.filter(名 => 名 !== String(专家))
  写装配(根, 装配)
  return 装配
}

/** 一个节点配的专家：它自己的 ∪ 上面每一层的 ∪ 整个项目的（`experts.project`）。 */
export const 有效专家 = (装, 节点, 上面们 = []) => [...new Set([
  ...(装.experts.project || []), ...上面们.flatMap(号 => 装.experts[号] || []), ...(装.experts[节点.编号] || []),
])]
