/**
 * 项目这一层（11-22 自由蓝图）：一张蓝图＝一个文件夹。
 * - 新项目：在保存位置新建一个空文件夹（自己一个 git 仓库）＋ `系统文档/信息.db`（零节点）。不开会话、不发话，打开就是一张空画布。
 * - 打开已有文件夹：只在里面建 `系统文档/` 和信息库，别的文件一个不动。已经是 Blueprint 项目的，直接拿来用。
 * - 删除项目：停稳项目里的会话，再交给系统回收站。只删在保存位置里建的项目；打开的已有文件夹不挪进回收站（那是用户自己的文件夹）。
 */
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { existsSync } from 'node:fs'
import { appendFile, lstat, mkdir, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises'
import { 完整路径, 输入目录 } from '../../defaults/src/项目路径.js'
import nativePath, { basename, dirname, join, parse, relative, resolve } from 'node:path'
import { homedir } from 'node:os'
import { 开信息库, 关信息库, 信息库路径, 节点们 } from '../../defaults/src/index.js'
import { 写子代理设置 } from '../../defaults/src/外部agent/开关.js'
import { 初始化项目名称 } from './借来的/项目名称.js'
import { 删除中的项目, 删除请求路径 } from './借来的/项目删除状态.js'
import { 关闭节点终端 } from './借来的/终端.js'

const 文档夹名 = '系统文档'
const run = promisify(execFile)

/** 0.4 的工作区由默认环境提供主目录，旧版直接保存路径。缺失目录不能回落到进程工作目录。 */
export function 工作区目录(registry, workspace, api = nativePath) {
  const path = workspace.defaultEnvironmentId == null
    ? workspace.path
    : registry.environments.mainDirectory(workspace.defaultEnvironmentId)
  return 完整路径(path, api) ? api.resolve(path) : null
}

/**
 * 项目文件夹自己是一个 git 仓库（11-14）。dsh 的 workspace-changes 每轮开头对 `git rev-parse` 找到的整个工作树拍快照，连没纳入 git 的文件；
 * 项目放在别的大仓库里面时，扫的是外面那个仓库（第一次真跑：两万多个文件撞上 30 秒超时）。在项目里 git init，快照只扫这个项目。
 * 信息.db 变得很勤、又是二进制，写进 .gitignore；系统文档整个写进 .git/info/exclude（模型看不到，重写 .gitignore 也冲不掉）。
 * 已经是仓库的不动；没有 git、建不成，照样建项目。
 */
export const 项目忽略 = '# Blueprint 建项目时写的：节点状态库变得很勤、又是二进制，不进 dsh 每轮的快照和改动。\n系统文档/信息.db*\n'
export const 项目排除 = '\n# Blueprint 建项目时写的：系统文档是程序记账，不进 dsh 每轮的快照和改动卡。\n系统文档/\n'
export async function 建项目仓库(根, { git = 'git' } = {}) {
  if (existsSync(join(根, '.git'))) return false
  try {
    await run(git, ['init', '-q'], { cwd: 根, timeout: 15_000, windowsHide: true })
    if (!existsSync(join(根, '.gitignore'))) await writeFile(join(根, '.gitignore'), 项目忽略)
    await mkdir(join(根, '.git', 'info'), { recursive: true })
    await appendFile(join(根, '.git', 'info', 'exclude'), 项目排除)
    return true
  } catch (error) {
    console.log(`Blueprint: ⚠️ 项目里没建成 git 仓库，dsh 每轮的快照会扫到外面 —— ${error.message}`)
    return false
  }
}

/** 文件夹里立起一张蓝图：项目名、信息库，以及外部 agent 的模型和偏好。 */
async function 立项(根, 名字, { 子代理, Agent默认 } = {}) {
  await mkdir(join(根, 文档夹名), { recursive: true })
  await 初始化项目名称(根, 名字)
  开信息库(根, { 新建: true, 项目名: 名字 })
  const 选 = 子代理 || await Agent默认?.read().then(默认 => 默认.设过 ? 默认 : null, () => null)
  if (选) await 写子代理设置(根, { 模型: 选.模型, 偏好: 选.偏好 })
}

/** 新项目：`项目夹/名字` 新建一个空文件夹（已经有了就拒，不悄悄改名）。回项目文件夹。 */
export async function 建项目(项目夹, 名字, options = {}) {
  const 根 = join(项目夹, 名字)
  if (existsSync(根)) throw new Error(`已经有一个叫「${名字}」的文件夹了（${根}）—— 换个名字`)
  await mkdir(根)
  try {
    await 建项目仓库(根)
    await 立项(根, 名字, options)
    await options.初始化?.(根)
    return 根
  } catch (error) {
    关信息库(根)
    await rm(根, { recursive: true, force: true })
    throw error
  }
}

/** 没给名字时的文件夹名：新项目、新项目 2、新项目 3…… */
export function 空名字(项目夹, 底 = '新项目') {
  for (let i = 1; ; i++) { const 名 = i === 1 ? 底 : `${底} ${i}`; if (!existsSync(join(项目夹, 名))) return 名 }
}

/**
 * 打开已有文件夹：完整路径、在、是文件夹、不是根目录和家目录（`禁止们` 再加别的，比如数据根）、不在另一个项目里面。
 * 已经是 Blueprint 项目的直接回；不是的只建 `系统文档/` 和信息库。回 { 根, 新立 }。
 */
export async function 打开文件夹(路径, { 禁止们 = [], ...options } = {}) {
  const 写的 = 输入目录(路径)
  if (!写的 || 写的.length > 4096 || /[\x00-\x1f]/.test(写的)) throw new Error('请选择有效的文件夹路径')
  if (!完整路径(写的)) throw new Error('请用文件夹的完整路径')
  let 根
  try { 根 = await realpath(resolve(写的)) } catch { throw new Error(`找不到这个文件夹：${写的}`) }
  if (!(await stat(根)).isDirectory()) throw new Error(`${根} 不是一个文件夹`)
  const 挡 = await Promise.all([homedir(), ...禁止们].map(p => realpath(p).catch(() => resolve(p))))
  if (根 === parse(根).root || 挡.some(path => relative(path, 根) === '')) throw new Error('请选择一个专门的项目文件夹，不要选根目录、家目录或 Blueprint 自己的数据目录')
  if (existsSync(信息库路径(根))) return { 根, 新立: false }
  for (let 上 = dirname(根); 上 !== dirname(上); 上 = dirname(上))
    if (existsSync(信息库路径(上))) throw new Error(`这个文件夹在另一个项目（${上}）里面 —— 直接打开那个项目`)
  await 立项(根, basename(根), options)
  await 排除系统文档(根)
  return { 根, 新立: true }
}

/** 已经是 git 仓库的文件夹：把 `系统文档/` 写进本机的 `.git/info/exclude`（不进提交、不改用户的文件），免得程序记账出现在 dsh 每轮的改动卡上。 */
async function 排除系统文档(根) {
  const 信息夹 = join(根, '.git', 'info')
  try {
    if (!(await stat(join(根, '.git'))).isDirectory()) return
    await mkdir(信息夹, { recursive: true })
    const 路径 = join(信息夹, 'exclude')
    const 有了 = existsSync(路径) ? (await readFile(路径, 'utf8')).split('\n').some(行 => 行.trim() === '系统文档/') : false
    if (!有了) await appendFile(路径, 项目排除)
  } catch {}
}

// ── 删除项目 ──────────────────────────────────────────────────────────────

const requests = new Map()
/** 移进系统的废纸篓／回收站（11-30 加 Windows）：Windows 用系统自带的 VisualBasic 文件接口，路径经环境变量传，不拼进命令。 */
async function 系统回收站(root) {
  if (process.platform === 'darwin') return void await run('/usr/bin/trash', ['-s', root])
  if (process.platform === 'win32') {
    const 脚本 = "$ErrorActionPreference = 'Stop'; Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($env:BLUEPRINT_TRASH_PATH, 'OnlyErrorDialogs', 'SendToRecycleBin')"
    await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 脚本], { env: { ...process.env, BLUEPRINT_TRASH_PATH: root }, windowsHide: true })
    return
  }
  throw new Error('此部署暂不支持系统回收站，项目文件未移动')
}

/** 只删保存位置里的 Blueprint 项目文件夹（`projectRoot` 是它所在的保存位置；不在保存位置里的＝打开的已有文件夹，不删）。 */
async function 验项目(root, projectRoot) {
  const [canonical, info] = await Promise.all([realpath(root), lstat(root)])
  if (!info.isDirectory() || info.isSymbolicLink() || relative(canonical, root) !== '') throw new Error('只能删除完整的 Blueprint 项目目录，不能移动符号链接')
  if (!projectRoot) throw new Error('这是打开的已有文件夹。如需删除，请在系统文件管理器里操作')
  if (relative(await realpath(projectRoot), dirname(canonical)) !== '') throw new Error('只能删除项目目录下的完整 Blueprint 项目')
  const 库 = 开信息库(root)
  if (!库) throw new Error('这个文件夹不是 Blueprint 项目')
  return { 库, dev: info.dev, ino: info.ino }
}

/** 这个项目的所有 agent：工作目录在项目里的，或者没有工作目录、顺着父会话认回到项目里的。 */
function 项目Actors(agents, sessions, root, sessionIds) {
  return [...agents.list()].filter(actor => {
    let session = actor.session
    const seen = new Set()
    while (session && !seen.has(session.id)) {
      if (session.header?.cwd) return relative(root, session.header.cwd) === ''
      if (sessionIds.has(session.id)) return true
      seen.add(session.id)
      const parent = session.header?.parentSession
      session = parent ? agents.get(parent)?.session || sessions.get(parent) : undefined
    }
    return false
  })
}

async function 停稳项目(ctx, root, sessionIds) {
  const agents = ctx.get('agents'), sessions = ctx.get('sessions')
  if (!agents?.list || !agents?.get || !sessions?.get) throw new Error('会话服务不可用，项目文件未移动')
  const handled = new Set()
  for (let pass = 0; pass < 5; pass++) {
    const fresh = 项目Actors(agents, sessions, root, sessionIds).filter(actor => !handled.has(actor))
    if (!fresh.length) return
    for (const actor of fresh) { handled.add(actor); sessionIds.add(actor.session.id); actor.cancel({ kind: 'user' }, { keepInbox: true }) }
    await Promise.all(fresh.map(actor => actor.whenIdle?.()))
    await 关闭节点终端(ctx, fresh, '用户删除项目，关闭所属终端')
    await Promise.all(fresh.map(actor => sessions.flush?.(actor.session)))
  }
  throw new Error('项目仍有新执行产生，请稍后重试删除')
}

/** 用户确认后停稳整个项目，再交给系统回收站；会话日志保留。项目按文件夹认（零节点的项目没有会话）。 */
export function 删除项目(ctx, directory, payload, { projectRoot, beforeMove = async () => {}, trash = 系统回收站 } = {}) {
  const { projectPath, requestId } = payload || {}
  if (!完整路径(directory) || !projectPath || typeof requestId !== 'string' || !requestId || requestId.length > 200)
    throw new Error('删除缺少项目目录或请求编号')
  const root = resolve(directory)
  if (!完整路径(projectPath) || relative(root, projectPath) !== '') throw new Error('项目路径对不上，请刷新后重试')
  const 标识 = 删除请求路径(root)
  const key = JSON.stringify([标识, requestId])
  if (requests.has(key)) return requests.get(key)
  if (删除中的项目.has(标识)) throw new Error('项目正在移入回收站，请等待完成')
  删除中的项目.add(标识)
  const task = (async () => {
    const original = await 验项目(root, projectRoot)
    const registry = ctx.get('workspaceRegistry')
    if (!registry?.list || !registry?.delete || !registry?.create) throw new Error('工作区服务不可用，项目文件未移动')
    const sessionIds = new Set(节点们(original.库).map(节 => 节.会话).filter(Boolean))
    await 停稳项目(ctx, root, sessionIds)
    await beforeMove([...sessionIds])
    const current = await 验项目(root, projectRoot)
    if (current.dev !== original.dev || current.ino !== original.ino) throw new Error('项目目录已被替换，未移动文件')
    const removed = []
    try {
      for (const workspace of registry.list()) {
        const path = 工作区目录(registry, workspace)
        if (!path) continue
        const workspacePath = await realpath(path).catch(() => null)
        if (!workspacePath || relative(root, workspacePath) !== '') continue
        removed.push({ path, title: workspace.title, sessionIds: [...workspace.sessionIds] })
        await registry.delete(workspace.id)
      }
      关信息库(root)   // 先关掉 信息.db 的连接，再整个文件夹挪走
      await trash(root)
      if (await lstat(root).then(() => true, () => false)) throw new Error('系统未完成文件夹移动')
    } catch (error) {
      if (await lstat(root).then(() => true, () => false)) {
        try {
          for (const record of removed) {
            const workspace = await registry.create(record.path, record.title || basename(record.path))
            for (const id of record.sessionIds) await workspace.attachSession(id)
          }
        } catch (restoreError) { throw new AggregateError([error, restoreError], '项目文件仍在原位，工作区登记恢复失败，请刷新项目列表') }
        throw new Error(`未移入回收站，项目文件仍在原位，执行已停下：${error.message}`)
      }
      throw error
    }
    return { trashed: true, projectPath: root, sessionIds: [...sessionIds] }
  })()
  requests.set(key, task)
  task.then(() => { while (requests.size > 64) requests.delete(requests.keys().next().value) }, () => requests.delete(key))
  return task.finally(() => 删除中的项目.delete(标识))
}
