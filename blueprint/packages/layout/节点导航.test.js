import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { Agent按类型 } from '../defaults/src/外部agent/目录.js';

function 取段(源, 开头, 结尾) {
    const start = 源.indexOf(开头), end = 源.indexOf(结尾, start);
    assert.ok(start >= 0 && end > start, 开头);
    return 源.slice(start, end);
}

const generator = readFileSync(new URL('./生成.mjs', import.meta.url), 'utf8');
const canvas = readFileSync(new URL('../canvas/画布.js', import.meta.url), 'utf8');
const frame = readFileSync(new URL('./框架.js', import.meta.url), 'utf8');
const actions = vm.runInNewContext('({' + 取段(generator, 'setBlueprintTab:', '\n`)') + '})');
const 开节点 = 取段(canvas, 'const 节点文档 =', '      /** 打开某一块');
const 点卡 = 取段(canvas, 'onSelect: latest.current.选节点 =', '          // 卡顶：➕');
const 交面板 = 取段(canvas, 'latest.current.交面板 =', '      React.useLayoutEffect');
const 面板建好 = 取段(canvas, '建好: (果, 要) =>', ' }),\n        轻话');
const 打开新节点 = 取段(canvas, '      React.useEffect(() => {\n        if (!新节点待开)', '      // 11-23 晚用户');
const 选中节点 = 取段(frame, 'onSelectNode: doc => {', 'onSelectSeat:');
const 工程 = '/p/游戏';

function page(leftTab, nodes, { seat = null, leftOpen = false, 项目 = 工程,
    开对话 = async () => ({ 会话: 'fresh' }), 建节点 = async () => ({ 编号: 'N2' }) } = {}) {
    const state = { blueprint: { home: true, leftOpen, leftTab, seat } }, navigated = [], 平台们 = [], 定位们 = [];
    const 左窗 = vm.runInNewContext('({' + 选中节点 + '})',
        { clearWorkRecord() {}, actions: {
            selectBlueprintNode: doc => actions.selectBlueprintNode(state, doc),
            setBlueprintOpen: open => actions.setBlueprintOpen(state, open),
            setBlueprintTab: tab => actions.setBlueprintTab(state, tab),
        } });
    const latest = { current: { tree: { project: 项目, nodes }, projectPath: 项目, ...左窗,
        要项目: async () => 工程, navigate: id => navigated.push(id), locateStatus: ids => 定位们.push(...ids),
        平台: async 要 => {
            平台们.push({ ...要 });
            return 要.动作 === '开对话' ? 开对话(要) : 建节点(要);
        } } };
    const context = vm.createContext({
        latest, Agent按类型, mirrorRef: { current: null }, stageRef: { current: {} },
        projects: new Map([[项目, { tree: latest.current.tree }]]), projectPath: 项目,
        译: text => text, 轻提示() {}, requestAnimationFrame: fn => fn(),
        新节点待开: null, set新节点待开: value => { context.新节点待开 = value; },
        React: { useEffect: run => run() },
    });
    vm.runInContext(开节点 + 交面板, context);
    const click = vm.runInContext('({' + 点卡 + '})', context);
    const { 建好 } = vm.runInContext('({' + 面板建好 + '})', context);
    return { state: state.blueprint, navigated, click, 平台们, 定位们,
        async 建(要, 目标 = {}) {
            建好(await latest.current.交面板(要, 目标), 要);
            vm.runInContext(打开新节点, context);
        },
        换项目(project) {
            latest.current.projectPath = context.projectPath = project;
            vm.runInContext(打开新节点, context);
        },
    };
}

const 卡 = (编号, extra = {}) => ({ node_id: 编号, 号: 编号, 名字: '名' + 编号, 类型: '普通', 会话: null, 带们: [{ 会话: null }], ...extra });
const node = 卡('N1', { 会话: 'node-main', 带们: [{ 会话: 'node-main' }] });
const 等一下 = () => new Promise(resolve => setTimeout(resolve, 0));

test('从任意页签点有对话的卡都展开工作台、保留页签、进它的对话', () => {
    for (const tab of ['brief', 'trace', 'files', 'media', 'software', 'chat']) {
        for (const open of [false, true]) {
            const current = page(tab, [node], { leftOpen: open });
            current.click.onSelect('node-main');
            assert.equal(current.state.leftTab, tab);
            assert.equal(current.state.leftOpen, true);
            assert.equal(current.state.home, false);
            assert.equal(current.state.node.session, 'node-main');
            assert.equal(current.state.node.id, 'N1');
            assert.equal(current.state.node.root, 工程);
            assert.deepEqual(current.navigated, ['node-main']);
        }
    }
});

test('还没开过会话的卡：请后台开好对话（不叫它跑）再进去；开不了就只选中它，不跳到上一个会话', async () => {
    const current = page('chat', [卡('N2')]);
    current.click.onSelect('节点:N2');
    await 等一下();
    assert.deepEqual(current.平台们, [{ 动作: '开对话', 编号: 'N2', 项目: 工程 }]);
    assert.equal(current.state.node.session, 'fresh');
    assert.deepEqual(current.navigated, ['fresh']);
    const 不行 = page('chat', [卡('N2')], { 开对话: async () => { throw new Error('没有这个动作'); } });
    不行.click.onSelect('节点:N2');
    await 等一下();
    assert.equal(不行.state.node.id, 'N2');
    assert.equal(不行.state.node.session, null);
    assert.deepEqual(不行.navigated, []);
});

test('从 seat 页面点卡退出 seat，进它的对话', () => {
    const current = page('brief', [node], { seat: { key: 'seat:视觉' } });
    current.click.onSelect('node-main');
    assert.equal(current.state.seat, null);
    assert.equal(current.state.leftTab, 'brief');
    assert.deepEqual(current.navigated, ['node-main']);
});

test('Codex、Claude Code 节点没有 dsh 对话：保留页签，左窗换成过程页，不跳会话', () => {
    for (const [类型, 名] of [['codex', 'Codex'], ['claude-code', 'Claude Code']]) {
        for (const tab of ['brief', 'chat', 'trace']) {
            const current = page(tab, [卡('N3', { 类型 })]);
            current.click.onSelect('节点:N3');
            assert.equal(current.state.leftOpen, true);
            assert.equal(current.state.leftTab, tab);
            assert.equal(current.state.node.外部.执行者, 名);
            assert.equal(current.state.node.session, null);
            assert.deepEqual(current.navigated, []);
            assert.deepEqual(current.平台们, []);
        }
    }
});

test('确实缺少会话的节点信息不打开上一个会话，也不创建新会话', () => {
    const current = page('chat', []);
    actions.selectBlueprintNode({ blueprint: current.state }, { id: 'pending', session: null });
    assert.equal(current.state.leftTab, 'chat');
    assert.equal(current.state.node.session, null);
    assert.deepEqual(current.navigated, []);
    const visibility = 取段(frame, 'const externalOn =', '            // 队员');
    for (const leftTab of ['chat', 'trace']) {
        const shown = vm.runInNewContext(visibility + '\n({ emptyConversation, conversationOn, externalOn });',
            { node: current.state.node, leftTab, seatSelection: null, currentProject: null, currentSession: null });
        assert.equal(shown.emptyConversation, true, '无会话时保留页签并显示真实空态');
        assert.equal(shown.conversationOn, false, '不显示上一个节点的对话');
        assert.equal(shown.externalOn, false);
    }
});

test('建普通节点后，从其他页签直接打开它的空白对话', async () => {
    const current = page('software', [node]);
    const 要 = { 动作: '加节点', 名字: '新节点', 类型: '普通' };
    await current.建(要);
    await 等一下();
    assert.deepEqual(current.平台们, [{ ...要, 项目: 工程 }, { 动作: '开对话', 编号: 'N2', 项目: 工程 }]);
    assert.equal(current.state.leftOpen, true);
    assert.equal(current.state.leftTab, 'chat');
    assert.equal(current.state.node.id, 'N2');
    assert.equal(current.state.node.title, 'N2 新节点');
    assert.deepEqual(current.navigated, ['fresh']);
    assert.deepEqual(current.定位们, ['N2']);
});

test('分支直接用已继承的会话，外部节点直接打开自己的对话页', async () => {
    const branch = page('brief', [node], {
        建节点: async () => ({ 编号: 'N4', 名字: '母节点的分支', 类型: '普通', 会话: 'forked' }),
    });
    await branch.建({ 动作: '新建对话分支', 上一层: 'N1', 类型: '普通' });
    assert.equal(branch.state.node.title, 'N4 母节点的分支');
    assert.equal(branch.state.leftTab, 'chat');
    assert.deepEqual(branch.navigated, ['forked']);
    assert.equal(branch.平台们.length, 1);

    const external = page('files', [node, 卡('N2', { 类型: 'codex' })]);
    await external.建({ 动作: '加节点', 名字: '外部节点', 类型: 'codex' });
    assert.equal(external.state.node.id, 'N2');
    assert.equal(external.state.node.外部.执行者, 'Codex');
    assert.equal(external.state.leftTab, 'chat');
    assert.deepEqual(external.navigated, []);
    assert.equal(external.平台们.length, 1);
});

test('首个节点等进入新项目再打开，模板预览只定位卡片', async () => {
    const 要 = { 动作: '加节点', 名字: '第一个', 类型: '普通' };
    const first = page('brief', [], { 项目: null });
    await first.建(要);
    assert.equal(first.state.node, undefined);
    first.换项目(工程);
    await 等一下();
    assert.equal(first.state.node.root, 工程);
    assert.equal(first.state.node.id, 'N2');
    assert.equal(first.state.leftTab, 'chat');

    const preview = page('brief', [], { 项目: null });
    await preview.建(要, { 模板预览: true });
    assert.deepEqual(preview.平台们, [要]);
    assert.deepEqual(preview.定位们, ['N2']);
    assert.equal(preview.state.node, undefined);
});

test('切换项目或点开别的节点后，迟到的创建结果不会抢回对话', async () => {
    for (const 之后 of [current => current.换项目('/p/另一个'), current => current.click.onSelect('node-main')]) {
        let 完成;
        const current = page('brief', [node], { 建节点: () => new Promise(resolve => { 完成 = resolve; }) });
        const 建着 = current.建({ 动作: '新建对话分支', 上一层: 'N1', 类型: '普通' });
        之后(current);
        const 看着 = current.state.node;
        完成({ 编号: 'N2', 会话: 'late-fork' });
        await 建着;
        assert.equal(current.state.node, 看着);
        assert.equal(current.state.leftTab, 'brief');
        assert.ok(!current.navigated.includes('late-fork'));
        assert.deepEqual(current.定位们, []);
    }
});
