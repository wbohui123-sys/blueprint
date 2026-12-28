import test from 'node:test';
import assert from 'node:assert/strict';
import { 台树规格 } from './台树.js';
import { 局部排图, 同层预排, 微调卡位 } from './局部排版.js';
import { 命中接入, 虚座位 } from './拖节点.js';
import { 计算图纸拖放, 读取拖放关系 } from '../defaults/src/内核/图纸拖放.js';

const 尺 = { 宽: () => 200, 高: () => 88 };
// 截图中 N47 与 N60 来自 N45，前方的 N62 和 N70 各有两条入线。
const 截图 = [
  ['N1', null, -272, 300], ['N48', 'N1', 0, 0], ['N40', 'N1', 0, 116], ['N45', 'N1', 0, 471],
  ['N62', 'N48', 290, 0], ['N70', 'N40', 290, 116], ['N60', 'N45', 290, 340],
  ['N47', 'N45', 290, 456], ['N71', 'N45', 290, 658], ['N65', 'N60', 562, 280],
  ['N64', 'N60', 562, 396], ['N61', 'N60', 562, 540], ['N63', 'N71', 562, 658],
];
const nodes = 截图.map(([node_id, 上一层], 序) => ({ node_id, 上一层, 序 }));
const 线们 = nodes.filter(n => n.上一层).map(n => ({ 从: n.上一层, 到: n.node_id }))
  .concat([{ 从: 'N48', 到: 'N70' }, { 从: 'N40', 到: 'N62' }]);
const 全图 = { nodes, 直连编辑: true, 连线们: 线们 };
const 拖的 = 'N47', 目标 = 'N60';
const 分支 = new Set([拖的]);

for (const 方向 of ['横', '竖']) {
  const 横 = 方向 === '横', 轴 = 横 ? 'y' : 'x', 格 = 横 ? 116 : 228;
  const 规格 = { ...台树规格, 方向 };
  const 盒 = (深, 交) => ({ x: 横 ? 深 : 交, y: 横 ? 交 : 深, w: 200, h: 88 });
  const 卡们 = Object.fromEntries(截图.map(([id, , x, y]) => [id, 盒(x, id === 目标 ? 3 * 格 - 8 : y * 格 / 116)]));
  const 果 = 局部排图(nodes, 尺, 规格, 线们, { 卡们, 线路组: [] });
  const 场 = { 果, vis: nodes, 全图, 尺, 规格, 拖的 };

  for (const 前 of [true, false]) test(方向 + '排逐单位扫描同层' + (前 ? '前插' : '后插') + '，只借用腾出的空位', () => {
    const 号 = 前 ? 1 : -1;
    const 意图 = { 编号: 拖的, 目标, 方向: 前 ? '并排前' : '并排后', 分支 };
    for (let 缺 = 0; 缺 <= 格; 缺++) {
      const 旧 = { N62: 盒(0, 0), N70: 盒(0, 格 * 号), N60: 盒(0, (格 * 3 - 缺) * 号),
        N47: 盒(0, (格 * 4 - 缺) * 号), N71: 盒(0, 格 * 5 * 号) };
      const pos = 同层预排(旧, 规格, 意图, [], () => true);
      assert.deepEqual(['N62', 'N70', 'N47', 'N60', 'N71'].map(k => pos[k][轴]),
        [0, 号 * 格, 号 * 格 * 2, 号 * 格 * 3, 号 * 格 * 5], '缺口 ' + 缺);
    }
  });

  test(方向 + '排 N47 拖到 N60 前，悬停、松手、重开一致，14 条边不变', () => {
    const 原 = structuredClone(果.记录);
    const 指针 = { x: 果.pos.N60.x + (横 ? 100 : 3), y: 果.pos.N60.y + (横 ? 3 : 44) };
    const 落 = 命中接入(指针, 场), 位 = 虚座位(落, 场);
    assert.deepEqual(位.让, [{ id: 目标, dx: 横 ? 0 : 8, dy: 横 ? 8 : 0 }]);
    assert.equal(位[轴], 格 * 2);
    assert.deepEqual(命中接入(指针, 场), 落);
    assert.deepEqual(果.记录, 原);
    assert.deepEqual(位.关系落点, { 直连: true, 方向: '并排前', 目标 });
    const 计划 = 计算图纸拖放(读取拖放关系(nodes, 线们), 拖的, 位.关系落点);
    assert.deepEqual([...计划.加线, ...计划.删线], []);
    const 排 = (记录, 落位) => 局部排图(计划.节点们, 尺, 规格, 计划.连线们, 记录, { 落位 });
    const 后 = 排(原, 位.意图);
    assert.deepEqual(后.pos, 位.意图.同层插入.pos);
    assert.deepEqual(排(JSON.parse(JSON.stringify(后.记录))).pos, 后.pos);
    assert.equal(后.pos.N60[轴], 格 * 3);
    for (const n of nodes) if (![拖的, 目标].includes(n.node_id)) assert.deepEqual(后.pos[n.node_id], 果.pos[n.node_id]);
    const 新几何 = structuredClone(原);
    新几何.卡们.N70[轴] += 1;
    assert.equal(排(新几何, 位.意图).pos.N47[轴], 格 * 2 + 1);
  });

  test(方向 + '排微调复用同层让位，接线和跨层并排仍用原关系计划', () => {
    const 偏 = 果.pos.N60[轴] - 果.pos.N47[轴];
    const 调 = 微调卡位(果, 规格, 拖的, 横 ? 0 : 偏, 横 ? 偏 : 0);
    assert.equal(调.卡们.N47[轴], 2 * 格);
    assert.equal(调.卡们.N60[轴], 3 * 格);
    assert.deepEqual(调.卡们.N47.手调, 果.pos.N47);
    for (const [命中卡, 边] of [['N60', 横 ? 'right' : 'bottom'], ['N65', 横 ? 'top' : 'left']]) {
      const 位 = 虚座位({ 命中卡, 边 }, 场);
      assert.equal(位.意图.同层插入, undefined);
      assert.deepEqual(位.图线.filter(l => l.到 === 拖的).map(l => l.从), ['N60']);
    }
  });
}

test('拥挤列只推动挡路的卡，不能挤动另一张图或让独占后续撞卡', () => {
  const 规格 = { ...台树规格, 方向: '横' };
  const 盒 = (y, x = 0) => ({ x, y, w: 200, h: 88 });
  const 旧 = { N70: 盒(0), N60: 盒(116), N71: 盒(232), N47: 盒(348), N72: 盒(464) };
  const 意图 = { 编号: 拖的, 目标, 方向: '并排前', 分支 };
  const pos = 同层预排(旧, 规格, 意图, [], id => id === 'N71');
  assert.deepEqual(['N70', 'N47', 'N60', 'N71', 'N72'].map(id => pos[id].y), [0, 116, 232, 348, 464]);
  assert.equal(同层预排(旧, 规格, 意图, [], () => false), null);
  const 跨列 = { ...旧, N63: 盒(348, 272), N65: 盒(116, 272) };
  const 整支 = { ...意图, 分支: new Set([拖的, 'N63']) };
  assert.equal(同层预排(跨列, 规格, 整支, [], id => id === 'N71'), null);
  const 可放 = 同层预排({ ...跨列, N65: 盒(0, 272) }, 规格, 整支, [], () => true);
  assert.deepEqual(可放.N63, { x: 272, y: 116 });
  assert.equal(旧.N60.y, 116);
});
