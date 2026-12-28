import test from 'node:test';
import assert from 'node:assert/strict';
import { 开预览, 预览树Of, 预览做, 预览交出, 前置节点试排, 并行节点试排, 下级节点试排 } from './模板预览.js';
import { 台树, 并行接入判定, 并行接入预排, 并行排位, 排台树, 台树规格, 收起树 } from './台树.js';

const 模 = { 名: '3D 游戏开发（示例）', 节点们: [
  { 键: 'N0', 名字: '总策划', 类型: '专家', 大师: 'plan', 接在: null, 描述: '定方向' },
  { 键: 'N1', 名字: '玩法设计', 类型: '普通', 大师: null, 接在: 'N0', 描述: '玩法' },
  { 键: 'N2', 名字: '美术', 类型: '普通', 大师: null, 接在: 'N0', 描述: '风格' },
  { 键: 'N3', 名字: '建模', 类型: '专家', 大师: 'Blender 建模（案例）', 接在: 'N2', 描述: '模型' },
] };

test('预览继承各自的图纸方向，切换方向不会改原模板或触发建项目', () => {
  const 竖版 = { ...模, 图纸方向: '竖' };
  const 预 = 开预览(竖版);
  assert.equal(预览树Of(预).图纸方向, '竖');
  const 横版 = 预览做(预, { 动作: '设图纸方向', 方向: '横' }).预览;
  assert.equal(预览树Of(横版).图纸方向, '横');
  assert.equal(开预览(竖版).图纸方向, '竖');
  assert.equal(开预览(模).图纸方向, '横');
});

test('点模板：预览画成一棵没开始的树，号就是键', () => {
  const 树 = 台树(预览树Of(开预览(模)));
  assert.deepEqual(树.nodes.map(n => [n.号, n.名字, n.上一层, n.状态]), [
    ['N0', '总策划', null, '没开始'], ['N1', '玩法设计', 'N0', '没开始'], ['N2', '美术', 'N0', '没开始'], ['N3', '建模', 'N2', '没开始']]);
  assert.equal(树.project, '');
});

test('新母节点试排与提交后的层级和座位一致，预览线只连实际父子节点', () => {
  const 预 = 开预览({ 节点们: [
    { 键: 'N0', 独立摆放: { x: -100, y: 200 } }, { 键: 'N1', 接在: 'N0' },
    { 键: 'N2', 接在: 'N1' }, { 键: 'N3', 接在: 'N1' }, { 键: 'N4', 接在: 'N3' },
  ] });
  const 树 = 台树(预览树Of(预)), 原 = structuredClone(树);
  const 虚号 = 'preview:parent', 尺 = { 宽: () => 200, 高: () => 86 };
  for (const [目标, 出线, 入线] of [['N0', ['N0'], []], ['N2', ['N2', 'N3'], ['N0']]]) {
    const 投影 = 前置节点试排(树, 目标, 虚号, { 名字: '新母节点' });
    const { 预览, 值 } = 预览做(预, { 动作: '添加前置节点', 插在前面: 目标, 名字: '新母节点' });
    const 确认 = 台树(预览树Of(预览));
    assert.deepEqual(投影.连线们.filter(l => l.从 === 虚号).map(l => l.到), 出线);
    assert.deepEqual(投影.连线们.filter(l => l.到 === 虚号).map(l => l.从), 入线);
    for (const 方向 of ['横', '竖']) {
      const 规格 = { ...台树规格, 方向 };
      const 席 = 排台树(投影.nodes, 尺, 规格, 投影.连线们).pos[虚号];
      assert.deepEqual(席, 排台树(确认.nodes, 尺, 规格, 确认.连线们).pos[值.编号]);
    }
  }
  assert.deepEqual(树, 原);
});

test('下级试排沿用真正的挂接和落位，折叠时临时显示预览卡', () => {
  const 预 = 开预览({ 节点们: [
    { 键: 'N0', 并行母组: '策划' }, { 键: 'N1', 并行母组: '策划' },
    { 键: 'N2', 接在: 'N0' }, { 键: 'N3', 接在: 'N2' },
    { 键: 'N4', 接在: 'N0' },
  ] });
  const 树 = 台树(预览树Of(预)), 原图 = structuredClone(树);
  const 虚号 = 'preview:parent', 尺 = { 宽: () => 200, 高: () => 86 };
  for (const [目标, 母们] of [['N1', ['N0', 'N1']], ['N4', ['N4']]]) {
    const 投影 = 下级节点试排(树, 目标, 虚号, { 号: 'N5', 名字: '新节点' });
    const { 预览, 值 } = 预览做(预, { 动作: '加节点', 上一层: 目标, 名字: '新节点' });
    const 确认 = 台树(预览树Of(预览));
    assert.equal(投影.nodes.find(n => n.node_id === 虚号).号, 'N5');
    assert.deepEqual(投影.连线们.filter(l => l.到 === 虚号).map(l => l.从), 母们);
    for (const 方向 of ['横', '竖']) {
      const 位置 = 图 => 排台树(图.nodes, 尺, { ...台树规格, 方向 }, 图.连线们).pos;
      assert.deepEqual(位置(投影)[虚号], 位置(确认)[值.编号]);
    }
    const 折叠 = new Set([...母们, 'N2']);
    assert.equal(收起树(投影, 折叠).nodes.some(n => n.node_id === 虚号), false);
    const 可见 = 收起树(投影, 折叠, 虚号).nodes.map(n => n.node_id);
    assert.ok(可见.includes(虚号));
    assert.ok(!可见.includes('N3'));
    assert.deepEqual([...折叠], [...母们, 'N2']);
  }
  const 直连预览 = 下级节点试排({ ...树, 直连编辑: true }, 'N1', 虚号, { 名字: '新节点' });
  assert.deepEqual(直连预览.连线们.filter(l => l.到 === 虚号), [{ 从: 'N1', 到: 虚号 }]);
  assert.ok(收起树(直连预览, new Set(['N1']), 虚号).nodes.some(n => n.node_id === 虚号));
  assert.deepEqual(树, 原图);
});

test('从同层中间新建并行卡，紧接目标并共享上级，后续分支彼此独立', () => {
  const 预 = 开预览({ 节点们: [
    { 键: 'N0', 并行母组: '策划' }, { 键: 'N1', 并行母组: '策划' },
    { 键: 'N2', 接在: 'N1' }, { 键: 'N3', 接在: 'N1' }, { 键: 'N4', 接在: 'N1' },
  ] });
  const 动作 = { 动作: '新建并行节点', 并行目标: 'N3', 上一层: 'N0', 名字: '美术设定', 关键信息: '方向\n细节' };
  const { 预览, 值: { 编号 } } = 预览做(预, 动作);
  assert.deepEqual(预览交出(预览).map(x => x.键), ['N0', 'N1', 'N2', 'N3', 编号, 'N4']);
  assert.equal(预览树Of(预览).节点们[编号].上一层, 'N1');
  assert.equal(预览交出(预览).find(x => x.键 === 编号).描述, '方向\n细节');
  assert.deepEqual(预览.连线们, [...预.连线们, { 从: 'N0', 到: 编号 }, { 从: 'N1', 到: 编号 }]);
  const 子 = 预览做(预览, { 动作: '加节点', 上一层: 编号, 名字: '角色' });
  assert.deepEqual(子.预览.连线们.filter(l => l.到 === 子.值.编号), [{ 从: 编号, 到: 子.值.编号 }]);
  assert.throws(() => 预览做(预, { ...动作, 并行目标: '已删除' }), /没有这个节点/);
  assert.throws(() => 预览做(预, { ...动作, 上一层: null }), /结构已变化/);
});

test('从根或母卡新建并行节点，插到组末，共享已有和将来子节点，试排和保存的位置一致', () => {
  const 预 = 开预览({ 节点们: [...模.节点们, { 键: 'N4', 接在: 'N0' },
    { 键: 'N5', 独立摆放: { x: 1200, y: 260 } }] });
  for (const 目标 of ['N0', 'N1', 'N2', 'N5']) {
    const 移 = 预览做(预, { 动作: '摆放单张卡片', 编号: 目标, x: -44, y: 12 }).预览;
    const 原 = structuredClone(移);
    const 树 = 台树(预览树Of(移)), 虚号 = 'preview:parallel';
    const 投影 = 并行节点试排(树, 目标, 虚号, { 名字: '新并行节点' });
    const 动作 = { 动作: '新建并行节点', 并行目标: 目标, 名字: '新并行节点' };
    const { 预览, 值: { 编号 } } = 预览做(移, 动作);
    const 确认 = 台树(预览树Of(预览));
    const 尺 = { 宽: () => 200, 高: () => 86 };
    for (const 方向 of ['横', '竖']) {
      const 位置 = 图 => 排台树(图.nodes, 尺, { ...台树规格, 方向 }, 图.连线们).pos;
      assert.deepEqual(位置(投影)[虚号], 位置(确认)[编号]);
    }
    const 替换 = 号 => 号 === 虚号 ? 编号 : 号;
    assert.deepEqual(投影.连线们.map(l => ({ 从: 替换(l.从), 到: 替换(l.到) })), 确认.连线们);
    assert.deepEqual(预览树Of(预览).节点们[编号].卡片偏移, { x: -44, y: 12 });
    assert.deepEqual(移, 原);
    if (目标 === 'N1') continue; // 普通末端卡不成组。
    const 二次 = 预览做(预览, 动作);
    const 再开 = 开预览({ 节点们: 预览交出(二次.预览) });
    const 同组 = [目标, 编号, 二次.值.编号];
    assert.deepEqual(并行排位(台树(预览树Of(再开)).nodes).组员(目标), 同组);
    const 交 = 预览交出(再开).map(n => n.键);
    assert.deepEqual(交.slice(交.indexOf(目标), 交.indexOf(目标) + 3), 同组);
    const 新子 = 预览做(再开, { 动作: '加节点', 上一层: 编号, 名字: '新子节点' });
    const 原子们 = 预.节点们.filter(n => n.接在 === 目标).map(n => n.键);
    for (const 母 of 同组) {
      assert.deepEqual(新子.预览.连线们.filter(l => l.从 === 母).map(l => l.到), [...原子们, 新子.值.编号]);
    }
  }
});

test('模板里并行接入手动摆放过的节点，落位和母卡对齐', () => {
  const 母 = 预览做(开预览(模), { 动作: '摆放单张卡片', 编号: 'N0', x: -133, y: 46 });
  const 单卡 = 预览做(母.预览, { 动作: '摆放单张卡片', 编号: 'N1', x: 102, y: 128 });
  const { 预览 } = 预览做(单卡.预览, { 动作: '并行接入', 编号: 'N1', 并行目标: 'N0', 清除卡片偏移: true });
  const { 节点们 } = 预览树Of(预览);
  assert.deepEqual(节点们.N1.卡片偏移, { x: -133, y: 46 });
  assert.deepEqual(节点们.N0.卡片偏移, 节点们.N1.卡片偏移);
});

test('把独立卡拖到 N0 旁边，原子树仍归 N0，保留卡片编号、模型与完整描述', () => {
  const 新 = 预览做(开预览(模), { 动作: '加节点', 名字: '调研', 独立: true, 类型: 'codex',
    外部模型: { model: 'model' }, 关键信息: '调研任务\n第二行' });
  const 编号 = 新.值.编号;
  const 预 = 预览做(新.预览, { 动作: '摆放独立节点', 编号, x: 155, y: 320 }).预览;
  const 原 = structuredClone(预);
  const 动作 = { 动作: '并行接入', 编号, 并行目标: 'N0' };
  const { 预览, 值 } = 预览做(预, { ...动作, 目标根位置: { 编号: 'N0', x: -101, y: 55 } });
  assert.deepEqual(值, { 挪了: true });
  assert.deepEqual(预, 原);
  const 交 = 预览交出(预览);
  assert.deepEqual(交.map(x => [x.键, x.接在]), [['N0', null], [编号, null], ['N1', 'N0'], ['N2', 'N0'], ['N3', 'N2']]);
  assert.ok(交[0].并行母组);
  assert.equal(交[0].并行母组, 交[1].并行母组);
  assert.deepEqual(交[0].独立摆放, { x: -101, y: 55 });
  assert.equal(交[1].独立摆放, undefined);
  assert.equal(交[1].描述, '调研任务\n第二行');
  assert.deepEqual(预览树Of(预览).节点们[编号].外部模型, { model: 'model' });
  assert.deepEqual(预览.连线们.filter(x => x.从 === 编号), [{ 从: 编号, 到: 'N1' }, { 从: 编号, 到: 'N2' }]);
  const 再开 = 开预览({ 节点们: 交 });
  const 加子 = 预览做(再开, { 动作: '加节点', 上一层: 编号, 名字: '新子节点' });
  assert.deepEqual(加子.预览.连线们.filter(x => x.到 === 加子.值.编号).map(x => x.从), ['N0', 编号]);
  assert.throws(() => 预览做(预, { ...动作, 目标根位置: { 编号: 'N2', x: 0, y: 0 } }), /图纸位置无效/);
  assert.throws(() => 预览做(预, { ...动作, 目标根位置: { 编号: 'N0', x: null, y: 0 } }), /图纸位置无效/);
  assert.throws(() => 预览做(预览, 动作), /请选择要接到的节点/);
});

test('当前子节点也能升到母节点旁边，共享其它子节点，不保留原入线或产生自环', () => {
  const 预 = 开预览(模);
  const { 预览 } = 预览做(预, { 动作: '并行接入', 编号: 'N1', 并行目标: 'N0' });
  assert.equal(预览树Of(预览).节点们.N1.上一层, null);
  assert.deepEqual(预览.连线们, [{ 从: 'N0', 到: 'N2' }, { 从: 'N2', 到: 'N3' }, { 从: 'N1', 到: 'N2' }]);
  assert.throws(() => 预览做(预, { 动作: '并行接入', 编号: 'N3', 并行目标: 'N2' }), /请选择要接到的节点/);
});

test('加入现有组时插到组末，嵌套母组的上下游和结构主根位置一致', () => {
  const 预 = 开预览({ 节点们: [
    { 键: 'N0', 并行母组: '上游' }, { 键: 'N1', 并行母组: '上游' },
    { 键: 'N2', 接在: 'N1', 并行母组: '共享' }, { 键: 'N3', 接在: 'N1', 并行母组: '共享' },
    { 键: 'N4', 接在: 'N1' }, { 键: 'N5', 接在: 'N3' }, { 键: 'N6', 接在: 'N3' },
    { 键: 'N7', 并行母组: '原组' }, { 键: 'N8', 并行母组: '原组' }, { 键: 'N9', 接在: 'N7' },
  ] });
  const 位置 = { 编号: 'N0', x: 99, y: 5 };
  for (const 并行目标 of ['N2', 'N3']) {
    const 动作 = { 动作: '并行接入', 编号: 'N9', 并行目标, 目标根位置: 位置 };
    const { 预览 } = 预览做(预, 动作);
    const 交 = 预览交出(预览);
    assert.deepEqual(交.filter(x => x.接在 === 'N1').map(x => x.键), ['N2', 'N3', 'N9', 'N4']);
    assert.deepEqual(交.filter(x => x.接在 === 'N3').map(x => x.键), ['N5', 'N6']);
    assert.deepEqual(交[0].独立摆放, { x: 99, y: 5 });
    assert.deepEqual(预览.连线们.filter(x => x.到 === 'N9').map(x => x.从), ['N0', 'N1']);
    assert.deepEqual(预览.连线们.filter(x => x.从 === 'N9').map(x => x.到), ['N5', 'N6']);
    assert.equal(预览树Of(预览).节点们.N9.并行母组, '共享');
    const 传原根 = 预览做(预, { ...动作, 目标根位置: { ...位置, 编号: 'N1' } });
    assert.deepEqual(传原根.预览, 预览);
    assert.throws(() => 预览做(预, { ...动作, 目标根位置: { ...位置, 编号: 'N7' } }), /图纸位置无效/);
  }
});

test('接入资格和预排一致，独立入线、出线、非正式卡及带子树的卡不能并行', () => {
  const 树 = 台树(预览树Of(开预览(模)));
  const { nodes, 连线们 } = 树;
  const 无效 = (节点, 线, 源, 目标) => {
    assert.equal(并行接入判定(节点, 线, 源)(目标), false);
    assert.equal(并行接入预排(节点, 线, 源, 目标), null);
  };
  for (const [源, 目标] of [['N0', 'N2'], ['N1', 'N1'], ['N3', 'N2'], ['N1', 'N3'], ['N1', '不存在']]) 无效(nodes, 连线们, 源, 目标);
  for (const 线 of [{ 从: 'N3', 到: 'N1' }, { 从: 'N1', 到: 'N3' }]) 无效(nodes, [...连线们, 线], 'N1', 'N2');
  for (const 标记 of ['灰', '队员']) for (const 号 of ['N1', 'N2', 'N3']) {
    无效(nodes.map(n => n.号 === 号 ? { ...n, [标记]: true } : n), 连线们, 'N1', 'N2');
  }
  const 卡们 = nodes.map(n => n.号 === 'N1' ? { ...n, 会话: '保持', 独立摆放: { x: 8, y: 4 } } : n);
  const 原 = structuredClone({ nodes: 卡们, 连线们 });
  const 可 = 并行接入判定(卡们, 连线们, 'N1');
  assert.equal(可('N2'), true);
  const 排 = 并行接入预排(卡们, 连线们, 'N1', 'N2');
  assert.deepEqual({ nodes: 卡们, 连线们 }, 原);
  assert.deepEqual(并行排位(排.nodes).组员('N1'), ['N2', 'N1']);
  assert.equal(排.nodes.find(n => n.号 === 'N1').会话, '保持');
  assert.deepEqual(排.连线们.filter(x => x.到 === 'N1'), [{ 从: 'N0', 到: 'N1' }]);
  assert.equal(并行接入判定(排.nodes, 排.连线们, 'N1')('N0'), false);
  assert.deepEqual(收起树(排, new Set(['N1'])).nodes.map(n => n.号), ['N0', 'N1', 'N2']);
});

// 原来用「独立摆放的根 + 单条入线」保存的模板预览仍能拖动、接入。
function 旧前置(预, 插在前面, 名字) {
  const { 预览, 值 } = 预览做(预, { 动作: '加节点', 名字, 独立: true });
  return { 预览: { ...预览, 连线们: [...预览.连线们, { 从: 值.编号, 到: 插在前面 }] }, 值 };
}

test('模板预览里从任意子节点左加，共享原来一整层，向右新加也共享', () => {
  const { 预览, 值 } = 预览做(开预览(模), { 动作: '添加前置节点', 插在前面: 'N2', 名字: '素材准备' });
  const 树 = 台树(预览树Of(预览));
  assert.equal(树.nodes.length, 5);
  const 同组 = 预览交出(预览).filter(x => x.并行母组);
  assert.deepEqual(同组.map(x => x.键), ['N0', 值.编号]);
  assert.equal(同组[0].并行母组, 同组[1].并行母组);
  assert.deepEqual(Object.fromEntries(预览交出(预览).map(x => [x.键, x.接在])), {
    N0: null, N1: 'N0', [值.编号]: null, N2: 'N0', N3: 'N2',
  });
  const 新子 = 预览做(预览, { 动作: '加节点', 上一层: 值.编号, 名字: '新子节点' });
  for (const 到 of ['N1', 'N2', 新子.值.编号]) {
    assert.deepEqual(新子.预览.连线们.filter(线 => 线.到 === 到), [{ 从: 'N0', 到 }, { 从: 值.编号, 到 }]);
  }
  assert.deepEqual(预览做(预览, { 动作: '删节点预览', 编号: 'N0' }).值.编号们, ['N0']);
  const 删后 = 预览做(预览, { 动作: '删节点', 编号: 'N0' }).预览;
  assert.equal(预览树Of(删后).节点们.N1.上一层, 值.编号);
  assert.equal(预览树Of(删后).节点们.N2.上一层, 值.编号);
  const 拖出 = 预览做(预览, { 动作: '摆放独立节点', 编号: 'N2', x: 12, y: 34 }).预览;
  assert.deepEqual(拖出.连线们.filter(线 => 线.到 === 'N2'), []);
});

test('根的左加接管根位置，嵌套的并行母组同时共享上一层和下一层', () => {
  const 初 = 开预览(模);
  const 位置 = { x: 24, y: 192 };
  const 摆 = 预览做(初, { 动作: '摆放独立节点', 编号: 'N0', ...位置 }).预览;
  const 母 = 预览做(摆, { 动作: '添加前置节点', 插在前面: 'N1', 名字: '并行策划' });
  const 上 = 预览做(母.预览, { 动作: '添加前置节点', 插在前面: 母.值.编号, 名字: '立项' });
  assert.deepEqual(预览树Of(上.预览).节点们[上.值.编号].独立摆放, 位置);
  assert.deepEqual(上.预览.连线们.filter(x => x.从 === 上.值.编号).map(x => x.到), ['N0', 母.值.编号]);
  const 下 = 预览做(上.预览, { 动作: '添加前置节点', 插在前面: 'N3', 名字: '并行美术' });
  assert.deepEqual(下.预览.连线们.filter(x => x.到 === 下.值.编号).map(x => x.从), ['N0', 母.值.编号]);
  assert.deepEqual(下.预览.连线们.filter(x => x.到 === 'N3').map(x => x.从), ['N2', 下.值.编号]);
  assert.deepEqual(开预览({ 节点们: 预览交出(下.预览) }).连线们.sort(比线), [...下.预览.连线们].sort(比线));
  function 比线(a, b) { return a.从.localeCompare(b.从) || a.到.localeCompare(b.到); }
});

test('旧图的单独入线在第一次左加时成为原母节点', () => {
  const 旧 = 旧前置(开预览(模), 'N0', '777');
  const 新 = 预览做(旧.预览, { 动作: '添加前置节点', 插在前面: 'N0', 名字: '并行立项' });
  assert.equal(预览树Of(新.预览).节点们.N0.上一层, 旧.值.编号);
  assert.deepEqual(新.预览.连线们.filter(x => x.到 === 'N0').map(x => x.从), [旧.值.编号, 新.值.编号]);
});

test('预览中拖出分支、移动原有根、接到另一棵树及整理后，建项目仍沿用给定的位置与关系', () => {
  let 预 = 开预览(模);
  const 做 = 要 => { const 果 = 预览做(预, 要); 预 = 果.预览; return 果.值; };
  const 摆放 = (编号, x, y) => 做({ 动作: '摆放独立节点', 编号, x, y });
  const 接入 = (编号, 上一层, 序) => 做({ 动作: '挪节点', 编号, 上一层, 序 });
  const 旧 = 旧前置(预, 'N2', '备料');
  const 备料 = 旧.值.编号;
  预 = 旧.预览;
  const 原线 = 预.连线们;
  assert.throws(() => 摆放('N2', 12, null), /图纸位置无效/);
  assert.deepEqual(摆放('N2', -96, 48), { 位置: { x: -96, y: 48 } });
  摆放('N0', 0, 180);
  const 树 = 预览树Of(预);
  assert.deepEqual(台树(树).根们, ['N0', 备料, 'N2']);
  assert.deepEqual(树.节点们.N0.独立摆放, { x: 0, y: 180 });
  assert.equal(树.节点们.N3.上一层, 'N2');
  assert.deepEqual(预.连线们, 原线.filter(线 => 线.从 !== 'N0' || 线.到 !== 'N2'));
  assert.deepEqual(预览交出(预).find(x => x.键 === 'N2').独立摆放, { x: -96, y: 48 });
  assert.throws(() => 接入(备料, 'N3'), /自己后面/);
  const 分线 = 预.连线们;
  接入('N2', 备料);
  assert.deepEqual(预.连线们, 分线, '沿用已经存在的前置线');
  assert.equal(预览树Of(预).节点们.N2.独立摆放, undefined);
  接入('N2', 'N0', 0);
  assert.deepEqual(台树(预览树Of(预)).roots, ['N0', 'N2', 'N3', 'N1', 备料]);
  assert.deepEqual(预览交出(预).filter(x => x.接在 === 'N0').map(x => x.键), ['N2', 'N1']);
  做({ 动作: '整理独立节点' });
  assert.deepEqual(预览树Of(预).节点们.N0.独立摆放, {});
});

test('预览中接入已有树时，只有成功挪动才记下目标根的图纸位置', () => {
  const 预 = 开预览({ ...模, 节点们: [...模.节点们, { 键: 'N4', 名字: '独立' }] });
  const 接入 = (目标根位置, 当前 = 预, 动作 = '挪节点') => 预览做(当前, { 动作, 编号: 'N4', 上一层: 'N3', 目标根位置 });
  assert.throws(() => 接入({ 编号: 'N2', x: 0, y: 0 }), /图纸位置无效/);
  assert.throws(() => 接入({ 编号: 'N0', x: null, y: 0 }), /图纸位置无效/);
  const 合 = 接入({ 编号: 'N0', x: 48, y: 72 }, 预, '接入独立节点').预览;
  assert.deepEqual(预览树Of(合).节点们.N0.独立摆放, { x: 48, y: 72 });
  assert.equal(预览树Of(合).节点们.N4.上一层, 'N3');
  assert.equal(接入({ 编号: 'N0', x: 0, y: 0 }, 合).预览, 合);
});

test('预览中前置链随主树移动，单独拖出或接入另一棵树时只断开原有对外前置线', () => {
  let 预 = 开预览(模);
  const 加 = 要 => {
    const 果 = 要.插在前面 ? 旧前置(预, 要.插在前面, 要.名字) : 预览做(预, 要);
    预 = 果.预览;
    return 果.值.编号;
  };
  const 备料 = 加({ 动作: '添加前置节点', 名字: '222', 插在前面: 'N3' });
  const 调研 = 加({ 动作: '添加前置节点', 名字: '555', 插在前面: 备料 });
  const 大纲 = 加({ 动作: '添加前置节点', 名字: '777', 插在前面: 'N0' });
  const 后续 = 加({ 动作: '加节点', 名字: '后续', 上一层: 备料 });
  const 独立 = 加({ 动作: '加节点', 名字: '独立', 独立: true });
  const 摆 = (编号, 同行位置, 断开前置) => 预览做(预, { 动作: '摆放独立节点', 编号, x: 240, y: 0, 同行位置, 断开前置 }).预览;
  const 同行 = [{ 编号: 备料, x: 0, y: 192 }, { 编号: 调研, x: -240, y: 192 }, { 编号: 大纲, x: 0, y: 0 }];
  for (const 编号 of ['N0', 'N3', 备料, 独立]) assert.throws(() => 摆('N0', [同行[0], { 编号, x: 12, y: 12 }]), /图纸位置无效/);
  const 旧线 = 预.连线们;
  预 = 摆('N0', 同行);
  assert.deepEqual(预.连线们, 旧线);
  for (const { 编号, x, y } of 同行) assert.deepEqual(预览树Of(预).节点们[编号].独立摆放, { x, y });
  assert.throws(() => 摆('N2', 同行), /图纸位置无效/, '拖出子树不能带走主根的前置节点');
  const 子树 = 摆('N2', [{ 编号: 备料, x: 0, y: 0 }, { 编号: 调研, x: -240, y: 0 }]);
  assert.deepEqual(子树.连线们, 旧线.filter(线 => 线.从 !== 'N0' || 线.到 !== 'N2'));
  assert.deepEqual(预览树Of(子树).节点们[调研].独立摆放, { x: -240, y: 0 });
  const 剩下 = 旧线.filter(线 => 线.从 !== 备料 || 线.到 !== 'N3');
  assert.throws(() => 摆(备料, [{ 编号: 'N0', x: 0, y: 0 }], true), /图纸位置无效/);
  const 分 = 摆(备料, [{ 编号: 调研, x: 0, y: 0 }], true);
  assert.deepEqual(分.连线们, 剩下);
  assert.equal(预览树Of(分).节点们[后续].上一层, 备料);
  const 移 = (上一层, 断开前置, 同行归位) => 预览做(预, { 动作: '挪节点', 编号: 备料, 上一层, 断开前置, 同行归位 }).预览;
  assert.throws(() => 移('N3'), /自己后面/);
  assert.throws(() => 移(后续, true), /自己后面/);
  for (const 无效 of [独立, 大纲, 备料, 调研, 后续]) assert.throws(() => 移(独立, true, [调研, 无效]), /图纸位置无效/);
  const 合 = 移(独立, true, [调研]);
  assert.deepEqual(合.连线们, [...剩下, { 从: 独立, 到: 备料 }]);
  assert.deepEqual(预览树Of(合).节点们[调研].独立摆放, {});
  assert.deepEqual(预览树Of(合).节点们[大纲].独立摆放, { x: 0, y: 0 });
  assert.deepEqual(移('N3', true).连线们, [...剩下, { 从: 'N3', 到: 备料 }]);
});

test('模板预览里修改过的外部模型重新打开可见，换执行者后移除旧设置', () => {
  const 外部模型 = { model: 'gemini-active', effort: 'high' };
  const { 预览, 值 } = 预览做(开预览(模), { 动作: '加节点', 类型: 'antigravity', 名字: '材料', 外部模型 });
  const 模型Of = 预 => 台树(预览树Of(预)).nodes.find(n => n.号 === 值.编号)?.外部模型;
  assert.deepEqual(模型Of(预览), 外部模型);
  const 改了 = 预览做(预览, { 动作: '改节点', 编号: 值.编号, 类型: 'pi' });
  assert.equal(模型Of(改了.预览), undefined);
});

test('模板预览在开工请求中保留节点模型和思考档', () => {
  const 模型 = { provider:'deepseek', model:'flash', reasoningEffort:'high' };
  const { 预览, 值 } = 预览做(开预览(模), { 动作:'加节点', 类型:'普通', 名字:'写稿', 模型 });
  assert.deepEqual(预览树Of(预览).节点们[值.编号].模型, 模型);
  assert.deepEqual(预览交出(预览).find(x => x.键 === 值.编号).模型, 模型);
  const 清除 = 预览做(预览, { 动作:'改节点', 编号:值.编号, 模型:null }).预览;
  assert.equal(预览交出(清除).find(x => x.键 === 值.编号).模型, undefined);
});

test('模板中的独立 Agent 建在指定空位，交出模板时保留坐标', () => {
  const 位置 = { x: -250, y: 430 };
  const { 预览, 值 } = 预览做(开预览(模), { 动作: '加节点', 名字: '新独立 Agent', 独立: true, 独立位置: 位置 });
  assert.deepEqual(预览树Of(预览).节点们[值.编号].独立摆放, 位置);
  assert.deepEqual(预览交出(预览).find(n => n.键 === 值.编号).独立摆放, 位置);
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
