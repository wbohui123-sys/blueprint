    // 左窗「大师」页签（11-21，用户：「然后再 tab 上增加一个增加专家节点的预设的功能」「所有项目共用」）。
    // 11-24 用户：「专家页也完全照 Skill 页改」——下面 11-23 的两个页签、两列节点卡、不要标题和刷新，都换成 Skill 页那样：
    //   标题＋一句说明、右上「刷新」「新建专家」；类别一排（按带的技能落在哪个 Skill 情境）、搜索、按类筛选带数；
    //   一行一位（名字、一句话、系统自带（只 plan、spark）／自定义），右边星标；点一行、「新建专家」换到编辑那一屏，顶上「← 专家列表」回来。
    // 以下是 11-23 的旧说明，编辑那一屏（收藏、删除、简单／高级、保存）照旧：
    // 11-23 用户：「这个界面改成左右两个 tab，左边是专家列表，右边是新建/修改专家」——上面两个页签：
    //   专家列表：第一行「＋ 新建专家」，下面一行一位（名字、一句、带的技能，系统自带的标出来，右边一颗星）；点哪行都跳到右边那个页签；
    //   新建／修改专家：右上收藏、删除，下面名称、一句话介绍、带的技能、岗位页，右下保存（11-23 用户：「新建专家是专家列表的第一行，
    //   点击任何专家自动跳到右侧的 tab，修改专家界面右上有删除和收藏按键，右下角有保存按键，专家列表可以给专家星标」）。
    // 星标记在本机（localStorage `blueprint.masterStars`，一列名字），加了星的排在最前面。
    // 存在 ~/.blueprint/masters/（host 的 大师.js），后台 /studio/api/masters；系统自带的在仓库 blueprint/大师/，改它就是在用户那一层另存一张同名的。
    // 图上加节点选「专家」时挑的就是这里的卡。
    // 框里点「新建大师」会发 blueprint-open-left-tab（tab: masters, 新建: true）：页签还没挂上时先记着，挂上后接着开一张新的。
    let 大师待新建 = false;
    const 大师新建听们 = new Set();
    window.addEventListener("blueprint-open-left-tab", event => {
      if (event?.detail?.tab !== "masters" || !event.detail.新建) return;
      大师待新建 = true;
      for (const 听 of 大师新建听们) 听();
    });
    async function 大师请求(path, options) {
      const response = await fetch("/studio/api/" + path, { cache: "no-store", credentials: "same-origin", ...options });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) throw new Error(data?.message || 译("操作失败"));
      return data;
    }
    const 删图标 = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"/></svg>';
    const 星标键 = "blueprint.masterStars";
    const 读星标 = () => { try { const v = JSON.parse(localStorage.getItem(星标键) || "[]"); return Array.isArray(v) ? v.map(String) : []; } catch { return []; } };
    const 存星标 = 们 => { try { localStorage.setItem(星标键, JSON.stringify(们)); } catch {} };
    /** 加了星的排最前面，其余照原来的先后。 */
    function 排专家(们 = [], 星们 = []) {
      const 星 = new Set(星们);
      return [...们].map((x, i) => [x, i]).sort(([a, i], [b, j]) => Number(星.has(b.名)) - Number(星.has(a.名)) || i - j).map(([x]) => x);
    }
    // 系统自带的只有 plan、spark（11-24 用户：「只有 spark 和 plan 是系统预设，其他的都是自定义！」）。界面自己认名字，不靠后台给的标记——后台没重开时也标对。
    const 系统专家 = 大 => 大?.名 === "plan" || 大?.名 === "spark";
    const 空大师 = () => ({ 原名: null, 名: "", 一句: "", 技能们: [], 岗位页: "", 模型: null, 系统: false, 仓库: false });

    function 大师页({ active }) {
      use界面语言(React);
      const [们, set们] = React.useState(null);
      const [技能表, set技能表] = React.useState([]);
      const [挑, set挑] = React.useState(false), [挑词, set挑词] = React.useState("");
      const [错, set错] = React.useState("");
      const [稿, set稿] = React.useState(空大师);
      const [页, set页] = React.useState("列表");
      // 修改／新建专家分「简单」「高级」（11-23 用户：「应该有一个简单/高级，高级 tab 完整的插槽界面，所有插槽都能修改」「包括修改专家和新建专家」）。
      const [层级, set层级] = React.useState("简单");
      const [忙, set忙] = React.useState(false);
      const [话, set话] = React.useState("");
      const [星们, set星们] = React.useState(读星标);
      const [筛选, set筛选] = React.useState("all");
      const [搜索, set搜索] = React.useState("");
      const [情境, set情境] = React.useState("all");
      const [刷新, set刷新] = React.useState(0);
      const [读取中, set读取中] = React.useState(false);
      const 切星 = 名 => set星们(们 => { const 新 = 们.includes(名) ? 们.filter(x => x !== 名) : [...们, 名]; 存星标(新); return 新; });
      React.useEffect(() => {
        if (!active) return;
        const 请求 = new AbortController();
        set错(""); set读取中(true);
        大师请求("masters", { signal: 请求.signal }).then(
          data => { if (!请求.signal.aborted) set们(data.value.大师们); },
          error => { if (!请求.signal.aborted) set错(error.message); }).finally(() => { if (!请求.signal.aborted) set读取中(false); });
        大师请求("skills", { signal: 请求.signal }).then(
          data => { if (!请求.signal.aborted) // 封藏的也列：带上的技能开工时整份读进去，和 Skill 页开没开无关（11-24 用户：「里面只能选一个 audio 为什么？」）。
            set技能表((data.行们 || []).map(row => ({ 名: row.名, 说: row.说 || "" })).sort((a, b) => a.名.localeCompare(b.名))); },
          () => {});
        return () => 请求.abort();
      }, [active, 刷新]);
      // 从图纸的加节点面板点「新建大师」过来：到右边那个页签，开一张新的。
      React.useEffect(() => {
        const 开新的 = () => { if (!大师待新建) return; 大师待新建 = false; set话(""); set稿(空大师()); set页("编辑"); };
        大师新建听们.add(开新的);
        开新的();
        return () => { 大师新建听们.delete(开新的); };
      }, []);

      const 选 = 大 => { set话(""); set层级("简单"); set稿({ 原名: 大.名, 名: 大.名, 一句: 大.一句, 技能们: [...大.技能们], 岗位页: 大.岗位页, 模型: 大.模型 || null, 系统: !!大.系统, 仓库: !!大.仓库 }); set页("编辑"); };
      const 新建 = () => { set话(""); set层级("简单"); set稿(空大师()); set页("编辑"); };
      const 改 = (键, 值) => set稿(当前 => ({ ...当前, [键]: 值 }));
      async function 存() {
        if (!稿.名.trim()) { set话(译("要写名称")); return; }
        set忙(true); set话("");
        try {
          const data = await 大师请求("masters", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ 动作: "存", 原名: 稿.原名, 名: 稿.名, 一句: 稿.一句, 技能们: 稿.技能们, 岗位页: 稿.岗位页, 模型: 稿.模型 || null }) });
          set们(data.value.大师们);
          set稿({ ...data.value.大师, 原名: data.value.大师.名 });
          set话(译("存好了。图上加节点时点 dsh，就能挑它。"));
        } catch (error) { set话(error.message); } finally { set忙(false); }
      }
      /** 删一位专家：编辑那一屏右上的「删除」和列表每行星标右边的删除键（11-25 用户：「专家页，收藏按钮右边加删除键」）共用。
          plan、spark 删不了；随 Blueprint 带的其余几位删了是在这台电脑上藏起来（后台记一张藏单），再存一张同名的就又出来。 */
      async function 删专家(名) {
        if (!名 || !window.confirm(译("删掉自定义节点「{name}」？已经加在图上的节点留着，但开工时找不到这张卡了。", { name: 名 }))) return;
        set忙(true); set话("");
        try {
          const data = await 大师请求("masters", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ 动作: "删", 名 }) });
          set们(data.value.大师们);
          if (页 === "编辑" && 稿?.原名 === 名) { set稿(空大师()); set页("列表"); }
          set星们(们 => { if (!们.includes(名)) return 们; const 新 = 们.filter(x => x !== 名); 存星标(新); return 新; });
        } catch (error) { set话(error.message); } finally { set忙(false); }
      }
      const 删 = () => 删专家(稿?.原名);

      const 挑词小 = 挑词.trim().toLocaleLowerCase();
      const 可加技能 = 技能表.filter(row => !稿.技能们.includes(row.名) && (!挑词小 || (row.名 + " " + row.说).toLocaleLowerCase().includes(挑词小)));
      const 类之 = { star: 大 => 星们.includes(大.名), system: 大 => 系统专家(大), mine: 大 => !系统专家(大) };
      const 过滤项 = () => [["all", 译("全部"), 范围.length], ["star", 译("星标")], ["system", 译("系统自带")], ["mine", 译("自定义")]]
        .map(([key, label, count]) => [key, label, count ?? 范围.filter(类之[key]).length]);
      const 搜词 = 搜索.trim().toLocaleLowerCase();
      const 当前情境 = 技能情境.find(type => type.id === 情境);
      const 范围 = 当前情境 ? (们 || []).filter(大 => (大.技能们 || []).some(名 => 当前情境.skills.includes(名))) : (们 || []);
      const 可见 = 排专家(范围, 星们).filter(大 => (筛选 === "all" || 类之[筛选](大))
        && (!搜词 || [大.名, 大.一句, ...(大.技能们 || [])].some(text => text?.toLocaleLowerCase().includes(搜词))));
      const 列表 = h("div", { className: "bps-page bp-sk-page bp-ms-page" },
        h("header", { className: "bp-sk-top" },
          h("div", { className: "bp-sk-heading" },
            h("div", null,
              h("h2", null, 译("自定义节点")),  // 11-30 用户：「新建自定义节点／自定义节点/新建自定义节点」
              h("p", { className: "bps-lede" }, 译("新建节点预设，用于新建节点时快速选择节点类型"))),
            h("div", { className: "bp-sk-actions" },
              h("button", { type: "button", disabled: 读取中, onClick: () => set刷新(n => n + 1) }, 读取中 ? 译("正在读取…") : 译("刷新")),
              h("button", { type: "button", className: "bp-sk-primary", onClick: 新建 }, 译("新建")))),  // 11-30 用户：「新建两个字」
          们 && h("div", { className: "bp-sk-scenarios", role: "group", "aria-label": 译("任务类型") },
            [{ id: "all", name: 译("全部情境") }, ...技能情境].map(type =>
              h("button", { key: type.id, type: "button", "aria-pressed": 情境 === type.id,
                onClick: () => { set情境(type.id); set筛选("all"); } }, type.name))),
          当前情境 && h("p", { className: "bps-lede" }, 译("带着这类 Skill 的自定义节点：") + 当前情境.description),
          们 && h("input", { type: "search", className: "bp-sk-search", value: 搜索,
            "aria-label": 译("搜索自定义节点"), placeholder: 译("搜索名称、介绍或技能"), onChange: event => set搜索(event.target.value) }),
          们 && h("div", { className: "bp-sk-filters", role: "group", "aria-label": 译("按类筛选") },
            过滤项().map(([key, label, count]) => h("button", { key, type: "button", "aria-pressed": 筛选 === key,
              onClick: () => set筛选(key) }, label, h("span", null, count))))),
        错 && h("p", { className: "bps-error", role: "alert" }, 错),
        !们 && !错 && h("p", { className: "bps-lede", role: "status" }, 译("正在读取…")),
        们 && h("div", { className: "bp-sk-results", "aria-busy": 读取中 },
          可见.length ? h("ul", { className: "bp-sk-list" }, 可见.map(大 => {
            const 亮 = 星们.includes(大.名);
            return h("li", { className: "bp-sk-item bp-ms-item", key: 大.名, "data-star": 亮 ? "" : undefined },
              h("div", { className: "bp-sk-line" },
                // 11-24 用户：「点击专家之后直接跳转修改界面，把修改按键删掉，把现在点一下出来这个半拉的东西的结构删掉」。
                h("button", { type: "button", className: "bp-sk-row", "aria-label": 译("修改") + " · " + 大.名, onClick: () => 选(大) },
                  h("span", { className: "bp-sk-copy" }, h("strong", null, 大.名), h("span", null, 大.一句 || 译("还没写介绍"))),
                  // 这一类节点用的模型（12-04）：设了才写，没设就是跟项目。
                  大.模型?.model ? h("span", { className: "bp-ms-model", title: 译("用它开的节点默认用这个模型") }, 大.模型.model + (大.模型.reasoningEffort ? " · " + 大.模型.reasoningEffort : "")) : null,
                  h("span", { className: "bp-ms-kind" }, 系统专家(大) ? 大.名 + " · " + 译("系统自带") : 译("自定义")),
                  h("span", { className: "bp-sk-chevron", "aria-hidden": true })),
                h("div", { className: "bp-ms-acts" },
                  h("button", { type: "button", className: "bp-ms-star", "aria-pressed": 亮, title: 亮 ? 译("取消星标") : 译("加星标"),
                    "aria-label": (亮 ? 译("取消星标") : 译("加星标")) + " " + 大.名, onClick: () => 切星(大.名) }, 亮 ? "★" : "☆"),
                  // 星标右边的删除键（11-25）：plan、spark 删不了，键灰着。
                  (() => { const 锁 = 系统专家(大);
                    return h("button", { type: "button", className: "bp-ms-del", disabled: 忙 || 锁, title: 锁 ? 译("系统自带的删不了") : 译("删除"),
                      "aria-label": 译("删除") + " " + 大.名, onClick: () => void 删专家(大.名), dangerouslySetInnerHTML: { __html: 删图标 } }); })())));
          })) : h("p", { className: "bp-sk-empty", role: "status" }, 搜词 ? 译("没有匹配的自定义节点") : 译("这一类没有自定义节点")),
          // 列表这一屏删专家失败的话写在列表下面。
          话 && h("p", { className: "bp-ms-note", role: "status" }, 话)));
      // 高级：platform 包的插槽页，目标换成这位专家自己那一层（GET／POST /studio/api/platform 带 大师）。新建的还没存，先存下名称才有那一层。
      const 插槽页 = globalThis.__blueprintShared?.专家插槽页;
      const 高级 = !稿.原名
        ? h("div", { className: "bp-ms-adv-empty" },
            h("p", { className: "bp-ms-note" }, 译("插槽存在这个自定义节点自己那一层，要先有名字。先存下它（名称、介绍这些之后还能改），再在这里加插槽。")),
            h("button", { type: "button", className: "bp-sk-primary", disabled: 忙 || !稿.名.trim(), onClick: () => void 存() }, 忙 ? 译("保存中…") : 稿.名.trim() ? 译("先存下「{name}」", { name: 稿.名.trim() }) : 译("先在「基础」里写名称")),
            话 && h("p", { className: "bp-ms-note", role: "status" }, 话))
        : 插槽页 ? h("div", { className: "bp-ms-adv" }, h(插槽页, { key: 稿.原名, 大师: 稿.原名, active, 岗位: { 文: 稿.岗位页, 技能们: 稿.技能们, 改: v => 改("岗位页", v), 存, 忙 } }))
        : h("p", { className: "bp-ms-note" }, 译("插槽页还没加载，重开 Blueprint 后再打开。"));
      const 层级钮 = (键, 字) => h("button", { type: "button", role: "tab", "aria-selected": 层级 === 键, onClick: () => set层级(键) }, 字);
      const 编辑 = h("div", { className: "bps-page bp-sk-page bp-ms-page" },
        h("header", { className: "bp-sk-top" },
          h("button", { type: "button", className: "bp-ms-back", onClick: () => { set话(""); set页("列表"); } }, 译("← 自定义节点列表")),
          h("div", { className: "bp-sk-heading" },
            h("h2", null, 稿.原名 ? 译("修改「{name}」", { name: 稿.原名 }) : 译("新建自定义节点")),
            稿.原名 ? h("div", { className: "bp-sk-actions bp-ms-edit-acts" },
            h("button", { type: "button", "aria-pressed": 星们.includes(稿.原名), onClick: () => 切星(稿.原名) }, 星们.includes(稿.原名) ? 译("★ 已收藏") : 译("☆ 收藏")),
            系统专家(稿) ? null : h("button", { type: "button", className: "bp-ms-danger", disabled: 忙, onClick: () => void 删() }, 译("删除"))) : null),
          h("div", { className: "bp-ms-level", role: "tablist", "aria-label": 译("基础或高级") }, 层级钮("简单", 译("基础")), 层级钮("高级", 译("高级 · 全部插槽")))),
        h("section", { className: "bp-sk-results bp-ms-edit" },
        // 系统自带的改了名字＝另存一张新卡，原来名字下写过的插槽不跟过去（主会话 11-23 提醒的边角）。
        稿.仓库 && 稿.原名 && 稿.名.trim() && 稿.名.trim() !== 稿.原名 ? h("p", { className: "bp-ms-note" }, 译("改了名字会另存成一个新的自定义节点；「{name}」名下的插槽不会跟过去。", { name: 稿.原名 })) : null,
        ...(层级 === "高级" ? [高级] : [
        h("label", null, h("span", null, 译("名称")),
          h("input", { value: 稿.名, maxLength: 40, placeholder: 译("比如：PPT 制作"), onChange: event => 改("名", event.target.value) })),
        h("label", null, h("span", null, 译("一句话介绍：什么时候选它、它做什么（加节点时看到的就是这句）")),
          h("textarea", { rows: 3, value: 稿.一句, maxLength: 600, placeholder: 译("比如：做演示文稿，大纲、版式、成品 .pptx。要出 PPT 的活交给它。"), onChange: event => 改("一句", event.target.value) })),
        // 模型和思考程度（12-04 用户：「自定义节点，模型和思考等级应该也是可以被选择的，不同自定义节点可以有不同的模型和思维等级」）：
        // 用这张卡开的节点默认照它，开的时候还能单独换；「默认」＝跟项目。挑选那一块是图纸包的（__blueprintShared.模型挑选），和新建节点面板同一块。
        (() => { const 挑选 = globalThis.__blueprintShared?.模型挑选;
          return 挑选 ? h("div", { className: "bp-ms-field bp-ms-model-field" }, h(挑选, { 选: 稿.模型 || null, set选: v => 改("模型", v),
              偏档: 系统专家(稿) ? "low" : "high", 说: 译("跟项目：用它开的节点照项目的模型") }))
            : h("p", { className: "bp-ms-note" }, 译("模型挑选还没加载，重开 Blueprint 后再打开。")); })(),
        // 带的技能一块一块摆，学插槽页（11-24 用户：「设计应该学丙，但是是在简单页」）：点「＋」在下面列出全部技能，点一行带上；块上的 × 拿掉。
        h("div", { className: "bp-ms-field" }, h("span", null, 译("带的技能（开工时整份读进去）")),
          h("div", { className: "bp-ms-blocks" },
            稿.技能们.map(名 => h("span", { key: 名, className: "bp-ms-block", title: 技能表.find(row => row.名 === 名)?.说 || 名 }, 名,
              h("button", { type: "button", "aria-label": 译("拿掉 {name}", { name: 名 }), onClick: () => 改("技能们", 稿.技能们.filter(x => x !== 名)) }, "×"))),
            h("button", { type: "button", className: "bp-ms-block is-add", "aria-expanded": 挑, "aria-label": 译("加一份技能"), onClick: () => { set挑(!挑); set挑词(""); } }, "＋")),
          挑 && h("div", { className: "bp-ms-pick" },
            h("input", { type: "search", value: 挑词, autoFocus: true, "aria-label": 译("搜技能"), placeholder: 译("搜技能名或说明"), onChange: event => set挑词(event.target.value) }),
            可加技能.length ? h("ul", null, 可加技能.map(row => h("li", { key: row.名 },
              h("button", { type: "button", onClick: () => 改("技能们", [...稿.技能们, row.名]) }, h("strong", null, row.名), row.说 ? h("span", null, row.说) : null))))
              : h("p", { className: "bp-ms-note" }, 技能表.length ? 译("没有匹配的技能") : 译("还没有技能，去 Skill 页加")))),
        h("label", { className: "bp-ms-grow" }, h("span", null, 译("给它自己看：岗位页")),
          h("textarea", { rows: 12, value: 稿.岗位页, placeholder: 译("它是谁、怎么干活、交什么样的东西。开工时它读这一页和带的技能全文。"), onChange: event => 改("岗位页", event.target.value) })),
        话 && h("p", { className: "bp-ms-note", role: "status" }, 话),
        h("div", { className: "bp-ms-foot" },
          h("button", { type: "button", className: "bp-sk-primary", disabled: 忙, onClick: () => void 存() }, 忙 ? 译("保存中…") : 译("保存")))])));

      return 页 === "列表" ? 列表 : 编辑;
    }
