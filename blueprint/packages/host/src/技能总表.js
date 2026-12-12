/**
 * Skill 页的总表（12-02 用户：「dsh 的 skill 和 Blueprint 全部畅通」）：节点实际能用的技能全列出来，每条标明从哪来。
 *
 * dsh 桌面版把「去文件夹找技能」挂在每个智能体预设上（dsh-web-app 的 cordis.patch.yml：host 那层的 skill-filesystem 关掉，
 * 预设自己挂），Blueprint 的节点预设（agent.cordis.yml）挂的就是默认那一份。这里照 dsh-skill-filesystem 的同一套规则扫：
 *   项目根（含 .git 的最近祖先，没有就是它自己）的 .dsh/skills、.agents/skills → $DSH_HOME/skills → $DSH_AGENTS_HOME/skills，
 *   先扫到的同名赢；每个根下一层：<名>/SKILL.md 或平铺的 <名>.md；name、description 必填；`.` 开头的跳过（dsh 跳过 .system）。
 * 插件带的技能（Office 之类）在 dsh 全局那层的技能注册表里，由 studio 另读、接在后面（同名时节点那层的文件赢）。
 * 开关照 dsh：SKILL.md 开头的 `disable-model-invocation: true` 就是关着，dsh 下一步就认。
 */
import { readdir, readFile, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { parse } from 'yaml'
import { 用户技能夹 } from './专家.js'

/** dsh 认的项目根：往上找含 .git 的最近一层；一直没有就用它自己。 */
export function 项目根Of(目录) {
  const 起 = resolve(目录)
  for (let d = 起; ; d = dirname(d)) {
    if (existsSync(join(d, '.git'))) return d
    if (dirname(d) === d) return 起
  }
}

/** 照 dsh 的先后排好的几个根：{ 夹, 来源 }。来源用 dsh 自己的名字（project-dsh、project-agents、user-dsh、user-agents）。 */
export function 技能根们({ 项目, env = process.env, home = homedir() } = {}) {
  const 根们 = []
  if (项目) {
    const p = 项目根Of(项目)
    根们.push({ 夹: join(p, '.dsh', 'skills'), 来源: 'project-dsh' }, { 夹: join(p, '.agents', 'skills'), 来源: 'project-agents' })
  }
  根们.push({ 夹: 用户技能夹(), 来源: 'user-dsh' })
  根们.push({ 夹: join(env.DSH_AGENTS_HOME ? resolve(env.DSH_AGENTS_HOME) : join(home, '.agents'), 'skills'), 来源: 'user-agents' })
  const 见过 = new Set()
  return 根们.filter(根 => !见过.has(根.夹) && 见过.add(根.夹))
}

const 头块 = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/
/** SKILL.md 开头那段 YAML → 对象；没有或读不了 → null。 */
export function 读技能头(文) {
  const m = 头块.exec(String(文 ?? ''))
  if (!m) return null
  try { const 头 = parse(m[1]); return 头 && typeof 头 === 'object' && !Array.isArray(头) ? 头 : null } catch { return null }
}
const 是真 = v => v === true || /^(true|yes|on|1)$/i.test(String(v ?? '').trim())
export const 关着 = 头 => 是真(头?.['disable-model-invocation'])

/** 扫这几个根：[{ 名, 说, 开, 文件（绝对路径）, 文, 来源, 可改: true }]，先到的同名赢，按名字排。 */
export async function 扫技能(根们) {
  const 表 = new Map()
  for (const 根 of 根们) {
    let 项们
    try { 项们 = await readdir(根.夹, { withFileTypes: true }) } catch { continue }
    for (const 项 of 项们.sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
      if (项.name.startsWith('.')) continue
      const 路 = join(根.夹, 项.name)
      let 是夹 = 项.isDirectory()
      if (项.isSymbolicLink()) { try { 是夹 = (await stat(路)).isDirectory() } catch { continue } }
      const 文件 = 是夹 ? join(路, 'SKILL.md') : /\.md$/i.test(项.name) ? 路 : null
      if (!文件) continue
      let 文
      try { 文 = await readFile(文件, 'utf8') } catch { continue }
      const 头 = 读技能头(文)
      const 名 = typeof 头?.name === 'string' ? 头.name.trim() : ''
      const 说 = typeof 头?.description === 'string' ? 头.description.trim() : ''
      if (!名 || !说 || 表.has(名)) continue
      表.set(名, { 名, 说, 开: !关着(头), 文件, 文, 来源: 根.来源, 可改: true })
    }
  }
  return [...表.values()].sort((a, b) => a.名.localeCompare(b.名, 'en'))
}

/** dsh 技能注册表（全局那层）的摘要接在后面：文件扫到的同名不重复列。插件带的不能在这里改文件。 */
export function 接插件技能(行们, 摘要们 = []) {
  const 有 = new Set(行们.map(行 => 行.名))
  const 加 = []
  for (const s of 摘要们) {
    const 名 = String(s?.name ?? '').trim()
    if (!名 || 有.has(名)) continue
    有.add(名)
    加.push({ 名, 说: String(s.description ?? ''), 开: s.invocation?.modelInvocable !== false, 文件: s.path || `plugin:${s.provider || 'dsh'}/${名}`,
      来源: s.source || 'plugin', 插件: s.provider || '', 可改: false })
  }
  return [...行们, ...加].sort((a, b) => a.名.localeCompare(b.名, 'en'))
}

/** 拨开关：只改开头那段里的 `disable-model-invocation` 一行，别的一个字不动。没有开头那段 → null。 */
export function 改开关(文, 开) {
  const m = /^(---\r?\n)([\s\S]*?)(\r?\n---)/.exec(String(文))
  if (!m) return null
  const 换行 = m[1].slice(3)
  const 行们 = m[2].split(/\r?\n/).filter(l => !/^disable-model-invocation\s*:/.test(l))
  if (!开) 行们.push('disable-model-invocation: true')
  return m[1] + 行们.join(换行) + m[3] + String(文).slice(m[0].length)
}
