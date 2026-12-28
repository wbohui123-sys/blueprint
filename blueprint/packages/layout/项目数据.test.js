import { test } from 'node:test';
import assert from 'node:assert/strict';
import { 项目列表, 项目工作, 项目提醒, 蓝图名单, 蓝图状态, 项目入口状态, 当前项目, 上次项目, 项目默认对话, 项目进入对话, 节点文档Of, 路径键, 项目偏好Of } from './项目数据.js';

test('Windows 目录的盘符、大小写和分隔符变化后仍归同一项目，保留旧偏好与目录显示名', () => {
    const path = 'D:\\Work\\Game Demo';
    const preferences = 项目偏好Of({
        'D:/Work/Game Demo': { 路径: path, 蓝图: true, lastOpenedAt: 20, starred: true, lastSession: 's1' },
        'd:/work/game demo': { 路径: path, 蓝图: true, lastOpenedAt: 10 },
    });
    const projects = 项目列表([
        { path, workspaceId: 'w', sessionIds: ['s1'] },
        { path: 'd:/WORK/Game Demo/', workspaceId: 'alias', sessionIds: ['s2'] },
    ], {}, [{ id: 's3', 项目: 'd:\\work\\game demo' }], preferences, [{ 项目: 'D:/WORK/GAME DEMO/' }]);
    assert.equal(projects.length, 1);
    assert.deepEqual(projects[0].sessionIds, ['s1', 's2', 's3']);
    assert.equal(projects[0].name, 'Game Demo');
    assert.equal(projects[0].path, path);
    assert.equal(preferences[projects[0].key].starred, true);
    assert.equal(上次项目(projects, preferences), projects[0]);
    assert.equal(路径键('\\\\Server\\Share\\Game'), 路径键('//server/SHARE/Game/'));
    assert.notEqual(路径键('/home/Game'), 路径键('/home/game'));
});

test('项目入口区分加载、失败、首页、草稿与项目；普通工作区不成为空节点入口', () => {
    const projects = [{ key: '/real', blueprint: true, sessionIds: ['helm'] }, { key: '/plain', blueprint: false, sessionIds: ['plain'] }];
    const base = { projects, snapshot: { phase: 'pending' } };
    assert.equal(项目入口状态(base), 'loading');
    assert.equal(项目入口状态({ ...base, snapshot: { phase: 'error' } }), 'error');
    assert.equal(项目入口状态({ ...base, snapshot: { phase: 'ready' }, currentSession: 'plain' }), 'home');
    assert.equal(项目入口状态({ ...base, currentSession: 'helm' }), 'workspace');
    assert.equal(项目入口状态({ ...base, snapshot: { phase: 'ready' }, currentSession: 'helm', home: true }), 'home');
    assert.equal(项目入口状态({ ...base, currentSession: 'helm', projectOpen: true }), 'draft');
});
test('记住的项目：当前对话一时丢失或认不出时留在项目里；回首页、开草稿、换到别的项目才离开', () => {
    const real = { key: '/real', blueprint: true, sessionIds: ['helm', 'p1'] };
    const flicker = { key: '/real', blueprint: false, sessionIds: ['p1'] };
    const other = { key: '/other', blueprint: true, sessionIds: ['other'] };
    const projects = [real, other];
    // dsh 当前对话短暂没有、或是个谁都不认的会话：留在记住的项目
    assert.equal(当前项目({ projects, currentSession: undefined, heldKey: '/real' }), real);
    assert.equal(当前项目({ projects, currentSession: 'unknown', heldKey: '/real' }), real);
    // 目录一时把它认成普通工作区（同一个文件夹）：仍是记住的那个
    assert.equal(当前项目({ projects: [flicker, other], currentSession: 'p1', heldKey: '/real' }), flicker);
    // 记住的压过当前对话（11-22：新项目没有会话，打开它时 dsh 的当前对话还停在上一个项目里）；
    // 对话换到别的项目时由框架改记（框架.js 的「见过的对话」），不在这里反推。
    assert.equal(当前项目({ projects, currentSession: 'other', heldKey: '/real' }), real);
    assert.equal(当前项目({ projects, currentSession: 'other', heldKey: '/other' }), other);
    // 回首页、开新项目草稿：不再用记住的
    assert.equal(当前项目({ projects, currentSession: undefined, heldKey: '/real', home: true }), undefined);
    assert.equal(当前项目({ projects, currentSession: undefined, heldKey: '/real', projectOpen: true }), undefined);
    // 没记过：照旧反推
    assert.equal(当前项目({ projects, currentSession: 'helm' }), real);
    const base = { projects, snapshot: { phase: 'ready' } };
    assert.equal(项目入口状态({ ...base, currentSession: undefined, held: real }), 'workspace');
    assert.equal(项目入口状态({ ...base, currentSession: undefined, held: real, home: true }), 'home');
    assert.equal(项目入口状态({ ...base, currentSession: undefined, held: real, projectOpen: true }), 'draft');
    assert.equal(项目入口状态({ ...base, currentSession: undefined }), 'home');
});
test('恢复项目只用仍属于该项目的已记住会话，不恢复普通工作区', () => {
    const projects = [{ key: '/recent', blueprint: true, sessionIds: ['recent'], updated: 4 },
        { key: '/moved', blueprint: true, sessionIds: ['other'], updated: 20 },
        { key: '/native', blueprint: false, sessionIds: ['plain'], updated: 30 }];
    const preferences = { '/recent': { lastSession: 'recent', lastOpenedAt: 100 },
        '/moved': { lastSession: 'gone' }, '/native': { lastSession: 'plain' } };
    assert.equal(上次项目(projects, preferences)?.key, '/recent');
    assert.equal(上次项目(projects, {}), undefined);
});

const catalog = [
    { id: 'helm-a', cwd: '/test/project', projectRootSession: 'helm-a', createdAt: 1 },
    { id: 'helm-b', cwd: '/test/project', projectRootSession: 'helm-a', createdAt: 3 },
    { id: 'child', cwd: '/test/project', projectRootSession: 'helm-a', createdAt: 4 },
    { id: 'fork', cwd: '/test/project', projectRootSession: 'helm-a', parentSession: 'helm-a', createdAt: 5 }
];
test('新项目先显示理解中，自动短名独立于目录，手动标题保持优先', () => {
    const pending = [{ id: 'root', cwd: '/项目/任务项目-固定目录', projectRootSession: 'root', 项目名称: '正在理解任务…', 项目名称来源: 'pending' }];
    const initial = 项目列表([], {}, pending)[0];
    assert.equal(initial.name, '正在理解任务…'); assert.equal(initial.key, pending[0].cwd);
    const named = [{ ...pending[0], 项目名称: '塔防小游戏', 项目名称来源: 'automatic' }];
    const updated = 项目列表([{ workspaceId: 'w', path: initial.path, title: '正在理解任务…', sessionIds: ['root'] }], {}, named)[0];
    assert.equal(updated.name, '塔防小游戏'); assert.equal(updated.path, initial.path);
    const manual = 项目列表([{ workspaceId: 'w', path: initial.path, title: '用户手动名称', sessionIds: ['root'] }], {}, named)[0];
    assert.equal(manual.name, '用户手动名称');
});
test('同目录多件工作、分叉与子节点只形成一个项目，原生工作区身份保留', () => {
    const list = 项目列表([{ workspaceId: 'native-workspace', title: '真实项目名', path: '/test/project/', sessionIds: ['helm-a'] }], {}, catalog);
    assert.equal(list.length, 1); assert.equal(list[0].name, '真实项目名'); assert.equal(list[0].workspaceId, 'native-workspace');
    assert.deepEqual(list[0].sessionIds, ['helm-a', 'helm-b', 'child', 'fork']); assert.equal(list[0].updated, 5);
});
const tree = { roots: ['helm-a', 'helm-b'], nodes: [
    { node_id: 'helm-a', 号: '0', 名字: '首件工作', 类型: 'helm', 工作: '0', 带们: [{ 会话: 'fork', 状态: 'done' }] },
    { node_id: 'helm-b', 号: '1', 名字: '第二件工作', 类型: 'helm', 工作: '1', 带们: [{ 会话: 'helm-b', 状态: 'wait' }] },
    { node_id: 'child', 号: '2', 类型: 'dock', 座位名: '视觉', 工作: '1', parent: 'helm-b', 带们: [{ 会话: 'child', 状态: 'wait' }] }
] };
test('工作由 helm 决定，分叉导航与跨工作座位归属照服务端投影', () => {
    const works = 项目工作(tree); assert.equal(works.length, 2); assert.equal(works[0].session, 'fork');
    assert.deepEqual(works[1].seats, ['视觉']); assert.equal(works[1].counts.wait, 2);
});
test('待回答与运行取 dsh 实时状态，缺失状态不冒充未启动', () => {
    const status = new Map([['child', { pendingInteraction: { kind: 'question' } }], ['helm-b', { running: true }]]);
    const works = 项目工作(tree, status); assert.equal(works[1].state, 'run'); assert.equal(works[1].counts.ask, 1);
    assert.equal(项目工作({ roots: ['unknown'], nodes: [{ node_id: 'unknown', 类型: 'helm' }] })[0].state, '');
    assert.equal(项目提醒({ sessionIds: ['child', 'helm-b'] }, status), 1);
});
// 11-22：顶栏蓝图名的下拉替掉「项目」窗，收藏、归档撤了；单子只列蓝图、最近用过的在前，搜名字和文件夹。
test('蓝图名单只列蓝图，最近用过的在前；搜名字和文件夹路径', () => {
    const projects = [{ key: '/a', name: '星际塔防', path: '/Users/me/Blueprint/星际塔防', blueprint: true, sessionIds: [], updated: 5 },
        { key: '/b', name: 'System 2', path: '/Users/me/项目/System 2', blueprint: true, sessionIds: [], updated: 9 },
        { key: '/c', name: '普通工作区', path: '/tmp/c', blueprint: false, sessionIds: [], updated: 99 }];
    assert.deepEqual(蓝图名单(projects).map(p => p.key), ['/b', '/a']);
    assert.deepEqual(蓝图名单(projects, { preferences: { '/a': { lastOpenedAt: 20 } } }).map(p => p.key), ['/a', '/b'], '刚打开过的排前面');
    assert.deepEqual(蓝图名单(projects, { query: '塔防' }).map(p => p.key), ['/a']);
    assert.deepEqual(蓝图名单(projects, { query: '项目/system' }).map(p => p.key), ['/b'], '路径也能搜，不分大小写');
    assert.deepEqual(蓝图名单(projects, { query: '普通' }), []);
});
test('那一行的小点：有会话等你回答是橙，有会话在跑或内核说在做是绿，都没有不画', () => {
    const project = { sessionIds: ['a', 'b', 'c'] };
    assert.deepEqual(蓝图状态(project, new Map([['a', { pendingInteraction: true }], ['b', { running: true }]])), { 等你: 1, 在做: 1, 种: 'ask' });
    assert.deepEqual(蓝图状态(project, new Map([['b', { running: true }], ['c', { running: true }]])), { 等你: 0, 在做: 2, 种: 'run' });
    assert.deepEqual(蓝图状态({ ...project, 在跑: true }, new Map()), { 等你: 0, 在做: 0, 种: 'run' });
    assert.deepEqual(蓝图状态(project, new Map()), { 等你: 0, 在做: 0, 种: '' });
});
test('已交回 helm 的同层接续归入同一工作，独立新工作继续并列', () => {
    const continued = structuredClone(tree);
    continued.roots.push('continuation');
    continued.nodes.push({ node_id: 'continuation', 号: '3', 名字: '首件工作的接续', 类型: 'helm', 工作: '3', previous: '0', 带们: [{ 会话: 'continuation', 状态: 'wait' }] });
    const works = 项目工作(continued);
    assert.equal(works.length, 2); assert.equal(works.find(w => w.number === '3').members.length, 2);
    assert.ok(works.some(w => w.number === '1'));
});

test('打开项目选总 seat 最新分身，不选最近活动的子节点或字典序靠后的旧工作', () => {
    const project = { project: 'project-root', roots: ['old-work', 'new-work'], nodes: [
        { node_id: 'new-work', 号: '10', 名字: '最新工作', 类型: 'helm', 工作: '10', 文档位: '最新工作.md', 带们: [{ 会话: 'new-branch', 有对话: true, 状态: 'wait' }] },
        { node_id: 'old-work', 号: '9', 名字: '旧工作', 类型: 'helm', 工作: '9', 带们: [{ 会话: 'old-work', 状态: 'run' }] },
        { node_id: 'new-child', 号: '11', 类型: 'dock', 工作: '10', parent: 'new-work', 带们: [{ 会话: 'new-child', 状态: 'run' }] },
    ] };
    const before = structuredClone(project), selected = 项目默认对话(project);
    assert.equal(selected.session, 'new-branch'); assert.equal(selected.id, '10');
    assert.equal(selected.root, 'project-root'); assert.equal(selected.path, '最新工作.md');
    assert.deepEqual(project, before);
});
test('默认进入最新接续的真实空对话，已去掉的分身不成为入口', () => {
    const project = structuredClone(tree); project.project = 'project-root';
    project.roots.push('continuation', 'removed');
    project.nodes.push({ node_id: 'continuation', 号: '3', 名字: '接续', 类型: 'helm', previous: '0', 带们: [{ 会话: 'continuation', 有对话: false, 状态: 'idle' }] },
        { node_id: 'removed', 号: '4', 类型: 'helm', 带们: [{ 会话: 'removed', 状态: 'gone' }] });
    assert.equal(项目默认对话(project)?.session, 'continuation');
    assert.equal(项目默认对话(project)?.nodeSession, 'continuation');
    assert.equal(项目默认对话(null), null);
    assert.equal(项目默认对话({ nodes: [] }), null);
});

test('优先打开 Producer 的真实会话，普通 dock 和未落地的总节点不能充当入口', () => {
    const root = { node_id: 'project-root', 号: '0', 名字: '制作人 A', 是Blueprint: true, 类型: 'dock',
        带们: [{ 会话: 'project-root', 状态: 'ask', 有对话: true }] };
    const project = { project: root.node_id, roots: [root.node_id, ...tree.roots, 'child'], nodes: [root, ...tree.nodes] };
    assert.equal(项目默认对话(project)?.session, root.node_id);
    root.带们[0].会话 = '';
    assert.equal(项目默认对话(project)?.session, 'helm-b');
    assert.equal(项目默认对话({ ...project, nodes: [root, tree.nodes[2]] }), null);
});

test('刷新保留已记住的空白分身，原生未恢复会话或仍在旧会话也不丢工作线', () => {
    const project = structuredClone(tree); project.project = 'project-root';
    project.roots.push('independent');
    project.nodes.push({ node_id: 'independent', 号: '11', 名字: '视觉', 类型: 'dock', 座位名: '视觉', 工作: '11', 用户草稿: true,
        带们: [{ 会话: 'blank-session', 有对话: false, 状态: 'idle' }] });
    assert.equal(项目进入对话(project, undefined, 'blank-session').session, 'blank-session');
    assert.equal(项目进入对话(project, 'helm-b', 'blank-session').session, 'blank-session');
    assert.equal(项目进入对话(project, 'blank-session').nodeSession, 'blank-session');
    assert.equal(项目进入对话(project, 'other-project-session').session, 'helm-b');
    project.nodes.at(-1).用户草稿 = false;
    assert.equal(项目进入对话(project, 'blank-session').session, 'helm-b');
    project.nodes.at(-1).用户草稿 = true; project.nodes.at(-1).带们[0].状态 = 'gone';
    assert.equal(项目进入对话(project, 'blank-session').session, 'helm-b');
});

test('删除的工作不再出现在项目工作列表，旧运行快照不能覆盖已移除状态', () => {
    const deleted = { ...tree, nodes: tree.nodes.map(node => node.node_id === 'helm-b' || node.node_id === 'child'
        ? { ...node, 带们: node.带们.map(band => ({ ...band, 状态: 'gone' })) } : node) };
    const stale = new Map([['helm-b', { running: true, pendingInteraction: {} }]]);
    assert.deepEqual(项目工作(deleted, stale).map(work => work.id), ['helm-a']);
    assert.equal(项目默认对话(deleted)?.nodeSession, 'fork');
});

test('铭牌的协作模式（11-05 起只剩 co-create、solo，整个项目一种）：照协作设置的 mode；没有协作设置不标', () => {
    const mode = collab => 节点文档Of({ project: 'p', ...(collab ? { collab } : {}), nodes: [{ 号: '0', 名字: 'Blueprint', node_id: 's', 带们: [{ 会话: 's', part: '' }], 类型: 'dock' }] }, 's').mode;
    assert.equal(mode({ mode: 'co-create', preset: 'co-create' }), 'co-create');
    assert.equal(mode({ mode: 'solo', preset: 'solo' }), 'solo');
    assert.equal(mode(null), undefined);
});

test('铭牌的种类按名册的节点类型：helm、dock、run；没有类型的旧数据显示 run', () => {
    const kind = (类型, part = 'print') => 节点文档Of({ project: 'p', nodes: [{ 号: '1', 名字: '美术', node_id: 's', 带们: [{ 会话: 's', part }], 类型 }] }, 's').kind;
    for (const 类型 of ['helm', 'dock', 'run']) assert.equal(kind(类型), 类型);
    assert.equal(kind(undefined, 'blueprint'), 'run');
    assert.equal(kind(''), 'run');
});


test('新阶段只排入名册但没有会话时进入最近真实总分身，未启动工作不冒充会话', () => {
    const project = { project: 'current-session', roots: ['current-session', '排着:1'], nodes: [
        { node_id: 'current-session', 号: '0', 名字: '制作人 A', 类型: 'helm', 带们: [{ 会话: 'current-session', 状态: 'wait', 有对话: true }] },
        { node_id: '排着:1', 号: '1', 名字: '成片', 类型: 'helm', 带们: [{ 会话: '', 状态: 'idle', 有对话: false }] },
    ] };
    assert.equal(项目默认对话(project).session, 'current-session');
    assert.equal(项目工作(project).find(work => work.number === '1').session, null);
    project.nodes[1].previous = '0';
    project.nodes[0].带们[0].状态 = 'done';
    assert.equal(项目工作(project).length, 1, '后继仍归入原工作');
    assert.equal(项目默认对话(project).session, 'current-session', '后继尚未创建会话时仍可进入已交回的真实对话');
    project.nodes[1].带们[0].会话 = 'next-real-session';
    assert.equal(项目默认对话(project).session, 'next-real-session', '真实空会话创建后成为最新入口');
    assert.equal(项目默认对话({ ...project, nodes: [{ ...project.nodes[1], 带们: [{ 会话: '', 状态: 'idle' }] }] }), null);
});

test('大项目里建的小项目（11-22）：会话归在大项目那一格，首页不单列；进小项目的会话也算在项目里', () => {
    const workspaces = [{ workspaceId: 'w', path: '/p/大', title: '大', sessionIds: ['s大', 's甲'] }];
    const catalog = [
        { id: 's大', cwd: '/p/大', projectRootSession: 's大', lastActive: 1 },
        { id: 's甲', cwd: '/p/大/甲', projectRootSession: 's甲', lastActive: 5 },
    ];
    const projects = 项目列表(workspaces, {}, catalog);
    assert.deepEqual(projects.map(project => project.key), ['/p/大']);
    assert.equal(projects[0].updated, 5);
    assert.equal(项目入口状态({ currentSession: 's甲', projects, snapshot: { phase: 'ready' } }), 'workspace');
});

test('建过、打开过的项目文件夹（没有节点、没有会话）照本机偏好补进项目列表，也能恢复成上次的项目', () => {
    const 记住的 = { '/p/空': { 蓝图: true, 路径: '/p/空/', 名字: '新项目 3', lastOpenedAt: 5 }, '/p/别的': { starred: true } };
    const list = 项目列表([], {}, [], 记住的);
    assert.deepEqual(list.map(p => [p.key, p.name, p.blueprint, p.sessionIds.length, p.root]), [['/p/空', '新项目 3', true, 0, '']]);
    const 有会话 = 项目列表([{ workspaceId: 'w', path: '/p/空', title: '游戏', sessionIds: ['s1'] }], {}, [], 记住的);
    assert.equal(有会话.length, 1, '已经列出来的不重复');
    assert.equal(有会话[0].blueprint, true);
    assert.equal(上次项目(list, 记住的)?.key, '/p/空');
});

test('项目们（history?要=目录）：零节点的项目也列出来；会话行照「项目」归进去', () => {
    const list = 项目列表([], {}, [{ id: 's1', 项目: '/p/游戏', lastActive: 9 }], {}, [{ 项目: '/p/游戏', 名字: '游戏', 节点数: 2, 在跑: true, 改于: 3 }, { 项目: '/p/空', 名字: '新项目', 节点数: 0, 改于: 1 }]);
    assert.deepEqual(list.map(p => [p.key, p.name, p.blueprint, p.sessionIds, p.updated, p.在跑]), [['/p/游戏', '游戏', true, ['s1'], 9, true], ['/p/空', '新项目', true, [], 1, false]]);
});

test('编辑模板用的那张空白蓝图（11-24）：带着 模板草稿，项目列表的下拉、主页最近、启动时回到上次都不算它', () => {
    const preferences = { '/d/新模板': { 蓝图: true, 路径: '/d/新模板', 名字: '新模板', lastOpenedAt: 9, 模板草稿: { 原名: '', 一句: '' } },
        '/p/甲': { 蓝图: true, 路径: '/p/甲', 名字: '甲', lastOpenedAt: 5 } };
    const projects = 项目列表([], {}, [], preferences);
    assert.deepEqual(projects.find(p => p.key === '/d/新模板').模板草稿, { 原名: '', 一句: '' });
    assert.deepEqual(蓝图名单(projects, { preferences }).map(p => p.key), ['/p/甲']);
    assert.equal(上次项目(projects, preferences)?.key, '/p/甲');
});
