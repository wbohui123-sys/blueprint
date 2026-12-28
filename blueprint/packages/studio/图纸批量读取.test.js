import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 开信息库, 关信息库, 事务, 记项目信息, 节点们, 下一层们, 版本们, 总管Of } from '../defaults/src/index.js'
import { 树Of, 状态表 } from './src/新名册.js'

async function 临时图纸(t, 数量) {
  const 根 = await mkdtemp(join(tmpdir(), 'Blueprint-图纸批量读取-'))
  t.after(async () => { 关信息库(根); await rm(根, { recursive: true, force: true }) })
  const 库 = 开信息库(根, { 新建: true })
  const 添加 = 库.prepare('INSERT INTO "节点" ("编号","名字","类型","时间","上一层","序","会话") VALUES (?,?,?,?,?,?,?)')
  const 留版 = 库.prepare('INSERT INTO "版本" ("节点","第几版","时间","会话") VALUES (?,?,?,?)')
  const 事件 = 库.prepare('INSERT INTO "事件" ("时间","谁","种类","节点") VALUES (?,?,?,?)')
  const 接线 = 库.prepare('INSERT INTO "连线" ("从","到") VALUES (?,?)')
  const 时间 = new Date().toISOString()
  事务(库, () => {
    for (let i = 0; i < 数量; i++) {
      const 号 = 'N' + i, 上 = i ? 'N' + Math.floor((i - 1) / 5) : null
      添加.run(号, '工作卡' + 号, '普通', 时间, 上, i % 5, '会话' + 号)
      if (上) 接线.run(上, 号)
      留版.run(号, 1, 时间, '会话' + 号)
      for (let k = 0; k < 10; k++) 事件.run(时间, '你', !k ? '开节点' : k % 2 ? '开始' : '暂停', 号)
    }
  })
  return { 根, 库, 记录: (种类, 节点, 谁 = '你') => 事件.run(时间, 谁, 种类, 节点) }
}

test('图纸查询次数不随普通节点数增长，每次读取只核对一次节点状态', async t => {
  const 样本 = []
  for (const 数量 of [10, 80, 160]) {
    const { 根, 库 } = await 临时图纸(t, 数量)
    const 原 = 库.prepare
    let 查询 = 0, 状态 = 0
    库.prepare = function (...args) { 查询++; return 原.apply(this, args) }
    const 图 = 树Of(根, () => { 状态++; return false })
    库.prepare = 原
    assert.equal(Object.keys(图.节点们).length, 数量)
    assert.equal(状态, 数量)
    assert.equal(图.节点们.N0.状态, '交了')
    样本.push(查询)
  }
  assert.equal(new Set(样本).size, 1)
  assert.ok(样本[0] < 25, '包含状态、关系、版本、设置和收件的全图应批量读取')
})

test('状态事件同时识别操作人与目标，切版本和重置各自保留原来的边界', async t => {
  const { 根, 库, 记录 } = await 临时图纸(t, 3)
  记录('暂停', 'N1', 'N0')
  const 最新 = () => 树Of(根, () => false, () => false).节点们
  assert.deepEqual(Object.values(最新()).map(n => n.状态), ['停了', '停了', '交了'])
  const 节 = 节点们(库)[0]
  assert.equal(状态表(库, () => false, () => false)(节, { 切版后: true }), '交了')
  记录('切版本', 'N0')
  assert.equal(最新().N0.状态, '交了')
  记录('重置', 'N0')
  assert.equal(最新().N0.状态, '没开始')
  assert.equal(最新().N0.已重置, true)
  记录('暂停', 'N0')
  assert.equal(最新().N0.状态, '停了')
  记录('开始', 'N0')
  assert.equal(最新().N0.状态, '交了')
})

test('大量队员也共用节点索引，只挂载对应父版本', async t => {
  const { 根, 库 } = await 临时图纸(t, 1)
  const 留员 = 库.prepare('INSERT INTO "队员" ("编号", "父", "会话", "由", "时间", "版") VALUES (?,?,?,?,?,?)')
  事务(库, () => {
    for (let i = 1; i <= 80; i++) 留员.run('N0.' + i, 'N0', '子会话' + i, 'dsh', new Date().toISOString(), i === 80 ? '旧版' : '会话N0')
  })
  const 原 = 库.prepare
  let 查询 = 0
  库.prepare = function (...args) { 查询++; return 原.apply(this, args) }
  const 图 = 树Of(根, 节 => 节.由 === 'dsh' && 节.会话 === '子会话1')
  库.prepare = 原
  assert.equal(Object.keys(图.节点们).length, 80)
  assert.equal(图.节点们['N0.1'].状态, '在做')
  assert.equal(图.节点们['N0.80'], undefined)
  assert.ok(查询 < 25)
})

test('旧图共享子树、直连排序及外部会话缺失的版本与单节点读取一致', async t => {
  const { 根, 库 } = await 临时图纸(t, 17)
  库.exec(`UPDATE "节点" SET "上一层" = NULL, "序" = -1 WHERE "编号" = 'N4';
    UPDATE "节点" SET "类型" = 'codex', "会话" = NULL, "外部" = '{"线程":"旧版会话"}' WHERE "编号" = 'N3';
    INSERT INTO "连线" ("从", "到") VALUES ('N4', 'N2'), ('N4', 'N3');`)
  记项目信息(库, '并行母组:N0', '共享')
  记项目信息(库, '并行母组:N4', '共享')
  for (const 直连 of ['0', '1']) {
    记项目信息(库, '图纸直连', 直连)
    const 图 = 树Of(根)
    assert.equal(图.总管.编号, 总管Of(库).编号)
    assert.deepEqual(Object.keys(图.节点们), 节点们(库).map(节 => 节.编号))
    for (const 节 of Object.values(图.节点们)) {
      assert.deepEqual(节.下一层们, 下一层们(库, 节.编号).map(子 => 子.编号))
      const 版 = 版本们(库, 节.编号)
      assert.equal(节.版本数, 版.length)
      assert.equal(节.当前版, 版.find(n => n.当前)?.第几版 || 版.length + 1)
    }
    assert.equal(图.节点们.N3.版本数, 1)
  }
})
