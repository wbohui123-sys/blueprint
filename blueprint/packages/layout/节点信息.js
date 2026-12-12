// 节点信息页（11-13 晚照新结构，11-18 收敛）：身份头，下面是 studio 读 信息.db 拼好的几段——你是谁、现在、它下面的、问你的，原文照原样排。
// 它下面那一层另有一份清单（list）：每块一行，状态按 等着／在做／做完 三档，画在「它下面的」那一段里。
function BlueprintNodeText({ source, onOpen = null }) {
    const host = react.useRef(null), 开 = react.useRef(onOpen);
    开.current = onOpen;
    // onOpen：给了，正文里点名的文件和 [字](路径) 链接点得开（外部节点对话页，11-26）。
    react.useLayoutEffect(() => { renderNodeMarkdown(host.current, source || '', 开.current ? 路 => 开.current?.(路) : null); }, [source, !!onOpen]);
    return h('div', { className: 'bni-text s2stream' }, h('div', { ref: host, className: 'said' }));
}

/** 原文照原样排（保留换行），不按 Markdown 改写。 */
const BlueprintNodeRaw = ({ text, mono = false }) => h('div', { className: 'bni-raw' + (mono ? ' is-mono' : '') }, text);

const 节点种类名 = { chief: 'Chief of Staff', owner: 'Owner', worker: 'Worker' };
/** 名册的六个状态给人看的字；等节点写在等谁（图纸上那块砖带着）。 */
function 六态字(state, waitFor = [], 等你什么 = '') {
    if (state === '等节点') return 译('等 {list}', { list: waitFor.join('、') || '…' });
    // 等你分两种（11-25）：待回答（它问了问题）、待确认（它交了东西请你看）；后台没给照旧。
    const 等你 = 等你什么 === '回答' ? 译('待回答') : 等你什么 === '确认' ? 译('待确认') : 译('等你回应');
    return ({ 没开始: 译('没开始'), 在做: 译('在做'), 等你, 交了: 译('交了'), 停了: 译('停了') })[state] || '';
}

function BlueprintNodeHeader({ info, tree, status }) {
    const actual = tree?.nodes?.find(item => String(item.号) === String(info.id));
    const isBlueprint = actual?.是Blueprint ?? (String(info.id) === '0');
    const state = actual ? 节点状态(actual, status) : info.status === '完成' ? 'done' : info.status === '去掉' ? 'gone' : info.status === '待做' ? 'idle' : '';
    const statusText = 六态字(info.state, actual?.等谁 || [], info.等你什么 || actual?.等你什么) || (state === 'done' ? 译('已交回') : 项目状态名[state] || 译('状态暂不可用'));
    const kind = info.队员 ? 译('队员') : 节点种类名[info.kind] || (isBlueprint ? 'Chief of Staff' : String(info.kind || '').toUpperCase());
    const fact = (label, value) => value ? h('div', { className: 'bni-fact', key: label }, h('dt', {}, label), h('dd', {}, value)) : null;
    const 为 = actual?.为 || '';
    return h('header', { className: 'bni-identity' },
        h('div', { className: 'bni-overline' }, h('span', {}, `${String(kind).toUpperCase()} / ${info.id}`),
            h('span', { className: 'bni-status', 'data-state': state }, statusText)),
        h('h2', {}, isBlueprint ? 'Chief of Staff' : info.name),
        isBlueprint && info.name && !['Blueprint', 'Superagent', 'Producer', 'Chief of Staff'].includes(info.name) ? h('p', { className: 'bni-caption' }, info.name) : null,
        // 描述放在名字下面一行（11-26 用户：「这个界面的显示优化一下」——原来「它是谁」一段把类型、交给谁、描述又写了一遍）。
        info.描述 ? h('p', { className: 'bni-lede' }, info.描述) : null,
        h('dl', { className: 'bni-facts' },
            fact(info.队员 ? 译('谁开的') : 译('交给'), info.parent ? `${info.parent.id} · ${String(info.parent.id) === '0' ? 'Chief of Staff' : info.parent.name}` : 译('用户')),
            fact(译('自定义节点'), info.大师 || ''),
            fact(译('结果发回'), 为 ? `${为}${tree?.nodes?.find(item => String(item.号) === 为)?.名字 ? ' · ' + tree.nodes.find(item => String(item.号) === 为).名字 : ''}` : '')));
}

/** 几段原文照 studio 给的顺序排；「它下面的」那一段画成清单（编号、名字、三档状态），没有清单就照原文。 */
function BlueprintNodeProfile({ info }) {
    const titles = { '意义': 译('意义'), '你是谁': 译('你是谁'), '现在': 译('现在'), '它下面的': 译('它下面的'), '问你的': 译('问你的'), '它的文件': 译('岗位页'), '接在它后面的': 译('接在它后面的') };
    // 「它是谁」那几样（类型、交给谁、大师、描述）已经在上面的身份头里，不再写一遍（11-26）。
    const segments = (info.segments || []).filter(s => s.title !== '它是谁');
    // 节点文件按 Markdown 排（原来照原文排，# ## > 都露在外面）；开头那行「# N41 名字」和上面的大标题重复，去掉。
    // 排版器不认引用（>），行首的「> 」去掉，照一行普通字排。
    const 文件正文 = text => String(text || '').replace(/^#\s+[^\n]*\n+/, 首 => 首.includes(info.name || '\u0000') || 首.includes(String(info.id)) ? '' : 首)
        .replace(/^>\s?/gm, '');
    const block = (key, title, body) => h('section', { className: 'bni-section', key, 'data-part': key }, h('h3', {}, title), body);
    const listStatus = { 等着: 译('等着'), 在做: 译('在做'), 做完: 译('做完'), 停了: 译('停了') };
    const list = info.list || [];
    const items = list.length ? h('ul', { className: 'bni-items' }, [...list.filter(t => t.status !== '做完'), ...list.filter(t => t.status === '做完')].map(t => h('li', { key: t.id, 'data-done': t.status === '做完' ? 'true' : undefined },
        h('span', { className: 'bni-item-id' }, t.id), h('span', {}, t.text),
        h('span', { className: 'bni-item-tag' }, listStatus[t.status] || t.status)))) : null;
    if (!segments.length && !items) return h('div', { className: 'bni-profile' }, h('p', { className: 'bni-caption' }, 译('没有')));
    return h('div', { className: 'bni-profile' },
        segments.map((s, i) => block(`${s.key}-${i}`, titles[s.title] || s.title || '',
            s.key === 'children' && items ? items
                : s.title === '它的文件' && s.text && s.text !== '还没有' ? h(BlueprintNodeText, { source: 文件正文(s.text) })
                : h(BlueprintNodeRaw, { text: s.title === '它的文件' && s.text === '还没有' ? 译('还没有') : s.text || '' }))),
        items && !segments.some(s => s.key === 'children') ? block('list', titles['它下面的'], items) : null);
}

function BlueprintNodeInformation({ info, tree, status = new Map() }) {
    // 队员（11-27，节点用 dsh 的 subagent 开出来的子会话，编号 N5.1）：内核的节点表里没有它，后台的节点信息读不到；
    // 只写名字、编号、状态和谁开的（图纸的树里就有），不另读。
    if (info.队员) return h('article', { className: 'bni-content', 'data-kind': 'teammate', 'aria-label': 译('节点信息') },
        h(BlueprintNodeHeader, { info, tree, status }),
        h('p', { className: 'bni-caption' }, 译('这是开它的那个节点自己开的队员：照它原来的规矩跑，图上只能开始、暂停、删除。')));
    // 节点交给帮手（dsh subagent）做的一小块：不在名册上，没有自己的几段。
    if (info.sub) return h('article', { className: 'bni-content', 'data-kind': 'sub', 'aria-label': 译('节点信息') },
        h(BlueprintNodeHeader, { info, tree, status }),
        h('section', { className: 'bni-section' }, h('h3', {}, 译('交给它的')), h(BlueprintNodeRaw, { text: info.goal || '—' })),
        h('p', { className: 'bni-caption' }, 译('这是节点交给帮手做的一小块，做完结果回到开它的那个节点。')));
    return h('article', { className: 'bni-content', 'data-kind': info.kind, 'aria-label': 译('节点信息') },
        h(BlueprintNodeHeader, { info, tree, status }), h(BlueprintNodeProfile, { info }));
}

function NodeDocumentBody({ doc, tree, status }) {
    const page = react.useRef(null), [shown, setShown] = react.useState(false), [result, setResult] = react.useState(null), [error, setError] = react.useState(''), [retry, setRetry] = react.useState(0);
    use界面语言(react);
    // 交给帮手的一小块（sub）、队员（11-27）都不在内核的节点表里：照图纸的树拼一份，不去后台读。
    const helper = tree?.nodes?.find(item => (item.sub || item.队员) && String(item.号) === String(doc.id));
    const helperParent = helper && tree.nodes.find(item => item.node_id === (helper.队员 ? helper.上一层 : helper.parent));
    const helperInfo = helper ? { id: helper.号, name: helper.名字, kind: 'sub', sub: true, 队员: !!helper.队员, state: helper.队员 ? helper.状态 : undefined,
        goal: helper.带们?.[0]?.一行 || helper.名字, parent: helperParent ? { id: helperParent.号, name: helperParent.名字 } : null } : null;
    react.useLayoutEffect(() => {
        const wrapper = page.current.parentElement, sync = () => setShown(!wrapper.hidden);
        sync();
        const observer = new MutationObserver(sync);
        observer.observe(wrapper, { attributes: true, attributeFilter: ['hidden'] });
        return () => observer.disconnect();
    }, []);
    react.useEffect(() => {
        if (!shown || helper || !doc.root || doc.id == null) return;
        const controller = new AbortController(); let timer;
        const load = async () => {
            try {
                const data = await readStudio('node-information', { session: doc.root, id: doc.id }, controller.signal);
                if (controller.signal.aborted) return;
                setResult(data.value); setError('');
            } catch (failure) { if (!controller.signal.aborted) setError(译('节点信息暂时读取失败，请重试。')); }
            if (!controller.signal.aborted) timer = setTimeout(load, 5000);
        };
        void load();
        return () => { controller.abort(); clearTimeout(timer); };
    }, [shown, doc.root, doc.id, retry, !!helper]);
    return h('div', { ref: page, className: 'bp-node-doc' },
        error ? h('div', { className: 'bni-error', role: 'alert' }, error,
            h('button', { type: 'button', onClick: () => setRetry(value => value + 1) }, 译('重试'))) : null,
        helperInfo || result ? h(BlueprintNodeInformation, { info: helperInfo || result, tree, status })
            : !error ? h('p', { className: 'bni-loading', role: 'status' }, 译('正在读取节点信息…')) : null);
}

/**
 * 对话页顶上的「节点信息」卡（11-25 用户：「新建节点的这一个对话页上面是空的，能不能显示一些这个节点目前的信息，当做系统对话弹出来，
 * 用户一说话就把它往上推走，但是一直在对话里」；五样都要）。只是界面：不写进 dsh 会话、不送给模型。
 * 内容照 studio 的 node-information 现读（和节点信息页同一份），每 5 秒再读一次，名字、简介、位置、状态变了跟着变。
 */
function BlueprintNodeIntro({ doc, openFile }) {
    use界面语言(react);
    const [info, setInfo] = react.useState(null), [error, setError] = react.useState('');
    const root = doc?.root, id = doc?.id;
    react.useEffect(() => {
        setInfo(null); setError('');
        if (!root || id == null) return;
        const controller = new AbortController(); let timer;
        const load = async () => {
            if (!document.hidden) {
                try {
                    const data = await readStudio('node-information', { 项目: root, id }, controller.signal);
                    if (controller.signal.aborted) return;
                    setInfo(data.value); setError('');
                } catch (failure) { if (!controller.signal.aborted) setError(failure?.message || String(failure)); }
            }
            if (!controller.signal.aborted) timer = setTimeout(load, 5000);
        };
        void load();
        return () => { controller.abort(); clearTimeout(timer); };
    }, [root, id]);
    // 滑到对话末尾可以确认看过结果。问题仍留在收件箱里，直到用户回答。
    const 标 = react.useRef(null), 发过 = react.useRef('');
    const 要确认 = info?.等你什么 === '确认';
    react.useEffect(() => {
        if (!要确认) { 发过.current = ''; return; }
        const 键 = `${root}#${id}`;
        const 看 = () => {
            const 它 = 标.current;
            if (!它 || !document.contains(它) || document.hidden || 发过.current === 键) return;
            if (!(它.hidden ? 它.parentElement : 它)?.getClientRects().length) return; // 这一页没在眼前
            const 滚 = 它.closest('[data-conversation-scroll]');
            if (滚 && (!滚.offsetParent || 滚.scrollHeight - 滚.scrollTop - 滚.clientHeight > 4)) return;
            发过.current = 键;
            fetch('/studio/api/platform', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 动作: '看过', 编号: id, 项目: root }) })
                .then(r => r.json()).then(d => {
                    if (!d?.ok) throw new Error(d?.message || 译('没办成'));
                    if (d.value?.看过?.length) setInfo(was => was?.等你什么 === '确认' ? { ...was, 等你什么: undefined, state: '交了' } : was);
                })
                .catch(failure => { 发过.current = ''; setError(failure?.message || String(failure)); });
        };
        const 滚 = 标.current?.closest('[data-conversation-scroll]');
        滚?.addEventListener('scroll', 看, { passive: true });
        const timer = setInterval(看, 1000);
        看();
        return () => { 滚?.removeEventListener('scroll', 看); clearInterval(timer); };
    }, [要确认, root, id]);
    if (!info) return null;
    // 第三版（11-26 用户：「对话页不要放这么多东西，变成之前版本，放简单的信息就行，把对话框都挤没了」）：只两样——它管什么（简介）、
    // 它接着谁的活（根节点没有）；两样都没有不画。交代给它的话（节点文件全文）不放这里，在左窗「节点信息」页的「它的文件」一段。
    // 原来第二版（11-25）把节点文件整段摆在这里；11-26 系统认得到带名字的节点文件以后，这一段长到把输入框挤没了。
    const 简介 = String(info.描述 || '').trim();
    // 你开节点时写的话（11-30 用户：「这个地方，我希望显示用户全部的话」）：简介是从这段话截的（第一行前 25 个字，加节点.js 描述Of），
    // 简介正好是节点文件第一行的开头，就摆整段原话；plan 开的节点简介是它另写的，照旧只摆简介。很长时卡里自己滚，不把输入框挤没（11-26）。
    const 文 = String(info.文件 || '').trim(), 首行 = 文.split('\n').map(行 => 行.trim()).find(Boolean) || '';
    const 原话 = 简介 && 首行.startsWith(简介) && 文 !== 简介 ? 文 : '';
    // 两样都没有也留一个看不见的记号：看过要靠它找到对话的滚动区。
    if (!简介 && !info.parent) return h('span', { ref: 标, hidden: true });
    return h('section', { ref: 标, className: 'bni-intro', 'aria-label': 译('节点信息'), 'data-error': error ? '' : undefined },
        简介 ? h('p', { className: 'bni-intro-desc', 'data-full': 原话 ? '' : undefined }, 原话 || 简介) : null,
        info.parent ? h('p', { className: 'bni-intro-from' }, 译('接着 {name} 的活', { name: `${info.parent.id}「${info.parent.name || ''}」` })) : null);
}
