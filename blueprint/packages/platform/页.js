window.__ModuleLoader__.load({
  id: "@blueprint/platform",
  factory: (require) => {
    const React = require("react");
    const h = React.createElement;
    /*@界面语言*/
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
