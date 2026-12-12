/**
 * 队员（11-27）：节点自己开的子 agent 记进内核的队员表，图上画成挂在它后面的卡；不是节点（不进分工表、不算节点）。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 开信息库, 关信息库, 记项目信息, 开节点, 删节点, 节点们, 分工表文字, 队员Of, 会话的队员, 是队员号, 队员们, 记队员, 记队员名字, 记队员结束, 删队员 } from './src/index.js'

process.env.BLUEPRINT_STREAM_DIR = join(mkdtempSync(join(tmpdir(), 'bp-流水夹-')), '流水')

function 新项目(t) {
  const 根 = mkdtempSync(join(tmpdir(), 'bp-队员-'))
  const 库 = 开信息库(根, { 新建: true })
  记项目信息(库, '编号到', 0)
  t.after(() => { 关信息库(根); rmSync(根, { recursive: true, force: true }) })
  return { 根, 库 }
}

test('队员：编号接在开它的节点后面，按先后 .1 .2；同一个会话只记一次，再报来补名字、清掉结束', t => {
  const { 根, 库 } = 新项目(t)
  const 号 = 开节点(库, { 类型: '专家', 专家: 'team', 名字: '带队' })
  assert.equal(记队员(库, { 父: 号, 会话: 's-a', 名字: '审查' }), `${号}.1`)
  assert.equal(记队员(库, { 父: 号, 会话: 's-b' }), `${号}.2`)
  assert.equal(记队员(库, { 父: 号, 会话: 's-a' }), `${号}.1`, '再报来还是原来的号')
  assert.equal(队员Of(库, `${号}.1`).名字, '审查', '没给名字就留着原来的')
  assert.ok(记队员名字(库, 's-b', '写代码'))
  assert.ok(记队员结束(库, 's-a', 'aborted'))
  assert.equal(会话的队员(库, 's-a').结束, 'aborted')
  记队员(库, { 会话: 's-a', 父: 号 })
  assert.equal(会话的队员(库, 's-a').结束, null, '又跑起来了，结束清掉')
  assert.deepEqual(队员们(库, 号).map(员 => 员.编号), [`${号}.1`, `${号}.2`])
  assert.ok(是队员号(`${号}.1`) && 是队员号(`${号}.1.2`) && !是队员号(号))
  // 不是节点：节点表、分工表里都没有
  assert.equal(节点们(库).length, 1)
  assert.doesNotMatch(分工表文字(根), /审查|写代码/)
  assert.throws(() => 记队员(库, { 父: 'N99', 会话: 's-c' }), /没有 N99/)
})

test('队员：删掉连它开的一起不画、号不再用；父节点删了它也不画', t => {
  const { 库 } = 新项目(t)
  const 号 = 开节点(库, { 名字: '甲' })
  记队员(库, { 父: 号, 会话: 's-a' })
  记队员(库, { 父: `${号}.1`, 会话: 's-a1' })
  assert.equal(会话的队员(库, 's-a1').编号, `${号}.1.1`)
  assert.deepEqual(删队员(库, `${号}.1`), [`${号}.1`, `${号}.1.1`])
  assert.deepEqual(队员们(库), [])
  assert.equal(记队员(库, { 父: 号, 会话: 's-b' }), `${号}.2`, '删了的号不再用')
  删节点(库, 号)
  assert.deepEqual(队员们(库), [], '父删了就不画')
})
