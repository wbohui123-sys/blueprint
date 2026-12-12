/**
 * 队员上图（11-27）：图纸树里画出节点开的子 agent；卡上只能开始、暂停、删除、在对话里说话，走它原生的那条路。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as info from '../defaults/src/index.js'
import { 树Of } from './src/新名册.js'
import { 节点动作 } from './src/平台入口.js'

process.env.BLUEPRINT_STREAM_DIR = join(await mkdtemp(join(tmpdir(), 'bp-流水夹-')), '流水')

async function 项目(t) {
  const 根 = await mkdtemp(join(tmpdir(), 'bp-队员图-'))
  const 库 = info.开信息库(根, { 新建: true })
  t.after(async () => { info.关信息库(根); await rm(根, { recursive: true, force: true }) })
  return { 根, 库 }
}

test('图纸树：队员挂在开它的节点后面，状态照它自己的会话，没有版本和标记', async t => {
  const { 根, 库 } = await 项目(t)
  const 号 = info.开节点(库, { 类型: '专家', 专家: 'team', 名字: '带队' })
  const 下 = info.开节点(库, { 名字: '普通下一层', 上一层: 号 })
  info.记队员(库, { 父: 号, 会话: 's-跑', 名字: '审查' })
  info.记队员(库, { 父: 号, 会话: 's-完' }); info.记队员结束(库, 's-完', 'completed')
  info.记队员(库, { 父: 号, 会话: 's-停' }); info.记队员结束(库, 's-停', 'aborted')
  info.记队员(库, { 父: 号, 会话: 's-断' })
  const 树 = 树Of(根, 节 => 节.会话 === 's-跑')
  assert.deepEqual(树.节点们[号].下一层们, [下, `${号}.1`, `${号}.2`, `${号}.3`, `${号}.4`])
  const 员 = 树.节点们[`${号}.1`]
  assert.equal(员.队员, true); assert.equal(员.由, 'dsh'); assert.equal(员.上一层, 号); assert.equal(员.会话, 's-跑'); assert.equal(员.名字, '审查')
  assert.equal(员.版本数, 0); assert.equal(员.标记, false)
  assert.deepEqual([1, 2, 3, 4].map(i => 树.节点们[`${号}.${i}`].状态), ['在做', '交了', '停了', '停了'])
  assert.deepEqual(树.根们, [号], '队员不是根')
})

test('平台动作：队员只能开始、暂停、删除、说话，走给它的那条路；别的动作退回', async t => {
  const { 根, 库 } = await 项目(t)
  const 号 = info.开节点(库, { 名字: '甲' })
  const 员号 = info.记队员(库, { 父: 号, 会话: 's-a' })
  const 收到 = []
  const 队员 = { dsh: { 停: 员 => { 收到.push(['停', 员.会话]) }, 说: (员, 话) => { 收到.push(['说', 员.会话, 话]) } } }
  assert.deepEqual(await 节点动作(根, { 动作: '暂停', 编号: 员号 }, { 队员 }), { ok: true })
  assert.deepEqual(await 节点动作(根, { 动作: '开始', 编号: 员号 }, { 队员 }), { ok: true })
  assert.deepEqual(await 节点动作(根, { 动作: '对节点说', 编号: 员号, 话: '换个思路' }, { 队员 }), { 编号: 员号, 会话: 's-a' })
  assert.deepEqual(await 节点动作(根, { 动作: '开对话', 编号: 员号 }, { 队员 }), { 会话: 's-a' })
  assert.deepEqual(收到, [['停', 's-a'], ['说', 's-a', '继续'], ['说', 's-a', '换个思路']])
  await assert.rejects(节点动作(根, { 动作: '标记', 编号: 员号, 开: true }, { 队员 }), /只能开始、暂停、删除/)
  await assert.rejects(节点动作(根, { 动作: '改节点', 编号: 员号, 名字: 'x' }, { 队员 }), /只能开始、暂停、删除/)
  await assert.rejects(节点动作(根, { 动作: '暂停', 编号: 员号 }), /还停不了/, '没接上 dsh 时说清楚')
  assert.deepEqual(await 节点动作(根, { 动作: '删节点', 编号: 员号 }, { 队员 }), { 编号们: [员号] })
  assert.deepEqual(收到.at(-1), ['停', 's-a'], '删之前先停')
  await assert.rejects(节点动作(根, { 动作: '暂停', 编号: 员号 }, { 队员 }), /没有队员/)
})
