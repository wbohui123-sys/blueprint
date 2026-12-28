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

/* 图纸连线由端点和排版给定的折点决定。卡片盖住线时，连线继续画在卡片后面。 */
const 宿主线色 = { ink: ['var(--ink)', 1.25], gray: ['var(--edge-goal)', 1] };
function 图纸折线(从, 到, 竖 = false, 折距, 圆角 = 0, 汇合) {
  const 跨度 = 竖 ? 到.y - 从.y : 到.x - 从.x;
  if (Number.isFinite(汇合) && 跨度 > 0) {
    const 距 = 跨度 / 3;
    return 竖
      ? `M${从.x},${从.y} V${从.y + 距} H${从.x + 汇合} V${到.y - 距} H${到.x} V${到.y}`
      : `M${从.x},${从.y} H${从.x + 距} V${从.y + 汇合} H${到.x - 距} V${到.y} H${到.x}`;
  }
  const 距 = 折距 ?? Math.max(0, 跨度 / 2);
  return 竖 ? 竖直角线(从, 到, 距, 圆角) : 直角线(从, 到, 距, 圆角);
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

const 节点状态们 = ['gone','dead','done','idle','run','wait','ask','stop'];
const 节点带状态 = band => 节点状态们.includes(band.状态) ? band.状态 : 'idle';
const 节点状态权重 = ['gone','stop','ask','dead','run','wait','done','idle'];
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
  const 砖缓存 = new Map(), 会话带 = new Map();
  // 同一个会话可能有多条带。只有新建或替换卡片才需要维护索引。
  function 移除带(砖) {
    for(const 带 of 砖.querySelectorAll('.band[data-node]')){
      const id = 带.dataset.node, 们 = 会话带.get(id);
      if(们?.delete(带) && !们.size) 会话带.delete(id);
    }
  }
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
    /* 11-26：重置（逆时针回转，和 restart 那枚左右相反）——版本钮只有一版时画它。 */
    reset: '<svg class="node-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3.5 6.5a4.7 4.7 0 1 1-.1 3M3.5 2.8v3.7h3.7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" stroke-linejoin="miter"/></svg>',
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
  const 是极简卡 = n => T?.极简图纸 && 是树卡(n);
  const 内容宽 = n => {
    if (是极简卡(n)) return 176;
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
  const 挂高 = n => !是极简卡(n) && sub带们(n).length ? sub带们(n).length * SUBH + 1 : 0;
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
  const BH = n => 是极简卡(n) ? 30 : 顶栏高(n) + (主带们(n).length * BANDH(n) || BANDH(n)) + FH(n) + 外边 + (根座(n)?.height || 0) + (有插件条(n) ? PLUGH : 0);
  /* **镜像高 ＝ 顶栏 20 ＋ 一格 40**（DESIGN_GUIDE 3.5，2026-09-29）：跟一条带的砖一样高，目标最多两行。
     行高按两边大的那个排，两边才不会撞行。 */
  const GH = () => HEAD + BAND + 外边;
  /* 行高 ＝ 两边大的那个。 */
  /* 小头比镜像矮，不再按镜像撑高：命令栏要紧贴在它下面。 */
  const 体高 = n => 是极简卡(n) || 小头(n) ? BH(n) : Math.max(BH(n) + 挂高(n), GH(n));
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

  // 版本预览使用图纸原件，只生成单张卡，不注册管理操作、不进入排版和选中缓存。
  function 预览节点(n) {
    return 建执行砖(n, { x: 0, y: 0, 砖宽: 内容宽(n), h: BH(n), 带们: 主带们(n), 是台树: true, 预览: true }).砖;
  }

  function 建执行砖(n, { x, y, 砖宽, h, 带们, 会话, 操作态, 座, 项目名, 是台树, 预览 = false }) {
    const subs = sub带们(n);
    let 操作内容 = 节点图标[操作态?.busy ? 'busy' : 操作态?.running ? 'stop' : 'start'];
    /* 组织图的卡上启停也用图标（11-14 晚用户：「启动的中文换成方框的标志」），和重启、扳手、删除同宽。 */
    if (是台树 && !操作态?.busy && typeof 操作态?.running !== 'boolean') 操作内容 = 节点图标.busy;
    /* 交给 Codex／Claude Code 的 run（叶 6）没有会话：不画启停、重启钮，停和接着做跟着整个项目走；点它看过程。 */
    const 外部带 = 带们.find(b => b.外部);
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
    const 能换 = !预览 && !!opts.能换类型?.(n);
    const 标志 = 是树卡(n) && !n.空位 && opts.节点标志?.(n);
    const 标志样式 = 标志 ? ` style="--node-agent-logo:url(${esc(标志)})"` : '';
    const 名字 = 项目名 ?? (是项目根 ? 'Chief of Staff' : (n.名字显示 ?? n.名字));
    const 节点名牌 = 标题 => `<span class="bname${标志 ? ' has-agent-logo' : ''}"${标志样式} title="${esc(标题)}">${esc(名字)}</span>`;
    const 管这块 = !预览 && 是树卡(n) && !外部带 && !n.sub;
    /* 灰的是待定分工方案里的节点（段二）：还没建出来，只能 ➕ 往方案里接、删掉，没有插槽、开始。 */
    const 插槽钮 = 管这块 && !n.灰 && opts.onOpenPlugins ? `<button type="button" class="node-slots" title="${esc(译('插槽'))}" aria-label="${esc(译('{n} 的插槽', { n: n.号 }))}">${节点图标.slots}</button>` : '';
    /* 版本（段三，11-24 用户挑了乙「原地上下翻」）：卡顶右边一枚写着现在第几版（v3）的钮，点开这张卡原地变成一摞，上下翻历代版本，最底下是重置。 */
    // 还没开过对话的（一版都没有）不画：没有可翻的、也没有可重置的。
    // 没重置过的第一版显示重置图标；重置后的新版本即使还没开会话，也显示当前的 v2、v3。
    const 只一版 = !n.已重置 && Math.max(Number(n.版本数) || 0, Number(n.当前版) || 0) <= 1;
    const 版本钮 = 管这块 && !n.灰 && !n.队员 && opts.onOpenVersions && Number(n.版本数) > 0 ? `<button type="button" class="node-versions${只一版 ? ' is-reset' : ''}" title="${esc(只一版 ? 译('重置') : 译('版本'))}" aria-label="${esc(只一版 ? 译('重置 {n}', { n: n.号 }) : 译('{n} 的版本', { n: n.号 }))}">${只一版 ? 节点图标.reset : 'v' + esc(String(n.当前版 || Math.max(1, Number(n.版本数) || 0)))}</button>` : '';
    /* 换类型（11-26 用户：「我希望没启动的节点，用户可以点击节点上的按钮，来切换节点类型」；又指着扳手：「把这个按键换成切换节点模式的按键把，这个不怎么用」）：
       放在扳手原来的位置，每张卡都有；还没开工的点得开（宿主 `能换类型(n)` 定），开工过的灰着、停上去说为什么（aria-disabled，好让提示照样出来）。 */
    const 换类型钮 = 管这块 && !n.灰 && !n.队员 && opts.onSwitchType ? `<button type="button" class="node-switch" title="${esc(能换 ? 译('换类型') : 译('已经开工过，不能换类型；要换就新建一个'))}" aria-label="${esc(译('{n} 换类型', { n: n.号 }))}"${能换 ? '' : ' aria-disabled="true"'}>${节点图标.swap}</button>` : '';
    const 删除钮 = 管这块 && opts.onDeleteNode ? `<button type="button" class="node-delete" title="${esc(译('删除节点'))}" aria-label="${esc(译('删除节点 {n}', { n: n.号 }))}">${节点图标.delete}</button>` : '';
    // 扳手（插槽）11-26 起不放在卡上了（插槽页还在，左窗照旧能进），它的位置给了换类型。
    void 插槽钮;
    // 经典卡把标记放在上排，版本和启停留在名称行。
    // 方案里要删的那片（11-26）：卡顶不放换类型、删除；最上面那张放一个「不删了」，点了从方案里撤掉删它的那一项。
    const 不删钮 = !预览 && n.待删根 && opts.onUndoDelete ? `<button type="button" class="node-undo-delete" title="${esc(译('从方案里撤掉：不删这一片了'))}">${esc(译('不删了'))}</button>` : '';
    const 接入钮 = !预览 && n.可接入 && opts.onAttachIndependent ? `<button type="button" class="node-attach-independent" aria-haspopup="dialog" title="${esc(译('接到节点'))}" aria-label="${esc(译('接到节点'))}"><svg class="node-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M3 4v3a3 3 0 0 0 3 3h6m-3-3 3 3-3 3"/></svg></button>` : '';
    /* 启停、重启两个钮（名字那一层右边；Worker 卡上和扳手、删除一起收进鼠标停上去才出来的那一组）。 */
    const 有操作 = !预览 && !(是项目根 || 外部带 || n.sub || n.灰);
    // Codex 自己开的队员（11-28 用户：「codex 的 team 去掉暂停开始按钮」）：Codex 不让外面直接给它的队员送话，开始会被拒；队员归带队的管，停带队的就连队员一起停。
    // 只认「由」，不看卡头字；Claude Code 的队员照旧有。
    const 启停钮 = 有操作 && 顶栏右签 && !(n.队员 && n.由 === 'codex') ? `<button class="node-toggle" type="button" data-session="${esc(会话 || '')}" data-number="${esc(n.号)}" data-action="${操作态.running ? 'stop' : 'start'}" title="${esc(操作态.busy ? 译('正在处理节点操作') : typeof 操作态.running !== 'boolean' ? 译('正在读取运行状态') : 操作态.running ? 译('停止节点 {n}', {n: n.号}) : 译('启动节点 {n}', {n: n.号}))}" aria-label="${esc(操作态.running ? 译('停止节点 {n}', {n: n.号}) : 译('启动节点 {n}', {n: n.号}))}"${(!会话 && !是树卡(n)) || 操作态.busy || typeof 操作态.running !== 'boolean' ? ' disabled' : ''}>${操作内容}</button>` : '';
    /* 标记：无→黄→红→无；边框和小旗使用同色，独立于节点运行状态。 */
    // 队员（11-27，节点自己开的子 agent）：卡上只有开始／暂停和删除（用户：「只能删除或者开始暂停」；Codex 的队员 11-28 起只有删除）——没有标记、版本、换类型，下面也没有 ➕。
    const 标记动作 = !n.标记 ? 译('标为黄色') : n.标记色 === 'red' ? 译('取消标记') : 译('标为红色');
    const 标记钮 = 有操作 && 顶栏右签 && 是树卡(n) && !n.队员 && opts.onMark ? `<button class="node-mark${n.标记 ? ' is-on' : ''}" type="button" data-number="${esc(n.号)}" aria-pressed="${n.标记 ? 'true' : 'false'}" title="${esc(标记动作)}" aria-label="${esc(译('标记 {n}', {n: n.号}) + ' · ' + 标记动作)}">${n.标记 ? 节点图标.marked : 节点图标.mark}</button>` : '';
    if (是极简卡(n)) {
      // 按键独立于可点的名称行。上沿两组之间给竖排的前加号和连线按钮留空。
      const 号 = n.号 || 译('待定'), 标签 = opts.harness标签(n);
      const 标题 = [号, 标签, n.名字, 节点状态词(n, 态)].filter(Boolean).join(' · ');
      const 左钮 = n.待删 != null ? 不删钮 : 换类型钮 + 删除钮;
      const 右钮 = (n.待删 == null ? 接入钮 : '') + 标记钮 + 版本钮;
      砖.innerHTML = n.空位 ? '' : `<div class="node-minimal"><div class="band" data-node="${esc(带点处(n, 带们[0] || {}))}" title="${esc(标题)}" aria-label="${esc(标题)}">
        <span class="node-role-number">${esc(号)}</span>
        ${标志 ? '' : `<span class="node-harness">${esc(标签)}</span>`}
        ${节点名牌(标题)}</div>
        ${启停钮 ? `<span class="node-actions">${启停钮}</span>` : ''}
        <div class="node-minimal-tools" role="group" aria-label="${esc(译('节点管理'))}">
          <span class="node-tools">${左钮}</span><span class="node-actions">${右钮}</span>
        </div></div>`;
    } else {
      /* 外部 run 的角标骑在上边框右侧（2026-10-18 用户选 C）：墨底反白写 CODEX／CLAUDE，不加色相；小签只留 run。
         run 用 subagent 开的会话同一个位置写 SUB（2026-10-18 用户：「右上角加一个 sub 的角标」）。 */
      const 外 = 外部带?.外部;
      const 根说明 = 是项目根 ? [译('总节点'), ['Blueprint', 'Superagent', 'Producer', 'Chief of Staff', 项目名].includes(n.名字) ? '' : n.名字].filter(Boolean).join(' · ') : '';
      const 名牌 = 是项目根 && opts.onOpenProfile
        ? `<button type="button" class="bname node-profile" title="${esc(座 ? 名字 + ' · ' + 译('档案') : 译('节点信息'))}">${esc(名字)}${座 ? '' : `<small>${esc(译('档案'))} ↗</small>`}</button>`
        : 节点名牌(名字);
      const 根对话钮 = 小头(n) && 是台树 && opts.onOpenRootChat
        ? `<button type="button" class="node-root-chat">${esc(译('对话'))} ↗</button>` : '';
      /* 树上的卡顶上一层：种类字和编号。（11-17 起 Worker 就排在请它的那一块右边，不再另写"发回哪块"。）
         11-18：Integrator 是岗位叫 Integrator 的 Owner，种类字照岗位写；11-20 改名 Platform（要求账构 111）。 */
      const 管理钮 = n.待删 != null ? 不删钮 : 接入钮 + 标记钮 + 换类型钮 + 删除钮;
      const 卡顶钮 = 管理钮 ? `<span class="node-tools" role="group" aria-label="${esc(译('节点管理'))}">${管理钮}</span>` : '';
      const 铭牌 = 是台
        ? `<span class="node-meta"><i class="num"><span class="node-role-kind" title="${esc(是树卡(n) ? 卡类型字(n) : '')}">${esc(是树卡(n) ? 卡类型字(n) : 译('节点'))}</span><span class="node-role-number">${esc(n.灰 ? (n.号 || 译('待定')) : 顶号(n))}</span></i>`
          + 卡顶钮 + '</span>' + 名牌
        : (座 || 小头(n) ? '' : `<i class="num">${esc(顶号(n))}</i>`) + 名牌;
      const 操作钮 = 有操作 && 顶栏右签 ? '<span class="node-actions" role="group" aria-label="' + esc(译('节点操作')) + '">' + 版本钮 + 启停钮 + '</span>' : '';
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
        // 版本选择沿用节点身份和状态脊，正文由版本组件填入。
        if (预览) { inner += '</div>'; continue; }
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
    }
    return { 砖, 能换 };
  }

  function 绑定工具(砖, n, 能换) {
      for (const [选, 做] of [['.node-versions', () => opts.onOpenVersions?.(n.node_id, 砖)], ['.node-switch', () => { if (能换) opts.onSwitchType?.(n.node_id); }], ['.node-attach-independent', () => opts.onAttachIndependent?.(n.node_id)], ['.node-undo-delete', () => opts.onUndoDelete?.(n.node_id)], ['.node-slots', () => opts.onOpenPlugins?.(n.node_id)], ['.node-delete', () => opts.onDeleteNode?.(n.号, n.名字, n.node_id)]]) {
        const 钮 = 砖.querySelector(选);
        if (!钮) continue;
        钮.addEventListener('mousedown', e => e.stopPropagation());
        钮.addEventListener('click', e => { e.stopPropagation(); 做(); });
      }
      砖.querySelector('.nplugins')?.addEventListener('click', e => {
        e.stopPropagation();
        opts.onOpenPlugins?.(n.node_id);
      });
  }

  function 绑定交互(新砖) {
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
      if(!会话带.has(id)) 会话带.set(id, new Set());
      会话带.get(id).add(el);
      if(id === selected) {
        el.closest('.nbrick,.ngbrick')?.classList.add('sel');
        el.classList.add('selband');
      }
      el.addEventListener('mouseenter', ()=> mates(id).forEach(m=>m.classList.add('pairhi')));
      el.addEventListener('mouseleave', ()=> mates(id).forEach(m=>m.classList.remove('pairhi')));
      el.setAttribute('role', 'button'); el.tabIndex = 0;
      el.setAttribute('aria-pressed', String(id === selected));
      if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', el.textContent.trim());
      const activate = () => { select(id); onSelect(id, el); };
      el.addEventListener('click', activate);
      el.addEventListener('keydown', e => {
        if(e.target === el && (e.key === 'Enter' || e.key === ' ')){ e.preventDefault(); activate(); }
      });
    });
  }

  const 是单带树卡 = n => 是树卡(n) && !子树折叠 && !opts.节点侧栏
    && n.带们?.length === 1 && !是sub带(n.带们[0]);
  const 树卡签 = (n, 宽, 操作态) => JSON.stringify([当前语言(), n, 宽, 操作态]);

  // 宿主已核对结构和尺寸。保留原有外壳，避免中断位置过渡、拖动或焦点。
  function 更新树卡(){
    if(!T || T.project !== 缓存项目 || T.nodes.length !== 砖缓存.size) return false;
    const 变动 = [];
    for(const n of T.nodes){
      const 旧 = 砖缓存.get(n.node_id);
      if(!旧?.卡类 || 旧.砖.parentNode !== stage || !是单带树卡(n)) return false;
      const [带] = n.带们, 会话 = 带.主会话 || 带.会话 || undefined;
      const 操作态 = 节点操作态(会话, n), 砖宽 = 内容宽(n);
      const 签 = 树卡签(n, 砖宽, 操作态);
      if(旧.签 === 签) continue;
      // 入场时文字和描边有自己的时间线，沿用原有的动画恢复流程。
      if(旧.砖.classList.contains('bpc-entering')) return false;
      变动.push({ 旧, n, 签, 砖宽, 会话, 操作态 });
    }
    for(const { 旧, n, 签, 砖宽, 会话, 操作态 } of 变动){
      const 砖 = 旧.砖, 焦点 = document.activeElement;
      const 焦类 = 焦点 !== 砖 && 砖.contains(焦点) && 焦点.classList[0];
      const 新 = 建执行砖(n, { ...lastPos[n.node_id], 砖宽, h: BH(n), 带们: n.带们, 会话, 操作态, 是台树: true });
      移除带(砖);
      for(const 类 of 旧.卡类) if(!新.砖.classList.contains(类)) 砖.classList.remove(类);
      旧.卡类 = [...新.砖.classList];
      砖.classList.add(...旧.卡类);
      砖.classList.remove('sel');
      砖.replaceChildren(...新.砖.childNodes);
      旧.签 = 签;
      绑定工具(砖, n, 新.能换);
      绑定交互([砖]);
      if(焦类){
        const 对应 = 砖.querySelector('.' + css(焦类));
        (对应 && !对应.disabled ? 对应 : 砖.querySelector('.band'))?.focus({ preventScroll: true });
      }
    }
    return true;
  }

  function render(){
    if(!T) return;
    /* 布局仍按全树算；同一项目里未变的砖保留 DOM，只挪位置。家具各只有一份。 */
    if(缓存项目 !== T.project){
      for(const c of 砖缓存.values()){ c.砖.remove(); c.镜?.remove(); c.折条?.remove(); c.结?.remove(); }
      砖缓存.clear(); 会话带.clear(); 缓存项目 = T.project;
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
      移除带(c.砖);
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
      const x = xOf(n), h = BH(n), 挂 = 挂高(n), y = 行中 - (h + 挂)/2, 带们 = 主带们(n);
      const 卡中 = y + h/2, 卡底 = y + h + 挂;
      const gx = 宿主 ? 0 : xR(列(n)), gh = GH(n), 关 = 折.has(n.node_id);
      const 折计 = !n.是Blueprint && 真孩子(n).length && 关 ? 数枝(n) : null;
      const 会话 = 带们.find(b => b.主会话 || b.会话)?.主会话 || 带们.find(b => b.会话)?.会话;
      const 操作态 = 顶栏右签 ? 节点操作态(会话, n) : null;
      const 结框 = 宿主?.分叉结?.[n.node_id];
      const 结右 = 结框 ? 结框.x + 结框.w + 1 : x + 内容宽(n) + KW;
      const 结中 = 结框 ? 结框.y + 结框.h / 2 : 行中;
      const 侧 = 侧栏们.get(n.node_id), 砖宽 = 内容宽(n) + 侧宽(n);
      const 座 = 根座(n);
      const 项目名 = 座 ? T.projectName || 译('未命名项目') : null;
      const 单卡 = 是台树 && 是单带树卡(n);
      const 签 = 单卡 ? 树卡签(n, 砖宽, 操作态)
        : JSON.stringify([当前语言(), n, 砖宽, 关, 折计, !!结框, 侧?.宽, 侧?.位置, 侧?.签, ...(顶栏右签 ? [操作态] : []), 项目根(n) ? 总览 : null, 座, 项目名, 是台树]);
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
      if(旧){ 移除带(旧.砖); 旧.砖.remove(); 旧.镜?.remove(); 旧.折条?.remove(); 旧.结?.remove(); }
      let 折条 = null, 分叉结 = null;

      const { 砖, 能换 } = 建执行砖(n, { x, y, 砖宽, h, 带们, 会话, 操作态, 座, 项目名, 是台树 });
      const 侧栏 = 侧?.建();
      if(侧栏){
        砖.style.paddingRight = 侧.宽 + 'px';
        侧栏.style.cssText = `position:absolute;right:0;top:0;bottom:0;width:${侧.宽}px`;
        砖.appendChild(侧栏);
      }
      stage.appendChild(砖);
      绑定工具(砖, n, 能换);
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
      if(宿主){ 砖缓存.set(n.node_id, {签, 砖, 卡类: 单卡 ? [...砖.classList] : null, 侧栏, 镜:null, 折条, 结:分叉结, 出边:anchors[n.node_id].execR.x-x}); continue; }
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
    const 折线圆角 = opts.折线圆角?.() || 0;
    for (const { d, 真实边, 汇合 } of 宿主?.路径们 ?? []) {
      const [c, w] = 宿主线色.ink;
      const [{ 从, 到 }] = 真实边;
      paths.push(`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" data-elk-wire=""${汇合 ? ' data-elk-trunk=""' : ''} data-from="${esc(从)}" data-to="${esc(到)}" data-real-edges="${esc(JSON.stringify(真实边))}"/>`);
    }
    for (const { x, y } of 宿主?.接点们 ?? []) {
      paths.push(`<circle cx="${x}" cy="${y}" r="2.4" fill="${宿主线色.ink[0]}"/>`);
    }
    for(const l of 宿主?.路径们 ? [] : 宿主?.线们 || []){
      /* 竖线：那一块在下面就下边出、上边进；在上面就反过来。 */
      const 图纸 = !!宿主.连线们;
      const 往上 = !图纸 && l.竖 && typeof l.到 === 'string' && anchors[l.从] && anchors[l.到] && anchors[l.到].stageBottom.y <= anchors[l.从].stageTop.y;
      const 端 = (v, 出) => typeof v === 'object' ? v
        : anchors[v]?.[l.路 && !出 ? 'stageBottom' : l.竖 ? (出 === !往上 ? 'stageBottom' : 'stageTop') : (出 ? 'execR' : 'execL')];
      const a = 端(l.从, true), b = 端(l.到, false);
      if(!a || !b) continue;
      const [c, w] = 宿主线色[l.色] || 宿主线色.ink;
      const 挂砖 = typeof l.从 === 'string' && typeof l.到 === 'string';
      const 中 = (a.y + b.y) / 2;
      const 折 = Number.isFinite(l.折距), 绕 = !!l.路;
      const d = 图纸 ? 图纸折线(a, b, l.竖, l.折距, 折线圆角, l.汇合) : 绕 ? 绕路线(a, b, l.路) : 折 && l.竖 ? 竖直角线(a, b, l.折距, 折线圆角) : 折 ? 直角线(a, b, l.折距, 折线圆角)
        : !l.竖 ? 横线(a, b) : Math.abs(a.x - b.x) < .001 ? `M${a.x},${a.y} L${b.x},${b.y}` : `M${a.x},${a.y} C${a.x},${中} ${b.x},${中} ${b.x},${b.y}`;
      paths.push(`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"`
        + (挂砖 ? ` data-from="${esc(l.从)}" data-to="${esc(l.到)}" data-tint="${esc(c + '|' + w)}"${图纸 ? ' data-canvas-wire=""' : ''}${l.竖 ? ' data-vertical="1"' : ''}${Number.isFinite(l.汇合) ? ` data-join-offset="${l.汇合}"` : ''}${折 ? ` data-elbow="${l.折距}"` : ''}${绕 ? ` data-route="${l.路.干},${l.路.横}"` : ''}` : ' data-keep=""') + '/>');
    }
    const 线 = paths.join('');
    if(线 !== 上回线 || (线 && !wires.firstChild)){ wires.innerHTML = 线; 上回线 = 线; }

    绑定交互(新砖);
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
    画选线(selected);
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
  const 带们OF = id => 会话带.get(id) || [];
  const mates = id => {
    const out = [];
    带们OF(id).forEach(b => { const z = b.closest('.nbrick,.ngbrick'); if(z) out.push(z); });
    return out;
  };

  function select(id){
    /* 换到一个折在里面的节点 → 它的上级一路展开再画（3.10）。**只在选中换人时做**：
       宿主每次刷新都拿同一个 id 来 select，那时不许把你刚折起的枝又撑开。 */
    if(id === selected) return;
    if(id && 子树折叠 && T){
      const 砖 = 砖of(id), 折 = 折们();
      let 动 = false;
      for(let p = 砖 && 父[砖.node_id]; p; p = 父[p]) if(折.delete(p)) 动 = true;
      if(动){ 存折(折); render(); }
    }
    const 标为 = (会话, 选) => {
      for(const 带 of 带们OF(会话)){
        带.closest('.nbrick,.ngbrick')?.classList.toggle('sel', 选);
        带.classList.toggle('selband', 选);
        带.setAttribute('aria-pressed', String(选));
      }
    };
    标为(selected, false);
    selected = id;
    标为(selected, true);
    画选线(id);
  }

  /* 点中才画的跨区线（图景二"分成上下两个区"，用户选乙）：点中一块 Designer，为它做的 run 亮起来、各连一根；
     点中一个 run，连到它为的那块。从 run 右边横出、在框右边外面的那条道上竖着走、再横着进 Designer 右边；虚线、直角，一根一道。
     换人或取消选中就全收掉。这几根不挂 data-from／data-keep：图纸挪动时藏起来，停稳了照最后的位置再现。 */
  let 有选线 = false;
  function 画选线(id){
    if(!有选线 && !选线Of) return;
    wires.querySelectorAll('[data-cross]').forEach(el => el.remove());
    stage.querySelectorAll('.relhi').forEach(m => m.classList.remove('relhi'));
    const 们 = id && 选线Of ? 选线Of(id) || [] : [];
    有选线 = 们.length > 0;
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
  return {setData, render, 更新树卡, select, tally, 预览节点, nodeWidth: CW,
          nodePos: id => lastPos[id] || null};
};
