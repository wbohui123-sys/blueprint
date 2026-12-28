import { 完整路径 } from '../项目路径.js'
import { closeSync, mkdirSync, mkdtempSync, openSync, readdirSync, readSync, realpathSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { WindowsAgent进程 } from './WindowsAgent进程.js'
import { Windows环境变量 } from './Windows程序.js'

function 原生项目目录名(项目) {
  // 与随包 Claude SDK 查找旧会话使用同一套目录名，包括长路径的哈希后缀。
  const 短名 = 项目.replace(/[^a-zA-Z0-9]/g, '-')
  if (短名.length <= 200) return 短名
  let hash = 0
  for (let index = 0; index < 项目.length; index++) hash = (hash << 5) - hash + 项目.charCodeAt(index) | 0
  return `${短名.slice(0, 200)}-${Math.abs(hash).toString(36)}`
}

function 会话工作目录(文件) {
  const 头 = Buffer.alloc(128 * 1024), fd = openSync(文件, 'r')
  let 大小
  try { 大小 = readSync(fd, 头) } finally { closeSync(fd) }
  for (const 行 of 头.toString('utf8', 0, 大小).split('\n')) {
    try {
      const cwd = JSON.parse(行)?.cwd
      if (完整路径(cwd)) return cwd
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
    }
  }
  return null
}

function 准备会话目录(项目, env) {
  const 自定义 = Windows环境变量(env, 'CLAUDE_CONFIG_DIR')
  const 配置 = 自定义 ?? join(homedir(), '.claude')
  if (!完整路径(配置)) throw new Error('Claude Code Windows 沙箱需要绝对的 CLAUDE_CONFIG_DIR')
  const 自定义名 = 自定义 && Windows环境变量(env, 'CLAUDE_CODE_PROJECT_DIR_NAME')
  const 名 = /^[A-Za-z0-9_-]{1,64}$/.test(自定义名 || '') && !/^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])$/i.test(自定义名)
    ? 自定义名 : 原生项目目录名(项目)
  const 目录 = join(配置.normalize('NFC'), 'projects', 名)
  mkdirSync(目录, { recursive: true })
  if (relative(目录, realpathSync(目录)) !== '') throw new Error('Claude Code Windows 沙箱不接受链接会话目录')
  // Claude 的目录名会把标点和中文折成同样的字符。确认已有记录属于此项目，避免另一个项目也被授予写权限。
  for (const 项 of readdirSync(目录, { withFileTypes: true })) {
    if (项.isSymbolicLink()) throw new Error('Claude Code Windows 沙箱不接受链接会话文件')
    if (!项.isFile() || !项.name.toLowerCase().endsWith('.jsonl')) continue
    const cwd = 会话工作目录(join(目录, 项.name))
    if (!cwd || relative(项目, cwd) !== '') throw new Error('无法确认 Claude Code 原生会话目录仅属于当前项目，Windows 沙箱未授权该目录')
  }
  return 目录
}

export function ClaudeWindows进程(spec, 范围, { 保存会话 = true } = {}) {
  const 可写目录 = 保存会话 ? [范围.根, 准备会话目录(范围.根, spec.env)] : []
  const 临时目录 = mkdtempSync(join(realpathSync(tmpdir()), 'Blueprint-Claude-'))
  const env = Object.fromEntries(Object.entries(spec.env).filter(([key]) => key.toUpperCase() !== 'CLAUDE_CODE_TMPDIR'))
  env.CLAUDE_CODE_TMPDIR = 临时目录
  return {
    ...WindowsAgent进程({ ...spec, env }, { 项目: 范围.根, 可写目录, 临时目录,
      禁写目录: 保存会话 ? 范围.禁 : [], 写权身份: 'claudeCode', 宿主入口: process.argv[1] }),
    退出后: () => rmSync(临时目录, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }),
  }
}
