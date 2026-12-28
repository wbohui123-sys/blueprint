import {randomUUID} from 'node:crypto'
import {cpSync,existsSync,mkdirSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {作品身份,改编来源,版本库,资产指纹,附卡过滤,改副本名,命名版本} from '../../host/src/资产版本.js'
import {模板们,模板Of,用户模板夹} from '../../host/src/模板.js'
import {大师们,大师Of,大师夹,认大师名} from '../../host/src/大师.js'

export function 已改编(来源,图纸) {
  if (!来源) return []
  return [...(图纸 ? 模板们 : 大师们)({只读:true}).values()].flatMap(x=>{
    if (x.自带 || x.层 === '自带') return []
    const 行 = 作品身份(x.夹,x.名)
    return 行.改编自?.id === 来源.id && 行.改编自.store === 来源.store && 行.作品标识 ? [行.作品标识] : []
  }).sort()
}

// 一次写入只清理由它创建、且仍持有相同标识的目标。
export function 首次写入(资产,图纸,名,基线,写) {
  const 来源 = 作品身份(资产.夹,资产.名).原作
  if (来源 && 基线 != null && 已改编(来源,图纸).some(id=>!基线.includes(id)))
    throw Object.assign(new Error('已有其他窗口保存了私人稿，请打开已有稿或另存为副本'),{码:409,仅草稿:true})
  const {name,assetId} = 创建副本(资产,图纸,名)
  const 夹 = join(图纸 ? 用户模板夹() : 大师夹(),name)
  const 清理 = () => {
    const 库 = existsSync(夹) && 版本库(夹,false)
    if (库?.id === assetId) {
      rmSync(夹,{recursive:true})
      rmSync(库.根,{recursive:true,force:true})
    }
  }
  try {
    const 结果 = 写(name,清理)
    return 结果?.then ? 结果.catch(e=>{清理();throw e}) : 结果
  } catch(e) { 清理(); throw e }
}

// 显示标题不占用名称空间。仅当旧路径冲突时才为本机寻址分配后缀。
function 内部名称(图纸,显示名) {
  const 根 = 图纸 ? 用户模板夹() : 大师夹()
  let name = 显示名
  while (existsSync(join(根,name)) || (图纸 ? 模板Of(name) : 大师Of(name)))
    name = 认大师名(显示名.slice(0,28).trimEnd()+' · '+randomUUID().slice(0,8))
  return name
}
export function 新建作品(图纸,标题,写,改编自) {
  const 显示名 = 认大师名(标题)
  const 名 = 内部名称(图纸,显示名)
  const 作品 = 写(名)
  const 库 = 版本库(作品.夹)
  if (显示名!==名 || 改编自) writeFileSync(join(库.根,'作品.json'),JSON.stringify({内部名:名,显示名,改编自}),{flag:'wx',mode:0o600})
  return 作品
}

export function 创建副本(资产,图纸,新名,原夹 = 资产.夹) {
  const 身份 = 作品身份(原夹,资产.名)
  const 显示名 = 认大师名(新名 === 资产.名 ? 身份.显示名 || 新名 : 新名)
  const 根 = 图纸 ? 用户模板夹() : 大师夹()
  const name = 内部名称(图纸,显示名)
  const 目标 = join(根,name), 临时 = join(根,'.副本-'+randomUUID())
  资产指纹(资产.夹)
  mkdirSync(根,{recursive:true})
  let 库
  try {
    cpSync(资产.夹,临时,{recursive:true,filter:附卡过滤})
    改副本名(临时,name,图纸)
    const 改编自 = 改编来源(资产,图纸,原夹,身份)
    const 来源 = join(临时,'.商店.json')
    const 受限 = [join(原夹,'.商店.json'),来源].some(路=>existsSync(路) && JSON.parse(readFileSync(路,'utf8')).protected)
    if (受限) writeFileSync(来源,JSON.stringify({kind:图纸?'blueprint':'node',id:randomUUID(),version:改编自?.version || '1',protected:true,copy:true}))
    else rmSync(来源,{force:true})
    库 = 版本库(临时)
    writeFileSync(join(库.根,'作品.json'),JSON.stringify({内部名:name,显示名,改编自}),{flag:'wx',mode:0o600})
    if (身份.原作) 命名版本({夹:临时},'current',('创建时的原作 · @'+(改编自.author || '原作者')+' v'+改编自.version).slice(0,80))
    renameSync(临时,目标)
    return {name,assetId:库.id}
  } catch(e) {
    if (库) rmSync(库.根,{recursive:true,force:true})
    throw e
  } finally { rmSync(临时,{recursive:true,force:true}) }
}
