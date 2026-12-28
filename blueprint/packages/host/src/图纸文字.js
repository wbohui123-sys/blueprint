// 图纸只携带可见对话与作者选择的文字能力。恢复时按新编号落到各自的节点，不重放消息。
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { join, resolve, relative, sep } from 'node:path'
import { createHash } from 'node:crypto'
import { stringify } from 'yaml'
import { 层块们, 新块夹 } from './框架.js'
import { 是开场文字, 是挂载技能, 钩子文字, 读插件 } from './插件目录.js'
import { 专家们 } from './专家.js'
import { 作品身份 } from './资产版本.js'
import { 项目信息, 记项目信息 } from '../../defaults/src/内核/库.js'

function 文本(值, 上限) {
  if (typeof 值 !== 'string' || !值.trim() || 值.length > 上限 || 值.includes('\0')) throw new Error('图纸文字格式无效')
  return 值
}
function 对话(记录) {
  if (!Array.isArray(记录)) throw new Error('图纸对话格式无效')
  return 记录.map(行 => {
    if (!['user','assistant'].includes(行?.role)) throw new Error('图纸只能保留用户和助手的对话')
    return { role:行.role, text:文本(行.text, 32 * 1024 * 1024) }
  })
}
function 文字块(列表) {
  if (!Array.isArray(列表)) throw new Error('图纸文字块无效')
  return 列表.map(项 => ({ name:文本(项?.name, 200), text:文本(项.text, 2 * 1024 * 1024),
    ...(项.description ? {description:文本(项.description, 2000)} : {}) }))
}

export function 规整图纸文字(节) {
  const 经验 = 对话(节.experience ?? 节.经验 ?? [])
  const 提示块 = 文字块(节.promptBlocks ?? 节.提示块 ?? [])
  const 技能文本 = 文字块(节.skillTexts ?? 节.技能文本 ?? [])
  return { ...(经验.length && {经验}), ...(提示块.length && {提示块}), ...(技能文本.length && {技能文本}) }
}
export function 图纸文字入包(节) {
  return { ...(节.经验?.length && {experience:节.经验}), ...(节.提示块?.length && {promptBlocks:节.提示块}),
    ...(节.技能文本?.length && {skillTexts:节.技能文本}) }
}

// 不收集全局设置、系统插件、其他项目或用户的整个 Skill 目录。
export function 读节点文字(根, 库, 编号, 本次, 大师) {
  const 经验 = JSON.parse(项目信息(库, '图纸经验:' + 编号) || '[]').concat(本次 || [])
  const 提示块 = [], 技能文本 = []
  const 取块 = (范围, 收提示) => {
    for (const 插 of 层块们(根,范围).values()) {
      if (插.错们.length || 插.代码 || existsSync(join(插.夹,'不要'))) continue
      for (const 钩 of 插.钩们) {
        const 技能 = 是挂载技能(钩)
        if (!技能 && !(收提示 && 是开场文字(钩))) continue
        if (!钩.text || !/^[^@./\\][^/\\]*\.md$/.test(钩.text)) continue
        const 文件 = join(插.夹,钩.text)
        const 起点 = 收提示 ? 根 : 大师.夹
        if (!lstatSync(文件,{throwIfNoEntry:false})?.isFile() || realpathSync(文件) !== join(realpathSync(起点),relative(起点,文件))) continue
        const text = 钩子文字(插,钩.text)
        if (!text) continue
        if (技能) {
          if (!技能文本.some(x=>x.name===插.名)) 技能文本.push({ name:插.名, description:插.标题, text })
        } else 提示块.push({ name:插.标题, text })
      }
    }
  }
  取块('node:'+编号,true)
  if (本次 && 大师) {
    取块('master:'+大师.名,false)
    // 外来岗位仅携带它自己的正文，不能凭一个名字索取接收者的本机技能。
    if (大师.技能们.length && !existsSync(join(大师.夹,'.商店.json')) && !作品身份(大师.夹,大师.名).改编自) {
      const 们 = 专家们(根,{仅本地:true})
      for (const name of 大师.技能们) {
        const 技 = 们.get(name)
        if (技?.正文 && !技.关 && !技能文本.some(x=>x.name===name)) 技能文本.push({name,text:技.正文,description:技.一句 || name})
      }
    }
  }
  return 图纸文字入包(规整图纸文字({经验,提示块,技能文本}))
}

// 完整附卡可能夹带缓存、旧稿、插件程序与其他附件，导出只带岗位页和有效文字插槽。
export function 文字附卡过滤(根) {
  return 文件 => {
    const info = lstatSync(文件)
    if (文件 === 根) {
      if (!info.isDirectory()) throw new Error('图纸岗位目录无效')
      return true
    }
    const [层,阶段,块,名,...余] = relative(根,文件).split(sep)
    if (层 !== '框架') {
      if (阶段 || !['MASTER.md','.商店.json'].includes(层)) return false
      if (!info.isFile()) throw new Error('图纸岗位文件无效')
      return true
    }
    if (阶段 && !['节点前','轮前','轮中','轮后'].includes(阶段)) return false
    if (!块) return info.isDirectory()
    if (块.startsWith('.') || 余.length || !(名 ? info.isFile() : info.isDirectory())) return false
    const 夹 = join(根,层,阶段,块)
    if (existsSync(join(夹,'不要')) || !lstatSync(join(夹,'PLUGIN.md'),{throwIfNoEntry:false})?.isFile()) return false
    const 插 = 读插件(夹,'用户')
    // 挂载的技能正文已保存在各节点里，不能随附卡再装一次。
    if (插.错们.length || 插.代码 || !插.钩们.length || !插.钩们.every(x=>是开场文字(x) && /^[^@./\\][^/\\]*\.md$/.test(x.text))) return false
    return !名 || 名 === 'PLUGIN.md' || 插.钩们.some(x=>x.text===名)
  }
}

function 还原块(根, 编号, 项, 技能, 序) {
  const name = 技能 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(项.name) && !/^(?:con|prn|aux|nul|com\d|lpt\d)$/.test(项.name)
    ? 项.name : (技能 ? 'skill-' : 'prompt-') + String(序).padStart(4, '0') + '-' + createHash('sha256').update(项.name).digest('hex').slice(0,10)
  const title = 项.description || 项.name
  const text = 技能 ? 'SKILL.md' : '放什么.md'
  const { 夹 } = 新块夹(根,'node:'+编号,'节点前',name)
  const hooks = [{ when:'start',how:技能 ? 'mount' : 'insert',text }]
  mkdirSync(夹)
  writeFileSync(join(夹,text),项.text,{flag:'wx',mode:0o600})
  writeFileSync(join(夹,'PLUGIN.md'),'---\n'+stringify({name,title,summary:title,version:1,protocol:1,hooks})+'---\n',{flag:'wx',mode:0o600})
  return 夹
}

export function 安放图纸文字(根, 库, 编号, 节) {
  for (const [i,项] of (节.提示块 || []).entries()) 还原块(根,编号,项,false,i)
  const 技能文件 = (节.技能文本 || []).map((项,i) => join(还原块(根,编号,项,true,i),'SKILL.md').slice(resolve(根).length+1).replaceAll('\\','/'))
  if (技能文件.length) 记项目信息(库,'图纸技能:'+编号,JSON.stringify(技能文件))
  if (!节.经验?.length) return
  记项目信息(库,'图纸经验:'+编号,JSON.stringify(节.经验))
  const 夹 = join(根,'.blueprint','图纸经验')
  mkdirSync(夹,{recursive:true,mode:0o700})
  if (realpathSync(夹)!==join(realpathSync(根),'.blueprint','图纸经验')) throw new Error('图纸经验目录不能是链接')
  const 文件 = join(夹,编号+'-前人对话.jsonl')
  const 记录 = 节.经验.map(条=>JSON.stringify(条)).join('\n')+'\n'
  if (!existsSync(文件)) writeFileSync(文件,记录,{flag:'wx',mode:0o400})
  else if (!lstatSync(文件).isFile() || readFileSync(文件,'utf8') !== 记录) throw new Error('图纸经验文件已存在')
  记项目信息(库,'图纸经验文件:'+编号,'.blueprint/图纸经验/'+编号+'-前人对话.jsonl')
}
