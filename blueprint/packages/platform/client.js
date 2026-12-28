window.__ModuleLoader__.load({
  id: "@blueprint/platform",
  factory: (require) => {
    const React = require("react");
    const h = React.createElement;

/* 界面语言（2026-10-19）：用户看得见的文字跟着 dsh 的中英切换（Settings → General → Language）。

   中文原句就是键：译('删除') 在中文下原样返回；英文下查各包登记的英文表，查不到照中文显示。
   占位写 {name}，名字只用英文字母、数字、下划线（和 dsh 的 t 同一写法）：译('节点 {n} 已从头开始', { n: 号 })。
   键必须是字面量，界面语言.test.js 靠它核对每一句都有英文。同一句意思不同时用 译境()，见下面。

   当前语言认 dsh 的 locale：layout 包 apply 时 接上语言(ctx)。没接上（旧页面、Node 测试）一律中文。
   切换时通知 订语言() 的订阅者：React 组件用 use界面语言(React) 重画，命令式画的那几块自己订阅后重画。

   各包生成器经 界面语言生成.mjs 把这份去掉 export 嵌进 client.js；
   整页共用 globalThis 上同一份英文表和语言，哪个包先登记都一样。
   用 var：canvas 把它放在 client.js 顶层（渲染器也在顶层），几个顶层脚本重复声明也不冲突。 */
var 界面语言 = globalThis.__blueprint界面语言 ??= { 英文: new Map(), locale: null, 听众: new Set(), 接上数: 0, 退订: null, 上次: 'zh' }

// dsh 之外的语言包（ja 等）退到英文：Blueprint 只备中英两份。
function 当前语言() {
  const active = 界面语言.locale?.getLocale?.().active
  return active && !/^zh/i.test(active) ? 'en' : 'zh'
}

// 日期、时间、数字的格式跟着语言：toLocaleTimeString(地区(), …)。
function 地区() {
  return 当前语言() === 'en' ? 'en-US' : 'zh-CN'
}

function 填(文, 参) {
  return 参 ? 文.replace(/\{(\w+)\}/g, (原样, 名) => 名 in 参 ? String(参[名]) : 原样) : 文
}

function 译(句, 参) {
  return 填(当前语言() === 'en' ? 界面语言.英文.get(句) ?? 句 : 句, 参)
}

// 同一句中文在不同地方意思不同（「停止」是状态还是按钮）：译境('状态', '停止')。
// 英文表的键写成「状态|停止」，中文照样显示「停止」。
function 译境(境, 句, 参) {
  return 填(当前语言() === 'en' ? 界面语言.英文.get(境 + '|' + 句) ?? 句 : 句, 参)
}

function 通知() {
  const 现在 = 当前语言()
  if (现在 === 界面语言.上次) return
  界面语言.上次 = 现在
  服务端语言就绪()
  for (const fn of [...界面语言.听众]) {
    try { fn(现在) } catch (error) { console.error('Blueprint 界面语言订阅者出错：', error) }
  }
}

// 英文表晚到时（某个包后加载），已经按英文画过的地方也要重画。
function 登记英文(表) {
  for (const [中, 英] of Object.entries(表)) 界面语言.英文.set(中, 英)
  if (当前语言() === 'en') for (const fn of [...界面语言.听众]) {
    try { fn('en') } catch (error) { console.error('Blueprint 界面语言订阅者出错：', error) }
  }
}

function 订语言(fn) {
  界面语言.听众.add(fn)
  return () => { 界面语言.听众.delete(fn) }
}

// 服务端拼给界面的句子（砖上状态句、报错）跟界面同一种语言：浏览器里接上 dsh 后、每次切换时报给 Blueprint 服务端。
// 同一种语言只报一次；要先报再重读的地方 await 它。不在浏览器里（服务端、测试）什么也不做。
function 服务端语言就绪() {
  if (typeof location === 'undefined' || typeof fetch !== 'function' || !界面语言.locale) return Promise.resolve()
  const 语 = 当前语言()
  if (界面语言.报过?.语 === 语) return 界面语言.报过.承诺
  const 承诺 = fetch('/studio/api/ui-language', { method: 'POST', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ 语言: 语 }) }).then(() => {}, () => {})
  界面语言.报过 = { 语, 承诺 }
  return 承诺
}

function use界面语言(React) {
  return React.useSyncExternalStore(订语言, 当前语言, 当前语言)
}

// 同一页里各个 ctx.locale 是同一个 dsh 服务；只订一次，最后一个卸载时退订。
function 接上语言(ctx) {
  ctx.effect(() => {
    if (!ctx.locale) return () => {}
    if (界面语言.接上数++ === 0) {
      界面语言.locale = ctx.locale
      界面语言.退订 = ctx.locale.subscribe(通知)
      通知()
      服务端语言就绪()
    }
    return () => {
      if (--界面语言.接上数 > 0) return
      界面语言.退订?.()
      界面语言.退订 = null
      界面语言.locale = null
      通知()
    }
  }, 'blueprint: 界面语言')
}

const 节点标志们 = new Map([["普通","data:image/svg+xml;base64,PHN2ZyBoZWlnaHQ9IjFlbSIgc3R5bGU9ImZsZXg6bm9uZTtsaW5lLWhlaWdodDoxIiB2aWV3Qm94PSIwIDAgMjQgMjQiIHdpZHRoPSIxZW0iIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHRpdGxlPkRlZXBTZWVrPC90aXRsZT48cGF0aCBkPSJNMjMuNzQ4IDQuNDgyYy0uMjU0LS4xMjQtLjM2NC4xMTMtLjUxMi4yMzQtLjA1MS4wMzktLjA5NC4wOS0uMTM3LjEzNi0uMzcyLjM5Ny0uODA2LjY1Ny0xLjM3My42MjYtLjgyOS0uMDQ2LTEuNTM3LjIxNC0yLjE2My44NDgtLjEzMy0uNzgyLS41NzUtMS4yNDgtMS4yNDctMS41NDgtLjM1Mi0uMTU2LS43MDgtLjMxMS0uOTU1LS42NS0uMTcyLS4yNDEtLjIxOS0uNTEtLjMwNS0uNzc0LS4wNTUtLjE2LS4xMS0uMzIzLS4yOTMtLjM1LS4yLS4wMzEtLjI3OC4xMzYtLjM1Ni4yNzYtLjMxMy41NzItLjQzNCAxLjIwMi0uNDIyIDEuODQuMDI3IDEuNDM2LjYzMyAyLjU4IDEuODM4IDMuMzkzLjEzNy4wOTMuMTcyLjE4Ny4xMjkuMzIzLS4wODIuMjgtLjE4LjU1Mi0uMjY2LjgzMy0uMDU1LjE3OS0uMTM3LjIxNy0uMzI5LjE0YTUuNTI2IDUuNTI2IDAgMDEtMS43MzYtMS4xOGMtLjg1Ny0uODI4LTEuNjMxLTEuNzQyLTIuNTk3LTIuNDU4YTExLjM2NSAxMS4zNjUgMCAwMC0uNjg5LS40NzFjLS45ODUtLjk1Ny4xMy0xLjc0My4zODgtMS44MzYuMjctLjA5OC4wOTMtLjQzMi0uNzc5LS40MjgtLjg3Mi4wMDQtMS42Ny4yOTUtMi42ODcuNjg0YTMuMDU1IDMuMDU1IDAgMDEtLjQ2NS4xMzcgOS41OTcgOS41OTcgMCAwMC0yLjg4My0uMTAyYy0xLjg4NS4yMS0zLjM5IDEuMTAyLTQuNDk3IDIuNjIzQy4wODIgOC42MDYtLjIzMSAxMC42ODQuMTUyIDEyLjg1Yy40MDMgMi4yODQgMS41NjkgNC4xNzUgMy4zNiA1LjY1MyAxLjg1OCAxLjUzMyAzLjk5NyAyLjI4NCA2LjQzOCAyLjE0IDEuNDgyLS4wODUgMy4xMzMtLjI4NCA0Ljk5NC0xLjg2LjQ3LjIzNC45NjIuMzI3IDEuNzguMzk3LjYzLjA1OSAxLjIzNi0uMDMgMS43MDUtLjEyOC43MzUtLjE1Ni42ODQtLjgzNy40MTktLjk2MS0yLjE1NS0xLjAwNC0xLjY4Mi0uNTk1LTIuMTEzLS45MjYgMS4wOTYtMS4yOTYgMi43NDYtMi42NDIgMy4zOTItNy4wMDMuMDUtLjM0Ny4wMDctLjU2NSAwLS44NDUtLjAwNC0uMTcuMDM1LS4yMzcuMjMtLjI1NmE0LjE3MyA0LjE3MyAwIDAwMS41NDUtLjQ3NWMxLjM5Ni0uNzYzIDEuOTYtMi4wMTUgMi4wOTMtMy41MTcuMDItLjIzLS4wMDQtLjQ2Ny0uMjQ3LS41ODh6TTExLjU4MSAxOGMtMi4wODktMS42NDItMy4xMDItMi4xODMtMy41Mi0yLjE2LS4zOTIuMDI0LS4zMjEuNDcxLS4yMzUuNzYzLjA5LjI4OC4yMDcuNDg2LjM3MS43MzkuMTE0LjE2Ny4xOTIuNDE2LS4xMTMuNjAzLS42NzMuNDE2LTEuODQyLS4xNC0xLjg5Ny0uMTY3LTEuMzYxLS44MDItMi41LTEuODYtMy4zMDEtMy4zMDctLjc3NC0xLjM5My0xLjIyNC0yLjg4Ny0xLjI5OC00LjQ4Mi0uMDItLjM4Ni4wOTMtLjUyMi40NzctLjU5MmE0LjY5NiA0LjY5NiAwIDAxMS41MjktLjAzOWMyLjEzMi4zMTIgMy45NDYgMS4yNjUgNS40NjggMi43NzQuODY4Ljg2IDEuNTI1IDEuODg3IDIuMjAyIDIuODkxLjcyIDEuMDY2IDEuNDk0IDIuMDgyIDIuNDggMi45MTQuMzQ4LjI5Mi42MjUuNTE0Ljg5MS42NzctLjgwMi4wOS0yLjE0LjExLTMuMDU0LS42MTR6bTEtNi40NGEuMzA2LjMwNiAwIDAxLjQxNS0uMjg3LjMwMi4zMDIgMCAwMS4yLjI4OC4zMDYuMzA2IDAgMDEtLjMxLjMwNy4zMDMuMzAzIDAgMDEtLjMwNC0uMzA4em0zLjExIDEuNTk2Yy0uMi4wODEtLjM5OS4xNTEtLjU5LjE2YTEuMjQ1IDEuMjQ1IDAgMDEtLjc5OC0uMjU0Yy0uMjc0LS4yMy0uNDctLjM1OC0uNTUyLS43NThhMS43MyAxLjczIDAgMDEuMDE2LS41ODhjLjA3LS4zMjctLjAwOC0uNTM3LS4yMzktLjcyNy0uMTg3LS4xNTYtLjQyNi0uMTk5LS42ODgtLjE5OWEuNTU5LjU1OSAwIDAxLS4yNTQtLjA3OGMtLjExLS4wNTQtLjItLjE5LS4xMTQtLjM1OC4wMjgtLjA1NC4xNi0uMTg2LjE5Mi0uMjEuMzU2LS4yMDIuNzY3LS4xMzYgMS4xNDYuMDE2LjM1Mi4xNDQuNjE4LjQwOCAxLjAwMS43ODIuMzkxLjQ1MS40NjIuNTc2LjY4NS45MTQuMTc2LjI2NS4zMzYuNTM3LjQ0NS44NDguMDY3LjE5NS0uMDE5LjM1NC0uMjUuNDUyeiIgZmlsbD0iIzAwMCI+PC9wYXRoPjwvc3ZnPg=="],["codex","data:image/svg+xml;base64,PHN2ZyBoZWlnaHQ9IjFlbSIgc3R5bGU9ImZsZXg6bm9uZTtsaW5lLWhlaWdodDoxIiB2aWV3Qm94PSIwIDAgMjQgMjQiIHdpZHRoPSIxZW0iIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHRpdGxlPkNvZGV4PC90aXRsZT48cGF0aCBkPSJNMTkuNTAzIDBINC40OTZBNC40OTYgNC40OTYgMCAwMDAgNC40OTZ2MTUuMDA3QTQuNDk2IDQuNDk2IDAgMDA0LjQ5NiAyNGgxNS4wMDdBNC40OTYgNC40OTYgMCAwMDI0IDE5LjUwM1Y0LjQ5NkE0LjQ5NiA0LjQ5NiAwIDAwMTkuNTAzIDB6IiBmaWxsPSIjZmZmIj48L3BhdGg+PHBhdGggZD0iTTkuMDY0IDMuMzQ0YTQuNTc4IDQuNTc4IDAgMDEyLjI4NS0uMzEyYzEgLjExNSAxLjg5MS41NCAyLjY3MyAxLjI3NS4wMS4wMS4wMjQuMDE3LjAzNy4wMjFhLjA5LjA5IDAgMDAuMDQzIDAgNC41NSA0LjU1IDAgMDEzLjA0Ni4yNzVsLjA0Ny4wMjIuMTE2LjA1N2E0LjU4MSA0LjU4MSAwIDAxMi4xODggMi4zOTljLjIwOS41MS4zMTMgMS4wNDEuMzE1IDEuNTk1YTQuMjQgNC4yNCAwIDAxLS4xMzQgMS4yMjMuMTIzLjEyMyAwIDAwLjAzLjExNWMuNTk0LjYwNy45ODggMS4zMyAxLjE4MyAyLjE3LjI4OSAxLjQyNS0uMDA3IDIuNzEtLjg4NyAzLjg1NGwtLjEzNi4xNjZhNC41NDggNC41NDggMCAwMS0yLjIwMSAxLjM4OC4xMjMuMTIzIDAgMDAtLjA4MS4wNzZjLS4xOTEuNTUxLS4zODMgMS4wMjMtLjc0IDEuNDk0LS45IDEuMTg3LTIuMjIyIDEuODQ2LTMuNzExIDEuODM4LTEuMTg3LS4wMDYtMi4yMzktLjQ0LTMuMTU3LTEuMzAyYS4xMDcuMTA3IDAgMDAtLjEwNS0uMDI0Yy0uMzg4LjEyNS0uNzguMTQzLTEuMjA0LjEzOGE0LjQ0MSA0LjQ0MSAwIDAxLTEuOTQ1LS40NjYgNC41NDQgNC41NDQgMCAwMS0xLjYxLTEuMzM1Yy0uMTUyLS4yMDItLjMwMy0uMzkyLS40MTQtLjYxN2E1LjgxIDUuODEgMCAwMS0uMzctLjk2MSA0LjU4MiA0LjU4MiAwIDAxLS4wMTQtMi4yOTguMTI0LjEyNCAwIDAwLjAwNi0uMDU2LjA4NS4wODUgMCAwMC0uMDI3LS4wNDggNC40NjcgNC40NjcgMCAwMS0xLjAzNC0xLjY1MSAzLjg5NiAzLjg5NiAwIDAxLS4yNTEtMS4xOTIgNS4xODkgNS4xODkgMCAwMS4xNDEtMS42Yy4zMzctMS4xMTIuOTgyLTEuOTg1IDEuOTMzLTIuNjE4LjIxMi0uMTQxLjQxMy0uMjUxLjYwMS0uMzMuMjE1LS4wODkuNDMtLjE2NC42NDYtLjIyN2EuMDk4LjA5OCAwIDAwLjA2NS0uMDY2IDQuNTEgNC41MSAwIDAxLjgyOS0xLjYxNSA0LjUzNSA0LjUzNSAwIDAxMS44MzctMS4zODh6bTMuNDgyIDEwLjU2NWEuNjM3LjYzNyAwIDAwMCAxLjI3MmgzLjYzNmEuNjM3LjYzNyAwIDEwMC0xLjI3MmgtMy42MzZ6TTguNDYyIDkuMjNhLjYzNy42MzcgMCAwMC0xLjEwNi42MzFsMS4yNzIgMi4yMjQtMS4yNjYgMi4xMzZhLjYzNi42MzYgMCAxMDEuMDk1LjY0OWwxLjQ1NC0yLjQ1NWEuNjM2LjYzNiAwIDAwLjAwNS0uNjRMOC40NjIgOS4yM3oiIGZpbGw9InVybCgjbG9iZS1pY29ucy1jb2RleC1fUl8wXykiPjwvcGF0aD48ZGVmcz48bGluZWFyR3JhZGllbnQgZ3JhZGllbnRVbml0cz0idXNlclNwYWNlT25Vc2UiIGlkPSJsb2JlLWljb25zLWNvZGV4LV9SXzBfIiB4MT0iMTIiIHgyPSIxMiIgeTE9IjMiIHkyPSIyMSI+PHN0b3Agc3RvcC1jb2xvcj0iI0IxQTdGRiI+PC9zdG9wPjxzdG9wIG9mZnNldD0iLjUiIHN0b3AtY29sb3I9IiM3QTlERkYiPjwvc3RvcD48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMzOTQxRkYiPjwvc3RvcD48L2xpbmVhckdyYWRpZW50PjwvZGVmcz48L3N2Zz4="],["claude-code","data:image/svg+xml;base64,PHN2ZyBoZWlnaHQ9IjFlbSIgc3R5bGU9ImZsZXg6bm9uZTtsaW5lLWhlaWdodDoxIiB2aWV3Qm94PSIwIDAgMjQgMjQiIHdpZHRoPSIxZW0iIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHRpdGxlPkNsYXVkZSBDb2RlPC90aXRsZT48cGF0aCBjbGlwLXJ1bGU9ImV2ZW5vZGQiIGQ9Ik0yMC45OTggMTAuOTQ5SDI0djMuMTAyaC0zdjMuMDI4aC0xLjQ4N1YyMEgxOHYtMi45MjFoLTEuNDg3VjIwSDE1di0yLjkyMUg5VjIwSDcuNDg4di0yLjkyMUg2VjIwSDQuNDg3di0yLjkyMUgzVjE0LjA1SDBWMTAuOTVoM1Y1aDE3Ljk5OHY1Ljk0OXpNNiAxMC45NDloMS40ODhWOC4xMDJINnYyLjg0N3ptMTAuNTEgMEgxOFY4LjEwMmgtMS40OXYyLjg0N3oiIGZpbGw9IiNEOTc3NTciIGZpbGwtcnVsZT0iZXZlbm9kZCI+PC9wYXRoPjwvc3ZnPg=="],["antigravity","data:image/svg+xml;base64,PHN2ZyBoZWlnaHQ9IjFlbSIgc3R5bGU9ImZsZXg6bm9uZTtsaW5lLWhlaWdodDoxIiB2aWV3Qm94PSIwIDAgMjQgMjQiIHdpZHRoPSIxZW0iIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHRpdGxlPkFudGlncmF2aXR5PC90aXRsZT48bWFzayBoZWlnaHQ9IjIzIiBpZD0ibG9iZS1pY29ucy1hbnRpZ3Jhdml0eS0wLV9SXzBfIiBtYXNrVW5pdHM9InVzZXJTcGFjZU9uVXNlIiB3aWR0aD0iMjQiIHg9IjAiIHk9IjEiPjxwYXRoIGQ9Ik0yMS43NTEgMjIuNjA3YzEuMzQgMS4wMDUgMy4zNS4zMzUgMS41MDgtMS41MDhDMTcuNzMgMTUuNzQgMTguOTA0IDEgMTIuMDM3IDEgNS4xNyAxIDYuMzQyIDE1Ljc0LjgxNSAyMS4xYy0yLjAxIDIuMDA5LjE2NyAyLjUxMSAxLjUwNyAxLjUwNiA1LjE5Mi0zLjUxNyA0Ljg1Ny05LjcxNCA5LjcxNS05LjcxNCA0Ljg1NyAwIDQuNTIyIDYuMTk3IDkuNzE0IDkuNzE1eiIgZmlsbD0iI2ZmZiI+PC9wYXRoPjwvbWFzaz48ZyBtYXNrPSJ1cmwoI2xvYmUtaWNvbnMtYW50aWdyYXZpdHktMC1fUl8wXykiPjxnIGZpbHRlcj0idXJsKCNsb2JlLWljb25zLWFudGlncmF2aXR5LTEtX1JfMF8pIj48cGF0aCBkPSJNLTEuMDE4LTMuOTkyYy0uNDA4IDMuNTkxIDIuNjg2IDYuODkgNi45MSA3LjM3IDQuMjI1LjQ4IDcuOTgtMi4wNDMgOC4zODctNS42MzMuNDA4LTMuNTktMi42ODYtNi44OS02LjkxLTcuMzctNC4yMjUtLjQ3OS03Ljk4IDIuMDQzLTguMzg3IDUuNjMzeiIgZmlsbD0iI0ZGRTQzMiI+PC9wYXRoPjwvZz48ZyBmaWx0ZXI9InVybCgjbG9iZS1pY29ucy1hbnRpZ3Jhdml0eS0yLV9SXzBfKSI+PHBhdGggZD0iTTE1LjI2OSA3Ljc0N2MxLjA1OCA0LjU1NyA1LjY5MSA3LjM3NCAxMC4zNDggNi4yOTMgNC42NTctMS4wODIgNy41NzUtNS42NTMgNi41MTYtMTAuMjEtMS4wNTgtNC41NTYtNS42OTEtNy4zNzQtMTAuMzQ4LTYuMjkyLTQuNjU3IDEuMDgyLTcuNTc1IDUuNjUzLTYuNTE2IDEwLjIxeiIgZmlsbD0iI0ZDNDEzRCI+PC9wYXRoPjwvZz48ZyBmaWx0ZXI9InVybCgjbG9iZS1pY29ucy1hbnRpZ3Jhdml0eS0zLV9SXzBfKSI+PHBhdGggZD0iTS0xMi40NDMgMTAuODA0YzEuMzM4IDQuNzAzIDcuMzYgNy4xMSAxMy40NTMgNS4zNzggNi4wOTItMS43MzMgOS45NDctNi45NSA4LjYxLTExLjY1MkM4LjI4Mi0uMTczIDIuMjYtMi41OC0zLjgzMy0uODQ4LTkuOTI1Ljg4NC0xMy43OCA2LjEtMTIuNDQzIDEwLjgwNHoiIGZpbGw9IiMwMEI5NUMiPjwvcGF0aD48L2c+PGcgZmlsdGVyPSJ1cmwoI2xvYmUtaWNvbnMtYW50aWdyYXZpdHktNC1fUl8wXykiPjxwYXRoIGQ9Ik0tMTIuNDQzIDEwLjgwNGMxLjMzOCA0LjcwMyA3LjM2IDcuMTEgMTMuNDUzIDUuMzc4IDYuMDkyLTEuNzMzIDkuOTQ3LTYuOTUgOC42MS0xMS42NTJDOC4yODItLjE3MyAyLjI2LTIuNTgtMy44MzMtLjg0OC05LjkyNS44ODQtMTMuNzggNi4xLTEyLjQ0MyAxMC44MDR6IiBmaWxsPSIjMDBCOTVDIj48L3BhdGg+PC9nPjxnIGZpbHRlcj0idXJsKCNsb2JlLWljb25zLWFudGlncmF2aXR5LTUtX1JfMF8pIj48cGF0aCBkPSJNLTcuNjA4IDE0LjcwM2MzLjM1MiAzLjQyNCA5LjEyNiAzLjIwOCAxMi44OTYtLjQ4MyAzLjc3LTMuNjkgNC4xMDgtOS40NTkuNzU2LTEyLjg4M0MyLjY5LTIuMDg3LTMuMDgzLTEuODcxLTYuODUzIDEuODJjLTMuNzcgMy42OS00LjEwOCA5LjQ1OC0uNzU1IDEyLjg4M3oiIGZpbGw9IiMwMEI5NUMiPjwvcGF0aD48L2c+PGcgZmlsdGVyPSJ1cmwoI2xvYmUtaWNvbnMtYW50aWdyYXZpdHktNi1fUl8wXykiPjxwYXRoIGQ9Ik05LjkzMiAyNy42MTdjMS4wNCA0LjQ4MiA1LjM4NCA3LjMwMyA5LjcgNi4zIDQuMzE2LTEuMDAyIDYuOTcxLTUuNDQ4IDUuOTMtOS45My0xLjA0LTQuNDgzLTUuMzg0LTcuMzA0LTkuNy02LjMwMS00LjMxNiAxLjAwMi02Ljk3MSA1LjQ0OC01LjkzIDkuOTN6IiBmaWxsPSIjMzE4NkZGIj48L3BhdGg+PC9nPjxnIGZpbHRlcj0idXJsKCNsb2JlLWljb25zLWFudGlncmF2aXR5LTctX1JfMF8pIj48cGF0aCBkPSJNMi41NzItOC4xODVDLjM5Mi0zLjMyOSAyLjc3OCAyLjQ3MiA3LjkgNC43NzFjNS4xMjIgMi4zIDExLjA0Mi4yMjcgMTMuMjIyLTQuNjMgMi4xOC00Ljg1NS0uMjA1LTEwLjY1Ni01LjMyNy0xMi45NTUtNS4xMjItMi4zLTExLjA0Mi0uMjI3LTEzLjIyMiA0LjYzeiIgZmlsbD0iI0ZCQkMwNCI+PC9wYXRoPjwvZz48ZyBmaWx0ZXI9InVybCgjbG9iZS1pY29ucy1hbnRpZ3Jhdml0eS04LV9SXzBfKSI+PHBhdGggZD0iTS0zLjI2NyAzOC42ODZjLTUuMjc3LTIuMDcyIDMuNzQyLTE5LjExNyA1Ljk4NC0yNC44MyAyLjI0My01LjcxMiA4LjM0LTguNjY0IDEzLjYxNi02LjU5MiA1LjI3OCAyLjA3MSAxMS41MzMgMTMuNDgyIDkuMjkgMTkuMTk1LTIuMjQyIDUuNzEzLTIzLjYxMyAxNC4yOTgtMjguODkgMTIuMjI3eiIgZmlsbD0iIzMxODZGRiI+PC9wYXRoPjwvZz48ZyBmaWx0ZXI9InVybCgjbG9iZS1pY29ucy1hbnRpZ3Jhdml0eS05LV9SXzBfKSI+PHBhdGggZD0iTTI4LjcxIDE3LjQ3MWMtMS40MTMgMS42NDktNS4xLjgwOC04LjIzNi0xLjg3OC0zLjEzNS0yLjY4Ny00LjUzMS02LjIwMS0zLjExOC03Ljg1IDEuNDEyLTEuNjQ5IDUuMS0uODA4IDguMjM1IDEuODc4czQuNTMyIDYuMiAzLjExOSA3Ljg1eiIgZmlsbD0iIzc0OUJGRiI+PC9wYXRoPjwvZz48ZyBmaWx0ZXI9InVybCgjbG9iZS1pY29ucy1hbnRpZ3Jhdml0eS0xMC1fUl8wXykiPjxwYXRoIGQ9Ik0xOC4xNjMgOS4wNzdjNS44MSAzLjkzIDEyLjUwMiA0LjE5IDE0Ljk0Ni41NzcgMi40NDMtMy42MTItLjI4Ny05LjcyNy02LjA5OC0xMy42NTgtNS44MS0zLjkzMS0xMi41MDItNC4xOS0xNC45NDYtLjU3Ny0yLjQ0MyAzLjYxMi4yODcgOS43MjcgNi4wOTggMTMuNjU4eiIgZmlsbD0iI0ZDNDEzRCI+PC9wYXRoPjwvZz48ZyBmaWx0ZXI9InVybCgjbG9iZS1pY29ucy1hbnRpZ3Jhdml0eS0xMS1fUl8wXykiPjxwYXRoIGQ9Ik0tLjkxNSAyLjY4NGMtMS40NCAzLjQ3My0uOTcgNi45NjcgMS4wNSA3LjgwNCAyLjAyLjgzNyA0LjgyNC0xLjMgNi4yNjQtNC43NzIgMS40NC0zLjQ3My45Ny02Ljk2Ny0xLjA1LTcuODA0LTIuMDItLjgzNy00LjgyNCAxLjMtNi4yNjQgNC43NzJ6IiBmaWxsPSIjRkZFRTQ4Ij48L3BhdGg+PC9nPjwvZz48ZGVmcz48ZmlsdGVyIGNvbG9yLWludGVycG9sYXRpb24tZmlsdGVycz0ic1JHQiIgZmlsdGVyVW5pdHM9InVzZXJTcGFjZU9uVXNlIiBoZWlnaHQ9IjE3LjU4NyIgaWQ9ImxvYmUtaWNvbnMtYW50aWdyYXZpdHktMS1fUl8wXyIgd2lkdGg9IjE5LjgzOCIgeD0iLTMuMjg4IiB5PSItMTEuOTE3Ij48ZmVGbG9vZCBmbG9vZC1vcGFjaXR5PSIwIiByZXN1bHQ9IkJhY2tncm91bmRJbWFnZUZpeCI+PC9mZUZsb29kPjxmZUJsZW5kIGluPSJTb3VyY2VHcmFwaGljIiBpbjI9IkJhY2tncm91bmRJbWFnZUZpeCIgcmVzdWx0PSJzaGFwZSI+PC9mZUJsZW5kPjxmZUdhdXNzaWFuQmx1ciByZXN1bHQ9ImVmZmVjdDFfZm9yZWdyb3VuZEJsdXJfOTc3XzExNSIgc3RkRGV2aWF0aW9uPSIxLjExNyI+PC9mZUdhdXNzaWFuQmx1cj48L2ZpbHRlcj48ZmlsdGVyIGNvbG9yLWludGVycG9sYXRpb24tZmlsdGVycz0ic1JHQiIgZmlsdGVyVW5pdHM9InVzZXJTcGFjZU9uVXNlIiBoZWlnaHQ9IjM4LjU2NSIgaWQ9ImxvYmUtaWNvbnMtYW50aWdyYXZpdHktMi1fUl8wXyIgd2lkdGg9IjM4LjkiIHg9IjQuMjUxIiB5PSItMTMuNDkzIj48ZmVGbG9vZCBmbG9vZC1vcGFjaXR5PSIwIiByZXN1bHQ9IkJhY2tncm91bmRJbWFnZUZpeCI+PC9mZUZsb29kPjxmZUJsZW5kIGluPSJTb3VyY2VHcmFwaGljIiBpbjI9IkJhY2tncm91bmRJbWFnZUZpeCIgcmVzdWx0PSJzaGFwZSI+PC9mZUJsZW5kPjxmZUdhdXNzaWFuQmx1ciByZXN1bHQ9ImVmZmVjdDFfZm9yZWdyb3VuZEJsdXJfOTc3XzExNSIgc3RkRGV2aWF0aW9uPSI1LjQiPjwvZmVHYXVzc2lhbkJsdXI+PC9maWx0ZXI+PGZpbHRlciBjb2xvci1pbnRlcnBvbGF0aW9uLWZpbHRlcnM9InNSR0IiIGZpbHRlclVuaXRzPSJ1c2VyU3BhY2VPblVzZSIgaGVpZ2h0PSIzNi41MTciIGlkPSJsb2JlLWljb25zLWFudGlncmF2aXR5LTMtX1JfMF8iIHdpZHRoPSI0MC45NTUiIHg9Ii0yMS44ODkiIHk9Ii0xMC41OTIiPjxmZUZsb29kIGZsb29kLW9wYWNpdHk9IjAiIHJlc3VsdD0iQmFja2dyb3VuZEltYWdlRml4Ij48L2ZlRmxvb2Q+PGZlQmxlbmQgaW49IlNvdXJjZUdyYXBoaWMiIGluMj0iQmFja2dyb3VuZEltYWdlRml4IiByZXN1bHQ9InNoYXBlIj48L2ZlQmxlbmQ+PGZlR2F1c3NpYW5CbHVyIHJlc3VsdD0iZWZmZWN0MV9mb3JlZ3JvdW5kQmx1cl85NzdfMTE1IiBzdGREZXZpYXRpb249IjQuNTkxIj48L2ZlR2F1c3NpYW5CbHVyPjwvZmlsdGVyPjxmaWx0ZXIgY29sb3ItaW50ZXJwb2xhdGlvbi1maWx0ZXJzPSJzUkdCIiBmaWx0ZXJVbml0cz0idXNlclNwYWNlT25Vc2UiIGhlaWdodD0iMzYuNTE3IiBpZD0ibG9iZS1pY29ucy1hbnRpZ3Jhdml0eS00LV9SXzBfIiB3aWR0aD0iNDAuOTU1IiB4PSItMjEuODg5IiB5PSItMTAuNTkyIj48ZmVGbG9vZCBmbG9vZC1vcGFjaXR5PSIwIiByZXN1bHQ9IkJhY2tncm91bmRJbWFnZUZpeCI+PC9mZUZsb29kPjxmZUJsZW5kIGluPSJTb3VyY2VHcmFwaGljIiBpbjI9IkJhY2tncm91bmRJbWFnZUZpeCIgcmVzdWx0PSJzaGFwZSI+PC9mZUJsZW5kPjxmZUdhdXNzaWFuQmx1ciByZXN1bHQ9ImVmZmVjdDFfZm9yZWdyb3VuZEJsdXJfOTc3XzExNSIgc3RkRGV2aWF0aW9uPSI0LjU5MSI+PC9mZUdhdXNzaWFuQmx1cj48L2ZpbHRlcj48ZmlsdGVyIGNvbG9yLWludGVycG9sYXRpb24tZmlsdGVycz0ic1JHQiIgZmlsdGVyVW5pdHM9InVzZXJTcGFjZU9uVXNlIiBoZWlnaHQ9IjM2LjU5NSIgaWQ9ImxvYmUtaWNvbnMtYW50aWdyYXZpdHktNS1fUl8wXyIgd2lkdGg9IjM2LjYzMiIgeD0iLTE5LjA5OSIgeT0iLTEwLjI3OCI+PGZlRmxvb2QgZmxvb2Qtb3BhY2l0eT0iMCIgcmVzdWx0PSJCYWNrZ3JvdW5kSW1hZ2VGaXgiPjwvZmVGbG9vZD48ZmVCbGVuZCBpbj0iU291cmNlR3JhcGhpYyIgaW4yPSJCYWNrZ3JvdW5kSW1hZ2VGaXgiIHJlc3VsdD0ic2hhcGUiPjwvZmVCbGVuZD48ZmVHYXVzc2lhbkJsdXIgcmVzdWx0PSJlZmZlY3QxX2ZvcmVncm91bmRCbHVyXzk3N18xMTUiIHN0ZERldmlhdGlvbj0iNC41OTEiPjwvZmVHYXVzc2lhbkJsdXI+PC9maWx0ZXI+PGZpbHRlciBjb2xvci1pbnRlcnBvbGF0aW9uLWZpbHRlcnM9InNSR0IiIGZpbHRlclVuaXRzPSJ1c2VyU3BhY2VPblVzZSIgaGVpZ2h0PSIzNC4wODciIGlkPSJsb2JlLWljb25zLWFudGlncmF2aXR5LTYtX1JfMF8iIHdpZHRoPSIzMy41MzMiIHg9Ii45ODEiIHk9IjguNzU4Ij48ZmVGbG9vZCBmbG9vZC1vcGFjaXR5PSIwIiByZXN1bHQ9IkJhY2tncm91bmRJbWFnZUZpeCI+PC9mZUZsb29kPjxmZUJsZW5kIGluPSJTb3VyY2VHcmFwaGljIiBpbjI9IkJhY2tncm91bmRJbWFnZUZpeCIgcmVzdWx0PSJzaGFwZSI+PC9mZUJsZW5kPjxmZUdhdXNzaWFuQmx1ciByZXN1bHQ9ImVmZmVjdDFfZm9yZWdyb3VuZEJsdXJfOTc3XzExNSIgc3RkRGV2aWF0aW9uPSI0LjM2MyI+PC9mZUdhdXNzaWFuQmx1cj48L2ZpbHRlcj48ZmlsdGVyIGNvbG9yLWludGVycG9sYXRpb24tZmlsdGVycz0ic1JHQiIgZmlsdGVyVW5pdHM9InVzZXJTcGFjZU9uVXNlIiBoZWlnaHQ9IjM1LjI3NiIgaWQ9ImxvYmUtaWNvbnMtYW50aWdyYXZpdHktNy1fUl8wXyIgd2lkdGg9IjM1Ljk3OCIgeD0iLTYuMTQzIiB5PSItMjEuNjU5Ij48ZmVGbG9vZCBmbG9vZC1vcGFjaXR5PSIwIiByZXN1bHQ9IkJhY2tncm91bmRJbWFnZUZpeCI+PC9mZUZsb29kPjxmZUJsZW5kIGluPSJTb3VyY2VHcmFwaGljIiBpbjI9IkJhY2tncm91bmRJbWFnZUZpeCIgcmVzdWx0PSJzaGFwZSI+PC9mZUJsZW5kPjxmZUdhdXNzaWFuQmx1ciByZXN1bHQ9ImVmZmVjdDFfZm9yZWdyb3VuZEJsdXJfOTc3XzExNSIgc3RkRGV2aWF0aW9uPSIzLjk1NCI+PC9mZUdhdXNzaWFuQmx1cj48L2ZpbHRlcj48ZmlsdGVyIGNvbG9yLWludGVycG9sYXRpb24tZmlsdGVycz0ic1JHQiIgZmlsdGVyVW5pdHM9InVzZXJTcGFjZU9uVXNlIiBoZWlnaHQ9IjQ2LjUyMyIgaWQ9ImxvYmUtaWNvbnMtYW50aWdyYXZpdHktOC1fUl8wXyIgd2lkdGg9IjQ1LjExNCIgeD0iLTExLjk2IiB5PSItLjQ2Ij48ZmVGbG9vZCBmbG9vZC1vcGFjaXR5PSIwIiByZXN1bHQ9IkJhY2tncm91bmRJbWFnZUZpeCI+PC9mZUZsb29kPjxmZUJsZW5kIGluPSJTb3VyY2VHcmFwaGljIiBpbjI9IkJhY2tncm91bmRJbWFnZUZpeCIgcmVzdWx0PSJzaGFwZSI+PC9mZUJsZW5kPjxmZUdhdXNzaWFuQmx1ciByZXN1bHQ9ImVmZmVjdDFfZm9yZWdyb3VuZEJsdXJfOTc3XzExNSIgc3RkRGV2aWF0aW9uPSIzLjUzMSI+PC9mZUdhdXNzaWFuQmx1cj48L2ZpbHRlcj48ZmlsdGVyIGNvbG9yLWludGVycG9sYXRpb24tZmlsdGVycz0ic1JHQiIgZmlsdGVyVW5pdHM9InVzZXJTcGFjZU9uVXNlIiBoZWlnaHQ9IjI0LjA1NCIgaWQ9ImxvYmUtaWNvbnMtYW50aWdyYXZpdHktOS1fUl8wXyIgd2lkdGg9IjI1LjA5NCIgeD0iMTAuNDg1IiB5PSIuNTgiPjxmZUZsb29kIGZsb29kLW9wYWNpdHk9IjAiIHJlc3VsdD0iQmFja2dyb3VuZEltYWdlRml4Ij48L2ZlRmxvb2Q+PGZlQmxlbmQgaW49IlNvdXJjZUdyYXBoaWMiIGluMj0iQmFja2dyb3VuZEltYWdlRml4IiByZXN1bHQ9InNoYXBlIj48L2ZlQmxlbmQ+PGZlR2F1c3NpYW5CbHVyIHJlc3VsdD0iZWZmZWN0MV9mb3JlZ3JvdW5kQmx1cl85NzdfMTE1IiBzdGREZXZpYXRpb249IjMuMTU5Ij48L2ZlR2F1c3NpYW5CbHVyPjwvZmlsdGVyPjxmaWx0ZXIgY29sb3ItaW50ZXJwb2xhdGlvbi1maWx0ZXJzPSJzUkdCIiBmaWx0ZXJVbml0cz0idXNlclNwYWNlT25Vc2UiIGhlaWdodD0iMzAuMDA3IiBpZD0ibG9iZS1pY29ucy1hbnRpZ3Jhdml0eS0xMC1fUl8wXyIgd2lkdGg9IjMzLjUwOCIgeD0iNS44MzMiIHk9Ii0xMi40NjciPjxmZUZsb29kIGZsb29kLW9wYWNpdHk9IjAiIHJlc3VsdD0iQmFja2dyb3VuZEltYWdlRml4Ij48L2ZlRmxvb2Q+PGZlQmxlbmQgaW49IlNvdXJjZUdyYXBoaWMiIGluMj0iQmFja2dyb3VuZEltYWdlRml4IiByZXN1bHQ9InNoYXBlIj48L2ZlQmxlbmQ+PGZlR2F1c3NpYW5CbHVyIHJlc3VsdD0iZWZmZWN0MV9mb3JlZ3JvdW5kQmx1cl85NzdfMTE1IiBzdGREZXZpYXRpb249IjIuNjY5Ij48L2ZlR2F1c3NpYW5CbHVyPjwvZmlsdGVyPjxmaWx0ZXIgY29sb3ItaW50ZXJwb2xhdGlvbi1maWx0ZXJzPSJzUkdCIiBmaWx0ZXJVbml0cz0idXNlclNwYWNlT25Vc2UiIGhlaWdodD0iMjYuMTUxIiBpZD0ibG9iZS1pY29ucy1hbnRpZ3Jhdml0eS0xMS1fUl8wXyIgd2lkdGg9IjIyLjE5NCIgeD0iLTguMzU1IiB5PSItOC44NzYiPjxmZUZsb29kIGZsb29kLW9wYWNpdHk9IjAiIHJlc3VsdD0iQmFja2dyb3VuZEltYWdlRml4Ij48L2ZlRmxvb2Q+PGZlQmxlbmQgaW49IlNvdXJjZUdyYXBoaWMiIGluMj0iQmFja2dyb3VuZEltYWdlRml4IiByZXN1bHQ9InNoYXBlIj48L2ZlQmxlbmQ+PGZlR2F1c3NpYW5CbHVyIHJlc3VsdD0iZWZmZWN0MV9mb3JlZ3JvdW5kQmx1cl85NzdfMTE1IiBzdGREZXZpYXRpb249IjMuMzAzIj48L2ZlR2F1c3NpYW5CbHVyPjwvZmlsdGVyPjwvZGVmcz48L3N2Zz4="],["pi","data:image/svg+xml;base64,PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiPz4KPHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjE2NS4yOSAxNjUuMjkgNDY5LjQzIDQ2OS40MyI+CiAgPHBhdGggZmlsbD0iI0YwOTA4MiIgZD0iTTE2NS4yOSAxNjUuMjlINTE3LjM2VjQwMEg0MDBWMjgyLjY1SDE2NS4yOVoiLz4KICA8cGF0aCBmaWxsPSIjNEQ5QUJGIiBkPSJNMTY1LjI5IDI4Mi42NUgyODIuNjVWNDAwSDQwMFY1MTcuMzZIMjgyLjY1VjYzNC43MkgxNjUuMjlaIi8+CiAgPHBhdGggZmlsbD0iI0YxQkU1OCIgZD0iTTUxNy4zNiA0MDBINjM0LjcyVjYzNC43Mkg1MTcuMzZaIi8+Cjwvc3ZnPgo="],["kimi-code","data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjQiIGhlaWdodD0iMjUiIHZpZXdCb3g9IjAgMCAyNCAyNSIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KICA8c3R5bGU+QG1lZGlhIChwcmVmZXJzLWNvbG9yLXNjaGVtZTogZGFyayl7LmxvZ29tYXJre2ZpbGw6I2ZmZn19PC9zdHlsZT4KICA8cGF0aCBkPSJNMjEuNzIwMiAwLjkzOTk0MUMyMi45NTAyIDAuOTM5OTQxIDIzLjk1MDIgMS45Mzk5NCAyMy45NTAyIDMuMTY5OTRDMjMuOTUwMiA0LjM5OTk0IDIyLjk1MDIgNS4zOTk5NCAyMS43MjAyIDUuMzk5OTRIMTkuNzUwMkMxOS42MDAyIDUuMzk5OTQgMTkuNDkwMiA1LjI3OTk0IDE5LjQ5MDIgNS4xMzk5NFYzLjE2OTk0QzE5LjQ5MDIgMS45Mzk5NCAyMC40OTAyIDAuOTM5OTQxIDIxLjcyMDIgMC45Mzk5NDFaIiBmaWxsPSIjMTc4M0ZGIi8+CiAgPHBhdGggZD0iTTkuMzkgMTMuOTUwMUwxNy44MiA1LjU5MDEyQzE3Ljk4IDUuNDMwMTIgMTcuODkgNS4xMjAxMiAxNy42OCA1LjEyMDEySDEzLjE0QzEzLjE0IDUuMTIwMTIgMTMuMDQgNS4xNDAxMiAxMyA1LjE4MDEyTDMuOTIgMTQuMTkwMUMzLjc4IDE0LjMzMDEgMy41NyAxNC4yMTAxIDMuNTcgMTMuOTgwMVY1LjM5MDEyQzMuNTcgNS4yNDAxMiAzLjQ3IDUuMTIwMTIgMy4zNSA1LjEyMDEySDAuMjE5OTk5QzAuMDk5OTk5MyA1LjEyMDEyIDAgNS4yNDAxMiAwIDUuMzkwMTJWMjMuOTIwMUMwIDI0LjA3MDEgMC4wOTk5OTkzIDI0LjE5MDEgMC4yMTk5OTkgMjQuMTkwMUgzLjM1QzMuNDcgMjQuMTkwMSAzLjU3IDI0LjA3MDEgMy41NyAyMy45MjAxVjIwLjE0MDFDMy41NyAyMC4wNjAxIDMuNiAxOS45ODAxIDMuNjUgMTkuOTMwMUw2LjQ3IDE3LjE0MDFDNi41NCAxNy4wNzAxIDYuNjMgMTcuMDYwMSA2LjcxIDE3LjExMDFMMTQuMjQgMjIuNjUwMUMxNS40NyAyMy40ODAxIDE2Ljg1IDIzLjk5MDEgMTguMjUgMjQuMTQwMUMxOC4zNyAyNC4xNTAxIDE4LjQ4IDI0LjAzMDEgMTguNDggMjMuODcwMVYyMC4zMTAxQzE4LjQ4IDIwLjE3MDEgMTguNCAyMC4wNjAxIDE4LjI5IDIwLjA1MDFDMTcuNDcgMTkuOTIwMSAxNi42NiAxOS42MDAxIDE1Ljk0IDE5LjExMDFMOS40MiAxNC4zOTAxQzkuMjggMTQuMzAwMSA5LjI3IDE0LjA3MDEgOS4zOSAxMy45NTAxWiIgY2xhc3M9ImxvZ29tYXJrIiBmaWxsPSIjMTIxMjEyIi8+Cjwvc3ZnPgo="],["minimax-code","data:image/png;base64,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"],["grok","data:image/svg+xml;base64,PHN2ZyBmaWxsPSIjMTY4NTc4IiBmaWxsLXJ1bGU9ImV2ZW5vZGQiIGhlaWdodD0iMWVtIiBzdHlsZT0iZmxleDpub25lO2xpbmUtaGVpZ2h0OjEiIHZpZXdCb3g9IjAgMCAyNCAyNCIgd2lkdGg9IjFlbSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48dGl0bGU+R3JvazwvdGl0bGU+PHBhdGggZD0iTTkuMjcgMTUuMjlsNy45NzgtNS44OTdjLjM5MS0uMjkuOTUtLjE3NyAxLjEzNy4yNzIuOTggMi4zNjkuNTQyIDUuMjE1LTEuNDEgNy4xNjktMS45NTEgMS45NTQtNC42NjcgMi4zODItNy4xNDkgMS40MDZsLTIuNzExIDEuMjU3YzMuODg5IDIuNjYxIDguNjExIDIuMDAzIDExLjU2Mi0uOTUzIDIuMzQxLTIuMzQ0IDMuMDY2LTUuNTM5IDIuMzg4LTguNDJsLjAwNi4wMDdjLS45ODMtNC4yMzIuMjQyLTUuOTI0IDIuNzUtOS4zODMuMDYtLjA4Mi4xMi0uMTY0LjE3OS0uMjQ4bC0zLjMwMSAzLjMwNXYtLjAxTDkuMjY3IDE1LjI5Mk03LjYyMyAxNi43MjNjLTIuNzkyLTIuNjctMi4zMS02LjgwMS4wNzEtOS4xODQgMS43NjEtMS43NjMgNC42NDctMi40ODMgNy4xNjYtMS40MjVsMi43MDUtMS4yNWE3LjgwOCA3LjgwOCAwIDAwLTEuODI5LTFBOC45NzUgOC45NzUgMCAwMDUuOTg0IDUuODNjLTIuNTMzIDIuNTM2LTMuMzMgNi40MzYtMS45NjIgOS43NjQgMS4wMjIgMi40ODctLjY1MyA0LjI0Ni0yLjM0IDYuMDIyLS41OTkuNjMtMS4xOTkgMS4yNTktMS42ODIgMS45MjVsNy42Mi02LjgxNSI+PC9wYXRoPjwvc3ZnPg=="],["zcode","data:image/png;base64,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"]]);

    const 接口 = "/studio/api/platform";
    const 会话Of = node => node?.nodeSession || node?.session || "";
    const 目标Of = node => {
      const 项目 = node?.root, session = 会话Of(node);
      if (!项目 && !session) return null;
      return { ...(项目 ? { 项目 } : { session }), ...(node?.id != null ? { 编号: node.id, 单节点: "1" } : {}) };
    };
    const 能挂 = 钩 => 钩.插法 === "mount";
    const 自带技能名 = 技 => 技.名 === "divide" ? 译("Blueprint 节点分工") : 技.名;
    const 是规则 = 钩 => 钩.时机 === "start" && 钩.插法 === "insert";

    async function 平台请求(查询, 动作, signal) {
      const url = 动作 ? 接口 : 接口 + "?" + new URLSearchParams(查询);
      const response = await fetch(url, { method: 动作 ? "POST" : "GET", credentials: "same-origin", cache: "no-store", signal,
        ...(动作 ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...查询, ...动作 }) } : {}) });
      const data = await response.json().catch(() => null);
      if (!data) throw new Error(译("这一页的服务还没加载，重启 Blueprint 后再打开"));
      if (!data.ok) throw new Error(data.message || 译("操作失败"));
      return data.value;
    }

    function use平台(目标, active, 写插槽) {
      use界面语言(React);
      const [value, setValue] = React.useState(null);
      const [错, set错] = React.useState("");
      const [忙, set忙] = React.useState(false);
      const 读请求 = React.useRef(null);
      const 正在改 = React.useRef(false);
      React.useEffect(() => {
        if (!active || !目标) return;
        const 读 = async () => {
          if (正在改.current || 读请求.current) return;
          const 请求 = new AbortController();
          读请求.current = 请求;
          try {
            const v = await 平台请求(目标, null, 请求.signal);
            if (!请求.signal.aborted) { setValue(v); set错(""); }
          } catch (e) {
            if (!请求.signal.aborted) set错(e.message);
          } finally {
            if (读请求.current === 请求) 读请求.current = null;
          }
        };
        void 读();
        const timer = setInterval(读, 5000);
        const 更新 = event => {
          if (!目标.项目 || event.detail?.root !== 目标.项目 || String(event.detail.id) !== String(目标.编号)) return;
          读请求.current?.abort();
          读请求.current = null;
          void 读();
        };
        window.addEventListener("blueprint-node-information-changed", 更新);
        return () => {
          clearInterval(timer);
          window.removeEventListener("blueprint-node-information-changed", 更新);
          读请求.current?.abort();
          读请求.current = null;
        };
      }, [active]);
      const 改 = async 动 => {
        if (正在改.current) return null;
        正在改.current = true;
        读请求.current?.abort();
        set忙(true);
        try {
          const 请求 = 平台请求(目标, 目标.大师 ? { 基于:value?.插槽指纹, 已有稿:value?.已有稿, ...动 } : 动);
          if (目标.大师) 写插槽?.(请求);
          const v = await 请求;
          setValue(v); set错("");
          return v;
        } catch (e) { set错(e.message); return null; }
        finally { 正在改.current = false; set忙(false); }
      };
      return [value, 错, 改, 忙];
    }

    const 空 = 文 => h("p", { className: "bpp-none" }, 文);
    const 错条 = 错 => 错 ? h("p", { className: "bpp-error", role: "alert" }, 错) : null;
    const 框 = (名, 内, key) => h("label", { className: "bpp-seg-f", key }, h("span", null, 名), 内);
    const 选框 = (值, 改, 项们, 忙 = false) => h("select", { value: 值, disabled: 忙, onChange: e => 改(e.target.value) },
      项们.map(([v, 名]) => h("option", { key: v, value: v }, 名)));

    const 编辑草稿们 = new Map();
    const 空编辑草稿 = Object.freeze({});
    const 草稿监听们 = new Set();
    const 订阅编辑草稿 = fn => { 草稿监听们.add(fn); return () => 草稿监听们.delete(fn); };
    function use编辑草稿(键, 本机 = false) {
      const 本机键 = "blueprint.slotDraft." + 键;
      React.useState(() => {
        if (本机 && !编辑草稿们.has(键)) try {
          const 值 = JSON.parse(localStorage.getItem(本机键));
          if (值 && typeof 值 === "object") 编辑草稿们.set(键, 值);
        } catch {}
        return null;
      });
      const 稿 = React.useSyncExternalStore(订阅编辑草稿, () => 编辑草稿们.get(键) || 空编辑草稿);
      const 改稿 = 文 => {
        if (Object.keys(文).length) 编辑草稿们.set(键, 文);
        else 编辑草稿们.delete(键);
        if (本机) try {
          if (编辑草稿们.has(键)) localStorage.setItem(本机键,JSON.stringify(文));
          else localStorage.removeItem(本机键);
        } catch {}
        for (const fn of 草稿监听们) fn();
      };
      const 清稿 = () => {
        if (编辑草稿们.get(键) === 稿) 改稿({});
      };
      return [稿, 改稿, 清稿];
    }

    function 设置框({ 设, 值, 改, 忙 }) {
      const 当前 = 值 ?? 设.默认, 名 = 设.说明 || 设.键;
      if (typeof 设.默认 === "boolean") return h("label", { className: "bpp-setting" },
        h("input", { type: "checkbox", checked: 当前, disabled: 忙, onChange: e => 改(e.target.checked) }), 名);
      const 列表 = Array.isArray(设.默认), 数字 = typeof 设.默认 === "number";
      return 框(名, h("input", { type: 数字 ? "number" : "text", disabled: 忙, defaultValue: 列表 ? 当前.join(", ") : 当前 ?? "",
        onBlur: e => {
          const 文 = e.target.value;
          const 新 = 列表 ? 文.split(/[，,\s]+/).filter(Boolean) : 数字 ? Number(文) : 文;
          if (JSON.stringify(新) !== JSON.stringify(当前)) void 改(新);
        } }));
    }

    function 条编辑({ 项, 边, 忙, 存, 保存名, 还原, 草稿键, 插槽指纹, active }) {
      const 新 = !项, 插 = 项?.插;
      const 原 = { 题: 插?.标题 || "",
        字们: Object.fromEntries((插?.字们 || []).map(字 => [字.文件, 字.文])) };
      const 字们 = 新 ? [边 === "skill" ? "SKILL.md" : "放什么.md"] : Object.keys(原.字们);
      const 本机节点 = 插槽指纹 != null;
      const [改动, 记改动, 清稿] = use编辑草稿(草稿键, 本机节点);
      const 手动改过 = React.useRef(false);
      const set改动 = 值 => {
        手动改过.current = true;
        const { 基于, ...字段 } = 值;
        记改动(本机节点 && Object.keys(字段).length ? { ...字段, 基于:基于 ?? 插槽指纹 } : 字段);
      };
      const 冲突 = 本机节点 && 改动.基于 != null && 改动.基于 !== 插槽指纹;
      const 稿 = { ...原, ...改动, 字们: { ...原.字们, ...改动.字们 } };
      const [正文, set正文] = React.useState(字们[0]);
      const 改 = (键, 值) => {
        const 余 = { ...改动 };
        if (值 === 原[键]) delete 余[键]; else 余[键] = 值;
        set改动(余);
      };
      const 改字 = (文件, 文) => {
        const { 字们: 旧, ...余 } = 改动;
        const 字 = { ...旧 };
        if (文 === 原.字们[文件]) delete 字[文件]; else 字[文件] = 文;
        set改动(Object.keys(字).length ? { ...余, 字们: 字 } : 余);
      };
      const 变 = JSON.stringify(稿) !== JSON.stringify(原);
      const 有文 = !字们.length || 字们.some(文件 => String(稿.字们[文件] || "").trim());
      const 可提交 = !忙 && !冲突 && 稿.题.trim() && 有文 && 变;
      const 保存 = async (自动 = false) => {
        if (!可提交) return;
        手动改过.current = false;
        const 校验 = 本机节点 ? { 基于:插槽指纹, 自动 } : {};
        if (新) {
          if (await 存({ 标题: 稿.题, 时刻: 边 === "skill" ? "mount" : "start", 文字: 稿.字们[正文], ...校验 })) 清稿();
          return;
        }
        const 动 = {};
        if (稿.题 !== 原.题) 动.标题 = 稿.题;
        const 改字 = Object.fromEntries(Object.entries(稿.字们).filter(([文件, 文]) => 文 !== 原.字们[文件]));
        if (Object.keys(改字).length) 动.字们 = 改字;
        if (await 存({ ...动, ...校验 })) 清稿();
      };
      // 新插槽在明确提交前只保留草稿。项目覆盖层沿用原有的手动保存。
      const 待写 = React.useRef(null);
      待写.current = !新 && 本机节点 && 可提交 && 手动改过.current ? () => 保存(true) : null;
      React.useEffect(() => {
        if (!本机节点 || !active) return;
        const 快捷键 = e => {
          if (e.defaultPrevented || e.isComposing || !(e.metaKey || e.ctrlKey) || e.key?.toLowerCase() !== "s" || e.altKey || e.shiftKey) return;
          e.preventDefault(); e.stopImmediatePropagation(); void 保存();
        };
        window.addEventListener("keydown",快捷键,true);
        const 计时 = 待写.current && setTimeout(() => 待写.current?.(),1200);
        return () => { clearTimeout(计时); window.removeEventListener("keydown",快捷键,true); };
      }, [本机节点, active, 改动, 忙, 冲突]);
      React.useEffect(() => {
        if (active && 本机节点) return () => { if (手动改过.current) void 待写.current?.(); };
      }, [active, 本机节点]);
      return h("form", { className: "bpp-seg-edit", onSubmit: e => { e.preventDefault(); void 保存(); } },
        冲突 && h("div", { className:"bpp-note", role:"alert" }, 译("插槽已在别处修改，本机草稿已保留"),
          h("button", {type:"button", className:"bpp-link", onClick:() => { if (window.confirm(译("丢弃这份本机草稿？"))) 清稿(); }},译("丢弃草稿"))),
        框(译("标题"), h("input", { value: 稿.题, readOnly: 忙, onChange: e => 改("题", e.target.value) })),
        字们.length > 1 ? 框(译("文件"), 选框(正文, set正文, 字们.map(文件 => [文件, 文件]))) : null,
        正文 ? 框(译("正文"), h("textarea", { className: "bpp-body", rows: 7, spellCheck: false,
          value: 稿.字们[正文] || "", readOnly: 忙, onChange: e => 改字(正文, e.target.value) })) : null,
        h("div", { className: "bpp-seg-act" },
          还原 ? h("button", { type: "button", className: "bpp-link", disabled: 忙, onClick: 还原 }, 译("恢复原版")) : null,
          h("button", { type: "submit", className: "bpp-button is-primary bpp-save", disabled: !可提交 },
            忙 ? 译("保存中…") : 保存名)));
    }

    function 当前正文({ 查询, 提取 = v => v?.文, 空提示 = 译("暂无原文") }) {
      const [文, set文] = React.useState(null), [错, set错] = React.useState("");
      React.useEffect(() => {
        const 请求 = new AbortController();
        平台请求(查询, null, 请求.signal).then(
          v => { if (!请求.signal.aborted) set文(String(提取(v) ?? "")); },
          e => { if (!请求.signal.aborted) set错(e.message); });
        return () => 请求.abort();
      }, []);
      return h("div", { className: "bpp-live" },
        错 ? 错条(错) : 文 === null ? 空(译("正在读取…")) : 文.trim() ? h("pre", { tabIndex: 0 }, 文) : 空(空提示));
    }

    function 原文({ 标题 = 译("查看原文"), children }) {
      const [打开过, set打开过] = React.useState(false);
      return h("details", { className: "bpp-raw-toggle", onToggle: e => { if (e.currentTarget.open) set打开过(true); } },
        h("summary", null, 标题),
        打开过 ? h("div", { className: "bpp-raw" }, children) : null);
    }

    function 详情({ 标题, 用途, 操作, children }) {
      return h("div", { className: "bpp-inspector" },
        h("header", { className: "bpp-inspector-head" },
          h("h2", { className: "bpp-panel-title" }, 标题),
          操作 ? h("div", { className: "bpp-inspector-actions" }, 操作) : null),
        用途 ? h("p", { className: "bpp-purpose" }, 用途) : null,
        children);
    }

    const 条按钮 = (名, 点击, { 忙 = false, 主要 = false } = {}) =>
      h("button", { type: "button", className: "bpp-button" + (主要 ? " is-primary" : ""), disabled: 忙, onClick: 点击 }, 名);

    function 技能目录({ 目标, 节, Agent名, 面板 }) {
      const [目录, set目录] = React.useState(null);
      const [失败, set失败] = React.useState(false);
      const [刷新, set刷新] = React.useState(0);
      const [搜索, set搜索] = React.useState("");
      const [选, set选] = React.useState(null);
      const 目录位置 = React.useRef(0);
      React.useLayoutEffect(() => {
        if (面板.current) 面板.current.scrollTop = 选 ? 0 : 目录位置.current;
      }, [选]);
      const 查询 = { ...目标, 节点技能: 节.编号 };
      React.useEffect(() => {
        const 请求 = new AbortController();
        set失败(false);
        set目录(null);
        平台请求(查询, null, 请求.signal).then(
          v => { if (!请求.signal.aborted) set目录(v?.范围 ? v : { 范围: "旧服务" }); },
          () => { if (!请求.signal.aborted) set失败(true); });
        return () => 请求.abort();
      }, [刷新]);
      const 标题 = 译("{agent} 技能", { agent: Agent名 });
      const 操作 = 条按钮(失败 ? 译("重试") : 译("刷新"), () => set刷新(n => n + 1), { 忙: !失败 && !目录 });
      if (失败) return h(详情, { 标题, 操作 }, 错条(译("技能目录读取失败。")));
      if (!目录) return h(详情, { 标题 }, 空(译("正在读取…")));
      if (目录.范围 === "旧服务") return h(详情, { 标题, 操作 }, 空(译("重启 Blueprint 后可查询技能目录。")));
      if (目录.范围 === "未提供") return h(详情, { 标题, 操作 }, 空(译("{agent} 当前未提供技能目录。", { agent: Agent名 })));
      const 用途 = 目录.范围 === "会话" ? 译("当前会话报告的技能") : 译("这个项目已启用的技能");
      const 显示名 = 技 => Agent名 === "DSH" ? 自带技能名(技) : 技.名;
      if (选) return h(详情, { 标题: 显示名(选), 用途: 选.说明 || 用途, 操作: 条按钮(译("返回目录"), () => set选(null)) },
        选.可读 ? h(原文, { key: 选.名 }, h(当前正文, { 查询: { ...查询, 技能原文: 选.名 } })) : null);
      const 技能们 = 目录.技能们 || [];
      const 词 = 搜索.trim().toLowerCase();
      const 可见 = 技能们.filter(技 => [显示名(技), 技.名, 技.说明].some(文 => 文.toLowerCase().includes(词)));
      return h(详情, { 标题, 用途, 操作 },
        目录.部分失败 ? 错条(译("部分技能读取失败，可刷新重试。")) : null,
        技能们.length > 6 ? h("input", { className: "bpp-filter", value: 搜索, type: "search", "aria-label": 译("搜索技能"),
          placeholder: 译("搜索技能"), onChange: e => set搜索(e.target.value) }) : null,
        可见.length ? h("div", { className: "bpp-rule-list" },
          h("ul", null, 可见.map(技 => h("li", { key: 技.名 },
            h("button", { type: "button", onClick: () => { 目录位置.current = 面板.current.scrollTop; set选(技); } },
              h("span", null, 显示名(技), 技.说明 ? h("small", null, 技.说明) : null), h("span", { "aria-hidden": true }, "›"))))))
          : 技能们.length ? 空(译("没有匹配的技能")) : !目录.部分失败 ? 空(译("暂无 Skill")) : null);
    }

    const 档名 = 模型 => {
      const 档 = 模型?.reasoningEffort || 模型?.effort;
      if (档 === "off") return 译("关闭思考");
      if (档 && 档 !== "default") return 档;
      if (模型?.档位状态 === "无档位") return 译("无思考档位");
      return 模型?.档位状态 === "未选" ? 译("请选择思考强度") : 译("思考档未记录");
    };

    const 节点状态色 = { 在做: "run", 等你: "ask", 等节点: "wait", 交了: "done", 停了: "stop" };

    function 图({ 左, 右, 节, nodeStatus, 打开信息, 中心选中 }) {
      const 根 = React.useRef(null);
      const 线 = React.useRef(null);
      const 中心 = React.useRef(null);
      React.useLayoutEffect(() => {
        const 图 = 根.current, svg = 线.current, 卡 = 中心.current;
        const Prompt列 = 图.querySelector(".bpp-graph-side");
        const 块们 = [...图.querySelectorAll("[data-wire]")];
        const 画 = () => {
          const o = 图.getBoundingClientRect(), k = 卡.getBoundingClientRect();
          const 紧凑 = k.bottom <= Prompt列.getBoundingClientRect().top;
          const 条 = 块们.map(块 => {
            const r = 块.getBoundingClientRect();
            const 左边 = 块.dataset.wire === "prompt";
            const x = (左边 ? r.right : r.left) - o.left;
            const y = r.top + r.height / 2 - o.top;
            const cx = (紧凑 ? k.left + k.width / 2 : 左边 ? k.left : k.right) - o.left;
            const cy = (紧凑 ? k.bottom : k.top + k.height / 2) - o.top;
            const 弯 = 紧凑 ? cx : (x + cx) / 2;
            return { 选: 块.classList.contains("is-selected"), d: `M${x} ${y}H${弯}V${cy}H${cx}` };
          });
          条.sort((a, b) => Number(a.选) - Number(b.选));
          svg.replaceChildren(...条.map(({ 选, d }) => {
            const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
            p.setAttribute("d", d);
            if (选) p.setAttribute("class", "is-selected");
            return p;
          }));
        };
        画();
        const resize = new ResizeObserver(画);
        resize.observe(图); resize.observe(卡);
        for (const 块 of 块们) resize.observe(块);
        return () => resize.disconnect();
      }, [左, 右]);

      const 配置 = Object.hasOwn(节, "模型显示") ? 节.模型显示 : 节.模型;
      const 记录 = !!nodeStatus && Object.hasOwn(节, "运行模型");
      const 模型 = 记录 ? 节.运行模型 : 配置;
      const 模型名 = 模型?.model || (nodeStatus ? 译("模型未记录") : 译("请选择模型"));
      const 专 = 专家页(节);
      const 类型 = 节.类型 || "普通";
      const 类型名 = 节.Agent && 节.Agent !== "dsh" ? 节.Agent : 专 ? "Agent" : 节.大师 || "Agent";
      const 标志 = 节点标志们.get(类型 === "专家" ? "普通" : 类型);
      const 状态色 = nodeStatus?.state === "等你" && nodeStatus.waitReason === "确认"
        ? "wait" : 节点状态色[nodeStatus?.state];
      return h("div", { className: "bpp-graph", ref: 根 },
        h("svg", { className: "bpp-wires", ref: 线, "aria-hidden": true }),
        h("section", { className: "bpp-graph-side", "aria-label": "Prompt" }, h("h2", { className: "bpp-graph-title" }, "Prompt"), 左),
        h(打开信息 ? "button" : "div", { className: "bpp-graph-node", ref: 中心, "data-state": 状态色,
          ...(打开信息 ? { type: "button", onClick: 打开信息, title: 译("节点信息"), "aria-pressed": 中心选中 } : {}) },
          h("span", { className: "bpp-node-tag" },
            h("span", { className: "bpp-node-kind", title: 类型名 }, 类型名), h("b", null, 专 ? 译("专家") : 节.编号),
            nodeStatus?.text ? h("span", { className: "bpp-node-status", title: nodeStatus.text }, nodeStatus.text) : null),
          h("span", { className: "bpp-node-name" }, 标志 ? h("img", { src: 标志, alt: "", width: 14, height: 14 }) : null,
            h("strong", { title: 节.名字 }, 节.名字)),
          h("span", { className: "bpp-node-model" }, h("span", { title: 译("模型") }, 模型名),
            模型?.model || 模型?.effort ? h("span", { className: "bpp-node-effort", title: 译("思考") }, 档名(模型)) : null)),
        h("section", { className: "bpp-graph-side", "aria-label": "Skill" }, h("h2", { className: "bpp-graph-title" }, "Skill"), 右));
    }

    function 分隔({ 高度, 设高度 }) {
      const 起 = React.useRef(null);
      const 调 = 值 => 设高度(Math.max(25, Math.min(74, 值)));
      return h("div", { className: "bpp-graph-split", role: "separator", tabIndex: 0, "aria-orientation": "horizontal",
        "aria-label": 译("调整上下高度"), "aria-valuemin": 25, "aria-valuemax": 74, "aria-valuenow": Math.round(高度),
        onPointerDown: e => {
          if (e.button !== 0 || !e.isPrimary) return;
          起.current = { y: e.clientY, 高度, 总高: e.currentTarget.parentElement.clientHeight };
          e.currentTarget.setPointerCapture(e.pointerId);
        },
        onPointerMove: e => { if (起.current && 起.current.总高) 调(起.current.高度 + 100 * (e.clientY - 起.current.y) / 起.current.总高); },
        onLostPointerCapture: () => { 起.current = null; },
        onKeyDown: e => {
          const 值 = { ArrowUp: 高度 - 5, ArrowDown: 高度 + 5, Home: 25, End: 74 }[e.key];
          if (值 !== undefined) { e.preventDefault(); 调(值); }
        } });
    }

    const 专家页 = 节 => String(节.编号).startsWith("master:");
    const 插件键 = (项, 边) => 边 + ":" + 项.plugin;
    const 序Of = 插 => 插.钩们.find(钩 => 钩.时机 === "start")?.顺序 ?? 100;
    function 插槽页(props) {
      const { node, 大师 = null } = props;
      const 目标 = 大师 != null ? { 大师 } : 目标Of(node);
      const [高度, 设高度] = React.useState(40);
      if (!目标) return h("div", { className: "bpp-page" }, 空(译("先在图纸上点一个节点")));
      return h(节点插槽, { ...props, 目标, 高度, 设高度, key: JSON.stringify([目标, node?.id, node?.当前版 ?? 会话Of(node)]) });
    }

    function 节点插槽({ node, active, 大师 = null, 岗位 = null, 写插槽, onOpenNodeInformation, renderDetail, focusRequest, nodeStatus, 目标, 高度, 设高度 }) {
      const [value, 错, 改, 忙] = use平台(目标, active, 写插槽);
      const [选, set选] = React.useState(() => focusRequest?.field === "name" && renderDetail ? "node:core" : "node:file");
      const [在改, set在改] = React.useState(null);
      const [状态, set状态] = React.useState("");
      const [预览中, set预览中] = React.useState(false);
      const 面板 = React.useRef(null);
      const 编辑位置 = React.useRef(0);
      const 切换排版 = next => {
        if (next === 预览中) return;
        if (next) 编辑位置.current = 面板.current.scrollTop;
        set预览中(next);
      };
      React.useLayoutEffect(() => {
        if (面板.current) 面板.current.scrollTop = 预览中 ? 0 : 编辑位置.current;
      }, [预览中]);
      const 选上 = 键 => { 编辑位置.current = 0; set预览中(false); set选(键); set在改(null); set状态(""); };
      React.useLayoutEffect(() => {
        if (focusRequest && renderDetail) 选上(focusRequest.field === "file" ? "node:file" : "node:core");
      }, [focusRequest]);
      React.useLayoutEffect(() => {
        if (面板.current) 面板.current.scrollTop = 0;
      }, [选, 在改]);
      // 节点原文先到就放在原位置。图和模型随后补齐，保留同一个编辑框、光标和输入法状态。
      const 工作区 = (图形, 详, 坏的 = []) => h("div", { className: "bpp-slots", style: { "--bpp-map-height": 高度 + "%" } },
        h("div", { className: "bpp-graph-scroll" }, 图形),
        h(分隔, { 高度, 设高度 }),
        h("section", { className: "bpp-panel", ref: 面板, "aria-label": 译("选中项的详情") },
          错条(错), 详 || 空(译("选择一个 Prompt 或 Skill")), 状态 ? h("p", { className: "bpp-note bpp-status", role: "status" }, 状态) : null,
          坏的.length ? h("details", { className: "bpp-broken" }, h("summary", null, 译("用不了的插件")),
            h("ul", null, 坏的.map(插 => h("li", { key: 插.名 || 插.夹 }, 插.标题 || 插.名 || 插.夹, " · ", 插.错们.join("；"))))) : null));
      const 节点原文 = (模型, 预览 = null) => h("div", { className: "bpp-inspector is-document" },
        renderDetail("file", 模型, { preview: 预览中, onPreview: 切换排版 }), 预览);
      if (!value && renderDetail && 选 === "node:file") return 工作区(错 ? null : 空(译("正在读取…")), 节点原文());
      if (!value) return h("div", { className: "bpp-page" }, 错条(错) || 空(译("正在读取…")));
      const 节 = 大师 != null ? value.节点们?.[0] : value.节点们.find(n =>
        node?.id != null ? String(n.编号) === String(node.id) : 会话Of(node) && n.会话 === 会话Of(node));
      if (!节) return h("div", { className: "bpp-page" }, 空(译("这个会话不是 Blueprint 的节点")));

      const 专 = 专家页(节);
      const 外部 = !!node?.外部 || !!节.Agent && 节.Agent !== "dsh";
      const 范围 = 专 ? 节.编号 : `node:${节.编号}`;
      const 目录 = new Map(value.目录.map(插 => [插.名, 插]));
      const 可用 = 插 => 插 && !插.底座 && !插.错们.length && !插.程序 && 插.钩们.some(钩 => 能挂(钩) || 是规则(钩))
        && (!插.适用 || 插.适用.includes(节.类型 ?? 节.种类));
      const 装配 = 们 => (们 || []).map(项 => ({ ...项, 插: 目录.get(项.plugin) })).filter(项 => 可用(项.插));
      const 装着 = 装配(节.插件们).sort((a, b) => 序Of(a.插) - 序Of(b.插));
      const 移除的 = 装配(节.不要们).map(项 => ({ ...项, 移除: true }));
      const 已有 = new Set([...装着, ...移除的].map(项 => 项.插.原名));
      const 现成 = [...移除的, ...value.目录.filter(插 => 插.名.startsWith("架子:") && 可用(插) && !已有.has(插.原名))
        .map(插 => ({ 插, plugin: 插.名 }))];
      const 块名 = 项 => 项.插.标题;
      const 已写技能 = new Set(装着.filter(项 => 项.插.钩们.some(能挂)).map(项 => 项.插.原名));
      const 自带 = (专 ? [] : value.自带技能们 || []).filter(技 => !已写技能.has(技.名));
      const 岗位技能 = (专 ? 岗位?.技能们 || 节.岗位技能们 || [] : 节.岗位技能们 || [])
        .filter(名 => !已写技能.has(名) && !自带.some(技 => 技.名 === 名));
      const Agent提示名 = 外部 ? 节.Agent : "DSH";
      const 自带技能 = 自带.find(技 => `builtin-skill:${技.名}` === 选);
      const 岗位技能名 = 岗位技能.find(名 => `role-skill:${名}` === 选);
      const 岗位技能说明 = value.专家们?.find(专家 => 专家.名 === 岗位技能名)?.一句;
      const 边 = 选?.split(":")[0] === "skill" || 选 === "+skill" ? "skill" : "prompt";
      const 项 = 装着.find(项 => 插件键(项, 边) === 选);
      const 草稿键 = JSON.stringify([目标.项目 || 目标.session || 目标.大师, 节.编号, 选]);
      const 保存名 = 专 ? 译("保存") : 译("保存到这个节点");
      const 完成 = (v, 技能改 = false) => {
        if (v) set状态(技能改 ? 译("已保存，重新加载会话后生效。") : 译("已保存"));
        return v;
      };
      const 改条 = (项, 动) => 改({ 动作: "改条", 插件: 项.plugin, 编号: 节.编号, 到: 范围, ...动 });
      const 存条 = async (项, 动) => {
        const v = await 改条(项, 动);
        if (v?.结果?.插件) {
          const 键 = 插件键({ plugin: v.结果.插件 }, 边);
          set选(前 => 前 === 选 ? 键 : 前);
          if (动.自动) set在改(前 => 前 === 选 ? 键 : 前);
        }
        return 完成(v, 项.插.钩们.some(能挂));
      };
      const 新写 = async 写 => {
        const v = await 改({ 动作: "新条", 编号: 节.编号, 位置: 范围, 独立提示: 边 === "prompt", ...写 });
        if (v?.结果?.插件) set选(前 => 前 === 选 ? 插件键({ plugin: v.结果.插件 }, 边) : 前);
        return 完成(v, 边 === "skill");
      };
      const 插上 = async 项 => {
        let v;
        if (!项.移除) v = await 改({ 动作: "装", 位置: 范围, 插件: 项.plugin });
        else if (项.在范围 === 范围) v = await 改({ 动作: "放回", 插件: 项.plugin, 层: 范围 });
        else v = await 改条(项, {});
        if (v) set选(前 => 前 === 选 ? 插件键({ plugin: v.结果?.插件 || 项.plugin }, 边) : 前);
        return 完成(v, 边 === "skill");
      };
      const 拿走 = async 项 => {
        const name = 块名(项);
        if (!window.confirm(专 ? 译("从这个专家移除「{name}」？", { name }) : 译("从这个节点移除「{name}」？", { name }))) return;
        const v = await 改({ 动作: "拿走", 编号: 节.编号, 插件: 项.plugin, 层: 范围 });
        if (v) set选(前 => 前 === 插件键(项, "prompt") ? (项.插.独立提示 ? "node:file" : "@blueprint-prompt")
          : 前 === 插件键(项, "skill") ? "node:file" : 前);
        return 完成(v, 项.插.钩们.some(能挂));
      };
      const 块 = (键, 名, 边, { 内置 = false, 项 = null, 标题 = 名, 分类 = false, 类型 } = {}) => {
        const on = 选 === 键;
        return h("div", { key: 键, "data-wire": 边, className: "bpp-graph-block" + (分类 ? " is-category" : "") + (内置 ? " is-builtin" : "") + (on ? " is-selected" : "") },
          h("button", { type: "button", className: "bpp-graph-pick", "aria-pressed": on, title: 标题, onClick: () => 选上(键) },
            h("span", null, 名), 类型 ? h("small", null, 类型) : null),
          项 ? h("button", { type: "button", className: "bpp-graph-cut", "aria-label": 译("移除「{name}」", { name: 名 }),
            disabled: 忙, onClick: () => void 拿走(项) }, "×") : null);
      };
      const 条块 = (项, 边) => 块(插件键(项, 边), 块名(项), 边, { 内置: 项.范围?.startsWith("builtin"), 项 });
      const 加 = (边, 名) => h("button", { key: "+" + 边, type: "button", className: "bpp-graph-add", "aria-pressed": 选 === "+" + 边,
        title: 名, "aria-label": 名, onClick: () => 选上("+" + 边) }, "+");
      const 规则们 = 装着.filter(项 => !项.插.独立提示 && 项.插.钩们.some(是规则));
      const 左 = [
        块("@agent-prompt", Agent提示名, "prompt", { 内置: true, 分类: true }),
        块("@blueprint-prompt", 译("Blueprint Prompt"), "prompt", { 分类: true }),
        块("@graph-prompt", 译("图纸信息"), "prompt", { 内置: true, 分类: true }),
        块("node:file", 译("节点 Prompt"), "prompt", { 分类: true }),
        ...装着.filter(项 => 项.插.独立提示 && 项.插.钩们.some(是规则)).map(项 => 条块(项, "prompt")),
        加("prompt", 译("添加 Prompt")),
      ];
      const 工具们 = [
        { 键: "propose_nodes", 名: 译("分工"), 提取: v => v?.description, 用途: 译("把任务拆成几个可独立进行的部分，提出新节点的分工方案，交给你确认。") },
        { 键: "pass_note", 名: 译("递纸条"), 提取: v => v?.纸条?.description, 用途: 译("向图纸上的其他节点发消息，需要时请求回复。") },
        { 键: "media_catalog", 名: 译("媒体目录"), 提取: v => v?.媒体?.目录?.description, 用途: 译("查看项目可以调用的图像、视频和音频服务。") },
        { 键: "media_call", 名: 译("生成媒体"), 提取: v => v?.媒体?.调用?.description, 用途: 译("调用已配置的媒体服务，生成项目素材。") },
      ];
      const 工具 = 工具们.find(工 => 选 === "tool:" + 工.键);
      const 目录块 = 块("@skills", 译("{agent} 技能", { agent: Agent提示名 }), "skill", { 内置: true, 分类: true });
      const 右 = 外部 ? [
        目录块,
        ...(节.共享工具 ? 工具们.map(工 => 块("tool:" + 工.键, 工.名, "skill", { 内置: true, 类型: 译("工具") }))
          : [块("@shared", 译("共享工具"), "skill", { 内置: true })]),
      ] : [
        ...自带.map(技 => 块(`builtin-skill:${技.名}`, 自带技能名(技), "skill", { 内置: true, 分类: true, 标题: 技.说明 || 自带技能名(技) })),
        ...岗位技能.map(名 => 块(`role-skill:${名}`, 名, "skill", { 内置: true })),
        ...装着.filter(项 => 项.插.钩们.some(能挂)).map(项 => 条块(项, "skill")),
        节.团队协作 ? 块("@team", 译("团队协作"), "skill", { 内置: true }) : null,
        专 ? null : 目录块,
        加("skill", 译("添加 Skill")),
      ];

      const 预览 = (键, 标题) => h(原文, { key: 键, 标题 }, h(当前正文, { 查询: { ...目标, 看: 节.编号, 块: 键 } }));
      const 项目预览 = 键 => 专 ? 空(译("在项目的节点上可查看实际收到的内容。")) : 预览(键);
      const 规则目录 = () => 选上("@blueprint-prompt");
      const 返回规则 = 条按钮(译("返回规则列表"), 规则目录);
      const 返回节点 = 条按钮(译("返回节点 Prompt"), () => 选上("node:file"));
      const 落点 = h("p", { className: "bpp-scope" },
        专 ? 译("影响所有使用此自定义节点的项目。") : 译("改动仅对这个节点生效。"));
      const 技能用途 = 译("供这个节点在处理相关任务时调用。");
      const 显示模型 = Object.hasOwn(节, "模型显示") ? 节.模型显示 : 节.模型 ?? null;
      let 详;
      if (选 === "node:file") {
        详 = renderDetail ? 节点原文(显示模型, 节.岗位可改 ? 预览("@node-prompt", 译("查看完整节点 Prompt")) : null)
          : h(详情, { 标题: 译("节点 Prompt") }, 岗位 ? h("div", { className: "bpp-seg-edit" },
            h("textarea", { className: "bpp-body", rows: 7, "aria-label": 译("岗位页"), value: 岗位.文, onChange: e => 岗位.改(e.target.value) }),
            h("div", { className: "bpp-seg-act" }, h("button", { type: "button", className: "bpp-button is-primary bpp-save",
              disabled: 岗位.忙, onClick: () => void 岗位.存() }, 岗位.忙 ? 译("保存中…") : 译("保存"))))
          : 项目预览("@node-prompt"));
      } else if (选 === "node:core" && renderDetail) {
        const 记录 = 节.运行模型;
        详 = h(详情, { 标题: 译("节点设置"), 操作: 返回节点 },
          nodeStatus ? h("div", { className: "bpp-run-model" },
            h("span", null, nodeStatus.state === "在做" ? 译("本次运行") : 译("上次运行")),
            h("strong", null, 记录?.model || 译("模型未记录")),
            记录 ? h("span", null, 档名(记录)) : null) : null,
          h("div", { className: "bpp-next-run" }, h("h3", null, 译("下次运行")), renderDetail("core", 显示模型)));
      } else if (选 === "@skills") {
        详 = h(技能目录, { 目标, 节, Agent名: Agent提示名, 面板 });
      } else if (选 === "@shared" || 工具 && !节.共享工具) {
        详 = h(详情, { 标题: 译("共享工具"), 用途: 节.共享工具 === false
          ? 译("此 Agent 的共享工具已关闭。可在 Agent 设置中开启。") : 译("重启 Blueprint 后可查询共享工具。") });
      } else if (工具) {
        详 = h(详情, { 标题: 工具.名, 用途: 工具.用途 },
          h("div", { className: "bpp-run-model" }, h("span", null, 译("已启用共享工具")), h("code", null, 工具.键)),
          h(原文, { key: 工具.键 }, h(当前正文, { 查询: { ...目标, 分工工具: "1", 编号: 节.编号 }, 提取: 工具.提取 })));
      } else if (选 === "@team") {
        详 = h(详情, { 标题: 译("团队协作"), 用途: 译("节点开工时启用 DSH 团队协作，可以创建队员、分配任务和汇总结果。") });
      } else if (选 === "@agent-prompt") {
        详 = h(详情, { 标题: Agent提示名, 操作: h("span", { className: "bpp-scope" }, 译("只读")) },
          专 ? 空(译("在项目的节点上可查看实际收到的内容。"))
            : 外部 && 节.类型 !== "codex" ? 空(译("此 Agent 未提供系统规则原文。"))
            : h("div", { className: "bpp-raw bpp-agent-text" },
              h(当前正文, { key: 选, 查询: { ...目标, 看: 节.编号, 块: 选 } })));
      } else if (选 === "@graph-prompt") {
        详 = h(详情, { 标题: 译("图纸信息"), 用途: 译("让节点了解它在图纸上的位置和协作关系。") },
          renderDetail ? renderDetail("graph", 显示模型) : null, 项目预览(选));
      } else if (选 === "@blueprint-prompt") {
        详 = renderDetail && !专 ? h("div", { className: "bpp-inspector is-document" }, renderDetail("blueprint", 显示模型))
          : h(详情, { 标题: 译("Blueprint Prompt"), 用途: 译("告诉节点如何在 Blueprint 里协作、分工和交付。") },
          规则们.length ? h("div", { className: "bpp-rule-list" },
            h("h3", null, 译("附加规则")),
            h("ul", null, 规则们.map(项 => h("li", { key: 项.plugin },
              h("button", { type: "button", onClick: () => 选上(插件键(项, "prompt")) },
                h("span", null, 块名(项)), h("span", { "aria-hidden": true }, "›")))))) : null,
          项目预览(选));
      } else if (自带技能 || 岗位技能名) {
        const 名 = 自带技能 ? 自带技能名(自带技能) : 岗位技能名;
        const 用途 = 自带技能?.名 === "divide" ? 译("把任务拆成几个可独立进行的部分，提出新节点的分工方案，交给你确认。")
          : 自带技能?.说明 || 岗位技能说明 || 技能用途;
        详 = h(详情, { 标题: 名, 用途 }, 预览(选));
      } else if (边 === "prompt" && 项?.插.独立提示) {
        详 = h(详情, { 标题: 块名(项) },
          h(条编辑, { key: 草稿键, 草稿键, 项, 边, 忙, 保存名, active, 插槽指纹: value.插槽指纹, 存: 动 => 存条(项, 动) }));
      } else if (项) {
        const 还原 = !专 && 项.范围 === 范围 && 项.盖号 ? async () => {
          const v = await 改({ 动作: "卸", 插件: 项.plugin });
          if (v) set选(前 => 前 === 选 ? 插件键({ plugin: 项.盖号 }, 边) : 前);
          完成(v, 项.插.钩们.some(能挂));
        } : null;
        const 编辑 = 在改 === 选;
        const 用途 = (项.插.一句 !== 块名(项) && 项.插.一句) ||
          (边 === "skill" ? 技能用途 : 译("在节点开场时加入 Blueprint Prompt。"));
        详 = h(详情, { 标题: 块名(项), 用途: 编辑 ? null : 用途,
          操作: 编辑 ? 条按钮(译("返回详情"), () => set在改(null), { 忙 })
            : h(React.Fragment, null, 边 === "prompt" ? 返回规则 : null,
              条按钮(边 === "skill" ? 译("编辑 Skill") : 译("编辑规则"), () => set在改(选), { 忙 }),
              边 === "prompt" ? 条按钮(译("移除"), () => void 拿走(项), { 忙 }) : null) },
          编辑 ? h(React.Fragment, null, 落点,
            h(条编辑, { key: 草稿键, 草稿键, 项, 边, 忙, 保存名, 还原, active, 插槽指纹: value.插槽指纹,
              存: async 动 => {
                const v = await 存条(项, 动);
                if (v && !动.自动) set在改(前 => 前 === 选 ? null : 前);
                return v;
              } }),
            项.插.设置?.length ? h("div", { className: "bpp-settings" }, 项.插.设置.map(设 => h(设置框, {
              key: JSON.stringify([项.plugin, 设.键, 项.settings?.[设.键]]), 设, 值: 项.settings?.[设.键], 忙,
              改: 值 => 存条(项, { 设置: { [设.键]: 值 } }),
            }))) : null)
            : h(原文, { key: 选 }, 项.插.字们.map(字 => h("figure", { key: 字.文件 },
              项.插.字们.length > 1 ? h("figcaption", null, 字.文件) : null, h("pre", { tabIndex: 0 }, 字.文)))));
      } else if (选 === "+prompt" || 选 === "+skill") {
        const 候选 = 现成.filter(项 => 边 === "skill" ? 项.插.钩们.some(能挂) : 项.插.独立提示 && 项.插.钩们.some(是规则));
        详 = h(详情, { 标题: 边 === "skill" ? 译("添加 Skill") : 译("添加 Prompt"), 操作: 边 === "skill" ? 返回节点 : null },
          落点,
          h(条编辑, { key: 草稿键, 草稿键, 边, 忙, 保存名, active, 插槽指纹: value.插槽指纹, 存: 新写 }),
          候选.length ? h("details", { className: "bpp-ready" },
            h("summary", null, 译("用现成的")),
            h("ul", null, 候选.map(项 => h("li", { key: 项.plugin }, 条按钮(块名(项), () => void 插上(项), { 忙 }))))) : null);
      }
      const 坏的 = 外部 ? [] : value.目录.filter(插 => 插.错们.length);
      return 工作区(h(图, { 左, 右, 节, nodeStatus, 中心选中: 选 === "node:core",
        打开信息: renderDetail ? () => 选上("node:core") : !专 && onOpenNodeInformation }), 详, 坏的);
    }

    const 共用 = globalThis.__blueprintShared || (globalThis.__blueprintShared = {});
    共用.节点面板 = 插槽页;
    共用.专家插槽页 = props => h(插槽页, { ...props, active: props.active !== false });
    function apply(ctx) {
      ctx.effect(() => ctx.slots.inject("blueprint.left.tab", () => ctx.slots.register({ name: "blueprint.left.tab", key: "slots" }, 插槽页)), "slots tab");
    }
    return { name: "@blueprint/platform", inject: ["slots"], apply };
  }
});

{ const tag = document.getElementById("blueprint-platform/page.css") ?? document.createElement("style"); tag.id = "blueprint-platform/page.css"; tag.textContent = ".bpp-page,\n.bpp-slots {\n  flex: 1;\n  min-height: 0;\n  background: #fff;\n  color: var(--bp-ink, #171717);\n  font: 13px/1.6 var(--bp-font-ui, system-ui, sans-serif);\n}\n.bpp-page { padding: 16px; overflow: auto; }\n.bpp-slots {\n  --bpp-border: var(--bp-line-strong, #cfcfcf);\n  --bpp-muted: var(--bp-ink-2, #626262);\n  --bpp-wire: #a8a8a8;\n  display: flex;\n  flex-direction: column;\n  overflow: hidden;\n  container: bpp / inline-size;\n}\n.bpp-slots :focus-visible {\n  outline: 2px solid var(--bp-ink, #171717);\n  outline-offset: 2px;\n}\n\n.bpp-graph-scroll {\n  flex: 0 0 var(--bpp-map-height);\n  min-height: 0;\n  overflow: auto;\n  background-color: #f6f6f6;\n  background-image:\n    linear-gradient(#17171712 1px, transparent 1px),\n    linear-gradient(90deg, #17171712 1px, transparent 1px),\n    linear-gradient(#17171709 1px, transparent 1px),\n    linear-gradient(90deg, #17171709 1px, transparent 1px);\n  background-size: 120px 120px, 120px 120px, 24px 24px, 24px 24px;\n  background-attachment: local;\n}\n.bpp-graph {\n  position: relative;\n  display: grid;\n  align-items: center;\n  grid-template-columns: minmax(0, 1fr) minmax(136px, 156px) minmax(0, 1fr);\n  column-gap: clamp(16px, 5cqi, 28px);\n  min-height: 100%;\n  box-sizing: border-box;\n  padding: 12px 16px 14px 9px;\n}\n.bpp-wires {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n  pointer-events: none;\n}\n.bpp-wires path { fill: none; stroke: var(--bpp-wire); stroke-width: 1; }\n.bpp-wires path.is-selected { stroke: var(--bp-ink, #171717); stroke-width: 2; }\n.bpp-graph-side {\n  position: relative;\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  min-width: 0;\n}\n.bpp-graph-title {\n  margin: 0 0 2px;\n  color: var(--bpp-muted);\n  font: 500 12px/18px var(--bp-font-ui, system-ui);\n}\n.bpp-graph-block, .bpp-graph-add {\n  display: flex;\n  min-width: 0;\n  min-height: 28px;\n  border: 1px solid var(--bpp-border);\n  border-radius: 0;\n  background: #fff;\n  color: inherit;\n}\n.bpp-graph-block.is-builtin { background: #ededed; }\n.bpp-graph-block:hover { border-color: var(--bp-ink, #171717); }\n.bpp-graph-block.is-selected {\n  background: var(--bp-ink, #171717);\n  border-color: var(--bp-ink, #171717);\n  color: #fff;\n}\n.bpp-graph-pick, .bpp-graph-cut {\n  border: 0;\n  padding: 0;\n  background: none;\n  color: inherit;\n  font: inherit;\n  cursor: pointer;\n}\n.bpp-graph-pick { flex: 1; min-width: 0; text-align: start; padding: 3px 9px; }\n.bpp-graph-pick > span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.bpp-graph-block.is-category .bpp-graph-pick > span { white-space: normal; overflow-wrap: anywhere; }\n.bpp-graph-cut { flex: 0 0 24px; font-size: 16px; opacity: 0; }\n.bpp-graph-block:hover .bpp-graph-cut,\n.bpp-graph-block.is-selected .bpp-graph-cut,\n.bpp-graph-cut:focus-visible { opacity: 1; }\n.bpp-graph-cut:disabled { opacity: .35; cursor: default; }\n.bpp-graph-add {\n  position: sticky;\n  bottom: 0;\n  justify-content: center;\n  align-items: center;\n  border-style: dashed;\n  border-color: var(--bpp-wire);\n  color: var(--bpp-muted);\n  font: 16px/1 var(--bp-font-ui, system-ui);\n  cursor: pointer;\n}\n.bpp-graph-add:hover, .bpp-graph-add[aria-pressed=true] {\n  border-color: var(--bp-ink, #171717);\n  border-style: solid;\n  color: var(--bp-ink, #171717);\n}\n.bpp-graph-node {\n  position: relative;\n  display: grid;\n  grid-template-columns: minmax(0, 1fr);\n  min-width: 0;\n  padding: 0;\n  border: 1px solid var(--bpp-border);\n  border-radius: 0;\n  background: var(--bp-surface, #fff);\n  color: inherit;\n  text-align: start;\n  font: inherit;\n}\nbutton.bpp-graph-node { cursor: pointer; }\n.bpp-graph-node:is(:hover, [aria-pressed=true]) { border-color: var(--bp-ink, #171717); }\n.bpp-graph-node[aria-pressed=true] { box-shadow: 0 2px 6px #0002; }\n.bpp-graph-node[data-state=run] { --bpp-status-bg: var(--st-run-rail, #8fddbd); --bpp-status-ink: var(--st-run-ink, #0b2820); }\n.bpp-graph-node[data-state=done] { --bpp-status-bg: var(--st-done-paper, #eaf4ef); --bpp-status-ink: var(--st-done-ink, #183d2d); }\n.bpp-graph-node[data-state=wait] { --bpp-status-bg: var(--st-wait-paper, #fff7e2); --bpp-status-ink: var(--st-wait-ink, #3a2600); }\n.bpp-graph-node[data-state=ask] { --bpp-status-bg: var(--st-ask-paper, #fff0e6); --bpp-status-ink: var(--st-ask-ink, #3a1400); }\n.bpp-graph-node[data-state=stop] { --bpp-status-bg: var(--st-stop-paper, #fff0ee); --bpp-status-ink: var(--st-stop-ink, #110300); }\n.bpp-node-tag, .bpp-node-name {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  min-width: 0;\n  padding-inline: 8px;\n}\n.bpp-node-tag {\n  min-height: 19px;\n  background: var(--bp-soft, #ededed);\n  color: var(--bp-secondary, #626262);\n  text-transform: uppercase;\n  font: 500 10px/15px var(--bp-font-mono, ui-monospace, monospace);\n}\n.bpp-node-tag b { color: var(--bp-ink, #171717); white-space: nowrap; }\n.bpp-node-name { min-height: 26px; border-bottom: 1px solid var(--bp-line, #dedede); }\n.bpp-node-name img { flex: none; object-fit: contain; }\n.bpp-node-name strong { font-size: 13px; line-height: 18px; font-weight: 650; }\n.bpp-node-kind, .bpp-node-status, .bpp-node-name strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.bpp-node-status {\n  flex: none;\n  max-width: 50%;\n  margin-inline-start: auto;\n  padding-inline: 3px;\n  background: var(--bpp-status-bg, transparent);\n  color: var(--bpp-status-ink, inherit);\n  font: 500 10px/14px var(--bp-font-ui, system-ui);\n  text-transform: none;\n}\n.bpp-node-model {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: baseline;\n  gap: 2px 5px;\n  min-width: 0;\n  padding: 4px 8px;\n  color: var(--bp-secondary, #626262);\n  overflow-wrap: anywhere;\n  font: 500 10px/14px var(--bp-font-mono, ui-monospace, monospace);\n}\n.bpp-node-effort { padding-inline: 4px; background: var(--bp-soft, #ededed); }\n\n.bpp-graph-split {\n  flex: 0 0 8px;\n  display: grid;\n  place-items: center;\n  box-sizing: border-box;\n  border-block: 1px solid var(--bpp-border);\n  background: #fff;\n  cursor: row-resize;\n  touch-action: none;\n}\n.bpp-graph-split::after { content: \"\"; width: 28px; border-top: 1px solid var(--bpp-muted); }\n.bpp-graph-split:hover { background: #f6f6f6; }\n.bpp-panel { flex: 1; min-height: 0; overflow: auto; padding: 0 18px 24px; scrollbar-gutter: stable; }\n.bpp-inspector {\n  display: grid;\n  gap: 14px;\n  max-width: 680px;\n  padding-top: 14px;\n  margin-inline: auto;\n}\n.bpp-panel:has(.is-document) { padding-bottom: 0; scroll-padding-top: 64px; }\n.bpp-inspector.is-document { display: flex; flex-direction: column; min-height: 100%; padding: 0; }\n.bpp-inspector-head {\n  display: flex;\n  flex-wrap: wrap;\n  justify-content: space-between;\n  align-items: center;\n  gap: 8px 12px;\n  min-height: 30px;\n  padding-bottom: 10px;\n  border-bottom: 1px solid var(--bp-line, #dedede);\n}\n.bpp-inspector-actions { display: flex; flex-wrap: wrap; gap: 6px; }\n.bpp-panel-title {\n  margin: 0;\n  overflow-wrap: anywhere;\n  font: 600 16px/1.5 var(--bp-font-ui, system-ui);\n}\n.bpp-purpose, .bpp-scope { margin: 0; color: var(--bpp-muted); overflow-wrap: anywhere; }\n.bpp-scope { font-size: 12px; }\n.bpp-seg-edit, .bpp-settings { display: grid; gap: 12px; min-width: 0; }\n.bpp-setting { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--bpp-muted); }\n.bpp-seg-f { display: grid; gap: 5px; min-width: 0; }\n.bpp-seg-f > span { color: var(--bpp-muted); font-size: 12px; }\n.bpp-filter,\n.bpp-seg-f input,\n.bpp-seg-f textarea,\n.bpp-seg-f select,\n.bpp-body {\n  box-sizing: border-box;\n  min-width: 0;\n  border: 1px solid var(--bp-control, #b8bec8);\n  border-radius: 2px;\n  padding: 6px 9px;\n  background: var(--bp-surface, #fff);\n  color: inherit;\n  font: inherit;\n}\n.bpp-seg-edit .bpp-body { width: 100%; min-height: 104px; padding: 9px 11px; resize: vertical; line-height: 1.65; }\n.bpp-seg-act { display: flex; flex-wrap: wrap; align-items: start; gap: 8px; }\n.bpp-broken summary { width: fit-content; cursor: pointer; color: var(--bpp-muted); font-size: 12px; }\n.bpp-button {\n  min-height: 28px;\n  padding: 3px 10px;\n  border: 1px solid var(--bpp-border);\n  border-radius: 2px;\n  background: #fff;\n  color: inherit;\n  font: 500 12px/1.4 var(--bp-font-ui, system-ui);\n  cursor: pointer;\n}\n.bpp-button:hover:not(:disabled) { border-color: var(--bp-ink, #171717); }\n.bpp-button.is-primary { border-color: var(--bp-ink, #171717); background: var(--bp-ink, #171717); color: #fff; }\n.bpp-button:disabled { border-color: var(--bpp-border); background: #fff; color: var(--bpp-muted); cursor: default; }\n.bpp-save { margin-left: auto; }\n.bpp-link {\n  border: 0;\n  padding: 3px 0;\n  background: none;\n  color: var(--bpp-muted);\n  font: inherit;\n  font-size: 12px;\n  text-decoration: underline;\n  text-underline-offset: 2px;\n  cursor: pointer;\n}\n.bpp-link:disabled { opacity: .45; cursor: default; }\n.bpp-note, .bpp-none { margin: 0; color: var(--bp-ink-2, #626262); font-size: 12px; }\n.bpp-rule-list h3 { margin: 0 0 5px; font: 600 12px/1.5 var(--bp-font-ui, system-ui); }\n.bpp-rule-list ul, .bpp-ready ul { list-style: none; margin: 0; padding: 0; }\n.bpp-rule-list ul { border: 1px solid var(--bp-line, #dedede); }\n.bpp-rule-list li + li { border-top: 1px solid var(--bp-line, #dedede); }\n.bpp-rule-list button {\n  display: flex;\n  justify-content: space-between;\n  gap: 8px;\n  width: 100%;\n  border: 0;\n  padding: 6px 9px;\n  background: transparent;\n  color: inherit;\n  font: inherit;\n  text-align: start;\n  overflow-wrap: anywhere;\n  cursor: pointer;\n}\n.bpp-rule-list button:hover { background: var(--bp-soft, #f1f2f3); }\n.bpp-rule-list small { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; color: var(--bpp-muted); font-size: 12px; }\n.bpp-graph-pick:has(small) { display: flex; align-items: center; justify-content: space-between; gap: 4px; }\n.bpp-graph-pick small { font-size: 10px; opacity: .75; flex: none; }\n.bpp-run-model { display: flex; flex-wrap: wrap; gap: 4px 12px; padding: 8px 10px; background: var(--bp-soft,#f1f2f3); font-size: 12px; overflow-wrap: anywhere; }\n.bpp-run-model > span { color: var(--bpp-muted); }\n.bpp-next-run h3 { font-size: 13px; margin: 0 0 8px; }\n.bpp-ready ul { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }\n.bpp-raw-toggle { border: 1px solid var(--bp-line, #dedede); }\n.bpp-raw-toggle summary, .bpp-ready summary {\n  cursor: pointer;\n  padding: 6px 9px;\n  color: var(--bpp-muted);\n  font-size: 12px;\n}\n.bpp-raw-toggle summary:hover, .bpp-ready summary:hover { color: var(--bp-ink, #171717); }\n.bpp-raw-toggle[open] summary { border-bottom: 1px solid var(--bp-line, #dedede); }\n.bpp-raw { padding: 11px; background: var(--bp-soft, #f1f2f3); }\n.bpp-raw figure, .bpp-raw pre { margin: 0; }\n.bpp-raw.bpp-agent-text { padding: 0; background: transparent; }\n.bpp-raw.bpp-agent-text pre { font: 13px/1.8 var(--bp-font-ui, system-ui); user-select: text; }\n.bpp-raw figure + figure { margin-top: 10px; }\n.bpp-raw figcaption { color: var(--bpp-muted); font: 11px/1.5 var(--bp-font-mono, ui-monospace, monospace); }\n.bpp-raw pre {\n  font: 12px/1.7 var(--bp-font-mono, ui-monospace, monospace);\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n}\n.bpp-error { margin: 0; color: #7a2e2e; font-size: 12px; }\n.bpp-panel > :is(.bpp-error, .bpp-status, .bpp-broken) { max-width: 680px; margin: 10px auto 0; }\n.bpp-broken ul { margin: 4px 0 0; padding-inline-start: 18px; }\n\n@container bpp (max-width: 399px) {\n  .bpp-graph {\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n    gap: 13px 28px;\n    grid-template-rows: auto 1fr;\n    padding-inline: 9px;\n  }\n  .bpp-graph-node {\n    grid-column: 1 / -1;\n    grid-row: 1;\n    justify-self: center;\n    width: min(156px, 100%);\n  }\n}\n@media (hover: none) {\n  .bpp-graph-cut { opacity: 1; }\n}\n"; if (!tag.isConnected) document.head.appendChild(tag); }
