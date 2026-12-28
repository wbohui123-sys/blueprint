// 发布浏览器半：页.js ＋ 页.css，嵌界面语言（照 media 的生成.mjs）。
import { readFile, writeFile as 写文件 } from 'node:fs/promises'
// 内容没变就不写（11-28）：dsh 看 client.js 的修改时间、大小判断要不要把插件就地换新，白写一次 Blueprint 界面就从头来一次。
const writeFile = async (url, text) => { if (await readFile(url, 'utf8').catch(() => null) === String(text)) return; await 写文件(url, text) }
import { 界面语言段 } from '../../../viewer/界面语言生成.mjs'
import { 节点标志数据 } from '../canvas/节点标志生成.mjs'
const own = name => readFile(new URL(name, import.meta.url), 'utf8')
const [page, css, language, logos] = await Promise.all([own('./页.js'), own('./页.css'), 界面语言段(), 节点标志数据()])
const languageMarker = '    /*@界面语言*/'
if (page.indexOf(languageMarker) < 0 || page.indexOf(languageMarker) !== page.lastIndexOf(languageMarker)) throw new Error('页.js 接缝不合：界面语言')
const install = `\n{ const tag = document.getElementById("blueprint-platform/page.css") ?? document.createElement("style"); tag.id = "blueprint-platform/page.css"; tag.textContent = ${JSON.stringify(css)}; if (!tag.isConnected) document.head.appendChild(tag); }\n`
await writeFile(new URL('./client.js', import.meta.url), page.replace(languageMarker, () => language + '\n' + logos) + install)
console.log('生成 @blueprint/platform/client.js')
