// 顶栏的项目列表按最近使用排序。绿点在做，橙点等你；可搜索和切换已有蓝图。
// 11-23：「…」里多了加星标（主页左边那一列的「星标」组，记在本机偏好）和「存成模板…」（模板不在加节点面板里了：挑这张蓝图里的一棵树、起名，存进 ~/.blueprint/templates/，主页左边的模板组就有它）。
/** 一张蓝图的母节点们 [{ 编号, 名字 }]：读它的树（`共用图纸读取` 认文件夹路径）。 */
async function 母节点们Of(path) {
    const data = await 共用图纸读取(path, { fresh: true });
    const tree = data?.lineage?.tree || data?.tree || data, 节们 = tree?.节点们 || {};
    return (tree?.根们 || []).map(x => typeof x === 'object' ? x : 节们[x] || { 编号: x }).map(x => ({ 编号: String(x.编号 ?? x.node_id ?? ''), 名字: x.名字 || '' })).filter(x => x.编号);
}
async function 存成模板请求(path, 要) {
    const response = await fetch('/studio/api/platform', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ 项目: path, 动作: '存成模板', ...要, ...await 模板保存方向(path) }) });
    const data = await response.json().catch(() => null);
    if (!data?.ok) throw new Error(data?.message || 译('没存成'));
    return data.value;
}
function BlueprintSwitcher({ current, shown, projects, preferences = {}, status, disabled = false, onOpen, onResume, onHome, onNew, onAll, onRefresh, rename, trash, onUnlist, onRemoved, onStar }) {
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
    const 匹配 = open ? 蓝图名单(projects, { query, preferences }) : [];
    const 搜索中 = !!query.trim();
    const 星标 = [], 最近 = [];
    for (const 项 of 匹配) {
        if (!搜索中 && preferences[项.key]?.starred) 星标.push(项);
        else if (搜索中 || !onAll || 最近.length < 5) 最近.push(项);
    }
    const 首项 = 星标[0] || 最近[0];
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
        if (shown && current?.key === project.key) onResume?.();
        else void onOpen(project);
    };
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
            const 选择 = await 确认项目删除(project, root.current);
            setMessage('');
            if (选择 === 'unlist') { onUnlist(project); search.current?.focus(); return; }
            if (选择 !== 'trash') return;
            setWorking(true);
            // 同一张蓝图重试用同一个请求编号，后台认得出是同一次删除。
            if (!deleteRequests.current.has(project.key)) deleteRequests.current.set(project.key, crypto.randomUUID());
            await trash(project, deleteRequests.current.get(project.key));
            deleteRequests.current.delete(project.key);
            if (current?.key === project.key) { close(); onRemoved?.(project); }
        } catch (error) { setMessage(error.message || String(error)); }
        finally { deleting.current = false; setWorking(false); }
    };
    // 上下键在搜索框与各行之间走；Esc 先收「…」和改名，再收整张单子。
    const onKeyDown = event => {
        if (event.defaultPrevented || event.isComposing) return;
        if (event.key === 'Escape') {
            event.preventDefault(); event.stopPropagation();
            if (naming.current) edit(null); else if (saving) setSaving(null); else if (menu) setMenu(''); else close(true);
            return;
        }
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        const items = [...root.current.querySelectorAll('.bp-switcher-search input,.bp-switcher-open')].filter(item => !item.disabled);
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
    const name = shown && current?.name || 译('项目列表');
    const 快捷 = (文字, 点击) => h('button', { type:'button', disabled:disabled || working,
        onClick:() => { close(); 点击(trigger.current); } }, 文字);
    const 分组 = (标题, 项目) => 项目.length ? [
        !搜索中 && h('li', { className:'bp-switcher-heading', key:标题 }, 标题), ...项目.map(row)
    ] : null;
    return h('div', { ref: root, className: 'bp-switcher-wrap', onKeyDown,
        onPointerDown: event => { if (menu && !event.target?.closest?.('.bp-switcher-menu,.bp-switcher-more')) setMenu(''); } },
        h('button', { ref: trigger, type: 'button', className: 'bp-project-entry bp-blueprint-name', 'aria-haspopup': 'dialog', 'aria-expanded': open,
            'aria-controls': open ? 'bp-switcher' : undefined, title: shown && current ? current.name + ' · ' + current.path : name, onClick: () => open ? close() : setOpen(true) },
            h('span', { className: 'bp-blueprint-caret', 'aria-hidden': true }),
            h('span', { className: 'bp-blueprint-label' }, name)),
        open ? h('div', { id: 'bp-switcher', className: 'bp-switcher', role: 'dialog', 'aria-label': 译('蓝图') },
            h('label', { className: 'bp-switcher-search' }, h('span', { 'aria-hidden': true }, '⌕'),
                h('input', { ref: search, type: 'search', placeholder: 译('搜索蓝图'), 'aria-label': 译('搜索蓝图'), value: query,
                    onChange: event => setQuery(event.target.value),
                    onKeyDown: event => { if (event.key === 'Enter' && !event.isComposing && 首项) { event.preventDefault(); choose(首项); } } })),
            !搜索中 ? h('div', { className:'bp-switcher-actions' },
                快捷(译('返回首页'), onHome), 快捷(译('新建项目'), onNew)) : null,
            message ? h('p', { className: 'bp-switcher-error', role: 'alert' }, message) : null,
            h('ul', { className: 'bp-switcher-list', 'aria-label': 译('蓝图'), 'aria-busy': working || undefined },
                分组(译('星标项目'), 星标), 分组(译('最近项目'), 最近),
                !首项 ? h('li', { className: 'bp-switcher-empty' }, 搜索中 ? 译('没有对得上的蓝图') : 译('还没有别的蓝图')) : null),
            !搜索中 ? h('div', { className:'bp-switcher-actions' }, 快捷(译('全部项目'), onAll)) : null) : null);
}

// 普通保存可改名；另存时用当前画布新建私有副本，编辑器随后切换到新模板。
function BlueprintTemplateSave({ project, onSaved, onRestored, onHome, returnHomeRef, readRevision }) {
    use界面语言(react);
    const 草稿 = project?.模板草稿 || {};
    const [open, setOpen] = react.useState(false), [名, set名] = react.useState(草稿.原名 || 草稿.名字 || ''), [一句, set一句] = react.useState(草稿.一句 || '');
    const [忙, set忙] = react.useState(false), [话, set话] = react.useState(''), [存好, set存好] = react.useState(false);
    const [另存中, set另存中] = react.useState(false), [副本提示, set副本提示] = react.useState('');
    react.useEffect(() => {
        if (!副本提示) return;
        const timer = setTimeout(() => set副本提示(''), 3000);
        return () => clearTimeout(timer);
    }, [副本提示]);
    const [询问离开, set询问离开] = react.useState(false), [存后返回, set存后返回] = react.useState(false);
    const root = react.useRef(null);
    const 对话框 = react.useRef(null), 标题ID = react.useId();
    const 自动 = !!草稿.编辑号;
    const 版本号 = readRevision();
    const 已保存版本 = react.useRef((自动 || 草稿.原名) && !草稿.未完成 ? 版本号 : null);
    const 写入中 = react.useRef(null), 仅草稿 = react.useRef(草稿.未完成);
    const [状态,set状态] = react.useState(''), [保存错,set保存错] = react.useState('');
    const 离开中 = react.useRef(false);

    const 身份 = react.useRef({显示名:草稿.显示名,原作:草稿.原作});
    const 已保存字段 = react.useRef([草稿.原名 || '', 草稿.一句 || '']);
    const 已有模板 = react.useRef([]);
    react.useEffect(() => {
        if (!草稿.原名) return;
        const 请求 = new AbortController();
        fetch('/studio/api/platform?模板名称=1', { cache:'no-store', credentials:'same-origin', signal:请求.signal })
            .then(response => response.json()).then(data => {
                if (!请求.signal.aborted && data.ok && Array.isArray(data.value)) 已有模板.current = data.value.map(名 => ({ 名 }));
            }).catch(() => {}); // 名称只用于建议，保存时由后台再查重。
        return () => 请求.abort();
    }, [草稿.原名]);
    const 打开 = (存了就走 = false) => { set存后返回(存了就走); set话(''); set存好(false); setOpen(true); };
    const 关闭 = () => { setOpen(false); set存后返回(false); };
    const 未保存 = () => 已保存版本.current !== readRevision() || 名.trim() !== 已保存字段.current[0] || 一句.trim() !== 已保存字段.current[1];
    const 离开去向 = react.useRef(null);
    const 完成离开 = () => {
        const 去向 = 离开去向.current || onHome;
        离开去向.current = null;
        return 去向?.();
    };
    const 返回 = 去向 => {
        if (忙 || 另存中 || 离开中.current) return;
        离开去向.current = typeof 去向 === 'function' ? 去向 : null;
        if (自动 && (!已保存字段.current[0] || !字段有改动())) {
            离开中.current = true;
            void 刷新保存(true).then(() => 完成离开()).catch(error => {
                set保存错(error.message);
                离开中.current = false;
            });
        } else if (!未保存()) 完成离开();
        else set询问离开(true);
    };
    react.useLayoutEffect(() => {
        returnHomeRef.current = 返回;
        return () => { if (returnHomeRef.current === 返回) returnHomeRef.current = null; };
    });
    react.useLayoutEffect(() => {
        const dialog = 对话框.current;
        if (!dialog) return;
        dialog.showModal();
        return () => dialog.close();
    }, [询问离开]);
    react.useEffect(() => {
        if (!open || 忙 || 询问离开) return;
        const away = event => { if (!root.current?.contains(event.target)) 关闭(); };
        const esc = event => { if (event.key === 'Escape') 关闭(); };
        document.addEventListener('pointerdown', away, true); document.addEventListener('keydown', esc, true);
        return () => { document.removeEventListener('pointerdown', away, true); document.removeEventListener('keydown', esc, true); };
    }, [open, 忙, 询问离开]);
    const 字段有改动 = () => 名.trim() !== 已保存字段.current[0] || 一句.trim() !== 已保存字段.current[1];
    // 画布操作已经在本机生效，这里合并写入可复用的模板；旧请求完成时只承认当时的版本。
    const 写入 = async (新名, 副本, 自动写 = false) => {
        while (写入中.current) await 写入中.current.catch(() => {});
        const 提交 = async () => {
            await globalThis.__blueprintShared?.flushNodeInformation?.(project.path, null);
            const 方向 = await 模板保存方向(project.path);
            const 版本 = readRevision(), [原名,原简介] = 已保存字段.current;
            if (自动写 && 版本 === 已保存版本.current && (原名 || !字段有改动())) return { 版本 };
            const 新一句 = 自动写 && 原名 ? 原简介 : 一句.trim();
            const response = await fetch('/studio/api/platform', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
                keepalive:自动写 && !!globalThis.document?.hidden,
                body: JSON.stringify({ 项目: project.path, ...(!原名 && !草稿.副本来源 ? {独立新建:true} : {}), 名: 自动写 && 原名 ? 原名 : 新名, 一句: 新一句, ...方向,
                    ...(自动 ? { 编辑号:草稿.编辑号, 自动:自动写 } : {}),
                    ...(副本 ? { 动作:'另存模板副本', 副本来源:原名 } : { 动作:'存图成模板', 原名 }) }) });
            const data = await response.json().catch(() => null);
            if (!data?.ok) throw new Error(data?.message || 译('没存成'));
            已保存版本.current = 版本;
            仅草稿.current = data.value?.仅草稿 ? data.value.提示 || true : false;
            if (仅草稿.current) return { 版本 };
            const name = data.value?.模板?.名 || 新名;
            已保存字段.current = [name,新一句];
            身份.current = data.value?.模板 || {};
            if (!自动写 || data.value?.首次创作) {
                set名(name);
                if (身份.current.显示名) onSaved?.(name,新一句,身份.current.显示名);
                else onSaved?.(name,新一句);
            }
            return { name, 版本, 首次创作:data.value?.首次创作 };
        };
        const 任务 = 写入中.current = 提交();
        try { return await 任务; }
        finally { if (写入中.current === 任务) 写入中.current = null; }
    };
    const 刷新保存 = async (允许草稿 = false) => {
        if (!自动) {
            if (未保存()) throw new Error(译('请先保存修改'));
            return;
        }
        set保存错(''); set状态(译('保存中…'));
        try {
            const { 版本,首次创作 } = await 写入(名.trim(),false,true);
            if (版本 !== readRevision()) {
                if (允许草稿) return 刷新保存(true);
                throw new Error(译('图纸刚有修改，请稍后重试'));
            }
            set状态(首次创作 ? 译('已保存到我的创作') : 仅草稿.current ? 译('草稿已保存') : 译('已自动保存'));
        } catch (error) {
            set状态('');
            set保存错(error.message || 译('保存失败'));
            throw error;
        }
        if (!允许草稿 && 仅草稿.current) throw new Error(仅草稿.current === true ? 译('请先保存修改') : 仅草稿.current);
        if (!允许草稿 && 字段有改动()) throw new Error(译('请先保存修改'));
    };
    react.useEffect(() => {
        if (!自动 || 忙 || open || 另存中 || 询问离开 || 版本号 === 已保存版本.current) return;
        set保存错(''); set状态(译('保存中…'));
        const timer = setTimeout(() => { void 刷新保存(true).catch(() => {}); }, 1200);
        return () => clearTimeout(timer);
    }, [版本号,自动,忙,open,另存中,询问离开]);
    const 结束编辑 = react.useRef(null);
    结束编辑.current = () => {
        if (!忙 && !离开中.current) void 写入(名.trim(),false,true).catch(error => set保存错(error.message));
    };
    react.useEffect(() => {
        if (!自动) return;
        const 暂离 = () => 结束编辑.current?.();
        const 切页 = () => { if (document.hidden) 暂离(); };
        window.addEventListener('pagehide', 暂离);
        document.addEventListener('visibilitychange', 切页);
        return () => {
            window.removeEventListener('pagehide', 暂离);
            document.removeEventListener('visibilitychange', 切页);
            暂离();
        };
    }, [自动,project.path]);
    react.useEffect(() => {
        if (!自动 || 询问离开 || 另存中) return;
        const 快捷保存 = event => {
            if (event.defaultPrevented || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey || event.key.toLowerCase() !== 's') return;
            if (document.querySelector('dialog[open]')) return;
            event.preventDefault();
            if (忙) return;
            if (!已保存字段.current[0] && !open) 打开();
            else if (open || 字段有改动()) void 存();
            else void 刷新保存(false).catch(error => set保存错(error.message));
        };
        window.addEventListener('keydown',快捷保存);
        return () => window.removeEventListener('keydown',快捷保存);
    });
    const 存 = async () => {
        if (忙) return;
        const 新名 = 名.trim();
        if (!新名) { set话(译('要写模板的名字')); return; }
        if (草稿.副本来源 && 新名.replace(/\s+/g, ' ') === 草稿.副本来源) { set话(译('请给副本取一个新名字')); return; }
        set忙(true); set话(''); set状态(''); set保存错('');
        try {
            const { 版本 } = await 写入(新名, false);
            if (存后返回 && 版本 === readRevision()) { 完成离开(); return; }
            set存后返回(false); set存好(true); set话(译('存好了：主页左边的模板里有它'));
        } catch (error) { set话(error.message || String(error)); }
        finally { set忙(false); }
    };
    const 待验证提示 = 草稿.待验证?.length ? h('details', { className: 'bp-tsave-review' },
        h('summary', null, 译('待验证（{n}）', { n: 草稿.待验证.length })),
        h('ul', null, 草稿.待验证.map((项, i) => h('li', { key: i }, 项)))) : null;
    return h('div', { ref: root, className: 'bp-tsave-float' },
        !open && !另存中 && 副本提示
            ? h('span', { className:'bp-tsave-copy-note', role:'status' }, 译('已另存为「{name}」', { name:副本提示 }))
            : !open ? 待验证提示 : null,
        h('button', { type: 'button', className: 'bp-tsave-home', disabled: 忙, onClick: 返回 }, 译('返回主页')),
        !open && !状态 && 身份.current.原作 && h('span',{className:'bp-tsave-status'},译('修改会保存为你的私人作品')),
        !open && !另存中 && (保存错 || 状态) ? h('span', { className:'bp-tsave-status', role:保存错 ? 'alert' : 'status',
            title:保存错 || (typeof 仅草稿.current === 'string' ? 仅草稿.current : 状态) }, 保存错 || 状态) : null,
        !身份.current.原作 && 已保存字段.current[0] && !open && !询问离开 && !另存中 ? h(版本操作栏, {
            key: 已保存字段.current[0], React: react, kind: 'blueprint', name: 已保存字段.current[0],
            revision:已保存版本.current, dirty: 未保存, disabled: 忙, ensureSaved:() => 刷新保存(false),
            onRestored:() => onRestored?.(已保存字段.current[0])
        }) : null,
        已保存字段.current[0] ? h('button', { type:'button', disabled:忙, 'aria-haspopup':'dialog', 'aria-expanded':另存中,
            onClick:() => { 关闭(); set另存中(true); } }, 译('另存为副本')) : null,
        h('button', { type: 'button', className: 'bp-tsave-button', disabled: 忙, 'aria-haspopup': 'dialog', 'aria-expanded': open, onClick: () => open ? 关闭() : 打开() }, 译('保存模板')),
        另存中 ? h(资源命名框, { React:react, kind:'blueprint', 原名:已保存字段.current[0], 列表:[...已有模板.current, { 名:已保存字段.current[0] }],
            另存:新名 => 写入(新名, true), 关闭:() => set另存中(false), 完成:set副本提示 }) : null,
        询问离开 ? h('dialog', { ref: 对话框, className: 'bpm-delete-dialog', 'aria-labelledby': 标题ID,
            onCancel: event => { event.preventDefault(); set询问离开(false); } },
            h('h2', { id: 标题ID }, 译('离开前保存模板？')),
            h('div', { className: 'bpm-form-actions' },
                h('button', { type: 'button', className: 'bpm-button', autoFocus: true, onClick: () => set询问离开(false) }, 译('取消')),
                h('button', { type: 'button', className: 'bpm-button', onClick: () => { set询问离开(false); 完成离开(); } }, 译('不保存')),
                h('button', { type: 'button', className: 'bpm-button', onClick: () => { set询问离开(false); 打开(true); } }, 译('保存')))) : null,
        open ? h('form', { className: 'bp-switcher-save bp-tsave', role: 'dialog', 'aria-label': 译('保存模板'), onSubmit: event => { event.preventDefault(); void 存(); } },
            h('label', null, h('span', null, 译('模板名字')),
                h('input', { type: 'text', maxLength: 40, autoFocus: true, disabled: 忙, value: 名 === 已保存字段.current[0] ? 身份.current.显示名 || 名 : 名, placeholder: 译('比如：游戏开发'), onChange: event => { set名(event.target.value === 身份.current.显示名 ? 已保存字段.current[0] : event.target.value); set存好(false); } })),
            h('label', null, h('span', null, 译('什么时候用它')),
                h('input', { type: 'text', maxLength: 200, disabled: 忙, value: 一句, placeholder: 译('比如：从零做一个小游戏'), onChange: event => { set一句(event.target.value); set存好(false); } })),
            待验证提示,
            h('p', null, 草稿.副本来源 ? 译('将「{name}」的副本保存为个人模板', { name: 草稿.副本来源 })
                : 已保存字段.current[0] && 名.trim() && 名.trim() !== 已保存字段.current[0] ? 译('换了名字：存成新名字，原来的「{name}」不再留着', { name: 身份.current.显示名 || 已保存字段.current[0] }) : 译('图上那一棵整棵存；写给每个节点的话一起存')),
            话 ? h('p', { role: 存好 ? 'status' : 'alert' }, 话) : null,
            h('div', null,
                h('button', { type: 'button', disabled: 忙, onClick: 关闭 }, 存好 ? 译('好') : 译('取消')),
                存好 ? null : h('button', { type: 'submit', className: 'is-primary', disabled: 忙 }, 忙 ? 译('正在存…') : 译('保存')))) : null);
}
