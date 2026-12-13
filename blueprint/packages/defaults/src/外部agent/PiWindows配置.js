import { randomUUID } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, renameSync, rmSync, rmdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

function 读配置(文件) {
  try {
    if (!lstatSync(文件).isFile()) throw new Error('Pi 配置需要使用普通文件')
    return readFileSync(文件, 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

function 配置对象(文) {
  try {
    const 值 = JSON.parse(文)
    return 值 && typeof 值 === 'object' && !Array.isArray(值) ? 值 : null
  } catch { return null }
}

const 有效令牌 = 值 => typeof 值 === 'string' && 值.length <= 32000 && !值.startsWith('!') && /^[\x21-\x7e]+$/.test(值)

function 合并续期(原文, 启动文) {
  const 原 = 配置对象(原文), 新 = 配置对象(启动文)
  if (!原 || !新) return null
  let 有续期 = false
  for (const [服务, 原值] of Object.entries(原)) {
    const 新值 = Object.hasOwn(新, 服务) ? 新[服务] : null
    if (原值?.type !== 'oauth' || 新值?.type !== 'oauth' || !Number.isFinite(原值.expires) ||
      !Number.isFinite(新值.expires) || 新值.expires <= 原值.expires ||
      !有效令牌(新值.refresh) || !有效令牌(新值.access)) continue
    Object.assign(原值, { refresh: 新值.refresh, access: 新值.access, expires: 新值.expires })
    有续期 = true
  }
  return 有续期 ? JSON.stringify(原, null, 2) + '\n' : null
}

function 写回续期(原文件, 原文, 启动文件) {
  if (!原文) return
  const 更新 = 合并续期(原文, 读配置(启动文件))
  if (!更新) return
  // Pi 的 auth.json 同样使用这个目录锁。别覆盖另一个节点的续期或用户刚做的登录。
  const 锁 = 原文件 + '.lock'
  try { mkdirSync(锁) } catch (error) {
    if (error.code === 'EEXIST') return
    throw error
  }
  const 临时文件 = 原文件 + '.' + randomUUID() + '.tmp'
  try {
    if (读配置(原文件) !== 原文) return
    writeFileSync(临时文件, 更新, { flag: 'wx', mode: 0o600 })
    renameSync(临时文件, 原文件)
  } finally {
    try { rmSync(临时文件, { force: true }) } finally { rmdirSync(锁) }
  }
}

// Windows 的写授权以目录为单位。运行时只写私有副本，下一项目和登录终端不加载上个进程改过的设置或扩展。
export function 准备PiWindows配置(持久目录, 临时目录) {
  const 路径 = join(临时目录, 'Pi配置')
  mkdirSync(路径, { mode: 0o700 })
  let 原凭证
  for (const 名 of ['auth.json', 'models.json', 'settings.json']) {
    const 内容 = 读配置(join(持久目录, 名))
    if (内容 === null) continue
    if (名 === 'auth.json') 原凭证 = 内容
    writeFileSync(join(路径, 名), 内容, { flag: 'wx', mode: 0o600 })
  }
  return { 路径, 保存续期: () => 写回续期(join(持久目录, 'auth.json'), 原凭证, join(路径, 'auth.json')) }
}
