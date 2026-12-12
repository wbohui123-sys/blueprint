// 座位是长期职责与积累；会话与对话仍属于具体分身。
function BlueprintSeatNameplate({ selection, data }) {
    const seat = data?.tree?.project === selection.root ? 座位页数据(data.tree, selection.key, data.currentWork) : null;
    return h('div', { className: 'bp-node-plate bp-seat-plate', 'data-bp-handle': '', 'aria-label': 译('当前座位：{name}', { name: seat?.name || selection.name || 译('正在读取') }) },
        h('i', {}, seat?.code || selection.code || 'SEAT'), h('em', {}, 'SEAT'),
        h('b', {}, seat?.name || selection.name || 译('正在读取')));
}

// 入口直接呈现档案与原生输入，不创建名册节点，也不跳转到准备页。
function BlueprintSeatPane({ selection, data, project, prepare, onAvatar, renderSlot, SessionProvider, read, openFile }) {
    const [draft, setDraft] = react.useState(null), [error, setError] = react.useState(''), [retry, setRetry] = react.useState(0);
    const seat = selection && data?.tree?.project === selection.root ? 座位页数据(data.tree, selection.key, data.currentWork) : null;
    react.useEffect(() => {
        if (!selection || !seat || !project) return;
        let active = true, record;
        setDraft(null); setError('');
        void prepare(selection, project).then(value => {
            record = value;
            if (active) {
                value.onSent = doc => active ? onAvatar(doc) : undefined;
                setDraft(value);
            }
        }, failure => { if (active) setError(failure.message || String(failure)); });
        return () => { active = false; if (record) record.onSent = null; };
    }, [selection, project?.root, project?.workspaceId, !!seat, prepare, retry]);
    // 新建阶段撤了（新结构 11-05）：总座位不再有页。
    if (!selection || !seat || seat.total) return null;
    return h(ConversationPane, { view: 'chat',
        intro: h(BlueprintEmptyAvatar, { draft: seat, root: selection.root, read, openFile }) },
        error ? h('div', { className: 'bps-draft-error', role: 'alert' }, h('p', { className: 'bps-error' }, error),
            h('button', { type: 'button', className: 'bps-button', onClick: () => setRetry(value => value + 1) }, 译('重试'))) : null,
        draft ? h(SessionProvider, { session: draft.reference }, renderSlot('main', {}, { entryKey: 'conversation' })) : null);
}

// 旧空白分身的档案；输入与执行继续走原生对话。
function BlueprintEmptyAvatar({ draft, root, read, openFile }) {
    const [error, setError] = react.useState(''), [lessonsOpen, setLessonsOpen] = react.useState(false);
    react.useEffect(() => { setLessonsOpen(false); setError(''); }, [root, draft.name]);
    const open = path => { setError(''); Promise.resolve().then(() => openFile(root, path)).catch(failure => setError(failure.message || String(failure))); };
    const entry = (paths, title, description, onClick, options = {}) => h('button', { type: 'button', className: 'bps-folio-file', onClick, ...options },
        h('span', { className: 'bps-folio-icon', dangerouslySetInnerHTML: { __html: icon(paths) } }),
        h('span', { className: 'bps-folio-file-text' }, h('strong', {}, title), h('small', {}, description)),
        h('span', { className: 'bps-folio-arrow', 'aria-hidden': true }, '↗'));
    return h('section', { className: 'bps-avatar-start bps-avatar-folio', 'aria-label': 译('新分身信息') },
        h('div', { className: 'bps-folio-content' }, h('header', { className: 'bps-folio-identity' },
            h('div', { className: 'bps-folio-overline' }, h('span', {}, draft.code ? `SEAT / ${draft.code}` : 'SEAT'), h('span', {}, 译('新分身'))),
            h('h2', {}, draft.name), h('p', { className: 'bps-folio-scope' }, draft.scope || 译('承接工作目标，建立组织、分配职责，协调推进。')),
            draft.现状 || draft.经验数 || draft.历任?.length ? h(react.Fragment, null,
                h('div', { className: 'bps-folio-files', 'aria-label': 译('座位积累') },
                    draft.现状 ? entry('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>', 译('现状页'), 译('成品现在由哪几部分组成、怎么打开'), () => open(draft.现状)) : null,
                    ...(draft.历任 || []).map((item, index) => entry('<path d="M4 19V5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2z"/><path d="M8 7h6M8 11h6"/>',
                        译('第 {n} 阶段', { n: index + 1 }) + ' · ' + item.名字, 译('那一阶段怎么分工、怎么做、发现了什么'), () => open(item.文档), { key: item.号 })),
                    entry('<rect x="8" y="3" width="13" height="15" rx="2"/><path d="M16 18v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h3"/>', 译('经验'), 译('{n} 条工作积累', { n: draft.经验数 ?? '—' }), () => setLessonsOpen(value => !value), { 'aria-expanded': lessonsOpen })),
                lessonsOpen ? h('div', { className: 'bps-folio-lessons' }, h(BlueprintSeatLessons, { project: { root }, seat: draft, read, openDocument: open })) : null) : null),
        error ? h('p', { className: 'bps-error', role: 'alert' }, error) : null,
        h('p', { className: 'bps-folio-work-caption' }, 译('在这里开始新的工作。'))));
}
