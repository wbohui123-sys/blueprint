/**
 * 读 `提示词/` 下的页：开场的四段、工具说明、分段说明。每次现读，改了文字不用重启。
 */
import { readFileSync, writeFileSync } from 'node:fs'

const 夹 = new URL('../提示词/', import.meta.url)
const 读 = 路径 => readFileSync(new URL(路径, 夹), 'utf8').replace(/<!--[\s\S]*?-->/g, '').trim()

/** 读 `提示词/` 下的一份（比如 `分段说明.md`）。 */
export const 读提示 = 文件 => 读(文件)

/** 一份页里【名字】后面那一段（到下一个【为止）。 */
export function 节选(文件, 名) {
  const 全文 = 读(文件), 头 = `【${名}】`, 起 = 全文.indexOf(头)
  if (起 < 0) throw new Error(`${文件} 里没有 ${头}`)
  const 止 = 全文.indexOf('【', 起 + 头.length)
  return 全文.slice(起 + 头.length, 止 < 0 ? undefined : 止).trim()
}

/** 改一份页里【名字】后面那一段（插槽页上改开场，11-24）：只换那一段，开头的注释和别的段原样留着。 */
export function 改节(文件, 名, 新) {
  const 址 = new URL(文件, 夹), 全文 = readFileSync(址, 'utf8'), 头 = `【${名}】`
  const 注 = 全文.match(/^\s*<!--[\s\S]*?-->/)?.[0].length ?? 0, 起 = 全文.indexOf(头, 注)
  if (起 < 0) throw new Error(`${文件} 里没有 ${头}`)
  const 止 = 全文.indexOf('【', 起 + 头.length)
  writeFileSync(址, 全文.slice(0, 起 + 头.length) + '\n' + String(新 ?? '').trim() + '\n' + (止 < 0 ? '' : '\n' + 全文.slice(止)))
}

/** 工具说明：`工具.md` 里【名字】后面那一段。 */
export const 工具说明 = 名 => 节选('工具.md', 名)
