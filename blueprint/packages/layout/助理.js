// 帮助（紧挨着设置齿轮）：会话由 studio 开（`助理.打开`，一条 cordis 预设的普通 dsh 会话），这里只持有它，交给原生对话组件画。
// 窗口是和全局面板同一套的磁块（tile「help」），关上只是藏起来，对话和草稿都留着。
// 入口图标是 Blueprint 标志的白底黑线版（12-01 用户要的，原来是问号）；形状同 brand 包的 Mark，只是黑白反过来。
const ASSISTANT_ICON = '<svg class="bp-help-logo" viewBox="-4 -3 16 16" aria-hidden="true" focusable="false"><rect x="-4" y="-3" width="16" height="16" fill="#fff"/><path d="M2.4 5H7.5V10H0V0H7V5" fill="none" stroke="#000" stroke-width="1.2" stroke-linecap="square" stroke-linejoin="miter"/></svg>';

function createBlueprintAssistant(ctx, request) {
    return {
        // 开（或接着）助理那一条；`新对话` 为真时另开，`sessionId` 是从历史里点的那条。拿到的 reference 由调用方释放。
        async openBlueprintAssistant(新对话 = false, 那条 = '') {
            const data = await request('rpc', {}, { method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ method: '助理.打开', payload: { 新对话: !!新对话, ...(那条 ? { sessionId: 那条 } : {}) } }) });
            const sessionId = data.value?.sessionId;
            if (!sessionId) throw new Error(译('帮助没有打开，请重试'));
            const controller = ctx.get('sessions');
            if (!controller.list.getSnapshot().byId[sessionId]) await controller.refresh();
            const reference = controller.retain(sessionId, { source: 'blueprintAssistant' });
            try { await reference.ready; } catch (error) { reference.release(); throw error; }
            return { sessionId, reference };
        },
        // 空白页的小按钮：把一句开头放进那条会话的输入框（dsh 原生 requestDraftInitialization）。
        // 输入框里已经有字（或带着附件）就不动它，回 false；不会把用户写了一半的话覆盖掉。
        fillBlueprintAssistantDraft(sessionId, text) {
            const conversation = ctx.get('conversation'), binding = ctx.get('sessions')?.binding?.(sessionId);
            if (!conversation?.input?.requestDraftInitialization || !binding) return false;
            try { return conversation.input.requestDraftInitialization(binding, { prompt: text }) === 'applied'; } catch { return false; }
        },
        // 助理以前的对话（新的在上）。
        async readBlueprintAssistantHistory() {
            const data = await request('rpc', {}, { method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ method: '助理.历史', payload: {} }) });
            return Array.isArray(data.value?.items) ? data.value.items : [];
        },
        // 删一条以前的对话：studio 走 dsh 原生归档（dsh 没有真删会话的接口），dsh 的已归档里还能找回。
        async deleteBlueprintAssistantHistory(sessionId) {
            await request('rpc', {}, { method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ method: '助理.删除', payload: { sessionId: String(sessionId || '') } }) });
        },
    };
}

// 今天的只写时刻，更早的只写日期（今年的不写年）。
function 助理时间(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return '';
    const d = new Date(ms), now = new Date(), 两位 = n => String(n).padStart(2, '0');
    const 时分 = 两位(d.getHours()) + ':' + 两位(d.getMinutes());
    if (d.toDateString() === now.toDateString()) return 时分;
    return (d.getFullYear() === now.getFullYear() ? '' : d.getFullYear() + '-') + 两位(d.getMonth() + 1) + '-' + 两位(d.getDate());
}

// 对话列表（12-01 用户挑了丙：像平常的聊天软件）：点标题栏的 ☰ 从左边拉出来，盖在对话上面，窗口不变宽。
// 以前的对话新的在上，当前那条有底色；点一条切过去。每行右边时间后面一个「删除」，点了就地变成「删除？是／否」，不弹框。
function BlueprintAssistantHistory({ readHistory, deleteHistory, current, onPick, onDeleted }) {
    use界面语言(react);
    const [state, setState] = react.useState({ phase: 'loading', items: [], error: '' });
    const [asking, setAsking] = react.useState(''), [deleting, setDeleting] = react.useState('');
    const list = react.useRef(null);
    react.useEffect(() => {
        let alive = true;
        readHistory().then(items => { if (alive) setState({ phase: 'ready', items, error: '' }); },
            error => { if (alive) setState({ phase: 'error', items: [], error: error.message || String(error) }); });
        return () => { alive = false; };
    }, []);
    // 打开时焦点落在当前那条（没有就第一条），键盘能直接上下翻。
    react.useEffect(() => {
        if (state.phase !== 'ready') return;
        (list.current?.querySelector('button[data-current]') || list.current?.querySelector('.bp-help-history-pick'))?.focus();
    }, [state.phase]);
    // 问「删除？」时焦点放到「否」上，误按回车不会删。
    react.useEffect(() => { if (asking) list.current?.querySelector('[data-asking] .bp-help-history-no')?.focus(); }, [asking]);
    const 删 = async sessionId => {
        setDeleting(sessionId);
        try {
            await deleteHistory(sessionId);
            const at = state.items.findIndex(item => item.sessionId === sessionId);
            setState(old => ({ ...old, items: old.items.filter(item => item.sessionId !== sessionId), error: '' }));
            setAsking('');
            onDeleted?.(sessionId);
            requestAnimationFrame(() => {
                const picks = list.current?.querySelectorAll('.bp-help-history-pick');
                picks?.[Math.min(at, picks.length - 1)]?.focus();
            });
        } catch (error) {
            setState(old => ({ ...old, error: error.message || String(error) }));
        } finally { setDeleting(''); }
    };
    const items = state.items;
    return h('aside', { className: 'bp-help-drawer', 'aria-label': 译('以前的对话') },
        state.error ? h('p', { className: 'bp-help-history-note', role: 'alert' }, state.error) : null,
        h('ul', { ref: list, className: 'bp-help-history-list', 'aria-label': 译('以前的对话'), 'aria-busy': state.phase === 'loading' || undefined },
            items.length ? items.map(item => {
                const 标题 = item.标题 || 译('（没有标题）'), 问着 = asking === item.sessionId;
                return h('li', { key: item.sessionId, 'data-current': item.sessionId === current ? '' : undefined, 'data-asking': 问着 ? '' : undefined },
                    h('button', { type: 'button', className: 'bp-help-history-pick', 'data-current': item.sessionId === current ? '' : undefined,
                        disabled: 问着, onClick: () => onPick(item.sessionId) },
                        h('span', { className: 'bp-help-history-title' }, 标题),
                        问着 ? null : h('time', {}, 助理时间(item.时间))),
                    问着
                        ? h('span', { className: 'bp-help-history-ask', role: 'group', 'aria-label': 译('删除这段对话？') },
                            h('span', {}, 译('删除？')),
                            h('button', { type: 'button', className: 'bp-help-history-yes', disabled: deleting === item.sessionId, onClick: () => void 删(item.sessionId) }, 译('是')),
                            h('button', { type: 'button', className: 'bp-help-history-no', disabled: deleting === item.sessionId,
                                onClick: () => setAsking('') }, 译('否')))
                        : h('button', { type: 'button', className: 'bp-help-history-delete', 'aria-label': 译('删除') + ' ' + 标题,
                            title: 译('删除这段对话'), onClick: () => setAsking(item.sessionId) }, 译('删除')));
            })
            : state.phase === 'ready' ? h('li', { className: 'bp-help-history-note' }, 译('还没有以前的对话')) : null));
}

function BlueprintAssistantButton({ open, onClick }) {
    return h('button', { type: 'button', className: 'bp-help-entry', 'aria-label': 译('Blueprint 助理'), 'aria-expanded': !!open, 'data-on': open ? '' : undefined,
        title: 译('Blueprint 助理'), onClick, dangerouslySetInnerHTML: { __html: ASSISTANT_ICON } });
}

// 还没说过话的那条（12-01 用户挑了丙）：中间偏上一句话说清能问什么，下面四个小按钮；点一个把一句开头放进输入框，不直接发。
// 会话有了标题或动静就收起，换成正常对话。
function BlueprintAssistantHello({ onPick }) {
    use界面语言(react);
    const 开头们 = [[译('怎么用'), 译('我想知道怎么')], [译('排查问题'), 译('出问题了：')],
        [译('做自定义节点'), 译('帮我做一个自定义节点：')], [译('做模板'), 译('帮我做一个模板：')]];
    return h('div', { className: 'bp-help-hello' },
        h('p', {}, 译('Blueprint 怎么用、哪里出了错，都可以问我；也能帮你做自定义节点和模板。')),
        h('div', { className: 'bp-help-starts' }, 开头们.map(([名, 开头]) =>
            h('button', { key: 名, type: 'button', title: 开头 + '…', onClick: () => onPick(开头) }, 名))));
}

function BlueprintAssistantWindow({ open, onClose, tile, grips, renderSlot, SessionProvider, useSessions, openAssistant, readHistory, deleteHistory, fillDraft }) {
    use界面语言(react);
    const [state, setState] = react.useState({ phase: 'idle', error: '' });
    const [session, setSession] = react.useState(null), [connecting, setConnecting] = react.useState(false), [history, setHistory] = react.useState(false);
    const menu = react.useRef(null), root = react.useRef(null);
    // 开头放进去以后把光标放到输入框句尾；输入框里原来有字就不放，只把光标放到它句尾。
    const 填开头 = text => {
        if (session) fillDraft?.(session.sessionId, text);
        requestAnimationFrame(() => {
            const editor = root.current?.querySelector('.bp-conversation-native [contenteditable="true"]');
            if (!editor) return;
            editor.focus();
            const range = document.createRange(); range.selectNodeContents(editor); range.collapse(false);
            const selection = window.getSelection(); selection?.removeAllRanges(); selection?.addRange(range);
        });
    };
    const held = react.useRef(null), sequence = react.useRef(0);
    const row = useSessions(store => session ? store.byId[session.sessionId] : undefined);
    const start = async (新对话 = false, sessionId = '') => {
        const mine = ++sequence.current;
        setHistory(false);
        setState({ phase: 'opening', error: '' });
        try {
            // 帮助自己也要模型来答：没连上就先走连接模型，连好再开。
            if (!模型就绪(await 读取模型连接())) { if (mine === sequence.current) setState({ phase: 'connect', error: '' }); return; }
            const next = await openAssistant(新对话, sessionId);
            if (mine !== sequence.current) { next.reference.release(); return; }
            held.current?.reference.release();
            held.current = next; setSession(next); setState({ phase: 'ready', error: '' });
        } catch (error) {
            if (mine === sequence.current) setState({ phase: 'error', error: error.message || String(error) });
        }
    };
    react.useEffect(() => { if (open && state.phase !== 'ready' && state.phase !== 'opening') void start(); }, [open]);
    react.useEffect(() => () => { sequence.current++; held.current?.reference.release(); held.current = null; }, []);
    // 侧栏开着时按 Esc 收起（只收侧栏，不关窗口），焦点回到 ☰。
    react.useEffect(() => {
        if (!history) return;
        const onKey = event => { if (event.key === 'Escape' && !event.isComposing) { event.stopPropagation(); setHistory(false); menu.current?.focus(); } };
        document.addEventListener('keydown', onKey, true);
        return () => document.removeEventListener('keydown', onKey, true);
    }, [history]);
    react.useEffect(() => { if (!open) setHistory(false); }, [open]);
    const busy = state.phase === 'opening';
    let body;
    if (state.phase === 'ready' && session) {
        body = h(ConversationPane, { key: session.sessionId, view: 'chat', intro: !row?.title && !row?.lastActive ? h(BlueprintAssistantHello, { onPick: 填开头 }) : null },
            h(SessionProvider, { session: session.reference }, renderSlot('main', {}, { entryKey: 'conversation' })));
    } else if (state.phase === 'connect') {
        body = h('div', { className: 'bp-win-body bp-help-status' },
            h('p', {}, 译('帮助也是用模型来回答的。先连上一个模型（比如 DeepSeek），连好就能直接问。')),
            h('button', { type: 'button', className: 'bps-button bps-primary', onClick: () => setConnecting(true) }, 译('连接模型')),
            connecting ? h(BlueprintModelGuide, { mode: 'home', onClose: () => { setConnecting(false); void start(); } }) : null);
    } else if (state.phase === 'error') {
        body = h('div', { className: 'bp-win-body bp-help-status', role: 'alert' },
            h('p', {}, state.error),
            h('button', { type: 'button', className: 'bps-button bps-primary', onClick: () => void start() }, 译('重试')));
    } else {
        body = h('div', { className: 'bp-win-body bp-tab-empty', role: 'status' }, 译('正在打开帮助…'));
    }
    const 能翻 = !!readHistory && state.phase !== 'connect';
    return h('section', { ref: root, className: 'bp-win bp-help', hidden: !open, 'aria-label': 译('Blueprint 助理'), ...tile },
        grips,
        h('div', { className: 'bp-win-head', 'data-bp-handle': '' },
            readHistory ? h('button', { ref: menu, type: 'button', className: 'bp-help-menu', 'aria-expanded': history, 'aria-label': 译('以前的对话'),
                'data-on': history ? '' : undefined, disabled: !能翻, title: 译('以前的对话：点一条接着聊'),
                onClick: () => setHistory(on => !on) }, '☰') : null,
            h('span', { className: 'bp-win-tab', 'data-on': '' }, 译('Blueprint 助理')),
            h('button', { type: 'button', className: 'bp-help-new', disabled: busy || state.phase === 'connect', title: 译('另开一段对话，之前的记录还在'),
                onClick: () => void start(true) }, h('span', { 'aria-hidden': true }, '＋'), 译('新对话')),
            h('button', { type: 'button', className: 'bp-win-x', title: 译('关闭'), 'aria-label': 译('关闭帮助'), onClick: onClose }, '×')),
        h('div', { className: 'bp-help-main' },
            body,
            history && 能翻 ? h('div', { className: 'bp-help-scrim', 'aria-hidden': true, onPointerDown: () => setHistory(false) }) : null,
            history && 能翻 ? h(BlueprintAssistantHistory, { readHistory, deleteHistory, current: session?.sessionId,
                onPick: id => void start(false, id), onDeleted: id => { if (id === session?.sessionId) void start(true); } }) : null));
}
