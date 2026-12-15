/** 外部节点（codex／claude-code）做的过程中动过的文件；文件存在不等于已经交付或验证。
 * 1.1.8 是从它自己的工作目录（git 空间）算的；新结构在项目里做、没有各自的空间，改成照它这一次的过程记录里报的改文件那几步列（跑命令改的不在里面）。 */
import { readFile, stat, realpath } from 'node:fs/promises'
import { join, basename, isAbsolute } from 'node:path'
import { 产物路径, 产物类型, 安全产物文件, 汇集产物 } from './产物.js'
import { 开信息库, 节点Of } from '../../defaults/src/index.js'
import { 是外部worker, 外部worker在跑 } from '../../defaults/src/外部agent/外部worker.js'
import { Agent按类型 } from '../../defaults/src/外部agent/目录.js'
import { 过程步骤, 解析过程记录 } from '../../defaults/src/外部agent/过程.js'
import { 读Codex对话 } from '../../defaults/src/外部agent/Codex会话.js'
import { 材料分页 } from './材料.js'
import { 译 } from './界面语言.js'

/** 外部节点没有会话；用项目会话授权、节点表定位，沿普通文件廊的卡片协议返回。 */
export async function 外部run文件页(root, { session, id, ...filter }) {
  const 库 = 开信息库(root)
  if (!库) throw new Error('这个项目没有节点表')
  const 节 = 节点Of(库, String(id))
  if (!是外部worker(节)) throw new Error('请选择外部节点')
  const live = await 外部run实时产物(root, 节.编号)
  const refs = live.文件们.filter(file => !file.已删除).map(file => ({ path: file.位置, title: basename(file.名字), kind: file.类型 || 产物类型(file.位置),
    session, time: file.修改于 || 0, seq: 0, source: '实时文件' }))
  const items = (await 汇集产物(root, refs, [], [])).map(item => ({ ...item, live: true,
    history: [], nodeId: 节.编号, nodeName: 节.名字 }))
  return { ...材料分页(items, filter), view: 'live', path: '', shared: false,
    warnings: [live.可用 ? !外部worker在跑(root, 节.编号) && 节.外部?.state === 'done' ? 译('这里是本次工作目录中的文件，交付结论见执行记录。')
      : 译('自动读取工作目录中的新建和改动文件，仍在制作，可能尚未写完整。')
      : 译('实时文件暂不可读取，执行记录仍会更新。')] }
}

/** 外部节点一句话里点名的文件（原样路径）：[字](路径)、[字](<路径>)、反引号里的，还有 Codex 内嵌组件 visualize 的 path
    （U+E200 名字 U+E202 JSON U+E201，11-26）。链接末尾的行号（`:21`、`:21:5`、`#L21`、`#L21-L30`）去掉（11-26 截图：带行号的找不到文件）。 */
export function 外部话里点名(文) {
  const s = String(文 || ''), 们 = []
  const 正文 = s.replace(/([^]*)([^]*)/g, (_, 名, json) => {
    if (名.trim() === 'visualize') try { const path = JSON.parse(json)?.path; if (typeof path === 'string' && path.trim()) 们.push(path.trim()) } catch { /* 坏的 JSON 不算 */ }
    return ' '
  })
  for (const m of 正文.matchAll(/\]\s*\(<([^>\n]+)>\)|\]\s*\(([^)\s]+)\)|`([^`\n]+)`/g)) 们.push(m[1] || m[2] || m[3])
  return 们.map(路 => String(路 || '').trim().replace(/(?:#L\d+(?:C\d+)?(?:-L?\d+(?:C\d+)?)?|:\d+(?::\d+)?)$/, '')).filter(Boolean)
}

export async function 外部run实时产物(root, id) {
  try {
    const 库 = 开信息库(root), 节 = 库 && 节点Of(库, String(id)), log = 节?.外部?.log
    // Codex 节点（11-25 起是一条会话）、Claude Code 节点（11-26 起同一种记录，谁＝claude）改的文件、出的图记在 对话.jsonl（Codex 给的是绝对路径，在项目里的折成相对）；
    // 11-25 用户：「codex 节点的文件廊里面没有正常显示文件」——原来只读一次性 exec 的过程记录（外部.log），Codex 节点没有它。
    const 对话 = 节 ? await 读Codex对话(root, 节.编号).catch(() => []) : []
    // 它跑命令拷进项目的（比如把生成的图 cp 进 产出/）不记成改文件；它在话里链出来、用反引号点名的项目里的文件也算（和普通节点正文里点名的文件一样），不存在的不列。
    const 回答者 = 节?.类型 === 'claude-code' ? 'claude' : Agent按类型[节?.类型]?.key
    const 话里的 = new Set(对话.filter(条 => 条.类 === '话' && 回答者 && 条.谁 === 回答者).flatMap(条 =>
      外部话里点名(条.文))
      .map(路 => 产物路径(root, String(路 || ''), { any: true })?.path).filter(Boolean))
    const 对话里的 = [...对话.flatMap(条 => 条.类 === '改文件' ? (条.文件们 || []).map(x => x.路径) : 条.类 === '图' ? [条.文件] : [])
      .map(路 => 产物路径(root, String(路 || ''), { any: true })?.path).filter(Boolean), ...话里的]
    if (!log && !对话里的.length) return { 可用: !!对话.length, 文件们: [] }
    const 行们 = log ? 解析过程记录(await readFile(join(root, log), 'utf8').catch(() => '')) : []
    const 空间 = await realpath(root).catch(() => root)
    const names = [...new Set([...过程步骤(行们, { 空间 }).filter(步 => 步.类 === '改文件').flatMap(步 => 步.文.split('、')).map(名 => 名.trim()).filter(名 => 名 && !isAbsolute(名)), ...对话里的])]
    const files = []
    for (let start = 0; start < names.length; start += 16) {
      const batch = await Promise.all(names.slice(start, start + 16).map(async name => {
        const entry = 产物路径(root, name, { any: true })
        if (!entry) return null
        try {
          const info = await stat(await 安全产物文件(root, name, { preview: true }))
          if (!info.isFile()) return null
          return { 名字: name, 位置: entry.path, 类型: 产物类型(name), 字节: info.size, 修改于: info.mtimeMs }
        } catch (error) {
          return error.code === 'ENOENT' && !话里的.has(entry.path) ? { 名字: name, 位置: entry.path, 已删除: true } : null
        }
      }))
      files.push(...batch.filter(Boolean))
    }
    return { 可用: true, 文件们: files.sort((a, b) => (b.修改于 || 0) - (a.修改于 || 0) || a.名字.localeCompare(b.名字)) }
  } catch { return { 可用: false, 文件们: [] } }
}
