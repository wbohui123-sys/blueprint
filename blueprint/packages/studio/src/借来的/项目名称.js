// 从旧系统 node/src/项目名称.js 拷来（2026-11-09 搬回 Blueprint 前端时，旧包不复活，只拷这些纯小工具）。
import { readFile, writeFile, rename } from 'node:fs/promises'
import { join, basename } from 'node:path'
import { 目录键 } from '../../../defaults/src/项目路径.js'
import { randomUUID } from 'node:crypto'
const 文档夹名 = '系统文档'
/* 同一个项目的所有写排一条队（原 roster 的 排队）。 */
const 队 = new Map()
async function 排队(根, fn) {
  const key = 目录键(根)
  const 前 = 队.get(key) || Promise.resolve()
  const 这次 = 前.catch(() => {}).then(fn)
  队.set(key, 这次)
  try { return await 这次 } finally { if (队.get(key) === 这次) 队.delete(key) }
}

export const 项目待命名 = '正在理解任务…'
const 路径 = root => join(root, 文档夹名, '项目名称.json')
const listeners = new Set()
export const 听项目名称 = listener => { listeners.add(listener); return () => listeners.delete(listener) }
export function 自动项目目录名() {
  return '任务项目-' + new Date().toISOString().replace(/\D/g, '').slice(0, 17) + '-' + randomUUID().slice(0, 6)
}
export function 验项目显示名(value) {
  if (typeof value !== 'string' || !value.trim()) throw new Error('项目名称不能为空')
  const name = value.trim()
  if (/[\x00-\x1f\x7f]/.test(name) || [...name].length > 60) throw new Error('项目名称请用 60 字以内的一行文字')
  return name
}
export async function 读项目名称(root) {
  let text
  try { text = await readFile(路径(root), 'utf8') } catch (error) { if (error.code === 'ENOENT') return null; throw error }
  const value = JSON.parse(text)
  if (value?.version !== 1 || !['pending', 'automatic', 'manual'].includes(value.source)
    || typeof value.name !== 'string' || value.node !== '0') throw new Error('项目名称记录格式不正确')
  return value
}
export const 项目显示名 = (value, fallback) => value?.source === 'pending' ? 项目待命名 : value?.name || fallback
async function 保存(root, value) {
  const file = 路径(root), temp = file + '.tmp'
  await writeFile(temp, JSON.stringify(value, null, 2) + '\n'); await rename(temp, file)
  for (const listener of listeners) listener(root)
  return value
}
export function 初始化项目名称(root, name = '') {
  return 排队(root, async () => await 读项目名称(root) || 保存(root, {
    version: 1, name: name ? 验项目显示名(name) : '', source: name ? 'manual' : 'pending', node: '0',
  }))
}
export async function 需要项目短名(root, node) {
  return String(node) === '0' && (await 读项目名称(root))?.source === 'pending'
}
export function 采用接单短名(root, node, name) {
  if (String(node) !== '0') return Promise.resolve(null)
  return 排队(root, async () => {
    const old = await 读项目名称(root)
    if (old?.source !== 'pending') return old
    return 保存(root, { ...old, name: 验项目显示名(name), source: 'automatic' })
  })
}
/** 项目名还没人起过：等命名，或就是建项目时的默认（文件夹名）。用户手动起过的不算。 */
const 是默认名 = (值, root) => !值 || 值.source === 'pending' || 值.name === basename(root)
/**
 * 新项目开出第一个节点（11-29 用户：「新项目的初始名字，就是第一个节点的名字」「除非用户自己修改了」）：还是默认名才换成节点的名字。
 * `随节点` 记着这名字是照哪个节点抄的：首页第一句话随后单调模型给这个节点起正式的名（采用起的名），项目跟着换一次。回换没换。
 */
export function 采用节点名(root, name, 节点) {
  return 排队(root, async () => {
    const old = await 读项目名称(root)
    if (!是默认名(old, root)) return false
    await 保存(root, { version: 1, node: '0', ...(old || {}), name: 验项目显示名(name), source: 'automatic', 随节点: String(节点) })
    return true
  })
}
/** 第一句话起的名还用不用得上：项目名还是默认，或是照这个节点抄来的、用户没改过。 */
export const 等起名 = (值, root, 节点) => 是默认名(值, root) || (值.source === 'automatic' && 值.随节点 === String(节点))
/** 第一句话起的名（11-25）：`等起名` 才换成它，记成自动起的；用户手动起过就不动。回换没换。 */
export function 采用起的名(root, name, 节点) {
  return 排队(root, async () => {
    const old = await 读项目名称(root)
    if (!等起名(old, root, 节点)) return false
    const { 随节点, ...余 } = old || {}
    // `上次`：换掉的那个名字可能已经写进 dsh 工作区标题，同步时认得它是我们写的，不当成用户手改的。
    await 保存(root, { version: 1, node: '0', ...余, name: 验项目显示名(name), source: 'automatic', ...(随节点 ? { 上次: old.name } : {}) })
    return true
  })
}
export function 保存手动项目名称(root, name, workspace) {
  name = 验项目显示名(name)
  return 排队(root, async () => {
    // 先更新原生标题；投影重读与自动命名共用项目队列，手动提交始终取得最后决定权。
    if (workspace && workspace.title !== name) await workspace.setTitle(name)
    return 保存(root, { version: 1, ...(await 读项目名称(root)), name, source: 'manual', node: '0' })
  })
}
/** 项目的一句话说明（11-28 用户：「可以修改项目名字，还有一些信息」）：首页卡上名字下面那行；存在同一个 项目名称.json 里，不动名字。空字符串＝不要说明。 */
export function 保存项目说明(root, 说明) {
  if (typeof 说明 !== 'string') throw new Error('说明要是一段文字')
  const 字 = 说明.replace(/\s+/g, ' ').trim()
  if ([...字].length > 120) throw new Error('说明请写在 120 字以内')
  return 排队(root, async () => {
    const old = await 读项目名称(root)
    return 保存(root, { version: 1, name: basename(root), source: 'automatic', node: '0', ...(old || {}), 说明: 字 })
  })
}
export function 同步项目名称(root, workspace) {
  return 排队(root, async () => {
    const value = await 读项目名称(root)
    if (!value) return
    const title = 项目显示名(value, basename(root))
    if (workspace.title === title) return
    // 原生工作区也允许手动改名；与我们上次给出的占位不同的标题应当保留。
    if (workspace.title && ![basename(root), 项目待命名, value.上次].includes(workspace.title)) {
      await 保存(root, { ...value, name: 验项目显示名(workspace.title), source: 'manual' }); return
    }
    await workspace.setTitle(title)
  })
}
