import { 作品身份 } from '../../host/src/资产版本.js'
import { createHash,randomUUID } from 'node:crypto'
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { Agent设置数据根 } from '../../defaults/src/外部agent/默认设置.js'

const 状态库路径 = () => join(Agent设置数据根(), '商店状态.db')
const 收藏键 = (kind, id) => `${kind}:${id}`

// 旧版各商店的首个身份共用 folders。主商店保留原夹，其他商店仅拆出实际装过作品的夹。
function 拆分旧收藏夹(库) {
  const 旧夹 = 库.prepare(`SELECT DISTINCT key,name,substr(kind,1,instr(kind,':')-1) AS store
    FROM folders JOIN filed ON folder=key JOIN favorites USING(kind,id)
    WHERE instr(kind,':')>1 AND substr(kind,instr(kind,':')+1) IN ('blueprint','node')
    ORDER BY folders.rowid`).all()
  for (const {key,name,store} of 旧夹) {
    const 新键 = randomUUID()
    库.prepare('INSERT INTO account_folders VALUES (?,?,?)').run(新键,name,store)
    库.prepare('UPDATE filed SET folder=? WHERE folder=? AND kind IN (?,?)').run(新键,key,store+':blueprint',store+':node')
  }
  库.exec('PRAGMA user_version = 1')
}

function 写状态(操作) {
  const 文件 = 状态库路径()
  mkdirSync(dirname(文件), { recursive: true })
  const 库 = new DatabaseSync(文件)
  try {
    库.exec(`
      PRAGMA busy_timeout = 500;
      CREATE TABLE IF NOT EXISTS favorites (kind TEXT, id TEXT, PRIMARY KEY (kind, id)) WITHOUT ROWID;
      -- 保留旧客户端的双列写法。图纸和节点按实际新增顺序共用一个序号，旧记录不补造时间。
      CREATE TABLE IF NOT EXISTS favorite_order (seq INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT, id TEXT, UNIQUE(kind,id));
      CREATE TRIGGER IF NOT EXISTS favorite_added AFTER INSERT ON favorites BEGIN
        INSERT INTO favorite_order(kind,id) VALUES (NEW.kind,NEW.id);
      END;
      CREATE TRIGGER IF NOT EXISTS favorite_removed AFTER DELETE ON favorites BEGIN
        DELETE FROM favorite_order WHERE kind=OLD.kind AND id=OLD.id;
      END;
      CREATE TABLE IF NOT EXISTS acquisition_receipts (kind TEXT, id TEXT, version TEXT, PRIMARY KEY (kind, id, version)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS library_origin (singleton INTEGER PRIMARY KEY, store TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS library_owner (store TEXT PRIMARY KEY, account TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS favorite_sync (kind TEXT,id TEXT,state TEXT,revision TEXT, PRIMARY KEY(kind,id)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS folders (key TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE);
      CREATE TABLE IF NOT EXISTS account_folders (key TEXT PRIMARY KEY, name TEXT NOT NULL, scope TEXT NOT NULL, UNIQUE(scope,name));
      CREATE TABLE IF NOT EXISTS filed (kind TEXT,id TEXT,folder TEXT, PRIMARY KEY(kind,id,folder)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS previews (kind TEXT,id TEXT,title TEXT,author TEXT,version TEXT, PRIMARY KEY(kind,id)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS uses (store TEXT,kind TEXT,id TEXT,version TEXT,event TEXT,at INTEGER, PRIMARY KEY(store,kind,event)) WITHOUT ROWID;
      CREATE INDEX IF NOT EXISTS usage_lookup ON uses(store,kind,id,at);
      BEGIN IMMEDIATE;
    `)
    if (库.prepare('PRAGMA user_version').get().user_version===0) 拆分旧收藏夹(库)
    const 结果 = 操作(库)
    库.exec('COMMIT')
    return 结果
  } finally { 库.close() }
}

export function 商店键(地址) {
  let 标准 = String(地址 || '').trim()
  if (标准) try { 标准 = new URL(标准).href } catch { /* 配置错误时仍可浏览本机收藏 */ }
  return createHash('sha256').update(标准 || 'bundled').digest('hex')
}
// 旧客户端仍可读写首次升级的商店。其他目录使用独立键，避免同编号串用。
function 收藏范围(库,store,账号) {
  库.prepare('INSERT OR IGNORE INTO library_origin VALUES (1,?)').run(store)
  // 旧版没有账号列。首次使用的身份沿用原键，切换身份后不再重复导入。
  if (账号) 库.prepare('INSERT OR IGNORE INTO library_owner VALUES (?,?)').run(store,账号)
  const 原账号 = 库.prepare('SELECT account FROM library_owner WHERE store=?').get(store)?.account
  const 旧库 = 库.prepare('SELECT store FROM library_origin WHERE singleton=1').get().store === store
  const 另存 = 原账号 && 原账号!==账号 ? store+':'+(账号 || 'guest') : 旧库 ? '' : store
  const 前缀 = 另存 ? 另存+':' : ''
  return {另存,类型:kind=>前缀+kind}
}
function 收藏夹(库,另存) {
  return 另存 ? 库.prepare('SELECT key,name FROM account_folders WHERE scope=? ORDER BY rowid').all(另存)
    : 库.prepare('SELECT key,name FROM folders ORDER BY rowid').all()
}
function 列库(库,store,kind,类型,另存) {
  const folders = 收藏夹(库,另存)
  const favorites = 库.prepare(`SELECT id,title,author,version,seq AS savedOrder FROM favorites
    LEFT JOIN previews USING(kind,id) LEFT JOIN favorite_order USING(kind,id)
    WHERE kind=? ORDER BY seq DESC,id`).all(类型)
  const 表 = new Map(favorites.map(x=>[x.id,x]))
  for (const {folder,id} of 库.prepare('SELECT folder,id FROM filed WHERE kind=?').all(类型)) {
    const 行 = 表.get(id)
    if (行) (行.folders ??= []).push(folder)
  }
  for (const 行 of favorites) {
    行.folders ??= ['default']
    if (行.savedOrder == null) delete 行.savedOrder
  }
  const recent = 库.prepare('SELECT id,version,max(at) AS at,count(*) AS count FROM uses WHERE store IN (?,\'private\') AND kind=? GROUP BY id ORDER BY at DESC').all(store,kind)
  return {folders,favorites,recent,store}
}
export function 本机收藏(store,账号) {
  if (!existsSync(状态库路径())) return new Set()
  return 写状态(库=>{
    const {类型} = 收藏范围(库,store,账号)
    return new Set(['blueprint','node'].flatMap(kind=>库.prepare('SELECT id FROM favorites WHERE kind=?').all(类型(kind)).map(x=>收藏键(kind,x.id))))
  })
}
function 移除收藏(库,类型,id) {
  for (const 表 of ['favorites','filed','previews']) 库.prepare('DELETE FROM '+表+' WHERE kind=? AND id=?').run(类型,id)
}
export function 设置本机收藏({ kind,id,favorite,preview },store,账号) {
  写状态(库=>{
    const 类型 = 收藏范围(库,store,账号).类型(kind)
    if (favorite) {
      库.prepare('INSERT OR IGNORE INTO favorites VALUES (?,?)').run(类型,id)
      if (preview && typeof preview.name === 'string') 库.prepare('INSERT OR REPLACE INTO previews VALUES (?,?,?,?,?)')
        .run(类型,id,preview.name.slice(0,100),String(preview.author || '').slice(0,100),String(preview.version || '').slice(0,100))
    } else 移除收藏(库,类型,id)
    if (账号) 库.prepare('INSERT OR REPLACE INTO favorite_sync VALUES (?,?,?,?)').run(类型,id,favorite?'add':'delete',randomUUID())
  })
  return {kind,id,favorite}
}
export function 本机书架({kind,op,key,name,id,selected},store,账号) {
  return 写状态(库=>{
    const 范围 = 收藏范围(库,store,账号)
    const 类型 = 范围.类型(kind), {另存} = 范围
    if (op) {
      const 夹 = 收藏夹(库,另存), 表 = 另存 ? 'account_folders' : 'folders'
      const 标题 = typeof name==='string' && name.trim()
      if (['create','rename'].includes(op)) {
        if (!标题 || 标题.length>40 || 标题==='默认收藏夹') throw new Error('请填写有效的收藏夹名称')
        if (夹.some(x=>x.name===标题 && x.key!==key)) throw new Error('已有同名收藏夹')
      }
      if (op==='create') {
        key = randomUUID()
        if (另存) 库.prepare('INSERT INTO account_folders VALUES (?,?,?)').run(key,标题,另存)
        else 库.prepare('INSERT INTO folders VALUES (?,?)').run(key,标题)
      } else if (!(op==='toggle' && key==='default') && !夹.some(x=>x.key===key)) throw new Error('找不到收藏夹')
      if (op==='rename') 库.prepare('UPDATE '+表+' SET name=? WHERE key=?').run(标题,key)
      if (op==='delete') {
        库.prepare('DELETE FROM '+表+' WHERE key=?').run(key)
        库.prepare('DELETE FROM filed WHERE folder=?').run(key)
      }
      if (op==='toggle' || op==='create' && id) {
        if (!库.prepare('SELECT 1 FROM favorites WHERE kind=? AND id=?').get(类型,id)) throw new Error('请先收藏作品')
        if (op==='create' || selected===true) 库.prepare('INSERT OR IGNORE INTO filed VALUES (?,?,?)').run(类型,id,key)
        else 库.prepare('DELETE FROM filed WHERE kind=? AND id=? AND folder=?').run(类型,id,key)
      }
    }
    return 列库(库,store,kind,类型,另存)
  })
}

// add / delete 与本机收藏同事务保存。remote 表示服务端已收录，local 表示旧商店条目暂不可用。
// 只补记旧客户端新增或删除的行，不拿整个本机列表覆盖其他设备的变更。
export function 待同步收藏(store,账号) {
  return 写状态(库=>{
    const {类型} = 收藏范围(库,store,账号)
    return ['blueprint','node'].flatMap(kind=>{
      const 键 = 类型(kind)
      库.prepare(`INSERT INTO favorite_sync SELECT kind,id,'add',? FROM favorites WHERE kind=?
        ON CONFLICT(kind,id) DO UPDATE SET state='add',revision=excluded.revision WHERE state='delete'`).run(randomUUID(),键)
      库.prepare(`UPDATE favorite_sync SET state='delete',revision=? WHERE kind=? AND state<>'delete'
        AND NOT EXISTS(SELECT 1 FROM favorites WHERE kind=? AND id=favorite_sync.id)`).run(randomUUID(),键,键)
      return 库.prepare(`SELECT id,state,revision,seq FROM favorite_sync LEFT JOIN favorite_order USING(kind,id)
        WHERE kind=? AND state IN ('add','delete')`).all(键).map(x=>({...x,kind}))
    }).sort((a,b)=>(a.seq ?? 0)-(b.seq ?? 0))
      .map(({kind,id,state,revision})=>({kind,id,favorite:state==='add',revision}))
  })
}

export function 合并收藏(store,账号,已发,收到) {
  const 回执 = new Map(已发.map(x=>[收藏键(x.kind,x.id),x.revision]))
  // 新同步的作品保留收到的顺序，避免先写所有图纸再写所有节点。
  const 新增 = new Map(收到.map(x=>[收藏键(x.kind,x.id),x]))
  写状态(库=>{
    const {类型} = 收藏范围(库,store,账号)
    const 确认 = 库.prepare('INSERT OR REPLACE INTO favorite_sync VALUES (?,?,?,NULL)')
    const 收藏 = 库.prepare('INSERT OR IGNORE INTO favorites VALUES (?,?)')
    for (const kind of ['blueprint','node']) {
      const 键 = 类型(kind)
      for (const {id,state,revision} of 库.prepare('SELECT id,state,revision FROM favorite_sync WHERE kind=?').all(键)) {
        const 已有 = 新增.delete(收藏键(kind,id))
        // 未发送、网络途中改过或尚未确认的删除，均以本机为准。
        if (revision && 回执.get(收藏键(kind,id))!==revision) continue
        if (已有) {
          if (state==='add' || state==='local') 确认.run(键,id,'remote')
        } else if (state==='add') 确认.run(键,id,'local')
        else if (state!=='local') {
          移除收藏(库,键,id)
          库.prepare('DELETE FROM favorite_sync WHERE kind=? AND id=?').run(键,id)
        }
      }
    }
    for (const {kind,id} of 新增.values()) {
      if (kind!=='blueprint' && kind!=='node') continue
      收藏.run(类型(kind),id)
      确认.run(类型(kind),id,'remote')
    }
  })
}

export function 是本机收藏(收藏, kind, id) {
  return 收藏.has(收藏键(kind, id))
}

// 使用与旧获取次数分别记账。仅保存不可逆的本机事件键，项目路径和内容都不进入商店。
export function 记录作品使用(资产,kind,项目,编号='') {
  try {
    const {原作,作品标识} = 作品身份(资产.夹,资产.名)
    if (!作品标识 && !原作?.store) return
    const store=原作?.store || 'private', id=原作?.id || 作品标识, version=原作?.version || ''
    const event=createHash('sha256').update(JSON.stringify([项目,编号,id,version])).digest('hex')
    写状态(库=>库.prepare('INSERT OR IGNORE INTO uses(store,kind,id,version,event,at) VALUES(?,?,?,?,?,?)')
      .run(store,kind,id,version,event,Date.now()))
  } catch(e) { console.warn('Blueprint: 无法记录本机使用',e.message) }
}
export function 最近使用版本(store,kind,id) {
  if (!existsSync(状态库路径())) return null
  let 库
  try {
    库=new DatabaseSync(状态库路径(),{readOnly:true})
    return 库.prepare('SELECT version FROM uses WHERE store=? AND kind=? AND id=? ORDER BY at DESC LIMIT 1').get(store,kind,id)?.version
  } catch {return null} finally {库?.close()}
}

/** 发送前记一次，进程重启、删除重装或请求超时后也不会把同版本计两遍。 */
export function 首次记账({ kind, id, version }) {
  return 写状态(库 => 库.prepare('INSERT OR IGNORE INTO acquisition_receipts (kind, id, version) VALUES (?, ?, ?)').run(kind, id, version).changes > 0)
}
