/**
 * 工作空间：在项目里做（11-13 晚，图景五「没有台。执行就在项目里，要么新开 run，要么复用 run」）。节点的文件工具和命令只在项目里读写：
 * - 谁都能读写整个项目，只有 `系统文档`（机器的）碰不到；
 * - 谁都读不到项目外的这几处：上一级的别的项目、用户的私人文件夹、各项目的会话记录；写不进项目外（系统临时目录和缓存除外）。
 * - 所有蓝图共用的原话流水 `~/.blueprint/流水/` 只读（11-27；原来是段四的记忆夹 `~/.blueprint/记忆/`）。
 * - 这个项目的快照库（`~/.blueprint/快照/` 里的一个，快照.js）只读（11-29）。
 *
 * 照搬旧版 `项目隔离.js`（回收站/旧系统-2026-11-09/blueprint/packages/node/src/），只留读写边界这一半：
 * 文件服务检查真实路径；命令在 macOS Seatbelt 里跑，子进程继承。旧版真跑里修过的几处照留：
 * 缓存要明说放行（10-27 着色器缓存），PWD 跟着命令的工作目录、没有 LANG 补 UTF-8（10-27），私人文件夹先拒、系统就不弹框（10-23）。
 * Codex 帮手不进边界（subagent_codex 不绑），它有自己的沙箱。
 * 后台窗口保护（节点起的 Godot、浏览器不弹到前面）在 后台工具.js，隔离命令先过它（流 149）。
 * 11-12 以前每个 Station 只能写自己的台；台在 11-13 晚撤了（第一版在 回收站/驾驶舱-2026-11-13/）。
 */
import { AsyncLocalStorage } from 'node:async_hooks'
import { execFileSync } from 'node:child_process'
import { realpathSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, resolve, relative, isAbsolute, join, sep } from 'node:path'
import { homedir, tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { 开信息库, 信息库路径, 文档夹 } from './内核/库.js'
import { 会话的节点 } from './内核/节点.js'
import { 后台工具环境, 后台工具命令, Windows后台工具环境 } from './后台工具.js'
import { 流水夹路径 } from './记忆/流水.js'
import { 快照夹 } from './快照.js'
import { 记忆目录 } from './记忆/梦.js'

const 执行域 = new AsyncLocalStorage()
const 已包装 = Symbol('blueprint-workspace')
/** Blueprint 的仓库（这个包往上四层）：只护住里面的会话记录（.dsh/sessions，各项目的对话都在这里）。整个仓库不护：dsh 和它带的 rg 等程序从这里跑。 */
const 仓库根 = (() => { try { return realpathSync(fileURLToPath(new URL('../../../../', import.meta.url))) } catch { return null } })()

export function 在内(根, 路径) {
  const r = relative(根, 路径)
  // Windows 的分隔符是 \（11-30 起插件版也装在 Windows 上），两种都认。
  return r === '' || (r !== '..' && !r.startsWith('../') && !r.startsWith('..' + sep) && !isAbsolute(r))
}

const 是Mac = process.platform === 'darwin'
/** 实在的目录（已存在才解析真路径；还没有就照原样）。 */
const 实在 = 路径 => { try { return realpathSync(路径) } catch { return 路径 } }

/** 新文件还不存在时，逐级找最近的现存祖先解析：不能把软链接当作边界。 */
export function 真路径(路径) {
  try { return realpathSync(路径) } catch (e) {
    if (e.code !== 'ENOENT') throw e
    const 父 = dirname(路径)
    if (父 === 路径) throw e
    return resolve(真路径(父), relative(父, 路径))
  }
}

let 临时
/** 当前用户的系统临时目录（Mac 是 `…/T`：部分原生软件直接用它，不看 TMPDIR）；别的系统照 Node 给的。 */
export function 系统临时目录() {
  if (!临时) 临时 = realpathSync(是Mac ? execFileSync('/usr/bin/getconf', ['DARWIN_USER_TEMP_DIR'], { encoding: 'utf8', timeout: 5000 }).trim() : tmpdir())
  return 临时
}
let 缓存
/** 整台电脑共用的缓存：用户缓存目录（显卡着色器缓存在这里）、~/Library/Caches、~/.cache。写不进就每次重做（10-27 Godot 一次验收两分多钟）。 */
export function 共用缓存位置(home = homedir()) {
  if (!缓存 || 缓存.home !== home) {
    const 点缓存 = join(home, '.cache')
    mkdirSync(点缓存, { recursive: true })
    // Windows：程序缓存在 %LOCALAPPDATA%，Godot 的 user:// 在 %APPDATA%\Godot\app_userdata。
    const 本地 = process.env.LOCALAPPDATA || join(home, 'AppData', 'Local'), 漫游 = process.env.APPDATA || join(home, 'AppData', 'Roaming')
    const 系统缓存 = 是Mac ? realpathSync(execFileSync('/usr/bin/getconf', ['DARWIN_USER_CACHE_DIR'], { encoding: 'utf8', timeout: 5000 }).trim()) : null
    const 库缓存 = 是Mac ? join(home, 'Library/Caches') : process.platform === 'win32' ? 本地 : 点缓存
    // Godot 的 user://（流 151）：游戏存档、日志写在这里，写不进 Godot 起不来；3a0852 的 M1、S1 各自摸索改 HOME 绕开，改了又找不到导出模板。
    const godot用户 = 是Mac ? join(home, 'Library/Application Support/Godot/app_userdata') : process.platform === 'win32' ? join(漫游, 'Godot', 'app_userdata') : join(home, '.local/share/godot/app_userdata')
    mkdirSync(godot用户, { recursive: true })
    缓存 = { home, 根们: [...new Set([系统缓存, 实在(库缓存), realpathSync(点缓存), realpathSync(godot用户)].filter(Boolean))], 点缓存: realpathSync(点缓存), 库缓存: 实在(库缓存) }
  }
  return 缓存
}

/** 用户的私人文件夹：先拒，macOS 就不会一个个弹框问（10-23）。只写字面路径，宿主自己去解析也会惊动系统。 */
export function 用户私人位置(home = homedir()) {
  if (!是Mac) return ['Desktop', 'Documents', 'Downloads', 'Pictures', 'Music', 'Videos', 'OneDrive', '.dsh/sessions', '.blueprint-media-cli'].map(name => join(home, name))
  return [...['Desktop', 'Documents', 'Downloads', 'Pictures', 'Music', 'Movies',
    'Library/Containers', 'Library/Group Containers', 'Library/Mobile Documents', 'Library/CloudStorage',
    'Library/Application Support/AddressBook', 'Library/Calendars', '.dsh/sessions', '.blueprint-media-cli'].map(name => join(home, name)), '/Volumes']
}

/** 原话流水夹的真路径（Seatbelt 规则要真路径）；还没有这个夹就用原路径，不替它建（第一次记原话时才建）。 */
function 流水夹真路径() {
  const 夹 = resolve(流水夹路径())
  try { return realpathSync(夹) } catch { return 夹 }
}

/** 快照库的真路径；还没存过就用原路径。 */
function 快照夹真路径(根) {
  const 夹 = resolve(快照夹(根))
  try { return realpathSync(夹) } catch { return 夹 }
}

/** 开场目录里列的别的项目那页（真路径；读不出来的不要）。 */
function 别的项目那页(根) {
  try { return 记忆目录(根).map(页 => 页.路径).filter(路 => !在内(流水夹真路径(), 真路径(路))).map(路 => 真路径(路)) } catch { return [] }
}

/**
 * 这个节点的范围：根、能写的、能读的、碰不到的、要护住的几块（护住的里面，除了能读的都读不到）。
 * 没有台：谁都在整个项目里读写（系统文档除外）。
 */
export function 范围Of(_库, 根, 节) {
  const 真根 = realpathSync(根)
  return {
    // 原话流水（11-27，取代段四的记忆夹）：所有蓝图共用的 ~/.blueprint/流水/，节点只读（机器记）。
    // 项目快照（11-29）：这个项目的那一个快照库，节点只读（系统存）。
    // 开场【记忆目录】列的别的项目那页（11-30，要求账记 46）：只开那一个文件，别的项目的文件夹照旧读不到。
    根: 真根, 写: [真根], 读: [真根, 流水夹真路径(), 快照夹真路径(真根), ...别的项目那页(真根)], 禁: [join(真根, 文档夹)],
    护: [...new Set([dirname(真根), 真根, ...(仓库根 ? [join(仓库根, '.dsh', 'sessions')] : []), ...用户私人位置()])],
    编号: 节?.编号 || null,
  }
}

/**
 * 这个路径许不许：许就返回真实路径，不许就抛错，话里说清边界在哪。相对路径从项目根起算。
 * 只看元数据（stat、resolve、工作目录）时，能读的那些路径的上层目录也许，里面有什么还是看不到。
 */
export function 许可(范围, 路径, 写 = false, 基准 = 范围.根, 只看元数据 = false) {
  const 实际 = 真路径(resolve(基准, String(路径)))
  const 说 = () => '只能在这个项目里读写（系统文档是机器的，不能碰）；上一级那些是别的项目，读不到。'
  if (范围.禁.some(p => 在内(p, 实际))) {
    // 只问系统文档这个目录在不在（dsh-agent-instructions 靠它认项目根，每一步都问；问不到就整轮失败，11-11 0ffaef），只给元数据；里面的照旧碰不到。
    if (只看元数据 && 范围.禁.includes(实际)) return 实际
    throw new Error(`WORKSPACE: ${说()}`)
  }
  if (写) {
    if (范围.写.some(p => 在内(p, 实际)) || 在内(系统临时目录(), 实际) || 共用缓存位置().根们.some(p => 在内(p, 实际))) return 实际
    throw new Error(`WORKSPACE: ${说()}`)
  }
  if (范围.读.some(p => 在内(p, 实际))) return 实际
  if (实际 === 范围.根) return 实际 // 项目根这一层：列得出有哪几块，各块里面照旧看不到（甲）
  if (只看元数据 && 范围.读.some(p => 在内(实际, p))) return 实际
  if (范围.护.some(p => 在内(p, 实际))) throw new Error(`WORKSPACE: ${说()}`)
  return 实际
}

const 引号 = s => JSON.stringify(s)

/** Seatbelt 规则：护住的里面，除了能读的都读不到（项目根列得出名字，别的祖先只给元数据）；能写的、临时目录、缓存之外都写不进。 */
export function 隔离规则(范围) {
  const 祖先 = new Set()
  for (const 起点 of 范围.读) for (let p = dirname(起点); 范围.护.some(b => 在内(b, p)); p = dirname(p)) { 祖先.add(p); if (p === dirname(p)) break }
  const 范围外 = `(require-all (require-any ${范围.护.map(b => `(subpath ${引号(b)})`).join(' ')}) ${范围.读.map(p => `(require-not (subpath ${引号(p)}))`).join(' ')})`
  const 缓存们 = 共用缓存位置().根们
  return [
    `(deny file-read-data (require-all ${范围外} (require-not (literal ${引号(范围.根)}))))`,
    `(deny file-read-metadata (require-all ${范围外} ${[...祖先, ...用户私人位置()].map(p => `(require-not (literal ${引号(p)}))`).join(' ')}))`,
    `(allow file-write* ${缓存们.map(p => `(subpath ${引号(p)})`).join(' ')})`,
    `(deny file-write* (require-all ${范围.写.map(p => `(require-not (subpath ${引号(p)}))`).join(' ')} (require-not (literal "/dev/null")) (require-not (subpath ${引号(系统临时目录())})) ${缓存们.map(p => `(require-not (subpath ${引号(p)}))`).join(' ')}))`,
    ...范围.禁.map(p => `(deny file-read-data (subpath ${引号(p)}))\n(deny file-write* (subpath ${引号(p)}))`),
    '(deny appleevent-send)',
  ].join('\n')
}

/**
 * 命令放进 Seatbelt：工作目录从项目根起；出了边界就换回项目根；PWD、LANG、临时目录、缓存位置跟着补。
 * 不是 Mac（11-30 插件版要 Windows 也能用）：命令的边界交给 dsh 自己的沙箱（Windows 上是 ACL，只管写不管读），
 * 这里只把工作目录拉回项目里、标上项目根；临时目录不改（dsh 的沙箱已经换成它放行的那一个）。
 */
export function 隔离命令(spec, 范围) {
  let cwd
  try { cwd = 许可(范围, spec.cwd || 范围.根, false, 范围.根, true) } catch { cwd = 范围.写[0] }
  if (!是Mac) {
    const env = { ...(spec.env || process.env), BLUEPRINT_PROJECT_ROOT: 范围.根 }
    return { ...spec, cwd, env: process.platform === 'win32' ? Windows后台工具环境(env) : env }
  }
  // 后台窗口保护（流 149）：先换上后台入口（Godot、浏览器、open 的包装和原生库），再关进 Seatbelt。
  const 后台环境 = 后台工具环境(范围.根, spec.env)
  const argv = 后台工具命令(spec.argv, 后台环境)
  const 规则 = 隔离规则(范围)
  // dsh 的 bash 沙箱自己也可能用 Seatbelt：合并规则，不嵌套 sandbox-exec。
  if (argv[0] === 'sandbox-exec' || argv[0] === '/usr/bin/sandbox-exec') {
    if (argv[1] !== '-p' || typeof argv[2] !== 'string') throw new Error('WORKSPACE: 合并不了命令沙箱，拒绝执行。')
    argv[2] += '\n' + 规则
  } else argv.unshift('/usr/bin/sandbox-exec', '-p', '(version 1)\n(allow default)\n' + 规则)
  const 临时目录 = join(系统临时目录(), 'blueprint', 范围.编号 || '项目')
  mkdirSync(临时目录, { recursive: true })
  const 共用 = 共用缓存位置()
  const env = {
    ...后台环境, PWD: cwd, LANG: spec.env?.LANG || process.env.LANG || 'en_US.UTF-8',
    BLUEPRINT_PROJECT_ROOT: 范围.根, TMPDIR: 临时目录, TMP: 临时目录, TEMP: 临时目录,
    UV_CACHE_DIR: join(共用.点缓存, 'uv'), UV_PYTHON_INSTALL_DIR: join(共用.点缓存, 'blueprint/python'),
    MPLCONFIGDIR: join(共用.点缓存, 'blueprint/matplotlib'), PIP_CACHE_DIR: join(共用.库缓存, 'pip'),
    HF_HOME: join(共用.点缓存, 'huggingface'), XDG_CACHE_HOME: 共用.点缓存, npm_config_cache: join(共用.点缓存, 'blueprint/npm'),
  }
  return { ...spec, cwd, argv, env }
}

/** 宿主自己的操作离开工具执行域（列技能这类）。 */
export const 离开工具执行 = fn => 执行域.exit(fn)

function 包方法(service, name, wrap) {
  const 原 = service?.[name]
  if (typeof 原 !== 'function' || 原[已包装]) return
  function 包装(...args) { return wrap.call(this, 原, args, 执行域.getStore()) }
  包装[已包装] = true
  service[name] = 包装
}

/** 这次工具调用是哪个节点：会话就是节点，或者是节点开出来的（dsh 的 subagent），顺着 parentSession 往上找。 */
function 节点链(ctx, 库, session) {
  for (let s = session, 见 = new Set(); s && !见.has(s.id); 见.add(s.id), s = s.header?.parentSession && (ctx.root?.agents?.get?.(s.header.parentSession)?.session || ctx.sessions?.get?.(s.header.parentSession))) {
    const 节 = 会话的节点(库, s.id)
    if (节) return 节
  }
  return null
}

/** 装上边界：文件服务、命令、技能各包一层；每次工具调用按它的节点算范围。不是 Blueprint 项目的会话不管。 */
export function 装边界(ctx) {
  let 装好了 = false
  const 装服务 = () => {
    if (装好了) return
    const fs = ctx.get('fs'), subprocess = ctx.get('subprocess'), skills = ctx.get('skills')
    if (!fs || !subprocess) return
    装好了 = true
    for (const 方法 of ['stat', 'readText', 'streamText', 'readBytes', 'readByteRange', 'listDir', 'writeText', 'editText']) {
      包方法(fs, 方法, function (原, args, 范围) {
        if (范围) 许可(范围, this.processPath ? this.processPath(args[0]) : args[0], 方法 === 'writeText' || 方法 === 'editText', 范围.根, 方法 === 'stat')
        return 原.apply(this, args)
      })
    }
    for (const 方法 of ['resolve', 'lstat']) {
      包方法(fs, 方法, async function (原, args, 范围) {
        if (范围) {
          let 基准
          try { 基准 = 许可(范围, args[1]?.cwd || 范围.根, false, 范围.根, true) } catch { 基准 = 范围.写[0] }
          args[1] = { ...args[1], cwd: 基准 }
          许可(范围, resolve(基准, String(args[0])), false, 基准, true)
        }
        return 原.apply(this, args)
      })
    }
    for (const 方法 of ['spawn', 'spawnTerminal']) {
      包方法(subprocess, 方法, function (原, args, 范围) {
        if (范围) args[0] = 隔离命令(args[0], 范围)
        return 原.apply(this, args)
      })
    }
    if (skills) for (const 方法 of ['list', 'get', 'snapshot']) 包方法(skills, 方法, function (原, args) { return 离开工具执行(() => 原.apply(this, args)) })
  }
  ctx.on('tools/execute', async (exec, next) => {
    装服务()
    const cwd = exec.agent?.session?.header?.cwd
    if (!cwd || exec.name === 'subagent_codex' || !existsSync(信息库路径(cwd))) return next()
    const 库 = 开信息库(cwd)
    const 节 = 库 && 节点链(ctx, 库, exec.agent.session)
    const 范围 = 范围Of(库, cwd, 节)
    if (['glob', 'grep'].includes(exec.name) && exec.arguments?.path) 许可(范围, exec.arguments.path, false)
    return 执行域.run(范围, next)
  }, { prepend: true })
}
