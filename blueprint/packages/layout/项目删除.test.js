import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as projectData from './项目数据.js';
import { 图纸读取对象 } from './图纸读取.js';

const source = readFileSync(new URL('../../../viewer/界面语言.js', import.meta.url), 'utf8').replace(/^export /gm, '') + '\n'
    + readFileSync(new URL('./文件预览.js', import.meta.url), 'utf8') + '\n' + readFileSync(new URL('./项目服务.js', import.meta.url), 'utf8') + '\n' + readFileSync(new URL('./蓝图切换.js', import.meta.url), 'utf8');
const project = { key: '/projects/tower-defense', path: '/projects/tower-defense', name: '塔防小游戏', root: 'root-session', blueprint: true, sessionIds: ['root-session', 'child'], updated: 2 };
const other = { ...project, key: '/projects/other', path: '/projects/other', name: '另一个项目', root: 'other-root', sessionIds: ['other-root'], updated: 1 };
const tick = () => new Promise(setImmediate);
// 顶栏蓝图名的下拉（11-22 替掉「项目」窗）：「…」里删除。状态按调用顺序记：0 开没开、1 搜索、2 哪行的「…」开着、3 改名、4 错误、5 忙。
function ui({ confirmation = 'trash', current = project, fail = false } = {}) {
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
        onUnlist: target => { calls.push(['unlist', target.key]); props.preferences[target.key] = { hiddenFromList: true }; },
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
    const f = ui({ confirmation: null });
    f.more(project).props.onClick();
    const items = f.find(f.render(), item => item.props?.role === 'menu').children.flat(Infinity).filter(Boolean).map(item => item.children[0]);
    assert.deepEqual(items, ['存成模板…', '重命名', '删除']);
    f.find(f.render(), item => item.props?.role === 'menuitem' && item.children.includes('删除')).props.onClick(); await tick();
    assert.deepEqual(f.calls, [['confirm', project.key]]); assert.equal(f.slots[0], true);
});

test('从列表移除当前项目只隐藏这一行，不调用回收站或关闭当前画布', async () => {
    const f = ui({ confirmation: 'unlist' });
    f.remove(); await tick();
    assert.deepEqual(f.calls, [['confirm', project.key], ['unlist', project.key]]);
    assert.equal(f.more(project), undefined);
    assert.ok(f.more(other));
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

function store({ separateStatus = false, storage = new Map() } = {}) {
    const events = new Map(), sources = {}, calls = []; let respond, fail = false;
    const makeStore = initial => { let value = initial; const listeners = new Set(); return {
        getSnapshot: () => value, set: next => { value = next; for (const listener of listeners) listener(); }, subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); } }; };
    sources.workspaces = makeStore({ phase: 'ready', items: [project, other].map(p => ({ workspaceId: p.root, path: p.path, title: p.name, sessionIds: p.sessionIds })) });
    sources.nativeSessions = makeStore({ phase: 'ready', byId: {} }); sources.status = makeStore(new Map());
    const rows = [project, other].map(p => ({ id: p.root, cwd: p.path, projectRootSession: p.root }));
    const sandbox = { ...projectData, 图纸读取对象, console, AbortController, URLSearchParams, structuredClone,
        react: { createContext: () => ({}) },
        require: () => ({ createSnapshotStore: makeStore }), createBlueprintSeatDrafts: () => ({ prepare() {} }), createBlueprintModelSettings: () => ({}), createBlueprintAssistant: () => ({}),
        localStorage: { getItem: key => storage.get(key) ?? '{}', setItem: (key, value) => storage.set(key, value) }, window: { addEventListener: (key, fn) => events.set(key, fn), removeEventListener: key => events.delete(key) },
        fetch: async (url, options) => { calls.push([url, options]);
            if (url.includes('/rpc')) return { ok: true, json: async () => fail ? { ok: false, message: '回收站不可用' } : { ok: true, value: { trashed: true } } };
            return { ok: true, json: async () => respond ? respond : { ok: true, sessions: rows } };
        } };
    vm.createContext(sandbox);
    vm.runInContext(source + '\n' + readFileSync(new URL('./对话材料.js', import.meta.url), 'utf8'), sandbox);
    const services = new Map([
        ['workspaces', { list: sources.workspaces }], ['sessions', { list: sources.nativeSessions }],
        ['sidebarRight', { openResource: (address, options) => calls.push(['resource', address, options]) }],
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
        registerDesktop: openWorkspacePath => { services.set('remote.session', { openWorkspacePath }); activate(); },
        registerStatus: () => { services.set('uiSession.sessionStatus', sources.status); activate(); } };
}

test('首页保留本机图纸直到项目目录成功读到，空目录与读取失败分开处理', async () => {
    const f = store();
    assert.ok(!f.snapshot().目录已读);
    f.response({ ok: false, message: '暂时无法读取' });
    await assert.rejects(f.api.refreshBlueprintProjects(), /暂时无法读取/);
    assert.ok(!f.snapshot().目录已读);
    f.response({ ok: true, 项目们: [] });
    await f.api.refreshBlueprintProjects();
    assert.equal(f.snapshot().目录已读, true);
    assert.equal(f.snapshot().蓝图项目们.length, 0);
});

test('Windows 外部节点借到的原生会话使用 dsh 文件地址的路径段，并保留行号', async () => {
    const f = store();
    const 根 = 'D:\\Work\\蓝图';
    f.sources.nativeSessions.set({
        phase: 'ready', byId: {
            same: { id: 'same', cwd: 'd:/WORK/蓝图', updatedAt: 1 },
            other: { id: 'other', cwd: 'D:\\Work', updatedAt: 2 },
        },
    });
    await f.api.openBlueprintSeatFile(根, 'Draft #1\\a.md', { line: 12 });
    const [type, address, options] = f.calls.at(-1);
    assert.equal(type, 'resource');
    assert.equal(address, 'dsh-resource://file/session/same/D:/Work/%E8%93%9D%E5%9B%BE/Draft%20%231/a.md');
    assert.equal(options.params.line, 12);
});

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

test('项目库批量星标和隐藏只操作本机偏好，保留路径和最近打开时间', () => {
    const storage = new Map(), f = store({ storage });
    f.api.setBlueprintProjectPreference(project.key, { 路径: project.path, lastOpenedAt: 123 });
    const 两项 = [project.key, other.key];
    f.api.setBlueprintProjectPreference(两项, { starred: true });
    f.api.setBlueprintProjectPreference(两项, { hiddenFromList: true });
    const { preferences } = store({ storage }).snapshot();
    assert.ok(两项.every(key => preferences[key].starred && preferences[key].hiddenFromList));
    assert.equal(preferences[project.key].路径, project.path);
    assert.equal(preferences[project.key].lastOpenedAt, 123);
    assert.equal(f.calls.length, 0);
});

test('项目库定位请求只交给桌面显示文件位置，不打开或执行项目内容', async () => {
    const f = store(), calls = [];
    await assert.rejects(f.api.revealBlueprintProject(project.path), /无法定位/);
    f.registerDesktop(async request => { calls.push({ ...request }); return { ok: true }; });
    await f.api.revealBlueprintProject(project.path);
    assert.deepEqual(calls, [{ path: project.path, action: 'reveal' }]);
});

test('从列表移除在重启和目录刷新后生效，搜索和最近项目也不显示，重新添加保留星标', async () => {
    const storage = new Map(), original = store({ storage });
    original.api.setBlueprintProjectPreference(project.key, { 蓝图: true, 路径: project.path, starred: true, lastOpenedAt: 123 });
    original.api.setBlueprintProjectPreference(project.key, { hiddenFromList: true });
    assert.equal(original.calls.length, 0);
    const f = store({ storage });
    await f.api.refreshBlueprintProjects();
    const { workspaces, sessions, preferences } = f.snapshot();
    const projects = projectData.项目列表(workspaces.items, {}, sessions, preferences);
    assert.ok(projects.some(p => p.key === project.key));
    assert.deepEqual(projectData.蓝图名单(projects, { preferences }).map(p => p.key), [other.key]);
    assert.deepEqual(projectData.蓝图名单(projects, { preferences, query: project.path }), []);
    assert.equal(projectData.上次项目(projects, preferences), undefined);
    f.api.setBlueprintProjectPreference(project.key, { hiddenFromList: false });
    assert.ok(projectData.蓝图名单(projects, { preferences: f.snapshot().preferences }).some(p => p.key === project.key));
    assert.equal(f.snapshot().preferences[project.key].starred, true);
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
    for (const [label, expected] of [['取消', null], ['从列表移除', 'unlist'], ['移入回收站', 'trash'], ['Escape', null]]) {
        const result = sandbox.确认项目删除(project);
        assert.match(modal.children[0].textContent, /塔防小游戏/);
        assert.equal(modal.children.find(el => el.className === 'bpm-delete-path').textContent, project.path);
        const buttons = modal.children.at(-1).children;
        assert.equal(buttons[0].focused, true);
        assert.equal(buttons[0].textContent, '取消');
        if (label === 'Escape') modal.listeners.cancel({ preventDefault() {} });
        else buttons.find(button => button.textContent === label).onclick();
        assert.equal(await result, expected);
        assert.equal(modal.removed, true);
    }
});

test('混合项目的外部节点预览使用原项目绝对路径，借用的会话只提供授权', async () => {
    for (const [root, expected] of [
        ['/Users/测试/新项目 26/', '/Users/测试/新项目 26/'],
        ['D:\\项目 26\\', 'D:/项目 26/'],
        ['\\\\host\\共享\\项目 26', '//host/共享/项目 26/'],
    ]) {
        const f = store();
        f.response({ ok: true, 节点们: [{ 类型: 'codex', 会话: 'other' }, { 类型: 'agent', 会话: 'native' }] });
        const relative = '素材/AI生成/草图 #1%?.png';
        const opened = [];
        await f.api.openBlueprintMaterial(root, { available: true, path: relative, kind: 'image', opening: 'preview' },
            item => f.api.openBlueprintSeatFile(root, item.path));
        await f.api.openBlueprintSeatFile(root, expected + relative);
        for (const [type, value] of f.calls) if (type === 'resource') opened.push(value);
        assert.equal(opened.length, 2);
        assert.equal(opened[0], opened[1]);
        assert.match(opened[0], /%20%231%25%3F\.png$/);
        assert.equal(decodeURIComponent(opened[0]), 'dsh-resource://file/session/native/' + expected + relative);
    }
});

test('全外部节点的项目借其他目录的会话，预览仍指向原项目', async () => {
    const f = store();
    f.sources.nativeSessions.set({ phase: 'ready', byId: { borrowed: { cwd: '/别的项目' } } });
    f.response({ ok: true, 节点们: [{ 类型: 'claude-code', 会话: 'thread' }] });
    await f.api.openBlueprintSeatFile('/原项目', './素材/封面.png');
    assert.equal(decodeURIComponent(f.calls.at(-1)[1]), 'dsh-resource://file/session/borrowed//原项目/素材/封面.png');
});

test('加星立即发布收藏时间，批量加星不挪动已有收藏，重新加星更新顺序', () => {
    const storage = new Map(), f = store({ storage });
    const 设 = f.api.setBlueprintProjectPreference;
    const 取 = () => f.snapshot().preferences[project.key];
    设(project.key, { starred: true });
    const 首次 = 取().starredAt;
    assert.ok(首次 > 0);
    设([project.key, other.key], { starred: true });
    assert.equal(取().starredAt, 首次);
    assert.ok(f.snapshot().preferences[other.key].starredAt >= 首次);
    设(project.key, { starred: false });
    设(project.key, { starred: true });
    assert.ok(取().starredAt > 首次);
    assert.equal(store({ storage }).snapshot().preferences[project.key].starredAt, 取().starredAt);
});
