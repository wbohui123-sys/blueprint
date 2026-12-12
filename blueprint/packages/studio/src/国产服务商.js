/**
 * 左窗「API」页上一排常用国产服务商（12-04 用户：「多模态 API 的那个 tab，可以直接改成 API tab，用户可以高效的配置他可能要用的主流国产 API」）。
 * 每一家填一把 Key 就接好：对话模型走 dsh（节点挑模型时就有），这家有媒体能力的（小米 MiMo、硅基流动）同一把 Key 顺带接上媒体连接。
 *
 * 对话那一路三种接法：
 * - 原生：DeepSeek 走 dsh 自带的 llm-deepseek，只换 Key。
 * - 目录：dsh 的 pi-ai 目录里本来就有的服务商（zai、moonshotai-cn、minimax-cn、xiaomi）——只写一把 Key（`apiKeyEnv`），地址、协议、
 *   模型和思考档都照 dsh 目录；GLM 目录里的地址是国际站 z.ai，国内要换成智谱开放平台的地址（`地址们`，第一个是默认）。
 * - 自定义：目录里没有的（通义千问、豆包、硅基流动）——OpenAI 兼容接口，模型要自己挑（「获取列表」问它的 /models，问不到就手填）。
 *
 * `Key页` 是去拿 Key 的地方（只开链接，不代填）。`媒体` 是 借来的/媒体服务.js 里媒体模板的 id。
 */
export const 国产服务商们 = Object.freeze([
  { 键: 'deepseek', 名: 'DeepSeek', 说: '对话', Key页: 'https://platform.deepseek.com/api_keys', 对话: { 原生: true } },
  { 键: 'glm', 名: '智谱 GLM', 说: '对话', Key页: 'https://open.bigmodel.cn/', 对话: { 目录: 'zai', 地址们: [
    { 名: '智谱开放平台（按量计费）', url: 'https://open.bigmodel.cn/api/paas/v4' },
    { 名: '智谱 GLM Coding 套餐', url: 'https://open.bigmodel.cn/api/coding/paas/v4' },
    { 名: 'Z.AI 国际站', url: '' },
  ] } },
  { 键: 'kimi', 名: 'Kimi（月之暗面）', 说: '对话', Key页: 'https://platform.moonshot.cn/console/api-keys', 对话: { 目录: 'moonshotai-cn' } },
  { 键: 'minimax', 名: 'MiniMax', 说: '对话', Key页: 'https://platform.minimaxi.com/', 对话: { 目录: 'minimax-cn' } },
  { 键: 'mimo', 名: '小米 MiMo', 说: '对话 · 看图、听声、看视频、转写、语音', Key页: 'https://platform.xiaomimimo.com/', 对话: { 目录: 'xiaomi' }, 媒体: 'media-mimo' },
  { 键: 'qwen', 名: '通义千问（阿里云百炼）', 说: '对话', Key页: 'https://bailian.console.aliyun.com/',
    对话: { 自定义: { id: 'qwen', baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1', api: 'openai-completions' } } },
  { 键: 'doubao', 名: '豆包（火山方舟）', 说: '对话', Key页: 'https://console.volcengine.com/ark',
    对话: { 自定义: { id: 'doubao', baseURL: 'https://ark.cn-beijing.volces.com/api/v3', api: 'openai-completions' } } },
  { 键: 'siliconflow', 名: '硅基流动', 说: '对话（开源模型合集）· 文生图', Key页: 'https://cloud.siliconflow.cn/account/ak',
    对话: { 自定义: { id: 'siliconflow', baseURL: 'https://api.siliconflow.cn/v1', api: 'openai-completions' } }, 媒体: 'media-siliconflow' },
])

/** 一家对话那一路在 dsh 里的路由名：原生的另找（llm-deepseek 那一条），目录的是目录名，自定义的是它的 id。 */
export const 对话路由Of = 家 => 家?.对话?.目录 || 家?.对话?.自定义?.id || null

/** 这一家由谁管：连接清单里的这一行（id）是不是某一家的对话或媒体那一路。是 → 那一家的键。 */
export function 管它的家(id, 原生id = '') {
  for (const 家 of 国产服务商们) {
    if (家.对话?.原生 ? id === 原生id : id === 对话路由Of(家)) return 家.键
    if (家.媒体 && id === 家.媒体) return 家.键
  }
  return null
}
