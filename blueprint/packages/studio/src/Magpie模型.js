import { request } from 'node:http'
import { Readable } from 'node:stream'
import { LlmAdapter, resolveImageAttachmentAccess } from '@deepseek-ai/dsh-llm'
import { 查Magpie, Magpie是否启用, Magpie模型ID, Magpie模型提供方, Magpie运行模型 } from '../../defaults/src/外部agent/Magpie.js'

const 名称 = 'Magpie'
const 协议 = 'openai-completions'
const 档位 = ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max']
const 默认上下文 = 128_000
const 默认输出上限 = 16_384

function 模型概况(行, id) {
  return { provider: Magpie模型提供方, id, name: 行?.名字 || id, inputModalities: 行?.图片 ? ['text', 'image'] : ['text'] }
}

// Magpie 是本机服务，调用模型时和读取目录一样直连环回地址。
function Magpie请求(url, { method, headers, body, signal } = {}) {
  return new Promise((resolve, reject) => {
    const 请求 = request(url, { method, headers: Object.fromEntries(new Headers(headers)), signal, agent: false }, 回 => {
      const 有响应体 = ![204, 205, 304].includes(回.statusCode)
      if (!有响应体) 回.resume()
      resolve(new Response(有响应体 ? Readable.toWeb(回) : null, { status: 回.statusCode, headers: 回.headers }))
    })
    请求.on('error', reject)
    请求.end(body)
  })
}

async function 创建调用适配(ctx, 行) {
  const [{ PiAiAdapter }, { openAICompletionsApi }] = await Promise.all([
    import('@deepseek-ai/dsh-llm-pi-ai'),
    import('@earendil-works/pi-ai/api/openai-completions.lazy'),
  ])
  const api = openAICompletionsApi()
  const { model, baseURL, apiKey } = 行
  const 概况 = 模型概况(行, model)
  const pi模型 = {
    ...概况, api: 协议, baseUrl: baseURL + '/v1', input: 概况.inputModalities,
    reasoning: 档位.some(档 => 行.档们.includes(档)),
    thinkingLevelMap: Object.fromEntries(档位.map(档 => [档, 行.档们.includes(档) ? 档 : null])),
    contextWindow: 行.contextWindow || 默认上下文,
    maxTokens: 行.maxTokens || 默认输出上限,
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    compat: { supportsStore: false, supportsDeveloperRole: false },
  }
  const profiles = new Map([[Magpie模型提供方, {
    displayName: 名称,
    streamIdleTimeoutMs: 300_000,
    maxRequestImageBytes: 20 * 1024 * 1024,
    maxRequestImages: 50,
    imageOffloadCountQuantum: 10,
    requestImageBudgetCount: 20,
    requestImagePixelBudget: 2048 * 2048,
    modelErrors: new Map(),
    configuredMaxTokens: 行.maxTokens ? new Map([[model, 行.maxTokens]]) : new Map(),
    piProvider: {
      id: Magpie模型提供方, name: 名称, baseUrl: pi模型.baseUrl,
      auth: { apiKey: { name: 名称, resolve: async () => ({ auth: { apiKey }, source: 名称 }) } },
      getModels: () => [pi模型],
      stream: (selected, context, options) => api.stream(selected, context, { ...options, fetch: Magpie请求 }),
      streamSimple: (selected, context, options) => api.streamSimple(selected, context, { ...options, fetch: Magpie请求 }),
    },
  }]])
  return new PiAiAdapter({
    profiles: () => profiles,
    resolveApiKey: async () => apiKey,
    resolveAttachments: () => ctx.get('attachments'),
    resolveImageAccess: (附件, ref) => resolveImageAttachmentAccess(附件, p => ctx.get('fs')?.processPathFromHostPath(p), ref),
  })
}

class Magpie适配 extends LlmAdapter {
  #模型们 = new Map()
  #查询

  constructor(ctx) { super(); this.ctx = ctx }

  providerInfo(provider) { return { id: provider, name: 名称 } }

  async listModels() {
    if (!Magpie是否启用()) { this.#模型们.clear(); return [] }
    this.#查询 ??= 查Magpie().then(({ 模型们 }) => {
      this.#模型们 = new Map(模型们.map(行 => [Magpie模型ID(行.id), 行]))
      return [...this.#模型们].map(([id, 行]) => 模型概况(行, id))
    }).finally(() => { this.#查询 = undefined })
    return this.#查询
  }

  async resolveModel(_provider, model, signal) {
    signal?.throwIfAborted()
    if (!this.#模型们.has(model)) await this.listModels()
    signal?.throwIfAborted()
    const 行 = this.#模型们.get(model)
    const 思考档 = 档位.filter(档 => 行?.档们.includes(档))
    return { ...模型概况(行, model),
      context: { contextWindow: 行?.contextWindow || 默认上下文 },
      ...(行?.maxTokens ? { defaultMaxTokens: 行.maxTokens } : {}),
      ...(思考档.length ? { reasoning: { efforts: 思考档
        .map(id => ({ id, name: id[0].toUpperCase() + id.slice(1) })) } } : {}),
    }
  }

  async prepareCall(provider, model, signal) {
    signal?.throwIfAborted()
    const 行 = await Magpie运行模型('magpie:' + model)
    const 适配 = await 创建调用适配(this.ctx, 行)
    signal?.throwIfAborted()
    return 适配.prepareCall(provider, model, signal)
  }

  async *stream(options) {
    const call = await this.prepareCall(options.provider, options.model, options.signal)
    yield* call.stream(options)
  }
}

export function 接Magpie模型(ctx) {
  ctx.llm.registerAdapter([Magpie模型提供方], new Magpie适配(ctx))
}
