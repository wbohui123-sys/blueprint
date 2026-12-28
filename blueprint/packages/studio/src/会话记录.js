import { createReadStream } from 'node:fs'
import { lstat, readdir } from 'node:fs/promises'
import { createInterface } from 'node:readline'

export const 忽略不存在 = error => {
  if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error
}
export const 目录 = path => readdir(path, { withFileTypes: true }).catch(error => { 忽略不存在(error); return [] })
export const 文件状态 = path => lstat(path).catch(忽略不存在)
export const 读JSON = text => { try { return JSON.parse(text) } catch { return null } }
export const 时间Of = 值 => Number.isFinite(值) ? 值 : Date.parse(值) || 0
export const 取消息 = (role, text, at, model, provider) => ({ role, text, at: 时间Of(at), model, provider })
export const 文Of = content => typeof content === 'string' ? content
  : (Array.isArray(content) ? content : []).filter(块 => 块?.type === 'text' && typeof 块.text === 'string').map(块 => 块.text).join('\n')
export const 短标题 = 文 => 文.replace(/\s+/g, ' ').trim().slice(0, 60)

export async function* 读记录(文件) {
  const 流 = createReadStream(文件, { encoding: 'utf8' })
  const 行们 = createInterface({ input: 流, crlfDelay: Infinity })
  try {
    for await (const 行 of 行们) { const 记录 = 读JSON(行); if (记录) yield 记录 }
  } catch (error) { 忽略不存在(error) }
  finally { 流.destroy() }
}
