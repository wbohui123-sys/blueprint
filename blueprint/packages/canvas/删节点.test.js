import test from 'node:test';
import assert from 'node:assert/strict';
import { 删除说明 } from './删节点.js';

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
