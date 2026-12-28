// 主页（11-23）：左边一列按高度自动算每组摆几张；三组怎么分；灰树从卡的右边横着长。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { 首页分配, 首页分组, 灰树排, 首页尺寸, 节点小字, 灰树取景, 首页图纸规格, 图纸缩略规格 } from './首页.js';
import { 类型字, 排台树, 台树规格, 并行排位, 台树 } from './台树.js';

import { 画廊字标 } from '../../../viewer/产品字标.mjs';
const 首页源码 = readFileSync(new URL('./首页.js', import.meta.url), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '');
const 画布源码 = readFileSync(new URL('./画布.js', import.meta.url), 'utf8');
const 空项目源 = { 订阅() {}, 取: () => null };
const { 首页, 资源区, 首页图纸卡, 首页取景 } = vm.runInNewContext(首页源码 + '\n({ 首页: 空图首页, 资源区, 首页图纸卡, 首页取景 })', {
  画廊字标,
  类型字, 排台树, 台树规格, 并行排位, 译: 字 => 字, React: { useSyncExternalStore: (_, 取) => 取(), useRef: current => ({ current }), useState: value => [typeof value === 'function' ? value() : value, () => {}], useLayoutEffect() {}, useEffect() {}, useMemo: fn => fn() },
  h: (type, props, ...children) => typeof type === 'function' ? type(props) : { type, props, children },
});

test('图纸和节点同属 Printhub，工作区只出现本机两个页签', () => {
  const 操作 = [], 内容 = { type: 'node-store' };
  const shell = 资源区({ 当前: 'node-store', 切页: 页 => 操作.push(页), 关: () => 操作.push('返回'), 内容 });
  const [页头, 同一内容] = shell.children[0].children;
  const [返回, 导航] = 页头.children;
  assert.equal(导航.props['aria-label'], 'Printhub');
  const 页签 = Array.from(导航.children[0]);
  assert.deepEqual(页签.map(钮 => 钮.props['aria-label']), ['Printhub', 'Printhub my', 'Myhub']);
  const 标志 = 页签.map(钮 => 钮.children[0].props.dangerouslySetInnerHTML.__html);
  assert.deepEqual(标志,Object.values(画廊字标));
  assert.deepEqual(标志.map(svg=>svg.includes('data-logo-sup="my"')),[false,true,false]);
  const 角标 = 标志[1].split('data-logo-sup="my"')[1];
  assert.match(角标, /<rect width="10" height="10" fill="#000"/);
  assert.match(角标, /<path [^>]*stroke="#fff"/);
  assert.ok(标志.every(svg=>svg.includes('data-logo-wordmark') && !svg.includes('<text')));
  assert.deepEqual(页签.filter(钮 => 钮.props['aria-current'] === 'page'), [页签[0]]);
  assert.equal(同一内容, 内容);
  const 私人=资源区({当前:'模板',切页:页=>操作.push(页)}).children[0].children[0].children;
  assert.equal(私人[1].props['aria-label'],'Blueprint');
  assert.deepEqual(Array.from(私人[1].children[0],x=>x.children[0]), ['我的图纸','我的节点']);
  assert.equal(私人[2],null);
  assert.equal(私人[3],null);
  私人[1].children[0][1].props.onClick();
  返回.props.onClick();
  assert.deepEqual(操作, ['masters', '返回']);
});

test('顶栏 Printhub 会关闭 Printhub my 和 Myhub 并重新显示主画廊，常驻切换保留个人页', () => {
  const window = new EventTarget(), 状态 = [], 内容 = { type:'gallery' };
  let 位,卸载;
  const 渲染 = vm.runInNewContext(首页源码+'\n资源区',{
    window, 类型字, 排台树, 台树规格, 并行排位, 译:x=>x, 市场主页:'profile',
    h:(type,props,...children)=>({type,props,children}),
    React:{
      useState(初值) {
        const i = 位++;
        if (!(i in 状态)) 状态[i] = 初值;
        return [状态[i],v=>{状态[i]=v;}];
      },
      useRef:current=>({current}), useLayoutEffect(){}, useEffect(fn){卸载 ||= fn();},
    },
  });
  const 画 = () => {
    位=0;
    return 渲染({当前:'商店',内容}).children[0].children;
  };
  const 打开 = 参数 => window.dispatchEvent(new CustomEvent('blueprint-open-left-tab',{detail:{tab:'商店',...参数}}));
  for (const view of ['manage','favorites']) {
    画()[0].props.导航(view,'本人');
    assert.equal(画()[1],null);
    打开({常驻:true});
    assert.equal(画()[2].props.view,view);
    打开({画廊首页:true});
    assert.equal(画()[1],内容);
    assert.equal(画()[2],null);
  }
  卸载();
});

test('互动固定在市场导航右侧，评价点赞不亮点，点作品后收起并导航', () => {
  const 记录 = [], 入口 = {}, 弹层 = { hidePopover: () => 记录.push('收起') };
  const 节点 = {kind:'node',id:'sample',name:'案例',reviews:0,replies:0,helpful:2,at:Date.now()};
  const 图纸 = {...节点,kind:'blueprint',reviews:1,helpful:0};
  let 项目 = [];
  const ctx = vm.createContext({
    画廊字标, 类型字, 排台树, 台树规格, 并行排位,
    React:{useRef:current=>({current}),useLayoutEffect(){},useEffect(){},useState:x=>[x],useSyncExternalStore:(_,取)=>取()},
    h:(type,props,...children)=>typeof type==='function'?type(props):{type,props,children},
    译:(句,参)=>句.replace('{n}',参?.n), 地区:()=>'zh-CN',
    __blueprintInteractions:{getSnapshot:()=>项目,open:(项,钮)=>记录.push([项,钮])},
  });
  const 页头 = vm.runInContext(首页源码+'\n资源区页头',ctx);
  const 渲染 = 当前 => 页头({当前}).children[2].children;
  const [按钮,空] = 渲染('商店');
  assert.equal(按钮.children[1],'互动');
  assert.equal(空.children[0].children[0],'暂无新互动');
  项目 = [节点];
  assert.equal(渲染('node-store')[0].props['data-unread'],undefined);
  项目 = [图纸,节点];
  const [提示,面板] = 渲染('商店');
  const [首行,次行] = 面板.children[0];
  assert.equal(提示.props['data-unread'],true);
  assert.equal(面板.props.popover,'auto');
  assert.notEqual(首行.props.key,次行.props.key);
  assert.equal(首行.props.title,'案例\n1 条新评价');
  assert.equal(次行.props.title,'案例\n2 人赞了你的评价');
  assert.deepEqual(记录,[]);
  提示.props.ref.current = 入口;
  面板.props.ref.current = 弹层;
  首行.props.onClick();
  assert.deepEqual(记录,['收起',[图纸,入口]]);
  项目 = [{...节点,replies:1}];
  assert.equal(渲染('node-store')[0].props['data-unread'],true);
});

test('首页中央保留打开环境和新建节点，面板打开时中央只留加号', () => {
  const 点击 = [], 打开环境 = () => 点击.push('文件夹'), 开面板 = () => 点击.push('加号');
  const 内容 = 选项 => 首页({ 打开环境, 开面板, ...选项 }).children[0].children[0].children;
  const 按钮 = 选项 => 内容(选项).filter(el => el?.type === 'button');
  const 两钮 = 按钮();
  assert.deepEqual(两钮.map(el => el.children[1].children[0]), ['打开环境', '开始新建节点']);
  for (const el of 两钮) el.props.onClick();
  assert.deepEqual(点击, ['文件夹', '加号']);
  assert.equal(按钮({ 入口忙: true })[0].props.disabled, true);
  const 商店页 = () => null;
  const 入口 = 按钮({ 商店页 });
  assert.deepEqual(入口.map(el => el.children[1].children[0]), ['打开环境', '开始新建节点']);
  assert.equal(入口[1].props['aria-label'], '开始新建节点');
  assert.equal(按钮({ 商店页, 开着: true }).length, 1);
  for (const 选项 of [{ 开着: true }, { 打开环境: undefined }]) {
    assert.deepEqual(按钮(选项).map(el => el.props.onClick), [开面板]);
  }
});

test('从 Printhub 的不同页面返回时焦点回到同一入口', () => {
  const 起 = 画布源码.indexOf('const 资源触发钮 =');
  const 止 = 画布源码.indexOf('const [模板设置入口', 起);
  const window = new EventTarget(), 点击 = [], 焦点 = [];
  const 关资源 = vm.runInNewContext(画布源码.slice(起, 止) + '关资源', {
    React: { useRef: current => ({ current }), useEffect: fn => fn() },
    window, projectPath: '', blankPage: false, set资源图纸() {}, set资源互动() {}, set资源页: 页 => 点击.push(页), requestAnimationFrame: fn => fn(),
  });
  const 触发 = { isConnected: true, focus: () => 焦点.push('市场') };
  for (const 目标 of ['商店', 'manage', 'favorites']) {
    window.dispatchEvent(new CustomEvent('blueprint-open-left-tab', { detail: { tab: '商店', 触发 } }));
    const shell = 资源区({ 当前: '商店', 切页: 页 => 点击.push(页), 关: 关资源 });
    const [返回, 导航] = shell.children[0].children[0].children;
    导航.children[0].find(钮 => 钮.props.key === 目标).props.onClick();
    返回.props.onClick();
    assert.deepEqual(点击.slice(-2), ['商店', '']);
  }
  assert.deepEqual(焦点, ['市场', '市场', '市场']);
});

test('首页保留画布留白，打开新建节点面板或资源区时隐藏左右项目列', () => {
  const 起 = 画布源码.indexOf('        空图 && !templateDraft && !blankPage ? h(空图首页');
  const 止 = 画布源码.indexOf('        !固定首页 && 资源内容 ?', 起);
  const 首页入口 = 画布源码.slice(起, 止).trim().replace(/,$/, '');
  const 场景 = [
    ['', null, false], ['', { 上一层: null }, true], ['', { 方案: { 号: 1 } }, false],
    ['项目库', null, true], ['商店', null, true], ['模板', null, true], ['node-store', null, true], ['masters', null, true],
  ];
  for (const [资源页, 加在, 隐藏] of 场景) {
    const 页面 = vm.runInNewContext(首页入口, {
      h: (type, props) => type(props), 空图首页: 首页, 空图: true, templateDraft: null, blankPage: false, projectPath: '',
      语言: 'zh', leftOpen: false, leftSide: 'r', leftAtTop: true, 固定首页: true, 资源页,
      homeProjects: [{ key: '/project', name: '我的项目' }], homeProjectsReady: true, 首页项目源: 空项目源,
      首页模板们: [], 首页模板目录: { 已读取: () => true }, 模板星们: new Set(),
      onOpenProject: null, onToggleStar: null, onTrashProject: null, onEditProject: null, onOpenEnvironment: null,
      entryBusy: false, 用模板: null, latest: { current: {} }, onTemplateDraft: null, 删模板: null, 星模板: null,
      onBlankPage: () => {}, 开资源: () => {}, 资源内容: null, 加在, 左让: 24, 留白: { canvasRight: 24 },
    });
    const 侧栏容器 = 页面.children[0];
    assert.equal(侧栏容器.props.style.left, '24px');
    assert.equal(侧栏容器.props.style.right, '24px');
    assert.equal(侧栏容器.children[1].props.hidden, 隐藏);
    assert.equal(侧栏容器.children[2].props.hidden, 隐藏);
  }
});

const 首屏卡们 = 列 => Array.from(列.children[1].children[0], 项 => 项.children[0]).filter(Boolean);
const 首页两列 = 选项 => 首页({ 项目源: 空项目源, ...选项 }).children[0].children.slice(1, 3);
test('左列最近、右列收藏，项目不重复，打开和隐藏相互独立', () => {
  const 打开 = [];
  const 项目们 = ['最近', '星标', '前天', '上周', '更早'].map((name, i) => ({ key: '/' + name, name, starred: i === 1 || i === 4 }));
  const 两列 = 首页两列({ 蓝图们: [...项目们, 项目们[0]], 开蓝图: key => 打开.push(key) });
  assert.deepEqual(两列.map(列 => 列.props['aria-label']), ['最近项目', '收藏项目']);
  assert.deepEqual(两列.map(列 => 首屏卡们(列).map(卡 => 卡.props['aria-label'])), [['最近', '前天', '上周'], ['星标', '更早']]);
  for (const 列 of 两列) {
    for (const 项 of 列.children[1].children[0]) {
      const [打开钮, 隐藏钮] = 项.children;
      assert.equal(打开钮.type, 'button');
      assert.equal(隐藏钮.type, 'button');
      assert.equal(隐藏钮.props['aria-label'], '隐藏 ' + 打开钮.props['aria-label']);
      assert.equal(打开钮.children[0].props.className, 'bpc-home-sheet-name');
      assert.ok(!打开钮.props.onMouseEnter);
    }
    首屏卡们(列)[0].props.onClick();
  }
  assert.deepEqual(打开, ['/最近', '/星标']);
});

test('首页只设两个独立滚动区，各首屏四张、滚动至十张，标题和底部入口按列打开项目库', () => {
  const 蓝图们 = Array.from({ length: 50 }, (_, i) => ({ name: '项目' + i, key: '/' + i, path: '/' + i, starred: i % 2 === 0 }));
  const 取过 = [], 进入 = [];
  const 两列 = 首页两列({ 商店页: true, 蓝图们, 项目源: { 订阅() {}, 取: 路径 => { 取过.push(路径); return null; } },
    开项目库: (_, 星标) => 进入.push(星标) });
  for (const [i, 列] of 两列.entries()) {
    const [标题, 滚动区] = 列.children;
    assert.equal(标题.type, 'h2');
    assert.equal(标题.children[0].children[0], 列.props['aria-label']);
    assert.equal(列.props.style['--home-rows'], 4);
    assert.equal(滚动区.props.className, 'bpc-home-sheet-scroll');
    assert.equal(滚动区.props['data-starred'], i ? '' : undefined);
    assert.equal(滚动区.children[0].length, 10);
    assert.equal(首屏卡们(列).length, 4);
    for (const 入口 of [标题.children[0], 滚动区.children[2]]) 入口.props.onClick({ currentTarget: 入口 });
  }
  assert.deepEqual(取过, ['/1','/3','/5','/7','/0','/2','/4','/6']);
  assert.deepEqual(进入, [false, false, true, true]);
});

test('回首页首帧显示八个项目，单张结构变化只替换对应预览', () => {
  const 蓝图们 = Array.from({ length: 8 }, (_, i) => ({ key: '/项目' + i, path: '/项目' + i, name: '项目' + i, starred: i >= 4 }));
  const 树们 = new Map(蓝图们.map(项 => [项.path, 台树({ 节点们: [{ 编号: '根' }] })]));
  const 项目源 = { 订阅() {}, 取: path => 树们.get(path) };
  const 首帧 = () => 首页两列({ 蓝图们, 项目源 }).flatMap(列 => 首屏卡们(列).map(卡 => 卡.children[1]));
  const 初次 = 首帧();
  assert.equal(初次.length, 8);
  assert.ok(初次.every(图 => 图.type === 'svg' && 图.children[1].length === 1));
  const 原排版 = [...树们.values()].map(首页取景);
  蓝图们[0].updated = 123;
  for (const i of [1, 7]) 树们.set(蓝图们[i].path, 台树({ 节点们: [{ 编号: '根' }, { 编号: '新', 上一层: '根' }] }));
  assert.deepEqual(首帧().map(图 => 图.children[1].length), [1, 2, 1, 1, 1, 1, 1, 2]);
  [...树们.values()].forEach((图, i) => assert.equal(首页取景(图) === 原排版[i], i !== 1 && i !== 7));
});

test('重启先显示八个项目，旧模板快照不混入，隐藏后可以逐列撤销', async () => {
  let 文 = '', 次数 = 0;
  const 本机 = { getItem: () => 文, setItem: (_, 新) => { 文 = 新; 次数++; } };
  const 启动 = () => vm.runInNewContext(首页源码 + '\n({ 首页: 空图首页, 首页快照 })', {
    localStorage: 本机, 类型字, 译: 字 => 字, queueMicrotask, TextEncoder,
    React: { useSyncExternalStore: (_, 取) => 取(), useRef: current => ({ current }),
      useState: value => [typeof value === 'function' ? value() : value, () => {}], useLayoutEffect() {}, useEffect() {}, useMemo: fn => fn() },
    h: (type, props, ...children) => typeof type === 'function' ? type(props) : { type, props, children },
  });
  const 排 = 首页取景({ 图纸方向: '竖', 节点们: [{ 键: '内部标识', 名字: '内部节点名' }, { 键: '后续', 接在: '内部标识' }] });
  const 列 = 栏 => Array.from({ length: 8 }, (_, i) => ({ key: 栏 + i, name: 栏 + i, starred: i >= 4, 排, 说明: '内部描述' }));
  const 首次 = 启动();
  首次.首页快照.记('项目', 列('项目'));
  首次.首页快照.记('模板', 列('模板'));
  await Promise.resolve();
  assert.equal(次数, 1);
  assert.doesNotMatch(文, /内部标识|内部节点名|内部描述/);
  首次.首页快照.记打开('模板3');
  首次.首页快照.记模板星(new Set(['模板0', '模板1']));
  await Promise.resolve();
  const 重开 = 启动();
  assert.ok(重开.首页快照.取().打开时间.get('模板3') > 0);
  assert.deepEqual(Array.from(重开.首页快照.取().模板星), ['模板0', '模板1']);
  assert.equal(重开.首页快照.取().项目[0].排.方向, '竖');
  const 两列 = 选项 => 重开.首页({ 商店页: true, 项目源: 空项目源, 项目就绪: false, ...选项 })
    .children[0].children.slice(1, 3).flatMap(首屏卡们);
  const 初帧 = 两列();
  assert.equal(初帧.length, 8);
  assert.ok(初帧.every(卡 => 卡.props['aria-label'].startsWith('项目')));
  for (const 卡 of 初帧) {
    const 图 = 卡.children[1];
    assert.equal(图.type, 'svg');
    assert.equal(图.children[1].length, 2);
    assert.equal(图.children[0].children[0].props.d, 排.线们[0].d);
    assert.equal(图.children[1][1].props['data-tip'], '');
    assert.equal(图.children[1][1].children[0].props.width, 13);
  }
  const 换序 = 两列({ 项目就绪: true, 蓝图们: [{ key: '项目3', path: '/项目3', name: '新名' }, { key: '另一个项目', name: '新项目' }] });
  assert.equal(换序[0].children[1].type, 'svg');
  assert.equal(换序[1].children[1], null);
  const 恢复两列 = () => 启动().首页({ 商店页: true, 项目源: 空项目源, 项目就绪: false }).children[0].children.slice(1, 3);
  for (const i of [0, 1]) {
    恢复两列()[i].children[1].children[0][0].children[1].props.onClick();
    await Promise.resolve();
  }
  assert.deepEqual(恢复两列().map(列 => 首屏卡们(列).map(卡 => 卡.props['aria-label'])),
    [['项目1', '项目2', '项目3'], ['项目5', '项目6', '项目7']]);
  恢复两列()[0].children[0].children[1].props.onClick();
  await Promise.resolve();
  assert.deepEqual(恢复两列().map(列 => 首屏卡们(列).length), [4, 3]);
  恢复两列()[1].children[0].children[1].props.onClick();
  await Promise.resolve();
  assert.equal(启动().首页快照.取().隐藏.项目.size, 0);
  重开.首页快照.记('模板', []);
  await Promise.resolve();
  const 再开 = 启动().首页快照.取();
  assert.equal(再开.项目.length, 8);
  assert.equal(再开.模板.length, 0);
  文 = JSON.stringify({ 版本: 1, 项目: [{ key: '旧', name: '旧', 图: {
    方向: '横', 框: [-2, 6, 44, 20], 块: [[0, 8, 1]], 线: '',
  } }] });
  const 旧排 = 启动().首页快照.取().项目[0].排;
  assert.equal(首页图纸卡({ 排: 旧排, 首页预览: true }).children[1].children[1].length, 1);
  文 = '损坏的内容';
  assert.equal(启动().首页快照.取().项目.length, 0);
});

test('点到本地预览时等目录返回，用真实模板打开，已移除的模板不打开', async () => {
  const 开始 = 画布源码.indexOf('latest.current.首页用模板 =');
  const 结束 = 画布源码.indexOf('latest.current.预览模板 =', 开始);
  const 打开 = [], latest = { current: { 预览模板: 模 => 打开.push(模) } };
  const 模板 = { 名: '个人网站', 节点们: [{ 键: '开始' }] };
  let 完成;
  const 读取 = new Promise(resolve => { 完成 = resolve; });
  vm.runInNewContext(画布源码.slice(开始, 结束), { latest, 译: 字 => 字,
    首页模板目录: { 已读取: () => false, 刷新: () => 读取 } });
  const 等待 = latest.current.首页用模板(模板.名);
  assert.equal(打开.length, 0);
  完成([模板]);
  await 等待;
  assert.equal(打开[0], 模板);
  await assert.rejects(latest.current.首页用模板('已移除'), /没有这个模板/);
  assert.equal(打开.length, 1);
});

test('模板目录共用在途请求，同一响应不重排，旧请求和错误不能覆盖新目录', async () => {
  const 请求们 = [], 更新 = [];
  const 目录 = vm.runInNewContext(首页源码 + '\n创建首页模板目录()', {
    类型字, 译: 字 => 字, fetch: url => {
      assert.equal(url, '/studio/api/platform?模板目录=1&加节点=1');
      return new Promise(resolve => 请求们.push(数据 => resolve({ text: () => JSON.stringify(数据) })));
    },
  });
  const 响应 = 名 => ({ ok: true, value: { 模板们: [{ 名 }] } });
  const 退订 = 目录.订阅(() => 更新.push(目录.取()[0]?.名));
  const 初次 = 目录.刷新();
  assert.equal(初次, 目录.刷新());
  请求们.shift()(响应('初稿'));
  const 上次 = await 初次;
  const 返回 = 目录.刷新();
  assert.equal(目录.取(), 上次);
  请求们.shift()(响应('初稿'));
  assert.equal(await 返回, 上次);
  const 旧读 = 目录.刷新(), 新读 = 目录.刷新(true);
  请求们.pop()(响应('新稿'));
  const 最新 = await 新读;
  请求们.shift()(响应('过期的初稿'));
  await 旧读;
  const 失败 = 目录.刷新();
  请求们.shift()({ ok: false, message: '暂不可用' });
  await assert.rejects(失败, /暂不可用/);
  assert.equal(目录.取(), 最新);
  assert.deepEqual(更新, ['初稿', '新稿']);
  退订();
  目录.清空();
  assert.equal(目录.取().length, 0);
});

test('收藏项目在左右两列间移动，空列不拿模板补位', () => {
  const 项 = { key: '/a', name: '项目甲' };
  const 取列 = () => 首页两列({ 商店页: true, 蓝图们: [项], 模板们: [{ 名: '收藏模板' }, { 名: '最近模板' }],
    模板星们: new Set(['收藏模板']) }).map(列 => 首屏卡们(列).map(卡 => 卡.props['aria-label']));
  assert.deepEqual(取列(), [['项目甲'], []]);
  项.starred = true;
  assert.deepEqual(取列(), [[], ['项目甲']]);
  项.starred = false;
  assert.deepEqual(取列(), [['项目甲'], []]);
});

test('同一棵项目树切换方向会更新缩略图的层级和连线，节点尺寸保持不变', () => {
  const 树 = 台树({ 节点们: [{ 编号: '根' }, { 编号: '左', 上一层: '根' }, { 编号: '右', 上一层: '根' }],
    连线们: [{ 从: '根', 到: '左' }, { 从: '根', 到: '右' }] });
  const 横 = 首页取景({ ...树, 图纸方向: '横' });
  const 竖 = 首页取景({ ...树, 图纸方向: '竖' });
  assert.notEqual(横, 竖);
  assert.equal(首页取景({ ...树, 图纸方向: '竖' }), 竖);
  const [根, 左, 右] = 竖.节点们;
  assert.ok(根.y < 左.y && 左.y === 右.y && 右.x - 左.x > 左.宽);
  assert.ok(横.节点们[0].x < 横.节点们[1].x);
  assert.equal(竖.线们.length, 2);
  for (const 子 of [左, 右]) {
    assert.ok(竖.线们.some(线 => 线.d.startsWith(`M${根.x + 根.宽 / 2} ${根.y + 根.高}V`) && 线.d.endsWith(`H${子.x + 子.宽 / 2}V${子.y}`)));
  }
  for (const [i, 块] of 竖.节点们.entries()) {
    assert.equal(块.宽, 横.节点们[i].宽);
    assert.equal(块.高, 横.节点们[i].高);
  }
});

test('竖版旧树保留上方的根节点，横向展开的分支以根节点为中心取景', () => {
  const 多层 = Array.from({ length: 14 }, (_, i) => ({ 键: '层' + i, 接在: i ? '层' + (i - 1) : null }));
  const 分支 = Array.from({ length: 24 }, (_, i) => ({ 键: '分支' + i, 接在: '层0' }));
  const 排 = 灰树取景([...多层, ...分支], 首页图纸规格, undefined, '竖');
  const [左, 顶, 宽, 高] = 首页图纸卡({ 排 }).children[1].props.viewBox.split(' ').map(Number);
  assert.ok(排.宽 > 宽 && 排.高 > 高);
  const 根 = 排.节点们[0];
  assert.equal(顶, 排.顶);
  assert.equal(根.x + 首页图纸规格.灰宽 / 2, 左 + 宽 / 2);
  assert.equal(排.线们.length, 多层.length + 分支.length - 1);
});

test('线稿只给根节点加左脊，分支空心、末端为短块，项目库保留原简图', () => {
  const 节点们 = [{ 键: '起点', 名字: '不写在小图上' }, { 键: '分支', 接在: '起点' }, { 键: '末端', 接在: '分支' }];
  const 排 = 首页取景({ 节点们 });
  const [标题, 图] = 首页图纸卡({ 首页预览: true, 名称: '测试项目', 排 }).children;
  assert.equal(标题.children[0], '测试项目');
  assert.equal(图.props['aria-hidden'], true);
  const [连线, 块] = 图.children;
  assert.equal(连线.children[0].props['data-trunk'], '');
  assert.equal(连线.children[1].props.d, 排.线们[1].d);
  assert.deepEqual(Array.from(块, 组 => !!组.children[1]), [true, false, false]);
  assert.deepEqual(Array.from(块, 组 => 组.props['data-tip'] === ''), [false, false, true]);
  assert.deepEqual(Array.from(块, 组 => 组.children[0].props.width), [21, 18, 13]);
  assert.ok(块.every(组 => 组.children.filter(Boolean).every(el => el.type === 'rect' && !el.children.length)));
  assert.ok(!JSON.stringify(图).includes('不写在小图上'));
  const 库图 = 首页图纸卡({ 排: 灰树取景(节点们, 首页图纸规格) }).children[1];
  assert.deepEqual(库图.props.viewBox.split(' ').map(Number).slice(2), [384, 232]);
  for (const 组 of 库图.children[1]) {
    assert.equal(组.children[0].props.width, 首页图纸规格.灰宽);
    assert.equal(组.children[0].props.height, 首页图纸规格.灰高);
    assert.equal(!!组.children[1], 组.props['data-level'] === 1);
  }
});

test('首页横竖线稿共用取景，单根不变形，密集分支和长链完整落在安全边距内', () => {
  const 多层图 = [null, 1, 1, 1, 1, 1, 1, 2, 2, 3, 3, 4, 4, 6, 6, 8, 9, 10, 10, 10, 15, 15, 15, 19, 19, 19, 20, 24, 27];
  const 长链 = [null, ...Array.from({ length: 89 }, (_, i) => i + 1)];
  for (const 图纸方向 of ['横', '竖']) for (const 母们 of [[null], [null, 1, 1, 1, 2], 多层图, 长链, [null, ...Array(89).fill(1)]]) {
    const 节点们 = 母们.map((母, i) => ({ 键: String(i + 1), 接在: 母 && String(母) }));
    const 排 = 首页取景({ 节点们, 图纸方向 });
    const 图 = 首页图纸卡({ 首页预览: true, 名称: '预览', 排 }).children[1];
    assert.equal(图.props.preserveAspectRatio, 'xMidYMid meet');
    assert.equal(图.props.viewBox, '0 0 276 122');
    assert.equal(图.children[1].length, 节点们.length);
    assert.equal(排.线们.length, 节点们.length - 1);
    assert.equal(排.节点们[0].宽, 21);
    assert.equal(排.节点们[0].高, 8);
    for (const [i, a] of 排.节点们.entries()) {
      assert.ok(a.x >= 20 && a.x + a.宽 <= 256 && a.y >= 4.98 && a.y + a.高 <= 117.02);
      assert.ok(a.宽 > 0 && a.高 > 0);
      for (const b of 排.节点们.slice(i + 1)) {
        assert.ok(a.x + a.宽 <= b.x || b.x + b.宽 <= a.x || a.y + a.高 <= b.y || b.y + b.高 <= a.y);
      }
    }
  }
});

test('首页按显式连线判断末端，保留手动连线、并行汇合和独立根', () => {
  const 节点们 = [{ 键: '甲' }, { 键: '乙', 接在: '甲' }, { 键: '丙', 接在: '甲' }, { 键: '丁' }];
  const 断开 = 首页取景({ 节点们, 连线们: [] });
  assert.equal(断开.线们.length, 0);
  assert.ok(断开.节点们.every(块 => 块.层 === 1 && !块.末端));
  const 汇合 = 首页取景({ 节点们, 连线们: [{ 从: '甲', 到: '乙' }, { 从: '甲', 到: '丙' }, { 从: '乙', 到: '丙' }] });
  assert.equal(汇合.线们.length, 3);
  assert.deepEqual(Array.from(汇合.节点们, 块 => 块.末端), [false, false, true, false]);
  const 并行 = 首页取景({ 节点们: [{ 键: '甲', 并行母组: '组' }, { 键: '乙', 并行母组: '组' }, { 键: '丙', 接在: '甲' }] });
  assert.equal(并行.线们.length, 2);
  assert.equal(并行.节点们.length, 3);
});

test('首页与市场预览完整保留密集分支、汇合节点与独立节点', () => {
  const 节点们 = ['策划', '制作', '汇合', '单独', ...Array.from({length: 25}, (_, i) => '素材' + i)].map(键 => ({ 键 }));
  const 连线们 = [{ 从: '策划', 到: '汇合' }, { 从: '制作', 到: '汇合' },
    ...节点们.slice(4).map(节 => ({ 从: '制作', 到: 节.键 }))];
  const 概览 = 灰树取景(节点们, 首页图纸规格, 连线们);
  assert.deepEqual(概览.节点们.map(节 => 节.键), 节点们.map(节 => 节.键));
  assert.equal(概览.线们.length, 概览.节点们.length - 2);
  assert.equal(灰树取景(节点们, 图纸缩略规格, 连线们).节点们.length, 节点们.length);
  assert.equal(灰树取景(节点们, 首页图纸规格, []).节点们.length, 节点们.length);
  const 独立 = 节点们.map(节 => ({ ...节, 接在: '' }));
  assert.equal(灰树取景(独立, 首页图纸规格).节点们.length, 独立.length);
});

test('首页保留手动连线、同层绕线和断开状态，不绘制额外的虚拟根', () => {
  const 节点们 = [{ 键: '策划' }, { 键: '开发', 接在: '策划' }, { 键: '验收', 接在: '策划' }];
  const 取景 = 线 => 灰树取景(节点们, 首页图纸规格, 线);
  assert.equal(取景().线们.length, 2);
  assert.equal(取景([]).线们.length, 0);
  const 图 = 取景([{ 从: '策划', 到: '开发' }, { 从: '策划', 到: '验收' }, { 从: '开发', 到: '验收' }]);
  assert.equal(图.线们.length, 3);
  assert.ok(图.线们.every(线 => 线.拐 <= 图.左 + 图.宽));
});

test('本地模板预览按安装名查找，只打开预览', async () => {
  const 模板 = { 名: '用户自己的安装名', 节点们: [{ 键: 'N1', 名字: '开始' }] };
  const 次序 = [], latest = { current: {
    onBlankPage: 完成 => { 次序.push('打开空白页'); 完成(); },
    set模板预览: 预览 => { 次序.push('打开预览'); assert.equal(预览.名, 模板.名); },
    要项目: () => assert.fail('此时不能创建项目'),
  } };
  const 记录 = [];
  const context = { latest, 首页快照: { 记打开: 名 => 记录.push(名) }, 译: 字 => 字, 开预览: 模 => 模, set模板设置入口() {},
    首页模板目录: { 刷新: async 强制 => { assert.equal(强制, true); 次序.push('刷新本地模板'); return [模板]; } } };
  const 刷新起 = 画布源码.indexOf('latest.current.首页刷新商店模板 =');
  const 刷新止 = 画布源码.indexOf('      const 是空图', 刷新起);
  const 预览起 = 画布源码.indexOf('latest.current.预览模板 =');
  const 预览止 = 画布源码.indexOf('      /** 开工时', 预览起);
  vm.runInNewContext(画布源码.slice(刷新起, 刷新止) + '\n' + 画布源码.slice(预览起, 预览止), context);
  assert.equal(await latest.current.首页刷新商店模板(模板.名), 模板);
  await latest.current.预览模板(模板);
  assert.deepEqual(次序, ['刷新本地模板', '打开空白页', '打开预览']);
  assert.deepEqual(记录, [模板.名]);
  await assert.rejects(latest.current.首页刷新商店模板('不存在'), /没有这个模板/);
});

test('首页只保留英文标语，空项目的中文副标题跟随语言切换', () => {
  const 标题 = (语言, 路径) => 首页({ 语言, 路径 }).children[0].children[0].children[0];
  for (const 语言 of ['zh', 'en']) {
    const [英文, 副标题] = 标题(语言).children;
    assert.equal(英文.props.lang, 'en');
    assert.equal(副标题, null);
  }
  assert.equal(标题('zh', '/项目').children[1].props.lang, 'zh-CN');
  assert.equal(标题('en', '/项目').children[1], null);
});

test('成品模板先打开预览，开工失败可重试，并行开工只建一个项目', async () => {
  const 次序 = [], 名 = '个人网站开发', 路径 = '/projects/新项目';
  const 模板 = { 名, 图纸方向: '竖', 节点们: [{ 键: 'root', 名字: '策划' }], 连线们: [] };
  const 键们 = { root: 'N0' };
  let 次数 = 0;
  const latest = { current: {
    onBlankPage: 完成 => { 次序.push('打开预览'); 完成(); },
    set模板预览() {},
    要项目: async ({ 暂留首页, 模板: 送出 }) => {
      assert.equal(暂留首页, true);
      assert.equal(送出.名, 名);
      assert.equal(送出.图纸方向, '竖');
      assert.equal(送出.节点们[0].键, 'root');
      次序.push('创建带模板的项目');
      if (++次数 === 1) throw Object.assign(new Error('请连接模型'), { settingsTab:'media' });
      return { 路径, 键们, 仍可进入: () => true, 进入: () => 次序.push('打开普通项目') };
    },
  } };
  const 开始 = 画布源码.indexOf('latest.current.首页用模板 =');
  const 结束 = 画布源码.indexOf('latest.current.首页读树', 开始);
  const 设置入口 = [];
  vm.runInNewContext(画布源码.slice(开始, 结束), { latest, 首页快照: { 记打开() {} }, 首页模板目录: { 已读取: () => true, 取: () => [模板] }, 译: 字 => 字, 开预览: 模 => 模,
    预览交出: 模 => 模.节点们, set模板设置入口: value => 设置入口.push(value) });
  await latest.current.首页用模板(名);
  assert.deepEqual(次序, ['打开预览']);
  await assert.rejects(latest.current.预览成真(), /请连接模型/);
  assert.equal(latest.current.模板预览, 模板);
  assert.equal(设置入口.at(-1), 'media');
  const 甲 = latest.current.预览成真(), 乙 = latest.current.预览成真();
  assert.equal(甲, 乙);
  assert.equal((await 甲).键们, 键们);
  assert.deepEqual(次序, ['打开预览', '创建带模板的项目', '创建带模板的项目', '打开普通项目']);
});

test('新建模板草稿隐藏回收站，普通项目提供回收站', () => {
  const 开始 = 画布源码.indexOf('const 新模板草稿 =');
  const 结束 = 画布源码.indexOf('latest.current.回收项目 =', 开始);
  const 计算 = templateDraft => vm.runInNewContext(画布源码.slice(开始, 结束) + '\n回收项目', {
    templateDraft, view: 'canvas', hideWorkbenchToolbar: false, 模板预览: null, project: '/project',
  });
  assert.equal(计算({ 原名: '' }), '');
  assert.equal(计算(null), '/project');
});

test('每组摆几张按高度算：放得下就全摆，放不下轮着分、留出「还有 N 个」那一行；空组不占地方', () => {
  assert.deepEqual(首页分配([2, 3, 2], 2000), [2, 3, 2], '高够就全摆');
  assert.deepEqual(首页分配([20, 20, 10], 3000), [20, 4, 4], '星标全摆，最近、模板最多 4 张');
  assert.deepEqual(首页分配([0, 20, 10], 3000), [0, 4, 4], '星标空了，最近还是最多 4 张（上限照组的位置认，空组也要传进来）');
  assert.deepEqual(首页分配([20, 20, 10], 600), [20, 1, 1], '星标多到放不下也全摆（这一列自己滚），别的组至少一张');
  const 摆 = 首页分配([2, 20, 10], 700);
  const 量 = 摆.reduce((h, n, i) => h + 首页尺寸.头 + n * 首页尺寸.行 - 8 + (n < [2, 20, 10][i] ? 首页尺寸.更多 : 0), 0) + 2 * 首页尺寸.组间;
  assert.ok(量 <= 700 - 2 * 首页尺寸.留, `摆 ${摆} 量 ${量}`);
  assert.equal(摆[0], 2, '星标两张轮得到');
  assert.ok(摆[1] >= 2 && 摆[2] >= 2, '最近、模板都分到几张');
  assert.ok(首页分配([2, 20, 10], 2000)[1] >= 摆[1], '窗口高了不会少摆');
  assert.deepEqual(首页分配([0, 6, 0], 2000), [0, 4, 0], '最近有 6 张也只摆 4 张');
  assert.deepEqual(首页分配([3, 3, 3], 100), [3, 1, 1], '再矮也每组一张，星标照样全摆');
  assert.deepEqual(首页分配([0, 0, 0], 600), [0, 0, 0]);
});

test('三组：星标、最近（没加星的）、模板；正在看的这张空白蓝图不列', () => {
  const 组 = 首页分组([{ key: '/a', name: 'A', starred: true }, { key: '/b', name: 'B' }, { key: '/c', name: 'C' }],
    [{ 名: '游戏开发', 一句: '做游戏', 节点们: [] }], '/c/');
  assert.deepEqual(组.map(g => [g.键, g.卡们.map(x => x.name)]), [['星标', ['A']], ['最近', ['B']], ['模板', ['游戏开发']]]);
  assert.equal(组[2].卡们[0].种, '模板');
});

test('灰树：卡是根不画，最上面一排是第一列，往右一层一列；父节点对着孩子的中间；挪进上下边以内', () => {
  const 卡 = { x: 48, y: 300, w: 216, h: 44 };
  const 节们 = [{ 键: 'p', 名字: 'plan', 类型: '专家', 大师: 'plan', 接在: null }, { 键: 'a', 名字: '策划', 类型: '专家', 大师: '游戏策划', 接在: 'p' },
    { 键: 'b', 名字: '程序', 类型: 'claude-code', 接在: 'p' }, { 键: 'c', 名字: '关卡', 类型: '普通', 接在: 'b' }];
  const 树 = 灰树排(节们, 卡, 700);
  const 位 = Object.fromEntries(树.节点们.map(n => [n.键, n]));
  assert.equal(位.p.x, 卡.x + 卡.w + 首页尺寸.离卡);
  assert.equal(位.a.x, 位.p.x + 首页尺寸.灰列);
  assert.equal(位.c.x, 位.b.x + 首页尺寸.灰列);
  assert.equal(位.p.y, (位.a.y + 位.b.y) / 2, '父对着孩子中间');
  assert.equal(树.线们.length, 4, '一个节点一条线（根那条从卡出来）');
  assert.ok(树.线们[0].d.startsWith(`M${卡.x + 卡.w} `), '第一条从卡的右边出来');
  assert.equal(位.a.小字, '游戏策划'); assert.equal(位.b.小字, 'Claude Code'); assert.equal(位.c.小字, '常规');
  const 低 = 灰树排(节们, { ...卡, y: 680 }, 700);
  assert.ok(Math.max(...低.节点们.map(n => n.y)) + 首页尺寸.灰高 <= 700 - 8, '卡在底下时树往上挪');
  assert.deepEqual(灰树排([], 卡, 700), { 节点们: [], 线们: [] });
  assert.equal(节点小字({ 类型: '专家' }), '自定义节点');
});

test('灰树：两张并行母卡共用四张子卡，下一层也能并行汇合', () => {
  const 卡 = { x: 48, y: 300, w: 216, h: 44 };
  const 树 = 灰树排([
    { 键: '策划', 并行母组: '策划组' }, { 键: '制作', 并行母组: '策划组' },
    { 键: '玩法', 接在: '制作' }, { 键: '关卡', 接在: '制作' },
    { 键: '美术', 接在: '制作', 并行母组: '美术组' }, { 键: '原画', 接在: '制作', 并行母组: '美术组' },
    { 键: '场景', 接在: '美术' },
  ], 卡, 700);
  const 位 = Object.fromEntries(树.节点们.map(n => [n.键, n]));
  assert.equal(树.节点们.length, 7);
  assert.equal(位.策划.x, 位.制作.x);
  assert.equal(位.制作.y - 位.策划.y, 首页尺寸.灰行);
  assert.equal(位.场景.y, (位.美术.y + 位.原画.y) / 2);
  for (const 母 of [位.策划, 位.制作, 位.美术, 位.原画]) {
    assert.ok(树.线们.some(l => l.d.startsWith(`M${母.x + 首页尺寸.灰宽} ${母.y + 首页尺寸.灰高 / 2}H`)));
  }
  assert.equal(树.线们.filter(l => l.层 === 2 && l.d.endsWith('H' + 位.玩法.x)).length, 4);
  assert.equal(树.线们.filter(l => l.层 === 3 && l.d.endsWith('H' + 位.场景.x)).length, 1);
});

test('模板那一组（11-24）：能新建时第一行是「新建模板」；加了星的模板排前面，别的照原来的先后', () => {
  const 模们 = [{ 名: '甲', 节点们: [] }, { 名: '乙', 节点们: [] }, { 名: '丙', 节点们: [] }];
  assert.deepEqual(首页分组([], 模们, '', { 模板星们: new Set(['丙']), 有新建: true })[2].卡们.map(x => [x.种, x.name, !!x.starred]),
    [['新建', '新建模板', false], ['模板', '丙', true], ['模板', '甲', false], ['模板', '乙', false]]);
  assert.deepEqual(首页分组([], 模们)[2].卡们.map(x => x.name), ['甲', '乙', '丙'], '没给就照旧');
});

test('示例模板只在显示时翻译：卡片和简介用译文，点开仍传原名；用户自己的模板原样显示', async () => {
  const 用 = [], 平 = x => Array.isArray(x) ? x.flatMap(平) : x?.children ? [x, ...x.children.flatMap(平)] : [x];
  const 显 = vm.runInNewContext(首页源码 + '\n空图首页', {
    类型字, 译: (字, 参) => 'EN ' + 字.replace('{name}', 参?.name ?? '{name}'), window: { innerHeight: 900 },
    React: { useRef: current => ({ current }), useState: value => [typeof value === 'function' ? value() : value, () => {}], useLayoutEffect() {}, useEffect() {}, useMemo: fn => fn(), useCallback: fn => fn },
    h: (type, props, ...children) => typeof type === 'function' ? type(props || {}) : { type, props: props || {}, children },
  });
  const 名 = '3D 游戏开发（示例）', 简介 = '想做一个 3D 小游戏：先把玩法做成立，再定美术风格、做模型';
  const 全 = 平(显({ 路径: '/已打开的空项目', 模板们: [{ 名, 一句: 简介, 节点们: [] }, { 名: '我的流程', 一句: '自己写的', 节点们: [] }], 用模板: x => 用.push(x) }));
  const 卡们 = 全.filter(x => x?.props?.['data-kind'] === '模板');
  assert.deepEqual(卡们.map(卡 => 平(卡).filter(x => x?.type === 'b' || x?.type === 'small').map(x => x.children[0])),
    [['EN ' + 名, 'EN ' + 简介], ['我的流程', '自己写的']]);
  await 卡们[0].props.onClick({ target: { closest: () => null } });
  assert.deepEqual(用, [名]);
});

test('刚加星的旧项目即使排在十个收藏之后，也立即进入右列首位，不改变最近项目顺序', () => {
  const 蓝图们 = Array.from({ length: 14 }, (_, i) => ({ key: '/' + i, name: '项目' + i, starred: i < 7 || i >= 10 }));
  const 看 = (选项 = {}) => 首页两列({ 蓝图们, ...选项 }).map(列 => 首屏卡们(列).map(卡 => 卡.props['aria-label']));
  const 原 = 看();
  Object.assign(蓝图们[9], { starred: true, starredAt: 100 });
  assert.deepEqual(看(), [['项目7', '项目8'], ['项目9', '项目0', '项目1', '项目2']]);
  Object.assign(蓝图们[8], { starred: true, starredAt: 101 });
  assert.deepEqual(看()[1], ['项目8', '项目9', '项目0', '项目1']);
  蓝图们[8].starred = 蓝图们[9].starred = false;
  assert.deepEqual(看(), 原);
});

test('首页快照未刷新时，新星标优先于旧的隐藏记录，再次隐藏仍有效', async () => {
  const 本机 = { 文: JSON.stringify({ 版本: 1, 隐藏: { 项目: ['/旧'] }, 项目: [{ key: '/另', name: '另', starred: false, 图: null }] }) };
  const 启动 = () => vm.runInNewContext(首页源码 + '\n空图首页', {
    localStorage: { getItem: () => 本机.文, setItem: (_, 文) => { 本机.文 = 文; } }, 类型字, 译: 字 => 字, queueMicrotask, TextEncoder,
    React: { useSyncExternalStore: (_, 取) => 取(), useRef: current => ({ current }),
      useState: value => [typeof value === 'function' ? value() : value, () => {}], useLayoutEffect() {}, useEffect() {}, useMemo: fn => fn() },
    h: (type, props, ...children) => typeof type === 'function' ? type(props) : { type, props, children },
  });
  const 旧 = { key: '/旧', path: '/旧', name: '旧', starred: true, starredAt: 100 };
  const 右列 = 项目就绪 => 启动()({ 蓝图们: [旧], 项目就绪, 项目源: 空项目源 }).children[0].children[2];
  assert.deepEqual(首屏卡们(右列(false)).map(卡 => 卡.props['aria-label']), ['旧']);
  右列(true).children[1].children[0][0].children[1].props.onClick();
  await Promise.resolve();
  assert.equal(首屏卡们(右列(true)).length, 0);
  旧.starredAt++;
  assert.equal(首屏卡们(右列(true)).length, 1);
});

test('同一首页从三个收藏实时变成四个，最近列点过隐藏也能加星，右列自动回顶', () => {
  const hooks = [], refs = [], tasks = [];
  let index = 0, refIndex = 0;
  const render = vm.runInNewContext(首页源码 + '\n空图首页', {
    类型字, 译: 字 => 字, queueMicrotask, TextEncoder, localStorage: { getItem: () => null, setItem() {} },
    React: {
      useSyncExternalStore: (_, 取) => 取(), useRef: current => refs[refIndex++] ||= { current },
      useState: value => {
        const i = index++;
        if (!(i in hooks)) hooks[i] = typeof value === 'function' ? value() : value;
        return [hooks[i], 新 => { hooks[i] = 新; }];
      },
      useMemo: fn => fn(), useLayoutEffect: fn => tasks.push(fn), useEffect() {},
    },
    h: (type, props, ...children) => typeof type === 'function' ? type(props) : { type, props, children },
  });
  const 旧收藏 = ['街巷尸潮', '风之旅人', '申城尸潮'].map(name => ({ name, key: '/' + name, starred: true }));
  const 目标 = { name: '个人网站开发', key: '/web', path: '/web' };
  const 右滚动 = { scrollTop: 0 };
  const 更新 = 项 => {
    index = refIndex = 0;
    const 两列 = render({ 蓝图们: [...旧收藏, 项], 项目源: 空项目源 }).children[0].children.slice(1, 3);
    两列[1].children[1].props.ref.current = 右滚动;
    tasks.splice(0).forEach(fn => fn());
    return 两列;
  };
  const 初次 = 更新(目标);
  assert.equal(首屏卡们(初次[1]).length, 3);
  初次[0].children[1].children[0][0].children[1].props.onClick();
  assert.equal(首屏卡们(更新(目标)[0]).length, 0);
  右滚动.scrollTop = 250;
  const [左, 右] = 更新({ ...目标, starred: true, starredAt: 1234 });
  assert.equal(首屏卡们(左).length, 0);
  assert.deepEqual(首屏卡们(右).map(卡 => 卡.props['aria-label']), ['个人网站开发', '街巷尸潮', '风之旅人', '申城尸潮']);
  assert.equal(右滚动.scrollTop, 0);
});

test('左右列分别滚动，分批加载到第十张，互不影响', () => {
  const 卡们 = Array.from({ length: 12 }, (_, i) => ({ key: '/' + i, name: '项目' + i }));
  for (const 收藏 of [false, true]) {
    let 数量;
    const 列组件 = vm.runInNewContext(首页源码 + '\n首页项目列', {
      类型字, 译: 字 => 字,
      React: { useState: 初始 => [数量 ?? 初始, 值 => { 数量 = 值; }], useRef: current => ({ current }), useLayoutEffect() {} },
      h: (type, props, ...children) => ({ type, props, children }),
    });
    const 渲染 = () => 列组件({ 收藏, 卡们: 卡们.slice(0, 10), 画卡: 卡 => 卡.key }).children[1];
    for (const [距离, 期望] of [[0, 4], [100, 8], [650, 10], [0, 10]]) {
      渲染().props.onScroll({ currentTarget: { scrollTop: 距离, clientHeight: 400 } });
      assert.deepEqual(Array.from(渲染().children[0]).filter(项 => typeof 项 === 'string'), 卡们.slice(0, 期望).map(卡 => 卡.key));
    }
  }
});

test('外侧刻度跟随滚动和窗口高度，卡片能放下时隐藏，离开时移除监听', () => {
  let 重量, 滚动;
  const 监听 = vm.runInNewContext(首页源码 + '\n监听首页刻度', {
    类型字, 译: 字 => 字, getComputedStyle: () => ({ paddingTop: '5px', paddingBottom: '5px' }),
    ResizeObserver: class {
      constructor(fn) { 重量 = fn; }
      observe(el) { assert.equal(el, 区); }
      disconnect() { 重量 = null; }
    },
  });
  const 刻度 = { style: {}, hidden: true };
  const 区 = {
    scrollTop: 0, clientHeight: 410, scrollHeight: 1025,
    querySelectorAll: () => [{ offsetTop: 5, offsetHeight: 85 }, { offsetTop: 900, offsetHeight: 85 }],
    addEventListener(名, fn) { assert.equal(名, 'scroll'); 滚动 = fn; },
    removeEventListener(名, fn) { assert.equal(名, 'scroll'); assert.equal(fn, 滚动); 滚动 = null; },
  };
  const 断开 = 监听(区, 刻度);
  assert.equal(刻度.hidden, false);
  assert.equal(刻度.style.height, '160px');
  for (const [位置, 偏移] of [[-5, 0], [0, 0], [307.5, 120], [615, 240], [640, 240]]) {
    区.scrollTop = 位置; 滚动();
    assert.equal(刻度.style.transform, 'translateY(' + 偏移 + 'px)');
  }
  区.clientHeight = 510; 重量();
  assert.equal(刻度.style.height, '249px');
  assert.equal(刻度.style.transform, 'translateY(251px)');
  区.querySelectorAll = () => [{ offsetTop: 5 }, { offsetTop: 400, offsetHeight: 105 }];
  区.scrollHeight = 550; 重量();
  assert.equal(刻度.hidden, true, '只剩底部项目库入口在屏外');
  区.querySelectorAll = () => []; 重量();
  assert.equal(刻度.hidden, true);
  断开();
  assert.equal(重量, null);
  assert.equal(滚动, null);
});
