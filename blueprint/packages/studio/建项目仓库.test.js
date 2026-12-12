// 建项目时项目文件夹自己是一个 git 仓库（11-14）：dsh 的 workspace-changes 每轮开头只扫这个项目，不扫外面的大仓库。
// 11-22 自由蓝图：新项目是空文件夹＋零节点的信息库；也能拿已有文件夹当项目（新项目.js）。
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { mkdtemp, mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir, homedir } from 'node:os'
import { 建项目仓库, 项目忽略, 项目排除, 建项目, 空名字, 打开文件夹 } from './src/新项目.js'
import { 开信息库, 关信息库, 信息库路径, 节点们 } from '../defaults/src/index.js'
import { 读项目名称 } from './src/借来的/项目名称.js'

test('建项目仓库：git init、写 .gitignore、系统文档整个排除；已经是仓库的不动；git 不在照样往下走', async t => {
  const 外 = await mkdtemp(join(tmpdir(), 'bp-项目仓库-')); t.after(() => rm(外, { recursive: true, force: true }))
  const 根 = join(外, '塔防')
  await mkdir(join(根, '系统文档'), { recursive: true })
  assert.equal(await 建项目仓库(根), true)
  assert.ok(existsSync(join(根, '.git')))
  assert.equal(readFileSync(join(根, '.gitignore'), 'utf8'), 项目忽略)
  assert.equal(execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: join(根, '系统文档'), encoding: 'utf8' }).trim().endsWith('/塔防'), true, 'rev-parse 找到的是项目自己')
  for (const 名 of ['信息.db', '信息.db-wal', '装配.json', '工作时间.json']) writeFileSync(join(根, '系统文档', 名), 'x')
  writeFileSync(join(根, '作品.md'), 'x')
  const 列 = 参数 => execFileSync('git', ['-c', 'core.quotepath=false', 'ls-files', '--others', ...参数, '--exclude-standard'], { cwd: 根, encoding: 'utf8' }).trim().split('\n').sort()
  assert.deepEqual(列([]), ['.gitignore', '作品.md'], '系统文档整个不进快照，项目里别的照常进')
  assert.ok(readFileSync(join(根, '.git', 'info', 'exclude'), 'utf8').endsWith(项目排除), '规则在 .git/info/exclude，模型看不到')
  assert.equal(await 建项目仓库(根), false, '已经是仓库的不动')
  const 没git = join(外, '没git'); await mkdir(没git)
  assert.equal(await 建项目仓库(没git, { git: '/没有/git' }), false)
  assert.ok(!existsSync(join(没git, '.gitignore')))
})

test('新项目（11-22 自由蓝图）：新建一个空文件夹、git 仓库、信息库零节点、项目名；同名就拒；没写名字依次叫 新项目、新项目 2', async t => {
  const 外 = await mkdtemp(join(tmpdir(), 'bp-新项目-')); t.after(() => rm(外, { recursive: true, force: true }))
  assert.equal(空名字(外), '新项目')
  const 根 = await 建项目(外, 空名字(外))
  t.after(() => 关信息库(根))
  assert.equal(根, join(外, '新项目'))
  assert.ok(existsSync(join(根, '.git')) && existsSync(信息库路径(根)))
  assert.deepEqual(节点们(开信息库(根)), [], '一个节点都没有：不建 Chief、不开会话')
  assert.equal((await 读项目名称(根)).name, '新项目')
  assert.deepEqual(readdirSync(根).sort(), ['.git', '.gitignore', '系统文档'])
  assert.equal(空名字(外), '新项目 2')
  await assert.rejects(建项目(外, '新项目'), /已经有一个叫「新项目」/)
})

test('打开已有文件夹：只建 系统文档/ 和信息库，别的文件不动、不 git init；已经是项目的直接回；不收相对路径、家目录、别的项目里面的', async t => {
  const 外 = await mkdtemp(join(tmpdir(), 'bp-打开-')); t.after(() => rm(外, { recursive: true, force: true }))
  const 夹 = join(外, '我的游戏'); await mkdir(夹); writeFileSync(join(夹, 'main.js'), 'x')
  const 回 = await 打开文件夹(夹)
  t.after(() => 关信息库(回.根))
  assert.equal(回.新立, true)
  assert.deepEqual(readdirSync(回.根).sort(), ['main.js', '系统文档'])
  assert.equal(readFileSync(join(回.根, 'main.js'), 'utf8'), 'x')
  assert.deepEqual(节点们(开信息库(回.根)), [])
  assert.equal((await 读项目名称(回.根)).name, '我的游戏')
  assert.equal((await 打开文件夹(夹)).新立, false, '已经是项目：直接打开')
  await mkdir(join(夹, '子'))
  await assert.rejects(打开文件夹(join(夹, '子')), /在另一个项目/)
  await assert.rejects(打开文件夹('相对/路径'), /完整路径/)
  await assert.rejects(打开文件夹(homedir()), /家目录/)
  await assert.rejects(打开文件夹(join(外, '没有')), /找不到/)
  await assert.rejects(打开文件夹(外, { 禁止们: [外] }), /专门的项目文件夹/)
})

test('打开已有的 git 仓库：系统文档/ 写进本机 .git/info/exclude（只写一次），.gitignore 和别的文件不动', async t => {
  const 外 = await mkdtemp(join(tmpdir(), 'bp-打开仓库-')); t.after(() => rm(外, { recursive: true, force: true }))
  const 夹 = join(外, '旧仓库'); await mkdir(夹)
  execFileSync('git', ['init', '-q'], { cwd: 夹 })
  writeFileSync(join(夹, '.gitignore'), 'node_modules/\n')
  const 回 = await 打开文件夹(夹)
  t.after(() => 关信息库(回.根))
  const 排除 = () => readFileSync(join(回.根, '.git', 'info', 'exclude'), 'utf8')
  assert.equal(排除().split('\n').filter(行 => 行.trim() === '系统文档/').length, 1)
  assert.equal(readFileSync(join(回.根, '.gitignore'), 'utf8'), 'node_modules/\n')
  const 未跟踪 = execFileSync('git', ['-c', 'core.quotepath=false', 'ls-files', '--others', '--exclude-standard'], { cwd: 回.根, encoding: 'utf8' })
  assert.ok(!未跟踪.includes('系统文档'), '系统文档不进改动')
})
