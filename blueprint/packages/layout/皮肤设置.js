const blueprintDefaultSkin = { id: 'graphite' };
const blueprintSkinListeners = new Set();
let blueprintAppearance = readBlueprintSkins(null);
let blueprintSkinProperties = [];
let blueprintAppliedPalette = '';
let blueprintNativeTheme = null;
let blueprintThemeFromSkin = false;
const isMinimalSkin = id => id === blueprintMinimalSkin.id || id === blueprintMinimalSkin.nightId;
function applyBlueprintAppearance(next) {
    const previous = blueprintAppearance.selected;
    const minimal = isMinimalSkin(next.selected);
    const paletteId = next.selected === blueprintMinimalSkin.nightId ? blueprintNightSkin.id : next.selected;
    const softNight = next.selected === blueprintSoftNightSkin.id;
    const soft = next.selected === blueprintSoftSkin.id || softNight;
    const softSkinChanged = (previous === blueprintSoftSkin.id || previous === blueprintSoftNightSkin.id) !== soft;
    blueprintAppearance = next;
    document.documentElement.toggleAttribute('data-blueprint-soft-workbench', soft);
    document.documentElement.toggleAttribute('data-blueprint-soft-night', softNight);
    document.documentElement.toggleAttribute('data-blueprint-night-monitor', paletteId === blueprintNightSkin.id || softNight);
    document.documentElement.toggleAttribute('data-blueprint-minimal', minimal);
    const palettes = [blueprintSoftSkin, blueprintSoftNightSkin, blueprintNightSkin, ...next.skins];
    const skin = palettes.find(entry => entry.id === paletteId);
    const palette = skin ? JSON.stringify(skin) : '';
    if (palette !== blueprintAppliedPalette) {
        const rootStyle = document.documentElement.style;
        const tokens = skin ? Object.entries(blueprintSkinTokens(skin)) : [];
        const properties = tokens.map(([property]) => property);
        for (const property of blueprintSkinProperties) {
            if (!properties.includes(property)) rootStyle.removeProperty(property);
        }
        for (const [property, value] of tokens) rootStyle.setProperty(property, value);
        blueprintSkinProperties = properties;
        blueprintAppliedPalette = palette;
    }
    if (softSkinChanged) window.dispatchEvent(new Event('blueprint-soft-workbench'));
    if (minimal !== isMinimalSkin(previous)) window.dispatchEvent(new Event('blueprint-minimal'));
    for (const listener of blueprintSkinListeners) listener();
}
function saveBlueprintAppearance(next) {
    const appearance = blueprintNativeTheme ? { ...next, themeLinked: true } : next;
    localStorage.setItem(blueprintSkinKey, JSON.stringify(appearance));
    applyBlueprintAppearance(appearance);
}
function isBlueprintDayNightSkin(id) {
    return id === blueprintDefaultSkin.id || id === blueprintNightSkin.id;
}
function blueprintSkinPair(selected) {
    if (isBlueprintDayNightSkin(selected)) return [blueprintDefaultSkin.id, blueprintNightSkin.id];
    if (isMinimalSkin(selected)) return [blueprintMinimalSkin.id, blueprintMinimalSkin.nightId];
    if ([blueprintSoftSkin.id, blueprintSoftNightSkin.id].includes(selected)) {
        return [blueprintSoftSkin.id, blueprintSoftNightSkin.id];
    }
    return null;
}
function selectBlueprintSkin(selected, skins = blueprintAppearance.skins) {
    const pair = blueprintSkinPair(selected);
    if (pair && blueprintNativeTheme) {
        selected = pair[blueprintNativeTheme.getTheme().active.colorScheme === 'dark' ? 1 : 0];
    }
    saveBlueprintAppearance({ selected, skins });
}
function syncBlueprintSkinTheme(selected) {
    if (!blueprintNativeTheme) return;
    blueprintThemeFromSkin = true;
    try { blueprintNativeTheme.setTheme(selected === blueprintNightSkin.id ? 'dark' : 'light'); }
    finally { blueprintThemeFromSkin = false; }
}
function syncBlueprintNativeAppearance(snapshot, stored) {
    const pair = blueprintSkinPair(blueprintAppearance.selected) || blueprintSkinPair(blueprintDefaultSkin.id);
    const selected = pair[snapshot.active.colorScheme === 'dark' ? 1 : 0];
    const next = { selected, skins: blueprintAppearance.skins, themeLinked: true };
    if (blueprintAppearance.selected === selected && blueprintAppearance.themeLinked &&
        (stored === undefined || stored === JSON.stringify(next))) return;
    try { saveBlueprintAppearance(next); }
    catch { applyBlueprintAppearance(next); }
}
function subscribeBlueprintSkin(listener) {
    blueprintSkinListeners.add(listener);
    return () => blueprintSkinListeners.delete(listener);
}
function renderBlueprintSkinPreview(skin) {
    return h('span', {
        className: 'bp-skin-preview',
        'data-soft-workbench': [blueprintSoftSkin, blueprintSoftNightSkin].includes(skin) ? '' : undefined,
        style: skin.colors ? blueprintSkinTokens(skin) : undefined, 'aria-hidden': true,
    },
        h('span', { className: 'bp-skin-preview-bar' }),
        h('span', { className: 'bp-skin-preview-panel' }),
        h('span', { className: 'bp-skin-preview-graph' }, h('i'), h('i')));
}
function BlueprintSkinSection() {
    use界面语言(react);
    const { selected, skins } = react.useSyncExternalStore(subscribeBlueprintSkin, () => blueprintAppearance);
    const [notice, setNotice] = react.useState(null);
    function save(next, select = false) {
        try {
            if (select) selectBlueprintSkin(next.selected, next.skins);
            else saveBlueprintAppearance(next);
            setNotice(null);
        }
        catch { setNotice(() => () => 译('皮肤设置无法保存。')); }
    }
    async function importSkin(event) {
        const input = event.currentTarget;
        const file = input.files?.[0];
        input.value = '';
        if (!file) return;
        if (file.size > blueprintSkinFileLimit) {
            setNotice(() => () => 译('皮肤文件须小于或等于 8 KB。'));
            return;
        }
        try {
            const skin = validateBlueprintSkin(JSON.parse(await file.text()));
            const next = new Map(blueprintAppearance.skins.map(entry => [entry.id, entry]));
            next.set(skin.id, skin);
            save({ selected: blueprintAppearance.selected, skins: [...next.values()] });
        } catch (error) {
            setNotice(() => error.message === 'contrast'
                ? () => 译('配色对比度不足，请检查顶栏、强调色和纸面。')
                : () => 译('无法导入，请检查皮肤 JSON 是否符合第 1 版协议。'));
        }
    }
    return h('section', { className: 'bp-skins' },
        h('h2', null, 译('皮肤')),
        h('p', null, 译('导入按 Blueprint 换肤协议编写的 JSON 文件，再选择要应用的皮肤。')),
        h('label', { className: 'bp-skin-import' },
            译('导入皮肤'),
            h('input', { type: 'file', accept: '.json,application/json', 'aria-label': 译('导入皮肤'), onChange: importSkin })),
        h('a', { className: 'bp-skin-template', download: 'blueprint-skin-template.json',
            href: 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(blueprintSkinExample, null, 2)),
        }, 译('下载皮肤模板')),
        notice ? h('p', { role: 'alert' }, notice()) : null,
        h('fieldset', { className: 'bp-skin-list', 'aria-label': 译('皮肤') },
            [blueprintDefaultSkin, blueprintMinimalSkin, blueprintSoftSkin, ...skins].map(skin => {
                const pair = blueprintSkinPair(skin.id);
                const minimal = skin === blueprintMinimalSkin;
                const soft = skin === blueprintSoftSkin;
                const name = !pair ? skin.name : soft ? 译('人文/柔和') : minimal ? 译('Blueprint 极简') : 译('Blueprint 日/夜');
                return h('div', { className: 'bp-skin-card', key: skin.id },
                    h('label', { className: 'bp-skin-option' },
                        pair ? h('span', { className: 'bp-skin-preview-split', 'data-minimal': minimal ? '' : undefined, 'aria-hidden': true },
                            renderBlueprintSkinPreview(soft ? blueprintSoftSkin : blueprintDefaultSkin),
                            renderBlueprintSkinPreview(soft ? blueprintSoftNightSkin : blueprintNightSkin))
                            : renderBlueprintSkinPreview(skin),
                        h('span', { className: 'bp-skin-copy' },
                            h('input', {
                                type: 'radio', name: 'blueprint-skin', value: skin.id,
                                checked: pair ? pair.includes(selected) : selected === skin.id,
                                'aria-label': name,
                                onChange: () => save({ selected: skin.id, skins: blueprintAppearance.skins }, true),
                            }),
                            h('strong', null, name))),
                    !pair ? h('button', { type: 'button', className: 'bp-skin-remove',
                        'aria-label': 译('移除皮肤 {name}', { name }),
                        onClick: () => save({
                            selected: selected === skin.id ? blueprintDefaultSkin.id : selected,
                            skins: blueprintAppearance.skins.filter(entry => entry.id !== skin.id),
                        }, selected === skin.id),
                    }, 译('移除')) : null);
            })));
}
function 注册皮肤设置(ctx) {
    ctx.effect(() => {
        let saved;
        try { saved = localStorage.getItem(blueprintSkinKey); } catch { /* 使用默认皮肤。 */ }
        applyBlueprintAppearance(readBlueprintSkins(saved));
        const theme = ctx.theme;
        blueprintNativeTheme = theme;
        let previousTheme = theme.getTheme();
        const offTheme = ctx.on('theme/change', snapshot => {
            const changed = snapshot.preference !== previousTheme.preference ||
                snapshot.active.colorScheme !== previousTheme.active.colorScheme;
            previousTheme = snapshot;
            if (changed && !blueprintThemeFromSkin && blueprintSkinPair(blueprintAppearance.selected)) {
                syncBlueprintNativeAppearance(snapshot);
            }
        });
        // 旧皮肤选择迁移一次；随后官方日夜由原生偏好及系统明暗共同决定。
        if (saved && !blueprintAppearance.themeLinked && isBlueprintDayNightSkin(blueprintAppearance.selected)) {
            syncBlueprintSkinTheme(blueprintAppearance.selected);
        }
        if (blueprintSkinPair(blueprintAppearance.selected)) syncBlueprintNativeAppearance(theme.getTheme(), saved ?? undefined);
        else {
            try { saveBlueprintAppearance(blueprintAppearance); } catch { /* 已应用本地皮肤。 */ }
        }
        // 同值点击也须生效，原生 setTheme 对相同偏好不会发 change。
        let current, original, decorated;
        const restore = () => { if (current && current.component === decorated) current.component = original; };
        const shadeAppearance = () => {
            const native = ctx.slots.entries('settings.general.item').find(entry => entry.options.id === 'appearance');
            if (native === current && native?.component === decorated) return;
            restore();
            current = native;
            if (!native) return;
            original = native.component;
            const NativeAppearance = original;
            decorated = function BlueprintNativeAppearance(props) {
                return h(NativeAppearance, { ...props, setTheme(preference) {
                    props.setTheme(preference);
                    syncBlueprintNativeAppearance(theme.getTheme());
                } });
            };
            native.component = decorated;
        };
        const offAppearance = ctx.slots.subscribe('settings.general.item', shadeAppearance);
        shadeAppearance();
        const sync = event => {
            if (event.storageArea === localStorage && (event.key === blueprintSkinKey || event.key === null)) {
                applyBlueprintAppearance(readBlueprintSkins(event.newValue));
                if (event.newValue === null || blueprintSkinPair(blueprintAppearance.selected)) syncBlueprintNativeAppearance(theme.getTheme());
            }
        };
        window.addEventListener('storage', sync);
        return () => {
            offTheme();
            offAppearance();
            restore();
            if (blueprintNativeTheme === theme) blueprintNativeTheme = null;
            window.removeEventListener('storage', sync);
            applyBlueprintAppearance(readBlueprintSkins(null));
        };
    });
    ctx.slots.inject('settings.section', () => ctx.slots.register({
        name: 'settings.section', id: 'blueprint-skin', order: 5, label: () => 译('皮肤'),
    }, BlueprintSkinSection));
}
