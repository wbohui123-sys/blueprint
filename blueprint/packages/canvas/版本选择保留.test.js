import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// 无 DOM 的 hook 宿主：运行真实版本组件，控制翻页、650ms 延时和关闭。
function 打开版本(读版本, 切, 重置, 打开对话) {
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
      if (dirty) { dirty = false; cursor = 0; tree = render({ 卡: { x: 0, y: 0, w: 200, h: 100 }, 号: 'N53', 读版本, 切, 重置, 打开对话, 关: () => { closed = true; }, 收起Ref }); while (effects.length) effects.shift()(); }
      await Promise.resolve();
    }
  }
  const walk = node => node && typeof node === 'object' ? [node, ...node.children.flatMap(walk)] : [];
  return {
    settle, get closed() { return closed; },
    get reset() { return walk(tree).find(n => n.props.className === 'bpc-vs-card is-reset')?.props; },
    get focus() { return walk(tree).find(n => n.props.className?.includes('bpc-vs-card') && n.props['data-at'] === 'mid')?.props['aria-label']; },
    get above() { return walk(tree).filter(n => n.props['data-at'] === 'up').map(n => n.props['aria-label']); },
    get visibleSizes() {
      return walk(tree).filter(n => n.props['data-at'] && n.props.style.opacity).map(n => [n.props.style.height, n.props.style.transform]);
    },
    get backdropOpen() { return tree.props['data-open'] === ''; },
    get feedback() { return walk(tree).find(n => n.props.role === 'status')?.children.join(''); },
    async clickVersion(n) {
      walk(tree).find(card => card.props['aria-label'] === '第 ' + n + ' 版').props.onClick();
      await settle();
    },
    async key(key) { walk(tree).find(n => n.props.onKeyDown).props.onKeyDown({ key, preventDefault() {}, stopPropagation() {} }); await settle(); },
    async close() { 收起Ref.current(); await settle(); },
    async clickBackdrop() {
      walk(tree).find(n => n.props.className === 'bpc-vs-dim').props.onPointerDown({ stopPropagation() {} });
      await settle();
    },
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

test('第一次点历史卡只翻到该版，再点才在切换完成后打开对应会话', async () => {
  const data = 十个版本(), 打开了 = [];
  let 完成切换;
  const panel = 打开版本(data.read, async n => {
    await new Promise(resolve => { 完成切换 = resolve; });
    await data.switch(n);
  }, null, 版 => 打开了.push(版.会话));
  await panel.settle();
  await panel.clickVersion(9);
  assert.equal(panel.focus, '第 9 版');
  assert.deepEqual(打开了, []);
  await panel.clickVersion(9);
  assert.equal(panel.closed, false);
  assert.deepEqual(打开了, []);
  完成切换();
  await panel.settle();
  assert.equal(panel.closed, true);
  assert.deepEqual(data.切过, [9]);
  assert.deepEqual(打开了, ['会话-9']);
});

test('重置后点中间的空白版，打开新版对话', async () => {
  const 版 = { 第几版: 1, 会话: '会话-v1', 当前: true }, 打开了 = [];
  const panel = 打开版本(async () => [版], () => assert.fail('不能切回旧会话'), () => {}, v => 打开了.push(v));
  await panel.settle();
  panel.reset.onClick();
  await panel.settle();
  assert.equal(panel.focus, '第 2 版');
  await panel.clickVersion(2);
  assert.equal(panel.closed, true);
  assert.equal(打开了.length, 1);
  assert.equal(打开了[0].第几版, 2);
  assert.equal(打开了[0].会话, undefined);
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

test('底卡直接点击或回车都能让 v2 滑到中间，历史与遮罩保留到用户收起', async () => {
  const 版 = { 第几版: 1, 会话: '会话-v1', 当前: true };
  for (const 键盘 of [false, true]) {
    const 动作 = [];
    let 重置了 = false;
    const panel = 打开版本(
      async () => 重置了 && 键盘 ? [{ ...版, 当前: false }, { 第几版: 2, 会话: '会话-v2', 当前: true }] : [版],
      () => 动作.push('切'),
      ids => { 动作.push(...ids); 重置了 = true; },
    );
    await panel.settle();
    assert.equal(panel.reset['aria-label'], '重置成 v2');
    assert.deepEqual(panel.visibleSizes, [['100px', undefined], ['100px', undefined]], '整张卡沿用传入的节点高度，重置卡也不缩小');
    assert.match(panel.reset['aria-description'], /原位新开对话，旧版可切回/);
    if (键盘) {
      await panel.key('ArrowDown'); await panel.advance(900);
      assert.deepEqual(动作, []);
      await panel.key('Enter');
    } else { panel.reset.onClick(); await panel.settle(); }
    await panel.advance(260);
    assert.deepEqual(动作, ['会话-v1']);
    assert.equal(panel.closed, false);
    assert.equal(panel.backdropOpen, true);
    assert.equal(panel.focus, '第 2 版');
    assert.deepEqual(panel.above, ['第 1 版']);
    assert.match(panel.feedback, /旧对话已保留，点击打开新对话/);
    if (键盘) await panel.key('Escape');
    else await panel.clickBackdrop();
    await panel.advance(260);
    assert.equal(panel.closed, true);
    assert.deepEqual(动作, ['会话-v1']);
  }
  const pending = 打开版本(async () => [{ ...版, 当前: false }], () => {}, () => {});
  await pending.settle();
  assert.equal(pending.focus, '第 2 版');
  assert.equal(pending.reset, undefined);
});

test('版本读取失败时不展示虚构的空白版，也不能用回车开启会话', async () => {
  const panel = 打开版本(async () => { throw new Error('读取失败'); }, assert.fail, assert.fail, assert.fail);
  await panel.settle();
  assert.equal(panel.focus, undefined);
  assert.equal(panel.reset, undefined);
  await panel.key('Enter');
  assert.equal(panel.closed, false);
  await panel.key('Escape'); await panel.advance(260);
  assert.equal(panel.closed, true);
});
