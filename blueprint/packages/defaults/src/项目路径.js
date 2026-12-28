import path, { win32 } from 'node:path'

// Windows 的 \目录 和 D:目录 都依赖进程当前目录。工作区必须指明盘符或 UNC 共享。
export function 完整路径(value, api = path) {
  return typeof value === 'string' && api.isAbsolute(value) && (api !== win32 || api.parse(value).root.length > 1)
}

// Windows 资源管理器“复制文件地址”会给整个路径加上双引号。
export function 输入目录(value, api = path) {
  const text = typeof value === 'string' ? value.trim() : ''
  return api === win32 ? text.replace(/^"([^"]+)"$/, '$1') : text
}

// 仅供匹配和索引。文件读写与界面显示仍使用原始大小写。
export function 目录键(value, api = path) {
  const resolved = api.resolve(value)
  return api === win32 ? resolved.toLowerCase() : resolved
}
