import { Magpie模型ID, Magpie模型提供方, Magpie运行模型 } from './Magpie.js'

const 思考档 = ['minimal', 'low', 'medium', 'high', 'xhigh', 'max']

/** 只给选择了 Magpie 的单个 Pi 进程注册所选模型。 */
export async function PiMagpie配置(model) {
  if (!Magpie模型ID(model)) return null
  const 模型 = await Magpie运行模型(model)
  const contextWindow = 模型.contextWindow || 128_000
  const 档们 = 思考档.filter(档 => 模型.档们.includes(档))
  return {
    provider: Magpie模型提供方,
    config: {
      name: 'Magpie',
      baseUrl: 模型.baseURL + '/v1',
      apiKey: 模型.apiKey,
      api: 'openai-completions',
      models: [{
        id: 模型.model, name: 模型.名字,
        input: 模型.图片 ? ['text', 'image'] : ['text'],
        contextWindow, maxTokens: Math.min(模型.maxTokens || 16_384, contextWindow),
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
        reasoning: 档们.length > 0,
        thinkingLevelMap: {
          ...Object.fromEntries(思考档.map(档 => [档, 档们.includes(档) ? 档 : null])),
          ...(模型.关闭思考 ? { off: 'none' } : {}),
        },
      }],
    },
  }
}
