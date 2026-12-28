// 节点的版本叠（段三 2.4，11-24 样稿乙「原地上下翻」）：一摞里有哪几张、每张在焦点不同时摆在哪、时间怎么写。
import test from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { 台树, harness标签 } from './台树.js';
import assert from 'node:assert/strict';
import { 版本张们, 版本张位, 版本叠尺寸 as 尺, 版本时间, 多久前, 版本节点, 版本取景 } from './版本叠.js';

test('一摞：版本照第几版排；停在现在用的那版；没有当前的时显示待开的当前会话', () => {
  const { 张们, 起 } = 版本张们([{ 第几版: 3, 当前: true }, { 第几版: 1 }, { 第几版: 2 }]);
  assert.deepEqual(张们.map(x => x.键), ['v1', 'v2', 'v3', 'v4']);
  assert.equal(张们.at(-1).种, '重置');
  assert.equal(起, 2);
  const 没有当前会话 = 版本张们([{ 第几版: 1 }, { 第几版: 2 }]);
  assert.deepEqual(没有当前会话.张们.map(x => [x.键, x.种]), [['v1', '版'], ['v2', '版'], ['v3', '新']], '保留已有版本与当前待开的会话');
  assert.equal(没有当前会话.起, 2);
  assert.equal(没有当前会话.张们[2].版.第几版, 3);
  assert.deepEqual(版本张们([]).张们.map(x => x.键), ['v1']);
});

test('摆法：焦点那张在原位整张；上下各展示一张完整的节点预览，远处的版本收起', () => {
  const H = 100;
  assert.deepEqual(版本张位(2, 2, H), { top: 0, height: H, opacity: 1, z: 20, 露: 'mid' });
  const 上1 = 版本张位(1, 2, H), 上2 = 版本张位(0, 2, H);
  assert.equal(上1.top + 上1.height, -尺.间, '上面第一张底边离原位一个间隔');
  assert.equal(上1.height, H);
  assert.equal(上2.opacity, 0);
  assert.ok(上2.opacity < 上1.opacity && 上2.z < 上1.z);
  const 下1 = 版本张位(3, 2, H);
  assert.equal(下1.top, H + 尺.间);
  assert.equal(下1.height, H);
  assert.equal(版本张位(4, 2, H).opacity, 0);
});

test('时间：今年的写 月-日 时:分；最后动写多久前', () => {
  const 今年 = new Date(new Date().getFullYear(), 10, 24, 10, 12).getTime();
  assert.equal(版本时间(今年), '11-24 10:12');
  assert.equal(版本时间('不是时间'), '');
  const 现在 = Date.now();
  assert.equal(多久前(现在 - 30_000, 现在), '刚才');
  assert.equal(多久前(现在 - 5 * 60_000, 现在), '5 分钟前');
  assert.equal(多久前(现在 - 3 * 3600_000, 现在), '3 小时前');
});

test('预览沿用图纸的真实节点身份、标记和简介，各版的会话和状态分开', () => {
  const 节点 = { 号: 'N9', 名字: '校对', 类型: '专家', 大师: 'plan', 当前版: 2, 状态: '停了', 节点状态: '停了',
    标记: true, 会话: '新稿', 带们: [{ 一行: '核对人物关系', 状态: 'stop', 会话: '新稿' }] };
  const { 张们 } = 版本张们([{ 第几版: 1, 会话: '旧稿', 切换后状态: '等你' }, { 第几版: 2, 会话: '新稿', 当前: true }]);
  assert.equal(版本节点(节点, 张们[1], 3), 节点);
  const 历史 = 版本节点(节点, 张们[0], 3), 重置 = 版本节点(节点, 张们[2], 3);
  assert.deepEqual(历史.带们, [{ 一行: '核对人物关系', 状态: 'ask', 会话: '旧稿' }]);
  assert.equal(历史.节点状态, '等你');
  assert.deepEqual(重置.带们, [{ 一行: '核对人物关系', 状态: 'idle', 会话: null }]);
  assert.equal(重置.节点状态, '没开始');
  assert.equal(重置.当前版, 3);
  for (const 属性 of ['号', '名字', '类型', '大师', '标记']) assert.equal(重置[属性], 节点[属性]);
  assert.equal(节点.带们[0].状态, 'stop');
});

test('节点在角落、缩得很小或放大时，预览和翻页按钮仍在工作区内', () => {
  const 区 = { L: 304, T: 80, W: 328, H: 380 };
  for (const 卡 of [{ x: 800, y: 750, w: 200, h: 88 }, { x: -500, y: -700, w: 176, h: 30 }]) {
    for (const z of [0.2, 1, 1.8]) {
      const 镜 = 版本取景(卡, { x: 0, y: 0, z }, 区);
      const 左 = 镜.x + 卡.x * 镜.z, 顶 = 镜.y + 卡.y * 镜.z, 高 = 卡.h;
      assert.ok(左 >= 区.L && 左 + (卡.w + 96) * 镜.z <= 区.L + 区.W);
      assert.ok(顶 - (高 + 尺.间) * 镜.z >= 区.T && 顶 + (高 * 2 + 尺.间) * 镜.z <= 区.T + 区.H);
    }
  }
});

test('版本卡与图纸共用原尺寸、节点标志和状态脊，不渲染会误触的管理按钮', () => {
  const window = {}, document = { addEventListener() {}, createElement: () => ({ style: {} }) };
  vm.runInNewContext(readFileSync(new URL('../../../viewer/mirror-render.js', import.meta.url), 'utf8'),
    { window, document, 译: s => s, 当前语言: () => 'zh' });
  const 图 = window.MirrorRender({ 节点样式: '顶栏右签', 节点标志: () => '标志', harness标签,
    onSwitchType() {}, onMark() {}, onOpenVersions() {}, onDeleteNode() {}, onAttachIndependent() {} });
  const 树 = 台树({ nodes: [{ node_id: 'N5', 类型: 'codex', 名字: '场景校对', 描述: '核对材质', 状态: '停了', 当前版: 1, 版本数: 1, 可接入: true }] });
  for (const 极简图纸 of [false, true]) {
    图.setData({ ...树, 极简图纸 });
    const 砖 = 图.预览节点(树.nodes[0]);
    assert.match(砖.style.cssText, 极简图纸 ? /width:176px;height:30px/ : /width:200px;height:88px/);
    assert.match(砖.className, /o-stop/);
    assert.match(砖.innerHTML, /N5.*[\s\S]*has-agent-logo.*场景校对/);
    if (!极简图纸) assert.match(砖.innerHTML, /node-status-mark/);
    assert.doesNotMatch(砖.innerHTML, /核对材质|node-tree-status/);
    assert.doesNotMatch(砖.innerHTML, /<button/);
  }
});
