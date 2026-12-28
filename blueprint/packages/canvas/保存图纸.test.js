import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {译} from '../../../viewer/界面语言.js';
import {保存图纸入口} from './保存图纸入口.js';

const h=(type,props,...children)=>({type,props:props || {},children:children.flat(Infinity)});
const 展开=x=>x?.children?[x,...x.children.flatMap(展开)]:[];
const 点击={preventDefault(){}};

test('保存为图纸只提交一次本机请求，不触发发布或新会话',async()=>{
  const 请求=[],消息=[];
  const React={createElement:h,useRef:current=>({current}),useState:v=>[v,()=>{}]};
  const 入口=保存图纸入口({React,项目:'/故事',项目名:'分镜',提示:x=>消息.push(x),
    保存:async 参数=>{请求.push(参数);return {对话条数:6};}});
  const [打开,弹窗]=入口.children;
  let 显示=false;
  弹窗.props.ref.current={showModal(){显示=true;},close(){显示=false;}};
  const [表]=弹窗.children;
  const [名,说明]=表.children.filter(x=>x?.type==='input').map(x=>x.props.ref.current={select(){}});
  await 打开.props.onClick();
  assert.ok(显示);
  assert.equal(名.value,'分镜');
  说明.value=' 用景别传达情绪 ';
  await Promise.all([表.props.onSubmit(点击),表.props.onSubmit(点击)]);
  assert.deepEqual(请求,[{项目:'/故事',动作:'保存文字图纸',名:'分镜',一句:'用景别传达情绪'}]);
  assert.equal(显示,false);
  assert.match(消息[0],/6/);
});

const 发布源码=readFileSync(new URL('../../../viewer/发布管理.js',import.meta.url),'utf8');
async function 发布表单({旧版=false}={}) {
  const hooks=[],请求=[];
  let 位=0;
  const React={
    useRef:current=>hooks[位++]??={current},
    useEffect:fn=>{ if(!hooks[位++]) hooks[位-1]=fn() || true; },
    useState:v=>{
      const i=位++;
      if(!(i in hooks)) hooks[i]=v;
      return [hooks[i],值=>{hooks[i]=typeof 值==='function'?值(hooks[i]):值;}];
    }
  };
  const 状态={history:[],author:'作者',assetId:'story',managementSupported:true,
    ...(旧版?{remoteOnly:true,live:{id:'story',name:'分镜',version:'1.0',summary:'简介'},mediaSupported:true}:{textBlueprints:true})};
  const 管理=runInNewContext(发布源码+'\n作品发布管理',{h,译,版本窗口:'窗口',发布封面选择:'选择',
    编辑图文:async()=>({}),提交图文:async()=>({}),保存发布封面:async()=>{},
    版本请求:async(kind,name,action,参数)=>{
      请求.push({action,参数});
      if(action==='briefing') return {id:'story',hash:'草稿',name,summary:'简介',nodes:[{key:'主创'}],dependencies:[],textCount:4};
      return 状态;
    }});
  const 渲染=()=>{位=0;return 展开(管理({React,会话:{kind:'blueprint',name:'分镜'}}));};
  渲染();
  await new Promise(resolve=>setImmediate(resolve));
  return {渲染,请求,按钮:名=>渲染().find(x=>x.type==='button' && x.children[0]===译(名))};
}

test('分享前确认文字，去重标签，带上核对时的版本指纹',async()=>{
  const {渲染,请求,按钮}=await 发布表单();
  assert.equal(按钮('确认发布').props.disabled,true);
  const 输入=渲染().filter(x=>x.type==='input');
  输入.find(x=>x.props.maxLength===110).props.onChange({target:{value:'动画、短片, 动画'}});
  输入.find(x=>x.props.type==='checkbox').props.onChange({target:{checked:true}});
  assert.ok(!按钮('确认发布').props.disabled);
  await 按钮('确认发布').props.onClick();
  const {参数}=请求.find(x=>x.action==='publish');
  assert.equal(参数.confirmText,true);
  assert.equal(参数.hash,'草稿');
  assert.deepEqual([...参数.tags],['动画','短片']);
});

test('跨设备编辑旧服务的展示资料时不发送新版标签字段',async()=>{
  const {渲染,请求,按钮}=await 发布表单({旧版:true});
  await 按钮('编辑展示资料').props.onClick();
  assert.ok(!渲染().some(x=>x.props.maxLength===110));
  await 按钮('更新展示').props.onClick();
  assert.ok(!('tags' in 请求.find(x=>x.action==='showcase').参数.display));
});
