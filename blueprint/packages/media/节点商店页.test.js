import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { Agent管理目录 } from '../defaults/src/外部agent/目录.js';
import * as 商店浏览 from '../../../viewer/商店浏览.js';
import * as 商店评价 from '../../../viewer/商店评价.js';

const source = readFileSync(new URL('../../../viewer/资源操作.js', import.meta.url), 'utf8') + '\n' + readFileSync(new URL('./节点列表.js', import.meta.url), 'utf8') + '\n' + readFileSync(new URL('./节点商店页.js', import.meta.url), 'utf8');
const scenarios = readFileSync(new URL('./技能情境.js', import.meta.url), 'utf8');
const walk = node => !node || typeof node !== 'object' ? [] : [node, ...(node.children || []).flat(Infinity).flatMap(walk)];
const textOf = node => ['string','number'].includes(typeof node) ? String(node) : (node?.children || []).flat(Infinity).map(textOf).join('');
const tick = () => new Promise(setImmediate);
const master = (id, values) => ({ id, name: id, author: 'Blueprint 示例', version: '1.0', summary: '', role: '',
  scenario: '', deliverable: '', agent: 'dsh', categories: [], skills: [], software: [], installedName: null, ...values });
const blender = master('blender', { name: 'Blender 建模', summary: '制作三维模型', categories: ['3D', '游戏', '设计'], skills: ['blender'], software: ['Blender'],
  role: '负责理解场景需求并完成三维建模', scenario: '角色、道具与场景建模', deliverable: '.blend 源文件', slots: [{ stage: '轮前', name: '理解造型要求', cue: '收到参考模型时', text: '理解模型用途及需要的资产。' }] });
const design = master('design', { name: 'UI 设计', categories: ['设计'], agent: 'codex', role: '提供界面方案', model: {model:'gpt-5',effort:'high'} });

function fixture({ failRead = false, failInstall = false, pendingInstall = false, failFavorite = false, extraRows = [], 内嵌 = false,公共参数 } = {}) {
  const hooks = [], calls = [];
  let cursor, effects, active = false, acquired = 0, rows = [blender, design, ...extraRows], resolveInstall;
  const window = new EventTarget();
  window.addEventListener('blueprint-masters-changed', () => acquired++);
  const React = {
    Fragment: Symbol('Fragment'),
    useState(initial) {
      const i = cursor++;
      if (!(i in hooks)) hooks[i] = typeof initial === 'function' ? initial() : initial;
      return [hooks[i], next => { hooks[i] = typeof next === 'function' ? next(hooks[i]) : next; }];
    },
    useRef(initial) { const i = cursor++; return hooks[i] ||= { current: initial }; },
    useEffect(effect, deps) {
      const i = cursor++, previous = hooks[i];
      if (!previous || deps.some((value, index) => !Object.is(value, previous.deps[index]))) {
        hooks[i] = { deps };
        effects.push(() => { previous?.cleanup?.(); hooks[i].cleanup = effect(); });
      }
    },
  };
  const reply = (ok, value, message) => ({ ok, json: async () => ({ ok, value, message }) });
  const Page = runInNewContext(scenarios + '\n' + source + '\n节点商店页;', {
    React, window, Event, CustomEvent, AbortController, use界面语言() {}, ...商店浏览, ...商店评价,
    译: (text, args) => text.replace(/\{(\w+)\}/g, (_, key) => args?.[key] ?? '{' + key + '}'),
    大师Agent名: type => Agent管理目录.find(item => (item.类型 || 'dsh') === type)?.名 || 'DeepSeek Harness',
    h: (type, props, ...children) => ({ type, props: props || {}, children }),
    async fetch(url, options) {
      const body = options.body && JSON.parse(options.body);
      calls.push({ url, options, body });
      if (options.method !== 'POST') {
        if (failRead) { failRead = false; return reply(false, null, '目录读取失败'); }
        return reply(true, { source: 'bundled', nodes: rows });
      }
      if (body.action === 'favorite') {
        if (failFavorite) { failFavorite = false; return reply(false, null, '当前无法写入收藏'); }
        rows = rows.map(row => row.id === body.id ? { ...row, favorite: body.favorite } : row);
        return reply(true, { kind: body.kind, id: body.id, favorite: body.favorite });
      }
      if (pendingInstall) await new Promise(resolve => { resolveInstall = resolve; });
      if (failInstall) { failInstall = false; return reply(false, null, '获取中断'); }
      const name = rows.find(row => row.id === body.id).name + '（商店）';
      rows = rows.map(row => row.id === body.id ? { ...row, installedName: name, installedVersion: body.version, acquisitions: 2 } : row);
      return reply(true, { kind: body.kind, id: body.id, version: body.version, name, acquisitions: 2 });
    },
  });
  const render = (next = active) => {
    active = next; cursor = 0; effects = [];
    const page = Page({ active, 内嵌, ...公共参数 }); effects.forEach(run => run()); return page;
  };
  const find = predicate => walk(render()).find(predicate);
  const button = name => find(node => node.type === 'button' && textOf(node) === name);
  const listRows = () => walk(render()).filter(node => node.props.className === 'bp-market-open');
  const cards = () => walk(render()).filter(node => node.props.className === 'bp-market-work');
  const text = () => textOf(render());
  return { render, find, button, listRows, cards, text, calls, window, get acquired() { return acquired; }, resolveInstall: () => resolveInstall() };
}

test('统一画廊中的节点详情复用目录，精确回写安装状态，点标签回到来源页',async()=>{
  const 记录=[];
  const 公共参数={
    初始节点:'blender',公共来源:'bundled',公共目录:[{...blender,tags:['灯光']},design],
    返回画廊:名=>记录.push(名),返回标题:'Myhub',获取完成:改=>{公共参数.公共目录=公共参数.公共目录.map(改);},
  };
  const f=fixture({内嵌:true,公共参数});
  f.render(true);await tick();
  assert.deepEqual(f.calls,[]);
  assert.ok(f.button('← Myhub'));
  f.button('安装').props.onClick();
  await tick();
  assert.equal(f.calls.length,1);
  assert.equal(公共参数.公共目录[0].installedName,'Blender 建模（商店）');
  assert.equal(公共参数.公共目录[1].installedName,null);
  f.button('#灯光').props.onClick();
  assert.deepEqual(记录,['灯光']);
});

test('嵌入首页资源区时复用节点卡和筛选，页签由外层统一提供', async () => {
  const f = fixture({ 内嵌: true });
  f.render(true); await tick();
  assert.equal(f.find(node => node.props.className === 'bp-node-heading'), undefined);
  assert.equal(f.listRows().length, 2);
  assert.match(textOf(f.cards()[0]), /@Blueprint 示例/);
  assert.ok(f.button('全部'));
  assert.ok(f.find(node => node.props['aria-label'] === '刷新'));
  f.listRows()[0].props.onClick();
  assert.equal(f.render().props['data-resource-detail'], '');
  assert.match(f.text(), /作者 Blueprint 示例/);
  f.button('← Printhub').props.onClick();
  assert.equal(f.listRows().length, 2);
});

test('只在商店打开时读取，按情境和职责搜索，详情保留原文、运行依赖以及高级插槽', async () => {
  const f = fixture(); f.render(false); assert.equal(f.calls.length, 0);
  f.render(true); await tick();
  assert.equal(f.calls[0].url, '/studio/api/store');
  assert.equal(f.calls[0].options.credentials, 'same-origin');
  assert.equal(f.listRows().length, 2);
  assert.match(f.text(), /2 个节点/);
  assert.doesNotMatch(textOf(f.listRows()[0]), /DeepSeek Harness|制作三维模型/);
  assert.ok(f.find(node => node.props.className === 'bp-market-node'));
  f.button('设计').props.onClick(); assert.equal(f.listRows().length, 2);
  f.button('3D').props.onClick(); assert.equal(f.listRows().length, 1);
  f.find(node => node.type === 'input' && node.props.type === 'search').props.onChange({ target: { value: '界面' } });
  assert.match(f.text(), /没有匹配的节点/);
  f.find(node => node.type === 'input' && node.props.type === 'search').props.onChange({ target: { value: '角色' } });
  assert.equal(f.listRows().length, 1);
  f.listRows()[0].props.onClick();
  assert.match(f.text(), /负责理解场景需求并完成三维建模/);
  assert.match(f.text(), /\.blend 源文件/);
  assert.match(f.text(), /Blueprint 示例 · 3D/);
  assert.doesNotMatch(textOf(f.find(node => node.props.className === 'bp-sheet-top')), /blender|v1\.0/);
  assert.equal(textOf(f.find(node => node.props.className === 'bp-sheet-version')), 'v1.0');
  assert.match(textOf(f.find(node => node.props.className === 'bp-sheet-pitch')), /交付.*blend/);
  assert.doesNotMatch(f.text(), /已安装 v1\.0/);
  assert.match(f.text(), /触发情境 · 收到参考模型时/);
  assert.match(f.text(), /高级插槽/);
  const 栏目 = walk(f.find(x => x.props.className === 'bp-sheet-rows'));
  assert.equal(栏目.some(x => ['details','summary'].includes(x.type)), false);
  assert.deepEqual(栏目.filter(x => x.type === 'h3').map(textOf), ['节点说明','运行要求','高级插槽1','用户评价','更新记录','你可能也喜欢']);
  f.button('← Printhub').props.onClick(); assert.equal(f.listRows().length, 1);
  f.button('全部情境').props.onClick();
  f.find(node => node.type === 'input' && node.props.type === 'search').props.onChange({ target: { value: '' } });
  f.listRows()[1].props.onClick();
  assert.match(f.text(), /gpt-5 · high/);
  assert.doesNotMatch(f.text(), /高级插槽/);
  f.window.dispatchEvent(new Event('blueprint-node-store-browse')); assert.equal(f.listRows().length, 2);
  f.render(false); assert.equal(f.calls[0].options.signal.aborted, true);
});

test('从卡片进入详情安装，防重复并同步本机库和列表', async () => {
  const f = fixture({ pendingInstall: true }); f.render(true); await tick();
  assert.equal(f.button('安装'), undefined);
  f.listRows()[0].props.onClick();
  const 点击 = f.button('安装').props.onClick;
  点击(); 点击();
  assert.equal(f.button('安装中…').props.disabled, true);
  assert.equal(f.calls.filter(call => call.options.method === 'POST').length, 1);
  assert.deepEqual(f.calls.find(call => call.options.method === 'POST').body, { kind: 'node', id: 'blender', version: '1.0' });
  f.resolveInstall(); await tick();
  assert.equal(f.acquired, 1);
  assert.equal(f.button('已安装').props.disabled, true);
  assert.match(f.text(), /已添加到「我的节点」：Blender 建模（商店）/);
  assert.match(f.text(), /2 次获取/);
  f.button('← Printhub').props.onClick();
  assert.match(textOf(f.cards()[0]), /已安装/);
  await tick();
  assert.equal(f.calls.filter(call => call.options.method !== 'POST').length, 2);
});

test('市场有新版时使用旧节点只打开本机副本，点击获取新版才安装', async () => {
  const 新版 = master('review', { name: '设计验收', version: '2.0', installedVersion: '1.0', installedName: '我保存的设计验收' });
  const f = fixture({ extraRows: [新版] }), 选用 = [];
  f.window.addEventListener('blueprint-use-master', event => 选用.push(event.detail.名));
  f.render(true); await tick();
  assert.match(textOf(f.cards()[2]), /已安装 v1\.0/);
  f.listRows()[2].props.onClick();
  f.button('使用').props.onClick();
  assert.deepEqual(选用, [新版.installedName]);
  assert.equal(f.calls.filter(call => call.options.method === 'POST').length, 0);
  f.button('获取新版').props.onClick(); await tick();
  assert.deepEqual(f.calls.find(call => call.options.method === 'POST').body, { kind: 'node', id: 新版.id, version: 新版.version });
  assert.equal(f.button('已安装').props.disabled, true);
  assert.match(f.text(), /已安装 v2\.0/);
});

test('商店读取和获取失败都可重试，获取未完成时不通知本地节点库', async () => {
  const f = fixture({ failRead: true, failInstall: true }); f.render(true); await tick();
  assert.match(f.text(), /目录读取失败/);
  f.button('重试').props.onClick(); f.render(); await tick();
  f.listRows()[0].props.onClick(); f.button('安装').props.onClick(); await tick();
  assert.equal(f.acquired, 0);
  assert.match(f.text(), /获取中断/);
  assert.equal(f.button('重试').props.disabled, false);
  f.button('重试').props.onClick(); await tick();
  assert.equal(f.acquired, 1);
  assert.equal(f.button('已安装').props.disabled, true);
});

test('受限节点可预览轻量元数据，授权码可取消，失败后清空并允许重新输入', async () => {
  const 受限 = { id: 'core', name: '受限节点', author: 'Blueprint', version: '2', categories: ['设计'],
    summary: '公开介绍', preview: '公开能力预览', access: 'restricted' };
  const f = fixture({ extraRows: [受限], failInstall: true });
  const 密码框 = () => f.find(node => node.type === 'input' && node.props.type === 'password');
  const 发码 = () => f.find(node => node.type === 'form').props.onSubmit({ preventDefault() {} });
  const 获取请求 = () => f.calls.filter(call => call.options.method === 'POST');
  f.render(true); await tick();
  assert.match(textOf(f.cards()[2]), /需要授权/);
  f.listRows()[2].props.onClick();
  f.button('安装').props.onClick();
  assert.match(f.text(), /公开预览.*公开能力预览/);
  assert.doesNotMatch(f.text(), /岗位职责|运行环境|高级插槽|DeepSeek Harness/);
  assert.equal(获取请求().length, 0);
  assert.equal(密码框().props.autoComplete, 'off');
  密码框().props.onChange({ target: { value: '不发送' } });
  f.button('取消').props.onClick();
  assert.equal(密码框(), undefined);
  f.button('安装').props.onClick();
  assert.equal(密码框().props.value, '');
  密码框().props.onChange({ target: { value: ' 测试错误码 ' } });
  发码(); await tick();
  assert.equal(f.acquired, 0);
  assert.equal(密码框().props.value, '');
  assert.match(f.text(), /获取中断/);
  assert.equal(获取请求()[0].url, '/studio/api/store');
  assert.deepEqual(获取请求()[0].body, { kind: 'node', id: 'core', version: '2', accessCode: '测试错误码' });
  密码框().props.onChange({ target: { value: '测试有效码' } });
  发码(); await tick();
  assert.equal(f.acquired, 1);
  assert.equal(密码框(), undefined);
  assert.equal(f.button('已安装').props.disabled, true);
  assert.equal(获取请求().length, 2);
});

test('节点商店按获取量排序，收藏失败保留原状态并可重试，列表与详情共用收藏', async () => {
  const 节点 = master('core', { name: '受限节点', access: 'restricted', acquisitions: 12, publishedAt: '2026-01-01', categories: ['设计'] });
  const f = fixture({ extraRows: [节点], failFavorite: true });
  const 星 = () => f.find(node => node.props['aria-label'] === '收藏「受限节点」');
  f.render(true); await tick();
  assert.equal(f.button('推荐').props['aria-pressed'], true);
  f.button('热门').props.onClick();
  assert.equal(f.button('热门').props['aria-pressed'], true);
  assert.equal(f.button('推荐').props['aria-pressed'], false);
  assert.match(textOf(f.cards()[0]), /12 次获取.*需要授权.*受限节点/);
  assert.equal(walk(f.listRows()[0]).filter(node => node.type === 'button').length, 1);
  星().props.onClick(); await tick();
  assert.equal(星().props['aria-pressed'], false);
  assert.match(f.text(), /当前无法写入收藏/);
  f.button('重试').props.onClick(); await tick();
  assert.equal(星().props['aria-pressed'], true);
  assert.deepEqual(f.calls.filter(call => call.options.method === 'POST').map(call => call.body), [
    { action: 'favorite', kind: 'node', id: 'core', favorite: true }, { action: 'favorite', kind: 'node', id: 'core', favorite: true },
  ]);
  f.button('只看收藏').props.onClick();
  assert.equal(f.button('只看收藏').props['aria-pressed'], true);
  assert.equal(f.listRows().length, 1);
  f.listRows()[0].props.onClick();
  assert.equal(星().props['aria-pressed'], true);
  星().props.onClick(); await tick();
  f.button('← Printhub').props.onClick();
  assert.equal(f.listRows().length, 0);
  assert.match(f.text(), /没有符合条件的收藏/);
});
