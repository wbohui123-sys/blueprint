import test from 'node:test'
import assert from 'node:assert/strict'
import { 补系统代理环境 } from './src/外部agent/代理环境.js'

const 静态代理 = `<dictionary> {
  ExceptionsList : <array> {
    0 : localhost
    1 : 10.0.0.0/8
    2 : *.local
    3 : <local>
  }
  HTTPEnable : 1
  HTTPPort : 7897
  HTTPProxy : 127.0.0.1
  HTTPSEnable : 1
  HTTPSPort : 8080
  HTTPSProxy : ::1
  ProxyAutoConfigEnable : 0
  ProxyAutoDiscoveryEnable : 0
  __SCOPED__ : <dictionary> {
    en0 : <dictionary> {
      HTTPSProxy : 192.0.2.9
    }
  }
}
`
const mac = { platform: 'darwin', 读取: () => 静态代理 }

test('macOS 子进程继承静态代理，并保留用户、本机和系统的代理例外', () => {
  const 原环境 = { PATH: '/usr/bin', NO_PROXY: 'model.example,localhost' }
  const env = 补系统代理环境(原环境, mac)
  assert.equal(env.PATH, 原环境.PATH)
  assert.equal(env.HTTP_PROXY, 'http://127.0.0.1:7897')
  assert.equal(env.http_proxy, env.HTTP_PROXY)
  assert.equal(env.WS_PROXY, env.HTTP_PROXY)
  assert.equal(env.HTTPS_PROXY, 'http://[::1]:8080')
  assert.equal(env.https_proxy, env.HTTPS_PROXY)
  assert.equal(env.WSS_PROXY, env.HTTPS_PROXY)
  assert.equal(env.NO_PROXY, 'model.example,localhost,10.0.0.0/8,.local,127.0.0.1,::1,[::1]')
  assert.equal(env.no_proxy, env.NO_PROXY)
  assert.equal(原环境.HTTP_PROXY, undefined)
})

test('显式代理、全站直连和其他操作系统沿用原环境', () => {
  const 读取 = () => assert.fail('不必查询系统代理')
  for (const env of [{ https_proxy: 'http://127.0.0.1:8081' }, { ALL_PROXY: 'socks5://127.0.0.1:9001' }, { WSS_PROXY: 'http://127.0.0.1:8082' }, { no_proxy: '*' }]) {
    assert.equal(补系统代理环境(env, { ...mac, 读取 }), env)
  }
  for (const platform of ['linux', 'win32']) {
    const env = {}
    assert.equal(补系统代理环境(env, { platform, 读取 }), env)
  }
})

test('自动代理配置和无可用静态代理的环境沿用原样', () => {
  const env = { PATH: '/usr/bin' }
  for (const 原文 of ['', 静态代理.replace('ProxyAutoConfigEnable : 0', 'ProxyAutoConfigEnable : 1'),
    静态代理.replace('ProxyAutoDiscoveryEnable : 0', 'ProxyAutoDiscoveryEnable : 1'),
    静态代理.replace('HTTPPort : 7897', 'HTTPPort : 65536').replace('HTTPSProxy : ::1', 'HTTPSProxy : invalid/path')]) {
    assert.equal(补系统代理环境(env, { ...mac, 读取: () => 原文 }), env)
  }
})
