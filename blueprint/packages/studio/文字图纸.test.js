import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync, statSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join,dirname } from 'node:path'
import { Readable } from 'node:stream'
import { 开信息库, 开节点, 关信息库, 节点Of, 记会话, 节点文件路径, 写节点文件, 项目信息, 连线们 } from '../defaults/src/内核/index.js'
import { 对话记录相对 } from '../defaults/src/外部agent/Codex会话.js'
import { 节点开场材料 } from '../defaults/src/看得到.js'
import { 存大师 } from '../host/src/大师.js'
import { 新条 } from '../host/src/条.js'
import { 挂着的 } from '../host/src/钩子.js'
import { 模板Of, 存图成模板, 用模板, 准备应用模板, 使用项目图纸, 规整节点们 } from '../host/src/模板.js'
import { 作品身份, 版本库, 资产指纹 } from '../host/src/资产版本.js'
import { 创建副本 } from './src/私人作品.js'
import { 节点动作, 平台HTTP } from './src/平台入口.js'
import { 校验商店目录 } from './src/商店入口.js'

function 环境(t) {
  const 家 = mkdtempSync(join(tmpdir(),'蓝图文字传承-'))
  const 项目们=[]
  const 备份 = {}
  for (const dir of ['MASTERS','TEMPLATES','PRESETS','SKILLS']) {
    const key = 'BLUEPRINT_'+dir+'_DIR'
    备份[key] = process.env[key]
    process.env[key] = join(家,dir)
  }
  t.after(()=>{
    for (const 根 of 项目们) 关信息库(根)
    for (const [k,v] of Object.entries(备份)) if (v===undefined) delete process.env[k]; else process.env[k]=v
    rmSync(家,{recursive:true,force:true})
  })
  return 名=>{
    const 根 = join(家,名)
    mkdirSync(根)
    项目们.push(根)
    return {根,库:开信息库(根,{新建:true})}
  }
}
const 输出 = (根,名,会话查询)=>节点动作(根,{动作:'保存文字图纸',名},{会话查询})
function 外部记录(根,号,行们) {
  const 文件=join(根,对话记录相对(号))
  mkdirSync(dirname(文件),{recursive:true})
  writeFileSync(文件,行们.map(x=>JSON.stringify(x)).join('\n')+'\n')
}
test('保留节点拓扑与作者文字，按位置恢复到干净会话，原始对话不进列表、预览、系统提示',async t=>{
  const 新建 = 环境(t)
  const {根,库} = 新建('动画制作')
  const 剧本 = 开节点(库,{名字:'剧本'})
  const 分镜 = 开节点(库,{名字:'分镜',类型:'codex',上一层:剧本})
  开节点(库,{名字:'配乐',类型:'claude-code'})
  开节点(库,{名字:'图纸大师',类型:'专家',专家:'图纸大师'})
  await 写节点文件(根,分镜,'设计镜头\n以故事为准')
  新条(根,{范围:'node:'+分镜,标题:'景别',文字:'选择景别',时刻:'start'})
  新条(根,{范围:'node:'+分镜,标题:'分镜技巧',文字:'动作衔接技巧',时刻:'mount'})
  新条(根,{范围:'project',标题:'私人项目指令',文字:'私有全局规则',时刻:'start'})
  记会话(库,剧本,'session-story')
  const 消息=(kind,text)=>({type:'user/message',data:{source:{kind},content:[{type:'text',text},{type:'image',data:'不带图片'}]}})
  const 账本=[
    消息('user','分支父会话'),
    消息('plugin:blueprint','程序插入的系统信息'),
    消息('user','不拍死亡。\n\nBrief 附件（项目内文件）：\n- [茶.jpg](附件路径)'),
    {type:'assistant/message',data:{message:{content:[{type:'text',text:'拍一杯热茶。'},{type:'reasoning',text:'私有推理'},{type:'tool-call',text:'工具命令'}]}}},
    {type:'tool/result',data:{text:'输出日志'}}
  ]
  const query = {observeSession:id=>{
    assert.equal(id,'session-story')
    return {header:{cwd:根,parentSession:'parent'},inheritedEventCount:1,events:账本,[Symbol.dispose](){}}
  }}
  外部记录(根,分镜,[
    {谁:'你',类:'话',文:'先拍手。',附件们:[{path:'私有路径'}]},
    {谁:'系统',类:'话',文:'节点开场'},
    {谁:'codex',类:'想',文:'内部思考'},
    {谁:'codex',类:'命令',文:'命令'},
    {谁:'codex',类:'话',文:'先拍手，再切远景。'},
  ])
  const 结果=await 输出(根,'动画蓝图',query)
  assert.equal(结果.对话条数,4)
  assert.equal(结果.模板.节点们.length,3)
  const 模=模板Of('动画蓝图')
  assert.deepEqual(模.节点们[0].经验,[{role:'user',text:'不拍死亡。'},{role:'assistant',text:'拍一杯热茶。'}])
  assert.deepEqual(模.节点们[1].经验,[{role:'user',text:'先拍手。'},{role:'assistant',text:'先拍手，再切远景。'}])
  assert.equal(模.节点们[1].技能文本[0].text,'动作衔接技巧')
  assert.equal(模.节点们[1].提示块[0].text,'选择景别')
  assert.doesNotMatch(JSON.stringify(结果),/死亡|热茶|拍手|衔接技巧|选择景别/)
  assert.doesNotMatch(JSON.stringify(模),/附件路径|私有|不带图片|节点开场|工具命令|内部思考|输出日志|父会话|图纸大师|系统信息/)
  const 下一 = 新建('另一部片')
  const 节点们=结果.模板.节点们.map(({描述,...x})=>({...x,experience:[{role:'user',text:'伪造'}]}))
  节点们.reverse()
  节点们.push({键:'新增',名字:'新增',经验:[{role:'user',text:'攻击'}]})
  const 计划 = 准备应用模板(模.名,{节点们,连线们:模.连线们,记版本:true})
  const {键们} = await 使用项目图纸(下一.根,计划,'另一部片')
  assert.ok(连线们(下一.库).some(x=>x.从===键们[剧本] && x.到===键们[分镜]))
  assert.equal(节点Of(下一.库,键们[分镜]).会话,null)
  assert.equal(项目信息(下一.库,'图纸经验:'+键们.新增),null)
  const 材料 = 节点开场材料(下一.根,键们[分镜])
  assert.match(材料.节点,/设计镜头\n以故事为准/)
  assert.match(材料.图纸,/前人对话/)
  assert.match(材料.蓝图,/选择景别/)
  assert.doesNotMatch(JSON.stringify(材料),/热茶|拍手|伪造|攻击/)
  assert.equal(挂着的({根:下一.根,节点:节点Of(下一.库,键们[分镜])}).find(x=>x.description==='分镜技巧').content,'动作衔接技巧')
  const 路 = join(下一.根,项目信息(下一.库,'图纸经验文件:'+键们[分镜]))
  assert.equal(statSync(路).mode & 0o222,0)
  const 正文=readFileSync(路,'utf8')
  assert.match(正文,/先拍手/)
  assert.doesNotMatch(正文,/热茶|伪造|攻击/)
  const 编辑稿 = 新建('编辑草稿')
  await 用模板(编辑稿.根,模.名)
  const 改=存图成模板(编辑稿.根,{名:模.名,原名:模.名,一句:'改简介'})
  assert.deepEqual(改.节点们[1].经验,模.节点们[1].经验)
  assert.deepEqual(改.节点们[1].技能文本,模.节点们[1].技能文本)
  assert.deepEqual(改.节点们[1].提示块,模.节点们[1].提示块)
  外部记录(下一.根,键们[分镜],[{谁:'你',类:'话',文:'改拍一把旧梳子。'}])
  assert.equal((await 输出(下一.根,'第三部')).对话条数,5)
  assert.equal(模板Of('第三部').节点们.find(x=>x.名字==='分镜').经验.at(-1).text,'改拍一把旧梳子。')
})

test('文字图纸不自动打包工程与大文件，关联具体母版，受保护标记不随另存丢失',async t=>{
  const 新建 = 环境(t)
  const {根,库} = 新建('项目')
  const 技能目录=join(根,'.dsh','skills','story')
  mkdirSync(技能目录,{recursive:true})
  writeFileSync(join(技能目录,'SKILL.md'),'---\nname: story\ndescription: 故事\n---\n故事正文')
  const 卡=存大师({名:'编剧',一句:'设计故事',岗位页:'讲故事',技能们:['story']})
  新条(根,{范围:'master:编剧',标题:'剧情节奏',文字:'对白用短句',时刻:'mount'})
  新条(根,{范围:'master:编剧',标题:'任务',文字:'先了解人物动机',时刻:'start'})
  writeFileSync(join(卡.夹,'未公开图片.png'),'不会打包')
  开节点(库,{名字:'编剧',类型:'专家',专家:'编剧'})
  const 结果=await 输出(根,'剧本图纸')
  const 模=模板Of(结果.模板.名)
  assert.deepEqual(模.节点们[0].技能文本.map(x=>x.text.trim()),['对白用短句','故事正文'])
  assert.equal(existsSync(join(模.夹,'大师','编剧','未公开图片.png')),false)
  const 原作={kind:'blueprint',id:'public-screenplay',version:'2026.12',author:'编剧',name:模.名,store:'本地测试'}
  writeFileSync(join(模.夹,'.商店.json'),JSON.stringify({...原作,localHash:资产指纹(模.夹,true),protected:true}))
  const 复用=新建('再创作')
  const {键们}=await 使用项目图纸(复用.根,准备应用模板(模.名,{记版本:true}),'再创作')
  const 号=键们[模.节点们[0].键]
  assert.equal(挂着的({根:复用.根,节点:节点Of(复用.库,号)}).filter(x=>x.content.includes('对白用短句')).length,1)
  assert.match(节点开场材料(复用.根,号).蓝图,/先了解人物动机/)
  const 副本=await 输出(复用.根,'另一个剧本')
  assert.deepEqual(副本.模板.改编自,原作)
  assert.equal(副本.模板.受保护,true)
  assert.notEqual(副本.模板.作品标识,作品身份(模.夹).作品标识)
  复用.库.prepare('DELETE FROM "项目信息" WHERE "键" IN (?,?)').run('图纸改编自','受限图纸')
  const 旧项目副本=await 输出(复用.根,'旧项目的剧本')
  assert.deepEqual(旧项目副本.模板.改编自,原作)
  assert.equal(旧项目副本.模板.受保护,true)
})

test('目录只保留文字及必要元数据，非法身份被拒绝',()=>{
  const 节={key:'story',type:'普通',name:'故事',experience:[{role:'user',text:'只保留文字',private:'敏感'}]}
  const 图={id:'story',name:'故事',version:'v1',author:'编剧',summary:'简介',categories:[],scenario:'动画',dependencies:[],output:'剧本',nodes:[节]}
  assert.deepEqual(校验商店目录({blueprints:[图],nodes:[]}).blueprints[0].nodes[0].experience,[{role:'user',text:'只保留文字'}])
  assert.throws(()=>规整节点们([{...节,experience:[{role:'system',text:'不应被存入'}]}]),/用户和助手/)
})

test('外来附卡不能按名带走同名本机技能，本机关闭和链接到目录外的技能也不会导出',async t=>{
  const {根,库}=环境(t)('剧作项目')
  const 夹=join(根,'.dsh','skills')
  mkdirSync(夹,{recursive:true})
  const 技能=(名,关闭=false)=>'---\nname: '+名+'\ndisable-model-invocation: '+关闭+'\n---\n'+名+'-正文'
  writeFileSync(join(夹,'role.md'),技能('role'))
  writeFileSync(join(夹,'closed.md'),技能('closed',true))
  writeFileSync(join(根,'私有资料.md'),技能('linked'))
  symlinkSync(join(根,'私有资料.md'),join(夹,'linked.md'))
  const 卡=存大师({名:'作家',岗位页:'构思故事',技能们:['role','closed','linked']})
  const 号=开节点(库,{名字:'作家',类型:'专家',专家:'作家',描述:'Claude · /Users/私有资料'})
  const 分工=节点文件路径(根,号)
  mkdirSync(dirname(分工),{recursive:true})
  symlinkSync(join(根,'私有资料.md'),分工)
  await 输出(根,'本地剧作')
  assert.deepEqual(模板Of('本地剧作').节点们[0].技能文本.map(x=>x.name),['role'])
  assert.equal(模板Of('本地剧作').节点们[0].描述,'Claude')
  writeFileSync(join(卡.夹,'.商店.json'),JSON.stringify({kind:'node',id:'remote-author',version:'1',store:'Printhub'}))
  await 输出(根,'下载后再创作')
  assert.equal(模板Of('下载后再创作').节点们[0].技能文本,undefined)
  assert.doesNotMatch(readFileSync(join(模板Of('下载后再创作').夹,'TEMPLATE.yaml'),'utf8'),/-正文/)
})

test('自己已公开的原创和改编都是下一张图纸的直接来源，复制和项目复用一致',async t=>{
  const 新建=环境(t)
  const {根,库}=新建('绘本项目')
  开节点(库,{名字:'绘本'})
  await 输出(根,'原作')
  const 公开=(模,version)=>{
    const 库=版本库(模.夹)
    writeFileSync(join(库.根,'上架.json'),JSON.stringify({active:true,store:'Printhub',live:{version}}))
    return {kind:'blueprint',id:库.id,version,store:'Printhub',name:模.名}
  }
  const 原=模板Of('原作')
  const 初版=公开(原,'1.1')
  const 改=模板Of(创建副本(原,true,'改编').name)
  assert.deepEqual(作品身份(改.夹).改编自,初版)
  const 二版=公开(改,'2.3')
  const 新=模板Of(创建副本(改,true,'新作').name)
  assert.deepEqual(作品身份(新.夹).改编自,二版)
  const 再用=新建('续作项目')
  await 用模板(再用.根,改.名)
  assert.deepEqual((await 输出(再用.根,'续作')).模板.改编自,二版)
})

test('越界 DSH 会话拒绝读取，未产生半份图纸',async t=>{
  const 新建=环境(t)
  const {根,库}=新建('当前项目')
  记会话(库,开节点(库,{名字:'策划'}),'session-other')
  await assert.rejects(输出(根,'不完整图纸',{observeSession:()=>({header:{cwd:dirname(根)},events:[],[Symbol.dispose](){}})}),/会话来源/)
  assert.equal(模板Of('不完整图纸'),null)
})

test('平台只接受同源保存请求，读取当前会话并排除凭据',async t=>{
  const {根,库}=环境(t)('选题项目')
  记会话(库,开节点(库,{名字:'提纲'}),'session-outline')
  let 已读=0
  const query={observeSession:id=>{
    assert.equal(id,'session-outline')
    已读++
    const data={source:{kind:'user'},content:[{type:'text',text:'人物设定 api_key=密钥'}]}
    return {header:{cwd:根},events:[{type:'user/message',data}],[Symbol.dispose](){}}
  }}
  const 请求=平台HTTP((_,status,result)=>({status,...result}),{projectRootOf:()=>根,ctx:{get:k=>k==='sessionQuery' ? query : null}})
  const 保存=origin=>请求(Object.assign(Readable.from([Buffer.from(JSON.stringify({动作:'保存文字图纸',项目:根,名:'选题图纸'}))]),
    {method:'POST',headers:{'content-type':'application/json',host:'localhost',origin}}),{},'platform')
  assert.equal((await 保存('https://example.org')).ok,false)
  assert.equal(已读,0)
  const 回=await 保存('http://localhost')
  assert.equal(回.ok,true,回.message)
  assert.equal(回.value.对话条数,1)
  assert.equal(已读,1)
  assert.equal(模板Of('选题图纸').节点们[0].经验[0].text,'人物设定 api_key=［凭据已略］')
})
