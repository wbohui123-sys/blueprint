import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {译,地区} from '../../../viewer/界面语言.js';
import {画廊字标} from '../../../viewer/产品字标.mjs';
import {类型字,排台树,台树规格,并行排位} from './台树.js';

const 源 = ['../../../viewer/资源操作.js','../../../viewer/商店浏览.js','./首页.js','./图纸商店.js','./市场账号.js','./市场主页.js']
  .map(file=>readFileSync(new URL(file,import.meta.url),'utf8').replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n');
const 账号='bp-0123456789abcdef0123', 地址='https://example.invalid/people/'+账号;
const 标识=({kind,id})=>({kind,id});
const 项=(kind,id,name,likes,favorites,补充={})=>({kind,id,name,version:'1.0',author:'林间',status:'live',
  stats:{likes,favorites,adoptions:0},...补充});
const 结构=项('blueprint','shared','故事大纲',2,9);
const 海报=项('blueprint','poster','封面制作',4,1,{showcase:{cover:true,key:'sample'}});
const 人物=项('node','shared','人物设计',7,3,{adoptedBy:[结构],stats:{likes:7,favorites:3,adoptions:1}});
const 文章=项('node','story','章节正文',1,2);
const 在架=[结构,海报,人物,文章];
const 等待=()=>new Promise(resolve=>setImmediate(resolve));
const 展开=节点=>节点?.children?[节点,...节点.children.flatMap(展开)]:[];
const 文=节点=>节点?.children?节点.children.map(文).join(''):['string','number'].includes(typeof 节点)?String(节点):'';
const 样式=(节点,类名)=>展开(节点).find(x=>x.props.className===类名);

// 合并与客户端相同的组件，所有接口和分享动作只记入内存。
async function 页面(view,{mine=true,works=在架,pins=[标识(人物),标识(结构)],错误=false,响应,window=new EventTarget()}={}) {
  const hooks=[],事件=[],请求=[],复制=[],导航=[];
  const 收藏={blueprint:[{id:'shared',folders:['default']}],
    node:[{id:'shared',folders:['default']},{id:'missing',folders:['default'],title:'旧版写作',author:'远山'}]};
  let folders=[];
  let 位,待执行;
  const React={
    useRef(current){return hooks[位++] ??= {current};},
    useLayoutEffect(fn,deps){React.useEffect(fn,deps);},
    useState(v) {
      const i=位++;
      if (!(i in hooks)) hooks[i]=v;
      return [hooks[i],值=>{hooks[i]=typeof 值==='function'?值(hooks[i]):值;}];
    },
    useEffect(fn,deps) {
      const i=位++,旧=hooks[i];
      if (!旧 || deps.some((v,j)=>v!==旧.deps[j])) {
        hooks[i]={deps};
        待执行.push(()=>{旧?.结束?.();hooks[i].结束=fn();});
      }
    }
  };
  for (const 名 of ['blueprint-edit-profile','blueprint-account-changed','blueprint-open-left-tab','blueprint-asset-release'])
    window.addEventListener(名,e=>事件.push({type:e.type,...e.detail}));
  const h=(type,props,...children)=>typeof type==='function'?type(props):{type,props:props||{},children:children.flat(Infinity)};
  const fetch=async(url,{body})=>{
    const req=body?JSON.parse(body):{action:'catalog'};
    请求.push(req);
    if (错误 && req.action==='profile') {
      错误=false;
      throw new Error('连接中断');
    }
    let value;
    if (响应) value=await 响应(req);
    else if (url==='/studio/api/store/account') {
      if (req.action==='pins') pins=req.pins;
      value={mine,works,shareURL:地址,profile:{id:账号,name:'林间',bio:'写作助手',pins},
        stats:{published:works.length,likes:14,favorites:15,adoptions:1}};
    } else if (req.action==='catalog') {
      value={blueprints:[{...结构,nodes:[{key:'main',name:'主创'}]},海报],nodes:[人物,文章]};
    } else if (req.action==='favorite') {
      if (!req.favorite) 收藏[req.kind]=收藏[req.kind].filter(x=>x.id!==req.id);
      value=req;
    } else if (req.action==='library' || req.action==='folder') {
      if (req.op==='create') folders=[...folders,{key:'movies',name:req.name}];
      if (req.op==='toggle') 收藏[req.kind]=收藏[req.kind].map(x=>x.id===req.id ? {...x,folders:req.selected?[req.key]:['default']} : x);
      value={folders,favorites:收藏[req.kind],viewerId:账号};
    } else value=req;
    return {ok:true,json:async()=>({ok:true,value})};
  };
  const 主页=runInNewContext(源+'\n市场主页',{React,h,window,Event,CustomEvent,AbortSignal,fetch,译,地区,画廊字标,
    类型字,排台树,台树规格,并行排位,navigator:{clipboard:{writeText:值=>复制.push(值)}}});
  const 画=()=>{
    位=0; 待执行=[];
    const 树=主页({view,id:账号,导航:(...args)=>导航.push(args),画廊:props=>h('gallery',props)});
    待执行.forEach(fn=>fn());
    return 树;
  };
  const 刷=async()=>{画(); await 等待();return 画();};
  const 卡=()=>展开(画()).filter(x=>x.props.className==='bp-market-work');
  const 顺序=()=>卡().map(x=>x.props.key);
  const 作品=x=>卡().find(y=>y.props.key===x.kind+'/'+x.id);
  const 按钮=(字,根=画())=>展开(根).find(x=>x.type==='button' && (文(x)===字 || x.props['aria-label']===字));
  const 点=(字,根)=>按钮(字,根).props.onClick();
  await 刷();
  const 详情=()=>展开(画()).find(x=>x.type==='gallery').props;
  return {画,刷,请求,事件,复制,导航,顺序,作品,按钮,点,详情};
}

test('公开主页只读取公开资料，代表作跨市场按类型和编号置顶，展示封面、结构、引用及分享链接',async()=>{
  const 页=await 页面('profile',{mine:false});
  assert.deepEqual(页.请求,[{action:'catalog'},{action:'profile',id:账号}]);
  assert.deepEqual(页.顺序(),['node/shared','blueprint/shared','blueprint/poster','node/story']);
  assert.match(文(页.画()),/林间.*写作助手.*4 件作品.*15 收藏.*14 赞.*1 次引用/);
  assert.equal(页.按钮('编辑资料'),undefined);
  assert.equal(页.按钮('置顶'),undefined);
  assert.equal(页.按钮('管理发布'),undefined);
  assert.match(文(页.作品(结构)),/主创/);
  assert.equal(展开(页.作品(海报)).find(x=>x.type==='img').props.src,'/studio/api/store/media/poster/sample/0');
  页.点('故事大纲',页.作品(人物));
  assert.equal(页.详情().初始类型,'blueprint');
  assert.equal(页.详情().初始图纸,结构.id);
  assert.equal(页.详情().返回标题,'林间');
  页.详情().返回个人页();
  await 页.刷();
  样式(页.作品(人物),'bp-market-open').props.onClick();
  assert.equal(页.详情().初始类型,'node');
  assert.equal(页.详情().初始图纸,人物.id);
  页.详情().返回个人页();
  await 页.刷();
  await 页.点('复制主页链接');
  assert.deepEqual(页.复制,[地址]);
  assert(页.按钮('已复制'));
});

test('本人编辑资料，置顶和取消只针对指定作品，第四件代表作不会发出请求',async()=>{
  const 页=await 页面('profile');
  页.点('编辑资料');
  assert.equal(页.事件[0].type,'blueprint-edit-profile');
  await 页.点('置顶',页.作品(文章));
  assert.deepEqual(页.请求.at(-1),{action:'pins',expectedId:账号,pins:[文章,人物,结构].map(标识)});
  assert.equal(页.事件.at(-1).type,'blueprint-account-changed');
  await 页.刷();
  assert.equal(页.顺序()[0],'node/story');
  await 页.点('置顶',页.作品(海报));
  assert.match(文(页.画()),/最多置顶 3 件/);
  assert.equal(页.请求.filter(x=>x.action==='pins').length,1);
  await 页.点('取消置顶',页.作品(结构));
  assert.deepEqual(页.请求.at(-1).pins,[文章,人物].map(标识));
});

for (const [视图,顺序] of [['likes',['node/shared','blueprint/poster','blueprint/shared','node/story']],
  ['favoritesReceived',['blueprint/shared','node/shared','node/story','blueprint/poster']]])
  test(视图+' 按真实统计排序，筛选保留顺序，可返回本人主页',async()=>{
    const 页=await 页面(视图);
    assert.deepEqual(页.顺序(),顺序);
    for (const [字,类型] of [['节点','node'],['图纸','blueprint'],['全部','']]) {
      页.点(字);
      assert.equal(页.按钮(字).props['aria-pressed'],true);
      assert.deepEqual(页.顺序(),顺序.filter(k=>k.startsWith(类型)));
    }
    assert.equal(页.按钮('Printhub my').children[0].props.dangerouslySetInnerHTML.__html,画廊字标['Printhub my']);
    页.点('Printhub my');
    assert.deepEqual(页.导航,[['profile',账号]]);
  });

for (const [视图,名称,固定栏] of [['manage','Printhub my','bpc-author-head'],['favorites','Myhub','bp-market-tabs bp-shelves']])
  test(名称+' 的筛选栏在作品区外，返回详情原位，切换筛选或收藏夹回到顶部',async()=>{
    const 页=await 页面(视图);
    const 根=页.画(), 区=样式(根,'bpc-gallery-results');
    assert.equal(区.props['aria-label'],名称);
    for(const 类名 of [固定栏,'bp-market-tools']){
      assert.ok(样式(根,类名));
      assert.equal(样式(区,类名),undefined);
    }
    assert.ok(样式(区,'bp-market-grid'));
    const 焦点=[];
    const 列表=区.props.ref.current={scrollTop:410,querySelectorAll:()=>展开(区)
      .filter(x=>x.props['data-store-id']).map(({props})=>({
        dataset:{storeKind:props['data-store-kind'],storeId:props['data-store-id']},
        focus:选项=>焦点.push([props['data-store-kind'],props['data-store-id'],选项.preventScroll]),
      }))};
    样式(页.作品(人物),'bp-market-open').props.onClick();
    assert.equal(样式(页.画(),'bpc-gallery-results'),undefined);
    列表.scrollTop=0;
    页.详情().返回个人页();
    await 页.刷();
    assert.equal(列表.scrollTop,410);
    assert.deepEqual(焦点,[['node',人物.id,true]]);
    页.点('图纸'); 页.画();
    assert.equal(列表.scrollTop,0);
    if (视图==='favorites') {
      列表.scrollTop=85;
      页.点('默认收藏夹'); 页.画();
      assert.equal(列表.scrollTop,0);
    }
  });

test('我的收藏只查本人书架，保留失效收藏的记录，能精确取消同编号的节点',async()=>{
  const 页=await 页面('favorites');
  assert.deepEqual(页.请求,[{action:'catalog'},...[结构,人物].map(({kind})=>({action:'library',kind,expectedId:账号,localOnly:true}))]);
  const 失效=页.作品({id:'missing',kind:'node'});
  assert.match(文(失效),/暂不可用.*旧版写作.*远山/);
  assert.equal(样式(失效,'bp-market-open').props.disabled,true);
  await 页.点('取消收藏',页.作品(人物));
  await 等待();
  assert.deepEqual(页.请求.find(x=>x.action==='favorite'),{action:'favorite',...标识(人物),favorite:false,expectedId:账号});
  assert.deepEqual(页.顺序(),['blueprint/shared','node/missing']);
});

test('Myhub 取消图纸的晚响应不会覆盖刚刚收藏的同编号节点，详情返回不重复拉取目录',async()=>{
  const window=new EventTarget(), 取消=Promise.withResolvers(), 通知=[];
  let 已取消=false,已添加=false;
  window.addEventListener('blueprint-favorites-changed',e=>通知.push({...e.detail}));
  const 页=await 页面('favorites',{window,响应:req=>{
    if (req.action==='catalog') return {blueprints:[结构],nodes:[人物]};
    if (req.action==='favorite') { 已取消=true; return 取消.promise; }
    assert.equal(req.localOnly,true);
    const 有=req.kind==='node'?已添加:!已取消;
    return {viewerId:账号,folders:[],favorites:有?[{id:'shared',folders:['default']}]:[]};
  }});
  const 请求=页.点('取消收藏',页.作品(结构));
  已添加=true;
  window.dispatchEvent(new CustomEvent('blueprint-favorites-changed',{detail:{...标识(人物),favorite:true,viewerId:账号}}));
  await 等待();
  assert.deepEqual(页.顺序(),['node/shared']);
  取消.resolve({kind:'blueprint',id:'shared',favorite:false});
  await 请求; await 等待();
  assert.deepEqual(通知.at(-1),{kind:'blueprint',id:'shared',favorite:false,viewerId:账号});
  assert.deepEqual(页.顺序(),['node/shared']);
  样式(页.作品(人物),'bp-market-open').props.onClick();
  页.详情().返回个人页();
  await 页.刷();
  assert.equal(页.请求.filter(x=>x.action==='catalog').length,1);
});

test('Myhub 晚到的改夹响应不复活已取消的作品，删除选中收藏夹后回到全部',async()=>{
  const window=new EventTarget(), 修改=Promise.withResolvers(), 通知=[];
  const 电影={key:'movies',name:'下部电影'};
  let folders=[电影], 图纸=[{id:结构.id,folders:['default']}], 节点=[{id:人物.id,folders:['default']}];
  window.addEventListener('blueprint-favorites-changed',e=>通知.push({...e.detail}));
  const 变了=()=>window.dispatchEvent(new CustomEvent('blueprint-favorites-changed',{detail:{kind:'node',viewerId:账号}}));
  const 页=await 页面('favorites',{window,响应:req=>{
    if (req.action==='catalog') return {blueprints:[结构],nodes:[人物]};
    if (req.action==='folder') { 图纸=[{id:结构.id,folders:['movies']}];return 修改.promise; }
    return {viewerId:账号,folders,favorites:req.kind==='node'?节点:图纸};
  }});
  页.点('更换收藏夹',页.作品(结构));
  const 勾选=展开(页.画()).filter(x=>x.props.type==='checkbox').at(-1);
  const 请求=勾选.props.onChange({target:{checked:true}});
  assert.ok(展开(页.画()).filter(x=>x.props.type==='checkbox').every(x=>x.props.disabled));
  assert.ok(!页.按钮('完成').props.disabled);
  页.点('完成');
  节点=[];变了();await 等待();
  修改.resolve({viewerId:账号,folders,favorites:图纸});
  await 请求;await 等待();
  assert.deepEqual(通知.at(-1),{kind:'blueprint',viewerId:账号});
  assert.deepEqual(页.顺序(),['blueprint/shared']);
  assert.ok(!展开(页.画()).some(x=>x.type==='dialog'));
  页.点('下部电影');
  assert.equal(页.按钮('下部电影').props['aria-pressed'],true);
  folders=[];图纸=[{id:结构.id,folders:['default']}];变了();await 等待();
  assert.deepEqual(页.顺序(),['blueprint/shared']);
  assert.equal(页.按钮('下部电影'),undefined);
  const 读次=页.请求.length;
  window.dispatchEvent(new CustomEvent('blueprint-favorites-changed',{detail:{viewerId:'其他账号'}}));
  assert.equal(页.请求.length,读次);
  assert.equal(页.请求.filter(x=>x.action==='catalog').length,1);
});

test('Printhub 点星后立即切到 Myhub，迟到的收藏就地出现，慢目录只补全作品资料',async()=>{
  const window=new EventTarget(), 写入=Promise.withResolvers(), 目录=Promise.withResolvers();
  const {用商店收藏,商店收藏按钮属性}=runInNewContext(源+'\n({用商店收藏,商店收藏按钮属性})',{
    window,Event,CustomEvent,译,地区,画廊字标,类型字,排台树,台树规格,并行排位,setTimeout:()=>0,clearTimeout(){}});
  const hooks=[];
  let 位,已存,打开=0;
  window.addEventListener('blueprint-open-myhub',()=>打开++);
  const React={
    useState(v){
      const i=位++;
      if (!(i in hooks)) hooks[i]=typeof v==='function'?v():v;
      return [hooks[i],值=>{hooks[i]=typeof 值==='function'?值(hooks[i]):值;}];
    },
    useEffect(){},useRef:current=>({current})
  };
  const 收藏=()=>{
    位=0;
    return 用商店收藏(React,'blueprint',async req=>{
      await 写入.promise;
      已存={id:req.id,title:req.preview.name};
      return req;
    },()=>{});
  };
  const 图纸={...结构,store:'demo',author:'Blueprint 示例'};
  商店收藏按钮属性(图纸,收藏()).onClick();
  const 页=await 页面('favorites',{window,响应:req=>req.action==='catalog'?目录.promise:
    {folders:[],favorites:已存 && req.kind==='blueprint'?[已存]:[]}});
  assert.deepEqual(页.顺序(),[]);
  写入.resolve();
  await 等待();
  assert.deepEqual(页.顺序(),['blueprint/shared']);
  assert.match(文(页.画()),/故事大纲/);
  assert.doesNotMatch(文(页.画()),/暂不可用/);
  const 提示=收藏().面板((type,props,...children)=>({type,props,children}));
  页.点('查看 Myhub',提示);
  assert.equal(打开,1);
  目录.resolve({blueprints:[{...图纸,name:'更新后的大纲'}],nodes:[]});
  await 等待();
  assert.match(文(页.画()),/更新后的大纲/);
  assert.equal(展开(页.作品(结构)).find(x=>x.type==='img').props.src,'/studio/assets/printhub/thumb/shared.webp');
  assert.equal(样式(页.作品(结构),'bp-market-open').props.disabled,false);
});

test('新收藏的节点在旧图纸之前，两个类型共用 Myhub 首页',async()=>{
  const 旧图纸=Array.from({length:48},(_,i)=>({id:'old-'+i}));
  const 页=await 页面('favorites',{响应:req=>req.action==='catalog'?{blueprints:[],nodes:[人物]}:
    {folders:[],favorites:req.kind==='node'?[{id:人物.id,savedOrder:1}]:旧图纸}});
  assert.deepEqual(页.顺序().slice(0,3),['node/shared','blueprint/old-0','blueprint/old-1']);
});

test('本机书架先返回空列表，目录同步好另一台设备的收藏后自动补读',async()=>{
  const 目录=Promise.withResolvers();
  let 同步=false;
  const 页=await 页面('favorites',{响应:req=>req.action==='catalog'?目录.promise:
    {folders:[],favorites:同步 && req.kind==='node'?[{id:人物.id}]:[]}});
  同步=true;
  目录.resolve({blueprints:[],nodes:[{...人物,favorite:true}]});
  await 等待();
  assert.deepEqual(页.顺序(),['node/shared']);
});

test('旧书架读取比新通知和目录同步更晚完成时只保留最新收藏',async()=>{
  const window=new EventTarget(), 旧=Promise.withResolvers(), 目录=Promise.withResolvers();
  let 进度=0;
  const 页=await 页面('favorites',{window,响应:req=>{
    if (req.action==='catalog') return 目录.promise;
    if (进度===0) return 旧.promise;
    const 有=req.kind==='blueprint' || 进度===2;
    return {folders:[],favorites:有?[{id:'shared'}]:[]};
  }});
  进度=1;
  window.dispatchEvent(new Event('blueprint-favorites-changed'));
  await 等待();
  assert.deepEqual(页.顺序(),['blueprint/shared']);
  进度=2;
  目录.resolve({blueprints:[{...结构,favorite:true}],nodes:[{...人物,favorite:true}]});
  await 等待();
  旧.resolve({folders:[],favorites:[]});
  await 等待();
  assert.deepEqual(页.顺序(),['blueprint/shared','node/shared']);
  assert.equal(页.请求.filter(x=>x.action==='catalog').length,1);
});

test('管理页在架项可查看，待审和下架作品按稳定标识打开发布管理并回刷',async()=>{
  const 待审=项('node','pending','待审节点',0,0,{pending:true,status:'pending'});
  const 下架=项('blueprint','withdrawn','历史图纸',0,0,{status:'withdrawn'});
  const 页=await 页面('manage',{works:[结构,待审,下架]});
  assert.deepEqual(页.请求.at(-1),{action:'manage',expectedId:账号});
  assert.ok(页.按钮('编辑资料'));
  assert.ok(页.按钮('取消置顶',页.作品(结构)));
  assert.equal(页.按钮('置顶',页.作品(待审)),undefined);
  assert.equal(页.按钮('置顶',页.作品(下架)),undefined);
  assert.match(文(页.画()),/待审核.*非公开/);
  样式(页.作品(结构),'bp-market-open').props.onClick();
  assert.equal(页.详情().初始类型,'blueprint');
  页.详情().返回个人页();
  await 页.刷();
  for (const 项 of [待审,下架]) {
    样式(页.作品(项),'bp-market-open').props.onClick();
    const {changed,...详情}=页.事件.at(-1);
    assert.deepEqual(详情,{type:'blueprint-asset-release',kind:项.kind,name:项.name,assetId:项.id,fromAccount:true});
    changed(); await 页.刷();
  }
  assert.equal(页.请求.filter(x=>x.action==='manage').length,4);
  页.点('管理发布',页.作品(结构));
  assert.equal(页.事件.at(-1).assetId,结构.id);
});

test('Myhub 在同一收藏夹内组织图纸和节点，账号和同编号作品互不串写',async()=>{
  const 页=await 页面('favorites');
  页.点('管理收藏夹');
  const 创建=展开(页.画()).find(x=>x.type==='form');
  创建.props.onSubmit({preventDefault(){},currentTarget:{elements:{folder:{value:'下部电影'}},reset(){}}});
  await 等待();
  assert.deepEqual(页.请求.find(x=>x.action==='folder'),{action:'folder',expectedId:账号,op:'create',id:'',kind:'blueprint',name:'下部电影'});
  页.点('完成');
  for(const 作品 of [人物,结构]) {
    页.点('更换收藏夹',页.作品(作品));
    const 对话框=展开(页.画()).find(x=>x.type==='dialog');
    const 选项=展开(对话框).filter(x=>x.props.type==='checkbox').at(-1);
    await 选项.props.onChange({target:{checked:true}});
    await 等待();
    assert.deepEqual(页.请求.findLast(x=>x.action==='folder'),{action:'folder',kind:作品.kind,id:作品.id,op:'toggle',key:'movies',selected:true,expectedId:账号});
    页.点('完成');
  }
  页.点('下部电影');
  assert.deepEqual(页.顺序(),['blueprint/shared','node/shared']);
  页.点('节点');
  assert.deepEqual(页.顺序(),['node/shared']);
});

test('主页加载失败可以重试，空管理页说明首次发布入口',async()=>{
  const 页=await 页面('profile',{错误:true});
  assert.match(文(页.画()),/连接中断/);
  页.点('重试');
  await 页.刷();
  assert.equal(页.顺序().length,4);
  const 管理=await 页面('manage',{works:[],pins:[]});
  assert.match(文(管理.画()),/我的图纸.*我的节点.*发布到 Printhub/);
});
