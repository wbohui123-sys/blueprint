// 外部节点（Codex、Claude Code）的页：和普通节点一样的对话流（11-25、11-26）。原来的「任务与执行记录」页 11-26 撤了。
function BlueprintExternalRun({ node, pin = null, active = true, ...actions }) {
    if (!node) return h('div', { className: 'bpx-page bpx-empty' }, 译('未选中节点'));
    // Codex 节点（11-25 用户：「外置节点为什么不能设计成普通节点的对话流呢？」「先做 Codex，照这个做」）、Claude Code 节点（11-26「Claude Code 节点也照这个做」）：
    // 和普通节点一样的对话流，两家记的是同一种 对话.jsonl。
    return h(BlueprintCodexChat, { key: JSON.stringify([node.root, node.id, node.外部?.执行者 || node.类型]), node, pin, active, onOpenFile: actions.onOpenFile, onOpenMaterial: actions.onOpenMaterial, onOpenBranch: actions.onOpenBranch });
}

/* ── Codex 节点的对话页（11-25）：照 `Codex对话`（defaults 外部agent/Codex会话.js 记的 对话.jsonl）画——你的话在右、Codex 的话在左，
   命令、改文件、图、查折成一行一行的小字（能展开），改的文件和图能「看」；最终出错醒目一行；重试用末尾的实时状态。
   底下一个输入框，随时能发（走 对节点说：没在做就开一轮，在做就插进这一轮）。在做时每 2 秒重读，不在做 5 秒。 ── */
const Codex首行 = 文 => String(文 || '').split('\n').map(行 => 行.trim()).find(Boolean) || '';
/** 外部 Agent 的本地路径和文件廊用同一个键。Windows 只在比对项目根时忽略大小写。 */
function Codex相对(根, 路) {
    let r = String(根 || ''), p = String(路 || '');
    const win = /^(?:[a-z]:[\\/]|[\\/]{2}[^\\/])/i.test(r);
    if (win) {
        try { p = decodeURIComponent(p); } catch { return ''; }
        r = r.replace(/\\/g, '/');
        p = p.replace(/\\/g, '/');
    }
    const 前缀 = r.replace(/\/+$/, '') + '/';
    if (r && (win ? p.toLowerCase().startsWith(前缀.toLowerCase()) : p.startsWith(前缀))) p = p.slice(前缀.length);
    if (!win || /^(?:\/|[a-z][a-z\d+.-]*:)/i.test(p)) return p;
    const 段们 = [];
    for (const 段 of p.split('/')) {
        if (!段 || 段 === '.') continue;
        if (段 === '..') {
            if (!段们.length) return p;
            段们.pop();
        } else 段们.push(段);
    }
    return 段们.join('/');
}
const 项目外 = 路 => !路 || /^(?:\/|[a-z][a-z\d+.-]*:)|(?:^|\/)\.\.(?:\/|$)|[\0\r\n]/i.test(路);
const Codex文件名 = 路 => String(路 || '').split(/[\\/]/).filter(Boolean).at(-1) || String(路 || '');
/** 链接里的本地路径常带行号（11-26 截图：`设计/03-空间与六幕.md:21` 打开说文件不存在）：`a.md:21`、`a.md:21:5`、`a.md#L21`、`a.md#L21-L30` 拆成 { 路, 行 }。 */
function Codex路行(路) {
    const p = String(路 || '').trim(), m = /^(.+?)(?:#L(\d+)(?:C\d+)?(?:-L?\d+(?:C\d+)?)?|:(\d+)(?::\d+)?)$/.exec(p);
    if (!m) return { 路: p };
    const 行 = Number(m[2] || m[3]);
    return { 路: m[1], ...(行 > 0 ? { 行 } : {}) };
}
/** Codex 话里夹的内嵌组件（11-26 截图）：U+E200 名字 U+E202 JSON U+E201，是 ChatGPT 的插件让它在 App 里内嵌东西（visualize 内嵌一张 HTML 图），
    Codex 从 ~/.codex/plugins 读到的。拆成 [{ 文 } | { 指令, 参数, 完 }]；没收尾的（还在往外吐）完 为 false，三个私用区字符不留在正文里。 */
function Codex拆指令(文) {
    const s = String(文 || ''), 段们 = [];
    let at = 0;
    for (;;) {
        const i = s.indexOf('', at);
        if (i < 0) { 段们.push({ 文: s.slice(at) }); break; }
        段们.push({ 文: s.slice(at, i) });
        const j = s.indexOf('', i + 1), 体 = j < 0 ? s.slice(i + 1) : s.slice(i + 1, j), k = 体.indexOf('');
        let 参数 = null;
        if (k >= 0) try { 参数 = JSON.parse(体.slice(k + 1)); } catch { 参数 = null; }
        段们.push({ 指令: (k < 0 ? 体 : 体.slice(0, k)).trim(), 参数, 完: j >= 0 });
        if (j < 0) break;
        at = j + 1;
    }
    return 段们.map(段 => 段.指令 === undefined ? { 文: 段.文.replace(/[-]/g, '') } : 段).filter(段 => 段.指令 !== undefined || 段.文.trim());
}
/** 内嵌组件里点名的文件：visualize 的 path。 */
const Codex指令文件 = 段 => 段?.指令 === 'visualize' && typeof 段.参数?.path === 'string' && 段.参数.path.trim() ? 段.参数.path : '';

/** 这个节点是哪家：Claude Code 节点照 claude，别的（Codex）照 codex。 */
const 外部家Of = node => node?.外部?.ACP ? { 谁: node.外部.ACP, 名: node.外部.执行者, 角标: String(node.外部.短名 || node.外部.执行者 || '').toUpperCase(), ACP: true }
    : node?.类型 === 'claude-code' || node?.外部?.执行者 === 'Claude Code' ? { 谁: 'claude', 名: 'Claude Code', 角标: 'CLAUDE CODE' } : { 谁: 'codex', 名: 'Codex', 角标: 'CODEX' };
/** 一条记录里点到的项目文件（相对项目）：改的文件（删掉的不算）、出的图、它话里链出来和用反引号点名的。 */
function Codex条文件(条, 根, 回答者) {
    const 们 = 条.类 === '改文件' ? (条.文件们 || []).filter(x => x.改法 !== 'delete').map(x => x.路径)
        : 条.类 === '图' ? [条.文件]
        : 条.类 === '话' && 条.谁 === 回答者 ? Codex拆指令(条.文).flatMap(段 => 段.指令 !== undefined ? [Codex指令文件(段)]
            : [...段.文.matchAll(/\]\s*\(<([^>\n]+)>\)|\]\s*\(([^)\s]+)\)|`([^`\n]+)`/g)].map(m => m[1] || m[2] || m[3])) : [];
    return 们.map(路 => Codex相对(根, Codex路行(路).路.replace(/^\.\//, ''))).filter(路 => !项目外(路));
}
/** 对话里改过、新建过的项目文件（删掉那条不算）、出的图和内嵌组件点名的文件，要查还在不在的。 */
function Codex改过的(条们, 根) {
    return [...new Set((条们 || []).flatMap(条 => 条.类 === '改文件' ? (条.文件们 || []).filter(x => x.改法 !== 'delete').map(x => Codex相对(根, x.路径))
        : 条.类 === '图' ? [Codex相对(根, 条.文件)]
        : 条.类 === '话' ? Codex拆指令(条.文).map(Codex指令文件).filter(Boolean).map(路 => Codex相对(根, Codex路行(路).路)) : []))]
        .filter(路 => !项目外(路));
}
/** 打开对话里点到的文件：带行号的去掉行号再找，能跳就跳到那一行（dsh 的预览认 line）；项目里的绝对路径换成相对的。 */
function Codex打开(根, 路, onOpenFile) {
    const { 路: 净, 行 } = Codex路行(路);
    const 相对 = Codex相对(根, 净.replace(/^\.\//, ''));
    if (!项目外(相对)) return onOpenFile?.(相对, 行 ? { line: 行 } : undefined);
}
/** 内嵌组件不露原文：visualize 点名了文件的画成一行「看图：名字」，点了照别的文件一样打开；认不出的只说一句这里显示不了；还没吐完的先不画。 */
function Codex内嵌行(段, j, { 根, 家名, 删了, 看 }) {
    const 路 = Codex指令文件(段) ? Codex相对(根, Codex路行(Codex指令文件(段)).路) : '';
    if (!路) return 段.完 ? h('div', { key: j, className: 'bpx-c-tool is-flat is-muted bpx-c-embed' }, h('span', {}, 译('（{who} 的一个内嵌组件，这里显示不了）', { who: 家名 }))) : null;
    const 名 = 译('看图：{name}', { name: Codex文件名(路) });
    if (删了?.has(路)) return h('div', { key: j, className: 'bpx-c-tool is-flat is-gone bpx-c-embed' }, h('span', { title: 路 }, 名), h('span', { className: 'bpx-c-gone' }, 译('已删除')));
    if (!看 || 项目外(路)) return h('div', { key: j, className: 'bpx-c-tool is-flat bpx-c-embed' }, h('span', { title: 路 }, 名));
    return h('div', { key: j, className: 'bpx-c-tool is-flat bpx-c-embed' }, h('button', { type: 'button', className: 'bpx-c-embed-open', title: 路, onClick: () => void 看(路) }, 名, h('span', { 'aria-hidden': true }, ' ↗')));
}
/** 对话里的一张文件卡（和普通节点对话里的同一种卡：图直接显示，文档露开头几行）。 */
// 卡上的「启动」「打开」「定位文件」和普通节点对话里的卡同一套规则（onOpenMaterial → 项目服务 openBlueprintMaterial → 打开对话材料）：
// 能启动的启动、交给系统的交给系统、该看的进文件页（11-26 用户截图：卡上写「启动」，点了却显示 .command 的源码）。没接上的照旧进文件页。
function Codex开卡(it, { onOpenMaterial, onOpen }) {
    return onOpenMaterial ? onOpenMaterial(it) : onOpen?.(it.path);
}
function BlueprintCodexFileCard({ item, onOpen, onOpenMaterial }) {
    const host = react.useRef(null), [error, setError] = react.useState('');
    const itemKey = JSON.stringify(item);
    react.useLayoutEffect(() => mountBlueprintArtifactCard(host.current, item, {
        compact: true, previewURL: 对话材料预览,
        openFile: it => { setError(''); Promise.resolve().then(() => Codex开卡(it, { onOpenMaterial, onOpen })).then(done => { if (done?.revealed) setError(译('电脑上没有能打开它的应用，已在文件夹里选中它')); }, failure => setError(failure?.message || String(failure))); }
    }), [itemKey, !!onOpenMaterial]);
    return h('div', { className: 'bp-chat-material' }, h('div', { ref: host }), error ? h('div', { className: 'bp-file-error', role: 'alert' }, error) : null);
}

function Codex工具状态(状态) {
    switch (状态) {
        case '待执行': return 译('待执行');
        case '执行中': return 译('执行中');
        case '完成': return 译('完成');
        case '失败': return 译('失败');
        case '中断': return 译('中断');
        default: return 状态;
    }
}

function BlueprintCodexChat({ node, pin, active = true, onOpenFile, onOpenMaterial, onOpenBranch }) {
    use界面语言(react);
    const 家 = 外部家Of(node);
    // Codex、Claude Code 自己开的队员（11-27，编号 N5.1）：对话记在同一种 对话.jsonl（平台 Codex对话 按队员编号读），在不在做照图纸的树（队员表）；
    // 没有模型、附件、额度，输入框只说话（对节点说、暂停带队员编号，后台照它那一家的规矩送）。
    const 是队员 = !!node.队员;
    const [条们, set条们] = react.useState(null), [头, set头] = react.useState(null), [错, set错] = react.useState('');
    const [权限们, set权限们] = react.useState([]), [权限处理中, set权限处理中] = react.useState(false);
    const [再读, set再读] = react.useState(0), [材料, set材料] = react.useState(() => new Map()), [附件料, set附件料] = react.useState(() => new Map());
    const 滚 = react.useRef(null), 贴底 = react.useRef(true), 读过的夹 = react.useRef(new Set());
    const [分支操作, set分支操作] = react.useState(null);
    const 分叉中 = react.useRef(false), 还在看 = react.useRef(true);
    const 读取中 = react.useRef(null), 版本 = react.useRef(0);
    react.useEffect(() => { 还在看.current = true; return () => { 还在看.current = false; }; }, []);
    const 平台 = async (要, signal) => {
        const r = await fetch('/studio/api/platform', { method: 'POST', credentials: 'same-origin', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...要, 项目: node.root }) });
        const d = await r.json().catch(() => null);
        if (!d?.ok || d.value?.ok === false) throw new Error(d?.value?.message || d?.message || 译('没办成'));
        return d.value ?? d;
    };
    const 分叉 = async 截至 => {
        if (分叉中.current || 读取中.current?.signal.aborted) return;
        const 本版 = 版本.current;
        分叉中.current = true;
        set分支操作({ 截至, 等待: true });
        try {
            const 新 = await 平台({ 动作: '外部对话分支', 上一层: node.id, 截至 });
            if (还在看.current && 本版 === 版本.current) { set分支操作(null); onOpenBranch?.(新); }
        } catch (error) {
            if (还在看.current && 本版 === 版本.current) set分支操作({ 截至, 错: error?.message || 译('没办成') });
        } finally { if (本版 === 版本.current) 分叉中.current = false; }
    };
    react.useEffect(() => {
        if (!active) { set权限们([]); set头(null); return; }
        const controller = 读取中.current = new AbortController(), { signal } = controller;
        const 读 = async (api, query) => {
            const response = await fetch('/studio/api/' + api + '?' + new URLSearchParams({ session: node.root, ...query }),
                { credentials: 'same-origin', cache: 'no-store', signal });
            return response.json();
        };
        // 三路各自等自己的上次请求结束。慢文件夹既不拦首条对话，也不会积压下一轮请求。
        let 在跑 = false, 概况, 运行进度, 头签, 条签, 权限签, 材料签;
        const 轮询 = (快, 请求) => {
            let timer, 正读 = false;
            const 安排 = () => {
                if (signal.aborted || 正读) return;
                clearTimeout(timer);
                timer = setTimeout(刷新, 在跑 && !document.hidden ? 快 : 5000);
            };
            const 刷新 = async () => {
                if (signal.aborted || 正读) return;
                clearTimeout(timer);
                正读 = true;
                try { if (!document.hidden) await 请求(); }
                catch { /* 概况和材料失败不覆盖对话，下一轮各自重试。 */ }
                finally { 正读 = false; 安排(); }
            };
            return { 刷新, 安排, 取消: () => clearTimeout(timer) };
        };
        const 更新运行 = () => {
            const 新 = !!(运行进度 || 概况?.在跑);
            if (新 && !在跑) {
                在跑 = true;
                // 对话先于概况到达时，及时从空闲轮询切回运行节奏。
                for (const 路 of 读取们) 路.安排();
            }
            在跑 = 新;
            const 值 = { ...概况, 在跑, 运行进度 }, 签 = JSON.stringify(值);
            if (签 !== 头签) {
                头签 = 签;
                if (概况) set头(值);
                else set头(旧 => ({ ...旧, ...值 }));
            }
        };
        const 对话 = 轮询(是队员 ? 2000 : 550, async () => {
            const 上次 = 运行进度;
            try {
                const 值 = await 平台({ 动作: 'Codex对话', 编号: node.id }, signal);
                if (signal.aborted) return;
                if (!Array.isArray(值?.条们)) throw new Error(译('暂时无法读取对话记录'));
                const 正文 = JSON.stringify(值.条们), 权限 = JSON.stringify(值.权限们 || []);
                if (正文 !== 条签) { 条签 = 正文; set条们(值.条们); }
                if (权限 !== 权限签) { 权限签 = 权限; set权限们(值.权限们 || []); }
                set错('');
                运行进度 = 是队员 ? undefined : 值.运行进度;
            } catch (error) {
                if (signal.aborted) return;
                运行进度 = undefined;
                权限签 = undefined;
                set权限们([]);
                set错(error?.message || 译('暂时无法读取对话记录'));
            }
            更新运行();
            if (上次 && !运行进度) void 状态.刷新();
        });
        const 状态 = 轮询(2000, async () => {
            const 结果 = 是队员 ? { ok: true, value: { 在跑: 队员Of(node.root, node.id)?.状态 === '在做' } }
                : await 读('external-run', { id: node.id, 视图: '工作' });
            if (signal.aborted || !结果?.ok) return;
            概况 = 结果.value;
            更新运行();
        });
        const 文件 = 轮询(2000, async () => {
            const 料 = await 读('materials', { view: 'live', scope: 'self', path: '', offset: '0', limit: '200', query: '', kind: '', id: String(node.id) });
            if (signal.aborted || !料?.ok) return;
            const 签 = JSON.stringify(料.items || []);
            if (签 !== 材料签) { 材料签 = 签; set材料(new Map((料.items || []).map(x => [x.path, x]))); }
        });
        const 读取们 = [对话, 状态, 文件];
        const 关 = () => { controller.abort(); for (const 路 of 读取们) 路.取消(); };
        const 可见性变化 = () => {
            if (document.hidden) { 关(); set权限们([]); }
            else set再读(n => n + 1);
        };
        document.addEventListener?.('visibilitychange', 可见性变化);
        for (const 路 of 读取们) void 路.刷新();
        return () => { 关(); document.removeEventListener?.('visibilitychange', 可见性变化); };
    }, [node.root, node.id, 是队员, 再读, active]);
    // 同一节点的版本共用编号。先阻止旧响应回写，保留输入框，重新核对所选版本。
    react.useEffect(() => {
        const 听 = e => {
            if (e.detail?.root !== node.root || String(e.detail?.id) !== String(node.id)) return;
            读取中.current?.abort();
            版本.current++;
            贴底.current = true;
            读过的夹.current.clear();
            分叉中.current = false;
            set权限处理中(false);
            set条们(null); set头(null); set权限们([]); set错(''); set分支操作(null);
            set材料(new Map()); set附件料(new Map());
            set再读(n => n + 1);
        };
        window.addEventListener('blueprint:external-reload', 听);
        return () => window.removeEventListener('blueprint:external-reload', 听);
    }, [node.root, node.id]);
    react.useEffect(() => {
        const changed = event => {
            const { root, id, patch } = event.detail || {};
            if (root !== node.root || String(id) !== String(node.id) || !patch || !Object.hasOwn(patch, '外部模型')) return;
            set头(previous => ({ ...previous, 选模型: patch.外部模型 })); set再读(value => value + 1);
        };
        window.addEventListener('blueprint-node-information-changed', changed);
        return () => window.removeEventListener('blueprint-node-information-changed', changed);
    }, [node.root, node.id]);
    // 新内容来了、原来就在底下：跟到底（和普通对话一样）。
    const 记位置 = () => { const 区 = 滚.current; 贴底.current = !区 || 区.scrollHeight - 区.scrollTop - 区.clientHeight < 40; };
    react.useLayoutEffect(() => { const 滚区 = 滚.current; if (active && 滚区 && 贴底.current) 滚区.scrollTop = 滚区.scrollHeight; }, [active, 条们, 头?.在跑, 材料, 附件料, 权限们]);
    // 你发的附件（存在 素材/Brief/…）：按所在文件夹读一次文件卡要的信息，画在你那句话下面（11-26）。
    react.useEffect(() => {
        const signal = 读取中.current?.signal;
        if (!active || !signal || signal.aborted) return;
        const 夹们 = new Set((条们 || []).flatMap(条 => 条.谁 === '你' ? (条.附件们 || []).map(x => String(x.path || '').split('/').slice(0, -1).join('/')) : []));
        for (const 夹 of 夹们) {
            if (!夹 || 读过的夹.current.has(夹)) continue;
            读过的夹.current.add(夹);
            const 放弃 = () => 读过的夹.current.delete(夹);
            signal.addEventListener('abort', 放弃, { once: true });
            void fetch('/studio/api/materials?' + new URLSearchParams({ session: node.root, view: 'assets', path: 夹, offset: '0', limit: '200', query: '', kind: '' }),
                { credentials: 'same-origin', cache: 'no-store', signal }).then(r => r.json()).then(料 => {
                if (signal.aborted || !料?.items?.length) return;
                signal.removeEventListener('abort', 放弃);
                set附件料(was => { const 新 = new Map(was); for (const x of 料.items) 新.set(x.path, x); return 新; });
            }).catch(() => {});
        }
    }, [条们, node.root, active, 再读]);
    // 改过、后来被删掉的文件（11-26，和普通节点对话一样）：打开这页时查一次，不在的写「已删除」、不给「看」。
    const 查文件 = react.useMemo(() => 文件查询(node.root), [node.root, node.id]);
    const 改过的 = react.useMemo(() => Codex改过的(条们, node.root), [条们, node.root]);
    const 删了 = use已删文件(改过的, 查文件);
    const 发了 = () => { 贴底.current = true; set再读(n => n + 1); };
    const 回权限 = async (请求, 选项) => {
        if (权限处理中 || 读取中.current?.signal.aborted) return;
        const 本版 = 版本.current;
        set权限处理中(true);
        try {
            await 平台({ 动作: 'ACP权限', 编号: node.id, 请求, 选项 });
            if (本版 !== 版本.current || !还在看.current) return;
            set权限们(旧 => 旧.filter(项 => 项.id !== 请求)); 发了();
        } catch (error) { if (本版 === 版本.current && 还在看.current) set错(error.message); }
        finally { if (本版 === 版本.current && 还在看.current) set权限处理中(false); }
    };
    const 看 = 路 => Promise.resolve().then(() => Codex打开(node.root, 路, onOpenFile)).catch(failure => set错(failure?.message || 译('文件暂时打不开，可能还在写入，请稍后重试。')));
    // 项目外的（Codex 生成的图先落在 ~/.codex 里）打不开，不给「看」；它拷进项目的那份在文件廊里。
    // 码：Codex 给退出码（数），Claude Code 只说出没出错（'出错'）。
    const 坏码 = 码 => 码 != null && 码 !== 0;
    const 码字 = 码 => typeof 码 === 'number' ? 译('退出码 {n}', { n: 码 }) : 译('出错');
    const 看钮 = 路 => 删了.has(Codex相对(node.root, 路)) ? h('span', { className: 'bpx-c-gone', title: 译('这个文件已经删掉了') }, 译('已删除'))
        : onOpenFile && !项目外(Codex相对(node.root, 路)) ? h('button', { type: 'button', className: 'bpx-c-see', onClick: () => void 看(路), title: 路 }, 译('看')) : null;
    const 内嵌行 = (段, j) => Codex内嵌行(段, j, { 根: node.root, 家名: 家.名, 删了, 看: onOpenFile ? 看 : null });
    // 用户插话不代表网络已经恢复。只看 Agent 的进展、结束和错误，且只看本轮。
    const 最新进展 = 头?.在跑 ? 条们?.findLast(条 => (条.谁 === 家.谁 && (!条.流式 || 头.运行进度?.阶段 !== '重试')) || ['错', '停', '结束'].includes(条.类)) : null;
    const 重试 = 最新进展?.类 === '错' && 最新进展.再试 && !(Date.parse(最新进展.at) < Date.parse(头.startedAt)) ? 最新进展 : null;
    const 重连 = 重试?.文?.match(/^Reconnecting(?:\.{3}|…)\s*(\d+\/\d+)?\s*$/i);
    const 工具名们 = 头?.运行进度?.工具名们 || [];
    const 进度字 = {
        连接: () => 译('正在连接 {name}…', { name: 家.名 }), 等待: () => 译('等待模型响应…'), 思考: () => 译('正在思考…'), 输出: () => 译('正在输出…'), 保存: () => 译('正在保存本轮…'),
        授权: () => 译('等待工具授权…'), 等待工具: () => 译('等待工具启动…'), 重试: () => 译('正在重试…'),
        工具: () => 工具名们.length === 1 && 工具名们[0] ? 译('正在运行 {name}…', { name: 工具名们[0] }) :
            工具名们.length > 1 ? 译('正在运行 {count} 个工具…', { count: 工具名们.length }) : 译('正在运行工具…'),
    }[头?.运行进度?.阶段]?.();
    const 状态字 = 重连?.[1] ? 译('正在重连… {count}', { count: 重连[1] }) : 重连 ? 译('正在重连…') : 重试 ? 译('正在重试…') : 进度字 || 译('进行中…');
    const 行 = (条, i) => {
        const 键 = 条.步骤ID || i + ':' + 条.at;
        if (条.类 === '话' && 条.谁 === '你') {
            // 带的附件画成和普通节点一样的文件卡（读不到卡的信息先画一个名字小条，点了照样打开）。
            const 附 = (条.附件们 || []).filter(x => x?.path);
            return h('div', { key: 键, className: 'bpx-c-you' }, 条.文 ? h('div', { className: 'bpx-c-bubble' }, 条.文) : null,
                附.length ? h('div', { className: 'bp-chat-materials bpm-artifacts bpx-c-you-files' }, 附.map(x => 附件料.get(x.path)
                    ? h(BlueprintCodexFileCard, { key: x.path, item: 附件料.get(x.path), onOpen: 路 => onOpenFile?.(路), onOpenMaterial })
                    : h('button', { key: x.path, type: 'button', className: 'bpx-c-att', title: x.path, onClick: () => void 看(x.path) }, x.name || Codex文件名(x.path)))) : null);
        }
        if (条.类 === '话' && 条.谁 === 家.谁) {
            const 段们 = Codex拆指令(条.文), 开 = onOpenFile ? 路 => void 看(路) : null;
            if (!段们.some(段 => 段.指令 !== undefined)) return h('div', { key: 键, className: 'bpx-c-it' }, h(BlueprintNodeText, { source: 条.文 || '', onOpen: 开 }));
            return h('div', { key: 键, className: 'bpx-c-it' }, 段们.map((段, j) => 段.指令 === undefined ? h(BlueprintNodeText, { key: j, source: 段.文, onOpen: 开 }) : 内嵌行(段, j)));
        }
        // 带队的节点交代给队员的话（11-27）：整段摆出来，上面一行小字「带队的说」。
        if (条.类 === '话' && 条.谁 === '带队') return h('div', { key: 键, className: 'bpx-c-lead' }, h('span', { className: 'bpx-c-lead-who' }, 译('带队的说')),
            h('div', { className: 'bpx-c-lead-text' }, h(BlueprintNodeText, { source: 条.文 || '' })));
        // 点开始送的就是两个字：停着的节点「继续」（11-28），没跑过的「开始」（11-30）。平平一行，和「停下」同样子；别的系统话照旧可展开。
        if (条.类 === '话' && String(条.文 || '').trim() === '继续') return h('div', { key: 键, className: 'bpx-c-tool is-flat is-muted' }, h('span', {}, 译('继续')));
        if (条.类 === '话' && String(条.文 || '').trim() === '开始') return h('div', { key: 键, className: 'bpx-c-tool is-flat is-muted' }, h('span', {}, 译('开始')));
        if (条.类 === '话') return h('details', { key: 键, className: 'bpx-c-tool' }, h('summary', {}, 译('系统发给它：{text}', { text: Codex首行(条.文).slice(0, 60) })), h('pre', {}, 条.文));
        if (条.类 === '命令') return h('details', { key: 键, className: 'bpx-c-tool', 'data-bad': 坏码(条.码) ? '' : undefined },
            h('summary', {}, 译('跑命令'), ' ', h('code', {}, Codex首行(条.文).slice(0, 80)), 坏码(条.码) ? h('span', { className: 'bpx-c-code' }, 码字(条.码)) : null),
            h('pre', {}, 条.文));
        if (条.类 === '工具过程') {
            const 工具们 = 条.工具们 || [], 有失败 = 工具们.some(项 => 项.状态 === '失败');
            return h('details', { key: 键, className: 'bpx-c-tool', 'data-bad': 有失败 ? '' : undefined },
                h('summary', {}, 译('调用工具 {count} 次', { count: 工具们.length })),
                h('ul', {}, 工具们.map((项, 序) => h('li', { key: 序 }, h('code', {}, 项.名 || 译('工具')), h('span', {}, Codex工具状态(项.状态))))));
        }
        if (条.类 === '改文件') {
            const 们 = 条.文件们 || [], 名 = 们.map(x => Codex文件名(x.路径)).join('、');
            const 法 = x => x.改法 === 'add' ? 译('新建') : x.改法 === 'delete' ? 译('删了') : 译('改了');
            return h('details', { key: 键, className: 'bpx-c-tool' }, h('summary', {}, 们.length === 1 ? `${法(们[0])} ${名}` : 译('改了 {n} 个文件：{names}', { n: 们.length, names: 名 }),
                们.length === 1 && 们[0].改法 !== 'delete' && 删了.has(Codex相对(node.root, 们[0].路径)) ? h('span', { className: 'bpx-c-gone' }, 译('已删除')) : null),
                h('ul', {}, 们.map(x => h('li', { key: x.路径, className: x.改法 !== 'delete' && 删了.has(Codex相对(node.root, x.路径)) ? 'is-gone' : undefined },
                    h('span', {}, 法(x), ' ', h('code', {}, Codex相对(node.root, x.路径))), x.改法 === 'delete' ? null : 看钮(x.路径)))));
        }
        // 出的图（11-26 起拷进项目 素材/AI生成/，记的是项目里的路径）：这一行不写字，就地摆图片卡（下面 卡在 那里摆）；旧记录还在 ~/.codex 的照旧一行字。
        if (条.类 === '图') return 项目外(Codex相对(node.root, 条.文件)) ? h('div', { key: 键, className: 'bpx-c-tool is-flat' }, h('span', {}, 译('出了一张图：{name}', { name: Codex文件名(条.文件) })), 看钮(条.文件)) : null;
        if (条.类 === '查') return h('div', { key: 键, className: 'bpx-c-tool is-flat' }, h('span', {}, 译('搜：{q}', { q: 条.文 })));
        if (条.类 === '错') return 条.再试 ? null : h('div', { key: 键, className: 'bpx-c-bad', role: 'note' }, 译('出错了：{text}', { text: 条.文 }));
        if (条.类 === '停') return h('div', { key: 键, className: 'bpx-c-tool is-flat is-muted' }, h('span', {}, 条.文 === '停下' ? 译('停下') : 条.文));
        if (条.类 === '结束' && 条.状态 === 'failed') {
            const 上条 = 条们[i - 1];
            if (上条?.类 === '错' && !上条.再试 && 上条.文 && (!条.文 || 条.文 === 上条.文)) return null;
            return h('div', { key: 键, className: 'bpx-c-bad', role: 'note' }, 条.文 ? 译('这一轮没做成：{text}', { text: 条.文 }) : 译('这一轮没做成'));
        }
        if (!是队员 && 条.类 === '结束' && 条.状态 === 'completed' && 条.at && (!家.ACP || 条.分叉锚)) {
            const 当前 = 分支操作?.截至 === 条.at ? 分支操作 : null;
            return h('div', { key: 键, className: 'bpx-c-fork' },
                h('button', { type: 'button', disabled: !!分支操作?.等待, onClick: () => void 分叉(条.at) }, 当前?.等待 ? 译('正在建…') : 译('分叉')),
                当前?.错 ? h('span', { role: 'alert' }, 当前.错) : null);
        }
        return null;
    };
    // 每个文件只摆一次，摆在最后点到它的那一条下面（同一个文件改了几次，看到的是最后那次之后）。
    // 出的图例外（11-26 用户：「能不能他生一张就能看一张」）：摆在出图那一行，出一张摆一张，后面话里再点到也不挪；文件廊的信息还没读到时先用记录里的路径画卡。
    const { 卡在, 图卡 } = react.useMemo(() => {
        const 卡在 = {}, 图卡 = new Map(), 最后 = new Map();
        条们?.forEach((条, i) => {
            if (条.类 === '图' && !项目外(Codex相对(node.root, 条.文件))) { const 路 = Codex相对(node.root, 条.文件); if (!图卡.has(路)) 图卡.set(路, { i, at: 条.at }); return; }
            for (const 路 of Codex条文件(条, node.root, 家.谁)) if (!图卡.has(路)) 最后.set(路, i);
        });
        for (const [路, { i }] of 图卡) (卡在[i] ||= []).push(路);
        for (const [路, i] of 最后) if (!图卡.has(路)) (卡在[i] ||= []).push(路);
        return { 卡在, 图卡 };
    }, [条们, node.root, 家.谁]);
    const 卡料 = 路 => 材料.get(路) || (图卡.has(路) ? { path: 路, id: 路, title: Codex文件名(路), kind: 'image', opening: 'preview', session: node.root, modified: Date.parse(图卡.get(路).at) || Date.now(), history: [],
        ...(删了.has(路) ? { available: false, unavailableReason: 译('这个文件已经删掉了') } : { available: true }) } : null);
    const 员 = 是队员 ? 队员Of(node.root, node.id) : null, 带队号 = 员?.带队 || String(node.id).split('.').slice(0, -1).join('.');
    // Codex 的队员（11-28 用户：「codex 的 team 去掉暂停开始按钮」）：Codex 不让外面直接给它的队员送话（会报 direct app-server input is not allowed），
    // 所以这里不放输入框，只说一句它归谁管；停带队的会连它一起停。照「由」认，不看卡头字。
    const Codex队员 = 是队员 && (员?.由 || node.由) === 'codex';
    const 小字 = 是队员 ? 译('{id} 开的队员', { id: 带队号 }) : 头 ? [头.model, 头.effort, 头.在跑 && 头.用时 != null ? 译('进行中 · 已用 {time}', { time: 时长文(头.用时) }) : ''].filter(Boolean).join(' · ') : '';
    return h('div', { className: 'bpx-page bpx-codex' },
        小字 ? h('div', { className: 'bpx-c-head' }, h('span', { className: 'bpx-xtag' }, 家.角标), h('span', {}, 小字)) : null,
        h('div', { ref: 滚, onScroll: 记位置, className: 'bpx-scroll', 'data-conversation-scroll': '' }, h('div', { className: 'bpx-content bpx-c-flow' },
            pin,
            条们 == null ? h('p', { className: 'bpx-empty-line', role: 'status' }, 错 || 译('正在读取…'))
                : !条们.length && !头?.在跑 ? h('p', { className: 'bpx-empty-line' }, Codex队员 ? 译('还没有对话。') : 译('还没有对话。在下面对它说第一句，它就开始做。')) : 条们.flatMap((条, i) => {
                    const 卡们 = (卡在[i] || []).map(卡料).filter(Boolean);
                    return [行(条, i), 卡们.length ? h('div', { key: 'm' + i, className: 'bp-chat-materials bpm-artifacts' }, 卡们.map(item => h(BlueprintCodexFileCard, { key: item.path, item, onOpen: 路 => onOpenFile?.(路), onOpenMaterial }))) : null];
                }),
            权限们.map(请求 => h('div', { key: 请求.id, className: 'bpx-c-tool', role: 'group', 'aria-label': 译('需要权限') },
                h('strong', null, 请求.标题), 请求.详情 ? h('pre', null, 请求.详情) : null,
                h('div', { className: 'bpx-c-fork' },
                    请求.options.map(项 => h('button', { key: 项.optionId, type: 'button', disabled: 权限处理中,
                        onClick: () => void 回权限(请求.id, 项.optionId) }, 项.name)),
                    h('button', { type: 'button', disabled: 权限处理中, onClick: () => void 回权限(请求.id, null) }, 译('取消'))))),
            头?.在跑 ? h('div', { className: 'bpx-c-now', role: 'status', 'data-retrying': 重试 ? '' : undefined, title: 重试?.文 }, 状态字) : null)),
        Codex队员 ? h('p', { className: 'bpx-empty-line bpx-c-ruled' }, 译('它归 {id} 管：有话跟 {id} 说，停 {id} 会连它一起停。', { id: 带队号 }))
        : h(BlueprintExternalComposer, { 家, 头, 平台, 根: node.root, 编号: node.id, 发了, 错: 条们 != null ? 错 : '', ...(家.ACP ? { 只说话: true, 套: true } : {}), ...(是队员 ? { 只说话: true, 套: true,
            // Claude Code 的队员只听带它的那个：话送给带队的节点转达（后台 Claude队员说），框里先说一声。
            ...(家.谁 === 'claude' ? { 占位: 译('话会交给带队的 {id} 转达', { id: 带队号 }) } : {}) } : {}) }));
}

/* ── 外部节点对话页底下的输入框（11-26 用户：「我希望 codex 和 Claude codex 的输入框类似普通节点，也包含附件选模型与强度功能」；
   返工：「怎么和原系统的设计还不一样了！我和你说要一样的。……新的输入框的位置大小比例更好，但是旧的输入框内更好，二者结合一下」）：
   框里面直接用普通节点那个 dsh 原生输入框的类（打包时生成的前缀各版本不同，页面里从已载入的样式表认出来：输入框那组认 `_cardWorkspaceTrigger`，
   模型按钮那组认 `_triggerEffort`），结构照它排：卡 › 字（滚动区 › 输入 ＋ 占位字）› 底栏（左「＋」｜右 模型按钮、发送）。外面再套一层 `.bp-chat-body` 和
   `[data-composer-seat]`，Blueprint 给普通节点输入框加的那几条（框线、发送键、各皮肤）也一样落上；位置和大小两边共用（框架.js）。认不出 dsh 的类时退回自己那套样子。
   附件和主页输入框同一套（插入、拖进来、粘贴图片；最多 20 个、合计 20 MB），随 对节点说 一起送；
   模型、强度一改就存成这个节点的（设外部模型，下一轮起用）。目录读 /api/subagents/models。
   在做、框里没字时发送键变停止键（和普通节点一样；11-26 用户：「codex 和 Claude code 无法停止」），点了走「暂停」。 ── */
const 外附件大小 = n => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.ceil(n / 1024) + ' KB';
const 外读base64 = file => new Promise((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => bad(r.error); r.readAsDataURL(file); });
let 外dsh类缓存 = null, 外dsh类时 = 0;
/** 从已载入的样式表认出 dsh 输入框（c）、模型按钮（m）两组类的前缀；认不出回空串。认出了就记住，认不出两秒后再认。 */
function 外dsh类() {
    if (外dsh类缓存?.c && 外dsh类缓存?.m) return 外dsh类缓存;
    if (外dsh类缓存 && Date.now() - 外dsh类时 < 2000) return 外dsh类缓存;
    const 找 = { c: '', m: '' };
    const 扫 = rules => { for (const r of rules || []) {
        if (找.c && 找.m) return;
        if (!r.selectorText) { if (r.cssRules) 扫(r.cssRules); continue; }
        let x;
        if (!找.c && (x = /\.([A-Za-z0-9_-]+?)_cardWorkspaceTrigger(?![A-Za-z0-9_-])/.exec(r.selectorText))) 找.c = x[1];
        if (!找.m && (x = /\.([A-Za-z0-9_-]+?)_triggerEffort(?![A-Za-z0-9_-])/.exec(r.selectorText))) 找.m = x[1];
    } };
    for (const sheet of document.styleSheets) { try { 扫(sheet.cssRules); } catch { /* 别处来的样式表读不了 */ } if (找.c && 找.m) break; }
    外dsh类缓存 = 找; 外dsh类时 = Date.now();
    return 找;
}
const 类们 = (...名) => 名.filter(Boolean).join(' ');
const 外图标 = {
    加: () => h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, strokeWidth: 1.3 }, h('path', { d: 'M8 2V14', stroke: 'currentColor' }), h('path', { d: 'M2 8H14', stroke: 'currentColor' })),
    下: cls => h('svg', { width: 14, height: 14, className: cls, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, strokeWidth: 1 }, h('path', { d: 'M4 6L7.29289 9.29289C7.68342 9.68342 8.31658 9.68342 8.70711 9.29289L12 6', stroke: 'currentColor' })),
    右: () => h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, strokeWidth: 1 }, h('path', { d: 'M6 4L9.29289 7.29289C9.68342 7.68342 9.68342 8.31658 9.29289 8.70711L6 12', stroke: 'currentColor' })),
    勾: () => h('svg', { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, strokeWidth: 1 }, h('path', { d: 'M2.25 8.5L5.49732 11.7473C5.90519 12.1552 6.57263 12.1344 6.95426 11.7018L13.75 4', stroke: 'currentColor' })),
    模型: cls => h('svg', { width: 16, height: 16, className: cls, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, strokeWidth: 1 },
        h('ellipse', { cx: 7.87, cy: 3.72, rx: 5.98, ry: 2.7, stroke: 'currentColor', strokeWidth: 1.3 }),
        h('path', { d: 'M1.9 3.7V11.7C1.9 13.2 4.6 14.8 7.9 14.8C8.4 14.8 8.9 14.76 9.4 14.7M13.85 3.7V8.3M1.9 7.7C1.9 9.2 4.6 10.7 7.9 10.7C8.3 10.7 8.7 10.68 9.05 10.64', stroke: 'currentColor', strokeWidth: 1.3 }),
        h('circle', { cx: 12.6, cy: 12.4, r: 1.9, stroke: 'currentColor' })),
    发: () => h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': true }, h('path', { fill: 'currentColor', d: 'M8.3125 0.980183C8.66767 1.0531 8.97902 1.20418 9.2627 1.43233C9.48724 1.61297 9.73029 1.85793 9.97949 2.10714L14.707 6.83468L13.293 8.24874L9 3.95577V15.0417H7V3.95577L2.70703 8.24874L1.29297 6.83468L6.02051 2.10714C6.26971 1.85793 6.51277 1.61297 6.7373 1.43233C6.97662 1.23986 7.28445 1.04402 7.6875 0.980183C7.8973 0.947006 8.1031 0.95516 8.3125 0.980183Z' })),
    停: () => h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': true }, h('rect', { x: 4, y: 4, width: 8, height: 8, fill: 'currentColor' })),
};
/* 额度圆环（11-27 用户：「能不能在 codex 节点的输入框的模型选择的地方左边，有一个额度剩余的标志？」「Claude Code 节点也加一个额度标志」；
   又定了样子：「额度剩余要做成一个圈的形式显示剩余额度，并有快没了之后变黄变红的效果，鼠标移上去显示剩余额度数值」）：
   Codex、Claude Code 共用这一个，各自喂数据（平台入口「读Codex额度」「读Claude额度」，后台存的是账户的那一份、不分节点）。
   一个小圆环、不写字：亮着的那段＝最短那个窗口（有 5 小时就是 5 小时）剩下的比例。剩不到 30% 变黄、不到 10% 变红；Claude Code 报 allowed_warning 至少黄，
   rejected 或 Codex 说用完了直接红。停上去才写数：每个窗口剩百分之几、什么时候重置。重置时间已经过了的窗口不算（那份是旧的）；读不到就不画。
   页面打开读一次、之后每分钟、做完一轮（在跑变了）再读；同一家的几个页面共用一份。 */
const 外额度们 = { codex: null, claude: null };
const 额度黄线 = 30, 额度红线 = 10;
/** 窗口多长：一周、N 天、N 小时、N 分钟（照窗口的分钟数，不写死哪个是 5 小时）。 */
function 外窗名(分钟) {
    if (!(分钟 > 0)) return 译('额度');
    if (分钟 === 10080) return 译('一周');
    if (分钟 % 1440 === 0) return 译('{n} 天', { n: 分钟 / 1440 });
    if (分钟 % 60 === 0) return 译('{n} 小时', { n: 分钟 / 60 });
    return 译('{n} 分钟', { n: 分钟 });
}
/** 按模型另算的窗口（Claude 的 Fable 一周，11-28）前面带模型名。 */
const 外窗全名 = w => w.名 ? w.名 + ' ' + 外窗名(w.分钟) : 外窗名(w.分钟);
const 外时刻 = ms => new Date(ms).toLocaleString(地区(), { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
/** 还算数的窗口：重置时间过了的那份是旧的，不算。 */
const 外现窗们 = (额, 现在 = Date.now()) => (额?.窗们 || []).filter(w => !(w.重置 && w.重置 <= 现在));
/** 停上去那几行：每个窗口一行（剩多少、什么时候重置）；快到上限、用完了另起一行。 */
function 外额度说明(额, 现在 = Date.now()) {
    const 行们 = 外现窗们(额, 现在).map(w => w.重置
        ? 译('{span}窗口剩 {n}%，{time} 重置', { span: 外窗全名(w), n: Math.round(w.剩), time: 外时刻(w.重置) })
        : 译('{span}窗口剩 {n}%', { span: 外窗全名(w), n: Math.round(w.剩) }));
    行们.push(...外额度提醒(额, 现在));
    return 行们.join('\n');
}
/** 圆环的颜色档：正常、黄、红。 */
/**
 * 一个窗口的颜色（11-28 用户：「怎么还剩 92% 是这个颜色」——一周窗口的提醒把 5 小时那个圆环也染黄了）：
 * 窗口自己带状态（Claude）就只看它自己；没带（Codex 只有整份的用完了）照整份的看。
 */
function 外窗档(w, 额) {
    if (!w) return '';
    if (!('状态' in w)) return 外额度档(w.剩, 额);
    if (w.状态 === 'rejected' || w.剩 < 额度红线) return 'red';
    if (w.状态 === 'allowed_warning' || w.剩 < 额度黄线) return 'yellow';
    return '';
}
/** 提醒那几行：窗口自己带状态就写明是哪个窗口；没带就照整份写一句。 */
function 外额度提醒(额, 现在 = Date.now()) {
    const 窗们 = 外现窗们(额, 现在);
    if (窗们.some(w => '状态' in w)) return 窗们.flatMap(w => w.状态 === 'rejected' ? [译('{span}窗口用完了，要等重置', { span: 外窗全名(w) })]
        : w.状态 === 'allowed_warning' ? [译('{span}窗口快到上限了', { span: 外窗全名(w) })] : []);
    return 额?.用完了 ? [译('额度用完了，要等重置')] : 额?.警告 ? [译('快到额度上限了')] : [];
}
function 外额度档(剩, 额) {
    if (额?.用完了 || 剩 < 额度红线) return 'red';
    if (额?.警告 || 剩 < 额度黄线) return 'yellow';
    return '';
}
/**
 * 读一家的额度（Codex／Claude Code 共用）：打开时读一次（存的不新鲜，后台单独起程序读一回），之后每分钟只看后台存的那份（不起程序；跑着的节点会更新它）。
 * `依` 变了再照第一次那样读一回（输入框：在跑变了＝做完一轮）。同一家的几处（几个对话页、顶栏）共用 外额度们。
 */
function use外额度(家, 平台, 依 = []) {
    const [额, set额] = react.useState(外额度们[家]);
    const 平台Ref = react.useRef(平台); 平台Ref.current = 平台;
    react.useEffect(() => { let 关 = false;
        const 读 = 只看存的 => Promise.resolve(平台Ref.current?.({ 动作: 家 === 'claude' ? '读Claude额度' : '读Codex额度', ...(只看存的 ? { 只看存的: true } : {}) }))
            .then(r => { if (关 || !r) return; 外额度们[家] = r.额度 ? { ...r.额度, 时: r.时 ?? null } : null; set额(外额度们[家]); }).catch(() => {});
        void 读(false); const 时 = setInterval(() => void 读(true), 60_000);
        return () => { 关 = true; clearInterval(时); }; }, [家, ...依]);
    return 额;
}
/** 画圆环：`名` 给了就在前面写上（顶栏），没给只画环（输入框）。读不到、窗口都过期了 → null。 */
function 外额度环({ 家, 额, 名 = '' }) {
    const 窗 = 外现窗们(额)[0];
    if (!窗) return null;
    const 剩 = Math.max(0, Math.min(100, 窗.剩)), 档 = 外窗档(窗, 额), 说明 = 外额度说明(额);
    // 半径 6 的圆：周长 2π·6 ≈ 37.7；亮着的那段从 12 点顺时针走。
    const 周 = 2 * Math.PI * 6;
    return h('span', { className: 'bpx-c-quota' + (名 ? ' has-name' : ''), 'data-level': 档 || undefined, role: 'img', title: (名 ? 名 + '\n' : '') + 说明,
            'aria-label': 译('{who} 额度', { who: 家 === 'claude' ? 'Claude Code' : 'Codex' }) + '：' + 说明.replace(/\n/g, '；') },
        名 ? h('span', { className: 'bpx-c-quota-name' }, 名) : null,
        h('svg', { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true },
            h('circle', { className: 'bpx-c-quota-track', cx: 8, cy: 8, r: 6, fill: 'none', strokeWidth: 2 }),
            剩 > 0 ? h('circle', { className: 'bpx-c-quota-left', cx: 8, cy: 8, r: 6, fill: 'none', strokeWidth: 2, strokeLinecap: 'butt',
                strokeDasharray: `${(周 * 剩 / 100).toFixed(2)} ${周.toFixed(2)}`, transform: 'rotate(-90 8 8)' }) : null));
}
/** 输入框模型按钮左边那一个。 */
function BlueprintAgentQuota({ 谁, 平台, 编号, 在跑 }) {
    const 家 = 谁 === 'claude' ? 'claude' : 'codex';
    return h(外额度环, { 家, 额: use外额度(家, 平台, [编号, 在跑]) });
}
const 其他额度入口 = {
    antigravity: { 名: 'Antigravity', 链接: 'https://antigravity.google/docs/cli/commands/usage/' },
    pi: { 名: 'Pi', 链接: 'https://docs.pi.dev/latest/subscriptions' },
    kimiCode: { 名: 'Kimi Code', 链接: 'https://www.kimi.com/code/console' },
    miniMaxCode: { 名: 'MiniMax Code', 链接: 'https://agent.minimax.io/' },
    grok: { 名: 'Grok Build', 链接: 'https://grok.com/dashboard/usage' },
};
const Kimi窗名 = 键 => ({
    '5h': 译('{n} 小时', { n: 5 }), week: 译('一周'), month: 译('月度总额度'), codeMonth: 译('月度编程额度'),
})[键] || 译('额度');

function BlueprintToolbarOtherQuotas({ 开着 }) {
    const [开, set开] = react.useState(false), [额, set额] = react.useState(null);
    const 盒 = react.useRef(null);
    const 有Kimi = 开着.includes('kimiCode');
    react.useEffect(() => {
        if (!有Kimi) { set额(null); return; }
        let 关 = false;
        const 读 = () => fetch('/studio/api/subagents/quota' + (开 ? '?refresh=1' : ''), { credentials: 'same-origin', cache: 'no-store' })
            .then(r => r.ok ? r.json() : null)
            .then(r => { if (!关) set额(r?.ok ? r.value?.kimiCode : null); })
            .catch(() => { if (!关) set额(null); });
        void 读();
        const 时 = setInterval(读, 120_000);
        return () => { 关 = true; clearInterval(时); };
    }, [有Kimi, 开]);
    react.useEffect(() => {
        if (!开) return;
        const 外 = e => { if (!盒.current?.contains(e.target)) set开(false); };
        const 键 = e => { if (e.key === 'Escape') set开(false); };
        document.addEventListener('pointerdown', 外, true); document.addEventListener('keydown', 键, true);
        return () => { document.removeEventListener('pointerdown', 外, true); document.removeEventListener('keydown', 键, true); };
    }, [开]);
    const 窗们 = 有Kimi ? 外现窗们(额) : [], 窗 = 窗们[0];
    return h('span', { ref: 盒, className: 'bp-project-metric bp-project-quota', 'data-level': 外窗档(窗, 额) || undefined },
        h('button', { type: 'button', className: 'bp-other-quota-button', 'aria-expanded': 开, onClick: () => set开(v => !v) },
            译('Agent 额度'),
            窗 ? h('b', null, 'Kimi ', 译('剩 {n}%', { n: Math.round(窗.剩) })) : null),
        开 ? h('div', { className: 'bp-project-metrics-detail bp-quota-detail bp-other-quota-detail', role: 'dialog', 'aria-label': 译('Agent 额度') },
            h('h3', null, 译('Agent 额度')),
            开着.map(key => {
                const 项 = 其他额度入口[key];
                return h('section', { key },
                    h('strong', null, 项.名),
                    key === 'kimiCode' && 窗们.length ? h('ul', null, 窗们.map(w => h('li', { key: w.键 },
                        Kimi窗名(w.键), ' · ', 译('剩 {n}%', { n: Math.round(w.剩) }), w.重置 ? ' · ' + 译('{time} 重置', { time: 外时刻(w.重置) }) : null))) : null,
                    h('a', { href: 项.链接, target: '_blank', rel: 'noreferrer' },
                        key === 'antigravity' ? 译('在 Antigravity CLI 输入 /usage')
                            : key === 'pi' ? 译('额度由所选模型的服务商提供')
                            : key === 'miniMaxCode' ? 译('在 MiniMax Code 的设置中查看用量与模型')
                            : key === 'grok' ? 译('打开 Grok 用量') : 译('打开 Kimi Code 用量')));
            })) : null);
}
/**
 * 图纸顶栏 DeepSeek 花费后面（11-27 用户：「把 codex 和 claudecode 的余额也显示在这里吧（前提是在 agent 界面打开对应的外置 agent 开关）」）：
 * 顶栏直接读本机开关和就绪状态。额度是账号的，切项目时仍跟着同一份状态。
 */
function BlueprintToolbarQuotas({ root }) {
    const [开着, set开着] = react.useState([]);
    const 有项目 = !!root;
    react.useEffect(() => { if (!有项目) { set开着([]); return; } let 关 = false, 请求次 = 0;
        const 读 = async () => {
            const 本次 = ++请求次;
            const 结果 = await fetch('/studio/api/subagents/status', { credentials: 'same-origin', cache: 'no-store' })
                .then(r => r.ok ? r.json() : null).catch(() => null);
            if (关 || 本次 !== 请求次) return;
            const 状态 = 结果?.ok ? 结果.value : null;
            const 们 = ['codex', 'claudeCode', ...Object.keys(其他额度入口)].filter(key => 状态?.开关?.[key] === true && 状态?.就绪?.[key] === true);
            set开着(was => was.join() === 们.join() ? was : 们);
        };
        // Agent 选择页一存就重查（11-30 用户：「我把外置节点关掉，上面的剩余额度也消失，打开就出现」），每分钟那次照旧兜底。
        const 事件 = ['blueprint-agents-changed', 'blueprint-agents-readiness-changed', 'focus'];
        for (const 名 of 事件) window.addEventListener(名, 读);
        void 读();
        const 时 = setInterval(读, 60_000);
        return () => {
            关 = true;
            clearInterval(时);
            for (const 名 of 事件) window.removeEventListener(名, 读);
        };
    }, [有项目]);
    if (!root) return null;
    const 其他 = 开着.filter(key => Object.hasOwn(其他额度入口, key));
    return h(react.Fragment, null,
        ...(其他.length ? [h(BlueprintToolbarOtherQuotas, { key: 'other', 开着: 其他 })] : []),
        开着.includes('codex') ? h(BlueprintToolbarQuota, { key: 'codex', 家: 'codex', root }) : null,
        开着.includes('claudeCode') ? h(BlueprintToolbarQuota, { key: 'claude', 家: 'claude', root }) : null);
}
/**
 * 顶栏那一格（11-27 用户：「现在你改的这个用户都不懂每个是什么东西，让用户能明白」「顶栏 Claude Code 的圆环也要显示出来，前提是打开」）：
 * 照旁边几格的样子写「Codex 额度」，后面圆环＋「剩 31%」；开关开着就一直在，还没读到写「—」。
 * 11-28 用户：「这个条还是能点开吧，能看一下具体的信息」——点一下弹出小面板（再点、点别处、Esc 收起），打开时重新读一次：
 * 每个窗口剩多少、几点重置（Claude 按模型另算的一周也在），套餐、几点读到的，以及这份额度不只这个项目在用。
 */
function BlueprintToolbarQuota({ 家, root }) {
    const 平台 = react.useMemo(() => 项目平台(root), [root]);
    const [开, set开] = react.useState(false);
    const 盒 = react.useRef(null);
    const 额 = use外额度(家, 平台, [root, 开]), 谁 = 家 === 'claude' ? 'Claude Code' : 'Codex';
    react.useEffect(() => { if (!开) return;
        const 外 = e => { if (!盒.current?.contains(e.target)) set开(false); };
        const 键 = e => { if (e.key === 'Escape') set开(false); };
        document.addEventListener('pointerdown', 外, true); document.addEventListener('keydown', 键);
        return () => { document.removeEventListener('pointerdown', 外, true); document.removeEventListener('keydown', 键); }; }, [开]);
    const 窗 = 外现窗们(额)[0], 剩 = 窗 ? Math.round(Math.max(0, Math.min(100, 窗.剩))) : null;
    const 切 = () => set开(v => !v);
    return h('span', { ref: 盒, className: 'bp-project-metric bp-project-quota', 'data-level': 窗 ? 外窗档(窗, 额) || undefined : undefined, 'data-open': 开 ? '' : undefined,
            role: 'button', tabIndex: 0, 'aria-expanded': 开, title: 开 ? undefined : 译('点开看 {who} 额度的详情', { who: 谁 }),
            onClick: 切, onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); 切(); } } },
        h('span', { className: 'bpx-c-quota-name' }, 译('{who} 额度', { who: 谁 })),
        h('b', null, 窗 ? h(外额度环, { 家, 额 }) : null, 窗 ? 译('剩 {n}%', { n: 剩 }) : '—'),
        开 ? h(外额度面板, { 家, 额, 谁 }) : null);
}
/** 点开的小面板（11-28）。 */
function 外额度面板({ 家, 额, 谁 }) {
    const 窗们 = 外现窗们(额);
    const 头 = 家 === 'claude' ? 译('Claude Code 用的是你 Claude 账号的用量额度，按时间窗口重置；不是这个项目花的钱。')
        : 译('Codex 用的是你 ChatGPT 账号的用量额度，按时间窗口重置；不是这个项目花的钱。');
    const 共用 = 家 === 'claude' ? 译('这份额度和你在别处用 Claude（Claude Code、Claude 桌面版、网页）共用，掉下来的不全是这个项目用的。')
        : 译('这份额度和你在别处用 Codex（ChatGPT 桌面版、命令行、网页）共用，掉下来的不全是这个项目用的。');
    const 按模型 = 窗们.filter(w => w.名).map(w => w.名);
    const 尾 = [额?.计划 ? 译('套餐 {plan}', { plan: 额.计划 }) : null, 额?.时 ? 译('{time} 读到的', { time: 外时刻(额.时) }) : null].filter(Boolean).join(' · ');
    return h('div', { className: 'bp-project-metrics-detail bp-quota-detail', role: 'dialog', 'aria-label': 译('{who} 额度', { who: 谁 }),
            onClick: e => e.stopPropagation(), onKeyDown: e => e.stopPropagation() },
        h('h3', null, 译('{who} 额度', { who: 谁 })),
        h('p', null, 头),
        窗们.length ? h('table', null,
            h('thead', null, h('tr', null, h('th', null, 译('窗口')), h('th', null, 译('还剩')), h('th', null, 译('重置时间')))),
            h('tbody', null, 窗们.map((w, i) => h('tr', { key: i },
                h('td', null, 外窗全名(w)),
                // 每行按自己的状态和剩多少变色（11-28）；提醒写在表下面，写明是哪个窗口。
                h('td', { 'data-level': 外窗档(w, '状态' in w ? 额 : null) || undefined }, Math.round(w.剩) + '%'),
                h('td', null, w.重置 ? 外时刻(w.重置) : '—')))))
            : h('p', null, 家 === 'claude' ? 译('还没读到：Claude Code 节点跑一轮以后就有。') : 译('还没读到：Codex 节点跑一轮以后就有。')),
        ...外额度提醒(额).map((字, i) => h('p', { key: 'w' + i, className: 'bp-project-metrics-warning' }, 字)),
        按模型.length ? h('p', null, 译('带模型名的那一行只算用这个模型的部分，到顶了这个模型就先用不了：{names}', { names: 按模型.join('、') })) : null,
        h('p', null, 共用),
        尾 ? h('p', null, h('small', null, 尾)) : null);
}
/* 队员（11-27，节点用 dsh 的 subagent 开出来的子会话，图上编号 N5.1）：用户「所有对话，节点，都必须上图，且必须用户可以自己停止暂停像一个普通节点那样显示和控制」。
   dsh 对子会话不收 session.prompt（owned by subagent routing），所以它对话页底下的输入框换成这一个：发话走平台「对节点说」、停止走平台「暂停」（后台再走 dsh 的 subagents 那条路）。
   只有说话：没有附件、模型、额度（队员照它原来的样子跑，用户：「规则逻辑他们原本什么逻辑就是什么逻辑」）。
   哪些会话是队员：图纸的树里带 `队员: true` 的节点（`登记队员会话` 每次拿到树就记一遍），按会话号找到它的编号和项目。 */
const 队员会话们 = new Map();
/* 每个队员此刻的样子（11-27，三种「由」：dsh、codex、claude-code）：`项目|编号` → { 由, 状态, 名字, 带队 }。
   Codex、Claude Code 队员的对话页（BlueprintCodexChat）照它看在不在做：它们不是节点，后台的 external-run 读不到。 */
const 队员表 = new Map();
function 登记队员会话(tree) {
    const 根 = tree?.project;
    if (!根) return;
    for (const [会话, 员] of 队员会话们) if (员.根 === 根) 队员会话们.delete(会话);
    for (const k of 队员表.keys()) if (k.startsWith(根 + '|')) 队员表.delete(k);
    for (const n of tree.nodes || []) {
        if (!n?.队员) continue;
        const 编号 = String(n.号 ?? n.编号), 由 = n.由 || 'dsh';
        队员表.set(根 + '|' + 编号, { 由, 状态: n.状态 || '', 名字: n.名字 || 编号, 带队: String(n.上一层 ?? 编号.split('.').slice(0, -1).join('.')) });
        // 只有 dsh 开的队员是 dsh 会话：输入框换成走平台的那一份。Codex 的 thread、Claude 的 task 号不是 dsh 会话。
        if (由 === 'dsh' && n.会话) 队员会话们.set(String(n.会话), { 根, 编号, 名字: n.名字 || 编号 });
    }
}
const 队员会话Of = 会话 => (会话 && 队员会话们.get(String(会话))) || null;
const 队员Of = (根, 编号) => 队员表.get(String(根) + '|' + String(编号)) || null;
/** 平台入口（和外部节点对话页同一个口子），带着项目文件夹。 */
const 项目平台 = 根 => async 要 => {
    const r = await fetch('/studio/api/platform', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...要, 项目: 根 }) });
    const d = await r.json().catch(() => null);
    if (!d?.ok || d.value?.ok === false) throw new Error(d?.value?.message || d?.message || 译('没办成'));
    return d.value ?? d;
};
/** dsh 的 conversation.composer 那条链上选中队员会话时上场（对话.js 登记）：`matched` 是 队员会话Of 回的那一份，`session` 是 dsh 的会话快照。 */
function BlueprintTeammateComposer({ matched, session }) {
    const 平台 = react.useMemo(() => 项目平台(matched.根), [matched.根]);
    return h(BlueprintExternalComposer, { 家: { 谁: 'dsh', 名: matched.名字 }, 头: { 在跑: session?.running === true }, 平台, 编号: matched.编号, 发了: () => {}, 只说话: true });
}
function BlueprintExternalComposer({ 家, 头, 平台, 根, 编号, 发了, 错 = '', 只说话 = false, 套 = false, 占位 = '' }) {
    const Agent = 家.谁 === 'claude' ? 'claudeCode' : 家.谁;
    const 能挑模型 = !只说话 || 家.ACP;
    const [字, set字] = react.useState(''), [附件们, set附件们] = react.useState([]), [发着, set发着] = react.useState(false), [话, set话] = react.useState(''), [拖着, set拖着] = react.useState(false);
    const [目录, set目录] = react.useState(null), [菜单, set菜单] = react.useState(''), [本地选, set本地选] = react.useState(undefined), [存着, set存着] = react.useState(false), [停着, set停着] = react.useState(false);
    const 选 = 本地选 !== undefined ? 本地选 : 头?.选模型 || null;
    const 项目 = 头?.项目模型;
    const 要用模型 = 选?.model || 头?.model || 项目?.model || '';
    const 查模型 = 能挑模型 ? 要用模型 : '';
    const 框 = react.useRef(null), 文件 = react.useRef(null), 菜单区 = react.useRef(null), 拼字 = react.useRef(false);
    const 类 = 外dsh类(), C = 名 => 类.c ? `${类.c}_${名}` : '', M = 名 => 类.m ? `${类.m}_${名}` : '';
    react.useEffect(() => { if (!能挑模型) return; let 关 = false, 次 = 0;
        const q = '?agent=' + encodeURIComponent(Agent) + (根 ? '&session=' + encodeURIComponent(根) : '') + (查模型 ? '&model=' + encodeURIComponent(查模型) : '');
        const 读 = () => {
            const 本次 = ++次;
            fetch('/studio/api/subagents/models' + q, { credentials: 'same-origin', cache: 'no-store' })
            .then(r => r.json()).then(d => {
                if (关 || 本次 !== 次) return;
                if (!d?.ok) throw new Error(d?.message || 译('模型目录读取失败'));
                set目录(d.value?.[Agent] || {});
            }).catch(error => { if (!关 && 本次 === 次) set目录({ 错: error?.message || 译('模型目录读取失败') }); });
        };
        读();
        if (typeof window !== 'undefined') window.addEventListener('blueprint-agents-readiness-changed', 读);
        return () => { 关 = true; if (typeof window !== 'undefined') window.removeEventListener('blueprint-agents-readiness-changed', 读); };
    }, [Agent, 根, 能挑模型, 查模型, 项目?.model, 项目?.effort]);
    react.useEffect(() => () => 附件们.forEach(x => x.预览 && URL.revokeObjectURL(x.预览)), []);
    // 字多了框跟着长（滚动区自己有最高，到了就滚）。
    react.useLayoutEffect(() => { const t = 框.current; if (!t) return; t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }, [字]);
    // 菜单开着：点外面、按 Esc 关。
    react.useEffect(() => { if (!菜单) return;
        const 外点 = e => { if (!菜单区.current?.contains(e.target)) set菜单(''); }, 按键 = e => { if (e.key === 'Escape') set菜单(''); };
        document.addEventListener('mousedown', 外点); document.addEventListener('keydown', 按键);
        return () => { document.removeEventListener('mousedown', 外点); document.removeEventListener('keydown', 按键); }; }, [菜单]);
    // 不在做了，停止键的「停着」一起放下。
    react.useEffect(() => { if (!头?.在跑) set停着(false); }, [头?.在跑]);
    react.useEffect(() => {
        if (本地选 !== undefined && 本地选?.model === 头?.选模型?.model && 本地选?.effort === 头?.选模型?.effort) set本地选(undefined);
    }, [本地选, 头?.选模型?.model, 头?.选模型?.effort]);
    react.useEffect(() => {
        if (!根 || typeof window === 'undefined') return;
        const changed = event => {
            if (event.detail?.root === 根 && String(event.detail.id) === String(编号) && Object.hasOwn(event.detail.patch || {}, '外部模型')) set本地选(event.detail.patch.外部模型);
        };
        window.addEventListener('blueprint-node-information-changed', changed);
        return () => window.removeEventListener('blueprint-node-information-changed', changed);
    }, [根, 编号]);
    const 模型们 = (目录?.模型们 || []).filter(m => m.id);
    const 模型条 = id => 模型们.find(m => m.id === id);
    const 已启动 = 头?.model ? { model: 头.model, effort: 头.effort } : null;
    const 读到 = 目录?.当前;
    const 模型 = 选?.model || 已启动?.model || 项目?.model || 读到?.model || '';
    const 模型名 = id => {
        const 名 = 模型条(id)?.名字;
        return 名 === '原生默认模型' ? 译('原生默认模型') : 名 || id || (目录 ? 译('未读取到') : 译('正在读模型…'));
    };
    const 档名 = e => e === 'off' ? 译('关闭思考') : e === 'default' ? 译('模型默认') : e.charAt(0).toUpperCase() + e.slice(1);
    const 档们Of = id => (模型条(id)?.档们 ?? (id?.startsWith('magpie:') || (家.ACP && id !== 读到?.model) ? [] : 目录?.档们) ?? []).filter(Boolean);
    const 可选档们 = 档们Of(模型);
    const 档 = 选?.effort || 模型条(模型)?.默认档 || (可选档们.length === 1 ? 可选档们[0] : '');
    const 档位已知 = Array.isArray(模型条(模型)?.档们) || (读到?.model === 模型 && Array.isArray(目录?.档们));
    const 档位占位 = 可选档们.length ? 译('请选择思考强度') : !目录 ? 译('正在读模型…')
        : !目录.错 && (模型条(模型) || (模型 && 模型 === 读到?.model)) ? 译('未提供档位') : 译('未读取到');
    const 展示模型们 = 模型 && !模型条(模型) ? [{ id: 模型, 名字: 模型 }, ...模型们] : 模型们;
    const 展示档们 = 档 && !可选档们.includes(档) ? [档, ...可选档们] : 可选档们;
    const 存 = async 外部模型 => {
        set菜单(''); set存着(true); set话('');
        try {
            const shared = globalThis.__blueprintShared;
            if (await shared?.setNodeInformationExternalModel?.(根, 编号, 外部模型)) set本地选(外部模型);
            else { const r = await 平台({ 动作: '设外部模型', 编号, 外部模型 }); set本地选(r?.模型 ?? null); }
        }
        catch (failure) { set话(failure?.message || String(failure)); }
        finally { set存着(false); }
    };
    const 挑模型 = m => {
        if (m.id === 模型) { set菜单(''); return; }
        void 存({ model: m.id, effort: 档们Of(m.id).includes(选?.effort) ? 选.effort : m.默认档 || '' });
    };
    const 挑档 = effort => {
        if (effort === 选?.effort) { set菜单(''); return; }
        void 存({ model: 模型, effort });
    };
    const 加 = async files => {
        const 新 = [...(files || [])].filter(Boolean);
        if (!新.length) return;
        set话('');
        if (附件们.length + 新.length > 20) { set话(译('最多插入 20 个文件')); return; }
        const 共 = [...附件们, ...新].reduce((n, x) => n + (x.size || 0), 0);
        if (共 > 20 * 1024 * 1024) { set话(译('附件合计不能超过 20 MB')); return; }
        const 读好 = await Promise.all(新.map(async file => ({ name: file.name || 'image.png', size: file.size, data: await 外读base64(file).catch(() => null),
            预览: /^image\//.test(file.type) ? URL.createObjectURL(file) : '' })));
        set附件们(们 => [...们, ...读好]);
    };
    const 移 = i => set附件们(们 => { 们[i]?.预览 && URL.revokeObjectURL(们[i].预览); return 们.filter((_, j) => j !== i); });
    // 在做、框里没字没附件：发送键当停止键（和普通节点一样）。
    const 当停 = !!头?.在跑 && (家.ACP || (!字.trim() && !附件们.length));
    const 能发 = !!字.trim() && !发着 && !(家.ACP && 头?.在跑) && !存着 && !附件们.some(x => !x.data);
    const 发 = async () => {
        const 文 = 字.trim();
        if (!文 || 发着 || (家.ACP && 头?.在跑) || 存着) return;
        if (附件们.some(x => !x.data)) { set话(译('有附件没读出来，先移除它')); return; }
        const 需要节点设置 = !只说话 && !头?.在跑;
        set发着(true); set话('');
        try {
            const shared = globalThis.__blueprintShared, pendingModel = shared?.nodeInformationPendingModel?.(根, 编号);
            await shared?.flushNodeInformation?.(根, 编号);
            const saved = pendingModel ? shared?.nodeInformationExternalModel?.(根, 编号) : null;
            if (需要节点设置 && pendingModel && !saved?.model) { set话(译('请选择模型')); return; }
            const 发模型 = saved?.model || 模型, 发档 = saved?.model ? saved.effort || '' : 档;
            if (需要节点设置 && (!发模型 || (!发档 && (!档位已知 || 可选档们.length))) && !saved?.model) {
                set话(发模型 ? 译('请选择思考强度') : 译('请选择模型')); return;
            }
            await 平台({ 动作: '对节点说', 编号, 话: 文, ...(需要节点设置 && !saved?.model && (选?.model !== 发模型 || (选?.effort || '') !== 发档)
                ? { 外部模型: { model: 发模型, effort: 发档 } } : {}),
                ...(附件们.length ? { 附件们: 附件们.map(x => ({ name: x.name, data: x.data })) } : {}) });
            set字(''); 附件们.forEach(x => x.预览 && URL.revokeObjectURL(x.预览)); set附件们([]); 发了();
        } catch (failure) { set话(failure?.message || String(failure)); }
        finally { set发着(false); }
    };
    const 停 = async () => {
        if (停着) return;
        set停着(true); set话('');
        try { await 平台({ 动作: '暂停', 编号 }); 发了(); }
        catch (failure) { set话(failure?.message || String(failure)); set停着(false); }
    };
    // 菜单照普通节点的模型菜单：先两行「模型 › / 推理等级 ›」，点进去换成一组选项（当前那个打勾）。
    const 选项 = (key, on, 名, 点) => h('button', { key, type: 'button', role: 'menuitemradio', 'aria-checked': on, title: 名, className: 类们(M('option'), M('modelOption'), on && M('selected'), 'bpx-m-option'), onClick: 点 },
        h('span', { className: 类们(M('optionCopy'), 'bpx-m-copy') }, h('span', { className: 类们(M('modelName'), 'bpx-m-name') }, 名)), h('span', { className: 类们(M('check'), 'bpx-m-check') }, on ? 外图标.勾() : null));
    const 分组 = (标题, 们) => h('section', { key: 标题, role: 'group', 'data-menu-group': '' },
        h('div', { 'data-menu-group-heading': '', className: 'bpx-m-heading' }, 标题), 们);
    const 组 = (标题, 们) => h('div', { className: 类们(M('groups'), 'bpx-m-groups'), role: 'menu', 'aria-label': 标题 }, 分组(标题, 们));
    const 档标题 = 家.ACP ? 译('思考强度') : 译('推理等级');
    const 模型选项 = m => 选项('m' + m.id, 模型 === m.id, 模型名(m.id), () => 挑模型(m));
    const 网关模型 = m => m.来源 === 'magpie' || m.id.startsWith('magpie:');
    const 网关模型们 = 展示模型们.filter(网关模型);
    const 菜单体 = 菜单 === 'model' ? (网关模型们.length
            ? h('div', { className: 类们(M('groups'), 'bpx-m-groups'), role: 'menu', 'aria-label': 家.名 },
                分组(家.名, 展示模型们.filter(m => !网关模型(m)).map(模型选项)), 分组('Magpie', 网关模型们.map(模型选项)))
            : 组(家.名, 展示模型们.length ? 展示模型们.map(模型选项)
                : h('div', { className: 类们(M('empty'), 'bpx-m-note') }, 目录?.错 || (目录 ? 译('还没有可用的模型') : 译('正在读模型…')))))
        : 菜单 === 'effort' ? 组(档标题, 展示档们.map(e => 选项(e, 档 === e, 档名(e), () => 挑档(e))))
        : [h('button', { key: 'm', type: 'button', role: 'menuitem', className: 类们(M('cell'), 'bpx-m-cell'), onClick: () => set菜单('model') },
                h('span', { className: 类们(M('cellLabel'), 'bpx-m-label') }, 译('模型')), h('span', { className: 类们(M('cellValue'), 'bpx-m-value') }, 模型名(模型)), 外图标.右()),
            h('button', { key: 'e', type: 'button', role: 'menuitem', className: 类们(M('cell'), 'bpx-m-cell'), disabled: !可选档们.length, onClick: () => set菜单('effort') },
                h('span', { className: 类们(M('cellLabel'), 'bpx-m-label') }, 档标题), h('span', { className: 类们(M('cellValue'), 'bpx-m-value') }, 档 ? 档名(档) : 档位占位), 可选档们.length ? 外图标.右() : null)];
    const 显示 = 头?.在跑 && 已启动 && 本地选 === undefined ? 已启动 : { model: 模型, effort: 档 };
    const 现名 = [模型名(显示.model), 显示.effort && 档名(显示.effort)].filter(Boolean).join(' · ');
    // 队员的那一份（只说话）套在 dsh 自己的输入框位置里：外面已经有 bp-chat-body 和 data-composer-seat，不再套一层。
    // Codex、Claude Code 队员的对话页（`套`）是我们自己的页，外面那一层照外部节点的套上。
    const 自带位 = !只说话 || 套;
    return h('div', { className: 自带位 ? 类们('bp-chat-body bpx-c-compose', 只说话 && !家.ACP && 'bpx-c-teammate') : 'bpx-c-compose bpx-c-teammate', 'data-own': 类.c && 类.m ? undefined : '' },
        话 || 错 ? h('p', { className: 'bpx-error bpx-c-error', role: 'alert' }, 话 || 错) : null,
        h('div', { className: 'bpx-c-seat', 'data-composer-seat': 自带位 ? '' : undefined },
            h('div', { className: 类们(C('root'), 'bpx-c-root') },
                h('div', { className: 类们(C('card'), 'bpx-c-card'), 'data-composer-card': 'true', 'data-drag': 拖着 ? '' : undefined,
                    onDragOver: e => { if (!只说话 && e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); set拖着(true); } }, onDragLeave: () => set拖着(false),
                    onDrop: e => { if (!只说话 && e.dataTransfer?.files?.length) { e.preventDefault(); set拖着(false); void 加(e.dataTransfer.files); } } },
                    附件们.length ? h('div', { className: 'bpx-c-files' }, 附件们.map((x, i) => h('span', { key: i + x.name, className: 'bpx-c-file', 'data-bad': x.data ? undefined : '' },
                        x.预览 ? h('img', { src: x.预览, alt: '' }) : h('i', { 'aria-hidden': true }, (x.name.split('.').pop() || '').slice(0, 4).toUpperCase()),
                        h('span', null, h('b', { title: x.name }, x.name), h('small', null, x.data ? 外附件大小(x.size) : 译('读不出来'))),
                        h('button', { type: 'button', disabled: 发着, 'aria-label': 译('移除 {name}', { name: x.name }), onClick: () => 移(i) }, '×')))) : null,
                    h('div', { className: 类们(C('scroll'), 'bpx-c-scroll'), 'data-input-scroll': 'true' },
                        h('div', { className: 类们(C('grow'), 'bpx-c-grow') },
                            h('textarea', { ref: 框, rows: 1, value: 字, disabled: 发着, 'data-composer-input': 'true', className: 类们(C('input'), 发着 && C('inputDisabled'), 'bpx-c-input'),
                                'aria-label': 译('对 {name} 说', { name: 家.名 }),
                                onChange: e => set字(e.target.value), onCompositionStart: () => { 拼字.current = true; }, onCompositionEnd: () => { 拼字.current = false; },
                                onPaste: e => { const 图 = 只说话 ? [] : [...(e.clipboardData?.files || [])]; if (图.length) { e.preventDefault(); void 加(图); } },
                                onKeyDown: e => { if (e.key === 'Enter' && !e.shiftKey && !拼字.current && !e.nativeEvent.isComposing) { e.preventDefault(); void 发(); } } }),
                            字 ? null : h('div', { 'aria-hidden': true, className: 类们(C('placeholder'), 'bpx-c-placeholder'), 'data-composer-placeholder': 'true' },
                                占位 || (头?.在跑 ? (家.ACP ? 译('这一轮结束后可以继续') : 译('正在进行中，现在说的它下一步就看到')) : 译('对 {name} 说…', { name: 家.名 }))))),
                    h('div', { className: 类们(C('row'), 'bpx-c-row') },
                        h('div', { className: 类们(C('tools'), 'bpx-c-tools') },
                            只说话 ? null : [h('button', { key: 'add', type: 'button', className: 类们(C('add'), 'bpx-c-add'), disabled: 发着, 'aria-label': 译('插入文件或图片'), title: 译('插入文件或图片（也能拖进来、粘贴图片）'), onClick: () => 文件.current?.click() }, 外图标.加()),
                            h('input', { key: 'file', ref: 文件, type: 'file', multiple: true, hidden: true, onChange: e => { void 加(e.target.files); e.target.value = ''; } })]),
                        h('div', { className: 类们(C('trailing'), 'bpx-c-trailing') },
                            h('div', { className: 类们(C('standardControls'), 'bpx-c-controls') },
                                只说话 || 家.ACP ? null : h(BlueprintAgentQuota, { 谁: 家.谁, 平台, 编号, 在跑: !!头?.在跑 }),
                                !能挑模型 ? null : h('div', { ref: 菜单区, className: 类们(M('root'), 'bpx-c-model') },
                                    菜单 ? h('div', { role: 菜单 === 'root' ? 'menu' : undefined, 'aria-label': 译('模型与推理等级'), className: 类们(M('menu'), 'bpx-m-menu') }, 菜单体) : null,
                                    h('button', { type: 'button', className: 类们(M('trigger'), 'bpx-c-trigger'), 'aria-haspopup': 'menu', 'aria-expanded': !!菜单, 'aria-busy': 存着, disabled: 存着,
                                        title: 现名, 'aria-label': 译('选择模型，当前 {name}', { name: 现名 }),
                                        onClick: () => set菜单(菜单 ? '' : 'root') },
                                        外图标.模型(类们(M('triggerIcon'), 'bpx-c-trigger-icon')),
                                        h('span', { className: 类们(M('triggerLabel'), 'bpx-c-trigger-label') }, 模型名(显示.model)),
                                        显示.effort ? h('span', { className: 类们(M('triggerEffort'), 'bpx-c-trigger-effort') }, 档名(显示.effort)) : null,
                                        外图标.下(类们(M('chevron'), 菜单 && M('chevronOpen'))))))),
                            当停 ? h('button', { type: 'button', className: 类们(C('primary'), 'bpx-c-send'), disabled: 停着, 'aria-label': 译('停止'), title: 译('停止'), onClick: () => void 停() }, 外图标.停())
                                : h('button', { type: 'button', className: 类们(C('primary'), 'bpx-c-send'), disabled: !能发, 'aria-label': 译('发送'), title: 译('发送（回车）'), onClick: () => void 发() }, 外图标.发()))))));
}
