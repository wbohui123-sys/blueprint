import assert from 'node:assert/strict'
import childProcess, { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, realpath, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { WindowsAgent进程 } from './src/外部agent/WindowsAgent进程.js'
import { 加载WindowsACL, 运行WindowsAgent } from './src/外部agent/WindowsAgent启动.mjs'

async function 临时范围(t) {
  const 根 = await realpath(await mkdtemp(join(tmpdir(), 'Blueprint Windows ACL -')))
  t.after(() => rm(根, { recursive: true, force: true }))
  const 项目 = join(根, '项目目录')
  const 文档 = join(项目, '系统文档')
  const 临时目录 = join(根, '独立临时文件')
  const 会话 = join(根, '项目会话')
  await Promise.all([文档, 临时目录, 会话].map(目录 => mkdir(目录, { recursive: true })))
  return { 项目, 可写目录: [项目, 会话], 禁写目录: [文档], 临时目录, cwd: 项目 }
}

function 模拟ACL(记录, { initError, spawnError } = {}) {
  return {
    workspaceWriteSid: 路径 => 'S-1-4-项目:' + 路径,
    tempWriteSid: 路径 => 'S-1-4-临时:' + 路径,
    AclSandbox: class {
      constructor(配置) { 记录.push(['创建', 配置]) }
      async init() { 记录.push(['初始化']); if (initError) throw initError }
      spawn(配置) {
        记录.push(['启动', 配置])
        if (spawnError) throw spawnError
        return { wait: async () => { 记录.push(['等待子进程']); return { exitCode: 6 } } }
      }
      dispose() { 记录.push(['清理']) }
    },
  }
}

test('Windows Agent 管道启动原样传递 argv 和沙箱范围', async t => {
  const 范围 = await 临时范围(t)
  const argv = ['C:\\App Files\\node.exe', 'C:\\Agent files\\入口.js', '分支参数 "&"']
  const 退出后 = () => {}
  const spec = WindowsAgent进程({ cwd: 范围.cwd, argv, env: { TEMP: '共享目录', EXTRA: '保留' }, 退出后 }, 范围)
  assert.equal(spec.argv[0], process.execPath)
  assert.match(spec.argv[1], /WindowsAgent启动\.mjs$/)
  assert.deepEqual(JSON.parse(spec.argv[2]), 范围)
  assert.deepEqual(spec.argv.slice(3), argv)
  assert.deepEqual(spec.env, { EXTRA: '保留', TEMP: '共享目录' })
  assert.equal(spec.退出后, 退出后)
})

test('Windows ACL 从 DSH 自己的依赖树加载，单独安装 Blueprint 不需要装一份', async t => {
  const { 临时目录 } = await 临时范围(t)
  const 宿主入口 = join(临时目录, 'dsh.js')
  const 沙箱本地包 = join(临时目录, 'node_modules', '@deepseek-ai', 'dsh-sandbox-local')
  const ACL目录 = join(沙箱本地包, 'node_modules', '@deepseek-ai', 'dsh-sandbox-windows-acl')
  await mkdir(ACL目录, { recursive: true })
  await writeFile(join(沙箱本地包, 'index.js'), '')
  await writeFile(join(ACL目录, 'package.json'), JSON.stringify({ type: 'module', main: './index.js' }))
  await writeFile(join(ACL目录, 'index.js'), 'export const 来源 = "DSH";')

  const spec = WindowsAgent进程({ argv: ['node.exe'] }, { 项目: 临时目录, 宿主入口 })
  assert.equal(JSON.parse(spec.argv[2]).宿主入口, 宿主入口)
  assert.equal((await 加载WindowsACL(宿主入口)).来源, 'DSH')
})

test('Windows ACL 先保护系统文档再启动，使用精确的目录和 SID，子进程退出后清理', async t => {
  const 范围 = await 临时范围(t), 记录 = []
  const 写SID = 'S-1-4-项目:' + 范围.项目
  const 原临时 = process.env.TEMP
  const { AclSandbox, ...ACL } = 模拟ACL(记录)
  ACL.AclSandbox = class extends AclSandbox {
    init() { assert.equal(process.env.TEMP, 原临时); return super.init() }
    spawn(args) {
      for (const key of ['TEMP', 'TMP', 'TMPDIR']) assert.equal(process.env[key], 范围.临时目录)
      return super.spawn(args)
    }
    dispose() { assert.equal(process.env.TEMP, 原临时); super.dispose() }
  }
  const exitCode = await 运行WindowsAgent(范围, ['node.exe', 'entry.js', 'rpc'], ACL,
    (目录们, sid) => 记录.push(['拒绝写入', 目录们, sid]))
  assert.equal(exitCode, 6)
  assert.deepEqual(记录, [
    ['拒绝写入', 范围.禁写目录, 写SID],
    ['创建', { writableDirs: 范围.可写目录, tempDir: 范围.临时目录, writeSid: 写SID,
      tempWriteSid: 'S-1-4-临时:' + 范围.临时目录, mode: 'workspace-write' }],
    ['初始化'],
    ['启动', { command: 'node.exe', args: ['entry.js', 'rpc'], cwd: 范围.项目, stdio: 'inherit' }],
    ['等待子进程'],
    ['清理'],
  ])
})

test('Windows 目录查询可以从项目启动，只把指定状态目录授予写权限', async t => {
  const 范围 = await 临时范围(t), 记录 = []
  范围.可写目录 = 范围.可写目录.slice(1)
  await 运行WindowsAgent(范围, ['node.exe'], 模拟ACL(记录), () => assert.fail('不修改未授权项目的 ACL'))
  assert.deepEqual(记录[0][1].writableDirs, 范围.可写目录)
  assert.equal(记录[2][1].cwd, 范围.项目)
})

test('Windows Agent 拒绝保护外部目录、目录链接和与写范围重叠的私有临时目录', async t => {
  const 范围 = await 临时范围(t), 记录 = []
  const ACL = 模拟ACL(记录)
  const 保护 = () => assert.fail('无效配置不应动 ACL')
  const 链接 = join(范围.项目, '链接目录')
  await symlink(范围.临时目录, 链接, 'junction')
  await assert.rejects(运行WindowsAgent({ ...范围, 禁写目录: [范围.临时目录] }, ['node.exe'], ACL, 保护), /只能保护当前项目/)
  await assert.rejects(运行WindowsAgent({ ...范围, 禁写目录: [链接] }, ['node.exe'], ACL, 保护), /不接受链接目录/)
  await assert.rejects(运行WindowsAgent({ ...范围, 临时目录: 范围.禁写目录[0] }, ['node.exe'], ACL, 保护), /私有临时目录必须/)
  assert.deepEqual(记录, [])
})

test('Windows Agent 在系统文档无法保护或初始化失败时不启动，已初始化的沙箱始终清理', async t => {
  const 范围 = await 临时范围(t), 记录 = []
  const argv = ['node.exe']
  await assert.rejects(运行WindowsAgent(范围, argv, 模拟ACL(记录), () => { throw new Error('拒绝写入失败') }), /拒绝写入失败/)
  assert.deepEqual(记录, [])
  await assert.rejects(运行WindowsAgent(范围, argv, 模拟ACL(记录, { initError: new Error('初始化失败') }), () => {}), /初始化失败/)
  assert.deepEqual(记录.map(项 => 项[0]), ['创建', '初始化'])
  记录.length = 0
  await assert.rejects(运行WindowsAgent(范围, argv, 模拟ACL(记录, { spawnError: new Error('启动失败') }), () => {}), /启动失败/)
  assert.deepEqual(记录.map(项 => 项[0]), ['创建', '初始化', '启动', '清理'])
})

test('Windows ACP 连接由同一沙箱启动，只给测试项目与提供方状态目录写权限', async t => {
  const { 临时目录 } = await 临时范围(t)
  const 状态 = join(临时目录, 'Kimi 状态'), 原状态 = process.env.KIMI_CODE_HOME
  const 平台 = Object.getOwnPropertyDescriptor(process, 'platform')
  const 启动 = childProcess.spawn
  let 范围
  try {
    Object.defineProperty(process, 'platform', { value: 'win32' })
    process.env.KIMI_CODE_HOME = 状态
    childProcess.spawn = (_程序, 参数, 选项) => {
      assert.match(参数[0], /WindowsAgent启动\.mjs$/)
      范围 = JSON.parse(参数[1])
      return 启动(参数[2], 参数.slice(3), 选项)
    }
    syncBuiltinESMExports()
    const { ACP检查账号 } = await import('./src/外部agent/ACP会话.js')
    const { 程序覆盖 } = await import('./src/外部agent/程序.js')
    const { Agent按键 } = await import('./src/外部agent/目录.js')
    const fake = `require('node:readline').createInterface({ input: process.stdin }).on('line', line => {
      const { id } = JSON.parse(line)
      console.log(JSON.stringify({ id, jsonrpc: '2.0', result: { protocolVersion: 1, authMethods: [] } }))
    })`
    程序覆盖.set('kimiCode', { 命令: [process.execPath, '-e', fake] })
    try { assert.equal(await ACP检查账号(Agent按键.kimiCode), null) }
    finally { 程序覆盖.delete('kimiCode') }
    assert.deepEqual(范围.可写目录, [范围.项目, 状态])
    assert.equal(范围.写权身份, 'kimiCode')
    assert.notEqual(范围.临时目录, 范围.项目)
    assert.ok((await stat(状态)).isDirectory())
    await assert.rejects(stat(范围.临时目录), { code: 'ENOENT' })
  } finally {
    childProcess.spawn = 启动
    syncBuiltinESMExports()
    Object.defineProperty(process, 'platform', 平台)
    if (原状态 === undefined) delete process.env.KIMI_CODE_HOME
    else process.env.KIMI_CODE_HOME = 原状态
  }
})

test('同一个 Windows 项目的不同 Agent 使用各自稳定的写入身份', async t => {
  const 范围 = await 临时范围(t)
  const 身份 = async 写权身份 => {
    const 调用 = []
    await 运行WindowsAgent({ ...范围, 写权身份 }, ['node.exe'], 模拟ACL(调用), () => {})
    return 调用[0][1].writeSid
  }
  assert.equal(await 身份('claudeCode'), await 身份('claudeCode'))
  assert.notEqual(await 身份('claudeCode'), await 身份('pi'))
  assert.notEqual(await 身份('pi'), await 身份(undefined))
})

test('Windows 原生 ACL 允许项目与会话写入，经继承管道返回系统文档与项目外写入被拦截', {
  skip: process.platform !== 'win32', timeout: 40_000,
}, async t => {
  const 范围 = await 临时范围(t)
  const 探针 = `
    import { writeFileSync } from 'node:fs'
    let input = ''
    for await (const chunk of process.stdin) input += chunk
    const paths = JSON.parse(input)
    console.log(JSON.stringify(paths.map(path => {
      try { writeFileSync(path, 'write probe'); return true }
      catch (error) {
        if (error.code !== 'EPERM' && error.code !== 'EACCES') throw error
        return false
      }
    })))
  `
  const 宿主入口 = fileURLToPath(new URL('../../../app/package.json', import.meta.url))
  const spec = WindowsAgent进程({ argv: [process.execPath, '--input-type=module', '-e', 探针] }, { ...范围, 写权身份: 'pi', 宿主入口 })
  const child = spawn(spec.argv[0], spec.argv.slice(1), { env: spec.env, stdio: ['pipe', 'pipe', 'pipe'], signal: t.signal })
  let 输出 = '', 错误 = ''
  child.stdout.setEncoding('utf8').on('data', chunk => { 输出 += chunk })
  child.stderr.setEncoding('utf8').on('data', chunk => { 错误 += chunk })
  child.stdin.on('error', () => {}) // 早期启动失败由退出码与 stderr 断言报告。
  child.stdin.end(JSON.stringify([
    join(范围.项目, '项目写入检查.txt'),
    join(范围.可写目录[1], '会话写入检查.txt'),
    join(范围.临时目录, '临时写入检查.txt'),
    join(范围.禁写目录[0], '系统文档写入检查.txt'),
    join(范围.项目, '..', '项目外写入检查.txt'),
  ]))
  const [退出码] = await once(child, 'close')
  assert.equal(退出码, 0, 错误)
  assert.deepEqual(JSON.parse(输出), [true, true, true, false, false])
})
