import { randomUUID } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { 事务 } from '../../defaults/src/内核/库.js'
import { 附卡过滤 } from './资产版本.js'

const 已初始化 = new Set()

/** 把示例一次性登记成本机资产，并将旧版隐藏项迁入同一回收站。 */
export function 导入本机示例({ 根, 例夹, 类型, 认名, 读取, 旧回收键, 跳过 = [] }) {
  if (!existsSync(例夹)) return
  const 记录文件 = join(根, '.示例' + 类型 + '导入.db')
  if (已初始化.has(记录文件) && existsSync(记录文件)) return
  mkdirSync(根, { recursive: true })
  const 库 = new DatabaseSync(记录文件)
  try {
    库.exec('PRAGMA busy_timeout = 5000; CREATE TABLE IF NOT EXISTS 导入 (示例 TEXT PRIMARY KEY)')
    const 已导入 = 库.prepare('SELECT 1 FROM 导入 WHERE 示例 = ?')
    const 记录 = 库.prepare('INSERT INTO 导入 VALUES (?)')
    let 旧隐藏 = []
    try { 旧隐藏 = JSON.parse(readFileSync(join(根, '.删掉的.json'), 'utf8')) } catch {}
    const 藏 = new Set(Array.isArray(旧隐藏) ? 旧隐藏.map(名 => String(名 ?? '').trim()) : [])
    const 本机名 = new Set(读取(根).map(项 => 项.名))
    for (const 示例 of 读取(例夹)) {
      const 名 = 认名(示例.名)
      if (跳过.includes(名) || 已导入.get(名)) continue
      事务(库, () => {
        if (已导入.get(名)) return
        const 隐藏 = 藏.has(名)
        const 目标 = 隐藏 ? join(根, '.回收站', 旧回收键(名)) : join(根, 名)
        if (!existsSync(目标) && (隐藏 || !本机名.has(名))) {
          mkdirSync(dirname(目标), { recursive: true })
          const 暂 = join(根, '.导入示例' + 类型 + '-' + randomUUID())
          try {
            cpSync(示例.夹, 暂, { recursive: true, filter: 附卡过滤 })
            renameSync(暂, 目标)
          } finally { rmSync(暂, { recursive: true, force: true }) }
        }
        记录.run(名)
      })
    }
    已初始化.add(记录文件)
  } finally { 库.close() }
}
