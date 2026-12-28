import test from 'node:test';
import assert from 'node:assert/strict';
import { 删除说明 } from './删节点.js';
import { 节点回收站 } from './节点回收站.js';

test('删除框：后面还有节点的，说清一起删几个，一行一个列出来', () => {
  const 说 = 删除说明({ 编号们: ['N2', 'N4', 'N6'], 名字们: ['美术', 'boss 一', 'boss 二'] });
  assert.equal(说.标题, '删除「美术」？');
  assert.match(说.说明, /2 个节点会一起删掉/);
  assert.deepEqual(说.行们, [{ 号: 'N2', 名字: '美术' }, { 号: 'N4', 名字: 'boss 一' }, { 号: 'N6', 名字: 'boss 二' }]);
});

test('只删它自己：不说一起删', () => {
  const 说 = 删除说明({ 编号们: ['N3'], 名字们: [''] });
  assert.equal(说.标题, '删除「N3」？');
  assert.doesNotMatch(说.说明, /一起/);
});

test('已建项目的删除确认指向可恢复的节点回收站', () => {
  const 说 = 删除说明({ 编号们: ['N3', 'N4'], 可回收: true });
  assert.match(说.说明, /1 个节点会一起移入回收站/);
});

test('回收站条目只提供恢复和永久删除', () => {
  const 状态 = [true, [{ 编号: 'N3', 名字: '旧节点' }]];
  const React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children: children.flat(Infinity).filter(Boolean) }),
    useRef: () => ({ current: null }), useId: () => 'trash', useEffect() {},
    useState: 初始 => [状态.length ? 状态.shift() : 初始, () => {}],
  };
  const 遍历 = node => typeof node === 'object' ? [node, ...node.children.flatMap(遍历)] : [];
  const 回收站 = 节点回收站({ React });
  const 入口 = 遍历(回收站).find(node => node.props.className === 'bpc-trash-toggle');
  assert.equal(入口.children[0].type, 'svg');
  assert.deepEqual(入口.children[1].children, ['回收站']);
  const 条目 = 遍历(回收站).find(node => node.props.className === 'bpc-trash-row');
  assert.equal(条目.props.draggable, undefined);
  assert.equal(条目.props.onDragStart, undefined);
  const 按钮 = 遍历(条目).filter(node => node.type === 'button');
  assert.deepEqual(按钮.map(node => node.children[0].type), ['svg', 'svg']);
  assert.deepEqual(按钮.map(node => node.props.title), ['恢复', '永久删除']);
  assert.deepEqual(按钮.map(node => node.props['aria-label']), ['恢复 N3 旧节点', '永久删除 N3 旧节点']);
  assert.equal(条目.children[0].props.title, 'N3 旧节点');
});
