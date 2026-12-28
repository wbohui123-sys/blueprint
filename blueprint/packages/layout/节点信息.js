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

function 节点文件去重标题(text, info) {
    return String(text || '').replace(/^#[ \t]+[^\n]*(?:\n+|$)/, first =>
        first.includes(info.name || '\u0000') || (info.id != null && first.includes(String(info.id))) ? '' : first);
}

const 节点种类名 = { chief: 'Chief of Staff', owner: 'Owner', worker: 'Worker' };
/** 名册的六个状态给人看的字；等节点写在等谁（图纸上那块砖带着）。 */
function 六态字(state, waitFor = [], 等你什么 = '') {
    if (state === '等节点') return 译('等 {list}', { list: waitFor.join('、') || '…' });
    // 等你分两种（11-25）：待回答（它问了问题）、待确认（它交了东西请你看）；后台没给照旧。
    const 等你 = 等你什么 === '回答' ? 译('待回答') : 等你什么 === '确认' ? 译('待确认') : 译('等你回应');
    return ({ 没开始: 译('没开始'), 在做: 译('在做'), 等你, 交了: 译('交了'), 停了: 译('停了') })[state] || '';
}

function BlueprintNodeHeader({ info, tree, status, nameEditor = null }) {
    const actual = tree?.nodes?.find(item => String(item.号) === String(info.id));
    const isBlueprint = actual?.是Blueprint ?? (String(info.id) === '0');
    const state = actual ? 节点状态(actual, status) : info.status === '完成' ? 'done' : info.status === '去掉' ? 'gone' : info.status === '待做' ? 'idle' : '';
    const statusText = 六态字(info.state, actual?.等谁 || [], info.等你什么 || actual?.等你什么) || (state === 'done' ? 译('已交回') : 项目状态名[state] || 译('状态暂不可用'));
    const kind = info.队员 ? 译('队员') : info.Agent名 || 节点种类名[info.kind] || (isBlueprint ? 'Chief of Staff' : String(info.kind || ''));
    const upstream = Array.isArray(info.上游) ? info.上游 : info.parent ? [info.parent] : [];
    const relation = n => `${n.id} · ${String(n.id) === '0' ? 'Chief of Staff' : n.name || ''}`;
    const fact = (label, value) => value ? h('div', { className: 'bni-fact', key: label }, h('dt', {}, label), h('dd', {}, value)) : null;
    const 为 = actual?.为 || '';
    const firstLine = String(info.文件 || '').split('\n').map(line => line.trim()).find(Boolean) || '';
    const showDescription = info.描述 && (!nameEditor || !firstLine.startsWith(info.描述));
    return h('header', { className: 'bni-identity' },
        h('div', { className: 'bni-overline' }, h('span', {}, `${info.id} · ${kind}`),
            h('span', { className: 'bni-status', 'data-state': state }, statusText)),
        nameEditor || h('h2', {}, isBlueprint ? 'Chief of Staff' : info.name),
        isBlueprint && info.name && !['Blueprint', 'Superagent', 'Producer', 'Chief of Staff'].includes(info.name) ? h('p', { className: 'bni-caption' }, info.name) : null,
        // 描述放在名字下面一行（11-26 用户：「这个界面的显示优化一下」——原来「它是谁」一段把类型、交给谁、描述又写了一遍）。
        showDescription ? h('p', { className: 'bni-lede' }, info.描述) : null,
        h('dl', { className: 'bni-facts' },
            fact(info.队员 ? 译('谁开的') : 译('上游节点'), upstream.length ? upstream.map(relation).join('、') : 译('用户')),
            fact(译('自定义节点'), info.大师 || ''),
            fact(译('并行伙伴'), (info.并行伙伴 || []).map(relation).join('、')),
            fact(译('结果发回'), 为 ? `${为}${tree?.nodes?.find(item => String(item.号) === 为)?.名字 ? ' · ' + tree.nodes.find(item => String(item.号) === 为).名字 : ''}` : '')));
}

/** 几段原文照 studio 给的顺序排；「它下面的」那一段画成清单（编号、名字、三档状态），没有清单就照原文。 */
function BlueprintNodeProfile({ info, editable = false, openFile = null }) {
    const titles = { '意义': 译('意义'), '你是谁': 译('你是谁'), '现在': 译('现在'), '它下面的': 译('它下面的'), '问你的': 译('问你的'), '它的文件': 译('岗位页'), '接在它后面的': 译('接在它后面的') };
    // 「它是谁」那几样（类型、交给谁、大师、描述）已经在上面的身份头里，不再写一遍（11-26）。
    const segments = (info.segments || []).filter(s => s.title !== '它是谁' && (!editable || s.title !== '它的文件'));
    // 节点文件按 Markdown 排（原来照原文排，# ## > 都露在外面）；开头那行「# N41 名字」和上面的大标题重复，去掉。
    // 排版器不认引用（>），行首的「> 」去掉，照一行普通字排。
    const 文件正文 = text => 节点文件去重标题(text, info).replace(/^>\s?/gm, '');
    const block = (key, title, body) => h('section', { className: 'bni-section', key, 'data-part': key }, h('h3', {}, title), body);
    const listStatus = { 等着: 译('等着'), 在做: 译('在做'), 做完: 译('做完'), 停了: 译('停了') };
    const list = info.list || [];
    const items = list.length ? h('ul', { className: 'bni-items' }, [...list.filter(t => t.status !== '做完'), ...list.filter(t => t.status === '做完')].map(t => h('li', { key: t.id, 'data-done': t.status === '做完' ? 'true' : undefined },
        h('span', { className: 'bni-item-id' }, t.id), h('span', {}, t.text),
        h('span', { className: 'bni-item-tag' }, listStatus[t.status] || t.status)))) : null;
    if (!segments.length && !items) return editable ? null : h('div', { className: 'bni-profile' }, h('p', { className: 'bni-caption' }, 译('没有')));
    return h('div', { className: 'bni-profile' },
        segments.map((s, i) => block(`${s.key}-${i}`, titles[s.title] || s.title || '',
            s.key === 'children' && items ? items
                : s.title === '它的文件' && s.text && s.text !== '还没有' ? h(BlueprintNodeText, { source: 文件正文(s.text), onOpen: openFile })
                : h(BlueprintNodeRaw, { text: s.title === '它的文件' && s.text === '还没有' ? 译('还没有') : s.text || '' }))),
        items && !segments.some(s => s.key === 'children') ? block('list', titles['它下面的'], items) : null);
}

const 节点模型键Of = value => value?.provider && value?.model ? `${value.provider}\n${value.model}` : '';
const 节点模型清单Of = value => value?.provider && value?.model ? { provider: value.provider, model: value.model, ...(value.reasoningEffort ? { reasoningEffort: value.reasoningEffort } : {}) } : null;
const 外部模型清单Of = value => value?.model || value?.effort ? { model: value.model || '', effort: value.effort || '' } : null;
const 外部节点信息 = info => !!info.Agent && info.Agent !== 'dsh';

/** 模型目录取各 Agent 已有的服务；保存仍走同一个改节点接口。 */
function BlueprintNodeModelFields({ info, root, value, onChange, disabled, displayedModel }) {
    const external = 外部节点信息(info), agent = info.AgentKey || info.Agent;
    const [catalog, setCatalog] = react.useState(null), [error, setError] = react.useState('');
    const proposed = external ? (value ? info.外部当前模型 : info.建议外部模型) : info.建议模型;
    const requestModel = external ? value?.model || proposed?.model || info.外部当前模型?.model || '' : '';
    react.useEffect(() => {
        const controller = new AbortController(); let sequence = 0;
        const load = async () => {
            const run = ++sequence;
            try {
                const result = external
                    ? await readStudio('subagents/models', { agent, project: root, ...(requestModel ? { model: requestModel } : {}) }, controller.signal)
                    : await fetch('/studio/api/rpc', { method: 'POST', credentials: 'same-origin', cache: 'no-store', signal: controller.signal,
                        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ method: 'llm.models', payload: {} }) }).then(async response => {
                            const data = await response.json(); if (!response.ok || !data?.ok) throw new Error(data?.message || 译('模型目录读取失败')); return data;
                        });
                if (!controller.signal.aborted && run === sequence) { setCatalog(external ? result.value?.[agent] || {} : result.value || {}); setError(''); }
            } catch (failure) { if (!controller.signal.aborted && run === sequence) setError(failure?.message || 译('模型目录读取失败')); }
        };
        const event = external ? 'blueprint-agents-readiness-changed' : 'blueprint-models-changed';
        void load(); window.addEventListener(event, load);
        return () => { controller.abort(); window.removeEventListener(event, load); };
    }, [external, agent, root, requestModel]);
    const groups = external ? [{ id: '', name: info.Agent名 || agent, models: (catalog?.模型们 || []).filter(m => m.id) }] : (catalog?.groups || []).filter(g => g.models?.length);
    const modelOf = key => groups.flatMap(g => g.models.map(m => ({ ...m, provider: g.id }))).find(m => (external ? m.id : `${m.provider}\n${m.id}`) === key);
    const suggested = external ? { model: proposed?.model || info.外部当前模型?.model || (displayedModel === undefined ? catalog?.当前?.model : '') }
        : displayedModel ?? proposed ?? catalog?.default ?? null;
    const savedKey = external ? value?.model || '' : 节点模型键Of(value);
    const needsModel = external && !savedKey && !suggested.model;
    const modelKey = savedKey || (external ? suggested?.model || '' : 节点模型键Of(suggested));
    const actual = modelOf(modelKey), name = key => modelOf(key)?.name || modelOf(key)?.名字 || key.split('\n').at(-1);
    const options = external ? (actual?.档们 ?? (modelKey?.startsWith('magpie:') || (info.外部ACP && modelKey !== catalog?.当前?.model) ? [] : catalog?.档们) ?? []).filter(Boolean).map(id => ({ id, name: id === 'off' ? 译('关闭思考') : id === 'default' ? 译('模型默认') : id }))
        : actual?.reasoning?.efforts || [];
    const effortKey = external ? 'effort' : 'reasoningEffort';
    const modelDefault = external ? actual?.默认档 || (catalog?.当前?.model === modelKey && catalog.默认档) || (options.length === 1 ? options[0].id : '') : actual?.reasoning?.defaultEffort || '';
    const inheritedEffort = !savedKey && !external ? suggested?.[effortKey] : '';
    const sameModel = (external ? displayedModel?.model : 节点模型键Of(displayedModel)) === modelKey;
    const effort = value?.[effortKey] || (sameModel ? displayedModel?.[effortKey] : '') || inheritedEffort || modelDefault;
    const modelPlaceholder = needsModel ? 译('请选择模型') : suggested?.model
        ? (displayedModel === undefined ? `${译('沿用默认')} · ` : '') + name(external ? suggested.model : 节点模型键Of(suggested))
        : catalog || displayedModel !== undefined ? 译('请选择模型') : 译('正在读模型…');
    const effortPlaceholder = displayedModel === undefined ? 译('模型默认')
        : (sameModel && displayedModel?.档位状态 === '无档位' || external && actual && !options.length) ? 译('无思考档位') : 译('请选择思考强度');
    const selectModel = e => {
        const key = e.target.value;
        if (!key) { onChange(null); return; }
        const m = modelOf(key);
        if (!m) return;
        onChange(external ? { model: m.id, effort: m.默认档 || '' } : { provider: m.provider, model: m.id, reasoningEffort: m.reasoning?.defaultEffort || '' });
    };
    const selectEffort = e => {
        if (!modelKey) return;
        const next = e.target.value;
        if (external) onChange({ ...(value || {}), model: savedKey || modelKey, effort: next });
        else { const [provider, model] = modelKey.split('\n'); onChange({ provider, model, ...(next ? { reasoningEffort: next } : {}) }); }
    };
    return h('div', { className: 'bni-models' },
        h('label', { className: 'bni-field' }, h('span', {}, 译('模型')),
            h('select', { value: savedKey, disabled: disabled || !groups.some(g => g.models.length), onChange: selectModel },
                h('option', { value: '' }, modelPlaceholder),
                savedKey && !modelOf(savedKey) ? h('option', { value: savedKey }, name(savedKey)) : null,
                groups.map(group => h('optgroup', { key: group.id || agent, label: group.name || group.id }, group.models.map(m => h('option', { key: m.id, value: external ? m.id : `${group.id}\n${m.id}` }, m.名字 || m.name || m.id)))))),
        h('label', { className: 'bni-field' }, h('span', {}, 译('思考强度')),
            h('select', { value: effort || '', disabled: disabled || !options.length, onChange: selectEffort },
                h('option', { value: '' }, effortPlaceholder),
                effort && !options.some(item => item.id === effort) ? h('option', { value: effort }, effort) : null,
                options.map(item => h('option', { key: item.id, value: item.id }, item.name || item.id)))),
        error ? h('p', { role: 'alert', className: 'bni-caption' }, error) : null);
}

/** 只提交编辑过的字段，轮询中的其他字段仍然使用服务器最新信息。 */
function 节点信息改动(info, draft) {
    const patch = {};
    if (draft.name !== undefined && draft.name.trim() !== String(info.name || '')) patch.名字 = draft.name.trim();
    if (draft.file !== undefined && draft.file.trim() !== String(info.文件 || '').trim()) patch.关键信息 = draft.file.trim();
    if (draft.blueprint && draft.blueprint.text.trim() !== info.蓝图提示) {
        patch.蓝图提示 = draft.blueprint.text.trim();
        patch.蓝图Agent = draft.blueprint.agent;
    }
    if (Object.hasOwn(draft, 'model')) {
        const external = 外部节点信息(info), field = external ? '外部模型' : '模型', clean = external ? 外部模型清单Of : 节点模型清单Of;
        if (JSON.stringify(clean(info[field])) !== JSON.stringify(clean(draft.model))) patch[field] = clean(draft.model);
    }
    return patch;
}

// 写入由节点自己的队列负责，离开页面也能完成。
const 节点信息草稿们 = new Map();
const 节点信息监听们 = new Set();
const 订阅节点信息草稿 = listener => { 节点信息监听们.add(listener); return () => 节点信息监听们.delete(listener); };
const 有节点信息待保存 = entry => !!entry?.info && (entry.snapshot.saving || !!Object.keys(节点信息改动(entry.info, entry.snapshot.draft)).length);
const 节点信息空草稿 = Object.freeze({ draft: {}, saving: false, error: '' });
function 节点信息草稿Of(doc) {
    if (!doc?.root || doc.id == null) return null;
    const key = JSON.stringify([doc.root, String(doc.id)]);
    let entry = 节点信息草稿们.get(key);
    if (!entry) {
        entry = { root: doc.root, id: doc.id, snapshot: 节点信息空草稿, listeners: new Set(), timer: null, queued: false };
        entry.subscribe = listener => { entry.listeners.add(listener); return () => entry.listeners.delete(listener); };
        entry.getSnapshot = () => entry.snapshot;
        节点信息草稿们.set(key, entry);
    }
    return entry;
}
function 节点草稿更新(entry, fields) {
    entry.snapshot = { ...entry.snapshot, ...fields };
    for (const listener of entry.listeners) listener();
    for (const listener of 节点信息监听们) listener();
}
function 节点信息覆盖(info, patch) {
    if (!info) return info;
    let 描述 = info.描述;
    if (patch.关键信息 !== undefined) {
        const 首行 = String(info.文件 ?? '').trim().split('\n', 1)[0].trim();
        if (!描述 || 描述 === 首行.slice(0, 600) || 描述 === [...首行].slice(0, 25).join(''))
            描述 = [...patch.关键信息.trim().split('\n', 1)[0].trim()].slice(0, 25).join('');
    }
    return { ...info, ...(patch.名字 !== undefined ? { name: patch.名字 } : {}), ...(patch.关键信息 !== undefined ? { 文件: patch.关键信息, 描述 } : {}),
        ...(patch.蓝图提示 !== undefined ? { 蓝图提示: patch.蓝图提示 } : {}),
        ...(Object.hasOwn(patch, '模型') ? { 模型: patch.模型 } : {}), ...(Object.hasOwn(patch, '外部模型') ? { 外部模型: patch.外部模型 } : {}) };
}
function 保存节点信息(entry) {
    clearTimeout(entry.timer); entry.timer = null;
    if (entry.composing) return;
    if (entry.snapshot.saving) { entry.queued = true; return entry.inFlight; }
    const { draft } = entry.snapshot, patch = 节点信息改动(entry.info, draft);
    if (!Object.keys(patch).length) {
        if (Object.keys(draft).length || entry.snapshot.error) 节点草稿更新(entry, { draft: {}, error: '' });
        return;
    }
    if (!String(draft.name ?? entry.info.name ?? '').trim()) { 节点草稿更新(entry, { error: 译('要写名字') }); return; }
    节点草稿更新(entry, { saving: true, error: '' });
    const write = async () => {
        let failed = false;
        try {
            const response = await fetch('/studio/api/platform', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
                keepalive: !!globalThis.document?.hidden,
                body: JSON.stringify({ 项目: entry.root, 动作: '改节点', 编号: entry.id, ...patch }) });
            const data = await response.json().catch(() => null);
            if (!response.ok || !data?.ok || data.value?.ok === false) throw new Error(data?.value?.message || data?.message || 译('保存失败'));
            // 同一字段在请求期间又被编辑，保留新的草稿；只清掉已保存的版本。
            const remaining = { ...entry.snapshot.draft };
            for (const key of Object.keys(draft)) if (remaining[key] === draft[key]) delete remaining[key];
            entry.info = 节点信息覆盖(entry.info, patch);
            节点草稿更新(entry, { draft: remaining, ...(patch.关键信息 !== undefined ? { savedFile: patch.关键信息 } : {}),
                ...(patch.蓝图提示 !== undefined ? { savedBlueprint: patch.蓝图提示 } : {}) });
            更新节点资料(entry.root, entry.id, patch);
            entry.onSaved?.({ root: entry.root, id: entry.id });
            window.dispatchEvent(new CustomEvent('blueprint-node-information-changed', { detail: { root: entry.root, id: entry.id, patch } }));
        } catch (failure) { failed = true; 节点草稿更新(entry, { error: failure?.message || 译('保存失败') }); }
        finally {
            entry.inFlight = null;
            节点草稿更新(entry, { saving: false });
            const queued = entry.queued; entry.queued = false;
            if (queued && !failed) void 保存节点信息(entry);
        }
    };
    return entry.inFlight = write();
}
function 安排节点信息保存(entry, immediate = false) {
    clearTimeout(entry.timer); entry.timer = null;
    if (entry.composing) return;
    if (immediate) void 保存节点信息(entry);
    else entry.timer = setTimeout(() => void 保存节点信息(entry), 650);
}

/** 启动入口与模型编辑入口都等正在写的节点信息，失败时不把旧配置交给 Agent。 */
async function flushBlueprintNodeInformation(root, id) {
    const entries = [...节点信息草稿们.values()].filter(entry => entry.root === root && (id == null || String(id) === String(entry.id)));
    for (const entry of entries) {
        while (有节点信息待保存(entry)) {
            if (entry.composing) throw new Error(译('请先完成节点信息的编辑'));
            await 保存节点信息(entry);
            if (entry.snapshot.error) throw new Error(entry.snapshot.error);
        }
    }
    return true;
}
function useBlueprintNodeInformationPending(sessionId) {
    return react.useSyncExternalStore(订阅节点信息草稿, () => !!sessionId && [...节点信息草稿们.values()].some(entry => entry.session === sessionId && 有节点信息待保存(entry)));
}
if (typeof globalThis !== 'undefined') {
    const shared = globalThis.__blueprintShared ||= {};
    shared.warmNodeInformation = 预热节点信息;
    shared.invalidateNodeInformation = (root, id) => 更新节点资料(root, id);
    shared.flushNodeInformation = flushBlueprintNodeInformation;
    shared.nodeInformationPending = (root, id) => 有节点信息待保存(节点信息草稿们.get(JSON.stringify([root, String(id)])));
    shared.nodeInformationExternalModel = (root, id) => 节点信息草稿们.get(JSON.stringify([root, String(id)]))?.info?.外部模型;
    shared.setNodeInformationExternalModel = async (root, id, value) => {
        const entry = 节点信息草稿们.get(JSON.stringify([root, String(id)]));
        if (!entry?.info || !外部节点信息(entry.info)) return false;
        节点草稿更新(entry, { draft: { ...entry.snapshot.draft, model: value }, error: '' });
        await flushBlueprintNodeInformation(root, id);
        return true;
    };
    shared.nodeInformationPendingModel = (root, id) => {
        const entry = 节点信息草稿们.get(JSON.stringify([root, String(id)]));
        return !!entry && Object.hasOwn(entry.snapshot.draft, 'model');
    };
}
function BlueprintNodeRelations({ info, openRelatedNode }) {
    const 上游 = info.上游 ?? (info.parent ? [info.parent] : []);
    const groups = [[译('上游节点'), 上游], [译('接在它后面的'), info.下游 || []], [译('并行伙伴'), info.并行伙伴 || []]];
    const rows = groups.filter(([, items]) => items.length)
        .map(([title, items]) => h('section', { key: title, className: 'bni-relation-group' },
            h('h3', null, title),
            h('ul', { className: 'bni-items' }, items.map(item => h('li', { key: item.id },
                openRelatedNode ? h('button', { type: 'button', onClick: () => void openRelatedNode(item) },
                    h('span', { className: 'bni-item-id' }, item.id), h('span', null, item.name),
                    h('span', { className: 'bni-item-tag' }, 六态字(item.state, item.等谁 || [], item.等你什么)))
                    : `${item.id} · ${item.name}`)))));
    return rows.length ? h('section', { className: 'bni-relations', 'aria-label': 译('节点关系') }, rows)
        : h('p', { className: 'bni-relations-empty' }, 译('这个节点目前没有连线。'));
}

function BlueprintNodeInformation({ info, tree, status = new Map(), doc, onSaved, openFile = null, openRelatedNode,
    part = 'all', displayedModel, editingName = false, preview = false, onPreview }) {
    const entry = info.队员 || info.sub ? null : 节点信息草稿Of(doc);
    const { draft, saving, error, savedFile, savedBlueprint } = react.useSyncExternalStore(entry?.subscribe || (() => () => {}), entry?.getSnapshot || (() => 节点信息空草稿));
    if (entry) {
        const key = 节点资料键(doc.root, doc.id, doc);
        if (!entry.info || key !== entry.readKey || 节点资料缓存.get(key)?.info === info) { entry.info = info; entry.readKey = key; }
        if (onSaved) entry.onSaved = onSaved;
        entry.session = info.session || doc.nodeSession || doc.session || entry.session;
        info = entry.info;
    }
    // 队员、帮手没有节点自己的文件和配置，保持只读。
    if (info.队员) return h('article', { className: 'bni-content', 'data-kind': 'teammate', 'aria-label': 译('节点信息') },
        h(BlueprintNodeHeader, { info, tree, status }),
        h('p', { className: 'bni-caption' }, 译('这是开它的那个节点自己开的队员：照它原来的规矩跑，图上只能开始、暂停、删除。')));
    if (info.sub) return h('article', { className: 'bni-content', 'data-kind': 'sub', 'aria-label': 译('节点信息') },
        h(BlueprintNodeHeader, { info, tree, status }),
        h('section', { className: 'bni-section' }, h('h3', {}, 译('交给它的')), h(BlueprintNodeRaw, { text: info.goal || '—' })),
        h('p', { className: 'bni-caption' }, 译('这是节点交给帮手做的一小块，做完结果回到开它的那个节点。')));
    if (!doc?.root) return h('article', { className: 'bni-content', 'data-kind': info.kind, 'aria-label': 译('节点信息') },
        h(BlueprintNodeHeader, { info, tree, status }), h(BlueprintNodeProfile, { info, openFile }));
    if (part === 'graph') return h(BlueprintNodeRelations, { info, openRelatedNode });
    const modelField = 外部节点信息(info) ? '外部模型' : '模型';
    const patch = 节点信息改动(info, draft), dirty = !!Object.keys(patch).length;
    const update = (name, value, immediate = false) => {
        节点草稿更新(entry, { draft: { ...entry.snapshot.draft, [name]: value }, error: '' });
        安排节点信息保存(entry, immediate);
    };
    const save = event => { event.preventDefault(); void 保存节点信息(entry); };
    const textEvents = {
        onBlur: () => 安排节点信息保存(entry, true),
        onCompositionStart: () => { entry.composing = true; },
        onCompositionEnd: () => { entry.composing = false; 安排节点信息保存(entry); },
    };
    const model = Object.hasOwn(draft, 'model') ? draft.model : info[modelField];
    const nameEditor = h('label', { className: 'bni-field bni-name' }, h('span', {}, 译('节点名称')),
        h('input', { 'data-bni-name': '', value: draft.name ?? info.name ?? '', maxLength: 60, ...textEvents, onChange: e => update('name', e.target.value) }));
    const split = part !== 'all';
    const blueprint = part === 'blueprint', documentPart = blueprint || part === 'file';
    if (blueprint && info.蓝图提示 == null) return h('p', { className: 'bni-loading' }, 译('这一页的服务还没加载，重启 Blueprint 后再打开'));
    const heading = blueprint ? 译('Blueprint Prompt') : 译('节点 Prompt');
    const text = blueprint ? draft.blueprint?.text ?? info.蓝图提示 : draft.file ?? info.文件 ?? '';
    const brief = h('label', { className: 'bni-field bni-key-information', hidden: preview }, split ? null : h('span', {}, 译('节点 Prompt')),
        h('textarea', { key: part, 'data-bni-file': blueprint ? undefined : '', 'aria-label': split ? heading : undefined, rows: 4, maxLength: blueprint ? undefined : 20000,
            value: text, ...textEvents, onChange: e => blueprint
                ? update('blueprint', { text: e.target.value, agent: info.Agent }) : update('file', e.target.value),
            placeholder: blueprint ? 译('在这里输入 Blueprint Prompt…') : split ? 译('在这里输入任务和期望结果…') : 译('写给这个节点的话') }));
    const saveStatus = error ? 译('保存失败') : saving ? 译('保存中…') : dirty ? 译('未保存')
        : (blueprint ? savedBlueprint : savedFile) === text.trim() ? 译('已保存') : 译('自动保存');
    const timing = 外部节点信息(info) ? 译('新会话开场时读取') : 译('开场或压缩上下文后读取');
    const toolbar = documentPart ? h('header', { className: 'bpp-inspector-head bni-prompt-head' },
        h('h2', { className: 'bpp-panel-title' }, heading),
        h('span', { className: 'bni-timing' }, blueprint ? 译('仅此节点') : timing),
        h('div', { className: 'bpp-inspector-actions' },
            h('span', { className: 'bpp-scope', role: 'status' }, saveStatus),
            error ? h('button', { type: 'submit', className: 'bpp-button' }, 译('重试')) : null,
            blueprint && info.蓝图原版 != null && !dirty && !saving ? h('button', { type: 'button', className: 'bpp-link',
                onClick: () => {
                    if (window.confirm(译('恢复这个节点的 Blueprint Prompt？当前修改会被替换。')))
                        update('blueprint', { text: info.蓝图原版, agent: info.Agent }, true);
                } }, 译('恢复原版')) : null,
            !blueprint && h('div', { className: 'bni-view-switch' },
                h('button', { type: 'button', 'aria-pressed': !preview, onClick: () => onPreview(false) }, 译('编辑')),
                h('button', { type: 'button', 'aria-pressed': preview, onClick: () => onPreview(true) }, 译('预览')))),
        error ? h('p', { className: 'bni-edit-error', role: 'alert' }, error) : null) : null;
    return h('article', { className: 'bni-content' + (split ? ' bni-inline' : ''), 'data-kind': info.kind },
            h('form', { className: 'bni-editor', onSubmit: save },
                toolbar,
                split ? (editingName && part === 'core' ? nameEditor : null) : h(BlueprintNodeHeader, { info, tree, status, nameEditor }),
                !documentPart ? h(BlueprintNodeModelFields, { info, root: doc.root, value: model, disabled: false, displayedModel, onChange: value => update('model', value, true) }) : null,
                part === 'core' ? null : brief,
                preview ? h('div', { className: 'bni-prompt-preview' },
                    text.trim() ? h(BlueprintNodeText, { source: text, onOpen: openFile })
                        : h('p', { className: 'bni-caption' }, 译('还没写节点 Prompt。'))) : null,
                !documentPart && error ? h('p', { className: 'bni-edit-error', role: 'alert' }, error) : null,
                !documentPart && (dirty || saving) ? h('div', { className: 'bni-save-row' },
                    h('span', { role: 'status' }, saving ? 译('保存中…') : 译('未保存')),
                    h('button', { type: 'submit', disabled: saving || !dirty, className: 'bni-save' }, saving ? 译('保存中…') : 译('保存'))) : null),
            !split && Array.isArray(info.技能们) && info.技能们.length ? h('section', { className: 'bni-section bni-skills' }, h('h3', {}, 'Skill'),
                h('ul', {}, info.技能们.map(name => h('li', { key: name }, name)))) : null,
            !split && info.岗位页 ? h('details', { className: 'bni-section bni-preset-role' }, h('summary', {}, 译('岗位页')), h(BlueprintNodeRaw, { text: info.岗位页 })) : null,
            !split ? h(BlueprintNodeProfile, { info, editable: true, openFile }) : null);
}

// 同一节点的对话卡和信息页共用已有资料、正在进行的请求和轮询。后台预热不订阅，也不能触发「看过」。
const 节点资料缓存 = new Map();
const 节点资料键 = (root, id, node) => JSON.stringify([root, String(id), node.当前版 ?? (node.nodeSession || node.session || node.会话 || '')]);
let 节点资料字节 = 0;
function 节点资料项(root, id, key) {
    let row = 节点资料缓存.get(key);
    if (!row) row = { key, root, id: String(id), listeners: new Set(), bytes: 0, info: null, at: 0 };
    else 节点资料缓存.delete(key);
    节点资料缓存.set(key, row);
    return row;
}
function 移除节点资料(row) {
    节点资料缓存.delete(row.key);
    节点资料字节 -= row.bytes;
    row.warm = null;
    const key = JSON.stringify([row.root, row.id]), entry = 节点信息草稿们.get(key);
    // 正在编辑、输入法组合中或等待写入的草稿有自己的生命周期。
    if (entry && !entry.listeners.size && !entry.composing && !entry.timer && !有节点信息待保存(entry) && entry.readKey === row.key)
        节点信息草稿们.delete(key);
}
function 收紧节点资料() {
    if (节点资料缓存.size <= 192 && 节点资料字节 <= 12 * 1024 * 1024) return;
    for (const row of 节点资料缓存.values()) {
        if (!row.listeners.size && !row.warm) 移除节点资料(row);
        if (节点资料缓存.size <= 192 && 节点资料字节 <= 12 * 1024 * 1024) break;
    }
}
function 记节点资料(row, info, partial) {
    const bytes = JSON.stringify(info).length * 2;
    节点资料字节 += bytes - row.bytes;
    Object.assign(row, { info, partial, bytes, at: Date.now(), stale: false });
    收紧节点资料();
}
function 通知节点资料(row, verified = false, error = '') {
    for (const listener of row.listeners) listener({ key: row.key, result: row.info, partial: row.partial, error, verified });
}
async function 校验节点资料(row) {
    if (!row.listeners.size || row.request) return;
    clearTimeout(row.timer);
    const request = row.request = new AbortController();
    row.warm = null;
    try {
        if (!document.hidden) {
            const { value } = await readStudio('node-information', { 项目: row.root, id: row.id }, request.signal);
            if (request.signal.aborted || row.request !== request) return;
            if (!value || String(value.id) !== row.id) throw new Error(译('节点信息暂时读取失败，请重试。'));
            记节点资料(row, value, false);
            // 草稿只存改动的字段，回读只更新保存基线。
            const entry = 节点信息草稿Of(row);
            entry.info = value; entry.readKey = row.key;
            通知节点资料(row, true);
        }
    } catch (failure) {
        if (!request.signal.aborted) 通知节点资料(row, false, failure?.message || 译('节点信息暂时读取失败，请重试。'));
    } finally {
        if (row.request === request) {
            row.request = null;
            if (row.listeners.size) row.timer = setTimeout(() => void 校验节点资料(row), 5000);
        }
    }
}
function 停止节点读取(row) {
    clearTimeout(row.timer);
    row.request?.abort(); row.request = null;
}
function 更新节点资料(root, id, patch) {
    for (const row of 节点资料缓存.values()) {
        if (row.root !== root || (id != null && String(id) !== row.id)) continue;
        row.warm = null;
        停止节点读取(row);
        if (patch && row.info) 记节点资料(row, 节点信息覆盖(row.info, patch), row.partial);
        else if (!row.listeners.size) { 移除节点资料(row); continue; }
        else row.stale = true;
        if (row.listeners.size) {
            通知节点资料(row);
            void 校验节点资料(row);
        }
    }
}
function 关注节点资料(root, id, key, listener) {
    const row = 节点资料项(root, id, key);
    if (!row.listeners.size) {
        row.foreground = () => { if (!document.hidden) void 校验节点资料(row); };
        document.addEventListener?.('visibilitychange', row.foreground);
    }
    row.listeners.add(listener);
    listener({ key, result: row.info, partial: row.partial, error: '', verified: false });
    void 校验节点资料(row);
    return () => {
        row.listeners.delete(listener);
        if (row.listeners.size) return;
        document.removeEventListener?.('visibilitychange', row.foreground);
        停止节点读取(row);
        if (row.stale || !row.info) 移除节点资料(row);
        收紧节点资料();
    };
}

// 首帧之后按画布给的顺序分批，最多一个批次在途。切项目可取消，已选中或已失效的数据不回填。
function 预热节点信息(root, nodes, { immediate = false } = {}) {
    if (!root || !nodes?.length) return () => {};
    const controller = new AbortController(), signal = controller.signal;
    let cursor = 0, timer, idle;
    const schedule = () => {
        timer = setTimeout(() => {
            if (typeof requestIdleCallback === 'function') idle = requestIdleCallback(run, { timeout: 400 });
            else void run();
        }, 40);
    };
    const run = async () => {
        if (signal.aborted || document.hidden) return;
        const batch = new Map();
        while (cursor < nodes.length && batch.size < 8) {
            const node = nodes[cursor++], id = node?.号 ?? node?.编号 ?? node?.node_id ?? node?.id;
            if (!id || node.灰 || node.队员 || node.sub || node.方案 || batch.has(String(id))) continue;
            const key = 节点资料键(root, id, node), known = 节点资料缓存.get(key);
            if (known && (known.listeners.size || (known.warm && !known.warm.aborted) || (known.info && Date.now() - known.at < 30000))) continue;
            const row = 节点资料项(root, id, key);
            row.warm = signal; batch.set(row.id, row);
        }
        if (!batch.size) return;
        try {
            const { value } = await readStudio('node-information', { 项目: root, ids: JSON.stringify([...batch.keys()]) }, signal);
            if (!signal.aborted && Array.isArray(value)) for (const info of value) {
                const row = batch.get(String(info.id));
                if (row?.warm === signal && !row.listeners.size) 记节点资料(row, info, true);
            }
        } catch { /* 预热失败不影响前台读取。 */ }
        finally {
            for (const row of batch.values()) if (row.warm === signal) row.warm = null;
            收紧节点资料();
        }
        if (!signal.aborted && cursor < nodes.length) schedule();
    };
    if (immediate) void run(); else schedule();
    return () => {
        controller.abort(); clearTimeout(timer);
        if (idle != null && typeof cancelIdleCallback === 'function') cancelIdleCallback(idle);
    };
}

function useBlueprintNodeInformation(doc, enabled, retry = 0) {
    const root = doc?.root, id = doc?.id, key = root && id != null ? 节点资料键(root, id, doc) : null;
    const [state, setState] = react.useState(null);
    react.useEffect(() => {
        if (!key || !enabled) return;
        return 关注节点资料(root, id, key, setState);
    }, [key, enabled, retry]);
    const cached = 节点资料缓存.get(key);
    const current = state?.key === key ? state : enabled ? { result: cached?.info, partial: cached?.partial } : {};
    const setResult = fn => setState(was => was?.key === key ? { ...was, result: fn(was.result) } : was);
    const setError = error => setState(was => was?.key === key ? { ...was, error } : was);
    return { ...current, setResult, setError };
}

function NodePanelDetail({ focusRequest, focused, part, preview, ...props }) {
    const container = react.useRef(null);
    const ready = !!props.info;
    react.useLayoutEffect(() => {
        if (!ready || !focusRequest || focused.current === focusRequest) return;
        if ((focusRequest.field === 'file' ? 'file' : 'core') !== part) return;
        const field = container.current?.querySelector(part === 'file' ? '[data-bni-file]' : '[data-bni-name]');
        if (!field?.getClientRects().length) return;
        focused.current = focusRequest;
        field.scrollIntoView({ block: 'nearest' });
        field.focus({ preventScroll: true });
    }, [ready, focusRequest, part, preview, focused]);
    return h('div', { ref: container, className: part === 'file' || part === 'blueprint' ? 'bni-panel-document' : undefined },
        h(BlueprintNodeInformation, { ...props, part, preview, editingName: focusRequest?.field === 'name' }));
}

function NodeDocumentBody({ doc, tree, status, onSaved, openFile, openRelatedNode, focusRequest, onBack, backStatus, active = true }) {
    const page = react.useRef(null), [tabShown, setTabShown] = react.useState(false), [retry, setRetry] = react.useState(0);
    const shown = active && tabShown;
    const focused = react.useRef(null);
    use界面语言(react);
    // 帮手与队员直接从树读，不请求正式节点的信息。
    const helper = tree?.nodes?.find(item => (item.sub || item.队员) && String(item.号) === String(doc.id));
    const helperParent = helper && tree.nodes.find(item => item.node_id === (helper.队员 ? helper.上一层 : helper.parent));
    const helperInfo = helper ? { id: helper.号, name: helper.名字, kind: 'sub', sub: true, 队员: !!helper.队员, state: helper.队员 ? helper.状态 : undefined,
        goal: helper.带们?.[0]?.一行 || helper.名字, parent: helperParent ? { id: helperParent.号, name: helperParent.名字 } : null } : null;
    const Graph = !helper && !doc.队员 && doc.root && doc.id != null ? globalThis.__blueprintShared?.节点面板 : null;
    react.useLayoutEffect(() => {
        const wrapper = page.current.parentElement, sync = () => setTabShown(!wrapper.hidden);
        sync();
        const observer = new MutationObserver(sync);
        observer.observe(wrapper, { attributes: true, attributeFilter: ['hidden'] });
        return () => observer.disconnect();
    }, []);
    const { result, error, partial } = useBlueprintNodeInformation(helper ? null : doc, shown && !helper, retry);
    react.useLayoutEffect(() => {
        const scroller = page.current;
        if (Graph || !shown || !focusRequest || !result || !scroller || focused.current === focusRequest) return;
        const field = scroller.querySelector(focusRequest.field === 'file' ? '[data-bni-file]' : '[data-bni-name]');
        if (!field?.getClientRects().length) return;
        focused.current = focusRequest;
        const box = scroller.getBoundingClientRect(), row = (field.closest('label') || field).getBoundingClientRect();
        const navHeight = scroller.querySelector('.bni-doc-nav')?.getBoundingClientRect().height || 0;
        if (row.top < box.top + navHeight || row.bottom > box.bottom)
            scroller.scrollTop += row.top - box.top - navHeight - 12;
        field.focus({ preventScroll: true });
    }, [shown, focusRequest, result, Graph]);
    const failure = error ? h('div', { className: 'bni-error', role: 'alert' }, error,
        h('button', { type: 'button', onClick: () => setRetry(value => value + 1) }, 译('重试'))) : null;
    const loading = !error ? h('p', { className: 'bni-loading', role: 'status' }, 译('正在读取节点信息…')) : null;
    const editorProps = { tree, status, doc, onSaved, openFile: openFile ? path => openFile(doc.root, path) : null,
        openRelatedNode: openRelatedNode ? item => openRelatedNode(doc.root, item) : null };
    const nodeStatus = result?.state && result.state !== '没开始' ? { state: result.state, waitReason: result.等你什么,
        text: result.state === '等节点' && !result.等谁?.length
            ? 译('等待中') : 六态字(result.state, result.等谁 || [], result.等你什么) } : null;
    return h('div', { ref: page, className: Graph ? 'bp-node-doc is-integrated' : 'bp-node-doc' },
        onBack ? h('div', { className: 'bni-doc-nav' },
            h('button', { type: 'button', className: 'bni-text-button', onClick: onBack, disabled: !!backStatus?.busy },
                backStatus?.busy ? 译('保存中…') : 译('返回对话')),
            backStatus?.error ? h('span', { className: 'bni-edit-error', role: 'alert' }, backStatus.error) : null) : null,
        Graph ? h(Graph, { node: doc, active: shown, focusRequest, nodeStatus, renderDetail: (part, displayedModel, options) => result && (!partial || part === 'file')
            ? h(react.Fragment, null, failure, h(NodePanelDetail, { ...editorProps, ...options, info: result, displayedModel, part, focusRequest: shown ? focusRequest : null, focused }))
            : failure || loading }) : h(react.Fragment, null, failure, helperInfo || (result && !partial)
            ? h(BlueprintNodeInformation, { ...editorProps, info: helperInfo || result }) : loading));
}

function BlueprintNodeSummary({ info, onEdit }) {
    const file = String(info.文件 || '').trim();
    const body = 节点文件去重标题(file, info).trim();
    const description = String(info.描述 || '').trim();
    const useFile = !description || [file, body].some(source => source.split('\n', 1)[0].startsWith(description));
    const text = info.sub ? String(info.goal || '').trim() : useFile ? body : description;
    if (!text && !info.parent) return null;
    return h('div', { className: 'bni-summary' },
        h('div', { className: 'bni-summary-content' },
            text ? h('p', { className: 'bni-intro-desc', 'data-full': (info.sub || useFile) && text !== description ? '' : undefined }, text) : null,
            info.parent ? h('p', { className: 'bni-intro-from' }, 译('接着 {name} 的活', { name: `${info.parent.id}「${info.parent.name || ''}」` })) : null),
        onEdit && !info.sub && !info.队员 ? h('button', { type: 'button', className: 'bni-text-button', onClick: onEdit }, 译('修改')) : null);
}

/** 对话最前面只读，编辑从同一侧栏的节点信息页进入。 */
function BlueprintNodeIntro({ doc, onEdit }) {
    use界面语言(react);
    const root = doc?.root, id = doc?.id;
    const { result, verified, setResult: setInfo, error, setError } = useBlueprintNodeInformation(doc, true);
    const info = result || (doc?.描述 || doc?.parent ? { id, name: doc.名字, 描述: doc.描述, parent: doc.parent } : null);
    // 滑到对话末尾可以确认看过结果。问题仍留在收件箱里，直到用户回答。
    const 标 = react.useRef(null), 发过 = react.useRef('');
    const 要确认 = !!verified && info?.等你什么 === '确认'
        && (doc.外部 || (doc.nodeSession || doc.session || '') === (info.session || ''));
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
    if (!info) return error ? h('p', { className: 'bni-error', role: 'alert' }, error) : null;
    const summary = BlueprintNodeSummary({ info, onEdit });
    if (!summary && !error) return h('span', { ref: 标, hidden: true });
    return h('section', { ref: 标, className: 'bni-intro', 'aria-label': 译('节点信息') },
        error ? h('p', { className: 'bni-error', role: 'alert' }, error) : null,
        summary);
}
