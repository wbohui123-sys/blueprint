// 只读解析版本，不载入代码、不安装附卡，也不触发图纸编辑器的重编号或项目创建。
import { createHash } from 'node:crypto'
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse, stringify } from 'yaml'
import { 读插件 } from './插件目录.js'

const 文 = x => String(x ?? '').trim()
const 哈希 = x => createHash('sha256').update(JSON.stringify(x)).digest('hex')
const 合法名 = 名 => typeof 名 === 'string' && 名 && !名.startsWith('.') && !/[\\/:*?"<>|\x00-\x1f]/.test(名)
const 字段 = (对象,名) => Object.fromEntries(名.filter(k => 对象?.[k] != null).map(k => [k,对象[k]]))
function 读岗位(夹) {
  const 文本 = readFileSync(join(夹,'MASTER.md'),'utf8')
  const 头 = 文本.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
  if (!头) throw new Error('无法读取节点版本')
  return {声明:parse(头[1]),正文:文本.slice(头[0].length)}
}
function 写岗位(夹,{声明,正文}) {
  writeFileSync(join(夹,'MASTER.md'),'---\n'+stringify(声明)+'---\n'+正文)
}
const 读图 = 夹 => parse(readFileSync(join(夹,'TEMPLATE.yaml'),'utf8'))
const 写图 = (夹,内容) => writeFileSync(join(夹,'TEMPLATE.yaml'),stringify(内容))
export function 改副本名(夹,名,图纸 = false) {
  const 内容 = 图纸 ? 读图(夹) : 读岗位(夹)
  const 头 = 图纸 ? 内容 : 内容.声明
  if (头.name !== 名) {
    头.name = 名
    if (图纸) 写图(夹,内容)
    else 写岗位(夹,内容)
  }
}

// 调用方已检查整棵目录无链接。只读本层真实文字，不解析外部提示词引用。
function 插槽们(夹) {
  const 结果 = []
  for (const stage of ['节点前','轮前','轮中','轮后']) {
    const 层 = join(夹,'框架',stage)
    if (!existsSync(层)) continue
    for (const 名 of readdirSync(层).sort()) {
      if (!合法名(名)) continue
      const 路 = join(层,名)
      if (!existsSync(join(路,'PLUGIN.md')) || existsSync(join(路,'不要'))) continue
      const 插 = 读插件(路,'用户')
      if (插.代码) continue
      for (const 钩 of 插.钩们) {
        if (钩?.run || !合法名(钩?.text) || !钩.text.endsWith('.md') || 钩.text === 'PLUGIN.md') continue
        const 文件 = join(路,钩.text)
        if (!existsSync(文件) || !lstatSync(文件).isFile()) continue
        const key = 哈希([stage,名,钩.text])
        const 槽 = { key, stage, name:插.标题 || 名, text:readFileSync(文件,'utf8'), timing:钩.when,
          ...字段(钩,['how','cue','match']) }
        结果.push({槽,名,路,文件,单项:插.钩们.length === 1})
      }
    }
  }
  return 结果
}
function 节点预览(夹) {
  const {声明,正文} = 读岗位(夹)
  const externalModels = Object.fromEntries(Object.entries(声明.externalModels ?? {}).map(([k,m]) => [k,字段(m,['model','effort'])]))
  return {name:文(声明.name), summary:文(声明.summary), role:文(正文), agent:声明.agent || 'dsh',
    model:声明.model ? 字段(声明.model,['provider','model','reasoningEffort']) : null,
    externalModels, skills:Array.isArray(声明.skills) ? 声明.skills.map(文) : [], slots:插槽们(夹).map(x => x.槽)}
}
const 键 = (节,i) => 文(节.key ?? 节.键) || 'n'+(i+1)
const 名称 = 节 => 文(节.name ?? 节.名字)
const 卡名 = 节 => 文(节.master ?? 节.大师)
function 图纸预览(夹) {
  const 图 = 读图(夹), 卡们 = new Map()
  const nodes = 图.nodes.map((节,i) => {
    const master = 卡名(节)
    if (合法名(master) && !卡们.has(master)) {
      const 路 = join(夹,'大师',master)
      if (existsSync(join(路,'MASTER.md'))) 卡们.set(master,节点预览(路))
    }
    const model = 节.model ?? 节.模型, external = 节.externalModel ?? 节.外部模型
    // 版本列表只比较文字内容，不随预览或变化摘要传出原文。
    const 文字 = [节.experience ?? 节.经验,节.promptBlocks ?? 节.提示块,节.skillTexts ?? 节.技能文本]
    return {key:键(节,i),name:名称(节),stableId:节.stableId ?? 节.稳定标识,description:文(节.description ?? 节.描述),
      ...(文字.some(x=>x?.length) && {textHash:哈希(文字)}),
      type:文(节.type ?? 节.类型) || '普通',master,after:文(节.after ?? 节.接在),parallelGroup:文(节.parallelGroup ?? 节.并行母组),
      ...(model && {model:字段(model,['provider','model','reasoningEffort'])}),
      ...(external && {externalModel:字段(external,['model','effort'])}),
      position:节.position ?? 节.独立摆放,offset:节.offset ?? 节.卡片偏移,
      ...(卡们.has(master) && {card:卡们.get(master)})}
  })
  const 按键 = new Map(nodes.map(x=>[x.key,x]))
  const links = 图.links?.map(x=>({from:文(x.from ?? x.从),to:文(x.to ?? x.到)})) ?? nodes.flatMap(x=>{
    const 母 = 按键.get(x.after)
    if (!母) return []
    const 上层 = 母.parallelGroup ? nodes.filter(y=>y.parallelGroup === 母.parallelGroup) : [母]
    return 上层.map(y=>({from:y.key,to:x.key}))
  })
  return {name:文(图.name),summary:文(图.summary),direction:图.direction ?? 'horizontal',nodes,links}
}
export const 读取历史内容 = (夹,图纸) => 图纸 ? 图纸预览(夹) : 节点预览(夹)

const 不同 = (a,b) => JSON.stringify(a) !== JSON.stringify(b)
const 取配置 = 节 => 字段(节,['name','type','master','description','model','externalModel','card','textHash'])
function 关系(图) {
  const 编号 = new Map(图.nodes.map((x,i)=>[x.key,i]))
  const 组 = new Map()
  const 归属 = 图.nodes.map(x => {
    if (x.parallelGroup && !组.has(x.parallelGroup)) 组.set(x.parallelGroup,组.size)
    return [编号.get(x.after),组.get(x.parallelGroup)]
  })
  return [归属,图.links.map(x=>[编号.get(x.from),编号.get(x.to)]).sort()]
}
function 唯一节点索引(们,字段) {
  const 表 = new Map()
  for (const 节 of 们) {
    const 值 = 节[字段]
    if (值) 表.set(值,表.has(值) ? null : 节)
  }
  return 表
}
// 旧图纸可能没有稳定标识，编辑器重开后又会重新编号。先配对已有标识，
// 再按旧编号与名称、两边唯一的名称回退，避免把另一个同名节点当成原件。
export function 图纸节点配对(旧,新) {
  const 配对 = new Map(), 已用 = new Set()
  for (const 字段 of ['stableId','key','name']) {
    const 以前 = 唯一节点索引(旧.nodes,字段), 现在 = 唯一节点索引(新.nodes,字段)
    for (const [值,原] of 以前) {
      const 节 = 现在.get(值)
      if (!原 || !节 || 配对.has(原.key) || 已用.has(节.key)) continue
      if (字段 !== 'stableId' && (原.stableId && 节.stableId || !原.name || 原.name !== 节.name)) continue
      配对.set(原.key,节.key)
      已用.add(节.key)
    }
  }
  return 配对
}
export function 版本变化摘要(旧,新) {
  const 变化 = []
  if (新.nodes) {
    const 配对 = 图纸节点配对(旧,新)
    const 现有 = new Map(新.nodes.map(x=>[x.key,x]))
    const 剩余 = new Set(新.nodes), 移除 = [], 修改 = [], 同序 = []
    let 移动 = 旧.direction !== 新.direction
    for (const 原 of 旧.nodes) {
      const 节 = 现有.get(配对.get(原.key))
      if (!节) { 移除.push(原); continue }
      剩余.delete(节)
      同序.push(节)
      if (不同(取配置(原),取配置(节))) 修改.push(节)
      if (不同([原.offset,原.position],[节.offset,节.position])) 移动 = true
    }
    for (const [动作,们] of [['新增',[...剩余]],['删除',移除],['修改',修改]]) {
      if (们.length) 变化.push(动作 + (们.length === 1 ? '「'+们[0].name+'」' : 们.length+' 个节点'))
    }
    if (!剩余.size && !移除.length && 不同(关系(旧),关系({...新,nodes:同序}))) 变化.push('调整了节点连接')
    if (移动) 变化.push('调整了图纸布局')
  } else {
    if (旧.role !== 新.role) 变化.push('修改了岗位职责')
    if (旧.agent !== 新.agent) 变化.push('切换了 Agent')
    if (不同(旧.model,新.model) || 不同(旧.externalModels,新.externalModels)) 变化.push('更换了模型设置')
    if (不同(旧.skills,新.skills)) 变化.push('调整了技能')
    if (不同(旧.slots,新.slots)) 变化.push('修改了高级插槽')
  }
  if (旧.name !== 新.name) 变化.push('修改了名称')
  if (旧.summary !== 新.summary) 变化.push('修改了简介')
  return 变化
}

// 仅比较可分发内容。图纸里的显示编号重新生成、隐藏安装元数据变化不触发新版提示。
const 缓存 = new Map()
export function 分发指纹(夹) {
  const 目录们 = []
  function 检查(路径) {
    if (!lstatSync(路径).isDirectory()) throw new Error('目录无效')
    for (const 名 of readdirSync(路径).sort()) {
      if (名.startsWith('.')) continue
      const 路 = join(路径,名), stat = lstatSync(路)
      if (stat.isDirectory()) 检查(路)
      else if (stat.isFile()) 目录们.push([路,stat.ctimeMs,stat.mtimeMs,stat.size])
      else throw new Error('版本内容不能包含链接或特殊文件')
    }
  }
  检查(夹)
  const stamp = 哈希(目录们)
  const 旧 = 缓存.get(夹)
  if (stamp === 旧?.stamp) return 旧.hash
  const 钩 = ({key,...内容}) => 内容
  const 卡 = x => x && {...字段(x,['role','model','agent','skills']),slots:x.slots.map(钩)}
  const 稿 = 读取历史内容(夹,existsSync(join(夹,'TEMPLATE.yaml')))
  const hash = 哈希(稿.nodes ? [稿.direction,关系(稿),稿.nodes.map(x=>[
    x.name,x.type,x.master,x.description,x.model,x.externalModel,x.position,x.offset,卡(x.card),x.textHash
  ])] : 卡(稿))
  if (缓存.size >= 512) 缓存.delete(缓存.keys().next().value)
  缓存.set(夹,{stamp,hash})
  return hash
}

function 同步字段(目标,源,键们) {
  for (const key of 键们) {
    if (Object.hasOwn(源,key)) 目标[key] = 源[key]
    else delete 目标[key]
  }
}
function 恢复图中节点(现夹,旧夹,{nodeKey,targetKey}) {
  const 现 = 读图(现夹), 旧 = 读图(旧夹)
  const 原 = 旧.nodes.find((x,i)=>键(x,i) === nodeKey)
  if (!原) throw new Error('找不到选中的历史节点')
  const 位置 = 图 => ({nodes:图.nodes.map((x,i)=>({key:键(x,i),name:名称(x),stableId:x.stableId ?? x.稳定标识}))})
  const 对应键 = 图纸节点配对(位置(旧),位置(现)).get(nodeKey)
  if (!对应键) throw new Error('无法确定对应的节点，请另存为副本或复制所需文字')
  if (targetKey != null && targetKey !== 对应键) throw new Error('对应节点已变化，请重新打开历史版本')
  const 目标 = 现.nodes.find((x,i)=>键(x,i) === 对应键)
  同步字段(目标,原,['type','类型','master','大师','description','描述','model','模型','externalModel','外部模型',
    'experience','经验','promptBlocks','提示块','skillTexts','技能文本'])
  const 名 = 卡名(原)
  if (合法名(名) && existsSync(join(旧夹,'大师',名,'MASTER.md'))) {
    const 旧卡 = join(旧夹,'大师',名)
    const 根 = join(现夹,'大师')
    mkdirSync(根,{recursive:true})
    let 新名 = 名
    if (现.nodes.some(x=>x !== 目标 && 卡名(x) === 名)) {
      // 同一图纸可能有多个位置共用一份岗位卡。旧配置仅应影响用户选中的位置。
      if (existsSync(join(根,名,'MASTER.md')) && !不同(节点预览(join(根,名)),节点预览(旧卡))) return 写图(现夹,现)
      for (let i = 1; ; i++) {
        const 尾 = '（恢复'+(i===1?'':i)+'）'
        新名 = 名.slice(0,40-尾.length).replace(/[\uD800-\uDBFF]$/,'').trimEnd()+尾
        if (!existsSync(join(根,新名)) && !现.nodes.some(x=>卡名(x)===新名)) break
      }
      目标.master = 新名
    }
    const 新卡 = join(根,新名)
    rmSync(新卡,{recursive:true,force:true})
    cpSync(旧卡,新卡,{recursive:true})
    改副本名(新卡,新名)
  }
  写图(现夹,现)
}
export function 恢复局部(现夹,旧夹,图纸,part) {
  if (图纸) return 恢复图中节点(现夹,旧夹,part)
  if (part.slotKey) {
    const 原 = 插槽们(旧夹).find(x=>x.槽.key === part.slotKey)
    if (!原) throw new Error('找不到选中的文字插槽')
    const 目标 = 插槽们(现夹).find(x=>x.槽.key === part.slotKey)
    if (目标) return writeFileSync(目标.文件,原.槽.text)
    const 位置 = join(现夹,'框架',原.槽.stage,原.名)
    if (!原.单项 || existsSync(位置)) throw new Error('插槽已变化，请复制需要的文字')
    cpSync(原.路,位置,{recursive:true})
    return
  }
  const 旧 = 读岗位(旧夹), 现 = 读岗位(现夹)
  if (part.field === 'role') 现.正文 = 旧.正文
  else if (part.field === 'model') 同步字段(现.声明,旧.声明,['model','externalModels'])
  else if (['agent','skills'].includes(part.field)) 同步字段(现.声明,旧.声明,[part.field])
  else throw new Error('请选择需要恢复的内容')
  写岗位(现夹,现)
}
