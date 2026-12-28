// 打成插件包（11-21；11-30 改成照发 npm 的样子）：每个包一份 .tgz，和发到 npm 的一模一样。
// 用户在 DeepSeek Harness 的「插件」页只填组合包一个名字，pnpm 照组合包的 dependencies 把九个部件一起装上；
// dsh 再照组合包的依赖树让这些部件能按包名找到（dsh 的 profile 解析：bundle-only 条目）。
//   node blueprint/打包.mjs <输出目录> [--version 1.2.0]
// 跟源码里的区别都在暂存那份上做，仓库不动：
//   版本号统一成这一版；去掉 private；补上许可证、仓库地址、插件商店收录用的关键词；
//   源码里部件之间靠链接（组合包写 peerDependencies、部件互相用相对路径引），包里改成写明的 dependencies、精确到这一版；
//   Codex、Claude Code 沿用组合包的可选 peer，按用户的 DeepSeek Harness 版本另装；
//   预设框架里指向 plugins/ 的链接保存成相对路径文件（npm pack 会丢掉符号链接）；
//   插件代码引 defaults 的相对路径（../../packages/defaults/src/）改成包名（@blueprint/defaults/src/），装成拷贝后 defaults 不在 bundle 里；
//   studio 带上 viewer 的 界面语言.js 和 英文.json（源码里它到仓库的 viewer/ 去读）；
//   包名换成发布用的（12-01）：源码里叫 @blueprint/…，npm 上 @blueprint 这个前缀不归我们，发布用 npm 账号 wbohui123 的前缀——
//   组合包 @blueprint/bundle → @wbohui123/blueprint，部件 @blueprint/host → @wbohui123/blueprint-host；包里所有文字一起换。
import { cp, lstat, mkdir, readFile, readlink, readdir, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const 源 = fileURLToPath(new URL('.', import.meta.url))
const 仓库 = resolve(源, '..')
const 参数 = process.argv.slice(2)
const 版本位 = 参数.indexOf('--version')
const 版本 = 版本位 >= 0 ? 参数.splice(版本位, 2)[1] : undefined
if (!参数[0]) throw new Error('要给输出目录：node blueprint/打包.mjs <输出目录> [--version 1.2.0]')
if (版本 !== undefined && !/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(版本)) throw new Error('版本号写成 1.2.0 这样。')
const 出 = resolve(参数[0])
const 台 = join(出, '暂存')
await rm(台, { recursive: true, force: true })
await mkdir(台, { recursive: true })
const 读包 = async dir => JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'))
const 写包 = (dir, 包) => writeFile(join(dir, 'package.json'), JSON.stringify(包, null, 2) + '\n')
const 不带 = path => /(?:^|[\\/])(?:node_modules|\.DS_Store)(?:[\\/]|$)/.test(relative(源, path)) || /\.test\.js$/.test(path)
const 这版 = 版本 || (await 读包(源)).version
const 仓库地址 = 'git+https://github.com/wbohui123-sys/blueprint.git'
const 前缀 = '@wbohui123'
const 总名 = `${前缀}/blueprint`
const 包名 = 部件 => `${总名}-${部件}`
const 本家 = 名 => 名 === 总名 || 名.startsWith(总名 + '-')

const 部件们 = (await readdir(join(源, 'packages'), { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name).sort()

/** 源码名换成发布名：@blueprint/bundle → 总名，@blueprint/<部件> → 包名(部件)，单写 @blueprint/ 的（按前缀判断的地方）→ 总名。 */
const 换名 = 文 => 文.replace(/@blueprint\/([A-Za-z0-9_-]+)?/g, (全, 名) => !名 ? 总名 : 名 === 'bundle' ? 总名 : 部件们.includes(名) ? 包名(名) : 全)
async function 全换名(dir) {
  for (const 项 of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, 项.name)
    if (项.isDirectory()) { await 全换名(p); continue }
    if (!/\.(m?js|cjs|json|ya?ml|md|css|txt)$/.test(项.name)) continue
    const 原 = await readFile(p, 'utf8'), 新 = 换名(原)
    if (新 !== 原) await writeFile(p, 新)
  }
}

/** 部件之间的相对路径（../../host/src/…、new URL('../../defaults/提示词', …)）：装好后部件是同一个前缀文件夹里的兄弟，
 * 文件夹名跟着包名变成 blueprint-host，路径里的部件名一起换（12-01 换名后 studio 找不到 host 撞出来的）。 */
async function 改兄弟路径(dir) {
  const 式 = new RegExp(`((?:\\.\\./)+)(${部件们.join('|')})/`, 'g')
  for (const 项 of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, 项.name)
    if (项.isDirectory()) { if (项.name !== 'node_modules') await 改兄弟路径(p); continue }
    if (!/\.(m?js|cjs)$/.test(项.name)) continue
    const 原 = await readFile(p, 'utf8'), 新 = 原.replace(式, '$1blueprint-$2/')
    if (新 !== 原) await writeFile(p, 新)
  }
}

/** 每个包都一样的：版本、公开、许可证、仓库地址。 */
function 定型(包, 目录) {
  delete 包.private
  包.version = 这版
  包.license = 'AGPL-3.0-only'
  包.repository = { type: 'git', url: 仓库地址, directory: 目录 }
  return 包
}

/** 一个部件的代码用相对路径（../../host/src/…）够到了哪些别的部件：这些要写成它的依赖，装成拷贝后才是它旁边的兄弟。 */
async function 够到的部件(dir, 部件们, 自己) {
  const 到 = new Set()
  const 走 = async d => {
    for (const 项 of await readdir(d, { withFileTypes: true })) {
      const p = join(d, 项.name)
      if (不带(p)) continue
      if (项.isDirectory()) { await 走(p); continue }
      if (!/\.m?js$/.test(项.name)) continue
      for (const [, 名] of (await readFile(p, 'utf8')).matchAll(/['"](?:\.\.\/)+([^/'"]+)\/src\//g)) if (名 !== 自己 && 部件们.includes(名)) 到.add(名)
    }
  }
  await 走(dir)
  return [...到].sort()
}

// bundle：照 package.json 的 files 拷。保留预设块相对于插件的路径，避免在包里复制另一份插件代码。
const 总包 = await 读包(源), 总台 = join(台, 'bundle')
for (const 项 of [...总包.files, 'package.json', 'LICENSE', 'README.md']) {
  const 链接们 = []
  await cp(join(源, 项), join(总台, 项), { recursive: true, dereference: true, filter: async p => {
    if (不带(p)) return false
    if (项 !== 'presets' || !(await lstat(p)).isSymbolicLink()) return true
    链接们.push([join(总台, relative(源, p)), (await readlink(p)).replaceAll('\\', '/')])
    return false
  } })
  for (const [路径, 目标] of 链接们) await writeFile(路径, 目标, 'utf8')
}
async function 改引用(dir) {
  for (const 项 of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, 项.name)
    if (项.isDirectory()) { await 改引用(p); continue }
    if (!/\.m?js$/.test(项.name)) continue
    const 原 = await readFile(p, 'utf8'), 新 = 原.replace(/(['"])(?:\.\.\/)+packages\/defaults\/src\//g, `$1${包名('defaults')}/src/`)
    if (新 !== 原) await writeFile(p, 新)
  }
}
for (const 夹 of ['plugins', 'presets']) await 改引用(join(总台, 夹))
await 全换名(总台)
{
  const 包 = 定型(await 读包(总台), 'blueprint')
  const peer = {}, 依赖 = {}
  for (const [名, 范围] of Object.entries({ ...包.peerDependencies, ...包.dependencies })) {
    if (本家(名)) 依赖[名] = 这版
    else if (名.startsWith('@deepseek-ai/')) peer[名] = 范围
    else 依赖[名] = 范围
  }
  for (const 名 of 部件们) 依赖[包名(名)] = 这版
  包.peerDependencies = peer
  包.dependencies = Object.fromEntries(Object.entries(依赖).sort(([a], [b]) => a.localeCompare(b)))
  包.keywords = ['dsh-plugin', 'deepseek-harness']
  await 写包(总台, 包)
}
const 台们 = [总台]

for (const 名 of 部件们) {
  const 包台 = join(台, 名)
  await cp(join(源, 'packages', 名), 包台, { recursive: true, dereference: true, filter: p => !不带(p) })
  await cp(join(源, 'LICENSE'), join(包台, 'LICENSE'))
  await 全换名(包台)
  const 包 = 定型(await 读包(包台), `blueprint/packages/${名}`)
  if (名 === 'studio') {
    await mkdir(join(包台, 'viewer'), { recursive: true })
    for (const f of ['界面语言.js', '英文.json']) await cp(join(仓库, 'viewer', f), join(包台, 'viewer', f))
    包.files = [...包.files, 'viewer']
  }
  const 够到 = await 够到的部件(包台, 部件们, 名)
  if (够到.length) 包.dependencies = { ...包.dependencies, ...Object.fromEntries(够到.map(n => [包名(n), 这版])) }
  for (const n of 够到) delete 包.peerDependencies?.[包名(n)]
  await 改兄弟路径(包台)
  await 写包(包台, 包)
  台们.push(包台)
}

function npm入口() {
  if (process.platform !== 'win32') return ['npm']
  const 从目录找 = dir => join(dir, 'node_modules', 'npm', 'bin', 'npm-cli.js')
  const 候选 = [process.env.npm_execpath, 从目录找(dirname(process.execPath))]
  let 入口 = 候选.find(p => p && basename(p) === 'npm-cli.js' && existsSync(p))
  if (!入口) {
    const 命令们 = execFileSync('where.exe', ['npm.cmd'], { encoding: 'utf8' }).trim().split(/\r?\n/)
    入口 = 命令们.map(cmd => 从目录找(dirname(cmd))).find(p => existsSync(p))
  }
  if (!入口) throw new Error('找不到 npm 的 Node.js 入口，请安装包含 npm 的 Node.js')
  return [process.execPath, 入口]
}
const [npm执行, ...npm参数] = npm入口()
const 打一包 = (包台, 目录) => execFileSync(npm执行, [...npm参数, 'pack', '--loglevel=error', '--pack-destination', 目录], {
  cwd: 包台, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true,
}).trim().split(/\r?\n/).at(-1)

const 包文件 = {}
for (const 包台 of 台们) {
  const 文件 = 打一包(包台, 出)
  包文件[包台] = join(出, 文件)
  console.log(join(出, 文件))
}

// 单文件试装包（11-30，还没发 npm 时给别的电脑试装用）：九个部件打进组合包自己的 node_modules（bundleDependencies），
// 在 DeepSeek Harness 的「插件 → 添加插件」里填这个文件的完整路径就能装，不用去 npm 取部件。放在 <输出目录>/单文件/。
{
  const 单台 = join(台, '单文件'), 单出 = join(出, '单文件')
  await cp(总台, 单台, { recursive: true })
  for (const 名 of 部件们) {
    const 夹 = join(单台, 'node_modules', 前缀, `blueprint-${名}`)
    await mkdir(夹, { recursive: true })
    execFileSync('tar', ['-xzf', 包文件[join(台, 名)], '-C', 夹, '--strip-components=1'])
  }
  const 包 = await 读包(单台)
  包.bundleDependencies = 部件们.map(包名)
  await 写包(单台, 包)
  await mkdir(单出, { recursive: true })
  const 文件 = 打一包(单台, 单出)
  console.log(join(单出, 文件))
}
await rm(台, { recursive: true, force: true })
