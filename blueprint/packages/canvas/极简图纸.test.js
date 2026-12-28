import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { 台树, 极简台树规格, harness标签 } from './台树.js';
import { 创建画布位置簿, 局部排图 } from './局部排版.js';

test('Harness 取执行程序的短名，自定义节点沿用内置执行程序', () => {
  assert.equal(harness标签({ 类型: '普通' }), 'dsh');
  assert.equal(harness标签({ 类型: '专家', 大师: 'plan' }), 'dsh');
  assert.equal(harness标签({ 类型: 'codex', 队员: true }), 'Codex');
  assert.equal(harness标签({ 类型: 'claude-code' }), 'Claude');
});

test('极简图纸和经典图纸分开存放位置，保留旧位置键', t => {
  const 存储 = new Map();
  const 原 = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => 存储.get(k), setItem: (k, v) => 存储.set(k, v),
  } });
  t.after(() => 原 ? Object.defineProperty(globalThis, 'localStorage', 原) : delete globalThis.localStorage);
  const 原图 = { 卡们: { N1: { x: 96, y: 80 } }, 线路组: [] };
  存储.set('blueprint.canvas.layout.v1.横./project', JSON.stringify(原图));
  const 简图 = 创建画布位置簿(true);
  assert.equal(简图.读('/project', '横'), null);
  const 新图 = { 卡们: { N1: { x: 40, y: 80 } }, 线路组: [] };
  简图.记('/project', '横', 新图);
  assert.deepEqual(创建画布位置簿(true).读('/project', '横'), 新图);
  assert.deepEqual(创建画布位置簿().读('/project', '横'), 原图);
});

test('极简图纸把启停留在行内，管理按钮收进悬停区，沿用经典的队员和版本限制', () => {
  const window = {}, 完成 = Symbol();
  const document = { addEventListener() {}, createElement: () => ({ style: {} }) };
  vm.runInNewContext(readFileSync(new URL('../../../viewer/mirror-render.js', import.meta.url), 'utf8'),
    { window, document, 译: s => s, 当前语言: () => 'zh' });
  function 单卡(属性, 极简图纸 = true) {
    let 内容;
    const 图 = window.MirrorRender({
      stage: { children: [], style: {}, querySelectorAll: () => [], appendChild(砖) { 内容 = 砖.innerHTML; throw 完成; } },
      wires: { setAttribute() {} }, 节点样式: '顶栏右签', 子树折叠: false, harness标签,
      排布: () => ({ 框们: [], pos: { N1: { x: 0, y: 0 } }, w: 176, h: 30 }),
      节点操作态: () => ({ running: 属性.状态 === '在做' }), 能换类型: () => true,
      onSwitchType() {}, onMark() {}, onOpenVersions() {}, onDeleteNode() {},
    });
    const 树 = 台树({ nodes: [{ node_id: 'N1', 编号: 'N1', 类型: 'codex', 名字: '校对', ...属性 }] });
    图.setData({ ...树, 极简图纸 });
    assert.throws(() => 图.render(), error => error === 完成);
    return 内容.split('<div class="node-minimal-tools"');
  }
  const [经典] = 单卡({ 状态: '交了', 版本数: 1, 当前版: 1 }, false);
  const 上排 = 经典.match(/<span class="node-tools".*?<\/span>/)?.[0] || '';
  const 下排 = 经典.match(/<span class="node-actions".*?<\/span>/)?.[0] || '';
  assert.match(上排, /node-mark.*node-switch.*node-delete/);
  assert.doesNotMatch(上排, /node-versions/);
  assert.match(下排, /node-versions is-reset.*<svg.*node-toggle/);
  assert.match(单卡({ 状态: '交了', 版本数: 1, 当前版: 1, 已重置: true }, false)[0], />v1</);
  assert.doesNotMatch(下排, /node-mark/);
  assert.match(单卡({ 状态: '没开始', 版本数: 1, 当前版: 2 }, false)[0], />v2</);
  const [主行, 工具] = 单卡({ 状态: '在做', 版本数: 2 });
  assert.match(主行, /class="node-toggle"[^>]+data-action="stop"/);
  assert.equal(主行.match(/<button/g).length, 1);
  assert.doesNotMatch(工具, /node-toggle/);
  for (const 类 of ['node-switch', 'node-delete', 'node-mark', 'node-versions']) assert.ok(工具.includes(类));
  const [新行, 新工具] = 单卡({ 状态: '没开始' });
  assert.match(新行, /data-action="start"/);
  assert.doesNotMatch(新工具, /node-versions|aria-disabled="true"/);
  const [队员行, 队员工具] = 单卡({ 队员: true, 由: 'codex', 版本数: 2 });
  assert.doesNotMatch(队员行, /node-toggle/);
  assert.match(队员工具, /node-delete/);
  assert.doesNotMatch(队员工具, /node-switch|node-mark|node-versions/);
});

test('同一张 121 节点图切换极简时，横排和竖排都用单行实际尺寸布局', () => {
  const 树 = 台树({ nodes: Array.from({ length: 121 }, (_, i) => ({
    node_id: 'N' + (i + 1), 上一层: i ? 'N' + Math.ceil(i / 3) : null, 序: i,
  })) });
  const window = {};
  vm.runInNewContext(readFileSync(new URL('../../../viewer/mirror-render.js', import.meta.url), 'utf8'),
    { window, document: { addEventListener() {} }, 译: s => s, 当前语言: () => 'zh' });
  // 在渲染器交出尺寸时检查布局，无需建立 DOM。
  const 完成 = Symbol();
  let 极简图纸;
  const 图 = window.MirrorRender({
    stage: { children: [], querySelectorAll: () => [] }, 节点样式: '顶栏右签', 子树折叠: false, harness标签,
    排布(vis, 尺) {
      assert.equal(vis.length, 121);
      for (const n of vis) assert.deepEqual([尺.宽(n), 尺.高(n)], 极简图纸 ? [176, 30] : [200, 88]);
      if (极简图纸) for (const 方向 of ['横', '竖']) {
        const 果 = 局部排图(vis, 尺, { ...极简台树规格, 方向 }, 树.连线们);
        const 卡们 = Object.values(果.记录.卡们);
        assert.equal(卡们.length, 121);
        for (const [i, a] of 卡们.entries()) for (const b of 卡们.slice(i + 1)) {
          assert.ok(Math.abs(b.x - a.x) >= a.w || Math.abs(b.y - a.y) >= a.h);
        }
      }
      throw 完成;
    },
  });
  for (极简图纸 of [false, true, false]) {
    图.setData({ ...树, 极简图纸 });
    assert.throws(() => 图.render(), error => error === 完成);
  }
});
