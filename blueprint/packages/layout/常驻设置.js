// 只移动 dsh 的原装设置组件；store、inject、快捷键、子槽和设置弹窗仍归原登记。
const blueprintSettingsPortal = require("react-dom").createPortal;
let blueprintSettingsHost = null;
const blueprintSettingsListeners = new Set();
const blueprintSettingsSource = {
    getSnapshot: () => blueprintSettingsHost,
    subscribe: listener => { blueprintSettingsListeners.add(listener); return () => blueprintSettingsListeners.delete(listener); },
};
function BlueprintSettingsDock({ active = true, className = '' }) {
    const host = react.useRef(null);
    use界面语言(react);
    react.useLayoutEffect(() => {
        if (!active) return;
        const target = host.current;
        blueprintSettingsHost = target;
        for (const listener of blueprintSettingsListeners) listener();
        return () => {
            if (blueprintSettingsHost === target) {
                blueprintSettingsHost = null;
                for (const listener of blueprintSettingsListeners) listener();
            }
        };
    }, [active]);
    // dsh 0.2.2 起设置收进「账号菜单」，按钮画成「…」，新用户找不到；这里把图标换成 dsh 自带的齿轮、提示写「设置」（11-21）。
    react.useLayoutEffect(() => {
        const target = host.current;
        if (!target || typeof MutationObserver !== 'function') return;
        const swap = () => {
            for (const use of target.querySelectorAll('svg[data-icon="dsw-icon-ellipsis-outline-medium"] use')) {
                use.setAttribute('href', '#dsw-icon-settings-outline-medium');
                use.closest('button')?.setAttribute('title', 译('设置'));
            }
        };
        swap();
        const observer = new MutationObserver(swap);
        observer.observe(target, { childList: true, subtree: true });
        const unsubscribe = 订语言(swap);
        return () => { unsubscribe(); observer.disconnect(); };
    }, []);
    return h('div', { ref: host, className: 'bp-settings-dock ' + className, role: 'group', 'aria-label': 译('设置入口') });
}
function 注册常驻设置(ctx) {
    // 原侧栏仅保留设置的原生 owner；会话列表（工作区浏览器）11-22 跟「项目」窗一起撤了。
    ctx.effect(() => {
        let current, original, decorated;
        const restore = () => { if (current && current.component === decorated) current.component = original; };
        const sync = () => {
            const native = ctx.slots.entries('sidebar').find(entry => (entry.options.priority ?? 0) === 0);
            if (native === current) return;
            restore(); current = native; if (!native) return;
            original = native.component;
            // 切到 dsh 原样时画原生侧栏（界面模式.js）。
            decorated = 按界面(original, function BlueprintSidebarOwner(props) {
                return props.renderSlot('sidebar.settings', { wide: false });
            });
            native.component = decorated;
        };
        const off = ctx.slots.subscribe('sidebar', sync); sync();
        return () => { off(); restore(); };
    });
    ctx.effect(() => {
        let current, original, decorated;
        const restore = () => {
            if (current && current.component === decorated) current.component = original;
        };
        const sync = () => {
            const native = ctx.slots.entries("sidebar.settings").find(entry => (entry.options.priority ?? 0) === 0);
            if (current === native) return;
            restore();
            current = native;
            if (!native) return;
            original = native.component;
            const NativeSettings = original;
            decorated = 按界面(NativeSettings, function BlueprintSettings(props) {
                const host = react.useSyncExternalStore(blueprintSettingsSource.subscribe, blueprintSettingsSource.getSnapshot);
                return host ? blueprintSettingsPortal(h(NativeSettings, { ...props, wide: false }), host) : null;
            });
            native.component = decorated;
        };
        const unsubscribe = ctx.slots.subscribe("sidebar.settings", sync);
        sync();
        return () => { unsubscribe(); restore(); };
    });
}
