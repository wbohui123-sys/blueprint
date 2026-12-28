import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { 商店键, 本机书架, 设置本机收藏, 待同步收藏, 合并收藏 } from './src/商店状态.js'

const store = 商店键('https://store.example.test/catalog.json')
const 另一商店 = 商店键('https://other.example.test/catalog.json')
const 图纸 = {kind:'blueprint',id:'story'}, 节点 = {kind:'node',id:'story'}
const 收藏 = (项,favorite=true,账号='') => 设置本机收藏({...项,favorite},store,账号)
const 列表 = (kind,账号='') => 本机书架({kind},store,账号).favorites
function 临时库(t) {
  const 原 = process.env.BLUEPRINT_DATA_HOME
  const 根 = mkdtempSync(join(tmpdir(),'printhub-favorite-order-'))
  process.env.BLUEPRINT_DATA_HOME = 根
  t.after(()=>{
    if (原 === undefined) delete process.env.BLUEPRINT_DATA_HOME
    else process.env.BLUEPRINT_DATA_HOME = 原
    rmSync(根,{recursive:true,force:true})
  })
  return join(根,'商店状态.db')
}

test('图纸和节点共用收藏顺序，重开数据库、重复确认和切换身份不改顺序',t=>{
  临时库(t)
  收藏(图纸)
  收藏(节点)
  const 首次 = 列表(图纸.kind)[0].savedOrder, 后来 = 列表(节点.kind)[0].savedOrder
  assert.ok(Number.isSafeInteger(首次) && 首次>0 && 后来>首次)
  收藏(图纸,true,'作者')
  合并收藏(store,'作者',待同步收藏(store,'作者'),[节点,图纸])
  assert.equal(列表(图纸.kind,'作者')[0].savedOrder,首次)
  assert.deepEqual(列表(图纸.kind,'读者'),[])
  收藏(图纸,false,'作者')
  收藏(图纸,true,'作者')
  assert.ok(列表(图纸.kind,'作者')[0].savedOrder>后来)
  assert.equal(列表(节点.kind,'作者')[0].savedOrder,后来)
})

test('旧收藏保持可见，新旧客户端都能继续写，最近收藏排在最前',t=>{
  const 文件 = 临时库(t)
  const 旧 = new DatabaseSync(文件)
  try {
    旧.exec("CREATE TABLE favorites (kind TEXT,id TEXT,PRIMARY KEY(kind,id)) WITHOUT ROWID; INSERT INTO favorites VALUES ('blueprint','classic')")
    收藏(图纸)
    旧.prepare('INSERT INTO favorites VALUES (?,?)').run('blueprint','tutorial')
  } finally { 旧.close() }
  const 行 = 列表(图纸.kind)
  assert.deepEqual(行.map(x=>x.id),['tutorial','story','classic'])
  assert.ok(行[0].savedOrder>行[1].savedOrder)
  assert.equal(行[2].savedOrder,undefined)
  收藏({kind:'blueprint',id:'classic'},false)
  收藏({kind:'blueprint',id:'classic'})
  assert.equal(列表(图纸.kind)[0].id,'classic')
})

test('首次同步按收到的顺序加入两类作品，后续同步不重新排序',t=>{
  临时库(t)
  const 顺序 = 项 => 列表(项.kind,'作者')[0].savedOrder
  合并收藏(store,'作者',[],[节点,图纸])
  const 较早 = 顺序(节点), 较晚 = 顺序(图纸)
  assert.ok(较晚>较早)
  合并收藏(store,'作者',[],[图纸,节点])
  assert.deepEqual([顺序(节点),顺序(图纸)],[较早,较晚])
})

test('离线收藏按本机加入顺序跨类型发出，同步到新设备时保持次序',t=>{
  临时库(t)
  const 分镜 = {kind:'blueprint',id:'frames'}
  for (const 项 of [节点,图纸,分镜]) 收藏(项,true,'作者')
  const 队列 = 待同步收藏(store,'作者')
  assert.deepEqual(队列.map(({kind,id})=>({kind,id})),[节点,图纸,分镜])
  process.env.BLUEPRINT_DATA_HOME = join(process.env.BLUEPRINT_DATA_HOME,'另一设备')
  合并收藏(store,'作者',[],队列)
  const [最近,上次] = 列表(图纸.kind,'作者')
  assert.equal(最近.id,分镜.id)
  assert.ok(上次.savedOrder>列表(节点.kind,'作者')[0].savedOrder)
})

test('不同商店的首个账号各自管理同名收藏夹',t=>{
  临时库(t)
  const 创建 = {kind:'blueprint',op:'create',name:'创作参考'}
  const 原 = 本机书架(创建,store,'甲').folders[0]
  assert.deepEqual(本机书架(图纸,另一商店,'乙').folders,[])
  assert.throws(()=>本机书架({...图纸,op:'delete',key:原.key},另一商店,'乙'),/找不到收藏夹/)
  const 新 = 本机书架(创建,另一商店,'乙').folders[0]
  assert.notEqual(新.key,原.key)
  本机书架({...节点,op:'delete',key:新.key},另一商店,'乙')
  assert.deepEqual(本机书架(图纸,store,'甲').folders,[原])
})

test('旧库只为其他商店迁移该商店用过的收藏夹，保留两类作品的归属',t=>{
  const 旧 = new DatabaseSync(临时库(t))
  try {
    旧.exec(`CREATE TABLE library_origin (singleton INTEGER PRIMARY KEY, store TEXT NOT NULL);
      CREATE TABLE favorites (kind TEXT,id TEXT,PRIMARY KEY(kind,id)) WITHOUT ROWID;
      CREATE TABLE folders (key TEXT PRIMARY KEY,name TEXT NOT NULL UNIQUE);
      CREATE TABLE filed (kind TEXT,id TEXT,folder TEXT,PRIMARY KEY(kind,id,folder)) WITHOUT ROWID;
      INSERT INTO folders VALUES ('private','私人草图'),('shared','剪辑参考'),('empty','空夹');`)
    旧.prepare('INSERT INTO library_origin VALUES (1,?)').run(store)
    for (const [类型,夹] of [['node','private'],['blueprint','shared'],[另一商店+':node','shared'],[另一商店+':blueprint','shared']]) {
      旧.prepare('INSERT INTO favorites VALUES (?,?)').run(类型,'story')
      旧.prepare('INSERT INTO filed VALUES (?,?,?)').run(类型,'story',夹)
    }
  } finally { 旧.close() }
  const 主库 = 本机书架({...图纸,op:'delete',key:'shared'},store,'甲')
  assert.deepEqual(主库.folders.map(x=>x.name),['私人草图','空夹'])
  const 其他 = 本机书架(图纸,另一商店,'乙')
  assert.deepEqual(其他.folders.map(x=>x.name),['剪辑参考'])
  assert.notEqual(其他.folders[0].key,'shared')
  for (const 项 of [图纸,节点])
    assert.deepEqual(本机书架(项,另一商店,'乙').favorites[0].folders,[其他.folders[0].key])
  assert.deepEqual(本机书架(节点,另一商店,'丙').folders,[])
})
