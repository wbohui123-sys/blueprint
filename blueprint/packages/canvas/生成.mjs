// 发布浏览器半：嵌入 viewer 原件；新图纸通过可选样式改砖的比例，不影响旧 Studio。
import { readFile, writeFile as 写文件 } from 'node:fs/promises'
// 内容没变就不写（11-28）：dsh 看 client.js 的修改时间、大小判断要不要把插件就地换新，白写一次 Blueprint 界面就从头来一次。
const writeFile = async (url, text) => { if (await readFile(url, 'utf8').catch(() => null) === String(text)) return; await 写文件(url, text) }
import { 界面语言段 } from '../../../viewer/界面语言生成.mjs'
const root = new URL('../../../', import.meta.url)
const read = path => readFile(new URL(path, root), 'utf8')
const [renderer, css, studio, canvas, benches, insets, activity, activityStyle] = await Promise.all([
  read('viewer/mirror-render.js'), read('viewer/mirror.css'), read('viewer/studio.html'),
  readFile(new URL('./画布.js', import.meta.url), 'utf8'),
  readFile(new URL('./台树.js', import.meta.url), 'utf8'),
  readFile(new URL('./视图留白.js', import.meta.url), 'utf8'),
  readFile(new URL('./当前运行.js', import.meta.url), 'utf8'),
  readFile(new URL('./当前运行.css', import.meta.url), 'utf8'),
])
const questionProjection = await readFile(new URL('./问题投影.js', import.meta.url), 'utf8')
const cinemaWorkbench = await readFile(new URL('./放映工作台.js', import.meta.url), 'utf8')
const easing = await readFile(new URL('./图纸缓出.js', import.meta.url), 'utf8')
const entranceMotion = await readFile(new URL('./图纸入场动效.js', import.meta.url), 'utf8')
const autoFraming = await readFile(new URL('./图纸自动取景.js', import.meta.url), 'utf8')
const addNode = await readFile(new URL('./加节点.js', import.meta.url), 'utf8')
const dragNode = await readFile(new URL('./拖节点.js', import.meta.url), 'utf8')
const deleteNode = await readFile(new URL('./删节点.js', import.meta.url), 'utf8')
// 主页点模板先画预览、开工才建项目（12-02）。
const templatePreview = await readFile(new URL('./模板预览.js', import.meta.url), 'utf8')
const proposal = await readFile(new URL('./方案.js', import.meta.url), 'utf8')
const inbox = await readFile(new URL('./收件箱.js', import.meta.url), 'utf8')
// 节点的版本叠（段三 2.4，11-24 样稿乙）。
const versions = await readFile(new URL('./版本叠.js', import.meta.url), 'utf8')
// 空白蓝图上的首页（11-22 晚）：神经网络背景照原样搬回，大标题的字体随图纸发布。
const homePage = await readFile(new URL('./首页.js', import.meta.url), 'utf8')
const homeNetwork = await readFile(new URL('./首页神经网络.js', import.meta.url), 'utf8')
const homeFont = (await readFile(new URL('../layout/fonts/inter-latin-regular.woff2', import.meta.url))).toString('base64')
const nodeIdentityStyle = await readFile(new URL('./节点身份.css', import.meta.url), 'utf8')
const nightCanvasStyle = await readFile(new URL('./夜间图纸.css', import.meta.url), 'utf8')
const paperStyle = await readFile(new URL('./编辑纸页.css', import.meta.url), 'utf8')
const softWorkbenchStyle = await readFile(new URL('./柔和工作台.css', import.meta.url), 'utf8')
const engineeringCanvasStyle = await readFile(new URL('./工程蓝图.css', import.meta.url), 'utf8')
const softNightAdaptationStyle = await readFile(new URL('./人文夜间适配.css', import.meta.url), 'utf8')
const treeReads = (await readFile(new URL('../layout/图纸读取.js', import.meta.url), 'utf8')).replace(/^export /gm, '')
const tokens = studio.match(/:root\{([\s\S]*?)\n\}/)?.[1]
if (!tokens) throw new Error('studio 白板令牌形状不合')
// 删除确认框（删节点.js）借旧 Studio 确认框的样式，接缝变化时拒绝生成。
const dialogStyle = studio.match(/\.node-restart-dialog\{[\s\S]*?(?=\n<\/style>)/)?.[0]
if (!dialogStyle) throw new Error('studio 确认框样式形状不合')
const canvasTokens = `${tokens}
--workspace:var(--skin-canvas,#F6F6F6);--surface:var(--skin-surface,#FFF);
--grid-major:var(--skin-grid,rgba(23,23,23,.075));--edge-live:var(--skin-wire,#B8B8B8);
--hairline:var(--skin-line,#E6E6E6);--line-strong:var(--skin-control,#CFCFCF);
--chip:var(--skin-soft,#F5F5F5);--selection-line:var(--skin-focus,var(--skin-action,#171717));
--canvas:var(--skin-surface,#FFFFFF);--frame:var(--skin-soft,#F0F0F0);--section:var(--skin-line,#E9E9E9);
--ink:var(--skin-ink,#171717);--ink-2:var(--skin-secondary,#626262);--ink-3:var(--skin-muted,#707070);
--sys-head:var(--skin-soft,#F0F0F0);--sys-fill:var(--skin-spine,#171717);--sys-ink:var(--skin-spine-ink,#FFFFFF);
${tokens.match(/--st-[a-z]+-(?:rail|paper|line|ink):[^;\n]+;/g).map(token => token.replace(/(--st-([a-z]+)-(rail|paper|line|ink)):([^;]+);/, '$1:var(--skin-st-$2-$3,$4);')).join('')} `
const style = `@scope (.bpc) { :scope {${canvasTokens}} ${css} }
.bpc{--bpc-overlay-top:16px;--root-spine-width:26px;position:absolute;inset:40px 0 0;overflow:hidden;overflow:clip;background:var(--skin-canvas,#fff);color:#171717;font:13px/1.5 -apple-system,system-ui,"Segoe UI","PingFang SC","Microsoft YaHei UI","Microsoft YaHei",sans-serif}
.bpc *{box-sizing:border-box}
/* 普通节点 200×74（含外框）；总节点样式见节点身份.css。 */
.bpc .ncompact .bhead{height:28px;min-height:28px;flex-shrink:0;display:grid;grid-template-columns:max-content minmax(0,1fr) max-content auto;align-items:center;gap:0;padding:0 0 0 6px}
.bpc .ncompact .num{min-width:14px;margin-right:6px}
.bpc .ncompact .bname{font-size:11px;line-height:14px;height:14px;margin-right:6px;display:block;white-space:nowrap;overflow:hidden;text-overflow:clip}
.bpc .ncompact .btype{margin-right:6px}
.bpc .ncompact .node-actions{display:flex;align-items:center;gap:0;align-self:stretch}
.bpc .ncompact .node-toggle,.bpc .ncompact .node-restart{display:grid;place-items:center;flex:none;width:24px;height:24px;min-width:24px;min-height:24px;max-width:24px;max-height:24px;aspect-ratio:1;margin:0;padding:0;border:0;border-left:1px solid #d3d8d9;border-radius:0;background:transparent;color:inherit;cursor:pointer;font:13px/1 ui-monospace,monospace}
.bpc .ncompact .node-icon{display:block;width:12px;height:12px;pointer-events:none}
.bpc .ncompact .node-toggle:hover,.bpc .ncompact .node-restart:hover{background:#e9e9e9}
.bpc .ncompact .node-toggle:disabled,.bpc .ncompact .node-restart:disabled{opacity:.35;cursor:default}
.bpc .ncompact .node-toggle:focus-visible,.bpc .ncompact .node-restart:focus-visible{outline:1px solid #171717;outline-offset:-3px}
.bpc .ncompact>.band{height:44px;min-height:44px;flex-shrink:0}
.bpc .ncompact .rail{width:24px;flex:0 0 24px}
.bpc .ncompact .txt{flex:1;min-width:0;width:auto;padding:4px 8px}
.bpc .ncompact .r1{display:block;white-space:nowrap;overflow:hidden;text-overflow:clip;max-width:100%;height:16px}
.bpc .ncompact .r2{max-width:100%}
@scope (.bpc-confirm-dialog) { :scope, :scope * {box-sizing:border-box} :scope {${tokens}} ${dialogStyle.replaceAll('.node-restart-dialog', ':scope')}
  .bpc-delete-list{max-height:180px;overflow:auto;margin:12px 0 0;padding:6px 0;border-top:1px solid var(--hairline,#e6e6e6);border-bottom:1px solid var(--hairline,#e6e6e6);list-style:none;font:12px/1.6 -apple-system,system-ui,"Segoe UI","PingFang SC","Microsoft YaHei UI","Microsoft YaHei",sans-serif}
  .bpc-delete-list b{display:inline-block;min-width:36px;font:500 11px/1.6 ui-monospace,"SF Mono",Menlo,"Cascadia Mono",Consolas,monospace;color:var(--ink-2,#626262)} }
.bpc-operation-message{position:absolute;left:var(--bpc-left);bottom:58px;max-width:420px;padding:8px 12px;background:var(--skin-surface,#fff);border:1px solid #cfcfcf;display:flex;align-items:center;gap:12px;font-size:12px}
.bpc-operation-message button{border:0;background:none;color:inherit;cursor:pointer;font:16px/1 sans-serif}
/* 图纸只裁、不卷（11-22）：镜头全靠 transform 移；overflow:hidden 会被焦点、scrollIntoView 偷偷卷一截，卡和镜头就对不上了。 */
.bpc-viewport{position:absolute;inset:0;overflow:hidden;overflow:clip;touch-action:none;cursor:grab;background-color:var(--workspace);background-image:linear-gradient(to right,var(--grid-major) 1px,transparent 1px),linear-gradient(to bottom,var(--grid-major) 1px,transparent 1px),linear-gradient(to right,var(--skin-grid-minor,var(--grid-minor)) 1px,transparent 1px),linear-gradient(to bottom,var(--skin-grid-minor,var(--grid-minor)) 1px,transparent 1px);background-size:120px 120px,120px 120px,24px 24px,24px 24px}
.bpc-viewport.panning{cursor:grabbing;user-select:none}
/* 外层只平移、常驻独立图层（不缩放，所以按屏幕原生清晰度画）；里层 .bpc-scene 只缩放、不单独成层。 */
.bpc-pan{position:absolute;left:0;top:0;will-change:transform}
.bpc-scene{position:absolute;left:0;top:0;transform-origin:0 0}
/* Safari：缩放过的图纸里只要有元素在做透明度动画，整张图纸就被连带拎成独立图层、按旧比例拉伸发糊。
   运行中的三个点改成颜色深浅呼吸（不单独成层），样子不变。 */
.bpc .ld-wave b{opacity:1;background-color:color-mix(in srgb,currentColor 26%,transparent);animation-name:bpc-wave}
@keyframes bpc-wave{0%,64%,100%{background-color:color-mix(in srgb,currentColor 26%,transparent)} 32%{background-color:currentColor}}
.bpc-stage{position:absolute;left:0;top:0;pointer-events:none}
.bpc-stage>*{pointer-events:auto}
.bpc-stage>.bpc-wires{pointer-events:none}
.bpc-message{position:absolute;left:var(--bpc-left);right:var(--bpc-right);top:40%;padding:18px;text-align:center;color:#626262;background:rgba(255,255,255,.9);pointer-events:none}
.bpc [hidden]{display:none!important}
.bpc-zoom{font:11px/1.4 ui-monospace,"SF Mono",Menlo,"Cascadia Mono",Consolas,monospace;color:#707070;letter-spacing:.04em;font-variant-numeric:tabular-nums}
.bpc-stage>.nbrick{transition:left .54s cubic-bezier(.22,1,.36,1),top .54s cubic-bezier(.22,1,.36,1),opacity .32s,filter .32s}
.bpc-stage.bpc-instant>*{transition:none!important}
/* 入场先确定最终布局，原位显现与原有位置过渡分别处理。 */
.bpc .bpc-entering{transition:none!important}
.bpc-reveal-outline{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none!important;z-index:12;fill:none;stroke:currentColor;stroke-width:1.15;stroke-linecap:round}

.bpc-ghosts{position:absolute;left:0;top:0;pointer-events:none}
.bpc-ghosts>*{pointer-events:none!important}
.bpc-wires-motion{position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none}
.bpc-wires{position:absolute;left:0;top:0;overflow:visible;pointer-events:none}
.bpc-wires path{transition:opacity .32s}
/* 收起的 B 单独占 50px，操作条相隔 12px。 */
@media (min-width:420px){
  .bpc[data-nav-at-top][data-panel-side=l]{--bpc-overlay-left:78px}
  .bpc[data-nav-at-top][data-panel-side=r]{--bpc-overlay-right:78px}
}
@media (width < 420px){
  .bpc[data-nav-at-top]{--bpc-overlay-top:80px}
}
.bpc-top{--bpc-overlay-line:var(--skin-control,#d7dddb);--bpc-overlay-divider:var(--skin-line,#e4e9e7);position:absolute;z-index:25;left:var(--bpc-overlay-left,var(--bpc-left));top:var(--bpc-overlay-top);right:var(--bpc-overlay-right,var(--bpc-right));pointer-events:none;container-type:inline-size;transition:left .54s cubic-bezier(.22,1,.36,1),right .54s cubic-bezier(.22,1,.36,1)}
.bpc-top[hidden]{display:none}
.bpc-project-overlay{width:fit-content;max-width:100%}
.bpc-command-strip{position:relative;display:flex;align-items:center;flex-wrap:nowrap;white-space:nowrap;gap:2px;padding:8px;min-height:50px;border:1px solid var(--bpc-overlay-line);background:var(--surface);box-shadow:0 1px 3px rgba(31,45,40,.06),0 4px 12px rgba(31,45,40,.06);pointer-events:auto}
.bpc-command-strip .bpc-inbox-locate{flex:none;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bpc-command-strip-core{display:contents}
.bpc-command-strip .nkz{position:static;flex:none}
.bpc-command-strip .ksay{display:none}
.bpc .bpc-command-strip :is(.nkill,.nstart){width:auto;height:32px;padding:0 7px 0 5px;border:0;background:transparent;color:var(--ink);border-radius:2px;transform:none}
.bpc .bpc-command-strip :is(.nkill,.nstart):hover{background:var(--chip)}
.bpc .bpc-command-strip .nkz :is(.nkill,.nstart)>.cell{border:0;background:transparent}
.bpc .bpc-command-strip .nkz .rail{width:16px}
.bpc .bpc-command-strip .nkz .nkill .rail i{color:var(--st-stop-rail)}
.bpc .bpc-command-strip .nkz .nstart .rail i{color:var(--st-run-rail)}
.bpc .bpc-command-strip .nkz .pn{width:auto;padding:0 4px;color:var(--ink);font:500 11px/1 var(--font-ui)}
.bpc .bpc-command-strip .nkz .st{width:auto;padding:0 4px;color:var(--ink-2);font-size:10px;letter-spacing:0}
.bpc-command-strip .nkz :not(.busy)>.st{display:none}
.bpc .bpc-command-strip :is(.nkill,.nstart):focus-visible,.bpc-collab button:focus-visible{outline:1px solid var(--ink);outline-offset:-2px}
.bpc .bpc-command-strip .nmodel{position:relative;width:238px;flex:0 1 238px;min-width:112px;height:32px;border:0;border-left:1px solid var(--bpc-overlay-divider);background:transparent}
.bpc .bpc-command-strip .nmodel .pn{width:36px;background:transparent;color:var(--ink-3);font-weight:500}
.bpc .bpc-command-strip .nmodel .seg{border:0;font-size:11px}
.bpc .bpc-command-strip .nmodel .seg.m{padding:0 6px}
.bpc .bpc-command-strip .nmodel .seg.e{width:48px;padding:0 4px;gap:3px}
.bpc .bpc-command-strip .nmodel .seg.open{background:var(--chip);color:var(--ink)}
.bpc .bpc-command-strip .nmodel .seg.open:focus-visible{outline-color:var(--ink)}
.bpc .bpc-command-strip .nmodel>.nmenu{display:block;width:max-content;max-width:min(280px,100cqw);max-height:240px;overflow:auto;border:1px solid var(--bpc-overlay-line);background:var(--surface);box-shadow:0 4px 12px rgba(31,45,40,.10)}
.bpc .bpc-command-strip .nmenu div{overflow:hidden;text-overflow:ellipsis}
.bpc .bpc-command-strip .nmenu div.on{background:var(--chip);color:var(--ink);font-weight:600}
.bpc-collab{position:relative;display:flex;align-items:center;flex:none;height:32px;padding:0 4px;border-left:1px solid var(--bpc-overlay-divider)}
.bpc-collab-control{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 7px;border:0;border-radius:2px;background:transparent;color:var(--ink);font:500 11px/16px var(--font-ui);white-space:nowrap;cursor:pointer}
.bpc-collab-control span{color:var(--ink-2);font-size:10px}
.bpc-collab-control[aria-expanded=true],.bpc-collab-control:hover:not([aria-disabled=true]){background:var(--chip)}
.bpc-collab-control[aria-disabled=true]{cursor:progress}
.bpc-collab-menu{position:absolute;z-index:6;left:0;top:calc(100% + 4px);width:min(228px,calc(100cqw - 18px));padding:3px;border:1px solid var(--bpc-overlay-line);background:var(--surface);box-shadow:0 4px 12px rgba(31,45,40,.10)}
.bpc-collab-menu button{display:grid;grid-template-columns:minmax(0,1fr) 14px;gap:2px 6px;width:100%;padding:6px 8px;border:0;background:transparent;color:var(--ink);text-align:left;font:500 11px/16px var(--font-ui);cursor:pointer}
.bpc-collab-menu button:hover,.bpc-collab-menu button[aria-pressed=true]{background:var(--chip)}
.bpc-collab-menu small{grid-area:2/1;color:var(--ink-2);font:400 10px/15px var(--font-ui)}
.bpc-collab-menu span{grid-area:1/2;text-align:center}
.bpc-command-tail{display:flex;align-items:center;flex:none}
.bpc-project-overlay[data-view-only] .bp-view-tools{border-left:0}
/* fit 只在 flex 已缩到最小宽度后递进；不以固定窗口断点隐藏模型。 */
.bpc .bpc-command-strip:is([data-fit="1"],[data-fit="2"],[data-fit="3"],[data-fit="4"]) .nmodel .pn{display:none}
.bpc .bpc-command-strip:is([data-fit="2"],[data-fit="3"],[data-fit="4"]) .nmodel{display:none}
.bpc-command-strip:is([data-fit="3"],[data-fit="4"]) .bpc-collab{display:none}
.bpc .bpc-command-strip[data-fit="4"] .nkz :is(.pn,.st){display:none}
.bpc .bpc-command-strip[data-fit="4"] :is(.nkill,.nstart){width:28px;padding:0;justify-content:center}
.bpc-command-strip[data-fit="4"] .bpc-inbox-locate{flex:0 1 auto}
.bpc-command-strip[data-fit="4"] .bpc-running-label{display:none}
.bpc-command-strip[data-fit="4"] .bpc-running-toggle{grid-template-columns:14px auto;gap:4px;padding:0 5px}
.bpc .bpc-stage>.nblueprint.sel{outline:none;border-color:var(--ink)}
.bpc-tools{position:absolute;z-index:25;left:16px;bottom:16px;display:flex;align-items:center;gap:1px;padding:2px;border:1px solid var(--skin-control,#d7dddb);background:var(--skin-surface,#fff);color:#68736f;transition:color .15s,background .15s,border-color .15s}
.bpc[data-panel-side=l] .bpc-tools{left:auto;right:16px}
.bpc-tools:hover,.bpc-tools:focus-within{background:var(--skin-surface,rgba(255,255,255,.96));border-color:var(--skin-control,#cbd1d7);color:#303942}
.bpc-tools button{display:grid;place-items:center;flex:none;width:28px;height:28px;margin:0;padding:0;border:0;border-radius:0;background:transparent;color:inherit;font:17px/1 -apple-system,system-ui,sans-serif;cursor:pointer}
.bpc-tools button:hover{background:rgba(23,23,23,.05)}
.bpc-tools button[aria-pressed=true]{background:#edf2ef;color:#303942}
.bpc-tools button[aria-pressed=true] svg{transform:translateY(.5px)}
.bpc-tools button:focus-visible{outline:1px solid #59636c;outline-offset:-2px}
.bpc-tools svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.25}
.bpc-zoom{display:block;width:28px;text-align:center;font:10px/22px ui-monospace,"SF Mono",Menlo,"Cascadia Mono",Consolas,monospace;font-variant-numeric:tabular-nums}
@font-face{font-family:BlueprintHomeInter;src:url("data:font/woff2;base64,${homeFont}") format('woff2');font-style:normal;font-weight:400;font-display:swap}
${nodeIdentityStyle}
${nightCanvasStyle}
${softWorkbenchStyle}
${engineeringCanvasStyle}
${activityStyle}
${paperStyle}
${softNightAdaptationStyle}
@media (prefers-reduced-motion:reduce){.bpc-viewport *,.bpc-top,.bpc-tools{transition:none!important}}
`
const seam = '    async function rpc('
if (canvas.indexOf(seam) < 0 || canvas.indexOf(seam) !== canvas.lastIndexOf(seam)) throw new Error('canvas 操作接缝不合')
// 界面语言放在最顶层：渲染器在顶层、画布在工厂里，两边都用得到。
const install = `\n{ const tag = document.getElementById("blueprint-canvas/canvas.css") ?? document.createElement("style"); tag.id = "blueprint-canvas/canvas.css"; tag.textContent = ${JSON.stringify(style)}; if (!tag.isConnected) document.head.appendChild(tag); }\n`
const language = await 界面语言段()
// 加载器外面的顶层声明用 var：dsh 0.2.2 会在同一页里再载一次插件脚本，const／let 再载会报「已经声明过」，整个脚本停掉（11-21）。
const rendererTop = renderer.replace(/^(?:const|let) /gm, 'var ')
await writeFile(new URL('./client.js', import.meta.url), language + rendererTop + install + canvas.replace(seam, (treeReads + '\n' + questionProjection + '\n' + activity + '\n' + benches + '\n' + addNode + '\n' + dragNode + '\n' + deleteNode + '\n' + templatePreview + '\n' + proposal + '\n' + inbox + '\n' + versions + '\n' + homePage + '\n' + homeNetwork + '\n' + cinemaWorkbench + '\n' + easing + '\n' + entranceMotion + '\n' + autoFraming + '\n' + insets).replace(/^import .*\n/gm, '').replace(/^export /gm, '') + '\n' + seam))
console.log('生成 @blueprint/canvas/client.js（viewer 原件）')
