import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir, homedir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { 官方程序, 安装官方CLI } from './src/官方媒体CLI.js'
import { createConnectionManager, connectionHandler } from './src/连接.js'
import { 会员管理, 会员目录 } from './src/会员媒体.js'
import { 媒体目录, 媒体调用 } from '../host/src/媒体工具.js'
import { 平台HTTP } from './src/平台入口.js'
import { 开信息库, 关信息库, 开节点 } from '../defaults/src/index.js'

function fixture() {
  const record = { ns: 'blueprint-media', revision: 0, value: { accounts: {}, connections: {} } }
  const settings = { writable: true, describe: () => [structuredClone(record)], async mutate(ns,[op],revision) {
    assert.equal(ns, record.ns)
    assert.equal(revision, record.revision++)
    assert.equal(op.path[0], 'accounts')
    if (op.op === 'unset') delete record.value.accounts[op.path[1]]
    else record.value.accounts[op.path[1]] = structuredClone(op.value)
  } }
  return { get: key => key === 'settings' ? settings : undefined, record }
}
async function settle(manage, id, action, ceiling) {
  let result = await manage({ id, action, ceiling })
  for (let i = 0; result.phase && i < 300; ++i) {
    await sleep(15)
    result = await manage({ id, action: 'state' })
  }
  assert.equal(result.phase, '')
  assert.equal(result.error, '')
  return result
}
test('会员管理仅接受同源设置操作，拒绝非法渠道与无预算授权，不下载任意程序', async () => {
  const ctx = fixture(), manager = createConnectionManager(ctx)
  const handler = connectionHandler(manager, (_, code, data) => ({ code, data }))
  const request = origin => handler({ method:'POST', headers:{origin,host:'localhost','content-type':'application/json'},
    async *[Symbol.asyncIterator]() { yield Buffer.from('{"id":"kling-cn","action":"state"}') } },{},'/api/connections/membership')
  assert.equal((await request('https://external.example')).code,400)
  assert.equal((await request('http://localhost')).data.value.connected,false)
  await assert.rejects(manager.membership({ id:'../../other',action:'login' }),/未知/)
  await assert.rejects(manager.membership({ id:'jimeng-cn',action:'login',ceiling:-1 }),/正整数/)
  await assert.rejects(安装官方CLI({ ...官方程序('kling-cn'), dir:tmpdir() }, async () => new Response('tampered')),/未安装/)
  assert.deepEqual(会员目录(ctx),[])
})

test('即梦授权需要等待用户确认，取消不会连接，也不泄露设备凭据', async () => {
  const ctx = fixture(), id = 'jimeng-cn'
  const manage = 会员管理(ctx,{ installed:async()=>true, execute: async (_, args, {signal}) => {
    if (args[1] === 'login') return {status:'authorization_required',challenge:{deviceCode:'private-device-code',verificationUriComplete:'https://jimeng.jianying.com/verify'}}
    assert.equal(args[1],'wait')
    return sleep(30000,null,{signal})
  } })
  await manage({id,action:'login',ceiling:5})
  await sleep(10)
  const state = await manage({id,action:'state'})
  assert.match(state.url,/verify/)
  assert.ok(!JSON.stringify(state).includes('private-device-code'))
  await manage({id,action:'cancel'})
  await sleep(10)
  assert.match((await manage({id,action:'state'})).error,/已取消/)
  assert.deepEqual(会员目录(ctx),[])
})

// 使用临时 HOME 下的独立子进程，模拟两家真实 JSON 封装，验证命令行、上下文、回执和产物。
// 任何未约定的调用均失败，不会安装 CLI、启动浏览器或连接供应商。
const kling = [
  "import fs from 'node:fs'",
  "const [cmd,...args]=process.argv.slice(2)",
  "if(!process.env.KLING_HOME || process.env.TEST_PROVIDER_KEY || !args.includes('--quiet')) process.exit(9)",
  "const body=({login:{}, logout:{},account:{membershipType:'VIP',availableRemainCredits:300},",
  "who_am_i:{user:{userId:'kling-user'},availableModels:{text_to_image:{models:[{model:'kling-image',arguments:[{name:'aspect_ratio'}]}]},image_to_video:[{model:'kling-video'}]}},",
  "text_to_image:{generationId:'image-task',creditsConsumed:4}, image_to_video:{generationId:'video-task'},",
  "query_tasks:{status:'COMPLETED',works:[{contentType:'image',url:'https://media.example/kling.png'}]}})[cmd]",
  "if(!body) process.exit(6)",
  "if(cmd==='image_to_video' && !fs.existsSync(args[args.indexOf('--tailImage')+1])) process.exit(4)",
  "fs.appendFileSync('calls.log',cmd+'\\n');console.log(JSON.stringify({ok:true,status:200,body}))"
].join('\n')
const jimeng = [
  '#!/usr/bin/env node',
  "const fs=require('node:fs'), args=process.argv.slice(2), arg=k=>args[args.indexOf(k)+1]",
  "if(arg('--profile')!=='blueprint'||!args.includes('--non-interactive')||!args.includes('--format'))process.exit(9)",
  "const cmd=args.slice(0,2).join(' '), userId=fs.existsSync('changed')?'changed-user':'jimeng-user'",
  "let data=({'auth login':{status:'authorization_required',challenge:{deviceCode:'secret-device',verificationUriComplete:'https://jimeng.jianying.com/test'}},",
  "'auth wait':{status:arg('--device-code')==='secret-device'?'logged_in':'denied'},'auth logout':{},'space use':{},'space current':{userId,kind:'personal'},",
  "'auth account':{userId,vipLevel:'高级',availableCredits:'200'},'model ls':{items:arg('--type')==='video'?[{model:'seedance_2.5',modes:[{name:'first_last_frame'},{name:'t2v'}]}]:[]},",
  "'canvas create':{project:{projectId:arg('--project-id')}},'resource upload':{resourceId:'reference'},'node create':{submission:{state:'accepted',submitId:arg('--submit-id')}},",
  "'operation status':{state:'succeeded',resources:[{resourceId:'clip',state:'succeeded'}]},'resource download':{contentType:'video/mp4'}})[cmd]",
  "if(!data)process.exit(6);fs.appendFileSync('calls.log',cmd+'\\n')",
  "if(cmd==='resource upload'&&!fs.existsSync(arg('--file')))process.exit(5)",
  "if(cmd==='node create'){if(arg('--credit-ceiling')!=='25'){console.log(JSON.stringify({ok:false,creditConfirmation:{minimumCreditCeiling:25},error:{message:'secret-device'}}));process.exit(10)}",
  "if(arg('--ref')!=='res:reference'||arg('--mode')!=='first_last_frame'||!args.includes('--run'))process.exit(8)}",
  "if(cmd==='operation status'&&args[2]!==arg('--project-id'))process.exit(3)",
  "if(cmd==='resource download')fs.writeFileSync(arg('--output'),'sample video')",
  "console.log(JSON.stringify({ok:true,schemaVersion:'2',data}))"
].join('\n')

test('两家 CLI 登录后，内部、Codex、Claude 共享目录与任务；下载重试、限额和账号隔离', {skip:process.platform==='win32'}, async t => {
  const home = await mkdtemp(join(tmpdir(),'blueprint-会员测试-')), old = process.env.HOME
  process.env.HOME = home
  t.after(async () => { process.env.HOME = old; await rm(home,{recursive:true,force:true}) })
  assert.equal(homedir(), home)
  const ctx=fixture(), manage=createConnectionManager(ctx).membership
  const specs = [官方程序('jimeng-cn'),官方程序('kling-cn')]
  for (const spec of specs) {
    await mkdir(spec.dir,{recursive:true})
    await writeFile(spec.path,spec.jimeng ? jimeng : kling,{mode:0o700})
  }
  const [j,k] = await Promise.all(specs.map(spec=>settle(manage,spec.id,'login',25)))
  assert.equal(j.credits,'200')
  assert.equal(k.count,2)
  assert.equal((await settle(manage,k.id,'refresh')).level,'VIP')
  const root = join(home,'动画测试项目')
  await mkdir(root)
  const db=开信息库(root,{新建:true})
  t.after(()=>关信息库(root))
  const ids=['codex','claude-code'].map(类型=>开节点(db,{类型,名字:类型}))
  const http=平台HTTP((_,code,body)=>({code,body}),{projectRootOf:async()=>root,ctx})
  async function external(编号,参数) {
    const data={动作:参数?'媒体调用':'媒体目录',项目:root,编号,参数}
    const result=await http({method:'POST',url:'/studio/api/platform',async *[Symbol.asyncIterator](){yield Buffer.from(JSON.stringify(data))}}, {})
    assert.equal(result.code,200,JSON.stringify(result.body))
    return JSON.parse(result.body.value.文)
  }
  const catalog=await 媒体目录(ctx)
  assert.equal(catalog.services.length,3)
  for(const id of ids)assert.deepEqual((await external(id)).services,catalog.services)
  assert.doesNotMatch(JSON.stringify([ctx.record,catalog]),/secret-device|kling-user|jimeng-user/)
  const image=await external(ids[0],{connection:'member-kling-cn',operation:'image.generate',model:'kling-image',prompt:'海风',name:'海风',options:{aspectRatio:'16:9'}})
  assert.deepEqual(image.usage,{credits:4})
  const query={action:'status',job:image.job}
  let count=0
  t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(url,'https://media.example/kling.png')
    if(!count++)return new Response(null,{status:503})
    return new Response(Buffer.from('89504e470d0a1a0a','hex'),{headers:{'content-type':'image/png'}})
  })
  await assert.rejects(媒体调用(ctx,query,{root}),/重试下载/)
  const result=await external(ids[1],query)
  assert.ok(result.files[0].path.startsWith(join(root,'素材','AI生成')))
  assert.deepEqual(await 媒体调用(ctx,query,{root}),result)
  const file=result.files[0].path
  await 媒体调用(ctx,{connection:'member-kling-cn',operation:'video.generate',model:'kling-video',prompt:'原野',name:'原野',files:[file,file]},{root})
  const args={connection:'member-jimeng-cn',operation:'video.generate',model:'seedance_2.5',prompt:'夕阳',name:'海边夕阳',files:[file]}
  await assert.rejects(媒体调用(ctx,{...args,options:{'credit-ceiling':500}},{root}),/不支持此参数/)
  await assert.rejects(媒体调用(ctx,{...args,files:['../隐私.png']},{root}),/PROJECT_ISOLATION/)
  const task=await 媒体调用(ctx,args,{root})
  assert.equal(task.status,'queued')
  const other = await 媒体调用(ctx,args,{root})
  const [video, same, concurrent] = await Promise.all([task,task,other].map(job =>
    媒体调用(ctx,{action:'status',job:job.job},{root})))
  assert.equal(video.files[0].path,same.files[0].path)
  assert.notEqual(video.files[0].path,concurrent.files[0].path)
  assert.deepEqual(await external(ids[0],{action:'status',job:task.job}),video)
  assert.equal((await readFile(join(specs[0].dir,'calls.log'),'utf8')).split('resource download').length,3)
  assert.equal(await readFile(video.files[0].path,'utf8'),'sample video')
  const receipt=await readFile(join(root,'.blueprint-evidence','media',task.job+'.json'),'utf8')
  assert.doesNotMatch(receipt,/secret-device|https:|credit-token/)
  await settle(manage,j.id,'limit',10)
  await assert.rejects(媒体调用(ctx,args,{root}),error=>/需要 25 积分/.test(error.message)&&!error.message.includes('secret-device'))
  await writeFile(join(specs[0].dir,'changed'),'')
  await assert.rejects(媒体调用(ctx,args,{root}),/账号已变更/)
  const calls = await readFile(join(specs[1].dir,'calls.log'),'utf8')
  assert.equal(calls.split('text_to_image').length,2)
  assert.equal(calls.split('query_tasks').length,3)
  for(const spec of specs)assert.equal((await settle(manage,spec.id,'disconnect')).connected,false)
  assert.deepEqual((await 媒体目录(ctx)).services,[])
  await assert.rejects(媒体调用(ctx,args,{root}),/未配置/)
})
