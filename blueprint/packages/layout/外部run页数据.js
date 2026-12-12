import { 译 } from '../../../viewer/界面语言.js'
// 外部节点（Codex、Claude Code）对话页用的小字。原来「任务与执行记录」页的文案 11-26 随那页一起撤了。

/** 用时：「3 分 12 秒」「1 小时 5 分」。 */
export function 时长文(ms) {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return ''
  if (ms >= 3_600_000) return 译('{h} 小时 {m} 分', { h: Math.floor(ms / 3_600_000), m: Math.round((ms % 3_600_000) / 60_000) })
  if (ms >= 60_000) return 译('{m} 分 {s} 秒', { m: Math.floor(ms / 60_000), s: Math.round((ms % 60_000) / 1000) })
  return 译('{s} 秒', { s: Math.round(ms / 1000) })
}
