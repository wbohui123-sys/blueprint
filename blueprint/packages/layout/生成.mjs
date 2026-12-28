// 按发布文件的区域标记换框架；上游接缝变化时拒绝生成。
import { readFile, writeFile as 写文件 } from 'node:fs/promises'
// 内容没变就不写（11-28）：dsh 看 client.js 的修改时间、大小判断要不要把插件就地换新，白写一次 Blueprint 界面就从头来一次。
const writeFile = async (url, text) => { if (await readFile(url, 'utf8').catch(() => null) === String(text)) return; await 写文件(url, text) }
import { createRequire } from 'node:module'
import { 生成表单 } from './表单生成.mjs'
import { 接入人文夜间 } from './人文原生主题.mjs'
import { fileURLToPath } from 'node:url'
import { 界面语言段, 读取界面源码 } from '../../../viewer/界面语言生成.mjs'
import { 画廊字标 } from '../../../viewer/产品字标.mjs'

// 底稿是仓库 web profile 里 dsh 0.2.1-alpha.2 的界面包（app/.build/source-cli-0.2.1-alpha.2）。
// 11-21 跟到 0.2.2：0.2.2 发布的界面包是压缩过的一行，没有区域标记，抄不了；所以底稿留在 0.2.1，
// 0.2.2 撤掉的接口在这里补（锚定位置.js）。BLUEPRINT_DSH_UI 可以另指一个 package.json（旁边 node_modules 里有这几个包）。
const require = createRequire(process.env.BLUEPRINT_DSH_UI || new URL('../../../.dsh/profiles/web/package.json', import.meta.url))
const source = await 读取界面源码(require.resolve('@deepseek-ai/dsh-client-ui-layout/client'))
const marker = name => `\t\t//#region lib/types/client/${name}.js`
function region(name) {
  const start = source.indexOf(marker(name))
  const end = source.indexOf('\t\t//#endregion', start)
  if (start < 0 || end < start || source.indexOf(marker(name), start + 1) >= 0) {
    throw new Error(`dsh ui-layout 区域不合：${name}`)
  }
  return source.slice(start, end + '\t\t//#endregion'.length) + '\n'
}
function replaceOnce(text, from, to) {
  if (!text.includes(from) || text.indexOf(from) !== text.lastIndexOf(from)) {
    throw new Error(`dsh ui-layout 接缝不合：${from}`)
  }
  return text.replace(from, to)
}
// loader、columns helpers 保留；窗口标题固定为 Blueprint，不订阅当前节点名称。
const title = region('DocumentTitle')
const titleEnd = source.indexOf(marker('DocumentTitle')) + title.length
let head = source.slice(0, titleEnd)
head = replaceOnce(head, title, `
        function DocumentTitle() {
            const 模式 = use界面模式();
            (0, react.useEffect)(() => { document.title = 模式 === "dsh" ? "DeepSeek Harness" : "Blueprint"; }, [模式]);
            return null;
        }
`)
head = replaceOnce(head, 'id: "@deepseek-ai/dsh-client-ui-layout"', 'id: "@blueprint/layout"')
let store = region('stores')
// 页面首次打开停在首页；同一页面的模块热更新接回布局状态。
store = replaceOnce(store, 'function createLayoutStore() {',
  'const blueprintLayoutMemory = Symbol.for("blueprint.layout.view.v1");\n\t\tfunction createLayoutStore() {')
store = replaceOnce(store, 'panelInfo: { activePanelId: null },',
  'panelInfo: { activePanelId: null },\n\t\t\t\t\tblueprint: window[blueprintLayoutMemory] ?? { leftTab: "chat", leftOpen: false, projectOpen: false, home: true, node: null, seat: null },')
store = replaceOnce(store, 'actions: {', `actions: {
          setBlueprintTab: (d, tab) => { d.blueprint.leftTab = tab; },
          setBlueprintOpen: (d, open) => { d.blueprint.leftOpen = open; },
          showBlueprintConversation: (d) => { d.blueprint.home = false; d.blueprint.seat = null; d.blueprint.leftOpen = true; d.blueprint.leftTab = "chat"; },
          enterBlueprintProject: (d, node = null) => { Object.assign(d.blueprint, { home: false, seat: null, node, leftOpen: false, leftTab: "chat" }); },
          showBlueprintHome: (d) => { d.blueprint.home = true; d.blueprint.projectOpen = false; },
          setBlueprintProjectOpen: (d, open) => { d.blueprint.projectOpen = open; },
          // 选节点只更新节点与会话，保留页签和面板开合；明确打开对话或文档时再切页。
          selectBlueprintNode: (d, node) => { d.blueprint.home = false; d.blueprint.seat = null; d.blueprint.node = node; },
          selectBlueprintSeat: (d, seat) => { d.blueprint.home = false; d.blueprint.seat = seat; d.blueprint.leftOpen = true; },
          clearBlueprintSeat: (d) => { d.blueprint.seat = null; },
          showBlueprintBrief: (d, node) => { d.blueprint.home = false; d.blueprint.seat = null; d.blueprint.node = node; d.blueprint.leftOpen = true; d.blueprint.leftTab = "brief"; },
          clearBlueprintNode: (d) => { d.blueprint.node = null; },
`)
store = replaceOnce(store, 'toggleSidebar: (d) => {',
  'toggleSidebar: (d) => {\n\t\t\t\t\t\td.blueprint.leftOpen = !d.blueprint.leftOpen;')
// 原生框架留着：界面模式切到 dsh 时用它（界面模式.js，11-21 从插件版草稿搬回）。
const nativeFrame = source.slice(titleEnd, source.indexOf(marker('stores')))
if (!nativeFrame.includes('function AppFrame(')) throw new Error('dsh ui-layout 原生框架接缝不合')
const interfaceMode = await 读取界面源码(new URL('./界面模式.js', import.meta.url))
const form = await 生成表单()
const studio = await 读取界面源码(new URL('../../../viewer/studio.html', import.meta.url))
const statusColors = studio.match(/--st-[a-z]+-(?:rail|paper|line|ink):[^;\n]+;/g)
if (!statusColors) throw new Error('studio 状态色令牌形状不合')
const dshLogo = await 读取界面源码(new URL('../canvas/agent-logos/deepseek-harness.svg', import.meta.url))
const dshPath = dshLogo.match(/<path d="([^"]+)"/)?.[1]
if (!dshPath) throw new Error('缺少 dsh 标志路径')
const frameSource = replaceOnce(await 读取界面源码(new URL('./框架.js', import.meta.url)), '"DSH_LOGO_PATH"', JSON.stringify(dshPath))
const frame = replaceOnce(frameSource,
  '/* 共用状态色 */', `body{${statusColors.map(token => token.replace(/(--st-([a-z]+)-(rail|paper|line|ink)):([^;]+);/, '$1:var(--skin-st-$2-$3,$4);')).join('')}}`)
const nodeOperations = (await 读取界面源码(new URL('../canvas/节点操作.js', import.meta.url))).replace(/^import .*\n/gm, '').replace(/^export /gm, '')
const stopShortcut = (await 读取界面源码(new URL('./停止快捷键.js', import.meta.url))).replace(/^import .*\n/gm, '').replace(/^export /gm, '')
const treeReads = (await 读取界面源码(new URL('./图纸读取.js', import.meta.url))).replace(/^import .*\n/gm, '').replace(/^export /gm, '')
const projectMetrics = await 读取界面源码(new URL('./项目计量.js', import.meta.url))
const chatMaterials = await 读取界面源码(new URL('./对话材料.js', import.meta.url))
const chatMaterialsCss = await 读取界面源码(new URL('./对话材料.css', import.meta.url))
const nodeInformation = await 读取界面源码(new URL('./节点信息.js', import.meta.url))
const nodeInformationCss = await 读取界面源码(new URL('./节点信息.css', import.meta.url))
// 主工作台和图纸磁块共用事项时间的口径。
const projectData = (await 读取界面源码(new URL('./项目数据.js', import.meta.url))).replace(/^import .*\n/gm, '').replace(/^export /gm, '')
const projectStorage = await 读取界面源码(new URL('./项目存储.js', import.meta.url))
const projectStorageCss = await 读取界面源码(new URL('./项目存储.css', import.meta.url))
// 蓝图的读取与操作（项目服务.js）；顶栏蓝图名的下拉（蓝图切换.js，11-22 替掉了「项目」窗）。
const projectService = await 读取界面源码(new URL('./文件预览.js', import.meta.url)) + await 读取界面源码(new URL('./项目服务.js', import.meta.url))
const releaseBar = (await 读取界面源码(new URL('../../../viewer/资源操作.js', import.meta.url))) + '\n' + await 读取界面源码(new URL('../../../viewer/版本与发布.js', import.meta.url))
const storePreview = (await Promise.all(['作品推荐','商店浏览'].map(name=>读取界面源码(new URL('../../../viewer/'+name+'.js',import.meta.url))))).join('\n').replace(/^import .*$/gm,'').replace(/^export /gm,'')
const versionPanels = storePreview + '\n' + (await Promise.all(['作品历史','发布管理'].map(name => 读取界面源码(new URL('../../../viewer/' + name + '.js',import.meta.url))))).join('\n')
const releaseCss = await 读取界面源码(new URL('../../../viewer/版本与发布.css', import.meta.url)) + '\n@scope (.bp-ed-market) {\n' + await 读取界面源码(new URL('../../../viewer/商店浏览.css',import.meta.url)) + '\n}'
const switcher = await 读取界面源码(new URL('./蓝图切换.js', import.meta.url))
const switcherCss = await 读取界面源码(new URL('./蓝图切换.css', import.meta.url))
const projectEntry = await 读取界面源码(new URL('./项目入口.js', import.meta.url))
const projectEntryCss = await 读取界面源码(new URL('./项目入口.css', import.meta.url))
// 首次使用的「连接模型」引导：就绪判断是纯函数，对话框与首页提示共用。
const modelReadiness = (await 读取界面源码(new URL('./模型就绪.js', import.meta.url))).replace(/^import .*\n/gm, '').replace(/^export /gm, '')
const modelGuide = await 读取界面源码(new URL('./模型引导.js', import.meta.url))
const modelGuideCss = await 读取界面源码(new URL('./模型引导.css', import.meta.url))
const seatData = (await 读取界面源码(new URL('./座位数据.js', import.meta.url))).replace(/^import .*\n/gm, '').replace(/^export /gm, '')
const seatDrafts = (await 读取界面源码(new URL('./分身草稿.js', import.meta.url))).replace(/^import .*\n/gm, '').replace(/^export /gm, '')
const seatPane = await 读取界面源码(new URL('./座位界面.js', import.meta.url))
const seatCss = await 读取界面源码(new URL('./座位界面.css', import.meta.url))
// 右上角的帮助：入口按钮与助理窗口；会话由 studio 的 助理.打开 开，对话用原生组件画。
const assistant = await 读取界面源码(new URL('./助理.js', import.meta.url))
const assistantCss = await 读取界面源码(new URL('./助理.css', import.meta.url))
// 外部 run 的过程页（叶 6）：文案是纯函数，界面另一份。
const externalRunData = (await 读取界面源码(new URL('./外部run页数据.js', import.meta.url))).replace(/^import .*\n/gm, '').replace(/^export /gm, '')
const externalRunPane = await 读取界面源码(new URL('./外部run页.js', import.meta.url))
const externalRunCss = await 读取界面源码(new URL('./外部run页.css', import.meta.url))
// 项目成果沿旧 Blueprint 的原件卡；只提供当前项目的入口和清理宿主。
const gallerySource = await 读取界面源码(new URL('../../../viewer/artifacts.js', import.meta.url))
function galleryPart(from, to) {
  const start = gallerySource.indexOf(from), end = gallerySource.indexOf(to, start + from.length)
  if (start < 0 || end < start || gallerySource.indexOf(from, start + 1) >= 0) throw new Error(`Blueprint 产物卡接缝不合：${from}`)
  return gallerySource.slice(start, end)
}
const artifactCard = `${galleryPart('function 共用材料预览() {', 'window.ArtifactGallery =')}
function mountBlueprintArtifactCard(host, item, { previewURL, openFile, referenceFile = null, revealFile = null, compact = false }) {
  ${galleryPart('  const names = ', '  let session = ')}
  const previews = 共用材料预览();
  ${galleryPart('  function card(', '  /* 任务廊主预览与底栏 */')}
  ${galleryPart('  /* 任务廊主预览与底栏 */', '  function referenceText(')}
  host.replaceChildren(card(item, compact));
  return () => { previews.dispose(); host.replaceChildren(); };
}\n`
const artifactCss = `@scope (.bpm-artifacts) { :scope { --workspace:var(--bp-workspace);--surface:var(--bp-surface);--frame:var(--bp-soft);--chip:var(--bp-hover);--hairline:var(--bp-line);--line-strong:var(--bp-control);--ink:var(--bp-ink);--ink-2:var(--bp-secondary);--ink-3:var(--bp-muted);--font-text:var(--bp-font-ui);--font-mach:var(--bp-font-mono); }
${await 读取界面源码(new URL('../../../viewer/artifacts.css', import.meta.url))}
}`
const workspaceTools = await 读取界面源码(new URL('./工具栏.js', import.meta.url))
const toolWindows = (await 读取界面源码(new URL('./工具窗口.js', import.meta.url))).replace(/^import .*\n/gm, '').replace(/^export /gm, '')
// 原生 TabSlot 包含 tabInfo、导航、终端/浏览器持有逻辑；只搬调度，不重写各工具。
const sidebarSource = await 读取界面源码(require.resolve('@deepseek-ai/dsh-client-ui-sidebar-right/client'))
const tabSlotStart = sidebarSource.indexOf('\t\tfunction TabSlot(')
const tabSlotEnd = sidebarSource.indexOf('\n\t\t/**\n\t\t* Dispatch a tab', tabSlotStart)
if (tabSlotStart < 0 || tabSlotEnd < tabSlotStart || sidebarSource.indexOf('\t\tfunction TabSlot(', tabSlotStart + 1) >= 0) throw new Error('dsh 原生工具 TabSlot 接缝不合')
let nativeTabSlot = sidebarSource.slice(tabSlotStart, tabSlotEnd)
nativeTabSlot = replaceOnce(nativeTabSlot, 'function TabSlot(', 'function BlueprintNativeTabSlot(')
nativeTabSlot = replaceOnce(nativeTabSlot, 'SidebarRight_module_css_default.tabTitle', '"bp-tool-native-title"')
nativeTabSlot = replaceOnce(nativeTabSlot, 'SidebarRight_module_css_default.tabBody', '"bp-tool-native"')
const persistentQuestions = (await 读取界面源码(new URL('./问题恢复.js', import.meta.url))).replace(/^import .*\n/gm, '').replace(/^export /gm, '')
const questionCss = await 读取界面源码(new URL('./问题界面.css', import.meta.url))
const questionMaterials = (await 读取界面源码(new URL('./问题材料.js', import.meta.url))).replace(/^import .*\n/gm, '').replace(/^export /gm, '')
const persistentSettings = (await 读取界面源码(new URL('./商店互动.js', import.meta.url))).replace(/^export /gm,'')
  + '\nglobalThis.__blueprintInteractions ??= 创建商店互动(window, document, (...args) => fetch(...args));\n'
  + await 读取界面源码(new URL('./常驻设置.js', import.meta.url))
const skinProtocol = (await 读取界面源码(new URL('./皮肤协议.js', import.meta.url))).replace(/^export /gm, '')
const skinSettings = await 读取界面源码(new URL('./皮肤设置.js', import.meta.url))
const paperCss = await 读取界面源码(new URL('./编辑纸页.css', import.meta.url))
const engineeringCss = await 读取界面源码(new URL('./工程蓝图.css', import.meta.url))
const softWorkbenchCss = replaceOnce(await 读取界面源码(new URL('./柔和工作台.css', import.meta.url)),
  'html[data-blueprint-soft-workbench] body {', 'html[data-blueprint-soft-workbench]:where(:not([data-bp-mode=dsh])) body {')
const skinCss = await 读取界面源码(new URL('./皮肤设置.css', import.meta.url))
const cinemaCss = await 读取界面源码(new URL('./放映夜间.css', import.meta.url))
const softNightCss = await 读取界面源码(new URL('./人文柔和夜间.css', import.meta.url))
const softNightControlsCss = await 读取界面源码(new URL('./人文夜间控件.css', import.meta.url))
// 人文切回原生界面后撤掉共享夜览的 body 覆盖；:where 保持旧皮肤的选择器权重。
const nightCss = (await 读取界面源码(new URL('./夜览模式.css', import.meta.url)))
  .replaceAll('html[data-blueprint-night-monitor]', 'html[data-blueprint-night-monitor]:where(:not([data-blueprint-soft-night][data-bp-mode=dsh]))')

const wordmark = await 读取界面源码(new URL('../../../viewer/blueprint-wordmark.svg', import.meta.url))
const brand = replaceOnce(await 读取界面源码(new URL('./品牌.js', import.meta.url)), '"BLUEPRINT_WORDMARK"', JSON.stringify(wordmark))
  .replace('"PRINTHUB_WORDMARK"',JSON.stringify(画廊字标.Printhub))
let apply = replaceOnce(region('index'), '}, AppFrame);', '}, BlueprintModeFrame);')
// 读 dsh「显示代码工作视图」开关（12-02，界面模式.js 接上代码视图）：要先声明用 configForms，dsh 才把它放进 ctx。
apply = replaceOnce(apply, '\t\tconst inject = [\n\t\t\t"slots",\n\t\t\t"theme",\n\t\t\t"locale",\n\t\t\t"shortcuts"\n\t\t];', '\t\tconst inject = [\n\t\t\t"slots",\n\t\t\t"theme",\n\t\t\t"locale",\n\t\t\t"shortcuts",\n\t\t\t"configForms"\n\t\t];')
apply = replaceOnce(apply, '\t\t\t\t\t\t"shell.overlay": {', '\t\t\t\t\t\t"blueprint.left.tab": {\n\t\t\t\t\t\t\tkind: "keyed",\n\t\t\t\t\t\t\tscope: "session-maybe"\n\t\t\t\t\t\t},\n\t\t\t\t\t\t"shell.overlay": {')
apply = replaceOnce(apply, '\t\t\t\t\tstore\n', '\t\t\t\t\tstore,\n                    inject: () => ({ navigate: id => ctx.get("uiWorkspace").openSession(id), ...workspaceTools, ...projectManager, hooks: { ...workspaceTools.hooks, ...projectManager.hooks } })\n')
// 对话里的叫醒卡：原样搬 dsh ui-chat 的 TurnTriggerNodeView 和它用到的几段（按区域标记取），只改标题那一句。
const chatSource = await 读取界面源码(require.resolve('@deepseek-ai/dsh-client-ui-chat/client'))
function chatRegion(suffix) {
  const at = chatSource.indexOf(suffix + '\n')
  const start = chatSource.lastIndexOf('\t\t//#region ', at)
  const end = chatSource.indexOf('\t\t//#endregion', at)
  if (at < 0 || start < 0 || end < at || chatSource.indexOf(suffix + '\n', at + 1) >= 0) throw new Error(`dsh ui-chat 区域不合：${suffix}`)
  return chatSource.slice(start, end + '\t\t//#endregion'.length) + '\n'
}
let trigger = chatRegion('lib/types/client/chat/TurnTriggerNodeView.js')
trigger = replaceOnce(trigger, 'children: t(details.title)', 'children: 叫醒标题(node.data, details.title, t)')
// 原生过程组、节点 seat 和展开/滚动原语仍从已装 dsh 搬；只改历史组头的索引。
let group = chatRegion('lib/types/client/chat/ChatGroupSeat.js')
group = replaceOnce(group, 'bodyId, toggle })', 'bodyId, toggle, useChat })')
group = replaceOnce(group, 'const data = useChatGroup(groupKey, (group) => group?.data);', `const data = useChatGroup(groupKey, (group) => group?.data);
            const members = useChatGroup(groupKey, (group) => group?.members);
            const 组 = use本组(useChat, members);
            const index = (0, react.useMemo)(() => 过程索引(组, members), [组, members]);`)
group = replaceOnce(group, 'children: title', 'children: data.closed ? h(过程标题, { index }) : title')
group = replaceOnce(group, '\t\t\t\t\t\ttoggle\n', '\t\t\t\t\t\ttoggle, useChat: props.useChat\n')
// 展开的过程紧接组头，文件与材料留在过程之后，收起时仍可直接打开结果。
group = replaceOnce(group, '\t\t\t\t})]\n\t\t\t});\n\t\t});\n\t\t//#endregion', '\t\t\t\t}), h(过程出口, { members, useChat: props.useChat, openFile: props.openFile })]\n\t\t\t});\n\t\t});\n\t\t//#endregion')
const values = chatRegion('../../util/values/lib/index.js')
const helpers = values.slice(values.indexOf('\t\tfunction assertNever('))
if (!helpers.includes('function turnProcessAlwaysOpen(')) throw new Error('dsh 节点可见性原语形状不合')
const hidden = chatSource.match(/\t\tfunction hiddenOrCollapsing\(element\) \{[^}]+\}/)?.[0]
if (!hidden) throw new Error('dsh 折叠原语形状不合')
// 0.2.2 起 fileMentions 由消息自己的入口注入（函数），流这一层给的是 undefined；照旧往下传会把它盖掉。有值才传。
let nodeSeat = replaceOnce(chatRegion('lib/types/client/chat/ChatNodeSeat.js'),
  '\t\t\t\trenderMessageImages,\n\t\t\t\tfileMentions,\n\t\t\t\tturnProcess\n\t\t\t}, [',
  '\t\t\t\trenderMessageImages,\n\t\t\t\t...fileMentions === void 0 ? {} : { fileMentions },\n\t\t\t\tturnProcess\n\t\t\t}, [')
// DSH 0.3 的消息槽从 hookContext 注入 usePresentation，助手正文会读取它。
nodeSeat = replaceOnce(nodeSeat,
  '\t\t\t\tturnData,\n\t\t\t\tdisclosureReset,\n\t\t\t\tuseGroupAction\n\t\t\t}), [\n\t\t\t\tturnData,\n\t\t\t\tdisclosureReset,\n\t\t\t\tuseGroupAction\n\t\t\t]);',
  '\t\t\t\tturnData,\n\t\t\t\tdisclosureReset,\n\t\t\t\tuseGroupAction,\n\t\t\t\tusePresentation\n\t\t\t}), [\n\t\t\t\tturnData,\n\t\t\t\tdisclosureReset,\n\t\t\t\tuseGroupAction,\n\t\t\t\tusePresentation\n\t\t\t]);')
const nativeChat = [helpers, hidden, ...['lib/types/client/stores.js', 'chat/ChatView.module.css.mjs'].map(chatRegion), nodeSeat,
  ...['lib/types/client/chat/render-entry.js', 'lib/types/client/chat/step-process.js',
  'lib/types/client/chat/use-disclosure.js', 'lib/types/client/chat/use-scroll-follow.js', 'lib/types/client/chat/use-process-scroll.js',
  'chat/ChatGroupSeat.module.css.mjs'].map(chatRegion), group].join('\n')
let flow = chatRegion('lib/types/client/chat/ChatFlow.js')
flow = replaceOnce(flow, 'function ChatFlow({ entries,', 'function ChatFlow({ nativeProps, NativeChatFlow, entries,')
flow = replaceOnce(flow, '\t\t\t\tnodeStore,\n', '\t\t\t\tnodeStore, useChat,\n')
const pendingStart = flow.indexOf('\t\t\tconst pendingRows =')
if (pendingStart < 0 || !flow.includes('...running ?')) throw new Error('dsh ChatFlow 收尾形状不合')
flow = flow.slice(0, pendingStart) + `
            // 换了阶段的那一轮，在它开头那行（叫醒行或用户的话）下面插一条分界线（对话.js 的 插阶段线）。
            const 阶段切换表 = react.useContext(阶段上下文Of());
            // 待发消息与运行条交回原装 flow，它仍订阅同一会话；历史行和组使用上面搬来的原装 seat。
            return [...插阶段线(entries, rows, nodeStore, 阶段切换表), h(NativeChatFlow, { ...nativeProps, key: "native-pending", entries: [], pendingInputs, lastInputTurn }),
                h(BlueprintLiveActivity, { key: "blueprint-live", sessionId: nativeProps.sessionId, useSession, useChat, t })];
        });
        //#endregion\n`
// 活条读原生运行状态与当前阶段；秒表格式沿原生，三格波复用 Blueprint 实现。
const whale = chatRegion('lib/types/client/chat/RunningWhaleTail.js')
for (const seam of ['className: ChatView_module_css_default.runningIcon,',
  'children: [(0, react_jsx_runtime.jsx)("span", { className: ChatView_module_css_default.runningWhaleAnimated }), (0, react_jsx_runtime.jsx)("svg", {']) {
  if (!whale.includes(seam)) throw new Error('dsh 运行提示图标接缝不合')
}
const mirrorCss = await 读取界面源码(new URL('../../../viewer/mirror.css', import.meta.url))
const wave = mirrorCss.match(/\.ld-wave b\{[\s\S]*?\n@keyframes wave\{[^\n]+\}/)?.[0]
if (!wave) throw new Error('Blueprint 三格波样式接缝不合')
const runningIcon = '.bp-chat-body [data-chat-running] [class*="_runningIcon"]'
const runningWave = wave.replaceAll('.ld-wave b:nth-child(2)', runningIcon + '>span')
  .replaceAll('.ld-wave b:nth-child(3)', runningIcon + '::after')
  .replaceAll('.ld-wave b', [runningIcon + '::before', runningIcon + '>span', runningIcon + '::after'].join(','))
  .replaceAll('wave', 'bp-thinking-wave')
const runningCss = replaceOnce(await 读取界面源码(new URL('./运行提示.css', import.meta.url)),
  'BLUEPRINT_RUNNING_WAVE', runningWave)
const presentation = await 读取界面源码(new URL('./对话.js', import.meta.url))
const chatFollow = (await 读取界面源码(new URL('./对话滚动.js', import.meta.url))).replace(/^import .*\n/gm, '').replace(/^export /gm, '')
const conversationSource = await 读取界面源码(require.resolve('@deepseek-ai/dsh-client-ui-conversation/client'))
function conversationRegion(suffix) {
  const at = conversationSource.indexOf(suffix + '\n'), start = conversationSource.lastIndexOf('\t\t//#region ', at), end = conversationSource.indexOf('\t\t//#endregion', at)
  if (at < 0 || start < 0 || end < at) throw new Error(`dsh ui-conversation 区域不合：${suffix}`)
  return conversationSource.slice(start, end + '\t\t//#endregion'.length)
}
// 0.2.2 的 primitives 没有 useAnchoredPosition 了：换成 锚定位置.js 里留的那份。
const anchoredPosition = await 读取界面源码(new URL('./锚定位置.js', import.meta.url))
let contextMeterSource = conversationRegion('lib/types/client/skeleton/ContextMeter.js')
contextMeterSource = replaceOnce(contextMeterSource, '(0, _deepseek_ai_dsh_client_ui_primitives.useAnchoredPosition)(', '锚定位置(')
// 暂无统计时也占用同一个位置。圆环保留空轨道，读数显示破折号。
contextMeterSource = replaceOnce(contextMeterSource,
  'if (context === null) return null;\n\t\t\tconst percent = context.percent;\n\t\t\tconst reading = `${percent}%`;',
  `const percent = context?.percent ?? 0;
            const reading = available ? percent + "%" : "—";
            const label = available ? t("context.aria", { percent: reading }) : 译("暂无上下文用量");`)
contextMeterSource = replaceOnce(contextMeterSource, 'label: t("context.aria", { percent: reading }),', 'label,')
contextMeterSource = replaceOnce(contextMeterSource,
  '"aria-label": t("context.aria", { percent: reading }),\n\t\t\t\t\t\t"aria-haspopup": "dialog",\n\t\t\t\t\t\t"aria-expanded": open,',
  `"aria-label": label,
                        "aria-haspopup": available ? "dialog" : void 0,
                        "aria-expanded": available ? open : void 0,
                        disabled: !available,`)
contextMeterSource = replaceOnce(contextMeterSource, 'open && (0, react_dom.createPortal)', 'open && available && (0, react_dom.createPortal)')
contextMeterSource = replaceOnce(contextMeterSource, 'transform: "rotate(-90 7 7)"',
  'transform: "rotate(-90 7 7)", visibility: percent > 0 ? void 0 : "hidden"')
const contextMeter = '\n' + anchoredPosition + 'const NativeContextMeter = (() => {\n' + [
  conversationRegion('lib/types/client/context-occupancy.js'), conversationRegion('skeleton/ContextMeter.module.css.mjs'), contextMeterSource,
].join('\n') + '\nreturn ContextMeter; })();\n'
const streamSource = await 读取界面源码(new URL('../../../viewer/stream-render.js', import.meta.url))
function legacyFunction(name) {
  const start = streamSource.indexOf(`  function ${name}(`), end = streamSource.indexOf('\n  }', start)
  if (start < 0 || end < start) throw new Error(`Blueprint 旧对话函数接缝不合：${name}`)
  return streamSource.slice(start, end + 4)
}
const legacyHelpers = [legacyFunction('verbOf'), legacyFunction('参数里的文件')].join('\n')
// 旧 Blueprint 的过程索引、正文和轮尾原样搬样式，只换宿主 selector。
const streamCss = await 读取界面源码(new URL('../../../viewer/stream.css', import.meta.url))
const legacyParts = [['.s2stream .turn.user {', '/* 节点的输出'],
  ['.s2stream .acts {', '/* ============ 三档层级'],
  ['.s2stream .saidrow {', '/* ---- 正文里的 markdown'],
  ['.s2stream .ctxrow {', '/* ---- 一行动作'],
  ['.s2stream .group-head {', '/* 隐藏档:元信息']].map(([from, to]) => {
    const start = streamCss.indexOf(from), end = streamCss.indexOf(to, start)
    if (start < 0 || end < start) throw new Error(`Blueprint 旧对话样式接缝不合：${from}`)
    return streamCss.slice(start, end).replaceAll('.s2stream ', '.bp-chat-body ')
  }).join('\n')
const chatCopy = `
		//#region blueprint chat：搬自 @deepseek-ai/dsh-client-ui-chat（MIT），只改叫醒卡标题
		const Blueprint对话件 = (() => {
			let _deepseek_ai_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");
			let _deepseek_ai_dsh_client_store = require("@deepseek-ai/dsh-client-store");
			let react_dom = require("react-dom");
			// 叫醒话第一行就是缘由（开工、阶段结束、纸条、交回……）；选择机选的阶段写在【环节：x】里，放在最前面（长了后面会被省略）。dsh 认得的来源照它自己的标题。
			const 叫醒标题 = (data, title, t) => {
				if (title !== "message.trigger.request") return t(title);
				const 文 = (data.content || []).filter((block) => block.type === "text").map((block) => block.text).join("").trim();
				if (!文) return t(title);
				const 首 = 文.split("\\n")[0].trim(), 阶段 = 文.match(/【环节：([^】]+)】/)?.[1];
				return (阶段 ? 阶段 + " · " : "") + (首.length > 80 ? 首.slice(0, 80) + "…" : 首);
			};
` + [chatRegion('chat/ContextBody.module.css.mjs'), chatRegion('lib/types/client/chat/ContextBody.js'), chatRegion('lib/types/client/chat/message-chrome.js'),
  chatRegion('lib/types/client/chat/turn-trigger.js'), chatRegion('chat/TurnTriggerNodeView.module.css.mjs'), trigger, nativeChat, flow, legacyHelpers, contextMeter, chatFollow, presentation].join('') + `
			return { TurnTriggerNodeView, 注册: 注册对话呈现 };
		})();
		// 同一格里优先级数小的那份上场（dsh slot 的规矩：同优先级重复登记直接报错），原装那份在 0；数据、展开、正文都还是 dsh 的。
		function 注册Blueprint对话(ctx, projectManager) {
			Blueprint对话件.注册(ctx, projectManager);
			ctx.slots.inject("conversation.chat.node", () => ctx.slots.register({ name: "conversation.chat.node", key: "turn-trigger", priority: -1, locale: "chat" }, 按界面盖住(ctx, "conversation.chat.node", entry => entry.options.key === "turn-trigger", Blueprint对话件.TurnTriggerNodeView)));
		}
		//#endregion
`
// 以 dsh 原装浅色令牌为底，再替换 Blueprint 的表面、排印和控件尺度。
const themeSource = await 读取界面源码(require.resolve('@deepseek-ai/dsh-client-ui-theme/client'))
const lightRules = []
const lightTokens = {}
for (const match of themeSource.matchAll(/var [\w$]+_css_default = ("(?:[^"\\]|\\.)*");/g)) {
  const css = JSON.parse(match[1])
  for (const rule of css.split('}')) {
    const brace = rule.indexOf('{'), selector = rule.slice(0, brace).trim(), body = rule.slice(brace + 1)
    if (brace < 0 || !/^--/.test(body.trim())) continue
    if (selector === 'body') {
      lightRules.push(`body,.bp-win{${body}}`)
      for (const declaration of body.split(';')) {
        const colon = declaration.indexOf(':')
        if (colon < 0) continue
        const key = declaration.slice(0, colon).trim(), value = declaration.slice(colon + 1).trim()
        if (key.startsWith('--')) lightTokens[key] = { light: value, dark: value }
      }
    }
    else if (selector === 'html[data-platform=darwin] body') lightRules.push(`html[data-platform=darwin] body,html[data-platform=darwin] .bp-win{${body}}`)
  }
}
if (lightRules.length < 5) throw new Error('dsh 主题浅色 token 形状不合')
// 原生组件共用同一套表面与小圆角，body portal 中的菜单也一起覆盖。
// 这里只换主题令牌，保留 dsh 的组件、布局、状态和交互。
const blueprintTheme = {
  '--dsw-alias-bg-base': 'var(--skin-surface, #FFFFFF)',
  '--dsw-alias-bg-layer-1': 'var(--skin-surface, #FFFFFF)',
  '--dsw-alias-bg-layer-2': 'var(--skin-surface, #FFFFFF)',
  '--dsw-alias-bg-layer-3': 'var(--skin-surface, #FFFFFF)',
  '--dsw-alias-bg-module-platform': 'var(--skin-workspace, #F5F6F7)',
  '--dsw-alias-bg-multi-select': 'var(--skin-selected, #E6EBF0)',
  '--dsw-alias-bg-overlay': 'var(--skin-soft, #F1F3F5)',
  '--dsw-alias-label-primary': 'var(--skin-ink, #1D232A)',
  '--dsw-alias-label-primary-bluish': 'var(--skin-ink, #1D232A)',
  '--dsw-alias-label-primary-dimmed': 'var(--skin-ink, #1D232A)',
  '--dsw-alias-label-secondary': 'var(--skin-secondary, #59616B)',
  '--dsw-alias-label-tertiary': 'var(--skin-muted, #68717B)',
  '--dsw-alias-label-caption': 'var(--skin-muted, #68717B)',
  '--dsw-alias-label-dimmed': 'var(--skin-disabled, #A1A8B0)',
  '--dsw-alias-border-l1': 'var(--skin-line, #DDE2E7)',
  '--dsw-alias-border-l2': 'var(--skin-line, #DDE2E7)',
  '--dsw-alias-border-l2-darkmode-thin': 'var(--skin-line, #DDE2E7)',
  '--dsw-alias-border-l3': 'var(--skin-control, #B7C0CB)',
  '--dsw-alias-border-l4': 'var(--skin-control, #B7C0CB)',
  '--dsw-alias-brand-primary': 'var(--skin-action, #1D232A)',
  '--dsw-alias-brand-text': 'var(--skin-link, var(--skin-action, #1D232A))',
  '--dsw-alias-state-business-primary': 'var(--skin-action, #1D232A)',
  '--dsw-alias-state-business-tertiary': 'var(--skin-soft, #F1F3F5)',
  '--dsw-alias-button-primary-fill': 'var(--skin-action, #1D232A)',
  '--dsw-alias-button-primary-hover': 'var(--skin-action-hover, #353D47)',
  '--dsw-alias-button-info-fill': 'var(--skin-action, #1D232A)',
  '--dsw-alias-button-info-hover': 'var(--skin-action-hover, #353D47)',
  '--dsw-alias-button-floating-fill': 'var(--skin-surface, #FFFFFF)',
  '--dsw-alias-button-floating-hover': 'var(--skin-hover, #ECEFF2)',
  '--dsw-alias-button-ghost-active-fill': 'var(--skin-selected, #E6EBF0)',
  '--dsw-alias-button-ghost-active-hover': 'var(--skin-hover, #ECEFF2)',
  '--dsw-alias-interactive-bg-hover': 'var(--skin-hover, #ECEFF2)',
  '--dsw-alias-interactive-bg-hover-solid': 'var(--skin-hover, #ECEFF2)',
  '--dsw-alias-interactive-bg-active': 'var(--skin-selected, #E6EBF0)',
  '--dsw-alias-menu-icon': 'var(--skin-secondary, #59616B)',
  '--dsw-specific-menu': 'var(--skin-surface, #FFFFFF)',
  '--dsw-menu-surface-fill': 'var(--skin-surface, #FFFFFF)',
  '--dsw-menu-backdrop-filter': 'none',
  '--dsw-specific-input-major': 'var(--skin-surface, #FFFFFF)',
  '--dsw-radius-xs': '2px',
  '--dsw-radius-sm': '2px',
  '--dsw-radius-md': '4px',
  '--dsw-radius-lg': '4px',
  '--dsw-radius-xl': '4px',
  '--dsw-radius-panel': '4px',
  '--dsw-elevation-stroke-color': 'var(--skin-line, #DDE2E7)',
  '--dsw-elevation-stroke': '0 0 0 1px var(--skin-line, #DDE2E7)',
  '--dsw-elevation-panel': '0 0 0 1px var(--skin-line, #DDE2E7), 0 4px 16px rgba(24,32,44,.06)',
  '--dsw-elevation-soft': '0 0 0 1px var(--skin-line, #DDE2E7), 0 4px 16px rgba(24,32,44,.04)',
  '--dsw-elevation-prominent': '0 0 0 1px var(--skin-line, #DDE2E7), 0 8px 32px rgba(24,32,44,.08), 0 1px 3px rgba(24,32,44,.04)',
  '--dsw-font-family': '-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei UI","Microsoft YaHei",sans-serif',
}
// 原生组件的灰阶也随普通夜间去色，默认配色保留原生值。
const nightNeutralTokens = {}
for (const [name, modes] of Object.entries(lightTokens)) {
  if (!name.startsWith('--dsw-static-neutral-') || !/^#[0-9a-f]{6}$/i.test(modes.light)) continue
  const channels = modes.light.slice(1).match(/../g).map(channel => parseInt(channel, 16))
  if (channels.every(channel => channel === channels[0])) continue
  const gray = Math.round(channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722).toString(16).padStart(2, '0')
  const token = '--skin-native-' + name.slice('--dsw-static-'.length)
  nightNeutralTokens[token] = '#' + gray.repeat(3)
  blueprintTheme[name] = `var(${token}, ${modes.light})`
}
const nightNativeRoles = {
  '--dsw-alias-link': '--skin-link',
  '--dsw-alias-markdown-inline-code': '--skin-soft',
  '--dsw-alias-bg-document-selection': '--skin-selected',
  '--dsw-alias-label-deep-diving': '--skin-secondary',
  '--dsw-alias-label-deep-diving-shimmer': '--skin-muted',
  '--dsw-focus-ring-color': '--skin-focus',
}
for (const [name, role] of Object.entries(nightNativeRoles)) {
  if (!lightTokens[name]) continue
  const token = '--skin-native-' + name.slice(2)
  nightNeutralTokens[token] = `var(${role})`
  blueprintTheme[name] = `var(${token}, ${lightTokens[name].light})`
}
for (const [key, skin] of [['active', 'selected'], ['hover', 'hover']]) {
  const token = `--dsw-specific-sidebar-nav-item-${key}`
  if (lightTokens[token]) blueprintTheme[token] = `var(--skin-${skin}, ${lightTokens[token].light})`
}
for (const [key, value] of Object.entries(blueprintTheme)) lightTokens[key] = { light: value, dark: value }
const humanNativeCss = 接入人文夜间(themeSource, lightTokens, blueprintTheme)
lightRules.push(`body,.bp-win{${Object.entries(blueprintTheme).map(([key, value]) => `${key}:${value}`).join(';')}}`)
// 夜览沿原生深色语义适配菜单、表单、预览和代码，再覆盖 Blueprint 的共享表面。
const nightRules = []
for (const match of themeSource.matchAll(/var [\w$]+_css_default = ("(?:[^"\\]|\\.)*");/g)) {
  const css = JSON.parse(match[1])
  for (const rule of css.split('}')) {
    const brace = rule.indexOf('{')
    const selector = rule.slice(0, brace).trim()
    if (selector === 'body[data-ds-dark-theme]' || selector === 'html[data-platform=darwin] body[data-ds-dark-theme]') {
      nightRules.push(`html[data-blueprint-night-monitor] :is(body,.bp-win){${rule.slice(brace + 1)}}`)
    }
  }
}
nightRules.push(`html[data-blueprint-night-monitor] :is(body,.bp-win){${Object.entries(blueprintTheme).map(([key, value]) => `${key}:${value}`).join(';')}}`)
nightRules.push(`html[data-blueprint-night-monitor]:not([data-blueprint-soft-night]) :is(body,.bp-win){${Object.entries(nightNeutralTokens).map(([key, value]) => `${key}:${value}`).join(';')}}`)
// 盖在整页（body）上的配色只在 Blueprint 模式生效；切到 dsh 原样时不盖（界面模式.js）。
const lightCss = lightRules.concat(nightRules, humanNativeCss).join('\n')
  .replaceAll('html[data-platform=darwin] body,', 'html[data-platform=darwin]:not([data-bp-mode=dsh]) body,')
  .replace(/(^|\n)body,\.bp-win\{/g, '$1html:not([data-bp-mode=dsh]) body,.bp-win{')
  .replaceAll('html[data-blueprint-night-monitor]', 'html[data-blueprint-night-monitor]:not([data-bp-mode=dsh])')
apply = replaceOnce(apply, '\t\t\tconst t = ctx.locale.bind("shortcuts.layout");', '\t\t\tconst t = ctx.locale.bind("shortcuts.layout");\n\t\t\t接上语言(ctx);\n\t\t\t注册界面切换(ctx);\n\t\t\t接上代码视图(ctx);\n\t\t\tconst workspaceTools = createWorkspaceTools(ctx);\n\t\t\tblueprint共享项目存储 = createBlueprintProjectStorage(ctx);\n\t\t\tconst projectManager = createBlueprintProjects(ctx);\n\t\t\t注册Blueprint对话(ctx, projectManager);\n\t\t\t注册常驻设置(ctx);\n            注册皮肤设置(ctx);\n            注册持久问题(ctx);')
apply = replaceOnce(apply, '\t\t\t\t\tdisposeShortcut();',
  '\t\t\t\t\twindow[blueprintLayoutMemory] = instance.getSnapshot().blueprint;\n\t\t\t\t\tdisposeShortcut();')
apply = replaceOnce(apply, '}, "ui-layout: theme presenter");', `}, "ui-layout: theme presenter");
            ctx.effect(() => {
                let off = null;
                const sync = () => { if (是dsh界面()) { off?.(); off = null; } else off ??= ctx.theme.overrideTokens("@blueprint/layout", ${JSON.stringify(lightTokens)}); };
                sync(); const stop = 订界面模式(sync);
                return () => { stop(); off?.(); };
            });`)
const ending = source.slice(source.lastIndexOf('\t\texports.LayoutController'))
if (!ending.includes('return module.exports;')) throw new Error('dsh ui-layout 导出形状不合')
const result = form.prefix + '\n' + head + nativeFrame + interfaceMode + form.code + `
{ const style = document.createElement("style"); style.id = "blueprint-layout/project.css"; style.textContent = ${JSON.stringify(form.style)}; document.getElementById(style.id)?.remove(); document.head.appendChild(style); }
{ const style = document.createElement("style"); style.id = "blueprint-layout/light.css"; style.textContent = ${JSON.stringify(lightCss + '\n' + legacyParts + '\n' + runningCss + '\n' + questionCss + '\n' + switcherCss + '\n' + releaseCss + '\n' + projectStorageCss + '\n' + artifactCss + '\n' + chatMaterialsCss + '\n' + projectEntryCss + '\n' + modelGuideCss + '\n' + seatCss + '\n' + assistantCss + '\n' + externalRunCss + '\n' + nodeInformationCss + '\n' + skinCss + '\n' + nightCss + '\n' + cinemaCss + '\n' + softWorkbenchCss + '\n' + paperCss + '\n' + engineeringCss + '\n' + softNightCss + '\n' + softNightControlsCss)}; document.getElementById(style.id)?.remove(); document.head.appendChild(style); }
` + await 界面语言段(true) + nodeOperations + stopShortcut + frame + treeReads + projectMetrics + projectData + nodeInformation + seatData + seatDrafts + seatPane + assistant + externalRunData + externalRunPane + artifactCard + projectStorage + projectService + releaseBar + '\n' + versionPanels + '\n' + switcher + projectEntry + modelReadiness + modelGuide + brand + nativeTabSlot + toolWindows + workspaceTools + persistentSettings + skinProtocol + skinSettings + persistentQuestions + questionMaterials + chatMaterials + chatCopy + store + ['service', 'shortcut-locales', 'theme-presenter'].map(region).join('') + apply + ending
// 抄来的对话样式换成 Blueprint 自己的标签名（11-23）：dsh 插样式前按标签名查、在就跳过，和原生同名时谁先插谁算，
// 底稿 0.2.1 的类名哈希和桌面版 0.2.2 不同，另一边的组件就没样式（切回 dsh 时对话区散架、运行鲸鱼撑满整栏）。
let output = result
for (const [pkg, name] of [['ui-chat', 'ChatView'], ['ui-chat', 'ContextBody'], ['ui-chat', 'TurnTriggerNodeView'],
  ['ui-chat', 'ChatGroupSeat'], ['ui-conversation', 'ContextMeter']]) {
  output = replaceOnce(output, `"@deepseek-ai/dsh-client-${pkg}/${name}.module.css"`, `"@blueprint/layout/${pkg}/${name}.module.css"`)
}
await writeFile(new URL('./client.js', import.meta.url), output)
console.log(`生成 ${fileURLToPath(new URL('./client.js', import.meta.url))}`)
