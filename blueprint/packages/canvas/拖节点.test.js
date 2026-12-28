import test from 'node:test';
import assert from 'node:assert/strict';
import { 台树, 排台树, 台树规格, 收起树 } from './台树.js';
import { 创建拖节点, 命中接入, 虚座位, 拖动范围, 拖动释放计划 } from './拖节点.js';
import { 独立空位, 拖动空位Of, 折线占位 } from './独立摆放.js';
import { 局部排图 } from './局部排版.js';

const 尺 = { 宽: () => 200, 高: () => 86 };
const 节 = (编号, 上一层 = null, 序 = 0) => ({ 编号, 类型: '普通', 名字: 编号, 描述: '', 上一层, 序, 下一层们: [], 状态: '没开始', 会话: null });
// N1 后面 N2、N3；N2 后面 N4；另一个根 N5。
const vis = 台树({ 根们: ['N1', 'N5'], 节点们: Object.fromEntries([节('N1'), 节('N2', 'N1', 0), 节('N3', 'N1', 1), 节('N4', 'N2'), 节('N5', null, 1)].map(n => [n.编号, n])) }).nodes;
const 果 = 排台树(vis, 尺);
const 场 = 拖的 => ({ 果, 尺, 拖的, vis, 规格: 台树规格 });
const 中 = id => ({ x: 果.pos[id].x + 100, y: 果.pos[id].y + 43 });

// 排版测试只读取动作参数，四边测试单独核对命中的卡和边。
function 落点(点, 场) {
  const 落 = 命中接入(点, 场);
  if (!落 || 落.回原位) return null;
  const { 边, 命中卡, 同层目标, 同层侧, ...动作 } = 落;
  return 动作;
}
const 出口 = (果, id, 距 = 6) => {
  const p = 果.pos[id];
  return 果.方向 === '横' ? { x: p.x + 200 + 距, y: p.y + 43 } : { x: p.x + 100, y: p.y + 86 + 距 };
};
const 入口 = (果, id, 距 = 6) => {
  const p = 果.pos[id];
  return 果.方向 === '横' ? { x: p.x - 距, y: p.y + 43 } : { x: p.x + 100, y: p.y - 距 };
};

test('卡片正文四个方向都可识别，后代作为无效落点仍返回边标', () => {
  const { x, y } = 果.pos.N2;
  for (const [边, dx, dy] of [['left', 55, 43], ['right', 145, 43], ['top', 100, 24], ['bottom', 100, 62]]) {
    assert.deepEqual(命中接入({ x: x + dx, y: y + dy }, 场('N1')), { 命中卡: 'N2', 边, 回原位: true });
    const 落 = 命中接入({ x: x + dx, y: y + dy }, 场('N5'));
    assert.equal(落.命中卡, 'N2');
    assert.equal(落.边, 边);
  }
  assert.equal(命中接入({ x: x - 300, y: y - 300 }, 场('N1')), null);
});

test('横竖排的源卡跟手，边标留在目标，松手只提交最后一个落点', t => {
  class 元素 extends EventTarget {
    children = [];
    style = {};
    dataset = {};
    类 = new Set();
    classList = {
      add: (...们) => 们.forEach(名 => this.类.add(名)),
      remove: (...们) => 们.forEach(名 => this.类.delete(名)),
      toggle: (名, 开) => 开 ? this.类.add(名) : this.类.delete(名),
      contains: 名 => this.类.has(名),
    };
    get firstElementChild() { return this.children[0]; }
    get isConnected() { return !!this.parentNode; }
    appendChild(el) { this.children.push(el); el.parentNode = this; }
    prepend(el) { this.appendChild(el); }
    remove() {
      if (!this.parentNode) return;
      this.parentNode.children = this.parentNode.children.filter(el => el !== this);
      this.parentNode = null;
    }
    querySelector() { return null; }
    querySelectorAll() { return this.children.filter(el => el.dataset.brick); }
    closest(selector) { return selector === '.nbrick' && this.dataset.brick ? this : null; }
    getBoundingClientRect() { return this.位置 ?? { left: 0, top: 0 }; }
    setAttribute() {}
    hasPointerCapture() { return false; }
  }
  let 下一帧;
  const 窗口 = new EventTarget();
  const 环境 = {
    document: { createElement: () => new 元素() },
    window: 窗口,
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: 回调 => { 下一帧 = 回调; return 1; },
    cancelAnimationFrame: () => { 下一帧 = null; },
  };
  const 发指针 = (发往, 类型, x, y) => 发往.dispatchEvent(Object.assign(new Event(类型), {
    clientX: x, clientY: y, pointerId: 1, button: 0, buttons: 1,
  }));
  for (const [键, 值] of Object.entries(环境)) {
    const 旧 = Object.getOwnPropertyDescriptor(globalThis, 键);
    Object.defineProperty(globalThis, 键, { value: 值, configurable: true });
    t.after(() => { if (旧) Object.defineProperty(globalThis, 键, 旧); else delete globalThis[键]; });
  }
  const 全图 = 台树({ nodes: vis, 直连编辑: true });
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 }, 排 = 局部排图(全图.nodes, 尺, 规格, 全图.连线们, null, { 全图 });
    const 舞台 = new 元素(), 源卡 = new 元素();
    // 根节点拖向自己的后代也会识别边，只有合法的接入才写后台。
    let { x: 源x, y: 源y } = 排.pos.N1;
    源卡.dataset.brick = 'N1';
    源卡.位置 = { left: 源x, top: 源y };
    舞台.appendChild(源卡);
    const 提交 = [];
    const 控制 = 创建拖节点({ stage: 舞台, 规格: () => 规格, 挪: (id, 落) => 提交.push([id, 落]) });
    try {
      控制.摆({ 果: 排, 尺, vis: 全图.nodes, 全图 });
      const 抓起 = () => {
        const 按下 = new Event('pointerdown');
        Object.defineProperty(按下, 'target', { value: 源卡 });
        舞台.dispatchEvent(Object.assign(按下, { clientX: 源x + 100, clientY: 源y + 43, button: 0, pointerId: 1 }));
      };
      const { x, y } = 排.pos.N2;
      const 边标 = () => 舞台.children.find(el => el.className === 'bpc-drop-edge');
      抓起();
      发指针(窗口, 'pointermove', x + 100, y + 24);
      下一帧();
      assert.deepEqual(边标().dataset, { node: 'N2', edge: 'top' });
      发指针(窗口, 'pointerup', x + 100, y + 24);
      assert.equal(提交.length, 0);

      ({ x: 源x, y: 源y } = 排.pos.N5);
      源卡.dataset.brick = 'N5';
      源卡.位置 = { left: 源x, top: 源y };
      控制.摆({ 果: 排, 尺, vis: 全图.nodes, 全图 });
      抓起();
      发指针(窗口, 'pointermove', x + 100, y + 24);
      下一帧();
      发指针(窗口, 'pointermove', -400, -400);
      下一帧();
      assert.equal(边标(), undefined);
      assert.ok(!舞台.children.some(el => el.className === 'bpc-insert-slot'));
      发指针(窗口, 'pointerup', -400, -400);
      assert.equal(提交.length, 0);
      assert.equal(源卡.style.translate, '');

      抓起();
      for (const [边, dx, dy] of [['left', 55, 43], ['top', 100, 24], ['right', 145, 43], ['bottom', 100, 62]]) {
        发指针(窗口, 'pointermove', x + dx, y + dy);
        下一帧();
        assert.equal(舞台.children.find(el => el.className === 'bpc-drop-edge')?.dataset.edge, 边);
        assert.ok(舞台.classList.contains('bpc-dragging'));
        assert.equal(源卡.style.translate, `${x + dx - 源x - 100}px ${y + dy - 源y - 43}px`);
        assert.equal(提交.length, 0);
        assert.ok(!舞台.children.some(el => el.className === 'bpc-insert-slot'));
      }
      发指针(窗口, 'pointerup', x + 100, y + 62);
      assert.ok(!舞台.classList.contains('bpc-dragging'));
      assert.ok(舞台.classList.contains('bpc-drop-pending'));
      assert.equal(提交.length, 1);
      const [[id, 落]] = 提交;
      assert.equal(id, 'N5');
      assert.equal(落.关系落点.目标, 'N2');
      assert.equal(落.关系落点.方向, 方向 === '横' ? '并排后' : '下游');
    } finally {
      控制.清理();
      assert.ok(!舞台.classList.contains('bpc-drop-pending'));
    }
  }
});

test('松手只提交已显示的同一个节点、同一条边和同一落点', () => {
  const 改线 = { 命中: 'N48', 边: 'right', 落: { 关系落点: { 目标: 'N48', 方向: '下游' } } };
  const 并排 = { 命中: 'N40', 边: 'top', 落: { 位置: { x: 120, y: 60 } } };
  for (const 方案 of [改线, 并排]) {
    assert.strictEqual(拖动释放计划(方案, structuredClone(方案)), 方案);
    assert.equal(拖动释放计划(方案, null), null);
    assert.equal(拖动释放计划(null, 方案), null);
    assert.equal(拖动释放计划(方案, { ...方案, 落: null }), null);
    assert.equal(拖动释放计划(方案, { ...方案, 边: 'left' }), null);
    assert.equal(拖动释放计划(方案, { ...方案, 命中: 'N51' }), null);
  }
  assert.equal(拖动释放计划(并排, { ...并排, 落: { 位置: { x: 120, y: 61 } } }), null);
});

test('带后代的卡能接到已有子节点的出线侧，共享子树仍留在原组', () => {
  const 全图 = 台树({ nodes: [
    { node_id: 'N1' }, { node_id: 'N2', 上一层: 'N1' }, { node_id: 'N3', 上一层: 'N2' },
    { node_id: 'N4', 上一层: 'N1', 并行母组: '美术' }, { node_id: 'N5', 上一层: 'N1', 并行母组: '美术' },
    { node_id: 'N6', 上一层: 'N4' }, { node_id: 'N7' }, { node_id: 'N8', 上一层: 'N7' },
    { node_id: 'N4.1', 上一层: 'N4', 队员: true },
  ], 连线们: [
    { 从: 'N1', 到: 'N2' }, { 从: 'N2', 到: 'N3' }, { 从: 'N1', 到: 'N4' }, { 从: 'N1', 到: 'N5' },
    { 从: 'N4', 到: 'N6' }, { 从: 'N5', 到: 'N6' }, { 从: 'N7', 到: 'N8' },
  ] });
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 }, 横 = 方向 === '横', vis = 全图.nodes;
    const 果 = 排台树(vis, 尺, 规格, 全图.连线们);
    const 场 = 拖的 => ({ 果, vis, 全图, 拖的, 尺, 规格, 单卡: true });
    const { x, y } = 果.pos.N7;
    assert.deepEqual([...拖动范围(场('N2')).随支], ['N2', 'N3']);
    assert.deepEqual([...拖动范围(场('N4')).随支], ['N4']);
    assert.deepEqual([...拖动范围(场('N4')).分支], ['N4', 'N4.1']);
    const 点 = 横 ? { x: x + 205, y: y + 43 } : { x: x + 100, y: y + 91 };
    const 落 = 落点(点, 场('N2'));
    assert.deepEqual(落, { 上一层: 'N7' });
    assert.deepEqual([...虚座位(落, 场('N2')).同行落位.keys()], ['N2', 'N3']);
    assert.deepEqual([...虚座位({ 上一层: 'N7' }, 场('N4')).同行落位.keys()], ['N4', 'N4.1']);
  }
});

test('分支接到本树另一张卡的出线侧，只有队员的目标也能接入', () => {
  const 全图 = 台树({ nodes: [
    { node_id: 'N0' }, { node_id: 'N1', 上一层: 'N0' },
    { node_id: 'N8', 上一层: 'N0' }, { node_id: 'N11', 上一层: 'N8' },
    { node_id: 'N9', 上一层: 'N1' }, { node_id: 'N9.2', 上一层: 'N9', 队员: true },
  ] });
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 }, 横 = 方向 === '横', vis = 全图.nodes;
    const 果 = 排台树(vis, 尺, 规格, 全图.连线们);
    const 场 = { 果, 尺, 拖的: 'N8', vis, 全图, 规格 };
    const 落 = 落点(出口(果, 'N9'), 场);
    assert.deepEqual(落, { 上一层: 'N9' });
    const 位 = 虚座位(落, 场);
    assert.equal(位.根, 'N0');
    assert.deepEqual([...位.同行落位.keys()], ['N8', 'N11']);
    assert.ok(位.图线.some(l => l.从 === 'N9' && l.到 === 'N8'));
    assert.equal(落点(出口(果, 'N11'), 场), null, '本支的下游不能成为目标');
  }
});

test('整组避让使用卡片占位，同一组的空白仍可放卡，并且保留组内距离', () => {
  const 移动 = [{ x: 0, y: 0, w: 40, h: 30 }, { x: 100, y: 0, w: 40, h: 30 }];
  const 障碍 = [{ x: 54, y: 0, w: 32, h: 30 }, { x: 134, y: 40, w: 40, h: 30 }];
  const 找空位 = 拖动空位Of(移动, 障碍);
  assert.deepEqual(找空位(0, 0), { x: 0, y: 0 });
  assert.deepEqual(找空位(14, 0), { x: 6, y: 0 });
  assert.equal(找空位(14, 0, 7), null);
  const 放 = 找空位(34, 16);
  for (const a of 移动) for (const b of 障碍) {
    const x = a.x + 放.x, y = a.y + 放.y;
    assert.ok(x + a.w + 8 <= b.x || b.x + b.w + 8 <= x || y + a.h + 8 <= b.y || b.y + b.h + 8 <= y);
  }
});

test('整组避让折线贴边和圆角，折线围出的空白仍可放卡', () => {
  const 线 = 折线占位('M0,0 H70 Q80,0 80,10 V90');
  assert.deepEqual(线, [{ x: 0, y: 0, w: 70, h: 0 }, { x: 70, y: 0, w: 10, h: 10 }, { x: 80, y: 10, w: 0, h: 80 }]);
  const 找 = 拖动空位Of([{ x: 0, y: 0, w: 20, h: 20 }], 线);
  assert.deepEqual(找(26, 24), { x: 26, y: 24 });
  assert.deepEqual(找(26, -10), { x: 26, y: -28 });
});

test('在没有母节点的卡片入口侧松手时，横竖排都把现有卡放到上一层', () => {
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 }, 横 = 方向 === '横';
    const 果 = 排台树(vis, 尺, 规格), 场 = { 果, 尺, 拖的: 'N3', vis, 规格 };
    const { x, y } = 果.pos.N5;
    const 命中 = 命中接入(入口(果, 'N5'), 场);
    assert.equal(命中.命中卡, 'N5');
    assert.equal(命中.边, 横 ? 'left' : 'top');
    const 落 = 落点(入口(果, 'N5'), 场);
    assert.deepEqual(落, { 插在前面: 'N5', 原母: null });
    const 位 = 虚座位(落, 场);
    assert.ok(横 ? 位.x + 200 < x : 位.y + 86 < y);
    assert.ok(位.图线.some(l => l.从 === 'N3' && l.到 === 'N5'));
    assert.ok(!位.让.some(n => n.id === 'N5'));
  }
});

test('从并行母组拖到另一位母节点入口时，目标保持原位并预览新的一层', () => {
  const 全图 = 台树({ nodes: [
    { node_id: 'N15', 并行母组: '制作', 独立摆放: { x: 150, y: 180 } },
    { node_id: 'N18', 并行母组: '制作' },
    { node_id: 'N17', 上一层: 'N15' }, { node_id: 'N0', 上一层: 'N15' },
  ] });
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 }, 横 = 方向 === '横', vis = 全图.nodes;
    const 果 = 排台树(vis, 尺, 规格, 全图.连线们);
    for (const [拖的, 目标] of [['N15', 'N18'], ['N18', 'N15']]) {
      const 场 = { 果, 尺, 拖的, vis, 全图, 规格 };
      const { x, y } = 果.pos[目标];
      const 落 = 命中接入(入口(果, 目标), 场);
      assert.equal(落.插在前面, 目标);
      const 位 = 虚座位(落, 场);
      assert.deepEqual(位.图线.filter(l => l.从 === 拖的).map(l => l.到), [目标]);
      assert.ok(!位.让.some(n => n.id === 目标));
      assert.ok(横 ? 位.x + 200 < x : 位.y + 86 < y);
      assert.equal(位.根位置们[0]?.编号, 拖的);
    }
  }
});

test('两层之间认最近的接入口，靠近上游出口是接入，靠近下游入口是升母', () => {
  const 全图 = 台树({ nodes: [{ node_id: 'N0' }, { node_id: 'N1', 上一层: 'N0' }, { node_id: 'N16' }] });
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 }, 横 = 方向 === '横', vis = 全图.nodes;
    const 果 = 排台树(vis, 尺, 规格, 全图.连线们), 场 = { 果, 尺, 拖的: 'N16', vis, 全图, 规格 };
    const a = 果.pos.N0, b = 果.pos.N1;
    const 落到 = p => 落点(p, 场);
    assert.deepEqual(落到(横 ? { x: a.x + 206, y: a.y + 43 } : { x: a.x + 100, y: a.y + 92 }), { 上一层: 'N0' });
    const 母位 = 落到(横 ? { x: b.x - 6, y: b.y + 43 } : { x: b.x + 100, y: b.y - 6 });
    assert.equal(母位.插在前面, 'N1');
    assert.equal(母位.并行目标, 'N0');
  }
});

test('N16 从 N1 左侧接入成为 N0 的并行母节点，预览同时连向 N1 的兄弟节点', () => {
  const 全图 = 台树({ nodes: [
    { node_id: 'N0' }, ...['N1', 'N2', 'N3', 'N4'].map(node_id => ({ node_id, 上一层: 'N0' })),
    { node_id: 'N11', 上一层: 'N1' }, { node_id: 'N16', 独立摆放: { x: -360, y: -340 } },
  ] });
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 }, 横 = 方向 === '横', vis = 全图.nodes;
    const 果 = 排台树(vis, 尺, 规格, 全图.连线们), 场 = { 果, 尺, 拖的: 'N16', vis, 全图, 规格 };
    const { x, y } = 果.pos.N1;
    const 点 = 横 ? { x: x - 8, y: y + 43 } : { x: x + 100, y: y - 8 };
    const 落 = 落点(点, 场);
    assert.equal(落.插在前面, 'N1');
    assert.equal(落.并行目标, 'N0');
    const 位 = 虚座位(落, 场);
    assert.ok(横 ? 位.x + 200 < x : 位.y + 86 < y);
    assert.deepEqual(位.图线.filter(l => l.从 === 'N16').map(l => l.到), ['N1', 'N2', 'N3', 'N4']);
  }
});

test('折叠的母节点仍可从出线侧接入，正文只显示四条边', () => {
  const 全图 = 台树({ nodes: vis });
  const 收起们 = new Set(['N2']);
  const 折后 = 收起树(全图, 收起们);
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 };
    const 果 = 排台树(折后.nodes, 尺, 规格, 全图.连线们);
    const 场 = { 果, 尺, 拖的: 'N5', vis: 折后.nodes, 全图, 收起们, 规格 };
    const { x, y } = 果.pos.N2;
    const 落 = 落点(出口(果, 'N2'), 场);
    assert.deepEqual(落, { 上一层: 'N2' });
    assert.ok(虚座位(落, 场)?.有接线);
    assert.equal(命中接入({ x: x + 100, y: y + 43 }, 场).命中卡, 'N2');
  }
});

test('根 Agent 只有队员时按单卡插入，队员随行且仍属于它', () => {
  const 全图 = 台树({ nodes: [
    { node_id: 'N1' }, { node_id: 'N1.1', 上一层: 'N1', 队员: true },
    { node_id: 'N1.2', 上一层: 'N1.1', 队员: true },
    { node_id: 'N2' }, { node_id: 'N3', 上一层: 'N2' },
  ] });
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 }, vis = 全图.nodes;
    const 果 = 排台树(vis, 尺, 规格, 全图.连线们), 场 = { 果, 尺, vis, 全图, 规格, 拖的: 'N1' };
    assert.deepEqual([...拖动范围(场).随支], ['N1']);
    for (const 点 of [入口(果, 'N2'), 入口(果, 'N3'), 出口(果, 'N3')]) {
      const 落 = 命中接入(点, 场);
      assert.ok(落 && !落.回原位);
      const 位 = 虚座位(落, 场);
      assert.deepEqual([...位.同行落位.keys()], ['N1', 'N1.1', 'N1.2']);
    }
    const 收起们 = new Set(['N1']), 收后 = 收起树(全图, 收起们);
    const 收后场 = { ...场, vis: 收后.nodes, 果: 排台树(收后.nodes, 尺, 规格, 全图.连线们), 收起们 };
    assert.equal(落点(出口(收后场.果, 'N3'), 收后场).上一层, 'N3');
  }
});

test('树内节点按关系排位，横竖排都忽略旧偏移，只沿用独立单卡的旧坐标', () => {
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 };
    const 原 = 排台树(vis, 尺, 规格);
    const 新 = 排台树(vis.map(n => ['N1', 'N2', 'N5'].includes(n.node_id) ? { ...n, 卡片偏移: { x: -90, y: 32 } } : n), 尺, 规格);
    const [dx, dy] = 方向 === '横' ? [-90, 32] : [32, -90];
    for (const [id, p] of Object.entries(原.pos)) {
      assert.deepEqual(新.pos[id], id === 'N5' ? { x: p.x + dx, y: p.y + dy } : p);
    }
    assert.deepEqual(新.连线们, 原.连线们);
    const 框 = 新.树框们.find(x => x.根 === 'N1');
    assert.ok(框.x < 新.pos.N1.x && 框.y < 新.pos.N1.y);
    const 单卡场 = { 果: 原, 尺, 拖的: 'N3', vis, 规格, 单卡: true };
    assert.equal(落点({ x: -1600, y: -1600 }, 单卡场), null);
    assert.deepEqual(落点(出口(原, 'N5'), 单卡场), { 上一层: 'N5' });
  }
});

test('四条边各自固定一个动作，卡片正文也识别落点', () => {
  for (const 方向 of ['横', '竖']) {
    const 排 = 排台树(vis, 尺, { ...台树规格, 方向 });
    const 横 = 方向 === '横', 场 = { 果: 排, 尺, 拖的: 'N5', vis };
    const p = 排.pos.N2;
    const 前 = 横 ? { x: p.x + 100, y: p.y + 5 } : { x: p.x + 5, y: p.y + 43 };
    const 后 = 横 ? { x: p.x + 100, y: p.y + 81 } : { x: p.x + 195, y: p.y + 43 };
    assert.deepEqual(命中接入(前, 场), { 并行目标: 'N2', 命中卡: 'N2', 边: 横 ? 'top' : 'left', 并行侧: '前' });
    assert.deepEqual(命中接入(后, 场), { 并行目标: 'N2', 命中卡: 'N2', 边: 横 ? 'bottom' : 'right', 并行侧: '后' });
    const 叶卡 = 排.pos.N3;
    const 叶卡旁 = 横 ? { x: 叶卡.x + 100, y: 叶卡.y + 5 } : { x: 叶卡.x + 5, y: 叶卡.y + 43 };
    assert.deepEqual(落点(叶卡旁, 场), { 上一层: 'N1', 序: 1 });
    assert.deepEqual(命中接入(出口(排, 'N2'), 场), { 上一层: 'N2', 命中卡: 'N2', 边: 横 ? 'right' : 'bottom' });
    assert.deepEqual(命中接入(入口(排, 'N2'), 场), { 插在前面: 'N2', 并行目标: 'N1', 命中卡: 'N2', 边: 横 ? 'left' : 'top' });
    const 根旁 = 横 ? { x: 排.pos.N1.x + 100, y: 排.pos.N1.y + 5 } : { x: 排.pos.N1.x + 5, y: 排.pos.N1.y + 43 };
    assert.deepEqual(落点(根旁, 场), { 并行目标: 'N1', 并行侧: '前' });
    assert.deepEqual(落点({ x: p.x + 100, y: p.y + 43 }, 场), 横 ? { 上一层: 'N2' } : { 并行目标: 'N2', 并行侧: '后' });
  }
});

test('独立卡落在已有母节点组的侧边时，按所指一侧加入并共享子节点', () => {
  const 全图 = 台树({
    nodes: [
      { node_id: 'N17', 并行母组: '母组' }, { node_id: 'N1', 并行母组: '母组', 序: 1 },
      { node_id: 'N3', 上一层: 'N17' }, { node_id: 'N8', 上一层: 'N17', 序: 1 },
      { node_id: 'N18', 序: 2, 独立摆放: { x: -450, y: -350 } }, { node_id: 'N19', 序: 3 },
    ],
    连线们: ['N17', 'N1'].flatMap(从 => ['N3', 'N8'].map(到 => ({ 从, 到 }))),
  });
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 }, 横 = 方向 === '横';
    const 收起们 = new Set(['N17']);
    const { nodes: vis } = 收起树(全图, 收起们);
    const 果 = 排台树(vis, 尺, 规格, 全图.连线们);
    const 场 = { 果, vis, 全图, 拖的: 'N18', 尺, 规格, 收起们 };
    const { x, y } = 果.pos.N17;
    const 前 = 横 ? { x: x + 100, y: y + 4 } : { x: x + 4, y: y + 43 };
    const 首位 = 命中接入(前, 场);
    assert.deepEqual(首位, { 命中卡: 'N17', 边: 横 ? 'top' : 'left', 并行目标: 'N17', 并行侧: '前' });
    const { x: 末X, y: 末Y } = 果.pos.N1;
    const 后 = 横 ? { x: 末X + 100, y: 末Y + 82 } : { x: 末X + 196, y: 末Y + 43 };
    const 末位 = 命中接入(后, 场);
    assert.deepEqual(末位, { 命中卡: 'N1', 边: 横 ? 'bottom' : 'right', 并行目标: 'N1', 并行侧: '后' });
    for (const 落 of [首位, 末位]) assert.deepEqual(虚座位(落, 场).图线.filter(l => l.从 === 'N18').map(l => l.到), ['N3', 'N8']);
    const 空根 = 果.pos.N19;
    const 空根旁 = 横 ? { x: 空根.x + 100, y: 空根.y + 4 } : { x: 空根.x + 4, y: 空根.y + 43 };
    assert.deepEqual(落点(空根旁, 场), { 根旁: '前' }, '两张独立叶卡只并排摆放');
  }
});

test('树内子卡可贴着母组卡片的一侧加入，较宽的间隙中央没有落点', () => {
  const 母们 = ['N5', 'N17', 'N18', 'N1', 'N2'], 子们 = ['N0', 'N3', 'N8'];
  const 全图 = 台树({
    nodes: [
      ...母们.map((node_id, 序) => ({ node_id, 序, 并行母组: '主树' })),
      ...子们.map((node_id, 序) => ({ node_id, 序, 上一层: 'N17' })),
      { node_id: 'N9', 序: 5, 并行母组: '另一棵树' },
      { node_id: 'N10', 序: 6, 并行母组: '另一棵树' },
      { node_id: 'N11', 上一层: 'N9' },
    ],
    连线们: [...母们.flatMap(从 => 子们.map(到 => ({ 从, 到 }))), { 从: 'N9', 到: 'N11' }, { 从: 'N10', 到: 'N11' }],
  });
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向, 行缝: 74, 列缝: 74 }, 横 = 方向 === '横', vis = 全图.nodes;
    const 果 = 排台树(vis, 尺, 规格, 全图.连线们);
    const 场 = { 果, vis, 全图, 拖的: 'N0', 尺, 规格 };
    const 入口边 = 横 ? 'top' : 'left', 出口边 = 横 ? 'bottom' : 'right';
    const 边点 = (id, 前) => {
      const { x, y } = 果.pos[id];
      return 横 ? { x: x + 100, y: y + (前 ? 4 : 82) } : { x: x + (前 ? 4 : 196), y: y + 43 };
    };
    const { x, y } = 果.pos.N17, 后 = 果.pos.N18;
    const 空白 = 横 ? { x: x + 100, y: (y + 86 + 后.y) / 2 } : { x: (x + 200 + 后.x) / 2, y: y + 43 };
    assert.equal(命中接入(空白, 场), null);
    const 贴前卡 = 横 ? { x: x + 100, y: y + 90 } : { x: x + 204, y: y + 43 };
    const 贴后卡 = 横 ? { x: 后.x + 100, y: 后.y - 4 } : { x: 后.x - 4, y: 后.y + 43 };
    assert.deepEqual(命中接入(贴前卡, 场), { 命中卡: 'N17', 边: 出口边, 并行目标: 'N17', 并行侧: '后' });
    const 插入 = 命中接入(贴后卡, 场);
    assert.deepEqual(插入, { 命中卡: 'N18', 边: 入口边, 并行目标: 'N18', 并行侧: '前' });
    assert.deepEqual(虚座位(插入, 场).图线.filter(l => l.从 === 'N0').map(l => l.到), ['N3', 'N8']);
    assert.deepEqual(命中接入(边点('N5', true), 场),
      { 命中卡: 'N5', 边: 入口边, 并行目标: 'N5', 并行侧: '前' });
    assert.deepEqual(命中接入(边点('N2', false), 场),
      { 命中卡: 'N2', 边: 出口边, 并行目标: 'N2', 并行侧: '后' });
    const 从首换到尾 = 命中接入(边点('N2', false), { ...场, 拖的: 'N5' });
    assert.deepEqual(从首换到尾, { 命中卡: 'N2', 边: 出口边, 上一层: null, 序: 4, 同层目标: 'N2', 同层侧: '后' });
    const 跨组 = { ...场, 拖的: 'N9' };
    const 落 = 命中接入(边点('N5', true), 跨组);
    assert.deepEqual(落, { 命中卡: 'N5', 边: 入口边, 并行目标: 'N5', 并行侧: '前' });
    const 位 = 虚座位(落, 跨组);
    assert.deepEqual([...位.同行落位.keys()], ['N9'], '原母组的共享子节点留在原处');
    assert.deepEqual(位.图线.filter(l => l.从 === 'N9').map(l => l.到), 子们);
    assert.ok(位.图线.some(l => l.从 === 'N10' && l.到 === 'N11'));
  }
});

test('333 对准 N9 的出线口即可接入，斜着经过或隔一整层没有落点', () => {
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 }, 横 = 方向 === '横';
    const vis = 台树({ nodes: [
      { node_id: 'N1' }, { node_id: 'N8', 上一层: 'N1' }, { node_id: 'N9', 上一层: 'N1', 序: 1 },
      { node_id: 'N16', 名字: '333', 独立摆放: { x: -713, y: -513 } },
    ] }).nodes;
    const 果 = 排台树(vis, 尺, 规格), 场 = { 果, 尺, 拖的: 'N16', vis, 规格 };
    const 间距 = 26;
    const 后方 = (距, 偏 = 6) => 横
      ? { x: 果.pos.N9.x + 200 + 距, y: 果.pos.N9.y + 43 + 偏 }
      : { x: 果.pos.N9.x + 100 + 偏, y: 果.pos.N9.y + 86 + 距 };
    for (const 距 of [间距, 10, 0, -10]) {
      const 落 = 落点(后方(距), 场);
      assert.deepEqual(落, { 上一层: 'N9' });
      const 位 = 虚座位(落, 场);
      assert.equal(位.根, 'N1');
      assert.ok(位.有接线);
    }
    for (const 点 of [后方(间距, 横 ? 90 : 210), 后方(横 ? 72 : 56)]) {
      assert.equal(落点(点, 场), null);
    }
  }
});

test('已有并行动作的预览连到所有直接子节点，保留原根的位置', () => {
  const 子们 = ['N8', 'N1', 'N2', 'N3'];
  const 全图 = 台树({ nodes: [
    { node_id: 'N0' }, ...子们.map((node_id, 序) => ({ node_id, 序, 上一层: 'N0' })),
    { node_id: 'N9', 上一层: 'N1' },
    { node_id: 'N13', 名字: '111', 序: 1, 独立摆放: { x: -640, y: -400 } },
  ] });
  for (const 方向 of ['横', '竖']) {
    const 横 = 方向 === '横', 规格 = { ...台树规格, 方向 }, vis = 全图.nodes;
    const 果 = 排台树(vis, 尺, 规格, 全图.连线们), 场 = { 果, 尺, 拖的: 'N13', vis, 规格, 全图 };
    const 落 = { 并行目标: 'N0', 并行侧: '后' };
    const 位 = 虚座位(落, 场);
    assert.ok(!位.让.some(r => r.id === 'N0'));
    if (横) { assert.equal(位.x, 果.pos.N0.x); assert.ok(位.y > 果.pos.N0.y + 86); }
    else { assert.equal(位.y, 果.pos.N0.y); assert.ok(位.x > 果.pos.N0.x + 200); }
    const 另一侧 = { 并行目标: 'N0', 并行侧: '前' };
    assert.deepEqual(另一侧, { 并行目标: 'N0', 并行侧: '前' });
    const 前位 = 虚座位(另一侧, 场);
    assert.ok(横 ? 前位.y + 86 < 果.pos.N0.y : 前位.x + 200 < 果.pos.N0.x);
    assert.ok(!前位.让.some(r => r.id === 'N0'));
    assert.deepEqual(位.图线.filter(l => l.从 === 'N13').map(l => l.到), 子们);
  }
});

test('整支并行的预览包括双方新增的共享连线', () => {
  const 全图 = 台树({ nodes: [
    { node_id: 'N17' }, { node_id: 'N0', 上一层: 'N17' }, { node_id: 'N1', 上一层: 'N0' },
    { node_id: 'N8', 上一层: 'N0' }, { node_id: 'N3', 上一层: 'N0' }, { node_id: 'N13', 上一层: 'N0' },
    { node_id: 'N9', 上一层: 'N1' }, { node_id: 'N11', 上一层: 'N1' },
  ] });
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 }, 横 = 方向 === '横', vis = 全图.nodes;
    const 果 = 排台树(vis, 尺, 规格, 全图.连线们);
    const 场 = { 果, 尺, 拖的: 'N1', vis, 全图, 规格 };
    const p = 果.pos.N0;
    const 落 = { 并行目标: 'N0', 并行侧: '前' };
    const 位 = 虚座位(落, 场);
    assert.ok(横 ? 位.y + 86 < p.y + (位.让.find(n => n.id === 'N0')?.dy ?? 0)
      : 位.x + 200 < p.x + (位.让.find(n => n.id === 'N0')?.dx ?? 0));
    const 共享 = ['N8', 'N3', 'N13', 'N9', 'N11'].sort();
    for (const 母 of ['N0', 'N1']) assert.deepEqual(位.图线.filter(l => l.从 === 母).map(l => l.到).sort(), 共享);
    assert.ok(位.图线.some(l => l.从 === 'N17' && l.到 === 'N1'));
  }
});

test('母卡已自由移位，单卡仍在它的实际位置旁并行，清掉自己原来的偏移', () => {
  const 全图 = 台树({ nodes: [
    { node_id: 'N0', 卡片偏移: { x: -179, y: 145 } }, { node_id: 'N1', 上一层: 'N0' },
    { node_id: 'N13', 序: 1, 卡片偏移: { x: 195, y: -83 } },
  ] });
  for (const 方向 of ['横', '竖']) {
    const 横 = 方向 === '横', 规格 = { ...台树规格, 方向 }, vis = 全图.nodes;
    const 果 = 排台树(vis, 尺, 规格, 全图.连线们), 场 = { 果, 规格, 尺, 拖的: 'N13', vis, 全图, 单卡: true };
    const { x, y } = 果.pos.N0;
    const 落 = { 并行目标: 'N0', 并行侧: '后' };
    const 位 = 虚座位(落, 场);
    assert.equal(横 ? 位.x : 位.y, 横 ? x : y);
    assert.ok(横 ? 位.y > y + 86 : 位.x > x + 200);
    assert.ok(!位.让.some(r => r.id === 'N0'));
  }
});

test('原先接在 N0 下的单卡可以直接拖成并行，保留其余子节点且不连自己', () => {
  const 全图 = 台树({ nodes: [
    { node_id: 'N0' }, { node_id: 'N1', 上一层: 'N0' }, { node_id: 'N13', 上一层: 'N0', 序: 1 },
  ] });
  const 规格 = { ...台树规格, 方向: '横' }, vis = 全图.nodes, 果 = 排台树(vis, 尺, 规格, 全图.连线们);
  const 场 = { 果, 尺, 拖的: 'N13', vis, 规格, 全图 };
  const 落 = 落点(入口(果, 'N1'), 场);
  assert.deepEqual(落, { 插在前面: 'N1', 并行目标: 'N0' });
  const 位 = 虚座位(落, 场);
  assert.deepEqual(位.图线.filter(l => l.从 === 'N13').map(l => l.到), ['N1']);
  assert.ok(!位.让.some(r => r.id === 'N0'));
});

test('并行接入收起的中间节点时，预览包括上级和展开后的直属子节点', () => {
  const 全图 = 台树({ nodes: vis }), 收起们 = new Set(['N2']), 收 = 收起树(全图, 收起们);
  const 规格 = { ...台树规格, 方向: '横' }, 排 = 排台树(收.nodes, 尺, 规格, 全图.连线们);
  const 场 = { 果: 排, 尺, 拖的: 'N5', vis: 收.nodes, 规格, 全图, 收起们 };
  const 落 = { 并行目标: 'N2', 并行侧: '前' };
  const 位 = 虚座位(落, 场);
  assert.deepEqual(位.展开, ['N2']);
  assert.ok(位.图线.some(l => l.从 === 'N1' && l.到 === 'N5'));
  assert.ok(位.图线.some(l => l.从 === 'N5' && l.到 === 'N4'));
});

test('不能落到自己和自己后面的卡上；落回原位不算挪', () => {
  assert.equal(落点(中('N4'), 场('N2')), null);
  assert.equal(落点(中('N2'), 场('N2')), null);
  assert.equal(落点({ x: 中('N4').x, y: 果.pos.N4.y + 86 + 8 }, 场('N2')), null, '自己后面的卡后面也不行');
});

test('指到同级卡的两端可换顺序，未改变次序则返回空落点', () => {
  const 左边 = { x: 果.pos.N2.x + 6, y: 果.pos.N2.y + 40 };
  assert.deepEqual(落点(左边, 场('N3')), { 上一层: 'N1', 序: 0 });
  const 右边 = { x: 果.pos.N3.x + 198, y: 果.pos.N3.y + 40 };
  assert.equal(落点(右边, 场('N3')), null, 'N3 本来就在最后');
  assert.deepEqual(落点(右边, 场('N2')), { 上一层: 'N1', 序: 1 });
});

test('自动排版用网格寻找相邻空位，并可放到图纸原点以外', () => {
  const 形 = { x0: -8, y0: 0, x1: 96, y1: 48 }, 障碍 = [{ x: 24, y: 48, w: 96, h: 48 }];
  assert.deepEqual(独立空位({ x: -69, y: -26 }, 形, 障碍), { x: -72, y: -24 });
  assert.deepEqual(独立空位({ x: 47, y: 50 }, 形, 障碍), { x: 48, y: 120 });
});

test('前置链和主树共框，但框内空白既不接入也不拆出节点', () => {
  const nodes = [
    { node_id: 'N1', 序: 2 }, { node_id: 'N3', 上一层: 'N1' },
    { node_id: 'N17', 名字: '222', 独立摆放: { x: -570, y: -420 } },
    { node_id: 'N19', 名字: '555', 独立摆放: { x: -923, y: -420 } },
    { node_id: 'N21', 名字: '777', 独立摆放: { x: -242, y: 88 } },
    { node_id: 'N16', 名字: '333', 序: 3 }, { node_id: 'N22', 名字: '888', 序: 4, 独立摆放: {} },
  ];
  const 连线们 = [{ 从: 'N1', 到: 'N3' }, { 从: 'N17', 到: 'N3' }, { 从: 'N19', 到: 'N17' }, { 从: 'N21', 到: 'N1' }];
  const 全图 = 台树({ nodes, 连线们 });
  assert.deepEqual(全图.nodes.filter(n => n.可接入).map(n => n.node_id), ['N1', 'N16', 'N22']);
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 };
    const vis = 全图.nodes, 果 = 排台树(vis, 尺, 规格, 连线们);
    const 场 = 拖的 => ({ 果, 尺, 拖的, vis, 规格, 全图 });
    const 折叠 = 排台树(收起树(全图, new Set(['N1'])).nodes, 尺, 规格, 连线们);
    for (const 排 of [果, 折叠]) {
      assert.deepEqual(排.树框们.map(b => b.根).sort(), ['N1', 'N16', 'N22']);
      for (const id of ['N17', 'N19', 'N21']) assert.equal(排.归属.get(id), 'N1');
    }
    const 空白 = { x: -421, y: -149 };
    const 框 = 果.树框们.find(b => b.根 === 'N1');
    assert.ok(框.x < 空白.x && 空白.x < 框.x + 框.w && 框.y < 空白.y && 空白.y < 框.y + 框.h);
    for (const id of ['N16', 'N22']) assert.equal(落点(空白, 场(id)), null);
    const 前置旁 = 出口(果, 'N17');
    assert.deepEqual(落点(前置旁, 场('N16')), { 上一层: 'N17' }, '对齐旧前置卡的出线侧可以接入');
    const 接入 = 落点(出口(果, 'N3'), 场('N16'));
    assert.equal(接入.上一层, 'N3');
    const 接后 = 台树({ nodes: nodes.map(n => n.node_id === 'N16' ? { ...n, ...接入 } : n),
      连线们: [...连线们, { 从: 接入.上一层, 到: 'N16' }] });
    const 接后图 = 排台树(接后.nodes, 尺, 规格, 接后.连线们);
    assert.equal(落点(空白, { ...场('N16'), vis: 接后.nodes, 果: 接后图, 全图: 接后 }), null);
  }
});

test('333 和 888 对称，整层间距可并排，靠近接入时目标留在原地', () => {
  for (const 方向 of ['横', '竖']) for (const 拖的 of ['N16', 'N22']) {
    const 规格 = { ...台树规格, 方向 }, 横 = 方向 === '横';
    const vis = 台树({ nodes: [{ node_id: 'N16', 名字: '333' }, { node_id: 'N22', 名字: '888', 序: 1, 独立摆放: {} }] }).nodes;
    const 果 = 排台树(vis, 尺, 规格), 场 = { 果, 尺, 拖的, vis, 规格 };
    const 上 = 拖的 === 'N16' ? 'N22' : 'N16', 目标 = 果.pos[上];
    const 中 = { x: 目标.x + 100, y: 目标.y + 43 };
    const 后 = 横 ? { x: 中.x + 272, y: 中.y } : { x: 中.x, y: 中.y + 142 };
    const 外 = 落点(后, 场);
    assert.equal(外, null);
    assert.equal(虚座位(外, 场), null);
    const 内 = 落点(横 ? { x: 目标.x + 201, y: 中.y } : { x: 中.x, y: 目标.y + 87 }, 场);
    assert.deepEqual(内, { 上一层: 上 });
    const 座 = 虚座位(内, 场);
    assert.ok(座.图线.some(l => l.从 === 上 && l.到 === 拖的));
    assert.equal(座.根, 上);
    assert.deepEqual([座.x, 座.y], [后.x - 100, 后.y - 43]);
    assert.ok(!座.让.some(r => r.id === 上));
    const 搬 = 落点({ x: 中.x + 1200, y: 中.y + 800 }, 场);
    assert.equal(搬, null);
  }
});

test('拖到同一组中任一根卡都有预览，拖出共享的子卡只带走自己的分支', () => {
  const 全图 = 台树({ nodes: [
    { node_id: 'N1', 并行母组: '策划' }, { node_id: 'N2', 并行母组: '策划' },
    { node_id: 'N3', 上一层: 'N1' }, { node_id: 'N4', 名字: '333' },
  ], 连线们: [{ 从: 'N1', 到: 'N3' }, { 从: 'N2', 到: 'N3' }] });
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 }, vis = 全图.nodes;
    const 果 = 排台树(vis, 尺, 规格, 全图.连线们);
    const 场 = 拖的 => ({ 果, 尺, 拖的, vis, 规格, 全图 });
    const 到 = id => 出口(果, id);
    for (const 号 of ['N1', 'N2']) {
      assert.deepEqual(落点(到(号), 场('N4')), { 上一层: 号 });
      const 接入 = 虚座位(落点(到(号), 场('N4')), 场('N4'));
      const 入线 = 接入.图线.filter(l => l.到 === 'N4');
      assert.equal(入线.length, 2);
      assert.ok(入线.every(l => Number.isFinite(l.汇合)));
      const 收起们 = new Set(['N1', 'N2']), 收 = 收起树(全图, 收起们);
      const 收后 = { ...场('N4'), 收起们, vis: 收.nodes, 果: 排台树(收.nodes, 尺, 规格, 全图.连线们) };
      const 松手 = 虚座位({ 上一层: 号 }, 收后);
      assert.equal(松手.图线.filter(l => l.到 === 'N4').length, 2);
      assert.equal(方向 === '横' ? 松手.y - 收后.果.pos.N1.y : 松手.x - 收后.果.pos.N1.x,
        方向 === '横' ? 接入.y - 果.pos.N1.y : 接入.x - 果.pos.N1.x);
      const 位 = 虚座位(落点(到('N4'), 场(号)), 场(号));
      assert.ok(位.有接线 && Number.isFinite(位.x) && Number.isFinite(位.y));
    }
    assert.equal(落点({ x: -27, y: -17 }, 场('N3')), null);
  }
});

test('按拆掉旧前置线后的结果验环，同时禁止接到自己的后代', () => {
  const 连接 = [...果.连线们, { 从: 'N5', 到: 'N1' }];
  const 排 = 排台树(vis, 尺, 台树规格, 连接);
  const 到 = id => 出口(排, id);
  for (const 号 of ['N1', 'N2', 'N4']) assert.deepEqual(落点(到(号), { ...场('N5'), 果: 排 }), { 上一层: 号, 断开前置: true });
  const 保留旧边 = 排台树(vis, 尺, 台树规格, [...果.连线们, { 从: 'N2', 到: 'N5' }]);
  assert.equal(落点(出口(保留旧边, 'N5'), { ...场('N2'), 果: 保留旧边 }), null, '仍存在的 N2 → N5 会成环');
  assert.equal(落点(出口(果, 'N2'), 场('N1')), null, '不会把母卡接到自己的孩子后面');
});

test('拖进收起的树，虚框提前算入隐藏的同级卡片，松手展开后位置一致', () => {
  const 全图 = 台树({ nodes: vis }), 收起们 = new Set(['N1', 'N2']);
  const 收起 = 收起树(全图, 收起们), 展开 = 收起树(全图, new Set(['N2']));
  for (const 方向 of ['横', '竖']) {
    const 规格 = { ...台树规格, 方向 };
    const 果 = 排台树(收起.nodes, 尺, 规格, 全图.连线们);
    const 座 = 虚座位({ 上一层: 'N1' }, { 果, 尺, 拖的: 'N5', vis: 收起.nodes, 规格, 全图, 收起们 });
    const 排 = 排台树(展开.nodes.map(n => {
      if (n.node_id === 'N5') return { ...n, 上一层: 'N1', 序: 2 };
      if (n.node_id === 'N1') return { ...n, 独立摆放: 果.pos.N1 };
      return n;
    }), 尺, 规格);
    assert.deepEqual({ x: 座.x, y: 座.y }, 排.pos.N5);
    assert.ok(!排.pos.N4, '其它折叠状态不受影响');
  }
});

test('方案里的灰节点拖不动，也不能落到它上面、不算进排位', () => {
  const 有方案 = 台树({ 根们: ['N1', 'N5'], 方案们: [{ 号: 'F1', 提的: 'N1', 节点们: [{ 键: 'a', 名字: '灰', 类型: '普通' }] }],
    节点们: Object.fromEntries([节('N1'), 节('N2', 'N1', 0), 节('N3', 'N1', 1), 节('N4', 'N2'), 节('N5', null, 1)].map(n => [n.编号, n])) }).nodes;
  const 果2 = 排台树(有方案, 尺), 场2 = 拖的 => ({ 果: 果2, 尺, 拖的, vis: 有方案, 规格: 台树规格 });
  const 灰id = '方案:F1:a', 灰中 = { x: 果2.pos[灰id].x + 100, y: 果2.pos[灰id].y + 43 };
  assert.equal(落点(灰中, 场2(灰id)), null);
  assert.notDeepEqual(落点(灰中, 场2('N5')), { 上一层: 灰id });
  const 右边 = { x: 果2.pos.N3.x + 198, y: 果2.pos.N3.y + 40 };
  assert.deepEqual(落点(右边, 场2('N2')), { 上一层: 'N1', 序: 1 }, '灰的不算进序');
});

test('横排按同级卡的上下位置换序', () => {
  const 规格 = { ...台树规格, 方向: '横' };
  const 果3 = 排台树(vis, 尺, 规格), 场3 = 拖的 => ({ 果: 果3, 尺, 拖的, vis, 规格 });
  const 上面 = { x: 果3.pos.N2.x + 100, y: 果3.pos.N2.y + 8 };
  assert.deepEqual(落点(上面, 场3('N3')), { 上一层: 'N1', 序: 0 });
});

test('虚座位：插进一排就坐在原来第序张的位置，那张和后面的（连同它们后面的节点）让开一个位子', () => {
  const 步 = 果.pos.N3.x - 果.pos.N2.x;
  const 座 = 虚座位({ 上一层: 'N1', 序: 0 }, 场('N3'));
  assert.deepEqual({ x: 座.x, y: 座.y, w: 座.w, h: 座.h }, { x: 果.pos.N2.x, y: 果.pos.N2.y, w: 200, h: 86 });
  assert.deepEqual(座.让.map(r => r.id).sort(), ['N2', 'N4'], 'N2 和它后面的 N4 一起让');
  assert.ok(座.让.every(r => r.dx === 步 && r.dy === 0));
});

test('虚座位：接到卡后面，它后面有节点就坐在那一排最后，没有就坐在它正后面一层', () => {
  const { 层距 } = 台树规格;
  const 有 = 虚座位({ 上一层: 'N1' }, 场('N5'));
  const 让 = 有.让.find(r => r.id === 'N3');
  assert.equal(有.x, 果.pos.N3.x + 让.dx + (果.pos.N3.x - 果.pos.N2.x));
  assert.equal(有.y, 果.pos.N2.y);
  assert.deepEqual(有.目标根位置, { 编号: 'N1', ...果.pos.N1 });
  const 没 = 虚座位({ 上一层: 'N5' }, 场('N3'));
  assert.deepEqual({ x: 没.x, y: 没.y }, { x: 果.pos.N5.x, y: 果.pos.N5.y + 86 + 层距 });
  assert.equal(虚座位(null, 场('N3')), null);
});

test('虚座位：同一排里换位置，原来的位子合上，虚座位坐在换过去的地方', () => {
  const 座 = 虚座位({ 上一层: 'N1', 序: 1 }, 场('N2'));
  const 步 = 果.pos.N3.x - 果.pos.N2.x;
  assert.equal(座.x, 果.pos.N3.x, 'N2 挪到最后：坐在 N3 合上以后的后面');
  assert.ok(座.让.some(r => r.id === 'N3' && r.dx === -步), 'N3 往前补一个位子');
});

