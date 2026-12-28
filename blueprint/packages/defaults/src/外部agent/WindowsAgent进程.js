import { fileURLToPath } from 'node:url'

const 启动文件 = fileURLToPath(new URL('./WindowsAgent启动.mjs', import.meta.url))

// 用独立进程持有 Windows Job。关闭这个进程时，CLI 和它启动的进程会一起结束。
export function WindowsAgent进程(spec, { 项目, 可写目录 = [项目], 禁写目录 = [], 临时目录, 写权身份, 宿主入口, 宿主资源 = process.resourcesPath }) {
  const 范围 = { 项目, 可写目录, 禁写目录, 临时目录, 写权身份, 宿主入口, 宿主资源, cwd: spec.cwd || 项目 }
  return {
    ...spec,
    argv: [process.execPath, 启动文件, JSON.stringify(范围), ...spec.argv],
    ...(process.versions.electron && { env: { ...(spec.env || process.env), ELECTRON_RUN_AS_NODE: '1' } }),
  }
}
