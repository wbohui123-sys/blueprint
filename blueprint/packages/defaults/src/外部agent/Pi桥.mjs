// Pi 在自己的进程里执行分工和指定轮次的原生分叉，避免在 Blueprint 里重写会话文件。
export default function BlueprintPi(pi) {
  const 服务 = process.env.BLUEPRINT_PI_MCP
  if (服务) pi.registerMcpServer('blueprint', JSON.parse(服务))
  const Magpie = process.env.BLUEPRINT_PI_MAGPIE
  if (Magpie) {
    const { provider, config } = JSON.parse(Magpie)
    pi.registerProvider(provider, config)
  }
  if (process.env.BLUEPRINT_PI_FORK !== '1') return
  pi.registerCommand('blueprint-fork', {
    description: 'Fork the selected Blueprint conversation turn',
    async handler(锚, ctx) {
      if (!/^[A-Za-z0-9_.-]+$/.test(锚) || !ctx.sessionManager.getEntry(锚)) throw new Error('Pi 会话中找不到这一轮')
      await ctx.fork(锚, { position: 'at' })
    },
  })
}
