import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { Agent管理目录 } from '../defaults/src/外部agent/目录.js';

const source = readFileSync(new URL('./大师页.js', import.meta.url), 'utf8');
const walk = node => !node || typeof node !== 'object' ? [] : [node, ...node.children.flat(Infinity).flatMap(walk)];
const textOf = node => typeof node === 'string' ? node : (node?.children || []).flat(Infinity).map(textOf).join('');
const tick = () => new Promise(setImmediate);

test('切换 Agent 保留岗位页和各自模型，高级插槽随已保存的 DeepSeek Harness 出现', async () => {
  const hooks = [];
  const window = new EventTarget();
  let 更新次数 = 0;
  window.addEventListener('blueprint-masters-changed', () => 更新次数++);
  const plan = { 名: 'plan', Agent: 'dsh', 技能们: [], 一句: '', 岗位页: '' };
  let cursor, effects, saved;
  const React = {
    useState(initial) {
      const i = cursor++;
      if (!(i in hooks)) hooks[i] = typeof initial === 'function' ? initial() : initial;
      return [hooks[i], next => { hooks[i] = typeof next === 'function' ? next(hooks[i]) : next; }];
    },
    useEffect(effect, deps) {
      const i = cursor++, previous = hooks[i];
      if (!previous || deps.some((value, index) => !Object.is(value, previous.deps[index]))) {
        hooks[i] = { deps };
        effects.push(() => { previous?.cleanup?.(); hooks[i].cleanup = effect(); });
      }
    },
  };
  const Page = runInNewContext(source + '\n大师页;', {
    Agent管理目录, React, AbortController, Event, window, 技能情境: [],
    译: (text, args) => text.replace('{name}', args?.name ?? '{name}'), use界面语言() {},
    h: (type, props, ...children) => ({ type, props: props || {}, children }),
    __blueprintShared: { 模型挑选: 'dsh-model', 外部模型选择: 'external-model', 专家插槽页: 'slots' },
    async fetch(url, options) {
      const 状态 = { 开关: { dsh: true, codex: true }, 就绪: { codex: true } };
      let value = url.endsWith('/status') ? 状态 : { 大师们: saved ? [plan, saved] : [plan] };
      if (options.method === 'POST') {
        saved = JSON.parse(options.body);
        value = { 大师: saved, 大师们: [plan, saved] };
      }
      return { ok: true, json: async () => ({ ok: true, value }) };
    },
  });
  const render = (active = true) => {
    cursor = 0; effects = [];
    const page = Page({ active });
    effects.forEach(run => run());
    return page;
  };
  const find = predicate => walk(render()).find(predicate);
  const button = text => find(node => node.type === 'button' && textOf(node) === text);
  const field = text => find(node => node.type === 'label' && textOf(node.children[0]) === text).children[1];
  const change = (field, value) => field.props.onChange({ target: { value } });
  const 模型 = { provider: 'deepseek', model: 'deepseek-chat' };
  const 外部模型 = { model: 'gpt-5', effort: 'high' };

  button('新建').props.onClick();
  assert.equal(field('执行 Agent').props.value, 'dsh');
  const 顶部 = find(node => node.type === 'header');
  assert.ok(walk(顶部).some(node => node.type === 'button' && textOf(node) === '高级插槽'));
  const 首行 = find(node => node.props.className === 'bp-ms-runtime');
  assert.deepEqual(Array.from(walk(首行).filter(node => node.type === 'select' || node.type === 'dsh-model'), node => node.type), ['select', 'dsh-model']);
  button('高级插槽').props.onClick();
  assert.equal(textOf(find(node => node.props.role === 'status' && textOf(node).includes('进入高级插槽'))), '保存后进入高级插槽');
  change(field('名称'), 'PPT 制作');
  change(field('岗位页'), '先列出幻灯片大纲。');
  find(node => node.type === 'dsh-model').props.set选(模型);
  change(field('执行 Agent'), 'codex');
  assert.equal(field('岗位页').props.value, '先列出幻灯片大纲。');
  assert.doesNotMatch(textOf(render()), /高级插槽|带的技能/);
  find(node => node.type === 'external-model').props.set选(外部模型);
  change(field('执行 Agent'), 'dsh');
  assert.equal(find(node => node.type === 'dsh-model').props.选, 模型);
  change(field('执行 Agent'), 'codex');
  assert.equal(find(node => node.type === 'external-model').props.选, 外部模型);
  button('保存').props.onClick();
  await tick();
  assert.deepEqual(saved.外部模型们.codex, 外部模型);
  assert.equal(saved.Agent, 'codex');

  change(field('执行 Agent'), 'dsh');
  button('高级插槽').props.onClick();
  assert.equal(find(node => node.type === 'slots'), undefined);
  button('保存').props.onClick();
  await tick();
  assert.equal(find(node => node.type === 'slots').props.大师, 'PPT 制作');

  button('← 返回节点设置').props.onClick();
  button('← 自定义节点列表').props.onClick();
  find(node => node.props['aria-label'] === '修改 · plan').props.onClick();
  const 内置Agent = find(node => node.type === 'details' && node.props.className === 'bp-ms-fixed-agent');
  assert.equal(内置Agent.children[0].type, 'summary');
  assert.match(内置Agent.children[0].props['aria-label'], /DeepSeek Harness/);
  assert.match(textOf(内置Agent.children[1]), /plan 是 Blueprint 内置节点，固定使用 DeepSeek Harness/);
  assert.equal(find(node => node.type === 'select'), undefined);

  assert.equal(更新次数, 2);
  render(false);
  window.dispatchEvent(new Event('blueprint-master-create'));
  assert.ok(walk(render(false)).some(node => node.type === 'h2' && textOf(node) === '修改「plan」'));
  render(true);
  assert.equal(field('名称').props.value, '');
});
