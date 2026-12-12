/**
 * 方案里不换开工过的节点的类型（11-27 新项目 26 的 N67：Codex 节点摆方案把自己改成 team 专家，确认后换成了 DeepSeek、Codex 对话断了）。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 开信息库, 关信息库, 记项目信息, 开节点, 节点Of, 提方案, 确认方案, 记事件, 改外部, 重置 } from './src/index.js'

process.env.BLUEPRINT_MEMORY_DIR = join(mkdtempSync(join(tmpdir(), 'bp-记忆夹-')), '记忆')

function 新项目(t) {
  const 根 = mkdtempSync(join(tmpdir(), 'bp-换类型-'))
  const 库 = 开信息库(根, { 新建: true })
  记项目信息(库, '编号到', 0)
  t.after(() => { 关信息库(根); rmSync(根, { recursive: true, force: true }) })
  return 库
}

test('方案：改自己的类型退回（摆方案的节点一定开工过）；名字、描述照旧能改', t => {
  const 库 = 新项目(t)
  const 我 = 开节点(库, { 类型: 'codex', 名字: '网络素材收集' })
  改外部(库, 我, 外 => ({ ...外, 线程: 't-1', state: 'done' }))
  assert.throws(() => 提方案(库, 我, [{ 键: 'x', 改: 我, 类型: '专家', 大师: 'team' }]), /已经开工过，不能换类型/)
  const 号 = 提方案(库, 我, [{ 键: 'x', 改: 我, 名字: '素材收集', 描述: '换个说法' }])
  确认方案(库, 号)
  assert.equal(节点Of(库, 我).类型, 'codex'); assert.equal(节点Of(库, 我).名字, '素材收集')
})

test('方案：没开工过的能换类型；点过开始、自己动过手的不能；重置以后又能换', t => {
  const 库 = 新项目(t)
  const 提 = 开节点(库, { 类型: '专家', 专家: 'plan', 名字: 'plan' })
  const 新 = 开节点(库, { 名字: '还没开', 上一层: 提 })
  const 开过 = 开节点(库, { 名字: '开过', 上一层: 提 })
  记事件(库, { 谁: '你', 种类: '开始', 节点: 开过 })
  const 号 = 提方案(库, 提, [{ 键: 'a', 改: 新, 类型: 'codex' }])
  确认方案(库, 号)
  assert.equal(节点Of(库, 新).类型, 'codex')
  assert.throws(() => 提方案(库, 提, [{ 键: 'b', 改: 开过, 类型: 'codex' }]), /开过」已经开工过/)
  重置(库, 开过)
  确认方案(库, 提方案(库, 提, [{ 键: 'b', 改: 开过, 类型: 'codex' }]))
  assert.equal(节点Of(库, 开过).类型, 'codex')
})
