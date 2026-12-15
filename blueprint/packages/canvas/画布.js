window.__ModuleLoader__.load({
  id: "@blueprint/canvas",
  factory: (require) => {
    const React = require("react");
    const 传送门 = (() => { try { return require("react-dom")?.createPortal || null; } catch { return null; } })();
    const h = React.createElement;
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
      const controls = [...strip.querySelectorAll('.nkz,.bpc-command-tail')]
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
    const 节点标志Of = 类型 => 节点标志们.get(类型 === '专家' ? '普通' : 类型);
    /* 项目（自由蓝图 11-22）：一张蓝图就是一个文件夹，新项目一个节点都没有、也没有会话，所以项目拿文件夹路径认（layout 传 `projectPath`）。
       `projects` 按路径存：{ tree（`台树` 折好的）, treeVersion, running（会话 → 此刻在不在跑）, cwd, loading, error }。 */
    const projects = new Map(), loads = new Map(), listeners = new Set();
    const refreshTimers = new Map();
    const runningVersions = new Map();
    let runningClock = 0, treeClock = 0;
    let stream;
    const 树Of = data => data?.lineage?.tree || data?.tree || (data?.节点们 || data?.根们 ? data : null);
    const questionProjection = 创建问题投影();
    const questionSource = { getSnapshot: questionProjection.getSnapshot,
      subscribe(listener) { const off = questionProjection.subscribe(listener); connect(); return off; } };
    const publish = () => { for (const listener of listeners) listener(); };
    /** SSE 帧、旧的会话号认回到哪个项目：路径对得上，或者树上有这个会话。 */
    const 项目Of = 键 => 键 && (projects.has(键) ? 键 : [...projects].find(([, p]) => p.tree?.nodes?.some(n => n.会话 === 键))?.[0]);
    function remember(data, key, version) {
      const receivedTree = 树Of(data);
      if (!receivedTree) throw new Error(译("项目图纸形状不合：缺少 根们 或 节点们"));
      const previous = projects.get(key);
      // 读取期间收到过更新的实时树，就保留那份，避免旧 HTTP 响应把状态倒退。
      const keepTree = (previous?.treeVersion || 0) > version.tree;
      const tree = keepTree ? previous.tree : 台树({ ...receivedTree, project: key });
      projects.set(key, { tree, treeVersion: Math.max(previous?.treeVersion || 0, version.tree), running: previous?.running || {},
        cwd: key, loading: false, error: "" });
      while (projects.size > 16) projects.delete(projects.keys().next().value);
      publish();
      return projects.get(key);
    }
    async function loadProject(key, force = false) {
      if (!key) return null;
      if (!force && projects.has(key)) return projects.get(key);
      if (loads.has(key)) return loads.get(key);
      const version = { tree: ++treeClock };
      const pending = history(key, undefined, force).then(data => remember(data, key, version))
        .finally(() => { if (loads.get(key) === pending) loads.delete(key); });
      loads.set(key, pending);
      return pending;
    }
    function connect() {
      if (stream) return;
      // 全项目广播；不因看图提升冷会话为活会话。
      stream = new EventSource("/studio/api/stream", { withCredentials: true });
      // 重连以后每个看着的项目重读一次树（断线期间的变化不丢）。
      stream.onopen = () => { for (const key of projects.keys()) void loadProject(key, true).catch(() => {}); };
      stream.onmessage = event => {
        try {
          const frame = JSON.parse(event.data);
          questionProjection.accept(frame);
          const key = 项目Of(frame.项目) || 项目Of(frame.root);
          if (frame.type === "blueprint.tree" && key) {
            const tree = 树Of(frame);
            if (!tree) throw new Error(译("项目实时图纸形状不合"));
            projects.set(key, { ...projects.get(key), tree: 台树({ ...tree, project: key }), treeVersion: ++treeClock, loading: false, error: "" });
            publish();
          } else if (frame.type === 'blueprint.busy' && typeof frame.busy === 'boolean') {
            runningVersions.set(frame.session, ++runningClock);
            for (const [root, previous] of projects) {
              if (previous.tree?.nodes?.some(node => node.会话 === frame.session)) {
                projects.set(root, { ...previous, running: { ...previous.running, [frame.session]: frame.busy } });
              }
            }
            publish();
          } else if (frame.type === "blueprint.roster_changed" && key) {
            clearTimeout(refreshTimers.get(key));
            refreshTimers.set(key, setTimeout(() => {
              refreshTimers.delete(key);
              void loadProject(key, true).catch(error => {
                projects.set(key, { ...projects.get(key), error: error.message }); publish();
              });
            }, 250));
          } else if (frame.type === "blueprint.tree_error" && key) {
            projects.set(key, { ...projects.get(key), error: frame.message }); publish();
            // 后台重载那一刻算树失败（inactive context）：一秒后再读一次，读到就把错撤了。
            if (/inactive context/.test(String(frame.message || ''))) setTimeout(() => { void loadProject(key, true).catch(() => {}); }, 1000);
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
    // 竖排加节点时的虚线卡：借分工方案灰卡，号 '新' 的假方案（不会和后台的方案号撞：后台的方案号是数字）。
    const 虚案 = '新', 虚卡号 = `方案:${虚案}:新`;
    /* 11-23 晚用户在磁块版上圈掉虚线卡：「就不要这个部分了」——几种节点已经是一列真的节点卡，新节点的位置不再先画一张虚线卡；
       线直接从点开的那个加号出来、分进每一张卡。虚线卡那一套先关着（改回 true 就回来）。 */
    const 用虚卡 = false;
    /** 一排末尾那个「同一层再加一个」的加号（11-24）的选择器：面板认它当锚。 */
    const 层加锚 = 上一层 => `.bpc-sib-add[data-parent="${CSS.escape(String(上一层))}"]`;
    const 能动 = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const 线样 = el => el.classList.contains("o-gone") ? ["#A8ADAE", 1, ""] : el.classList.contains("o-idle") ? ["var(--edge-plan)", 1.25, "4 4"]
      : el.classList.contains("o-dead") ? ["var(--edge-dead)", 1, ""] : ["var(--edge-live)", 1.5, ""];

    const 取柔和皮肤 = () => document.documentElement.hasAttribute('data-blueprint-editorial-paper') ? 'paper'
      : document.documentElement.hasAttribute('data-blueprint-soft-workbench') ? 'soft' : '';
    const 订柔和皮肤 = listener => {
      window.addEventListener('blueprint-soft-workbench', listener);
      return () => window.removeEventListener('blueprint-soft-workbench', listener);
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
    function Canvas({ leftOpen = true, leftWidth = 520, leftSide = "l", leftAtTop = true, useSessions, navigate, onSelectNode, onNodeDocument, onOpenNodeTab, onProjectChange, hideWorkbenchToolbar, projectName, projectPath, onNeedProject, homeProjects, onOpenProject, onToggleStar, onTrashProject, onEditProject, templateDraft, onTemplateDraft, blankPage, onBlankPage, setAddNodeTab }) {
      const view = 'canvas';
      const 固定首页 = !projectPath && !templateDraft && !blankPage;
      const sessionId = useSessions(state => Object.values(state.byId).find(row => (row.retainedBy?.mainView || 0) > 0)?.id);
      const 图纸键 = projectPath || '';
      const [读取状态, set读取状态] = React.useState(null);
      const data = React.useMemo(() => 读取状态?.key === 图纸键 ? 读取状态.data
        : projects.get(图纸键) || { tree: null, loading: !!图纸键, error: '' }, [读取状态, 图纸键]);
      const [notice, setNotice] = React.useState('');
      const 语言 = use界面语言(React);
      const [operationVersion, redrawOperations] = React.useReducer(value => value + 1, 0);
      const pendingOperations = React.useRef(new Set());
      // 加节点面板（右边）：{ 上一层, 名字, 次 }；null＝关着。
      const [加节点目标, set加在] = React.useState(null);
      const 加在 = 加节点目标?.图纸键 === 图纸键 ? 加节点目标 : null;
      const [新节点待定位, set新节点待定位] = React.useState(null);
      // 版本叠（段三 2.4，11-24 样稿乙）：开着的那一摞 { id, 号, 名字, 描述, 卡: { x, y, w, h } }。
      const [版本开, set版本开] = React.useState(null);
      const 版本收起Ref = React.useRef(null);
      // 画布底部一行轻提示，几秒后自己消失（11-23：继承上下文没接上时用）。
      const [轻话, set轻话] = React.useState(null), 轻话时 = React.useRef(0);
      const 轻提示 = 字 => { clearTimeout(轻话时.current); set轻话(前 => ({ 字, 次: (前?.次 || 0) + 1 })); 轻话时.current = setTimeout(() => set轻话(null), 4200); };
      const viewportRef = React.useRef(null);
      const sceneRef = React.useRef(null), panRef = React.useRef(null);
      const zoomRef = React.useRef(null);
      const stageRef = React.useRef(null);
      const chromeRef = React.useRef(null), projectToolbarRef = React.useRef(null);
      const wiresRef = React.useRef(null);
      const motionRef = React.useRef(null), ghostRef = React.useRef(null);
      const 镜动 = React.useRef(0), 线动 = React.useRef(0);
      const 入场动效 = React.useRef(null);
      const 自动取景Ref = React.useRef(null);
      // 横排还是竖排（用户 11-22 晚：「增加一个排列顺序的按钮，可以切换横向排列还是纵向排列」）：工具条上一个钮切，记在这台电脑上。
      const [方向, set方向] = React.useState(读图纸方向);
      const 生长动效 = () => 入场动效.current ||= 创建图纸入场动效({ enabled: 能动 });
      React.useEffect(() => () => {
        入场动效.current?.finish();
        自动取景Ref.current?.dispose();
        cancelAnimationFrame(镜动.current); cancelAnimationFrame(线动.current);
      }, []);
      const 放映皮肤 = React.useSyncExternalStore(订放映皮肤, 取放映皮肤);
      const [放映专注, set放映专注] = React.useState(true);
      const 柔和皮肤 = React.useSyncExternalStore(订柔和皮肤, 取柔和皮肤);
      const 工程皮肤 = React.useSyncExternalStore(订工程皮肤, 取工程皮肤);
      const 工程索引Ref = React.useRef(null), 工程索引钮Ref = React.useRef(null);
      const [工程筛选, set工程筛选] = React.useState(null);
      const [工程索引开, set工程索引开] = React.useState(false);
      const [工程搜索, set工程搜索] = React.useState('');
      // 状态只照后台给的那个字（段二 2.7），不拿 dsh 的在跑不在跑去猜。
      // 主页点模板先只画预览（12-02，模板预览.js）：只在空白页、没有项目时画；回首页、进项目就没了。
      const [模板预览, set模板预览] = React.useState(null);
      React.useEffect(() => { if (!blankPage || projectPath) set模板预览(null); }, [blankPage, projectPath]);
      const 显示树 = React.useMemo(() => 模板预览 ? 台树(预览树Of(模板预览)) : data.tree ? 台树(data.tree) : null, [模板预览, data.tree]);
      /* 加节点先摆一张虚线卡（11-23 用户挑了竖排样稿乙，又说「横排也一样，统一」）：新节点会落在哪，图上就先在那里多画一张——借分工方案灰卡那一套
         （号 '新' 的一份假方案，只进画图用的树，不进收件箱、不出方案条），名字、类型跟着面板里填的变。 */
      const [新卡字, set新卡字] = React.useState({ 类型: '普通', 大师: '', 名字: '' });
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
      const 画虚卡 = 用虚卡 && !!(加在 && !加在.方案);
      // 收起（11-28 用户：「在所有节点的这个位置，变成一个压缩和展开的按钮，点一下可以隐藏所有子节点，包括子节点的子节点」）：
      // 收起的卡后面整棵不画；记在这台电脑上，按项目分开。
      const 收起项目 = data.tree?.project || '';
      const [收起们, set收起们] = React.useState(() => 读收起(收起项目));
      React.useEffect(() => { set收起们(读收起(收起项目)); }, [收起项目]);
      const 切收起 = 号 => set收起们(前 => { const 新 = new Set(前); if (新.has(号)) 新.delete(号); else 新.add(号); 记收起(收起项目, 新); return 新; });
      const 画树 = React.useMemo(() => {
        if (!显示树) return 显示树;
        let 树 = 显示树;
        if (画虚卡) {
          const 案 = { 号: 虚案, 提的: 加在.上一层, 节点们: [{ 键: '新', 类型: 新卡字.类型 || '普通', 大师: 新卡字.大师 || '', 名字: 新卡字.名字 || 译('新节点'), 描述: '' }] };
          树 = 台树({ ...显示树, 方案们: [...(显示树.方案们 || []), 案] });
        }
        return 收起树(树, 收起们);
      }, [显示树, 画虚卡, 加在?.上一层, 新卡字, 收起们]);
      // 每张卡后面一共有几个（连后面的后面），收起钮照它画；照整棵算，收起了也知道藏着几个。
      const 后面几个 = React.useMemo(() => 后面几个Of(显示树?.nodes || []), [显示树]);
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
      const latest = React.useRef({ navigate, onSelectNode, onNodeDocument, view, tree: data.tree });
      Object.assign(latest.current, { 切收起, 后面几个, 收起们 });
      latest.current = { ...latest.current, sessionId, navigate, onSelectNode, onNodeDocument, onOpenNodeTab, view, tree: 显示树, running: data.running, 项目名: projectName || '', 加在, 方向, 总管号,
        模板预览, set模板预览, onBlankPage };
      // 加节点面板要的：哪几家外部 agent 开着、有哪些大师（GET platform?加节点=1）。
      latest.current.加节点选项 ||= async () => {
        // 画布的树可能还没加载，或暂时仍是上一张。用界面已选定的蓝图路径查开关。
        const query = new URLSearchParams({ 项目: latest.current.projectPath || '', 加节点: "1" });
        const response = await fetch("/studio/api/platform?" + query, { credentials: "same-origin", cache: "no-store" });
        const data = await response.json().catch(() => null);
        return data?.ok ? data.value : null;
      };
      // 主页（11-23）：左边的模板卡要模板们（和加节点要的同一个接口）；空白蓝图露出来的时候读一次。
      const [首页模板们, set首页模板们] = React.useState([]), [模板们版, set模板们版] = React.useState(0);
      /** 主页模板卡上的删除（11-24）：模板所有项目共用，不带项目发；删完重读一次模板们。 */
      latest.current.首页删模板 ||= async 名 => {
        const response = await fetch("/studio/api/platform", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ 动作: '删模板', 名 }) });
        const data = await response.json().catch(() => null);
        if (!data?.ok) throw new Error(data?.message || 译("没办成"));
        set模板们版(v => v + 1);
      };
      latest.current.首页模板们 = 首页模板们;
      const 是空图 = !data.loading && !data.error && !(显示树?.nodes?.length);
      React.useEffect(() => {
        if (!是空图) return;
        let 活 = true;
        latest.current.加节点选项().then(值 => { if (活) set首页模板们(值?.模板们 || []); }).catch(() => {});
        return () => { 活 = false; };
      }, [是空图, projectPath, 模板们版]);
      // 平台操作可能在 layout 切进新项目之前完成，暂存刚建的文件夹。
      React.useEffect(() => { latest.current.刚建 = null; latest.current.首页待建项目 = null; }, [projectPath]);
      latest.current.projectPath = projectPath;
      latest.current.要项目 = onNeedProject;
      /** 主页点模板（11-23 用户：「默认新建一个项目，然后把对应的结构都放上去，都不开启」）：不管眼下停在哪张空白蓝图上，都先新建一个项目、进去，
          再照模板整棵开出来（后台 用模板 建的节点本来就都不开工）；请求带着新项目的文件夹发，不靠图纸那边的 props 跟上。出错报在图上。 */
      // 12-02 用户：「点开模板，一个对话都没启动，那么就不默认新建项目」——改成只进空白页、画预览（模板预览.js）；第一次开始、说话时才建项目（下面 预览成真）。
      latest.current.首页用模板 = async 名 => {
        const 模 = (latest.current.首页模板们 || []).find(x => x.名 === 名);
        if (!模) throw new Error(译('没有这个模板'));
        latest.current.onBlankPage?.();
        latest.current.set模板预览(开预览(模));
      };
      /** 预览上要真干活了：请 layout 建项目，照预览（改过的）整棵建出来，补上预览里选的项目模型、外部模型；回 { 根, 键们: 键 → 编号 }。 */
      // 「全部开始」会同时开好几个：只建一次，同时来的等同一次（latest.current.预览成真中）。
      latest.current.预览成真 ||= () => latest.current.预览成真中 ||= (async () => {
        const 预 = latest.current.模板预览;
        latest.current.刚建 = null;
        const 根 = latest.current.刚建 = await latest.current.要项目?.();
        if (!根) throw new Error(译('还没有项目'));
        const 值 = await latest.current.平台({ 项目: 根, 动作: '用模板', 名: 预.名, 节点们: 预览交出(预) });
        const 键们 = 值?.键们 || {};
        for (const x of 预.节点们) if (x.外部模型 && 键们[x.键]) await latest.current.平台({ 项目: 根, 动作: '设外部模型', 编号: 键们[x.键], 外部模型: x.外部模型 }).catch(() => {});
        if (预.模型?.provider && 预.模型?.model) await latest.current.平台({ 项目: 根, 动作: '设模型', ...预.模型 }).catch(() => {});
        latest.current.模板预览 = null; latest.current.set模板预览(null);
        return { 根, 键们 };
      })().finally(() => { latest.current.预览成真中 = null; });
      /** 主页卡上长灰树：读那张蓝图的树，折成 [{ 键, 名字, 类型, 大师, 接在 }]（灰的方案节点不算）。 */
      latest.current.首页读树 ||= async path => {
        const 树 = 树Of(await history(path));
        // 方案里待改的卡照现在的样子（改前）长，不长改完的。
        return (树 ? 台树(树).nodes : []).filter(node => !node.灰).map(node => ({ ...node, ...node.改前 })).map(node => ({ 键: node.node_id, 名字: node.名字, 类型: node.类型, 大师: node.大师, 接在: node.上一层 || null }));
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
      latest.current.图纸规格 = { ...(工程皮肤 ? 工程台树规格 : 柔和皮肤 ? 柔和台树规格 : 台树规格), 方向 };
      latest.current.折线圆角 = 柔和皮肤 ? 7 : 0;
      /** 一个节点在左窗里是哪一份：编号、名字、它的会话（还没开始过的没有会话）。 */
      // 队员（11-27，节点自己开的子 agent）带上 `队员`：左窗认它（节点信息照图上的拼、对话最前面不放信息卡）。
      // Codex、Claude Code（节点和它们自己开的队员，11-27）没有 dsh 会话：带上 `外部`，左窗换成它的对话页；队员的「会话」是 Codex 的 thread／Claude 的 task，不是 dsh 的。
      const 节点文档 = (node, root = latest.current.tree?.project) => { const 名 = 外部名Of(node), Agent = Agent按类型[node.类型];
        return { root, path: null, title: `${node.号} ${node.名字 || ''}`.trim(), id: node.号,
          session: 名 ? null : node.会话 || null, nodeSession: 名 ? null : node.会话 || null, ...(node.队员 ? { 队员: true } : {}),
          ...(名 ? { 类型: node.类型, 外部: { 执行者: 名, 短名: Agent.短名, model: node.外部当前模型?.model || '',
            effort: node.外部当前模型?.effort || '', ...(Agent.驱动 === 'ACP' ? { ACP: Agent.key } : {}) } } : {}) }; };
      const 外部名Of = node => Agent按类型[node.类型]?.名 || '';
      /** 点卡时按需开会话，等用户开口或点开始。 */
      const 打开节点 = async (node, { id, root, 仍想打开 }) => {
        if (!仍想打开()) return;
        const 外部 = 外部名Of(node);
        let 会话 = node.会话 || null;
        if (!外部 && !会话) {
          try {
            const 值 = await latest.current.平台({ 动作: '开对话', 编号: node.号, ...(root ? { 项目: root } : {}) });
            会话 = 值?.会话 || 值?.结果?.会话 || null;
          } catch { /* 会话暂时打不开时，仍可选中节点。 */ }
        }
        if (!仍想打开()) return;
        const current = latest.current, doc = 节点文档({ ...node, 会话 }, root || undefined);
        // 外部节点没有 dsh 会话，选中框需要记住本项目的卡片。
        current.外部选中 = 外部 ? { id, 项目: doc.root || '', 会话时: current.sessionId ?? null } : null;
        mirrorRef.current?.select(doc.session || id);
        current.onSelectNode(doc);
        if (doc.session) current.navigate(doc.session);
      };
      /** 打开某一块的某个左窗页签（插槽、对话）。 */
      latest.current.openNodeTab = (id, tab) => {
        const current = latest.current, node = current.tree?.nodes.find(node => node.node_id === id || node.号 === id);
        if (!node || !current.onOpenNodeTab) return;
        current.打开节点请求 = Symbol();
        current.onOpenNodeTab(节点文档(node), tab);
        if (tab === "chat" && node.会话 && !外部名Of(node)) current.navigate(node.会话);
      };
      /** 加、改、挪、删、开始、暂停都发给平台入口（接口 2.5），带着项目文件夹。 */
      latest.current.平台 = async 要 => {
        // 模板预览上（12-02）：加、改、挪、删只改预览；开始、说话这些先建项目、照预览建好，再把编号换成真的接着做。
        if (!要.项目 && latest.current.模板预览) {
          const 果 = 预览做(latest.current.模板预览, 要);
          if (果) { latest.current.模板预览 = 果.预览; latest.current.set模板预览(果.预览); return 果.值; }
          const 成 = await latest.current.预览成真();
          要 = { ...要, 项目: 成.根, ...(要.编号 != null ? { 编号: 成.键们[String(要.编号)] ?? 要.编号 } : {}) };
        }
        let root = 要.项目 || latest.current.tree?.project || projectPath || latest.current.刚建;
        // 主页那张空白蓝图还没有项目（段二 2.5）：第一次建节点时请 layout 先建项目（POST /project），再在里面加节点。
        if (!root && (要.动作 === '加节点' || 要.动作 === '用模板') && onNeedProject) root = latest.current.刚建 = await onNeedProject();
        if (!root) throw new Error(译('还没有项目'));
        const response = await fetch("/studio/api/platform", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...要, 项目: root }) });
        const data = await response.json().catch(() => null);
        if (!data?.ok) throw new Error(data?.message || 译("没办成"));
        // 改了结构：马上重读一次图，不等后台那一路推送（11-21 用户：「我希望点击确定的那一刻……就已经在画布上」）。
        if (root && ["加节点", "导入外部会话", "外部对话分支", "新建对话分支", "用模板", "对节点说", "改节点", "挪节点", "删节点", "恢复节点", "开始", "暂停", "标记", "改方案", "确认方案", "撤方案", "回收件", "关闭收件提醒", "设模型"].includes(要.动作)) await loadProject(root, true).catch(() => {});
        return data.value;
      };
      /** 卡上的开始／暂停（一个钮）：节点没开过会话也能开始，宿主会开一个干净的会话。 */
      latest.current.operate = async (number, action) => {
        const root = latest.current.tree?.project, key = root + '|' + number;
        if ((!root && !latest.current.模板预览) || pendingOperations.current.has(key)) return;
        pendingOperations.current.add(key); redrawOperations(); setNotice('');
        try { await latest.current.平台({ 动作: action === 'stop' ? '暂停' : '开始', 编号: number }); }
        catch (error) { if (latest.current.tree?.project === root) setNotice(error.message || String(error)); }
        finally { pendingOperations.current.delete(key); redrawOperations(); }
      };
      /** 工具栏上的「全部暂停」：在跑的节点一个个暂停。 */
      latest.current.全部暂停 = async () => {
        const nodes = (latest.current.tree?.nodes || []).filter(node => node.状态 === '在做');
        if (!nodes.length) { setNotice(译('没有在跑的节点')); return; }
        await Promise.all(nodes.map(node => latest.current.operate(node.号, 'stop')));
      };
      /** 工具栏上的「全部启动」（11-23 用户：「全部开始的按钮怎么没了，给我加回来」）：没开始的、停了的节点一个个开始；
          在做的、等你的、等节点的、交了的、方案里还灰着的不动。 */
      latest.current.全部开始 = async () => {
        const nodes = (latest.current.tree?.nodes || []).filter(node => !node.灰 && (node.状态 === '没开始' || node.状态 === '停了'));
        if (!nodes.length) { setNotice(译('没有停着的节点')); return; }
        await Promise.all(nodes.map(node => latest.current.operate(node.号, 'start')));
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
        set版本开(前 => 前?.id === id ? null : { id, 号: node.号, 名字: node.名字 || '',
          卡: { x: parseFloat(砖?.style.left) || 0, y: parseFloat(砖?.style.top) || 0, w: 砖?.offsetWidth || 200, h: 砖?.offsetHeight || 96 } });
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
      /** 点加号：面板从这个加号延伸出来（11-22 晚用户：「点开默认是从➕延伸出来的一个界面，二者是连着的」），`锚` 记的是那个加号。
          上一层 null＝最上面一排新开一个；灰的（方案里的）卡下面的加号＝往方案里接一个在它后面。 */
      latest.current.开加号 = (上一层, { 同层 = false } = {}) => {
        const node = 上一层 == null ? null : latest.current.tree?.nodes.find(node => node.node_id === 上一层);
        if (node?.灰) { latest.current.开方案加(node.方案, node.键, node.名字); return; }
        // 同层＝从那一排末尾的加号点开的：一样接在 node 后面，面板从那个加号延伸出来、往同一排的方向走（和根那一排旁边的加号一样）。
        const 锚 = node ? (同层 ? 层加锚(node.node_id) : `.bpc-card-add[data-node="${CSS.escape(String(node.node_id))}"]`)
          : stageRef.current?.querySelector(':scope > .bpc-root-add') ? '.bpc-root-add' : '.bpc-empty-add > span';
        set加在(previous => ({ 图纸键, 上一层: node ? node.node_id : null, 名字: node?.名字 || '', 上一层类型: node?.类型 || '', 同层, 次: (previous?.次 || 0) + 1, 锚 }));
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
            关键信息 = 草稿?.完整 ?? 草稿?.描述 ?? '';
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
      /** 面板交上来：方案里的就改方案，不然就加节点。 */
      latest.current.交面板 = async (要, 目标) => {
        if (!目标?.方案) {
          // 模板预览只是改草稿，仍然只定位卡片。
          if (目标?.模板预览 || 要.动作 === '改节点') return latest.current.平台(要);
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
          const 果 = await latest.current.平台({ ...要, 项目 });
          const current = latest.current;
          if (current.打开节点请求 !== 请求 || current.sessionId !== 原会话) return null;
          if (新项目) {
            if (!stageRef.current || current.projectPath || !新项目.进入()) return null;
          } else if (current.projectPath !== 项目) return null;
          return { ...果, 项目, 请求, 从首页: !!新项目 };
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
      React.useEffect(() => { setNotice(''); }, [project]);
      const 切方向 = () => { const 新 = 方向 === '横' ? '竖' : '横'; 记图纸方向(新); set方向(新); 自动取景Ref.current?.manual(); requestAnimationFrame(() => 看全(latest.current.图纸范围)); };
      const nodes = data.tree?.nodes || [];
      const 工具栏 = !hideWorkbenchToolbar && nodes.length > 0;
      const 回收项目 = view === 'canvas' && !hideWorkbenchToolbar && !模板预览 ? project : '';
      latest.current.回收项目 = 回收项目;
      latest.current.showProjectToolbar = 工具栏;
      React.useEffect(() => { onProjectChange?.(data); }, [data, onProjectChange]);
      const 留白 = 视图留白({ leftOpen, leftWidth, leftSide });
      const 左让 = 留白.canvasLeft;

      // 打开的是哪个项目：layout 给的文件夹路径。读一次树，之后跟着全项目广播更新。
      React.useEffect(() => {
        let active = true;
        const key = 图纸键;
        const replace = data => { if (active) set读取状态({ key, data }); };
        const update = () => { const project = projects.get(key); if (project) replace(project); };
        listeners.add(update); connect();
        replace(projects.get(key) || { tree: null, loading: !!key, error: '' });
        if (key) void loadProject(key).then(replace).catch(error => {
          replace({ tree: null, loading: false, error: error.message });
        });
        return () => { active = false; listeners.delete(update); };
      }, [图纸键]);
      // 加节点面板换项目就收起；开着的时候，点开它的那个加号（根那一排旁边的）画成按下去的样子。
      React.useEffect(() => { set加在(null); set版本开(null); }, [project]);
      // 那个位置不在图上了（删了、换了项目）就收起版本叠。
      React.useEffect(() => { if (版本开 && !显示树?.nodes?.some(n => n.node_id === 版本开.id)) set版本开(null); }, [显示树, 版本开?.id]);
      React.useLayoutEffect(() => {
        stageRef.current?.querySelector(':scope > .bpc-root-add')?.classList.toggle('is-open', !!加在 && 加在.上一层 == null && !加在.方案 && !加在.换类型);
        for (const 钮 of stageRef.current?.querySelectorAll(':scope > .bpc-card-add') || []) {
          const node = latest.current.tree?.nodes.find(node => node.node_id === 钮.dataset.node);
          钮.classList.toggle('is-open', !!加在 && !加在.换类型 && !!node && (加在.方案 ? node.灰 && 加在.接在 === node.键 : 加在.上一层 === node.node_id && !加在.同层));
        }
        for (const 钮 of stageRef.current?.querySelectorAll(':scope > .bpc-sib-add') || [])
          钮.classList.toggle('is-open', !!加在 && !加在.方案 && 加在.锚 === 层加锚(钮.dataset.parent));
      }, [加在]);

      /* ── 镜头：图纸整张平移缩放（示意图的做法），网格跟着走 ── */
      const 摆 = () => {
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
        viewport.style.backgroundSize = `${大}px ${大}px,${大}px ${大}px,${小}px ${小}px,${小}px ${小}px`;
        viewport.style.backgroundPosition = 固定网格 ? '0px 0px' : `${px}px ${py}px`;
        // 柔和皮肤的点阵按比例淡出细点（柔和工作台.css）。
        const 比 = 格比.toFixed(3);
        if (viewport.dataset.z !== 比) { viewport.dataset.z = 比; viewport.style.setProperty('--bpc-z', 比); }
        if (zoomRef.current) zoomRef.current.textContent = Math.round(z * 100) + "%";
        // 点开加号时，首页内容随面板挪出空间，网格始终固定在窗口上。
        const 基 = latest.current.首页基, 首页层 = viewport.closest('.bpc')?.querySelector('.bpc-home');
        if (首页层) {
          const 移首页 = 基 ? `translate(${px - 基.x}px,${py - 基.y}px)` : '';
          if (首页层.style.transform !== 移首页) 首页层.style.transform = 移首页;
        }
        if (基 && !latest.current.加在 && Math.abs(x - 基.x) < 0.5 && Math.abs(y - 基.y) < 0.5) latest.current.首页基 = null;
        摆面板();
      };
      /* 加节点面板和点开它的加号之间用一根折线连起来（11-23 用户挑了连线样稿乙：「不是两个部分直连的形式，而是线连的形式」）：
         往下一层接一个（子节点）——线从加号顺着图纸往"下一层"的方向先走一段再拐进面板；同一排再加一个（平级）——线往"同一排"的方向直走进面板。
         竖排时子节点往下、平级往右；横排反过来。面板离开加号一段，线进面板左边、标题那一行的高度。大小不跟着图纸缩放。
         点开时按候选卡的宽度缩放起始节点，再把节点、加号、面板一起取景。之后拖图纸、缩放，面板跟着加号走。 */
      const 线距 = 64;
      /** 主干离卡那一列的距离：从新节点出来先到主干，主干竖着走、再横着分进每一张卡（11-23 用户：「连接点都换成直角线吧」）。 */
      const 分距 = 24;
      const 牵法 = (钉, 加在) => {
        const 竖 = (latest.current.方向 || '竖') === '竖';
        if (钉?.classList?.contains('bpc-card-add')) return 竖 ? '下' : '右';
        if (钉?.classList?.contains('bpc-root-add') || 钉?.classList?.contains('bpc-sib-add')) return 竖 ? '右' : '下';
        return '右';
      };
      /** 照加号的位置（相对 .bpc）算面板左上角，线都进面板左边的正中（11-23 用户在截图上圈的位置）：
          右＝加号右边隔一段、上下对着加号，线平着进；下＝面板放在起始节点右边（不盖住它）、上下对着加号下面一点，线从加号往下走一小段再往右进。 */
      const 面板位 = (q, 法, c, hh) => 法 === '虚右' ? { 左: q.r + 48, 上: q.t + q.h / 2 - hh / 2 }
        : 法 === '虚下' ? { 左: q.l + q.w / 2 + 分距, 上: q.b + 28 }
        : 法 === '下'
        ? { 左: Math.max(q.l + q.w / 2 + 线距, c ? c.r + 72 : -Infinity), 上: q.b + 30 - hh / 2 }
        : { 左: q.r + 线距, 上: q.t + q.h / 2 - hh / 2 };
      const 摆面板 = () => {
        const 板 = 加面板Ref.current, 底 = viewportRef.current?.closest('.bpc'), 加在 = latest.current.加在, 锚 = 加在?.锚;
        if (!板 || !底) return;
        const 钉 = 锚 && 底.querySelector(锚);
        const 框 = 底.getBoundingClientRect();
        const 起 = 起始卡(底, 加在, 钉);
        // 有虚线卡：面板挂在虚线卡旁边。
        const 虚 = 用虚卡 && 加在 && !加在.方案 ? 底.querySelector(`.bpc-stage > .nbrick[data-brick="${CSS.escape(虚卡号)}"]`) : null;
        if (用虚卡 && 加在 && !加在.方案 && !虚) return; // 虚线卡还没画出来，等这一轮画完再摆
        // 11-23 用户：「横着图纸的横向创建节点的新建节点界面也要横在右边，没必要放在下面」——只有竖排往同一排加（虚线卡在那一排右边）时面板放下面，其余都在虚线卡右边、线平着进。
        const 放下面 = (latest.current.方向 || '竖') === '竖' && 加在?.上一层 == null;
        const 法 = 虚 ? (放下面 ? '虚下' : '虚右') : 牵法(钉, 加在);
        const 相对 = el => { const c = el?.getBoundingClientRect(); return c?.width ? { l: c.left - 框.left, t: c.top - 框.top, r: c.right - 框.left, b: c.bottom - 框.top, w: c.width, h: c.height } : null; };
        const c = 相对(起), q = 相对(虚 || 钉);
        const 空白加号 = !!钉?.closest('.bpc-home');
        const 导入钮 = 板.querySelector('[data-conversation-action="import"]');
        const 分支钮 = 板.querySelector('[data-conversation-action="branch"]');
        const 选项列 = 板.querySelector('.bpc-add-kinds');
        const 表单 = 板.querySelector('.bpc-add-panel');
        const 区 = 可用(latest.current.按收左算 ? 视图留白({ leftOpen: false, leftWidth, leftSide }) : 留白);
        // 窄窗给 320px 表单和连线留位，左边的卡片与候选卡共用剩下的宽度。
        const 卡宽 = Math.max(144, Math.min(200, Math.floor((区.W - 480) / 2)));
        板.style.setProperty('--bpc-add-card-width', 卡宽 + 'px');
        const 镜 = cam.current, 倍率 = c && q ? 卡宽 / c.w : 1;
        // 以加号左上角为定点，把现有节点和加号投影到目标比例；面板本身按屏幕像素量。
        const 投影 = r => r && ({
          l: q.l + (r.l - q.l) * 倍率, t: q.t + (r.t - q.t) * 倍率,
          r: q.l + (r.r - q.l) * 倍率, b: q.t + (r.b - q.t) * 倍率, w: r.w * 倍率, h: r.h * 倍率,
        });
        const 目标卡 = q && 投影(c), 目标钉 = q && 投影(q);
        const 对话入口们 = (卡, 钉位) => {
          if (!钉位) return [];
          const 右界 = 面板位(钉位, 法, 卡, 0).左 - 分距 - 12;
          // 竖排的加号也在卡下方，给它和出线留出空位。
          const 分支起点 = 卡 && 法 === '下' && !加在.同层 ? { ...卡, b: Math.max(卡.b, 钉位.b + 16) } : 卡 || 钉位;
          return [
            { el: 导入钮, 起点: 卡 || (空白加号 ? 钉位 : null), 朝下: false },
            { el: 分支钮, 起点: 分支起点, 朝下: true },
          ].flatMap(({ el, 起点, 朝下 }) => {
            const 位 = 对话操作位置(起点, el?.offsetWidth, el?.offsetHeight, 右界, 朝下);
            return 位 ? [{ el, 位 }] : [];
          });
        };
        const 左侧 = 对话入口们(c, q), 左侧目标 = 对话入口们(目标卡, 目标钉);
        for (const el of [导入钮, 分支钮]) el?.toggleAttribute('data-near-origin', 左侧.some(项 => 项.el === el));
        选项列?.toggleAttribute('data-scrollable', 选项列.scrollHeight > 选项列.clientHeight + 1);
        if (目标钉 && 表单) {
          const 选项左 = 面板位(目标钉, 法, 目标卡, 0).左;
          const 左界 = Math.min(目标卡?.l ?? Infinity, 目标钉.l, ...左侧目标.map(项 => 项.位.左));
          const 表单宽 = Math.floor(区.W - (选项左 + 表单.offsetLeft - 左界));
          板.style.setProperty('--bpc-add-panel-width', Math.min(440, Math.max(320, 表单宽)) + 'px');
        } else {
          const 表单宽 = Math.floor(区.W - 2 * 卡宽 - 56 - 分距 - 32);
          板.style.setProperty('--bpc-add-panel-width', Math.min(440, Math.max(320, 表单宽)) + 'px');
        }
        const w = 板.offsetWidth, hh = 板.offsetHeight;
        let 左, 上, 目标镜;
        if (钉 || 虚) {
          if (q && !加在.居中过 && 板.hasAttribute('data-options-ready')) {
            加在.居中过 = true;
            // 11-23 用户：「母节点和在蓝图上的位置是雷打不变的，用户应该感觉是视角移开到来母节点右方的空位，然后这里展开了一个新建节点界面」，
            // 又说「移动与展开是同时的，不是到位了再展开」——视角一边挪，连线一边从加号长出来、面板一边往右展开；面板钉在加号旁边、跟着图纸一起走（不贴屏幕边）。
            delete 板.dataset.ready; if (线Ref.current) delete 线Ref.current.dataset.ready;
            void 板.offsetWidth;
            板.dataset.ready = '';
            const 次 = 加在;
            latest.current.加节点焦点计时 = setTimeout(() => { if (latest.current.加在 === 次) 板.querySelector('.bpc-add-side input, .bpc-add-side textarea')?.focus({ preventScroll: true }); }, 700);
            // 连同起始节点上下的对话操作一起取景。
            const 偏x = 区.r.left - 框.left, 偏y = 区.r.top - 框.top;
            const p = 面板位(目标钉, 法, 目标卡, hh);
            const 们 = [目标钉, { l: p.左, t: p.上, r: p.左 + w, b: p.上 + hh }];
            if (目标卡) 们.push(目标卡);
            for (const { el, 位 } of 左侧目标) 们.push({ l: 位.左, t: 位.上, r: 位.左 + el.offsetWidth, b: 位.上 + el.offsetHeight });
            const 用 = { l: Math.min(...们.map(r => r.l)), t: Math.min(...们.map(r => r.t)),
              r: Math.max(...们.map(r => r.r)), b: Math.max(...们.map(r => r.b)) };
            const dx = 偏x + 区.L + Math.max(0, (区.W - (用.r - 用.l)) / 2) - 用.l, dy = 偏y + 区.T + Math.max(0, (区.H - (用.b - 用.t)) / 2) - 用.t;
            if (空白加号 && !latest.current.首页基) latest.current.首页基 = { ...镜 };
            latest.current.按收左算 = false;
            // 面板开着时镜头归这里管：自动取景先停下，不然虚线卡一画、图纸范围一变，它又把整张图拉回去。
            自动取景Ref.current?.manual();
            if (倍率 !== 1 || Math.abs(dx) > 1 || Math.abs(dy) > 1) {
              目标镜 = { x: q.l + (镜.x - q.l) * 倍率 + dx, y: q.t + (镜.y - q.t) * 倍率 + dy, z: 镜.z * 倍率 };
            }
          }
          if (q) { const p = 面板位(q, 法, c, hh); 左 = p.左; 上 = p.上; }
        }
        if (左 == null) { 左 = 框.width - w - 16; 上 = 16; 板.dataset.ready = ''; }
        const 线层 = 线Ref.current;
        if (线层) {
          线层.toggleAttribute('data-ready', 板.hasAttribute('data-ready'));
          线层.toggleAttribute('data-options-ready', 板.hasAttribute('data-options-ready'));
        }
        // 有加号的：面板钉在加号旁边、跟着图纸走，不夹在屏幕里（夹住了看起来就是面板不动、母节点飞过去）；没有加号的才靠右上角放。
        if (!q) { 左 = Math.max(8, Math.min(左, 框.width - w - 8)); 上 = Math.max(8, Math.min(上, 框.height - hh - 8)); }
        板.style.left = Math.round(左) + 'px'; 板.style.top = Math.round(上) + 'px';
        for (const { el, 位 } of 左侧) {
          el.style.setProperty('--bpc-side-x', (Math.round(位.左) - Math.round(左)) + 'px');
          el.style.setProperty('--bpc-side-y', (Math.round(位.上) - Math.round(上)) + 'px');
        }
        // 连线，全是直角（11-23 磁块样稿甲）：从新节点（没有虚线卡时是加号）出来先到主干，主干竖着走过卡那一列，再横着分进每一张卡；
        // 选中那张走实线，别的是虚线；选中那张右边再横着一条进面板。
        const 线 = 线层 && {
          主: 线层.querySelector('.is-on'), 余: 线层.querySelector('.is-rest'), 接: 线层.querySelector('.is-link'),
          分点: 线层.querySelector('.is-fork'), 入点: 线层.querySelector('.is-in'),
        };
        if (线?.主) {
          const 列 = 相对(选项列);
          const 列框 = 选项列?.hasAttribute('data-scrollable') ? 列 : null;
          const 卡们 = [...选项列.querySelectorAll('.bpc-add-kind')].map(el => ({ el, ...相对(el) }))
            .filter(k => k.w && (!列框 || (k.t + k.h / 2 >= 列框.t && k.t + k.h / 2 <= 列框.b)));
          const 盒 = 相对(表单);
          const 对话操作选中 = [导入钮, 分支钮].some(el => el?.getAttribute('aria-pressed') === 'true');
          const 选 = 卡们.find(k => k.el.getAttribute('aria-pressed') === 'true');
          const 显示分点 = q && !对话操作选中 && 卡们.length;
          const 显示入点 = q && 盒 && (对话操作选中 ? 列 : 选);
          线.分点?.setAttribute('visibility', 显示分点 ? 'visible' : 'hidden');
          线.入点?.setAttribute('visibility', 显示入点 ? 'visible' : 'hidden');
          if (!q || !列) { for (const k of ['主', '余', '接']) 线[k]?.setAttribute('d', ''); }
          else {
            const R = v => Math.round(v) + .5, 中 = k => R(k.t + k.h / 2);
            const 竖出 = 法 === '虚下' || 法 === '下';
            const sx = 竖出 ? R(q.l + q.w / 2) : Math.round(q.r), sy = 竖出 ? Math.round(q.b) : R(q.t + q.h / 2);
            const tx = 法 === '虚下' ? sx : R(列.l - 分距);
            // 出口到主干：横着出的直接平过去；竖着出的先往下一小段再横过去（虚下时主干就在新节点中线上，直接往下）。
            const 拐y = 法 === '虚下' ? sy : 竖出 ? R(sy + 16) : sy;
            const 到主干 = 法 === '虚下' ? `M${sx} ${sy}` : 竖出 ? `M${sx} ${sy} V${拐y} H${tx}` : `M${sx} ${sy} H${tx}`;
            const ys = 卡们.map(中), 顶 = Math.min(拐y, ...ys), 底y = Math.max(拐y, ...ys);
            const 余线 = 卡们.filter(k => k !== 选).map(k => `M${tx} ${中(k)} H${Math.round(k.l)}`);
            线.余.setAttribute('d', 显示分点 ? `M${tx} ${顶} V${底y} ` + 余线.join(' ') : '');
            线.主.setAttribute('d', 显示分点 ? 选 ? `${到主干} V${中(选)} H${Math.round(选.l)}` : 到主干 : '');
            线.分点?.setAttribute('cx', tx); 线.分点?.setAttribute('cy', 拐y);
            if (显示入点) {
              const y = 选 ? 中(选) : R(盒.t + 20);
              const 进y = 板.hasAttribute('data-has-conversation-actions') ? R(盒.t + 20) : Math.min(Math.max(y, R(盒.t + 24)), R(盒.b - 24));
              if (对话操作选中) {
                // 对话入口是操作按钮。只把加号连到表单，经过选项列上方，避免穿过卡片。
                const 绕y = Math.min(进y, R(列.t - 4));
                const 半 = R((列.r + 盒.l) / 2);
                线.接.setAttribute('d', `${到主干} V${绕y} H${半} V${进y} H${Math.round(盒.l)}`);
              } else {
                const 半 = R((选.r + 盒.l) / 2), 起线 = `M${Math.round(选.r)} ${y}`;
                线.接.setAttribute('d', 进y === y ? `${起线} H${Math.round(盒.l)}` : `${起线} H${半} V${进y} H${Math.round(盒.l)}`);
              }
              线.入点?.setAttribute('cx', Math.round(盒.l)); 线.入点?.setAttribute('cy', 进y);
            } else 线.接.setAttribute('d', '');
          }
        }
        // 背景变暗、起始节点浮起来（11-23 用户：「像是这个节点从地图上浮起来的感觉，类似主界面浮在 blueprint 上的感觉，然后背景暗了」）：
        // 图纸里铺一张均匀的暗幕（在所有卡和线上面），起始节点和这个加号抬到暗幕上面、带浮起的阴影；面板、连线本来就在图纸上面一层。
        const 台 = stageRef.current;
        if (台 && !台.querySelector(':scope > .bpc-add-veil')) { const 幕 = document.createElement('div'); 幕.className = 'bpc-add-veil'; 台.appendChild(幕); }
        for (const el of 底.querySelectorAll('.nbrick.is-add-origin')) if (el !== 起) el.classList.remove('is-add-origin');
        底.classList.toggle('has-add-ghost', !!虚);
        起?.classList.add('is-add-origin');
        if (目标镜) 移镜(目标镜, true, false, true);
      };
      /** 高亮实际接入的母节点。同级入口也属于母节点；根加号用最近的卡取景。 */
      const 起始卡 = (底, 加在, 钉) => {
        if (!加在 || !底) return null;
        if (钉?.classList?.contains('nbrick')) return 钉;
        if (加在.上一层 != null && !加在.方案) return 底.querySelector(`.bpc-stage > .nbrick[data-brick="${CSS.escape(String(加在.上一层))}"]`);
        const r = 钉?.getBoundingClientRect();
        if (!r || !钉.classList?.contains('bpc-root-add')) return null;
        // 竖排时根旁加号在那一排最右边（找左边上下对得上的卡），横排时在那一列最下面（找上面左右对得上的卡）：取挨得最近的那张。
        let 最近 = null, 距 = Infinity;
        for (const el of 底.querySelectorAll('.bpc-stage > .nbrick')) {
          if (el.dataset.brick === 虚卡号) continue;
          const c = el.getBoundingClientRect();
          if (!c.width) continue;
          const 左边 = c.right <= r.left + 1 && c.bottom >= r.top && c.top <= r.bottom ? r.left - c.right : Infinity;
          const 上边 = c.bottom <= r.top + 1 && c.right >= r.left && c.left <= r.right ? r.top - c.bottom : Infinity;
          const d = Math.min(左边, 上边);
          if (d < 距) { 距 = d; 最近 = el; }
        }
        return 最近;
      };
      latest.current.摆面板 = 摆面板;
      /* 点开加节点面板时收起工作台，取消时恢复。建成后继续看收起工作台的图纸。 */
      const 开过面板 = React.useRef(false);
      const 打开Agent管理 = () => {
        clearTimeout(latest.current.加节点焦点计时);
        setAddNodeTab?.('agents');
      };
      const 新建自定义节点 = () => {
        clearTimeout(latest.current.加节点焦点计时);
        if (setAddNodeTab) {
          setAddNodeTab('masters');
          window.dispatchEvent(new Event('blueprint-master-create'));
        } else 去左窗页签('masters', { 新建: true });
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
        if (开 && !开过面板.current) {
          latest.current.开前镜 = { ...cam.current };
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
          const 原镜 = latest.current.开前镜;
          latest.current.开前镜 = null;
          const 首页层 = viewportRef.current?.closest('.bpc')?.querySelector('.bpc-home');
          if (!新节点待定位 && 原镜 && latest.current.开前项目 === projectPath && (!latest.current.首页基 || 首页层)) {
            自动取景Ref.current?.manual();
            移镜(原镜, true, false, !latest.current.首页基);
          }
          for (const el of viewportRef.current?.closest('.bpc')?.querySelectorAll('.nbrick.is-add-origin') || []) el.classList.remove('is-add-origin');
          stageRef.current?.querySelector(':scope > .bpc-add-veil')?.remove();
          viewportRef.current?.closest('.bpc')?.classList.remove('has-add-ghost');
        }
        开过面板.current = 开;
      }, [加在]);
      React.useLayoutEffect(() => { if (加在) 摆面板(); }, [新卡字]);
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
        摆面板();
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
          摆();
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
      latest.current.locateStatus = (ids, 缩放比例, 留出) => {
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
        if (缩放比例 == null) 看全(界, 0.2, true, 0, 留出);
        else {
          const { L, T, W, H } = 可用(留出);
          移镜({ z: 缩放比例, x: L + (W - (界.x0 + 界.x1) * 缩放比例) / 2,
            y: T + (H - (界.y0 + 界.y1) * 缩放比例) / 2 }, true, false);
        }
      };
      React.useEffect(() => {
        if (!新节点待定位) return;
        const { 项目, 编号们, 请求, 原缩放, 从首页 } = 新节点待定位;
        if (latest.current.打开节点请求 !== 请求 || (projectPath !== 项目 && (projectPath || !从首页))) {
          set新节点待定位(null);
          return;
        }
        // 等目标项目的卡落到画布上，避免镜头取到旧图或折叠后的父卡。
        if (显示树?.project !== 项目) return;
        const 卡们 = new Map(显示树.nodes.map(node => [node.node_id, node]));
        if (!编号们.every(号 => 卡们.has(号))) return;
        const 展开后 = new Set(收起们);
        for (const 号 of 编号们) {
          for (let 父 = 卡们.get(号)?.上一层; 父; 父 = 卡们.get(父)?.上一层) 展开后.delete(父);
        }
        if (展开后.size !== 收起们.size) {
          记收起(项目, 展开后);
          set收起们(展开后);
          return;
        }
        set新节点待定位(null);
        收工作台();
        latest.current.locateStatus(编号们, 原缩放, 视图留白({ leftOpen: false, leftWidth, leftSide }));
      }, [新节点待定位, projectPath, 显示树, 收起们]);
      React.useEffect(() => {
        const 分支建好 = event => {
          const { 项目, 编号 } = event.detail || {};
          if (!编号 || latest.current.projectPath !== 项目) return;
          const 请求 = latest.current.打开节点请求 = Symbol();
          set新节点待定位({ 项目, 编号们: [String(编号)], 请求, 原缩放: cam.current.z });
          void loadProject(项目, true).catch(() => {});
        };
        window.addEventListener('blueprint-branch-created', 分支建好);
        return () => window.removeEventListener('blueprint-branch-created', 分支建好);
      }, []);
      // 11-23 晚用户：「直接把图纸的自动居中删掉吧」——不再每 15 秒把整张图拉回正中，工具条上那个开关也撤了；
      // 只留打开项目时那一下归位（看得到整张图），之后镜头只跟着手和面板走。
      const 自动取景 = () => 自动取景Ref.current ||= 创建图纸自动取景({
        enabled: false,
        frameOnEntry: true,
        move: (target, animated) => 移镜(target, animated, false),
        camera: () => ({ ...(镜头目标.current || cam.current), z: cam.current.z }),
      });
      const 更新取景 = () => {
        const stage = stageRef.current, 果 = latest.current.排布果;
        if (!stage || !果) return;
        const rectangles = [...果.框们];
        // 砖，和根那一排旁边的加号。
        for (const el of stage.querySelectorAll('.nbrick, .bpc-root-add, .bpc-sib-add, .bpc-card-add, .bpc-plan-bar')) rectangles.push({
          x: parseFloat(el.style.left), y: parseFloat(el.style.top), w: el.offsetWidth, h: el.offsetHeight,
        });
        // 收件箱挂在第一张卡左边、往上长（坞的 top 是它的底）。进项目第一次取景时收件箱可能还没画进坞，有件就先按一行算上它的宽。
        const 坞 = stage.querySelector(':scope > .bpc-inbox-dock');
        if (坞 && (坞.offsetHeight || 收件总数(收件分组(latest.current.tree)))) { const 高 = 坞.offsetHeight || 1;
          rectangles.push({ x: parseFloat(坞.style.left), y: parseFloat(坞.style.top) - 高, w: 坞.offsetWidth, h: 高 }); }
        const bounds = 图纸内容范围(rectangles);
        latest.current.图纸范围 = bounds;
        自动取景().update({ project, active: view === 'canvas' && !pan.current && !拖节点Ref.current?.拖着?.() && !latest.current.加在 && !!latest.current.presented?.nodes.length,
          bounds, area: 可用() });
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
        };
        const observer = new ResizeObserver(sync);
        const contents = new MutationObserver(sync);
        contents.observe(chrome, { childList: true, subtree: true, characterData: true });
        observer.observe(chrome); observer.observe(chrome.parentElement); sync();
        return () => { observer.disconnect(); contents.disconnect(); };
      }, [leftOpen, leftSide, leftAtTop, view, hideWorkbenchToolbar]);
      /* 静态线层上现有的每根线：动画层照它们重描。 */
      const 现边们 = () => {
        const byId = new Map((latest.current.presented?.nodes || []).map(node => [node.node_id, node]));
        return [...wiresRef.current.querySelectorAll('path[data-from][data-to]')].map(path => {
          const node = byId.get(path.dataset.to), previous = byId.get(path.dataset.from);
          return [path.dataset.from, path.dataset.to,
            path.dataset.vertical === '1' || (node?.continuationType === 'stage' && String(node.previous) === String(previous?.号)),
            path.dataset.tint || '', Number(path.dataset.elbow), path.dataset.route || ''];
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
        const 复用路径 = latest.current.跟线中 && !生长动效().pending();
        let 路径们 = null;
        const t0 = performance.now();
        const 帧 = now => {
          const sr = scene.getBoundingClientRect(), z = cam.current.z || 1;
          const 砖 = new Map([...stage.querySelectorAll(".nbrick")].map(el => [el.dataset.brick, el]));
          const 框们 = new Map();
          const 框界 = el => {
            if (!框们.has(el)) 框们.set(el, el.getBoundingClientRect());
            return 框们.get(el);
          };
          const 线文 = 边们.map(([p, c, vertical, tint, 折距, 路], index) => {
            const a = 砖.get(p), b = 砖.get(c);
            if (!a || !b) {
              路径们?.get(index)?.removeAttribute('d');
              return "";
            }
            // 竖线从 sub 条最底下出。
            const 连条 = el => { const r = 框界(el), sub = el.querySelector(".nsubs")?.getBoundingClientRect();
              return sub && sub.height ? { left: r.left, right: r.right, top: r.top, bottom: Math.max(r.bottom, sub.bottom) } : r; };
            const ra = vertical ? 连条(a) : 框界(a), rb = 框界(b);
            // 竖线：那一块在上面就上边出、下边进。
            const 往上 = vertical && rb.bottom <= ra.top;
            const from = vertical ? { x: ((ra.left + ra.right) / 2 - sr.left) / z, y: ((往上 ? ra.top : ra.bottom) - sr.top) / z }
              : { x: (ra.right - sr.left) / z, y: ((ra.top + ra.bottom) / 2 - sr.top) / z };
            // 绕路的线（Producer 到 Director 树右边的 Architect）从下边进。
            const to = 路 ? { x: ((rb.left + rb.right) / 2 - sr.left) / z, y: (rb.bottom - sr.top) / z }
              : vertical ? { x: ((rb.left + rb.right) / 2 - sr.left) / z, y: ((往上 ? rb.bottom : rb.top) - sr.top) / z }
              : { x: (rb.left - sr.left) / z, y: ((rb.top + rb.bottom) / 2 - sr.top) / z };
            const x1 = from.x, y1 = from.y, x2 = to.x, y2 = to.y, dx = (x2 - x1) / 2;
            // 宿主定了颜色的线（树上黑线）照它画，其余按砖的状态；树上的线是直角线（折距）。
            const [色, 宽, 虚] = tint ? [...tint.split("|"), ""] : 线样(b);
            const [干, 横] = 路 ? 路.split(',').map(Number) : [];
            const d = 路 ? `M${from.x},${from.y} H${干} V${横} H${to.x} V${to.y}` : Number.isFinite(折距) && vertical ? 竖直角线(from, to, 折距, latest.current.折线圆角)
              : Number.isFinite(折距) ? 直角线(from, to, 折距, latest.current.折线圆角)
              : vertical ? (Math.abs(x2 - x1) < .001 ? `M${x1},${y1} L${x2},${y2}` : `M${x1},${y1} C${x1},${(y1 + y2) / 2} ${x2},${(y1 + y2) / 2} ${x2},${y2}`)
              : Math.abs(y2 - y1) < .001 ? `M${x1},${y1} L${x2},${y2}`
              : `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
            if (复用路径) {
              const path = 路径们?.get(index);
              if (path) { if (path.getAttribute('d') !== d) path.setAttribute('d', d); return ''; }
              return `<path data-drag-edge="${index}" data-from="${p}" data-to="${c}" d="${d}" fill="none" stroke="${色}" stroke-width="${宽}"${虚 ? ` stroke-dasharray="${虚}"` : ""}/>`;
            }
            const progress = 生长动效().wireProgress(c, now), mask = 生长动效().prefix + '-' + index;
            const growth = progress * progress * (3 - 2 * progress);
            // 遮罩沿路径描出连线，保留原有的虚线与状态颜色。
            const reveal = progress < 1 ? `<defs><mask id="${mask}" maskUnits="userSpaceOnUse" x="${Math.min(x1,x2)-5}" y="${Math.min(y1,y2)-5}" width="${Math.abs(x2-x1)+10}" height="${Math.abs(y2-y1)+10}"><path d="${d}" fill="none" stroke="white" stroke-width="8" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${1-growth}"/></mask></defs>` : '';
            const sweep = progress > 0 && progress < 1 ? `<path class="bpc-wire-sweep" d="${d}" fill="none" stroke="${色}" stroke-width="${Number(宽) + .7}" stroke-opacity="${.45 * Math.sin(progress * Math.PI)}" pathLength="1" stroke-dasharray=".09 .91" stroke-dashoffset="${.09-growth}" mask="url(#${mask})"/>` : '';
            return reveal + `<path data-from="${p}" data-to="${c}" d="${d}" fill="none" stroke="${色}" stroke-width="${宽}"${虚 ? ` stroke-dasharray="${虚}"` : ""}${progress < 1 ? ` mask="url(#${mask})"` : ''}/>` + sweep;
          }).join("");
          if (!路径们) {
            svg.innerHTML = 留 + 线文;
            if (复用路径) 路径们 = new Map([...svg.querySelectorAll('[data-drag-edge]')].map(path => [Number(path.dataset.dragEdge), path]));
          } else if (线文) {
            svg.insertAdjacentHTML('beforeend', 线文);
            路径们 = new Map([...svg.querySelectorAll('[data-drag-edge]')].map(path => [Number(path.dataset.dragEdge), path]));
          }
          if (now - t0 < 动长 + 80 || 生长动效().pending() || latest.current.跟线中) 线动.current = requestAnimationFrame(帧);
          else { svg.innerHTML = ""; wires.style.visibility = ""; }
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
          if (id === 交接?.outgoing) continue;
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
      React.useLayoutEffect(() => {
        const stage = stageRef.current;
        拖节点Ref.current ||= 创建拖节点({ stage, 缩放: () => cam.current.z, 规格: () => latest.current.图纸规格,
          挪: (编号, 落) => latest.current.平台({ 动作: "挪节点", 编号, 上一层: 落.上一层 ?? null, ...(落.序 != null ? { 序: 落.序 } : {}) }),
          // 拖着时连线跟着砖走：动画层每帧照砖的实际位置重描，直到收尾。
          跟线: 开 => { latest.current.跟线中 = 开; if (开) 描线(现边们()); } });
        if (!mirrorRef.current) mirrorRef.current = window.MirrorRender({
          stage, wires: wiresRef.current,
          projectToolbar: projectToolbarRef.current,
          showProjectToolbar: () => latest.current.showProjectToolbar,
          节点样式: '顶栏右签',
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
          onMark: number => { void latest.current.平台({ 动作: '标记', 编号: number, 循环: true }).catch(error => setNotice(error?.message || String(error))); },
          排布: (vis, 尺) => {
            const current = latest.current;
            // 渲染器自己重画时，画完再补动画。
            if (!current.在画) queueMicrotask(() => latest.current.画完?.(true));
            current.排布原尺 = 尺; current.排布尺 = 尺; current.排布们 = vis;
            return (current.排布果 = 排台树(vis, 尺, current.图纸规格));
          },
          // 点一张卡：进它的对话。还没开过会话的（你刚加的、还没开始），请后台先把对话开好（不叫它跑），你可以直接对它说话。
          onSelect: latest.current.选节点 = function 选(id) {
            const current = latest.current;
            const 号 = String(id || '').startsWith('节点:') ? String(id).slice(3) : null;
            const node = current.tree?.nodes.find(node => 号 ? node.node_id === 号 : node.会话 === id || node.node_id === id);
            if (!node) return;
            const 请求 = current.打开节点请求 = Symbol(), root = current.tree?.project;
            if (node.灰) { current.开方案项(node.node_id); return; }
            const 仍想打开 = () => latest.current.打开节点请求 === 请求 && (!root || latest.current.projectPath === root);
            void 打开节点(node, { id, root, 仍想打开 });
          },
          // 卡顶：➕ 在后面接一个；扳手打开这一块的「插槽」；删除先弹框列出会一起删掉的。
          onOpenPlugins: id => latest.current.openNodeTab(id, "slots"),
          // 卡顶的 v 钮：这张卡原地变成一摞（版本叠.js）；再点一下收起。
          onOpenVersions: (id, 砖) => latest.current.开版本(id, 砖),
          onSwitchType: id => latest.current.开换类型(id), 能换类型, onUndoDelete: id => void latest.current.不删了(id),
          onDeleteNode: (编号, _名字, id) => { if (String(id || '').startsWith('方案:')) void latest.current.拿掉方案项(id); else void latest.current.删节点(编号); },
        });
        const tree = 画树 || { project: "", nodes: [], roots: [] };
        // 位置过渡只用于同一项目的更新；首次进入的展开在画完后单独处理。
        const 动 = view === "canvas" && 能动() && latest.current.动过 === tree.project;
        stage.classList.toggle("bpc-instant", !动);
        // 保存页面阅读位置，再把原卡片交回渲染器更新。
        const presented = tree;
        const mirror = mirrorRef.current;
        latest.current.presented = presented;
        latest.current.在画 = true;
        try {
          mirror.setData({ ...presented, fullTree: tree, projectName, 全启: tree.project ? {} : undefined });
          mirror.render();
          if (!presented.nodes.length) { latest.current.排布果 = null; latest.current.排布们 = []; }
        } finally { latest.current.在画 = false; }
        if (!tree.nodes.length) stage.replaceChildren(wiresRef.current);
        for (const control of chromeRef.current.querySelectorAll('.nkill')) control.setAttribute('aria-label', 译('全部停止'));
        适配项目工具栏(chromeRef.current);
        latest.current.画完(动);
        if (!动) { void stage.offsetWidth; stage.classList.remove("bpc-instant"); }
        latest.current.动过 = tree.project;
      }, [画树, operationVersion, 语言, projectName, 工具栏, sessionId, 柔和皮肤, 工程皮肤, 方向, 总管号]);
      // 选中框跟着 dsh 当前的会话；选的是外部节点（Codex、Claude Code，没有 dsh 会话）时跟着点的那一张，
      // 直到 dsh 换了会话（点了别的普通节点、在左窗换了对话），或者换了项目（下一个项目没有自己的会话可切时会话不变，
      // 原来上一个项目点过的编号就把这个项目同编号的卡框住了；普通节点认会话号，各项目不重，没有这回事）。
      React.useLayoutEffect(() => {
        const 外 = latest.current.外部选中;
        if (外 && (外.会话时 !== (sessionId ?? null) || 外.项目 !== (data.tree?.project || ''))) latest.current.外部选中 = null;
        mirrorRef.current?.select(latest.current.外部选中?.id ?? sessionId);
      }, [sessionId, data.tree, view]);

      /* 每次渲染器画完：该动的动起来，记下这一版砖的位置供下一次比对。 */
      latest.current.画完 = 动 => {
        const stage = stageRef.current, 果 = latest.current.排布果;
        if (!stage || latest.current.view !== "canvas") return null;
        const 初入 = 入场项目.current !== latest.current.tree?.project;
        生长动效().update(latest.current.tree || { project: '', nodes: [] }, latest.current.presented, 果?.pos);
        const 尺 = latest.current.排布尺;
        拖节点Ref.current?.摆({ project: latest.current.presented?.project, 果, 尺, vis: latest.current.排布们 || [] });
        // 收起／展开那张卡钉在屏幕上。
        const 锚 = latest.current.收起锚;
        if (锚) { latest.current.收起锚 = null; 钉住(锚.id, 锚); }
        // 根那一排最右边旁边的加号：加又一个根（第一个节点）。
        let 根加 = stage.querySelector(':scope > .bpc-root-add');
        if (果?.根加号) {
          if (!根加) {
            根加 = document.createElement('button');
            根加.type = 'button'; 根加.className = 'bpc-add bpc-root-add'; 根加.textContent = '+';
            根加.title = 译('再开一个第一个节点'); 根加.setAttribute('aria-label', 根加.title);
            根加.addEventListener('pointerdown', e => e.stopPropagation());
            根加.addEventListener('click', e => { e.stopPropagation(); latest.current.开加号(null); });
            stage.appendChild(根加);
          }
          根加.style.left = 果.根加号.x + 'px'; 根加.style.top = 果.根加号.y + 'px';
          根加.classList.toggle('is-open', !!latest.current.加在 && latest.current.加在.上一层 == null && !latest.current.加在.方案 && !latest.current.加在.换类型);
        } else 根加?.remove();
        // 每一排（横排是每一列）最后一个旁边的加号（11-24 用户：「这些位置也加一个添加节点的按钮」）：在同一层再加一个，接在同一个上一层后面、排最后。
        const 层加们 = new Map([...stage.querySelectorAll(':scope > .bpc-sib-add')].map(el => [el.dataset.parent, el]));
        for (const 加 of 果?.组加号们 || []) {
          let 钮 = 层加们.get(加.上一层); 层加们.delete(加.上一层);
          if (!钮) {
            钮 = document.createElement('button');
            钮.type = 'button'; 钮.className = 'bpc-add bpc-sib-add'; 钮.textContent = '+'; 钮.dataset.parent = 加.上一层;
            钮.addEventListener('pointerdown', e => e.stopPropagation());
            钮.addEventListener('click', e => { e.stopPropagation(); latest.current.开加号(钮.dataset.parent, { 同层: true }); });
            stage.appendChild(钮);
          }
          const 父 = (latest.current.排布们 || []).find(n => n.node_id === 加.上一层);
          钮.title = 译('新建同级节点，母节点为「{name}」', { name: 父?.名字 || 父?.号 || 加.上一层 });
          钮.setAttribute('aria-label', 钮.title);
          钮.style.left = 加.x + 'px'; 钮.style.top = 加.y + 'px';
          钮.classList.toggle('is-open', !!latest.current.加在 && !latest.current.加在.方案 && latest.current.加在.锚 === 层加锚(加.上一层));
        }
        for (const el of 层加们.values()) el.remove();
        // 收件箱的坞：挂在第一个节点的卡左边，隔 16，和卡一样宽；`top` 是卡底，CSS 往上平移自己那么高，件多了往上长。
        {
          const 号 = latest.current.总管号, p = 号 && 果?.pos?.[号], node = p && (latest.current.排布们 || []).find(n => n.node_id === 号);
          let 坞 = stage.querySelector(':scope > .bpc-inbox-dock');
          if (p && node && 传送门) {
            if (!坞) { 坞 = document.createElement('div'); 坞.className = 'bpc-inbox-dock'; stage.appendChild(坞); }
            const 原 = latest.current.排布原尺 || 尺;
            const 宽 = Math.round(原.宽(node));
            坞.style.left = Math.round(p.x - 16 - 宽) + 'px'; 坞.style.top = Math.round(p.y + 原.高(node)) + 'px'; 坞.style.width = 宽 + 'px';
          } else { 坞?.remove(); 坞 = null; }
          if (latest.current.收件坞 !== 坞) { latest.current.收件坞 = 坞; set收件坞(坞); }
        }
        // 每张卡下面的 ➕（段二 2.7：卡本身照旧，加号挂在卡外——自上而下的树里挂在卡下面的出线上）：在它后面接一个；灰卡上的＝往方案里接。
        const 卡加们 = new Map([...stage.querySelectorAll(':scope > .bpc-card-add')].map(el => [el.dataset.node, el]));
        for (const node of latest.current.排布们 || []) {
          const p = 果?.pos?.[node.node_id];
          // 后面有节点的卡（灰卡除外），这一颗是收起／展开（11-28）：展开时「−」，收起时写藏着几个；要再接一个，用那一排末尾的加号。
          const 几 = node.灰 ? 0 : latest.current.后面几个?.get(node.node_id) || 0, 收着 = !!几 && latest.current.收起们?.has(node.node_id);
          // 队员（11-27）后面不接节点：卡下面没有 ➕。
          if (!p || node.方案 === 虚案 || (node.队员 && !几)) continue;
          let 钮 = 卡加们.get(node.node_id); 卡加们.delete(node.node_id);
          if (!钮) {
            钮 = document.createElement('button');
            钮.type = 'button'; 钮.className = 'bpc-add bpc-card-add'; 钮.dataset.node = node.node_id;
            钮.addEventListener('pointerdown', e => e.stopPropagation());
            钮.addEventListener('click', e => {
              e.stopPropagation();
              if (!钮.dataset.fold) { latest.current.开加号(钮.dataset.node); return; }
              // 收起／展开时这张卡在屏幕上不动（11-28 用户：「以那个节点为中心画面保持静止，不然跑来跑去」）：记下它此刻在屏幕上的位置，
              // 重排时卡滑到哪，镜头每一帧都把它拉回这里（`钉住`）；自动取景先让开，不去追整张图。
              const 砖 = [...stage.querySelectorAll(':scope > .nbrick')].find(el => el.dataset.brick === 钮.dataset.node)?.getBoundingClientRect();
              latest.current.收起锚 = 砖 ? { id: 钮.dataset.node, x: 砖.left, y: 砖.top } : null;
              自动取景Ref.current?.manual();
              latest.current.切收起(钮.dataset.node);
            });
            stage.appendChild(钮);
          }
          if (几) 钮.dataset.fold = '1'; else delete 钮.dataset.fold;
          钮.classList.toggle('bpc-fold', !!几); 钮.classList.toggle('is-folded', 收着);
          钮.textContent = !几 ? '+' : 收着 ? String(几) : '−';
          钮.title = 几 ? (收着 ? 译('展开后面的 {n} 个节点', { n: 几 }) : 译('收起后面的 {n} 个节点', { n: 几 }))
            : node.灰 ? 译('往方案里接一个在它后面') : 译('在 {name} 后面接一个节点', { name: node.名字 || node.号 });
          钮.setAttribute('aria-label', 钮.title);
          if (几) 钮.setAttribute('aria-expanded', String(!收着)); else 钮.removeAttribute('aria-expanded');
          // 竖排挂在卡下面的出线上，横排挂在卡右边的出线上（11-14～11-21 那个位置）。
          const 横 = latest.current.图纸规格.方向 === '横';
          钮.style.left = Math.round(横 ? p.x + 尺.宽(node) + 8 : p.x + 尺.宽(node) / 2 - 9) + 'px';
          钮.style.top = Math.round(横 ? p.y + 尺.高(node) / 2 - 9 : p.y + 尺.高(node) + 6) + 'px';
          钮.classList.toggle('is-open', !几 && !!latest.current.加在 && !latest.current.加在.换类型 && (latest.current.加在.方案 ? latest.current.加在.接在 === node.键 && node.灰 : latest.current.加在.上一层 === node.node_id && !latest.current.加在.同层));
        }
        for (const el of 卡加们.values()) el.remove();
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
        if (能动()) {
          const 变 = !初入 && 动 && 动起来(上次砖.current, 上次位.current, null);
          for (const el of stage.querySelectorAll('.nbrick')) 生长动效().show(el, el.dataset.brick);
          if (变 || 生长动效().pending() || latest.current.跟线中) {
            描线(现边们());
          }
        } else {
          cancelAnimationFrame(线动.current); motionRef.current.replaceChildren(); wiresRef.current.style.visibility = '';
        }
        入场项目.current = latest.current.tree?.project;
        for (const el of stage.querySelectorAll('.nbrick')) el.classList.toggle('is-add-ghost', el.dataset.brick === 虚卡号);
        上次砖.current = new Map([...stage.querySelectorAll(".nbrick")].map(el => [el.dataset.brick, el]));
        上次位.current = new Map([...上次砖.current].map(([id, el]) => [id, el.style.left + "|" + el.style.top]));
        更新取景();
        新方案看全();
        return 果;
      };
      React.useLayoutEffect(() => { 摆(); });
      /* 新的分工方案画出来（11-26 用户：「plan 生成预览之后，默认主界面收起来，然后整个图纸居中合适比例呈现」）：
         左窗收起来，整张图（连方案条）按收好以后的空地居中、缩到装得下（最大 100%）。和点加号收左窗一样不跟工作区平移那一下，镜头只走一段；
         左窗不自动放回来，要看对话自己点开。打开项目时已经挂着的方案不算新的（进项目那一下本来就看全）。 */
      const 见过方案 = React.useRef({ project: null, 号们: new Set() });
      const 收工作台 = () => {
        if (!leftOpen) return;
        latest.current.不跟 = true;
        window.dispatchEvent(new CustomEvent('blueprint-set-left-open', { detail: { open: false } }));
        setTimeout(() => { latest.current.不跟 = false; }, 600);
      };
      const 新方案看全 = () => {
        const current = latest.current, tree = current.tree, 见 = 见过方案.current;
        const 号们 = (tree?.方案们 || []).map(案 => String(案.号)).filter(号 => 号 !== 虚案);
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
        const r = viewportRef.current.getBoundingClientRect(), px = cx ?? r.width / 2, py = cy ?? r.height / 2;
        移镜({ z, x: px - (px - c.x) * z / c.z, y: py - (py - c.y) * z / c.z }, 顺, 顺);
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
          const flowList = event.target.closest?.(".node-seat-choices");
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
          停镜(); cam.current.x -= event.deltaX; cam.current.y -= event.deltaY; 摆();
        };
        viewport.addEventListener("wheel", 轮, { passive: false });
        viewport.addEventListener("gesturestart", 捏合开始, { passive: false });
        viewport.addEventListener("gesturechange", 捏合改变, { passive: false });
        viewport.addEventListener("gestureend", 捏合结束, { passive: false });
        return () => {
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
        cam.current.x = p.cx + dx; cam.current.y = p.cy + dy; 摆();
      };
      const stopPan = () => {
        if (pan.current?.距 >= 5) 自动取景Ref.current?.manual();
        pan.current = null; viewportRef.current?.classList.remove("panning");
        更新取景();
      };

      // 11-25：dsh 重载过 Blueprint 后台（比如在对话框里换了模型），重载那一刻还在路上的请求会报 cordis 的原话
      // 「… in inactive context」，不把这句英文摆给用户；重连以后会自己重读一次树（stream.onopen）。
      const message = /inactive context/.test(String(data.error || '')) ? 译("后台刚重新载入过，正在重新读取…")
        : data.error || (data.loading ? 译("正在读取项目图纸…") : "");
      const 画布 = view === "canvas" && 显示树 && nodes.length;
      // 空图：中间一个加号，点了建第一个节点（设计稿第二节）。
      // 主页（段二）也是这张：还没有项目（projectPath 空）就是一张空白蓝图。
      const 空图 = !data.loading && !data.error && !(显示树?.nodes?.length);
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
      const 工程标签 = 工程图 ? 工程状态标签() : [];
      const 提交回收操作 = async (动作, 编号) => {
        if (latest.current.回收项目 !== 回收项目) return [];
        return (await latest.current.平台({ 动作, 编号, 项目: 回收项目 })).编号们;
      };
      return h("div", { className: "bpc", "data-engineering-focus": 工程焦态 || undefined, style: { "--bpc-left": 左让 + "px", "--bpc-right": 留白.canvasRight + "px" }, "data-cinema-focus": 放映皮肤 && 放映专注 ? "" : undefined, "data-panel-side": leftSide, "data-nav-at-top": !leftOpen && leftAtTop ? "" : undefined, "data-project": data.tree?.project || "" },
        h("div", { ref: viewportRef, className: "bpc-viewport", "data-fixed-home": 固定首页 ? '' : undefined, hidden: view !== "canvas",
          onPointerDown: startPan, onPointerMove: movePan, onPointerUp: stopPan,
          onPointerCancel: () => { pan.current = null; viewportRef.current?.classList.remove('panning'); 更新取景(); } },
          h("div", { ref: panRef, className: "bpc-pan" }, h("div", { ref: sceneRef, className: "bpc-scene" },
            h("svg", { ref: motionRef, className: "bpc-wires bpc-wires-motion" }),
            h("div", { ref: stageRef, className: "bpc-stage" }, h("svg", { ref: wiresRef, className: "bpc-wires" })),
            h("div", { ref: ghostRef, className: "bpc-ghosts" }),
            版本开 ? h(版本叠, { key: 版本开.id, 卡: 版本开.卡, 号: 版本开.号, 名字: 版本开.名字,
              收起Ref: 版本收起Ref,
              读版本: () => latest.current.读版本(版本开.号),
              切: (第几版, 会话, 会话们) => latest.current.切版本(版本开.id, 版本开.号, 第几版, 会话, 会话们),
              关: () => set版本开(null), 提示: 字 => 轻提示(字) }) : null))),
        // 图纸与看板共用项目工具条，切换按钮跟在 LIVE 前面。
        h("div", { ref: chromeRef, className: "bpc-top", hidden: !工具栏 && !回收项目 },
          h("div", { className: "bpc-project-overlay", "data-view-only": !工具栏 ? "" : undefined },
            放映皮肤 && 画布 ? h(BlueprintCinemaOverview, { key: project, React, tree: 显示树,
              title: projectName || '', focus: 放映专注, onFocus: set放映专注,
              onLocate: ids => latest.current.locateStatus(ids), onOpen: id => latest.current.选节点(id),
              }) : null,
            h("div", { className: "bpc-command-strip" },
              h("div", { ref: projectToolbarRef, className: "bpc-command-strip-core" }),
              h("div", { className: "bpc-command-tail" },
                工具栏 ? h("button", { type: "button", className: "bpc-direction", onClick: 切方向, "aria-pressed": 方向 === '横',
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
        工程图 && 工程索引开 ? h(工程节点索引, { panelRef: 工程索引Ref, items: 工程结果, query: 工程搜索,
          states: Object.fromEntries(工程标签), onQuery: set工程搜索, onClose: 关闭工程索引,
          onLocate: 从工程索引定位 }) : null,
        加在 ? h('svg', { ref: 线Ref, className: 'bpc-add-wire', 'aria-hidden': true },
          h('path', { className: 'is-rest', d: '' }), h('path', { className: 'is-on', d: '', pathLength: 1 }), h('path', { className: 'is-link', d: '', pathLength: 1 }),
          h('circle', { className: 'is-fork', r: 3 }), h('circle', { className: 'is-in', r: 3 })) : null,
        h(加节点面板, { 面板Ref: 加面板Ref, 项目路径: projectPath || '', 目标: 加在 && { ...加在, 模板预览: !!模板预览, 节点们: 显示树?.nodes || [] }, 改了: set新卡字, 选项们: latest.current.加节点选项,
          // dsh 节点自己的模型（12-04）：面板每次打开现读一次 dsh 的模型目录（刚在设置里接了 GLM、Kimi 也看得到）；「跟项目」那一行写项目现在用的。
          读模型目录: () => rpc('llm.models', {}), 项目模型: data.tree?.模型, 节点标志: 节点标志Of,
          提交: (要, 目标) => latest.current.交面板(要, 目标), 关: () => set加在(null), 打开Agent管理, 新建自定义节点,
          选项滚动: () => latest.current.摆面板?.(),
          新增: 加在?.方案 ? () => latest.current.开方案加(加在.方案.号) : null,
          建好: 果 => {
            const 原缩放 = 果?.从首页 ? undefined : latest.current.开前镜?.z;
            if (果?.项目 && 果.编号) {
              const { 项目, 请求, 从首页 } = 果;
              set新节点待定位({ 项目, 编号们: [String(果.编号)], 请求, 原缩放, 从首页 });
            }
            else if (果) requestAnimationFrame(() => latest.current.locateStatus([String(果?.编号 ?? 果)], 原缩放));
            if (果?.继承了 === false) 轻提示(译('上一层还没有可继承的对话，开的是干净的'));
          } }),
        轻话 ? h('p', { className: 'bpc-soft-note', role: 'status', key: 轻话.次 }, 轻话.字) : null,
        // 编辑模板或预览空模板时，图中只摆首节点入口。它跟着图纸移动，为面板腾出空间。
        空图 && (templateDraft || blankPage) ? h('div', { className: 'bpc-home', 'data-adding': 加在 && !加在.方案 ? '' : undefined },
          h('div', { className: 'bpc-home-body', style: { left: 左让 + 'px', right: 留白.canvasRight + 'px' } },
            h(首节点入口, { 开着: !!加在 && !加在.方案, 开面板: () => latest.current.开加号(null) }))) : null,
        // 首页和还没有节点的项目都用首节点入口，建好第一个节点后收起。
        // 在项目里、左窗收成左上角的 B 方块时（左边贴着图纸那一角），主页左边那条往下让开它。
        空图 && !templateDraft && !blankPage ? h(空图首页, { 让方标: !!projectPath && !leftOpen && leftSide !== "r" && leftAtTop, 蓝图们: homeProjects || [], 模板们: 首页模板们, 开蓝图: onOpenProject, 星标: onToggleStar, 删蓝图: onTrashProject, 改蓝图: onEditProject,
          路径: projectPath || '', 用模板: 名 => latest.current.首页用模板(名), 读树: latest.current.首页读树,
          编模板: onTemplateDraft ? 名 => onTemplateDraft(名) : null, 删模板: 名 => latest.current.首页删模板(名),
          开面板: () => latest.current.开加号(null), 开着: !!加在 && !加在.方案, 左: 左让, 右: 留白.canvasRight }) : null,
        画布 ? h("div", { className: "bpc-tools", "aria-label": 译("画布控制") },
            h("button", { type: "button", onClick: () => 缩放(1.15, undefined, undefined, true), "aria-label": 译("放大"), title: 译("放大") }, "＋"),
            h("span", { ref: zoomRef, className: "bpc-zoom" }, Math.round(cam.current.z * 100) + "%"),
            h("button", { type: "button", onClick: () => 缩放(1 / 1.15, undefined, undefined, true), "aria-label": 译("缩小"), title: 译("缩小") }, "−")) : null,
        message ? h("div", { className: "bpc-message", role: "status" }, message) : null,
        notice ? h('div', { className: 'bpc-operation-message', role: 'status' }, notice,
          h('button', { type: 'button', onClick: () => setNotice(''), 'aria-label': 译('收起操作提示') }, '×')) : null);
    }
    /* 图上常驻的"在整理记忆""在整理现状"小标 11-18 随 dreaming、后端 Briefing 一起撤了。 */
    function CanvasRoot({ leftOpen, leftWidth, leftSide, leftAtTop, onSelectNode, onNodeDocument, onOpenNodeTab, onProjectChange, hideWorkbenchToolbar, projectName, projectPath, onNeedProject, homeProjects, onOpenProject, onToggleStar, onTrashProject, onEditProject, templateDraft, onTemplateDraft, blankPage, onBlankPage, setAddNodeTab, renderSlot }) {
      return renderSlot("main.blueprint", { leftOpen, leftWidth, leftSide, leftAtTop, onSelectNode, onNodeDocument, onOpenNodeTab, onProjectChange, hideWorkbenchToolbar, projectName, projectPath, onNeedProject, homeProjects, onOpenProject, onToggleStar, onTrashProject, onEditProject, templateDraft, onTemplateDraft, blankPage, onBlankPage, setAddNodeTab });
    }
    const inject = ["slots", "uiWorkspace"];
    function apply(ctx) {
      ctx.effect(() => ctx.reflect.provide('blueprintQuestions', questionSource), 'blueprint-canvas: questions');
      ctx.effect(() => () => {
        stream?.close(); stream = undefined; questionProjection.dispose();
        for (const timer of refreshTimers.values()) clearTimeout(timer);
        refreshTimers.clear(); projects.clear(); listeners.clear(); runningVersions.clear();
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
