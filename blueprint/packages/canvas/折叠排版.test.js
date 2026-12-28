import test from 'node:test';
import assert from 'node:assert/strict';
import { 虚座位 } from './拖节点.js';
import { 局部排图 } from './局部排版.js';
import { 收起树, 极简台树规格 } from './台树.js';

// 按极简画布截图重建。最后两列为深度和行位置。
const 支 = ['N8', 'N9', 'N11', 'N10'];
const 样本 = [
  ['N2', null, 0, 0], ['N7', 'N2', 1, 0], ['N1', 'N2', 1, 3.5], ['N3', 'N2', 1, 9],
  ['N8', 'N1', 2, 0], ['N9', 'N1', 2, 3], ['N11', 'N1', 2, 4.5], ['N10', 'N1', 2, 7],
  ['N5', 'N3', 2, 9], ['N16', 'N3', 2, 10.5], ['N14', 'N5', 3, 9],
  ['N20', 'N8', 3, -1], ['N21', 'N8', 3, 0], ['N22', 'N8', 3, 1],
  ['N23', 'N9', 3, 2], ['N24', 'N9', 3, 3], ['N25', 'N9', 3, 4],
  ['N26', 'N11', 3, 5], ['N27', 'N10', 3, 6], ['N28', 'N10', 3, 7], ['N29', 'N10', 3, 8],
];
const nodes = 样本.map(([node_id, 上一层], 序) => ({ node_id, 上一层, 序 }));
const 全图 = { nodes, 直连编辑: true, 连线们: nodes.filter(n => n.上一层).map(n => ({ 从: n.上一层, 到: n.node_id })) };
const 尺 = { 宽: () => 176, 高: () => 30 };

function 截图(方向) {
  const 规格 = { ...极简台树规格, 方向 }, 横 = 方向 === '横', 轴 = 横 ? 'y' : 'x', 格 = 横 ? 54 : 200;
  const 卡们 = Object.fromEntries(样本.map(([id, , 层, 行]) => [id, {
    x: 横 ? 层 * 230 : 行 * 格, y: 横 ? 行 * 格 : 层 * 80, w: 176, h: 30,
  }]));
  const 排 = (折, 记录, 收起锚, 整理) => {
    const 见 = 收起树(全图, new Set(折));
    return 局部排图(见.nodes, 尺, 规格, 见.连线们, 记录, { 全图, 收起锚, 整理 });
  };
  return { 排, 旧: { 卡们, 线路组: [] }, 轴, 格 };
}

function 不重叠(果) {
  const 卡 = Object.entries(果.记录.卡们);
  for (const [i, [id, a]] of 卡.entries()) for (const [k, b] of 卡.slice(i + 1)) {
    assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, id + ' 与 ' + k);
  }
  for (const l of 果.路径们) for (const { 从, 到 } of l.真实边) assert.ok(果.pos[从] && 果.pos[到]);
}

for (const 方向 of ['横', '竖']) {
  const { 排, 旧, 轴, 格 } = 截图(方向);
  const 坐标 = 果 => 支.map(id => 果.pos[id][轴] / 格);

  test(方向 + '排 N1 效果图的四个分支收拢，点击位置和无关分支不动', () => {
    const 初 = 排([], 旧);
    let 果 = 初;
    for (const [i, id] of 支.entries()) {
      const 折 = 排(支.slice(0, i + 1), 果.记录, id);
      assert.deepEqual(折.pos[id], 果.pos[id]);
      for (const k of ['N2', 'N7', 'N1', 'N3', 'N5', 'N14', 'N16']) assert.deepEqual(折.pos[k], 初.pos[k]);
      不重叠(折);
      果 = 折;
    }
    assert.deepEqual(坐标(果), [2, 3, 4, 5]);
    assert.equal(Object.keys(果.记录.收纳).length, 10);
    assert.deepEqual(排(支, JSON.parse(JSON.stringify(果.记录))).pos, 果.pos);
    assert.deepEqual(坐标(排(支, 旧)), [2, 3, 4, 5], '已有全图位置的旧项目首次打开也收拢');
    const 展 = 排(['N8', 'N11', 'N10'], 果.记录, 'N9');
    assert.deepEqual(坐标(展), [1, 3, 5, 6]);
    for (const k of ['N23', 'N24', 'N25']) assert.deepEqual(展.pos[k], 初.pos[k]);
    assert.deepEqual(排(支, 展.记录, 'N9').pos, 果.pos);
  });

  test(方向 + '排反复开合、重新绘制，无漂移或重叠', () => {
    let 果 = 排([], 旧);
    const 折 = new Set();
    for (const id of [...支, 'N9', 'N8', 'N10', 'N9', 'N11', 'N8', 'N9', 'N10', 'N8', 'N9']) {
      if (!折.delete(id)) 折.add(id);
      const 后 = 排(折, 果.记录, id);
      assert.deepEqual(后.pos[id], 果.pos[id]);
      assert.deepEqual(排(折, 后.记录).pos, 后.pos);
      不重叠(后);
      果 = 后;
    }
  });

  test(方向 + '排整理只接收可见位置，重现的三张卡跟随新的 N9 位置', () => {
    const 折 = 排(支, 旧);
    const pos = Object.fromEntries(Object.entries(折.pos).map(([id, p]) => [id, { x: p.x + 100, y: p.y + 180 }]));
    const 整 = 排(支, 折.记录, null, { pos, 线路组: [] });
    assert.deepEqual(整.pos, pos);
    assert.equal(整.记录.卡们.N23, undefined);
    const 展 = 排(['N8', 'N11', 'N10'], 整.记录, 'N9');
    assert.deepEqual(展.pos.N9, 整.pos.N9);
    for (const [i, k] of ['N23', 'N24', 'N25'].entries()) assert.equal(展.pos[k][轴] - 展.pos.N9[轴], (i - 1) * 格);
    不重叠(展);
  });

  test(方向 + '排没有旧坐标的隐藏节点首次展开，已手调卡保持固定', () => {
    const 折 = 排(支, null);
    const 记录 = structuredClone(折.记录);
    记录.卡们.N8.手调 = 折.pos.N8;
    const 展 = 排(['N8', 'N11', 'N10'], 记录, 'N9');
    assert.deepEqual(展.pos.N8, 折.pos.N8);
    assert.deepEqual(展.pos.N9, 折.pos.N9);
    assert.equal(展.pos.N25[轴] - 展.pos.N23[轴], 格 * 2);
    不重叠(展);
  });

  test(方向 + '排拖动收起的同层分支不会展开目标，也不会把隐藏卡当作障碍', () => {
    const 果 = 排(支, 旧), 收起们 = new Set(支), vis = 收起树(全图, 收起们).nodes;
    const 位 = 虚座位({ 命中卡: 'N9', 边: 方向 === '横' ? 'top' : 'left' },
      { 果, 全图, 收起们, vis, 拖的: 'N10', 尺, 规格: { ...极简台树规格, 方向 } });
    assert.deepEqual(位.展开, []);
    assert.ok(位.意图.同层插入);
    assert.ok(位.图线.every(l => 果.pos[l.从] && 果.pos[l.到]));
  });
}

test('收起一侧上游后，另一侧仍可到达的共享卡留在原位', () => {
  const 规格 = { ...极简台树规格, 方向: '横' };
  const 图 = { ...全图, 连线们: [...全图.连线们, { 从: 'N9', 到: 'N22' }] };
  const 初 = 局部排图(nodes, 尺, 规格, 图.连线们, 截图('横').旧, { 全图: 图 });
  const 见 = 收起树(图, new Set(['N8']));
  const 折 = 局部排图(见.nodes, 尺, 规格, 见.连线们, 初.记录, { 全图: 图, 收起锚: 'N8' });
  assert.deepEqual(折.pos.N22, 初.pos.N22);
  assert.equal(折.pos.N20, undefined);
  assert.deepEqual(折.连线们.filter(l => l.到 === 'N22'), [{ 从: 'N9', 到: 'N22' }]);
  assert.equal(折.全线.filter(l => l.到 === 'N22').length, 2);
  不重叠(折);
});

test('具有相同双上游的四个分支可以一起收拢', () => {
  const 规格 = { ...极简台树规格, 方向: '横' };
  const 图 = { ...全图, 连线们: [...全图.连线们, ...支.map(到 => ({ 从: 'N7', 到 }))] };
  const 见 = 收起树(图, new Set(支));
  const 折 = 局部排图(见.nodes, 尺, 规格, 见.连线们, 截图('横').旧, { 全图: 图 });
  assert.equal(折.pos.N10.y - 折.pos.N8.y, 3 * 54);
  assert.equal(折.连线们.filter(l => 支.includes(l.到)).length, 8);
  不重叠(折);
});
