import test from 'node:test';
import assert from 'node:assert/strict';
import { 台树, 排台树, 台树规格 } from './台树.js';
import { 落点, 竖条位, 虚座位 } from './拖节点.js';

const 尺 = { 宽: () => 200, 高: () => 86 };
const 节 = (编号, 上一层 = null, 序 = 0) => ({ 编号, 类型: '普通', 名字: 编号, 描述: '', 上一层, 序, 下一层们: [], 状态: '没开始', 会话: null });
// N1 后面 N2、N3；N2 后面 N4；另一个根 N5。
const vis = 台树({ 根们: ['N1', 'N5'], 节点们: Object.fromEntries([节('N1'), 节('N2', 'N1', 0), 节('N3', 'N1', 1), 节('N4', 'N2'), 节('N5', null, 1)].map(n => [n.编号, n])) }).nodes;
const 果 = 排台树(vis, 尺);
const 场 = 拖的 => ({ 果, 尺, 拖的, vis, 规格: 台树规格 });
const 中 = id => ({ x: 果.pos[id].x + 100, y: 果.pos[id].y + 43 });

test('手在另一张卡上＝排进那张卡的那一排（过了中线排它后面），不是接到它后面', () => {
  assert.deepEqual(落点(中('N5'), 场('N3')), { 上一层: null, 序: 1 }, '在 N5 中线上：排在 N5 前面');
  assert.deepEqual(落点({ ...中('N5'), x: 中('N5').x + 20 }, 场('N3')), { 上一层: null, 序: 2 }, '过了中线：排在 N5 后面');
  assert.deepEqual(落点(中('N4'), 场('N5')), { 上一层: 'N2', 序: 0 }, '根也能拖进别人那一排，带着它后面的');
  assert.deepEqual(落点({ ...中('N2'), x: 中('N2').x - 30 }, 场('N3')), { 上一层: 'N1', 序: 0 }, '同一排里压在别的卡上＝调顺序');
});

test('放到一张还没有后面节点的卡后面那块空地上＝接到它后面', () => {
  const { 层距 } = 台树规格;
  assert.deepEqual(落点({ x: 中('N5').x, y: 果.pos.N5.y + 86 + 层距 / 2 }, 场('N3')), { 上一层: 'N5' });
  assert.deepEqual(落点({ x: 中('N3').x, y: 果.pos.N3.y + 86 + 30 }, 场('N4')), { 上一层: 'N3' });
});

test('不能落到自己和自己后面的卡上；落回原位不算挪', () => {
  assert.equal(落点(中('N4'), 场('N2')), null);
  assert.equal(落点(中('N2'), 场('N2')), null);
  assert.equal(落点({ x: 中('N4').x, y: 果.pos.N4.y + 86 + 30 }, 场('N2')), null, '自己后面的卡后面也不行');
});

test('拖到最上面一排＝成根，序照手左边有几个根；比最上面一排还高也算', () => {
  const 两根之间 = { x: (果.pos.N1.x + 200 + 果.pos.N5.x) / 2, y: 果.pos.N1.y + 10 };
  assert.deepEqual(落点(两根之间, 场('N4')), { 上一层: null, 序: 1 });
  assert.deepEqual(落点({ x: 0, y: 5 }, 场('N4')), { 上一层: null, 序: 0 });
});

test('同一排两张卡之间＝排先后；放回原位不算', () => {
  const 左边 = { x: 果.pos.N2.x - 6, y: 果.pos.N2.y + 40 };
  assert.deepEqual(落点(左边, 场('N3')), { 上一层: 'N1', 序: 0 });
  const 右边 = { x: 果.pos.N3.x + 200 + 6, y: 果.pos.N3.y + 40 };
  assert.equal(落点(右边, 场('N3')), null, 'N3 本来就在最后');
  assert.deepEqual(落点(右边, 场('N2')), { 上一层: 'N1', 序: 1 });
});

test('空白处落不了', () => {
  assert.equal(落点({ x: 果.pos.N5.x + 100, y: 果.pos.N4.y + 300 }, 场('N3')), null);
});

test('竖条画在那一排第序张卡左边的缝里，序在最后就在最后一张右边', () => {
  const { 列缝 } = 台树规格;
  assert.deepEqual(竖条位({ 上一层: 'N1', 序: 0 }, 场('N3')), { x: 果.pos.N2.x - 列缝 / 2, y: 果.pos.N2.y, h: 86 });
  assert.deepEqual(竖条位({ 上一层: 'N1', 序: 1 }, 场('N2')), { x: 果.pos.N3.x + 200 + 列缝 / 2, y: 果.pos.N3.y, h: 86 });
  assert.equal(竖条位({ 上一层: 'N5' }, 场('N3')), null, '落在卡上不画竖条');
});

test('方案里的灰节点拖不动，也不能落到它上面、不算进排位', () => {
  const 有方案 = 台树({ 根们: ['N1', 'N5'], 方案们: [{ 号: 'F1', 提的: 'N1', 节点们: [{ 键: 'a', 名字: '灰', 类型: '普通' }] }],
    节点们: Object.fromEntries([节('N1'), 节('N2', 'N1', 0), 节('N3', 'N1', 1), 节('N4', 'N2'), 节('N5', null, 1)].map(n => [n.编号, n])) }).nodes;
  const 果2 = 排台树(有方案, 尺), 场2 = 拖的 => ({ 果: 果2, 尺, 拖的, vis: 有方案, 规格: 台树规格 });
  const 灰id = '方案:F1:a', 灰中 = { x: 果2.pos[灰id].x + 100, y: 果2.pos[灰id].y + 43 };
  assert.equal(落点(灰中, 场2(灰id)), null);
  assert.notDeepEqual(落点(灰中, 场2('N5')), { 上一层: 灰id });
  const 右边 = { x: 果2.pos.N3.x + 200 + 6, y: 果2.pos.N3.y + 40 };
  assert.deepEqual(落点(右边, 场2('N2')), { 上一层: 'N1', 序: 1 }, '灰的不算进序');
});

test('横排时同一层是一列：拖到两张卡之间按上下排先后，条是横的', () => {
  const 规格 = { ...台树规格, 方向: '横' };
  const 果3 = 排台树(vis, 尺, 规格), 场3 = 拖的 => ({ 果: 果3, 尺, 拖的, vis, 规格 });
  const 上面 = { x: 果3.pos.N2.x + 100, y: 果3.pos.N2.y - 6 };
  assert.deepEqual(落点(上面, 场3('N3')), { 上一层: 'N1', 序: 0 });
  const 条 = 竖条位({ 上一层: 'N1', 序: 0 }, 场3('N3'));
  assert.equal(条.h, undefined); assert.equal(条.w, 200); assert.equal(条.x, 果3.pos.N2.x);
});

test('点是拖着那张卡的中心（11-26）：卡整张挪到一排第一张的上面、挨着放，中心已经出了那一列，也算排到最前面', () => {
  const 规格 = { ...台树规格, 方向: '横' };
  const 果3 = 排台树(vis, 尺, 规格), 场3 = 拖的 => ({ 果: 果3, 尺, 拖的, vis, 规格 });
  const 挨着上面 = { x: 果3.pos.N2.x + 100, y: 果3.pos.N2.y - 16 - 43 };
  assert.deepEqual(落点(挨着上面, 场3('N3')), { 上一层: 'N1', 序: 0 });
  assert.equal(落点({ x: 果3.pos.N2.x + 100, y: 果3.pos.N2.y - 300 }, 场3('N3')), null, '离得远了还是落不了');
});

test('虚座位：插进一排就坐在原来第序张的位置，那张和后面的（连同它们后面的节点）让开一个位子', () => {
  const { 列缝 } = 台树规格;
  const 座 = 虚座位({ 上一层: 'N1', 序: 0 }, 场('N3'));
  assert.deepEqual({ x: 座.x, y: 座.y, w: 座.w, h: 座.h }, { x: 果.pos.N2.x, y: 果.pos.N2.y, w: 200, h: 86 });
  assert.deepEqual(座.让.map(r => r.id).sort(), ['N2', 'N4'], 'N2 和它后面的 N4 一起让');
  assert.ok(座.让.every(r => r.dx === 200 + 列缝 && r.dy === 0));
});

test('虚座位：接到卡后面，它后面有节点就坐在那一排最后，没有就坐在它正后面一层', () => {
  const { 列缝, 层距 } = 台树规格;
  const 有 = 虚座位({ 上一层: 'N1' }, 场('N5'));
  assert.equal(有.x, 果.pos.N3.x + 200 + 列缝); assert.equal(有.y, 果.pos.N2.y);
  const 没 = 虚座位({ 上一层: 'N5' }, 场('N3'));
  assert.deepEqual({ x: 没.x, y: 没.y }, { x: 果.pos.N5.x, y: 果.pos.N5.y + 86 + 层距 });
  assert.equal(虚座位(null, 场('N3')), null);
});

test('虚座位：同一排里换位置，原来的位子合上，虚座位坐在换过去的地方', () => {
  const 座 = 虚座位({ 上一层: 'N1', 序: 1 }, 场('N2'));
  const 步 = 200 + 台树规格.列缝;
  assert.equal(座.x, 果.pos.N3.x + 200 + 台树规格.列缝 - 步, 'N2 挪到最后：坐在 N3 合上以后的后面');
  assert.ok(座.让.some(r => r.id === 'N3' && r.dx === -步), 'N3 往前补一个位子');
});
