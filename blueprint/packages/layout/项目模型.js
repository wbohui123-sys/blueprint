// 新建时还没有 Session；目录与失效事件沿 dsh 的 Host 级模型契约。
function createBlueprintModelSettings(ctx) {
    let remoteScope;
    const listeners = new Set();
    // 图纸里新建节点的面板（canvas 加节点.js，12-04 挑模型）也要知道模型变了：顺手发一个窗口事件，它再读一次目录。
    const 窗 = typeof window === 'undefined' ? null : window;
    const 更新目录 = () => { for (const listener of listeners) listener(); };
    const notify = () => 窗 ? 窗.dispatchEvent(new Event('blueprint-models-changed')) : 更新目录();
    // 面板里「去接上」（还没接上的 GLM、Kimi、MiniMax）：打开 dsh 自己的模型设置（canvas 不认得 ctx，发事件过来）。
    const 开设置 = () => { try { settings.open(); } catch (error) { console.log(`Blueprint: ⚠️ 模型设置没打开 —— ${error?.message || error}`); } };
    ctx.inject(['remote'], scope => scope.effect(() => {
        remoteScope = scope;
        const disposers = [
            ...['llm/adapters-updated', 'llm/models-updated', 'settings/document-updated', 'credentials/record-updated', 'credentials/reference-updated']
                .map(name => scope.remote.$on(name, notify)),
            scope.on('connection/reset', notify),
        ];
        窗?.addEventListener('blueprint-open-model-settings', 开设置);
        窗?.addEventListener('blueprint-models-changed', 更新目录);
        notify();
        return () => { remoteScope = undefined; 窗?.removeEventListener('blueprint-open-model-settings', 开设置);
            窗?.removeEventListener('blueprint-models-changed', 更新目录); for (const off of disposers) off(); };
    }));
    const settings = {
        read() {
            const models = remoteScope?.get('remote.models');
            if (typeof models?.catalog === 'function') return models.catalog();
            const session = remoteScope?.get('remote.session');
            if (typeof session?.modelCatalog === 'function') return session.modelCatalog();
            return Promise.reject(new Error(译('dsh 模型服务尚未就绪，请稍后重试。')));
        },
        subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
        open() {
            const owner = ctx.slots.entries('sidebar.settings').find(entry => (entry.options.priority ?? 0) === 0);
            if (!ctx.slots.entries('settings.section').some(entry => entry.options.id === 'models') || !owner?.store?.create) {
                throw new Error(译('dsh 模型设置尚未就绪，请稍后重试。'));
            }
            // 原生设置声明的 create() 返回共享 shellInstance；不新建窗口或设置状态。
            owner.store.create().actions.openSection('models');
        },
    };
    return settings;
}

// 只把 dsh 的档位元数据呈现为表单选项；不推断档位、不映射项目强度。
function mountBlueprintProjectReasoning(select, { hint } = {}) {
    let model = null, busy = false;
    const efforts = () => model?.reasoning?.efforts || [];
    const defaultEffort = () => efforts().find(level => level.id === model?.reasoning?.defaultEffort);
    function paint(previous = '') {
        const levels = efforts(), fallback = defaultEffort();
        const option = (value, label, description) => {
            const node = select.ownerDocument.createElement('option');
            node.value = value; node.textContent = label;
            if (description) node.title = description;
            return node;
        };
        select.replaceChildren(option('', !model ? 译('请选择模型') : fallback ? 译('模型默认') + ' · ' + (fallback.name || fallback.id) : 译('模型默认'), fallback?.description),
            ...levels.map(level => option(level.id, level.name || level.id, level.description)));
        select.value = levels.some(level => level.id === previous) ? previous : '';
        select.disabled = busy || !levels.length;
        if (hint) hint.textContent = model && !levels.length ? 译('此模型未提供可选的思考档位，使用模型默认。') : '';
    }
    paint();
    return {
        setModel(value) {
            const same = model && value && model.provider === value.provider && model.model === value.model;
            const previous = same ? select.value : 'high';
            model = value || null; paint(previous);
        },
        value() { return efforts().find(level => level.id === select.value)?.id ?? defaultEffort()?.id; },
        setBusy(value) { busy = value; select.disabled = busy || !efforts().length; },
    };
}
