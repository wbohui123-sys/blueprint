    // 加节点时记下进入专家列表或新建表单的请求，等对应页面显示再处理。
    let 大师待操作 = null;
    const 大师操作听们 = new Set();
    const 请求大师页 = 操作 => {
      大师待操作 = 操作;
      for (const 听 of 大师操作听们) 听();
    };
    window.addEventListener("blueprint-master-create", () => 请求大师页("新建"));
    window.addEventListener("blueprint-master-browse", () => 请求大师页("列表"));
    window.addEventListener("blueprint-open-left-tab", event => {
      if (event?.detail?.tab !== "masters") return;
      if (event.detail.新建) 请求大师页("新建");
      else if (event.detail.浏览) 请求大师页("列表");
    });
    async function 大师请求(path, options) {
      const response = await fetch("/studio/api/" + path, { cache: "no-store", credentials: "same-origin", ...options });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) throw Object.assign(new Error(data?.message || 译("操作失败")), { status:response.status });
      return data;
    }
    const 星标键 = "blueprint.masterStars";
    const 读星标 = () => { try { const v = JSON.parse(localStorage.getItem(星标键) || "[]"); return Array.isArray(v) ? v.map(String) : []; } catch { return []; } };
    const 存星标 = 们 => { try { localStorage.setItem(星标键, JSON.stringify(们)); } catch {} };
    /** 加了星的排最前面，其余照原来的先后。 */
    function 排专家(们 = [], 星们 = []) {
      const 星 = new Set(星们);
      return [...们].map((x, i) => [x, i]).sort(([a, i], [b, j]) => Number(星.has(b.名)) - Number(星.has(a.名)) || i - j).map(([x]) => x);
    }
    const 空大师 = () => ({ 原名: null, 名: "", 一句: "", 技能们: [], 岗位页: "", Agent: "dsh", 模型: null, 外部模型们: {}, 系统: false, 仓库: false });
    const 大师Agent名 = 类型 => Agent管理目录.find(项 => (项.类型 || "dsh") === (类型 || "dsh"))?.名 || "DeepSeek Harness";

    // 还没有有效名称或正在改名的内容，先以独立草稿留在本机。两个窗口不会共用一份编辑缓冲。
    const 节点草稿前缀 = "blueprint.masterDraft.";
    const 新节点草稿键 = () => 节点草稿前缀 + (globalThis.crypto?.randomUUID?.() || Date.now() + "-" + Math.random());
    const 节点可改字段 = ["名", "一句", "技能们", "岗位页", "Agent", "模型", "外部模型们"];
    const 节点有修改 = (旧, 新) => 节点可改字段.some(键 => JSON.stringify(旧[键]) !== JSON.stringify(新[键]));
    const 可自动写 = ({ 稿, 原件, 锁定 }) => !锁定 && 稿.名.trim() && !稿.仓库 &&
      (稿.原名 ? 稿.原名 === 稿.名.trim() && (!原件.岗位页 || 稿.岗位页.trim()) : 稿.岗位页.trim());
    function 写节点草稿(编辑, 稿) {
      try {
        // 同一份未完成草稿可能被另一个窗口继续编辑，保存或丢弃时不能清掉对方的新输入。
        if (localStorage.getItem(编辑.键) !== (编辑.记录 ?? null)) {
          if (!稿) return true;
          编辑.键 = 新节点草稿键();
        }
        if (!稿) { localStorage.removeItem(编辑.键); 编辑.记录 = null; }
        else {
          const 内容 = Object.fromEntries(["原名", "岗位指纹", "已有稿", "显示名", ...节点可改字段].map(k => [k,稿[k]]));
          const 记录 = JSON.stringify({ 时间:Date.now(), 内容 });
          localStorage.setItem(编辑.键, 记录);
          编辑.记录 = 记录;
        }
        return true;
      } catch { return false; }
    }
    function 读节点草稿() {
      const 们 = [];
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const 键 = localStorage.key(i);
          if (!键?.startsWith(节点草稿前缀)) continue;
          try {
            const 记录 = localStorage.getItem(键);
            const { 时间, 内容 } = JSON.parse(记录);
            if (typeof 内容?.名 === "string" && typeof 内容.岗位页 === "string" && Array.isArray(内容.技能们)) 们.push({ 键, 时间, 内容, 记录 });
          } catch {}
        }
      } catch {}
      return 们.sort((a,b) => b.时间 - a.时间);
    }

    function 大师页({ active, setTab, 内嵌 = false }) {
      use界面语言(React);
      const [们, set们] = React.useState(null);
      const [技能表, set技能表] = React.useState([]);
      const [挑, set挑] = React.useState(false), [挑词, set挑词] = React.useState("");
      const [错, set错] = React.useState("");
      const [稿, set稿] = React.useState(空大师);
      const [页, set页] = React.useState("列表");
      const [看插槽, set看插槽] = React.useState(false);
      const [Agent状态, setAgent状态] = React.useState(null);
      const [忙, set忙] = React.useState(false);
      const [话, set话] = React.useState("");
      const [星们, set星们] = React.useState(读星标);
      const 待打开 = React.useRef("");
      const [只看星标, set只看星标] = React.useState(false);
      const [筛选, set筛选] = React.useState("all");
      const [回收, set回收] = React.useState([]);
      const [待删, set待删] = React.useState("");
      const [命名, set命名] = React.useState(null);
      const 在回收站 = 筛选 === "trash";
      const [搜索, set搜索] = React.useState("");
      const [情境, set情境] = React.useState("all");
      const [刷新, set刷新] = React.useState(0);
      const [读取中, set读取中] = React.useState(false);
      const 互动Of = 用作品互动(React,'node');
      use核对审核(React, 'node', active && 页 === "列表" ? 们 : null, () => set刷新(n => n+1));
      React.useEffect(() => { set待删(""); set命名(null); }, [active, 页, 搜索, 情境, 筛选, 只看星标]);
      const 切星 = 名 => set星们(们 => { const 新 = 们.includes(名) ? 们.filter(x => x !== 名) : [...们, 名]; 存星标(新); return 新; });
      React.useEffect(() => {
        if (!active) return;
        const 请求 = new AbortController();
        set错(""); set读取中(true);
        大师请求(在回收站 ? "masters?trash=1" : "masters", { signal: 请求.signal }).then(
          data => {
            if (请求.signal.aborted) return;
            set们(data.value.大师们); set回收(data.value.回收站 || []);
            if (待打开.current) {
              const 待编辑 = 待打开.current;
              const 目标 = data.value.大师们.find(x => x.名 === 待编辑);
              待打开.current = "";
              if (目标) 选(目标);
              else set话(译("没有这位专家：{name}", { name: 待编辑 }));
            }
          },
          error => { if (!请求.signal.aborted) set错(error.message); }).finally(() => { if (!请求.signal.aborted) set读取中(false); });
        大师请求("skills", { signal: 请求.signal }).then(
          data => { if (!请求.signal.aborted) // 封藏的也列：带上的技能开工时整份读进去，和 Skill 页开没开无关（11-24 用户：「里面只能选一个 audio 为什么？」）。
            set技能表((data.行们 || []).map(row => ({ 名: row.名, 说: row.说 || "" })).sort((a, b) => a.名.localeCompare(b.名))); },
          () => {});
        return () => 请求.abort();
      }, [active, 刷新, 在回收站]);
      React.useEffect(() => {
        if (!active || 页 !== "编辑") return;
        const 请求 = new AbortController();
        let 次 = 0;
        const 读 = async () => {
          const 本次 = ++次;
          const 结果 = await 大师请求("subagents/status", { signal: 请求.signal }).catch(() => null);
          if (!请求.signal.aborted && 本次 === 次) setAgent状态(结果?.value || null);
        };
        void 读();
        window.addEventListener("blueprint-agents-changed", 读);
        window.addEventListener("blueprint-agents-readiness-changed", 读);
        return () => {
          请求.abort();
          window.removeEventListener("blueprint-agents-changed", 读);
          window.removeEventListener("blueprint-agents-readiness-changed", 读);
        };
      }, [active, 页]);
      // 从图纸进入：更多专家打开列表，新建自定义节点打开空表单。
      React.useEffect(() => {
        if (!active) return;
        const 打开 = () => {
          const 操作 = 大师待操作;
          if (!操作) return;
          大师待操作 = null;
          待打开.current = 操作.编辑 || "";
          if (当前.current) { void 存(当前.current, true); 当前.current = null; }
          if (操作 === "新建") 新建();
          else { if (操作.编辑) {set筛选('all');set刷新(n=>n+1);} set话(""); set看插槽(false); set挑(false); set页("列表"); }
        };
        大师操作听们.add(打开);
        打开();
        return () => { 大师操作听们.delete(打开); };
      }, [active]);

      const 当前 = React.useRef(null);
      const [草稿们, set草稿们] = React.useState(读节点草稿);
      const [冲突, set冲突] = React.useState(false);
      const 同步草稿 = () => set草稿们(读节点草稿());
      const 草稿状态 = 编辑 => {
        if (!编辑.落盘) return 译("草稿未能写入本机，请保存后再离开");
        if (编辑.稿.原名 && 编辑.稿.名.trim() !== 编辑.稿.原名) return 译("草稿已保留，保存后改名");
        return 译("草稿已保存");
      };
      // 计时器、请求和草稿都跟随本次打开的节点，不能把迟到的响应填进下一张卡。
      const 打开编辑 = (大, 草稿) => {
        const 原件 = 大 ? { ...空大师(), ...大, 原名:大.名 } : 空大师();
        const 内容 = 草稿 ? { ...原件, ...草稿.内容 } : 原件;
        const 锁定 = !!草稿 && !!内容.原名 && (!大 || 内容.岗位指纹 !== 大.岗位指纹);
        当前.current = { 键:草稿?.键 || 新节点草稿键(), 记录:草稿?.记录, 原件, 稿:内容, 锁定, 落盘:true };
        set话(锁定 ? 译("节点已在别处修改，本机草稿已保留") : 大?.原作 ? 译("修改会保存为你的私人作品") : "");
        set冲突(锁定); set看插槽(false); set挑(false); set稿(内容); set页("编辑");
      };
      const 选 = 大 => 打开编辑(大, 读节点草稿().find(x => x.内容.原名 === 大.名 && x.内容.岗位指纹 === 大.岗位指纹));
      const 新建 = () => 打开编辑();
      const 记草稿 = 编辑 => {
        const 有改动 = 编辑.正在写 || 编辑.锁定 || 节点有修改(编辑.原件, 编辑.稿);
        编辑.落盘 = 写节点草稿(编辑, 有改动 ? 编辑.稿 : null) || !有改动;
        if (当前.current !== 编辑) 同步草稿();
      };
      const 变更 = 更新 => {
        const 编辑 = 当前.current;
        编辑.稿 = 更新(编辑.稿);
        set稿(编辑.稿);
        记草稿(编辑);
        if (!编辑.锁定) set话(可自动写(编辑) && 编辑.落盘 ? "" : 草稿状态(编辑));
        if (编辑.定时) clearTimeout(编辑.定时);
        if (typeof setTimeout === 'function' && 可自动写(编辑)) {
          编辑.定时 = setTimeout(() => void 存(编辑, true), 1200);
        }
      };
      const 改 = (键, 值) => 变更(当前 => ({ ...当前, [键]: 值 }));
      const 停表 = 编辑 => {
        if (编辑.定时) clearTimeout(编辑.定时);
        编辑.定时 = null;
      };
      async function 存(编辑 = 当前.current, 自动 = false) {
        if (!编辑) return true;
        停表(编辑);
        while (编辑.正在写) if (!await 编辑.正在写) return false;
        if (编辑.锁定) return false;
        if (自动 && !可自动写(编辑)) return false;
        if (编辑.写插槽) { try { await 编辑.写插槽; } catch { return false; } }
        const 本次 = 编辑.稿;
        const { 原名, 名, 一句, 技能们, 岗位页, Agent, 模型, 外部模型们, 岗位指纹 } = 本次;
        const 在看 = () => 当前.current === 编辑;
        if (!名.trim()) { if (在看()) set话(译("要写名称")); return false; }
        if (原名 && !节点有修改(编辑.原件, 本次)) return true;
        if (在看()) { if (!自动) set忙(true); set话(译("保存中…")); }
        编辑.正在写 = (async () => {
          try {
            const data = await 大师请求("masters", { method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ 动作: "存", 原名, 名, 一句, 技能们, 岗位页, Agent, 模型, 外部模型们, 基于:岗位指纹, ...(!原名 ? {独立新建:true} : {}), 已有稿:本次.已有稿 || 编辑.原件.已有稿, 自动 }) });
            const 新名 = data.value.大师.名;
            const 首次创作 = 编辑.原件.原作 && 新名 !== 原名;
            if (!首次创作 && 原名 && 原名 !== 新名) set星们(旧星 => {
              if (!旧星.includes(原名)) return 旧星;
              const 新星 = [...new Set(旧星.map(名称 => 名称 === 原名 ? 新名 : 名称))];
              存星标(新星);
              return 新星;
            });
            编辑.原件 = { ...空大师(), ...data.value.大师, 原名:新名 };
            // 自动写入时不重排正在输入的空白符和光标。若有新输入，只接纳服务器的名称和基线。
            const 有新输入 = 编辑.稿 !== 本次;
            if (有新输入 || 自动) {
              编辑.稿 = { ...编辑.稿, 显示名:编辑.原件.显示名, 原作:编辑.原件.原作, 改编自:编辑.原件.改编自, 原名:新名, 岗位指纹:编辑.原件.岗位指纹 };
              if (编辑.稿.名 === 名) 编辑.稿.名 = 新名;
              if (!有新输入) 编辑.原件 = 编辑.稿;
            } else 编辑.稿 = 编辑.原件;
            set们(data.value.大师们);
            if (在看()) { set稿(编辑.稿); set话(有新输入 ? "" : 首次创作 ? 译("已保存到我的创作") : 自动 ? 译("已自动保存") : 译("已保存")); }
            window.dispatchEvent(new Event("blueprint-masters-changed"));
            return true;
          } catch (error) {
            if (error.status === 409) 编辑.锁定 = true;
            if (在看()) { set冲突(!!编辑.锁定); set话(error.message); }
            return false;
          } finally {
            编辑.正在写 = null;
            记草稿(编辑);
            if (!自动) set忙(false);
          }
        })();
        return 编辑.正在写;
      }
      async function 确保保存() {
        const 编辑 = 当前.current;
        if (!编辑 || 编辑.稿.原名 !== 编辑.稿.名.trim()) throw new Error(译("请先保存修改"));
        if (编辑.写插槽) await 编辑.写插槽;
        if (!await 存(编辑) || 编辑 !== 当前.current || 节点有修改(编辑.原件, 编辑.稿))
          throw new Error(译("请先保存修改"));
      }
      async function 已恢复() {
        const 编辑 = 当前.current;
        const data = await 大师请求("masters");
        set们(data.value.大师们);
        if (编辑 && 编辑 === 当前.current) {
          const 恢复后 = data.value.大师们.find(x => x.名 === 编辑.稿.原名);
          if (恢复后) 打开编辑(恢复后);
        }
        window.dispatchEvent(new Event("blueprint-masters-changed"));
      }
      async function 保留为副本() {
        const 编辑 = 当前.current;
        set忙(true);
        try {
          // 通过既有副本入口保留插槽和受保护的来源标记。
          const { name } = await 版本请求("node", 编辑.稿.原名, "copy", { newName:新副本名(编辑.稿.原名,们) });
          const { value } = await 大师请求("masters");
          set们(value.大师们);
          const 大 = value.大师们.find(x => x.名 === name);
          if (!大 || 当前.current !== 编辑) return;
          编辑.原件 = { ...空大师(), ...大, 原名:name };
          编辑.稿 = { ...编辑.稿, 名:name, 原名:name, 岗位指纹:大.岗位指纹 };
          编辑.锁定 = false;
          set稿(编辑.稿); set冲突(false); 记草稿(编辑);
          await 存(编辑);
        } catch (error) { set话(error.message); }
        finally { set忙(false); }
      }
      const 返回列表 = () => {
        const 编辑 = 当前.current;
        if (编辑 && !编辑.落盘 && !window.confirm(译("放弃未保存的修改？"))) return;
        if (编辑) void 存(编辑, true);
        当前.current = null; set话(""); set看插槽(false); set页("列表"); 同步草稿();
      };
      React.useEffect(() => {
        if (!active || 页 !== "编辑") return;
        const 刷写 = () => { if (当前.current?.定时) void 存(当前.current, true); };
        const 快捷键 = e => {
          if (e.defaultPrevented || e.isComposing || !(e.metaKey || e.ctrlKey) || e.key?.toLowerCase() !== "s" || e.altKey || e.shiftKey) return;
          e.preventDefault(); e.stopPropagation(); void 存();
        };
        window.addEventListener("pagehide", 刷写);
        window.addEventListener("keydown", 快捷键);
        return () => {
          window.removeEventListener("pagehide", 刷写);
          window.removeEventListener("keydown", 快捷键);
          刷写();
        };
      }, [active, 页]);
      React.useEffect(() => {
        if (active && 页 === "列表") 同步草稿();
      }, [active, 页]);
      const 副本已创建 = name => {
        set筛选("mine"); set只看星标(false); set情境("all"); set搜索("");
        set话(译("已创建「{name}」", { name }));
        set刷新(n => n+1);
        window.dispatchEvent(new Event("blueprint-masters-changed"));
      };
      async function 恢复回收节点(大) {
        if (忙) return;
        set忙(true); set话(""); set错("");
        try {
          const data = await 大师请求("masters", { method:"POST", headers:{ "Content-Type":"application/json" },
              body:JSON.stringify({ 动作:"恢复", 回收键:大.回收键 }) });
          set们(data.value.大师们); set回收(data.value.回收站); set话(译("已恢复「{name}」", { name:大.名 }));
          window.dispatchEvent(new Event("blueprint-masters-changed"));
        } catch (error) { set话(error.message); }
        finally { set忙(false); set刷新(n => n+1); }
      }
      async function 删专家(名) {
        if (!名 || (页 === "编辑" && !window.confirm(译("删掉自定义节点「{name}」？已经加在图上的节点留着，但开工时找不到这张卡了。", { name: 名 })))) return;
        set待删(""); set忙(true); set话("");
        try {
          const data = await 大师请求("masters", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ 动作: "删", 名 }) });
          set们(data.value.大师们); set话(译("「{name}」已移入回收站", { name: 名 }));
          window.dispatchEvent(new Event("blueprint-masters-changed"));
          if (页 === "编辑" && 稿?.原名 === 名) {
            if (当前.current) 停表(当前.current);
            当前.current = null; set稿(空大师()); set页("列表");
          }
          set星们(们 => { if (!们.includes(名)) return 们; const 新 = 们.filter(x => x !== 名); 存星标(新); return 新; });
        } catch (error) { set话(error.message); } finally { set忙(false); }
      }
      const 删 = () => 删专家(稿?.原名);

      const 挑词小 = 挑词.trim().toLocaleLowerCase();
      const 可加技能 = 技能表.filter(row => !稿.技能们.includes(row.名) && (!挑词小 || (row.名 + " " + row.说).toLocaleLowerCase().includes(挑词小)));
      const 来源 = 大 => 大.回收键 ? "trash" : 大.自带 ? "system" : (大.原作 || 大.商店版本 && !大.改编自) ? "store" : "mine";
      const 类名 = { all: 译("全部"), mine: 译("我的创作"), favorites:译("我的收藏"), recent:译("最近使用"), published:译("已发布"), changes:译("有未发布修改"), updates:译("有可用更新"), store: 译("来自 Printhub"), system: 译("系统自带"), trash: 译("回收站") };
      const 搜词 = 搜索.trim().toLocaleLowerCase();
      const 分类 = 大 => [...new Set([...(大.商店分类 || []), ...技能情境.filter(type =>
        (大.技能们 || []).some(名 => type.skills.includes(名))).map(type => type.id)])];
      const 书架 = use作品书架(React,h,'node',active && 页 === '列表' && !在回收站 ? 们 : null,筛选,互动Of);
      const 作品 = 书架.rows;
      const 范围 = (在回收站 ? 回收 : 筛选==='recent' ? 作品 : 排专家(作品, 星们)).filter(大 => (在回收站 || 情境 === "all" || 分类(大).some(名 => 节点商店情境Of(名)?.id === 情境))
        && (在回收站 || !只看星标 || 星们.includes(大.名))
        && (!搜词 || [大.显示名,大.原作?.author,大.名, 大.一句, 大师Agent名(大.Agent), ...(大.技能们 || []), ...分类(大).map(节点商店情境字)]
          .some(text => text?.toLocaleLowerCase().includes(搜词))));
      const 可见 = 范围.filter(大 => ["all","recent","favorites"].includes(筛选) || 来源(大) === 筛选 ||
        (筛选 === "published" && (大.已公开 || 大.待审核)) || (筛选 === "changes" && 大.有未发布修改) || (筛选 === "updates" && 大.有更新));
      const 封面们 = use个人封面(React, "node", active && 页 === "列表" && !在回收站 ? 们 : null);
      const 列表 = 页 === "列表" && 节点列表框({ 本机: true, setTab, 内嵌, 新建, 刷新: () => set刷新(n => n + 1), 读取中, 就绪: !!们,
        情境, set情境, 搜索, set搜索,
        分区: h('nav',{className:'bp-market-tabs'},['all','mine','favorites','recent'].map(key=>h('button',{
          type:'button',key,'aria-pressed':筛选===key,onClick:()=>{set筛选(key);set情境('all');set只看星标(false);}
        },类名[key])),h('span',{className:'bp-market-count'},译('{n} 个节点',{n:可见.length}))),
        控件: h("div", { className: "bp-market-actions" },
          !在回收站 && h('select',{value:情境,'aria-label':译('任务类型'),onChange:e=>set情境(e.target.value)},
            h('option',{value:'all'},译('全部情境')),技能情境.map(t=>h('option',{key:t.id,value:t.id},t.name))),
          h("select", { value: 筛选, "aria-label": 译("按类筛选"), onChange: event => set筛选(event.target.value) },
            Object.entries(类名).filter(([key])=>key===筛选 || !['mine','favorites','recent'].includes(key)).map(([key, label]) => h("option", { key, value:key }, label))),
          !在回收站 && 商店收藏筛选(h, 只看星标, set只看星标)),
        提示: h(React.Fragment,null,书架.夹栏,
          错 ? h("p", { className: "bps-error", role: "alert" }, 错) : 话 && h("p", { className: "bp-ms-note", role: "status" }, 话),
          ['all','mine'].includes(筛选) && !!草稿们.length && h("div",{ className:"bp-ms-drafts" }, 草稿们.map(({ 键, 内容, 时间, 记录 }) =>
            h("div", { key:键 }, h("button",{ type:"button", disabled:忙 || 读取中,
              onClick:() => 打开编辑(们?.find(x=>x.名 === 内容.原名), { 键,内容,记录 }) },
              译("继续编辑草稿 · {name}", { name:内容.名 || 内容.原名 || 译("未命名节点") })),
              h("time", null, new Date(时间).toLocaleString()),
              h("button", { type:"button", "aria-label":译("丢弃草稿"), title:译("丢弃草稿"),
                onClick:() => { if (window.confirm(译("丢弃这份本机草稿？"))) { 写节点草稿({键,记录},null); 同步草稿(); } } }, "×"))))),
        空白: 搜词 ? 译("没有匹配的自定义节点") : 译("这一类没有自定义节点"),
        卡片: 可见.map(大 => {
          if (大.引用) return 书架.卡(大,节点封面结构(大.市场 || {name:大.显示名,categories:分类(大),skills:大.技能们}),个人作品封面(大,封面们),
            名=>window.dispatchEvent(new CustomEvent('blueprint-use-master',{detail:{名}})),async 名=>{
              const 项们=(await 大师请求('masters')).value.大师们;
              const 项=项们.find(x=>x.名===名);
              if (!项) throw new Error(译('找不到节点'));
              set们(项们);选(项);
            });
          const 亮 = 星们.includes(大.名), 锁 = 来源(大) === "system" || 大.名 === "图纸大师";
          const 模型 = (大.Agent || "dsh") === "dsh" ? 大.模型 : 大.外部模型们?.[大.Agent];
          const 星名 = 亮 ? 译("取消星标") : 译("加星标");
          const row = { name:大.显示名 || 大.名, categories:分类(大), skills:大.技能们 };
          const 编辑 = !在回收站 && !锁 && (() => 选(大));
          return 个人作品卡(h, {
            资源:大, 类型:"node", 刷新:() => set刷新(n=>n+1), 互动:互动Of(大),
            键:大.回收键 || 大.名, 名:大.名, 禁用:忙 || 读取中, 分类:节点商店情境名[row.categories[0]] || row.categories[0],
            结构:节点封面结构(row), 封面:个人作品封面(大,封面们), 简介:大.一句 || 译("还没写介绍"),
            配置:[大师Agent名(大.Agent), 模型?.model, ...(大.技能们 || [])].filter(Boolean).join(" · "),
            来源:类名[来源(大)],
            标签:译("修改") + " · " + (大.显示名 || 大.名), 打开:编辑, 修改:编辑,
            星标:筛选==='favorites' ? 书架.星(大) : !在回收站 && { "aria-pressed":亮, title:星名, "aria-label":星名 + " " + 大.名, onClick:() => 切星(大.名) },
            可发布:!在回收站 && !锁 && !大.受保护,
            使用:() => window.dispatchEvent(new CustomEvent("blueprint-use-master", { detail:{ 名:大.名 } })),
            副本:() => set命名({ 原名:大.名 }), 删除:!锁 && (() => set待删(大.名)),
            恢复:在回收站 && (() => 恢复回收节点(大)),
          });
        }) });
      const 插槽页 = globalThis.__blueprintShared?.专家插槽页;
      const 用dsh = 稿.Agent === "dsh";
      const 可配插槽 = 用dsh && 稿.原名 && 稿.名.trim() === 稿.原名 && (们?.find(大 => 大.名 === 稿.原名)?.Agent || "dsh") === "dsh";
      const 显示插槽 = 看插槽 && !!可配插槽;
      const 所编辑 = 当前.current;
      const 写插槽 = 请求 => {
        if (!所编辑) return;
        所编辑.写插槽 = 请求;
        const 结束 = () => { if (所编辑.写插槽 === 请求) 所编辑.写插槽 = null; };
        请求.then(回 => {
          结束();
          if (回?.私人稿 && 所编辑 === 当前.current) {
            const 大 = 回.私人稿;
            所编辑.原件 = {...空大师(),...大,原名:大.名};
            const 未保存 = Object.fromEntries(节点可改字段.filter(k=>k!=='名').map(k=>[k,所编辑.稿[k]]));
            所编辑.稿 = {...所编辑.原件,...未保存};
            set稿(所编辑.稿); 记草稿(所编辑); set话(译("已保存到我的创作"));
          }
          set刷新(n => n + 1);
          window.dispatchEvent(new Event("blueprint-masters-changed"));
        }, error => { 结束(); if (所编辑 === 当前.current) set话(error.message); });
      };
      const 高级 = 插槽页 ? h("div", { className: "bp-ms-adv" }, h(插槽页, { key: 稿.原名, 大师: 稿.原名, active, 写插槽,
        岗位: { 文: 稿.岗位页, 技能们: 稿.技能们, 改: v => 改("岗位页", v), 存, 忙 } }))
        : h("p", { className: "bp-ms-note" }, 译("插槽页还没加载，重开 Blueprint 后再打开。"));
      const 可运行 = 项 => !Agent状态 || (项.类型 ? Agent状态.开关?.[项.key] === true && Agent状态.就绪?.[项.key] === true : Agent状态.开关?.dsh !== false);
      const 当前Agent = Agent管理目录.find(项 => (项.类型 || "dsh") === 稿.Agent);
      const DSH模型 = globalThis.__blueprintShared?.模型挑选, 外部模型 = globalThis.__blueprintShared?.外部模型选择;
      const 外部所选 = 稿.外部模型们?.[稿.Agent];
      const 改外部模型 = 值 => 变更(当前 => ({ ...当前, 外部模型们: { ...当前.外部模型们, [稿.Agent]: 值 } }));
      const Agent标题 = 译("执行 Agent");
      const Agent栏 = h("div", { className: "bp-ms-field bp-ms-agent" },
            h("label", null, h("span", null, Agent标题),
              h("select", { value: 稿.Agent, onChange: event => { 改("Agent", event.target.value); set挑(false); set看插槽(false); set话(""); } }, Agent管理目录.map(项 =>
                h("option", { key: 项.key, value: 项.类型 || "dsh" }, 项.名 + (可运行(项) ? "" : " · " + 译("未就绪")))))),
            当前Agent && !可运行(当前Agent) ? h("button", { type: "button", className: "bp-ms-link", onClick: () =>
              window.dispatchEvent(new CustomEvent("blueprint-open-left-tab", { detail: { tab: "agents", 临时: true } })) }, 译("去 Agent 管理")) : null);
      const 模型栏 = h("div", { className: "bp-ms-field bp-ms-model-field" },
        用dsh && DSH模型 ? h(DSH模型, { 选: 稿.模型, set选: v => 改("模型", v), 说: 译("跟项目：用它开的节点照项目的模型") })
          : !用dsh && 外部模型 ? h(外部模型, { key: 稿.Agent, 类型: 稿.Agent, 选: 外部所选, set选: 改外部模型,
            可选: !忙 && (!当前Agent || 可运行(当前Agent)), 配置预设: true })
            : h("p", { className: "bp-ms-note" }, 译("模型挑选还没加载，重开 Blueprint 后再打开。")),
        !用dsh ? (外部所选 ? h("button", { type: "button", className: "bp-ms-link", onClick: () => 改外部模型(null) }, 译("恢复为 Agent 默认"))
          : h("p", { className: "bp-ms-note" }, 译("跟随 Agent 的模型设置"))) : null);
      const 原稿 = 们?.find(x => x.名 === 稿.原名);
      const 有修改 = !!当前.current && 节点有修改(当前.current.原件, 稿);
      const 编辑 = h("div", { className: "bps-page bp-sk-page bp-ms-page", 'data-resource-detail': 内嵌 ? '' : undefined },
        h("header", { className: "bp-sk-top" },
          h("button", { type: "button", className: "bp-ms-back" , disabled: 忙, onClick: () => {
            if (显示插槽) set看插槽(false);
            else 返回列表();
          } }, 显示插槽 ? 译("← 返回节点设置") : "← " + 译("我的节点")),
          h("div", { className: "bp-sk-heading" },
            h("h2", null, 显示插槽 ? 译("高级插槽") : 稿.原名 ? 译("修改「{name}」", { name: 稿.显示名 || 稿.原名 }) : 译("新建自定义节点")),
            !显示插槽 && (用dsh || 稿.原名) ? h("div", { className: "bp-sk-actions bp-ms-edit-acts" },
              用dsh ? h("button", { type: "button", className: "bp-ms-slot-entry" , disabled: 忙,
                "aria-expanded": 可配插槽 ? undefined : 看插槽, onClick: () => set看插槽(可配插槽 ? true : !看插槽) },
                译("高级插槽"), h("span", { className: "bp-sk-chevron", "aria-hidden": true })) : null,
              稿.原名 ? h("button", { type: "button", "aria-pressed": 星们.includes(稿.原名), onClick: () => 切星(稿.原名) }, 星们.includes(稿.原名) ? 译("★ 已收藏") : 译("☆ 收藏")) : null,
              稿.原名 && !稿.原作 && !稿.仓库 ? h("button", { type: "button", className: "bp-ms-danger", disabled: 忙, onClick: () => void 删() }, 译("删除")) : null) : null),
          用dsh && 看插槽 && !可配插槽 ? h("p", { className: "bp-ms-note", role: "status" }, 译("保存后进入高级插槽")) : null),
        h("section", { className: "bp-sk-results bp-ms-edit", inert: 忙 || undefined },
        ...(显示插槽 ? [高级] : [
        h("div", { className: "bp-ms-runtime" }, Agent栏, 模型栏),
        用dsh && 稿.仓库 && 稿.原名 && 稿.名.trim() && 稿.名.trim() !== 稿.原名 ? h("p", { className: "bp-ms-note" }, 译("改了名字会另存成一个新的自定义节点；「{name}」名下的插槽不会跟过去。", { name: 稿.原名 })) : null,
        h("label", null, h("span", null, 译("名称")),
          h("input", { value: 稿.名 === 稿.原名 ? 稿.显示名 || 稿.名 : 稿.名, maxLength: 40, placeholder: 译("比如：PPT 制作"), onChange: event => {
            const 名 = event.target.value;
            改("名", 名 === 稿.显示名 ? 稿.原名 : 名);
          } })),
        h("label", null, h("span", null, 译("一句话介绍：什么时候选它、它做什么（加节点时看到的就是这句）")),
          h("textarea", { rows: 3, value: 稿.一句, maxLength: 600, placeholder: 译("比如：做演示文稿，大纲、版式、成品 .pptx。要出 PPT 的活交给它。"), onChange: event => 改("一句", event.target.value) })),
        h("label", { className: "bp-ms-grow" }, h("span", null, 译("岗位页")),
          h("textarea", { rows: 6, maxLength:20000, value: 稿.岗位页, placeholder: 译("它是谁、怎么干活、交什么样的东西。"), onChange: event => 改("岗位页", event.target.value) })),
        // 带的技能一块一块摆，学插槽页（11-24 用户：「设计应该学丙，但是是在简单页」）：点「＋」在下面列出全部技能，点一行带上；块上的 × 拿掉。
        用dsh ? h("div", { className: "bp-ms-field" }, h("span", null, 译("带的技能")),
          h("div", { className: "bp-ms-blocks" },
            稿.技能们.map(名 => h("span", { key: 名, className: "bp-ms-block", title: 技能表.find(row => row.名 === 名)?.说 || 名 }, 名,
              h("button", { type: "button", "aria-label": 译("拿掉 {name}", { name: 名 }), onClick: () => 改("技能们", 稿.技能们.filter(x => x !== 名)) }, "×"))),
            h("button", { type: "button", className: "bp-ms-block is-add", "aria-expanded": 挑, "aria-label": 译("加一份技能"), onClick: () => { set挑(!挑); set挑词(""); } }, "＋")),
          挑 && h("div", { className: "bp-ms-pick" },
            h("input", { type: "search", value: 挑词, autoFocus: true, "aria-label": 译("搜技能"), placeholder: 译("搜技能名或说明"), onChange: event => set挑词(event.target.value) }),
            可加技能.length ? h("ul", null, 可加技能.map(row => h("li", { key: row.名 },
              h("button", { type: "button", onClick: () => 改("技能们", [...稿.技能们, row.名]) }, h("strong", null, row.名), row.说 ? h("span", null, row.说) : null))))
              : h("p", { className: "bp-ms-note" }, 技能表.length ? 译("没有匹配的技能") : 译("还没有技能，去 Skill 页加")))) : null])),
        !显示插槽 || 话 ? h("footer", { className: "bp-ms-foot" },
          话 ? h("p", { className: "bp-ms-note", role: "status" }, 话) : null,
          active && !显示插槽 && 原稿 && !原稿.原作 && !原稿.自带 && !原稿.受保护 && 稿.原名 !== "图纸大师" ? h(版本操作栏, {
            key: 稿.原名, React, kind: "node", name: 稿.原名, disabled: 忙, dirty: () => 有修改, revision:原稿.岗位指纹, ensureSaved:确保保存, onRestored:已恢复,
            changed: () => set刷新(n => n+1)
          }) : null,
          冲突 && 稿.原名 && h("button", { type:"button", disabled:忙, onClick:保留为副本 }, 译("另存为副本")),
          !显示插槽 ? h("button", { type: "button", className: "bp-sk-primary", disabled: 忙 || 冲突, onClick: () => void 存() }, 忙 ? 译("保存中…") : 译("保存")) : null) : null);

      return 页 === "列表" ? h(React.Fragment, null, 列表,
        active && 待删 && h(资源回收确认框, { React, 名:们?.find(x=>x.名===待删)?.显示名 || 待删, 禁用:忙 || 读取中,
          关闭:() => set待删(""), 确认:() => 删专家(待删) }),
        active && 命名 && h(资源命名框, { kind:"node", ...命名, 列表:们,
          关闭:() => set命名(null), 完成:副本已创建 })) : 编辑;
    }
