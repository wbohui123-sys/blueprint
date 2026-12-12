import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, realpathSync, rmSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { 开信息库, 关信息库, 开节点, 节点Of, 记会话, 范围Of, 许可, 隔离命令, 装边界 } from './src/index.js'

// 原话流水夹换成临时的（开场段读 dreaming 两页、你说话时会记一句），不碰真的 ~/.blueprint/流水/。
process.env.BLUEPRINT_STREAM_DIR = join(mkdtempSync(join(tmpdir(), 'bp-流水夹-')), '流水')

/** 项目放在这个包旁边的临时夹里（不放系统临时目录、缓存：那两处本来就许写）。 */
function 摆项目(t) {
  const 夹 = fileURLToPath(new URL('./.台试验', import.meta.url))
  mkdirSync(夹, { recursive: true })
  const 父 = realpathSync(mkdtempSync(join(夹, 'p-')))
  const 根 = join(父, '本项目'), 别 = join(父, '别的项目')
  mkdirSync(join(根, '系统文档'), { recursive: true }); mkdirSync(join(根, 'docs'), { recursive: true }); mkdirSync(别, { recursive: true })
  writeFileSync(join(别, '秘密.txt'), '别人的'); writeFileSync(join(根, 'project.godot'), '工程'); writeFileSync(join(根, 'docs', '约定.md'), '约定')
  const 库 = 开信息库(根, { 新建: true })
  t.after(() => { 关信息库(根); rmSync(父, { recursive: true, force: true }) })
  // 节点全部平级（11-22）：N1 美术（根）、N2 画塔（接在 N1 后面）、N3 一个 Codex 节点
  const 主 = 开节点(库, { 名字: '美术' })
  开节点(库, { 上一层: 主, 名字: '画塔' })
  开节点(库, { 上一层: 主, 名字: '外包', 类型: 'codex' })
  return { 根, 别, 库 }
}

test('在项目里做（11-13 晚：没有台）：谁都在整个项目里读写；谁都碰不到系统文档、读不到上一级', t => {
  const { 根, 库 } = 摆项目(t)
  const 工 = 范围Of(库, 根, 节点Of(库, 'N2')), 总 = 范围Of(库, 根, 节点Of(库, 'N1'))
  assert.deepEqual(工.写, [realpathSync(根)], '整个项目都能写')
  assert.deepEqual(总.写, 工.写, '谁都一样')
  assert.deepEqual(范围Of(库, 根, 节点Of(库, 'N3')).写, 工.写, '外部节点也一样')
  assert.ok(许可(工, 'art/x.png', true).endsWith('/art/x.png'), '相对路径从项目根起算')
  assert.ok(许可(工, 'x.png', true), '根上也写得进')
  assert.ok(许可(工, join(根, 'docs/约定.md'), true))
  assert.ok(许可(工, 根, false, undefined, true), '项目根给看元数据')
  assert.throws(() => 许可(工, join(根, '..')), /别的项目，读不到/, '上一级只能路过，列不出、读不到')
  assert.throws(() => 许可(工, join(根, '系统文档/信息.db')), /系统文档是机器的/)
  assert.throws(() => 许可(总, join(根, '../别的项目/秘密.txt')), /别的项目，读不到/)
  assert.ok(许可(工, '/usr/bin/env'), '系统的程序照旧能读')
})

test('命令关在 Seatbelt 里：项目里随便写，别的项目和私人文件夹读不到，工具、临时目录、缓存照用', { skip: process.platform !== 'darwin' }, t => {
  const { 根, 库 } = 摆项目(t)
  const 跑 = (号, 命令) => {
    const spec = 隔离命令({ argv: ['/bin/bash', '-c', 命令], cwd: 根, env: process.env }, 范围Of(库, 根, 节点Of(库, 号)))
    try { return { 通: true, 出: execFileSync(spec.argv[0], spec.argv.slice(1), { cwd: spec.cwd, env: spec.env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim() } }
    catch (e) { return { 通: false, 出: String(e.stderr || e.message) } }
  }
  assert.equal(跑('N2', 'pwd').出, realpathSync(根), '命令从项目根起')
  assert.ok(跑('N2', 'mkdir -p art && echo a > art/a.png && cat art/a.png').通)
  assert.ok(跑('N2', 'echo x > 根上.txt').通, '根上也写得进')
  assert.equal(跑('N2', 'cat docs/约定.md').出, '约定')
  assert.ok(跑('N2', 'node -e "process.cwd()"').通, 'node 在项目根起得来')
  assert.equal(跑('N2', 'ls 系统文档').通, false, '系统文档碰不到')
  assert.equal(跑('N2', 'cat ../别的项目/秘密.txt').通, false)
  assert.equal(跑('N1', 'cat ../别的项目/秘密.txt').通, false)
  assert.equal(跑('N1', 'ls ~/Downloads').通, false)
  assert.equal(跑('N2', 'echo x > ../偷.txt').通, false, '项目外写不进')
  assert.equal(existsSync(join(根, '..', '偷.txt')), false)
  assert.ok(跑('N2', 'echo t > $TMPDIR/t && cat $TMPDIR/t').通, '临时目录照用')
  assert.ok(跑('N2', '/usr/bin/python3 -c "print(1)"').通, '系统工具照用')
})

test('dsh 每次调工具先看工作目录：能 stat 项目根、路径从根算；项目里读写都行；系统文档碰不到', async t => {
  const { 根, 库 } = 摆项目(t)
  记会话(库, 'N2', 'sess-N2')
  const 真根 = realpathSync(根)
  const fs = {
    processPath: p => p, async stat() { return { type: 'directory' } }, async lstat() { return {} },
    async resolve(p, o = {}) { return resolve(o.cwd || 真根, String(p)) },
    async readText() { return 'txt' }, async listDir() { return [] }, async writeText() {}, async editText() {},
    async streamText() {}, async readBytes() {}, async readByteRange() {},
  }
  let 钩子
  装边界({ get: k => ({ fs, subprocess: { spawn: x => x, spawnTerminal: x => x } })[k], on: (名, fn) => { if (名 === 'tools/execute') 钩子 = fn } })
  await 钩子({ name: 'working_directory', agent: { session: { id: 'sess-N2', header: { cwd: 根 } } } }, async () => {
    assert.ok(await fs.stat(真根), 'dsh 先 stat 工作目录：许')
    assert.equal(await fs.resolve('docs/约定.md', { cwd: 根 }), join(真根, 'docs/约定.md'), '相对路径从项目根算')
    await fs.writeText(join(真根, 'docs/约定.md'))
    assert.ok(await fs.listDir(真根))
    assert.ok(await fs.stat(join(真根, '系统文档')), 'dsh-agent-instructions 认项目根：问系统文档在不在，许')
    await assert.rejects(async () => fs.readText(join(真根, '系统文档', '信息.db')), /WORKSPACE/)
    await assert.rejects(async () => fs.readText(join(真根, '..', '别的项目', '秘密.txt')), /WORKSPACE/)
  })
})

test('开场目录里列的别的项目那页读得到（11-30 记 46）：只开那一个文件，那个项目别的东西照旧读不到', { skip: process.platform !== 'darwin' }, t => {
  const { 根, 别, 库 } = 摆项目(t)
  mkdirSync(join(别, '.blueprint'), { recursive: true })
  writeFileSync(join(别, '.blueprint', '项目记忆.md'), '---\nname: 项目记忆：别的项目\ndescription: 上一版王国\nmetadata: dreaming 2026-11-30T12:00:00+09:00，系统读原话流水整理的\n---\n\n上一版王国\n')
  mkdirSync(process.env.BLUEPRINT_STREAM_DIR, { recursive: true })
  writeFileSync(join(process.env.BLUEPRINT_STREAM_DIR, '.梦.json'), JSON.stringify({ [realpathSync(别)]: { 上次: '2026-11-30T03:00:00.000Z' } }))
  t.after(() => rmSync(join(process.env.BLUEPRINT_STREAM_DIR, '.梦.json'), { force: true }))
  const 范围 = 范围Of(库, 根, 节点Of(库, 'N3'))
  assert.ok(范围.读.includes(join(realpathSync(别), '.blueprint', '项目记忆.md')))
  const 跑 = 命令 => { const spec = 隔离命令({ argv: ['/bin/bash', '-c', 命令], cwd: 根, env: process.env }, 范围); try { return execFileSync(spec.argv[0], spec.argv.slice(1), { cwd: spec.cwd, env: spec.env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim() } catch { return null } }
  assert.match(跑('cat ../别的项目/.blueprint/项目记忆.md') || '', /上一版王国/, '那一页读得到')
  assert.equal(跑('cat ../别的项目/秘密.txt'), null, '那个项目别的文件照旧读不到')
  assert.equal(跑('ls ../别的项目/.blueprint'), null, '那个文件夹也列不出')
})
