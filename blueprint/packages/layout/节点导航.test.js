import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const generator = readFileSync(new URL('./生成.mjs', import.meta.url), 'utf8');
const canvas = readFileSync(new URL('../canvas/画布.js', import.meta.url), 'utf8');
const frame = readFileSync(new URL('./框架.js', import.meta.url), 'utf8');
const mirror = readFileSync(new URL('../../../viewer/mirror-render.js', import.meta.url), 'utf8');
const actionStart = generator.indexOf('setBlueprintTab:'), actionEnd = generator.indexOf('\n`)', actionStart);
const clickStart = canvas.indexOf('          onSelect: latest.current.选节点 = function 选(id) {'), clickEnd = canvas.indexOf('          // 卡顶：➕', clickStart);
const docStart = canvas.indexOf('      const 节点文档 = node =>'), docEnd = canvas.indexOf('      /** 打开某一块', docStart);
const selectStart = frame.indexOf('onSelectNode: doc => {'), selectEnd = frame.indexOf('onNodeDocument:', selectStart);
assert.ok(actionStart >= 0 && actionEnd > actionStart && clickStart >= 0 && clickEnd > clickStart && docStart >= 0 && docEnd > docStart && selectStart >= 0 && selectEnd > selectStart);
const actions = vm.runInNewContext('({' + generator.slice(actionStart, actionEnd) + '})');
// 自由蓝图（11-22）：一种卡，点卡进它的对话；还没开过会话的请后台开好对话（不叫它跑）；Codex、Claude Code 进过程页。
function page(leftTab, nodes, { seat = null, leftOpen = false, 开对话 = async () => ({ 会话: 'fresh' }) } = {}) {
    const state = { blueprint: { home: true, leftOpen, leftTab, seat } }, navigated = [], 平台们 = [];
    const { onSelectNode } = vm.runInNewContext('({' + frame.slice(selectStart, selectEnd) + '})',
        { clearWorkRecord() {}, actions: {
            selectBlueprintNode: doc => actions.selectBlueprintNode(state, doc),
            setBlueprintOpen: open => actions.setBlueprintOpen(state, open),
        } });
    const latest = { current: { tree: { project: '/p/游戏', nodes }, onSelectNode, navigate: id => navigated.push(id),
        平台: async 要 => { 平台们.push(要); return 开对话(要); } } };
    const click = vm.runInNewContext(canvas.slice(docStart, docEnd) + '\n({' + canvas.slice(clickStart, clickEnd) + '})', { latest });
    return { state: state.blueprint, navigated, click, 平台们 };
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
        assert.equal(current.state.node.root, '/p/游戏');
        assert.deepEqual(current.navigated, ['node-main']);
      }
    }
});

test('还没开过会话的卡：请后台开好对话（不叫它跑）再进去；开不了就只选中它，不跳到上一个会话', async () => {
    const current = page('chat', [卡('N2')]);
    current.click.onSelect('节点:N2');
    await 等一下();
    assert.deepEqual(current.平台们.map(要 => ({ ...要 })), [{ 动作: '开对话', 编号: 'N2' }]);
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
            assert.equal(current.state.node.外部.短名, 名);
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
    const visibility = frame.slice(frame.indexOf('const externalOn ='), frame.indexOf('const body ='));
    for (const leftTab of ['chat', 'trace']) {
        const shown = vm.runInNewContext(visibility + '\n({ emptyConversation, conversationOn, externalOn });',
            { node: current.state.node, leftTab, seatSelection: null });
        assert.equal(shown.emptyConversation, true, '无会话时保留页签并显示真实空态');
        assert.equal(shown.conversationOn, false, '不显示上一个节点的对话');
        assert.equal(shown.externalOn, false);
    }
});

