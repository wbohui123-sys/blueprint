// Codex、Claude Code 卡的选中框（11-29 用户：「codex 节点与 claude 节点的打开状态继承到下一个项目」）：
// 它们没有 dsh 会话，画布自己记点的是哪一张；节点编号各项目重着用，换了项目就得放下。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('./画布.js', import.meta.url), 'utf8');
const 点外部 = source.split('\n').find(line => line.includes('current.外部选中 = 外部 ?'));
assert.ok(点外部);
const 起 = source.indexOf('      React.useLayoutEffect(() => {\n        const 外 = latest.current.外部选中;');
const 跟选中 = source.slice(起, source.indexOf('/* 每次渲染器画完', 起));

function 画布() {
  const latest = { current: { 外部选中: null, tree: null, sessionId: null } };
  const 框住 = [];
  const mirrorRef = { current: { select: id => 框住.push(id ?? null) } };
  const 记 = new Function('current', 'id', 'doc', '外部', 点外部);
  const 跟 = new Function('React', 'latest', 'mirrorRef', 'sessionId', 'data', 'view', 跟选中);
  const 看 = (项目, sessionId) => {
    latest.current.tree = { project: 项目 };
    latest.current.sessionId = sessionId;
    跟({ useLayoutEffect: 做 => 做() }, latest, mirrorRef, sessionId, { tree: 项目 ? { project: 项目 } : null }, 'canvas');
    return 框住.at(-1);
  };
  return { 看, 点: id => 记(latest.current, id, { root: latest.current.tree?.project }, true) };
}

test('点过的外部卡在本项目里一直框着（树刷新也一样）', () => {
  const { 看, 点 } = 画布();
  看('/a', 's1');
  点('N2');
  assert.equal(看('/a', 's1'), 'N2');
  assert.equal(看('/a', 's1'), 'N2');
});

test('换到别的项目、会话没变：同编号的卡不框，切回来也不再框', () => {
  const { 看, 点 } = 画布();
  看('/a', 's1');
  点('N2');
  assert.equal(看('', 's1'), 's1', '读下一个项目的树时就放下了');
  assert.equal(看('/b', 's1'), 's1');
  assert.equal(看('/a', 's1'), 's1');
});

test('下一个项目的树已经读过（直接换过去）也一样放下', () => {
  const { 看, 点 } = 画布();
  看('/a', 's1');
  点('N2');
  assert.equal(看('/b', 's1'), 's1');
});

test('在本项目里换了对话照旧放下', () => {
  const { 看, 点 } = 画布();
  看('/a', 's1');
  点('N2');
  assert.equal(看('/a', 's2'), 's2');
});

test('首次会话的推送和导航不论谁先抵达，选中框一直属于刚点的卡', () => {
  for (const 导航先到 of [true, false]) {
    const 请求 = Symbol(), 待选 = { id: 'N3', 版: 1, 原会话: 's1', 会话: 's3', 项目: '/p', 请求 };
    const latest = { current: { 待选, 打开节点请求: 请求 } };
    const 跟 = new Function('React', 'latest', 'mirrorRef', 'sessionId', 'data', 'view', 跟选中);
    const 看 = (session, registered) => {
      let 框;
      const tree = { project: '/p', nodes: [{ node_id: 'N3', 当前版: 1, 会话: registered ? 's3' : null }] };
      跟({ useLayoutEffect: 做 => 做() }, latest, { current: { select: id => { 框 = id; } } }, session, { tree }, 'canvas');
      return 框;
    };
    assert.equal(看('s1', false), '节点:N3');
    assert.equal(导航先到 ? 看('s3', false) : 看('s1', true), 导航先到 ? '节点:N3' : 's3');
    assert.equal(看('s3', true), 's3');
    assert.equal(latest.current.待选, null);
    assert.equal(看('s4', true), 's4');
  }
});
