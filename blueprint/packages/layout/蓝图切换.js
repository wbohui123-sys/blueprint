// 顶栏的蓝图名（11-22）：一张蓝图＝一个文件夹。点名字展开一张单子——顶上搜，每张蓝图一行（最近用过的在前，
// 绿点在做、橙点等你，「…」里重命名、删除），底下两枚一样宽的钮：「从零开始」回一张空白蓝图，「继承项目」选一个已有的文件夹。
// 换蓝图、新建、打开文件夹都在这一处；原来的「项目」窗和顶栏「新项目」「打开文件夹」两枚钮撤了（回收站/驾驶舱-2026-11-22/）。
// 11-23：「…」里多了加星标（主页左边那一列的「星标」组，记在本机偏好）和「存成模板…」（模板不在加节点面板里了：挑这张蓝图里的一棵树、起名，存进 ~/.blueprint/templates/，主页左边的模板组就有它）。
/** 一张蓝图的母节点们 [{ 编号, 名字 }]：读它的树（`共用图纸读取` 认文件夹路径）。 */
async function 母节点们Of(path) {
    const data = await 共用图纸读取(path, { fresh: true });
    const tree = data?.lineage?.tree || data?.tree || null, 节们 = tree?.节点们 || {};
    return (tree?.根们 || []).map(x => typeof x === 'object' ? x : 节们[x] || { 编号: x }).map(x => ({ 编号: String(x.编号 ?? x.node_id ?? ''), 名字: x.名字 || '' })).filter(x => x.编号);
}
async function 存成模板请求(path, 要) {
    const response = await fetch('/studio/api/platform', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ 项目: path, 动作: '存成模板', ...要 }) });
    const data = await response.json().catch(() => null);
    if (!data?.ok) throw new Error(data?.message || 译('没存成'));
    return data.value;
}
function BlueprintSwitcher({ current, shown, projects, preferences = {}, status, disabled = false, onOpen, onFromScratch, onFromFolder, onRefresh, rename, trash, onRemoved, onStar }) {
    use界面语言(react);
    const [open, setOpen] = react.useState(false), [query, setQuery] = react.useState('');
    const [menu, setMenu] = react.useState(''), [editing, setEditing] = react.useState(null);
    const [message, setMessage] = react.useState(''), [working, setWorking] = react.useState(false);
    // 存成模板那一小块：{ key, 根们, 编号, 名, 一句, 忙, 话 }；null＝没开。
    const [saving, setSaving] = react.useState(null);
    const root = react.useRef(null), trigger = react.useRef(null), search = react.useRef(null), deleteRequests = react.useRef(new Map());
    // 正在改的名字另记一份同步的：回车存、点开别处存、Esc 不存，三条路只走一次。
    const naming = react.useRef(null), deleting = react.useRef(false), latest = react.useRef(projects);
    latest.current = projects;
    const edit = value => { naming.current = value; setEditing(value); };
    const 名单 = 蓝图名单(projects, { query, preferences });
    const close = (focus = false) => { setOpen(false); setMenu(''); edit(null); setQuery(''); setMessage(''); setSaving(null); if (focus) trigger.current?.focus?.(); };
    const 开存 = async project => {
        setMenu(''); setSaving({ key: project.key, 根们: null, 编号: '', 名: '', 一句: '', 忙: false, 话: '' });
        try {
            const 根们 = await 母节点们Of(project.path);
            setSaving(v => v?.key === project.key ? { ...v, 根们, 编号: 根们[0]?.编号 || '', 名: 根们.length === 1 ? 根们[0].名字 : '', 话: 根们.length ? '' : 译('这张蓝图还没有节点，没有树可以存') } : v);
        } catch (error) { setSaving(v => v?.key === project.key ? { ...v, 根们: [], 话: error.message || String(error) } : v); }
    };
    const 存 = async project => {
        const v = saving;
        if (!v || v.忙) return;
        if (!v.编号) { setSaving({ ...v, 话: 译('先挑一棵树') }); return; }
        if (!v.名.trim()) { setSaving({ ...v, 话: 译('要写模板的名字') }); return; }
        setSaving({ ...v, 忙: true, 话: '' });
        try { await 存成模板请求(project.path, { 编号: v.编号, 名: v.名.trim(), 一句: v.一句.trim() }); setSaving({ ...v, 忙: false, 存好: true, 话: 译('存好了：主页左边的模板里有它') }); }
        catch (error) { setSaving({ ...v, 忙: false, 话: error.message || String(error) }); }
    };
    react.useEffect(() => {
        if (!open) return;
        void onRefresh?.()?.catch?.(() => {});
        requestAnimationFrame(() => search.current?.focus?.());
        // 点到单子外面就收起（正改着的名字先存）；删除确认框是挂在外面的模态框，点它不算。
        const away = event => {
            if (root.current?.contains(event.target) || event.target?.closest?.('.bpm-delete-dialog')) return;
            const pending = naming.current, project = pending && latest.current.find(item => item.key === pending.key);
            if (project) void save(project, pending.name);
            close();
        };
        document.addEventListener('pointerdown', away, true);
        return () => document.removeEventListener('pointerdown', away, true);
    }, [open]);
    const choose = project => {
        if (disabled || working) return;
        close();
        if (!(shown && current?.key === project.key)) void onOpen(project);
    };
    const start = 做 => { if (disabled || working) return; close(); void 做(); };
    const save = async (project, name) => {
        if (naming.current?.key !== project.key) return;
        name = name.trim(); edit(null);
        if (!name || name === project.name) return;
        setWorking(true); setMessage('');
        try { await rename(project, name); }
        catch (error) { setMessage(error.message || String(error)); }
        finally { setWorking(false); }
    };
    const remove = async project => {
        setMenu('');
        if (deleting.current || !project.path) return;
        deleting.current = true;
        try {
            if (!await 确认项目删除(project, root.current)) return;
            setWorking(true); setMessage('');
            // 同一张蓝图重试用同一个请求编号，后台认得出是同一次删除。
            if (!deleteRequests.current.has(project.key)) deleteRequests.current.set(project.key, crypto.randomUUID());
            await trash(project, deleteRequests.current.get(project.key));
            deleteRequests.current.delete(project.key);
            if (current?.key === project.key) { close(); onRemoved?.(project); }
        } catch (error) { setMessage(error.message || String(error)); }
        finally { deleting.current = false; setWorking(false); }
    };
    // 上下键在搜索框、各行、底下两枚钮之间走；Esc 先收「…」和改名，再收整张单子。
    const onKeyDown = event => {
        if (event.defaultPrevented || event.isComposing) return;
        if (event.key === 'Escape') {
            event.preventDefault(); event.stopPropagation();
            if (naming.current) edit(null); else if (saving) setSaving(null); else if (menu) setMenu(''); else close(true);
            return;
        }
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        const items = [...root.current.querySelectorAll('.bp-switcher-search input,.bp-switcher-open,.bp-switcher-foot button')].filter(item => !item.disabled);
        const at = items.indexOf(document.activeElement);
        if (at < 0) return;
        event.preventDefault();
        items[(at + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus();
    };
    const note = (project, 状态) => 状态.等你 ? 译('{n} 件等你', { n: 状态.等你 }) : 状态.在做 ? 译('{n} 个在做', { n: 状态.在做 }) : 状态.种 === 'run' ? 译('在做')
        : project.updated ? new Date(project.updated).toLocaleDateString(地区(), { month: 'numeric', day: 'numeric' }) : '';
    const row = project => {
        const 状态 = 蓝图状态(project, status), here = shown && current?.key === project.key;
        const renaming = editing?.key === project.key;
        return h('li', { key: project.key, className: 'bp-switcher-row', 'data-current': here ? '' : undefined },
            renaming ? h('form', { className: 'bp-switcher-open bp-switcher-rename', onSubmit: event => { event.preventDefault(); void save(project, editing.name); } },
                h('i', { className: 'bp-switcher-dot', 'data-state': 状态.种 || undefined, 'aria-hidden': true }),
                h('input', { type: 'text', maxLength: 60, autoFocus: true, 'aria-label': 译('蓝图名字'), value: editing.name,
                    onChange: event => edit({ key: project.key, name: event.target.value }),
                    onBlur: event => { void save(project, event.target.value); } }))
            : h('button', { type: 'button', className: 'bp-switcher-open', disabled: disabled || working, 'aria-current': here ? 'true' : undefined, title: project.path, onClick: () => choose(project) },
                h('i', { className: 'bp-switcher-dot', 'data-state': 状态.种 || undefined, 'aria-hidden': true }),
                h('span', { className: 'bp-switcher-name' }, h('b', null, project.name), h('small', null, project.path)),
                h('span', { className: 'bp-switcher-note', 'data-state': 状态.种 || undefined }, note(project, 状态))),
            h('button', { type: 'button', className: 'bp-switcher-more', disabled: working || renaming, 'aria-label': 译('「{name}」的更多操作', { name: project.name }),
                'aria-haspopup': 'menu', 'aria-expanded': menu === project.key, onClick: () => setMenu(value => value === project.key ? '' : project.key) }, '…'),
            menu === project.key ? h('div', { className: 'bp-switcher-menu', role: 'menu' },
                onStar ? h('button', { type: 'button', role: 'menuitem', onClick: () => { setMenu(''); onStar(project, !preferences[project.key]?.starred); } },
                    preferences[project.key]?.starred ? 译('取消星标') : 译('加星标')) : null,
                h('button', { type: 'button', role: 'menuitem', onClick: () => { void 开存(project); } }, 译('存成模板…')),
                h('button', { type: 'button', role: 'menuitem', onClick: () => { setMenu(''); edit({ key: project.key, name: project.name }); } }, 译('重命名')),
                h('button', { type: 'button', role: 'menuitem', className: 'bp-switcher-danger', onClick: () => { void remove(project); } }, 译('删除'))) : null,
            saving?.key === project.key ? h('form', { className: 'bp-switcher-save', onSubmit: event => { event.preventDefault(); void 存(project); } },
                saving.根们 === null ? h('p', null, 译('正在读这张蓝图…')) : saving.根们.length > 1 ? h('label', null, h('span', null, 译('哪一棵')),
                    h('select', { value: saving.编号, onChange: event => setSaving({ ...saving, 编号: event.target.value }) },
                        saving.根们.map(x => h('option', { key: x.编号, value: x.编号 }, `${x.编号} ${x.名字}`.trim())))) : null,
                saving.根们?.length ? h('label', null, h('span', null, 译('模板名字')),
                    h('input', { type: 'text', maxLength: 40, autoFocus: true, value: saving.名, placeholder: 译('比如：游戏开发'), onChange: event => setSaving({ ...saving, 名: event.target.value }) })) : null,
                saving.根们?.length ? h('label', null, h('span', null, 译('什么时候用它')),
                    h('input', { type: 'text', maxLength: 200, value: saving.一句, placeholder: 译('比如：从零做一个小游戏'), onChange: event => setSaving({ ...saving, 一句: event.target.value }) })) : null,
                saving.话 ? h('p', { role: saving.存好 ? 'status' : 'alert' }, saving.话) : null,
                h('div', null,
                    h('button', { type: 'button', onClick: () => setSaving(null) }, saving.存好 ? 译('好') : 译('取消')),
                    saving.根们?.length && !saving.存好 ? h('button', { type: 'submit', className: 'is-primary', disabled: saving.忙 }, saving.忙 ? 译('正在存…') : 译('存成模板')) : null)) : null);
    };
    // 11-23 用户：「这个地方改成项目列表」——顶栏这枚钮不再写当前蓝图的名字，就叫「项目列表」；当前是哪张，停上去看（title）、点开看高亮的那行。
    const name = 译('项目列表');
    return h('div', { ref: root, className: 'bp-switcher-wrap', onKeyDown,
        onPointerDown: event => { if (menu && !event.target?.closest?.('.bp-switcher-menu,.bp-switcher-more')) setMenu(''); } },
        h('button', { ref: trigger, type: 'button', className: 'bp-project-entry bp-blueprint-name', 'aria-haspopup': 'dialog', 'aria-expanded': open,
            'aria-controls': open ? 'bp-switcher' : undefined, title: shown && current ? current.name + ' · ' + current.path : 译('换一张蓝图，或开一张新的'), onClick: () => open ? close() : setOpen(true) },
            h('span', { className: 'bp-blueprint-label' }, name),
            h('span', { className: 'bp-blueprint-caret', 'aria-hidden': true })),
        open ? h('div', { id: 'bp-switcher', className: 'bp-switcher', role: 'dialog', 'aria-label': 译('蓝图') },
            h('label', { className: 'bp-switcher-search' }, h('span', { 'aria-hidden': true }, '⌕'),
                h('input', { ref: search, type: 'search', placeholder: 译('搜索蓝图'), 'aria-label': 译('搜索蓝图'), value: query,
                    onChange: event => setQuery(event.target.value),
                    onKeyDown: event => { if (event.key === 'Enter' && !event.isComposing && 名单[0]) { event.preventDefault(); choose(名单[0]); } } })),
            message ? h('p', { className: 'bp-switcher-error', role: 'alert' }, message) : null,
            h('ul', { className: 'bp-switcher-list', 'aria-label': 译('蓝图'), 'aria-busy': working || undefined },
                名单.length ? 名单.map(row) : h('li', { className: 'bp-switcher-empty' }, query.trim() ? 译('没有对得上的蓝图') : 译('还没有别的蓝图'))),
            h('div', { className: 'bp-switcher-foot' },
                h('button', { type: 'button', disabled: disabled || working, title: 译('回到一张空白蓝图，建第一个节点时才建文件夹'), onClick: () => start(onFromScratch) }, h('b', { 'aria-hidden': true }, '＋'), 译('从零开始')),
                h('button', { type: 'button', disabled: disabled || working, title: 译('选一个已有的文件夹，节点就在里面干活'), onClick: () => start(onFromFolder) }, h('b', { 'aria-hidden': true }, '＋'), 译('继承项目')))) : null);
}

/**
 * 编辑模板那张蓝图（11-24 用户：「保存模板按钮放在右下角悬浮，要不太不明显了，保存边上一个返回主页按钮」）：右下角浮着「返回主页」「保存模板」两枚；
 * 点保存往上展开一小块：名字、什么时候用它、存。顶栏左边那行「新建模板／修改模板」在框架里。图上那一棵整棵存（后台 存图成模板）：
 * 名字没换就覆盖原来那个，换了名字原来那个（你自己存的）删掉。加节点、删节点、排列都用图纸本来的，这里不另做。
 * `project`：当前这张（带 模板草稿 { 原名, 一句 }）；`onSaved(名, 一句)`：存好了，记下新名字。
 */
function BlueprintTemplateSave({ project, onSaved, onHome }) {
    use界面语言(react);
    const 草稿 = project?.模板草稿 || {};
    const [open, setOpen] = react.useState(false), [名, set名] = react.useState(''), [一句, set一句] = react.useState('');
    const [忙, set忙] = react.useState(false), [话, set话] = react.useState(''), [存好, set存好] = react.useState(false);
    const root = react.useRef(null);
    const 打开 = () => { set名(草稿.原名 || ''); set一句(草稿.一句 || ''); set话(''); set存好(false); setOpen(true); };
    react.useEffect(() => {
        if (!open) return;
        const away = event => { if (!root.current?.contains(event.target)) setOpen(false); };
        const esc = event => { if (event.key === 'Escape') setOpen(false); };
        document.addEventListener('pointerdown', away, true); document.addEventListener('keydown', esc, true);
        return () => { document.removeEventListener('pointerdown', away, true); document.removeEventListener('keydown', esc, true); };
    }, [open]);
    const 存 = async () => {
        if (忙) return;
        const 新名 = 名.trim();
        if (!新名) { set话(译('要写模板的名字')); return; }
        set忙(true); set话('');
        try {
            const response = await fetch('/studio/api/platform', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 项目: project.path, 动作: '存图成模板', 名: 新名, 一句: 一句.trim(), 原名: 草稿.原名 || '' }) });
            const data = await response.json().catch(() => null);
            if (!data?.ok) throw new Error(data?.message || 译('没存成'));
            onSaved?.(新名, 一句.trim()); set存好(true); set话(译('存好了：主页左边的模板里有它'));
        } catch (error) { set话(error.message || String(error)); }
        finally { set忙(false); }
    };
    return h('div', { ref: root, className: 'bp-tsave-float' },
        h('button', { type: 'button', className: 'bp-tsave-home', onClick: () => onHome?.() }, 译('返回主页')),
        h('button', { type: 'button', className: 'bp-tsave-button', 'aria-haspopup': 'dialog', 'aria-expanded': open, onClick: () => open ? setOpen(false) : 打开() }, 译('保存模板')),
        open ? h('form', { className: 'bp-switcher-save bp-tsave', role: 'dialog', 'aria-label': 译('保存模板'), onSubmit: event => { event.preventDefault(); void 存(); } },
            h('label', null, h('span', null, 译('模板名字')),
                h('input', { type: 'text', maxLength: 40, autoFocus: true, value: 名, placeholder: 译('比如：游戏开发'), onChange: event => { set名(event.target.value); set存好(false); } })),
            h('label', null, h('span', null, 译('什么时候用它')),
                h('input', { type: 'text', maxLength: 200, value: 一句, placeholder: 译('比如：从零做一个小游戏'), onChange: event => { set一句(event.target.value); set存好(false); } })),
            h('p', null, 草稿.原名 && 名.trim() && 名.trim() !== 草稿.原名 ? 译('换了名字：存成新名字，原来的「{name}」不再留着', { name: 草稿.原名 }) : 译('图上那一棵整棵存；写给每个节点的话一起存')),
            话 ? h('p', { role: 存好 ? 'status' : 'alert' }, 话) : null,
            h('div', null,
                h('button', { type: 'button', onClick: () => setOpen(false) }, 存好 ? 译('好') : 译('取消')),
                存好 ? null : h('button', { type: 'submit', className: 'is-primary', disabled: 忙 }, 忙 ? 译('正在存…') : 译('保存')))) : null);
}
