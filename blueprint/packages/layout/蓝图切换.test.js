// 11-22：顶栏的蓝图名点开是蓝图单子——搜、每张蓝图一行（小点、「…」）、底下「从零开始」「继承项目」。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as projectData from './项目数据.js';

const source = readFileSync(new URL('../../../viewer/界面语言.js', import.meta.url), 'utf8').replace(/^export /gm, '') + '\n'
    + readFileSync(new URL('./蓝图切换.js', import.meta.url), 'utf8');
const 塔防 = { key: '/b/塔防', path: '/b/塔防', name: '星际塔防', root: 'r1', blueprint: true, sessionIds: ['r1', 'c1'], updated: Date.UTC(2026, 10, 21, 12) };
const 系统 = { key: '/b/sys', path: '/b/sys', name: 'System 2', root: 'r2', blueprint: true, sessionIds: ['r2'], updated: Date.UTC(2026, 10, 22, 12) };
const 空 = { key: '/b/空', path: '/b/空', name: '低多边形炮塔', root: '', blueprint: true, sessionIds: [], updated: Date.UTC(2026, 10, 20, 12) };
const 普通 = { key: '/tmp/x', path: '/tmp/x', name: '普通工作区', root: '', blueprint: false, sessionIds: ['x'], updated: Date.UTC(2026, 10, 23, 12) };
// 状态按调用顺序记：0 开没开、1 搜索、2 哪行的「…」开着、3 改名、4 错误、5 忙。
function ui({ current = 塔防, shown = true, status = new Map() } = {}) {
    const slots = [], refs = [], calls = [];
    let index = 0, refIndex = 0;
    const sandbox = { ...projectData, console,
        react: { Fragment: 'Fragment', useSyncExternalStore: (subscribe, read) => read(), useState(initial) { const id = index++; if (!(id in slots)) slots[id] = initial; return [slots[id], value => { slots[id] = typeof value === 'function' ? value(slots[id]) : value; }]; },
            useRef(initial) { const id = refIndex++; return refs[id] ||= { current: initial }; }, useEffect() {}, useLayoutEffect() {} },
        h: (type, props, ...children) => ({ type, props: props || {}, children }) };
    vm.createContext(sandbox); vm.runInContext(source, sandbox);
    const props = { current, shown, projects: [塔防, 系统, 空, 普通], preferences: {}, status,
        onOpen: target => calls.push(['open', target.key]), onFromScratch: () => calls.push(['scratch']), onFromFolder: async () => { calls.push(['folder']); },
        onRefresh: async () => calls.push(['refresh']), rename: async (target, name) => calls.push(['rename', target.key, name]) };
    const render = () => { index = refIndex = 0; return sandbox.BlueprintSwitcher(props); };
    const all = (item, predicate, out = []) => { if (!item || typeof item !== 'object') return out; if (predicate(item)) out.push(item); for (const child of item.children?.flat(Infinity) || []) all(child, predicate, out); return out; };
    const find = (item, predicate) => all(item, predicate)[0];
    const text = item => typeof item === 'string' ? item : !item || typeof item !== 'object' ? '' : (item.children || []).flat(Infinity).map(text).join('');
    return { calls, slots, render, find, all, text, open: () => { render(); slots[0] = true; return render(); } };
}

test('项目列表与项目更多操作菜单都没有导入入口', () => {
    const f = ui();
    const panel = f.open();
    assert.doesNotMatch(f.text(panel), /导入会话/);
    f.find(panel, item => item.props?.className === 'bp-switcher-more').props.onClick();
    const menu = f.find(f.render(), item => item.props?.role === 'menu');
    assert.deepEqual(f.all(menu, item => item.props?.role === 'menuitem').map(f.text), ['存成模板…', '重命名', '删除']);
});

test('收着时顶栏这枚钮叫「项目列表」（11-23）；当前蓝图的名字和路径在 title 里', () => {
    const f = ui();
    const closed = f.render();
    const button = f.find(closed, item => item.type === 'button');
    assert.equal(f.text(button), '项目列表');
    assert.match(button.props.title, /^星际塔防 · /);
    assert.equal(button.props['aria-expanded'], false);
    assert.equal(f.find(closed, item => item.props?.className === 'bp-switcher'), undefined);
    const home = ui({ shown: false });
    assert.equal(home.text(home.find(home.render(), item => item.type === 'button')), '项目列表');
});

test('点开：搜索框、每张蓝图一行（普通 dsh 工作区不列，最近用过的在前），底下两枚钮', () => {
    const f = ui({ status: new Map([['c1', { pendingInteraction: true }], ['r2', { running: true }]]) });
    const panel = f.open();
    assert.ok(f.find(panel, item => item.props?.type === 'search'));
    const rows = f.all(panel, item => item.props?.className === 'bp-switcher-row');
    assert.deepEqual(rows.map(row => row.key ?? row.props.key), ['/b/sys', '/b/塔防', '/b/空']);
    const dots = rows.map(row => f.find(row, item => item.props?.className === 'bp-switcher-dot').props['data-state']);
    assert.deepEqual(dots, ['run', 'ask', undefined], '绿在做、橙等你、闲着不画点');
    const notes = rows.map(row => f.text(f.find(row, item => item.props?.className === 'bp-switcher-note')));
    assert.equal(notes[0], '1 个在做'); assert.equal(notes[1], '1 件等你'); assert.match(notes[2], /11\D+20/);
    assert.equal(rows[1].props['data-current'], '', '当前这张标出来');
    const foot = f.find(panel, item => item.props?.className === 'bp-switcher-foot');
    assert.deepEqual(foot.children.flat().map(f.text), ['＋从零开始', '＋继承项目']);
});

test('搜名字或文件夹；没对上的说一句', () => {
    const f = ui();
    f.open(); f.slots[1] = '炮塔';
    assert.deepEqual(f.all(f.render(), item => item.props?.className === 'bp-switcher-row').map(row => row.props.key), ['/b/空']);
    f.slots[1] = '没有这个';
    assert.equal(f.text(f.find(f.render(), item => item.props?.className === 'bp-switcher-empty')), '没有对得上的蓝图');
});

test('点别的蓝图就换过去并收起；点当前这张只收起；底下两枚钮收起再做', async () => {
    const f = ui();
    const pick = key => f.find(f.render(), item => item.props?.className === 'bp-switcher-row' && item.props.key === key).children.flat()[0].props.onClick();
    f.open(); pick('/b/塔防');
    assert.equal(f.slots[0], false); assert.deepEqual(f.calls, []);
    f.open(); pick('/b/sys');
    assert.equal(f.slots[0], false); assert.deepEqual(f.calls, [['open', '/b/sys']]);
    for (const [label, call] of [['从零开始', 'scratch'], ['继承项目', 'folder']]) {
        const panel = f.open();
        f.find(panel, item => item.type === 'button' && f.text(item).endsWith(label)).props.onClick();
        await new Promise(setImmediate);
        assert.equal(f.slots[0], false); assert.deepEqual(f.calls.at(-1), [call]);
    }
});

test('重命名：回车存一次（之后的失焦不再存）；Esc 不存；名字没变不发', async () => {
    const f = ui();
    f.open();
    const menuOf = key => { const row = () => f.find(f.render(), item => item.props?.className === 'bp-switcher-row' && item.props.key === key);
        f.find(row(), item => item.props?.className === 'bp-switcher-more').props.onClick();
        f.find(row(), item => item.props?.role === 'menuitem' && f.text(item) === '重命名').props.onClick();
        return () => f.find(row(), item => item.type === 'input'); };
    let input = menuOf('/b/空');
    assert.equal(input().props.value, '低多边形炮塔');
    input().props.onChange({ target: { value: ' 炮塔 ' } });
    const form = f.find(f.render(), item => item.type === 'form');
    const blur = input().props.onBlur;
    form.props.onSubmit({ preventDefault() {} }); blur({ target: { value: ' 炮塔 ' } });
    await new Promise(setImmediate);
    assert.deepEqual(f.calls.filter(call => call[0] === 'rename'), [['rename', '/b/空', '炮塔']]);
    input = menuOf('/b/sys');
    const blurSys = input().props.onBlur;
    f.find(f.render(), item => item.props?.className === 'bp-switcher-wrap').props.onKeyDown({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
    blurSys({ target: { value: '改了但按了 Esc' } });
    assert.equal(f.slots[0], true, 'Esc 先收改名，不收整张单子');
    input = menuOf('/b/sys');
    input().props.onBlur({ target: { value: 'System 2' } });
    await new Promise(setImmediate);
    assert.deepEqual(f.calls.filter(call => call[0] === 'rename').length, 1);
});
