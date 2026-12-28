import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { 台树 } from './台树.js';
import { 首页每区上限 } from './首页.js';
import { 读图纸方向 } from './图纸自动取景.js';
import { 图纸方向队列 } from '../layout/图纸读取.js';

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
    译: message => message, 首页每区上限, 台树, 读图纸方向, 图纸方向队列, 创建问题投影: () => ({ accept() {} }),
    rpc: async () => ({}), fetch: async () => ({}),
    共用图纸读取: () => new Promise(resolve => requests.push(resolve)),
    EventSource: class {}, setTimeout, clearTimeout,
  });
  vm.runInContext('const history = (id, signal, fresh = false) => 共用图纸读取(id, { signal, fresh });\n'
    + source.slice(start, end)
    + '\nthis.api = { loadProject, remember, connect, projects, 首页项目源, get stream() { return stream; } };', context);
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

test('首页与项目画布合并读取，返回和实时推送不重复请求项目树', async () => {
  const f = fixture(), 源 = f.api.首页项目源, 项目 = '/p/游戏';
  const 记录 = [], 退订 = 源.订阅(() => 记录.push(源.取(项目)));
  const 首屏 = 源.加载(项目), 打开 = f.api.loadProject(项目);
  assert.equal(f.requests.length, 1);
  f.requests[0]({ tree: 树() });
  await 首屏;
  assert.equal(源.取(项目), (await 打开).tree);
  assert.equal(源.取(项目).无连线表, true);
  退订();
  f.send({ type: 'blueprint.tree', 项目, tree: { ...树(), 连线们: [] } });
  assert.equal(记录.length, 1);
  assert.notEqual(源.取(项目), 记录[0]);
  assert.equal(源.取(项目).无连线表, false);
  assert.equal(源.取(项目).连线们.length, 0);
  assert.equal((await 源.加载(项目)).tree, 源.取(项目));
  assert.equal(f.requests.length, 1);
});

test('松手后重新读取图纸，拖动前的请求晚到也不能把节点放回去', async () => {
  const f = fixture();
  const 旧 = f.api.loadProject('/p');
  const 新 = f.api.loadProject('/p', true);
  assert.equal(f.requests.length, 2);
  const 图 = 树();
  图.节点们.N2.上一层 = null;
  图.节点们.N2.独立摆放 = { x: -51, y: 337 };
  f.requests[1]({ tree: 图 });
  await 新;
  f.requests[0]({ tree: 树() });
  await 旧;
  const 节 = f.projects.get('/p').tree.nodes.find(n => n.node_id === 'N2');
  assert.equal(节.上一层, null);
  assert.deepEqual(节.独立摆放, { x: -51, y: 337 });
});

test('旧服务拒绝独立摆放时，先真正断开上级再记落点。若断开失败则保留原关系', async () => {
  const 项目 = '/p/游戏', tree = 台树({ ...树(), project: 项目 });
  const 请求 = [], 记住 = [], latest = { current: { tree } };
  let 拒绝断开 = true;
  const context = vm.createContext({
    latest, projects: new Map([[项目, { tree }]]), 译: s => s,
    记旧版坐标: (...args) => 记住.push(args),
    loadProject: async () => 请求.push('重读'),
    fetch: async (_, { body }) => {
      const 操作 = JSON.parse(body);
      请求.push(操作);
      return { json: async () => 操作.动作 === '摆放独立节点' ? { ok: false, message: '节点不支持独立摆放' }
        : 拒绝断开 ? { ok: false, message: '无法断开' } : { ok: true, value: { 挪了: true } } };
    },
  });
  vm.runInContext(source.slice(source.indexOf('latest.current.平台 = async'), source.indexOf('latest.current.operate = async')), context);
  const 操作 = { 动作: '摆放独立节点', 编号: 'N2', x: -27, y: 105 };
  await assert.rejects(latest.current.平台(操作), /无法断开/);
  assert.equal(记住.length, 0);
  拒绝断开 = false;
  请求.length = 0;
  await latest.current.平台(操作);
  assert.deepEqual(请求, [{ ...操作, 项目 }, { 动作: '挪节点', 编号: 'N2', 上一层: null, 项目 }, '重读']);
  assert.deepEqual(记住.map(([项目, 编号, { x, y }]) => [项目, 编号, x, y]), [[项目, 'N2', -27, 105]]);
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

test('同一版只应用一次增量，保留未变节点和图纸字段，晚到的 HTTP 不回退状态', async () => {
  const f = fixture(), 项目 = '/p';
  const 图 = 树();
  f.api.remember({ tree: 图, treeRevision: 8 }, 项目, { tree: 0 });
  const 读取 = f.api.loadProject(项目, true);
  const 更新 = { type: 'blueprint.tree_delta', 项目, baseRevision: 8, treeRevision: 10,
    fields: { 连线们: [] }, nodes: { N1: 树('在做').节点们.N1 } };
  f.send(更新);
  const 新 = f.projects.get(项目);
  assert.equal(新.tree.nodes[0].状态, '在做');
  assert.equal(新.raw.节点们.N2, 图.节点们.N2);
  assert.equal(新.tree.无连线表, false);
  f.send(更新);
  f.requests[0]({ tree: 图, treeRevision: 8 });
  assert.equal(await 读取, 新);
  assert.equal(f.projects.get(项目), 新);
});

test('丢失增量基线后合并核对，名册自带推送时不另读', async () => {
  const f = fixture(), 项目 = '/p';
  f.api.remember({ tree: 树(), treeRevision: 8 }, 项目, { tree: 0 });
  f.send({ type: 'blueprint.roster_changed', 项目, treeScheduled: true });
  for (const treeRevision of [12, 13])
    f.send({ type: 'blueprint.tree_delta', 项目, baseRevision: 11, treeRevision, nodes: {} });
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(f.requests.length, 1);
  f.requests[0]({ tree: 树('在做'), treeRevision: 13 });
  await new Promise(resolve => setTimeout(resolve, 260));
  assert.equal(f.requests.length, 1);
  assert.equal(f.projects.get(项目).revision, 13);
});

test('重连后重新计版，旧连接发出的请求即使版本号更大也不能覆盖新图', async () => {
  const f = fixture(), 项目 = '/p';
  f.api.stream.onopen();
  f.api.remember({ tree: 树(), treeRevision: 51 }, 项目, { tree: 0 });
  const 旧 = f.api.loadProject(项目, true);
  f.api.stream.onerror();
  f.api.stream.onopen();
  f.requests[1]({ tree: 树('在做'), treeRevision: 1 });
  f.requests[0]({ tree: 树(), treeRevision: 52 });
  assert.equal((await 旧).revision, 1);
  assert.equal(f.projects.get(项目).tree.nodes[0].状态, '在做');
  assert.equal(f.projects.get(项目).error, '');
});

test('初次读图期间收到更新，旧快照到达后核对缺失的版本', async () => {
  const f = fixture(), 项目 = '/p';
  const 初次 = f.api.loadProject(项目);
  f.send({ type: 'blueprint.tree_delta', 项目, baseRevision: 4, treeRevision: 5, nodes: {} });
  f.requests[0]({ tree: 树(), treeRevision: 4 });
  await 初次;
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(f.requests.length, 2);
  f.requests[1]({ tree: 树('在做'), treeRevision: 5 });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(f.projects.get(项目).revision, 5);
});

test('批量启停 100 张卡时每个动作单独反馈，项目仅核对一次，单卡操作仍立即核对', async () => {
  for (const 启动 of [false, true]) {
    const nodes = Array.from({ length: 100 }, (_, i) => ({ 号: 'N' + i, 状态: 启动 ? '没开始' : '在做' }));
    const latest = { current: { tree: { project: '/p', nodes } } }, 重读 = [], 操作们 = [], 提示 = [];
    const pendingOperations = { current: new Set() };
    const context = vm.createContext({
      latest, pendingOperations, redrawOperations() {}, templateDraft: null, 译: s => s, setNotice: s => 提示.push(s),
      loadProject: async root => 重读.push(root),
      fetch: async (_, { body }) => {
        const 操作 = JSON.parse(body);
        操作们.push(操作);
        return { json: async () => 操作.编号 === 'N10' ? { ok: false, message: '该节点已移除' } : { ok: true } };
      },
    });
    vm.runInContext(source.slice(source.indexOf('latest.current.平台 = async'), source.indexOf('/** 删除：先问')), context);
    await (启动 ? latest.current.全部开始() : latest.current.全部暂停());
    assert.equal(操作们.length, 100);
    assert.ok(操作们.every(操作 => 操作.动作 === (启动 ? '开始' : '暂停')));
    assert.equal(提示.at(-1), '该节点已移除');
    assert.equal(pendingOperations.current.size, 0);
    assert.deepEqual(重读, ['/p']);
    await latest.current.operate('N1', 'stop');
    assert.deepEqual(重读, ['/p', '/p']);
  }
});

test('两列各十个项目滚到底后，再回到首屏仍复用原树', async () => {
  const f = fixture(), 源 = f.api.首页项目源;
  const 路径们 = Array.from({ length: 20 }, (_, i) => '/项目/' + i);
  const 加载们 = 路径们.map(路径 => 源.加载(路径));
  for (const 完成 of f.requests) 完成({ tree: 树() });
  const 项目们 = await Promise.all(加载们);
  for (const [i, 路径] of 路径们.entries()) assert.equal(源.取(路径), 项目们[i].tree);
  await Promise.all(路径们.map(路径 => 源.加载(路径)));
  assert.equal(f.requests.length, 20);
});
