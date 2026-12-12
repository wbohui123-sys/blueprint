import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { 台树 } from './台树.js';

// 图纸的数据层（自由蓝图 11-22）：项目拿文件夹路径认；树照接口 2.5 的 { 根们, 节点们 } 收进来、折成显示树；
// 实时树压过晚到的 HTTP；busy 帧只记在树上有这个会话的项目里。
const source = readFileSync(new URL('./画布.js', import.meta.url), 'utf8');
const start = source.indexOf('    const projects = new Map(), loads = new Map()');
const end = source.indexOf('    /* ── 图纸（', start);
assert.ok(start >= 0 && end > start);

const 树 = (状态 = '没开始', 会话 = 's1') => ({ 根们: ['N1'], 节点们: {
  N1: { 编号: 'N1', 类型: '普通', 名字: '游戏', 描述: '做一个塔防', 上一层: null, 序: 0, 下一层们: ['N2'], 状态, 会话 },
  N2: { 编号: 'N2', 类型: 'codex', 名字: '美术', 描述: '', 上一层: 'N1', 序: 0, 下一层们: [], 状态: '没开始', 会话: null },
} });

function fixture() {
  const requests = [];
  const context = vm.createContext({
    译: message => message, 台树, 创建问题投影: () => ({ accept() {} }),
    rpc: async () => ({}), fetch: async () => ({}),
    共用图纸读取: () => new Promise(resolve => requests.push(resolve)),
    EventSource: class {}, setTimeout, clearTimeout,
  });
  vm.runInContext('const history = (id, signal, fresh = false) => 共用图纸读取(id, { signal, fresh });\n'
    + source.slice(start, end)
    + '\nthis.api = { loadProject, remember, connect, projects, get stream() { return stream; } };', context);
  context.api.connect();
  const send = frame => context.api.stream.onmessage({ data: JSON.stringify(frame) });
  return { requests, send, api: context.api, projects: context.api.projects };
}

test('项目拿文件夹路径认：读回来的 { 根们, 节点们 } 折成显示树，零节点的也是一个项目', async () => {
  const f = fixture();
  const loading = f.api.loadProject('/p/游戏');
  f.requests[0]({ ok: true, lineage: { tree: 树() } });
  const p = await loading;
  assert.equal(p.tree.project, '/p/游戏');
  assert.deepEqual(p.tree.根们, ['N1']);
  assert.deepEqual(p.tree.nodes.map(n => [n.node_id, n.上一层, n.类型]), [['N1', null, '普通'], ['N2', 'N1', 'codex']]);
  const empty = f.api.loadProject('/p/空');
  f.requests[1]({ ok: true, tree: { 根们: [], 节点们: {} } });
  assert.deepEqual((await empty).tree.nodes, []);
});

test('旧 HTTP 晚于实时树返回时，保留新的树', async () => {
  const f = fixture();
  f.api.remember({ tree: 树('没开始') }, '/p', { tree: 0 });
  const loading = f.api.loadProject('/p', true);
  f.send({ type: 'blueprint.tree', 项目: '/p', tree: 树('在做') });
  const newest = f.projects.get('/p').tree;
  f.requests[0]({ tree: 树('没开始') });
  await loading;
  assert.equal(f.projects.get('/p').tree, newest);
  assert.equal(f.projects.get('/p').tree.nodes[0].状态, '在做');
});

test('实时帧按项目路径认，也能按树上的会话认回项目；busy 只记在有这个会话的项目', () => {
  const f = fixture();
  f.api.remember({ tree: 树() }, '/a', { tree: 0 });
  f.api.remember({ tree: { 根们: [], 节点们: {} } }, '/b', { tree: 0 });
  f.send({ type: 'blueprint.tree', root: 's1', tree: 树('在做') });
  assert.equal(f.projects.get('/a').tree.nodes[0].状态, '在做');
  f.send({ type: 'blueprint.busy', session: 's1', busy: false });
  assert.equal(f.projects.get('/a').running.s1, false);
  assert.equal(f.projects.get('/b').running.s1, undefined);
});
