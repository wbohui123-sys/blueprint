import assert from 'node:assert/strict'
import {test} from 'node:test'
import {创建商店互动} from './商店互动.js'
import {用作品互动,个人作品卡} from '../../../viewer/商店浏览.js'

const 作品 = {kind:'blueprint',id:'sample',name:'同名',isAuthor:true,reviews:1,replies:0,helpful:0,through:5}
const 应答 = value => ({ok:true,json:async()=>({ok:true,value})})
function 模拟(处理) {
  const 窗口 = new EventTarget(), 文档 = new EventTarget(), 计时器 = new Map(), 请求 = []
  窗口.CustomEvent = CustomEvent
  窗口.setTimeout = (fn,ms) => { 计时器.set(fn,ms); return fn }
  窗口.clearTimeout = fn => 计时器.delete(fn)
  const store = 创建商店互动(窗口,文档,async (url,opts) => {
    const body = JSON.parse(opts.body)
    请求.push(body)
    return 处理(body)
  })
  return {窗口,文档,计时器,请求,store}
}

test('市场和作品共用一次请求，隐藏或卸载时不轮询也不发已读，点击只导航',async()=>{
  const {窗口,文档,计时器,请求,store} = 模拟(()=>应答({items:[作品]}))
  文档.hidden = true
  let 次数 = 0
  const 关 = store.subscribe(()=>次数++), 退 = store.subscribe(()=>{})
  assert.equal(请求.length,0)
  文档.hidden = false
  文档.dispatchEvent(new Event('visibilitychange'))
  await store.refresh()
  assert.deepEqual([...计时器.values()],[60000])
  assert.equal(次数,1)
  const 跳转 = []
  窗口.addEventListener('blueprint-open-left-tab',e=>跳转.push(e.detail))
  store.open(作品)
  store.open({...作品,kind:'node'})
  assert.deepEqual(跳转.map(x=>[x.tab,x.作品,x.互动.导航]),[['商店','sample',1],['node-store','sample',2]])
  assert.equal(请求.length,1)
  文档.hidden = true
  文档.dispatchEvent(new Event('visibilitychange'))
  await store.refresh()
  await store.read(作品)
  assert.equal(计时器.size,0)
  assert.deepEqual(请求,[{action:'activity'}])
  关(); 退()
  文档.hidden = false
  窗口.dispatchEvent(new Event('focus'))
  assert.equal(计时器.size,0)
})

test('重复回执只发一次，旧列表迟到不会覆盖新消息，写入失败保留蓝点',async()=>{
  let 返回旧列表, 计数 = 0
  const 新 = {...作品,through:7}
  const {请求,store} = 模拟(body=>{
    if (body.action === 'seen') return 应答({ok:body.through === 5})
    if (++计数 === 2) return new Promise(resolve=>{返回旧列表=resolve})
    return 应答({items:[计数===1 ? 作品 : 新]})
  })
  const 退 = store.subscribe(()=>{})
  await store.refresh()
  const 旧读取 = store.refresh()
  await Promise.all([store.read(作品),store.read(作品)])
  返回旧列表(应答({items:[作品]}))
  await 旧读取
  assert.deepEqual(请求.filter(x=>x.action==='seen'),[{action:'seen',kind:'blueprint',id:'sample',through:5}])
  assert.deepEqual(store.getSnapshot(),[新])
  await store.read(新)
  assert.deepEqual(store.getSnapshot(),[新])
  退()
})

test('个人库按类型和发布或安装编号点亮，副本、同名作品与纯帮助票不亮，蓝点单独打开',t=>{
  const 节点 = {...作品,kind:'node',isAuthor:false,reviews:0,replies:1}
  const 票 = {...节点,id:'vote',replies:0,helpful:1}
  let 打开项, 预览 = 0
  const 旧 = globalThis.__blueprintInteractions
  globalThis.__blueprintInteractions = {getSnapshot:()=>[作品,节点,票],open:项=>打开项=项}
  t.after(()=>{ if (旧) globalThis.__blueprintInteractions=旧; else delete globalThis.__blueprintInteractions })
  const React = {useSyncExternalStore:(_,get)=>get()}
  const 图纸互动 = 用作品互动(React,'blueprint'), 节点互动 = 用作品互动(React,'node')
  assert.equal(图纸互动({名:'同名'}),null)
  assert.equal(图纸互动({发布编号:'sample'}),作品)
  assert.equal(图纸互动({商店编号:'sample'}),null)
  assert.equal(节点互动({发布编号:'sample'}),null)
  assert.equal(节点互动({商店编号:'sample'}),节点)
  assert.equal(节点互动({商店编号:'vote'}),null)
  const h = (type,props,...子)=>({type,props,子})
  const 找 = (树,名)=>树?.props?.className === 名 ? 树 : 树?.子?.flat().map(子=>找(子,名)).find(Boolean)
  const 参数 = {名:'同名',互动:作品,打开:()=>预览++}
  const 卡 = 个人作品卡(h,参数)
  找(卡,'bp-library-unread').props.onClick({currentTarget:{}})
  assert.equal(打开项,作品)
  assert.equal(预览,0)
  找(卡,'bp-market-open').props.onClick()
  assert.equal(预览,1)
  assert.equal(找(个人作品卡(h,{...参数,恢复:()=>{}}),'bp-library-unread'),undefined)
})
