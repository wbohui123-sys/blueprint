// 仓库里跑测试要的依赖（11-21）：blueprint/node_modules 做成一个文件夹，里面逐个链到 .dsh/profiles/node_modules 的包。
// 原来整个 node_modules 是一个链接；桌面版用链接方式装 Blueprint 时会顺着它找到 3090 那份 0.2.1 的 Codex 子节点、拒装。
// 所以这里跳过 Codex：仓库里的测试用不到它，桌面版只找得到它自己 profile 里装的那份。
//   node blueprint/开发依赖.mjs
import { lstat, mkdir, readdir, rm, symlink } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const 源 = fileURLToPath(new URL('../.dsh/profiles/node_modules', import.meta.url))
const 出 = fileURLToPath(new URL('./node_modules', import.meta.url))
const 跳过 = new Set(['@deepseek-ai/dsh-subagent-codex', '.bin', '.pnpm', '.modules.yaml', '.package-lock.json', '.DS_Store'])
// 依赖都是目录；Windows 用目录接合点，普通用户也能创建。
const 接上 = (源包, 目标) => process.platform === 'win32'
  ? symlink(源包, 目标, 'junction')
  : symlink(relative(dirname(目标), 源包), 目标)

if ((await lstat(出).catch(() => null))?.isSymbolicLink()) await rm(出)
await rm(出, { recursive: true, force: true })
await mkdir(出)
let 数 = 0
for (const 名 of await readdir(源)) {
  if (跳过.has(名)) continue
  if (名.startsWith('@')) {
    await mkdir(join(出, 名))
    for (const 子 of await readdir(join(源, 名))) {
      if (跳过.has(`${名}/${子}`)) continue
      await 接上(join(源, 名, 子), join(出, 名, 子)); 数++
    }
  } else { await 接上(join(源, 名), join(出, 名)); 数++ }
}
console.log(`blueprint/node_modules：链了 ${数} 个包，跳过 Codex 子节点`)
