/** 请 Worker 时能不能把一件活整个交给 Codex／Claude Code、交给它时用哪个模型几档思考、三家各自什么时候优先用（选择偏好）：每个项目一份（用户 10-17 定），
 * 项目保存模型和偏好；应用的开关和登录是本机共用的。项目文件里的旧开关字段保留供历史调用读取。
 * 新建项目沿用本机模型和偏好的默认值，已有项目保留自己的设置。
 * 三家至少开一家（10-18 用户定）：DSH 只在有一家外部开着时能关；把最后一家外部关了，DSH 跟着打开。每次用到现读，按修改时间缓存；拨了、改了下一步起生效，不用重起。
 * 交给它们的活由外部 agent 自己当那个 Worker（`外部worker.js`），不给节点直接调的工具。
 * 11-18 从 1.1.8 的 `node/src/子代理开关.js` 搬回来（用户：「把 codex 和 Claude code 的子节点功能加回去」），只换了文档夹的出处。 */
import { readFileSync, statSync } from 'node:fs'
import { writeFile, rename, unlink, mkdir } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { randomUUID } from 'node:crypto'
import { 文档夹 as 文档夹名 } from '../内核/库.js'
import { Agent按类型, 外部Agent们 } from './目录.js'
import { ACP模型标识 } from './ACP模型.js'
import { Magpie模型ID, 用Magpie模型 } from './Magpie模型标识.js'

export const 默认子代理开关 = Object.freeze({ dsh: true, ...Object.fromEntries(外部Agent们.map(项 => [项.key, false])) })
/** 外部两家的开关名。 */
const 外部开关们 = 外部Agent们.map(项 => 项.key)
/** DSH 关着只在有外部开着时成立：外部都关着，就当开着（文件里写的 false 不算）。 */
const 规范开关 = raw => ({ dsh: raw.dsh !== false || 外部开关们.every(key => !raw[key]),
  ...Object.fromEntries(外部开关们.map(key => [key, raw[key] === true])) })
/** 空字符串＝不指定。Codex 不跟随本机设置（外部 run 带 --ignore-user-config）。10-17 时随包的 0.153.4 用 ChatGPT 账号请求新版模型会被拒；10-18 起随包升到 0.163.0，新模型可选，
 * 默认仍是实测能跑的 GPT-6-Astra 和它自带的 medium；Claude Code 默认跟账号走。 */
export const 默认子代理模型 = Object.freeze({
  codex: Object.freeze({ model: 'gpt-6-astra', effort: 'medium' }),
  claudeCode: Object.freeze({ model: '', effort: '' }),
  ...Object.fromEntries(外部Agent们.filter(项 => 项.驱动 === 'ACP').map(项 => [项.key, Object.freeze({ model: '', effort: '' })])),
})
/** 选择偏好（2026-10-18 用户定）：三家各一段「什么时候优先用它」，派活的节点在 agent 模式那段里照着挑。dsh＝Blueprint 自己的节点（DeepSeek）。
 * 默认照用户原话填；用户清空了就是空的，不再补回默认。 */
export const 默认选择偏好 = Object.freeze({
  dsh: '一般任务',
  codex: '前端、2D、3D、图片、视觉处理和视觉检查。',
  claudeCode: '复杂问题、品味、设计。',
  ...Object.fromEntries(外部Agent们.filter(项 => 项.驱动 === 'ACP').map(项 => [项.key, ''])),
})
const 偏好上限 = 500
/** 项目根 → 这个项目的设置文件。 */
export const 子代理开关路径 = 根 => join(根, 文档夹名, '子代理.json')

// 模型名和档位会接进启动参数：只收字母、数字和 . _ : - 。
export const 安全名 = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/
const ACP名 = new Set(外部Agent们.filter(项 => 项.驱动 === 'ACP').map(项 => 项.key))
// Claude Code 的长上下文模型 ID 带官方后缀 [1m]。
export function 安全Agent模型名(agent, model) {
  if (typeof model !== 'string') return false
  if (model.startsWith('magpie:')) return 用Magpie模型(agent, model)
  if (ACP名.has(agent)) return ACP模型标识(model)
  return 安全名.test(agent === 'claudeCode' ? model.replace(/\[1m\]$/, '') : model)
}
export function 外部模型Of(值, 类型) {
  if (值 == null) return null
  const Agent = Agent按类型[类型]
  if (Agent?.驱动 === 'ACP') {
    const { model = '', effort = '' } = 值
    if ((model !== '' && !安全Agent模型名(Agent.key, model)) || (effort !== '' && !ACP模型标识(effort))) throw new Error('外部 Agent 的模型或思考程度无效')
    if (类型 === 'pi') {
      if (model && !model.startsWith('magpie:') && (model.indexOf('/') < 1 || model.endsWith('/'))) throw new Error('Pi 模型需要服务商和模型编号')
      if (effort && !['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'].includes(effort)) throw new Error('Pi 思考强度无效')
    }
    return model || effort ? { model, effort } : null
  }
  const model = String(值.model ?? '').trim(), effort = String(值.effort ?? '').trim()
  if (model && !安全Agent模型名(Agent?.key, model)) throw new Error('模型名字不对')
  if (effort && !安全名.test(effort)) throw new Error('思考程度名字不对')
  return model || effort ? { model, effort } : null
}

const 合法模型设置 = (agent, key, 值) => typeof 值 === 'string' && (值 === '' ||
  (key === 'model' ? 安全Agent模型名(agent, 值) : ACP名.has(agent) ? ACP模型标识(值) : 安全名.test(值)))
const 规范一家 = (agent, raw, 默认) => {
  const 取 = key => 合法模型设置(agent, key, raw?.[key]) ? raw[key] : 默认[key]
  return { model: 取('model'), effort: 取('effort') }
}
const 规范模型 = raw => Object.fromEntries(Object.keys(默认子代理模型).map(key => [key, 规范一家(key, raw?.[key], 默认子代理模型[key])]))
const 规范偏好 = raw => Object.fromEntries(Object.keys(默认选择偏好).map(key => [key,
  typeof raw?.[key] === 'string' ? raw[key].trim().slice(0, 偏好上限) : 默认选择偏好[key]]))
const 默认值 = () => ({ 开关: { ...默认子代理开关 }, 模型: 规范模型(), 偏好: 规范偏好(), 设过: false })

const 缓存 = new Map()
/** @returns {{ 开关: Record<string, boolean>, 模型: Record<string, { model: string, effort: string }>, 偏好: Record<string, string>, 设过: boolean, 错?: string }} */
export function 读子代理开关(根) {
  if (!根) return 默认值()
  const path = 子代理开关路径(根)
  let stamp
  try { const s = statSync(path); stamp = `${s.ino}:${s.mtimeMs}:${s.size}` }
  catch (error) { if (error.code !== 'ENOENT') throw error; return 默认值() }
  const old = 缓存.get(path)
  if (old?.stamp === stamp) return old.value
  let value
  try {
    const raw = JSON.parse(readFileSync(path, 'utf8'))
    if (!raw || typeof raw !== 'object' || 外部Agent们.some(项 => (项.驱动 === '原生' || raw[项.key] !== undefined) && typeof raw[项.key] !== 'boolean') || (raw.dsh !== undefined && typeof raw.dsh !== 'boolean')) throw new Error('开关只能是 true／false')
    value = { 开关: 规范开关(raw), 模型: 规范模型(raw.models), 偏好: 规范偏好(raw.prefs), 设过: true }
  } catch (error) {
    // 读不懂就按都关着算，页上照实显示原因，免得一份坏文件让工具悄悄露出来。
    value = { ...默认值(), 设过: true, 错: `子代理.json 读不懂：${error.message}` }
  }
  缓存.set(path, { stamp, value })
  return value
}

async function 写入(根, 改) {
  if (!根) throw new Error('没有指定项目')
  await mkdir(dirname(子代理开关路径(根)), { recursive: true })
  const now = 读子代理开关(根), next = 改({ ...now.开关, models: structuredClone(now.模型), prefs: { ...now.偏好 } })
  const path = 子代理开关路径(根), temporary = `${path}.${randomUUID()}.tmp`
  try { await writeFile(temporary, JSON.stringify(next, null, 2) + '\n', { flag: 'wx' }); await rename(temporary, path) }
  finally { await unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error }) }
  return 读子代理开关(根)
}

export async function 写子代理开关(key, on, 根) {
  if (!Object.hasOwn(默认子代理开关, key) || typeof on !== 'boolean') throw new Error('没有这个开关')
  if (key === 'dsh' && !on && 外部开关们.every(k => !读子代理开关(根).开关[k])) throw new Error('外部 Agent 都关着时，DeepSeek Harness 不能关')
  // 关掉最后一家外部：DSH 跟着打开，写进文件，免得以后再开一家外部时它悄悄又关着。
  return 写入(根, value => { const next = { ...value, [key]: on }; return { ...next, dsh: 规范开关(next).dsh } })
}

/** 改一家的选择偏好，一段话，最多 500 字。 */
export async function 写选择偏好(key, text, 根) {
  if (!Object.hasOwn(默认选择偏好, key)) throw new Error('没有这家 Agent')
  if (typeof text !== 'string') throw new Error('选择偏好只能是一段文字')
  if (text.trim().length > 偏好上限) throw new Error(`选择偏好最多 ${偏好上限} 字`)
  return 写入(根, value => ({ ...value, prefs: { ...value.prefs, [key]: text.trim() } }))
}

/** 改一家的模型和思考程度；空字符串＝不指定。 */
export async function 写子代理模型(key, { model = '', effort = '' } = {}, 根) {
  if (!Object.hasOwn(默认子代理模型, key)) throw new Error('没有这家 Agent')
  for (const [栏, 名, 值] of [['model', '模型', model], ['effort', '思考程度', effort]]) {
    if (!合法模型设置(key, 栏, 值)) throw new Error(`${名}名字不对`)
  }
  return 写入(根, value => ({ ...value, models: { ...value.models, [key]: { model, effort } } }))
}

/** 启动官方程序时要接上的参数：Codex 用 -c 指定模型和思考程度，Claude Code 用 --model／--effort。 */
export function 启动参数Of(key, { model = '', effort = '' } = {}) {
  if (key === 'codex') return [...(model ? ['-c', `model="${model}"`] : []), ...(effort ? ['-c', `model_reasoning_effort="${effort}"`] : [])]
  if (key === 'claudeCode') return [...(model ? ['--model', Magpie模型ID(model) || model] : []), ...(effort ? ['--effort', effort] : [])]
  return []
}
export const 子代理启动参数 = (key, 根) => 启动参数Of(key, 读子代理开关(根).模型[key])

/** 新建项目表单交来的整份设置：先验，验不过整份退回，不建一半。 */
export function 验子代理设置(raw = {}) {
  const 开关 = { ...默认子代理开关 }, 模型 = 规范模型(), 偏好 = 规范偏好()
  for (const key of Object.keys(默认子代理开关)) {
    const on = raw?.开关?.[key]
    if (on !== undefined && typeof on !== 'boolean') throw new Error('Agent 开关只能是开或关')
    if (on !== undefined) 开关[key] = on
  }
  开关.dsh = 规范开关(开关).dsh
  for (const key of Object.keys(默认子代理模型)) {
    const 选 = raw?.模型?.[key]
    if (选 === undefined) continue
    for (const [栏, 名] of [['model', '模型'], ['effort', '思考程度']]) {
      if (!合法模型设置(key, 栏, 选[栏] ?? '')) throw new Error(`${名}名字不对`)
    }
    模型[key] = { model: 选.model ?? '', effort: 选.effort ?? '' }
  }
  for (const key of Object.keys(默认选择偏好)) {
    const 文 = raw?.偏好?.[key]
    if (文 === undefined) continue
    if (typeof 文 !== 'string' || 文.trim().length > 偏好上限) throw new Error(`选择偏好只能是一段文字，最多 ${偏好上限} 字`)
    偏好[key] = 文.trim()
  }
  return { 开关, 模型, 偏好 }
}
export async function 写子代理设置(根, 设置) {
  const { 开关, 模型, 偏好 } = 验子代理设置(设置)
  return 写入(根, () => ({ ...开关, models: 模型, prefs: 偏好 }))
}

/** Worker 的执行者：open_node 的 executor 里写的名字 → 开关、显示名（短名给砖顶栏）。不写＝DeepSeek 自己做。 */
export const 执行者们 = Object.freeze(Object.fromEntries(外部Agent们.map(项 => [项.executor,
  Object.freeze({ 开关: 项.key, 名字: 项.名, 短名: 项.短名 })])))
/** executor 写这个，表示交给 DeepSeek：新请的 Worker 不写也一样；叫回一个外部 Worker 时用它换回 DeepSeek。 */
export const DeepSeek执行者 = 'deepseek'
/** DSH（DeepSeek）此刻做不做 Worker：关着时 Worker 只交给打开了的外部几家。 */
export const DeepSeek开着 = 根 => 读子代理开关(根).开关.dsh
/** 用户此刻打开了的执行者，按表里的先后。 */
export const 打开的执行者 = 根 => {
  const { 开关 } = 读子代理开关(根)
  return Object.keys(执行者们).filter(key => 开关[执行者们[key].开关])
}
