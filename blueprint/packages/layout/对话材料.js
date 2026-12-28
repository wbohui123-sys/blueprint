// 材料权威记录仍来自 Studio；这里只把来源调用对应到原生对话节点。
const BlueprintMaterialContext = react.createContext(null);

function 材料调用(tool, visit, seen = new Set()) {
    if (!tool || seen.has(tool.callId)) return;
    seen.add(tool.callId); visit(tool);
    for (const child of tool.subCalls || []) 材料调用(child, visit, seen);
}
// 每片流式输出都会算一遍：只数调用落定、失败与历史窗口，不为整段历史拼字符串。
// 原生存储按对象认节点有没有变（变了就换新对象），每个节点的那几个数按对象记住，没变的节点不再递归它的调用树（11-09）。
const 节点材料数 = new WeakMap();
function 材料数Of(node) {
    let 数 = 节点材料数.get(node);
    if (数) return 数;
    数 = { seq: node.data?.finalNode?.seq ?? node.data?.seq, settled: 0, failed: 0, running: 0 };
    if (node.kind === 'tool-call') 材料调用(node.data.root, tool => {
        if (tool.kind !== 'tool-result') 数.running++;
        else if (tool.isError) 数.failed++;
        else 数.settled++;
    });
    节点材料数.set(node, 数);
    return 数;
}
function 材料变更签(snapshot) {
    let count = 0, settled = 0, failed = 0, running = 0, last = -1, first = '';
    for (const node of snapshot.nodes.values()) {
        if (!count++) first = node.key;
        const 数 = 材料数Of(node);
        if (typeof 数.seq === 'number' && 数.seq > last) last = 数.seq;
        settled += 数.settled; failed += 数.failed; running += 数.running;
    }
    return [count, first, last, settled, failed, running].join(':');
}
// 对话里只放拿给人看的：交付、写出、正文与提问点名、用户自己给的，加上节点亲眼看的画面和声音。
// 读文字与代码、bash 输出里提到的、网页与搜索记录留在文件廊，工具行里本来就有名字。
const 对话来源 = new Set(['交付入口', '写入', '展示', '引用', '提问引用', '输入材料', '查看']);
const 对话可见 = (item, ref) => 对话来源.has(ref.source) || (ref.source === '读取' && ['image', 'video', 'audio'].includes(item.kind));
function 对话材料索引(items, sessionId) {
    const calls = new Map(), sequences = new Map();
    for (const item of items) for (const ref of item.history || []) {
        if (ref.session !== sessionId || !对话可见(item, ref)) continue;
        const map = ref.callId ? calls : sequences, key = ref.callId ? String(ref.callId) : String(ref.seq);
        const list = map.get(key) || [];
        if (!list.some(entry => entry.item.path === item.path)) list.push({ item: { ...item, session: sessionId }, source: ref.source });
        map.set(key, list);
    }
    return { calls, sequences };
}
function 过程材料(index, snapshot, members) {
    const found = new Map();
    if (!index) return [];
    for (const member of members) {
        const node = snapshot.nodes.get(member.key);
        if (node?.kind !== 'tool-call') continue;
        材料调用(node.data.root, tool => {
            if (tool.kind !== 'tool-result' || tool.isError) return;
            for (const entry of index.calls.get(String(tool.callId)) || []) found.set(entry.item.path, entry);
        });
    }
    return [...found.values()];
}
function 正文材料(index, node, groupPart) {
    if (!index || (groupPart !== undefined && groupPart !== 'response')) return [];
    const seq = node.kind === 'assistant-step' ? node.data.finalNode?.seq : node.data.seq;
    return seq === undefined ? [] : index.sequences.get(String(seq)) || [];
}
async function 读取对话材料(sessionId, { signal, fetcher = fetch } = {}) {
    const items = new Map(), warnings = new Set();
    let offset = 0;
    for (;;) {
        const params = new URLSearchParams({ session: sessionId, view: 'used', scope: 'self', offset: String(offset), limit: '100' });
        const response = await fetcher('/studio/api/materials?' + params, { credentials: 'same-origin', signal });
        if (!response.ok) throw new Error(译('材料读取失败（HTTP {status}）', { status: response.status }));
        const page = await response.json();
        if (!page.ok || !Array.isArray(page.items)) throw new Error(page.message || 译('材料记录暂不可读取'));
        for (const item of page.items) {
            const previous = items.get(item.path);
            if (!previous) { items.set(item.path, item); continue; }
            const history = new Map([...previous.history || [], ...item.history || []].map(ref => [JSON.stringify([ref.session, ref.seq, ref.callId, ref.source]), ref]));
            items.set(item.path, { ...previous, history: [...history.values()] });
        }
        for (const warning of page.warnings || []) warnings.add(warning);
        if (!page.more) return { items: [...items.values()], warnings: [...warnings] };
        const next = Number(page.offset) + Number(page.limit);
        if (!Number.isSafeInteger(next) || next <= offset) throw new Error(译('材料分页未能继续读取'));
        offset = next;
    }
}
function 对话材料预览(session, path) {
    const normalized = path.replace(/\\/g, '/');
    if (window.blueprintDesktop?.previewURL) {
        const url = window.blueprintDesktop.previewURL(session, normalized);
        if (!url) throw new Error(译('无法创建项目预览地址'));
        return url;
    }
    const url = new URL('/studio/preview/' + encodeURIComponent(session) + '/' + normalized.split('/').map(encodeURIComponent).join('/'), location.href);
    // 与文件廊的预览入口一致，回环地址换一个主机名，避免被内置浏览器当作应用页面拦截。
    if (url.hostname === '127.0.0.1') url.hostname = 'localhost';
    else if (url.hostname === 'localhost') url.hostname = '127.0.0.1';
    return url.href;
}
/** 交给电脑上的应用打开；没有应用能开时后台退一步在 Finder 里选中它（revealed）。 */
async function 系统打开材料(item, reveal = false) {
    const response = await fetch('/studio/api/artifact-' + (reveal ? 'reveal' : 'open'), {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session: item.session, path: item.path })
    });
    const result = await response.json();
    if (!response.ok || !result.ok) throw new Error(result.message || 译('文件暂不可打开'));
    return { revealed: result.revealed === true };
}
// 每个文件要么在 Blueprint 里看，要么交给电脑上的应用（11-22 用户：「不应该出现打不开的情况」）：
// 应用、文件夹、办公文件、音视频、认不出的类型交给系统；网页文件在 dsh 桌面版里拼不出预览地址（dsh-app://），也交给系统浏览器；预览栏没加载好也交给系统。
// 预览：给了就用它进文件页（外部节点没有 dsh 会话，拼不出 dsh-resource 地址，11-26），别的规则一模一样。
async function 打开对话材料(ctx, item, 预览 = null) {
    if (!item.available) return;
    if (['system', 'reveal'].includes(item.opening) || (item.opening !== 'browser' && ['audio', 'video'].includes(item.kind))
        || (!item.opening && ['playable', 'slides', 'office'].includes(item.kind)))
        return 系统打开材料(item, item.opening === 'reveal');
    const sidebar = ctx?.get?.('sidebarRight');
    if (item.url || item.opening === 'browser') {
        let parsed = null;
        try { parsed = new URL(item.url || 对话材料预览(item.session, item.path), location.href); } catch { parsed = null; }
        if (!parsed || !['http:', 'https:'].includes(parsed.protocol)) {
            if (item.url) throw new Error(译('网页地址暂不可打开'));
            return 系统打开材料(item);
        }
        if (sidebar) sidebar.openTab('browser', { params: { url: parsed.href }, revealIfOpened: false });
        else window.open(parsed.href, '_blank', 'noopener,noreferrer');
        return;
    }
    if (预览) return 预览(item);
    if (!sidebar) return 系统打开材料(item);
    const cwd = ctx.get('sessions')?.list?.getSnapshot?.()?.byId?.[item.session]?.cwd;
    sidebar.openResource(await 预览文件地址(item.session, item.path, cwd));
}
// 对话里点名写过的文件，后来可能被删了（节点重排、删节点时连带删掉），点开只弹「文件不存在」，用户以为读不了（11-26 截图）。
// 每段对话打开时建一份查询（新开、刷新才会再查），按路径记住结果：问 dsh 的 api/file（HEAD），只有回 404 才算删了，查不了的照旧当在。
// 相对路径照会话的文件夹找；项目根下没有、记忆夹里有的，点开会去记忆夹那一份（文件预览.js），也算在。
function 文件查询(根, 发 = fetch) {
    const 记 = new Map();
    const Windows路径 = value => /^(?:[A-Za-z]:[\\/]|[\\/]{2}[^\\/])/.test(value);
    const Windows项目 = Windows路径(String(根 || ''));
    const 问 = 绝对 => {
        if (!记.has(绝对)) 记.set(绝对, (async () => {
            try {
                const url = new URL('api/file?path=' + encodeURIComponent(绝对), location.href).href;
                let r = await 发(url, { method: 'HEAD', credentials: 'same-origin' });
                if (r.status === 405) r = await 发(url, { credentials: 'same-origin', headers: { Range: 'bytes=0-0' } });
                return r.status === 404 ? false : r.ok ? true : null;
            } catch { return null; }
        })());
        return 记.get(绝对);
    };
    return async 路 => {
        let p = String(路 || '');
        if (Windows项目 || Windows路径(p)) p = p.replace(/\\/g, '/');
        p = p.replace(/^(?:\.\/)+/, '');
        if (!p) return null;
        if (/^(\/|[A-Za-z]:[\\/])/.test(p)) return 问(p);
        if (!根 || p.split(/[\\/]/).includes('..')) return null;
        const 底 = (Windows项目 ? String(根).replace(/\\/g, '/') : String(根)).replace(/\/+$/, ''), 在 = await 问(底 + '/' + p);
        if (在 !== false || p.startsWith('.blueprint/')) return 在;
        return 问(底 + '/.blueprint/memory/' + p);
    };
}
/** 这几条路径里已经删掉的（Set）。路径没变不重查，查过的路径记在 查 里。 */
function use已删文件(路们, 查) {
    const [删了, set删了] = react.useState(() => new Set());
    const 键 = 路们.join('\n');
    react.useEffect(() => {
        if (!查 || !路们.length) return;
        let valid = true;
        Promise.all(路们.map(路 => 查(路).then(在 => 在 === false ? 路 : null, () => null))).then(结果 => {
            if (!valid) return;
            const 新 = 结果.filter(Boolean);
            set删了(was => 新.length === was.size && 新.every(路 => was.has(路)) ? was : new Set(新));
        });
        return () => { valid = false; };
    }, [键, 查]);
    return 删了;
}
function BlueprintChatMaterialCard({ entry, ctx }) {
    const host = react.useRef(null), [error, setError] = react.useState('');
    // 材料列表每次刷新都是新对象；内容没变就不拆卡，图片不重新下载解码。
    const itemKey = JSON.stringify(entry.item);
    react.useLayoutEffect(() => mountBlueprintArtifactCard(host.current, entry.item, {
        compact: true, previewURL: 对话材料预览,
        openFile: item => { setError(''); Promise.resolve().then(() => 打开对话材料(ctx, item)).then(done => { if (done?.revealed) setError(译('电脑上没有能打开它的应用，已在文件夹里选中它')); }, error => setError(error.message)); }
    }), [itemKey, ctx]);
    return h('div', { className: 'bp-chat-material' },
        h('div', { className: 'bp-chat-material-source' }, entry.source, entry.item.url ? '' : ' · ' + 译('当前文件')),
        h('div', { ref: host }), error ? h('div', { className: 'bp-file-error', role: 'alert' }, error) : null);
}
function BlueprintChatMaterialList({ entries, feed }) {
    return entries.length && feed ? h('div', { className: 'bp-chat-materials bpm-artifacts', 'aria-label': 译('对话材料') },
        entries.map(entry => h(BlueprintChatMaterialCard, { key: entry.item.path, entry, ctx: feed.ctx }))) : null;
}
function BlueprintProseMaterials({ node, groupPart }) {
    const feed = react.useContext(BlueprintMaterialContext);
    return h(BlueprintChatMaterialList, { entries: 正文材料(feed?.index, node, groupPart), feed });
}
function BlueprintChatMaterials({ sessionId, useChat, ctx, children }) {
    const signature = useChat(材料变更签);
    const [state, setState] = react.useState({ session: '', items: [], error: '' });
    const refreshRef = react.useRef(null);
    react.useEffect(() => {
        if (!sessionId) return;
        let valid = true, timer = null, busy = false, again = false, controller, latest = '';
        setState({ session: sessionId, items: [], error: '' });
        const refresh = () => {
            if (!valid) return;
            if (busy) { again = true; return; }
            busy = true; controller = new AbortController();
            读取对话材料(sessionId, { signal: controller.signal }).then(result => {
                // 多数工具调用不新增材料；读回一样就不换状态，整段对话不跟着重画。
                const key = JSON.stringify(result);
                if (!valid || key === latest) return;
                latest = key;
                setState({ session: sessionId, items: result.items, error: result.warnings.join('；') });
            }).catch(error => {
                if (!valid || error.name === 'AbortError') return;
                latest = '';
                setState(previous => ({ ...previous, session: sessionId, error: error.message })); schedule(5000);
            }).finally(() => { busy = false; if (again && valid) { again = false; schedule(); } });
        };
        const schedule = (delay = 600) => { if (valid && timer === null) timer = setTimeout(() => { timer = null; refresh(); }, delay); };
        refreshRef.current = schedule; refresh();
        return () => { valid = false; refreshRef.current = null; clearTimeout(timer); controller?.abort(); };
    }, [sessionId]);
    react.useEffect(() => { refreshRef.current?.(); }, [signature]);
    const index = react.useMemo(() => 对话材料索引(state.session === sessionId ? state.items : [], sessionId), [state, sessionId]);
    const cwd = ctx?.get?.('sessions')?.list?.getSnapshot?.()?.byId?.[sessionId]?.cwd || '';
    const 查文件 = react.useMemo(() => 文件查询(cwd), [sessionId, cwd]);
    const value = react.useMemo(() => ({ index, ctx, 查文件 }), [index, ctx, 查文件]);
    return h(BlueprintMaterialContext.Provider, { value }, children,
        state.session === sessionId && state.error ? h('div', { className: 'bp-chat-material-warning', role: 'status' },
            译('部分材料暂未更新：{error}', { error: state.error }),
            h('button', { type: 'button', onClick: () => refreshRef.current?.() }, 译('重试'))) : null);
}
