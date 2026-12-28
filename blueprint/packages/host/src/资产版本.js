// 每份资产仅有一枚本机标识。历史和发布凭据不随图纸或节点副本传播。
import { createHash, randomUUID } from 'node:crypto'
import { constants, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync, cpSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { 改副本名, 读取历史内容, 恢复局部, 版本变化摘要, 分发指纹 } from './历史内容.js'

export { 改副本名, 版本变化摘要 }
const 标记 = '.版本标识'
const 是编号 = id => typeof id === 'string' && /^[0-9a-f-]{36}$/.test(id)
const 是历史 = key => typeof key === 'string' && /^历史-\d{13}-[a-f0-9]{64}$/.test(key)
const 记录时间 = key => Number(key.split('-')[1])
const 确认 = (ok,msg) => { if (!ok) throw new Error(msg) }
const 确认目录 = 路 => 确认(lstatSync(路).isDirectory(), '资产目录异常')
const 读文件 = 路 => {
  确认(lstatSync(路).isFile(), '版本内容不能包含链接或特殊文件')
  return readFileSync(路,'utf8')
}
export function 版本库(夹, 建立 = true) {
  确认目录(夹)
  const 文件 = join(夹, 标记)
  if (!existsSync(文件)) {
    if (!建立) return null
    writeFileSync(文件, randomUUID(), { flag: 'wx', mode: 0o600 })
  }
  const id = 读文件(文件)
  确认(是编号(id), '版本标识异常')
  const 上层 = dirname(夹)
  const 底 = join(basename(上层) === '.回收站' ? dirname(上层) : 上层, '.版本库'), 根 = join(底, id)
  for (const 目录 of [底,根]) {
    if (建立) mkdirSync(目录,{recursive:true,mode:0o700})
    if (建立 || existsSync(目录)) 确认目录(目录)
  }
  return { id, 根 }
}
export function 根据版本标识查找(列表,id) {
  if (!是编号(id)) return null
  for (const 资产 of 列表.values()) {
    if (!资产?.夹) continue
    try { if (版本库(资产.夹,false)?.id === id) return 资产 } catch { /* 忽略损坏的其他作品 */ }
  }
  return null
}
export function 发布标记(夹) {
  const 库 = 版本库(夹, false)
  const 文件 = 库 && join(库.根, '上架.json')
  return 文件 && existsSync(文件) ? JSON.parse(读文件(文件)) : null
}
export function 版本有修改(夹, 状态 = 发布标记(夹)) {
  if (!状态?.active) return false
  const 库 = 版本库(夹,false)
  if (!库) return false
  for (const revision of [状态.pendingRevision,状态.history?.at(-1)?.revision]) {
    if (!是编号(revision)) continue
    const 快照 = join(库.根,'发布-'+revision)
    if (!existsSync(快照)) continue // 只送审展示资料时仍以实体上架版本为准。
    try { return 分发指纹(夹) !== 分发指纹(快照) } catch { return false }
  }
  return false
}
// 旧安装没有本地指纹。仅在本进程已核实全部内容时认作原作，不改写旧文件。
const 已核对 = new Map()
export function 记旧作(夹,资料) {
  已核对.set(夹,{...资料,localHash:资产指纹(夹,true)})
}
// 保留目录名供旧项目寻址，标题与来源独立于内容历史。
export function 作品身份(夹, 名 = basename(夹)) {
  const 库 = 版本库(夹,false)
  const 行 = 库 ? {作品标识:库.id} : {}
  const 文件 = 库 && join(库.根,'作品.json')
  if (文件 && existsSync(文件)) {
    const 信息 = JSON.parse(读文件(文件))
    if (信息.内部名 === 名) 行.显示名 = 信息.显示名
    if (信息.改编自) 行.改编自 = 信息.改编自
  }
  const 来源 = join(夹,'.商店.json')
  if (!existsSync(来源)) return 行
  let 记
  try { 记 = JSON.parse(读文件(来源)) } catch { return 行 }
  if (记.copy || !记.id || !记.version || 发布标记(夹)?.active) return 行
  const 旧 = 已核对.get(夹)
  if (!记.localHash && 旧 && 旧.fingerprint === 记.fingerprint && 旧.id === 记.id && 旧.version === 记.version) 记 = {...记,...旧}
  const 原 = {kind:记.kind,id:记.id,version:记.version,name:记.name || 名,author:记.author,store:记.store}
  if (记.localHash && 记.localHash === 资产指纹(夹,true)) {
    行.原作 = 原
    行.显示名 = 原.name
    if (记.cache) 行.按需准备 = true
    if (记.showcase?.cover) 行.作品封面 = {id:记.id,key:记.showcase.key}
  } else 行.改编自 = 原
  return 行
}

// 作品一经公开，就是后续改编的直接母版。未公开的私人稿沿用其可追溯的公开来源。
export function 改编来源(资产,图纸,原夹=资产.夹,身份=作品身份(原夹,资产.名)) {
  const 发布 = 发布标记(原夹)
  const 对应版本 = 原夹 !== 资产.夹 && 发布?.history?.find(x => '发布-'+x.revision === basename(资产.夹))
  const 版本 = 对应版本 || 发布?.live
  if (发布?.live?.access === 'restricted' || 对应版本?.access === 'restricted') return
  if (!版本?.version || !身份.作品标识) return 身份.原作 || 身份.改编自
  return {kind:图纸?'blueprint':'node',id:身份.作品标识,version:版本.version,
    store:发布.store,name:版本.name || 发布.商店名 || 身份.显示名 || 资产.名}
}
export function 卡片公开状态(夹) {
  const 状态 = 发布标记(夹)
  if (!状态?.active) return 状态?.history?.length ? { 已下架:true } : {}
  return { 发布状态: 状态.pending ? '待审核' : 状态.live ? '公开' : '待确认',
    ...(状态.live ? { 发布编号:版本库(夹,false).id } : {}),
    已公开: !!状态.live, 待审核: !!状态.pending, ...(状态.商店名 ? {商店名:状态.商店名} : {}),
    ...(状态.live?.version ? { 上架版本:状态.live.version } : {}),
    ...(状态.封面 === null || 是编号(状态.封面?.id) && 是编号(状态.封面?.key) ? { 作品封面:状态.封面 } : {}),
    ...(版本有修改(夹,状态) ? { 有未发布修改:true } : {}) }
}
export function 可删资产(夹) {
  if (发布标记(夹)?.active) throw new Error('请先下架或撤回，再删除')
}
export function 资产指纹(夹, 忽略来源 = false) {
  确认目录(夹)
  const hash = createHash('sha256')
  function 读(根) {
    for (const 名 of readdirSync(根).sort()) {
      const 路 = join(根, 名), stat = lstatSync(路)
      确认(stat.isDirectory() || stat.isFile(),'版本内容不能包含链接或特殊文件')
      if ((忽略来源 === true && 根 === 夹 && 名 === '.商店.json') || 名 === 标记 || 名 === '.DS_Store') continue
      hash.update(JSON.stringify([路.slice(夹.length), stat.isDirectory() ? null : stat.size]))
      if (stat.isDirectory()) 读(路)
      else hash.update(readFileSync(路))
    }
  }
  读(夹)
  return hash.digest('hex')
}
export const 附卡过滤 = 路 => basename(路) !== 标记
const 拷贝 = (源,目标) => cpSync(源,目标,{recursive:true, filter:附卡过滤, mode:constants.COPYFILE_FICLONE})
export const 本地历史 = 根 => readdirSync(根,{withFileTypes:true}).filter(x => x.isDirectory() && 是历史(x.name)).map(x => x.name).sort().reverse()

// 元数据放在快照外部，旧版目录直接可用。这里只记录标签与项目名，不存项目路径、聊天或产出。
function 读记录(根) {
  const 路 = join(根,'历史记录.json')
  if (!existsSync(路)) return {}
  const 记录 = JSON.parse(读文件(路))
  确认(记录 && typeof 记录 === 'object' && !Array.isArray(记录),'本机历史记录异常')
  return 记录
}
function 写记录(根,记录) {
  const 暂 = join(根,'.历史记录-' + randomUUID())
  try {
    writeFileSync(暂,JSON.stringify(记录),{flag:'wx',mode:0o600})
    renameSync(暂,join(根,'历史记录.json'))
  } finally { rmSync(暂,{force:true}) }
}
const 五分钟 = 300_000, 小时 = 3_600_000, 天 = 24 * 小时
const 长期 = 项 => 项?.label || 项?.projects?.length
function 可清理(们,记录,现在) {
  let 上次 = Infinity
  const 待删 = []
  for (const [i,key] of 们.entries()) {
    const 项 = 记录[key], 时间 = 记录时间(key), 经过 = 现在 - 时间
    if (长期(项)) continue
    const 间隔 = 经过 < 天 ? 五分钟 : 经过 < 7*天 ? 小时 : 经过 < 30*天 ? 天 : 7*天
    if (i < 10 || (项?.important && 经过 < 天) || 上次 - 时间 >= 间隔) 上次 = 时间
    else 待删.push(key)
  }
  return 待删
}

// 保存前记录这一段编辑的起点。连续自动保存仅替换工作稿，显式操作、恢复和发布均可单独找回。
export function 存快照(夹, 到, 临时, { auto = false, important = false, restoredFrom } = {}) {
  const { id, 根 } = 版本库(夹)
  if (临时) writeFileSync(join(临时, 标记), id, { flag: 'wx', mode:0o600 })
  if (到) 确认(typeof 到 === 'string' && /^发布-[0-9a-f-]{36}$/.test(到),'发布版本标识无效')
  const 们 = 到 ? [] : 本地历史(根)
  const 上次 = 们[0], 记录 = 到 ? {} : 读记录(根)
  const 时间 = Math.max(Date.now(), 上次 ? 记录时间(上次)+1 : 0)
  const 旧 = 记录[上次]
  if (auto && !important && 旧?.auto && !旧.important && !长期(旧) && 时间-记录时间(上次) < 五分钟) return 上次
  const hash = 资产指纹(夹)
  let 上个版本
  if (上次) {
    try { 上个版本 = 历史源({夹},上次) }
    catch { /* 被移走或损坏的旧稿不应当作本次保护副本。 */ }
  }
  if (上个版本 && 上次.endsWith(hash)) {
    if (important && !旧?.important) {
      记录[上次] = { ...旧, important:true }
      写记录(根,记录)
    }
    return 上次
  }
  const key = 到 || '历史-' + 时间 + '-' + hash
  const 暂 = join(根, '.保存-' + randomUUID())
  try {
    拷贝(夹, 暂)
    确认(资产指纹(暂) === hash,'保存版本时内容已变化，请重试')
    renameSync(暂,join(根,key))
  } finally { rmSync(暂, { recursive:true,force:true }) }
  if (到) return key
  const 项 = { ...(auto && { auto:true }), ...(important && { important:true }) }
  if (上个版本) {
    try {
      const 图纸 = existsSync(join(夹,'TEMPLATE.yaml'))
      const 变化 = 版本变化摘要(读取历史内容(上个版本,图纸),读取历史内容(夹,图纸))
      if (变化.length) 项.summary = 变化.slice(0,2).join(' · ')
    } catch { /* 损坏的旧稿不阻止保存新稿 */ }
  }
  if (restoredFrom) {
    项.restoredFrom = restoredFrom
    项.summary = 项.summary ? '恢复版本 · ' + 项.summary : '恢复版本'
  }
  记录[key] = 项
  const 待删 = 可清理([key,...们],记录,时间)
  for (const 丢弃 of 待删) delete 记录[丢弃]
  写记录(根,记录)
  for (const 丢弃 of 待删) rmSync(join(根,丢弃),{recursive:true,force:true})
  return key
}

function 正式发布(资产) {
  const 历史 = 发布标记(资产.夹)?.history || []
  return new Map(历史.filter(x => 是编号(x.revision)).map(x => ['发布-' + x.revision,x]))
}
export function 历史源(资产,key) {
  const 库 = 版本库(资产.夹,false)
  确认(库 && (是历史(key) || typeof key === 'string' && 正式发布(资产).has(key)),'版本不存在')
  const 路 = join(库.根,key)
  确认(existsSync(路),'本机没有这份版本')
  const hash = 资产指纹(路)
  确认(!是历史(key) || key.endsWith(hash),'历史版本内容已变化')
  return 路
}
export function 命名版本(资产,key,label) {
  确认(typeof label === 'string' && label.length <= 80 && !/[\x00-\x1f\x7f]/.test(label),'版本名称最长 80 个字')
  if (key === 'current') {
    确认(label.trim(),'请填写版本名称')
    key = 存快照(资产.夹,null,null,{important:true})
  } else 历史源(资产,key)
  const { 根 } = 版本库(资产.夹)
  const 记录 = 读记录(根)
  记录[key] = {...记录[key],label:label.trim()}
  写记录(根,记录)
  return key
}
export function 关联版本项目(资产,项目名,{key} = {}) {
  确认(typeof 项目名 === 'string' && 项目名.trim(),'缺少项目名称')
  if (key) 历史源(资产,key)
  else key = 存快照(资产.夹,null,null,{important:true})
  const {id,根} = 版本库(资产.夹)
  const 记录 = 读记录(根)
  const projects = [...new Set([...(记录[key]?.projects || []),项目名.trim()])]
  记录[key] = {...记录[key],projects}
  写记录(根,记录)
  return {id,key}
}

export function 版本预览(资产,key,图纸) {
  if (key === 'current') 资产指纹(资产.夹)
  return 读取历史内容(key === 'current' ? 资产.夹 : 历史源(资产,key),图纸)
}
export function 版本列表(资产,图纸) {
  const { 根 } = 版本库(资产.夹)
  const 元 = 读记录(根)
  const current = 版本预览(资产,'current',图纸)
  const history = 本地历史(根).map(key => {
    const {label,projects,summary,restoredFrom} = 元[key] || {}
    return {key,time:记录时间(key),label,projects,restoredFrom,summary:summary || '保存了'+(图纸?'图纸':'节点')}
  })
  for (const [key,发布] of 正式发布(资产)) {
    const 路 = join(根,key)
    if (!existsSync(路) || !lstatSync(路).isDirectory()) continue
    const {label,projects} = 元[key] || {}
    const time = lstatSync(路).birthtimeMs || Date.parse(发布.date)
    history.push({key,time,label,projects,summary:发布.notes || '发布到市场',version:发布.version})
  }
  history.sort((a,b) => b.time-a.time)
  return {history,current}
}

export function 恢复快照(资产, 路, 图纸, part) {
  const { 夹, 名 } = 资产
  确认(历史源(资产,basename(路)) === 路,'历史路径无效')
  const 临时 = join(dirname(夹), '.恢复-' + randomUUID()), 备份 = 临时 + '-原件'
  资产指纹(夹)
  try {
    拷贝(part ? 夹 : 路,临时)
    if (part) 恢复局部(临时,路,图纸,part)
    改副本名(临时,名,图纸)
    // 保护当前安装身份。旧版本没有来源记录时也不能解除安装限制。
    const 来源 = join(夹,'.商店.json'), 原来源 = join(临时,'.商店.json')
    if (existsSync(来源)) {
      const 现 = JSON.parse(读文件(来源))
      const 旧受限 = existsSync(原来源) && JSON.parse(读文件(原来源)).protected
      if (旧受限) 现.protected = true
      writeFileSync(原来源,JSON.stringify(现))
    }
    存快照(夹,null,临时,{important:true})
    renameSync(夹,备份)
    try {
      renameSync(临时,夹)
      存快照(夹,null,null,{important:true,restoredFrom:basename(路)})
    } catch (e) {
      if (!existsSync(临时) && existsSync(夹)) renameSync(夹,临时)
      renameSync(备份,夹)
      throw e
    }
    rmSync(备份,{recursive:true,force:true})
  } finally { rmSync(临时,{recursive:true,force:true}) }
}
