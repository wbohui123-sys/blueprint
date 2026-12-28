import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, basename } from 'node:path'
import { homedir } from 'node:os'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { 版本库, 发布标记, 资产指纹, 本地历史, 存快照, 恢复快照 } from '../../host/src/资产版本.js'
import * as 历史 from '../../host/src/资产版本.js'
import { 图纸节点配对 } from '../../host/src/历史内容.js'
import { 大师们, 大师Of, 自带大师Of, 读大师, 固定大师们, 认大师名 } from '../../host/src/大师.js'
import { 读插件, 是挂载技能 } from '../../host/src/插件目录.js'
import { 时刻键, 时刻们 } from '../../host/src/条.js'
import { 模板们, 模板Of, 读模板, 模板节点设置入包, 模板方向入包 } from '../../host/src/模板.js'
import { Agent按类型 } from '../../defaults/src/外部agent/目录.js'
import { 创建副本 } from './私人作品.js'
import { 商店键 } from './商店状态.js'
import { 校验商店目录, 有界JSON, 单件作品上限, 含节点文字 } from './商店入口.js'

function 要(条件, 话) { if (!条件) throw new Error(话) }
export function 作者文件(url, 建立 = true) {
  const 根 = process.env.BLUEPRINT_STORE_IDENTITY_DIR || join(homedir(), '.blueprint', 'store-authors')
  const 文件 = join(根, createHash('sha256').update(url.href).digest('hex') + '.key')
  if (!建立) return existsSync(文件) ? 文件 : null
  mkdirSync(根, { recursive: true, mode: 0o700 })
  if (!existsSync(文件)) writeFileSync(文件, randomBytes(32).toString('base64url'), { flag: 'wx', mode: 0o600 })
  return 文件
}
async function 商店操作(地址, body, 本次凭据) {
  要(地址, '尚未配置远程商店')
  const url = new URL('manage', 地址)
  要(url.protocol === 'https:' || (url.protocol === 'http:' && ['127.0.0.1','localhost','[::1]'].includes(url.hostname)), '商店需要 HTTPS')
  const key = 本次凭据 ?? readFileSync(作者文件(url), 'utf8').trim()
  let response
  try {
    response = await fetch(url, { method:'POST', headers:{ Authorization: 'Bearer ' + key, 'Content-Type':'application/json' },
      body:JSON.stringify(body), redirect:'error', cache:'no-store', signal:AbortSignal.timeout(15000) })
  } catch { throw new Error('商店暂时无法连接，请刷新确认发布状态') }
  const data = await 有界JSON(response,body.action==='inspect' ? 单件作品上限 : undefined)
  if (!response.ok) throw Object.assign(new Error(data.message || '商店暂不可用'), { rejected:response.status >= 400 && response.status < 500 })
  return data
}
function 检查来源(夹) {
  const 文件 = join(夹, '.商店.json')
  if (existsSync(文件)) 要(!JSON.parse(readFileSync(文件,'utf8')).protected, '授权下载的内容不能再次发布')
}
function 文字槽(夹, 已带技能正文 = false) {
  const 根 = join(夹, '框架'), slots = []
  if (!existsSync(根)) return slots
  for (const stage of ['节点前','轮前','轮中','轮后']) {
    const 层 = join(根, stage)
    if (!existsSync(层)) continue
    for (const 项 of readdirSync(层, { withFileTypes:true })) {
      if (!项.isDirectory() || 项.name.startsWith('.')) continue
      const 路 = join(层, 项.name)
      if (existsSync(join(路,'不要'))) continue
      const 插 = 读插件(路,'用户')
      要(!插.错们.length && !插.代码 && 插.钩们.length, '仅支持发布文字插槽')
      for (const 钩 of 插.钩们) {
        if (已带技能正文 && 是挂载技能(钩)) continue
        const timing = 时刻键(钩)
        要(!钩.run && (!钩.how || 钩.how === 'insert') && Object.hasOwn(时刻们,timing) && typeof 钩.text === 'string' &&
          basename(钩.text) === 钩.text && !钩.text.startsWith('.') && 钩.text.endsWith('.md'), '仅支持本地文字插槽')
        slots.push({ stage, timing, name: 插.标题 || 插.名, text:readFileSync(join(路,钩.text),'utf8'), cue:钩.cue })
      }
    }
  }
  return slots
}
// 引用放在投稿的独立字段，仅提交可核对的公开编号与版本。旧商店仍按原格式读取下载包。
function 附卡来源(大,hash,地址) {
  try {
    const 原=历史.作品身份(大.夹).原作
    if (原?.kind==='node' && 原.store===商店键(地址)) return {id:原.id,version:原.version}
    // 自己的已发布节点装进图纸时没有商店安装记录。附卡必须与本机发布原件相同。
    const 本机=大师Of(大.名), live=本机 && 发布标记(本机.夹)?.live
    if (live?.access==='free' && 资产指纹(本机.夹)===hash)
      return {id:版本库(本机.夹,false).id,version:live.version}
  } catch { /* 来源不完整的旧附卡仍可正常发布。 */ }
}
function 发布包(资产, 头, 图纸, 地址, 来源) {
  const 节点 = (大, meta) => {
    检查来源(大.夹)
    const 已带技能正文 = 图纸 && 资产.节点们.some(x => x.大师 === 大.名 && x.技能文本?.length)
    return { ...meta, role:大.岗位页, agent:大.Agent, model:大.模型, skills:大.技能们, software:[], slots:文字槽(大.夹,已带技能正文), deliverable: meta.summary }
  }
  检查来源(资产.夹)
  if (!图纸) return { resource:校验商店目录({ nodes:[节点(资产,头)], blueprints:[] }).nodes[0] }
  const 卡们 = new Map()
  const nodes = 资产.节点们.map(x => {
    if (x.大师 && !固定大师们.includes(x.大师) && !卡们.has(x.大师)) {
      const 大 = 资产.大师们.includes(x.大师) ? 读大师(join(资产.夹,'大师',x.大师)) : 自带大师Of(x.大师)
      要(大 && 大.名 === x.大师, '图纸缺少节点「' + x.大师 + '」，请在修改中补齐后保存')
      const hash = 资产指纹(大.夹)
      if (来源) {
        const ref=附卡来源(大,hash,地址)
        if (ref) 来源.push({pin:'pin-'+hash,...ref})
      }
      卡们.set(x.大师, 节点(大, { ...头, name:大.名, summary:大.一句 || 大.名, id:'pin-' + hash, version:hash.slice(0,12) }))
    }
    return { key:x.键, name:x.名字, type:x.类型, master:x.大师, after:x.接在, parallelGroup:x.并行母组, description:x.描述,
      ...模板节点设置入包(x) }
  })
  const dependencies = [...new Set(nodes.map(x => Agent按类型[x.type]?.名 || 'DeepSeek Harness'))]
  const links = 资产.连线们?.map(x => ({ from:x.从, to:x.到 }))
  const 校验 = 校验商店目录({ nodes:[...卡们.values()], blueprints:[{ ...头, nodes, direction:模板方向入包(资产.图纸方向), output:头.summary, dependencies,
    ...(links ? { links } : {}) }] })
  return { resource:校验.blueprints[0], nodes:校验.nodes }
}
function 核对投稿(kind, 包) {
  校验商店目录(kind === 'node' ? { nodes:[包.resource], blueprints:[] } : { nodes:包.nodes, blueprints:[包.resource] })
}
function 预览(资产, 图纸) {
  if (图纸) {
    const 名字 = new Map(资产.节点们.map(x => [x.键,x.名字]))
    const 结构 = 资产.节点们.map(x => [
      (名字.has(x.接在) ? 名字.get(x.接在) + ' → ' : '') + x.名字,
      x.大师 || x.类型, x.描述
    ].filter(Boolean).join(' · '))
    const 附卡 = 资产.大师们.map(名 => {
      const 卡 = 读大师(join(资产.夹,'大师',名))
      return 卡 ? '【' + 名 + '】\n' + 预览(卡,false) : ''
    })
    return [资产.一句, 结构.join('\n'), ...附卡].filter(Boolean).join('\n\n')
  }
  let 槽
  try { 槽 = 文字槽(资产.夹).map(x => x.name + ' · ' + x.text) } catch { 槽 = ['包含其他类型插槽'] }
  return [资产.一句, 资产.岗位页, ...槽].filter(Boolean).join('\n\n')
}
const 锁 = new Set()

// 新设备只管理已经存在的市场条目。按发布时的 UUID 和原作者凭据查询，
// 不按展示名创建或绑定本机原稿，也不动本机版本记录和封面。
async function 异地管理(请求, 地址) {
  const {kind,assetId:id,action,version,revision,key,image,display,showcase,previousKey} = 请求
  要(['status','media','upload','showcase','cancel','withdraw'].includes(action),'更新版本请回到保存原稿的设备。')
  要(地址,'尚未配置远程商店')
  const 文件 = 作者文件(new URL('manage',地址),false)
  要(文件,'请先打开市场账号')
  const 凭据 = readFileSync(文件,'utf8').trim()
  const 操作 = async 参数 => {
    要(readFileSync(文件,'utf8').trim()===凭据,'市场账号已切换，请刷新')
    const data = await 商店操作(地址,{kind,id,...参数},凭据)
    要(readFileSync(文件,'utf8').trim()===凭据,'市场账号已切换，请刷新')
    return data
  }
  const 可见状态 = data => {
    const {live,pending,history,author,managementSupported,mediaSupported,textBlueprints} = data
    要(Array.isArray(history) && (!live || live.id===id) && (!pending || pending.id===id),'商店状态异常')
    return {assetId:id,remoteOnly:true,live,pending,history,author,managementSupported,mediaSupported,textBlueprints}
  }
  要(!锁.has(id),'正在同步，请稍后重试')
  锁.add(id)
  try {
    // 旧商店对从未发布过的 id 也会返回空状态，不能据此允许暂存图片。
    const 状态 = 可见状态(await 操作({action:'status'}))
    要(状态.live || 状态.pending || 状态.history.length,'找不到原作品，请检查是否已移入回收站')
    if (action==='status') return 状态
    if (action==='cancel') {
      要(状态.pending && 状态.pending.revision===revision,'待审内容已变化')
      return 可见状态(await 操作({action,revision}))
    }
    if (action==='withdraw') {
      要(状态.live && 状态.live.version===version,'当前上架版本已变化')
      return 可见状态(await 操作({action,version}))
    }
    要(状态.mediaSupported && (状态.live || 状态.pending),'当前商店暂不支持修改展示信息')
    if (action==='media') {
      要(key && (状态.pending || 状态.live).showcase?.key===key,'展示资料已变化，请刷新')
      return await 操作({action,key})
    }
    要(状态.live && !状态.pending,'上架版本或待审内容已变化，请刷新')
    if (action==='upload') {
      要(typeof image==='string' && image.length<=2048023,'图片过大，请换一张图片')
      return await 操作({action,image})
    }
    要(状态.live.version===version && (!display || 状态.managementSupported),'展示资料已变化，请刷新')
    return 可见状态(await 操作({action,version,display,showcase,previousKey,revision:randomUUID()}))
  } finally { 锁.delete(id) }
}

export async function 版本操作(请求, 地址, 读作者) {
  const { kind, name, grantId, revision } = 请求
  let { action, version, access } = 请求
  let 待替换 = 请求.replaceRevision
  const 图纸 = kind === 'blueprint'
  要(图纸 || kind === 'node','未知类型')
  if (请求.fromAccount === true) 要(typeof 请求.assetId==='string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(请求.assetId),'找不到原作品，请检查是否已移入回收站')
  // 项目来源和打开的面板按稳定标识寻址。重命名后也不能误操作后来创建的同名作品。
  const 资产 = 请求.assetId
    ? 历史.根据版本标识查找(图纸 ? 模板们({只读:true}) : 大师们({只读:true}), 请求.assetId)
    : 图纸 ? 模板Of(name) : 大师Of(name)
  if (!资产 && 请求.fromAccount === true) return 异地管理(请求,地址)
  if (请求.assetId) 要(资产 && 版本库(资产.夹,false)?.id === 请求.assetId, '找不到原作品，请检查是否已移入回收站')
  if (action === 'copy') {
    要(资产, '原件不存在，请刷新后重试')
    if (请求.key === 'current') {
      要(请求.hash === 资产指纹(资产.夹),'当前内容已变化，请重新打开')
    } else if (请求.key) {
      const 路 = 历史.历史源(资产,请求.key)
      // 原件现有的授权保护不能因取回早期版本而消失。
      return 创建副本({ ...资产, 夹:路 },图纸,请求.newName,资产.夹)
    }
    return 创建副本(资产, 图纸, 请求.newName)
  }
  要(资产 && !资产.自带 && 资产.层 !== '自带' && (图纸 || !固定大师们.includes(资产.名)), '请选择个人模板或自定义节点')
  // 未发布作品的状态检查不创建版本库，也不连接商店。
  if (action === 'badge') {
    const 标记 = 发布标记(资产.夹) || {}
    const 来源 = join(资产.夹, '.商店.json')
    if (existsSync(来源) && JSON.parse(readFileSync(来源,'utf8')).protected) return { protected:true }
    return { modified:!!标记.active && 历史.版本有修改(资产.夹), live:标记.live, pending:标记.pending, last:标记.history?.at(-1)?.version,
      needsSync:!!标记.active && !标记.live && !标记.pending }
  }
  const { id, 根 } = 版本库(资产.夹)
  const 记录 = join(根,'上架.json')
  const 身份 = 历史.作品身份(资产.夹,资产.名)
  let 商店名 = 发布标记(资产.夹)?.商店名 || 身份.显示名 || 资产.名
  const 写标记 = data => {
    const 暂 = 记录 + '.' + randomUUID()
    writeFileSync(暂, JSON.stringify(data), { mode:0o600 })
    renameSync(暂, 记录)
  }
  const 同步标记 = data => {
    // 本地历史只需版本索引。作者凭据、授权码、审核队列均不进入快照或提示栏。
    const 条目 = data.pending || data.live
    const 显示名 = 条目?.name
    const 封面 = 条目?.showcase && (条目.showcase.cover ? {id:条目.id,key:条目.showcase.key} : null)
    写标记({ history:data.history, store:商店键(地址), 封面, ...(显示名 && 显示名 !== 资产.名 ? { 商店名:显示名 } : {}), live:data.live && {version:data.live.version,access:data.live.access},
      pending:!!data.pending, ...(data.pending && {pendingRevision:data.pending.mediaOnly ? data.history.at(-1)?.revision : data.pending.revision, pendingVersion:data.pending.version}), active:!!(data.live || data.pending), label:data.pending ? '待审核' : data.live ? (data.live.access === 'free' ? '公开' : '授权') + ' v' + data.live.version : '' })
  }
  // 操作展示资料不需要读取本机岗位、插槽或尚未发布的修改。
  const hash = ['upload','media','showcase'].includes(action) ? undefined : 资产指纹(资产.夹)
  if (身份.原作 && ['restore','visibility','publish','update','briefing','reviewText'].includes(action)) {
    检查来源(资产.夹)
    throw new Error('请先修改或另存为自己的作品')
  }
  const 有文字 = 图纸 && 含节点文字(资产)
  if (action === 'reviewText') {
    要(有文字 && 请求.hash===hash, '图纸已变化，请重新打开')
    检查来源(资产.夹)
    const 节 = 资产.节点们.find(x=>x.键===请求.nodeKey)
    要(节, '找不到图纸节点')
    const 卡 = 节.大师 && !固定大师们.includes(节.大师) && (资产.大师们.includes(节.大师) ? 读大师(join(资产.夹,'大师',节.大师)) : 自带大师Of(节.大师))
    return {description:节.描述,role:卡?.岗位页,slots:卡 ? 文字槽(卡.夹,节.技能文本?.length) : [],
      ...模板节点设置入包(节)}
  }
  if (action === 'briefing') {
    检查来源(资产.夹)
    const 状态 = 发布标记(资产.夹)
    const 现 = 历史.版本预览(资产,'current',图纸)
    const 上次 = 状态?.history?.at(-1)
    const key = 上次 && '发布-' + 上次.revision
    const 旧 = key && /^[0-9a-f-]{36}$/.test(上次.revision) && existsSync(join(根,key)) ? 历史.版本预览(资产,key,图纸) : null
    const changes = 旧 ? 历史.版本变化摘要(旧,现) : []
    const 附带 = [...new Map((现.nodes || []).filter(n=>n.card).map(n=>[n.master,n.card])).values()]
    const cards = 图纸 ? 附带 : [现]
    const dependencies = 图纸 ? [...new Set(现.nodes.map(n=>Agent按类型[n.type]?.名 || 'DeepSeek Harness'))] : [现.agent]
    // 面板只需要数量、公开结构和变化摘要，不传岗位正文、模型凭据或插槽原文。
    return { id,hash,name:身份.显示名 || 资产.名,summary:资产.一句 || 商店名,changes,dependencies,
      ...(有文字 && {textCount:资产.节点们.reduce((n,x)=>n+(x.经验?.length || 0),0)}),
      modified:历史.版本有修改(资产.夹,状态),cards:附带.length,slots:cards.reduce((n,x)=>n+x.slots.length,0),
      ...(图纸 ? {direction:现.direction,links:现.links,nodes:现.nodes.map(({key,name,type,after,parallelGroup})=>({key,name,type,after,parallelGroup}))}
        : {agent:现.agent}) }
  }
  if (action === 'history') {
    return { ...历史.版本列表(资产,图纸), id, hash, name:资产.名, ...身份 }
  }
  if (action === 'revision') {
    const 旧 = 历史.版本预览(资产,请求.key,图纸)
    if (!图纸) return 旧
    要(!请求.hash || 请求.hash === hash,'当前内容已变化，请重新打开')
    const 当前 = 历史.版本预览(资产,'current',true)
    return { ...旧, matches:[...图纸节点配对(旧,当前)] }
  }
  if (action === 'label') {
    要(!锁.has(id) && hash === 请求.hash,'当前内容已变化，请重新打开')
    要(typeof 请求.label === 'string' && 请求.label.length <= 60 && !/[\x00-\x1f]/.test(请求.label),'版本名称无效')
    const key = 历史.命名版本(资产,请求.key,请求.label.trim())
    return {key}
  }
  if (action === 'local') {
    const 标记 = existsSync(记录) ? JSON.parse(readFileSync(记录, 'utf8')) : {}
    return { hash, summary:资产.一句, history:本地历史(根).filter(key=>!key.endsWith(hash)).map(key => ({ key, time:Number(key.split('-')[1]) })),
      released:标记.history || [], live:标记.live, pending:标记.pending, needsSync:!!标记.active && !标记.live && !标记.pending }
  }
  if (action === 'restore' || action === 'preview') {
    const key = 请求.key
    const 路 = 历史.历史源(资产,key)
    const 旧 = 图纸 ? 读模板(路) : 读大师(路)
    要(旧,'本机没有这份版本')
    if (action === 'preview') return { text:预览(旧,图纸) }
    要(hash === 请求.hash && !锁.has(id),'当前内容已变化，请重新打开')
    恢复快照(资产,路,图纸,请求.part)
    return { restored:true }
  }
  要(!锁.has(id),'正在同步，请稍后重试')
  锁.add(id)
  try {
    if (action === 'upload' || action === 'media') {
      检查来源(资产.夹)
      if (action === 'upload') 要(typeof 请求.image === 'string' && 请求.image.length <= 2048023,'图片过大，请换一张图片')
      return 商店操作(地址,{ id,kind,action,...(action === 'upload' ? { image:请求.image } : { key:请求.key }) })
    }
    if (['inspect','approve','reject'].includes(action)) {
      const ref = { id:请求.target, kind:请求.targetKind, revision }
      if (action !== 'reject') {
        const 包 = await 商店操作(地址,{ ...ref, action:'inspect' })
        核对投稿(ref.kind, 包)
        if (action === 'inspect') return { text:JSON.stringify(包,null,2) }
      }
      return await 商店操作(地址,{ ...ref, action })
    }
    const 展示参数 = 请求.showcase === undefined ? {} : { showcase:请求.showcase, previousKey:请求.previousKey }
    const 需署名 = action === 'publish' || action === 'sync' || action === 'visibility' && 请求.visible === true
      || action === 'status' && 请求.authorDefault === true
    const 署名 = 名 => typeof 名 === 'string' && 名.trim() !== 'Blueprint 用户' ? 名.trim() : ''
    const 发布者 = 署名(请求.author) || (需署名 ? 署名(await 读作者?.()) : '')
    // 卡片传目标状态，不将过期的本地标记反转为新的公开请求。
    if (action === 'visibility' || action === 'sync') {
      const 更新 = action === 'sync'
      if (!更新) 要(typeof 请求.visible === 'boolean','请选择公开范围')
      const 操作 = async params => {
        const state = await 商店操作(地址,{id,kind,...params})
        同步标记(state)
        return state
      }
      // 商店按已验证的作者身份核对名称，公开目录里的同名作品可以属于别人。
      const listingName = !更新 && 请求.visible ? (请求.listingName === undefined ? 商店名 : 认大师名(请求.listingName)) : undefined
      let state = await 操作({action:'status', listingName, author:listingName && 发布者 || undefined})
      if (!更新 && !请求.visible) {
        if (state.pending) {
          const key = state.pending.revision
          state = await 操作({action:'cancel',revision:key})
          if (/^[0-9a-f-]{36}$/.test(key)) rmSync(join(根,'发布-' + key), { recursive:true, force:true })
        }
        if (state.live) state = await 操作({action:'withdraw',version:state.live.version})
        return state
      }
      const 上次 = state.pending || state.live
      if (更新 && (!上次 || state.pending?.mediaOnly)) return state
      if (更新 && 上次.access !== 'free' && state.openPublishing !== false) return state
      if (!更新 && 上次) {
        要(!请求.showcase,'已发布，请从编辑器修改展示资料')
        return state
      }
      if (!更新) {
        检查来源(资产.夹)
        商店名 = listingName
        if (state.suggestedName) return { nameConflict:true, suggestedName:state.suggestedName }
      } else 商店名 = 上次.name || 商店名
      要(hash === 资产指纹(资产.夹), '内容已变化，请重试')
      const 最近 = state.history.at(-1)
      const 简介 = 项 => 项.一句?.replace(/\s+/g,' ').trim() || 项.名
      let summary = 上次?.summary || 简介(资产)
      if (更新) {
        const 标识 = state.pending?.revision || 最近?.revision
        要(/^[0-9a-f-]{36}$/.test(标识), '商店状态异常')
        const 已发 = join(根, '发布-' + 标识)
        if (existsSync(已发)) {
          // 旧客户端的显式同步也会跟随自动生成的简介。作者单独编辑过的商店文案保持不变。
          const 旧 = 图纸 ? 读模板(已发) : 读大师(已发)
          if (旧 && 简介(旧) === summary) summary = 简介(资产)
          if (summary === 上次.summary && !历史.版本有修改(资产.夹)) return state
        }
      }
      const last = 最近?.version
      const [主,次] = last ? last.split('.').map(Number) : [1,-1]
      version = 主 + '.' + (次+1)
      access = 更新 ? 上次.access : 请求.access ?? (state.openPublishing === false ? 'restricted' : 'free')
      action = 'publish'
      待替换 = state.pending?.revision
      请求 = { hash, summary,
        preview:上次?.preview, author:发布者 || 署名(上次?.author) || state.author, categories:上次?.categories, tags:上次?.tags }
    }
    要(['status','publish','showcase','cancel','withdraw','issue','revoke'].includes(action),'未知操作')
    const body = { id, kind, action, version, access, grantId, revision }
    if (action === 'showcase') {
      检查来源(资产.夹)
      Object.assign(body, 展示参数, { revision:randomUUID(),display:请求.display,previousKey:请求.previousKey })
      if (请求.display) 要((await 商店操作(地址,{ id,kind,action:'status' })).managementSupported,'当前商店暂不支持修改展示信息')
    }
    const 原作 = 身份.改编自
    if (action === 'publish' && 原作?.kind===kind && 原作.store===商店键(地址) && 原作.id!==id)
      body.source = { id:原作.id,version:原作.version }
    const 需要新版 = 有文字 || body.source || 请求.tags?.length
    if (action === 'publish' && 有文字) 要(请求.confirmText === true && 请求.hash === hash, '请先检查并确认图纸将分享的文字')
    if (action === 'publish' && (需要新版 || 展示参数.showcase !== undefined || 请求.notes || 请求.listingName)) {
      const 状态 = await 商店操作(地址,{ id,kind,action:'status' })
      if (需要新版) 要(状态.textBlueprints, '请先更新 Printhub 服务，再分享文字图纸、标签或改编来源')
      if (展示参数.showcase !== undefined) 要(状态.mediaSupported,'当前商店尚未支持图文发布')
      if (请求.notes) {
        要(状态.managementSupported,'当前商店尚未支持更新说明')
        body.notes = 请求.notes.trim()
      }
      if (请求.listingName) 商店名 = 认大师名(请求.listingName)
      Object.assign(body, 展示参数)
    }
    if (action === 'publish') {
      要(hash === 请求.hash && hash === 资产指纹(资产.夹) && 版本库(资产.夹,false)?.id === id,'内容已变化，请重新打开')
      body.access = access ?? 'free'
      要(['free','restricted'].includes(body.access),'请选择发布范围')
      const summary = 请求.summary?.trim()
      要(summary,'请填写公开简介')
      body.preview = 请求.preview?.trim() || ''
      body.revision = randomUUID()
      if (待替换 != null) {
        要(/^[0-9a-f-]{36}$/.test(待替换), '商店状态异常')
        body.replaceRevision = 待替换
      }
      const 来源 = 图纸 && body.access==='free' ? [] : null
      body.bundle = 发布包(资产, { id, name:商店名, version, summary, scenario:body.preview || summary,
        tags:请求.tags,
        author:署名(请求.author) || 发布者 || 'Blueprint 用户', categories:请求.categories ?? (请求.category ? [请求.category] : []) }, 图纸, 地址, 来源)
      要(Buffer.byteLength(JSON.stringify(body.bundle)) <= 单件作品上限, '作品文字超过 16 MiB，无法发布')
      if (来源?.length) body.nodeSources=来源
      存快照(资产.夹, '发布-' + body.revision)
      写标记({ ...发布标记(资产.夹), active:true, label:'待确认' })
    }
    const data = await 商店操作(地址,body).catch(async error => {
      if (action === 'publish' && error.rejected) {
        rmSync(join(根,'发布-' + body.revision), { recursive:true, force:true })
        const state = await 商店操作(地址,{id,kind,action:'status'}).catch(() => null)
        if (state) 同步标记(state)
      }
      throw error
    })
    要(data && Array.isArray(data.history) && Array.isArray(data.grants),'商店状态异常')
    if (action === 'publish' && 待替换) rmSync(join(根,'发布-' + 待替换), { recursive:true, force:true })
    if (action === 'cancel' && /^[0-9a-f-]{36}$/.test(revision)) rmSync(join(根,'发布-' + revision), { recursive:true, force:true })
    同步标记(data)
    return action === 'status' && 请求.authorDefault === true ? { ...data, assetId:id, defaultAuthor:发布者 || data.author } : data
  } finally { 锁.delete(id) }
}
export function 版本HTTP(json, catalogUrl, 读作者) {
  return async (req,res) => {
    res.setHeader('Cache-Control','no-store')
    if (req.method !== 'POST') return json(res,405,{ok:false})
    if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '') ||
        (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) return json(res,403,{ok:false})
    try {
      let n = 0
      const parts = []
      for await (const part of req) {
        n += part.length
        要(n <= 2101248,'请求过长')
        parts.push(part)
      }
      const 请求 = JSON.parse(Buffer.concat(parts).toString())
      要(请求.action === 'upload' || n <= 65536,'请求过长')
      const value = await 版本操作(请求, process.env.BLUEPRINT_STORE_CATALOG_URL ?? catalogUrl, 读作者)
      return json(res,200,{ ok:true, value })
    } catch (e) { return json(res,400,{ ok:false, message:e.code ? '无法读取或保存版本' : e.message }) }
  }
}

// 只代理配置中商店的固定媒体路径。公开浏览不读取本地作者密钥。
export function 展示HTTP(json,catalogUrl) {
  return async (req,res,rel) => {
    const 路 = /^\/api\/store\/(media|draft)\/([a-f0-9-]{36})\/([a-f0-9-]{36})\/(info|[0-3])$/.exec(rel)
    if (!路 || req.method !== 'GET') return json(res,404,{ok:false})
    const 私有 = 路[1] === 'draft'
    if (私有 && req.headers['sec-fetch-site'] !== 'same-origin') return json(res,403,{ok:false})
    try {
      const 地址 = process.env.BLUEPRINT_STORE_CATALOG_URL ?? catalogUrl
      const url = new URL('media/' + 路.slice(2).join('/'),地址)
      要(url.protocol === 'https:' || (url.protocol === 'http:' && ['127.0.0.1','localhost','[::1]'].includes(url.hostname)), '商店需要 HTTPS')
      const headers = 私有 ? { Authorization:'Bearer '+readFileSync(作者文件(new URL('manage',地址)),'utf8').trim() } : {}
      const 回 = await fetch(url,{ headers,redirect:'error',signal:AbortSignal.timeout(10000) })
      if (!回.ok) {
        await 回.body?.cancel()
        return json(res,回.status === 404 ? 404 : 502,{ok:false})
      }
      res.setHeader('Cache-Control',私有 ? 'no-store' : 'private, no-cache')
      res.setHeader('X-Content-Type-Options','nosniff')
      if (路[4] === 'info') {
        const {description,captions} = await 有界JSON(回)
        要(typeof description === 'string' && description.length <= 4000 && Array.isArray(captions) &&
          captions.length <= 3 && captions.every(x => typeof x === 'string' && x.length <= 200),'图文资料无效')
        return json(res,200,{description,captions})
      }
      要(回.headers.get('content-type') === 'image/webp','图片格式无效')
      const 块 = []
      let n = 0
      for await (const b of 回.body) {
        n += b.length
        要(n <= 1500*1024,'图片过大')
        块.push(b)
      }
      res.writeHead(200,{'Content-Type':'image/webp','Content-Length':n})
      res.end(Buffer.concat(块))
    } catch { return json(res,502,{ok:false}) }
  }
}
