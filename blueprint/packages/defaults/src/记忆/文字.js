/**
 * 记忆给模型看的文字，都在 `defaults/提示词/记忆/说明.md`，按【名】分段（影子、影子·只缩略、转录两把工具的说明），
 * 每次现读，改了不用重启。11-18 dreaming 撤了，cookbook 原版搬进了 `回收站/驾驶舱-2026-11-18/`。
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const 夹 = new URL('../../提示词/记忆/', import.meta.url)
const 读 = 名 => readFileSync(fileURLToPath(new URL(名, 夹)), 'utf8')

/** 说明.md 里【名】那一段（去掉首尾空行）；没有 → 抛错，免得给模型一句空话。 */
export function 段(名) {
  const 们 = 读('说明.md').split(/^【([^】\n]+)】[ \t]*$/m)
  for (let i = 1; i < 们.length; i += 2) if (们[i] === 名) return 们[i + 1].trim()
  throw new Error(`提示词/记忆/说明.md 里没有【${名}】`)
}

/** 把 {名} 换成值（只换给了的；值里的 $ 不当特殊字符）。 */
export const 填 = (文, 值们) => String(文).replace(/\{([a-z_]+)\}/g, (全, 名) => (名 in 值们 ? String(值们[名]) : 全))

