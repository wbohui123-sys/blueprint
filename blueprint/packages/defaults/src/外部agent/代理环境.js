import { execFileSync } from 'node:child_process'
import { isIP } from 'node:net'

const 代理变量 = ['http_proxy', 'https_proxy', 'all_proxy', 'ws_proxy', 'wss_proxy']

function 读mac代理() {
  try {
    return execFileSync('/usr/sbin/scutil', ['--proxy'], { encoding: 'utf8', timeout: 500, stdio: ['ignore', 'pipe', 'ignore'] })
  } catch { return '' }
}

function 代理地址(配置, 协议) {
  if (配置.get(协议 + 'Enable') !== '1') return ''
  const 主机 = (配置.get(协议 + 'Proxy') || '').replace(/^\[(.*)\]$/, '$1')
  const 端口 = Number(配置.get(协议 + 'Port'))
  const IP版本 = isIP(主机)
  if (!IP版本 && !/^[a-z0-9.-]+$/i.test(主机)) return ''
  if (!Number.isInteger(端口) || 端口 < 1 || 端口 > 65535) return ''
  // macOS 的 HTTPS 代理项是给 HTTPS 目的地用的 HTTP CONNECT 代理。
  return `http://${IP版本 === 6 ? '[' + 主机 + ']' : 主机}:${端口}`
}

/** Finder 启动时子进程也能读到 macOS 静态代理。PAC 和按网络接口配置继续由原生客户端解析。 */
export function 补系统代理环境(env, { platform = process.platform, 读取 = 读mac代理 } = {}) {
  if (platform !== 'darwin' || 代理变量.some(名 => env[名]?.trim() || env[名.toUpperCase()]?.trim())) return env
  const 例外 = (env.no_proxy?.trim() || env.NO_PROXY?.trim() || '').split(/[,\s]+/).filter(Boolean)
  if (例外.includes('*')) return env

  const 原文 = 读取()
  const 配置 = new Map([...原文.matchAll(/^  (\w+) : ([^\r\n]+)$/gm)].map(([, 名, 值]) => [名, 值.trim()]))
  if (配置.get('ProxyAutoConfigEnable') === '1' || 配置.get('ProxyAutoDiscoveryEnable') === '1') return env
  const http = 代理地址(配置, 'HTTP'), https = 代理地址(配置, 'HTTPS')
  if (!http && !https) return env

  const 例外原文 = 原文.match(/^  ExceptionsList : <array> \{\r?\n([\s\S]*?)^  \}/m)?.[1] || ''
  for (const [, 项] of 例外原文.matchAll(/^    \d+ : (\S+)\s*$/gm)) {
    if (!项.startsWith('<')) 例外.push(项.replace(/^\*\./, '.'))
  }
  const noProxy = [...new Set([...例外, 'localhost', '127.0.0.1', '::1', '[::1]'])].join(',')
  return {
    ...env,
    ...(http ? { http_proxy: http, HTTP_PROXY: http, ws_proxy: http, WS_PROXY: http } : {}),
    ...(https ? { https_proxy: https, HTTPS_PROXY: https, wss_proxy: https, WSS_PROXY: https } : {}),
    no_proxy: noProxy, NO_PROXY: noProxy,
  }
}
