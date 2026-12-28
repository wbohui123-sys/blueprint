import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 开信息库, 关信息库, 开节点, 挪节点 } from '../defaults/src/index.js'
import { 连节点, 设并行母组 } from '../defaults/src/内核/节点.js'
import { 读取拖放关系, 计算图纸拖放 } from '../defaults/src/内核/图纸拖放.js'
import { 图纸关系 } from '../defaults/src/内核/图纸关系.js'
import { 预览做 } from '../canvas/模板预览.js'
import { 命中接入, 虚座位 } from '../canvas/拖节点.js'
import { 台树, 排台树, 台树规格 } from '../canvas/台树.js'
import { 节点动作 } from './src/平台入口.js'
import { 树Of } from './src/新名册.js'

test('N0 从子节点加入母组、在组内换序，再回到共享子节点层，预览和数据库的每一条线相同', async t => {
  const 根 = await mkdtemp(join(tmpdir(), '图纸拖放完整回归-'))
  t.after(() => { 关信息库(根); return rm(根, { recursive: true, force: true }) })
  const 库 = 开信息库(根, { 新建: true })
  const 源 = 开节点(库, { 名字: '拖动的卡片' })
  assert.equal(源, 'N0')
  const 首 = 开节点(库, { 名字: '第一位母节点' })
  const 次 = 开节点(库, { 名字: '第二位母节点' })
  const 角色 = 开节点(库, { 名字: '角色', 上一层: 首 })
  const 关卡 = 开节点(库, { 名字: '关卡', 上一层: 首 })
  const 地图 = 开节点(库, { 名字: '地图', 上一层: 关卡 })
  挪节点(库, 源, { 上一层: 首, 序: 0 })
  设并行母组(库, [首, 次])

  const 读 = () => 树Of(根)
  const 接线 = (母们, 子们) => 母们.flatMap(从 => 子们.map(到 => ({ 从, 到 })))
  const 边键 = 线们 => 线们.map(l => [l.从, l.到].join('→')).sort()
  const 基本线 = [...接线([首, 次], [角色, 关卡]), { 从: 关卡, 到: 地图 }]
  const 最初 = 读()
  let 模板 = {
    节点们: Object.values(最初.节点们).map(({ 编号, 上一层, ...n }) => ({ ...n, 键: 编号, 接在: 上一层 })),
    连线们: 最初.连线们,
  }
  const 拖 = async (动作, 关系落点, 预期线) => {
    const 当前 = 读()
    const 计划 = 计算图纸拖放(读取拖放关系(Object.values(当前.节点们), 当前.连线们), 源, 关系落点)
    const 请求 = { 动作, 编号: 源, 关系落点, 拖放验证: 计划.拖放验证 }
    const 错误结果 = { ...请求, 拖放验证: { ...请求.拖放验证, 之后: 请求.拖放验证.之前 } }
    await assert.rejects(节点动作(根, 错误结果), /图纸结构已变化/)
    assert.deepEqual(读(), 当前)
    模板 = 预览做(模板, 请求).预览
    assert.deepEqual(边键(模板.连线们), 边键(预期线))
    await 节点动作(根, 请求)
    const 保存 = 读()
    assert.deepEqual(边键(保存.连线们), 边键(预期线))
    assert.equal(图纸关系(Object.values(保存.节点们), 保存.连线们), 图纸关系(模板.节点们, 模板.连线们))
    return 保存
  }

  assert.deepEqual(边键(最初.连线们), 边键([...基本线, ...接线([首, 次], [源])]))
  const 并行线 = [...基本线, ...接线([源], [角色, 关卡])]
  const 并行后 = await 拖('并行接入', { 并行目标: 次, 并行侧: '前' }, 并行线)
  assert.deepEqual(并行后.根们, [首, 源, 次])
  assert.equal(并行后.节点们[源].并行母组, 并行后.节点们[首].并行母组)
  const 换序后 = await 拖('挪节点', { 同层目标: 首, 同层侧: '前' }, 并行线)
  assert.deepEqual(换序后.根们, [源, 首, 次])

  const 回到子层 = await 拖('挪节点', { 同层目标: 关卡, 同层侧: '后' }, [...基本线, ...接线([首, 次], [源])])
  assert.equal(回到子层.节点们[源].上一层, 首)
  assert.equal(回到子层.节点们[源].序, 回到子层.节点们[关卡].序 + 1)
  assert.equal(回到子层.节点们[源].并行母组, undefined)
  assert.equal(回到子层.节点们[角色].上一层, 首)
  assert.equal(回到子层.节点们[关卡].上一层, 首)
})

test('并行母节点移到组友前一层，预览和保存都把共享子节点留给组友', async t => {
  const 根 = await mkdtemp(join(tmpdir(), '并行母节点升层-'))
  t.after(() => { 关信息库(根); return rm(根, { recursive: true, force: true }) })
  const 库 = 开信息库(根, { 新建: true })
  const 源 = 开节点(库, { 名字: '12' }), 目标 = 开节点(库, { 名字: '876' })
  const 子们 = ['32', '制作王国', '建筑与家园设计', '世界与环境设计'].map(名字 => 开节点(库, { 名字, 上一层: 源 }))
  const 后代 = 开节点(库, { 名字: '保留的后代', 上一层: 子们[0] })
  设并行母组(库, [源, 目标])

  const 当前 = 树Of(根), 关系落点 = { 插在前面: 目标, 原母: null }
  const 计划 = 计算图纸拖放(读取拖放关系(Object.values(当前.节点们), 当前.连线们), 源, 关系落点)
  const 请求 = { 动作: '挪成母节点', 编号: 源, 关系落点, 拖放验证: 计划.拖放验证 }
  const 模板 = {
    节点们: Object.values(当前.节点们).map(({ 编号, 上一层, ...n }) => ({ ...n, 键: 编号, 接在: 上一层 })),
    连线们: 当前.连线们,
  }
  const 预览 = 预览做(模板, 请求).预览
  await 节点动作(根, 请求)
  const 保存 = 树Of(根)
  assert.equal(保存.节点们[目标].上一层, 源)
  assert.equal(保存.节点们[源].并行母组, undefined)
  for (const 子 of 子们) assert.equal(保存.节点们[子].上一层, 目标)
  const 边键 = 线们 => 线们.map(l => [l.从, l.到].join('→')).sort()
  const 预期线 = [`${源}→${目标}`, ...子们.map(子 => `${目标}→${子}`), `${子们[0]}→${后代}`].sort()
  assert.deepEqual(边键(预览.连线们), 预期线)
  assert.deepEqual(边键(保存.连线们), 预期线)
  assert.equal(图纸关系(Object.values(保存.节点们), 保存.连线们), 图纸关系(预览.节点们, 预览.连线们))
})

test('N0 从内层母组升到 N18 并行，原组保留共享子节点，有效的旧线也保留', async t => {
  const 根 = await mkdtemp(join(tmpdir(), '母节点跨组拖放-'))
  t.after(() => { 关信息库(根); return rm(根, { recursive: true, force: true }) })
  const 库 = 开信息库(根, { 新建: true })
  const 源 = 开节点(库, { 名字: 'N0' })
  const 首 = 开节点(库, { 名字: '12' }), 目标 = 开节点(库, { 名字: '876' })
  const 旧组友 = 开节点(库, { 名字: '建筑与家园设计', 上一层: 首 })
  const 同层 = 开节点(库, { 名字: '32', 上一层: 首 })
  const 共享子 = 开节点(库, { 名字: '角色与场景渲染', 上一层: 源 })
  const 关联卡 = 开节点(库, { 名字: '既有连线接到的节点' })
  挪节点(库, 源, { 上一层: 首, 序: 1 })
  设并行母组(库, [源, 旧组友])
  设并行母组(库, [首, 目标])
  连节点(库, 源, 关联卡)

  const 当前 = 树Of(根), 关系落点 = { 目标, 方向: '并排后' }
  const 读图 = 树 => 读取拖放关系(Object.values(树.节点们), 树.连线们)
  const 原图 = 读图(当前)
  // 保留下来的旧线如果会和新母组共享线组成环，同一个落点就确实无效。
  assert.throws(() => 计算图纸拖放({ ...原图, 连线们: [...原图.连线们, { 从: 同层, 到: 源 }] }, 源, 关系落点), /不能接成一个圈/)
  const 计划 = 计算图纸拖放(原图, 源, 关系落点)
  const 请求 = { 动作: '图纸拖放', 编号: 源, 关系落点, 拖放验证: 计划.拖放验证 }
  const 模板 = {
    节点们: Object.values(当前.节点们).map(({ 编号, 上一层, ...n }) => ({ ...n, 键: 编号, 接在: 上一层 })),
    连线们: 当前.连线们,
  }
  const 预览 = 预览做(模板, 请求).预览
  await 节点动作(根, 请求)
  const 保存 = 树Of(根)
  assert.equal(保存.节点们[源].并行母组, 保存.节点们[目标].并行母组)
  assert.equal(保存.节点们[共享子].上一层, 旧组友)
  assert.deepEqual(保存.根们.slice(0, 3), [首, 目标, 源])
  const 边键 = 线们 => 线们.map(l => [l.从, l.到].join('→')).sort()
  const 预期线 = [...[首, 目标, 源].flatMap(母 => [旧组友, 同层].map(子 => `${母}→${子}`)), `${旧组友}→${共享子}`, `${源}→${关联卡}`].sort()
  assert.deepEqual(边键(预览.连线们), 预期线)
  assert.deepEqual(边键(保存.连线们), 预期线)
  assert.equal(图纸关系(Object.values(保存.节点们), 保存.连线们), 图纸关系(预览.节点们, 预览.连线们))
})

test('横竖排的四个接入口在同树和跨树共用一个落点协议，画布和 SQLite 逐条一致', async t => {
  const 尺 = { 宽: () => 200, 高: () => 86 }
  const 线清单 = 线们 => 线们.map(l => `${l.从}→${l.到}`).sort()
  const 方向们 = ['上游', '下游', '并排前', '并排后']
  for (const 排向 of ['横', '竖']) for (const 同树 of [true, false]) for (const 方向 of 方向们) {
    await t.test(`${排向}排 ${同树 ? '同树' : '跨树'} ${方向}`, async t => {
      const 根 = await mkdtemp(join(tmpdir(), '四边拖放-'))
      t.after(() => { 关信息库(根); return rm(根, { recursive: true, force: true }) })
      const 库 = 开信息库(根, { 新建: true })
      const 母 = 开节点(库, { 名字: '目标树' })
      const 旧母 = 同树 ? 母 : 开节点(库, { 名字: '源树' })
      const 前卡 = 开节点(库, { 名字: '前面的卡', 上一层: 母 })
      const 目标 = 开节点(库, { 名字: '四边都可接入', 上一层: 母 })
      const 后卡 = 开节点(库, { 名字: '后面的卡', 上一层: 母 })
      const 源 = 开节点(库, { 名字: '移动的分支', 上一层: 旧母 })
      const 后代 = 开节点(库, { 名字: '随分支移动', 上一层: 源 })
      const 当前 = 树Of(根), 全图 = 台树(当前), vis = 全图.nodes
      const 规格 = { ...台树规格, 方向: 排向 }, 果 = 排台树(vis, 尺, 规格, 全图.连线们)
      const { x, y } = 果.pos[目标]
      const 点们 = 排向 === '横' ? [[4, 43], [196, 43], [100, 4], [100, 82]] : [[100, 4], [100, 82], [4, 43], [196, 43]]
      const [dx, dy] = 点们[方向们.indexOf(方向)]
      const 场 = { 果, vis, 全图, 拖的: 源, 尺, 规格 }
      const 落 = 命中接入({ x: x + dx, y: y + dy }, 场)
      const 位 = 虚座位(落, 场)
      assert.deepEqual(位.关系落点, { 直连: true, 目标, 方向 })
      await 节点动作(根, { 动作: '图纸拖放', 编号: 源, 关系落点: 位.关系落点, 根位置们: 位.根位置们, 拖放验证: 位.拖放验证 })
      const 已存 = 树Of(根)
      assert.equal(已存.节点们[源].上一层, 方向 === '上游' ? 旧母 : 方向 === '下游' ? 目标 : 母)
      if (方向.startsWith('并排')) assert.equal(已存.节点们[源].序, 已存.节点们[目标].序 + (方向 === '并排前' ? -1 : 1))
      const 预期 = [[母, 前卡], [母, 目标], [母, 后卡], [源, 后代]]
      if (方向 === '上游') 预期.push([旧母, 源], [源, 目标])
      else 预期.push([方向 === '下游' ? 目标 : 母, 源])
      const 期望线 = 预期.map(([从, 到]) => `${从}→${到}`).sort()
      assert.deepEqual(线清单(位.图线), 期望线)
      assert.deepEqual(线清单(已存.连线们), 期望线)
      关信息库(根)
      assert.deepEqual(线清单(树Of(根).连线们), 期望线)
    })
  }
})

test('自动画布跨母节点同层换序，SQLite 保存顺序并保留所有连线', async t => {
  const 根 = await mkdtemp(join(tmpdir(), '自动画布跨母节点换序-'))
  t.after(() => { 关信息库(根); return rm(根, { recursive: true, force: true }) })
  const 库 = 开信息库(根, { 新建: true })
  const 起点 = 开节点(库, { 名字: '起点' })
  const 左 = 开节点(库, { 名字: '左分支', 上一层: 起点 })
  const 右 = 开节点(库, { 名字: '右分支', 上一层: 起点 })
  const 目标 = 开节点(库, { 名字: '左分支后续', 上一层: 左 })
  const 源 = 开节点(库, { 名字: '右分支后续', 上一层: 右 })
  const 原 = 树Of(根)
  const 关系落点 = { 直连: true, 目标, 方向: '并排前' }
  const 计划 = 计算图纸拖放(读取拖放关系(Object.values(原.节点们), 原.连线们), 源, 关系落点)
  const { 拖放验证 } = 计划
  assert.equal(拖放验证.之前, 拖放验证.之后)
  assert.ok(拖放验证.层序)
  const 请求 = { 动作: '图纸拖放', 编号: 源, 关系落点, 拖放验证 }
  assert.deepEqual(await 节点动作(根, 请求), { 挪了: true })
  const 保存 = 树Of(根)
  assert.ok(保存.节点们[源].序 < 保存.节点们[目标].序)
  assert.deepEqual(保存.连线们, 原.连线们)
  await assert.rejects(节点动作(根, 请求), /图纸结构已变化/)
})
