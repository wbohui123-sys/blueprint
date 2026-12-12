/**
 * 能派的外部节点（11-25 用户：「codex 节点和 Claudecode节点只有检测通过三个灯全绿的时候才进入可排节点名单，不然不出现，不然会错派」）。
 *
 * 三盏灯：程序、登录、测试（加节点面板「外置」那一块，接口是 studio 的 /studio/api/subagents）。测试记录是本机共用的一份文件，
 * 测试通过时程序和登录必然是亮的；重新登录、或者检测时程序不在／没登录，studio 会把这家的测试记录删掉（`子代理.js`）。
 * 宿主用本机保存的开关和测试记录决定 propose_nodes 能否选择外部节点。
 */
import { readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { 创建Agent默认设置 } from './默认设置.js'

/** dsh 的会话存储根（sessionPersistence.root）→ 测试记录文件；没有 → null。studio 写、宿主读，同一份。 */
export const 测试记录文件 = 会话存储根 => typeof 会话存储根 === 'string' && 会话存储根 ? join(dirname(会话存储根), 'storages', 'blueprint_agents', '测试.json') : null

/** 测试记录里的键 → 节点类型。 */
export const 外置类型Of = Object.freeze({ codex: 'codex', claudeCode: 'claude-code' })

let 缓 = { 文件: null, 时: '', 们: [] }
/** 三盏灯全绿的外部节点类型：['codex', 'claude-code'] 的子集。文件没变不重读（看修改时间、大小、文件号；studio 换文件是先写再改名，文件号会变）。读不到 → []。 */
export function 可派外置们(文件) {
  if (!文件) return []
  let 时
  try { const 状 = statSync(文件); 时 = `${状.mtimeMs}:${状.size}:${状.ino}` } catch { return [] }
  if (缓.文件 === 文件 && 缓.时 === 时) return 缓.们
  let 记录 = {}
  try { 记录 = JSON.parse(readFileSync(文件, 'utf8')) } catch { 记录 = {} }
  const 们 = Object.entries(外置类型Of).filter(([键]) => 记录?.[键]?.通过 === true).map(([, 型]) => 型)
  缓 = { 文件, 时, 们 }
  return 们
}

/** 节点类型 → 测试记录、开关里的键。 */
export const 外置键Of = Object.freeze({ codex: 'codex', 'claude-code': 'claudeCode' })

/**
 * 本机开了这家、本机测试记录还通过，项目才能把它列入分工方案。
 */
export function 能派外置们(根, 记录文件) {
  if (!根) return []
  let 开 = {}
  try { 开 = 创建Agent默认设置().readSync().开关 } catch { return [] }
  return 可派外置们(记录文件).filter(型 => 开[外置键Of[型]] === true)
}
