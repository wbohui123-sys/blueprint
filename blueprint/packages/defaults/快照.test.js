// 项目快照（11-29，要求账构 204）：存在项目外面，不碰项目自己的 git；只存代码说明这类；能把改坏的文件读回来。
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, unlinkSync, truncateSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { 存快照, 快照夹, 单个上限, 快照设置 } from './src/快照.js'

function 项目(t, { git = false } = {}) {
  const 根 = mkdtempSync(join(tmpdir(), 'bp-快照 项目-'))
  t.after(() => { rmSync(快照夹(根), { recursive: true, force: true }); rmSync(根, { recursive: true, force: true }) })
  if (git) execFileSync('git', ['init', '-q'], { cwd: 根 })
  const 写 = (路, 文) => { mkdirSync(dirname(join(根, 路)), { recursive: true }); writeFileSync(join(根, 路), 文) }
  return { 根, 写 }
}
const 问 = (根, ...参) => execFileSync('git', [`--git-dir=${快照夹(根)}`, '-c', 'core.quotepath=false', ...参], { encoding: 'utf8' })
const 文件们 = 根 => 问(根, 'ls-tree', '-r', '--name-only', 'HEAD').split('\n').filter(Boolean).sort()

test('只存代码说明这类；不碰项目自己的 git；没变化不记；改坏了读得回来', async t => {
  const { 根, 写 } = 项目(t, { git: true })
  写('游戏/主.gd', '好的一版'); 写('美术规范.md', '规范'); 写('.blueprint/分工表.md', '表')
  for (const 路 of ['截图/a.png', '宣传片/v1.mp4', '游戏/.godot/缓存.bin', '发布/x.app/Contents/二进制', '系统文档/信息.db', '素材/包.zip']) 写(路, 'x')
  写('Blender/大.blend', ''); truncateSync(join(根, 'Blender/大.blend'), 单个上限 + 1)
  写('Blender/小.blend', 'b'); 写('忽略我.log', 'x'); 写('.gitignore', '*.log\n')
  const 一 = await 存快照(根, 'N2「沙」做完一轮：第一版')
  assert.ok(一)
  assert.deepEqual(文件们(根), ['.blueprint/分工表.md', '.gitignore', 'Blender/小.blend', '游戏/主.gd', '美术规范.md'].sort())
  assert.equal(execFileSync('git', ['for-each-ref'], { cwd: 根, encoding: 'utf8' }), '', '项目自己的库没有提交')
  assert.equal(execFileSync('git', ['ls-files'], { cwd: 根, encoding: 'utf8' }), '', '暂存区也没动')
  assert.equal(await 存快照(根, '没变'), null)
  写('游戏/主.gd', '改坏了'); unlinkSync(join(根, '美术规范.md'))
  const 二 = await 存快照(根, 'N3「天」做完一轮')
  assert.ok(二)
  assert.equal(问(根, 'show', `${一}:游戏/主.gd`), '好的一版')
  assert.equal(问(根, 'show', `${一}:美术规范.md`), '规范')
  assert.ok(!文件们(根).includes('美术规范.md'), '删掉的不在新一版里')
  assert.deepEqual(问(根, 'log', '--format=%s').trim().split('\n'), ['N3「天」做完一轮', 'N2「沙」做完一轮：第一版'])
  assert.equal(readFileSync(join(根, '游戏/主.gd'), 'utf8'), '改坏了', '存快照不改项目文件')
})

test('项目不是 git 仓库也照存，项目里不长出 .git；同时叫几次排着队存', async t => {
  const { 根, 写 } = 项目(t)
  写('a.txt', '1')
  const 头 = 存快照(根, '一'), 二 = 存快照(根, '二')
  assert.ok(await 头)
  assert.equal(await 二, null)
  assert.ok(!existsSync(join(根, '.git')))
})

test('超过总上限（11-30）：从最老的删起，最新一版总留着，说明照旧；删掉的版本里的东西清干净', async t => {
  const { 根, 写 } = 项目(t)
  const 原 = 快照设置.总上限
  t.after(() => { 快照设置.总上限 = 原 })
  写('a.txt', '一'); await 存快照(根, '一')
  const 一的a = 问(根, 'rev-parse', 'HEAD:a.txt').trim()
  写('a.txt', '二'); await 存快照(根, '二')
  写('a.txt', '三'); 写('b.txt', 'b')
  快照设置.总上限 = 1                                                    // 一版都放不下：只留最新一版
  await 存快照(根, '三')
  assert.deepEqual(问(根, 'log', '--format=%s').trim().split('\n'), ['三'])
  assert.equal(问(根, 'show', 'HEAD:a.txt'), '三')
  assert.deepEqual(文件们(根), ['a.txt', 'b.txt'])
  assert.throws(() => 问(根, 'cat-file', '-e', 一的a), '最老那版的 a.txt 清掉了')
  快照设置.总上限 = 原
  写('a.txt', '四'); await 存快照(根, '四')
  assert.deepEqual(问(根, 'log', '--format=%s').trim().split('\n'), ['四', '三'], '没超就照常往上接')
})
