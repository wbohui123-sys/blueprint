/** 开一个终端窗口跑一条命令，让用户看着（装 Homebrew、Codex／Claude Code 登录都要输东西）。11-30 从 软件.js、子代理.js 两份 macOS 专用的抽出来，加 Windows。
 * macOS：写一个 .command 交给 open（终端.app 打开）；Windows：写一个 .ps1，用 start 开新的 PowerShell 窗口跑完不关；别的系统不开，报错让用户自己复制命令跑。
 * dsh 的 open-in-app 只能在某个目录开终端，不能带命令，所以这里自己开。 */
import { execFile, spawn } from 'node:child_process'
import { writeFile, chmod } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const 单引号sh = text => `'${String(text).replace(/'/g, `'\\''`)}'`
const 单引号ps = text => `'${String(text).replace(/'/g, "''")}'`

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
    const file = join(tmpdir(), `Blueprint-${名字}.ps1`)
    // 带 BOM 的 UTF-8：Windows PowerShell 5 没有 BOM 会按本地代码页读，中文变乱码。
    await writeFile(file, `﻿Set-Location ~\nWrite-Host ${单引号ps(开头)}\nWrite-Host ''\n${命令}\nWrite-Host ''\nWrite-Host ${单引号ps(结尾)}\n`, 'utf8')
    await new Promise((done, fail) => {
      const child = spawn('cmd.exe', ['/d', '/c', 'start', '""', 'powershell.exe', '-NoExit', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file],
        { detached: true, stdio: 'ignore', windowsHide: true })
      child.once('error', fail)
      child.once('spawn', () => { child.unref(); done() })
    })
    return
  }
  throw new Error('这台电脑上打不开终端，请复制下面的命令自己运行')
}
