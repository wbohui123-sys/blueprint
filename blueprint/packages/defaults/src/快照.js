/**
 * 项目文件的快照（11-29，要求账构 204）：用户「git 做吧」——节点改坏了文件要能退回某一轮。
 * - 节点每一轮开始前、停下时各存一次；跟上一版一样就不记。
 * - 存在项目外面自己的一个 git 库（`~/.blueprint/快照/<文件夹名>-<路径的短指纹>.git`，测试用 `BLUEPRINT_SNAPSHOT_DIR` 换），
 *   项目自己的 git（分支、提交、暂存区）一样都不碰，项目不是 git 仓库也照存。节点只读（隔离.js）。
 * - 只存代码、场景、说明这类：图片、音视频、压缩包、缓存、超过 20MB 的不存，项目自己的 .gitignore 也照认。
 * - 几个节点同时干活时，一版里会有别人改到一半的东西：退回时一个文件一个文件地取。
 * - 不能只增不删（11-30，构 205）：每存一版量一次库多大，超过 `快照设置.总上限`（2GB）就把较老的一半去掉、剩下的重接成一条，
 *   清掉没人要的东西，直到不超或只剩最新一版。版本号会变，节点照【快照】先 log 再 show。
 * dsh 自带的轮次快照（workspace-changes）会话一放就删、外置节点没有，所以自己存。
 */
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, realpathSync } from 'node:fs'
import { lstat, mkdir, rm, stat, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { 开信息库 } from './内核/库.js'
import { 节点Of } from './内核/节点.js'

/** 超过这么大的文件不存。 */
export const 单个上限 = 20 * 1024 * 1024
/** 一个项目的快照库最多多大（测试改小）。 */
export const 快照设置 = { 总上限: 2 * 1024 ** 3 }
/** 项目里要看的文件多过这么多就不存了（多半是开到了整个大文件夹上）。 */
const 个数上限 = 50_000

const 不存 = [
  '系统文档/', 'node_modules/', '.godot/', '__pycache__/', '.venv/', 'venv/', '.cache/', '.next/', 'DerivedData/', '.build/', '.DS_Store', '*.app/',
  ...['png', 'jpg', 'jpeg', 'gif', 'webp', 'heic', 'tif', 'tiff', 'bmp', 'psd', 'exr', 'hdr'].map(x => `*.${x}`),
  ...['mp4', 'mov', 'webm', 'mkv', 'avi', 'wav', 'mp3', 'ogg', 'flac', 'm4a', 'aif', 'aiff'].map(x => `*.${x}`),
  ...['zip', 'tar', 'gz', 'tgz', '7z', 'dmg', 'pkg', 'iso', 'blend1', 'blend2'].map(x => `*.${x}`),
]

export const 快照总夹 = () => process.env.BLUEPRINT_SNAPSHOT_DIR
  || (process.env.NODE_TEST_CONTEXT ? join(tmpdir(), `bp-快照-测试-${process.pid}`) : join(homedir(), '.blueprint', '快照'))

/** 这个项目的快照库在哪（还没存过也给得出路径）。 */
export function 快照夹(根) {
  let 真 = resolve(String(根))
  try { 真 = realpathSync(真) } catch {}
  const 名 = basename(真).replace(/[^\p{L}\p{N}._-]+/gu, '-') || '项目'
  return join(快照总夹(), `${名}-${createHash('sha1').update(真).digest('hex').slice(0, 8)}.git`)
}

const 跑 = (库夹, 根, 参, 进 = null, 加 = {}) => new Promise((好, 坏) => {
  const 环境 = { ...process.env, ...加, GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C',
    GIT_AUTHOR_NAME: 'Blueprint', GIT_AUTHOR_EMAIL: 'blueprint@localhost', GIT_COMMITTER_NAME: 'Blueprint', GIT_COMMITTER_EMAIL: 'blueprint@localhost' }
  for (const 名 of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY']) delete 环境[名]
  const 子 = execFile('git', [`--git-dir=${库夹}`, `--work-tree=${根}`, '-c', 'core.quotepath=false', ...参],
    { cwd: 根, env: 环境, timeout: 120_000, maxBuffer: 64 * 1024 * 1024 }, (错, 出, 错出) => 错 ? 坏(new Error(String(错出 || 错.message).trim())) : 好(String(出)))
  if (进 != null) 子.stdin.end(进)
})

async function 备好库(库夹, 根) {
  if (!existsSync(join(库夹, 'HEAD'))) {
    await mkdir(库夹, { recursive: true })
    await 跑(库夹, 根, ['init', '-q'])
    await 跑(库夹, 根, ['config', 'core.bare', 'false'])
    await 跑(库夹, 根, ['config', 'gc.auto', '256'])
  }
  await mkdir(join(库夹, 'info'), { recursive: true })
  await writeFile(join(库夹, 'info', 'exclude'), 不存.join('\n') + '\n')
  // 上次存到一半程序没了，留下的锁：这个库只有我们写，放久了的就清掉。
  const 锁 = join(库夹, 'index.lock')
  try { if (Date.now() - (await stat(锁)).mtimeMs > 10 * 60_000) await rm(锁) } catch {}
}

async function 存一版(根, 说明) {
  const 真根 = realpathSync(根)
  if (真根 === realpathSync(homedir()) || 真根 === '/') return null
  const 库夹 = 快照夹(真根)
  await 备好库(库夹, 真根)
  const 们 = [...new Set((await 跑(库夹, 真根, ['ls-files', '-z', '--cached', '--others', '--exclude-standard'])).split('\0').filter(Boolean))]
  if (们.length > 个数上限) throw new Error(`要看的文件有 ${们.length} 个，超过 ${个数上限}，没存`)
  const 收 = [], 拿掉 = []
  for (const 路 of 们) {
    if (路.endsWith('/')) continue // 里面另有一个 git 仓库：不进
    let 样
    try { 样 = await lstat(join(真根, 路)) } catch { 拿掉.push(路); continue }
    if (样.isDirectory()) continue
    if (样.size > 单个上限) 拿掉.push(路); else 收.push(路)
  }
  if (拿掉.length) await 跑(库夹, 真根, ['update-index', '--force-remove', '-z', '--stdin'], 拿掉.join('\0') + '\0')
  if (收.length) await 跑(库夹, 真根, ['update-index', '--add', '--remove', '-z', '--stdin'], 收.join('\0') + '\0')
  const 树 = (await 跑(库夹, 真根, ['write-tree'])).trim()
  const 上 = await 跑(库夹, 真根, ['rev-parse', '-q', '--verify', 'HEAD']).then(x => x.trim(), () => '')
  if (上 && (await 跑(库夹, 真根, ['rev-parse', `${上}^{tree}`])).trim() === 树) return null
  const 版 = (await 跑(库夹, 真根, ['commit-tree', 树, ...(上 ? ['-p', 上] : [])], 说明 + '\n')).trim()
  await 跑(库夹, 真根, ['update-ref', 'HEAD', 版])
  await 跑(库夹, 真根, ['gc', '--auto', '-q']).catch(() => {})
  await 瘦(库夹, 真根)
  return 版
}

/** 库有多大（字节）：散的、打包的都算。 */
export async function 库多大(库夹, 根) {
  const 行们 = Object.fromEntries((await 跑(库夹, 根, ['count-objects', '-v'])).split('\n').map(行 => 行.split(': ')).filter(x => x.length === 2))
  return (Number(行们.size || 0) + Number(行们['size-pack'] || 0) + Number(行们['size-garbage'] || 0)) * 1024
}

/** 超了总上限：较老的一半去掉，剩下的按原来的说明、时间重接成一条，清掉没人要的；直到不超或只剩一版。 */
async function 瘦(库夹, 根) {
  for (let 回 = 0; 回 < 20 && await 库多大(库夹, 根) > 快照设置.总上限; 回++) {
    const 们 = (await 跑(库夹, 根, ['rev-list', '--reverse', 'HEAD'])).split('\n').filter(Boolean)
    if (们.length <= 1) { console.log(`Blueprint: ⚠️ 项目快照只剩一版也超过上限（${Math.round(快照设置.总上限 / 1024 ** 2)}MB），先这样`); return }
    let 上 = ''
    for (const 旧 of 们.slice(Math.floor(们.length / 2))) {
      const [树, 作时, 提时, ...说] = (await 跑(库夹, 根, ['log', '-1', '--format=%T%n%aI%n%cI%n%B', 旧])).split('\n')
      上 = (await 跑(库夹, 根, ['commit-tree', 树, ...(上 ? ['-p', 上] : [])], 说.join('\n').trimEnd() + '\n',
        { GIT_AUTHOR_DATE: 作时, GIT_COMMITTER_DATE: 提时 })).trim()
    }
    await 跑(库夹, 根, ['update-ref', 'HEAD', 上])
    await 跑(库夹, 根, ['reflog', 'expire', '--expire=now', '--all'])
    await 跑(库夹, 根, ['gc', '--prune=now', '-q'])
  }
}

// 同一个项目一个接一个地存。
const 排着 = new Map()
/** 存一版。不抛错（存不成只喊一声，不碍节点干活）；没变化或存不成回 null。 */
export function 存快照(根, 说明) {
  const 键 = 快照夹(根)
  const 下一个 = (排着.get(键) || Promise.resolve()).then(() => 存一版(根, String(说明 || '快照')))
    .catch(error => { console.log(`Blueprint: ⚠️ 项目快照没存成 —— ${error.message}`); return null })
  排着.set(键, 下一个)
  return 下一个
}
/** 等手上排着的都存完（测试用）。 */
export const 等快照 = () => Promise.all(排着.values())

/** 节点开始前、停下时存一版：说明写谁、什么时候、它这一轮最后说的第一行。不用等。 */
export function 记快照(根, 编号, 何时, 它说 = '') {
  let 名 = ''
  try { const 库 = 开信息库(根); 名 = (库 && 节点Of(库, String(编号))?.名字) || '' } catch {}
  const 头 = String(它说 || '').split('\n').map(行 => 行.trim()).find(Boolean) || ''
  return 存快照(根, `${编号}${名 ? `「${名}」` : ''}${何时}${头 ? `：${[...头].slice(0, 80).join('')}` : ''}`)
}
