// 队员（11-27，节点用 dsh 的 subagent 开出来的子会话，编号 N5.1）：上图、挂在开它的节点后面、排在它自己的下一层后面；拖不动、不能当落点、不能换类型。
import test from 'node:test';
import assert from 'node:assert/strict';
import { 台树, 层次, 排台树, 台树规格 } from './台树.js';
import { 命中接入, 虚座位 } from './拖节点.js';
import { 能换类型 } from './加节点.js';

const 后台树 = {
  project: '/p', 根们: ['N1'],
  节点们: {
    N1: { 编号: 'N1', 类型: '专家', 大师: 'team', 名字: '带队', 上一层: null, 序: 0, 下一层们: ['N7', 'N2', 'N1.1', 'N1.2'], 状态: '在做', 会话: 's1' },
    N2: { 编号: 'N2', 类型: '普通', 名字: '前端', 上一层: 'N1', 序: 1, 下一层们: [], 状态: '没开始', 会话: '' },
    N7: { 编号: 'N7', 类型: '普通', 名字: '后端', 上一层: 'N1', 序: 0, 下一层们: [], 状态: '没开始', 会话: '' },
    'N1.2': { 编号: 'N1.2', 类型: '普通', 名字: '查资料', 上一层: 'N1', 序: 0, 下一层们: [], 状态: '停了', 会话: 'c2', 队员: true, 由: 'dsh', 版本数: 0 },
    'N1.1': { 编号: 'N1.1', 类型: '普通', 名字: '写测试', 上一层: 'N1', 序: 0, 下一层们: [], 状态: '在做', 会话: 'c1', 队员: true, 由: 'dsh', 版本数: 0 },
  },
};

test('队员挂在开它的节点后面，排在它自己的下一层后面、照开出来的先后；带着会话、状态、队员标记', () => {
  const 树 = 台树(后台树);
  const { 下 } = 层次(树.nodes);
  assert.deepEqual(下.get('N1').map(n => n.node_id), ['N7', 'N2', 'N1.1', 'N1.2']);
  const 员 = 树.nodes.find(n => n.node_id === 'N1.1');
  assert.deepEqual([员.号, 员.会话, 员.状态, 员.队员, 员.上一层], ['N1.1', 'c1', '在做', true, 'N1']);
  assert.deepEqual(层次(台树(树).nodes).下.get('N1').map(n => n.node_id), ['N7', 'N2', 'N1.1', 'N1.2'], '已经折过的再折一次，先后不变');
  const 果 = 排台树(树.nodes, { 宽: () => 200, 高: () => 74 }, 台树规格);
  assert.ok(果.线们.some(线 => 线.从 === 'N1' && 线.到 === 'N1.1') || 果.pos['N1.1'].y > 果.pos.N1.y, '画在 N1 下面一排');
});

test('队员拖不动、不能当落点；不能换类型', () => {
  const 树 = 台树(后台树), vis = 树.nodes;
  const 尺 = { 宽: () => 200, 高: () => 74 }, 果 = 排台树(vis, 尺, 台树规格);
  const 中 = id => ({ x: 果.pos[id].x + 100, y: 果.pos[id].y + 37 });
  assert.equal(命中接入(中('N2'), { 果, 尺, 拖的: 'N1.1', vis }), null, '拿起队员：哪里都落不了');
  const 落 = 命中接入(中('N1.1'), { 果, 尺, 拖的: 'N2', vis });
  assert.ok(!落 || 落.上一层 !== 'N1.1', '别的节点不会接到队员后面');
  assert.equal(能换类型({ ...vis.find(n => n.node_id === 'N1.1'), 状态: '没开始' }), false);
  assert.equal(能换类型(vis.find(n => n.node_id === 'N2')), true);
});

test('同级卡换序时，正式节点排在队员前，队员不占提交的序号', () => {
  const vis = 台树(后台树).nodes;
  const 尺 = { 宽: () => 200, 高: () => 74 };
  for (const 方向 of ['竖', '横']) {
    const 规格 = { ...台树规格, 方向 };
    const 果 = 排台树(vis, 尺, 规格);
    const 场 = 拖的 => ({ 果, 尺, 拖的, vis, 规格 });
    const 末 = 果.pos.N2;
    const 点 = 方向 === '竖' ? { x: 末.x + 196, y: 末.y + 37 } : { x: 末.x + 100, y: 末.y + 68 };
    assert.equal(命中接入({ x: 果.pos['N1.2'].x + 100, y: 果.pos['N1.2'].y + 35 }, 场('N7')).回原位, true);
    assert.equal(命中接入(点, 场('N2')), null, '已经排在正式节点的最后');
    const 落 = 命中接入(点, 场('N7'));
    assert.deepEqual(落, { 上一层: 'N1', 序: 1, 同层目标: 'N2', 同层侧: '后', 命中卡: 'N2', 边: 方向 === '竖' ? 'right' : 'bottom' });
    const 首 = 果.pos['N1.1'];
    const 座 = 虚座位(落, 场('N7'));
    if (方向 === '竖') assert.equal(座.x + 座.w + 规格.列缝, 首.x);
    else assert.equal(座.y + 座.h + (规格.行缝 ?? 16), 首.y);
    assert.ok(座.让.every(卡 => !卡.id.startsWith('N1.')), '同一排换位后，队员留在原位');
  }
});

test('Codex、Claude Code 自己开的队员（11-27）：照它那一家的类型画（卡顶 Codex／Claude Code），编号 N5.1，带着队员标记和「由」', () => {
  const 树 = 台树({ project: '/p', 根们: ['N5'], 节点们: {
    N5: { 编号: 'N5', 类型: 'codex', 名字: '美术', 上一层: null, 序: 0, 下一层们: ['N5.1', 'N5.2'], 状态: '在做', 会话: '' },
    'N5.1': { 编号: 'N5.1', 类型: 'codex', 名字: '画图', 上一层: 'N5', 序: 0, 下一层们: [], 状态: '在做', 会话: 'thread-1', 队员: true, 由: 'codex' },
    'N5.2': { 编号: 'N5.2', 类型: 'claude-code', 名字: '查', 上一层: 'N5', 序: 0, 下一层们: [], 状态: '交了', 会话: 'task-1', 队员: true, 由: 'claude-code' },
  } });
  const 们 = 树.nodes.filter(n => n.队员).map(n => [n.号, n.类型, n.由, n.上一层]);
  assert.deepEqual(们, [['N5.1', 'codex', 'codex', 'N5'], ['N5.2', 'claude-code', 'claude-code', 'N5']]);
});
