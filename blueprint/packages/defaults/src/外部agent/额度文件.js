/**
 * 外部 agent 的额度存档（11-27）：额度是账户的，不分项目、不分节点，按机器存最后读到的一份（`~/.blueprint/<名>-额度.json`，带时间）。
 * Codex额度.js、Claude额度.js 共用这两个：读一份、整份换掉（先写临时文件再改名，读的人不会读到半份）。
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

/** { 时, 桶（原样）, 额度（规整好的） }；没有、坏了 → null。 */
export function 读额度文件(路径) {
  try { const 存 = JSON.parse(readFileSync(路径, 'utf8')); return 存 && typeof 存 === 'object' && 存.时 ? 存 : null } catch { return null }
}
export function 写额度文件(路径, 存) {
  try {
    mkdirSync(dirname(路径), { recursive: true })
    const 临 = `${路径}.${process.pid}.tmp`
    writeFileSync(临, JSON.stringify(存))
    renameSync(临, 路径)
  } catch { /* 存不下就只这一次用 */ }
  return 存
}
