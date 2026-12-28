// 插槽页上就地改、新写每一条（11-15）：改自带的先拷进项目那一层、注释留着、自带那份不动；带代码的拷过来代码照旧、字用改过的；
// 改时刻；新写一条（到点就放、段）；挪范围（框架里挪文件夹）；该拦的拦下。11-22 段二撤了关卡（停不停、跑检查）。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 插件们, 自带夹 } from './src/插件目录.js'
import { 条文字们, 改条, 新条 } from './src/条.js'
import { 框架夹, 框架块们, 挪块, 设块设置 } from './src/框架.js'

async function 新项目(t) {
  const 根 = await mkdtemp(join(tmpdir(), 'bp-item-'))
  t.after(() => rm(根, { recursive: true, force: true }))
  return 根
}
const 字 = (插, 文件) => 条文字们(插).find(x => x.文件 === 文件)?.文

test('改自带的：拷进项目那一层，引的提示词整篇拷过来，自带那份不动', async t => {
  const 根 = await 新项目(t)
  const 自带原文 = readFileSync(join(自带夹, 'system-guide', 'PLUGIN.md'), 'utf8')
  assert.equal(插件们(根).get('system-guide').层, '自带')
  改条(根, 'system-guide', { 标题: '系统说明（改）', 字们: { '@提示词/结构.md': '新正文\n第二行\n\n' } })
  const 改后 = 插件们(根).get('system-guide')
  assert.equal(改后.层, '项目')
  assert.deepEqual(改后.错们, [])
  assert.equal(改后.标题, '系统说明（改）')
  assert.equal(改后.钩们[0].text, '结构.md', '引的提示词拷成项目里的一份')
  assert.equal(字(改后, '结构.md'), '新正文\n第二行\n')
  assert.equal(readFileSync(join(自带夹, 'system-guide', 'PLUGIN.md'), 'utf8'), 自带原文)
})

test('旧触发位置不能新增或设置，Prompt 和 Skill 各自保存', async t => {
  const 根 = await 新项目(t)
  const 规则 = 新条(根, { 标题: '开工先读', 时刻: 'start', 文字: '先读指南', 范围: 'node:N1' })
  for (const 时刻 of ['tactic', 'step', 'turn-start', 'turn-end', 'after-compaction', 'tool:bash', 'finish']) {
    assert.throws(() => 新条(根, { 标题: '旧规则', 时刻, 文字: '旧正文' }), /旧插入点已停用/)
    assert.throws(() => 改条(根, 规则, { 时刻 }), /旧插入点已停用/)
  }
  assert.throws(() => 改条(根, 规则, { 时刻: 'mount' }), /插法不能互相挪/)
  assert.equal(框架块们(根).get(规则).钩们[0].when, 'start')
})

test('新增静态 Prompt、Skill，按节点或类型保存', async t => {
  const 根 = await 新项目(t)
  const 甲 = 新条(根, { 标题: '开工先看', 时刻: 'start', 文字: '先读指南' })
  const 乙 = 新条(根, { 标题: '复盘', 时刻: 'mount', 文字: '回头看一遍' })
  const 目录 = 插件们(根)
  for (const 名 of [甲, 乙]) assert.deepEqual(目录.get(名).错们, [], 名)
  assert.equal(目录.get(甲).适用, null)
  assert.equal(目录.get(乙).适用, null, '技能按框架范围提供')
  assert.equal(目录.get(乙).钩们[0].how, 'mount')
  assert.throws(() => 新条(根, { 标题: 'x', 时刻: 'start', 文字: ' ' }), /放什么/)
  // 11-16 起写进项目的框架：给范围就落在 范围/位置/ 下，挪范围＝挪文件夹，设置在块里的 设置.json。
  const 块 = 新条(根, { 标题: '开工先读', 时刻: 'start', 文字: '先读指南', 范围: 'node:N1' })
  assert.match(块, /^node:N1\/节点前\//)
  设块设置(根, 块, { 甲: 1 })
  const 挪后 = 挪块(根, 块, { 范围: 'kind:专家' })
  assert.match(挪后, /^kind:专家\/节点前\//)
  assert.ok(existsSync(join(框架夹(根), '专家', '节点前', 挪后.split('/').at(-1), 'PLUGIN.md')), '挪范围＝挪文件夹：落在这一类型的文件夹（专家）下')
  assert.deepEqual(框架块们(根).get(挪后).设置值, { 甲: 1 })
  assert.ok(!框架块们(根).has(块))
})

