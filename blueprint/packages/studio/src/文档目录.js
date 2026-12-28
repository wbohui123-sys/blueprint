import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join, win32 } from 'node:path'
import { promisify } from 'node:util'
import { 完整路径 } from '../../defaults/src/项目路径.js'

// 首次启动跟随 Windows 的“文档”重定向。既有配置或显式指定的位置优先。
export async function 文档目录(dataRoot, { platform = process.platform, env = process.env, run = promisify(execFile) } = {}) {
  if (env.BLUEPRINT_DOCUMENTS_HOME || platform !== 'win32' || existsSync(join(dataRoot, '项目存储.json'))) return env.BLUEPRINT_DOCUMENTS_HOME || undefined
  const system = env.SystemRoot || env.WINDIR
  if (!完整路径(system, win32)) return
  try {
    const shell = win32.join(system, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
    const command = '[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false); [Environment]::GetFolderPath("MyDocuments", "DoNotVerify")'
    const { stdout } = await run(shell, ['-NoProfile', '-NonInteractive', '-Command', command],
      { encoding: 'utf8', timeout: 3000, windowsHide: true })
    const directory = stdout.replace(/^\uFEFF/, '').trim()
    if (完整路径(directory, win32) && !/[\0\r\n]/.test(directory)) return directory
  } catch { /* PowerShell 受限时沿用用户目录下的 Documents。 */ }
}
