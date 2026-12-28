import { lstatSync, realpathSync } from 'node:fs'
import { join, relative } from 'node:path'
import { 节点们, 现在的会话 } from '../../defaults/src/内核/index.js'
import { Agent按类型 } from '../../defaults/src/外部agent/目录.js'
import { 对话记录相对 } from '../../defaults/src/外部agent/Codex会话.js'
import { 存成模板, 模板行, 项目改编来源 } from '../../host/src/模板.js'
import { 图纸大师名 } from '../../host/src/大师.js'
import { 读记录, 文Of } from './会话记录.js'
import { 新建作品 } from './私人作品.js'
import { 会话观察 } from './实时输出.js'

// 和节点显示一样，只认两方的正文。不读工具、思考、附件、角色指令或渲染后的整份会话。
function 收录(对话, role, 原文) {
  if (typeof 原文 !== 'string') return
  const text = 原文.replace(/\n\nBrief 附件（项目内文件）：\n(?:- \[[^\n]*\]\([^\n]*\)\n?)+$/, '')
    .replace(/data:[\w.+/-]+;base64,[a-z0-9+/=]+/gi, '［附件已略］')
    .replace(/-----BEGIN [^\r\n-]*PRIVATE KEY-----[\s\S]*?(?:-----END [^\r\n-]*PRIVATE KEY-----|$)/g, '［凭据已略］')
    .replace(/\bBearer\s+[\w.+/~=-]+|\bsk-[\w-]{16,}/gi, '［凭据已略］')
    .replace(/(["']?\b(?:api[_ -]?key|password|passwd|access[_ -]?token|secret[_ -]?key)\b["']?\s*[:=]\s*)(?:"[^"\r\n]*"|'[^'\r\n]*'|[^\s，。;]+)/gi,'$1［凭据已略］')
  if (text.trim()) 对话.push({role,text})
}

async function 读取对话(根, 节, query) {
  const 对话 = []
  const agent = Agent按类型[节.类型]
  if (agent) {
    const 谁 = 节.类型 === 'claude-code' ? 'claude' : agent.key
    const 路 = 对话记录相对(节.编号), 文件 = join(根,路)
    const 状态 = lstatSync(文件,{throwIfNoEntry:false})
    if (!状态) return 对话
    if (!状态.isFile() || realpathSync(文件)!==join(realpathSync(根),路)) throw new Error('无法读取本项目的对话记录')
    for await (const 行 of 读记录(文件)) {
      if (行.类 !== '话' || !['你',谁].includes(行.谁)) continue
      收录(对话,行.谁==='你' ? 'user' : 'assistant',行.文)
    }
  } else if (节.会话) {
    await 会话观察(query,节.会话,source => {
      const { cwd, origin, seedLength } = source.header
      if (!cwd || relative(根,cwd) || origin==='subagent') throw new Error('无法确认当前项目的会话来源')
      // 分支前缀由母节点保存；外部导入的独立会话则保留全文。
      const 起点 = source.header.parentSession ? source.inheritedEventCount ?? seedLength ?? 0 : 0
      for (const 事件 of source.events.slice(起点)) {
        if (事件.type==='user/message' && 事件.data?.source?.kind==='user')
          收录(对话,'user',文Of(事件.data.content))
        if (事件.type==='assistant/message') 收录(对话,'assistant',文Of(事件.data?.message?.content))
      }
    })
  }
  return 对话
}

export async function 保存文字图纸(根, 库, { 名, 一句, 默认方向 }, query) {
  const 工作节点们 = () => 节点们(库).filter(节 => !节.隐藏 && !(节.类型==='专家' && 节.专家===图纸大师名))
  const 节们 = 工作节点们()
  if (!节们.length) throw new Error('先在蓝图中添加工作节点')
  const 对话们 = new Map()
  for (const 节 of 节们) 对话们.set(节.编号,await 读取对话(根,节,query))
  const 指纹 = 们 => 们.map(节=>[节.编号,节.类型,现在的会话(节)])
  if (JSON.stringify(指纹(工作节点们())) !== JSON.stringify(指纹(节们)))
    throw new Error('图纸在保存期间有变化，请重试')
  const 改编自 = 项目改编来源(库)
  const 模 = 新建作品(true,名,内部名=>存成模板(根,节们[0].编号,
    { 名:内部名, 一句, 整图:true, 默认方向, 对话们 }), 改编自)
  return { 模板:模板行(模), 对话条数:模.节点们.reduce((数,x)=>数+(x.经验?.length || 0),0) }
}
