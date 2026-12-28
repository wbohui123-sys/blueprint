import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { ClaudeWindows进程 } from './src/外部agent/ClaudeWindows沙箱.js'
import { WindowsCodex沙箱参数 } from './src/外部agent/Codex会话.js'

function 范围Of(t) {
  const 父 = realpathSync(mkdtempSync(join(tmpdir(), 'Blueprint-Windows-Claude-')))
  t.after(() => rmSync(父, { recursive: true, force: true }))
  const 根 = join(父, '项目'), 系统文档 = join(根, '系统文档'), Claude配置 = join(父, 'Claude配置')
  mkdirSync(系统文档, { recursive: true })
  return { 根, 禁: [系统文档], Claude配置 }
}

test('Codex 只在 Windows 显式启用原生工作区写入沙箱', () => {
  assert.deepEqual(WindowsCodex沙箱参数('darwin'), [])
  assert.deepEqual(WindowsCodex沙箱参数('win32'), ['-c', 'windows.sandbox="unelevated"', '-c', 'sandbox_mode="workspace-write"'])
})

test('Claude Windows 只授予本项目、对应的原生会话目录和私有临时目录，沿用 resume 参数', t => {
  const 范围 = 范围Of(t)
  const env = { claude_config_dir: 范围.Claude配置, CLAUDE_CODE_PROJECT_DIR_NAME: 'project-native-key', claude_code_tmpdir: '原有临时目录' }
  const argv = ['claude.exe', '--resume', 'fixture-session']
  const spec = ClaudeWindows进程({ cwd: 范围.根, env, argv }, 范围)
  t.after(spec.退出后)
  const 启动设置 = JSON.parse(spec.argv[2])
  const 会话目录 = join(范围.Claude配置, 'projects', 'project-native-key')
  assert.deepEqual(启动设置.可写目录, [范围.根, 会话目录])
  assert.deepEqual(启动设置.禁写目录, 范围.禁)
  assert.equal(启动设置.写权身份, 'claudeCode')
  assert.equal(spec.env.CLAUDE_CODE_TMPDIR, 启动设置.临时目录)
  assert.equal(Object.hasOwn(spec.env, 'claude_code_tmpdir'), false)
  assert.equal(existsSync(启动设置.临时目录), true)
  assert.deepEqual(spec.argv.slice(3), argv)
  spec.退出后()
  assert.equal(existsSync(启动设置.临时目录), false)
})

test('Claude Windows 拒绝给混有其他项目历史的目录授予写入权限，查模型只使用私有临时目录', t => {
  const 范围 = 范围Of(t)
  const env = { CLAUDE_CONFIG_DIR: 范围.Claude配置, CLAUDE_CODE_PROJECT_DIR_NAME: 'project-native-key' }
  const spec = { cwd: 范围.根, argv: ['claude.exe'], env }
  const 记录目录 = join(范围.Claude配置, 'projects', 'project-native-key')
  mkdirSync(记录目录, { recursive: true })
  writeFileSync(join(记录目录, '其他会话.jsonl'), JSON.stringify({ cwd: join(范围.根, '..', '另一个项目') }) + '\n')
  assert.throws(() => ClaudeWindows进程(spec, 范围), /无法确认 Claude Code 原生会话目录仅属于当前项目/)
  const 查询 = ClaudeWindows进程(spec, 范围, { 保存会话: false })
  t.after(查询.退出后)
  const 设置 = JSON.parse(查询.argv[2])
  assert.deepEqual(设置.可写目录, [])
  assert.deepEqual(设置.禁写目录, [])
  assert.equal(设置.临时目录, 查询.env.CLAUDE_CODE_TMPDIR)
})
