/**
 * 能派的外部节点（11-25 用户：「codex 节点和 Claudecode节点只有检测通过三个灯全绿的时候才进入可排节点名单，不然不出现，不然会错派」）。
 *
 * 三盏灯：程序、登录、测试（加节点面板「外置」那一块，接口是 studio 的 /studio/api/subagents）。测试记录是本机共用的一份文件，
 * 测试通过时程序和登录必然是亮的；重新登录、或者检测时程序不在／没登录，studio 会把这家的测试记录删掉（`子代理.js`）。
 * 宿主用本机保存的开关和测试记录决定 propose_nodes 能否选择外部节点。
 */
import { readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { 外部Agent们 } from './目录.js'
import { 创建Agent默认设置 } from './默认设置.js'
import { 读子代理开关 } from './开关.js'
import { 查Magpie, 用Magpie模型, Magpie测试键 } from './Magpie.js'

/** dsh 的会话存储根（sessionPersistence.root）→ 测试记录文件；没有 → null。studio 写、宿主读，同一份。 */
export const 测试记录文件 = 会话存储根 => typeof 会话存储根 === 'string' && 会话存储根 ? join(dirname(会话存储根), 'storages', 'blueprint_agents', '测试.json') : null

/** 测试记录里的键 → 节点类型。 */
export const 外置类型Of = Object.freeze(Object.fromEntries(外部Agent们.map(项 => [项.key, 项.类型])))

let 缓 = { 文件: null, 时: '', 记录: {} }
/** 文件没变不重读（studio 换文件是先写再改名，文件号会变）。 */
function 测试记录(文件) {
  if (!文件) return {}
  let 时
  try { const 状 = statSync(文件); 时 = `${状.mtimeMs}:${状.size}:${状.ino}` } catch { return {} }
  if (缓.文件 === 文件 && 缓.时 === 时) return 缓.记录
  let 记录 = {}
  try { 记录 = JSON.parse(readFileSync(文件, 'utf8')) } catch { 记录 = {} }
  缓 = { 文件, 时, 记录 }
  return 记录
}

export function 可派外置们(文件, 模型 = {}) {
  const 记录 = 测试记录(文件)
  return Object.entries(外置类型Of).filter(([键]) => {
    const model = 模型[键]?.model
    if (用Magpie模型(键, model)) {
      const 测 = 记录?.[Magpie测试键(键)]
      return 测?.通过 === true && 测.model === model
    }
    return 记录?.[键]?.通过 === true
  }).map(([, 型]) => 型)
}

/** 节点类型 → 测试记录、开关里的键。 */
export const 外置键Of = Object.freeze(Object.fromEntries(外部Agent们.map(项 => [项.类型, 项.key])))

// 工具说明和参数是同步读取的，复用本机网关最近的检测结果，不在列工具时请求网关。
let 网关目录 = null
export function 记分工网关(网关) {
  网关目录 = new Set(网关.已连接 ? 网关.模型们.map(行 => 行.id) : [])
}

/** 自动分工只选 Agent。DeepSeek Harness 对应普通节点，外置还要通过检测。 */
function 分工候选(根, 记录文件) {
  const 网关模型 = new Map()
  if (!根) return { 类型们: ['普通'], 网关模型 }
  let 设置, 模型
  try {
    设置 = 创建Agent默认设置().readSync()
    模型 = 读子代理开关(根).模型
  } catch { return { 类型们: [], 网关模型 } }
  const 外置 = 可派外置们(记录文件, 模型).filter(型 => {
    const key = 外置键Of[型]
    if (!设置.开关[key]) return false
    const model = 模型[key]?.model
    if (!用Magpie模型(key, model)) return true
    if (!设置.Magpie启用) return false
    网关模型.set(型, model)
    return true
  })
  return { 类型们: 设置.开关.dsh ? ['普通', ...外置] : 外置, 网关模型 }
}

function 按网关过滤({ 类型们, 网关模型 }) {
  if (!网关目录) return 类型们
  return 类型们.filter(型 => !网关模型.has(型) || 网关目录.has(网关模型.get(型)))
}

export const 可派节点类型 = (根, 记录文件) => 按网关过滤(分工候选(根, 记录文件))

/** 只有方案会用到 Magpie 时才即时查一次，覆盖仅剩一个 Agent 省略 type 的情况。 */
export async function 提交可派节点类型(根, 记录文件, nodes, 读网关 = 查Magpie) {
  const 候选 = 分工候选(根, 记录文件)
  if (!候选.网关模型.size || !Array.isArray(nodes) || !nodes.some(项 => {
    const 改 = String(项?.node ?? '').trim(), 型 = String(项?.type ?? '').trim()
    return !(改 && 项.delete === true) && (型 ? 候选.网关模型.has(型) : !改)
  })) return 按网关过滤(候选)
  记分工网关(await 读网关())
  return 可派节点类型(根, 记录文件)
}
