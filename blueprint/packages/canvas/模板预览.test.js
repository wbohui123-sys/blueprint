import test from 'node:test';
import assert from 'node:assert/strict';
import { 开预览, 预览树Of, 预览做, 预览交出 } from './模板预览.js';
import { 台树 } from './台树.js';

const 模 = { 名: '3D 游戏开发（示例）', 节点们: [
  { 键: 'N0', 名字: '总策划', 类型: '专家', 大师: 'plan', 接在: null, 描述: '定方向' },
  { 键: 'N1', 名字: '玩法设计', 类型: '普通', 大师: null, 接在: 'N0', 描述: '玩法' },
  { 键: 'N2', 名字: '美术', 类型: '普通', 大师: null, 接在: 'N0', 描述: '风格' },
  { 键: 'N3', 名字: '建模', 类型: '专家', 大师: 'Blender 建模（案例）', 接在: 'N2', 描述: '模型' },
] };

test('点模板：预览画成一棵没开始的树，号就是键', () => {
  const 树 = 台树(预览树Of(开预览(模)));
  assert.deepEqual(树.nodes.map(n => [n.号, n.名字, n.上一层, n.状态]), [
    ['N0', '总策划', null, '没开始'], ['N1', '玩法设计', 'N0', '没开始'], ['N2', '美术', 'N0', '没开始'], ['N3', '建模', 'N2', '没开始']]);
  assert.equal(树.project, '');
});

test('模板预览里修改过的外部模型重新打开可见，换执行者后移除旧设置', () => {
  const 外部模型 = { model: 'gemini-active', effort: 'high' };
  const { 预览, 值 } = 预览做(开预览(模), { 动作: '加节点', 类型: 'antigravity', 名字: '材料', 外部模型 });
  const 模型Of = 预 => 台树(预览树Of(预)).nodes.find(n => n.号 === 值.编号)?.外部模型;
  assert.deepEqual(模型Of(预览), 外部模型);
  const 改了 = 预览做(预览, { 动作: '改节点', 编号: 值.编号, 类型: 'pi' });
  assert.equal(模型Of(改了.预览), undefined);
});

test('改名、加、挪、删都只改预览；开始、说话、开对话回 null（要先建项目）', () => {
  let 预 = 开预览(模);
  const 做 = 要 => { const 果 = 预览做(预, 要); assert.ok(果, 要.动作); 预 = 果.预览; return 果.值; };
  做({ 动作: '改节点', 编号: 'N1', 类型: '普通', 大师: '', 名字: '玩法（改）' });
  assert.deepEqual(做({ 动作: '加节点', 上一层: 'N1', 类型: '普通', 名字: '数值', 描述: '', 关键信息: '数值曲线\n细节' }), { 编号: 'N4' });
  做({ 动作: '挪节点', 编号: 'N4', 上一层: 'N2' });
  assert.throws(() => 预览做(预, { 动作: '挪节点', 编号: 'N2', 上一层: 'N3' }), /自己后面/);
  assert.deepEqual(做({ 动作: '删节点预览', 编号: 'N2' }).编号们, ['N2', 'N3', 'N4']);
  做({ 动作: '删节点', 编号: 'N3' });
  做({ 动作: '设模型', provider: 'deepseek-official', model: 'flash' });
  for (const 动作 of ['开始', '对节点说', '重置']) assert.equal(预览做(预, { 动作, 编号: 'N0' }), null, 动作);
  assert.deepEqual(预览做(预, { 动作: '开对话', 编号: 'N0' }).值, {}, '点卡片只是选中，不建项目');
  assert.deepEqual(预.模型, { provider: 'deepseek-official', model: 'flash' });
  assert.deepEqual(预览交出(预), [
    { 键: 'N0', 名字: '总策划', 类型: '专家', 大师: 'plan', 接在: null },
    { 键: 'N1', 名字: '玩法（改）', 类型: '普通', 大师: null, 接在: 'N0' },
    { 键: 'N2', 名字: '美术', 类型: '普通', 大师: null, 接在: 'N0' },
    { 键: 'N4', 名字: '数值', 类型: '普通', 大师: null, 接在: 'N2', 描述: '数值曲线\n细节' }]);
});
