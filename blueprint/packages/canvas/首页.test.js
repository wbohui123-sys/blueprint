// 主页（11-23）：左边一列按高度自动算每组摆几张；三组怎么分；灰树从卡的右边横着长。
import test from 'node:test';
import assert from 'node:assert/strict';
import { 首页分配, 首页分组, 灰树排, 首页尺寸, 节点小字, 首个名字, 模型单Of, 首页模式们, 模式的节点 } from './首页.js';

test('每组摆几张按高度算：放得下就全摆，放不下轮着分、留出「还有 N 个」那一行；空组不占地方', () => {
  assert.deepEqual(首页分配([2, 3, 2], 2000), [2, 3, 2], '高够就全摆');
  assert.deepEqual(首页分配([20, 20, 10], 3000), [20, 4, 4], '星标全摆，最近、模板最多 4 张');
  assert.deepEqual(首页分配([0, 20, 10], 3000), [0, 4, 4], '星标空了，最近还是最多 4 张（上限照组的位置认，空组也要传进来）');
  assert.deepEqual(首页分配([20, 20, 10], 600), [20, 1, 1], '星标多到放不下也全摆（这一列自己滚），别的组至少一张');
  const 摆 = 首页分配([2, 20, 10], 700);
  const 量 = 摆.reduce((h, n, i) => h + 首页尺寸.头 + n * 首页尺寸.行 - 8 + (n < [2, 20, 10][i] ? 首页尺寸.更多 : 0), 0) + 2 * 首页尺寸.组间;
  assert.ok(量 <= 700 - 2 * 首页尺寸.留, `摆 ${摆} 量 ${量}`);
  assert.equal(摆[0], 2, '星标两张轮得到');
  assert.ok(摆[1] >= 2 && 摆[2] >= 2, '最近、模板都分到几张');
  assert.ok(首页分配([2, 20, 10], 2000)[1] >= 摆[1], '窗口高了不会少摆');
  assert.deepEqual(首页分配([0, 6, 0], 2000), [0, 4, 0], '最近有 6 张也只摆 4 张');
  assert.deepEqual(首页分配([3, 3, 3], 100), [3, 1, 1], '再矮也每组一张，星标照样全摆');
  assert.deepEqual(首页分配([0, 0, 0], 600), [0, 0, 0]);
});

test('三组：星标、最近（没加星的）、模板；正在看的这张空白蓝图不列', () => {
  const 组 = 首页分组([{ key: '/a', name: 'A', starred: true }, { key: '/b', name: 'B' }, { key: '/c', name: 'C' }],
    [{ 名: '游戏开发', 一句: '做游戏', 节点们: [] }], '/c/');
  assert.deepEqual(组.map(g => [g.键, g.卡们.map(x => x.name)]), [['星标', ['A']], ['最近', ['B']], ['模板', ['游戏开发']]]);
  assert.equal(组[2].卡们[0].种, '模板');
});

test('灰树：卡是根不画，最上面一排是第一列，往右一层一列；父节点对着孩子的中间；挪进上下边以内', () => {
  const 卡 = { x: 48, y: 300, w: 216, h: 44 };
  const 节们 = [{ 键: 'p', 名字: 'plan', 类型: '专家', 大师: 'plan', 接在: null }, { 键: 'a', 名字: '策划', 类型: '专家', 大师: '游戏策划', 接在: 'p' },
    { 键: 'b', 名字: '程序', 类型: 'claude-code', 接在: 'p' }, { 键: 'c', 名字: '关卡', 类型: '普通', 接在: 'b' }];
  const 树 = 灰树排(节们, 卡, 700);
  const 位 = Object.fromEntries(树.节点们.map(n => [n.键, n]));
  assert.equal(位.p.x, 卡.x + 卡.w + 首页尺寸.离卡);
  assert.equal(位.a.x, 位.p.x + 首页尺寸.灰列);
  assert.equal(位.c.x, 位.b.x + 首页尺寸.灰列);
  assert.equal(位.p.y, (位.a.y + 位.b.y) / 2, '父对着孩子中间');
  assert.equal(树.线们.length, 4, '一个节点一条线（根那条从卡出来）');
  assert.ok(树.线们[0].d.startsWith(`M${卡.x + 卡.w} `), '第一条从卡的右边出来');
  assert.equal(位.a.小字, '游戏策划'); assert.equal(位.b.小字, 'Claude Code'); assert.equal(位.c.小字, '常规');
  const 低 = 灰树排(节们, { ...卡, y: 680 }, 700);
  assert.ok(Math.max(...低.节点们.map(n => n.y)) + 首页尺寸.灰高 <= 700 - 8, '卡在底下时树往上挪');
  assert.deepEqual(灰树排([], 卡, 700), { 节点们: [], 线们: [] });
  assert.equal(节点小字({ 类型: '专家' }), '自定义节点');
});

test('输入框开的第一个节点：名字取话的第一行，最多 20 个字', () => {
  assert.equal(首个名字('\n  做一个塔防游戏  \n要有昼夜'), '做一个塔防游戏');
  assert.equal(首个名字('一'.repeat(30)).length, 20);
  assert.equal(首个名字('  '), '');
});

test('输入框的模型单：dsh 目录摊成一列；先选上次挑的，再部署默认，再 Flash，再第一个', () => {
  const 目录 = { groups: [{ id: 'ds', name: 'DeepSeek', models: [{ id: 'chat' }, { id: 'v4-flash', name: 'Flash' }] }, { id: 'oa', models: [{ id: 'gpt', reasoning: { efforts: [{ id: 'high' }] } }] }], default: { provider: 'oa', model: 'gpt' } };
  assert.deepEqual(模型单Of(目录).单.map(x => [x.provider, x.model, x.名, x.组]), [['ds', 'chat', 'chat', 'DeepSeek'], ['ds', 'v4-flash', 'Flash', 'DeepSeek'], ['oa', 'gpt', 'gpt', 'oa']]);
  assert.equal(模型单Of(目录).选, 2, '部署默认');
  assert.equal(模型单Of(目录, 'ds/chat').选, 0, '上次挑的');
  assert.equal(模型单Of({ ...目录, default: null }).选, 1, 'Flash');
  assert.equal(模型单Of({ groups: [{ id: 'x', models: [{ id: 'a' }] }] }).选, 0);
  assert.equal(模型单Of(null).选, -1);
});

test('模板那一组（11-24）：能新建时第一行是「新建模板」；加了星的模板排前面，别的照原来的先后', () => {
  const 模们 = [{ 名: '甲', 节点们: [] }, { 名: '乙', 节点们: [] }, { 名: '丙', 节点们: [] }];
  assert.deepEqual(首页分组([], 模们, '', { 模板星们: new Set(['丙']), 有新建: true })[2].卡们.map(x => [x.种, x.name, !!x.starred]),
    [['新建', '新建模板', false], ['模板', '丙', true], ['模板', '甲', false], ['模板', '乙', false]]);
  assert.deepEqual(首页分组([], 模们)[2].卡们.map(x => x.name), ['甲', '乙', '丙'], '没给就照旧');
});

test('首页模式按 run、spark、plan 排列，并打开对应节点', () => {
  assert.deepEqual(首页模式们.map(x => [x.键, x.名, x.说]), [['标准', 'run', '直接做'], ['spark', 'spark', '想明白'], ['plan', 'plan', '帮我分工']]);
  assert.deepEqual(模式的节点('spark'), { 类型: '专家', 大师: 'spark' });
  assert.deepEqual(模式的节点('plan'), { 类型: '专家', 大师: 'plan' });
  assert.deepEqual(模式的节点('标准'), { 类型: '普通' });
});
