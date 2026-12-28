import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { Agent按类型 } from '../defaults/src/外部agent/目录.js';
import { 开预览, 预览树Of } from '../canvas/模板预览.js';
import { 台树 } from '../canvas/台树.js';
import { 视图留白 } from '../canvas/视图留白.js';

function 取段(源, 开头, 结尾) {
    const start = 源.indexOf(开头), end = 源.indexOf(结尾, start);
    assert.ok(start >= 0 && end > start, 开头);
    return 源.slice(start, end);
}

const generator = readFileSync(new URL('./生成.mjs', import.meta.url), 'utf8');
const canvas = readFileSync(new URL('../canvas/画布.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const frame = readFileSync(new URL('./框架.js', import.meta.url), 'utf8');
const actions = vm.runInNewContext('({' + 取段(generator, 'setBlueprintTab:', '\n`)') + '})');
const 开节点 = 取段(canvas, 'const 节点文档 =', '      /** 加、改、挪、删、开始、暂停都发给平台入口');
const 点卡 = 取段(canvas, 'onSelect: latest.current.选节点 =', '          // 卡顶：➕');
const 交面板 = 取段(canvas, 'latest.current.交面板 =', '      React.useLayoutEffect');
const 面板建好 = 取段(canvas, '建好: (果, 要) =>', ' }),\n        轻话');
const 展开到 = 取段(canvas, '      const 展开到 =', '      React.useEffect');
const 定位新节点 = 取段(canvas, '      React.useEffect(() => {\n        if (!新节点待定位)', '      React.useEffect(() => {\n        const 分支建好');
const 分支建好 = 取段(canvas, '      React.useEffect(() => {\n        const 分支建好', '      // 11-23 晚用户');
const 定方案 = 取段(canvas, 'latest.current.定方案 =', '      /* ── 收件箱');
const 收工作台 = 取段(canvas, 'const 收工作台 =', '      const 新方案看全');
const 取图纸状态 = 取段(canvas, '      const 图纸键 = ', '      const [notice,');
const 选中节点 = 取段(frame, 'onSelectNode: doc => {', 'onSelectSeat:');
const 工程 = '/p/游戏';

function page(leftTab, nodes, { seat = null, leftOpen = false, 项目 = 工程, 模板预览 = null,
    开对话 = async () => ({ 会话: 'fresh' }), 建节点 = async () => ({ 编号: 'N2' }), 收起们 = [], 延迟画图 = false } = {}) {
    const state = { blueprint: { home: !项目, leftOpen, leftTab, seat } }, navigated = [], 平台们 = [], 定位们 = [], 取景留白 = [], 进入们 = [], 要项目们 = [];
    const events = new EventTarget();
    events.addEventListener('blueprint-set-left-open', event => actions.setBlueprintOpen(state, event.detail.open));
    let 待画 = [];
    const 左窗 = vm.runInNewContext('({' + 选中节点 + '})',
        { clearWorkRecord() {}, actions: {
            selectBlueprintNode: doc => actions.selectBlueprintNode(state, doc),
            setBlueprintOpen: open => actions.setBlueprintOpen(state, open),
            setBlueprintTab: tab => actions.setBlueprintTab(state, tab),
        } });
    const 选中们 = [], 编辑们 = [];
    const latest = { current: { tree: { project: 项目, nodes }, projectPath: 项目, ...左窗,
        模板预览, 开换类型: id => 编辑们.push(id),
        要项目: async options => {
            要项目们.push(options);
            return options?.暂留首页 ? { 路径: 工程, 仍可进入: () => !latest.current.projectPath, 进入: () => {
                latest.current.projectPath = context.projectPath = 工程;
                actions.enterBlueprintProject(state);
                进入们.push({ ...state.blueprint });
                return true;
            } } : 工程;
        }, navigate: id => { navigated.push(id); }, locateStatus: (ids, _zoom, 留白) => { 定位们.push(...ids); 取景留白.push(留白); },
        平台: async 要 => {
            平台们.push({ ...要 });
            if (要.动作 === '开对话') return 开对话(要);
            const 果 = await 建节点(要);
            待画 = 果.新节点们 || [果];
            return 果;
        } } };
    const 画图 = () => {
        for (const 节 of 待画) if (!nodes.some(node => node.node_id === 节.编号)) nodes.push(卡(节.编号, 节));
        context.显示树 = latest.current.tree = { project: latest.current.projectPath, nodes };
    };
    const context = vm.createContext({
        latest, Agent按类型, mirrorRef: { current: { select: id => 选中们.push(id) } }, stageRef: { current: {} },
        projectPath: 项目, 显示树: latest.current.tree, 视图留白,
        window: events, CustomEvent, setTimeout: fn => fn(), setNotice() {}, set加在() {},
        译: text => text, 轻提示() {}, requestAnimationFrame: fn => fn(),
        cam: { current: { z: 1 } }, loadProject: async () => {},
        方案Of: () => ({}), 方案说明: () => ({}), 方案几样: () => '',
        leftWidth: 520, leftSide: 'r', leftOpen,
        新节点待定位: null, set新节点待定位: value => { context.新节点待定位 = value; },
        收起们: new Set(收起们), 收起项目: 项目, 组位: { 组员: id => [id] },
        记收起() {}, set收起们: value => { context.收起们 = value; },
        React: { useEffect: run => run() },
    });
    vm.runInContext(开节点 + 交面板 + 收工作台 + 定方案 + 分支建好 + 展开到, context);
    const click = vm.runInContext('({' + 点卡 + '})', context);
    const { 建好 } = vm.runInContext('({' + 面板建好 + '})', context);
    const 定位 = () => vm.runInContext(定位新节点, context);
    return { state: state.blueprint, navigated, click, 平台们, 定位们, 取景留白, 进入们, 要项目们,
        选中们, 编辑们, openNodeTab: latest.current.openNodeTab,
        async 建(要, 目标 = {}) {
            建好(await latest.current.交面板(要, 目标), 要);
            if (!延迟画图) 画图();
            定位();
        },
        async 确认方案() {
            await latest.current.定方案('1', true);
            画图();
            定位();
        },
        分支完成(编号) {
            events.dispatchEvent(new CustomEvent('blueprint-branch-created', { detail: { 项目: 工程, 编号 } }));
            待画 = [{ 编号 }];
            画图();
            定位();
        },
        画图后定位() { 画图(); 定位(); },
        收起的卡() { return [...context.收起们]; },
        换项目(project) {
            latest.current.projectPath = context.projectPath = project;
            定位();
        },
    };
}

const 卡 = (编号, extra = {}) => ({ node_id: 编号, 号: 编号, 名字: '名' + 编号, 类型: '普通', 会话: null, 带们: [{ 会话: null }], ...extra });
const node = 卡('N1', { 会话: 'node-main', 带们: [{ 会话: 'node-main' }] });
const 等一下 = () => new Promise(resolve => setTimeout(resolve, 0));

test('本地模板预览中点普通或外部节点、打开节点设置都留在预览，不切回原项目', async () => {
    const 模板预览 = 开预览({ 名: '短片', 节点们: [
        { 键: 'N0', 名字: '导演', 类型: '普通' },
        { 键: 'N1', 名字: '剪辑', 类型: 'codex', 接在: 'N0' },
    ] });
    const 树 = 台树(预览树Of(模板预览));
    const current = page('chat', 树.nodes, { 项目: 树.project, 模板预览 });
    for (const 编号 of ['N0', 'N1']) {
        current.click.onSelect('节点:' + 编号);
        await 等一下();
        assert.equal(current.state.home, true);
        assert.equal(current.选中们.at(-1), '节点:' + 编号);
    }
    current.openNodeTab('N0', 'slots');
    assert.deepEqual(current.编辑们, ['N0']);
    assert.equal(current.state.home, true);
    assert.equal(current.state.leftOpen, false);
    assert.equal(current.state.node, undefined);
    assert.deepEqual(current.navigated, []);
    assert.deepEqual(current.平台们, []);
    assert.deepEqual(current.要项目们, []);
});

test('从任意页签点有对话的卡都展开工作台、保留页签、进它的对话', () => {
    for (const tab of ['brief', 'trace', 'files', 'media', 'software', 'chat']) {
        for (const open of [false, true]) {
            const current = page(tab, [node], { leftOpen: open });
            current.click.onSelect('node-main', { dataset: { brick: 'N1' } });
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
    const visibility = 取段(frame, 'const externalOn =', '            const nodeInfoSaved');
    for (const leftTab of ['chat', 'trace']) {
        const shown = vm.runInNewContext(visibility + '\n({ emptyConversation, conversationOn, externalOn });',
            { node: current.state.node, leftTab, seatSelection: null, currentProject: null, currentSession: null });
        assert.equal(shown.emptyConversation, true, '无会话时保留页签并显示真实空态');
        assert.equal(shown.conversationOn, false, '不显示上一个节点的对话');
        assert.equal(shown.externalOn, false);
    }
});

test('建普通节点后定位并自动打开新卡对话，只准备会话不启动工作', async () => {
    const current = page('software', [node], { leftOpen: true });
    const 要 = { 动作: '加节点', 名字: '新节点', 类型: '普通' };
    await current.建(要);
    await 等一下();
    assert.deepEqual(current.平台们, [{ ...要, 项目: 工程 }, { 动作: '开对话', 编号: 'N2', 项目: 工程 }]);
    assert.equal(current.state.leftOpen, true);
    assert.equal(current.state.leftTab, 'chat');
    assert.equal(current.state.node.id, 'N2');
    assert.deepEqual(current.navigated, ['fresh']);
    assert.deepEqual(current.定位们, ['N2']);
    assert.deepEqual(current.取景留白, [视图留白({ leftOpen: true, leftWidth: 520, leftSide: 'r' })]);
});

test('分支建好后回图纸，手建外置节点直接打开自身对话', async () => {
    const branch = page('brief', [node], { leftOpen: true,
        建节点: async () => ({ 编号: 'N4', 名字: '母节点的分支', 类型: '普通', 会话: 'forked' }),
    });
    await branch.建({ 动作: '新建对话分支', 上一层: 'N1', 类型: '普通' });
    assert.equal(branch.state.leftOpen, false);
    assert.equal(branch.state.node, undefined);
    assert.deepEqual(branch.navigated, []);
    assert.deepEqual(branch.定位们, ['N4']);
    assert.equal(branch.平台们.length, 1);

    const external = page('files', [node, 卡('N2', { 类型: 'codex' })]);
    await external.建({ 动作: '加节点', 名字: '外部节点', 类型: 'codex' });
    assert.equal(external.state.node.id, 'N2');
    assert.equal(external.state.node.外部.执行者, 'Codex');
    assert.equal(external.state.leftTab, 'chat');
    assert.equal(external.state.leftOpen, true);
    assert.deepEqual(external.navigated, []);
    assert.equal(external.平台们.length, 1);
    assert.deepEqual(external.定位们, ['N2']);
});

test('首节点准备好后从首页进入新图纸并打开新节点对话', async () => {
    let 节点就绪;
    const 要 = { 动作: '加节点', 名字: '第一个', 类型: '普通' };
    const first = page('brief', [], { 项目: null, 建节点: () => new Promise(resolve => { 节点就绪 = resolve; }) });
    const 建着 = first.建(要);
    await 等一下();
    assert.deepEqual(first.平台们.map(item => item.动作), ['加节点']);
    assert.equal(first.要项目们[0].暂留首页, true);
    assert.equal(first.state.home, true);
    assert.equal(first.state.node, undefined);
    assert.deepEqual(first.进入们, []);
    节点就绪({ 编号: 'N0' });
    await 建着;
    assert.deepEqual(first.进入们.map(frame => [frame.home, frame.leftOpen, frame.leftTab, frame.node]), [[false, false, 'chat', null]]);
    await 等一下();
    assert.equal(first.state.leftOpen, true);
    assert.equal(first.state.node.id, 'N0');
    assert.deepEqual(first.navigated, ['fresh']);
    assert.deepEqual(first.定位们, ['N0']);
    assert.deepEqual(first.平台们.map(item => item.动作), ['加节点', '开对话']);
});

test('取消建节点时只恢复原项目的工作台，创建成功时由新节点定位流程打开', () => {
    const 关闭 = 取段(canvas, 'if (!开 && 开过面板.current && latest.current.收了左)', '        if (!开) {');
    for (const [projectPath, 新节点待定位, 恢复] of [[工程, null, true], ['/p/新项目', null, false], [工程, { 编号们: ['N2'] }, false]]) {
        const 事件们 = [], latest = { current: { 收了左: true, 开前项目: 工程 } };
        vm.runInNewContext(关闭, { 开: false, 开过面板: { current: true }, latest, projectPath, 新节点待定位,
            window: { dispatchEvent: event => 事件们.push(event.detail.open) }, CustomEvent, setTimeout: fn => fn() });
        assert.equal(latest.current.收了左, false);
        assert.deepEqual(事件们, 恢复 ? [true] : []);
    }
});

test('等新卡画出并展开它的父卡后再定位，其他折叠保持原样', async () => {
    const current = page('chat', [node], { leftOpen: true, 收起们: ['N1', 'N9'], 延迟画图: true,
        建节点: async () => ({ 编号: 'N2', 上一层: 'N1' }) });
    await current.建({ 动作: '加节点', 上一层: 'N1', 类型: '普通' });
    assert.deepEqual(current.定位们, []);
    current.画图后定位();
    assert.deepEqual(current.收起的卡(), ['N9']);
    assert.deepEqual(current.定位们, []);
    current.画图后定位();
    assert.deepEqual(current.定位们, ['N2']);
    await 等一下();
    assert.equal(current.state.leftOpen, true);
    assert.equal(current.state.node.id, 'N2');
});

test('确认方案把新节点一起取景，对话内完成外部分支也回图纸', async () => {
    const proposal = page('chat', [node], { leftOpen: true,
        建节点: async () => ({ 新节点们: [{ 编号: 'N2' }, { 编号: 'N3' }] }) });
    await proposal.确认方案();
    assert.deepEqual(proposal.定位们, ['N2', 'N3']);
    assert.equal(proposal.state.leftOpen, false);

    const branch = page('chat', [node], { leftOpen: true });
    branch.分支完成('N4');
    assert.deepEqual(branch.定位们, ['N4']);
    assert.deepEqual(branch.navigated, []);
    assert.equal(branch.state.leftOpen, false);
});

test('镜头按收起工作台的可用画布中心定位，批量创建时取新卡整体的中心', () => {
    const 单卡 = { offsetLeft: 700, offsetTop: 420, offsetWidth: 240, offsetHeight: 100 };
    const 另一卡 = { ...单卡, offsetLeft: 1060, offsetTop: 540 };
    const 卡片 = { N2: 单卡, N3: 另一卡 };
    const 留白 = 视图留白({ leftOpen: false, leftSide: 'r' });
    const 区 = { L: 40, T: 100, W: 900, H: 500 };
    const 镜头们 = [];
    const context = vm.createContext({
        latest: { current: {} }, CSS: { escape: String }, 能动: () => false, 自动取景Ref: {},
        stageRef: { current: { querySelector: selector => 卡片[selector.split('"')[1]] } },
        viewportRef: { current: { getBoundingClientRect: () => ({ width: 1000 }) } },
        可用: 参数 => { assert.equal(参数, 留白); return 区; },
        移镜: target => 镜头们.push(target), 留白,
    });
    vm.runInContext(取段(canvas, 'const 看全 =', '      const 工程看全') +
        取段(canvas, 'latest.current.locateStatus =', '      React.useEffect(() => {\n        if (!新节点待定位)'), context);
    context.latest.current.locateStatus(['N2'], 0.75, 留白);
    context.latest.current.locateStatus(['N2', 'N3'], undefined, 留白);
    const 居中 = ({ x, y, z }, 左, 上, 右, 下) => [
        x + (左 + 右) * z / 2, y + (上 + 下) * z / 2,
    ];
    const 中心 = [区.L + 区.W / 2, 区.T + 区.H / 2];
    assert.equal(镜头们[0].z, 0.75);
    assert.deepEqual(居中(镜头们[0], 700, 420, 940, 520), 中心);
    assert.deepEqual(居中(镜头们[1], 700, 420, 1300, 640), 中心);
});

test('首页首节点创建失败时留在表单，重试沿用项目', async () => {
    let 次数 = 0;
    const current = page('brief', [], { 项目: null, 建节点: async () => {
        if (++次数 === 1) throw new Error('暂时不可用');
        return { 编号: 'N2' };
    } });
    const 要 = { 动作: '加节点', 名字: '第一个', 类型: '普通' };
    await assert.rejects(current.建(要), /暂时不可用/);
    assert.equal(current.state.home, true);
    assert.deepEqual(current.进入们, []);
    await current.建(要);
    assert.equal(current.要项目们.length, 1);
    assert.equal(current.进入们.length, 1);
});

test('模板预览里加节点只定位卡片', async () => {
    const 要 = { 动作: '加节点', 名字: '第一个', 类型: '普通' };

    const preview = page('brief', [], { 项目: null });
    await preview.建(要, { 模板预览: true });
    assert.deepEqual(preview.平台们, [要]);
    assert.deepEqual(preview.定位们, ['N2']);
    assert.equal(preview.state.node, undefined);
});

test('切换到新项目的第一帧直接采用该项目缓存，不绘制旧图或首页', () => {
    const 缓存 = { tree: { project: 工程 }, loading: false };
    const React = { useState: () => [{ key: '/p/旧项目', data: { tree: { project: '/p/旧项目' } } }], useMemo: run => run() };
    const 首帧 = (projectPath, projects, templateDraft = null) => vm.runInNewContext(取图纸状态 + '\ndata', { React, projectPath, projects, templateDraft });
    assert.equal(首帧(工程, new Map([[工程, 缓存]])), 缓存);
    assert.equal(首帧(工程, new Map([[工程, 缓存]]), {}).tree, null);
    const 等着 = 首帧(工程, new Map());
    assert.equal(等着.tree, null);
    assert.equal(等着.loading, true);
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


test('开工前等待节点信息保存失败不启动，暂停不必等保存', async () => {
    const 片段 = 取段(canvas, '      latest.current.operate =', '      /** 删除：');
    const 调用 = [], 通知 = [];
    const latest = { current: { tree: { project: 工程, nodes: [卡('N2', { 状态: '没开始' }), 卡('N3', { 状态: '停了' })] },
        平台: async 要 => 调用.push(要) } };
    let 保存 = async (_root, _id) => {};
    vm.runInNewContext(片段, { latest, pendingOperations: { current: new Set() }, redrawOperations() {},
        setNotice: value => 通知.push(value), 译: value => value,
        __blueprintShared: { flushNodeInformation: (...args) => 保存(...args) } });
    let 继续;
    保存 = (root, id) => new Promise(resolve => { assert.equal(root, 工程); assert.equal(id, 'N2'); 继续 = resolve; });
    const 开着 = latest.current.operate('N2', 'start');
    assert.deepEqual(调用, []);
    继续();
    await 开着;
    assert.deepEqual({ ...调用[0] }, { 动作: '开始', 编号: 'N2' });
    保存 = async () => { throw new Error('信息尚未保存'); };
    await latest.current.全部开始();
    assert.equal(调用.length, 1);
    assert.equal(通知.at(-1), '信息尚未保存');
    await latest.current.operate('N2', 'stop');
    assert.deepEqual({ ...调用.at(-1) }, { 动作: '暂停', 编号: 'N2' });
    const 保存们 = [];
    保存 = async (root, id) => { 保存们.push([root, id]); };
    await latest.current.全部开始();
    assert.deepEqual(保存们, [[工程, null], [工程, 'N2'], [工程, 'N3']]);
    assert.deepEqual(调用.slice(2).map(要 => ({ ...要 })), [{ 动作: '开始', 编号: 'N2' }, { 动作: '开始', 编号: 'N3' }]);
});

test('首次开会话立即交给左窗，上一张卡迟到不会抢回当前页或会话', async () => {
    let 完成;
    const current = page('brief', [卡('N2', { 描述: '新卡正文', 当前版: 1 }), node], {
        开对话: () => new Promise(resolve => { 完成 = resolve; }),
    });
    current.click.onSelect('节点:N2');
    assert.equal(current.state.node.id, 'N2');
    assert.equal(current.state.node.描述, '新卡正文');
    assert.equal(current.state.node.opening, true);
    assert.equal(current.state.node.session, null);
    current.click.onSelect('node-main');
    完成({ 会话: '迟到的会话' });
    await 等一下();
    assert.equal(current.state.leftTab, 'brief');
    assert.equal(current.state.node.id, 'N1');
    assert.deepEqual(current.navigated, ['node-main']);
});
