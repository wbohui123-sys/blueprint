import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as projectData from './项目数据.js';

const source = readFileSync(new URL('../../../viewer/界面语言.js', import.meta.url), 'utf8').replace(/^export /gm, '') + '\n'
    + readFileSync(new URL('./项目服务.js', import.meta.url), 'utf8') + '\n' + readFileSync(new URL('./蓝图切换.js', import.meta.url), 'utf8');
const project = { key: '/projects/tower-defense', path: '/projects/tower-defense', name: '塔防小游戏', root: 'root-session', blueprint: true, sessionIds: ['root-session', 'child'], updated: 2 };
const other = { ...project, key: '/projects/other', path: '/projects/other', name: '另一个项目', root: 'other-root', sessionIds: ['other-root'], updated: 1 };
const tick = () => new Promise(setImmediate);
// 顶栏蓝图名的下拉（11-22 替掉「项目」窗）：「…」里删除。状态按调用顺序记：0 开没开、1 搜索、2 哪行的「…」开着、3 改名、4 错误、5 忙。
function ui({ confirmation = true, current = project, fail = false } = {}) {
    const slots = [], refs = [], calls = [];
    let index = 0, refIndex = 0, chosen = confirmation, failing = fail, release;
    const sandbox = { ...projectData, console, crypto: { randomUUID: () => 'stable-delete-request' },
        react: { Fragment: 'Fragment', useSyncExternalStore: (subscribe, read) => read(), useState(initial) { const id = index++; if (!(id in slots)) slots[id] = initial; return [slots[id], value => { slots[id] = typeof value === 'function' ? value(slots[id]) : value; }]; },
            useRef(initial) { const id = refIndex++; return refs[id] ||= { current: initial }; }, useEffect() {}, useLayoutEffect() {} },
        h: (type, props, ...children) => ({ type, props: props || {}, children }),
    };
    vm.createContext(sandbox); vm.runInContext(source, sandbox);
    sandbox.confirmFixture = async target => { calls.push(['confirm', target.key]); return chosen; };
    vm.runInContext('确认项目删除 = confirmFixture;', sandbox);
    const props = { current, shown: true, projects: [project, other], preferences: {}, status: new Map(),
        onOpen: target => calls.push(['open', target.key]), onRemoved: target => calls.push(['removed', target.key]),
        trash: async (target, requestId) => { calls.push(['trash', target.key, requestId]); if (release) await release; if (failing) throw new Error('回收站不可用'); return { trashed: true }; } };
    const render = () => { index = refIndex = 0; return sandbox.BlueprintSwitcher(props); };
    render(); slots[0] = true;
    const find = (item, predicate) => !item || typeof item !== 'object' ? null : predicate(item) ? item : item.children?.flat(Infinity).map(child => find(child, predicate)).find(Boolean);
    const more = target => find(render(), item => item.type === 'button' && item.props['aria-label'] === `「${target.name}」的更多操作`);
    const menuItem = text => find(render(), item => item.props?.role === 'menuitem' && item.children.includes(text));
    const remove = (target = project) => { more(target).props.onClick(); return menuItem('删除').props.onClick(); };
    return { calls, slots, render, find, more, remove, confirm: value => { chosen = value; }, fail: value => { failing = value; }, hold: promise => { release = promise; } };
}

test('每行的「…」里有存成模板、重命名和删除（给了 onStar 才有加星标）；取消确认不会请求删除、不离开当前蓝图', async () => {
    const f = ui({ confirmation: false });
    f.more(project).props.onClick();
    const items = f.find(f.render(), item => item.props?.role === 'menu').children.flat(Infinity).filter(Boolean).map(item => item.children[0]);
    assert.deepEqual(items, ['存成模板…', '重命名', '删除']);
    f.find(f.render(), item => item.props?.role === 'menuitem' && item.children.includes('删除')).props.onClick(); await tick();
    assert.deepEqual(f.calls, [['confirm', project.key]]); assert.equal(f.slots[0], true);
});

test('确认后只发送一次删除；删的是当前蓝图，完成才收起下拉、回一张空白蓝图', async () => {
    const f = ui(); let done; f.hold(new Promise(resolve => { done = resolve; }));
    f.remove(); f.remove(); await tick();
    assert.equal(f.more(project).props.disabled, true, '删除进行中「…」不能再点');
    assert.deepEqual(f.calls.filter(call => call[0] === 'trash'), [['trash', project.key, 'stable-delete-request']]);
    assert.equal(f.calls.some(call => call[0] === 'removed'), false);
    done(); await tick();
    assert.deepEqual(f.calls.filter(call => !['confirm', 'trash'].includes(call[0])), [['removed', project.key]]);
    assert.equal(f.slots[0], false);
});

test('删除失败留着下拉和错误，重试用原请求编号；删别的蓝图不动当前画布', async () => {
    const f = ui({ fail: true });
    f.remove(); await tick();
    assert.equal(f.slots[0], true); assert.ok(f.slots.includes('回收站不可用'));
    f.fail(false); f.remove(); await tick();
    assert.deepEqual(f.calls.filter(call => call[0] === 'trash').map(call => call[2]), ['stable-delete-request', 'stable-delete-request']);
    assert.deepEqual(f.calls.filter(call => call[0] === 'removed'), [['removed', project.key]]);
    const g = ui();
    g.remove(other); await tick();
    assert.deepEqual(g.calls.filter(call => call[0] === 'trash').map(call => call[1]), [other.key]);
    assert.equal(g.calls.some(call => call[0] === 'removed'), false);
});

function store({ separateStatus = false } = {}) {
    const events = new Map(), sources = {}, calls = []; let respond, fail = false;
    const makeStore = initial => { let value = initial; const listeners = new Set(); return {
        getSnapshot: () => value, set: next => { value = next; for (const listener of listeners) listener(); }, subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); } }; };
    sources.workspaces = makeStore({ phase: 'ready', items: [project, other].map(p => ({ workspaceId: p.root, path: p.path, title: p.name, sessionIds: p.sessionIds })) });
    sources.nativeSessions = makeStore({ phase: 'ready', byId: {} }); sources.status = makeStore(new Map());
    const rows = [project, other].map(p => ({ id: p.root, cwd: p.path, projectRootSession: p.root }));
    const sandbox = { ...projectData, console, AbortController, URLSearchParams, structuredClone,
        require: () => ({ createSnapshotStore: makeStore }), createBlueprintSeatDrafts: () => ({ prepare() {} }), createBlueprintModelSettings: () => ({}), createBlueprintAssistant: () => ({}),
        localStorage: { getItem: () => '{}', setItem() {} }, window: { addEventListener: (key, fn) => events.set(key, fn), removeEventListener: key => events.delete(key) },
        fetch: async (url, options) => { calls.push([url, options]);
            if (url.includes('/rpc')) return { ok: true, json: async () => fail ? { ok: false, message: '回收站不可用' } : { ok: true, value: { trashed: true } } };
            return { ok: true, json: async () => respond ? respond : { ok: true, sessions: rows } };
        } };
    vm.createContext(sandbox); vm.runInContext(source, sandbox);
    const services = new Map([
        ['workspaces', { list: sources.workspaces }], ['sessions', { list: sources.nativeSessions }],
        ['uiSession', separateStatus ? new Proxy({}, { get(_target, key) {
            if (key === 'sessionStatus') throw new Error('uiSession.sessionStatus 须单独注入');
        } }) : { sessionStatus: sources.status }],
    ]);
    const pending = new Set();
    function activate() {
        for (const entry of pending) {
            if (!entry.dependencies.every(name => services.has(name))) continue;
            pending.delete(entry); entry.apply(ctx);
        }
    }
    const ctx = { get: key => services.get(key), effect: callback => callback(), inject(dependencies, apply) {
        pending.add({ dependencies, apply }); activate();
    } };
    const api = sandbox.createBlueprintProjects(ctx);
    return { api, calls, sources, rows, snapshot: api.hooks.blueprintProjects.getSnapshot, response: value => { respond = value; }, fail: value => { fail = value; },
        registerStatus: () => { services.set('uiSession.sessionStatus', sources.status); activate(); } };
}

test('工作区和模型服务先就绪，兼容 dsh 内置和延迟注册的会话状态', () => {
    for (const separateStatus of [false, true]) {
        const f = store({ separateStatus });
        assert.equal(f.snapshot().workspaces.items[0].workspaceId, project.root);
        assert.ok(f.api.modelSettings);
        f.sources.status.set(new Map([[project.root, { running: true, pendingInteraction: { kind: 'question' } }]]));
        if (separateStatus) {
            assert.equal(f.snapshot().status.size, 0);
            f.registerStatus();
        }
        assert.equal(f.snapshot().status.get(project.root).running, true);
        assert.equal(f.snapshot().status.get(project.root).pendingInteraction, true);
        f.sources.status.set(new Map());
        assert.equal(f.snapshot().status.size, 0);
    }
});

test('成功才更新项目列表，旧目录与工作区在途响应不能复活已删除项目，同路径新项目仍可出现', async () => {
    const f = store(); await f.api.refreshBlueprintProjects();
    await f.api.trashBlueprintProject(project, 'confirmed-delete');
    const payload = JSON.parse(f.calls.find(([url]) => url.includes('/rpc'))[1].body);
    assert.deepEqual(payload, { method: 'project.trash', payload: { projectSessionId: project.root, projectPath: project.path, requestId: 'confirmed-delete' } });
    assert.equal(f.snapshot().sessions.some(row => row.cwd === project.path), false);
    assert.equal(f.snapshot().workspaces.items.some(item => item.path === project.path), false);
    await f.api.refreshBlueprintProjects();
    f.sources.workspaces.set(f.sources.workspaces.getSnapshot());
    assert.equal(f.snapshot().sessions.some(row => row.cwd === project.path), false);
    assert.equal(f.snapshot().workspaces.items.some(item => item.path === project.path), false);
    f.response({ ok: true, sessions: [{ id: 'new-root', cwd: project.path, projectRootSession: 'new-root' }] });
    await f.api.refreshBlueprintProjects(); f.sources.workspaces.set(f.sources.workspaces.getSnapshot());
    assert.equal(f.snapshot().sessions[0].id, 'new-root');
    assert.equal(f.snapshot().workspaces.items.some(item => item.path === project.path), true);
});

test('服务失败不隐藏项目，不清除缓存或历史会话', async () => {
    const f = store(); await f.api.refreshBlueprintProjects(); const before = f.snapshot(); f.fail(true);
    await assert.rejects(f.api.trashBlueprintProject(project, 'failed-delete'), /回收站不可用/);
    assert.equal(f.snapshot(), before);
});

test('确认对话框显示项目名与完整路径，默认聚焦取消；取消与确认返回独立结果', async () => {
    let modal;
    const makeElement = tag => ({ tag, children: [], listeners: {}, append(...children) { this.children.push(...children); }, setAttribute() {},
        addEventListener(key, fn) { this.listeners[key] = fn; }, showModal() { modal = this; }, close() {}, remove() { this.removed = true; }, focus() { this.focused = true; } });
    const sandbox = { document: { createElement: makeElement, body: { append() {} } } };
    vm.createContext(sandbox); vm.runInContext(source, sandbox);
    let result = sandbox.确认项目删除(project);
    assert.match(modal.children[0].textContent, /塔防小游戏/); assert.equal(modal.children[2].textContent, project.path);
    assert.equal(modal.children[3].children[0].focused, true);
    modal.children[3].children[0].onclick(); assert.equal(await result, false); assert.equal(modal.removed, true);
    result = sandbox.确认项目删除(project); modal.children[3].children[1].onclick(); assert.equal(await result, true);
});
