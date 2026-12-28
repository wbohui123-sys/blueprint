// 发布浏览器半：嵌入 viewer 原件；新图纸通过可选样式改砖的比例，不影响旧 Studio。
import { readFile, writeFile as 写文件 } from 'node:fs/promises'
// 内容没变就不写（11-28）：dsh 看 client.js 的修改时间、大小判断要不要把插件就地换新，白写一次 Blueprint 界面就从头来一次。
const writeFile = async (url, text) => { if (await readFile(url, 'utf8').catch(() => null) === String(text)) return; await 写文件(url, text) }
import { 外部Agent们 } from '../defaults/src/外部agent/目录.js'
import { 界面语言段, 读取界面源码 } from '../../../viewer/界面语言生成.mjs'
import { 画廊字标 } from '../../../viewer/产品字标.mjs'
import { 节点标志数据 } from './节点标志生成.mjs'
const agentKinds = 'const 外部Agent们 = ' + JSON.stringify(外部Agent们.map(({ key, 名, 短名, 驱动, 类型, executor, 卡片 }) => ({ key, 名, 短名, 驱动, 类型, executor, 卡片 }))) + ';\n'
  + 'const Agent按类型 = Object.fromEntries(外部Agent们.map(项 => [项.类型, 项]));\n'
const agentLogoData = await 节点标志数据()
const root = new URL('../../../', import.meta.url)
const read = path => 读取界面源码(new URL(path, root))
const [renderer, css, studio, canvas, benches, insets, activity, activityStyle] = await Promise.all([
  read('viewer/mirror-render.js'), read('viewer/mirror.css'), read('viewer/studio.html'),
  读取界面源码(new URL('./画布.js', import.meta.url)),
  读取界面源码(new URL('./台树.js', import.meta.url)),
  读取界面源码(new URL('./视图留白.js', import.meta.url)),
  读取界面源码(new URL('./当前运行.js', import.meta.url)),
  读取界面源码(new URL('./当前运行.css', import.meta.url)),
])
const questionProjection = await 读取界面源码(new URL('./问题投影.js', import.meta.url))
const independentPlacement = await 读取界面源码(new URL('./独立摆放.js', import.meta.url))
const cinemaWorkbench = await 读取界面源码(new URL('./放映工作台.js', import.meta.url))
const easing = await 读取界面源码(new URL('./图纸缓出.js', import.meta.url))
const entranceMotion = await 读取界面源码(new URL('./图纸入场动效.js', import.meta.url))
const autoFraming = await 读取界面源码(new URL('./图纸自动取景.js', import.meta.url))
const addNode = (await Promise.all(['blueprint/packages/defaults/src/内核/分支命名.js', 'blueprint/packages/defaults/src/内核/图纸关系.js', 'blueprint/packages/defaults/src/内核/图纸拖放.js', 'viewer/外部会话选择.js',
  'blueprint/packages/canvas/加节点.js'].map(read))).join('\n')
const dragNode = await 读取界面源码(new URL('./拖节点.js', import.meta.url))
const graphLayout = (await Promise.all(['ELK排版.js', '同层插入.js', '折叠排版.js', '局部排版.js', '动画连线.js'].map(file => 读取界面源码(new URL(file, import.meta.url))))).join('\n')
const edgeEditor = await 读取界面源码(new URL('./连线编辑.js', import.meta.url))
const nodeMenu = await 读取界面源码(new URL('./节点菜单.js', import.meta.url))
const deleteNode = await 读取界面源码(new URL('./删节点.js', import.meta.url))
const nodeTrash = await 读取界面源码(new URL('./节点回收站.js', import.meta.url))
// 主页点模板先画预览、开工才建项目（12-02）。
const templatePreview = await 读取界面源码(new URL('./模板预览.js', import.meta.url))
const saveBlueprint = await 读取界面源码(new URL('./保存图纸入口.js', import.meta.url))
const proposal = await 读取界面源码(new URL('./方案.js', import.meta.url))
const inbox = await 读取界面源码(new URL('./收件箱.js', import.meta.url))
// 节点的版本叠（段三 2.4，11-24 样稿乙）。
const versions = await 读取界面源码(new URL('./版本叠.js', import.meta.url))
// 空白蓝图上的首页（11-22 晚）：神经网络背景照原样搬回，大标题的字体随图纸发布。
const homePage = 'const 画廊字标 = ' + JSON.stringify(画廊字标) + ';\n' +
  (await Promise.all(['首页.js', '项目库.js', '市场账号.js', '市场主页.js'].map(file => 读取界面源码(new URL(file, import.meta.url))))).join('\n')
const storeBrowse = (await Promise.all(['资源操作', '作品推荐', '商店浏览', '商店评价'].map(name => read('viewer/' + name + '.js')))).join('\n')
const blueprintStore = await 读取界面源码(new URL('./图纸商店.js', import.meta.url))
const templateLibrary = await 读取界面源码(new URL('./我的模板.js', import.meta.url))
const blueprintStoreStyle = (await Promise.all(['图纸商店.css','市场账号.css','市场主页.css'].map(file=>读取界面源码(new URL(file, import.meta.url))))).join('\n')
const homeNetwork = await 读取界面源码(new URL('./首页神经网络.js', import.meta.url))
const homeFont = (await readFile(new URL('../layout/fonts/inter-latin-regular.woff2', import.meta.url))).toString('base64')
const nodeIdentityStyle = await 读取界面源码(new URL('./节点身份.css', import.meta.url))
const nightCanvasStyle = await 读取界面源码(new URL('./夜间图纸.css', import.meta.url))
const paperStyle = await 读取界面源码(new URL('./编辑纸页.css', import.meta.url))
const softWorkbenchStyle = await 读取界面源码(new URL('./柔和工作台.css', import.meta.url))
const engineeringCanvasStyle = await 读取界面源码(new URL('./工程蓝图.css', import.meta.url))
const softNightAdaptationStyle = await 读取界面源码(new URL('./人文夜间适配.css', import.meta.url))
const treeReads = (await 读取界面源码(new URL('../layout/图纸读取.js', import.meta.url))).replace(/^export /gm, '')
const tokens = studio.match(/:root\{([\s\S]*?)\n\}/)?.[1]
if (!tokens) throw new Error('studio 白板令牌形状不合')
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
.bpc .ncompact .node-toggle{display:grid;place-items:center;flex:none;width:24px;height:24px;min-width:24px;min-height:24px;max-width:24px;max-height:24px;aspect-ratio:1;margin:0;padding:0;border:0;border-left:1px solid #d3d8d9;border-radius:0;background:transparent;color:inherit;cursor:pointer;font:13px/1 ui-monospace,monospace}
.bpc .ncompact .node-icon{display:block;width:12px;height:12px;pointer-events:none}
.bpc .ncompact .node-toggle:hover{background:#e9e9e9}
.bpc .ncompact .node-toggle:disabled{opacity:.35;cursor:default}
.bpc .ncompact .node-toggle:focus-visible{outline:1px solid #171717;outline-offset:-3px}
.bpc .ncompact>.band{height:44px;min-height:44px;flex-shrink:0}
.bpc .ncompact .rail{width:24px;flex:0 0 24px}
.bpc .ncompact .txt{flex:1;min-width:0;width:auto;padding:4px 8px}
.bpc .ncompact .r1{display:block;white-space:nowrap;overflow:hidden;text-overflow:clip;max-width:100%;height:16px}
.bpc .ncompact .r2{max-width:100%}
@scope (.bpc-confirm-dialog) { :scope, :scope * {box-sizing:border-box} :scope {${tokens}}
  :scope{width:min(380px,calc(100vw - 32px));padding:24px;border:1px solid var(--ink);background:var(--surface);color:var(--ink);box-shadow:0 8px 32px #0002}
  :scope::backdrop{background:#0004}
  h2{margin:0 0 12px;font:600 16px/1.4 var(--font-ui)}
  p{margin:0 0 20px;font:13px/1.6 var(--font-ui);color:var(--ink-2)}
  footer{display:flex;justify-content:flex-end;gap:8px}
  button{height:32px;padding:0 16px;border:1px solid var(--edge);background:var(--surface);color:var(--ink);cursor:pointer;font:13px var(--font-ui)}
  select,input{width:100%;margin-bottom:16px;padding:7px;border:1px solid var(--line-strong);background:var(--surface);color:var(--ink);font:13px var(--font-ui)}
  input:focus{outline:1px solid var(--ink);outline-offset:-1px}
  button:disabled{opacity:.5;cursor:default}
  .bpc-delete-list{max-height:180px;overflow:auto;margin:12px 0 0;padding:6px 0;border-top:1px solid var(--hairline,#e6e6e6);border-bottom:1px solid var(--hairline,#e6e6e6);list-style:none;font:12px/1.6 -apple-system,system-ui,"Segoe UI","PingFang SC","Microsoft YaHei UI","Microsoft YaHei",sans-serif}
  .bpc-delete-list b{display:inline-block;min-width:36px;font:500 11px/1.6 ui-monospace,"SF Mono",Menlo,"Cascadia Mono",Consolas,monospace;color:var(--ink-2,#626262)} }
.bpc-operation-message{position:absolute;left:var(--bpc-left);bottom:58px;max-width:420px;padding:8px 12px;background:var(--skin-surface,#fff);border:1px solid #cfcfcf;display:flex;align-items:center;gap:12px;font-size:12px}
.bpc-operation-message button{border:0;background:none;color:inherit;cursor:pointer;font:16px/1 sans-serif}
.bpc-operation-message .bpc-operation-settings{font:inherit;text-decoration:underline;white-space:nowrap}
/* 图纸只裁、不卷（11-22）：镜头全靠 transform 移；overflow:hidden 会被焦点、scrollIntoView 偷偷卷一截，卡和镜头就对不上了。 */
.bpc-viewport{position:absolute;inset:0;overflow:hidden;overflow:clip;touch-action:none;cursor:grab;background-color:var(--workspace)}
/* 120px 主格在 180% 时为 216px。右下各多画一格，平移时按主格回绕。 */
.bpc-grid{position:absolute;inset:0 -240px -240px 0;contain:strict;will-change:transform;pointer-events:none}
.bpc-grid>svg{position:absolute;inset:0;width:100%;height:100%;fill:none;stroke-width:1}
html:is([data-blueprint-cinema],[data-blueprint-soft-workbench]) .bpc-grid>svg{display:none}
html[data-blueprint-cinema] .bpc-grid{background-image:none}
.bpc-viewport.panning{cursor:grabbing;user-select:none}
.bpc-viewport[data-fixed-home]{cursor:default}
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
.bpc-master-actions{display:flex;align-items:center;flex:none}
.bpc .bpc-master-actions .bpc-direction:disabled{opacity:.55;cursor:default;background:transparent}
.bpc-project-overlay[data-view-only] .bp-view-tools{border-left:0}
/* 工具栏空间不足时收起启停和 Live 的文字。 */
.bpc-command-strip[data-fit="1"]{flex-wrap:wrap}
.bpc .bpc-command-strip[data-fit="1"] .nkz :is(.pn,.st){display:none}
.bpc .bpc-command-strip[data-fit="1"] :is(.nkill,.nstart){width:28px;padding:0;justify-content:center}
.bpc-command-strip[data-fit="1"] .bpc-inbox-locate{flex:0 1 auto}
.bpc-command-strip[data-fit="1"] .bpc-running-label{display:none}
.bpc-command-strip[data-fit="1"] .bpc-running-toggle{grid-template-columns:14px auto;gap:4px;padding:0 5px}
.bpc .bpc-stage>.nblueprint.sel{outline:none;border-color:var(--ink)}
.bpc-tools{position:absolute;z-index:25;left:16px;bottom:16px;display:flex;align-items:center;gap:1px;padding:2px;border:1px solid var(--skin-control,#d7dddb);background:var(--skin-surface,#fff);color:#68736f;transition:color .15s,background .15s,border-color .15s}
.bpc[data-panel-side=l] .bpc-tools{left:auto;right:16px}
.bpc-tools:hover,.bpc-tools:focus-within{background:var(--skin-surface,rgba(255,255,255,.96));border-color:var(--skin-control,#cbd1d7);color:#303942}
.bpc-tools button{display:grid;place-items:center;flex:none;width:28px;height:28px;margin:0;padding:0;border:0;border-radius:0;background:transparent;color:inherit;font:17px/1 -apple-system,system-ui,sans-serif;cursor:pointer}
.bpc-tools button:hover{background:rgba(23,23,23,.05)}
.bpc-tools button[aria-pressed=true]{background:#edf2ef;color:#303942}
.bpc .bpc-tools button.bpc-arrange{position:relative;width:28px;height:28px;margin-left:5px;border-radius:0}
.bpc-tools button.bpc-arrange::before{content:'';position:absolute;left:-3px;top:4px;bottom:4px;border-left:1px solid var(--hairline)}
.bpc-tools button.bpc-arrange svg{width:18px;height:18px;stroke-width:1.5}
.bpc-tools button.bpc-arrange:disabled{opacity:.55;cursor:default}
.bpc-tools button.bpc-arrange[aria-busy=true]{cursor:progress}
.bpc-tools button[aria-pressed=true] svg{transform:translateY(.5px)}
.bpc-tools button:focus-visible{outline:1px solid #59636c;outline-offset:-2px}
.bpc-tools svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.25}
.bpc-zoom{display:block;width:28px;text-align:center;font:10px/22px ui-monospace,"SF Mono",Menlo,"Cascadia Mono",Consolas,monospace;font-variant-numeric:tabular-nums}
@font-face{font-family:BlueprintHomeInter;src:url("data:font/woff2;base64,${homeFont}") format('woff2');font-style:normal;font-weight:400;font-display:swap}
${nodeIdentityStyle}
${blueprintStoreStyle}
${await 读取界面源码(new URL('./项目库.css', import.meta.url))}
@scope (.bpc-store-page) { ${await read('viewer/商店浏览.css')} }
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
await writeFile(new URL('./client.js', import.meta.url), language + rendererTop + install + canvas.replace(seam, (agentKinds + agentLogoData + treeReads + '\n' + questionProjection + '\n' + activity + '\n' + independentPlacement + '\n' + benches + '\n' + addNode + '\n' + dragNode + '\n' + graphLayout + '\n' + edgeEditor + '\n' + nodeMenu + '\n' + deleteNode + '\n' + nodeTrash + '\n' + templatePreview + '\n' + saveBlueprint + '\n' + proposal + '\n' + inbox + '\n' + versions + '\n' + homePage + '\n' + storeBrowse + '\n' + blueprintStore + '\n' + templateLibrary + '\n' + homeNetwork + '\n' + cinemaWorkbench + '\n' + easing + '\n' + entranceMotion + '\n' + autoFraming + '\n' + insets).replace(/^import .*\n/gm, '').replace(/^export /gm, '') + '\n' + seam))
console.log('生成 @blueprint/canvas/client.js（viewer 原件）')
