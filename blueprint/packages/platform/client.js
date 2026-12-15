window.__ModuleLoader__.load({
  id: "@blueprint/platform",
  factory: (require) => {
    // 驾驶舱的几页（11-13，平台说明 3.5、四、五、六）：左窗「插槽」页签（「任务」页签和全局设置里的「底座」「预设」11-21 撤了）。
    // 11-14 夜插槽页重画，11-16 定成五个位置（节点前、轮前、轮中、轮后、节点后，样稿乙）；在它下面放一块挪到图纸卡后面的 ＋。
    // 段二（11-22 晚）：关卡整个撤了（宿主 B 撤了「节点后」这个位置和 handover、human 两个底座）——插槽页只剩四个位置：
    // 节点前 › 一轮（轮前 · 轮中 · 轮后）；"停不停（等你放行、跑检查）"那一栏、会停下的块右上的小黑块、跑哪条命令都撤了。
    // 11-18 收敛：Chief of Staff（命令栏）开 Owner，Owner 请 Worker；节点、任务、状态都在内核里。
    // 数据都从 /studio/api/platform 读写（studio 的 平台入口.js）；改完服务端推图纸，这里自己再读一遍。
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

    const 接口 = "/studio/api/platform";
    const 会话Of = node => node?.nodeSession || node?.session || "";
    /** 认项目用的会话：图纸给的项目根会话优先（还没开始的那一块没有自己的会话，也能打开它的页）。 */
    const 项目Of = node => node?.root || 会话Of(node);

    /** `session` 是项目的会话；也可以是 `{ 大师 }`（11-23 专家自己那一层插槽，所有项目共用，不带项目）。 */
    async function 平台请求(session, body) {
      const 专 = session && typeof session === "object" ? session.大师 : null;
      const url = body ? 接口 : 专 != null ? `${接口}?大师=${encodeURIComponent(专)}` : `${接口}?session=${encodeURIComponent(session)}`;
      const response = await fetch(url, { method: body ? "POST" : "GET", credentials: "same-origin", cache: "no-store",
        ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(专 != null ? { 大师: 专, ...body } : { session, ...body }) } : {}) });
      const data = await response.json().catch(() => null);
      if (!data) throw new Error(译("这一页的服务还没加载，重启 Blueprint 后再打开"));
      if (!data.ok) throw new Error(data.message || 译("操作失败"));
      return data.value;
    }

    /** 读平台视图；active 时每 5 秒再读一次（节点跑着时剩余任务会变）。返回 [value, 错, 改]。 */
    function use平台(session, active) {
      use界面语言(React);
      const [value, setValue] = React.useState(null), [错, set错] = React.useState(""), [忙, set忙] = React.useState(false);
      const alive = React.useRef(true);
      React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
      const 键 = session && typeof session === "object" ? "大师:" + session.大师 : session;
      const 读 = React.useCallback(() => session ? 平台请求(session).then(v => { if (alive.current) { setValue(v); set错(""); } }, e => { if (alive.current) set错(e.message); }) : null, [键]);
      React.useEffect(() => { if (!active) return; void 读(); const t = setInterval(读, 5000); return () => clearInterval(t); }, [active, 读]);
      const 改 = async body => {
        set忙(true);
        try { const v = await 平台请求(session, body); if (alive.current) { setValue(v); set错(""); } return v; }
        catch (e) { if (alive.current) set错(e.message); return null; }
        finally { if (alive.current) set忙(false); }
      };
      return [value, 错, 改, 忙];
    }

    // 11-18：三种节点（Chief of Staff 开部门；Owner 请自己的 Worker）。Platform（11-20 由 Integrator 改名）是岗位叫 Platform 的 Owner。
    const 种类名 = { chief: "Chief of Staff", owner: "Owner", worker: "Worker" };
    const 标题名 = 节 => 节.种类 === "chief" ? "Chief of Staff" : 节.名字;
    const 节点类型名 = 节 => 节.类型 === "普通" ? 译("通用")
      : 节.类型 === "专家" ? 节.大师 || 译("自定义节点")
      : 节.类型 || 种类名[节.种类] || 节.种类 || 译("节点");
    const 头 = 节 => h("header", { className: "bpp-head" }, h("span", null, `${节点类型名(节)} · ${节.编号}`), h("h2", null, 标题名(节)));
    const 空 = 文 => h("p", { className: "bpp-empty" }, 文);
    const 段 = (题, 说明, ...内容) => h("section", { className: "bpp-section" }, h("h3", null, 题), 说明 ? h("p", { className: "bpp-note" }, 说明) : null, ...内容);
    const 错条 = 错 => 错 ? h("p", { className: "bpp-error", role: "alert" }, 错) : null;

    /** 一个设置的输入：布尔用勾，列表用逗号分开的字，数字用数字框，其余用字。 */
    function 设置框({ 设, 值, 改 }) {
      const 默认 = 设.默认;
      if (typeof 默认 === "boolean") return h("label", { className: "bpp-setting" }, h("input", { type: "checkbox", checked: 值 ?? 默认, onChange: e => 改(e.target.checked) }), h("span", null, 设.说明 || 设.键));
      if (Array.isArray(默认)) return h("label", { className: "bpp-setting is-text" }, h("span", null, 设.说明 || 设.键),
        h("input", { type: "text", defaultValue: (值 ?? 默认).join(", "), onBlur: e => 改(e.target.value.split(/[，,\s]+/).map(x => x.trim()).filter(Boolean)) }));
      if (typeof 默认 === "number") return h("label", { className: "bpp-setting is-text" }, h("span", null, 设.说明 || 设.键),
        h("input", { type: "number", defaultValue: 值 ?? 默认, onBlur: e => 改(Number(e.target.value)) }));
      return h("label", { className: "bpp-setting is-text" }, h("span", null, 设.说明 || 设.键), h("input", { type: "text", defaultValue: 值 ?? 默认 ?? "", onBlur: e => 改(e.target.value) }));
    }

    // ── 插槽（11-14 夜起；11-16 定成五个位置，用户认的样稿乙）──
    // 用户 11-16：「一个节点，一发言轮，一次工作」；五个位置 节点前、轮前、轮中、轮后、节点后，每处能插很多块；「轮前有一个 salience 选择机」「不要单一个通用轮前，没有意义」。
    // 轮前＝页（一页＝一个 when: tactic 的插件）：两页以上每一轮选择机挑一页，一页每一轮都放它（host 的 selector.js）；别的四处插几块全放，轮中每块自己定时机（每一步、跑命令前……）。
    // 「所有要填的东西都变成图片中的一个结构，图之外没有结构」：插着的每一条都是图上的一块，图下面只放选中那一块的编辑。
    // 改的都存进这个项目那一层（host 的 条.js），自带的第一次存时整份拷过来。带代码的几条，时刻、停不停由代码定，只改字。
    const 工具字 = () => ({ bash: 译("跑命令"), open_node: 译("开新一块"), write: 译("写文件"), edit: 译("改文件"), state: 译("改状态") });
    const 是段 = 项 => (项.插.钩们 || []).some(钩 => 钩.时机 === "tactic");
    const 段时 = 项 => (项.插.钩们 || []).find(钩 => 钩.时机 === "tactic")?.什么时候 || "";
    /** 一个钩子的时刻键（工具、词按名字分）：和 host 条.js 的 时刻键 一样。 */
    const 格键 = 钩 => 钩.插法 === "mount" ? "mount"
      : 钩.时机 === "on-tool" ? `tool:${(钩.工具们 || []).join(",")}${钩.之后 ? ":after" : ""}`
      : 钩.时机 === "on-content" ? `content:${(钩.词们 || []).join(",")}`
      : 钩.时机;
    /** 时刻落在图上哪一处：开头（压缩以后算重新开头）、结尾，别的都在每一轮里。 */
    const 处Of = 键 => 键 === "start" || 键 === "after-compaction" ? "start" : "round";
    /** 「轮中」一格里有好几个时刻；节点前、轮后各只有一个，点开的那一格就说明了时刻（11-24 用户：「把在那个时刻去掉，因为用户点开的位置就有这个信息了」）。 */
    const 轮中时刻 = ["step", "tool:bash", "tool:open_node", "tool:write,edit"];
    const 在轮中 = 键 => !["start", "after-compaction", "turn-end", "finish", "tactic"].includes(键);
    /** 一处、一个时刻给人看的名字和一句解释。 */
    function 格名(键) {
      if (键 === "start") return [译("节点开工时"), 译("节点开工的时候")];
      if (键 === "tactic") return ["Tactic", 译("只有一条 Tactic，每一轮都做它；两条以上，每一轮由选择机挑一条")];
      if (键 === "turn-start") return [译("每一轮开头"), 译("每次被叫醒")];
      if (键 === "step") return [译("每一步"), 译("每做一步之前")];
      if (键 === "turn-end") return [译("这一轮停下前"), 译("一轮做完、要停下的时候")];
      if (键 === "after-compaction") return [译("压缩以后"), 译("上下文被压缩以后，重新开头")];
      if (键 === "mount") return [译("放在手边"), 译("当成技能放在旁边，它要用时自己取")];
      if (键 === "switch") return [译("开关"), 译("不挂在哪个时刻，装上就算开着")];
      if (键.startsWith("tool:")) {
        const [, 们, 后] = 键.split(":"), 名 = 们.split(",").map(t => 工具字()[t] || t).join("、");
        return 后 ? [译("{tool}以后", { tool: 名 }), 译("{tool}以后", { tool: 名 })] : [译("{tool}前", { tool: 名 }), 译("要{tool}之前", { tool: 名 })];
      }
      if (键.startsWith("content:")) {
        const 词 = 键.slice(8).split(",").map(w => `「${w}」`).join("");
        return [译("说到{words}时", { words: 词 }), 译("这一轮进来的话里有{words}", { words: 词 })];
      }
      return [键, ""];
    }
    /** 这一块的插槽图：开头、每一轮、结尾三处各插着的、还能插的（现成的、没装上的）；中间的页插着的、还能加的（哪种节点都能装）。 */
    function 插槽图(value, 节) {
      const 目录 = new Map(value.目录.map(插 => [插.名, 插]));
      const 可用 = 插 => 插 && !插.底座 && !插.错们.length && (!插.适用 || 插.适用.includes(节.种类));
      const 收到 = 节.插件们.map(项 => ({ ...项, 插: 目录.get(项.plugin) })).filter(项 => 可用(项.插));
      // 这条线上说了不要的（删掉的）：图上不画（11-25 用户：「不要这个残留，直接删掉」），只在那一处 ＋ 的「用现成的」里列着，选了就放回来。
      const 不要 = (节.不要们 || []).map(项 => ({ ...项, 插: 目录.get(项.plugin), 不要: true })).filter(项 => 可用(项.插));
      const 插着 = 收到;
      // 11-16 起目录里有框架的块（名＝编号）和架子上的（名＝架子:插件名）；能插的从架子拿，已经有同名的不再列。
      const 有名 = new Set([...收到, ...不要].map(项 => 项.插.原名 || 项.插.名));
      const 能插 = [...value.目录.filter(插 => String(插.名).startsWith("架子:") && 可用(插) && !有名.has(插.原名)).map(插 => ({ plugin: 插.名, 插 })), ...不要];
      const 处们 = { start: { 插着: [], 能插: [] }, round: { 插着: [], 能插: [] } };
      const 摆 = (项, 边) => {
        if (是段(项)) return;
        const 钩们 = (项.插.钩们 || []).filter(钩 => 钩.时机 !== "tactic");
        if (!钩们.length) { 处们.round[边].push({ ...项, 钩: null }); return; }
        const 放过 = new Set();
        for (const 钩 of 钩们) { const 处 = 处Of(格键(钩)); if (!放过.has(处)) { 放过.add(处); 处们[处][边].push({ ...项, 钩 }); } }
      };
      插着.forEach(项 => 摆(项, "插着"));
      能插.forEach(项 => 摆(项, "能插"));
      return { 处们, 段们: 收到.filter(是段), 不要段们: [], 能加段: 能插.filter(是段) };
    }
    /** 装在哪一处：调设置从那一处（装在谁身上管谁和它下面）。 */
    const 装处 = (来自, 节) => 是专家层(节.编号) && 来自 === `专家 ${节.编号.slice(7)}` ? 节.编号 : 来自 === 节.编号 ? `node:${节.编号}` : 来自 === "整个项目" ? "project"
      : /^所有 /.test(来自) ? `kind:${来自.slice(3)}` : /^专家 /.test(来自) ? `master:${来自.slice(3)}` : `node:${来自}`;
    // ── 逐层（11-18 用户：保存、删掉都能选层；看的时候每块是哪一层的要一眼分得清，挑的样稿甲；11-24 改成逐层查找，host 框架.js 开头）──
    // 一条线从远到近：builtin 自带（只读）、everywhere 所有项目、project 本项目；类型三层（builtin-kind:、everywhere-kind:、kind:）；
    // 专家两层（builtin-master: 自带、master: 用户那层）；node:编号 只这个节点。同一块几层里可以各有一份，节点收到最近的一份。
    const 层前缀们 = [["builtin-kind:", "自带", "类型"], ["everywhere-kind:", "用户", "类型"], ["kind:", "项目", "类型"],
      ["builtin-master:", "自带", "专家"], ["master:", "用户", "专家"], ["node:", "项目", "节点"]];
    /** 拆开一层：{ 源: 自带|用户|项目, 底: 所有|类型|专家|节点, 名 }。节点卡的编号（N1）也当「节点」那一层认。 */
    const 拆层 = 层 => {
      const s = String(层 || "");
      if (s === "builtin") return { 源: "自带", 底: "所有", 名: "" };
      if (s === "everywhere") return { 源: "用户", 底: "所有", 名: "" };
      if (s === "project") return { 源: "项目", 底: "所有", 名: "" };
      const 前 = 层前缀们.find(([p]) => s.startsWith(p));
      return 前 ? { 源: 前[1], 底: 前[2], 名: s.slice(前[0].length) } : { 源: "项目", 底: "节点", 名: s };
    };
    const 是只读 = 层 => 拆层(层).源 === "自带";
    const 是专家层 = 层 => 拆层(层).底 === "专家";
    const 是类型层 = 层 => 拆层(层).底 === "类型";
    // 11-24 用户：「本节点，本项目，所有项目」——保存、删掉的框只列这三档（专家节点多一档专家那层）；「这一类」不再列（这块原来就住在那一层的照旧列出来，好就地存）。
    const 所有项目 = "everywhere";
    // 后台给每个节点它的线（线Of，host 框架.js）；没给照最简单的。
    const 线Of = 节 => Array.isArray(节.线) && 节.线.length ? 节.线 : ["builtin", "everywhere", "project", `node:${节.编号}`];
    const 类名 = 层 => { const 名 = 拆层(层).名; return 种类名[名] || 名; };
    // 只有一个的那一种（Chief of Staff）：没有"这一类"和"只这个节点"之分，只有两层——全部节点、它自己（11-19 用户：「cos 没有存到同一种的选项，只有这个和全部」）。
    // 它自己那一层存在 kind:chief（模板里它的块本来就在那儿，存预设也带得走）；以前存成 node:0 的也算它自己的。
    const 独一 = 节 => !!节 && 节.种类 === "chief";
    const 独标 = { chief: "CoS" };
    /** 给人看的叫法：Chief of Staff 叫名字，别的叫编号。 */
    const 称Of = 节 => 专家页(节) ? 译("专家「{n}」", { n: 节.编号.slice(7) }) : 独一(节) ? (种类名[节.种类] || 节.编号) : 节.编号;
    /** 写到哪一层：用户能写的照旧；自带的只读，换成用户那层对应的（自带→所有项目、自带·某类→所有项目·某类、专家自带→这位专家）。 */
    const 写处 = 层 => !是只读(层) ? 层 : 层 === "builtin" ? 所有项目 : 层.replace(/^builtin-master:/, "master:").replace(/^builtin-kind:/, "everywhere-kind:");
    /** 这一层是不是这个节点自己的那一层。 */
    // 11-24：点「dsh 自带」这类虚块时没传节点，以前读 节.编号 就整页崩（专家页「高级」里点它白屏）。
    const 自己层 = (层, 节) => 层.startsWith("node:") || 层 === 节?.编号 || (独一(节) && 层 === `kind:${节.种类}`);
    /** 保存、删掉、图例里列出来的层，从远到近。`在`：这一块现在住的那一层（Chief of Staff 以前存成 node:0 的，就地认）。 */
    const 列层Of = (节, 在) => 独一(节) ? ["project", 在 && 在.startsWith("node:") ? 在 : `kind:${节.种类}`] : 线Of(节);
    /** 这一页是不是专家自己那一层（不是某个项目里的节点）。 */
    function 专家页(节) { return String(节?.编号 || "").startsWith("master:"); }
    /** 一层给人看的名字：自带、所有项目、本项目、所有 Worker、专家「plan」、只 N3；Chief of Staff 自己那层是「只 Chief of Staff」。 */
    const 层字 = (层, 节) => {
      if (独一(节) && 自己层(层, 节)) return 译("只 {n}", { n: 称Of(节) });
      const { 源, 底, 名 } = 拆层(层);
      if (底 === "所有") return 源 === "自带" ? 译("自带") : 源 === "用户" ? 译("所有项目") : 译("本项目");
      if (底 === "类型") return 源 === "自带" ? 译("自带 · 所有 {kind}", { kind: 类名(层) }) : 源 === "用户" ? 译("所有项目 · 所有 {kind}", { kind: 类名(层) }) : 译("所有 {kind}", { kind: 类名(层) });
      if (底 === "专家") return 源 === "自带" ? 译("专家「{n}」自带", { n: 名 }) : 译("专家「{n}」", { n: 名 });
      return 译("只 {n}", { n: 名 });
    };
    /** 角标上的字：自带 sys、所有项目 all、本项目 prj、这一类 ro、专家 ex、只这个节点写它的编号（Chief of Staff 写 CoS）。 */
    const 层标 = (层, 节) => { if (独一(节) && 自己层(层, 节)) return 独标[节.种类] || 节.编号;
      const { 源, 底, 名 } = 拆层(层);
      return 源 === "自带" ? "sys" : 源 === "用户" ? (底 === "专家" ? "ex" : "all") : 底 === "所有" ? "prj" : 底 === "类型" ? "ro" : 名; };
    const 层类 = (层, 节) => 自己层(层, 节) ? "t-node" : 是只读(层) || 拆层(层).底 === "所有" ? "t-sys" : "t-ro";
    const 层签 = (层, 节) => h("i", { className: "bpp-lv " + 层类(层, 节) }, 层标(层, 节));
    const 无 = 文 => h("p", { className: "bpp-none" }, 文);
    const 字名 = (字们, 字) => 字们.length > 1 ? 字.文件.replace(/\.md$/, "") : 译("放什么");
    const 框 = (名, 内) => h("label", { className: "bpp-seg-f" }, h("span", null, 名), 内);
    const 选框 = (值, 设, 们) => h("select", { value: 值, onChange: e => 设(e.target.value) }, 们.map(([v, 名]) => h("option", { key: v, value: v }, 名)));

    /**
     * 一条的编辑（新写一条也用它）：标题、时刻（页是"什么时候挑它"）、放什么。带代码的时刻只读。（"停不停"段二随关卡撤了。）
     * 11-18 保存分层（用户：「任何一条保存的时候，可以选择仅限此节点／仅限此类节点／全部节点」），删掉也分层（这一块住到哪一层，就列到哪一层）。
     * 11-19 用户：「就一个小的保存按钮，点击之后弹出一个框，选择存成那种形式」——下面只留一个小的「保存」，点了在它上面弹一个框，一层一行，
     * 没有默认的那一个，每行写着点了谁会变；「删掉」也弹同一个框。Chief of Staff 只有两行：它自己、全部节点。
     */
    function 条编辑({ value, 节, 项, 新, 忙, 存, 拿走, 收 }) {
      const 钩 = 项 ? (项.钩 || 项.插.钩们[0]) : null;
      const 程序 = !!项?.插.程序, 段 = 新 ? 新.时刻 === "tactic" : 是段(项);
      const 能挪 = !新 && !程序 && (项.插.钩们 || []).length === 1;
      /** 这一块现在住的那一份（新写的没有）。 */
      const 在 = 新 ? null : (项.范围 || 装处(项.来自, 节));
      // 每一块只有一份，改就是全改（11-24 用户：「是不是应该不要那么多版本，就是只有一个版本，改就是全改」「改吧，就一个保存键，没有那么多」）：
      // 保存、删掉都作用在它住的那一份；自带的只读，存成用户那层对应的一份（自带原文留着，还原用）。
      // 新写一条：专家（专家页、专家节点）放这位专家那层，别的放所有项目。
      const 原地 = 新 ? (节.大师 ? `master:${节.大师}` : 所有项目) : 写处(在);
      const 原 = 新 ? { 题: "", 时刻: 新.时刻, 什么时候: "", 字们: { "放什么.md": "" } }
        : { 题: 项.插.标题, 时刻: 格键(钩), 什么时候: 段时(项),
          字们: Object.fromEntries((项.插.字们 || []).map(字 => [字.文件, 字.文.replace(/\s+$/, "")])) };
      const [稿, set稿] = React.useState(原);
      const 设 = 键 => v => set稿({ ...稿, [键]: v });
      const 改过 = JSON.stringify(稿) !== JSON.stringify(原);
      const 字们 = 新 ? [{ 文件: "放什么.md" }] : (项.插.字们 || []);
      const 缺字 = 字们.length && !Object.values(稿.字们).some(文 => String(文).trim());
      const 齐 = 稿.题.trim() && !缺字 && !忙;
      // 只在「轮中」那一格里选是哪一刻；别的格点开的位置就是时刻，不再问。
      const 时刻名们 = (新 ? 新.可选 : 能挪 && 在轮中(原.时刻) ? [...new Set([...轮中时刻, 原.时刻])] : [原.时刻]).map(键 => [键, 格名(键)[0]]);
      const 保存到 = 层 => () => {
        if (新) return 存({ 标题: 稿.题, 时刻: 稿.时刻, 什么时候: 稿.什么时候, 文字: 稿.字们["放什么.md"], 位置: 层 });
        const 动 = { 插件: 项.plugin, 编号: 节.编号, 到: 层 };
        if (稿.题 !== 原.题) 动.标题 = 稿.题;
        const 改字 = Object.fromEntries(Object.entries(稿.字们).filter(([文件, 文]) => 文 !== 原.字们[文件]));
        if (Object.keys(改字).length) 动.字们 = 改字;
        if (能挪 && 稿.时刻 !== 原.时刻) 动.时刻 = 稿.时刻;
        if (段 && 稿.什么时候 !== 原.什么时候) 动.什么时候 = 稿.什么时候;
        return 存(动);
      };
      const 时刻栏 = 段
        ? 框(译("什么时候挑它"), h("textarea", { rows: 3, value: 稿.什么时候, placeholder: 译("空着就拿下面那段的开头当说明"), onChange: e => 设("什么时候")(e.target.value) }))
        : 时刻名们.length > 1 ? 框(译("轮中哪一刻"), 选框(稿.时刻, 设("时刻"), 时刻名们))
        : null;
      return h("div", { className: "bpp-seg-edit" },
        框(译("标题"), h("input", { type: "text", value: 稿.题, onChange: e => 设("题")(e.target.value) })),
        时刻栏,
        字们.map(字 => 框(字名(字们, 字), h("textarea", { key: 字.文件, rows: 段 ? 24 : 10, className: "is-body", value: 稿.字们[字.文件] ?? "",
          onChange: e => set稿({ ...稿, 字们: { ...稿.字们, [字.文件]: e.target.value } }) }))),
        !新 && 改过 && 是只读(在) ? h("p", { className: "bpp-note" }, 译("这一份是自带的。保存后用到它的节点都用你改的这一份；自带的原文留着，能还原。")) : null,
        h("div", { className: "bpp-seg-act" },
          h("button", { type: "button", className: "bpp-button is-primary", disabled: !齐 || !(新 || 改过), onClick: 保存到(原地) }, 译("保存")),
          改过 && !新 ? h("button", { type: "button", className: "bpp-link", onClick: () => set稿(原) }, 译("不改了")) : null,
          h("span", { className: "bpp-seg-del" }, 新 ? h("button", { type: "button", className: "bpp-link", onClick: 收 }, 译("不写了"))
            : h("button", { type: "button", className: "bpp-link", disabled: 忙, onClick: () => 拿走(原地) }, 译("删掉")))));
    }

    /** 这一份盖住了上面一层的：说一句，能看上面那一份（只读）、能还原（不要自己这一份，用回上面的）。 */
    function 盖注({ 节, 项, 上, 忙, 还原 }) {
      const [看, set看] = React.useState(false);
      const 上层 = 层字(项.盖范围, 节), 自层 = 层字(项.范围, 节);
      const 上字 = (上?.字们 || []).map(字 => 字.文).join("\n\n").trim();
      return h("div", { className: "bpp-over" },
        h("p", { className: "bpp-note" }, 译("它盖住了「{up}」的那一份，{n} 收到的是这一份。", { up: 上层, n: 称Of(节) }), " ",
          上字 ? h("button", { type: "button", className: "bpp-link", onClick: () => set看(!看) }, 看 ? 译("收起那一份") : 译("看「{up}」那一份", { up: 上层 })) : null, "　",
          h("button", { type: "button", className: "bpp-link", disabled: 忙, onClick: 还原 }, 译("还原（不要「{own}」这一份，用回「{up}」的）", { own: 自层, up: 上层 }))),
        看 && 上字 ? h("div", { className: "bpp-live" }, h("span", null, 译("「{up}」的那一份（只能看）", { up: 上层 })), h("pre", null, 上字)) : null);
    }

    /** 程序现拼的块、系统自带的块：这个节点此刻实际收到的那段字（只读；studio 平台入口.js 的 块现在的字）。 */
    /** 「开场」那一块的字（开场.md 里开场、开工、继续三段，所有节点共用一份；{…} 开工时由程序填）。11-24 用户：「开场也要能改」。 */
    function 开场编辑() {
      const [段们, set段们] = React.useState(null), [话, set话] = React.useState(""), [忙, set忙] = React.useState(false);
      React.useEffect(() => { let 活 = true;
        fetch(`${接口}?开场字=1`, { credentials: "same-origin", cache: "no-store" }).then(r => r.json())
          .then(d => { if (活) d?.ok ? set段们(d.value) : set话(d?.message || 译("读不到")); }, e => { if (活) set话(e.message); });
        return () => { 活 = false; }; }, []);
      const 存 = async () => { set忙(true); set话("");
        try { const d = await fetch(接口, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ 动作: "改开场", 段们 }) }).then(r => r.json());
          if (!d?.ok) throw new Error(d?.message || 译("操作失败")); set段们(d.value); set话(译("存好了，下一个开工的节点就用新的。")); }
        catch (e) { set话(e.message); } finally { set忙(false); } };
      if (!段们) return 话 ? h("p", { className: "bpp-error" }, 话) : h("p", { className: "bpp-none" }, 译("正在读取…"));
      const 格 = (名, 说) => h("label", { key: 名, className: "bpp-seg-f" }, h("span", null, 说),
        h("textarea", { className: "is-body is-short", value: 段们[名], onChange: e => set段们({ ...段们, [名]: e.target.value }) }));
      return h("div", { className: "bpp-open-edit" },
        h("p", { className: "bpp-note" }, 译("所有节点共用这一份；{名字} 这类到开工时由程序填。")),
        格("开场", 译("开场")), 格("开工", 译("第一次开工，接在后面")), 格("继续", 译("停过再开始，接在后面")),
        h("div", { className: "bpp-seg-act" }, h("button", { type: "button", className: "bpp-button is-primary", disabled: 忙, onClick: () => void 存() }, 忙 ? 译("保存中…") : 译("保存")),
          话 ? h("span", { className: "bpp-note" }, 话) : null));
    }

    /** 项目里专家节点的「专家」那一块：直接改这位专家的岗位页（11-24 用户：「改不了 prompt 啊，没有光标怎么回事」）。改就是全改：所有用它的节点都变。 */
    function 岗位编辑({ 名 }) {
      const [卡, set卡] = React.useState(null), [话, set话] = React.useState(""), [忙, set忙] = React.useState(false);
      React.useEffect(() => { let 活 = true;
        fetch("/studio/api/masters", { credentials: "same-origin", cache: "no-store" }).then(r => r.json())
          .then(d => { if (!活) return; const 大 = (d?.value?.大师们 || []).find(x => x.名 === 名); 大 ? set卡(大) : set话(d?.message || 译("找不到专家「{n}」", { n: 名 })); }, e => { if (活) set话(e.message); });
        return () => { 活 = false; }; }, [名]);
      const 存 = async () => { set忙(true); set话("");
        try { const d = await fetch("/studio/api/masters", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ 动作: "存", 原名: 卡.名, 名: 卡.名, 一句: 卡.一句, 技能们: 卡.技能们, 岗位页: 卡.岗位页 }) }).then(r => r.json());
          if (!d?.ok) throw new Error(d?.message || 译("操作失败")); set卡(d.value.大师); set话(译("存好了，用这位专家的节点下次开工就用新的。")); }
        catch (e) { set话(e.message); } finally { set忙(false); } };
      if (!卡) return 话 ? h("p", { className: "bpp-error" }, 话) : h("p", { className: "bpp-none" }, 译("正在读取…"));
      return h("div", { className: "bpp-open-edit" },
        h("label", { className: "bpp-seg-f" }, h("span", null, 译("专家「{n}」的岗位页（所有用它的节点共用这一份）", { n: 名 })),
          h("textarea", { className: "is-body is-short", value: 卡.岗位页, onChange: e => set卡({ ...卡, 岗位页: e.target.value }) })),
        h("div", { className: "bpp-seg-act" }, h("button", { type: "button", className: "bpp-button is-primary", disabled: 忙, onClick: () => void 存() }, 忙 ? 译("保存中…") : 译("保存")),
          话 ? h("span", { className: "bpp-note" }, 话) : null));
    }

    function 现在的字({ 项目, 编号, 块 }) {
      const [文, set文] = React.useState(null), [错, set错] = React.useState("");
      React.useEffect(() => {
        let 活 = true;
        fetch(`${接口}?session=${encodeURIComponent(项目)}&看=${encodeURIComponent(编号)}&块=${encodeURIComponent(块)}`, { credentials: "same-origin", cache: "no-store" })
          .then(r => r.json()).then(d => { if (!活) return; if (d?.ok) set文(String(d.value?.文 ?? "")); else set错(d?.message || 译("读不到")); }, e => { if (活) set错(e.message); });
        return () => { 活 = false; };
      }, [项目, 编号, 块]);
      return h("div", { className: "bpp-live" }, h("span", null, 译("这个节点现在收到的（程序现拼，只能看）")),
        错 ? h("p", { className: "bpp-error" }, 错) : 文 === null ? h("p", { className: "bpp-none" }, 译("正在读取…")) : h("pre", null, 文));
    }

    /**
     * 插槽页。给 `大师`（11-23 用户：「修改专家和新建专家……高级 tab 完整的插槽界面，所有插槽都能修改」）就是那位专家自己那一层：
     * 读写 `/studio/api/platform?大师=`，不带项目；只有「只这位专家」一层，没有"这个节点现在收到的"。
     */
    // 岗位：专家页传进来的这位专家的岗位页（字、带的技能、改、存），「专家」那一块点开就是它（11-24 用户：「这个插槽不应该是专家，而是节点的专家类型的名字」「为什么不显示」）。
    function 插槽页({ node, active, 大师 = null, 岗位 = null }) {
      const session = 会话Of(node);
      const 目标 = 大师 != null ? { 大师 } : 项目Of(node);
      const [value, 错, 改, 忙] = use平台(目标, active);
      const [选们, set选们] = React.useState({});
      if (!目标) return h("div", { className: "bpp-page" }, 空(译("先在图纸上点一个节点")));
      if (!value) return h("div", { className: "bpp-page" }, 错条(错) || 空(译("正在读取…")));
      const 节 = 大师 != null ? value.节点们?.[0] : value.节点们.find(n => String(n.编号) === String(node?.id)) || (session ? value.节点们.find(n => n.会话 === session) : null);
      if (!节) return h("div", { className: "bpp-page" }, 空(译("这个会话不是 Blueprint 的节点")));
      if (!value.目录.every(插 => Array.isArray(插.钩们) && Array.isArray(插.字们))) return h("div", { className: "bpp-page" }, 头(节), 错条(译("插槽页换了新样子，后端还是旧的：重起 Blueprint 后再打开")));
      const 图 = 插槽图(value, 节);

      // ── 四个位置（11-16 用户认的样稿乙，段二撤了节点后）：节点前 › 一轮（浅灰底：轮前 · 轮中 · 轮后 三块白卡）──
      // 插着的每一条是它那个位置里的一块（最多四个字，全名在编辑里）；各列的块按高度居中，对齐到同一条中线。
      // 轮前是伞：选择机下面一个点，分线连到每一页，最后一根虚线连 ＋。选中的一块墨底白字。
      // 点一块，图下面就是它的编辑；点 ＋，图下面是新写一块（也能从现成的里选）。
      const 刻Of = 项 => 项.钩 ? 格键(项.钩) : "switch";
      // 还挂在「交出去前」的旧块（节点后段二撤了）算轮后，不丢。
      const 位Of = 项 => { const 刻 = 刻Of(项); return 刻 === "start" || 刻 === "after-compaction" ? "before" : 刻 === "turn-end" || 刻 === "finish" ? "after" : "mid"; };
      const 位们 = { before: [], mid: [], after: [] }, 现成 = { before: [], mid: [], after: [] };
      // 一块只放一处：节点前的块（意义、记忆）下一轮开头补的那一句也归它自己，不在轮中再出现一次。
      const 放过 = new Set(), 现成过 = new Set();
      for (const 处 of ["start", "round"]) {
        图.处们[处].插着.forEach(项 => { if (!放过.has(项.plugin)) { 放过.add(项.plugin); 位们[位Of(项)].push(项); } });
        图.处们[处].能插.forEach(项 => { if (!现成过.has(项.plugin)) { 现成过.add(项.plugin); 现成[位Of(项)].push(项); } });
      }
      // 节点前的块照各自的 order 排（和程序拼开场的先后一样）。
      const 序Of = 项 => (项.插.钩们 || []).find(钩 => 钩.时机 === "start")?.顺序 ?? 100;
      位们.before.sort((a, b) => 序Of(a) - 序Of(b));
      const 位名 = { before: 译("节点前"), mid: 译("轮中"), after: 译("轮后"), page: 译("轮前") };
      const 新时刻 = { before: ["start"], mid: 轮中时刻, after: ["turn-end"], page: ["tactic"] };
      const 键Of = 项 => (项.不要 ? "off:" : 是段(项) ? "page:" : "item:") + 项.plugin;
      const 键们 = new Set(["new:before", "new:mid", "new:after", "new:page", "virt:@dsh", "virt:@selector", "virt:@open", "virt:@events",
        ...Object.values(位们).flat().map(键Of), ...图.段们.map(键Of), ...图.不要段们.map(键Of)]);
      const 选 = 键们.has(选们[节.编号]) ? 选们[节.编号] : null;
      const 选上 = 键 => set选们({ ...选们, [节.编号]: 选 === 键 ? null : 键 });
      /** 从哪一层拿走（只这个节点不要、这一类都不要、全部节点都不要）：host 框架.js 的 从层拿走。 */
      const 专 = 专家页(节);
      const 拿走 = 项 => async 层 => { if (await 改(专 ? { 动作: "拿走", 插件: 项.plugin, 层 } : { 动作: "拿走", 编号: 节.编号, 插件: 项.plugin, 层 })) set选们({ ...选们, [节.编号]: null }); };
      /** 还原：不要自己这一份，用回上面那一份；选中跟到上面那一份。 */
      const 还原 = async 项 => { if (await 改({ 动作: "卸", 插件: 项.plugin })) set选们({ ...选们, [节.编号]: (是段(项) ? "page:" : "item:") + 项.盖号 }); };
      /** 放回来：拿掉那一层的「不要」，选中跟到放回来的那一块。 */
      const 放回 = async 项 => { if (await 改({ 动作: "放回", 插件: 项.plugin, 层: 项.在范围 })) set选们({ ...选们, [节.编号]: (是段(项) ? "page:" : "item:") + 项.plugin }); };
      const 插上 = async 项 => { if (项.不要) return 放回(项); const v = await 改(专 ? { 动作: "装", 插件: 项.plugin } : { 动作: "装", 位置: `node:${节.编号}`, 插件: 项.plugin }); if (v?.结果?.插件) set选们({ ...选们, [节.编号]: (是段(项) ? "page:" : "item:") + v.结果.插件 }); };
      /** 存一块：存到别的一层、时刻变了，块会落到框架里别的文件夹、换编号，选中跟过去。 */
      const 存条 = (项, 前缀) => async 动 => { const v = await 改({ 动作: "改条", ...动 }); if (v?.结果?.插件 && v.结果.插件 !== 项.plugin) set选们({ ...选们, [节.编号]: 前缀 + v.结果.插件 }); return v; };
      const 新写 = async 写 => {
        const v = await 改(专 ? { 动作: "新条", ...写 } : { 动作: "新条", 编号: 节.编号, ...写 });
        if (v?.结果?.插件) set选们({ ...选们, [节.编号]: (写.时刻 === "tactic" ? "page:" : "item:") + v.结果.插件 });
      };
      // 最多四个字宽：汉字算一个，字母、空格算半个。
      const 四字 = 文 => { let 宽 = 0, 出 = ""; for (const 字 of String(文 || "")) { 宽 += /[\u0000-ÿ]/.test(字) ? 0.5 : 1; if (宽 > 4) break; 出 += 字; } return 出; };
      // 角标（11-18 用户挑的样稿甲）：三层都有——全部节点 sys（灰框）、这一类 ro（黑框）、只这个节点写它的编号（黑底）；远的淡、近的重。
      // 自己这一份盖住了上面一层的：块后面露出一道边。这条线上说了不要的：划掉，还在原来的位置，点开能放回来。
      const 层Of = 项 => 项.范围 || 装处(项.来自, 节);
      const 谁 = 层 => 自己层(层, 节) ? 称Of(节) : 层字(层, 节);
      /** 程序现拼的块（带代码、自己没有一份字）：虚线，点开看这个节点此刻收到的那段。 */
      const 现拼 = 项 => !!项.插.程序 && !(项.插.字们 || []).length;
      const 块 = (键, 名, 释, 层, 虚, 态) => h("button", { key: 键, type: "button",
          className: "bpp-b5" + (虚 ? " is-live" : "") + (态 === "盖" ? " is-over" : 态 === "不要" ? " is-off" : ""),
          "aria-pressed": 选 === 键, title: [名, 层 ? 层字(层, 节) : "", 释].filter(Boolean).join(" · "), onClick: () => 选上(键) },
        四字(名), 层 ? h("i", { className: "bpp-tag " + 层类(层, 节) }, 层标(层, 节)) : null);
      const 加 = 键 => h("button", { key: 键, type: "button", className: "bpp-b5 is-add", "aria-pressed": 选 === 键, title: 译("在这里加一块"), onClick: () => 选上(键) }, "＋");
      // 「专家」那一块叫这个节点的专家名（专家页叫这位专家）。
      const 块名 = 项 => 项.插.原名 === "experts" && 节.大师 ? 节.大师 : 项.插.标题;
      // 右上角的小删除键（11-25 用户：「所有可以用户修改的插入页，右上角都有一个小删除按键，点击询问一下是否删除，然后删掉」）：
      // 和编辑里那个「删掉」是同一件事——删它住的那一份（自带的记成所有项目那层不要）。只读的虚块、划掉的、专家那块（改的是岗位页）不带。
      const 能删 = 项 => !项.不要 && !(项.插.原名 === "experts" && (节.大师 || 专));
      const 删键 = 项 => h("button", { type: "button", className: "bpp-b5-del", disabled: 忙, title: 译("删掉"), "aria-label": 译("删掉「{name}」", { name: 块名(项) }),
        onClick: () => { const 处 = 写处(层Of(项));
          if (window.confirm(译("删掉「{name}」？删的是「{where}」那一份，用到它的节点都不再收到这一块。", { name: 块名(项), where: 谁(处) }))) void 拿走(项)(处); } }, "×");
      const 条块 = 项 => 项.不要
        ? 块(键Of(项), 项.插.标题, 译("{who} 不要这一块，点开能放回来", { who: 谁(项.在范围) }), 层Of(项), false, "不要")
        : h("span", { key: 键Of(项), className: "bpp-b5w" },
          块(键Of(项), 块名(项), [项.盖号 ? 译("盖住了「{up}」的那一份", { up: 层字(项.盖范围, 节) }) : "", 是段(项) ? 段时(项) : 项.插.一句].filter(Boolean).join(" · "),
            层Of(项), !是段(项) && 现拼(项), 项.盖号 ? "盖" : null),
          能删(项) ? 删键(项) : null);
      const 卡 = (位, 说, 内) => h("div", { key: 位, className: "bpp-c5" }, h("div", { className: "bpp-c5-l" }, 说), h("div", { className: "bpp-c5-b" }, 内));
      const 页数 = 图.段们.length;
      const 伞 = h("div", { className: "bpp-umb" },
        h("button", { type: "button", className: "bpp-umb-top", "aria-pressed": 选 === "virt:@selector", title: 页数 >= 2 ? 译("每一轮由选择机挑一条 Tactic；点开看它问的话") : 译("只有一条 Tactic，就每一轮都放它"), onClick: () => 选上("virt:@selector") },
          页数 >= 2 ? 译("选择机") : 页数 ? 译("每轮都放") : 译("还没有"), h("i", { className: "bpp-tag t-sys" }, "sys")),
        h("div", { className: "bpp-umb-list" }, [...图.段们, ...图.不要段们].map(条块), 加("new:page")));
      const 图块 = h("div", { className: "bpp-map5" },
        h("div", { className: "bpp-side5" }, h("div", { className: "bpp-h5" }, 译("节点前")), 卡("before", 译("开工时"), [块("virt:@dsh", "dsh 自带", 译("dsh 给它的系统提示、项目说明、工具和技能"), "project", true), 块("virt:@open", 译("开场"), 译("它是谁、在哪、分工表、它那份；第一句话前面那段"), "project", true), ...位们.before.map(条块), 加("new:before")])),
        h("span", { className: "bpp-to5", "aria-hidden": true }, "›"),
        h("div", { className: "bpp-round5" }, h("div", { className: "bpp-h5 is-round" }, 译("一轮"), h("i", null, " ↻ "), h("span", null, 译("每次叫醒走一遍"))),
          h("div", { className: "bpp-round5-b" },
            卡("page", 译("轮前 · 挑一块"), 伞),
            卡("mid", 译("轮中 · 到点"), [块("virt:@events", 译("插进来的话"), 译("结构变了、你回了它、派活给它……程序在这些时候插给它的话"), "project", true), ...位们.mid.map(条块), 加("new:mid")]),
            卡("after", 译("轮后 · 停前"), [...位们.after.map(条块), 加("new:after")]))));
      // 图下面一行图例：三层的角标、盖住上层的、不要的。
      const 图例 = h("div", { className: "bpp-leg" },
        // 图例只列常见的几层：类型那两层远处的（自带 · 所有 X、所有项目 · 所有 X）很少用到，不占地方。
        列层Of(节).filter(层 => !(是类型层(层) && 拆层(层).源 !== "项目")).map(层 => h("span", { key: 层 }, 层签(层, 节), 层字(层, 节))),
        h("span", { key: "over" }, h("i", { className: "bpp-leg-over", "aria-hidden": true }), 译("自己的一份，盖住了上层的")));

      // ── 图下面：选中那一块的编辑；没选就一句怎么用 ──
      const 全部 = [...Object.values(位们).flat(), ...图.段们, ...图.不要段们];
      const 项 = 选 && /^(item|page|off):/.test(选) ? 全部.find(x => 键Of(x) === 选) : null;
      const 新位 = 选 && 选.startsWith("new:") ? 选.slice(4) : null;
      const 位置句 = 项 => 是段(项) ? 译("一轮 › 轮前") : `${位Of(项) === "mid" || 位Of(项) === "after" ? 译("一轮 › ") : ""}${位名[位Of(项)]}`;
      /** 这一块是哪一层的：角标＋一句（盖着上层的叫"一份"）。 */
      const 层句 = 项 => [" · ", 层签(层Of(项), 节), " ", 项.盖号 ? 译("「{where}」的一份", { where: 层字(层Of(项), 节) }) : 译("「{where}」的一块", { where: 层字(层Of(项), 节) })];
      let 详 = null;
      if (选 && 选.startsWith("virt:")) {
        // 11-24 加了两块只读的：开场（节点前）、插进来的话（轮中）。字在 defaults/提示词/开场.md。
        const 虚名 = { "virt:@dsh": [译("dsh 自带"), 译("节点前 · 系统提示、项目说明、工具和技能")],
          "virt:@selector": [译("选择机"), 译("一轮 › 轮前 · 选择机：问的话和选中后接的那句")],
          "virt:@open": [译("开场"), 译("节点前 · 第一句话前面那段，此刻拼出来的样子（字在 defaults/提示词/开场.md）")],
          "virt:@events": [译("插进来的话"), 译("一轮 › 轮中 · 程序在这些时候插给它，{…} 到时候填（字在 defaults/提示词/开场.md）")] }[选];
        详 = [h("div", { key: "h", className: "bpp-detail-h" }, h("b", null, 虚名[0]),
            h("span", null, 虚名[1], " · ", 层签("project", 节), " ", 译("「{where}」的一块", { where: 层字("project", 节) }))),
          选 === "virt:@open" ? h(开场编辑, { key: "open-edit" }) : null,
          专 ? (选 === "virt:@open" ? null : h("p", { key: "n", className: "bpp-note" }, 译("这一块由程序在节点开工时现拼，专家这里改不了它的字；可以在项目的插槽页里看某个节点此刻收到的。")))
            : h(现在的字, { key: 选 + 节.编号, 项目: 项目Of(node), 编号: 节.编号, 块: 选.slice(5) })];
      } else if (项 && 项.不要) {
        详 = [h("div", { key: "h", className: "bpp-detail-h" }, h("b", { className: "is-off" }, 项.插.标题), h("span", null, 位置句(项), ...层句(项))),
          h("p", { key: "n", className: "bpp-note" }, 译("{who} 不要这一块，别的节点照常收到。", { who: 谁(项.在范围) })),
          h("div", { key: "a", className: "bpp-seg-act" }, h("button", { type: "button", className: "bpp-button", disabled: 忙, onClick: () => 放回(项) }, 译("放回来")))];
      } else if (项) {
        const 是页 = 是段(项);
        const 岗位块 = 专 && 岗位 && 项.插.原名 === "experts";
        const 项目岗位 = !专 && 节.大师 && 项.插.原名 === "experts";
        详 = [h("div", { key: "h", className: "bpp-detail-h" }, h("b", null, 块名(项)),
            h("span", null, 是页 ? (页数 >= 2 ? 译("一轮 › 轮前 · 选择机照「什么时候」挑") : 译("一轮 › 轮前 · 只有这一条 Tactic，每一轮都放它"))
              : `${位置句(项)} · ${格名(刻Of(项))[0]}`, ...层句(项))),
          项.盖号 ? h(盖注, { key: "over" + 项.plugin, 节, 项, 上: value.目录.find(插 => 插.名 === 项.盖号), 忙, 还原: () => 还原(项) }) : null,
          项.插.一句 && !是页 ? h("p", { key: "s", className: "bpp-note" }, 项.插.一句) : null,
          现拼(项) && !专 && !项目岗位 ? h(现在的字, { key: "live" + 项.plugin + 节.编号, 项目: 项目Of(node), 编号: 节.编号, 块: 项.plugin }) : null,
          岗位块 ? h("div", { key: "role", className: "bpp-seg-f" },
            h("span", null, 译("岗位页") + (岗位.技能们.length ? " · " + 译("另外带上这些技能的全文：{list}", { list: 岗位.技能们.join(" · ") }) : "")),
            h("textarea", { className: "is-body is-short", value: 岗位.文, onChange: e => 岗位.改(e.target.value) }),
            h("div", { className: "bpp-seg-act" }, h("button", { type: "button", className: "bpp-button is-primary", disabled: 岗位.忙, onClick: () => void 岗位.存() }, 岗位.忙 ? 译("保存中…") : 译("保存")))) :
          项目岗位 ? h(岗位编辑, { key: "role" + 节.大师, 名: 节.大师 }) :
          h(条编辑, { key: JSON.stringify([项.plugin, 项.插.标题, 项.来自, 项.插.钩们, 项.插.字们]), value, 节, 项, 忙, 拿走: 拿走(项), 存: 存条(项, 是页 ? "page:" : "item:") }),
          项.插.设置.length ? h("div", { key: "set", className: "bpp-settings" }, 项.插.设置.map(设 => h(设置框, { key: 设.键, 设, 值: 项.settings?.[设.键],
            改: v => 改(专 ? { 动作: "装", 插件: 项.plugin, 设置: { [设.键]: v } } : { 动作: "装", 位置: 层Of(项), 插件: 项.plugin, 设置: { [设.键]: v } }) }))) : null];
      } else if (新位) {
        const 们 = 新位 === "page" ? 图.能加段 : 现成[新位];
        详 = [h("div", { key: "h", className: "bpp-detail-h" }, h("b", null, 译("在{where}加一块", { where: 位名[新位] })),
            h("span", null, 新位 === "page" ? (页数 ? 译("两条以上，每一轮由选择机挑一条") : 译("只有一条时，每一轮都放它")) : 格名(新时刻[新位][0])[1])),
          们.length ? h("label", { key: "ready", className: "bpp-seg-f bpp-ready" }, h("span", null, 译("用现成的")),
            h("select", { value: "", disabled: 忙, onChange: e => { const x = 们.find(y => y.plugin === e.target.value); if (x) 插上(x); } },
              h("option", { value: "" }, 译("选一个，直接插上")), 们.map(x => h("option", { key: x.plugin, value: x.plugin }, x.插.标题)))) : null,
          h(条编辑, { key: "new:" + 新位 + 节.编号, value, 节, 新: { 时刻: 新时刻[新位][0], 可选: 新时刻[新位] }, 忙, 存: 新写, 收: () => set选们({ ...选们, [节.编号]: null }) })];
      }
      const 坏的 = value.目录.filter(插 => 插.错们.length);

      return h("div", { className: "bpp-page" },
        专 ? h("header", { className: "bpp-head" }, h("span", null, 称Of(节)), h("h2", null, 译("插槽")),
            h("p", { className: "bpp-note" }, 译("这里每一块都存在这位专家自己那一层，所有项目里它开出来的节点都收到；全部节点、所有专家那几层在项目的插槽页里改。")))
          : h("header", { className: "bpp-head" }, h("span", null, `${节点类型名(节)} · ${节.编号}`), h("h2", null, 译("插槽")),
          h("p", { className: "bpp-note" }, 译("图上每一块是插在这个节点上的一条，点它就能改、能删；点 ＋ 加一块。"))),
        错条(错),
        图块,
        图例,
        h("section", { className: "bpp-detail", "aria-live": "polite" }, 详 || 无(译("点图上的一块，在这里改它；点 ＋，在这里写新的。"))),
        坏的.length ? 段(译("用不了的插件"), null, h("ul", { className: "bpp-list" }, 坏的.map(插 => h("li", { key: 插.名 || 插.夹, className: "bpp-plugin is-broken" },
          h("div", { className: "bpp-plugin-text" }, h("strong", null, 插.名 || 译("（没有名字）")), h("span", null, 插.错们.join("；"))))))) : null);
    }

    // 左窗「大师」页（media 包）的「高级」页签借这一页画专家自己那一层：放在一个共用的地方，它拿得到就用（同一个 React）。
    const 共用 = globalThis.__blueprintShared || (globalThis.__blueprintShared = {});
    共用.专家插槽页 = props => h(插槽页, { ...props, active: props.active !== false, 大师: props.大师 });
    function apply(ctx) {
      for (const [key, Comp] of [["slots", 插槽页]]) {
        ctx.effect(() => ctx.slots.inject("blueprint.left.tab", () => ctx.slots.register({ name: "blueprint.left.tab", key }, Comp)), `${key} tab`);
      }
    }
    return { name: "@blueprint/platform", inject: ["slots"], apply };
  }
});

{ const tag = document.getElementById("blueprint-platform/page.css") ?? document.createElement("style"); tag.id = "blueprint-platform/page.css"; tag.textContent = ".bpp-page{flex:1;min-height:0;overflow:auto;background:#fff;padding:20px 20px 32px;font:13px/1.65 var(--bp-font-ui, system-ui, -apple-system, sans-serif);color:var(--bp-ink, #171717);container:bpp/inline-size}\n.bpp-page button:focus-visible{outline:2px solid #2F6FEB;outline-offset:1px}\n.bpp-head{margin-bottom:14px}.bpp-head>span{font:500 11px/1.4 var(--bp-font-mach, ui-monospace, monospace);letter-spacing:.04em;color:var(--bp-ink-3, #8a8a8a);text-transform:uppercase}\n.bpp-head h2{margin:4px 0 0;font:600 20px/1.35 var(--bp-font-ui, system-ui)}\n.bpp-head>.bpp-note{margin:4px 0 0}\n.bpp-section{margin-top:22px}.bpp-section>h3{margin:0 0 6px;font:600 14px/1.6 var(--bp-font-ui, system-ui)}\n.bpp-note{margin:0 0 10px;color:var(--bp-ink-2, #626262);font-size:12.5px}\n.bpp-empty{margin:0;padding:10px 12px;border:1px dashed var(--bp-line, #e6e6e6);color:var(--bp-ink-3, #8a8a8a);font-size:12.5px}\n.bpp-none{margin:0;color:var(--bp-ink-3, #8a8a8a);font-size:12.5px;line-height:1.65}\n.bpp-error{margin:8px 0;padding:8px 12px;border:1px solid #c9b4b4;background:#fbf6f6;color:#7a2e2e;font-size:12.5px}\n.bpp-list{list-style:none;margin:0;padding:0;border:1px solid var(--bp-line, #e6e6e6)}\n.bpp-list>li+li{border-top:1px solid var(--bp-line, #e6e6e6)}\n.bpp-plugin,.bpp-task,.bpp-socket{display:grid;grid-template-columns:auto 1fr auto;column-gap:10px;align-items:start;padding:10px 12px}\n.bpp-socket{grid-template-columns:1fr auto;align-items:center}\n.bpp-plugin.is-broken{grid-template-columns:1fr}\n.bpp-plugin-text{display:flex;flex-direction:column;min-width:0;gap:1px}\n.bpp-plugin-text strong{font-weight:600;display:flex;align-items:center;gap:6px;flex-wrap:wrap}\n.bpp-plugin-text span{color:var(--bp-ink-2, #626262)}.bpp-plugin-text small{color:var(--bp-ink-3, #8a8a8a);font-size:11.5px}\n.bpp-tag{font:500 10.5px/1.4 var(--bp-font-mach, ui-monospace, monospace);padding:0 5px;border:1px solid var(--bp-ink, #171717)}\n.bpp-tag.is-layer{border-color:var(--bp-line-strong, #bdbdbd);color:var(--bp-ink-2, #626262)}\n.bpp-button{height:28px;padding:0 10px;border:1px solid var(--bp-line-strong, #bdbdbd);background:#fff;color:var(--bp-ink, #171717);font:500 12px/1 var(--bp-font-ui, system-ui);border-radius:0;cursor:pointer;white-space:nowrap}\n.bpp-button:hover:not(:disabled){border-color:var(--bp-ink, #171717)}\n.bpp-button.is-primary{background:var(--bp-ink, #171717);border-color:var(--bp-ink, #171717);color:#fff}\n.bpp-button:disabled{opacity:.45;cursor:default}\n.bpp-settings{display:flex;flex-direction:column;gap:6px;margin-top:8px;padding-top:8px;border-top:1px dashed var(--bp-line, #e6e6e6)}\n.bpp-setting{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--bp-ink-2, #626262)}\n.bpp-setting.is-text{flex-direction:column;align-items:stretch;gap:3px}\n.bpp-setting input[type=text],.bpp-setting input[type=number],.bpp-form input,.bpp-form textarea,.bpp-socket select{border:1px solid var(--bp-line-strong, #bdbdbd);border-radius:0;padding:6px 8px;font:12.5px/1.5 var(--bp-font-ui, system-ui);color:var(--bp-ink, #171717);background:#fff;min-width:0}\n.bpp-socket select{height:30px;padding:0 8px;max-width:190px}\n.bpp-form select{height:30px;padding:0 8px;border:1px solid var(--bp-line-strong, #bdbdbd);border-radius:0;background:#fff;color:var(--bp-ink, #171717);font:12.5px/1.5 var(--bp-font-ui, system-ui);min-width:0}\n.bpp-form select:disabled{color:var(--bp-ink-3, #8a8a8a)}\n.bpp-form{display:flex;flex-direction:column;gap:6px}.bpp-form .bpp-button{align-self:flex-start;margin-top:2px}\n.bpp-task-id{font:500 11px/22px var(--bp-font-mach, ui-monospace, monospace);color:var(--bp-ink-3, #8a8a8a)}\n.bpp-task.is-done strong{color:var(--bp-ink-3, #8a8a8a);font-weight:500}\n.bpp-task-text{white-space:pre-wrap;word-break:break-word;color:var(--bp-ink, #171717) !important}\n@container bpp (max-width:360px){.bpp-plugin{grid-template-columns:auto 1fr}.bpp-plugin>.bpp-button{grid-column:2}}\n\n.bpp-map{margin-top:16px;border:1px solid var(--bp-line, #e6e6e6);padding:10px 10px 12px}\n.bpp-scope{font-size:11px;line-height:16px;color:var(--bp-ink-3, #8a8a8a);white-space:nowrap}\n.bpp-scope.is-own{color:var(--bp-ink, #171717)}\n.bpp-link{border:0;background:none;padding:0;font:11px/16px var(--bp-font-ui, system-ui);color:var(--bp-ink-2, #626262);cursor:pointer;text-decoration:underline;text-decoration-color:var(--bp-line-strong, #bdbdbd);text-underline-offset:3px;white-space:nowrap}\n.bpp-link:hover:not(:disabled){color:var(--bp-ink, #171717);text-decoration-color:var(--bp-ink, #171717)}\n.bpp-link:disabled{opacity:.45;cursor:default}\n@media (prefers-reduced-motion:no-preference){.bpp-button,.bpp-b5{transition:background-color .14s,border-color .14s,color .14s}}\n\n.bpp-seg-edit{display:flex;flex-direction:column;gap:9px}\n.bpp-seg-f{display:flex;flex-direction:column;gap:3px;min-width:0}\n.bpp-seg-f>span{font:11.5px/16px var(--bp-font-ui, system-ui);color:var(--bp-ink-3, #8a8a8a)}\n.bpp-seg-f input,.bpp-seg-f textarea{border:1px solid var(--bp-line-strong, #bdbdbd);border-radius:0;padding:6px 8px;font:12.5px/1.6 var(--bp-font-ui, system-ui);color:var(--bp-ink, #171717);background:#fff;min-width:0;resize:vertical}\n.bpp-seg-f input:focus,.bpp-seg-f textarea:focus{outline:none;border-color:var(--bp-ink, #171717)}\n.bpp-seg-f textarea.is-body{font:12px/1.65 var(--bp-font-mach, ui-monospace, monospace)}\n/* 11-24 用户：「把这个修改的输入框改成最大整页高，这样我好直接在这里修改」——正文框跟着字长高，最高到整页（窗口高减去上下的标题和按钮），再多在框里滚；最矮照原来十来行。 */\n.bpp-seg-f textarea.is-body{field-sizing:content;min-height:calc(10lh + 14px);max-height:calc(100dvh - 140px)}\n.bpp-seg-act{display:flex;align-items:center;gap:10px;flex-wrap:wrap}\n.bpp-seg-del{display:inline-flex;align-items:center;gap:8px;margin-left:auto}\n\n.bpp-row2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}\n.bpp-seg-f select{height:30px;border:1px solid var(--bp-line-strong, #bdbdbd);border-radius:0;padding:0 6px;font:12.5px/1.5 var(--bp-font-ui, system-ui);color:var(--bp-ink, #171717);background:#fff;min-width:0}\n.bpp-fixed{margin:0;padding:5px 0;font-size:12.5px;color:var(--bp-ink-2, #626262)}.bpp-fixed em{font-style:normal;color:var(--bp-ink-3, #8a8a8a);margin-left:4px}\n\n.bpp-scope.is-when{color:var(--bp-ink-2, #626262);border:1px solid var(--bp-line, #e6e6e6);padding:0 4px}\n\n\n\n.bpp-detail{margin-top:16px}\n.bpp-detail-h{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;border-bottom:1px solid var(--bp-line, #e6e6e6);padding-bottom:6px;margin-bottom:10px}\n.bpp-detail-h b{font:600 14px/20px var(--bp-font-ui, system-ui)}\n.bpp-detail-h span{font-size:12px;color:var(--bp-ink-3, #8a8a8a)}\n.bpp-detail>.bpp-note{margin:0 0 10px}\n.bpp-detail>.bpp-ready{margin-bottom:12px}\n.bpp-detail>.bpp-settings{margin-top:12px}\n\n/* 插槽（11-16 用户认的样稿乙）：节点前 › 一轮（浅灰底，轮前 · 轮中 · 轮后 三块白卡）› 节点后。每块宽 60、最多四个字；\n   各列的块在卡里上下居中，几列对齐到同一条中线。轮前是伞：上面一个小框（选择机），下面左边一根竖线分出横线连到每一页，末尾虚线 ＋。\n   会停下的块右上一个小黑块；选中的墨底白字。 */\n.bpp-map5{display:grid;grid-template-columns:68px 10px minmax(0,1fr);align-items:stretch;margin-top:16px}\n.bpp-side5,.bpp-round5{display:flex;flex-direction:column;min-width:0}\n.bpp-h5{height:24px;display:flex;align-items:center;justify-content:center;gap:2px;font:600 12px/1 var(--bp-font-ui, system-ui);color:var(--bp-ink, #171717);white-space:nowrap}\n.bpp-h5.is-round{justify-content:flex-start;padding:0 8px}\n.bpp-h5 i{font-style:normal;font-weight:400;color:var(--bp-ink-3, #8a8a8a)}\n.bpp-h5 span{font-weight:400;font-size:11px;color:var(--bp-ink-3, #8a8a8a)}\n.bpp-round5{background:#F1F3F5;padding:0 6px 6px}\n.bpp-round5-b{flex:1;display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr) minmax(0,1fr);gap:6px}\n.bpp-side5>.bpp-c5{border:0.5px solid var(--bp-line-strong, #bdbdbd)}\n.bpp-c5{flex:1;display:flex;flex-direction:column;min-width:0;background:#fff;padding:6px 4px 8px}\n.bpp-c5-l{text-align:center;font:11px/14px var(--bp-font-ui, system-ui);color:var(--bp-ink-3, #8a8a8a);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.bpp-c5-b{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding-top:6px}\n.bpp-to5{align-self:center;text-align:center;color:var(--bp-ink-3, #8a8a8a);font:13px/1 var(--bp-font-ui, system-ui);margin-top:24px}\n.bpp-b5{position:relative;width:60px;height:24px;padding:0 2px;border:0.5px solid var(--bp-line-strong, #bdbdbd);border-radius:0;background:#fff;color:var(--bp-ink, #171717);font:12px/1 var(--bp-font-ui, system-ui);white-space:nowrap;overflow:hidden;cursor:pointer}\n.bpp-b5:hover{border-color:var(--bp-ink, #171717)}\n.bpp-b5[aria-pressed=true]{background:var(--bp-ink, #171717);border-color:var(--bp-ink, #171717);color:#fff}\n.bpp-b5.is-add{height:20px;border-style:dashed;color:var(--bp-ink-3, #8a8a8a)}\n.bpp-b5.is-add[aria-pressed=true]{border-style:solid;background:#fff;color:var(--bp-ink, #171717)}\n.bpp-umb{display:flex;flex-direction:column;align-items:center}\n.bpp-umb-top{width:72px;height:20px;display:flex;align-items:center;justify-content:center;border:0.5px solid var(--bp-ink-3, #8a8a8a);font:11px/1 var(--bp-font-ui, system-ui);color:var(--bp-ink-2, #626262);white-space:nowrap}\n.bpp-umb-list{position:relative;display:flex;flex-direction:column;gap:6px;margin-top:10px;padding-left:14px}\n.bpp-umb-list::before{content:\"\";position:absolute;left:4px;top:-10px;bottom:10px;border-left:1px solid var(--bp-ink-3, #8a8a8a)}\n.bpp-umb-list .bpp-b5{overflow:visible}\n.bpp-umb-list .bpp-b5::before{content:\"\";position:absolute;left:-10px;top:50%;width:9px;border-top:1px solid var(--bp-ink-3, #8a8a8a)}\n.bpp-umb-list .bpp-b5.is-add::before{border-top-style:dashed}\n/* 11-16：标签（管多大）sys 装在整个项目、ro 装在这一类，这一块自己的不加；程序现拼的块虚线；点开看这个节点此刻收到的那段（只读）。 */\n.bpp-b5,.bpp-umb-top{overflow:visible}\n.bpp-tag{position:absolute;top:-6px;left:-4px;padding:0 2px;border:0.5px solid var(--bp-line-strong, #bdbdbd);background:#fff;color:var(--bp-ink-3, #8a8a8a);font:500 9px/10px var(--bp-font-mach, ui-monospace, monospace);font-style:normal}\n.bpp-tag.is-ro{background:var(--bp-ink, #171717);border-color:var(--bp-ink, #171717);color:#fff}\n.bpp-b5[aria-pressed=true] .bpp-tag{border-color:var(--bp-ink, #171717)}\n.bpp-b5.is-live{border-style:dashed;color:var(--bp-ink-2, #626262)}\n.bpp-b5.is-live[aria-pressed=true]{border-style:solid;color:#fff}\n.bpp-c5-b{gap:9px}\n.bpp-umb-top{position:relative;background:#fff;cursor:pointer;padding:0}\n.bpp-umb-top:hover{border-color:var(--bp-ink, #171717)}\n.bpp-umb-top[aria-pressed=true]{background:var(--bp-ink, #171717);border-color:var(--bp-ink, #171717);color:#fff}\n.bpp-live{margin:0 0 12px;border:0.5px dashed var(--bp-line-strong, #bdbdbd);padding:8px 10px}\n.bpp-live>span{display:block;font-size:11px;color:var(--bp-ink-3, #8a8a8a);margin-bottom:4px}\n.bpp-live pre{margin:0;max-height:320px;overflow:auto;white-space:pre-wrap;word-break:break-word;font:11.5px/1.6 var(--bp-font-mach, ui-monospace, monospace);color:var(--bp-ink, #171717)}\n\n/* 11-18 三层（用户挑的样稿甲）：角标三层都有——全部节点 sys 灰框、这一类 ro 黑框、只这个节点写编号黑底；远的淡、近的重。\n   自己这一份盖住了上面一层的：块后面露出一道边。这条线上说了不要的：划掉，还在原来的位置。 */\n.bpp-tag{line-height:11px;padding:0 3px}\n.bpp-tag.t-sys,.bpp-lv.t-sys{background:#fff;border-color:var(--bp-line-strong, #bdbdbd);color:var(--bp-ink-3, #8a8a8a)}\n.bpp-tag.t-ro,.bpp-lv.t-ro{background:#fff;border-color:var(--bp-ink, #171717);color:var(--bp-ink, #171717)}\n.bpp-tag.t-node,.bpp-lv.t-node{background:var(--bp-ink, #171717);border-color:var(--bp-ink, #171717);color:#fff}\n.bpp-b5[aria-pressed=true] .bpp-tag.t-node{border-color:#fff}\n.bpp-b5.is-over{box-shadow:3px 3px 0 0 #fff,3px 3px 0 1px var(--bp-ink-2, #626262)}\n.bpp-b5.is-off{color:#A1A8B0;text-decoration:line-through;border-color:var(--bp-line, #e6e6e6);background:transparent}\n.bpp-b5.is-off[aria-pressed=true]{background:var(--bp-ink-3, #8a8a8a);border-color:var(--bp-ink-3, #8a8a8a);color:#fff}\n.bpp-b5.is-off .bpp-tag{color:#A1A8B0;border-color:var(--bp-line, #e6e6e6);background:#fff;text-decoration:none}\n/* 写在字里的层标（图例、图下面那一行）。 */\n.bpp-lv{display:inline-block;font:500 10px/13px var(--bp-font-mach, ui-monospace, monospace);font-style:normal;padding:0 4px;border:.5px solid var(--bp-line-strong, #bdbdbd);vertical-align:1px}\n.bpp-leg{display:flex;flex-wrap:wrap;gap:4px 14px;align-items:center;margin-top:10px;font-size:11.5px;color:var(--bp-ink-2, #626262)}\n.bpp-leg>span{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}\n.bpp-leg s{color:#A1A8B0}\n.bpp-leg-over{display:inline-block;width:22px;height:12px;margin-right:3px;border:.5px solid var(--bp-line-strong, #bdbdbd);background:#fff;box-shadow:3px 3px 0 0 #fff,3px 3px 0 1px var(--bp-ink-2, #626262)}\n.bpp-detail-h b.is-off{color:#A1A8B0;text-decoration:line-through}\n.bpp-over>.bpp-note{margin:0 0 10px}\n/* 保存、删掉：一层一行，左边按钮、右边写点了会怎样。\n   11-19 用户：「就一个小的保存按钮，点击之后弹出一个框，选择存成那种形式」——这几行收进一个框，点「保存」「删掉」时在按钮行上面弹出来。 */\n.bpp-seg-act{position:relative}\n\n/* 岗位页、开场这类长字：随字长高，但最多 22 行（11-24 用户：「输入框你改的太大了」）。 */\n.bpp-seg-f textarea.is-body.is-short{min-height:calc(3lh + 14px);max-height:calc(22lh + 14px)}\n.bpp-open-edit{display:grid;gap:10px}\n/* 右上角的小删除键（11-25）：块外面包一层好摆它（按钮里不能套按钮）。 */\n.bpp-b5w{position:relative;display:inline-flex}\n.bpp-b5-del{position:absolute;top:-6px;right:-6px;z-index:1;width:13px;height:13px;padding:0;display:flex;align-items:center;justify-content:center;border:0.5px solid var(--bp-line-strong, #bdbdbd);border-radius:0;background:#fff;color:var(--bp-ink-3, #8a8a8a);font:11px/1 var(--bp-font-ui, system-ui);cursor:pointer}\n.bpp-b5-del:hover{border-color:var(--bp-ink, #171717);background:var(--bp-ink, #171717);color:#fff}\n.bpp-b5-del:disabled{opacity:.4;cursor:default}\n"; if (!tag.isConnected) document.head.appendChild(tag); }
