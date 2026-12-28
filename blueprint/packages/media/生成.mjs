// 发布浏览器半：旧「管理 API」原件原样嵌进左窗「媒体 API」页签，只换挂载点与同源路径；旧文件不改。
// 「软件」页（软件页.js／.css）是这个包自己的，原样嵌在媒体页后面。11-22：「Agent 选择」页撤了；11-25 用户要回来（「把 1.18 版本的外置节点的页，开关，整个这一页的设计都加回来」），子代理页.js／.css 从 1.1.8 原样拷回。
import { readFile, writeFile as 写文件 } from 'node:fs/promises'
// 内容没变就不写（11-28）：dsh 看 client.js 的修改时间、大小判断要不要把插件就地换新，白写一次 Blueprint 界面就从头来一次。
const writeFile = async (url, text) => { if (await readFile(url, 'utf8').catch(() => null) === String(text)) return; await 写文件(url, text) }
import { 界面语言段, 读取界面源码 } from '../../../viewer/界面语言生成.mjs'
import { Agent管理目录 } from '../defaults/src/外部agent/目录.js'
const root = new URL('../../../', import.meta.url)
const read = path => 读取界面源码(new URL(path, root))
const own = name => 读取界面源码(new URL(name, import.meta.url))
const [connections, css, studio, page, software, softwareCss, skills, skillsCss, scenarios, masters, mastersCss, agents, agentsCss, apiCss, storeBrowse, nodeStore, nodeStoreCss] = await Promise.all([
  read('viewer/connections.js'), read('viewer/connections.css'), read('viewer/studio.html'),
  own('./媒体页.js'), own('./软件页.js'), own('./软件页.css'), own('./技能页.js'), own('./技能页.css'), own('./技能情境.js'),
  own('./大师页.js'), own('./大师页.css'), own('./子代理页.js'), own('./子代理页.css'), own('./API页.css'),
  Promise.all(['资源操作', '作品推荐', '商店浏览', '商店评价', '版本与发布'].map(name => read('viewer/' + name + '.js'))).then(parts => parts.join('\n')), own('./节点商店页.js'), own('./节点商店页.css'),
])
const nodeLibrary = await own('./节点列表.js')
const marker = '//#旧连接界面原件', softwareMarker = '//#软件页', skillsMarker = '//#技能页', scenariosMarker = '//#技能情境', mastersMarker = '//#大师页', agentsMarker = '//#子代理页', nodeStoreMarker = '//#节点商店页'
for (const seam of [marker, softwareMarker, skillsMarker, scenariosMarker, mastersMarker, agentsMarker, nodeStoreMarker]) if (page.indexOf(seam) < 0 || page.indexOf(seam) !== page.lastIndexOf(seam)) throw new Error(`媒体页接缝不合：${seam}`)
// 媒体页.js 的适配建立在旧文件这几处写法上；变了就拒绝生成，别让页签悄悄失灵。
for (const seam of [
  "document.createElement('dialog')", 'document.body.append(dialog)', "const $ = id => document.getElementById(id)",
  "new URL('api/connections', location.href).pathname", 'dialog.showModal()', "document.addEventListener('click'",
  'window.BlueprintConnections = { open }',
]) if (!connections.includes(seam)) throw new Error(`connections.js 接缝不合：${seam}`)
// 这一页只接媒体服务：原件里讲对话模型的两句换成只讲媒体的说法。
let media = connections
for (const [from, to] of [
  ["译('把模型接入 Blueprint')", "译('把多模态服务接入 Blueprint')"],
  ["译('添加对话模型或图片、视频、音频服务，填写地址与 Key，再添加模型。对话模型在项目中选择；媒体服务保存后由节点按任务自主调用。')",
    "译('添加图片、视频、音频的生成或理解服务，填写地址与 Key，再添加模型。保存后由节点按任务自主调用。')"],
  ["译('连接配置全局共用。对话模型由项目选择；媒体服务由节点按任务调用。')", "译('连接配置全局共用，所有项目的节点都能按任务调用。')"],
]) {
  if (media.split(from).length !== 2) throw new Error(`connections.js 文案接缝不合：${from.slice(0, 24)}`)
  media = media.replace(from, () => to)
}
const tokens = studio.match(/:root\{([\s\S]*?)\n\}/)?.[1]
if (!tokens) throw new Error('studio 白板令牌形状不合')
// 旧样式整份收进 .bpm；后面几条只管页签里的摆放（11-24 照 Skill 页）：旧界面只当编辑器，页头和侧栏藏起来，表单摊在展开的那一行里、直角。
const style = `@scope (.bpm) { :scope {${tokens}} ${css} }
.bpm{container:bpm/inline-size;min-width:0;width:100%}
.bpm #api-dialog{position:relative;inset:auto;margin:0;width:100%;max-width:none;height:auto;border:0;box-shadow:none;z-index:auto;background:transparent}
.bpm #api-dialog[open]{display:block}
.bpm .api-shell{height:auto}
.bpm :is(.api-header,.api-sidebar){display:none}
.bpm .api-workspace{display:block}
.bpm .api-main{overflow:visible}
.bpm .api-content{overflow:visible;padding:6px 0 0}
.bpm .api-footer{padding:10px 0 2px;border-top-color:var(--bp-line);background:none}
.bpm #api-dialog button{height:auto;line-height:1.3}
.bpm #api-dialog :is(button,input,select,textarea,.api-connection-card,.api-key-wrap,.api-model){border-radius:0}
.bpm-adding .api-welcome{padding:0}
.bpm-adding :is(.api-welcome-mark,.api-welcome h3,.api-welcome p){display:none}
.bpm-adding .api-footer [data-action=refresh]{display:none}
.bp-sk-add.bpm-add{margin:10px 14px;justify-items:stretch}
.bpm-detail{padding:4px 14px 12px}
@container bpm (max-width:640px){.bpm .api-grid,.bpm .api-preset-grid,.bpm .api-model-options{grid-template-columns:1fr;gap:0}.bpm .api-preset{margin-bottom:8px}}
${agentsCss}
${softwareCss}
${skillsCss}
${mastersCss}
${nodeStoreCss}
@scope (.bp-node-store-page) { ${await read('viewer/商店浏览.css')} }
${await read('viewer/版本与发布.css')}
${apiCss}`
const install = `\n{ const tag = document.getElementById("blueprint-media/media.css") ?? document.createElement("style"); tag.id = "blueprint-media/media.css"; tag.textContent = ${JSON.stringify(style)}; if (!tag.isConnected) document.head.appendChild(tag); }\n`
const language = await 界面语言段()
const languageMarker = '    /*@界面语言*/'
if (page.indexOf(languageMarker) < 0 || page.indexOf(languageMarker) !== page.lastIndexOf(languageMarker)) throw new Error('媒体页接缝不合：界面语言')
await writeFile(new URL('./client.js', import.meta.url), page.replace(languageMarker, () => language).replace(marker, () => media).replace(softwareMarker, () => software.trimEnd()).replace(scenariosMarker, () => scenarios.trimEnd()).replace(skillsMarker, () => skills.trimEnd()).replace(mastersMarker, () => nodeLibrary + '\n' + masters.trimEnd()).replace(nodeStoreMarker, () => storeBrowse.replace(/^import .*\n/gm, '').replace(/^export /gm, '').trimEnd() + '\n' + nodeStore.trimEnd()).replace(agentsMarker, () => `const Agent管理目录 = ${JSON.stringify(Agent管理目录)};\n${agents.trimEnd()}`) + install)
console.log('生成 @blueprint/media/client.js（viewer/connections 原件＋Agent 选择页＋软件页＋Skill 页＋大师页＋节点商店）')
