import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { 类型字, 排台树, 台树规格, 并行排位 } from './台树.js';
import { 商店图纸排, 筛商店图纸 } from './图纸商店.js';
import * as 商店浏览 from '../../../viewer/商店浏览.js';
import * as 作品推荐 from '../../../viewer/作品推荐.js';
import * as 商店评价 from '../../../viewer/商店评价.js';

test('商店图纸预览保留真实节点及并行母组共用的分支，略去虚拟首页卡', () => {
  const 节点们 = [
    { key: 'a', name: '策划', type: '普通', parallelGroup: 'group' },
    { key: 'b', name: '制作', type: '专家', master: '制作专家', parallelGroup: 'group' },
    { key: 'c', name: '原型', type: 'codex', after: 'b', description: '先做小样' },
  ];
  const 图 = 商店图纸排(节点们), 位 = Object.fromEntries(图.节点们.map(节 => [节.键, 节]));
  assert.deepEqual(Object.keys(位), ['a', 'b', 'c']);
  assert.equal(位.a.x, 位.b.x);
  assert.ok(位.c.x > 位.b.x);
  assert.equal(位.c.原.description, '先做小样');
  assert.equal(位.b.小字, '制作专家');
  assert.ok(图.线们.every(线 => 线.层 > 1));
  assert.ok(图.线们.some(线 => 线.d.endsWith('H' + 位.c.x)));
  assert.equal(商店图纸排([]), null);
});

test('商店可按标签筛选，也能搜索标签、作者、情境和节点职责', () => {
  const 游戏 = { name: '3D 游戏开发', categories: ['游戏'], tags: ['玩法原型'], nodes: [{ name: '建模', description: '制作场景' }] };
  const 网站 = { name: '网页', author: 'Blueprint', categories: ['开发'], nodes: [{ name: '前端' }] };
  assert.deepEqual(筛商店图纸([游戏, 网站], '', '场景'), [游戏]);
  assert.deepEqual(筛商店图纸([游戏, 网站], '开发', 'blueprint'), [网站]);
  assert.deepEqual(筛商店图纸([游戏, 网站], '开发', '建模'), []);
  assert.deepEqual(筛商店图纸([游戏, 网站], '', '玩法'), [游戏]);
  assert.deepEqual(筛商店图纸([游戏, 网站], '游戏', '', '玩法原型'), [游戏]);
  assert.deepEqual(筛商店图纸([游戏, 网站], '开发', '', '玩法原型'), []);
  assert.deepEqual(筛商店图纸([游戏, 网站], '', ''), [游戏, 网站]);
});

const 商店源码 = readFileSync(new URL('./图纸商店.js', import.meta.url), 'utf8').replace(/^import .*\n/gm, '').replace(/^export /gm, '');
const 浏览源码 = readFileSync(new URL('../../../viewer/商店浏览.js', import.meta.url), 'utf8').replace(/^import .*\n/gm, '').replace(/^export /gm, '');
const 首页源码 = readFileSync(new URL('./首页.js', import.meta.url), 'utf8').replace(/^import .*\n/gm, '').replace(/^export /gm, '');
const 资源源码 = readFileSync(new URL('../../../viewer/资源操作.js', import.meta.url), 'utf8');
const 浏览图 = node => !node || typeof node !== 'object' ? [] : [node, ...(node.children || []).flat(Infinity).flatMap(浏览图)];
const 节点文案 = node => ['string', 'number'].includes(typeof node) ? String(node) : (node?.children || []).flat(Infinity).map(节点文案).join('');
const 等待更新 = () => new Promise(setImmediate);

function 图纸页样本(原条目, 属性 = {}, { window = new EventTarget(), 接口 } = {}) {
  const hooks = [], 请求们 = [], 使用们 = [];
  let cursor, effects, 模板们 = [];
  let 条目们 = Array.isArray(原条目) ? 原条目 : [原条目];
  const React = {
    Fragment: Symbol('Fragment'),
    useState(initial) {
      const i = cursor++;
      if (!(i in hooks)) hooks[i] = typeof initial === 'function' ? initial() : initial;
      return [hooks[i], next => { hooks[i] = typeof next === 'function' ? next(hooks[i]) : next; }];
    },
    useRef(initial) { const i = cursor++; return hooks[i] ||= { current: initial }; },
    useLayoutEffect(effect, deps) { React.useEffect(effect, deps); },
    useEffect(effect, deps) {
      const i = cursor++, previous = hooks[i];
      if (!previous || deps.some((value, index) => !Object.is(value, previous.deps[index]))) {
        hooks[i] = { deps };
        effects.push(() => { previous?.cleanup?.(); hooks[i].cleanup = effect(); });
      }
    },
    useMemo(fn) { return fn(); },
  };
  const Page = runInNewContext(资源源码 + '\n' + 首页源码 + '\n' + 浏览源码 + '\n' + 商店源码 + '\n图纸商店', {
    React, 类型字, 排台树, 台树规格, 并行排位, AbortController, window, Event, CustomEvent, ...商店评价, ...作品推荐,
    setTimeout: (fn, ms) => setTimeout(fn, ms).unref(), clearTimeout,
    译: (text, args) => text.replace(/\{(\w+)\}/g, (_, k) => args?.[k] ?? '{' + k + '}'),
    h: (type, props, ...children) => typeof type === 'function' ? type(props || {}) : ({ type, props: props || {}, children }),
    async fetch(url, options) {
      const body = options.body && JSON.parse(options.body);
      请求们.push({ url, method: options.method, body });
      if (接口) return { ok:true, json:async()=>({ok:true, value:await 接口(body)}) };
      if (body?.action === 'favorite') {
        条目们 = 条目们.map(条目 => 条目.id === body.id ? { ...条目, favorite: body.favorite } : 条目);
        return { ok: true, json: async () => ({ ok: true, value: { kind: body.kind, id: body.id, favorite: body.favorite } }) };
      }
      const 条目 = 条目们.find(卡 => 卡.id === body?.id);
      const ok = !body || 条目?.access !== 'restricted' || body.accessCode === '测试有效码';
      return { ok, json: async () => ({ ok, ...(ok ? { value: body ? { name: '本地完整图纸', acquisitions: 2 } : { blueprints: 条目们, nodes:属性.节点样例 || [] } } : { message: '授权码无效' }) }) };
    },
  });
  const render = () => {
    cursor = 0; effects = [];
    const tree = Page({ 关() {}, 模板们, ...属性,
      async 刷新模板(name) { const local = { 名: name }; 模板们 = [local]; return local; },
      async 使用模板(local) { 使用们.push(local.名); await 属性.使用模板?.(local); } });
    effects.forEach(run => run());
    return tree;
  };
  const find = predicate => 浏览图(render()).find(predicate);
  const button = name => find(node => node.type === 'button' && 节点文案(node) === name);
  return { render, find, button, text: () => 节点文案(render()), 请求们, 使用们, 卸载:()=>hooks.forEach(x=>x?.cleanup?.()) };
}

test('Printhub 筛选栏在滚动区外，作品和显示更多一起滚动，更换排序回到顶部',async()=>{
  const 作品=Array.from({length:54},(_,i)=>({id:'work-'+i,name:'作品'+i,version:'1',nodes:[]}));
  const 页=图纸页样本(作品,{内嵌:true});
  页.render(); await 等待更新();
  const 结果=页.find(x=>x.props.className==='bpc-gallery-results');
  assert.ok(页.find(x=>x.props.className==='bp-market-tools'));
  assert.ok(!浏览图(结果).some(x=>x.props.className==='bp-market-tools'));
  assert.equal(浏览图(结果).filter(x=>x.props['data-store-id']).length,48);
  assert.match(节点文案(结果),/显示更多/);
  const 区=结果.props.ref.current={scrollTop:460};
  页.button('最新').props.onClick();
  页.render();
  assert.equal(区.scrollTop,0);
  页.button('显示更多').props.onClick();
  const 卡片=浏览图(页.render()).filter(x=>x.props['data-store-id']);
  const 焦点=[];
  区.querySelectorAll=()=>卡片.map(({props})=>({
    dataset:{storeKind:props['data-store-kind'],storeId:props['data-store-id']},
    focus:参数=>焦点.push([props['data-store-id'],参数.preventScroll]),
  }));
  区.scrollTop=1830;
  卡片[48].props.onClick();
  区.scrollTop=0;
  页.button('← Printhub').props.onClick();
  页.render();
  assert.equal(区.scrollTop,1830);
  assert.deepEqual(焦点,[[卡片[48].props['data-store-id'],true]]);
});

test('重复点击顶栏 Printhub 清空全部筛选并置顶，保留目录，不影响常驻和定向打开', async () => {
  const window = new EventTarget();
  const 图纸 = {id:'comic',name:'漫画图纸',version:'1',nodes:[]};
  const 节点 = {id:'story',name:'分镜节点',version:'1',categories:['视频'],tags:['漫画'],favorite:true};
  const 属性 = {内嵌:true,初始类型:'node',节点样例:[节点],渲染节点详情:props=>({type:'NodeDetail',props})};
  const 页 = 图纸页样本(图纸,属性,{window});
  const 打开 = 参数 => window.dispatchEvent(new CustomEvent('blueprint-open-left-tab',{detail:{tab:'商店',...参数}}));
  const 搜索 = () => 页.find(x=>x.props.type==='search');
  const 领域 = () => 页.find(x=>x.props['aria-label']==='全部领域');
  const 卡片 = () => 浏览图(页.render()).filter(x=>x.props['data-store-id']);
  页.render(); await 等待更新();
  const 区 = 页.find(x=>x.props.className==='bpc-gallery-results').props.ref.current={scrollTop:0,querySelectorAll:()=>[]};
  assert.equal(页.button('节点').props['aria-pressed'],true);
  页.button('最新').props.onClick();
  页.button('只看收藏').props.onClick();
  页.button('#漫画').props.onClick();
  领域().props.onChange({target:{value:'视频'}});
  搜索().props.onChange({target:{value:'分镜'}});
  assert.equal(卡片().length,1);
  区.scrollTop = 380;
  打开({常驻:true});
  打开({作品:'comic',浏览:true});
  assert.equal(搜索().props.value,'分镜');
  assert.equal(区.scrollTop,380);
  卡片()[0].props.onClick();
  assert.equal(页.render().type,'NodeDetail');
  const 顶栏 = () => { 打开({画廊首页:true}); 页.render(); };
  顶栏();
  assert.equal(页.button('全部').props['aria-pressed'],true);
  assert.equal(页.button('推荐').props['aria-pressed'],true);
  assert.equal(页.button('只看收藏').props['aria-pressed'],false);
  assert.equal(搜索().props.value,'');
  assert.equal(领域().props.value,'');
  assert.equal(页.find(x=>x.props.className==='bpc-store-active-tag'),undefined);
  assert.equal(卡片().length,2);
  assert.equal(区.scrollTop,0);
  卡片().find(x=>x.props['data-store-kind']==='blueprint').props.onClick();
  assert.ok(页.button('← Printhub'));
  顶栏();
  assert.equal(卡片().length,2);
  for (const 位置 of [640,210]) {
    区.scrollTop=位置;
    顶栏();
    assert.equal(区.scrollTop,0);
  }
  assert.equal(页.请求们.length,1);
});

test('PrintHub 每件示例都有独立成品封面，悬停沿用首页线稿的取景和节点尺寸', async () => {
  const { blueprints, nodes } = JSON.parse(readFileSync(new URL('../studio/src/商店目录.json', import.meta.url)));
  const 页 = 图纸页样本(blueprints, { 节点样例: nodes });
  页.render(); await 等待更新();
  const 列表 = 浏览图(页.render()), 封面们 = new Set();
  for (const 项 of [...blueprints, ...nodes]) {
    const 卡 = 浏览图(列表.find(x => x.props['data-store-id'] === 项.id));
    const 图片 = 卡.find(x => x.type === 'img');
    assert.equal(图片.props.src, '/studio/assets/printhub/thumb/' + 项.id + '.webp');
    const 内容 = readFileSync(new URL('../studio/src/covers/thumb/' + 项.id + '.webp', import.meta.url));
    assert.ok(内容.length < readFileSync(new URL('../studio/src/covers/' + 项.id + '.webp', import.meta.url)).length);
    assert.equal(内容.toString('ascii', 8, 12), 'WEBP');
    封面们.add(内容.toString('base64'));
    const 图 = 卡.find(x => x.props.className === 'bpc-home-linework');
    assert.equal(图.props.viewBox, '0 0 276 122');
    assert.equal(图.props.preserveAspectRatio, 'xMidYMid meet');
    const 块 = 浏览图(图).filter(x => x.props.className === 'bpc-home-node');
    assert.equal(块.length, 项.nodes?.length ?? 1);
    assert.equal(块[0].props.width, 21);
    assert.equal(块[0].props.height, 8);
    assert.equal(节点文案(图), '');
    assert.equal(浏览图(图).some(x => x.type === 'path'), !!项.nodes);
  }
  assert.equal(封面们.size, blueprints.length + nodes.length);
});

test('作者封面优先，竖排和显式断线的封面预览都尊重公开连接', async () => {
  const 项 = { id:'personal-website', name:'网站', author:'Blueprint 示例', direction:'vertical',
    showcase:{ cover:true, key:'author-cover' }, nodes:[{key:'a'}, {key:'b',after:'a'}] };
  const 页 = 图纸页样本([项, { ...项, id:'other', name:'断线', links:[] }]);
  页.render(); await 等待更新();
  const 卡 = id => 浏览图(页.find(x => x.props['data-store-id'] === id));
  assert.equal(卡(项.id).find(x => x.type === 'img').props.src, '/studio/api/store/media/personal-website/author-cover/0');
  const 线 = id => 浏览图(卡(id).find(x => x.props.className === 'bpc-home-linework')).filter(x => x.type === 'path');
  assert.match(线(项.id)[0].props.d, /^M[\d. ]+V/);
  assert.equal(线('other').length, 0);
});

test('市场可直接进入指定图纸的详情，并返回完整列表', async () => {
  const 条目 = ['策划', '网站', '研究', '设计', '更多'].map(name => ({ id: name, name, summary: '说明',
    nodes: [{ key: 'root', name: '开始' }, { key: 'work', name: '执行', after: 'root' }] }));
  const 市场 = 图纸页样本(条目, { 初始图纸: '网站' });
  市场.render(); await 等待更新();
  assert.equal(节点文案(市场.find(node => node.type === 'h1')), '网站');
  市场.button('← Printhub').props.onClick();
  assert.ok(市场.find(node => node.props['data-store-id'] === '更多'));
});

test('市场列表与详情按每张图纸的方向画线，旧版本继续横排', async () => {
  const 样本 = { id:'website', version:'1', name:'网站',
    nodes:[{key:'root',name:'策划'}, {key:'build',name:'制作',after:'root'}] };
  const 页 = 图纸页样本([样本, { ...样本, id:'film', name:'影片', direction:'vertical' }]);
  页.render(); await 等待更新();
  const 卡 = id => 页.find(节 => 节.props['data-store-id'] === id);
  const 线 = id => 浏览图(卡(id)).find(节 => 节.type === 'path' && /^M[\d. ]+[VH]/.test(节.props.d))?.props.d;
  assert.match(线('website'), /^M[\d. ]+H/);
  assert.match(线('film'), /^M[\d. ]+V/);
  卡('film').props.onClick();
  const [根, 子] = 浏览图(页.render()).filter(节 => 节.props.className === 'bpc-store-tree-node');
  assert.equal(根.props.style.left, 子.props.style.left);
  assert.ok(根.props.style.top < 子.props.style.top);
});

test('受限图纸仅展示公开结构和说明，使用时提交授权码，已保存图纸可从本地直接使用', async () => {
  const 条目 = { id: 'core', version: '1', name: '受限图纸', preview: '公开工作流说明', nodeCount: 6, access: 'restricted',
    nodes: [{ key: 'root', name: '公开节点', type: '专家', description: '内部职责', master: '内部岗位' }] };
  assert.equal(筛商店图纸([条目], '', '内部职责').length, 0);
  const f = 图纸页样本(条目);
  const 密码框 = () => f.find(node => node.type === 'input' && node.props.type === 'password');
  const 取请求 = () => f.请求们.filter(项 => 项.method === 'POST');
  const 发码 = () => f.find(node => node.type === 'form').props.onSubmit({ preventDefault() {} });
  f.render(); await 等待更新();
  const 卡片 = f.find(node => node.props.className === 'bp-market-work');
  assert.match(节点文案(卡片), /需要授权.*6 个节点/);
  f.find(node => node.props['data-store-id'] === 'core').props.onClick();
  f.button('安装').props.onClick();
  assert.match(f.text(), /公开工作流说明/);
  assert.doesNotMatch(f.text(), /内部职责|内部岗位|岗位职责/);
  密码框().props.onChange({ target: { value: '不会发送' } });
  f.button('取消').props.onClick();
  assert.equal(取请求().length, 0);
  f.button('使用图纸').props.onClick();
  assert.equal(密码框().props.value, '');
  密码框().props.onChange({ target: { value: '测试错误码' } });
  发码(); await 等待更新();
  assert.match(f.text(), /授权码无效/);
  assert.equal(密码框().props.value, '');
  assert.equal(取请求()[0].url, '/studio/api/store');
  assert.deepEqual(取请求()[0].body, { kind: 'blueprint', id: 'core', version: '1', accessCode: '测试错误码' });
  密码框().props.onChange({ target: { value: '测试有效码' } });
  发码(); await 等待更新();
  assert.equal(密码框(), undefined);
  assert.deepEqual(f.使用们, ['本地完整图纸']);
  assert.match(f.text(), /2 次获取/);
  f.button('使用图纸').props.onClick(); await 等待更新();
  assert.deepEqual(f.使用们, ['本地完整图纸', '本地完整图纸']);
  assert.equal(取请求().length, 2);
});

test('列表突出封面和作者，进入详情才安装，安装成功同步列表和模板库', async () => {
  const f = 图纸页样本({ id: 'public', version: '1', name: '公开图纸', author: 'Blueprint 示例', nodes: [] });
  f.render(); await 等待更新();
  assert.equal(f.button('安装'), undefined);
  const 发布者 = f.find(node => node.props.title === '作者 Blueprint 示例');
  assert.equal(节点文案(发布者), '@Blueprint 示例');
  assert.equal(发布者.props.title, '作者 Blueprint 示例');
  const 底栏 = f.find(node => node.props.className === 'bp-market-stats');
  assert.match(节点文案(底栏), /0 个节点/);
  assert.doesNotMatch(节点文案(底栏), /Blueprint 示例/);
  f.find(node => node.props['data-store-id'] === 'public').props.onClick();
  const 安装 = f.button('安装').props.onClick;
  安装(); 安装();
  assert.equal(f.button('安装中…').props.disabled, true);
  await 等待更新();
  assert.match(f.text(), /已安装 v1/);
  f.button('← Printhub').props.onClick();
  assert.match(节点文案(f.find(node => node.props.className === 'bp-market-stats')), /已安装/);
  assert.deepEqual(f.请求们.filter(项 => 项.method === 'POST').map(项 => 项.body), [
    { kind: 'blueprint', id: 'public', version: '1' },
  ]);
  assert.deepEqual(f.使用们, []);
});

test('使用图纸连点只创建一次，缺少模型时留在详情，打开设置后可重试', async () => {
  const 设置 = [];
  const f = 图纸页样本({ id: 'game', name: '游戏制作', version: '1', nodes: [] }, {
    初始图纸: 'game', 打开设置: tab => 设置.push(tab),
    使用模板() { if (!设置.length) throw Object.assign(new Error('请先连接模型'), { settingsTab: 'media' }); },
  });
  f.render(); await 等待更新();
  const 使用 = f.button('使用图纸').props.onClick;
  使用(); 使用(); await 等待更新();
  assert.equal(f.使用们.length, 1);
  assert.match(f.text(), /请先连接模型/);
  f.button('打开 API 设置').props.onClick();
  assert.deepEqual(设置, ['media']);
  f.button('使用图纸').props.onClick(); await 等待更新();
  assert.equal(f.使用们.length, 2);
  assert.doesNotMatch(f.text(), /请先连接模型/);
  assert.equal(f.请求们.filter(x => x.method === 'POST').length, 1);
});

test('使用图纸下载期间切回 Blueprint，常驻画廊不会在后台建项目', async () => {
  const 属性 = { 可见: true, 初始图纸: 'game' };
  const f = 图纸页样本({ id: 'game', name: '游戏制作', version: '1', nodes: [] }, 属性);
  f.render(); await 等待更新();
  f.button('使用图纸').props.onClick();
  属性.可见 = false;
  f.render(); await 等待更新();
  assert.deepEqual(f.使用们, []);
});

test('市场有新版时优先打开已安装副本，只有点获取新版才发下载请求', async () => {
  const f = 图纸页样本({ id:'team', version:'1.1', installedVersion:'1.0', installedName:'已有图纸', name:'协作图纸', nodes:[] });
  f.render(); await 等待更新();
  assert.match(f.text(), /已安装 v1.0/);
  f.find(node => node.props['data-store-id'] === 'team').props.onClick();
  f.button('使用图纸').props.onClick(); await 等待更新();
  assert.deepEqual(f.使用们, ['已有图纸']);
  assert.equal(f.请求们.filter(项 => 项.method === 'POST').length, 0);
  f.button('获取新版').props.onClick(); await 等待更新();
  assert.deepEqual(f.请求们.find(项 => 项.method === 'POST').body, { kind:'blueprint', id:'team', version:'1.1' });
  assert.match(f.text(), /已安装 v1.1/);
});

test('图纸商店可切换真实获取量、上架日期和收藏，星标与卡片是独立按钮', async () => {
  const 条目 = (id, name, acquisitions, publishedAt, favorite) => ({ id, name, acquisitions, publishedAt, favorite, version: '1', nodes: [] });
  const f = 图纸页样本([条目('one', '热身图纸', 0, undefined, true), 条目('two', '热门图纸', 8, '2026-01-01'), 条目('three', '最新图纸', 4, '2026-02-01')]);
  const 卡片们 = () => 浏览图(f.render()).filter(node => node.props.className === 'bp-market-open');
  const 底栏们 = () => 浏览图(f.render()).filter(node => node.props.className === 'bp-market-stats');
  const 顺序 = () => 卡片们().map(node => node.props['data-store-id']);
  const 控件 = name => f.find(node => node.type === 'button' && 节点文案(node) === name);
  const 排为 = name => {
    控件(name).props.onClick();
    assert.equal(控件(name).props['aria-pressed'], true);
    assert.equal(控件('推荐').props['aria-pressed'], false);
  };
  const 筛收藏 = checked => {
    控件('只看收藏').props.onClick();
    assert.equal(控件('只看收藏').props['aria-pressed'], checked);
  };
  const 收藏星 = name => f.find(node => node.props['aria-label'] === `收藏「${name}」`);
  f.render(); await 等待更新();
  assert.deepEqual(顺序(), ['two', 'three', 'one']);
  assert.equal(控件('推荐').props['aria-pressed'], true);
  排为('热门'); assert.deepEqual(顺序(), ['two', 'three', 'one']);
  assert.match(节点文案(底栏们()[0]), /8 次获取/);
  assert.doesNotMatch(节点文案(底栏们().at(-1)), /0 次获取/);
  排为('最新'); assert.deepEqual(顺序(), ['three', 'two', 'one']);
  筛收藏(true); assert.deepEqual(顺序(), ['one']);
  const 包装 = f.find(node => node.props.className === 'bp-market-work');
  assert.equal(浏览图(包装).filter(node => node.type === 'button').length, 2);
  assert.equal(浏览图(卡片们()[0]).filter(node => node.type === 'button').length, 1);
  const 切 = 收藏星('热身图纸').props.onClick;
  切(); 切(); await 等待更新();
  assert.deepEqual(顺序(), []);
  assert.match(f.text(), /没有符合条件的收藏/);
  assert.deepEqual(f.请求们.filter(请求 => 请求.method === 'POST').map(请求 => 请求.body), [{ action: 'favorite', kind: 'blueprint', id: 'one', favorite: false }]);
  筛收藏(false);
  卡片们()[0].props.onClick({ currentTarget: { dataset: { storeId: 'three' } } });
  assert.equal(收藏星('最新图纸').props['aria-pressed'], false);
  收藏星('最新图纸').props.onClick(); await 等待更新();
  assert.equal(收藏星('最新图纸').props['aria-pressed'], true);
  assert.match(f.text(), /4 次获取/);
});

const 收藏样本 = {
  viewerId:'当前账号',
  blueprints:[{id:'shared', version:'1', name:'测试图纸', nodes:[], store:'测试商店', favorite:false}],
  nodes:[{id:'shared', version:'1', name:'测试节点', store:'测试商店', favorite:false}],
};
const 收藏钮 = (页, 名) => 页.find(x => x.props['aria-label'] === '收藏「'+名+'」');
const 收藏事件 = (window, detail) => window.dispatchEvent(new CustomEvent('blueprint-favorites-changed', {detail}));

test('保留的画廊和重新打开的画廊都接收离开后才成功的收藏，取消后只看收藏同步清空', async () => {
  for (const [kind,名] of [['blueprint','测试图纸'], ['node','测试节点']]) {
    const 写入 = Promise.withResolvers();
    const 环境 = {window:new EventTarget(), 接口: body => body ? 写入.promise : 收藏样本};
    const 保留 = 图纸页样本([], {可见:false}, 环境);
    const 原页 = 图纸页样本([], {}, 环境);
    保留.render(); 原页.render(); await 等待更新();
    收藏钮(原页,名).props.onClick();
    assert.equal(原页.请求们.at(-1).body.expectedId, 收藏样本.viewerId);
    原页.卸载();
    const 新页 = 图纸页样本([], {}, 环境);
    新页.render(); await 等待更新();
    assert.equal(收藏钮(新页,名).props['aria-pressed'],false);
    写入.resolve({kind,id:'shared',favorite:true});
    await 等待更新();
    for (const 页 of [保留,新页]) {
      assert.equal(收藏钮(页,名).props['aria-pressed'],true);
      页.button('只看收藏').props.onClick();
      assert.deepEqual(浏览图(页.render()).filter(x=>x.props['data-store-id']).map(x=>x.props['data-store-kind']),[kind]);
    }
    收藏事件(环境.window,{viewerId:收藏样本.viewerId,kind,id:'shared',favorite:false});
    for (const 页 of [保留,新页]) {
      assert.match(页.text(),/没有符合条件的收藏/);
      assert.equal(页.请求们.length,1);
      页.卸载();
    }
  }
});

test('慢目录仅合并读取期间同账号的星标，同编号的节点和图纸互不影响', async () => {
  const window = new EventTarget(), 慢目录 = Promise.withResolvers();
  const 页 = 图纸页样本([], {渲染节点详情:props=>({type:'NodeDetail',props})}, {window,接口:()=>慢目录.promise});
  页.render();
  const 变化 = {viewerId:收藏样本.viewerId,kind:'node',id:'shared',favorite:true};
  收藏事件(window,变化);
  收藏事件(window,{...变化,viewerId:'另一账号',favorite:false});
  收藏事件(window,{...变化,kind:'blueprint',viewerId:undefined});
  收藏事件(window,null);
  慢目录.resolve(收藏样本); await 等待更新();
  assert.equal(收藏钮(页,'测试节点').props['aria-pressed'],true);
  assert.equal(收藏钮(页,'测试图纸').props['aria-pressed'],false);
  页.find(x=>x.props['data-store-kind']==='node').props.onClick();
  assert.equal(页.render().props.公共目录[0].favorite,true);
  收藏事件(window,{...变化,favorite:false});
  assert.equal(页.render().props.公共目录[0].favorite,false);
  页.render().props.返回画廊();
  页.find(x=>x.props['data-store-kind']==='blueprint').props.onClick();
  收藏事件(window,{...变化,kind:'blueprint'});
  assert.equal(收藏钮(页,'测试图纸').props['aria-pressed'],true);
  assert.equal(页.请求们.length,1);
  页.卸载();
  const 重开 = 图纸页样本([], {}, {window,接口:()=>收藏样本});
  重开.render(); await 等待更新();
  assert.equal(收藏钮(重开,'测试图纸').props['aria-pressed'],false);
});

test('图纸和节点的收藏失败均可重试，保留原请求，收藏夹读取失败不误发收藏', async () => {
  for (const 名 of ['测试节点','测试图纸']) {
    let 失败 = true;
    const 页 = 图纸页样本([], {}, {接口:body=>{
      if (!body) return 收藏样本;
      if (失败) throw new Error('暂时离线');
      return body.action==='favorite' ? body : {folders:[],favorites:[{id:'shared',folders:['default']}]};
    }});
    页.render(); await 等待更新();
    for (const action of ['favorite','library']) {
      失败=true;
      收藏钮(页,名).props.onClick(); await 等待更新();
      const 原 = 页.请求们.at(-1).body;
      assert.equal(原.action,action);
      失败=false;
      页.button('重试').props.onClick(); await 等待更新();
      assert.deepEqual(页.请求们.at(-1).body,原);
      assert.equal(收藏钮(页,名).props['aria-pressed'],true);
      assert.ok(页.button(action==='favorite'?'查看 Myhub':'取消收藏'));
    }
  }
});

test('点详情标签可筛选，共用标签可配合搜索，空结果也能清除', async () => {
  const f = 图纸页样本([
    { id: 'film', name: '短片', version: '1', tags: ['分镜', '叙事结构'], nodes: [] },
    { id: 'novel', name: '小说', version: '1', tags: ['叙事结构'], nodes: [] },
    { id: 'website', name: '网站', version: '1', nodes: [] },
  ]);
  const 卡片 = () => 浏览图(f.render()).filter(node => node.props.className === 'bp-market-open');
  const 搜索 = value => f.find(node => node.props.type === 'search').props.onChange({ target: { value } });
  f.render(); await 等待更新();
  assert.equal(卡片().length, 3);
  const 从详情筛选 = () => f.find(node => node.props.className === 'bpc-store-tag' && 节点文案(node) === '叙事结构');
  assert.equal(从详情筛选(), undefined);
  卡片()[0].props.onClick();
  从详情筛选().props.onClick();
  assert.equal(卡片().length, 2);
  assert.ok(f.find(node => node.props['aria-label'] === '清除标签「叙事结构」'));
  assert.equal(f.find(node => node.props.className === 'bpc-store-detail-header'), undefined);
  搜索('网站');
  assert.equal(卡片().length, 0);
  f.find(node => node.props['aria-label'] === '清除标签「叙事结构」').props.onClick();
  assert.deepEqual(卡片().map(node => node.props['data-store-id']), ['website']);
});

test('详情页在无图片时直接显示可交互的结构，切换节点并保留规格与版本信息', async () => {
  const 页 = 图纸页样本({ id:'novel', name:'小说', version:'2.1', publishedAt:'2026-09-10', dependencies:['工具依赖'],
    nodes:[{ key:'start', name:'主创', model:{ model:'配置模型' } },
      { key:'next', name:'编辑', after:'start', description:'校阅章节' }] }, { 内嵌:true, 初始图纸:'novel' });
  页.render(); await 等待更新();
  assert.ok(页.button('← Printhub'));
  assert.equal(页.find(x => x.type === 'video' || x.props.className === 'bp-sheet-rail'), undefined);
  assert.match(节点文案(页.find(x => x.props.className === 'bp-sheet-spec')), /AI 要求配置模型软件要求工具依赖/);
  assert.match(页.text(), /连接 Printhub 后可查看和发表评价/);
  assert.doesNotMatch(页.text(), /暂无评价/);
  assert.match(页.text(), /更新记录v2.1.*2026-09-10/);
  页.find(x => x.props.className === 'bpc-store-tree-node' && x.props.title === '编辑').props.onClick({});
  const 职责 = 节点文案(页.find(x => x.props.className === 'bpc-store-node-info'));
  assert.match(职责, /编辑.*校阅章节/);
  assert.match(职责, /接在「主创」之后/);
  const 栏目 = 浏览图(页.find(x => x.props.className === 'bp-sheet-rows'));
  assert.equal(栏目.some(x => ['details','summary'].includes(x.type)), false);
  assert.deepEqual(栏目.filter(x => x.type === 'h3').map(节点文案), ['运行要求','用户评价','更新记录']);
});

test('商店详情预览可切换同一图片的不同位置，损坏图片退回结构，不生成播放入口', () => {
  const h = (type, props, ...children) => ({ type, props:props || {}, children });
  const 参数 = { 条目:{ id:'sample', name:'样例', rating:4.6, reviews:[{author:'作者', text:'评价内容'}] },
    收藏:{ 进行中:new Set() }, 规格:[], 图名:'结构', 缩略:'小图', 结构:'原结构' };
  const 图库 = { 图片:[{ src:'封面', index:0 }, { src:'封面', index:1 }], 选中:0,
    切换:index => { 图库.选中 = index; }, 损坏:index => { 图库.图片 = 图库.图片.filter(x => x.index !== index); } };
  const 树 = () => 浏览图(商店浏览.市场作品详情(h, { ...参数, 图库 }));
  const 缩略图 = () => 浏览图(树().find(x => x.props.className === 'bp-sheet-rail')).filter(x => x.type === 'button');
  缩略图()[1].props.onClick();
  assert.deepEqual(缩略图().map(x => x.props['aria-pressed']), [false, true, false]);
  assert.match(节点文案(树()[0]), /★ 4.6.*1 条评价.*评价内容/);
  assert.equal(树().some(x => x.type === 'video'), false);
  const 主图 = () => 树().find(x => x.props.className === 'bp-sheet-stage');
  主图().children[0].props.onError();
  主图().children[0].props.onError();
  assert.equal(节点文案(主图()), '原结构');
});

test('发布前静态预览不会把草稿当作已上架作品开放评价', () => {
  const h = (type, props, ...children) => ({ type, props:props || {}, children });
  const 草稿 = 商店浏览.市场作品详情(h,{ 条目:{name:'新图纸',version:'1.0'}, 类型:'blueprint', 收藏:{进行中:new Set()},
    规格:[], 图名:'图纸结构', 结构:'图纸预览', 图库:{图片:[],选中:0} });
  assert.match(节点文案(草稿),/新图纸/);
  assert.doesNotMatch(节点文案(草稿),/用户评价|写评价|暂无评价|去安装/);
});

test('图纸详情优先展示成果，节点职责留在预览旁，依赖说明不占用首屏参数表', async () => {
  const 页 = 图纸页样本({ id:'game', name:'游戏制作', version:'1.0', output:'可试玩的游戏原型', summary:'设计程序协作',
    preview:'设计程序协作', scenario:'适合小团队', dependencies:['需要 Blender'], nodes:[{ key:'art', name:'美术', description:'制作场景' }] },
    { 初始图纸:'game' });
  页.render(); await 等待更新();
  const 首屏 = 页.find(x => x.props.className === 'bp-sheet-hero');
  assert.match(节点文案(首屏), /预期产出可试玩的游戏原型.*适合小团队/);
  assert.doesNotMatch(节点文案(首屏), /未注明|取决于模型与用量|v1\.0/);
  assert.ok(浏览图(首屏).some(x => x.props.className === 'bpc-store-node-info'));
  assert.equal(浏览图(页.render()).filter(x => x.props.className === 'bpc-store-diagram-scroll').length, 1);
  assert.equal(页.text().split('设计程序协作').length, 2);
  assert.equal(页.text().split('适合小团队').length, 2);
});

test('同类推荐排除当前作品，并优先匹配标签、分类与作者', async () => {
  const 当前 = { id:'novel', name:'小说', author:'创作者', categories:['写作'], tags:['人物'] };
  const 目录 = [当前, { id:'other' }, { id:'same', author:'创作者' }, { id:'story', categories:['写作'] },
    { id:'role', tags:['人物'] }, { id:'all', categories:['写作'], tags:['人物'] }];
  assert.deepEqual(作品推荐.推荐相关作品(当前, 目录, 4).map(x => x.id), ['all','role','story','same']);
  assert.deepEqual(作品推荐.推荐相关作品(当前, [当前]), []);
  const 页 = 图纸页样本([当前, { id:'story', name:'短篇', categories:['写作'] }], { 初始图纸:'novel' });
  页.render(); await 等待更新();
  页.find(x => x.props['data-store-id'] === 'story').props.onClick();
  assert.equal(节点文案(页.find(x => x.type === 'h1')), '短篇');
  assert.equal(页.请求们.length, 1);
});

test('Printhub 同屏展示同编号的图纸和节点，按类型和标签筛选，节点详情返回原列表',async()=>{
  const 图纸={id:'same',name:'动画短片',version:'1',nodes:[],tags:['分镜','剪辑'],categories:['视频']};
  const 节点样例=[{id:'same',name:'分镜设计',version:'1',tags:['分镜'],categories:['视频'],skills:['storyboard']}];
  const f=图纸页样本(图纸,{节点样例,渲染节点详情:props=>({type:'NodeDetail',props})});
  f.render();await 等待更新();
  const 卡=()=>浏览图(f.render()).filter(x=>x.props.className==='bp-market-open');
  const 类型=()=>卡().map(x=>x.props['data-store-kind']);
  assert.deepEqual(类型(),['blueprint','node']);
  f.button('#剪辑').props.onClick();
  assert.deepEqual(类型(),['blueprint']);
  f.find(x=>x.props['aria-label']==='清除标签「剪辑」').props.onClick();
  f.button('节点').props.onClick();
  assert.deepEqual(类型(),['node']);
  卡()[0].props.onClick();
  const 详情=f.render();
  assert.equal(详情.type,'NodeDetail');
  assert.equal(详情.props.公共目录[0].name,'分镜设计');
  详情.props.返回画廊('分镜');
  assert.deepEqual(类型(),['node']);
  f.button('全部').props.onClick();
  assert.deepEqual(类型(),['blueprint','node']);
  f.find(x=>x.props.type==='search').props.onChange({target:{value:'storyboard'}});
  assert.deepEqual(类型(),['node']);
  f.find(x=>x.props['aria-label']==='收藏「分镜设计」').props.onClick();
  await 等待更新();
  assert.equal(f.请求们.at(-1).body.kind,'node');
  assert.equal(f.请求们.filter(x=>x.method!=='POST').length,1);
});

test('从十代作品点回原作，展示当时采用的版本，衍生画廊按需加载并可继续查看',async()=>{
  const 作品=Array.from({length:11},(_,i)=>({
    id:'work-'+i,name:'作品'+i,version:'5',nodes:[],
    ...(i ? {source:{id:'work-'+(i-1),version:'2'}} : {}),
  }));
  const f=图纸页样本(作品,{初始图纸:'work-10'});
  f.render();await 等待更新();
  const 来源=f.find(x=>x.props.className==='bp-sheet-links');
  assert.match(节点文案(来源),/作品9v2.*作品0v2/);
  浏览图(来源).filter(x=>x.type==='button').at(-1).props.onClick();
  assert.equal(节点文案(f.find(x=>x.type==='h1')),'作品0');
  assert.match(f.text(),/衍生作品10/);
  const 衍生=()=>浏览图(f.render()).filter(x=>x.props.className==='bp-market-open');
  assert.equal(衍生().length,4);
  f.button('显示更多').props.onClick();
  assert.equal(衍生().length,10);
  衍生().at(-1).props.onClick();
  assert.equal(节点文案(f.find(x=>x.type==='h1')),'作品10');
});

test('画廊直接展示推荐结果，不再显示个性化开关',async()=>{
  const f=图纸页样本([{id:'summer',name:'夏季',acquisitions:3,tags:['夏天']},
    {id:'snow',name:'雪景',tags:['冬天'],favorite:true},{id:'winter',name:'冬季',tags:['冬天']}]);
  f.render();await 等待更新();
  const 顺序=()=>浏览图(f.render()).filter(x=>x.props.className==='bp-market-open').map(x=>x.props['data-store-id']);
  assert.deepEqual(顺序(),['snow','winter','summer']);
  assert.equal(f.find(x=>x.props.type==='checkbox'),undefined);
  assert.doesNotMatch(f.text(),/依据收藏和点赞推荐/);
  assert.equal(f.请求们.length,1);
});
