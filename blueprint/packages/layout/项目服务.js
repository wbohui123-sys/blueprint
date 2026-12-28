// 蓝图（项目文件夹）的读取与操作：会话持有与导航归 dsh，项目目录沿 studio 的现有接口。
// 11-22 起顶栏蓝图名的下拉（蓝图切换.js）是唯一入口；原来的「项目」窗（项目管理.js）搬进了回收站，这里留下它的数据和操作。
const PROJECT_PREFERENCES = 'blueprint.projects';
// 首页那行模型提示也听原生模型设置的更新事件；同一份订阅源，不另建。
let blueprint共享模型设置 = null;
function createBlueprintProjects(ctx) {
    const { createSnapshotStore } = require('@deepseek-ai/dsh-client-store');
    let preferences = {};
    try { preferences = 项目偏好Of(JSON.parse(localStorage.getItem(PROJECT_PREFERENCES))); } catch {}
    const state = createSnapshotStore({ phase: 'pending', sessions: [], details: {}, preferences, error: '', workspaces: { items: [] }, nativeSessions: { byId: {} }, status: new Map() });
    const pending = new Map(), controllers = new Set(), removedPaths = new Set(), retiredRoots = new Set();
    const update = change => state.set({ ...state.getSnapshot(), ...change });
    const request = async (endpoint, params = {}, options = {}) => {
        const controller = new AbortController(); controllers.add(controller);
        const { fresh = false, signal, ...fetchOptions } = options;
        const 请求信号 = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;
        try {
            if (endpoint === 'history' && params.要 === '树' && params.首屏 === '1' && !options.method)
                return structuredClone(await 共用图纸读取(params.session, { signal: 请求信号, fresh }));
            const response = await fetch('/studio/api/' + endpoint + (Object.keys(params).length ? '?' + new URLSearchParams(params) : ''),
                { credentials: 'same-origin', ...fetchOptions, signal: 请求信号 });
            if (!response.ok) throw new Error(译('读取失败（HTTP {status}）', { status: response.status }));
            const data = await response.json();
            if (!data.ok) throw Object.assign(new Error(data.message || 译('读取失败')), { settingsTab: data.settingsTab });
            return data;
        } finally { controllers.delete(controller); }
    };
    const remember = (data, 目录 = false) => {
        for (const row of data.sessions || []) if (row.projectRootSession && !retiredRoots.has(row.projectRootSession)) removedPaths.delete(路径键(row.cwd));
        data = { ...data, sessions: data.sessions?.filter(row => !retiredRoots.has(row.projectRootSession) && !removedPaths.has(路径键(row.cwd))),
            项目们: data.项目们?.filter(项 => !removedPaths.has(路径键(项?.项目))) };
        if (retiredRoots.has(data.lineage?.root)) return data;
        const row = data.sessions?.find(s => s.id === data.lineage?.root);
        const path = 路径键(row?.cwd);
        const value = state.getSnapshot();
        // 项目们（11-22，D）：history?要=目录 回的项目文件夹清单，零节点的也在；顶栏蓝图名的下拉照它列。
        update({ phase: 'ready', 目录已读: 目录 || value.目录已读, sessions: data.sessions || value.sessions, 蓝图项目们: data.项目们 || value.蓝图项目们 || [], error: '',
            details: path && data.lineage?.tree ? { ...value.details, [path]: { data, error: '', loading: false } } : value.details });
        return data;
    };
    const load = (key, work) => {
        if (pending.has(key)) return pending.get(key);
        const result = work().finally(() => pending.delete(key)); pending.set(key, result); return result;
    };
    ctx.inject(['workspaces', 'sessions'], scope => scope.effect(() => {
        const workspacesList = scope.get('workspaces').list, sessionsList = scope.get('sessions').list;
        // UI store 只持有需要展示的普通值，不能把 dsh 对象层的原快照递归冻结。
        const sync = () => {
            const workspaces = workspacesList.getSnapshot(), sessions = sessionsList.getSnapshot();
            update({
                workspaces: { phase: workspaces.phase, items: workspaces.items.filter(item => !removedPaths.has(路径键(item.path))).map(item => ({ workspaceId: item.workspaceId, path: item.path, title: item.title, sessionIds: [...item.sessionIds] })) },
                nativeSessions: { phase: sessions.phase, byId: Object.fromEntries(Object.entries(sessions.byId).map(([id, row]) => [id, { id, title: row.title, cwd: row.cwd, createdAt: row.createdAt, updatedAt: row.updatedAt, lastActive: row.lastActive }])) },
            });
        };
        const off = [workspacesList.subscribe(sync), sessionsList.subscribe(sync)]; sync();
        return () => off.forEach(stop => stop());
    }));
    const observeStatus = source => {
        const sync = () => update({ status: new Map([...source.getSnapshot()].map(([id, value]) => [id, { running: value.running, pendingInteraction: !!value.pendingInteraction }])) });
        const off = source.subscribe(sync); sync();
        return off;
    };
    ctx.inject(['uiSession'], scope => {
        const uiSession = scope.get('uiSession');
        // dsh 0.2 的状态是对象自身属性，0.3 通过独立服务注册。
        if ('sessionStatus' in uiSession) scope.effect(() => observeStatus(uiSession.sessionStatus));
    });
    ctx.inject(['uiSession.sessionStatus'], scope => scope.effect(() => observeStatus(scope.get('uiSession.sessionStatus'))));
    ctx.effect(() => {
        const onStorage = event => { if (event.key === PROJECT_PREFERENCES) { try { update({ preferences: 项目偏好Of(JSON.parse(event.newValue)) }); } catch {} } };
        window.addEventListener('storage', onStorage);
        return () => { window.removeEventListener('storage', onStorage); for (const controller of controllers) controller.abort(); };
    });
    const refresh = sessionId => load('catalog:' + (sessionId || ''), async () => {
        update({ phase: 'pending', error: '' });
        try { return remember(await request('history', { ...(sessionId ? { session: sessionId } : {}), 要: '目录' }), true); }
        catch (error) { if (error.name !== 'AbortError') update({ phase: 'error', error: error.message }); throw error; }
    });
    const setPreference = (key, patch) => {
        const value = state.getSnapshot(), preferences = { ...value.preferences };
        // 项目库批量管理只写入、发布一次，存储失败时保留整个原列表。
        const now = Date.now();
        for (const id of Array.isArray(key) ? key : [key]) {
            const previous = value.preferences[id];
            const next = { ...previous, ...patch };
            // 只有新加星才更新排序，批量操作不移动已经收藏的项目。
            if (patch.starred && !previous?.starred) next.starredAt = Math.max(now, (previous?.starredAt || 0) + 1);
            preferences[id] = next;
        }
        try { localStorage.setItem(PROJECT_PREFERENCES, JSON.stringify(preferences)); } catch (error) { throw new Error(译('本机偏好未保存：{error}', { error: error.message })); }
        update({ preferences });
    };
    // 删过的文件夹又被建出来或重新打开：不再当它删了。
    const 重新认 = 信息 => { removedPaths.delete(路径键(信息.路径)); return 信息; };
    let 桌面会话;
    ctx.inject(['remote.session'], scope => scope.effect(() => {
        桌面会话 = scope.get('remote.session');
        return () => { 桌面会话 = undefined; };
    }));
    const seatDrafts = createBlueprintSeatDrafts(ctx, request);
    return {
        prepareBlueprintSeatDraft: seatDrafts.prepare,
        ...createBlueprintAssistant(ctx, request),
        modelSettings: blueprint共享模型设置 = createBlueprintModelSettings(ctx),
        hooks: { blueprintProjects: state },
        refreshBlueprintProjects: refresh,
        loadBlueprintProject(project, force = false) {
            const old = state.getSnapshot().details[project.key];
            // 自由蓝图（11-22）：没有节点的项目没有根会话，拿文件夹路径读（`共用图纸读取` 认得出路径）。
            const key = project.root || project.path;
            if (!key) return Promise.resolve(null);
            if (!force && old?.data) return Promise.resolve(old.data);
            return load(project.key, async () => {
                update({ details: { ...state.getSnapshot().details, [project.key]: { ...old, loading: true, error: '' } } });
                try { return remember(await request('history', { session: key, 要: '树', 首屏: '1' }, { fresh: force })); }
                catch (error) { if (error.name !== 'AbortError') update({ details: { ...state.getSnapshot().details, [project.key]: { ...old, loading: false, error: error.message } } }); throw error; }
            });
        },
        setBlueprintProjectPreference: setPreference,
        async revealBlueprintProject(path) {
            const result = await 桌面会话?.openWorkspacePath?.({ path, action: 'reveal' });
            if (!result?.ok) throw new Error(译('无法定位项目文件夹，请检查路径或复制项目路径。'));
        },
        readBlueprintProject: request,
        /** 主页那张空白蓝图上第一次建节点（11-22 自由蓝图）：不弹表单，直接建一个空文件夹、空信息库，回 { 名字, 路径 }。 */
        async createBlueprintProject(模板) {
            const data = await request('project', {}, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(模板 ? { 模板 } : {}) });
            const 信息 = 重新认(项目信息Of(data.value));
            return 模板 ? { ...信息, 模板节点键: data.value.模板节点键 } : 信息;
        },
        /** 主页模板那一组的「新建模板」「修改」（11-24）：后台在模板草稿夹里立一张空白蓝图（改的就照模板开好），回 { 名字, 路径, 模板草稿: { 原名, 一句 } }。 */
        async openBlueprintTemplateDraft(名 = '') {
            const 要 = 名?.草稿键 ? { 草稿键:名.草稿键 } : 名?.重新载入 ? { 名:名.名, 重新载入:true } : { 名 };
            const data = await request('project/template-draft', {}, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(要) });
            return { ...重新认(项目信息Of(data.value)), 模板草稿: data.value?.模板草稿 || { 原名: 要.名 || '', 一句: '' } };
        },
        async openBlueprintMasterDraft(项目, 草稿ID, signal) {
            const data = await request('blueprint-master', {}, { method: 'POST', signal, headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 项目, 动作: '打开草稿', 草稿ID }) });
            return { ...重新认(项目信息Of(data.value)), 模板草稿: data.value.模板草稿 };
        },
        /** 「打开环境」选择已有文件夹作为蓝图，回 { 名字, 路径 }；取消回 null。 */
        async openBlueprintFolder() {
            const 路径 = await blueprint共享项目存储?.选一个文件夹();
            if (!路径) return null;
            const data = await request('project/open-folder', {}, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ 路径 }) });
            return 重新认(项目信息Of(data.value, 路径));
        },
        stopBlueprintNode: target => 停止当前节点(target, request),
        /** 外部节点（Codex、Claude Code）对话里的文件卡：和普通节点对话里的卡同一套打开规则（打开对话材料：能启动的启动、交给系统的交给系统、
            网页进浏览器），后台按项目文件夹认（落到('项目', 项目文件夹)）；该进文件页的照旧进文件页（预览）。11-26 用户截图：卡上写「启动」，点了却显示 .command 的源码。 */
        openBlueprintMaterial(root, item, 预览) {
            return 打开对话材料(ctx, { ...item, session: root }, 预览);
        },
        // options.line：外部节点对话里带行号的链接（11-26），dsh 预览照 line 跳到那一行。
        async openBlueprintSeatFile(session, path, options) {
            if (!session || !path) throw new Error(译('文件入口缺少项目或路径'));
            const 根 = 是预览绝对路径(session) ? session : null;
            const 会话们 = state.getSnapshot().nativeSessions.byId;
            const 会话 = 根 ? 借读文件会话((await request('history', { 要: '树', 项目: 根 })).节点们, 根, 会话们) : session;
            const address = await 预览文件地址(会话, path, 根 || 会话们[会话]?.cwd, { 文件来源: session });
            if (!address) return;
            return options?.line > 0 ? ctx.get('sidebarRight').openResource(address, { params: { line: options.line } }) : ctx.get('sidebarRight').openResource(address);
        },
        /** 下拉「…」里的重命名：按文件夹认（零节点的蓝图没有会话）；手动起的名字自动命名不会再盖。 */
        async renameBlueprintProject(project, name) {
            await request('project-name', {}, { method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 项目: project.path, name }) });
            if (state.getSnapshot().preferences[project.key]?.名字) setPreference(project.key, { 名字: name });
            await refresh(project.root || undefined);
        },
        async renameBlueprintNode({ root, id }, name) {
            await request('platform', {}, { method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 项目: root, 动作: '改节点', 编号: id, 名字: name }) });
        },
        /** 首页卡上的「修改」（11-28）：名字、一句话说明一起存；只改了一样就只送那一样。 */
        async saveBlueprintProjectInfo(project, { name, 说明 } = {}) {
            const 体 = { 项目: project.path, ...(name !== undefined ? { name } : {}), ...(说明 !== undefined ? { 说明 } : {}) };
            const data = await request('project-name', {}, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(体) });
            if (data && data.ok === false) throw new Error(data.message || 译('保存失败'));
            if (name !== undefined && state.getSnapshot().preferences[project.key]?.名字) setPreference(project.key, { 名字: name });
            await refresh(project.root || undefined);
        },
        async trashBlueprintProject(project, requestId) {
            const data = await request('rpc', {}, { method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ method: 'project.trash', payload: { projectSessionId: project.root, projectPath: project.path, requestId } }) });
            if (!data.value?.trashed) throw new Error(译('服务未确认项目已移入回收站，请刷新后检查'));
            removedPaths.add(project.key); if (project.root) retiredRoots.add(project.root);
            const value = state.getSnapshot(), details = { ...value.details }; delete details[project.key];
            // 记住的蓝图也忘掉，不然 项目列表 会照本机偏好把它补回来。
            const preferences = { ...value.preferences }; delete preferences[project.key];
            try { localStorage.setItem(PROJECT_PREFERENCES, JSON.stringify(preferences)); } catch {}
            update({ details, preferences, sessions: value.sessions.filter(row => 路径键(row.cwd) !== project.key),
                蓝图项目们: (value.蓝图项目们 || []).filter(项 => 路径键(项?.项目) !== project.key),
                workspaces: { ...value.workspaces, items: value.workspaces.items.filter(item => 路径键(item.path) !== project.key) } });
            return data.value;
        },
    };
}

/** 后台回的项目信息折成 { 名字, 路径 }：路径缺了就是接口对不上，直接报出来。 */
function 项目信息Of(value, 退路 = '') {
    const 路径 = value?.项目 || value?.路径 || value?.path || 退路;
    if (!路径) throw new Error(译('后台没回项目文件夹的路径'));
    return { 名字: value?.名字 || value?.name || 项目目录名(路径), 路径 };
}
function 确认项目删除(project, host) {
    return new Promise(resolve => {
        const dialog = document.createElement('dialog'); dialog.className = 'bpm-delete-dialog';
        const title = document.createElement('h2'); title.id = 'bpm-delete-title'; title.textContent = 译('如何移除「{name}」？', { name: project.name });
        dialog.setAttribute('aria-labelledby', title.id);
        const path = document.createElement('p'); path.className = 'bpm-delete-path'; path.textContent = project.path;
        const keep = document.createElement('p'); keep.textContent = 译('从列表移除只会隐藏项目，文件、对话和运行中的任务不受影响。可通过「打开环境」重新添加。');
        const note = document.createElement('p'); note.textContent = 译('移入回收站会先停止项目，再将整个项目文件夹移入系统回收站。历史对话保留。');
        const buttons = document.createElement('div'); buttons.className = 'bpm-form-actions';
        const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'bpm-button'; cancel.textContent = 译('取消'); cancel.autofocus = true;
        const unlist = document.createElement('button'); unlist.type = 'button'; unlist.className = 'bpm-button'; unlist.textContent = 译('从列表移除');
        const confirm = document.createElement('button'); confirm.type = 'button'; confirm.className = 'bpm-button bpm-danger'; confirm.textContent = 译('移入回收站');
        let done = false;
        const finish = value => { if (done) return; done = true; dialog.close(); dialog.remove(); resolve(value); };
        cancel.onclick = () => finish(null); unlist.onclick = () => finish('unlist'); confirm.onclick = () => finish('trash');
        dialog.addEventListener('cancel', event => { event.preventDefault(); finish(null); });
        buttons.append(cancel, unlist, confirm); dialog.append(title, path, keep, note, buttons); (host?.closest?.('.bp-frame') || document.body).append(dialog); dialog.showModal(); cancel.focus();
    });
}
