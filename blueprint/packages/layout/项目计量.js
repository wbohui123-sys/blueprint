// 顶栏显示整个项目，当前节点的原生用量仍留在工作面板窗头。
function BlueprintProjectMetrics({ project, data, read, active }) {
    const [state, setState] = react.useState({ root: '', value: null, error: '' });
    const [tick, setTick] = react.useState(0);
    const clockRef = react.useRef(null), refreshRef = react.useRef(null);
    // 11-24：自由蓝图没有根会话了（project.root 一直是空的），顶栏这一条就一直没画。后台按会话的文件夹找同一项目的全部会话，
    // 所以拿这个项目里随便一个会话去问就行；还没有会话的新项目先画「—」。图纸数据的 tree.project 是文件夹。
    const session = project?.root || project?.sessionIds?.[0] || '';
    // 11-28 用户：「好像开外置节点的时候不记录运行时间」——节点全是 Codex、Claude Code 的项目没有会话，原来就一直不问、写「—」；没有会话就按文件夹问。
    const root = session || project?.path || '';
    const key = 路径键(project?.path);
    const revision = key && 路径键(data?.tree?.project) === key ? (data.treeVersion ?? data.tree.event_count) : null;
    const clock = data?.clock;
    const acceptClock = value => {
        if (!key || 路径键(value?.project) !== key) return;
        const previous = clockRef.current;
        // 同一毫秒按服务端序号认新旧；重复快照不重置本地计时起点。
        if (!previous || 路径键(previous.project) !== key || value.asOf > previous.asOf
            || (value.asOf === previous.asOf && (value.sequence ?? 0) > (previous.sequence ?? 0))) {
            clockRef.current = { ...value, receivedAt: performance.now() };
        }
    };
    react.useEffect(() => {
        if (!active || !root) return;
        let valid = true, timer, reading = false, again = false, lastRead = 0;
        setState({ root, value: null, error: '' }); clockRef.current = null;
        const refresh = () => {
            if (!valid) return;
            if (reading) { again = true; return; }
            reading = true; lastRead = performance.now();
            read('history', session ? { session, 要: '项目统计' } : { 项目: root, 要: '项目统计' }).then(result => {
                if (!valid) return;
                if (!Number.isFinite(result?.计量?.total)) throw new Error(译('服务暂未返回项目用量，正在重试'));
                setState({ root, value: result.计量, error: '' });
                acceptClock(result.工作时间);
            }).catch(error => {
                if (!valid) return;
                setState(previous => ({ ...previous, root, error: error.message }));
                // 首读失败或服务重载后也会恢复，不依赖下一个节点事件或用户切窗。
                schedule();
            })
              .finally(() => { reading = false; if (again && valid) { again = false; schedule(); } });
        };
        const schedule = () => { if (timer) return; timer = setTimeout(() => { timer = null; refresh(); }, Math.max(700, 5000 - (performance.now() - lastRead))); };
        refreshRef.current = schedule; refresh();
        return () => { valid = false; refreshRef.current = null; clearTimeout(timer); };
    }, [active, root, session, read]);
    react.useEffect(() => { refreshRef.current?.(); }, [revision, clock?.sequence]);
    react.useEffect(() => {
        if (active && state.root === root && Date.now() >= (state.value?.deepseek?.nextPriceChangeAt ?? Infinity)) refreshRef.current?.();
    }, [active, root, tick, state]);
    react.useEffect(() => {
        acceptClock(clock);
    }, [clock, project?.path]);
    react.useEffect(() => {
        if (!active) return;
        const timer = setInterval(() => setTick(value => value + 1), 1000);
        const focus = () => refreshRef.current?.();
        window.addEventListener('focus', focus);
        return () => { clearInterval(timer); window.removeEventListener('focus', focus); };
    }, [active]);
    const 余额 = 余额段(useDeepSeek余额(active));
    if (!active || !project?.path) return null;
    const value = state.root === root ? state.value : null, cost = value?.deepseek;
    const currentClock = 路径键(clockRef.current?.project) === key ? clockRef.current : null;
    const stale = currentClock?.running && performance.now() - currentClock.receivedAt > 45000;
    const milliseconds = currentClock?.known ? currentClock.workedMs + (currentClock.running ? Math.min(45000, performance.now() - currentClock.receivedAt) : 0) : null;
    const elapsed = milliseconds === null ? '—' : [Math.floor(milliseconds / 3600000), Math.floor(milliseconds / 60000) % 60, Math.floor(milliseconds / 1000) % 60].map(value => String(value).padStart(2, '0')).join(':');
    const lower = !!(value?.unread || value?.missingUsage || value?.ledgerError);
    const tokenLabel = value ? (lower ? '≥ ' : '') + new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(value.total) : '—';
    const money = cost?.knownTokens ? (cost.unknownTokens || lower ? '≥ ' : '≈ ') + '¥' + cost.cost.toFixed(2) : '—';
    // `可省`：窄窗（1280 以下）先收掉「运行」的字（时分秒看得出是什么），DeepSeek、额度那几格的字分得清是谁的，留到 1100 以下才收（11-28）。
    const metric = (label, content, 可省 = false, 说 = undefined) => h('span', { className: 'bp-project-metric', 'data-plain': 可省 ? '' : undefined, title: 说 }, h('span', null, label), h('b', null, content));
    // 11-28：「总用量」那一格撤了（token 数不好拿来做决定，地方让给余额和额度；用户「你看着改，闲时价我要」），停在「运行」上看。
    const 总用量说 = 译('这个项目一共用了 {tokens} token（所有模型合计）', { tokens: tokenLabel });
    // 11-27 用户：「我希望这个部分不能点开，不能弹出这个界面，显示数据就好了」——只是一行数，点不开；统计没更新上时停上去看原因（数字变灰）。
    return h('div', { className: 'bp-project-metrics', role: 'group', 'aria-label': 译('项目总用量、运行时长与费用'), 'data-stale': state.error || stale ? '' : undefined,
            title: state.error ? 译('统计暂未更新：{error}', { error: state.error }) : stale ? 译('计时正在等待服务端同步。') : undefined },
        h('div', { className: 'bp-project-metrics-row' },
            metric(译('运行'), elapsed, true, 总用量说), cost?.tokens || 余额 ? h('span', { className: 'bp-project-metric', title: 余额?.说 }, h('span', null, 'DeepSeek'), h('b', null,
                cost?.tokens ? h(react.Fragment, null, money, h('small', { title: 译('当前单价时段，累计费用仍按每次调用当时的价格计算') }, cost.period === '高峰' ? 译('高峰价') : cost.period === '空闲' ? 译('闲时价') : '')) : null,
                余额 ? h('small', { className: 'bp-deepseek-balance' }, 余额.字) : null)) : null,
            // 已开启且就绪的外部账号额度接在 DeepSeek 后面。
            h(BlueprintToolbarQuotas, { root: project.path })));
}

/**
 * DeepSeek 账号余额（11-28 用户：「DeepSeek 把余额放上去」「官方登录的时候不是会显示账户余额吗」）：后台走 dsh 自己账号设置页那条路（studio/src/DeepSeek余额.js）。
 * 官方账号没登录（只填了 API key）后台回 null，不画；读失败写「—」、停上去说。打开时读一次，之后每分钟一次（后台一分钟内回上一份）。
 * 并进「DeepSeek」那一格（单独一格时 Codex、Claude Code 的额度被挤出去）：花了多少后面接「余额 ¥…」，只写充值的；赠金停上去才看得到（dsh 也分开写，免得把赠金当充值的钱）。
 */
const 余额钱 = w => (w.币 === 'USD' ? '$' : '¥') + w.数.toFixed(2);
function useDeepSeek余额(active) {
    const [余额, set余额] = react.useState(null);
    react.useEffect(() => { if (!active || typeof fetch !== 'function') return; let 关 = false;
        const 读 = () => fetch('/studio/api/platform?DeepSeek余额=1', { credentials: 'same-origin', cache: 'no-store' })
            .then(r => r.json()).then(d => { if (!关 && d?.ok) set余额(d.value ?? null); }).catch(() => {});
        void 读(); const 时 = setInterval(读, 60_000);
        return () => { 关 = true; clearInterval(时); }; }, [active]);
    return 余额;
}
/** 余额那一小段和它停上去的几行；没有余额（没登录）回 null。 */
function 余额段(余额) {
    if (!余额) return null;
    const 充值 = 余额.充值 || [], 赠金 = 余额.赠金 || [];
    const 行们 = 余额.失败 ? [译('余额暂时没读到，过一会儿再试。')]
        : [译('充值余额 {money}', { money: 充值.map(余额钱).join(' · ') || '¥0.00' }), ...(赠金.length ? [译('赠金余额 {money}', { money: 赠金.map(余额钱).join(' · ') })] : [])];
    return { 字: 译('余额 {money}', { money: 余额.失败 ? '—' : 充值.map(余额钱).join(' · ') || '¥0.00' }),
        说: [译('余额是你 DeepSeek 账号里还剩的钱（官方登录读到的）。'), ...行们].join('\n') };
}

// 服务端（studio/src/项目自动停止.js）报来的两句固定原因各写成字面量，英文表才对得上；别的报错原样显示。
const 自动停止原因 = message => message === '部分费用尚未计入' ? 译('部分费用尚未计入')
    : message === '项目运行时长暂不可用' ? 译('项目运行时长暂不可用') : message;

function BlueprintProjectAutoStop({ project, read }) {
    const [open, setOpen] = react.useState(false);
    const [rule, setRule] = react.useState(null);
    const [cost, setCost] = react.useState('');
    const [hours, setHours] = react.useState('');
    const [pending, setPending] = react.useState(false);
    const [error, setError] = react.useState('');
    const panel = react.useRef(null), trigger = react.useRef(null), initialized = react.useRef(false);
    const request = (limits, signal) => read('rpc', {}, {
        method: 'POST', signal, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method: 'project.autoStop', payload: { projectSessionId: project.root, ...(limits ? { limits } : {}) } }),
    }).then(response => response.value);
    const watching = rule?.state === 'armed' || rule?.state === 'stopping';
    react.useEffect(() => {
        if (pending) return;
        const controller = new AbortController();
        let timer;
        const refresh = async () => {
            try {
                const value = await request(null, controller.signal);
                if (controller.signal.aborted) return;
                if (!initialized.current) {
                    initialized.current = true;
                    setCost(value.costLimit == null ? '' : String(value.costLimit));
                    setHours(value.minutes == null ? '' : String(value.minutes / 60));
                    setError('');
                }
                setRule(value);
            } catch (failure) {
                if (!controller.signal.aborted) setError(failure.message);
            } finally {
                if (!controller.signal.aborted && (open || watching)) timer = setTimeout(refresh, 2500);
            }
        };
        void refresh();
        return () => { controller.abort(); clearTimeout(timer); };
    }, [project.root, read, open, watching, pending]);
    react.useEffect(() => {
        if (!open) return;
        const outside = event => { if (!panel.current?.contains(event.target)) setOpen(false); };
        const escape = event => {
            if (event.key !== 'Escape') return;
            setOpen(false); trigger.current?.focus();
        };
        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', escape);
        return () => {
            document.removeEventListener('pointerdown', outside);
            document.removeEventListener('keydown', escape);
        };
    }, [open]);
    const toggle = () => {
        if (!open) {
            setCost(rule?.costLimit == null ? '' : String(rule.costLimit));
            setHours(rule?.minutes == null ? '' : String(rule.minutes / 60));
        }
        setOpen(!open);
    };
    const save = async limits => {
        setPending(true); setError('');
        try { setRule(await request(limits)); }
        catch (failure) { setError(failure.message); }
        finally { setPending(false); }
    };
    const disabled = pending || !rule || rule.state === 'stopping';
    const status = rule?.state === 'stopped' ? 译('已自动停止')
        : rule?.state === 'stopping' ? 译('正在停止…') : watching ? 译('自动停止已启用') : 译('自动停止未启用');
    const cause = rule?.trigger?.reason === 'cost' ? 译('已达到费用上限') : rule?.trigger?.reason === 'time' ? 译('已达到运行时长上限') : '';
    return h('div', { className: 'bp-auto-stop', ref: panel },
        h('button', { type: 'button', ref: trigger, className: 'bp-auto-stop-trigger', 'data-state': rule?.state,
            'aria-label': 译('自动停止'), title: status, 'aria-expanded': open, onClick: toggle },
            h('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, 'aria-hidden': true },
                h('path', { d: 'M9 2h6m-3 0v3m6 2 2-2' }), h('circle', { cx: 12, cy: 14, r: 8 }), h('rect', { x: 10, y: 12, width: 4, height: 4 }))),
        open ? h('form', { className: 'bp-auto-stop-panel', 'aria-label': 译('自动停止'),
            onSubmit: event => {
                event.preventDefault();
                void save({ costLimit: cost === '' ? null : Number(cost), minutes: hours === '' ? null : Number(hours) * 60 });
            } },
            h('header', null, h('strong', null, 译('自动停止')), h('span', { role: 'status' }, status)),
            h('p', null, 译('当前项目累计达到任一上限即停止。留空表示不限。')),
            h('label', null, h('span', null, 译('费用上限')), h('input', { type: 'number', min: '.01', step: '.01', inputMode: 'decimal', placeholder: '20', value: cost, disabled, onChange: event => setCost(event.target.value) }), h('span', null, '¥')),
            h('label', null, h('span', null, 译('运行时长上限')), h('input', { type: 'number', min: '.01', step: 'any', inputMode: 'decimal', placeholder: '2', value: hours, disabled, onChange: event => setHours(event.target.value) }), h('span', null, 译('小时'))),
            h('p', null, 译('费用按 DeepSeek 已计入的估算金额检查，入账有延迟。')),
            cause ? h('p', { role: 'status' }, cause) : null,
            error || rule?.error ? h('p', { className: 'bp-auto-stop-error', role: 'status' }, 自动停止原因(error || rule.error)) : null,
            h('footer', null,
                h('button', { type: 'button', disabled: disabled || rule.state === 'off', onClick: () => { setCost(''); setHours(''); void save({ costLimit: null, minutes: null }); } }, 译('关闭自动停止')),
                h('button', { type: 'submit', disabled: disabled || cost === '' && hours === '' }, 译('保存上限')))) : null);
}
