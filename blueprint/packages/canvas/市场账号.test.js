import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const 源 = readFileSync(new URL('./市场账号.js',import.meta.url),'utf8');
const 等待 = () => new Promise(resolve=>setImmediate(resolve));
const 当前 = {id:'bp-0123456789abcdef0123',name:'子明',bio:'简介',avatar:''};
const 其他 = {id:'bp-9876543210abcdef0123',name:'另一账号'};
const 文本 = 项 => typeof 项 === 'string' ? 项 : 项?.props?.['aria-hidden'] ? '' : (项?.children || []).map(文本).join('');
const 展开 = 项 => !项?.children ? [] : [项,...项.children.flatMap(展开)];

// 只运行组件逻辑，存储、剪贴板、宿主与商店都使用内存替身。
function 环境(回应,补充={}) {
  const 调用=[],事件=[],hooks=[],window=new EventTarget();
  let 位=0;
  const React = {
    useState(v){ const i=位++; if (!(i in hooks)) hooks[i]=v; return [hooks[i],值=>{hooks[i]=值;}]; },
    useRef(current){return hooks[位++] ??= {current};},
    useLayoutEffect(){},useEffect(fn){const i=位++; if (!(i in hooks)) hooks[i]=fn();}
  };
  const h = (type,props,...children) => {
    if (typeof type==='function') return type(props);
    if (props?.ref) props.ref.current={isConnected:true,hidePopover:()=>事件.push('收起')};
    return {type,props:props || {},children:children.flat(Infinity)};
  };
  const 组件 = vm.runInNewContext(源+'\n({ 市场账号入口,市场账号设置,市场账号统计,生成市场头像 })',{
    React,h,window,Event,译:(句,参)=>句.replace('{n}',参?.n),地区:()=>'zh-CN',
    市场账号请求:async body=>{调用.push({...body});return 回应(body);},
    crypto:{randomUUID:()=>'random'},localStorage:{setItem:(...args)=>事件.push(args)},
    location:{reload:()=>事件.push('刷新')},navigator:{clipboard:{writeText:码=>事件.push(['复制',码])}},...补充
  });
  function 页面(数据) {
    const 画=()=>{
      位=0;
      return 数据 ? 组件.市场账号设置({数据:{profile:当前,...数据},保存:v=>事件.push(v)})
        : 组件.市场账号入口({导航:(...args)=>事件.push(args)});
    };
    const 找=fn=>展开(画()).find(fn);
    const 钮=字=>找(x=>x.type==='button' && 文本(x)===字);
    const 点=字=>钮(字).props.onClick();
    return {画,找,钮,点,调用,事件,window};
  }
  return {页面,...组件};
}

test('名片中已发布、被收藏与获赞各有去向，只有完整且有新增的 30 天数据才绘制趋势',()=>{
  const {市场账号统计}=环境();
  const 去向=[], 日=Array(30).fill(0);
  const 画=(trend,published=1)=>市场账号统计({stats:{published,favorites:7,likes:9,trend},前往:页=>去向.push(页)});
  assert.equal(画(日,0),null);
  for (const 值 of [日,[1],null,[...日.slice(0,29),-1]]) assert.doesNotMatch(文本(画(值)),/近 30 天/);
  日[2]=1; 日[29]=2;
  const 名片=画(日);
  assert.match(文本(名片),/1已发布7被收藏9获赞近 30 天新增 3 次公开引用/);
  展开(名片).filter(x=>x.type==='button').forEach(x=>x.props.onClick());
  assert.deepEqual(去向,['manage','favoritesReceived','likes','profile']);
});

test('市场账号入口可重试并保留离线身份，外部通知更新资料，个人主页和 Myhub 由顶栏统一进入',async()=>{
  let 次=0;
  const 页=环境(()=>{
    if (!次++) throw new Error('暂不可用');
    return {profile:当前,offline:次===2,stats:{published:3}};
  }).页面();
  页.画(); await 等待();
  await 页.点('重试');
  assert.match(文本(页.画()),/子明.*暂时离线/);
  页.window.dispatchEvent(new Event('blueprint-account-changed')); await 等待();
  assert.match(文本(页.画()),/3已发布/);
  assert.equal(页.钮('我的收藏'),undefined);
  assert.equal(页.钮('发布管理'),undefined);
  assert.ok(页.钮('账号设置'));
  页.window.dispatchEvent(new Event('blueprint-edit-profile')); await 等待();
  assert(页.找(x=>x.type==='dialog'));
});

test('编辑昵称只按需调用 dsh，保存绑定原身份，运营账号无法生成恢复码',async()=>{
  const 页=环境(req=>req.action==='dsh'?{name:' 宿主昵称 '}:{profile:当前}).页面({recoverable:false});
  assert.equal(页.钮('生成恢复码'),undefined);
  assert.deepEqual(页.调用,[]);
  await 页.点('使用 dsh 昵称');
  页.找(x=>x.type==='textarea').props.onChange({target:{value:' 新简介 '}});
  页.找(x=>x.type==='form').props.onSubmit({preventDefault(){}});
  await 等待();
  assert.deepEqual(页.调用,[{action:'dsh'},{action:'saveProfile',name:'宿主昵称',bio:'新简介',avatar:'',expectedId:当前.id}]);
});

test('更换恢复码先警示，确认前不请求，重复点击仅生成一次，返回后不保留恢复码',async()=>{
  const 页=环境(()=>({code:'sample-code'})).页面({recovery:true});
  页.点('更换恢复码');
  assert.match(文本(页.画()),/原恢复码立即失效/);
  assert.deepEqual(页.调用,[]);
  const 生成=页.钮('生成恢复码').props.onClick;
  await Promise.all([生成(),生成()]);
  assert.deepEqual(页.调用,[{action:'createRecovery',expectedId:当前.id}]);
  await 页.点('复制恢复码');
  assert.deepEqual(页.事件,[['复制','sample-code']]);
  页.点('我已保存');
  assert.equal(页.找(x=>x.props.value==='sample-code'),undefined);
});

for (const 来源 of ['本机','恢复码']) test(来源+'切换需核对身份，跨页通知不写入账号和恢复码',async()=>{
  const 页=环境(req=>req.action==='devices'?{profiles:[当前,其他]}:{profile:其他}).页面({});
  await 页.点('切换账号');
  assert.doesNotMatch(文本(页.画()),/子明/);
  页.找(x=>x.props.type==='password').props.onChange({target:{value:' sample-code '}});
  if (来源==='本机') 页.点(其他.name+其他.id);
  else {
    await 页.点('核对账号');
    assert.deepEqual(页.调用.at(-1),{action:'recover',expectedId:当前.id,code:'sample-code'});
  }
  assert.match(文本(页.画()),/另一账号.*保留在本机/);
  assert.deepEqual(页.事件,[]);
  await 页.点('确认切换');
  assert.deepEqual(页.调用.at(-1),来源==='本机'?{action:'switch',id:其他.id,expectedId:当前.id}
    :{action:'recover',expectedId:当前.id,code:'sample-code',confirm:true});
  assert.deepEqual(页.事件,[['blueprint-account-switch','random'],'刷新']);
});

test('头像限制格式和体积，居中裁切缩放，WebP 不可用时导出静态 JPEG 并释放位图',async()=>{
  const 记录=[],图={width:512,height:384,close:()=>记录.push('释放')};
  const {生成市场头像}=环境(null,{createImageBitmap:async()=>图,document:{createElement:()=>({
    getContext:()=>({fillRect(){},drawImage:(图,...参数)=>记录.push(参数)}),
    toDataURL:格式=>格式==='image/webp'?'data:image/png;base64,AA==':'data:image/jpeg;base64,AA=='
  })}});
  await assert.rejects(生成市场头像({type:'video/mp4',size:5}),/10 MB/);
  await assert.rejects(生成市场头像({type:'image/png',size:11000000}),/10 MB/);
  assert.equal(await 生成市场头像({type:'image/png',size:100}),'data:image/jpeg;base64,AA==');
  assert.deepEqual(记录,[[64,0,384,384,0,0,160,160],'释放']);
});
