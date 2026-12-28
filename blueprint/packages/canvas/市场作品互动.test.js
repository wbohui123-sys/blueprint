import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {译} from '../../../viewer/界面语言.js';

const 源 = readFileSync(new URL('../../../viewer/商店浏览.js',import.meta.url),'utf8')
  .replace(/^import .*$/gm,'').replace(/^export /gm,'');
const 刷新 = () => new Promise(resolve=>setImmediate(resolve));
const 展开 = 节 => !节?.children ? [] : [节,...节.children.flatMap(展开)];
const 文 = 节 => 节?.children ? 节.children.map(文).join('') : typeof 节==='string' || typeof 节==='number' ? String(节) : '';
const h = (type,props,...children)=>({type,props:props||{},children:children.flat(Infinity)});
const 作者 = 'bp-123456789abcdef01234', 读者='bp-0123456789abcdef0123';
const 条目 = {id:'shared',name:'场景设计',author:'创作者',version:'1.0'};
const 图纸 = {kind:'blueprint',id:'blueprint',name:'三维设计',version:'2.0'};
const 节点 = {kind:'node',id:'node',name:'场景渲染',version:'1.0'};
const 互动 = (kind,改={})=>({kind,id:条目.id,authorId:作者,likes:2,liked:false,mine:false,
  adoptedBy:kind==='node'?[图纸]:[],sources:kind==='blueprint'?[节点]:[],...改});

function 样本(kind,接口,本机=body=>body) {
  const hooks=[],请求=[],跳转=[],window=new EventTarget();
  for (const 事件 of ['blueprint-market-profile','blueprint-open-left-tab'])
    window.addEventListener(事件,e=>跳转.push({...e.detail}));
  let 位;
  const React={
    useRef(current){return hooks[位++] ??= {current};},
    useState(value){
      const i=位++;
      if (!(i in hooks)) hooks[i]=typeof value==='function'?value():value;
      return [hooks[i],next=>{hooks[i]=typeof next==='function'?next(hooks[i]):next;}];
    },
    useEffect(执行,依赖) {
      const i=位++,旧=hooks[i];
      if (!旧 || 依赖.some((值,k)=>旧.依赖[k]!==值)) {
        旧?.结束?.();
        hooks[i]={依赖,结束:执行()};
      }
    }
  };
  const 浏览=vm.runInNewContext(源+'\n({ 用商店收藏, 市场作品卡, 市场作品详情, use作品书架, 通知收藏变化 })',{
    window,CustomEvent,译,AbortSignal,fetch:async(url,options)=>{
      assert.ok(['/studio/api/store/account','/studio/api/store'].includes(url));
      const body=options.body ? JSON.parse(options.body) : {action:'catalog'};
      请求.push(body);
      const value=await 接口(body);
      return {ok:true,json:async()=>({ok:true,value})};
    }
  });
  const 收藏请求=body=>{请求.push({...body});return 本机(body);};
  const 画=(联机=true)=>{
    位=0;
    const 收藏=浏览.用商店收藏(React,kind,收藏请求,()=>{},联机);
    const 卡=浏览.市场作品卡(h,{条目,收藏});
    const 详情=浏览.市场作品详情(h,{条目,收藏,类型:kind,图名:'结构',图库:{图片:[]},规格:[],评价:{锚点:'用户评价'}});
    const 找=(名,根=详情)=>展开(根).find(x=>x.props.className===名);
    return {收藏,详情,卡,找,赞:找('bp-sheet-like'),署名:找('bp-market-author')};
  };
  const 书架=()=>{
    位=0;
    return 浏览.use作品书架(React,h,kind,[],'favorites');
  };
  return {请求,跳转,画,书架,通知:浏览.通知收藏变化};
}

test('工作区先打开、收藏后确认，旧书架慢到不覆盖新数据，取消收藏也立即更新',async()=>{
  const 初读=Promise.withResolvers();
  let 已收=true;
  const f=样本('blueprint',req=>{
    if (req.action==='catalog') return {blueprints:[条目]};
    if (req.action==='favorite') { 已收=req.favorite; return req; }
    if (!req.localOnly) return 初读.promise;
    return {viewerId:读者,folders:[],favorites:已收?[{id:条目.id,folders:['default']}]:[]};
  });
  assert.equal(f.书架().rows.length,0);
  const 收藏={id:条目.id,favorite:true,viewerId:读者};
  f.通知({...收藏,kind:'node'});
  assert.equal(f.请求.length,1);
  f.通知({...收藏,kind:'blueprint'});
  await 刷新();
  assert.equal(f.请求[1].expectedId,读者);
  assert.equal(f.书架().rows[0].显示名,条目.name);
  初读.resolve({folders:[],favorites:[]}); await 刷新();
  const 架=f.书架();
  架.星(架.rows[0]).onClick();
  await 展开(f.书架().夹栏).find(x=>文(x)==='取消收藏').props.onClick();
  await 刷新();
  assert.equal(f.书架().rows.length,0);
  assert.deepEqual(f.请求.map(x=>x.action),['library','library','catalog','favorite','library']);
});

test('旧收藏夹请求不替换后选作品，点完成后迟到的写入不能重新打开对话框',async()=>{
  const 初读=Promise.withResolvers(),写入=Promise.withResolvers();
  const 库=id=>({folders:[{key:'story',name:'故事'}],favorites:[{id,folders:['default']}]});
  const f=样本('node',null,req=>req.action==='folder' ? 写入.promise :
    f.请求.length===1 ? 初读.promise : 库(节点.id));
  const 待办=f.画(false).收藏.分组(条目.id);
  await f.画(false).收藏.分组(节点.id);
  初读.resolve(库(条目.id)); await 待办;
  const 面板=()=>f.画(false).收藏.面板(h);
  const 选择=()=>展开(面板()).find(x=>x.props.type==='checkbox' && !x.props.checked);
  const 正在改=选择().props.onChange({target:{checked:true}});
  assert.equal(f.请求.at(-1).id,节点.id);
  assert.equal(选择().props.disabled,true);
  展开(面板()).find(x=>文(x)==='完成').props.onClick();
  写入.resolve(库(节点.id)); await 正在改;
  assert.equal(面板(),null);
});

for (const kind of ['blueprint','node']) test(kind+' 作品与评价独立，点击作者和引用跳转，点赞可撤回且双击不重复提交',async()=>{
  const 另一类=kind==='blueprint'?'node':'blueprint';
  const f=样本(kind,req=>req.action==='social'
    ?{viewerId:读者,items:[互动(kind),互动(另一类,{mine:true})]}
    :{item:互动(kind,{liked:req.liked,likes:req.liked?3:2})});
  f.画(); await 刷新();
  const {卡,详情,找,署名,赞}=f.画();
  assert.match(文(详情),/用户评价/);
  assert.equal(找('bp-market-author',找('bp-market-open',卡)),undefined);
  找('bp-market-author',卡).props.onClick();
  署名.props.onClick();
  const 引用=找('bp-sheet-links').children[0];
  assert.match(文(引用),kind==='blueprint'?/场景渲染v1.0/:/三维设计v2.0/);
  引用.props.onClick();
  assert.deepEqual(f.跳转,[{id:作者},{id:作者},kind==='blueprint'
    ?{tab:'node-store',作品:节点.id,浏览:true}:{tab:'商店',作品:图纸.id,浏览:true}]);
  const 第一次=赞.props.onClick();
  assert(f.画().赞.props.disabled);
  await Promise.all([第一次,赞.props.onClick()]);
  assert.equal(f.画().赞.props['aria-pressed'],true);
  assert.equal(文(f.画().赞),'3');
  await f.画().赞.props.onClick();
  assert.equal(文(f.画().赞),'2');
  const 写={action:'like',kind,id:条目.id,expectedId:读者};
  assert.deepEqual(f.请求,[{action:'social'},{...写,liked:true},{...写,liked:false}]);
  await f.画().收藏.更新(条目.id,true);
  assert.deepEqual(f.请求.at(-1),{action:'favorite',kind,id:条目.id,favorite:true,expectedId:读者});
});

test('自己的点赞只读，未关联账号的作品不按作者名猜测归属',async()=>{
  const f=样本('node',()=>({items:[互动('node',{mine:true,authorId:''})]}));
  f.画(); await 刷新();
  const {详情,收藏,署名,赞}=f.画();
  assert.match(文(详情),/作者 创作者.*2 赞/);
  assert.equal(署名,undefined); assert.equal(赞,undefined);
  await 收藏.点赞(条目.id);
  assert.deepEqual(f.请求,[{action:'social'}]);
});

test('未联网不读互动，旧服务不可用时保留作者文案与原收藏请求格式',async()=>{
  const f=样本('blueprint',()=>{throw new Error('离线');});
  f.画(false);
  assert.deepEqual(f.请求,[]);
  f.画(); await 刷新();
  const {详情,赞,收藏}=f.画();
  assert.equal(赞,undefined);
  assert.match(文(详情),/作者 创作者/); assert.doesNotMatch(文(详情),/离线/);
  await 收藏.更新(条目.id,false);
  assert.deepEqual(f.请求.at(-1),{action:'favorite',kind:'blueprint',id:条目.id,favorite:false});
});

test('点赞失败保留数量，重新打开市场后忽略上次尚未返回的结果',async()=>{
  let 完成,次数=0;
  const f=样本('node',req=>{
    if (req.action==='social') return {items:[互动('node')]};
    if (!次数++) throw new Error('暂时无法点赞');
    return new Promise(resolve=>{完成=resolve;});
  });
  f.画(); await 刷新();
  await f.画().赞.props.onClick();
  assert.equal(文(f.画().赞),'2');
  assert.match(文(f.画().详情),/暂时无法点赞/);
  const 待办=f.画().赞.props.onClick();
  assert.equal(f.画(false).赞,undefined);
  f.画(); await 刷新();
  完成({item:互动('node',{likes:3,liked:true})});
  await 待办;
  assert.equal(文(f.画().赞),'2');
  assert.doesNotMatch(文(f.画().详情),/暂时无法点赞/);
});
