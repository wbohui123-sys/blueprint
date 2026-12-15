import { 界面模式桩 } from './界面模式桩.js'
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { 项目列表, 项目入口状态, 当前项目, 上次项目, 项目提醒, 项目默认对话, 项目进入对话, 路径键, 蓝图名单, 蓝图状态 } from './项目数据.js';
import { 空白分身信息 } from './座位数据.js';
import { 当前停止目标, 安装节点停止快捷键 } from './停止快捷键.js';

const frame = readFileSync(new URL('./框架.js', import.meta.url), 'utf8');
const start = frame.indexOf('function BlueprintFrame('), end = frame.indexOf('// 左窗与全局面板', start);
assert.ok(start >= 0 && end > start);
const project = { key: '/real-project', root: 'old-helm', blueprint: true, sessionIds: ['old-helm', 'new-helm', 'child'] };
const tree = { project: 'old-helm', roots: ['old-helm', 'new-helm'], nodes: [
    { node_id: 'old-helm', 类型: 'helm', 号: '0', 带们: [{ 会话: 'old-helm', 有对话: true }] },
    { node_id: 'new-helm', 类型: 'helm', 号: '2', 带们: [{ 会话: 'new-helm', 有对话: false }] },
    { node_id: 'child', 类型: 'dock', 号: '3', parent: 'new-helm', 带们: [{ 会话: 'child', 有对话: true }] },
] };
function workspace({ current = 'child', failRead = false, failNavigate = false, seat = null, projectTree = tree, node = null, leftTab = 'chat',
    view = 'canvas', leftOpen = true, home = false, hotReload = false, catalogPhase = 'ready', held = '', extra = {} } = {}) {
    const effects = [], events = [], changes = [], states = [], refs = [];
    let emptyStates = 0, stateIndex = 0, refIndex = 0;
    const snapshot = { phase: catalogPhase, workspaces: { items: [{ path: project.key, sessionIds: project.sessionIds }] },
        nativeSessions: { phase: 'ready', byId: {} }, sessions: catalogPhase === 'ready' ? project.sessionIds.map(id => ({ id, cwd: project.key, projectRootSession: project.root })) : [],
        status: new Map(), preferences: { [project.key]: { lastSession: 'child', lastOpenedAt: 1 } } };
    const layout = { layoutInfo: { viewportWidth: 1280 }, blueprint: { view, leftTab, leftOpen, home, seat, node } };
    const actions = new Proxy({}, { get: (_target, action) => value => events.push([action, value]) });
    const tile = { corner: 'tl', w: 520, top: 56 };
    const blueprintLayoutMemory = Symbol.for('blueprint.layout.view.v1');
    const workListData = { doing: [] };
    const host = new EventTarget();
    const sandbox = { use项目事项: () => ({ data: workListData }), 译: text => text, use界面语言: () => "zh", console, Set, Map, 当前停止目标, blueprintLayoutMemory, blueprintHeldMemory: Symbol.for('blueprint.layout.held.v1'), 读刷新前: () => extra.刷新前 ?? null, 记刷新前: v => events.push(['记刷新前', v]), TOP: 56,
        安装节点停止快捷键: options => 安装节点停止快捷键({ ...options, host: new EventTarget(), doc: {} }),
        window: { innerWidth: 1280, innerHeight: 800, [blueprintLayoutMemory]: hotReload ? layout.blueprint : undefined,
            addEventListener: host.addEventListener.bind(host), removeEventListener: host.removeEventListener.bind(host), dispatchEvent: host.dispatchEvent.bind(host) },
        // 框架里第二个以空字符串起头的状态是记住的项目（第一个是 toolError）；held 选项替它给出已记住的值。
        react: { useRef: value => (refs[refIndex++] ||= { current: value }),
            useState: value => {
                const index = stateIndex++, useHeld = value === '' && ++emptyStates === 2 && held;
                if (!(index in states)) states[index] = useHeld ? held : typeof value === 'function' ? value() : value;
                return [states[index], next => { changes.push(next); states[index] = typeof next === 'function' ? next(states[index]) : next; }];
            },
            useMemo: factory => factory(), useEffect: effect => effects.push(effect), useLayoutEffect() {} },
        useTiles: () => ({ rects: { left: tile }, live: () => tile, props: () => ({}), grips: () => null, level: () => 30, front() {} }),
        h: (type, props, ...children) => ({ type, props: props || {}, children }),
        项目列表, 项目入口状态, 当前项目, 上次项目, 项目提醒, 项目默认对话, 项目进入对话, 蓝图名单, 蓝图状态, 空白分身信息, 登记队员会话() {}, WORKSPACE_TOOLS: [],
        LEFT_TABS: ['chat', 'skill', 'masters', 'agents', 'media', 'software'].map(id => ({ id })),
        路径键, BlueprintToolWindowGeometry: { Provider: 'ToolWindowGeometry' } };
    for (const name of ['DocumentTitle', 'BlueprintConnectHint', 'BlueprintProjectDraft', 'BlueprintLogo', 'BlueprintSettingsDock',
        'BlueprintLeftWindow', 'BlueprintNodeIntro', 'BlueprintViewSwitch', 'BlueprintSeatNameplate', 'NodeNameplate', 'BlueprintSeatPane', 'NodeDocument', 'ConversationPane', 'BlueprintProjectMetrics', 'BlueprintProjectAutoStop', 'BlueprintSwitcher', 'BlueprintTemplateSave', 'BlueprintAssistantButton', 'BlueprintAssistantWindow', 'BlueprintExternalRun', 'BlueprintWorkListView', 'BlueprintGlobalSettings']) sandbox[name] = name;
    vm.createContext(Object.assign(sandbox, 界面模式桩));
    vm.runInContext(frame.slice(start, end) + '\nthis.render = BlueprintFrame;', sandbox);
    const props = { actions, useStore: pick => pick(layout), usePanelInfo: pick => pick({ activePanelId: null }),
        useWorkspaceTools: pick => pick({ open: {}, full: {}, types: [] }), useBlueprintProjects: pick => pick(snapshot),
        useSessions: pick => pick({ byId: current ? { [current]: { id: current, retainedBy: { mainView: 1 } } } : {} }),
        renderSlot: (name, props, options) => options?.entryKey === 'blueprint' ? { type: 'Canvas', props }
            : options?.entryKey === 'agents' ? { type: 'AgentSettings', props } : null,
        refreshBlueprintProjects: async id => { events.push(['refresh', id]); }, setBlueprintProjectPreference() {},
        loadBlueprintProject: async (value, fresh) => { events.push(['read', value.root, fresh]); if (failRead) throw new Error('真实读取失败'); return { lineage: { tree: projectTree } }; },
        navigate: async id => { events.push(['navigate', id]); if (failNavigate) throw new Error('真实导航失败'); }, ...extra };
    const render = () => {
        emptyStates = stateIndex = refIndex = effects.length = 0;
        const rendered = sandbox.render(props);
        const find = (type, item = rendered) => !item || typeof item !== 'object' ? null : item.type === type ? item : item.children?.flat(Infinity).map(child => find(type, child)).find(Boolean);
        const part = className => { const walk = item => !item || typeof item !== 'object' ? null : item.props?.className === className ? item : item.children?.flat(Infinity).map(walk).find(Boolean); return walk(rendered); };
        return { effects, events, changes, open: find('BlueprintSwitcher').props.onOpen, switcher: find('BlueprintSwitcher'), avatar: find('BlueprintSeatPane')?.props.onAvatar,
            parent: find('BlueprintExternalRun')?.props.onOpenParent,
            topHelp: find('BlueprintAssistantButton', part('bp-top')), railHelp: find('BlueprintAssistantButton', part('bp-rail')), rail: part('bp-rail'), top: part('bp-top'),
            helpWindow: find('BlueprintAssistantWindow'), workbench: find('BlueprintWorkListView'), workbenchTab: part('bp-tab bp-workbench-tab'),
            canvas: find('Canvas'), agents: find('AgentSettings', part('bp-workspace-left')), leftWindow: find('BlueprintLeftWindow'), leftSurface: part('bp-workspace-left'),
            systemAgents: find('AgentSettings', part('bp-home-system')), systemWindow: find('BlueprintLeftWindow', part('bp-home-system')),
            entry: find('BlueprintProjectEntry'), frame: rendered, window: sandbox.window, render };
    };
    return render();
}

test('未选中节点时，项目内 Agent 开关与新建节点拿同一张蓝图的路径', () => {
    const state = workspace({ current: null, held: project.key, hotReload: true, leftTab: 'agents' });
    assert.equal(state.agents.props.node, null);
    assert.equal(state.agents.props.sessionId, project.key);
    assert.equal(state.agents.props.sessionId, state.canvas.props.projectPath);
});

test('Agent 管理页签请求在项目里打开左窗，在首页打开系统设置', () => {
    const 打开 = state => {
        for (const effect of state.effects) effect();
        state.window.dispatchEvent(new CustomEvent('blueprint-open-left-tab', { detail: { tab: 'agents' } }));
    };
    const 项目 = workspace({ leftOpen: false });
    打开(项目);
    assert.deepEqual(项目.events.slice(-2), [['setBlueprintTab', 'agents'], ['setBlueprintOpen', true]]);
    const 首页 = workspace({ home: true, leftOpen: false });
    打开(首页);
    assert.deepEqual(首页.changes.slice(-2), ['agents', true]);
});

test('从新建节点打开原 Agent 工作窗，不让画布让位或切换常驻页签', () => {
    const initial = workspace({ leftOpen: false });
    initial.canvas.props.setAddNodeTab('agents');
    const opened = initial.render();
    assert.equal(opened.leftWindow.props.open, true);
    assert.equal(opened.agents.props.sessionId, project.key);
    assert.equal(opened.agents.props.active, true);
    assert.equal(opened.canvas.props.leftOpen, false);
    assert.deepEqual(opened.events, []);
    opened.leftWindow.props.setOpen(false);
    const closed = initial.render();
    assert.equal(closed.leftWindow.props.open, false);
    assert.equal(closed.canvas.props.leftOpen, false);
    assert.ok(!closed.agents?.props.active);
});

test('重启后首次打开系统设置默认进入 Agent 管理，当次手动选择会保留', () => {
    const 启动 = () => workspace({ home: true, leftOpen: false });
    const 打开设置 = state => {
        state.systemWindow.props.setOpen(true);
        return state.render();
    };
    const 当前页 = state => state.rail.children.flat(Infinity).find(node => node.props['data-on'] === '')?.props.key;
    const state = 启动();
    const opened = 打开设置(state);
    assert.equal(当前页(opened), 'agents');
    assert.equal(opened.systemAgents.props.active, true);
    opened.rail.children.flat(Infinity).find(node => node.props.key === 'media').props.onClick();
    const switched = state.render();
    switched.systemWindow.props.setOpen(false);
    assert.equal(当前页(打开设置(state.render())), 'media');
    assert.equal(当前页(打开设置(启动())), 'agents');
});

test('首页新建首节点时打开原系统设置，使用新项目默认配置，Esc 收窗', () => {
    const initial = workspace({ home: true, leftOpen: false });
    initial.canvas.props.setAddNodeTab('agents');
    const opened = initial.render();
    assert.equal(opened.systemWindow.props.open, true);
    assert.deepEqual(opened.rail.children.flat(Infinity).filter(node => node.type === 'button').map(node => node.props.key),
        ['agents', 'media', 'skill', 'masters', 'software']);
    assert.equal(opened.systemAgents.props.系统设置, true);
    assert.equal(opened.systemAgents.props.sessionId, undefined);
    assert.equal(opened.systemAgents.props.active, true);
    assert.equal(opened.canvas.props.leftOpen, false);
    opened.systemWindow.props.tile.onKeyDown({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
    assert.equal(initial.render().systemWindow.props.open, false);
});

test('只有图纸（段二撤了看板）：画布不再收视图、切换钮和项目事项；主页没项目时图纸照样铺着', () => {
    const state = workspace({ leftOpen: false });
    for (const key of ['view', 'viewSwitch', 'workListSession', 'workListData', 'onOpenWorkItem']) assert.equal(key in state.canvas.props, false, key);
    assert.equal(state.leftWindow.props.open, false);
    const 主页 = workspace({ home: true, leftOpen: false });
    assert.ok(主页.canvas, '主页就是一张空白蓝图');
    assert.equal(主页.canvas.props.projectPath, undefined);
    assert.equal(typeof 主页.canvas.props.onNeedProject, 'function');
});

test('首页创建项目可推迟进入，进图纸时带上已准备好的节点', async () => {
    const made = [];
    const state = workspace({ home: true, leftOpen: false, extra: { createBlueprintProject: async () => { made.push('create'); return { 名字: '新项目', 路径: '/p/新项目/' }; } } });
    const 新项目 = await state.canvas.props.onNeedProject({ 暂留首页: true });
    assert.equal(新项目.路径, '/p/新项目/');
    assert.deepEqual(made, ['create']);
    assert.ok(!state.changes.includes('/p/新项目'));
    assert.deepEqual(state.events, []);
    const 节点 = { id: 'N0', root: 新项目.路径, session: 'first' };
    assert.equal(新项目.进入(节点), true);
    assert.ok(state.changes.includes('/p/新项目'), '记住并进这个项目');
    assert.deepEqual(state.events.filter(([name]) => name !== 'refresh'), [['enterBlueprintProject', 节点]]);
});

test('先进入图纸，再准备上次的会话，导航完成时不重复操作工作台', async () => {
    const state = workspace();
    assert.equal(await state.open(project), true);
    assert.deepEqual(state.events[0], ['read', 'old-helm', true]);
    const names = state.events.map(([name]) => name);
    assert.ok(names.includes('enterBlueprintProject') && names.indexOf('enterBlueprintProject') < names.indexOf('navigate'));
    assert.deepEqual(state.events.find(([name]) => name === 'navigate'), ['navigate', 'new-helm']);
    assert.equal(state.events.find(([name]) => name === 'selectBlueprintNode')[1].session, 'new-helm');
    assert.ok(state.changes.includes(project.key), '记住这个项目');
    assert.equal(names.some(name => name === 'showBlueprintConversation' || name === 'setBlueprintOpen'), false);
});
test('从顶栏蓝图名的下拉打开只有 Producer（0 号）的项目', async () => {
    const root = { ...tree.nodes[0], 类型: 'dock', 是Blueprint: true };
    const state = workspace({ home: true, current: null, projectTree: { ...tree, roots: [root.node_id], nodes: [root] } });
    assert.equal(await state.open(project), true, '别的蓝图在顶栏蓝图名的下拉里（11-22），从那里打开');
    assert.deepEqual(state.events.filter(([name]) => name === 'navigate'), [['navigate', 'old-helm']]);
});
test('浏览器恢复已有项目也进入最新总分身，后续点击不会重复自动导航', async () => {
    const state = workspace();
    for (const effect of state.effects) effect();
    await new Promise(setImmediate);
    assert.deepEqual(state.events.filter(([name]) => name === 'navigate'), [['navigate', 'new-helm']]);
    for (const effect of state.effects) effect();
    await new Promise(setImmediate);
    assert.equal(state.events.filter(([name]) => name === 'navigate').length, 1);
});
test('热更新时等待项目目录，恢复后保留原会话与视图', () => {
    const pending = workspace({ hotReload: true, catalogPhase: 'pending' });
    assert.equal(pending.frame.props['data-entry'], 'loading');
    assert.equal(pending.entry, undefined);
    const active = workspace({ hotReload: true, view: 'canvas', leftTab: 'files', current: 'child' });
    for (const effect of active.effects) effect();
    assert.equal(active.frame.props['data-entry'], 'workspace');
    assert.equal(active.canvas.props.projectPath, '/real-project', '画布照项目文件夹认');
    assert.equal(active.events.some(([name]) => name === 'read' || name === 'navigate'), false);
});
// 11-21 用户：跑着跑着弹回首页。你在哪个项目由 Blueprint 自己记住，dsh 当前对话一时丢了也留在项目里。
test('进项目就记住它；dsh 当前对话一时没有时仍留在项目页，回首页才离开（记住的项目不清，11-23）', () => {
    const entered = workspace({ hotReload: true, current: 'child' });
    for (const effect of entered.effects) effect();
    assert.ok(entered.changes.includes(project.key));
    const lost = workspace({ hotReload: true, current: null, held: project.key });
    assert.equal(lost.frame.props['data-entry'], 'workspace');
    const unknown = workspace({ hotReload: true, current: 'someone-else', held: project.key });
    assert.equal(unknown.frame.props['data-entry'], 'workspace');
    const leaving = workspace({ hotReload: true, current: null, held: project.key, home: true });
    assert.equal(leaving.frame.props['data-entry'], 'home');
    // 11-23：首页时不再清掉记住的项目——「进项目」记项目、关首页不在同一次渲染里，清了会被 dsh 当前对话拉回上一个项目。
    // 首页时 当前项目 本来就不看记住的那个（上面 data-entry 已经是 home），所以这里的效果不该把它换成别的项目。
    const 新的 = workspace({ hotReload: true, current: 'child', held: '/刚建的新项目', home: true });
    for (const effect of 新的.effects) effect();
    assert.ok(!新的.changes.includes(project.key), '首页那一帧不按 dsh 当前对话把记住的换成上一个项目');
    const before = workspace({ hotReload: true, current: null });
    assert.equal(before.frame.props['data-entry'], 'home');
});
// 11-28 用户：「你修改的时候，blueprint 会动不动刷新一下，然后一刷新就会自动打开收藏的第一个项目」。
test('改代码时插件就地换新、或整页刷新：回到刚才那个项目，不落到收藏第一个；第一次打开照旧', async () => {
    const entered = workspace({ hotReload: true, current: 'child' });
    for (const effect of entered.effects) effect();
    assert.equal(entered.window[Symbol.for('blueprint.layout.held.v1')], project.key, '记住的项目在 window 上留一份，插件换新后接回');
    assert.ok(entered.events.some(([name, v]) => name === '记刷新前' && v.home === false), '也记进这个窗口的 sessionStorage');
    const reloaded = workspace({ home: true, current: null, extra: { 刷新前: { held: project.key, home: false } } });
    for (const effect of reloaded.effects) effect();
    await new Promise(setImmediate);
    assert.ok(reloaded.events.some(([name, root]) => name === 'read' && root === project.root), '整页刷新后进回刚才那个项目');
    const atHome = workspace({ home: true, current: null, extra: { 刷新前: { held: project.key, home: true } } });
    for (const effect of atHome.effects) effect();
    await new Promise(setImmediate);
    assert.ok(!atHome.events.some(([name]) => name === 'read'), '刷新前在首页就还在首页');
    const first = workspace({ home: true, current: null });
    for (const effect of first.effects) effect();
    await new Promise(setImmediate);
    assert.ok(!first.events.some(([name]) => name === 'read'), '第一次打开（没有刷新前的记录）照旧停在首页');
});
// 10-22 用户：新建任务线点发送，先闪一下首页再跳回来——新会话还不在项目目录里就切过去了。
test('切到刚建出的新分身先刷新项目目录再导航，已在项目里的会话不多刷', async () => {
    const state = workspace({ seat: { root: 'old-helm', key: 'helm' } });
    assert.equal(await state.avatar({ root: 'old-helm', session: 'brand-new', id: '6' }), true);
    assert.deepEqual(state.events.slice(0, 2), [['refresh', 'brand-new'], ['navigate', 'brand-new']]);
    const known = workspace({ seat: { root: 'old-helm', key: 'helm' } });
    await known.avatar({ root: 'old-helm', session: 'child', id: '3' });
    assert.deepEqual(known.events[0], ['navigate', 'child']);
    assert.equal(known.events.at(-1)[0], 'showBlueprintConversation', '发送新分身任务后仍进入其对话');
});
test('从外部 run 的轨迹页切回上级节点时保留页签，不自动打开对话或节点信息', async () => {
    const state = workspace({ node: { root: 'old-helm', id: '3.1', session: null, 外部: { 执行者: 'Codex' } }, leftTab: 'trace' });
    await state.parent({ 号: '3', 名字: '制作', 会话: 'child', 文档: '工作文档/制作.md' });
    assert.deepEqual(state.events[0], ['navigate', 'child']);
    assert.equal(state.events.find(([name]) => name === 'selectBlueprintNode')[1].session, 'child');
    assert.equal(state.events.some(([name]) => name === 'showBlueprintConversation' || name === 'showBlueprintBrief'), false);
});
test('读不到树也进项目（项目就是文件夹，画布自己报读取的错）；导航失败保留真实错误', async () => {
    const 读失败 = workspace({ failRead: true });
    assert.equal(await 读失败.open(project), true);
    assert.equal(读失败.events.some(([name]) => name === 'navigate'), false);
    assert.ok(读失败.changes.includes(project.key));
    const 导航失败 = workspace({ failNavigate: true });
    assert.equal(await 导航失败.open(project), false);
    assert.ok(导航失败.changes.some(value => /真实.*失败/.test(value)));
});

test('首页那一页撤了：顶栏只在还没连模型时多一个「连接模型」小按钮', () => {
    const state = workspace({ home: true });
    const top = state.frame.children.flat(Infinity).find(item => item?.props?.className === 'bp-top');
    assert.ok(top.children.flat(Infinity).some(item => item?.type === 'BlueprintConnectHint'));
    assert.equal(state.frame.children.flat(Infinity).some(item => item?.type === 'BlueprintProjectEntry'), false);
});
test('顶栏打开环境只在首页提供，取消不切换蓝图', async () => {
    const opened = workspace();
    assert.ok(opened.top.children.flat(Infinity).includes(opened.switcher));
    assert.equal(opened.switcher.props.current?.key, project.key);
    assert.equal(opened.switcher.props.onOpenEnvironment, undefined);

    const canceled = workspace({ home: true, extra: { openBlueprintFolder: async () => null } });
    await canceled.switcher.props.onOpenEnvironment();
    assert.ok(!canceled.changes.some(value => typeof value === 'string' && value.startsWith('/')));
    assert.ok(!canceled.events.some(([name]) => name === 'enterBlueprintProject'));

    const home = workspace({ home: true, extra: { openBlueprintFolder: async () => ({ 名字: '共享环境', 路径: '/p/shared/' }) } });
    await home.switcher.props.onOpenEnvironment();
    assert.ok(home.changes.includes('/p/shared'));
    assert.ok(home.events.some(([name, node]) => name === 'enterBlueprintProject' && node === null));
});
test('删了当前蓝图：清掉选中的节点和分身，回一张空白蓝图', () => {
    const state = workspace();
    state.switcher.props.onRemoved(project);
    const names = state.events.map(([name]) => name);
    for (const name of ['clearBlueprintNode', 'clearBlueprintSeat', 'showBlueprintHome']) assert.ok(names.includes(name), name);
    assert.ok(!('onBrowseProjects' in state.canvas.props) && !('recentProjects' in state.canvas.props), '画布不再收最近项目和「项目」窗入口');
});


test('真实项目入口忽略排队后继，不把占位节点交给原生会话导航', async () => {
    const projectTree = structuredClone(tree);
    projectTree.roots.push('排着:5');
    projectTree.nodes.push({ node_id: '排着:5', 号: '5', 类型: 'helm', previous: '2', 带们: [{ 会话: '', 有对话: false, 状态: 'idle' }] });
    const state = workspace({ projectTree });
    assert.equal(await state.open(project), true);
    assert.deepEqual(state.events.filter(([name]) => name === 'navigate'), [['navigate', 'new-helm']]);
    assert.equal(state.events.find(([name]) => name === 'selectBlueprintNode')[1].session, 'new-helm');
});

test('项目里顶栏右边和首页一样：助理按钮紧挨用户按钮，工具按钮撤了，左窗竖栏不再放（12-02）；没点过就不开帮助窗口', () => {
    const state = workspace();
    assert.equal(state.railHelp, undefined);
    assert.equal(state.topHelp?.props.open, false);
    assert.equal(typeof state.topHelp.props.onClick, 'function');
    const top = state.top, cells = top.children.flat(Infinity).filter(Boolean), at = cells.indexOf(state.topHelp);
    assert.equal(cells[at + 1]?.type, 'BlueprintSettingsDock');
    assert.equal(cells.some(cell => cell?.props?.['aria-label'] === '终端'), false);
    assert.equal(state.helpWindow, undefined);
});
test('启动时主页已经能点：点了新建模板，「回到上次那个项目」就不做了，不会等新建好再把人拉回最近的项目（11-24 修）', async () => {
    let 放行; const 等 = new Promise(resolve => { 放行 = resolve; });
    const state = workspace({ extra: { openBlueprintTemplateDraft: async () => { await 等; return { 名字: '新模板', 路径: '/d/新模板', 模板草稿: { 原名: '', 一句: '' } }; } } });
    const 开 = state.canvas.props.onTemplateDraft('');
    for (const effect of state.effects) effect();
    放行(); await 开; await new Promise(setImmediate);
    assert.equal(state.events.some(([name]) => name === 'read'), false, '没去读上次那个项目');
    assert.equal(state.changes.filter(value => typeof value === 'string' && value.startsWith('/')).at(-1), '/d/新模板');
});
test('两次要去不同的项目：先点的那个后读完，也不盖掉后点的（11-24 修）', async () => {
    let 放行; const 等 = new Promise(resolve => { 放行 = resolve; });
    const state = workspace({ extra: { loadBlueprintProject: async () => { await 等; return { lineage: { tree: { roots: [], nodes: [] } } }; },
        openBlueprintTemplateDraft: async () => ({ 名字: '新模板', 路径: '/d/新模板', 模板草稿: { 原名: '', 一句: '' } }) } });
    const 先 = state.open(project);
    await state.canvas.props.onTemplateDraft('');
    放行(); assert.equal(await 先, false, '先点的那个作废');
    assert.equal(state.changes.filter(value => typeof value === 'string' && value.startsWith('/')).at(-1), '/d/新模板');
});
