import { 完整路径 } from '../项目路径.js'
import { homedir } from 'node:os'
import { posix, win32 } from 'node:path'

// 官方 npm 启动器与原生 CLI 共用的数据目录，包含账号、会话记录和运行时。
export function 豆包数据目录({ 环境 = process.env, 平台 = process.platform, 用户目录 = homedir() } = {}) {
  if (平台 === 'win32') {
    const 键 = Object.keys(环境).find(名 => 名.toUpperCase() === 'LOCALAPPDATA')
    const 本地 = 环境[键] || win32.join(用户目录, 'AppData', 'Local')
    return 完整路径(本地, win32) ? win32.join(本地, 'doubao_cli') : null
  }
  if (平台 === 'darwin' && posix.isAbsolute(用户目录)) return posix.join(用户目录, 'Library', 'Application Support', 'doubao_cli')
  if (平台 === 'linux') {
    const 数据 = 环境.XDG_DATA_HOME || posix.join(用户目录, '.local', 'share')
    return posix.isAbsolute(数据) ? posix.join(数据, 'doubao_cli') : null
  }
  return null
}

export function 豆包程序路径(选项 = {}) {
  const 目录 = 豆包数据目录(选项)
  if (!目录) return null
  return (选项.平台 || process.platform) === 'win32'
    ? win32.join(目录, 'app', 'current', 'doubao.exe')
    : posix.join(目录, 'app', 'current', 'doubao')
}

// `doubao auth status`：未登录的原生退出码是 4；设备注册或网络失败等退出码是 1。
export function 解析豆包登录状态({ code, stdout = '', stderr = '', 超时, 出错 } = {}) {
  if (超时) return { 登录: null, 说明: '检查超时' }
  if (出错) return { 登录: null, 说明: 出错 }
  const 原文 = `${stdout}\n${stderr}`.trim()
  if (code === 0) return { 登录: true, 说明: 原文 || '已登录' }
  if (code === 4 || /^login_required(?::|\s|$)/m.test(原文)) return { 登录: false, 说明: 原文 || '未登录' }
  return { 登录: null, 说明: 原文 || (code == null ? '' : `退出码 ${code}`) }
}
