import { readFile } from 'node:fs/promises'
import { Agent目录 } from '../defaults/src/外部agent/目录.js'
import { 读取界面源码 } from '../../../viewer/界面语言生成.mjs'

export async function 节点标志数据() {
  const 标志们 = await Promise.all(Agent目录.map(async ({ 类型 }) => {
    for (const [后缀, 媒体] of [['svg', 'image/svg+xml'], ['png', 'image/png']]) {
      const 路径 = new URL(`./agent-logos/${类型 || 'deepseek-harness'}.${后缀}`, import.meta.url)
      try {
        const 标志 = 后缀 === 'svg' ? Buffer.from(await 读取界面源码(路径)) : await readFile(路径)
        return [类型 || '普通', `data:${媒体};base64,${标志.toString('base64')}`]
      } catch (error) {
        if (error.code !== 'ENOENT') throw error
      }
    }
    return null
  }))
  return `const 节点标志们 = new Map(${JSON.stringify(标志们.filter(Boolean))});\n`
}
