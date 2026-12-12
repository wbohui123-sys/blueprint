import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// 无 DOM 的 hook 宿主：运行真实版本组件，控制翻页、650ms 延时和关闭。
function 打开版本(读版本, 切) {
  const slots = [], effects = [], timers = new Map();
  let cursor = 0, dirty = true, tree, closed = false, clock = 0, timerId = 0;
  const 收起Ref = { current: null };
  const equal = (a, b) => a && b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  const React = {
    useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial; return [slots[i], next => { const value = typeof next === 'function' ? next(slots[i]) : next; if (!Object.is(value, slots[i])) { slots[i] = value; dirty = true; } }]; },
    useRef(initial) { const i = cursor++; return slots[i] ||= { current: initial }; },
    useMemo(fn) { cursor++; return fn(); },
    useEffect(fn, deps) { const i = cursor++; if (!equal(slots[i]?.deps, deps)) { effects.push(() => { slots[i]?.cleanup?.(); slots[i] = { deps, cleanup: fn() }; }); } },
  };
  const source = readFileSync(new URL('./版本叠.js', import.meta.url), 'utf8').replace(/^import .*\n/gm, '').replace(/^export /gm, '');
  const render = vm.runInNewContext(source + '\n版本叠', {
    React, h: (tag, props, ...children) => ({ tag, props: props || {}, children: children.flat(Infinity) }),
    译: (s, args = {}) => s.replace(/\{(\w+)\}/g, (_, key) => args[key]),
    setTimeout: (fn, ms) => { const id = ++timerId; timers.set(id, { fn, at: clock + ms }); return id; },
    clearTimeout: id => timers.delete(id), requestAnimationFrame: fn => { queueMicrotask(fn); return 0; }, cancelAnimationFrame() {},
    matchMedia: () => ({ matches: false }), performance: { now: () => clock },
  });
  async function settle() {
    for (let i = 0; i < 30; i++) {
      if (dirty) { dirty = false; cursor = 0; tree = render({ 卡: { x: 0, y: 0, w: 200, h: 100 }, 号: 'N53', 读版本, 切, 重置: async () => {}, 关: () => { closed = true; }, 收起Ref }); while (effects.length) effects.shift()(); }
      await Promise.resolve();
    }
  }
  const walk = node => node && typeof node === 'object' ? [node, ...node.children.flatMap(walk)] : [];
  return {
    settle, get closed() { return closed; },
    get focus() { return walk(tree).find(n => n.props.className?.includes('bpc-vs-card') && n.props['data-at'] === 'mid')?.props['aria-label']; },
    async key(key) { walk(tree).find(n => n.props.onKeyDown).props.onKeyDown({ key, preventDefault() {}, stopPropagation() {} }); await settle(); },
    async close() { 收起Ref.current(); await settle(); },
    async advance(ms) { clock += ms; const ready = [...timers].filter(([, t]) => t.at <= clock); for (const [id, t] of ready) { if (timers.delete(id)) t.fn(); } await settle(); },
  };
}

function 十个版本() {
  let current = 10;
  const 切过 = [];
  return { 切过, read: async () => Array.from({ length: 10 }, (_, i) => ({ 第几版: i + 1, 会话: `会话-${i + 1}`, 当前: current === i + 1 })), switch: async n => { current = n; 切过.push(n); }, get current() { return current; } };
}

test('翻到 V7 后立即收起也保存选择；重开仍停在 V7；关闭当前版不重复切换', async () => {
  const data = 十个版本(), panel = 打开版本(data.read, data.switch);
  await panel.settle();
  for (let i = 0; i < 3; i++) await panel.key('ArrowUp');
  assert.equal(panel.focus, '第 7 版');
  assert.equal(data.current, 10, '未到延时切换时间');
  await panel.close(); await panel.advance(260);
  assert.equal(panel.closed, true); assert.equal(data.current, 7);
  const reopened = 打开版本(data.read, data.switch); await reopened.settle();
  assert.equal(reopened.focus, '第 7 版');
  await reopened.key('Escape'); await reopened.advance(260);
  assert.deepEqual(data.切过, [7], '只关闭已选中的版本不会重新操作会话');
});

test('前一次切换尚未完成时关闭，最终保存最后停留的版本', async () => {
  const data = 十个版本(); let release;
  const panel = 打开版本(data.read, async n => { if (n === 9) await new Promise(resolve => { release = resolve; }); await data.switch(n); });
  await panel.settle(); await panel.key('ArrowUp'); await panel.advance(650);
  await panel.key('ArrowUp'); await panel.close();
  assert.equal(panel.closed, false, '等最后选择保存成功再关闭');
  release(); await panel.settle(); await panel.advance(260);
  assert.equal(panel.closed, true); assert.equal(data.current, 8);
  assert.deepEqual(data.切过, [9, 8]);
});
