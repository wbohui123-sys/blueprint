import { createHash, randomBytes, randomUUID, hkdfSync, createCipheriv, createDecipheriv } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { 作者文件 } from './版本发布.js'
import { 安全商店地址, 有界JSON, 商店标识有效 } from './商店入口.js'

const 错误 = (status, message) => Object.assign(new Error(message), { status, 账号错误:true })
const 检查 = (条件, message='账号请求无效', status=400) => { if (!条件) throw 错误(status, message) }
const 校验 = 条件 => 检查(条件, '商店返回的账号资料无效', 502)
const 对象 = x => !!x && typeof x === 'object' && !Array.isArray(x)
const 摘要 = s => createHash('sha256').update(s).digest('hex')
const 编号 = token => 'bp-' + 摘要('blueprint-public-author:' + 摘要(token)).slice(0,20)
const 是账号 = id => typeof id === 'string' && /^bp-[a-f0-9]{20}$/.test(id)
const 短号 = id => 'BP-' + id.slice(3,11).toUpperCase()
const 是昵称 = name => typeof name === 'string' && name.trim() && name.length <= 32 && !/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(name)
const 是简介 = bio => typeof bio === 'string' && bio.length <= 120 && !/[\x00-\x09\x0b-\x1f\x7f]/.test(bio)
const 是头像 = avatar => avatar === '' || typeof avatar === 'string' && avatar.length <= 65536 &&
  /^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(avatar)
const 数量 = x => Number.isSafeInteger(x) && x >= 0
const 正整数 = x => 数量(x) && x > 0
const 是作品 = x => 对象(x) && ['blueprint','node'].includes(x.kind) && 商店标识有效(x.id)
const 文字 = (s,n) => typeof s === 'string' && s.length <= n && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(s)
const 暂不可用 = status => [404,405,501,502,503,504].includes(status)
const 变更中 = new Set()

function 商店地址(catalogUrl) {
  const 地址 = process.env.BLUEPRINT_STORE_CATALOG_URL ?? catalogUrl
  检查(地址?.trim(), '本机示例商店不支持在线账号', 503)
  let url
  try { url = new URL('manage', 地址) } catch { throw 错误(502, '商店地址无效') }
  检查(安全商店地址(url) && !url.username && !url.password, '账号需要 HTTPS 商店地址', 502)
  return url
}

// 与原有发布、授权、评价复用同一个文件。切换只更换当前身份，不修改任何作品。
function 读钥(文件) {
  const stat = lstatSync(文件)
  检查(stat.isFile() && stat.size <= 128, '无法读取本机账号', 500)
  const token = readFileSync(文件,'utf8').trim()
  检查(/^[A-Za-z0-9_-]{43}$/.test(token), '无法读取本机账号', 500)
  return token
}
function 身份(url, 创建=false) {
  const 文件 = 作者文件(url, 创建)
  if (!文件) return null
  const token = 读钥(文件)
  return { 文件, 夹:文件 + '.profiles', token, id:编号(token) }
}
function 安全写入(文件, 内容) {
  const 暂 = 文件 + '.' + randomUUID()
  try {
    writeFileSync(暂, 内容, { mode:0o600, flag:'wx', flush:true })
    renameSync(暂,文件)
  } finally { rmSync(暂,{force:true}) }
}
function 存档夹(夹) {
  mkdirSync(夹,{mode:0o700,recursive:true})
  检查(lstatSync(夹).isDirectory(),'本机账号目录异常',500)
}
function 已存名({夹,id}) {
  try {
    const 文件 = join(夹,id+'.name')
    if (!lstatSync(夹).isDirectory()) return ''
    const 状态 = lstatSync(文件)
    if (!状态.isFile() || 状态.size > 128) return ''
    const 名 = readFileSync(文件,'utf8')
    if (是昵称(名)) return 名
  } catch { /* 旧身份没有缓存，仍可继续发布。 */ }
  return ''
}
function 缓存署名({夹,id}, 数据) {
  const 名 = 数据.customized ? 数据.profile.name : ''
  if (已存名({夹,id}) === 名) return
  存档夹(夹)
  安全写入(join(夹,id+'.name'), 名)
}
export function 读市场署名(catalogUrl) {
  try {
    const 当前 = 身份(商店地址(catalogUrl))
    return 当前 ? 已存名(当前) : ''
  } catch { return '' }
}
export function 读市场账号编号(catalogUrl) {
  try { return 身份(商店地址(catalogUrl))?.id || '' } catch { return '' }
}
function 本机列表(当前) {
  if (!当前) return { profiles:[] }
  const {夹,id} = 当前
  const profiles = [{id,name:已存名(当前) || 短号(id)}]
  if (existsSync(夹) && lstatSync(夹).isDirectory()) {
    for (const 文件 of readdirSync(夹)) {
      const 旧 = 文件.slice(0,-4)
      if (!文件.endsWith('.key') || 旧 === id || !是账号(旧)) continue
      try {
        if (编号(读钥(join(夹,文件))) === 旧) profiles.push({id:旧,name:已存名({夹,id:旧}) || 短号(旧)})
      } catch { /* 损坏的副本不会遮住当前身份。 */ }
    }
  }
  return { profiles }
}
const 检查当前 = (url, 原) => 检查(身份(url)?.token === 原?.token,'市场账号已切换，请刷新',409)
function 切换(url, 原, token, 数据) {
  检查当前(url,原)
  if (原 && 原.token !== token) {
    存档夹(原.夹)
    const 备份 = join(原.夹,原.id+'.key')
    if (!existsSync(备份)) 安全写入(备份,原.token)
    检查(读钥(备份) === 原.token,'请先检查本机账号备份',409)
  }
  const 文件 = 原?.文件 ?? 作者文件(url)
  缓存署名({夹:文件+'.profiles',id:数据.profile.id},数据)
  if (原?.token !== token) 安全写入(文件,token)
  return 数据
}

async function 远程(url, token, body, 请求) {
  const headers = {'Content-Type':'application/json'}
  if (token) headers.Authorization = 'Bearer '+token
  let 回
  try {
    回 = await 请求(new URL('account',url), { method:'POST', headers, body:JSON.stringify(body),
      cache:'no-store', redirect:'error', signal:AbortSignal.timeout(15000) })
  } catch { throw 错误(502,'暂时无法连接商店') }
  if (!回.ok) {
    await 回.body?.cancel().catch(()=>{})
    if (body.action === 'getRecovery' && [400,401,403,404].includes(回.status)) throw 错误(400,'恢复码无效或已被替换')
    const 消息 = {400:'账号资料无效，请检查后重试',401:'市场身份已失效',403:'当前账号不能执行此操作',
      404:'当前商店暂不支持此操作',405:'当前商店暂不支持此操作',409:'账号资料已变化，请刷新',413:'资料过大，请换用较小的头像',429:'请求频繁，请稍后重试'}
    throw 错误(回.status,消息[回.status] || '商店账号暂时不可用')
  }
  try { return await 有界JSON(回) } catch { throw 错误(502,'商店返回的账号资料无效') }
}

// 供收藏等已建立身份的内部操作使用。初次浏览不因此注册身份或访问网络。
export async function 给商店账号请求(catalogUrl,body,请求=globalThis.fetch,expectedId) {
  const url = 商店地址(catalogUrl), 当前 = 身份(url)
  if (!当前) return null
  检查(!expectedId || 当前.id === expectedId,'市场账号已切换，请刷新',409)
  const 数据 = await 远程(url, 当前.token, body, 请求)
  检查当前(url, 当前)
  return 数据
}

function 取资料(原) {
  校验(对象(原))
  const {id,name,bio,avatar,pins} = 原
  校验(是账号(id) && 是昵称(name) && 是简介(bio) && 是头像(avatar) &&
    (!avatar || avatar.startsWith('data:image/webp;')) && Array.isArray(pins) && pins.length <= 3)
  return {id,name,bio,avatar,pins:pins.map(项=>{
    校验(是作品(项))
    return {kind:项.kind,id:项.id}
  })}
}
function 取统计(原) {
  校验(对象(原))
  const {published,favorites,likes,adoptions,trend} = 原
  校验([published,favorites,likes,adoptions].every(数量) && Array.isArray(trend) && trend.length === 30 && trend.every(数量))
  return {published,favorites,likes,adoptions,trend}
}
async function 我的资料(url, token, 请求, body={action:'me'}) {
  const 数据 = await 远程(url,token,body,请求)
  校验(对象(数据))
  const { recovery, recoverable, customized } = 数据
  const profile = 取资料(数据.profile), stats = 取统计(数据.stats)
  校验(profile.id === 编号(token) && [recovery,recoverable,customized].every(x=>typeof x==='boolean'))
  校验(!JSON.stringify(profile).includes(token))
  return { profile,stats,recovery,recoverable,customized }
}
function 离线资料(当前) {
  const {id} = 当前, 名 = 已存名(当前)
  return { profile:{id,name:名 || 短号(id),bio:'',avatar:'',pins:[]}, offline:true,
    recovery:false,recoverable:false,customized:!!名 }
}

// 主页和动态只提取展示所需的字段，私有发布信息、作者签名和访客清单不透传。
function 列表(原, 读取) {
  校验(Array.isArray(原) && 原.length<=1000)
  return 原.map(读取)
}
function 简要(项) {
  校验(是作品(项) && 文字(项.name,100) && 商店标识有效(项.version))
  const {kind,id,name,version} = 项
  return {kind,id,name,version}
}
function 关系(项) {
  return {adoptedBy:列表(项.adoptedBy,简要),sources:列表(项.sources,简要)}
}
function 互动(项) {
  校验(是作品(项))
  const {kind,id,authorId,liked,likes,favorites,mine} = 项
  校验((authorId === '' || 是账号(authorId)) && typeof liked === 'boolean' &&
    typeof mine === 'boolean' && 数量(likes) && 数量(favorites))
  return {kind,id,authorId,liked,likes,favorites,mine,...关系(项)}
}
function 点赞动态(项) {
  校验(是作品(项))
  const {kind,id,name,at,likes,through} = 项
  校验(文字(name,100) && 数量(at) && 正整数(likes) && 正整数(through))
  return {kind,id,name,at,likes,through}
}
function 作品(项,管理) {
  const 基础 = 简要(项)
  const {author,summary,stats,showcase,status,pending} = 项
  校验(文字(author,100) && 文字(summary,600) && 对象(stats) && typeof pending === 'boolean' &&
    (status === 'live' || 管理 && ['pending','withdrawn'].includes(status)) && (管理 || !pending))
  const {likes,favorites,adoptions} = stats
  校验([likes,favorites,adoptions].every(数量))
  const 结果 = {...基础,author,summary,stats:{likes,favorites,adoptions},status,pending,...关系(项)}
  if (showcase !== undefined) {
    校验(对象(showcase) && typeof showcase.cover === 'boolean' &&
      typeof showcase.key === 'string' && /^[a-f0-9-]{36}$/.test(showcase.key))
    结果.showcase = {cover:showcase.cover,key:showcase.key}
  }
  return 结果
}
async function 市场互动(url,当前,body,请求) {
  const {action,expectedId,...参数} = body
  let 数据
  try {
    数据 = await 远程(url,当前.token,{action,...参数},请求)
  } catch (e) {
    if (['social','likeActivity'].includes(action) && 暂不可用(e.status)) return {items:[],offline:true}
    throw e
  }
  检查当前(url,当前)
  校验(对象(数据))
  if (action === 'social') return {items:列表(数据.items,互动),viewerId:当前.id}
  if (action === 'likeActivity') return {items:列表(数据.items,点赞动态)}
  if (action === 'seenLikes') {
    校验(数据.ok === true)
    return {ok:true}
  }
  if (action === 'like') {
    const item = 互动(数据.item)
    校验(item.kind === body.kind && item.id === body.id && item.liked === body.liked)
    return {item}
  }
  const profile = 取资料(数据.profile), stats = 取统计(数据.stats)
  const mine = 当前.id === profile.id
  校验(mine === 数据.mine && profile.id === (action === 'profile' ? body.id : 当前.id))
  const works = 列表(数据.works,项=>作品(项,mine && action === 'manage'))
  return {profile,stats,mine,works,shareURL:new URL('people/'+profile.id,url).href}
}

// BP1 由 32 个随机字节生成。云端仅保存查找值和认证密文，不接收恢复码。
// 同一恢复码在另一商店无法定位或打开此备份。恢复只在本机解密并核实身份。
function 恢复参数(url, code) {
  const 无效 = '恢复码无效或已被替换'
  检查(typeof code === 'string' && /^BP1_[A-Za-z0-9_-]{43}$/.test(code),无效)
  const 种子 = Buffer.from(code.slice(4),'base64url')
  检查(种子.toString('base64url') === code.slice(4),无效)
  const 资料 = Buffer.from(hkdfSync('sha256', 种子, 'Blueprint Account Recovery v1', url.href, 64))
  return { lookup:资料.subarray(0,32).toString('hex'), key:资料.subarray(32) }
}
async function 设置恢复(url, 当前, 请求) {
  const {recoverable} = await 我的资料(url,当前.token,请求)
  检查(recoverable,'此账号不支持恢复码',403)
  检查当前(url,当前)
  const code = 'BP1_' + randomBytes(32).toString('base64url')
  const { lookup,key } = 恢复参数(url,code)
  const iv = randomBytes(12)
  const 加密 = createCipheriv('aes-256-gcm',key,iv,{authTagLength:16})
  const box = Buffer.concat([iv,加密.update(当前.token,'utf8'),加密.final(),加密.getAuthTag()]).toString('base64url')
  const 数据 = await 远程(url,当前.token,{action:'putRecovery',lookup,box},请求)
  校验(数据?.ok === true)
  return {code}
}
async function 取回身份(url, code, 请求) {
  const {lookup,key} = 恢复参数(url,code)
  const 数据 = await 远程(url,null,{action:'getRecovery',lookup},请求)
  const 无效 = '恢复码无效或已被替换'
  检查(typeof 数据?.box === 'string' && 数据.box.length <= 256,无效)
  const box = Buffer.from(数据.box,'base64url')
  检查(box.length === 12+43+16 && box.toString('base64url') === 数据.box,无效)
  try {
    const 解密 = createDecipheriv('aes-256-gcm',key,box.subarray(0,12),{authTagLength:16})
    解密.setAuthTag(box.subarray(-16))
    const token = Buffer.concat([解密.update(box.subarray(12,-16)),解密.final()]).toString('utf8')
    检查(/^[a-zA-Z0-9_-]{43}$/.test(token),无效)
    return token
  } catch { throw 错误(400,无效) }
}

const 参数 = {me:[],dsh:[],devices:[],saveProfile:['name','bio','avatar'],createRecovery:[],
  recover:['code','confirm'],switch:['id'],social:[],like:['kind','id','liked'],profile:['id'],
  manage:[],pins:['pins'],likeActivity:[],seenLikes:['kind','id','through']}
function 同源请求({headers}) {
  if (!/^application\/json(?:;|$)/i.test(headers['content-type'] || '')) return false
  if (headers['sec-fetch-site'] && headers['sec-fetch-site'] !== 'same-origin') return false
  if (!/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(headers.host || '')) return false
  if (!headers.origin) return true
  try {
    const 来源 = new URL(headers.origin)
    return ['http:','https:'].includes(来源.protocol) && 来源.host === headers.host
  } catch { return false }
}
async function 请求参数(req) {
  const 块 = []
  let 字节 = 0
  for await (const data of req) {
    字节 += Buffer.byteLength(data)
    检查(字节 <= 70000,'账号请求过长',413)
    块.push(Buffer.from(data))
  }
  let body
  try { body = JSON.parse(Buffer.concat(块).toString()) } catch { throw 错误(400,'无效的账号请求') }
  检查(对象(body) && typeof body.action === 'string' && Object.hasOwn(参数,body.action))
  const {action,expectedId} = body
  检查(Object.keys(body).every(k=>['action','expectedId',...参数[action]].includes(k)))
  检查(expectedId === undefined || 是账号(expectedId))
  if (action === 'saveProfile') {
    检查(是昵称(body.name),'昵称应为 1 到 32 个字符')
    检查(是简介(body.bio),'简介应在 120 个字符以内')
    检查(是头像(body.avatar),'头像应为小于 48 KB 的静态图片')
  }
  if (action === 'recover') 检查(typeof body.code === 'string' && (body.confirm === undefined || typeof body.confirm === 'boolean'))
  if (action === 'switch' || action === 'profile') 检查(是账号(body.id))
  if (action === 'like') 检查(是作品(body) && typeof body.liked === 'boolean')
  if (action === 'seenLikes') 检查(是作品(body) && 正整数(body.through))
  if (action === 'pins') {
    检查(Array.isArray(body.pins) && body.pins.length<=3 && body.pins.every(p=>是作品(p) && Object.keys(p).length === 2))
    检查(new Set(body.pins.map(p=>p.kind+':'+p.id)).size===body.pins.length)
  }
  return body
}
async function 取建议名(读作者) {
  let 定时
  try {
    const 名 = await Promise.race([读作者?.(),new Promise(resolve=>{定时=setTimeout(resolve,1500)})])
    return typeof 名 === 'string' ? 名.replace(/[\x00-\x1f\x7f]/g,'').trim().slice(0,32).replace(/[\uD800-\uDBFF]$/,'') : ''
  } catch { return '' }
  finally { clearTimeout(定时) }
}
async function 执行(url, body, 请求) {
  const {action,expectedId} = body
  const 当前 = 身份(url, !expectedId && ['me','saveProfile','social','profile','like'].includes(action))
  if (action === 'likeActivity' && !当前) return {items:[]}
  检查(expectedId === undefined ||  当前?.id === expectedId,'市场账号已切换，请刷新',409)
  if (action === 'devices') return 本机列表(当前)
  if (action === 'recover') {
    const token = await 取回身份(url, body.code.trim(), 请求)
    const 数据 = await 我的资料(url, token, 请求)
    检查(数据.recoverable,'此账号不支持恢复码',403)
    检查(数据.recovery,'恢复码无效或已被替换')
    return body.confirm ? 切换(url,当前,token,数据) : {profile:数据.profile}
  }
  检查(当前, '请先打开市场账号',409)
  if (action === 'switch') {
    const 文件 = join(当前.夹,body.id+'.key')
    检查(当前.id === body.id || existsSync(文件) && lstatSync(当前.夹).isDirectory(),'找不到此账号',404)
    const token = 当前.id === body.id ? 当前.token : 读钥(文件)
    检查(编号(token) === body.id,'本机账号备份异常',409)
    return 切换(url,当前,token,await 我的资料(url,token,请求))
  }
  if (action === 'createRecovery') return 设置恢复(url, 当前, 请求)
  if (!['me','saveProfile'].includes(action)) return 市场互动(url,当前,body,请求)
  const { name,bio,avatar } = body
  let 数据
  try {
    数据 = await 我的资料(url,当前.token,请求,action === 'me' ? {action} : {action,name:name.trim(),bio:bio.trim(),avatar})
  } catch (e) {
    if (action === 'me' && 暂不可用(e.status)) {
      检查当前(url,当前)
      return 离线资料(当前)
    }
    throw e
  }
  检查当前(url,当前)
  缓存署名(当前,数据)
  return 数据
}
export function 市场账号HTTP(json, catalogUrl, 读作者, 请求=globalThis.fetch) {
  return async (req,res) => {
    res.setHeader('Cache-Control','no-store')
    if (req.method !== 'POST') return json(res,405,{ok:false,message:'市场账号仅支持 POST 请求'})
    if (!同源请求(req)) return json(res,403,{ok:false,message:'只允许来自本机页面的账号操作'})
    try {
      const body = await 请求参数(req)
      if (body.action === 'dsh') return json(res,200,{ok:true,value:{name:await 取建议名(读作者)}})
      if (['likeActivity','social'].includes(body.action) && !(process.env.BLUEPRINT_STORE_CATALOG_URL ?? catalogUrl)?.trim())
        return json(res,200,{ok:true,value:{items:[],offline:true}})
      const url = 商店地址(catalogUrl)
      const 写入 = !['me','devices','social','profile','manage','likeActivity'].includes(body.action)
      if (写入) {
        检查(!变更中.has(url.href),'账号操作进行中，请稍后再试',409)
        变更中.add(url.href)
      }
      try {
        const value = await 执行(url,body,请求)
        const 当前 = 身份(url)
        if (当前) 校验(!JSON.stringify(value).includes(当前.token))
        return json(res,200,{ok:true,value})
      } finally { if (写入) 变更中.delete(url.href) }
    } catch (e) {
      return json(res,e.账号错误 ? e.status : 500,{ok:false,message:e.账号错误 ? e.message : '无法完成账号操作，请重试'})
    }
  }
}
