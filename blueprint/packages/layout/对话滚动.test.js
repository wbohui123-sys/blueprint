import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('./对话滚动.js', import.meta.url), 'utf8');
function page({ top = 600, following = true, floor = 600 } = {}) {
    const events = new Map(), frames = new Map(), composer = {}, root = { hasAttribute: () => following };
    let scrollTop = top, id = 0, observer, visible = true;
    const scroller = { clientHeight: 400, scrollHeight: floor + 400,
        get scrollTop() { return scrollTop; }, set scrollTop(value) { scrollTop = Math.max(0, Math.min(this.scrollHeight - this.clientHeight, value)); },
        addEventListener: (name, listener) => events.set(name, listener), removeEventListener: name => events.delete(name),
        querySelector: () => composer,
    };
    const list = { parentElement: root, closest: () => scroller };
    const column = { parentElement: list, getClientRects: () => visible ? [{}] : [] };
    const scope = { ResizeObserver: class {
        constructor(callback) { observer = this; this.callback = callback; this.watched = new Set(); }
        observe(element) { this.watched.add(element); }
        disconnect() { this.watched.clear(); }
    }, requestAnimationFrame(callback) { frames.set(++id, callback); return id; }, cancelAnimationFrame: value => frames.delete(value) };
    vm.runInNewContext(source.replace(/^export /gm, '') + '\nthis.connect = 连接对话滚动;', scope);
    const disconnect = scope.connect(column);
    const flush = () => { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(callback => callback()); };
    flush();
    return { scroller, composer, column, events, frames, observer, disconnect, flush,
        scroll(value, target = scroller) { scrollTop = value; events.get('scroll')?.({ target }); },
        grow(height) { scroller.scrollHeight += height; observer.callback(); },
        visible(value) { visible = value; observer.callback(); },
    };
}

test('在底部时持续跟随，包括一次超过一屏的正文增长', () => {
    const current = page();
    for (const growth of [4, 20, 1200, 12]) {
        current.grow(growth); current.flush();
        assert.equal(current.scroller.scrollTop, current.scroller.scrollHeight - current.scroller.clientHeight);
    }
    assert.deepEqual(current.observer.watched, new Set([current.column, current.scroller, current.composer]));
});

test('用户上滑立即暂停，生成与材料增高都不拉回底部', () => {
    const current = page(); current.scroll(420);
    for (const growth of [40, 600, 20]) { current.grow(growth); current.flush(); assert.equal(current.scroller.scrollTop, 420); }
});

test('回到底部后恢复跟随，原生回到底部按钮的滚动也一样', () => {
    const current = page(); current.scroll(200); current.grow(300); current.flush();
    current.scroll(900); current.grow(500); current.flush();
    assert.equal(current.scroller.scrollTop, 1400);
});

test('回到底部与正文增高同帧时，按增高前的底部恢复跟随', () => {
    const current = page(); current.scroll(200);
    current.scroller.scrollTop = 600;
    current.grow(500);
    current.scroll(600); current.flush();
    assert.equal(current.scroller.scrollTop, 1100);
    current.grow(50); current.flush(); assert.equal(current.scroller.scrollTop, 1150);
});

test('暂停期间新内容多次增高，往下读一部分不等于回到底部', () => {
    const current = page(); current.scroll(200);
    current.grow(600); current.flush(); current.grow(600); current.flush();
    current.scroll(900); current.grow(300); current.flush();
    assert.equal(current.scroller.scrollTop, 900);
});

test('回看时上方材料增高产生的浏览器锚定补偿，不误认为读者回到底部', () => {
    const current = page({ top: 200, following: false });
    current.grow(600); current.scroller.scrollTop = 800; current.flush();
    assert.equal(current.scroller.scrollTop, 800);
    current.grow(300); current.flush(); assert.equal(current.scroller.scrollTop, 800);
});

test('恢复已保存的历史位置时不跳到底部，嵌套区域滚动不改变外层位置', () => {
    const current = page({ top: 200, following: false });
    current.grow(500); current.flush(); assert.equal(current.scroller.scrollTop, 200);
    current.events.get('scroll')({ target: {} });
    current.grow(100); current.flush(); assert.equal(current.scroller.scrollTop, 200);
});

test('隐藏页不移动；重新显示后仅原先跟随的页继续跟随', () => {
    for (const following of [true, false]) {
        const current = page({ top: following ? 600 : 200, following });
        current.visible(false); current.flush(); current.grow(500); current.flush();
        assert.equal(current.scroller.scrollTop, following ? 600 : 200);
        current.visible(true); current.flush();
        assert.equal(current.scroller.scrollTop, following ? 1100 : 200);
    }
});

test('窗口高度与输入区变化时继续贴底；内容缩短造成的夹紧不算用户上滑', () => {
    const current = page();
    current.scroller.clientHeight = 200; current.observer.callback(); current.flush(); assert.equal(current.scroller.scrollTop, 800);
    current.scroller.scrollHeight = 700; current.scroller.scrollTop = 500;
    current.observer.callback(); current.flush();
    current.grow(300); current.flush(); assert.equal(current.scroller.scrollTop, 800);
});

test('切会话或卸载时移除监听与待执行帧，不影响下一会话', () => {
    const current = page(); current.grow(100); assert.equal(current.frames.size, 1);
    current.disconnect();
    assert.equal(current.frames.size, 0); assert.equal(current.events.size, 0); assert.equal(current.observer.watched.size, 0);
});

// —— 看过的行在屏幕外跳过排版（连接看过免排）——
class 元素 {
    constructor(attrs = {}, children = []) {
        this.nodeType = 1; this.attrs = new Map(Object.entries(attrs)); this.children = []; this.parentElement = null; this.listeners = new Map();
        this.styles = new Map(); this.style = { setProperty: (name, value) => this.styles.set(name, value) };
        for (const child of children) this.append(child);
    }
    append(child) { child.parentElement = this; this.children.push(child); return child; }
    remove(child) { this.children = this.children.filter(c => c !== child); child.parentElement = null; }
    hasAttribute(name) { return this.attrs.has(name); }
    setAttribute(name, value) { this.attrs.set(name, value); }
    removeAttribute(name) { this.attrs.delete(name); }
    matches(selector) { return this.hasAttribute(selector.slice(1, -1)); }
    querySelectorAll(selector) { return this.children.flatMap(child => [...(child.matches(selector) ? [child] : []), ...child.querySelectorAll(selector)]); }
    closest(selector) { for (let node = this; node; node = node.parentElement) if (node.matches(selector)) return node; return null; }
    contains(node) { for (; node; node = node.parentElement) if (node === this) return true; return false; }
    addEventListener(name, fn) { this.listeners.set(name, fn); }
    removeEventListener(name) { this.listeners.delete(name); }
}
const 行 = (...children) => new 元素({ 'data-chat-flow-key': 'k' }, children);
function 免排() {
    const io = { watched: new Set() }, mo = {};
    const scope = {
        IntersectionObserver: class { constructor(callback) { io.callback = callback; } observe(el) { io.watched.add(el); } unobserve(el) { io.watched.delete(el); } disconnect() { io.watched.clear(); } },
        MutationObserver: class { constructor(callback) { mo.callback = callback; } observe(target, options) { mo.target = target; mo.options = options; } disconnect() { mo.callback = null; } },
    };
    vm.runInNewContext(source.replace(/^export /gm, '') + '\nthis.connect = 连接看过免排;', scope);
    const text = new 元素(), inner = 行(text), a = 行(inner), b = 行(), column = new 元素({}, [a, b]);
    const disconnect = scope.connect(column, {});
    const see = (el, on, height = 40) => io.callback([{ target: el, isIntersecting: on, boundingClientRect: { height } }]);
    return { io, mo, column, a, b, inner, text, disconnect, see };
}

test('出现在屏幕上的行记下，离开屏幕仍留着记号', () => {
    const t = 免排();
    assert.deepEqual(t.io.watched, new Set([t.a, t.inner, t.b]));
    assert.deepEqual({ ...t.mo.options }, { childList: true, subtree: true, characterData: true });
    t.see(t.b, true, 123.5); assert.ok(t.b.hasAttribute('data-bp-seen'));
    assert.equal(t.b.styles.get('--bp-seen-h'), '123.5px', '当场量到的高度记作占位');
    t.see(t.b, false); assert.ok(t.b.hasAttribute('data-bp-seen'));
    assert.ok(!t.a.hasAttribute('data-bp-seen'), '没出现过的行照常排版');
});

test('屏幕外的行内容变了或图片加载完就撤掉记号；屏幕上正在变的行不撤', () => {
    const t = 免排();
    t.see(t.a, true); t.see(t.inner, true); t.see(t.b, true);
    t.see(t.a, false); t.see(t.inner, false);
    t.mo.callback([{ target: t.text, addedNodes: [], removedNodes: [] }]);
    assert.ok(!t.a.hasAttribute('data-bp-seen') && !t.inner.hasAttribute('data-bp-seen'), '里外两层都撤');
    t.mo.callback([{ target: t.b, addedNodes: [], removedNodes: [] }]);
    assert.ok(t.b.hasAttribute('data-bp-seen'), '在屏幕上的照留');
    t.see(t.b, false); t.column.listeners.get('load')({ target: t.b });
    assert.ok(!t.b.hasAttribute('data-bp-seen'));
});

test('新来的行开始盯，拿掉的行不再盯；断开时全部放掉', () => {
    const t = 免排(), c = 行(行());
    t.column.append(c); t.mo.callback([{ target: t.column, addedNodes: [c], removedNodes: [] }]);
    assert.ok(t.io.watched.has(c) && t.io.watched.has(c.children[0]));
    t.column.remove(t.a); t.mo.callback([{ target: t.column, addedNodes: [], removedNodes: [t.a] }]);
    assert.ok(!t.io.watched.has(t.a) && !t.io.watched.has(t.inner));
    t.disconnect();
    assert.equal(t.io.watched.size, 0); assert.equal(t.mo.callback, null); assert.equal(t.column.listeners.size, 0);
});
