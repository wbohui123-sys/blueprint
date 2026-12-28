window.__ModuleLoader__.load({
  id: "@blueprint/media",
  factory: (require) => {
    // 旧「管理 API」原件（viewer/connections.js）由 生成.mjs 原样嵌在这里。它只认全局的
    // document、window、location、fetch，这四样由参数换成本页签自己的一份。
    function 旧连接界面(document, window, location, fetch) {
//#旧连接界面原件
    }
    const React = require("react");
    const h = React.createElement;
    /*@界面语言*/
    const 接口 = "/studio/api/connections";
    // 12-04 起这一页叫「API」（用户：「多模态 API 的那个 tab，可以直接改成 API tab，用户可以高效的配置他可能要用的主流国产 API」）：
    // 上面一排常用服务商，一家填一把 Key 就接好（对话给节点挑模型，有媒体能力的同一把 Key 顺带接上媒体）；下面是所有连接（对话＋媒体），
    // 归某一家管的点开是那一家的快接表单，别的点开是原来的编辑表单；「添加连接」接别的（自定义接口、OpenAI 兼容……）。
    function 只留媒体(value) {
      const media = row => row?.kind === "media";
      return { ...value, providers: (value?.providers || []).filter(media), presets: (value?.presets || []).filter(media) };
    }
    // 同源请求。`只媒体` 时读列表那一趟换成只含媒体的一份（编辑媒体连接用）；保存、删除、获取模型、检查照原样转发，Key 只经这条线进 dsh 凭据。
    const 连接请求 = 只媒体 => async (url, options = {}) => {
      const response = await fetch(url, { credentials: "same-origin", ...options });
      if (!只媒体 || url !== 接口 || (options.method && options.method !== "GET") || !response.ok) return response;
      const data = await response.clone().json().catch(() => null);
      if (!data?.ok || !data.value) return response;
      return new Response(JSON.stringify({ ...data, value: 只留媒体(data.value) }),
        { status: response.status, statusText: response.statusText, headers: { "Content-Type": "application/json" } });
    };
    async function 接口发(动作, body) {
      const response = await fetch(接口 + "/" + 动作, { method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await response.json().catch(() => null);
      if (!data?.ok) throw new Error(data?.message || 译("操作失败"));
      return data.value;
    }
    // 把旧弹窗挂进宿主：弹窗不进全页顶层，非模态常开在页里；元素只在自己这份里找，免得和布局包那份同名 id 撞上。
    // 11-24 起旧界面只当编辑器用：选 是连接标识就直接打开那条的表单，没有就停在「挑一个模板」那一屏（添加连接）。
    function 挂载(host, 选, 只媒体) {
      const root = document.createElement("div");
      root.className = "bpm-root";
      host.append(root);
      // 页面常开：Esc 不再关掉旧弹窗（旧代码按 Esc 会 close）。
      root.addEventListener("keydown", event => { if (event.key === "Escape") event.stopPropagation(); }, true);
      const own = {};
      const doc = new Proxy(document, {
        get(target, key) {
          if (key === "createElement") return tag => {
            const element = target.createElement(tag);
            if (tag === "dialog") element.showModal = () => { if (!element.open) element.show(); };
            return element;
          };
          if (key === "body") return { append: (...nodes) => root.append(...nodes) };
          if (key === "getElementById") return id => root.querySelector("#" + CSS.escape(id));
          // 旧页面靠全页点击 data-api-open 开弹窗；页签本身就是这页，不接这条全页监听。
          if (key === "addEventListener") return () => {};
          const value = Reflect.get(target, key, target);
          return typeof value === "function" ? value.bind(target) : value;
        },
      });
      // 旧代码往 window 上挂 BlueprintConnections：留在自己这份，不盖掉布局包弹窗的那个。
      const win = new Proxy(window, {
        get(target, key) {
          if (Object.hasOwn(own, key)) return own[key];
          const value = Reflect.get(target, key, target);
          return typeof value === "function" ? value.bind(target) : value;
        },
        set(target, key, value) { own[key] = value; return true; },
      });
      旧连接界面(doc, win, { href: new URL("/studio/", location.href).href }, 连接请求(只媒体));
      // 旧代码的侧栏还在（藏着）：读完后点它那一条，就是打开那条的表单。
      void own.BlueprintConnections.open().then(() => {
        if (选) root.querySelector(`[data-provider="${CSS.escape(选)}"]`)?.click();
      });
      // 卸载时摘下；只摘下这份，旧代码还在路上的请求仍落在摘下的那份里。
      return () => root.remove();
    }
    function 连接编辑({ 选, 只媒体 = false }) {
      const ref = React.useRef(null);
      // 旧连接界面是命令式画的：切语言时摘下重挂一份。
      const 语言 = use界面语言(React);
      React.useEffect(() => 挂载(ref.current, 选, 只媒体), [语言, 选, 只媒体]);
      return h("div", { ref, className: "bpm" + (选 ? "" : " bpm-adding") });
    }
    const 打开外部 = url => { window.open(url, "_blank", "noopener,noreferrer"); };
    /** 一家的快接表单：Key（换 Key 才填）、地址（GLM）、模型（自定义的几家）、顺带接媒体；「保存并测试」。`好了()`：存进去以后重读清单。 */
    function 快接表单({ 家, 好了 }) {
      const [key, setKey] = React.useState("");
      const [地址, set地址] = React.useState(家.对话?.地址 ?? 家.地址们?.[0]?.url ?? "");
      const [模型字, set模型字] = React.useState((家.对话?.模型们 || []).join(", "));
      const [候选, set候选] = React.useState(null);
      const [带媒体, set带媒体] = React.useState(true);
      const [忙, set忙] = React.useState(""), [果, set果] = React.useState(null), [错, set错] = React.useState("");
      const 模型们 = 模型字.split(/[,，\s]+/).map(x => x.trim()).filter(Boolean);
      const 切模型 = id => set模型字((模型们.includes(id) ? 模型们.filter(x => x !== id) : [...模型们, id]).join(", "));
      async function 取列表() {
        set忙("列表"); set错("");
        try { const v = await 接口发("quick-models", { 键: 家.键, apiKey: key }); set候选(v.models || []); }
        catch (error) { set错(error.message); } finally { set忙(""); }
      }
      async function 存() {
        if (!key.trim() && !家.对话?.有Key) { set错(译("先把 API Key 粘进来")); return; }
        set忙("存"); set错(""); set果(null);
        try {
          set果(await 接口发("quick", { 键: 家.键, apiKey: key.trim(), ...(家.地址们 ? { 地址 } : {}), ...(家.自定义 ? { 模型们 } : {}), ...(家.媒体 ? { 带媒体 } : {}) }));
          setKey(""); 好了?.();
        } catch (error) { set错(error.message); } finally { set忙(""); }
      }
      return h("div", { className: "bpa-form" },
        h("label", null, h("span", null, "API Key", h("button", { type: "button", className: "bpa-link", onClick: () => 打开外部(家.Key页) }, 译("获取 Key ↗"))),
          h("input", { type: "password", value: key, autoComplete: "off", spellCheck: false,
            placeholder: 家.对话?.有Key ? 译("已保存，留空则不更换") : 译("粘贴 {name} 的 API Key", { name: 家.名 }), onChange: event => setKey(event.target.value) })),
        家.地址们 ? h("label", null, h("span", null, 译("接口地址")),
          h("select", { value: 地址, onChange: event => set地址(event.target.value) }, 家.地址们.map(x => h("option", { key: x.url || "·", value: x.url }, x.名)))) : null,
        家.自定义 ? h("div", { className: "bpa-models" },
          h("label", null, h("span", null, 译("模型"), h("button", { type: "button", className: "bpa-link", disabled: !!忙, onClick: () => void 取列表() }, 忙 === "列表" ? 译("正在获取…") : 译("获取列表"))),
            h("input", { value: 模型字, spellCheck: false, placeholder: 译("模型 ID，多个用逗号分隔"), onChange: event => set模型字(event.target.value) })),
          候选 ? h("ul", { className: "bpa-picks" }, 候选.map(m => h("li", { key: m.id },
            h("label", null, h("input", { type: "checkbox", checked: 模型们.includes(m.id), onChange: () => 切模型(m.id) }), h("span", null, m.name && m.name !== m.id ? `${m.name} · ${m.id}` : m.id))))) : null) : null,
        家.媒体 ? h("label", { className: "bpa-check" }, h("input", { type: "checkbox", checked: 带媒体, onChange: event => set带媒体(event.target.checked) }),
          h("span", null, 译("同时启用媒体能力"))) : null,
        错 ? h("p", { className: "bps-error", role: "alert" }, 错) : null,
        果 ? h("div", { className: "bpa-result", role: "status" },
          h("p", { "data-ok": 果.对话?.ok ? "" : undefined }, 果.对话?.ok ? 译("测试通过 · {model} · {s} 秒", { model: 果.对话.model, s: (果.对话.latency / 1000).toFixed(1) })
            : 译("Key 已保存，测试失败：{error}", { error: 果.对话?.错 || "" })),
          果.媒体 ? h("p", { "data-ok": 果.媒体.ok ? "" : undefined }, 果.媒体.ok ? 译("媒体已连接") : 译("媒体连接失败：{error}", { error: 果.媒体.错 || "" })) : null) : null,
        h("div", { className: "bpa-foot" },
          h("button", { type: "button", className: "bp-sk-primary", disabled: !!忙, onClick: () => void 存() }, 忙 === "存" ? 译("正在保存并测试…") : 译("保存并测试"))));
    }
    // 用途一排：按模型能做的事分（一个连接可以出现在几类里）；对话是 dsh 的对话模型。
    const 媒体类们 = () => [["chat", 译("对话")], ["image", 译("图片")], ["video", 译("视频")], ["audio", 译("音频")]];
    // 每家一句（后台表里的 说 只是中文备份）：写成字面量好对英文表。
    const 家说 = 键 => ({ mimo: 译("对话 · 多模态"), siliconflow: 译("对话 · 生图") })[键] || 译("对话");
    const 媒体能做 = p => p.kind === "media" ? [...new Set((p.models || []).flatMap(m => m.operations || []))] : ["chat"];
    // 媒体连接只有 blueprint-node 插件的 media_catalog／media_call 会读；对话连接是 dsh 的模型路由，节点挑模型时就有。
    // 11-24 用户：「把这四页的设计逻辑都向 skill 页对齐」——骨架照 Skill 页：标题＋一句说明、右上「刷新」「添加连接」；
    // 用途一排、搜索、按状态筛选带数；一行一个连接（名字、能做什么、Key 灯），点开就是编辑表单。
    function 会员卡({ id, 名称, active, 刷新 }) {
      const 即梦 = id === "jimeng-cn";
      const [状态, set状态] = React.useState({});
      const [展开, set展开] = React.useState(false);
      const [上限, set上限] = React.useState("");
      const [错误, set错误] = React.useState("");
      const [发送中, set发送中] = React.useState(false);
      const [轮次, set轮次] = React.useState(0);
      const 阶段 = { install: 译("正在安装官方 CLI…"), login: 译("请在浏览器中完成授权"), check: 译("正在核对账号…") };
      React.useEffect(() => {
        if (!active || 发送中) return;
        let 停止 = false, 定时;
        async function 查询() {
          try {
            const result = await 接口发("membership", { id, action: "state" });
            if (停止) return;
            set状态(result);
            if (result.phase) 定时 = setTimeout(查询, 1200);
            else if (result.connected) set上限(String(result.ceiling || ""));
          } catch (error) { if (!停止) set错误(error.message); }
        }
        void 查询();
        return () => { 停止 = true; clearTimeout(定时); };
      }, [active, 刷新, 轮次, 发送中, id]);
      async function 发(action) {
        set发送中(true); set错误("");
        try {
          const result = await 接口发("membership", { id, action, ceiling: Number(上限) });
          set状态(result); set轮次(n => n + 1);
        } catch (error) { set错误(error.message); }
        finally { set发送中(false); }
      }
      const 忙 = 发送中 || !!状态.phase, 已接 = 状态.connected;
      const 可用 = !即梦 || (Number.isSafeInteger(Number(上限)) && Number(上限) > 0);
      const 按钮 = (文, action, disabled = false) => h("button", { type: "button", key: action, disabled: 发送中 || disabled,
        className: action === "login" ? "bp-sk-primary" : "", onClick: () => 发(action) }, 文);
      const 余额 = 状态.credits ? (即梦 ? 译("{n} 积分", { n: 状态.credits }) : 译("{n} 灵感值", { n: 状态.credits })) : "";
      return h("div", { className: "bpa-member" },
        h("button", { type: "button", className: "bpa-card", "data-state": 已接 ? "ready" : "off", "aria-expanded": 展开, onClick: () => set展开(!展开) },
          h("strong", null, 名称), h("span", null, 已接 ? [状态.level, 余额].filter(Boolean).join(" · ") : 译("使用个人会员账号")),
          h("em", null, h("i"), 阶段[状态.phase] || (已接 ? 译("已连接") : 译("未连接")))),
        展开 && h("div", { className: "bpa-open bpa-form" },
          h("div", null, 已接 ? 译("已授权所有启用媒体工具的 Agent。") : 译("首次连接将安装官方 CLI 并打开浏览器。授权后，所有项目中启用媒体工具的 Agent 均可提交生成任务并消费余额。")),
          h("div", null, 即梦 ? 译("网页端无限生成活动不适用于 CLI。上限按每个任务单独计算。") : 译("可灵按实际生成扣除灵感值，未设单次上限。参考文件会上传至可灵。")),
          已接 && h("details", null, h("summary", null, 译("{n} 个模型", { n: 状态.count }) + " · " + new Date(状态.updated).toLocaleString(地区())),
            h("div", null, 状态.models.join(" · "))),
          即梦 && h("label", null, h("span", null, 译("单次积分上限")), h("input", { type: "number", min: 1, step: 1, value: 上限, disabled: 忙,
            onChange: e => set上限(e.target.value) })),
          状态.phase && h("div", { role: "status" }, 阶段[状态.phase], 状态.url && h("button", { type: "button", className: "bpa-link", onClick: () => 打开外部(状态.url) }, 译("打开授权页")), 状态.userCode),
          (错误 || 状态.error) && h("div", { role: "alert", className: "bps-error" }, 错误 || 状态.error),
          h("div", { className: "bp-sk-actions" },
            !已接 && 按钮(译("登录并授权"), "login", 忙 || !可用 || !状态.id),
            已接 && 按钮(译("更新余额和模型"), "refresh", 忙),
            已接 && 即梦 && 按钮(译("保存上限"), "limit", 忙 || !可用 || Number(上限) === 状态.ceiling),
            已接 && 按钮(译("断开并退出"), "disconnect", 忙),
            !已接 && 状态.error && 按钮(译("退出登录"), "disconnect", 忙),
            状态.phase === "login" && 按钮(译("取消登录"), "cancel"))));
    }
    function 会员区({ active, 刷新, 搜词 }) {
      const 列 = [["kling-cn", 译("可灵 · 中国区"), "kling"], ["kling-global", 译("可灵 · 国际版"), "kling"], ["jimeng-cn", 译("即梦 · 中国区"), "jimeng dreamina seedance seedream"]]
        .filter(([, 名称, 别名]) => (名称.toLowerCase() + " " + 别名).includes(搜词));
      return 列.length ? h("section", { className: "bpa-quick" },
        h("h3", null, 译("媒体会员账号"), h("small", null, 译("官方 CLI · 无需 API Key"))),
        h("div", { className: "bpa-grid" }, 列.map(([id, 名称]) => h(会员卡, { key: id, id, 名称, active, 刷新 })))) : null;
    }
    function 媒体页({ active }) {
      const 语言 = use界面语言(React);
      const [清单, set清单] = React.useState(null);
      const [错, set错] = React.useState("");
      const [刷新, set刷新] = React.useState(0);
      const [读取中, set读取中] = React.useState(false);
      const [类, set类] = React.useState("all");
      const [筛选, set筛选] = React.useState("all");
      const [搜索, set搜索] = React.useState("");
      const [开, set开] = React.useState(null);
      const [快开, set快开] = React.useState(null);
      const [添加, set添加] = React.useState(false);
      const 上回 = React.useRef(null);
      React.useEffect(() => {
        if (!active) return;
        const 请求 = new AbortController();
        set错(""); set读取中(true);
        fetch(接口, { credentials: "same-origin", cache: "no-store", signal: 请求.signal }).then(response => response.json()).then(data => {
          if (请求.signal.aborted) return;
          if (!data?.ok) throw new Error(data?.message || 译("操作失败"));
          set清单(data.value);
        }).catch(error => { if (!请求.signal.aborted) set错(error.message); }).finally(() => { if (!请求.signal.aborted) set读取中(false); });
        return () => 请求.abort();
      }, [active, 刷新, 语言]);
      // 编辑器里保存、删除后旧代码会发 blueprint:apis-updated：重读清单。
      React.useEffect(() => {
        const 听 = () => set刷新(n => n + 1);
        window.addEventListener("blueprint:apis-updated", 听);
        return () => window.removeEventListener("blueprint:apis-updated", 听);
      }, []);
      const 连接们 = 清单?.providers || [];
      // 清单变了：刚添加的那条直接展开；展开着的那条被删了就收起。
      React.useEffect(() => {
        if (!清单) return;
        const 以前 = 上回.current, 现在 = 连接们.map(p => p.id);
        上回.current = 现在;
        if (添加 && 以前) { const 新 = 现在.find(id => !以前.includes(id)); if (新) { set添加(false); set开(新); return; } }
        if (开 && !现在.includes(开)) set开(null);
      }, [清单]);
      const 名 = 清单?.mediaOperations || {};
      const 家们 = 清单?.quick || [];
      const rows = 连接们.map(p => {
        const 能 = 媒体能做(p);
        return { ...p, 能, 状态: p.key?.configured ? "ready" : "nokey",
          说: [p.kind === "media" ? 能.map(o => 名[o] || o).join(" · ") : 译("对话"), 译("{n} 个模型", { n: (p.models || []).length })].filter(Boolean).join(" · ") };
      }).sort((a, b) => a.name.localeCompare(b.name));
      const 范围 = 类 === "all" ? rows : rows.filter(row => row.能.some(o => o === 类 || o.startsWith(类 + ".")));
      const 搜词 = 搜索.trim().toLocaleLowerCase();
      const 可见 = 范围.filter(row => (筛选 === "all" || row.状态 === 筛选)
        && (!搜词 || [row.name, row.id, row.说, row.baseURL].some(text => text?.toLocaleLowerCase().includes(搜词))));
      const 状态名 = { ready: 译("Key 已配置"), nokey: 译("Key 未配置") };
      const 过滤项 = [["all", 译("全部"), 范围.length], ...Object.entries(状态名).map(([key, label]) => [key, label, 范围.filter(row => row.状态 === key).length])];
      // 常用国产那一排：照用途筛（对话都有；图片、视频、音频看它带不带媒体），搜索也筛它。
      const 家可见 = 家们.filter(家 => (类 === "all" || 类 === "chat" || 家.媒体) && (!搜词 || [家.名, 家.说].some(text => text?.toLocaleLowerCase().includes(搜词))));
      const 家态 = 家 => 家.对话?.已接 ? "ready" : 家.对话?.有Key ? "warn" : "off";
      const 家态字 = { ready: 译("已接上"), warn: 译("有 Key，没通"), off: 译("未接") };
      const 开家 = 键 => { set快开(快开 === 键 ? null : 键); set开(null); set添加(false); };
      const 快开的 = 家们.find(家 => 家.键 === 快开);
      return h("div", { className: "bps-page bp-sk-page bpm-page" },
        h("header", { className: "bp-sk-top" },
          h("div", { className: "bp-sk-heading" },
            h("div", null,
              h("h2", null, "API"),
              h("p", { className: "bps-lede" }, 译("所有项目共用"))),
            h("div", { className: "bp-sk-actions" },
              h("button", { type: "button", disabled: 读取中, onClick: () => set刷新(n => n + 1) }, 读取中 ? 译("正在读取…") : 译("刷新")),
              清单 && h("button", { type: "button", className: "bp-sk-primary", "aria-expanded": 添加,
                onClick: () => { set添加(!添加); set开(null); set快开(null); } }, 译("添加连接")))),
          清单 && h("div", { className: "bp-sk-scenarios", role: "group", "aria-label": 译("用途") },
            [["all", 译("全部用途")], ...媒体类们()].map(([key, name]) =>
              h("button", { key, type: "button", "aria-pressed": 类 === key,
                onClick: () => { set类(key); set筛选("all"); set开(null); } }, name))),
          清单 && h("input", { type: "search", className: "bp-sk-search", value: 搜索,
            "aria-label": 译("搜索 API 连接"), placeholder: 译("搜索名称或说明"), onChange: event => set搜索(event.target.value) })),
        错 && h("p", { className: "bps-error", role: "alert" }, 错),
        !清单 && !错 && h("p", { className: "bps-lede", role: "status" }, 译("正在读取…")),
        清单 && h("div", { className: "bp-sk-results", "aria-busy": 读取中 },
          // 添加连接那一块放在滚动区最上面（表单长，放页头里会把列表挤没）。
          添加 && h("div", { className: "bp-sk-add bpm-add" },
            h("p", null, 译("选择接口类型，填写地址、Key 和模型。")),
            h(连接编辑, { 选: null })),
          (类 === "all" || 类 === "chat") && (!搜词 || "magpie".includes(搜词)) ? h(React.Fragment, null,
            h("h3", { className: "bpa-list-title" }, 译("共享模型来源")), h(Magpie连接, { active })) : null,
          类 !== "chat" && h(会员区, { active, 刷新, 搜词 }),
          家可见.length ? h("section", { className: "bpa-quick", "aria-label": 译("常用服务商") },
            h("h3", null, 译("常用服务商")),
            h("div", { className: "bpa-grid" }, 家可见.map(家 => h("button", { key: 家.键, type: "button", className: "bpa-card", "aria-expanded": 快开 === 家.键,
              "data-state": 家态(家), onClick: () => 开家(家.键) },
              h("strong", { title: 家.名 }, ({ kimi: "Kimi", qwen: "通义千问", doubao: "豆包" })[家.键] || 家.名), h("span", { title: 家.说 }, 家说(家.键)), h("em", null, h("i", { "aria-hidden": true }), 家态字[家态(家)])))),
            快开的 ? h("div", { className: "bpa-open" }, h("p", { className: "bpa-open-title" }, 快开的.名),
              h(快接表单, { key: 快开的.键, 家: 快开的, 好了: () => set刷新(n => n + 1) })) : null) : null,
          h("h3", { className: "bpa-list-title" }, 译("已配置连接")),
          h("div", { className: "bp-sk-filters", role: "group", "aria-label": 译("按状态筛选") },
            过滤项.map(([key, label, count]) => h("button", { key, type: "button", "aria-pressed": 筛选 === key,
              onClick: () => set筛选(key) }, label, h("span", null, count)))),
          可见.length ? h("ul", { className: "bp-sk-list" }, 可见.map(row => {
            const 展开 = 开 === row.id;
            return h("li", { className: "bp-sk-item", key: row.id },
              h("div", { className: "bp-sk-line" },
                h("button", { type: "button", className: "bp-sk-row", "aria-expanded": 展开,
                  // 归常用国产某一家管的：点开是上面那一家的快接表单（地址、模型照 dsh 目录，旧表单改不对）。
                  onClick: () => { if (row.quick) { 开家(row.quick); return; } set开(展开 ? null : row.id); set添加(false); set快开(null); } },
                  h("span", { className: "bp-sk-copy" }, h("strong", null, row.name), h("span", null, row.说)),
                  h("span", { className: "bp-sk-state", "data-state": row.状态 === "ready" ? "ready" : "archived" }, 状态名[row.状态]),
                  h("span", { className: "bp-sk-chevron", "aria-hidden": true }))),
              展开 && h("div", { className: "bp-sk-detail bpm-detail" }, h(连接编辑, { 选: row.id, 只媒体: row.kind === "media" })));
          })) : h("p", { className: "bp-sk-empty", role: "status" },
            搜词 ? 译("没有匹配的连接") : 连接们.length ? 译("这一类没有连接") : 译("暂无连接，选择服务商或添加连接。"))));
    }
//#子代理页
//#软件页
//#技能情境
//#技能页
//#大师页
//#节点商店页
    // 左窗工具页签：首次打开才挂载，切走只隐藏，草稿留着。
    function apply(ctx) {
      ctx.effect(() => ctx.slots.inject("blueprint.left.tab", () => ctx.slots.register(
        { name: "blueprint.left.tab", key: "media" }, 媒体页)), "media tab");
      // 11-25 用户：「把 1.18 版本的外置节点的页，开关，整个这一页的设计都加回来吧，这里打开就是能用，不打开就是不行」：「Agent 选择」页原样回来（子代理页.js）。
      ctx.effect(() => ctx.slots.inject("blueprint.left.tab", () => ctx.slots.register(
        { name: "blueprint.left.tab", key: "agents" }, 子代理页)), "agents tab");
      ctx.effect(() => ctx.slots.inject("blueprint.left.tab", () => ctx.slots.register(
        { name: "blueprint.left.tab", key: "skill" }, 技能页)), "skill tab");
      ctx.effect(() => ctx.slots.inject("blueprint.left.tab", () => ctx.slots.register(
        { name: "blueprint.left.tab", key: "masters" }, 大师页)), "masters tab");
      ctx.effect(() => ctx.slots.inject("blueprint.left.tab", () => ctx.slots.register(
        { name: "blueprint.left.tab", key: "node-store" }, 节点商店页)), "node store tab");
      ctx.effect(() => ctx.slots.inject("blueprint.left.tab", () => ctx.slots.register(
        { name: "blueprint.left.tab", key: "software" }, 软件页)), "software tab");
    }
    return { name: "@blueprint/media", inject: ["slots"], apply };
  }
});
