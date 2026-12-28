    // 内容来自 Studio 商店接口；获取完成后，同一份本机自定义节点库供所有蓝图使用。
    function 节点商店筛选(rows, 情境, 搜索) {
      const 搜词 = 搜索.trim().toLocaleLowerCase();
      return rows.filter(row => (情境 === "all" || row.categories.some(名 => 节点商店情境Of(名)?.id === 情境)) && (!搜词 ||
        [row.name, row.summary, row.preview, row.scenario, 商店作者(row), ...row.categories, ...row.categories.map(节点商店情境字),
          ...(row.access === "restricted" ? [] : [row.role, row.deliverable, 大师Agent名(row.agent), ...(row.skills || []), ...(row.software || [])])]
          .some(字 => 字?.toLocaleLowerCase().includes(搜词))));
    }
    const 节点商店模型字 = (模型, Agent) => (typeof 模型 === "string" ? 模型 : [模型?.provider, 模型?.model, 模型?.reasoningEffort || 模型?.effort].filter(Boolean).join(" · "))
      || (Agent && Agent !== "dsh" ? 译("沿用 Agent 的模型设置") : 译("沿用图纸的模型设置"));
    async function 节点商店请求(options = {}) {
      const response = await fetch("/studio/api/store", { cache: "no-store", credentials: "same-origin", ...options });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) throw new Error(data?.message || 译("操作失败"));
      return data.value;
    }
    const 节点商店提交 = 要 => 节点商店请求({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(要) });

    function 节点商店页({ active, setTab, 内嵌 = false, 初始节点 = null, 互动, 公共目录, 公共来源, 公共收藏, 返回画廊, 获取完成, 返回标题='Printhub' }) {
      use界面语言(React);
      const [本地目录, set目录] = React.useState(null);
      const [本地来源, set来源] = React.useState(null);
      const 目录=公共目录 || 本地目录, 来源=公共来源 || 本地来源;
      const [错, set错] = React.useState("");
      const [读取中, set读取中] = React.useState(false);
      const [刷新, set刷新] = React.useState(0);
      const [情境, set情境] = React.useState("all");
      const [搜索, set搜索] = React.useState("");
      const [排序, set排序] = React.useState("recommended"), [只看收藏, set只看收藏] = React.useState(false);
      const [所选, set所选] = React.useState(初始节点);
      const 入口互动 = React.useRef(互动);
      const [获取中, set获取中] = React.useState(null);
      const [获取错, set获取错] = React.useState(null);
      const [授权条目, set授权条目] = React.useState(null);
      const [授权码, set授权码] = React.useState("");
      const 请求中的节点 = React.useRef(null);
      const 收藏写入 = React.useRef(new Map()), 目录账号 = React.useRef();
      const 授权输入 = React.useRef(null), 获取钮 = React.useRef(null);
      const 关授权 = () => { set授权条目(null); set授权码(""); };
      const 已装本版 = node => !!node?.installedName && (node.installedVersion ?? node.version) === node.version;
      const 写回收藏 = (id, favorite, viewerId) => {
        收藏写入.current.set(id, {favorite,viewerId});
        if ((viewerId ?? '') !== (目录账号.current ?? '')) return;
        set目录(旧 => 旧?.some(节点 => 节点.id === id && 节点.favorite !== favorite)
          ? 旧.map(节点 => 节点.id === id ? { ...节点, favorite } : 节点) : 旧);
      };
      const 本地收藏 = 用商店收藏(React, "node", 节点商店提交, 写回收藏,
        active && !公共收藏 && 来源 === 'remote', 目录账号.current);
      const 收藏=公共收藏 || 本地收藏;
      React.useEffect(() => {
        if (!active || 公共目录) return;
        const 请求 = new AbortController();
        const 读取前收藏 = new Map(收藏写入.current);
        set错(""); set读取中(true);
        节点商店请求({ signal: 请求.signal }).then(value => {
          if (请求.signal.aborted) return;
          if (!Array.isArray(value?.nodes)) throw new Error(译("无法加载 Printhub 节点"));
          set来源(value.source);
          目录账号.current = value.viewerId;
          // 读取期间刚写入的收藏以写入结果为准，较早的目录响应不能把星标倒退。
          set目录(value.nodes.map(节点 => {
            const 写入 = 收藏写入.current.get(节点.id);
            return 写入 && 写入 !== 读取前收藏.get(节点.id) && (写入.viewerId ?? '') === (value.viewerId ?? '')
              ? { ...节点, favorite: 写入.favorite } : 节点;
          }));
          set所选(id => value.nodes.some(row => row.id === id) ? id : null);
        }).catch(error => {
          if (!请求.signal.aborted) set错(error.message);
        }).finally(() => {
          if (!请求.signal.aborted) set读取中(false);
        });
        return () => 请求.abort();
      }, [active, 刷新, !!公共目录]);
      React.useEffect(() => {
        if (!active || 公共目录) return;
        const 更新 = () => set刷新(n => n + 1);
        const 同步 = ({detail}) => {
          if (detail?.kind === 'node' && typeof detail.favorite === 'boolean') 写回收藏(detail.id,detail.favorite,detail.viewerId);
        };
        window.addEventListener("blueprint-masters-changed", 更新);
        window.addEventListener("blueprint-favorites-changed", 同步);
        return () => {
          window.removeEventListener("blueprint-masters-changed", 更新);
          window.removeEventListener("blueprint-favorites-changed", 同步);
        };
      }, [active, !!公共目录]);
      // 已打开过的页签从加节点面板再次进来时，也回到浏览列表。
      React.useEffect(() => {
        const 浏览 = () => { 入口互动.current = null; set所选(null); set获取错(null); 关授权(); };
        const 切页 = event => { if (event?.detail?.tab === "node-store" && event.detail.浏览) { 浏览(); set所选(event.detail.作品 || null); } };
        window.addEventListener("blueprint-node-store-browse", 浏览);
        window.addEventListener("blueprint-open-left-tab", 切页);
        return () => {
          window.removeEventListener("blueprint-node-store-browse", 浏览);
          window.removeEventListener("blueprint-open-left-tab", 切页);
        };
      }, []);

      const 去编辑 = 名 => { 请求大师页({编辑:名}); setTab('masters'); };
      const 去用 = 名 => window.dispatchEvent(new CustomEvent('blueprint-use-master',{detail:{名}}));
      async function 获取(row, accessCode, 动作='use') {
        if (请求中的节点.current) return;
        if (row.store && row.ready && 已装本版(row)) return 动作==='edit' ? 去编辑(row.installedName) : 去用(row.installedName);
        const 标记 = { id: row.id, version: row.version };
        请求中的节点.current = 标记;
        set获取中(标记); set获取错(null);
        try {
          const value = await 节点商店提交({ ...(row.store ? {action:"prepare"} : {}), kind: "node", ...标记, ...(accessCode ? { accessCode } : {}) });
          if (!value?.name) throw new Error(译("操作失败"));
          await 关联安装封面('node', row, value.name);
          const 次数 = Number.isSafeInteger(value.acquisitions) && value.acquisitions >= 0 ? { acquisitions: value.acquisitions } : {};
          const 安装 = 节点 => 节点.id === row.id && 节点.version === row.version
            ? { ...节点, ready:true, installedName: value.name, installedVersion: row.version, ...次数 } : 节点;
          if (获取完成) 获取完成(安装);
          else set目录(旧=>旧?.map(安装));
          关授权();
          window.dispatchEvent(new Event("blueprint-masters-changed"));
          if (row.store) 动作==="edit" ? 去编辑(value.name) : 去用(value.name);
        } catch (error) { set获取错({ ...标记, text: error.message }); if (accessCode) 授权输入.current?.focus(); }
        finally { 请求中的节点.current = null; set获取中(null); }
      }
      const 封面们 = use市场封面(React, 'node', 目录 || []);
      const row = 目录?.find(节点 => 节点.id === 所选);
      const 图库 = use详情图库(React, 'node', row, 封面们);
      const 评价 = use市场评价(React, h, 'node', active ? row : null, 来源, 获取钮, undefined, 入口互动.current);
      const 匹配 = (项, 节点 = row) => !!项 && !!节点 && 项.id === 节点.id && 项.version === 节点.version;
      React.useEffect(() => {
        if (!active || !row || (row.ready || !row.store) && 已装本版(row) || !匹配(授权条目)) 关授权();
      }, [active, row?.id, row?.version, row?.installedName, row?.installedVersion]);
      const 回列表 = () => { 入口互动.current = null; set所选(null); set获取错(null); 关授权(); 返回画廊?.(); };
      const 打开节点 = 节点 => {
        set所选(节点.id); set获取错(null); 关授权();
      };
      const 请求安装 = (节点,动作="use") => {
        if (请求中的节点.current || !节点.store && 已装本版(节点)) return;
        if (节点.access !== "restricted" || 节点.ready && 已装本版(节点)) { void 获取(节点,null,动作); return; }
        if (匹配(授权条目, 节点)) { 授权输入.current?.focus(); return; }
        set所选(节点.id);
        set授权条目({ 动作,id: 节点.id, version: 节点.version }); set授权码(""); set获取错(null);
      };
      const 安装文案 = 节点 => 匹配(获取中, 节点) ? 译("安装中…")
        : 已装本版(节点) ? 译("已安装") : 节点.installedName ? 译("获取新版") : 译("安装");
      const 取消授权 = () => { 获取钮.current?.focus(); 关授权(); set获取错(null); };
      const 提交授权 = event => {
        event.preventDefault();
        const code = 授权码.trim();
        if (!匹配(授权条目) || !code || 请求中的节点.current) return;
        set授权码("");
        void 获取(row, code,授权条目.动作);
      };
      const 重读 = h("button", { type: "button", disabled: 读取中, onClick: () => set刷新(n => n + 1) }, 读取中 ? 译("正在读取…") : 译("重试"));
      const 错误 = 错 && h("div", { className: "bp-node-store-error", role: "alert" }, h("p", null, 错), 重读);
      const 收藏错 = 收藏.面板?.(h) || 收藏.失败 && h("div", { className: "bp-node-store-error", role: "alert" }, h("p", null, 收藏.失败.text),
        h("button", { type: "button", onClick: 收藏.重试 }, 译("重试")));
      const 节点卡 = 节点 => 市场作品卡(h, {
        条目:节点, 封面:封面们.get(节点.id), 收藏, 打开:() => 打开节点(节点),
        禁用:!!获取中, 结构:节点封面结构(节点)
      });
      if (row) {
        const 已获取 = !!row.installedName;
        const 受限 = row.access === "restricted";
        const 显示授权 = 受限 && (!已装本版(row) || row.store && !row.ready) && 匹配(授权条目);
        const 获取错误 = 匹配(获取错) ? 获取错.text : "";
        const 阶段 = 节点商店阶段字();
        const 插槽 = row.slots || [];
        const 配置公开 = !受限 && !row.packaged;
        const 结构 = 节点封面结构(row);
        const 软件 = 配置公开 && row.software?.join(" · ");
        return h("div", { className:"bps-page bp-node-store-page bp-node-store-detail", 'data-resource-detail':内嵌 ? '' : undefined },
          h("div", { className:"bp-node-store-detail-body" }, 市场作品详情(h, {
            条目:row, 类型:'node', 作者补充:row.categories.map(节点商店情境字).join(" / "), 收藏, 图库, 评价,
            返回:h("button", { type:"button", className:"bp-node-store-back", onClick:回列表, autoFocus:true }, "← "+返回标题),
            结构, 缩略:结构, 图名:译("节点预览"), 成果:!受限 && row.deliverable,
            ...画廊关系(React,h,row,目录,节点卡,打开节点),
            标签:作品标签(h,row,返回画廊),
            摘要要求:软件 || (配置公开 && row.skills?.join(" · ")),
            规格:[
              ["Agent", (row.agent || 配置公开) && 大师Agent名(row.agent)],
              [译("AI 要求"), 配置公开 && row.model && 节点商店模型字(row.model, row.agent)],
              [译("软件要求"), 配置公开 && (软件 || 译("无需额外软件"))],
              ["Skill", 配置公开 && row.skills?.join(" · ")],
            ],
            操作:row.store ? h(React.Fragment,null,
              市场修改入口(h,row,获取中,去编辑,()=>请求安装(row,'edit'),()=>去用(row.installedName)),
              h('button',{ref:获取钮,type:'button',className:'is-primary',disabled:!!获取中,onClick:()=>请求安装(row)},
                获取中 ? 译('正在打开…') : 译('使用节点'))) : h(React.Fragment, null,
              h("button", { ref:获取钮, className:已获取 ? "" : "is-primary", type:"button", disabled:已装本版(row) || !!获取中,
                onClick:() => 请求安装(row) }, 获取错误 && !获取中 ? 译("重试") : 安装文案(row)),
              已获取 && h("button", { type:"button", className:"is-primary", onClick:() =>
                window.dispatchEvent(new CustomEvent("blueprint-use-master", { detail:{ 名:row.installedName } })) }, 译("使用"))),
            反馈:h(React.Fragment, null,
              显示授权 && h("form", { className: "bp-node-store-authorization", method: "post", autoComplete: "off", onSubmit: 提交授权 },
                h("label", null, h("span", null, 译("授权码")), h("input", { ref: 授权输入, type: "password", autoComplete: "off", autoFocus: true, value: 授权码,
                  readOnly: !!获取中, onChange: event => set授权码(event.target.value),
                  onKeyDown: event => { if (event.key === "Escape" && !获取中) { event.preventDefault(); 取消授权(); } } })),
                h("div", null,
                  h("button", { type: "button", disabled: !!获取中, onClick: 取消授权 }, 译("取消")),
                  h("button", { type: "submit", className: "bp-sk-primary", disabled: !!获取中 || !授权码.trim() }, 译("确认并获取")))),
              !row.store && 已获取 && h("div", { className:"bp-node-store-feedback", role:"status" },
                译("已添加到「我的节点」：{name}", { name:row.installedName }),
                h("button", { type:"button", onClick:() => { 请求大师页({ 编辑:row.installedName }); setTab("masters"); } }, 译("修改"))),
              获取错误 && h("p", { className:"bps-error", role:"alert" }, 获取错误), 错误, 收藏错,
              受限 && !已获取 && h("small", null, 译("输入授权码即可获取完整节点。"))),
            内容:!受限 && 插槽.length > 0 && 市场详情行(h, 译("高级插槽"), 插槽.length,
                h("div", { className:"bp-node-store-slots" }, Object.entries(阶段).flatMap(([key, label]) =>
                  插槽.filter(slot => slot.stage === key).map((slot, index) =>
                    h("section", { key:key + index, className:"bp-node-store-slot-entry" },
                      h("b", null, slot.name), h("span", null, label),
                      slot.cue && h("p", { className:"bp-node-store-cue" }, 译("触发情境"), " · ", slot.cue),
                      slot.text && h("p", null, slot.text)))))),
          })));
      }

      const 可见 = 排序商店结果(节点商店筛选(目录 || [], 情境, 搜索), 排序, 只看收藏);
      return 节点列表框({ setTab, 内嵌, 刷新: () => set刷新(n => n + 1), 读取中, 就绪: !!目录, 情境, set情境, 搜索, set搜索,
        控件: 商店筛选控件(h, 排序, set排序, 只看收藏, set只看收藏),
        提示: h(React.Fragment, null, 错误, 收藏错),
        空白: 只看收藏 ? 译("没有符合条件的收藏") : 搜索.trim() || 情境 !== "all" ? 译("没有匹配的节点") : 译("暂无节点"),
        卡片:可见.map(节点卡) });
    }
