import { 译 } from './界面语言.js';
import { 创作关系, 推荐相关作品, 热门作品 } from './作品推荐.js';

async function 市场账号请求(body) {
  const 回 = await fetch('/studio/api/store/account', {
    method:'POST', credentials:'same-origin', cache:'no-store', signal:AbortSignal.timeout(30000),
    headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
  });
  const 数据 = await 回.json().catch(() => null);
  if (!回.ok || !数据?.ok) throw new Error(数据?.message || 译('操作失败'));
  return 数据.value;
}

export const 商店排序选项 = () => [
  ['recommended', 译('推荐')], ['popular', 译('热门')], ['newest', 译('最新')],
];

export function 商店搜索栏(h, props) {
  return h('label', { className: 'bp-market-search' },
    h('svg', { viewBox: '0 0 20 20', width: 16, height: 16, 'aria-hidden': true },
      h('circle', { cx: 8.5, cy: 8.5, r: 5.5 }), h('path', { d: 'M12.5 12.5l5 5' })),
    h('input', { type: 'search', ...props }));
}

export function 商店收藏筛选(h, 选中, 切换) {
  return h('button', { type: 'button', className: 'bp-market-favorites', 'aria-pressed': 选中, onClick: () => 切换(!选中) },
    h('svg', { viewBox: '0 0 20 20', width: 15, height: 15, 'aria-hidden': true },
      h('path', { d: 'M10 1.8l2.5 5.3 5.8.8-4.2 4.1 1 5.8-5.1-2.7-5.1 2.7 1-5.8-4.2-4.1 5.8-.8Z' })),
    译('只看收藏'));
}

export function 商店筛选控件(h, 排序, set排序, 只看收藏, set只看收藏) {
  return h('div', { className: 'bp-market-actions' },
    h('div', { className: 'bp-market-sort', role: 'group', 'aria-label': 译('排序方式') },
      商店排序选项().map(([id, name]) => h('button', { type: 'button', key: id, 'aria-pressed': 排序 === id,
        onClick: () => set排序(id) }, name))),
    商店收藏筛选(h, 只看收藏, set只看收藏));
}

const 有效获取数 = 条目 => Number.isSafeInteger(条目.acquisitions) && 条目.acquisitions > 0 ? 条目.acquisitions : 0;
const 上架日期 = 条目 => typeof 条目.publishedAt === 'string' ? 条目.publishedAt : '';

export function 排序商店结果(条目们, 排序, 只看收藏) {
  const 可见 = 只看收藏 ? 条目们.filter(条目 => 条目.favorite === true) : 条目们;
  if (排序 === 'popular') return 热门作品(可见);
  if (排序 === 'newest') return [...可见].sort((a, b) => 上架日期(b).localeCompare(上架日期(a)));
  return 可见;
}

export function 商店作者(条目, 详情 = false) {
  const 名 = 条目.author?.trim();
  if (!名) return '';
  return 详情 ? 译('作者') + ' ' + 名 : (名.startsWith('@') ? 名 : '@' + 名);
}

export function 商店获取次数(条目) {
  const n = 有效获取数(条目);
  return n ? 译('{n} 次获取', { n }) : '';
}

// 即便切页后原卡片已卸载，仍通知当前显示的画廊、Myhub 和工作区。
export function 通知收藏变化(detail) {
  globalThis.window?.dispatchEvent?.(new CustomEvent('blueprint-favorites-changed',{detail}));
}

// 个人库把本机作品和收藏引用合并。仅按商店标识匹配，绝不按标题借用内容。
export function use作品书架(React,h,kind,列表,筛选,互动Of,{仅收藏=false}={}) {
  const [库,设置] = React.useState(null), [目录,设目录] = React.useState(null);
  const [夹,选夹] = React.useState(''), [管理,设管理] = React.useState(null), [错误,报错] = React.useState('');
  const 请求 = async body=>{
    const 回 = await fetch('/studio/api/store',{credentials:'same-origin',cache:'no-store',...(body ? {
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,...body})
    } : {})});
    const data = await 回.json();
    if (!data.ok) throw new Error(data.message || 译('操作失败'));
    return data.value;
  };
  React.useEffect(()=>{
    if (!列表) {
      设置(null);
      设目录(null);
      return;
    }
    let 读次=0, 目录请求;
    const 读取=async e=>{
      const 变化=e?.detail;
      if (typeof 变化?.favorite==='boolean' && 变化.kind!==kind) return;
      const 次=++读次;
      try {
        const x=await 请求({action:'library',...(变化 ? {localOnly:true,expectedId:变化.viewerId} : {})});
        if (次!==读次 || !Array.isArray(x?.favorites)) return;
        设置(x);
        if (!x.favorites.length && (仅收藏 || !列表.some(x=>x.原作))) return;
        目录请求 ??= 请求().catch(e=>{目录请求=null;throw e;});
        const v=await 目录请求;
        if (次===读次) 设目录(new Map(v[kind==='node'?'nodes':'blueprints'].map(项=>[项.id,项])));
      } catch { /* 离线时保留本机书架。 */ }
    };
    globalThis.window?.addEventListener?.('blueprint-favorites-changed',读取);
    void 读取();
    return ()=>{
      读次++;
      globalThis.window?.removeEventListener?.('blueprint-favorites-changed',读取);
    };
  },[kind,!!列表,仅收藏]);
  const 全部 = 列表 || [], 收藏夹 = 筛选==='favorites', 最近 = 筛选==='recent';
  const 收藏 = new Map(库?.favorites.map(x=>[x.id,x]));
  const 本地 = new Map(), 自有=new Map(), 引用 = [];
  const 作品 = 全部.filter(x=>{
    if (x.发布编号) 自有.set(x.发布编号,x);
    if (!x.原作 || !库 || x.原作.store!==库.store) return !x.按需准备;
    const {id,version}=x.原作;
    const 旧 = 本地.get(id);
    if (!旧 || version.localeCompare(旧.原作.version,undefined,{numeric:true})>0) 本地.set(id,x);
    return false;
  });
  for (const id of new Set([...收藏.keys(),...本地.keys()])) {
    const 项 = 目录?.get(id), 记=收藏.get(id), 本=本地.get(id);
    if (自有.has(id) || !记 && 本?.按需准备) continue;
    if (收藏夹 && (!记 || 夹 && !记.folders.includes(夹))) continue;
    if (最近 || !['全部','all','favorites','store','商店','更新','updates','星标'].includes(筛选)) continue;
    if (!记 && 筛选==='星标') {作品.push(本);continue;}
    const 新版 = !!(本 && 项 && 本.原作.version!==项.version);
    if (['更新','updates'].includes(筛选) && !新版) continue;
    const 原 = 项 || 本?.原作 || {name:记.title || id,author:记.author,version:记.version};
    引用.push({...(本 || {}),名:本?.名 || 'store/'+id,显示名:原.name,一句:项?.summary || 本?.一句,
      原作:原,引用:id,已收藏:!!记,本地:本,市场:项,有更新:新版,商店编号:id,商店分类:项?.categories || 本?.商店分类,
      节点们:本?.节点们 || [],技能们:本?.技能们 || [],作品封面:项?.showcase?.cover ? {id,key:项.showcase.key} : 本?.作品封面});
  }
  let rows = [...作品,...引用];
  if (收藏夹) rows=rows.filter(x=>x.引用 || 收藏.get(x.发布编号)?.folders.some(key=>!夹 || key===夹));
  if (最近) rows=(库?.recent || []).flatMap(({id,version})=>{
    const x=全部.find(x=>x.作品标识===id || x.原作?.store===库.store && x.原作.id===id && x.原作.version===version);
    return x?.原作 ? [{...x,引用:id,本地:x,市场:目录?.get(id),已收藏:收藏.has(id)}] : x ? [x] : [];
  });
  const 执行中 = React.useRef(new Set());
  const 变更 = async 动作=>{
    try {
      报错('');
      const 身份 = typeof 库?.viewerId==='string' ? {expectedId:库.viewerId} : {};
      await 请求({action:'folder',...动作,...身份});
      if (动作.action==='favorite') {
        通知收藏变化({kind,id:动作.id,favorite:动作.favorite,viewerId:库.viewerId});
        设管理(null);
      } else 通知收藏变化({kind,viewerId:库.viewerId});
      if (动作.op==='delete' && 动作.key===夹) 选夹('');
    } catch(e){报错(e.message);}
  };
  const 星 = x=>{
    const id = x.引用 || x.发布编号;
    if (!收藏.has(id)) return null;
    return {'aria-pressed':true,'aria-label':译('更换收藏夹'),title:译('更换收藏夹'),onClick:()=>设管理(id)};
  };
  const 夹栏 = 库 && h(React.Fragment,null,收藏夹 && h('nav',{className:'bp-market-tabs bp-shelves'},
    [{key:'',name:译('全部')},...收藏夹列表(库)].map(x=>h('button',{type:'button',key:x.key,'aria-pressed':夹===x.key,onClick:()=>选夹(x.key)},x.name)),
    h('button',{type:'button',onClick:()=>设管理('')},译('管理收藏夹'))),
    管理!==null && 收藏管理(h,库,管理,变更,()=>{设管理(null);报错('');},管理 && (()=>变更({action:'favorite',favorite:false,id:管理})),错误));
  const 卡 = (x,结构,封面,用,改)=>{
    const 本=x.本地, 项=x.市场;
    const 打开 = ()=>window.dispatchEvent(new CustomEvent('blueprint-open-left-tab',{detail:{tab:kind==='node'?'node-store':'商店',作品:x.引用,浏览:true}}));
    const 执行 = async 编辑=>{
      if (执行中.current.has(x.引用)) return;
      执行中.current.add(x.引用);
      try {
        const 草 = 项?.ownName || 项?.drafts?.[0]?.name;
        if (编辑 && 草) return await 改(草);
        if (本 && 编辑 && !项) {
          const 私人 = 全部.find(y=>y.改编自?.id===本.原作.id && y.改编自.store===本.原作.store);
          if (私人) return await 改(私人.名);
        }
        if (本 && !x.有更新) return await (编辑 ? 改 : 用)(本.名);
        if (!项 || 项.access==='restricted') return 打开();
        const {name}=await 请求({action:'prepare',id:项.id,version:项.version});
        window.dispatchEvent(new Event('blueprint-masters-changed'));
        await (编辑 ? 改 : 用)(name);
      } catch(e){报错(e.message);} finally {执行中.current.delete(x.引用);}
    };
    return 个人作品卡(h,{键:'store/'+x.引用,资源:x,名:x.显示名,类型:kind,结构,封面,简介:x.一句,星标:星(x),互动:互动Of?.(x),
      打开:项 ? 打开 : 本 ? ()=>执行(false) : undefined,标签:x.显示名,使用:(项||本) && (()=>执行(false)),
      修改:(项||本) && (()=>执行(true)),来源:商店作者(x.原作),配置:!项 ? 本 ? 译('本机版本')+' v'+本.原作.version : (目录 ? 译('暂不可用') : 译('需要联网')) : ''});
  };
  return {rows,卡,星,夹栏:h(React.Fragment,null,夹栏,错误 && 管理===null && h('small',{role:'alert'},错误))};
}

function 市场修改入口(h,条目,忙,编辑,另建,用旧版,ref) {
  const [最近,...其他] = 条目.drafts || [];
  const 名 = 条目.ownName || 最近?.name;
  const 旧版 = 条目.ready && 条目.installedVersion !== 条目.version;
  return h('div',{className:'bp-fork'},
    h('button',{type:'button',ref,disabled:!!忙,onClick:名 ? ()=>编辑(名) : 另建},
      条目.ownName ? 译('编辑我的作品') : 名 ? 译('继续我的版本') : 译('修改')),
    (!!最近 || 旧版) && h('select',{'aria-label':译('选择版本'),disabled:!!忙,value:'',onChange:e=>{
      const v=e.target.value;
      if (v==='new') 另建();
      else if (v==='old') 用旧版();
      else if (v) 编辑(其他[Number(v)].name);
    }},h('option',{disabled:true,value:''},'⋯'),
      旧版 && h('option',{value:'old'},译('使用本机版本')+' v'+条目.installedVersion),
      !!最近 && h('option',{value:'new'},译('基于当前版另建')+' v'+条目.version),
      其他.map((x,i)=>h('option',{key:x.name,value:String(i)},x.title+' · v'+x.version+' · '+new Date(x.at).toLocaleString()))));
}

const 收藏夹列表 = 库 => [{key:'default',name:译('默认收藏夹')}, ...库.folders];
function 收藏管理(h,库,id,修改,关闭,取消,错误,忙=false) {
  const 当前 = 库.favorites.find(x=>x.id===id);
  return h('dialog',{className:'bp-folders',ref:el=>{if(el && !el.open)el.showModal();},onCancel:关闭,'aria-label':译('收藏夹')},
    h('header',null,译('收藏夹'),h('button',{type:'button',onClick:关闭,'aria-label':译('关闭')},'×')),
    收藏夹列表(库).map(({key,name})=>h('div',{key},
      h('label',null,当前 && h('input',{type:'checkbox',disabled:忙,checked:当前.folders.includes(key),
        onChange:e=>修改({op:'toggle',key,id,selected:e.target.checked})}),name),
      !当前 && key!=='default' && h('span',null,
        h('button',{type:'button',disabled:忙,onClick:()=>{const 文=window.prompt(译('重命名收藏夹'),name);if(文)修改({op:'rename',key,name:文});}},译('重命名')),
        h('button',{type:'button',disabled:忙,onClick:()=>{if(window.confirm(译('删除此收藏夹？作品仍会保留在收藏中。')))修改({op:'delete',key});}},译('删除'))))),
    h('form',{onSubmit:e=>{e.preventDefault();const 表=e.currentTarget;const name=表.elements.folder.value.trim();if(name){修改({op:'create',name,id});表.reset();}}},
      h('input',{name:'folder',disabled:忙,maxLength:40,placeholder:译('新建收藏夹'),'aria-label':译('新建收藏夹')}),h('button',{type:'submit',disabled:忙},译('创建'))),
    错误 && h('small',{role:'alert'},错误),
    h('footer',null,取消 && h('button',{type:'button',disabled:忙,onClick:取消},译('取消收藏')),h('button',{type:'button',onClick:关闭},译('完成'))));
}

/** 收藏由本机 Studio 保存，只有服务端确认后才更新目录里的状态。 */
// 画廊内的图纸和节点同时读取互动时，共用同一个请求。
let 互动读取;
function 用作品互动信息(React, kind, 联机) {
  const [作品,设作品] = React.useState(null), 批次 = React.useRef(null);
  React.useEffect(() => {
    设作品(null);
    if (!联机) return;
    const 批 = 批次.current = {写入中:new Set()};
    互动读取 ??= 市场账号请求({action:'social'}).finally(()=>{互动读取=null;});
    互动读取.then(({items,viewerId}) => {
      if (批次.current !== 批 || !Array.isArray(items)) return;
      批.viewerId = viewerId;
      设作品(new Map(items.filter(项=>项?.kind===kind).map(项=>[项.id,项])));
    }).catch(()=>{});
    return () => { 批次.current = null; };
  }, [kind,联机]);
  const 点赞 = async id => {
    const 批 = 批次.current, 项 = 作品?.get(id);
    if (!批 || 批.写入中.has(id) || 项?.mine !== false) return;
    const 更新 = 值 => {
      if (批次.current === 批) 设作品(旧=>new Map(旧).set(id,值));
    };
    批.写入中.add(id);
    更新({...项,忙:true,错误:''});
    try {
      const {item} = await 市场账号请求({action:'like',kind,id,liked:!项.liked,expectedId:批.viewerId});
      if (item?.kind !== kind || item.id !== id || item.liked !== !项.liked || !Number.isSafeInteger(item.likes))
        throw new Error(译('点赞更新失败'));
      更新(item);
    } catch (e) { 更新({...项,错误:e.message || 译('点赞更新失败')}); }
    finally { 批.写入中.delete(id); }
  };
  return { 作品:联机 ? 作品 : null, 点赞, viewerId:批次.current?.viewerId };
}

export function 用商店收藏(React, kind, 请求, 写回, 联机 = false, 目录账号) {
  const 互动 = 用作品互动信息(React,kind,联机);
  const viewerId = 目录账号 ?? 互动.viewerId;
  const 身份 = viewerId ? {expectedId:viewerId} : {};
  const 未完成 = React.useRef(new Set());
  const [进行中, set进行中] = React.useState(() => new Set()), [失败, set失败] = React.useState(null);
  const [弹层,设弹层] = React.useState(null), [提示,设提示] = React.useState(null);
  const 定时 = React.useRef(null), 分组序号=React.useRef(0);
  const 关闭 = () => { 分组序号.current++; 设弹层(null); };
  const 分组 = async (id,动作) => {
    const 次=++分组序号.current;
    设提示(null); set失败(null);
    if (动作) 设弹层(旧=>旧 && {...旧,忙:true});
    try {
      const 库 = await 请求({action:动作?'folder':'library',kind,...动作,...身份});
      if (动作) 通知收藏变化({kind,viewerId:库.viewerId ?? viewerId});
      if (次===分组序号.current) 设弹层({id,库});
    } catch(e){
      if (次!==分组序号.current) return;
      set失败({id,text:e.message,重试:()=>分组(id,动作)});
      设弹层(null);
    }
  };
  const 面板 = h=>弹层 ? 收藏管理(h,弹层.库,弹层.id,动作=>分组(弹层.id,动作),关闭,()=>{
    关闭(); void 更新(弹层.id,false);
  },'',弹层.忙) : 提示 ? h('div',{className:'bp-filed',role:'status'},译('已收藏'),
    h('button',{type:'button',onClick:()=>window.dispatchEvent(new CustomEvent('blueprint-open-myhub',
      {detail:{viewerId}}))},译('查看 Myhub')),
    h('button',{type:'button',onClick:()=>分组(提示)},译('更换收藏夹'))) : null;
  const 更新 = async (id, favorite,条目) => {
    if (未完成.current.has(id)) return;
    未完成.current.add(id);
    set进行中(new Set(未完成.current));
    set失败(前 => 前?.id === id ? null : 前);
    try {
      const preview = 条目?.store && {name:条目.name,author:条目.author,version:条目.version};
      const 值 = await 请求({ action: 'favorite', kind, id, favorite,...(preview ? {preview} : {}),...身份 });
      if (值?.kind !== kind || 值.id !== id || 值.favorite !== favorite) throw new Error(译('收藏更新失败'));
      // 即使写入期间已离开画廊，也要让刚打开的 Myhub 重新读取。
      通知收藏变化({kind,id,favorite,viewerId});
      写回(id, 值.favorite, viewerId);
      if (preview && favorite) {
        设提示(id);
        clearTimeout(定时.current);
        定时.current = setTimeout(()=>设提示(null),3200);
      } else 设提示(旧=>旧===id ? null : 旧);
    } catch (error) {
      set失败({id,text:error?.message || 译('收藏更新失败'),重试:()=>更新(id,favorite,条目)});
    } finally {
      未完成.current.delete(id);
      set进行中(new Set(未完成.current));
    }
  };
  return { 进行中, 失败, 重试:失败?.重试, 更新, 分组, 面板, ...互动, viewerId };
}

export function 商店收藏按钮属性(条目, 收藏) {
  const 已收藏 = 条目.favorite === true;
  const 标签 = 译('收藏「{name}」', { name: 条目.name });
  return { type: 'button', 'aria-pressed': 已收藏, 'aria-label': 标签,
    title: 已收藏 && 条目.store ? 译('更换收藏夹') : 已收藏 ? 译('取消收藏「{name}」', { name: 条目.name }) : 标签,
    disabled: 收藏.进行中.has(条目.id), onClick: () => 已收藏 && 条目.store ? 收藏.分组(条目.id) : void 收藏.更新(条目.id, !已收藏,条目) };
}

// 默认结构始终在图片下方，悬停和加载失败时都能直接显示。
function 作品封面(h, { 结构, 封面, 版本, 次数, 状态, 节点数 }) {
  // 内置作品的列表缩略图随应用发布，详情图库仍用原图。作者上传的地址原样保留。
  const 图片 = 封面?.startsWith('/studio/assets/printhub/') ? 封面.replace('/printhub/', '/printhub/thumb/') : 封面;
  return h('span', { className: 'bp-market-cover' },
    h('span', { className: 'bp-market-drawing', 'aria-hidden': true }, 结构),
    图片 && h('img', { key: 版本, src: 图片, alt: '', loading: 'lazy', decoding: 'async', draggable: false,
      onLoad: e => { e.currentTarget.hidden = false; }, onError: e => { e.currentTarget.hidden = true; } }),
    (次数 || 状态 || 节点数) && h('span', { className: 'bp-market-stats' },
      次数 && h('span', null, 作品图标(h, 'M10 2v10m-4-4 4 4 4-4M3 12v4h14v-4'), 次数),
      状态 && h('span', { className: 'bp-market-state' }, 状态), 节点数 && h('span', { className: 'bp-market-size' }, 节点数)));
}

const 作品配色 = { 游戏: 'mint', 开发: 'blue', 研究: 'sand', 视频: 'rose', 设计: 'violet', 写作: 'sand', 小说: 'sand', '3D': 'blue', 办公: 'mint' };
const 作品色 = 类别 => Object.hasOwn(作品配色, 类别) ? 作品配色[类别] : 'blue';
const 作品图标 = (h, d) => h('svg', { width: 15, height: 15, viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor',
  strokeWidth: 1.6, strokeLinejoin: 'round', strokeLinecap: 'round', 'aria-hidden': true }, h('path', { d }));
const 作品星标 = (h, props) => h('button', { ...props, type: 'button', className: 'bp-market-star' },
  作品图标(h, 'M10 1.8l2.5 5.3 5.8.8-4.2 4.1 1 5.8-5.1-2.7-5.1 2.7 1-5.8-4.2-4.1 5.8-.8Z'));

function 市场作者链接(h, 条目, 互动, 详情, 禁用) {
  const 名 = 商店作者(条目,详情);
  const id = 互动?.authorId;
  if (!名 || !id) return 名;
  const 标签 = 译('查看「{name}」的主页',{name:条目.author});
  return h('button',{type:'button',className:'bp-market-author',title:标签,'aria-label':标签,disabled:禁用,
    onClick:()=>window.dispatchEvent(new CustomEvent('blueprint-market-profile',{detail:{id}}))},名);
}

export function 作品标签(h, 条目, 筛标签) {
  return 条目.tags?.length ? h('div', { className:'bp-market-tags' }, 条目.tags.map(名 =>
    h(筛标签 ? 'button' : 'span', { key:名, ...(筛标签 ? {type:'button',onClick:()=>筛标签(名)} : {}) }, '#'+名))) : null;
}

export function 市场作品卡(h, { 条目, 结构, 封面, 节点数, 打开, 收藏, 禁用, 筛标签 }) {
  const 作者 = 商店作者(条目), 日期 = 上架日期(条目), 次数 = 商店获取次数(条目);
  const 互动 = 收藏.作品?.get(条目.id);
  const 状态 = 条目.store ? (条目.access==='restricted' && !条目.ready ? 译('需要授权') : '') : 条目.installedName
    ? 条目.installedVersion && 条目.installedVersion !== 条目.version ? 译('已安装 v{version}', { version: 条目.installedVersion }) : 译('已安装')
    : 条目.access === 'restricted' ? 译('需要授权') : '';
  return h('li', { key: 条目.kind ? 条目.kind+'/'+条目.id : 条目.id, className: 'bp-market-work', 'data-tone': 作品色(条目.categories?.[0]) },
    h('button', { type: 'button', className: 'bp-market-open', 'data-store-id': 条目.id, 'data-store-kind':条目.kind, disabled: 禁用, onClick: 打开 },
      作品封面(h, { 结构, 封面, 版本:条目.version, 次数, 状态, 节点数 }),
      h('strong', { title: 条目.name }, 条目.name)),
    (作者 || 日期) && h('span', { className: 'bp-market-byline' },
      作者 && (互动?.authorId ? 市场作者链接(h,条目,互动,false,禁用) : h('span', { title: 商店作者(条目, true) }, 作者)),
      作者 && 日期 && ' · ', 日期 && h('time', { dateTime: 日期 }, 日期)),
    作品标签(h, 条目, 筛标签),
    作品星标(h, 商店收藏按钮属性(条目, 收藏)));
}

// 个人库直接使用作品，更多操作由原生弹层承接，键盘和触屏都能打开。
// 发布编号与安装来源分开匹配，副本、同名作品不会继承蓝点。
export function 用作品互动(React, 类型) {
  const store = globalThis.__blueprintInteractions;
  const items = store ? React.useSyncExternalStore(store.subscribe,store.getSnapshot) : [];
  const 作品 = new Map(items.filter(x => x.kind === 类型 && (x.reviews || x.replies)).map(x => [x.id,x]));
  return 资源 => {
    const 自作 = 作品.get(资源.发布编号), 安装 = 作品.get(资源.商店编号);
    return 自作?.isAuthor ? 自作 : 安装 && !安装.isAuthor ? 安装 : null;
  };
}

export function 个人作品卡(h, { 键, 名, 分类, 结构, 封面, 节点数, 来源, 简介, 配置, 打开, 标签, 禁用, 星标, 可发布, 资源, 类型, 刷新, 互动,
  使用, 修改, 副本, 删除, 恢复, 删除时间 }) {
  名 = 资源?.显示名 || 名;
  if (资源?.原作) 来源 = (商店作者(资源.原作) || 译('原作者'))+' · '+(资源.已收藏 ? 译('已收藏') : 译('已获取'));
  else if (资源 && !资源.仓库 && !资源.系统) 来源 = '@'+译('我')+' · '+译('我的创作');
  const 更多 = 译('「{name}」的更多操作', { name: 名 });
  const 按钮 = (文, 点击, className) => 点击 && h('button', { type:'button', disabled:禁用, className, onClick:点击 }, 文);
  const 面板 = (history,view=false) => () => window.dispatchEvent(new CustomEvent(
    history ? 'blueprint-asset-history':'blueprint-asset-release',{detail:{kind:类型,name:资源.名,assetId:资源.作品标识,changed:刷新,view}}));
  const 管理 = 资源?.发布状态 || 资源?.已下架;
  const 状态 = 资源?.待审核 ? 译('待审核') : 资源?.有未发布修改 ? 译('有未发布修改')
    : 资源?.已公开 ? [译('已发布'),资源.上架版本 && 'v'+资源.上架版本].filter(Boolean).join(' ')
    : 资源?.已下架 ? 译('非公开') : 资源?.有更新 ? 译('有可用更新') : 资源?.发布状态;
  const 操作 = 资源?.引用 && !使用 && !修改 ? null : 恢复 ? 按钮(译('恢复'), 恢复, 'bp-library-use')
    : h('div', { className:'bp-library-actions' },
        按钮(译('使用'), 使用, 'bp-library-use'),
        h('button', { type:'button', className:'bp-library-more', disabled:禁用, title:更多, 'aria-label':更多 },
          作品图标(h, 'M3 10h.5m6.25 0h.5m6.25 0h.5')),
        h('div', { className:'bp-library-menu', popover:'auto', 'aria-label':更多, 'data-shortcut-modal':'',
          ref: el => { if (el) el.previousElementSibling.popoverTargetElement = el; },
          onClick: e => {
            if (!e.target.closest('button')) return;
            e.currentTarget.hidePopover();
            e.currentTarget.previousElementSibling.focus({ preventScroll:true });
          } },
          按钮(资源?.市场?.drafts?.length ? 译('继续我的版本') : 译('修改'), 修改), 按钮(译('新建副本'), 副本),
          资源 && !资源.原作 && 修改 && 按钮(译('历史版本'), 面板(true)),
          资源?.已公开 && 按钮(译('查看 Printhub 页面'), 面板(false,true)),
          !资源?.原作 && 可发布 && 按钮(管理 ? 译('管理发布') : 译('发布到 Printhub'), 面板(false)),
          资源?.改编自 && 按钮(译('查看原作')+' · @'+(资源.改编自.author || 译('原作者'))+' v'+资源.改编自.version,()=>window.dispatchEvent(new CustomEvent('blueprint-open-left-tab',
            {detail:{tab:类型==='node'?'node-store':'商店',浏览:true,作品:资源.改编自.id}}))),
          资源?.有更新 && 按钮(译('查看更新'),()=>window.dispatchEvent(new CustomEvent('blueprint-open-left-tab',
            {detail:{tab:类型==='node'?'node-store':'商店',浏览:true,作品:资源.商店编号}}))),
          按钮(译('删除'), 删除, 'bp-library-danger')));
  const 新互动 = !恢复 && 互动 && 译('查看「{name}」的新互动',{name:名});
  const 标题 = h('strong', { title:名 }, 名);
  const 入口 = h(打开 ? 'button' : 'div', { className:'bp-market-open', title:简介 || 名,
    ...(打开 ? { type:'button', disabled:禁用, 'aria-label':标签, onClick:打开 } : {}) },
    作品封面(h, { 结构, 封面, 节点数, 状态:!恢复 && 状态 }), !新互动 && 标题);
  return h('article', { key:键, className:'bp-market-work bp-library-work', 'data-tone':作品色(分类), 'aria-label':名 },
    新互动 ? h('div',{className:'bp-library-target'}, 入口,
      h('div',{className:'bp-library-title'}, 标题, h('button',{type:'button',className:'bp-library-unread',
        disabled:禁用, title:新互动,'aria-label':新互动,
        onClick:e=>globalThis.__blueprintInteractions.open(互动,e.currentTarget)}))) : 入口,
    星标 && 作品星标(h, 星标),
    h('div', { className:'bp-library-footer' },
      h('span', { className:'bp-market-byline', title:[来源, 删除时间, 配置].filter(Boolean).join(' · ') },
        h('span', null, 删除时间 || 来源), 配置 && h('span', null, 配置)),
      操作));
}

// 两个市场共用详情排版。授权、获取、使用等动作仍由各自页面负责。
export function 市场详情行(h, 标题, 注记, 内容, 类名 = '') {
  return h('section', { tabIndex:-1, className:类名 ? 'bp-sheet-row ' + 类名 : 'bp-sheet-row' },
    h('h3', null, 标题, 注记 && h('span', null, 注记)),
    h('div', { className:'bp-sheet-body' }, 内容));
}

// 只给可见批次绘制缩略图。画廊和任意深度的衍生作品使用同一张网格。
export function 画廊网格({React,h,作品,画卡,首屏=48}) {
  const [数量,设数量]=React.useState(首屏);
  return h(React.Fragment,null,h('ul',{className:'bp-market-grid'},作品.slice(0,数量).map(画卡)),
    作品.length>数量 && h('button',{type:'button',className:'bp-market-more',onClick:()=>设数量(n=>n+48)},译('显示更多')));
}

// 来源和衍生是确定的创作关系，不能被推荐排序淹没。
export function 画廊关系(React,h, 当前, 目录, 画卡, 打开) {
  const {祖先,衍生} = 创作关系(当前,目录);
  const 已列 = new Set(祖先.map(x=>x.id)), 后代 = new Set(衍生.map(x=>x.id));
  const 相关 = 推荐相关作品(当前,目录,目录.length);
  const 推荐 = 相关.filter(x=>!已列.has(x.id) && !后代.has(x.id)).slice(0,4);
  const 成果 = 相关.filter(x=>后代.has(x.id));
  return {
    来源:祖先.length ? 市场详情行(h,译('创作来源'),null,h('div',{className:'bp-sheet-links'},
      祖先.map((x,i)=>h('button',{type:'button',key:x.id,onClick:()=>打开(x)}, x.name,
        h('small',null,'v'+((i ? 祖先[i-1] : 当前).source?.version || x.version)),h('span',{'aria-hidden':true},'↗'))))) : null,
    衍生:成果.length ? 市场详情行(h,译('衍生作品'),成果.length,
      h(画廊网格,{key:当前.id,React,h,作品:成果,画卡,首屏:4}),'bp-sheet-related') : null,
    推荐:推荐.map(画卡),
  };
}

function 定位市场章节(按钮, 类名) {
  const 区 = 按钮.closest('.bp-sheet').querySelector('.' + 类名);
  if (!区) return;
  区.focus({ preventScroll:true });
  区.scrollIntoView({ block:'nearest' });
}

function 详情图库(h, { 图库, 结构, 缩略, 图名, 职责 }, 独立结构) {
  const { 图片, 选中, 切换, 损坏 } = 图库;
  const 页 = 图片.map(({ src, index, 图注 }) => ({ src, index, 名:图注 || 译('展示图 {n}', { n:index+1 }) }));
  if (缩略 || !页.length) 页.push({ index:-1, 名:图名 });
  const 当前 = 页.find(x => x.index === 选中 && (!独立结构 || x.src)) || 页[0];
  return h('div', { className:'bp-sheet-gallery' },
    h('div', { className:'bp-sheet-frame' },
      h('div', { className:'bp-sheet-stage' }, 当前.src
        ? h('img', { src:当前.src, alt:当前.名, key:当前.index, onError:() => 损坏(当前.index) })
        : 结构)),
    页.length > 1 && h('div', { className:'bp-sheet-rail', role:'group', 'aria-label':译('切换预览') },
      页.map(项 => {
        const 跳图 = !项.src && 独立结构;
        return h('button', { key:项.index, type:'button', title:项.名, 'aria-label':项.名,
          'aria-pressed':跳图 ? undefined : 当前 === 项,
          onClick:e => 跳图 ? 定位市场章节(e.currentTarget, 'bpc-sheet-tree') : 切换(项.index) },
          项.src ? h('img', { src:项.src, alt:'', onError:() => 损坏(项.index) })
            : h('span', { className:'bp-market-drawing', 'aria-hidden':true }, 缩略));
      })),
    !当前.src && 职责);
}

function 作品介绍(h, { 条目, 图库, 类型, 成果 }, 首屏, 短情境) {
  const 节点 = 类型 === 'node', 受限 = 条目.access === 'restricted';
  const 去重 = new Set([首屏, 短情境, 条目.name].filter(Boolean).map(x => x.trim()));
  const 取文 = 文 => {
    if (typeof 文 !== "string" || !文.trim() || 去重.has(文.trim())) return '';
    去重.add(文.trim());
    return 文;
  };
  const 介绍 = 取文(图库.介绍), 预览 = 取文(条目.preview), 简介 = 取文(条目.summary);
  const 职责 = !受限 && 节点 && 取文(条目.role), 情境 = 取文(条目.scenario), 产出 = 取文(成果);
  const 图文 = 图库.图片.filter(x => x.图注);
  if (!介绍 && !预览 && !简介 && !职责 && !情境 && !产出 && !图文.length) return null;
  const 标题 = 受限 ? 译('公开预览') : 节点 ? 译('节点说明') : 译('关于这张图纸');
  return 市场详情行(h, 标题, null, h('div', { className:'bp-sheet-article' },
    h('div', { className:'bp-sheet-copy' },
      [简介, 介绍, 预览].map((文, i) => 文 && h('p', { key:i }, 文)),
      职责 && h('section', null, h('b', null, 译('岗位职责')), h('p', null, 职责))),
    (情境 || 产出) && h('div', { className:'bp-sheet-notes' },
      情境 && h('section', null, h('b', null, 译('适用情境')), h('p', null, 情境)),
      产出 && h('section', null, h('b', null, 节点 ? 译('交付') : 译('预期产出')), h('p', null, 产出))),
    图文.map(({ src, index, 图注 }) => h('figure', { key:index },
      h('img', { src, alt:图注, loading:'lazy', onError:() => 图库.损坏(index) }), h('figcaption', null, 图注)))));
}

function 作品点赞(h, 条目, 互动, 点赞) {
  if (!Number.isSafeInteger(互动?.likes) || 互动.likes < 0) return null;
  const {likes,liked,mine,忙} = 互动;
  const 数 = 译('{n} 赞',{n:likes});
  if (mine !== false) return likes > 0 ? h('span',null,数) : null;
  const 操作 = liked ? 译('取消点赞「{name}」',{name:条目.name}) : 译('点赞「{name}」',{name:条目.name});
  return h('button',{type:'button',className:'bp-sheet-like',disabled:忙,'aria-pressed':liked,
    title:操作,'aria-label':操作+' · '+数,onClick:()=>点赞(条目.id)},
    作品图标(h,'M10 17.5 3 10.6C-1.5 5.7 5.2-.3 10 5 14.8-.3 21.5 5.7 17 10.6Z'),likes || 译('赞'));
}

function 作品引用(h, 标题, 条目们) {
  if (!Array.isArray(条目们)) return null;
  const 公开 = 条目们.filter(项=>项?.id && 项.name && ['node','blueprint'].includes(项.kind));
  if (!公开.length) return null;
  return 市场详情行(h,标题,公开.length,h('div',{className:'bp-sheet-links'},
    公开.map(({kind,id,name,version})=>h('button',{key:kind+':'+id,type:'button',
      onClick:()=>window.dispatchEvent(new CustomEvent('blueprint-open-left-tab',{detail:{
        tab:kind==='node'?'node-store':'商店',作品:id,浏览:true
      }}))},name,version && h('small',null,'v'+version),h('span',{'aria-hidden':true},'↗')))));
}

export function 市场作品详情(h, 参数) {
  const { 条目, 返回, 类型, 作者补充, 规格, 标签, 操作, 反馈, 内容, 收藏, 图库, 成果, 推荐, 摘要要求, 评价 } = 参数;
  const { id, version, installedVersion, installedName, access, rating } = 条目;
  const 互动 = 收藏.作品?.get(id);
  const reviews = Array.isArray(条目.reviews) ? 条目.reviews : [];
  const 次数 = 商店获取次数(条目), 日期 = 上架日期(条目);
  const 评价数 = 评价 ? 评价.数量 : 条目.reviewCount ?? reviews.length;
  const 评分 = Number.isFinite(rating) && rating > 0 && rating <= 5 ? rating.toFixed(1) : null;
  const 状态 = [条目.store ? (条目.ready && installedVersion!==version ? 译('本机版本')+' v'+installedVersion : '') : installedVersion ? 译('已安装 v{version}', { version:installedVersion }) : installedName ? 译('已安装') : '',
    access === 'restricted' ? installedName ? 译('公开预览') : 译('需要授权') : ''].filter(Boolean).join(' · ');
  const 首屏 = 成果 && 成果.length <= 140 ? 成果 : 条目.summary || 成果;
  const 短情境 = 条目.scenario?.length <= 85 && ![首屏, 条目.preview, 条目.summary].includes(条目.scenario) ? 条目.scenario : '';
  const 要求 = 规格.filter(([,值]) => 值);
  const 单独展示 = 类型 === 'blueprint' && 图库.图片.length > 0 && !!参数.缩略;
  return h('article', { className:'bp-sheet', key:id },
    h('div', { className:'bp-sheet-top' }, 返回),
    h('div', { className:'bp-sheet-hero' },
      详情图库(h, 参数, 单独展示),
      h('div', { className:'bp-sheet-info' },
        h(类型 === 'node' ? 'h2' : 'h1', null, 条目.name),
        h('div', { className:'bp-sheet-meta' },
          h('span',null,市场作者链接(h,条目,互动,true),
            [作者补充,次数].filter(Boolean).map((字,i)=>h('span',{key:i},条目.author || i ? ' · ' : '',字))),
          作品点赞(h,条目,互动,收藏.点赞),
          (评价?.锚点 || 评分 || 评价数) ? h('button', { type:'button', onClick:e => 定位市场章节(e.currentTarget, 'bp-sheet-reviews') },
            评价?.锚点 || [评分 && h('b', {key:'score'}, '★ ', 评分), 评价数 ? 译('{n} 条评价', { n:评价数 }) : 译('用户评价')]) : null),
        互动?.错误 && h('small',{role:'alert'},互动.错误),
        首屏 && h('div', { className:'bp-sheet-pitch' },
          首屏 === 成果 && h('small', null, 类型 === 'node' ? 译('交付') : 译('预期产出')),
          h('p', { className:'bp-sheet-summary' }, 首屏)),
        短情境 && h('p', { className:'bp-sheet-fit' }, 短情境),
        标签,
        h('div', { className:'bp-sheet-ready' },
          要求.length > 0 && h('button', { type:'button', className:'bp-sheet-jump', title:译('运行要求'), onClick:e => 定位市场章节(e.currentTarget, 'bp-sheet-requirements') },
            h('span', null, 摘要要求 || 译('运行要求')), h('span', { 'aria-hidden':true }, '↓')),
          状态 && h('div', { className:'bp-sheet-status' }, 状态)),
        h('div', { className:'bp-sheet-actions' }, 作品星标(h, 商店收藏按钮属性(条目, 收藏)), 操作),
        反馈)),
    h('div', { className:'bp-sheet-rows' },
      作品介绍(h, 参数, 首屏, 短情境),
      参数.来源,
      参数.衍生,
      单独展示 ? 市场详情行(h, 参数.图名, 作者补充,
        h('div', { className:'bp-sheet-diagram' }, 参数.结构, 参数.职责), 'bpc-sheet-tree') : null,
      作品引用(h,译('采用的节点'),互动?.sources),
      作品引用(h,译('公开引用'),互动?.adoptedBy),
      要求.length > 0 && 市场详情行(h, 译('运行要求'), null,
        h('dl', { className:'bp-sheet-spec' }, 要求.flatMap(([名, 值]) =>
          [h('dt', { key:名 }, 名), h('dd', { key:'value-' + 名 }, 值)])), 'bp-sheet-requirements'),
      内容,
      (评价 || reviews.length > 0) && 市场详情行(h, 译('用户评价'), 评价数 || null,
        评价 ? 评价.内容 : reviews.map((评, i) => h('section', { key:i },
          h('b', null, 评.author, 评.rating ? '   ★ ' + 评.rating : ''), h('p', null, 评.text))), 'bp-sheet-reviews'),
      version && 市场详情行(h, 译('更新记录'), null,
        h('div', null, h('span', { className:'bp-sheet-version', title:译('当前版本') }, 'v', version),
          日期 && h('time', { dateTime:日期 }, 日期),
          id && h('code',null,id),
          条目.releaseHistory?.map(x=>x.version===version ? x.notes && h('p',{key:x.version},x.notes)
            : h('p',{key:x.version},'v'+x.version+' · '+(x.date || ''),x.notes && '  '+x.notes)),
          installedVersion && installedVersion !== version && h('p', null, 条目.store ? 译('本机版本')+' v'+installedVersion : 译('已安装 v{version}', { version:installedVersion }))), 'bp-sheet-history'),
      推荐?.length > 0 && 市场详情行(h, 译('你可能也喜欢'), null,
        h('ul', { className:'bp-market-grid' }, 推荐), 'bp-sheet-related')));
}
