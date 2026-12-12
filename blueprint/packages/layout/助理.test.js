import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function 装() {
    const sandbox = { icon: paths => `<svg>${paths}</svg>`, h() {}, react: {}, 译: text => text };
    vm.createContext(sandbox);
    vm.runInContext(readFileSync(new URL('./助理.js', import.meta.url), 'utf8') + '\nthis.create = createBlueprintAssistant;', sandbox);
    return sandbox.create;
}
function 假会话({ known = [], ready = Promise.resolve() } = {}) {
    const byId = Object.fromEntries(known.map(id => [id, {}])), log = [];
    const controller = {
        list: { getSnapshot: () => ({ byId }) },
        refresh: async () => { log.push('refresh'); },
        retain: (id, options) => { log.push(['retain', id, options.source]); return { ready, release: () => log.push(['release', id]) }; },
    };
    return { ctx: { get: name => name === 'sessions' ? controller : undefined }, log };
}

test('打开帮助：照 studio 回的会话号持有那条会话，没见过的先刷新会话列表', async () => {
    const create = 装(), { ctx, log } = 假会话(), calls = [];
    const request = async (endpoint, params, options) => { calls.push([endpoint, JSON.parse(options.body)]); return { ok: true, value: { sessionId: 'session-help' } }; };
    const { sessionId, reference } = await create(ctx, request).openBlueprintAssistant();
    assert.equal(sessionId, 'session-help');
    assert.deepEqual(calls, [['rpc', { method: '助理.打开', payload: { 新对话: false } }]]);
    assert.deepEqual(log, ['refresh', ['retain', 'session-help', 'blueprintAssistant']]);
    reference.release(); assert.deepEqual(log.at(-1), ['release', 'session-help']);
});

test('新对话把意思带给 studio；已认识的会话不再刷新', async () => {
    const create = 装(), { ctx, log } = 假会话({ known: ['session-new'] }), bodies = [];
    const request = async (_endpoint, _params, options) => { bodies.push(JSON.parse(options.body)); return { ok: true, value: { sessionId: 'session-new' } }; };
    await create(ctx, request).openBlueprintAssistant(true);
    assert.deepEqual(bodies[0].payload, { 新对话: true });
    assert.deepEqual(log, [['retain', 'session-new', 'blueprintAssistant']]);
});

test('会话没准备好就放掉持有并报原因；studio 没回会话号也说清楚', async () => {
    const create = 装(), { ctx, log } = 假会话({ known: ['s'], ready: Promise.reject(new Error('cannot resume')) });
    await assert.rejects(create(ctx, async () => ({ ok: true, value: { sessionId: 's' } })).openBlueprintAssistant(), /cannot resume/);
    assert.deepEqual(log, [['retain', 's', 'blueprintAssistant'], ['release', 's']]);
    await assert.rejects(create(ctx, async () => ({ ok: true, value: {} })).openBlueprintAssistant(), /帮助没有打开/);
});

test('点历史里的一条：把会话号带给 studio；历史问 studio 回列表；删一条把会话号带给 studio', async () => {
    const create = 装(), { ctx } = 假会话({ known: ['old'] }), bodies = [];
    const request = async (_endpoint, _params, options) => {
        const body = JSON.parse(options.body); bodies.push(body);
        return body.method === '助理.历史' ? { ok: true, value: { items: [{ sessionId: 'old', 标题: '以前的', 时间: 1 }] } } : { ok: true, value: { sessionId: 'old' } };
    };
    const api = create(ctx, request);
    await api.openBlueprintAssistant(false, 'old');
    assert.deepEqual(bodies[0], { method: '助理.打开', payload: { 新对话: false, sessionId: 'old' } });
    assert.deepEqual(await api.readBlueprintAssistantHistory(), [{ sessionId: 'old', 标题: '以前的', 时间: 1 }]);
    assert.deepEqual(bodies[1], { method: '助理.历史', payload: {} });
    await api.deleteBlueprintAssistantHistory('old');
    assert.deepEqual(bodies[2], { method: '助理.删除', payload: { sessionId: 'old' } });
    assert.equal((await create(ctx, async () => ({ ok: true, value: {} })).readBlueprintAssistantHistory()).length, 0);
});

test('空白页的小按钮：把开头交给 dsh 原生的输入框初始化；输入框里已有字（preserved）、没挂会话或没有输入框都回 false', () => {
    const create = 装(), 叫过 = [];
    let 结果 = 'applied';
    const binding = { sessionId: 's' };
    const ctx = { get: name => name === 'sessions' ? { binding: id => id === 's' ? binding : undefined }
        : name === 'conversation' ? { input: { requestDraftInitialization: (b, options) => { 叫过.push([b, options]); return 结果; } } } : undefined };
    const api = create(ctx, async () => ({}));
    assert.equal(api.fillBlueprintAssistantDraft('s', '帮我做一个模板：'), true);
    assert.equal(叫过.length, 1); assert.equal(叫过[0][0], binding); assert.equal(叫过[0][1].prompt, '帮我做一个模板：'); assert.equal(叫过[0][1].clearPreviousDraft, undefined);
    结果 = 'preserved';
    assert.equal(api.fillBlueprintAssistantDraft('s', '出问题了：'), false);
    assert.equal(api.fillBlueprintAssistantDraft('别的', '出问题了：'), false);
    assert.equal(create({ get: () => undefined }, async () => ({})).fillBlueprintAssistantDraft('s', 'x'), false);
});
