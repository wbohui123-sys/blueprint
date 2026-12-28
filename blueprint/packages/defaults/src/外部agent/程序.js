/** 随 Blueprint 固定的 Codex／Claude Code 命令行在哪、用什么环境、套哪一份项目边界。
 * 外部节点（`外部worker.js`）和左窗「Agent 选择」页的登录检查、「试一次」共用这一份，节点和面板看到的是同一个程序。
 * 11-18 从 1.1.8 的 `node/src/外部程序.js` 搬回来；边界换成新结构的 `隔离.js`（在项目里做：整个项目能读写，系统文档碰不到）。 */
import { 完整路径 } from '../项目路径.js'
import { accessSync, constants, readFileSync, existsSync, realpathSync, mkdirSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { delimiter, dirname, isAbsolute, join, resolve } from 'node:path'
import { homedir } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { 范围Of, 系统临时目录, 用户私人位置, 在内, 真路径 } from '../隔离.js'
import { Agent按键 } from './目录.js'
import { WindowsAgent程序, Windows环境变量, Windows用户路径 } from './Windows程序.js'
import { 补系统代理环境 } from './代理环境.js'
import { 分工MCP, 分工MCP脚本 } from './分工MCP.js'
import { 豆包数据目录, 豆包程序路径 } from './DoubaoWork.js'

const require = createRequire(import.meta.url)

/**
 * 找提供方的包：先照这份代码所在的地方找（仓库的 blueprint/node_modules）；找不到再去 dsh 的 profile 里找（桌面版的 Codex 提供方装在
 * ~/.dsh/profiles/desktop 里，开发依赖.mjs 生成仓库 node_modules 时有意跳过它；11-25 界面会话在隔离实例里查出 Codex 卡「没装好」）。
 * profile 先找 desktop，再找别的。都找不到照第一个错报。
 */
function 找包(名) {
  try { return require.resolve(名) } catch (首错) {
    const 夹 = join(process.env.DSH_HOME ? process.env.DSH_HOME : join(homedir(), '.dsh'), 'profiles')
    let 们 = []
    try { 们 = readdirSync(夹, { withFileTypes: true }).filter(项 => 项.isDirectory() && 项.name !== 'node_modules').map(项 => 项.name) } catch {}
    for (const 名字 of ['desktop', ...们.filter(x => x !== 'desktop')]) {
      try { return createRequire(join(夹, 名字, 'package.json')).resolve(名) } catch {}
    }
    throw 首错
  }
}

/** 测试换成假程序用：key → { 命令 }。正式运行不碰。 */
export const 程序覆盖 = new Map()

const ClaudeSDK路径 = () => createRequire(找包('@deepseek-ai/dsh-subagent-claude-code/package.json')).resolve('@anthropic-ai/claude-agent-sdk')
export const 加载ClaudeSDK = () => import(pathToFileURL(ClaudeSDK路径()).href)

/** 版本号比大小（只比 主.次.补，预发布后缀不管）：a 比 b 新 → 正数。 */
const 比版本 = (a, b) => {
  const 数 = v => String(v || '').split('-')[0].split('.').map(x => Number(x) || 0)
  const [x, y] = [数(a), 数(b)]
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0)
  return 0
}
/** ChatGPT 桌面版自带的 Codex（`/Applications/ChatGPT.app/Contents/Resources/codex-cli`）：在就回 { 版本, 程序 }，不在 → null。 */
export const ChatGPT里的Codex = (夹 = process.env.BLUEPRINT_CHATGPT_CODEX_DIR || '/Applications/ChatGPT.app/Contents/Resources/codex-cli') => {
  try {
    const 包 = JSON.parse(readFileSync(join(夹, 'codex-package.json'), 'utf8')), 程序 = join(夹, 包.entrypoint || 'bin/codex')
    return existsSync(程序) && 包.version ? { 版本: 包.version, 程序 } : null
  } catch { return null }
}

/**
 * Codex：随包的（dsh 的 Codex 提供方带的 @openai/codex）和 ChatGPT 桌面版自带的，哪个新用哪个。
 * 11-25 真跑：随包的是 0.153.4，OpenAI 按客户端版本给模型——它只列得出 gpt-6-astra、5.6 那几个，用 gpt-6.1-sol 报
 * 「not supported when using Codex with a ChatGPT account」；ChatGPT 桌面版里的是 0.171，目录和用户在 ChatGPT 里看到的一样。
 * 登录检查、试一次、查模型、外部节点开工都用这一个，节点和面板看到的是同一个程序。Claude Code 照旧只认随包的，装法不对照实报错。
 */
export function 程序位置(key) {
  if (程序覆盖.has(key)) return 程序覆盖.get(key)
  if (key === 'codex') {
    const provider = createRequire(找包('@deepseek-ai/dsh-subagent-codex/package.json'))
    const manifest = provider.resolve('@openai/codex/package.json'), pkg = JSON.parse(readFileSync(manifest, 'utf8'))
    const entry = join(dirname(manifest), pkg.bin.codex)
    const 随包 = { 版本: pkg.version, 命令: [process.execPath, entry], 状态: ['login', 'status'], 登录: ['login'] }
    const 桌面 = ChatGPT里的Codex()
    return 桌面 && 比版本(桌面.版本, pkg.version) > 0 ? { ...随包, 版本: 桌面.版本, 命令: [桌面.程序], 来源: 'ChatGPT' } : 随包
  }
  if (key === 'claudeCode') {
    const sdk = createRequire(ClaudeSDK路径())
    const platform = dirname(sdk.resolve(`@anthropic-ai/claude-agent-sdk-${process.platform}-${process.arch}/package.json`))
    const binary = join(platform, process.platform === 'win32' ? 'claude.exe' : 'claude')
    if (!existsSync(binary)) throw new Error('随包的 Claude Code 程序不在')
    return { 版本: null, 命令: [binary], 状态: ['auth', 'status', '--json'], 登录: ['auth', 'login'], 版本参数: ['--version'] }
  }
  const Agent = Agent按键[key]
  if (Agent?.驱动 === 'ACP') {
    if (key === 'doubaoWork') {
      const 原生 = 豆包程序路径()
      try {
        accessSync(原生, constants.X_OK)
        return { 命令: [原生], 登录: Agent.登录, 状态: Agent.登录状态, 版本参数: ['--version'] }
      } catch {}
    }
    const 程序们 = [Agent.程序, ...(Agent.程序别名 || [])]
    if (process.platform === 'win32') {
      for (const 程序 of 程序们) {
        const 命令 = WindowsAgent程序({ ...Agent, 程序 })
        if (命令) return { 命令, 登录: Agent.登录, 状态: Agent.登录状态, 版本参数: ['--version'] }
      }
      throw new Error(`${Agent.名} 的 ${Agent.程序} 程序不在`)
    }
    const 夹们 = [join(homedir(), '.local', 'bin'), ...(process.env.PATH || '').split(delimiter), '/opt/homebrew/bin', '/usr/local/bin', join(homedir(), '.npm-global', 'bin')]
    if (key === 'zcode' || key === 'doubaoWork') {
      夹们.unshift(join(homedir(), '.local', 'share', 'blueprint-agent-tools', key, 'node_modules', '.bin'))
    }
    if (Agent.安装目录) 夹们.push(join(homedir(), ...Agent.安装目录))
    if (key === 'miniMaxCode' && process.env.MCODE_INSTALL_DIR) 夹们.push(join(process.env.MCODE_INSTALL_DIR, 'bin'))
    for (const 夹 of 夹们.filter(isAbsolute)) for (const 程序 of 程序们) {
      const 文件 = join(夹, 程序)
      try { accessSync(文件, constants.X_OK); return { 命令: [文件], 登录: Agent.登录, 状态: Agent.登录状态, 版本参数: ['--version'] } } catch {}
    }
    throw new Error(`${Agent.名} 的 ${Agent.程序} 程序不在`)
  }
  throw new Error('没有这家 Agent')
}

// 提供方启动时会去掉带凭据特征的环境变量；我们启动时同样去掉，用的是它自己登录的账号。
const 凭据变量 = /(API_?KEY|AUTH_TOKEN|ACCESS_TOKEN|SECRET|PASSWORD)/i
const 额外凭据变量 = {
  qoder: /^QODER_SERVICE_ACCOUNT_KEY$/i,
  copilot: /^(?:COPILOT_GITHUB_TOKEN|GH_TOKEN|GITHUB_TOKEN)$/i,
}
export const 干净环境 = Agent => 补系统代理环境(Object.fromEntries(Object.entries(process.env)
  .filter(([key]) => !凭据变量.test(key) && !额外凭据变量[Agent]?.test(key))))

/**
 * Codex 自己要写的两处（照 1.1.8 的项目隔离）：`~/.codex/tmp` 和 `~/.codex/installation_id`。登录和设置（auth.json、config.toml）不在里面，照旧写不进。
 * 它的状态库另放到这次的临时目录（`外部环境` 的 CODEX_SQLITE_HOME）。
 */
function Codex可写() {
  const home = process.env.CODEX_HOME || join(homedir(), '.codex')
  return [join(home, 'tmp'), join(home, 'installation_id')]
}

function 用户路径(路) {
  const home = homedir()
  return process.platform === 'win32' ? Windows用户路径(路, home) : 路.replace(/^~(?=\/|$)/, () => home)
}

export const Pi设置目录 = () => resolve(用户路径(process.env.PI_CODING_AGENT_DIR || join(homedir(), '.pi', 'agent')))
// Windows ACL 按目录授予写入。把 Blueprint 的账号和设置放在单独的目录，避免授予原生 Pi 档案的写权限。
export const PiWindows设置目录 = () => join(Pi设置目录(), 'blueprint-windows')
export const Pi会话根 = () => join(Pi设置目录(), 'sessions', 'blueprint')
export const Pi项目会话目录 = 根 => join(Pi会话根(), createHash('sha256').update(根).digest('hex'))
export const Pi桥路径 = fileURLToPath(new URL('./Pi桥.mjs', import.meta.url))

function ACP数据目录们(key, 根) {
  if (key === 'doubaoWork') {
    const 位置 = 豆包数据目录()
    if (!位置) throw new Error('无法确定豆包 CLI 数据目录')
    return [真路径(位置)]
  }
  const Agent = Agent按键[key]
  if (!Agent) return []
  const home = homedir()
  const 默认 = Agent.会话存储 && join(home, ...Agent.会话存储)
  let 位置 = Agent.会话存储变量 && process.env[Agent.会话存储变量]
  if (key === 'kimiCode') 位置 = process.env.KIMI_CODE_HOME
  if (key === 'grok') 位置 = process.env.GROK_HOME
  if (key === 'zcode') 位置 = process.env.ZCODE_HOME
  if (key === 'miniMaxCode') {
    const profile = process.env.MINIMAX_PROFILE
    位置 = process.env.MINIMAX_DATA_DIR?.trim() || process.env.MAVIS_DATA_DIR?.trim() ||
      (profile && profile !== 'default' && /^[\w-]+$/.test(profile) ? 默认 + '-' + profile : undefined)
  }
  const 目录们 = [位置 || 默认]
  // TRAE 的私有运行目录可以单独移动，共享的安装标识和技能仍写到 ~/.trae。
  if (key === 'trae' && 位置) 目录们.push(默认)
  const XDG默认 = { CONFIG: '.config', DATA: '.local/share', STATE: '.local/state', CACHE: '.cache' }
  for (const 分类 of Agent.XDG会话存储 || []) {
    const WindowsDevin根 = key === 'devin' && process.platform === 'win32'
      ? (分类 === 'CONFIG' ? process.env.APPDATA || join(home, 'AppData', 'Roaming') : process.env.LOCALAPPDATA || join(home, 'AppData', 'Local')) : null
    const 基础 = process.env[`XDG_${分类}_HOME`] || WindowsDevin根 || join(home, XDG默认[分类])
    目录们.push(join(用户路径(基础), Agent.程序))
  }
  if (key === 'codeBuddy') {
    const 认证根 = process.platform === 'darwin' ? join(home, 'Library', 'Application Support')
      : process.platform === 'win32' ? process.env.APPDATA || join(home, 'AppData', 'Roaming')
        : join(home, '.local', 'share')
    目录们.push(join(认证根, 'CodeBuddyExtension', 'Data', 'Public', 'auth'))
  }
  return [...new Set(目录们.filter(Boolean).map(目录 => {
    const 路径 = 真路径(resolve(根, 用户路径(目录)))
    if (在内(路径, 真路径(home)) || dirname(路径) === 路径) throw new Error('Agent 数据目录需要指向专用文件夹')
    return 路径
  }))]
}

/**
 * 和节点一样的项目边界（`隔离.js` 的 范围Of）：整个项目能读写，系统文档、上一级别的项目、私人文件夹碰不到。
 * Codex 多放行它自己要写的那两处。`节` 给了编号，临时目录就是这个节点自己的那一个。
 */
export function 外部范围(根, 节, key) {
  const 范围 = 范围Of(null, 根, 节)
  // 项目紧挨 Blueprint 源码时，项目父目录的默认规则也会拦住宿主的工具入口。
  if (节?.编号 && 分工MCP(根, 节.编号)) 范围.读.push(真路径(分工MCP脚本))
  if (key === 'pi') {
    const 配置 = Pi设置目录()
    const 程序文件 = ['auth.json', 'auth.json.lock', 'settings.json.lock', 'trust.json.lock'].map(名 => join(配置, 名))
    const 项目会话 = Pi项目会话目录(范围.根)
    // Pi 先读取这一份扩展，才会注册分工工具和原生分叉命令。
    return { ...范围, 写: [...范围.写, 项目会话, ...程序文件], 读: [...范围.读, 项目会话, 真路径(Pi桥路径)], 护: [...范围.护, Pi会话根()] }
  }
  const 存储们 = ACP数据目录们(key, 范围.根)
  if (存储们.length) return { ...范围, 读: [...范围.读, ...存储们], 写: [...范围.写, ...存储们] }
  return key === 'codex' ? { ...范围, 写: [...范围.写, ...Codex可写()] } : 范围
}

/** 「试一次」「查模型」用的：项目根换成一个用完就删的临时目录，别的照旧（私人文件夹读不到，临时目录之外写不进）。 */
export function 试跑范围(根, key) {
  const 真根 = realpathSync(根)
  return { 根: 真根, 写: [真根, ...(key === 'codex' ? Codex可写() : [])], 读: [真根], 禁: [], 护: [...用户私人位置()], 编号: '试跑' }
}

/** 这个范围的命令会拿到的临时目录（`隔离命令` 给的 TMPDIR 就是它）：先建好，启动前要往里放东西（交回格式）。 */
export function 外部临时目录(范围) {
  const 夹 = join(系统临时目录(), 'blueprint', 范围.编号 || '项目')
  mkdirSync(夹, { recursive: true })
  return 夹
}

/** 套完边界以后再补的环境：Codex 的状态库放进临时目录；Claude Code 的命令工具在自己的临时目录里建东西，默认在边界外的 /private/tmp（1.1.8 实测）。 */
export function 外部环境(key, env) {
  if (key === 'codex' || key === 'claudeCode') {
    const 取 = 名 => process.platform === 'win32' ? Windows环境变量(env, 名) : env[名]
    const 临时 = ['TMPDIR', 'TEMP', 'TMP'].map(取).find(路径 => 完整路径(路径)) || 系统临时目录()
    if (key === 'claudeCode') return { ...env, CLAUDE_CODE_TMPDIR: 临时 }
    const 夹 = join(临时, 'codex-state')
    mkdirSync(夹, { recursive: true })
    return { ...env, CODEX_SQLITE_HOME: 夹 }
  }
  return env
}
