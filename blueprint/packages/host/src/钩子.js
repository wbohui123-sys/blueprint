/**
 * 钩子：某个时刻到了，现查这个节点装了哪些插件、哪些钩子挂在这个时刻，照声明跑（平台说明 3.1，协议 第五节）。
 *
 * 不碰 dsh：要开影子、载代码，都经调用方给的 `运行时`。这样整条路不起 dsh 也测得了。没有关卡（11-22 段二用户：「关卡去掉」）。
 *
 * 结果合起来交回给调用方（节点插件.js 再落到 dsh 上）：
 * - 追加：这一步要多送进去的话（insert）；
 * - 拒绝：这一步不让它走（代码插件才会给）；
 * - 引导：这一轮停之前塞进去、让它再跑一步的话（turn-end 的 insert）；
 * - 不许：工具不让调，原因给模型看（代码插件才会给）；
 * - 补充：工具跑完以后跟在结果后面给模型看的话（on-tool 的 insert）。
 */
import { 钩子文字, 载代码 } from './插件目录.js'
import { 有效块 } from './框架.js'

const 文们 = 值 => (Array.isArray(值) ? 值 : 值 === undefined || 值 === null ? [] : [值]).map(String).filter(s => s.trim())

/**
 * 这个时刻、这个节点要跑的钩子：[{ 插件, 钩, 设置, 来自 }]，按 order（默认 100）从小到大，同 order 照放的先后。
 * 11-16 起只照这个项目的框架（`框架.js`：所有节点、这一类型、这一个节点三处的块）；底座的做法另算。
 * 声明写了 `kinds` 的插件只给这几种类型（`普通` `专家` `codex` `claude-code`）跑。
 */
export function 要跑的(时机, 现场, { 块们 = null, 底座们 = [] } = {}) {
  const 们 = []
  let 序 = 0
  // 全局底座的做法也可以挂钩子（比如人的通道在每轮结尾判"是不是在等你"），对所有节点都跑。
  const 项们 = [
    ...底座们.filter(Boolean).map(插 => ({ plugin: 插.名, settings: {}, 来自: '全局底座', 插 })),
    ...(块们 || (现场.根 ? 有效块(现场.根, 现场.节点) : [])),
  ]
  for (const 项 of 项们) {
    const 插件 = 项.插
    if (!插件 || 插件.错们.length) continue
    if (插件.适用 && !插件.适用.includes(现场.节点.类型)) continue
    插件.钩们.forEach((钩, 第) => {
      if (钩?.when !== 时机) return
      if (时机 === 'on-tool') {
        // Windows 上跑命令的工具叫 pwsh（11-30），挂在 bash 上的照样算。
        const 名 = 现场.exec?.name === 'pwsh' ? 'bash' : 现场.exec?.name
        if (!(钩.match?.tools || []).map(String).some(t => t === String(名) || t === String(现场.exec?.name))) return
        if (!!钩.match?.after !== !!现场.之后) return
      }
      if (时机 === 'on-content') {
        const 文 = String(现场.新话 ?? '')
        if (!(钩.match?.keywords || []).some(词 => 词 && 文.includes(String(词)))) return
      }
      们.push({ 插件, 钩, 第, 设置: { ...默认设置(插件), ...项.settings }, 来自: 项.来自, 序: 序++ })
    })
  }
  return 们.sort((a, b) => (Number(a.钩.order ?? 100) - Number(b.钩.order ?? 100)) || a.序 - b.序)
}

/** 声明里 settings 写的默认值：`{ 名: { default: 值, ... } }` 或直接 `{ 名: 值 }`。 */
export function 默认设置(插件) {
  return Object.fromEntries(Object.entries(插件.设置 || {}).map(([键, 值]) => [键, 值 && typeof 值 === 'object' && !Array.isArray(值) && 'default' in 值 ? 值.default : 值]))
}

const 轮里做过 = new Map()
/** 同一轮里同一个钩子只做一次（turn-end 的 insert 会让它再跑一步，再停时不再塞）。 */
function 这轮第一次(现场, 键) {
  const 会话 = 现场.agent?.session?.id ?? 现场.节点.编号
  const 记 = 轮里做过.get(会话) || { 轮: null, 键们: new Set() }
  if (记.轮 !== 现场.turn) { 记.轮 = 现场.turn; 记.键们 = new Set() }
  轮里做过.set(会话, 记)
  if (记.键们.has(键)) return false
  记.键们.add(键)
  return true
}

/**
 * 跑这个时刻的钩子。`现场`：{ 根, 节点:{编号,类型,…}, 上面们, agent, turn, step, messages, exec, result, 之后, 新话, 这一步 }。
 * `运行时`：{ 开影子, api, 喊 }（api 原样交给代码插件）。
 */
export async function 跑钩子(时机, 现场, 运行时, 选项 = {}) {
  const 果 = { 追加: [], 话们: [], 拒绝: false, 引导: [], 不许: null, 补充: [] }
  现场.这一步 ||= {}
  for (const 一个 of 要跑的(时机, 现场, 选项)) {
    const { 插件, 钩, 设置 } = 一个
    if (钩.run !== undefined) {
      const 模块 = await 载代码(插件)
      const 做 = 模块?.hooks?.[钩.run]
      if (typeof 做 !== 'function') { 运行时.喊?.(`${插件.名} 的代码里没有 hooks.${钩.run}`); continue }
      let 回
      try {
        回 = await 做({ ...现场, 时机, 插件, 设置, 文字: 文件 => 钩子文字(插件, 文件), api: 运行时.api })
      } catch (e) { 运行时.喊?.(`${插件.名} 的 ${钩.run} 出错`, e); continue }
      if (!回) continue
      果.追加.push(...文们(回.insert))
      if (Array.isArray(回.messages)) 果.话们.push(...回.messages)
      果.引导.push(...文们(回.steer))
      果.补充.push(...文们(回.context))
      if (回.deny) 果.不许 = String(回.deny)
      if (回.reject) { 果.拒绝 = true; break }
      if (回.stop || 回.deny || 回.steer) break
      continue
    }
    const 插法 = 钩.how ?? 'insert'
    if (插法 === 'mount') continue
    if (插法 === 'shadow') {
      if (时机 === 'turn-end') 运行时.开影子?.({ ...现场, 插件, 钩, 设置, 文: 钩子文字(插件, 钩.text) })
      continue
    }
    const 文 = 钩子文字(插件, 钩.text)
    if (!文) continue
    if (时机 === 'turn-end') { if (这轮第一次(现场, `${插件.名}#${一个.第}`)) { 果.引导.push(文); break } continue }
    if (时机 === 'on-tool') 果.补充.push(文)
    else 果.追加.push(文)
  }
  return 果
}

/** 节点开会话时要挂上的技能（how: mount）：[{ name, description, content }]。 */
export function 挂着的(现场, 选项 = {}) {
  const 们 = []
  for (const 时机 of ['start', 'turn-start', 'step']) {
    for (const { 插件, 钩 } of 要跑的(时机, 现场, 选项)) {
      if ((钩.how ?? 'insert') !== 'mount') continue
      们.push({ name: `${插件.名}`, description: 插件.一句, content: 钩子文字(插件, 钩.text) })
    }
  }
  return 们
}
