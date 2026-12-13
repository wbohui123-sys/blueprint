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
      if (!data.ok) throw new Error(data.message || 译("操作失败"));
      return data.value;
    }
    // DSH 卡的模型走跟图纸顶上全局模型同一条路：dsh 的模型目录和 模型.改。
    async function 全局模型请求(method, payload = {}) {
      const response = await fetch("/studio/api/rpc", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ method, payload }) });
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
        () => 子代理请求("/models?refresh=1" + q), next => !!next?.codex?.模型们?.length));
      return 外部模型目录们.get(q);
    }
    const 项目模型目录 = 缓存模型目录("blueprint.project-models", () => 全局模型请求("llm.models"), next => !!next?.groups?.some(group => group.models?.length));
    const 可存设置 = value => ({ 模型: value?.模型,
      ...(value?.全局模型 ? { 全局模型: { provider: value.全局模型.provider, model: value.全局模型.model, ...(value.全局模型.reasoningEffort ? { reasoningEffort: value.全局模型.reasoningEffort } : {}) } } : {}) });
    const 登录提示Of = item => item.key === "pi" ? 译("在 Pi 终端输入 /login，选择 OpenCode Go、GitHub Copilot 或其他服务，再回到这里检测。")
      : item.登录提示 || 译("已打开终端，登录后点「检测」");
    const Magpie已选 = model => typeof model === "string" && model.startsWith("magpie:");
    function 设置行(标题, 内容, 操作 = null) {
      return h("div", { key: 标题, className: "bpa-field" },
        h("span", { className: "bpa-k" }, 标题),
        h("div", { className: "bpa-v" }, 内容, 操作));
    }
    function 子代理页({ sessionId, node, 新项目, active = true }) {
      const 会话 = 新项目 ? null : (sessionId || node?.nodeSession || node?.session || null);
      const q = 会话 ? `?session=${encodeURIComponent(会话)}` : "";
      const 外部模型目录 = 外部模型目录Of(会话);
      use界面语言(React);
      const 共享设置ID = React.useId();
      const [value, setValue] = React.useState(null);
      const [目录, set目录] = React.useState(() => 外部模型目录.value);
      const [ACP目录, setACP目录] = React.useState({});
      const [全局目录, set全局目录] = React.useState(() => 项目模型目录.value);
      const [Magpie, setMagpie] = React.useState(null);
      const [Magpie操作, setMagpie操作] = React.useState("");
      const [Magpie错误, setMagpie错误] = React.useState("");
      const [busy, setBusy] = React.useState("");
      const [话, set话] = React.useState({});
      const [waiting, setWaiting] = React.useState("");
      const [编辑, set编辑] = React.useState(null);
      const [展开, set展开] = React.useState(() => new Set());
      const [初检中, set初检中] = React.useState(true);
      // 先查程序和登录，必要时才发一条测试消息。
      const [阶段, set阶段] = React.useState({});
      const 到 = (key, name) => set阶段(old => ({ ...old, [key]: name }));
      const alive = React.useRef(true);
      const Magpie手动序 = React.useRef(0);
      const Magpie在操作 = React.useRef(false);
      React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
      React.useEffect(() => {
        if (!active) return;
        let 本次 = true;
        const 查 = () => {
          if (Magpie在操作.current) return;
          const 手动序 = ++Magpie手动序.current;
          const 可写 = () => 本次 && 手动序 === Magpie手动序.current;
          子代理请求("/magpie?refresh=1").then(结果 => { if (可写()) setMagpie(结果); },
            () => { if (可写()) setMagpie(旧 => 旧 ?? { 已连接: false }); });
        };
        查();
        window.addEventListener("focus", 查);
        return () => { 本次 = false; window.removeEventListener("focus", 查); };
      }, [active]);
      const Magpie启用 = Magpie?.已启用 !== false;
      const Magpie可用 = Magpie启用 && Magpie?.已连接 === true && !Magpie.目录失败;
      const 网关模型标识 = Magpie可用 ? JSON.stringify(Magpie.模型们 || []) : "";
      const 上次网关模型标识 = React.useRef(JSON.stringify([true, ""]));
      React.useEffect(() => {
        const 标识 = JSON.stringify([Magpie启用, 网关模型标识]);
        if (上次网关模型标识.current === 标识) return;
        上次网关模型标识.current = 标识;
        if (!新项目) 项目模型目录.read().then(next => { if (alive.current) set全局目录(next); }).catch(() => {});
        window.dispatchEvent(new Event("blueprint-agents-readiness-changed"));
        window.dispatchEvent(new Event("blueprint-models-changed"));
      }, [网关模型标识, Magpie启用, 新项目]);
      const 操作Magpie = async (操作, body) => {
        if (Magpie在操作.current) return;
        Magpie手动序.current++;
        Magpie在操作.current = true;
        setMagpie操作(操作); setMagpie错误("");
        try {
          const 结果 = await 子代理请求("/magpie/" + 操作, body);
          if (alive.current) {
            setMagpie(结果);
            if (结果.已连接) void 读外部目录();
          }
        } catch (error) { if (alive.current) setMagpie错误(error.message); }
        finally { Magpie在操作.current = false; if (alive.current) setMagpie操作(""); }
      };
      const 当前会话 = React.useRef(会话);
      当前会话.current = 会话;
      // 检测响应可能晚于保存返回：只更新就绪信息，不能拿旧配置覆盖已保存的文字。
      const 检测信息 = ({ 检查, 测试, 就绪, 状态序 }) => ({ 检查, 测试, 就绪, 状态序 });
      const 更新检测 = next => {
        setValue(current => current && (next.状态序 ?? 0) >= (current.状态序 ?? 0) ? { ...current, ...检测信息(next) } : current);
        try { window.dispatchEvent(new Event("blueprint-agents-readiness-changed")); } catch {}
      };
      // 检测信息留在对应卡片，整页保存信息放在页尾。
      const 可改 = !!新项目 || !!会话;
      const 说 = (key, step, text, bad = false) => set话(old => ({ ...old, [key]: text ? { step, text, bad } : null }));
      const run = async (key, step, fn) => {
        setBusy(`${key}:${step}`);
        try {
          const next = await fn();
          if (alive.current && 当前会话.current === 会话 && next) {
            if (step === "save") setValue(current => (current?.状态序 ?? 0) > (next.状态序 ?? 0) ? { ...next, ...检测信息(current) } : next);
            else 更新检测(next);
          }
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
        if (!新项目) 项目模型目录.read().then(next => { if (本次) set全局目录(next); },
          error => { if (本次) set全局目录({ ...项目模型目录.value, 错: error.message }); });
        return () => { 本次 = false; };
      }, [会话, 新项目]);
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
            setValue(old => old ? { ...old, 开关: next.开关, 共享能力: next.共享能力 } : old);
            set编辑(old => old ? { ...old, 开关: next.开关 } : old);
            更新检测(next);
          } catch (error) { if (可写 && 本次 === 次) 说("page", "ready", error.message, true); }
        };
        const 改了 = () => void 读开关();
        if (重开) void 读开关(true);
        if (typeof window !== "undefined") window.addEventListener("blueprint-agents-changed", 改了);
        return () => { 可写 = false; if (typeof window !== "undefined") window.removeEventListener("blueprint-agents-changed", 改了); };
      }, [会话, 新项目, active]);
      const 基准 = value;
      const 设置 = 编辑 || 基准;
      const Agent表 = new Map(Agent管理目录.map(item => [item.key, item]));
      for (const item of value?.目录 || []) Agent表.set(item.key, { ...Agent表.get(item.key), ...item });
      const 子代理们 = [...Agent表.values()];
      const 可选Magpie = key => Magpie可用 && Magpie.适配执行者?.includes(key) && Magpie.模型们?.length > 0;
      const 展开的ACP = 子代理们.filter(({ key, 驱动 }) => 驱动 === "ACP" && 展开.has(key) && value?.检查?.[key]?.程序?.在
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
        try { saved = 新项目 ? await 子代理请求("/defaults", body) : await 子代理请求("/save", { session: 会话, ...body }); }
        catch (error) {
          const 实际 = body.全局模型 ? await 子代理请求(q).catch(() => null) : null;
          if (alive.current && 当前会话.current === 会话 && 最新修改.current === next) {
            if (实际) setValue(current => ({ ...current, 全局模型: 实际.全局模型 }));
            set编辑(null);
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
      const 改设置 = (next, 开关变更) => { 最新修改.current = next; set编辑(next); 存(next, 开关变更); };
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
      const toggle = (item, on) => 改设置({ ...设置, 开关: { ...设置.开关, [item.key]: on } }, { [item.key]: on });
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
        说(item.key, "ready", 已登录 || item.驱动 === "ACP" ? 登录提示Of(item) : "");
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
          const 选的 = 设置?.模型?.[key] || {};
          if (c.登录 !== true && !(ACP && c.登录 == null) && !Magpie已选(选的.model)) return;
          到(key, "测试");
          const after = await 子代理请求("/try", { key, session: 会话, model: 选的.model || "", effort: 选的.effort || "" });
          if (alive.current && 当前会话.current === 会话) 更新检测(after);
        } catch (error) { if (alive.current && 当前会话.current === 会话) 说(key, "ready", error.message, true); }
        finally { if (alive.current && 当前会话.current === 会话) 到(key, ""); }
      }
      const 选模型 = (item, model, effort) => 改设置({ ...设置, 模型: { ...设置.模型, [item.key]: { model, effort } } });
      const 档名 = effort => effort === "off" ? 译("关闭思考") : effort ? effort[0].toUpperCase() + effort.slice(1) : 译("未读取到");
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
        const 档们 = (配置模型?.档们 ?? (来自Magpie || (ACP && 模型 !== 当前?.model) ? [] : 目?.档们) ?? []).filter(effort => effort && effort !== "default");
        const 有目录 = 模型们.length > 0 || 来自Magpie, 错 = 目?.错 || (item.key === "codex" ? 目录?.错 : "");
        const 提示 = 来自Magpie && Magpie && !该模型 ? 译("此 Magpie 模型暂不可用，也可以改选原生模型。")
          : ACP && 灰 ? "" : 错 ? (有目录 ? 译("模型列表加载失败，仍显示上次的列表：{error}", { error: 错 }) : 译("模型列表加载失败：{error}", { error: 错 })) : !目 ? 译("正在加载模型列表…") : "";
        const 换模型 = model => {
          if (model === 模型 || (!model && !来自Magpie)) return;
          const row = 模型们.find(row => row.id === model);
          const effort = ACP || row?.来源 === "magpie" || 来自Magpie ? "" : item.key === "codex" ? row?.默认档 || "" : 选的.effort || "";
          选模型(item, model, effort);
        };
        return h(React.Fragment, null, h("span", { className: "bpa-pick", "aria-busy": !目 && !错 && (!ACP || !灰) },
          h("select", { "aria-label": 译("{name}用的模型", { name: item.名 }), title: 译("默认模型"),
            value: 模型, disabled: 关 || !有目录, onChange: event => 换模型(event.target.value) },
            [...(!该模型 ? [h("option", { key: 模型 || "未读", value: 模型, disabled: true }, 来自Magpie ? "Magpie · " + 模型.slice(7) : 模型 || 译("未读取到"))] : []),
              ...(来自Magpie ? [h("option", { key: "native-default", value: "" }, 译("原生默认模型"))] : []),
              ...原生.map(row => h("option", { key: row.id, value: row.id }, row.名字 || row.id)),
              ...(网关.length ? [h("optgroup", { key: "magpie", label: "Magpie" }, 网关.map(row => h("option", { key: row.id, value: row.id }, row.名字 || row.id)))] : [])]),
          h("select", { "aria-label": 译("{name}的思考程度", { name: item.名 }), title: 译("思考程度"), value: 档,
            disabled: 关 || !档们.length,
            onChange: event => { if (event.target.value && event.target.value !== 档) 选模型(item, 选的.model || "", event.target.value); } },
            !档们.includes(档) ? h("option", { key: 档 || "未读", value: 档, disabled: true }, 档名(档)) : null,
            ...档们.map(effort => h("option", { key: effort, value: effort }, 档名(effort))))),
          提示 ? h("span", { className: "bpa-note", role: "status" }, 提示) : null);
      };
      // DSH 卡：模型和思考深度就是项目的全局模型（跟图纸顶上那一项同一个设置）。新建项目时表单里已经有模型那一行，这里不再放第二套。
      const 全局选择 = () => {
        const 值 = 设置?.全局模型 || null, 有目录 = !!全局目录?.groups?.some(group => group.models?.length), 关 = !value || !!busy || !会话 || !有目录;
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
        const 改 = (provider, model, effort) => 改设置({ ...设置, 全局模型: { provider, model, ...(effort ? { reasoningEffort: effort } : {}) } });
        const 换模型 = key => {
          const 选 = 单.find(x => `${x.provider}|${x.model}` === key);
          if (!选) return;
          // 换了模型，原来那档新模型也有就留着，没有就用它的默认档。
          const 档 = 选.档们.some(x => x.id === 值?.reasoningEffort) ? 值.reasoningEffort : "";
          改(选.provider, 选.model, 档);
        };
        const 原生 = 单.filter(x => x.provider !== "blueprint-magpie");
        const 网关 = 单.filter(x => x.provider === "blueprint-magpie");
        const 选项 = x => h("option", { key: `${x.provider}|${x.model}`, value: `${x.provider}|${x.model}`, disabled: x.disabled }, x.名字);
        return h(React.Fragment, null, h("span", { className: "bpa-pick", "aria-busy": !有目录 && !全局目录?.错 },
          h("select", { "aria-label": 译("DSH agent 用的模型（项目的全局模型）"), title: 全局目录?.错 ? 译("查不到可选的模型：{error}", { error: 全局目录.错 }) : 译("模型"), value: 当前 ? `${当前.provider}|${当前.model}` : "", disabled: 关, onChange: event => 换模型(event.target.value) },
            [!当前 ? h("option", { key: "无", value: "" }, 译("还没选模型")) : null, ...原生.map(选项),
              ...(网关.length ? [h("optgroup", { key: "magpie", label: "Magpie" }, 网关.map(选项))] : [])]),
          h("select", { "aria-label": 译("DSH agent 的思考程度"), title: 译("思考程度"), value: 值?.reasoningEffort || "", disabled: 关 || !当前 || 网关不可用, onChange: event => 改(当前.provider, 当前.model, event.target.value) },
            [!值?.reasoningEffort ? h("option", { key: "default", value: "" }, "default") : null,
              ...档们.map(x => h("option", { key: x.id, value: x.id }, x.id))])),
          网关不可用 && Magpie ? h("span", { className: "bpa-note", role: "status" }, 译("此 Magpie 模型暂不可用，也可以改选原生模型。"))
            : 全局目录?.错 || !有目录 ? h("span", { className: "bpa-note", role: "status" }, 全局目录?.错 ? (有目录 ? 译("模型列表加载失败，仍显示上次的列表：{error}", { error: 全局目录.错 }) : 译("模型列表加载失败：{error}", { error: 全局目录.错 })) : 译("正在加载模型列表…")) : null);
      };
      const 状态 = (文字, 已启用 = false) => h("span", {
        className: "bpa-switch-status", "data-on": 已启用 ? "" : undefined,
      }, 文字);
      const 按钮 = (文字, onClick, disabled = false) => h("button", {
        type: "button", className: "bpa-btn",
        disabled: !!busy || disabled, onClick,
      }, 文字);
      const 拨钮 = (item, on, disabled, title) => h("button", {
        type: "button", role: "switch", className: "bpa-switch", "aria-checked": on,
        "aria-label": item.key === "dsh" ? 译("允许 Blueprint 把活交给 DSH agent") : 译("允许 Blueprint 把活交给 {name}", { name: item.名 }),
        title, disabled: !value || !!busy || !可改 || disabled, onClick: () => toggle(item, !on),
      }, h("i", { "aria-hidden": true }));
      const 工具共享 = item => {
        const on = value?.共享能力?.[item.key] !== false;
        const id = `${共享设置ID}-${item.key}`;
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
      const 行 = (item, 当前状态, { 开关, 操作, 详情, 消息 } = {}) => {
        const 打开 = 展开.has(item.key);
        const 展开钮 = 详情 ? h("button", {
          type: "button", className: "bpa-expand",
          "aria-label": 译("{name} 的设置", { name: item.名 }), "aria-expanded": 打开,
          onClick: () => set展开(旧 => {
            const 新 = new Set(旧);
            if (!新.delete(item.key)) 新.add(item.key);
            return 新;
          }),
        }, h("i", { "aria-hidden": true })) : null;
        return h("section", { key: item.key, className: "bpa-agent", "aria-label": item.名 },
          h("header", { className: "bpa-head" },
            h("b", { className: "bpa-name" }, item.名),
            当前状态,
            h("div", { className: "bpa-controls" },
              h("div", { className: "bpa-next-action" }, 操作), 开关, 展开钮)),
          消息 ? h("p", { className: "bpa-row-message", role: 消息.bad ? "alert" : "status" }, 消息.text) : null,
          详情 ? h("div", { className: "bpa-detail", hidden: !打开 }, 详情) : null);
      };
      const 内置行 = item => {
        const 外部开着 = 子代理们.some(x => x.驱动 !== "内置" && 设置?.开关?.[x.key]);
        const on = !外部开着 || 设置?.开关?.[item.key] !== false;
        const 提示 = !可改 ? 译("先打开一个项目") : !外部开着 ? 译("至少保留一个 Agent 启用。") : !on ? 译("DeepSeek Harness 仍可拆分和安排工作。") : "";
        return 行(item, 状态(on ? 译("已启用") : 译("未打开"), on), {
          开关: 拨钮(item, on, !外部开着, 提示),
          详情: 设置行(译("默认模型"), 新项目 ? 译("跟表单里选的一样") : 全局选择()),
        });
      };
      const 测试结果Of = key => typeof value?.测试?.[key]?.通过 === "boolean" ? value.测试[key] : null;
      const 外部行 = item => {
        const { key } = item, ACP = item.驱动 === "ACP";
        const c = value?.检查?.[key], 测 = 测试结果Of(key), on = !!设置?.开关?.[key];
        const 查着 = !!阶段[key], 等登录 = waiting === key, 安装中 = busy === key + ":ready" && !!c && !c.程序?.在;
        const 有程序 = c?.程序?.在 === true, 登录亮 = 有程序 && c.登录 === true;
        const 走Magpie = Magpie已选(设置?.模型?.[key]?.model);
        const model = 设置?.模型?.[key]?.model;
        const Magpie模型可用 = Magpie可用 && !!Magpie.模型们?.some(行 => 行.id === model);
        const 已测所选模型 = !!测 && 测.model === model;
        const 就绪 = 走Magpie ? 有程序 && Magpie模型可用 && 已测所选模型 && 测.通过 === true
          : value?.就绪?.[key] === true;
        const Magpie状态 = !走Magpie || !有程序 || 就绪 ? ""
          : !Magpie ? 译("检测中…") : !Magpie启用 ? 译("Magpie 已停用")
          : Magpie.目录失败 ? 译("模型目录暂不可用")
          : !Magpie.已连接 ? 译("Magpie 未连接")
          : !Magpie模型可用 ? 译("Magpie 模型不可用")
          : 已测所选模型 && 测.通过 === false ? 译("Magpie 检测未通过") : 译("Magpie 待检测");
        const 要登录 = 有程序 && !走Magpie && (测?.需要登录 === true || c.登录 === false || (!ACP && !登录亮));
        const 禁用操作 = 查着 || 等登录;
        const 运行消息 = 话[key]?.step === "ready" && 话[key].text ? 话[key] : null;
        const 后端有Agent = value?.目录?.some(项 => 项.key === key) ?? Object.hasOwn(value?.开关 || {}, key);
        const 需重启 = !!item.安装页 && !!value && !c && (!后端有Agent || 运行消息?.text === "没有这家 Agent");
        const 未知状态 = 需重启 ? 译("需重启") : 初检中 ? 译("检测中…") : 译("状态暂不可用");
        const 未安装 = !!c && !有程序;
        const 安装CLI = item.安装目标 === "CLI";
        const 缺程序状态 = 安装CLI ? 译("未安装 CLI") : 译("未安装");
        const 状态字 = 安装中 ? 译("安装中…") : 查着 ? 译("检测中…") : 等登录 ? 译("等待登录…")
          : 需重启 ? 未知状态 : 未安装 ? 缺程序状态 : 就绪 ? (on ? 译("已启用") : 译("未打开")) : Magpie状态 ? Magpie状态 : on ? 译("已开启，暂不可用") : !c ? 未知状态
          : 要登录 ? 译("待登录") : 测?.通过 === false ? 译("检测未通过") : 译("待检测");
        const 检测钮 = (只刷新 = false) => 按钮(!c ? 译("重试") : 只刷新 ? 译("刷新状态") : 译("检测"),
          () => 检测(key, 只刷新), !value || 禁用操作 || (!c && 初检中));
        const 登录钮 = (文字, region) => 按钮(文字, () => login(item, region), 禁用操作);
        const 安装钮 = () => item.安装页
          ? h("a", { className: "bpa-btn", href: item.安装页, target: "_blank", rel: "noopener noreferrer", title: 译("安装指南") }, 安装CLI ? 译("安装 CLI") : 译("安装"))
          : 按钮(译("安装"), () => install(item), 禁用操作);
        const 主操作 = 安装中 || 禁用操作 ? null
          : 需重启 ? 安装钮()
          : !c ? (value && !初检中 ? 检测钮(true) : null)
          : !有程序 ? 安装钮() : 要登录 ? 登录钮(译("登录")) : !就绪 && (!走Magpie || Magpie模型可用) ? 检测钮() : null;
        const 程序状态 = 安装中 ? 译("安装中…") : !c ? (查着 ? 译("检测中…") : 未知状态) : 有程序 ? 译("已安装") : 缺程序状态;
        const 登录状态 = 测?.需要登录 || c?.登录 === false || 等登录 ? 译("待登录") : 登录亮 ? 译("已登录") : 译("登录状态未知");
        const 测试状态 = 阶段[key] === "测试" ? 译("测试中…") : 就绪 ? 译("测试通过")
          : Magpie状态 || (!要登录 && 测?.通过 === false ? 译("检测未通过") : 译("待测试"));
        const 消息 = 需重启 ? null : 运行消息;
        const 测试提示 = 测?.需要登录 && item.登录提示 ? 登录提示Of(item) : 测?.说明;
        // 登录状态未知的 ACP Agent 要试跑一轮，才能确认用户在终端登录后是否已可用。
        const 只刷新 = !有程序 || (要登录 && (!ACP || c.登录 != null));
        const 检测信息 = 需重启 ? 译("重启 Blueprint 后可检测此 Agent。")
          : !c ? (!初检中 && !查着 && !消息 ? 译("服务未返回此 Agent 的检测结果。") : "") : !有程序 ? c.程序?.说明 : 测?.通过 === false ? 测试提示
          : !ACP && c.登录 == null ? c.说明 : "";
        const 版本 = 有程序 ? c.程序.版本 : "";
        const 状态段 = (文字, 当前 = false, 子项 = null) => h("span", {
          className: "bpa-checkpoint", "data-current": 当前 ? "" : undefined,
        }, 文字, 子项);
        const 详情 = [
          设置行(译("就绪"), h(React.Fragment, null,
            h("div", { className: "bpa-readiness" },
              h("div", { className: "bpa-checkpoints", "aria-live": "polite" },
                状态段(程序状态, !!c && !有程序, 版本 ? h("code", { className: "bpa-version", title: 版本 }, 版本) : null),
                有程序 && !走Magpie && (!ACP || c.登录 != null || 测?.需要登录) ? 状态段(登录状态, 要登录) : null,
                有程序 ? 状态段(测试状态, 就绪 || !要登录) : null),
              h("div", { className: "bpa-diagnostics-actions" },
                有程序 && key === "kimiCode" ? 登录钮(译("中国大陆登录"), "mainland-cn") : null,
                有程序 && !走Magpie && !要登录 ? 登录钮(ACP && !就绪 ? 译("登录") : 译("重新登录")) : null,
                !需重启 && (就绪 || 要登录 || !有程序) ? 检测钮(只刷新) : null)),
            检测信息 ? h("p", { className: "bpa-diagnostic" }, 检测信息) : null)),
          ACP || !c || 有程序 ? 设置行(译("默认模型"), 模型选择(item, 查着 || (!有程序 || (!走Magpie && !可选Magpie(key)
            && (ACP ? 要登录 : !登录亮))))) : null,
          工具共享(item),
        ];
        const 开关 = 拨钮(item, on, 查着 || (!on && !就绪), !可改
          ? 译("先打开一个项目") : !on && !就绪 ? 译("通过检测后即可启用") : "");
        return 行(item, 状态(状态字, on && 就绪 && !禁用操作), { 开关, 操作: 主操作, 详情, 消息 });
      };
      const 保存状态 = busy === "page:save" ? 译("保存中…") : 话.page?.step === "save" && !话.page.bad ? 话.page.text : "";
      const Magpie提示 = Magpie?.连接问题 === "start-manually" ? 译("启动 Magpie 后再连接。")
        : Magpie?.连接问题 === "not-installed" ? 译("安装 Magpie 后再连接。")
        : Magpie?.连接问题 === "open-failed" ? 译("无法打开 Magpie，请手动打开。")
        : Magpie?.连接问题 ? 译("还没连上，请确认 Magpie 已运行后重试。") : "";
      return h("div", { className: "bpa-page" },
        h("h2", { className: "bpa-title" }, 译("Agent 管理")),
        value?.错 || 话.page?.bad ? h("p", { className: "bpa-error", role: "alert" }, value?.错 || 话.page.text) : null,
        h("section", { className: "bpa-magpie bpa-head", "aria-label": "Magpie" },
          h("span", { className: "bpa-name" }, "Magpie"),
          h("span", { className: "bpa-magpie-status", role: "status" }, 状态(Magpie操作 === "connect" ? 译("正在连接 Magpie…") : !Magpie ? 译("检测中…") : !Magpie启用 ? 译("已停用") : Magpie.目录失败 ? 译("模型目录暂不可用")
            : Magpie.已连接 ? (Magpie.模型们?.length ? 译("已连接") : 译("还没有可用模型"))
              : Magpie.已安装 ? 译("已安装，未连接") : 译("未连接"), Magpie启用 && Magpie?.已连接)),
          h("div", { className: "bpa-magpie-actions" },
            Magpie启用 && Magpie?.已安装 === false ? h("a", { className: "bpa-btn", href: "https://usemagpie.ai/", target: "_blank", rel: "noopener noreferrer" }, 译("安装 Magpie")) : null,
            Magpie启用 && Magpie && !Magpie.已连接 ? h("button", { type: "button", "aria-label": 译("连接 Magpie"), disabled: !!Magpie操作,
              title: Magpie.已安装 ? 译("打开 Magpie 后点连接") : undefined, onClick: () => void 操作Magpie("connect", {}) }, 译("连接")) : null,
            h("button", { type: "button", role: "switch", className: "bpa-switch", "aria-label": 译("使用 Magpie"),
              "aria-checked": !!Magpie && Magpie启用, disabled: !Magpie || !!Magpie操作, onClick: () => void 操作Magpie("switch", { on: !Magpie启用 }) }, h("i", { "aria-hidden": true }))),
          Magpie错误 || Magpie提示 ? h("p", { className: "bpa-magpie-message", role: Magpie错误 ? "alert" : "status" }, Magpie错误 || Magpie提示) : null),
        h("div", { className: "bpa-roster" }, 子代理们.map(item => {
          if (item.驱动 === "内置") return 内置行(item);
          if (item.驱动 === "待接入") return 行(item, 状态(译("待接入")));
          return 外部行(item);
        })),
        h("span", { className: "bpa-save", role: "status" }, 保存状态));
    }
