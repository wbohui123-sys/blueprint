/**
 * 节点的媒体工具（11-25 用户「把之前版本的硅基流动的图像 api 加进去，现在没有了」）：照 1.1.8 `node/src/媒体工具.js` 搬回来。
 * media_catalog 列出左窗「媒体 API」页配好的服务（连接存在 dsh 配置的 blueprint-media 里，key 走 dsh 凭据，常见是环境变量）；
 * media_call 调用它们生成或理解图片、视频、音频，结果落这个节点所在项目的 素材/AI生成。调用的实现在 studio 的 借来的/媒体服务.js（旧版原样）。
 * 11-30（要求账构 206）：拆出 `媒体目录`、`媒体调用`，Codex、Claude Code 节点经 blueprint 的 MCP 服务也用这两个（studio 平台入口.js 接住）。
 */
import { resolve, join, relative, basename, extname } from 'node:path'
import { constants, existsSync } from 'node:fs'
import { mkdir, copyFile, unlink } from 'node:fs/promises'
import { createMediaManager, callMedia, MEDIA_OPERATIONS, sessionMediaAttachments, 更新媒体归档路径 } from '../../studio/src/借来的/媒体服务.js'

/** 生成的文件先落在 .blueprint-tmp/生成/<任务>/（旧版原样），这里挪进 素材/AI生成/（同名加 -2、-3），回执里的路径跟着改。1.1.8 是节点交工时挪（上架.js），新结构没有交工这一步，生成完就挪。 */
async function 挪进素材(root, files) {
  const 夹 = join(root, '素材', 'AI生成'), 移动们 = []
  for (const file of files) {
    const 源 = resolve(root, file.path)
    if (!relative(join(root, '.blueprint-tmp', '生成'), 源).match(/^[^.]/) || !existsSync(源)) continue
    await mkdir(夹, { recursive: true })
    const 扩 = extname(源), 名 = basename(源, 扩)
    let 目标 = join(夹, 名 + 扩)
    // 多个节点可能同时完成同名作品。目标名必须在写入时独占，避免后到的覆盖先到的。
    for (let i = 2; ; i++) {
      try { await copyFile(源, 目标, constants.COPYFILE_EXCL); break }
      catch (error) {
        if (error.code !== 'EEXIST') throw error
        目标 = join(夹, `${名}-${i}${扩}`)
      }
    }
    await unlink(源)
    移动们.push({ from: relative(root, 源), to: relative(root, 目标) })
    file.path = relative(root, 目标)
  }
  if (移动们.length) await 更新媒体归档路径(root, 移动们)
  return files
}

const 只回一段字 = Object.freeze({
  schema: { type: 'object', additionalProperties: false, required: ['文'], properties: { 文: { type: 'string' } } },
  render: (_参数, 值) => [{ type: 'text', text: String(值.文) }],
})

/** media_call 的参数（dsh 那把照这份；外部节点那份去掉 attachments，它们没有 dsh 会话、也就没有会话附件）。 */
export const 媒体参数 = Object.freeze({ type: 'object', additionalProperties: false, properties: {
  action: { type: 'string', enum: ['run', 'status'], description: '运行媒体任务，或查询已提交的异步任务' },
  connection: { type: 'string', description: 'media_catalog 返回的连接标识' }, model: { type: 'string', description: '目录中的媒体模型 ID' },
  operation: { type: 'string', enum: Object.keys(MEDIA_OPERATIONS) }, prompt: { type: 'string', description: '所需媒体效果、待朗读文字，或要理解的问题' },
  name: { type: 'string', description: '生成时必填：能说明生成物内容的短名称，不含路径或扩展名；用于实际文件名。理解或 status 查询无需填写' },
  files: { type: 'array', items: { type: 'string' }, description: '当前项目内的媒体文件路径；用于理解、编辑图片或参考输入' },
  attachments: { type: 'array', items: { type: 'string' }, description: 'media_catalog 返回的本会话媒体附件 ID；用于处理用户上传的图片、视频、音频' },
  options: { type: 'object', description: '接口实际支持的参数，如 size、seconds、voice；与目录的默认参数合并' },
  job: { type: 'string', description: '查询异步任务时填写此前返回的本地任务编号' },
} })
export const 外部媒体参数 = Object.freeze({ ...媒体参数, properties: Object.fromEntries(Object.entries(媒体参数.properties).filter(([名]) => 名 !== 'attachments')) })

/** media_catalog 回的那一份：配好的服务、用途；有 dsh 会话时带上这个会话的附件。 */
export async function 媒体目录(ctx, { session = null, signal } = {}) {
  return {
    services: await createMediaManager(ctx).catalog(), operations: MEDIA_OPERATIONS,
    attachments: session ? [...(await sessionMediaAttachments(session, ctx, signal)).entries()]
      .map(([id, item]) => ({ id, name: item.ref.name, mimeType: item.mimeType, bytes: item.ref.bytes })) : [],
  }
}

// 同一项目同一 job 的并发查询共用下载和归档。提交和不同任务不互相等待。
const 查询中 = new Map()
export async function 媒体调用(ctx, args, { root, signal, session = null }) {
  if (!root) throw new Error('媒体调用缺少当前项目会话')
  const key = args.action === 'status' && JSON.stringify([resolve(root), args.job])
  if (key && 查询中.has(key)) return 查询中.get(key)
  const task = 调用并归档(ctx, args, { root, signal, session })
  if (!key) return task
  查询中.set(key, task)
  try { return await task } finally { 查询中.delete(key) }
}

async function 调用并归档(ctx, args, { root, signal, session }) {
  const result = await callMedia(ctx, args, { root, cwd: root, signal, session })
  if (Array.isArray(result.files)) result.files = await 挪进素材(root, result.files)
  return { ...result, ...(Array.isArray(result.files) ? { files: result.files.map(file => ({ ...file, path: resolve(root, file.path) })) } : {}) }
}

/** `说明Of(名)`：工具说明（提示词/工具.md 的【名】）；`根Of(agent)`：节点会话的项目文件夹。 */
export function 装媒体工具(ctx, { 说明Of, 根Of }) {
  ctx.tools.register({
    name: 'media_catalog', description: 说明Of('media_catalog'), parameters: { type: 'object', properties: {}, additionalProperties: false },
    output: 只回一段字, isConcurrencySafe: () => true,
    execute: async (_args, exec) => ({ 文: JSON.stringify(await 媒体目录(ctx, { session: exec?.agent?.session, signal: exec?.signal })) }),
  })
  ctx.tools.register({
    name: 'media_call', description: 说明Of('media_call'), output: 只回一段字, timeoutMs: 310000, isConcurrencySafe: () => false,
    parameters: 媒体参数,
    execute: async (args, exec) => ({ 文: JSON.stringify(await 媒体调用(ctx, args, { root: 根Of(exec?.agent), signal: exec?.signal, session: exec?.agent?.session })) }),
  })
}
