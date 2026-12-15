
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
/* 节点树渲染器 —— studio.html 用。样式在 mirror.css;token 由宿主页面定义。

   语义:
     左半 = 执行树(实):当下状态,已经发生的那一半
     右半 = 镜像(虚):每一格的目标，一句话（2026-09-29 用户：「镜像表示目标」；09-15 到 09-28 是交付账）
     交差了 → 镜像**虚变实**（全图唯一会虚变实的东西）；点它读那一格的工作文档
     判「废案」→ 镜像碳线沉底

   **这一份一个字都不判断状态。** 它认的只有服务端算好的 `node.状态` 那一个字符串,
   拿它去挑一个 CSS 类。判据（七条，从上往下第一个命中为准）在服务端 `状态OF()`,
   出处是「节点状态灯」定稿 § 6。
   判据是可证伪的:**加第八个状态的时候要不要改这个文件?不要 → 骨架做对了。**

   2026-08-28 换血,删掉的四角色时代死件（服务端从来没发过那些值）:
     PLAN/GO/RISE/HOLD 身份色 · 判定合并格(badges 恒空) · 会师折叠磁块 ·
     档位标(mode) · life:'stop' 那一整支 · goal_event

   用法:
     const inst = MirrorRender({stage, wires, onSelect});
     inst.setData(T); inst.render();
     inst.select(nodeId)   // 选中态(重渲染后由宿主重新调用恢复)
     inst.nodePos(nodeId)  // {x,y} 开屏对准用
   宿主要自己排位置（Blueprint 新界面的座位图纸）就传 `排布(vis, 尺)`，见下面 opts 那一行。
*/
/* 绕路的直角线（图纸宿主给 `路: {干, 横}`）：从右边出、横到竖干、竖到那一道、横到那一块正下方、往上进它的下边。 */
function 绕路线(从, 到, 路) {
  return `M${从.x},${从.y} H${路.干} V${路.横} H${到.x} V${到.y}`;
}
/* 树上的直角线：从总节点右边出，走到竖干（`折距`），竖着到那一块的高度，再横着进它的左边。 */
function 直角线(从, 到, 折距, 圆角 = 0) {
  if (Math.abs(从.y - 到.y) < .001) return `M${从.x},${从.y} H${到.x}`;
  const 中 = 从.x + Math.min(折距, Math.max(0, 到.x - 从.x - 4));
  if (圆角 && 到.x > 从.x) {
    const 半高 = Math.abs(到.y - 从.y) / 2, 方向 = Math.sign(到.y - 从.y);
    const 出角 = Math.min(圆角, 半高, 中 - 从.x);
    const 入角 = Math.min(圆角, 半高, 到.x - 中);
    return `M${从.x},${从.y} H${中 - 出角} Q${中},${从.y} ${中},${从.y + 出角 * 方向} V${到.y - 入角 * 方向} Q${中},${到.y} ${中 + 入角},${到.y} H${到.x}`;
  }
  return `M${从.x},${从.y} H${中} V${到.y} H${到.x}`;
}

/* 竖着的直角线（自由蓝图 11-22，上一层在上、后面的在下）：从上面那张卡下边中点出，竖着下到两排正中（`折距`），横到下面那张卡的正上方，再竖着进它的上边。 */
function 竖直角线(从, 到, 折距, 圆角 = 0) {
  if (Math.abs(从.x - 到.x) < .001) return `M${从.x},${从.y} V${到.y}`;
  const 中 = 从.y + Math.min(折距, Math.max(0, 到.y - 从.y - 4));
  if (圆角 && 到.y > 从.y) {
    const 方向 = Math.sign(到.x - 从.x), 半宽 = Math.abs(到.x - 从.x) / 2;
    const 出角 = Math.min(圆角, 半宽, 中 - 从.y), 入角 = Math.min(圆角, 半宽, 到.y - 中);
    return `M${从.x},${从.y} V${中 - 出角} Q${从.x},${中} ${从.x + 出角 * 方向},${中} H${到.x - 入角 * 方向} Q${到.x},${中} ${到.x},${中 + 入角} V${到.y}`;
  }
  return `M${从.x},${从.y} V${中} H${到.x} V${到.y}`;
}

var 节点状态们 = ['gone','dead','done','idle','run','wait','ask','stop'];
var 节点带状态 = band => 节点状态们.includes(band.状态) ? band.状态 : 'idle';
var 节点状态权重 = ['gone','stop','ask','dead','run','wait','done','idle'];
function 节点砖态(bands) {
  return bands.map(节点带状态).sort((a,b) => 节点状态权重.indexOf(a) - 节点状态权重.indexOf(b))[0] || 'idle';
}

window.MirrorRender = function(opts){
  const stage = opts.stage, wires = opts.wires;
  const toolbar = opts.projectToolbar;
  const onSelect = opts.onSelect || (()=>{});
  /* 新图纸的紧凑节点；保留选项名兼容宿主，不传时沿用旧 Studio 的尺寸与 part 格。 */
  const 顶栏右签 = opts.节点样式 === '顶栏右签';
  // 新图纸取消子树折叠；未传时保留旧 Studio 的交互。
  const 子树折叠 = opts.子树折叠 !== false;
  const 节点操作态 = opts.节点操作态 || (()=>({}));
  /* 宿主提供节点附属控件：{宽, 签, 建()}。宽计入排布。 */
  const 节点侧栏 = opts.节点侧栏 || (()=>null);
  const onToggle = opts.onToggle || (()=>{});
  /* PULSE 那块词块被按了 —— 宿主页面拿去发请求（`onPulse(要开, 柜)`）。 */
  const onPulse = opts.onPulse || (()=>{});
  /* 镜像被点了 —— 宿主拿去开那一格的工作文档（`开块(位, 标题)`）。 */
  const onOpenDoc = opts.onOpenDoc || (()=>{});
  /* Stop 那条带被按了 —— 宿主去停当前项目的全部会话（`onKill()`）。带上那格字也归宿主（`killLabel()`：停着的时候写进度，平时 null）。 */
  const onKill = opts.onKill || (()=>{});
  /* 本机记忆（宿主的 `mem`，{get,set}）：分叉结折起了哪几枝，刷新还在（DESIGN_GUIDE 3.10） */
  const 记 = opts.记 || {get:()=>null, set:()=>{}};
  /* 点完结重画了 —— 宿主拿这块砖前后的位置（树坐标）去挪视野，让它在屏幕上不动（`onRefold(前, 后)`） */
  const onRefold = opts.onRefold || (()=>{});
  const killLabel = opts.killLabel || (()=>null);
  /* 宿主自己排（座位图纸，2026-10-14）：`排布(vis, 尺)` 还 `{pos:{node_id:{x,y}}, w, h}`，y 是这一行的顶。
     可选 `接点:{node_id:{execL,execR,stageTop,stageBottom}}` 覆盖连线锚点，各点为 {x,y}。
     可选 `分叉结:{node_id:{x,y,w,h}}` 把原折叠把手放到宿主外壳，节点本体不再为把手加宽。
     给了它就不画镜像、配对线和树顶那几条带（Model／Stop／Start），砖、连线照旧。 */
  const 排布 = opts.排布 || null;
  /* Start 那条带被按了 —— 宿主给这个项目里停着、还没交付的节点各发一句「继续」（`onStart(T.全启)`）。带上那格字同 Stop（`startLabel()`）。 */
  const onStart = opts.onStart || (()=>{});
  const startLabel = opts.startLabel || (()=>null);
  /* 「全局」那一行被改了 —— 宿主页面拿去发请求（`onGlobalModel({provider, model, reasoningEffort}, 会话)`，会话只用来认项目）。
     选项来自宿主的主机级模型目录（`模型目录()`，没取到时返回 null）。 */
  const onGlobalModel = opts.onGlobalModel || (()=>{});
  const 模型目录 = opts.模型目录 || (()=>null);
  /* Model 带那张菜单：一次只开一张；点别处、按 Esc 就关。带和菜单自己挡住 mousedown，所以这儿收到的都是「别处」。 */
  const 空关 = () => {};
  let 关菜单 = 空关;
  if(!toolbar){
    document.addEventListener('mousedown', () => 关菜单());
    document.addEventListener('keydown', e => { if(e.key === 'Escape') 关菜单(); });
  }

  let T = null, byId = null;
  let selected = null;
  const lastPos = {};            // node_id → {x,y} 渲染后可查(开屏对准)
  const 砖缓存 = new Map();
  let 缓存项目 = null, 上回线 = '';
  /* 图纸宿主给的"点中才画的线"（`台树.js` 的 选中线）和上一次排好的锚点：select 时照它重画，不重排。 */
  let 选线Of = null, 选锚 = {};
  let 工具栏签 = null;
  const 挪 = (el, x, y) => {
    if(el.style.left !== x+'px') el.style.left = x+'px';
    if(el.style.top !== y+'px') el.style.top = y+'px';
  };

  const 摆分叉 = (el, box) => {
    挪(el, box.x, box.y);
    el.style.width = box.w + 'px'; el.style.height = box.h + 'px';
    el.style.right = 'auto'; el.style.bottom = 'auto';
  };

  const esc = s => String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const css = s => (window.CSS&&CSS.escape)?CSS.escape(s):s;
  // 图标共用 16px 画布与 12px 呈现尺寸，按钮形状由宿主统一为正方形。
  const 节点图标 = {
    start: '<svg class="node-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M5 3.5 12 8 5 12.5Z" fill="currentColor"/></svg>',
    stop: '<svg class="node-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><rect x="4" y="4" width="8" height="8" fill="currentColor"/></svg>',
    busy: '<svg class="node-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><g fill="currentColor"><circle cx="3" cy="8" r="1"/><circle cx="8" cy="8" r="1"/><circle cx="13" cy="8" r="1"/></g></svg>',
    /* 11-14 晚：卡顶右边的扳手（插槽）和删除；11-22 加 ➕（在后面接一个节点）。 */
    add: '<svg class="node-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M8 3v10M3 8h10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg>',
    slots: '<svg class="node-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M10.6 2.2a3.4 3.4 0 0 0-3.9 4.5L2.4 11a1.3 1.3 0 0 0 1.9 1.9l4.3-4.3a3.4 3.4 0 0 0 4.5-3.9l-2 2-1.9-.5-.5-1.9Z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="miter"/></svg>',
    delete: '<svg class="node-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3 4.5h10M6.5 4.5V2.8h3v1.7M4.5 4.5l.6 8.7h5.8l.6-8.7M7 7v4M9 7v4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="square"/></svg>',
    /* 11-26：换类型（两道相反的箭头）。 */
    swap: '<svg class="node-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M2.5 5.5h10M10 3l2.5 2.5L10 8M13.5 10.5h-10M6 8l-2.5 2.5L6 13" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="square" stroke-linejoin="miter"/></svg>',
    /* 11-27：标记（一面小旗）——卡上开始钮旁边那枚开关；按亮时旗子是实心的。 */
    mark: '<svg class="node-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M4 14V2.5M4 3h8l-2 3 2 3H4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="square" stroke-linejoin="miter"/></svg>',
    marked: '<svg class="node-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M4 14V2.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="square"/><path d="M4 3h8l-2 3 2 3H4Z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="miter"/></svg>',
  };

  /* 拍子轨（`DESIGN_GUIDE.md` 3.4）：一根到底，段与段之间一道竖分隔。
     实心＝那一拍的产物已落柜。**它读的是服务端算好的 `n.拍子` 和 `n.拍分隔`**,
     几段、各几拍、分隔画在哪，这儿一个判据都不算 ——
     所以一段四拍的普通一格，跟三段的 Blueprint（blueprint 四 ＋ helm 二 ＋ 收口一），走同一段代码。
     ⚠️ **`拍分隔` 是数组**（2026-09-07 从单个数字改的）：一张卡可以有好几条缝 ——
     Blueprint 卡现在有三条。空数组＝不画。 */
  const 拍子轨 = n => '<div class="bfoot"><span class="trk">'
    + (n.拍子||[]).map((p,i) =>
        ((n.拍分隔||[]).includes(i) ? '<i class="sep"></i>' : '')
        + `<i class="pip${p.交?' on':''}" title="${esc(p.名)}"></i>`).join('')
    + '</span></div>';

  /* ── PULSE 一条带（`DESIGN_GUIDE.md` 3.8）───────────────────────────
     **一个字都不判断。** 服务端给 `T.脉搏 = {on, 秒, 柜}`，这儿拿 `on` 挑一个类
     （禁令 10 对它一视同仁）。形状是**砖的一条 part 带被切下来单用** ——
     三格 `[状态条][Pulse][ON]`，跟砖上那两条带同一套语法。

     ⚠️ **它不是节点，四样都缺**：没顶栏（没号没名字）、没底栏（没拍子轨）、
     只有 40 高、引下线是直线没箭头。**别顺手给它加号或者名字** —— 加上去
     它当场就变成树上多出来的一格，而折砖那套判据认不出它。

     ⚠️ 关着才是**重**的那一态（整块反白 ＋ 引下线断开），理由在 `mirror.css`
     那一节头上：关着＝整棵树一动不动**而且不报错**，安静必须看得见。 */
  const 脉搏块 = P => {
    const 说 = P.on ? `每 ${P.秒} 秒推一次` : '没有人会被叫醒';
    const 悬 = P.on
      ? `开着：每 ${P.秒} 秒重算一遍谁该醒，该叫的叫醒。点一下关掉。`
      : '关着：这个项目此刻没有任何自动动作。点一下打开。'
      ;
    return `<div class="npz${P.on?'':' off'}">`
      + `<div class="npulse${P.on?'':' off'}" role="button" tabindex="0"`
      + ` title="${esc(悬)}　—— 切项目、刷新、重启程序都不会改它；重启后一律回到关着">`
      + `<div class="cell rail"><i>${P.on?'■':'□'}</i></div>`
      + `<div class="cell pn">sys pulse</div>`
      + `<div class="cell st">${P.on?'ON':'OFF'}</div>`
      + `</div>`
      + `<span class="psay">${说}</span>`
      + `<i class="pdrop"></i>`
      + `</div>`;
  };

  /* ── Stop 一条带：PULSE 正下方，**跟 PULSE 同一套三格语法** `[状态条][Stop][ALL]`。
     停的是当前项目的全部节点与辅助会话；它不跟砖连线，引下线从它身后穿过去。
     状态条恒为珊瑚（＝停止那个意思），纸是白的；悬停才压上停止的底色。 */
  const 停块 = () => {
    const 字 = killLabel();
    return `<div class="nkz"><div class="nkill${字?' busy':''}" role="button" tabindex="0"`
      + ` title="${esc(译('停下当前项目的全部节点与辅助会话。输入框的「停」只停止当前对话节点'))}">`
      + `<div class="cell rail"><i>■</i></div>`
      + `<div class="cell pn">${toolbar ? esc(译('全部停止')) : 'stop all'}</div>`
      + `<div class="cell st">${esc(字 || 'NOW')}</div>`
      + `</div>`
      + `<span class="ksay">${esc(译('停止当前项目所有节点'))}</span>`
      + `</div>`;
  };

  /* ── Start 一条带：Stop 正下方，同一套三格语法 `[状态条][Start All][GO]`（2026-09-16 用户要的）。
     **与 Stop 一样只管当前项目**。2026-09-24 起 PULSE 没了，按下去只做一件事：
     给这个项目里**停着、还没交付**的节点各发一句「继续」—— 叫谁是服务端算好的（`T.全启.要叫`），这儿不判断。 */
  const 启块 = () => {
    const 字 = startLabel();
    return `<div class="nkz"><div class="nstart${字?' busy':''}" role="button" tabindex="0"`
      + ` title="${esc(译('给这个项目里停着、还没交付的节点各发一句「继续」：被你停下的、被重启切断的、出事故断掉的、没东西可等卡住的。在跑的不打扰。只管这个项目'))}">`
      + `<div class="cell rail"><i aria-hidden="true"><svg width="10" height="10" viewBox="0 0 12 12" style="display:block"><path d="M3 1.5 10 6 3 10.5Z" fill="currentColor"/></svg></i></div>`
      + `<div class="cell pn">${toolbar ? esc(译('全部启动')) : 'start all'}</div>`
      + `<div class="cell st">${esc(字 || 'GO')}</div>`
      + `</div>`
      + `<span class="ksay">${esc(译('启动当前项目所有节点'))}</span>`
      + `</div>`;
  };

  /* 原生七态与名册 gone 显示态 → CSS 类。 */
  const STATES = 节点状态们;
  const stOf = 节点带状态;
  /* **一块砖两条带、两个状态时，最外那圈边听谁的：视觉重量最重的那一条。**
     （DESIGN_GUIDE 3.3，2026-09-03 定。）带只管纸、条、字；**边只有一圈，落在砖上** ——
     两条带各画一圈就成了四个框，而它是一块砖。
     顺序＝ 3.3 那张表从重到轻，`indexOf` 小的赢。 */
  const 砖态 = n => 节点砖态(主带们(n));

  /* 镜像只认两件事：废掉 → 沉底；**交差了（服务端给的 `n.交了`）→ 虚变实**。跟卡的七态无关。 */
  const 账齐 = n => !!n.交了;
  const GCLS = n => 砖态(n)==='gone' ? ' g-gone' : 砖态(n)==='dead' ? ' g-dead' : 账齐(n) ? ' g-done' : '';
  /* 运行中的加载记号:三格波。旁边永远挂一个 ▶ 兜底
     （开了「减少动态效果」或只有后代在跑时露出来的就是它）。 */
  const RUNMARK = '<i class="ld ld-wave"><b></b><b></b><b></b></i><i class="fb">▶</i>';
  const GLYPH = {idle:'', run:'', wait:'⏸\uFE0E', ask:'?', stop:'■', done:'✓', dead:'×', gone:'×'};

  /* part 名那一格印缩写 —— **顶栏已经印了全名，带上再印一次是同一个词上下贴着**
     （2026-09-03 用户报）。表外的座位原样印；大写在 `mirror.css` 的 `capitalize`。
     ⚠️ **这个 `print` 是把 `blue|print` 截短，不是座位名**（2026-09-18 用户纠正）——
        座位 `print` 那天改叫 `plan` 了，这一行不跟着改。 */
  const 别名 = {blueprint:'print'};
  const 印 = p => 别名[p] || p || '—';

  const 顶号 = n => n.号;

  /* ---- 几何（`DESIGN_GUIDE.md` 3.6）----
     单位是格 40px，20px 是半步。一块砖 ＝ 顶栏 ＋ 1–2 条 part 带 ＋ 底栏。 */
  const U=10, CW=顶栏右签 ? 200 : 240, GW=240, HEAD=顶栏右签 ? 28 : 20, BAND=顶栏右签 ? 44 : 40, FOOT=20, RAIL=顶栏右签 ? 24 : 20, PART=顶栏右签 ? 0 : 40,
        COL_GAP=80, ROW_GAP=20, PAD=40, CENTER=240;   /* 行距 2026-09-16 从 40 收到 20：砖矮了之后 40 显得散 */
  /* PULSE 词块：**一格高、跟执行砖同宽**，压在 Blueprint 砖正上方，隔半步。
     它不是砖 —— 没有顶栏（没有号没有名字）、没有状态条那 20px 竖格、没有拍子轨、
     不连任何线。**四样都缺，所以它读不成一块砖。** 见 `DESIGN_GUIDE.md` 3.8。 */
  const PH=32, PGAP=20;          /* 2026-09-24 树顶几条带一起从 40 调到 32（用户：调小一点点） */
  const SH=32, SGAP=10;          /* Stop／Start 带：高、离上一条的缝 */
  const MH=32, MGAP=10;
  const KW=子树折叠 ? 20 : 0;                   /* 分叉结那一格的宽（贴在砖右侧，DESIGN_GUIDE 3.10） */          /* Model 带：高、离 PULSE 的缝（DESIGN_GUIDE 3.8b） */
  const PITCH = CW + COL_GAP, GPITCH = GW + 40;
  // 新图纸只为项目入口加铭牌。根节点可以由不同类型的旧记录投影出来。
  const 项目根 = n => 顶栏右签 && n.是Blueprint;
  /* 图纸上的卡（自由蓝图 11-22：只有一种卡，节点全部平级）：顶上一层写类型和编号，右边 ➕、设置、删除；第二层名字和开始／暂停；
     下面一行描述，右边写在跑／停着。11-14 到 11-21 的 Owner／Worker 两种卡、Chief of Staff 小头、企业工牌在 git 和回收站里。 */
  const 类型字 = { 普通: 'agent', 专家: 'expert', codex: 'Codex', 'claude-code': 'Claude Code' };
  /* 卡顶的类型字（和内核 节点叫法、canvas 台树.js 同一套）：agent、它那一类的名字（plan、Blender 建模……；11-30 起不写 expert）、Codex、Claude Code。 */
  // 队员（11-27 用户：「标签从 codex 改成 codex team，dsh 和 Claude code 也是一样」）：照它那一种的字后面加 team（AGENT TEAM、CODEX TEAM、CLAUDE CODE TEAM）。
  // 11-30 用户：「图上卡顶的 expert 也改」「我觉得就是节点名字，类型的名字」——自定义节点只写它那一类的名字（Blender 建模），和 spark、plan 一样。
  const 本类型字 = n => n.类型 === '专家' && n.大师 ? n.大师 : (n.类型显示 || 类型字[n.类型] || 类型字.普通);
  const 卡类型字 = n => n.队员 ? 本类型字(n) + ' team' : 本类型字(n);
  const 是树卡 = n => 顶栏右签 && !n.是Blueprint && n.种类 === 'node';
  /* 紧凑 Dock 与 Run 同宽。Dock 的双层顶栏与单带正文合计 86px，另计两道外边。树上的卡都照这个样子。 */
  const 是dock = n => 顶栏右签 && !n.是Blueprint && (n.类型 === 'dock' || 是树卡(n));
  const 根座 = n => 项目根(n) ? T?.rootSeat : null;
  /* Producer 小头的宽由图纸宿主定。 */
  const 小头宽 = () => opts.rootWidth?.() ?? 224;
  const 小头 = n => 项目根(n) && !根座(n);
  const 内容宽 = n => {
    if (项目根(n)) return 根座(n)?.width ?? 小头宽();
    return CW;
  };
  const 顶栏高 = n => 项目根(n) ? (根座(n) ? 41 : 28) : 是dock(n) ? 41 : HEAD;
  const snap = v => Math.round(v/U)*U;
  /* **带高一律 40**（2026-09-16 用户：砖太高，够宽松地放下两行就行）。
     两行正文只占 32（16 ＋ 1 ＋ 15），40 里上下各余 4 —— 双带砖一直是 40，
     已经证过不局促。**独一条 60 那一档撤了**：它让单带砖白高 20。
     于是砖只剩两档：一条带 80／60，两条带 120。
     数值那一半在 `mirror.css` 的 `.band`，两边同一个数。 */
  /* sub（新图纸 11-09）：节点用 subagent、Codex 开的帮手并进开它的卡，画成卡下面一条矮的窄条（用户：「短一截的特别窄的一条，不是和节点一个大小宽度的」），不算带。 */
  const 是sub带 = b => 顶栏右签 && b?.种类 === 'sub';
  const 主带们 = n => (n.带们||[]).filter(b => !是sub带(b));
  const sub带们 = n => (n.带们||[]).filter(是sub带);
  const SUBH = 20;
  const 挂高 = n => sub带们(n).length ? sub带们(n).length * SUBH + 1 : 0;
  const BANDH = n => 项目根(n) ? (根座(n) ? 58 : 60) : 是dock(n) ? 45 : BAND;
  const 总览状态 = () => [
    ['ask', 译('待回答')], ['stop', 译('已停止')], ['run', 译('正在运行')],
    ['wait', 译('等待中')], ['done', 译('已完成')], ['idle', 译('未启动')], ['dead', 译('废掉')],
  ];
  /* 一条带点下去进哪里：它的会话；交给外部 agent 的进它的过程页；还没开过会话的内核节点（名册登记的那块，node_id 是「登记:号」）
     也点得进——画布拿这个号去请宿主把它的对话开好（11-21 用户：「而不是一个实的可以点击的未开始的节点」）。 */
  const 带点处 = (n, b) => b.会话 || (b.外部 ? '外部:' + b.号 : String(n.node_id || '').startsWith('登记:') ? n.node_id : 是树卡(n) ? '节点:' + n.node_id : '');
  /* 卡上的状态字：名册的六个状态（没开始、在做、等你、等节点、交了、停了），等节点写在等谁。没有就空，照带上的颜色说。 */
  // 等你的时候分两种（11-25，后台给 `等你什么`）：它问了问题＝待回答；它交了东西请你看＝待确认（对话页滑到底就算看过、成交了）。没给照旧。
  const 等你字 = n => n.等你什么 === '回答' ? 译('待回答') : n.等你什么 === '确认' ? 译('待确认') : 译('等你回应');
  const 待确认 = n => n.节点状态 === '等你' && n.等你什么 === '确认';
  const 节点状态词 = (n, st) => {
    if (st === 'stop') return 译('已停止');
    if (st === 'ask') return 等你字(n);
    const s = n.节点状态;
    // 段二 2.7 五个；段五加回「等节点」：它放的一件交给了第一个节点（收件箱归它）、还没回——写等的是谁（「等 N1」，台树给 `等谁`）。
    if (s === '等节点') return n.等谁 ? 译('等 {list}', { list: n.等谁 }) : 译('等待中');
    return ({ 没开始: 译('等你指令'), 在做: 译('在做'), 等你: 等你字(n), 交了: 译('交了'), 停了: 译('停了') })[s] || '';
  };
  let 总览 = null;
  const 是全局卡 = n => 项目根(n) && 总览 !== null;
  const 状态格 = (section, label, count) =>
    `<button type="button" data-work-section="${section}"${count ? '' : ' disabled'} title="${esc(label)}"><span>${esc(label)}</span><b>${count}</b></button>`;
  const 工作格 = (work, ask) => [
    状态格('todo', 译('未开始'), work.todo.length),
    状态格('doing', 译('进行中'), work.doing.length),
    状态格('decision', 译('待决策'), ask),
    状态格('done', 译('已完成'), work.done.length),
  ].join('');
  // 新界面使用 border-box；上下各 1px 外框单独计入排布，栏位不挤压。
  const 外边 = 顶栏右签 ? 2 : 0;
  /* 执行砖高 ＝ 顶栏 ＋ 各带高度 ＋ 底栏（有拍子轨才有）。 */
  const FH = n => (n.拍子 && n.拍子.length) ? FOOT : 0;
  /* 驾驶舱（11-13）：卡上一排插件小标志（Producer 小头不画）；用户放的、还没开始的那一块，这一排末尾有「等你点开始」。 */
  const PLUGH = 22;
  const 插件字 = { steps: '段', compass: '衡', door: '门', chat: '说', eye: '看', bell: '铃', layers: '层', shield: '盾', check: '验', bookmark: '记', dot: '·' };
  /* 11-14 晚用户要撤掉组织图卡底下这一行：插槽改从卡顶的扳手进。 */
  const 有插件条 = n => !是树卡(n) && !项目根(n) && !小头(n) && !n.空位 && !!((n.插件们 && n.插件们.length) || (n.专家们 && n.专家们.length));
  const 插件条 = n => `<div class="nplugins" data-plugins="${esc(n.node_id)}" title="${esc(译('插槽'))}">`
    + (n.插件们 || []).map(p => `<span class="nplug${p.关卡 ? ' gate' : ''}${p.浅 ? ' inherited' : ''}" title="${esc([p.标题, p.关卡 ? 译('关卡') : '', p.浅 ? p.来自 : ''].filter(Boolean).join(' · '))}">${esc(插件字[p.标志] || String(p.标题 || '?').slice(0, 1))}</span>`).join('')
    + (n.专家们 || []).map(名 => `<span class="nplug expert" title="${esc(译('专家') + ' · ' + 名)}">专</span>`).join('')
    + `<button type="button" class="nplug-open" title="${esc(译('插槽'))}" aria-label="${esc(译('插槽'))}">＋</button></div>`;
  /* 11-18：卡底的「等你判」撤了，等你看的都在 Chief of Staff 下面的收件箱里（canvas 的 板.js）。 */
  const BH = n => 顶栏高(n) + (主带们(n).length * BANDH(n) || BANDH(n)) + FH(n) + 外边 + (根座(n)?.height || 0) + (有插件条(n) ? PLUGH : 0);
  /* **镜像高 ＝ 顶栏 20 ＋ 一格 40**（DESIGN_GUIDE 3.5，2026-09-29）：跟一条带的砖一样高，目标最多两行。
     行高按两边大的那个排，两边才不会撞行。 */
  const GH = () => HEAD + BAND + 外边;
  /* 行高 ＝ 两边大的那个。 */
  /* 小头比镜像矮，不再按镜像撑高：命令栏要紧贴在它下面。 */
  const 体高 = n => 小头(n) ? BH(n) : Math.max(BH(n) + 挂高(n), GH(n));
  const RH = n => 体高(n);


  function setData(data){
    T = data;
    总览 = null;
    if(opts.onLocateStatus){
      const counts = tally(T.fullTree || T);
      const groups = 总览状态().filter(([state]) => counts[state]).map(([state, label]) => [state, label, counts[state]]);
      const work = T.workGroups || null;
      // 总节点这一行讲整个系统（11-07 用户：「还需要让用户知道现在系统运行的状态如何，是都在有效运转，还是有节点出问题了，
      // 还是有很多问题有待回复，还是都做完了」）。从重到轻：出问题 > 等你回答 > 在推进 > 在等 > 做完 > 没事。
      // 待看不算等你回答（solo 下记给你回来看的，节点照常往下做）；0 号能不能接新事画在下面那条输入栏上（清单磁块）。
      const 有事 = work && (work.todo.length || work.doing.length);
      const state = counts.stop ? 'stop' : work?.decision.some(row => row.state === 'ask') || counts.ask ? 'ask'
        : counts.run ? 'run' : counts.wait ? 'wait' : counts.done && !有事 && !counts.idle ? 'done' : counts.dead && !counts.idle ? 'dead' : 'idle';
      总览 = { total: counts.总 - counts.gone, counts, groups, work, state, 有事: !!有事 };
    }
    byId = Object.fromEntries((T.nodes||[]).map(n => [n.node_id, n]));
    父 = {};
    for(const n of T.nodes||[]) for(const c of n.children||[]) 父[c] = n.node_id;
  }

  /* ── 分叉结（`DESIGN_GUIDE.md` 3.10）─────────────────────────────────
     折起的那几枝记在这台电脑上，键带项目，换项目互不串。**只存 node_id，不存任何内容。** */
  let 父 = {};
  const 折键 = () => 'blueprint.fold|' + ((T && T.project) || '');
  const 折们 = () => { if(!子树折叠) return new Set(); try{ return new Set(JSON.parse(记.get(折键()) || '[]')); }catch(_){ return new Set(); } };
  const 存折 = set => 记.set(折键(), JSON.stringify([...set]));
  const 真孩子 = n => (n.children||[]).filter(c => byId[c]);
  /* 整枝所有层级按 `砖态` 数一遍（不含它自己）—— 跟计数牌同一份判据 */
  const 数枝 = n => {
    const c = {总:0}; for(const k of STATES) c[k] = 0;
    (function walk(id){ for(const k of 真孩子(byId[id])){ c.总++; c[砖态(byId[k])]++; walk(k); } })(n.node_id);
    return c;
  };
  /* 一个会话落在哪块砖上：砖自己、它的带 */
  const 砖of = id => (T.nodes||[]).find(n => n.node_id === id
    || (n.带们||[]).some(b => b.会话 === id));

  function render(){
    if(!T) return;
    /* 布局仍按全树算；同一项目里未变的砖保留 DOM，只挪位置。家具各只有一份。 */
    if(缓存项目 !== T.project){
      for(const c of 砖缓存.values()){ c.砖.remove(); c.镜?.remove(); c.折条?.remove(); c.结?.remove(); }
      砖缓存.clear(); 缓存项目 = T.project;
    }
    const 焦砖 = document.activeElement?.closest('.nbrick')?.dataset.brick;
    const 焦侧 = 砖缓存.get(焦砖)?.侧栏;
    const 侧焦 = 焦侧?.contains(document.activeElement)
      ? {id:焦砖, index:[...焦侧.querySelectorAll('button')].indexOf(document.activeElement)} : null;
    stage.querySelectorAll('.npz,.nkz,.nmodel,.nmenu').forEach(el=>el.remove());
    if(!toolbar) 关菜单 = 空关;

    const vis = [];
    const 折 = 折们();
    /* 总 Blueprint 不折叠；忽略本机以前保存的折叠状态。 */
    for(const n of T.nodes||[]) if(n.是Blueprint) 折.delete(n.node_id);
    /* 折起的那一格照画，它底下整枝不进布局 —— 布局引擎就把它当叶子排（3.10） */
    function walk(id){
      const n = byId[id]; if(!n) return;
      vis.push(n);
      if(!折.has(id)) (n.children||[]).filter(c=>byId[c]).forEach(walk);
    }
    for (const id of T.roots || []) walk(id);
    const 工具栏在 = toolbar && opts.showProjectToolbar?.() && vis.length > 0;
    const 签 = 工具栏在 ? JSON.stringify([T.project, 当前语言(), !!T.全启, killLabel(), startLabel()]) : null;
    const 工具栏变 = toolbar && 签 !== 工具栏签;
    if(工具栏变){
      toolbar.replaceChildren();
      工具栏签 = 签;
    }
    const inVis = new Set(vis.map(n=>n.node_id));
    for(const [id,c] of 砖缓存) if(!inVis.has(id)){
      c.砖.remove(); c.镜?.remove(); c.折条?.remove(); c.结?.remove(); 砖缓存.delete(id);
    }
    for(const k in lastPos) if(!inVis.has(k)) delete lastPos[k];
    if(!vis.length){ wires.innerHTML = ''; 上回线 = ''; return; }
    const 顺序 = [...stage.children].filter(el => !el.matches('.nbrick,.ngbrick,.nfold,.nknot-host'));
    const 新砖 = [];
    const kidsOf = n => (n.children||[]).filter(c=>inVis.has(c)).map(c=>byId[c]);
    /* 职责向右、阶段接续向下；显示位置不改名册的 parent、previous。 */
    const 按号 = new Map(vis.map(n=>[String(n.号), n]));
    const 前轮 = n => n.previous && 按号.get(String(n.previous));
    const 图父 = n => 前轮(n) || byId[n.parent];
    const 图孩子 = new Map(vis.map(n=>[n.node_id, []]));
    for(const n of vis){
      const p = 图父(n);
      if(p && inVis.has(p.node_id)) 图孩子.get(p.node_id).push(n);
    }
    const 图kidsOf = n => 图孩子.get(n.node_id) || [];

    /* tidy 布局:叶子定行,父居子中(自动布局禁令四)。**一砖一行**,高度按带数算。 */
    const pos = {}; let cursor = PAD;
    const xL = c => PAD + c*PITCH;
    const place = (n, col=0) => {
      const 起 = cursor;
      const all = 图kidsOf(n);
      const nextStages = all.filter(k=>前轮(k) && k.continuationType==='stage');
      const kids = all.filter(k=>!nextStages.includes(k));
      if(!kids.length){ pos[n.node_id]={col,y:cursor}; cursor += RH(n) + ROW_GAP; }
      else {
        const ps = kids.map(k=>place(k,col+1));
        const 末 = kids[kids.length-1];
        pos[n.node_id] = {col,y: snap((ps[0].y + ps[ps.length-1].y + RH(末))/2 - RH(n)/2)};
        if(pos[n.node_id].y < 起){
          const d = 起-pos[n.node_id].y;
          const 下移 = p => { if(!pos[p.node_id]) return; pos[p.node_id].y += d; 图kidsOf(p).forEach(下移); };
          下移(n); cursor += d;
        }
        cursor = Math.max(cursor, pos[n.node_id].y + RH(n) + ROW_GAP);
      }
      // 下一阶段排在整个旧阶段分支之后、与原总节点同列。
      nextStages.forEach(k=>place(k,col));
      return pos[n.node_id];
    };
    /* 根节点也按叶子定行、父居子中，取消第一层向下摞的排列例外。 */
    const 根们 = vis.filter(n=>{ const p=图父(n); return !p || !inVis.has(p.node_id); });
    const 根 = byId[T.roots[0]] || 根们[0];
    const 侧栏们 = new Map(vis.map(n => [n.node_id, 节点侧栏(n)]));
    const 侧宽 = n => 侧栏们.get(n.node_id)?.宽 || 0;
    const 宿主 = 排布 && 排布(vis, {高: 体高, 宽: n => 内容宽(n) + 侧宽(n) + (!n.是Blueprint && 真孩子(n).length ? KW : 0), 结宽: n => !n.是Blueprint && 真孩子(n).length ? KW : 0, 孩子: 图kidsOf});
    const 是台树 = Array.isArray(宿主?.框们);
    if(宿主) Object.assign(pos, 宿主.pos);
    else for(const r of 根们) place(r);
    const 列 = n => pos[n.node_id].col;
    const xOf = n => 宿主 ? pos[n.node_id].x : xL(列(n));
    /* 父居子中会把砖顶出画布顶边（砖比子砖高时中心点更高）。整体下移,相对位置不变。 */
    const minY = 宿主 ? PAD : Math.min(...Object.values(pos).map(q=>q.y));
    if(minY < PAD){ const d = PAD-minY; for(const k in pos) pos[k].y += d; cursor += d; }
    /* **PULSE 压在 Blueprint 砖正上方**（`DESIGN_GUIDE.md` 3.8）。Blueprint 被子树顶到中间时它跟着走 ——
       它属于这个项目、贴着 Blueprint，不是画布上一个固定角落的小控件。
       顶出画布就整体下移，跟上面那一下同一个办法。 */
    /* Start 带：服务端给了「叫谁」那张单才长（2026-09-24 起跟 PULSE 脱钩，PULSE 没了它照样在） */
    const 启高 = T.全启 ? SH + SGAP : 0;
    /* PULSE 那一格也只在有 PULSE 时占位（2026-09-24：新系统没有 PULSE，原来那 50 空着，Model 和 Stop 中间裂一道缝） */
    const 脉高 = T.脉搏 ? PH + SGAP : 0;
    let 脉y = pos[根.node_id].y + (RH(根)-BH(根))/2 - PGAP - 启高 - SH - 脉高;
    /* 「全局」那一行压在 PULSE 正上方，一起算顶边 */
    const 模高 = !toolbar && T.全局模型 ? MH + MGAP : 0;
    if(!宿主 && 脉y - 模高 < PAD){ const d = PAD-(脉y-模高); for(const k in pos) pos[k].y += d; cursor += d; 脉y += d; }
    /* 宿主（座位图纸）可以逐条给位置：10-24 起总闸摆在总座位卡下面，停、启在上，全局模型在最下面。没给的照原来的顺序算。 */
    const 总控 = 宿主?.总控, 总控x = 总控?.x ?? xL(0);
    const 模y = 总控 ? (总控.模y ?? 总控.y) : 脉y - 模高;
    const 停y = 总控 ? (总控.停y ?? 模y + 模高) : 脉y + 脉高;
    const 启y = 总控?.启y ?? 停y + SH + SGAP;

    const maxCol = 宿主 ? 0 : Math.max(0, ...vis.map(列));
    const stageW = 宿主 ? 宿主.w : xL(maxCol) + CW + CENTER + maxCol*GPITCH + GW + PAD;
    const xR = c => stageW - PAD - GW - c*GPITCH;
    const stageH = 宿主 ? 宿主.h : cursor + PAD;
    stage.style.width = stageW+'px'; stage.style.height = stageH+'px';
    wires.setAttribute('width',stageW); wires.setAttribute('height',stageH);

    const anchors = {};
    for(const k in lastPos) delete lastPos[k];
    const 放总控 = el => {
      (toolbar || stage).appendChild(el);
      if(!toolbar) 顺序.push(el);
    };

    /* ── PULSE：压在 Blueprint 砖头上，一根引下线接进去。**不进 anchors** ——
           它不是节点，没有边，也不参与选中／悬停那一套。 ── */
    if(toolbar ? 工具栏在 && 工具栏变 : !宿主 || 总控){
    if(!toolbar && !宿主 && T.脉搏){
      const P = T.脉搏;
      const el = document.createElement('div');
      el.innerHTML = 脉搏块(P);
      const 区 = el.firstChild;
      区.style.cssText = `left:${xL(0)}px;top:${脉y}px;width:${CW}px;height:${PH+SGAP+SH+启高+PGAP}px`;
      /* 引下线一路穿过 Stop、Start 两条带落到砖上 */
      区.querySelector('.pdrop').style.height = (SGAP+SH+启高+PGAP)+'px';
      /* 能点的是那条带，不是整个区 —— 区里还有右边那行字和引下线，
         点它们不该切开关（跟砖那条「点的是带不是砖」同一个道理）。 */
      const 带 = 区.querySelector('.npulse');
      const 按 = () => onPulse(!P.on, P['柜']);
      带.addEventListener('click', 按);
      带.addEventListener('keydown', e => { if(e.key==='Enter'||e.key===' '){ e.preventDefault(); 按(); } });
      stage.appendChild(区);
      顺序.push(区);
    }

    /* ── Stop：PULSE 正下方。跟 PULSE 一样不进 anchors ── */
    {
      const el = document.createElement('div');
      el.innerHTML = 停块();
      const 区 = el.firstChild;
      if(!toolbar) 区.style.cssText = `left:${总控x}px;top:${停y}px;width:${总控?.w || CW}px;height:${SH}px`;
      /* 能点的只有那条带；右边那行字点了不许停 */
      if(总控 || toolbar) 区.classList.add('bpc-project-control');
      const 带 = 区.querySelector('.nkill');
      带.addEventListener('mousedown', e => e.stopPropagation());
      带.addEventListener('click', e => { e.stopPropagation(); onKill(); });
      带.addEventListener('keydown', e => { if(e.key==='Enter'||e.key===' '){ e.preventDefault(); onKill(); } });
      放总控(区);
    }

    /* ── Start：Stop 正下方。服务端给了「叫谁」那张单才长 ── */
    if(T.全启){
      const el = document.createElement('div');
      el.innerHTML = 启块();
      const 区 = el.firstChild;
      if(!toolbar) 区.style.cssText = `left:${总控x}px;top:${启y}px;width:${总控?.w || CW}px;height:${SH}px`;
      if(总控 || toolbar) 区.classList.add('bpc-project-control');
      const 带 = 区.querySelector('.nstart');
      const 按 = () => onStart(T.全启);
      带.addEventListener('mousedown', e => e.stopPropagation());
      带.addEventListener('click', e => { e.stopPropagation(); 按(); });
      带.addEventListener('keydown', e => { if(e.key==='Enter'||e.key===' '){ e.preventDefault(); 按(); } });
      放总控(区);
    }

    /* ── 旧 Studio 的 Model 带：PULSE 正上方 `[Model][模型名 ▾][档位 ▾]`。**一个字都不判断** ——
           选中哪项只看服务端带下来的 `T.全局模型.值`，选了交给宿主。菜单自己画，从点开那一段正下方长出来。 ── */
    if(!toolbar && T.全局模型){
      const G = T.全局模型, 值 = G.值 || null, 目 = 模型目录();
      const 单 = [];
      for(const g of (目 && 目.groups) || []) for(const m of g.models || [])
        单.push({provider:g.id, model:m.id, name:m.name||m.id, efforts:(m.reasoning && m.reasoning.efforts) || []});
      let 当前 = 值 ? 单.find(x => x.provider===值.provider && x.model===值.model) : null;
      if(值 && !当前){ 当前 = {provider:值.provider, model:值.model, name:值.model, efforts:[]}; 单.unshift(当前); }
      const 档们 = 当前 ? 当前.efforts : [];
      const 档 = (值 && 值.reasoningEffort) || '';
      const 档名 = (档们.find(x => x.id === 档) || {}).name || 档 || '—';
      const 带 = document.createElement('div');
      带.className = 'nmodel' + (总控 ? ' bpc-project-control' : '');
      带.style.cssText = `left:${总控x}px;top:${模y}px;width:${总控?.w || 220}px;height:${MH}px`;
      带.title = 译('全局模型：改的这一下，这个项目所有节点都换成它；之后单独改某个节点它不管');
      /* `占位` ＝ 宿主给的一句默认文字（新项目还没建时）：只摆字，两段都点不动，不冒充哪个模型 */
      if(G.占位){
        带.innerHTML = `<div class="pn">Model</div>`
          + `<div class="seg m dead"><span>${esc(G.占位)}</span></div>`
          + `<div class="seg e dead"><span>—</span></div>`;
        带.title = G.占位;
        带.addEventListener('mousedown', e => e.stopPropagation());
        放总控(带);
      }else{
      带.innerHTML = `<div class="pn">Model</div>`
        + `<div class="seg m" role="button" tabindex="0"><span>${esc(当前 ? 当前.name : 译('读取中…'))}</span><i>▾</i></div>`
        + (档们.length
            ? `<div class="seg e" role="button" tabindex="0"><span>${esc(档名)}</span><i>▾</i></div>`
            /* 这个模型没有档位表：不摆一个点了没反应的 ▾ */
            : `<div class="seg e dead"><span>${esc(档名)}</span></div>`);
      带.addEventListener('mousedown', e => e.stopPropagation());
      带.addEventListener('click', e => e.stopPropagation());

      /* 点一段：这段反白、菜单从它正下方长出来；再点同一段 ＝ 收起 */
      const 开 = (段, 项们, 选) => {
        const 本来开着 = 段.classList.contains('open');
        关菜单();
        if(本来开着) return;
        段.classList.add('open');
        段.querySelector('i').textContent = '▴';
        const 单子 = document.createElement('div');
        单子.className = 'nmenu';
        单子.style.cssText = `left:${总控x + 段.offsetLeft}px;top:${模y + 带.offsetHeight}px;min-width:${段.offsetWidth + 2}px`;
        单子.innerHTML = 项们.map((x,i) => `<div role="button" tabindex="0" data-i="${i}"${x.on?' class="on"':''}>${esc(x.名)}</div>`).join('');
        单子.addEventListener('mousedown', e => e.stopPropagation());
        单子.addEventListener('click', e => {
          e.stopPropagation();
          const d = e.target.closest('[data-i]'); if(!d) return;
          关菜单(); 选(+d.dataset.i);
        });
        单子.addEventListener('keydown', e => {
          const row = e.target.closest('[data-i]'); if(!row) return;
          if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); row.click(); 段.focus(); }
          else if(e.key === 'Escape'){ e.preventDefault(); 关菜单(); 段.focus(); }
          else if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){
            e.preventDefault();
            const rows = [...单子.querySelectorAll('[data-i]')], i = rows.indexOf(row);
            rows[(i + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length]?.focus();
          }
        });
        stage.appendChild(单子);
        关菜单 = () => { 单子.remove(); 段.classList.remove('open'); 段.querySelector('i').textContent = '▾'; 关菜单 = 空关; };
      };
      const 可按 = (段, 按) => {
        段.addEventListener('click', 按);
        段.addEventListener('keydown', e => {
          if(e.key==='Enter'||e.key===' '){
            e.preventDefault(); 按();
            (stage.querySelector('.nmenu .on') || stage.querySelector('.nmenu [data-i]'))?.focus();
          }
        });
      };
      const 模段 = 带.querySelector('.seg.m');
      可按(模段, () => 开(模段, 单.map(x => ({名:x.name, on:x===当前})), i => {
        const x = 单[i];
        /* 档位不带：后台留旧档（新模型认的话），不认就用这个模型自己的默认档 */
        if(x && x !== 当前) onGlobalModel({provider:x.provider, model:x.model}, G['会话']);
      }));
      const 档段 = 带.querySelector('.seg.e:not(.dead)');
      if(档段) 可按(档段, () => 开(档段, 档们.map(x => ({名:x.name||x.id, on:x.id===档})), i => {
        const x = 档们[i];
        if(x && x.id !== 档 && 当前) onGlobalModel({provider:当前.provider, model:当前.model, reasoningEffort:x.id}, G['会话']);
      }));
      放总控(带);
      }
    }
    }

    for(const n of vis){
      /* **两块砖在同一行里上下居中，线挂在这一行的正中**（2026-09-13 用户裁定）。
         两块不一样高 —— 原来各挂各的正中，
         配对线就差 10 像素，画出来是一道弯。现在矮的那块往下让一半，
         两块的正中落在同一条横线上，线是直的。 */
      const 行y = pos[n.node_id].y, 行中 = 行y + 体高(n)/2;
      /* 卡连着下面的 sub 条一起在这一行里居中；线挂在卡本身的正中，竖线从 sub 条底下出。 */
      const x = xOf(n), h = BH(n), 挂 = 挂高(n), y = 行中 - (h + 挂)/2, 带们 = 主带们(n), subs = sub带们(n);
      const 卡中 = y + h/2, 卡底 = y + h + 挂;
      const gx = 宿主 ? 0 : xR(列(n)), gh = GH(n), 关 = 折.has(n.node_id);
      const 折计 = !n.是Blueprint && 真孩子(n).length && 关 ? 数枝(n) : null;
      const 会话 = 带们.find(b => b.主会话 || b.会话)?.主会话 || 带们.find(b => b.会话)?.会话;
      const 操作态 = 顶栏右签 ? 节点操作态(会话, n) : null;
      let 操作内容 = 节点图标[操作态?.busy ? 'busy' : 操作态?.running ? 'stop' : 'start'];
      /* 组织图的卡上启停也用图标（11-14 晚用户：「启动的中文换成方框的标志」），和重启、扳手、删除同宽。 */
      if (是台树 && !操作态?.busy && typeof 操作态?.running !== 'boolean') 操作内容 = 节点图标.busy;
      /* 交给 Codex／Claude Code 的 run（叶 6）没有会话：不画启停、重启钮，停和接着做跟着整个项目走；点它看过程。 */
      const 外部带 = 带们.find(b => b.外部);
      const 结框 = 宿主?.分叉结?.[n.node_id];
      const 结右 = 结框 ? 结框.x + 结框.w + 1 : x + 内容宽(n) + KW;
      const 结中 = 结框 ? 结框.y + 结框.h / 2 : 行中;
      const 侧 = 侧栏们.get(n.node_id), 砖宽 = 内容宽(n) + 侧宽(n);
      const 座 = 根座(n);
      const 项目名 = 座 ? T.projectName || 译('未命名项目') : null;
      const 签 = JSON.stringify([当前语言(), n, 砖宽, 关, 折计, !!结框, 侧?.宽, 侧?.位置, 侧?.签, ...(顶栏右签 ? [操作态] : []), 项目根(n) ? 总览 : null, 座, 项目名, 是台树]);
      const 旧 = 砖缓存.get(n.node_id);
      if(旧 && 旧.签 === 签 && 旧.砖.parentNode === stage && (!旧.镜 || 旧.镜.parentNode === stage)){
        挪(旧.砖, x, y); if(旧.镜) 挪(旧.镜, gx, 行中-gh/2);
        if(旧.结) 摆分叉(旧.结, 结框);
        if(旧.折条) 挪(旧.折条, 结右, 结中-10);
        anchors[n.node_id] = {execR:{x:x+旧.出边, y:卡中}, execL:{x, y:卡中},
          stageTop:{x:x+砖宽/2,y}, stageBottom:{x:x+砖宽/2,y:卡底}, ...(旧.镜 ? {goalL:{x:gx,y:行中}} : {})};
        lastPos[n.node_id] = {x, y};
        顺序.push(旧.砖); if(旧.结) 顺序.push(旧.结); if(旧.折条) 顺序.push(旧.折条); if(旧.镜) 顺序.push(旧.镜);
        continue;
      }
      if(旧){ 旧.砖.remove(); 旧.镜?.remove(); 旧.折条?.remove(); 旧.结?.remove(); }
      let 折条 = null, 分叉结 = null;

      /* ── 执行砖 ── */
      const 砖 = document.createElement('div');
      /* `multi` ＝ 这块砖不止一条带 → 每条带压到 40（样式在 mirror.css）。
         **认的是带数，不是座位名。** */
      // Chief of Staff 小头只说它自己（11-20 收敛）：轮廓、色条照它自己那条带，不照全项目的总览。
      const 态 = 是全局卡(n) && !小头(n) ? 总览.state : 砖态(n), 是项目根 = 项目根(n), 是台 = 是dock(n);
      /* `o-<态>` ＝ **砖的最外轮廓**（边宽、虚实、外晕）。`s-<态>` 在带上，管纸／条／字。
         「等你回应」那份呼吸也挂在砖上 —— 3.3 写的是"整卡呼一下"，不是"半张卡呼一下"。 */
      砖.className = 'nbrick o-' + 态 + (态==='ask' && !待确认(n) ? ' live' : '') + (待确认(n) ? ' is-confirm' : '') + (外部带 || n.sub ? ' has-xtag' : '') + (n.灰 ? ' is-gray' : '') + (n.待改 ? ' is-pending-edit' : '') + (n.待删 != null ? ' is-pending-delete' : '') + (n.标记 && !n.灰 ? ' is-marked' + (n.标记色 === 'red' ? ' is-marked-red' : '') : '') + (n.队员 ? ' is-teammate' : '')
                   + (带们.length>1 ? ' multi' : '') + (是树卡(n) ? ' ntree' : '')
                   + (n.是根 || n.是Blueprint ? ' nroot' : '') + (n.后代在跑 ? ' echo' : '') + (顶栏右签 ? ' ncompact' : '') + (是项目根 ? ' nblueprint' : '') + (小头(n) ? ' nhead' : '') + (是台 ? ' ndock' : '') + (n.种类 ? ' k-' + n.种类 : '') + (是树卡(n) ? ' t-' + (n.类型 || '普通') : '') + (n.空位 ? ' nempty' : '')
                   + (座 ? ' nseat' : '') + (T.rootSeat?.id === n.node_id ? ' nseated-dock' : '');
      砖.style.cssText = `left:${x}px;top:${y}px;width:${砖宽}px;height:${h}px`;
      if(座) 砖.style.setProperty('--seat-slot-height', 座.height + 'px');
      /* 外部 run 的角标骑在上边框右侧（2026-10-18 用户选 C）：墨底反白写 CODEX／CLAUDE，不加色相；小签只留 run。
         run 用 subagent 开的会话同一个位置写 SUB（2026-10-18 用户：「右上角加一个 sub 的角标」）。 */
      const 外 = 外部带?.外部;
      const 名字 = 项目名 ?? (是项目根 ? 'Chief of Staff' : (n.名字显示 ?? n.名字));
      const 根说明 = 是项目根 ? [译('总节点'), ['Blueprint', 'Superagent', 'Producer', 'Chief of Staff', 项目名].includes(n.名字) ? '' : n.名字].filter(Boolean).join(' · ') : '';
      const 标志 = 是树卡(n) && !n.空位 && opts.节点标志?.(n);
      const 标志样式 = 标志 ? ` style="--node-agent-logo:url(${esc(标志)})"` : '';
      const 名牌 = 是项目根 && opts.onOpenProfile
        ? `<button type="button" class="bname node-profile" title="${esc(座 ? 名字 + ' · ' + 译('档案') : 译('节点信息'))}">${esc(名字)}${座 ? '' : `<small>${esc(译('档案'))} ↗</small>`}</button>`
        : `<span class="bname${标志 ? ' has-agent-logo' : ''}"${标志样式} title="${esc(名字)}">${esc(名字)}</span>`;
      const 根对话钮 = 小头(n) && 宿主?.框们 && opts.onOpenRootChat
        ? `<button type="button" class="node-root-chat">${esc(译('对话'))} ↗</button>` : '';
      /* 树上的卡顶上一层：种类字和编号。（11-17 起 Worker 就排在请它的那一块右边，不再另写"发回哪块"。）
         11-18：Integrator 是岗位叫 Integrator 的 Owner，种类字照岗位写；11-20 改名 Platform（要求账构 111）。 */
      /* 卡顶右边（11-14 晚）：扳手进这一块的插槽，删除这一块。只有组织图上的卡有，交出去的帮手没有。 */
      const 管这块 = 是树卡(n) && !外部带 && !n.sub;
      /* 灰的是待定分工方案里的节点（段二）：还没建出来，只能 ➕ 往方案里接、删掉，没有插槽、开始。 */
      const 插槽钮 = 管这块 && !n.灰 && opts.onOpenPlugins ? `<button type="button" class="node-slots" title="${esc(译('插槽'))}" aria-label="${esc(译('{n} 的插槽', { n: n.号 }))}">${节点图标.slots}</button>` : '';
      // 只有能切换到其他已保存会话时才显示版本入口。
      const 版本数 = Number(n.版本数) || 0, 当前版 = Number(n.当前版) || 版本数;
      const 有版本入口 = 版本数 > 1 || (版本数 > 0 && 当前版 > 版本数);
      const 版本钮 = 管这块 && !n.灰 && !n.队员 && opts.onOpenVersions && 有版本入口 ? `<button type="button" class="node-versions" title="${esc(译('版本'))}" aria-label="${esc(译('{n} 的版本', { n: n.号 }))}">v${esc(String(当前版))}</button>` : '';
      /* 换类型（11-26 用户：「我希望没启动的节点，用户可以点击节点上的按钮，来切换节点类型」；又指着扳手：「把这个按键换成切换节点模式的按键把，这个不怎么用」）：
         放在扳手原来的位置，每张卡都有；还没开工的点得开（宿主 `能换类型(n)` 定），开工过的灰着、停上去说为什么（aria-disabled，好让提示照样出来）。 */
      const 能换 = !!opts.能换类型?.(n);
      const 换类型钮 = 管这块 && !n.灰 && !n.队员 && opts.onSwitchType ? `<button type="button" class="node-switch" title="${esc(能换 ? 译('换类型') : 译('已经开工过，不能换类型；要换就新建一个'))}" aria-label="${esc(译('{n} 换类型', { n: n.号 }))}"${能换 ? '' : ' aria-disabled="true"'}>${节点图标.swap}</button>` : '';
      const 删除钮 = 管这块 && opts.onDeleteNode ? `<button type="button" class="node-delete" title="${esc(译('删除节点'))}" aria-label="${esc(译('删除节点 {n}', { n: n.号 }))}">${节点图标.delete}</button>` : '';
      // 段二 2.7「节点本身不要重新设计」：卡顶右边照旧只有扳手和删除；➕ 挂在卡下面的出线上（画布画，和 11-14 起贴在卡外的加号一样）。
      // 扳手（插槽）11-26 起不放在卡上了（插槽页还在，左窗照旧能进），它的位置给了换类型。
      void 插槽钮;
      // 卡顶右边只剩换类型和删除；版本钮在第二排开始钮左边（下面 操作钮）。
      // 方案里要删的那片（11-26）：卡顶不放换类型、删除；最上面那张放一个「不删了」，点了从方案里撤掉删它的那一项。
      const 不删钮 = n.待删根 && opts.onUndoDelete ? `<button type="button" class="node-undo-delete" title="${esc(译('从方案里撤掉：不删这一片了'))}">${esc(译('不删了'))}</button>` : '';
      const 卡顶钮 = n.待删 != null ? (不删钮 ? `<span class="node-tools" role="group" aria-label="${esc(译('节点管理'))}">` + 不删钮 + '</span>' : '') : 换类型钮 || 删除钮 ? `<span class="node-tools" role="group" aria-label="${esc(译('节点管理'))}">` + 换类型钮 + 删除钮 + '</span>' : '';
      const 铭牌 = 是台
        ? `<i class="num"><span class="node-role-kind" title="${esc(是树卡(n) ? 卡类型字(n) : '')}">${esc(是树卡(n) ? 卡类型字(n) : 译('节点'))}</span><span class="node-role-number">${esc(n.灰 ? (n.号 || 译('待定')) : 顶号(n))}</span></i>`
          + 卡顶钮
          + 名牌
        : (座 || 小头(n) ? '' : `<i class="num">${esc(顶号(n))}</i>`) + 名牌;
      /* 启停、重启两个钮（名字那一层右边；Worker 卡上和扳手、删除一起收进鼠标停上去才出来的那一组）。 */
      const 有操作 = !(是项目根 || 外部带 || n.sub || n.灰);
      // Codex 自己开的队员（11-28 用户：「codex 的 team 去掉暂停开始按钮」）：Codex 不让外面直接给它的队员送话，开始会被拒；队员归带队的管，停带队的就连队员一起停。
      // 只认「由」，不看卡头字；Claude Code 的队员照旧有。
      const 启停钮 = 有操作 && 顶栏右签 && !(n.队员 && n.由 === 'codex') ? `<button class="node-toggle" type="button" data-session="${esc(会话 || '')}" data-number="${esc(n.号)}" data-action="${操作态.running ? 'stop' : 'start'}" title="${esc(操作态.busy ? 译('正在处理节点操作') : typeof 操作态.running !== 'boolean' ? 译('正在读取运行状态') : 操作态.running ? 译('停止节点 {n}', {n: n.号}) : 译('启动节点 {n}', {n: n.号}))}" aria-label="${esc(操作态.running ? 译('停止节点 {n}', {n: n.号}) : 译('启动节点 {n}', {n: n.号}))}"${(!会话 && !是树卡(n)) || 操作态.busy || typeof 操作态.running !== 'boolean' ? ' disabled' : ''}>${操作内容}</button>` : '';
      /* 标记：无→黄→红→无；边框和小旗使用同色，独立于节点运行状态。 */
      // 队员（11-27，节点自己开的子 agent）：卡上只有开始／暂停和删除（用户：「只能删除或者开始暂停」；Codex 的队员 11-28 起只有删除）——没有标记、版本、换类型，下面也没有 ➕。
      const 标记动作 = !n.标记 ? 译('标为黄色') : n.标记色 === 'red' ? 译('取消标记') : 译('标为红色');
      const 标记钮 = 有操作 && 顶栏右签 && 是树卡(n) && !n.队员 && opts.onMark ? `<button class="node-mark${n.标记 ? ' is-on' : ''}" type="button" data-number="${esc(n.号)}" aria-pressed="${n.标记 ? 'true' : 'false'}" title="${esc(标记动作)}" aria-label="${esc(译('标记 {n}', {n: n.号}) + ' · ' + 标记动作)}">${n.标记 ? 节点图标.marked : 节点图标.mark}</button>` : '';
      const 操作钮 = 有操作 && 顶栏右签 ? '<span class="node-actions" role="group" aria-label="' + esc(译('节点操作')) + '">' + 标记钮 + 版本钮 + 启停钮 + '</span>' : '';
      let inner = (外 ? `<span class="xtag" title="${esc([译('交给 {who} 做', {who: 外.执行者 || n.执行者全名 || n.执行者}), 外.model, 外.effort].filter(Boolean).join(' · '))}">${esc(String(外.短名 || n.执行者 || '').toUpperCase())}</span>`
          : n.sub ? '<span class="xtag" title="' + esc(译('run 用 subagent 交出去的一块，不在名册上')) + '">SUB</span>' : '')
        + (座 ? `<span class="node-root-spine s-${态}" aria-hidden="true"><span class="rail">${态 === 'run' ? RUNMARK : `<i>${GLYPH[态] || ''}</i>`}</span><span class="seat-spine-name">CHIEF</span></span>`
          : 是项目根 ? `<span class="node-root-spine" aria-hidden="true">${是台树 ? 'C' : 'CHIEF'}</span>` : '')
        + `<div class="bhead">${铭牌}` + (小头(n) ? 根对话钮 : 是项目根 ? `<span class="node-root-label" title="${esc(根说明)}">${esc(座 ? 译('分工与派发') : 根说明)}</span>`
          : !是台 && n.类型 === 'run' ? (n.执行者 && !外 ? `<span class="btype" title="run · ${esc(译('交给 {who} 做', {who: n.执行者全名 || n.执行者}))}">run · ${esc(n.执行者)}</span>` : '<span class="btype">run</span>') : '')
        + 操作钮 + '</div>';
      const 用状态标 = 是台树 && 是树卡(n);
      const 画布状态词 = 是台树 ? Object.fromEntries(总览状态()) : {};
      for(const [index, b] of 带们.entries()){
        const st = 是全局卡(n) && index === 0 && !小头(n)
          ? 总览.state
          : stOf(b);
        const mark = st==='run' ? RUNMARK : `<i>${用状态标 && st === 'idle' ? '−' : st === 'ask' && 待确认(n) ? '!' : GLYPH[st] || ''}</i>`;
        /* 树上的卡：状态字写在第二行右边，待回答和停止时照状态带写；其余保留名册状态和依赖详情。 */
        // 状态字照原来那套（11-20 起只认内核）：后台给的 状态 折成的那个字；方案里的灰节点另写一句。
        const 状态词 = 用状态标 && (n.待删 != null && index === 0 ? 译('确认后删除') : n.灰 ? (n.方案 === '新' ? 译('建好以后在这里') : 译('方案里的，确认后才建')) : index === 0 && 节点状态词(n, st) || 画布状态词[st]);
        const 角色标 = mark;
        const 标类 = 用状态标 ? ' node-status-mark' : '';
        const 标注 = 状态词 ? ` title="${esc(状态词)}" aria-hidden="true"` : '';
        const 摘要 = 是全局卡(n) && index === 0;
        inner += `<div class="band s-${st}"${摘要 ? '' : ` data-node="${esc(带点处(n, b))}"`}>`
              +  `<div class="cell rail${标类}"${标注}>${角色标}</div>`
              +  (顶栏右签 ? '' : `<div class="cell pn">${esc(印(b.part))}</div>`);
        if(摘要){
          const work = 总览.work;
          const ask = work?.decision.length || 总览.groups.find(([state]) => state === 'ask')?.[2] || 0;
          const statusLabel = { dead: 译('已关停'), stop: 译('有节点出问题'), ask: 译('等你回答'),
            run: 译('都在推进'), wait: 译('在等待'), done: 译('都做完了'), idle: 总览.有事 ? 译('没在跑') : 译('等你交代事情') }[总览.state];
          const heading = !work ? 译('正在读取…')
            : work.doing.length ? 译('{n} 件事进行中', { n: work.doing.length })
            : work.todo.length ? 译('{n} 件事待处理', { n: work.todo.length })
            : work.done.length ? 译('暂无待处理事项') : 译('等你交代事情');
          const health = `<i></i><strong>${esc(statusLabel)}</strong>`;
          const states = `<div class="node-project-summary-states" title="${esc(译('全局节点'))} ${总览.total}">
              <span>${esc(译('节点'))} ${总览.total}</span>
              ${总览.groups.map(([state, label, count]) => `<button type="button" data-locate-state="${state}" style="--node-summary-color:var(--st-${state}-rail)" title="${esc(label)}"><i aria-hidden="true"></i><span>${esc(label)}</span><b>${count}</b></button>`).join('')}
            </div>`;
          const 待答钮 = ask ? `<button type="button" class="node-project-attention" data-work-section="decision">${esc(译('{n} 件待回答', { n: ask }))} ↗</button>` : '';
          if(小头(n)){
            /* Chief of Staff 小头（11-20 收敛，用户：「cos 都回答好了工作完成了，怎么还显示等我回答状态？」）：和别的卡一样只说它自己——
               内核给它算的状态（色块＋一个词，studio 照内核折好的那条带）。原来这一行写的是全项目的总览和"N 件待回答"，
               读起来像它在等你；全项目要你回的几件在下面收件箱里数，各状态几块在工具栏下面那一行。 */
            const 词 = 节点状态词(n, st) || Object.fromEntries(总览状态())[st] || '';
            inner += `<div class="cell txt node-project-summary">
              <div class="node-head-duty">${esc(译('整体方向和分工，和我说'))}</div>
              <div class="node-head-status"><div class="node-project-health" data-health="${st}"><i></i><strong>${esc(词)}</strong></div></div></div></div>`;
            continue;
          }
          inner += `<div class="cell txt node-project-summary" role="group" aria-label="${esc(译('全局节点'))}">
            ${座 ? `<details class="node-seat-health"><summary class="node-project-health" data-health="${总览.state}" title="${esc(译('全局节点'))}">${health}</summary>${states}</details>`
              : `<div class="node-project-health" data-health="${总览.state}">${health}</div>
                ${待答钮 || `<div class="node-project-summary-total">${esc(heading)}</div>`}`}
            <div class="node-project-work">${work ? 工作格(work, ask) : 待答钮}</div>
            ${座 ? '' : states}</div></div>`;
          continue;
        }
        const 次行 = b.二行 ? `<div class="r2" title="${esc(b.二行全 || b.二行)}">${esc(b.二行)}</div>` : '';
        // 树上的卡没有第二行字时（11-26 用户：「这个部分的字数限制改成……25 个字差不多？不然第二行空着没用」）：简介最多写满两行，第二行接在右下角的状态字左边。
        if (状态词 && !次行 && 用状态标) {
          inner += `<div class="cell txt"><div class="r1 r1-two" title="${esc(b.一行)}"><span class="r1-gap" aria-hidden="true"></span><span class="node-tree-status">${esc(状态词)}</span>${esc(b.一行)}</div></div></div>`;
          continue;
        }
        inner += `<div class="cell txt"><div class="r1" title="${esc(b.一行)}">${esc(b.一行)}</div>`
              +  (状态词 ? `<div class="node-tree-detail">${次行}<span class="node-tree-status">${esc(状态词)}</span></div>` : 次行)
              +  `</div></div>`;
      }
      if(有插件条(n)) inner += 插件条(n);
      /* sub 条：卡下面一条一条挂着，比卡短一截（从状态条右边起），矮的一行写号和名字；点它进那个员工的对话。 */
      if(subs.length) inner += `<div class="nsubs">${subs.map(b => {
        const st = stOf(b), 名 = [b.号, b.名字].filter(Boolean).join(' ');
        return `<div class="band nsub s-${st}" data-node="${esc(b.会话 || '')}" data-number="${esc(b.号 || '')}" style="--sub-signal:var(--st-${st}-rail)" title="${esc([名, b.二行].filter(Boolean).join(' · '))}">`
          + `<i aria-hidden="true"></i><span>${esc(名)}</span>${b.外部 ? `<b>${esc(String(b.外部.短名 || b.外部.执行者 || '').toUpperCase())}</b>` : ''}</div>`;
      }).join('')}</div>`;
      if(FH(n)) inner += 拍子轨(n);
      if(座){
        const at = 座.options.findIndex(option => option.id === 座.id);
        const count = i => String(i).padStart(2, '0');
        const states = Object.fromEntries(总览状态());
        inner += `<div class="node-seat-extension" style="--seat-dock-height:${座.dockHeight}px">
          <div class="node-seat-well" aria-hidden="true"></div>
          ${座.options.length > 1 ? `<button type="button" class="node-seat-index" data-seat-toggle aria-expanded="${!!座.open}"><span>${esc(译('切换 Dock'))}</span><b>${count(at + 1)} / ${count(座.options.length)} <i aria-hidden="true">↕</i></b></button>`
            : 座.id != null ? `<div class="node-seat-index"><span>${esc(译('当前 Dock'))}</span><b>01 / 01</b></div>` : ''}
          ${座.id == null ? `<span class="node-seat-empty">${esc(译('等待派出 Dock 台'))}</span>` : ''}
          <div class="node-seat-track" style="left:calc(${座.x - 1}px - var(--root-spine-width));top:${座.inset}px">
          ${座.open ? `<div class="node-seat-choices">${座.options.filter(option => option.id !== 座.id).map(option =>
            `<button type="button" data-seat-choice="${esc(option.id)}" class="s-${esc(option.state)}" style="--seat-signal:var(--st-${esc(option.state)}-rail)">
              <span class="node-seat-number">${esc(option.number)}</span><span><strong>${esc(option.name)}</strong><small>${esc(states[option.state] || '')}</small></span>
              <span class="rail" aria-hidden="true"></span>
            </button>`).join('')}</div>` : `${at > 0 ? '<i class="node-seat-peek is-above"></i>' : ''}${at >= 0 && at < 座.options.length - 1 ? '<i class="node-seat-peek"></i>' : ''}`}
          </div></div>`;
      }
      /* `空位` ＝ 宿主给的占位（座位图纸：helm 还没派出总 dock 时卡里那一块）：只留外框，不印号、名字、按钮和带 */
      if(n.空位) inner = '';
      砖.innerHTML = inner;
      const 侧栏 = 侧?.建();
      if(侧栏){
        砖.style.paddingRight = 侧.宽 + 'px';
        侧栏.style.cssText = `position:absolute;right:0;top:0;bottom:0;width:${侧.宽}px`;
        砖.appendChild(侧栏);
      }
      stage.appendChild(砖);
      for (const [选, 做] of [['.node-versions', () => opts.onOpenVersions?.(n.node_id, 砖)], ['.node-switch', () => { if (能换) opts.onSwitchType?.(n.node_id); }], ['.node-undo-delete', () => opts.onUndoDelete?.(n.node_id)], ['.node-slots', () => opts.onOpenPlugins?.(n.node_id)], ['.node-delete', () => opts.onDeleteNode?.(n.号, n.名字, n.node_id)]]) {
        const 钮 = 砖.querySelector(选);
        if (!钮) continue;
        钮.addEventListener('mousedown', e => e.stopPropagation());
        钮.addEventListener('click', e => { e.stopPropagation(); 做(); });
      }
      砖.querySelector('.nplugins')?.addEventListener('click', e => {
        e.stopPropagation();
        opts.onOpenPlugins?.(n.node_id);
      });
      顺序.push(砖);
      新砖.push(砖);
      /* **所有线都挂在砖的正中**：右缘中点出，左缘中点进（DESIGN_GUIDE 五，
         2026-09-03 用户裁定）。理由跟禁令 11 同一条 —— 一块砖一个号一个名字，
         线是**这块砖**伸出去的，不是它下半截那条带伸出去的，而那一格的号卡上根本没印。
         原来出线挂在最底下那条带上，读起来像"这条线是 Helm 拉的"。 */
      anchors[n.node_id] = {execR:{x:x+砖宽, y:卡中}, execL:{x, y:卡中}, stageTop:{x:x+砖宽/2,y}, stageBottom:{x:x+砖宽/2,y:卡底}};
      lastPos[n.node_id] = {x, y};

      /* ── 分叉结：有孩子才有（3.10）。**是砖的一格**：贴在砖右侧、跟砖一样高，外框接着砖的外框走
             （2026-09-17 用户：「把这个新加的按钮，变成词块的一部分」）。
             展开 ▸，出线从这一格右缘散开；折起 ▾，整枝计数挂在这一格右边正中，配对线从计数条右端接出去。 ── */
      if(子树折叠 && !n.是Blueprint && 真孩子(n).length){
        const 结 = document.createElement('div');
        结.className = 'nknot' + (关 ? ' shut' : '');
        结.setAttribute('role','button'); 结.tabIndex = 0;
        结.title = 关 ? 译('展开这一枝') : 译('把这一枝折起来');
        结.textContent = 关 ? '▾' : '▸';   /* 展开 ▸（线往右散出去），折起 ▾（2026-09-17 用户定） */
        const 切 = e => {
          e.stopPropagation();
          const 新 = 折们();
          新.has(n.node_id) ? 新.delete(n.node_id) : 新.add(n.node_id);
          const id = n.node_id, 前 = lastPos[id] && {...lastPos[id]};
          存折(新); render();
          onRefold(前, lastPos[id] || null);
        };
        const 可按 = el => {
          el.addEventListener('mousedown', e => e.stopPropagation());
          el.addEventListener('click', 切);
          el.addEventListener('keydown', e => { if(e.key==='Enter'||e.key===' '){ e.preventDefault(); 切(e); } });
        };
        可按(结);
        /* 这一格画在砖**里面**：砖加宽 KW、右边让出一条（`.haskn`）。
           外框、选中框、光晕都是砖自己的一整圈，天然把它包进去 ——
           画在砖外面再去模仿那一圈，接缝处怎么都会差一点（2026-09-17 用户：「选中之后的这个框都有点公差」）。 */
        if(结框){
          结.classList.add('nknot-host'); 结.dataset.foldNode = n.node_id;
          摆分叉(结, 结框); stage.appendChild(结); 顺序.push(结); 分叉结 = 结;
        } else {
          砖.classList.add('haskn');
          砖.style.width = (砖宽 + KW) + 'px';
          砖.appendChild(结);
        }
        let 右 = 结右;
        if(关){
          const c = 折计;
          const 条 = document.createElement('div');
          条.className = 'nfold'; 条.dataset.foldNode = n.node_id; 条.setAttribute('role', 'button'); 条.tabIndex = 0;
          条.title = 译('折起了 {n} 个节点（整枝所有层级）。点一下展开', {n: c.总});
          条.innerHTML = `<span class="tot">${c.总}</span><span class="cnt">`
            + STATES.filter(k => c[k]).map(k => `<span><i style="background:var(--st-${k}-rail)"></i>${c[k]}</span>`).join('')
            + `</span>`;
          条.style.cssText = `left:${右}px;top:${结中-10}px`;
          可按(条);
          stage.appendChild(条);
          折条 = 条; 顺序.push(条);
          右 += 条.offsetWidth;
        }
        /* 出线 / 配对线的起点改到这一格（或计数条）的右端 */
        anchors[n.node_id].execR = {x:右, y:结中};
      }

      /* ── 镜像:同号同名,底下一格写目标 —— **一个字都不判断**，目标、虚实全是服务端给的 ── */
      砖.dataset.brick = n.node_id;
      if(宿主){ 砖缓存.set(n.node_id, {签, 砖, 侧栏, 镜:null, 折条, 结:分叉结, 出边:anchors[n.node_id].execR.x-x}); continue; }
      const g = document.createElement('div');
      g.className = 'ngbrick' + GCLS(n) + (n.是根 || n.是Blueprint ? ' nroot' : '');
      g.dataset.brick = n.node_id;
      g.style.cssText = `left:${gx}px;top:${行中-gh/2}px;width:${GW}px;height:${gh}px`;
      /* 有工作文档的位置才点得开（手型是承诺，兑现不了不摆）。悬停读目标全文 —— 折叠不摘要。 */
      const 可点 = n.文档位 ? ` role="button" tabindex="0" data-pos="${esc(n.文档位)}" data-title="${esc(译('工作文档·{n}', {n: n.号||''}))}"` : '';
      g.innerHTML = `<div class="bhead"><i class="num">${esc(顶号(n))}</i><span class="bname">${esc(n.名字)}</span></div>`
                  + `<div class="goal"${可点} title="${esc(n.目标全 || n.目标 || '')}">${esc(n.目标 || '—')}</div>`;
      stage.appendChild(g);
      顺序.push(g);
      anchors[n.node_id].goalL = {x:gx, y:行中};
      砖缓存.set(n.node_id, {签, 砖, 侧栏, 镜:g, 折条, 结:分叉结, 出边:anchors[n.node_id].execR.x-x});
    }
    /* 只移动顺序变化的元素，保留视觉顺序对应的键盘遍历顺序。 */
    let 下一 = stage.firstElementChild;
    for(const el of 顺序){
      if(el === 下一) 下一 = 下一.nextElementSibling;
      else stage.insertBefore(el, 下一);
    }

    // 宿主可为外壳提供接点；不改变节点砖的布局、缓存尺寸及旧 Studio 的默认锚点。
    for(const [id, points] of Object.entries(宿主?.接点 || {})) {
      if(anchors[id]) Object.assign(anchors[id], points);
    }
    /* ---- 边:砖与砖之间。砖内部的中缝不是边,不画箭头（3.5）---- */
    const paths = [];
    const 横线 = (a, b) => {
      const dx = (b.x - a.x) / 2;
      return Math.abs(b.y - a.y) < .001 ? `M${a.x},${a.y} L${b.x},${b.y}`
        : `M${a.x},${a.y} C${a.x+dx},${a.y} ${b.x-dx},${b.y} ${b.x},${b.y}`;
    };
    /* `箭` ＝ 末端要不要三角。进子节点的线不要（2026-09-17 用户：「把连线右边连在子节点上的那个三角小箭头去掉」） */
    const bez = (a,b,c,w,dash,箭=true,from=null,to=null)=>{
      const d = 横线(a, b);
      paths.push(`<path d="${d}"
        fill="none" stroke="${c}" stroke-width="${w}" ${dash?`stroke-dasharray="${dash}"`:''}${宿主 && to ? ` data-from="${esc(from)}" data-to="${esc(to)}"` : ''}/>`
        + (箭 ? `<path d="M${b.x},${b.y} l-6,-3 v6 z" fill="${c}"/>` : ''));
    };
    const ESTYLE = {gone:['#A8ADAE',1,''], live:['var(--edge-live)',1.5,''], planned:['var(--edge-plan)',1.25,'4 4'],
                    dead:['var(--edge-dead)',1,'']};
    const estyleOf = n => 砖态(n)==='gone' ? ESTYLE.gone : 砖态(n)==='idle' ? ESTYLE.planned
                        : 砖态(n)==='dead' ? ESTYLE.dead : ESTYLE.live;
    /* 配对线（执行砖 → 自己的账页）：账齐了实线，没齐点线，废掉碳线。 */
    const gstyleOf = n => 砖态(n)==='gone' ? ['#A8ADAE',1.25,'6 4'] : 账齐(n) ? ['var(--edge-goal)',1.5,'']
                        : 砖态(n)==='dead' ? ['var(--edge-dead)',1.25,'6 4']
                                          : ['var(--edge-goal)',1.5,'6 4'];
    for(const n of vis){
      const me = anchors[n.node_id], kids = kidsOf(n);
      /* **配对线只有显示树的末端画**：有右侧子节点或接续时隐藏。
         起点跟出线同一个锚：**砖的正中**。有下级的那几格，这根线要从它孩子那一列
         的行缝里横穿过去，跟一整把出线绞在一起 —— 那几格的账页靠**同一行对齐**
         认亲就够了，线反而是噪音。叶子那一格左边没有出线，线画出来是干净的一根。 */
      if(me.goalL && !图kidsOf(n).length){
        const ps = gstyleOf(n);
        bez(me.execR, me.goalL, ps[0], ps[1], ps[2]);
      }
      // 阶段接续使用竖向连线，普通职责保留横向连线。
      const prev = 前轮(n);
      if(prev && anchors[prev.node_id]){
        const [c,w,dash] = estyleOf(n);
        if(n.continuationType==='stage') {
          const a=anchors[prev.node_id].stageBottom,b=me.stageTop;
          paths.push(`<path d="M${a.x},${a.y} L${b.x},${b.y}" fill="none" stroke="${c}" stroke-width="${w}"${dash?` stroke-dasharray="${dash}"`:''}${宿主 ? ` data-from="${esc(prev.node_id)}" data-to="${esc(n.node_id)}"` : ''}/>`);
        } else bez(anchors[prev.node_id].execR, me.execL, c, w, dash, false, prev.node_id, n.node_id);
      }
      for(const k of kids){
        if(前轮(k) || n.是Blueprint && T.rootSeat?.id === k.node_id) continue;
        const [c,w,dash] = estyleOf(k);
        bez(me.execR, anchors[k.node_id].execL, c, w, dash, false, n.node_id, k.node_id);
      }
    }
    /* 宿主给的区（新图纸：上"设计"、下"执行"）：直角细线框，区名小字在框的左上角，垫在所有线下面。不跟砖动（data-keep）。
       11-14 晚用户要框的存在感低一点、区名用英文：框线颜色在 canvas 的 节点身份.css（又要强一点，改成三档墨色），区名两种语言都写 DESIGN／EXECUTION（同卡上的种类字一样是标签）。
       11-15 用户嫌黑线粗糙，挑了"浅线整圈，区名嵌在线上"：框线回到卡片棱线那档浅灰，区名坐在上边线上，
       底下垫一小块画布底色把那段线切开（区名是等宽 10px、字距 1px，一个字约 7px 宽，左右各留 6px）。 */
    const 区名 = { dept: 'DEPARTMENTS', platform: 'PLATFORM' };
    const 框线 = (宿主?.框们 || []).filter(框 => 区名[框.键]).map(框 =>
      `<rect class="bpc-zone" x="${框.x}" y="${框.y}" width="${框.w}" height="${框.h}" fill="none" stroke="var(--line-strong)" stroke-width="1" shape-rendering="crispEdges" data-keep=""/>`
      + `<rect class="bpc-zone-gap" x="${框.x + 10}" y="${框.y - 3}" width="${区名[框.键].length * 7 + 12}" height="6" fill="var(--workspace)" data-keep=""/>`
      + `<text class="bpc-zone-name" x="${框.x + 16}" y="${框.y}" dominant-baseline="central" data-keep="">${esc(区名[框.键])}</text>`);
    paths.unshift(...框线);
    选线Of = typeof 宿主?.选中线 === 'function' ? 宿主.选中线 : null;
    选锚 = anchors;
    /* 宿主给的线（新图纸，`台树.js`）：都在 wires 里，压在砖后面。
       端点是砖就挂砖（横线右缘出、左缘进；竖线下缘出、上缘进），是点就照点。挂砖的线带 data-from／to，画布移动时照它重描；只挂点的带 data-keep。 */
    const 线色 = { ink: ['var(--ink)', 1.25], gray: ['var(--edge-goal)', 1] };
    const 折线圆角 = opts.折线圆角?.() || 0;
    for(const l of 宿主?.线们 || []){
      /* 竖线：那一块在下面就下边出、上边进；在上面就反过来。 */
      const 往上 = l.竖 && typeof l.到 === 'string' && anchors[l.从] && anchors[l.到] && anchors[l.到].stageBottom.y <= anchors[l.从].stageTop.y;
      const 端 = (v, 出) => typeof v === 'object' ? v
        : anchors[v]?.[l.路 && !出 ? 'stageBottom' : l.竖 ? (出 === !往上 ? 'stageBottom' : 'stageTop') : (出 ? 'execR' : 'execL')];
      const a = 端(l.从, true), b = 端(l.到, false);
      if(!a || !b) continue;
      const [c, w] = 线色[l.色] || 线色.ink;
      const 挂砖 = typeof l.从 === 'string' && typeof l.到 === 'string';
      const 中 = (a.y + b.y) / 2;
      const 折 = Number.isFinite(l.折距), 绕 = !!l.路;
      const d = 绕 ? 绕路线(a, b, l.路) : 折 && l.竖 ? 竖直角线(a, b, l.折距, 折线圆角) : 折 ? 直角线(a, b, l.折距, 折线圆角)
        : !l.竖 ? 横线(a, b) : Math.abs(a.x - b.x) < .001 ? `M${a.x},${a.y} L${b.x},${b.y}` : `M${a.x},${a.y} C${a.x},${中} ${b.x},${中} ${b.x},${b.y}`;
      paths.push(`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"`
        + (挂砖 ? ` data-from="${esc(l.从)}" data-to="${esc(l.到)}" data-tint="${esc(c + '|' + w)}"${l.竖 ? ' data-vertical="1"' : ''}${折 ? ` data-elbow="${l.折距}"` : ''}${绕 ? ` data-route="${l.路.干},${l.路.横}"` : ''}` : ' data-keep=""') + '/>');
    }
    const 线 = paths.join('');
    if(线 !== 上回线 || (线 && !wires.firstChild)){ wires.innerHTML = 线; 上回线 = 线; }

    /* ---- 交互:点选 + 左右配对互亮 ----
       **能点的是「带」，不是「砖」。** 一块砖两条带是两个真会话,点哪条跳哪条;
       绑在砖上的话,点下带会冒泡到砖、选中上带 —— 而那是另一个会话。
       普通砖的顶栏和底栏不代表会话。总节点的正文和空白区域进入它的第一条会话。 */
    for(const 砖 of 新砖){
      砖.querySelector('[data-seat-toggle]')?.addEventListener('click', () => opts.onSeatToggle?.());
      for(const button of 砖.querySelectorAll('[data-seat-choice]'))
        button.addEventListener('click', () => opts.onSeatChoose?.(button.dataset.seatChoice, button));
      砖.querySelector('.node-seat-extension')?.addEventListener('keydown', event => {
        if(event.key === 'Escape' && T.rootSeat?.open){ event.stopPropagation(); opts.onSeatToggle?.(); }
      });
      for(const button of 砖.querySelectorAll('[data-work-section]'))
        button.addEventListener('click', () => opts.onOpenWorkSection?.(button.dataset.workSection));
      const health = 砖.querySelector('.node-seat-health');
      health?.addEventListener('focusout', event => { if(!health.contains(event.relatedTarget)) health.open = false; });
      health?.addEventListener('keydown', event => {
        if(event.key !== 'Escape' || !health.open) return;
        event.stopPropagation(); health.open = false; health.querySelector('summary').focus({preventScroll:true});
      });
      for(const button of 砖.querySelectorAll('[data-locate-state]')){
        button.addEventListener('click', () => {
          const state = button.dataset.locateState;
          const details = button.closest('details');
          if(details) { details.open = false; details.querySelector('summary')?.focus({preventScroll:true}); }
          opts.onLocateStatus(((T.fullTree || T).nodes || []).filter(n => 砖态(n) === state).map(n => n.node_id));
        });
      }
      砖.querySelector('.node-profile')?.addEventListener('click', () => opts.onOpenProfile(砖.dataset.brick));
      砖.querySelector('.node-root-chat')?.addEventListener('click', () => opts.onOpenRootChat());
      if(砖.classList.contains('nblueprint')) 砖.addEventListener('click', e => {
        if(e.target.closest('.node-seat-extension, details, button, a') || e.target.closest('.band')?.dataset.node) return;
        const id = byId[砖.dataset.brick]?.带们?.find(b => b.会话)?.会话 || 砖.dataset.brick;
        select(id); onSelect(id, 砖);
      });
    }
    新砖.flatMap(砖 => [...砖.querySelectorAll('.node-mark')]).forEach(button => {
      button.addEventListener('mousedown', e => e.stopPropagation());
      button.addEventListener('click', e => {
        e.stopPropagation();
        opts.onMark?.(button.dataset.number);
      });
    });
    新砖.flatMap(砖 => [...砖.querySelectorAll('.node-toggle')]).forEach(button => {
      button.addEventListener('mousedown', e => e.stopPropagation());
      button.addEventListener('click', e => {
        e.stopPropagation();
        onToggle(button.dataset.session, button.dataset.number, button.dataset.action, button);
      });
    });
    新砖.flatMap(砖 => [...砖.querySelectorAll('.band')]).forEach(el=>{
      const id = el.dataset.node;
      if(!id) return;
      el.addEventListener('mouseenter', ()=> mates(id).forEach(m=>m.classList.add('pairhi')));
      el.addEventListener('mouseleave', ()=> mates(id).forEach(m=>m.classList.remove('pairhi')));
      el.setAttribute('role', 'button'); el.tabIndex = 0;
      el.setAttribute('aria-pressed', String(id === selected));
      el.setAttribute('aria-label', el.textContent.trim());
      const activate = () => { select(id); onSelect(id, el); };
      el.addEventListener('click', activate);
      el.addEventListener('keydown', e => {
        if(e.target === el && (e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); activate(); }
      });
    });
    /* 镜像：悬停整块 ＝ 左右同一格互亮（镜像上没有带，靠 `data-brick` 认亲）；
       点目标那一格 ＝ 宿主打开那一格的工作文档（`onOpenDoc(位, 标题)`）。 */
    新砖.map(砖 => 砖缓存.get(砖.dataset.brick).镜).filter(Boolean).forEach(g=>{
      const id = g.dataset.brick;
      const 双 = () => stage.querySelectorAll(`[data-brick="${css(id)}"]`);
      g.addEventListener('mouseenter', ()=> 双().forEach(m=>m.classList.add('pairhi')));
      g.addEventListener('mouseleave', ()=> 双().forEach(m=>m.classList.remove('pairhi')));
      g.querySelectorAll('[data-pos]').forEach(it=>{
        const 开 = e => { e.stopPropagation(); onOpenDoc(it.dataset.pos, it.dataset.title); };
        it.addEventListener('click', 开);
        it.addEventListener('keydown', e => { if(e.key==='Enter'||e.key===' '){ e.preventDefault(); 开(e); } });
      });
    });
    /* 重画以后宿主不在场，选中态得自己补回来 */
    if(selected) select(selected);
    else 画选线(null);
    /* 重建、重排都会令浏览器丢焦点；全部排好后恢复，边界处落到仍可用的箭头。 */
    if(侧焦 && 侧焦.index >= 0){
      const buttons = [...(砖缓存.get(侧焦.id)?.侧栏?.querySelectorAll('button') || [])];
      (buttons[侧焦.index]?.disabled ? buttons.find(b => !b.disabled) : buttons[侧焦.index])?.focus({preventScroll:true});
    }
  }

  /* **选中／悬停落在砖的最外轮廓上，不落在带上、更不落在词块上。**
     2026-09-01 用户报的：原来砖和它的上带共用同一个 `data-node`，
     `.sel` 同时命中两个 —— 一块砖上出现两圈绿框。
     现在 `data-node` 只在带上；这儿拿到带再往上找它的砖。
     哪一条带被选中，用 `.selband` 轻标（只动 part 名那一格），不画第二个框。 */
  const 带们OF = id => stage.querySelectorAll(`.band[data-node="${css(id)}"]`);
  const mates = id => {
    const out = [];
    带们OF(id).forEach(b => { const z = b.closest('.nbrick,.ngbrick'); if(z) out.push(z); });
    return out;
  };

  function select(id){
    /* 换到一个折在里面的节点 → 它的上级一路展开再画（3.10）。**只在选中换人时做**：
       宿主每次刷新都拿同一个 id 来 select，那时不许把你刚折起的枝又撑开。 */
    if(id && id !== selected && T){
      const 砖 = 砖of(id), 折 = 折们();
      let 动 = false;
      for(let p = 砖 && 父[砖.node_id]; p; p = 父[p]) if(折.delete(p)) 动 = true;
      if(动){ 存折(折); selected = id; render(); }
    }
    stage.querySelectorAll('.sel').forEach(m=>m.classList.remove('sel'));
    stage.querySelectorAll('.selband').forEach(m=>m.classList.remove('selband'));
    selected = id;
    stage.querySelectorAll('.band[data-node]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.node === id)));
    画选线(id);
    if(!id) return;
    mates(id).forEach(m => m.classList.add('sel'));
    带们OF(id).forEach(b => b.classList.add('selband'));
  }

  /* 点中才画的跨区线（图景二"分成上下两个区"，用户选乙）：点中一块 Designer，为它做的 run 亮起来、各连一根；
     点中一个 run，连到它为的那块。从 run 右边横出、在框右边外面的那条道上竖着走、再横着进 Designer 右边；虚线、直角，一根一道。
     换人或取消选中就全收掉。这几根不挂 data-from／data-keep：图纸挪动时藏起来，停稳了照最后的位置再现。 */
  function 画选线(id){
    wires.querySelectorAll('[data-cross]').forEach(el => el.remove());
    stage.querySelectorAll('.relhi').forEach(m => m.classList.remove('relhi'));
    const 们 = id && 选线Of ? 选线Of(id) || [] : [];
    const 段们 = 们.map(l => {
      const a = 选锚[l.从]?.execR, b = 选锚[l.到]?.execR;
      if(!a || !b) return '';
      const y1 = a.y + (l.从偏 || 0), y2 = b.y + (l.到偏 || 0);
      return `<path data-cross="" d="M${a.x},${y1} H${l.绕} V${y2} H${b.x}" fill="none" stroke="var(--ink)" stroke-width="1.25" stroke-dasharray="4 3"/>`;
    }).join('');
    if(段们) wires.insertAdjacentHTML('beforeend', 段们);
    for(const l of 们) for(const k of [l.从, l.到]) stage.querySelectorAll(`[data-brick="${css(k)}"]`).forEach(m => m.classList.add('relhi'));
  }

  /* 整棵树按砖数一遍各状态有几块 —— 数的是**砖的外框听谁的**（`砖态`），跟眼睛在树上看到的颜色同一份判据，
     宿主不许自己再排一遍轻重。可传完整项目树计数，不改变当前呈现；省略时统计当前树。`{总, dead, done, idle, run, wait, ask, stop}` */
  const tally = (tree = T) => {
    const c = {总:0}; for(const k of STATES) c[k] = 0;
    for(const n of (tree && tree.nodes) || []){ c.总++; c[砖态(n)]++; }
    return c;
  };
  return {setData, render, select, tally,
          nodePos: id => lastPos[id] || null};
};

{ const tag = document.getElementById("blueprint-canvas/canvas.css") ?? document.createElement("style"); tag.id = "blueprint-canvas/canvas.css"; tag.textContent = "@scope (.bpc) { :scope {\n  --canvas:#FFFFFF; --surface:#FFFFFF; --canvas-overlay-fill:rgba(255,255,255,.72);\n  /* 左侧白色画布、右侧淡灰工作底、浅灰页签；全局顶栏单独使用黑白。 */\n  --workspace:#F6F6F6; --frame:#F0F0F0; --section:#E9E9E9;\n  --header-fill:#000000; --header-ink:#F5F5F5; --header-muted:#B8B8B8;\n  --header-line:#777777; --header-hover:#242424;\n  --anchor-fill:#595959; --anchor-hover:#656565; --anchor-muted:#D5D5D5;\n  --hairline:#E6E6E6; --line-strong:#CFCFCF;\n  --ink:#171717; --ink-2:#626262; --ink-3:#707070;\n  --sys-fill:#171717;  --sys-border:#9B9B9B;  --sys-ink:#FFFFFF;\n  /* 根位置用浅灰节点顶栏与中性边线；品牌、身份边线和选中提示各自取值。 */\n  --sys-head:#F0F0F0; --sys-muted:#C7C7C7;\n  --brand-border:#171717; --selection-line:#171717;\n  --topbar-h:44px; --tabs-h:32px; --trace-head-h:32px;\n  /* 工作清单、图纸、对话共用状态色。纸面留白，文字与小图标取深色。 */\n  --st-run-rail:#8FDDBD;  --st-run-paper:#FFFFFF;  --st-run-line:#171717;  --st-run-ink:#0B2820;\n  --st-done-rail:#14A177; --st-done-paper:#EAF4EF; --st-done-line:#C9E0D6; --st-done-ink:#183D2D;\n  --st-wait-rail:#E9A100; --st-wait-paper:#FFF7E2; --st-wait-line:#EFC24E; --st-wait-ink:#3A2600;\n  --st-idle-rail:#B4B4B4; --st-idle-paper:#E4E4E4; --st-idle-line:#B4B4B4; --st-idle-ink:#393E3A;\n  --st-ask-rail:#F2601C;  --st-ask-paper:#FFF0E6;  --st-ask-line:#F59A66;  --st-ask-ink:#3A1400;\n  --st-stop-rail:#D64535; --st-stop-paper:#FFF0EE; --st-stop-line:#F0897C; --st-stop-ink:#110300;\n  --st-dead-rail:#3C424A; --st-dead-paper:#22252A; --st-dead-line:#363B41; --st-dead-ink:#A7AFB7;\n  /* ===== 家具自己的「坏了 / 要你看一眼」—— **无色相** =====\n     颜色是节点状态的，家具一分不占。它靠明度、线宽说话：\n     正常文字 --ink-2，坏了的 --bad-ink（墨到底）；正常边线 --hairline，坏了的\n     --bad-line（重三档）；--bad-solid 是整块反白的错误卡。\n     2026-08-28：这一组是从 `--hold-*` 手里换下来的 —— 那是四角色时代节点身份的\n     粉色，被界面借去当\"出错\"，**一个颜色两个意思**，连同 --plan-* / --go-* /\n     --rise-* / --stop-card 一起删干净了。 */\n  --bad-fill:#F5F5F5; --bad-line:#707070; --bad-ink:#171717;\n  --bad-solid:#333333; --bad-solid-ink:#FFFFFF;\n  /* 轨迹表那几种 tag：靠**明度**分，不靠色相（原来借的是三种节点身份色）。 */\n  --tag-ctx:#EDEDED; --tag-msg:#F5F5F5; --tag-tool:#E0E0E0; --tag-line:#CFCFCF;\n  --pass:#2E7D43; --pass-tint:#E3F0E6;\n  --chip:#F5F5F5;\n  --edge-live:#B8B8B8; --edge-plan:#C8C8C8; --edge-dead:#4F4F4F;\n  --edge-goal:#8A8A8A;\n  --grid-minor:rgba(23,23,23,.035); --grid-major:rgba(23,23,23,.075);\n  --font-ui:-apple-system,system-ui,\"Segoe UI\",\"PingFang SC\",\"Microsoft YaHei UI\",\"Microsoft YaHei\",sans-serif;\n  --font-mono:ui-monospace,\"SF Mono\",Menlo,\"Cascadia Mono\",Consolas,monospace;\n  /* stream.css 要的四个别名(对话流渲染器用的那几个)。\n     色令牌两边同名,只有纸、两族字面、基线律在这边叫别的名字。 */\n  --paper:var(--canvas);\n  --font-text:var(--font-ui);\n  --font-mach:var(--font-mono);\n  --base:24px;    /* 一切竖向尺寸是它的整数倍或半数 */\n--workspace:var(--skin-canvas,#F6F6F6);--surface:var(--skin-surface,#FFF);\n--grid-major:var(--skin-grid,rgba(23,23,23,.075));--edge-live:var(--skin-wire,#B8B8B8);\n--hairline:var(--skin-line,#E6E6E6);--line-strong:var(--skin-control,#CFCFCF);\n--chip:var(--skin-soft,#F5F5F5);--selection-line:var(--skin-focus,var(--skin-action,#171717));\n--canvas:var(--skin-surface,#FFFFFF);--frame:var(--skin-soft,#F0F0F0);--section:var(--skin-line,#E9E9E9);\n--ink:var(--skin-ink,#171717);--ink-2:var(--skin-secondary,#626262);--ink-3:var(--skin-muted,#707070);\n--sys-head:var(--skin-soft,#F0F0F0);--sys-fill:var(--skin-spine,#171717);--sys-ink:var(--skin-spine-ink,#FFFFFF);\n--st-run-rail:var(--skin-st-run-rail,#8FDDBD);--st-run-paper:var(--skin-st-run-paper,#FFFFFF);--st-run-line:var(--skin-st-run-line,#171717);--st-run-ink:var(--skin-st-run-ink,#0B2820);--st-done-rail:var(--skin-st-done-rail,#14A177);--st-done-paper:var(--skin-st-done-paper,#EAF4EF);--st-done-line:var(--skin-st-done-line,#C9E0D6);--st-done-ink:var(--skin-st-done-ink,#183D2D);--st-wait-rail:var(--skin-st-wait-rail,#E9A100);--st-wait-paper:var(--skin-st-wait-paper,#FFF7E2);--st-wait-line:var(--skin-st-wait-line,#EFC24E);--st-wait-ink:var(--skin-st-wait-ink,#3A2600);--st-idle-rail:var(--skin-st-idle-rail,#B4B4B4);--st-idle-paper:var(--skin-st-idle-paper,#E4E4E4);--st-idle-line:var(--skin-st-idle-line,#B4B4B4);--st-idle-ink:var(--skin-st-idle-ink,#393E3A);--st-ask-rail:var(--skin-st-ask-rail,#F2601C);--st-ask-paper:var(--skin-st-ask-paper,#FFF0E6);--st-ask-line:var(--skin-st-ask-line,#F59A66);--st-ask-ink:var(--skin-st-ask-ink,#3A1400);--st-stop-rail:var(--skin-st-stop-rail,#D64535);--st-stop-paper:var(--skin-st-stop-paper,#FFF0EE);--st-stop-line:var(--skin-st-stop-line,#F0897C);--st-stop-ink:var(--skin-st-stop-ink,#110300);--st-dead-rail:var(--skin-st-dead-rail,#3C424A);--st-dead-paper:var(--skin-st-dead-paper,#22252A);--st-dead-line:var(--skin-st-dead-line,#363B41);--st-dead-ink:var(--skin-st-dead-ink,#A7AFB7); } /* 节点树的组件样式 —— studio.html 用。token（--st-* 等）由宿主页面定义;\n   本文件只写组件,不写页面家具。\n   视觉裁决见 DESIGN_GUIDE;状态语义（七态判据）见「节点状态灯」定稿 § 6。\n\n   2026-08-28 换血:\n     · 状态不再是贴上去的一块色,是**整张卡** —— 纸、边、字、状态条,四件一起动\n     · 身份格**去色** —— 色相从「不变的身份」手里收回来,全部交给「会变的状态」\n     · 删掉四角色时代的死件:PLAN/GO/RISE/HOLD 配色、判定合并格、会师磁块、\n       档位标、life:'stop' 那一整支 —— 服务端从来没发过那些值\n   ---------------------------------------------------------------- */\n\n/* ---- 执行卡:flex 行,直角,1px 边;格间以 border-left 共线 ---- */\n/* ══ 节点砖（`DESIGN_GUIDE.md` 三）══ 顶栏 ＋ 1–2 条 part 带 ＋ 底栏 ══\n   ⚠️ **类名前缀 `n`（节点）不能去掉。** 光叫 `.brick` 会撞上\n   `studio.html:933` 那张新建项目表单（`<form class=\"brick np\">`）——\n   2026-09-01 真事：`.brick{position:absolute}` 把那张表打成绝对定位，\n   它当场塌了、变窄、滚不动，把「新建项目」按钮吞了。 */\n.nbrick,.ngbrick{position:absolute;display:flex;flex-direction:column;\n      background:var(--surface);border:1px solid var(--ink);cursor:pointer}\n.ngbrick{border-style:dashed;border-color:var(--edge-goal);background:transparent;\n      opacity:.58}\n/* 兑现了才亮起来 —— **全图唯一会虚变实的东西**，它该抢回注意力。 */\n.ngbrick.g-done{opacity:1}\n\n/* 顶栏：号 ＋ 名字。**一块砖只有一个**。\n   **20 高，跟底栏同厚**（DESIGN_GUIDE 3.1／3.6）—— 收窄之后砖上唯一\"宽\"的\n   东西就是那几条 part 带，那正是该被看见的部分。 */\n.bhead{height:20px;flex:none;display:flex;align-items:center;gap:8px;padding:0 10px;\n       border-bottom:1px solid rgba(23,23,23,.13)}\n.bhead .num{font:600 10px/1 var(--font-mono);font-style:normal;color:var(--ink-2);\n       min-width:20px}\n.bhead .bname{font:600 12px/1 var(--font-ui);color:var(--ink);\n       overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1}\n/* run 节点在名字右边标一个 run（删 2）：砖的画法和 print 一样，只多这一小签。 */\n.bhead .btype{flex:none;padding:1px 4px;border:1px solid rgba(23,23,23,.2);\n       font:600 9px/1 var(--font-mono);letter-spacing:.2px;color:var(--ink-2)}\n\n/* part 带。**中缝浅灰，不显眼** —— 它是一块砖内部的分带，不是两块砖之间的边。 */\n.band{height:40px;flex:none;display:flex;border-top:1px solid rgba(23,23,23,.08)}\n.band:first-of-type{border-top:none}\n/* **一律 40，几条带都一样**（2026-09-16 用户：砖太高，够宽松地放下两行就行）。\n   两行正文（16 ＋ 1 ＋ 15）只占 32，上下各余 4。原来单带那一档是 60，\n   里头 27px 是空的 —— 那 20px 白高就是砖看着笨重的原因。\n   ⚠️ 判据仍是「这块砖有几条带」，**不是座位名**（禁令 12）。 */\n.nbrick .band .txt,.ngbrick .band .txt{gap:1px}\n.band>.cell{border-left:1px solid rgba(23,23,23,.08)}\n.band>.cell:first-child{border-left:none}\n.band .pn{width:40px;font:600 10px/1 var(--font-mono);letter-spacing:.2px;color:var(--ink-2)}\n.ngbrick .band .pn{width:40px}\n.band .txt{flex:1;align-items:flex-start;padding:0 10px;gap:2px;min-width:0}\n.band .r1{font:600 12px/16px var(--font-ui);color:var(--ink);\n       overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}\n.band .r2{font:11px/15px var(--font-ui);color:var(--ink-2);\n       overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}\n\n/* 底栏：左边拍子轨，右边兑现条 */\n.bfoot{height:20px;flex:none;display:flex;align-items:center;gap:6px;padding:0 10px;\n       border-top:1px solid rgba(23,23,23,.08)}\n.bfoot .trk{display:flex;align-items:center;gap:3px}\n.bfoot .pip{width:7px;height:7px;font-style:normal;\n       border:1px solid var(--ink-3);background:transparent}\n.bfoot .pip.on{background:var(--ink-2);border-color:var(--ink-2)}\n.bfoot .sep{width:1px;height:9px;margin:0 4px;background:var(--ink-3);font-style:normal}\n.bfoot .lab{font:10px/1 var(--font-mono);color:var(--ink-2)}\n.bfoot .bar{flex:1;height:4px;background:rgba(23,23,23,.08)}\n.bfoot .bar>b{display:block;height:100%;background:var(--ink-3)}\n\n/* Blueprint 位置：浅灰顶栏 ＋ 中性细边，保持轻微的位置区分。\n   位置边与状态边并排写在 `.o-*` 那一段；状态仍由带的纸面、状态条与外晕表达。 */\n.nroot .bhead{background:var(--sys-head)}\n/* Blueprint 那一格的顶栏印的是 `blueprint` 不是号（渲染器的 `顶号()`）——\n   大写跟 part 名同一条路，走 capitalize，不在 JS 里拼字符串。 */\n.nroot .bhead .num{text-transform:capitalize}\n\n.cell{display:flex;flex-direction:column;align-items:center;justify-content:center;\n      border-left:1px solid currentColor;flex:none}\n\n/* 一格两带:Blueprint 在上、它的 Helm 在下(2026-08-31 用户裁定「折成一张卡」)。\n   **两带是两个真会话** —— 各自的状态类、各自可点、各自高亮;\n   合成一张卡靠的只是把中间那条边收掉,不是把它们合成一个 DOM。\n   下带的顶边由上带的底边充当,所以下带不再画自己的顶边(否则中间是两条线)。 */\n\n/* 状态条:1 个磁块的半步(20px),与卡共边、满卡高。\n   它是整卡那身衣服上最实的一块 —— 缩到 30% 全树只剩它认得出。 */\n.rail{width:20px;font:600 10px/1 var(--font-mono);color:#FFF;\n      overflow:hidden;position:relative}\n.rail>i{font-style:normal;position:relative;z-index:1}\n\n/* part 名那一格:**纸上压暗的一格**,不是一块颜色。跨七个状态永远同一副样子。\n   **Blueprint 不靠它区分** —— Blueprint 位置走浅灰顶栏＋中性细边。\n\n   ── 印什么（DESIGN_GUIDE 3.1，2026-09-03 用户裁定）──\n   **座位 key 原样印，英文，首字母大写**：`Blueprint` / `Helm` / `Course` / `Run`。\n   **一张表都没有** —— 大写靠 `capitalize`，名字靠 key 本身。\n   加一个新座位不用回这儿登记任何东西（禁令 12）。\n   （唯一一条别名 `blueprint → print`，09-03 定的，为了塞进 40px：\n   顶栏已经印了全名 `Blueprint`，带上再印一次就是同一个词上下贴着。\n   ⚠️ 那个 `print` 是把 `blue|print` 截短，**不是座位名** —— 座位 09-18 改叫 `plan` 了，这一条不跟着改。）\n\n   宽度 40 装得下最长的 `Course`（6 字）—— `blueprint` 在这儿印的是缩写 `Print`。\n   ⚠️ 这一格**没有 `overflow:hidden`**：装不下的时候是漫出来压到正文上，不是截断。 */\n.pn{width:40px;font-size:10px;font-weight:600;letter-spacing:.2px;white-space:nowrap;\n     text-transform:capitalize;\n     background:rgba(23,23,23,.05);color:var(--ink-2)}\n.txt{flex:1 1 auto;align-items:stretch;justify-content:center;padding:0 10px;min-width:0}\n\n/* ================= 七个状态:整条 part 带 ＋ 砖的外轮廓 =================\n   判据在服务端,这里一个字都不判断 —— 认的只有 node.状态 那一个字符串。\n   加第八个状态时:这里加两条规则(`.s-` 一条、`.o-` 一条)、宿主加一组 token,\n   渲染器一个字不改。\n\n   **分工只有一句：`.s-` 在带上，管纸 · 状态条 · 文字明度；\n   `.o-` 在砖上，管边宽 · 虚实 · 外晕。**\n   一块砖两条带各画一圈边就成了四个框，而它是一块砖（DESIGN_GUIDE 3.3）。\n   两条带状态不同时 `.o-` 取**视觉重量最重的那一条** —— 算在 `mirror-render.js`\n   的 `砖态()` 里，这儿只认它算出来的那个字符串。 */\n/* 未启动（2026-10-25 用户：没跑过、在等的就是未启动；跑过、在等的是暂停）：现在就是登记在表里、还没派出的块。\n   纯灰纸、灰条、不印字形，整块半透明（`.o-idle`）——跟等其他节点的金纸 ⏸ 分开。DESIGN_GUIDE 3.3。 */\n.s-idle{background:var(--st-idle-paper)}\n.s-idle .rail{background:var(--st-idle-rail);color:var(--st-idle-ink)}\n.s-idle .pn{background:rgba(0,0,0,.05);color:#7A7A7A}\n.s-idle .r1{color:#6E6E6E}.s-idle .r2{color:#8E8E8E}\n\n.s-run{background:var(--st-run-paper)}\n.s-run .rail{background:var(--st-run-rail);color:var(--st-run-ink)}\n\n.s-wait{background:var(--st-wait-paper)}\n/* 2026-09-13 从冷灰换成原来「等你回应」那身金（DESIGN_GUIDE 2.2）。\n   正文字色不再压灰 —— 跟原来金纸上一样用默认墨色。 */\n.s-wait .rail{background:var(--st-wait-rail);color:var(--st-wait-ink)}\n\n.s-done{background:var(--st-done-paper)}\n/* 字形取条色上对比度更高的那一端:深条用纸色字形,浅条用墨色字形 */\n.s-done .rail{background:var(--st-done-rail);color:var(--st-done-paper)}\n.s-done .r1{color:#4C5A54}.s-done .r2{color:#7E8C86}\n\n.s-ask{background:var(--st-ask-paper)}\n.s-ask .rail{background:var(--st-ask-rail);color:var(--st-ask-ink)}\n\n.s-stop{background:var(--st-stop-paper)}\n.s-stop .rail{background:var(--st-stop-rail);color:var(--st-stop-ink)}\n\n.s-dead{background:var(--st-dead-paper)}\n.s-dead>.cell{border-left-color:rgba(255,255,255,.09)}\n.s-dead .rail{background:var(--st-dead-rail);color:var(--st-dead-ink)}\n.s-dead .pn{background:rgba(255,255,255,.06);color:#8C8C8C}\n.s-dead .r1{color:#7B838C}.s-dead .r2{color:#5A616A}\n\n/* 名册去掉的分支保留入口，执行卡与目标镜像整张压灰。 */\n.s-gone{background:#ECEEEF;color:#7B838C}\n.s-gone .rail{background:var(--st-idle-rail);color:var(--st-idle-ink)}\n/* 外部 run 的角标（叶 6，2026-10-18 用户选 C）：骑在上边框右侧，一半露在砖外；墨底反白，不加色相。 */\n.nbrick .xtag{position:absolute;right:8px;top:-9px;z-index:2;height:16px;padding:0 6px;display:grid;place-items:center;\n      background:var(--ink);color:var(--surface);font:700 9px/1 var(--font-mono);letter-spacing:.06em;white-space:nowrap}\n.nbrick.o-gone,.ngbrick.g-gone{border:1px solid #A8ADAE;filter:grayscale(1);opacity:.55;box-shadow:none}\n\n/* ── 边线那一半：**落在砖的最外轮廓上**（DESIGN_GUIDE 3.3 那张表的「边」一列）──\n   2026-09-03 补的。原来这七条写在 `.s-*` 里，被文件末尾那两级选择器整体压掉 ——\n   于是**七个状态的边一条都没生效**：砖的外框永远是 `1px solid var(--ink)`，\n   而「等你回应」的外晕挂在带上，读作\"半张卡在呼吸\"。 */\n.nbrick.o-run{border:1px solid var(--st-run-line)}          /* 全树的基准线 */\n.nbrick.o-wait{border:1px solid var(--st-wait-line)}\n.nbrick.o-done{border:1px solid var(--st-done-line)}\n.nbrick.o-idle{border:1px solid var(--st-idle-line);box-shadow:none;background:var(--st-idle-paper)}\n/* 11-21：没开始的卡是实的、点得进（章程定了，等派活或你开口）；只有你加的、上一级还没定章程的那块（灰）画虚、半透明。 */\n.nbrick.o-idle.is-gray{border-style:dashed;opacity:.6}\n.nbrick.o-idle .bhead .num,.nbrick.o-idle .bhead .bname{color:#7A7A7A}\n.nbrick.o-dead{border:1px solid var(--st-dead-line)}\n/* 待确认（11-25）：它交了东西请你看，不是问你问题——借「等待」那套黄，不呼吸；条上是「!」不是「?」。待回答照旧橙色。 */\n.nbrick.is-confirm{--st-ask-rail:var(--st-wait-rail);--st-ask-paper:var(--st-wait-paper);--st-ask-line:var(--st-wait-line);--st-ask-ink:var(--st-wait-ink)}\n.nbrick.o-ask{border:1.5px solid var(--st-ask-line);\n       box-shadow:0 0 0 3px color-mix(in srgb,var(--st-ask-rail) 22%,transparent)}\n.nbrick.o-stop{border:1.5px solid var(--st-stop-line);\n        box-shadow:0 0 0 3px color-mix(in srgb,var(--st-stop-rail) 20%,transparent)}\n/* Blueprint 位置的中性细边压过状态边 —— 它是**位置**的标记，不是第八种状态。 */\n.nbrick.nroot,.ngbrick.nroot{border-color:var(--sys-border)}\n\n/* ================= 动效预算:两份,形态必须不同 =================\n   ① 运行中 = 三格波。条子正中竖排三格,亮度像水波推过去。\n      **只动 opacity 的连续插值** —— 写成硬开硬关就是一秒四帧的定格,不是动画。\n      它自己会动,所以运行中不印字形:动本身就是字形。 */\n.ld{display:block;position:relative}\n.ld b{background:currentColor;display:block}\n.ld-wave{display:flex;flex-direction:column;gap:2px;width:4px}\n.ld-wave b{width:4px;height:4px;opacity:.26;animation:wave 1.4s ease-in-out infinite}\n.ld-wave b:nth-child(2){animation-delay:.19s}\n.ld-wave b:nth-child(3){animation-delay:.38s}\n@keyframes wave{0%,64%,100%{opacity:.26} 32%{opacity:1}}\n/* 减少动态效果时露出来的兜底字形;只有后代在跑(echo)时也是它 */\n.rail>.fb{display:none}\n.s-run.echo .ld{display:none}\n.s-run.echo .rail>.fb{display:block}\n\n/* ② 等你回应 = **整块砖**外圈的呼吸。有面积、有颜色、会胀会缩。\n      两种动一眼分得出:一个 10px 见方在条子里,一个在砖外面胀缩。\n      2026-09-03 从带挪到砖 —— 3.3 写的是\"整卡呼一下\",不是半张卡。 */\n@keyframes call{0%,100%{box-shadow:0 0 0 3px color-mix(in srgb,var(--st-ask-rail) 22%,transparent)}\n                50%    {box-shadow:0 0 0 5px color-mix(in srgb,var(--st-ask-rail) 46%,transparent)}}\n.nbrick.o-ask.live{animation:call 2.8s ease-in-out infinite}\n\n@media (prefers-reduced-motion:reduce){\n  .ld{display:none}\n  .rail>.fb{display:block}\n  .nbrick.o-ask.live{animation:none}\n}\n\n/* ---- 镜像(右半，`DESIGN_GUIDE.md` 3.5，2026-09-29 用户：「镜像表示目标」)：顶栏 ＋ 一格目标 ----\n   虚线 = 这一格还没交差。中性无色相 —— 色相只属于状态。\n   **目标那一格 40 高**，跟砖的带一样：最多两行，再长的悬停读全文。点得开的（有工作文档）给手型。 */\n.ngbrick .bhead{border-bottom-style:dashed}\n.ngbrick .goal{flex:1;min-height:0;padding:4px 10px;font:12px/16px var(--font-ui);color:var(--ink-2);\n      overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;word-break:break-all}\n.ngbrick .goal[data-pos]{cursor:pointer}\n.ngbrick .goal[data-pos]:hover{background:rgba(23,23,23,.04)}\n.ngbrick .goal[data-pos]:focus-visible{outline:1.5px solid var(--selection-line);outline-offset:-3px}\n/* **外框算在砖高里**（2026-09-17 用户报：总节点那圈框底下有一点没包住）。\n   全页 `box-sizing:border-box`，布局给的高 ＝ 顶栏 ＋ 带 × n（＋底栏），**没算上下两道边**；\n   里面的格子又是定高的，于是最底下那一格从边框底下漏出两道边那么厚。\n   竖向照横向办：**带让出这两道边**（镜像的目标格本来就是 `flex:1`），砖的外廓、连线落点一个像素都不动。\n   顶栏、底栏是定高零件，不让。（写在 `.band{flex:none}` 后面，靠先后压过它） */\n.nbrick>.band{flex-shrink:1;min-height:0}\n/* 只跟两件事走 —— **没交差就不许变实**（全图唯一会虚变实的东西） */\n.ngbrick.g-done{border-style:solid;border-color:var(--st-done-line);background:var(--st-done-paper)}\n.ngbrick.g-done .bhead{border-style:solid;border-color:var(--st-done-line)}\n.ngbrick.g-done .goal{color:var(--ink)}\n.ngbrick.g-dead{border-color:#4A5058}\n.ngbrick.g-dead .goal{color:#6E757C}\n\n/* ---- 交互 ---- */\n.pairhi{outline:1.5px solid var(--line-strong);outline-offset:1px}\n/* 选中属于视口，不借用状态色。保留细轮廓与 part 格内嵌框，避免过去被否定的 3px 重黑边。 */\n.sel{outline:1.5px solid var(--selection-line);outline-offset:1px;z-index:3}\n.nbrick .band[data-node]:focus-visible{outline:1.5px solid var(--selection-line);outline-offset:-3px}\n.nbrick .band.s-dead[data-node]:focus-visible{outline-color:#E6E6E6}\n\n/* ── 带只吃「纸色·状态条·文字明度」，**边线与外晕全归砖的最外轮廓**（`.o-*`）──\n   一块砖两条带各画一圈边 ＝ 人眼看见四个框，而它是一块砖。\n   （2026-09-01 用户报：「所有词块边缘都有绿色的框」。）\n   这两条兜底留着：带上任何一条 `border` 都从这儿被清掉，\n   免得以后有人往 `.s-*` 里加边、又悄悄不生效。 */\n.nbrick .band,.ngbrick .band{border:0;border-top:1px solid rgba(23,23,23,.08)}\n.nbrick .band:first-of-type,.ngbrick .band:first-of-type{border-top:0}\n\n/* 选中的是哪一条带 —— **轻标，不画第二个框**（框只在最外轮廓上）。\n\n   ⚠️ **别碰带的纸**（2026-09-05 用户两报，第二报否掉了第一报的做法）。\n   第一次我把整条带压深 6%，面积是大了六倍，但**带的纸就是状态那条通道**\n   （`.s-run` / `.s-done` / `.s-ask`… 每一档一种纸色）—— 洒一层灰上去，\n   等于用\"我在看哪一条\"盖掉了\"它现在怎么样\"，拿信息换了个记号。**不划算。**\n\n   小面积靠的是对比度，大面积才靠浓度 —— 一开始拿 12% 洒水去救一个 40×40 的格子，\n   方向就搞反了。试过整格反相（墨底白字），用户否了：一块实心黑压在卡里太重。\n\n   现在是**内嵌一圈细框**：`outline` ＋ 负 offset，框画在格子里面，\n   **不占布局、不改一个像素的盒子**，也不碰任何一块纸 —— 状态色一样不少。\n   读起来像表单的聚焦环：这一格被选中了，而不是这一格变成了别的东西。\n\n   ⚠️ 这不违反「带不画自己的边」那一条：那条说的是**砖的最外轮廓只许有一圈**\n   （两条带各画一圈 ＝ 人眼看见四个框）。这一圈落在词块**里面**，是格子的记号，\n   不是砖的边，也不参与那圈轮廓。\n\n   深纸那一档（`.s-dead`）墨色框看不见，换浅色。 */\n.selband .pn{outline:1.5px solid var(--selection-line);outline-offset:-3px;color:var(--ink)}\n.selband.s-dead .pn{outline-color:#E6E6E6;color:#E6E6E6}\n\n/* ══ PULSE 一条带（`DESIGN_GUIDE.md` 3.8）════════════════════════════════\n   整棵树往前走的那一下的总闸。压在 Blueprint 砖头上，一根引下线接进去。\n\n   **形状是砖的一条 part 带被切下来单用**（2026-09-10 用户在四版里挑的）：\n   三格 `[状态条 20][Pulse 44][ON 76]`，格间 `border-left` 共线 ——\n   跟砖上那两条带一模一样的语法，所以它跟这张脸是一家人。\n\n   ⚠️ **它读不成一个节点，靠四样**：没有顶栏（没有号、没有名字）、没有底栏\n   （没有拍子轨）、只有 40 高（砖最矮 80）、**引下线是直的一根竖线、没有箭头**\n   （砖与砖之间那些是带箭头的贝塞尔）。四样缺一就会被当成树上多了一格。\n\n   **一点色相都没有**（2.1／禁令 5）：它是家具。开关两态靠**明度**说话 ——\n   开着白纸墨字，关着整块反白（`--bad-solid`，那是裁决文件本来就给家具留的令牌）。\n   想给它上绿／上红先回 2.2 回答一句：翡翠已经是「运行中」、珊瑚已经是「停止」，\n   **一个色相两个意思 ＝ 两个都不成立。**\n\n   **也没有动效**（禁令 7，预算三份已满）。给开着那态加一颗跳动的点会跟顶栏那颗\n   呼吸的圆灯撞：一个说\"后台有东西在跑\"，一个说\"心跳开着\"，两颗一样的呼吸点\n   读不出区别 —— 那正是禁令 7 的后半句（形态必须不同）。\n\n   ⚠️ **关着比开着重，这是有意的**：关着 ＝ 没有人会被叫醒 ＝ 整棵树一动不动\n   **而且不报错**。安静必须看得见，否则就是装死（图景禁令 3）。 */\n.npz{position:absolute}\n/* ── Model 带（2026-09-15 用户选 A1，`DESIGN_GUIDE.md` 3.8b）──────────────\n   树顶最上面一条**分段按钮**：`[Model 40][模型名 ▾][档位 ▾ 48]`，220 × 32（2026-09-24 用户：跟下面几条一起调小一点点）。\n   跟 PULSE 同一套带的语法（格间共线、`Model` 那格走 part 名那条路），**但没有状态条、没有色相** ——\n   它不是开关，是两个能点的下拉。能点靠三样：每段自带 ▾、悬停整段灰底、点开那段反白＋菜单从它正下方长出来。 */\n.nmodel{position:absolute;display:flex;background:var(--surface);border:1px solid var(--ink);\n  font-family:var(--font-mono);user-select:none}\n.nmodel>div{display:flex;align-items:center;border-left:1px solid rgba(23,23,23,.08)}\n.nmodel>div:first-child{border-left:none}\n.nmodel .pn{width:40px;justify-content:center;font:600 11px/1 var(--font-mono);letter-spacing:.2px;color:var(--ink-2)}\n.nmodel .seg{justify-content:space-between;gap:6px;padding:0 8px;font-size:11px;color:var(--ink);cursor:pointer;min-width:0}\n.nmodel .seg.m{flex:1}\n.nmodel .seg.e{width:48px;padding:0 7px}\n.nmodel .seg span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.nmodel .seg i{font-style:normal;font-size:11px;flex:none}\n.nmodel .seg:hover{background:var(--chip)}\n.nmodel .seg:focus-visible{outline:1.5px solid var(--selection-line);outline-offset:-3px}\n.nmodel .seg.open{background:var(--ink);color:var(--surface)}\n.nmodel .seg.open:focus-visible{outline-color:var(--surface)}\n.nmodel .seg.dead{cursor:default;color:var(--ink-3)}\n.nmodel .seg.dead:hover{background:none}\n/* 菜单：从点开那一段正下方长出来，跟那段左对齐、至少同宽；当前那一项反白 */\n.nmenu{position:absolute;z-index:5;background:var(--surface);border:1px solid var(--ink);border-top:none;\n  font:11px/1 var(--font-mono);color:var(--ink)}\n.nmenu div{padding:8px 10px;border-top:1px solid rgba(23,23,23,.06);cursor:pointer;white-space:nowrap}\n.nmenu div:hover{background:var(--chip)}\n.nmenu div:focus-visible{outline:1.5px solid var(--selection-line);outline-offset:-3px}\n.nmenu div.on{background:var(--ink);color:var(--surface)}\n.nmenu div.on:focus-visible{outline-color:var(--surface)}\n.npulse{display:flex;width:144px;height:32px;background:var(--surface);\n      border:1px solid var(--ink);cursor:pointer;user-select:none}\n.npulse>.cell{border-left:1px solid rgba(23,23,23,.08)}\n.npulse>.cell:first-child{border-left:none}\n/* ── 状态条那一格：**全场唯一一件带色相的家具**（2026-09-10 用户裁定，见 2.3 那条例外）──\n   翡翠＝系统自己在推进，珊瑚＝停住了。**跟砖上 `.s-run`／`.s-stop` 是同一个意思**，\n   只是升到了总闸这一层 —— 所以它不是「一个色相两个意思」，判据在 2.3。\n   ⚠️ **实色只许出现在这 20px 上**（2.2 那条），纸、边、字一律不许跟着上色：\n   纸和边还归「关着比开着重」那件事管，颜色一插手，重量就没人扛了。\n   字形取纸色（3.3：深条用纸色字形）—— 两族的条都是深的。 */\n.npulse .rail{width:20px;background:var(--st-run-rail)}\n.npulse .rail i{font-style:normal;font-size:9px;color:var(--st-run-ink)}\n/* `Pulse` 那一格走 mono ＋ `capitalize`，**跟 part 名（`Plan`／`Dock`）同一条路**\n   —— 它在那一格的位置上，就该长成那一格的样子。 */\n.npulse .pn{width:64px;font:600 11px/1 var(--font-mono);letter-spacing:.2px;\n      color:var(--ink-2);text-transform:capitalize}\n.npulse .st{flex:1;font:600 11px/1 var(--font-mono);letter-spacing:1.2px;color:var(--ink)}\n.npulse:hover{background:var(--chip);border-color:var(--ink)}\n.npulse:focus-visible{outline:1.5px solid var(--selection-line);outline-offset:-3px}\n/* 右边那一行是**后果**，不是状态的第二份表示 —— 状态在带里那一格（ON／OFF）。 */\n.npz .psay{position:absolute;left:154px;top:9px;font:11px/15px var(--font-ui);\n      color:var(--ink-3);white-space:nowrap}\n/* 引下线：树上边线那一族的灰（`--edge-live`）。**断了就是断了。** */\n.npz .pdrop{position:absolute;left:80px;top:32px;width:1px;height:20px;\n      background:var(--edge-live)}\n\n/* ── Stop 带：PULSE 正下方，格式全抄 PULSE 开着那一态；状态条恒珊瑚 ── */\n.nkz{position:absolute;z-index:1}\n.nkz .ksay{position:absolute;left:154px;top:9px;font:11px/15px var(--font-ui);\n      color:var(--ink-3);white-space:nowrap}\n.nkill{display:flex;width:144px;height:32px;background:var(--surface);\n      border:1px solid var(--ink);cursor:pointer;user-select:none}\n.nkill>.cell{display:flex;align-items:center;justify-content:center;border-left:1px solid rgba(23,23,23,.08)}\n.nkill>.cell:first-child{border-left:none}\n.nkill .rail{width:20px;background:var(--st-stop-rail)}\n.nkill .rail i{font-style:normal;font-size:9px;color:var(--st-stop-ink)}\n.nkill .pn{width:64px;font:600 11px/1 var(--font-mono);letter-spacing:.2px;\n      color:var(--ink-2);text-transform:capitalize}\n.nkill .st{flex:1;font:600 11px/1 var(--font-mono);letter-spacing:1.2px;color:var(--ink)}\n.nkill:hover{background:var(--bad-solid);border-color:var(--bad-solid)}\n.nkill:hover>.cell{border-left-color:rgba(255,255,255,.12)}\n.nkill:hover .pn{color:#C6C6C6}\n.nkill:hover .st{color:var(--bad-solid-ink)}\n.nkill:focus-visible{outline:1.5px solid var(--selection-line);outline-offset:-3px}\n.nkill:hover:focus-visible{outline-color:var(--bad-solid-ink)}\n.nkill.busy{cursor:progress}\n\n/* ── Start 带：Stop 正下方，格式全抄 Stop；状态条恒翡翠（＝在推进那个意思，跟 PULSE 开着同色）。\n   悬停用中性浅灰；启动语义由状态条表达。 */\n.nstart{display:flex;width:144px;height:32px;background:var(--surface);\n      border:1px solid var(--ink);cursor:pointer;user-select:none}\n.nstart>.cell{display:flex;align-items:center;justify-content:center;border-left:1px solid rgba(23,23,23,.08)}\n.nstart>.cell:first-child{border-left:none}\n.nstart .rail{width:20px;background:var(--st-run-rail)}\n.nstart .rail i{font-style:normal;font-size:9px;color:var(--st-run-ink)}\n.nstart .pn{width:64px;font:600 11px/1 var(--font-mono);letter-spacing:.2px;\n      color:var(--ink-2);text-transform:capitalize}\n.nstart .st{flex:1;font:600 11px/1 var(--font-mono);letter-spacing:1.2px;color:var(--ink)}\n.nstart:hover{background:var(--chip)}\n.nstart:focus-visible{outline:1.5px solid var(--selection-line);outline-offset:-3px}\n.nstart.busy{cursor:progress}\n\n/* ── 三条总闸的「键座」（2026-09-17 用户从六个方案里挑的 C）──\n   底边加厚到 3px 当键座；按下去底边回到 1px、整条下沉 2px、高度少 2px ——\n   **下沿不动，只有键面落下去**，像硬件面板上的键。没有投影、没有 transition（动效预算一格不占）。\n   悬停沿用各自的明度关系（PULSE 与 Start 浅灰底、Stop 整块反白），这里不碰。\n   执行中（`.busy`）保持按下去的样子 ＝ 这一下还没做完。 */\n.npulse,.nkill,.nstart{border-bottom-width:3px}\n.npulse:active,.nkill:active,.nstart:active,.nkill.busy,.nstart.busy{\n  border-bottom-width:1px;height:30px;transform:translateY(2px)}\n\n/* ── 关着：整块反白 ＋ 引下线断开 ── */\n.npulse.off{background:var(--bad-solid);border-color:var(--bad-solid)}\n.npulse.off>.cell{border-left-color:rgba(255,255,255,.12)}\n.npulse.off .rail{background:var(--st-stop-rail)}\n.npulse.off .rail i{color:var(--st-stop-ink)}\n.npulse.off .pn{color:#C6C6C6}\n.npulse.off .st{color:var(--bad-solid-ink)}\n.npulse.off:focus-visible{outline-color:var(--bad-solid-ink)}\n.npz.off .psay{color:var(--bad-ink)}\n/* 断口 ＝ **上下各一截、中间是空的**。只画下半截会读成\"一根短线\"，\n   而要说的是\"这根线断了\" —— 两截加一个豁口才是断，一截只是短。 */\n.npz.off .pdrop{background:none;\n      background-image:linear-gradient(var(--bad-line),var(--bad-line)),\n                       linear-gradient(var(--bad-line),var(--bad-line));\n      background-size:1px 6px,1px 6px;\n      background-repeat:no-repeat,no-repeat;\n      background-position:0 0,0 100%}\n\n/* ══ 分叉结（`DESIGN_GUIDE.md` 3.10）══════════════════════════════════\n   **砖的一格**：砖加宽 20、右边让出一条（`.haskn`），这一格画在砖里面（2026-09-17 用户：「变成词块的一部分」）。\n   外框、选中框、光晕全是砖自己的一整圈 —— 第一版画在砖外面去继承那一圈，选中框和光晕在接缝处总差一点。\n   左边那道是砖内部的中缝 —— 跟带与带之间同一个浅灰。\n   折起时整枝计数挂在这一格右边正中（`.nfold`）。家具：无色相，色相只在计数的小方块上。 */\n.nbrick.haskn{padding-right:20px}\n.nknot{position:absolute;right:0;top:0;bottom:0;width:20px;\n  display:flex;align-items:center;justify-content:center;\n  background:var(--surface);border-left:1px solid rgba(23,23,23,.13);\n  font:9px/1 var(--font-mono);color:var(--ink);cursor:pointer;user-select:none}\n.nknot:hover{background:var(--chip)}\n.nknot:focus-visible{outline:1.5px solid var(--selection-line);outline-offset:-3px}\n.nfold{position:absolute;z-index:2;height:20px;box-sizing:border-box;display:flex;align-items:stretch;\n  background:var(--surface);border:1px solid var(--ink);font:10px/1 var(--font-mono);color:var(--ink);\n  cursor:pointer;user-select:none;white-space:nowrap}\n.nfold>span{display:flex;align-items:center}\n.nfold:hover{background:var(--chip)}\n.nfold:focus-visible{outline:1.5px solid var(--selection-line);outline-offset:-3px}\n.nfold .tot{padding:0 6px;font-weight:600;font-size:11px}\n.nfold .cnt{gap:8px;padding:0 8px;border-left:1px solid rgba(23,23,23,.08);color:var(--ink-2)}\n.nfold .cnt span{display:flex;align-items:center;gap:3px}\n.nfold .cnt i{width:8px;height:8px;flex:none}\n\n }\n.bpc{--bpc-overlay-top:16px;--root-spine-width:26px;position:absolute;inset:40px 0 0;overflow:hidden;overflow:clip;background:var(--skin-canvas,#fff);color:#171717;font:13px/1.5 -apple-system,system-ui,\"Segoe UI\",\"PingFang SC\",\"Microsoft YaHei UI\",\"Microsoft YaHei\",sans-serif}\n.bpc *{box-sizing:border-box}\n/* 普通节点 200×74（含外框）；总节点样式见节点身份.css。 */\n.bpc .ncompact .bhead{height:28px;min-height:28px;flex-shrink:0;display:grid;grid-template-columns:max-content minmax(0,1fr) max-content auto;align-items:center;gap:0;padding:0 0 0 6px}\n.bpc .ncompact .num{min-width:14px;margin-right:6px}\n.bpc .ncompact .bname{font-size:11px;line-height:14px;height:14px;margin-right:6px;display:block;white-space:nowrap;overflow:hidden;text-overflow:clip}\n.bpc .ncompact .btype{margin-right:6px}\n.bpc .ncompact .node-actions{display:flex;align-items:center;gap:0;align-self:stretch}\n.bpc .ncompact .node-toggle{display:grid;place-items:center;flex:none;width:24px;height:24px;min-width:24px;min-height:24px;max-width:24px;max-height:24px;aspect-ratio:1;margin:0;padding:0;border:0;border-left:1px solid #d3d8d9;border-radius:0;background:transparent;color:inherit;cursor:pointer;font:13px/1 ui-monospace,monospace}\n.bpc .ncompact .node-icon{display:block;width:12px;height:12px;pointer-events:none}\n.bpc .ncompact .node-toggle:hover{background:#e9e9e9}\n.bpc .ncompact .node-toggle:disabled{opacity:.35;cursor:default}\n.bpc .ncompact .node-toggle:focus-visible{outline:1px solid #171717;outline-offset:-3px}\n.bpc .ncompact>.band{height:44px;min-height:44px;flex-shrink:0}\n.bpc .ncompact .rail{width:24px;flex:0 0 24px}\n.bpc .ncompact .txt{flex:1;min-width:0;width:auto;padding:4px 8px}\n.bpc .ncompact .r1{display:block;white-space:nowrap;overflow:hidden;text-overflow:clip;max-width:100%;height:16px}\n.bpc .ncompact .r2{max-width:100%}\n@scope (.bpc-confirm-dialog) { :scope, :scope * {box-sizing:border-box} :scope {\n  --canvas:#FFFFFF; --surface:#FFFFFF; --canvas-overlay-fill:rgba(255,255,255,.72);\n  /* 左侧白色画布、右侧淡灰工作底、浅灰页签；全局顶栏单独使用黑白。 */\n  --workspace:#F6F6F6; --frame:#F0F0F0; --section:#E9E9E9;\n  --header-fill:#000000; --header-ink:#F5F5F5; --header-muted:#B8B8B8;\n  --header-line:#777777; --header-hover:#242424;\n  --anchor-fill:#595959; --anchor-hover:#656565; --anchor-muted:#D5D5D5;\n  --hairline:#E6E6E6; --line-strong:#CFCFCF;\n  --ink:#171717; --ink-2:#626262; --ink-3:#707070;\n  --sys-fill:#171717;  --sys-border:#9B9B9B;  --sys-ink:#FFFFFF;\n  /* 根位置用浅灰节点顶栏与中性边线；品牌、身份边线和选中提示各自取值。 */\n  --sys-head:#F0F0F0; --sys-muted:#C7C7C7;\n  --brand-border:#171717; --selection-line:#171717;\n  --topbar-h:44px; --tabs-h:32px; --trace-head-h:32px;\n  /* 工作清单、图纸、对话共用状态色。纸面留白，文字与小图标取深色。 */\n  --st-run-rail:#8FDDBD;  --st-run-paper:#FFFFFF;  --st-run-line:#171717;  --st-run-ink:#0B2820;\n  --st-done-rail:#14A177; --st-done-paper:#EAF4EF; --st-done-line:#C9E0D6; --st-done-ink:#183D2D;\n  --st-wait-rail:#E9A100; --st-wait-paper:#FFF7E2; --st-wait-line:#EFC24E; --st-wait-ink:#3A2600;\n  --st-idle-rail:#B4B4B4; --st-idle-paper:#E4E4E4; --st-idle-line:#B4B4B4; --st-idle-ink:#393E3A;\n  --st-ask-rail:#F2601C;  --st-ask-paper:#FFF0E6;  --st-ask-line:#F59A66;  --st-ask-ink:#3A1400;\n  --st-stop-rail:#D64535; --st-stop-paper:#FFF0EE; --st-stop-line:#F0897C; --st-stop-ink:#110300;\n  --st-dead-rail:#3C424A; --st-dead-paper:#22252A; --st-dead-line:#363B41; --st-dead-ink:#A7AFB7;\n  /* ===== 家具自己的「坏了 / 要你看一眼」—— **无色相** =====\n     颜色是节点状态的，家具一分不占。它靠明度、线宽说话：\n     正常文字 --ink-2，坏了的 --bad-ink（墨到底）；正常边线 --hairline，坏了的\n     --bad-line（重三档）；--bad-solid 是整块反白的错误卡。\n     2026-08-28：这一组是从 `--hold-*` 手里换下来的 —— 那是四角色时代节点身份的\n     粉色，被界面借去当\"出错\"，**一个颜色两个意思**，连同 --plan-* / --go-* /\n     --rise-* / --stop-card 一起删干净了。 */\n  --bad-fill:#F5F5F5; --bad-line:#707070; --bad-ink:#171717;\n  --bad-solid:#333333; --bad-solid-ink:#FFFFFF;\n  /* 轨迹表那几种 tag：靠**明度**分，不靠色相（原来借的是三种节点身份色）。 */\n  --tag-ctx:#EDEDED; --tag-msg:#F5F5F5; --tag-tool:#E0E0E0; --tag-line:#CFCFCF;\n  --pass:#2E7D43; --pass-tint:#E3F0E6;\n  --chip:#F5F5F5;\n  --edge-live:#B8B8B8; --edge-plan:#C8C8C8; --edge-dead:#4F4F4F;\n  --edge-goal:#8A8A8A;\n  --grid-minor:rgba(23,23,23,.035); --grid-major:rgba(23,23,23,.075);\n  --font-ui:-apple-system,system-ui,\"Segoe UI\",\"PingFang SC\",\"Microsoft YaHei UI\",\"Microsoft YaHei\",sans-serif;\n  --font-mono:ui-monospace,\"SF Mono\",Menlo,\"Cascadia Mono\",Consolas,monospace;\n  /* stream.css 要的四个别名(对话流渲染器用的那几个)。\n     色令牌两边同名,只有纸、两族字面、基线律在这边叫别的名字。 */\n  --paper:var(--canvas);\n  --font-text:var(--font-ui);\n  --font-mach:var(--font-mono);\n  --base:24px;    /* 一切竖向尺寸是它的整数倍或半数 */}\n  :scope{width:min(380px,calc(100vw - 32px));padding:24px;border:1px solid var(--ink);background:var(--surface);color:var(--ink);box-shadow:0 8px 32px #0002}\n  :scope::backdrop{background:#0004}\n  h2{margin:0 0 12px;font:600 16px/1.4 var(--font-ui)}\n  p{margin:0 0 20px;font:13px/1.6 var(--font-ui);color:var(--ink-2)}\n  footer{display:flex;justify-content:flex-end;gap:8px}\n  button{height:32px;padding:0 16px;border:1px solid var(--edge);background:var(--surface);color:var(--ink);cursor:pointer;font:13px var(--font-ui)}\n  .bpc-delete-list{max-height:180px;overflow:auto;margin:12px 0 0;padding:6px 0;border-top:1px solid var(--hairline,#e6e6e6);border-bottom:1px solid var(--hairline,#e6e6e6);list-style:none;font:12px/1.6 -apple-system,system-ui,\"Segoe UI\",\"PingFang SC\",\"Microsoft YaHei UI\",\"Microsoft YaHei\",sans-serif}\n  .bpc-delete-list b{display:inline-block;min-width:36px;font:500 11px/1.6 ui-monospace,\"SF Mono\",Menlo,\"Cascadia Mono\",Consolas,monospace;color:var(--ink-2,#626262)} }\n.bpc-operation-message{position:absolute;left:var(--bpc-left);bottom:58px;max-width:420px;padding:8px 12px;background:var(--skin-surface,#fff);border:1px solid #cfcfcf;display:flex;align-items:center;gap:12px;font-size:12px}\n.bpc-operation-message button{border:0;background:none;color:inherit;cursor:pointer;font:16px/1 sans-serif}\n/* 图纸只裁、不卷（11-22）：镜头全靠 transform 移；overflow:hidden 会被焦点、scrollIntoView 偷偷卷一截，卡和镜头就对不上了。 */\n.bpc-viewport{position:absolute;inset:0;overflow:hidden;overflow:clip;touch-action:none;cursor:grab;background-color:var(--workspace);background-image:linear-gradient(to right,var(--grid-major) 1px,transparent 1px),linear-gradient(to bottom,var(--grid-major) 1px,transparent 1px),linear-gradient(to right,var(--skin-grid-minor,var(--grid-minor)) 1px,transparent 1px),linear-gradient(to bottom,var(--skin-grid-minor,var(--grid-minor)) 1px,transparent 1px);background-size:120px 120px,120px 120px,24px 24px,24px 24px}\n.bpc-viewport.panning{cursor:grabbing;user-select:none}\n.bpc-viewport[data-fixed-home]{cursor:default}\n/* 外层只平移、常驻独立图层（不缩放，所以按屏幕原生清晰度画）；里层 .bpc-scene 只缩放、不单独成层。 */\n.bpc-pan{position:absolute;left:0;top:0;will-change:transform}\n.bpc-scene{position:absolute;left:0;top:0;transform-origin:0 0}\n/* Safari：缩放过的图纸里只要有元素在做透明度动画，整张图纸就被连带拎成独立图层、按旧比例拉伸发糊。\n   运行中的三个点改成颜色深浅呼吸（不单独成层），样子不变。 */\n.bpc .ld-wave b{opacity:1;background-color:color-mix(in srgb,currentColor 26%,transparent);animation-name:bpc-wave}\n@keyframes bpc-wave{0%,64%,100%{background-color:color-mix(in srgb,currentColor 26%,transparent)} 32%{background-color:currentColor}}\n.bpc-stage{position:absolute;left:0;top:0;pointer-events:none}\n.bpc-stage>*{pointer-events:auto}\n.bpc-stage>.bpc-wires{pointer-events:none}\n.bpc-message{position:absolute;left:var(--bpc-left);right:var(--bpc-right);top:40%;padding:18px;text-align:center;color:#626262;background:rgba(255,255,255,.9);pointer-events:none}\n.bpc [hidden]{display:none!important}\n.bpc-zoom{font:11px/1.4 ui-monospace,\"SF Mono\",Menlo,\"Cascadia Mono\",Consolas,monospace;color:#707070;letter-spacing:.04em;font-variant-numeric:tabular-nums}\n.bpc-stage>.nbrick{transition:left .54s cubic-bezier(.22,1,.36,1),top .54s cubic-bezier(.22,1,.36,1),opacity .32s,filter .32s}\n.bpc-stage.bpc-instant>*{transition:none!important}\n/* 入场先确定最终布局，原位显现与原有位置过渡分别处理。 */\n.bpc .bpc-entering{transition:none!important}\n.bpc-reveal-outline{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none!important;z-index:12;fill:none;stroke:currentColor;stroke-width:1.15;stroke-linecap:round}\n\n.bpc-ghosts{position:absolute;left:0;top:0;pointer-events:none}\n.bpc-ghosts>*{pointer-events:none!important}\n.bpc-wires-motion{position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none}\n.bpc-wires{position:absolute;left:0;top:0;overflow:visible;pointer-events:none}\n.bpc-wires path{transition:opacity .32s}\n/* 收起的 B 单独占 50px，操作条相隔 12px。 */\n@media (min-width:420px){\n  .bpc[data-nav-at-top][data-panel-side=l]{--bpc-overlay-left:78px}\n  .bpc[data-nav-at-top][data-panel-side=r]{--bpc-overlay-right:78px}\n}\n@media (width < 420px){\n  .bpc[data-nav-at-top]{--bpc-overlay-top:80px}\n}\n.bpc-top{--bpc-overlay-line:var(--skin-control,#d7dddb);--bpc-overlay-divider:var(--skin-line,#e4e9e7);position:absolute;z-index:25;left:var(--bpc-overlay-left,var(--bpc-left));top:var(--bpc-overlay-top);right:var(--bpc-overlay-right,var(--bpc-right));pointer-events:none;container-type:inline-size;transition:left .54s cubic-bezier(.22,1,.36,1),right .54s cubic-bezier(.22,1,.36,1)}\n.bpc-top[hidden]{display:none}\n.bpc-project-overlay{width:fit-content;max-width:100%}\n.bpc-command-strip{position:relative;display:flex;align-items:center;flex-wrap:nowrap;white-space:nowrap;gap:2px;padding:8px;min-height:50px;border:1px solid var(--bpc-overlay-line);background:var(--surface);box-shadow:0 1px 3px rgba(31,45,40,.06),0 4px 12px rgba(31,45,40,.06);pointer-events:auto}\n.bpc-command-strip .bpc-inbox-locate{flex:none;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.bpc-command-strip-core{display:contents}\n.bpc-command-strip .nkz{position:static;flex:none}\n.bpc-command-strip .ksay{display:none}\n.bpc .bpc-command-strip :is(.nkill,.nstart){width:auto;height:32px;padding:0 7px 0 5px;border:0;background:transparent;color:var(--ink);border-radius:2px;transform:none}\n.bpc .bpc-command-strip :is(.nkill,.nstart):hover{background:var(--chip)}\n.bpc .bpc-command-strip .nkz :is(.nkill,.nstart)>.cell{border:0;background:transparent}\n.bpc .bpc-command-strip .nkz .rail{width:16px}\n.bpc .bpc-command-strip .nkz .nkill .rail i{color:var(--st-stop-rail)}\n.bpc .bpc-command-strip .nkz .nstart .rail i{color:var(--st-run-rail)}\n.bpc .bpc-command-strip .nkz .pn{width:auto;padding:0 4px;color:var(--ink);font:500 11px/1 var(--font-ui)}\n.bpc .bpc-command-strip .nkz .st{width:auto;padding:0 4px;color:var(--ink-2);font-size:10px;letter-spacing:0}\n.bpc-command-strip .nkz :not(.busy)>.st{display:none}\n.bpc .bpc-command-strip :is(.nkill,.nstart):focus-visible,.bpc-collab button:focus-visible{outline:1px solid var(--ink);outline-offset:-2px}\n.bpc-collab{position:relative;display:flex;align-items:center;flex:none;height:32px;padding:0 4px;border-left:1px solid var(--bpc-overlay-divider)}\n.bpc-collab-control{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 7px;border:0;border-radius:2px;background:transparent;color:var(--ink);font:500 11px/16px var(--font-ui);white-space:nowrap;cursor:pointer}\n.bpc-collab-control span{color:var(--ink-2);font-size:10px}\n.bpc-collab-control[aria-expanded=true],.bpc-collab-control:hover:not([aria-disabled=true]){background:var(--chip)}\n.bpc-collab-control[aria-disabled=true]{cursor:progress}\n.bpc-collab-menu{position:absolute;z-index:6;left:0;top:calc(100% + 4px);width:min(228px,calc(100cqw - 18px));padding:3px;border:1px solid var(--bpc-overlay-line);background:var(--surface);box-shadow:0 4px 12px rgba(31,45,40,.10)}\n.bpc-collab-menu button{display:grid;grid-template-columns:minmax(0,1fr) 14px;gap:2px 6px;width:100%;padding:6px 8px;border:0;background:transparent;color:var(--ink);text-align:left;font:500 11px/16px var(--font-ui);cursor:pointer}\n.bpc-collab-menu button:hover,.bpc-collab-menu button[aria-pressed=true]{background:var(--chip)}\n.bpc-collab-menu small{grid-area:2/1;color:var(--ink-2);font:400 10px/15px var(--font-ui)}\n.bpc-collab-menu span{grid-area:1/2;text-align:center}\n.bpc-command-tail{display:flex;align-items:center;flex:none}\n.bpc-project-overlay[data-view-only] .bp-view-tools{border-left:0}\n/* 工具栏空间不足时收起启停和 Live 的文字。 */\n.bpc .bpc-command-strip[data-fit=\"1\"] .nkz :is(.pn,.st){display:none}\n.bpc .bpc-command-strip[data-fit=\"1\"] :is(.nkill,.nstart){width:28px;padding:0;justify-content:center}\n.bpc-command-strip[data-fit=\"1\"] .bpc-inbox-locate{flex:0 1 auto}\n.bpc-command-strip[data-fit=\"1\"] .bpc-running-label{display:none}\n.bpc-command-strip[data-fit=\"1\"] .bpc-running-toggle{grid-template-columns:14px auto;gap:4px;padding:0 5px}\n.bpc .bpc-stage>.nblueprint.sel{outline:none;border-color:var(--ink)}\n.bpc-tools{position:absolute;z-index:25;left:16px;bottom:16px;display:flex;align-items:center;gap:1px;padding:2px;border:1px solid var(--skin-control,#d7dddb);background:var(--skin-surface,#fff);color:#68736f;transition:color .15s,background .15s,border-color .15s}\n.bpc[data-panel-side=l] .bpc-tools{left:auto;right:16px}\n.bpc-tools:hover,.bpc-tools:focus-within{background:var(--skin-surface,rgba(255,255,255,.96));border-color:var(--skin-control,#cbd1d7);color:#303942}\n.bpc-tools button{display:grid;place-items:center;flex:none;width:28px;height:28px;margin:0;padding:0;border:0;border-radius:0;background:transparent;color:inherit;font:17px/1 -apple-system,system-ui,sans-serif;cursor:pointer}\n.bpc-tools button:hover{background:rgba(23,23,23,.05)}\n.bpc-tools button[aria-pressed=true]{background:#edf2ef;color:#303942}\n.bpc-tools button[aria-pressed=true] svg{transform:translateY(.5px)}\n.bpc-tools button:focus-visible{outline:1px solid #59636c;outline-offset:-2px}\n.bpc-tools svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.25}\n.bpc-zoom{display:block;width:28px;text-align:center;font:10px/22px ui-monospace,\"SF Mono\",Menlo,\"Cascadia Mono\",Consolas,monospace;font-variant-numeric:tabular-nums}\n@font-face{font-family:BlueprintHomeInter;src:url(\"data:font/woff2;base64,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\") format('woff2');font-style:normal;font-weight:400;font-display:swap}\n/* 左脊上段略越过右侧铭牌，下段沿用节点状态带。 */\n.bpc .ncompact.nblueprint{--root-head-height:54px;--root-spine-overlap:19px}\n.bpc .ncompact.nblueprint .node-root-spine{\n  position:absolute;z-index:2;top:0;left:0;display:grid;place-items:center;\n  width:var(--root-spine-width);height:calc(var(--root-head-height) + var(--root-spine-overlap));\n  background:var(--ink);color:var(--surface);pointer-events:none;\n  writing-mode:vertical-rl;font:500 10px/1 var(--font-mono);letter-spacing:.1em\n}\n.bpc .ncompact.nblueprint .node-root-spine::before,.bpc .ncompact.nblueprint .node-root-spine::after{\n  content:\"\";position:absolute;left:50%;width:7px;height:1px;transform:translateX(-50%);background:#777\n}\n.bpc .ncompact.nblueprint .node-root-spine::before{top:9px}\n.bpc .ncompact.nblueprint .node-root-spine::after{bottom:9px}\n.bpc .ncompact.nblueprint .bhead{\n  grid-template-columns:minmax(0,1fr) auto;\n  grid-template-rows:1fr 1fr;\n  height:var(--root-head-height);min-height:var(--root-head-height);\n  padding:0 0 0 calc(var(--root-spine-width) + 8px);border-bottom:1px solid var(--hairline);\n  background:var(--surface);color:var(--ink)\n}\n.bpc .ncompact.nblueprint .num{\n  grid-column:2;grid-row:2;align-self:start;min-width:0;margin:0 7px 0 0;\n  color:var(--ink-3);font:10px/16px var(--font-mono);font-style:normal\n}\n.bpc .ncompact.nblueprint .bname{\n  grid-column:1 / 3;grid-row:1;align-self:end;height:auto;color:var(--ink);\n  font:600 14px/20px var(--font-mono);text-overflow:ellipsis\n}\n.bpc .ncompact.nblueprint .node-profile{\n  display:inline-flex;align-items:center;justify-self:start;gap:8px;max-width:100%;\n  padding:0 4px 0 0;border:0;border-radius:0;background:none;text-align:left;cursor:pointer\n}\n.bpc .ncompact.nblueprint .node-profile small{color:var(--ink-2);font:10px/16px var(--font-ui)}\n.bpc .ncompact.nblueprint .node-profile:hover small{text-decoration:underline}\n.bpc .ncompact.nblueprint .node-profile:focus-visible{outline:1px solid var(--ink);outline-offset:1px}\n.bpc .ncompact.nblueprint .node-root-label{\n  grid-column:1;grid-row:2;align-self:start;margin-right:8px;color:var(--ink-2);\n  font:10px/16px var(--font-ui);white-space:nowrap;overflow:hidden;text-overflow:ellipsis\n}\n.bpc .ncompact.nblueprint.o-idle{opacity:1}\n.bpc .ncompact.nblueprint>.band{height:112px;min-height:112px;background:var(--surface)}\n.bpc .ncompact.nblueprint>.bhead+.band{border-top:0}\n.bpc .ncompact.nblueprint>.band>.rail{width:var(--root-spine-width);flex-basis:var(--root-spine-width)}\n.bpc .ncompact.nblueprint>.bhead+.band>.rail{padding-top:var(--root-spine-overlap)}\n.bpc .ncompact:is(.o-ask,.o-stop){box-shadow:none}\n.bpc .ncompact.o-ask.live{animation:none}\n@media (prefers-reduced-motion:no-preference){\n  .bpc .ncompact>.s-ask>.rail{animation:bpc-root-ask 2.8s ease-in-out infinite}\n}\n@keyframes bpc-root-ask{50%{background-color:color-mix(in srgb,var(--st-ask-rail) 76%,var(--st-ask-paper))}}\n.bpc .ncompact.nblueprint .txt{padding:4px 8px;gap:2px}\n.bpc .ncompact.nblueprint .r1{\n  display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;\n  white-space:normal;height:auto;max-height:64px;color:var(--ink)\n}\n.bpc .ncompact.nblueprint .r2{color:var(--ink-2)}\n.bpc .ncompact.nblueprint .node-project-summary{\n  padding:9px 12px;gap:5px;justify-content:flex-start;align-items:stretch;border-left:0;\n}\n.bpc .node-project-health{display:flex;align-items:center;gap:6px;font:600 12px/16px var(--font-ui);color:var(--ink)}\n.bpc .node-project-health i{width:6px;height:6px;background:var(--st-idle-rail)}\n.bpc .node-project-health[data-health=run] i{background:var(--st-run-rail)}\n.bpc .node-project-health[data-health=done] i{background:var(--st-done-rail)}\n.bpc .node-project-health[data-health=ask] i{background:var(--st-ask-rail)}\n.bpc .node-project-health[data-health=wait] i{background:var(--st-wait-rail)}\n.bpc .node-project-health[data-health=stop] i,.bpc .node-project-health[data-health=dead] i{background:var(--st-stop-rail)}\n.bpc .node-project-summary-total{font:10px/14px var(--font-ui);color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.bpc .node-project-summary button{border:0;background:transparent;color:var(--ink-2);cursor:pointer;font:10px/14px var(--font-ui);padding:0;text-align:left}\n.bpc .node-project-summary button:hover{color:var(--ink);background:var(--chip)}\n.bpc .node-project-summary button:focus-visible{outline:1px solid var(--selection-line);outline-offset:2px}\n.bpc .node-project-summary .node-project-attention{color:var(--st-ask-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.bpc .node-project-summary-states{display:flex;align-items:center;gap:6px;border-top:1px solid var(--hairline);padding-top:4px;overflow-x:auto;font:9px/14px var(--font-ui);color:var(--ink-3)}\n.bpc .node-project-summary-states>*{flex:none}\n.bpc .node-project-summary-states button{display:flex;align-items:center;gap:3px;font-size:9px}\n.bpc .node-project-summary-states i{width:3px;height:3px;background:var(--node-summary-color)}\n.bpc .node-project-summary-states b{font-family:var(--font-mono);font-weight:500}\n/* 旧版总座位：项目铭牌、全局状态与当前总 Dock。 */\n.bpc .ncompact.nblueprint.nseat{\n  --root-head-height:41px;\n  --seat-rule:light-dark(#a6b2a8,#627267);\n  --seat-hair:light-dark(#d6ddd6,#414d45);\n  --seat-bed:light-dark(#e8ede9,#303b34);\n  --seat-fill:light-dark(#eff2ef,#2c342e);\n  border:1px solid var(--seat-rule);\n}\n.bpc .ncompact.nblueprint.nseat .node-root-spine{\n  bottom:0;height:auto;display:flex;flex-direction:column;align-items:stretch;writing-mode:horizontal-tb;background:none\n}\n.bpc .ncompact.nblueprint.nseat .node-root-spine::before,.bpc .ncompact.nblueprint.nseat .node-root-spine::after{content:none}\n.bpc .nseat .node-root-spine>.seat-spine-name{\n  display:grid;place-items:center;flex:0 0 var(--seat-slot-height);background:light-dark(#222a25,#0e1310);\n  color:#f3f6f3;writing-mode:vertical-rl;font:11px/1 var(--font-mono);letter-spacing:.18em\n}\n.bpc .ncompact.nseat .node-root-spine>.rail{display:grid;place-items:center;flex:1;width:100%}\n.bpc .ncompact.nblueprint.nseat .bhead{\n  grid-template-columns:minmax(0,1fr) auto;grid-template-rows:1fr;gap:6px;\n  padding:0 12px 0 calc(var(--root-spine-width) + 12px);border-bottom-color:var(--seat-hair)\n}\n.bpc .ncompact.nblueprint.nseat .bname{grid-area:1/1;align-self:center;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:600 17px/21px var(--font-mono)}\n.bpc .nseat .node-profile:hover{text-decoration:underline}\n.bpc .ncompact.nblueprint.nseat .node-root-label{grid-area:1/2;align-self:center;margin:0;font-size:11px}\n.bpc .ncompact.nblueprint.nseat>.band{height:58px;min-height:58px;padding-left:var(--root-spine-width)}\n.bpc .ncompact.nblueprint.nseat>.band>.rail{display:none}\n.bpc .ncompact.nblueprint.nseat .node-project-summary{padding:8px 12px 9px;gap:6px}\n.bpc .nseat .node-project-health{gap:7px;font:600 13px/19px var(--font-ui)}\n.bpc .node-project-work{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));align-items:center}\n.bpc .node-project-work button{display:flex;align-items:center;justify-content:space-between;gap:3px;padding:0 5px;border-right:1px solid var(--hairline);white-space:nowrap}\n.bpc .node-project-work button:last-child{border-right:0}\n.bpc .node-project-work button:disabled{cursor:default}\n.bpc .node-project-work button:disabled:hover{background:none;color:var(--ink-2)}\n.bpc .nseat .node-project-work{padding:0;gap:5px}\n.bpc .nseat .node-project-work button{padding:0 5px 0 0;border:0;border-right:1px solid var(--seat-hair);font-size:11px;line-height:16px}\n.bpc .nseat .node-project-work button:last-child{padding:0;border:0}\n.bpc .nseat .node-project-work b{font:600 15px/15px var(--font-mono)}\n.bpc .node-seat-health{position:relative;align-self:start}\n.bpc .node-seat-health>summary{list-style:none;cursor:pointer}\n.bpc .node-seat-health>summary::-webkit-details-marker{display:none}\n.bpc .node-seat-health>summary:is(:hover,:focus-visible){text-decoration:underline}\n.bpc .node-seat-health .node-project-summary-states{\n  position:absolute;z-index:4;top:calc(100% + 4px);left:0;display:grid;min-width:110px;gap:2px;\n  padding:6px 8px;border:1px solid var(--seat-rule);background:var(--surface);box-shadow:0 3px 9px #18221c1a\n}\n.bpc .node-seat-health [data-locate-state]{padding:1px 2px}\n.bpc .node-seat-health [data-locate-state] b{margin-left:auto}\n.bpc .node-seat-extension{\n  position:relative;flex:none;height:var(--seat-slot-height);margin:auto 0 0 var(--root-spine-width);\n  border-top:1px solid var(--seat-rule);background:var(--seat-bed)\n}\n.bpc .node-seat-well{position:absolute;inset:10px 11px;background:var(--seat-fill);border:1px solid var(--seat-rule);box-shadow:inset 0 2px 3px #222a251f}\n.bpc .node-seat-index{\n  position:absolute;top:calc(26px + var(--seat-dock-height) / 2);left:23px;transform:translateY(-50%);\n  display:grid;justify-items:start;gap:3px;padding:5px 0;border:0;background:none;\n  color:var(--ink-2);text-align:left;font:11px/14px var(--font-ui)\n}\n.bpc .node-seat-index b{color:var(--ink);font:600 12px/14px var(--font-mono)}\n.bpc .node-seat-index i{color:var(--ink-2);font-style:normal}\n.bpc .node-seat-index[data-seat-toggle]{cursor:pointer}\n.bpc .node-seat-index[data-seat-toggle]:is(:hover,[aria-expanded=true]) b{color:var(--st-run-ink)}\n.bpc .node-seat-empty{position:absolute;inset:0;display:grid;place-items:center;color:var(--ink-3);font:11px var(--font-ui)}\n.bpc .node-seat-track{position:absolute;width:200px;pointer-events:none}\n.bpc .node-seat-peek{position:absolute;top:calc(var(--seat-dock-height) + 4px);left:6px;right:6px;height:6px;background:var(--seat-bed);border:1px solid var(--seat-rule)}\n.bpc .node-seat-peek.is-above{top:-10px}\n.bpc .node-seat-choices{position:absolute;top:calc(var(--seat-dock-height) + 8px);left:0;right:0;display:grid;grid-auto-rows:38px;gap:8px;max-height:176px;overflow:auto;pointer-events:auto;overscroll-behavior:contain;scrollbar-width:thin}\n.bpc .node-seat-choices button{\n  display:grid;grid-template-columns:23px minmax(0,1fr) 6px;gap:5px;align-items:center;min-width:0;\n  margin:0;padding:0 7px;border:1px solid var(--seat-rule);border-left:3px solid var(--seat-signal);\n  background:var(--surface);color:var(--ink);text-align:left;cursor:pointer\n}\n.bpc .node-seat-choices button:hover{background:var(--seat-fill)}\n.bpc .node-seat-choices button:focus-visible{outline:1px solid var(--selection-line);outline-offset:-2px}\n.bpc .node-seat-choices .rail{width:5px;height:5px}\n.bpc .node-seat-number{color:var(--ink-2);font:10px/14px var(--font-mono)}\n.bpc .node-seat-choices :is(strong,small){display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:500 11px/14px var(--font-ui)}\n.bpc .node-seat-choices small{color:var(--ink-2);font-size:10px}\n/* 连线压在砖后面（11-09 用户：「所有实线的显示层级位置在节点后面」）：wires 不另起层，按文档顺序垫在砖下。 */\n/* Producer 小头（11-10 起，11-13 晚改名）：墨线外框；黑脊通到底，命令栏左边那一格接着往下；名字一行 28，状态一行 30，\n   节点分布收进点开的小窗。说话等你回答时，状态那一小格呼吸（原来在左脊下段）。 */\n.bpc .ncompact.nblueprint.nhead{--root-head-height:28px;--seat-rule:var(--line-strong);border:1px solid var(--ink)}\n.bpc .nhead .node-seat-health{align-self:center}\n.bpc .ncompact.nblueprint.nhead .node-root-spine{bottom:0;height:auto;letter-spacing:.16em}\n.bpc .ncompact.nblueprint.nhead .node-root-spine::before,.bpc .ncompact.nblueprint.nhead .node-root-spine::after{content:none}\n.bpc .ncompact.nblueprint.nhead .bhead{grid-template-rows:1fr;padding:0 10px 0 calc(var(--root-spine-width) + 10px)}\n.bpc .ncompact.nblueprint.nhead .bname{grid-column:1;grid-row:1;align-self:center}\n.bpc .nhead .node-root-chat{\n  grid-column:2;grid-row:1;padding:2px 0 2px 4px;border:0;background:none;color:var(--ink-2);\n  white-space:nowrap;font:11px/16px var(--font-ui);cursor:pointer\n}\n.bpc .nhead .node-root-chat:hover{text-decoration:underline}\n.bpc .nhead .node-root-chat:focus-visible{outline:1px solid var(--selection-line)}\n.bpc .ncompact.nblueprint.nhead>.band{height:60px;min-height:60px;padding-left:var(--root-spine-width);overflow:visible}\n.bpc .ncompact.nblueprint.nhead>.band>.rail{display:none}\n.bpc .ncompact.nblueprint.nhead .node-project-summary{flex-direction:column;align-items:stretch;justify-content:flex-start;gap:0;padding:0;overflow:visible}\n/* 职责条下方是全局状况和等你回答的数。 */\n.bpc .nhead .node-head-duty{display:flex;align-items:center;height:28px;padding:0 10px;border-bottom:1px solid var(--hairline);color:var(--ink-2);font:11px/14px var(--font-ui);white-space:nowrap;overflow:hidden}\n.bpc .nhead .node-head-status{display:flex;align-items:center;justify-content:space-between;gap:8px;height:31px;padding:0 10px}\n.bpc .nhead .node-head-running{flex:none;color:var(--ink-2);font:11px/16px var(--font-ui)}\n.bpc .nhead .node-head-running b{color:var(--ink);font:600 12px/16px var(--font-mono)}\n.bpc .nhead .node-project-health{font:600 12px/16px var(--font-ui)}\n.bpc .nhead .node-seat-health>summary::after{content:\"\";width:5px;height:5px;margin:-3px 0 0 2px;border:solid var(--ink-3);border-width:0 1px 1px 0;transform:rotate(45deg)}\n.bpc .nhead .node-seat-health[open]>summary::after{margin-top:3px;transform:rotate(225deg)}\n.bpc .nhead .node-project-attention{flex:none;padding:0;border:0;background:none;color:var(--st-ask-ink);font:600 11px/16px var(--font-ui);cursor:pointer}\n.bpc .nhead .node-project-attention:hover{text-decoration:underline}\n@media (prefers-reduced-motion:no-preference){\n  .bpc .nhead .node-project-health[data-health=ask] i{animation:bpc-head-ask 2.8s ease-in-out infinite}\n}\n@keyframes bpc-head-ask{50%{background-color:color-mix(in srgb,var(--st-ask-rail) 40%,var(--st-ask-paper))}}\n/* sub 条：挂在卡下面，从状态条右边起、比卡短一截，一条 20px；左边一小格是它自己的状态色。 */\n.bpc .nbrick>.nsubs{position:absolute;top:calc(100% + 1px);left:24px;right:-1px;display:flex;flex-direction:column}\n.bpc .nbrick .nsubs>.band.nsub{\n  height:20px;min-height:20px;display:flex;align-items:center;gap:6px;padding:0 6px 0 0;\n  border:1px solid var(--line-strong);border-top:0;background:var(--surface);color:var(--ink-2);font:10px/1 var(--font-mono)\n}\n.bpc .nbrick .nsubs>.band.nsub>i{flex:none;align-self:stretch;width:4px;background:var(--sub-signal)}\n.bpc .nbrick .nsubs>.band.nsub>span{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}\n.bpc .nbrick .nsubs>.band.nsub>b{flex:none;font:600 9px/1 var(--font-mono);color:var(--ink)}\n.bpc .nbrick .nsubs>.band.nsub:hover{color:var(--ink);background:var(--frame)}\n.bpc .nbrick .nsubs>.band.nsub.s-idle{border-style:dashed}\n.bpc .bpc-ghosts{z-index:3}\n.bpc .bpc-switch-copy{position:absolute!important;min-height:0!important;pointer-events:none!important;overflow:hidden!important;box-sizing:border-box}\n.bpc .ncompact:not(.nblueprint)>.bhead{background:var(--surface)}\n.bpc .ncompact:not(.nblueprint)>.s-ask{background:color-mix(in srgb,var(--st-ask-paper) 56%,var(--surface))}\n.bpc .ncompact:not(.nblueprint)>.s-stop{background:color-mix(in srgb,var(--st-stop-paper) 56%,var(--surface))}\n.bpc .ncompact:not(.nblueprint)>.s-done{background:color-mix(in srgb,var(--st-done-paper) 70%,var(--surface))}\n.bpc .ncompact:not(.nblueprint) .bname,.bpc .ncompact:not(.nblueprint) .r1{text-overflow:ellipsis}\n/* Dock：17px 身份层、24px 名称层、45px 单带正文。编号和阶段在上，名称和操作在下。 */\n.bpc .ncompact.ndock{\n  --dock-meta-paper:#eef1f3;\n  --dock-meta-ink:#53616d;\n}\n.bpc .ncompact.ndock.o-idle{\n  --dock-meta-paper:var(--st-idle-paper);\n  --dock-meta-ink:var(--ink-3);\n}\n.bpc .ncompact.ndock>.bhead{\n  grid-template-columns:minmax(0,1fr) auto;\n  grid-template-rows:17px minmax(0,1fr);\n  height:41px;min-height:41px;padding:0 0 0 8px;\n  background:linear-gradient(var(--dock-meta-paper) 17px,var(--surface) 17px);\n}\n.bpc .ncompact.ndock .num{\n  grid-column:1;grid-row:1;display:flex;align-items:center;gap:6px;\n  min-width:0;margin-right:6px;color:var(--dock-meta-ink);\n  font:600 10px/12px var(--font-mono);white-space:nowrap;\n}\n.bpc .ncompact.ndock .node-role-number{\n  min-width:0;padding-left:6px;border-left:1px solid var(--hairline);\n  overflow:hidden;text-overflow:ellipsis;\n}\n.bpc .ncompact.ndock .node-stage{\n  grid-column:2;grid-row:1;justify-self:end;max-width:88px;margin-right:7px;\n  color:var(--dock-meta-ink);font:600 9px/12px var(--font-mono);\n  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;\n}\n/* 组织图上的卡（11-14）：Producer 以外六种同一种卡，顶上一层写种类和编号，第二层名字和启停。 */\n.bpc .ncompact.ndock.ntree{--dock-meta-paper:var(--sys-head)}\n.bpc .ncompact.ndock.ntree .num{align-self:stretch;color:var(--ink)}\n.bpc .ncompact.ndock.ntree .node-role-number{padding-left:0;border-left:0}\n.bpc .ncompact.ndock.ntree .node-for{max-width:96px;color:var(--ink-2);font:500 10px/12px var(--font-ui);text-transform:none}\n.bpc .ncompact.ndock .bname{\n  grid-column:1;grid-row:2;height:16px;font:600 13px/16px var(--font-ui);\n}\n.bpc .ncompact.ndock .node-actions{\n  grid-column:2;grid-row:2;justify-self:end;align-items:stretch;\n}\n.bpc .ncompact.ndock .node-actions button{\n  width:21px;min-width:21px;max-width:21px;height:auto;min-height:0;max-height:none;aspect-ratio:auto;\n  color:var(--dock-meta-ink);\n}\n.bpc .ncompact.ndock>.band{height:45px;min-height:0;flex-shrink:1}\n.bpc .bpc-board .ncompact.ndock>.band{height:64px;min-height:64px}\n.bpc .ncompact.ndock .r1:only-child{\n  display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;\n  height:auto;max-height:32px;white-space:normal;\n}\n.bpc .ncompact.ndock.sel{outline:none;border-color:var(--selection-line);box-shadow:none}\n.bpc .ncompact.ndock.sel::after{content:\"\";position:absolute;inset:0;border:1px solid var(--selection-line);pointer-events:none;z-index:2}\n\n/* 图纸上用结构识别节点，左脊表达状态。 */\n.bpc .bpc-stage>.ncompact.nhead:not(.sel){border-color:var(--line-strong)}\n.bpc .bpc-stage>.ncompact.nblueprint.nhead .node-root-spine{\n  align-items:start;padding-top:9px;background:var(--sys-fill);color:var(--sys-ink);\n  writing-mode:horizontal-tb;letter-spacing:.05em\n}\n.bpc .bpc-stage>.ncompact.nblueprint.nhead>.bhead{border-bottom:0}\n.bpc .bpc-stage>.ncompact.ntree:not(.sel,.o-dead,.o-gone){\n  border-width:1px;border-color:var(--line-strong);box-shadow:none\n}\n.bpc .bpc-stage>.ncompact.ntree.pairhi:not(.sel){outline:none;border-color:var(--ink-3)}\n/* 选中（11-26 用户：「选中节点的效果太轻了，不仔细找不发确定我选择了那个节点」）：墨框外再套一圈 2px 墨线、轻轻浮起来，一眼找得到。 */\n.bpc .bpc-stage>.ncompact.ntree.sel{border-width:1px;border-color:var(--selection-line);outline:2px solid var(--selection-line);outline-offset:2px;box-shadow:0 6px 16px #0000001f;z-index:3}\n.bpc .bpc-stage>.ncompact.ntree.sel::after{content:none}\n.bpc .bpc-stage>.ncompact.ntree .node-actions button{border-left-color:transparent}\n.bpc .bpc-stage>.ncompact .node-actions .node-toggle{\n  width:auto;min-width:32px;max-width:none;padding:0 5px;font:500 10px/1 var(--font-ui)\n}\n.bpc .bpc-stage>.ncompact.ntree>.bhead+.band{border-top:0}\n.bpc .bpc-stage>.ncompact.ntree>.band:not(.s-dead,.s-gone){background:var(--surface)}\n.bpc .bpc-stage>.ncompact.ntree>.band:not(.s-dead,.s-gone) .r1{\n  color:var(--ink-2);font:400 11px/16px var(--font-ui);text-overflow:ellipsis\n}\n.bpc .bpc-stage>.ncompact.ntree .node-role-kind{\n  margin-left:0;padding:0;background:transparent;color:var(--ink-2);font-weight:500;text-transform:uppercase\n}\n/* 「专家 · 大师名」可能很长：截成一行，留出右边的钮（全名在悬停里）。 */\n.bpc .bpc-stage>.ncompact.ntree .node-role-kind{display:inline-block;max-width:96px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;vertical-align:bottom}\n/* 队员卡（11-27）写「… team」（CLAUDE CODE TEAM 最长）：它卡顶只有开始／暂停、删除两枚钮，让种类字多占一些，team 不被截掉。 */\n.bpc .bpc-stage>.ncompact.ntree.is-teammate .node-role-kind{max-width:150px}\n.bpc .bpc-stage>.ncompact.ntree>.bhead>.bname{text-overflow:ellipsis}\n.bpc .bpc-stage>.ncompact.ntree>.bhead>.bname.has-agent-logo{position:relative;padding-inline-start:18px;margin-inline-end:4px}\n.bpc :is(.bname,.bpc-add-kind-name).has-agent-logo::before{\n  content:\"\";position:absolute;inset-inline-start:var(--node-agent-logo-inset,0);inset-block-start:50%;transform:translateY(-50%);\n  width:14px;height:14px;background:var(--node-agent-logo) center / contain no-repeat;pointer-events:none\n}\n.bpc .bpc-stage .ncompact .node-status-mark{\n  width:16px;height:16px;flex:0 0 16px;border:0;font-size:11px;animation:none\n}\n.bpc .bpc-stage>.ncompact.ntree{\n  --status-spine-width:20px;\n  --status-head-height:41px\n}\n.bpc .bpc-stage>.ncompact.ntree>.bhead{\n  padding-left:calc(var(--status-spine-width) + 8px)\n}\n.bpc .bpc-stage>.ncompact>.band>.node-status-mark{\n  width:var(--status-spine-width);height:auto;flex-basis:var(--status-spine-width);overflow:visible\n}\n.bpc .bpc-stage>.ncompact>.bhead+.band>.node-status-mark::before{\n  content:\"\";position:absolute;inset:calc(-1 * var(--status-head-height)) 0 100%;background:inherit;pointer-events:none\n}\n.bpc .bpc-stage>.ncompact>.bhead+.band>.node-status-mark>i{\n  transform:translateY(calc(var(--status-head-height) / -2))\n}\n.bpc .bpc-stage>.ncompact>.band:has(+.bfoot,+.nsubs+.bfoot)>.node-status-mark::after{\n  content:\"\";position:absolute;inset:100% 0 auto;height:20px;background:inherit;pointer-events:none\n}\n.bpc .bpc-stage>.ncompact:has(.band>.node-status-mark)>.bfoot{padding-left:calc(var(--status-spine-width) + 8px)}\n.bpc .bpc-stage .s-wait .node-status-mark{background:var(--sys-border);color:var(--ink)}\n.bpc .bpc-stage .s-idle .node-status-mark{background:var(--frame);color:var(--ink-2)}\n.bpc .node-status-mark .ld-wave{width:3px;gap:1px}\n.bpc .node-status-mark .ld-wave b{width:3px;height:3px}\n.bpc .node-tree-detail{display:flex;align-self:stretch;align-items:center;gap:6px;min-width:0}\n.bpc .node-tree-detail>.r2{min-width:0}\n.bpc .node-tree-status{flex:none;margin-left:auto;color:var(--ink-2);white-space:nowrap;font:10px/15px var(--font-ui)}\n/* 简介写满两行（11-26，上限 25 字）：第一行通栏，第二行让出右下角给状态字（一个零宽的浮动占住第一行，状态字浮在它下面）。 */\n.bpc .bpc-stage>.ncompact.ntree .r1.r1-two{display:block;flex:none;align-self:stretch;width:100%;height:auto;white-space:normal;overflow:hidden;text-overflow:clip;overflow-wrap:anywhere;line-height:16px;max-height:32px}\n.bpc .bpc-stage>.ncompact.ntree .r1-two>.r1-gap{float:right;width:0;height:16px}\n.bpc .bpc-stage>.ncompact.ntree .r1-two>.node-tree-status{float:right;clear:right;margin-left:8px;line-height:16px}\n.bpc .s-ask .node-tree-status{color:var(--st-ask-ink);font-weight:600}\n.bpc .s-stop .node-tree-status{color:var(--st-stop-ink)}\n.bpc .s-dead .node-tree-status{color:var(--st-dead-ink)}\n\n/* 驾驶舱（11-13）：卡上一排插件小标志（实心＝关卡，浅灰＝从上面带下来的，虚线＝专家），等你点开始，和打开「插槽」的＋。 */\n.nbrick .nplugins{display:flex;align-items:center;gap:3px;height:22px;padding:0 6px 0 8px;border-top:1px solid #e6e6e6;background:#fff;overflow:hidden;cursor:pointer}\n.nbrick .nplug{width:16px;height:16px;display:inline-flex;align-items:center;justify-content:center;border:1px solid #171717;font:600 9.5px/1 system-ui,-apple-system,sans-serif;color:#171717;background:#fff;flex:none}\n.nbrick .nplug.gate{background:#171717;color:#fff}\n.nbrick .nplug.inherited{border-color:#bdbdbd;color:#8a8a8a}\n.nbrick .nplug.gate.inherited{background:#8a8a8a;border-color:#8a8a8a;color:#fff}\n.nbrick .nplug.expert{border-style:dashed}\n.nbrick .nplug-open{margin-left:auto;width:18px;height:16px;border:1px solid #bdbdbd;background:#fff;color:#626262;font:600 11px/1 system-ui,-apple-system,sans-serif;cursor:pointer;padding:0;border-radius:0;flex:none}\n/* 图纸的两个区（11-13 夜，图景二\"分成上下两个区\"）：框是 wires 里的细棱线矩形，区名小字在框的左上角。\n   点中一块 Designer 或一个 run，跨区那几根虚线连着的砖墨线外框亮起来（.relhi，选中的那块照旧是选中框）。 */\n/* 11-14 晚用户：「存在感太低了，我要他强一点」：框线用三档墨色（比卡的棱线深、比三个顶的墨线浅），区名英文（DESIGN／EXECUTION）、二档墨色加粗。 */\n/* 11-15 用户嫌黑线粗糙，挑了\"浅线整圈，区名嵌在线上\"：框线回到卡片棱线那档浅灰，区名坐在上边线上（切口在 mirror-render.js）。 */\n.bpc .bpc-wires .bpc-zone{stroke:var(--line-strong)}\n.bpc .bpc-wires .bpc-zone-name{font:600 10px/1 var(--font-mono, ui-monospace, monospace);fill:var(--ink-2);letter-spacing:.1em}\n.bpc .bpc-stage>.ncompact.ntree.relhi:not(.sel){border-color:var(--ink)}\n/* 加号（自由蓝图 11-22）：空图中间一个大的；根那一排最右边旁边一个小方加号；卡顶工具里一个 ➕。点了右边弹出加节点面板。 */\n.bpc .bpc-stage>.bpc-add{position:absolute;z-index:3}\n.bpc :is(.bpc-stage>.bpc-add,.bpc-add-kinds>.bpc-add){width:18px;height:18px;margin:0;padding:0;display:grid;place-items:center;border:1px solid var(--line-strong,#cfcfcf);border-radius:0;background:var(--surface,#fff);color:var(--ink-2,#626262);font:500 13px/1 var(--font-mono,ui-monospace,monospace);cursor:pointer}\n/* 卡外的钮、方案条、收件箱都照卡的位置摆：卡换位置时和卡用同一条过渡（同长、同曲线、同一帧起步），贴着卡走，不先跳到新位置（11-28 用户：「这些按钮应该死死绑定对应的节点」）。 */\n.bpc .bpc-stage>:is(.bpc-add,.bpc-plan-bar,.bpc-inbox-dock){transition:left .54s cubic-bezier(.22,1,.36,1),top .54s cubic-bezier(.22,1,.36,1),opacity .1s ease-out}\n/* 拖完松手，卡外的钮在新位置快速淡入（12-02 用户：「淡入淡出有，速度快一点就行」）。 */\n.bpc :is(.bpc-stage>.bpc-add,.bpc-add-kinds>.bpc-add):hover:not(:disabled){border-color:var(--ink,#171717);color:var(--ink,#171717)}\n.bpc :is(.bpc-stage>.bpc-add,.bpc-add-kinds>.bpc-add):focus-visible{outline:1px solid var(--ink,#171717);outline-offset:2px}\n.bpc .bpc-stage>.bpc-add.is-open{border-color:var(--ink,#171717);background:var(--ink,#171717);color:var(--surface,#fff)}\n.bpc .bpc-stage>.bpc-add.bpc-fold{min-width:18px;width:auto;padding:0 3px;box-sizing:border-box}\n.bpc .bpc-stage>.bpc-add.bpc-fold.is-folded{border-color:var(--ink,#171717);background:var(--ink,#171717);color:var(--surface,#fff);font-size:10px}\n.bpc-empty-add{position:absolute;z-index:4;top:50%;transform:translate(-50%,-50%);display:grid;justify-items:center;gap:10px;margin:0;padding:0;border:0;background:none;color:var(--ink-2,#626262);cursor:pointer}\n.bpc-empty-add>span{display:grid;place-items:center;width:48px;height:48px;border:1px solid var(--line-strong,#cfcfcf);background:var(--surface,#fff);color:var(--ink,#171717);font:300 26px/1 var(--font-mono,ui-monospace,monospace)}\n.bpc-empty-add>small{display:grid;justify-items:center;gap:2px;font:12px/16px var(--font-ui,system-ui)}\n.bpc-empty-add>small>b{font-weight:500;color:var(--ink,#171717)}\n.bpc-empty-add>small>i{font-style:normal;color:var(--ink-3,#8a8a8a)}\n.bpc-empty-add:hover>span,.bpc-empty-add[aria-expanded=true]>span{border-color:var(--ink,#171717)}\n.bpc-empty-add[aria-expanded=true]>span{background:var(--ink,#171717);color:var(--surface,#fff)}\n.bpc-empty-add:focus-visible{outline:none}.bpc-empty-add:focus-visible>span{outline:1px solid var(--ink,#171717);outline-offset:2px}\n/* 拖动（拖节点.js，自由蓝图 11-22）：拿起来的那张和它后面的跟着手走、离纸；落到一张卡上，那张描一圈墨线；落到一排两张卡之间，缝里亮一道竖条。 */\n.bpc-team-drag-note{position:absolute;z-index:2;left:0;bottom:calc(100% + 6px);width:max-content;padding:4px 8px;border:1px solid var(--line-strong);background:var(--surface);color:var(--ink);font:12px/16px var(--font-ui);pointer-events:none}\n.bpc-team-drag-note[data-below]{top:calc(100% + 6px);bottom:auto}\n.bpc .bpc-stage>.bpc-lift,.bpc .bpc-stage>.bpc-shift{z-index:6;transition:none !important;will-change:transform}\n.bpc .bpc-stage>.nbrick.bpc-lift{cursor:grabbing;outline:1px solid var(--ink,#171717);box-shadow:0 2px 6px rgba(24,32,44,.08),0 14px 36px rgba(24,32,44,.16)}\n.bpc .bpc-stage>.nbrick.bpc-shift{opacity:.85}\n.bpc .bpc-stage>.bpc-settle{z-index:5;transition:transform .28s cubic-bezier(.22,1,.36,1),box-shadow .28s ease-out !important}\n.bpc .bpc-stage>.nbrick.bpc-drop-target{outline:2px solid var(--ink,#171717);outline-offset:3px}\n/* 虚座位（11-24）：松手以后它会坐在哪，一张同样大的虚线卡；落点变了滑过去。插进一排时后面的卡让开。 */\n.bpc .bpc-stage>.bpc-drop-seat{position:absolute;z-index:4;box-sizing:border-box;border:1.5px dashed color-mix(in srgb,var(--ink,#171717) 45%,transparent);background:color-mix(in srgb,var(--ink,#171717) 4%,transparent);pointer-events:none;opacity:0;transform:scale(.97);transition:left .18s cubic-bezier(.22,1,.36,1),top .18s cubic-bezier(.22,1,.36,1),opacity .14s ease-out,transform .14s ease-out}\n.bpc .bpc-stage>.bpc-drop-seat.is-on{opacity:1;transform:none}\n.bpc .bpc-stage:is(.bpc-dragging,.bpc-drag-settle)>.bpc-add{opacity:0;pointer-events:none;transition:opacity .12s}\n.bpc .bpc-stage>.nbrick.bpc-make-room{transition:transform .2s cubic-bezier(.22,1,.36,1) !important}\n@media (prefers-reduced-motion:reduce){.bpc .bpc-stage>.bpc-settle,.bpc .bpc-stage>.bpc-drop-seat,.bpc .bpc-stage>.nbrick.bpc-make-room{transition:none !important}}\n/* 卡上的钮（11-14 晚；11-22 自由蓝图）：顶层右边 ➕、扳手（插槽）、删除，名字那层开始／暂停。各是一个直角小方框。 */\n.bpc .bpc-stage>.ncompact.ntree .node-for{margin-left:4px;color:var(--ink-2);font:500 10px/12px var(--font-ui);text-transform:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.bpc .bpc-stage>.ncompact.ntree .node-tools{grid-column:2;grid-row:1;justify-self:end;align-self:center;display:flex;gap:3px;margin-right:6px}\n.bpc .bpc-stage>.ncompact.ntree .node-actions{align-self:center;align-items:center;gap:3px;margin-right:6px}\n.bpc .bpc-stage>.ncompact.ntree :is(.node-tools,.node-actions) button,\n.bpc .bpc-stage>.ncompact.ntree .node-actions .node-toggle{\n  display:grid;place-items:center;flex:none;width:20px;min-width:20px;max-width:20px;height:20px;min-height:0;max-height:none;aspect-ratio:auto;\n  margin:0;padding:0;border:1px solid var(--line-strong);border-radius:0;background:var(--surface);color:var(--ink-2);cursor:pointer\n}\n.bpc .bpc-stage>.ncompact.ntree .node-tools button{height:15px}\n.bpc .bpc-stage>.ncompact.ntree :is(.node-tools,.node-actions) .node-icon{width:11px;height:11px}\n.bpc .bpc-stage>.ncompact.ntree .node-tools .node-icon{width:10px;height:10px}\n.bpc .bpc-stage>.ncompact.ntree :is(.node-tools,.node-actions) button:hover:not(:disabled){border-color:var(--ink);color:var(--ink);background:var(--surface)}\n.bpc .bpc-stage>.ncompact.ntree :is(.node-tools,.node-actions) button:focus-visible{outline:1px solid var(--ink);outline-offset:1px}\n.bpc .bpc-stage>.ncompact.ntree :is(.node-tools,.node-actions) button:disabled{opacity:.35;cursor:default}\n\n/* 皮肤共用图纸的节点状态色。 */\n.bpc .bpc-stage>.ntree.o-run,.bpc .bpc-stage>.ntree>.band.s-run{--character-state-color:var(--st-run-rail)}\n.bpc .bpc-stage>.ntree.o-wait,.bpc .bpc-stage>.ntree>.band.s-wait{--character-state-color:var(--st-wait-rail)}\n.bpc .bpc-stage>.ntree.o-ask,.bpc .bpc-stage>.ntree>.band.s-ask{--character-state-color:var(--st-ask-rail)}\n.bpc .bpc-stage>.ntree.o-stop,.bpc .bpc-stage>.ntree>.band.s-stop{--character-state-color:var(--st-stop-rail)}\n.bpc .bpc-stage>.ntree.o-done,.bpc .bpc-stage>.ntree>.band.s-done{--character-state-color:var(--st-done-rail)}\n.bpc .bpc-stage>.ntree.o-idle,.bpc .bpc-stage>.ntree>.band.s-idle{--character-state-color:var(--st-idle-rail)}\n/* 分工方案（段二）：方案里的节点画成灰的——虚线框、浅灰底、字淡一档；下面一条写谁提的、几个，和「＋ 新增节点」「不要」「确认」。 */\n.bpc .bpc-stage>.ncompact.ntree.is-gray{border-style:dashed;border-color:var(--ink-3,#8a8a8a);background:var(--frame,#f3f3f3)}\n.bpc .bpc-stage>.ncompact.ntree.is-gray>.bhead,.bpc .bpc-stage>.ncompact.ntree.is-gray>.band:not(.s-dead,.s-gone){background:transparent}\n.bpc .bpc-stage>.ncompact.ntree.is-gray :is(.bname,.r1,.node-role-kind,.node-role-number){color:var(--ink-2,#626262)}\n.bpc .bpc-stage>.ncompact.ntree.is-gray .node-tree-status{color:var(--ink-3,#8a8a8a)}\n/* 方案里要改的已有节点（11-25）：和灰卡同一种虚线框，卡上写的是改完的样子；确认了照常、取消了恢复。 */\n.bpc .bpc-stage>.ncompact.ntree.is-pending-edit{border-style:dashed;border-color:var(--ink-3,#8a8a8a)}\n/* 方案里要删的那片（11-26）：黑色虚线框，名字划掉，正文淡下去，状态字写「确认后删除」；最上面那张卡顶一个「不删了」。和待改（灰虚线、字照常）分得开。 */\n.bpc .bpc-stage>.ncompact.ntree.is-pending-delete{border-style:dashed;border-color:var(--ink,#171717)}\n.bpc .bpc-stage>.ncompact.ntree.is-pending-delete .bname{text-decoration:line-through;text-decoration-thickness:1.5px;color:var(--ink-2,#626262)}\n.bpc .bpc-stage>.ncompact.ntree.is-pending-delete :is(.r1,.node-role-kind,.node-role-number){opacity:.55}\n.bpc .bpc-stage>.ncompact.ntree.is-pending-delete .node-tree-status{opacity:1;color:var(--ink,#171717);font-weight:600}\n.bpc .bpc-stage>.ncompact.ntree .node-tools button.node-undo-delete{width:auto;min-width:0;max-width:none;padding:0 6px;border-color:var(--ink);color:var(--ink);font:500 10px/1 var(--font-ui)}\n.bpc .bpc-stage>.ncompact.ntree .node-tools button.node-undo-delete:hover{background:var(--ink);color:var(--surface)}\n.bpc .bpc-stage>.bpc-plan-bar{position:absolute;z-index:4;display:flex;align-items:center;gap:4px;height:28px;padding:0 4px 0 10px;border:1px solid var(--ink,#171717);background:var(--surface,#fff);color:var(--ink,#171717);font:12px/1 var(--font-ui,system-ui);white-space:nowrap}\n.bpc .bpc-stage>.bpc-plan-bar .bpc-plan-what{margin-right:6px;color:var(--ink-2,#626262)}\n.bpc .bpc-stage>.bpc-plan-bar button{height:20px;margin:0;padding:0 8px;border:1px solid var(--line-strong,#cfcfcf);border-radius:0;background:var(--surface,#fff);color:var(--ink,#171717);font:500 11px/1 var(--font-ui,system-ui);cursor:pointer}\n.bpc .bpc-stage>.bpc-plan-bar button:hover{border-color:var(--ink,#171717)}\n.bpc .bpc-stage>.bpc-plan-bar button.is-primary{border-color:var(--ink,#171717);background:var(--ink,#171717);color:var(--surface,#fff)}\n.bpc .bpc-stage>.bpc-plan-bar button:focus-visible{outline:1px solid var(--ink,#171717);outline-offset:1px}\n/* 收件箱（段二 2.6）：工具条正下方一块，不跟图纸走；三格答、定、看，格头一个小方块写类，后面名字和个数，能收起。\n   每条两行：谁、等了多久；它原话的开头（一行截断，全文在悬停里）。答、定点开就地回一句。样子照 11-18 收件箱样稿甲，只靠明度分三类。 */\n.bpc-inbox{margin-top:6px;width:min(340px,100cqw);max-height:min(46vh,420px);overflow:auto;border:1px solid var(--bpc-overlay-line,#d7dddb);background:var(--surface,#fff);box-shadow:0 1px 3px rgba(31,45,40,.06),0 4px 12px rgba(31,45,40,.06);pointer-events:auto;font:12px/1.45 var(--font-ui,system-ui)}\n/* 11-27 用户挑样稿甲：表头写件数，颜色照节点状态（有待回答＝橙黄 ask，只有待确认＝浅黄 wait 的纸色）；行左一个小方块分两类，编号单列。 */\n.bpc-inbox-head{display:flex;align-items:center;justify-content:space-between;gap:8px;height:24px;padding:0 10px;background:var(--st-ask-rail,#F2601C);color:#fff;font:500 11px/1 var(--font-mono,ui-monospace,monospace);letter-spacing:.04em;white-space:nowrap}\n.bpc-inbox[data-level=确认] .bpc-inbox-head{background:var(--st-wait-paper,#FFF7E2);color:var(--st-wait-ink,#3A2600);border-bottom:1px solid var(--st-wait-line,#EFC24E)}\n.bpc-inbox-head b{font-weight:600}\n.bpc-inbox-head span{overflow:hidden;text-overflow:ellipsis}\n.bpc-inbox-head i{font-style:normal}\n.bpc-inbox-row{display:flex}\n.bpc-inbox-row+.bpc-inbox-row{border-top:1px solid var(--hairline,#eeeeee)}\n.bpc-inbox-pick{display:flex;align-items:center;gap:8px;flex:1;min-width:0;margin:0;padding:7px 8px 7px 10px;border:0;background:transparent;color:var(--ink,#171717);text-align:left;cursor:pointer}\n.bpc-inbox-dismiss{display:grid;place-items:center;flex:0 0 30px;margin:0;padding:0;border:0;border-left:1px solid var(--hairline,#eeeeee);background:transparent;color:var(--ink-2,#626262);font:16px/1 var(--font-ui,system-ui);cursor:pointer}\n.bpc-inbox-pick:hover,.bpc-inbox-dismiss:not(:disabled):hover{background:var(--chip,#f5f5f5);color:var(--ink,#171717)}\n.bpc-inbox-pick:focus-visible,.bpc-inbox-dismiss:focus-visible{outline:1px solid var(--ink,#171717);outline-offset:-2px}\n.bpc-inbox-dismiss:disabled{opacity:.45;cursor:default}\n.bpc-inbox-mark{flex:none;width:8px;height:8px;box-sizing:border-box;background:var(--st-ask-rail,#F2601C)}\n.bpc-inbox-pick[data-wait=确认] .bpc-inbox-mark{background:var(--st-wait-paper,#FFF7E2);border:1px solid var(--st-wait-line,#EFC24E)}\n.bpc-inbox-pick code{flex:none;min-width:30px;color:var(--ink-2,#626262);font:11px/1 var(--font-mono,ui-monospace,monospace)}\n.bpc-inbox-pick b{flex:1;min-width:0;font-weight:500;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}\n.bpc-inbox-pick>span{flex:none;color:var(--ink-3,#9a9a9a);font-size:12px}\n.bpc-inbox-pick:hover>span{color:var(--ink,#171717)}\n/* 工具条上横排／竖排那个钮（11-22 晚）：和工具条上别的钮一样的平底小按钮。 */\n.bpc .bpc-direction{display:inline-flex;align-items:center;gap:5px;height:32px;margin:0;padding:0 8px;border:0;border-left:1px solid var(--bpc-overlay-divider,#e4e9e7);border-radius:0;background:transparent;color:var(--ink,#171717);font:500 11px/1 var(--font-ui,system-ui);cursor:pointer}\n.bpc .bpc-direction:hover{background:var(--chip,#f5f5f5)}\n.bpc .bpc-direction svg{display:block;width:15px;height:15px}\n.bpc .bpc-direction:focus-visible{outline:1px solid var(--ink,#171717);outline-offset:-2px}\n/* 空白蓝图上的首页（11-22 晚，照原来首页的样子）：背后一张神经网络（整层 45%），中间从上到下：一行小字、两行英文大标题、一行中文，加号。\n   整片不接手，只有加号能点；第一个节点建好就没了。（11-22 最近项目挪进顶栏下拉。） */\n.bpc-home{position:absolute;inset:0;z-index:4;pointer-events:none;animation:bpc-home-in .5s ease-out both}\n@keyframes bpc-home-in{from{opacity:0}}\n/* 11-23 主页是一张特殊的蓝图：只有节点卡、按钮、字和分割线（神经网络不挂了）。正中一块：加号在图纸正中，标题在上面；\n   左边一列节点卡（星标、最近、模板），离左边两格、上下居中，装不下的组点「还有 N 个」就地展开、列自己滚；鼠标停在卡上，灰树从卡的右边长出来。\n   尺寸和 首页.js 的 首页尺寸 一致：卡 216×44、卡间 8、组头 16＋8、组间 24、「还有」20＋8。 */\n.bpc-home-body{position:absolute;top:0;bottom:0}\n.bpc-home-center{--home-w:max(400px,min(560px,calc(100% - 96px)));position:absolute;inset:0;pointer-events:none;transition:opacity .22s ease}\n/* 11-23 用户挑了布局甲（样稿 https://claude.ai/artifact/PQ484BL1ig3orMbZWj2qUh）：卡收成贴左边的一条（264 宽，右边一根竖线，像蓝图左边的图例栏），\n   正中一栏（标题、加号）放在右边那块的正中，不再被左列挤偏；灰树从卡往右长进右边那块。 */\n.bpc-home-body:has(> .bpc-home-list) .bpc-home-center{left:264px}\n.bpc-home-body[data-ghost] .bpc-home-center{opacity:.12}\n.bpc-home-heading{position:absolute;left:50%;bottom:calc(50% + 112px);transform:translateX(-50%);width:var(--home-w);text-align:center}\n/* 11-28 用户挑了排版甲：英文是主句、放大，中文一行灰的副标，上面不再有小字。\n   字号按标题这一栏的宽算（cqi）：原来写的 var(--home-w) 里有百分数，放进 font 里百分数会按字号算、不按宽，一直落在 400px 那头。 */\n.bpc-home-heading{container-type:inline-size}\n.bpc-home-heading h1{margin:0;font:400 min(38px,6.8cqi)/1.15 BlueprintHomeInter,var(--font-ui,system-ui);letter-spacing:-.9px;color:var(--ink,#171717);text-wrap:balance}\n.bpc-home-heading h1>span{display:block}\n.bpc-home-chinese{margin:14px 0 0;font:400 16px/1.6 \"PingFang SC\",\"Microsoft YaHei\",sans-serif;letter-spacing:2px;color:var(--ink-3,#707070)}\n.bpc .bpc-home .bpc-empty-add{position:absolute;left:50%;top:50%;transform:translate(-50%,-24px);pointer-events:auto}\n.bpc-home-where{position:absolute;left:50%;top:calc(50% + 92px);transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:auto}\n.bpc-home-list{position:absolute;left:0;top:0;bottom:0;box-sizing:border-box;width:264px;display:flex;flex-direction:column;gap:24px;padding:24px;border-right:1px solid var(--line-strong,#d6d6d6);background:rgba(255,255,255,.55);overflow-x:hidden;overflow-y:auto;pointer-events:auto;scrollbar-width:thin}\n.bpc-home-list[data-open]{overflow-y:hidden}\n/* 项目里左窗收成左上角的 B 方块（约 50×50，离边 16）：这一条从它下面开始排。 */\n.bpc-home-list[data-under-mark]{padding-top:88px}\n/* 展开组填满剩余高度，多的卡片在组内滚动。 */\n.bpc-home-cards{display:flex;flex:1;flex-direction:column;gap:8px;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}\n.bpc-home-group{flex:none;display:flex;flex-direction:column;gap:8px;width:216px}\n.bpc-home-group[data-open]{flex:1;min-height:0}\n.bpc-home-group[data-animating]{position:relative;overflow:clip;min-height:0}\n.bpc-home-motion-ghost{position:absolute;inset:0;overflow:hidden;pointer-events:none}\n.bpc-home-group>.bpc-home-label,.bpc-home-group>.bpc-home-more{flex:none}\n.bpc-home-label{display:flex;align-items:center;gap:8px;height:16px;margin:0;padding:0;border:0;background:none;font:10.5px/16px var(--font-mono,ui-monospace,monospace);letter-spacing:1.2px;color:var(--ink-3,#8a8a8a);text-align:left}\n.bpc-home-label::after{content:\"\";flex:1;height:1px;background:var(--line-strong,#d6d6d6)}\n.bpc-home-label small{font:inherit;letter-spacing:0}\nbutton.bpc-home-label{cursor:pointer}\nbutton.bpc-home-label:hover{color:var(--ink,#171717)}\n.bpc-home-card{display:flex;flex:none;align-items:stretch;height:44px;box-sizing:border-box;border:1px solid var(--line-strong,#d6d6d6);background:var(--surface,#fff);color:var(--ink,#171717);cursor:pointer;transition:border-color .15s}\n.bpc-home-card:hover,.bpc-home-card:focus-visible{border-color:var(--ink,#171717);outline:none}\n.bpc .bpc-home .bpc-home-card:is(:focus,:focus-visible),.bpc .bpc-home :is(.bpc-home-more,.bpc-home-label):focus-visible{outline:none!important;box-shadow:none!important}\n.bpc .bpc-home .bpc-home-card:focus-visible{border-color:var(--ink,#171717)}\n.bpc-home-card[data-busy]{opacity:.6;cursor:progress}\n.bpc-home-card>i{flex:none;width:12px;background:var(--st-idle-rail,#e3e5e8)}\n.bpc-home-card>i[data-state=run]{background:var(--st-run-rail,#3f9a6a)}\n.bpc-home-card>i[data-state=ask]{background:var(--st-ask-rail,#d8743c)}\n.bpc-home-card>i[data-state=tpl]{background:repeating-linear-gradient(135deg,var(--ink,#171717) 0 1px,transparent 1px 5px);border-right:1px solid var(--line-strong,#d6d6d6)}\n.bpc-home-card>span{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:2px;padding:0 10px}\n.bpc-home-card b{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font:600 12.5px/1.25 \"PingFang SC\",\"Microsoft YaHei\",var(--font-ui,system-ui)}\n.bpc-home-card small{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font:10px/1.3 var(--font-mono,ui-monospace,monospace);color:var(--ink-3,#8a8a8a)}\n.bpc-home-card>button{flex:none;width:30px;margin:0;padding:0;border:0;border-left:1px solid var(--hairline,#e9e9e9);border-radius:0;background:none;color:var(--line-strong,#c4c4c4);font-size:12px;cursor:pointer}\n.bpc-home-card>button:hover,.bpc-home-card>button[aria-pressed=true]{color:var(--ink,#171717)}\n.bpc-home-more{height:20px;margin:0;padding:0;border:0;background:none;color:var(--ink-2,#5f5f5f);font:11px/20px var(--font-ui,system-ui);text-align:left;cursor:pointer}\n.bpc-home-more:hover{color:var(--ink,#171717);text-decoration:underline;text-underline-offset:3px}\n.bpc-home-error{flex:none;margin:0;font-size:11px;line-height:1.45;color:var(--st-stop-ink,#a33)}\n.bpc-home-ghost{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}\n.bpc-home-ghost path{fill:none;stroke:var(--ink-3,#b9bdc2);stroke-width:1;stroke-dasharray:var(--len);stroke-dashoffset:var(--len);animation:bpc-ghost-draw .3s ease-out forwards;animation-delay:var(--d)}\n.bpc-home-ghost g{opacity:0;animation:bpc-ghost-pop .22s ease-out forwards;animation-delay:var(--d)}\n.bpc-home-ghost rect.box{fill:var(--surface,#fff);stroke:var(--ink-3,#b9bdc2);stroke-dasharray:4 3}\n.bpc-home-ghost rect.strip{fill:var(--hairline,#eceef0)}\n.bpc-home-ghost text{font:600 12px \"PingFang SC\",\"Microsoft YaHei\",var(--font-ui,system-ui);fill:var(--ink-2,#8f949a)}\n.bpc-home-ghost text.k{font:400 10px var(--font-mono,ui-monospace,monospace);fill:var(--ink-3,#b3b7bc)}\n@keyframes bpc-ghost-draw{to{stroke-dashoffset:0}}\n@keyframes bpc-ghost-pop{from{opacity:0;transform:translateX(-6px)}to{opacity:1;transform:none}}\n@media (max-width:760px){.bpc-home-chinese{font-size:15px}}\n@media (prefers-reduced-motion:reduce){.bpc-home-ghost path{animation:none;stroke-dashoffset:0}.bpc-home-ghost g{animation:none;opacity:1}.bpc-home-center{transition:none}}\n@media (prefers-reduced-motion:reduce){.bpc-home{animation:none}}\n/* 加节点面板（11-22 晚用户挑了样稿乙）：从点开它的那个加号长出来（画布按加号摆 left／top），约 640×440，不跟着图纸缩放。\n   顶上一行：在做什么＋放在哪；左边一列四行，不画框，选中那行浅底、左边一条墨线；右边直接是要填的；底下一条横贯两栏。 */\n.bpc-add-float{--bpc-add-full-height:min(530px,calc(100vh - 150px));position:absolute;z-index:26;left:16px;top:16px;display:flex;align-items:center;gap:56px;pointer-events:none}\n.bpc-add-float[data-has-conversation-actions]{min-height:var(--bpc-add-full-height)}\n.bpc-add-panel{position:relative;flex:none;width:var(--bpc-add-panel-width,440px);height:var(--bpc-add-full-height);pointer-events:auto;display:flex;flex-direction:column;box-sizing:border-box;border:1px solid var(--ink,#171717);background:var(--surface,#fff);color:var(--ink,#171717);box-shadow:0 18px 40px rgba(0,0,0,.12);font:12px/1.45 var(--font-ui,system-ui);overflow:hidden;container-type:inline-size}\n.bpc-add-float[data-has-conversation-actions]>.bpc-add-panel{align-self:flex-start;transition:height .18s ease-out}\n.bpc-add-panel[data-branch]{height:auto;max-height:min(530px,calc(100vh - var(--topbar-h,44px) - var(--tabs-h,32px)))}\n.bpc-add-panel[data-branch] .bpc-add-body{flex:0 1 auto}\n.bpc-add-panel[data-branch] .bpc-add-step{flex:none}\n@media (prefers-reduced-motion:reduce){.bpc-add-float[data-has-conversation-actions]>.bpc-add-panel{transition:none}}\n.bpc-add-panel>header{flex:none;display:flex;align-items:center;gap:10px;height:40px;padding:0 6px 0 16px;border-bottom:1px solid var(--hairline,#e9e9e9)}\n.bpc-add-panel>header strong{flex:none;font:600 13px/1 var(--font-ui,system-ui)}\n.bpc-add-panel>header span{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:12px;color:var(--ink-3,#9a9a9a)}\n.bpc-add-panel>header button{margin-left:auto;width:28px;height:28px;padding:0;border:0;border-radius:0;background:none;color:var(--ink-3,#9a9a9a);font:16px/1 var(--font-ui,system-ui);cursor:pointer}\n.bpc-add-panel>header button:hover{color:var(--ink,#171717)}\n.bpc-add-body{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;margin:0}\n.bpc-add-choices{flex:none;display:flex;flex-direction:column;align-items:center;gap:8px;width:var(--bpc-add-card-width,200px);max-height:var(--bpc-add-full-height)}\n.bpc-add-kinds{display:flex;flex-direction:column;gap:14px;width:100%;min-height:0}\n.bpc-add-kinds[data-scrollable]{overflow:auto;scrollbar-width:thin;overscroll-behavior:contain;pointer-events:auto}\n.bpc-add-kinds[data-scrollable] .bpc-add-kind:focus-visible{outline-offset:-2px}\n.bpc-add-kind-divider{margin-block:2px -4px;border-block-start:1px solid color-mix(in srgb,var(--hairline,#e9e9e9) 65%,transparent)}\n.bpc-add-conversation-action{flex:none;display:inline-flex;align-items:center;gap:6px;min-height:30px;padding:0 10px;border:1px solid var(--line-strong,#cfcfcf);border-radius:4px;background:var(--surface,#fff);color:var(--ink-2,#5f5f5f);font:500 11.5px/1.25 var(--font-ui,system-ui);white-space:nowrap;cursor:pointer;pointer-events:auto}\n.bpc-add-conversation-action[data-near-origin]{position:absolute;left:var(--bpc-side-x);top:var(--bpc-side-y)}\n.bpc-add-conversation-action:hover:not(:disabled),.bpc-add-conversation-action[aria-pressed=true]{border-color:var(--ink,#171717);color:var(--ink,#171717)}\n.bpc-add-conversation-action[aria-pressed=true]{background:var(--sys-head,#f0f0f0)}\n.bpc-add-conversation-action:focus-visible{outline:1px solid var(--ink,#171717);outline-offset:2px}\n.bpc-add-conversation-action:disabled{opacity:.55;cursor:default}\n.bpc-add-conversation-summary{flex:none;display:flex;flex-wrap:wrap;gap:4px 8px;margin:0 0 12px;color:var(--ink-2,#5f5f5f);font-size:11px;overflow-wrap:anywhere}\n.bpc-add-conversation-summary time{white-space:nowrap}\n.bpc-add-import .bpc-add-conversation-summary{margin:8px 0 0}\n.bpc-add-conversation-summary dl{display:flex;flex-wrap:wrap;gap:4px 12px;margin:0}\n.bpc-add-conversation-summary dl>div{display:flex;flex-wrap:wrap;gap:2px 5px;min-width:0;max-width:100%}\n.bpc-add-conversation-summary dd{margin:0;min-width:0;color:var(--ink,#171717)}\n/* 左边四种画成图纸上的节点卡（11-23 用户）：左脊、顶上一层类型字、名字、一行介绍；选中的那张墨框、脊变黑、轻轻浮起来。 */\n.bpc-add-kind{position:relative;flex:none;display:grid;grid-template-columns:14px minmax(0,1fr);grid-template-rows:20px 30px minmax(0,1fr);width:100%;height:88px;margin:0;padding:0;border:1px solid var(--line-strong,#cfcfcf);border-radius:0;background:var(--surface,#fff);color:var(--ink,#171717);text-align:left;font:12px/1.45 var(--font-ui,system-ui);cursor:pointer;pointer-events:auto;box-shadow:0 2px 4px rgba(8,10,14,.10),0 12px 28px rgba(8,10,14,.20);transition:box-shadow .2s ease,border-color .2s ease,outline-color .2s ease}\n.bpc-add-kind-spine{grid-row:1/4;grid-column:1;background:#e3e5e8;transition:background .2s ease}\n.bpc-add-kind-head{grid-column:2;display:flex;align-items:center;gap:6px;min-width:0;padding:0 7px;white-space:nowrap;overflow:hidden;background:var(--sys-head,#f0f0f0);font:500 10px/1 var(--font-mono,ui-monospace,monospace);letter-spacing:.04em;color:var(--ink-2,#5f5f5f)}\n.bpc-add-kind-head b{font-weight:700;color:var(--ink,#171717)}\n.bpc-add-kind-head em{margin-left:auto;font-style:normal;font-size:9.5px;color:var(--ink-3,#9a9a9a)}\n.bpc-add-kind-name{grid-column:2;display:flex;align-items:center;padding:0 8px;border-bottom:1px solid var(--hairline,#e9e9e9);font:600 12.5px/1 var(--font-ui,system-ui);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.bpc-add-kind-name.has-agent-logo{position:relative;padding-inline-start:26px;--node-agent-logo-inset:8px}\n.bpc-add-kind-say{grid-column:2;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;padding:5px 8px 0;font-size:10.5px;line-height:1.4;color:var(--ink-2,#5f5f5f);overflow:hidden}\n.bpc-add-kind:hover:not(:disabled){border-color:var(--ink-3,#9a9a9a)}\n.bpc-add-kind[aria-pressed=true]{border-color:var(--ink,#171717);outline:1px solid var(--ink,#171717);box-shadow:0 2px 4px rgba(8,10,14,.12),0 16px 36px rgba(8,10,14,.28),0 40px 90px rgba(8,10,14,.22)}\n.bpc-add-kind[aria-pressed=true] .bpc-add-kind-spine{background:var(--ink,#171717)}\n.bpc-add-kind:disabled{cursor:default}.bpc-add-kind:disabled>*{opacity:.5}\n.bpc-add-kind:focus-visible{outline:1px solid var(--ink,#171717);outline-offset:2px}\n.bpc .bpc-add-kinds>.bpc-add-agent-settings{align-self:center;flex:none;display:inline-flex;align-items:center;gap:4px;width:auto;padding:0 6px;font:11px/1 var(--font-ui,system-ui);white-space:nowrap;pointer-events:auto}\n.bpc .bpc-add-kinds>.bpc-add-agent-settings:disabled{opacity:.5;cursor:default}\n.bpc-add-side{min-width:0;min-height:0;overflow:auto;display:flex;flex-direction:column}\n.bpc-add-step{flex:1;min-height:0;display:flex;flex-direction:column;padding:16px 18px 14px}\n.bpc-add-import>label{flex:none}\n.bpc-add-import .bpc-import-scope{margin:0 0 8px}\n.bpc-add-panel .bpc-add-import select{display:block;width:100%;min-width:0;height:32px;padding:0 8px;border:1px solid var(--line-strong,#d6d6d6);background:var(--surface,#fff);color:var(--ink,#171717);font:inherit}\n.bpc-add-panel .bpc-import-search{margin-bottom:0}\n.bpc-import-results{flex:1;min-height:84px;overflow:auto;border:1px solid var(--line-strong,#d6d6d6);border-top:0}\n.bpc-import-results>p{padding:9px 10px;overflow-wrap:anywhere}\n.bpc-import-list{list-style:none;margin:0;padding:0}\n.bpc-import-list>li{border-bottom:1px solid var(--hairline,#e9e9e9)}\n.bpc-import-session,.bpc-import-more{width:100%;border:0;background:var(--surface,#fff);color:var(--ink,#171717);font:inherit;cursor:pointer}\n.bpc-import-session{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:baseline;gap:2px 8px;padding:8px 10px;border-inline-start:3px solid transparent;text-align:start}\n.bpc-import-session:hover:not(:disabled),.bpc-import-session[aria-pressed=true],.bpc-import-more:hover:not(:disabled){background:var(--workspace,#f7f7f7)}\n.bpc-import-session[aria-pressed=true]{border-inline-start-color:var(--selection-line,var(--ink,#171717))}\n.bpc-import-session:focus-visible,.bpc-import-more:focus-visible{outline:1px solid var(--selection-line,var(--ink,#171717));outline-offset:-2px}\n.bpc-import-name{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-weight:600}\n.bpc-import-session time,.bpc-import-session small{color:var(--ink-3,#707070);font-size:10.5px}\n.bpc-import-session small{grid-column:1/-1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}\n.bpc-import-more{padding:8px 10px;color:var(--ink-2,#5f5f5f)}\n.bpc-import-session:disabled,.bpc-import-more:disabled{cursor:default}\n.bpc-add-lead{display:flex;align-items:baseline;gap:8px;margin:0 0 10px;font-size:11px;color:var(--ink-2,#5f5f5f)}\n.bpc-add-lead b{font:600 12.5px/1.3 var(--font-ui,system-ui);color:var(--ink,#171717)}\n.bpc-add-preset-heading{flex:none;align-items:center;justify-content:space-between;flex-wrap:wrap}\n.bpc-add-new-preset{min-height:28px;padding:0 8px;border:1px solid var(--line-strong,#d6d6d6);background:var(--surface,#fff);color:var(--ink,#171717);font:inherit;cursor:pointer}\n.bpc-add-new-preset:hover{background:var(--workspace,#f7f7f7);border-color:var(--ink,#171717)}\n.bpc-add-new-preset:focus-visible{outline:1px solid var(--ink,#171717);outline-offset:2px}\n.bpc-add-back{margin:0 0 0 auto;padding:0;border:0;background:none;color:var(--ink-2,#5f5f5f);font:inherit;cursor:pointer}\n.bpc-add-back:hover{color:var(--ink,#171717);text-decoration:underline}\n.bpc-add-panel label{display:block;margin:0 0 12px}\n.bpc-add-panel label>span{display:flex;align-items:baseline;gap:6px;margin-bottom:5px;font-size:11px;color:var(--ink-2,#5f5f5f)}\n.bpc-add-panel label small{font-size:10.5px;color:var(--ink-3,#9a9a9a)}\n.bpc-add-panel input,.bpc-add-panel textarea{display:block;box-sizing:border-box;width:100%;margin:0;padding:7px 9px;border:1px solid var(--line-strong,#d6d6d6);border-radius:0;background:var(--surface,#fff);color:var(--ink,#171717);font:12.5px/1.45 var(--font-ui,system-ui);outline:0}\n.bpc-add-panel input{height:32px}\n.bpc-add-panel textarea{resize:none}\n.bpc-add-panel input:focus,.bpc-add-panel textarea:focus{border-color:var(--ink,#171717)}\n.bpc-add-panel input::placeholder,.bpc-add-panel textarea::placeholder{color:var(--ink-3,#9a9a9a);opacity:1}\n.bpc-add-panel .bpc-add-grow{flex:1;min-height:84px;display:flex;flex-direction:column;margin-bottom:0}\n.bpc-add-panel .bpc-add-grow textarea{flex:1;min-height:60px}\n.bpc-add-panel .bpc-add-note{margin:0;font-size:11px;line-height:1.5;color:var(--ink-3,#9a9a9a)}\n.bpc-add-panel .bpc-add-error{margin:0;font-size:11px;line-height:1.4;color:var(--st-stop-ink,#a33)}\n.bpc-add-panel .bpc-add-masters{border:1px solid var(--line-strong,#d6d6d6)}\n.bpc-add-presets .bpc-add-masters{min-height:0;overflow:auto}\n.bpc-add-panel .bpc-add-master{display:flex;align-items:stretch;border-bottom:1px solid var(--hairline,#e9e9e9)}\n.bpc-add-panel .bpc-add-master:last-child{border-bottom:0}\n.bpc-add-panel .bpc-add-masters .bpc-add-master-pick{position:relative;display:block;flex:1;min-width:0;width:100%;margin:0;padding:8px 12px;border:0;border-radius:0;background:var(--surface,#fff);color:var(--ink,#171717);text-align:left;font:12px/1.35 var(--font-ui,system-ui);cursor:pointer}\n.bpc-add-panel .bpc-add-masters .bpc-add-master-pick:hover{background:var(--workspace,#f7f7f7)}\n.bpc-add-panel .bpc-add-masters .bpc-add-master-pick:hover::before{content:\"\";position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--ink,#171717)}\n.bpc-add-panel .bpc-add-masters button:focus-visible{outline:1px solid var(--ink,#171717);outline-offset:-2px}\n/* 星标：每行右边一格，空心＝没星、实心＝带星（带星的排最上面）；直角、黑白。 */\n.bpc-add-panel .bpc-add-star{flex:none;width:40px;margin:0;padding:0;border:0;border-left:1px solid var(--hairline,#e9e9e9);border-radius:0;background:var(--surface,#fff);color:var(--ink-3,#9a9a9a);font:15px/1 var(--font-ui,system-ui);cursor:pointer}\n.bpc-add-panel .bpc-add-star:hover{color:var(--ink,#171717);background:var(--workspace,#f7f7f7)}\n.bpc-add-panel .bpc-add-star[aria-pressed=true]{color:var(--ink,#171717)}\n.bpc-add-panel .bpc-add-masters b{display:flex;align-items:baseline;gap:6px;font-weight:600}\n.bpc-add-presets .bpc-add-master-pick b{flex-wrap:wrap;row-gap:3px;overflow-wrap:anywhere}\n.bpc-add-panel .bpc-add-masters .bpc-add-system{padding:0 4px;border:1px solid var(--line-strong,#d6d6d6);color:var(--ink-2,#5f5f5f);font:500 9.5px/14px var(--font-ui,system-ui)}\n.bpc-add-panel .bpc-add-masters span{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:11px;color:var(--ink-2,#5f5f5f)}\n.bpc-add-masters+.bpc-add-note{margin-top:10px}\n.bpc-add-foot{grid-column:1;display:flex;align-items:center;justify-content:flex-end;gap:6px;min-height:52px;padding:0 16px;border-top:1px solid var(--hairline,#e9e9e9)}\n.bpc-add-foot>p{flex:1;min-width:0}\n.bpc-add-foot button{height:30px;padding:0 14px;border:1px solid var(--line-strong,#d6d6d6);border-radius:0;background:var(--surface,#fff);color:var(--ink,#171717);font:500 12px/1 var(--font-ui,system-ui);cursor:pointer}\n.bpc-add-foot button:hover:not(:disabled){border-color:var(--ink,#171717)}\n.bpc-add-foot button.is-primary{border-color:var(--ink,#171717);background:var(--ink,#171717);color:var(--surface,#fff)}\n.bpc-add-foot button:disabled{opacity:.45;cursor:default}\n.bpc-add-foot button:focus-visible{outline:1px solid var(--ink,#171717);outline-offset:1px}\n/* Codex、Claude Code 的就绪（原来左窗「Agent 选择」的两张卡，并进来了）：一行三盏方灯，右边检测／去登录；下面模型和思考程度。 */\n.bpc-add-agent{margin:0 0 14px}\n.bpc-add-agent .bpc-add-note{margin:6px 0 0}\n.bpc-add-panel .bpc-add-off{color:var(--ink-2,#5f5f5f)}\n.bpc-add-goto{margin-left:8px;height:22px;padding:0 10px;border:1px solid var(--ink,#171717);border-radius:0;background:var(--surface,#fff);color:var(--ink,#171717);font:500 11px/1 var(--font-ui,system-ui);cursor:pointer;vertical-align:middle}\n.bpc-add-goto:hover{background:var(--ink,#171717);color:var(--surface,#fff)}\n.bpc-add-pick{display:grid;grid-template-columns:minmax(0,1fr) 110px;gap:8px;margin-top:12px}\n.bpc-add-pick label{margin:0}\n.bpc-add-pick select{display:block;box-sizing:border-box;width:100%;height:32px;margin:0;padding:0 8px;border:1px solid var(--line-strong,#d6d6d6);border-radius:0;background:var(--surface,#fff);color:var(--ink,#171717);font:12.5px var(--font-ui,system-ui)}\n.bpc-add-pick select:disabled{color:var(--ink-3,#9a9a9a)}\n/* dsh 节点的模型（12-04）：「模型」一行小字，下面一排几家（跟项目、DeepSeek、GLM、MiniMax、Kimi），按下的那家墨底白字，还没接上的灰字虚框；再下面型号和思考程度。 */\n.bpc-add-model{margin:0 0 14px}\n.bpc-add-model-title{display:block;margin:0 0 6px;color:var(--ink-2,#5f5f5f);font-size:12px}\n.bpc-add-model-fams{display:flex;flex-wrap:wrap;gap:4px}\n.bpc-add-model-fams button{height:28px;padding:0 12px;border:1px solid var(--line-strong,#d6d6d6);border-radius:0;background:var(--surface,#fff);color:var(--ink,#171717);font:500 12px/1 var(--font-ui,system-ui);cursor:pointer}\n.bpc-add-model-fams button:hover{border-color:var(--ink,#171717)}\n.bpc-add-model-fams button[data-off]{border-style:dashed;color:var(--ink-3,#9a9a9a)}\n.bpc-add-model-fams button[aria-checked=true]{border-style:solid;border-color:var(--ink,#171717);background:var(--ink,#171717);color:var(--surface,#fff)}\n.bpc-add-model-fams button:focus-visible{outline:1px solid var(--ink,#171717);outline-offset:1px}\n.bpc-add-model .bpc-add-pick{margin-top:8px}\n.bpc-add-model .bpc-add-note{margin:6px 0 0}\n.bpc-add-branch-options{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,4fr);align-items:start;gap:10px}\n.bpc-add-branch-options>.bpc-add-pick{grid-template-columns:minmax(0,1fr);margin:0}\n.bpc-add-branch-options :is(.bpc-add-model,.bpc-add-agent) .bpc-add-pick{grid-template-columns:minmax(0,1fr) 90px;margin:0}\n.bpc-add-branch-options :is(.bpc-add-model,.bpc-add-agent){min-width:0;margin:0}\n.bpc-add-branch-options .bpc-add-goto{margin:6px 0 0}\n/* 面板开着时首页那几行字淡下去（样稿乙），只留加号和面板。 */\n.bpc-home[data-adding] .bpc-home-heading,.bpc-home[data-adding] .bpc-home-where,.bpc-home[data-adding] .bpc-home-list{opacity:.18}\n.bpc-home[data-adding] .bpc-empty-add>small{visibility:hidden}\n/* 点开加号那一下（11-22 晚用户：「点击这个 + 后有某种居中和页面调整」）：镜头滑过去、首页钉在图纸上一起走（画布.js 的 `摆`）；面板淡入、从加号那边轻轻推出来。 */\n/* 选项读齐后，节点卡整组淡入，连线同时开始绘制。 */\n.bpc-add-float:not([data-ready]){visibility:hidden}\n.bpc-add-float[data-ready]>.bpc-add-panel{animation:bpc-add-in .55s cubic-bezier(.16,1,.3,1) .16s both}\n.bpc-add-float:not([data-options-ready])>.bpc-add-choices{visibility:hidden}\n.bpc-add-float[data-ready][data-options-ready]>.bpc-add-choices{animation:bpc-kind-in .3s ease-out both}\n@keyframes bpc-kind-in{from{opacity:0}to{opacity:1}}\n/* 端点各自设置 visibility，加载时用整层透明度把线和端点一起隐藏。 */\n.bpc-add-wire:not([data-ready][data-options-ready]){opacity:0}\n.bpc-add-wire[data-ready][data-options-ready] path.is-on{stroke-dasharray:1;animation:bpc-wire-in .3s cubic-bezier(.16,1,.3,1) both}\n.bpc-add-wire[data-ready][data-options-ready] path.is-link{stroke-dasharray:1;animation:bpc-wire-in .25s cubic-bezier(.16,1,.3,1) .22s both}\n.bpc-add-wire[data-ready][data-options-ready] path.is-rest{animation:bpc-kind-in .3s ease-out both}\n.bpc-add-wire[data-ready][data-options-ready] circle{animation:bpc-dot-in .1s linear .28s both}\n@keyframes bpc-wire-in{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}\n@keyframes bpc-dot-in{from{opacity:0}}\n/* 从加号那条边水平往右展开：左边先出来，一路揭到右边；不上下动。 */\n@keyframes bpc-add-in{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}\n@media (prefers-reduced-motion:reduce){.bpc-add-float[data-ready]>.bpc-add-panel,.bpc-add-float[data-ready][data-options-ready]>.bpc-add-choices,.bpc-add-wire[data-ready][data-options-ready] path,.bpc-add-wire[data-ready][data-options-ready] circle{animation:none}}\n/* 加节点面板开着时（11-23 用户：「像是这个节点从地图上浮起来的感觉，类似主界面浮在 blueprint 上的感觉，然后背景暗了」）：\n   图纸里一张均匀的暗幕盖住所有卡和线；起始节点、点开的加号抬到暗幕上面，带和浮窗同一种分层阴影、轻轻抬起；面板和连线在图纸上面一层。 */\n.bpc .bpc-stage>.bpc-add-veil{position:absolute;left:-60000px;top:-60000px;width:120000px;height:120000px;z-index:40;background:rgba(16,19,24,.36);pointer-events:none;animation:bpc-veil-in .3s ease-out both}\n@keyframes bpc-veil-in{from{opacity:0}}\n/* 不往上抬（11-23 用户：连线先错位、到位才变直——动画层的线照卡的实际位置描，抬了 4px 就和虚线卡错开）；浮起只靠阴影和墨线框。 */\n.bpc .bpc-stage>.nbrick.is-add-origin{z-index:41;outline:1px solid var(--ink,#171717);box-shadow:0 2px 4px rgba(8,10,14,.12),0 16px 36px rgba(8,10,14,.30),0 44px 100px rgba(8,10,14,.28);transition:box-shadow .25s ease}\n.bpc .bpc-stage>.bpc-add.is-open{z-index:41}\n.bpc-add-panel{box-shadow:0 2px 4px rgba(8,10,14,.10),0 14px 34px rgba(8,10,14,.22),0 44px 100px rgba(8,10,14,.26)}\n.bpc-add-wire{position:absolute;inset:0;width:100%;height:100%;z-index:25;pointer-events:none;overflow:visible}\n.bpc-add-wire path{fill:none;stroke:var(--ink,#171717);stroke-width:1.6}\n.bpc-add-wire path.is-rest{stroke:rgba(255,255,255,.9);stroke-width:1.2;stroke-dasharray:4 4}\n.bpc-add-wire circle{fill:var(--ink,#171717)}\n@media (prefers-reduced-motion:reduce){.bpc .bpc-stage>.bpc-add-veil{animation:none}}\n/* 画布底部一行轻提示（几秒后消失）。 */\n.bpc-soft-note{position:absolute;left:50%;bottom:24px;z-index:30;transform:translateX(-50%);margin:0;padding:8px 14px;border:1px solid var(--ink,#171717);background:var(--surface,#fff);color:var(--ink,#171717);font:12px/1.4 var(--font-ui,system-ui);box-shadow:0 8px 24px rgba(16,19,24,.14);pointer-events:none;animation:bpc-soft-note 4.2s ease both}\n@keyframes bpc-soft-note{0%{opacity:0;translate:0 6px}8%,85%{opacity:1;translate:0 0}100%{opacity:0}}\n@media (prefers-reduced-motion:reduce){.bpc-soft-note{animation:none}}\n/* 竖排加节点时的虚线卡（11-23 用户挑了竖排样稿乙）：新节点会落的位置，浮在暗幕上面、虚线框、不能点；这时加号本身藏起来，线从虚线卡出。 */\n.bpc .bpc-stage>.nbrick.is-add-ghost{z-index:41;opacity:1;pointer-events:none;border:1px dashed var(--ink,#171717) !important;background:var(--surface,#fff);box-shadow:0 10px 28px rgba(8,10,14,.20);animation:bpc-ghost-in .3s ease-out both}\n.bpc .bpc-stage>.nbrick.is-add-ghost button{visibility:hidden}\n.bpc .bpc-stage>.ncompact.ntree.is-add-ghost :is(.bname,.r1){color:var(--ink,#171717)}\n@keyframes bpc-ghost-in{from{opacity:0}}\n.bpc.has-add-ghost .bpc-stage>.bpc-add.is-open{visibility:hidden}\n@media (prefers-reduced-motion:reduce){.bpc .bpc-stage>.nbrick.is-add-ghost{animation:none}}\n/* 外置节点：右边先挑交给哪一个（Codex／Claude Code），两格直角棱线，选中墨底。 */\n.bpc-add-pickext{display:grid;grid-template-columns:1fr 1fr;margin:0 0 12px;border:1px solid var(--line-strong,#d6d6d6)}\n/* run 里挑哪一种（11-24）：通用、专家、外置三格，和下面 Codex／Claude Code 那一行同一个样子。 */\n.bpc-add-pickext.bpc-add-runs{grid-template-columns:1fr 1fr 1fr}\n.bpc-add-pickext button{height:32px;margin:0;padding:0 10px;border:0;border-radius:0;background:var(--surface,#fff);color:var(--ink,#171717);font:500 12.5px/1 var(--font-ui,system-ui);cursor:pointer}\n.bpc-add-pickext button+button{border-left:1px solid var(--line-strong,#d6d6d6)}\n.bpc-add-pickext button[aria-checked=true]{background:var(--ink,#171717);color:var(--surface,#fff)}\n.bpc-add-pickext button:focus-visible{outline:1px solid var(--ink,#171717);outline-offset:-3px}\n/* 收件箱挂在第一个节点（后台 `树.总管`）的卡左边（11-27 用户：「放在侧面，向上展开，不要影响节点图的结构」）：图纸里的一块，跟着平移缩放，和卡一样宽；\n   坞的 top 是卡底，往上平移自己那么高，件多了往上长；排布不给它留地方。 */\n.bpc .bpc-stage>.bpc-inbox-dock{position:absolute;z-index:5;transform:translateY(-100%)}\n.bpc .bpc-stage>.bpc-inbox-dock>.bpc-inbox{margin-top:0;width:100%;max-height:none;overflow:visible;box-shadow:none}\n/* 主页模板那一组（11-24）：第一行「新建模板」，每张模板卡右边修改、删除、星标三个钮。 */\n.bpc-home-card[data-kind=new]>i{display:grid;place-items:center;width:12px;background:none;border-right:1px dashed var(--line-strong,#d6d6d6);color:var(--ink-2,#5f5f5f);font:300 13px/1 var(--font-mono,ui-monospace,monospace);font-style:normal}\n.bpc-home-card[data-kind=new]{border-style:dashed}\n.bpc-home-card[data-kind=new]:hover,.bpc-home-card[data-kind=new]:focus-visible{border-style:solid}\n.bpc-home-card>button.bpc-home-tool{display:grid;place-items:center;width:26px}\n.bpc-home-card>button.bpc-home-tool+button{width:26px}\n.bpc-home-card>button[aria-disabled=true]{opacity:.35;cursor:not-allowed}\n.bpc-home-card>button[aria-disabled=true]:hover{color:var(--line-strong,#c4c4c4)}\n.bpc-home-card>button[data-confirm]{background:var(--ink,#171717);color:var(--surface,#fff)}\n.bpc-home-card>button[data-confirm]:hover{color:var(--surface,#fff)}\n.bpc .bpc-home .bpc-home-card>button:focus-visible{outline:none!important;box-shadow:inset 0 0 0 1px var(--ink,#171717)!important}\n\n.bpc .bpc-stage>.ncompact.ntree .node-actions button.node-versions{border-color:var(--ink);color:var(--ink);font:600 9px/1 var(--font-mono,ui-monospace,monospace);letter-spacing:0}\n.bpc .bpc-stage>.ncompact.ntree .node-actions button.node-versions:hover:not(:disabled){background:var(--ink);color:var(--surface)}\n/* 换类型钮在开工过的卡上灰着（aria-disabled，停上去照样有提示说为什么）。 */\n.bpc .bpc-stage>.ncompact.ntree .node-tools button[aria-disabled=true]{opacity:.35;cursor:default}\n.bpc .bpc-stage>.ncompact.ntree .node-tools button[aria-disabled=true]:hover{border-color:var(--line-strong);color:var(--ink-2)}\n.bpc-vs{position:absolute;left:0;top:0;z-index:30;pointer-events:none}\n/* 背后那片淡下去：画在 scene 里，跟着图纸走，所以给一大片。 */\n.bpc-vs-dim{position:absolute;left:-50000px;top:-50000px;width:100000px;height:100000px;background:var(--workspace,#F6F6F6);opacity:0;pointer-events:auto;transition:opacity .28s ease}\n.bpc-vs[data-open] .bpc-vs-dim{opacity:.72}\n.bpc-vs[data-closing] .bpc-vs-dim{opacity:0}\n.bpc-vs-stack{position:absolute;pointer-events:auto;outline:none}\n.bpc-vs-card{position:absolute;left:0;right:0;box-sizing:border-box;display:flex;flex-direction:column;overflow:hidden;background:var(--surface,#fff);border:1px solid var(--line-strong,#cfcfcf);color:var(--ink,#171717);transform-origin:50% 50%;cursor:pointer;\n  transition:top .34s cubic-bezier(.2,.85,.25,1),height .34s cubic-bezier(.2,.85,.25,1),width .34s cubic-bezier(.2,.85,.25,1),transform .34s cubic-bezier(.2,.85,.25,1),opacity .26s ease,box-shadow .2s ease,border-color .2s ease}\n.bpc-vs-card[data-at=up]{transform-origin:50% 100%;box-shadow:0 -1px 0 rgba(0,0,0,.02),0 -6px 14px rgba(20,24,28,.05)}\n.bpc-vs-card[data-at=down]{transform-origin:50% 0;justify-content:flex-end;box-shadow:0 6px 14px rgba(20,24,28,.05)}\n.bpc-vs-card[data-at=mid]{cursor:default;border-color:var(--ink,#171717);box-shadow:0 0 0 1px var(--ink,#171717),0 14px 34px rgba(20,24,28,.14)}\n.bpc-vs-card:not([data-at=mid]):hover{border-color:var(--ink,#171717)}\n.bpc-vs-head{display:flex;align-items:center;gap:8px;flex:none;height:24px;padding:0 8px;border-bottom:1px solid var(--hairline,#e6e6e6);background:var(--chip,#f5f5f5);font:10px/1 var(--font-mono,ui-monospace,monospace);color:var(--ink-3,#8a8a8a);white-space:nowrap}\n.bpc-vs-head>i{font-style:normal;font-weight:700;color:var(--ink,#171717);letter-spacing:.02em}\n.bpc-vs-head>span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}\n.bpc-vs-head>em{font-style:normal;font-weight:600;letter-spacing:.08em;color:var(--ink,#171717)}\n.bpc-vs-head>em.is-run{color:var(--st-run-rail,#3f9a6a);font-weight:500;letter-spacing:0}\n.bpc-vs-head>em.is-run::before{content:\"● \"}\n.bpc-vs-card.is-current .bpc-vs-head>i{padding:2px 4px;background:var(--ink,#171717);color:var(--surface,#fff)}\n.bpc-vs-title{display:block;flex:none;padding:6px 8px 0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font:600 12.5px/1.35 \"PingFang SC\",\"Microsoft YaHei\",var(--font-ui,system-ui)}\n.bpc-vs-card[data-at=down] .bpc-vs-title{padding-bottom:6px}\n.bpc-vs-meta{margin:0;padding:4px 8px 8px;font:10.5px/1.5 \"PingFang SC\",var(--font-ui,system-ui);color:var(--ink-2,#626262);animation:bpc-vs-fade .3s ease both .12s}\n.bpc-vs-card.is-fresh .bpc-vs-head>i{background:none;color:var(--ink,#171717);border:1px dashed var(--ink,#171717)}\n/* 右边一列：↑ 第几张 ↓、版本圆点、一行提示 */\n.bpc-vs-rail{position:absolute;top:0;display:flex;flex-direction:column;align-items:flex-start;gap:4px;opacity:0;transform:translateX(-6px);transition:opacity .25s ease .1s,transform .3s cubic-bezier(.2,.85,.25,1) .1s,left .34s cubic-bezier(.2,.85,.25,1)}\n.bpc-vs[data-open] .bpc-vs-rail{opacity:1;transform:none}\n.bpc-vs[data-closing] .bpc-vs-rail{opacity:0;transition-delay:0s}\n.bpc .bpc-vs-rail>button{width:24px;height:24px;display:grid;place-items:center;margin:0;padding:0;border:1px solid var(--line-strong,#cfcfcf);border-radius:0;background:var(--surface,#fff);color:var(--ink,#171717);font:12px/1 var(--font-mono,ui-monospace,monospace);cursor:pointer}\n.bpc .bpc-vs-rail>button:hover:not(:disabled){border-color:var(--ink,#171717)}\n.bpc .bpc-vs-rail>button:disabled{opacity:.35;cursor:default}\n.bpc-vs-rail>b{min-width:24px;white-space:nowrap;text-align:center;font:600 10.5px/16px var(--font-mono,ui-monospace,monospace)}\n.bpc-vs-dots{display:flex;flex-direction:column;gap:4px;margin:4px 0 0 9px}\n.bpc-vs-dots>i{width:6px;height:6px;border:1px solid var(--ink-3,#9a9a9a);cursor:pointer;transition:background .2s ease,border-color .2s ease}\n.bpc-vs-dots>i[data-on]{background:var(--ink,#171717);border-color:var(--ink,#171717)}\n.bpc-vs-rail>small{display:flex;flex-direction:column;margin-top:6px;white-space:nowrap;font:10px/1.4 var(--font-mono,ui-monospace,monospace);color:var(--ink-3,#8a8a8a)}\n.bpc-vs-msg{position:absolute;left:0;right:0;margin:0;padding:6px 8px;background:var(--surface,#fff);border:1px solid var(--st-stop-line,#d9a3a0);font:11px/1.45 \"PingFang SC\",var(--font-ui,system-ui);color:var(--st-stop-ink,#9b4037)}\n@keyframes bpc-vs-fade{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}\n@media (prefers-reduced-motion:reduce){.bpc-vs-card,.bpc-vs-dim,.bpc-vs-rail{transition:none!important}.bpc-vs-meta{animation:none}}\n\n/* 标记：无→黄→红→无；显眼的彩色边框，小旗同色。\n   卡本身、状态条、状态字都照原样，只在卡外面套一圈彩色框（深色描边夹着亮色，浅色、深色界面都看得清）。用 box-shadow，不改卡的大小、不挤别的东西；\n   选中的那圈墨线往外让到黄框外面，两圈都看得到。钮按下去保持按下的样子（实心、略往里压）。选择器比各皮肤的卡、钮都多一层。 */\n.bpc .bpc-stage>.nbrick.ncompact.ntree.is-marked{--mark-rail:#FFC61A;--mark-edge:#B98A00;--mark-ink:#2B1F00;--mark-ring:0 0 0 1px var(--mark-edge),0 0 0 4px var(--mark-rail),0 0 0 5px var(--mark-edge)}\n.bpc .bpc-stage>.nbrick.ncompact.ntree.is-marked.is-marked-red{--mark-rail:#F2524B;--mark-edge:#B32620;--mark-ink:#310704}\n.bpc .bpc-stage>.nbrick.ncompact.ntree.is-marked:not(.sel){box-shadow:var(--mark-ring)}\n.bpc .bpc-stage>.nbrick.ncompact.ntree.is-marked.sel{box-shadow:var(--mark-ring),0 6px 16px #0000001f;outline-offset:7px}\n.bpc .bpc-stage>.nbrick.ncompact.ntree.is-marked .node-actions button.node-mark.is-on,\n.bpc .bpc-stage>.nbrick.ncompact.ntree.is-marked .node-actions button.node-mark.is-on:hover{border-color:var(--mark-edge);background:var(--mark-rail);color:var(--mark-ink);box-shadow:inset 0 1px 2px #0000002e}\n/* 首页蓝图卡的「修改」（11-28）：卡就地换成一张小表，直角黑白，和卡同宽。 */\n.bpc-home-edit{display:grid;gap:7px;padding:9px 10px 10px;border:1px solid var(--ink,#171717);background:var(--surface,#fff);color:var(--ink,#171717)}\n.bpc-home-edit label{display:grid;gap:3px}\n.bpc-home-edit label span{font-size:10.5px;color:var(--ink-2,#626262)}\n.bpc-home-edit input{box-sizing:border-box;width:100%;height:28px;margin:0;padding:0 7px;border:1px solid var(--line-strong,#d6d6d6);border-radius:0;background:var(--surface,#fff);color:var(--ink,#171717);font:12.5px/1 \"PingFang SC\",\"Microsoft YaHei\",var(--font-ui,system-ui)}\n.bpc-home-edit input:focus{outline:0;border-color:var(--ink,#171717)}\n.bpc-home-edit-path{display:grid;gap:3px;margin:0;font-size:10.5px;color:var(--ink-2,#626262)}\n.bpc-home-edit-path code{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font:10px/1.3 var(--font-mono,ui-monospace,monospace);color:var(--ink-3,#8a8a8a)}\n.bpc-home-edit-err{margin:0;font-size:11px;color:var(--st-stop-ink,#a33)}\n.bpc-home-edit-acts{display:flex;justify-content:flex-end;gap:6px}\n.bpc-home-edit-acts button{height:24px;padding:0 11px;border:1px solid var(--line-strong,#d6d6d6);border-radius:0;background:var(--surface,#fff);color:var(--ink,#171717);font:12px/22px var(--font-ui,system-ui);cursor:pointer}\n.bpc-home-edit-acts button.is-primary{border-color:var(--ink,#171717);background:var(--ink,#171717);color:var(--surface,#fff)}\n.bpc-home-edit-acts button:disabled{opacity:.5;cursor:default}\n\n@scope (html[data-blueprint-night-monitor]:not([data-blueprint-soft-night],[data-bp-mode=dsh])) {\n  .bpc {\n    color-scheme:dark;\n  }\n\n  .bpc .bpc-home-list {\n    background:var(--skin-nav);\n  }\n  .bpc .bpc-home :is(.bpc-home-more,.bpc-home-label):focus-visible {\n    outline:1px solid var(--skin-focus)!important;\n    outline-offset:2px;\n  }\n\n  dialog.bpc-confirm-dialog {\n    color-scheme:dark;\n    --surface:var(--skin-surface);\n    --ink:var(--skin-ink);\n    --ink-2:var(--skin-secondary);\n    --edge:var(--skin-control);\n    --hairline:var(--skin-line);\n    border-color:var(--skin-control);\n    box-shadow:0 8px 32px #0007;\n  }\n  dialog.bpc-confirm-dialog::backdrop {\n    background:#0008;\n  }\n  .bpc-confirm-dialog button:hover {\n    background:var(--skin-hover);\n  }\n  .bpc-confirm-dialog button:focus-visible {\n    outline:1px solid var(--skin-focus);\n    outline-offset:2px;\n  }\n  .bpc-confirm-dialog button[value=delete] {\n    color:var(--skin-st-stop-ink);\n    background:var(--skin-st-stop-paper);\n    border-color:var(--skin-st-stop-line);\n  }\n  .bpc-confirm-dialog button[value=delete]:hover {\n    background:color-mix(in srgb,var(--skin-st-stop-paper),var(--skin-st-stop-line) 23%);\n  }\n\n  .bpc .bpc-stage>.ncompact.ntree:not(.sel,.is-marked,.bpc-lift,.o-idle,.o-gone) {\n    box-shadow:0 4px 12px #0003;\n  }\n\n  .bpc .bpc-inbox[data-level=回答] .bpc-inbox-head {\n    color:var(--workspace);\n  }\n\n  .bpc .bpc-add-panel {\n    background:var(--skin-panel);\n    border-color:var(--line-strong);\n  }\n  .bpc .bpc-add-kind:not([aria-pressed=true]) .bpc-add-kind-spine {\n    background:var(--skin-spine);\n  }\n  .bpc .bpc-add-panel>header .bpc-add-inherit[aria-checked=true] i::after {\n    background:var(--surface);\n  }\n  .bpc .bpc-add-wire path.is-rest {\n    stroke:var(--skin-wire);\n  }\n}\n\n/* 白底上用墨色与间距组织阅读，沿用 Blueprint 的状态色。 */\n[data-blueprint-soft-workbench] .bpc {\n  --soft-ink:var(--skin-ink,#252525);\n  --soft-secondary:var(--skin-secondary,#595959);\n  --soft-muted:var(--skin-muted,#6b6b6b);\n  --soft-line:var(--skin-line,#e4e4e4);\n  --soft-quiet:var(--skin-soft,#f6f6f6);\n  --soft-attention:var(--skin-soft,#f5f5f5);\n  --soft-shadow:0 1px 2px #00000005,0 3px 6px -3px #00000012;\n  --soft-shadow-raised:0 2px 4px #00000007,0 7px 15px -6px #00000018;\n  --soft-shadow-floating:0 2px 5px #00000009,0 10px 24px -8px #00000020;\n  color:var(--soft-ink);\n}\n/* 画板点阵（12-02 用户嫌纯白太素，挑了点阵）：格子那套四层背景的位置换成点——第三层（每 24 格）是细点，第二层（每 120 格）是同样的点；\n   两层跟着镜头平移缩放（画布.js 的 摆 给 backgroundSize／Position）。缩小到 0.4 以下细点淡没，只剩每 120 一粒，免得密成一片灰。\n   点色从墨色调出来，夜间墨色是浅的，点跟着变成比底亮一点的灰。 */\n[data-blueprint-soft-workbench] .bpc-viewport {\n  --soft-dot-major:color-mix(in srgb,var(--soft-ink) 20%,transparent);\n  --soft-dot:color-mix(in srgb,var(--soft-ink) calc(clamp(0,(var(--bpc-z,1) - .4) * 2.5,1) * 20%),transparent);\n  background-color:var(--workspace);\n  background-image:none,radial-gradient(circle,var(--soft-dot-major) .9px,transparent 1.3px),radial-gradient(circle,var(--soft-dot) .9px,transparent 1.3px),none;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-wires .bpc-zone {\n  fill:none;\n  stroke:var(--soft-line);\n  rx:12px;\n  shape-rendering:auto;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-wires .bpc-zone-name {\n  fill:var(--soft-muted);\n  font:500 10px/1 var(--font-mono);\n  letter-spacing:.085em;\n}\n[data-blueprint-soft-workbench] .bpc-wires path[data-from] {\n  stroke-linejoin:round;\n  stroke-linecap:round;\n}\n[data-blueprint-soft-workbench] .bpc-wires path[data-from][stroke=\"var(--ink)\"] {\n  stroke:var(--skin-wire,#a9a9a9);\n}\n[data-blueprint-soft-workbench] .bpc-wires path[data-from][stroke=\"var(--edge-goal)\"] {\n  stroke:var(--skin-control,#c2c2c2);\n}\n\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ncompact:is(.ntree,.nhead) {\n  --soft-status-rail:var(--st-idle-rail);\n  border-radius:10px;\n  background:var(--surface);\n  color:var(--soft-ink);\n  box-shadow:none;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ncompact:is(.ntree,.nhead):not(.sel,.o-dead,.o-gone) {\n  border-color:var(--soft-line);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ncompact.ntree.o-idle {\n  opacity:1;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ncompact:is(.ntree,.nhead).sel {\n  border-color:var(--soft-ink);\n  outline:2px solid var(--soft-ink);\n  outline-offset:2px;\n  box-shadow:var(--soft-shadow-raised);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ncompact.ntree:is(.pairhi,.relhi):not(.sel) {\n  border-color:var(--skin-muted,#999);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree>.bhead {\n  grid-template-rows:19px minmax(0,1fr);\n  padding-left:12px;\n  border:0;\n  border-radius:9px 9px 0 0;\n  background:transparent;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree>.bhead .num {\n  align-items:end;\n  gap:5px;\n  padding-bottom:1px;\n  color:var(--soft-muted);\n  font-weight:500;\n  letter-spacing:.04em;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree .node-role-kind {\n  color:inherit;\n  font-size:9px;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree>.bhead .bname {\n  color:var(--soft-ink);\n  font:600 15px/19px var(--font-ui);\n  height:auto;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree>.band:not(.s-dead,.s-gone) {\n  background:transparent;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree:not(.nworker)>.band>.txt {\n  border:0;\n  padding:4px 12px 5px;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree>.band .txt :is(.r1,.r2) {\n  color:var(--soft-secondary);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree .band .node-tree-detail {\n  align-items:baseline;\n  gap:6px;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree>.bfoot {\n  margin-inline:12px;\n  padding-inline:0;\n  border-color:var(--soft-line);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree .node-status-mark {\n  background:transparent;\n  color:var(--soft-status-rail);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree>.band>.node-status-mark::before,\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree>.band>.node-status-mark::after {\n  content:none;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree:not(.nworker)>.bhead+.band>.node-status-mark>i {\n  transform:none;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree>.band:has(.node-tree-status)>.node-status-mark {\n  display:none;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage :is(.nbrick.ncompact.o-run,.band.s-run) {--soft-status-rail:var(--st-run-rail)}\n[data-blueprint-soft-workbench] .bpc .bpc-stage :is(.nbrick.ncompact.o-done,.band.s-done) {--soft-status-rail:var(--st-done-rail)}\n[data-blueprint-soft-workbench] .bpc .bpc-stage :is(.nbrick.ncompact.o-wait,.band.s-wait) {--soft-status-rail:var(--st-wait-rail)}\n[data-blueprint-soft-workbench] .bpc .bpc-stage :is(.nbrick.ncompact.o-ask,.band.s-ask) {--soft-status-rail:var(--st-ask-rail)}\n[data-blueprint-soft-workbench] .bpc .bpc-stage :is(.nbrick.ncompact.o-stop,.band.s-stop) {--soft-status-rail:var(--st-stop-rail)}\n[data-blueprint-soft-workbench] .bpc .bpc-stage :is(.nbrick.ncompact.o-dead,.band.s-dead) {--soft-status-rail:var(--st-dead-rail)}\n[data-blueprint-soft-workbench] .bpc .bpc-stage .s-idle {--soft-status-rail:var(--st-idle-rail)}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ncompact:is(.ntree,.nhead)::before {\n  content:\"\";\n  position:absolute;\n  inset:7px auto 7px 0;\n  width:4px;\n  border-radius:0 3px 3px 0;\n  background:var(--soft-status-rail);\n  pointer-events:none;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree .band .node-tree-status {\n  display:inline-block;\n  min-width:0;\n  max-width:55%;\n  overflow:hidden;\n  text-overflow:ellipsis;\n  color:var(--soft-secondary);\n  font:550 10.5px/15px var(--font-ui);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree .node-tree-status::before {\n  content:\"\";\n  display:inline-block;\n  width:5px;\n  height:5px;\n  margin:0 4px 1px 0;\n  border-radius:50%;\n  background:var(--soft-status-rail);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree .s-ask .node-tree-status {\n  font-weight:650;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree :is(.s-idle,.s-wait) .node-tree-status::before {\n  box-sizing:border-box;\n  border:1px solid var(--soft-status-rail);\n  background:transparent;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree.nworker>.band>.txt {\n  padding-left:10px;\n  border:0;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree.nworker .node-role-number {\n  color:var(--soft-muted);\n  font-weight:500;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree.nworker .bname {\n  color:var(--soft-ink);\n  font-weight:650;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree.nworker .nworker-keep>button {\n  border-color:var(--soft-line);\n  background:transparent;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree :is(.node-tools,.node-actions) button,\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree .node-actions .node-toggle {\n  border-color:transparent;\n  border-radius:4px;\n  background:transparent;\n  color:var(--soft-muted);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ntree :is(.node-tools,.node-actions,.nworker-keep) button:hover:not(:disabled) {\n  border-color:transparent;\n  background:var(--soft-quiet);\n  color:var(--soft-ink);\n}\n[data-blueprint-soft-workbench] .bpc .nbrick .nsubs>.band.nsub {\n  border:0;\n  border-bottom:1px solid var(--soft-line);\n  color:var(--soft-secondary);\n}\n[data-blueprint-soft-workbench] .bpc .nbrick .nsubs>.band.nsub>.rail {\n  width:3px;\n  flex-basis:3px;\n  opacity:.75;\n}\n\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ncompact.nblueprint.nhead>.bhead {\n  border-radius:9px 9px 0 0;\n  background:var(--surface);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ncompact.nblueprint.nhead .node-root-spine {\n  align-items:center;\n  align-self:start;\n  bottom:auto;\n  top:8px;\n  left:8px;\n  width:18px;\n  height:18px;\n  padding:0;\n  border:1px solid var(--soft-line);\n  border-radius:50%;\n  background:var(--surface);\n  color:var(--soft-ink);\n  font:600 10px/1 var(--font-mono);\n  letter-spacing:normal;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ncompact.nblueprint.nhead .bname {\n  font:600 17px/24px var(--font-ui);\n  color:var(--soft-ink);\n}\n[data-blueprint-soft-workbench] .bpc .nhead .bname small {\n  font:500 10px/1 var(--font-ui);\n  color:var(--soft-muted);\n}\n[data-blueprint-soft-workbench] .bpc .nhead .node-root-chat {\n  color:var(--soft-ink);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.ncompact.nhead>.band {\n  border-radius:0 0 9px 9px;\n  background:transparent;\n}\n[data-blueprint-soft-workbench] .bpc .nhead .node-head-duty {\n  color:var(--soft-secondary);\n  border-color:var(--soft-line);\n}\n[data-blueprint-soft-workbench] .bpc .nhead .node-project-health>i,\n[data-blueprint-soft-workbench] .bpc .bpc-plat-dot {\n  border-radius:50%;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.bpc-brief {\n  padding-top:6px;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-brief :is(.bpc-brief-top,.bpc-brief-box) {\n  margin-left:0;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-brief-top {\n  gap:5px;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-brief :is(.bpc-plat,.bpc-brief-cmd) {\n  border:1px solid var(--soft-line);\n  border-radius:7px;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage:has(>.bpc-brief>.bpc-brief-top>.bpc-plat)>.ncompact.nblueprint.nhead {\n  border-bottom-left-radius:0;\n  border-bottom-right-radius:0;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-stage>.bpc-brief:has(>.bpc-brief-top>.bpc-plat) {\n  padding-top:0;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-brief .bpc-plat {\n  border-radius:0 0 9px 9px;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-brief-cmd {\n  color:var(--soft-secondary);\n  background:var(--soft-quiet);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-brief-cmd::after {\n  content:\"↗\" / \"\";\n  margin-left:auto;\n  margin-right:10px;\n  color:var(--soft-ink);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-brief-cmd:hover {\n  background:var(--surface);\n  border-color:var(--skin-control,#c9c9c9);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-brief-box {\n  border:1px solid var(--soft-line);\n  border-radius:7px;\n  overflow:hidden;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-brief-box>header {\n  height:28px;\n  background:var(--surface);\n  border-color:var(--soft-line);\n  letter-spacing:normal;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-brief-box>header>b {\n  font:600 12px/1 var(--font-ui);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-brief-box.is-inbox :is(.bpc-brief-n,.bpc-brief-k) {\n  color:var(--soft-secondary);\n  border:0;\n  border-radius:4px;\n  background:var(--soft-quiet);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-brief-box.is-inbox:not([data-box=\"看收\"]) .bpc-brief-n {\n  color:var(--st-ask-ink);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-brief-pick {\n  padding:7px 10px 7px;\n  border-color:var(--soft-line);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-brief-pick:hover {\n  background:var(--soft-quiet);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-brief-pick .bpc-brief-say {\n  margin-top:3px;\n  color:var(--soft-ink);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-brief-meta :is(code,time) {\n  color:var(--soft-muted);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-brief-meta>u {\n  border-radius:4px;\n}\n\n[data-blueprint-soft-workbench] .bpc :is(.bpc-command-strip,.bpc-tools,.bpc-add-form,.bpc-operation-message) {\n  border-radius:9px;\n  border-color:var(--soft-line);\n  background:var(--surface);\n  box-shadow:var(--soft-shadow);\n}\n[data-blueprint-soft-workbench] .bpc :is(.bpc-command-strip,.bpc-add-form,.bpc-operation-message) {\n  box-shadow:var(--soft-shadow-floating);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-command-strip {\n  --bpc-overlay-divider:var(--soft-line);\n  flex-wrap:nowrap;\n  padding:5px 7px;\n  min-height:43px;\n}\n[data-blueprint-soft-workbench] .bpc :is(.bpc-collab-menu,.bpc-running-panel) {\n  border-color:var(--soft-line);\n  border-radius:7px;\n  box-shadow:var(--soft-shadow-floating);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-running-mark {\n  color:var(--soft-muted);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-running-group {\n  border-color:var(--soft-line);\n  background:var(--soft-quiet);\n  color:var(--soft-secondary);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-inbox-locate {\n  min-height:28px;\n  padding:0 7px;\n  margin-inline:3px;\n  border:1px solid var(--skin-line,#dfdfdf);\n  border-radius:5px;\n  background:var(--soft-attention);\n  color:var(--soft-ink);\n  font:600 11px/1 var(--font-ui);\n  white-space:nowrap;\n  cursor:pointer;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-inbox-locate::before {\n  content:\"\";\n  display:inline-block;\n  width:5px;\n  height:5px;\n  margin:0 5px 1px 0;\n  border-radius:50%;\n  background:var(--st-ask-rail);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-inbox-locate:hover {\n  border-color:var(--skin-control,#bfbfbf);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-inbox-locate:focus-visible {\n  outline:2px solid var(--soft-ink);\n  outline-offset:2px;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-zoom {\n  color:var(--soft-secondary);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-tools button {\n  border-radius:6px;\n}\n[data-blueprint-soft-workbench] .bpc .bpc-tools button[aria-pressed=true] {\n  color:var(--soft-ink);\n  background:var(--soft-attention);\n}\n[data-blueprint-soft-workbench] .bpc :is(.bpc-stage>.bpc-add,.bpc-add-kinds>.bpc-add) {\n  border-radius:50%;\n  border-color:var(--soft-line);\n  color:var(--soft-muted);\n}\n[data-blueprint-soft-workbench] .bpc .bpc-add-kinds>.bpc-add-agent-settings {\n  border-radius:5px;\n}\n[data-blueprint-soft-workbench] .bpc :is(.bpc-stage>.bpc-add,.bpc-add-kinds>.bpc-add):hover {\n  color:var(--soft-ink);\n  border-color:var(--skin-control,#bfbfbf);\n}\n\n/* 人文日间：完整白纸、安静字色和细分隔；灰底只用于靠近与选中。\n   纸面内先读标题与任务，编号只作索引；焦点和状态侧标承担识别。 */\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-stage>.ncompact.ntree:not(.nblueprint)>.bhead {\n  background:transparent;\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-stage :is(.nbrick.ncompact.o-done,.band.s-done) {\n  --soft-status-rail:color-mix(in srgb,var(--st-done-rail) 60%,var(--skin-muted));\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-stage>.ncompact:is(.ntree,.nhead).o-done::before {\n  width:2px;\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-stage>.ncompact.ntree.o-ask {\n  background:var(--skin-surface);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-stage>.ncompact.ntree.o-ask:not(.sel) {\n  border-color:var(--skin-line);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-stage>.ntree .s-run .node-tree-status {\n  color:var(--st-run-ink);\n  font-weight:600;\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-stage>.ntree .s-ask .node-tree-status {\n  color:var(--st-ask-ink);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-stage>.ntree .s-wait .node-tree-status {\n  color:var(--st-wait-ink);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-stage>.ntree .s-stop .node-tree-status {\n  color:var(--st-stop-ink);\n}\n\n/* 常驻操作退到字后，靠近或选中时回到墨色；版本与金标记保持原有语义。 */\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-stage>.ntree :is(.node-tools,.node-actions) button:not(.node-versions,.node-mark.is-on,.node-undo-delete) {\n  color:#898980;\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-stage>.ntree:is(.sel,:hover,:focus-within) :is(.node-tools,.node-actions) button:not(:disabled,[aria-disabled=true],.node-versions,.node-mark.is-on) {\n  color:var(--skin-ink);\n}\n\n/* 工具带用白纸和少量分隔组织操作；菜单与临时面板才需要浮层阴影。 */\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc :is(.bpc-command-strip,.bpc-plan-bar) {\n  background:var(--skin-reading);\n  border-color:var(--skin-line);\n  box-shadow:0 1px 3px #25252408,0 4px 12px -8px #25252412;\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-command-strip {\n  --bpc-overlay-divider:var(--skin-line);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-tools {\n  background:var(--skin-reading);\n  border-color:var(--skin-line);\n  box-shadow:0 1px 2px #25252406;\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-tools button[aria-pressed=true] {\n  background:var(--skin-selected);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc :is(.bpc-collab-menu,.bpc-running-panel) {\n  background:var(--skin-reading);\n  border-color:var(--skin-line);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc :is(.bpc-running-panel>header,.bpc-add-panel>header,.bpc-add-foot,.nbrick .nplugins) {\n  background:var(--skin-reading);\n  border-color:var(--skin-line);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc :is(.bpc-running-group,.bpc-vs-head) {\n  background:var(--skin-reading);\n  border-color:var(--skin-line);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-running-panel {\n  color:var(--skin-ink);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc :is(.bpc-running-row,.bpc-running-stop,.bpc-vs-card,.bpc-stage>.bpc-add,.bpc-add-kinds>.bpc-add) {\n  background:var(--skin-surface);\n  border-color:var(--skin-line);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc :is(.bpc-running-panel>header>span,.bpc-running-row-head>span,.bpc-running-group>span,.bpc-running-kind,.bpc-running-note) {\n  color:var(--skin-muted);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc :is(.bpc-running-main,.bpc-running-note button,.bpc-running-stop) {\n  color:var(--skin-ink);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-running-row p {\n  color:var(--skin-secondary);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc :is(.bpc-running-toggle:hover,.bpc-running-toggle[aria-expanded=true],button.bpc-running-main:hover,.bpc-running-stop:hover:not(:disabled),.bpc-collab-menu button:hover,.bpc-collab-menu button[aria-pressed=true]) {\n  background:var(--skin-hover);\n}\n\n/* 收件提示由文字和语义侧标识别，标题不再占据一整条填色面。 */\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-inbox {\n  background:var(--skin-surface);\n  border-color:var(--skin-line);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-inbox-head {\n  background:var(--skin-reading);\n  color:var(--st-ask-ink);\n  border-bottom:1px solid var(--skin-line);\n  box-shadow:inset 3px 0 var(--st-ask-rail);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-inbox[data-level=确认] .bpc-inbox-head {\n  background:var(--skin-reading);\n  color:var(--st-wait-ink);\n  border-color:var(--skin-line);\n  box-shadow:inset 3px 0 var(--st-wait-rail);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-add-panel :is(input,textarea,select) {\n  background:var(--skin-reading);\n}\n\n/* 首页延续轻阅读面，侧栏以细线划分。 */\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-home-heading h1 {\n  font-family:var(--bp-editorial,Georgia,\"Songti SC\",\"Microsoft YaHei UI\",\"Microsoft YaHei\",serif);\n  font-weight:400;\n  line-height:1.12;\n  letter-spacing:-.025em;\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-home-list {\n  background:var(--skin-nav);\n  border-color:var(--skin-line);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-home-card {\n  background:var(--skin-surface);\n  border-color:var(--skin-line);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-home-card:hover {\n  background:var(--skin-hover);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-home-card>button {\n  color:var(--skin-muted);\n}\n[data-blueprint-soft-workbench]:not([data-blueprint-soft-night]) .bpc .bpc-home-card>button:is(:hover,[aria-pressed=true]) {\n  color:var(--skin-ink);\n}\n\n/* 工程图纸的层次来自线宽、状态轨和工作区密度。 */\n[data-blueprint-engineering-skin] .bpc {\n  --engineering-line:#b4c7d9;\n  --engineering-header:#eaf1f8;\n  --engineering-navy:#172d46;\n  --engineering-panel-shadow:0 2px 3px #172d4610,0 9px 24px -12px #172d4633;\n}\n[data-blueprint-engineering-skin] .bpc .bpc-wires .bpc-zone {\n  stroke:var(--engineering-line);\n  stroke-dasharray:5 3;\n}\n[data-blueprint-engineering-skin] .bpc .bpc-wires .bpc-zone-name {\n  fill:#415d76;\n}\n[data-blueprint-engineering-skin] .bpc .bpc-wires path[data-from][stroke=\"var(--ink)\"] {\n  stroke:#476b8c;\n}\n[data-blueprint-engineering-skin] .bpc .bpc-wires path[data-cross] {\n  stroke:#476b8c;\n}\n\n[data-blueprint-engineering-skin] .bpc .bpc-stage>.ncompact:is(.ntree,.nhead):not(.sel,.o-dead,.o-gone) {\n  border-color:var(--engineering-line);\n}\n[data-blueprint-engineering-skin] .bpc .bpc-stage>.ncompact:is(.ntree,.nhead).sel {\n  border-color:var(--selection-line);\n  outline:2px solid var(--selection-line);\n  outline-offset:2px;\n}\n[data-blueprint-engineering-skin] .bpc .bpc-stage>.ncompact.ndock.ntree {\n  --dock-meta-paper:var(--engineering-header);\n}\n[data-blueprint-engineering-skin] .bpc .bpc-stage>.ncompact.ntree.o-idle {\n  opacity:1;\n}\n[data-blueprint-engineering-skin] .bpc .ntree .node-status-mark {\n  color:var(--ink);\n}\n[data-blueprint-engineering-skin] .bpc .ntree>.band.s-wait>.node-status-mark {\n  background:var(--st-wait-rail);\n}\n[data-blueprint-engineering-skin] .bpc .ntree>.band.s-idle>.node-status-mark {\n  background:var(--st-idle-rail);\n}\n[data-blueprint-engineering-skin] .bpc .bpc-stage>.ntree>.band.s-ask>.node-status-mark {\n  animation:none;\n}\n[data-blueprint-engineering-skin] .bpc .bpc-stage>.ntree .node-role-number {\n  color:#244968;\n  font-weight:700;\n  font-variant-numeric:tabular-nums;\n}\n[data-blueprint-engineering-skin] .bpc .bpc-stage>.ntree .node-tree-status {\n  overflow:hidden;\n  max-width:52%;\n  text-overflow:ellipsis;\n}\n[data-blueprint-engineering-skin] .bpc :is(.bpc-stage>.bpc-add,.bpc-add-kinds>.bpc-add) {\n  background:var(--surface);\n  border-color:var(--engineering-line);\n  color:#244968;\n}\n[data-blueprint-engineering-skin] .bpc :is(.bpc-stage>.bpc-add,.bpc-add-kinds>.bpc-add):hover {\n  border-color:var(--selection-line);\n  background:var(--engineering-header);\n}\n[data-blueprint-engineering-skin] .bpc .bpc-brief-box>header {\n  background:var(--engineering-header);\n}\n[data-blueprint-engineering-skin] .bpc .bpc-brief-top:has(>.bpc-plat) {\n  margin-left:0;\n}\n[data-blueprint-engineering-skin] .bpc .bpc-brief-top:has(>.bpc-plat)>.bpc-brief-cmd {\n  margin-top:5px;\n}\n[data-blueprint-engineering-skin] .bpc .bpc-brief-top>.bpc-plat {\n  border-color:var(--engineering-line);\n  border-bottom:1px solid var(--engineering-line);\n}\n[data-blueprint-engineering-skin] .bpc .bpc-brief-box.is-inbox:not([data-box=\"看收\"])>header {\n  box-shadow:inset 3px 0 var(--st-ask-rail);\n}\n[data-blueprint-engineering-skin] .bpc :is(.bpc-command-strip,.bpc-tools) {\n  border-color:var(--engineering-line);\n  box-shadow:none;\n}\n[data-blueprint-engineering-skin] .bpc .bpc-command-strip {\n  min-height:42px;\n  padding:4px;\n  flex-wrap:wrap;\n}\n\n[data-blueprint-engineering-skin] .bpc .bpc-stage>.ncompact.ntree:not(.sel,.o-dead,.o-gone) {\n  box-shadow:0 1px 2px #172d4610;\n}\n[data-blueprint-engineering-skin] .bpc .bpc-stage>.ncompact.nblueprint.nhead>.bhead {\n  background:var(--engineering-header);\n}\n[data-blueprint-engineering-skin] .bpc .bpc-stage>.ncompact.nblueprint.nhead .node-root-spine {\n  background:var(--engineering-navy);\n  color:#fff;\n}\n[data-blueprint-engineering-skin] .bpc .bpc-stage>.ntree .node-tree-status {\n  padding-inline:4px;\n  background:var(--engineering-header);\n  font-weight:650;\n}\n[data-blueprint-engineering-skin] .bpc .bpc-wires path[data-from] {\n  stroke-linejoin:round;\n  stroke-linecap:round;\n}\n[data-blueprint-engineering-skin] .bpc[data-engineering-focus=ask] .bpc-stage>.ncompact:not(.o-ask),\n[data-blueprint-engineering-skin] .bpc[data-engineering-focus=stop] .bpc-stage>.ncompact:not(.o-stop),\n[data-blueprint-engineering-skin] .bpc[data-engineering-focus=run] .bpc-stage>.ncompact:not(.o-run),\n[data-blueprint-engineering-skin] .bpc[data-engineering-focus=wait] .bpc-stage>.ncompact:not(.o-wait),\n[data-blueprint-engineering-skin] .bpc[data-engineering-focus=done] .bpc-stage>.ncompact:not(.o-done),\n[data-blueprint-engineering-skin] .bpc[data-engineering-focus=idle] .bpc-stage>.ncompact:not(.o-idle),\n[data-blueprint-engineering-skin] .bpc[data-engineering-focus=dead] .bpc-stage>.ncompact:not(.o-dead) {\n  opacity:.48;\n}\n[data-blueprint-engineering-skin] .bpc[data-engineering-focus] .bpc-stage>.ncompact:is(:hover,:focus-within,.sel) {\n  opacity:1;\n}\n\n.bpc .bpc-engineering-deck {\n  width:fit-content;\n  max-width:100%;\n  margin-top:6px;\n  border:1px solid var(--engineering-line);\n  background:var(--surface);\n  box-shadow:var(--engineering-panel-shadow);\n  pointer-events:auto;\n}\n.bpc .bpc-engineering-deck-head {\n  display:flex;\n  flex-wrap:wrap;\n  align-items:center;\n  column-gap:6px;\n  padding:3px 5px 3px 10px;\n  background:var(--engineering-navy);\n  color:#fff;\n}\n.bpc .bpc-engineering-deck-head>span {\n  margin-right:auto;\n  padding-block:3px;\n  font:600 11px/15px var(--font-ui);\n}\n.bpc .bpc-engineering-deck-head button,\n.bpc .bpc-engineering-index>header button {\n  border:1px solid #62788f;\n  border-radius:3px;\n  padding:3px 7px;\n  background:transparent;\n  color:#fff;\n  font:500 11px/16px var(--font-ui);\n  cursor:pointer;\n}\n.bpc .bpc-engineering-deck-head button:is(:hover,[aria-expanded=true]),\n.bpc .bpc-engineering-index>header button:hover {\n  background:#37516e;\n}\n.bpc .bpc-engineering-status {\n  display:flex;\n  flex-wrap:wrap;\n  gap:1px;\n  padding:1px;\n  background:var(--engineering-line);\n}\n.bpc .bpc-engineering-status button {\n  display:grid;\n  flex:1 1 auto;\n  align-content:center;\n  justify-items:start;\n  gap:2px;\n  min-height:46px;\n  min-width:56px;\n  padding:5px 8px 5px 9px;\n  border:0;\n  border-top:3px solid var(--engineering-state);\n  background:var(--surface);\n  color:var(--ink-2);\n  font:500 10px/1.2 var(--font-ui);\n  cursor:pointer;\n}\n.bpc .bpc-engineering-status b {\n  grid-row:1;\n  color:var(--engineering-navy);\n  font:650 17px/1 var(--font-mono);\n  font-variant-numeric:tabular-nums;\n}\n.bpc .bpc-engineering-status button:is(:hover,:focus-visible) {\n  background:var(--engineering-header);\n}\n.bpc .bpc-engineering-status button[aria-pressed=true] {\n  background:#dbe9f6;\n  box-shadow:inset 0 -2px var(--selection-line);\n}\n.bpc :is(.bpc-engineering-deck,.bpc-engineering-index) :is(button,input):focus-visible {\n  outline:2px solid var(--selection-line);\n  outline-offset:-2px;\n}\n.bpc :is(.bpc-engineering-deck-head,.bpc-engineering-index>header) button:focus-visible {\n  outline-color:#d6ebff;\n}\n\n.bpc .bpc-engineering-index {\n  position:absolute;\n  z-index:24;\n  right:16px;\n  bottom:58px;\n  display:flex;\n  flex-direction:column;\n  width:min(278px,calc(100% - 32px));\n  max-height:min(420px, max(150px, calc(100% - var(--bpc-command-bottom, 104px) - 70px)));\n  border:1px solid var(--engineering-line);\n  background:var(--surface);\n  color:var(--ink);\n  box-shadow:var(--engineering-panel-shadow);\n}\n.bpc[data-panel-side=r] .bpc-engineering-index {\n  right:auto;\n  left:16px;\n}\n.bpc .bpc-engineering-index>header {\n  display:flex;\n  align-items:center;\n  justify-content:space-between;\n  padding:5px 8px 5px 12px;\n  background:var(--engineering-navy);\n  color:#fff;\n}\n.bpc .bpc-engineering-index>header button {\n  font-size:14px;\n}\n.bpc .bpc-engineering-search {\n  padding:8px;\n  border-bottom:1px solid var(--engineering-line);\n  background:var(--engineering-header);\n}\n.bpc .bpc-engineering-search input {\n  display:block;\n  width:100%;\n  min-height:30px;\n  padding:3px 7px;\n  border:1px solid var(--engineering-line);\n  background:var(--surface);\n  color:var(--ink);\n  font:12px/18px var(--font-ui);\n}\n.bpc .bpc-engineering-results {\n  min-height:0;\n  overflow:auto;\n  overscroll-behavior:contain;\n}\n.bpc .bpc-engineering-results ul {\n  margin:0;\n  padding:0;\n  list-style:none;\n}\n.bpc .bpc-engineering-results li+li {\n  border-top:1px solid var(--engineering-header);\n}\n.bpc .bpc-engineering-results li button {\n  display:grid;\n  grid-template-columns:34px minmax(0,1fr) max-content 12px;\n  align-items:center;\n  gap:6px;\n  width:100%;\n  min-height:34px;\n  padding:4px 8px;\n  border:0;\n  border-left:3px solid var(--engineering-state);\n  background:transparent;\n  color:var(--ink);\n  text-align:left;\n  cursor:pointer;\n}\n.bpc .bpc-engineering-results li button:hover {\n  background:var(--engineering-header);\n}\n.bpc .bpc-engineering-results code {\n  color:#244968;\n  font:600 11px/1.2 var(--font-mono);\n}\n.bpc .bpc-engineering-result-name {\n  overflow:hidden;\n  text-overflow:ellipsis;\n  white-space:nowrap;\n}\n.bpc .bpc-engineering-results small {\n  color:var(--ink-2);\n  font-size:10px;\n}\n.bpc .bpc-engineering-results p {\n  margin:0;\n  padding:12px;\n  color:var(--ink-2);\n}\n\n/* 图标沿 Blueprint 三格波，运行详情悬浮在工具栏下方。 */\n.bpc-running{flex:none;max-width:100%}\n.bpc-running-toggle{display:grid;grid-template-columns:14px auto auto;align-items:center;gap:6px;height:32px;padding:0 8px;border:0;border-left:1px solid var(--bpc-overlay-divider);border-radius:0;background:transparent;color:var(--bp-secondary,#59616b);font:500 10px/14px var(--bp-font-mono,ui-monospace,\"SF Mono\",Menlo,\"Cascadia Mono\",Consolas,monospace);cursor:pointer}\n.bpc-running-toggle:hover,.bpc-running-toggle[aria-expanded=true]{border-color:rgba(29,35,42,.4);background:rgba(245,247,249,.86);color:var(--bp-ink,#1d232a)}\n.bpc-running-toggle:focus-visible,.bpc-running-main:focus-visible,.bpc-running-stop:focus-visible,.bpc-running-note button:focus-visible{outline:2px solid #1d232a;outline-offset:-2px}\n.bpc-running-label{text-align:left;letter-spacing:.06em}\n.bpc-running-toggle b{min-width:1ch;color:var(--bp-ink,#1d232a);font:500 11px/16px var(--bp-font-mono,ui-monospace,\"SF Mono\",Menlo,\"Cascadia Mono\",Consolas,monospace);font-variant-numeric:tabular-nums}\n.bpc-running-mark{display:flex;flex:none;align-items:center;justify-content:center;gap:2px;width:14px;height:20px;color:#84909b}\n.bpc-running-mark i{display:block;width:3px;height:5px;background:currentColor}\n.bpc-running-mark i:nth-child(2){height:12px}\n.bpc-running-mark i:nth-child(3){height:8px}\n.bpc-running-toggle[data-active] .bpc-running-mark{color:var(--st-run-rail)}\n.bpc-running-toggle[data-active] .bpc-running-mark i{animation:bpc-running-wave 1.2s ease-in-out infinite}\n.bpc-running-toggle[data-active] .bpc-running-mark i:nth-child(2){animation-delay:.15s}\n.bpc-running-toggle[data-active] .bpc-running-mark i:nth-child(3){animation-delay:.3s}\n@keyframes bpc-running-wave{0%,70%,100%{background-color:color-mix(in srgb,currentColor 35%,transparent)}35%{background-color:currentColor}}\n/* 两个弹层都沿项目工具栏定位，当前运行靠右、回收站靠左。 */\n.bpc-running-panel{position:absolute;right:0;top:calc(100% + 5px);z-index:8;display:flex;flex-direction:column;width:min(290px,100cqw);max-height:min(440px,max(80px,calc(100vh - var(--bpc-command-bottom,100px) - 64px)));border:1px solid var(--bpc-overlay-line,#dce1e6);background:var(--surface,#fff);box-shadow:0 4px 16px rgba(24,32,44,.09);color:var(--ink,#303942)}\n.bpc-running-panel>header{display:flex;align-items:center;justify-content:space-between;flex:none;gap:8px;padding:10px 12px;border-bottom:1px solid #e3e7eb;font:12px/18px -apple-system,system-ui,\"Segoe UI\",\"PingFang SC\",\"Microsoft YaHei UI\",\"Microsoft YaHei\",sans-serif}\n.bpc-running-panel>header b{font-weight:600}\n.bpc-running-panel>header>span{font-size:10px;color:#84909b}\n.bpc-running-list{min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}\n.bpc-running-group{display:flex;align-items:center;gap:6px;margin:0;padding:7px 10px 5px;border-bottom:1px solid #edf0f3;background:#f7f9fa;color:#68737d;font:600 10px/16px -apple-system,system-ui,\"Segoe UI\",\"PingFang SC\",\"Microsoft YaHei UI\",\"Microsoft YaHei\",sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.bpc-running-group>span{flex:none;margin-left:auto;font:500 10px/16px ui-monospace,\"SF Mono\",Menlo,\"Cascadia Mono\",Consolas,monospace;color:#84909b}\n.bpc-running-row{display:flex;align-items:center;border-bottom:1px solid #edf0f3;background:#fff}\n.bpc-running-row:last-child{border-bottom:0}\n.bpc-running-main{display:block;flex:1;min-width:0;margin:0;padding:8px 8px 8px 10px;border:0;border-radius:0;background:transparent;color:#303942;text-align:left;font:12px/18px -apple-system,system-ui,\"Segoe UI\",\"PingFang SC\",\"Microsoft YaHei UI\",\"Microsoft YaHei\",sans-serif}\nbutton.bpc-running-main{cursor:pointer}\nbutton.bpc-running-main:hover{background:#f5f7f9}\n.bpc-running-stop{display:grid;place-items:center;flex:none;width:24px;height:24px;margin:0 10px 0 2px;padding:0;border:1px solid #cbd1d7;border-radius:0;background:#fff;color:#232a31;cursor:pointer}\n.bpc-running-stop i{display:block;width:8px;height:8px;background:currentColor}\n.bpc-running-stop:hover:not(:disabled){border-color:#232a31;background:#f5f7f9}\n.bpc-running-stop:disabled{color:#b6bec6;cursor:default}\n.bpc-running-row .bpc-running-error{margin:4px 0 0;color:#b5432f;font-size:11px;line-height:16px;white-space:normal;overflow-wrap:anywhere}\n.bpc-running-row-head{display:flex;align-items:center;gap:8px}\n.bpc-running-row-head>b{flex:1;min-width:0;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.bpc-running-row-head>span{flex:none;font:10px/18px ui-monospace,\"SF Mono\",Menlo,\"Cascadia Mono\",Consolas,monospace;color:#7c8792}\n.bpc-running-meta{display:flex;align-items:center;gap:6px;min-width:0;margin-top:4px}\n.bpc-running-kind{flex:none;font-size:10px;color:#84909b;white-space:nowrap}\n.bpc-running-row p{flex:1;min-width:0;margin:0;color:#68737d;font-size:11px;line-height:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.bpc-running-note{flex:none;margin:0;padding:10px 12px;color:#7c8792;font:11px/18px -apple-system,system-ui,\"Segoe UI\",\"PingFang SC\",\"Microsoft YaHei UI\",\"Microsoft YaHei\",sans-serif;overflow-wrap:anywhere}\n.bpc-running-note button{margin-left:8px;padding:0;border:0;background:transparent;color:#303942;font:inherit;text-decoration:underline;cursor:pointer}\n@media (prefers-reduced-motion:reduce){.bpc-running-mark i{animation:none!important}}\n\n.bpc-trash{flex:none}\n.bpc-trash-toggle{display:inline-flex;align-items:center;gap:5px;height:32px;padding:0 8px;border:0;border-left:1px solid var(--bpc-overlay-divider);background:transparent;color:var(--ink);font:500 11px/1 var(--font-ui,system-ui);white-space:nowrap;cursor:pointer}\n.bpc-trash-toggle svg{display:block;flex:none;width:16px;height:16px}\n.bpc-trash-toggle:hover,.bpc-trash-toggle[aria-expanded=true]{background:var(--chip);color:var(--ink)}\n.bpc-trash-toggle:focus-visible,.bpc-trash-row button:focus-visible{outline:2px solid var(--selection-line);outline-offset:-2px}\n.bpc-trash-panel{left:0;right:auto;white-space:normal}\n.bpc-trash-row{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px;padding:7px 10px;border-top:1px solid var(--hairline)}\n.bpc-trash-row b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}\n.bpc-trash-row small{display:block;color:var(--ink-2);font-size:10px}\n.bpc-trash-actions{display:flex;gap:5px;white-space:nowrap}\n.bpc-trash-row button{padding:3px 7px;border:1px solid var(--bpc-overlay-line);background:var(--surface);color:var(--ink);font:inherit;cursor:pointer}\n.bpc-trash-row .bpc-trash-permanent{color:var(--st-stop-rail,#ad3a2b)}\n.bpc-trash-row button:hover:not(:disabled){background:var(--chip)}\n.bpc-trash-row button:disabled{opacity:.5;cursor:default}\n\n/* 项目简报按单栏阅读；右侧留出批注与操作的位置。 */\n[data-blueprint-editorial-paper] .bpc {\n  --paper-title:Georgia,\"Songti SC\",\"Noto Serif CJK SC\",\"Microsoft YaHei UI\",\"Microsoft YaHei\",serif;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-scroll {\n  background:#fff;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-board {\n  display:flex;\n  flex-direction:column;\n  align-items:stretch;\n  width:min(100%,960px);\n  gap:36px;\n  margin-inline:auto;\n  padding:32px clamp(16px,5cqi,64px) 64px;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-board-header {\n  align-items:flex-start;\n  border-bottom:2px solid #363636;\n  padding-bottom:24px;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-board-title {\n  font:500 clamp(25px,4cqi,38px)/1.35 var(--paper-title);\n  letter-spacing:0;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-board-description {\n  line-height:1.8;\n  max-width:55ch;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-column {\n  border-top:0;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-column-head {\n  padding:0 0 12px;\n  border-bottom:1px solid #c8c8c8;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-column-name {\n  font:600 19px/1.4 var(--paper-title);\n}\n[data-blueprint-editorial-paper] .bpc .bpc-column-body {\n  display:flex;\n  flex-direction:column;\n  gap:0;\n  border-top:0;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-board-task {\n  background:#fff;\n  border:0;\n  border-bottom:1px solid #e6e6e6;\n  border-radius:0;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-task-summary {\n  grid-template-columns:22px minmax(0,1fr) 114px;\n  gap:12px;\n  padding:20px 0;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-task-title {\n  -webkit-line-clamp:unset;\n  font:600 16px/1.65 var(--font-ui);\n}\n[data-blueprint-editorial-paper] .bpc .bpc-task-description,\n[data-blueprint-editorial-paper] .bpc .bpc-board-task[data-state=ask] .bpc-task-description {\n  display:block;\n  white-space:normal;\n  overflow:visible;\n  line-height:1.85;\n  font-size:13px;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-task-meta {\n  margin-top:9px;\n  color:var(--soft-muted);\n  font-size:10.5px;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-task-mark {\n  width:22px;\n  height:26px;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-task-side {\n  align-self:stretch;\n  align-items:flex-start;\n  gap:8px;\n  padding:4px 0 0 14px;\n  border-left:1px solid #e6e6e6;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-task-open {\n  min-height:28px;\n  padding:3px 7px;\n  border:1px solid #d6d6d6;\n  border-radius:3px;\n  background:#fff;\n  font-size:11px;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-board-task[data-state=ask] .bpc-task-open {\n  background:#333;\n  border-color:#333;\n  color:#fff;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-board-task[open] {\n  box-shadow:none;\n  border-radius:0;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-board-task[open]>.bpc-task-summary {\n  padding-bottom:12px;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-task-full {\n  margin:0 126px 22px 34px;\n  padding:14px 0 0;\n  border-top:1px solid #e5e5e5;\n  color:#353535;\n  font-size:14px;\n  line-height:1.9;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-task-full-head {\n  padding-top:0;\n  border:0;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-board-task:hover,\n[data-blueprint-editorial-paper] .bpc .bpc-board-task[data-selected] {\n  background:#fcfcfc;\n}\n/* 原有状态色贯穿简报、任务图标和节点色带。 */\n[data-blueprint-editorial-paper] .bpc .bpc-board-status[data-state=run]::before {background:var(--st-run-rail)}\n[data-blueprint-editorial-paper] .bpc .bpc-board-status[data-state=done]::before {background:var(--st-done-rail)}\n[data-blueprint-editorial-paper] .bpc .bpc-board-status[data-state=wait]::before {background:var(--st-wait-rail)}\n[data-blueprint-editorial-paper] .bpc .bpc-board-status[data-state=idle]::before {background:var(--st-idle-rail)}\n[data-blueprint-editorial-paper] .bpc .bpc-board-status[data-state=ask]::before {background:var(--st-ask-rail)}\n[data-blueprint-editorial-paper] .bpc .bpc-board-status[data-state=stop]::before {background:var(--st-stop-rail)}\n[data-blueprint-editorial-paper] .bpc .bpc-board-status {color:var(--soft-secondary)}\n\n/* 图纸中的节点像索引卡，状态色仍在左侧。 */\n[data-blueprint-editorial-paper] .bpc .bpc-stage>.ncompact:is(.ntree,.nhead) {\n  border-radius:2px;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-stage>.ntree>.bhead,\n[data-blueprint-editorial-paper] .bpc .bpc-stage>.ncompact.nblueprint.nhead>.bhead {\n  border-radius:1px 1px 0 0;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-stage>.ntree>.bhead .bname {\n  font-family:var(--paper-title);\n  font-size:16px;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-stage>.ncompact.nblueprint.nhead .bname {\n  font:600 20px/24px var(--paper-title);\n}\n[data-blueprint-editorial-paper] .bpc .bpc-stage>.ntree>.band {\n  border-radius:0;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-wires .bpc-zone {\n  stroke-dasharray:3 5;\n  rx:0;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-brief .bpc-plat {\n  border-radius:0;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-brief-box {\n  border:0;\n  border-top:1px solid #bbb;\n  border-bottom:1px solid #e2e2e2;\n  border-radius:0;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-brief-box>header {\n  padding-left:0;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-brief-box>header>b {\n  font-family:var(--paper-title);\n}\n@container blueprint-board (max-width:560px) {\n  [data-blueprint-editorial-paper] .bpc .bpc-task-summary {\n    grid-template-columns:20px minmax(0,1fr);\n    gap:8px;\n  }\n  [data-blueprint-editorial-paper] .bpc .bpc-task-side {\n    grid-column:2;\n    flex-direction:row;\n    align-items:center;\n    justify-content:space-between;\n    border-left:0;\n    padding:4px 0 0;\n  }\n  [data-blueprint-editorial-paper] .bpc .bpc-task-full {\n    margin-inline:28px 0;\n  }\n}\n\n/* 装订后的工作简报：目录、正文、页边批注形成三个阅读层次。 */\n[data-blueprint-editorial-paper] .bpc .bpc-board {\n  width:min(100%,1280px);\n  padding:26px clamp(16px,3cqi,40px) 64px;\n  gap:0;\n}\n[data-blueprint-editorial-paper] .paper-masthead {\n  display:flex;\n  align-items:center;\n  justify-content:space-between;\n  gap:16px;\n  padding:0 0 14px;\n  border-bottom:1px solid #303030;\n  color:#666;\n  font:10px/1.5 var(--font-mono);\n  letter-spacing:.06em;\n}\n[data-blueprint-editorial-paper] .paper-edition {\n  color:#333;\n  font:600 12px/1.5 var(--font-ui);\n  letter-spacing:.15em;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-board-header {\n  padding:30px 0 22px;\n  border-bottom:0;\n  gap:16px;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-board-title {\n  max-width:24ch;\n  font-size:clamp(26px,3.6cqi,42px);\n  line-height:1.35;\n  text-wrap:balance;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-board-description {\n  max-width:none;\n  font-size:11px;\n  line-height:1.8;\n}\n[data-blueprint-editorial-paper] .paper-overview {\n  display:flex;\n  align-items:center;\n  justify-content:space-between;\n  flex-wrap:wrap;\n  gap:16px 28px;\n  padding:16px 0;\n  border-block:1px solid #e1e1e1;\n  margin-bottom:28px;\n}\n[data-blueprint-editorial-paper] .paper-progress {\n  display:flex;\n  align-items:center;\n  gap:12px;\n  color:#666;\n  font:10px/1.5 var(--font-mono);\n}\n[data-blueprint-editorial-paper] .paper-progress-track {\n  width:100px;\n  height:4px;\n  overflow:hidden;\n  background:#ededed;\n}\n[data-blueprint-editorial-paper] .paper-progress-fill {\n  display:block;\n  height:100%;\n  background:var(--st-done-rail);\n}\n[data-blueprint-editorial-paper] .paper-signals {\n  display:flex;\n  flex-wrap:wrap;\n  gap:10px 20px;\n}\n[data-blueprint-editorial-paper] .paper-signal {\n  display:inline-flex;\n  align-items:center;\n  gap:6px;\n  color:#606060;\n  font:11px/1.5 var(--font-ui);\n}\n[data-blueprint-editorial-paper] .paper-signal b {\n  color:#333;\n  font:500 11px/1 var(--font-mono);\n}\n[data-blueprint-editorial-paper] .paper-signal-dot {\n  width:5px;\n  height:5px;\n  background:var(--st-run-rail);\n}\n[data-blueprint-editorial-paper] .paper-signal[data-state=ask] i {background:var(--st-ask-rail)}\n[data-blueprint-editorial-paper] .paper-signal[data-state=stop] i {background:var(--st-stop-rail)}\n[data-blueprint-editorial-paper] .paper-binding {\n  display:grid;\n  grid-template-columns:156px minmax(0,1fr);\n  gap:32px;\n  align-items:start;\n}\n[data-blueprint-editorial-paper] .paper-directory {\n  position:sticky;\n  top:12px;\n  min-width:0;\n  max-height:calc(100vh - 170px);\n  overflow:auto;\n  padding-right:16px;\n  border-right:1px solid #e8e8e8;\n}\n[data-blueprint-editorial-paper] .paper-directory-title {\n  margin:0 0 14px;\n  color:#777;\n  font:500 10px/1.5 var(--font-ui);\n  letter-spacing:.08em;\n}\n[data-blueprint-editorial-paper] .paper-directory-link {\n  display:flex;\n  align-items:center;\n  justify-content:space-between;\n  gap:8px;\n  width:100%;\n  padding:8px 0;\n  border:0;\n  background:none;\n  color:#454545;\n  font:12px/1.5 var(--font-ui);\n  text-align:left;\n  cursor:pointer;\n}\n[data-blueprint-editorial-paper] .paper-directory-link:hover {color:#111}\n[data-blueprint-editorial-paper] .paper-directory-count {\n  color:#888;\n  font:10px/1.5 var(--font-mono);\n}\n[data-blueprint-editorial-paper] .paper-owner-filter {\n  display:block;\n  margin-top:22px;\n  padding-top:16px;\n  border-top:1px solid #e5e5e5;\n  color:#777;\n  font:10px/1.6 var(--font-ui);\n}\n[data-blueprint-editorial-paper] .paper-owner-select {\n  box-sizing:border-box;\n  width:100%;\n  min-width:0;\n  margin-top:8px;\n  padding:6px 2px;\n  border:0;\n  border-bottom:1px solid #ccc;\n  border-radius:0;\n  background:#fff;\n  color:#444;\n  font:11px/1.5 var(--font-ui);\n}\n[data-blueprint-editorial-paper] .paper-filter-note {\n  margin:10px 0;\n  color:#888;\n  font:10px/1.5 var(--font-ui);\n}\n[data-blueprint-editorial-paper] .paper-content {min-width:0}\n[data-blueprint-editorial-paper] .paper-reading-tools {\n  display:flex;\n  align-items:center;\n  gap:8px;\n  flex-wrap:wrap;\n  margin:0 0 24px;\n  color:#777;\n  font:10px/1.5 var(--font-ui);\n}\n[data-blueprint-editorial-paper] .paper-reading-label {margin-right:auto}\n[data-blueprint-editorial-paper] .paper-reading-tools button {\n  padding:5px 8px;\n  border:1px solid #e2e2e2;\n  border-radius:3px;\n  background:#fff;\n  color:#555;\n  font:11px/1.5 var(--font-ui);\n  cursor:pointer;\n}\n[data-blueprint-editorial-paper] .paper-reading-tools button[aria-pressed=true] {background:#ededed;color:#222}\n[data-blueprint-editorial-paper] .bpc .paper-content .bpc-column {\n  margin-bottom:36px;\n  scroll-margin-top:16px;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-column-name {font-size:18px}\n[data-blueprint-editorial-paper] .bpc .bpc-task-summary {\n  grid-template-columns:20px minmax(0,1fr) 126px;\n  padding:22px 0;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-task-title {font-size:15px}\n[data-blueprint-editorial-paper] .bpc .bpc-task-description {font-size:12px}\n[data-blueprint-editorial-paper] .paper-source {\n  display:flex;\n  flex-direction:column;\n  gap:5px;\n  margin-top:8px;\n  padding-top:10px;\n  border-top:1px solid #e8e8e8;\n  width:100%;\n  overflow-wrap:anywhere;\n}\n[data-blueprint-editorial-paper] .paper-source-label {color:#888;font:9px/1.5 var(--font-ui)}\n[data-blueprint-editorial-paper] .paper-source-name {color:#555;font:500 11px/1.65 var(--font-ui)}\n[data-blueprint-editorial-paper] .paper-task-id {color:#888;font:10px/1.5 var(--font-mono)}\n[data-blueprint-editorial-paper] .bpc .bpc-task-full {\n  margin:0 138px 24px 32px;\n  padding:16px 18px;\n  border:1px solid #e8e8e8;\n  border-left:2px solid #bbb;\n  background:#fcfcfc;\n  font:14px/1.95 var(--paper-title);\n}\n[data-blueprint-editorial-paper] .paper-attribution {\n  display:flex;\n  justify-content:space-between;\n  flex-wrap:wrap;\n  gap:8px;\n  margin-top:18px;\n  padding-top:10px;\n  border-top:1px solid #e1e1e1;\n  color:#777;\n  font:10px/1.6 var(--font-ui);\n}\n[data-blueprint-editorial-paper] .bpc-board[data-paper-compact] .bpc-task-summary {padding-block:12px}\n[data-blueprint-editorial-paper] .bpc-board[data-paper-compact] .bpc-task-description {\n  display:-webkit-box;\n  -webkit-box-orient:vertical;\n  -webkit-line-clamp:2;\n  overflow:hidden;\n}\n[data-blueprint-editorial-paper] .bpc [hidden] {display:none!important}\n[data-blueprint-editorial-paper] .paper-directory :is(button,select):focus-visible,\n[data-blueprint-editorial-paper] .paper-reading-tools button:focus-visible {\n  outline:2px solid #555;\n  outline-offset:3px;\n}\n@container blueprint-board (max-width:760px) {\n  [data-blueprint-editorial-paper] .paper-binding {grid-template-columns:minmax(0,1fr);gap:20px}\n  [data-blueprint-editorial-paper] .paper-directory {\n    position:static;\n    display:flex;\n    flex-wrap:wrap;\n    align-items:center;\n    gap:8px 16px;\n    max-height:none;\n    padding:0 0 16px;\n    border-right:0;\n    border-bottom:1px solid #ddd;\n  }\n  [data-blueprint-editorial-paper] .paper-directory-title {width:100%;margin:0}\n  [data-blueprint-editorial-paper] .paper-directory-link {width:auto;gap:6px}\n  [data-blueprint-editorial-paper] .paper-owner-filter {width:100%;margin:0;padding-top:8px;border:0}\n  [data-blueprint-editorial-paper] .paper-filter-note {margin:0}\n  [data-blueprint-editorial-paper] .paper-content .bpc-task-summary {grid-template-columns:20px minmax(0,1fr)}\n  [data-blueprint-editorial-paper] .paper-content .bpc-task-side {\n    grid-column:2;\n    flex-direction:row;\n    flex-wrap:wrap;\n    align-items:center;\n    gap:8px;\n    border:0;\n    padding:0;\n  }\n  [data-blueprint-editorial-paper] .paper-content .paper-source {\n    width:100%;\n    flex-direction:row;\n    align-items:baseline;\n    gap:8px;\n    border:0;\n    margin:0;\n    padding:0;\n  }\n  [data-blueprint-editorial-paper] .paper-content .paper-source-label {display:none}\n  [data-blueprint-editorial-paper] .paper-content .bpc-task-full {margin-inline:32px 0}\n}\n[data-blueprint-editorial-paper] .paper-directory-link[aria-current=location] {\n  color:#171717;\n  font-weight:600;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-stage>.ntree:not(.nworker)>.bhead {\n  background:#fafafa;\n  border-bottom:1px solid #ececec;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-stage>.ntree .node-role-number {\n  color:#555;\n  font-weight:500;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-stage>.ntree.nworker .nworker-top {\n  border-bottom:1px solid #f0f0f0;\n}\n[data-blueprint-editorial-paper] .bpc .bpc-stage>.ntree.sel {\n  outline-offset:3px;\n}\n\n/* 人文夜间：连续的炭灰纸面、灰白文字与细线，提亮留给选中和浮出内容。 */\nhtml[data-blueprint-soft-night] .bpc{\n  color:var(--skin-ink);color-scheme:dark;\n  --frame:var(--skin-soft);--sys-fill:var(--skin-surface);--sys-ink:var(--skin-ink);\n  --sys-border:var(--skin-line);--sys-head:var(--skin-surface);--chip:var(--skin-hover);\n  --soft-shadow:0 1px 3px #0002;\n  --soft-shadow-raised:0 2px 5px #0003,0 6px 14px -5px #0005;\n  --soft-shadow-floating:0 2px 6px #0004,0 10px 24px -8px #0007\n}\n\n/* 节点保留一张完整暗纸；编号与工具退后，运行、待答和选中承担阅读重点。 */\nhtml[data-blueprint-soft-night] .bpc .ncompact.ndock{--dock-meta-paper:transparent;--dock-meta-ink:var(--skin-muted)}\nhtml[data-blueprint-soft-night] .bpc .bpc-stage>.ncompact:is(.ntree,.nhead){background:var(--skin-surface)}\nhtml[data-blueprint-soft-night] .bpc .bpc-stage>.ncompact.ntree>.bhead{background:transparent}\nhtml[data-blueprint-soft-night] .bpc .ncompact.nblueprint.nseat{\n  --seat-rule:var(--skin-control);--seat-hair:var(--skin-line);--seat-bed:var(--skin-inset);--seat-fill:var(--skin-surface)\n}\nhtml[data-blueprint-soft-night] .bpc .nseat .node-root-spine>.seat-spine-name{background:var(--skin-surface);color:var(--skin-secondary)}\nhtml[data-blueprint-soft-night] .bpc :is(.bhead,.band,.bfoot,.band>.cell,.nknot,.nfold .cnt){border-color:var(--skin-line)}\nhtml[data-blueprint-soft-night] .bpc .bhead .btype{border-color:var(--skin-control)}\nhtml[data-blueprint-soft-night] .bpc .bfoot .bar{background:var(--skin-inset)}\nhtml[data-blueprint-soft-night] .bpc .pn{background:var(--skin-soft)}\nhtml[data-blueprint-soft-night] .bpc .bpc-stage>.ntree.o-idle{background:var(--skin-surface);opacity:1}\nhtml[data-blueprint-soft-night] .bpc .ntree.o-idle .bhead :is(.num,.bname){color:var(--st-idle-ink)}\nhtml[data-blueprint-soft-night] .bpc :is(.s-idle,.s-done) :is(.r1,.r2){color:var(--skin-secondary)}\nhtml[data-blueprint-soft-night] .bpc .s-idle .pn{background:var(--skin-soft);color:var(--skin-muted)}\nhtml[data-blueprint-soft-night] .bpc .s-dead :is(.r1,.r2,.pn){color:var(--st-dead-ink)}\nhtml[data-blueprint-soft-night] .bpc .bpc-stage :is(.nbrick.ncompact.o-done,.band.s-done){--soft-status-rail:color-mix(in srgb,var(--st-done-rail) 60%,var(--skin-muted))}\nhtml[data-blueprint-soft-night] .bpc .bpc-stage>.ncompact:is(.ntree,.nhead).o-done::before{width:2px}\nhtml[data-blueprint-soft-night] .bpc .bpc-stage>.ntree .s-run .node-tree-status{color:var(--st-run-ink);font-weight:600}\nhtml[data-blueprint-soft-night] .bpc .bpc-stage>.ntree .s-ask .node-tree-status{color:var(--st-ask-ink)}\nhtml[data-blueprint-soft-night] .bpc .bpc-stage>.ntree .s-wait .node-tree-status{color:var(--st-wait-ink)}\nhtml[data-blueprint-soft-night] .bpc .bpc-stage>.ntree .s-stop .node-tree-status{color:var(--st-stop-ink)}\nhtml[data-blueprint-soft-night] .bpc .bpc-stage>.ntree .s-dead .node-tree-status{color:var(--st-dead-ink)}\nhtml[data-blueprint-soft-night] .bpc .s-gone{background:var(--skin-inset);color:var(--skin-muted)}\nhtml[data-blueprint-soft-night] .bpc :is(.o-gone,.g-gone,.g-dead){border-color:var(--skin-line)}\nhtml[data-blueprint-soft-night] .bpc .g-dead .goal{color:var(--skin-muted)}\nhtml[data-blueprint-soft-night] .bpc .bpc-stage>.ncompact.ntree.is-gray{border-color:var(--skin-line)}\nhtml[data-blueprint-soft-night] .bpc .bpc-stage>.ntree.sel{border-color:var(--skin-ink);outline-color:var(--skin-ink)}\nhtml[data-blueprint-soft-night] .bpc .bpc-stage>.ntree.sel::after{border-color:var(--skin-ink)}\nhtml[data-blueprint-soft-night] .bpc .bpc-stage>.ntree :is(.node-tools,.node-actions) button:not(.node-versions,.node-mark.is-on,.node-undo-delete){color:#919191}\nhtml[data-blueprint-soft-night] .bpc .bpc-stage>.ntree:is(.sel,:hover,:focus-within) :is(.node-tools,.node-actions) button:not(:disabled,[aria-disabled=true],.node-versions,.node-mark.is-on){color:var(--skin-ink)}\nhtml[data-blueprint-soft-night] .bpc .bpc-stage>.ncompact.ntree :is(.node-tools,.node-actions) button:hover:not(:disabled){background:var(--skin-hover)}\nhtml[data-blueprint-soft-night] .bpc .bpc-stage>.ncompact.ntree .node-actions button.node-versions:hover:not(:disabled),\nhtml[data-blueprint-soft-night] .bpc .bpc-stage>.ncompact.ntree .node-tools button.node-undo-delete:hover{background:var(--skin-primary);color:var(--skin-on-primary)}\nhtml[data-blueprint-soft-night] .bpc .bpc-stage>.nbrick.ncompact.ntree.is-marked .node-actions button.node-mark.is-on:hover{background:var(--mark-rail);color:var(--mark-ink)}\nhtml[data-blueprint-soft-night] .bpc .nbrick .nplugins{background:var(--skin-surface);border-color:var(--skin-line)}\nhtml[data-blueprint-soft-night] .bpc .nbrick :is(.nplug,.nplug-open){background:var(--skin-surface);color:var(--skin-secondary);border-color:var(--skin-control)}\nhtml[data-blueprint-soft-night] .bpc .nbrick .nplug.gate{background:var(--skin-primary);color:var(--skin-on-primary)}\nhtml[data-blueprint-soft-night] .bpc .nbrick :is(.nplug.inherited,.nplug-open){color:var(--skin-muted)}\nhtml[data-blueprint-soft-night] .bpc .nbrick .nplug.gate.inherited{background:var(--skin-soft);color:var(--skin-muted);border-color:var(--skin-line)}\nhtml[data-blueprint-soft-night] .bpc .bpc-wires path[stroke]:not([data-cross]){stroke:var(--skin-wire)}\nhtml[data-blueprint-soft-night] .bpc .bpc-wires path[data-cross]{stroke:var(--skin-focus)}\nhtml[data-blueprint-soft-night] .bpc .bpc-wires .bpc-zone{stroke:var(--skin-line)}\n\n/* 首页保留人文标题。 */\nhtml[data-blueprint-soft-night] .bpc .bpc-home-heading h1{font-family:var(--bp-editorial,Georgia,\"Songti SC\",\"Microsoft YaHei UI\",\"Microsoft YaHei\",serif);font-weight:400;line-height:1.12;letter-spacing:-.025em}\nhtml[data-blueprint-soft-night] .bpc .bpc-home-list{background:var(--skin-nav);border-color:var(--skin-line)}\nhtml[data-blueprint-soft-night] .bpc .bpc-home-card{background:var(--skin-surface);border-color:var(--skin-line);border-radius:7px;overflow:hidden}\nhtml[data-blueprint-soft-night] .bpc .bpc-home-card:is(:hover,:focus-visible){background:var(--skin-hover);border-color:var(--skin-control)}\nhtml[data-blueprint-soft-night] .bpc .bpc-home-card>button{color:var(--skin-muted)}\nhtml[data-blueprint-soft-night] .bpc .bpc-home-card>button:hover{background:var(--skin-hover);color:var(--skin-ink)}\nhtml[data-blueprint-soft-night] .bpc .bpc-home-card>button[aria-pressed=true]{color:var(--skin-ink)}\nhtml[data-blueprint-soft-night] .bpc .bpc-home-card>button[data-confirm]{background:var(--st-stop-paper);color:var(--st-stop-ink)}\nhtml[data-blueprint-soft-night] .bpc .bpc-home-card>button[aria-disabled=true]:hover{background:transparent;color:var(--skin-disabled)}\nhtml[data-blueprint-soft-night] .bpc .bpc-home-ghost rect.box{fill:var(--skin-surface);stroke:var(--skin-control)}\nhtml[data-blueprint-soft-night] .bpc .bpc-home-ghost rect.strip{fill:var(--skin-line)}\n\n/* 控制带与卡片同级，真正浮出的菜单提亮一级；收件靠语义侧标提示。 */\nhtml[data-blueprint-soft-night] .bpc :is(.bpc-command-strip,.bpc-plan-bar,.bpc-tools){background:var(--skin-surface);border-color:var(--skin-line);box-shadow:var(--soft-shadow)}\nhtml[data-blueprint-soft-night] .bpc .bpc-command-strip{--bpc-overlay-divider:var(--skin-line)}\nhtml[data-blueprint-soft-night] .bpc .bpc-tools{color:var(--skin-secondary);box-shadow:0 1px 2px #0002}\nhtml[data-blueprint-soft-night] .bpc .bpc-tools button[aria-pressed=true]{background:var(--skin-selected);color:var(--skin-ink)}\nhtml[data-blueprint-soft-night] .bpc .bpc-collab-menu{background:var(--skin-raised);border-color:var(--skin-line);box-shadow:var(--soft-shadow-floating)}\nhtml[data-blueprint-soft-night] .bpc .bpc-inbox{background:var(--skin-surface);border-color:var(--skin-line);border-radius:8px}\nhtml[data-blueprint-soft-night] .bpc .bpc-inbox-head{background:var(--skin-surface);color:var(--st-ask-ink);border-bottom:1px solid var(--skin-line);border-radius:7px 7px 0 0;box-shadow:inset 3px 0 var(--st-ask-rail)}\nhtml[data-blueprint-soft-night] .bpc .bpc-inbox[data-level=确认] .bpc-inbox-head{background:var(--skin-surface);color:var(--st-wait-ink);border-color:var(--skin-line);box-shadow:inset 3px 0 var(--st-wait-rail)}\nhtml[data-blueprint-soft-night] .bpc .bpc-inbox-row:last-child .bpc-inbox-pick{border-bottom-left-radius:7px}\nhtml[data-blueprint-soft-night] .bpc .bpc-inbox-row:last-child .bpc-inbox-dismiss{border-bottom-right-radius:7px}\nhtml[data-blueprint-soft-night] .bpc .bpc-plan-bar button:hover{background:var(--skin-hover)}\nhtml[data-blueprint-soft-night] .bpc .bpc-plan-bar button.is-primary:hover{background:var(--skin-primary-hover);border-color:var(--skin-primary-hover);color:var(--skin-on-primary)}\nhtml[data-blueprint-soft-night] .bpc .bpc-vs-card{background:var(--skin-surface);border-radius:9px}\nhtml[data-blueprint-soft-night] .bpc .bpc-vs-head{background:var(--skin-surface);border-color:var(--skin-line)}\nhtml[data-blueprint-soft-night] .bpc .bpc-vs-head>em.is-run{color:var(--st-run-ink)}\nhtml[data-blueprint-soft-night] .bpc .bpc-vs-card[data-at=mid]{box-shadow:0 0 0 1px var(--skin-focus),var(--soft-shadow-raised)}\nhtml[data-blueprint-soft-night] .bpc .bpc-vs-rail>button:hover:not(:disabled){background:var(--skin-hover)}\n\n/* 新建节点与确认框沿用相同的暗纸与轻边线，表头不额外铺亮色。 */\nhtml[data-blueprint-soft-night] .bpc .bpc-add-panel{background:var(--skin-surface);border-color:var(--skin-line);border-radius:10px;box-shadow:var(--soft-shadow-floating)}\nhtml[data-blueprint-soft-night] .bpc :is(.bpc-add-panel>header,.bpc-add-foot){background:var(--skin-surface);border-color:var(--skin-line)}\nhtml[data-blueprint-soft-night] .bpc .bpc-add-kind{border-radius:9px;overflow:hidden;box-shadow:none}\nhtml[data-blueprint-soft-night] .bpc .bpc-add-kind-spine{background:var(--st-idle-rail)}\nhtml[data-blueprint-soft-night] .bpc .bpc-add-kind[aria-pressed=true]{box-shadow:0 0 0 1px var(--skin-focus)}\nhtml[data-blueprint-soft-night] .bpc .bpc-add-kind[aria-pressed=true] .bpc-add-kind-spine{background:var(--skin-focus)}\nhtml[data-blueprint-soft-night] .bpc .bpc-add-panel :is(input,textarea,select){background:var(--skin-inset);border-color:var(--skin-control);color:var(--skin-ink)}\nhtml[data-blueprint-soft-night] .bpc .bpc-add-panel :is(input,textarea,select):disabled{color:var(--skin-disabled)}\nhtml[data-blueprint-soft-night] .bpc .bpc-add-panel :is(.bpc-add-master-pick,.bpc-add-new-preset,.bpc-add-star):hover{background:var(--skin-hover)}\nhtml[data-blueprint-soft-night] .bpc .bpc-add-foot button:hover:not(:disabled){background:var(--skin-hover)}\nhtml[data-blueprint-soft-night] .bpc .bpc-add-foot button.is-primary:hover:not(:disabled){background:var(--skin-primary-hover);border-color:var(--skin-primary-hover);color:var(--skin-on-primary)}\nhtml[data-blueprint-soft-night] .bpc .bpc-add-panel>header .bpc-add-inherit[aria-checked=true] i::after{background:var(--skin-canvas)}\nhtml[data-blueprint-soft-night] .bpc .bpc-stage>.bpc-add-veil{background:rgb(0 0 0 / .42)}\nhtml[data-blueprint-soft-night] .bpc .bpc-add-wire path.is-rest{stroke:var(--skin-muted)}\n\n/* 当前运行的标题与分组只作细线索引，状态文字保持可读。 */\nhtml[data-blueprint-soft-night] .bpc .bpc-running-panel{background:var(--skin-surface);border-color:var(--skin-line);box-shadow:var(--soft-shadow-floating);color:var(--skin-ink)}\nhtml[data-blueprint-soft-night] .bpc :is(.bpc-running-panel>header,.bpc-running-group,.bpc-running-row){background:transparent;border-color:var(--skin-line)}\nhtml[data-blueprint-soft-night] .bpc .bpc-running-group{color:var(--skin-secondary)}\nhtml[data-blueprint-soft-night] .bpc .bpc-running-toggle{color:var(--skin-secondary)}\nhtml[data-blueprint-soft-night] .bpc :is(.bpc-running-toggle b,.bpc-running-main,.bpc-running-note button){color:var(--skin-ink)}\nhtml[data-blueprint-soft-night] .bpc .bpc-running-toggle:not([data-active]) .bpc-running-mark{color:var(--skin-muted)}\nhtml[data-blueprint-soft-night] .bpc :is(.bpc-running-toggle:hover,.bpc-running-toggle[aria-expanded=true]){background:var(--skin-hover);border-color:var(--skin-control);color:var(--skin-ink)}\nhtml[data-blueprint-soft-night] .bpc .bpc-running-row p{color:var(--skin-secondary)}\nhtml[data-blueprint-soft-night] .bpc :is(.bpc-running-kind,.bpc-running-note,.bpc-running-row-head>span,.bpc-running-panel>header>span,.bpc-running-group>span){color:var(--skin-muted)}\nhtml[data-blueprint-soft-night] .bpc .bpc-running-stop{background:transparent;border-color:var(--skin-control);color:var(--skin-ink)}\nhtml[data-blueprint-soft-night] .bpc :is(.bpc-running-stop:hover:not(:disabled),button.bpc-running-main:hover){background:var(--skin-hover);border-color:var(--skin-control)}\nhtml[data-blueprint-soft-night] .bpc .bpc-running-stop:disabled{color:var(--skin-disabled)}\nhtml[data-blueprint-soft-night] .bpc .bpc-running-row .bpc-running-error{color:var(--st-stop-ink)}\nhtml[data-blueprint-soft-night] .bpc :is(.bpc-message,.bpc-operation-message,.bpc-soft-note){background:var(--skin-raised);border-color:var(--skin-line);color:var(--skin-secondary);box-shadow:var(--soft-shadow-floating)}\nhtml[data-blueprint-soft-night] .bpc :is(button,input,textarea,select):focus-visible{outline-color:var(--skin-focus)}\nhtml[data-blueprint-soft-night] .bpc :is(.bpc-plan-bar button,.bpc-vs-rail>button,.bpc-add-panel input,.bpc-add-panel textarea,.bpc-add-panel select,.bpc-add-panel button,.bpc-running-stop){border-radius:5px}\nhtml[data-blueprint-soft-night] .bpc .bpc-soft-note{border-radius:7px}\n\n/* 删除确认框挂在 body，单独接回颜色变量；破坏性操作仍用语义色。 */\nhtml[data-blueprint-soft-night] .bpc-confirm-dialog{\n  --surface:var(--skin-surface);--ink:var(--skin-ink);--ink-2:var(--skin-secondary);--ink-3:var(--skin-muted);\n  --edge:var(--skin-control);--hairline:var(--skin-line);\n  color-scheme:dark;background:var(--skin-surface);color:var(--skin-ink);border-color:var(--skin-line);border-radius:10px;box-shadow:var(--soft-shadow-floating,0 2px 6px #0004)\n}\nhtml[data-blueprint-soft-night] .bpc-confirm-dialog button{border-radius:5px}\nhtml[data-blueprint-soft-night] .bpc-confirm-dialog::backdrop{background:rgb(0 0 0 / .6)}\nhtml[data-blueprint-soft-night] .bpc-confirm-dialog button:hover{background:var(--skin-hover)}\nhtml[data-blueprint-soft-night] .bpc-confirm-dialog button[value=delete]{background:var(--skin-st-stop-paper);border-color:var(--skin-st-stop-line);color:var(--skin-st-stop-ink)}\nhtml[data-blueprint-soft-night] .bpc-confirm-dialog button[value=delete]:hover{background:var(--skin-st-stop-rail);border-color:var(--skin-st-stop-rail);color:var(--skin-on-primary)}\nhtml[data-blueprint-soft-night] .bpc-confirm-dialog button:focus-visible{outline:2px solid var(--skin-focus);outline-offset:2px}\n\n@media (prefers-reduced-motion:reduce){.bpc-viewport *,.bpc-top,.bpc-tools{transition:none!important}}\n"; if (!tag.isConnected) document.head.appendChild(tag); }
window.__ModuleLoader__.load({
  id: "@blueprint/canvas",
  factory: (require) => {
    const React = require("react");
    const 传送门 = (() => { try { return require("react-dom")?.createPortal || null; } catch { return null; } })();
    const h = React.createElement;
    // 按工具栏可用宽度收紧控件。
    function 适配项目工具栏(chrome) {
      const strip = chrome.querySelector('.bpc-command-strip');
      if (!strip) return;
      // 「全部启动」放在「全部停止」左边（11-23 用户：「开始放左边」）；渲染器是先停后启，这里挪一下。
      const 停 = strip.querySelector('.nkill')?.closest('.nkz'), 启 = strip.querySelector('.nstart')?.closest('.nkz');
      if (停 && 启 && 停.parentNode === 启.parentNode && 停.compareDocumentPosition(启) & Node.DOCUMENT_POSITION_FOLLOWING) 停.before(启);
      if (!chrome.clientWidth) return;
      strip.dataset.fit = '0';
      const style = getComputedStyle(strip);
      const controls = [...strip.querySelectorAll('.nkz,.bpc-command-tail')]
        .filter(control => control.getClientRects().length);
      const width = controls.reduce((sum, control) => {
        const css = getComputedStyle(control);
        return sum + control.getBoundingClientRect().width + parseFloat(css.marginLeft) + parseFloat(css.marginRight);
      }, 0) + Math.max(0, controls.length - 1) * parseFloat(style.columnGap);
      if (width > strip.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) + .5) strip.dataset.fit = '1';
    }
const 外部Agent们 = [{"key":"codex","名":"Codex","短名":"Codex","驱动":"原生","类型":"codex","executor":"codex","卡片":"交给 Codex 做：在它自己的程序里跑，用你的 ChatGPT 账号。"},{"key":"claudeCode","名":"Claude Code","短名":"Claude","驱动":"原生","类型":"claude-code","executor":"claude_code","卡片":"交给 Claude Code 做：在它自己的程序里跑，用你的 Claude 账号。"},{"key":"antigravity","名":"Google Antigravity","短名":"Antigravity","驱动":"ACP","类型":"antigravity","executor":"antigravity","卡片":"在 Antigravity 中运行，沿用它的账号和模型。"},{"key":"pi","名":"Pi","短名":"Pi","驱动":"ACP","类型":"pi","executor":"pi","卡片":"使用 Pi 的账号，可选模型和思考强度。"},{"key":"kimiCode","名":"Kimi Code","短名":"Kimi","驱动":"ACP","类型":"kimi-code","executor":"kimi-code"},{"key":"miniMaxCode","名":"MiniMax Code","短名":"MiniMax","驱动":"ACP","类型":"minimax-code","executor":"minimax-code"},{"key":"grok","名":"Grok Build","短名":"Grok","驱动":"ACP","类型":"grok","executor":"grok"}];
const Agent按类型 = Object.fromEntries(外部Agent们.map(项 => [项.类型, 项]));
const 节点标志们 = new Map([["普通","data:image/svg+xml;base64,PHN2ZyBoZWlnaHQ9IjFlbSIgc3R5bGU9ImZsZXg6bm9uZTtsaW5lLWhlaWdodDoxIiB2aWV3Qm94PSIwIDAgMjQgMjQiIHdpZHRoPSIxZW0iIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHRpdGxlPkRlZXBTZWVrPC90aXRsZT48cGF0aCBkPSJNMjMuNzQ4IDQuNDgyYy0uMjU0LS4xMjQtLjM2NC4xMTMtLjUxMi4yMzQtLjA1MS4wMzktLjA5NC4wOS0uMTM3LjEzNi0uMzcyLjM5Ny0uODA2LjY1Ny0xLjM3My42MjYtLjgyOS0uMDQ2LTEuNTM3LjIxNC0yLjE2My44NDgtLjEzMy0uNzgyLS41NzUtMS4yNDgtMS4yNDctMS41NDgtLjM1Mi0uMTU2LS43MDgtLjMxMS0uOTU1LS42NS0uMTcyLS4yNDEtLjIxOS0uNTEtLjMwNS0uNzc0LS4wNTUtLjE2LS4xMS0uMzIzLS4yOTMtLjM1LS4yLS4wMzEtLjI3OC4xMzYtLjM1Ni4yNzYtLjMxMy41NzItLjQzNCAxLjIwMi0uNDIyIDEuODQuMDI3IDEuNDM2LjYzMyAyLjU4IDEuODM4IDMuMzkzLjEzNy4wOTMuMTcyLjE4Ny4xMjkuMzIzLS4wODIuMjgtLjE4LjU1Mi0uMjY2LjgzMy0uMDU1LjE3OS0uMTM3LjIxNy0uMzI5LjE0YTUuNTI2IDUuNTI2IDAgMDEtMS43MzYtMS4xOGMtLjg1Ny0uODI4LTEuNjMxLTEuNzQyLTIuNTk3LTIuNDU4YTExLjM2NSAxMS4zNjUgMCAwMC0uNjg5LS40NzFjLS45ODUtLjk1Ny4xMy0xLjc0My4zODgtMS44MzYuMjctLjA5OC4wOTMtLjQzMi0uNzc5LS40MjgtLjg3Mi4wMDQtMS42Ny4yOTUtMi42ODcuNjg0YTMuMDU1IDMuMDU1IDAgMDEtLjQ2NS4xMzcgOS41OTcgOS41OTcgMCAwMC0yLjg4My0uMTAyYy0xLjg4NS4yMS0zLjM5IDEuMTAyLTQuNDk3IDIuNjIzQy4wODIgOC42MDYtLjIzMSAxMC42ODQuMTUyIDEyLjg1Yy40MDMgMi4yODQgMS41NjkgNC4xNzUgMy4zNiA1LjY1MyAxLjg1OCAxLjUzMyAzLjk5NyAyLjI4NCA2LjQzOCAyLjE0IDEuNDgyLS4wODUgMy4xMzMtLjI4NCA0Ljk5NC0xLjg2LjQ3LjIzNC45NjIuMzI3IDEuNzguMzk3LjYzLjA1OSAxLjIzNi0uMDMgMS43MDUtLjEyOC43MzUtLjE1Ni42ODQtLjgzNy40MTktLjk2MS0yLjE1NS0xLjAwNC0xLjY4Mi0uNTk1LTIuMTEzLS45MjYgMS4wOTYtMS4yOTYgMi43NDYtMi42NDIgMy4zOTItNy4wMDMuMDUtLjM0Ny4wMDctLjU2NSAwLS44NDUtLjAwNC0uMTcuMDM1LS4yMzcuMjMtLjI1NmE0LjE3MyA0LjE3MyAwIDAwMS41NDUtLjQ3NWMxLjM5Ni0uNzYzIDEuOTYtMi4wMTUgMi4wOTMtMy41MTcuMDItLjIzLS4wMDQtLjQ2Ny0uMjQ3LS41ODh6TTExLjU4MSAxOGMtMi4wODktMS42NDItMy4xMDItMi4xODMtMy41Mi0yLjE2LS4zOTIuMDI0LS4zMjEuNDcxLS4yMzUuNzYzLjA5LjI4OC4yMDcuNDg2LjM3MS43MzkuMTE0LjE2Ny4xOTIuNDE2LS4xMTMuNjAzLS42NzMuNDE2LTEuODQyLS4xNC0xLjg5Ny0uMTY3LTEuMzYxLS44MDItMi41LTEuODYtMy4zMDEtMy4zMDctLjc3NC0xLjM5My0xLjIyNC0yLjg4Ny0xLjI5OC00LjQ4Mi0uMDItLjM4Ni4wOTMtLjUyMi40NzctLjU5MmE0LjY5NiA0LjY5NiAwIDAxMS41MjktLjAzOWMyLjEzMi4zMTIgMy45NDYgMS4yNjUgNS40NjggMi43NzQuODY4Ljg2IDEuNTI1IDEuODg3IDIuMjAyIDIuODkxLjcyIDEuMDY2IDEuNDk0IDIuMDgyIDIuNDggMi45MTQuMzQ4LjI5Mi42MjUuNTE0Ljg5MS42NzctLjgwMi4wOS0yLjE0LjExLTMuMDU0LS42MTR6bTEtNi40NGEuMzA2LjMwNiAwIDAxLjQxNS0uMjg3LjMwMi4zMDIgMCAwMS4yLjI4OC4zMDYuMzA2IDAgMDEtLjMxLjMwNy4zMDMuMzAzIDAgMDEtLjMwNC0uMzA4em0zLjExIDEuNTk2Yy0uMi4wODEtLjM5OS4xNTEtLjU5LjE2YTEuMjQ1IDEuMjQ1IDAgMDEtLjc5OC0uMjU0Yy0uMjc0LS4yMy0uNDctLjM1OC0uNTUyLS43NThhMS43MyAxLjczIDAgMDEuMDE2LS41ODhjLjA3LS4zMjctLjAwOC0uNTM3LS4yMzktLjcyNy0uMTg3LS4xNTYtLjQyNi0uMTk5LS42ODgtLjE5OWEuNTU5LjU1OSAwIDAxLS4yNTQtLjA3OGMtLjExLS4wNTQtLjItLjE5LS4xMTQtLjM1OC4wMjgtLjA1NC4xNi0uMTg2LjE5Mi0uMjEuMzU2LS4yMDIuNzY3LS4xMzYgMS4xNDYuMDE2LjM1Mi4xNDQuNjE4LjQwOCAxLjAwMS43ODIuMzkxLjQ1MS40NjIuNTc2LjY4NS45MTQuMTc2LjI2NS4zMzYuNTM3LjQ0NS44NDguMDY3LjE5NS0uMDE5LjM1NC0uMjUuNDUyeiIgZmlsbD0iIzAwMCI+PC9wYXRoPjwvc3ZnPg=="],["codex","data:image/svg+xml;base64,PHN2ZyBoZWlnaHQ9IjFlbSIgc3R5bGU9ImZsZXg6bm9uZTtsaW5lLWhlaWdodDoxIiB2aWV3Qm94PSIwIDAgMjQgMjQiIHdpZHRoPSIxZW0iIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHRpdGxlPkNvZGV4PC90aXRsZT48cGF0aCBkPSJNMTkuNTAzIDBINC40OTZBNC40OTYgNC40OTYgMCAwMDAgNC40OTZ2MTUuMDA3QTQuNDk2IDQuNDk2IDAgMDA0LjQ5NiAyNGgxNS4wMDdBNC40OTYgNC40OTYgMCAwMDI0IDE5LjUwM1Y0LjQ5NkE0LjQ5NiA0LjQ5NiAwIDAwMTkuNTAzIDB6IiBmaWxsPSIjZmZmIj48L3BhdGg+PHBhdGggZD0iTTkuMDY0IDMuMzQ0YTQuNTc4IDQuNTc4IDAgMDEyLjI4NS0uMzEyYzEgLjExNSAxLjg5MS41NCAyLjY3MyAxLjI3NS4wMS4wMS4wMjQuMDE3LjAzNy4wMjFhLjA5LjA5IDAgMDAuMDQzIDAgNC41NSA0LjU1IDAgMDEzLjA0Ni4yNzVsLjA0Ny4wMjIuMTE2LjA1N2E0LjU4MSA0LjU4MSAwIDAxMi4xODggMi4zOTljLjIwOS41MS4zMTMgMS4wNDEuMzE1IDEuNTk1YTQuMjQgNC4yNCAwIDAxLS4xMzQgMS4yMjMuMTIzLjEyMyAwIDAwLjAzLjExNWMuNTk0LjYwNy45ODggMS4zMyAxLjE4MyAyLjE3LjI4OSAxLjQyNS0uMDA3IDIuNzEtLjg4NyAzLjg1NGwtLjEzNi4xNjZhNC41NDggNC41NDggMCAwMS0yLjIwMSAxLjM4OC4xMjMuMTIzIDAgMDAtLjA4MS4wNzZjLS4xOTEuNTUxLS4zODMgMS4wMjMtLjc0IDEuNDk0LS45IDEuMTg3LTIuMjIyIDEuODQ2LTMuNzExIDEuODM4LTEuMTg3LS4wMDYtMi4yMzktLjQ0LTMuMTU3LTEuMzAyYS4xMDcuMTA3IDAgMDAtLjEwNS0uMDI0Yy0uMzg4LjEyNS0uNzguMTQzLTEuMjA0LjEzOGE0LjQ0MSA0LjQ0MSAwIDAxLTEuOTQ1LS40NjYgNC41NDQgNC41NDQgMCAwMS0xLjYxLTEuMzM1Yy0uMTUyLS4yMDItLjMwMy0uMzkyLS40MTQtLjYxN2E1LjgxIDUuODEgMCAwMS0uMzctLjk2MSA0LjU4MiA0LjU4MiAwIDAxLS4wMTQtMi4yOTguMTI0LjEyNCAwIDAwLjAwNi0uMDU2LjA4NS4wODUgMCAwMC0uMDI3LS4wNDggNC40NjcgNC40NjcgMCAwMS0xLjAzNC0xLjY1MSAzLjg5NiAzLjg5NiAwIDAxLS4yNTEtMS4xOTIgNS4xODkgNS4xODkgMCAwMS4xNDEtMS42Yy4zMzctMS4xMTIuOTgyLTEuOTg1IDEuOTMzLTIuNjE4LjIxMi0uMTQxLjQxMy0uMjUxLjYwMS0uMzMuMjE1LS4wODkuNDMtLjE2NC42NDYtLjIyN2EuMDk4LjA5OCAwIDAwLjA2NS0uMDY2IDQuNTEgNC41MSAwIDAxLjgyOS0xLjYxNSA0LjUzNSA0LjUzNSAwIDAxMS44MzctMS4zODh6bTMuNDgyIDEwLjU2NWEuNjM3LjYzNyAwIDAwMCAxLjI3MmgzLjYzNmEuNjM3LjYzNyAwIDEwMC0xLjI3MmgtMy42MzZ6TTguNDYyIDkuMjNhLjYzNy42MzcgMCAwMC0xLjEwNi42MzFsMS4yNzIgMi4yMjQtMS4yNjYgMi4xMzZhLjYzNi42MzYgMCAxMDEuMDk1LjY0OWwxLjQ1NC0yLjQ1NWEuNjM2LjYzNiAwIDAwLjAwNS0uNjRMOC40NjIgOS4yM3oiIGZpbGw9InVybCgjbG9iZS1pY29ucy1jb2RleC1fUl8wXykiPjwvcGF0aD48ZGVmcz48bGluZWFyR3JhZGllbnQgZ3JhZGllbnRVbml0cz0idXNlclNwYWNlT25Vc2UiIGlkPSJsb2JlLWljb25zLWNvZGV4LV9SXzBfIiB4MT0iMTIiIHgyPSIxMiIgeTE9IjMiIHkyPSIyMSI+PHN0b3Agc3RvcC1jb2xvcj0iI0IxQTdGRiI+PC9zdG9wPjxzdG9wIG9mZnNldD0iLjUiIHN0b3AtY29sb3I9IiM3QTlERkYiPjwvc3RvcD48c3RvcCBvZmZzZXQ9IjEiIHN0b3AtY29sb3I9IiMzOTQxRkYiPjwvc3RvcD48L2xpbmVhckdyYWRpZW50PjwvZGVmcz48L3N2Zz4="],["claude-code","data:image/svg+xml;base64,PHN2ZyBoZWlnaHQ9IjFlbSIgc3R5bGU9ImZsZXg6bm9uZTtsaW5lLWhlaWdodDoxIiB2aWV3Qm94PSIwIDAgMjQgMjQiIHdpZHRoPSIxZW0iIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHRpdGxlPkNsYXVkZSBDb2RlPC90aXRsZT48cGF0aCBjbGlwLXJ1bGU9ImV2ZW5vZGQiIGQ9Ik0yMC45OTggMTAuOTQ5SDI0djMuMTAyaC0zdjMuMDI4aC0xLjQ4N1YyMEgxOHYtMi45MjFoLTEuNDg3VjIwSDE1di0yLjkyMUg5VjIwSDcuNDg4di0yLjkyMUg2VjIwSDQuNDg3di0yLjkyMUgzVjE0LjA1SDBWMTAuOTVoM1Y1aDE3Ljk5OHY1Ljk0OXpNNiAxMC45NDloMS40ODhWOC4xMDJINnYyLjg0N3ptMTAuNTEgMEgxOFY4LjEwMmgtMS40OXYyLjg0N3oiIGZpbGw9IiNEOTc3NTciIGZpbGwtcnVsZT0iZXZlbm9kZCI+PC9wYXRoPjwvc3ZnPg=="],["antigravity","data:image/svg+xml;base64,PHN2ZyBoZWlnaHQ9IjFlbSIgc3R5bGU9ImZsZXg6bm9uZTtsaW5lLWhlaWdodDoxIiB2aWV3Qm94PSIwIDAgMjQgMjQiIHdpZHRoPSIxZW0iIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHRpdGxlPkFudGlncmF2aXR5PC90aXRsZT48bWFzayBoZWlnaHQ9IjIzIiBpZD0ibG9iZS1pY29ucy1hbnRpZ3Jhdml0eS0wLV9SXzBfIiBtYXNrVW5pdHM9InVzZXJTcGFjZU9uVXNlIiB3aWR0aD0iMjQiIHg9IjAiIHk9IjEiPjxwYXRoIGQ9Ik0yMS43NTEgMjIuNjA3YzEuMzQgMS4wMDUgMy4zNS4zMzUgMS41MDgtMS41MDhDMTcuNzMgMTUuNzQgMTguOTA0IDEgMTIuMDM3IDEgNS4xNyAxIDYuMzQyIDE1Ljc0LjgxNSAyMS4xYy0yLjAxIDIuMDA5LjE2NyAyLjUxMSAxLjUwNyAxLjUwNiA1LjE5Mi0zLjUxNyA0Ljg1Ny05LjcxNCA5LjcxNS05LjcxNCA0Ljg1NyAwIDQuNTIyIDYuMTk3IDkuNzE0IDkuNzE1eiIgZmlsbD0iI2ZmZiI+PC9wYXRoPjwvbWFzaz48ZyBtYXNrPSJ1cmwoI2xvYmUtaWNvbnMtYW50aWdyYXZpdHktMC1fUl8wXykiPjxnIGZpbHRlcj0idXJsKCNsb2JlLWljb25zLWFudGlncmF2aXR5LTEtX1JfMF8pIj48cGF0aCBkPSJNLTEuMDE4LTMuOTkyYy0uNDA4IDMuNTkxIDIuNjg2IDYuODkgNi45MSA3LjM3IDQuMjI1LjQ4IDcuOTgtMi4wNDMgOC4zODctNS42MzMuNDA4LTMuNTktMi42ODYtNi44OS02LjkxLTcuMzctNC4yMjUtLjQ3OS03Ljk4IDIuMDQzLTguMzg3IDUuNjMzeiIgZmlsbD0iI0ZGRTQzMiI+PC9wYXRoPjwvZz48ZyBmaWx0ZXI9InVybCgjbG9iZS1pY29ucy1hbnRpZ3Jhdml0eS0yLV9SXzBfKSI+PHBhdGggZD0iTTE1LjI2OSA3Ljc0N2MxLjA1OCA0LjU1NyA1LjY5MSA3LjM3NCAxMC4zNDggNi4yOTMgNC42NTctMS4wODIgNy41NzUtNS42NTMgNi41MTYtMTAuMjEtMS4wNTgtNC41NTYtNS42OTEtNy4zNzQtMTAuMzQ4LTYuMjkyLTQuNjU3IDEuMDgyLTcuNTc1IDUuNjUzLTYuNTE2IDEwLjIxeiIgZmlsbD0iI0ZDNDEzRCI+PC9wYXRoPjwvZz48ZyBmaWx0ZXI9InVybCgjbG9iZS1pY29ucy1hbnRpZ3Jhdml0eS0zLV9SXzBfKSI+PHBhdGggZD0iTS0xMi40NDMgMTAuODA0YzEuMzM4IDQuNzAzIDcuMzYgNy4xMSAxMy40NTMgNS4zNzggNi4wOTItMS43MzMgOS45NDctNi45NSA4LjYxLTExLjY1MkM4LjI4Mi0uMTczIDIuMjYtMi41OC0zLjgzMy0uODQ4LTkuOTI1Ljg4NC0xMy43OCA2LjEtMTIuNDQzIDEwLjgwNHoiIGZpbGw9IiMwMEI5NUMiPjwvcGF0aD48L2c+PGcgZmlsdGVyPSJ1cmwoI2xvYmUtaWNvbnMtYW50aWdyYXZpdHktNC1fUl8wXykiPjxwYXRoIGQ9Ik0tMTIuNDQzIDEwLjgwNGMxLjMzOCA0LjcwMyA3LjM2IDcuMTEgMTMuNDUzIDUuMzc4IDYuMDkyLTEuNzMzIDkuOTQ3LTYuOTUgOC42MS0xMS42NTJDOC4yODItLjE3MyAyLjI2LTIuNTgtMy44MzMtLjg0OC05LjkyNS44ODQtMTMuNzggNi4xLTEyLjQ0MyAxMC44MDR6IiBmaWxsPSIjMDBCOTVDIj48L3BhdGg+PC9nPjxnIGZpbHRlcj0idXJsKCNsb2JlLWljb25zLWFudGlncmF2aXR5LTUtX1JfMF8pIj48cGF0aCBkPSJNLTcuNjA4IDE0LjcwM2MzLjM1MiAzLjQyNCA5LjEyNiAzLjIwOCAxMi44OTYtLjQ4MyAzLjc3LTMuNjkgNC4xMDgtOS40NTkuNzU2LTEyLjg4M0MyLjY5LTIuMDg3LTMuMDgzLTEuODcxLTYuODUzIDEuODJjLTMuNzcgMy42OS00LjEwOCA5LjQ1OC0uNzU1IDEyLjg4M3oiIGZpbGw9IiMwMEI5NUMiPjwvcGF0aD48L2c+PGcgZmlsdGVyPSJ1cmwoI2xvYmUtaWNvbnMtYW50aWdyYXZpdHktNi1fUl8wXykiPjxwYXRoIGQ9Ik05LjkzMiAyNy42MTdjMS4wNCA0LjQ4MiA1LjM4NCA3LjMwMyA5LjcgNi4zIDQuMzE2LTEuMDAyIDYuOTcxLTUuNDQ4IDUuOTMtOS45My0xLjA0LTQuNDgzLTUuMzg0LTcuMzA0LTkuNy02LjMwMS00LjMxNiAxLjAwMi02Ljk3MSA1LjQ0OC01LjkzIDkuOTN6IiBmaWxsPSIjMzE4NkZGIj48L3BhdGg+PC9nPjxnIGZpbHRlcj0idXJsKCNsb2JlLWljb25zLWFudGlncmF2aXR5LTctX1JfMF8pIj48cGF0aCBkPSJNMi41NzItOC4xODVDLjM5Mi0zLjMyOSAyLjc3OCAyLjQ3MiA3LjkgNC43NzFjNS4xMjIgMi4zIDExLjA0Mi4yMjcgMTMuMjIyLTQuNjMgMi4xOC00Ljg1NS0uMjA1LTEwLjY1Ni01LjMyNy0xMi45NTUtNS4xMjItMi4zLTExLjA0Mi0uMjI3LTEzLjIyMiA0LjYzeiIgZmlsbD0iI0ZCQkMwNCI+PC9wYXRoPjwvZz48ZyBmaWx0ZXI9InVybCgjbG9iZS1pY29ucy1hbnRpZ3Jhdml0eS04LV9SXzBfKSI+PHBhdGggZD0iTS0zLjI2NyAzOC42ODZjLTUuMjc3LTIuMDcyIDMuNzQyLTE5LjExNyA1Ljk4NC0yNC44MyAyLjI0My01LjcxMiA4LjM0LTguNjY0IDEzLjYxNi02LjU5MiA1LjI3OCAyLjA3MSAxMS41MzMgMTMuNDgyIDkuMjkgMTkuMTk1LTIuMjQyIDUuNzEzLTIzLjYxMyAxNC4yOTgtMjguODkgMTIuMjI3eiIgZmlsbD0iIzMxODZGRiI+PC9wYXRoPjwvZz48ZyBmaWx0ZXI9InVybCgjbG9iZS1pY29ucy1hbnRpZ3Jhdml0eS05LV9SXzBfKSI+PHBhdGggZD0iTTI4LjcxIDE3LjQ3MWMtMS40MTMgMS42NDktNS4xLjgwOC04LjIzNi0xLjg3OC0zLjEzNS0yLjY4Ny00LjUzMS02LjIwMS0zLjExOC03Ljg1IDEuNDEyLTEuNjQ5IDUuMS0uODA4IDguMjM1IDEuODc4czQuNTMyIDYuMiAzLjExOSA3Ljg1eiIgZmlsbD0iIzc0OUJGRiI+PC9wYXRoPjwvZz48ZyBmaWx0ZXI9InVybCgjbG9iZS1pY29ucy1hbnRpZ3Jhdml0eS0xMC1fUl8wXykiPjxwYXRoIGQ9Ik0xOC4xNjMgOS4wNzdjNS44MSAzLjkzIDEyLjUwMiA0LjE5IDE0Ljk0Ni41NzcgMi40NDMtMy42MTItLjI4Ny05LjcyNy02LjA5OC0xMy42NTgtNS44MS0zLjkzMS0xMi41MDItNC4xOS0xNC45NDYtLjU3Ny0yLjQ0MyAzLjYxMi4yODcgOS43MjcgNi4wOTggMTMuNjU4eiIgZmlsbD0iI0ZDNDEzRCI+PC9wYXRoPjwvZz48ZyBmaWx0ZXI9InVybCgjbG9iZS1pY29ucy1hbnRpZ3Jhdml0eS0xMS1fUl8wXykiPjxwYXRoIGQ9Ik0tLjkxNSAyLjY4NGMtMS40NCAzLjQ3My0uOTcgNi45NjcgMS4wNSA3LjgwNCAyLjAyLjgzNyA0LjgyNC0xLjMgNi4yNjQtNC43NzIgMS40NC0zLjQ3My45Ny02Ljk2Ny0xLjA1LTcuODA0LTIuMDItLjgzNy00LjgyNCAxLjMtNi4yNjQgNC43NzJ6IiBmaWxsPSIjRkZFRTQ4Ij48L3BhdGg+PC9nPjwvZz48ZGVmcz48ZmlsdGVyIGNvbG9yLWludGVycG9sYXRpb24tZmlsdGVycz0ic1JHQiIgZmlsdGVyVW5pdHM9InVzZXJTcGFjZU9uVXNlIiBoZWlnaHQ9IjE3LjU4NyIgaWQ9ImxvYmUtaWNvbnMtYW50aWdyYXZpdHktMS1fUl8wXyIgd2lkdGg9IjE5LjgzOCIgeD0iLTMuMjg4IiB5PSItMTEuOTE3Ij48ZmVGbG9vZCBmbG9vZC1vcGFjaXR5PSIwIiByZXN1bHQ9IkJhY2tncm91bmRJbWFnZUZpeCI+PC9mZUZsb29kPjxmZUJsZW5kIGluPSJTb3VyY2VHcmFwaGljIiBpbjI9IkJhY2tncm91bmRJbWFnZUZpeCIgcmVzdWx0PSJzaGFwZSI+PC9mZUJsZW5kPjxmZUdhdXNzaWFuQmx1ciByZXN1bHQ9ImVmZmVjdDFfZm9yZWdyb3VuZEJsdXJfOTc3XzExNSIgc3RkRGV2aWF0aW9uPSIxLjExNyI+PC9mZUdhdXNzaWFuQmx1cj48L2ZpbHRlcj48ZmlsdGVyIGNvbG9yLWludGVycG9sYXRpb24tZmlsdGVycz0ic1JHQiIgZmlsdGVyVW5pdHM9InVzZXJTcGFjZU9uVXNlIiBoZWlnaHQ9IjM4LjU2NSIgaWQ9ImxvYmUtaWNvbnMtYW50aWdyYXZpdHktMi1fUl8wXyIgd2lkdGg9IjM4LjkiIHg9IjQuMjUxIiB5PSItMTMuNDkzIj48ZmVGbG9vZCBmbG9vZC1vcGFjaXR5PSIwIiByZXN1bHQ9IkJhY2tncm91bmRJbWFnZUZpeCI+PC9mZUZsb29kPjxmZUJsZW5kIGluPSJTb3VyY2VHcmFwaGljIiBpbjI9IkJhY2tncm91bmRJbWFnZUZpeCIgcmVzdWx0PSJzaGFwZSI+PC9mZUJsZW5kPjxmZUdhdXNzaWFuQmx1ciByZXN1bHQ9ImVmZmVjdDFfZm9yZWdyb3VuZEJsdXJfOTc3XzExNSIgc3RkRGV2aWF0aW9uPSI1LjQiPjwvZmVHYXVzc2lhbkJsdXI+PC9maWx0ZXI+PGZpbHRlciBjb2xvci1pbnRlcnBvbGF0aW9uLWZpbHRlcnM9InNSR0IiIGZpbHRlclVuaXRzPSJ1c2VyU3BhY2VPblVzZSIgaGVpZ2h0PSIzNi41MTciIGlkPSJsb2JlLWljb25zLWFudGlncmF2aXR5LTMtX1JfMF8iIHdpZHRoPSI0MC45NTUiIHg9Ii0yMS44ODkiIHk9Ii0xMC41OTIiPjxmZUZsb29kIGZsb29kLW9wYWNpdHk9IjAiIHJlc3VsdD0iQmFja2dyb3VuZEltYWdlRml4Ij48L2ZlRmxvb2Q+PGZlQmxlbmQgaW49IlNvdXJjZUdyYXBoaWMiIGluMj0iQmFja2dyb3VuZEltYWdlRml4IiByZXN1bHQ9InNoYXBlIj48L2ZlQmxlbmQ+PGZlR2F1c3NpYW5CbHVyIHJlc3VsdD0iZWZmZWN0MV9mb3JlZ3JvdW5kQmx1cl85NzdfMTE1IiBzdGREZXZpYXRpb249IjQuNTkxIj48L2ZlR2F1c3NpYW5CbHVyPjwvZmlsdGVyPjxmaWx0ZXIgY29sb3ItaW50ZXJwb2xhdGlvbi1maWx0ZXJzPSJzUkdCIiBmaWx0ZXJVbml0cz0idXNlclNwYWNlT25Vc2UiIGhlaWdodD0iMzYuNTE3IiBpZD0ibG9iZS1pY29ucy1hbnRpZ3Jhdml0eS00LV9SXzBfIiB3aWR0aD0iNDAuOTU1IiB4PSItMjEuODg5IiB5PSItMTAuNTkyIj48ZmVGbG9vZCBmbG9vZC1vcGFjaXR5PSIwIiByZXN1bHQ9IkJhY2tncm91bmRJbWFnZUZpeCI+PC9mZUZsb29kPjxmZUJsZW5kIGluPSJTb3VyY2VHcmFwaGljIiBpbjI9IkJhY2tncm91bmRJbWFnZUZpeCIgcmVzdWx0PSJzaGFwZSI+PC9mZUJsZW5kPjxmZUdhdXNzaWFuQmx1ciByZXN1bHQ9ImVmZmVjdDFfZm9yZWdyb3VuZEJsdXJfOTc3XzExNSIgc3RkRGV2aWF0aW9uPSI0LjU5MSI+PC9mZUdhdXNzaWFuQmx1cj48L2ZpbHRlcj48ZmlsdGVyIGNvbG9yLWludGVycG9sYXRpb24tZmlsdGVycz0ic1JHQiIgZmlsdGVyVW5pdHM9InVzZXJTcGFjZU9uVXNlIiBoZWlnaHQ9IjM2LjU5NSIgaWQ9ImxvYmUtaWNvbnMtYW50aWdyYXZpdHktNS1fUl8wXyIgd2lkdGg9IjM2LjYzMiIgeD0iLTE5LjA5OSIgeT0iLTEwLjI3OCI+PGZlRmxvb2QgZmxvb2Qtb3BhY2l0eT0iMCIgcmVzdWx0PSJCYWNrZ3JvdW5kSW1hZ2VGaXgiPjwvZmVGbG9vZD48ZmVCbGVuZCBpbj0iU291cmNlR3JhcGhpYyIgaW4yPSJCYWNrZ3JvdW5kSW1hZ2VGaXgiIHJlc3VsdD0ic2hhcGUiPjwvZmVCbGVuZD48ZmVHYXVzc2lhbkJsdXIgcmVzdWx0PSJlZmZlY3QxX2ZvcmVncm91bmRCbHVyXzk3N18xMTUiIHN0ZERldmlhdGlvbj0iNC41OTEiPjwvZmVHYXVzc2lhbkJsdXI+PC9maWx0ZXI+PGZpbHRlciBjb2xvci1pbnRlcnBvbGF0aW9uLWZpbHRlcnM9InNSR0IiIGZpbHRlclVuaXRzPSJ1c2VyU3BhY2VPblVzZSIgaGVpZ2h0PSIzNC4wODciIGlkPSJsb2JlLWljb25zLWFudGlncmF2aXR5LTYtX1JfMF8iIHdpZHRoPSIzMy41MzMiIHg9Ii45ODEiIHk9IjguNzU4Ij48ZmVGbG9vZCBmbG9vZC1vcGFjaXR5PSIwIiByZXN1bHQ9IkJhY2tncm91bmRJbWFnZUZpeCI+PC9mZUZsb29kPjxmZUJsZW5kIGluPSJTb3VyY2VHcmFwaGljIiBpbjI9IkJhY2tncm91bmRJbWFnZUZpeCIgcmVzdWx0PSJzaGFwZSI+PC9mZUJsZW5kPjxmZUdhdXNzaWFuQmx1ciByZXN1bHQ9ImVmZmVjdDFfZm9yZWdyb3VuZEJsdXJfOTc3XzExNSIgc3RkRGV2aWF0aW9uPSI0LjM2MyI+PC9mZUdhdXNzaWFuQmx1cj48L2ZpbHRlcj48ZmlsdGVyIGNvbG9yLWludGVycG9sYXRpb24tZmlsdGVycz0ic1JHQiIgZmlsdGVyVW5pdHM9InVzZXJTcGFjZU9uVXNlIiBoZWlnaHQ9IjM1LjI3NiIgaWQ9ImxvYmUtaWNvbnMtYW50aWdyYXZpdHktNy1fUl8wXyIgd2lkdGg9IjM1Ljk3OCIgeD0iLTYuMTQzIiB5PSItMjEuNjU5Ij48ZmVGbG9vZCBmbG9vZC1vcGFjaXR5PSIwIiByZXN1bHQ9IkJhY2tncm91bmRJbWFnZUZpeCI+PC9mZUZsb29kPjxmZUJsZW5kIGluPSJTb3VyY2VHcmFwaGljIiBpbjI9IkJhY2tncm91bmRJbWFnZUZpeCIgcmVzdWx0PSJzaGFwZSI+PC9mZUJsZW5kPjxmZUdhdXNzaWFuQmx1ciByZXN1bHQ9ImVmZmVjdDFfZm9yZWdyb3VuZEJsdXJfOTc3XzExNSIgc3RkRGV2aWF0aW9uPSIzLjk1NCI+PC9mZUdhdXNzaWFuQmx1cj48L2ZpbHRlcj48ZmlsdGVyIGNvbG9yLWludGVycG9sYXRpb24tZmlsdGVycz0ic1JHQiIgZmlsdGVyVW5pdHM9InVzZXJTcGFjZU9uVXNlIiBoZWlnaHQ9IjQ2LjUyMyIgaWQ9ImxvYmUtaWNvbnMtYW50aWdyYXZpdHktOC1fUl8wXyIgd2lkdGg9IjQ1LjExNCIgeD0iLTExLjk2IiB5PSItLjQ2Ij48ZmVGbG9vZCBmbG9vZC1vcGFjaXR5PSIwIiByZXN1bHQ9IkJhY2tncm91bmRJbWFnZUZpeCI+PC9mZUZsb29kPjxmZUJsZW5kIGluPSJTb3VyY2VHcmFwaGljIiBpbjI9IkJhY2tncm91bmRJbWFnZUZpeCIgcmVzdWx0PSJzaGFwZSI+PC9mZUJsZW5kPjxmZUdhdXNzaWFuQmx1ciByZXN1bHQ9ImVmZmVjdDFfZm9yZWdyb3VuZEJsdXJfOTc3XzExNSIgc3RkRGV2aWF0aW9uPSIzLjUzMSI+PC9mZUdhdXNzaWFuQmx1cj48L2ZpbHRlcj48ZmlsdGVyIGNvbG9yLWludGVycG9sYXRpb24tZmlsdGVycz0ic1JHQiIgZmlsdGVyVW5pdHM9InVzZXJTcGFjZU9uVXNlIiBoZWlnaHQ9IjI0LjA1NCIgaWQ9ImxvYmUtaWNvbnMtYW50aWdyYXZpdHktOS1fUl8wXyIgd2lkdGg9IjI1LjA5NCIgeD0iMTAuNDg1IiB5PSIuNTgiPjxmZUZsb29kIGZsb29kLW9wYWNpdHk9IjAiIHJlc3VsdD0iQmFja2dyb3VuZEltYWdlRml4Ij48L2ZlRmxvb2Q+PGZlQmxlbmQgaW49IlNvdXJjZUdyYXBoaWMiIGluMj0iQmFja2dyb3VuZEltYWdlRml4IiByZXN1bHQ9InNoYXBlIj48L2ZlQmxlbmQ+PGZlR2F1c3NpYW5CbHVyIHJlc3VsdD0iZWZmZWN0MV9mb3JlZ3JvdW5kQmx1cl85NzdfMTE1IiBzdGREZXZpYXRpb249IjMuMTU5Ij48L2ZlR2F1c3NpYW5CbHVyPjwvZmlsdGVyPjxmaWx0ZXIgY29sb3ItaW50ZXJwb2xhdGlvbi1maWx0ZXJzPSJzUkdCIiBmaWx0ZXJVbml0cz0idXNlclNwYWNlT25Vc2UiIGhlaWdodD0iMzAuMDA3IiBpZD0ibG9iZS1pY29ucy1hbnRpZ3Jhdml0eS0xMC1fUl8wXyIgd2lkdGg9IjMzLjUwOCIgeD0iNS44MzMiIHk9Ii0xMi40NjciPjxmZUZsb29kIGZsb29kLW9wYWNpdHk9IjAiIHJlc3VsdD0iQmFja2dyb3VuZEltYWdlRml4Ij48L2ZlRmxvb2Q+PGZlQmxlbmQgaW49IlNvdXJjZUdyYXBoaWMiIGluMj0iQmFja2dyb3VuZEltYWdlRml4IiByZXN1bHQ9InNoYXBlIj48L2ZlQmxlbmQ+PGZlR2F1c3NpYW5CbHVyIHJlc3VsdD0iZWZmZWN0MV9mb3JlZ3JvdW5kQmx1cl85NzdfMTE1IiBzdGREZXZpYXRpb249IjIuNjY5Ij48L2ZlR2F1c3NpYW5CbHVyPjwvZmlsdGVyPjxmaWx0ZXIgY29sb3ItaW50ZXJwb2xhdGlvbi1maWx0ZXJzPSJzUkdCIiBmaWx0ZXJVbml0cz0idXNlclNwYWNlT25Vc2UiIGhlaWdodD0iMjYuMTUxIiBpZD0ibG9iZS1pY29ucy1hbnRpZ3Jhdml0eS0xMS1fUl8wXyIgd2lkdGg9IjIyLjE5NCIgeD0iLTguMzU1IiB5PSItOC44NzYiPjxmZUZsb29kIGZsb29kLW9wYWNpdHk9IjAiIHJlc3VsdD0iQmFja2dyb3VuZEltYWdlRml4Ij48L2ZlRmxvb2Q+PGZlQmxlbmQgaW49IlNvdXJjZUdyYXBoaWMiIGluMj0iQmFja2dyb3VuZEltYWdlRml4IiByZXN1bHQ9InNoYXBlIj48L2ZlQmxlbmQ+PGZlR2F1c3NpYW5CbHVyIHJlc3VsdD0iZWZmZWN0MV9mb3JlZ3JvdW5kQmx1cl85NzdfMTE1IiBzdGREZXZpYXRpb249IjMuMzAzIj48L2ZlR2F1c3NpYW5CbHVyPjwvZmlsdGVyPjwvZGVmcz48L3N2Zz4="],["pi","data:image/svg+xml;base64,PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiPz4KPHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjE2NS4yOSAxNjUuMjkgNDY5LjQzIDQ2OS40MyI+CiAgPHBhdGggZmlsbD0iI0YwOTA4MiIgZD0iTTE2NS4yOSAxNjUuMjlINTE3LjM2VjQwMEg0MDBWMjgyLjY1SDE2NS4yOVoiLz4KICA8cGF0aCBmaWxsPSIjNEQ5QUJGIiBkPSJNMTY1LjI5IDI4Mi42NUgyODIuNjVWNDAwSDQwMFY1MTcuMzZIMjgyLjY1VjYzNC43MkgxNjUuMjlaIi8+CiAgPHBhdGggZmlsbD0iI0YxQkU1OCIgZD0iTTUxNy4zNiA0MDBINjM0LjcyVjYzNC43Mkg1MTcuMzZaIi8+Cjwvc3ZnPgo="],["kimi-code","data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjQiIGhlaWdodD0iMjUiIHZpZXdCb3g9IjAgMCAyNCAyNSIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KICA8c3R5bGU+QG1lZGlhIChwcmVmZXJzLWNvbG9yLXNjaGVtZTogZGFyayl7LmxvZ29tYXJre2ZpbGw6I2ZmZn19PC9zdHlsZT4KICA8cGF0aCBkPSJNMjEuNzIwMiAwLjkzOTk0MUMyMi45NTAyIDAuOTM5OTQxIDIzLjk1MDIgMS45Mzk5NCAyMy45NTAyIDMuMTY5OTRDMjMuOTUwMiA0LjM5OTk0IDIyLjk1MDIgNS4zOTk5NCAyMS43MjAyIDUuMzk5OTRIMTkuNzUwMkMxOS42MDAyIDUuMzk5OTQgMTkuNDkwMiA1LjI3OTk0IDE5LjQ5MDIgNS4xMzk5NFYzLjE2OTk0QzE5LjQ5MDIgMS45Mzk5NCAyMC40OTAyIDAuOTM5OTQxIDIxLjcyMDIgMC45Mzk5NDFaIiBmaWxsPSIjMTc4M0ZGIi8+CiAgPHBhdGggZD0iTTkuMzkgMTMuOTUwMUwxNy44MiA1LjU5MDEyQzE3Ljk4IDUuNDMwMTIgMTcuODkgNS4xMjAxMiAxNy42OCA1LjEyMDEySDEzLjE0QzEzLjE0IDUuMTIwMTIgMTMuMDQgNS4xNDAxMiAxMyA1LjE4MDEyTDMuOTIgMTQuMTkwMUMzLjc4IDE0LjMzMDEgMy41NyAxNC4yMTAxIDMuNTcgMTMuOTgwMVY1LjM5MDEyQzMuNTcgNS4yNDAxMiAzLjQ3IDUuMTIwMTIgMy4zNSA1LjEyMDEySDAuMjE5OTk5QzAuMDk5OTk5MyA1LjEyMDEyIDAgNS4yNDAxMiAwIDUuMzkwMTJWMjMuOTIwMUMwIDI0LjA3MDEgMC4wOTk5OTkzIDI0LjE5MDEgMC4yMTk5OTkgMjQuMTkwMUgzLjM1QzMuNDcgMjQuMTkwMSAzLjU3IDI0LjA3MDEgMy41NyAyMy45MjAxVjIwLjE0MDFDMy41NyAyMC4wNjAxIDMuNiAxOS45ODAxIDMuNjUgMTkuOTMwMUw2LjQ3IDE3LjE0MDFDNi41NCAxNy4wNzAxIDYuNjMgMTcuMDYwMSA2LjcxIDE3LjExMDFMMTQuMjQgMjIuNjUwMUMxNS40NyAyMy40ODAxIDE2Ljg1IDIzLjk5MDEgMTguMjUgMjQuMTQwMUMxOC4zNyAyNC4xNTAxIDE4LjQ4IDI0LjAzMDEgMTguNDggMjMuODcwMVYyMC4zMTAxQzE4LjQ4IDIwLjE3MDEgMTguNCAyMC4wNjAxIDE4LjI5IDIwLjA1MDFDMTcuNDcgMTkuOTIwMSAxNi42NiAxOS42MDAxIDE1Ljk0IDE5LjExMDFMOS40MiAxNC4zOTAxQzkuMjggMTQuMzAwMSA5LjI3IDE0LjA3MDEgOS4zOSAxMy45NTAxWiIgY2xhc3M9ImxvZ29tYXJrIiBmaWxsPSIjMTIxMjEyIi8+Cjwvc3ZnPgo="],["minimax-code","data:image/png;base64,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"],["grok","data:image/svg+xml;base64,PHN2ZyBmaWxsPSIjMTY4NTc4IiBmaWxsLXJ1bGU9ImV2ZW5vZGQiIGhlaWdodD0iMWVtIiBzdHlsZT0iZmxleDpub25lO2xpbmUtaGVpZ2h0OjEiIHZpZXdCb3g9IjAgMCAyNCAyNCIgd2lkdGg9IjFlbSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48dGl0bGU+R3JvazwvdGl0bGU+PHBhdGggZD0iTTkuMjcgMTUuMjlsNy45NzgtNS44OTdjLjM5MS0uMjkuOTUtLjE3NyAxLjEzNy4yNzIuOTggMi4zNjkuNTQyIDUuMjE1LTEuNDEgNy4xNjktMS45NTEgMS45NTQtNC42NjcgMi4zODItNy4xNDkgMS40MDZsLTIuNzExIDEuMjU3YzMuODg5IDIuNjYxIDguNjExIDIuMDAzIDExLjU2Mi0uOTUzIDIuMzQxLTIuMzQ0IDMuMDY2LTUuNTM5IDIuMzg4LTguNDJsLjAwNi4wMDdjLS45ODMtNC4yMzIuMjQyLTUuOTI0IDIuNzUtOS4zODMuMDYtLjA4Mi4xMi0uMTY0LjE3OS0uMjQ4bC0zLjMwMSAzLjMwNXYtLjAxTDkuMjY3IDE1LjI5Mk03LjYyMyAxNi43MjNjLTIuNzkyLTIuNjctMi4zMS02LjgwMS4wNzEtOS4xODQgMS43NjEtMS43NjMgNC42NDctMi40ODMgNy4xNjYtMS40MjVsMi43MDUtMS4yNWE3LjgwOCA3LjgwOCAwIDAwLTEuODI5LTFBOC45NzUgOC45NzUgMCAwMDUuOTg0IDUuODNjLTIuNTMzIDIuNTM2LTMuMzMgNi40MzYtMS45NjIgOS43NjQgMS4wMjIgMi40ODctLjY1MyA0LjI0Ni0yLjM0IDYuMDIyLS41OTkuNjMtMS4xOTkgMS4yNTktMS42ODIgMS45MjVsNy42Mi02LjgxNSI+PC9wYXRoPjwvc3ZnPg=="]]);
/** 认项目用什么（自由蓝图 11-22）：项目就是一个文件夹，没有节点也是项目，所以拿文件夹的绝对路径认（`项目=`）；旧的会话号照旧走 `session=`。 */
const 图纸读取对象 = key => /^(?:\/|[A-Za-z]:[\\/]|\\\\)/.test(String(key || '')) ? { 项目: String(key) } : { session: String(key || '') };
/** 只合并同时发生的只读请求，不缓存完成结果；每个调用方独立取消。 */
function 创建图纸读取(fetcher) {
    const pending = new Map();
    return (session, { signal, fresh = false } = {}) => {
        if (signal?.aborted) return Promise.reject(new DOMException('读取已取消', 'AbortError'));
        const key = String(session || '');
        let item = !fresh && pending.get(key);
        if (!item) {
            const controller = new AbortController();
            item = { controller, users: new Set(), promise: null };
            item.promise = Promise.resolve().then(async () => {
                const response = await fetcher('/studio/api/history?' + new URLSearchParams({ ...图纸读取对象(key), 要: '树', 首屏: '1' }),
                    { credentials: 'same-origin', signal: controller.signal });
                if (!response.ok) throw new Error(译('图纸读取失败（HTTP {status}）', { status: response.status }));
                const data = await response.json();
                if (!data.ok) throw new Error(data.message || 译('图纸读取失败'));
                return data;
            });
            if (!fresh) pending.set(key, item);
            const clear = () => { if (pending.get(key) === item) pending.delete(key); };
            item.promise.then(clear, clear);
        }
        return new Promise((resolve, reject) => {
            const user = {}; item.users.add(user);
            const release = () => { signal?.removeEventListener('abort', abort); item.users.delete(user); };
            const abort = () => {
                release(); reject(new DOMException('读取已取消', 'AbortError'));
                if (!item.users.size) {
                    if (pending.get(key) === item) pending.delete(key);
                    item.controller.abort();
                }
            };
            signal?.addEventListener('abort', abort, { once: true });
            item.promise.then(data => { release(); resolve(data); }, error => { release(); reject(error); });
        });
    };
}

function 共用图纸读取(session, options) {
    const key = Symbol.for('blueprint.studio.tree-reads.v1');
    const read = window[key] || (window[key] = 创建图纸读取((...args) => fetch(...args)));
    return read(session, options);
}

// 复用 Studio 现有 SSE：hello 后先补发待回答，随后报告运行数，作为这批快照的结束。
function 创建问题投影() {
    let value = new Map(), replay = null;
    const listeners = new Set();
    const publish = () => { for (const listener of listeners) listener(); };
    return {
        getSnapshot: () => value,
        subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
        accept(frame) {
            if (frame.type === 'blueprint.hello') { replay = new Map(); return; }
            if (frame.type === 'blueprint.ask' && frame.kind === 'question' && frame.rpcId && frame.session && Array.isArray(frame.questions)) {
                replay?.set(frame.rpcId, frame);
                const old = value.get(frame.rpcId);
                if (old && JSON.stringify(old.questions) === JSON.stringify(frame.questions) && old.session === frame.session) return;
                value = new Map(value).set(frame.rpcId, frame); publish();
            } else if (frame.type === 'blueprint.ask_done') {
                replay?.delete(frame.rpcId);
                if (!value.has(frame.rpcId)) return;
                value = new Map(value); value.delete(frame.rpcId); publish();
            } else if (frame.type === 'blueprint.在跑变了' && replay) {
                // 重连期间保持旧卡与草稿，补发结束才移除已在别处处理的问题。
                const same = value.size === replay.size && [...value.keys()].every(key => replay.has(key));
                if (!same) { value = replay; publish(); }
                replay = null;
            }
        },
        dispose() { value = new Map(); replay = null; listeners.clear(); },
    };
}

// LIVE（11-28 用户：「这个 live 经常对不上，有没有比现在更简洁的方法，保证他更即时，更不会出错」）：
// 和卡片同一份数据——当前项目图上标「在做」的卡。图一推送就跟着变，不另外向后台要「此刻在跑什么」那张全表，
// 也就不会和卡片说得不一样（原来那张表要列全部会话、外部节点每说一句就重读一次、读到一半来新通知就作废，常卡在「—」）。
// 只管当前项目：别的项目在跑什么看首页那一列的绿点；Codex、Claude Code 和它们的队员都在图上，一样算。

/** 图上在做的卡（方案里还灰着的不算），照图上的先后。 */
function 在做的卡(nodes) {
  return (nodes || []).filter(node => node && !node.灰 && node.状态 === '在做');
}

/**
 * 工具条上的 LIVE 和点开的那一列。`nodes`：当前项目图上的卡；`open(node)` 点一行＝点那张卡（进它的对话）；
 * `stop(node)` 和卡上的停同一个动作；`busy(node)` 这张卡的开始／暂停还在办。
 */
function BlueprintRunningIndicator({ React, nodes, open: 打开, stop, busy = () => false }) {
  const h = React.createElement;
  use界面语言(React);
  const rows = 在做的卡(nodes);
  const [open, setOpen] = React.useState(false);
  const anchor = React.useRef(null), trigger = React.useRef(null), panelId = React.useId();
  React.useEffect(() => {
    if (!open) return;
    const dismiss = event => { if (!anchor.current?.contains(event.target)) setOpen(false); };
    const escape = event => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus();
    };
    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', dismiss, true);
      document.removeEventListener('keydown', escape, true);
    };
  }, [open]);
  const label = 译('这个项目正在做 {n} 个', { n: rows.length });
  const 名Of = node => [node.号, node.名字].filter(Boolean).join(' ');
  return h('div', { ref: anchor, className: 'bpc-running' },
    h('button', { ref: trigger, type: 'button', className: 'bpc-running-toggle',
      'data-active': rows.length ? '' : undefined, 'aria-label': label, title: label,
      'aria-expanded': open, 'aria-controls': panelId, onClick: () => setOpen(value => !value) },
      h('span', { className: 'bpc-running-mark', 'aria-hidden': true }, h('i'), h('i'), h('i')),
      h('span', { className: 'bpc-running-label' }, 'LIVE'), h('b', null, rows.length)),
    open ? h('section', { id: panelId, className: 'bpc-running-panel', 'aria-label': 译('当前运行详情') },
      h('header', null, h('b', null, 译('当前运行')), h('span', null, 译('这个项目'))),
      !rows.length ? h('p', { className: 'bpc-running-note' }, 译('没有正在运行的')) : null,
      h('div', { className: 'bpc-running-list' }, rows.map(node => {
        const 停着 = busy(node);
        return h('div', { key: node.node_id, className: 'bpc-running-row' },
          h('button', { type: 'button', className: 'bpc-running-main', title: 译('打开对应对话'), onClick: () => { setOpen(false); 打开?.(node); } },
            h('div', { className: 'bpc-running-row-head' }, h('b', { title: 名Of(node) }, 名Of(node)), h('span', null, 停着 ? 译('停止中') : 译('在做'))),
            h('div', { className: 'bpc-running-meta' },
              h('span', { className: 'bpc-running-kind' }, 节点叫法(node) || node.类型 || ''),  // 自定义节点写它那一类的名字（11-30）
              node.描述 ? h('p', { title: node.描述 }, node.描述) : null)),
          stop ? h('button', { type: 'button', className: 'bpc-running-stop', disabled: 停着,
            title: 译('停止'), 'aria-label': 译('停止 {name}', { name: 名Of(node) }),
            onClick: () => stop(node) }, h('i', { 'aria-hidden': true })) : null);
      }))) : null);
}

// 图纸（自由蓝图，11-22，设计稿 `草稿/驾驶舱/自由蓝图设计稿-2026-11-22.md` 二到五节）：
// 一张蓝图就是一张图，节点全部平级，只有"接在谁后面"。最上面一排是各个"第一个节点"（根），并排；每个节点后面接的节点排在它下面一排，
// 照"序"从左往右。线只表示位置和关系，不表示谁管谁。空图中间一个加号（画布画）；有根以后，根那一排最右边旁边再一个加号，加又一个根。
// 11-17 到 11-22 的组织图（Chief of Staff 小头、DEPARTMENTS 区、Platform 栏）搬进了 `回收站/驾驶舱-2026-11-22/`。
// 列缝：同一排两张卡之间；层距：上下两排之间（线在中间拐弯）；根缝：两棵树之间；加号边、加号缝：根那一排旁边那个加号。
const 台树规格 = { 列缝: 24, 层距: 56, 根缝: 56, 顶: 80, 左: 40, 加号边: 18, 加号缝: 12 };
const 柔和台树规格 = { ...台树规格, 列缝: 28, 层距: 64, 根缝: 64 };
const 工程台树规格 = { ...台树规格, 列缝: 18, 层距: 48, 根缝: 44 };

/** 四种节点类型（后台的键不变）。卡顶写的字（11-23 用户定的叫法）：普通＝agent，外置的照产品名；自定义节点（键是专家）11-30 起写它那一类的名字，`专家: 'expert'` 只在没有名字时兜底。 */
const 类型们 = ['普通', '专家', ...外部Agent们.map(项 => 项.类型)];
const 类型字 = { 普通: 'agent', 专家: 'expert', ...Object.fromEntries(外部Agent们.map(项 => [项.类型, 项.名])),
  antigravity: Agent按类型.antigravity.短名 };
/**
 * 一个节点的叫法，卡顶标签用（和内核 `节点叫法` 同一套）：agent、它那一类的名字（plan、Blender 建模……）、Codex、Claude Code。
 * plan 是系统自带的一张专家卡、叫法特殊；superagent（总管）11-23 晚撤了：用户「第一个节点本身就可以成为 superagent」，收件箱归最上面一排第一个节点（后台 `树.总管`）。
 */
// 11-30 用户：「图上卡顶的 expert 也改」「我觉得就是节点名字，类型的名字」——自定义节点卡顶只写它那一类的名字（Blender 建模），和 spark、plan 一样。
const 节点叫法 = n => n?.类型 === '专家' && n.大师 ? n.大师 : 类型字[n?.类型] ?? 类型字.普通;

const 串 = v => v == null || v === '' ? null : String(v);

/** 后台给的状态（段二 2.7 五个＋段五加回的「等节点」：它放的一件交给了第一个节点、还没回）折成渲染器的状态带：颜色、符号照原来那套。 */
const 状态带 = { 没开始: 'idle', 在做: 'run', 等你: 'ask', 等节点: 'wait', 停了: 'stop', 交了: 'done' };

/**
 * 后台给的树（接口 2.5：`{ 根们, 节点们: { 编号: { 编号, 类型, 名字, 描述, 上一层, 序, 下一层们, 状态, 会话, 大师 } } }`）
 * 折成渲染器认的样子：`{ project, roots, nodes: [{ node_id, 号, 种类: 'node', 类型, 名字, 描述, 上一层, 序, 下一层们, 会话, 大师, 状态, 带们 }] }`。
 * 已经是这个样子的（有 nodes 数组）原样补齐。状态只照后台给的那个字（没开始、在做、等你、等节点、停了、交了），界面不自己猜。
 * 每张卡只有一条带：会话、状态（照 `状态带` 折）、一行＝描述；`节点状态` 给渲染器写第二行右边的状态字。渲染器不自己按上下级画线，所以 children 清空、roots 是全部卡（先后照树），
 * 真的根们在 `根们`。不改原树。
 */
function 台树(tree) {
  if (!tree) return { project: '', roots: [], nodes: [] };
  // 已经折过的树再折一次：先拿掉上回画进去的方案节点，下面照 方案们 重画。
  // 上回照方案改成"待改"样子的真卡，换回原样；画成"待删"的去掉标记（方案取消了就恢复）。
  const 原们 = Array.isArray(tree.nodes) ? tree.nodes.filter(n => !n.方案).map(({ 待改, 改前, 待删, 待删根, ...n }) => 改前 ? { ...n, ...改前 } : n)
    : Object.values(tree.节点们 || {}).map(节 => ({ ...节, node_id: 串(节.编号), 号: 串(节.编号) }));
  // 等节点等的是谁：收件箱归的那个节点（后台 `树.总管`，最上面一排第一个）；卡上写「等 N1」。
  const 等谁 = 串(tree.总管?.编号);
  const nodes = 原们.map(节 => {
    const id = 串(节.node_id ?? 节.编号 ?? 节.号);
    const 会话 = 节.会话 ?? 节.带们?.find(b => b.会话)?.会话 ?? null;
    const 状态 = 状态带[节.状态] ? 节.状态 : '没开始';
    return { ...节, node_id: id, 号: 串(节.号 ?? 节.编号) || id, 种类: 'node', 类型: 类型们.includes(节.类型) ? 节.类型 : '普通',
      // 队员（11-27，节点自己开的子 agent，编号 N5.1）排在父节点自己的下一层后面，照开出来的先后（编号最后一段）；方案里的灰卡（100000 起）还在它们后面。
      名字: 节.名字 || '', 描述: 节.描述 || '', 上一层: 串(节.上一层), 序: 节.队员 ? 50000 + (Number(String(节.编号 ?? 节.号 ?? '').split('.').pop()) || 0) : Number(节.序) || 0, 会话, 大师: 节.大师 || 节.专家 || '',
      状态, 节点状态: 状态, ...(状态 === '等节点' ? { 等谁 } : {}), children: [], parent: null,
      带们: [{ 会话, 状态: 状态带[状态], 一行: 节.描述 || '', 二行: '' }] };
  });
  const 在 = new Set(nodes.map(n => n.node_id));
  // 待定的分工方案（段二，接口 2.4 的 方案们）：方案里的节点按接在的位置画成灰的，排在同一层真节点的后面。
  // 带 `改`（已有节点的编号）的一项是改那个节点（11-25）：不画新灰卡，那张真卡画成"待改"——虚线框，卡上写改完的名字、类型、简介；
  // 原来的放在 `改前`，再折一次时换回来。被改的那张不在图上就不画。
  const 号Of = new Map(nodes.map(n => [n.node_id, n]));
  for (const 案 of tree.方案们 || []) {
    const 号 = 串(案.号);
    for (const x of 案.节点们 || []) {
      const 它 = 串(x.改) && 号Of.get(串(x.改));
      if (!它 || 它.待改) continue;
      const 改前 = { 名字: 它.名字, 描述: 它.描述, 类型: 它.类型, 大师: 它.大师, 带们: 它.带们 };
      const 描述 = x.描述 ?? 它.描述;
      Object.assign(它, { 名字: x.名字 || 它.名字, 描述, 类型: 类型们.includes(x.类型) ? x.类型 : 它.类型, 大师: x.大师 || '',
        带们: 它.带们.map((b, i) => i ? b : { ...b, 一行: 描述 }), 待改: 号, 改前 });
    }
  }
  // 带 `删`（已有节点的编号）的一项是删那个节点（11-26 用户：「给节点删节点的接口」）：不画新灰卡；那张真卡连同接在它后面的整片画成"待删"，
  // 最上面那张记 `待删根`（卡上给「不删了」）。只加标记不改字，再折一次时去掉标记就是原样。不在图上就不画。
  for (const 案 of tree.方案们 || []) {
    const 号 = 串(案.号);
    for (const x of 案.节点们 || []) {
      const 它 = 串(x.删) && 号Of.get(串(x.删));
      if (!它) continue;
      for (const id of 连下面(nodes, 它.node_id)) { const n = 号Of.get(id); if (n && !n.待删) n.待删 = 号; }
      它.待删根 = true;
    }
  }
  for (const 案 of tree.方案们 || []) {
    const 号 = 串(案.号), 新们 = (案.节点们 || []).filter(x => !串(x.改) && !串(x.删)), 键们 = new Set(新们.map(x => 串(x.键)));
    // 新的一项接在方案里"改"的那一项（键）后面＝接在被改的那个节点后面。
    const 改到 = new Map((案.节点们 || []).filter(x => 串(x.改)).map(x => [串(x.键), 串(x.改)]));
    新们.forEach((x, i) => {
      const 接 = 改到.get(串(x.接在)) ?? 串(x.接在);
      const 上 = 接 && 键们.has(接) && !在.has(接) ? 方案节点号(号, 接) : 接 || 串(案.提的);
      const id = 方案节点号(号, x.键);
      // 11-26 用户：「我需要这个标号与节点高度固定」——方案一摆出来后台就给新建的每一项发好号（`编号`，确认时就用它建）；卡顶照真卡写 N15。旧方案没有号就空着。
      nodes.push({ node_id: id, 号: 串(x.编号) || '', 种类: 'node', 类型: 类型们.includes(x.类型) ? x.类型 : '普通', 名字: x.名字 || '', 描述: x.描述 || '',
        大师: x.大师 || '', 上一层: 上, 序: 100000 + i, 会话: null, 状态: '待定', 灰: true, 方案: 号, 键: 串(x.键),
        children: [], parent: null, 带们: [{ 会话: null, 状态: 'idle', 一行: x.描述 || '', 二行: '' }] });
      在.add(id);
    });
  }
  // 上一层不在图上（后台给错、删到一半）的当根画，不丢。
  for (const n of nodes) {
    if (n.上一层 && !在.has(n.上一层)) n.上一层 = null;
    n.类型显示 = Object.hasOwn(类型字, n.类型) ? 类型字[n.类型] : '';
    n.名字显示 = n.类型 === 'antigravity' && n.名字 === Agent按类型.antigravity.名 ? n.类型显示 : n.名字;
  }
  // 渲染器只顺着 roots 走、不按上下级画线（线由 排台树 给）：每张卡都当它的根，照树的先后（先根，再一层层往下）。
  const 序们 = 层次(nodes), 全 = [];
  const 走 = n => { 全.push(n.node_id); for (const k of 序们.下.get(n.node_id)) 走(k); };
  for (const r of 序们.根们) 走(r);
  return { ...tree, project: tree.project ?? '', 根们: 序们.根们.map(n => n.node_id), roots: 全, nodes };
}

/** 方案节点在图上的 id：`方案:<号>:<键>`。 */
const 方案节点号 = (号, 键) => `方案:${号}:${键}`;

/** 同一层的先后：后台给的「序」，一样就按编号（N2 < N10）。 */
const 先后 = (a, b) => (Number(a.序) || 0) - (Number(b.序) || 0)
  || String(a.号).localeCompare(String(b.号), 'en', { numeric: true });

/** 每个节点后面接的（照先后），和根们（照先后）。 */
function 层次(vis) {
  const 在 = new Set(vis.map(n => n.node_id));
  const 下 = new Map(vis.map(n => [n.node_id, []]));
  const 根们 = [];
  for (const n of vis) (n.上一层 && 在.has(n.上一层) ? 下.get(n.上一层) : 根们).push(n);
  for (const 们 of 下.values()) 们.sort(先后);
  根们.sort(先后);
  return { 根们, 下 };
}

/** 收起（11-28）：`收起们` 里的卡后面整棵不画（连后面的后面）；卡自己照旧。树的样子不变，只少几张。 */
function 收起树(树, 收起们) {
  if (!树 || !收起们?.size) return 树;
  const 藏 = new Set();
  for (const id of 收起们) for (const k of 连下面(树.nodes, id).slice(1)) 藏.add(k);
  if (!藏.size) return 树;
  return { ...树, nodes: 树.nodes.filter(n => !藏.has(n.node_id)), roots: (树.roots || []).filter(id => !藏.has(id)) };
}

/** 每张卡后面一共有几个（连后面的后面）：`Map(node_id → 几)`，没有后面的不记。 */
function 后面几个Of(nodes) {
  const { 下 } = 层次(nodes), 几 = new Map();
  const 数 = id => { let n = 0; for (const k of 下.get(id) || []) n += 1 + 数(k.node_id); if (n) 几.set(id, n); return n; };
  for (const n of nodes) if (!几.has(n.node_id)) 数(n.node_id);
  return 几;
}

/** 这个节点和它后面所有的（自己在最前）。 */
function 连下面(vis, id) {
  const { 下 } = 层次(vis), 们 = [];
  const 走 = x => { 们.push(x); for (const k of 下.get(x) || []) 走(k.node_id); };
  if (下.has(id)) 走(id);
  return 们;
}

/**
 * 摆图纸。两种排法（用户 11-22 晚要的「横向排列还是纵向排列」，工具条上一个钮切，`方向`）：
 * - 竖（默认）：根们在最上面一排并排，每棵树自上而下；父卡对着它下面那一排居中。同一深度的卡在同一排（排高取这一排最高的卡）。
 * - 横：根们在最左边一列竖着排，每棵树从左往右；父卡对着它右边那一列居中（11-14～11-21 组织图的走向）。
 * 下面用"深"（一层层往后长的方向）和"交"（同一层并排的方向）两根轴写，竖排时深＝y、交＝x，横排时反过来。
 * `尺` 给 `宽(n)`、`高(n)`。返回：
 * - `pos`、`w`、`h`、`界`（取景范围）、`线们`（直角线，在两层正中拐弯：竖排 `竖: true` 下边出上边进，横排右边出左边进）
 * - `根加号`：根那一排（列）最后一个旁边那个加号的位置 `{x, y}`；空图是 null（画布在中间画）
 * - `组加号们`：每个有后面节点的卡，它后面那一排（列）最后一个旁边也有一个加号，加同一层的又一个（11-24）：`[{ 上一层, x, y }]`；
 *   排版时给它留出地方（那一排后面多留一个加号的位置），不和下一棵树挤在一起
 * - `组们`：拖放用，每组是同一个上一层的那一排 `{上一层, 们: [id…], 深起, 深长, 交起, 交止}`（竖排另带 y、h、x0、x1）；根们也是一组（上一层 null）
 * - `方向`、`框们: []`（渲染器认得出这是宿主排的台树）
 */
function 排台树(vis, 尺, 规格 = 台树规格) {
  const 竖 = (规格.方向 || '竖') !== '横';
  const { 根缝, 顶, 左, 加号边, 加号缝 } = 规格;
  const 交缝 = 竖 ? 规格.列缝 : (规格.行缝 ?? 16), 层距 = 竖 ? 规格.层距 : (规格.横层距 ?? 72);
  const 交长 = n => 竖 ? 尺.宽(n) : 尺.高(n), 深长 = n => 竖 ? 尺.高(n) : 尺.宽(n);
  const 交原 = 竖 ? 左 : 顶, 深原 = 竖 ? 顶 : 左;
  const 落 = (深, 交) => 竖 ? { x: 交, y: 深 } : { x: 深, y: 交 };
  const pos = {}, 线们 = [], 组们 = [];
  const { 根们, 下 } = 层次(vis);
  const 深 = new Map();
  const 记深 = (n, d) => { 深.set(n.node_id, d); for (const k of 下.get(n.node_id)) 记深(k, d + 1); };
  for (const r of 根们) 记深(r, 0);
  // 每一层的厚：这一层最厚的卡；层起一路往后累。
  // `尺.本高(n)`（可选）：卡本身的高；`尺.高` 里多出来的是贴在卡下面的东西（第一个节点卡下面的收件箱）。竖排时同一层的卡按本身的高居中对齐、顶对得上，
  // 层厚照算上贴着的那一截，下一层让开。
  const 本深 = n => 竖 && 尺.本高 ? 尺.本高(n) : 深长(n);
  const 层厚 = [], 本厚 = [];
  for (const n of vis) { const d = 深.get(n.node_id) ?? 0; 层厚[d] = Math.max(层厚[d] || 0, 深长(n)); 本厚[d] = Math.max(本厚[d] || 0, 本深(n)); }
  const 层起 = []; let 累 = 深原;
  for (let d = 0; d < 层厚.length; d++) { 层起[d] = 累; 累 += (层厚[d] || 0) + 层距; }

  // 横排时交轴是高：第一个节点卡下面贴着收件箱，`尺.高` 算上了它。卡对着后面那一列居中要按卡本身的高，
  // 不然卡比后面的高出半截收件箱、线中间拐一下（11-25 用户：「不要有中间的断线」）；收件箱那一截照样在这棵树的地方里让开。
  const 本交 = n => !竖 && 尺.本高 ? 尺.本高(n) : 交长(n);
  /** 一棵树的轮廓：每一层（深度）上它在交轴上占的那一段 `[lo, hi]`，从这棵树的起点量。
   * 兄弟们挨个往后放，每一棵只和前面那些在同一层上真正占着的地方让开 交缝——不再给整棵树留一整条（11-26 用户：
   * 「这些节点的中间距离都可以缩窄，不被后续节点影响，保证不碰撞且有合适的间距就行」）：没有后面节点的卡可以贴着兄弟放，
   * 哪怕兄弟后面的树在更后面几列铺得很开。
   * 卡对着后面那一排的卡居中：第一张卡的中线和最后一张卡的中线正中（只有一张就和它对齐，线是直的）。
   * 不按后面那几棵树的整段居中——那一段里还有它们自己的加号、下面贴着的收件箱，会让卡错开半截（11-25 用户：「还尼玛是歪的」）。
   * 有后面节点的卡，后面那一排最后一张卡后面留出一个加号的位置（11-24）。
   * 返回 `{ w, 卡偏, 子偏们, 轮 }`：整棵树在交轴上多宽、卡从哪起、后面每一棵从哪起、轮廓。 */
  const 段缓 = new Map();
  function 段(n) {
    if (段缓.has(n.node_id)) return 段缓.get(n.node_id);
    const d = 深.get(n.node_id), 们 = 下.get(n.node_id), 轮 = new Map();
    const 并 = (层, lo, hi) => { const o = 轮.get(层); 轮.set(层, o ? [Math.min(o[0], lo), Math.max(o[1], hi)] : [lo, hi]); };
    let 卡偏 = 0, 子偏们 = [];
    if (!们.length) 并(d, 0, 交长(n));
    else {
      for (const k of 们) {
        const 子 = 段(k);
        let 移 = 子偏们.length ? -Infinity : 0;
        if (子偏们.length) for (const [层, [lo]] of 子.轮) { const o = 轮.get(层); if (o) 移 = Math.max(移, o[1] + 交缝 - lo); }
        子偏们.push(移);
        for (const [层, [lo, hi]] of 子.轮) 并(层, lo + 移, hi + 移);
      }
      const 中 = i => 子偏们[i] + 段(们[i]).卡偏 + 本交(们[i]) / 2;
      卡偏 = (中(0) + 中(们.length - 1)) / 2 - 本交(n) / 2;
      并(d, 卡偏, 卡偏 + 交长(n));
      const 末 = 们.length - 1;
      并(d + 1, 0, 子偏们[末] + 段(们[末]).卡偏 + 交长(们[末]) + 加号缝 + 加号边);
      const 起 = Math.min(...[...轮.values()].map(([lo]) => lo));
      if (起) { 卡偏 -= 起; 子偏们 = 子偏们.map(x => x - 起); for (const [层, [lo, hi]] of 轮) 轮.set(层, [lo - 起, hi - 起]); }
    }
    const 值 = { w: Math.max(...[...轮.values()].map(([, hi]) => hi)), 卡偏, 子偏们, 轮 };
    段缓.set(n.node_id, 值);
    return 值;
  }
  const 树宽 = n => 段(n).w;
  /** 把 n 这棵树摆在交轴上从 c0 起的那一段里。 */
  function 摆(n, c0) {
    const d = 深.get(n.node_id), 们 = 下.get(n.node_id), { 卡偏, 子偏们 } = 段(n);
    pos[n.node_id] = 落(层起[d] + Math.round((本厚[d] - 本深(n)) / 2), Math.round(c0 + 卡偏));
    if (!们.length) return;
    们.forEach((k, i) => 摆(k, c0 + 子偏们[i]));
    // 竖排（11-27 用户：「竖版的收件箱会不会有可能与节点重合？」）：线从卡本身的下边出，分叉横线落在两排正中——
    // 这一层厚算上了第一个节点卡下面的收件箱，从卡下边量半个层距会从收件箱里横穿过去；同一排矮一点的卡也一样落在正中。
    const 折距 = 竖 ? Math.round(层起[d] + 层厚[d] + (层起[d + 1] - 层起[d] - 层厚[d]) / 2 - (pos[n.node_id].y + 本深(n)))
      : Math.round((层起[d + 1] - (层起[d] + 层厚[d])) / 2);
    for (const k of 们) 线们.push({ 从: n.node_id, 到: k.node_id, ...(竖 ? { 竖: true } : {}), 折距, 色: 'ink' });
  }
  let c = 交原;
  for (const r of 根们) { 摆(r, c); c += 树宽(r) + 根缝; }


  // 拖放用的组：根们一组，每个有后面的节点一组。
  const 交位 = id => 竖 ? pos[id].x : pos[id].y;
  const 组 = (上一层, 们) => {
    if (!们.length) return;
    const d = 深.get(们[0].node_id);
    const g = { 上一层, 们: 们.map(n => n.node_id), 深起: 层起[d], 深长: 层厚[d],
      交起: Math.min(...们.map(n => 交位(n.node_id))), 交止: Math.max(...们.map(n => 交位(n.node_id) + 交长(n))) };
    组们.push(竖 ? { ...g, y: g.深起, h: g.深长, x0: g.交起, x1: g.交止 } : g);
  };
  组(null, 根们);
  for (const n of vis) 组(n.node_id, 下.get(n.node_id));

  const 末根 = 根们[根们.length - 1];
  const 根加号 = 末根 ? 落(层起[0] + Math.round(((竖 ? 本厚[0] : 层厚[0]) - 加号边) / 2), 交位(末根.node_id) + 交长(末根) + 加号缝) : null;
  const 组加号们 = [];
  for (const n of vis) {
    const 们 = 下.get(n.node_id);
    if (!们.length || n.灰) continue;
    const 末 = 们[们.length - 1], d = 深.get(末.node_id);
    组加号们.push({ 上一层: n.node_id, ...落(层起[d] + Math.round(((竖 ? 本厚[d] : 层厚[d]) - 加号边) / 2), 交位(末.node_id) + 交长(末) + 加号缝) });
  }
  const 盒们 = vis.map(n => ({ x: pos[n.node_id].x, y: pos[n.node_id].y, w: 尺.宽(n), h: 尺.高(n) }));
  for (const 加 of [根加号, ...组加号们]) if (加) 盒们.push({ x: 加.x, y: 加.y, w: 加号边, h: 加号边 });
  const 右边 = Math.max(左, ...盒们.map(盒 => 盒.x + 盒.w));
  const 下边 = Math.max(顶, ...盒们.map(盒 => 盒.y + 盒.h));
  const 界 = { x0: 左 - 20, y0: 顶 - 20, x1: 右边 + 20, y1: 下边 + 20 };
  return { pos, w: 右边 + 400, h: 下边 + 300, 界, 根: null, 线们, 框们: [], 接口: null, 根加号, 组加号们, 组们, 方向: 竖 ? '竖' : '横',
    ...(竖 ? { 排顶: 层起, 排高: 层厚 } : {}) };
}

const 分支名字上限 = 60

function 分支默认名称({ 编号, 名字 }, 子们) {
  const 母名 = String(名字 || 编号).trim()
  const 旧前缀 = 编号 + '.'
  const 前缀 = 母名 + '分支'
  let 数量 = 0, 最大序号 = 0
  for (const 子 of 子们) {
    const 子名 = 子.名字 || ''
    const 数字 = 子名.startsWith(旧前缀) ? 子名.slice(旧前缀.length)
      : 子名.startsWith(前缀) ? 子名.slice(前缀.length)
      : 子.分支 ? /分支([1-9]\d*)$/.exec(子名)?.[1] : ''
    const 序号 = /^[1-9]\d*$/.test(数字) ? Number(数字) : 0
    const 有序号 = Number.isSafeInteger(序号) && 序号 > 0
    if (子.分支 || 有序号) 数量++
    if (有序号) 最大序号 = Math.max(最大序号, 序号)
  }
  const 后缀 = '分支' + (Math.max(数量, 最大序号) + 1)
  return 母名.slice(0, 分支名字上限 - 后缀.length).replace(/[\uD800-\uDBFF]$/, '') + 后缀
}

async function 读取导入数据(query, signal) {
    const response = await fetch('/studio/api/platform?' + query, { credentials: 'same-origin', signal });
    const data = await response.json().catch(() => null);
    if (!data?.ok) {
        if (data?.message) throw new Error(data.message);
        const 页面 = response.headers?.get('content-type')?.includes('text/html');
        if (response.status === 404 || response.status === 405 || (response.ok && 页面)) {
            throw new Error(译('导入服务未加载。请完全退出并重新打开 DeepSeek Harness。'));
        }
        throw new Error(response.status
            ? 译('无法读取外部会话（HTTP {status}）', { status: response.status })
            : 译('无法读取外部会话'));
    }
    return data.value;
}
async function 读取导入来源(项目, signal) {
    const 们 = await 读取导入数据(new URLSearchParams({ 项目, 导入来源: '1' }), signal);
    if (!Array.isArray(们)) throw new Error(译('导入服务未加载。请完全退出并重新打开 DeepSeek Harness。'));
    return 们;
}
async function 读取外部会话列表(项目, 来源, 页, 搜索, signal) {
    const query = new URLSearchParams({ 项目, 外部会话: 来源, 页 });
    if (搜索.trim()) query.set('搜索', 搜索.trim());
    return 读取导入数据(query, signal);
}
function 读取导入会话设置(项目, 来源, id, signal) {
    return 读取导入数据(new URLSearchParams({ 项目, 外部会话: 来源, 预览导入会话: id }), signal);
}
function 读取分支来源(项目, 编号, signal) {
    return 读取导入数据(new URLSearchParams({ 项目, 分支来源: 编号 }), signal);
}
function 外部会话选择(h, { 来源, 来源们 = [], 搜索 = '', 会话们 = [], id, 忙, 错, 读着, 更多 }, { 选来源, 改搜索, 选会话, 加载更多, 重试 }) {
    const 范围 = 来源们.find(项 => 项.key === 来源)?.范围;
    if (!来源们.length) return [
        错 ? h('p', { key: 'error', className: 'bpc-add-error', role: 'alert' }, 错)
            : h('p', { key: 'status', className: 'bpc-add-note', role: 'status' },
                读着 ? 译('正在检测本机 Agent…') : 译('未检测到可导入会话的 Agent')),
        错 ? h('button', { key: 'retry', type: 'button', className: 'bpc-import-more', onClick: 重试 }, 译('重试')) : null,
    ];
    return [
        h('label', { key: 'source' }, h('span', null, 译('会话来源')),
            h('select', { value: 来源, disabled: 忙, onChange: event => 选来源(event.target.value) },
                来源们.map(项 => h('option', { key: 项.key, value: 项.key }, 项.名)))),
        范围 === 'blueprint' ? h('p', { key: 'scope', className: 'bpc-add-note bpc-import-scope' }, 译('显示 Blueprint 保存的对话')) : null,
        h('label', { key: 'search', className: 'bpc-import-search' },
            h('input', { type: 'search', autoFocus: true, value: 搜索, disabled: 忙,
                'aria-label': 译('搜索对话'), placeholder: 译('搜索标题或项目路径'),
                onChange: event => 改搜索(event.target.value),
                onKeyDown: event => { if (event.key === 'Enter' && !event.isComposing) event.preventDefault(); } })),
        h('div', { key: JSON.stringify([来源, 搜索]), className: 'bpc-import-results' },
            h('ul', { className: 'bpc-import-list', 'aria-label': 译('选择要导入的会话'), 'aria-busy': !!读着 },
                会话们.map(项 => {
                    const 标题 = 项.title || 项.cwd || 项.id;
                    const 时间 = Number.isFinite(项.at) && 项.at ? new Date(项.at) : null;
                    return h('li', { key: 项.id },
                        h('button', { type: 'button', className: 'bpc-import-session', 'aria-pressed': id === 项.id,
                            disabled: 忙, onClick: () => 选会话(项.id) },
                            h('span', { className: 'bpc-import-name', title: 标题 }, 标题),
                            时间 ? h('time', { dateTime: 时间.toISOString() }, 时间.toLocaleString(地区(), { dateStyle: 'short', timeStyle: 'short' })) : null,
                            项.cwd && 项.cwd !== 标题 ? h('small', { title: 项.cwd }, 项.cwd) : null));
                })),
            错 ? h('p', { className: 'bpc-add-error', role: 'alert' }, 错)
                : 读着 || !会话们.length ? h('p', { className: 'bpc-add-note', role: 'status' },
                    读着 ? 译('正在读取外部会话…') : 搜索.trim() ? 译('没有找到匹配的对话') : 译('没有找到外部会话')) : null,
            更多 || 错 ? h('button', { type: 'button', className: 'bpc-import-more', disabled: 忙 || 读着, onClick: 更多 ? 加载更多 : 重试 },
                错 ? 译('重试') : 译('加载更多对话')) : null),
    ];
}

// 加一个节点（自由蓝图设计稿第五节；工单段一 E4）：点加号——空图中间那个、根那一排旁边那个、卡上的 ➕——右边弹出一块面板（不是浮层）。
// 自定义节点按岗位挑选，Agent 卡按执行者挑选，有可继承的母节点时可以新建对话分支。
// 再写名字、一句话描述（卡上那一行）、几句关键信息（写进这个节点自己的文件）。建好不开工：你点开始、或直接对它说话，它才动。
// POST `{动作:'加节点', 上一层, 类型, 名字, 描述, 关键信息, 大师?}`（接口 2.5）。
// 模板不在这里（11-23 用户：「模板不是在新建节点这里面的，而是一个单独的启动路径」）：在主页左边一列（首页.js），存成模板在顶栏蓝图名下拉里。
// 11-14 到 11-21 的"加号往右长出来的小框、只填名字、先灰着等上一级定章程"那一版搬进了 `回收站/驾驶舱-2026-11-22/`。

const 外部卡片说明 = key => ({
  codex: 译('交给 Codex 做：在它自己的程序里跑，用你的 ChatGPT 账号。'),
  claudeCode: 译('交给 Claude Code 做：在它自己的程序里跑，用你的 Claude 账号。'),
  antigravity: 译('在 Antigravity 中运行，可选模型和思考强度。'),
  pi: 译('使用 Pi 的账号，可选模型和思考强度。'),
  kimiCode: 译('使用 Kimi Code 的账号和模型。'),
  miniMaxCode: 译('使用 MiniMax Code 的账号和模型。'),
  grok: 译('使用 Grok Build 的账号和模型。'),
})[key];

/** Agent 卡直接打开建节点表单。外部 Agent 已就绪或正被编辑时才显示。 */
function 类型选项们(选项 = null, 现在的 = null) {
  const 外置 = 外部Agent们.filter(项 => 外部可选(选项, 项.类型) || 现在的 === 项.类型);
  return [
    { 键: 'run', 类型: '普通', 名: 'dsh', 题: 'DeepSeek Harness', 说: 译('使用 DeepSeek Harness，可选模型和思考强度。'), 能: true },
    ...外置.map(项 => ({ 键: 项.类型, 类型: 项.类型, 名: 类型字[项.类型], 题: 类型字[项.类型], 说: 外部卡片说明(项.key), 能: true })),
  ];
}
/** 自定义节点列表中的两种内置预设，由 DeepSeek Harness 执行。 */
const 内置大师 = ['spark', 'plan'];
const 内置们 = () => [
  { 名: 'spark', 题: 'spark' + 译('（想清楚）'), 说: 译('还说不清要什么时开它：不动手，陪你想清楚，写成一份设计文件。') },
  { 名: 'plan', 题: 'plan' + 译('（计划清楚）'), 说: 译('知道要什么、要分工时开它：一起排出顺序和结构，写成执行方案。') },
];
const 是外部 = 类型 => Object.hasOwn(Agent按类型, 类型);
const 外部模型干净 = (类型, 选) => 是外部(类型) && (选?.model || 选?.effort)
  ? { model: 选.model || '', effort: 选.effort || '' } : null;
const 落在哪张 = (类型, 大师) => 大师 && 类型 !== '普通' ? 'presets' : 是外部(类型) ? 类型 : 'run';

/* 大师星标（11-23 用户：「这个地方可以星标一个专家，星标的就排在上面，plan 默认带星标」）：大师所有项目共用，星标也记在这台电脑上、不分项目；
   只记你动过的（`{ 名: true|false }`），没动过的照默认——plan 默认带星。存不进照样能点，只是下次打开不记得。 */
// 和左窗「大师」页签的收藏是同一份（11-23 起都记在 `blueprint.masterStars`，一列名字）；早先面板自己那份（`blueprint.masters.star`）读进来并上。
const 星键 = 'blueprint.masterStars', 旧星键 = 'blueprint.masters.star';
const 读星 = () => {
  const 星 = {};
  try { const 旧 = JSON.parse(localStorage.getItem(旧星键) || '{}'); for (const [名, 亮] of Object.entries(旧 || {})) if (亮 === true) 星[名] = true; } catch {}
  try { const 们 = JSON.parse(localStorage.getItem(星键) || '[]'); if (Array.isArray(们)) for (const 名 of 们) 星[String(名)] = true; } catch {}
  return 星;
};
const 记星 = 星 => { try { localStorage.setItem(星键, JSON.stringify(Object.keys(星).filter(名 => 星[名] === true))); localStorage.removeItem(旧星键); } catch {} };
/** 用已保存的星标，没动过的默认不带星。 */
const 有星 = (星, 名) => typeof 星?.[名] === 'boolean' ? 星[名] : false;

/** 大师列表：带星的排最上面；同样带星（或同样不带）的，系统自带的（接口里 `系统: true`）在前，其余照原来的先后。 */
const 排大师 = (们, 星 = {}) => [...(们 || [])].map((x, i) => [x, i])
  .sort(([a, i], [b, j]) => Number(有星(星, b.名)) - Number(有星(星, a.名)) || Number(!!b.系统) - Number(!!a.系统) || i - j).map(([x]) => x);

/** 面板标题：加在谁后面，还是最上面一排新开一个；方案里的（段二）是改一项、往方案里加一项。 */
const 加在哪 = (上一层, 名字, 方案 = null) => 方案?.键 != null ? 译('改方案里的「{name}」', { name: 方案.名字 || 方案.键 })
  : 方案 ? 译('往方案里加一个') + (名字 ? ' · ' + 译('接在「{name}」后面', { name: 名字 }) : '')
  : 上一层 == null ? 译('新开一个节点') : 译('接在「{name}」后面', { name: 名字 || 上一层 });

/** 面板顶上一行：粗的是在做什么（新开、改方案、往方案里加），后面灰的是放在哪（最上面一排、接在谁后面）。 */
const 面板题 = (上一层, 名字, 方案 = null) => ({
  题: 方案?.键 != null ? 译('改方案里的「{name}」', { name: 方案.名字 || 方案.键 }) : 方案 ? 译('往方案里加一个') : 译('新开一个节点'),
  位: 方案?.键 != null ? '' : 上一层 == null ? 译('最上面一排') : 译('接在「{name}」后面', { name: 名字 || 上一层 }),
});

/**
 * 建好以后它会是几号（11-23 用户：「写常规和专家的那个地方，写上这个节点建成之后的编号」）：后台给的 `下一个编号`（它记着删掉的最大号，和内核建节点同一套算法）
 * 和图上现有最大号加一，取大的；没给就只看图上。灰的（方案里的）不算。
 */
function 预计编号(nodes = [], 后台 = '') {
  const 号们 = nodes.filter(n => n && !n.灰).map(n => Number(String(n.号 ?? n.node_id ?? '').replace(/^N/, ''))).filter(Number.isInteger);
  // 第一个节点是 N0（11-26 用户）：图上一个都没有就是 0。后台给的 N0 也认（原来只认大于 0 的，空白图上显示成 N1，11-30 用户：「这个界面应该是 n0，为什么显示 n1」）。
  const 图上 = 号们.length ? Math.max(...号们) + 1 : 0, 后 = String(后台 || '').trim() ? Number(String(后台).replace(/^N/, '')) : NaN;
  // 后台的号是面板打开时取的；开着期间别处又建了节点（比如方案确认了），图上的号更新就用图上的。
  return 'N' + (Number.isInteger(后) && 后 >= 0 ? Math.max(后, 图上) : 图上);
}

/** 卡上那一行描述：不再让你另写（11-22 晚用户：「去掉可自己编写节点类型描述的部分」），取关键信息的第一行，长了截到 25 字（11-26：卡上写满两行，和 propose_nodes 的简介上限一样）。 */
const 描述Of = 关键信息 => [...(String(关键信息 || '').split('\n').map(行 => 行.trim()).find(Boolean) || '')].slice(0, 25).join('');

function 默认分支名字({ 上一层, 名字, 节点们 = [] }) {
  const 母节点 = 节点们.find(节 => 节.node_id === 上一层);
  const 子们 = 节点们.filter(节 => 节.上一层 === 上一层 && !节.灰 && !节.队员)
    .map(节 => ({ 名字: 节.改前?.名字 || 节.名字, 分支: 节.分支 }));
  return 分支默认名称({ 编号: 上一层, 名字: 母节点?.名字 || 名字 }, 子们);
}

/** 交出去的那一份；缺东西 → { 错 }。支持模型设置的外部节点带上 `外部模型`。 */
/** 交出去的那一份；`继承上下文`（只对接在某个节点后面的有用）：新节点开工时带上那个节点的对话（11-23 用户：「新建下级节点的时候右上角有一个开关，继承 context」）。 */
/** `模型`（12-04）：dsh 节点（通用、专家）自己的模型 `{ provider, model, reasoningEffort? }`；不给＝跟项目。 */
function 加节点要(上一层, { 类型, 大师, 名字, 描述, 关键信息, 外部模型, 继承上下文 = false, 分支 = false, 模型 = null }) {
  const 名 = String(名字 || '').trim();
  if (!类型) return { 错: 译('先选一种') };
  if (类型 === '专家' && !大师) return { 错: 译('要挑一个自定义节点') };
  if (!名) return { 错: 译('要写名字') };
  const 外模型 = 外部模型干净(类型, 外部模型);
  return { 动作: '加节点', 上一层: 上一层 ?? null, 类型, 名字: 名, 描述: 描述 != null ? String(描述).trim() : 描述Of(关键信息), 关键信息: String(关键信息 || '').trim(),
    ...(大师 && 类型 !== '普通' ? { 大师 } : {}),
    ...(外模型 ? { 外部模型: 外模型 } : {}),
    ...(!是外部(类型) && 模型?.provider && 模型?.model ? { 模型: 模型干净(模型) } : {}),
    ...(上一层 != null && 继承上下文 ? { 继承上下文: true, ...(分支 ? { 分支: true } : {}) } : {}) };
}

/**
 * 换类型（11-26 用户：「我希望没启动的节点，用户可以点击节点上的按钮，来切换节点类型」；又：「不要显示只换名字，而是和新建节点的界面都一样，但是文字设定已经写好了」）：
 * 图上还没开工的节点，卡顶一个钮打开和新建节点同一块面板，名字、关键信息填好它现在的（`初.名字`、`初.关键信息`），类型、名字、关键信息都能改。
 * 交出去 `{动作:'改节点', 编号, 类型, 大师, 名字?, 关键信息?}`（大师给空串＝不是专家；名字、关键信息改了才带）；外部的两种带上选的模型，画布接着存。什么都没改 → { 错 }。
 */
/** 卡上给不给「换类型」钮：还没开工（后台状态「没开始」：没点过开始、它的对话也没跑过一轮）的才给；方案里的灰卡不给。 */
const 能换类型 = node => !!node && !node.灰 && !node.队员 && node.状态 === '没开始';
function 换类型要(编号, 初, { 类型, 大师, 名字, 关键信息, 外部模型, 模型 = null } = {}) {
  if (!类型) return { 错: 译('先选一种') };
  if (类型 === '专家' && !大师) return { 错: 译('要挑一个自定义节点') };
  const 名 = 名字 === undefined ? String(初?.名字 || '') : String(名字).trim();
  if (!名) return { 错: 译('要写名字') };
  const 改名 = 名 !== String(初?.名字 || ''), 改字 = 关键信息 !== undefined && String(关键信息).trim() !== String(初?.关键信息 ?? '').trim();
  const 选的大师 = 类型 === '普通' ? '' : (大师 || '');
  const 换了 = 类型 !== (初?.类型 || '普通') || 选的大师 !== (初?.大师 || '');
  // 模型（12-04）：dsh 节点挑的和它原来的不一样才带；null＝改回跟项目。
  const dsh = !是外部(类型), 新模型 = dsh && 模型?.provider && 模型?.model ? 模型干净(模型) : null;
  const 改模型 = dsh && JSON.stringify(新模型) !== JSON.stringify(初?.模型 ? 模型干净(初.模型) : null);
  const 外模型 = 外部模型干净(类型, 外部模型);
  const 改外模型 = 是外部(类型) && JSON.stringify(外模型) !== JSON.stringify(外部模型干净(初?.类型, 初?.外部模型));
  if (!换了 && !改名 && !改字 && !改模型 && !改外模型) return { 错: 译('还没改什么') };
  return { 动作: '改节点', 编号: String(编号), 类型, 大师: 选的大师,
    ...(改名 ? { 名字: 名 } : {}), ...(改字 ? { 关键信息: String(关键信息).trim() } : {}), ...(改模型 ? { 模型: 新模型 } : {}),
    ...(改外模型 ? { 外部模型: 外模型 } : {}) };
}

/* ── dsh 节点的模型（12-04 用户：「新建节点阶段，DeepSeek harness 节点的选项里面，可以有方便的切换不同的模型的前端，包括 DeepSeek，glm，minimax，Kimi」）：
   模型、思考强度两个下拉框；模型按服务商分组，清单来自 dsh 的模型目录（RPC llm.models）。只有接上了的服务商才有模型。
   挑了就存成这个节点自己的模型（内核 节点模型），开会话时盖过别的；没另选就沿用自定义节点卡或项目的模型。
   12-04 用户又：「自定义节点，模型和思考等级应该也是可以被选择的，不同自定义节点可以有不同的模型和思维等级」——左窗「自定义节点」页和这里的「新建自定义节点」
   用的也是这一块（`模型挑选`，挂在 __blueprintShared 上给 media 包）。会话开起来以后，在对话里换模型照旧是 dsh 自己那一套。 ── */
const 模型家们 = [
  { 键: 'deepseek', 名: 'DeepSeek', 认: /deepseek/i, 服务商: 'deepseek' },
  { 键: 'glm', 名: 'GLM', 认: /glm|zhipu|bigmodel|^zai\b|z\.ai/i, 服务商: 'zai' },
  { 键: 'minimax', 名: 'MiniMax', 认: /minimax/i, 服务商: 'minimax-cn / minimax' },
  { 键: 'kimi', 名: 'Kimi', 认: /kimi|moonshot/i, 服务商: 'moonshotai-cn / moonshotai' },
];
const 模型干净 = 选 => ({ provider: String(选.provider), model: String(选.model), ...(选.reasoningEffort ? { reasoningEffort: String(选.reasoningEffort) } : {}) });
/** dsh 模型目录里的一组（一个服务商）算哪一家：看服务商的编号和名字；认不出、而它的模型全是同一家的（自定义接口接的 GLM 之类）也算那家；都不是 → 'other'。 */
function 家Of(组) {
  const 名 = `${组?.id || ''} ${组?.name || ''}`, 们 = 组?.models || [];
  return (模型家们.find(x => x.认.test(名)) || (们.length ? 模型家们.find(x => 们.every(m => x.认.test(String(m?.id || '')))) : null))?.键 || 'other';
}
/** 按家分好的模型目录：{ 家键: [组…] }，没有模型的组不算。 */
function 分家(目录) {
  const 表 = {};
  for (const 组 of 目录?.groups || []) if (组?.models?.length) (表[家Of(组)] ||= []).push(组);
  return 表;
}
/** 新挑一个模型时默认哪档思考：照节点种类偏的那一档（spark、plan 偏 low，别的偏 high），这个模型没有那一档就用它自己的默认；没有档 → ''。 */
function 起始档(模型, 偏 = 'high') {
  return (模型?.reasoning?.efforts || []).find(x => x.id === 偏)?.id || 模型?.reasoning?.defaultEffort || '';
}
/** 模型的名字（目录里有就用它写的，没有就用编号）。 */
const 模型名Of = (目录, 选) => (目录?.groups || []).find(g => g.id === 选?.provider)?.models?.find(m => m.id === 选?.model)?.name || 选?.model || '';
/** 打开 dsh 的模型设置（layout 听 `blueprint-open-model-settings`）。 */
const 去API页 = () => window.dispatchEvent(new CustomEvent('blueprint-open-left-tab', { detail: { tab: 'media' } }));
/** 读 dsh 的模型目录（和图纸工具条同一条 RPC）。 */
async function 读模型目录() {
  const response = await fetch('/studio/api/rpc', { method: 'POST', credentials: 'same-origin', cache: 'no-store',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ method: 'llm.models', payload: {} }) });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.ok) throw new Error(data?.message || 译('模型目录读取失败'));
  return data.value;
}

const 模型键 = 选 => 选?.provider && 选?.model ? 选.provider + '\n' + 选.model : '';

function 节点模型值(目录, 选, 建议) {
  const 路 = 选 || 建议 || 目录?.default;
  if (!模型键(路)) return null;
  const 模型 = 目录?.groups?.find(g => g.id === 路.provider)?.models?.find(m => m.id === 路.model);
  const effort = 选?.reasoningEffort || 模型?.reasoning?.defaultEffort || '';
  return { provider: 路.provider, model: 路.model, ...(effort ? { reasoningEffort: effort } : {}) };
}

/** `选`为空时直接显示沿用的模型；表单仍只提交手动选择。 */
function 节点模型块({ 目录, 目录错, 选, set选, 继承模型, 偏档, 说 = '', 节点级 = false }) {
  const 组们 = (目录?.groups || []).filter(g => g.models?.length);
  const 实际选 = 节点级 ? 节点模型值(目录, 选, 继承模型) : 选 || 继承模型;
  const 当前键 = 模型键(实际选);
  const 继承键 = 模型键(继承模型);
  const 找模型 = (provider, model) => 组们.find(g => g.id === provider)?.models.find(m => m.id === model);
  const 现模型 = 找模型(实际选?.provider, 实际选?.model);
  const 档们 = 现模型?.reasoning?.efforts || [];
  const 说明 = 目录错 ? 译('模型目录读取失败：{error}', { error: 目录错 })
    : 目录 && !选 ? 说 : '';
  return h('div', { className: 'bpc-add-model' },
    h('div', { className: 'bpc-add-pick' },
      h('label', null, h('span', null, 译('模型')),
        h('select', { value: 当前键, disabled: !组们.length, onChange: e => {
          const 键 = e.target.value;
          if (!键) return;
          if (!节点级 && 键 === 继承键) { set选(null); return; }
          const [provider, model] = 键.split('\n'), 模 = 找模型(provider, model);
          set选({ provider, model, reasoningEffort: 节点级 ? 模?.reasoning?.defaultEffort || '' : 起始档(模, 偏档) });
        } },
          !当前键 ? h('option', { value: '', disabled: true }, 目录错 ? 译('未读取到')
            : !目录 ? 译('正在读模型…') : 组们.length ? 译('请选择模型') : 译('暂时没有可选的模型'))
            : !现模型 ? h('option', { value: 当前键 }, 模型名Of(目录, 实际选)) : null,
          继承键 && 继承键 !== 当前键 && !找模型(继承模型.provider, 继承模型.model)
            ? h('option', { value: 继承键 }, 继承模型.model) : null,
          组们.map(g => h('optgroup', { key: g.id, label: g.name || g.id },
            g.models.map(m => h('option', { key: m.id, value: g.id + '\n' + m.id }, m.name || m.id)))))),
      h('label', null, h('span', null, 译('思考强度')),
        h('select', { value: 实际选?.reasoningEffort || '', disabled: !档们.length, onChange: e => set选({ ...实际选, reasoningEffort: e.target.value }) },
          [h('option', { key: '__默认', value: '', disabled: 节点级 && !!档们.length }, 译(节点级 && 档们.length ? '请选择思考强度' : '模型默认')),
            ...档们.map(档 => h('option', { key: 档.id, value: 档.id, title: 档.description || undefined }, 档.name || 档.id))]))),
    说明 ? h('p', { className: 'bpc-add-note' }, 说明) : null,
    目录 && !组们.length && !目录错 ? h('button', { type: 'button', className: 'bpc-add-goto', onClick: 去API页 }, 译('去 API 页')) : null);
}

/** 自己读目录的那一份，由左窗「自定义节点」页使用。 */
function 模型挑选({ 选, set选, 偏档 = 'high', 说 = '' }) {
  const [目录, set目录] = React.useState(null), [错, set错] = React.useState('');
  React.useEffect(() => {
    let 活 = true;
    const 读 = () => 读模型目录().then(果 => { if (活) { set目录(果 || { groups: [] }); set错(''); } }).catch(error => { if (活) set错(error?.message || String(error)); });
    void 读();
    window.addEventListener('blueprint-models-changed', 读);
    return () => { 活 = false; window.removeEventListener('blueprint-models-changed', 读); };
  }, []);
  return h(节点模型块, { 目录, 目录错: 错, 选, set选, 偏档, 说, 继承模型: 目录?.default });
}
if (typeof globalThis !== 'undefined') (globalThis.__blueprintShared ||= {}).模型挑选 = 模型挑选;

/* ── Codex、Claude Code 的就绪（原来左窗「Agent 选择」页里那两张卡，11-22 晚并进来）：程序、登录、测试三盏灯，检测、去登录，模型和思考程度。
   接口照旧是 /studio/api/subagents（check、login、try、models）；开关、选择偏好是原来派活用的，撤了。 ── */
const 外部名 = 类型 => Agent按类型[类型]?.名 || 类型;
async function 读外部模型目录(key, { 项目路径, 会话, model } = {}) {
  const 查询 = '/studio/api/subagents/models?agent=' + encodeURIComponent(key)
    + (项目路径 ? '&project=' + encodeURIComponent(项目路径) : 会话 ? '&session=' + encodeURIComponent(会话) : '')
    + (model ? '&model=' + encodeURIComponent(model) : '');
  const response = await fetch(查询, { credentials: 'same-origin', cache: 'no-store' });
  const data = await response.json().catch(() => null);
  if (!data) throw new Error(译('这一页的服务还没加载，重启 Blueprint 后再打开'));
  if (!data.ok) throw new Error(data.message || 译('操作失败'));
  return data.value?.[key];
}
/** 后台只返回已开启且就绪的外部节点。 */
const 外部可选 = (选项, 类型) => (选项?.外部们 || []).some(x => x.键 === Agent按类型[类型]?.executor);

function 外部模型值(目录, 选, 继承模型, 类型) {
  const 当前 = 目录?.当前;
  const model = 选?.model || 继承模型?.model || 当前?.model || '';
  const 模型项 = 目录?.模型们?.find(row => row.id === model);
  const 通用档们 = model.startsWith('magpie:') || (类型 === 'antigravity' && 当前?.model !== model) ? [] : 目录?.档们;
  const 档们 = (模型项?.档们 ?? 通用档们 ?? []).filter(Boolean);
  const 继承档 = !继承模型?.model || 继承模型.model === model ? 继承模型?.effort : '';
  const 当前档 = (当前?.model || '') === model ? 当前?.effort : '';
  return { model, effort: 选?.effort || 继承档 || 当前档 || 模型项?.默认档 || '', 档们 };
}

function use外部模型档(agent, model, 项目路径, 会话) {
  const [读取, set读取] = React.useState(null);
  const 键 = model ? JSON.stringify([agent, model, 项目路径, 会话]) : '';
  React.useEffect(() => {
    if (!键) return;
    let 活 = true;
    void 读外部模型目录(agent, { 项目路径, 会话, model }).then(目录 => {
      if (活) set读取({ 键, 目录: 目录?.当前?.model === model ? 目录 : null, 错: 目录?.错 });
    }).catch(error => { if (活) set读取({ 键, 错: error?.message || String(error) }); });
    return () => { 活 = false; };
  }, [键]);
  return 键 ? 读取?.键 === 键 ? 读取 : { 正在读: true } : null;
}

function 外部模型选择({ 类型, 选, set选, 可选, 分支 = false, 配置预设 = false, 继承模型, 继承设置, 项目路径, 会话, 节点值Ref }) {
  const { key, 驱动 } = Agent按类型[类型];
  const [目录, set目录] = React.useState(null), [话, set话] = React.useState('');
  React.useEffect(() => {
    let 活 = true, 次 = 0;
    const 读 = async () => {
      const 本次 = ++次;
      try {
        const 新 = await 读外部模型目录(key, { 项目路径, 会话 });
        if (活 && 本次 === 次) { set目录(新 || {}); set话(''); }
      } catch (error) {
        if (活 && 本次 === 次) { set目录({}); set话(error?.message || String(error)); }
      }
    };
    void 读();
    if (typeof window !== 'undefined') {
      window.addEventListener('blueprint-agents-changed', 读);
      window.addEventListener('blueprint-agents-readiness-changed', 读);
    }
    return () => {
      活 = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener('blueprint-agents-changed', 读);
        window.removeEventListener('blueprint-agents-readiness-changed', 读);
      }
    };
  }, [key, 项目路径, 会话]);
  const 模型们 = (目录?.模型们 || []).filter(row => row.id);
  const 网关模型们 = 模型们.filter(row => row.来源 === 'magpie');
  const 选项 = row => h('option', { key: row.id, value: row.id }, row.名字 || row.id);
  const 覆盖 = 选?.model || 选?.effort ? 选 : 继承设置;
  const 沿用 = 驱动 === 'ACP' && !目录?.设置?.model ? 继承模型 : null;
  const 选定模型 = 覆盖?.model || 沿用?.model;
  const 查网关档 = 选定模型?.startsWith('magpie:') && !覆盖?.effort;
  const 查询模型 = (驱动 === 'ACP' || 查网关档 || (节点值Ref && !覆盖?.effort))
    && 目录 && 选定模型 !== 目录.当前?.model ? 选定模型 : '';
  const 模型档 = use外部模型档(key, 查询模型, 项目路径, 会话);
  const 另选原生模型 = 驱动 === '原生' && 覆盖?.model && 覆盖.model !== 目录?.当前?.model;
  const 项目只选档 = 驱动 === 'ACP' && !覆盖?.model && !目录?.设置?.model;
  const 项目档 = !选定模型?.startsWith('magpie:') && (另选原生模型 || 项目只选档) ? 目录?.设置?.effort : '';
  const 本次目录 = 模型档?.目录 || 目录;
  const 显示设置 = { ...覆盖, effort: 覆盖?.effort || (节点值Ref ? '' : 项目档) };
  const { model, effort: 显示档, 档们 } = 外部模型值(本次目录, 显示设置, 沿用, 类型);
  const 模型项 = 本次目录?.模型们?.find(项 => 项.id === model);
  const effort = 节点值Ref ? 显示设置.effort || 模型项?.默认档 || (档们.length === 1 ? 档们[0] : '') : 显示档;
  const 档位已知 = Array.isArray(模型项?.档们) || (本次目录?.当前?.model === model && Array.isArray(本次目录?.档们));
  React.useEffect(() => {
    if (!节点值Ref) return;
    节点值Ref.current = { 类型, model, effort, 待选档: !effort && (!档位已知 || 档们.length > 0) };
  }, [节点值Ref, 类型, model, effort, 档位已知, 档们.length]);
  const 说明 = 话 || 目录?.错 || 模型档?.错;
  const 未读 = 目录 ? 译('未读取到') : 译('正在读模型…');
  const 已知模型 = 模型们.some(row => row.id === model) || (model && (模型档?.目录 || 目录)?.当前?.model === model);
  const 档位占位 = 模型档?.正在读 ? 译('正在读模型…') : 档们.length ? 译('模型默认') : 已知模型 && !说明 ? 译('未提供档位') : 未读;
  const 档名 = 档 => 档 === 'off' ? 译('关闭思考') : 档 === 'default' ? 译('模型默认') : 档;
  return h('div', { className: 'bpc-add-agent' },
    说明 ? h('p', { className: 'bpc-add-note', role: 'status' }, 说明) : null,
    h('div', { className: 'bpc-add-pick' },
      h('label', null, h('span', null, 译('模型')),
        h('select', { value: model, disabled: !可选 || !模型们.some(row => row.id !== model), onChange: e => {
          const model = e.target.value;
          const 新 = 外部模型值(目录, { model }, null, 类型);
          const 默认档 = 目录?.模型们?.find(row => row.id === model)?.默认档;
          const effort = 新.档们.includes(选?.effort) ? 选.effort : 默认档 || '';
          set选({ model, effort });
        } }, [!模型们.some(row => row.id === model) ? h('option', { key: model || '未报告', value: model, disabled: !model }, model || 未读) : null,
          ...模型们.filter(row => row.来源 !== 'magpie').map(选项),
          ...(网关模型们.length ? [h('optgroup', { key: 'magpie', label: 'Magpie' }, 网关模型们.map(选项))] : [])])),
      (!配置预设 || 档们.length || effort) ? h('label', null, h('span', null, 译('思考强度')),
        h('select', { value: effort, disabled: !可选 || !档们.some(档 => 档 !== effort),
          onChange: e => set选({ model: 节点值Ref || 分支 ? model : 选?.model || 继承设置?.model || '', effort: e.target.value }) },
          [!档们.includes(effort) ? h('option', { key: effort || '未报告', value: effort, disabled: !effort }, effort ? 档名(effort) : 档位占位) : null,
            ...档们.map(档 => h('option', { key: 档, value: 档 }, 档名(档)))])) : null));
}
if (typeof globalThis !== 'undefined') (globalThis.__blueprintShared ||= {}).外部模型选择 = 外部模型选择;

/**
 * 右边那块面板，任何地方的加号都打开它（段二 2.5）。`目标`：{ 上一层, 名字, 次 }（null＝关着）；
 * 方案里的（段二）多一栏 `方案: { 号, 键?, 名字?, 初? }`：有键＝改那一项（初＝它现在的值），没键＝往方案里加一项；方案里的没有关键信息（节点确认后自己写它的文件）。
 * `新增()`：改方案里的一项时，面板下面那个「新增节点」。`选项们()`：问后台 { 外部们, dsh, 大师们 }（GET platform?加节点=1）；
 * `提交(要)`：发 加节点，回编号；`关()`；`建好(编号)`：建好以后（画布拿去把镜头挪过去）。
 */
function 加节点面板(props) {
  const 草稿们 = React.useRef(new Map());
  const { 目标, 项目路径 } = props;
  if (!目标) return null;
  // 同一个加号保留草稿。每次打开仍重新读取可用 Agent 和模型。
  const 草稿键 = !目标.方案 && !目标.换类型
    ? JSON.stringify([项目路径, 目标.上一层, 目标.锚]) : null;
  const 草稿 = 草稿键 ? 草稿们.current.get(草稿键) : undefined;
  const 记草稿 = 草稿键 ? 值 => 草稿们.current.set(草稿键, 值) : null;
  const 清草稿 = () => { if (草稿键) 草稿们.current.delete(草稿键); };
  return h(加节点表单, { ...props, key: JSON.stringify([项目路径, 目标.锚, 目标.次]), 草稿, 记草稿, 清草稿 });
}

/** 两个对话按钮分别居中贴近起点的上方和下方。 */
function 对话操作位置(起点, 宽, 高, 右界 = Infinity, 朝下 = false) {
  if (!起点 || !宽 || !高) return null;
  return { 左: Math.min(起点.l + (起点.w - 宽) / 2, 右界 - 宽), 上: 朝下 ? 起点.b + 12 : 起点.t - 高 - 12 };
}

function 加节点表单({ 面板Ref, 目标, 选项们, 提交, 关, 打开Agent管理, 新建自定义节点, 选项滚动, 建好, 新增, 改了, 读模型目录: 读模型目录Prop, 节点标志, 项目模型 = null, 项目路径 = '', 草稿, 记草稿, 清草稿 }) {
  const 方案 = 目标.方案 || null, 换 = 目标.换类型 || null, 初 = 方案?.初 || 换?.初 || null;
  const 有母节点 = 目标.上一层 != null && !方案 && !换;
  const 同层 = 有母节点 && 目标.同层;
  const 母节点名 = 目标.名字 || 目标.上一层;
  const 母节点Agent = 是外部(目标.上一层类型) ? 目标.上一层类型 : '普通';
  const 能分支 = 有母节点 && !目标.模板预览;
  const 初张 = 落在哪张(初?.类型, 初?.大师);
  const 草稿张 = 草稿?.张 === 'branch' && !能分支 ? null : 草稿?.大师 ? 落在哪张(草稿.类型, 草稿.大师) : 草稿?.张;
  const [选项, set选项] = React.useState(null);
  const 选项就绪 = 选项 !== null;
  const 能导入 = 选项?.导入会话 === true && !方案 && !换 && !目标.模板预览;
  const [类型, set类型] = React.useState(草稿?.类型 ?? 初?.类型 ?? '普通');
  const [挑着, set挑着] = React.useState(草稿张 === 'presets' && !!草稿.挑着), [张, set张] = React.useState(草稿张 ?? 初张);
  const [大师, set大师] = React.useState(草稿?.大师 ?? 初?.大师 ?? null);
  const [输入名, set名字] = React.useState(草稿?.名字 ?? 初?.名字 ?? ''), [描述, set描述] = React.useState(初?.描述 ?? '');
  const [名字自动填, set名字自动填] = React.useState(草稿?.名字自动填 ?? false);
  const [关键信息, set关键信息] = React.useState(草稿?.关键信息 ?? 初?.关键信息 ?? '');
  const [错, set错] = React.useState(''), [忙, set忙] = React.useState(false);
  const [外部模型, set外部模型] = React.useState(草稿?.外部模型 ?? 初?.外部模型 ?? { model: '', effort: '' });
  const [模型, set模型] = React.useState(草稿?.模型 ?? 初?.模型 ?? null), [模型目录, set模型目录] = React.useState(null), [模型目录错, set模型目录错] = React.useState('');
  const [分支模型, set分支模型] = React.useState(草稿?.分支模型 ?? null);
  const 外部节点值 = React.useRef(null);
  const [旧会话, set旧会话] = React.useState(null);
  const [导入来源们, set导入来源们] = React.useState([]);
  const [分支来源, set分支来源] = React.useState(null);
  const 旧会话请求 = React.useRef(null);
  const 会话预览请求 = React.useRef(null);
  React.useEffect(() => () => {
    旧会话请求.current?.abort();
    会话预览请求.current?.abort();
  }, []);
  const 分支 = 张 === 'branch';
  const 导入 = 张 === 'import';
  const 分支名 = 译('新建对话分支');
  const 导入名 = 译('导入对话');
  const 名字 = 分支 && 名字自动填 ? 默认分支名字(目标) : 输入名;
  const 外部 = 是外部(类型);
  const 自定义节点 = 译('自定义节点');
  const 类们 = 类型选项们(选项, 初?.类型 || null);
  类们.unshift({ 键: 'presets', 名: '', 题: 自定义节点, 说: 译('按岗位选预设，沿用它的 Agent 和模型。'), 能: true });
  const 开会话预览 = () => {
    会话预览请求.current?.abort();
    const 请求 = new AbortController();
    会话预览请求.current = 请求;
    return 请求.signal;
  };
  const 选旧会话 = async id => {
    const signal = 开会话预览();
    const 来源 = 旧会话.来源;
    set错('');
    set旧会话(v => ({ ...v, id, 设置: { 读着: true } }));
    try {
      const 设置 = await 读取导入会话设置(项目路径, 来源, id, signal);
      if (!signal.aborted) set旧会话(v => v?.id === id ? { ...v, 设置: 设置?.agent ? 设置 : { 错: true } } : v);
    } catch {
      if (!signal.aborted) set旧会话(v => v?.id === id ? { ...v, 设置: { 错: true } } : v);
    }
  };
  const 读分支来源 = async () => {
    const signal = 开会话预览();
    set分支来源({ 读着: true });
    try {
      const 来源 = await 读取分支来源(项目路径, 目标.上一层, signal);
      if (!signal.aborted) set分支来源(来源);
    } catch {
      if (!signal.aborted) set分支来源(null);
    }
  };
  React.useEffect(() => { if (草稿张 === 'branch') void 读分支来源(); }, []);
  const 读旧会话 = ({ 来源 = 'codex', 搜索 = '', 追加 = false, 防抖 = false } = {}) => {
    if (追加 && (旧会话.读着 || !旧会话.更多)) return;
    if (!追加) 会话预览请求.current?.abort();
    旧会话请求.current?.abort();
    const 请求 = new AbortController(), { signal } = 请求;
    旧会话请求.current = 请求;
    const 页 = 追加 ? 旧会话.页 + 1 : 0;
    set旧会话(追加 ? { ...旧会话, 读着: true, 错: '' } : { 来源, 搜索, 页, 会话们: [], 读着: true, id: '' });
    const 更新 = 改 => {
      if (!signal.aborted) set旧会话(v => signal.aborted ? v : 改(v));
    };
    const 读取 = async () => {
      try {
        const 回 = await 读取外部会话列表(项目路径, 来源, 页, 搜索, signal);
        更新(v => {
          const 已显示 = new Set(v.会话们.map(项 => 项.id));
          return { ...v, 页, 读着: false, 更多: 回.更多, 会话们: [...v.会话们, ...回.会话们.filter(项 => !已显示.has(项.id))] };
        });
      } catch (error) { 更新(v => ({ ...v, 读着: false, 错: error.message })); }
    };
    if (防抖) {
      const 定时 = setTimeout(读取, 200);
      signal.addEventListener('abort', () => clearTimeout(定时), { once: true });
    } else void 读取();
  };
  const 找导入来源 = async () => {
    旧会话请求.current?.abort();
    const 请求 = new AbortController(), { signal } = 请求;
    旧会话请求.current = 请求;
    set导入来源们([]);
    set旧会话({ 读着: true });
    try {
      const 们 = await 读取导入来源(项目路径, signal);
      if (signal.aborted) return;
      set导入来源们(们);
      const 初 = 们.find(项 => 项.key === 'codex') ?? 们.find(项 => 项.key !== 'dsh') ?? 们[0];
      if (初) 读旧会话({ 来源: 初.key });
      else set旧会话({ 读着: false });
    } catch (error) { if (!signal.aborted) set旧会话({ 读着: false, 错: error.message }); }
  };
  const 名框 = React.useRef(null);
  React.useEffect(() => {
    let 活 = true;
    let 选项次 = 0;
    const 读选项 = () => { const 次 = ++选项次; return Promise.resolve(选项们?.()).then(果 => { if (活 && 次 === 选项次) set选项(果 || {}); }).catch(() => { if (活 && 次 === 选项次) set选项({}); }); };
    void 读选项();
    const 读目录 = () => Promise.resolve((读模型目录Prop || 读模型目录)()).then(果 => { if (活) { set模型目录(果 || { groups: [] }); set模型目录错(''); } })
      .catch(error => { if (活) set模型目录错(error?.message || String(error)); });
    void 读目录();
    window.addEventListener('blueprint-models-changed', 读目录);
    window.addEventListener('blueprint-agents-changed', 读选项);
    window.addEventListener('blueprint-agents-readiness-changed', 读选项);
    window.addEventListener('blueprint-masters-changed', 读选项);
    return () => {
      活 = false;
      window.removeEventListener('blueprint-models-changed', 读目录);
      window.removeEventListener('blueprint-agents-changed', 读选项);
      window.removeEventListener('blueprint-agents-readiness-changed', 读选项);
      window.removeEventListener('blueprint-masters-changed', 读选项);
    };
  }, []);
  React.useEffect(() => {
    if (!选项 || 导入) return;
    if (分支) {
      if (外部 && 类型 !== 母节点Agent && !外部可选(选项, 类型)) { set类型(母节点Agent); set分支模型(null); }
      return;
    }
    if (张 === 'run' || 张 === 'presets' || 张 === 初?.类型 || 外部可选(选项, 张)) return;
    set张('run'); set类型('普通'); set大师(null); set挑着(false);
    set外部模型({ model: '', effort: '' });
  }, [选项, 张, 分支, 导入, 初?.类型, 类型, 母节点Agent, 外部]);
  const 自动焦点类型 = 分支 ? 'branch' : 类型;
  React.useEffect(() => { if (自动焦点类型 && (自动焦点类型 !== '专家' || 大师)) 名框.current?.focus({ preventScroll: true }); }, [自动焦点类型, 大师, 挑着, 张]);
  // 点图纸上的空白处就收起（11-22 晚用户：「点击空白处自动关闭这个界面」）：按下、松开没挪动（拖图纸不算），点在图纸里、不在面板里，
  // 也不在卡片、按钮、输入框、收件箱这些有东西的地方。收起时保留草稿。
  const 关Ref = React.useRef(关);
  关Ref.current = () => { if (!忙) 关(); };
  React.useEffect(() => {
    let 起 = null;
    const 空白 = t => t instanceof Element && t.closest('.bpc') && !面板Ref?.current?.contains(t)
      && !t.closest('button, a, input, textarea, select, label, [role=button], [contenteditable], .ntree, .bpc-inbox, .bpc-confirm-dialog');
    const 按 = e => { 起 = e.button === 0 && 空白(e.target) ? { x: e.clientX, y: e.clientY } : null; };
    const 松 = e => { if (起 && Math.hypot(e.clientX - 起.x, e.clientY - 起.y) < 5 && 空白(e.target)) 关Ref.current?.(); 起 = null; };
    document.addEventListener('pointerdown', 按, true); document.addEventListener('pointerup', 松, true);
    return () => { document.removeEventListener('pointerdown', 按, true); document.removeEventListener('pointerup', 松, true); };
  }, []);
  const [星, set星] = React.useState(读星);
  // 画布用表单数据更新虚线卡，并在选项变化时重新定位。
  React.useLayoutEffect(() => { 改了?.({ 类型: 类型 || '普通', 大师: 大师 || '', 名字: 名字.trim() }); }, [类型, 大师, 名字, 张, 类们.length, 能导入, 能分支, 选项就绪]);
  React.useLayoutEffect(() => {
    if (导入) return;
    记草稿?.({ 类型, 挑着, 张, 大师, 名字: 输入名, 名字自动填, 关键信息, 模型, 外部模型, 分支模型 });
  }, [导入, 类型, 挑着, 张, 大师, 输入名, 名字自动填, 关键信息, 模型, 外部模型, 分支模型]);
  const 切星 = 名 => set星(previous => { const 新 = { ...previous, [名]: !有星(previous, 名) }; 记星(新); return 新; });
  const 预设目录 = 选项?.大师们 || [];
  const 大师们 = 排大师([
    ...内置们().map(({ 名, 题, 说 }) => ({ ...预设目录.find(卡 => 卡.名 === 名), 名, 题, 一句: 说, Agent: 'dsh', 系统: true })),
    ...预设目录.filter(卡 => !内置大师.includes(卡.名)),
  ], 星);
  const 所选预设 = 大师 ? 大师们.find(卡 => 卡.名 === 大师) : null;
  const 预设类型 = 预设 => 是外部(预设?.Agent) ? 预设.Agent : '专家';
  const 执行者名 = 型 => Agent按类型[型]?.名 || 'DeepSeek Harness';
  const Agent可用 = 型 => !是外部(型) || 型 === 初?.类型 || 外部可选(选项, 型);
  const 步 = 张 === 'presets' && 挑着 ? 'presets' : 'info';
  const 缺分支来源 = 分支 && 分支来源?.可继承 === false;
  const 不能提交 = 忙 || 步 !== 'info' || 缺分支来源 || (分支 && 分支来源?.读着 === true)
    || (导入 && (!旧会话?.id || 旧会话.设置?.读着 === true));
  const 交 = async event => {
    event.preventDefault();
    if (不能提交) return;
    if (张 === 'presets' && 大师 !== 初?.大师 && (!所选预设 || 预设类型(所选预设) !== 类型)) {
      set错(译('这个预设已更新，请重新选择。')); set挑着(true); return;
    }
    if (外部 && 类型 !== (分支 ? 母节点Agent : 初?.类型) && !外部可选(选项, 类型)) { set错(译('{name} 尚未启用或未就绪', { name: 外部名(类型) })); return; }
    const 必须选模型 = !导入 && !方案 && (!换 || 类型 !== 初?.类型 || 大师 !== 初?.大师);
    const 原外选 = 分支 ? 分支模型 : 外部模型;
    const 外选解析 = 外部 && 外部节点值.current?.类型 === 类型 ? 外部节点值.current : null;
    const 外选 = 外选解析 ? { model: 外选解析.model, effort: 外选解析.effort } : 原外选;
    const 当前内选 = 分支 ? 分支模型 : 模型;
    const 分支原选 = 分支 && 类型 === 母节点Agent ? 分支来源?.模型 : null;
    const 内选 = 外部 ? null : 节点模型值(模型目录, 当前内选 || 分支原选, (换 ? 初?.模型 : null)
      || (类型 === '专家' ? 所选预设?.模型 : null) || 项目模型);
    const 内选档 = 模型目录?.groups?.find(g => g.id === 内选?.provider)?.models?.find(m => m.id === 内选?.model)?.reasoning?.efforts;
    const 需要外选 = 必须选模型 || (原外选?.model || '') !== (初?.外部模型?.model || '') ||
      (原外选?.effort || '') !== (初?.外部模型?.effort || '');
    if (外选解析 && 需要外选 && (!外选.model || 外选解析.待选档)) {
      set错(译(外选.model ? '请选择思考强度' : '请选择模型')); return;
    }
    if (必须选模型 && !外部 && 模型目录 && (!内选 || (内选档?.length && !内选.reasoningEffort))) {
      set错(译(内选 ? '请选择思考强度' : '请选择模型')); return;
    }
    if (换) {
      const 要 = 换类型要(换.编号, 初, { 类型, 大师, 名字, 关键信息,
        外部模型: 需要外选 ? 外选 : 初.外部模型, 模型: 必须选模型 || 模型 !== 初?.模型 ? 内选 : 初.模型 });
      if (要.错) { set错(要.错); return; }
      set忙(true); set错('');
      try { await 提交(要, 目标); 关(); 建好?.(null, 要); }
      catch (error) { set错(error?.message || String(error)); set忙(false); }
      return;
    }
    const 要 = 导入 ? { 动作: '导入外部会话', 上一层: 目标.上一层, 来源: 旧会话.来源, id: 旧会话.id } : 分支
      ? (名字.trim() ? { 动作: '新建对话分支', 上一层: 目标.上一层, 类型,
        ...(!名字自动填 ? { 名字: 名字.trim() } : {}),
        ...(分支来源?.源会话 ? { 源会话: 分支来源.源会话 } : {}),
        ...(分支来源?.截至 ? { 截至: 分支来源.截至 } : {}),
        ...(分支来源?.截至序号 != null ? { 截至序号: 分支来源.截至序号 } : {}),
        ...(外部 && (外选?.model || 外选?.effort) ? { 外部模型: 外选 } : {}),
        ...(!外部 && 内选 ? { 模型: 内选 } : {}) } : { 错: 译('要写名字') })
      : 加节点要(目标.上一层, { 类型, 大师, 名字, 描述: 方案 ? 描述 : undefined, 关键信息, 外部模型: 外选, 模型: 方案 ? null : 内选 });
    if (要.错) { set错(要.错); return; }
    set忙(true); set错('');
    try { const 编号 = await 提交(要, 目标); 清草稿(); 建好?.(编号, 要); 关(); }
    catch (error) { set错(error?.message || String(error)); set忙(false); }
  };
  // 卡头上类型字后面写它建好后的编号，照图纸上节点卡的样子（常规 N3）；方案里的确认了才有号。
  const 号 = 换 ? String(换.编号) : 方案 ? (初?.编号 || 译('待定')) : 预计编号(目标.节点们, 选项?.下一个编号);
  const 卡模型 = 类型 === '专家' ? 所选预设?.模型 : null;
  const 题 = 换 ? { 题: 译('改节点「{name}」', { name: 初?.名字 || 换.编号 }), 位: 译('还没开工，类型也能换') }
    : 同层 ? { 题: 译('新建同级节点'), 位: 译('母节点「{name}」', { name: 母节点名 }) } : 面板题(目标.上一层, 目标.名字, 方案);
  if (!换 && !方案 && 目标.上一层 == null) 题.位 = '';
  // 左边选、右边填（11-22 晚样稿乙）；11-23 起左边那一列拆出面板、变成悬浮的节点卡（见下面 return 前的说明）。面板底下：左边一句提醒（有错就换成错），右边取消、建好。
  // 自动填进去的名字（上一位大师名、spark、plan）跟着换；spark、plan 默认就叫这个名字。
  const 能换名 = !名字.trim() || 名字 === 大师 || 内置大师.includes(名字) || (分支 && 名字自动填);
  const 换名 = 新 => { if (能换名) set名字(新); };
  const 挑预设 = 预设 => {
    const 型 = 预设类型(预设);
    if (!Agent可用(型)) { set错(译('{name} 尚未启用或未就绪', { name: 外部名(型) })); return; }
    set类型(型); set大师(预设.名); set挑着(false); set错('');
    set模型(null); set外部模型({ model: '', effort: '' });
    换名(预设.名);
  };
  const 选张 = k => {
    if (张 === k) {
      set错('');
      if (分支 && (错 || 缺分支来源)) void 读分支来源();
      return;
    }
    if (导入) 旧会话请求.current?.abort();
    会话预览请求.current?.abort();
    set张(k); set挑着(k === 'presets');
    set类型(k === 'branch' ? 母节点Agent : 是外部(k) ? k : '普通'); set大师(null);
    set名字自动填(k === 'branch' && 能换名);
    换名('');
    set外部模型({ model: '', effort: '' }); set分支模型(null); set错('');
    if (k === 'import') void 找导入来源();
    if (k === 'branch') void 读分支来源();
  };
  const 行 = x => {
    const 标志 = x.类型 && 节点标志?.(x.类型);
    const 名 = x.键 === 'run' && 张 === 'run' ? `dsh · ${大师 || 类型字.普通}`
      : x.键 === 'presets' && 张 === 'presets' && 大师 && !挑着 ? 执行者名(类型) : x.名;
    return h('button', { key: x.键, type: 'button', className: 'bpc-add-kind',
      'data-preset-card': x.键 === 'presets' ? '' : undefined,
      'aria-pressed': 张 === x.键, disabled: 忙 || !x.能, onClick: () => 选张(x.键) },
      h('i', { className: 'bpc-add-kind-spine', 'aria-hidden': true }),
      h('span', { className: 'bpc-add-kind-head' }, 名, h('b', null, 号)),
      h('b', { className: 'bpc-add-kind-name' + (标志 ? ' has-agent-logo' : ''),
        style: 标志 ? { '--node-agent-logo': `url(${标志})` } : undefined }, x.题),
      h('span', { className: 'bpc-add-kind-say' }, x.说));
  };
  const 卡片们 = 类们.map(行);
  if (能分支) 卡片们.splice(1, 0, h('div', { key: '节点分割线', className: 'bpc-add-kind-divider', role: 'separator' }));
  const 对话操作 = (键, 名称, 说明, 图标) => h('button', {
    type: 'button', className: 'bpc-add-conversation-action', 'data-conversation-action': 键,
    'aria-pressed': 张 === 键, title: 说明, disabled: 忙, onClick: () => 选张(键),
  }, h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', 'aria-hidden': true, focusable: 'false' },
    h('path', { d: 图标, fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' })),
  h('span', null, 名称));
  const 名字栏 = h('label', null, h('span', null, 译('名字')),
    h('input', { ref: 名框, value: 名字, maxLength: 分支 ? 分支名字上限 : 40, autoComplete: 'off', placeholder: 译('几个字，比如：关卡设计'),
      onChange: e => { set名字自动填(false); set名字(e.target.value); } }));
  const 母节点 = 分支 && 类型 === 母节点Agent ? 目标.节点们?.find(n => n.node_id === 目标.上一层) : null;
  const 继承项目模型 = 项目模型 || 模型目录?.default;
  const 分支Agent们 = 分支 ? 类型选项们(选项 ?? { 外部们: 外部 ? [{ 键: Agent按类型[类型].executor }] : [] }, 母节点Agent) : [];
  const 导入设置 = 旧会话?.设置;
  const 导入Agent = 导入设置?.agent || 导入来源们.find(项 => 项.key === 旧会话?.来源)?.名;
  const 右 = 导入 ? h('div', { className: 'bpc-add-step bpc-add-import' }, ...外部会话选择(h, { ...旧会话, 忙, 来源们: 导入来源们 }, {
    选来源: 来源 => { set错(''); 读旧会话({ 来源, 搜索: 旧会话.搜索 }); },
    改搜索: 搜索 => { set错(''); 读旧会话({ 来源: 旧会话.来源, 搜索, 防抖: true }); },
    选会话: 选旧会话,
    加载更多: () => 读旧会话({ 来源: 旧会话.来源, 搜索: 旧会话.搜索, 追加: true }),
    重试: () => 旧会话.来源 ? 读旧会话({ 来源: 旧会话.来源, 搜索: 旧会话.搜索 }) : void 找导入来源(),
  }), 旧会话?.id ? h('div', { className: 'bpc-add-conversation-summary', role: 'status' },
    h('dl', null,
      h('div', null, h('dt', null, 'Agent'), h('dd', null, 导入Agent)),
      !导入设置?.读着 && !导入设置?.错 ? [
        h('div', { key: 'model' }, h('dt', null, 译('模型')), h('dd', null, 导入设置?.model || 译('历史未记录'))),
        h('div', { key: 'effort' }, h('dt', null, 译('思考强度')), h('dd', null, 导入设置?.effort || 译('历史未记录'))),
      ] : null),
    导入设置?.读着 || 导入设置?.错 ? h('p', { className: 'bpc-add-note' },
      导入设置.读着 ? 译('正在读取会话设置…') : 译('暂时无法读取历史模型设置。')) : null) : null) : 分支 ? h('div', { className: 'bpc-add-step' },
    h('p', { className: 'bpc-add-conversation-summary', role: 'status' },
      分支来源?.读着 ? 译('正在读取分支来源…') : 缺分支来源 ? 译('此节点还没有完成过一轮对话。')
        : 译('承接「{name}」最后完成的一轮对话', { name: 母节点名 }),
      Number.isFinite(分支来源?.时间) ? h('time', { dateTime: new Date(分支来源.时间).toISOString() },
        new Date(分支来源.时间).toLocaleString(地区(), { dateStyle: 'short', timeStyle: 'short' })) : null),
    名字栏,
    h('div', { className: 'bpc-add-branch-options' },
      h('div', { className: 'bpc-add-pick' },
        h('label', null, h('span', null, 'Agent'),
          h('select', { value: 类型, disabled: 忙, onChange: e => {
            set类型(e.target.value); set分支模型(null); set错('');
          } }, 分支Agent们.map(项 =>
            h('option', { key: 项.键, value: 项.类型 }, 项.题))))),
      外部 ? h(外部模型选择, { key: 类型, 类型, 选: 分支模型, set选: set分支模型, 可选: !忙, 分支: true, 节点值Ref: 外部节点值,
        继承模型: 母节点?.外部当前模型, 继承设置: 母节点?.外部模型, 项目路径, 会话: 母节点?.会话 })
        : h(节点模型块, { 目录: 模型目录, 目录错: 模型目录错, 选: 分支模型 || (类型 === 母节点Agent ? 分支来源?.模型 || 母节点?.模型 : null), set选: set分支模型, 节点级: true,
            继承模型: (类型 === 母节点Agent ? 分支来源?.模型 || 母节点?.模型 : null) || 继承项目模型 })))
    : 步 === 'presets' ? h('div', { className: 'bpc-add-step bpc-add-presets' },
      h('div', { className: 'bpc-add-lead bpc-add-preset-heading' }, h('b', null, 自定义节点),
        h('button', { type: 'button', className: 'bpc-add-new-preset', onClick: 新建自定义节点 }, 译('＋ 新建自定义节点'))),
      !选项 ? h('p', { className: 'bpc-add-note', role: 'status' }, 译('正在读取…'))
        : h('div', { className: 'bpc-add-masters', role: 'list', 'aria-label': 自定义节点 },
          大师们.map(预设 => {
            const 型 = 预设类型(预设), 亮 = 有星(星, 预设.名);
            return h('div', { key: 预设.名, role: 'listitem', className: 'bpc-add-master', 'data-star': 亮 ? '' : undefined },
              h('button', { type: 'button', className: 'bpc-add-master-pick', 'aria-pressed': 大师 === 预设.名, onClick: () => 挑预设(预设) },
                h('b', null, 预设.题 || 预设.名,
                  预设.系统 ? h('small', { className: 'bpc-add-system' }, 译('系统自带')) : null,
                  h('small', { className: 'bpc-add-system' }, 执行者名(型), Agent可用(型) ? '' : ' · ' + 译('未就绪'))),
                预设.一句 ? h('span', null, 预设.一句) : null),
              h('button', { type: 'button', className: 'bpc-add-star', 'aria-pressed': 亮, 'aria-label': 亮 ? 译('取消星标「{name}」', { name: 预设.名 }) : 译('星标「{name}」', { name: 预设.名 }),
                title: 亮 ? 译('取消星标') : 译('星标：排到最上面'), onClick: () => 切星(预设.名) }, 亮 ? '★' : '☆'));
          })))
    : h('div', { className: 'bpc-add-step' },
      张 === 'presets' ? h('p', { className: 'bpc-add-lead' },
        h('b', null, 所选预设?.题 || 大师), h('span', null, 执行者名(类型)),
        h('button', { type: 'button', className: 'bpc-add-back', onClick: () => { set挑着(true); set错(''); } }, 译('换一个'))) : null,
      外部 && !方案 ? h(外部模型选择, { key: 类型, 类型, 选: 外部模型, set选: set外部模型, 项目路径, 节点值Ref: 外部节点值, 继承设置: 所选预设?.外部模型们?.[类型],
        继承模型: 初?.类型 === 类型 ? 初.外部当前模型 : null, 会话: 初?.类型 === 类型 ? 初.会话 : null,
        可选: Agent可用(类型) }) : null,
      !外部 && !方案 ? h(节点模型块, { 目录: 模型目录, 目录错: 模型目录错, 选: 模型, set选: set模型, 节点级: true,
        继承模型: 初?.模型 || 卡模型 || 继承项目模型,
        偏档: 类型 === '专家' && 内置大师.includes(大师) ? 'low' : 'high' }) : null,
      名字栏,
      // 卡上那一行描述不再另写（11-22 晚用户）：新建的取关键信息第一行；方案里的一项是提方案的节点写的，照旧能改。
      方案 ? h('label', null, h('span', null, 译('描述'), h('small', null, 译('一句话，写在卡上'))),
        h('input', { value: 描述, maxLength: 25, autoComplete: 'off', placeholder: 译('它管什么，比如：做每一关的地图和难度'), onChange: e => set描述(e.target.value) })) : null,
      方案 ? h('p', { className: 'bpc-add-note' }, 译('这是还没确认的方案：你点方案旁边的「确认」它才建出来，建好以后由提方案的那个节点给它写好文件、让它开工。'))
        : h('label', { className: 'bpc-add-grow' }, h('span', null, 译('关键信息'), h('small', null, 译('它一开始就会读到'))),
          h('textarea', { value: 关键信息, maxLength: 4000, placeholder: 译('要做成什么样、边界在哪、交什么。几句话就行'), onChange: e => set关键信息(e.target.value),
            onKeyDown: e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.currentTarget.form.requestSubmit(); } } })));
  // 11-23 用户：「把节点分开，变成一个磁块悬浮，最右侧还是一个界面……节点的设计与 blueprint 的节点完全一样」，挑了磁块样稿甲（`草稿/驾驶舱/加节点磁块样稿-2026-11-23.html`）：
  // 几种节点各是一张悬浮的节点卡、竖着一列，图纸从新节点（虚线卡）用直角线分给每一张；选中的那张再连一条直角线到右边的面板。
  // 外面这一层只管摆（画布按它定位、看点在不在它里面）；中间空着的地方点下去算点在图纸上。
  const 设置名 = 译('Agent 管理');
  return h('aside', { ref: 面板Ref, className: 'bpc-add-float', 'data-has-conversation-actions': 能导入 || 能分支 ? '' : undefined,
    'data-options-ready': 选项就绪 ? '' : undefined, 'aria-label': 译('加一个节点'),
    onKeyDown: event => { event.stopPropagation(); if (event.key === 'Escape') { event.preventDefault(); 关Ref.current(); } },
    onPointerDown: event => event.stopPropagation() },
    h('div', { className: 'bpc-add-choices' },
      能导入 ? 对话操作('import', 导入名, 译('把旧对话导入为一个节点。'), 'M8 2v7m-3-3 3 3 3-3M2.5 9.5v3a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-3') : null,
      h('div', { className: 'bpc-add-kinds', role: 'group', 'aria-label': 译('选一种'), onScroll: 选项滚动 }, 卡片们,
        h('button', { type: 'button', className: 'bpc-add bpc-add-agent-settings', title: 设置名, 'aria-label': 设置名,
          disabled: 忙, onClick: 打开Agent管理 },
          h('svg', { width: 12, height: 12, viewBox: '0 0 16 16', 'aria-hidden': true, focusable: 'false' },
            h('path', { d: 'M10.6 2.2a3.4 3.4 0 0 0-3.9 4.5L2.4 11a1.3 1.3 0 0 0 1.9 1.9l4.3-4.3a3.4 3.4 0 0 0 4.5-3.9l-2 2-1.9-.5-.5-1.9Z',
              fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinejoin: 'round' })),
          设置名)),
      能分支 ? 对话操作('branch', 同层 ? 译('从母节点分支') : 译('从此节点分支'),
        译('承接「{name}」最后完成的一轮对话', { name: 母节点名 }), 'M4 3v10m0-4c0-3 2-4 4-4h4m-2.5-2.5L12 5 9.5 7.5') : null),
    h('section', { className: 'bpc-add-panel', 'data-branch': 分支 ? '' : undefined },
    h('header', null,
      h('strong', null, 导入 ? 导入名 : 分支 ? 分支名 : 题.题), 题.位 ? h('span', null, 题.位) : null,
      h('button', { type: 'button', disabled: 忙, onClick: () => 关Ref.current(), 'aria-label': 译('关闭') }, '×')),
    h('form', { className: 'bpc-add-body', onSubmit: 交, noValidate: true },
      h('div', { className: 'bpc-add-side' }, 右),
      h('div', { className: 'bpc-add-foot' },
        错 ? h('p', { className: 'bpc-add-error', role: 'alert' }, 错) : h('p', { className: 'bpc-add-note' }, 导入 ? 译('导入后，发一句话就能继续。') : 换 ? 译('改好以后照旧停着，点开始它才动') : 方案 ? 译('方案确认后才建') : 译('建好先停着，点开始它才动')),
        方案?.键 != null && 新增 ? h('button', { type: 'button', className: 'bpc-add-more', onClick: 新增 }, 译('＋ 新增节点')) : null,
        h('button', { type: 'button', disabled: 忙, onClick: () => { 清草稿(); 关(); } }, 译('取消')),
        h('button', { type: 'submit', className: 'is-primary', disabled: 不能提交 }, 导入 ? (忙 ? 译('正在导入…') : 译('导入为新节点'))
          : 忙 ? (换 ? 译('正在改…') : 译('正在建…')) : 换 ? 译('改好') : 方案?.键 != null ? 译('改好') : 方案 ? 译('加进方案') : 译('建好'))))));
}

// 拖动（自由蓝图设计稿第四节；横排时同一层是一列，排先后照上下）：「拖动就是拖动，就是系统节点图的系统运维的那个结构变了」）：
// 拖到另一张卡上＝挪到它后面（排在最后）；拖到最上面一排＝成又一个根；拖到同一排两张卡之间＝排先后。它后面的节点跟着走。
// 拖动只改图上的结构（POST 挪节点），节点不停、不重开。照 DESIGN_GUIDE「拖动跟手，停下再吸附」：拿起来离纸，整棵子树跟着手走，
// 落点那张卡描一圈、或两张卡之间亮一道竖条；松手滑过去，等新的一版画出来原地换成真位置；没挪成就滑回去。

const 能排位 = 节 => !!节 && !节.灰 && !节.队员;

/**
 * 手在 `点`（图纸坐标）松开会落在哪：`{ 上一层, 序? }`（上一层 null＝根；序是挪过去以后在那一排里排第几，从 0 起），落不了 → null。
 * `果` 是 `排台树` 的结果；`尺` 给宽高；`拖的` 是拿起来那张卡的 id；`vis` 是图上的节点。
 * 11-24 用户：「我放在右边的时候才应该在右边出现，我放在这里应该是上下调顺序」——
 * 1. 手在一张卡上（不是自己、不是自己后面的）→ 排进那张卡所在的那一排：手过了卡的中线排在它后面，没过排在它前面。
 * 2. 手在一张还没有后面节点的卡的后面那块空地上（竖排是下面，横排是右边，一张卡那么远）→ 接到它后面。
 * 3. 手在某一排的高度里、左右落在那一排的范围里（两头各多放一张拖着的卡那么远）→ 那一排的上一层，序照手左边有几张卡（不算自己）。
 *    好几排都够得着，挑离手最近的那一排。比最上面一排还高，也算最上面一排（成根）。
 * 11-26 用户：「这个识别区域极小，我放到这么明显的意图位置都没有对应的位置出来」——画布传进来的 `点` 是拖着的那张卡的中心，不是鼠标那一点；
 * 两头只多放半道缝时，卡挨着一排的头尾放，中心早出了那一排。
 * 挪完和原来一样（同一个上一层、同一个位置）→ null。
 */
function 落点(点, { 果, 尺, 拖的, vis, 规格 = {} }) {
  if (!果?.pos || !拖的) return null;
  const 竖 = (果.方向 || '竖') !== '横';
  const 不能 = new Set(连下面(vis, 拖的));
  // 方案里的灰节点（段二）还没建出来：拖不动，也不能落到它们上面、不算进排位。
  // 队员（11-27）也不能当落点：它后面不接节点。
  for (const n of vis) if (n.灰 || n.队员) 不能.add(n.node_id);
  const byId = new Map(vis.map(n => [n.node_id, n]));
  const 我 = byId.get(拖的);
  if (!能排位(我)) return null;
  const 盒 = id => { const p = 果.pos[id], n = byId.get(id); return p && n ? { x: p.x, y: p.y, w: 尺.宽(n), h: 尺.高(n) } : null; };
  const 交 = 竖 ? 点.x : 点.y, 深 = 竖 ? 点.y : 点.x;
  const 中点 = b => 竖 ? b.x + b.w / 2 : b.y + b.h / 2;
  const 组们 = (果.组们 || []).filter(组 => 组.上一层 === null || !不能.has(组.上一层))
    .map(组 => ({ ...组, 们: 组.们.filter(id => id === 拖的 || !byId.get(id)?.灰) })).filter(组 => 组.们.length);
  const 原上 = 我.上一层 ?? null;
  /** 排进 `组` 的第 `序` 个；和原来一样就算没挪。 */
  const 排进 = (组, 序) => 组.上一层 === 原上 && 组.们.filter(id => 能排位(byId.get(id))).indexOf(拖的) === 序 ? null : { 上一层: 组.上一层, 序 };
  const 序Of = 组 => 组.们.filter(id => id !== 拖的 && 能排位(byId.get(id))).filter(id => { const b = 盒(id); return b && 中点(b) < 交; }).length;
  // 1. 在卡上：排进那张卡的那一排
  for (const n of vis) {
    if (不能.has(n.node_id)) continue;
    const b = 盒(n.node_id);
    if (!b || 点.x < b.x || 点.x > b.x + b.w || 点.y < b.y || 点.y > b.y + b.h) continue;
    const 组 = 组们.find(组 => 组.们.includes(n.node_id));
    return 组 ? 排进(组, 序Of(组)) : null;
  }
  // 2. 在一张还没有后面节点的卡后面那块空地上：接到它后面
  const 层距 = (竖 ? 规格.层距 : 规格.横层距) ?? (竖 ? 56 : 72), 我深 = 竖 ? 尺.高(我) : 尺.宽(我);
  for (const n of vis) {
    if (不能.has(n.node_id)) continue;
    if (组们.some(组 => 组.上一层 === n.node_id && 组.们.some(id => id !== 拖的))) continue;
    const b = 盒(n.node_id);
    if (!b) continue;
    const 交起 = 竖 ? b.x : b.y, 交止 = 交起 + (竖 ? b.w : b.h), 深止 = 竖 ? b.y + b.h : b.x + b.w;
    if (交 >= 交起 && 交 <= 交止 && 深 > 深止 && 深 <= 深止 + 层距 + 我深) return n.node_id === 原上 ? null : { 上一层: n.node_id };
  }
  // 3. 在某一排（横排时是某一列）里：深＝往后长的方向，交＝同一层并排的方向。
  const 缝 = ((竖 ? 规格.列缝 : 规格.行缝) ?? (竖 ? 24 : 16)) + (竖 ? 尺.宽(我) : 尺.高(我)), 层余 = 层距 / 2;
  const 离 = 组 => Math.max(0, 组.交起 - 交, 交 - 组.交止);
  let 中 = 组们.filter(组 => 深 >= 组.深起 - 层余 && 深 <= 组.深起 + 组.深长 + 层余 && 离(组) <= 缝)
    .sort((a, b) => 离(a) - 离(b))[0];
  const 根组 = 组们.find(组 => 组.上一层 === null);
  if (!中 && 根组 && 深 <= 根组.深起 + 根组.深长) 中 = 根组;
  if (!中) return null;
  return 排进(中, 序Of(中));
}

/** 落点那一道条画在哪（图纸坐标）：那一排第 `序` 张卡前面的缝里；序在最后就在最后一张后面。竖排是竖条，横排是横条。 */
function 竖条位(落, { 果, 尺, 拖的, vis, 规格 = {} }) {
  if (!落 || 落.序 == null) return null;
  const 竖 = (果.方向 || '竖') !== '横';
  const 组 = (果.组们 || []).find(组 => 组.上一层 === 落.上一层);
  if (!组) return null;
  const byId = new Map(vis.map(n => [n.node_id, n]));
  const 余 = 组.们.filter(id => id !== 拖的 && 能排位(byId.get(id)));
  const 半 = ((竖 ? 规格.列缝 : 规格.行缝) ?? (竖 ? 24 : 16)) / 2;
  const 起 = id => 竖 ? 果.pos[id].x : 果.pos[id].y, 止 = id => 起(id) + (竖 ? 尺.宽(byId.get(id)) : 尺.高(byId.get(id)));
  const c = !余.length ? 组.交起 - 半 : 落.序 < 余.length ? 起(余[落.序]) - 半 : 止(余[余.length - 1]) + 半;
  return 竖 ? { x: Math.round(c), y: 组.深起, h: 组.深长 } : { y: Math.round(c), x: 组.深起, w: 组.深长 };
}

/**
 * 虚座位（11-24 用户：「放在哪里哪里就出现一个虚的座位，让用户知道现在拖到哪里了」）：松手以后它会坐在哪，画成和它一样大的一张虚卡（图纸坐标）。
 * 回 `{ x, y, w, h, 让: [{ id, dx, dy }] }`；`让` 是给虚座位腾地方要挪开的卡（插进一排时，后面的卡连同它们后面的节点往后让一个位子）。
 * - 落在一张卡上（挪到它后面、排最后）：它后面已经有节点，就坐在那一排最后一张的后面；还没有，就坐在它正后面一层、和它对齐。
 * - 落在一排里第 `序` 个：坐在原来第 `序` 张卡的位置，那张和它右边（横排是下边）的都让开。
 */
function 虚座位(落, { 果, 尺, 拖的, vis, 规格 = {} }) {
  if (!落 || !果?.pos) return null;
  const 竖 = (果.方向 || '竖') !== '横';
  const byId = new Map(vis.map(n => [n.node_id, n]));
  const 我 = byId.get(拖的);
  if (!我) return null;
  const w = 尺.宽(我), h = 尺.高(我), 我交 = 竖 ? w : h;
  const 缝 = (竖 ? 规格.列缝 : 规格.行缝) ?? (竖 ? 24 : 16), 层距 = (竖 ? 规格.层距 : 规格.横层距) ?? (竖 ? 56 : 72);
  const 盒 = id => { const p = 果.pos[id], n = byId.get(id); return p && n ? { x: p.x, y: p.y, w: 尺.宽(n), h: 尺.高(n) } : null; };
  const 起 = b => 竖 ? b.x : b.y, 止 = b => 竖 ? b.x + b.w : b.y + b.h;
  const 座 = (交, 深) => 竖 ? { x: Math.round(交), y: Math.round(深), w, h } : { x: Math.round(深), y: Math.round(交), w, h };
  const 组 = (果.组们 || []).find(组 => 组.上一层 === (落.上一层 ?? null));
  const 余 = (组?.们 || []).filter(id => id !== 拖的 && !byId.get(id)?.灰 && 盒(id));
  if (落.序 == null && !余.length) {
    const 父 = 盒(落.上一层);
    if (!父) return null;
    const 中 = 竖 ? 父.x + 父.w / 2 : 父.y + 父.h / 2;
    return { ...座(中 - 我交 / 2, (竖 ? 父.y + 父.h : 父.x + 父.w) + 层距), 让: [] };
  }
  if (!组) return null;
  // 队员始终排在正式节点后面。预览保留它们的卡位，提交的序号只算正式节点。
  const 序 = Math.min(落.序 ?? Infinity, 余.filter(id => 能排位(byId.get(id))).length);
  // 同一排里调顺序：它原来那个位子合上（后面的往前补），再给虚座位让开一个位子；看上去就是在换位置。
  const 移 = 我交 + 缝, 原位 = 组.们.indexOf(拖的), 同排 = 原位 >= 0 && 果.pos[拖的];
  const 补 = id => 同排 && 起(盒(id)) > 起(盒(拖的)) ? -移 : 0;
  const 交 = !余.length ? 组.交起 : 序 < 余.length ? 起(盒(余[序])) + 补(余[序]) : 止(盒(余[余.length - 1])) + 补(余[余.length - 1]) + 缝;
  const 让 = [];
  const 不动 = new Set(连下面(vis, 拖的));
  余.forEach((id, k) => {
    const d = 补(id) + (k >= 序 ? 移 : 0);
    if (d) for (const 跟 of 连下面(vis, id)) if (!不动.has(跟)) 让.push(竖 ? { id: 跟, dx: d, dy: 0 } : { id: 跟, dx: 0, dy: d });
  });
  return { ...座(交, 组.深起), 让 };
}

/**
 * 装到图纸的 stage 上。`缩放()` 给镜头倍数；`挪(编号, { 上一层, 序? })` 发 挪节点，成了 resolve；
 * `跟线(开)` 拖着时让连线跟着砖走。每次画完调一次 `摆({ 果, 尺, vis })`。
 */
function 创建拖节点({ stage, 缩放 = () => 1, 挪, 跟线 = () => {}, 规格 = () => ({}) }) {
  let 现 = { 果: null, 尺: null, vis: [] }, 拖 = null, 等 = null;
  const 生命周期 = new AbortController();
  const 慢 = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const 座 = document.createElement('div');
  座.className = 'bpc-drop-seat';
  座.setAttribute('aria-hidden', 'true');
  const 提示 = document.createElement('span');
  提示.className = 'bpc-team-drag-note';
  提示.setAttribute('role', 'status');
  let 砖们 = new Map(), 让开的 = new Map(), 描框 = null, 上次预览 = null;
  let 帧 = 0, 等待计时 = 0, 显钮 = 0, 提示计时 = 0, 回完 = null;
  const 场 = 手 => ({ ...现, 拖的: 手.id, 规格: 规格() });

  function 标(手) {
    const 落 = 手?.落, 目标 = 落?.序 == null && 落 ? 砖们.get(落.上一层) : null;
    if (描框 !== 目标) {
      描框?.classList.remove('bpc-drop-target');
      目标?.classList.add('bpc-drop-target');
      描框 = 目标;
    }
    const 键 = 落 ? JSON.stringify([手.id, 落.上一层, 落.序]) : '';
    if (上次预览?.现 === 现 && 上次预览.键 === 键) return 上次预览.位;
    const 位 = 落 ? 虚座位(落, 场(手)) : null;
    上次预览 = { 现, 键, 位 };
    const 要让 = new Map();
    for (const { id, dx, dy } of 位?.让 || []) {
      const el = 砖们.get(id);
      if (el) 要让.set(el, `translate3d(${dx}px,${dy}px,0)`);
    }
    for (const el of 让开的.keys()) if (!要让.has(el)) {
      el.style.transform = '';
      el.classList.remove('bpc-make-room');
    }
    for (const [el, transform] of 要让) if (让开的.get(el) !== transform) {
      el.classList.add('bpc-make-room');
      el.style.transform = transform;
    }
    让开的 = 要让;
    if (位) {
      座.style.cssText = `left:${位.x}px;top:${位.y}px;width:${位.w}px;height:${位.h}px`;
      if (!座.isConnected) stage.appendChild(座);
      座.classList.add('is-on');
    } else 座.remove();
    return 位;
  }

  function 显示提示(手) {
    const 卡 = 砖们.get(手.id);
    if (!卡) return;
    clearTimeout(提示计时);
    const 视口 = stage.closest('.bpc-viewport');
    提示.toggleAttribute('data-below', !!视口 && 卡.getBoundingClientRect().top - 视口.getBoundingClientRect().top < 36);
    提示.textContent = 译('team 节点无法拖动');
    卡.appendChild(提示);
    提示计时 = setTimeout(() => 提示.remove(), 1600);
  }

  function 跟手(手) {
    const transform = `translate3d(${手.dx}px,${手.dy}px,0)`;
    for (const [id, el] of 手.砖们) {
      el.classList.add(id === 手.id ? 'bpc-lift' : 'bpc-shift');
      if (el.style.transform !== transform) el.style.transform = transform;
    }
  }

  function 收(手, 退回 = false) {
    标(null);
    stage.classList.remove('bpc-dragging');
    stage.classList.add('bpc-drag-settle');
    clearTimeout(显钮);
    const 顺 = 退回 && !慢();
    for (const el of 手.砖们.values()) {
      if (顺) el.classList.add('bpc-settle');
      else el.classList.remove('bpc-lift', 'bpc-shift');
      el.style.transform = '';
    }
    回完 = () => {
      clearTimeout(显钮);
      for (const el of 手.砖们.values()) el.classList.remove('bpc-settle', 'bpc-lift', 'bpc-shift');
      stage.classList.remove('bpc-drag-settle');
      跟线(false);
      回完 = null;
    };
    显钮 = setTimeout(回完, 顺 ? 300 : 0);
  }

  function 更新拖动(手) {
    const 卡 = 现.vis.find(n => n.node_id === 手.id), 原 = 现.果?.pos?.[手.id];
    if (!原 || !卡 || !现.尺) { 手.落 = null; 标(手); return; }
    const z = 缩放() || 1;
    手.dx = (手.到x - 手.x) / z;
    手.dy = (手.到y - 手.y) / z;
    跟手(手);
    const { 宽, 高, 本高 = 高 } = 现.尺;
    手.落 = 落点({ x: 原.x + 手.dx + 宽(卡) / 2, y: 原.y + 手.dy + 本高(卡) / 2 }, 场(手));
    标(手);
  }

  function 刷新砖(手) {
    手.砖们 = new Map(连下面(现.vis, 手.id).map(id => [id, 砖们.get(id)]).filter(([, el]) => el));
  }

  function 清手() {
    const 手 = 拖;
    拖 = null;
    cancelAnimationFrame(帧);
    帧 = 0;
    手.监听.abort();
    if (stage.hasPointerCapture(手.pid)) stage.releasePointerCapture(手.pid);
    return 手;
  }

  function 结束等待(退回) {
    const 手 = 等;
    等 = null;
    clearTimeout(等待计时);
    收(手, 退回);
  }

  function 放下(e, 提交 = false) {
    if (!拖 || (e.pointerId != null && e.pointerId !== 拖.pid)) return;
    const 手 = 清手();
    if (!手.起) return;
    if (e.type === 'pointerup') {
      // 只拦截这次拖动紧接着产生的 click。按一下卡片仍然会打开对话。
      const 吞 = ev => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', 吞, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', 吞, true), 0);
    }
    if (手.队员) return;
    if (提交) {
      手.到x = e.clientX;
      手.到y = e.clientY;
      更新拖动(手);
    }
    const 位 = 提交 && 标(手);
    if (!位) { 收(手, true); return; }
    // 松手就吸附到预览座位。后台确认或回滚前，鼠标的后续移动不再推动卡片。
    const 原 = 现.果.pos[手.id];
    手.dx = 位.x - 原.x;
    手.dy = 位.y - 原.y;
    跟手(手);
    等 = 手;
    等待计时 = setTimeout(() => 结束等待(true), 4000);
    void Promise.resolve(挪(手.id, 手.落)).then(果 => {
      if (等 === 手 && 果?.挪了 === false) 结束等待(true);
    }, error => {
      if (等 !== 手) return;
      结束等待(true);
      window.alert?.(error?.message || String(error));
    });
  }

  function 移动(e) {
    const 手 = 拖;
    if (e.pointerId !== 手?.pid) return;
    if (!(e.buttons & 1)) { 放下(e); return; }
    if (!手.起) {
      if (Math.hypot(e.clientX - 手.x, e.clientY - 手.y) < 6) return;
      手.起 = true;
      // 画布可因节点状态更新重建卡片，把指针捕获放在常驻的舞台上。
      try { stage.setPointerCapture(手.pid); } catch {}
      if (手.队员) { 显示提示(手); return; }
      回完?.();
      刷新砖(手);
      stage.classList.add('bpc-dragging');
      跟线(true);
    }
    if (手.队员) return;
    手.到x = e.clientX;
    手.到y = e.clientY;
    if (!帧) 帧 = requestAnimationFrame(() => { 帧 = 0; 更新拖动(手); });
  }

  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0 || 拖 || e.target.closest('button, a, input, textarea, select, details, form')) return;
    const 砖 = e.target.closest('.nbrick');
    const 节 = 现.vis.find(n => n.node_id === 砖?.dataset.brick);
    if (!节 || 节.灰 || (等 && !节.队员)) return;
    // 避免浏览器把从卡片正文开始的手势当成文字选择。
    e.preventDefault();
    const 监听 = new AbortController();
    拖 = { id: 节.node_id, 队员: !!节.队员, x: e.clientX, y: e.clientY, 起: false, pid: e.pointerId, 落: null, 监听 };
    const 选项 = { capture: true, signal: 监听.signal };
    window.addEventListener('pointermove', 移动, 选项);
    window.addEventListener('pointerup', e => 放下(e, true), 选项);
    window.addEventListener('pointercancel', e => 放下(e), 选项);
    window.addEventListener('blur', e => 放下(e), { signal: 监听.signal });
    stage.addEventListener('lostpointercapture', e => { if (e.target === stage) 放下(e); }, 选项);
  }, { signal: 生命周期.signal });

  function 摆(结果) {
    const 换项目 = 现.project !== 结果.project;
    现 = 结果;
    if (换项目 || (拖 && !现.vis.some(n => n.node_id === 拖.id))) {
      if (拖) 放下({ type: 'reset' });
      if (换项目) {
        if (等) 结束等待(false);
        提示.remove();
      }
    }
    砖们 = new Map([...stage.querySelectorAll(':scope > .nbrick')].map(el => [el.dataset.brick, el]));
    if (拖?.起 && !拖.队员) {
      刷新砖(拖);
      更新拖动(拖);
    }
    if (!等) return;
    const n = 现.vis.find(x => x.node_id === 等.id);
    const 组 = 现.果?.组们.find(g => g.上一层 === (等.落.上一层 ?? null));
    const 正式 = new Set(现.vis.filter(能排位).map(n => n.node_id));
    const 序 = 组?.们.filter(id => 正式.has(id)).indexOf(等.id);
    const 到了 = n && (n.上一层 ?? null) === (等.落.上一层 ?? null) && (等.落.序 == null || 序 === 等.落.序);
    if (!n || 到了) { 结束等待(false); return; }
    刷新砖(等);
    跟手(等);
    标(等);
  }

  function 清理() {
    生命周期.abort();
    if (拖) 放下({ type: 'reset' });
    if (等) 结束等待(false);
    回完?.();
    clearTimeout(提示计时);
    提示.remove();
  }
  return { 摆, 清理, 拖着: () => !!(拖?.起 && !拖.队员) || !!等 };
}

// 删除（自由蓝图设计稿第三节）：后面还有节点的，一起删。先弹一个框列出会一起删掉的节点（POST 删节点预览），你确认才删。
// 确认框使用画布的 .bpc-confirm-dialog 样式。

/** 删节点预览回的 `{ 编号们, 名字们 }` 折成框里的字：标题、说明、一行一个。 */
function 删除说明({ 编号们 = [], 名字们 = [], 可回收 = false } = {}) {
  const 行们 = 编号们.map((号, i) => ({ 号: String(号), 名字: 名字们[i] || '' }));
  const 首 = 行们[0];
  return {
    标题: 首 ? 译('删除「{name}」？', { name: 首.名字 || 首.号 }) : 译('删除这个节点？'),
    说明: 可回收 ? (行们.length > 1
      ? 译('它后面的 {n} 个节点会一起移入回收站，正在跑的会先停下。', { n: 行们.length - 1 })
      : 译('正在跑的话会先停下。移入回收站后可以恢复。'))
      : 行们.length > 1 ? 译('它后面的 {n} 个节点会一起删掉，正在跑的会先停下。对话记录留着，文件夹里的文件不动。删了不能撤回。', { n: 行们.length - 1 })
      : 译('正在跑的话会先停下。对话记录留着，文件夹里的文件不动。删了不能撤回。'),
    行们,
  };
}

/** 弹框问一句；确认 → true。 */
function 确认删节点(预览) {
  const 内容 = 删除说明(预览);
  const 确认字 = 预览?.可回收 ? 译('移入回收站') : 内容.行们.length > 1 ? 译('一起删除') : 译('删除');
  return 确认节点操作({ ...内容, 确认字 });
}

function 确认永久删除节点(项) {
  return 确认节点操作({
    标题: 译('永久删除「{name}」？', { name: 项.名字 || 项.编号 }),
    说明: 译('此操作会移除回收站中的恢复备份，节点将无法恢复。'),
    确认字: 译('永久删除'),
  });
}

function 确认节点操作({ 标题, 说明, 行们 = [], 确认字 }) {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'bpc-confirm-dialog';
    dialog.setAttribute('aria-labelledby', 'bpc-delete-title');
    dialog.innerHTML = '<form method="dialog"><h2 id="bpc-delete-title"></h2><p></p><ul class="bpc-delete-list"></ul><footer><button value="cancel" autofocus></button><button value="delete"></button></footer></form>';
    dialog.querySelector('h2').textContent = 标题;
    dialog.querySelector('p').textContent = 说明;
    const 单 = dialog.querySelector('ul');
    for (const 行 of 行们) {
      const li = document.createElement('li');
      const b = document.createElement('b'); b.textContent = 行.号;
      li.append(b, document.createTextNode(' ' + 行.名字));
      单.appendChild(li);
    }
    if (行们.length < 2) 单.remove();
    const [否, 是] = dialog.querySelectorAll('button');
    否.textContent = 译('取消'); 是.textContent = 确认字;
    dialog.addEventListener('close', () => { dialog.remove(); resolve(dialog.returnValue === 'delete'); }, { once: true });
    document.body.appendChild(dialog);
    dialog.showModal();
  });
}


function 节点回收站({ React, 图上编号, 读, 提交 }) {
  const h = React.createElement;
  const 锚 = React.useRef(null), 钮 = React.useRef(null), 面板ID = React.useId();
  const [打开, set打开] = React.useState(false);
  const [条目, set条目] = React.useState(null);
  const [出错, set出错] = React.useState('');
  const [处理中, set处理中] = React.useState(false);
  const [刷新, set刷新] = React.useState(0);
  const 当前读取 = React.useRef(null);
  React.useEffect(() => {
    if (!打开) return;
    const 取消 = new AbortController();
    当前读取.current = 取消;
    set出错('');
    读(取消.signal).then(结果 => {
      if (!取消.signal.aborted) set条目(结果);
    }, error => { if (!取消.signal.aborted) set出错(error.message || 译('读取失败')); });
    return () => 取消.abort();
  }, [打开, 图上编号, 刷新]);
  React.useEffect(() => {
    if (!打开) return;
    const 确认框内 = event => event.target?.closest?.('.bpc-confirm-dialog');
    const 外点 = event => { if (!锚.current?.contains(event.target) && !确认框内(event)) set打开(false); };
    const 逃离 = event => {
      if (event.key !== 'Escape' || event.defaultPrevented || 确认框内(event)) return;
      event.preventDefault(); event.stopPropagation(); set打开(false); 钮.current?.focus();
    };
    document.addEventListener('pointerdown', 外点, true);
    document.addEventListener('keydown', 逃离, true);
    return () => {
      document.removeEventListener('pointerdown', 外点, true);
      document.removeEventListener('keydown', 逃离, true);
    };
  }, [打开]);
  const 操作 = async (动作, 项) => {
    set处理中(true);
    try {
      if (动作 === '永久删除节点' && !await 确认永久删除节点(项)) return;
      set出错('');
      const 编号们 = await 提交(动作, 项.编号);
      当前读取.current?.abort();
      set条目(旧 => 旧?.filter(项 => !编号们.includes(项.编号)) ?? null);
      set刷新(旧 => 旧 + 1);
    } catch (error) { set出错(error.message || 译('操作失败')); }
    finally { set处理中(false); }
  };
  const 名称 = 译('节点回收站');
  return h('div', { ref: 锚, className: 'bpc-trash' },
    h('button', { ref: 钮, type: 'button', className: 'bpc-trash-toggle', title: 名称, 'aria-label': 名称,
      'aria-expanded': 打开, 'aria-controls': 面板ID, onClick: () => set打开(旧 => !旧) },
    h('svg', { viewBox: '0 0 16 16', 'aria-hidden': true, fill: 'none', stroke: 'currentColor', strokeWidth: 1.2,
      strokeLinecap: 'round', strokeLinejoin: 'round' },
    h('path', { d: 'M2 4h12M6 4V2h4v2M3.5 4l.7 9.2a1 1 0 0 0 1 .8h5.6a1 1 0 0 0 1-.8l.7-9.2M6.5 6.5v5m3-5v5' })),
    h('span', null, 译('回收站'))),
    打开 ? h('section', { id: 面板ID, className: 'bpc-running-panel bpc-trash-panel', 'aria-label': 名称 },
      h('header', null, h('b', null, 名称), h('span', null, 译('这个项目'))),
      出错 ? h('p', { className: 'bpc-running-note', role: 'alert' }, 出错) : null,
      !条目 && !出错 ? h('p', { className: 'bpc-running-note', role: 'status' }, 译('正在读取…')) : null,
      条目?.length === 0 ? h('p', { className: 'bpc-running-note' }, 译('没有回收的节点')) : null,
      h('div', { className: 'bpc-running-list' }, (条目 || []).map(项 =>
        h('div', { className: 'bpc-trash-row', key: 项.编号 },
        h('div', null, h('b', { title: 项.名字 }, [项.编号, 项.名字].filter(Boolean).join(' ')),
          项.旧记录 ? h('small', null, 译('旧记录，仅能恢复基本信息')) : null),
        h('div', { className: 'bpc-trash-actions' },
          h('button', { type: 'button', disabled: 处理中, 'aria-label': 译('恢复 {name}', { name: 项.名字 }),
            onClick: () => void 操作('恢复节点', 项) }, 译('恢复')),
          h('button', { type: 'button', className: 'bpc-trash-permanent', disabled: 处理中,
            'aria-label': 译('永久删除 {name}', { name: 项.名字 }),
            onClick: () => void 操作('永久删除节点', 项) }, 译('永久删除'))))))) : null);
}

// 主页点模板先只画预览（12-02 用户：「点开模板，一个对话都没启动，那么就不默认新建项目」「改名加节点不算开始」）：
// 点模板＝进空白页（layout 的空白页状态，回首页、开别的项目就没了），图上照模板画一棵预览树，不建文件夹。
// 加、改、挪、删都只改这一份预览；开始、对节点说、开对话这些真要干活的，才请 layout 建项目、照改过的预览整棵建出来（后台 用模板 带 节点们），再接着做。
// 预览：{ 名, 节点们: [{ 键, 名字, 类型, 大师, 接在, 描述（卡上一行）, 完整?（改过、新加的整段）, 外部模型?, 序 }], 模型? }。
// 卡上的号就是键：开始、暂停、全部开始这些按钮照号发；模板里的键本来就是 N0、N1 这样，新加的接着往下编。

const 预览卡上一行 = 话 => String(话 || '').split('\n').map(行 => 行.trim()).find(Boolean)?.slice(0, 80) || '';

/** 模板（后台 模板行：{ 名, 节点们: [{ 键, 名字, 类型, 大师, 接在, 描述 }] }）→ 预览。 */
function 开预览(模) {
  return { 名: 模.名, 模型: null, 节点们: (模.节点们 || []).map((x, i) => ({ 键: String(x.键), 名字: x.名字 || '', 类型: x.类型 || '普通', 大师: x.大师 || '',
    接在: x.接在 != null ? String(x.接在) : null, 描述: x.描述 || '', 序: i, ...(x.外部模型 ? { 外部模型: x.外部模型 } : {}) })) };
}

/** 预览 → 后台树的样子（台树 认的 `节点们`），全都没开始。 */
function 预览树Of(预) {
  return { project: '', 预览: 预.名, 节点们: Object.fromEntries(预.节点们.map(x => [x.键, { 编号: x.键, 号: x.键, 类型: x.类型, 名字: x.名字, 描述: x.描述,
    上一层: x.接在, 序: x.序, 大师: x.大师, 状态: '没开始', ...(x.外部模型 ? { 外部模型: x.外部模型 } : {}) }])) };
}

const 预览下面们 = (节们, 键) => { const 出 = [键]; for (let i = 0; i < 出.length; i++) for (const x of 节们) if (x.接在 === 出[i]) 出.push(x.键); return 出; };
const 预览新键 = 节们 => `N${Math.max(-1, ...节们.map(x => /^N(\d+)$/.exec(x.键)?.[1]).filter(v => v != null).map(Number)) + 1}`;
const 预览末序 = (节们, 接在) => Math.max(-1, ...节们.filter(x => (x.接在 || null) === (接在 || null)).map(x => Number(x.序) || 0)) + 1;

/**
 * 在预览上做一个动作：加、改、挪、删（和删之前问会一起删哪些）、项目模型、外部模型都只改预览，回 { 预览, 值 }；
 * 暂停、标记、开对话（点卡片）在预览上没东西可做；开始、对节点说这些真要干活的回 null，调用的先建项目再做。
 */
function 预览做(预, 要) {
  const 节们 = 预.节点们, 号 = 要.编号 != null ? String(要.编号) : null, 它 = 号 ? 节们.find(x => x.键 === 号) : null;
  const 换 = 新们 => ({ ...预, 节点们: 新们 });
  const 要它 = () => { if (!它) throw new Error(译('预览里没有这个节点')); return 它; };
  switch (要.动作) {
    case '加节点': {
      const 键 = 预览新键(节们), 接在 = 要.上一层 != null ? String(要.上一层) : null;
      const 完整 = String(要.关键信息 || '').trim() || String(要.描述 || '').trim();
      const 描述 = String(要.描述 ?? '').trim() || 预览卡上一行(完整);
      return { 预览: 换([...节们, { 键, 名字: String(要.名字 || '').trim(), 类型: 要.类型 || '普通', 大师: 要.类型 === '专家' ? 要.大师 || '' : '',
        接在, 描述, 完整, 序: 预览末序(节们, 接在), ...(要.外部模型 ? { 外部模型: 要.外部模型 } : {}) }]), 值: { 编号: 键 } };
    }
    case '改节点': {
      const 新 = { ...要它() };
      if (要.类型) {
        if (要.类型 !== 新.类型) delete 新.外部模型;
        新.类型 = 要.类型; 新.大师 = 要.类型 === '专家' ? 要.大师 || '' : '';
      }
      if (要.名字 != null && String(要.名字).trim()) 新.名字 = String(要.名字).trim();
      if (要.关键信息 != null) { 新.完整 = String(要.关键信息).trim(); 新.描述 = 预览卡上一行(新.完整); }
      else if (要.描述 != null) 新.描述 = String(要.描述).trim();
      if (要.外部模型) 新.外部模型 = 要.外部模型;
      else if (要.外部模型 === null) delete 新.外部模型;
      return { 预览: 换(节们.map(x => x.键 === 号 ? 新 : x)), 值: {} };
    }
    case '设外部模型': 要它(); return { 预览: 换(节们.map(x => x.键 === 号 ? { ...x, 外部模型: 要.外部模型 } : x)), 值: {} };
    case '挪节点': {
      要它();
      const 接在 = 要.上一层 != null ? String(要.上一层) : null;
      if (接在 && 预览下面们(节们, 号).includes(接在)) throw new Error(译('不能挪到它自己后面'));
      const 序 = 要.序 != null ? Number(要.序) : 预览末序(节们.filter(x => x.键 !== 号), 接在);
      return { 预览: 换(节们.map(x => x.键 === 号 ? { ...x, 接在, 序 } : x)), 值: {} };
    }
    case '删节点预览': { 要它(); const 键们 = 预览下面们(节们, 号); return { 预览: 预, 值: { 编号们: 键们, 名字们: 键们.map(k => 节们.find(x => x.键 === k)?.名字 || '') } }; }
    case '删节点': { 要它(); const 去 = new Set(预览下面们(节们, 号)); return { 预览: 换(节们.filter(x => !去.has(x.键))), 值: {} }; }
    case '设模型': return { 预览: { ...预, 模型: { provider: 要.provider, model: 要.model, ...(要.reasoningEffort ? { reasoningEffort: 要.reasoningEffort } : {}) } }, 值: {} };
    // 点卡片会请后台给它开对话（建会话）：预览上只是选中看看，不算开始。
    case '暂停': case '标记': case '开对话': return { 预览: 预, 值: {} };
    default: return null;
  }
}

/** 建项目时交给后台的节点们：同一层照序先后；没改过整段的不带描述（后台照模板里同一个键补整段）。 */
function 预览交出(预) {
  return [...预.节点们].sort((a, b) => (Number(a.序) || 0) - (Number(b.序) || 0))
    .map(x => ({ 键: x.键, 名字: x.名字, 类型: x.类型, 大师: x.大师 || null, 接在: x.接在 || null, ...(x.完整 != null ? { 描述: x.完整 } : {}) }));
}

// 分工方案（段二，工单 2.1／2.4／2.5）：节点调 propose_nodes 摆出一份待定的方案，图上画成灰的节点；
// 你在右边同一个面板里改、加、拿掉，改动整份交回（POST 改方案 `{ 号, 节点们 }`）；方案旁边一条「确认」「不要」。
// 方案里每一项：`{ 键, 名字, 类型, 大师?, 描述, 接在? }`。键是方案里的临时名；接在是已有节点的编号、或同一份方案里另一项的键，不写＝接在提的那个节点后面。
// 带 `改`（已有节点编号）的一项是改那个节点（11-25）：图上不另画卡，被改的那张画成待改。
// 带 `删`（已有节点编号）的一项是删那个节点，连后面的一起（11-26）：`{ 键, 删, 名字 }`，图上不另画卡，被删的那片画成待删；改方案时原样留着，「不删了」＝拿掉这一项。
// 这里只管把你的改动折成新的 节点们，不发请求。

const 方案串 = v => v == null || v === '' ? null : String(v);

/** 这份方案里还没用过的键：新1、新2…… */
function 新键(节点们 = []) {
  const 用了 = new Set(节点们.map(x => String(x.键)));
  for (let i = 1; ; i++) if (!用了.has('新' + i)) return '新' + i;
}

/** 面板交上来的值（类型、大师、名字、描述）折成方案里的一项。 */
const 项Of = (值, 旧 = {}) => {
  const 项 = { ...旧, 名字: 值.名字, 类型: 值.类型, 描述: 值.描述 || '' };
  if (值.类型 !== '普通' && (值.大师 || 旧.改)) 项.大师 = 值.大师 || '';
  else delete 项.大师;
  return 项;
};

/** 往方案里加一个，接在 `接在`（键或编号；不给就接在提的那个节点后面）。 */
function 方案加一个(节点们 = [], 值, 接在 = null) {
  const 项 = { 键: 新键(节点们), ...项Of(值) };
  if (方案串(接在)) 项.接在 = String(接在);
  return [...节点们, 项];
}

/** 改方案里的一项（名字、类型、大师、描述），键和接在不动。 */
function 方案换一个(节点们 = [], 键, 值) {
  return 节点们.map(x => String(x.键) === String(键) ? 项Of(值, x) : x);
}

/** 从方案里拿掉一项：接在它后面的，改接到它原来接的地方（它原来接在提的后面，它们也接在提的后面）。 */
function 方案拿掉(节点们 = [], 键) {
  const 它 = 节点们.find(x => String(x.键) === String(键));
  if (!它) return 节点们;
  return 节点们.filter(x => x !== 它).map(x => {
    if (String(x.接在 ?? '') !== String(键)) return x;
    const { 接在, ...余 } = x;
    return 方案串(它.接在) ? { ...余, 接在: 它.接在 } : 余;
  });
}

/**
 * 方案那一条上写的：谁提的、新建几个（`几个`）、改几个已有的（`改几个`，带 `改` 的项，11-25）、删几个（`删几个`，11-26：图上画成待删的那几张，
 * 连跟着删的后面那些；图上没折出来就数带 `删` 的项）。
 */
function 方案说明(案, 节点们 = []) {
  const 提的 = 节点们.find(n => n.node_id === String(案?.提的));
  const 项们 = 案?.节点们 || [];
  const 改几个 = 项们.filter(x => 方案串(x.改)).length;
  const 删项 = 项们.filter(x => 方案串(x.删)).length, 待删 = 节点们.filter(n => n.待删 != null && String(n.待删) === String(案?.号)).length;
  // 提的人自己也在方案里要改的话，这里写它现在的名字（改前），不写改完的。
  return { 谁: 提的 ? `${提的.号}「${提的.改前?.名字 || 提的.名字 || ''}」` : String(案?.提的 ?? ''), 几个: 项们.length - 改几个 - 删项, 改几个, 删几个: Math.max(待删, 删项) };
}
/** 方案条、确认后的提示：新建、改、删各几个，只写有的那几样（「新建 2 个、改 1 个、删 3 个」）。 */
const 方案几样 = ({ 几个 = 0, 改几个 = 0, 删几个 = 0 } = {}) => [
  几个 ? 译('新建 {n} 个', { n: 几个 }) : '', 改几个 ? 译('改 {n} 个', { n: 改几个 }) : '', 删几个 ? 译('删 {n} 个', { n: 删几个 }) : '',
].filter(Boolean).join(译('、'));

// 收件箱（段二 2.6；11-24 用户：「收件箱不需要显示内容，他只要显示节点名称，然后待回复，让他提供一个链接就好了」）：
// 一行一个等你回的节点——名字、「待回答」或「待确认」（11-25：它的收件有「答」就是待回答；只有「定」、分工方案待定是待确认），点了切到它的对话。内容都在那个节点的对话里，这里不写。
// 数据：树上的 `收件们`（待你的，`{ 号, 节点, … }`）和待定的分工方案（`方案们`，提的那个节点也在等你）。一件都没有就不画。

/** 一个节点一行，先等的在上。号们记录该行包含的收件和方案提醒。 */
function 收件分组(tree) {
  // 方案里待改的卡（11-25）画的是改完的名字；这里照它现在的名字（改前）。
  const 名 = new Map((tree?.nodes || []).filter(n => !n.灰).map(n => { const 字 = n.改前?.名字 || n.名字 || ''; return [String(n.node_id), { 谁: 字 ? `${n.号}「${字}」` : String(n.号), 号: String(n.号), 名: 字 }]; }));
  const 早 = 时 => { const t = typeof 时 === 'number' ? 时 : new Date(时).getTime(); return Number.isNaN(t) ? 0 : t; };
  const 件们 = [...(tree?.收件们 || []).map(条 => ({ 号: 条.号, 节点: String(条.节点 ?? ''), 时: 早(条.时间), 答: 条.类 === '答' })),
    ...(tree?.方案们 || []).filter(案 => !案.提醒已关闭).map(案 => ({ 号: 案.号, 节点: String(案.提的 ?? ''), 方案: String(案.号), 时: 早(案.时间) }))].sort((a, b) => a.时 - b.时);
  const 行们 = new Map();
  for (const 件 of 件们) {
    const 键 = 件.节点 || '方案:' + 件.方案;
    if (!行们.has(键)) { const 认 = 名.get(件.节点);
      行们.set(键, { 节点: 件.节点, 谁: 认?.谁 || 件.节点 || 译('分工方案'), 号: 认?.号 || 件.节点 || 件.方案 || '', 名: 认 ? 认.名 : 件.节点 ? '' : 译('分工方案'), 等: '确认', 号们: [], ...(件.方案 && !件.节点 ? { 方案: 件.方案 } : {}) }); }
    const 行 = 行们.get(键);
    if (件.号) 行.号们.push(件.号);
    if (件.答) 行.等 = '回答';
  }
  return [...行们.values()];
}
const 收件总数 = 组 => 组?.length || 0;

/** 收件箱。`组`：收件分组(tree)；`开节点(编号)`：切到那个节点的对话；`开方案(号)`：没有提的节点的分工方案才用它。
 *  11-27 用户挑了样稿甲：一条表头写「等你 几件」和两类各几件，颜色照节点状态——有待回答是橙黄，只有待确认是浅黄；
 *  每行左边一个小方块（橙黄＝待回答，浅黄＝待确认），编号单列，名字不带书名号，右边一个箭头。 */
function 收件箱({ 组, 开节点, 开方案, 关闭提醒, 正在关闭 }) {
  if (!收件总数(组)) return null;
  const 答 = 组.filter(行 => 行.等 === '回答').length, 定 = 组.length - 答;
  return h('section', { className: 'bpc-inbox', 'data-level': 答 ? '回答' : '确认', 'aria-label': 译('收件箱'), onPointerDown: e => e.stopPropagation(), onKeyDown: e => e.stopPropagation() },
    h('header', { className: 'bpc-inbox-head' }, h('b', null, 译('等你 {n}', { n: 组.length })),
      h('span', null, 答 ? h('i', { 'data-wait': '回答' }, 译('待回答'), ' ', 答) : null, 答 && 定 ? ' · ' : null, 定 ? h('i', { 'data-wait': '确认' }, 译('待确认'), ' ', 定) : null)),
    组.map(行 => h('div', { key: 行.节点 || 行.方案, className: 'bpc-inbox-row' },
      h('button', { type: 'button', className: 'bpc-inbox-pick', 'data-wait': 行.等, title: (行.谁 || '') + ' · ' + (行.等 === '回答' ? 译('待回答') : 译('待确认')), onClick: () => 行.节点 ? 开节点(行.节点) : 开方案(行.方案) },
        h('i', { className: 'bpc-inbox-mark', 'aria-label': 行.等 === '回答' ? 译('待回答') : 译('待确认') }),
        h('code', null, 行.号), h('b', null, 行.名 || 行.谁), h('span', { 'aria-hidden': 'true' }, '→')),
      h('button', { type: 'button', className: 'bpc-inbox-dismiss', title: 译('关闭提醒'), 'aria-label': 译('关闭 {name} 的提醒', { name: 行.谁 }),
        disabled: !行.号们.length || 正在关闭(行), onClick: () => 关闭提醒(行) }, '×'))));
}

// 版本叠随图纸移动。翻到历史版本后，停留片刻即可切换会话。

/** 几何：上下各最多露 3 张；露出来的一条高 54、相邻两条叠 8（叠住的那 8 下面没有字）；离原位越远越小越淡。 */
const 版本叠尺寸 = Object.freeze({ 露: 3, 条高: 54, 叠: 8, 间: 8, 缩: 0.035, 淡: 0.2, 切等: 650 });

function 版本张们(版们 = []) {
  const 排 = [...版们].sort((a, b) => a.第几版 - b.第几版);
  const 张们 = 排.map(版 => ({ 键: 'v' + 版.第几版, 种: '版', 版 }));
  const 起 = 排.findIndex(版 => 版.当前);
  // 已保存的历史版本可能存在，但当前会话尚未建立。
  if (起 < 0 && 排.length) {
    张们.push({ 键: '新', 种: '新', 版: { 第几版: 排.length + 1, 当前: true } });
    return { 张们, 起: 张们.length - 1 };
  }
  return { 张们, 起: Math.max(起, 0) };
}

/**
 * 第 i 张在焦点 焦 时摆在哪（相对卡的左上角，图纸坐标）：焦点那张在原位、整张（高 H）；
 * 上面的往上一条一条叠，下面的往下；离得越远越小越淡，超过 3 张就收在第 4 条的位置、看不见。回 { top, height, scale, opacity, z, 露 }。
 */
function 版本张位(i, 焦, H, 尺 = 版本叠尺寸) {
  const d = i - 焦, k = Math.min(Math.abs(d), 尺.露 + 1);
  if (d === 0) return { top: 0, height: H, scale: 1, opacity: 1, z: 20, 露: 'mid' };
  const 步 = 尺.条高 - 尺.叠, scale = 1 - k * 尺.缩, opacity = Math.abs(d) > 尺.露 ? 0 : 1 - (k - 1) * 尺.淡;
  if (d < 0) return { top: -尺.间 - 尺.叠 - k * 步, height: 尺.条高, scale, opacity, z: 20 - k, 露: 'up' };
  return { top: H + 尺.间 + (k - 1) * 步, height: 尺.条高, scale, opacity, z: 20 - k, 露: 'down' };
}

const 两位 = n => String(n).padStart(2, '0');
/** 11-24 10:12（今年的不写年）；认 ISO 字符串和毫秒数。 */
function 版本时间(时) {
  const t = typeof 时 === 'number' ? new Date(时) : new Date(String(时 || ''));
  if (Number.isNaN(t.getTime())) return '';
  const 年 = t.getFullYear() === new Date().getFullYear() ? '' : t.getFullYear() + '-';
  return `${年}${两位(t.getMonth() + 1)}-${两位(t.getDate())} ${两位(t.getHours())}:${两位(t.getMinutes())}`;
}
/** 最后动静：刚才、N 分钟前、N 小时前，再久写日期。 */
function 多久前(时, 现在 = Date.now()) {
  const t = typeof 时 === 'number' ? 时 : new Date(String(时 || '')).getTime();
  if (!t || Number.isNaN(t)) return '';
  const 分 = Math.round((现在 - t) / 60000);
  if (分 < 2) return 译('刚才');
  if (分 < 60) return 译('{n} 分钟前', { n: 分 });
  if (分 < 24 * 60) return 译('{n} 小时前', { n: Math.round(分 / 60) });
  return 版本时间(t);
}

/**
 * `卡`：那张卡在图纸上的 { x, y, w, h }；`号`、`名字`：这个位置；
 * `读版本()` → 版本们；`切(第几版, 那一版的会话, 这个位置所有版本的会话们)` 回 Promise（会话们给画布认左边是不是正开着这个位置）；`关()`；`提示(字)`：图上轻轻提一句。
 */
function 版本叠({ 卡, 号, 名字 = '', 读版本, 切, 关, 提示, 收起Ref }) {
  const 尺 = 版本叠尺寸, H = Math.max(84, 卡.h);
  const [版们, set版们] = React.useState(null), [焦, set焦] = React.useState(0), [展, set展] = React.useState(false), [收, set收] = React.useState(false);
  const [话, set话] = React.useState('');
  const 根 = React.useRef(null), 滚 = React.useRef({ 积: 0, 时: 0 }), 等切 = React.useRef(null), 关着 = React.useRef(false);
  const 切链 = React.useRef(Promise.resolve());
  const 已用 = React.useRef(null);
  const { 张们, 起 } = React.useMemo(() => 版本张们(版们 || []), [版们]);
  const 这张 = 张们[焦];
  // 切换按顺序落库，最后停留的版本不会被较慢的前一次请求覆盖。
  const 应用版本 = 版 => {
    const 请求 = 切链.current.catch(() => {}).then(async () => {
      if (已用.current === 版.第几版) return;
      await 切(版.第几版, 版.会话, (版们 || []).map(v => v.会话).filter(Boolean));
      已用.current = 版.第几版;
      set版们(们 => (们 || []).map(v => ({ ...v, 当前: v.第几版 === 版.第几版 })));
    });
    切链.current = 请求;
    return 请求;
  };
  // 读版本们；读到了停在现在用的那一版，下一帧散开（散开的动画从卡后面出来）。
  React.useEffect(() => {
    let 活 = true;
    读版本().then(们 => { if (!活) return; 已用.current = 们?.find?.(版 => 版.当前)?.第几版 ?? null; set版们(Array.isArray(们) ? 们 : []); }).catch(error => { if (活) { set版们([]); set话(error?.message || String(error)); } });
    return () => { 活 = false; };
  }, []);
  React.useEffect(() => { if (!版们) return; set焦(起); const 帧 = requestAnimationFrame(() => requestAnimationFrame(() => set展(true))); return () => cancelAnimationFrame(帧); }, [版们 === null]);
  React.useEffect(() => { 根.current?.focus({ preventScroll: true }); }, [版们 === null]);
  const 收起 = async () => {
    if (关着.current) return;
    关着.current = true; clearTimeout(等切.current);
    try {
      if (这张?.种 === '版') await 应用版本(这张.版);
      else await 切链.current.catch(() => {});
    } catch (error) { 关着.current = false; set话(error?.message || String(error)); return; }
    set收(true); set展(false);
    setTimeout(() => 关(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260);
  };
  React.useEffect(() => {
    if (!收起Ref) return;
    收起Ref.current = () => void 收起();
    return () => { 收起Ref.current = null; };
  });
  // 停在一版上一会儿就切过去（不是现在用的那版才切）。
  React.useEffect(() => {
    clearTimeout(等切.current);
    if (!展 || 关着.current || 这张?.种 !== '版' || 这张.版.当前) return;
    const 版 = 这张.版;
    等切.current = setTimeout(async () => {
      set话('');
      try {
        await 应用版本(版);
        提示?.(译('{name} 换成了第 {n} 版', { name: 名字 || 号, n: 版.第几版 }));
      } catch (error) { set话(error?.message || String(error)); }
    }, 尺.切等);
    return () => clearTimeout(等切.current);
  }, [焦, 展, 这张?.键, 这张?.版?.当前]);
  const 翻 = 步 => set焦(i => Math.max(0, Math.min(张们.length - 1, i + 步)));
  // 滚轮翻：攒够一格才翻一张，翻完歇一下，免得触控板一划翻过头；图纸自己的滚轮缩放这时不动（原生监听，先于图纸的）。
  React.useEffect(() => {
    const el = 根.current;
    if (!el) return;
    const 轮 = e => {
      e.preventDefault(); e.stopPropagation();
      const s = 滚.current, 现在 = performance.now();
      if (现在 - s.时 < 140) return;
      s.积 += e.deltaY;
      if (Math.abs(s.积) >= 40) { 翻(s.积 > 0 ? 1 : -1); s.积 = 0; s.时 = 现在; }
    };
    el.addEventListener('wheel', 轮, { passive: false });
    return () => el.removeEventListener('wheel', 轮);
  }, [张们.length]);
  const 键 = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); 收起(); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); 翻(-1); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); 翻(1); }
  };
  const 读中 = 版们 === null;
  const 张 = (张, i) => {
    const 位 = 展 ? 版本张位(i, 焦, H, 尺) : { top: 0, height: H, scale: 1, opacity: i === 焦 ? 1 : 0, z: i === 焦 ? 20 : 10, 露: i === 焦 ? 'mid' : 'up' };
    const 是焦 = i === 焦, 版 = 张.版, 远 = Math.abs(i - 焦);
    const style = { top: 位.top + 'px', height: 位.height + 'px', transform: `scale(${位.scale})`, opacity: 位.opacity, zIndex: 位.z,
      transitionDelay: 展 && !收 ? '0s' : `${Math.min(远, 3) * 0.03}s`, pointerEvents: 位.opacity ? 'auto' : 'none' };
    const 点 = () => { if (!是焦) set焦(i); };
    const 新 = 张.种 === '新';
    const 时 = 新 ? 译('当前会话尚未开始') : 版本时间(版.时间);
    const 动 = 新 ? '' : 版.最后动 ? 译('最后动 {t}', { t: 多久前(版.最后动) }) : '';
    return h('div', { key: 张.键, className: 'bpc-vs-card' + (版.当前 ? ' is-current' : '') + (新 ? ' is-fresh' : ''), 'data-at': 位.露, style, onClick: 点,
        role: 'button', 'aria-label': 译('第 {n} 版', { n: 版.第几版 }), 'aria-current': 版.当前 ? 'true' : undefined },
      h('div', { className: 'bpc-vs-head' },
        h('i', null, 'v' + 版.第几版),
        h('span', null, 时),
        版.当前 ? h('em', null, 译('正在用')) : 版.在跑 ? h('em', { className: 'is-run' }, 译('在后台跑')) : null),
      h('b', { className: 'bpc-vs-title' }, 新 ? (名字 || 号) : 版.标题 || 译('第 {n} 版的对话', { n: 版.第几版 })),
      是焦 ? h('p', { className: 'bpc-vs-meta' }, [动, 版.当前 ? 译('图上现在用的就是这一版') : 新 ? '' : 译('停在这里一会儿就切到这一版')].filter(Boolean).join(' · ')) : null);
  };
  return h('div', { className: 'bpc-vs', 'data-open': 展 ? '' : undefined, 'data-closing': 收 ? '' : undefined },
    h('div', { className: 'bpc-vs-dim', onPointerDown: e => { e.stopPropagation(); 收起(); } }),
    h('div', { ref: 根, className: 'bpc-vs-stack', tabIndex: -1, role: 'dialog', 'aria-label': 译('{name} 的版本', { name: 名字 || 号 }),
        style: { left: 卡.x + 'px', top: 卡.y + 'px', width: 卡.w + 'px', height: H + 'px' },
        onKeyDown: 键, onPointerDown: e => e.stopPropagation(), onClick: e => e.stopPropagation() },
      读中 || !张们.length ? h('div', { className: 'bpc-vs-card is-current', style: { top: 0, height: H + 'px' } }, h('div', { className: 'bpc-vs-head' }, h('span', null, (读中 ? 译('正在读版本…') : 译('暂无版本'))))) : 张们.map(张),
      !张们.length ? null : h('div', { className: 'bpc-vs-rail', style: { left: 卡.w + 12 + 'px' } },
        h('button', { type: 'button', disabled: 焦 <= 0, 'aria-label': 译('上一张'), onClick: () => 翻(-1) }, '↑'),
        h('b', null, `${焦 + 1} / ${张们.length}`),
        h('button', { type: 'button', disabled: 焦 >= 张们.length - 1, 'aria-label': 译('下一张'), onClick: () => 翻(1) }, '↓'),
        h('span', { className: 'bpc-vs-dots', 'aria-hidden': true }, 张们.map((x, i) => h('i', { key: x.键, 'data-on': i === 焦 ? '' : undefined, onClick: () => set焦(i) }))),
        h('small', null, h('span', null, 译('滚轮或 ↑↓ 翻')), h('span', null, 译('Esc 收起')))),
      话 ? h('p', { className: 'bpc-vs-msg', role: 'alert', style: { top: H + 8 + 'px' } }, 话) : null));
}

// 空白蓝图上的首页。11-23 用户：「主界面是一张特殊的蓝图，但本质上还是蓝图……界面上的结构只有节点，按钮，以及一下简单的文字分割线之类的装饰」
// 「旧项目与模板本质上都是一种节点，把鼠标放在固有的旧项目上，或者模板上，就会复现这个节点对应过的结构」「从卡上长出来，标题留着，模板和旧项目都放左边」
// 「按窗口高度自动算」（样稿 https://claude.ai/artifact/LApzKKRRms7cmDuRTnxhQt 第 3 版；工单 `草稿/驾驶舱/主页与模板-工单-2026-11-22.md`）。
// - 正中：两行英文主标题、一行中文副标题，下方的加号打开加节点面板。
// - 左边一列节点卡（11-23 布局甲：贴左边的一条，竖线隔开，从顶上排下来），三组：星标、最近（蓝图）、模板。每组上面一行小字和分割线；星标全摆，最近、模板每组最多 4 张（11-24 用户：「星标无限显示，最近和模板最多显示 4 个」；窗口矮了最近、模板还会更少，按这块的高度算，`首页分配`；星标多到放不下，这一列自己滚），
//   多的最后一行是「还有 N 个」，点了这一组就地展开、别的组收成一行小字；展开组占满侧栏剩余高度，卡片尺寸不变，多的在组内滚动。
// - 鼠标停在一张卡上（或键盘落在上面）：它装着的那棵树从卡的右边长出来（灰的，分工方案那种画法），正中的标题、＋、按钮淡下去；移开缩回。
//   点蓝图卡进那张蓝图；点模板卡新建一个项目，照模板整棵开出来（都停着，根先开口；11-23 用户：「默认新建一个项目」）。
// 原来背后那张神经网络（`首页神经网络.js`）不再挂：界面上只有节点、按钮、字和分割线。第一个节点建好，首页整片收起。

/** 几何（24 格的图纸上）：每组最多几张（星标不限，最近、模板 4 张）；展开填满可用高度。卡 216×44、一行 52；组头一行 24、组间 24；「还有 N 个」一行 28；上下留 24（布局甲：贴左边的一条，从顶上排下来）。灰树节点 156×36、一行 46、一列 184，离卡 48。 */
const 首页尺寸 = Object.freeze({ 每组: Object.freeze([Infinity, 4, 4]), 展开: 9, 卡宽: 216, 卡高: 44, 行: 52, 头: 24, 组间: 24, 更多: 28, 留: 24, 灰宽: 156, 灰高: 36, 灰行: 46, 灰列: 184, 离卡: 48, 拐: 24 });

/**
 * 每组摆几张（11-23 用户：「按窗口高度自动算」「每一类最多3个」）：`数们` 是每组有几张，`高` 是这块的高度。轮着一组一组加一张，加到放不下或到 3 张为止；
 * 有的组没摆全，最后要多一行「还有 N 个」，这一行也算进高度。空的组不占地方。回每组摆几张。
 */
function 首页分配(数们, 高, 尺 = 首页尺寸) {
  const 顶 = i => Array.isArray(尺.每组) ? 尺.每组[i] ?? Infinity : 尺.每组;
  // 不限张数的组（星标）不看高度，全摆；别的组在剩下的高度里轮着分。
  const 摆 = 数们.map((数, i) => 顶(i) === Infinity ? 数 : 0);
  const 有 = 数们.map(数 => 数 > 0);
  const 组数 = 有.filter(Boolean).length;
  if (!组数) return 摆;
  const 可用 = 高 - 2 * 尺.留;
  const 量 = 们 => 们.reduce((h, n, i) => !有[i] ? h : h + 尺.头 + (n ? n * 尺.行 - (尺.行 - 尺.卡高) : 0) + (n < 数们[i] ? 尺.更多 : 0), 0) + (组数 - 1) * 尺.组间;
  for (let 动了 = true; 动了;) {
    动了 = false;
    for (let i = 0; i < 数们.length; i++) {
      if (摆[i] >= Math.min(数们[i], 顶(i))) continue;
      const 试 = 摆.slice(); 试[i]++;
      if (量(试) <= 可用) { 摆[i]++; 动了 = true; }
    }
  }
  // 再挤也每组至少一张，不然那一组只剩一行字。
  return 摆.map((n, i) => 有[i] ? Math.max(n, 1) : 0);
}

/**
 * 三组：星标、最近（没加星的蓝图）、模板。正在看的这张（空白蓝图的文件夹）不列。
 * 模板那一组（11-24 用户：「模板的部分增加一个新建模板，然后每个模板右边有修改，删除，星标，三个按钮」）：`有新建` 时第一行是「新建模板」；
 * `模板星们`（加了星的模板名）排在前面，别的照原来的先后。
 */
function 首页分组(蓝图们 = [], 模板们 = [], 当前 = '', { 模板星们 = new Set(), 有新建 = false } = {}) {
  const 键 = String(当前 || '').replace(/\\/g, '/').replace(/\/+$/, '');
  const 列 = 蓝图们.filter(p => p && p.key !== 键).map(p => ({
    种: '蓝图', ...p, 路段: String(p.path || p.key || '').split(/[\\/]+/).filter(Boolean),
  }));
  const 按名 = new Map();
  for (const 卡 of 列) {
    if (!按名.has(卡.name)) 按名.set(卡.name, []);
    按名.get(卡.name).push(卡);
  }
  for (const 卡 of 列) {
    const 同名 = 按名.get(卡.name);
    let 段数 = 1;
    const 末尾 = (项, n) => 项.路段.slice(-n).join('/');
    while (段数 < 卡.路段.length && 同名.some(项 => 项 !== 卡 && 末尾(项, 段数) === 末尾(卡, 段数))) 段数++;
    const 位置 = 末尾(卡, 段数);
    卡.小字 = 同名.length > 1 ? 位置 || 卡.说明 : 卡.说明 || 位置;
  }
  return [
    { 键: '星标', 名: 译('星标'), 卡们: 列.filter(p => p.starred) },
    { 键: '最近', 名: 译('最近'), 卡们: 列.filter(p => !p.starred) },
    { 键: '模板', 名: 译('模板'), 卡们: [...(有新建 ? [{ 种: '新建', key: '模板:＋', name: 译('新建模板'), 一句: 译('打开一张空白页，自己搭') }] : []),
      ...模板们.map(t => ({ 种: '模板', key: '模板:' + t.名, name: t.名, 一句: t.一句, 系统: t.系统, 节点们: t.节点们 || [], starred: 模板星们.has(t.名) }))
        .sort((a, b) => Number(b.starred) - Number(a.starred))] },
  ];
}

const 首页类型字 = { 普通: '常规', 专家: '自定义节点', codex: 'Codex', 'claude-code': 'Claude Code' };
/** 灰树节点下面那行小字：自定义节点写它那一类的名字，其余写类型（11-30 起不再写「专家」）。 */
const 节点小字 = 节 => 节.类型 === '专家' && 节.大师 ? 节.大师 : 首页类型字[节.类型] || 节.类型 || '';

/**
 * 从卡往右横着排一棵树：卡就是根（不画），`节点们` 是 [{ 键, 名字, 类型, 大师?, 接在 }]（接在空＝最上面一排）。
 * 下一层往右一列；叶子从上往下排，父节点对着它孩子的中间。`卡`：卡在这块里的 { x, y, w, h }；`高`：这块的高度，树整体挪进上下边以内。
 * 回 { 节点们: [{ 键, 名字, 小字, x, y, 层 }], 线们: [{ d, 长, 层 }] }。
 */
function 灰树排(节点们 = [], 卡, 高, 尺 = 首页尺寸) {
  const 有 = new Set(节点们.map(x => x.键));
  const 下 = 键 => 节点们.filter(x => (键 == null ? !x.接在 || !有.has(x.接在) : x.接在 === 键));
  let 叶 = 0;
  const 层们 = new Map(), 行们 = new Map();
  const 走 = (节, 层, 路) => {
    if (路.has(节.键)) return 叶;
    const 孩子 = 下(节.键), 新路 = new Set([...路, 节.键]);
    let 行;
    if (!孩子.length) 行 = 叶++;
    else { const 们 = 孩子.map(k => 走(k, 层 + 1, 新路)); 行 = (们[0] + 们[们.length - 1]) / 2; }
    层们.set(节.键, 层); 行们.set(节.键, 行);
    return 行;
  };
  const 根们 = 下(null);
  const 根行们 = 根们.map(节 => 走(节, 1, new Set()));
  if (!根们.length) return { 节点们: [], 线们: [] };
  const 中 = (根行们[0] + 根行们[根行们.length - 1]) / 2, 跨 = Math.max(0, 叶 - 1) * 尺.灰行 + 尺.灰高;
  const 顶 = Math.max(8, Math.min(高 - 8 - 跨, 卡.y + 卡.h / 2 - 中 * 尺.灰行 - 尺.灰高 / 2));
  const 位 = 键 => ({ x: 卡.x + 卡.w + 尺.离卡 + (层们.get(键) - 1) * 尺.灰列, y: 顶 + 行们.get(键) * 尺.灰行 });
  const 出 = [], 线 = [];
  const 画 = (节, 上) => {
    if (!层们.has(节.键) || 出.some(x => x.键 === 节.键)) return;
    const p = 位(节.键);
    出.push({ 键: 节.键, 名字: 节.名字, 小字: 节点小字(节), x: p.x, y: p.y, 层: 层们.get(节.键) });
    const a = 上 ? { x: 上.x + 尺.灰宽, y: 上.y + 尺.灰高 / 2 } : { x: 卡.x + 卡.w, y: 卡.y + 卡.h / 2 };
    const b = { x: p.x, y: p.y + 尺.灰高 / 2 }, 拐 = a.x + 尺.拐;
    线.push({ d: `M${a.x} ${a.y}H${拐}V${b.y}H${b.x}`, 长: Math.round((拐 - a.x) + Math.abs(b.y - a.y) + (b.x - 拐)), 层: 层们.get(节.键) });
    for (const k of 下(节.键)) 画(k, p);
  };
  for (const 节 of 根们) 画(节, null);
  return { 节点们: 出, 线们: 线 };
}

/** 模板的星标记在这台电脑上（和大师页的星一样放 localStorage）。 */
const 模板星键 = 'blueprint.templateStars';
const 读模板星 = () => { try { const 们 = JSON.parse(localStorage.getItem(模板星键) || '[]'); return new Set(Array.isArray(们) ? 们.map(String) : []); } catch { return new Set(); } };
const 笔图 = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><path d="M3 13l.6-2.6L10.8 3.2l2 2-7.2 7.2zM9.6 4.4l2 2"/></svg>';
const 删图 = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"/></svg>';

const 量块 = (el, 底) => { const a = el.getBoundingClientRect(), b = 底.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }; };

/** 展开前记录各组实际高度；动画只改变容器高度和透明度，不缩放卡片。 */
function 记录首页分组(列) {
  return new Map([...列.querySelectorAll(':scope > .bpc-home-group')].map(组 => {
    const 副本 = 组.cloneNode(true);
    副本.querySelectorAll('.bpc-home-motion-ghost').forEach(el => el.remove());
    return [组.dataset.group, { 高: 组.getBoundingClientRect().height, 副本, 收着: 组.hasAttribute('data-folded') }];
  }));
}

function 过渡首页分组(列, 旧组们) {
  const 动画们 = [], 清理们 = [];
  const 播 = (el, 帧, 时长 = 320) => {
    const 动画 = el.animate(帧, { duration: 时长, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' });
    动画们.push(动画);
  };
  const 新组们 = [...列.querySelectorAll(':scope > .bpc-home-group')].map(组 => ({ 组, 新高: 组.getBoundingClientRect().height }));
  for (const { 组, 新高 } of 新组们) {
    const 旧 = 旧组们.get(组.dataset.group);
    if (!旧) continue;
    组.setAttribute('data-animating', '');
    清理们.push(() => 组.removeAttribute('data-animating'));
    播(组, [
      { height: 旧.高 + 'px', flex: '0 0 auto' },
      { height: 新高 + 'px', flex: '0 0 auto' },
    ]);
    // 收拢的组留下旧卡片的短暂淡出，避免内容先消失、空框再收缩。
    if (!旧.收着 && 组.hasAttribute('data-folded')) {
      const 影 = document.createElement('div');
      影.className = 'bpc-home-motion-ghost'; 影.setAttribute('aria-hidden', 'true'); 影.inert = true;
      旧.副本.style.height = 旧.高 + 'px'; 旧.副本.style.flex = 'none';
      影.append(旧.副本); 组.append(影);
      清理们.push(() => 影.remove());
      播(影, [{ opacity: 1 }, { opacity: 0 }], 160);
    } else {
      const 内容 = 组.querySelector('.bpc-home-cards');
      if (内容) 播(内容, [{ opacity: .35 }, { opacity: 1 }]);
      else if (旧.收着) for (const 卡 of 组.querySelectorAll(':scope > .bpc-home-card')) 播(卡, [{ opacity: 0 }, { opacity: 1 }]);
    }
  }
  let 完了 = false;
  const 清理 = () => { if (完了) return; 完了 = true; 动画们.forEach(动画 => 动画.cancel()); 清理们.forEach(做 => 做()); };
  void Promise.allSettled(动画们.map(动画 => 动画.finished)).then(清理);
  return 清理;
}

function 首节点入口({ 开着, 开面板 }) {
  const 名 = 译('加第一个节点');
  return h('button', { type: 'button', className: 'bpc-empty-add', 'aria-expanded': 开着, 'aria-label': 名, onClick: 开面板 },
    h('span', { 'aria-hidden': true }, '+'), h('small', null, 名));
}

/**
 * `蓝图们`：layout 给的 [{ key, name, path, updated, 状态（run／ask／''）, starred }]；`模板们`：[{ 名, 一句, 系统, 节点们 }]；
 * `开蓝图(key)`、`星标(key, on)`、`删蓝图(key)`（确认、移进回收站都在 layout 那边，回 Promise）、`用模板(名)`（回 Promise）；`读树(path)`：回那张蓝图的节点们 [{ 键, 名字, 类型, 大师, 接在 }]；
 * `路径`：当前蓝图的文件夹（没有＝还没建）。
 */
function 空图首页({ 让方标 = false, 蓝图们 = [], 模板们 = [], 开蓝图, 星标, 删蓝图, 改蓝图, 用模板, 编模板, 删模板, 读树, 开面板, 开着 = false, 路径 = '', 左, 右 }) {
  const 底 = React.useRef(null), 列 = React.useRef(null), 树缓存 = React.useRef(new Map()), 指着 = React.useRef('');
  const 旧分组 = React.useRef(null), 停展开动画 = React.useRef(null);
  const [高, set高] = React.useState(640), [展开, set展开] = React.useState(null), [灰, set灰] = React.useState(null), [话, set话] = React.useState(''), [忙, set忙] = React.useState('');
  // 模板卡的星（本机）；删除要点两下：第一下 待删 记下这张，鼠标移开或点别处就算了。
  const [模板星们, set模板星们] = React.useState(读模板星), [待删, set待删] = React.useState('');
  // 蓝图卡的「修改」（11-28 用户：「这里加一个修改按钮，包括收藏里面的，可以修改项目名字，还有一些信息」）：卡就地换成一张小表——名称、一句话说明、文件夹（只看）。
  const [改着, set改着] = React.useState(null), [改错, set改错] = React.useState(''), [改忙, set改忙] = React.useState(false);
  const 开改 = 卡 => { set改错(''); set改着({ key: 卡.key, 名: 卡.name || '', 说明: 卡.说明 || '', 原名: 卡.name || '', 原说明: 卡.说明 || '', path: 卡.path || '' }); };
  const 存改 = async event => {
    event.preventDefault();
    if (!改着 || 改忙) return;
    const 名 = 改着.名.trim(), 说明 = 改着.说明.replace(/\s+/g, ' ').trim();
    if (!名) { set改错(译('名称不能空着')); return; }
    const 改 = { ...(名 !== 改着.原名 ? { name: 名 } : {}), ...(说明 !== 改着.原说明 ? { 说明 } : {}) };
    if (!Object.keys(改).length) { set改着(null); return; }
    set改忙(true); set改错('');
    try { await 改蓝图(改着.key, 改); set改着(null); }
    catch (error) { set改错(error?.message || String(error)); }
    finally { set改忙(false); }
  };
  const 改表 = 卡 => h('form', { key: 卡.key, className: 'bpc-home-edit', onSubmit: 存改, onClick: e => e.stopPropagation(),
      onKeyDown: e => { if (e.key === 'Escape') { e.preventDefault(); set改着(null); } } },
    h('label', null, h('span', null, 译('名称')),
      h('input', { value: 改着.名, maxLength: 60, autoFocus: true, onChange: e => set改着({ ...改着, 名: e.target.value }) })),
    h('label', null, h('span', null, 译('一句话说明（卡上名字下面显示）')),
      h('input', { value: 改着.说明, maxLength: 120, placeholder: 译('比如：塔防小游戏，第二版'), onChange: e => set改着({ ...改着, 说明: e.target.value }) })),
    h('p', { className: 'bpc-home-edit-path', title: 改着.path }, 译('文件夹'), h('code', null, 改着.path)),
    改错 ? h('p', { className: 'bpc-home-edit-err', role: 'alert' }, 改错) : null,
    h('div', { className: 'bpc-home-edit-acts' },
      h('button', { type: 'button', onClick: () => set改着(null) }, 译('取消')),
      h('button', { type: 'submit', className: 'is-primary', disabled: 改忙 }, 改忙 ? 译('保存中…') : 译('保存'))));
  const 星模板 = 名 => set模板星们(旧 => { const 新 = new Set(旧); 新.has(名) ? 新.delete(名) : 新.add(名); try { localStorage.setItem(模板星键, JSON.stringify([...新])); } catch {} return 新; });
  /** 修改／新建模板（名空＝新建）、删除模板：等它做完，出错写在左边那列底下。 */
  const 等 = async (键, 做) => {
    if (忙) return;
    set忙(键); set话('');
    try { await 做(); } catch (error) { set话(error?.message || String(error)); } finally { set忙(''); }
  };
  React.useLayoutEffect(() => {
    const el = 底.current;
    if (!el) return;
    const 量 = () => set高(el.clientHeight || 640);
    量();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(量) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);
  // 先按三组原来的位置分（每组的上限照位置认：星标不限、最近和模板 4 张），再去掉空的组——
  // 先去掉再分，星标空了「最近」就挪到第一位、拿到星标的"不限"（11-24 用户：星标全取消后最近全摊开了）。
  const 三组 = 首页分组(蓝图们, 模板们, 路径, { 模板星们, 有新建: !!编模板 });
  const 三摆 = 首页分配(三组.map(g => g.卡们.length), 高 - (让方标 ? 64 : 0));
  const 组们 = 三组.filter(g => g.卡们.length), 摆们 = 三摆.filter((_, i) => 三组[i].卡们.length);
  const 长 = async (卡, el) => {
    if (卡.种 === '新建') return;
    指着.current = 卡.key; set话('');
    let 节们 = 卡.种 === '模板' ? 卡.节点们 : 树缓存.current.get(卡.key);
    if (!节们 && 读树) {
      try { 节们 = await 读树(卡.path); 树缓存.current.set(卡.key, 节们); } catch { 节们 = []; }
      if (指着.current !== 卡.key) return;
    }
    if (!el.isConnected || !底.current) return;
    const 树 = 灰树排(节们 || [], 量块(el, 底.current), 底.current.clientHeight);
    set灰(树.节点们.length ? { key: 卡.key, ...树 } : null);
  };
  const 缩 = key => { if (指着.current === key) { 指着.current = ''; set灰(null); } };
  const 点 = async 卡 => {
    if (忙) return;
    if (卡.种 === '蓝图') { 开蓝图?.(卡.key); return; }
    if (卡.种 === '新建') { void 等(卡.key, () => 编模板('')); return; }
    set忙(卡.key); set话('');
    try { await 用模板?.(卡.name); }
    catch (error) { set话(error?.message || String(error)); }
    finally { set忙(''); }
  };
  /** 模板卡右边三个钮：修改（打开编辑模板那张蓝图，照它整棵开好）、删除（点两下；系统自带的是在这台电脑上藏起来）、星标。 */
  const 模板钮们 = 卡 => [
    h('button', { key: 'edit', type: 'button', className: 'bpc-home-tool', title: 卡.系统 ? 译('修改（存成你自己的一份同名模板）') : 译('修改'), 'aria-label': 译('修改模板 {name}', { name: 卡.name }),
      onClick: () => void 等(卡.key, () => 编模板(卡.name)), dangerouslySetInnerHTML: { __html: 笔图 } }),
    h('button', { key: 'del', type: 'button', className: 'bpc-home-tool', 'data-confirm': 待删 === 卡.key ? '' : undefined,
      title: 待删 === 卡.key ? 译('再点一下删除') : 译('删除'),
      'aria-label': 待删 === 卡.key ? 译('再点一下删除模板 {name}', { name: 卡.name }) : 译('删除模板 {name}', { name: 卡.name }),
      onClick: () => { if (待删 !== 卡.key) { set待删(卡.key); return; } set待删(''); void 等(卡.key, () => 删模板(卡.name)); },
      dangerouslySetInnerHTML: { __html: 删图 } }),
    h('button', { key: 'star', type: 'button', 'aria-pressed': !!卡.starred, title: 卡.starred ? 译('取消星标') : 译('加星标'),
      'aria-label': 卡.starred ? 译('取消星标') : 译('加星标'), onClick: () => 星模板(卡.name) }, 卡.starred ? '★' : '☆')];
  const 卡 = 卡 => 改着?.key === 卡.key && 卡.种 === '蓝图' ? 改表(卡) : 卡.种 === '新建' ? h('div', { key: 卡.key, className: 'bpc-home-card', role: 'button', tabIndex: 0, 'data-kind': 'new', 'data-busy': 忙 === 卡.key ? '' : undefined,
      'aria-label': 卡.name, onClick: () => void 点(卡), onKeyDown: e => { if (e.key === 'Enter' && e.target === e.currentTarget) { e.preventDefault(); void 点(卡); } } },
      h('i', { 'data-state': 'new', 'aria-hidden': true }, '+'),
      h('span', null, h('b', null, 卡.name), h('small', null, 忙 === 卡.key ? 译('正在开…') : 卡.一句))) :
    h('div', { key: 卡.key, className: 'bpc-home-card', role: 'button', tabIndex: 0, 'data-kind': 卡.种, 'data-busy': 忙 === 卡.key ? '' : undefined,
      'aria-label': (卡.种 === '模板' ? 译('模板 {name}', { name: 卡.name }) : 译('蓝图 {name}', { name: 卡.name })),
      onMouseEnter: e => void 长(卡, e.currentTarget), onFocus: e => void 长(卡, e.currentTarget),
      onMouseLeave: () => { 缩(卡.key); if (待删 === 卡.key) set待删(''); }, onBlur: e => { 缩(卡.key); if (待删 === 卡.key && !e.currentTarget.contains(e.relatedTarget)) set待删(''); },
      onClick: e => { if (!e.target.closest('button')) void 点(卡); },
      onKeyDown: e => { if (e.key === 'Enter' && e.target === e.currentTarget) { e.preventDefault(); void 点(卡); } } },
    h('i', { 'data-state': 卡.种 === '模板' ? 'tpl' : 卡.状态 || 'idle', 'aria-hidden': true }),
    h('span', null, h('b', { title: 卡.name }, 卡.name), h('small', { title: 卡.种 === '模板' ? 卡.一句 : 卡.path || 卡.key }, 卡.种 === '模板' ? (忙 === 卡.key ? 译('正在开…') : 待删 === 卡.key ? 译('再点一下删除') : 卡.一句 || '') : 卡.小字)),
    卡.种 === '模板' && 编模板 ? 模板钮们(卡) : null,
    // 11-27 用户：「收藏件左边加一个删除键，需要确认一次」——确认框和顶栏下拉里的删除是同一个（先停项目，再把文件夹移进回收站）。
    卡.种 === '蓝图' && 改蓝图 ? h('button', { type: 'button', className: 'bpc-home-tool', title: 译('修改'), 'aria-label': 译('修改「{name}」', { name: 卡.name }),
      onClick: () => 开改(卡), dangerouslySetInnerHTML: { __html: 笔图 } }) : null,
    卡.种 === '蓝图' && 删蓝图 ? h('button', { type: 'button', className: 'bpc-home-tool', title: 译('删除'), 'aria-label': 译('删除「{name}」', { name: 卡.name }),
      onClick: () => void 等(卡.key, () => 删蓝图(卡.key)), dangerouslySetInnerHTML: { __html: 删图 } }) : null,
    卡.种 === '蓝图' ? h('button', { type: 'button', 'aria-pressed': !!卡.starred, title: 卡.starred ? 译('取消星标') : 译('加星标'),
      'aria-label': 卡.starred ? 译('取消星标') : 译('加星标'), onClick: () => 星标?.(卡.key, !卡.starred) }, 卡.starred ? '★' : '☆') : null);
  const 展开组 = 键 => {
    const el = 列.current;
    el?.scrollTo?.({ top: 0 });
    旧分组.current = el && typeof el.animate === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 记录首页分组(el) : null;
    停展开动画.current?.();
    set展开(键);
  };
  React.useLayoutEffect(() => {
    if (!旧分组.current || !列.current) return;
    停展开动画.current = 过渡首页分组(列.current, 旧分组.current);
    旧分组.current = null;
  }, [展开]);
  React.useEffect(() => () => 停展开动画.current?.(), []);
  const 组 = (g, i) => {
    const 全 = 展开 === g.键, 收 = 展开 && !全, 摆 = 全 ? g.卡们.length : 摆们[i], 余 = g.卡们.length - 摆;
    return h('section', { key: g.键, className: 'bpc-home-group', 'data-group': g.键, 'data-folded': 收 ? '' : undefined, 'data-open': 全 ? '' : undefined },
      收 ? h('button', { type: 'button', className: 'bpc-home-label', onClick: () => 展开组(g.键) }, g.名, h('small', null, g.卡们.length))
        : h('p', { className: 'bpc-home-label' }, g.名),
      收 ? null : 全 ? h('div', { className: 'bpc-home-cards', onScroll: () => { if (指着.current) { 指着.current = ''; set灰(null); } } }, g.卡们.map(卡)) : g.卡们.slice(0, 摆).map(卡),
      全 ? h('button', { type: 'button', className: 'bpc-home-more', onClick: () => 展开组(null) }, 译('收起'))
        : !收 && 余 > 0 ? h('button', { type: 'button', className: 'bpc-home-more', onClick: () => 展开组(g.键) }, 译('还有 {n} 个', { n: 余 })) : null);
  };
  const 有灰 = !!灰;
  return h('div', { className: 'bpc-home', 'data-adding': 开着 ? '' : undefined },
    h('div', { ref: 底, className: 'bpc-home-body', 'data-ghost': 有灰 ? '' : undefined, style: { left: 左 + 'px', right: 右 + 'px' } },
      h('div', { className: 'bpc-home-center' },
        h('div', { className: 'bpc-home-heading' },
          h('h1', null, h('span', null, 'One blueprint.'), h('span', null, 'The whole picture.')),
          h('p', { className: 'bpc-home-chinese', lang: 'zh-CN' }, h('span', null, '一张蓝图，'), h('span', null, '掌控全局'))),
        h(首节点入口, { 开着, 开面板 }),
        话 && !组们.length ? h('p', { className: 'bpc-home-error bpc-home-where', role: 'alert' }, 话) : null),
      组们.length ? h('nav', { ref: 列, className: 'bpc-home-list', 'data-open': 展开 ? '' : undefined, 'data-under-mark': 让方标 ? '' : undefined, 'aria-label': 译('蓝图和模板'), onScroll: () => { if (指着.current) { 指着.current = ''; set灰(null); } } },
        组们.map(组),
        话 ? h('p', { className: 'bpc-home-error', role: 'alert' }, 话) : null) : null,
      有灰 ? h('svg', { key: 灰.key, className: 'bpc-home-ghost', 'aria-hidden': true },
        灰.线们.map((l, i) => h('path', { key: 'l' + i, d: l.d, style: { '--len': l.长, '--d': ((l.层 - 1) * 0.14).toFixed(2) + 's' } })),
        灰.节点们.map(n => h('g', { key: n.键, style: { '--d': ((n.层 - 1) * 0.14 + 0.1).toFixed(2) + 's' } },
          h('rect', { className: 'box', x: n.x, y: n.y, width: 首页尺寸.灰宽, height: 首页尺寸.灰高 }),
          h('rect', { className: 'strip', x: n.x + 0.5, y: n.y + 0.5, width: 10, height: 首页尺寸.灰高 - 1 }),
          h('text', { x: n.x + 20, y: n.y + 16 }, n.名字),
          h('text', { className: 'k', x: n.x + 20, y: n.y + 29 }, n.小字)))) : null));
}

// 首页背景：长在 32px 网格上的活的神经网络。神经元落在格线交点，轴突沿格线走；只是装饰，不读写任何项目数据。
// 一直在发生：神经元朝附近的神经元伸轴突（也从已有轴突半路分叉），接上后放电传信号；常用的连接变深，
// 不用就变淡、断开、缩回；神经元有寿命，空处不断冒出新的，扎成互不相连的小团。
// 节奏是 2026-10-23 在 草稿/首页分形/神经网络原型.html 里调定的：信号 13 格/秒、结构变化 ×10、整体时间 ×0.18（定稿后又整体慢一半）、
// 离散 85（定稿后从 75 调高）；下面的数已把这几个倍数折进去。墨色用原型最初的浓淡，整层 45% 不透明写在 项目入口.css。
// 省性能：最多 30 帧；首页隐藏、开场未播完或标签页切走时整段停下；每帧按浓淡分组一次描完；减少动态时只画一张静止帧。
function mountBlueprintHomeNetwork(canvas, { scroller = null, random = Math.random } = {}) {
    const G = 32, INK = '#1D232A', FPS = 30, TIME = .18, SIGNAL = 13;
    const P = {
        // cone：新连线往外长的速度（格/秒），定稿后按他要求降到原来 110 的 30%，免得看着像一道极快的信号
        density: 1 / 20.5, life: [3, 9], lonely: 1, refill: 5, sprout: 3.2, boot: 2, cone: 33, retract: 160, abort: 1,
        // 离散 85 折算：神经元更少、每个最多 2 条轴突、只连 7 格以内、几乎不跨远，团和团之间留出约 7 格空白
        density: 1 / 21.5, maxOut: 2, reachMin: 2, reach: 7, local: 1.47, far: .015, nearSpawn: .96, nearR: 2.15, seedGap: 7, collateral: .4,
        leak: .35, refractory: .3, tire: .3, rest: 2.5, spont: .22, targetRate: .5,
        w0: .6, wMax: 1.6, ltp: .1, ltd: .05, wDecay: .3, wCut: .18, coverTarget: .16, coverCap: .24, trail: 2.2,
    };
    const INKS = { axon: [.025, .17], glow: .22, soma: .3, flash: .55, ring: .26, cone: .42, spike: .62, trail: .3 };
    const AXON_MAX = INKS.axon[0] + INKS.axon[1] + INKS.glow, LEVELS = 12;
    const ctx = canvas.getContext('2d'), reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const buckets = Array.from({ length: LEVELS }, () => []);
    let W = 0, H = 0, NX = 0, NY = 0, cols = 0, rows = 0, segH, segV, somaAt, lit = 0, totalSeg = 1, sized = false;
    let neurons = [], axons = [], spikes = [], spawnQ = [], spawnAt = 0, uid = 0, t = 0, gain = 1.2, rate = 0, fires = 0;
    let active = false, disposed = false, raf = 0, last = 0, lastFrame = 0, resizeTimer = 0, stillDrawn = false;
    const I = (x, y) => y * NX + x, X = v => v * G + .5, cover = () => lit / totalSeg;

    function layout() {
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h) return false;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        W = w; H = h; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        cols = Math.ceil(W / G); rows = Math.ceil(H / G); NX = cols + 1; NY = rows + 1;
        segH = new Uint16Array(NX * NY); segV = new Uint16Array(NX * NY); somaAt = new Array(NX * NY).fill(null);
        totalSeg = cols * (rows + 1) + (cols + 1) * rows; lit = 0;
        neurons = []; axons = []; spikes = []; t = 0; gain = 1.2; rate = 0; stillDrawn = false;
        const n = Math.round(cols * rows * P.density);
        spawnQ = Array.from({ length: n }, (_, k) => .05 + k * (.9 / n)); spawnAt = 0;
        return sized = true;
    }

    // 一段格线被几条轴突用着；从 0 到 1 算点亮一段（总闸按点亮比例控制面积）
    function seg(x, y, dx, dy, d) {
        const arr = dx ? segH : segV, i = dx ? I(Math.min(x, x + dx), y) : I(x, Math.min(y, y + dy));
        const b = arr[i]; arr[i] += d;
        if (!b && arr[i]) lit++; else if (b && !arr[i]) lit--;
    }
    function segs(ax, d) { const p = ax.pts; for (let k = 0; k < ax.len; k++) seg(p[k][0], p[k][1], p[k + 1][0] - p[k][0], p[k + 1][1] - p[k][1], d); }

    // 多半冒在已有神经元旁边（团长大），少数冒在离别人远的空处（新的一团）
    function spawn() {
        let live = 0; for (const n of neurons) if (n.state === 'live') live++;
        const near = live > 6 && random() < P.nearSpawn;
        let parent = null;
        if (near) { let k = Math.floor(random() * live); for (const n of neurons) if (n.state === 'live' && k-- === 0) { parent = n; break; } }
        const R = near ? 3 : P.seedGap;
        let best = -1, bd = -1;
        for (let k = 0; k < 14; k++) {
            const x = near ? parent.x + Math.round((random() - .5) * 2 * P.nearR) : 1 + Math.floor(random() * (cols - 1));
            const y = near ? parent.y + Math.round((random() - .5) * 2 * P.nearR) : 1 + Math.floor(random() * (rows - 1));
            if (x < 1 || y < 1 || x >= cols || y >= rows || somaAt[I(x, y)]) continue;
            let d = R + 1;
            for (let yy = Math.max(0, y - R); yy <= Math.min(NY - 1, y + R); yy++) for (let xx = Math.max(0, x - R); xx <= Math.min(NX - 1, x + R); xx++)
                if (somaAt[I(xx, yy)]) d = Math.min(d, Math.max(Math.abs(xx - x), Math.abs(yy - y)));
            if (d > bd) { bd = d; best = I(x, y); }
        }
        if (best < 0 || bd < 2) return;
        const n = { x: best % NX, y: (best / NX) | 0, v: 0, th: 1, lastFire: -1e9, flash: 0, alpha: 0, act: 0, state: 'live',
            life: P.life[0] + random() * (P.life[1] - P.life[0]), age: 0, lonely: 0, out: [], in: [], growing: null };
        somaAt[best] = n; neurons.push(n);
    }
    function kill(n) {
        if (n.state !== 'live') return; n.state = 'dying';
        for (const ax of n.out) retract(ax);
        for (const ax of n.in.slice()) retract(ax);
    }

    // 沿格线的楼梯形路线：横竖交替、最多拐两次，三条里挑穿过别的神经元最少的
    function split(n, m) { if (!n) return []; m = Math.max(1, Math.min(m, n)); const p = new Array(m).fill(1); for (let k = m; k < n; k++) p[Math.floor(random() * m)]++; return p; }
    function stair(x0, y0, x1, y1) {
        const nx = Math.abs(x1 - x0), ny = Math.abs(y1 - y0), sx = Math.sign(x1 - x0), sy = Math.sign(y1 - y0);
        let best = null, bs = 1e9;
        for (let tr = 0; tr < 3; tr++) {
            const T = 1 + Math.floor(random() * 2);
            let a = Math.ceil((T + 1) / 2), b = Math.floor((T + 1) / 2);
            if (random() < .5) [a, b] = [b, a];
            a = nx ? Math.max(1, Math.min(a, nx)) : 0; b = ny ? Math.max(1, Math.min(b, ny)) : 0;
            while (a > b + 1 && b) a--; while (b > a + 1 && a) b--;
            const hr = split(nx, a), vr = split(ny, b), pts = [];
            let cur = hr.length > vr.length ? 'h' : vr.length > hr.length ? 'v' : (random() < .5 ? 'h' : 'v'), x = x0, y = y0, hi = 0, vi = 0;
            while (hi < hr.length || vi < vr.length) {
                if ((cur === 'h' && hi < hr.length) || vi >= vr.length) { for (let k = 0; k < hr[hi]; k++) { x += sx; pts.push([x, y]); } hi++; cur = 'v'; }
                else { for (let k = 0; k < vr[vi]; k++) { y += sy; pts.push([x, y]); } vi++; cur = 'h'; }
            }
            let s = random() * .5; for (let k = 0; k < pts.length - 1; k++) if (somaAt[I(pts[k][0], pts[k][1])]) s += 1;
            if (s < bs) { bs = s; best = pts; }
        }
        return best;
    }
    function turnsOf(pts) {
        const tr = [];
        for (let k = 1; k < pts.length - 1; k++) if (pts[k][0] - pts[k - 1][0] !== pts[k + 1][0] - pts[k][0] || pts[k][1] - pts[k - 1][1] !== pts[k + 1][1] - pts[k][1]) tr.push(k);
        return tr;
    }

    // 伸出：朝附近（越活跃越容易被选中）的神经元长一条轴突，或从自己已有的轴突半路分叉
    function sprout(n) {
        if (n.growing) return;
        let own = 0, trunks = 0;
        for (const a of n.out) { if (a.state !== 'retract') own++; if (a.state === 'live' && a.len >= 3) trunks++; }
        if (own >= P.maxOut) return;
        let prefix = [[n.x, n.y]], k0 = 0;
        if (trunks && random() < P.collateral) {
            let k = Math.floor(random() * trunks), p = null;
            for (const a of n.out) if (a.state === 'live' && a.len >= 3 && k-- === 0) { p = a; break; }
            k0 = 1 + Math.floor(random() * (p.len - 2)); prefix = p.pts.slice(0, k0 + 1);
        }
        const [sx, sy] = prefix[prefix.length - 1], R = P.reach, far = random() < P.far, cands = [];
        let sum = 0;
        for (let y = Math.max(0, sy - R); y <= Math.min(NY - 1, sy + R); y++) for (let x = Math.max(0, sx - R); x <= Math.min(NX - 1, sx + R); x++) {
            const m = somaAt[I(x, y)]; if (!m || m === n || m.state !== 'live') continue;
            const d = Math.abs(x - sx) + Math.abs(y - sy); if (d < P.reachMin || d > R) continue;
            if (n.out.some(a => a.b === m && a.state !== 'retract')) continue;
            const w = (.25 + m.act) * (far ? 1 : Math.exp(-(d - P.reachMin) / P.local)); cands.push(m, w); sum += w;
        }
        if (!cands.length) return;
        let r = random() * sum, m = cands[0];
        for (let k = 0; k < cands.length; k += 2) { r -= cands[k + 1]; if (r <= 0) { m = cands[k]; break; } }
        const pts = prefix.concat(stair(sx, sy, m.x, m.y));
        const ax = { a: n, b: m, pts, len: pts.length - 1, turns: turnsOf(pts), prog: k0, state: 'grow', w: P.w0 * (.75 + .5 * random()), fade: .6 + .8 * random(), glow: 0, load: 0 };
        segs(ax, 1); axons.push(ax); n.out.push(ax); n.growing = ax;
    }
    function retract(ax) {
        if (ax.state === 'retract') return;
        if (ax.state === 'grow') ax.a.growing = null;
        if (ax.state === 'live') ax.b.in = ax.b.in.filter(a => a !== ax);
        ax.state = 'retract';
    }

    // 放电与传递：信号到了给对方充电，攒够就亮；每亮一次会累一会儿，活动不会整片爆发
    function fire(n) {
        n.lastFire = t; n.flash = 1; n.v = 0; n.th += P.tire; n.act = Math.min(2, n.act + .3); fires++;
        for (const ax of n.out) if (ax.state === 'live') { spikes.push({ ax, s: 0 }); ax.load++; }
    }
    function deliver(ax) {
        const b = ax.b; if (b.state !== 'live') return;
        if (t - b.lastFire < P.refractory) { ax.w = Math.max(0, ax.w - P.ltd); return; }
        b.v += ax.w * gain; ax.glow = Math.max(ax.glow, .5);
        if (b.v >= b.th) { ax.w = Math.min(P.wMax, ax.w + P.ltp); ax.glow = 1; fire(b); }
    }

    function step(dt) {
        t += dt; const f0 = fires;
        while (spawnAt < spawnQ.length && spawnQ[spawnAt] <= t) { spawnAt++; spawn(); }
        let live = 0; for (const n of neurons) if (n.state === 'live') live++;
        const target = Math.round(cols * rows * P.density), booting = spawnAt < spawnQ.length;
        if (!booting && live < target) for (let k = 0, n = (target - live) * P.refill * dt; k < n; k++) if (k + 1 <= n || random() < n - k) spawn();
        // 接近面积上限时少伸、多修剪，但不停下
        const c = cover(), over = Math.max(0, (c - P.coverTarget) / (P.coverCap - P.coverTarget));
        const brake = c >= P.coverCap ? 0 : 1 - .7 * Math.min(1, over), decay = P.wDecay * (1 + 4 * Math.min(1.5, over));
        const boost = t < P.boot ? 3 : 1, leakK = Math.exp(-dt / P.leak), flashK = Math.exp(-dt * 4), actK = Math.exp(-dt / 3), restK = Math.exp(-dt / P.rest);
        let keep = 0;
        for (const n of neurons) {
            n.flash *= flashK; n.act *= actK; n.th = 1 + (n.th - 1) * restK;
            if (n.state === 'live') {
                n.alpha = Math.min(1, n.alpha + dt / .35); n.v *= leakK;
                if (random() < P.spont * dt && t - n.lastFire > P.refractory) fire(n);
                const conn = n.out.length + n.in.length;
                if (random() < P.sprout * dt * brake * boost * (.6 + n.act) * (conn < 2 ? 1.6 : 1)) sprout(n);
                n.age += dt; n.lonely = conn ? 0 : n.lonely + dt;
                if (n.age > n.life || n.lonely > P.lonely) kill(n);
            } else if ((n.alpha -= dt / .5) <= 0 && !n.out.length) { somaAt[I(n.x, n.y)] = null; continue; }
            neurons[keep++] = n;
        }
        neurons.length = keep;
        const glowK = Math.exp(-dt * 5);
        keep = 0;
        for (const ax of axons) {
            ax.glow *= glowK;
            if (ax.state === 'grow') {
                if (ax.b.state !== 'live' || random() < P.abort * dt) retract(ax);
                else if ((ax.prog += P.cone * dt) >= ax.len) { ax.prog = ax.len; ax.state = 'live'; ax.a.growing = null; ax.b.in.push(ax); ax.glow = 1; ax.b.flash = Math.max(ax.b.flash, .45); }
            } else if (ax.state === 'live') {
                // 线上有信号在走时先不修剪，等信号到了再断
                if ((ax.w -= decay * ax.fade * dt) < P.wCut && !ax.load) retract(ax);
            } else if ((ax.prog -= P.retract * dt) <= 0) {
                segs(ax, -1); const out = ax.a.out, i = out.indexOf(ax); if (i >= 0) out.splice(i, 1);
                continue;
            }
            axons[keep++] = ax;
        }
        axons.length = keep;
        keep = 0;
        for (const sp of spikes) {
            if (sp.ax.state !== 'live') { sp.ax.load--; continue; }
            if ((sp.s += SIGNAL * dt) >= sp.ax.len) { sp.ax.load--; deliver(sp.ax); continue; }
            spikes[keep++] = sp;
        }
        spikes.length = keep;
        if (dt > 0) {
            rate += ((fires - f0) / dt / Math.max(1, live) - rate) * Math.min(1, dt / 3);
            gain = Math.max(.9, Math.min(2.6, gain * Math.exp((P.targetRate - rate) / P.targetRate * .3 * dt)));
        }
    }

    function pointAt(ax, s) {
        s = Math.max(0, Math.min(ax.len, s));
        const k = Math.min(ax.len - 1, Math.floor(s)), u = s - k, p = ax.pts[k], q = ax.pts[k + 1];
        return [X(p[0] + (q[0] - p[0]) * u), X(p[1] + (q[1] - p[1]) * u)];
    }
    function range(ax, s0, s1) {
        if (s1 - s0 < .01) return;
        let [x, y] = pointAt(ax, s0); ctx.moveTo(x, y);
        for (const k of ax.turns) if (k > s0 && k < s1) ctx.lineTo(X(ax.pts[k][0]), X(ax.pts[k][1]));
        [x, y] = pointAt(ax, s1); ctx.lineTo(x, y);
    }
    function draw() {
        ctx.clearRect(0, 0, W, H);
        ctx.lineWidth = 1; ctx.strokeStyle = INK; ctx.fillStyle = INK;
        // 连线按浓淡分 12 组，每组一次描完
        for (const list of buckets) list.length = 0;
        for (const ax of axons) {
            if (ax.prog <= .01) continue;
            const a = (INKS.axon[0] + INKS.axon[1] * Math.min(1, ax.w / 1.2) + INKS.glow * ax.glow) * Math.min(1, ax.a.alpha + .2);
            buckets[Math.min(LEVELS - 1, Math.round(a / AXON_MAX * (LEVELS - 1)))].push(ax);
        }
        for (let b = 1; b < LEVELS; b++) {
            if (!buckets[b].length) continue;
            ctx.globalAlpha = b / (LEVELS - 1) * AXON_MAX; ctx.beginPath();
            for (const ax of buckets[b]) range(ax, 0, ax.prog);
            ctx.stroke();
        }
        ctx.globalAlpha = INKS.cone; ctx.beginPath();
        for (const ax of axons) if (ax.state === 'grow') { const [x, y] = pointAt(ax, ax.prog); ctx.rect(x - 1.5, y - 1.5, 3, 3); }
        ctx.fill();
        ctx.globalAlpha = INKS.trail; ctx.beginPath();
        for (const sp of spikes) range(sp.ax, Math.max(0, sp.s - P.trail), sp.s);
        ctx.stroke();
        ctx.globalAlpha = INKS.spike; ctx.beginPath();
        for (const sp of spikes) { const [x, y] = pointAt(sp.ax, sp.s); ctx.rect(x - 1.5, y - 1.5, 3, 3); }
        ctx.fill();
        // 静着的神经元一次画完，正在亮或出生／消失中的单独画
        ctx.globalAlpha = INKS.soma; ctx.beginPath();
        for (const n of neurons) if (n.flash < .05 && n.alpha >= 1) { const s = n.out.length + n.in.length >= 5 ? 5 : 3; ctx.rect(X(n.x) - s / 2, X(n.y) - s / 2, s, s); }
        ctx.fill();
        for (const n of neurons) {
            const a = n.alpha, f = n.flash; if ((f < .05 && a >= 1) || a < .01) continue;
            const cx = X(n.x), cy = X(n.y), s = n.out.length + n.in.length >= 5 ? 5 : 3;
            ctx.globalAlpha = (INKS.soma + INKS.flash * f) * a; ctx.fillRect(cx - s / 2, cy - s / 2, s, s);
            if (f > .05) { const side = 5 + 14 * (1 - f); ctx.globalAlpha = INKS.ring * f * a; ctx.strokeRect(cx - side / 2, cy - side / 2, side, side); }
        }
        ctx.globalAlpha = 1;
    }

    function frame(now) {
        raf = 0;
        if (!active || disposed || document.hidden) { last = 0; return; }
        raf = requestAnimationFrame(frame);
        if (now - lastFrame < 1000 / FPS - 2) return;
        const real = last ? Math.min(.1, (now - last) / 1000) : 0; last = lastFrame = now;
        if (real > 0) step(real * TIME);
        draw();
    }
    // 减少动态：快进一段画一张静止帧，不跑循环
    function still() {
        if (stillDrawn || (!sized && !layout())) return;
        for (let k = 0; k < 300; k++) step(1 / 30);
        draw(); stillDrawn = true;
    }
    function resume() {
        if (!active || disposed || document.hidden || raf) return;
        if (!sized && !layout()) return;
        if (reduced?.matches) { still(); return; }
        last = 0; raf = requestAnimationFrame(frame);
    }
    function stop() { cancelAnimationFrame(raf); raf = 0; last = 0; }
    // 首页在小窗口里滚动时，网格背景不跟着滚；画布反向平移，和网格对齐
    function follow() { canvas.style.transform = scroller && (scroller.scrollTop || scroller.scrollLeft) ? `translate(${scroller.scrollLeft}px,${scroller.scrollTop}px)` : ''; }
    function visibility() { if (document.hidden) stop(); else resume(); }
    function motion() { stop(); stillDrawn = false; resume(); }
    // 窗口改大小才重新铺；首页暂时隐藏（尺寸变 0）时保留原样，回来接着跑
    const observer = new ResizeObserver(() => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            const w = canvas.clientWidth, h = canvas.clientHeight;
            if (disposed || !w || !h || (sized && w === W && h === H)) return;
            sized = false; stop(); if (active) resume();
        }, 200);
    });
    observer.observe(canvas);
    document.addEventListener('visibilitychange', visibility);
    reduced?.addEventListener?.('change', motion);
    scroller?.addEventListener('scroll', follow, { passive: true });
    return {
        setActive(value) { active = !!value; if (active) resume(); else stop(); },
        // 在目标框里打字：点亮离那一点最近的几个神经元
        stimulate(clientX, clientY, count = 3) {
            if (!active || !sized || reduced?.matches) return;
            const r = canvas.getBoundingClientRect(), gx = (clientX - r.left) / G, gy = (clientY - r.top) / G;
            neurons.filter(n => n.state === 'live' && t - n.lastFire > P.refractory)
                .sort((a, b) => Math.hypot(a.x - gx, a.y - gy) - Math.hypot(b.x - gx, b.y - gy)).slice(0, count).forEach(fire);
        },
        // 测试与静止帧用：不经浏览器帧，直接按模拟时间推进
        advance(seconds) { if (!sized && !layout()) return; for (let k = 0, n = Math.round(seconds * 30); k < n; k++) step(1 / 30); draw(); },
        stats() { return { neurons: neurons.length, links: axons.filter(a => a.state === 'live').length, spikes: spikes.length, cover: cover(), running: !!raf }; },
        dispose() {
            disposed = true; stop(); clearTimeout(resizeTimer); observer.disconnect();
            document.removeEventListener('visibilitychange', visibility);
            reduced?.removeEventListener?.('change', motion);
            scroller?.removeEventListener('scroll', follow);
        },
    };
}

// 放映工作台只投影当前图纸已有的节点和状态（11-22 收件箱撤了）。
function BlueprintCinemaOverview({ React, tree, title, focus, onFocus, onLocate, onOpen }) {
  const h = React.createElement;
  const [filter, setFilter] = React.useState(null);
  const [query, setQuery] = React.useState('');
  const panelId = React.useId();
  const trigger = React.useRef(null);
  const panel = React.useRef(null);
  const nodes = React.useMemo(() => 台树(tree).nodes, [tree]);
  const labels = [
    ['ask', 译('待回答')], ['stop', 译('已停止')], ['run', 译('正在运行')],
    ['wait', 译('等待中')], ['done', 译('已完成')], ['idle', 译('未启动')], ['dead', 译('废掉')],
  ];
  const labelOf = new Map(labels);
  const stateOf = node => node.带们?.find(band => band.种类 !== 'sub')?.状态 || 'idle';
  const groups = new Map(labels.map(([state]) => [state, nodes.filter(node => stateOf(node) === state)]));
  const done = groups.get('done').length;
  const visible = nodes.filter(node => (!filter || filter === 'all' || stateOf(node) === filter) &&
    [node.号, node.名字, node.带们?.[0]?.一行].join(' ').toLowerCase().includes(query.toLowerCase()));
  function close() { setFilter(null); setQuery(''); trigger.current?.focus(); }
  React.useEffect(() => {
    if (!filter) return;
    const outside = event => {
      if (!panel.current?.contains(event.target) && !event.target.closest('.bpc-cinema-status,.bpc-cinema-directory')) setFilter(null);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [filter]);
  return h('section', { className: 'bpc-cinema-overview', 'aria-label': 译('项目概览') },
    h('div', { className: 'bpc-cinema-project' },
      h('div', { className: 'bpc-cinema-project-copy' },
        h('span', { className: 'bpc-cinema-eyebrow' }, 译('放映工作台')),
        h('h1', { title }, title || 译('未命名项目'))),
      h('div', { className: 'bpc-cinema-delivery' },
        h('span', null, 译('已交付节点')),
        h('strong', null, done, h('small', null, ' / ', nodes.length)),
        h('div', { className: 'bpc-cinema-meter', 'aria-hidden': true },
          labels.map(([state]) => h('i', { key: state, style: { flex: groups.get(state).length, background: `var(--st-${state}-rail)` } }))))),
    h('div', { className: 'bpc-cinema-navigation' },
      h('div', { className: 'bpc-cinema-status', role: 'group', 'aria-label': 译('按状态浏览节点') },
        labels.map(([state, label]) => {
          const count = groups.get(state).length;
          if (!count) return null;
          return h('button', { key: state, type: 'button', disabled: !count, 'aria-pressed': filter === state,
            'aria-controls': panelId, 'aria-expanded': filter === state,
            onClick: () => { setFilter(filter === state ? null : state); setQuery(''); },
            style: { '--cinema-status': `var(--st-${state}-rail)` } },
            h('i', { 'aria-hidden': true }), h('span', null, label), h('b', null, count));
        })),
      h('div', { className: 'bpc-cinema-actions' },
        h('button', { ref: trigger, type: 'button', className: 'bpc-cinema-directory',
          'aria-controls': panelId, 'aria-expanded': filter === 'all',
          onClick: () => { setFilter(filter === 'all' ? null : 'all'); setQuery(''); } }, 译('节点目录')),
        h('button', { type: 'button', 'aria-pressed': focus, onClick: () => onFocus(!focus) }, 译('专注阅读')))),
    filter ? h('div', { id: panelId, ref: panel, className: 'bpc-cinema-browser', onKeyDown: event => {
      if (event.key === 'Escape') { event.stopPropagation(); close(); }
    } },
      h('div', { className: 'bpc-cinema-browser-head' },
        h('strong', null, filter === 'all' ? 译('节点目录') : labelOf.get(filter)),
        h('span', null, visible.length),
        h('button', { type: 'button', onClick: close, 'aria-label': 译('关闭') }, '×')),
      h('input', { type: 'search', value: query, placeholder: 译('搜索节点名称或编号'), 'aria-label': 译('搜索节点名称或编号'),
        onChange: event => setQuery(event.target.value) }),
      h('div', { className: 'bpc-cinema-browser-list' },
        visible.length ? visible.map(node => {
          const state = stateOf(node), band = node.带们?.[0];
          return h('div', { key: node.node_id, className: 'bpc-cinema-node', style: { '--cinema-status': `var(--st-${state}-rail)` } },
            h('button', { type: 'button', className: 'bpc-cinema-node-open', onClick: () => { onOpen(band?.会话 || '节点:' + node.node_id); setFilter(null); } },
              h('code', null, node.号), h('strong', null, node.名字),
              h('span', { className: 'bpc-cinema-node-state' }, labelOf.get(state)),
              h('p', null, band?.二行 || band?.一行 || '')),
            h('button', { type: 'button', className: 'bpc-cinema-locate', 'aria-label': 译('定位节点 {name}', { name: node.名字 }),
              onClick: () => { onLocate([node.node_id]); setFilter(null); } }, '⌖'));
        }) : h('p', { className: 'bpc-cinema-empty' }, 译('没有匹配的节点'))),
      h('button', { className: 'bpc-cinema-locate-group', type: 'button', disabled: !visible.length,
        onClick: () => { onLocate(visible.map(node => node.node_id)); setFilter(null); } }, 译('在画布中查看这组节点'), ' ↗')) : null);
}

// 镜头滑动的缓动：与图纸 CSS 的 cubic-bezier(.22,1,.36,1) 使用同一条曲线。
function 图纸缓出(progress) {
  const x = Math.max(0, Math.min(1, progress));
  if (x === 0 || x === 1) return x;
  const position = t => 3 * (1 - t) ** 2 * t * .22 + 3 * (1 - t) * t ** 2 * .36 + t ** 3;
  let lo = 0, hi = 1;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (position(mid) < x) lo = mid; else hi = mid;
  }
  return 1 - (1 - (lo + hi) / 2) ** 3;
}

// 入场留出欣赏结构展开的时间；项目树、状态、布局和镜头仍由画布负责。
const 图纸入场时长 = 450;
function 图纸入场计划(nodes, entering, initial = false, positions = {}) {
  const byId = new Map(nodes.map(node => [node.node_id, node]));
  const byNumber = new Map(nodes.map(node => [String(node.号), node]));
  const parents = new Map();
  for (const node of nodes) for (const child of node.children || []) parents.set(child, node.node_id);
  for (const node of nodes) {
    const previous = node.previous && byNumber.get(String(node.previous));
    if (previous) parents.set(node.node_id, previous.node_id);
    else if (!parents.has(node.node_id) && byId.has(node.parent)) parents.set(node.node_id, node.parent);
  }
  const depths = new Map();
  const depth = id => {
    if (depths.has(id)) return depths.get(id);
    // 缺失父节点或异常环不阻塞呈现。
    const chain = [], visiting = new Set();
    let current = id;
    while (entering.has(current) && !depths.has(current) && !visiting.has(current)) {
      visiting.add(current); chain.push(current); current = parents.get(current);
    }
    let level = depths.get(current) ?? -1;
    for (const child of chain.reverse()) depths.set(child, ++level);
    return depths.get(id) || 0;
  };
  const incoming = nodes.filter(node => entering.has(node.node_id)).sort((a, b) => {
    const level = depth(a.node_id) - depth(b.node_id);
    const ay = positions[a.node_id]?.y, by = positions[b.node_id]?.y;
    return level || (Number.isFinite(ay) && Number.isFinite(by) ? ay - by : 0);
  });
  const maxDepth = Math.max(0, ...incoming.map(node => depth(node.node_id)));
  const duration = 图纸入场时长, step = Math.min(350, (3000 - duration) / (maxDepth + 1));
  const counts = new Map(), peers = new Map();
  for (const node of incoming) { const level = depth(node.node_id); counts.set(level, (counts.get(level) || 0) + 1); }
  return new Map(incoming.map(node => {
    const level = depth(node.node_id), peer = peers.get(level) || 0;
    peers.set(level, peer + 1);
    // 把同层的错峰均匀铺在短时间窗里，形成从上往下的接力。
    const stagger = Math.min(45, Math.min(135, step * .6) / Math.max(1, counts.get(level) - 1));
    const start = (initial ? 0 : 175) + level * step + peer * stagger;
    return [node.node_id, { start, duration, wireStart: Math.max(0, start - 175), wireDuration: 350 }];
  }));
}

// 外框、纸面、文字与角标交叠展开，所有分镜在同一入场窗口内收束。
function 图纸入场分镜(element) {
  const fade = distance => [{ opacity: 0, translate: `0px ${distance}px` }, { translate: '0px 0px' }];
  const across = [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' }];
  const down = [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)' }];
  return [
    ['.bhead, .bpc-card-head', 'title', .1, .76, fade(3)],
    ['.band, .bpc-card-deck', 'surface', .08, .84, across],
    ['.rail, .bpc-card-spine', 'rail', .12, .72, down],
    ['.txt, .bpc-card-empty', 'content', .24, 1, fade(4)],
    ['.xtag', 'badge', .48, 1, fade(-3)],
  ].flatMap(([selector, part, start, end, frames]) =>
    [...(element.querySelectorAll?.(selector) || [])].map(target => ({ target, part, start, end, frames })));
}

function 图纸入场描边(element) {
  if (!element.matches?.('.nbrick, .bpc-card') || !element.ownerDocument?.createElementNS) return null;
  const w = element.offsetWidth, h = element.offsetHeight;
  if (w < 2 || h < 2) return null;
  const create = name => element.ownerDocument.createElementNS('http://www.w3.org/2000/svg', name);
  const svg = create('svg');
  svg.setAttribute('class', 'bpc-reveal-outline'); svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('preserveAspectRatio', 'none');
  // 从接线的左侧中点分为上下两笔，在右侧合拢。
  for (const y of [.5, h - .5]) {
    const path = create('path');
    path.setAttribute('d', `M.5,${h / 2} V${y} H${w - .5} V${h / 2}`);
    path.setAttribute('pathLength', '1'); path.setAttribute('stroke-dasharray', '1'); svg.appendChild(path);
  }
  element.appendChild(svg);
  return svg;
}

let 图纸入场序 = 0;
function 创建图纸入场动效({ now = () => performance.now(), enabled = () => true, easing = 'cubic-bezier(.33,0,.2,1)' } = {}) {
  let project, started = false;
  const seen = new Set(), plans = new Map(), animations = new Map();
  const prefix = 'bpc-node-growth-' + ++图纸入场序;
  const stop = element => {
    const record = animations.get(element);
    if (!record) return;
    animations.delete(element); element.classList.remove('bpc-entering');
    for (const effect of record.effects) effect.cancel();
    record.outline?.remove();
  };
  const finish = () => {
    for (const element of animations.keys()) stop(element);
    plans.clear();
  };
  const update = (tree, presented, positions) => {
    if (tree.project !== project) { finish(); project = tree.project; started = false; seen.clear(); }
    const time = now(), visible = new Set(presented.nodes.map(node => node.node_id));
    for (const [id, plan] of plans) if (!visible.has(id) || time >= plan.start + plan.duration) plans.delete(id);
    for (const element of animations.keys()) if (!element.isConnected) stop(element);
    const entering = new Set(tree.nodes.filter(node => !seen.has(node.node_id)).map(node => node.node_id));
    for (const node of tree.nodes) seen.add(node.node_id);
    if (!enabled()) { finish(); if (tree.nodes.length) started = true; return; }
    if (!tree.nodes.length) return;
    for (const [id, plan] of 图纸入场计划(presented.nodes, started ? entering : visible, !started, positions)) {
      plans.set(id, { ...plan, start: time + plan.start, wireStart: time + plan.wireStart });
    }
    started = true;
  };
  const show = (element, id, fallback = false) => {
    if (!enabled()) return;
    const time = now(), plan = plans.get(id) || (fallback ? { start: time, duration: 图纸入场时长 } : null);
    if (!plan || time >= plan.start + plan.duration) return;
    if (animations.get(element)?.plan === plan) return;
    stop(element);
    element.classList.add('bpc-entering');
    const record = { plan, effects: [], outline: null }; animations.set(element, record);
    const play = (target, frames, start = 0, end = 1) => {
      const at = plan.start + plan.duration * start;
      const effect = target.animate(frames, { duration: plan.duration * (end - start), easing, fill: 'backwards' });
      effect.currentTime = time - at; effect.startTime = at;
      effect.finished.catch(() => {}); record.effects.push(effect);
      return effect;
    };
    // 外壳保持原位；只让内部文字轻轻抬起，后方窄边稍晚接入。
    const animation = play(element, [{ offset: 0, opacity: 0 }], element.matches?.('.bpc-track-card') ? .24 : 0);
    for (const shot of 图纸入场分镜(element)) play(shot.target, shot.frames, shot.start, shot.end);
    record.outline = 图纸入场描边(element);
    if (record.outline) play(record.outline, [
      { strokeDashoffset: '1', opacity: 0 },
      { offset: .12, opacity: .8 },
      { offset: .78, strokeDashoffset: '0', opacity: .55 },
      { strokeDashoffset: '0', opacity: 0 },
    ], 0, .96);
    const cleanup = () => { if (animations.get(element) === record) stop(element); };
    animation.finished.then(cleanup, cleanup);
  };
  const wireProgress = (id, time = now()) => {
    const plan = plans.get(id);
    return plan ? Math.max(0, Math.min(1, (time - plan.wireStart) / plan.wireDuration)) : 1;
  };
  return { update, show, finish, wireProgress, prefix, pending: () => [...plans.values()].some(plan => now() < plan.start + plan.duration) };
}

// 只量实际可见的卡片和控件，不把画布预留空间当作内容。
function 图纸内容范围(rectangles) {
  const valid = rectangles.filter(({ x, y, w, h }) => [x, y, w, h].every(Number.isFinite) && w > 0 && h > 0);
  if (!valid.length) return null;
  return {
    x0: Math.min(...valid.map(r => r.x)), y0: Math.min(...valid.map(r => r.y)),
    x1: Math.max(...valid.map(r => r.x + r.w)), y1: Math.max(...valid.map(r => r.y + r.h)),
  };
}

// 自动取景只平移到工作区中央，始终保留用户当前的缩放比例。
function 图纸自动镜头(bounds, area, z = 1) {
  if (!bounds || !area) return null;
  const { x0, y0, x1, y1 } = bounds, { L, T, W, H } = area;
  const w = x1 - x0, h = y1 - y0;
  if (![x0, y0, w, h, L, T, W, H, z].every(Number.isFinite) || Math.min(w, h, W, H, z) <= 0) return null;
  return { z, x: L + W / 2 - (x0 + x1) / 2 * z, y: T + H / 2 - (y0 + y1) / 2 * z };
}

// 重新打开项目时，位置和缩放一起归位；四周留白按屏幕像素计算。
function 图纸进入镜头(bounds, area) {
  if (!图纸自动镜头(bounds, area)) return null;
  const z = Math.min(1, Math.max(1, area.W - 48) / (bounds.x1 - bounds.x0),
    Math.max(1, area.H - 48) / (bounds.y1 - bounds.y0));
  return 图纸自动镜头(bounds, area, z);
}

function 需要自动取景(camera, bounds, area) {
  if (!camera || !(camera.z > 0)) return true;
  const cx = camera.x + (bounds.x0 + bounds.x1) / 2 * camera.z;
  const cy = camera.y + (bounds.y0 + bounds.y1) / 2 * camera.z;
  return Math.abs(cx - area.L - area.W / 2) > 8 || Math.abs(cy - area.T - area.H / 2) > 8;
}

const 图纸手动静置时长 = 15_000;

const 自动取景记忆键 = 'blueprint.canvas.auto-frame';
function 读自动取景(storage) {
  try { return (storage || globalThis.localStorage)?.getItem(自动取景记忆键) !== 'off'; } catch { return true; }
}
function 记自动取景(enabled, storage) {
  try { (storage || globalThis.localStorage)?.setItem(自动取景记忆键, enabled ? 'on' : 'off'); } catch { /* 本机记忆不可写时仍可切换。 */ }
}

// 开启时每 15 秒检查一次构图；手动调整从最后一次操作重新计时，关闭则取消计时。
function 创建图纸自动取景({ move, camera, enabled: initialEnabled = true, frameOnEntry = false,
  schedule = (fn, delay) => setTimeout(fn, delay), cancel = clearTimeout, now = () => performance.now() }) {
  let project, input, timer = null, placed = false, enabled = initialEnabled, nextAt = 0, manualUntil = 0;
  const stop = () => { if (timer !== null) cancel(timer); timer = null; };
  const targetFor = () => 图纸自动镜头(input?.bounds, input?.area, camera()?.z);
  const ready = () => enabled && input?.active && !!targetFor();
  const isAuto = () => enabled && now() >= manualUntil;
  const apply = animated => {
    if (!ready() || !isAuto()) return;
    if (!placed || 需要自动取景(camera(), input.bounds, input.area)) move(targetFor(), placed && animated);
    placed = true;
  };
  const arm = () => {
    if (timer !== null || !ready()) return;
    timer = schedule(tick, Math.max(0, Math.max(nextAt, manualUntil) - now()));
  };
  const tick = () => {
    timer = null;
    if (!ready()) return;
    if (now() >= Math.max(nextAt, manualUntil)) {
      manualUntil = 0; apply(true); nextAt = now() + 图纸手动静置时长;
    }
    arm();
  };
  return {
    update(next) {
      if (project !== next.project) {
        stop(); placed = false; manualUntil = 0; nextAt = now() + 图纸手动静置时长; project = next.project;
      }
      input = next;
      // 首次进入的双归位独立于持续自动取景，关闭开关也要保证打开时能看到整图。
      const entry = frameOnEntry && !placed && next.active && 图纸进入镜头(next.bounds, next.area);
      if (entry) {
        move(entry, false); placed = true; nextAt = now() + 图纸手动静置时长;
      }
      if (!ready()) { stop(); return; }
      if (!placed && isAuto()) { apply(false); nextAt = now() + 图纸手动静置时长; }
      arm();
    },
    manual() { stop(); manualUntil = now() + 图纸手动静置时长; nextAt = manualUntil; arm(); },
    pause() { stop(); if (input) input = { ...input, active: false }; },
    setEnabled(value) {
      enabled = !!value; stop(); manualUntil = 0; nextAt = now() + 图纸手动静置时长;
      if (enabled && !placed) apply(false);
      arm();
    },
    isAuto,
    dispose() { stop(); input = null; manualUntil = 0; },
  };
}

/** 图纸横排还是竖排（11-22 晚）：记在这台电脑上，存不进就按竖排。 */
const 方向键 = 'blueprint.canvas.direction';
function 读图纸方向(storage = globalThis.localStorage) {
  try { return storage?.getItem(方向键) === '横' ? '横' : '竖'; } catch { return '竖'; }
}
function 记图纸方向(方向, storage = globalThis.localStorage) {
  try { storage?.setItem(方向键, 方向 === '横' ? '横' : '竖'); } catch {}
}

/** 收起的卡（11-28）：按项目记在这台电脑上，`Set(编号)`。存不进、读不出就当都展开着。 */
const 收起键 = 项目 => `blueprint.canvas.folded.${项目 || ''}`;
function 读收起(项目, storage = globalThis.localStorage) {
  try { const v = JSON.parse(storage?.getItem(收起键(项目)) || '[]'); return new Set(Array.isArray(v) ? v.map(String) : []); } catch { return new Set(); }
}
function 记收起(项目, 收起们, storage = globalThis.localStorage) {
  try { if (收起们?.size) storage?.setItem(收起键(项目), JSON.stringify([...收起们])); else storage?.removeItem(收起键(项目)); } catch {}
}

// 面板在哪一侧，图纸与看板就在对应侧让位；收起后避开 B 与视图按钮。
function 视图留白({ leftOpen = true, leftWidth = 520, leftSide = "l" } = {}) {
  const occupied = leftOpen ? leftWidth + 40 : 24;
  const left = leftSide === "r" ? 24 : occupied;
  const right = leftSide === "r" ? occupied : 24;
  const boardOccupied = leftOpen ? leftWidth + 28 : 16;
  return { canvasLeft: left, canvasRight: right,
    boardLeft: leftSide === "r" ? 16 : boardOccupied,
    boardRight: leftSide === "r" ? boardOccupied : 16, boardTop: leftOpen ? 20 : 80 };
}

function 图纸工作区(width, insets) {
  const L = Math.min(width, insets.canvasLeft + 16), R = Math.max(L, width - insets.canvasRight);
  return { L, W: R - L, center: (L + R) / 2 };
}

// 平移同一段距离，保留缩放、纵向位置及用户当前看的范围。
function 跟随工作区(camera, previous, next) {
  if (!previous || !previous.W || !next.W) return { ...camera };
  return { ...camera, x: camera.x + next.center - previous.center };
}

    async function rpc(method, payload, signal) {
      const response = await fetch('/studio/api/rpc', { method: 'POST', credentials: 'same-origin', signal,
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ method, payload }) });
      if (!response.ok) throw new Error(译('节点操作失败（HTTP {status}）', { status: response.status }));
      const result = await response.json();
      if (!result.ok) throw new Error(result.message || 译('节点操作失败'));
      return result.value;
    }
    const history = (id, signal, fresh = false) => 共用图纸读取(id, { signal, fresh });
    const 节点标志Of = 类型 => 节点标志们.get(类型 === '专家' ? '普通' : 类型);
    /* 项目（自由蓝图 11-22）：一张蓝图就是一个文件夹，新项目一个节点都没有、也没有会话，所以项目拿文件夹路径认（layout 传 `projectPath`）。
       `projects` 按路径存：{ tree（`台树` 折好的）, treeVersion, running（会话 → 此刻在不在跑）, cwd, loading, error }。 */
    const projects = new Map(), loads = new Map(), listeners = new Set();
    const refreshTimers = new Map();
    const runningVersions = new Map();
    let runningClock = 0, treeClock = 0;
    let stream;
    const 树Of = data => data?.lineage?.tree || data?.tree || (data?.节点们 || data?.根们 ? data : null);
    const questionProjection = 创建问题投影();
    const questionSource = { getSnapshot: questionProjection.getSnapshot,
      subscribe(listener) { const off = questionProjection.subscribe(listener); connect(); return off; } };
    const publish = () => { for (const listener of listeners) listener(); };
    /** SSE 帧、旧的会话号认回到哪个项目：路径对得上，或者树上有这个会话。 */
    const 项目Of = 键 => 键 && (projects.has(键) ? 键 : [...projects].find(([, p]) => p.tree?.nodes?.some(n => n.会话 === 键))?.[0]);
    function remember(data, key, version) {
      const receivedTree = 树Of(data);
      if (!receivedTree) throw new Error(译("项目图纸形状不合：缺少 根们 或 节点们"));
      const previous = projects.get(key);
      // 读取期间收到过更新的实时树，就保留那份，避免旧 HTTP 响应把状态倒退。
      const keepTree = (previous?.treeVersion || 0) > version.tree;
      const tree = keepTree ? previous.tree : 台树({ ...receivedTree, project: key });
      projects.set(key, { tree, treeVersion: Math.max(previous?.treeVersion || 0, version.tree), running: previous?.running || {},
        cwd: key, loading: false, error: "" });
      while (projects.size > 16) projects.delete(projects.keys().next().value);
      publish();
      return projects.get(key);
    }
    async function loadProject(key, force = false) {
      if (!key) return null;
      if (!force && projects.has(key)) return projects.get(key);
      if (loads.has(key)) return loads.get(key);
      const version = { tree: ++treeClock };
      const pending = history(key, undefined, force).then(data => remember(data, key, version))
        .finally(() => { if (loads.get(key) === pending) loads.delete(key); });
      loads.set(key, pending);
      return pending;
    }
    function connect() {
      if (stream) return;
      // 全项目广播；不因看图提升冷会话为活会话。
      stream = new EventSource("/studio/api/stream", { withCredentials: true });
      // 重连以后每个看着的项目重读一次树（断线期间的变化不丢）。
      stream.onopen = () => { for (const key of projects.keys()) void loadProject(key, true).catch(() => {}); };
      stream.onmessage = event => {
        try {
          const frame = JSON.parse(event.data);
          questionProjection.accept(frame);
          const key = 项目Of(frame.项目) || 项目Of(frame.root);
          if (frame.type === "blueprint.tree" && key) {
            const tree = 树Of(frame);
            if (!tree) throw new Error(译("项目实时图纸形状不合"));
            projects.set(key, { ...projects.get(key), tree: 台树({ ...tree, project: key }), treeVersion: ++treeClock, loading: false, error: "" });
            publish();
          } else if (frame.type === 'blueprint.busy' && typeof frame.busy === 'boolean') {
            runningVersions.set(frame.session, ++runningClock);
            for (const [root, previous] of projects) {
              if (previous.tree?.nodes?.some(node => node.会话 === frame.session)) {
                projects.set(root, { ...previous, running: { ...previous.running, [frame.session]: frame.busy } });
              }
            }
            publish();
          } else if (frame.type === "blueprint.roster_changed" && key) {
            clearTimeout(refreshTimers.get(key));
            refreshTimers.set(key, setTimeout(() => {
              refreshTimers.delete(key);
              void loadProject(key, true).catch(error => {
                projects.set(key, { ...projects.get(key), error: error.message }); publish();
              });
            }, 250));
          } else if (frame.type === "blueprint.tree_error" && key) {
            projects.set(key, { ...projects.get(key), error: frame.message }); publish();
            // 后台重载那一刻算树失败（inactive context）：一秒后再读一次，读到就把错撤了。
            if (/inactive context/.test(String(frame.message || ''))) setTimeout(() => { void loadProject(key, true).catch(() => {}); }, 1000);
          }
        } catch (error) {
          for (const [root, previous] of projects) projects.set(root, { ...previous, error: error.message });
          publish();
        }
      };
      stream.onerror = () => {
        for (const [root, previous] of projects) projects.set(root, { ...previous, error: 译("图纸实时连接中断，正在重连") });
        publish();
      };
    }

    /* ── 图纸（自由蓝图 11-22）：最上面一排是各个第一个节点，每个节点后面接的排在它下面。
       排法在 台树.js（台树、排台树）。砖照旧由原渲染器的可选「顶栏右签」画；这里定位置、接动画、镜头、加号、拖动和删除。 */
    /* 位置变化 540ms、入场 450ms、退场 160ms；入场单独使用舒展的曲线。 */
    const 动长 = 540, 缓出 = t => 图纸缓出(t);
    // 竖排加节点时的虚线卡：借分工方案灰卡，号 '新' 的假方案（不会和后台的方案号撞：后台的方案号是数字）。
    const 虚案 = '新', 虚卡号 = `方案:${虚案}:新`;
    /* 11-23 晚用户在磁块版上圈掉虚线卡：「就不要这个部分了」——几种节点已经是一列真的节点卡，新节点的位置不再先画一张虚线卡；
       线直接从点开的那个加号出来、分进每一张卡。虚线卡那一套先关着（改回 true 就回来）。 */
    const 用虚卡 = false;
    /** 一排末尾那个「同一层再加一个」的加号（11-24）的选择器：面板认它当锚。 */
    const 层加锚 = 上一层 => `.bpc-sib-add[data-parent="${CSS.escape(String(上一层))}"]`;
    const 能动 = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const 线样 = el => el.classList.contains("o-gone") ? ["#A8ADAE", 1, ""] : el.classList.contains("o-idle") ? ["var(--edge-plan)", 1.25, "4 4"]
      : el.classList.contains("o-dead") ? ["var(--edge-dead)", 1, ""] : ["var(--edge-live)", 1.5, ""];

    const 取柔和皮肤 = () => document.documentElement.hasAttribute('data-blueprint-editorial-paper') ? 'paper'
      : document.documentElement.hasAttribute('data-blueprint-soft-workbench') ? 'soft' : '';
    const 订柔和皮肤 = listener => {
      window.addEventListener('blueprint-soft-workbench', listener);
      return () => window.removeEventListener('blueprint-soft-workbench', listener);
    };
    const 取工程皮肤 = () => document.documentElement.hasAttribute('data-blueprint-engineering-skin');
    const 订工程皮肤 = listener => {
      window.addEventListener('blueprint-engineering-skin', listener);
      return () => window.removeEventListener('blueprint-engineering-skin', listener);
    };
    const 工程状态标签 = () => [["ask", 译("待回答")], ["stop", 译("已停止")], ["run", 译("正在运行")],
      ["wait", 译("等待中")], ["done", 译("已完成")], ["idle", 译("未启动")], ["dead", 译("废掉")]];

    function 工程节点索引({ panelRef, items, states, query, onQuery, onLocate, onClose }) {
      return h("aside", { className: "bpc-engineering-index", ref: panelRef, "aria-label": 译("节点索引"), onKeyDown: event => { if (event.key === "Escape") onClose(); } },
        h("header", null, h("strong", null, 译("节点索引")), h("button", { type: "button", onClick: onClose, "aria-label": 译("关闭节点索引") }, "×")),
        h("div", { className: "bpc-engineering-search" },
          h("input", { autoFocus: true, type: "search", value: query, onChange: event => onQuery(event.target.value),
            placeholder: 译("搜索节点编号或名称"), "aria-label": 译("搜索节点编号或名称") })),
        h("div", { className: "bpc-engineering-results", role: "region", "aria-label": 译("节点索引") },
          items.length ? h("ul", null, items.map(({ node, state }) => h("li", { key: node.node_id },
            h("button", { type: "button", onClick: () => onLocate(node.node_id),
                style: { "--engineering-state": `var(--st-${state}-rail)` } },
              h("code", null, node.号), h("span", { className: "bpc-engineering-result-name", title: node.名字 }, node.名字),
              h("small", null, states[state]), h("span", { "aria-hidden": true }, "↗")))))
            : h("p", { role: "status" }, 译("没有匹配的节点"))));
    }
    const 取放映皮肤 = () => document.documentElement.hasAttribute('data-blueprint-cinema');
    const 订放映皮肤 = listener => {
      window.addEventListener('blueprint-cinema-skin', listener);
      return () => window.removeEventListener('blueprint-cinema-skin', listener);
    };
    /* `projectPath`：layout 当前打开的项目文件夹（自由蓝图 11-22：新项目没有节点、没有会话，拿路径认）。 */
    /* 段二（11-22 晚）：看板撤了，只有图纸；`onNeedProject()`：还没有项目（主页那张空白蓝图）时第一次建节点，请 layout 先建项目、回它的路径。 */
    function Canvas({ leftOpen = true, leftWidth = 520, leftSide = "l", leftAtTop = true, useSessions, navigate, onSelectNode, onNodeDocument, onOpenNodeTab, onProjectChange, hideWorkbenchToolbar, projectName, projectPath, onNeedProject, homeProjects, onOpenProject, onToggleStar, onTrashProject, onEditProject, templateDraft, onTemplateDraft, blankPage, onBlankPage, setAddNodeTab }) {
      const view = 'canvas';
      const 固定首页 = !projectPath && !templateDraft && !blankPage;
      const sessionId = useSessions(state => Object.values(state.byId).find(row => (row.retainedBy?.mainView || 0) > 0)?.id);
      const 图纸键 = projectPath || '';
      const [读取状态, set读取状态] = React.useState(null);
      const data = React.useMemo(() => 读取状态?.key === 图纸键 ? 读取状态.data
        : projects.get(图纸键) || { tree: null, loading: !!图纸键, error: '' }, [读取状态, 图纸键]);
      const [notice, setNotice] = React.useState('');
      const 语言 = use界面语言(React);
      const [operationVersion, redrawOperations] = React.useReducer(value => value + 1, 0);
      const pendingOperations = React.useRef(new Set());
      // 加节点面板（右边）：{ 上一层, 名字, 次 }；null＝关着。
      const [加节点目标, set加在] = React.useState(null);
      const 加在 = 加节点目标?.图纸键 === 图纸键 ? 加节点目标 : null;
      const [新节点待定位, set新节点待定位] = React.useState(null);
      // 版本叠（段三 2.4，11-24 样稿乙）：开着的那一摞 { id, 号, 名字, 描述, 卡: { x, y, w, h } }。
      const [版本开, set版本开] = React.useState(null);
      const 版本收起Ref = React.useRef(null);
      // 画布底部一行轻提示，几秒后自己消失（11-23：继承上下文没接上时用）。
      const [轻话, set轻话] = React.useState(null), 轻话时 = React.useRef(0);
      const 轻提示 = 字 => { clearTimeout(轻话时.current); set轻话(前 => ({ 字, 次: (前?.次 || 0) + 1 })); 轻话时.current = setTimeout(() => set轻话(null), 4200); };
      const viewportRef = React.useRef(null);
      const sceneRef = React.useRef(null), panRef = React.useRef(null);
      const zoomRef = React.useRef(null);
      const stageRef = React.useRef(null);
      const chromeRef = React.useRef(null), projectToolbarRef = React.useRef(null);
      const wiresRef = React.useRef(null);
      const motionRef = React.useRef(null), ghostRef = React.useRef(null);
      const 镜动 = React.useRef(0), 线动 = React.useRef(0);
      const 入场动效 = React.useRef(null);
      const 自动取景Ref = React.useRef(null);
      // 横排还是竖排（用户 11-22 晚：「增加一个排列顺序的按钮，可以切换横向排列还是纵向排列」）：工具条上一个钮切，记在这台电脑上。
      const [方向, set方向] = React.useState(读图纸方向);
      const 生长动效 = () => 入场动效.current ||= 创建图纸入场动效({ enabled: 能动 });
      React.useEffect(() => () => {
        入场动效.current?.finish();
        自动取景Ref.current?.dispose();
        cancelAnimationFrame(镜动.current); cancelAnimationFrame(线动.current);
      }, []);
      const 放映皮肤 = React.useSyncExternalStore(订放映皮肤, 取放映皮肤);
      const [放映专注, set放映专注] = React.useState(true);
      const 柔和皮肤 = React.useSyncExternalStore(订柔和皮肤, 取柔和皮肤);
      const 工程皮肤 = React.useSyncExternalStore(订工程皮肤, 取工程皮肤);
      const 工程索引Ref = React.useRef(null), 工程索引钮Ref = React.useRef(null);
      const [工程筛选, set工程筛选] = React.useState(null);
      const [工程索引开, set工程索引开] = React.useState(false);
      const [工程搜索, set工程搜索] = React.useState('');
      // 状态只照后台给的那个字（段二 2.7），不拿 dsh 的在跑不在跑去猜。
      // 主页点模板先只画预览（12-02，模板预览.js）：只在空白页、没有项目时画；回首页、进项目就没了。
      const [模板预览, set模板预览] = React.useState(null);
      React.useEffect(() => { if (!blankPage || projectPath) set模板预览(null); }, [blankPage, projectPath]);
      const 显示树 = React.useMemo(() => 模板预览 ? 台树(预览树Of(模板预览)) : data.tree ? 台树(data.tree) : null, [模板预览, data.tree]);
      /* 加节点先摆一张虚线卡（11-23 用户挑了竖排样稿乙，又说「横排也一样，统一」）：新节点会落在哪，图上就先在那里多画一张——借分工方案灰卡那一套
         （号 '新' 的一份假方案，只进画图用的树，不进收件箱、不出方案条），名字、类型跟着面板里填的变。 */
      const [新卡字, set新卡字] = React.useState({ 类型: '普通', 大师: '', 名字: '' });
      /* 收件箱贴在第一个节点的卡下面（11-23 用户：「贴在总管卡下面，没有总管时先不显示」；同晚撤了 superagent，「第一个节点本身就可以成为 superagent」）：
         哪一张认后台的 `树.总管`（最上面一排第一个节点）。图纸里在它旁边放一个坞，收件箱用传送门画进去，跟着图纸平移缩放。图上没有节点就不显示。
         11-27 用户：「我希望放在侧面，向上展开，不要影响节点图的结构」——坞挂在这张卡左边、底边和卡底对齐，件多了往上长；
         排布不再给它留地方。它是最上面一排（横排是最左一列）的第一张，左边和上面都没有别的卡，碰不上。 */
      const 总管号 = 显示树?.总管?.编号 != null ? String(显示树.总管.编号) : null;
      const [收件坞, set收件坞] = React.useState(null);
      // 收件箱长高了，看全的范围跟着变（不重排）。
      React.useEffect(() => {
        if (!收件坞 || typeof ResizeObserver !== 'function') return;
        const o = new ResizeObserver(() => latest.current.更新取景?.()); o.observe(收件坞);
        return () => o.disconnect();
      }, [收件坞]);
      const 画虚卡 = 用虚卡 && !!(加在 && !加在.方案);
      // 收起（11-28 用户：「在所有节点的这个位置，变成一个压缩和展开的按钮，点一下可以隐藏所有子节点，包括子节点的子节点」）：
      // 收起的卡后面整棵不画；记在这台电脑上，按项目分开。
      const 收起项目 = data.tree?.project || '';
      const [收起们, set收起们] = React.useState(() => 读收起(收起项目));
      React.useEffect(() => { set收起们(读收起(收起项目)); }, [收起项目]);
      const 切收起 = 号 => set收起们(前 => { const 新 = new Set(前); if (新.has(号)) 新.delete(号); else 新.add(号); 记收起(收起项目, 新); return 新; });
      const 画树 = React.useMemo(() => {
        if (!显示树) return 显示树;
        let 树 = 显示树;
        if (画虚卡) {
          const 案 = { 号: 虚案, 提的: 加在.上一层, 节点们: [{ 键: '新', 类型: 新卡字.类型 || '普通', 大师: 新卡字.大师 || '', 名字: 新卡字.名字 || 译('新节点'), 描述: '' }] };
          树 = 台树({ ...显示树, 方案们: [...(显示树.方案们 || []), 案] });
        }
        return 收起树(树, 收起们);
      }, [显示树, 画虚卡, 加在?.上一层, 新卡字, 收起们]);
      // 每张卡后面一共有几个（连后面的后面），收起钮照它画；照整棵算，收起了也知道藏着几个。
      const 后面几个 = React.useMemo(() => 后面几个Of(显示树?.nodes || []), [显示树]);
      const 工程图 = 工程皮肤 && view === 'canvas' ? 显示树 : null;
      const 工程项 = React.useMemo(() => (工程图?.nodes || []).map(node => ({
        node, state:节点砖态(node.带们.filter(band => band.种类 !== 'sub')),
      })), [工程图]);
      const 工程状态 = React.useMemo(() => {
        const groups = new Map();
        for (const { node, state } of 工程项) {
          if (!groups.has(state)) groups.set(state, []);
          groups.get(state).push(node.node_id);
        }
        return groups;
      }, [工程项]);
      const mirrorRef = React.useRef(null), 拖节点Ref = React.useRef(null), 加面板Ref = React.useRef(null), 线Ref = React.useRef(null);
      const latest = React.useRef({ navigate, onSelectNode, onNodeDocument, view, tree: data.tree });
      Object.assign(latest.current, { 切收起, 后面几个, 收起们 });
      latest.current = { ...latest.current, sessionId, navigate, onSelectNode, onNodeDocument, onOpenNodeTab, view, tree: 显示树, running: data.running, 项目名: projectName || '', 加在, 方向, 总管号,
        模板预览, set模板预览, onBlankPage };
      // 加节点面板要的：哪几家外部 agent 开着、有哪些大师（GET platform?加节点=1）。
      latest.current.加节点选项 ||= async () => {
        // 画布的树可能还没加载，或暂时仍是上一张。用界面已选定的蓝图路径查开关。
        const query = new URLSearchParams({ 项目: latest.current.projectPath || '', 加节点: "1" });
        const response = await fetch("/studio/api/platform?" + query, { credentials: "same-origin", cache: "no-store" });
        const data = await response.json().catch(() => null);
        return data?.ok ? data.value : null;
      };
      // 主页（11-23）：左边的模板卡要模板们（和加节点要的同一个接口）；空白蓝图露出来的时候读一次。
      const [首页模板们, set首页模板们] = React.useState([]), [模板们版, set模板们版] = React.useState(0);
      /** 主页模板卡上的删除（11-24）：模板所有项目共用，不带项目发；删完重读一次模板们。 */
      latest.current.首页删模板 ||= async 名 => {
        const response = await fetch("/studio/api/platform", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ 动作: '删模板', 名 }) });
        const data = await response.json().catch(() => null);
        if (!data?.ok) throw new Error(data?.message || 译("没办成"));
        set模板们版(v => v + 1);
      };
      latest.current.首页模板们 = 首页模板们;
      const 是空图 = !data.loading && !data.error && !(显示树?.nodes?.length);
      React.useEffect(() => {
        if (!是空图) return;
        let 活 = true;
        latest.current.加节点选项().then(值 => { if (活) set首页模板们(值?.模板们 || []); }).catch(() => {});
        return () => { 活 = false; };
      }, [是空图, projectPath, 模板们版]);
      // 平台操作可能在 layout 切进新项目之前完成，暂存刚建的文件夹。
      React.useEffect(() => { latest.current.刚建 = null; latest.current.首页待建项目 = null; }, [projectPath]);
      latest.current.projectPath = projectPath;
      latest.current.要项目 = onNeedProject;
      /** 主页点模板（11-23 用户：「默认新建一个项目，然后把对应的结构都放上去，都不开启」）：不管眼下停在哪张空白蓝图上，都先新建一个项目、进去，
          再照模板整棵开出来（后台 用模板 建的节点本来就都不开工）；请求带着新项目的文件夹发，不靠图纸那边的 props 跟上。出错报在图上。 */
      // 12-02 用户：「点开模板，一个对话都没启动，那么就不默认新建项目」——改成只进空白页、画预览（模板预览.js）；第一次开始、说话时才建项目（下面 预览成真）。
      latest.current.首页用模板 = async 名 => {
        const 模 = (latest.current.首页模板们 || []).find(x => x.名 === 名);
        if (!模) throw new Error(译('没有这个模板'));
        latest.current.onBlankPage?.();
        latest.current.set模板预览(开预览(模));
      };
      /** 预览上要真干活了：请 layout 建项目，照预览（改过的）整棵建出来，补上预览里选的项目模型、外部模型；回 { 根, 键们: 键 → 编号 }。 */
      // 「全部开始」会同时开好几个：只建一次，同时来的等同一次（latest.current.预览成真中）。
      latest.current.预览成真 ||= () => latest.current.预览成真中 ||= (async () => {
        const 预 = latest.current.模板预览;
        latest.current.刚建 = null;
        const 根 = latest.current.刚建 = await latest.current.要项目?.();
        if (!根) throw new Error(译('还没有项目'));
        const 值 = await latest.current.平台({ 项目: 根, 动作: '用模板', 名: 预.名, 节点们: 预览交出(预) });
        const 键们 = 值?.键们 || {};
        for (const x of 预.节点们) if (x.外部模型 && 键们[x.键]) await latest.current.平台({ 项目: 根, 动作: '设外部模型', 编号: 键们[x.键], 外部模型: x.外部模型 }).catch(() => {});
        if (预.模型?.provider && 预.模型?.model) await latest.current.平台({ 项目: 根, 动作: '设模型', ...预.模型 }).catch(() => {});
        latest.current.模板预览 = null; latest.current.set模板预览(null);
        return { 根, 键们 };
      })().finally(() => { latest.current.预览成真中 = null; });
      /** 主页卡上长灰树：读那张蓝图的树，折成 [{ 键, 名字, 类型, 大师, 接在 }]（灰的方案节点不算）。 */
      latest.current.首页读树 ||= async path => {
        const 树 = 树Of(await history(path));
        // 方案里待改的卡照现在的样子（改前）长，不长改完的。
        return (树 ? 台树(树).nodes : []).filter(node => !node.灰).map(node => ({ ...node, ...node.改前 })).map(node => ({ 键: node.node_id, 名字: node.名字, 类型: node.类型, 大师: node.大师, 接在: node.上一层 || null }));
      };
      const cam = React.useRef({ x: 0, y: 0, z: 1 }), 镜头目标 = React.useRef(null);
      const project = data.tree?.project || "";
      React.useEffect(() => {
        set工程筛选(null);
        set工程索引开(false);
        set工程搜索('');
      }, [project, 工程皮肤, view]);
      const 工程焦态 = 工程状态.has(工程筛选) ? 工程筛选 : null;
      const 工程结果 = React.useMemo(() => {
        if (!工程索引开) return [];
        const query = 工程搜索.trim().toLocaleLowerCase();
        return 工程项.filter(({ node, state }) => (!工程焦态 || 工程焦态 === state) &&
          (!query || [node.号, node.名字].some(value => String(value ?? '').toLocaleLowerCase().includes(query))));
      }, [工程索引开, 工程搜索, 工程项, 工程焦态]);
      latest.current.图纸规格 = { ...(工程皮肤 ? 工程台树规格 : 柔和皮肤 ? 柔和台树规格 : 台树规格), 方向 };
      latest.current.折线圆角 = 柔和皮肤 ? 7 : 0;
      /** 一个节点在左窗里是哪一份：编号、名字、它的会话（还没开始过的没有会话）。 */
      // 队员（11-27，节点自己开的子 agent）带上 `队员`：左窗认它（节点信息照图上的拼、对话最前面不放信息卡）。
      // Codex、Claude Code（节点和它们自己开的队员，11-27）没有 dsh 会话：带上 `外部`，左窗换成它的对话页；队员的「会话」是 Codex 的 thread／Claude 的 task，不是 dsh 的。
      const 节点文档 = (node, root = latest.current.tree?.project) => { const 名 = 外部名Of(node), Agent = Agent按类型[node.类型];
        return { root, path: null, title: `${node.号} ${node.名字 || ''}`.trim(), id: node.号,
          session: 名 ? null : node.会话 || null, nodeSession: 名 ? null : node.会话 || null, ...(node.队员 ? { 队员: true } : {}),
          ...(名 ? { 类型: node.类型, 外部: { 执行者: 名, 短名: Agent.短名, model: node.外部当前模型?.model || '',
            effort: node.外部当前模型?.effort || '', ...(Agent.驱动 === 'ACP' ? { ACP: Agent.key } : {}) } } : {}) }; };
      const 外部名Of = node => Agent按类型[node.类型]?.名 || '';
      /** 点卡时按需开会话，等用户开口或点开始。 */
      const 打开节点 = async (node, { id, root, 仍想打开 }) => {
        if (!仍想打开()) return;
        const 外部 = 外部名Of(node);
        let 会话 = node.会话 || null;
        if (!外部 && !会话) {
          try {
            const 值 = await latest.current.平台({ 动作: '开对话', 编号: node.号, ...(root ? { 项目: root } : {}) });
            会话 = 值?.会话 || 值?.结果?.会话 || null;
          } catch { /* 会话暂时打不开时，仍可选中节点。 */ }
        }
        if (!仍想打开()) return;
        const current = latest.current, doc = 节点文档({ ...node, 会话 }, root || undefined);
        // 外部节点没有 dsh 会话，选中框需要记住本项目的卡片。
        current.外部选中 = 外部 ? { id, 项目: doc.root || '', 会话时: current.sessionId ?? null } : null;
        mirrorRef.current?.select(doc.session || id);
        current.onSelectNode(doc);
        if (doc.session) current.navigate(doc.session);
      };
      /** 打开某一块的某个左窗页签（插槽、对话）。 */
      latest.current.openNodeTab = (id, tab) => {
        const current = latest.current, node = current.tree?.nodes.find(node => node.node_id === id || node.号 === id);
        if (!node || !current.onOpenNodeTab) return;
        current.打开节点请求 = Symbol();
        current.onOpenNodeTab(节点文档(node), tab);
        if (tab === "chat" && node.会话 && !外部名Of(node)) current.navigate(node.会话);
      };
      /** 加、改、挪、删、开始、暂停都发给平台入口（接口 2.5），带着项目文件夹。 */
      latest.current.平台 = async 要 => {
        // 模板预览上（12-02）：加、改、挪、删只改预览；开始、说话这些先建项目、照预览建好，再把编号换成真的接着做。
        if (!要.项目 && latest.current.模板预览) {
          const 果 = 预览做(latest.current.模板预览, 要);
          if (果) { latest.current.模板预览 = 果.预览; latest.current.set模板预览(果.预览); return 果.值; }
          const 成 = await latest.current.预览成真();
          要 = { ...要, 项目: 成.根, ...(要.编号 != null ? { 编号: 成.键们[String(要.编号)] ?? 要.编号 } : {}) };
        }
        let root = 要.项目 || latest.current.tree?.project || projectPath || latest.current.刚建;
        // 主页那张空白蓝图还没有项目（段二 2.5）：第一次建节点时请 layout 先建项目（POST /project），再在里面加节点。
        if (!root && (要.动作 === '加节点' || 要.动作 === '用模板') && onNeedProject) root = latest.current.刚建 = await onNeedProject();
        if (!root) throw new Error(译('还没有项目'));
        const response = await fetch("/studio/api/platform", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...要, 项目: root }) });
        const data = await response.json().catch(() => null);
        if (!data?.ok) throw new Error(data?.message || 译("没办成"));
        // 改了结构：马上重读一次图，不等后台那一路推送（11-21 用户：「我希望点击确定的那一刻……就已经在画布上」）。
        if (root && ["加节点", "导入外部会话", "外部对话分支", "新建对话分支", "用模板", "对节点说", "改节点", "挪节点", "删节点", "恢复节点", "开始", "暂停", "标记", "改方案", "确认方案", "撤方案", "回收件", "关闭收件提醒", "设模型"].includes(要.动作)) await loadProject(root, true).catch(() => {});
        return data.value;
      };
      /** 卡上的开始／暂停（一个钮）：节点没开过会话也能开始，宿主会开一个干净的会话。 */
      latest.current.operate = async (number, action) => {
        const root = latest.current.tree?.project, key = root + '|' + number;
        if ((!root && !latest.current.模板预览) || pendingOperations.current.has(key)) return;
        pendingOperations.current.add(key); redrawOperations(); setNotice('');
        try { await latest.current.平台({ 动作: action === 'stop' ? '暂停' : '开始', 编号: number }); }
        catch (error) { if (latest.current.tree?.project === root) setNotice(error.message || String(error)); }
        finally { pendingOperations.current.delete(key); redrawOperations(); }
      };
      /** 工具栏上的「全部暂停」：在跑的节点一个个暂停。 */
      latest.current.全部暂停 = async () => {
        const nodes = (latest.current.tree?.nodes || []).filter(node => node.状态 === '在做');
        if (!nodes.length) { setNotice(译('没有在跑的节点')); return; }
        await Promise.all(nodes.map(node => latest.current.operate(node.号, 'stop')));
      };
      /** 工具栏上的「全部启动」（11-23 用户：「全部开始的按钮怎么没了，给我加回来」）：没开始的、停了的节点一个个开始；
          在做的、等你的、等节点的、交了的、方案里还灰着的不动。 */
      latest.current.全部开始 = async () => {
        const nodes = (latest.current.tree?.nodes || []).filter(node => !node.灰 && (node.状态 === '没开始' || node.状态 === '停了'));
        if (!nodes.length) { setNotice(译('没有停着的节点')); return; }
        await Promise.all(nodes.map(node => latest.current.operate(node.号, 'start')));
      };
      /** 删除：先问后台会一起删掉哪些，弹框列出来，确认才删。 */
      latest.current.删节点 = async 编号 => {
        const 项目 = latest.current.tree?.project, 模板 = latest.current.模板预览;
        try {
          const 预览 = await latest.current.平台({ 动作: '删节点预览', 编号 });
          if (!(await 确认删节点({ ...预览, 可回收: !模板 }))) return;
          if (latest.current.tree?.project !== 项目 || latest.current.模板预览 !== 模板) return;
          await latest.current.平台({ 动作: '删节点', 编号, 项目 });
        } catch (error) { setNotice(error?.message || String(error)); }
      };
      /** 卡顶的 v 钮（段三 2.4）：量出那张卡在图纸上的位置，原地开一摞；同一张再点就收起。加节点面板开着就先关。 */
      latest.current.开版本 = (id, 砖) => {
        const node = latest.current.tree?.nodes.find(n => n.node_id === id);
        if (!node || node.灰) return;
        if (版本开?.id === id && 版本收起Ref.current) { 版本收起Ref.current(); return; }
        set加在(null);
        set版本开(前 => 前?.id === id ? null : { id, 号: node.号, 名字: node.名字 || '',
          卡: { x: parseFloat(砖?.style.left) || 0, y: parseFloat(砖?.style.top) || 0, w: 砖?.offsetWidth || 200, h: 砖?.offsetHeight || 96 } });
      };
      const 平台读 = async (参, signal) => {
        const query = new URLSearchParams({ 项目: latest.current.tree?.project || '', ...参 });
        const response = await fetch("/studio/api/platform?" + query, { credentials: "same-origin", cache: "no-store", signal });
        const data = await response.json().catch(() => null);
        if (!data?.ok) throw new Error(data?.message || 译("读取失败"));
        return data.value;
      };
      latest.current.读版本 = async 号 => (await 平台读({ 版本: 号 }))?.版本们 || [];
      // 打开的是这个节点的对话时，侧栏跟随版本切换。
      const 看着这里 = 会话们 => !!latest.current.sessionId && (会话们 || []).includes(latest.current.sessionId);
      const 外部重读 = id => {
        const node = latest.current.tree?.nodes.find(n => n.node_id === id);
        if (node && 外部名Of(node)) window.dispatchEvent(new CustomEvent('blueprint:external-reload', { detail: { root: latest.current.tree?.project, id: node.号 } }));
      };
      latest.current.切版本 = async (id, 号, 第几版, 会话, 会话们) => {
        await latest.current.平台({ 动作: '切版本', 编号: 号, 第几版 });
        外部重读(id);
        if (!会话 || !看着这里(会话们) || latest.current.sessionId === 会话) return;
        const node = latest.current.tree?.nodes.find(n => n.node_id === id);
        if (node) latest.current.onSelectNode?.({ ...节点文档(node), session: 会话, nodeSession: 会话 });
        latest.current.navigate?.(会话);
      };
      /** 点加号：面板从这个加号延伸出来（11-22 晚用户：「点开默认是从➕延伸出来的一个界面，二者是连着的」），`锚` 记的是那个加号。
          上一层 null＝最上面一排新开一个；灰的（方案里的）卡下面的加号＝往方案里接一个在它后面。 */
      latest.current.开加号 = (上一层, { 同层 = false } = {}) => {
        const node = 上一层 == null ? null : latest.current.tree?.nodes.find(node => node.node_id === 上一层);
        if (node?.灰) { latest.current.开方案加(node.方案, node.键, node.名字); return; }
        // 同层＝从那一排末尾的加号点开的：一样接在 node 后面，面板从那个加号延伸出来、往同一排的方向走（和根那一排旁边的加号一样）。
        const 锚 = node ? (同层 ? 层加锚(node.node_id) : `.bpc-card-add[data-node="${CSS.escape(String(node.node_id))}"]`)
          : stageRef.current?.querySelector(':scope > .bpc-root-add') ? '.bpc-root-add' : '.bpc-empty-add > span';
        set加在(previous => ({ 图纸键, 上一层: node ? node.node_id : null, 名字: node?.名字 || '', 上一层类型: node?.类型 || '', 同层, 次: (previous?.次 || 0) + 1, 锚 }));
      };
      /* ── 分工方案（段二）：树上的 方案们 画成灰节点；改、加、拿掉都整份发 改方案；方案旁边「确认」「不要」。 ── */
      const 方案Of = 号 => (latest.current.tree?.方案们 || []).find(案 => String(案.号) === String(号));
      /** 点一个灰节点：右边同一个面板改它。 */
      latest.current.开方案项 = id => {
        const node = latest.current.tree?.nodes.find(node => node.node_id === id);
        if (!node?.灰) return;
        set加在(previous => ({ 图纸键, 上一层: node.上一层, 名字: node.名字, 次: (previous?.次 || 0) + 1, 锚: `.nbrick[data-brick="${CSS.escape(String(node.node_id))}"]`,
          方案: { 号: node.方案, 键: node.键, 名字: node.名字, 初: { 类型: node.类型, 大师: node.大师 || null, 名字: node.名字, 描述: node.描述, 编号: node.号 || '' } } }));
      };
      /** 卡顶的「换类型」（11-26 用户：「我希望没启动的节点，用户可以点击节点上的按钮，来切换节点类型」）：右边同一块面板，钉在这张卡旁边，只换类型。 */
      latest.current.开换类型 = async id => {
        const { tree, 模板预览: 预览 } = latest.current;
        const node = tree?.nodes.find(node => node.node_id === id);
        if (!node || node.灰 || !能换类型(node)) return;
        const 请求 = latest.current.读取换类型 = Symbol();
        if (latest.current.加在?.换类型?.编号 === node.号) { set加在(null); return; }
        set版本开(null);
        const 仍在这张图 = () => latest.current.读取换类型 === 请求 &&
          latest.current.tree?.project === tree.project && latest.current.模板预览 === 预览;
        let 关键信息;
        try {
          if (预览) {
            const 草稿 = 预览.节点们.find(节 => 节.键 === node.号);
            关键信息 = 草稿?.完整 ?? 草稿?.描述 ?? '';
          } else {
            const query = new URLSearchParams({ 项目: tree.project, id: node.号 });
            const response = await fetch('/studio/api/node-information?' + query, { credentials: 'same-origin', cache: 'no-store' });
            const data = await response.json().catch(() => null);
            if (!response.ok || !data?.ok || typeof data.value?.文件 !== 'string')
              throw new Error(data?.message || 译('读取失败'));
            关键信息 = data.value.文件;
          }
        } catch (error) {
          if (仍在这张图()) setNotice(error?.message || String(error));
          return;
        }
        if (!仍在这张图()) return;
        set加在(previous => ({ 图纸键, 上一层: node.上一层, 名字: node.名字, 次: (previous?.次 || 0) + 1, 锚: `.nbrick[data-brick="${CSS.escape(String(node.node_id))}"]`,
          换类型: { 编号: node.号, 初: { 类型: node.类型 || '普通', 大师: node.大师 || null, 名字: node.名字, 关键信息,
            模型: node.模型 || null, 外部模型: node.外部模型 || null, 外部当前模型: node.外部当前模型, 会话: node.会话 } } }));
      };
      /** 往方案里加一个：接在方案里那一项（键）后面，不给就接在提方案的那个节点后面。 */
      latest.current.开方案加 = (号, 接在 = null, 名字 = '') => {
        const 锚 = 接在 ? `.bpc-card-add[data-node="${CSS.escape(方案节点号(号, 接在))}"]` : `.bpc-plan-bar[data-plan="${CSS.escape(String(号))}"]`;
        set加在(previous => ({ 图纸键, 上一层: null, 名字, 次: (previous?.次 || 0) + 1, 方案: { 号 }, 接在, 锚 }));
      };
      latest.current.改方案 = (号, 节点们) => latest.current.平台({ 动作: '改方案', 号, 节点们 });
      /** 待删那片最上面那张卡上的「不删了」（11-26）：从方案里拿掉删它的那一项，别的项原样。 */
      latest.current.不删了 = async id => {
        const node = latest.current.tree?.nodes.find(node => node.node_id === id), 案 = node?.待删 && 方案Of(node.待删);
        const 项 = 案?.节点们?.find(x => String(x.删 ?? '') === String(node.号));
        if (!项) return;
        try { await latest.current.改方案(案.号, 方案拿掉(案.节点们, 项.键)); } catch (error) { setNotice(error?.message || String(error)); }
      };
      latest.current.拿掉方案项 = async id => {
        const node = latest.current.tree?.nodes.find(node => node.node_id === id), 案 = node && 方案Of(node.方案);
        if (!案) return;
        try { await latest.current.改方案(案.号, 方案拿掉(案.节点们, node.键)); } catch (error) { setNotice(error?.message || String(error)); }
      };
      latest.current.定方案 = async (号, 确认) => {
        const { projectPath: 项目, 打开节点请求: 请求, sessionId: 原会话 } = latest.current;
        try {
          const 说明 = 确认 ? 方案说明(方案Of(号) || {}, latest.current.tree?.nodes || []) : {};
          const 果 = await latest.current.平台({ 动作: 确认 ? '确认方案' : '撤方案', 号 });
          set加在(previous => previous?.方案 && String(previous.方案.号) === String(号) ? null : previous);
          // 新建、改、删分开说（11-25、11-26）：只说有的那几样；建了新的才提一句开工。
          const 新节点们 = 果?.新节点们 || [], 建了 = 新节点们.length;
          if (建了 && latest.current.projectPath === 项目 && latest.current.打开节点请求 === 请求 && latest.current.sessionId === 原会话)
            set新节点待定位({ 项目, 编号们: 新节点们.map(node => node.编号), 请求 });
          if (确认) setNotice(译('方案确认了：{what}。', { what: 方案几样({ 几个: 建了, 改几个: 说明.改几个, 删几个: 说明.删几个 }) || 译('没有要动的') })
            + (建了 ? 译('开工由你在图上点。') : ''));
        } catch (error) { setNotice(error?.message || String(error)); }
      };
      /* ── 收件箱（段二 2.6）：点一条——进那个节点并把镜头挪过去；分工方案就挪到那份方案、打开第一项；答就地回一句。 ── */
      latest.current.收件开节点 = 编号 => {
        const node = latest.current.tree?.nodes.find(node => node.node_id === String(编号));
        if (!node) return;
        latest.current.选节点?.(node.会话 || '节点:' + node.node_id);
        latest.current.locateStatus([node.node_id]);
      };
      latest.current.收件开方案 = 号 => {
        const 灰们 = (latest.current.tree?.nodes || []).filter(node => node.灰 && node.方案 === String(号));
        // 只有修改、删除的方案：镜头挪到被改、要删的那几张（11-25、11-26）。
        const 改们 = (latest.current.tree?.nodes || []).filter(node => node.待改 === String(号) || node.待删 === String(号));
        if (!灰们.length) { if (改们.length) latest.current.locateStatus(改们.map(node => node.node_id)); return; }
        latest.current.locateStatus([...灰们, ...改们].map(node => node.node_id));
        latest.current.开方案项(灰们[0].node_id);
      };
      /** 面板交上来：方案里的就改方案，不然就加节点。 */
      latest.current.交面板 = async (要, 目标) => {
        if (!目标?.方案) {
          // 模板预览只是改草稿，仍然只定位卡片。
          if (目标?.模板预览 || 要.动作 === '改节点') return latest.current.平台(要);
          const 请求 = latest.current.打开节点请求 = Symbol(), 原会话 = latest.current.sessionId;
          const 首页建节点 = !latest.current.projectPath && ['加节点', '导入外部会话'].includes(要.动作);
          let 新项目;
          if (首页建节点) {
            // 新建失败时在首页原地报错，重试沿用已经建好的项目。
            let 待建 = latest.current.首页待建项目;
            try {
              新项目 = await 待建;
              if (!新项目?.仍可进入()) {
                待建 = latest.current.首页待建项目 = latest.current.要项目?.({ 暂留首页: true });
                新项目 = await 待建;
              }
            } catch (error) {
              if (latest.current.首页待建项目 === 待建) latest.current.首页待建项目 = null;
              throw error;
            }
          }
          const 项目 = 新项目?.路径 || latest.current.projectPath;
          if (!项目) throw new Error(译('还没有项目'));
          const 果 = await latest.current.平台({ ...要, 项目 });
          const current = latest.current;
          if (current.打开节点请求 !== 请求 || current.sessionId !== 原会话) return null;
          if (新项目) {
            if (!stageRef.current || current.projectPath || !新项目.进入()) return null;
          } else if (current.projectPath !== 项目) return null;
          return { ...果, 项目, 请求, 从首页: !!新项目 };
        }
        const 案 = 方案Of(目标.方案.号);
        if (!案) throw new Error(译('这份方案已经没有了'));
        const 值 = { 类型: 要.类型, 大师: 要.大师, 名字: 要.名字, 描述: 要.描述 };
        await latest.current.改方案(案.号, 目标.方案.键 != null ? 方案换一个(案.节点们, 目标.方案.键, 值) : 方案加一个(案.节点们, 值, 目标.接在));
        return null;
      };
      React.useLayoutEffect(() => {
        自动取景Ref.current?.update({ project, active: false });
      }, [project]);
      // 砖上第二行、运行列表说明是服务端按界面语言拼的：切语言后等服务端知道了，再重读一遍。
      const 初语言 = React.useRef(语言);
      React.useEffect(() => {
        if (初语言.current === 语言) return;
        初语言.current = 语言;
        if (!project) return;
        void 服务端语言就绪().then(() => loadProject(project, true)).catch(() => {});
      }, [语言, project]);
      React.useEffect(() => { setNotice(''); }, [project]);
      const 切方向 = () => { const 新 = 方向 === '横' ? '竖' : '横'; 记图纸方向(新); set方向(新); 自动取景Ref.current?.manual(); requestAnimationFrame(() => 看全(latest.current.图纸范围)); };
      const nodes = data.tree?.nodes || [];
      const 工具栏 = !hideWorkbenchToolbar && nodes.length > 0;
      const 回收项目 = view === 'canvas' && !hideWorkbenchToolbar && !模板预览 ? project : '';
      latest.current.回收项目 = 回收项目;
      latest.current.showProjectToolbar = 工具栏;
      React.useEffect(() => { onProjectChange?.(data); }, [data, onProjectChange]);
      const 留白 = 视图留白({ leftOpen, leftWidth, leftSide });
      const 左让 = 留白.canvasLeft;

      // 打开的是哪个项目：layout 给的文件夹路径。读一次树，之后跟着全项目广播更新。
      React.useEffect(() => {
        let active = true;
        const key = 图纸键;
        const replace = data => { if (active) set读取状态({ key, data }); };
        const update = () => { const project = projects.get(key); if (project) replace(project); };
        listeners.add(update); connect();
        replace(projects.get(key) || { tree: null, loading: !!key, error: '' });
        if (key) void loadProject(key).then(replace).catch(error => {
          replace({ tree: null, loading: false, error: error.message });
        });
        return () => { active = false; listeners.delete(update); };
      }, [图纸键]);
      // 加节点面板换项目就收起；开着的时候，点开它的那个加号（根那一排旁边的）画成按下去的样子。
      React.useEffect(() => { set加在(null); set版本开(null); }, [project]);
      // 那个位置不在图上了（删了、换了项目）就收起版本叠。
      React.useEffect(() => { if (版本开 && !显示树?.nodes?.some(n => n.node_id === 版本开.id)) set版本开(null); }, [显示树, 版本开?.id]);
      React.useLayoutEffect(() => {
        stageRef.current?.querySelector(':scope > .bpc-root-add')?.classList.toggle('is-open', !!加在 && 加在.上一层 == null && !加在.方案 && !加在.换类型);
        for (const 钮 of stageRef.current?.querySelectorAll(':scope > .bpc-card-add') || []) {
          const node = latest.current.tree?.nodes.find(node => node.node_id === 钮.dataset.node);
          钮.classList.toggle('is-open', !!加在 && !加在.换类型 && !!node && (加在.方案 ? node.灰 && 加在.接在 === node.键 : 加在.上一层 === node.node_id && !加在.同层));
        }
        for (const 钮 of stageRef.current?.querySelectorAll(':scope > .bpc-sib-add') || [])
          钮.classList.toggle('is-open', !!加在 && !加在.方案 && 加在.锚 === 层加锚(钮.dataset.parent));
      }, [加在]);

      /* ── 镜头：图纸整张平移缩放（示意图的做法），网格跟着走 ── */
      const 摆 = () => {
        const { x, y, z } = cam.current, viewport = viewportRef.current, 平移层 = panRef.current, scene = sceneRef.current;
        if (!viewport || !平移层 || !scene) return;
        // 位移落在整像素上，图纸不压在两个像素之间；镜头本身仍记小数，拖动、缩放不漂。
        const d = window.devicePixelRatio || 1, px = Math.round(x * d) / d, py = Math.round(y * d) / d;
        /* 平移和缩放分两层：外层只平移、常驻独立图层（按屏幕原生清晰度画，滑动时整层挪、不重画也不糊）；
           里层只缩放、不单独成层，每次按当前比例直接画进外层。缩放若挂在独立图层上，浏览器会按旧比例拉伸发糊。 */
        const 移 = `translate(${px}px,${py}px)`, 缩 = `scale(${z})`;
        if (平移层.dataset.cam !== 移) { 平移层.dataset.cam = 移; 平移层.style.transform = 移; }
        if (scene.dataset.cam !== 缩) { scene.dataset.cam = 缩; scene.style.transform = 缩; }
        const 固定网格 = viewport.hasAttribute('data-fixed-home'), 格比 = 固定网格 ? 1 : z;
        const 大 = 120 * 格比, 小 = 24 * 格比;
        viewport.style.backgroundSize = `${大}px ${大}px,${大}px ${大}px,${小}px ${小}px,${小}px ${小}px`;
        viewport.style.backgroundPosition = 固定网格 ? '0px 0px' : `${px}px ${py}px`;
        // 柔和皮肤的点阵按比例淡出细点（柔和工作台.css）。
        const 比 = 格比.toFixed(3);
        if (viewport.dataset.z !== 比) { viewport.dataset.z = 比; viewport.style.setProperty('--bpc-z', 比); }
        if (zoomRef.current) zoomRef.current.textContent = Math.round(z * 100) + "%";
        // 点开加号时，首页内容随面板挪出空间，网格始终固定在窗口上。
        const 基 = latest.current.首页基, 首页层 = viewport.closest('.bpc')?.querySelector('.bpc-home');
        if (首页层) {
          const 移首页 = 基 ? `translate(${px - 基.x}px,${py - 基.y}px)` : '';
          if (首页层.style.transform !== 移首页) 首页层.style.transform = 移首页;
        }
        if (基 && !latest.current.加在 && Math.abs(x - 基.x) < 0.5 && Math.abs(y - 基.y) < 0.5) latest.current.首页基 = null;
        摆面板();
      };
      /* 加节点面板和点开它的加号之间用一根折线连起来（11-23 用户挑了连线样稿乙：「不是两个部分直连的形式，而是线连的形式」）：
         往下一层接一个（子节点）——线从加号顺着图纸往"下一层"的方向先走一段再拐进面板；同一排再加一个（平级）——线往"同一排"的方向直走进面板。
         竖排时子节点往下、平级往右；横排反过来。面板离开加号一段，线进面板左边、标题那一行的高度。大小不跟着图纸缩放。
         点开时按候选卡的宽度缩放起始节点，再把节点、加号、面板一起取景。之后拖图纸、缩放，面板跟着加号走。 */
      const 线距 = 64;
      /** 主干离卡那一列的距离：从新节点出来先到主干，主干竖着走、再横着分进每一张卡（11-23 用户：「连接点都换成直角线吧」）。 */
      const 分距 = 24;
      const 牵法 = (钉, 加在) => {
        const 竖 = (latest.current.方向 || '竖') === '竖';
        if (钉?.classList?.contains('bpc-card-add')) return 竖 ? '下' : '右';
        if (钉?.classList?.contains('bpc-root-add') || 钉?.classList?.contains('bpc-sib-add')) return 竖 ? '右' : '下';
        return '右';
      };
      /** 照加号的位置（相对 .bpc）算面板左上角，线都进面板左边的正中（11-23 用户在截图上圈的位置）：
          右＝加号右边隔一段、上下对着加号，线平着进；下＝面板放在起始节点右边（不盖住它）、上下对着加号下面一点，线从加号往下走一小段再往右进。 */
      const 面板位 = (q, 法, c, hh) => 法 === '虚右' ? { 左: q.r + 48, 上: q.t + q.h / 2 - hh / 2 }
        : 法 === '虚下' ? { 左: q.l + q.w / 2 + 分距, 上: q.b + 28 }
        : 法 === '下'
        ? { 左: Math.max(q.l + q.w / 2 + 线距, c ? c.r + 72 : -Infinity), 上: q.b + 30 - hh / 2 }
        : { 左: q.r + 线距, 上: q.t + q.h / 2 - hh / 2 };
      const 摆面板 = () => {
        const 板 = 加面板Ref.current, 底 = viewportRef.current?.closest('.bpc'), 加在 = latest.current.加在, 锚 = 加在?.锚;
        if (!板 || !底) return;
        const 钉 = 锚 && 底.querySelector(锚);
        const 框 = 底.getBoundingClientRect();
        const 起 = 起始卡(底, 加在, 钉);
        // 有虚线卡：面板挂在虚线卡旁边。
        const 虚 = 用虚卡 && 加在 && !加在.方案 ? 底.querySelector(`.bpc-stage > .nbrick[data-brick="${CSS.escape(虚卡号)}"]`) : null;
        if (用虚卡 && 加在 && !加在.方案 && !虚) return; // 虚线卡还没画出来，等这一轮画完再摆
        // 11-23 用户：「横着图纸的横向创建节点的新建节点界面也要横在右边，没必要放在下面」——只有竖排往同一排加（虚线卡在那一排右边）时面板放下面，其余都在虚线卡右边、线平着进。
        const 放下面 = (latest.current.方向 || '竖') === '竖' && 加在?.上一层 == null;
        const 法 = 虚 ? (放下面 ? '虚下' : '虚右') : 牵法(钉, 加在);
        const 相对 = el => { const c = el?.getBoundingClientRect(); return c?.width ? { l: c.left - 框.left, t: c.top - 框.top, r: c.right - 框.left, b: c.bottom - 框.top, w: c.width, h: c.height } : null; };
        const c = 相对(起), q = 相对(虚 || 钉);
        const 空白加号 = !!钉?.closest('.bpc-home');
        const 导入钮 = 板.querySelector('[data-conversation-action="import"]');
        const 分支钮 = 板.querySelector('[data-conversation-action="branch"]');
        const 选项列 = 板.querySelector('.bpc-add-kinds');
        const 表单 = 板.querySelector('.bpc-add-panel');
        const 区 = 可用(latest.current.按收左算 ? 视图留白({ leftOpen: false, leftWidth, leftSide }) : 留白);
        // 窄窗给 320px 表单和连线留位，左边的卡片与候选卡共用剩下的宽度。
        const 卡宽 = Math.max(144, Math.min(200, Math.floor((区.W - 480) / 2)));
        板.style.setProperty('--bpc-add-card-width', 卡宽 + 'px');
        const 镜 = cam.current, 倍率 = c && q ? 卡宽 / c.w : 1;
        // 以加号左上角为定点，把现有节点和加号投影到目标比例；面板本身按屏幕像素量。
        const 投影 = r => r && ({
          l: q.l + (r.l - q.l) * 倍率, t: q.t + (r.t - q.t) * 倍率,
          r: q.l + (r.r - q.l) * 倍率, b: q.t + (r.b - q.t) * 倍率, w: r.w * 倍率, h: r.h * 倍率,
        });
        const 目标卡 = q && 投影(c), 目标钉 = q && 投影(q);
        const 对话入口们 = (卡, 钉位) => {
          if (!钉位) return [];
          const 右界 = 面板位(钉位, 法, 卡, 0).左 - 分距 - 12;
          // 竖排的加号也在卡下方，给它和出线留出空位。
          const 分支起点 = 卡 && 法 === '下' && !加在.同层 ? { ...卡, b: Math.max(卡.b, 钉位.b + 16) } : 卡 || 钉位;
          return [
            { el: 导入钮, 起点: 卡 || (空白加号 ? 钉位 : null), 朝下: false },
            { el: 分支钮, 起点: 分支起点, 朝下: true },
          ].flatMap(({ el, 起点, 朝下 }) => {
            const 位 = 对话操作位置(起点, el?.offsetWidth, el?.offsetHeight, 右界, 朝下);
            return 位 ? [{ el, 位 }] : [];
          });
        };
        const 左侧 = 对话入口们(c, q), 左侧目标 = 对话入口们(目标卡, 目标钉);
        for (const el of [导入钮, 分支钮]) el?.toggleAttribute('data-near-origin', 左侧.some(项 => 项.el === el));
        选项列?.toggleAttribute('data-scrollable', 选项列.scrollHeight > 选项列.clientHeight + 1);
        if (目标钉 && 表单) {
          const 选项左 = 面板位(目标钉, 法, 目标卡, 0).左;
          const 左界 = Math.min(目标卡?.l ?? Infinity, 目标钉.l, ...左侧目标.map(项 => 项.位.左));
          const 表单宽 = Math.floor(区.W - (选项左 + 表单.offsetLeft - 左界));
          板.style.setProperty('--bpc-add-panel-width', Math.min(440, Math.max(320, 表单宽)) + 'px');
        } else {
          const 表单宽 = Math.floor(区.W - 2 * 卡宽 - 56 - 分距 - 32);
          板.style.setProperty('--bpc-add-panel-width', Math.min(440, Math.max(320, 表单宽)) + 'px');
        }
        const w = 板.offsetWidth, hh = 板.offsetHeight;
        let 左, 上, 目标镜;
        if (钉 || 虚) {
          if (q && !加在.居中过 && 板.hasAttribute('data-options-ready')) {
            加在.居中过 = true;
            // 11-23 用户：「母节点和在蓝图上的位置是雷打不变的，用户应该感觉是视角移开到来母节点右方的空位，然后这里展开了一个新建节点界面」，
            // 又说「移动与展开是同时的，不是到位了再展开」——视角一边挪，连线一边从加号长出来、面板一边往右展开；面板钉在加号旁边、跟着图纸一起走（不贴屏幕边）。
            delete 板.dataset.ready; if (线Ref.current) delete 线Ref.current.dataset.ready;
            void 板.offsetWidth;
            板.dataset.ready = '';
            const 次 = 加在;
            latest.current.加节点焦点计时 = setTimeout(() => { if (latest.current.加在 === 次) 板.querySelector('.bpc-add-side input, .bpc-add-side textarea')?.focus({ preventScroll: true }); }, 700);
            // 连同起始节点上下的对话操作一起取景。
            const 偏x = 区.r.left - 框.left, 偏y = 区.r.top - 框.top;
            const p = 面板位(目标钉, 法, 目标卡, hh);
            const 们 = [目标钉, { l: p.左, t: p.上, r: p.左 + w, b: p.上 + hh }];
            if (目标卡) 们.push(目标卡);
            for (const { el, 位 } of 左侧目标) 们.push({ l: 位.左, t: 位.上, r: 位.左 + el.offsetWidth, b: 位.上 + el.offsetHeight });
            const 用 = { l: Math.min(...们.map(r => r.l)), t: Math.min(...们.map(r => r.t)),
              r: Math.max(...们.map(r => r.r)), b: Math.max(...们.map(r => r.b)) };
            const dx = 偏x + 区.L + Math.max(0, (区.W - (用.r - 用.l)) / 2) - 用.l, dy = 偏y + 区.T + Math.max(0, (区.H - (用.b - 用.t)) / 2) - 用.t;
            if (空白加号 && !latest.current.首页基) latest.current.首页基 = { ...镜 };
            latest.current.按收左算 = false;
            // 面板开着时镜头归这里管：自动取景先停下，不然虚线卡一画、图纸范围一变，它又把整张图拉回去。
            自动取景Ref.current?.manual();
            if (倍率 !== 1 || Math.abs(dx) > 1 || Math.abs(dy) > 1) {
              目标镜 = { x: q.l + (镜.x - q.l) * 倍率 + dx, y: q.t + (镜.y - q.t) * 倍率 + dy, z: 镜.z * 倍率 };
            }
          }
          if (q) { const p = 面板位(q, 法, c, hh); 左 = p.左; 上 = p.上; }
        }
        if (左 == null) { 左 = 框.width - w - 16; 上 = 16; 板.dataset.ready = ''; }
        const 线层 = 线Ref.current;
        if (线层) {
          线层.toggleAttribute('data-ready', 板.hasAttribute('data-ready'));
          线层.toggleAttribute('data-options-ready', 板.hasAttribute('data-options-ready'));
        }
        // 有加号的：面板钉在加号旁边、跟着图纸走，不夹在屏幕里（夹住了看起来就是面板不动、母节点飞过去）；没有加号的才靠右上角放。
        if (!q) { 左 = Math.max(8, Math.min(左, 框.width - w - 8)); 上 = Math.max(8, Math.min(上, 框.height - hh - 8)); }
        板.style.left = Math.round(左) + 'px'; 板.style.top = Math.round(上) + 'px';
        for (const { el, 位 } of 左侧) {
          el.style.setProperty('--bpc-side-x', (Math.round(位.左) - Math.round(左)) + 'px');
          el.style.setProperty('--bpc-side-y', (Math.round(位.上) - Math.round(上)) + 'px');
        }
        // 连线，全是直角（11-23 磁块样稿甲）：从新节点（没有虚线卡时是加号）出来先到主干，主干竖着走过卡那一列，再横着分进每一张卡；
        // 选中那张走实线，别的是虚线；选中那张右边再横着一条进面板。
        const 线 = 线层 && {
          主: 线层.querySelector('.is-on'), 余: 线层.querySelector('.is-rest'), 接: 线层.querySelector('.is-link'),
          分点: 线层.querySelector('.is-fork'), 入点: 线层.querySelector('.is-in'),
        };
        if (线?.主) {
          const 列 = 相对(选项列);
          const 列框 = 选项列?.hasAttribute('data-scrollable') ? 列 : null;
          const 卡们 = [...选项列.querySelectorAll('.bpc-add-kind')].map(el => ({ el, ...相对(el) }))
            .filter(k => k.w && (!列框 || (k.t + k.h / 2 >= 列框.t && k.t + k.h / 2 <= 列框.b)));
          const 盒 = 相对(表单);
          const 对话操作选中 = [导入钮, 分支钮].some(el => el?.getAttribute('aria-pressed') === 'true');
          const 选 = 卡们.find(k => k.el.getAttribute('aria-pressed') === 'true');
          const 显示分点 = q && !对话操作选中 && 卡们.length;
          const 显示入点 = q && 盒 && (对话操作选中 ? 列 : 选);
          线.分点?.setAttribute('visibility', 显示分点 ? 'visible' : 'hidden');
          线.入点?.setAttribute('visibility', 显示入点 ? 'visible' : 'hidden');
          if (!q || !列) { for (const k of ['主', '余', '接']) 线[k]?.setAttribute('d', ''); }
          else {
            const R = v => Math.round(v) + .5, 中 = k => R(k.t + k.h / 2);
            const 竖出 = 法 === '虚下' || 法 === '下';
            const sx = 竖出 ? R(q.l + q.w / 2) : Math.round(q.r), sy = 竖出 ? Math.round(q.b) : R(q.t + q.h / 2);
            const tx = 法 === '虚下' ? sx : R(列.l - 分距);
            // 出口到主干：横着出的直接平过去；竖着出的先往下一小段再横过去（虚下时主干就在新节点中线上，直接往下）。
            const 拐y = 法 === '虚下' ? sy : 竖出 ? R(sy + 16) : sy;
            const 到主干 = 法 === '虚下' ? `M${sx} ${sy}` : 竖出 ? `M${sx} ${sy} V${拐y} H${tx}` : `M${sx} ${sy} H${tx}`;
            const ys = 卡们.map(中), 顶 = Math.min(拐y, ...ys), 底y = Math.max(拐y, ...ys);
            const 余线 = 卡们.filter(k => k !== 选).map(k => `M${tx} ${中(k)} H${Math.round(k.l)}`);
            线.余.setAttribute('d', 显示分点 ? `M${tx} ${顶} V${底y} ` + 余线.join(' ') : '');
            线.主.setAttribute('d', 显示分点 ? 选 ? `${到主干} V${中(选)} H${Math.round(选.l)}` : 到主干 : '');
            线.分点?.setAttribute('cx', tx); 线.分点?.setAttribute('cy', 拐y);
            if (显示入点) {
              const y = 选 ? 中(选) : R(盒.t + 20);
              const 进y = 板.hasAttribute('data-has-conversation-actions') ? R(盒.t + 20) : Math.min(Math.max(y, R(盒.t + 24)), R(盒.b - 24));
              if (对话操作选中) {
                // 对话入口是操作按钮。只把加号连到表单，经过选项列上方，避免穿过卡片。
                const 绕y = Math.min(进y, R(列.t - 4));
                const 半 = R((列.r + 盒.l) / 2);
                线.接.setAttribute('d', `${到主干} V${绕y} H${半} V${进y} H${Math.round(盒.l)}`);
              } else {
                const 半 = R((选.r + 盒.l) / 2), 起线 = `M${Math.round(选.r)} ${y}`;
                线.接.setAttribute('d', 进y === y ? `${起线} H${Math.round(盒.l)}` : `${起线} H${半} V${进y} H${Math.round(盒.l)}`);
              }
              线.入点?.setAttribute('cx', Math.round(盒.l)); 线.入点?.setAttribute('cy', 进y);
            } else 线.接.setAttribute('d', '');
          }
        }
        // 背景变暗、起始节点浮起来（11-23 用户：「像是这个节点从地图上浮起来的感觉，类似主界面浮在 blueprint 上的感觉，然后背景暗了」）：
        // 图纸里铺一张均匀的暗幕（在所有卡和线上面），起始节点和这个加号抬到暗幕上面、带浮起的阴影；面板、连线本来就在图纸上面一层。
        const 台 = stageRef.current;
        if (台 && !台.querySelector(':scope > .bpc-add-veil')) { const 幕 = document.createElement('div'); 幕.className = 'bpc-add-veil'; 台.appendChild(幕); }
        for (const el of 底.querySelectorAll('.nbrick.is-add-origin')) if (el !== 起) el.classList.remove('is-add-origin');
        底.classList.toggle('has-add-ghost', !!虚);
        起?.classList.add('is-add-origin');
        if (目标镜) 移镜(目标镜, true, false, true);
      };
      /** 高亮实际接入的母节点。同级入口也属于母节点；根加号用最近的卡取景。 */
      const 起始卡 = (底, 加在, 钉) => {
        if (!加在 || !底) return null;
        if (钉?.classList?.contains('nbrick')) return 钉;
        if (加在.上一层 != null && !加在.方案) return 底.querySelector(`.bpc-stage > .nbrick[data-brick="${CSS.escape(String(加在.上一层))}"]`);
        const r = 钉?.getBoundingClientRect();
        if (!r || !钉.classList?.contains('bpc-root-add')) return null;
        // 竖排时根旁加号在那一排最右边（找左边上下对得上的卡），横排时在那一列最下面（找上面左右对得上的卡）：取挨得最近的那张。
        let 最近 = null, 距 = Infinity;
        for (const el of 底.querySelectorAll('.bpc-stage > .nbrick')) {
          if (el.dataset.brick === 虚卡号) continue;
          const c = el.getBoundingClientRect();
          if (!c.width) continue;
          const 左边 = c.right <= r.left + 1 && c.bottom >= r.top && c.top <= r.bottom ? r.left - c.right : Infinity;
          const 上边 = c.bottom <= r.top + 1 && c.right >= r.left && c.left <= r.right ? r.top - c.bottom : Infinity;
          const d = Math.min(左边, 上边);
          if (d < 距) { 距 = d; 最近 = el; }
        }
        return 最近;
      };
      latest.current.摆面板 = 摆面板;
      /* 点开加节点面板时收起工作台，取消时恢复。建成后继续看收起工作台的图纸。 */
      const 开过面板 = React.useRef(false);
      const 打开Agent管理 = () => {
        clearTimeout(latest.current.加节点焦点计时);
        setAddNodeTab?.('agents');
      };
      const 新建自定义节点 = () => {
        clearTimeout(latest.current.加节点焦点计时);
        if (setAddNodeTab) {
          setAddNodeTab('masters');
          window.dispatchEvent(new Event('blueprint-master-create'));
        } else 去左窗页签('masters', { 新建: true });
      };
      React.useLayoutEffect(() => {
        if (!加在) return;
        return () => {
          clearTimeout(latest.current.加节点焦点计时);
          setAddNodeTab?.(null);
        };
      }, [加在, setAddNodeTab]);
      React.useLayoutEffect(() => {
        const 开 = !!加在;
        if (开 && !开过面板.current) {
          latest.current.开前镜 = { ...cam.current };
          latest.current.开前项目 = projectPath;
        }
        if (开 && !开过面板.current && leftOpen) {
          // 11-23 用户：「点击+，最后会回到正确的位置，但是动画会有多余的路径，有点乱，而且速度是搜一下过去的，没有慢停」——
          // 原来先让图纸跟着工作区平移一次、再居中一次，两段路；现在不跟那一下（`不跟`），直接按"左窗收好以后"的空地算居中，只走一段。
          latest.current.收了左 = true; latest.current.按收左算 = true; latest.current.不跟 = true;
          window.dispatchEvent(new CustomEvent('blueprint-set-left-open', { detail: { open: false } }));
          setTimeout(() => { latest.current.不跟 = false; }, 600);
        }
        if (!开 && 开过面板.current && latest.current.收了左) {
          latest.current.收了左 = false;
          if (!新节点待定位 && latest.current.开前项目 === projectPath) {
            latest.current.不跟 = true;
            window.dispatchEvent(new CustomEvent('blueprint-set-left-open', { detail: { open: true } }));
            setTimeout(() => { latest.current.不跟 = false; }, 600);
          }
        }
        if (!开) {
          const 原镜 = latest.current.开前镜;
          latest.current.开前镜 = null;
          const 首页层 = viewportRef.current?.closest('.bpc')?.querySelector('.bpc-home');
          if (!新节点待定位 && 原镜 && latest.current.开前项目 === projectPath && (!latest.current.首页基 || 首页层)) {
            自动取景Ref.current?.manual();
            移镜(原镜, true, false, !latest.current.首页基);
          }
          for (const el of viewportRef.current?.closest('.bpc')?.querySelectorAll('.nbrick.is-add-origin') || []) el.classList.remove('is-add-origin');
          stageRef.current?.querySelector(':scope > .bpc-add-veil')?.remove();
          viewportRef.current?.closest('.bpc')?.classList.remove('has-add-ghost');
        }
        开过面板.current = 开;
      }, [加在]);
      React.useLayoutEffect(() => { if (加在) 摆面板(); }, [新卡字]);
      React.useLayoutEffect(() => { 摆(); }, [固定首页]);
      React.useLayoutEffect(() => {
        // 面板关了：首页还在（没建出节点）就把镜头滑回点开前那里，首页跟着格子一起回原处；首页没了就不管。
        // 回原处以后（或中途镜头被别的事挪走，比如建好了第一个节点）就放下原点、首页不再跟镜头，免得以后回首页还偏着。
        const 基 = latest.current.首页基;
        if (!加在 && 基) {
          const 首页层 = viewportRef.current?.closest('.bpc')?.querySelector('.bpc-home');
          const 放下 = () => { if (latest.current.加在 || latest.current.首页基 !== 基) return; latest.current.首页基 = null;
            const 层 = viewportRef.current?.closest('.bpc')?.querySelector('.bpc-home'); if (层) 层.style.transform = ''; };
          if (首页层) setTimeout(放下, 动长 + 120); else 放下();
        }
        摆面板();
      }, [加在]);
      const 可用 = (留出 = 留白) => {
        const r = viewportRef.current?.getBoundingClientRect() || { width: 1200, height: 800 };
        const area = 图纸工作区(r.width, 留出);
        const chrome = chromeRef.current;
        const T = Math.max(56, (chrome?.offsetTop || 0) + (chrome?.offsetHeight || 0) + 20);
        // 右边开着的面板（节点索引、加节点）让出来，镜头在剩下的地方取景。
        const panelWidth = 工程索引Ref.current?.offsetWidth || 0;
        const reserve = area.W > panelWidth + 350 && panelWidth ? panelWidth + 16 : 0;
        return { ...area, L: area.L + (leftSide === 'r' && 工程索引Ref.current ? reserve : 0), W: area.W - reserve,
          T, H: Math.max(0, r.height - T - 48), r };
      };
      /* 镜头滑过去（网格跟着一起走）；拖动、滚轮是手在动，直接到。 */
      const 停镜 = () => { cancelAnimationFrame(镜动.current); 镜头目标.current = null; };
      /** 把一张卡钉在屏幕的 `屏`（{x, y}，视口坐标）上：卡在重排里滑多久，镜头就逐帧跟多久，偏多少补多少。
          不去对缓动曲线——卡的 CSS 过渡晚一帧才起步，两条曲线各走各的会差出一截；照卡此刻的实际位置补就一点不差。 */
      const 钉住 = (id, 屏, 长 = 动长 + 160) => {
        停镜();
        const t0 = performance.now();
        const 帧 = now => {
          const el = [...(stageRef.current?.querySelectorAll(':scope > .nbrick') || [])].find(b => b.dataset.brick === id);
          if (!el) return;
          const r = el.getBoundingClientRect(), dx = 屏.x - r.left, dy = 屏.y - r.top;
          if (Math.abs(dx) > .1 || Math.abs(dy) > .1) { cam.current = { ...cam.current, x: cam.current.x + dx, y: cam.current.y + dy }; 摆(); }
          if (now - t0 < 长) 镜动.current = requestAnimationFrame(帧);
        };
        帧(t0);
      };
      /* 镜头要停在 97%–103% 之间就取 100%（围着视口中心换算，画面不跳）：100% 时字按原大画，最清楚。 */
      const 近整 = 目标 => {
        if (目标.z === 1 || Math.abs(目标.z - 1) > 0.03) return 目标;
        const r = viewportRef.current?.getBoundingClientRect(), cx = (r?.width || 0) / 2, cy = (r?.height || 0) / 2;
        return { ...目标, z: 1, x: cx - (cx - 目标.x) / 目标.z, y: cy - (cy - 目标.y) / 目标.z };
      };
      /** `慢`：加节点面板开合时那几段——起步干脆、落位慢慢停稳（11-23 用户：「起步不需要慢，落位的时候慢就行」，四次缓出），时长按路程 560–820ms。 */
      const 缓入出 = t => 1 - (1 - t) ** 4;
      const 移镜 = (目标, 顺 = true, 吸整 = true, 慢 = false, 到了 = null) => {
        停镜();
        if (吸整) 目标 = 近整(目标);
        if (!顺 || !能动()) { cam.current = 目标; 摆(); 到了?.(); return; }
        镜头目标.current = 目标;
        const 起 = { ...cam.current }, t0 = performance.now();
        const 长 = 慢 ? Math.max(560, Math.min(820, 480 + Math.hypot(目标.x - 起.x, 目标.y - 起.y) * .5)) : 动长, 曲 = 慢 ? 缓入出 : 缓出;
        const 帧 = now => {
          const e = 曲(Math.min(1, (now - t0) / 长));
          cam.current = { x: 起.x + (目标.x - 起.x) * e, y: 起.y + (目标.y - 起.y) * e, z: 起.z + (目标.z - 起.z) * e };
          摆();
          if (e < 1) 镜动.current = requestAnimationFrame(帧);
          else { 镜头目标.current = null; 到了?.(); }
        };
        镜动.current = requestAnimationFrame(帧);
      };
      const 看全 = (界, 最小 = 0.2, 顺 = true, 等 = 0, 留出 = undefined) => {
        if (!界) return;
        // 视口还没量出尺寸（刚挂上、藏着）就等下一帧再摆。
        if (!viewportRef.current?.getBoundingClientRect().width && 等 < 30) { requestAnimationFrame(() => 看全(界, 最小, 顺, 等 + 1, 留出)); return; }
        const { L, T, W, H } = 可用(留出), w = 界.x1 - 界.x0, h = 界.y1 - 界.y0;
        const z = Math.max(最小, Math.min(1, W / w, H / h));
        // 整图在面板之外的工作区居中；太宽时从工作区左边开始看。
        移镜({ z, x: L + Math.max(0, (W - w * z) / 2) - 界.x0 * z, y: T + Math.max(0, (H - h * z) / 2) - 界.y0 * z }, 顺);
      };
      const 工程看全 = () => {
        set工程筛选(null);
        自动取景Ref.current?.manual();
        看全(latest.current.图纸范围);
      };
      const 关闭工程索引 = () => {
        set工程索引开(false);
        工程索引钮Ref.current?.focus({ preventScroll: true });
      };
      const 从工程索引定位 = id => {
        const width = viewportRef.current?.clientWidth || 0;
        const panelWidth = 工程索引Ref.current?.offsetWidth || 0;
        if (图纸工作区(width, 留白).W > panelWidth + 350) {
          latest.current.locateStatus([id]);
          return;
        }
        关闭工程索引();
        requestAnimationFrame(() => {
          if (latest.current.tree?.project === project && latest.current.view === 'canvas') latest.current.locateStatus([id]);
        });
      };
      latest.current.locateStatus = (ids, 缩放比例, 留出) => {
        const stage = stageRef.current, tree = latest.current.tree;
        const byId = new Map((tree?.nodes || []).map(node => [node.node_id, node]));
        const cardOf = id => {
          const visited = new Set();
          while (id && !visited.has(id)) {
            const card = stage.querySelector(`.nbrick[data-brick="${CSS.escape(String(id))}"]`);
            if (card) return card;
            visited.add(id);
            id = byId.get(id)?.parent;
          }
          return null;
        };
        const cards = [...new Set(ids.map(cardOf).filter(Boolean))];
        if (!cards.length) return;
        自动取景Ref.current?.manual();
        for (const card of cards) {
          if (能动()) card.animate([{ outline: '2px solid var(--selection-line)' },
            { outline: '2px solid var(--selection-line)', offset: .65 }, { outline: '2px solid transparent' }], { duration: 1500 });
        }
        const 界 = {
          x0: Math.min(...cards.map(card => card.offsetLeft)) - 12,
          y0: Math.min(...cards.map(card => card.offsetTop)) - 12,
          x1: Math.max(...cards.map(card => card.offsetLeft + card.offsetWidth)) + 12,
          y1: Math.max(...cards.map(card => card.offsetTop + card.offsetHeight)) + 12,
        };
        if (缩放比例 == null) 看全(界, 0.2, true, 0, 留出);
        else {
          const { L, T, W, H } = 可用(留出);
          移镜({ z: 缩放比例, x: L + (W - (界.x0 + 界.x1) * 缩放比例) / 2,
            y: T + (H - (界.y0 + 界.y1) * 缩放比例) / 2 }, true, false);
        }
      };
      React.useEffect(() => {
        if (!新节点待定位) return;
        const { 项目, 编号们, 请求, 原缩放, 从首页 } = 新节点待定位;
        if (latest.current.打开节点请求 !== 请求 || (projectPath !== 项目 && (projectPath || !从首页))) {
          set新节点待定位(null);
          return;
        }
        // 等目标项目的卡落到画布上，避免镜头取到旧图或折叠后的父卡。
        if (显示树?.project !== 项目) return;
        const 卡们 = new Map(显示树.nodes.map(node => [node.node_id, node]));
        if (!编号们.every(号 => 卡们.has(号))) return;
        const 展开后 = new Set(收起们);
        for (const 号 of 编号们) {
          for (let 父 = 卡们.get(号)?.上一层; 父; 父 = 卡们.get(父)?.上一层) 展开后.delete(父);
        }
        if (展开后.size !== 收起们.size) {
          记收起(项目, 展开后);
          set收起们(展开后);
          return;
        }
        set新节点待定位(null);
        收工作台();
        latest.current.locateStatus(编号们, 原缩放, 视图留白({ leftOpen: false, leftWidth, leftSide }));
      }, [新节点待定位, projectPath, 显示树, 收起们]);
      React.useEffect(() => {
        const 分支建好 = event => {
          const { 项目, 编号 } = event.detail || {};
          if (!编号 || latest.current.projectPath !== 项目) return;
          const 请求 = latest.current.打开节点请求 = Symbol();
          set新节点待定位({ 项目, 编号们: [String(编号)], 请求, 原缩放: cam.current.z });
          void loadProject(项目, true).catch(() => {});
        };
        window.addEventListener('blueprint-branch-created', 分支建好);
        return () => window.removeEventListener('blueprint-branch-created', 分支建好);
      }, []);
      // 11-23 晚用户：「直接把图纸的自动居中删掉吧」——不再每 15 秒把整张图拉回正中，工具条上那个开关也撤了；
      // 只留打开项目时那一下归位（看得到整张图），之后镜头只跟着手和面板走。
      const 自动取景 = () => 自动取景Ref.current ||= 创建图纸自动取景({
        enabled: false,
        frameOnEntry: true,
        move: (target, animated) => 移镜(target, animated, false),
        camera: () => ({ ...(镜头目标.current || cam.current), z: cam.current.z }),
      });
      const 更新取景 = () => {
        const stage = stageRef.current, 果 = latest.current.排布果;
        if (!stage || !果) return;
        const rectangles = [...果.框们];
        // 砖，和根那一排旁边的加号。
        for (const el of stage.querySelectorAll('.nbrick, .bpc-root-add, .bpc-sib-add, .bpc-card-add, .bpc-plan-bar')) rectangles.push({
          x: parseFloat(el.style.left), y: parseFloat(el.style.top), w: el.offsetWidth, h: el.offsetHeight,
        });
        // 收件箱挂在第一张卡左边、往上长（坞的 top 是它的底）。进项目第一次取景时收件箱可能还没画进坞，有件就先按一行算上它的宽。
        const 坞 = stage.querySelector(':scope > .bpc-inbox-dock');
        if (坞 && (坞.offsetHeight || 收件总数(收件分组(latest.current.tree)))) { const 高 = 坞.offsetHeight || 1;
          rectangles.push({ x: parseFloat(坞.style.left), y: parseFloat(坞.style.top) - 高, w: 坞.offsetWidth, h: 高 }); }
        const bounds = 图纸内容范围(rectangles);
        latest.current.图纸范围 = bounds;
        自动取景().update({ project, active: view === 'canvas' && !pan.current && !拖节点Ref.current?.拖着?.() && !latest.current.加在 && !!latest.current.presented?.nodes.length,
          bounds, area: 可用() });
      };
      latest.current.更新取景 = 更新取景;
      React.useLayoutEffect(() => { if (工程皮肤 && view === "canvas") 更新取景(); }, [工程皮肤, 工程索引开, view]);
      React.useLayoutEffect(() => { if (view === "canvas") latest.current.更新取景(); }, [view]);
      React.useLayoutEffect(() => {
        const chrome = chromeRef.current;
        const sync = () => {
          适配项目工具栏(chrome);
          const height = chrome.offsetHeight, style = chrome.parentElement.style;
          if (height) style.setProperty('--bpc-command-bottom', `${chrome.offsetTop + height}px`);
          else style.removeProperty('--bpc-command-bottom');
          latest.current.更新取景();
        };
        const observer = new ResizeObserver(sync);
        const contents = new MutationObserver(sync);
        contents.observe(chrome, { childList: true, subtree: true, characterData: true });
        observer.observe(chrome); observer.observe(chrome.parentElement); sync();
        return () => { observer.disconnect(); contents.disconnect(); };
      }, [leftOpen, leftSide, leftAtTop, view, hideWorkbenchToolbar]);
      /* 静态线层上现有的每根线：动画层照它们重描。 */
      const 现边们 = () => {
        const byId = new Map((latest.current.presented?.nodes || []).map(node => [node.node_id, node]));
        return [...wiresRef.current.querySelectorAll('path[data-from][data-to]')].map(path => {
          const node = byId.get(path.dataset.to), previous = byId.get(path.dataset.from);
          return [path.dataset.from, path.dataset.to,
            path.dataset.vertical === '1' || (node?.continuationType === 'stage' && String(node.previous) === String(previous?.号)),
            path.dataset.tint || '', Number(path.dataset.elbow), path.dataset.route || ''];
        });
      };
      /* 移动时按砖的实际位置重描；静止和动画使用相同的接点规则（右缘中点出、左缘中点进）。 */
      const 描线 = 边们 => {
        cancelAnimationFrame(线动.current);
        const svg = motionRef.current, wires = wiresRef.current, scene = sceneRef.current, stage = stageRef.current;
        if (!svg || !wires) return;
        wires.style.visibility = "hidden";
        // 宿主给的框和只挂点的线不跟砖动：照最后的位置原样带进动画层，垫在最底下。
        const 留 = [...wires.querySelectorAll("[data-keep]")].map(el => el.outerHTML).join("");
        const 复用路径 = latest.current.跟线中 && !生长动效().pending();
        let 路径们 = null;
        const t0 = performance.now();
        const 帧 = now => {
          const sr = scene.getBoundingClientRect(), z = cam.current.z || 1;
          const 砖 = new Map([...stage.querySelectorAll(".nbrick")].map(el => [el.dataset.brick, el]));
          const 框们 = new Map();
          const 框界 = el => {
            if (!框们.has(el)) 框们.set(el, el.getBoundingClientRect());
            return 框们.get(el);
          };
          const 线文 = 边们.map(([p, c, vertical, tint, 折距, 路], index) => {
            const a = 砖.get(p), b = 砖.get(c);
            if (!a || !b) {
              路径们?.get(index)?.removeAttribute('d');
              return "";
            }
            // 竖线从 sub 条最底下出。
            const 连条 = el => { const r = 框界(el), sub = el.querySelector(".nsubs")?.getBoundingClientRect();
              return sub && sub.height ? { left: r.left, right: r.right, top: r.top, bottom: Math.max(r.bottom, sub.bottom) } : r; };
            const ra = vertical ? 连条(a) : 框界(a), rb = 框界(b);
            // 竖线：那一块在上面就上边出、下边进。
            const 往上 = vertical && rb.bottom <= ra.top;
            const from = vertical ? { x: ((ra.left + ra.right) / 2 - sr.left) / z, y: ((往上 ? ra.top : ra.bottom) - sr.top) / z }
              : { x: (ra.right - sr.left) / z, y: ((ra.top + ra.bottom) / 2 - sr.top) / z };
            // 绕路的线（Producer 到 Director 树右边的 Architect）从下边进。
            const to = 路 ? { x: ((rb.left + rb.right) / 2 - sr.left) / z, y: (rb.bottom - sr.top) / z }
              : vertical ? { x: ((rb.left + rb.right) / 2 - sr.left) / z, y: ((往上 ? rb.bottom : rb.top) - sr.top) / z }
              : { x: (rb.left - sr.left) / z, y: ((rb.top + rb.bottom) / 2 - sr.top) / z };
            const x1 = from.x, y1 = from.y, x2 = to.x, y2 = to.y, dx = (x2 - x1) / 2;
            // 宿主定了颜色的线（树上黑线）照它画，其余按砖的状态；树上的线是直角线（折距）。
            const [色, 宽, 虚] = tint ? [...tint.split("|"), ""] : 线样(b);
            const [干, 横] = 路 ? 路.split(',').map(Number) : [];
            const d = 路 ? `M${from.x},${from.y} H${干} V${横} H${to.x} V${to.y}` : Number.isFinite(折距) && vertical ? 竖直角线(from, to, 折距, latest.current.折线圆角)
              : Number.isFinite(折距) ? 直角线(from, to, 折距, latest.current.折线圆角)
              : vertical ? (Math.abs(x2 - x1) < .001 ? `M${x1},${y1} L${x2},${y2}` : `M${x1},${y1} C${x1},${(y1 + y2) / 2} ${x2},${(y1 + y2) / 2} ${x2},${y2}`)
              : Math.abs(y2 - y1) < .001 ? `M${x1},${y1} L${x2},${y2}`
              : `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
            if (复用路径) {
              const path = 路径们?.get(index);
              if (path) { if (path.getAttribute('d') !== d) path.setAttribute('d', d); return ''; }
              return `<path data-drag-edge="${index}" data-from="${p}" data-to="${c}" d="${d}" fill="none" stroke="${色}" stroke-width="${宽}"${虚 ? ` stroke-dasharray="${虚}"` : ""}/>`;
            }
            const progress = 生长动效().wireProgress(c, now), mask = 生长动效().prefix + '-' + index;
            const growth = progress * progress * (3 - 2 * progress);
            // 遮罩沿路径描出连线，保留原有的虚线与状态颜色。
            const reveal = progress < 1 ? `<defs><mask id="${mask}" maskUnits="userSpaceOnUse" x="${Math.min(x1,x2)-5}" y="${Math.min(y1,y2)-5}" width="${Math.abs(x2-x1)+10}" height="${Math.abs(y2-y1)+10}"><path d="${d}" fill="none" stroke="white" stroke-width="8" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${1-growth}"/></mask></defs>` : '';
            const sweep = progress > 0 && progress < 1 ? `<path class="bpc-wire-sweep" d="${d}" fill="none" stroke="${色}" stroke-width="${Number(宽) + .7}" stroke-opacity="${.45 * Math.sin(progress * Math.PI)}" pathLength="1" stroke-dasharray=".09 .91" stroke-dashoffset="${.09-growth}" mask="url(#${mask})"/>` : '';
            return reveal + `<path data-from="${p}" data-to="${c}" d="${d}" fill="none" stroke="${色}" stroke-width="${宽}"${虚 ? ` stroke-dasharray="${虚}"` : ""}${progress < 1 ? ` mask="url(#${mask})"` : ''}/>` + sweep;
          }).join("");
          if (!路径们) {
            svg.innerHTML = 留 + 线文;
            if (复用路径) 路径们 = new Map([...svg.querySelectorAll('[data-drag-edge]')].map(path => [Number(path.dataset.dragEdge), path]));
          } else if (线文) {
            svg.insertAdjacentHTML('beforeend', 线文);
            路径们 = new Map([...svg.querySelectorAll('[data-drag-edge]')].map(path => [Number(path.dataset.dragEdge), path]));
          }
          if (now - t0 < 动长 + 80 || 生长动效().pending() || latest.current.跟线中) 线动.current = requestAnimationFrame(帧);
          else { svg.innerHTML = ""; wires.style.visibility = ""; }
        };
        帧(t0);
      };
      /* 新出现的砖原位长出来，去掉的砖往左淡出；留着的靠 CSS 滑到新位置。 */
      const 上次砖 = React.useRef(new Map()), 上次位 = React.useRef(new Map());
      const 入场项目 = React.useRef(null);
      const 动起来 = (前砖, 前位, 交接) => {
        const stage = stageRef.current, ghosts = ghostRef.current;
        const 现 = new Map([...stage.querySelectorAll(".nbrick")].map(el => [el.dataset.brick, el]));
        let 变 = false;
        for (const [id, el] of 前砖) if (!现.has(id) && ghosts) {
          if (id === 交接?.outgoing) continue;
          变 = true; el.inert = true; el.classList.remove("sel"); ghosts.appendChild(el);
          el.animate([{ offset: 1, opacity: 0, transform: "translateX(-8px)" }], { duration: 160, easing: "ease-out", fill: "forwards" }).finished.then(() => el.remove(), () => el.remove());
        }
        for (const [id, el] of 现) {
          if (id === 交接?.incoming) continue;
          if (前砖.has(id)) { if (前位.get(id) !== el.style.left + "|" + el.style.top) 变 = true; continue; }
          变 = true;
          生长动效().show(el, id, true);
        }
        return 变;
      };
      React.useLayoutEffect(() => () => {
        拖节点Ref.current?.清理();
        拖节点Ref.current = null;
      }, []);
      React.useLayoutEffect(() => {
        const stage = stageRef.current;
        拖节点Ref.current ||= 创建拖节点({ stage, 缩放: () => cam.current.z, 规格: () => latest.current.图纸规格,
          挪: (编号, 落) => latest.current.平台({ 动作: "挪节点", 编号, 上一层: 落.上一层 ?? null, ...(落.序 != null ? { 序: 落.序 } : {}) }),
          // 拖着时连线跟着砖走：动画层每帧照砖的实际位置重描，直到收尾。
          跟线: 开 => { latest.current.跟线中 = 开; if (开) 描线(现边们()); } });
        if (!mirrorRef.current) mirrorRef.current = window.MirrorRender({
          stage, wires: wiresRef.current,
          projectToolbar: projectToolbarRef.current,
          showProjectToolbar: () => latest.current.showProjectToolbar,
          节点样式: '顶栏右签',
          节点标志: n => 节点标志Of(n.类型),
          折线圆角: () => latest.current.折线圆角,
          子树折叠: false,
          onLocateStatus: ids => latest.current.locateStatus(ids),
          // 工具栏上的「全部停止」：在跑的节点一个个暂停。
          onKill: () => { void latest.current.全部暂停(); },
          // 「全部启动」那一格：渲染器见到 `全启` 才画（项目里一直给），按下去照上面 全部开始。
          onStart: () => { void latest.current.全部开始(); },
          节点操作态: (_会话, node) => ({ running: node ? node.状态 === '在做' : undefined,
            busy: !!node && pendingOperations.current.has(latest.current.tree?.project + '|' + node.号) }),
          onToggle: (_会话, number, action) => { void latest.current.operate(number, action); },
          // 卡上的标记钮：无→黄→红→无，存进项目的信息库，只管卡的颜色。
          onMark: number => { void latest.current.平台({ 动作: '标记', 编号: number, 循环: true }).catch(error => setNotice(error?.message || String(error))); },
          排布: (vis, 尺) => {
            const current = latest.current;
            // 渲染器自己重画时，画完再补动画。
            if (!current.在画) queueMicrotask(() => latest.current.画完?.(true));
            current.排布原尺 = 尺; current.排布尺 = 尺; current.排布们 = vis;
            return (current.排布果 = 排台树(vis, 尺, current.图纸规格));
          },
          // 点一张卡：进它的对话。还没开过会话的（你刚加的、还没开始），请后台先把对话开好（不叫它跑），你可以直接对它说话。
          onSelect: latest.current.选节点 = function 选(id) {
            const current = latest.current;
            const 号 = String(id || '').startsWith('节点:') ? String(id).slice(3) : null;
            const node = current.tree?.nodes.find(node => 号 ? node.node_id === 号 : node.会话 === id || node.node_id === id);
            if (!node) return;
            const 请求 = current.打开节点请求 = Symbol(), root = current.tree?.project;
            if (node.灰) { current.开方案项(node.node_id); return; }
            const 仍想打开 = () => latest.current.打开节点请求 === 请求 && (!root || latest.current.projectPath === root);
            void 打开节点(node, { id, root, 仍想打开 });
          },
          // 卡顶：➕ 在后面接一个；扳手打开这一块的「插槽」；删除先弹框列出会一起删掉的。
          onOpenPlugins: id => latest.current.openNodeTab(id, "slots"),
          // 卡顶的 v 钮：这张卡原地变成一摞（版本叠.js）；再点一下收起。
          onOpenVersions: (id, 砖) => latest.current.开版本(id, 砖),
          onSwitchType: id => latest.current.开换类型(id), 能换类型, onUndoDelete: id => void latest.current.不删了(id),
          onDeleteNode: (编号, _名字, id) => { if (String(id || '').startsWith('方案:')) void latest.current.拿掉方案项(id); else void latest.current.删节点(编号); },
        });
        const tree = 画树 || { project: "", nodes: [], roots: [] };
        // 位置过渡只用于同一项目的更新；首次进入的展开在画完后单独处理。
        const 动 = view === "canvas" && 能动() && latest.current.动过 === tree.project;
        stage.classList.toggle("bpc-instant", !动);
        // 保存页面阅读位置，再把原卡片交回渲染器更新。
        const presented = tree;
        const mirror = mirrorRef.current;
        latest.current.presented = presented;
        latest.current.在画 = true;
        try {
          mirror.setData({ ...presented, fullTree: tree, projectName, 全启: tree.project ? {} : undefined });
          mirror.render();
          if (!presented.nodes.length) { latest.current.排布果 = null; latest.current.排布们 = []; }
        } finally { latest.current.在画 = false; }
        if (!tree.nodes.length) stage.replaceChildren(wiresRef.current);
        for (const control of chromeRef.current.querySelectorAll('.nkill')) control.setAttribute('aria-label', 译('全部停止'));
        适配项目工具栏(chromeRef.current);
        latest.current.画完(动);
        if (!动) { void stage.offsetWidth; stage.classList.remove("bpc-instant"); }
        latest.current.动过 = tree.project;
      }, [画树, operationVersion, 语言, projectName, 工具栏, sessionId, 柔和皮肤, 工程皮肤, 方向, 总管号]);
      // 选中框跟着 dsh 当前的会话；选的是外部节点（Codex、Claude Code，没有 dsh 会话）时跟着点的那一张，
      // 直到 dsh 换了会话（点了别的普通节点、在左窗换了对话），或者换了项目（下一个项目没有自己的会话可切时会话不变，
      // 原来上一个项目点过的编号就把这个项目同编号的卡框住了；普通节点认会话号，各项目不重，没有这回事）。
      React.useLayoutEffect(() => {
        const 外 = latest.current.外部选中;
        if (外 && (外.会话时 !== (sessionId ?? null) || 外.项目 !== (data.tree?.project || ''))) latest.current.外部选中 = null;
        mirrorRef.current?.select(latest.current.外部选中?.id ?? sessionId);
      }, [sessionId, data.tree, view]);

      /* 每次渲染器画完：该动的动起来，记下这一版砖的位置供下一次比对。 */
      latest.current.画完 = 动 => {
        const stage = stageRef.current, 果 = latest.current.排布果;
        if (!stage || latest.current.view !== "canvas") return null;
        const 初入 = 入场项目.current !== latest.current.tree?.project;
        生长动效().update(latest.current.tree || { project: '', nodes: [] }, latest.current.presented, 果?.pos);
        const 尺 = latest.current.排布尺;
        拖节点Ref.current?.摆({ project: latest.current.presented?.project, 果, 尺, vis: latest.current.排布们 || [] });
        // 收起／展开那张卡钉在屏幕上。
        const 锚 = latest.current.收起锚;
        if (锚) { latest.current.收起锚 = null; 钉住(锚.id, 锚); }
        // 根那一排最右边旁边的加号：加又一个根（第一个节点）。
        let 根加 = stage.querySelector(':scope > .bpc-root-add');
        if (果?.根加号) {
          if (!根加) {
            根加 = document.createElement('button');
            根加.type = 'button'; 根加.className = 'bpc-add bpc-root-add'; 根加.textContent = '+';
            根加.title = 译('再开一个第一个节点'); 根加.setAttribute('aria-label', 根加.title);
            根加.addEventListener('pointerdown', e => e.stopPropagation());
            根加.addEventListener('click', e => { e.stopPropagation(); latest.current.开加号(null); });
            stage.appendChild(根加);
          }
          根加.style.left = 果.根加号.x + 'px'; 根加.style.top = 果.根加号.y + 'px';
          根加.classList.toggle('is-open', !!latest.current.加在 && latest.current.加在.上一层 == null && !latest.current.加在.方案 && !latest.current.加在.换类型);
        } else 根加?.remove();
        // 每一排（横排是每一列）最后一个旁边的加号（11-24 用户：「这些位置也加一个添加节点的按钮」）：在同一层再加一个，接在同一个上一层后面、排最后。
        const 层加们 = new Map([...stage.querySelectorAll(':scope > .bpc-sib-add')].map(el => [el.dataset.parent, el]));
        for (const 加 of 果?.组加号们 || []) {
          let 钮 = 层加们.get(加.上一层); 层加们.delete(加.上一层);
          if (!钮) {
            钮 = document.createElement('button');
            钮.type = 'button'; 钮.className = 'bpc-add bpc-sib-add'; 钮.textContent = '+'; 钮.dataset.parent = 加.上一层;
            钮.addEventListener('pointerdown', e => e.stopPropagation());
            钮.addEventListener('click', e => { e.stopPropagation(); latest.current.开加号(钮.dataset.parent, { 同层: true }); });
            stage.appendChild(钮);
          }
          const 父 = (latest.current.排布们 || []).find(n => n.node_id === 加.上一层);
          钮.title = 译('新建同级节点，母节点为「{name}」', { name: 父?.名字 || 父?.号 || 加.上一层 });
          钮.setAttribute('aria-label', 钮.title);
          钮.style.left = 加.x + 'px'; 钮.style.top = 加.y + 'px';
          钮.classList.toggle('is-open', !!latest.current.加在 && !latest.current.加在.方案 && latest.current.加在.锚 === 层加锚(加.上一层));
        }
        for (const el of 层加们.values()) el.remove();
        // 收件箱的坞：挂在第一个节点的卡左边，隔 16，和卡一样宽；`top` 是卡底，CSS 往上平移自己那么高，件多了往上长。
        {
          const 号 = latest.current.总管号, p = 号 && 果?.pos?.[号], node = p && (latest.current.排布们 || []).find(n => n.node_id === 号);
          let 坞 = stage.querySelector(':scope > .bpc-inbox-dock');
          if (p && node && 传送门) {
            if (!坞) { 坞 = document.createElement('div'); 坞.className = 'bpc-inbox-dock'; stage.appendChild(坞); }
            const 原 = latest.current.排布原尺 || 尺;
            const 宽 = Math.round(原.宽(node));
            坞.style.left = Math.round(p.x - 16 - 宽) + 'px'; 坞.style.top = Math.round(p.y + 原.高(node)) + 'px'; 坞.style.width = 宽 + 'px';
          } else { 坞?.remove(); 坞 = null; }
          if (latest.current.收件坞 !== 坞) { latest.current.收件坞 = 坞; set收件坞(坞); }
        }
        // 每张卡下面的 ➕（段二 2.7：卡本身照旧，加号挂在卡外——自上而下的树里挂在卡下面的出线上）：在它后面接一个；灰卡上的＝往方案里接。
        const 卡加们 = new Map([...stage.querySelectorAll(':scope > .bpc-card-add')].map(el => [el.dataset.node, el]));
        for (const node of latest.current.排布们 || []) {
          const p = 果?.pos?.[node.node_id];
          // 后面有节点的卡（灰卡除外），这一颗是收起／展开（11-28）：展开时「−」，收起时写藏着几个；要再接一个，用那一排末尾的加号。
          const 几 = node.灰 ? 0 : latest.current.后面几个?.get(node.node_id) || 0, 收着 = !!几 && latest.current.收起们?.has(node.node_id);
          // 队员（11-27）后面不接节点：卡下面没有 ➕。
          if (!p || node.方案 === 虚案 || (node.队员 && !几)) continue;
          let 钮 = 卡加们.get(node.node_id); 卡加们.delete(node.node_id);
          if (!钮) {
            钮 = document.createElement('button');
            钮.type = 'button'; 钮.className = 'bpc-add bpc-card-add'; 钮.dataset.node = node.node_id;
            钮.addEventListener('pointerdown', e => e.stopPropagation());
            钮.addEventListener('click', e => {
              e.stopPropagation();
              if (!钮.dataset.fold) { latest.current.开加号(钮.dataset.node); return; }
              // 收起／展开时这张卡在屏幕上不动（11-28 用户：「以那个节点为中心画面保持静止，不然跑来跑去」）：记下它此刻在屏幕上的位置，
              // 重排时卡滑到哪，镜头每一帧都把它拉回这里（`钉住`）；自动取景先让开，不去追整张图。
              const 砖 = [...stage.querySelectorAll(':scope > .nbrick')].find(el => el.dataset.brick === 钮.dataset.node)?.getBoundingClientRect();
              latest.current.收起锚 = 砖 ? { id: 钮.dataset.node, x: 砖.left, y: 砖.top } : null;
              自动取景Ref.current?.manual();
              latest.current.切收起(钮.dataset.node);
            });
            stage.appendChild(钮);
          }
          if (几) 钮.dataset.fold = '1'; else delete 钮.dataset.fold;
          钮.classList.toggle('bpc-fold', !!几); 钮.classList.toggle('is-folded', 收着);
          钮.textContent = !几 ? '+' : 收着 ? String(几) : '−';
          钮.title = 几 ? (收着 ? 译('展开后面的 {n} 个节点', { n: 几 }) : 译('收起后面的 {n} 个节点', { n: 几 }))
            : node.灰 ? 译('往方案里接一个在它后面') : 译('在 {name} 后面接一个节点', { name: node.名字 || node.号 });
          钮.setAttribute('aria-label', 钮.title);
          if (几) 钮.setAttribute('aria-expanded', String(!收着)); else 钮.removeAttribute('aria-expanded');
          // 竖排挂在卡下面的出线上，横排挂在卡右边的出线上（11-14～11-21 那个位置）。
          const 横 = latest.current.图纸规格.方向 === '横';
          钮.style.left = Math.round(横 ? p.x + 尺.宽(node) + 8 : p.x + 尺.宽(node) / 2 - 9) + 'px';
          钮.style.top = Math.round(横 ? p.y + 尺.高(node) / 2 - 9 : p.y + 尺.高(node) + 6) + 'px';
          钮.classList.toggle('is-open', !几 && !!latest.current.加在 && !latest.current.加在.换类型 && (latest.current.加在.方案 ? latest.current.加在.接在 === node.键 && node.灰 : latest.current.加在.上一层 === node.node_id && !latest.current.加在.同层));
        }
        for (const el of 卡加们.values()) el.remove();
        // 每份待定方案下面一条：谁提的、几个、「取消」「确认」（11-25 用户：「只要取消和确认两个按键」，新增节点撤了）。贴在这份方案的灰节点下面，跟着图纸走。
        const 条们 = new Map([...stage.querySelectorAll(':scope > .bpc-plan-bar')].map(el => [el.dataset.plan, el]));
        for (const 案 of latest.current.tree?.方案们 || []) {
          // 只有修改、没有新卡的方案（11-25）：贴在被改的那几张整片的下面、左边对齐最左那张。
          // 不贴第一张下面：横排时卡下面是它的下一个兄弟，条会压在别的卡上（11-25 用户：「确认的位置放的不对吧」）。
          const 号 = String(案.号), 在图 = n => 果?.pos?.[n.node_id], 排 = latest.current.排布们 || [];
          const 灰们 = 排.filter(n => n.灰 && n.方案 === 号 && 在图(n));
          const 贴 = 灰们.length ? 灰们 : 排.filter(n => (n.待改 === 号 || n.待删 === 号) && 在图(n));
          const 盒们 = 贴.map(n => ({ x: 果.pos[n.node_id].x, y: 果.pos[n.node_id].y, w: 尺.宽(n), h: 尺.高(n) }));
          if (!盒们.length) continue;
          let 条 = 条们.get(号); 条们.delete(号);
          if (!条) {
            条 = document.createElement('div'); 条.className = 'bpc-plan-bar'; 条.dataset.plan = 号;
            条.addEventListener('pointerdown', e => e.stopPropagation());
            条.addEventListener('click', e => {
              const 钮 = e.target.closest('button[data-do]'); if (!钮) return;
              e.stopPropagation();
              void latest.current.定方案(号, 钮.dataset.do === 'yes');
            });
            stage.appendChild(条);
          }
          const 说明 = 方案说明(案, latest.current.tree?.nodes || []), { 谁 } = 说明;
          const 签 = JSON.stringify([语言, 谁, 说明.几个, 说明.改几个, 说明.删几个]);
          if (条.dataset.sig !== 签) {
            条.dataset.sig = 签;
            条.replaceChildren();
            const 字 = document.createElement('span'); 字.className = 'bpc-plan-what';
            // 新建、改、删各几个，只写有的那几样（11-26 加了删）。
            字.textContent = 译('{who} 提的分工方案 · {what}', { who: 谁, what: 方案几样(说明) || 译('没有要动的') });
            条.appendChild(字);
            for (const [做, 名, 主] of [['no', 译('取消')], ['yes', 译('确认'), true]]) {
              const b = document.createElement('button'); b.type = 'button'; b.dataset.do = 做; b.textContent = 名; if (主) b.className = 'is-primary';
              条.appendChild(b);
            }
          }
          // 压在别的卡上就往下让，让到它们下面（11-25：横排时卡下面是兄弟卡）。
          const 左 = Math.min(...盒们.map(b => b.x)), 宽 = 条.offsetWidth || 320, 高 = 条.offsetHeight || 32;
          const 卡盒们 = 排.filter(在图).map(n => ({ x: 果.pos[n.node_id].x, y: 果.pos[n.node_id].y, w: 尺.宽(n), h: 尺.高(n) }));
          let 顶 = Math.max(...盒们.map(b => b.y + b.h)) + 32;
          for (let i = 0; i < 卡盒们.length; i++) {
            const 压 = 卡盒们.filter(b => b.x < 左 + 宽 && 左 < b.x + b.w && b.y < 顶 + 高 && 顶 < b.y + b.h);
            if (!压.length) break;
            顶 = Math.max(...压.map(b => b.y + b.h)) + 32;
          }
          条.style.left = 左 + 'px';
          条.style.top = 顶 + 'px';
        }
        for (const el of 条们.values()) el.remove();
        if (能动()) {
          const 变 = !初入 && 动 && 动起来(上次砖.current, 上次位.current, null);
          for (const el of stage.querySelectorAll('.nbrick')) 生长动效().show(el, el.dataset.brick);
          if (变 || 生长动效().pending() || latest.current.跟线中) {
            描线(现边们());
          }
        } else {
          cancelAnimationFrame(线动.current); motionRef.current.replaceChildren(); wiresRef.current.style.visibility = '';
        }
        入场项目.current = latest.current.tree?.project;
        for (const el of stage.querySelectorAll('.nbrick')) el.classList.toggle('is-add-ghost', el.dataset.brick === 虚卡号);
        上次砖.current = new Map([...stage.querySelectorAll(".nbrick")].map(el => [el.dataset.brick, el]));
        上次位.current = new Map([...上次砖.current].map(([id, el]) => [id, el.style.left + "|" + el.style.top]));
        更新取景();
        新方案看全();
        return 果;
      };
      React.useLayoutEffect(() => { 摆(); });
      /* 新的分工方案画出来（11-26 用户：「plan 生成预览之后，默认主界面收起来，然后整个图纸居中合适比例呈现」）：
         左窗收起来，整张图（连方案条）按收好以后的空地居中、缩到装得下（最大 100%）。和点加号收左窗一样不跟工作区平移那一下，镜头只走一段；
         左窗不自动放回来，要看对话自己点开。打开项目时已经挂着的方案不算新的（进项目那一下本来就看全）。 */
      const 见过方案 = React.useRef({ project: null, 号们: new Set() });
      const 收工作台 = () => {
        if (!leftOpen) return;
        latest.current.不跟 = true;
        window.dispatchEvent(new CustomEvent('blueprint-set-left-open', { detail: { open: false } }));
        setTimeout(() => { latest.current.不跟 = false; }, 600);
      };
      const 新方案看全 = () => {
        const current = latest.current, tree = current.tree, 见 = 见过方案.current;
        const 号们 = (tree?.方案们 || []).map(案 => String(案.号)).filter(号 => 号 !== 虚案);
        if (见.project !== tree?.project) { 见过方案.current = { project: tree?.project, 号们: new Set(号们) }; return; }
        const 新 = 号们.filter(号 => !见.号们.has(号));
        for (const 号 of 号们) 见.号们.add(号);
        if (!新.length || current.view !== 'canvas' || !current.图纸范围) return;
        收工作台();
        自动取景Ref.current?.manual();
        看全(current.图纸范围, 0.2, true, 0, 视图留白({ leftOpen: false, leftWidth, leftSide }));
      };
      // 用户开始操作就完成剩余入场；不打断原有拖动、缩放和节点选择。
      React.useEffect(() => {
        const surface = viewportRef.current.closest('.bpc');
        const 完成 = () => 入场动效.current?.finish();
        const motion = matchMedia('(prefers-reduced-motion: reduce)');
        surface.addEventListener('pointerdown', 完成, true);
        surface.addEventListener('wheel', 完成, { capture: true, passive: true });
        surface.addEventListener('gesturestart', 完成, { capture: true, passive: true });
        surface.addEventListener('keydown', 完成, true);
        motion.addEventListener('change', 完成);
        return () => {
          完成(); surface.removeEventListener('pointerdown', 完成, true); surface.removeEventListener('wheel', 完成, true);
          surface.removeEventListener('gesturestart', 完成, true); surface.removeEventListener('keydown', 完成, true);
          motion.removeEventListener('change', 完成);
        };
      }, []);
      const 上次工作区 = React.useRef(null);
      React.useLayoutEffect(() => {
        const viewport = viewportRef.current;
        const follow = () => {
          const width = viewport.getBoundingClientRect().width;
          if (!width || view !== "canvas") return; // 隐藏视图不覆盖上次真实工作区。
          const next = { ...图纸工作区(width, 留白), project };
          if (!next.W) { latest.current.更新取景?.(); return; }
          const previous = 上次工作区.current;
          上次工作区.current = next;
          // 更新定时取景的范围；工作台开合的即时让位独立于定时取景。
          latest.current.更新取景?.();
          if (!previous || previous.project !== project || !previous.W || !next.W || previous.center === next.center) return;
          if (latest.current.不跟) { latest.current.不跟 = false; return; }
          // 快速反向时沿用上个落点，避免把半途位置当成已落位而累积偏移。
          移镜(跟随工作区(镜头目标.current || cam.current, previous, next), true, false);
        };
        const observer = new ResizeObserver(follow);
        observer.observe(viewport); follow();
        return () => observer.disconnect();
      }, [view, project, 留白.canvasLeft, 留白.canvasRight]);
      /* ── 拖动平移、滚轮平移，按住 ⌘／Ctrl 缩放 ── */
      const 缩放 = (factor, cx, cy, 顺 = false) => {
        自动取景Ref.current?.manual();
        停镜();
        const c = cam.current, z = Math.max(Math.min(0.2, c.z), Math.min(1.8, c.z * factor));
        const r = viewportRef.current.getBoundingClientRect(), px = cx ?? r.width / 2, py = cy ?? r.height / 2;
        移镜({ z, x: px - (px - c.x) * z / c.z, y: py - (py - c.y) * z / c.z }, 顺, 顺);
      };
      React.useEffect(() => {
        const viewport = viewportRef.current; if (!viewport) return;
        let 捏合倍率 = null;
        const 首页 = () => viewport.hasAttribute('data-fixed-home');
        // Safari 的 Mac 触控板捏合直接给 GestureEvent；另一条 wheel 路径在同一手势中不重复处理。
        const 捏合开始 = event => {
          if (首页()) { event.preventDefault(); return; }
          // 收件箱装不下时滚轮滚它，不挪图纸。
          const 箱 = event.target.closest?.(".bpc-inbox");
          if (!event.ctrlKey && !event.metaKey && 箱 && 箱.scrollHeight > 箱.clientHeight) return;
          自动取景Ref.current?.manual();
          event.preventDefault(); 停镜();
          捏合倍率 = Number.isFinite(event.scale) && event.scale > 0 ? event.scale : 1;
        };
        const 捏合改变 = event => {
          if (首页()) { event.preventDefault(); return; }
          if (捏合倍率 === null) return;
          event.preventDefault();
          if (!Number.isFinite(event.scale) || event.scale <= 0) return;
          const factor = Math.pow(event.scale / 捏合倍率, 0.3);
          捏合倍率 = event.scale;
          const r = viewport.getBoundingClientRect();
          缩放(factor, Number.isFinite(event.clientX) ? event.clientX - r.left : r.width / 2,
            Number.isFinite(event.clientY) ? event.clientY - r.top : r.height / 2);
        };
        const 捏合结束 = event => {
          if (首页()) { 捏合倍率 = null; event.preventDefault(); return; }
          if (捏合倍率 === null) return;
          自动取景Ref.current?.manual();
          event.preventDefault(); 捏合倍率 = null;
        };
        const 轮 = event => {
          const flowList = event.target.closest?.(".node-seat-choices");
          if (!event.ctrlKey && !event.metaKey && flowList && flowList.scrollHeight > flowList.clientHeight) return;
          event.preventDefault();
          if (首页() || 捏合倍率 !== null) return;
          if (event.ctrlKey || event.metaKey) {
            const r = viewport.getBoundingClientRect();
            // 双指事件细而密：按实际幅度连续缩放，单次限制在约 6%，避免一帧就跳 8%。
            const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? r.height : 1);
            const factor = Math.exp(-Math.max(-24, Math.min(24, delta)) * 0.0025);
            缩放(factor, event.clientX - r.left, event.clientY - r.top); return;
          }
          if (event.deltaX || event.deltaY) 自动取景Ref.current?.manual();
          停镜(); cam.current.x -= event.deltaX; cam.current.y -= event.deltaY; 摆();
        };
        viewport.addEventListener("wheel", 轮, { passive: false });
        viewport.addEventListener("gesturestart", 捏合开始, { passive: false });
        viewport.addEventListener("gesturechange", 捏合改变, { passive: false });
        viewport.addEventListener("gestureend", 捏合结束, { passive: false });
        return () => {
          viewport.removeEventListener("wheel", 轮);
          viewport.removeEventListener("gesturestart", 捏合开始);
          viewport.removeEventListener("gesturechange", 捏合改变);
          viewport.removeEventListener("gestureend", 捏合结束);
        };
      }, [view]);
      const pan = React.useRef(null);
      const startPan = event => {
        if (固定首页 || event.button !== 0 || event.target.closest(".nbrick,.bpc-project-control,button,form,input,textarea,a")) return;
        自动取景Ref.current?.pause();
        停镜();
        pan.current = { x: event.clientX, y: event.clientY, cx: cam.current.x, cy: cam.current.y, 距: 0 };
        viewportRef.current.setPointerCapture(event.pointerId); viewportRef.current.classList.add("panning");
      };
      const movePan = event => {
        const p = pan.current; if (固定首页 || !p) return;
        const dx = event.clientX - p.x, dy = event.clientY - p.y; p.距 = Math.abs(dx) + Math.abs(dy);
        if (p.距 >= 5) 自动取景Ref.current?.manual();
        cam.current.x = p.cx + dx; cam.current.y = p.cy + dy; 摆();
      };
      const stopPan = () => {
        if (pan.current?.距 >= 5) 自动取景Ref.current?.manual();
        pan.current = null; viewportRef.current?.classList.remove("panning");
        更新取景();
      };

      // 11-25：dsh 重载过 Blueprint 后台（比如在对话框里换了模型），重载那一刻还在路上的请求会报 cordis 的原话
      // 「… in inactive context」，不把这句英文摆给用户；重连以后会自己重读一次树（stream.onopen）。
      const message = /inactive context/.test(String(data.error || '')) ? 译("后台刚重新载入过，正在重新读取…")
        : data.error || (data.loading ? 译("正在读取项目图纸…") : "");
      const 画布 = view === "canvas" && 显示树 && nodes.length;
      // 空图：中间一个加号，点了建第一个节点（设计稿第二节）。
      // 主页（段二）也是这张：还没有项目（projectPath 空）就是一张空白蓝图。
      const 空图 = !data.loading && !data.error && !(显示树?.nodes?.length);
      const 收件组 = React.useMemo(() => 收件分组(显示树), [显示树]);
      const 关闭提醒键 = 行 => JSON.stringify([显示树?.project, 行.号们]);
      const 关闭提醒 = async 行 => {
        const root = 显示树?.project, 键 = 关闭提醒键(行);
        if (!root || !行.号们.length || pendingOperations.current.has(键)) return;
        pendingOperations.current.add(键); redrawOperations(); setNotice('');
        try { await latest.current.平台({ 动作: '关闭收件提醒', 号们: 行.号们, 项目: root }); }
        catch (error) { if (latest.current.tree?.project === root) setNotice(error?.message || String(error)); }
        finally { pendingOperations.current.delete(键); redrawOperations(); }
      };
      const 工程标签 = 工程图 ? 工程状态标签() : [];
      const 提交回收操作 = async (动作, 编号) => {
        if (latest.current.回收项目 !== 回收项目) return [];
        return (await latest.current.平台({ 动作, 编号, 项目: 回收项目 })).编号们;
      };
      return h("div", { className: "bpc", "data-engineering-focus": 工程焦态 || undefined, style: { "--bpc-left": 左让 + "px", "--bpc-right": 留白.canvasRight + "px" }, "data-cinema-focus": 放映皮肤 && 放映专注 ? "" : undefined, "data-panel-side": leftSide, "data-nav-at-top": !leftOpen && leftAtTop ? "" : undefined, "data-project": data.tree?.project || "" },
        h("div", { ref: viewportRef, className: "bpc-viewport", "data-fixed-home": 固定首页 ? '' : undefined, hidden: view !== "canvas",
          onPointerDown: startPan, onPointerMove: movePan, onPointerUp: stopPan,
          onPointerCancel: () => { pan.current = null; viewportRef.current?.classList.remove('panning'); 更新取景(); } },
          h("div", { ref: panRef, className: "bpc-pan" }, h("div", { ref: sceneRef, className: "bpc-scene" },
            h("svg", { ref: motionRef, className: "bpc-wires bpc-wires-motion" }),
            h("div", { ref: stageRef, className: "bpc-stage" }, h("svg", { ref: wiresRef, className: "bpc-wires" })),
            h("div", { ref: ghostRef, className: "bpc-ghosts" }),
            版本开 ? h(版本叠, { key: 版本开.id, 卡: 版本开.卡, 号: 版本开.号, 名字: 版本开.名字,
              收起Ref: 版本收起Ref,
              读版本: () => latest.current.读版本(版本开.号),
              切: (第几版, 会话, 会话们) => latest.current.切版本(版本开.id, 版本开.号, 第几版, 会话, 会话们),
              关: () => set版本开(null), 提示: 字 => 轻提示(字) }) : null))),
        // 图纸与看板共用项目工具条，切换按钮跟在 LIVE 前面。
        h("div", { ref: chromeRef, className: "bpc-top", hidden: !工具栏 && !回收项目 },
          h("div", { className: "bpc-project-overlay", "data-view-only": !工具栏 ? "" : undefined },
            放映皮肤 && 画布 ? h(BlueprintCinemaOverview, { key: project, React, tree: 显示树,
              title: projectName || '', focus: 放映专注, onFocus: set放映专注,
              onLocate: ids => latest.current.locateStatus(ids), onOpen: id => latest.current.选节点(id),
              }) : null,
            h("div", { className: "bpc-command-strip" },
              h("div", { ref: projectToolbarRef, className: "bpc-command-strip-core" }),
              h("div", { className: "bpc-command-tail" },
                工具栏 ? h("button", { type: "button", className: "bpc-direction", onClick: 切方向, "aria-pressed": 方向 === '横',
                  title: 方向 === '横' ? 译("现在从左往右排，点一下改成从上往下") : 译("现在从上往下排，点一下改成从左往右"),
                  "aria-label": 方向 === '横' ? 译("改成从上往下排") : 译("改成从左往右排") },
                  h("svg", { viewBox: "0 0 16 16", "aria-hidden": true, fill: "none", stroke: "currentColor", strokeWidth: 1.2 }, 方向 === '横'
                    ? h("path", { d: "M1.5 6.5h4v3h-4zM10.5 2.5h4v3h-4zM10.5 10.5h4v3h-4zM5.5 8H8V4h2.5M8 8v4h2.5" })
                    : h("path", { d: "M6 1.5h4v3H6zM1.5 11.5h4v3h-4zM10.5 11.5h4v3h-4zM8 4.5V8H3.5v3.5M8 8h4.5v3.5" })),
                  h("span", null, 方向 === '横' ? 译("横排") : 译("竖排"))) : null,
                回收项目 ? h(节点回收站, { key: 回收项目, React, 图上编号: nodes.map(节点 => 节点.node_id).join('|'),
                  读: signal => 平台读({ 项目: 回收项目, 节点回收站: '1' }, signal), 提交: 提交回收操作 }) : null,
                工具栏 ? h(BlueprintRunningIndicator, { React, nodes: 显示树?.nodes, open: node => latest.current.选节点?.(node.node_id), stop: node => latest.current.operate(node.号, 'stop'),
                  busy: node => pendingOperations.current.has(latest.current.tree?.project + '|' + node.号) }) : null)),
            // 收件箱（段二 2.6；11-23 起贴在第一个节点的卡下面，见上面的 收件坞）：图上没有节点不显示，一件都没有也不画。
            收件坞 && 传送门 ? 传送门(h(收件箱, { 组: 收件组, 关闭提醒, 正在关闭: 行 => pendingOperations.current.has(关闭提醒键(行)),
              开节点: 编号 => latest.current.收件开节点(编号), 开方案: 号 => latest.current.收件开方案(号) }), 收件坞) : null,
            工具栏 && 工程状态.size ? h("div", { className: "bpc-engineering-deck" },
              h("div", { className: "bpc-engineering-deck-head" },
                h("span", null, 译("{n} 个图纸节点", { n: 工程项.length })),
                h("button", { type: "button", onClick: 工程看全 }, 译("查看全图")),
                h("button", { type: "button", ref: 工程索引钮Ref, "aria-expanded": 工程索引开,
                  onClick: () => 工程索引开 ? 关闭工程索引() : set工程索引开(true) }, 译("节点索引"))),
              h("div", { className: "bpc-engineering-status", role: "group", "aria-label": 译("全局节点") }, 工程标签.map(([state, label]) => {
                const ids = 工程状态.get(state);
                return ids?.length ? h("button", { key: state, type: "button", "data-state": state, "aria-pressed": 工程焦态 === state,
                  style: { "--engineering-state": `var(--st-${state}-rail)` }, onClick: () => {
                    if (工程焦态 === state) { 工程看全(); return; }
                    set工程筛选(state);
                    latest.current.locateStatus(ids);
                  } }, h("span", null, label), h("b", null, ids.length)) : null;
              }))) : null)),
        工程图 && 工程索引开 ? h(工程节点索引, { panelRef: 工程索引Ref, items: 工程结果, query: 工程搜索,
          states: Object.fromEntries(工程标签), onQuery: set工程搜索, onClose: 关闭工程索引,
          onLocate: 从工程索引定位 }) : null,
        加在 ? h('svg', { ref: 线Ref, className: 'bpc-add-wire', 'aria-hidden': true },
          h('path', { className: 'is-rest', d: '' }), h('path', { className: 'is-on', d: '', pathLength: 1 }), h('path', { className: 'is-link', d: '', pathLength: 1 }),
          h('circle', { className: 'is-fork', r: 3 }), h('circle', { className: 'is-in', r: 3 })) : null,
        h(加节点面板, { 面板Ref: 加面板Ref, 项目路径: projectPath || '', 目标: 加在 && { ...加在, 模板预览: !!模板预览, 节点们: 显示树?.nodes || [] }, 改了: set新卡字, 选项们: latest.current.加节点选项,
          // dsh 节点自己的模型（12-04）：面板每次打开现读一次 dsh 的模型目录（刚在设置里接了 GLM、Kimi 也看得到）；「跟项目」那一行写项目现在用的。
          读模型目录: () => rpc('llm.models', {}), 项目模型: data.tree?.模型, 节点标志: 节点标志Of,
          提交: (要, 目标) => latest.current.交面板(要, 目标), 关: () => set加在(null), 打开Agent管理, 新建自定义节点,
          选项滚动: () => latest.current.摆面板?.(),
          新增: 加在?.方案 ? () => latest.current.开方案加(加在.方案.号) : null,
          建好: 果 => {
            const 原缩放 = 果?.从首页 ? undefined : latest.current.开前镜?.z;
            if (果?.项目 && 果.编号) {
              const { 项目, 请求, 从首页 } = 果;
              set新节点待定位({ 项目, 编号们: [String(果.编号)], 请求, 原缩放, 从首页 });
            }
            else if (果) requestAnimationFrame(() => latest.current.locateStatus([String(果?.编号 ?? 果)], 原缩放));
            if (果?.继承了 === false) 轻提示(译('上一层还没有可继承的对话，开的是干净的'));
          } }),
        轻话 ? h('p', { className: 'bpc-soft-note', role: 'status', key: 轻话.次 }, 轻话.字) : null,
        // 编辑模板或预览空模板时，图中只摆首节点入口。它跟着图纸移动，为面板腾出空间。
        空图 && (templateDraft || blankPage) ? h('div', { className: 'bpc-home', 'data-adding': 加在 && !加在.方案 ? '' : undefined },
          h('div', { className: 'bpc-home-body', style: { left: 左让 + 'px', right: 留白.canvasRight + 'px' } },
            h(首节点入口, { 开着: !!加在 && !加在.方案, 开面板: () => latest.current.开加号(null) }))) : null,
        // 首页和还没有节点的项目都用首节点入口，建好第一个节点后收起。
        // 在项目里、左窗收成左上角的 B 方块时（左边贴着图纸那一角），主页左边那条往下让开它。
        空图 && !templateDraft && !blankPage ? h(空图首页, { 让方标: !!projectPath && !leftOpen && leftSide !== "r" && leftAtTop, 蓝图们: homeProjects || [], 模板们: 首页模板们, 开蓝图: onOpenProject, 星标: onToggleStar, 删蓝图: onTrashProject, 改蓝图: onEditProject,
          路径: projectPath || '', 用模板: 名 => latest.current.首页用模板(名), 读树: latest.current.首页读树,
          编模板: onTemplateDraft ? 名 => onTemplateDraft(名) : null, 删模板: 名 => latest.current.首页删模板(名),
          开面板: () => latest.current.开加号(null), 开着: !!加在 && !加在.方案, 左: 左让, 右: 留白.canvasRight }) : null,
        画布 ? h("div", { className: "bpc-tools", "aria-label": 译("画布控制") },
            h("button", { type: "button", onClick: () => 缩放(1.15, undefined, undefined, true), "aria-label": 译("放大"), title: 译("放大") }, "＋"),
            h("span", { ref: zoomRef, className: "bpc-zoom" }, Math.round(cam.current.z * 100) + "%"),
            h("button", { type: "button", onClick: () => 缩放(1 / 1.15, undefined, undefined, true), "aria-label": 译("缩小"), title: 译("缩小") }, "−")) : null,
        message ? h("div", { className: "bpc-message", role: "status" }, message) : null,
        notice ? h('div', { className: 'bpc-operation-message', role: 'status' }, notice,
          h('button', { type: 'button', onClick: () => setNotice(''), 'aria-label': 译('收起操作提示') }, '×')) : null);
    }
    /* 图上常驻的"在整理记忆""在整理现状"小标 11-18 随 dreaming、后端 Briefing 一起撤了。 */
    function CanvasRoot({ leftOpen, leftWidth, leftSide, leftAtTop, onSelectNode, onNodeDocument, onOpenNodeTab, onProjectChange, hideWorkbenchToolbar, projectName, projectPath, onNeedProject, homeProjects, onOpenProject, onToggleStar, onTrashProject, onEditProject, templateDraft, onTemplateDraft, blankPage, onBlankPage, setAddNodeTab, renderSlot }) {
      return renderSlot("main.blueprint", { leftOpen, leftWidth, leftSide, leftAtTop, onSelectNode, onNodeDocument, onOpenNodeTab, onProjectChange, hideWorkbenchToolbar, projectName, projectPath, onNeedProject, homeProjects, onOpenProject, onToggleStar, onTrashProject, onEditProject, templateDraft, onTemplateDraft, blankPage, onBlankPage, setAddNodeTab });
    }
    const inject = ["slots", "uiWorkspace"];
    function apply(ctx) {
      ctx.effect(() => ctx.reflect.provide('blueprintQuestions', questionSource), 'blueprint-canvas: questions');
      ctx.effect(() => () => {
        stream?.close(); stream = undefined; questionProjection.dispose();
        for (const timer of refreshTimers.values()) clearTimeout(timer);
        refreshTimers.clear(); projects.clear(); listeners.clear(); runningVersions.clear();
      }, "blueprint-canvas: stream");
      ctx.effect(() => ctx.slots.inject("main", function* () {
        yield ctx.slots.register({ name: "main", key: "blueprint", children: {
          "main.blueprint": { kind: "single", scope: "root" }
        } }, CanvasRoot);
        yield ctx.slots.register({ name: "main.blueprint", inject: () => ({
          navigate: id => ctx.uiWorkspace.openSession(id)
        }) }, Canvas);
      }), "blueprint-canvas: main panel");
    }
    return { apply, inject, name: "@blueprint/canvas" };
  }
});
