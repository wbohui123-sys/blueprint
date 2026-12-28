    // 左窗 Agent 管理。名单来自 Agent 目录，开关和就绪状态从 Studio 读取。
    const 子代理接口 = "/studio/api/subagents";
    async function 子代理请求(path = "", body) {
      const 时限 = path === "/try" ? 150_000 : path.startsWith("/models") ? 75_000 : path === "/check" || path.startsWith("/magpie") || !path || path.startsWith("?") ? 30_000 : 0;
      const signal = 时限 ? AbortSignal.timeout(时限) : undefined;
      const 超时 = () => new Error(译("Agent 检测超时，请重试。"));
      const response = await fetch(子代理接口 + path, { method: body ? "POST" : "GET", credentials: "same-origin", cache: "no-store",
        signal, ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) }).catch(error => {
        throw signal?.aborted ? 超时() : error;
      });
      const data = await response.json().catch(() => {
        if (signal?.aborted) throw 超时();
        return null;
      });
      if (!data) throw new Error(译("这一页的服务还没加载，重启 Blueprint 后再打开"));
      if (!data.ok) throw Object.assign(new Error(data.message || 译("操作失败")), { 状态: data.value });
      return data.value;
    }
    async function 模型请求(path, payload) {
      const response = await fetch("/studio/api/" + path, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json().catch(() => null);
      if (!data) throw new Error(译("这一页的服务还没加载，重启 Blueprint 后再打开"));
      if (!data.ok) throw new Error(data.message || 译("操作失败"));
      return data.value;
    }
    // 目录跨面板复用；刷新页面也先显示本窗口上次成功取到的列表，失败不清空旧列表。
    function 缓存模型目录(key, read, valid) {
      let value = null, pending = null;
      try { const saved = JSON.parse(sessionStorage.getItem(key)); if (valid(saved)) value = saved; } catch {}
      return { get value() { return value; }, read() {
        if (!pending) pending = read().then(next => {
          if (!valid(next)) throw Object.assign(new Error(next?.codex?.错 || next?.错 || 译("暂时没有可选的模型")), { 目录: next });
          value = next;
          try { sessionStorage.setItem(key, JSON.stringify(next)); } catch {}
          return next;
        }).finally(() => { pending = null; });
        return pending;
      } };
    }
    // 11-25 用户：「目录不是应该每次重新读吗」——每次打开都让后台重查（refresh=1，不吃后台十分钟的缓存），读回来之前先显示上次的。
    const 外部模型目录们 = new Map();
    function 外部模型目录Of(会话) {
      const q = 会话 ? "&session=" + encodeURIComponent(会话) : "";
      if (!外部模型目录们.has(q)) 外部模型目录们.set(q, 缓存模型目录("blueprint.subagent-models" + q,
        () => 子代理请求("/models?refresh=1" + q), next => [next?.codex, next?.claudeCode].some(agent => agent?.模型们?.length)));
      return 外部模型目录们.get(q);
    }
    const 项目模型目录 = 缓存模型目录("blueprint.project-models", () => 模型请求("rpc", { method: "llm.models", payload: {} }), next => !!next?.groups?.some(group => group.models?.length));
    const 可存设置 = value => ({ 模型: value?.模型,
      ...(value?.全局模型 ? { 全局模型: { provider: value.全局模型.provider, model: value.全局模型.model, ...(value.全局模型.reasoningEffort ? { reasoningEffort: value.全局模型.reasoningEffort } : {}) } } : {}) });
    const 登录提示Of = item => item.key === "pi" ? 译("在 Pi 终端输入 /login，选择 OpenCode Go、GitHub Copilot 或其他服务，再回到这里检测。")
      : item.key === "zcode" ? 译("在 ZCode 客户端登录并配置模型，再回到这里检测。")
      : item.key === "trae" || item.key === "qoder" ? 译("在 {name} CLI 输入 /login，登录后回到这里检测。", { name: item.名 })
      : item.key === "codeBuddy" ? 译("在 CodeBuddy CLI 输入 /login，选择登录站点，登录后回到这里检测。")
      : item.key === "qwenCode" ? 译("在 Qwen Code 输入 /auth 选择服务，登录后回到这里检测。")
      : item.登录提示 || 译("已打开终端，登录后点「检测」");
    const Magpie已选 = model => typeof model === "string" && model.startsWith("magpie:");
    const Agent常驻变更 = "blueprint-agent-pins-changed";
    function 设置行(标题, 内容, 操作 = null) {
      return h("div", { key: 标题, className: "bpa-field" },
        h("span", { className: "bpa-k" }, 标题),
        h("div", { className: "bpa-v" }, 内容, 操作));
    }
    function 连接步骤(文字, 通过, 当前 = false, 检测中 = false, 版本 = "") {
      return h("span", { className: "bpa-checkpoint", role: "listitem", "aria-current": 当前 ? "step" : undefined,
        "data-passed": 通过 ? "" : undefined, "data-checking": 检测中 ? "" : undefined,
      }, 文字, 版本 ? h("code", { className: "bpa-version", title: 版本 }, 版本) : null);
    }
    function 连接进度(步骤, 操作 = null, 说明 = "") {
      return 设置行(译("连接进度"), h(React.Fragment, null,
        h("div", { className: "bpa-readiness" },
          h("div", { className: "bpa-checkpoints", role: "list", "aria-live": "polite" }, 步骤), 操作),
        说明 ? h("p", { className: "bpa-diagnostic" }, 说明) : null));
    }
    const 诊断 = 内容 => h("details", { key: "diagnostics", className: "bpa-diagnostics" },
      h("summary", null, 译("诊断")), 内容);
    const 状态 = (文字, 已启用 = false, id) => h("span", {
      id, className: "bpa-switch-status", "data-on": 已启用 ? "" : undefined,
    }, h("span", { className: "bpa-status-text", title: 文字 }, 文字));
    function Agent设置卡(item, 状态字, { id, 打开, 切换, 已启用, 开关, 主操作, 常驻框, 详情, 消息 }) {
      const 状态ID = `${id}-status`;
      const 摘要 = h(React.Fragment, null, h("b", { className: "bpa-name" }, item.名), 状态(状态字, 已启用, 状态ID));
      const 横条 = 详情 ? h("button", {
        type: "button", className: "bpa-head bpa-expand",
        "aria-label": 译("{name} 的设置", { name: item.名 }), "aria-expanded": 打开,
        "aria-controls": id, "aria-describedby": 状态ID,
        onClick: 切换,
      }, 摘要, h("i", { "aria-hidden": true })) : h("div", { className: "bpa-head" }, 摘要);
      return h("section", { key: item.key, className: "bpa-agent", "aria-label": item.名 },
        h("header", { className: "bpa-agent-head", "data-pin": 常驻框 ? "" : undefined },
          ...(常驻框 ? [常驻框] : []), 横条, 开关, 主操作 ? h("div", { className: "bpa-row-action" }, 主操作) : null),
        消息 ? h("p", { className: "bpa-row-message", role: 消息.bad ? "alert" : "status" }, 消息.text) : null,
        详情 ? h("div", { id: id, className: "bpa-detail", hidden: !打开 }, 详情) : null);
    }
    const Magpie可选模型 = 状态 => 状态?.已连接 === true && !状态.目录失败 && !!状态.模型们?.length;
    const Magpie状态更新 = "blueprint-magpie-connection-changed";
    let Magpie查询中 = null;
    let Magpie修改中 = false;
    let 上次可选共享模型 = "[]";
    function 通知共享模型变化(状态) {
      const 标识 = JSON.stringify(状态?.已启用 !== false && Magpie可选模型(状态) ? 状态.模型们 : []);
      if (标识 === 上次可选共享模型) return;
      上次可选共享模型 = 标识;
      window.dispatchEvent(new Event("blueprint-agents-readiness-changed"));
      window.dispatchEvent(new Event("blueprint-models-changed"));
    }
    function 通知Magpie连接(状态) {
      window.dispatchEvent(Object.assign(new Event(Magpie状态更新), { 状态 }));
      通知共享模型变化(状态);
    }
    function useMagpie连接(active) {
      const [状态, set状态] = React.useState(null);
      React.useEffect(() => {
        if (!active) return;
        let 当前 = true, 版本 = 0;
        const 接收 = event => { 版本++; set状态(event.状态); };
        const 查询 = () => {
          const 本次 = ++版本;
          Magpie查询中 ||= 子代理请求("/magpie?refresh=1").finally(() => { Magpie查询中 = null; });
          Magpie查询中.then(value => { if (当前 && 本次 === 版本) { set状态(value); 通知共享模型变化(value); } },
            () => { if (当前 && 本次 === 版本) set状态(旧 => 旧 ?? { 已连接: false }); });
        };
        查询();
        window.addEventListener("focus", 查询);
        window.addEventListener(Magpie状态更新, 接收);
        return () => {
          当前 = false;
          window.removeEventListener("focus", 查询);
          window.removeEventListener(Magpie状态更新, 接收);
        };
      }, [active]);
      return 状态;
    }
    function Magpie连接({ active }) {
      const id = React.useId();
      const Magpie = useMagpie连接(active);
      const Magpie启用 = Magpie?.已启用 !== false;
      const Magpie可开启 = Magpie可选模型(Magpie);
      const [展开, set展开] = React.useState(false);
      const [Magpie操作, setMagpie操作] = React.useState("");
      const [Magpie错误, setMagpie错误] = React.useState("");
      const alive = React.useRef(true);
      React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
      const 操作Magpie = async (操作, body) => {
        if (Magpie修改中) return;
        Magpie修改中 = true;
        setMagpie操作(操作); setMagpie错误("");
        try {
          const 结果 = await 子代理请求(操作 === "refresh" ? "/magpie?refresh=1" : "/magpie/" + 操作, body);
          通知Magpie连接(结果);
        } catch (error) {
          if (error.状态) 通知Magpie连接(error.状态);
          if (alive.current) {
            setMagpie错误(error.message === "请先连接 Magpie" ? 译("请先连接 Magpie")
              : error.message === "模型目录暂不可用" ? 译("模型目录暂不可用")
              : error.message === "还没有可用模型" ? 译("还没有可用模型") : error.message);
            set展开(true);
          }
        } finally {
          Magpie修改中 = false;
          if (alive.current) setMagpie操作("");
        }
      };
      const 已连接 = Magpie?.已连接 === true, 已安装 = 已连接 || Magpie?.已安装 === true;
      const 连接中 = Magpie操作 === "connect", 查目录 = Magpie操作 === "refresh";
      const 安装状态 = !Magpie ? 译("检测中…") : 已安装 ? 译("已安装")
        : Magpie.已安装 === false ? 译("未安装") : 译("状态暂不可用");
      const 连接状态 = 连接中 ? 译("正在连接 Magpie…") : 已连接 ? 译("已连接") : 译("未连接");
      const 模型状态 = 查目录 ? 译("检测中…") : !已连接 ? 译("待检测") : Magpie.目录失败 ? 译("模型目录暂不可用")
        : Magpie可开启 ? 译("Magpie 模型可用") : 译("还没有可用模型");
      const 状态字 = 连接中 ? 连接状态 : !Magpie || 查目录 ? 译("检测中…")
        : 已连接 ? Magpie可开启 ? (Magpie启用 ? 译("已连接") : 译("已停用")) : 模型状态
        : 已安装 ? 译("已安装，未连接") : 安装状态;
      const 提示 = Magpie?.连接问题 === "start-manually" ? 译("启动 Magpie 后再连接。")
        : Magpie?.连接问题 === "not-installed" ? 译("安装 Magpie 后再连接。")
        : Magpie?.连接问题 === "open-failed" ? 译("无法打开 Magpie，请手动打开。")
        : Magpie?.连接问题 ? 译("还没连上，请确认 Magpie 已运行后重试。") : "";
      const 查看步骤 = !Magpie可开启;
      const 开关 = h("button", { type: "button", role: "switch", className: "bpa-switch", "aria-label": 译("使用 Magpie"),
        "aria-checked": Magpie启用 && Magpie可开启, disabled: !!Magpie操作,
        "aria-controls": 查看步骤 ? id : undefined, title: 查看步骤 ? 译("查看连接步骤") : undefined,
        onClick: () => 查看步骤 ? set展开(true) : void 操作Magpie("switch", { on: !Magpie启用 }),
      }, h("i", { "aria-hidden": true }));
      const 步骤 = h(React.Fragment, null,
        连接步骤(安装状态, 已安装, !已安装 && !连接中, !Magpie),
        连接步骤(连接状态, 已连接, 连接中 || (已安装 && !已连接), 连接中),
        连接步骤(模型状态, Magpie可开启 && !查目录, 已连接 && (查看步骤 || 查目录), 查目录));
      const 操作 = h("div", { className: "bpa-diagnostics-actions" },
        Magpie?.已安装 === false ? h("a", { className: "bpa-btn", href: "https://usemagpie.ai/", target: "_blank", rel: "noopener noreferrer" }, 译("安装 Magpie")) : null,
        Magpie && !已连接 ? h("button", { type: "button", className: "bpa-btn", "aria-label": 译("连接 Magpie"), disabled: !!Magpie操作,
          title: 已安装 ? 译("打开 Magpie 后点连接") : undefined, onClick: () => void 操作Magpie("connect", {}),
        }, 译("连接")) : null,
        已连接 && 查看步骤 ? h("button", { type: "button", className: "bpa-btn", disabled: !!Magpie操作,
          onClick: () => void 操作Magpie("refresh") }, 译("刷新状态")) : null);
      const 说明 = Magpie错误 || 提示;
      return h("div", { className: "bpa-roster bpm-shared-source" },
        Agent设置卡({ key: "magpie", 名: "Magpie" }, 状态字, {
          id, 打开: 展开, 切换: () => set展开(!展开), 已启用: Magpie启用 && Magpie可开启, 开关,
          详情: 连接进度(步骤, 操作, 说明 ? h("span", { role: Magpie错误 ? "alert" : "status" }, 说明) : null),
        }));
    }
    function 子代理页({ sessionId, node, 系统设置 = false, active = true }) {
      const 会话 = 系统设置 ? null : (sessionId || node?.nodeSession || node?.session || null);
      const q = 会话 ? `?session=${encodeURIComponent(会话)}` : "";
      const 外部模型目录 = 外部模型目录Of(会话);
      use界面语言(React);
      const 页面ID = React.useId();
      const 详情ID = key => `${页面ID}-${key}-settings`;
      const [value, setValue] = React.useState(null);
      const [目录, set目录] = React.useState(() => 外部模型目录.value);
      const [ACP目录, setACP目录] = React.useState({});
      const [全局目录, set全局目录] = React.useState(() => 项目模型目录.value);
      const 全局目录序 = React.useRef(0);
      const Magpie = useMagpie连接(active);
      const Magpie可用 = Magpie?.已启用 !== false && Magpie可选模型(Magpie);
      const [busy, setBusy] = React.useState("");
      const [话, set话] = React.useState({});
      const [waiting, setWaiting] = React.useState("");
      const [编辑, set编辑] = React.useState(null);
      const [展开, set展开] = React.useState(() => new Set());
      const [看目录, set看目录] = React.useState(false);
      const [搜索, set搜索] = React.useState("");
      const 已常驻 = key => value?.常驻?.[key] === true;
      const 页面 = React.useRef(null), 页面焦点 = React.useRef(null), 切页后聚焦 = React.useRef(false);
      const 切页 = 看 => {
        切页后聚焦.current = true;
        set看目录(看);
        set搜索("");
        set展开(new Set());
      };
      React.useEffect(() => {
        if (!切页后聚焦.current) return;
        切页后聚焦.current = false;
        if (页面.current) 页面.current.scrollTop = 0;
        页面焦点.current?.focus();
      }, [看目录]);
      const 要显示 = React.useRef("");
      const 展开Agent = key => {
        要显示.current = 详情ID(key);
        set展开(旧 => new Set(旧).add(key));
      };
      React.useEffect(() => {
        if (!要显示.current) return;
        globalThis.document?.getElementById(要显示.current)?.scrollIntoView({ block: "nearest", inline: "nearest" });
        要显示.current = "";
      }, [展开]);
      const [初检中, set初检中] = React.useState(true);
      // 先查程序和登录，必要时才发一条测试消息。
      const [阶段, set阶段] = React.useState({});
      const 到 = (key, name) => set阶段(old => ({ ...old, [key]: name }));
      const alive = React.useRef(true);
      React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
      const Magpie有模型 = id => Magpie可用 && Magpie.模型们.some(行 => 行.id === id);
      const 网关模型标识 = Magpie可用 ? JSON.stringify(Magpie.模型们 || []) : "";
      const 上次网关模型标识 = React.useRef("");
      React.useEffect(() => {
        if (!active || 上次网关模型标识.current === 网关模型标识) return;
        上次网关模型标识.current = 网关模型标识;
        void 读外部目录();
      }, [active, 网关模型标识]);
      React.useEffect(() => {
        if (!active) return;
        const 本次 = ++全局目录序.current;
        项目模型目录.read().then(next => {
          if (本次 === 全局目录序.current) set全局目录(next);
        }, error => {
          if (本次 === 全局目录序.current) set全局目录(上次 => ({ ...上次, ...error.目录, 错: error.message }));
        });
        return () => { 全局目录序.current++; };
      }, [active, 网关模型标识]);
      const 当前会话 = React.useRef(会话);
      当前会话.current = 会话;
      // 检测响应可能晚于保存返回：只更新就绪信息，不能拿旧配置覆盖已保存的文字。
      const 检测信息 = ({ 检查, 测试, 原生测试, 就绪, 可启用, 状态序 }) => ({ 检查, 测试, 原生测试, 就绪, 可启用, 状态序 });
      const 更新检测 = next => {
        setValue(current => current && (next.状态序 ?? 0) >= (current.状态序 ?? 0) ? { ...current, ...检测信息(next) } : current);
        try { window.dispatchEvent(new Event("blueprint-agents-readiness-changed")); } catch {}
      };
      // 检测信息留在对应卡片，整页保存信息放在页尾。
      const 可改 = 系统设置 || !!会话;
      const 说 = (key, step, text, bad = false) => set话(old => ({ ...old, [key]: text ? { step, text, bad } : null }));
      const run = async (key, step, fn) => {
        setBusy(`${key}:${step}`);
        try {
          const next = await fn();
          if (alive.current && 当前会话.current === 会话 && next) {
            if (step === "save") setValue(current => (current?.状态序 ?? 0) > (next.状态序 ?? 0) ? { ...next, ...检测信息(current) } : next);
            else 更新检测(next);
          }
          return next;
        }
        catch (error) { if (alive.current && 当前会话.current === 会话) 说(key, step, error.message, true); }
        finally { if (alive.current && 当前会话.current === 会话) setBusy(""); }
      };
      // 打开就先读设置，再当场查一遍登录；可选的模型同时去取。
      React.useEffect(() => {
        let 本次 = true;
        set编辑(null); setValue(null); set话({}); setBusy(""); setWaiting(""); set阶段({});
        set目录(外部模型目录.value); setACP目录({});
        set初检中(true);
        子代理请求(q).then(async first => {
          if (!本次) return;
          setValue(first);
          const next = await 子代理请求("/check", { session: 会话 });
          if (本次) 更新检测(next);
        }).catch(error => { if (本次) 说("page", "page", error.message, true); })
          .finally(() => { if (本次) set初检中(false); });
        外部模型目录.read().then(next => { if (本次) set目录(next); },
          error => { if (本次) set目录({ ...外部模型目录.value, ...error.目录, 错: error.message }); });
        return () => { 本次 = false; };
      }, [会话, 系统设置]);
      const 上次可见 = React.useRef(active);
      React.useEffect(() => {
        const 重开 = active && !上次可见.current;
        上次可见.current = active;
        if (!active) return;
        let 可写 = true, 次 = 0;
        const 读开关 = async (检测 = false) => {
          const 本次 = ++次;
          try {
            const next = 检测 ? await 子代理请求("/check", {}) : await 子代理请求();
            if (!可写 || 本次 !== 次) return;
            setValue(old => old ? { ...old, 开关: next.开关, 共享能力: next.共享能力, 常驻: next.常驻 } : old);
            set编辑(old => old ? { ...old, 开关: next.开关 } : old);
            更新检测(next);
          } catch (error) { if (可写 && 本次 === 次) 说("page", "ready", error.message, true); }
        };
        const 改了 = () => void 读开关();
        const 常驻改了 = event => setValue(old => old ? { ...old, 常驻: event.常驻 } : old);
        if (重开) void 读开关(true);
        window.addEventListener("blueprint-agents-changed", 改了);
        window.addEventListener(Agent常驻变更, 常驻改了);
        return () => {
          可写 = false;
          window.removeEventListener("blueprint-agents-changed", 改了);
          window.removeEventListener(Agent常驻变更, 常驻改了);
        };
      }, [会话, 系统设置, active]);
      const 基准 = value;
      const 设置 = 编辑 || 基准;
      const DSH模型 = (系统设置 ? null : 设置?.全局模型) || 全局目录?.default;
      // 主列表按目录顺序展示启用或常驻的 Agent，添加页优先显示本机已安装的 CLI。
      const Agent表 = new Map(Agent管理目录.map(item => [item.key, item]));
      for (const item of value?.目录 || []) Agent表.set(item.key, { ...Agent表.get(item.key), ...item });
      const 子代理们 = [...Agent表.values()];
      const 搜索词 = 搜索.trim().toLowerCase();
      const 可添加 = 子代理们.filter(item => item.驱动 !== "内置" && !value?.开关?.[item.key]);
      const 当前名单 = 看目录 ? 可添加.filter(item => [item.名, item.key, item.类型].some(词 => 词?.toLowerCase().includes(搜索词)))
        .sort((a, b) => Number(!!value?.检查?.[b.key]?.程序?.在) - Number(!!value?.检查?.[a.key]?.程序?.在))
        : 子代理们.filter(item => item.驱动 === "内置" || value?.开关?.[item.key] || 已常驻(item.key));
      const 可选Magpie = key => Magpie可用 && Magpie.适配执行者?.includes(key) && Magpie.模型们?.length > 0;
      const 展开的ACP = 当前名单.filter(({ key, 驱动 }) => 驱动 === "ACP" && 展开.has(key) && value?.检查?.[key]?.程序?.在
        && (可选Magpie(key) || Magpie已选(设置?.模型?.[key]?.model) || (value.检查[key].登录 !== false && !value.测试?.[key]?.需要登录))).map(item => item.key).join(",");
      const ACP设置 = JSON.stringify(展开的ACP.split(",").map(key => value?.模型?.[key] || null));
      React.useEffect(() => {
        if (!active || !展开的ACP) return;
        let 本次 = true;
        for (const key of 展开的ACP.split(",")) {
          const path = "/models?agent=" + encodeURIComponent(key) + "&refresh=1" + (q ? "&" + q.slice(1) : "");
          子代理请求(path).then(next => {
            if (本次) setACP目录(旧 => ({ ...旧, [key]: next?.[key] || {} }));
          }, error => {
            if (本次) setACP目录(旧 => ({ ...旧, [key]: { 错: error.message } }));
          });
        }
        return () => { 本次 = false; };
      }, [会话, 展开的ACP, ACP设置, value?.状态序, active, 网关模型标识]);
      // 开关和模型即时保存。失败时回到已保存的设置。
      const 最新修改 = React.useRef(null);
      const 读外部目录 = async () => {
        try {
          const next = await 外部模型目录.read();
          if (alive.current && 当前会话.current === 会话) set目录(next);
        } catch { /* 保存已经完成，目录会在下次打开时重新读取。 */ }
      };
      const 存 = (next, 开关变更 = {}) => run("page", "save", async () => {
        说("page", "save", "");
        const 原 = 可存设置(基准), 新 = 可存设置(next);
        const 改动 = { 开关: 开关变更, 模型: Object.fromEntries(Object.entries(新.模型)
          .filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(原.模型[key]))) };
        const body = { 改动, ...(JSON.stringify(新.全局模型) !== JSON.stringify(原.全局模型) ? { 全局模型: 新.全局模型 } : {}) };
        let saved;
        try { saved = 系统设置 ? await 子代理请求("/defaults", body) : await 子代理请求("/save", { session: 会话, ...body }); }
        catch (error) {
          const 启用项 = Object.keys(开关变更).find(key => key !== "dsh" && 开关变更[key]);
          const 实际 = body.全局模型 || 启用项 ? await 子代理请求(q).catch(() => null) : null;
          if (alive.current && 当前会话.current === 会话 && 最新修改.current === next) {
            set编辑(null);
            if (启用项) {
              if (实际) 更新检测(实际);
              展开Agent(启用项);
              说(启用项, "ready", error.message, true);
              return;
            }
            if (实际) setValue(current => ({ ...current, 全局模型: 实际.全局模型 }));
          }
          throw error;
        }
        if (alive.current && 当前会话.current === 会话) {
          if (最新修改.current === next) set编辑(null);
          if (saved.默认保存错误) 说("page", "save", 译("项目已保存，新建默认保存失败：{error}", { error: saved.默认保存错误 }), true);
          else 说("page", "save", 译("已保存"));
          if ("codex" in 改动.模型 || "claudeCode" in 改动.模型) void 读外部目录();
        }
        // 顶栏的额度（11-30 用户：「我把外置节点关掉，上面的剩余额度也消失，打开就出现」）：存好了就告诉它马上重查开着哪家，不等它每分钟那一次。
        if (Object.keys(开关变更).length) try { window.dispatchEvent(new Event("blueprint-agents-changed")); } catch {}
        return saved;
      });
      const 改设置 = (next, 开关变更) => { 最新修改.current = next; set编辑(next); return 存(next, 开关变更); };
      const 改系统模型 = 模型 => run("page", "save", async () => {
        说("page", "save", "");
        const 存下的 = await 模型请求("connections/default", 模型);
        if (alive.current && 当前会话.current === 会话) {
          全局目录序.current++;
          set全局目录(旧 => ({ ...旧, default: 存下的 }));
          说("page", "save", 译("已保存"));
        }
      });
      // 在终端里登录时，每 4 秒查一次，登上就停；最多等 3 分钟。
      React.useEffect(() => {
        if (!waiting) return;
        let rounds = 0;
        const timer = setInterval(async () => {
          rounds++;
          const next = await 子代理请求("/check", { session: 会话 }).catch(() => null);
          if (!alive.current || 当前会话.current !== 会话) return;
          if (next) 更新检测(next);
          const done = next?.检查?.[waiting]?.登录 === true;
          if (done || rounds >= 45) {
            setWaiting("");
            if (done) void 检测(waiting);
            else 说(waiting, "ready", 译("还没看到登录成功，登录完点「检测」"), true);
          }
        }, 4000);
        return () => clearInterval(timer);
      }, [waiting]);
      const toggle = (item, on) => {
        说(item.key, "ready", "");
        return 改设置({ ...设置, 开关: { ...设置.开关, [item.key]: on } }, { [item.key]: on });
      };
      const 启用 = async item => {
        const saved = await toggle(item, true);
        if (saved?.开关?.[item.key] && alive.current && 当前会话.current === 会话) 切页(false);
      };
      // 去登录：开终端跑原生登录。本来没登录的，每 4 秒查一次，登上就自动再检测；
      // 状态显示登着、是测试说登录失效的，查登录状态看不出区别，让用户登完自己点「检测」。
      const login = (item, region) => run(item.key, "ready", async () => {
        const 已登录 = value?.检查?.[item.key]?.登录 === true;
        try { await 子代理请求("/login", { key: item.key, region }); }
        catch (error) {
          const 命令 = region ? "" : value?.检查?.[item.key]?.登录命令;
          if (命令) throw new Error(error.message + 译("：") + 命令);
          throw error;
        }
        if (!alive.current || 当前会话.current !== 会话) return;
        if (!已登录 && item.驱动 !== "ACP") setWaiting(item.key);
        说(item.key, "login", 已登录 || item.驱动 === "ACP" ? 登录提示Of(item) : "");
        return 子代理请求(q);
      });
      // 安装（11-30）：dsh 不随装 Codex、Claude Code。请 dsh 装和当前版本同一份的提供方包（只装包、不启用官方插件），装完后台重新检测这一家。
      const install = item => run(item.key, "ready", async () => {
        说(item.key, "ready", 译("正在安装，要下载一会儿……"));
        const next = await 子代理请求("/install", { key: item.key, session: 会话 });
        if (!alive.current || 当前会话.current !== 会话) return;
        说(item.key, "ready", next?.安装?.要重启 ? 译("装好了，退出 DeepSeek Harness 再打开后生效") : "");
        return next;
      });
      async function 检测(key, 只刷新 = false) {
        说(key, "ready", "");
        到(key, "程序");
        try {
          const next = await 子代理请求("/check", { key, session: 会话 });
          if (!alive.current || 当前会话.current !== 会话) return;
          更新检测(next);
          const c = next?.检查?.[key];
          if (!c) throw new Error(译("服务未返回此 Agent 的检测结果。"));
          if (只刷新 || !c.程序?.在) return;
          const ACP = 子代理们.some(item => item.key === key && item.驱动 === "ACP");
          const 已选 = 设置?.模型?.[key] || {};
          const 选的 = Magpie已选(已选.model) ? {} : 已选;
          if (c.登录 !== true && !(ACP && c.登录 == null)) return;
          到(key, "测试");
          const after = await 子代理请求("/try", { key, session: 会话, model: 选的.model || "", effort: 选的.effort || "" });
          if (alive.current && 当前会话.current === 会话) 更新检测(after);
        } catch (error) { if (alive.current && 当前会话.current === 会话) 说(key, "ready", error.message, true); }
        finally { if (alive.current && 当前会话.current === 会话) 到(key, ""); }
      }
      const 选模型 = (item, model, effort) => {
        说(item.key, "model", "");
        改设置({ ...设置, 模型: { ...设置.模型, [item.key]: { model, effort } } });
      };
      const 档名 = effort => effort === "off" ? 译("关闭思考") : effort === "default" ? 译("模型默认") : effort[0].toUpperCase() + effort.slice(1);
      const 模型选择 = (item, 灰 = false) => {
        const 选的 = 设置?.模型?.[item.key] || {}, 关 = 灰 || !value || !!busy || !可改;
        const ACP = item.驱动 === "ACP";
        const 目 = ACP ? ACP目录[item.key] : 目录?.[item.key], 当前 = 目?.当前;
        const 原生 = (目?.模型们 || []).filter(row => row.id && row.来源 !== "magpie");
        const 代理目录 = new Map((目?.模型们 || []).filter(行 => 行.来源 === "magpie").map(行 => [行.id, 行]));
        const 网关 = 可选Magpie(item.key) ? Magpie.模型们.map(行 => 代理目录.get(行.id) || { ...行, 档们: [] }) : [];
        const 模型们 = [...原生, ...网关];
        const 当前匹配 = 目?.设置 && 目.设置.model === (选的.model || "") && 目.设置.effort === (选的.effort || "");
        const 模型 = (当前匹配 ? 当前?.model : "") || 选的.model || 当前?.model || "";
        const 来自Magpie = Magpie已选(模型);
        const 该模型 = 模型们.find(row => row.id === 模型);
        const 配置模型 = 该模型 || (当前匹配 ? 模型们.find(row => row.id === 选的.model) : null);
        const 档 = (当前匹配 ? 当前?.effort : "") || 选的.effort || (模型 === 当前?.model ? 当前.effort : "") || 配置模型?.默认档 || "";
        const 档们 = (配置模型?.档们 ?? (来自Magpie || (ACP && 模型 !== 当前?.model) ? [] : 目?.档们) ?? []).filter(Boolean);
        const 有目录 = 模型们.length > 0 || 来自Magpie;
        const 错 = 目?.错 || (!ACP && (!目 || item.key === "codex") ? 目录?.错 : "");
        const 档位占位 = 档们.length ? 译("模型默认") : !目 && !错 && !灰 ? 译("正在读模型…")
          : 目 && !错 && (该模型 || (模型 && 当前?.model === 模型)) ? 译("未提供档位") : 译("未读取到");
        const 提示 = 来自Magpie && Magpie && !该模型 ? 译("此 Magpie 模型暂不可用，也可以改选原生模型。")
          : ACP && 灰 ? "" : 错 ? (有目录 ? 译("模型列表加载失败，仍显示上次的列表：{error}", { error: 错 }) : 译("模型列表加载失败：{error}", { error: 错 })) : !目 ? 译("正在加载模型列表…") : "";
        const 换模型 = model => {
          if (model === 模型 || (!model && !来自Magpie)) return;
          const row = 模型们.find(row => row.id === model);
          const effort = ACP || row?.来源 === "magpie" || 来自Magpie ? "" : item.key === "codex" ? row?.默认档 || "" : 选的.effort || "";
          选模型(item, model, effort);
        };
        return h(React.Fragment, null, h("span", { className: "bpa-pick", "aria-busy": !目 && !错 && (!ACP || !灰) },
          h("select", { "aria-label": 译("{name}用的模型", { name: item.名 }), title: 译("模型"),
            value: 模型, disabled: 关 || !有目录, onChange: event => 换模型(event.target.value) },
            [...(!该模型 ? [h("option", { key: 模型 || "未读", value: 模型, disabled: true }, 来自Magpie ? "Magpie · " + 模型.slice(7) : 模型 || 译("未读取到"))] : []),
              ...原生.map(row => h("option", { key: row.id, value: row.id }, row.名字 === "原生默认模型" ? 译("原生默认模型") : row.名字 || row.id)),
              ...(网关.length ? [h("optgroup", { key: "magpie", label: "Magpie" }, 网关.map(row => h("option", { key: row.id, value: row.id }, row.名字 || row.id)))] : [])]),
          h("select", { "aria-label": 译("{name}的思考程度", { name: item.名 }), title: 译("思考程度"), value: 档,
            disabled: 关 || !档们.length,
            onChange: event => { if (event.target.value && event.target.value !== 档) 选模型(item, 选的.model || "", event.target.value); } },
            !档们.includes(档) ? h("option", { key: 档 || "未读", value: 档, disabled: true }, 档 ? 档名(档) : 档位占位) : null,
            ...档们.map(effort => h("option", { key: effort, value: effort }, 档名(effort))))),
          来自Magpie ? 按钮(译("恢复为 Agent 默认"), () => 换模型(""), 关) : null,
          提示 ? h("span", { className: "bpa-note", role: "status" }, 提示) : null);
      };
      // 系统设置服务原生 DSH 会话，项目里只提供新节点的模型建议。
      const 全局选择 = () => {
        const 值 = DSH模型, 有目录 = !!全局目录?.groups?.some(group => group.models?.length), 关 = !value || !!busy || !可改 || !有目录;
        const 单 = [];
        for (const g of 全局目录?.groups || []) {
          if (g.id === "blueprint-magpie" && !Magpie可用) continue;
          for (const m of g.models || [])
            单.push({ provider: g.id, model: m.id, 名字: m.name || m.id, 档们: (m.reasoning && m.reasoning.efforts) || [] });
        }
        let 当前 = 值 ? 单.find(x => x.provider === 值.provider && x.model === 值.model) : null;
        const 网关不可用 = 值?.provider === "blueprint-magpie" && !当前;
        if (值 && !当前) {
          当前 = { provider: 值.provider, model: 值.model, 名字: 值.model, 档们: [], disabled: 网关不可用 };
          单.unshift(当前);
        }
        const 档们 = 当前?.档们?.length ? 当前.档们 : (值?.reasoningEffort ? [{ id: 值.reasoningEffort }] : []);
        const 改 = (provider, model, effort) => {
          const 全局模型 = { provider, model, ...(effort ? { reasoningEffort: effort } : {}) };
          if (系统设置) 改系统模型(全局模型);
          else 改设置({ ...设置, 全局模型 });
        };
        const 换模型 = key => {
          const 选 = 单.find(x => `${x.provider}|${x.model}` === key);
          if (!选) return;
          // 换了模型，原来那档新模型也有就留着，没有就用它的默认档。
          const 档 = 系统设置 && 选.档们.some(x => x.id === 值?.reasoningEffort) ? 值.reasoningEffort : "";
          改(选.provider, 选.model, 档);
        };
        const 原生 = 单.filter(x => x.provider !== "blueprint-magpie");
        const 网关 = 单.filter(x => x.provider === "blueprint-magpie");
        const 选项 = x => h("option", { key: `${x.provider}|${x.model}`, value: `${x.provider}|${x.model}`, disabled: x.disabled }, x.名字);
        return h(React.Fragment, null, h("span", { className: "bpa-pick", "aria-busy": !有目录 && !全局目录?.错 },
          h("select", { "aria-label": 系统设置 ? 译("DSH 直接对话的默认模型") : 译("新节点的建议模型"), title: 全局目录?.错 ? 译("查不到可选的模型：{error}", { error: 全局目录.错 }) : 译("模型"), value: 当前 ? `${当前.provider}|${当前.model}` : "", disabled: 关, onChange: event => 换模型(event.target.value) },
            [!当前 ? h("option", { key: "无", value: "" }, 译("还没选模型")) : null, ...原生.map(选项),
              ...(网关.length ? [h("optgroup", { key: "magpie", label: "Magpie" }, 网关.map(选项))] : [])]),
          系统设置 ? h("select", { "aria-label": 译("DSH agent 的思考程度"), title: 译("思考程度"), value: 值?.reasoningEffort || "", disabled: 关 || !当前 || 网关不可用, onChange: event => 改(当前.provider, 当前.model, event.target.value) },
            [!值?.reasoningEffort ? h("option", { key: "default", value: "" }, 译("模型默认")) : null,
              ...档们.map(x => h("option", { key: x.id, value: x.id }, x.id))]) : null),
          网关不可用 && Magpie ? h("span", { className: "bpa-note", role: "status" }, 译("此 Magpie 模型暂不可用，也可以改选原生模型。"))
            : 全局目录?.错 || !有目录 ? h("span", { className: "bpa-note", role: "status" }, 全局目录?.错 ? (有目录 ? 译("模型列表加载失败，仍显示上次的列表：{error}", { error: 全局目录.错 }) : 译("模型列表加载失败：{error}", { error: 全局目录.错 })) : 译("正在加载模型列表…")) : null);
      };
      const 按钮 = (文字, onClick, disabled = false, label) => h("button", {
        type: "button", className: "bpa-btn",
        disabled: !!busy || disabled, onClick, "aria-label": label,
      }, 文字);
      const 拨钮 = (item, on, { disabled, title }) => h("button", {
        type: "button", role: "switch", className: "bpa-switch", "aria-checked": on,
        "aria-label": item.key === "dsh" ? 译("允许 Blueprint 把活交给 DSH agent") : 译("允许 Blueprint 把活交给 {name}", { name: item.名 }),
        title, disabled: !value || !!busy || !可改 || disabled,
        onClick: () => toggle(item, !on),
      }, h("i", { "aria-hidden": true }));
      const 工具共享 = item => {
        const on = value?.共享能力?.[item.key] !== false;
        const id = `${页面ID}-${item.key}`;
        return h("div", { key: "share-tools", className: "bpa-share" },
          h("div", { className: "bpa-share-copy" },
            h("label", { htmlFor: id }, 译("共享 Blueprint 工具")),
            h("p", { id: `${id}-description` }, 译("允许此 Agent 在本机所有项目中使用分工、纸条和媒体工具。"))),
          h("button", { id, type: "button", role: "switch", className: "bpa-switch", "aria-checked": on,
            "aria-describedby": `${id}-description`, disabled: !value || !!busy, onClick: () => run("page", "save", async () => {
              说("page", "save", "");
              const saved = await 子代理请求("/switch", { session: 会话, key: "共享能力", agent: item.key, on: !on });
              if (alive.current && 当前会话.current === 会话) 说("page", "save", 译("已保存"));
              return saved;
            }),
          }, h("i", { "aria-hidden": true })));
      };
      const 改常驻 = (key, on) => run(key, "pin", async () => {
        说(key, "pin", "");
        const next = await 子代理请求("/switch", { key: "常驻", agent: key, on, session: 会话 });
        if (alive.current && 当前会话.current === 会话) setValue(old => old ? { ...old, 常驻: next.常驻 } : old);
        window.dispatchEvent(Object.assign(new Event(Agent常驻变更), { 常驻: next.常驻 }));
      });
      const 常驻框 = item => 看目录 || 已常驻(item.key) ? h("label", { className: "bpa-pin", title: 译("常驻") },
        h("input", { type: "checkbox", checked: 已常驻(item.key), disabled: !value || !!busy,
          "aria-label": 译("常驻 {name}", { name: item.名 }), onChange: event => 改常驻(item.key, event.target.checked) })) : null;
      const 行 = (item, 状态字, 选项) => Agent设置卡(item, 状态字, {
        ...选项, id: 详情ID(item.key), 打开: 展开.has(item.key),
        切换: () => set展开(旧 => {
          const 新 = new Set(旧);
          if (!新.delete(item.key)) 新.add(item.key);
          return 新;
        }),
      });
      const 内置行 = item => {
        const 外部开着 = 子代理们.some(x => x.驱动 !== "内置" && 设置?.开关?.[x.key]);
        const on = !外部开着 || 设置?.开关?.[item.key] !== false;
        const 提示 = !可改 ? 译("先打开一个项目") : !外部开着 ? 译("至少保留一个 Agent 启用。") : !on ? 译("DeepSeek Harness 仍可拆分和安排工作。") : "";
        const 模型名 = 全局目录?.groups?.find(group => group.id === DSH模型?.provider)?.models?.find(row => row.id === DSH模型?.model)?.name;
        return 行(item, on ? 模型名 || DSH模型?.model || 译("已启用") : 译("未打开"), {
          已启用: on,
          开关: 拨钮(item, on, { disabled: !外部开着, title: 提示 }),
          详情: 设置行(系统设置 ? 译("默认模型") : 译("新节点的建议模型"), 全局选择()),
        });
      };
      const 外部行 = item => {
        const { key } = item, ACP = item.驱动 === "ACP";
        const c = value?.检查?.[key], on = !!设置?.开关?.[key];
        const 查着 = !!阶段[key], 等登录 = waiting === key, 安装中 = busy === key + ":ready" && !!c && !c.程序?.在;
        const 有程序 = c?.程序?.在 === true, 登录亮 = 有程序 && c.登录 === true;
        const { model, effort } = 设置?.模型?.[key] || {};
        const 走Magpie = Magpie已选(model);
        const Magpie模型可用 = Magpie有模型(model);
        const 选中模型测试 = value?.测试?.[key];
        const 共享模型测试 = 走Magpie && 选中模型测试?.model === model ? 选中模型测试 : null;
        const 测 = value?.原生测试 ? value.原生测试[key] : 共享模型测试 ? null : 选中模型测试;
        const 原生就绪 = 走Magpie ? 有程序 && (登录亮 || (ACP && c.登录 == null)) && 测?.通过 === true
          : value?.就绪?.[key] === true;
        const 可启用 = 有程序 && (value?.可启用?.[key] ?? (原生就绪 || 共享模型测试?.通过 === true));
        const 要登录 = 有程序 && (测?.需要登录 === true || c.登录 === false || (!ACP && !登录亮));
        const 禁用操作 = 查着 || 等登录;
        const 登录已打开 = 话[key]?.step === "login";
        const 运行消息 = (登录已打开 || ["ready", "pin"].includes(话[key]?.step)) && 话[key].text ? 话[key] : null;
        const 后端有Agent = value?.目录?.some(项 => 项.key === key) ?? Object.hasOwn(value?.开关 || {}, key);
        const 需重启 = !!item.安装页 && !!value && !c && (!后端有Agent || 运行消息?.text === "没有这家 Agent");
        const 未知状态 = 需重启 ? 译("需重启") : 初检中 ? 译("检测中…") : 译("状态暂不可用");
        const 未安装 = !!c && !有程序;
        const 安装CLI = item.安装目标 === "CLI";
        const 缺程序状态 = 安装CLI ? 译("未安装 CLI") : 译("未安装");
        const 模型目录 = ACP ? ACP目录[key] : 目录?.[key];
        const 模型ID = model || 模型目录?.当前?.model;
        const 模型名 = 模型目录?.模型们?.find(row => row.id === 模型ID)?.名字;
        const 模型摘要 = 模型名 === "原生默认模型" || 模型ID === "blueprint:agent-default" ? 译("原生默认模型") : 模型名 || 模型ID;
        const 状态字 = 安装中 ? 译("安装中…") : 查着 ? 译("检测中…") : 等登录 ? 译("等待登录…")
          : 需重启 ? 未知状态 : 未安装 ? 缺程序状态 : 可启用 ? 模型摘要 || (on ? 译("已启用") : 看目录 ? "" : 译("未打开"))
          : !c ? 未知状态
          : 要登录 ? 译("待登录") : 测?.通过 === false ? 译("检测未通过") : 译("待检测");
        const 检测钮 = (只刷新 = false) => 按钮(!c ? 译("重试") : 只刷新 ? 译("刷新状态") : 译("检测"),
          () => 检测(key, 只刷新), !value || 禁用操作 || (!c && 初检中));
        const 登录钮 = (文字, region) => 按钮(文字, () => login(item, region), 禁用操作);
        const 安装钮 = () => item.安装页
          ? h("a", { className: "bpa-btn", href: item.安装页, target: "_blank", rel: "noopener noreferrer", title: 译("安装指南") }, 安装CLI ? 译("安装 CLI") : 译("安装"))
          : 按钮(译("安装"), () => install(item), 禁用操作);
        const 修复 = 安装中 || 禁用操作 ? null
          : 需重启 ? 安装钮()
          : !c ? (value && !初检中 ? 检测钮(true) : null)
          : !有程序 ? 安装钮() : 登录已打开 ? 检测钮()
          : 要登录 ? 登录钮(on ? 译("重新登录") : 译("登录")) : !可启用 ? 检测钮() : null;
        const 主操作 = 看目录 && 可启用 && !禁用操作
          ? 按钮(译("启用"), () => 启用(item), !可改, 译("启用 {name}", { name: item.名 }))
          : !可启用 ? 修复 : null;
        const 查程序 = 阶段[key] === "程序" || (!c && 初检中 && !需重启), 试跑中 = 阶段[key] === "测试";
        const 程序通过 = 有程序 && !查程序;
        const 登录通过 = 程序通过 && !要登录 && !等登录 && (登录亮 || 原生就绪);
        const 可试跑 = 程序通过 && !要登录 && !等登录;
        const 测试通过 = 原生就绪 && !禁用操作;
        const 程序状态 = 安装中 ? 译("安装中…") : 查程序 ? 译("检测中…") : !c ? 未知状态 : 有程序 ? 译("已安装") : 缺程序状态;
        const 登录状态 = 登录通过 ? 译("已登录") : 等登录 ? 译("等待登录…")
          : !程序通过 || 测?.需要登录 || c.登录 === false ? 译("待登录") : 译("登录状态未知");
        const 测试状态 = 试跑中 ? 译("测试中…") : 测试通过 ? 译("测试通过")
          : 可试跑 && 测?.通过 === false ? 译("检测未通过") : 译("待测试");
        const 消息 = 需重启 ? null : 运行消息;
        const 测试提示 = 测?.需要登录 && item.登录提示 ? 登录提示Of(item) : 测?.说明;
        // 登录状态未知的 ACP Agent 要试跑一轮，才能确认用户在终端登录后是否已可用。
        const 只刷新 = !有程序 || (要登录 && (!ACP || c.登录 != null));
        const 检测信息 = 需重启 ? 译("重启 Blueprint 后可检测此 Agent。")
          : !c ? (!初检中 && !查着 && !消息 ? 译("服务未返回此 Agent 的检测结果。") : "") : !有程序 ? c.程序?.说明 : 测?.通过 === false ? 测试提示
          : !ACP && c.登录 == null ? c.说明 : "";
        const 账号状态 = 走Magpie ? 译("原生账号：{status}", { status: 登录状态 }) : 登录状态;
        const 步骤 = h(React.Fragment, null,
          连接步骤(程序状态, 程序通过, !程序通过, 查程序 || 安装中, 程序通过 ? c.程序.版本 : ""),
          连接步骤(账号状态, 登录通过, 程序通过 && (要登录 || 等登录), 等登录),
          连接步骤(测试状态, 测试通过, 可试跑 && !测试通过, 试跑中));
        const 操作 = h("div", { className: "bpa-diagnostics-actions" },
          有程序 && key === "kimiCode" ? 登录钮(译("中国大陆登录"), "mainland-cn") : null,
          有程序 && (!要登录 || 登录已打开) ? 登录钮(ACP && !原生就绪 ? 译("登录") : 译("重新登录")) : null,
          !需重启 && (原生就绪 || 要登录 || 未安装 || !主操作) ? 检测钮(只刷新) : null);
        const 模型消息 = 话[key]?.step === "model" ? 话[key].text : null;
        const 模型检测 = 走Magpie && Magpie模型可用 && 有程序 ? h("div", { className: "bpa-model-check" },
          h("span", { role: 模型消息 ? "alert" : "status" }, 模型消息 || (共享模型测试?.通过 === true ? 译("模型测试通过")
            : 共享模型测试?.通过 === false ? 译("模型测试未通过") : 译("模型待测试"))),
          按钮(busy === key + ":model" ? 译("测试中…") : 译("检测模型"), () => run(key, "model", () => {
            说(key, "model", "");
            return 子代理请求("/try", { key, session: 会话, model, effort: effort || "" });
          }), 禁用操作)) : null;
        const 开关 = 看目录 || (!on && !可启用) ? null : 拨钮(item, on, { disabled: 查着, title: !可改 ? 译("先打开一个项目") : "" });
        const 详情 = [
          有程序 ? 设置行(on ? 译("新节点的建议模型") : 译("测试模型"), 模型选择(item, 查着 || (!走Magpie && !可选Magpie(key)
            && (ACP ? 要登录 : !登录亮))), 模型检测) : null,
          工具共享(item),
          主操作 && 开关 ? 设置行(译("启用"), 开关) : null,
          诊断(连接进度(步骤, 操作, 检测信息)),
        ];
        return 行(item, 状态字, { 已启用: on && 可启用 && !禁用操作, 开关: 主操作 ? null : 开关, 主操作, 常驻框: 常驻框(item), 详情, 消息 });
      };
      const 保存状态 = busy === "page:save" ? 译("保存中…") : 话.page?.step === "save" && !话.page.bad ? 话.page.text : "";
      return h("div", { className: "bpa-page", ref: 页面 },
        h("header", { className: "bpa-page-head" },
          看目录 ? h("button", { type: "button", onClick: () => 切页(false) }, 译("返回")) : null,
          h("h2", { className: "bpa-title" }, 看目录 ? 译("添加 Agent") : 译("Agent 管理")),
          看目录 ? null : h("button", { type: "button", className: "bpa-add", ref: 页面焦点, onClick: () => 切页(true) },
            h("span", { "aria-hidden": true }, "+"), 译("添加 Agent"))),
        看目录 ? h("div", { className: "bpa-catalog-tools" },
          h("input", { type: "search", value: 搜索, ref: 页面焦点, "aria-label": 译("搜索 Agent"), placeholder: 译("搜索 Agent"),
            onChange: event => set搜索(event.target.value) }),
          按钮(busy === "page:ready" ? 译("检测中…") : 译("刷新状态"), () => {
            说("page", "ready", "");
            return run("page", "ready", () => 子代理请求("/check", { session: 会话 }));
          }, !value || 初检中)) : null,
        value?.错 || 话.page?.bad ? h("p", { className: "bpa-error", role: "alert" }, value?.错 || 话.page.text) : null,
        当前名单.length ? h("div", { className: "bpa-roster" }, 当前名单.map(item => {
          if (item.驱动 === "内置") return 内置行(item);
          if (item.驱动 === "待接入") return 行(item, 译("待接入"));
          return 外部行(item);
        })) : h("p", { className: "bpa-empty", role: "status" }, 搜索词 ? 译("没有匹配的 Agent") : 译("没有可添加的 Agent")),
        h("span", { className: "bpa-save", role: "status" }, 保存状态));
    }
