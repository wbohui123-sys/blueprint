    const 节点商店情境名 = { general: "办公", game: "游戏", design: "设计", video: "视频", novel: "小说", "3d": "3D", more: "文档" };
    const 节点商店情境Of = 名 => 技能情境.find(项 => 项.id === 名 || 节点商店情境名[项.id] === 名);
    const 节点商店情境字 = 名 => 节点商店情境Of(名)?.name || 名;
    const 节点商店阶段字 = () => ({ 节点前: 译("节点前"), 轮前: 译("轮前"), 轮中: 译("轮中"), 轮后: 译("轮后") });
    const 节点商店图形们 = {
      cube: "M12 3 21 8v8l-9 5-9-5V8l9-5ZM3 8l9 5 9-5M12 13v8",
      slides: "M3 3h18v14H3zM12 17v4m-4 0h8M6.5 13l3-4 3 2 4-5",
      report: "M4 3h16v18H4zM8 8h4m-4 4h8m-8 4h5M18 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z",
      layout: "M3 4h18v16H3zM3 9h18M9 9v11M13 13h4m-4 3h4",
      film: "M3 4h18v16H3zM3 9h18M3 15h18M9 4v16M15 4v16",
      book: "M12 5c-3-2-5-2-9-1v15c4-1 6-1 9 1 3-2 5-2 9-1V4c-4-1-6-1-9 1Zm0 0v15M6 8h3m-3 4h3m6-4h3m-3 4h3",
      game: "M7 7h10a4 4 0 0 1 4 3l1 6a2.5 2.5 0 0 1-4 2l-2-2H8l-2 2a2.5 2.5 0 0 1-4-2l1-6a4 4 0 0 1 4-3ZM7 10v4m-2-2h4m7 0h.01m2-2h.01",
      node: "M3 4h18v16H3zM3 9h18M7 12h7m-7 4h10",
    };
    function 节点商店图标({ row }) {
      const 情境们 = row.categories.map(名 => 节点商店情境Of(名)?.id);
      const 图形 = [
        ["cube", 情境们.includes("3d")], ["film", 情境们.includes("video")], ["book", 情境们.includes("novel")],
        ["slides", row.access !== "restricted" && row.skills?.some(skill => /pptx?$/i.test(skill))], ["layout", 情境们.includes("design")],
        ["report", 情境们.includes("general") || 情境们.includes("more")], ["game", 情境们.includes("game")],
      ].find(([, 合适]) => 合适)?.[0] || "node";
      return h("span", { className: "bp-node-store-symbol", "aria-hidden": true },
        h("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" },
          h("path", { d: 节点商店图形们[图形] })));
    }
    function 节点封面结构(row) {
      return h("span", { className: "bp-market-node" }, h(节点商店图标, { row }), h("b", null, row.name));
    }
    // 两个视图共用页头和网格，切换时保留各自的关键词、筛选和滚动位置。
    function 节点列表框({ 本机 = false, 内嵌 = false, setTab, 新建, 刷新, 读取中, 就绪, 情境, set情境, 搜索, set搜索, 分区, 控件, 提示, 卡片, 空白 }) {
      const 商店 = "Printhub", 我的 = 译("我的节点");
      const 切换 = () => {
        if (本机) window.dispatchEvent(new Event("blueprint-node-store-browse"));
        else 请求大师页("列表");
        setTab(本机 ? "node-store" : "masters");
      };
      const 搜索提示 = 本机 ? 译("搜索名称、介绍或技能") : 译("搜索名称、职责或 Skill");
      const 操作 = h(React.Fragment, null,
        本机 && h("button", { type: "button", className: 内嵌 ? "bpc-store-control is-primary" : "bp-sk-primary", onClick: 新建 }, 内嵌 ? 译("新建节点") : 译境("按钮", "新建")),
        h("button", { type: "button", className: "bp-node-refresh", "aria-label": 译("刷新"), title: 译("刷新"), disabled: 读取中, onClick: 刷新 },
          h("svg", { viewBox: "0 0 20 20", width: 15, height: 15, fill: "none", stroke: "currentColor", strokeWidth: 1.5, "aria-hidden": true },
            h("path", { d: "M16.5 8a6.7 6.7 0 1 0 .1 4M12 8h5V3" }))));
      return h("div", { className: "bps-page bp-sk-page bp-node-store-page" + (本机 ? " bp-ms-page" : "") },
        h("header", { className: "bp-sk-top bp-node-store-list-head" },
          !内嵌 && h("div", { className: "bp-node-heading" },
            h("nav", { "aria-label": "Printhub" }, [[商店, !本机], [我的, 本机]].map(([标题, 选中]) =>
              h("button", { key: 标题, type: "button", "aria-pressed": 选中, onClick: 选中 ? undefined : 切换 }, 标题))),
            操作),
          h("div", { className: "bp-market-tools" },
            就绪 && (分区 || h("div", { className: "bp-market-tabs", role: "group", "aria-label": 译("任务类型") },
              [{ id: "all", name: 内嵌 ? 译("全部") : 译("全部情境") }, ...技能情境].map(type =>
                h("button", { key: type.id, type: "button", "aria-pressed": 情境 === type.id, onClick: () => set情境(type.id) }, type.name)),
              h("span", { className: "bp-market-count", "aria-live": "polite" }, 译("{n} 个节点", { n: 卡片.length })))),
            就绪 && h("div", { className: "bp-market-bar" },
              商店搜索栏(h, { value: 搜索, "aria-label": 本机 ? 译("搜索自定义节点") : 搜索提示, placeholder: 搜索提示,
                onChange: event => set搜索(event.target.value) }), 控件, 内嵌 && 操作))),
        提示,
        !就绪 && 读取中 && h("p", { className: "bps-lede", role: "status" }, 译("正在读取…")),
        就绪 && h("div", { className: "bp-sk-results", "aria-busy": 读取中 },
          卡片.length ? h(本机 ? "div" : "ul", { className: "bp-market-grid" }, 卡片) : h("p", { className: "bp-sk-empty", role: "status" }, 空白)));
    }
