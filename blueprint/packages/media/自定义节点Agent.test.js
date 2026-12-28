import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { Agent管理目录 } from '../defaults/src/外部agent/目录.js';
import { use作品书架, 商店搜索栏, 商店收藏筛选, 个人作品卡, 用作品互动 } from '../../../viewer/商店浏览.js';

const source = readFileSync(new URL('../../../viewer/资源操作.js', import.meta.url), 'utf8') + '\n' + readFileSync(new URL('./节点列表.js', import.meta.url), 'utf8') + '\n' + readFileSync(new URL('./大师页.js', import.meta.url), 'utf8');
const walk = node => !node || typeof node !== 'object' ? [] : [node, ...node.children.flat(Infinity).flatMap(walk)];
const textOf = node => typeof node === 'string' ? node : (node?.children || []).flat(Infinity).map(textOf).join('');
const tick = () => new Promise(setImmediate);

test('切换 Agent 保留岗位页和各自模型，高级插槽随已保存的 DeepSeek Harness 出现', async () => {
  const hooks = [];
  const window = new EventTarget();
  let 更新次数 = 0;
  window.addEventListener('blueprint-masters-changed', () => 更新次数++);
  const 内置 = { 名: '图纸大师', 自带: true, 仓库: true, Agent: 'dsh', 技能们: [], 一句: '', 岗位页: '' };
  let cursor, effects, saved, 冲突 = false, 保存次数 = 0;
  const 缓存 = new Map(), 计时 = new Set();
  const localStorage = { get length() { return 缓存.size; }, key: i => [...缓存.keys()][i],
    getItem: k => 缓存.get(k) ?? null, setItem: (k,v) => 缓存.set(k,v), removeItem: k => 缓存.delete(k) };
  const 草稿 = () => [...缓存.keys()].filter(k => k.startsWith('blueprint.masterDraft.'));
  const 等自动保存 = async () => {
    const 队列 = [...计时]; 计时.clear();
    队列.forEach(fn => fn());
    await tick();
  };
  const React = {
    useState(initial) {
      const i = cursor++;
      if (!(i in hooks)) hooks[i] = typeof initial === 'function' ? initial() : initial;
      return [hooks[i], next => { hooks[i] = typeof next === 'function' ? next(hooks[i]) : next; }];
    },
    useRef(value) { return hooks[cursor++] ||= { current: value }; },
    useEffect(effect, deps) {
      const i = cursor++, previous = hooks[i];
      if (!previous || deps.some((value, index) => !Object.is(value, previous.deps[index]))) {
        hooks[i] = { deps };
        effects.push(() => { previous?.cleanup?.(); hooks[i].cleanup = effect(); });
      }
    },
  };
  const Page = runInNewContext(source + '\n大师页;', {
    use作品书架, 商店搜索栏, 商店收藏筛选, 个人作品卡, 用作品互动, Agent管理目录, React, AbortController, Event, CustomEvent, window, 技能情境: [],
    localStorage, setTimeout: fn => { 计时.add(fn); return fn; }, clearTimeout: fn => 计时.delete(fn),
    译: (text, args) => text.replace('{name}', args?.name ?? '{name}'), 译境: (_, text) => text, 版本操作栏: 'release-bar', use界面语言() {},
    h: (type, props, ...children) => ({ type, props: props || {}, children }),
    __blueprintShared: { 模型挑选: 'dsh-model', 外部模型选择: 'external-model', 专家插槽页: 'slots' },
    async fetch(url, options) {
      const 状态 = { 开关: { dsh: true, codex: true }, 就绪: { codex: true } };
      let value = url.endsWith('/status') ? 状态 : { 大师们: saved ? [内置, saved] : [内置] };
      if (options.method === 'POST') {
        if (冲突) return { ok:false, status:409, json:async () => ({ ok:false, message:'节点已在别处修改' }) };
        saved = { ...JSON.parse(options.body), 岗位指纹:String(++保存次数) };
        value = { 大师: saved, 大师们: [内置, saved] };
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
  button('← 我的节点').props.onClick();
  const 卡片 = walk(render()).filter(x => x.type === 'article');
  const 操作 = 卡 => walk(卡).filter(x => x.type === 'button').map(x => x.props['aria-label'] || textOf(x));
  assert.deepEqual(操作(卡片[0]), ['加星标 图纸大师', '使用', '「图纸大师」的更多操作', '新建副本']);
  assert.deepEqual(操作(卡片[1]).slice(-7), ['使用', '「PPT 制作」的更多操作', '修改', '新建副本', '历史版本', '发布到 Printhub', '删除']);
  assert.equal(walk(卡片[1]).some(x => x.props.className === 'bp-library-eye'), false);
  button('删除').props.onClick();
  const 回收框 = find(node => node.type?.name === '资源回收确认框');
  assert.equal(回收框.props.名, 'PPT 制作');
  assert.equal(button('移入回收站'), undefined);
  回收框.props.关闭();
  assert.equal(find(node => node.type?.name === '资源回收确认框'), undefined);
  button('新建副本').props.onClick();
  const 命名框 = find(x => x.type?.name === '资源命名框');
  assert.equal(命名框.props.kind, 'node');
  assert.equal(命名框.props.原名, '图纸大师');
  命名框.props.关闭();
  assert.equal(find(x => x.type?.name === '资源命名框'), undefined);
  let 选用;
  window.addEventListener('blueprint-use-master', e => { 选用 = e.detail.名; });
  button('使用').props.onClick();
  assert.equal(选用, '图纸大师');
  find(node => node.props['aria-label'] === '修改 · PPT 制作').props.onClick();

  assert.equal(更新次数, 2);
  render(false);
  window.dispatchEvent(new Event('blueprint-master-create'));
  assert.ok(walk(render(false)).some(node => node.type === 'h2' && textOf(node) === '修改「PPT 制作」'));
  render(true);
  assert.equal(field('名称').props.value, '');

  window.dispatchEvent(new Event('blueprint-master-browse'));
  assert.ok(button('新建'), '更多专家节点打开现有专家列表，而不是新建表单');
  find(node => node.props['aria-label'] === '修改 · PPT 制作').props.onClick();
  render(false);
  window.dispatchEvent(new CustomEvent('blueprint-open-left-tab', { detail: { tab: 'masters', 浏览: true } }));
  assert.ok(walk(render(false)).some(node => node.type === 'h2' && textOf(node) === '修改「PPT 制作」'));
  render(true);
  assert.ok(button('新建'), '从未显示的页签进入时也应打开列表');
  await tick();

  button('新建').props.onClick();
  change(field('岗位页'), '未起名的思路');
  await 等自动保存();
  assert.equal(保存次数, 2);
  assert.equal(草稿().length, 1);
  button('← 我的节点').props.onClick();
  button('继续编辑草稿 · 未命名节点').props.onClick();
  assert.equal(field('岗位页').props.value, '未起名的思路');
  change(field('名称'), '整理需求');
  change(field('岗位页'), '先阅读需求');
  change(field('岗位页'), '先阅读需求再列出问题');
  assert.equal(计时.size, 1);
  await 等自动保存();
  assert.equal(saved.自动, true);
  assert.equal(saved.岗位页, '先阅读需求再列出问题');
  assert.equal(保存次数, 3);
  assert.equal(草稿().length, 0);
  assert.equal(find(x => x.type === 'release-bar').props.revision, '3');

  change(field('岗位页'), '立即保存');
  const 键 = Object.assign(new Event('keydown', { cancelable:true }), { key:'s', metaKey:true });
  window.dispatchEvent(键);
  await tick();
  assert.ok(键.defaultPrevented);
  assert.equal(saved.基于, '3');
  assert.equal(saved.岗位页, '立即保存');
  assert.equal(计时.size, 0);

  change(field('岗位页'), '打开历史前保存');
  await find(x => x.type === 'release-bar').props.ensureSaved();
  assert.equal(saved.岗位页, '打开历史前保存');
  change(field('岗位页'), '切页前保存');
  render(false);
  await tick();
  assert.equal(saved.岗位页, '切页前保存');
  render(true);
  await tick();
  change(field('名称'), '临时改名');
  await 等自动保存();
  assert.equal(saved.名, '整理需求');
  assert.equal(草稿().length, 1);
  change(field('名称'), '整理需求');
  冲突 = true;
  change(field('岗位页'), '冲突时留作本机草稿');
  await 等自动保存();
  assert.equal(saved.岗位页, '切页前保存');
  assert.equal(草稿().length, 1);
  assert.ok(button('另存为副本'));
  await assert.rejects(find(x => x.type === 'release-bar').props.ensureSaved(), /请先保存修改/);
});
