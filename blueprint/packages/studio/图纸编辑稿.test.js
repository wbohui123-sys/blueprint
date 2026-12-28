import { test } from 'node:test'
import assert from 'node:assert/strict'
import { basename, join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { 模板Of, 模板们, 读模板, 删模板, 准备应用模板, 使用项目图纸, 来源图纸 } from '../host/src/模板.js'
import { 存大师, 大师Of } from '../host/src/大师.js'
import { 资产指纹, 存快照, 版本列表, 恢复快照, 历史源, 根据版本标识查找 } from '../host/src/资产版本.js'
import { 开信息库, 关信息库, 开节点, 改节点, 删节点, 节点们, 写节点文件 } from '../defaults/src/内核/index.js'
import { 打开图纸编辑稿, 未完成图纸, 保存图纸编辑稿, 丢弃图纸草稿 } from './src/图纸编辑稿.js'

function 环境(t) {
  const 夹 = mkdtempSync(join(tmpdir(),'图纸编辑隔离验证-'))
  const 们 = new Set()
  const 变量 = { BLUEPRINT_TEMPLATE_DRAFTS_DIR:'草稿',BLUEPRINT_TEMPLATES_DIR:'图纸', BLUEPRINT_MASTERS_DIR:'节点', BLUEPRINT_DATA_HOME:'数据' }
  const 之前 = { ...process.env }
  for (const [key,名] of Object.entries(变量)) process.env[key] = join(夹,名)
  t.after(() => {
    for (const 根 of 们) 关信息库(根)
    for (const key of Object.keys(变量)) if (之前[key] == null) delete process.env[key]; else process.env[key] = 之前[key]
    rmSync(夹,{ recursive:true,force:true })
  })
  const 打开 = (参数 = {}) => 打开图纸编辑稿(参数, 根 => { 们.add(根); 开信息库(根,{新建:true});return { 根 } })
  const 保存 = ({ 根,模板草稿 },选项 = {}) => 保存图纸编辑稿(根, { 动作:'存图成模板',编辑号:模板草稿.编辑号,
    名:模板草稿.原名,原名:模板草稿.原名,一句:模板草稿.一句,自动:true,...选项 })
  const 建项目 = 名 => { const 根 = join(夹,名); 们.add(根); 开信息库(根,{新建:true}); return 根 }
  return { 建项目,打开,保存 }
}

test('空白稿不列入图纸库，未命名和断开的图纸能分别重开，旧窗口不能覆盖',async t => {
  const {打开,保存} = 环境(t)
  const 甲 = await 打开()
  assert.deepEqual(未完成图纸(),[])
  const 库 = 开信息库(甲.根)
  const 头 = 开节点(库,{名字:'主创'})
  assert.ok(保存(甲,{名:'电影草稿'}).仅草稿)
  const 乙 = await 打开()
  assert.notEqual(甲.根,乙.根)
  assert.deepEqual(未完成图纸().map(x=>x.名),['电影草稿'])
  const 重开 = await 打开({草稿键:basename(甲.根)})
  assert.equal(重开.根,甲.根)
  assert.throws(() => 保存(甲),/其他窗口/)
  const 图 = 保存(重开,{名:'电影',自动:false}).模板
  assert.equal(图.名,'电影')
  assert.deepEqual(未完成图纸(),[])
  const 改 = await 打开({名:'电影'})
  const 未连 = 开节点(库,{名字:'特效'})
  const 原始 = 资产指纹(模板Of('电影').夹)
  assert.ok(保存(改).仅草稿)
  assert.equal(资产指纹(模板Of('电影').夹),原始)
  const 接着改 = await 打开({草稿键:未完成图纸()[0].草稿键})
  assert.equal(节点们(库).length,2)
  删节点(库,未连)
  改节点(库,头,{名字:'导演'})
  保存(接着改)
  assert.deepEqual(未完成图纸(),[])
  assert.equal(模板Of('电影').节点们[0].名字,'导演')
  await assert.rejects(打开({草稿键:'../电影'}), /找不到/)
})

test('退出时尚未写回模板的节点文件再次打开后会继续保存，丢弃未完成稿只影响草稿', async t => {
  const {打开,保存} = 环境(t)
  const 新 = await 打开()
  const 库 = 开信息库(新.根)
  const 头 = 开节点(库,{名字:'脚本'})
  保存(新,{名:'写作',自动:false})
  const 改 = await 打开({名:'写作'})
  assert.equal(改.模板草稿.未完成,false)
  await 写节点文件(改.根,头,'未完成的草稿文字')
  const 重开 = await 打开({名:'写作'})
  assert.equal(重开.模板草稿.未完成,true)
  保存(重开)
  assert.equal(模板Of('写作').节点们[0].描述,'未完成的草稿文字')
  删节点(库,头)
  assert.ok(保存(重开).仅草稿)
  const [待删] = 未完成图纸()
  await 打开({草稿键:待删.草稿键})
  assert.throws(() => 丢弃图纸草稿(待删), /已变化/)
  assert.deepEqual(丢弃图纸草稿(未完成图纸()[0]),[])
  const 恢复 = await 打开({名:'写作'})
  assert.equal(节点们(开信息库(恢复.根))[0].名字,'脚本')
  assert.equal(模板Of('写作').节点们[0].描述,'未完成的草稿文字')
})

test('项目关联创建时的原图纸，预览修改留在项目，图纸改名后也能找到来源', async t => {
  const {打开,保存,建项目} = 环境(t)
  const 新 = await 打开()
  const 库 = 开信息库(新.根)
  const 头 = 开节点(库,{名字:'导演'})
  保存(新,{名:'短片',自动:false})
  const 改 = await 打开({名:'短片'})
  const 计划 = 准备应用模板('短片',{记版本:true,节点们:[{键:'N0',名字:'我的导演'}]})
  const 项目 = 建项目('我的短片')
  assert.equal(来源图纸(开信息库(项目)),null)
  await 使用项目图纸(项目,计划,'我的短片')
  const 来源 = 来源图纸(开信息库(项目))
  assert.equal(来源.name,'短片')
  assert.equal(来源图纸(库),null)
  assert.equal(节点们(开信息库(项目))[0].名字,'我的导演')
  const 待创建 = 准备应用模板('短片',{记版本:true})
  改节点(库,头,{名字:'制片人'})
  保存(改)
  await assert.rejects(使用项目图纸(建项目('另一部短片'),待创建,'另一部短片'),/已变化/)
  保存(改,{名:'电影',自动:false})
  const 当前 = 根据版本标识查找(模板们(),来源.id)
  assert.equal(当前.名,'电影')
  assert.deepEqual(版本列表(当前,true).history.find(x=>x.key===来源.key).projects,['我的短片'])
  assert.equal(读模板(历史源(当前,来源.key)).节点们[0].名字,'导演')
  assert.equal(节点们(开信息库(项目))[0].名字,'我的导演')
})

test('恢复到同内容的图纸仍使旧编辑窗口失效，旧项目引用不会被图纸附卡占用', async t => {
  const {打开,保存} = 环境(t)
  存大师({名:'原岗位',岗位页:'随图纸发布的职责'})
  const 新 = await 打开()
  const 头 = 开节点(开信息库(新.根),{名字:'绘制草图',类型:'专家',专家:'原岗位'})
  保存(新,{名:'画册',自动:false})
  const 改 = await 打开({名:'画册'})
  const 模 = 模板Of('画册')
  const key = 存快照(模.夹,null,null,{important:true})
  存大师({原名:'原岗位',名:'现在的岗位',岗位页:'本机新职责'})
  恢复快照(模,历史源(模,key),true)
  改节点(开信息库(改.根),头,{名字:'旧窗口改动'})
  assert.match(保存(改).提示, /已变化/)
  assert.throws(() => 保存(改,{自动:false}), /已变化/)
  const 重开 = await 打开({名:'画册'})
  assert.notEqual(重开.根,改.根)
  const 节 = 节点们(开信息库(重开.根))[0]
  assert.equal(节.名字,'绘制草图')
  assert.equal(大师Of('原岗位').名,'现在的岗位')
  assert.equal(大师Of(节.专家).岗位页,'随图纸发布的职责')
})

test('图纸自动保存合并历史，恢复后打开新画布，旧写入被拦下；副本独立',async t => {
  const {打开,保存} = 环境(t)
  const 新 = await 打开()
  const 头 = 开节点(开信息库(新.根),{名字:'研究'})
  保存(新,{名:'报告',自动:false})
  const 改 = await 打开({名:'报告'})
  const 要改的 = 模板Of('报告')
  const 旧号 = 要改的.节点们[0].稳定标识
  await 写节点文件(改.根,头,'行业研究')
  保存(改)
  await 写节点文件(改.根,头,'数据分析')
  保存(改)
  const 列表 = 版本列表(模板Of('报告'),true)
  assert.equal(列表.history.length,1)
  assert.equal(模板Of('报告').节点们[0].描述,'数据分析')
  恢复快照(要改的,历史源(要改的,列表.history[0].key),true)
  assert.match(保存(改).提示, /已变化/)
  assert.throws(() => 保存(改,{自动:false}), /已变化/)
  const 恢复 = await 打开({名:'报告'})
  assert.notEqual(恢复.根,改.根)
  const 现有 = 节点们(开信息库(恢复.根))[0]
  改节点(开信息库(恢复.根),现有.编号,{名字:'研究分析'})
  保存(恢复)
  assert.equal(模板Of('报告').节点们[0].稳定标识,旧号)
  保存(恢复,{动作:'另存模板副本',副本来源:'报告',名:'另一个版本',自动:false})
  const 副本 = await 打开({名:'另一个版本'})
  assert.equal(副本.根,恢复.根)
  改节点(开信息库(副本.根),现有.编号,{名字:'独立研究'})
  保存(副本)
  assert.equal(模板Of('报告').节点们[0].名字,'研究分析')
  assert.equal(模板Of('另一个版本').节点们[0].名字,'独立研究')
})

test('原图恢复并改名后，可以接着修复断开的画布，另存副本仍继承原图的授权限制',async t => {
  const {打开,保存} = 环境(t)
  const 新 = await 打开()
  开节点(开信息库(新.根),{名字:'编剧'})
  保存(新,{名:'剧本',自动:false})
  const 原 = 模板Of('剧本')
  writeFileSync(join(原.夹,'.商店.json'),JSON.stringify({kind:'blueprint',id:'authorised',version:'1.0.0',protected:true}))
  const key = 存快照(原.夹,null,null,{important:true})
  const 改 = await 打开({名:'剧本'})
  const 库 = 开信息库(改.根)
  const 头 = 节点们(库)[0].编号
  改节点(库,头,{名字:'主编剧'})
  保存(改)
  const 未连 = 开节点(库,{名字:'尚未接入'})
  assert.ok(保存(改).仅草稿)
  const [{草稿键}] = 未完成图纸()
  恢复快照(原,历史源(原,key),true)
  const 断开 = await 打开({草稿键})
  assert.equal(断开.根,改.根)
  assert.equal(节点们(库).length,2)
  const 恢复后 = await 打开({名:'剧本'})
  assert.notEqual(恢复后.根,断开.根)
  保存(恢复后,{名:'原作剧本',自动:false})
  const 同名 = await 打开()
  开节点(开信息库(同名.根),{名字:'同名的其他作品'})
  保存(同名,{名:'剧本',自动:false})
  删节点(库,未连)
  assert.deepEqual(保存(断开),{仅草稿:true,提示:'图纸已变化，请另存为副本'})
  assert.throws(()=>保存(断开,{名:'试图改名覆盖',自动:false}),/另存为副本/)
  const 续改 = await 打开({草稿键})
  assert.equal(续改.模板草稿.原名,'原作剧本')
  const 另存 = 副本来源 => 保存(续改,{动作:'另存模板副本',副本来源,名:'独立剧本',自动:false})
  assert.throws(()=>另存('剧本'),/其他窗口/)
  const 副本 = 另存('原作剧本')
  assert.ok(副本.模板.受保护)
  assert.equal(模板Of('独立剧本').节点们[0].名字,'主编剧')
  assert.equal(模板Of('原作剧本').节点们[0].名字,'编剧')
  assert.equal(模板Of('剧本').节点们[0].名字,'同名的其他作品')
  assert.deepEqual(未完成图纸(),[])
})

test('原图移入回收站后自动保存可退出，同名新图无法替代原图生成副本', async t => {
  const {打开,保存} = 环境(t)
  const 新 = await 打开()
  开节点(开信息库(新.根),{名字:'分镜'})
  保存(新,{名:'分镜设计',自动:false})
  const 改 = await 打开({名:'分镜设计'})
  删模板('分镜设计')
  const 替 = await 打开()
  开节点(开信息库(替.根),{名字:'画面'})
  保存(替,{名:'分镜设计',自动:false})
  assert.ok(保存(改).仅草稿)
  assert.equal(未完成图纸().length,1)
  assert.throws(()=>保存(改,{动作:'另存模板副本',副本来源:'分镜设计',名:'副本',自动:false}),/回收站/)
  assert.equal(模板Of('副本'),null)
  assert.equal(模板Of('分镜设计').节点们[0].名字,'画面')
})

import { 读取商店目录, 获取商店条目 } from './src/商店入口.js'
import { 作品身份, 版本库 } from '../host/src/资产版本.js'
import { 大师HTTP, 大师行, 大师插槽动作 } from './src/平台入口.js'
import { Readable } from 'node:stream'

test('同名图纸和节点仅在首改时独立保存，旧原作、基线与重开相互隔离',async t=>{
  const {打开,保存} = 环境(t)
  const 目录 = await 读取商店目录()
  for (const [kind,项] of [['node',目录.nodes[0]],['blueprint',目录.blueprints[0]]]) {
    const {name} = 获取商店条目(目录,{kind,id:项.id,version:项.version})
    const 找 = kind==='node' ? 大师Of : 模板Of
    const 原 = 找(name), hash = 资产指纹(原.夹)
    let 私
    if (kind==='blueprint') {
      const 稿 = await 打开({名:name})
      assert.equal(保存(稿).模板.名,name)
      const 头 = 节点们(开信息库(稿.根))[0]
      写节点文件(稿.根,头.编号,'私人说明')
      私 = 保存(稿).模板.名
      const 重开 = await 打开({名:私})
      assert.equal(保存(重开).模板.名,私)
    } else {
      const 存 = 大 => 大师HTTP((_,status,data)=>({status,...data}))(Object.assign(Readable.from([JSON.stringify({...大,原名:大.名,动作:'存',基于:大.岗位指纹,自动:true})]),{method:'POST'}),{})
      const 行 = {...大师行(原),已有稿:[]}
      assert.equal((await 存(行)).value.大师.名,name)
      const 新 = await 存({...行,岗位页:'私人职责'})
      assert.ok(新.ok,新.message)
      私 = 新.value.大师.名
      assert.equal((await 存({...新.value.大师,岗位页:'第二次'})).value.大师.名,私)
      assert.equal((await 存({...行,岗位页:'另一个窗口'})).status,409)
    }
    assert.notEqual(私,name)
    const 本 = 找(私), 信息 = 作品身份(本.夹)
    assert.equal(信息.显示名,项.name)
    assert.equal(信息.改编自.id,项.id)
    assert.notEqual(版本库(原.夹).id,信息.作品标识)
    assert.equal(资产指纹(原.夹),hash)
    assert.match(JSON.stringify(版本列表(本,kind==='blueprint')),/创建时的原作/)
  }
})

test('原作的并发图纸草稿各自保留，冲突可同名另存，改动节点插槽只写私人稿',async t=>{
  const {打开,保存}=环境(t)
  const 目录=await 读取商店目录()
  const 取=(kind,项)=>获取商店条目(目录,{kind,id:项.id,version:项.version,action:'prepare'}).name
  const 名=取('blueprint',目录.blueprints[0])
  const 甲=await 打开({名}),乙=await 打开({名})
  assert.notEqual(甲.根,乙.根)
  const 一=保存(甲,{一句:'甲的内容'}).模板
  assert.equal(保存(乙,{一句:'乙的内容'}).仅草稿,true)
  const 二=保存(乙,{动作:'另存模板副本',副本来源:名,自动:false,一句:'乙的内容'}).模板
  assert.notEqual(一.作品标识,二.作品标识)
  assert.equal(一.显示名,二.显示名)
  assert.equal(模板Of(一.名).一句,'甲的内容')
  assert.equal(模板Of(二.名).一句,'乙的内容')
  const 大师=取('node',目录.nodes.find(x=>x.agent==='dsh'))
  const 原=资产指纹(大师Of(大师).夹)
  const 结果=await 大师插槽动作({大师,已有稿:[],动作:'新条',时刻:'start',标题:'本机设置',文字:'私人补充'})
  assert.ok(结果.私人稿.改编自)
  assert.notEqual(结果.私人稿.名,大师)
  assert.equal(资产指纹(大师Of(大师).夹),原)
})
