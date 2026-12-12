    // 左窗「软件」页（生成.mjs 原样嵌进 媒体页.js 的 factory，React 与 h 用那里的）。10-24 用户：跟 skill 页差不多 ——
    // 类别、名称、这台电脑装没装、一键安装。清单和装法在 studio 的 软件.js，本机共用、不分项目。
    // 11-24 用户：「把这四页的设计逻辑都向 skill 页对齐」——骨架照 Skill 页：标题＋一句说明、右上「重新检测」；
    // 类别一排（原来的分组）、搜索、按状态筛选带数；一行一款（名字、说明、状态灯、展开看命令和装在哪），最右是「安装」。
    const 软件接口 = "/studio/api/software";
    async function 软件请求(path = "", body) {
      const response = await fetch(软件接口 + path, { method: body ? "POST" : "GET", credentials: "same-origin", cache: "no-store",
        ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
      const data = await response.json().catch(() => null);
      if (!data) throw new Error(译("这一页的服务还没加载，重启 Blueprint 后再打开"));
      if (!data.ok) throw new Error(data.message || 译("操作失败"));
      return data.value;
    }
    // 装 Homebrew 是在终端里装的：每 4 秒查一次，看到就停，最多等 10 分钟。
    const 等brew上限 = 150;
    function 软件状态(row) {
      if (row.在) return { state: "on", text: 译("已安装") };
      if (row.装?.状态 === "排队") return { state: "busy", text: 译("排队中") };
      if (row.装?.状态 === "安装中") return { state: "busy", text: 译("安装中…") };
      if (row.装?.状态 === "失败") return { state: "bad", text: 译("安装失败") };
      return { state: "off", text: 译("未安装") };
    }
    // 筛选只分三种：装着的（排队、安装中）算在「未安装」里。
    const 软件筛选键 = state => state === "busy" ? "off" : state;
    function 软件页() {
      const 语言 = use界面语言(React);
      const [value, setValue] = React.useState(null);
      const [错, set错] = React.useState("");
      const [等brew, set等brew] = React.useState(0);
      const [读取中, set读取中] = React.useState(false);
      const [类别, set类别] = React.useState("all");
      const [筛选, set筛选] = React.useState("all");
      const [搜索, set搜索] = React.useState("");
      const [展开, set展开] = React.useState(null);
      const alive = React.useRef(true);
      React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
      const 收 = next => { if (alive.current) { setValue(next); set错(""); } };
      const 报错 = error => { if (alive.current) set错(error.message); };
      const 读 = () => { set读取中(true); return 软件请求().then(收, 报错).finally(() => { if (alive.current) set读取中(false); }); };
      // 类别和说明由服务端按当前语言给：换语言就重读一次。
      React.useEffect(() => { void 读(); }, [语言]);
      const 装着 = !!value?.软件们?.some(row => row.装 && row.装.状态 !== "失败");
      // 装着的时候每 2 秒悄悄刷一次进度，不动「重新检测」按钮（12-02 用户：装软件时按钮在「重新检测」和「正在检测…」之间一直闪）。
      React.useEffect(() => {
        if (!装着) return;
        const timer = setInterval(() => void 软件请求().then(收, 报错), 2000);
        return () => clearInterval(timer);
      }, [装着]);
      React.useEffect(() => {
        if (!等brew) return;
        let rounds = 0;
        const timer = setInterval(async () => {
          rounds++;
          const next = await 软件请求().catch(() => null);
          if (!alive.current) return;
          if (next) setValue(next);
          if (next?.brew?.在 || rounds >= 等brew上限) set等brew(0);
        }, 4000);
        return () => clearInterval(timer);
      }, [等brew]);
      const 安装 = key => 软件请求("/install", { key }).then(收, 报错);
      const 装brew = () => 软件请求("/brew", {}).then(next => { 收(next); if (!next.brew.在) set等brew(Date.now()); }, 报错);
      const rows = (value?.软件们 || []).map(row => ({ ...row, ...软件状态(row) })), 有brew = !!value?.brew?.在;
      // 安装工具按系统：Mac 是 Homebrew（没有能点按钮装），Windows 是自带的 winget（没有就请用户去商店装，11-30）。
      const 管家 = value?.管家?.名 || "Homebrew", 能自己装管家 = value?.管家?.能自己装 !== false;
      const 类别们 = [...new Set(rows.map(row => row.类别))];
      const 范围 = 类别 === "all" ? rows : rows.filter(row => row.类别 === 类别);
      const 搜词 = 搜索.trim().toLocaleLowerCase();
      const 可见 = 范围.filter(row => (筛选 === "all" || 软件筛选键(row.state) === 筛选)
        && (!搜词 || [row.名, row.说, row.命令].some(text => text?.toLocaleLowerCase().includes(搜词))));
      const 过滤项 = [["all", 译("全部"), 范围.length], ["on", 译("已安装")], ["off", 译("未安装")], ["bad", 译("安装失败")]]
        .map(([key, label, count]) => [key, label, count ?? 范围.filter(row => 软件筛选键(row.state) === key).length]);
      return h("div", { className: "bps-page bp-sk-page" },
        h("header", { className: "bp-sk-top" },
          h("div", { className: "bp-sk-heading" },
            h("div", null,
              h("h2", null, 译("软件")),
              h("p", { className: "bps-lede" }, 译("这台电脑共用 · 节点按任务调用，一键安装走 {name}", { name: 管家 }))),
            h("div", { className: "bp-sk-actions" },
              h("button", { type: "button", disabled: 读取中, onClick: () => void 读() }, 读取中 ? 译("正在检测…") : 译("重新检测")))),
          value && !有brew && !能自己装管家 ? h("div", { className: "bp-sk-add bps-brew" },
            h("p", null,
              h("strong", null, 译("一键安装要先有 {name}", { name: 管家 })),
              h("span", null, 译("winget 是 Windows 自带的软件安装工具（「应用安装程序」），这台电脑上没找到。请在 Microsoft Store 里安装或更新「应用安装程序」，装好后点「重新检测」。")))) : null,
          value && !有brew && 能自己装管家 ? h("div", { className: "bp-sk-add bps-brew" },
            h("p", null,
              h("strong", null, 译("一键安装要先有 Homebrew")),
              h("span", null, 等brew ? 译("正在等终端里的 Homebrew 装完，装好后这里会自动刷新。")
                : 译("Homebrew 是 Mac 上常用的软件安装工具，这台电脑还没有。点按钮会打开终端安装，过程中要输入开机密码。"))),
            h("button", { type: "button", className: "bp-sk-primary", disabled: !!等brew, onClick: () => void 装brew() }, 等brew ? 译("等待安装…") : 译("安装 Homebrew"))) : null,
          value && h("div", { className: "bp-sk-scenarios", role: "group", "aria-label": 译("软件类别") },
            [["all", 译("全部类别")], ...类别们.map(name => [name, name])].map(([key, name]) =>
              h("button", { key, type: "button", "aria-pressed": 类别 === key,
                onClick: () => { set类别(key); set筛选("all"); set展开(null); } }, name))),
          value && h("input", { type: "search", className: "bp-sk-search", value: 搜索,
            "aria-label": 译("搜索软件"), placeholder: 译("搜索名称或说明"), onChange: event => set搜索(event.target.value) }),
          value && h("div", { className: "bp-sk-filters", role: "group", "aria-label": 译("按状态筛选") },
            过滤项.map(([key, label, count]) => h("button", { key, type: "button", "aria-pressed": 筛选 === key,
              onClick: () => set筛选(key) }, label, h("span", null, count))))),
        错 ? h("p", { className: "bps-error", role: "alert" }, 错) : null,
        !value && !错 ? h("p", { className: "bps-lede", role: "status" }, 译("正在检查这台电脑装了哪些软件…")) : null,
        value && h("div", { className: "bp-sk-results", "aria-busy": 读取中 },
          可见.length ? h("ul", { className: "bp-sk-list" }, 可见.map(row => {
            const 开 = 展开 === row.key, 能装 = (row.state === "off" || row.state === "bad") && row.能装 !== false;
            return h("li", { key: row.key, className: "bp-sk-item bps-row", "data-state": row.state, "aria-label": row.名 },
              h("div", { className: "bp-sk-line" },
                h("button", { type: "button", className: "bp-sk-row", "aria-expanded": 开, onClick: () => set展开(开 ? null : row.key) },
                  h("span", { className: "bp-sk-copy" }, h("strong", null, row.名), row.说 && h("span", null, row.说)),
                  h("span", { className: "bp-sk-state", "data-state": row.state }, row.text),
                  h("span", { className: "bp-sk-chevron", "aria-hidden": true })),
                能装 ? h("button", { type: "button", className: "bp-sk-toggle", disabled: !有brew, title: 有brew ? undefined : 译("先安装 {name}", { name: 管家 }),
                  "aria-label": 译("安装 {name}", { name: row.名 }), onClick: () => void 安装(row.key) }, row.state === "bad" ? 译("重试") : 译("安装")) : h("span", { "aria-hidden": true })),
              row.state === "bad" && row.装?.说明 ? h("p", { className: "bps-why" }, row.装.说明) : null,
              开 && h("div", { className: "bp-sk-detail" },
                h("p", null, row.类别 + " · " + 译("命令") + " ", h("code", null, row.命令)),
                h("p", null, row.位置 ? 译("装在 {path}", { path: row.位置 }) : row.能装 === false ? 译("这款软件在这台电脑上还不能一键安装") : 译("这台电脑上还没找到它。"))));
          })) : h("p", { className: "bp-sk-empty", role: "status" }, 搜词 ? 译("没有匹配的软件") : 译("这一类没有软件"))));
    }
