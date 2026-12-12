import test from 'node:test';
import assert from 'node:assert/strict';
import { 在做的卡, BlueprintRunningIndicator } from './当前运行.js';

const 卡 = (号, 状态, extra = {}) => ({ node_id: 号, 号, 名字: '名' + 号, 描述: '做' + 号, 类型: '普通', 状态, ...extra });
const 图 = [卡('N1', '在做'), 卡('N2', '交了'), 卡('N3', '在做', { 类型: 'claude-code' }), 卡('N4', '等你'), 卡('灰1', '在做', { 灰: true }), 卡('N5', '在做', { 类型: 'codex' })];

/** 不装 React：组件照常调用，树结构直接拿来看。`open` 是那一列开着没有。 */
function 画(props, { open = false } = {}) {
  let 第几 = 0;
  const React = {
    createElement: (type, p, ...children) => ({ type, props: p || {}, children: children.flat(Infinity).filter(x => x != null && x !== false) }),
    useState: initial => [第几++ === 0 ? open : initial, () => {}],
    useRef: () => ({ current: null }), useId: () => 'id', useEffect() {}, useSyncExternalStore: (_s, get) => get(),
    Fragment: 'Fragment',
  };
  return BlueprintRunningIndicator({ React, ...props });
}
const 找 = (node, pred, out = []) => { if (node && typeof node === 'object') { if (pred(node)) out.push(node); for (const c of node.children || []) 找(c, pred, out); } return out; };
const 字 = node => typeof node === 'string' || typeof node === 'number' ? String(node) : (node?.children || []).map(字).join('');

test('LIVE 数的是图上标「在做」的卡（11-28）：和卡片同一份数据，方案里还灰着的不算，Codex、Claude Code 一样算', () => {
  assert.deepEqual(在做的卡(图).map(n => n.号), ['N1', 'N3', 'N5']);
  assert.deepEqual(在做的卡(undefined), []);
  const 钮 = 找(画({ nodes: 图 }), n => n.props?.className === 'bpc-running-toggle')[0];
  assert.equal(字(钮), 'LIVE3');
  assert.equal(钮.props['data-active'], '');
  const 空 = 找(画({ nodes: [卡('N1', '交了')] }), n => n.props?.className === 'bpc-running-toggle')[0];
  assert.equal(字(空), 'LIVE0', '没有在做的就是 0，不是「—」');
  assert.equal(空.props['data-active'], undefined);
});

test('点开的那一列：每张在做的卡一行，点一行＝点那张卡，停止和卡上的停同一个；停着的那一行钮灰掉', () => {
  const 点了 = [], 停了 = [];
  const 树 = 画({ nodes: 图, open: n => 点了.push(n.号), stop: n => 停了.push(n.号), busy: n => n.号 === 'N3' }, { open: true });
  const 行们 = 找(树, n => n.props?.className === 'bpc-running-row');
  assert.equal(行们.length, 3);
  assert.match(字(行们[1]), /N3 名N3/);
  assert.match(字(行们[1]), /Claude Code/);
  assert.match(字(行们[1]), /停止中/);
  找(行们[0], n => n.props?.className === 'bpc-running-main')[0].props.onClick();
  找(行们[2], n => n.props?.className === 'bpc-running-stop')[0].props.onClick();
  assert.deepEqual([点了, 停了], [['N1'], ['N5']]);
  assert.equal(找(行们[1], n => n.props?.className === 'bpc-running-stop')[0].props.disabled, true);
  const 空 = 画({ nodes: [] }, { open: true });
  assert.match(字(空), /没有正在运行的/);
});
