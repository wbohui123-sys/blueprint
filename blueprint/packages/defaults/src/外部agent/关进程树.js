import { execFile } from 'node:child_process'
import { win32 } from 'node:path'

export function 关进程树(child, signal = 'SIGTERM') {
  if (!child.pid) return
  const 关本进程 = () => { try { child.kill(signal) } catch { /* 已退出 */ } }
  if (process.platform !== 'win32') {
    try { process.kill(-child.pid, signal) } catch { 关本进程() }
    return
  }
  if (child.exitCode !== null || child.signalCode !== null || child.killed) return
  // Windows 没有 POSIX 进程组，用仍在运行的子进程号关闭它的进程树。
  const taskkill = win32.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe')
  execFile(taskkill, ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, timeout: 5000 }, error => {
    if (error) 关本进程()
  })
}
