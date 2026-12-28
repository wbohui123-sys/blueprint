/** 官方发行物按需安装在用户目录。只有设置页能发起安装、授权、登出。 */
import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, stat, rename, writeFile, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { promisify } from 'node:util'

const canvasBuilds = {
  darwin_arm64: 'ffd7008994456dbff5ee5fe8ff662d1093b4afea8406c86c8b940d441b935396',
  darwin_amd64: '4c538134bf5228745b7a45c7d755990a0e847ff964f13ce6dd31c0a5fbd1a6ef',
  linux_amd64: '5364c4141dce9e8d22e2c438b1c0e885e3d7f272a7c3aeb04a0f9293869f312c',
  linux_arm64: 'b0cb021f240027c0f2952a6538961dc84b1793685381441a54120331db305a1e',
  'windows_amd64.exe': '01ab780c7f63081fc004d3466d56266f0195c6e1c0dc0699464588dea69487fc',
}
const klingBuilds = {
  cn: 'affa323b9cae77cd05341db46a6629ee6a49f8d3a4f005a0e3c9ad614fa9f086',
  global: 'bd192ca9ff0e46b3ed5d1c8e801a6283363b6aadf22ed146cc645e7f34800b68',
}
const digest = buffer => createHash('sha256').update(buffer).digest('hex')
const windows = process.platform === 'win32'
const platform = (windows ? 'windows' : process.platform) + '_' + (process.arch === 'x64' ? 'amd64' : process.arch) + (windows ? '.exe' : '')
export const 官方服务 = { 'kling-cn': '可灵 · 中国区', 'kling-global': '可灵 · 国际版', 'jimeng-cn': '即梦 · 中国区' }
export function 官方程序(id, home = homedir()) {
  if (!Object.hasOwn(官方服务, id)) throw new Error('未知的会员服务')
  const dir = join(home, '.blueprint-media-cli', id)
  const region = id.split('-')[1], jimeng = id === 'jimeng-cn'
  const sha = jimeng ? canvasBuilds[platform] : klingBuilds[region]
  if (!sha) throw new Error('官方 CLI 暂不支持本机平台')
  const url = jimeng ? 'https://jimeng.jianying.com/canvas-cli/install/1_6_1_636510180/dreamina-canvas_' + platform
    : 'https://registry.npmjs.org/@klingai/cli-' + region + '/-/cli-' + region + '-0.5.13.tgz'
  const path = join(dir, jimeng ? 'dreamina-canvas-1.6.1' + (windows ? '.exe' : '') : 'kling-0.5.13.mjs')
  return { id, jimeng, dir, url, path, sha }
}

export async function 安装官方CLI(spec, fetcher = fetch) {
  const { dir, sha, url, path, jimeng } = spec
  await mkdir(dir, { recursive: true, mode: 0o700 })
  const response = await fetcher(url, { signal: AbortSignal.timeout(120000) })
  if (!response.ok) throw new Error('下载官方 CLI 失败，HTTP ' + response.status)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (digest(bytes) !== sha) throw new Error('官方 CLI 文件与已核验版本不符，未安装')
  const temp = path + '.' + randomUUID() + '.tmp'
  try {
    // 可灵 npm 包为无依赖的 ESM，直接使用宿主 Node，不执行 npm 安装脚本。
    const binary = jimeng ? bytes : await new Promise((resolve, reject) => {
      const tar = windows ? join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : '/usr/bin/tar'
      const proc = execFile(tar, ['-xzOf', '-', 'package/dist/cli.js'], { encoding: 'buffer', maxBuffer: 8 * 1024 ** 2, windowsHide: true },
        (error, out) => error || !out.length ? reject(new Error('解包可灵失败，请检查系统 tar')) : resolve(out))
      proc.stdin.on('error', () => {})
      proc.stdin.end(bytes)
    })
    await writeFile(temp, binary, { flag: 'wx', mode: 0o700 })
    await rename(temp, path)
  } finally { await unlink(temp).catch(() => {}) }
}

function cliError(data, stderr, code) {
  const reason = data?.error?.reason || data?.body?.code || data?.error?.code
  const detail = String(data?.body?.message || data?.error?.message || stderr || '')
  const min = data?.creditConfirmation?.minimumCreditCeiling
  if (data?.creditConfirmation || (data?.schemaVersion && code === 10)) return '即梦未扣费，报价超出授权范围' + (Number.isInteger(min) ? '，本次需要 ' + min + ' 积分' : '') + '。请在 API 页核对单次上限'
  if (reason === 3 || /login|登录|authenticat|access_token|unauthorized/i.test(detail)) return '登录无效，请在 API 页重新授权'
  if (/PointNotEnough|余额不足|insufficient/i.test(reason + ' ' + detail)) return '会员余额不足，请检查账号'
  if (/MembershipNeed/.test(reason)) return '该模型或规格需要更高的会员等级'
  if (code === 'ENOENT') return '找不到官方 CLI，请在 API 页重新安装'
  if (code === 'ABORT_ERR' || code === 'TIMEOUT') return '官方 CLI 操作取消或超时'
  const tag = String(reason || code || 'UNKNOWN')
  return '官方 CLI 调用失败（' + (/^[\w.-]{1,45}$/.test(tag) ? tag : 'UNKNOWN') + '），请检查网络、模型参数和账号权限'
}

// CLI 自己保管 OAuth。限制子进程环境，原始错误、登录挑战和签名链接不进模型上下文或项目回执。
export async function 执行官方CLI(spec, args, { signal, onURL, timeout = 90000 } = {}) {
  const { jimeng, path, dir } = spec
  const env = {}
  for (const key of Object.keys(process.env)) {
    if (/^(HOME|PATH|LANG|LC_ALL|TMPDIR|TMP|TEMP|USERPROFILE|APPDATA|LOCALAPPDATA|SYSTEMROOT|HTTPS?_PROXY|ALL_PROXY|NO_PROXY|DISPLAY|WAYLAND_DISPLAY|DBUS_SESSION_BUS_ADDRESS|XDG_RUNTIME_DIR)$/i.test(key)) env[key] = process.env[key]
  }
  if (jimeng) env.DREAMINA_CANVAS_STATE_DIR = join(dir, 'state')
  else Object.assign(env, { ELECTRON_RUN_AS_NODE: '1', KLING_HOME: dir, KLING_NONINTERACTIVE: '1' })
  const argv = jimeng ? [...args, '--profile', 'blueprint', '--format', 'json', '--non-interactive'] : [path, ...args, '--quiet']
  const runner = promisify(execFile)(jimeng ? path : process.execPath, argv,
    { cwd: dir, env, signal, timeout, maxBuffer: 12 * 1024 ** 2, windowsHide: true })
  runner.child.stdin.end()
  if (onURL) runner.child.stderr.on('data', chunk => {
    const url = String(chunk).match(/https:\/\/(?:[\w-]+\.)*(?:klingai\.com|kling\.ai|kuaishou\.com)\/[^\s]+/)?.[0]
    if (url) onURL(url)
  })
  const result = await runner.catch(error => error)
  let data
  try { data = JSON.parse(result.stdout, (key, value, context) =>
    typeof value === 'number' && !Number.isSafeInteger(value) && context?.source && /^(userId|user_id|voiceId)$/.test(key) ? context.source : value) } catch {}
  if (!jimeng && data?.body?.generationId && data.submissionStatus === 'submitted') return data.body
  const login = args[0] === 'login' || args[0] === 'logout'
  if (result instanceof Error || data?.ok === false || (!data && !login)) {
    throw new Error(cliError(data, result.stderr, result.killed ? 'TIMEOUT' : result.code))
  }
  return jimeng ? data.data : data?.body ?? data
}

export async function 已安装(spec) {
  try { return (await stat(spec.path)).isFile() } catch { return false }
}
