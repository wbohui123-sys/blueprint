    // 当前蓝图文件夹（外壳放在 __blueprintShared，换项目时发 blueprint-current-project）：给了就连这个项目自己的技能一起列（12-02 全部畅通）。
    const 当前项目根 = () => globalThis.__blueprintShared?.当前项目根 || "";
    // 来源照 dsh 的名字：项目里的、dsh 的、agents 的、插件带的。
    const 来源名 = row => row.来源 === "project-dsh" || row.来源 === "project-agents" ? 译("本项目")
      : row.来源 === "user-dsh" ? "dsh" : row.来源 === "user-agents" ? "agents"
      : row.插件 ? 译("插件 {name}", { name: row.插件 }) : 译("插件");

    async function 技能请求(path, options) {
      const response = await fetch("/studio/api/" + path, { cache: "no-store", ...options });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) throw new Error(data?.message || 译("操作失败"));
      return data;
    }

    function 技能正文({ name, file }) {
      const [文, set文] = React.useState(null);
      const [错, set错] = React.useState("");
      React.useEffect(() => {
        const 请求 = new AbortController();
        const query = new URLSearchParams({ 名: name, 文件: file, 项目: 当前项目根() });
        技能请求("skills/body?" + query, { signal: 请求.signal }).then(
          data => { if (!请求.signal.aborted) set文(data.文); },
          error => { if (!请求.signal.aborted) set错(error.message); });
        return () => 请求.abort();
      }, [name, file]);
      if (错) return h("p", { role: "alert" }, 错);
      return 文 === null ? h("p", { role: "status" }, 译("正在读取…"))
        : h("pre", { className: "bp-sk-body" }, 文);
    }

    function 技能页({ active }) {
      const 语言 = use界面语言(React);
      const [清单, set清单] = React.useState(null);
      const [错, set错] = React.useState("");
      const [目录错, set目录错] = React.useState("");
      const [刷新, set刷新] = React.useState(0);
      const [正文, set正文] = React.useState(null);
      const [保存, set保存] = React.useState(null);
      const [保存错, set保存错] = React.useState("");
      const [情境, set情境] = React.useState("all");
      const [筛选, set筛选] = React.useState("all");
      const [搜索, set搜索] = React.useState("");
      const [添加, set添加] = React.useState(false);
      const [读取中, set读取中] = React.useState(false);
      const [项目, set项目] = React.useState(当前项目根);
      React.useEffect(() => {
        const 听 = () => set项目(当前项目根());
        window.addEventListener("blueprint-current-project", 听);
        return () => window.removeEventListener("blueprint-current-project", 听);
      }, []);
      React.useEffect(() => {
        if (!active || 保存) { set读取中(false); return; }
        const 请求 = new AbortController();
        set错("");
        set读取中(true);
        Promise.resolve(服务端语言就绪()).then(() => 技能请求("skills?" + new URLSearchParams({ 项目 }), { signal: 请求.signal })).then(
          data => { if (!请求.signal.aborted) set清单(data); },
          error => { if (!请求.signal.aborted) set错(error.message); }).finally(() => {
          if (!请求.signal.aborted) set读取中(false);
        });
        return () => 请求.abort();
      }, [active, 刷新, 语言, 保存, 项目]);

      const 打开目录 = () => {
        set目录错("");
        void 技能请求("skills/open-folder", { method: "POST" }).catch(error => set目录错(error.message));
      };
      async function 切换启用(row) {
        set保存(row.文件);
        set保存错("");
        try {
          const { 开 } = await 技能请求("skills", { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ 名: row.名, 文件: row.文件, 开: !row.开, 项目 }) });
          set清单(current => ({ ...current, 行们: current.行们.map(item =>
            item.文件 === row.文件 ? { ...item, 开 } : item) }));
        } catch (error) {
          set保存错(译("无法更新 {name} 的启用状态", { name: row.名 }) + " · " + error.message);
        } finally {
          set保存(null);
        }
      }

      const 状态名 = { ready: 译("已启用"), archived: 译("已停用"), blocked: 译("依赖未就绪") };
      const 状态顺序 = { ready: 0, blocked: 1, archived: 2 };
      const rows = (清单?.行们 || []).map(row => ({
        ...row, 状态: !row.开 ? "archived" : row.条件?.available === false ? "blocked" : "ready",
      })).sort((a, b) => 状态顺序[a.状态] - 状态顺序[b.状态] || a.名.localeCompare(b.名));
      const 当前情境 = 技能情境.find(type => type.id === 情境);
      const 范围 = 当前情境 ? rows.filter(row => 当前情境.skills.includes(row.名)) : rows;
      const 搜词 = 搜索.trim().toLocaleLowerCase();
      const 可见 = 范围.filter(row => (筛选 === "all" || row.状态 === 筛选)
        && (!搜词 || [row.名, row.说].some(value => value?.toLocaleLowerCase().includes(搜词))));
      const 过滤项 = [["all", 译("全部"), 范围.length], ...Object.entries(状态名).map(([key, label]) =>
        [key, label, 范围.filter(row => row.状态 === key).length])];
      return h("div", { className: "bps-page bp-sk-page" },
        h("header", { className: "bp-sk-top" },
          h("div", { className: "bp-sk-heading" },
            h("div", null,
              h("h2", null, "Skill"),
              h("p", { className: "bps-lede" }, 译("节点能用的全部 Skill · Agent 按任务自动调用"))),
            h("div", { className: "bp-sk-actions" },
              h("button", { type: "button", disabled: 读取中, onClick: () => set刷新(n => n + 1) }, 读取中 ? 译("正在读取…") : 译("刷新")),
              清单 && h("button", { type: "button", className: "bp-sk-primary", "aria-expanded": 添加,
                onClick: () => set添加(!添加) }, 译("添加 Skill")))),
          清单 && 添加 && h("div", { className: "bp-sk-add" },
            h("p", null, 译("把包含 SKILL.md 的整个文件夹放进下面的目录，然后点刷新。SKILL.md 开头需要填写 name 和 description。")),
            h("code", null, 清单.目录),
            清单.可打开目录 && h("button", { type: "button", onClick: 打开目录 }, 译("打开 Skill 文件夹")),
            目录错 && h("p", { role: "alert" }, 目录错)),
          清单 && h("div", { className: "bp-sk-scenarios", role: "group", "aria-label": 译("任务类型") },
            [{ id: "all", name: 译("全部情境") }, ...技能情境].map(type =>
              h("button", { key: type.id, type: "button", "aria-pressed": 情境 === type.id,
                onClick: () => { set情境(type.id); set筛选("all"); set正文(null); } }, type.name))),
          当前情境 && h("p", { className: "bps-lede" }, 当前情境.description),
          清单 && h("input", { type: "search", className: "bp-sk-search", value: 搜索,
            "aria-label": 译("搜索 Skill"), placeholder: 译("搜索名称或说明"), onChange: event => set搜索(event.target.value) }),
          清单 && h("div", { className: "bp-sk-filters", role: "group", "aria-label": 译("按状态筛选") },
            过滤项.map(([key, label, count]) => h("button", { key, type: "button", "aria-pressed": 筛选 === key,
              onClick: () => set筛选(key) }, label, h("span", null, count))))),
        保存错 && h("p", { className: "bps-error", role: "alert" }, 保存错),
        错 && h("p", { className: "bps-error", role: "alert" }, 错),
        !清单 && !错 && h("p", { className: "bps-lede", role: "status" }, 译("正在读取…")),
        清单 && h("div", { className: "bp-sk-results", "aria-busy": 读取中 },
          可见.length ? h("ul", { className: "bp-sk-list" }, 可见.map(row => {
            const 展开 = 正文 === row.文件;
            const 动作 = row.开 ? 译("停用此 Skill") : 译("启用此 Skill");
            return h("li", { className: "bp-sk-item", key: row.文件 },
              h("div", { className: "bp-sk-line" },
                h("button", { type: "button", className: "bp-sk-row", "aria-expanded": 展开,
                  onClick: () => set正文(展开 ? null : row.文件) },
                  h("span", { className: "bp-sk-copy" }, h("strong", null, row.名, h("em", { className: "bp-sk-source" }, 来源名(row))), row.说 && h("span", null, row.说)),
                  h("span", { className: "bp-sk-state", "data-state": row.状态 }, 状态名[row.状态]),
                  h("span", { className: "bp-sk-chevron", "aria-hidden": true })),
                h("button", { type: "button", className: "bp-sk-toggle", disabled: Boolean(保存) || row.可改 === false,
                  title: row.可改 === false ? 译("插件自带的 Skill，开关要到 DeepSeek Harness 的插件里管") : undefined,
                  "aria-label": 动作 + " · " + row.名, onClick: () => void 切换启用(row) },
                  保存 === row.文件 ? 译("保存中…") : 动作)),
              展开 && h("div", { className: "bp-sk-detail" },
                row.条件?.available === false && h("p", { className: "bp-sk-condition" },
                  [row.条件.message, row.条件.solution].filter(Boolean).join(" ")),
                h(技能正文, { name: row.名, file: row.文件 })));
          })) : h("p", { className: "bp-sk-empty", role: "status" },
            搜词 ? 译("没有匹配的 Skill") : 译("暂无 Skill"))));
    }
