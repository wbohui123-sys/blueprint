import { prepareIsolatedProjectStorage } from './isolated-project-storage.mjs'
// 验证独立运行的原生宿主已移除旧节点重启接口。
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const payload = resolve(process.env.BLUEPRINT_TEST_RUNTIME || fileURLToPath(new URL('../.build/runtime/', import.meta.url)))
const data = await mkdtemp(join(tmpdir(), 'blueprint-node-restart-backend-'))
let child, ready, log = ''
try {
  await prepareIsolatedProjectStorage(data)
  const env = { ...process.env, BLUEPRINT_DATA_HOME: data, BLUEPRINT_DOCUMENTS_HOME: join(data, '模拟文稿') }
  for (const key of Object.keys(env)) if (key.endsWith('_API_KEY') || ['NODE_PATH', 'NODE_OPTIONS'].includes(key)) delete env[key]
  child = spawn(join(payload, 'node/node'), [join(payload, 'backend.mjs')], { cwd: payload, env, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] })
  for (const stream of [child.stdout, child.stderr]) stream.on('data', bytes => { log += bytes })
  ready = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('隔离宿主启动超时')), 45000)
    child.once('error', reject)
    child.once('exit', code => { clearTimeout(timer); reject(new Error('隔离宿主提前退出 ' + code)) })
    child.on('message', message => { if (message.type === 'ready') { clearTimeout(timer); resolve(message) } })
  })
  const response = await fetch(ready.origin + '/studio/api/rpc', {
    method: 'POST',
    headers: { Cookie: `blueprint_session=${ready.token}`, Origin: ready.origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ method: 'node.restart', payload: {} }),
  })
  const result = await response.json()
  assert.equal(response.status, 404, JSON.stringify(result))
  assert.equal(result.ok, false)
  assert.match(result.message, /^没有这条:node\.restart/)
  console.log('真实引擎已拒绝旧节点重启接口。')
} catch (error) { console.error(log); throw error }
finally {
  if (child && child.exitCode === null) {
    await new Promise(resolve => { child.once('exit', resolve); child.kill('SIGTERM'); const timer = setTimeout(() => child.kill('SIGKILL'), 10000); timer.unref() })
  }
  await rm(data, { recursive: true, force: true })
}
