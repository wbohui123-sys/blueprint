// 图纸（自由蓝图 11-22）：最上面一排是各个第一个节点，并排；每个节点后面接的排在它下面一排，照序从左往右；父卡对着下面那一排居中。
import test from 'node:test';
import assert from 'node:assert/strict';
import { 台树, 排台树, 台树规格, 前加号边距, 柔和台树规格, 层次, 连下面, 类型字, 方案节点号, 节点叫法, 收起树, 后面几个Of, 拖出占位, 自由落位, 左加范围 } from './台树.js';
import { 视野独立空位 } from './独立摆放.js';

const 尺 = { 宽: () => 200, 高: () => 86 };
const 节 = (编号, 上一层 = null, 序 = 0, extra = {}) => ({ 编号, 类型: '普通', 名字: '名' + 编号, 描述: '做' + 编号, 上一层, 序, 下一层们: [], 状态: '没开始', 会话: null, ...extra });
const 后台树 = 们 => ({ 根们: 们.filter(n => !n.上一层).map(n => n.编号), 节点们: Object.fromEntries(们.map(n => [n.编号, n])) });
/** 游戏（N1）后面接美术 N2、建模 N3（序反着给）；美术后面接 boss N4；另有一个根 N5。 */
const 例 = () => 台树(后台树([节('N1'), 节('N3', 'N1', 1, { 类型: '专家', 大师: '建模大师' }), 节('N2', 'N1', 0, { 类型: 'codex' }), 节('N4', 'N2'), 节('N5', null, 1)]));

function 检查树框(果, vis, 尺) {
  const 号们 = 果.树框们.flatMap(框 => 框.们);
  assert.deepEqual(号们.sort(), vis.map(n => n.node_id).sort());
  for (const [i, 框] of 果.树框们.entries()) {
    assert.deepEqual(框.们, 连下面(vis, 框.根));
    const { x, y, w, h } = 框;
    const 内含 = (p, 宽, 高) => p.x > x && p.y > y && p.x + 宽 < x + w && p.y + 高 < y + h;
    assert.ok(果.界.x0 <= x && 果.界.x1 >= x + w && 果.界.y0 <= y && 果.界.y1 >= y + h);
    for (const 另 of 果.树框们.slice(i + 1))
      assert.ok(x + w + 12 <= 另.x || 另.x + 另.w + 12 <= x || y + h + 12 <= 另.y || 另.y + 另.h + 12 <= y, '框之间留有间隙');
    const 卡们 = vis.filter(n => 框.们.includes(n.node_id));
    for (const n of 卡们) assert.ok(内含(果.pos[n.node_id], 尺.宽(n), 尺.高(n)));
    assert.deepEqual([
      Math.min(...卡们.map(n => 果.pos[n.node_id].x)) - x,
      Math.min(...卡们.map(n => 果.pos[n.node_id].y)) - y,
      x + w - Math.max(...卡们.map(n => 果.pos[n.node_id].x + 尺.宽(n))),
      y + h - Math.max(...卡们.map(n => 果.pos[n.node_id].y + 尺.高(n))),
    ], [12, 12, 12, 12], '外框只围住卡片和收件箱，四边留白一致');
    const 占 = 果.占位.find(b => b.独立根 === 框.根);
    for (const 加 of [...果.前加号们, ...果.组加号们]) if (框.们.includes(加.节点 ?? 加.上一层))
      assert.ok(加.x > 占.x && 加.y > 占.y && 加.x + 台树规格.加号边 < 占.x + 占.w && 加.y + 台树规格.加号边 < 占.y + 占.h,
        '悬浮加号在排版预留的区域内');
  }
}

test('每棵树都有完整的框，旧根和新建的独立 Agent 默认对齐，单卡和收起树也一样', () => {
  const 树 = 台树(后台树([节('N1'), 节('N2', 'N1'), 节('N3', 'N1', 1),
    节('N16', null, 1, { 名字: '333' }), 节('N22', null, 2, { 名字: '888', 独立摆放: {} })]));
  const 尺 = { 宽: () => 198, 高: n => n.号 === 'N1' ? 226 : 86, 本高: () => 86 };
  assert.deepEqual(树.nodes.filter(n => n.可接入).map(n => n.号), ['N1', 'N16', 'N22']);
  assert.equal(台树(后台树([节('N1')])).nodes[0].可接入, false);
  for (const 方向 of ['横', '竖']) for (const { nodes } of [树, 收起树(树, new Set(['N1']))]) {
    const 果 = 排台树(nodes, 尺, { ...台树规格, 方向 }, 树.连线们);
    检查树框(果, nodes, 尺);
    assert.deepEqual([...果.自由分支.keys()], ['N1', 'N16', 'N22']);
    const 轴 = 方向 === '横' ? 'x' : 'y';
    assert.equal(果.pos.N1[轴], 果.pos.N16[轴]);
    assert.equal(果.pos.N16[轴], 果.pos.N22[轴]);
  }
  assert.deepEqual(排台树([], 尺).树框们, []);
});

test('拖动任一根只取整到图纸像素，靠近、压框或压卡均不改变其他树的位置', () => {
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 };
    const vis = 台树(后台树([节('N1'), 节('N2', 'N1'), 节('N16', null, 1), 节('N22', null, 2, { 独立摆放: {} })])).nodes;
    const 果 = 排台树(vis, 尺, 规格);
    for (const 拖的 of ['N1', 'N16', 'N22']) {
      const 邻 = 果.pos[拖的 === 'N22' ? 'N16' : 'N22'];
      for (const 想放 of [{ x: -115.4, y: -88.8 }, { x: 邻.x + 211, y: 邻.y - 5 }, { x: 邻.x + 183, y: 邻.y + 7 }, 邻]) {
        const 位置 = 自由落位(想放, { 果, 拖的, 尺, vis, 规格 });
        assert.deepEqual(位置, { x: Math.round(想放.x), y: Math.round(想放.y) });
        const 新 = 排台树(vis.map(n => n.号 === 拖的 ? { ...n, 独立摆放: 位置 } : n), 尺, 规格);
        assert.deepEqual(新.pos[拖的], 位置);
        for (const n of vis) if (!连下面(vis, 拖的).includes(n.号)) assert.deepEqual(新.pos[n.号], 果.pos[n.号]);
        assert.deepEqual(新.线们, 果.线们);
      }
    }
  }
});

test('拖出有后代的子树，按分离后整棵树的尺寸预览，松手后位置不偏移', () => {
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 }, vis = 例().nodes;
    const 果 = 排台树(vis, 尺, 规格), 场 = { 果, 尺, 拖的: 'N2', vis, 规格 };
    const 几何 = 拖出占位(场);
    assert.equal(几何, 拖出占位(场));
    const 位置 = 自由落位(果.pos.N5, 场);
    assert.deepEqual(位置, 果.pos.N5);
    const 拖后 = vis.map(n => n.号 === 'N2' ? { ...n, 上一层: null, 序: 2, 独立摆放: 位置 } : n);
    const 新 = 排台树(拖后, 尺, 规格);
    assert.deepEqual(新.pos.N2, 位置);
    assert.deepEqual(新.自由分支.get('N2'), 几何.相对界);
    assert.deepEqual(新.树框们.find(框 => 框.根 === 'N2').们, ['N2', 'N4']);
  }
});

test('新独立卡在当前视野避让整棵树，画外节点和其他卡都保持原位', () => {
  const 视野 = { x0: -160, y0: -120, x1: 920, y1: 810 };
  const 原节点 = [节('N0'), 节('N1', 'N0'), 节('N2', 'N0', 1), 节('N3', 'N1'),
    节('N19', null, 1, { 独立摆放: { x: 6000, y: 250 } })];
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 };
    const vis = 台树(后台树(原节点)).nodes;
    const 原 = 排台树(vis, 尺, 规格);
    const { nodes: [新] } = 台树(后台树([节('N20', null, 2)]));
    const 草 = 排台树([新], 尺, 规格), 框 = 草.占位[0];
    const 盒 = { x: 框.x - 草.pos.N20.x, y: 框.y - 草.pos.N20.y, w: 框.w, h: 框.h };
    const 空位 = 视野独立空位(视野, 盒, [...原.树框们, ...原.占位]);
    const 保存 = 排台树([...vis, { ...新, 独立摆放: 空位 }], 尺, 规格);
    assert.deepEqual(保存.pos, { ...原.pos, N20: 空位 });
    const 新框 = 保存.占位.find(b => b.独立根 === 'N20');
    assert.ok(新框.x >= 视野.x0 && 新框.x + 新框.w <= 视野.x1);
    assert.ok(新框.y >= 视野.y0 && 新框.y + 新框.h <= 视野.y1);
    assert.ok(原.树框们.every(b => 新框.x + 新框.w <= b.x || b.x + b.w <= 新框.x || 新框.y + 新框.h <= b.y || b.y + b.h <= 新框.y));
    assert.notDeepEqual(视野独立空位(视野, 盒, 保存.占位), 空位);
  }
});

test('有可见空位时优先留在画面里，视野全满时才找画外的最近空位', () => {
  const 盒 = { x: -10, y: -10, w: 60, h: 60 };
  const 视野 = { x0: 0, y0: 0, x1: 400, y1: 300 };
  assert.deepEqual(视野独立空位(视野, 盒, []), { x: 180, y: 130 });
  assert.deepEqual(视野独立空位(视野, 盒, [{ x: -200, y: -30, w: 520, h: 360 }]), { x: 342, y: 130 });
  const 满 = { x: -20, y: -20, w: 440, h: 340 };
  assert.deepEqual(视野独立空位(视野, 盒, [满]), { x: 180, y: -82 });
});

test('前置节点占用目标左侧空位，横竖两种排法都只添加节点和连线', () => {
  const 原树 = 例();
  const 原节点们 = [...原树.nodes, { ...节('N16', null, 3, { 独立摆放: {} }), node_id: 'N16', 号: 'N16' }];
  const 前置 = { ...节('N17', null, 4, { 名字: '222', 独立摆放: {} }), node_id: 'N17', 号: 'N17' };
  const 新线 = { 从: 'N17', 到: 'N3' };
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 };
    const 原图 = 排台树(原节点们, 尺, 规格, 原树.连线们);
    const 图 = 排台树([...原节点们, 前置], 尺, 规格, [...原树.连线们, 新线]);
    const { N17, ...原有 } = 图.pos;
    assert.deepEqual(原有, 原图.pos);
    assert.deepEqual(图.线们, [...原图.线们, { ...新线, ...(方向 === '竖' ? { 竖: true } : {}), 色: 'ink' }]);
    assert.ok(N17.x + 200 < 图.pos.N3.x);
    for (const box of 原图.占位) assert.ok(N17.x + 200 <= box.x || box.x + box.w <= N17.x || N17.y + 86 <= box.y || box.y + box.h <= N17.y);
  }
});

test('把无关的树拖到前置卡旁时，已排好的前置卡和其他手动根都保留原位', () => {
  const 树 = 台树({ ...后台树([节('N1'), 节('N16', null, 1), 节('N21', null, 2), 节('N22', null, 3)]),
    连线们: [{ 从: 'N21', 到: 'N1' }] });
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 };
    const 原 = 排台树(树.nodes, 尺, 规格, 树.连线们);
    const 位置 = { x: 原.pos.N21.x - 183, y: 原.pos.N21.y + 3 };
    const 拖后 = 树.nodes.map(n => ['N16', 'N22'].includes(n.号) ? { ...n, 独立摆放: 位置 } : n);
    const 排 = 排台树(拖后, 尺, 规格, 树.连线们);
    assert.deepEqual(排.pos, { ...原.pos, N16: 位置, N22: 位置 });
  }
});

test('两张并行母卡共用四个直接子节点，横竖排都只出现一组、一条汇合线，每卡各有同层加号', () => {
  const 母们 = ['N1', 'N6'], 子们 = ['N2', 'N3', 'N4', 'N5'];
  const 图 = 台树({ ...后台树([...母们.map((id, i) => 节(id, null, i, { 并行母组: '策划' })),
    ...子们.map((id, i) => 节(id, 'N1', i)), 节('N7', 'N2')]),
    连线们: [...母们.flatMap(从 => 子们.map(到 => ({ 从, 到 }))), { 从: 'N2', 到: 'N7' }] });
  const 范围 = 左加范围(图);
  for (const id of 子们) assert.deepEqual(范围(id), { 母们, 子们 });
  assert.deepEqual(范围('N6'), { 母们: [], 子们: 母们 });
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 }, 轴 = 方向 === '横' ? 'y' : 'x';
    const 排 = 排台树(图.nodes, 尺, 规格, 图.连线们);
    assert.equal(排.树框们.length, 1);
    assert.deepEqual(排.组们[0].们, 母们);
    assert.deepEqual(排.组加号们.map(x => x.节点).sort(), [...母们, ...子们, 'N7'].sort());
    assert.equal(new Set(Object.values(排.pos).map(p => [p.x, p.y].join(','))).size, 7);
    const 共享 = 排.线们.filter(l => Number.isFinite(l.汇合));
    assert.equal(共享.length, 8);
    assert.equal(new Set(共享.map(l => 排.pos[l.从][轴] + l.汇合)).size, 1);
    for (const 母 of 母们) {
      assert.deepEqual(连下面(图.nodes, 母), [母]);
      assert.equal(后面几个Of(图.nodes).get(母), 5);
      const 收 = 收起树(图, new Set([母]));
      assert.deepEqual(收.nodes.map(n => n.node_id), 母们);
      assert.equal(排台树(收.nodes, 尺, 规格, 收.连线们).树框们.length, 1);
    }
  }
});

test('777 → N1 有空位时按卡片中心直连，移动过的卡优先用保存的位置', () => {
  const 原 = 后台树([节('N1'), 节('N21', null, 1, { 名字: '777', 独立摆放: {} })]);
  const 树 = 台树({ ...原, 连线们: [{ 从: 'N21', 到: 'N1' }] });
  const 规格 = { ...台树规格, 方向: '横', 顶: 326 };
  const 前卡 = 树.nodes.find(n => n.号 === 'N21');
  assert.equal(前卡.可接入, false);
  for (const 源高 of [88, 74]) {
    const 本高 = n => n.号 === 'N21' ? 源高 : 88;
    const 尺 = { 宽: () => 200, 高: n => 本高(n) + (n.号 === 'N1' ? 120 : 0), 本高 };
    const { pos } = 排台树(树.nodes, 尺, 规格, 树.连线们);
    assert.equal(pos.N1.y, 326);
    assert.equal(pos.N21.y + 源高 / 2, pos.N1.y + 44);
    assert.equal(pos.N21.x + 200 + 72, pos.N1.x);
  }
  const 移动 = { x: -480, y: 192 };
  const 拖过 = 树.nodes.map(n => n === 前卡 ? { ...n, 独立摆放: 移动 } : n);
  assert.deepEqual(排台树(拖过, 尺, 规格, 树.连线们).pos.N21, 移动);
});

test('接入入口依据完整连线判断，收起目标也不会把已连上的卡当成独立分支', () => {
  const 原 = 后台树([节('N1'), 节('N3', 'N1'), 节('N17', null, 1, { 独立摆放: {} }), 节('N18', 'N17')]);
  const 树 = 台树({ ...原, 连线们: [{ 从: 'N1', 到: 'N3' }, { 从: 'N17', 到: 'N18' }, { 从: 'N17', 到: 'N3' }] });
  const 可接入 = 图 => 图.nodes.find(n => n.号 === 'N17').可接入;
  assert.equal(可接入(收起树(树, new Set(['N1']))), false);
  assert.equal(可接入(台树({ ...树, 连线们: 树.连线们.slice(0, 2) })), true);
});

test('Antigravity 卡用短名显示旧的默认名，保留自定义名称', () => {
  const 原图 = 后台树([
    节('N1', null, 0, { 类型: 'antigravity', 名字: 'Google Antigravity' }),
    节('N2', null, 1, { 类型: 'antigravity', 名字: 'Google Antigravity 文档研究' }),
  ]);
  const { nodes } = 台树(原图);
  assert.deepEqual(nodes.map(n => n.类型显示), ['Antigravity', 'Antigravity']);
  assert.deepEqual(nodes.map(n => n.名字显示), ['Antigravity', 'Google Antigravity 文档研究']);
  assert.equal(原图.节点们.N1.名字, 'Google Antigravity');
});

test('后台的 { 根们, 节点们 } 折成显示树：一种卡、一条带（描述、状态），渲染器不自己画线', () => {
  const t = 例();
  assert.deepEqual(t.根们, ['N1', 'N5']);
  assert.deepEqual(t.roots, ['N1', 'N2', 'N4', 'N3', 'N5'], '渲染器认的 roots 是全部卡，照树的先后');
  const n3 = t.nodes.find(n => n.node_id === 'N3');
  assert.deepEqual([n3.种类, n3.类型, n3.大师, n3.上一层, n3.带们[0].一行, n3.带们[0].状态], ['node', '专家', '建模大师', 'N1', '做N3', 'idle']);
  assert.ok(t.nodes.every(n => !n.children.length && n.parent === null));
  assert.equal(类型字['claude-code'], 'Claude Code');
  assert.equal(类型字.普通, 'agent');
  assert.equal(台树(后台树([节('N1', null, 0, { 类型: 'plan' })])).nodes[0].类型, '普通', 'plan 不再是一种类型（11-22 晚）');
});

test('状态只照后台给的五个字（段二 2.7）折成状态带；认不出的按没开始；认不出的类型按普通；上一层不在图上的当根', () => {
  const 五 = ['没开始', '在做', '等你', '停了', '交了'];
  const 折 = 台树(后台树(五.map((状态, i) => 节('N' + (i + 1), null, i, { 状态 }))));
  assert.deepEqual(折.nodes.map(n => n.带们[0].状态), ['idle', 'run', 'ask', 'stop', 'done']);
  assert.deepEqual(折.nodes.map(n => n.节点状态), 五, '渲染器照它写第二行右边的状态字');
  const raw = { ...后台树([节('N1', null, 0, { 会话: 's1', 状态: '在做' }), 节('N2', 'N9', 0, { 类型: '乱写', 状态: '等节点' }), 节('N3', null, 1, { 状态: '乱写' })]),
    总管: { 编号: 'N1', 会话: 's1', 状态: '在做' } };
  const t = 台树(raw);
  assert.equal(t.nodes[0].带们[0].状态, 'run');
  assert.equal(t.nodes[1].状态, '等节点', '段五加回：它放的一件交给了第一个节点、还没回');
  assert.equal(t.nodes[1].带们[0].状态, 'wait');
  assert.equal(t.nodes[1].等谁, 'N1', '等的是 树.总管（最上面一排第一个节点），卡上写「等 N1」');
  assert.equal(t.nodes[2].状态, '没开始', '认不出的按没开始');
  assert.equal(t.总管.编号, 'N1', '树.总管 照原样带着，收件箱贴在它下面');
  assert.equal(t.nodes[1].类型, '普通');
  assert.deepEqual(t.根们, ['N1', 'N2', 'N3']);
  assert.deepEqual(台树(t).nodes.map(n => n.node_id), ['N1', 'N2', 'N3'], '折过的再折一次不变');
  assert.equal(台树(t).nodes[1].等谁, 'N1');
});

test('层次：每个节点后面的照序排，根们照序排；连下面带上整棵子树', () => {
  const { 根们, 下 } = 层次(例().nodes);
  assert.deepEqual(根们.map(n => n.node_id), ['N1', 'N5']);
  assert.deepEqual(下.get('N1').map(n => n.node_id), ['N2', 'N3']);
  assert.deepEqual(连下面(例().nodes, 'N2'), ['N2', 'N4']);
  assert.deepEqual(连下面(例().nodes, 'N1'), ['N1', 'N2', 'N4', 'N3']);
});

test('排图：根们在最上面一排并排；后面的在下一排、照序从左往右；父对着下一排居中；同一深度的卡在同一排', () => {
  const { 顶, 左, 列缝, 层距, 根缝, 加号缝, 加号边 } = 台树规格, 留 = 加号缝 + 加号边;
  const 果 = 排台树(例().nodes, 尺);
  const { pos } = 果;
  assert.equal(pos.N1.y, 顶);
  assert.equal(pos.N5.y, 顶, '几个根在同一排');
  assert.equal(pos.N2.y, 顶 + 86 + 层距);
  assert.equal(pos.N4.y, 顶 + 2 * (86 + 层距));
  assert.ok(pos.N2.x < pos.N3.x, '序 0 的在左');

  assert.equal(pos.N3.x - (pos.N2.x + 200), 列缝, '两张相邻卡的列缝能容下并行入口');
  assert.equal(pos.N1.x + 100, Math.round((pos.N2.x + pos.N3.x + 200) / 2), '父对着下面那一排居中');
  assert.equal(pos.N2.x, 左);
  assert.equal(pos.N5.x, 左 + (2 * 200 + 列缝 + 留) + 根缝, '第二棵树与第一棵树的控件保持间距');
  assert.equal(pos.N4.x, pos.N2.x, '只有一个后面的：上下对齐');
});

test('两棵分支默认排开，叠放时保留两棵分支的坐标、后代和连线', () => {
  const 图 = 台树(后台树([
    节('N1'), 节('N2', 'N1'), 节('N3', null, 1, { 独立摆放: {} }), 节('N4', 'N3'), 节('N5', null, 2, { 独立摆放: {} }),
  ])).nodes;
  for (const 方向 of ['竖', '横']) {
    const 规格 = { ...台树规格, 方向 }, 自动 = 排台树(图, 尺, 规格);
    const 主 = 排台树(图.slice(0, 2), 尺, 规格);
    assert.deepEqual(自动.pos.N1, 主.pos.N1);
    assert.deepEqual(自动.pos.N2, 主.pos.N2);
    assert.ok(方向 === '竖' ? 自动.pos.N3.x > 主.界.x1 : 自动.pos.N3.y > 主.界.y1);
    const 放了 = 排台树(图.map(n => n.号 === 'N3' ? { ...n, 独立摆放: 主.pos.N1 } : n), 尺, 规格);
    assert.deepEqual(放了.pos.N1, 主.pos.N1);
    assert.deepEqual(放了.pos.N3, 主.pos.N1);
    assert.deepEqual(放了.pos.N4, 主.pos.N2);
    assert.deepEqual(放了.pos.N5, 自动.pos.N5);
    assert.deepEqual(放了.线们.map(l => [l.从, l.到]), [['N1', 'N2'], ['N3', 'N4']]);
  }
});

test('线：每个父到它后面的一根竖着的直角线，在两排正中拐弯', () => {
  const 果 = 排台树(例().nodes, 尺);
  assert.deepEqual(果.线们.map(l => [l.从, l.到, l.竖]).sort(), [['N1', 'N2', true], ['N1', 'N3', true], ['N2', 'N4', true]]);
  assert.ok(果.线们.every(l => l.折距 === 台树规格.层距 / 2));
  assert.deepEqual(果.框们, [], '没有区框（渲染器靠有框们认出这是宿主排的）');
});

test('母节点加号横排在左，竖排在上，均不与其他节点重叠', () => {
  for (const 方向 of ['竖', '横']) {
    const 果 = 排台树(例().nodes, 尺, { ...台树规格, 方向 });
    const 边 = 台树规格.加号边;
    assert.equal(果.前加号们.length, 5);
    for (const 加 of 果.前加号们) {
      const 卡 = 果.pos[加.节点];
      if (方向 === '横') {
        assert.equal(加.x + 边 + 前加号边距, 卡.x);
        assert.equal(加.y + 边 / 2, 卡.y + 86 / 2);
      } else {
        assert.equal(加.y + 边 + 6, 卡.y);
        assert.equal(加.x + 边 / 2, 卡.x + 200 / 2);
      }
      for (const { x, y } of Object.values(果.pos)) {
        assert.ok(加.x + 边 <= x || x + 200 <= 加.x || 加.y + 边 <= y || y + 86 <= 加.y);
      }
    }
  }
  const 空 = 排台树([], 尺);
  assert.deepEqual(空.前加号们, []);
  assert.deepEqual(空.pos, {});
  assert.deepEqual(空.组们, []);
});

test('组们（拖放用）：根们一组，每个有后面的节点一组，带着那一排的上下沿和左右范围', () => {
  const 果 = 排台树(例().nodes, 尺);
  const 组 = Object.fromEntries(果.组们.map(g => [String(g.上一层), g]));
  assert.deepEqual(组.null.们, ['N1', 'N5']);
  assert.deepEqual(组.N1.们, ['N2', 'N3']);
  assert.deepEqual([组.N1.x0, 组.N1.x1, 组.N1.y, 组.N1.h], [果.pos.N2.x, 果.pos.N3.x + 200, 果.pos.N2.y, 86]);
  assert.equal(组.N3, undefined, '没有后面的不成组');
});

test('柔和工作台只放宽缝，连线关系不变', () => {
  const 普通 = 排台树(例().nodes, 尺), 柔和 = 排台树(例().nodes, 尺, 柔和台树规格);
  assert.deepEqual(柔和.线们.map(l => [l.从, l.到]), 普通.线们.map(l => [l.从, l.到]));
  assert.ok(柔和.pos.N3.x - 柔和.pos.N2.x > 普通.pos.N3.x - 普通.pos.N2.x);
});

test('待定的分工方案（段二）：方案里的节点按接在的位置画成灰的，排在同一层真节点后面；再折一次不重复', () => {
  const raw = { ...后台树([节('N1'), 节('N2', 'N1')]), 方案们: [{ 号: 'F1', 提的: 'N1', 节点们: [
    { 键: 'a', 名字: '美术', 类型: 'codex', 描述: '重做模型' }, { 键: 'b', 名字: 'boss', 类型: '普通', 接在: 'a' }, { 键: 'c', 名字: '炮塔', 类型: '专家', 大师: '建模', 接在: 'N2' }] }] };
  const t = 台树(raw);
  const 灰 = t.nodes.filter(n => n.灰);
  assert.deepEqual(灰.map(n => [n.node_id, n.上一层, n.方案, n.键]), [
    [方案节点号('F1', 'a'), 'N1', 'F1', 'a'], [方案节点号('F1', 'b'), 方案节点号('F1', 'a'), 'F1', 'b'], [方案节点号('F1', 'c'), 'N2', 'F1', 'c']]);
  assert.equal(灰[0].带们[0].一行, '重做模型');
  assert.equal(台树(t).nodes.length, t.nodes.length, '折过的再折一次不重复');
  const 果 = 排台树(t.nodes, 尺);
  assert.ok(果.pos[方案节点号('F1', 'a')].x > 果.pos.N2.x, '灰的排在同一层真节点后面');
  assert.equal(果.pos[方案节点号('F1', 'b')].y, 果.pos[方案节点号('F1', 'c')].y, '同一深度同一排');
});

test('方案里改已有节点（11-25）：带「改」的项不画新灰卡，被改的那张写改完的样子、标待改；方案没了再折一次恢复原样', () => {
  const raw = { ...后台树([节('N1'), 节('N2', 'N1')]), 方案们: [{ 号: 'F2', 提的: 'N1', 节点们: [
    { 键: 'g', 改: 'N2', 名字: '说书人', 类型: '专家', 大师: 'spark', 描述: '讲世界观' }, { 键: 'h', 名字: '关卡', 类型: '普通', 接在: 'g' }] }] };
  const t = 台树(raw);
  assert.deepEqual(t.nodes.filter(n => n.灰).map(n => [n.键, n.上一层]), [['h', 'N2']], '只画新建的那张；接在改的那项＝接在被改的节点后面');
  const 改 = t.nodes.find(n => n.node_id === 'N2');
  assert.deepEqual([改.待改, 改.名字, 改.类型, 改.大师, 改.带们[0].一行, 节点叫法(改)], ['F2', '说书人', '专家', 'spark', '讲世界观', 'spark']);
  assert.equal(台树(t).nodes.length, t.nodes.length, '再折一次不重复');
  assert.equal(台树(t).nodes.find(n => n.node_id === 'N2').名字, '说书人', '方案还在：再折一次还是待改');
  const 回 = 台树({ ...t, 方案们: [] }).nodes.find(n => n.node_id === 'N2');
  assert.deepEqual([回.待改, 回.名字, 回.类型, 回.大师], [undefined, 节('N2', 'N1').名字 || '', '普通', ''], '方案取消：恢复原样');
});

test('横排（工具条上切）：根们在最左边一列竖着排，每棵树从左往右；父对着右边那一列居中；线右边出左边进', () => {
  const 规格 = { ...台树规格, 方向: '横' };
  const 果 = 排台树(例().nodes, 尺, 规格);
  const { pos } = 果;
  assert.equal(果.方向, '横');
  assert.equal(pos.N1.x, pos.N5.x, '几个根在同一列');
  assert.ok(pos.N5.y > pos.N1.y, '第二棵树在第一棵下面');
  assert.equal(pos.N2.x, pos.N1.x + 200 + 72, '后面的在右边一列');
  assert.ok(pos.N2.y < pos.N3.y, '序 0 的在上');
  assert.equal(pos.N1.y + 43, Math.round((pos.N2.y + pos.N3.y + 86) / 2), '父对着右边那一列居中');
  assert.ok(果.线们.every(l => !l.竖 && l.折距 === 36));
  const 组 = Object.fromEntries(果.组们.map(g => [String(g.上一层), g]));
  assert.deepEqual([组.N1.交起, 组.N1.深起], [pos.N2.y, pos.N2.x]);
});

test('卡顶叫法：agent、plan、自定义节点只写它那一类的名字（11-30）、Codex、Claude Code', () => {
  assert.deepEqual([{ 类型: '普通' }, { 类型: '专家', 大师: 'plan' }, { 类型: '专家', 大师: '建模大师' }, { 类型: 'codex' }, { 类型: 'claude-code' }].map(n => 节点叫法(n)),
    ['agent', 'plan', '建模大师', 'Codex', 'Claude Code']);
});

test('卡下面贴东西（总管的收件箱）：竖排同一层顶对齐，下一层让开', () => {
  const t = 台树(后台树([节('N1'), 节('N2', null, 1), 节('N3', 'N2')]));
  const 尺 = { 宽: () => 200, 高: n => n.node_id === 'N2' ? 88 + 120 : 88, 本高: () => 88 };
  const 果 = 排台树(t.nodes, 尺, 台树规格);
  assert.equal(果.pos.N1.y, 果.pos.N2.y, '同一层顶对得上');
  assert.ok(果.pos.N3.y >= 果.pos.N2.y + 88 + 120, '下一层在收件箱下面');
  // 11-27：线从卡下边出，分叉横线落在收件箱下面、两排正中，不从收件箱里横穿。
  const 线 = 果.线们.find(l => l.到 === 'N3'), 横 = 果.pos.N2.y + 88 + 线.折距;
  assert.ok(横 > 果.pos.N2.y + 88 + 120, '分叉在收件箱下面');
  assert.equal(横, Math.round((果.pos.N2.y + 88 + 120 + 果.pos.N3.y) / 2), '在两排正中');
});

test('横排：第一个节点卡下面贴着收件箱，卡还是按本身的高对着后面那一张居中（线不拐），下一棵树在收件箱下面', () => {
  const t = 台树(后台树([节('N1'), 节('N2', 'N1'), 节('N3', null, 1)]));
  const 尺 = { 宽: () => 200, 高: n => n.node_id === 'N1' ? 88 + 120 : 88, 本高: () => 88 };
  const 果 = 排台树(t.nodes, 尺, { ...台树规格, 方向: '横' });
  assert.equal(果.pos.N1.y, 果.pos.N2.y, '只有一个后面的：上下对齐、线是直的');
  assert.ok(果.pos.N3.y >= 果.pos.N1.y + 88 + 120, '下一棵树让开收件箱');
});

test('父卡对着后面那张卡对齐，后面那张自己还接着节点（带加号）也一样；横排竖排都是', () => {
  const t = 台树(后台树([节('N1'), 节('N2', 'N1'), 节('N3', 'N2'), 节('N4', 'N2', 1)]));
  const 尺 = { 宽: () => 200, 高: n => n.node_id === 'N1' ? 88 + 120 : 88, 本高: () => 88 };
  const 横 = 排台树(t.nodes, 尺, { ...台树规格, 方向: '横' });
  assert.equal(横.pos.N1.y, 横.pos.N2.y, '横排：N1 和 N2 上下对齐');
  const 竖 = 排台树(t.nodes, { 宽: () => 200, 高: () => 88 }, 台树规格);
  assert.equal(竖.pos.N1.x, 竖.pos.N2.x, '竖排：N1 和 N2 左右对齐');
});

test('每张卡各自有并行加号，横排向下、竖排向右，根卡与挪动过的卡也一样', () => {
  const nodes = 例().nodes.map(n => n.号 === 'N2' ? { ...n, 卡片偏移: { x: 7, y: -4 } } : n);
  const { 加号缝, 加号边 } = 台树规格;
  for (const 方向 of ['横', '竖']) {
    const 果 = 排台树(nodes, 尺, { ...台树规格, 方向 });
    const 按 = new Map(果.组加号们.map(加 => [加.节点, 加]));
    assert.equal(按.size, nodes.length);
    for (const { node_id: 号 } of nodes) {
      const { x, y } = 果.pos[号];
      assert.equal(按.get(号).x, x + (方向 === '横' ? (200 - 加号边) / 2 : 200 + 加号缝));
      assert.equal(按.get(号).y, y + (方向 === '横' ? 86 + 加号缝 : (86 - 加号边) / 2));
    }
  }
});

test('贴紧排（11-26）：兄弟只和前面那些在同一层真正占着的地方让开，不被后面几列铺开的树撑远；该让的照样让开', () => {
  // 横排：N1 后面接 N2（没有后面的）、N3；N3 → N5 → 四个（N6…N9，N7 后面再接两个）。
  const 们 = [节('N1'), 节('N2', 'N1', 0), 节('N3', 'N1', 1), 节('N5', 'N3'),
    节('N6', 'N5', 0), 节('N7', 'N5', 1), 节('N8', 'N5', 2), 节('N9', 'N5', 3), 节('N10', 'N7', 0), 节('N11', 'N7', 1)];
  const 规格 = { ...台树规格, 方向: '横' }, 缝 = 规格.行缝 ?? 16, { 加号缝, 加号边 } = 规格;
  const { pos, 组加号们 } = 排台树(台树(后台树(们)).nodes, 尺, 规格);
  assert.equal(pos.N3.y - (pos.N2.y + 86), 缝, 'N2 贴着 N3 上面，不让到 N6 上面去');
  assert.ok(pos.N6.y < pos.N2.y, 'N3 后面的树在后面几列往上铺，越过 N2 的高度也没关系（不在同一列）');
  assert.equal(pos.N8.y - (pos.N7.y + 86), 缝, 'N8 贴着 N7 下面，不让到 N11 下面去');
  assert.ok(pos.N11.y + 86 > pos.N8.y, 'N7 后面那两个往下铺到 N8 那一高度，N8 也不用让');
  const 撞 = (a, b) => pos[a].x === pos[b].x && pos[a].y < pos[b].y + 86 && pos[b].y < pos[a].y + 86;
  const 号们 = 们.map(n => n.编号);
  for (const a of 号们) for (const b of 号们) if (a < b) assert.ok(!撞(a, b), `${a} 和 ${b} 不重叠`);
  for (const 加 of 组加号们) for (const b of 号们)
    assert.ok(!(加.x >= pos[b].x && 加.x < pos[b].x + 200 && 加.y < pos[b].y + 86 && pos[b].y < 加.y + 加号边), `${加.节点} 的并行加号不压在 ${b} 上`);
  const 加7 = 组加号们.find(加 => 加.节点 === 'N11');
  assert.ok(加7.y >= pos.N11.y + 86 + 加号缝 - 1, 'N7 那一排末尾的加号照样留着地方');
});

test('方案里删的一项（11-26）：不画新灰卡；那张真卡连后面整片画成待删、最上面那张记待删根；方案没了再折一次就是原样', () => {
  const 树 = { 根们: ['N1'], 节点们: {
    N1: { 编号: 'N1', 类型: '普通', 名字: '总', 上一层: null, 序: 0, 状态: '交了' },
    N2: { 编号: 'N2', 类型: '普通', 名字: '美术', 描述: '画图', 上一层: 'N1', 序: 0, 状态: '没开始' },
    N3: { 编号: 'N3', 类型: '普通', 名字: '贴图', 上一层: 'N2', 序: 0, 状态: '没开始' },
    N4: { 编号: 'N4', 类型: '普通', 名字: '关卡', 上一层: 'N1', 序: 1, 状态: '没开始' } },
    方案们: [{ 号: 7, 提的: 'N1', 节点们: [{ 键: '删:N2', 删: 'N2', 名字: '美术' }, { 键: '新1', 名字: '音效', 类型: '普通', 描述: '配音' }] }] };
  const 折 = 台树(树), 卡 = id => 折.nodes.find(n => n.node_id === id);
  assert.deepEqual(折.nodes.filter(n => n.灰).map(n => n.名字), ['音效'], '删的项不画新卡');
  assert.deepEqual(['N1', 'N2', 'N3', 'N4'].map(id => 卡(id).待删 ?? null), [null, '7', '7', null], 'N2 和接在它后面的 N3 待删');
  assert.equal(卡('N2').待删根, true); assert.equal(卡('N3').待删根, undefined);
  assert.equal(卡('N2').名字, '美术', '只加标记不改字');
  const 再折 = 台树({ ...折, 方案们: [] }), 回 = id => 再折.nodes.find(n => n.node_id === id);
  assert.deepEqual(['N2', 'N3'].map(id => [回(id).待删, 回(id).待删根]), [[undefined, undefined], [undefined, undefined]], '方案取消后恢复');
  assert.equal(再折.nodes.some(n => n.灰), false);
});

test('方案里新建的灰卡写后台发好的编号（11-26「标号与节点高度固定」）；旧方案没号就空着', () => {
  const 树 = { 根们: ['N1'], 节点们: { N1: { 编号: 'N1', 类型: '普通', 名字: '总', 上一层: null, 序: 0, 状态: '交了' } },
    方案们: [{ 号: 3, 提的: 'N1', 节点们: [{ 键: '地图', 编号: 'N15', 名字: '地图', 类型: '普通' }, { 键: '怪', 名字: '怪', 类型: '普通', 接在: '地图' }] }] };
  const 灰 = 台树(树).nodes.filter(n => n.灰);
  assert.deepEqual(灰.map(n => [n.键, n.号]), [['地图', 'N15'], ['怪', '']]);
  assert.equal(台树(台树(树)).nodes.find(n => n.键 === '地图').号, 'N15', '再折一次照旧');
});

test('收起（11-28）：收起的卡后面整棵不画（连后面的后面），卡自己留着；后面几个照整棵数', () => {
  const t = 例();
  assert.deepEqual([...后面几个Of(t.nodes)], [['N2', 1], ['N1', 3]]);
  const 收 = 收起树(t, new Set(['N1']));
  assert.deepEqual(收.nodes.map(n => n.node_id), ['N1', 'N5']);
  assert.deepEqual(收.roots, ['N1', 'N5']);
  assert.deepEqual(收起树(t, new Set(['N2'])).nodes.map(n => n.node_id).sort(), ['N1', 'N2', 'N3', 'N5']);
  assert.equal(收起树(t, new Set()), t, '没收起就是原来那份');
  assert.equal(收起树(t, new Set(['N4'])), t, '收起没有后面的卡不变');
});
