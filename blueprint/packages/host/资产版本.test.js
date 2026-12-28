import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { parse } from 'yaml'
import { 存快照, 版本库, 资产指纹, 版本列表, 历史源, 版本预览, 版本变化摘要, 版本有修改, 卡片公开状态, 命名版本,
  关联版本项目, 根据版本标识查找, 恢复快照, 改副本名 } from './src/资产版本.js'
import { 图纸节点配对 } from './src/历史内容.js'

const 写 = (夹,文件,内容) => writeFileSync(join(夹,文件),typeof 内容 === 'string' ? 内容 : JSON.stringify(内容))
const 读 = (夹,文件) => readFileSync(join(夹,文件),'utf8')
const 写节点 = (项,role,附加={}) => 写(项.夹,'MASTER.md','---\n'+JSON.stringify({name:项.名,...附加})+'\n---\n'+role+'\n')
function 工作区(t,名='文字编辑') {
  const 根 = mkdtempSync(join(tmpdir(),'blueprint-local-versions-'))
  t.after(()=>rmSync(根,{recursive:true,force:true}))
  const 资产 = {名,夹:join(根,名)}
  mkdirSync(资产.夹)
  return 资产
}
function 建插槽(项,正文) {
  const 夹 = join(项.夹,'框架','轮前','research')
  mkdirSync(夹,{recursive:true})
  const 插件 = {name:'research',title:'资料补充',protocol:1,version:1,hooks:[{when:'tactic',text:'正文.md'}]}
  写(夹,'PLUGIN.md','---\n'+JSON.stringify(插件)+'\n---\n')
  写(夹,'正文.md',正文)
}
test('自动保留一段编辑的起点，旧版兼容，命名和项目关联跨月保留', t=>{
  const 项 = 工作区(t)
  let 时间 = 1797012345678
  t.mock.method(Date,'now',()=>时间)
  const 自动 = () => 存快照(项.夹,null,null,{auto:true})
  写节点(项,'起点')
  const 起点 = 自动()
  for (let i=0;i<15;i++) { 时间+=1_000; 写节点(项,'修改'+i); assert.equal(自动(),起点) }
  assert.equal(版本预览(项,起点,false).role,'起点')
  时间 += 300_001
  const 下一段 = 自动()
  assert.notEqual(下一段,起点)
  const 名称 = 命名版本(项,'current','第一次跑通')
  assert.equal(名称,下一段)
  assert.equal(命名版本(项,起点,'临时'),起点)
  assert.equal(命名版本(项,起点,''),起点)
  写节点(项,'第一次被项目引用')
  const 关联 = 关联版本项目(项,'标题工作流')
  assert.deepEqual(关联版本项目(项,'编辑工作流'),关联)
  for (let i=0;i<48;i++) { 时间+=4*3_600_000; 写节点(项,'改写'+i); 自动() }
  时间+=32*86_400_000
  写节点(项,'下个月')
  自动()
  const {history} = 版本列表(项,false)
  assert.ok(history.length < 40)
  assert.equal(history.find(x=>x.key===名称).label,'第一次跑通')
  assert.deepEqual(history.find(x=>x.key===关联.key).projects,['标题工作流','编辑工作流'])
  assert.equal(版本预览(项,关联.key,false).role,'第一次被项目引用')
  assert.ok(history.some(x=>x.summary.includes('岗位职责')))
  const 改名 = {名:'新名字',夹:join(项.夹,'..','新名字')}
  renameSync(项.夹,改名.夹)
  改副本名(改名.夹,改名.名)
  assert.equal(根据版本标识查找(new Map([[改名.名,改名]]),关联.id),改名)
  恢复快照(改名,历史源(改名,关联.key),false)
  assert.equal(版本列表(改名,false).current.name,改名.名)
  assert.equal(版本列表(改名,false).history[0].restoredFrom,关联.key)
})
test('岗位、技能、模型、文字插槽可单独恢复，恢复前保留当前稿和来源保护',t=>{
  const 项 = 工作区(t)
  写节点(项,'旧职责',{skills:['旧技能'],model:{provider:'old',model:'draft'}})
  建插槽(项,'旧插槽')
  const key = 存快照(项.夹), 路 = 历史源(项,key)
  写(项.夹,'.商店.json',{protected:true,id:'original'})
  写节点(项,'新职责',{skills:['保留技能'],model:{provider:'new',model:'write'}})
  建插槽(项,'新插槽')
  const 旧 = 版本预览(项,key,false)
  const 最新 = () => 版本预览(项,'current',false)
  assert.equal(旧.slots[0].text,'旧插槽')
  恢复快照(项,路,false,{field:'role'})
  assert.equal(最新().role,'旧职责')
  assert.deepEqual(最新().skills,['保留技能'])
  assert.equal(最新().slots[0].text,'新插槽')
  const 恢复前 = 版本列表(项,false).history[1].key
  恢复快照(项,路,false,{slotKey:旧.slots[0].key})
  assert.equal(最新().slots[0].text,'旧插槽')
  assert.equal(最新().model.provider,'new')
  恢复快照(项,路,false,{field:'model'})
  assert.equal(最新().model.provider,'old')
  恢复快照(项,路,false)
  assert.equal(JSON.parse(读(项.夹,'.商店.json')).protected,true)
  恢复快照(项,历史源(项,恢复前),false)
  assert.equal(最新().role,'新职责')
  assert.equal(最新().slots[0].text,'新插槽')
  const hash = 资产指纹(项.夹)
  assert.throws(()=>恢复快照(项,路,false,{slotKey:'../../MASTER.md'}),/插槽/)
  assert.equal(资产指纹(项.夹),hash)
})
test('图纸按稳定身份恢复单个位置，保留新布局、连线、共用节点和其他变更',t=>{
  const 图 = 工作区(t,'团队图纸')
  const 卡 = {名:'美术',夹:join(图.夹,'大师','美术')}
  mkdirSync(卡.夹,{recursive:true})
  写节点(卡,'旧职责')
  建插槽(卡,'缩略图示例')
  const 目标 = {key:'old',stableId:randomUUID(),name:'绘图',type:'专家',master:'美术',description:'旧分工',offset:{x:5,y:5}}
  const 另 = {...目标,key:'other',stableId:randomUUID(),name:'设计',after:'old'}
  写(图.夹,'TEMPLATE.yaml',{name:图.名,nodes:[目标,另]})
  const key = 存快照(图.夹)
  写节点(卡,'新职责')
  const nodes = [{...目标,key:'new',offset:{x:99,y:4},description:'新分工'},{...另,after:'new',description:'请保留'}]
  const links = [{from:'new',to:'other'}]
  写(图.夹,'TEMPLATE.yaml',{name:图.名,direction:'vertical',nodes,links})
  const 旧 = 版本预览(图,key,true)
  assert.equal(旧.nodes[0].card.slots[0].text,'缩略图示例')
  assert.deepEqual(旧.links,[{from:'old',to:'other'}])
  assert.ok(版本变化摘要(旧,版本预览(图,'current',true)).some(x=>x.includes('布局')))
  assert.throws(()=>恢复快照(图,历史源(图,key),true,{nodeKey:'old',targetKey:'other'}),/对应节点已变化/)
  恢复快照(图,历史源(图,key),true,{nodeKey:'old'})
  const 新 = 版本预览(图,'current',true)
  assert.deepEqual(新.links,links)
  assert.equal(新.nodes[0].description,'旧分工')
  assert.equal(新.nodes[0].card.role,'旧职责')
  assert.deepEqual(新.nodes[0].offset,{x:99,y:4})
  assert.equal(新.nodes[1].description,'请保留')
  assert.equal(新.nodes[1].card.role,'新职责')
  assert.equal(parse(读(图.夹,'TEMPLATE.yaml')).direction,'vertical')
  assert.throws(()=>恢复快照(图,历史源(图,key),true,{nodeKey:'missing'}),/找不到/)
})
test('单节点恢复同步对话、提示块和技能正文，旧版没有的文字一并撤回',t=>{
  const 图 = 工作区(t,'文字图纸')
  const 导演 = {key:'director',name:'导演'}, 剪辑 = {key:'editor',name:'剪辑'}
  const 原文 = {experience:[{role:'user',text:'保留长镜头'}],promptBlocks:[{name:'风格',text:'克制'}],skillTexts:[{name:'camera',text:'固定机位'}]}
  const 新文 = {经验:[{role:'assistant',text:'改用短镜头'}],提示块:[{name:'风格',text:'活泼'}],技能文本:[{name:'camera',text:'跟拍'}]}
  const 写图 = nodes => 写(图.夹,'TEMPLATE.yaml',{name:图.名,nodes})
  const 读节点 = () => parse(读(图.夹,'TEMPLATE.yaml')).nodes
  写图([{...导演,...原文},剪辑])
  const key = 存快照(图.夹), 旧 = 版本预览(图,key,true)
  assert.ok(!JSON.stringify(旧).includes('保留长镜头'))
  写图([{...导演,...新文},{...剪辑,...原文}])
  恢复快照(图,历史源(图,key),true,{nodeKey:导演.key})
  assert.deepEqual(读节点(),[{...导演,...原文},{...剪辑,...原文}])
  assert.deepEqual(版本变化摘要(旧,版本预览(图,'current',true)),['修改「剪辑」'])
  恢复快照(图,历史源(图,key),true,{nodeKey:剪辑.key})
  assert.deepEqual(读节点(),[{...导演,...原文},剪辑])
  assert.deepEqual(版本变化摘要(旧,版本预览(图,'current',true)),[])
})
test('旧图纸初次保存换编号时按唯一名称匹配，排列变化不会误报整张新增或连线变化',()=>{
  const 旧 = {nodes:[
    {key:'root',name:'策划'},{key:'artist',name:'美术',after:'root'},{key:'qa',name:'试玩',after:'root'},
  ],links:[{from:'root',to:'artist'},{from:'root',to:'qa'}]}
  const 新 = {nodes:[
    {key:'fresh-root',name:'策划',stableId:randomUUID()},
    {key:'qa',name:'试玩',after:'fresh-root'},
    {key:'fresh-artist',name:'美术',after:'fresh-root',stableId:randomUUID()},
  ],links:[{from:'fresh-root',to:'qa'},{from:'fresh-root',to:'fresh-artist'}]}
  assert.deepEqual(图纸节点配对(旧,新),new Map([['root','fresh-root'],['artist','fresh-artist'],['qa','qa']]))
  assert.deepEqual(版本变化摘要(旧,新),[])
  新.nodes[2].description = '准备角色造型'
  assert.deepEqual(版本变化摘要(旧,新),['修改「美术」'])
  新.links[0].from = 'fresh-artist'
  assert.deepEqual(版本变化摘要(旧,新),['修改「美术」','调整了节点连接'])
})
test('稳定标识优先匹配，旧编号只有同名时才能回退，重复名称与标识冲突不自动配对',()=>{
  const stableId = randomUUID()
  const 旧 = {nodes:[
    {key:'owner',name:'策划',stableId},
    {key:'art',name:'原画'},
    {key:'first',name:'校对'},{key:'second',name:'校对'},
    {key:'dev',name:'程序',stableId:randomUUID()},
    {key:'test',name:'测试'},
  ],links:[]}
  const 新 = {nodes:[
    {key:'owner',name:'策划'},{key:'new-owner',name:'主策',stableId},
    {key:'art',name:'配音'},
    {key:'first',name:'校对',stableId:randomUUID()},{key:'third',name:'校对'},
    {key:'dev',name:'程序',stableId:randomUUID()},
    {key:'test-one',name:'测试'},{key:'test-two',name:'测试'},
  ],links:[]}
  assert.deepEqual(图纸节点配对(旧,新),new Map([['owner','new-owner'],['first','first']]))
  assert.deepEqual(图纸节点配对(新,旧),new Map([['new-owner','owner'],['first','first']]))
  assert.deepEqual(版本变化摘要(旧,新),['新增6 个节点','删除4 个节点','修改「主策」'])
})
test('旧图纸单节点恢复按同一规则配对，无法识别或旧界面选中的位置不一致时保留原稿',t=>{
  const 图 = 工作区(t,'旧图纸')
  const 写图 = nodes => 写(图.夹,'TEMPLATE.yaml',{name:图.名,nodes})
  写图([{key:'old',name:'导演',description:'旧稿'}])
  const 路 = 历史源(图,存快照(图.夹))
  const 现 = {key:'new',name:'导演',stableId:randomUUID(),description:'新稿'}
  写图([现])
  const 恢复 = targetKey=>恢复快照(图,路,true,{nodeKey:'old',targetKey})
  assert.throws(()=>恢复('old'),/对应节点已变化/)
  assert.equal(版本预览(图,'current',true).nodes[0].description,'新稿')
  恢复()
  assert.equal(版本预览(图,'current',true).nodes[0].description,'旧稿')
  写图([现])
  恢复('new')
  assert.equal(版本预览(图,'current',true).nodes[0].description,'旧稿')
  写图([现,{...现,key:'another',stableId:randomUUID(),after:'new'}])
  const hash = 资产指纹(图.夹)
  assert.throws(()=>恢复('new'),/无法确定对应的节点/)
  assert.equal(资产指纹(图.夹),hash)
})
test('旧历史兼容、已上架和待审隔离，隐藏字段和改名不触发更新',t=>{
  const 项 = 工作区(t)
  写节点(项,'公开文本')
  const 库 = 版本库(项.夹), oldKey = '历史-1787000000000-'+资产指纹(项.夹)
  cpSync(项.夹,join(库.根,oldKey),{recursive:true,filter:路=>!路.endsWith('.版本标识')})
  const revision = randomUUID(), pendingRevision = randomUUID()
  const 状态 = {active:true,live:{version:'1.0'},history:[{revision,version:'1.0',date:'2026-11-01'}]}
  存快照(项.夹,'发布-'+revision)
  写(库.根,'上架.json',状态)
  改副本名(项.夹,'另一个名字')
  写(项.夹,'.商店.json',{custom:true})
  assert.equal(版本有修改(项.夹),false)
  写节点(项,'新文本')
  assert.equal(卡片公开状态(项.夹).有未发布修改,true)
  存快照(项.夹,'发布-'+pendingRevision)
  写(库.根,'上架.json',{...状态,pending:true,pendingRevision})
  assert.equal(版本有修改(项.夹),false)
  const {history} = 版本列表(项,false)
  assert.equal(history.length,2)
  assert.ok(history.some(x=>x.version==='1.0'))
  assert.equal(版本预览(项,oldKey,false).role,'公开文本')
  assert.throws(()=>历史源(项,'发布-'+pendingRevision),/不存在/)
  assert.throws(()=>历史源(项,'../'),/不存在/)
  写(库.根,'上架.json',{history:状态.history,active:false})
  assert.equal(卡片公开状态(项.夹).已下架,true)
  写节点({...项,夹:join(库.根,oldKey)},'外部变更')
  assert.throws(()=>历史源(项,oldKey),/变化/)
  if (process.platform !== 'win32') {
    symlinkSync(库.根,join(项.夹,'非法引用'),'dir')
    assert.throws(()=>存快照(项.夹),/链接/)
    assert.ok(existsSync(项.夹))
  }
})
