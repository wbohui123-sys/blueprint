import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import LlmRuntime, { createUserMessage } from '@deepseek-ai/dsh-llm'
import { 查Magpie, Magpie模型档, Magpie模型提供方 } from '../defaults/src/外部agent/Magpie.js'
import { 创建Agent默认设置 } from '../defaults/src/外部agent/默认设置.js'
import { 接Magpie模型 } from './src/Magpie模型.js'

test('DSH 从 Magpie 读取原始模型 ID、思考档和上下文，用同一网关流式返回工具调用', async () => {
  const 根 = await mkdtemp(join(tmpdir(), 'blueprint-magpie-dsh-'))
  const ctx = new Context()
  const 原配置 = process.env.XDG_CONFIG_HOME
  const 原数据根 = process.env.BLUEPRINT_DATA_HOME
  process.env.XDG_CONFIG_HOME = 根
  process.env.BLUEPRINT_DATA_HOME = 根
  let 已连接 = true
  let 请求
  const 网关 = createServer(async (req, res) => {
    if (req.url === '/api/hello') return res.end(JSON.stringify({ name: 已连接 ? 'magpie' : 'other' }))
    if (req.url === '/v1/models') return res.end(JSON.stringify({ data: [
      { id: 'gateway/selected-model', display_name: '已选模型', reasoning_levels: ['high', 'ultra'], context_window: 64_000, max_output_tokens: 4096 },
    ] }))
    if (req.url !== '/v1/chat/completions') return res.writeHead(404).end()
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    请求 = { ...JSON.parse(Buffer.concat(chunks)), auth: req.headers.authorization }
    const 帧 = (delta, finish_reason = null) => ({ id: 'completion', object: 'chat.completion.chunk', created: 1,
      model: 'gateway/selected-model', choices: [{ index: 0, delta, finish_reason }] })
    res.writeHead(200, { 'Content-Type': 'text/event-stream' })
    res.end([
      帧({ tool_calls: [{ index: 0, id: 'call_fixture', type: 'function', function: { name: 'test_tool', arguments: '{"key":1}' } }] }),
      帧({}, 'tool_calls'),
    ].map(frame => `data: ${JSON.stringify(frame)}\n\n`).join('') + 'data: [DONE]\n\n')
  })
  try {
    await new Promise((resolve, reject) => {
      网关.once('error', reject)
      网关.listen(0, '127.0.0.1', resolve)
    })
    await mkdir(join(根, 'magpie'))
    await writeFile(join(根, 'magpie', 'settings.json'), JSON.stringify({ port: 网关.address().port }))
    const { 模型们: [网关行] } = await 查Magpie()
    assert.deepEqual(Magpie模型档('codex', 网关行), ['high', 'ultra'])
    const studio = ctx.plugin(child => { child.inject(['llm'], 接Magpie模型) })
    await studio
    await ctx.plugin(LlmRuntime)
    assert.ok(ctx.llm.listProviders().some(row => row.id === Magpie模型提供方 && row.name === 'Magpie'))
    const [行] = await ctx.llm.listModels(Magpie模型提供方)
    assert.deepEqual(行, { provider: 'blueprint-magpie', id: 'gateway/selected-model', name: '已选模型', inputModalities: ['text'] })
    const 能力 = await ctx.llm.resolveModelInfo(行.provider, 行.id)
    assert.equal(能力.context.contextWindow, 64_000)
    assert.equal(能力.defaultMaxTokens, 4096)
    assert.deepEqual(能力.reasoning.efforts.map(档 => 档.id), ['high'])
    const 帧们 = []
    const 运行 = () => ctx.llm.stream({ provider: 行.provider, model: 行.id, reasoningEffort: 'high',
      messages: [createUserMessage({ content: [{ type: 'text', text: '测试' }], source: { kind: 'user' } })],
      tools: [{ name: 'test_tool', description: 'fixture tool', parameters: { type: 'object', properties: {} } }],
    })
    for await (const 帧 of 运行()) 帧们.push(帧)
    assert.equal(请求.model, 'gateway/selected-model')
    assert.equal(请求.reasoning_effort, 'high')
    assert.equal(请求.auth, 'Bearer magpie-blueprint')
    assert.equal(请求.tools[0].function.name, 'test_tool')
    assert.equal(帧们.find(帧 => 帧.type === 'block-end')?.block.type, 'tool-call')
    assert.deepEqual(帧们.at(-1)?.reason, { kind: 'tool-calls' })
    const 设置 = 创建Agent默认设置(根)
    await 设置.write({ Magpie启用: false })
    assert.deepEqual(await ctx.llm.listModels(Magpie模型提供方), [])
    await assert.rejects(ctx.llm.prepareCall({ provider: 行.provider, model: 行.id }), /Magpie 已停用/)
    await 设置.write({ Magpie启用: true })
    assert.deepEqual(await ctx.llm.listModels(Magpie模型提供方), [行])
    已连接 = false
    assert.deepEqual(await ctx.llm.listModels(Magpie模型提供方), [])
    await assert.rejects(ctx.llm.prepareCall({ provider: 行.provider, model: 行.id }), /Magpie 未连接/)
    await studio.dispose()
    assert.equal(ctx.llm.listProviders().some(row => row.id === Magpie模型提供方), false)
  } finally {
    if (原配置 === undefined) delete process.env.XDG_CONFIG_HOME
    else process.env.XDG_CONFIG_HOME = 原配置
    if (原数据根 === undefined) delete process.env.BLUEPRINT_DATA_HOME
    else process.env.BLUEPRINT_DATA_HOME = 原数据根
    await ctx.fiber.dispose()
    await new Promise(resolve => 网关.close(resolve))
    await rm(根, { recursive: true, force: true })
  }
})
