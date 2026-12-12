import { readFile } from 'node:fs/promises'
const root = new URL('../../../', import.meta.url)
const read = path => readFile(new URL(path, root), 'utf8')
function between(source, from, to) {
  const start = source.indexOf(from), end = source.indexOf(to, start + from.length)
  if (start < 0 || end < 0 || source.indexOf(from, start + 1) >= 0) throw new Error(`Studio 表单接缝不合：${from}`)
  return source.slice(start + from.length, end)
}
function replaceOnce(source, from, to) {
  if (source.indexOf(from) < 0 || source.indexOf(from) !== source.lastIndexOf(from)) throw new Error(`Studio 表单接缝不合：${from}`)
  return source.replace(from, to)
}
// 节点文档的阅读样式和 Markdown 渲染（从旧 Studio 原件搬）。
// 11-22 自由蓝图：新建项目的表单（名称、描述、强度、协作方式、模型）撤了——点「新项目」直接建一个空项目；原来的表单生成在
// `回收站/驾驶舱-2026-11-22/blueprint/packages/layout/表单生成.mjs`。
export async function 生成表单() {
  const studio = await read('viewer/studio.html')
  const tokens = between(studio, ':root{', '\n}').replace(/(--st-([a-z]+)-(rail|paper|line|ink)):([^;]+);/g, '$1:var(--skin-st-$2-$3,$4);') + `
--canvas:var(--skin-canvas,#FAFBFC);--surface:var(--skin-surface,#FFFFFF);--workspace:var(--skin-workspace,#F5F6F7);--frame:var(--skin-soft,#F1F3F5);--section:var(--skin-selected,#E6EBF0);
--hairline:var(--skin-line,#DDE2E7);--line-strong:var(--skin-control,#B7C0CB);--ink:var(--skin-ink,#1D232A);--ink-2:var(--skin-secondary,#59616B);--ink-3:var(--skin-muted,#68717B);
--font-ui:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei UI","Microsoft YaHei",sans-serif;
--sys-fill:var(--skin-spine,#1D232A);--selection-line:var(--skin-focus,#1D232A);--chip:var(--skin-soft,#F1F3F5);`
  // 旧阅读样式的全体零圆角会盖过输入控件；只撤掉这条视觉重置。
  const readingCss = replaceOnce(await read('viewer/stream.css'), 'border-radius: 0 !important;', '')
  const style = `@scope (.bp-node-doc) { :scope {${tokens}} ${readingCss} }\n`
  const stream = await read('viewer/stream-render.js')
  const element = 'function el(tag, cls, text) {' + between(stream, '  function el(tag, cls, text) {', '\n  /* ---------------- context 词块')
  const markdown = 'const RE_INLINE = ' + between(stream, '  const RE_INLINE = ', '\n  /* ---------------- 正文(明示档')
  // open：给了就让正文里点名的项目文件、[字](路径) 链接点得开（外部节点对话页用，11-26）；节点卡不给，照旧一条链接不长。
  const render = `function renderNodeMarkdown(host, source, open = null) { const on文件 = open, on链接 = open; ${element} ${markdown} renderMarkdown(host, source); }`
  // 模型设置（createBlueprintModelSettings）顶栏的「连接模型」引导、项目服务.js 还在用。
  const projectModels = await readFile(new URL('./项目模型.js', import.meta.url), 'utf8')
  return { code: projectModels + '\n' + render, prefix: '', style }
}
