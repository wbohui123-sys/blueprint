/** 「Agent 选择」页的安装按钮（11-30）：Codex、Claude Code 的提供方包 dsh 不随装，在插件页的官方列表里按需装。
 * 这里请 dsh 的插件管理去装和当前 DeepSeek Harness 同版本的那一份（官方列表给的安装目标），只装包、不启用官方插件：
 * Blueprint 的节点只要包里的程序；官方插件启用了会多挂 subagent_codex 这类工具（节点身上另有一道拿掉，host 外部委派.js）。
 * 已经装了的不重装；用户自己启用了官方插件也照样能用，不去关它。 */

export const 提供方包 = Object.freeze({ codex: '@deepseek-ai/dsh-subagent-codex', claudeCode: '@deepseek-ai/dsh-subagent-claude-code' })

/** 装好回 { 装了: true|false, 版本? }；装不了抛错，话里说清怎么办。pluginManager 是 dsh 的插件管理服务（ctx.get('pluginManager')）。 */
export async function 装提供方(pluginManager, key) {
  const 名 = 提供方包[key]
  if (!名) throw new Error('没有这家 Agent')
  if (typeof pluginManager?.listBundles !== 'function' || typeof pluginManager?.installBundle !== 'function') {
    throw new Error('这个 DeepSeek Harness 不能从这里安装。请到侧栏「插件」的官方插件里安装它，再回来点「重新检测」。')
  }
  const 条 = (await pluginManager.listBundles()).find(b => b?.name === 名)
  if (条?.installed && 条.availability !== 'missing') return { 装了: false, 版本: 条.version }
  const spec = 条?.installTarget?.spec
  if (!spec) throw new Error('这个 DeepSeek Harness 的官方插件列表里没有它。请到侧栏「插件」里找一找，装好后回来点「重新检测」。')
  const 结果 = await pluginManager.installBundle(spec, { enabled: false, saveExact: true })
  if (结果?.pendingBuilds?.length) throw new Error(`安装要先批准 ${结果.pendingBuilds.join('、')} 的安装脚本。请到侧栏「插件」的官方插件里安装它，按提示批准，再回来点「重新检测」。`)
  if (结果?.error || 结果?.application === 'failed' || 结果?.application === 'cancelled') {
    const 原因 = 结果?.error?.message || 结果?.error?.code || 结果?.application
    throw new Error(`没装上（${原因}）。可以到侧栏「插件」的官方插件里再试一次。`)
  }
  return { 装了: true, 版本: 结果?.version || 条?.installTarget?.version, ...(结果?.application === 'restart-required' ? { 要重启: true } : {}) }
}
