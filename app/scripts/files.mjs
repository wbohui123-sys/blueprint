import { cp, mkdir, readdir, readlink } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join, relative, resolve, isAbsolute } from 'node:path'

// blueprint/packages 下有几个包就拷几个（11-20：重建后包名换过一轮，写死的名单让更新 mini 断了）。
export async function corePackages(source) {
  return (await readdir(join(source, 'blueprint/packages'), { withFileTypes: true }))
    .filter(item => item.isDirectory() && !excluded.has(item.name)).map(item => item.name).sort()
}
// 插件、预设（带节点身上那棵框架）、蓝图的模板：宿主从 bundle 根读（host/src/插件目录.js、框架.js、模板.js）。
const bundleFolders = ['plugins', 'presets', '模板']
const excluded = new Set(['node_modules', '.git', '.DS_Store', '旧', '.cache', 'evaluation'])

export async function copySource(source, destination, { tests = false } = {}) {
  await mkdir(join(destination, 'blueprint/packages'), { recursive: true })
  for (const file of ['package.json', 'cordis.patch.yml', 'agent.cordis.yml', 'preset.yml', 'register-preset.mjs']) {
    await cp(join(source, 'blueprint', file), join(destination, 'blueprint', file))
  }
  const filter = async path => {
    if (path.split('/').some(part => excluded.has(part))) return false
    if (!tests && /\.test\.js$/.test(path)) return false
    return true
  }
  for (const name of await corePackages(source)) {
    await cp(join(source, 'blueprint/packages', name), join(destination, 'blueprint/packages', name), { recursive: true, dereference: false, filter })
  }
  // 预设框架里的块是指向 plugins/ 的相对链接，原样保留：落块时按原件真实位置找代码和 @提示词。
  // 蓝图的模板可以一个都没有（系统自带的模板由用户自己做），没有这一夹就不拷。
  for (const name of bundleFolders) {
    if (name === '模板' && !existsSync(join(source, 'blueprint', name))) continue
    await cp(join(source, 'blueprint', name), join(destination, 'blueprint', name), { recursive: true, dereference: false, verbatimSymlinks: true, filter })
  }
  // 旧 viewer 页面 10-15 下线，运行时不再读它；只随导出源码给它自己的测试用。
  // 例外是界面语言的机制和英文表：服务端拼给界面的句子（studio/src/界面语言.js）运行时要读这两份。
  if (tests) await cp(join(source, 'viewer'), join(destination, 'viewer'), { recursive: true,
    filter: path => !path.split('/').some(part => excluded.has(part)) })
  else {
    await mkdir(join(destination, 'viewer'), { recursive: true })
    for (const file of ['界面语言.js', '英文.json']) await cp(join(source, 'viewer', file), join(destination, 'viewer', file))
  }
  await assertNoLinks(destination)
}

/** 包里不许有搬走就断的链接：只认指向包内的相对链接（预设的框架 → plugins/）。 */
export async function assertNoLinks(path, root = path) {
  for (const item of await readdir(path, { withFileTypes: true })) {
    const target = join(path, item.name)
    if (item.isSymbolicLink()) {
      const link = await readlink(target), to = resolve(dirname(target), link), rel = relative(resolve(root), to)
      if (isAbsolute(link) || rel.startsWith('..') || isAbsolute(rel)) throw new Error(`发布资源包含不能搬走的软链接：${target}`)
      continue
    }
    if (item.isDirectory()) await assertNoLinks(target, root)
  }
}
