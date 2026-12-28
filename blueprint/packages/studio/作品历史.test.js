import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { 版本操作 } from './src/版本发布.js'
import { 存大师, 大师Of } from '../host/src/大师.js'
import { 模板Of } from '../host/src/模板.js'
import { 关联版本项目 } from '../host/src/资产版本.js'

test('图纸、节点离线找回原稿，命名、副本与恢复均不会覆盖其它编辑',async t=>{
  const 根=mkdtempSync(join(tmpdir(),'blueprint-offline-history-'))
  const env={BLUEPRINT_MASTERS_DIR:join(根,'masters'),BLUEPRINT_TEMPLATES_DIR:join(根,'templates'),BLUEPRINT_DATA_HOME:join(根,'data')}
  const 原={...process.env}
  Object.assign(process.env,env)
  t.after(()=>{
    for (const key in env) if (原[key]===undefined) delete process.env[key]; else process.env[key]=原[key]
    rmSync(根,{recursive:true,force:true})
  })
  const name='分镜创作'
  存大师({名:name,岗位页:'原版职责',技能们:['分镜']})
  const 夹=join(env.BLUEPRINT_TEMPLATES_DIR,name)
  mkdirSync(夹,{recursive:true})
  const 模板=(名,description)=>JSON.stringify({name:名,nodes:[{key:'root',name:'编导',description,type:'普通',stableId:'director'}]})
  const 路=join(夹,'TEMPLATE.yaml')
  writeFileSync(路,模板(name,'最初的图纸'))
  for (const kind of ['blueprint','node']) {
    const 图纸=kind==='blueprint'
    const 管=(action,params={})=>版本操作({name,kind,action,...params})
    const {hash,id}=await 管('history')
    await 管('copy',{key:'current',hash,newName:'当前稿副本'})
    assert.equal(图纸?模板Of('当前稿副本').节点们[0].描述:大师Of('当前稿副本').岗位页,图纸?'最初的图纸':'原版职责')
    const {key}=await 管('label',{key:'current',hash,label:'第一次跑通'})
    const 来源=关联版本项目(图纸?模板Of(name):大师Of(name),'项目甲',{key})
    assert.equal(来源.id,id)
    if (图纸) writeFileSync(路,模板(name,'新图纸'))
    else 存大师({原名:name,名:name,岗位页:'新岗位',技能们:['分镜','剪辑']})
    const 列表=await 管('history')
    assert.equal(列表.history.find(x=>x.key===key).label,'第一次跑通')
    assert.deepEqual(列表.history.find(x=>x.key===key).projects,['项目甲'])
    const 预览=await 管('revision',{key,assetId:id})
    assert.equal(图纸?预览.nodes[0].description:预览.role,图纸?'最初的图纸':'原版职责')
    await assert.rejects(管('revision',{key:'../上架.json'}))
    await assert.rejects(管('copy',{key:'current',hash,newName:'过期的副本'}),/变化/)
    await assert.rejects(管('restore',{hash,key}),/变化/)
    await assert.rejects(管('label',{hash,key,label:'过期操作'}),/变化/)
    await 管('copy',{key,newName:'旧稿副本'})
    assert.equal(图纸?模板Of('旧稿副本').节点们[0].描述:大师Of('旧稿副本').岗位页,图纸?'最初的图纸':'原版职责')
    await 管('restore',{assetId:id,hash:列表.hash,key,part:图纸?{nodeKey:'root'}:{field:'role'}})
    if (!图纸) assert.deepEqual(大师Of(name).技能们,['分镜','剪辑'])
    const 恢复后=await 管('history')
    assert.equal(图纸?恢复后.current.nodes[0].description:恢复后.current.role,图纸?'最初的图纸':'原版职责')
    const 原稿=恢复后.history.find(x=>x.key.endsWith(列表.hash))
    assert.ok(原稿)
    await 管('restore',{hash:恢复后.hash,key:原稿.key})
    assert.equal((await 管('history')).current.name,name)
    if (图纸) {
      assert.match(readFileSync(路,'utf8'),/新图纸/)
      writeFileSync(路,模板('分镜改名','新图纸'))
      renameSync(夹,join(env.BLUEPRINT_TEMPLATES_DIR,'分镜改名'))
      assert.equal((await 管('history',{assetId:id})).name,'分镜改名')
    } else assert.equal(大师Of(name).岗位页,'新岗位')
  }
})
