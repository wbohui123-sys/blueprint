import assert from 'node:assert/strict'
import { win32 } from 'node:path'
import test from 'node:test'
import { Agent按键 } from './src/外部agent/目录.js'
import { WindowsAgent程序 } from './src/外部agent/Windows程序.js'

const { join } = win32
const 用户目录 = 'C:\\Users\\中文 用户 & Test'
const 本地目录 = join(用户目录, 'AppData', 'Local')
const 漫游目录 = join(用户目录, 'AppData', 'Roaming')
const npm夹 = join(漫游目录, 'npm')
const 系统Node = 'C:\\Program Files\\nodejs\\node.exe'

function 测试安装(附加环境 = {}) {
  const 文件们 = new Map()
  const 放 = (路, 内容 = '') => 文件们.set(路.toLowerCase(), Buffer.isBuffer(内容) ? 内容 : Buffer.from(内容))
  const 查 = key => WindowsAgent程序(Agent按键[key], {
    用户目录, 本进程: 'C:\\Program Files\\Blueprint\\Blueprint.exe',
    环境: { LOCALAPPDATA: 本地目录, APPDATA: 漫游目录, ProgramFiles: 'C:\\Program Files', ...附加环境 },
    读: 路 => 文件们.get(路.toLowerCase()), 在: 路 => 文件们.has(路.toLowerCase()),
  })
  const 安装包 = (nodeModules, name, 程序, bin) => {
    const 包夹 = join(nodeModules, name)
    放(join(包夹, 'package.json'), JSON.stringify({ name, bin: { [程序]: bin } }))
    const 入口 = join(包夹, bin)
    放(入口)
    return 入口
  }
  return { 放, 查, 安装包 }
}

test('Windows MiniMax 官方安装从 current 和包清单解析程序，升级后重新读取入口', () => {
  const 前缀 = join(用户目录, '.minimax-code')
  const pinnedNode = join(前缀, 'Toolchain', 'node.exe')
  const { 放, 查, 安装包 } = 测试安装()
  放(join(前缀, 'mcode.cmd'), 'SET /P MCODE_RELEASE=<"%~dp0current"')
  放(join(前缀, 'install.json'), '\uFEFF' + JSON.stringify({ nodeExecutable: pinnedNode }))
  放(pinnedNode)
  for (const 版本 of ['0.7.1', '0.8.8']) {
    const 入口 = 安装包(join(前缀, 'releases', 版本, 'node_modules'), '@minimax-ai/code', 'mcode', 'cli.js')
    放(join(前缀, 'current'), Buffer.from('\uFEFF' + 版本 + '\r\n', 'utf16le'))
    assert.deepEqual(查('miniMaxCode'), [pinnedNode, 入口])
  }
  放(join(前缀, 'current'), '..\\..\\其他项目')
  assert.equal(查('miniMaxCode'), null)
})

test('Windows MiniMax 自定义安装目录的 PowerShell 布局沿用安装器选定的 Node', () => {
  const 前缀 = "D:\\Tools\\A & B's MiniMax"
  const 发布 = join(前缀, 'releases', '0.8.8')
  const Node = join(前缀, 'Node', 'node.exe')
  const { 放, 查, 安装包 } = 测试安装({ MCODE_INSTALL_DIR: 前缀 })
  放(join(前缀, 'mcode.ps1'))
  放(join(前缀, 'current'), '0.8.8\r\n')
  放(join(发布, '.mcode-launcher.ps1'), "& '" + Node.replace(/'/g, "''") + "' (Join-Path $PSScriptRoot 'node_modules\\@minimax-ai\\code\\cli.js') @args\r\n")
  放(Node)
  const bin = 安装包(join(发布, 'node_modules'), '@minimax-ai/code', 'mcode', 'cli.js')
  assert.deepEqual(查('miniMaxCode'), [Node, bin])
})

test('Windows Kimi 识别未进入 PATH 的官方 exe 和 npm shim，直接启动真正的程序', () => {
  const { 放, 查, 安装包 } = 测试安装()
  const native = join(用户目录, '.kimi-code', 'bin', 'kimi.exe')
  const npmEntry = 安装包(join(npm夹, 'node_modules'), '@moonshot-ai/kimi-code', 'kimi', 'dist/main.mjs')
  放(系统Node)
  放(join(npm夹, 'kimi.cmd'), '"%_prog%" "%dp0%\\node_modules\\@moonshot-ai\\kimi-code\\dist\\main.mjs" %*\r\n')
  assert.deepEqual(查('kimiCode'), [系统Node, npmEntry])
  放(native)
  assert.deepEqual(查('kimiCode'), [native])
})

test('Windows npm 和 pnpm 的 PowerShell 启动文件须指向相符的包入口', () => {
  const pnpm夹 = join(本地目录, 'pnpm')
  const { 放, 查, 安装包 } = 测试安装({ Path: '"' + pnpm夹 + '";' + win32.dirname(系统Node) })
  const bin = 安装包(join(pnpm夹, 'global', '5', 'node_modules'), '@minimax-ai/code', 'mcode', 'cli.js')
  放(系统Node)
  放(join(pnpm夹, 'mcode.ps1'), '& "$basedir/node$exe" "$basedir/global/5/node_modules/@minimax-ai/code/cli.js" $args')
  assert.deepEqual(查('miniMaxCode'), [系统Node, bin])
  放(join(pnpm夹, 'mcode.cmd'), '"%_prog%" "%dp0%\\other\\cli.js" %*')
  放(join(pnpm夹, 'other', 'cli.js'))
  放(join(pnpm夹, 'mcode.ps1'), '& "$basedir/node$exe" "$basedir/global/5/node_modules/@minimax-ai/code/another.js" $args')
  assert.equal(查('miniMaxCode'), null)
})

test('Windows Pi 支持官方托管启动器和 npm 安装，返回 ACL 可调用的 Node argv', () => {
  const { 放, 查, 安装包 } = 测试安装()
  const npmEntry = 安装包(join(npm夹, 'node_modules'), '@earendil-works/pi-coding-agent', 'pi', 'dist/cli.js')
  放(系统Node)
  放(join(npm夹, 'pi.cmd'), '"%_prog%" "%dp0%\\node_modules\\@earendil-works\\pi-coding-agent\\dist\\cli.js" %*')
  assert.deepEqual(查('pi'), [系统Node, npmEntry])
  const 托管夹 = join(用户目录, '.pi', 'agent', 'bin')
  const 托管入口 = join(托管夹, 'pi-launcher.js')
  const 托管Node = join(本地目录, 'pi-node', 'current', 'node.exe')
  放(join(托管夹, 'pi.cmd'), '"%node%" "%~dp0pi-launcher.js" %*')
  放(托管入口)
  放(托管Node)
  assert.deepEqual(查('pi'), [托管Node, 托管入口])
})

test('Windows 原生 Antigravity 和 Grok 延用原先的安装路径', () => {
  const { 放, 查 } = 测试安装()
  const agy = join(本地目录, 'agy', 'bin', 'agy.exe')
  const grok = join(用户目录, '.grok', 'bin', 'grok.exe')
  放(agy)
  放(grok)
  assert.deepEqual(查('antigravity'), [agy])
  assert.deepEqual(查('grok'), [grok])
})

test('Windows 从 npm 的已知包识别外部 ACP CLI', () => {
  const { 放, 查, 安装包 } = 测试安装()
  放(系统Node)
  for (const [key, name, 程序, bin] of [
    ['zcode', 'zcode-acp-server', 'zcode-acp-server', 'dist/cli.js'],
    ['doubaoWork', '@bytedance/doubao-cli', 'doubao', 'scripts/run.cjs'],
    ['qoder', '@qoder-ai/qodercli', 'qoder', 'bundle/qoder-npm-dispatcher.cjs'],
    ['codeBuddy', '@tencent-ai/codebuddy-code', 'codebuddy', 'bin/codebuddy'],
    ['qwenCode', '@qwen-code/qwen-code', 'qwen', 'cli-entry.js'],
    ['copilot', '@github/copilot', 'copilot', 'npm-loader.js'],
    ['openCode', 'opencode-ai', 'opencode', 'bin/opencode.js'],
  ]) {
    const 入口 = 安装包(join(npm夹, 'node_modules'), name, 程序, bin)
    const 指向 = win32.relative(npm夹, 入口)
    放(join(npm夹, 程序 + '.cmd'), `IF EXIST "%dp0%\\node.exe" (\n  SET "_prog=%dp0%\\node.exe"\n)\n"%_prog%" "%dp0%\\${指向}" %*`)
    if (key === 'codeBuddy') {
      assert.equal(查(key), null, '无扩展名入口须确认由 Node 执行')
      放(入口, '#!/usr/bin/env node\n')
    }
    assert.deepEqual(查(key), [系统Node, 入口])
  }
  for (const [key, 程序] of [['trae', 'traecli'], ['devin', 'devin']]) {
    const exe = join(用户目录, '.local', 'bin', 程序 + '.exe')
    放(exe)
    assert.deepEqual(查(key), [exe])
  }
})

test('Windows 可在 GUI 尚未刷新 PATH 时找到用户 PNPM 和系统 WinGet 安装', () => {
  const pnpm夹 = join(本地目录, 'pnpm & 包')
  const 程序目录 = 'D:\\Applications'
  const { 放, 查, 安装包 } = 测试安装({ PnPm_HoMe: pnpm夹, PROGRAMW6432: 程序目录 })
  const pi = 安装包(join(pnpm夹, 'node_modules'), '@earendil-works/pi-coding-agent', 'pi', 'dist/cli.js')
  放(join(pnpm夹, 'pi.cmd'), '"%_prog%" "%dp0%\\node_modules\\@earendil-works\\pi-coding-agent\\dist\\cli.js" %*')
  放(系统Node)
  const grok = join(程序目录, 'WinGet', 'Links', 'grok.exe')
  放(grok)
  assert.deepEqual(查('pi'), [系统Node, pi])
  assert.deepEqual(查('grok'), [grok])
})

test('Windows Pi 展开自定义的波浪号配置路径', () => {
  const bin = join(用户目录, 'custom pi', 'bin')
  const exe = join(bin, 'pi.exe')
  const { 放, 查 } = 测试安装({ Pi_Coding_Agent_Dir: '~\\custom pi' })
  放(exe)
  assert.deepEqual(查('pi'), [exe])
})
