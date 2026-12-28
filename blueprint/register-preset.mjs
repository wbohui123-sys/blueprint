// 源码 profile 的链接只负责发现 bundle；原生注册从 canonical 的真实文件解析。
import { readFile, realpath } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parse } from 'yaml'

export const name = 'blueprint-preset'
export const inject = ['agentPresets']

export async function apply(ctx) {
  const entry = pathToFileURL(await realpath(fileURLToPath(import.meta.url)))
  const metadata = parse(await readFile(new URL('./preset.yml', entry), 'utf8'))
  const canonical = pathToFileURL(await realpath(fileURLToPath(new URL('./agent.cordis.yml', entry))))
  const plugins = parse(await readFile(canonical, 'utf8'), {
    customTags: [{ tag: 'tag:yaml.org,2002:js', resolve: value => ({ __jsExpr: value }) }],
  })
  // Blueprint 的 profile 直链不进入原生 linked-root 包表；按该 profile 的安装位置加载。
  const profileRequire = createRequire(join(ctx.profileContext.dir, 'package.json'))
  function sourceEntries(rows) {
    for (const row of rows) {
      if (row.name.startsWith('@blueprint/')) row.name = pathToFileURL(profileRequire.resolve(row.name)).href
      if (row.group && Array.isArray(row.config)) sourceEntries(row.config)
    }
  }
  sourceEntries(plugins)
  // dsh 自带的插件（@deepseek-ai/…）照正在跑的这份 dsh 找（11-24）：加载器照 baseUrl 找包，原来 baseUrl 是仓库里这份组装单，
  // 就找到仓库 blueprint/node_modules 里给测试用的旧版（0.2.1-alpha.2），桌面版跑的是自带的 rc.5——节点一直没有 skill 工具、技能目录，
  // dsh 自带的 standard 预设有。Blueprint 自己的几行上面已经换成绝对地址，不受 baseUrl 影响；`!!js` 表达式里没有用到 baseUrl。
  const 基 = dsh基() ?? canonical.href
  await ctx.effect(() => ctx.extend({ baseUrl: 基 }).agentPresets.register({ ...metadata, plugins }),
    'Blueprint canonical preset')
}

/** 正在跑的这份 dsh 的位置：启动参数里第一个在 node_modules/@deepseek-ai/ 下面的文件（桌面版是 app.asar 里的 dsh-desktop-host，命令行是 dsh 自己的入口）。找不到 → null。 */
function dsh基() {
  for (const 参 of process.argv) {
    const 路 = String(参 ?? '')
    if (路.replaceAll('\\', '/').includes('/node_modules/@deepseek-ai/') && /\.[cm]?js$/.test(路)) return pathToFileURL(路).href
  }
  return null
}
