window.__ModuleLoader__.load({
  id: "@blueprint/canvas",
  factory: (require) => {
    const React = require("react");
    const 传送门 = (() => { try { return require("react-dom")?.createPortal || null; } catch { return null; } })();
    const h = React.createElement;
    function 节点编辑面板({ 动作, 源, 选项, 提交, 关闭 }) {
      const 改名 = 动作 === '改名', 标题 = 改名 ? 译('重命名节点') : 译('接到节点');
      const 面板 = React.useRef(null), 输入 = React.useRef(null);
      const [目标, set目标] = React.useState(改名 ? 源.名字 : ''), [忙, set忙] = React.useState(false), [错, set错] = React.useState('');
      React.useLayoutEffect(() => { 面板.current.showModal(); 输入.current?.select(); }, []);
      const 确认 = async e => {
        e.preventDefault();
        const 值 = 目标.trim();
        if (!值 || 忙) return;
        if (改名 && 值 === 源.名字) { 关闭(); return; }
        set忙(true); set错('');
        try { await 提交(值); 关闭(); }
        catch (error) { set错(error.message || String(error)); set忙(false); }
      };
      return h('dialog', { ref: 面板, className: 'bpc-confirm-dialog ' + (改名 ? 'bpc-rename-dialog' : 'bpc-attach-dialog'), 'aria-label': 标题,
        onCancel: e => { e.preventDefault(); if (!忙) 关闭(); } },
        h('form', { onSubmit: 确认 },
          h('h2', null, 改名 ? 标题 + ' · ' + 源.号 : 译('把「{name}」接到节点', { name: 源.名字 || 源.号 })),
          改名 ? h('input', { ref: 输入, type: 'text', 'aria-label': 译('节点名称'), value: 目标, maxLength: 60,
            readOnly: 忙, onChange: e => { set目标(e.target.value); set错(''); } })
          : h('select', { 'aria-label': 译('请选择要接到的节点'), value: 目标, disabled: 忙, onChange: e => set目标(e.target.value) },
            h('option', { value: '' }, 译('请选择要接到的节点')),
            选项.map(n => h('option', { key: n.node_id, value: n.号 }, `${n.号} · ${n.名字 || n.号}`))),
          错 ? h('p', { role: 'alert' }, 错) : null,
          h('footer', null, h('button', { type: 'button', disabled: 忙, onClick: 关闭 }, 译('取消')),
            h('button', { type: 'submit', disabled: !目标.trim() || 忙 }, 改名 ? 译('保存') : 标题))));
    }
    // 按工具栏可用宽度收紧控件。
    function 适配项目工具栏(chrome) {
      const strip = chrome.querySelector('.bpc-command-strip');
      if (!strip) return;
      // 「全部启动」放在「全部停止」左边（11-23 用户：「开始放左边」）；渲染器是先停后启，这里挪一下。
      const 停 = strip.querySelector('.nkill')?.closest('.nkz'), 启 = strip.querySelector('.nstart')?.closest('.nkz');
      if (停 && 启 && 停.parentNode === 启.parentNode && 停.compareDocumentPosition(启) & Node.DOCUMENT_POSITION_FOLLOWING) 停.before(启);
      if (!chrome.clientWidth) return;
      strip.dataset.fit = '0';
      const style = getComputedStyle(strip);
      const controls = [...strip.querySelectorAll('.bpc-independent-add,.nkz,.bpc-master-actions,.bpc-command-tail')]
        .filter(control => control.getClientRects().length);
      const width = controls.reduce((sum, control) => {
        const css = getComputedStyle(control);
        return sum + control.getBoundingClientRect().width + parseFloat(css.marginLeft) + parseFloat(css.marginRight);
      }, 0) + Math.max(0, controls.length - 1) * parseFloat(style.columnGap);
      if (width > strip.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) + .5) strip.dataset.fit = '1';
    }
    async function rpc(method, payload, signal) {
      const response = await fetch('/studio/api/rpc', { method: 'POST', credentials: 'same-origin', signal,
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ method, payload }) });
      if (!response.ok) throw new Error(译('节点操作失败（HTTP {status}）', { status: response.status }));
      const result = await response.json();
      if (!result.ok) throw new Error(result.message || 译('节点操作失败'));
      return result.value;
    }
    const history = (id, signal, fresh = false) => 共用图纸读取(id, { signal, fresh });
    const 首页模板目录 = 创建首页模板目录();
    const 节点标志Of = 类型 => 节点标志们.get(类型 === '专家' ? '普通' : 类型);
    /* 项目（自由蓝图 11-22）：一张蓝图就是一个文件夹，新项目一个节点都没有、也没有会话，所以项目拿文件夹路径认（layout 传 `projectPath`）。
       `projects` 按路径存：{ tree（`台树` 折好的）, treeVersion, running（会话 → 此刻在不在跑）, cwd, loading, error }。 */
    const projects = new Map(), loads = new Map(), listeners = new Set();
    const refreshTimers = new Map();
    const runningVersions = new Map();
    let runningClock = 0, treeClock = 0, connectionGeneration = 0;
    let stream;
    const 树Of = data => data?.lineage?.tree || data?.tree || (data?.节点们 || data?.根们 ? data : null);
    const questionProjection = 创建问题投影();
    const questionSource = { getSnapshot: questionProjection.getSnapshot,
      subscribe(listener) { const off = questionProjection.subscribe(listener); connect(); return off; } };
    const publish = () => { for (const listener of listeners) listener(); };
    // 两列滑到底仍能同时保留全部预览，另留四个位置给最近打开的画布。
    const 项目缓存上限 = 2 * 首页每区上限 + 4;
    const 首页项目源 = {
      订阅(fn) { listeners.add(fn); return () => listeners.delete(fn); },
      取: path => projects.get(path)?.tree,
      加载: loadProject,
    };
    const 方向写入 = 图纸方向队列();
    const 项目台树 = (树, project) => 台树({ ...树, project, 无连线表: 树.连线们 == null,
      图纸方向: 方向写入.get(project)?.目标 ?? 读图纸方向(树) });
    function 显示图纸方向(key, 图纸方向) {
      const 旧 = projects.get(key);
      if (!旧?.tree) return;
      projects.set(key, { ...旧, tree: { ...旧.tree, 图纸方向 }, treeVersion: ++treeClock });
      publish();
    }
    // 同项目按点击顺序保存。画布和首页先显示最后一次选择，失败时恢复到已保存的方向。
    function 改图纸方向(key, 原, 目标, 保存) {
      const 队 = 方向写入.get(key) || { 已存: 原, 完成: Promise.resolve() };
      队.目标 = 目标;
      const 本次 = 队.完成.catch(() => {}).then(async () => {
        await 保存({ 动作: '设图纸方向', 项目: key, 方向: 目标 });
        队.已存 = 目标;
      }).finally(() => {
        if (队.完成 !== 本次) return;
        方向写入.delete(key);
        if (队.已存 !== 目标) 显示图纸方向(key, 队.已存);
      });
      队.完成 = 本次;
      方向写入.set(key, 队);
      显示图纸方向(key, 目标);
      return 本次;
    }
    /** SSE 帧、旧的会话号认回到哪个项目：路径对得上，或者树上有这个会话。 */
    const 项目Of = 键 => 键 && (projects.has(键) ? 键 : [...projects].find(([, p]) => p.tree?.nodes?.some(n => n.会话 === 键))?.[0]);
    function remember(data, key, version) {
      const receivedTree = 树Of(data);
      if (!receivedTree) throw new Error(data?.type === 'blueprint.tree'
        ? 译("项目实时图纸形状不合") : 译("项目图纸形状不合：缺少 根们 或 节点们"));
      const previous = projects.get(key);
      // 只在同一次连接内比较服务端版本。旧服务沿用本地发起顺序。
      const revision = data.treeRevision;
      const comparable = revision != null && previous?.revision != null;
      const keepTree = comparable ? revision <= previous.revision : (previous?.treeVersion || 0) > version.tree;
      if (keepTree && !previous.error) return previous;
      // 台树会派生方案灰卡与预览连线，增量只能叠在原始数据上。
      const raw = keepTree ? previous.raw : receivedTree;
      const tree = keepTree ? previous.tree : 项目台树(raw, key);
      projects.set(key, { tree, raw, revision: keepTree ? previous.revision : revision,
        treeVersion: Math.max(previous?.treeVersion || 0, version.tree), running: previous?.running || {},
        cwd: key, loading: false, error: "" });
      while (projects.size > 项目缓存上限) projects.delete(projects.keys().next().value);
      publish();
      return projects.get(key);
    }
    async function loadProject(key, force = false) {
      if (!key) return null;
      if (!force && projects.has(key)) return projects.get(key);
      if (!force && loads.has(key)) return loads.get(key);
      const version = { tree: ++treeClock, connection: connectionGeneration };
      const pending = history(key, undefined, force).then(data => {
        // 重连后的服务端可能从更小的版本号重新起算，旧请求只能跟随新快照。
        if (version.connection !== connectionGeneration)
          return loads.get(key) !== pending && loads.has(key) ? loads.get(key) : projects.get(key) || loadProject(key, true);
        return remember(data, key, version);
      })
        .finally(() => { if (loads.get(key) === pending) loads.delete(key); });
      loads.set(key, pending);
      return pending;
    }
    function 安排核对(key, ms) {
      if (refreshTimers.has(key)) return;
      refreshTimers.set(key, setTimeout(() => {
        refreshTimers.delete(key);
        if (!projects.has(key)) return;
        void loadProject(key, true).catch(error => {
          if (projects.has(key)) { projects.set(key, { ...projects.get(key), error: error.message }); publish(); }
        });
      }, ms));
    }
    function connect() {
      if (stream) return;
      // 全项目广播；不因看图提升冷会话为活会话。
      stream = new EventSource("/studio/api/stream?treeDelta=1", { withCredentials: true });
      // 重连以后每个看着的项目重读一次树（断线期间的变化不丢）。
      let opened = false;
      stream.onopen = () => {
        if (opened) connectionGeneration++;
        opened = true;
        for (const [key, previous] of projects) {
          projects.set(key, { ...previous, revision: undefined });
          void loadProject(key, true).catch(() => 安排核对(key, 1000));
        }
      };
      stream.onmessage = event => {
        try {
          const frame = JSON.parse(event.data);
          questionProjection.accept(frame);
          const key = 项目Of(frame.项目) || 项目Of(frame.root);
          // 首张图在途时也可能收到实时更新。整图直接使用，增量等基线到齐后再核对。
          if (!key && loads.has(frame.项目)) {
            const root = frame.项目;
            if (frame.type === 'blueprint.tree') remember(frame, root, { tree: ++treeClock });
            if (frame.type === 'blueprint.tree_delta') void loads.get(root).then(() => {
              if ((projects.get(root)?.revision ?? -1) < frame.treeRevision) 安排核对(root, 0);
            }, () => {});
            return;
          }
          if (frame.type === "blueprint.tree" && key) {
            remember(frame, key, { tree: ++treeClock });
          } else if (frame.type === 'blueprint.tree_delta' && key) {
            const { raw, revision } = projects.get(key);
            if (revision != null && frame.treeRevision <= revision) return;
            if (!raw?.节点们 || revision == null || frame.baseRevision !== revision || !frame.treeRevision ||
                !frame.nodes || Object.keys(frame.nodes).some(id => !Object.hasOwn(raw.节点们, id))) {
              安排核对(key, 0);
              return;
            }
            const tree = { ...raw, ...frame.fields, 节点们: { ...raw.节点们, ...frame.nodes } };
            remember({ tree, treeRevision: frame.treeRevision }, key, { tree: ++treeClock });
          } else if (frame.type === 'blueprint.busy' && typeof frame.busy === 'boolean') {
            runningVersions.set(frame.session, ++runningClock);
            for (const [root, previous] of projects) {
              if (previous.tree?.nodes?.some(node => node.会话 === frame.session)) {
                projects.set(root, { ...previous, running: { ...previous.running, [frame.session]: frame.busy } });
              }
            }
            publish();
          } else if (frame.type === "blueprint.roster_changed" && key) {
            if (!frame.treeScheduled) 安排核对(key, 250);
          } else if (frame.type === "blueprint.tree_error" && key) {
            projects.set(key, { ...projects.get(key), error: frame.message }); publish();
            // 后台重载那一刻算树失败（inactive context）：一秒后再读一次，读到就把错撤了。
            安排核对(key, 1000);
          }
        } catch (error) {
          for (const [root, previous] of projects) projects.set(root, { ...previous, error: error.message });
          publish();
        }
      };
      stream.onerror = () => {
        for (const [root, previous] of projects) projects.set(root, { ...previous, error: 译("图纸实时连接中断，正在重连") });
        publish();
      };
    }

    /* ── 图纸（自由蓝图 11-22）：最上面一排是各个第一个节点，每个节点后面接的排在它下面。
       排法在 台树.js（台树、排台树）。砖照旧由原渲染器的可选「顶栏右签」画；这里定位置、接动画、镜头、加号、拖动和删除。 */
    /* 位置变化 540ms、入场 450ms、退场 160ms；入场单独使用舒展的曲线。 */
    const 动长 = 540, 缓出 = t => 图纸缓出(t);
    const 虚卡号 = 'preview:parent';
    const 层加锚 = id => `.bpc-sib-add[data-node="${CSS.escape(String(id))}"]`;
    const 前加锚 = id => `.bpc-before-add[data-node="${CSS.escape(String(id))}"]`;
    const 子加锚 = id => `.bpc-card-add[data-node="${CSS.escape(String(id))}"]`;
    const 加卡意图 = (加在, 编号) => ({ 编号, 分支: new Set([编号]), 目标: 试排目标(加在),
      方向: 加在.前加目标 ? '上游' : 加在.并行目标 ? '并排后' : '下游' });
    const 试排目标 = 加在 => 加在?.前加目标 ?? 加在?.并行目标 ?? 加在?.子加目标;
    const 能动 = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const 线样 = el => el.classList.contains("o-gone") ? ["#A8ADAE", 1, ""] : el.classList.contains("o-idle") ? ["var(--edge-plan)", 1.25, "4 4"]
      : el.classList.contains("o-dead") ? ["var(--edge-dead)", 1, ""] : ["var(--edge-live)", 1.5, ""];

    // 折叠在外的节点仍影响拖动、分组和折叠计数。名称用于相邻加号的无障碍标签。
    function 图纸结构签(树) {
      return 树 && JSON.stringify([树.project, 树.直连编辑, 树.连线们, 树.方案们, 树.nodes.map(n => [
        n.node_id, n.号, n.名字, n.上一层, n.序, n.并行母组, n.独立摆放, n.卡片偏移, n.隐藏,
        n.队员, n.灰, n.待删, n.拍子?.length, n.带们?.length,
      ])]);
    }

    // 线在屏幕坐标里始终宽 1px。以整格索引计算落点，避免分数倍率下多次相加造成漂移。
    function 网格路径(宽, 高, 周期) {
      if (!(周期 > 0) || !Number.isFinite(周期)) return [];
      const 路径 = (步, 竖) => {
        let d = '';
        const 长 = 竖 ? 宽 : 高;
        for (let i = 0; i * 步 < 长; i++) {
          const 位 = i * 步 + .5;
          d += 竖 ? 'M' + 位 + ' 0V' + 高 : 'M0 ' + 位 + 'H' + 宽;
        }
        return d;
      };
      return [路径(周期 / 5, false), 路径(周期 / 5, true), 路径(周期, false), 路径(周期, true)];
    }

    const 取柔和皮肤 = () => document.documentElement.hasAttribute('data-blueprint-editorial-paper') ? 'paper'
      : document.documentElement.hasAttribute('data-blueprint-soft-workbench') ? 'soft' : '';
    const 订柔和皮肤 = listener => {
      window.addEventListener('blueprint-soft-workbench', listener);
      return () => window.removeEventListener('blueprint-soft-workbench', listener);
    };
    const 取极简皮肤 = () => document.documentElement.hasAttribute('data-blueprint-minimal');
    const 订极简皮肤 = listener => {
      window.addEventListener('blueprint-minimal', listener);
      return () => window.removeEventListener('blueprint-minimal', listener);
    };
    const 取工程皮肤 = () => document.documentElement.hasAttribute('data-blueprint-engineering-skin');
    const 订工程皮肤 = listener => {
      window.addEventListener('blueprint-engineering-skin', listener);
      return () => window.removeEventListener('blueprint-engineering-skin', listener);
    };
    const 工程状态标签 = () => [["ask", 译("待回答")], ["stop", 译("已停止")], ["run", 译("正在运行")],
      ["wait", 译("等待中")], ["done", 译("已完成")], ["idle", 译("未启动")], ["dead", 译("废掉")]];

    function 工程节点索引({ panelRef, items, states, query, onQuery, onLocate, onClose }) {
      return h("aside", { className: "bpc-engineering-index", ref: panelRef, "aria-label": 译("节点索引"), onKeyDown: event => { if (event.key === "Escape") onClose(); } },
        h("header", null, h("strong", null, 译("节点索引")), h("button", { type: "button", onClick: onClose, "aria-label": 译("关闭节点索引") }, "×")),
        h("div", { className: "bpc-engineering-search" },
          h("input", { autoFocus: true, type: "search", value: query, onChange: event => onQuery(event.target.value),
            placeholder: 译("搜索节点编号或名称"), "aria-label": 译("搜索节点编号或名称") })),
        h("div", { className: "bpc-engineering-results", role: "region", "aria-label": 译("节点索引") },
          items.length ? h("ul", null, items.map(({ node, state }) => h("li", { key: node.node_id },
            h("button", { type: "button", onClick: () => onLocate(node.node_id),
                style: { "--engineering-state": `var(--st-${state}-rail)` } },
              h("code", null, node.号), h("span", { className: "bpc-engineering-result-name", title: node.名字 }, node.名字),
              h("small", null, states[state]), h("span", { "aria-hidden": true }, "↗")))))
            : h("p", { role: "status" }, 译("没有匹配的节点"))));
    }
    const 取放映皮肤 = () => document.documentElement.hasAttribute('data-blueprint-cinema');
    const 订放映皮肤 = listener => {
      window.addEventListener('blueprint-cinema-skin', listener);
      return () => window.removeEventListener('blueprint-cinema-skin', listener);
    };
    /* `projectPath`：layout 当前打开的项目文件夹（自由蓝图 11-22：新项目没有节点、没有会话，拿路径认）。 */
    /* 段二（11-22 晚）：看板撤了，只有图纸；`onNeedProject()`：还没有项目（主页那张空白蓝图）时第一次建节点，请 layout 先建项目、回它的路径。 */
    function Canvas({ leftOpen = true, leftWidth = 520, leftSide = "l", leftAtTop = true, useSessions, navigate, onSelectNode, onNodeDocument, onOpenNodeTab, onProjectChange, hideWorkbenchToolbar, projectName, projectPath, onNeedProject, onGalleryChange, homeProjects, homeProjectsReady, onOpenProject, onOpenEnvironment, entryBusy, onToggleStar, onTrashProject, onEditProject, onManageProjects, templateDraft, onTemplateDraft, onOpenMasterDraft, blankPage, onBlankPage, setAddNodeTab, onTemplateDraftChanged, 渲染节点资源 }) {
      const view = 'canvas';
      const 固定首页 = !projectPath && !templateDraft && !blankPage;
      const sessionId = useSessions(state => Object.values(state.byId).find(row => (row.retainedBy?.mainView || 0) > 0)?.id);
      const 图纸键 = projectPath || '', 编辑模板 = !!templateDraft;
      const [读取状态, set读取状态] = React.useState(null);
      const data = React.useMemo(() => 读取状态?.key === 图纸键 ? 读取状态.data
        : (!编辑模板 && projects.get(图纸键)) || { tree: null, loading: !!图纸键, error: '' }, [读取状态, 图纸键, 编辑模板]);
      const [notice, setNotice] = React.useState('');
      const [资源页, set资源页] = React.useState('');
      const [资源图纸, set资源图纸] = React.useState(null);
      const [资源互动, set资源互动] = React.useState(null);
      const [模板星们, set模板星们] = React.useState(读模板星);
      React.useEffect(() => { 首页快照.记模板星(模板星们); }, [模板星们]);
      const 星模板 = 名 => set模板星们(旧 => {
        const 新 = new Set(旧);
        if (!新.delete(名)) 新.add(名);
        try { localStorage.setItem(模板星键, JSON.stringify([...新])); } catch {}
        return 新;
      });
      const 资源触发钮 = React.useRef(null);
      // 显式要求恢复时沿用上次入口。顶栏 Printhub 直接打开全部作品。
      const 上次画廊 = React.useRef(null);
      const 切资源页 = (页, 图纸 = null, 互动 = null) => {
        if (页 === '商店' || 页 === 'node-store') 上次画廊.current = { 页, 图纸, 互动 };
        set资源互动(互动);
        set资源图纸(图纸);
        set资源页(页);
      };
      const 开资源 = (页, 触发, 图纸, 互动) => {
        // 互动按钮在市场内部。返回首页时仍把焦点交还最初打开市场的按钮。
        if (!互动 || !资源触发钮.current?.isConnected) 资源触发钮.current = 触发;
        切资源页(页, 图纸, 互动);
      };
      const 清空资源 = () => {
        资源触发钮.current = null;
        切资源页('');
      };
      const 关资源 = () => {
        const 触发 = 资源触发钮.current;
        清空资源();
        if (触发) requestAnimationFrame(() => { if (触发.isConnected) 触发.focus(); });
      };
      React.useEffect(清空资源, [projectPath, blankPage]);
      React.useEffect(() => {
        const 打开 = event => {
          if (!['商店', 'node-store', 'masters', '项目库'].includes(event.detail?.tab)) return;
          const 旧 = 上次画廊.current;
          if (event.detail.常驻 && event.detail.tab === '商店' && 旧) {
            资源触发钮.current = event.detail.触发;
            切资源页(旧.页, 旧.图纸, 旧.互动);
            return;
          }
          开资源(event.detail.tab, event.detail.触发 ?? document.activeElement, event.detail.作品 || null, event.detail.互动);
        };
        window.addEventListener('blueprint-open-left-tab', 打开);
        window.addEventListener('blueprint-close-resources', 清空资源);
        return () => {
          window.removeEventListener('blueprint-open-left-tab', 打开);
          window.removeEventListener('blueprint-close-resources', 清空资源);
        };
      }, []);

      const [模板设置入口, set模板设置入口] = React.useState(null);
      const 语言 = use界面语言(React);
      const [operationVersion, redrawOperations] = React.useReducer(value => value + 1, 0);
      const pendingOperations = React.useRef(new Set());
      // 加节点面板（右边）：{ 上一层, 名字, 次 }；null＝关着。
      const [加节点目标, set加在] = React.useState(null);
      const [右键, set右键] = React.useState(null);
      const [待编辑, set待编辑] = React.useState(null);
      const 加在 = 加节点目标?.图纸键 === 图纸键 ? 加节点目标 : null;
      const [新节点待定位, set新节点待定位] = React.useState(null);
      // 记住版本叠的位置和打开前的镜头，节点内容跟着显示树更新。
      const [版本开, set版本开] = React.useState(null);
      const 版本收起Ref = React.useRef(null);
      // 画布底部一行轻提示，几秒后自己消失（11-23：继承上下文没接上时用）。
      const [轻话, set轻话] = React.useState(null), 轻话时 = React.useRef(0);
      const 轻提示 = 字 => { clearTimeout(轻话时.current); set轻话(前 => ({ 字, 次: (前?.次 || 0) + 1 })); 轻话时.current = setTimeout(() => set轻话(null), 4200); };
      const viewportRef = React.useRef(null), gridRef = React.useRef(null);
      const sceneRef = React.useRef(null), panRef = React.useRef(null);
      const zoomRef = React.useRef(null);
      const stageRef = React.useRef(null);
      const chromeRef = React.useRef(null), projectToolbarRef = React.useRef(null);
      const wiresRef = React.useRef(null);
      const motionRef = React.useRef(null), ghostRef = React.useRef(null);
      const 镜动 = React.useRef(0), 线动 = React.useRef(0);
      const 入场动效 = React.useRef(null);
      const 自动取景Ref = React.useRef(null);
      const 生长动效 = () => 入场动效.current ||= 创建图纸入场动效({ enabled: 能动 });
      React.useEffect(() => () => {
        入场动效.current?.finish();
        自动取景Ref.current?.dispose();
        cancelAnimationFrame(镜动.current); cancelAnimationFrame(线动.current);
      }, []);
      const 放映皮肤 = React.useSyncExternalStore(订放映皮肤, 取放映皮肤);
      const [放映专注, set放映专注] = React.useState(true);
      const 柔和皮肤 = React.useSyncExternalStore(订柔和皮肤, 取柔和皮肤);
      const 极简皮肤 = React.useSyncExternalStore(订极简皮肤, 取极简皮肤);
      const 工程皮肤 = React.useSyncExternalStore(订工程皮肤, 取工程皮肤);
      const 工程索引Ref = React.useRef(null), 工程索引钮Ref = React.useRef(null);
      const [工程筛选, set工程筛选] = React.useState(null);
      const [工程索引开, set工程索引开] = React.useState(false);
      const [工程搜索, set工程搜索] = React.useState('');
      // 状态只照后台给的那个字（段二 2.7），不拿 dsh 的在跑不在跑去猜。
      // 主页点模板先只画预览（12-02，模板预览.js）：只在空白页、没有项目时画；回首页、进项目就没了。
      const [模板预览, set模板预览] = React.useState(null);
      const 方向 = React.useMemo(() => 模板预览?.图纸方向 ?? 读图纸方向(data.tree), [模板预览?.图纸方向, data.tree]);
      React.useEffect(() => {
        if (!blankPage || projectPath) { set模板预览(null); return; }
        const 清除 = () => set模板预览(null);
        window.addEventListener('blueprint-clear-preview', 清除);
        return () => window.removeEventListener('blueprint-clear-preview', 清除);
      }, [blankPage, projectPath]);
      const 显示树 = React.useMemo(() => 模板预览 ? 台树(预览树Of(模板预览)) : data.tree ? 补旧版坐标(台树(data.tree)) : null, [模板预览, data.tree]);
      const [连线编辑稿, set连线编辑稿] = React.useState(null);
      const 连线稿 = view === 'canvas' && 连线编辑稿?.项目 === 显示树?.project ? 连线编辑稿 : null;
      const 连线栏Ref = React.useRef(null);
      React.useLayoutEffect(() => { 连线栏Ref.current?.focus({ preventScroll: true }); }, [连线稿?.图]);
      React.useEffect(() => { set连线编辑稿(null); }, [图纸键]);
      React.useEffect(() => {
        if (!连线稿) return;
        const 取消 = e => { if (e.key === 'Escape' && !连线稿.忙) { e.preventDefault(); set连线编辑稿(null); } };
        window.addEventListener('keydown', 取消);
        return () => window.removeEventListener('keydown', 取消);
      }, [连线稿]);
      // 新建母节点时，画布上的虚线卡跟着表单的名字和类型更新。
      const [新卡字, set新卡字] = React.useState(null);
      /* 收件箱贴在第一个节点的卡下面（11-23 用户：「贴在总管卡下面，没有总管时先不显示」；同晚撤了 superagent，「第一个节点本身就可以成为 superagent」）：
         哪一张认后台的 `树.总管`（最上面一排第一个节点）。图纸里在它旁边放一个坞，收件箱用传送门画进去，跟着图纸平移缩放。图上没有节点就不显示。
         11-27 用户：「我希望放在侧面，向上展开，不要影响节点图的结构」——坞挂在这张卡左边、底边和卡底对齐，件多了往上长；
         排布不再给它留地方。它是最上面一排（横排是最左一列）的第一张，左边和上面都没有别的卡，碰不上。 */
      const 总管号 = 显示树?.总管?.编号 != null ? String(显示树.总管.编号) : null;
      const [收件坞, set收件坞] = React.useState(null);
      // 收件箱长高了，看全的范围跟着变（不重排）。
      React.useEffect(() => {
        if (!收件坞 || typeof ResizeObserver !== 'function') return;
        const o = new ResizeObserver(() => latest.current.更新取景?.()); o.observe(收件坞);
        return () => o.disconnect();
      }, [收件坞]);
      // 收起（11-28 用户：「在所有节点的这个位置，变成一个压缩和展开的按钮，点一下可以隐藏所有子节点，包括子节点的子节点」）：
      // 收起的卡后面整棵不画；记在这台电脑上，按项目分开。
      const 收起项目 = data.tree?.project || '';
      const [收起们, set收起们] = React.useState(() => 读收起(收起项目));
      React.useEffect(() => { set收起们(读收起(收起项目)); }, [收起项目]);
      const 组位 = React.useMemo(() => 并行排位(显示树?.nodes || []), [显示树]);
      const 前加范围 = React.useMemo(() => 显示树 && 左加范围(显示树), [显示树]);
      const 收起组 = 号 => 显示树?.直连编辑 ? [号] : 组位.组员(号);
      const 已收起 = 号 => 收起组(号).some(id => 收起们.has(id));
      const 切收起 = 号 => set收起们(前 => {
        const 新 = new Set(前), 们 = 收起组(号), 开 = 们.some(id => 前.has(id));
        for (const id of 们) 开 ? 新.delete(id) : 新.add(id);
        记收起(收起项目, 新);
        return 新;
      });
      const 展开卡们 = 号们 => set收起们(前 => {
        const 新 = new Set(前);
        for (const 号 of 号们) 新.delete(号);
        if (新.size === 前.size) return 前;
        记收起(收起项目, 新);
        return 新;
      });
      const 记收起锚 = id => {
        const 砖 = stageRef.current?.querySelector(`.nbrick[data-brick="${CSS.escape(id)}"]`)?.getBoundingClientRect();
        latest.current.收起锚 = 砖 ? { id, x: 砖.left, y: 砖.top } : null;
        自动取景Ref.current?.manual();
      };
      // 右键菜单和卡旁的折叠钮都以这张卡为锚，整组展开或收起。
      const 原地切收起 = id => {
        记收起锚(id);
        切收起(id);
      };
      const 展开连线 = 连线稿?.展开;
      const 画树 = React.useMemo(() => {
        if (!显示树) return 显示树;
        // 只在编辑期间露出被收起的直连卡，原图的折叠记录保持不变。
        if (展开连线) {
          if (展开连线.方向 === '上游') return 收起树(显示树, 收起们, 展开连线.编号);
          const 保留 = new Set(收起们);
          保留.delete(展开连线.编号);
          return 收起树(显示树, 保留);
        }
        const 目标 = 试排目标(加在);
        if (目标 == null) return 收起树(显示树, 收起们);
        const 试排 = 加在.前加目标 != null ? 前置节点试排 : 加在.并行目标 != null ? 并行节点试排 : 下级节点试排;
        const 字 = 新卡字?.目标 === 加在 ? 新卡字.字 : null;
        const 树 = 试排(显示树, 目标, 虚卡号, {
          ...字, 号: 字?.号 || 预计编号(显示树.nodes), 名字: 字?.名字 || (加在.前加目标 != null ? 译('新母节点') : 译('新节点')),
        });
        return 收起树(树, 收起们, 虚卡号);
      }, [显示树, 加在, 新卡字, 收起们, 展开连线, 语言]);
      // 每张卡后面一共有几个（连后面的后面），收起钮照它画；照整棵算，收起了也知道藏着几个。
      const 结构签 = React.useMemo(() => 图纸结构签(显示树), [显示树]);
      const 后面几个 = React.useMemo(() => 后面几个Of(显示树?.nodes || [], 显示树?.直连编辑 ? 显示树.连线们 : undefined), [结构签]);
      const 工程图 = 工程皮肤 && view === 'canvas' ? 显示树 : null;
      const 工程项 = React.useMemo(() => (工程图?.nodes || []).map(node => ({
        node, state:节点砖态(node.带们.filter(band => band.种类 !== 'sub')),
      })), [工程图]);
      const 工程状态 = React.useMemo(() => {
        const groups = new Map();
        for (const { node, state } of 工程项) {
          if (!groups.has(state)) groups.set(state, []);
          groups.get(state).push(node.node_id);
        }
        return groups;
      }, [工程项]);
      const mirrorRef = React.useRef(null), 拖节点Ref = React.useRef(null), 加面板Ref = React.useRef(null), 线Ref = React.useRef(null);
      const ELK布局Ref = React.useRef(null), 连线预览Ref = React.useRef(null);
      const [排版版, set排版版] = React.useState(0);
      React.useLayoutEffect(() => () => ELK布局Ref.current?.关(), []);
      const 虚母线Ref = React.useRef(null), 虚母线来源 = React.useRef([]);
      const 面板帧 = React.useRef(0), 面板线位 = React.useRef(null), 加节点幕 = React.useRef(null);
      React.useLayoutEffect(() => () => cancelAnimationFrame(面板帧.current), []);
      const latest = React.useRef({ navigate, onSelectNode, onNodeDocument, view, tree: data.tree });
      ELK布局Ref.current ??= 创建ELK图纸服务();
      const 位置簿 = React.useMemo(() => 创建画布位置簿(极简皮肤), [极简皮肤]);
      const [整理中, set整理中] = React.useState(false);
      latest.current.微调位置 = (记录, 焦点) => {
        const { presented, 方向 } = latest.current;
        if (!记录 || !presented?.project || 整理中) return;
        位置簿.记(presented.project, 方向, 记录);
        set排版版(n => n + 1);
        if (焦点) requestAnimationFrame(() => 上次砖.current.get(焦点)?.focus({ preventScroll: true }));
      };
      Object.assign(latest.current, { 切收起, 原地切收起, 展开卡们, 已收起, 后面几个, 收起们, 前加范围, 组位 });
      latest.current = { ...latest.current, sessionId, navigate, onSelectNode, onNodeDocument, onOpenNodeTab, view, tree: 显示树, running: data.running, 项目名: projectName || '', 加在, 方向, 总管号, 连线稿,
        模板预览, set模板预览, onBlankPage, 位置簿, 整理中 };
      latest.current.开连线编辑 = (id, 侧) => {
        const { tree, 连线稿, presented, 排布果 } = latest.current;
        if (!tree?.直连编辑 || 连线稿) return;
        set加在(null);
        set版本开(null);
        const 稿 = 开始连线编辑(tree, id, 侧);
        const 展开 = 收起们.size && presented.连线们.filter(l => (侧 === '上游' ? l.到 : l.从) === id).length < 稿.初选.size;
        set连线编辑稿(展开 ? { ...稿, 展开: { 编号: id, 方向: 侧 } } : { ...稿, 冻结: 排布果, 位置簿 });
      };
      latest.current.连线选 = id => set连线编辑稿(稿 => 切换连线候选(稿, id));
      const 提交连线编辑 = async () => {
        const 稿 = latest.current.连线稿;
        if (!稿 || 稿.忙) return;
        set连线编辑稿({ ...稿, 忙: true, 错: '' });
        try {
          const 计划 = 连线编辑计划(稿);
          if (计划.加线.length || 计划.删线.length) await latest.current.平台({ 项目: 稿.项目, 动作: '改节点连线', 编号: 稿.编号,
            方向: 稿.方向, 节点们: [...稿.已选], 拖放验证: 计划.拖放验证 });
          set连线编辑稿(当前 => 当前?.图 === 稿.图 ? null : 当前);
        } catch (error) {
          set连线编辑稿(当前 => 当前?.图 === 稿.图 ? { ...稿, 错: error.message || String(error) } : 当前);
        }
      };
      // 首页和图纸库只读模板，不等加节点面板的 Agent 检查。
      const 首页模板们 = React.useSyncExternalStore(首页模板目录.订阅, 首页模板目录.取);
      // 模板在所有项目间共用，侧栏与管理页一起刷新。
      latest.current.首页管理模板 ||= async 要 => {
        const response = await fetch("/studio/api/platform", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(要) });
        const data = await response.json().catch(() => null);
        if (!data?.ok) throw new Error(data?.message || 译("没办成"));
        await 首页模板目录.刷新(true);
        return data.value;
      };
      // 商店获取成功后重新读取本地模板；预览用下载后真实的名字与结构。
      latest.current.首页刷新商店模板 = async 名 => {
        const 们 = await 首页模板目录.刷新(true);
        const 模板 = 们.find(x => x.名 === 名);
        if (!模板) throw new Error(译('没有这个模板'));
        return 模板;
      };
      const 是空图 = !data.loading && !data.error && !(显示树?.nodes?.length);
      React.useEffect(() => {
        if ((是空图 && projectPath) || 资源页 === '模板' || 资源页 === '商店') void 首页模板目录.刷新().catch(() => {});
      }, [是空图, projectPath, 资源页]);
      // 平台操作可能在 layout 切进新项目之前完成，暂存刚建的文件夹。
      React.useEffect(() => { latest.current.刚建 = null; latest.current.首页待建项目 = null; }, [projectPath]);
      latest.current.projectPath = projectPath;
      latest.current.打开编辑 = (id, 动作) => set待编辑({ id, 动作, 图纸键, 模板: 模板预览 });
      latest.current.要项目 = onNeedProject;
      latest.current.首页用模板 = async (名, 打开 = latest.current.预览模板) => {
        // 冷启动时点到的是本机预览，等同一笔目录读取完成后再打开真实模板。
        const 目录 = 首页模板目录.已读取() ? 首页模板目录.取() : await 首页模板目录.刷新();
        const 模板 = 目录.find(x => x.名 === 名);
        if (!模板) throw new Error(译('没有这个模板'));
        await 打开(模板);
      };
      // 首页和模板库的预览可以先调整结构，开工时再建项目。
      latest.current.预览模板 = async 模板 => {
        if (!latest.current.onBlankPage) throw new Error(译('请先返回主页'));
        const 预 = 开预览(模板);
        if (!预.节点们.length) throw new Error(译('模板里一个节点都没有'));
        set模板设置入口(null);
        latest.current.onBlankPage(() => {
          latest.current.模板预览 = 预;
          latest.current.set模板预览(预);
          首页快照.记打开(模板.名);
        });
      };
      const 项目模板 = 预 => {
        const 节点们 = 预览交出(预);
        if (!节点们.length) throw new Error(译('模板里一个节点都没有'));
        return { 名: 预.名, 节点们, 连线们: 预.连线们, 图纸方向: 预.图纸方向, 模型: 预.模型 };
      };
      // 「使用图纸」直接进入自己的项目。点卡片与普通项目共用工作台，节点仍等用户开口。
      latest.current.使用图纸 = async 模板 => {
        const 路径 = await latest.current.要项目({ 模板: 项目模板(开预览(模板)) });
        if (路径) 首页快照.记打开(模板.名);
      };
      /** 开工时由后端校验并创建完整项目。回 { 根, 键们: 键 → 编号 }。 */
      // 「全部开始」会同时开好几个：只建一次，同时来的等同一次（latest.current.预览成真中）。
      latest.current.预览成真 ||= () => latest.current.预览成真中 ||= (async () => {
        const 预 = latest.current.模板预览;
        set模板设置入口(null);
        const 项目 = await latest.current.要项目?.({ 暂留首页: true, 模板: 项目模板(预) }).catch(error => {
          if (latest.current.模板预览 === 预) set模板设置入口(error.settingsTab || null);
          throw error;
        });
        if (!项目?.仍可进入()) throw new Error(译('已离开模板预览'));
        const 根 = latest.current.刚建 = 项目.路径;
        latest.current.模板预览 = null; latest.current.set模板预览(null);
        项目.进入();
        return { 根, 键们: 项目.键们 };
      })().finally(() => { latest.current.预览成真中 = null; });
      // 首页缩略图和悬停预览都只展示已生效的节点和连线。
      latest.current.首页读树 ||= async (path, signal) => {
        await 方向写入.get(path)?.完成.catch(() => {});
        const 树 = 树Of(await history(path, signal));
        return 首页项目结构(项目台树(树, path), 树?.连线们 != null);
      };
      const cam = React.useRef({ x: 0, y: 0, z: 1 }), 镜头目标 = React.useRef(null);
      const project = data.tree?.project || "";
      React.useEffect(() => {
        set工程筛选(null);
        set工程索引开(false);
        set工程搜索('');
      }, [project, 工程皮肤, view]);
      const 工程焦态 = 工程状态.has(工程筛选) ? 工程筛选 : null;
      const 工程结果 = React.useMemo(() => {
        if (!工程索引开) return [];
        const query = 工程搜索.trim().toLocaleLowerCase();
        return 工程项.filter(({ node, state }) => (!工程焦态 || 工程焦态 === state) &&
          (!query || [node.号, node.名字].some(value => String(value ?? '').toLocaleLowerCase().includes(query))));
      }, [工程索引开, 工程搜索, 工程项, 工程焦态]);
      latest.current.图纸规格 = { ...(极简皮肤 ? 极简台树规格 : 工程皮肤 ? 工程台树规格 : 柔和皮肤 ? 柔和台树规格 : 台树规格), 方向 };
      latest.current.折线圆角 = 柔和皮肤 ? 7 : 0;
      /** 一个节点在左窗里是哪一份：编号、名字、它的会话（还没开始过的没有会话）。 */
      // 队员（11-27，节点自己开的子 agent）带上 `队员`：左窗认它（节点信息照图上的拼、对话最前面不放信息卡）。
      // Codex、Claude Code（节点和它们自己开的队员，11-27）没有 dsh 会话：带上 `外部`，左窗换成它的对话页；队员的「会话」是 Codex 的 thread／Claude 的 task，不是 dsh 的。
      const 节点文档 = (node, root = latest.current.tree?.project) => { const 名 = 外部名Of(node), Agent = Agent按类型[node.类型];
        const 上 = node.上一层 && latest.current.tree?.nodes.find(n => n.node_id === node.上一层);
        return { root, path: null, title: `${node.号} ${node.名字 || ''}`.trim(), id: node.号,
          当前版: node.当前版, 名字: node.名字, 描述: node.描述, parent: 上 ? { id: 上.号, name: 上.名字 } : null,
          session: 名 ? null : node.会话 || null, nodeSession: 名 ? null : node.会话 || null, ...(node.队员 ? { 队员: true } : {}),
          ...(名 ? { 类型: node.类型, 外部: { 执行者: 名, 短名: Agent.短名, model: node.外部当前模型?.model || '',
            effort: node.外部当前模型?.effort || '', ...(Agent.驱动 === 'ACP' ? { ACP: Agent.key } : {}) } } : {}) }; };
      const 外部名Of = node => Agent按类型[node.类型]?.名 || '';
      // 预览没有项目路径。把它的节点交给工作台会退出预览，重新打开上次的项目。
      const 选预览卡 = node => {
        const current = latest.current;
        if (current.tree?.project && !current.模板预览) return false;
        current.待选 = current.外部选中 = null;
        mirrorRef.current?.select('节点:' + node.node_id);
        return true;
      };
      /** 点卡时按需开会话，等用户开口或点开始。 */
      const 打开节点 = async (node, { id, root, 仍想打开, tab }) => {
        if (!仍想打开()) return;
        const 外部 = 外部名Of(node);
        const current = latest.current, doc = 节点文档(node, root || undefined);
        const 开始读取 = !外部 && !doc.session;
        if (开始读取) doc.opening = true;
        // 外部节点没有 dsh 会话，选中框需要记住本项目的卡片。
        current.外部选中 = 外部 ? { id, 项目: doc.root || '', 会话时: current.sessionId ?? null } : null;
        // 新会话的导航和名册推送可能先后抵达，两者到齐前让选中框跟着同一编号。
        const 待选 = current.待选 = 开始读取 ? { id: node.node_id, 项目: doc.root, 请求: current.打开节点请求,
          版: node.当前版, 原会话: current.sessionId } : null;
        mirrorRef.current?.select(待选 ? '节点:' + 待选.id : doc.session || id);
        if (tab === 'chat' && current.onOpenNodeTab) current.onOpenNodeTab(doc, tab);
        else current.onSelectNode(doc);
        if (doc.session) current.navigate(doc.session);
        if (!开始读取) return;
        // 先让左窗显示这张卡的资料。会话就绪前不复用上一张卡的输入框。
        let 会话 = null;
        try {
          const 值 = await current.平台({ 动作: '开对话', 编号: node.号, ...(root ? { 项目: root } : {}) });
          会话 = 值?.会话 || 值?.结果?.会话 || null;
        } catch { /* 会话暂时打不开时，仍可选中节点。 */ }
        if (!仍想打开()) return;
        const 新 = latest.current.tree?.nodes.find(n => n.node_id === node.node_id);
        if (!新 || 新.当前版 !== node.当前版 || 外部名Of(新)) return;
        会话 ||= 新.会话 || null;
        待选.会话 = 会话;
        latest.current.onSelectNode({ ...节点文档({ ...新, 会话 }, root || undefined), opening: false });
        if (会话) latest.current.navigate(会话);
      };
      /** 打开某一块的某个左窗页签（插槽、对话）。 */
      latest.current.openNodeTab = (id, tab) => {
        const current = latest.current, node = current.tree?.nodes.find(node => node.node_id === id || node.号 === id);
        if (!node) return;
        current.打开节点请求 = Symbol();
        if (选预览卡(node)) {
          if (current.模板预览 && tab !== 'chat') return current.开换类型(node.node_id);
          return;
        }
        if (!current.onOpenNodeTab) return;
        current.onOpenNodeTab(节点文档(node), tab);
        if (tab === "chat" && node.会话 && !外部名Of(node)) current.navigate(node.会话);
      };
      /** 加、改、挪、删、开始、暂停都发给平台入口（接口 2.5），带着项目文件夹。 */
      latest.current.平台 = async (要, 落位, 批次 = null) => {
        const { 方向, 位置簿 } = latest.current;
        // 模板预览上（12-02）：加、改、挪、删只改预览；开始、说话这些先建项目、照预览建好，再把编号换成真的接着做。
        if (!要.项目 && latest.current.模板预览) {
          const 果 = 预览做(latest.current.模板预览, 要);
          if (果) {
            if (latest.current.预览成真中 && 果.预览 !== latest.current.模板预览) throw new Error(译('正在用模板创建项目'));
            latest.current.模板预览 = 果.预览; latest.current.set模板预览(果.预览); return 果.值;
          }
          const 成 = await latest.current.预览成真();
          要 = { ...要, 项目: 成.根, ...(要.编号 != null ? { 编号: 成.键们[String(要.编号)] ?? 要.编号 } : {}) };
        }
        let root = 要.项目 || latest.current.tree?.project || projectPath || latest.current.刚建;
        // 主页那张空白蓝图还没有项目（段二 2.5）：第一次建节点时请 layout 先建项目（POST /project），再在里面加节点。
        if (!root && (要.动作 === '加节点' || 要.动作 === '用模板') && onNeedProject) root = latest.current.刚建 = await onNeedProject();
        if (!root) throw new Error(译('还没有项目'));
        const 送出 = async 操作 => {
          const response = await fetch("/studio/api/platform", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...操作, 项目: root }) });
          return response.json().catch(() => null);
        };
        const data = await 送出(要).catch(error => { throw Object.assign(error, { 项目: root }); });
        if (要.动作 === '重置' && !data?.ok && data?.message === '不认识的动作：重置') {
          throw new Error(译('后台尚未加载重置功能。请完全退出并重新打开 DeepSeek Harness 后重试。'));
        }
        if (!data?.ok && ['添加前置节点', '挪成母节点'].includes(要.动作) && data?.message === '不认识的动作：' + 要.动作) {
          throw new Error(译('当前后端还未加载前置节点功能，请重载 Blueprint 后重试。'));
        }
        if (!data?.ok && (要.动作 === '并行接入' || 要.并行目标) && data?.message === '不认识的动作：' + 要.动作) {
          throw new Error(译('当前后端还未加载并行接入功能，请重载 Blueprint 后重试。'));
        }
        if (!data?.ok && 要.动作 === '导入前置会话' && data?.message === '不认识的动作：导入前置会话') {
          throw new Error(译('导入服务未加载。请完全退出并重新打开 DeepSeek Harness。'));
        }
        // 支持仅前端已热更新的项目。旧后端只给带独立标记的根写坐标，拖出仍须由服务端真正解除上级。
        if (!data?.ok && 要.动作 === '摆放独立节点' && !要.断开前置 && !要.拆成独立
            && /节点.*(?:不支持|不再|不能).*独立摆放|不认识的动作：摆放独立节点/.test(data?.message || '')) {
          const 节 = projects.get(root)?.tree?.nodes.find(n => n.node_id === 要.编号);
          if (!节 || 节.队员 || 节.灰) throw new Error(data.message);
          if (节.上一层 != null) {
            if (要.只摆放整组 || 要.拖放验证) throw new Error(译('图纸结构已变化，请重试'));
            const 拆出 = await 送出({ 动作: '挪节点', 编号: 要.编号, 上一层: null });
            if (!拆出?.ok) throw new Error(拆出?.message || data.message);
          }
          const 位置 = { x: 要.x, y: 要.y };
          记旧版坐标(root, 要.编号, 位置);
          for (const 点 of 要.同行位置 || []) 记旧版坐标(root, 点.编号, { x: 点.x, y: 点.y });
          await loadProject(root, true);
          return { 位置 };
        }
        if (!data?.ok) throw Object.assign(new Error(data?.message || 译("没办成")), { 项目: root });
        if (root === latest.current.tree?.project && latest.current.tree.直连编辑 && latest.current.方向 === 方向 && latest.current.位置簿 === 位置簿) {
          const 目标 = 试排目标(latest.current.加在);
          if (目标 != null && data.value?.编号 && !落位) 落位 = 加卡意图(latest.current.加在, String(data.value.编号));
          if (落位 && data.value?.挪了 !== false) latest.current.待落位 = { root, 方向, 落位 };
        }
        if (要.动作 === '整理独立节点') 记旧版坐标(root, null);
        else if (['图纸拖放', '摆放独立节点', '挪节点', '接入独立节点', '并行接入', '挪成母节点'].includes(要.动作) && data.value?.挪了 !== false) {
          记旧版坐标(root, 要.编号);
          for (const 号 of 要.同行归位 || []) 记旧版坐标(root, 号);
          for (const 点 of 要.同行位置 || []) 记旧版坐标(root, 点.编号);
        }
        if (['改节点', '切版本', '重置', '删节点', '恢复节点'].includes(要.动作))
          globalThis.__blueprintShared?.invalidateNodeInformation?.(root, 要.编号);
        // 多个启停操作各自报告成功或失败，整图只在该批送完后核对。
        if (批次 && (要.动作 === '开始' || 要.动作 === '暂停')) {
          批次.add(root);
          return data.value;
        }
        // 改了结构：马上重读一次图，不等后台那一路推送（11-21 用户：「我希望点击确定的那一刻……就已经在画布上」）。
        if (root && ["加节点", "新建并行节点", "导入并行会话", "新建并行对话分支", "添加前置节点", "导入前置会话", "导入外部会话", "外部对话分支", "新建对话分支", "用模板", "对节点说", "改节点", "改节点连线", "图纸拖放", "挪节点", "摆放独立节点", "摆放单张卡片", "摆放分支卡片", "接入独立节点", "并行接入", "挪成母节点", "整理独立节点", "删节点", "恢复节点", "开始", "暂停", "重置", "切版本", "标记", "改方案", "确认方案", "撤方案", "回收件", "关闭收件提醒", "设模型"].includes(要.动作)) {
          if (templateDraft && root === projectPath) onTemplateDraftChanged?.(root);
          await loadProject(root, true).catch(() => {});
        }
        return data.value;
      };
      /** 卡上的开始／暂停（一个钮）：节点没开过会话也能开始，宿主会开一个干净的会话。 */
      latest.current.operate = async (number, action, 批次 = null) => {
        const root = latest.current.tree?.project, key = root + '|' + number;
        if ((!root && !latest.current.模板预览) || pendingOperations.current.has(key)) return;
        pendingOperations.current.add(key); redrawOperations(); setNotice('');
        try {
          if (action !== 'stop' && root && !latest.current.模板预览) {
            await globalThis.__blueprintShared?.flushNodeInformation?.(root, number);
            if (latest.current.tree?.project !== root) return;
          }
          await latest.current.平台({ 动作: action === 'stop' ? '暂停' : '开始', 编号: number }, undefined, 批次);
        }
        catch (error) {
          if (latest.current.tree?.project === root || (error.项目 && latest.current.projectPath === error.项目))
            setNotice(error.message || String(error));
        }
        finally { pendingOperations.current.delete(key); redrawOperations(); }
      };
      latest.current.标记节点 = 编号 => latest.current.平台({ 动作: '标记', 编号, 循环: true }).catch(error => setNotice(error?.message || String(error)));
      const 批量启停 = async (nodes, action) => {
        const 批次 = new Set();
        await Promise.all(nodes.map(node => latest.current.operate(node.号, action, 批次)));
        for (const root of 批次) {
          if (templateDraft && root === projectPath) onTemplateDraftChanged?.(root);
          await loadProject(root, true).catch(() => {});
        }
      };
      /** 工具栏上的「全部暂停」：在跑的节点一个个暂停。 */
      latest.current.全部暂停 = async () => {
        const nodes = (latest.current.tree?.nodes || []).filter(node => node.状态 === '在做');
        if (!nodes.length) { setNotice(译('没有在跑的节点')); return; }
        await 批量启停(nodes, 'stop');
      };
      /** 工具栏上的「全部启动」（11-23 用户：「全部开始的按钮怎么没了，给我加回来」）：没开始的、停了的节点一个个开始；
          在做的、等你的、等节点的、交了的、方案里还灰着的不动。 */
      latest.current.全部开始 = async () => {
        const nodes = (latest.current.tree?.nodes || []).filter(node => !node.灰 && (node.状态 === '没开始' || node.状态 === '停了'));
        if (!nodes.length) { setNotice(译('没有停着的节点')); return; }
        const root = latest.current.tree?.project;
        try {
          if (root && !latest.current.模板预览) await globalThis.__blueprintShared?.flushNodeInformation?.(root, null);
          if (latest.current.tree?.project !== root) return;
        } catch (error) { if (latest.current.tree?.project === root) setNotice(error.message || String(error)); return; }
        await 批量启停(nodes, 'start');
      };
      /** 删除：先问后台会一起删掉哪些，弹框列出来，确认才删。 */
      latest.current.删节点 = async 编号 => {
        const 项目 = latest.current.tree?.project, 模板 = latest.current.模板预览;
        try {
          const 预览 = await latest.current.平台({ 动作: '删节点预览', 编号 });
          if (!(await 确认删节点({ ...预览, 可回收: !模板 }))) return;
          if (latest.current.tree?.project !== 项目 || latest.current.模板预览 !== 模板) return;
          await latest.current.平台({ 动作: '删节点', 编号, 项目 });
        } catch (error) { setNotice(error?.message || String(error)); }
      };
      /** 卡顶的 v 钮（段三 2.4）：量出那张卡在图纸上的位置，原地开一摞；同一张再点就收起。加节点面板开着就先关。 */
      latest.current.开版本 = (id, 砖) => {
        const node = latest.current.tree?.nodes.find(n => n.node_id === id);
        if (!node || node.灰) return;
        if (版本开?.id === id && 版本收起Ref.current) { 版本收起Ref.current(); return; }
        set加在(null);
        const 卡 = { x: parseFloat(砖?.style.left) || 0, y: parseFloat(砖?.style.top) || 0, w: 砖?.offsetWidth || 200, h: 砖?.offsetHeight || 88 };
        const 原镜 = { ...cam.current }, 目标 = 版本取景(卡, 原镜, 可用());
        自动取景Ref.current?.manual();
        移镜(目标, true, false);
        set版本开({ id, 项目: latest.current.tree.project, 号: node.号, 卡, 原镜, 极简皮肤 });
      };
      const 平台读 = async (参, signal) => {
        const query = new URLSearchParams({ 项目: latest.current.tree?.project || '', ...参 });
        const response = await fetch("/studio/api/platform?" + query, { credentials: "same-origin", cache: "no-store", signal });
        const data = await response.json().catch(() => null);
        if (!data?.ok) throw new Error(data?.message || 译("读取失败"));
        return data.value;
      };
      latest.current.读版本 = async 号 => (await 平台读({ 版本: 号 }))?.版本们 || [];
      // 打开的是这个节点的对话时，侧栏跟随版本切换。
      const 看着这里 = 会话们 => !!latest.current.sessionId && (会话们 || []).includes(latest.current.sessionId);
      const 外部重读 = id => {
        const node = latest.current.tree?.nodes.find(n => n.node_id === id);
        if (node && 外部名Of(node)) window.dispatchEvent(new CustomEvent('blueprint:external-reload', { detail: { root: latest.current.tree?.project, id: node.号 } }));
      };
      latest.current.切版本 = async (id, 号, 第几版, 会话, 会话们) => {
        await latest.current.平台({ 动作: '切版本', 编号: 号, 第几版 });
        外部重读(id);
        if (!会话 || !看着这里(会话们) || latest.current.sessionId === 会话) return;
        const node = latest.current.tree?.nodes.find(n => n.node_id === id);
        if (node) latest.current.onSelectNode?.({ ...节点文档(node), session: 会话, nodeSession: 会话 });
        latest.current.navigate?.(会话);
      };
      // 重置：看着它的话，照点卡的路子打开新的这一版（会开一个干净的会话）。
      latest.current.重置版本 = async (id, 号, 会话们) => {
        const { tree, 打开节点请求, sessionId } = latest.current;
        const root = tree.project, node = tree.nodes.find(n => n.node_id === id);
        const 看着 = 看着这里(会话们);
        await latest.current.平台({ 动作: '重置', 编号: 号, 项目: root });
        if (latest.current.tree?.project !== root) return;
        if (外部名Of(node)) return 外部重读(id);
        // 读图完成后 React 可能还没重画，不能从旧卡取会话号。
        if (看着) await 打开节点({ ...node, 会话: null }, { id, root,
          仍想打开: () => latest.current.tree?.project === root && latest.current.sessionId === sessionId
            && latest.current.打开节点请求 === 打开节点请求 });
      };
      latest.current.打开版本对话 = ({ id, 项目 }, 版) => {
        const current = latest.current;
        if (current.projectPath !== 项目 || current.tree?.project !== 项目) return;
        const node = current.tree.nodes.find(n => n.node_id === id);
        if (!node) return;
        const 请求 = current.打开节点请求 = Symbol();
        current.locateStatus([id], cam.current.z);
        // 切版落库后树可能还没重画，使用版本卡给的会话号。
        void 打开节点({ ...node, 会话: 版.会话 || null }, { id, root: 项目, tab: 'chat',
          仍想打开: () => latest.current.打开节点请求 === 请求 && latest.current.projectPath === 项目 });
      };
      /** 点加号：面板从这个加号延伸出来（11-22 晚用户：「点开默认是从➕延伸出来的一个界面，二者是连着的」），`锚` 记的是那个加号。
          上一层 null＝最上面一排新开一个；灰的（方案里的）卡下面的加号＝往方案里接一个在它后面。 */
      latest.current.开加号 = (id, { 同层 = false, 独立 = false } = {}) => {
        const 节点们 = latest.current.tree?.nodes;
        const node = id == null ? null : 节点们?.find(n => n.node_id === id);
        if (id != null && (!node || node.队员 || node.待删 != null)) return;
        if (node?.灰) { latest.current.开方案加(node.方案, node.键, node.名字); return; }
        const 母 = 同层 ? 节点们.find(n => n.node_id === node.上一层) : node;
        const 锚 = node ? (同层 ? 层加锚(id) : 子加锚(id))
          : 独立 ? '.bpc-independent-add' : '.bpc-empty-add > span';
        set加在(previous => ({ 图纸键, 上一层: 母?.node_id ?? null, 名字: 母?.名字 || '', 上一层类型: 母?.类型 || '',
          同层, 并行目标: 同层 ? id : null, 子加目标: !同层 && node ? id : null, 独立, 次: (previous?.次 || 0) + 1, 锚 }));
      };
      // 在“更多专家节点”里选用时沿用原加号。直接从侧栏进入时在画布上新建。
      React.useEffect(() => {
        const 使用 = event => {
          const 名 = event.detail?.名;
          if (!名) return;
          清空资源();
          if (!加在) latest.current.开加号(null, { 独立: !是空图 });
          set加在(原 => 原 && { ...原, 选用大师:名, 次:原.次 + 1 });
        };
        window.addEventListener('blueprint-use-master', 使用);
        return () => window.removeEventListener('blueprint-use-master', 使用);
      }, [加在, 是空图]);
      latest.current.预览前加 = id => {
        const 范围 = !latest.current.加在 && id && latest.current.前加范围?.(id);
        const 母 = new Set(范围?.母们), 子 = new Set(范围?.子们);
        for (const 卡 of stageRef.current?.querySelectorAll(':scope > .nbrick') || [])
          卡.classList.toggle('bpc-group-preview', 子.has(卡.dataset.brick));
        for (const 线 of wiresRef.current?.querySelectorAll('path[data-from][data-to]') || [])
          线.classList.toggle('bpc-group-preview', 母.has(线.dataset.from) && 子.has(线.dataset.to));
      };
      latest.current.开前加号 = id => {
        const node = latest.current.tree?.nodes.find(n => n.node_id === id);
        if (!node || node.队员 || node.灰 || node.待删 != null) return;
        set加在(previous => ({ 图纸键, 上一层: null, 名字: node.名字 || node.号,
          插在前面: node.号, 前加目标: id,
          次: (previous?.次 || 0) + 1, 锚: 前加锚(id) }));
      };
      /* ── 分工方案（段二）：树上的 方案们 画成灰节点；改、加、拿掉都整份发 改方案；方案旁边「确认」「不要」。 ── */
      const 方案Of = 号 => (latest.current.tree?.方案们 || []).find(案 => String(案.号) === String(号));
      /** 点一个灰节点：右边同一个面板改它。 */
      latest.current.开方案项 = id => {
        const node = latest.current.tree?.nodes.find(node => node.node_id === id);
        if (!node?.灰) return;
        set加在(previous => ({ 图纸键, 上一层: node.上一层, 名字: node.名字, 次: (previous?.次 || 0) + 1, 锚: `.nbrick[data-brick="${CSS.escape(String(node.node_id))}"]`,
          方案: { 号: node.方案, 键: node.键, 名字: node.名字, 初: { 类型: node.类型, 大师: node.大师 || null, 名字: node.名字, 描述: node.描述, 编号: node.号 || '' } } }));
      };
      /** 卡顶的「换类型」（11-26 用户：「我希望没启动的节点，用户可以点击节点上的按钮，来切换节点类型」）：右边同一块面板，钉在这张卡旁边，只换类型。 */
      latest.current.开换类型 = async id => {
        const { tree, 模板预览: 预览 } = latest.current;
        const node = tree?.nodes.find(node => node.node_id === id);
        if (!node || node.灰 || !能换类型(node)) return;
        const 请求 = latest.current.读取换类型 = Symbol();
        if (latest.current.加在?.换类型?.编号 === node.号) { set加在(null); return; }
        set版本开(null);
        const 仍在这张图 = () => latest.current.读取换类型 === 请求 &&
          latest.current.tree?.project === tree.project && latest.current.模板预览 === 预览;
        let 关键信息;
        try {
          if (预览) {
            const 草稿 = 预览.节点们.find(节 => 节.键 === node.号);
            关键信息 = 草稿?.完整;
            if (关键信息 == null) {
              const query = new URLSearchParams({ 模板分工: 预览.名, 编号: node.号 });
              const response = await fetch('/studio/api/platform?' + query, { credentials: 'same-origin', cache: 'no-store' });
              const data = await response.json().catch(() => null);
              if (!response.ok || !data?.ok || typeof data.value !== 'string')
                throw new Error(data?.message || 译('读取失败'));
              关键信息 = data.value;
            }
          } else {
            const query = new URLSearchParams({ 项目: tree.project, id: node.号 });
            const response = await fetch('/studio/api/node-information?' + query, { credentials: 'same-origin', cache: 'no-store' });
            const data = await response.json().catch(() => null);
            if (!response.ok || !data?.ok || typeof data.value?.文件 !== 'string')
              throw new Error(data?.message || 译('读取失败'));
            关键信息 = data.value.文件;
          }
        } catch (error) {
          if (仍在这张图()) setNotice(error?.message || String(error));
          return;
        }
        if (!仍在这张图()) return;
        set加在(previous => ({ 图纸键, 上一层: node.上一层, 名字: node.名字, 次: (previous?.次 || 0) + 1, 锚: `.nbrick[data-brick="${CSS.escape(String(node.node_id))}"]`,
          换类型: { 编号: node.号, 初: { 类型: node.类型 || '普通', 大师: node.大师 || null, 名字: node.名字, 关键信息,
            模型: node.模型 || null, 外部模型: node.外部模型 || null, 外部当前模型: node.外部当前模型, 会话: node.会话 } } }));
      };
      /** 往方案里加一个：接在方案里那一项（键）后面，不给就接在提方案的那个节点后面。 */
      latest.current.开方案加 = (号, 接在 = null, 名字 = '') => {
        const 锚 = 接在 ? `.bpc-card-add[data-node="${CSS.escape(方案节点号(号, 接在))}"]` : `.bpc-plan-bar[data-plan="${CSS.escape(String(号))}"]`;
        set加在(previous => ({ 图纸键, 上一层: null, 名字, 次: (previous?.次 || 0) + 1, 方案: { 号 }, 接在, 锚 }));
      };
      latest.current.改方案 = (号, 节点们) => latest.current.平台({ 动作: '改方案', 号, 节点们 });
      /** 待删那片最上面那张卡上的「不删了」（11-26）：从方案里拿掉删它的那一项，别的项原样。 */
      latest.current.不删了 = async id => {
        const node = latest.current.tree?.nodes.find(node => node.node_id === id), 案 = node?.待删 && 方案Of(node.待删);
        const 项 = 案?.节点们?.find(x => String(x.删 ?? '') === String(node.号));
        if (!项) return;
        try { await latest.current.改方案(案.号, 方案拿掉(案.节点们, 项.键)); } catch (error) { setNotice(error?.message || String(error)); }
      };
      latest.current.拿掉方案项 = async id => {
        const node = latest.current.tree?.nodes.find(node => node.node_id === id), 案 = node && 方案Of(node.方案);
        if (!案) return;
        try { await latest.current.改方案(案.号, 方案拿掉(案.节点们, node.键)); } catch (error) { setNotice(error?.message || String(error)); }
      };
      latest.current.定方案 = async (号, 确认) => {
        const { projectPath: 项目, 打开节点请求: 请求, sessionId: 原会话 } = latest.current;
        try {
          const 说明 = 确认 ? 方案说明(方案Of(号) || {}, latest.current.tree?.nodes || []) : {};
          const 果 = await latest.current.平台({ 动作: 确认 ? '确认方案' : '撤方案', 号 });
          set加在(previous => previous?.方案 && String(previous.方案.号) === String(号) ? null : previous);
          // 新建、改、删分开说（11-25、11-26）：只说有的那几样；建了新的才提一句开工。
          const 新节点们 = 果?.新节点们 || [], 建了 = 新节点们.length;
          if (建了 && latest.current.projectPath === 项目 && latest.current.打开节点请求 === 请求 && latest.current.sessionId === 原会话)
            set新节点待定位({ 项目, 编号们: 新节点们.map(node => node.编号), 请求 });
          if (确认) setNotice(译('方案确认了：{what}。', { what: 方案几样({ 几个: 建了, 改几个: 说明.改几个, 删几个: 说明.删几个 }) || 译('没有要动的') })
            + (建了 ? 译('开工由你在图上点。') : ''));
        } catch (error) { setNotice(error?.message || String(error)); }
      };
      /* ── 收件箱（段二 2.6）：点一条——进那个节点并把镜头挪过去；分工方案就挪到那份方案、打开第一项；答就地回一句。 ── */
      latest.current.收件开节点 = 编号 => {
        const node = latest.current.tree?.nodes.find(node => node.node_id === String(编号));
        if (!node) return;
        latest.current.选节点?.(node.会话 || '节点:' + node.node_id);
        latest.current.locateStatus([node.node_id]);
      };
      latest.current.收件开方案 = 号 => {
        const 灰们 = (latest.current.tree?.nodes || []).filter(node => node.灰 && node.方案 === String(号));
        // 只有修改、删除的方案：镜头挪到被改、要删的那几张（11-25、11-26）。
        const 改们 = (latest.current.tree?.nodes || []).filter(node => node.待改 === String(号) || node.待删 === String(号));
        if (!灰们.length) { if (改们.length) latest.current.locateStatus(改们.map(node => node.node_id)); return; }
        latest.current.locateStatus([...灰们, ...改们].map(node => node.node_id));
        latest.current.开方案项(灰们[0].node_id);
      };
      // 新独立卡按提交时看到的画布找空位。建节点和保存位置合成一次写入。
      const 新建独立落点 = (要, 镜头) => {
        const { 排布尺, 排布果, 图纸规格 } = latest.current;
        if (!排布尺 || !排布果) return null;
        const { L, T, W, H } = 可用(视图留白({ leftOpen: false, leftWidth, leftSide }));
        if (!W || !H) return null;
        const { x, y, z } = 镜头;
        const 视野 = { x0: (L - x) / z, y0: (T - y) / z, x1: (L + W - x) / z, y1: (T + H - y) / z };
        const 号 = 'preview:independent';
        const { nodes } = 台树({ nodes: [{ node_id: 号, 类型: 要.类型, 大师: 要.大师, 名字: 要.名字, 描述: 要.描述 }] });
        const 单卡 = 排台树(nodes, 排布尺, 图纸规格);
        const 原 = 单卡.pos[号], 框 = 单卡.占位[0];
        return 视野独立空位(视野, { x: 框.x - 原.x, y: 框.y - 原.y, w: 框.w, h: 框.h },
          [...排布果.树框们, ...排布果.占位]);
      };
      /** 面板交上来：方案里的就改方案，不然就加节点。 */
      latest.current.交面板 = async (要, 目标) => {
        if (!目标?.方案) {
          const 原镜 = 要.独立 ? { ...cam.current } : undefined;
          const 独立位置 = 原镜 && 新建独立落点(要, 原镜);
          if (独立位置) 要 = { ...要, 独立位置 };
          // 模板预览只是改草稿，仍然只定位卡片。
          if (目标?.模板预览 || 要.动作 === '改节点') {
            const 果 = await latest.current.平台(要);
            return 原镜 && 果 ? { ...果, 原镜 } : 果;
          }
          const 请求 = latest.current.打开节点请求 = Symbol(), 原会话 = latest.current.sessionId;
          const 首页建节点 = !latest.current.projectPath && ['加节点', '导入外部会话'].includes(要.动作);
          let 新项目;
          if (首页建节点) {
            // 新建失败时在首页原地报错，重试沿用已经建好的项目。
            let 待建 = latest.current.首页待建项目;
            try {
              新项目 = await 待建;
              if (!新项目?.仍可进入()) {
                待建 = latest.current.首页待建项目 = latest.current.要项目?.({ 暂留首页: true });
                新项目 = await 待建;
              }
            } catch (error) {
              if (latest.current.首页待建项目 === 待建) latest.current.首页待建项目 = null;
              throw error;
            }
          }
          const 项目 = 新项目?.路径 || latest.current.projectPath;
          if (!项目) throw new Error(译('还没有项目'));
          const 果 = await latest.current.平台({ ...要, 项目, ...(latest.current.tree?.直连编辑 ? { 直连: true } : {}) });
          const current = latest.current;
          if (current.打开节点请求 !== 请求 || current.sessionId !== 原会话) return null;
          if (新项目) {
            if (!stageRef.current || current.projectPath || !新项目.进入()) return null;
          } else if (current.projectPath !== 项目) return null;
          return { ...果, 项目, 请求, 从首页: !!新项目, 原镜 };
        }
        const 案 = 方案Of(目标.方案.号);
        if (!案) throw new Error(译('这份方案已经没有了'));
        const 值 = { 类型: 要.类型, 大师: 要.大师, 名字: 要.名字, 描述: 要.描述 };
        await latest.current.改方案(案.号, 目标.方案.键 != null ? 方案换一个(案.节点们, 目标.方案.键, 值) : 方案加一个(案.节点们, 值, 目标.接在));
        return null;
      };
      React.useLayoutEffect(() => {
        自动取景Ref.current?.update({ project, active: false });
      }, [project]);
      // 砖上第二行、运行列表说明是服务端按界面语言拼的：切语言后等服务端知道了，再重读一遍。
      const 初语言 = React.useRef(语言);
      React.useEffect(() => {
        if (初语言.current === 语言) return;
        初语言.current = 语言;
        if (!project) return;
        void 服务端语言就绪().then(() => loadProject(project, true)).catch(() => {});
      }, [语言, project]);
      React.useEffect(() => { setNotice(''); }, [projectPath]);
      const 切方向 = () => {
        if (!project && !模板预览) return;
        const 新 = 方向 === '横' ? '竖' : '横';
        自动取景Ref.current?.manual();
        if (templateDraft) onTemplateDraftChanged?.(project);
        const 保存 = 模板预览 ? latest.current.平台({ 动作: '设图纸方向', 方向: 新 })
          : 改图纸方向(project, 方向, 新, latest.current.平台);
        void 保存.catch(error => {
          if (latest.current.tree?.project === project) setNotice(error.message || 译('保存失败'));
        });
        requestAnimationFrame(() => { if (latest.current.tree?.project === project) 看全(latest.current.图纸范围); });
      };
      const nodes = data.tree?.nodes || [];
      const 工具栏 = !hideWorkbenchToolbar && nodes.length > 0;
      const 独立入口 = view === 'canvas' && !hideWorkbenchToolbar && !!显示树?.nodes.length;
      const 来源项目 = view === 'canvas' && 工具栏 && !模板预览 && !templateDraft ? project : '';
      // 状态推送不打断分批读取。仅成员或版本变化时换批，离开图纸即取消。
      const 预热版本 = React.useMemo(() => 来源项目 && JSON.stringify(nodes.map(n =>
        [n.号, n.当前版 ?? n.会话, n.灰, n.队员])), [来源项目, data.tree]);
      React.useEffect(() => {
        if (!来源项目) return;
        return globalThis.__blueprintShared?.warmNodeInformation?.(来源项目, nodes);
      }, [来源项目, 预热版本]);
      const [来源记录,设来源记录] = React.useState(null);
      React.useEffect(() => {
        if (!来源项目) return;
        const 请求 = new AbortController();
        void 平台读({ 项目:来源项目, 来源图纸:'1' },请求.signal).then(值 => {
          if (!请求.signal.aborted) 设来源记录(值 ? { ...值, 项目:来源项目 } : null);
        }).catch(() => {}); // 旧项目没有记录，读取失败也不影响打开项目。
        return () => 请求.abort();
      }, [来源项目]);
      const 来源图纸 = 来源项目 && 来源记录?.项目 === 来源项目 ? 来源记录 : null;
      const 新模板草稿 = templateDraft && !templateDraft.原名;
      const 回收项目 = view === 'canvas' && !hideWorkbenchToolbar && !模板预览 && !新模板草稿 ? project : '';
      latest.current.回收项目 = 回收项目;
      latest.current.showProjectToolbar = 工具栏;
      React.useEffect(() => { onProjectChange?.(data); }, [data, onProjectChange]);
      const 留白 = 视图留白({ leftOpen, leftWidth, leftSide });
      const 左让 = 留白.canvasLeft;

      // 打开的是哪个项目：layout 给的文件夹路径。读一次树，之后跟着全项目广播更新。
      React.useEffect(() => {
        let active = true;
        const key = 图纸键;
        const replace = data => { if (active) set读取状态(old => old?.key === key && old.data === data ? old : { key, data }); };
        const update = () => { const project = projects.get(key); if (project) replace(project); };
        listeners.add(update); connect();
        // 再次编辑同名模板时后台会重建同路径的草稿，不沿用上次未保存的方向和节点。
        if (编辑模板) projects.delete(key);
        replace(projects.get(key) || { tree: null, loading: !!key, error: '' });
        if (key) void loadProject(key, 编辑模板).then(replace).catch(error => {
          replace({ tree: null, loading: false, error: error.message });
        });
        return () => { active = false; listeners.delete(update); };
      }, [图纸键, 编辑模板]);
      // 换项目收起创建面板。面板打开时，高亮点开的入口。
      React.useEffect(() => { set加在(null); set版本开(null); set待编辑(null); }, [project]);
      // 那个位置不在图上了（删了、换了项目）就收起版本叠。
      const 版本所在节点 = 版本开 && 版本开.项目 === 显示树?.project && 版本开.极简皮肤 === 极简皮肤
        ? 显示树.nodes.find(n => n.node_id === 版本开.id) : null;
      React.useEffect(() => { if (版本开 && !版本所在节点) set版本开(null); }, [版本开, 版本所在节点]);
      React.useLayoutEffect(() => {
        latest.current.预览前加();
        for (const 钮 of stageRef.current?.querySelectorAll(':scope > .bpc-add') || [])
          钮.classList.toggle('is-open', !!加在?.锚 && 钮.matches(加在.锚));
      }, [加在]);

      /* ── 镜头：图纸整张平移缩放（示意图的做法），网格跟着走 ── */
      // 尺寸只在窗口变化时读取。滚动复用同一层，缩放只更新四条路径，避免反复填充四层全屏渐变。
      const 网格尺寸 = React.useRef({ 宽: 0, 高: 0 });
      const 画格 = (网格, 大) => {
        const { 宽, 高 } = 网格尺寸.current;
        if (!宽 || !高 || !网格.firstElementChild) return;
        const 路们 = 网格.firstElementChild.children;
        网格路径(宽, 高, 大).forEach((d, i) => 路们[i].setAttribute('d', d));
      };
      React.useLayoutEffect(() => {
        const 网格 = gridRef.current;
        if (!网格) return;
        const 量 = () => {
          const 宽 = 网格.clientWidth, 高 = 网格.clientHeight, 旧 = 网格尺寸.current;
          if (旧.宽 === 宽 && 旧.高 === 高) return;
          网格尺寸.current = { 宽, 高 };
          画格(网格, Number(网格.dataset.pitch) || 120);
        };
        const observer = new ResizeObserver(量);
        observer.observe(网格); 量();
        return () => observer.disconnect();
      }, []);
      const 摆 = (跟镜 = false) => {
        const { x, y, z } = cam.current, viewport = viewportRef.current, 平移层 = panRef.current, scene = sceneRef.current;
        if (!viewport || !平移层 || !scene) return;
        // 位移落在整像素上，图纸不压在两个像素之间；镜头本身仍记小数，拖动、缩放不漂。
        const d = window.devicePixelRatio || 1, px = Math.round(x * d) / d, py = Math.round(y * d) / d;
        /* 平移和缩放分两层：外层只平移、常驻独立图层（按屏幕原生清晰度画，滑动时整层挪、不重画也不糊）；
           里层只缩放、不单独成层，每次按当前比例直接画进外层。缩放若挂在独立图层上，浏览器会按旧比例拉伸发糊。 */
        const 移 = `translate(${px}px,${py}px)`, 缩 = `scale(${z})`;
        if (平移层.dataset.cam !== 移) { 平移层.dataset.cam = 移; 平移层.style.transform = 移; }
        if (scene.dataset.cam !== 缩) { scene.dataset.cam = 缩; scene.style.transform = 缩; }
        const 固定网格 = viewport.hasAttribute('data-fixed-home'), 格比 = 固定网格 ? 1 : z;
        const 大 = 120 * 格比, 小 = 24 * 格比;
        const 网格 = gridRef.current;
        if (网格) {
          const 周期 = String(大);
          if (网格.dataset.pitch !== 周期) {
            网格.dataset.pitch = 周期;
            画格(网格, 大);
            // 点阵皮肤沿用原来的层次与半径。
            网格.style.backgroundSize = `${大}px ${大}px,${大}px ${大}px,${小}px ${小}px,${小}px ${小}px`;
          }
          // 网格每格重复，只移动一格内的距离，平移时复用背景图层。
          const 回绕 = 值 => {
            const 余 = 值 % 大;
            return 余 > 0 ? 余 - 大 : 余;
          };
          const 网格位 = 固定网格 ? '' : `translate(${回绕(px)}px,${回绕(py)}px)`;
          if (网格.style.transform !== 网格位) 网格.style.transform = 网格位;
        }
        // 柔和皮肤的点阵按比例淡出细点（柔和工作台.css）。
        const 比 = 格比.toFixed(3);
        if (viewport.dataset.z !== 比) { viewport.dataset.z = 比; 网格?.style.setProperty('--bpc-z', 比); }
        const 百分比 = Math.round(z * 100) + "%";
        if (zoomRef.current && zoomRef.current.textContent !== 百分比) zoomRef.current.textContent = 百分比;
        // 点开加号时，首页内容随面板挪出空间，网格始终固定在窗口上。
        const 基 = latest.current.首页基, 首页层 = viewport.closest('.bpc')?.querySelector('.bpc-home');
        if (首页层) {
          const 移首页 = 基 ? `translate(${px - 基.x}px,${py - 基.y}px)` : '';
          if (首页层.style.transform !== 移首页) 首页层.style.transform = 移首页;
        }
        if (基 && !latest.current.加在 && Math.abs(x - 基.x) < 0.5 && Math.abs(y - 基.y) < 0.5) latest.current.首页基 = null;
        // 镜头的动画帧可能早于工作台收起，面板要按最新的留白摆放。
        latest.current.摆面板(跟镜);
      };
      /* 三种节点新建从预览卡右侧统一展开。线从加号连入候选列，再折向右侧表单。
         点开时按候选卡宽度缩放预览卡，把预览卡、加号和面板一起取景。 */
      const 线距 = 加节点出线距;
      /** 主干离卡那一列的距离：从新节点出来先到主干，主干竖着走、再横着分进每一张卡（11-23 用户：「连接点都换成直角线吧」）。 */
      const 分距 = 24;
      const 牵法 = (钉, 加在) => {
        const 竖 = (latest.current.方向 || '竖') === '竖';
        if (加在?.插在前面 != null) return '前';
        if (钉?.classList?.contains('bpc-card-add')) return 竖 ? '下' : '右';
        if (钉?.classList?.contains('bpc-sib-add')) return 竖 ? '右' : '下';
        return '右';
      };
      /** 照加号的位置（相对 .bpc）算面板左上角，线都进面板左边的正中（11-23 用户在截图上圈的位置）：
          右＝加号右边隔一段、上下对着加号，线平着进；下＝面板放在起始节点右边（不盖住它）、上下对着加号下面一点，线从加号往下走一小段再往右进。 */
      const 面板位 = (q, 法, c, hh) => 法 === '前' ? { 左: (c?.r ?? q.r) + 线距, 上: q.t + q.h / 2 - hh / 2 }
        : 法 === '下'
        ? { 左: Math.max(q.l + q.w / 2 + 线距, c ? c.r + 72 : -Infinity), 上: q.b + 30 - hh / 2 }
        : { 左: q.r + 线距, 上: q.t + q.h / 2 - hh / 2 };
      const 同步虚母连线 = () => {
        const 层 = 虚母线Ref.current, 静 = wiresRef.current;
        if (!层 || !静 || !试排目标(latest.current.加在)) return;
        const 来源 = 静.style.visibility === 'hidden' ? motionRef.current : 静;
        const 预览线 = [...(来源?.querySelectorAll(`path:is([data-from="${虚卡号}"],[data-to="${虚卡号}"])`) || [])];
        if (预览线.length === 层.childElementCount && 预览线.every((线, i) => 线 === 虚母线来源.current[i])) {
          预览线.forEach((线, i) => {
            const 副本 = 层.children[i], 路径 = 线.getAttribute('d');
            if (路径 == null) 副本.removeAttribute('d');
            else if (副本.getAttribute('d') !== 路径) 副本.setAttribute('d', 路径);
          });
          return;
        }
        虚母线来源.current = 预览线;
        层.replaceChildren(...预览线.map(线 => {
          const 副本 = 线.cloneNode();
          副本.removeAttribute('mask');
          return 副本;
        }));
      };
      const 摆面板 = (跟镜 = false) => {
        const 加在 = latest.current.加在;
        const 板 = 加面板Ref.current;
        let 线位 = 面板线位.current?.板 === 板 ? 面板线位.current : null;
        let 重测 = !跟镜 || !!面板帧.current || !线位;
        cancelAnimationFrame(面板帧.current);
        面板帧.current = 0;
        if (!板 || !加在) return;
        const 底 = viewportRef.current?.closest('.bpc'), 锚 = 加在.锚;
        if (!底) return;
        const 钉 = 锚 && 底.querySelector(锚);
        const 框 = 底.getBoundingClientRect();
        const 目标 = 试排目标(加在);
        const 虚 = 目标 == null ? null : 画布卡(底, 虚卡号);
        if (目标 != null && !虚) return;
        const 起 = 虚 || 起始卡(底, 加在, 钉);
        const 相对 = el => { const c = el?.getBoundingClientRect(); return c?.width ? { l: c.left - 框.left, t: c.top - 框.top, r: c.right - 框.left, b: c.bottom - 框.top, w: c.width, h: c.height } : null; };
        const c = 相对(起);
        const 节点新建 = !!c && !加在.方案 && !加在.换类型 && !加在.独立;
        const 法 = 节点新建 ? '右' : 牵法(钉, 加在);
        const q = 节点新建 ? 节点加号锚点(c) : 加在.独立 ? null : 相对(钉);
        const 镜 = cam.current;
        const 图纸框 = 虚 && stageRef.current?.getBoundingClientRect();
        // 试排过渡中按预览卡最终的落点取景，面板仍跟着实时位置走。
        const 排定位置 = (el, 实际) => {
          if (!图纸框 || !实际) return 实际;
          const x = parseFloat(el.style.left), y = parseFloat(el.style.top);
          if (!Number.isFinite(x) || !Number.isFinite(y)) return 实际;
          const l = 图纸框.left - 框.left + x * 镜.z, t = 图纸框.top - 框.top + y * 镜.z;
          const w = el.offsetWidth * 镜.z, h = el.offsetHeight * 镜.z;
          return { l, t, r: l + w, b: t + h, w, h };
        };
        const 计划卡 = 排定位置(起, c);
        const 计划钉 = 节点新建 ? 节点加号锚点(计划卡) : q;
        const 计划锚 = 节点新建 ? 计划卡 : 计划钉;
        const 写样式 = (名, 值) => {
          if (板.style.getPropertyValue(名) === 值) return false;
          板.style.setProperty(名, 值);
          return true;
        };
        const 空白加号 = !!钉?.closest('.bpc-home');
        const 首页加号 = 固定首页 && 空白加号 && !!q;
        const 对话行 = 板.querySelector('.bpc-add-conversation-actions');
        const 选项列 = 板.querySelector('.bpc-add-kinds');
        const 表单 = 板.querySelector('.bpc-add-panel');
        const 区 = 可用(latest.current.按收左算 ? 视图留白({ leftOpen: false, leftWidth, leftSide }) : 留白);
        const 放面板 = (钉位, 起卡, 高) => 面板位(钉位, 法, 起卡, 高);
        const 标准卡宽 = mirrorRef.current?.nodeWidth ?? 200;
        const 预设网格 = 板.hasAttribute('data-preset-picker');
        const 等选择 = 板.hasAttribute('data-awaiting-choice');
        const 尺寸 = 首页加号
          ? 首页加节点尺寸(框.width, q.w, 标准卡宽, 预设网格, 等选择, 对话行?.firstElementChild?.offsetWidth)
          : 加节点面板尺寸(区.W, 标准卡宽, 预设网格, 等选择);
        const 间距 = 尺寸.左展 ? 尺寸.间距 + q.w + 尺寸.线距 : 尺寸.间距 ?? 加节点选项间距;
        if (写样式('gap', 间距 + 'px')) 重测 = true;
        if (写样式('flex-direction', 尺寸.左展 ? 'row-reverse' : '')) 重测 = true;
        const 卡宽 = 尺寸.卡宽;
        if (写样式('--bpc-add-card-width', 卡宽 + 'px')) 重测 = true;
        const 倍率 = 计划卡 && q ? 卡宽 / 计划卡.w : 1;
        // 节点缩放到候选卡的宽度，加号与浮窗保持屏幕尺寸。
        const 投影 = r => r && ({
          l: 计划锚.l + (r.l - 计划锚.l) * 倍率, t: 计划锚.t + (r.t - 计划锚.t) * 倍率,
          r: 计划锚.l + (r.r - 计划锚.l) * 倍率, b: 计划锚.t + (r.b - 计划锚.t) * 倍率, w: r.w * 倍率, h: r.h * 倍率,
        });
        const 目标卡 = 计划锚 && 投影(计划卡);
        const 目标钉 = 节点新建 ? 节点加号锚点(目标卡) : 计划钉 && 投影(计划钉);
        const 对话位置 = (卡, 钉位) => {
          if (!钉位) return null;
          if (!对话行) return null;
          // 竖排的加号也在卡下方，给它和出线留出空位。
          const 起点 = 卡 && 法 === '下' && !加在.同层 ? { ...卡, b: Math.max(卡.b, 钉位.b + 16) }
            : 卡 || (空白加号 ? 钉位 : null);
          return 对话操作位置(起点, 区.W);
        };
        const 对话位 = 对话位置(c, q), 对话目标 = 对话位置(目标卡, 目标钉);
        对话行?.toggleAttribute('data-near-origin', !!对话位);
        if (预设网格 && !等选择) {
          if (写样式('--bpc-preset-columns', String(尺寸.列数))) 重测 = true;
        } else if (写样式('--bpc-preset-columns', '')) 重测 = true;
        if (写样式('--bpc-add-panel-width', 尺寸.宽 + 'px')) 重测 = true;
        const w = 板.offsetWidth, hh = 板.offsetHeight;
        if (!w || !hh) return;
        let 左, 上, 目标镜;
        const 版式变化 = 加在.面板网格 !== 预设网格 || 加在.等选择 !== 等选择;
        const 网格尺寸变化 = 预设网格 && (加在.面板宽 !== w || 加在.面板高 !== hh);
        const 取景范围变化 = 加在.取景宽 !== 区.W || 加在.取景高 !== 区.H;
        加在.面板网格 = 预设网格;
        加在.等选择 = 等选择;
        加在.面板宽 = w;
        加在.面板高 = hh;
        加在.取景宽 = 区.W;
        加在.取景高 = 区.H;
        if (首页加号) {
          if (加在.首页偏移 !== 尺寸.偏移) {
            加在.首页偏移 = 尺寸.偏移;
            if (尺寸.偏移 || latest.current.首页基) {
              const 基 = latest.current.首页基 ||= { ...镜 };
              目标镜 = { ...基, x: 基.x + 尺寸.偏移 };
            }
          }
          左 = q.r + 尺寸.线距 - (尺寸.左展 ? 间距 + 尺寸.宽 : 0);
          上 = Math.max(8, Math.min(q.t + (q.h - hh) / 2, 框.height - hh - 8));
        } else if (q) {
          const 偏x = 区.r.left - 框.left, 偏y = 区.r.top - 框.top;
          const 当前位置 = 放面板(q, c, hh);
          const 越界 = r => r && (r.l < 偏x + 区.L || r.r > 偏x + 区.L + 区.W || r.t < 偏y + 区.T || r.b > 偏y + 区.T + 区.H);
          const 尺寸越界 = (网格尺寸变化 || 取景范围变化) && (
            越界({ l: 当前位置.左, r: 当前位置.左 + w, t: 当前位置.上, b: 当前位置.上 + hh }) || (节点新建 && 越界(c)));
          // 选中候选卡后，即使新面板能放下，也按展开后的整组重新居中。
          if (!加在.居中过 || 版式变化 || 尺寸越界) {
            加在.居中过 = true;
            // 11-23 用户：「母节点和在蓝图上的位置是雷打不变的，用户应该感觉是视角移开到来母节点右方的空位，然后这里展开了一个新建节点界面」，
            // 又说「移动与展开是同时的，不是到位了再展开」——视角一边挪，连线一边从加号长出来、面板一边往右展开；面板钉在加号旁边、跟着图纸一起走（不贴屏幕边）。
            // 连同卡片下方的对话入口一起取景。
            const p = 放面板(目标钉, 目标卡, hh);
            const 面板盒 = { l: p.左, t: p.上, r: p.左 + w, b: p.上 + hh };
            const 编辑区 = [目标钉, 面板盒];
            if (目标卡) 编辑区.push(目标卡);
            if (对话目标) 编辑区.push({ l: 对话目标.左, t: 对话目标.上,
              r: 对话目标.左 + 对话目标.宽, b: 对话目标.上 + (对话行?.offsetHeight ?? 0) });
            const 用 = { l: Math.min(...编辑区.map(r => r.l)), t: Math.min(...编辑区.map(r => r.t)),
              r: Math.max(...编辑区.map(r => r.r)), b: Math.max(...编辑区.map(r => r.b)) };
            const 可见左 = 偏x + 区.L;
            let dx = 可见左 + Math.max(0, (区.W - (用.r - 用.l)) / 2) - 用.l;
            if (预设网格 || 节点新建 || 版式变化) {
              // 取景先保证节点与右侧面板可见，极窄时优先显示可操作的面板。
              let 左界 = 用.l, 右界 = 用.r;
              if (右界 - 左界 > 区.W) {
                左界 = Math.min(目标钉.l, 面板盒.l); 右界 = 面板盒.r;
                if (右界 - 左界 > 区.W) 左界 = 面板盒.l;
              }
              dx = Math.max(可见左 - 左界, Math.min(dx, 可见左 + 区.W - 右界));
            }
            let dy = 偏y + 区.T + Math.max(0, (区.H - (用.b - 用.t)) / 2) - 用.t;
            if (节点新建 || 预设网格 || 版式变化) {
              const 顶 = 偏y + (hh <= 区.H ? 区.T : 8);
              const 底 = 偏y + (hh <= 区.H ? 区.T + 区.H : 区.r.height - 8);
              dy = Math.max(顶 - p.上, Math.min(dy, 底 - hh - p.上));
            }
            if (空白加号 && !latest.current.首页基) latest.current.首页基 = { ...镜 };
            // 面板开着时镜头归这里管：自动取景先停下，不然虚线卡一画、图纸范围一变，它又把整张图拉回去。
            自动取景Ref.current?.manual();
            if (倍率 !== 1 || Math.abs(dx) > 1 || Math.abs(dy) > 1) {
              目标镜 = { x: 计划锚.l + (镜.x - 计划锚.l) * 倍率 + dx, y: 计划锚.t + (镜.y - 计划锚.t) * 倍率 + dy, z: 镜.z * 倍率 };
            }
          }
          左 = 当前位置.左; 上 = 当前位置.上;
        }
        if (左 == null) {
          左 = 框.width - w - 16; 上 = 16;
          if (加在?.独立) {
            const 工具条位 = 相对(chromeRef.current?.querySelector('.bpc-command-strip'));
            左 = 区.r.left - 框.left + 区.L;
            上 = 工具条位 ? 工具条位.b + 8 : 上;
          }
        }
        const 线层 = 线Ref.current;
        // 有加号的：面板钉在加号旁边、跟着图纸走，不夹在屏幕里（夹住了看起来就是面板不动、母节点飞过去）；没有加号的才靠右上角放。
        if (!q) { 左 = Math.max(8, Math.min(左, 框.width - w - 8)); 上 = Math.max(8, Math.min(上, 框.height - hh - 8)); }
        左 = Math.round(左); 上 = Math.round(上);
        // 所有方向都从起始节点右侧的加号连到同一列候选卡。
        if (重测 && 线层) {
          选项列.toggleAttribute('data-scrollable', 选项列.scrollHeight > 选项列.clientHeight + 1);
          // 选项和表单在面板内的相对位置只在内容或布局变化时重测。
          const 板位 = 相对(板);
          const 板内 = el => {
            const r = 相对(el);
            return r && { l: r.l - 板位.l, t: r.t - 板位.t, b: r.b - 板位.t, r: r.r - 板位.l, h: r.h };
          };
          const 列 = 板内(选项列);
          const 列框 = 选项列?.hasAttribute('data-scrollable') ? 列 : null;
          const 卡们 = [...选项列.querySelectorAll('.bpc-add-kind')].map(el => {
            const r = 板内(el);
            return r && { ...r, 选中: el.getAttribute('aria-pressed') === 'true' };
          }).filter(k => k && (!列框 || (k.t + k.h / 2 >= 列框.t && k.t + k.h / 2 <= 列框.b)));
          线位 = 面板线位.current = { 板, 列, 卡们, 盒: 板内(表单), 对话操作选中: !!对话行?.querySelector('[aria-pressed="true"]'),
            线: { 主: 线层.querySelector('.is-on'), 余: 线层.querySelector('.is-rest'), 接: 线层.querySelector('.is-link'),
              分点: 线层.querySelector('.is-fork'), 入点: 线层.querySelector('.is-in'),
              锚: 线层.querySelector('.is-origin-anchor'), 锚线: 线层.querySelector('.is-origin-stub') } };
        }
        if (线位?.线.主) {
          const 移后 = r => r && ({ l: r.l + 左, r: r.r + 左, t: r.t + 上, b: r.b + 上, h: r.h });
          const 列 = 移后(线位.列), 盒 = 移后(线位.盒);
          const 卡们 = 线位.卡们.map(r => ({ ...移后(r), 选中: r.选中 }));
          const { 线, 对话操作选中 } = 线位;
          const 选 = 卡们.find(k => k.选中);
          const 显示分点 = q && !对话操作选中 && 卡们.length;
          const 显示入点 = q && 盒 && (对话操作选中 ? 列 : 选);
          线.锚?.setAttribute('visibility', 节点新建 ? 'visible' : 'hidden');
          if (节点新建) {
            线.锚?.setAttribute('transform', `translate(${Math.round(q.l)} ${Math.round(q.t)})`);
            const y = Math.round(q.t + q.h / 2) + .5;
            线.锚线?.setAttribute('d', `M${Math.round(c.r)} ${y} H${Math.round(q.l)}`);
          } else 线.锚线?.setAttribute('d', '');
          线.分点?.setAttribute('visibility', 显示分点 ? 'visible' : 'hidden');
          线.入点?.setAttribute('visibility', 显示入点 ? 'visible' : 'hidden');
          if (!q || !列) { for (const k of ['主', '余', '接']) 线[k]?.setAttribute('d', ''); }
          else {
            const R = v => Math.round(v) + .5, 中 = k => R(k.t + k.h / 2);
            const 竖出 = 法 === '下';
            const sx = 竖出 ? R(q.l + q.w / 2) : Math.round(q.r), sy = 竖出 ? Math.round(q.b) : R(q.t + q.h / 2);
            const tx = R(列.l - 分距);
            const 拐y = 竖出 ? R(sy + 16) : sy;
            const 到主干 = 竖出 ? `M${sx} ${sy} V${拐y} H${tx}` : `M${sx} ${sy} H${tx}`;
            const ys = 卡们.map(中), 顶 = Math.min(拐y, ...ys), 底y = Math.max(拐y, ...ys);
            const 余线 = 卡们.filter(k => k !== 选).map(k => `M${tx} ${中(k)} H${Math.round(k.l)}`);
            线.余.setAttribute('d', 显示分点 ? `M${tx} ${顶} V${底y} ` + 余线.join(' ') : '');
            线.主.setAttribute('d', 显示分点 ? 选 ? `${到主干} V${中(选)} H${Math.round(选.l)}` : 到主干 : '');
            线.分点?.setAttribute('cx', tx); 线.分点?.setAttribute('cy', 拐y);
            if (显示入点) {
              const y = 选 ? 中(选) : R(盒.t + 20);
              const 进y = 尺寸.左展 ? sy : 板.hasAttribute('data-has-conversation-actions') ? R(盒.t + 20) : Math.min(Math.max(y, R(盒.t + 24)), R(盒.b - 24));
              const 进x = Math.round(尺寸.左展 ? 盒.r : 盒.l);
              if (尺寸.左展) {
                线.接.setAttribute('d', `M${Math.round(q.l)} ${sy} H${进x}`);
              } else if (对话操作选中) {
                // 对话入口是操作按钮。只把加号连到表单，经过选项列上方，避免穿过卡片。
                const 绕y = Math.min(进y, R(列.t - 4));
                const 半 = R((列.r + 盒.l) / 2);
                线.接.setAttribute('d', `${到主干} V${绕y} H${半} V${进y} H${Math.round(盒.l)}`);
              } else {
                const 出x = Math.round(选.r);
                const 半 = R((出x + 进x) / 2), 起线 = `M${出x} ${y}`;
                线.接.setAttribute('d', 进y === y ? `${起线} H${进x}` : `${起线} H${半} V${进y} H${进x}`);
              }
              线.入点?.setAttribute('cx', 进x); 线.入点?.setAttribute('cy', 进y);
            } else 线.接.setAttribute('d', '');
          }
        }
        写样式('transform', `translate3d(${左}px, ${上}px, 0px)`);
        if (对话行 && 对话位) {
          const x = (Math.round(对话位.左) - 左) + 'px', y = (Math.round(对话位.上) - 上) + 'px';
          const 宽 = Math.round(对话位.宽) + 'px';
          if (对话行.style.getPropertyValue('--bpc-side-x') !== x) 对话行.style.setProperty('--bpc-side-x', x);
          if (对话行.style.getPropertyValue('--bpc-side-y') !== y) 对话行.style.setProperty('--bpc-side-y', y);
          if (对话行.style.getPropertyValue('--bpc-conversation-width') !== 宽) 对话行.style.setProperty('--bpc-conversation-width', 宽);
        }
        if (!板.hasAttribute('data-ready')) {
          板.dataset.ready = '';
          latest.current.加节点焦点计时 = setTimeout(() => {
            if (latest.current.加在 === 加在 && !板.contains(document.activeElement))
              板.querySelector('.bpc-add-side input, .bpc-add-side textarea')?.focus({ preventScroll: true });
          }, 240);
        }
        线层?.toggleAttribute('data-ready', true);
        // 背景变暗、起始节点浮起来（11-23 用户：「像是这个节点从地图上浮起来的感觉，类似主界面浮在 blueprint 上的感觉，然后背景暗了」）：
        // 新建时高亮预览卡，原节点和结构连线留在暗幕下方。
        if (重测) {
          const 台 = stageRef.current;
          if (台 && !台.contains(加节点幕.current)) {
            const 幕 = document.createElement('div');
            幕.className = 'bpc-add-veil';
            台.appendChild(幕);
            加节点幕.current = 幕;
          }
          for (const el of 底.querySelectorAll('.nbrick.is-add-origin')) if (el !== 起) el.classList.remove('is-add-origin');
          for (const el of 台?.querySelectorAll(':scope > .bpc-add[data-node]') || [])
            el.classList.toggle('is-add-origin-control', 节点新建 && (el === 钉 || el.dataset.node === 起.dataset.brick));
          起?.classList.add('is-add-origin');
        }
        const 幕 = 加节点幕.current;
        if (幕) {
          // 暗幕跟随视口，仍在高亮卡片下面的图层。
          const d = window.devicePixelRatio || 1;
          const x = Math.round(镜.x * d) / d, y = Math.round(镜.y * d) / d;
          const 幕位 = `translate(${-x / 镜.z}px,${-y / 镜.z}px) scale(${1 / 镜.z})`;
          const 幕宽 = Math.ceil(区.r.width) + 'px', 幕高 = Math.ceil(区.r.height) + 'px';
          if (幕.style.width !== 幕宽) 幕.style.width = 幕宽;
          if (幕.style.height !== 幕高) 幕.style.height = 幕高;
          if (幕.style.transform !== 幕位) 幕.style.transform = 幕位;
        }
        if (目标镜) 移镜(目标镜, true, false, true);
      };
      /** 高亮这次创建所对应的节点。 */
      const 画布卡 = (底, id) => 底.querySelector(`.bpc-stage > .nbrick[data-brick="${CSS.escape(String(id))}"]`);
      const 起始卡 = (底, 加在, 钉) => {
        if (!加在 || !底) return null;
        if (钉?.classList?.contains('nbrick')) return 钉;
        const id = 试排目标(加在) ?? (加在.方案 ? null : 加在.上一层);
        return id == null ? null : 画布卡(底, id);
      };
      latest.current.摆面板 = 摆面板;
      latest.current.安排摆面板 = () => {
        if (!面板帧.current) 面板帧.current = requestAnimationFrame(() => latest.current.摆面板());
      };
      /* 点开加节点面板时收起工作台，取消时恢复；建成后的工作台由新节点定位流程处理。 */
      const 开过面板 = React.useRef(false);
      const 打开Agent管理 = () => {
        clearTimeout(latest.current.加节点焦点计时);
        setAddNodeTab?.('agents');
      };
      const 打开专家商店 = () => {
        clearTimeout(latest.current.加节点焦点计时);
        window.dispatchEvent(new CustomEvent('blueprint-open-left-tab', { detail: { tab: 'node-store', 浏览: true } }));
      };
      const 新建自定义节点 = () => {
        clearTimeout(latest.current.加节点焦点计时);
        window.dispatchEvent(new CustomEvent('blueprint-open-left-tab', { detail: { tab: 'masters', 新建: true } }));
      };
      React.useLayoutEffect(() => {
        if (!加在) return;
        return () => {
          clearTimeout(latest.current.加节点焦点计时);
          setAddNodeTab?.(null);
        };
      }, [加在, setAddNodeTab]);
      React.useLayoutEffect(() => {
        const 开 = !!加在;
        if (!开 || !leftOpen) latest.current.按收左算 = false;
        if (开 && !开过面板.current) {
          latest.current.开前镜 = { ...(固定首页 && latest.current.首页基 || cam.current) };
          latest.current.开前项目 = projectPath;
        }
        if (开 && !开过面板.current && leftOpen) {
          // 11-23 用户：「点击+，最后会回到正确的位置，但是动画会有多余的路径，有点乱，而且速度是搜一下过去的，没有慢停」——
          // 原来先让图纸跟着工作区平移一次、再居中一次，两段路；现在不跟那一下（`不跟`），直接按"左窗收好以后"的空地算居中，只走一段。
          latest.current.收了左 = true; latest.current.按收左算 = true; latest.current.不跟 = true;
          window.dispatchEvent(new CustomEvent('blueprint-set-left-open', { detail: { open: false } }));
          setTimeout(() => { latest.current.不跟 = false; }, 600);
        }
        if (!开 && 开过面板.current && latest.current.收了左) {
          latest.current.收了左 = false;
          if (!新节点待定位 && latest.current.开前项目 === projectPath) {
            latest.current.不跟 = true;
            window.dispatchEvent(new CustomEvent('blueprint-set-left-open', { detail: { open: true } }));
            setTimeout(() => { latest.current.不跟 = false; }, 600);
          }
        }
        if (!开) {
          面板线位.current = null;
          虚母线来源.current = [];
          const 原镜 = latest.current.开前镜;
          latest.current.开前镜 = null;
          const 首页层 = viewportRef.current?.closest('.bpc')?.querySelector('.bpc-home');
          if (!新节点待定位 && 原镜 && latest.current.开前项目 === projectPath && (!latest.current.首页基 || 首页层)) {
            自动取景Ref.current?.manual();
            移镜(原镜, true, false, !latest.current.首页基);
          }
          for (const el of viewportRef.current?.closest('.bpc')?.querySelectorAll('.nbrick.is-add-origin') || []) el.classList.remove('is-add-origin');
          for (const el of stageRef.current?.querySelectorAll('.bpc-add.is-add-origin-control') || []) el.classList.remove('is-add-origin-control');
          加节点幕.current?.remove();
          加节点幕.current = null;
          虚母线Ref.current?.replaceChildren();
        }
        开过面板.current = 开;
      }, [加在, leftOpen]);
      React.useLayoutEffect(() => { 摆(); }, [固定首页]);
      React.useLayoutEffect(() => {
        // 面板关了：首页还在（没建出节点）就把镜头滑回点开前那里，首页跟着格子一起回原处；首页没了就不管。
        // 回原处以后（或中途镜头被别的事挪走，比如建好了第一个节点）就放下原点、首页不再跟镜头，免得以后回首页还偏着。
        const 基 = latest.current.首页基;
        if (!加在 && 基) {
          const 首页层 = viewportRef.current?.closest('.bpc')?.querySelector('.bpc-home');
          const 放下 = () => { if (latest.current.加在 || latest.current.首页基 !== 基) return; latest.current.首页基 = null;
            const 层 = viewportRef.current?.closest('.bpc')?.querySelector('.bpc-home'); if (层) 层.style.transform = ''; };
          if (首页层) setTimeout(放下, 动长 + 120); else 放下();
        }
      }, [加在]);
      const 可用 = (留出 = 留白) => {
        const r = viewportRef.current?.getBoundingClientRect() || { width: 1200, height: 800 };
        const area = 图纸工作区(r.width, 留出);
        const chrome = chromeRef.current;
        const T = Math.max(56, (chrome?.offsetTop || 0) + (chrome?.offsetHeight || 0) + 20);
        // 右边开着的面板（节点索引、加节点）让出来，镜头在剩下的地方取景。
        const panelWidth = 工程索引Ref.current?.offsetWidth || 0;
        const reserve = area.W > panelWidth + 350 && panelWidth ? panelWidth + 16 : 0;
        return { ...area, L: area.L + (leftSide === 'r' && 工程索引Ref.current ? reserve : 0), W: area.W - reserve,
          T, H: Math.max(0, r.height - T - 48), r };
      };
      /* 镜头滑过去（网格跟着一起走）；拖动、滚轮是手在动，直接到。 */
      const 停镜 = () => { cancelAnimationFrame(镜动.current); 镜头目标.current = null; };
      /** 把一张卡钉在屏幕的 `屏`（{x, y}，视口坐标）上：卡在重排里滑多久，镜头就逐帧跟多久，偏多少补多少。
          不去对缓动曲线——卡的 CSS 过渡晚一帧才起步，两条曲线各走各的会差出一截；照卡此刻的实际位置补就一点不差。 */
      const 钉住 = (id, 屏, 长 = 动长 + 160) => {
        停镜();
        const t0 = performance.now();
        const 帧 = now => {
          const el = [...(stageRef.current?.querySelectorAll(':scope > .nbrick') || [])].find(b => b.dataset.brick === id);
          if (!el) return;
          const r = el.getBoundingClientRect(), dx = 屏.x - r.left, dy = 屏.y - r.top;
          if (Math.abs(dx) > .1 || Math.abs(dy) > .1) { cam.current = { ...cam.current, x: cam.current.x + dx, y: cam.current.y + dy }; 摆(); }
          if (now - t0 < 长) 镜动.current = requestAnimationFrame(帧);
        };
        帧(t0);
      };
      /* 镜头要停在 97%–103% 之间就取 100%（围着视口中心换算，画面不跳）：100% 时字按原大画，最清楚。 */
      const 近整 = 目标 => {
        if (目标.z === 1 || Math.abs(目标.z - 1) > 0.03) return 目标;
        const r = viewportRef.current?.getBoundingClientRect(), cx = (r?.width || 0) / 2, cy = (r?.height || 0) / 2;
        return { ...目标, z: 1, x: cx - (cx - 目标.x) / 目标.z, y: cy - (cy - 目标.y) / 目标.z };
      };
      /** `慢`：加节点面板开合时那几段——起步干脆、落位慢慢停稳（11-23 用户：「起步不需要慢，落位的时候慢就行」，四次缓出），时长按路程 560–820ms。 */
      const 缓入出 = t => 1 - (1 - t) ** 4;
      const 移镜 = (目标, 顺 = true, 吸整 = true, 慢 = false, 到了 = null) => {
        停镜();
        if (吸整) 目标 = 近整(目标);
        if (!顺 || !能动()) { cam.current = 目标; 摆(); 到了?.(); return; }
        镜头目标.current = 目标;
        const 起 = { ...cam.current }, t0 = performance.now();
        const 长 = 慢 ? Math.max(560, Math.min(820, 480 + Math.hypot(目标.x - 起.x, 目标.y - 起.y) * .5)) : 动长, 曲 = 慢 ? 缓入出 : 缓出;
        const 帧 = now => {
          const e = 曲(Math.min(1, (now - t0) / 长));
          cam.current = { x: 起.x + (目标.x - 起.x) * e, y: 起.y + (目标.y - 起.y) * e, z: 起.z + (目标.z - 起.z) * e };
          摆(e < 1);
          if (e < 1) 镜动.current = requestAnimationFrame(帧);
          else { 镜头目标.current = null; 到了?.(); }
        };
        镜动.current = requestAnimationFrame(帧);
      };
      const 看全 = (界, 最小 = 0.2, 顺 = true, 等 = 0, 留出 = undefined) => {
        if (!界) return;
        // 视口还没量出尺寸（刚挂上、藏着）就等下一帧再摆。
        if (!viewportRef.current?.getBoundingClientRect().width && 等 < 30) { requestAnimationFrame(() => 看全(界, 最小, 顺, 等 + 1, 留出)); return; }
        const { L, T, W, H } = 可用(留出), w = 界.x1 - 界.x0, h = 界.y1 - 界.y0;
        const z = Math.max(最小, Math.min(1, W / w, H / h));
        // 整图在面板之外的工作区居中；太宽时从工作区左边开始看。
        移镜({ z, x: L + Math.max(0, (W - w * z) / 2) - 界.x0 * z, y: T + Math.max(0, (H - h * z) / 2) - 界.y0 * z }, 顺);
      };
      const 工程看全 = () => {
        set工程筛选(null);
        自动取景Ref.current?.manual();
        看全(latest.current.图纸范围);
      };
      const 关闭工程索引 = () => {
        set工程索引开(false);
        工程索引钮Ref.current?.focus({ preventScroll: true });
      };
      const 从工程索引定位 = id => {
        const width = viewportRef.current?.clientWidth || 0;
        const panelWidth = 工程索引Ref.current?.offsetWidth || 0;
        if (图纸工作区(width, 留白).W > panelWidth + 350) {
          latest.current.locateStatus([id]);
          return;
        }
        关闭工程索引();
        requestAnimationFrame(() => {
          if (latest.current.tree?.project === project && latest.current.view === 'canvas') latest.current.locateStatus([id]);
        });
      };
      latest.current.locateStatus = (ids, 缩放比例, 留出, 原镜) => {
        const stage = stageRef.current, tree = latest.current.tree;
        const byId = new Map((tree?.nodes || []).map(node => [node.node_id, node]));
        const cardOf = id => {
          const visited = new Set();
          while (id && !visited.has(id)) {
            const card = stage.querySelector(`.nbrick[data-brick="${CSS.escape(String(id))}"]`);
            if (card) return card;
            visited.add(id);
            id = byId.get(id)?.parent;
          }
          return null;
        };
        const cards = [...new Set(ids.map(cardOf).filter(Boolean))];
        if (!cards.length) return;
        自动取景Ref.current?.manual();
        for (const card of cards) {
          if (能动()) card.animate([{ outline: '2px solid var(--selection-line)' },
            { outline: '2px solid var(--selection-line)', offset: .65 }, { outline: '2px solid transparent' }], { duration: 1500 });
        }
        const 界 = {
          x0: Math.min(...cards.map(card => card.offsetLeft)) - 12,
          y0: Math.min(...cards.map(card => card.offsetTop)) - 12,
          x1: Math.max(...cards.map(card => card.offsetLeft + card.offsetWidth)) + 12,
          y1: Math.max(...cards.map(card => card.offsetTop + card.offsetHeight)) + 12,
        };
        if (原镜) {
          const { L, T, W, H } = 可用(留出), { x, y, z } = 原镜;
          if ((界.x1 - 界.x0) * z <= W && (界.y1 - 界.y0) * z <= H) {
            移镜({ z, x: Math.min(L + W - 界.x1 * z, Math.max(x, L - 界.x0 * z)),
              y: Math.min(T + H - 界.y1 * z, Math.max(y, T - 界.y0 * z)) }, true, false);
            return;
          }
        }
        if (缩放比例 == null) 看全(界, 0.2, true, 0, 留出);
        else {
          const { L, T, W, H } = 可用(留出);
          移镜({ z: 缩放比例, x: L + (W - (界.x0 + 界.x1) * 缩放比例) / 2,
            y: T + (H - (界.y0 + 界.y1) * 缩放比例) / 2 }, true, false);
        }
      };
      // 新增时只展开挡住目标的祖先，其他分支保持原状。
      const 展开到 = (编号们, 卡们) => {
        const 展开后 = new Set(收起们);
        for (const 号 of 编号们) {
          for (let 父 = 卡们.get(号)?.上一层; 父; 父 = 卡们.get(父)?.上一层)
            for (const id of 组位.组员(父)) 展开后.delete(id);
        }
        if (展开后.size === 收起们.size) return false;
        记收起(收起项目, 展开后);
        set收起们(展开后);
        return true;
      };
      React.useEffect(() => {
        if (!新节点待定位) return;
        const { 项目, 编号们, 请求, 原缩放, 从首页, 原镜, 打开节点: 打开 } = 新节点待定位;
        if (latest.current.打开节点请求 !== 请求 || (projectPath !== 项目 && (projectPath || !从首页))) {
          set新节点待定位(null);
          return;
        }
        // 等目标项目的卡落到画布上，避免镜头取到旧图或折叠后的父卡。
        if (显示树?.project !== 项目) return;
        const 卡们 = new Map(显示树.nodes.map(node => [node.node_id, node]));
        if (!编号们.every(号 => 卡们.has(号))) return;
        if (展开到(编号们, 卡们)) return;
        set新节点待定位(null);
        if (打开) {
          latest.current.locateStatus(编号们, 原缩放, 视图留白({ leftOpen: true, leftWidth, leftSide }), 原镜);
          latest.current.选节点?.('节点:' + 编号们[0], 'chat');
        } else {
          收工作台();
          latest.current.locateStatus(编号们, 原缩放, 视图留白({ leftOpen: false, leftWidth, leftSide }), 原镜);
        }
      }, [新节点待定位, projectPath, 显示树, 收起们]);
      React.useEffect(() => {
        const 分支建好 = event => {
          const { 项目, 编号 } = event.detail || {};
          if (!编号 || latest.current.projectPath !== 项目) return;
          const 请求 = latest.current.打开节点请求 = Symbol();
          set新节点待定位({ 项目, 编号们: [String(编号)], 请求, 原缩放: cam.current.z, 原镜: { ...cam.current } });
          void loadProject(项目, true).catch(() => {});
        };
        window.addEventListener('blueprint-branch-created', 分支建好);
        return () => window.removeEventListener('blueprint-branch-created', 分支建好);
      }, []);
      // 11-23 晚用户：「直接把图纸的自动居中删掉吧」——不再每 15 秒把整张图拉回正中，工具条上那个开关也撤了；
      // 仅打开项目时设置初始视野，之后镜头跟着操作和面板走。
      const 自动取景 = () => 自动取景Ref.current ||= 创建图纸自动取景({
        enabled: false,
        frameOnEntry: true,
        move: (target, animated) => 移镜(target, animated, false),
        camera: () => ({ ...(镜头目标.current || cam.current), z: cam.current.z }),
      });
      // 视口和侧栏变宽时只改变可用区域，卡片和加号在图上的坐标不变。
      const 量图纸 = (stage, 果, 图) => {
        const 根 = 图?.根们?.[0] ?? 图?.roots?.[0];
        const rectangles = [...果.框们, ...果.树框们];
        let 根卡, 首卡;
        // 卡片和它们旁边的控件一起取景。
        for (const el of stage.querySelectorAll('.nbrick, .bpc-add, .bpc-plan-bar')) {
          const rect = { x: parseFloat(el.style.left), y: parseFloat(el.style.top), w: el.offsetWidth, h: el.offsetHeight };
          rectangles.push(rect);
          if (el.dataset.brick && rect.w && rect.h) {
            首卡 ??= rect;
            if (el.dataset.brick === 根) 根卡 = rect;
          }
        }
        const 卡 = 根卡 ?? 首卡;
        const focus = 卡 && { x: 卡.x + 卡.w / 2, y: 卡.y + 卡.h / 2 };
        const 取景 = { 果, rectangles, focus, 坞: stage.querySelector(':scope > .bpc-inbox-dock') };
        if (卡) latest.current.取景 = 取景;
        return 取景;
      };
      const 更新取景 = () => {
        const stage = stageRef.current, 果 = latest.current.排布果;
        if (!stage || !果) return;
        const 图 = latest.current.presented;
        const { rectangles, focus, 坞 } = latest.current.取景?.果 === 果 ? latest.current.取景 : 量图纸(stage, 果, 图);
        // 收件箱挂在第一张卡左边、往上长（坞的 top 是它的底）。进项目第一次取景时收件箱可能还没画进坞，有件就先按一行算上它的宽。
        let 范围 = rectangles;
        if (坞 && (坞.offsetHeight || 收件总数(收件分组(latest.current.tree)))) { const 高 = 坞.offsetHeight || 1;
          范围 = rectangles.concat({ x: parseFloat(坞.style.left), y: parseFloat(坞.style.top) - 高, w: 坞.offsetWidth, h: 高 }); }
        const bounds = 图纸内容范围(范围);
        latest.current.图纸范围 = bounds;
        自动取景().update({ project: 极简皮肤 ? 'minimal:' + project : project, active: view === 'canvas' && !pan.current && !拖节点Ref.current?.拖着?.() && !latest.current.加在 && !latest.current.连线稿 && !!图?.nodes.length,
          bounds, focus, area: 可用() });
      };
      latest.current.更新取景 = 更新取景;
      React.useLayoutEffect(() => { if (工程皮肤 && view === "canvas") 更新取景(); }, [工程皮肤, 工程索引开, view]);
      React.useLayoutEffect(() => { if (view === "canvas") latest.current.更新取景(); }, [view]);
      React.useLayoutEffect(() => {
        const chrome = chromeRef.current;
        const sync = () => {
          适配项目工具栏(chrome);
          const height = chrome.offsetHeight, style = chrome.parentElement.style;
          if (height) style.setProperty('--bpc-command-bottom', `${chrome.offsetTop + height}px`);
          else style.removeProperty('--bpc-command-bottom');
          latest.current.更新取景();
          if (latest.current.加在) latest.current.安排摆面板();
        };
        const observer = new ResizeObserver(sync);
        const contents = new MutationObserver(sync);
        contents.observe(chrome, { childList: true, subtree: true, characterData: true });
        observer.observe(chrome); observer.observe(chrome.parentElement); sync();
        return () => { observer.disconnect(); contents.disconnect(); };
      }, [leftOpen, leftSide, leftAtTop, view, hideWorkbenchToolbar]);
      // 直连图纸复用静态 SVG（含汇合点和过线缺口），只更新移动中的几何。
      const 跟随排版 = 排 => {
        cancelAnimationFrame(线动.current);
        const svg = motionRef.current, 静 = wiresRef.current, stage = stageRef.current;
        const 计算 = 生成跟线帧(排);
        // 位置未变的卡直接沿用排版坐标；动画被下一次排版打断时仍按实测位置续接。
        const 砖们 = [...stage.querySelectorAll(':scope > .nbrick')].filter(el => {
          const 旧位 = 上次位.current.get(el.dataset.brick);
          return 线动.current || el.style.translate || (旧位 && 旧位 !== el.style.left + '|' + el.style.top);
        }).map(el => [el.dataset.brick, el]);
        svg.replaceChildren(...[...静.children].map(el => el.cloneNode(true)));
        const 线 = svg.querySelectorAll('path[data-elk-wire]'), 点 = svg.querySelectorAll('circle');
        const 点目标 = 排.记录.线路组.flatMap(g => g.接点们.map(() => g.目标们));
        const 生长 = 生长动效();
        静.style.visibility = 'hidden';
        const 写 = (el, k, v) => { if (el.getAttribute(k) !== String(v)) el.setAttribute(k, v); };
        const 起 = performance.now();
        const 帧 = now => {
          if (now - 起 >= 动长 + 80 && !生长动效().pending()) {
            svg.replaceChildren();
            静.style.visibility = '';
            线动.current = 0;
            同步虚母连线();
            return;
          }
          const 原 = 砖们.length && stage.getBoundingClientRect(), z = cam.current.z || 1, 偏移 = new Map();
          for (const [id, el] of 砖们) {
            const p = 排.pos[id];
            if (!p) continue;
            const r = el.getBoundingClientRect();
            const x = (r.left - 原.left) / z - p.x, y = (r.top - 原.top) / z - p.y;
            if (Math.abs(x) > .05 || Math.abs(y) > .05) 偏移.set(id, { x, y });
          }
          const { 路径们, 接点们 } = 计算(偏移);
          const 入场中 = 生长.pending();
          线.forEach((el, i) => {
            const { d, 真实边 } = 路径们[i];
            if (砖们.length) 写(el, 'd', d);
            // 已可见的分支共用的线段始终保留，只描出新增的部分。
            const t = 入场中 ? Math.max(...真实边.map(l => 生长.wireProgress(l.到, now))) : 1;
            if (t < 1) {
              写(el, 'pathLength', 1);
              写(el, 'stroke-dasharray', '1');
              写(el, 'stroke-dashoffset', 1 - t * t * (3 - 2 * t));
            } else if (el.hasAttribute('pathLength')) {
              for (const k of ['pathLength', 'stroke-dasharray', 'stroke-dashoffset']) el.removeAttribute(k);
            }
          });
          点.forEach((el, i) => {
            if (砖们.length) { 写(el, 'cx', 接点们[i].x); 写(el, 'cy', 接点们[i].y); }
            if (入场中 || el.hasAttribute('opacity')) {
              写(el, 'opacity', Math.max(...点目标[i].map(id => 生长.wireProgress(id, now))));
            }
          });
          同步虚母连线();
          线动.current = requestAnimationFrame(帧);
        };
        帧(起);
      };
      /* 静态线层上现有的每根线：动画层照它们重描。 */
      const 现边们 = () => {
        const byId = new Map((latest.current.presented?.nodes || []).map(node => [node.node_id, node]));
        return [...wiresRef.current.querySelectorAll('path[data-from][data-to]')].map(path => {
          const node = byId.get(path.dataset.to), previous = byId.get(path.dataset.from);
          return [path.dataset.from, path.dataset.to,
            path.dataset.vertical === '1' || (node?.continuationType === 'stage' && String(node.previous) === String(previous?.号)),
            path.dataset.tint || '', Number(path.dataset.elbow), path.dataset.route || '', path.hasAttribute('data-canvas-wire'), Number(path.dataset.joinOffset)];
        });
      };
      /* 移动时按砖的实际位置重描；静止和动画使用相同的接点规则（右缘中点出、左缘中点进）。 */
      const 描线 = 边们 => {
        cancelAnimationFrame(线动.current);
        const svg = motionRef.current, wires = wiresRef.current, scene = sceneRef.current, stage = stageRef.current;
        if (!svg || !wires) return;
        wires.style.visibility = "hidden";
        // 宿主给的框和只挂点的线不跟砖动：照最后的位置原样带进动画层，垫在最底下。
        const 留 = [...wires.querySelectorAll("[data-keep]")].map(el => el.outerHTML).join("");
        const t0 = performance.now();
        const 帧 = now => {
          const z = cam.current.z || 1, 圆角 = latest.current.折线圆角;
          const 砖 = new Map([...stage.querySelectorAll(".nbrick")].map(el => [el.dataset.brick, el]));
          const sr = scene.getBoundingClientRect();
          const 框们 = new Map();
          const 框界 = el => {
            if (!框们.has(el)) 框们.set(el, el.getBoundingClientRect());
            return 框们.get(el);
          };
          const 画边 = ([p, c, vertical, tint, 折距, 路, 图纸, 汇合], index) => {
            const a = 砖.get(p), b = 砖.get(c);
            if (!a || !b) return "";
            // 竖线从 sub 条最底下出。
            const 连条 = el => { const r = 框界(el), sub = el.querySelector(".nsubs")?.getBoundingClientRect();
              return sub && sub.height ? { left: r.left, right: r.right, top: r.top, bottom: Math.max(r.bottom, sub.bottom) } : r; };
            const ra = vertical ? 连条(a) : 框界(a), rb = 框界(b);
            // 竖线：那一块在上面就上边出、下边进。
            const 往上 = !图纸 && vertical && rb.bottom <= ra.top;
            const from = vertical ? { x: ((ra.left + ra.right) / 2 - sr.left) / z, y: ((往上 ? ra.top : ra.bottom) - sr.top) / z }
              : { x: (ra.right - sr.left) / z, y: ((ra.top + ra.bottom) / 2 - sr.top) / z };
            // 绕路的线（Producer 到 Director 树右边的 Architect）从下边进。
            const to = 路 ? { x: ((rb.left + rb.right) / 2 - sr.left) / z, y: (rb.bottom - sr.top) / z }
              : vertical ? { x: ((rb.left + rb.right) / 2 - sr.left) / z, y: ((往上 ? rb.bottom : rb.top) - sr.top) / z }
              : { x: (rb.left - sr.left) / z, y: ((rb.top + rb.bottom) / 2 - sr.top) / z };
            const x1 = from.x, y1 = from.y, x2 = to.x, y2 = to.y, dx = (x2 - x1) / 2;
            const [干, 横] = 路 ? 路.split(',').map(Number) : [];
            const d = 图纸 ? 图纸折线(from, to, vertical, Number.isFinite(折距) ? 折距 : undefined, 圆角, 汇合)
              : 路 ? `M${from.x},${from.y} H${干} V${横} H${to.x} V${to.y}` : Number.isFinite(折距) && vertical ? 竖直角线(from, to, 折距, 圆角)
              : Number.isFinite(折距) ? 直角线(from, to, 折距, 圆角)
              : vertical ? (Math.abs(x2 - x1) < .001 ? `M${x1},${y1} L${x2},${y2}` : `M${x1},${y1} C${x1},${(y1 + y2) / 2} ${x2},${(y1 + y2) / 2} ${x2},${y2}`)
              : Math.abs(y2 - y1) < .001 ? `M${x1},${y1} L${x2},${y2}`
              : `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
            // 宿主定了颜色的线照它画，其余按砖的状态。
            const [色, 宽, 虚] = tint ? [...tint.split("|"), ""] : 线样(b);
            const progress = 生长动效().wireProgress(c, now), mask = 生长动效().prefix + '-' + index;
            const growth = progress * progress * (3 - 2 * progress);
            // 遮罩沿路径描出连线，保留原有的虚线与状态颜色。
            const 交X = x1 + (vertical && Number.isFinite(汇合) ? 汇合 : 0), 交Y = y1 + (!vertical && Number.isFinite(汇合) ? 汇合 : 0);
            const reveal = progress < 1 ? `<defs><mask id="${mask}" maskUnits="userSpaceOnUse" x="${Math.min(x1,x2,交X)-5}" y="${Math.min(y1,y2,交Y)-5}" width="${Math.max(x1,x2,交X)-Math.min(x1,x2,交X)+10}" height="${Math.max(y1,y2,交Y)-Math.min(y1,y2,交Y)+10}"><path d="${d}" fill="none" stroke="white" stroke-width="8" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${1-growth}"/></mask></defs>` : '';
            const sweep = progress > 0 && progress < 1 ? `<path class="bpc-wire-sweep" d="${d}" fill="none" stroke="${色}" stroke-width="${Number(宽) + .7}" stroke-opacity="${.45 * Math.sin(progress * Math.PI)}" pathLength="1" stroke-dasharray=".09 .91" stroke-dashoffset="${.09-growth}" mask="url(#${mask})"/>` : '';
            return reveal + `<path data-from="${p}" data-to="${c}" d="${d}" fill="none" stroke="${色}" stroke-width="${宽}"${虚 ? ` stroke-dasharray="${虚}"` : ""}${progress < 1 ? ` mask="url(#${mask})"` : ''}/>` + sweep;
          };
          if (now - t0 < 动长 + 80 || 生长动效().pending()) {
            svg.innerHTML = 留 + 边们.map(画边).join("");
            线动.current = requestAnimationFrame(帧);
          } else { svg.replaceChildren(); wires.style.visibility = ""; 线动.current = 0; }
          同步虚母连线();
        };
        帧(t0);
      };
      /* 新出现的砖原位长出来，去掉的砖往左淡出；留着的靠 CSS 滑到新位置。 */
      const 上次砖 = React.useRef(new Map()), 上次位 = React.useRef(new Map());
      const 入场项目 = React.useRef(null);
      const 动起来 = (前砖, 前位, 交接) => {
        const stage = stageRef.current, ghosts = ghostRef.current;
        const 现 = new Map([...stage.querySelectorAll(".nbrick")].map(el => [el.dataset.brick, el]));
        let 变 = false;
        for (const [id, el] of 前砖) if (!现.has(id) && ghosts) {
          if (id === 交接?.outgoing || id === 虚卡号) continue;
          变 = true; el.inert = true; el.classList.remove("sel"); ghosts.appendChild(el);
          el.animate([{ offset: 1, opacity: 0, transform: "translateX(-8px)" }], { duration: 160, easing: "ease-out", fill: "forwards" }).finished.then(() => el.remove(), () => el.remove());
        }
        for (const [id, el] of 现) {
          if (id === 交接?.incoming) continue;
          if (前砖.has(id)) { if (前位.get(id) !== el.style.left + "|" + el.style.top) 变 = true; continue; }
          变 = true;
          生长动效().show(el, id, true);
        }
        return 变;
      };
      React.useLayoutEffect(() => () => {
        拖节点Ref.current?.清理();
        拖节点Ref.current = null;
      }, []);
      React.useEffect(() => {
        const stage = stageRef.current;
        if (!stage) return;
        let 近处, 清除计时;
        const 显示 = id => {
          clearTimeout(清除计时);
          if (近处 === id) return;
          近处 = id;
          for (const 钮 of stage.querySelectorAll(':scope > .bpc-add.is-near')) 钮.classList.remove('is-near');
          if (id) for (const 钮 of stage.querySelectorAll(':scope > .bpc-add[data-near-node="' + CSS.escape(id) + '"]'))
            钮.classList.add('is-near');
        };
        const 移入 = e => {
          const el = e.target.closest('.nbrick, .bpc-add');
          const id = el?.dataset.brick || el?.dataset.nearNode;
          if (el?.parentElement === stage && id) 显示(id);
          else 离开();
        };
        // 慢慢移向加号时由按钮的透明边缘接手，斜跨间隙时再留一点时间。
        const 离开 = () => {
          clearTimeout(清除计时);
          if (近处) 清除计时 = setTimeout(() => 显示(null), 110);
        };
        const 清除 = () => 显示(null);
        stage.addEventListener('pointerover', 移入);
        stage.addEventListener('pointerleave', 离开);
        stage.addEventListener('pointercancel', 清除);
        window.addEventListener('blur', 清除);
        return () => {
          clearTimeout(清除计时);
          stage.removeEventListener('pointerover', 移入);
          stage.removeEventListener('pointerleave', 离开);
          stage.removeEventListener('pointercancel', 清除);
          window.removeEventListener('blur', 清除);
        };
      }, []);
      // 排版及附属控件只随结构和显示选项变化。连线编辑和加卡试排沿用完整流程。
      const 排版依据 = React.useMemo(() => ({}),
        [结构签, 收起们, 排版版, 语言, projectName, 工具栏, 柔和皮肤, 极简皮肤, 工程皮肤, 方向, 总管号]);
      React.useLayoutEffect(() => {
        const stage = stageRef.current;
        拖节点Ref.current ||= 创建拖节点({ stage, 缩放: () => cam.current.z, 规格: () => latest.current.图纸规格,
          可拖: () => !试排目标(latest.current.加在) && !latest.current.连线稿 && !latest.current.整理中,
          调位: (记录, 焦点) => latest.current.微调位置(记录, 焦点),
          挪: async (编号, 落, 展开, 落位) => {
            const current = latest.current;
            if (落.关系落点) {
              const { 关系落点, 根位置们, 拖放验证 } = 落;
              const 结果 = await current.平台({ 动作: '图纸拖放', 编号, 关系落点, 根位置们, 拖放验证 }, 落位);
              if (展开?.length && current.projectPath === latest.current.projectPath) latest.current.展开卡们(展开);
              return 结果;
            }
            const { 位置, ...同移 } = 落;
            return current.平台({ 动作: '摆放独立节点', 编号, ...位置, ...同移 });
          },
          开始拖动: () => 自动取景Ref.current?.manual() });
        if (!mirrorRef.current) mirrorRef.current = window.MirrorRender({
          stage, wires: wiresRef.current,
          projectToolbar: projectToolbarRef.current,
          showProjectToolbar: () => latest.current.showProjectToolbar,
          节点样式: '顶栏右签',
          harness标签,
          节点标志: n => 节点标志Of(n.类型),
          折线圆角: () => latest.current.折线圆角,
          子树折叠: false,
          onLocateStatus: ids => latest.current.locateStatus(ids),
          // 工具栏上的「全部停止」：在跑的节点一个个暂停。
          onKill: () => { void latest.current.全部暂停(); },
          // 「全部启动」那一格：渲染器见到 `全启` 才画（项目里一直给），按下去照上面 全部开始。
          onStart: () => { void latest.current.全部开始(); },
          节点操作态: (_会话, node) => ({ running: node ? node.状态 === '在做' : undefined,
            busy: !!node && pendingOperations.current.has(latest.current.tree?.project + '|' + node.号) }),
          onToggle: (_会话, number, action) => { void latest.current.operate(number, action); },
          // 卡上的标记钮：无→黄→红→无，存进项目的信息库，只管卡的颜色。
          onMark: number => { void latest.current.标记节点(number); },
          排布: (vis, 尺) => {
            const current = latest.current;
            // 渲染器自己重画时，画完再补动画。
            if (!current.在画) queueMicrotask(() => latest.current.画完?.(true));
            current.排布原尺 = 尺; current.排布尺 = 尺; current.排布们 = vis;
            const 线 = current.presented?.连线们;
            const 冻结 = current.连线稿?.位置簿 === current.位置簿 && current.连线稿.冻结;
            if (冻结?.方向 === current.图纸规格.方向 && vis.every(n => 冻结.pos[n.node_id])) return (current.排布果 = 冻结);
            if (!current.presented?.直连编辑) return (current.排布果 = 排台树(vis, 尺, current.图纸规格, 线));
            const { project } = current.presented, { 方向 } = current.图纸规格;
            const 簿 = current.位置簿, 记录 = 簿.读(project, 方向);
            const 目标 = 试排目标(current.加在), 待 = current.待落位;
            const 试排 = 目标 == null ? null : 加卡意图(current.加在, 虚卡号);
            const 落位 = 待?.root === project && 待.方向 === 方向 && current.tree.nodes.some(n => n.node_id === 待.落位.编号)
              ? 待.落位 : null;
            const 果 = 局部排图(vis, 尺, current.图纸规格, 线, 记录, { 全图: current.tree, 试排, 落位, 收起锚: current.收起锚?.id });
            if (!试排 && !current.连线稿) {
              current.待落位 = null;
              簿.记(project, 方向, 果.记录);
            }
            return (current.排布果 = 果);
          },
          // 点一张卡：进它的对话。还没开过会话的（你刚加的、还没开始），请后台先把对话开好（不叫它跑），你可以直接对它说话。
          onSelect: latest.current.选节点 = function 选(id, tab) {
            const current = latest.current;
            const 号 = String(id || '').startsWith('节点:') ? String(id).slice(3) : null;
            const node = current.tree?.nodes.find(node => 号 ? node.node_id === 号 : node.会话 === id || node.node_id === id);
            if (!node) return;
            if (current.连线稿) { current.连线选(node.node_id); return; }
            const 请求 = current.打开节点请求 = Symbol(), root = current.tree?.project;
            if (node.灰) { current.开方案项(node.node_id); return; }
            if (选预览卡(node)) return;
            const 仍想打开 = () => latest.current.打开节点请求 === 请求 && latest.current.projectPath === root;
            void 打开节点(node, { id, root, 仍想打开, tab });
          },
          // 卡顶：➕ 在后面接一个；扳手打开这一块的「插槽」；删除先弹框列出会一起删掉的。
          onOpenPlugins: id => latest.current.openNodeTab(id, "slots"),
          // 卡顶的 v 钮：这张卡原地变成一摞（版本叠.js）；再点一下收起。
          onOpenVersions: (id, 砖) => latest.current.开版本(id, 砖),
          onSwitchType: id => latest.current.开换类型(id), 能换类型, onUndoDelete: id => void latest.current.不删了(id),
          onAttachIndependent: id => latest.current.打开编辑(id, '接入'),
          onDeleteNode: (编号, _名字, id) => { if (String(id || '').startsWith('方案:')) void latest.current.拿掉方案项(id); else void latest.current.删节点(编号); },
        });
        const tree = 画树 || { project: "", nodes: [], roots: [] };
        const 上次展开 = latest.current.上次展开连线;
        if (上次展开 !== 展开连线 && (展开连线 || 上次展开)) {
          记收起锚((展开连线 || 上次展开).编号);
          latest.current.上次展开连线 = 展开连线;
        }
        // 位置过渡只用于同一项目的更新；首次进入的展开在画完后单独处理。
        const 动 = view === "canvas" && !连线稿 && 能动() && latest.current.动过 === tree.project;
        // 保存页面阅读位置，再把原卡片交回渲染器更新。
        const presented = tree;
        const mirror = mirrorRef.current;
        latest.current.presented = presented;
        latest.current.在画 = true;
        try {
          mirror.setData({ ...presented, fullTree: tree, projectName, 极简图纸: 极简皮肤, 全启: tree.project ? {} : undefined });
          const 依据 = tree.nodes.length && !连线稿 && !加在 && !latest.current.待落位 && !latest.current.收起锚
            && !stage.classList.contains('bpc-drop-pending') ? 排版依据 : null;
          if (依据 && latest.current.已排版 === 依据 && mirror.更新树卡()) {
            const 当前 = new Map(tree.nodes.map(n => [n.node_id, n]));
            latest.current.排布们 = tree.roots.map(id => 当前.get(id));
            return;
          }
          stage.classList.toggle("bpc-instant", !动);
          mirror.render();
          latest.current.已排版 = 依据;
          if (!presented.nodes.length) { latest.current.排布果 = null; latest.current.排布们 = []; }
        } finally { latest.current.在画 = false; }
        if (!tree.nodes.length) stage.replaceChildren(wiresRef.current, 虚母线Ref.current, 连线预览Ref.current);
        for (const control of chromeRef.current.querySelectorAll('.nkill')) control.setAttribute('aria-label', 译('全部停止'));
        适配项目工具栏(chromeRef.current);
        latest.current.画完(动);
        if (!动) { void stage.offsetWidth; stage.classList.remove("bpc-instant"); }
        latest.current.动过 = tree.project;
      }, [画树, operationVersion, 连线稿, 排版依据]);
      // 选中框跟着 dsh 当前的会话；选的是外部节点（Codex、Claude Code，没有 dsh 会话）时跟着点的那一张，
      // 直到 dsh 换了会话（点了别的普通节点、在左窗换了对话），或者换了项目（下一个项目没有自己的会话可切时会话不变，
      // 原来上一个项目点过的编号就把这个项目同编号的卡框住了；普通节点认会话号，各项目不重，没有这回事）。
      React.useLayoutEffect(() => {
        const 外 = latest.current.外部选中;
        if (外 && (外.会话时 !== (sessionId ?? null) || 外.项目 !== (data.tree?.project || ''))) latest.current.外部选中 = null;
        const 待选 = latest.current.待选;
        if (待选) {
          const 节 = data.tree?.nodes.find(n => n.node_id === 待选.id);
          if (节 && 节.当前版 === 待选.版 && 待选.项目 === data.tree.project && 待选.请求 === latest.current.打开节点请求
              && (sessionId === 待选.原会话 || sessionId === 待选.会话) && (!节.会话 || 节.会话 !== sessionId)) {
            mirrorRef.current?.select(节.会话 || '节点:' + 待选.id);
            return;
          }
          latest.current.待选 = null;
        }
        if (!latest.current.模板预览) mirrorRef.current?.select(latest.current.外部选中?.id ?? sessionId);
      }, [sessionId, data.tree, view]);

      /* 每次渲染器画完：该动的动起来，记下这一版砖的位置供下一次比对。 */
      latest.current.画完 = 动 => {
        const stage = stageRef.current, 果 = latest.current.排布果;
        if (!stage || latest.current.view !== "canvas") return null;
        const 初入 = 入场项目.current !== latest.current.tree?.project;
        生长动效().update(latest.current.tree || { project: '', nodes: [] }, latest.current.presented, 果?.pos);
        const 尺 = latest.current.排布尺;
        拖节点Ref.current?.摆({ project: latest.current.presented?.project, 果, 尺, vis: latest.current.排布们 || [],
          全图: latest.current.tree, 收起们: latest.current.收起们 });
        // 收起／展开那张卡钉在屏幕上。
        const 锚 = latest.current.收起锚;
        if (锚) { latest.current.收起锚 = null; 钉住(锚.id, 锚); }
        const 节点按号 = new Map((latest.current.排布们 || []).map(n => [n.node_id, n]));
        const 稿 = latest.current.连线稿;
        if (稿 || stage.classList.contains('bpc-editing-edges')) {
          for (const 砖 of stage.querySelectorAll(':scope > .nbrick[data-brick]')) {
            const 节点 = 节点按号.get(砖.dataset.brick);
            if (节点) 呈现连线卡(砖, 节点, 稿, id => latest.current.连线选(id));
          }
        }
        // 每个按钮以卡片编号和操作为键，重排、折叠和换向都沿用原来的按钮。
        const 横排 = 果?.方向 === '横';
        const 旧钮们 = new Map([...stage.querySelectorAll(':scope > .bpc-add[data-node]')].map(el => [el.dataset.key, el]));
        const 放钮 = (类, id, x, y, 侧, 标题, 点击, 字 = '+') => {
          const 键 = 类 + ':' + id;
          let 钮 = 旧钮们.get(键);
          if (钮) 旧钮们.delete(键);
          else {
            钮 = document.createElement('button');
            钮.type = 'button';
            钮.className = 'bpc-add ' + 类;
            钮.dataset.key = 键;
            钮.dataset.nearNode = 钮.dataset.node = id;
            钮.addEventListener('pointerdown', e => e.stopPropagation());
            钮.addEventListener('click', e => { e.stopPropagation(); 点击(id); });
            if (类 === 'bpc-before-add') {
              for (const 事件 of ['pointerenter', 'focus']) 钮.addEventListener(事件, () => latest.current.预览前加(id));
              for (const 事件 of ['pointerleave', 'blur']) 钮.addEventListener(事件, () => latest.current.预览前加());
            }
            stage.appendChild(钮);
          }
          钮.dataset.side = 侧;
          钮.textContent = 字;
          钮.title = 标题;
          钮.setAttribute('aria-label', 标题);
          钮.style.left = Math.round(x) + 'px'; 钮.style.top = Math.round(y) + 'px';
          const 锚 = latest.current.加在?.锚;
          钮.classList.toggle('is-open', !!锚 && 钮.matches(锚));
          return 钮;
        };
        const 加母 = id => latest.current.开前加号(id);
        const 加并行 = id => latest.current.开加号(id, { 同层: true });
        const 加子 = id => latest.current.开加号(id);
        const 折叠 = id => latest.current.原地切收起(id);
        const 前加位置 = new Map((果?.前加号们 || []).map(钮 => [钮.节点, 钮]));
        for (const { 节点, x, y } of 稿 ? [] : 前加位置.values()) {
          if (节点 === 虚卡号) continue;
          const 范围 = latest.current.前加范围(节点);
          放钮('bpc-before-add', 节点, x, y, 横排 ? 'left' : 'top',
            范围.母们.length ? 译('添加并行母节点，连接 {n} 个子节点', { n: 范围.子们.length }) : 译('新建上一层'), 加母);
        }
        for (const { 节点, x, y } of 稿 ? [] : 果?.组加号们 || []) {
          if (节点 === 虚卡号) continue;
          const 卡 = 节点按号.get(节点), 父 = 节点按号.get(卡.上一层);
          const 母数 = 父 && latest.current.组位.组员(父.node_id).length;
          const 标题 = !父 ? 译('新建并行节点') : 母数 > 1 ? 译('新建并行节点，连接 {n} 个母节点', { n: 母数 })
            : 译('新建并行节点，母节点为「{name}」', { name: 父.名字 || 父.号 });
          放钮('bpc-sib-add', 节点, x, y, 横排 ? 'bottom' : 'right', 标题, 加并行);
        }
        // 收件箱挂在根卡的插入按钮左边，和卡一样宽，底部与卡对齐。
        {
          const 号 = latest.current.总管号, p = 号 && 果?.pos?.[号], node = p && (latest.current.排布们 || []).find(n => n.node_id === 号);
          let 坞 = stage.querySelector(':scope > .bpc-inbox-dock');
          if (p && node && 传送门) {
            if (!坞) { 坞 = document.createElement('div'); 坞.className = 'bpc-inbox-dock'; stage.appendChild(坞); }
            const 原 = latest.current.排布原尺 || 尺;
            const 宽 = Math.round(原.宽(node));
            const 前加 = 横排 ? 前加位置.get(号) : null;
            坞.style.left = Math.round((前加?.x ?? p.x) - 8 - 宽) + 'px'; 坞.style.top = Math.round(p.y + 原.高(node)) + 'px'; 坞.style.width = 宽 + 'px';
          } else { 坞?.remove(); 坞 = null; }
          if (latest.current.收件坞 !== 坞) { latest.current.收件坞 = 坞; set收件坞(坞); }
        }
        // 收起钮放在出线上，折叠后常显数字。同侧的子节点＋单独占位。
        for (const node of 稿 ? [] : 节点按号.values()) {
          const id = node.node_id, p = 果?.pos?.[id];
          if (!p || id === 虚卡号) continue;
          const 几 = node.灰 ? 0 : latest.current.后面几个.get(id) || 0;
          const 高 = 尺.本高?.(node) ?? 尺.高(node), 宽 = 尺.宽(node);
          const x = 横排 ? p.x + 宽 + 8 : p.x + 宽 / 2 - 9;
          const y = 横排 ? p.y + 高 / 2 - 9 : p.y + 高 + 6;
          const 侧 = 横排 ? 'right' : 'bottom';
          const 前加 = 前加位置.get(id);
          if (latest.current.tree?.直连编辑 && 前加) {
            const { 加号边, 加号缝 } = latest.current.图纸规格;
            const 步 = 加号边 + 加号缝;
            // 出线侧有折叠钮时，横排从折叠钮往下留一个按钮位。
            放钮('bpc-edge-input', id, 前加.x - (横排 ? 0 : 步), 前加.y + (横排 ? 步 : 0),
              横排 ? 'left' : 'top', 译('编辑直接上游'), 号 => latest.current.开连线编辑(号, '上游'), 横排 ? '⇥' : '⇣');
            放钮('bpc-edge-output', id, x - (横排 ? 0 : 步), y + (横排 ? 步 : 0),
              侧, 译('编辑直接下游'), 号 => latest.current.开连线编辑(号, '下游'), 横排 ? '↦' : '↧');
          }
          if (几) {
            const 收着 = latest.current.已收起(id);
            const 钮 = 放钮('bpc-fold', id, x, y, 侧,
              收着 ? 译('展开后面的 {n} 个节点', { n: 几 }) : 译('收起后面的 {n} 个节点', { n: 几 }),
              折叠, 收着 ? String(几) : '−');
            钮.dataset.fold = '1';
            钮.classList.toggle('is-folded', 收着);
            钮.setAttribute('aria-expanded', String(!收着));
          }
          if (node.队员 || node.待删 != null) continue;
          放钮('bpc-card-add', id, x + (几 && !横排 ? 30 : 0), y - (几 && 横排 ? 23 : 0), 侧,
            node.灰 ? 译('往方案里接一个在它后面') : 译('在 {name} 后面接一个节点', { name: node.名字 || node.号 }), 加子);
        }
        for (const el of 旧钮们.values()) el.remove();
        const 预览线 = 连线预览Ref.current;
        stage.classList.toggle('bpc-editing-edges', !!稿);
        for (const path of wiresRef.current.querySelectorAll('path[data-from][data-to]')) {
          const 真实边 = path.dataset.realEdges ? JSON.parse(path.dataset.realEdges) : [{ 从: path.dataset.from, 到: path.dataset.to }];
          const 邻 = 真实边.map(({ 从, 到 }) => 稿?.方向 === '上游' ? 到 === 稿.编号 && 从 : 从 === 稿?.编号 && 到);
          path.classList.toggle('bpc-edge-highlight', !!稿 && 邻.some(id => id && 稿.已选.has(id)));
          path.classList.toggle('bpc-edge-muted', !!稿 && !邻.some(id => id && 稿.已选.has(id)));
          path.classList.toggle('bpc-edge-removed', !!稿 && 邻.every(id => id && !稿.已选.has(id)));
        }
        预览线?.replaceChildren();
        if (稿 && 果 && 预览线) {
          // ELK 的折线会分段、合并、反向存放。按逻辑终点画箭头，汇合处只画一次。
          const 入端们 = new Set();
          const 端点 = (id, 出) => {
            const p = 果.pos[id], n = 节点按号.get(id);
            if (!p || !n) return null;
            const 宽 = 尺.宽(n), 高 = 尺.本高?.(n) ?? 尺.高(n);
            return 横排 ? { x: p.x + (出 ? 宽 : 0), y: p.y + 高 / 2 } : { x: p.x + 宽 / 2, y: p.y + (出 ? 高 : 0) };
          };
          const 箭头 = (点, 出 = false) => {
            const 箭 = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
            箭.setAttribute('transform', `translate(${点.x} ${点.y}) rotate(${横排 ? 0 : 90})`);
            箭.setAttribute('points', 出 ? '18,0 7,-6 7,6' : '-6,0 -17,-6 -17,6');
            预览线.appendChild(箭);
          };
          for (const id of 稿.已选) {
            const [从, 到] = 稿.方向 === '上游' ? [id, 稿.编号] : [稿.编号, id];
            const 出 = 端点(从, true), 入 = 端点(到, false);
            if (!出 || !入) continue;
            if (!入端们.has(到)) { 箭头(入); 入端们.add(到); }
            if (稿.初选.has(id)) continue;
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', 图纸折线(出, 入, !横排, undefined, latest.current.折线圆角));
            预览线.appendChild(path);
          }
          if (!入端们.size) {
            const 出 = 稿.方向 === '下游', 点 = 端点(稿.编号, 出);
            if (点) 箭头(点, 出);
          }
        }
        // 每份待定方案下面一条：谁提的、几个、「取消」「确认」（11-25 用户：「只要取消和确认两个按键」，新增节点撤了）。贴在这份方案的灰节点下面，跟着图纸走。
        const 条们 = new Map([...stage.querySelectorAll(':scope > .bpc-plan-bar')].map(el => [el.dataset.plan, el]));
        for (const 案 of latest.current.tree?.方案们 || []) {
          // 只有修改、没有新卡的方案（11-25）：贴在被改的那几张整片的下面、左边对齐最左那张。
          // 不贴第一张下面：横排时卡下面是它的下一个兄弟，条会压在别的卡上（11-25 用户：「确认的位置放的不对吧」）。
          const 号 = String(案.号), 在图 = n => 果?.pos?.[n.node_id], 排 = latest.current.排布们 || [];
          const 灰们 = 排.filter(n => n.灰 && n.方案 === 号 && 在图(n));
          const 贴 = 灰们.length ? 灰们 : 排.filter(n => (n.待改 === 号 || n.待删 === 号) && 在图(n));
          const 盒们 = 贴.map(n => ({ x: 果.pos[n.node_id].x, y: 果.pos[n.node_id].y, w: 尺.宽(n), h: 尺.高(n) }));
          if (!盒们.length) continue;
          let 条 = 条们.get(号); 条们.delete(号);
          if (!条) {
            条 = document.createElement('div'); 条.className = 'bpc-plan-bar'; 条.dataset.plan = 号;
            条.addEventListener('pointerdown', e => e.stopPropagation());
            条.addEventListener('click', e => {
              const 钮 = e.target.closest('button[data-do]'); if (!钮) return;
              e.stopPropagation();
              void latest.current.定方案(号, 钮.dataset.do === 'yes');
            });
            stage.appendChild(条);
          }
          const 说明 = 方案说明(案, latest.current.tree?.nodes || []), { 谁 } = 说明;
          const 签 = JSON.stringify([语言, 谁, 说明.几个, 说明.改几个, 说明.删几个]);
          if (条.dataset.sig !== 签) {
            条.dataset.sig = 签;
            条.replaceChildren();
            const 字 = document.createElement('span'); 字.className = 'bpc-plan-what';
            // 新建、改、删各几个，只写有的那几样（11-26 加了删）。
            字.textContent = 译('{who} 提的分工方案 · {what}', { who: 谁, what: 方案几样(说明) || 译('没有要动的') });
            条.appendChild(字);
            for (const [做, 名, 主] of [['no', 译('取消')], ['yes', 译('确认'), true]]) {
              const b = document.createElement('button'); b.type = 'button'; b.dataset.do = 做; b.textContent = 名; if (主) b.className = 'is-primary';
              条.appendChild(b);
            }
          }
          // 压在别的卡上就往下让，让到它们下面（11-25：横排时卡下面是兄弟卡）。
          const 左 = Math.min(...盒们.map(b => b.x)), 宽 = 条.offsetWidth || 320, 高 = 条.offsetHeight || 32;
          const 卡盒们 = 排.filter(在图).map(n => ({ x: 果.pos[n.node_id].x, y: 果.pos[n.node_id].y, w: 尺.宽(n), h: 尺.高(n) }));
          let 顶 = Math.max(...盒们.map(b => b.y + b.h)) + 32;
          for (let i = 0; i < 卡盒们.length; i++) {
            const 压 = 卡盒们.filter(b => b.x < 左 + 宽 && 左 < b.x + b.w && b.y < 顶 + 高 && 顶 < b.y + b.h);
            if (!压.length) break;
            顶 = Math.max(...压.map(b => b.y + b.h)) + 32;
          }
          条.style.left = 左 + 'px';
          条.style.top = 顶 + 'px';
        }
        for (const el of 条们.values()) el.remove();
        if (能动() && !连线稿 && !stage.classList.contains('bpc-drop-pending')) {
          const 变 = !初入 && 动 && 动起来(上次砖.current, 上次位.current, null);
          for (const el of stage.querySelectorAll('.nbrick')) 生长动效().show(el, el.dataset.brick);
          if (变 || 生长动效().pending() || 线动.current) {
            if (果?.路径们) 跟随排版(果);
            else 描线(现边们());
          }
        } else {
          cancelAnimationFrame(线动.current); 线动.current = 0; motionRef.current.replaceChildren(); wiresRef.current.style.visibility = '';
        }
        入场项目.current = latest.current.tree?.project;
        const 虚 = 画布卡(stage.closest('.bpc'), 虚卡号);
        if (虚) {
          虚.classList.add('is-add-ghost');
          虚.inert = true;
        }
        上次砖.current = new Map([...stage.querySelectorAll(".nbrick")].map(el => [el.dataset.brick, el]));
        上次位.current = new Map([...上次砖.current].map(([id, el]) => [id, el.style.left + "|" + el.style.top]));
        latest.current.取景 = null;
        更新取景();
        新方案看全();
        if (latest.current.加在) { 摆面板(); 同步虚母连线(); }
        return 果;
      };
      React.useLayoutEffect(() => { 摆(); });
      /* 新的分工方案画出来（11-26 用户：「plan 生成预览之后，默认主界面收起来，然后整个图纸居中合适比例呈现」）：
         左窗收起来，整张图（连方案条）按收好以后的空地居中、缩到装得下（最大 100%）。和点加号收左窗一样不跟工作区平移那一下，镜头只走一段；
         左窗不自动放回来，要看对话自己点开。打开项目时已经挂着的方案不算新的。 */
      const 见过方案 = React.useRef({ project: null, 号们: new Set() });
      const 收工作台 = () => {
        if (!leftOpen) return;
        latest.current.不跟 = true;
        window.dispatchEvent(new CustomEvent('blueprint-set-left-open', { detail: { open: false } }));
        setTimeout(() => { latest.current.不跟 = false; }, 600);
      };
      const 新方案看全 = () => {
        const current = latest.current, tree = current.tree, 见 = 见过方案.current;
        const 号们 = (tree?.方案们 || []).map(案 => String(案.号));
        if (见.project !== tree?.project) { 见过方案.current = { project: tree?.project, 号们: new Set(号们) }; return; }
        const 新 = 号们.filter(号 => !见.号们.has(号));
        for (const 号 of 号们) 见.号们.add(号);
        if (!新.length || current.view !== 'canvas' || !current.图纸范围) return;
        收工作台();
        自动取景Ref.current?.manual();
        看全(current.图纸范围, 0.2, true, 0, 视图留白({ leftOpen: false, leftWidth, leftSide }));
      };
      // 用户开始操作就完成剩余入场；不打断原有拖动、缩放和节点选择。
      React.useEffect(() => {
        const surface = viewportRef.current.closest('.bpc');
        const 完成 = () => 入场动效.current?.finish();
        const motion = matchMedia('(prefers-reduced-motion: reduce)');
        surface.addEventListener('pointerdown', 完成, true);
        surface.addEventListener('wheel', 完成, { capture: true, passive: true });
        surface.addEventListener('gesturestart', 完成, { capture: true, passive: true });
        surface.addEventListener('keydown', 完成, true);
        motion.addEventListener('change', 完成);
        return () => {
          完成(); surface.removeEventListener('pointerdown', 完成, true); surface.removeEventListener('wheel', 完成, true);
          surface.removeEventListener('gesturestart', 完成, true); surface.removeEventListener('keydown', 完成, true);
          motion.removeEventListener('change', 完成);
        };
      }, []);
      const 上次工作区 = React.useRef(null);
      React.useLayoutEffect(() => {
        const viewport = viewportRef.current;
        const follow = () => {
          const width = viewport.getBoundingClientRect().width;
          if (!width || view !== "canvas") return; // 隐藏视图不覆盖上次真实工作区。
          const next = { ...图纸工作区(width, 留白), project };
          if (!next.W) { latest.current.更新取景?.(); return; }
          const previous = 上次工作区.current;
          上次工作区.current = next;
          // 更新定时取景的范围；工作台开合的即时让位独立于定时取景。
          latest.current.更新取景?.();
          if (!previous || previous.project !== project || !previous.W || !next.W || previous.center === next.center) return;
          if (latest.current.不跟) { latest.current.不跟 = false; return; }
          // 首页加号随窗口自动居中，展开表单的位移由摆面板单独计算。
          if (latest.current.首页基 && viewport.hasAttribute('data-fixed-home')) return;
          // 快速反向时沿用上个落点，避免把半途位置当成已落位而累积偏移。
          移镜(跟随工作区(镜头目标.current || cam.current, previous, next), true, false);
        };
        const observer = new ResizeObserver(follow);
        observer.observe(viewport); follow();
        return () => observer.disconnect();
      }, [view, project, 留白.canvasLeft, 留白.canvasRight]);
      /* ── 拖动平移、滚轮平移，按住 ⌘／Ctrl 缩放 ── */
      const 缩放 = (factor, cx, cy, 顺 = false) => {
        自动取景Ref.current?.manual();
        停镜();
        const c = cam.current, z = Math.max(Math.min(0.2, c.z), Math.min(1.8, c.z * factor));
        const r = cx == null || cy == null ? viewportRef.current.getBoundingClientRect() : null;
        const px = cx ?? r.width / 2, py = cy ?? r.height / 2;
        const 目标 = { z, x: px - (px - c.x) * z / c.z, y: py - (py - c.y) * z / c.z };
        if (顺) 移镜(目标);
        else { cam.current = 目标; 安排摆镜(); }
      };
      // 每个输入事件都累积坐标，浏览器绘制前再一次性更新图层、网格和面板。
      const 手势帧 = React.useRef(0);
      const 安排摆镜 = () => {
        if (!手势帧.current) 手势帧.current = requestAnimationFrame(() => { 手势帧.current = 0; 摆(); });
      };
      React.useEffect(() => {
        const viewport = viewportRef.current; if (!viewport) return;
        let 捏合倍率 = null;
        const 首页 = () => viewport.hasAttribute('data-fixed-home');
        // Safari 的 Mac 触控板捏合直接给 GestureEvent；另一条 wheel 路径在同一手势中不重复处理。
        const 捏合开始 = event => {
          if (首页()) { event.preventDefault(); return; }
          // 收件箱装不下时滚轮滚它，不挪图纸。
          const 箱 = event.target.closest?.(".bpc-inbox");
          if (!event.ctrlKey && !event.metaKey && 箱 && 箱.scrollHeight > 箱.clientHeight) return;
          自动取景Ref.current?.manual();
          event.preventDefault(); 停镜();
          捏合倍率 = Number.isFinite(event.scale) && event.scale > 0 ? event.scale : 1;
        };
        const 捏合改变 = event => {
          if (首页()) { event.preventDefault(); return; }
          if (捏合倍率 === null) return;
          event.preventDefault();
          if (!Number.isFinite(event.scale) || event.scale <= 0) return;
          const factor = Math.pow(event.scale / 捏合倍率, 0.3);
          捏合倍率 = event.scale;
          const r = viewport.getBoundingClientRect();
          缩放(factor, Number.isFinite(event.clientX) ? event.clientX - r.left : r.width / 2,
            Number.isFinite(event.clientY) ? event.clientY - r.top : r.height / 2);
        };
        const 捏合结束 = event => {
          if (首页()) { 捏合倍率 = null; event.preventDefault(); return; }
          if (捏合倍率 === null) return;
          自动取景Ref.current?.manual();
          event.preventDefault(); 捏合倍率 = null;
        };
        const 轮 = event => {
          const flowList = event.target.closest?.(".node-seat-choices,.bpc-home-sheet-scroll");
          if (!event.ctrlKey && !event.metaKey && flowList && flowList.scrollHeight > flowList.clientHeight) return;
          event.preventDefault();
          if (首页() || 捏合倍率 !== null) return;
          if (event.ctrlKey || event.metaKey) {
            const r = viewport.getBoundingClientRect();
            // 双指事件细而密：按实际幅度连续缩放，单次限制在约 6%，避免一帧就跳 8%。
            const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? r.height : 1);
            const factor = Math.exp(-Math.max(-24, Math.min(24, delta)) * 0.0025);
            缩放(factor, event.clientX - r.left, event.clientY - r.top); return;
          }
          if (event.deltaX || event.deltaY) 自动取景Ref.current?.manual();
          停镜(); cam.current.x -= event.deltaX; cam.current.y -= event.deltaY; 安排摆镜();
        };
        viewport.addEventListener("wheel", 轮, { passive: false });
        viewport.addEventListener("gesturestart", 捏合开始, { passive: false });
        viewport.addEventListener("gesturechange", 捏合改变, { passive: false });
        viewport.addEventListener("gestureend", 捏合结束, { passive: false });
        return () => {
          cancelAnimationFrame(手势帧.current); 手势帧.current = 0;
          viewport.removeEventListener("wheel", 轮);
          viewport.removeEventListener("gesturestart", 捏合开始);
          viewport.removeEventListener("gesturechange", 捏合改变);
          viewport.removeEventListener("gestureend", 捏合结束);
        };
      }, [view]);
      const pan = React.useRef(null);
      const startPan = event => {
        if (固定首页 || event.button !== 0 || event.target.closest(".nbrick,.bpc-project-control,button,form,input,textarea,a")) return;
        自动取景Ref.current?.pause();
        停镜();
        pan.current = { x: event.clientX, y: event.clientY, cx: cam.current.x, cy: cam.current.y, 距: 0 };
        viewportRef.current.setPointerCapture(event.pointerId); viewportRef.current.classList.add("panning");
      };
      const movePan = event => {
        const p = pan.current; if (固定首页 || !p) return;
        const dx = event.clientX - p.x, dy = event.clientY - p.y; p.距 = Math.abs(dx) + Math.abs(dy);
        if (p.距 >= 5) 自动取景Ref.current?.manual();
        cam.current.x = p.cx + dx; cam.current.y = p.cy + dy; 安排摆镜();
      };
      const stopPan = () => {
        if (!pan.current) return;
        if (pan.current.距 >= 5) 自动取景Ref.current?.manual();
        pan.current = null; viewportRef.current?.classList.remove("panning");
        更新取景();
      };

      // 11-25：dsh 重载过 Blueprint 后台（比如在对话框里换了模型），重载那一刻还在路上的请求会报 cordis 的原话
      // 「… in inactive context」，不把这句英文摆给用户；重连以后会自己重读一次树（stream.onopen）。
      const message = /inactive context/.test(String(data.error || '')) ? 译("后台刚重新载入过，正在重新读取…")
        : data.error || (data.loading ? 译("正在读取项目图纸…") : "");
      const 画布 = view === "canvas" && 显示树 && nodes.length;
      const 能整理画布 = (显示树?.直连编辑 && 显示树.nodes.length > 0) || 显示树?.nodes.some(n => n.可接入 || n.独立摆放?.x != null || n.卡片偏移);
      const 编辑卡 = 待编辑 && 待编辑.图纸键 === 图纸键 && 待编辑.模板 === 模板预览
        ? 显示树?.nodes.find(n => n.node_id === 待编辑.id && (待编辑.动作 === '改名' || n.可接入)) : null;
      React.useEffect(() => { if (待编辑 && !编辑卡) set待编辑(null); }, [待编辑, 编辑卡]);
      // 右击只打开菜单，不改变左窗、当前会话或已选中的节点。
      const 打开节点菜单 = e => {
        if (连线稿 || 加在 || 版本开 || 编辑卡 || 拖节点Ref.current?.拖着()) return;
        const 卡 = e.target.closest('.nbrick[data-brick]');
        if (!卡 || 卡.parentElement !== stageRef.current || e.target.closest('input,textarea,select,[contenteditable=true]')) return;
        e.preventDefault(); e.stopPropagation();
        const 键盘 = e.type === 'keydown' || (!e.clientX && !e.clientY);
        const 区 = 卡.getBoundingClientRect();
        set右键({ id: 卡.dataset.brick, 图纸键, 模板: 模板预览, 键盘,
          x: 键盘 ? 区.left + 区.width / 2 : e.clientX, y: 键盘 ? 区.top + 区.height / 2 : e.clientY,
          焦点: 键盘 ? e.target : null });
      };
      const 菜单卡 = 右键 && 右键.图纸键 === 图纸键 && 右键.模板 === 模板预览 && !连线稿 && !加在 && !版本开 && !编辑卡
        ? 画树?.nodes.find(n => n.node_id === 右键.id) : null;
      const [节点来源, set节点来源] = React.useState(null);
      const 来源版本 = 节点来源?.目标 === 右键 ? 节点来源.版本 : null;
      React.useEffect(() => {
        if (模板预览 || !菜单卡?.大师 || 菜单卡.灰 || 菜单卡.队员) return;
        const 控 = new AbortController();
        平台读({ 来源节点: 菜单卡.号 }, 控.signal).then(版本 => {
          if (版本 && !控.signal.aborted) set节点来源({ 目标: 右键, 版本 });
        }).catch(() => {});
        return () => 控.abort();
      }, [右键, 菜单卡?.号, 菜单卡?.大师, 模板预览]);
      React.useLayoutEffect(() => {
        if (!右键) return;
        if (!菜单卡) { set右键(null); return; }
        const 卡 = 上次砖.current.get(右键.id);
        卡?.classList.add('bpc-menu-target');
        return () => 卡?.classList.remove('bpc-menu-target');
      }, [右键, 菜单卡]);
      const 菜单操作 = async 动作 => {
        const { node_id: id, 号 } = 菜单卡;
        const 当前 = latest.current;
        switch (动作) {
          case '对话': return 当前.选节点(菜单卡.会话 || '节点:' + id);
          case '启动': return 当前.operate(号, 'start');
          case '停止': return 当前.operate(号, 'stop');
          case '标记': return 当前.标记节点(号);
          case '版本': return 当前.开版本(id, 上次砖.current.get(id));
          case '来源版本':
            if (来源版本) window.dispatchEvent(new CustomEvent('blueprint-asset-history', {
              detail: { kind: 'node', ...来源版本, sourceProject: true },
            }));
            return;
          case '换类型': return 当前.开换类型(id);
          case '改名':
          case '信息':
            // 真实节点的改名与其他信息统一在节点信息页完成。
            if (动作 === '改名' && (模板预览 || (!onNodeDocument && !onOpenNodeTab))) return 当前.打开编辑(id, 动作);
            当前.打开节点请求 = Symbol();
            return onNodeDocument ? onNodeDocument(节点文档(菜单卡)) : 当前.openNodeTab(id, 'brief');
          case '方案': return 当前.开方案项(id);
          case '复制':
            try { await navigator.clipboard.writeText(号); 轻提示(译('已复制 {id}', { id: 号 })); }
            catch { 轻提示(译('未能复制编号 {id}', { id: 号 })); }
            return;
          case '接入': return 当前.打开编辑(id, 动作);
          case '恢复自动排版': return 当前.微调位置(微调卡位(当前.排布果, 当前.图纸规格, id, 0, 0, true));
          case '退出并行': {
            const 位置 = 退出并行位置(菜单卡, 当前.排布果, 当前.排布尺);
            return 当前.平台({ 动作: '摆放独立节点', 编号: id, ...位置, 拆成独立: true })
              .catch(error => setNotice(error.message || String(error)));
          }
          case '母节点': return 当前.开前加号(id);
          case '并行': return 当前.开加号(id, { 同层: true });
          case '新建': return 当前.开加号(id);
          case '展开': case '收起': return 原地切收起(id);
          case '撤销': return 当前.不删了(id);
          case '删除': return 菜单卡.灰 ? 当前.拿掉方案项(id) : 当前.删节点(号);
        }
      };
      const 整理画布 = async () => {
        if (整理中) return;
        set整理中(true);
        const 仍在本图 = () => latest.current.tree?.project === 显示树.project && latest.current.方向 === 方向 && latest.current.位置簿 === 位置簿
          && !latest.current.加在 && !latest.current.连线稿 && !拖节点Ref.current?.拖着();
        try {
          if (!仍在本图()) return;
          if (显示树.直连编辑) {
            const { tree, presented, 排布尺: 尺, 图纸规格: 规格 } = latest.current;
            const nodes = presented.nodes.map(n => ({ ...n, 独立摆放: null, 卡片偏移: null }));
            const 基 = 图纸起点(nodes, 尺, 规格, presented.连线们);
            const 簿 = 位置簿;
            const 旧 = 簿.读(tree.project, 方向), 原图 = JSON.stringify(旧);
            const 可见关系 = 图纸关系(nodes, presented.连线们);
            const 同视图 = () => 仍在本图() && 可见关系 === 图纸关系(latest.current.presented.nodes, latest.current.presented.连线们);
            const 整理 = await ELK布局Ref.current.排(基, nodes, 尺, 规格, presented.连线们);
            if (!同视图() || JSON.stringify(簿.读(tree.project, 方向)) !== 原图) return;
            const 果 = 局部排图(nodes, 尺, 规格, presented.连线们, 旧, { 全图: tree, 整理 });
            await latest.current.平台({ 动作: '整理独立节点' });
            if (!同视图()) return;
            簿.记(tree.project, 方向, 果.记录);
            set排版版(n => n + 1);
          } else await latest.current.平台({ 动作: '整理独立节点' });
          requestAnimationFrame(() => { if (仍在本图()) 看全(latest.current.图纸范围); });
        }
        catch (error) { if (仍在本图()) setNotice(error.message || String(error)); }
        finally { set整理中(false); }
      };
      // 空图：中间一个加号，点了建第一个节点（设计稿第二节）。
      // 主页（段二）也是这张：还没有项目（projectPath 空）就是一张空白蓝图。
      const 空图 = !data.loading && !data.error && !(显示树?.nodes?.length);
      // 框架只关心这两个页面状态。避免对话区每次插入消息、变更会话都触发整张图的 :has() 样式重算。
      const 首页分隔 = 固定首页 && 空图 && !(资源页 && onBlankPage);
      React.useLayoutEffect(() => {
        const frame = viewportRef.current?.closest('.bp-frame');
        if (!frame) return;
        if (资源页) frame.dataset.canvasResource = 资源页;
        frame.toggleAttribute('data-canvas-home', 首页分隔);
        return () => {
          delete frame.dataset.canvasResource;
          frame.removeAttribute('data-canvas-home');
        };
      }, [资源页, 首页分隔]);
      const 收件组 = React.useMemo(() => 收件分组(显示树), [显示树]);
      const 关闭提醒键 = 行 => JSON.stringify([显示树?.project, 行.号们]);
      const 关闭提醒 = async 行 => {
        const root = 显示树?.project, 键 = 关闭提醒键(行);
        if (!root || !行.号们.length || pendingOperations.current.has(键)) return;
        pendingOperations.current.add(键); redrawOperations(); setNotice('');
        try { await latest.current.平台({ 动作: '关闭收件提醒', 号们: 行.号们, 项目: root }); }
        catch (error) { if (latest.current.tree?.project === root) setNotice(error?.message || String(error)); }
        finally { pendingOperations.current.delete(键); redrawOperations(); }
      };
      const 刷新模板 = 名 => latest.current.首页刷新商店模板(名);
      const 使用图纸 = 模板 => latest.current.使用图纸(模板);
      const 用模板 = 名 => latest.current.首页用模板(名);
      const 删模板 = 名 => latest.current.首页管理模板({ 动作: '删模板', 名 });
      const 恢复模板 = 回收键 => latest.current.首页管理模板({ 动作: '恢复模板', 回收键 });
      const 资源键 = 资源互动 ? 资源图纸 + '/' + 资源互动.导航 : 资源图纸;
      // 从作者主页或收藏里的节点进入编辑器时，同步退出画廊的个人页。
      const 画廊切页 = tab => window.dispatchEvent(new CustomEvent('blueprint-open-left-tab',{detail:{tab}}));
      const 画廊 = 参数 => h(图纸商店,{内嵌:true,编模板:onTemplateDraft,刷新模板,使用模板:使用图纸,打开设置:setAddNodeTab,模板们:首页模板们,
        渲染节点详情:属性=>渲染节点资源?.('node-store',{内嵌:true,active:true,setTab:画廊切页,...属性}),...参数});
      const 画廊打开 = 资源页 === '商店' || 资源页 === 'node-store';
      React.useLayoutEffect(() => { onGalleryChange?.(画廊打开); }, [画廊打开, onGalleryChange]);
      const 入口 = 上次画廊.current;
      const 常驻画廊 = React.useMemo(() => {
        if (!入口) return null;
        const { 页, 图纸, 互动 } = 入口;
        const 内容 = 画廊({ key:页+'/'+图纸+'/'+(互动?.导航 || ''), 互动, 可见:画廊打开,
          初始类型:页==='node-store' ? 'node' : '', 初始图纸:图纸 });
        return h('div', { className:'bpc-resource-project', hidden:!画廊打开, key:'printhub' },
          h(资源区, { 当前:页, 切页:切资源页, 关:关资源, 内容, 画廊 }));
      }, [入口, 画廊打开, 首页模板们, onTemplateDraft, 渲染节点资源]);
      const 当前资源 = 资源页 === '项目库' || 画廊打开 ? null
        : 资源页 === '模板' ? h(我的模板, { 我的收藏: 资源图纸?.我的收藏, 只看星标: 资源图纸?.只看星标, 内嵌: true, 模板们: 首页模板们, 模板星们, 星模板, 用模板: 名 => latest.current.首页用模板(名, 使用图纸), 编模板: onTemplateDraft,
          删模板, 恢复模板, 刷新模板, 预览模板: latest.current.预览模板, 入口忙: entryBusy })
        : 资源页 ? h(React.Fragment, {key:资源键}, 渲染节点资源?.(资源页, { 初始节点: 资源图纸, 互动:资源互动, key: 资源键, 内嵌: true, active: true, setTab: 切资源页 })) : null;
      const 资源内容 = 资源页 === '项目库' ? h(项目库, {
        只看星标: 资源图纸?.只看星标, 项目们: homeProjects || [], 语言, 读树: latest.current.首页读树, 关: 关资源, 入口忙: entryBusy,
        开项目: onOpenProject, 新建: onBlankPage, 管理: onManageProjects, 修改: onEditProject, 移除: onTrashProject,
      }) : 当前资源 ? h(资源区, { 当前: 资源页, 切页: 切资源页, 关: 关资源, 内容: 当前资源, 画廊 }) : null;
      const 工程标签 = 工程图 ? 工程状态标签() : [];
      const 提交回收操作 = async (动作, 编号) => {
        if (latest.current.回收项目 !== 回收项目) return [];
        return (await latest.current.平台({ 动作, 编号, 项目: 回收项目 })).编号们;
      };
      const 连线栏 = 连线稿 && (() => {
        const id = 连线稿.编号, 名字 = 显示树.nodes.find(n => n.node_id === id)?.名字;
        const 名 = { node: 名字 ? `${id} ${名字}` : id };
        const 标题 = 连线稿.方向 === '上游' ? 译('给 {node} 选择上游', 名) : 译('给 {node} 选择下游', 名);
        return h('section', { ref: 连线栏Ref, className: 'bpc-edge-editor', tabIndex: -1, 'aria-label': 标题, 'aria-busy': !!连线稿.忙 },
          h('span', { role: 'status' }, 译('已选 {n} 个', { n: 连线稿.已选.size })),
          h('button', { type: 'button', disabled: 连线稿.忙, onClick: () => set连线编辑稿(null) }, 译('取消')),
          h('button', { type: 'button', disabled: 连线稿.忙, className: 'is-primary', onClick: 提交连线编辑 }, 译('确定')),
          连线稿.错 ? h('p', { className: 'bpc-edge-editor-error', role: 'alert' }, 连线稿.错) : null);
      })();
      return h("div", { className: "bpc", "data-resource": 资源页 || undefined, "data-engineering-focus": !连线稿 && 工程焦态 || undefined, style: { "--bpc-left": 左让 + "px", "--bpc-right": 留白.canvasRight + "px" }, "data-cinema-focus": 放映皮肤 && 放映专注 ? "" : undefined, "data-panel-side": leftSide, "data-nav-at-top": !leftOpen && leftAtTop ? "" : undefined, "data-project": data.tree?.project || "" },
        连线栏,
        h("div", { ref: viewportRef, className: "bpc-viewport", "data-fixed-home": 固定首页 ? '' : undefined,
          "data-edge-editing": 连线稿 ? '' : undefined, hidden: view !== "canvas",
          onPointerDown: startPan, onPointerMove: movePan, onPointerUp: stopPan,
          onPointerCancel: () => { pan.current = null; viewportRef.current?.classList.remove('panning'); 更新取景(); } },
          h("div", { ref: gridRef, className: "bpc-grid", "aria-hidden": true },
            h("svg", { focusable: "false" },
              h("path", { stroke: "var(--skin-grid-minor,var(--grid-minor))" }),
              h("path", { stroke: "var(--skin-grid-minor,var(--grid-minor))" }),
              h("path", { stroke: "var(--grid-major)" }), h("path", { stroke: "var(--grid-major)" }))),
          h("div", { ref: panRef, className: "bpc-pan" }, h("div", { ref: sceneRef, className: "bpc-scene" },
            h("svg", { ref: motionRef, className: "bpc-wires bpc-wires-motion" }),
            h("div", { ref: stageRef, className: "bpc-stage", onContextMenu: 打开节点菜单,
              onKeyDown: e => { if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) 打开节点菜单(e); } },
              h("svg", { ref: wiresRef, className: "bpc-wires" }),
              h("svg", { ref: 虚母线Ref, className: "bpc-parent-preview-wires", "aria-hidden": true }),
              h("svg", { ref: 连线预览Ref, className: "bpc-edge-preview-wires", "aria-hidden": true })),
            h("div", { ref: ghostRef, className: "bpc-ghosts" }),
            版本所在节点 ? h(版本叠, { key: 版本开.id, 卡: 版本开.卡, 号: 版本开.号, 名字: 版本所在节点.名字,
              节点: 版本所在节点, 画节点: mirrorRef.current.预览节点,
              收起Ref: 版本收起Ref,
              读版本: () => latest.current.读版本(版本开.号),
              切: (第几版, 会话, 会话们) => latest.current.切版本(版本开.id, 版本开.号, 第几版, 会话, 会话们),
              // 重置不改描述、不改写给它的话（11-25 用户：「点击直接变成新的节点」）。
              重置: 会话们 => latest.current.重置版本(版本开.id, 版本开.号, 会话们),
              打开对话: 版 => latest.current.打开版本对话(版本开, 版),
              关: 打开 => {
                if (!打开 && latest.current.tree?.project === 版本开.项目) 移镜(版本开.原镜, true, false);
                set版本开(开 => 开 === 版本开 ? null : 开);
              }, 提示: 字 => 轻提示(字) }) : null))),
        // 图纸与看板共用项目工具条，切换按钮跟在 LIVE 前面。
        h("div", { ref: chromeRef, className: "bpc-top", hidden: !!连线稿 || (!工具栏 && !回收项目 && !独立入口) },
          h("div", { className: "bpc-project-overlay", "data-view-only": !工具栏 ? "" : undefined },
            放映皮肤 && 画布 ? h(BlueprintCinemaOverview, { key: project, React, tree: 显示树,
              title: projectName || '', focus: 放映专注, onFocus: set放映专注,
              onLocate: ids => latest.current.locateStatus(ids), onOpen: id => latest.current.选节点(id),
              }) : null,
            h("div", { className: "bpc-command-strip" },
              独立入口 ? h("button", { type: "button", className: "bpc-independent-add",
                onClick: () => 加在?.独立 ? set加在(null) : latest.current.开加号(null, { 独立: true }), "aria-expanded": !!加在?.独立 },
                h("span", { "aria-hidden": true }, "+"), 译("新建独立节点")) : null,
              h("div", { ref: projectToolbarRef, className: "bpc-command-strip-core" }),
              来源项目 ? h(保存图纸入口, { key: 来源项目, React, 项目: 来源项目, 项目名: projectName,
                保存: latest.current.首页管理模板, 打开旧稿: onOpenMasterDraft, 提示: 轻提示 }) : null,
              h("div", { className: "bpc-command-tail" },
                来源图纸 ? h("button", { type:"button", className:"bpc-direction",
                  title:译("查看创建项目时的图纸 · {name}", { name:来源图纸.name }),
                  onClick:() => window.dispatchEvent(new CustomEvent('blueprint-asset-history', { detail:{ kind:'blueprint',
                    name:来源图纸.name, id:来源图纸.id, key:来源图纸.key, sourceProject:true } })) },
                  h("svg", { viewBox:"0 0 16 16", "aria-hidden":true, fill:"none", stroke:"currentColor", strokeWidth:1.2 },
                    h("path", { d:"M2 2h9v3M5 5h9v9H5zM2 2v9h3M7 8h5M7 11h3" })),
                  h("span", null, 译("来源图纸"))) : null,
                工具栏 || (模板预览 && 独立入口) ? h("button", { type: "button", className: "bpc-direction", onClick: 切方向, "aria-pressed": 方向 === '横',
                  title: 方向 === '横' ? 译("现在从左往右排，点一下改成从上往下") : 译("现在从上往下排，点一下改成从左往右"),
                  "aria-label": 方向 === '横' ? 译("改成从上往下排") : 译("改成从左往右排") },
                  h("svg", { viewBox: "0 0 16 16", "aria-hidden": true, fill: "none", stroke: "currentColor", strokeWidth: 1.2 }, 方向 === '横'
                    ? h("path", { d: "M1.5 6.5h4v3h-4zM10.5 2.5h4v3h-4zM10.5 10.5h4v3h-4zM5.5 8H8V4h2.5M8 8v4h2.5" })
                    : h("path", { d: "M6 1.5h4v3H6zM1.5 11.5h4v3h-4zM10.5 11.5h4v3h-4zM8 4.5V8H3.5v3.5M8 8h4.5v3.5" })),
                  h("span", null, 方向 === '横' ? 译("横排") : 译("竖排"))) : null,
                回收项目 ? h(节点回收站, { key: 回收项目, React, 图上编号: nodes.map(节点 => 节点.node_id).join('|'),
                  读: signal => 平台读({ 项目: 回收项目, 节点回收站: '1' }, signal), 提交: 提交回收操作 }) : null,
                工具栏 ? h(BlueprintRunningIndicator, { React, nodes: 显示树?.nodes, open: node => latest.current.选节点?.(node.node_id), stop: node => latest.current.operate(node.号, 'stop'),
                  busy: node => pendingOperations.current.has(latest.current.tree?.project + '|' + node.号) }) : null)),
            // 收件箱（段二 2.6；11-23 起贴在第一个节点的卡下面，见上面的 收件坞）：图上没有节点不显示，一件都没有也不画。
            收件坞 && 传送门 ? 传送门(h(收件箱, { 组: 收件组, 关闭提醒, 正在关闭: 行 => pendingOperations.current.has(关闭提醒键(行)),
              开节点: 编号 => latest.current.收件开节点(编号), 开方案: 号 => latest.current.收件开方案(号) }), 收件坞) : null,
            工具栏 && 工程状态.size ? h("div", { className: "bpc-engineering-deck" },
              h("div", { className: "bpc-engineering-deck-head" },
                h("span", null, 译("{n} 个图纸节点", { n: 工程项.length })),
                h("button", { type: "button", onClick: 工程看全 }, 译("查看全图")),
                h("button", { type: "button", ref: 工程索引钮Ref, "aria-expanded": 工程索引开,
                  onClick: () => 工程索引开 ? 关闭工程索引() : set工程索引开(true) }, 译("节点索引"))),
              h("div", { className: "bpc-engineering-status", role: "group", "aria-label": 译("全局节点") }, 工程标签.map(([state, label]) => {
                const ids = 工程状态.get(state);
                return ids?.length ? h("button", { key: state, type: "button", "data-state": state, "aria-pressed": 工程焦态 === state,
                  style: { "--engineering-state": `var(--st-${state}-rail)` }, onClick: () => {
                    if (工程焦态 === state) { 工程看全(); return; }
                    set工程筛选(state);
                    latest.current.locateStatus(ids);
                  } }, h("span", null, label), h("b", null, ids.length)) : null;
              }))) : null)),
        !连线稿 && 工程图 && 工程索引开 ? h(工程节点索引, { panelRef: 工程索引Ref, items: 工程结果, query: 工程搜索,
          states: Object.fromEntries(工程标签), onQuery: set工程搜索, onClose: 关闭工程索引,
          onLocate: 从工程索引定位 }) : null,
        加在 ? h('svg', { ref: 线Ref, className: 'bpc-add-wire', 'aria-hidden': true },
          h('path', { className: 'is-origin-stub', d: '' }),
          h('path', { className: 'is-rest', d: '' }), h('path', { className: 'is-on', d: '', pathLength: 1 }), h('path', { className: 'is-link', d: '', pathLength: 1 }),
          h('circle', { className: 'is-fork', r: 3 }), h('circle', { className: 'is-in', r: 3 }),
          h('g', { className: 'is-origin-anchor', visibility: 'hidden' },
            h('rect', { width: 18, height: 18 }), h('path', { d: 'M5 9 H13 M9 5 V13' }))) : null,
        h(加节点面板, { 面板Ref: 加面板Ref, 项目路径: projectPath || '', 目标: 加在 && { ...加在,
          前加范围: 加在.前加目标 && 前加范围?.(加在.前加目标), 母数: 加在.上一层 ? 组位.组员(加在.上一层).length : 0,
          模板预览: !!模板预览, 节点们: 显示树?.nodes || [] }, 改了: 字 => {
            const 目标 = latest.current.加在;
            if (试排目标(目标) == null) return;
            set新卡字(旧 => 旧?.目标 === 目标 && 旧.字.类型 === 字.类型 && 旧.字.大师 === 字.大师
              && 旧.字.名字 === 字.名字 && 旧.字.号 === 字.号 ? 旧 : { 目标, 字 });
          },
          // dsh 节点自己的模型（12-04）：面板每次打开现读一次 dsh 的模型目录（刚在设置里接了 GLM、Kimi 也看得到）；「跟项目」那一行写项目现在用的。
          读模型目录: () => rpc('llm.models', {}), 项目模型: data.tree?.模型, 节点标志: 节点标志Of,
          提交: (要, 目标) => latest.current.交面板(要, 目标), 关: () => set加在(null), 打开Agent管理, 新建自定义节点, 打开专家商店,
          重摆面板: () => latest.current.安排摆面板(),
          新增: 加在?.方案 ? () => latest.current.开方案加(加在.方案.号) : null,
          建好: (果, 要) => {
            const 插入目标 = 要?.插在前面;
            const 原镜 = 果?.原镜 ?? latest.current.开前镜;
            const 原缩放 = 果?.从首页 || 插入目标 ? undefined : latest.current.开前镜?.z;
            const 范围 = 插入目标 && 前加范围?.(加在?.前加目标 || 插入目标);
            const 编号们 = 果 ? [String(果.编号 ?? 果), ...(范围 ? [...范围.母们, ...范围.子们] : [])] : [];
            if (果?.项目 && 果.编号) {
              const { 项目, 请求, 从首页 } = 果;
              const 打开节点 = ['加节点', '新建并行节点', '添加前置节点'].includes(要?.动作);
              set新节点待定位({ 项目, 编号们, 请求, 原缩放, 从首页, 原镜, 打开节点 });
            }
            else if (果) requestAnimationFrame(() => latest.current.locateStatus(编号们, 原缩放, undefined, 原镜));
            if (果?.继承了 === false) 轻提示(译('上一层还没有可继承的对话，开的是干净的'));
          } }),
        轻话 ? h('p', { className: 'bpc-soft-note', role: 'status', key: 轻话.次 }, 轻话.字) : null,
        // 编辑模板或预览空模板时，图中只摆首节点入口。它跟着图纸移动，为面板腾出空间。
        空图 && (templateDraft || blankPage) ? h('div', { className: 'bpc-home', 'data-adding': 加在 && !加在.方案 ? '' : undefined },
          h('div', { className: 'bpc-home-body', style: { left: 左让 + 'px', right: 留白.canvasRight + 'px' } },
            h(首节点入口, { 开着: !!加在 && !加在.方案, 开面板: () => latest.current.开加号(null) }))) : null,
        // 首页和还没有节点的项目都用首节点入口，建好第一个节点后收起。
        // 在项目里、左窗收成左上角的 B 方块时（左边贴着图纸那一角），主页左边那条往下让开它。
        空图 && !templateDraft && !blankPage ? h(空图首页, { 语言, 让方标: !!projectPath && !leftOpen && leftSide !== "r" && leftAtTop, 蓝图们: homeProjects || [], 项目就绪: homeProjectsReady, 模板们: 首页模板们, 开蓝图: onOpenProject, 星标: onToggleStar, 删蓝图: onTrashProject, 改蓝图: onEditProject,
          打开环境: onOpenEnvironment, 入口忙: entryBusy, 路径: projectPath || '', 用模板, 读树: latest.current.首页读树, 项目源: 首页项目源,
          编模板: onTemplateDraft, 删模板, 模板星们, 星模板, 商店页: 固定首页 && !!onBlankPage,
          商店开: 固定首页 ? 资源页 : '', 资源内容,
          开项目库: (触发, 只看星标) => 开资源('项目库', 触发, { 只看星标 }),
          开面板: () => latest.current.开加号(null), 开着: !资源页 && !!加在 && !加在.方案,
          左: 左让, 右: 留白.canvasRight }) : null,
        !固定首页 && 资源内容 ? h('div', { className: 'bpc-resource-project' }, 资源内容) : null,
        常驻画廊,
        菜单卡 ? h(节点菜单, { React, 位置: 右键, 节点: 菜单卡, 方向, 留白, 执行: 菜单操作, 关闭: () => set右键(null),
          组们: 节点菜单分组(菜单卡, { 模板: !!模板预览, 有信息: !!(onNodeDocument || onOpenNodeTab), 来源版本,
            极简: 极简皮肤, 忙: pendingOperations.current.has(显示树.project + '|' + 菜单卡.号),
            可退出: 可退出并行(菜单卡, 显示树, 组位),
            已调位: !!latest.current.排布果?.记录?.卡们[菜单卡.node_id]?.手调,
            后续: 后面几个.get(右键.id) || 0, 收着: 已收起(右键.id) }) }) : null,
        编辑卡 ? h(节点编辑面板, { key: 待编辑.id, 动作: 待编辑.动作, 源: 编辑卡,
          选项: 待编辑.动作 === '接入' && 显示树.nodes.filter(n => !n.灰 && !n.队员 && n.待删 == null && n.树根 !== 待编辑.id),
          提交: 值 => latest.current.平台(待编辑.动作 === '改名' ? { 动作: '改节点', 编号: 编辑卡.号, 名字: 值 }
            : { 动作: '接入独立节点', 编号: 编辑卡.号, 上一层: 值 }),
          关闭: () => set待编辑(null) }) : null,
        画布 || 能整理画布 ? h("div", { className: "bpc-tools", "aria-label": 译("画布控制") },
            h("button", { type: "button", onClick: () => 缩放(1.15, undefined, undefined, true), "aria-label": 译("放大"), title: 译("放大") }, "＋"),
            h("span", { ref: zoomRef, className: "bpc-zoom" }, Math.round(cam.current.z * 100) + "%"),
            h("button", { type: "button", onClick: () => 缩放(1 / 1.15, undefined, undefined, true), "aria-label": 译("缩小"), title: 译("缩小") }, "−"),
            !连线稿 && 能整理画布 ? h('button', { type: 'button', className: 'bpc-arrange',
              title: 译('整理画布'), 'aria-label': 译('整理画布'), onClick: 整理画布, disabled: 整理中 || !!加在, 'aria-busy': 整理中 },
              h('svg', { viewBox: '0 0 20 20', 'aria-hidden': true },
                h('path', { d: 'M7 2h6v5H7z M1.5 13h6v5h-6z M12.5 13h6v5h-6z M10 7v3 M4.5 13v-3h11v3' }))) : null) : null,
        message ? h("div", { className: "bpc-message", role: "status" }, message) : null,
        notice ? h('div', { className: 'bpc-operation-message', role: 'status' }, notice,
          模板预览 && 模板设置入口 ? h('button', { type: 'button', className: 'bpc-operation-settings', onClick: () => setAddNodeTab?.(模板设置入口) },
            模板设置入口 === 'agents' ? 译('打开 Agent 选择') : 译('打开 API 设置')) : null,
          h('button', { type: 'button', onClick: () => setNotice(''), 'aria-label': 译('收起操作提示') }, '×')) : null);
    }
    /* 图上常驻的"在整理记忆""在整理现状"小标 11-18 随 dreaming、后端 Briefing 一起撤了。 */
    function CanvasRoot({ leftOpen, leftWidth, leftSide, leftAtTop, onSelectNode, onNodeDocument, onOpenNodeTab, onProjectChange, hideWorkbenchToolbar, projectName, projectPath, onNeedProject, onGalleryChange, homeProjects, homeProjectsReady, onOpenProject, onOpenEnvironment, entryBusy, onToggleStar, onTrashProject, onEditProject, onManageProjects, templateDraft, onTemplateDraft, onOpenMasterDraft, blankPage, onBlankPage, setAddNodeTab, onTemplateDraftChanged, 渲染节点资源, renderSlot }) {
      return renderSlot("main.blueprint", { leftOpen, leftWidth, leftSide, leftAtTop, onSelectNode, onNodeDocument, onOpenNodeTab, onProjectChange, hideWorkbenchToolbar, projectName, projectPath, onNeedProject, onGalleryChange, homeProjects, homeProjectsReady, onOpenProject, onOpenEnvironment, entryBusy, onToggleStar, onTrashProject, onEditProject, onManageProjects, templateDraft, onTemplateDraft, onOpenMasterDraft, blankPage, onBlankPage, setAddNodeTab, onTemplateDraftChanged, 渲染节点资源 });
    }
    const inject = ["slots", "uiWorkspace"];
    function apply(ctx) {
      ctx.effect(() => ctx.reflect.provide('blueprintQuestions', questionSource), 'blueprint-canvas: questions');
      ctx.effect(() => () => {
        stream?.close(); stream = undefined; questionProjection.dispose();
        for (const timer of refreshTimers.values()) clearTimeout(timer);
        refreshTimers.clear(); projects.clear(); listeners.clear(); runningVersions.clear(); 首页模板目录.清空();
      }, "blueprint-canvas: stream");
      ctx.effect(() => ctx.slots.inject("main", function* () {
        yield ctx.slots.register({ name: "main", key: "blueprint", children: {
          "main.blueprint": { kind: "single", scope: "root" }
        } }, CanvasRoot);
        yield ctx.slots.register({ name: "main.blueprint", inject: () => ({
          navigate: id => ctx.uiWorkspace.openSession(id)
        }) }, Canvas);
      }), "blueprint-canvas: main panel");
    }
    return { apply, inject, name: "@blueprint/canvas" };
  }
});
