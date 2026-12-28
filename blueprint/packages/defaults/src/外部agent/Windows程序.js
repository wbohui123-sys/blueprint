import { readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { win32 } from 'node:path'

const { isAbsolute, join, parse, relative, resolve } = win32
const 包名们 = {
  kimiCode: ['@moonshot-ai/kimi-code'],
  miniMaxCode: ['@minimax-ai/code'],
  pi: ['@earendil-works/pi-coding-agent', '@mariozechner/pi-coding-agent'],
  zcode: ['zcode-acp-server'],
  doubaoWork: ['@bytedance/doubao-cli'],
  qoder: ['@qoder-ai/qodercli'],
  codeBuddy: ['@tencent-ai/codebuddy-code'],
  qwenCode: ['@qwen-code/qwen-code'],
  copilot: ['@github/copilot'],
  openCode: ['opencode-ai'],
}
const JS文件 = /\.(?:c|m)?js$/i
const Node脚本 = /^#![ \t]*\/usr\/bin\/env[ \t]+node(?:[ \t\r\n]|$)/
const 完整路径 = 路 => typeof 路 === 'string' && isAbsolute(路) && parse(路).root.length > 1
const 路径Of = (根, ...段) => 完整路径(根) ? join(根, ...段) : null
const 位置相同 = (甲, 乙) => relative(甲, 乙) === ''
const 是文件 = 路 => { try { return statSync(路).isFile() } catch { return false } }

export function Windows环境变量(环境, 名) {
  const 键 = 名 in 环境 ? 名 : Object.keys(环境).find(键 => 键.toUpperCase() === 名.toUpperCase())
  return 键 === undefined ? undefined : 环境[键]
}

export const Windows路径段 = 段 => 段.trim().replace(/^"(.*)"$/, '$1')
export const Windows用户路径 = (路, 家) => 路.replace(/^~(?=[\\/]|$)/, () => 家)

function 读文本(路, 读) {
  try {
    const 字节 = 读(路)
    const 编码 = 字节[0] === 0xff && 字节[1] === 0xfe ? 'utf16le' : 'utf8'
    return 字节.toString(编码).replace(/^\uFEFF/, '')
  } catch { return '' }
}

function 读JSON(路, 读) {
  try { return JSON.parse(读文本(路, 读)) } catch { return null }
}

function 包入口(包夹, 程序, 名, 读, 在) {
  const 包 = 读JSON(join(包夹, 'package.json'), 读)
  const 文件名 = typeof 包?.bin === 'string' ? 包.bin : 包?.bin?.[程序]
  if (包?.name !== 名 || typeof 文件名 !== 'string' || isAbsolute(文件名)) return null
  const 入口 = resolve(包夹, 文件名)
  const 相对 = relative(包夹, 入口)
  if (!相对 || 相对 === '..' || 相对.startsWith('..\\') || isAbsolute(相对) || !在(入口)) return null
  return JS文件.test(文件名) || Node脚本.test(读文本(入口, 读)) ? 入口 : null
}

// npm 和 pnpm 的 Windows shim 是脚本。只跟随它指向的已知 CLI 包和 bin，启动时直接传 argv 给 Node。
function npm入口(夹, 程序, 名们, 读, 在) {
  const cmd = 读文本(join(夹, 程序 + '.cmd'), 读)
  const ps = 读文本(join(夹, 程序 + '.ps1'), 读)
  const 指向 = [
    ...cmd.matchAll(/"%(?:~?dp0)%?[\\/]?([^"%\r\n]+)"/gi),
    ...ps.matchAll(/"\$basedir[\\/]([^"$\r\n]+)"/gi),
  ].map(([, 路径]) => resolve(夹, 路径))
  for (const 入口 of 指向) {
    for (const 名 of 名们) {
      const 安装段 = `\\node_modules\\${名.replace('/', '\\')}\\`
      const 起 = 入口.toLowerCase().lastIndexOf(安装段.toLowerCase())
      if (起 < 0) continue
      const 包夹 = 入口.slice(0, 起 + 安装段.length - 1)
      const bin = 包入口(包夹, 程序, 名, 读, 在)
      if (bin && 位置相同(入口, bin)) return bin
    }
  }
  return null
}

function MiniMax安装入口(夹, 读, 在) {
  if (!在(join(夹, 'mcode.cmd')) && !在(join(夹, 'mcode.ps1'))) return null
  const 当前 = 读文本(join(夹, 'current'), 读).trim()
  if (!/^[\dA-Za-z][\dA-Za-z._-]*$/.test(当前)) return null
  const 发布夹 = join(夹, 'releases', 当前)
  const 名 = 包名们.miniMaxCode[0]
  const 入口 = 包入口(join(发布夹, 'node_modules', 名), 'mcode', 名, 读, 在)
  if (!入口) return null
  const cmd = 读文本(join(发布夹, '.mcode-launcher.cmd'), 读)
  const ps = 读文本(join(发布夹, '.mcode-launcher.ps1'), 读)
  const 固定Node = [
    读JSON(join(夹, 'install.json'), 读)?.nodeExecutable,
    cmd.match(/^\s*"([^"\r\n]+\\node\.exe)"\s+"%~dp0[^"\r\n]+"\s+%\*\s*$/im)?.[1]?.replace(/%%/g, '%'),
    ps.match(/^\s*&\s+'((?:[^'\r\n]|'')+\\node\.exe)'\s+\(Join-Path\s+\$PSScriptRoot\s+'/im)?.[1]?.replace(/''/g, "'"),
  ].find(路 => 完整路径(路) && /[\\/]node\.exe$/i.test(路) && 在(路))
  return { 入口, 固定Node }
}

export function WindowsAgent程序(Agent, { 环境 = process.env, 用户目录 = homedir(), 本进程 = process.execPath, 读 = readFileSync, 在 = 是文件 } = {}) {
  const { key, 程序 } = Agent
  const 名们 = 包名们[key]
  const 取 = 名 => Windows环境变量(环境, 名)
  const PATH = (取('PATH') || '').split(';').map(Windows路径段).filter(完整路径)
  const 本地 = 取('LOCALAPPDATA') || join(用户目录, 'AppData', 'Local')
  const ProgramFiles = [取('ProgramFiles'), 取('ProgramW6432'), 取('ProgramFiles(x86)')]
  const MiniMax安装目录 = 取('MCODE_INSTALL_DIR')
  const Pi设置 = 取('PI_CODING_AGENT_DIR')
  const Pi目录 = Pi设置 && Windows用户路径(Pi设置, 用户目录)
  const Agent安装夹 = {
    kimiCode: [join(用户目录, '.kimi-code', 'bin')],
    miniMaxCode: [MiniMax安装目录, 路径Of(MiniMax安装目录, 'bin'), join(用户目录, '.minimax-code')],
    pi: [路径Of(Pi目录, 'bin'), join(用户目录, '.pi', 'agent', 'bin')],
  }[key] || []
  const 夹们 = new Set([
    路径Of(本地, 程序, 'bin'), join(用户目录, '.local', 'bin'), ...PATH, ...Agent安装夹,
    Agent.安装目录 && join(用户目录, ...Agent.安装目录),
    取('PNPM_HOME'), 路径Of(本地, 'pnpm'), 取('npm_config_prefix'), 路径Of(取('APPDATA'), 'npm'), join(用户目录, 'AppData', 'Roaming', 'npm'),
    路径Of(本地, 'Microsoft', 'WinGet', 'Links'), ...ProgramFiles.map(夹 => 路径Of(夹, 'WinGet', 'Links')),
  ].filter(完整路径))
  const Node候选 = [
    ...PATH.map(夹 => join(夹, 'node.exe')),
    ...ProgramFiles.map(夹 => 路径Of(夹, 'nodejs', 'node.exe')),
    路径Of(本地, 'Programs', 'nodejs', 'node.exe'),
    /[\\/]node\.exe$/i.test(本进程) ? 本进程 : null,
  ]
  for (const 夹 of 夹们) {
    const exe = join(夹, 程序 + '.exe')
    if (在(exe)) return [exe]
    if (!名们) continue
    let 官方 = key === 'miniMaxCode' ? MiniMax安装入口(夹, 读, 在) : null
    if (key === 'pi' && (在(join(夹, 'pi.cmd')) || 在(join(夹, 'pi.ps1'))) && 在(join(夹, 'pi-launcher.js'))) {
      官方 = { 入口: join(夹, 'pi-launcher.js'), 固定Node: 路径Of(本地, 'pi-node', 'current', 'node.exe') }
    }
    const 入口 = 官方?.入口 || npm入口(夹, 程序, 名们, 读, 在)
    if (!入口) continue
    const node = [官方?.固定Node, join(夹, 'node.exe'), ...Node候选].find(路 => 完整路径(路) && 在(路))
    if (node) return [node, 入口]
  }
  return null
}
