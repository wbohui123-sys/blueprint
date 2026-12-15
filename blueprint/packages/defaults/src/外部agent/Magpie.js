import { readFile } from 'node:fs/promises'
import { get } from 'node:http'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { 创建Agent默认设置 } from './默认设置.js'
import { Magpie模型ID } from './Magpie模型标识.js'
export { Magpie模型ID, Magpie已适配, 用Magpie模型 } from './Magpie模型标识.js'

export const Magpie本机Key = 'magpie-blueprint'
export const Magpie模型提供方 = 'blueprint-magpie'
const 档位 = new Set(['minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra'])
export const Magpie测试键 = key => key + 'Magpie'
export const Magpie关闭提示 = 'Magpie 已停用，请在 API 页开启或改选原生模型'
export function Magpie是否启用() {
  try { return 创建Agent默认设置().readSync().Magpie启用 } catch { return false }
}
export function 确认Magpie启用() {
  if (!Magpie是否启用()) throw new Error(Magpie关闭提示)
}

export async function Magpie本机地址() {
  const 文件 = join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'magpie', 'settings.json')
  const 设置 = await readFile(文件, 'utf8').then(JSON.parse).catch(() => null)
  const port = Number(设置?.port)
  return 'http://127.0.0.1:' + (Number.isInteger(port) && port > 0 && port <= 65535 ? port : 3425)
}

/** 本机网关每次新建连接，重启后独立于 DSH 的全局代理和连接池。 */
function 取JSON(url, signal) {
  return new Promise((resolve, reject) => {
    const request = get(url, { agent: false, signal, headers: { Authorization: 'Bearer ' + Magpie本机Key } }, 回 => {
      if (回.statusCode < 200 || 回.statusCode >= 300) {
        回.destroy()
        reject(new Error('Magpie 请求失败'))
        return
      }
      const 块们 = []
      回.on('data', 块 => 块们.push(块))
      回.on('error', reject)
      回.on('end', () => {
        try { resolve(JSON.parse(Buffer.concat(块们))) } catch (error) { reject(error) }
      })
    })
    request.on('error', reject)
  })
}

async function Magpie目录(base) {
  const signal = AbortSignal.timeout(2500)
  try {
    const hello = await 取JSON(base + '/api/hello', signal)
    if (hello?.name !== 'magpie') return { 已连接: false, 模型们: [] }
    try {
      const 目录 = await 取JSON(base + '/v1/models', signal)
      const 模型们 = new Map()
      for (const 行 of Array.isArray(目录?.data) ? 目录.data : []) {
        if (typeof 行?.id !== 'string') continue
        const id = 'magpie:' + 行.id
        if (!Magpie模型ID(id)) continue
        const levels = Array.isArray(行.reasoning_levels) ? 行.reasoning_levels : []
        const options = Array.isArray(行.supported_reasoning_levels) ? 行.supported_reasoning_levels : []
        const 声明档位 = [...levels, ...options.map(档 => typeof 档 === 'string' ? 档 : 档?.effort)]
        模型们.set(id, { id, 名字: typeof 行.display_name === 'string' && 行.display_name ? 行.display_name : 行.id,
          档们: [...new Set(声明档位.filter(档 => 档位.has(档)))], 来源: 'magpie',
          ...(声明档位.includes('none') ? { 关闭思考: true } : {}),
          ...(Number.isSafeInteger(行.context_window) && 行.context_window > 0 ? { contextWindow: 行.context_window } : {}),
          ...(Number.isSafeInteger(行.max_output_tokens) && 行.max_output_tokens > 0 ? { maxTokens: 行.max_output_tokens } : {}),
          ...(Array.isArray(行.modalities) || Array.isArray(行.modalities?.input)
            ? { 图片: (行.modalities.input || 行.modalities).includes('image') } : {}) })
      }
      return { 已连接: true, 模型们: [...模型们.values()] }
    } catch { return { 已连接: true, 目录失败: true, 模型们: [] } }
  } catch { return { 已连接: false, 模型们: [] } }
}

export async function 查Magpie() {
  return Magpie目录(await Magpie本机地址())
}

export async function Magpie连接信息() {
  确认Magpie启用()
  const baseURL = await Magpie本机地址()
  const hello = await 取JSON(baseURL + '/api/hello', AbortSignal.timeout(2500)).catch(() => null)
  if (hello?.name !== 'magpie') throw new Error('Magpie 未连接，请启动 Magpie 或改选原生模型')
  return { baseURL, apiKey: Magpie本机Key }
}

export async function Magpie运行模型(选的) {
  确认Magpie启用()
  const model = Magpie模型ID(选的)
  if (!model) throw new Error('Magpie 模型无效')
  const baseURL = await Magpie本机地址()
  const 目录 = await Magpie目录(baseURL)
  if (!目录.已连接) throw new Error('Magpie 未连接，请启动 Magpie 或改选原生模型')
  if (目录.目录失败) throw new Error('Magpie 模型目录暂不可用')
  const 行 = 目录.模型们.find(项 => 项.id === 选的)
  if (!行) throw new Error('这个模型已不在 Magpie 的模型列表中')
  return { ...行, model, baseURL, apiKey: Magpie本机Key }
}

export function Magpie不经代理(env) {
  const 不走代理 = [env.NO_PROXY || env.no_proxy, '127.0.0.1', 'localhost'].filter(Boolean).join(',')
  return { ...env, NO_PROXY: 不走代理, no_proxy: 不走代理 }
}

export function Magpie模型档(agent, 行) {
  const 档们 = (行?.档们 || []).filter(档 =>
    (档 !== 'ultra' || agent === 'codex') && (档 !== 'minimal' || agent !== 'claudeCode'))
  return agent === 'pi' ? ['off', ...档们] : 档们
}

/** 只给当前选择了 Magpie 的 Claude 进程设置网关。 */
export async function MagpieClaude环境(model, env) {
  const id = Magpie模型ID(model)
  if (!id) return env
  const { baseURL, apiKey } = await Magpie连接信息()
  return { ...Magpie不经代理(env), ANTHROPIC_BASE_URL: baseURL, ANTHROPIC_AUTH_TOKEN: apiKey,
    ANTHROPIC_DEFAULT_OPUS_MODEL: id, ANTHROPIC_DEFAULT_SONNET_MODEL: id, ANTHROPIC_DEFAULT_HAIKU_MODEL: id }
}
