import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, posix, win32 } from 'node:path'
import { 完整路径, 目录键, 输入目录 } from '../defaults/src/项目路径.js'
import { 工作区目录 } from './src/新项目.js'
import { 项目操作会话 } from './src/项目操作.js'
import { 文档目录 } from './src/文档目录.js'
import { 创建项目存储 } from './src/借来的/项目存储.js'
import { 开信息库, 关信息库 } from '../defaults/src/index.js'

const 项目 = 'D:\\工作 区\\Game Demo'
const 共享 = '\\\\Server\\视频 共享\\Game Demo'

test('DSH 0.4 Windows 默认环境和旧工作区同样只接受完整路径，保留 UNC 共享与盘符', () => {
  for (const path of [项目, 共享, 'd:/中文 路径/项目/', '\\工作 区', '/项目', 'D:项目', 'D:', '\\\\server', '', null]) {
    const registry = { environments: { mainDirectory: id => id === 'main' ? path : null } }
    const expected = [项目, 共享, 'd:/中文 路径/项目/'].includes(path) ? win32.resolve(path) : null
    assert.equal(工作区目录(registry, { defaultEnvironmentId: 'main', path: 'C:\\旧项目' }, win32), expected)
    assert.equal(工作区目录({}, { path }, win32), expected)
  }
  for (const value of [项目, 共享]) {
    assert.equal(输入目录('  "' + value + '"  ', win32), value)
    assert.equal(输入目录(value, win32), value)
  }
  assert.equal(输入目录('"/tmp/目录"', posix), '"/tmp/目录"')
  assert.notEqual(目录键('/Work/Game', posix), 目录键('/Work/game', posix))
  assert.equal(完整路径('/Work/Game', posix), true)
})

test('Windows 全停和终端成员按同一目录归属，不混入其他盘、共享、子目录或缺盘符的会话', () => {
  for (const cwd of [项目, 共享]) {
    const alt = cwd.replaceAll('\\', '/').toUpperCase() + '/'
    const sessions = [
      { sessionId: 'root', cwd }, { sessionId: 'resumed', cwd: alt },
      { sessionId: 'child', parentSessionId: 'resumed' },
      ...['C:\\工作 区\\Game Demo', '\\\\server\\另一共享\\Game Demo', cwd + '\\资料', '\\工作 区\\Game Demo', 'D:Game Demo']
        .map((cwd, i) => ({ sessionId: 'other-' + i, parentSessionId: 'root', cwd })),
    ]
    assert.deepEqual(项目操作会话(sessions, 'root', win32).map(s => s.sessionId), ['root', 'resumed', 'child'])
    assert.throws(() => 项目操作会话(sessions, 'other-3', win32), /认不出当前项目/)
  }
})

test('Windows 首次使用系统文档目录，已有设置、环境变量优先，PowerShell 不可用时保留原有回退', async t => {
  const base = await mkdtemp(join(tmpdir(), 'Blueprint-文档重定向-'))
  t.after(() => rm(base, { recursive: true, force: true }))
  const redirected = 'D:\\OneDrive - 工作\\我的文档'
  const env = { SystemRoot: 'C:\\Windows' }
  const options = { platform: 'win32', env }
  let calls = 0
  const run = async (file, args, config) => {
    calls++
    assert.equal(file, 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe')
    assert.ok(args.includes('-NoProfile') && args.at(-1).includes('MyDocuments'))
    assert.ok(config.windowsHide && config.timeout > 0)
    return { stdout: '\uFEFF' + redirected + '\r\n' }
  }
  assert.equal(await 文档目录(base, { ...options, run }), redirected)
  assert.equal(await 文档目录(base, { ...options, run, env: { ...env, BLUEPRINT_DOCUMENTS_HOME: 共享 } }), 共享)
  assert.equal(await 文档目录(base, { ...options, run: async () => { throw Error('受限') } }), undefined)
  assert.equal(await 文档目录(base, { ...options, run: async () => ({ stdout: '\\不确定盘符' }) }), undefined)
  const defaultRoot = join(base, '旧项目')
  await writeFile(join(base, '项目存储.json'), '\uFEFF' + JSON.stringify({ version: 1, revision: 7, defaultRoot, roots: [defaultRoot] }))
  assert.equal(await 文档目录(base, { ...options, run }), undefined)
  assert.equal(calls, 1)
  assert.equal(创建项目存储({ dataRoot: base }).snapshot().defaultRoot, defaultRoot)
})

test('Windows 同一路径不同拼写复用数据库，关闭任一拼写释放文件', { skip: process.platform !== 'win32' }, async t => {
  const root = await mkdtemp(join(tmpdir(), 'Blueprint-中文 项目-'))
  t.after(async () => { 关信息库(root); await rm(root, { recursive: true, force: true }) })
  const alias = root.toUpperCase().replaceAll('\\', '/')
  const db = 开信息库(root, { 新建: true })
  assert.equal(开信息库(alias), db)
  关信息库(alias)
  assert.throws(() => db.prepare('SELECT 1'))
})
