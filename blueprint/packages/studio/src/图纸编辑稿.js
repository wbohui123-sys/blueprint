// 每张图纸的编辑画布已经把节点、连线和文字写入本机项目库。
// 这里只保存它对应的模板和未完成状态。切换模板时不删除其他画布。
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { 新建作品, 已改编, 首次写入 } from './私人作品.js'
import { 作品身份, 版本库, 资产指纹, 根据版本标识查找 } from '../../host/src/资产版本.js'
import { 模板草稿夹, 模板们, 模板Of, 模板行, 存图成模板, 用模板 } from '../../host/src/模板.js'
import { 开信息库, 节点们, 连线们, 节点文件, 项目信息, 节点模型, 并行母组Of } from '../../defaults/src/内核/index.js'
import { 独立摆放, 卡片偏移 } from '../../defaults/src/内核/节点.js'

const 记录名 = '.图纸编辑稿.json'
const 是草稿 = 键 => typeof 键 === 'string' && /^图纸草稿-[0-9a-f-]{36}$/.test(键)
export const 是编辑夹 = 根 => 是草稿(basename(根)) && existsSync(模板草稿夹()) && realpathSync(dirname(根)) === realpathSync(模板草稿夹())
// 在自动保存等待期关窗时，库里的图已经比正式模板更新。重开时仅比较会写入模板的字段。
function 画布指纹(根,比较内容=false) {
  const 库 = 开信息库(根)
  if (!库) throw new Error('找不到图纸草稿')
  const 节点 = 节点们(库)
  const 下标 = new Map(节点.map((节,i)=>[节.编号,i]))
  const 组 = new Map()
  const 母组 = 编号=>{
    const 键 = 并行母组Of(库,编号)
    if (!比较内容 || !键) return 键
    if (!组.has(键)) 组.set(键,组.size)
    return 组.get(键)
  }
  const 索引 = 编号=>比较内容 ? 下标.get(编号) : 编号
  const 节们 = 节点.map(({ 编号,名字,类型,专家,上一层,描述,外部 }) => [
    索引(编号),名字,类型,专家,索引(上一层),节点文件(根,编号) || 描述,外部?.模型,节点模型(库,编号),
    母组(编号),独立摆放(库,编号),卡片偏移(库,编号)
  ])
  const 线 = 连线们(库)
  const 关系 = 比较内容 ? 线.map(({从,到})=>[索引(从),索引(到)]).sort() : 线
  return createHash('sha256').update(JSON.stringify([项目信息(库,'图纸方向'),节们,关系])).digest('hex')
}
function 读稿(根) {
  if (!是编辑夹(根) || !lstatSync(根).isDirectory()) throw new Error('图纸草稿路径无效')
  const 文件 = join(根,记录名)
  if (!lstatSync(文件).isFile()) throw new Error('找不到图纸草稿')
  return JSON.parse(readFileSync(文件,'utf8'))
}
function 记稿(根, 记录) {
  const 暂 = join(根,'.写入图纸编辑稿-' + randomUUID())
  try {
    记录.时间 = Math.max(Date.now(),Number(记录.时间 || 0)+1)
    writeFileSync(暂, JSON.stringify(记录), { mode:0o600, flag:'wx', flush:true })
    renameSync(暂,join(根,记录名))
  } finally { rmSync(暂,{ force:true }) }
}
function 稿们() {
  if (!existsSync(模板草稿夹())) return []
  const 夹 = realpathSync(模板草稿夹())
  return readdirSync(夹).filter(是草稿).flatMap(键 => {
    const 根 = join(夹,键)
    try { return [{ 根, 键, 稿:读稿(根) }] }
    catch { return [] } // 单份草稿损坏时仍能继续使用其他图纸。
  })
}
// 恢复操作原子替换目录，即使恢复出的内容与旧稿完全相同，也不接受旧窗口对它的写入。
const 文件代 = 模 => {
  const { ino,birthtimeNs } = lstatSync(模.夹,{bigint:true})
  return String(ino) + '-' + String(birthtimeNs)
}
const 身份 = 模 => ({ 原名:模.名, 一句:模.一句, id:版本库(模.夹).id, hash:资产指纹(模.夹), 文件代:文件代(模),
  受保护:!!模板行(模).受保护 })
const 同版 = (稿,版本) => !稿.仅副本 && 稿.id === 版本.id && 稿.hash === 版本.hash && (!稿.文件代 || 稿.文件代 === 版本.文件代)
// 改名后旧名称可能已经被其他图纸占用。认准版本库，不能借用同名图纸的授权。
function 原图纸(稿) {
  const 列表 = 模板们({只读:true})
  const 原 = 列表.get(稿.原名)
  return 原 && 版本库(原.夹,false)?.id === 稿.id ? 原 : 根据版本标识查找(列表,稿.id)
}
export function 未完成图纸() {
  return 稿们().flatMap(({ 根,键,稿 }) => {
    if (稿.id && !稿.未完成) return []
    const 库 = 开信息库(根)
    const 节 = 库 && 节点们(库)
    if (!节 || !稿.id && !节.length) return []
    return [{ 草稿键:键, 名:稿.显示名 || 稿.名字 || 稿.原名 || 节[0]?.名字 || '', 节点数:节.length, 时间:稿.时间 }]
  }).sort((a,b) => b.时间-a.时间)
}

export function 丢弃图纸草稿({ 草稿键,时间 }) {
  const 项 = 稿们().find(x => x.键 === 草稿键)
  if (!项 || 项.稿.时间 !== 时间 || 项.稿.id && !项.稿.未完成) throw new Error('这份草稿已变化，请刷新后再试')
  // 只撤去编辑记录，不触碰该目录可能另有的项目文件和正式图纸。
  renameSync(join(项.根,记录名),join(项.根,'.已丢弃图纸编辑稿.json'))
  return 未完成图纸()
}

export async function 打开图纸编辑稿({ 名 = '', 草稿键, 重新载入 }, 打开项目) {
  const 列表 = 稿们().sort((a,b) => b.稿.时间 - a.稿.时间)
  let 目标 = null
  if (草稿键 != null) {
    目标 = 列表.find(x => x.键 === 草稿键)
    if (!目标) throw new Error('找不到图纸草稿')
    名 = 目标.稿.原名
  }
  const 模 = 目标?.稿.id ? 原图纸(目标.稿) : 名 && 模板Of(名)
  if (名 && !模) throw new Error(`没有模板「${名}」`)
  const 版本 = 模 && 身份(模)
  const 信息 = 模 && 作品身份(模.夹,模.名)
  if (目标?.稿.id && !目标.稿.未完成 && !同版(目标.稿,版本))
    throw new Error('图纸已变化，请从我的图纸打开当前版本')
  if (模 && !目标 && !重新载入) 目标 = 列表.find(x => 同版(x.稿,版本) && (!信息?.原作 || x.稿.未完成))
  const 路径 = 目标?.根 || join(模板草稿夹(),'图纸草稿-' + randomUUID())
  if (!目标) mkdirSync(路径,{ recursive:true,mode:0o700 })
  if (!lstatSync(路径).isDirectory()) throw new Error('草稿项目路径发生变化')
  const { 根 } = await 打开项目(realpathSync(路径))
  if (realpathSync(根) !== realpathSync(路径)) throw new Error('草稿项目路径发生变化')
  if (!目标 && 模) await 用模板(根,名)
  const 稿 = { ...(目标?.稿 || 版本 || { 原名:'',一句:'' }), 编辑号:randomUUID() }
  if (稿.id && !同版(稿,版本)) {
    稿.原名 = 模.名
    稿.仅副本 = true
    稿.受保护 ||= 版本.受保护
  }
  const 指纹 = 画布指纹(根)
  if (信息?.原作) {
    稿.基线 ??= 画布指纹(根,true)
    稿.已有稿 ??= 已改编(信息.原作,true)
    稿.显示名 = 信息.显示名
  }
  if (稿.图指纹 && 稿.图指纹 !== 指纹) 稿.未完成 = true
  稿.图指纹 = 指纹
  记稿(根,稿)
  return { 根, 模板草稿:{ ...(信息?.显示名 ? {显示名:信息.显示名,原作:信息.原作} : {}), 原名:稿.原名, 名字:稿.名字, 一句:稿.一句, 编辑号:稿.编辑号, 未完成:!!稿.未完成 } }
}

export function 保存图纸编辑稿(根, 要) {
  const 副本 = 要.动作 === '另存模板副本'
  const 原名 = 副本 ? 要.副本来源 : String(要.原名 ?? '')
  if (副本 && (typeof 原名 !== 'string' || !原名.trim())) throw new Error('请选择原模板')
  // 旧客户端和图纸大师的提炼草稿仍用原存图接口。
  const 稿 = 是编辑夹(根) ? 读稿(根) : null
  if (稿 && (稿.编辑号 !== 要.编辑号 || 稿.原名 !== 原名)) throw new Error('图纸已在其他窗口打开，请重新打开后编辑')
  const 自动 = !!稿 && 要.自动 === true && !副本
  const 暂存 = (提示,仅副本 = false) => {
    记稿(根,{ ...稿, 名字:要.名, 一句:要.一句, 未完成:true, 仅副本 })
    return { 仅草稿:true, 提示 }
  }
  let 副本来源 = 原名
  if (稿?.id) {
    const 原 = 原图纸(稿)
    const 当前 = 原 && 身份(原)
    if (!当前 || 稿.受保护 && !当前.受保护 || !副本 && !同版(稿,当前)) {
      const 提示 = !当前 ? '找不到原图纸，请先从回收站恢复'
        : 稿.受保护 && !当前.受保护 ? '无法确认原图纸授权' : '图纸已变化，请另存为副本'
      if (自动) return 暂存(提示,true)
      throw new Error(提示)
    }
    副本来源 = 原.名
  }
  if (自动 && !原名) return 暂存('请先为图纸命名')
  const 名 = 自动 ? 原名 : 要.名
  let 模
  try {
    const 原 = 稿?.id && 模板Of(副本来源)
    const 来源 = 原 && 作品身份(原.夹,原.名).原作
    if (来源 && !副本 && 名 === 原.名 && (要.一句 || '').trim() === (原.一句 || '') && 画布指纹(根,true) === 稿.基线) {
      记稿(根,{...稿,图指纹:稿.基线,未完成:false,仅副本:false})
      return {模板:模板行(原)}
    }
    if (原 && (来源 || 副本)) {
      暂存('草稿已保存')
      模 = 首次写入(原,true,名,副本 ? null : 稿.已有稿,name=>
        存图成模板(根,{名:name,原名:name,一句:要.一句,默认方向:要.默认方向,自动}))
    } else if (稿 && !原名 && 要.独立新建===true) {
      模 = 新建作品(true,名,name=>存图成模板(根,{名:name,一句:要.一句,默认方向:要.默认方向}))
    } else 模 = 存图成模板(根,{ 名,一句:要.一句,默认方向:要.默认方向,自动,...(副本 ? {副本来源} : {原名}) })
  } catch (error) {
    if (自动 && error.仅草稿) return 暂存(error.message,error.码===409)
    throw error
  }
  if (稿) 记稿(根,{ ...身份(模), 图指纹:画布指纹(根), 编辑号:稿.编辑号, 时间:稿.时间 })
  return { ...(稿?.基线 && !副本 ? {首次创作:true} : {}), 模板:模板行({ ...模,层:'用户' }) }
}
