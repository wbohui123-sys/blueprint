// 从旧系统 prompt/src/路径.js 拷来（2026-11-09 搬回 Blueprint 前端时，旧包不复活，只拷这些纯小工具）。
import { fileURLToPath } from 'node:url'
import { resolve, join } from 'node:path'
import { Agent设置数据根 } from '../../../defaults/src/外部agent/默认设置.js'
import { 文档目录 } from '../文档目录.js'
import { 创建项目存储 } from './项目存储.js'

// 这个文件在 blueprint/packages/studio/src/借来的/，往上五层是仓库根。
export const 仓库根 = fileURLToPath(new URL('../../../../..', import.meta.url))
// 源码里跑（3090）数据放仓库根；装成插件时往上五层是 profile 目录，数据改放 $DSH_HOME/blueprint（11-21）。
export const 数据根 = Agent设置数据根(仓库根)
export const 项目存储 = 创建项目存储({ dataRoot: 数据根, documents: await 文档目录(数据根), protectedRoots: [仓库根] })
export let 项目路径 = 项目存储.snapshot().defaultRoot
项目存储.subscribe(state => { 项目路径 = state.defaultRoot })
export const 项目位置们 = () => 项目存储.roots()
export const 项目父目录 = directory => 项目存储.parentOf(directory)
/** 新系统的提示词在 info 包里（节点、阶段、原文、工具、选择机、记忆）；旧的 shells、工具、skill、助理 目录都没有了。 */
export const 文字路径 = resolve(process.env.BLUEPRINT_PROMPT_DIR || join(仓库根, 'blueprint', 'packages', 'info', '提示词'))
export const 工具临时目录名 = '.blueprint-tmp'
