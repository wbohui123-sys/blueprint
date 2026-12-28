import test from 'node:test';
import assert from 'node:assert/strict';
import { 可退出并行, 退出并行位置, 节点菜单位置, 节点菜单分组, 菜单图标内容 } from './节点菜单.js';
import { 台树, 并行排位 } from './台树.js';
import { 视图留白 } from './视图留白.js';

test('只有项目里记录过来源的节点显示源版本，和运行版本分开', () => {
  const 菜单 = (节点, 选项) => 节点菜单分组(节点, 选项).flat().map(x => x[0]);
  const 专家 = { 号:'0', 版本数:2 };
  assert.ok(!菜单(专家, {}).includes('来源版本'));
  assert.ok(!菜单(专家, { 来源版本:true, 模板:true }).includes('来源版本'));
  assert.ok(!菜单({ 灰:true }, { 来源版本:true }).includes('来源版本'));
  const 实卡 = 菜单(专家, { 来源版本:true, 极简:true });
  assert.ok(实卡.includes('来源版本') && 实卡.includes('版本'));
});

test('新建图标的＋随画布方向指向母节点、并行节点和子节点，其他图标保持不变', () => {
  const h = (tag, props, ...children) => ({ tag, props, children });
  const 图标 = (动作, 方向) => 菜单图标内容(h, 动作, 方向);
  const 方向们 = 方向 => ['母节点', '并行', '新建'].map(动作 => {
    const 组 = 图标(动作, 方向);
    assert.deepEqual(组.children.map(x => x.tag), ['rect', 'path']);
    return 组.props.transform;
  });
  assert.deepEqual(方向们('横'), ['rotate(180 10 10)', 'rotate(90 10 10)', 'rotate(0 10 10)']);
  assert.deepEqual(方向们('竖'), ['rotate(-90 10 10)', 'rotate(0 10 10)', 'rotate(90 10 10)']);
  assert.deepEqual(图标('改名', '横'), 图标('改名', '竖'));
});

test('独立卡和同层任意卡片共用三种新建入口', () => {
  for (const 节点 of [{ 号: 'N1' }, { 号: 'N3', 上一层: 'N1' }, { 号: 'N9', 并行母组: '美术' }]) {
    const 创建 = 节点菜单分组(节点, {}).flat().filter(([, 字]) => 字.startsWith('新建'));
    assert.deepEqual(创建.map(([, 字]) => 字), ['新建母节点', '新建并行节点', '新建子节点']);
  }
});

test('只有后来接入且无额外连线的卡可以退出并行，独立位置避开原树', () => {
  const 树 = 台树({ nodes: [
    { node_id: 'N0', 并行母组: '主线' }, { node_id: 'N1', 上一层: 'N0' },
    { node_id: 'N13', 并行母组: '主线', 序: 1, 卡片偏移: { x: -30, y: 82 } }, { node_id: 'N14' },
  ], 连线们: [{ 从: 'N0', 到: 'N1' }, { 从: 'N13', 到: 'N1' }] });
  const 组位 = 并行排位(树.nodes), 卡 = 树.nodes.find(n => n.node_id === 'N13');
  const 可退出 = n => 可退出并行(n, 树, 组位);
  assert.deepEqual(树.nodes.filter(可退出), [卡]);
  assert.ok(节点菜单分组(卡, { 可退出: 可退出(卡) }).flat().some(([动作]) => 动作 === '退出并行'));
  const 尺 = { 宽: () => 200, 高: () => 86 };
  const 果 = { 方向: '横', pos: { N13: { x: 120, y: 230 } }, 树框们: [{ x: 80, y: 40, w: 700, h: 340 }] };
  const { x, y } = 退出并行位置(卡, 果, 尺);
  assert.ok(x + 200 <= 80 || x >= 780 || y + 86 <= 40 || y >= 380);
  树.连线们.push({ 从: 'N13', 到: 'N14' });
  assert.equal(可退出(卡), false);
});

test('菜单跟随节点状态，只有能做的操作才出现，删除单独放在最后', () => {
  const 菜单 = (节点, 选项) => 节点菜单分组({ 号: 'N1', ...节点 }, { 有信息: true, ...选项 })
    .map(组 => 组.map(([动作]) => 动作));
  assert.deepEqual(菜单({ 可接入: true }), [['对话', '信息', '改名', '复制'], ['母节点', '并行', '新建'], ['接入'], ['删除']]);
  assert.deepEqual(菜单({}, { 后续: 4, 收着: true }),
    [['对话', '信息', '改名', '复制'], ['母节点', '并行', '新建'], ['展开'], ['删除']]);
  assert.deepEqual(菜单({ 队员: true }), [['对话', '信息', '复制'], ['删除']]);
  assert.deepEqual(菜单({ 待删: 2, 待删根: true }), [['对话', '信息', '复制'], ['撤销']]);
  assert.deepEqual(菜单({ 灰: true, 号: '' }), [['方案'], ['新建']]);
  assert.deepEqual(菜单({}, { 模板: true }), [['改名', '复制'], ['母节点', '并行', '新建'], ['删除']]);
  assert.deepEqual(菜单({ 待改: '草稿' }), [['对话', '信息', '复制'], ['母节点', '并行', '新建'], ['删除']]);
});

test('菜单跟随屏幕坐标，靠边时避开左右两侧工作台和画布边界', () => {
  const 区 = { left: 50, top: 40, width: 1280, height: 720 };
  const 算 = (x, y, leftSide) => 节点菜单位置({ x, y }, 区, 210, 312, 视图留白({ leftSide }));
  assert.deepEqual(算(700, 100, 'l'), { left: 654, top: 64 });
  assert.deepEqual(算(1329, 759, 'l'), { left: 1062, top: 400 });
  assert.deepEqual(算(780, 48, 'r'), { left: 516, top: 12 });
  assert.deepEqual(算(50, 40, 'l'), { left: 544, top: 8 });
});

test('极简图纸把卡片操作移入菜单，保留队员、版本和方案的操作范围', () => {
  const 动作们 = (节点, 忙) => 节点菜单分组({ 号: 'N105', ...节点 }, { 极简: true, 忙 }).flat().map(([动作]) => 动作);
  assert.ok(动作们({ 状态: '没开始' }).includes('换类型'));
  assert.ok(!动作们({ 状态: '在做' }).includes('换类型'));
  assert.deepEqual(动作们({ 状态: '在做', 版本数: 2 }).slice(3, 6), ['停止', '标记', '版本']);
  assert.ok(!动作们({ 状态: '没开始' }, true).includes('启动'));
  assert.deepEqual(动作们({ 队员: true, 由: 'codex' }), ['对话', '复制', '删除']);
  assert.deepEqual(动作们({ 灰: true }), ['方案', '复制', '新建', '删除']);
});
