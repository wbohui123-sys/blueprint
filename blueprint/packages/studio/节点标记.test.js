/**
 * 卡上的标记钮（11-27 用户：「暗下去之后就会标记成提醒的黄色状态，必须再按才能消除，放在节点上的暂停开始键边上」）：
 * 平台入口「标记」存进项目的信息库，图纸的树带给卡；只管颜色，状态、收件箱都不动。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as info from '../defaults/src/index.js'
import { 树Of } from './src/新名册.js'
import { 节点动作 } from './src/平台入口.js'

test('标记：平台入口按亮、按灭，树上带着；状态、收件箱、事件都不动；四种节点都能标；没有的节点报错', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'studio-mark-'))
  t.after(() => { info.关信息库(根); return rm(根, { recursive: true, force: true }) })
  const 库 = info.开信息库(根, { 新建: true })
  const 号们 = [
    info.开节点(库, { 类型: '普通', 名字: '游戏' }),
    info.开节点(库, { 类型: '专家', 名字: '策划', 专家: 'plan' }),
    info.开节点(库, { 类型: 'codex', 名字: '美术' }),
    info.开节点(库, { 类型: 'claude-code', 名字: '代码' }),
  ]
  const 前 = 树Of(根), 序前 = info.最新序(库)
  for (const 号 of 号们) assert.equal(前.节点们[号].标记, false)
  for (const 号 of 号们) assert.deepEqual(await 节点动作(根, { 动作: '标记', 编号: 号, 开: true }), { 标记: true })
  const 后 = 树Of(根)
  for (const 号 of 号们) {
    assert.equal(后.节点们[号].标记, true)
    assert.equal(后.节点们[号].状态, 前.节点们[号].状态, '状态照旧')
  }
  assert.deepEqual(后.收件们, [])
  assert.equal(info.最新序(库), 序前, '不记事件')
  assert.deepEqual(await 节点动作(根, { 动作: '标记', 编号: 号们[0], 开: false }), { 标记: false })
  assert.deepEqual(await 节点动作(根, { 动作: '标记', 编号: 号们[1] }), { 标记: false }, '没写 开: true 就是按灭')
  assert.deepEqual([树Of(根).节点们[号们[0]].标记, 树Of(根).节点们[号们[1]].标记, 树Of(根).节点们[号们[2]].标记], [false, false, true])
  await assert.rejects(节点动作(根, { 动作: '标记', 编号: 'N99', 开: true }), /没有节点 N99/)
})
