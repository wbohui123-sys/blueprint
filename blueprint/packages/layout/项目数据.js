import { 译, 译境 } from '../../../viewer/界面语言.js';
// 项目归属取 dsh 工作区与 studio 的名册投影；这里仅组织阅读数据。
export const 项目状态名 = {
    get idle() { return 译('未启动'); }, get run() { return 译('正在运行'); }, get wait() { return 译('等待中'); }, get ask() { return 译('待你回应'); },
    get stop() { return 译境('状态', '停止'); }, get done() { return 译('已交回'); }, get dead() { return 译('废掉'); }, get gone() { return 译('去掉'); },
};
// 你在哪个项目由 Blueprint 自己记住（11-21 用户）：dsh 的当前对话短暂丢失、或一时认不出属于哪个项目时，留在记住的项目里，不弹回首页。
// 只有你回首页，或当前对话换到了另一个项目（框架那边改记），才离开记住的那个。
// 11-22 自由蓝图：记住的压过当前对话——新项目没有会话，打开它时 dsh 的当前对话还停在上一个项目里。
export function 当前项目({ projects, currentSession, heldKey = '', home = false, projectOpen = false }) {
    const found = currentSession ? projects.find(project => project.sessionIds.includes(currentSession)) : undefined;
    const held = heldKey && !home && !projectOpen ? projects.find(project => project.key === heldKey) : undefined;
    return held || found;
}
export function 项目入口状态({ projectOpen, home, currentSession, projects, snapshot, held = null }) {
    if (projectOpen) return 'draft';
    if (!home && held) return 'workspace';
    if (!home && projects.some(project => project.blueprint && project.sessionIds.includes(currentSession))) return 'workspace';
    if (snapshot.phase === 'error') return 'error';
    if (snapshot.phase !== 'ready') return 'loading';
    return 'home';
}
// 隐藏只影响列表和启动时的最近项目，仍可用路径、会话定位正在打开的项目。
function 列出蓝图(project, preferences) {
    return project.blueprint && !project.模板草稿 && !preferences[project.key]?.hiddenFromList;
}
export function 上次项目(projects, preferences) {
    // 有上次的对话的，或者是你建过、打开过的项目文件夹（没有节点也算，11-22）。
    return projects.filter(project => 列出蓝图(project, preferences)
        && (project.sessionIds.includes(preferences[project.key]?.lastSession) || (preferences[project.key]?.蓝图 && preferences[project.key]?.lastOpenedAt)))
        .sort((a, b) => (preferences[b.key].lastOpenedAt || b.updated) - (preferences[a.key].lastOpenedAt || a.updated))[0];
}
const 路径拼写 = path => String(path || '').replace(/\\/g, '/').replace(/\/+$/, '');
export const 路径键 = path => {
    const value = 路径拼写(path);
    return /^(?:[a-z]:(?:\/|$)|\/\/[^/])/i.test(value) ? value.toLowerCase() : value;
};
export const 项目目录名 = path => 路径拼写(path).split('/').at(-1) || 译('未命名项目');
const 时间值 = value => typeof value === 'number' ? value : Date.parse(value) || 0;
export function 项目偏好Of(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    const preferences = new Map();
    for (const [oldKey, preference] of Object.entries(value)) {
        const key = 路径键(oldKey), previous = preferences.get(key);
        preferences.set(key, 时间值(previous?.lastOpenedAt) > 时间值(preference?.lastOpenedAt)
            ? { ...preference, ...previous } : { ...previous, ...preference });
    }
    return Object.fromEntries(preferences);
}
/**
 * `记住的`（11-22 自由蓝图）：本机偏好里记下的、你建过或打开过的项目文件夹（`{ 路径, 名字, 蓝图: true, lastOpenedAt }`）。
 * 新项目一个节点都没有、也没有会话，dsh 的工作区和会话目录都列不出它，就照这份补上，顶栏蓝图名的下拉里看得到。
 */
/**
 * `蓝图项目们`（11-22，studio 的 history?要=目录）：`[{ 项目, 名字, 节点数, 在跑, 改于 }]`，项目文件夹清单，零节点的也在。
 * `在跑`（内核里有节点在做）带到项目上，下拉那一行的绿点照它和 dsh 的运行状态。
 * 会话行上不再有 `projectRootSession`，改带 `项目`（文件夹）：照它把会话归到项目里。
 */
export function 项目列表(workspaces = [], nativeSessions = {}, catalog = [], 记住的 = {}, 蓝图项目们 = []) {
    const byPath = new Map();
    for (const workspace of workspaces) {
        if (!workspace.path) continue;
        const key = 路径键(workspace.path);
        const existing = byPath.get(key);
        if (existing) {
            existing.sessionIds = [...new Set([...existing.sessionIds, ...workspace.sessionIds])];
            continue;
        }
        byPath.set(key, { key, name: workspace.title === '正在理解任务…' ? 译('正在理解任务…') : workspace.title || 项目目录名(workspace.path), path: workspace.path, workspaceId: workspace.workspaceId,
            sessionIds: [...workspace.sessionIds], root: '', updated: 0, blueprint: false });
    }
    for (const row of catalog) {
        if (!row.cwd || !row.projectRootSession) continue;
        const key = 路径键(row.cwd);
        // 大项目里建的小项目（11-22）：会话已经归在大项目那一格（studio 的 项目分组.js），不单列成一个项目。
        const 大项目 = !byPath.has(key) && [...byPath.values()].find(item => item.workspaceId && key.startsWith(item.key + '/') && item.sessionIds.includes(String(row.id)));
        if (大项目) { 大项目.updated = Math.max(大项目.updated, 时间值(row.lastActive), 时间值(row.createdAt)); continue; }
        let item = byPath.get(key);
        if (!item) { item = { key, name: 项目目录名(row.cwd), path: row.cwd, sessionIds: [], updated: 0, blueprint: true }; byPath.set(key, item); }
        if (row.项目名称 && (!item.workspaceId || [项目目录名(item.path), '正在理解任务…', 译('正在理解任务…')].includes(item.name)))
            item.name = row.项目名称来源 === 'pending' ? 译('正在理解任务…') : row.项目名称;
        item.root = String(row.projectRootSession); item.blueprint = true;
        if (!item.sessionIds.includes(String(row.id))) item.sessionIds.push(String(row.id));
        item.updated = Math.max(item.updated, 时间值(row.lastActive), 时间值(row.createdAt));
        if (row.名册错误) item.error = row.名册错误;
    }
    for (const 项 of 蓝图项目们 || []) {
        if (!项?.项目) continue;
        const key = 路径键(项.项目);
        let item = byPath.get(key);
        if (!item) { item = { key, name: 项.名字 || 项目目录名(项.项目), path: 项.项目, sessionIds: [], root: '', updated: 0, blueprint: true }; byPath.set(key, item); }
        item.blueprint = true; item.在跑 = !!项.在跑; item.说明 = 项.说明 || '';
        if (项.名字 && (!item.workspaceId || item.name === 项目目录名(item.path))) item.name = 项.名字;
        item.updated = Math.max(item.updated, 时间值(项.改于));
    }
    for (const row of catalog) {
        if (!row.项目 || row.projectRootSession) continue;
        const item = byPath.get(路径键(row.项目));
        if (!item) continue;
        if (!item.sessionIds.includes(String(row.id))) item.sessionIds.push(String(row.id));
        item.updated = Math.max(item.updated, 时间值(row.lastActive), 时间值(row.createdAt));
    }
    for (const pref of Object.values(记住的 || {})) {
        if (!pref?.蓝图 || !pref.路径) continue;
        const key = 路径键(pref.路径);
        const item = byPath.get(key);
        // 编辑模板用的那张空白蓝图（11-24）带着 模板草稿 { 原名, 一句 }：项目列表、主页最近、启动时回到上次都不算它（蓝图名单、上次项目）。
        const 草稿值 = pref.模板草稿;
        const 待验证 = Array.isArray(草稿值?.待验证) ? 草稿值.待验证.filter(项 => typeof 项 === 'string' && 项.trim()) : [];
        const 草稿 = 草稿值 && typeof 草稿值 === 'object' ? { 原名: String(草稿值.原名 || ''), 一句: String(草稿值.一句 || ''),
            ...(草稿值.编辑号 ? { 编辑号:String(草稿值.编辑号), 未完成:!!草稿值.未完成 } : {}),
            ...(草稿值.副本来源 ? { 副本来源: String(草稿值.副本来源) } : {}),
            ...(草稿值.名字 ? { 名字: String(草稿值.名字) } : {}), ...(待验证.length ? { 待验证 } : {}) } : null;
        if (item) { item.blueprint = true; item.updated = Math.max(item.updated, 时间值(pref.lastOpenedAt)); if (草稿) item.模板草稿 = 草稿; continue; }
        byPath.set(key, { key, name: pref.名字 || 项目目录名(pref.路径), path: pref.路径, sessionIds: [], root: '', updated: 时间值(pref.lastOpenedAt), blueprint: true, ...(草稿 ? { 模板草稿: 草稿 } : {}) });
    }
    for (const item of byPath.values()) {
        for (const id of item.sessionIds) {
            const row = nativeSessions[id];
            if (row) item.updated = Math.max(item.updated, 时间值(row.lastActive), 时间值(row.createdAt), 时间值(row.updatedAt));
        }
    }
    return [...byPath.values()].sort((a, b) => b.updated - a.updated || a.name.localeCompare(b.name, 'zh-CN'));
}
export function 项目提醒(project, status = new Map()) {
    return project.sessionIds.filter(id => status.get(id)?.pendingInteraction).length;
}
export function 节点状态(node, status = new Map()) {
    const bands = node.带们 || [], band = bands.find(b => b.会话) || bands[0];
    if (band?.状态 === 'gone') return 'gone';
    if (band?.会话 && status.get(band.会话)?.pendingInteraction) return 'ask';
    if (band?.会话 && status.get(band.会话)?.running === true) return 'run';
    return band?.状态 || '';
}
export function 项目工作(tree, status = new Map(), sessions = {}) {
    if (!tree?.nodes) return [];
    const roots = new Set(tree.roots || []);
    const helms = tree.nodes.filter(n => n.类型 === 'helm' || (!n.parent && roots.has(n.node_id)));
    const byId = new Map(tree.nodes.map(n => [n.node_id, n]));
    const previous = n => helms.find(p => p.node_id === n.previous || String(p.号) === String(n.previous));
    // 同一目标的接续仍是一件工作；真正新开的 helm 没有 previous。
    const ends = helms.filter(n => !helms.some(next => next.previous && previous(next) === n && 节点状态(next, status) !== 'gone'));
    return ends.filter(node => 节点状态(node, status) !== 'gone').map(node => {
        const chain = new Set(), workNumbers = new Set(); let prior = node;
        while (prior && !chain.has(prior.node_id)) { chain.add(prior.node_id); workNumbers.add(String(prior.号)); prior = prior.previous ? previous(prior) : null; }
        const members = tree.nodes.filter(n => {
            if (n.工作 !== undefined && n.工作 !== '') return workNumbers.has(String(n.工作));
            const seen = new Set(); let current = n;
            while (current && !seen.has(current.node_id)) { if (chain.has(current.node_id)) return true; seen.add(current.node_id); current = byId.get(current.parent); }
            return false;
        });
        const counts = {};
        for (const n of members) { const state = 节点状态(n, status); if (state) counts[state] = (counts[state] || 0) + 1; }
        const band = node.带们?.find(b => b.会话) || node.带们?.[0];
        return { id: node.node_id, number: node.号, name: node.名字 || sessions[node.node_id]?.title || 译('未命名工作'),
            session: band?.会话 || null, state: 节点状态(node, status), goal: band?.一行 || node.目标 || '',
            result: node.目标全 || '', doc: node.文档位 || '', members, counts,
            seats: [...new Set(members.map(n => n.座位名).filter(Boolean))] };
    });
}
// 有 Producer（0 号）的项目直接进它；旧项目仍按总 seat 的名册编号进入最新分身。
export function 项目默认对话(tree) {
    const roots = new Set(tree?.roots || []);
    const candidates = (tree?.nodes || []).filter(node => 节点状态(node) !== 'gone'
        && (node.是Blueprint || (node.类型 !== 'dock' && (node.类型 === 'helm' || (!node.parent && roots.has(node.node_id))))))
        .sort((a, b) => Number(!!b.是Blueprint) - Number(!!a.是Blueprint)
            || String(b.号).localeCompare(String(a.号), 'en', { numeric: true }));
    for (const node of candidates) {
        // 已排入下一阶段的节点还没有会话；只从名册投影明确提供的会话中选择入口。
        const session = node.带们?.find(band => band.会话 && band.状态 !== 'gone')?.会话;
        if (!session) continue;
        const doc = 节点文档Of(tree, session);
        if (doc) return { ...doc, session };
    }
    return null;
}
// 刷新或重新进入项目时保留尚未发出首句话的分身，其余入口仍用总 seat 最新工作。
export function 项目进入对话(tree, ...sessions) {
    for (const session of sessions) {
        if (typeof session !== 'string' || !session) continue;
        const node = tree?.nodes?.find(item => item.用户草稿 && 节点状态(item) !== 'gone'
            && item.带们?.some(band => band.会话 === session));
        if (node) return { ...节点文档Of(tree, session), session };
    }
    return 项目默认对话(tree);
}
/** 顶栏蓝图名点开的那张单子（11-22）：只列蓝图（普通 dsh 工作区不列），最近用过的在前；搜名字和文件夹路径。 */
export function 蓝图名单(projects, { query = '', preferences = {} } = {}) {
    const q = query.trim().toLocaleLowerCase();
    const 用过 = project => Math.max(时间值(preferences[project.key]?.lastOpenedAt), project.updated || 0);
    return projects.filter(project => 列出蓝图(project, preferences) && (!q || [project.name, project.path].join('\n').toLocaleLowerCase().includes(q)))
        .sort((a, b) => 用过(b) - 用过(a) || a.name.localeCompare(b.name, 'zh-CN'));
}
/**
 * 那一行的小点：等你（橙）＝dsh 里有会话在等你回答（问题卡）；在做（绿）＝有会话在跑，或内核说有节点在做（`在跑`）；都没有不画点。
 * 收件箱里待你的件数目录里还没有，等你只认问题卡。
 */
export function 蓝图状态(project, status = new Map()) {
    const 等你 = 项目提醒(project, status);
    const 在做 = project.sessionIds.filter(id => status.get(id)?.running === true).length;
    return { 等你, 在做, 种: 等你 ? 'ask' : 在做 || project.在跑 ? 'run' : '' };
}

// 已有图纸足以识别节点；冷空会话仍打开工作文档，分身会话沿原生导航。
export function 节点文档Of(tree, sessionId) {
    if (!sessionId) return null;
    const item = tree?.nodes?.find(node => node.node_id === sessionId || node.带们?.some(band => band.会话 === sessionId));
    if (!item) return null;
    const band = item.带们?.find(band => band.会话 === sessionId);
    return { root: tree.project, path: item.文档位 || null, title: `${item.号} ${item.名字}`, name: item.名字,
        // 名牌上的种类：新系统按节点种类（producer／director／designer／architect／run）；没有种类的按名册的节点类型，再没有按 run。
        kind: item.种类 || item.类型 || 'run', id: item.号,
        // 项目的协作模式（11-05 起只剩 co-create、solo，整个项目一种）：照协作设置里问不问——自己判断是 solo，问我是 co-create；没有协作设置就不标。
        mode: tree?.collab?.mode,
        session: band?.有对话 === false && !item.用户草稿 ? null : sessionId, nodeSession: sessionId };
}
