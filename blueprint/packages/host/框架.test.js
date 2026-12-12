// 节点框架（11-16 用户：「有就自动显示，没有就自动没有，前端显示与后端文件就是一个东西」；11-24 改成逐层查找、不拷贝：「改成逻辑最简洁高效不会出错的版本」）。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { existsSync, readFileSync, readdirSync, mkdirSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 框架夹, 框架块们, 有效块, 节点块们, 线Of, 存到层, 从层拿走, 放回块, 放块, 拿走块, 挪块, 设块设置, 块夹, 预设框架夹, 所有项目底, 专家线Of, 自带大师框架夹, 大师框架夹 } from './src/框架.js'
import { 改条 } from './src/条.js'

// 用户那层（所有项目、专家）换到临时文件夹，不碰这台电脑上的 ~/.blueprint。
process.env.BLUEPRINT_PRESETS_DIR = mkdtempSync(join(tmpdir(), 'bp-presets-'))
process.env.BLUEPRINT_MASTERS_DIR = mkdtempSync(join(tmpdir(), 'bp-masters-'))
import { 要跑的 } from './src/钩子.js'

async function 新项目(t) {
  const 根 = await mkdtemp(join(tmpdir(), 'bp-框架-'))
  t.after(() => rm(根, { recursive: true, force: true }))
  return 根
}
const 名们 = 们 => 们.map(项 => 项.插.名)
/** 往项目那一层的架子上放一个测试用的插件（每轮停前插一句，落在「轮后」）。 */
function 架上(根, 名) {
  const 夹 = join(根, '.blueprint', 'plugins', 名)
  mkdirSync(夹, { recursive: true })
  writeFileSync(join(夹, 'PLUGIN.md'), `---\nname: ${名}\ntitle: ${名}\nsummary: 测试\nversion: 1\nprotocol: 1\nhooks:\n  - when: turn-end\n    text: 话.md\n---\n`)
  writeFileSync(join(夹, '话.md'), '停前看一眼')
}

test('① 新项目框架是空的，节点照样收到自带的全部块；② 块直接读仓库里自带的那份（仓库改了马上看到）；@提示词 照样解析', async t => {
  const 根 = await 新项目(t)
  const 块们 = 框架块们(根)
  const 节 = { 编号: 'N1', 类型: '普通' }
  assert.deepEqual(名们(有效块(根, 节)).sort(), ['experts', 'system-guide', 'tactic-list', 'talk-reminder'].sort(), '自带的全部块')
  assert.ok(!existsSync(框架夹(根)) || readdirSync(框架夹(根)).length === 0, '项目里一块都没拷')
  const 说明 = 块们.get('builtin/节点前/20-system-guide')
  assert.ok(说明.夹.startsWith(预设框架夹('default')), '读的就是仓库里那份')
  assert.equal(说明.钩们[0].text, '@提示词/结构.md')
  assert.ok(要跑的('start', { 根, 节点: 节 }).some(x => x.插件.名 === 'system-guide'), '开工时照样插系统说明')
  for (const 块 of 块们.values()) assert.deepEqual(块.错们, [], 块.号)
  // 11-22：范围的文件夹是 所有节点 和各类型（专家、codex、claude-code）；普通没有自己的一夹，plan 不是类型。默认只有 所有节点 一夹，没有段。
  for (const 夹名 of ['Chief of Staff', 'Owner', 'Worker', '普通', 'plan']) assert.ok(!existsSync(join(框架夹(根), 夹名)), `${夹名} 没有`)
  for (const 型 of ['普通', '专家', 'codex', 'claude-code']) assert.deepEqual(要跑的('tactic', { 根, 节点: { 编号: 'N2', 类型: 型 } }).map(x => x.插件.名), [], `${型} 默认没有段`)
})

test('放、拿走、挪、调设置：都是动文件夹；拿走的进框架回收；文件夹放错位置记成错', async t => {
  const 根 = await 新项目(t)
  架上(根, 'tail-note')
  const 号 = 放块(根, 'node:N1', 'tail-note')
  assert.equal(号, 'node:N1/轮后/tail-note')
  assert.ok(名们(有效块(根, { 编号: 'N1', 类型: '普通' })).includes('tail-note'))
  assert.ok(!名们(有效块(根, { 编号: 'N2', 类型: '普通' })).includes('tail-note'), '只给 N1')
  设块设置(根, 号, { 甲: 1 })
  const 挪后 = 挪块(根, 号, { 范围: 'project' })
  assert.equal(挪后, 'project/轮后/tail-note')
  assert.deepEqual(有效块(根, { 编号: 'N2', 类型: '普通' }).find(项 => 项.plugin === 挪后).settings, { 甲: 1 })
  拿走块(根, 挪后)
  assert.ok(!existsSync(块夹(根, 挪后)))
  assert.ok(existsSync(join(根, '系统文档', '框架回收')))
  assert.throws(() => 放块(根, 'node:N1', '没有这个'), /架子上没有/)
  assert.throws(() => 放块(根, 'kind:普通', 'tail-note'), /没有自己的一夹/)
})

// 11-18 用户：保存、删掉都能选「仅限此节点／此类节点／全部节点」。三层里同名的是同一块的三份（11-22 起「此类」是类型）。
test('三层：近的一份盖住远的；往小存另存一份、往大存并上去；按层拿走留「不要」，放得回来', async t => {
  const 根 = await 新项目(t)
  const W1 = { 编号: 'W1', 类型: '专家' }, W2 = { 编号: 'W2', 类型: '专家' }, D1 = { 编号: 'D1', 类型: '普通' }
  架上(根, 'tail-note'); 架上(根, 'tail-two')
  const 岗 = 放块(根, 'kind:专家', 'tail-note')
  assert.equal(岗, 'kind:专家/轮后/tail-note')
  const 岗位页 = 节 => 有效块(根, 节).filter(项 => 项.插.名 === 'tail-note')
  assert.deepEqual(岗位页(D1), [], '普通不收专家那一层的')
  const 原序 = 名们(有效块(根, W1))

  // 往小存：W1 得到自己的一份，W2 还是这一类型的那份；W1 只收到一份，先后不变。
  const 份 = 存到层(根, 岗, 'node:W1', 线Of(W1), 号 => { 设块设置(根, 号, { 改过: 1 }); return 号 })
  assert.equal(份, 'node:W1/轮后/tail-note')
  assert.equal(岗位页(W1).length, 1)
  assert.deepEqual([岗位页(W1)[0].plugin, 岗位页(W1)[0].来自, 岗位页(W1)[0].盖, 岗位页(W1)[0].盖号], [份, 'W1', '所有 专家', 岗])
  assert.deepEqual(岗位页(W1)[0].settings, { 改过: 1 })
  assert.deepEqual([岗位页(W2)[0].plugin, 岗位页(W2)[0].盖, 岗位页(W2)[0].settings], [岗, null, {}], 'W2 还是原来的')
  assert.deepEqual(名们(有效块(根, W1)), 原序, '换了一份，先后不变')

  // 往大存到这一类：W1 那份并上去，原来这一类的那份进回收；W2 也变了。
  assert.equal(存到层(根, 份, 'kind:专家', 线Of(W1)), 岗)
  assert.ok(!existsSync(块夹(根, 份)), 'W1 自己那份没了')
  assert.deepEqual([岗位页(W2)[0].plugin, 岗位页(W2)[0].settings], [岗, { 改过: 1 }])
  assert.ok(existsSync(join(根, '系统文档', '框架回收')), '原来那份进回收')

  // W2 自己改一份；W1 从这一类往大存到全部节点：这一类那份并上去，W2 自己的不动，别的类也收到。
  const 二 = 存到层(根, 岗, 'node:W2', 线Of(W2))
  const 全 = 存到层(根, 岗, 'project', 线Of(W1))
  assert.equal(全, 'project/轮后/tail-note')
  assert.ok(!existsSync(块夹(根, 岗)))
  assert.equal(岗位页(W1)[0].plugin, 全)
  assert.deepEqual([岗位页(W2)[0].plugin, 岗位页(W2)[0].盖], [二, '整个项目'], 'W2 有自己的一份，不受影响')
  assert.equal(岗位页(D1)[0].plugin, 全, '别的类型也收到')

  // 往小存时改不成：不留下半份。
  assert.throws(() => 存到层(根, 'builtin/节点前/20-system-guide', 'node:W1', 线Of(W1), () => { throw new Error('改不成') }), /改不成/)
  assert.ok(!existsSync(块夹(根, 'node:W1/节点前/20-system-guide')))

  // 按层拿走：只 W1 不要 → 留一个「不要」，图上划掉；放得回来。
  const 专 = 'builtin/节点前/50-experts', 有专 = 节 => 名们(有效块(根, 节)).includes('experts')
  assert.deepEqual(从层拿走(根, '50-experts', 'node:W1', 线Of(W1)), { 记号: true })
  assert.deepEqual([有专(W1), 有专(W2), 有专(D1)], [false, true, true])
  assert.deepEqual(节点块们(根, W1).不要.map(({ plugin, 来自, 在, 在范围 }) => ({ plugin, 来自, 在, 在范围 })), [{ plugin: 专, 来自: '自带', 在: 'W1', 在范围: 'node:W1' }])
  放回块(根, '50-experts', 'node:W1')
  assert.ok(有专(W1))
  assert.throws(() => 放回块(根, '50-experts', 'node:W1'), /没有说不要/)

  // 这一类都不要：W1 自己的记号并掉，这一类留一个；别的类照旧。
  从层拿走(根, '50-experts', 'node:W1', 线Of(W1))
  assert.deepEqual(从层拿走(根, '50-experts', 'kind:专家', 线Of(W1)), { 记号: true })
  assert.deepEqual([有专(W1), 有专(W2), 有专(D1)], [false, false, true])
  assert.equal(节点块们(根, W1).不要[0].在, '所有 专家')
  assert.ok(!existsSync(join(框架夹(根), 'W1', '节点前', '50-experts')))

  // 本项目都不要：自带那份还在（只读），本项目留一个记号；这条线上近的记号并掉。
  assert.deepEqual(从层拿走(根, '50-experts', 'project', 线Of(W1)), { 记号: true })
  assert.deepEqual([有专(W1), 有专(D1)], [false, false])
  assert.ok(existsSync(块夹(根, 专)), '自带的不动') 
  assert.ok(!existsSync(join(框架夹(根), '专家', '节点前', '50-experts')))
  assert.deepEqual(节点块们(根, W1).不要.map(项 => 项.在范围), ['project'])
  assert.throws(() => 从层拿走(根, '50-experts', 'builtin', 线Of(W1)), /只读/)
  assert.throws(() => 拿走块(根, 专), /自带/)

  // 只在这个节点上的一块：直接拿走，不留记号。
  放块(根, 'node:W1', 'tail-two')
  assert.deepEqual(从层拿走(根, 'tail-two', 'node:W1', 线Of(W1)), { 记号: false })
  assert.ok(!名们(有效块(根, W1)).includes('tail-two'))
  assert.throws(() => 从层拿走(根, '没有这块', 'node:W1', 线Of(W1)), /框架里没有/)
})

// ── 11-24 逐层查找：所有项目那层、自带那层 ──
test('③ 存到所有项目：写进用户那层一份、清掉本项目那份；另一个没改过的项目马上看到，改过的照旧用自己的；④ 本节点那份盖过所有项目那份', async t => {
  const 甲 = await 新项目(t), 乙 = await 新项目(t), 丙 = await 新项目(t)
  const N = { 编号: 'N1', 类型: '普通' }
  const 说明Of = 根 => 有效块(根, N).find(项 => 项.插.名 === 'system-guide')
  const 字Of = 根 => readFileSync(join(说明Of(根).插.夹, '结构.md'), 'utf8').trim()
  const 改字 = 文 => 号 => 改条(null, 号, { 字们: { '结构.md': 文 } })
  // 丙先在本项目改过一份。
  存到层(丙, 'builtin/节点前/20-system-guide', 'project', 线Of(N), 号 => 改条(丙, 号, { 字们: { '结构.md': '丙自己的' } }))
  // 甲先存到本项目，再从本项目存到所有项目。
  const 项目的 = 存到层(甲, 'builtin/节点前/20-system-guide', 'project', 线Of(N), 号 => 改条(甲, 号, { 字们: { '结构.md': '甲本项目' } }))
  assert.equal(项目的, 'project/节点前/20-system-guide')
  const 到处 = 存到层(甲, 项目的, 'everywhere', 线Of(N), 号 => 改条(甲, 号, { 字们: { '结构.md': '到处都用' } }))
  assert.equal(到处, 'everywhere/节点前/20-system-guide')
  assert.ok(existsSync(join(所有项目底(甲), '所有节点', '节点前', '20-system-guide', '结构.md')), '写在用户那层')
  assert.ok(!existsSync(join(框架夹(甲), '所有节点', '节点前', '20-system-guide')), '本项目那份清掉了')
  assert.deepEqual([字Of(甲), 字Of(乙), 字Of(丙)], ['到处都用', '到处都用', '丙自己的'])
  assert.equal(说明Of(乙).范围, 'everywhere')
  // 乙的 N1 自己存一份：盖过所有项目那份。
  const 自己 = 存到层(乙, 说明Of(乙).plugin, 'node:N1', 线Of(N), 号 => 改条(乙, 号, { 字们: { '结构.md': '乙 N1 的' } }))
  assert.equal(自己, 'node:N1/节点前/20-system-guide')
  assert.deepEqual([字Of(乙), 说明Of(乙).盖范围], ['乙 N1 的', 'everywhere'])
  assert.equal(有效块(乙, { 编号: 'N2', 类型: '普通' }).find(项 => 项.插.名 === 'system-guide').范围, 'everywhere', '别的节点照旧')
  // 直接改自带的不行。
  assert.throws(() => 存到层(甲, 'builtin/节点前/32-tactic-list', 'builtin', 线Of(N)), /只读/)
  assert.throws(() => 改条(甲, 'builtin/节点前/32-tactic-list', { 标题: '改' }), /自带/)
})

test('⑤ 每一层的「不要」都挡得住：所有项目、本项目、本节点；放回来又收到', async t => {
  const 甲 = await 新项目(t), 乙 = await 新项目(t)
  const N1 = { 编号: 'N1', 类型: '普通' }, N2 = { 编号: 'N2', 类型: '普通' }
  const 有 = (根, 节) => 名们(有效块(根, 节)).includes('talk-reminder')
  assert.deepEqual(从层拿走(甲, '10-talk-reminder', 'node:N1', 线Of(N1)), { 记号: true })
  assert.deepEqual([有(甲, N1), 有(甲, N2)], [false, true])
  放回块(甲, '10-talk-reminder', 'node:N1')
  assert.deepEqual(从层拿走(甲, '10-talk-reminder', 'project', 线Of(N1)), { 记号: true })
  assert.deepEqual([有(甲, N1), 有(甲, N2), 有(乙, N1)], [false, false, true])
  放回块(甲, '10-talk-reminder', 'project')
  assert.deepEqual(从层拿走(甲, '10-talk-reminder', 'everywhere', 线Of(N1)), { 记号: true })
  assert.deepEqual([有(甲, N1), 有(乙, N1), 有(乙, N2)], [false, false, false], '所有项目都不要')
  放回块(甲, '10-talk-reminder', 'everywhere')
  assert.deepEqual([有(甲, N1), 有(乙, N1)], [true, true])
})

test('⑥ 专家那层只放改过的块：改了 plan 的一页，别的几页照旧读自带的（自带的以后改了照样拿到）；用户那层的不要挡得住自带的', async t => {
  const 线 = 专家线Of('plan'), 节 = { 编号: 'N1', 类型: '专家', 专家: 'plan' }
  const 根 = await 新项目(t)
  const 页们 = () => 有效块(根, 节).filter(项 => 项.插.钩们?.[0]?.when === 'tactic')
  // 12-02 随包的 plan 换成用户现在用的那份：轮前只有 vision、divide 两页（ground 标了不要，dialogue 没了）。
  assert.deepEqual(页们().map(项 => 项.范围), ['builtin-master:plan', 'builtin-master:plan'])
  const 号 = 存到层(null, 'builtin-master:plan/轮前/10-vision', 'master:plan', 线, 号 => 改条(null, 号, { 标题: 'Vision（改）' }))
  assert.equal(号, 'master:plan/轮前/10-vision')
  assert.deepEqual(readdirSync(join(大师框架夹('plan'), '轮前')), ['10-vision'], '用户那层只有改的这一页')
  const 别的 = 页们().filter(项 => 项.插.名 !== 'vision')
  assert.ok(别的.length === 1 && 别的.every(项 => 项.插.夹.startsWith(自带大师框架夹('plan'))), '别的几页读的是仓库里自带的')
  assert.equal(页们().find(项 => 项.插.名 === 'vision').插.标题, 'Vision（改）')
  从层拿走(null, '30-divide', 'master:plan', 线)
  assert.ok(!页们().some(项 => 项.插.名 === 'divide-plan'), '不要挡得住自带的')
  assert.ok(existsSync(join(自带大师框架夹('plan'), '轮前', '30-divide', 'PLUGIN.md')), '自带的不动')
})
