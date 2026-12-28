import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { 生成跟线帧 } from './动画连线.js';
import { ELK路径, ELK图纸输入, ELK图纸输出 } from './ELK排版.js';
import { 台树规格 } from './台树.js';

const 尺 = { 宽: () => 200, 高: () => 88 };
const Worker源码 = await readFile(new URL('../studio/vendor/elkjs/elk-worker-0.12.2.min.js', import.meta.url), 'utf8');
const worker = { postMessage: () => {}, setTimeout, clearTimeout, console };
runInNewContext(`self = globalThis;\n${Worker源码}`, worker);
worker.onmessage({ data: { id: 0, cmd: 'register', algorithms: ['layered'] } });

const 排版 = 图 => {
  let 消息;
  worker.postMessage = data => { 消息 = data; };
  const 请求 = JSON.stringify({ id: 1, cmd: 'layout', graph: 图, options: {} });
  runInNewContext(`self.onmessage({ data: ${请求} })`, worker);
  assert.ok(消息?.data, 消息?.error?.message);
  return structuredClone(消息.data);
};

function 密集图纸() {
  const 上游 = Array.from({ length: 8 }, (_, i) => `上游-${i}`);
  const 下游 = Array.from({ length: 12 }, (_, i) => `下游-${i}`);
  const 连线们 = 上游.map(到 => ({ 从: '起点', 到 }));
  for (const [i, 到] of 下游.entries()) {
    const 们 = i < 2 ? 上游.slice(0, 3) : 上游.filter((_, j) => (i * 3 + j * 7) % 11 < 5);
    连线们.push(...们.map(从 => ({ 从, 到 })), { 从: 到, 到: '终点' });
  }
  const 节点们 = ['起点', ...上游, ...下游, '终点'].map((node_id, 序) => ({ node_id, 序 }));
  return { 节点们, 连线们 };
}

for (const 方向 of ['横', '竖']) test(`ELK ${方向}排的密集分层图保留每条实际连线，卡片和线不互相遮盖`, () => {
  const { 节点们, 连线们 } = 密集图纸();
  const 输入 = ELK图纸输入(节点们, 连线们, 尺, { ...台树规格, 方向 });
  const { pos, 路径们, 汇合落点们 } = ELK图纸输出(输入, 排版(输入.图));
  const 边键 = ({ 从, 到 }) => `${从}→${到}`;
  assert.deepEqual([...new Set(Array.from(路径们, l => [...l.真实边]).flat().map(边键))].sort(), 连线们.map(边键).sort());
  const 共用 = 汇合落点们.find(l => l.目标们.includes('下游-0'));
  assert.deepEqual(共用.源们, ['上游-0', '上游-1', '上游-2']);
  assert.deepEqual(共用.目标们, ['下游-0', '下游-1']);
  assert.ok(路径们.some(l => l.汇合 && l.真实边.length === 6));

  const 盒们 = 节点们.map(n => ({ ...pos[n.node_id], w: 尺.宽(n), h: 尺.高(n), id: n.node_id }));
  const 交叠 = (a, b, c, d) => Math.min(b, d) - Math.max(a, c) > .01;
  const 内 = (x, a, b) => a + .01 < x && x < b - .01;
  for (const [i, a] of 盒们.entries()) for (const b of 盒们.slice(i + 1)) {
    assert.ok(!(交叠(a.x, a.x + a.w, b.x, b.x + b.w) && 交叠(a.y, a.y + a.h, b.y, b.y + b.h)), `${a.id} 与 ${b.id} 重叠`);
  }
  for (const { 点们: [a, b] } of 路径们) for (const c of 盒们) {
    const 穿卡 = a.y === b.y ? 内(a.y, c.y, c.y + c.h) && 交叠(a.x, b.x, c.x, c.x + c.w)
      : 内(a.x, c.x, c.x + c.w) && 交叠(a.y, b.y, c.y, c.y + c.h);
    assert.equal(穿卡, false, `路线穿过 ${c.id}`);
  }
});

for (const 方向 of ['横', '竖']) test(`${方向}排五分支在其他节点变动时保留原折点和接点，整体移动时同步平移`, () => {
  const 编号们 = ['N1', 'N18', 'N23', 'N21', 'N19.2', 'N19.1'];
  const 节点们 = 编号们.map((node_id, 序) => ({ node_id, 序 }));
  const 输入 = ELK图纸输入(节点们, 编号们.slice(1).map(到 => ({ 从: 'N1', 到 })), 尺, { ...台树规格, 方向 });
  const { pos, 线路组, 路径们, 接点们 } = ELK图纸输出(输入, 排版(输入.图));
  const 卡们 = Object.fromEntries(编号们.map(id => [id, { ...pos[id], w: 尺.宽(), h: 尺.高() }]));
  const 静 = { 方向, 记录: { 卡们, 线路组 }, 路径们: 路径们.map(l => ({ ...l, d: ELK路径(l.点们) })), 接点们 };
  const 帧 = 生成跟线帧(静);
  const 偏 = { x: 13, y: 25 };
  assert.ok(接点们.length > 0);
  const 未动 = 帧(new Map([['N5', 偏]]));
  assert.deepEqual(未动.路径们, 静.路径们);
  assert.deepEqual(未动.接点们, 接点们);
  const 动 = 帧(new Map(编号们.map(id => [id, 偏])));
  const 移 = p => ({ x: p.x + 偏.x, y: p.y + 偏.y });
  assert.deepEqual(动.路径们.map(l => l.d), 路径们.map(l => ELK路径(l.点们.map(移))));
  assert.deepEqual(动.接点们, 接点们.map(移));
  assert.equal(帧(new Map()), 静);
});
