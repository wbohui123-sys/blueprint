import { 译 } from '../../../viewer/界面语言.js';
import { use市场评价 } from '../../../viewer/商店评价.js';
import { 灰树取景, 图纸缩略图, 图纸缩略规格, 节点小字, 首页线稿排, 首页图纸结构 } from './首页.js';
import { 商店作者, 商店搜索栏, 商店筛选控件, 排序商店结果, 用商店收藏, 市场作品卡, 市场作品详情, 画廊关系, 画廊网格 } from '../../../viewer/商店浏览.js';
import { 推荐作品 } from '../../../viewer/作品推荐.js';

const 商店请求 = async (要, signal, 画廊 = false) => {
  const response = await fetch('/studio/api/store', { credentials: 'same-origin', cache: 'no-store', signal,
    ...(画廊 ? { headers: { 'X-Blueprint-Gallery': '1' } } : {}),
    ...(要 ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(要) } : {}) });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.ok) throw new Error(data?.message || 译('Printhub 请求失败（HTTP {status}）', { status: response.status }));
  return data.value;
};

const 商店图纸规格 = Object.freeze({ 灰宽: 108, 灰高: 42, 灰行: 54, 灰列: 150, 离卡: 0, 拐: 18, 边距: 18 });
const 商店分类名 = 名 => {
  const 表 = { 游戏: 译('游戏'), 开发: 译('开发'), 研究: 译('研究'), 视频: 译('视频'), 设计: 译('设计'), 写作: 译('写作'), 办公: 译('办公'), 小说: 译('小说'), 文档: 译('文档') };
  return Object.hasOwn(表, 名) ? 表[名] : 名;
};
const 商店节点类别名 = (节, 公开) => {
  if (!公开 && 节.原.type === '专家' && 节.原.master) return 节.原.master;
  const 小字 = 公开 ? 节点小字({ 类型: 节.原.type }) : 节.小字;
  return 小字 === '常规' ? 译('常规') : 小字 === '自定义节点' ? 译('自定义节点') : 小字;
};

// 详情和封面共用同一份公开结构。显式空连线表表示已断开，不能退回父子关系。
function 商店排版参数(节点们, links, direction) {
  return [
    节点们.map(节 => ({ 键: 节.key, 名字: 节.name, 类型: 节.type, 大师: 节.master, 接在: 节.after, 并行母组: 节.parallelGroup })),
    links?.map(({ from, to }) => ({ 从: from, 到: to })),
    direction === 'vertical' ? '竖' : '横',
  ];
}

const 画廊线稿缓存 = new WeakMap();
const 单节点结构 = [{ key: 'root' }];
function 商店封面线稿(卡) {
  const 节点们 = 卡.kind === 'node' ? 单节点结构 : 卡.nodes;
  if (!节点们?.length) return null;
  const 旧 = 画廊线稿缓存.get(节点们);
  if (旧 && 旧.links === 卡.links && 旧.direction === 卡.direction) return 旧.图;
  const 图 = 首页图纸结构(首页线稿排(...商店排版参数(节点们, 卡.links, 卡.direction)), true);
  画廊线稿缓存.set(节点们, { links:卡.links, direction:卡.direction, 图 });
  return 图;
}

export function 商店图纸排(节点们, 规格 = 商店图纸规格, links, direction) {
  if (!节点们?.length) return null;
  const [原们, 连线们, 方向] = 商店排版参数(节点们, links, direction);
  const 排 = 灰树取景(原们, 规格, 连线们, 方向);
  if (!排) return null;
  const 原Of = new Map(节点们.map(x => [x.key, x]));
  return { ...排, 节点们: 排.节点们.map(节 => ({ ...节, 原: 原Of.get(节.键) })) };
}

export function 筛商店图纸(图纸们, 情境, 搜索, 标签 = '') {
  const 词 = 搜索.trim().toLocaleLowerCase();
  return 图纸们.filter(模 => {
    if ((情境 && !模.categories?.includes(情境)) || (标签 && !模.tags?.includes(标签))) return false;
    return !词 || [模.id, 模.name, 模.summary, 商店作者(模), 模.scenario, 模.preview, ...(模.tags || []),
      ...(模.kind==='node' && 模.access!=='restricted' ? [模.role,模.deliverable,模.agent,...(模.software || []),...(模.skills || [])] : []),
      ...(模.categories || []).flatMap(x => [x, 商店分类名(x)]),
      ...(模.nodes || []).flatMap(节 => 模.access === 'restricted' ? [节.name] : [节.name, 节.description, 节.master])]
      .some(x => String(x || '').toLocaleLowerCase().includes(词));
  });
}

// 首页、个人主页和 Myhub 共用类型、领域、标签及关键字筛选；排序由各自页面决定。
function use画廊筛选(作品, 初始类型='') {
  const [类型,设类型]=React.useState(初始类型), [领域,设领域]=React.useState('');
  const [标签,设标签]=React.useState(''), [搜索,设搜索]=React.useState('');
  const [首页次数,设首页次数]=React.useState(0);
  const 回首页=()=>{
    设类型(''); 设领域(''); 设标签(''); 设搜索('');
    // 即使筛选值没有变化，也要等隐藏的列表重新显示后再置顶。
    设首页次数(n=>n+1);
  };
  const 分类=类型 ? 作品.filter(x=>x.kind===类型) : 作品;
  const 结果=筛商店图纸(分类,领域,搜索,标签);
  const 领域们=[...new Set(作品.flatMap(x=>x.categories || []))];
  const 筛标签=名=>设标签(标签===名?'':名);
  const 栏=操作=>h('div',{className:'bp-market-tools'},
    h('nav',{className:'bp-market-tabs','aria-label':译('作品类型')},
      [['',译('全部')],['blueprint',译('图纸')],['node',译('节点')]].map(([值,名])=>
        h('button',{key:值,type:'button','aria-pressed':类型===值,onClick:()=>设类型(值)},名)),
      领域们.length>0 && h('select',{className:'bp-library-filter',value:领域,'aria-label':译('全部领域'),onChange:e=>设领域(e.target.value)},
        h('option',{value:''},译('全部领域')),领域们.map(x=>h('option',{key:x,value:x},商店分类名(x)))),
      h('span',{className:'bp-market-count','aria-live':'polite'},译('{n} 件作品',{n:结果.length}))),
    h('div',{className:'bp-market-bar'},
      商店搜索栏(h,{value:搜索,onChange:e=>设搜索(e.target.value),'aria-label':译('搜索作品'),placeholder:译('搜索图纸、标签或节点')}),
      标签 && h('button',{type:'button',className:'bpc-store-active-tag','aria-label':译('清除标签「{name}」',{name:标签}),
        onClick:()=>设标签('')},标签,h('span',{'aria-hidden':true},'×')),操作));
  return {结果,类型,领域,标签,搜索,筛标签,栏,回首页,首页次数};
}

// 三个画廊共用同一个滚动边界。返回详情前的位置时，先恢复已展开的作品数量。
function use画廊作品区({筛选,详情,排序,只看收藏,夹}) {
  const 列表=React.useRef(null), 原位=React.useRef(null);
  const 回到顶部=()=>{
    原位.current=null;
    if (列表.current) 列表.current.scrollTop=0;
  };
  const 记位置=卡=>{
    const 区=列表.current;
    if (区) 原位.current={键:卡.kind+'/'+卡.id,顶:区.scrollTop,数量:区.querySelectorAll('[data-store-id]').length};
  };
  React.useLayoutEffect(回到顶部,[筛选.类型,筛选.领域,筛选.标签,筛选.搜索,筛选.首页次数,排序,只看收藏,夹]);
  React.useLayoutEffect(()=>{
    const 区=列表.current, 位置=原位.current;
    if (详情 || !区 || !位置) return;
    区.scrollTop=位置.顶;
    区.querySelectorAll('[data-store-id]').forEach(el=>{
      if (el.dataset.storeKind+'/'+el.dataset.storeId===位置.键) el.focus({preventScroll:true});
    });
    原位.current=null;
  },[详情]);
  const 作品区=(标题,作品,画卡,空态)=>h('div',{ref:列表,className:'bpc-gallery-results',tabIndex:0,role:'region','aria-label':标题},
    作品.length ? h(画廊网格,{React,h,作品,画卡,首屏:Math.max(48,原位.current?.数量 || 0)}) : 空态);
  return {记位置,作品区};
}

function 商店详情树({ 排, 选中, 选, 公开 }) {
  if (!排) return h('div', { className: 'bpc-store-no-tree' }, 译('暂无图纸预览'));
  const { 灰宽, 灰高 } = 商店图纸规格;
  return h('div', { className: 'bpc-store-diagram-scroll', tabIndex: 0, 'aria-label': 译('图纸预览') },
    h('div', { className: 'bpc-store-diagram-stage', style: { width: 排.宽 + 'px', height: 排.高 + 'px', minWidth: 排.宽 + 'px', minHeight: 排.高 + 'px' } },
      h('svg', { viewBox: `${排.左} ${排.顶} ${排.宽} ${排.高}`, 'aria-hidden': true },
        排.线们.map((线, i) => h('path', { d: 线.d, key: i }))),
      排.节点们.map(节 => h('button', { key: 节.键, type: 'button', className: 'bpc-store-tree-node', 'data-root': !节.原.after ? '' : undefined,
        'data-custom': 节.原.type === '专家' ? '' : undefined, 'aria-pressed': 选中 === 节.键, title: 节.名字, onClick: () => 选(节.键),
        style: { left: 节.x - 排.左, top: 节.y - 排.顶, width: 灰宽, height: 灰高 } },
        h('b', null, 节.名字), h('small', null, 商店节点类别名(节, 公开))))));
}

function 商店节点职责({ 节, 模, 公开 }) {
  if (!节) return null;
  const 母 = 模.nodes.find(x => x.key === 节.原.after);
  return h('div', { className: 'bpc-store-node-info', 'aria-live':'polite' },
    h('div', { className:'bpc-sheet-role' }, h('strong', null, 节.名字),
      !公开 && h('span', null, 商店节点类别名(节)),
      母 && h('span', { title:译('协作关系') }, 译('接在「{name}」之后', { name:母.name }))),
    !公开 && h('p', { className:'bpc-store-node-description', 'aria-label':译('岗位职责') }, 节.原.description || 译('暂无职责说明')));
}

function 同步画廊收藏(目录, { kind, id, favorite, viewerId }) {
  if (!目录 || (目录.viewerId ?? '') !== (viewerId ?? '')) return 目录;
  const 分类 = kind === 'node' ? 'nodes' : 'blueprints';
  const 列表 = 目录[分类] || [], 位置 = 列表.findIndex(x => x.id === id);
  if (位置 < 0 || 列表[位置].favorite === favorite) return 目录;
  const 新列表 = 列表.slice();
  新列表[位置] = { ...列表[位置], favorite };
  return { ...目录, [分类]: 新列表 };
}

/** 只管浏览和获取；下载之后由画布自己的模板入口接续可编辑预览。 */
export function 图纸商店({ 可见 = true, 关, 开管理, 编模板, 刷新模板, 使用模板, 打开设置, 模板们 = [], 内嵌 = false, 初始图纸 = null, 初始类型='', 渲染节点详情, 互动, 返回个人页, 返回标题='Printhub' }) {
  const [目录, set目录] = React.useState(null), [目录错, set目录错] = React.useState('');
  const [读取次, set读取次] = React.useState(0);
  const [排序, set排序] = React.useState('recommended'), [只看收藏, set只看收藏] = React.useState(false);
  const [详情, set详情] = React.useState(初始类型==='node' ? null : 初始图纸), [节点, set节点] = React.useState('');
  const [节点详情,选节点详情] = React.useState(初始类型==='node' ? 初始图纸 : null);
  const 入口互动 = React.useRef(互动);
  const [忙, set忙] = React.useState(''), [话, set话] = React.useState(''), [错, set错] = React.useState('');
  const [授权动作, set授权动作] = React.useState(''), [授权码, set授权码] = React.useState('');
  const 获取中 = React.useRef(false), 本页 = React.useRef(false), 返回 = React.useRef(null);
  // 画廊会常驻。下载期间离开详情，完成后不再自动创建项目。
  const 当前详情 = React.useRef(null);
  当前详情.current = 可见 && !节点详情 ? 详情 : null;
  const 保存钮 = React.useRef(null), 使用钮 = React.useRef(null), 授权输入 = React.useRef(null);
  const 写回收藏 = kind => (id, favorite) => {
    if (本页.current) set目录(原 => 同步画廊收藏(原, { kind, id, favorite, viewerId:目录?.viewerId }));
  };
  const 收藏 = 用商店收藏(React, 'blueprint', 商店请求, 写回收藏('blueprint'), 目录?.source === 'remote', 目录?.viewerId);
  const 节点收藏 = 用商店收藏(React, 'node', 商店请求, 写回收藏('node'), 目录?.source === 'remote', 目录?.viewerId);
  React.useEffect(() => { 本页.current = true; return () => { 本页.current = false; }; }, []);
  React.useEffect(() => {
    const controller = new AbortController();
    // 保留的画廊也接收其他页面的写入。仅重放这次目录读取期间确认的变化。
    let 读取中 = [];
    const 同步 = ({ detail }) => {
      if (!['blueprint','node'].includes(detail?.kind) || !detail.id || typeof detail.favorite !== 'boolean') return;
      if (读取中) 读取中.push(detail);
      else set目录(原 => 同步画廊收藏(原, detail));
    };
    window.addEventListener('blueprint-favorites-changed', 同步);
    set目录错(''); set目录(null);
    商店请求(null, controller.signal, !初始图纸 && 读取次 === 0).then(果 => {
      if (!controller.signal.aborted) set目录(读取中.reduce(同步画廊收藏, 果));
      读取中 = null;
    }).catch(error => {
      读取中 = null;
      if (!controller.signal.aborted) set目录错(error?.message || String(error));
    });
    return () => {
      window.removeEventListener('blueprint-favorites-changed', 同步);
      controller.abort();
    };
  }, [读取次]);
  // 新的一天只在画廊可见时更新，切到工作区或查看详情时不轮询。
  React.useEffect(()=>{
    if (!可见 || 详情 || 节点详情 || typeof document==='undefined') return;
    const 明天=new Date().setHours(24,0,0,0);
    const 换日=()=>{if (!document.hidden && Date.now()>=明天) set读取次(n=>n+1);};
    const 定时=setTimeout(换日,明天-Date.now()+100);
    document.addEventListener('visibilitychange',换日);
    return ()=>{clearTimeout(定时);document.removeEventListener('visibilitychange',换日);};
  },[可见,详情,节点详情,读取次]);
  const 图纸们 = React.useMemo(()=>(目录?.blueprints || []).map(x=>({...x,kind:'blueprint'})),[目录?.blueprints]);
  const 节点们 = React.useMemo(()=>(目录?.nodes || []).map(x=>({...x,kind:'node'})),[目录?.nodes]);
  const 封面们 = use市场封面(React, 'blueprint', 图纸们);
  const 节点封面 = use市场封面(React,'node',节点们);
  // 保留已关闭个性化的用户原先的选择。
  const [个性化]=React.useState(()=>{try{return localStorage.getItem('printhub-personalize')!=='off';}catch{return true;}});
  const 作品=React.useMemo(()=>{
    const 列表=[...图纸们,...节点们].map(x=>({...x,...(x.kind==='node'?节点收藏:收藏).作品?.get(x.id)}));
    return 排序==='recommended' ? 推荐作品(列表,{个性化}) : 排序商店结果(列表,排序,false);
  },[图纸们,节点们,个性化,排序,节点收藏.作品,收藏.作品]);
  const 筛选=use画廊筛选(作品,初始类型);
  const 模 = 图纸们.find(x => x.id === 详情);
  const 图库 = use详情图库(React, 'blueprint', 模, 封面们);
  const 评价 = use市场评价(React, h, 'blueprint', 模, 目录?.source, 模?.store ? 使用钮 : 保存钮, undefined, 入口互动.current);
  const 排 = React.useMemo(() => 模 ? 商店图纸排(模.nodes, 商店图纸规格, 模.links, 模.direction) : null, [模]);
  const 当前节点 = 排?.节点们.find(节 => 节.键 === 节点) ?? 排?.节点们[0];
  const 本地模板Of = 卡 => 卡?.installedName ? 模板们.find(模板 => 模板.名 === 卡.installedName) : null;
  const 已存 = 卡 => !!卡?.installedName && (!卡.store || 卡.ready);
  const 已存本版 = 卡 => 已存(卡) && (卡.installedVersion ?? 卡.version) === 卡.version;
  const 版本操作 = 卡 => 已存本版(卡) ? 译('已安装') : 已存(卡) ? 译('获取新版') : 译('安装');
  const 受限 = 模?.access === 'restricted';
  const 关授权 = () => { set授权动作(''); set授权码(''); };
  const 取消授权 = () => {
    (授权动作 === 'use' ? 使用钮.current : 保存钮.current ?? 使用钮.current)?.focus();
    关授权(); set错('');
  };
  const {作品区,记位置}=use画廊作品区({筛选,详情:详情 || 节点详情,排序,只看收藏});
  const 开 = 卡 => {
    记位置(卡);
    set详情(卡.id); set节点(卡.nodes?.[0]?.key || ''); set话(''); set错(''); 关授权();
  };
  const 回列表 = 标签 => {
    if (返回个人页) return 返回个人页(标签);
    if (标签) 筛选.筛标签(标签);
    入口互动.current = null; set详情(null); 选节点详情(null); set话(''); set错(''); 关授权();
  };
  React.useEffect(() => {
    if (返回个人页) return;
    const 回首页 = ({ detail }) => {
      if (detail?.tab !== '商店' || !detail.画廊首页 || detail.作品) return;
      当前详情.current = null;
      回列表();
      筛选.回首页();
      set排序('recommended'); set只看收藏(false);
    };
    window.addEventListener('blueprint-open-left-tab', 回首页);
    return () => window.removeEventListener('blueprint-open-left-tab', 回首页);
  }, []);
  React.useLayoutEffect(() => {
    if (!节点详情 && 返回.current && (详情 || !document.activeElement?.hasAttribute('data-store-id'))) 返回.current.focus();
  }, [模?.id, 节点详情, !!目录]);
  const 获取 = async (卡, 动作, accessCode) => {
    if (!卡 || 获取中.current) return;
    获取中.current = true; set忙(动作); set错(''); set话('');
    try {
      if (动作 === 'old' || 动作 === 'use' && (卡.store ? 已存本版(卡) : 已存(卡))) {
        const 本地模板 = 本地模板Of(卡) || await 刷新模板(卡.installedName);
        if (本页.current && 当前详情.current === 卡.id) await 使用模板(本地模板);
        return;
      }
      const 值 = await 商店请求({ ...(卡.store ? {action:'prepare'} : {}),kind: 'blueprint', id: 卡.id, version: 卡.version, ...(accessCode ? { accessCode } : {}) });
      if (!值?.name) throw new Error(译('Printhub 未返回模板名'));
      await 关联安装封面('blueprint', 卡, 值.name);
      const 次数 = Number.isSafeInteger(值.acquisitions) && 值.acquisitions >= 0 ? { acquisitions: 值.acquisitions } : {};
      if (本页.current) {
        set目录(原 => 原 && ({
          ...原, blueprints: 原.blueprints.map(项 => 项.id === 卡.id && 项.version === 卡.version
            ? { ...项, ready:true, installedName: 值.name, installedVersion: 卡.version, ...次数 } : 项)
        }));
        关授权();
      }
      window.dispatchEvent(new Event('blueprint-masters-changed'));
      const 模板 = await 刷新模板(值.name);
      if (!本页.current) return;
      if (动作 === 'edit') await 编模板(值.name);
      else if (动作 === 'use') {
        if (当前详情.current === 卡.id) await 使用模板(模板);
      }
      else set话(译('已将「{name}」保存为模板', { name: 值.name }));
    } catch (error) {
      if (本页.current) {
        set错({ 消息: error?.message || String(error), 设置: error?.settingsTab });
        if (accessCode) 授权输入.current?.focus();
      }
    } finally {
      获取中.current = false;
      if (本页.current) set忙('');
    }
  };
  const 请求动作 = 动作 => {
    if (获取中.current || 授权动作) return;
    if (受限 && 动作 !== 'old' && !(!模.store && 动作 === 'use' && 已存(模)) && !已存本版(模)) { set授权动作(动作); set授权码(''); set错(''); set话(''); return; }
    void 获取(模, 动作);
  };
  const 提交授权 = event => {
    event.preventDefault();
    const code = 授权码.trim();
    if (!授权动作 || !code || 获取中.current) return;
    set授权码('');
    void 获取(模, 授权动作, code);
  };
  const 标题 = 模 ? 模.name : 'Printhub';
  const 结果 = 只看收藏 ? 筛选.结果.filter(x=>x.favorite) : 筛选.结果;
  const 节点数字 = 卡 => 卡.access !== 'restricted' || Number.isInteger(卡.nodeCount)
    ? 译('{n} 个节点', { n: 卡.nodeCount ?? 卡.nodes?.length ?? 0 })
    : 卡.nodes?.length ? 译('预览 {n} 个节点', { n: 卡.nodes.length }) : '';
  const 收藏反馈 = 库 => 库.面板(h) || (库.失败 ? h('div', { className: 'bpc-store-feedback bpc-store-favorite-error is-error', role: 'alert' },
    h('p', null, 库.失败.text), h('button', { type: 'button', className: 'bpc-store-control', onClick: 库.重试 }, 译('重试'))) : null);
  const 返回主页 = 译('返回主页');
  const 返回按钮 = h('button', { ref: 返回, type: 'button', className: 'bpc-store-back', onClick: 模 || 返回个人页 ? ()=>回列表() : 关, disabled: !!忙,
    ...(!模 && !返回个人页 ? { 'aria-label': 返回主页, title: 返回主页 } : {}) }, 模 || 返回个人页 ? '← '+返回标题 : '←');
  const 公开 = 受限 || 模?.packaged;
  const 模型们 = 公开 ? [] : [...new Set((模?.nodes || []).map(节 => {
    const 值 = 节.externalModel || 节.model;
    return typeof 值 === 'string' ? 值 : 值?.model;
  }).filter(Boolean))];
  const 图名 = 受限 ? 译('公开预览') : 译('图纸结构');
  const 提示 = 公开 ? 译('选择节点查看连接关系') : 译('选择节点查看岗位职责');
  const 缩略 = 卡=>h(图纸缩略图,{排:商店图纸排(卡.nodes,图纸缩略规格,卡.links,卡.direction)});
  const 图纸卡 = 卡 => 市场作品卡(h, {
    条目:卡, 封面:封面们.get(卡.id), 结构:封面们.has(卡.id) ? 商店封面线稿(卡) : 缩略(卡),
    节点数:译('图纸')+' · '+节点数字(卡), 收藏, 禁用:!!忙, 打开:() => 开(卡), 筛标签:!模 && 筛选.筛标签,
  });
  const 节点卡 = 卡=>市场作品卡(h,{
    条目:卡,封面:节点封面.get(卡.id),节点数:译('节点'),收藏:节点收藏,筛标签:筛选.筛标签,
    结构:节点封面.has(卡.id) ? 商店封面线稿(卡) : h('span',{className:'bp-market-node'},h('b',null,卡.name)),
    打开:()=>{记位置(卡);选节点详情(卡.id);},
  });
  if (节点详情 && 渲染节点详情 && 节点们.some(x=>x.id===节点详情)) return 渲染节点详情({
    key:节点详情,初始节点:节点详情,互动:入口互动.current,公共目录:节点们,公共来源:目录.source,公共收藏:节点收藏,
    返回画廊:回列表,返回标题,
    获取完成:安装=>set目录(旧=>旧 && {...旧,nodes:旧.nodes.map(安装)}),
  });
  return h('section', { className: 内嵌 ? 'bpc-resource-view' : 模 ? 'bpc-store-page' : 'bpc-store-page bpc-store-list-page',
    'data-resource-detail': 内嵌 && 模 ? '' : undefined, 'aria-label': 标题 },
    模 ? 市场作品详情(h, {
      条目:模, 类型:'blueprint', 返回:返回按钮, 作者补充:节点数字(模), 收藏, 图库, 图名, 评价,
      成果:!受限 && 模.output,
      结构:排 ? h(商店详情树, { 排, 选中:当前节点?.键, 选:set节点, 公开 })
        : h('div', { className:'bpc-store-no-tree' }, 译('暂无图纸预览')),
      缩略:排 && 缩略(模),
      职责:排 && h('div', { className:'bpc-sheet-inspector' },
        h('small', { className:'bp-sheet-hint' }, 提示), h(商店节点职责, { 节:当前节点, 模, 公开 })),
      规格:[[译('AI 要求'), 模型们.join(' · ')], [译('软件要求'), 模.dependencies?.join('\n')]],
      摘要要求:模.dependencies?.[0] || 模型们.join(' · '),
      ...画廊关系(React,h,模,图纸们,图纸卡,开),
      标签:模.tags?.length ? h('div', { className: 'bpc-store-detail-tags' }, 模.tags.map(名 =>
        h('button', { type: 'button', key: 名, className: 'bpc-store-tag', disabled: !!忙, 'aria-pressed': 筛选.标签 === 名,
          onClick: () => 回列表(名) }, 名))) : null,
      操作:h(React.Fragment, null,
        模.store ? 市场修改入口(h,模,忙,编模板,()=>请求动作('edit'),()=>请求动作('old'),保存钮) : !已存本版(模) && h('button', { ref:保存钮, type:'button', disabled:!!忙, onClick:() => 请求动作('save') },
          忙 === 'save' ? 译('安装中…') : 版本操作(模)),
        h('button', { ref:使用钮, type:'button', className:'is-primary', disabled:!!忙, onClick:() => 请求动作('use') },
          忙 === 'use' ? 译('正在打开…') : 译('使用图纸'))),
      反馈:h(React.Fragment, null, 收藏反馈(收藏),
        授权动作 ? h('form', { className: 'bpc-store-authorization', method: 'post', autoComplete: 'off', onSubmit: 提交授权 },
          h('label', null, h('span', null, 译('授权码')), h('input', { ref: 授权输入, type: 'password', autoComplete: 'off', autoFocus: true, value: 授权码,
            readOnly: !!忙, onChange: event => set授权码(event.target.value), onKeyDown: event => { if (event.key === 'Escape' && !忙) { event.preventDefault(); 取消授权(); } } })),
          h('div', { className: 'bpc-store-actions' },
            h('button', { type: 'button', className: 'bpc-store-control', disabled: !!忙, onClick: 取消授权 }, 译('取消')),
            h('button', { type: 'submit', className: 'bpc-store-control is-primary', disabled: !!忙 || !授权码.trim() }, 授权动作 === 'use' ? 译('确认并使用') : 模.store ? 译('确认并修改') : 译('确认并保存')))) : null,
        错 ? h('p', { className: 'bpc-store-feedback is-error', role: 'alert' }, 错.消息,
          错.设置 && 打开设置 && h('button', { type: 'button', className: 'bpc-store-control', onClick: () => 打开设置(错.设置) },
            错.设置 === 'agents' ? 译('打开 Agent 选择') : 译('打开 API 设置'))) : 话 ? h('p', { className: 'bpc-store-feedback', role: 'status' }, 话) : null,
        受限 && !已存本版(模) && h('small', null, !模.store && 已存(模) ? 译('完整图纸已保存到本地模板。') : 译('输入授权码即可获取完整图纸。'))),
    })
      : h('div', { className: 'bpc-store-content' },
        返回个人页 && 返回按钮,
        !内嵌 && h('header', { className: 'bpc-store-list-header' }, 返回按钮, h('h1', null, 标题),
          开管理 ? h('button', { type: 'button', className: 'bpc-store-switch', onClick: 开管理 }, 译('我的图纸')) : null),
        目录错 ? h('div', { className: 'bpc-store-feedback is-error', role: 'alert' }, h('p', null, 目录错), h('button', { type: 'button', className: 'bpc-store-control', onClick: () => set读取次(n => n + 1) }, 译('重试')))
          : !目录 ? h('p', { className: 'bpc-store-feedback', role: 'status' }, 译('正在加载 Printhub…'))
          : 返回个人页 ? h('p',{className:'bpc-store-empty',role:'status'},译('暂不可用'))
          : h(React.Fragment, null,
            筛选.栏(商店筛选控件(h, 排序, set排序, 只看收藏, set只看收藏)),
            收藏反馈(收藏), 收藏反馈(节点收藏),
            作品区(标题,结果,x=>x.kind==='node'?节点卡(x):图纸卡(x),
              h('p', { className: 'bpc-store-empty', role: 'status' }, 只看收藏 ? 译('没有符合条件的收藏') : 作品.length ? 译('没有匹配的作品') : 译('暂无作品'))))));
}
