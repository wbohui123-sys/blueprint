// 段二（11-22 晚）：首页那一页撤了——打开 Blueprint 就是一张空白蓝图（画布中间一个加号），别的蓝图在顶栏蓝图名的下拉里（蓝图切换.js）。
// 这里只剩还没连模型时的那一下：顶栏一个小按钮「连接模型」，点开连模型的对话框；连好了就不见。原来的首页在回收站和 git 里。
function useBlueprintModelReady() {
    const [ready, setReady] = react.useState(null);
    const check = react.useRef(null);
    react.useEffect(() => {
        let timer = 0, live = true, sequence = 0;
        check.current = () => {
            const mine = ++sequence;
            读取模型连接().then(list => { if (live && mine === sequence) setReady(模型就绪(list)); }, () => { if (live && mine === sequence) setReady(null); });
        };
        check.current();
        const off = blueprint共享模型设置?.subscribe(() => { clearTimeout(timer); timer = setTimeout(() => check.current?.(), 300); });
        return () => { live = false; clearTimeout(timer); off?.(); check.current = null; };
    }, []);
    return [ready, () => check.current?.()];
}
function BlueprintConnectHint() {
    const [modelReady, recheckModel] = useBlueprintModelReady();
    const [connecting, setConnecting] = react.useState(false);
    use界面语言(react);
    if (modelReady !== false && !connecting) return null;
    return h(react.Fragment, null,
        h('button', { type: 'button', className: 'bp-project-entry bp-connect-model', 'aria-haspopup': 'dialog', title: 译('还没有能用的模型：加一个 API，节点才能干活'),
            onClick: () => setConnecting(true) }, h('span', { 'aria-hidden': true }), 译('连接模型')),
        connecting ? h(BlueprintModelGuide, { mode: 'home', onClose: () => { setConnecting(false); recheckModel(); } }) : null);
}
