import { test } from 'node:test';
import assert from 'node:assert/strict';
import { 台树规格 } from './台树.js';
import { 局部排图, 微调卡位 } from './局部排版.js';

const 尺 = { 宽: () => 200, 高: () => 88 };
const 节点 = (node_id, 上一层 = null, 序 = 0) => ({ node_id, 上一层, 序 });
const 直连 = nodes => nodes.filter(n => n.上一层).map(n => ({ 从: n.上一层, 到: n.node_id }));
const 边键 = ({ 从, 到 }) => 从 + '→' + 到;

function 核对(果, 线们) {
  const 盒们 = Object.entries(果.记录.卡们).map(([id, b]) => ({ ...b, id }));
  const 交叠 = (a, b, c, d) => Math.min(b, d) - Math.max(a, c) > .01;
  const 内 = (x, a, b) => a + .01 < x && x < b - .01;
  assert.deepEqual([...new Set(果.路径们.flatMap(l => l.真实边.map(边键)))].sort(), 线们.map(边键).sort());
  for (const { 从, 到 } of 线们) {
    const a = 果.pos[从], b = 果.pos[到];
    assert.ok(果.方向 === '横' ? a.x + 200 < b.x : a.y + 88 < b.y, 从 + '→' + 到 + ' 逆向');
  }
  for (const [i, a] of 盒们.entries()) {
    assert.ok(Number.isFinite(a.x) && Number.isFinite(a.y));
    for (const b of 盒们.slice(i + 1)) assert.ok(!(交叠(a.x, a.x + a.w, b.x, b.x + b.w)
      && 交叠(a.y, a.y + a.h, b.y, b.y + b.h)), a.id + ' 与 ' + b.id + ' 重叠');
    for (const { 点们: [b, c], d } of 果.路径们) {
      const 穿 = b.y === c.y ? 内(b.y, a.y, a.y + a.h) && 交叠(b.x, c.x, a.x, a.x + a.w)
        : 内(b.x, a.x, a.x + a.w) && 交叠(b.y, c.y, a.y, a.y + a.h);
      assert.ok(!穿, d + ' 穿过 ' + a.id);
    }
  }
}

for (const 方向 of ['横', '竖']) {
  const 规格 = { ...台树规格, 方向 };
  const 排 = (nodes, 旧, 线们 = 直连(nodes), 参数) => 局部排图(nodes, 尺, 规格, 线们, 旧?.记录, 参数);
  const 初始 = [节点('N41'), 节点('N48', 'N41'), 节点('N40', 'N41', 1), 节点('N62', 'N40')];
  const 交 = 方向 === '横' ? 'y' : 'x', 半格 = 方向 === '横' ? 58 : 114;

  const 沿轴调 = (果, id, 深, 并, 恢复 = false) => 微调卡位(果, 规格, id,
    方向 === '横' ? 深 : 并, 方向 === '横' ? 并 : 深, 恢复);

  test(方向 + '排手调保留单一末端的位置，重新打开和新增节点不会抢占手调位置', () => {
    const 原 = 排(初始);
    const 记录 = 沿轴调(原, 'N62', 20, -2 * 半格);
    assert.equal(原.记录.卡们.N62.手调, undefined);
    assert.deepEqual(记录.卡们.N62.手调, 原.pos.N62);
    const 后 = 排(初始, { 记录: JSON.parse(JSON.stringify(记录)) });
    assert.equal(后.pos.N62[交], 原.pos.N48[交]);
    assert.deepEqual(后.连线们, 原.连线们);
    const nodes = [...初始, 节点('N70', 'N48')];
    const 新 = 排(nodes, 后);
    核对(新, 直连(nodes));
    assert.deepEqual(新.pos.N62, 后.pos.N62);
    const 恢复 = 排(初始, { 记录: 沿轴调(后, 'N62', 0, 0, true) });
    assert.deepEqual(恢复.pos, 原.pos);
    assert.equal(恢复.记录.卡们.N62.手调, undefined);
  });

  test(方向 + '排同层交换仅改变显示位置，后续接线拖放按新的上游落位', () => {
    const 原 = 排(初始);
    const 换 = 排(初始, { 记录: 沿轴调(原, 'N40', 0, -半格 * 2) });
    assert.deepEqual(换.pos.N40, 原.pos.N48);
    assert.deepEqual(换.pos.N48, 原.pos.N40);
    assert.deepEqual(换.连线们, 原.连线们);
    assert.deepEqual(排(初始, { 记录: 沿轴调(换, 'N40', 0, 0, true) }).pos, 原.pos);
    const 已调 = 排(初始, { 记录: 沿轴调(原, 'N62', 20, 32) });
    const nodes = 初始.map(n => n.node_id === 'N62' ? { ...n, 上一层: 'N48' } : n);
    const 落位 = { 编号: 'N62', 分支: new Set(['N62']), 目标: 'N48', 方向: '下游' };
    const 接 = 排(nodes, 已调, 直连(nodes), { 落位 });
    assert.equal(接.pos.N62[交], 接.pos.N48[交]);
    assert.equal(接.记录.卡们.N62.手调, undefined);
    核对(接, 直连(nodes));
  });

  test(方向 + '排调间距不能越过上下游，折叠也保留此约束，整理清除所有手调', () => {
    const 原 = 排(初始);
    const vis = 初始.slice(0, 3);
    const 全图 = { nodes: 初始, 连线们: 直连(初始) };
    const 折 = 排(vis, 原, 直连(vis), { 全图 });
    const 到底 = 排(初始, { 记录: 沿轴调(折, 'N40', 500, 0) });
    const 深 = 交 === 'y' ? 'x' : 'y', 长 = 方向 === '横' ? 200 : 88;
    assert.equal(到底.pos.N62[深] - 到底.pos.N40[深] - 长, 44);
    const 到顶 = 排(初始, { 记录: 沿轴调(到底, 'N40', -500, 0) });
    assert.equal(到顶.pos.N40[深] - 到顶.pos.N41[深] - 长, 44);
    const 双调 = 排(初始, { 记录: 沿轴调(到顶, 'N62', 6, 18) });
    const 单恢 = 排(初始, { 记录: 沿轴调(双调, 'N40', 0, 0, true) });
    assert.deepEqual(单恢.pos.N62, 双调.pos.N62);
    assert.ok(单恢.记录.卡们.N62.手调);
    const 整 = 排(初始, 双调, 全图.连线们, { 整理: { pos: 原.pos, 线路组: [] } });
    assert.deepEqual(整.pos, 原.pos);
    assert.ok(Object.values(整.记录.卡们).every(p => !p.手调));
    核对(到底, 全图.连线们);
    核对(到顶, 全图.连线们);
  });

  test(方向 + '排新增同级时只让半格，预览、保存、重开一致，删除后就近回拢', () => {
    const 原 = 排(初始);
    const nodes = [...初始, 节点('N70', 'N40', 1)];
    const 试排 = { 目标: 'N40', 方向: '下游', 编号: 'N70', 分支: new Set(['N70']) };
    const 预 = 排(nodes, 原, 直连(nodes), { 试排 });
    const 果 = 排(nodes, 原, 直连(nodes), { 落位: 试排 });
    核对(果, 直连(nodes));
    assert.deepEqual(预.pos, 果.pos);
    assert.deepEqual(排(nodes, JSON.parse(JSON.stringify(果))).pos, 果.pos);
    assert.equal(果.pos.N62[交], 原.pos.N62[交] - 半格);
    for (const id of ['N41', 'N48', 'N40']) assert.deepEqual(果.pos[id], 原.pos[id]);
    assert.deepEqual(排(初始, 果).pos, 原.pos);
  });

  test(方向 + '排 N66 唯一上游是 N64 时自动回到空位，手动整理也不留旧折线', () => {
    const nodes = [节点('N60'), 节点('N65', 'N60'), 节点('N64', 'N60', 1), 节点('N66', 'N64')];
    const 线 = 直连(nodes);
    const 原 = 排(nodes);
    const 错位 = structuredClone(原.记录);
    错位.卡们.N66[交] = 原.pos.N65[交];
    const 旧位 = { ...原.pos, N66: { ...原.pos.N66, [交]: 原.pos.N65[交] } };
    const 整理 = { pos: 旧位, 线路组: [{ 源们: ['N64'], 目标们: ['N66'], 接点们: [],
      线们: [{ 真实边: [线.at(-1)], 点们: 方向 === '横'
        ? [{ x: 512, y: 240 }, { x: 548, y: 240 }, { x: 548, y: 124 }, { x: 584, y: 124 }]
        : [{ x: 368, y: 312 }, { x: 368, y: 340 }, { x: 140, y: 340 }, { x: 140, y: 368 }] }] }] };
    for (const 果 of [排(nodes, { 记录: 错位 }), 排(nodes, null, 线, { 整理 })]) {
      assert.equal(果.pos.N66[交], 果.pos.N64[交]);
      for (const id of ['N60', 'N64', 'N65']) assert.deepEqual(果.pos[id], 旧位[id]);
      const 入线 = 果.路径们.filter(l => l.真实边.some(e => e.到 === 'N66'));
      assert.ok(入线.length && 入线.every(l => l.点们.every(p => p[交] === 果.pos.N64[交] + (交 === 'y' ? 44 : 100))));
      assert.deepEqual(排(nodes, 果).pos, 果.pos);
      核对(果, 线);
    }
  });

  test(方向 + '排 N64 正后方被占用时不挤走其他卡，空位释放后再对齐', () => {
    const nodes = [节点('N60'), 节点('N65', 'N60'), 节点('N64', 'N60', 1), 节点('N66', 'N64')];
    const 原 = 排(nodes), 记录 = structuredClone(原.记录);
    记录.卡们.N71 = { ...记录.卡们.N66, 母键: '[]' };
    记录.卡们.N66[交] = 原.pos.N65[交];
    const 占用 = 排([...nodes, 节点('N71')], { 记录 });
    assert.deepEqual(占用.pos.N71, 原.pos.N66);
    assert.equal(占用.pos.N66[交], 原.pos.N65[交]);
    assert.deepEqual(排(nodes, 占用).pos, 原.pos);
  });

  test(方向 + '排跨层改线自动把 N53 放在 N61 后面，不扰动 N41 分支', () => {
    const nodes = [...初始, 节点('N70','N40'), 节点('N42'), 节点('N53','N42'),
      节点('N45','N42'), 节点('N46','N42'), 节点('N54','N42'), 节点('N60','N45'), 节点('N47','N45'),
      ...['N61','N63','N64','N65','N66'].map(id => 节点(id,'N60')), 节点('N69'), 节点('N80','N53')];
    const 线 = [...直连(nodes), { 从: 'N48', 到: 'N62' }, { 从: 'N48', 到: 'N70' }];
    const 原 = 排(nodes, null, 线);
    const 新线 = [...线, ...['N54','N61','N69'].map(从 => ({ 从, 到: 'N53' }))];
    const 果 = 排(nodes, 原, 新线);
    核对(果, 新线);
    for (const id of ['N41','N40','N48','N62','N70','N61','N60']) assert.deepEqual(果.pos[id], 原.pos[id]);
    assert.deepEqual(排(nodes, 果, 新线).pos, 果.pos);
    assert.ok(果.汇合落点们.some(g => g.目标们.includes('N53') && g.源们.length === 4));
    assert.deepEqual(果.路径们.filter(l => l.真实边.some(e => e.从 === 'N41')), 原.路径们.filter(l => l.真实边.some(e => e.从 === 'N41')));
  });

  test(方向 + '排折叠再展开保留位置，整树拖动也带着隐藏后续走', () => {
    const 原 = 排(初始);
    const vis = 初始.slice(0, 3);
    const 全图 = { nodes: 初始, 连线们: 直连(初始) };
    const 折 = 排(vis, 原, 直连(vis), { 全图 });
    assert.deepEqual(排(初始, 折).pos, 原.pos);
    const 新 = 初始.map(n => n.上一层 ? n : { ...n, 独立摆放: { x: 原.pos.N41.x + 77, y: 原.pos.N41.y - 31 } });
    const 移 = 排(新.slice(0, 3), 折, 直连(vis), { 全图: { ...全图, nodes: 新 } });
    const 展 = 排(新, 移);
    for (const [id, p] of Object.entries(原.pos)) assert.deepEqual(展.pos[id], { x: p.x + 77, y: p.y - 31 });
  });

  test(方向 + '排密集多上游分支的线路不穿卡，重复绘制稳定', () => {
    const 母 = Array.from({length: 7}, (_, i) => '母' + i);
    const 子 = Array.from({length: 12}, (_, i) => '子' + i);
    const nodes = [节点('起'), ...母.map(id => 节点(id, '起')), ...子.map((id, i) => 节点(id, 母[i % 母.length])), 节点('末', 子[0])];
    const 线 = [...直连(nodes), ...子.flatMap((到, i) => 母.filter((从, j) => j !== i % 母.length && (i + 3*j) % 5 < 2).map(从 => ({ 从, 到 }))),
      ...子.slice(1).map(从 => ({ 从, 到: '末' }))];
    const 果 = 排(nodes, null, 线);
    核对(果, 线);
    assert.deepEqual(排(nodes, 果, 线).路径们, 果.路径们);
  });
}
