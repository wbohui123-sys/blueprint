// 界面模式（11-21）：顶栏字标右边一个按钮切回 dsh 原样，dsh 侧栏「插件／自动化任务」那一列里一项「Blueprint」切回来（12-02）。同一个页面、同一个后台，不重启、不停节点。
// 切到 dsh：框架换回 dsh 原生的；Blueprint 盖在整页上的配色和全局样式只在 Blueprint 模式生效（html 的 data-bp-mode）；
// 改装过的侧栏、设置入口、对话区、右侧工具栏用 按界面() 包着，dsh 模式下画原生那份。记在本机，下次打开还是上次那种。
// 从 草稿/插件版 那一版（11-01）搬回来，按现在的代码重接。
// 11-21 用户：「装上 dsh 还是原样」——打开默认是 dsh，本机记过切进 Blueprint 才是 Blueprint。
const 界面模式键 = 'blueprint.mode';
const 界面模式听众 = new Set();
// 刚从 dsh 切回来：框架重新挂上时取一次（框架.js 据此停在 dsh 里正看的那个项目）。
let 刚切回 = false;
const 取刚切回 = () => { const 是 = 刚切回; 刚切回 = false; return 是; };
let 界面模式 = (() => { try { return localStorage.getItem(界面模式键) === 'blueprint' ? 'blueprint' : 'dsh'; } catch { return 'dsh'; } })();
document.documentElement.dataset.bpMode = 界面模式;
const 是dsh界面 = () => 界面模式 === 'dsh';
// dsh 的「显示代码工作视图」（设置 → 通用，12-02）：关着时 dsh 不给对话加「轨迹」视图，Blueprint 的轨迹页切不过去、一直显示对话。
// 开关是 dsh 的全局设置，Blueprint 不替用户改；读它，关着时轨迹页说一句去哪里打开。读不到（别的部署没有这个设置）就当开着，照旧切。
let dsh代码视图 = null;
const 接上代码视图 = ctx => { try { dsh代码视图 = ctx.configForms?.developerTools?.enabled ?? null; } catch { dsh代码视图 = null; } };
const 订代码视图 = 听 => dsh代码视图?.subscribe ? dsh代码视图.subscribe(听) : () => {};
const 读代码视图 = () => { try { return dsh代码视图?.getSnapshot ? dsh代码视图.getSnapshot() !== false : true; } catch { return true; } };
const use有轨迹 = () => react.useSyncExternalStore(订代码视图, 读代码视图);
// Windows 桌面版顶栏（12-02，样式在 框架.js「Windows 桌面版」那段）：量出 dsh「应用 编辑」菜单的右边缘，Blueprint 顶栏从这之后开始（中英文宽度不同，换语言跟着量）；
// 切换界面模式时碰一下 body 的 style，dsh 的探针据此重新量色、把系统三个按钮的颜色换成当前模式的（它只听 body 的 style、data-ds-dark-theme 和 head 的变化）。
const Windows顶栏 = (() => {
    const 根 = document.documentElement;
    if (typeof 根?.hasAttribute !== 'function' || !根.hasAttribute('data-windows-titlebar') || typeof ResizeObserver !== 'function') return { 换色() {} };
    let 看着 = null;
    const 尺 = new ResizeObserver(() => 量());
    function 量() {
        const 菜单 = document.querySelector('[data-windows-menu]');
        if (菜单 !== 看着) { if (看着) 尺.unobserve(看着); 看着 = 菜单; if (菜单) 尺.observe(菜单); }
        const 右 = 菜单?.getBoundingClientRect().right;
        if (右 > 0) 根.style.setProperty('--bp-windows-menu-end', `${Math.ceil(右)}px`);
    }
    // 系统三个按钮和「应用 编辑」跟着 Blueprint 顶栏实际的颜色走（12-02 用户：两套皮肤的日夜模式都要适配）：读顶栏算出来的底色，
    // 按底色深浅配浅字或深字，写到 body 上（框架.js 那段 CSS 用它）；body 的 style 变了，dsh 的探针就重新量色、发给系统。
    // 换皮肤、切日夜会改 html 上的标记或往 head 里插样式，盯着这两处；dsh 模式下拿掉，回 dsh 原样。
    let 帧 = 0;
    const 写 = (名, 值) => { const 体 = document.body; if (!体) return; if (值 == null) 体.style.removeProperty(名); else if (体.style.getPropertyValue(名) !== 值) 体.style.setProperty(名, 值); };
    function 取色() {
        帧 = 0;
        const 顶 = 界面模式 === 'dsh' ? null : document.querySelector('.bp-top');
        const m = 顶 && /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?/.exec(getComputedStyle(顶).backgroundColor);
        if (!m || m[4] === '0') { for (const 名 of ['--bp-caption-fill', '--bp-caption-ink', '--bp-caption-ink-2', '--bp-caption-hover']) 写(名, null); return; }
        const [r, g, b] = [m[1], m[2], m[3]].map(Number), 浅底 = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.6;
        const 字 = 浅底 ? [29, 35, 42] : [245, 247, 250];
        写('--bp-caption-fill', `rgb(${r}, ${g}, ${b})`);
        写('--bp-caption-ink', `rgb(${字.join(', ')})`);
        写('--bp-caption-ink-2', `rgba(${字.join(', ')}, 0.72)`);
        写('--bp-caption-hover', `rgba(${字.join(', ')}, ${浅底 ? 0.08 : 0.12})`);
    }
    const 排 = () => { if (!帧) 帧 = requestAnimationFrame(取色); };
    new MutationObserver(() => { 量(); 排(); }).observe(document.body ?? 根, { childList: true });
    new MutationObserver(排).observe(根, { attributes: true });
    if (document.head) new MutationObserver(排).observe(document.head, { childList: true, subtree: true, characterData: true });
    量(); 排();
    return { 换色() { 排(); document.body?.style.setProperty('--bp-windows-caption', 界面模式); } };
})();
Windows顶栏.换色();
function 切界面(模式) {
    if (模式 === 界面模式) return;
    界面模式 = 模式;
    刚切回 = 模式 === 'blueprint';
    document.documentElement.dataset.bpMode = 模式;
    document.title = 模式 === 'dsh' ? 'DeepSeek Harness' : 'Blueprint';
    try { localStorage.setItem(界面模式键, 模式); } catch {}
    Windows顶栏.换色();
    for (const 听 of [...界面模式听众]) 听();
}
const 订界面模式 = 听 => { 界面模式听众.add(听); return () => { 界面模式听众.delete(听); }; };
const use界面模式 = () => react.useSyncExternalStore(订界面模式, () => 界面模式);
/** 同一格的两份呈现：dsh 模式画原生那份，Blueprint 模式画改过的。切换时跟着重画。 */
const 按界面 = (原生, 改过) => function 按界面模式(props) { return react.createElement(use界面模式() === 'dsh' ? 原生 : 改过, props); };
/** 低一档登记（priority -1）盖住原生那一格的：dsh 模式画同一格 priority 0 的原生登记（认 挑出是哪一格）。 */
const 按界面盖住 = (ctx, name, 认, 改过) => function 按界面盖住原生(props) {
    if (use界面模式() !== 'dsh') return react.createElement(改过, props);
    const 原生 = ctx.slots.entries(name).find(entry => (entry.options.priority ?? 0) === 0 && 认(entry));
    return 原生 ? react.createElement(原生.component, props) : null;
};
function BlueprintModeFrame(props) {
    return react.createElement(use界面模式() === 'dsh' ? AppFrame : BlueprintFrame, props);
}
/** dsh 里切回 Blueprint 的入口；Blueprint 模式下 dsh 侧栏不画，自然看不到。
 * 11-27 挪到对话顶栏最左边；12-02 用户：挪进 dsh 侧栏「插件／自动化任务／更多」那一列（`sidebar.panellist`，dsh 留给全局入口的列表）。
 * 那一列每项点了是 `layout.selectPanel(id)`、要有同 key 的 main 页登记，否则 dsh 抛错；所以登记一张空页 `blueprint`：
 * 一挂上就退回对话（selectPanel(null)）再切进 Blueprint，下次切回 dsh 不会停在这张空页上。
 * 名字不能叫 `blueprint`：那是画布自己的 main 登记（canvas/画布.js），Blueprint 框架按它画图纸；重名会把画布顶掉，Blueprint 里白屏（12-02 撞过）。
 * 「更多」是 dsh 自己钉在这一列最后的，排不到它下面；order 90 排在 插件(0)、自动化任务(10) 之后、「更多」之前。 */
const 切回面板 = 'blueprint-mode';
function BlueprintModeIcon({ size = 16 }) {
    return react.createElement('svg', { width: size, height: size, viewBox: '-4 -3 16 16', fill: 'none', 'aria-hidden': true, focusable: 'false' },
        react.createElement('path', { d: 'M2.4 5H7.5V10H0V0H7V5', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'square', strokeLinejoin: 'miter' }));
}
function 注册界面切换(ctx) {
    ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: 切回面板 }, function BlueprintModeEnter() {
        react.useEffect(() => {
            try { ctx.get('layout')?.selectPanel(null); } catch {}
            切界面('blueprint');
        }, []);
        return null;
    }));
    ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({ name: 'sidebar.panellist', id: 切回面板, order: 90, label: () => 'Blueprint' }, BlueprintModeIcon));
}
