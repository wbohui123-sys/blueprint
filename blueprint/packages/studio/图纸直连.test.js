import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 开信息库, 关信息库, 开节点, 占编号 } from '../defaults/src/index.js'
import { 设并行母组 } from '../defaults/src/内核/节点.js'
import { 命中接入, 虚座位 } from '../canvas/拖节点.js'
import { 开始连线编辑, 切换连线候选, 连线编辑计划 } from '../canvas/连线编辑.js'
import { 台树, 排台树, 台树规格, 收起树 } from '../canvas/台树.js'
import { 节点动作 } from './src/平台入口.js'
import { 树Of } from './src/新名册.js'

const 尺 = { 宽: () => 200, 高: () => 88 }
async function 截图图纸(t, 旧母组 = false) {
  const 根 = await mkdtemp(join(tmpdir(), '蓝图直连截图回归-'))
  t.after(() => { 关信息库(根); return rm(根, { recursive: true, force: true }) })
  const 库 = 开信息库(根, { 新建: true })
  for (let i = 0; i <= 70; i++) 占编号(库)
  for (const [编号, 名字, 上一层] of [
    ['N41', '剧情与流程'], ['N48', '故事与人', 'N41'], ['N40', '城市地图', 'N41'],
    ['N62', '学校与昌国路', 'N40'], ['N70', '道路材质贴图'],
  ]) 开节点(库, { 编号, 名字, 上一层 })
  if (旧母组) 设并行母组(库, ['N40', 'N48'])
  return 根
}

const 母们 = (根, 到) => 树Of(根).连线们.filter(l => l.到 === 到).map(l => l.从).sort()
async function 拖(根, 拖的, 目标, 位置, 方向 = '横') {
  const 全图 = 台树(树Of(根)), vis = 全图.nodes, 规格 = { ...台树规格, 方向 }
  const 果 = 排台树(vis, 尺, 规格, 全图.连线们)
  const p = 果.pos[目标]
  const 指针 = 方向 === '横' ? { x: p.x + (位置 === '后' ? 198 : 2), y: p.y + 44 }
    : { x: p.x + 100, y: p.y + (位置 === '后' ? 86 : 2) }
  const 场 = { 果, vis, 全图, 拖的, 尺, 规格 }
  const 位 = 虚座位(命中接入(指针, 场), 场)
  assert.ok(位, `有 ${拖的} 至 ${目标} 的拖放预览`)
  await 节点动作(根, { 动作: '图纸拖放', 编号: 拖的, 关系落点: 位.关系落点, 根位置们: 位.根位置们, 拖放验证: 位.拖放验证 })
  assert.deepEqual(树Of(根).连线们.map(l => `${l.从}→${l.到}`).sort(), 位.图线.map(l => `${l.从}→${l.到}`).sort())
}
async function 编辑(根, 编号, 方向, id) {
  const 初 = 开始连线编辑(台树(树Of(根)), 编号, 方向)
  assert.ok(初.候选.has(id))
  const 稿 = 切换连线候选(初, id)
  const 计划 = 连线编辑计划(稿)
  const 要 = { 动作: '改节点连线', 编号, 方向, 节点们: [...稿.已选], 拖放验证: 计划.拖放验证 }
  await 节点动作(根, 要)
  await assert.rejects(节点动作(根, 要), /图纸结构已变化/)
}

for (const 方向 of ['横', '竖']) test(`${方向}排重做截图里的 N62、N70 拖放和逐条改线`, async t => {
  const 根 = await 截图图纸(t)
  await 拖(根, 'N62', 'N48', '后', 方向)
  assert.deepEqual(母们(根, 'N62'), ['N48'])
  await 拖(根, 'N62', 'N40', '后', 方向)
  assert.deepEqual(母们(根, 'N62'), ['N40'])
  await 拖(根, 'N48', 'N62', '前', 方向)
  assert.deepEqual(母们(根, 'N62'), ['N40', 'N48'])
  await 拖(根, 'N70', 'N48', '后', 方向)
  assert.deepEqual(母们(根, 'N70'), ['N48'])
  assert.deepEqual(母们(根, 'N62'), ['N40', 'N48'])
  await 编辑(根, 'N70', '上游', 'N40')
  assert.deepEqual(母们(根, 'N70'), ['N40', 'N48'])
  await 编辑(根, 'N48', '下游', 'N62')
  assert.deepEqual(母们(根, 'N62'), ['N40'])
  assert.deepEqual(母们(根, 'N70'), ['N40', 'N48'])
  assert.equal(开始连线编辑(台树(树Of(根)), 'N70', '下游').候选.has('N41'), false)
  关信息库(根)
  assert.deepEqual(母们(根, 'N62'), ['N40'])
})

test('旧并行组保留真实旧边，新增节点和删除恢复按各自连线处理', async t => {
  const 根 = await 截图图纸(t, true)
  await 拖(根, 'N70', 'N48', '后')
  assert.deepEqual(母们(根, 'N70'), ['N48'])
  assert.deepEqual(母们(根, 'N62'), ['N40', 'N48'])
  const 图 = 台树(树Of(根))
  assert.ok(收起树(图, new Set(['N48'])).nodes.some(n => n.node_id === 'N62'))
  assert.ok(!收起树(图, new Set(['N48'])).nodes.some(n => n.node_id === 'N70'))
  const 删除 = await 节点动作(根, { 动作: '删节点', 编号: 'N48' })
  assert.deepEqual(删除.编号们.sort(), ['N48', 'N70'])
  assert.deepEqual(母们(根, 'N62'), ['N40'])
  await 节点动作(根, { 动作: '恢复节点', 编号: 'N48' })
  assert.deepEqual(母们(根, 'N62'), ['N40', 'N48'])
  assert.deepEqual(母们(根, 'N70'), ['N48'])
  const { 编号 } = await 节点动作(根, { 动作: '加节点', 名字: '另一个节点', 上一层: 'N48', 直连: true })
  assert.deepEqual(母们(根, 编号), ['N48'])
})
