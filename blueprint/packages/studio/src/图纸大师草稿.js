import { mkdirSync, renameSync, rmdirSync } from 'node:fs'
import { lstat, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { 安放模板节点, 模板草稿夹 } from '../../host/src/模板.js'
import { 信息库路径, 关信息库, 文档夹 } from '../../defaults/src/内核/index.js'
import { 保存手动项目名称 } from './借来的/项目名称.js'

export const 提炼草稿目录名 = '.图纸大师草稿'
export const 选提炼草稿目录 = (模板目录 = 模板草稿夹()) => join(模板目录, 提炼草稿目录名)

const 图纸目录名 = '图纸'
const 来源标记名 = '.图纸大师来源'
const 打开中的草稿 = new Map()

const 查看 = 路径 => lstat(路径).catch(error => { if (error.code !== 'ENOENT') throw error; return null })

async function 读已安放草稿(目录, id) {
  const 目录信息 = await 查看(目录)
  if (!目录信息) return null
  const 路径 = join(目录, 图纸目录名), 来源 = join(路径, 来源标记名)
  if (目录信息.isDirectory() && (await 查看(路径))?.isDirectory() && (await 查看(join(路径, 文档夹)))?.isDirectory()) {
    const 标记 = await 查看(来源)
    if (标记?.isFile() && 标记.size === id.length + 1 && (await readFile(来源, 'utf8')) === `${id}\n`
      && (await 查看(信息库路径(路径)))?.isFile()) return 路径
  }
  throw new Error('图纸大师的草稿目录已被占用')
}

async function 安放草稿(目录, { id, 名字, 节点们 }, 打开项目) {
  const 最终目录 = join(目录, id)
  const 已安放 = await 读已安放草稿(最终目录, id)
  if (已安放) return 已安放

  const 临时目录 = await mkdtemp(join(目录, '.准备图纸-'))
  const 临时图纸 = join(临时目录, 图纸目录名)
  try {
    await mkdir(临时图纸)
    const { 根 } = await 打开项目(临时图纸)
    if (根 !== 临时图纸) throw new Error('草稿项目路径发生变化')
    await 保存手动项目名称(根, 名字)
    await 安放模板节点(根, 节点们)
    await writeFile(join(临时图纸, 来源标记名), `${id}\n`, { flag: 'wx', mode: 0o600 })
    关信息库(根)

    // 独占目录取得发布权。移动整张已经写好的图，打开时不可能读到只放完一部分的节点。
    try { mkdirSync(最终目录, { mode: 0o700 }) }
    catch (error) {
      if (error.code !== 'EEXIST') throw error
      const 已有 = await 读已安放草稿(最终目录, id)
      if (!已有) throw error
      return 已有
    }
    const 图纸路径 = join(最终目录, 图纸目录名)
    try { renameSync(临时图纸, 图纸路径) }
    catch (error) {
      try { rmdirSync(最终目录) } catch { /* 仅清除这次声明的空目录。 */ }
      throw error
    }
    return 图纸路径
  } finally {
    关信息库(临时图纸)
    await rm(临时目录, { recursive: true, force: true })
  }
}

/** 同一份提炼草稿重复打开时，接着编辑已经落地的那张图。 */
export async function 打开提炼草稿(草稿, { 打开项目, 模板目录 = 模板草稿夹() }) {
  const id = typeof 草稿.id === 'string' ? 草稿.id.toLowerCase() : ''
  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/.test(id)) throw new Error('无法识别这份图纸草稿')
  await mkdir(模板目录, { recursive: true })
  const 目录 = 选提炼草稿目录(await realpath(模板目录))
  await mkdir(目录, { recursive: true, mode: 0o700 })
  if (!(await lstat(目录)).isDirectory()) throw new Error('图纸大师的草稿目录不可用')

  const 键 = join(目录, id)
  if (!打开中的草稿.has(键)) {
    const 请求 = 安放草稿(目录, { ...草稿, id }, 打开项目).finally(() => 打开中的草稿.delete(键))
    打开中的草稿.set(键, 请求)
  }
  const 路径 = await 打开中的草稿.get(键)
  return { 路径, 名字: 草稿.名字, 模板草稿: { 原名: '', 名字: 草稿.名字, 一句: 草稿.一句, 待验证: 草稿.待验证 ?? [] } }
}
