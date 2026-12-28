// Agent 开关在本机共用。模型和偏好是新建项目的初始值。
import { existsSync, readFileSync } from 'node:fs'
import { mkdir, writeFile, rename, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { 验子代理设置 } from './开关.js'
import { 外部Agent们 } from './目录.js'

// 旧版的总开关作为初始值，随后各 Agent 独立保存。
const 规范共享能力 = raw => Object.fromEntries(外部Agent们.map(({ key }) => [key, typeof raw === 'boolean' ? raw : raw?.[key] !== false]))
const 规范常驻 = raw => Object.fromEntries(外部Agent们.filter(({ key }) => raw?.[key] === true).map(({ key }) => [key, true]))

export function Agent设置数据根(仓库根 = fileURLToPath(new URL('../../../../..', import.meta.url))) {
  return resolve(process.env.BLUEPRINT_DATA_HOME || (existsSync(join(仓库根, 'blueprint', 'packages'))
    ? 仓库根 : join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'blueprint')))
}

export function 创建Agent默认设置(dataRoot = Agent设置数据根()) {
  const file = join(dataRoot, 'Agent默认设置.json')
  function readSync() {
    try {
      const value = JSON.parse(readFileSync(file, 'utf8'))
      if (value.version !== 1 || !value.设置 || typeof value.设置 !== 'object' || Array.isArray(value.设置)) throw new Error('记录格式无效')
      return { ...验子代理设置(value.设置), 共享能力: 规范共享能力(value.设置.共享能力), 常驻: 规范常驻(value.设置.常驻),
        Magpie启用: value.设置.Magpie启用 !== false, 设过: true }
    } catch (error) {
      if (error.code === 'ENOENT') return { ...验子代理设置(), 共享能力: 规范共享能力(), 常驻: {}, Magpie启用: true, 设过: false }
      throw new Error(`Agent 默认设置读不懂：${error.message}`)
    }
  }
  async function write(raw) {
    const 旧 = raw?.共享能力 === undefined || raw?.常驻 === undefined || raw?.Magpie启用 === undefined ? readSync() : null
    const 设置 = { ...验子代理设置(raw),
      共享能力: raw?.共享能力 === undefined ? 旧.共享能力 : 规范共享能力(raw.共享能力),
      常驻: raw?.常驻 === undefined ? 旧.常驻 : 规范常驻(raw.常驻),
      Magpie启用: raw?.Magpie启用 === undefined ? 旧.Magpie启用 : raw.Magpie启用 !== false }
    await mkdir(dataRoot, { recursive: true })
    const temporary = join(dataRoot, `.Agent默认设置-${randomUUID()}.json`)
    try {
      await writeFile(temporary, JSON.stringify({ version: 1, 设置 }, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
      await rename(temporary, file)
    } finally { await rm(temporary, { force: true }) }
    return { ...设置, 设过: true }
  }
  return { read: async () => readSync(), readSync, write }
}
