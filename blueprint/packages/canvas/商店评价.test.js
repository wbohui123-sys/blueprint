import test from 'node:test';
import assert from 'node:assert/strict';
import { use市场评价 } from '../../../viewer/商店评价.js';

const 等待 = () => new Promise(resolve => setImmediate(resolve));
const 文本 = 节 => Array.isArray(节) ? 节.map(文本).join('') : ['number','string'].includes(typeof 节) ? String(节) : 文本(节?.children ?? []);
const 展开 = 节 => !节 || typeof 节 !== 'object' ? [] : [节,...(节.children ?? []).flat(Infinity).flatMap(展开)];
const 时间 = Date.UTC(2026,0,1);
const 一条 = { id:'review',author:'山海',text:'很方便',positive:true,version:'1.0',createdAt:时间,updatedAt:时间,
  mine:false,hidden:false,reported:false,helpful:1,unhelpful:0,vote:0,replyCount:0 };
const 目录 = (items=[],改={}) => ({items,page:1,pages:1,total:items.length,mine:null,installedVersion:'1.0',defaultAuthor:'小满',
  summary:{total:items.length,positive:items.filter(x=>x.positive).length,recentTotal:0,recentPositive:0},...改});

// 和两个市场的其他交互测试一样，直接驱动渲染和异步回包，不接触真实市场与账号。
function 页面(kind, 回应, 跳转) {
  const 调用 = [], hooks = [], 定位 = [];
  const 文档 = Object.assign(new EventTarget(),{hidden:false});
  const 安装钮 = { current:{ focus:()=>定位.push('focus'), scrollIntoView:()=>定位.push('scroll') } };
  let 位, 效果;
  const React = {
    useState(v) {
      const i = 位++;
      if (!(i in hooks)) hooks[i]=v;
      return [hooks[i],值 => { hooks[i] = typeof 值 === 'function' ? 值(hooks[i]) : 值; }];
    },
    useRef(initial) { return hooks[位++] ??= {current:initial}; },
    useEffect(effect,deps) {
      const i = 位++, old = hooks[i];
      if (!old || deps.some((v,k) => v!==old.deps[k])) {
        hooks[i]={deps};
        效果.push(() => { old?.cleanup?.(); hooks[i].cleanup = effect(); });
      }
    }
  };
  const h = (type,props,...children) => {
    if (typeof type==='function') return type(props);
    if (props?.ref) props.ref.current = props.className === 'bp-rv-text'
      ? {ownerDocument:文档,isConnected:true,focus:()=>定位.push('focus'),scrollIntoView:()=>定位.push(文本(children))}
      : {showModal(){},close(){},focus(){},scrollIntoView(){}};
    return {type,props:props||{},children};
  };
  const 请求 = async (url, options) => {
    const body = JSON.parse(options.body);
    调用.push({url,...body});
    const value = await 回应(body);
    return {ok:true,json:async () => ({ok:true,value})};
  };
  function 画() {
    位=0; 效果=[];
    const 面板 = use市场评价(React,h,kind,{id:'craft',name:'作品',version:'1.0'},'remote',安装钮,请求,跳转);
    for (const 收尾 of hooks.splice(位)) 收尾?.cleanup?.();
    效果.forEach(执行 => 执行());
    return 面板;
  }
  const 找 = fn => 展开(画().内容).find(fn);
  const 钮 = 字 => 找(x => x.type === 'button' && 文本(x)===字);
  const 点 = 字 => 钮(字).props.onClick();
  const 改 = (type,value) => 找(x=>x.type===type).props.onChange({target:{value}});
  const 提交 = () => 找(x=>x.type==='form').props.onSubmit({preventDefault(){}});
  const 刷 = async () => { 画(); await 等待(); return 画(); };
  return {调用,画,找,钮,点,改,提交,刷,定位,文档};
}

for (const kind of ['blueprint','node']) test(kind+' 只填文字就能发表，署名可留空，发表不自动点赞',async () => {
  const 页 = 页面(kind,req => req.action==='list' ? 目录([],{defaultAuthor:''}) : {ok:true});
  await 页.刷();
  页.点('写评价');
  assert.doesNotMatch(文本(页.找(x=>x.type==='dialog')),/推荐|点赞|有帮助/);
  页.改('textarea','   ');
  assert(页.钮('发表评价').props.disabled);
  await 页.提交();
  assert(!页.调用.some(x=>x.action==='save'));
  页.改('textarea','111');
  assert(!页.钮('发表评价').props.disabled);
  await 页.提交();
  assert.deepEqual(页.调用.filter(x=>x.action!=='list'),[{url:'/studio/api/store/reviews',kind,id:'craft',action:'save',author:'',text:'111'}]);
});

for (const kind of ['blueprint','node']) test(kind+' 新建、修改与删除评价，作品和版本由服务核对',async () => {
  let mine = null;
  const 页 = 页面(kind, req => {
    if (req.action==='list') return 目录(mine ? [mine] : [],{mine});
    if (req.action==='save') mine = {...一条,mine:true,author:req.author,text:req.text,positive:false};
    if (req.action==='delete') mine = null;
    return {ok:true};
  });
  const 空 = await 页.刷();
  assert.match(文本(空.内容),/成为第一个/);
  assert.equal(页.调用[0].sort,'likes');
  页.点('写评价');
  页.改('textarea','  需要更多示例  ');
  assert(!页.钮('发表评价').props.disabled);
  await 页.提交();
  assert.deepEqual(页.调用.at(-1),{url:'/studio/api/store/reviews',kind,id:'craft',action:'save',author:'小满',text:'需要更多示例'});
  const 已发=await 页.刷();
  assert.equal(页.调用.at(-1).sort,'newest');
  assert.equal(文本(已发.锚点),'1 条评价');
  assert.doesNotMatch(文本(已发.内容),/推荐|有帮助|没帮助/);
  assert.match(文本(已发.内容),/1 赞/);
  assert.equal(页.找(x=>x.props.className==='bp-rv-like'),undefined);
  页.点('修改我的评价');
  页.改('textarea','示例已经补齐');
  await 页.提交();
  assert.equal(页.调用.at(-1).reviewId,'review');
  assert.equal(页.调用.at(-1).updatedAt,时间);
  assert(!('positive' in 页.调用.at(-1)));
  assert.match(文本((await 页.刷()).内容),/示例已经补齐/);
  页.点('删除');
  assert.match(文本(页.画().内容),/无法撤销/);
  await 页.提交();
  assert.equal(页.调用.at(-1).action,'delete');
  assert.match(文本((await 页.刷()).内容),/写评价/);
});

test('点赞与取消、回复、举报、时间筛选和分页独立于安装操作',async () => {
  let vote=-1, reply=null, reported=false;
  const 页=页面('node',req => {
    if(req.action==='list') return 目录([{...一条,reported,vote,helpful:vote===1?1:0,unhelpful:vote===-1?1:0,replyCount:reply?1:0}],{installedVersion:null,pages:2});
    if(req.action==='vote') vote=req.vote;
    if(req.action==='reply') reply={...一条,id:'reply',text:req.text,isAuthor:true};
    if(req.action==='replies') return {items:[reply],page:1,pages:1,total:1};
    if(req.action==='report') reported=true;
    return {ok:true,page:1};
  });
  assert.match(文本((await 页.刷()).内容),/使用后即可写评价/);
  assert.equal(页.钮('写评价'),undefined);
  页.点('去使用');
  assert.deepEqual(页.定位,['focus','scroll']);
  assert.equal(页.调用.length,1);
  const 赞 = () => 页.找(x=>x.props.className==='bp-rv-like');
  assert.equal(赞().props['aria-pressed'],false);
  assert.equal(文本(赞()),'赞');
  assert.doesNotMatch(文本(页.画().内容),/推荐|有帮助|没帮助/);
  await 赞().props.onClick(); await 页.刷();
  assert.equal(赞().props['aria-pressed'],true);
  assert.equal(赞().props['aria-label'],'取消点赞 · 1 赞');
  await 赞().props.onClick(); await 页.刷();
  assert.deepEqual(页.调用.filter(x=>x.action==='vote').map(x=>x.vote),[1,0]);
  assert.equal(赞().props['aria-pressed'],false);
  页.点('回复'); 页.改('textarea','后续会补示例'); await 页.提交();
  assert.match(文本((await 页.刷()).内容),/作品作者.*后续会补示例/);
  页.点('举报'); await 页.提交();
  assert.match(文本((await 页.刷()).内容),/已举报/);
  页.找(x=>x.props['aria-label']==='评价范围').props.onChange({target:{value:'recent'}});
  await 页.刷(); assert.equal(页.调用.at(-1).period,'recent');
  页.点('下一页 →'); await 页.刷(); assert.equal(页.调用.at(-1).page,2);
});

test('读取失败可重试，作者不能自评，隐藏内容仅提供合适的管理动作',async () => {
  let 第一次=true;
  const 页=页面('node',req=>{
    if (第一次) { 第一次=false; throw Error('网络错误'); }
    if (req.action==='list') return 目录(req.filter==='reported'?[{...一条,hidden:true}]:[],{isAuthor:true,operator:true,reportedCount:1});
    return {ok:true};
  });
  const 错=文本((await 页.刷()).内容);
  assert.match(错,/网络错误/); assert.doesNotMatch(错,/暂无评价/);
  页.点('重试'); await 页.刷();
  assert.equal(页.钮('写评价'),undefined);
  assert.equal(页.钮('去使用'),undefined);
  assert.match(文本(页.画().内容),/还没有人评价你的作品/);
  页.点('举报与隐藏（1）'); await 页.刷();
  assert.equal(页.钮('回复'),undefined);
  页.点('恢复显示'); await 页.提交();
  assert.equal(页.调用.at(-1).decision,'restore');
  const 我的=页面('blueprint',() => 目录([],{mine:{...一条,mine:true,hidden:true}}));
  assert.match(文本((await 我的.刷()).内容),/你的评价已隐藏.*很方便/);
  assert.equal(我的.钮('修改我的评价'),undefined);
  assert(我的.钮('删除'));
});

function 模拟视口(t) {
  const 回执=[],刷新=[],监听=new Set();
  const 旧观察=globalThis.IntersectionObserver,旧互动=globalThis.__blueprintInteractions;
  globalThis.IntersectionObserver=class {
    constructor(fn) { this.fn=fn; }
    observe() { 监听.add(this.fn); }
    disconnect() { 监听.delete(this.fn); }
  };
  globalThis.__blueprintInteractions={read:项=>回执.push(项.through),refresh:()=>刷新.push(true)};
  t.after(()=>{
    if (旧观察) globalThis.IntersectionObserver=旧观察; else delete globalThis.IntersectionObserver;
    if (旧互动) globalThis.__blueprintInteractions=旧互动; else delete globalThis.__blueprintInteractions;
  });
  return {回执,刷新,显示:(量=1)=>{ for(const fn of 监听) fn([{isIntersecting:量>0,intersectionRatio:量}]); }};
}
const 新评价 = {kind:'blueprint',id:'craft',reviewId:一条.id,through:7};
const 新回复 = {...新评价,kind:'node',replyId:'reply'};

test('互动打开目标评价所在页，定位到回复后才发送菜单点击时的回执，点赞刷新保留页码',async t=>{
  const {回执,显示}=模拟视口(t);
  const 页=页面('node',req=>{
    if(req.action==='list') return 目录([{...一条,replyCount:12}],{page:3,pages:5,activity:{...新回复,through:9}});
    if(req.action==='replies') return {items:[{...一条,id:'reply',text:'更新完成'}],page:2,pages:2,total:12};
    return {ok:true};
  },新回复);
  await 页.刷();
  assert.equal(页.调用[0].focusReviewId,一条.id);
  assert.equal(页.调用[1].reviewId,一条.id);
  assert.equal(页.调用[1].focusReplyId,'reply');
  显示();
  assert.deepEqual(回执,[]);
  await 页.刷();
  assert.deepEqual(页.定位,['focus','更新完成']);
  显示(.05);
  assert.deepEqual(回执,[]);
  显示(); 显示();
  assert.deepEqual(回执,[7]);
  await 页.找(x=>x.props.className==='bp-rv-like').props.onClick(); await 页.刷();
  assert.equal(页.调用.at(-1).page,3);
  assert(!页.调用.at(-1).focusReviewId);
  assert.deepEqual(页.定位,['focus','更新完成']);
});

test('直接浏览不抢焦点，后台页面不读，切回页面看到具体评价才读',async t=>{
  const {回执,显示}=模拟视口(t);
  const 页=页面('blueprint',()=>目录([一条],{activity:新评价}));
  页.文档.hidden=true;
  await 页.刷(); 显示();
  assert.deepEqual(回执,[]);
  assert.deepEqual(页.定位,[]);
  页.文档.hidden=false;
  页.文档.dispatchEvent(new Event('visibilitychange'));
  显示();
  assert.deepEqual(回执,[7]);
});

test('回复仍收起或加载失败时不代读，重试成功后直接浏览保持原滚动位置',async t=>{
  const {回执,显示}=模拟视口(t);
  let 失败=true;
  const 页=页面('node',req=>{
    if (req.action==='list') return 目录([{...一条,replyCount:1}],{activity:新回复});
    if (失败) throw Error('请重试');
    return {items:[{...一条,id:'reply'}],page:1,pages:1,total:1};
  });
  await 页.刷(); 显示();
  assert.equal(页.调用.length,1);
  页.点('1 条回复'); await 页.刷(); 显示();
  assert.deepEqual(回执,[]);
  失败=false;
  页.点('重试'); await 页.刷(); 显示();
  assert.deepEqual(回执,[7]);
  assert.deepEqual(页.定位,[]);
});

test('加载失败可重试，目标已删除只刷新互动列表，其他作品不受影响',async t=>{
  const {回执,显示,刷新}=模拟视口(t);
  let 失败=true;
  const 页=页面('blueprint',()=>{
    if (失败) throw Error('网络错误');
    return 目录([{...一条,id:'other'}]);
  },新评价);
  await 页.刷(); 显示();
  assert.deepEqual(刷新,[]);
  失败=false;
  页.点('重试'); await 页.刷(); 显示();
  assert.equal(页.调用.at(-1).focusReviewId,一条.id);
  assert.deepEqual(刷新,[true]);
  const 其他=页面('node',()=>目录([一条]),新评价);
  await 其他.刷(); 显示();
  assert.equal(其他.调用[0].focusReviewId,undefined);
  assert.deepEqual(回执,[]);
});
