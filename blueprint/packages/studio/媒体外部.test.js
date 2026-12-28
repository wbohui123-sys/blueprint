// Codex、Claude Code 节点经 MCP 用媒体 API（11-30，要求账构 206）：后台接住 媒体目录、媒体调用，和 DeepSeek 节点那两把同一份；出的图落进项目的 素材/AI生成/。
// 用一个本机的假"硅基流动"：本机地址不要 key，不碰真接口。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { 开信息库, 关信息库, 开节点 } from '../defaults/src/index.js'
import { 平台HTTP } from './src/平台入口.js'
import { 外部run实时产物 } from './src/外部run产物.js'
import { MEDIA_NS, callMedia, 更新媒体归档路径 } from './src/借来的/媒体服务.js'

async function 假服务(t) {
  const 收到 = []
  const 服 = createServer(async (req, res) => {
    let 体 = ''; for await (const 块 of req) 体 += 块
    收到.push({ 路: req.url, 体: 体 ? JSON.parse(体) : null })
    if (req.url === '/v1/images/generations') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ images: [{ url: `http://127.0.0.1:${服.address().port}/图.png` }] })) }
    res.setHeader('Content-Type', 'image/png'); res.end(Buffer.from('89504e470d0a1a0a', 'hex'))
  })
  t.after(() => 服.close())
  await new Promise(好 => 服.listen(0, '127.0.0.1', 好))
  return { 地址: `http://127.0.0.1:${服.address().port}/v1`, 收到 }
}

test('外部节点的媒体：GET 分工工具带上两把的说明和参数（没有 attachments）；媒体目录列出服务；媒体调用出图进 素材/AI生成/；不是这个项目的节点退回', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'bp-媒体外部-'))
  const 库 = 开信息库(根, { 新建: true }), 号 = 开节点(库, { 类型: 'claude-code', 名字: '总工程师' })
  t.after(async () => { 关信息库(根); await rm(根, { recursive: true, force: true }) })
  const 服 = await 假服务(t)
  const 连接们 = { 'media-test': { name: '假硅基', baseURL: 服.地址, api: 'siliconflow-image', apiKeyEnv: 'BP_TEST_NO_KEY', models: [{ id: 'Z', name: 'Z', operations: ['image.generate'], defaults: { image_size: '512x512' } }] } }
  const ctx = { get: 名 => ({
    settings: { writable: false, describe: () => [{ ns: MEDIA_NS, revision: 1, value: { connections: 连接们 } }] },
    credentials: { describe: async () => ({ configured: true, writable: false, source: 'env' }), resolve: async () => ({ value: '' }) },
  })[名] }
  const 回们 = []
  const http = 平台HTTP((res, 码, 体) => 回们.push([码, 体]), { projectRootOf: async ({ 项目 }) => 项目, ctx })
  const 发 = 体 => http({ method: 'POST', url: '/studio/api/platform', async *[Symbol.asyncIterator]() { yield Buffer.from(JSON.stringify(体)) } }, {}).then(() => 回们.at(-1))
  await http({ method: 'GET', url: `/studio/api/platform?分工工具=1&项目=${encodeURIComponent(根)}` }, {})
  const 媒体 = 回们.at(-1)[1].value.媒体
  assert.match(媒体.目录.description, /媒体服务/)
  assert.ok(媒体.调用.inputSchema.properties.prompt && !媒体.调用.inputSchema.properties.attachments, '外部节点没有会话附件')
  const [码1, 体1] = await 发({ 动作: '媒体目录', 项目: 根, 编号: 号 })
  assert.equal(码1, 200, JSON.stringify(体1))
  assert.deepEqual(JSON.parse(体1.value.文).services.map(s => [s.connection, s.model]), [['media-test', 'Z']])
  const [码2, 体2] = await 发({ 动作: '媒体调用', 项目: 根, 编号: 号, 参数: { connection: 'media-test', model: 'Z', operation: 'image.generate', prompt: '废土王城', name: '王城' } })
  assert.equal(码2, 200, JSON.stringify(体2))
  const 果 = JSON.parse(体2.value.文)
  assert.equal(果.files.length, 1)
  assert.ok(果.files[0].path.startsWith(join(根, '素材', 'AI生成')) && existsSync(果.files[0].path), `出的图落进项目：${果.files[0].path}`)
  assert.deepEqual(readFileSync(果.files[0].path).subarray(0, 4), Buffer.from('89504e47', 'hex'))
  assert.equal(服.收到.find(x => x.路 === '/v1/images/generations').体.prompt, '废土王城')
  const 记录 = readFileSync(join(根, '系统文档', '外部run', 号, '对话.jsonl'), 'utf8').trim().split('\n').map(行 => JSON.parse(行))
  assert.deepEqual(记录.map(条 => [条.谁, 条.类, 条.文件]), [['claude', '图', `素材/AI生成/${basename(果.files[0].path)}`]], '出的图记进它的对话：对话、文件廊都看得到')
  assert.ok((await 外部run实时产物(根, 号)).文件们.some(f => f.位置.endsWith('.png')), '文件廊里有这张图')
  const [码3] = await 发({ 动作: '媒体调用', 项目: 根, 编号: 'N99', 参数: {} })
  assert.equal(码3, 400, '不是这个项目的节点')
})

test('媒体目录归档更新原生路径的旧回执，查询返回画廊使用的相对路径', async t => {
  const root = await mkdtemp(join(tmpdir(), 'bp-媒体归档-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const id = '12345678-1234-1234-1234-123456789abc'
  const receipts = join(root, '.blueprint-evidence', 'media')
  const destination = join('素材', '归档')
  await mkdir(receipts, { recursive: true })
  await mkdir(join(root, destination), { recursive: true })
  await writeFile(join(root, destination, '图片.png'), 'fixture')
  await writeFile(join(receipts, `${id}.json`), JSON.stringify({ result: { files: [{ path: join('旧图', '图片.png') }] } }))
  await 更新媒体归档路径(root, [{ from: '旧图', to: destination }])
  const result = await callMedia({}, { action: 'status', job: id }, { root })
  assert.equal(result.files[0].path, '素材/归档/图片.png')
})
