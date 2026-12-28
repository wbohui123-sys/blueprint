/**
 * 专家（平台说明 五）：节点上的专家按钮选一个专家。专家就是一份技能（SKILL.md），从 dsh 认的那几处技能目录找：
 * 项目的 `.dsh/skills/`、`.agents/skills/`，用户的 `~/.dsh/skills/`、`~/.agents/skills/`、`~/.claude/skills/`，桌面版的 `$BLUEPRINT_PROMPT_DIR/skill/`，
 * 最后是 Blueprint 自带的 `blueprint/技能/`（11-22 段二：分工 skill 在这里；自带的另外挂到每个节点上，`自带技能们`）。
 * 同名的前面盖后面。配给谁记在装配的 `experts` 里；真被叫去干活才长成一块子节点（结构那边做）。
 */
import { existsSync, lstatSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { parse } from 'yaml'
import { bundle根 } from './插件目录.js'

/** Blueprint 自带的技能（所有节点都挂上）。 */
export const 自带技能夹 = join(bundle根, '技能')

/**
 * 用户的技能夹：左窗「Skill」页签列的、能开能关的就是这里。11-23 用户选甲：和 dsh 并成一个文件夹——`$DSH_HOME/skills`（默认 `~/.dsh/skills`），
 * dsh 的 skill-filesystem（Blueprint 预设里挂着）自己读它、挂进每个节点，Blueprint 不再另挂一遍；关着的（disable-model-invocation）dsh 也认。
 * 我们自己的 App 外壳给 `$BLUEPRINT_PROMPT_DIR`，就是它下面的 `skill/`（外壳把它配进 dsh）。测试时可以用 BLUEPRINT_SKILLS_DIR 换掉。
 */
export const 用户技能夹 = () => process.env.BLUEPRINT_SKILLS_DIR ? resolve(process.env.BLUEPRINT_SKILLS_DIR)
  : process.env.BLUEPRINT_PROMPT_DIR ? join(resolve(process.env.BLUEPRINT_PROMPT_DIR), 'skill')
  : join(process.env.DSH_HOME ? resolve(process.env.DSH_HOME) : join(homedir(), '.dsh'), 'skills')

export const 技能夹们 = 根 => [...new Set([
  ...(根 ? [join(resolve(根), '.dsh', 'skills'), join(resolve(根), '.agents', 'skills')] : []),
  用户技能夹(), join(homedir(), '.dsh', 'skills'), join(homedir(), '.agents', 'skills'), join(homedir(), '.claude', 'skills'),
  自带技能夹,
])]

/** 读一份 SKILL.md：{ 名, 一句, 正文, 路径 }；读不了 → null。 */
export function 读技能(路径) {
  try {
    const 全 = readFileSync(路径, 'utf8')
    const 头 = 全.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
    const 声明 = 头 ? parse(头[1]) ?? {} : {}
    const 名 = String(声明.name ?? '').trim()
    if (!名) return null
    const 关 = /^(true|yes|on|1)$/i.test(String(声明['disable-model-invocation'] ?? ''))
    return { 名, 一句: String(声明.description ?? '').trim(), 正文: 头 ? 全.slice(头[0].length).trim() : 全.trim(), 路径, 关 }
  } catch { return null }
}

/** 一个技能文件夹里的每一份：[技能]。 */
function 一夹的(夹, 仅本地 = false) {
  if (!existsSync(夹)) return []
  // 运行时可以使用链接，分享正文时不跨过技能目录或文件的链接。
  if (仅本地 && (!lstatSync(夹).isDirectory() || lstatSync(dirname(夹)).isSymbolicLink())) return []
  const 们 = []
  for (const 名 of readdirSync(夹)) {
    if (名.startsWith('.')) continue
    const p = join(夹, 名)
    let 文件 = null
    try { 文件 = (仅本地 ? lstatSync : statSync)(p).isDirectory() ? join(p, 'SKILL.md') : 名.endsWith('.md') ? p : null } catch {}
    if (仅本地 && 文件 && !lstatSync(文件,{throwIfNoEntry:false})?.isFile()) continue
    const 技 = 文件 && existsSync(文件) ? 读技能(文件) : null
    if (技) 们.push(技)
  }
  return 们
}

/** 这个项目看得到的专家：名 → 专家。同名的前面那一处盖后面的。 */
export function 专家们(根, {仅本地=false} = {}) {
  const 表 = new Map()
  for (const 夹 of [...技能夹们(根)].reverse()) for (const 技 of 一夹的(夹,仅本地)) 表.set(技.名, 技)
  return 表
}

/** 自带的技能，照 dsh 挂技能的样子：[{ name, description, content }]。 */
export const 自带技能们 = () => 一夹的(自带技能夹).map(技 => ({ name: 技.名, description: 技.一句, content: 技.正文 }))


