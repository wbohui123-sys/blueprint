import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'

// 逐行 JSON 的进程生命周期和带请求号的响应由两种协议共用。
export function JSON行连接(spec, 名, 收, 退出 = () => {}, 带号 = (消息, id) => ({ ...消息, id })) {
  const 分组 = process.platform !== 'win32'
  const 等收尾 = spec.退出后 ? Promise.withResolvers() : null
  let child
  try {
    child = spawn(spec.argv[0], spec.argv.slice(1), { cwd: spec.cwd, env: spec.env, stdio: ['pipe', 'pipe', 'pipe'], detached: 分组 })
  } catch (error) {
    spec.退出后?.()
    throw error
  }
  let 号 = 0, 退出错误 = null, 错尾 = '', 关了 = false, 已退出 = false, 停钟
  const 等 = new Map()
  const 回了 = createInterface({ input: child.stdout })
  const 发 = message => { if (!退出错误 && !关了) child.stdin.write(JSON.stringify(message) + '\n') }
  const 退了 = error => {
    if (退出错误) return
    退出错误 = error
    退出(error)
    for (const 响应 of 等.values()) 响应(error)
  }
  const 信号 = name => {
    if (!child.pid) return
    try { process.kill(分组 ? -child.pid : child.pid, name) } catch {}
  }
  const 关 = () => {
    if (关了 || 已退出) return 等收尾?.promise
    关了 = true
    退了(new Error(名 + ' 连接已关闭'))
    child.stdin.end()
    // Windows runner 管着 Job。先给 Pi 机会在 EOF 上保存会话，再按需结束整棵进程树。
    if (!等收尾) 信号('SIGTERM')
    停钟 = setTimeout(() => 信号('SIGKILL'), 3000)
    停钟.unref()
    return 等收尾?.promise
  }
  child.stdin.on('error', 退了)
  child.on('error', 退了)
  child.stderr.setEncoding('utf8').on('data', 块 => { 错尾 = (错尾 + 块).slice(-2000) })
  child.once('close', (code, signal) => {
    已退出 = true
    clearTimeout(停钟)
    回了.close()
    try {
      退了(new Error(错尾.trim() || 名 + ' 程序退出 ' + (signal || code)))
      spec.退出后?.(code)
    } catch (error) {
      console.error(名 + ' 进程收尾失败', error.message)
    } finally { 等收尾?.resolve() }
  })
  回了.on('line', 行 => {
    let 消息
    try { 消息 = JSON.parse(行) } catch { return }
    if (消息 && !关了) 收(消息, (id, error, result) => 等.get(id)?.(error, result), 发)
  })
  const 请 = (消息, 方法, 时限 = 30_000) => new Promise((resolve, reject) => {
    if (退出错误) return reject(退出错误)
    const id = ++号
    const 完成 = (error, result) => {
      clearTimeout(钟)
      等.delete(id)
      if (error) reject(error); else resolve(result)
    }
    const 钟 = setTimeout(() => 完成(new Error(方法 + ' 请求超时')), 时限)
    等.set(id, 完成)
    发(带号(消息, id))
  })
  return { 请, 发, 关, get pid() { return child.pid } }
}

export function ACP连接(spec, { 更新 = () => {}, 权限 = (_, 回) => 回({ outcome: 'cancelled' }) } = {}) {
  const 线 = JSON行连接(spec, 'ACP', (消息, 回, 发送) => {
    if (消息.jsonrpc !== '2.0') return
    const { id, method, params, result, error } = 消息
    const 发 = data => 发送({ jsonrpc: '2.0', ...data })
    if (!method) return 回(id, error ? Object.assign(new Error(error.message), { code: error.code }) : null, result)
    if (id == null) {
      if (method === 'session/update') 更新(params)
      return
    }
    if (method === 'session/request_permission') {
      权限(params, outcome => 发({ id, result: { outcome } }))
      return
    }
    发({ id, error: { code: -32601, message: 'ACP client does not implement ' + method } })
  })
  return {
    请: (method, params, 时限) => 线.请({ jsonrpc: '2.0', method, params }, method, 时限),
    通知: (method, params) => 线.发({ jsonrpc: '2.0', method, params }),
    关: 线.关,
    get pid() { return 线.pid },
  }
}
