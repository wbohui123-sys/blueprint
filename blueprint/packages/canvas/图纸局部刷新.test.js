import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { 台树, harness标签 } from './台树.js';

const 画布 = readFileSync(new URL('./画布.js', import.meta.url), 'utf8');
const 图纸结构签 = vm.runInNewContext(画布.slice(画布.indexOf('function 图纸结构签('), 画布.indexOf('const 取柔和皮肤 =')) + '图纸结构签');
const 渲染器 = readFileSync(new URL('../../../viewer/mirror-render.js', import.meta.url), 'utf8');
const 百卡 = () => Array.from({ length: 100 }, (_, i) => ({
  node_id: 'N' + (i + 1), 会话: 'session-' + i, 上一层: i ? 'N' + Math.ceil(i / 3) : null, 序: i,
}));

test('状态、会话与标记沿用原位置，结构、手调、方案和加号标签变化重排', () => {
  const 树 = 台树({ nodes: 百卡() });
  const 签 = patch => 图纸结构签({ ...树, nodes: 树.nodes.map((n, i) => i === 12 ? { ...n, ...patch } : n) });
  assert.equal(签({ 状态: '在做', 会话: 'new', 标记: true }), 签());
  for (const patch of [{ 上一层: null }, { 序: 18 }, { 并行母组: '并行' }, { 待删: '方案' },
    { 名字: '改名' }, { 独立摆放: { x: 120, y: 84 } }, { 卡片偏移: { x: 5, y: 10 } }]) assert.ok(签(patch) !== 签(), JSON.stringify(patch));
  assert.ok(图纸结构签({ ...树, 方案们: [{ 号: '待定' }] }) !== 签());
});

// 只模拟渲染器需要的卡片和可点击正文，记录整图查询、无障碍属性写入与焦点。
function 测试画布(极简图纸) {
  const window = {}, document = { addEventListener() {}, activeElement: null, createElement: () => new 元素() };
  const 计数 = { 排布: 0, 整图查询: 0, 选中写入: 0, 更新卡片: 0 };
  class 元素 extends EventTarget {
    constructor() { super(); this.className = ''; }
    dataset = {};
    style = {};
    children = [];
    textContent = '正文';
    属性 = new Map();
    set className(value) {
      const list = value.split(' ').filter(Boolean);
      this.classList = Object.assign(list, {
        contains: name => list.includes(name),
        add: (...names) => { for (const name of names) if (!list.includes(name)) list.push(name); },
        remove: name => { if (list.includes(name)) list.splice(list.indexOf(name), 1); },
        toggle: (name, enabled) => enabled ? list.add(name) : list.remove(name),
      });
    }
    set innerHTML(html) {
      const id = html.match(/class="band[^"]*" data-node="([^"]*)"/)?.[1];
      if (!id) return;
      const 带 = new 元素();
      带.className = 'band'; 带.dataset.node = id;
      this.appendChild(带);
    }
    get childNodes() { return this.children; }
    get firstElementChild() { return this.children[0]; }
    get nextElementSibling() { const siblings = this.parentNode.children; return siblings[siblings.indexOf(this) + 1]; }
    appendChild(el) { el.parentNode = this; this.children.push(el); }
    replaceChildren(...items) { 计数.更新卡片++; this.children = []; for (const item of items) this.appendChild(item); }
    contains(el) { return this.children.includes(el); }
    focus() { document.activeElement = this; }
    closest() { return this.parentNode; }
    hasAttribute(key) { return this.属性.has(key); }
    setAttribute(key, value) { this.属性.set(key, value); if (key === 'aria-pressed') 计数.选中写入++; }
    querySelectorAll(selector) {
      if (this === stage) 计数.整图查询++;
      return ['.band', '.band[data-node]'].includes(selector) ? this.children : [];
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0]; }
  }
  const stage = new 元素();
  vm.runInNewContext(渲染器, { window, document, 译: text => text, 当前语言: () => 'zh' });
  const 图 = window.MirrorRender({
    stage, wires: new 元素(), 节点样式: '顶栏右签', 子树折叠: false, harness标签,
    排布(vis) {
      计数.排布++;
      return { 框们: [], pos: Object.fromEntries(vis.map((n, i) => [n.node_id, { x: 0, y: i * 100 }])), w: 200, h: 10000 };
    },
  });
  const 载入 = nodes => 图.setData({ ...台树({ nodes }), 极简图纸 });
  载入(百卡());
  图.render();
  return { 图, 载入, 计数, document, 卡: stage.children };
}

for (const 极简 of [false, true]) test((极简 ? '极简' : '经典') + '百卡切换只改前后两卡，状态更新保留外壳、焦点和命中', () => {
  const { 图, 载入, 卡, 计数, document } = 测试画布(极简);
  const 读取 = 计数.整图查询, 外壳 = 卡[25], 旁边 = 卡[26].firstElementChild;
  图.select(外壳.firstElementChild.dataset.node);
  const 首次 = 计数.选中写入;
  const 另一个 = 旁边.dataset.node;
  图.select(另一个); 图.select(另一个);
  assert.equal(计数.选中写入, 首次 + 2);
  assert.equal(外壳.firstElementChild.属性.get('aria-pressed'), 'false');
  assert.equal(旁边.属性.get('aria-pressed'), 'true');
  const 旧带 = 外壳.firstElementChild;
  旧带.dispatchEvent(new Event('click')); 旧带.focus();
  外壳.classList.add('bpc-menu-target');
  const nodes = 百卡(), 节点 = nodes.find(n => n.node_id === 外壳.dataset.brick);
  节点.状态 = '在做';
  载入(nodes);
  assert.equal(图.更新树卡(), true);
  assert.equal(卡[25], 外壳);
  assert.equal(卡[26].firstElementChild, 旁边);
  assert.equal(document.activeElement, 外壳.firstElementChild);
  assert.ok(外壳.classList.contains('sel') && 外壳.classList.contains('bpc-menu-target') && 外壳.classList.contains('o-run'));
  assert.equal(外壳.firstElementChild.属性.get('aria-pressed'), 'true');
  assert.equal(图.更新树卡(), true);
  assert.equal(计数.更新卡片, 1);
  节点.会话 = '新版本';
  载入(nodes);
  assert.equal(图.更新树卡(), true);
  assert.ok(!外壳.classList.contains('sel'));
  图.select('新版本');
  assert.equal(外壳.firstElementChild.属性.get('aria-pressed'), 'true');
  assert.equal(计数.整图查询, 读取);
  assert.equal(计数.排布, 1);
  载入(nodes.slice(1));
  assert.equal(图.更新树卡(), false);
});

test('框架的首页分隔与资源遮挡沿用原条件，退出时移除页面标记', () => {
  const 挂载 = 画布.slice(画布.indexOf('const 首页分隔 ='), 画布.indexOf('const 收件组 ='));
  const frame = {
    dataset: {}, attributes: new Set(),
    toggleAttribute(key, on) { if (on) this.attributes.add(key); else this.attributes.delete(key); },
    removeAttribute(key) { this.attributes.delete(key); },
  };
  for (const [固定首页, 空图, 资源页, 首页分隔] of [
    [true, true, '', true], [false, true, '', false], [false, false, '', false],
    [true, true, '商店', false], [false, false, 'node-store', false],
  ]) {
    let 卸载;
    vm.runInNewContext(挂载, { 固定首页, 空图, 资源页, onBlankPage() {},
      viewportRef: { current: { closest: selector => selector === '.bp-frame' ? frame : null } },
      React: { useLayoutEffect(fn) { 卸载 = fn(); } },
    });
    assert.equal(frame.dataset.canvasResource, 资源页 || undefined);
    assert.equal(frame.attributes.has('data-canvas-home'), 首页分隔);
    卸载();
    assert.equal(frame.dataset.canvasResource, undefined);
    assert.equal(frame.attributes.size, 0);
  }
});
