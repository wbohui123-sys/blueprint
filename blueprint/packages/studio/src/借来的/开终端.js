/** 开一个终端窗口跑一条命令，让用户看着（装 Homebrew、Codex／Claude Code 登录都要输东西）。11-30 从 软件.js、子代理.js 两份 macOS 专用的抽出来，加 Windows。
 * macOS：写一个 .command 交给 open（终端.app 打开）；Windows：在新的 PowerShell 窗口运行脚本，跑完不关。
 * dsh 的 open-in-app 只能在某个目录开终端，不能带命令，所以这里自己开。 */
import { execFile } from 'node:child_process'
import { writeFile, chmod } from 'node:fs/promises'
import { join, win32 } from 'node:path'
import { tmpdir } from 'node:os'
import { 译 } from '../界面语言.js'

const 单引号sh = text => `'${String(text).replace(/'/g, `'\\''`)}'`
const 单引号ps = text => `'${String(text).replace(/'/g, "''")}'`
const 编码脚本 = script => Buffer.from(script, 'utf16le').toString('base64')

export function Windows终端参数({ 开头, 命令, 结尾 }, env = process.env) {
  const file = win32.join(env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  const script = `Set-Location -LiteralPath $HOME\nWrite-Host ${单引号ps(开头)}\nWrite-Host ''\n${命令}\nWrite-Host ''\nWrite-Host ${单引号ps(结尾)}\n`
  // 命令里的路径和中文直接交给 PowerShell，避开 cmd.exe 的转义和本地代码页。
  const args = `-NoExit -NoProfile -EncodedCommand ${编码脚本(script)}`
  const start = `Start-Process -FilePath ${单引号ps(file)} -ArgumentList ${单引号ps(args)} -ErrorAction Stop`
  return [file, ['-NoProfile', '-NonInteractive', '-EncodedCommand', 编码脚本(start)]]
}

/** 这台电脑的终端里怎么写这条命令（给用户复制用，也是窗口里实际跑的）：argv 是程序和参数。 */
export function 终端命令(argv, platform = process.platform, env = {}) {
  if (platform !== 'win32') return argv.map(单引号sh).join(' ')
  const 调用 = `& ${argv.map(单引号ps).join(' ')}`
  const 设置 = Object.entries(env).map(([key, value]) => {
    if (!/^[A-Za-z_]\w*$/.test(key)) throw new Error('终端环境变量名无效')
    return `$env:${key} = ${单引号ps(value)}`
  })
  return [...设置, 调用].join('; ')
}

/** 能不能开：给界面判断要不要显示按钮。 */
export const 能开终端 = (platform = process.platform) => platform === 'darwin' || platform === 'win32'

/**
 * 开窗口：名字用来起临时文件名；开头、结尾是窗口里先后打印的两句；命令是 终端命令() 写好的一行（Windows 上是 PowerShell 写法）。
 */
export async function 开终端跑({ 名字, 开头, 命令, 结尾 }) {
  if (process.platform === 'darwin') {
    const file = join(tmpdir(), `Blueprint-${名字}.command`)
    await writeFile(file, `#!/bin/zsh\ncd ~\nprintf '%s\\n\\n' ${单引号sh(开头)}\n${命令}\nprintf '\\n%s\\n' ${单引号sh(结尾)}\n`)
    await chmod(file, 0o755)
    await new Promise((done, fail) => execFile('open', [file], error => error ? fail(error) : done()))
    return
  }
  if (process.platform === 'win32') {
    const [file, args] = Windows终端参数({ 开头, 命令, 结尾 })
    await new Promise((done, fail) => {
      execFile(file, args, { windowsHide: true, timeout: 10_000 }, error => error ? fail(error) : done())
    })
    return
  }
  throw new Error(译('这台电脑上打不开终端，请复制下面的命令自己运行'))
}
