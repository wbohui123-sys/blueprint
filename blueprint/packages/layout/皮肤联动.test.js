import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const protocol = readFileSync(new URL('./皮肤协议.js', import.meta.url), 'utf8').replace(/^export /gm, '');
const settings = readFileSync(new URL('./皮肤设置.js', import.meta.url), 'utf8');
const skinKey = 'blueprint.appearance.v1';
const stored = (selected, extra = {}) => JSON.stringify({ selected, skins: [], ...extra });

function fixture({ saved = null, preference = 'system', darkSystem = false, appearanceRegistered = true, failRead = false, failWrite = false } = {}) {
    const storage = new Map(saved === null ? [] : [[skinKey, saved]]);
    const styles = new Map(), attributes = new Set(), windowListeners = new Map();
    const themeListeners = new Set(), slotListeners = new Map(), cleanups = [], themeWrites = [];
    const NativeAppearance = () => null;
    const appearanceEntry = { options: { id: 'appearance', priority: 0 }, component: NativeAppearance };
    const slotEntries = new Map([['settings.general.item', appearanceRegistered ? [appearanceEntry] : []]]);
    let snapshot;
    const refreshSnapshot = () => {
        const scheme = preference === 'system' ? darkSystem ? 'dark' : 'light' : preference;
        snapshot = { preference, active: { id: scheme, colorScheme: scheme, tokens: {} }, revision: (snapshot?.revision ?? -1) + 1 };
    };
    const publishTheme = () => { refreshSnapshot(); for (const listener of [...themeListeners]) listener(snapshot); };
    refreshSnapshot();
    const localStorage = {
        getItem(key) {
            if (failRead) throw new Error('Local storage blocked');
            return storage.get(key) ?? null;
        },
        setItem(key, value) {
            if (failWrite) throw new Error('Local storage blocked');
            storage.set(key, value);
        },
        removeItem: key => storage.delete(key),
    };
    const theme = {
        getTheme: () => snapshot,
        setTheme(value) {
            themeWrites.push(value);
            if (preference === value) return;
            preference = value;
            publishTheme();
        },
    };
    const window = {
        addEventListener(name, listener) {
            if (!windowListeners.has(name)) windowListeners.set(name, new Set());
            windowListeners.get(name).add(listener);
        },
        removeEventListener(name, listener) { windowListeners.get(name)?.delete(listener); },
        dispatchEvent(event) { for (const listener of [...windowListeners.get(event.type) ?? []]) listener(event); },
    };
    const ctx = {
        theme,
        effect(effect) { const cleanup = effect(); if (typeof cleanup === 'function') cleanups.push(cleanup); },
        on(name, listener) {
            assert.equal(name, 'theme/change');
            themeListeners.add(listener);
            const off = () => themeListeners.delete(listener);
            cleanups.push(off);
            return off;
        },
        slots: {
            entries: name => slotEntries.get(name) ?? [],
            subscribe(name, listener) {
                if (!slotListeners.has(name)) slotListeners.set(name, new Set());
                slotListeners.get(name).add(listener);
                return () => slotListeners.get(name)?.delete(listener);
            },
            inject(_name, register) { register(); },
            register(options, component) {
                const entry = { options, component };
                if (!slotEntries.has(options.name)) slotEntries.set(options.name, []);
                slotEntries.get(options.name).push(entry);
                return () => slotEntries.set(options.name, slotEntries.get(options.name).filter(value => value !== entry));
            },
        },
    };
    const sandbox = vm.createContext({
        console, window, localStorage, Event,
        document: { documentElement: {
            toggleAttribute(name, enabled) { enabled ? attributes.add(name) : attributes.delete(name); },
            style: {
                setProperty: (name, value) => styles.set(name, value),
                removeProperty: name => styles.delete(name),
                getPropertyValue: name => styles.get(name) ?? '',
            },
        } },
        h: (type, props, ...children) => ({ type, props, children }),
        react: {
            useSyncExternalStore(_subscribe, getSnapshot) { return getSnapshot(); },
            useState(value) { return [value, () => {}]; },
        },
        use界面语言() {}, 译: value => value,
    });
    vm.runInContext(protocol + '\n' + settings + `
        this.api = {
            register: 注册皮肤设置,
            choose: (...args) => selectBlueprintSkin(...args),
            read: readBlueprintSkins,
            validate: validateBlueprintSkin,
            get appearance() { return blueprintAppearance; },
            get example() { return blueprintSkinExample; },
        };
    `, sandbox);
    sandbox.api.register(ctx);
    return {
        api: sandbox.api, theme, styles, attributes, themeWrites,
        get saved() { return JSON.parse(storage.get(skinKey)); },
        get preference() { return preference; },
        get selected() { return sandbox.api.appearance.selected; },
        skinOptions() {
            const section = slotEntries.get('settings.section').find(entry => entry.options.id === 'blueprint-skin');
            const radios = element => !element ? []
                : element.type === 'input' && element.props.type === 'radio' ? [element.props.value]
                    : (element.children || []).flat(Infinity).flatMap(radios);
            return radios(section.component());
        },
        setSystemDark(value) { darkSystem = value; if (preference === 'system') publishTheme(); },
        changeFonts() { publishTheme(); },
        changeTokenOverrides() { publishTheme(); },
        clickAppearance(value) {
            const element = appearanceEntry.component({ setTheme: next => theme.setTheme(next), t: text => text, useStore() {} });
            assert.equal(typeof element?.props?.setTheme, 'function');
            element.props.setTheme(value);
        },
        registerAppearance() {
            slotEntries.set('settings.general.item', [appearanceEntry]);
            for (const listener of [...slotListeners.get('settings.general.item') ?? []]) listener();
        },
        dispose() { for (const cleanup of cleanups.reverse()) cleanup(); },
        get originalAppearanceRestored() { return appearanceEntry.component === NativeAppearance; },
        get listenerCount() {
            return themeListeners.size + [...slotListeners.values(), ...windowListeners.values()].reduce((sum, listeners) => sum + listeners.size, 0);
        },
    };
}

test('旧版本明确选择的夜间皮肤迁移到原生深色偏好，并持久化联动标记', () => {
    const f = fixture({ saved: stored('night-monitor'), preference: 'light' });
    assert.equal(f.selected, 'night-monitor');
    assert.equal(f.preference, 'dark');
    assert.ok(f.themeWrites.includes('dark'));
    assert.equal(f.saved.themeLinked, true);
    assert.equal(f.api.read(JSON.stringify(f.saved)).themeLinked, true);
    f.dispose();
});

test('首次安装遵循原生跟随系统，系统明暗变化不会把偏好改成固定深浅色', () => {
    const f = fixture({ darkSystem: true });
    assert.equal(f.selected, 'night-monitor');
    assert.equal(f.preference, 'system');
    f.setSystemDark(false);
    assert.equal(f.selected, 'graphite');
    f.setSystemDark(true);
    assert.equal(f.selected, 'night-monitor');
    assert.equal(f.preference, 'system');
    assert.deepEqual(f.themeWrites, []);
    assert.equal(f.saved.themeLinked, true);
    f.dispose();
});

test('已联动的跟随系统选择刷新后仍使用原生偏好，忽略上次解析出的夜间皮肤', () => {
    const f = fixture({ saved: stored('night-monitor', { themeLinked: true }), preference: 'system', darkSystem: false });
    assert.equal(f.selected, 'graphite');
    assert.equal(f.preference, 'system');
    assert.deepEqual(f.themeWrites, []);
    f.dispose();
});

test('选择官方皮肤家族沿用当前外观，只有原生外观入口切换日夜', () => {
    const f = fixture({ saved: stored('graphite', { themeLinked: true }), preference: 'light' });
    f.api.choose('night-monitor');
    assert.equal(f.selected, 'graphite');
    assert.equal(f.preference, 'light');
    assert.deepEqual(f.themeWrites, []);
    f.clickAppearance('dark');
    assert.equal(f.selected, 'night-monitor');
    assert.equal(f.preference, 'dark');
    f.api.choose('graphite');
    assert.equal(f.selected, 'night-monitor');
    assert.equal(f.preference, 'dark');
    assert.deepEqual(f.themeWrites, ['dark']);
    f.clickAppearance('light');
    assert.equal(f.selected, 'graphite');
    assert.equal(f.styles.size, 0);
    f.dispose();
});

test('选择自定义或人文皮肤保留原生固定深色及跟随系统偏好', () => {
    for (const preference of ['dark', 'system']) {
        const f = fixture({ preference, darkSystem: true });
        const skin = JSON.parse(JSON.stringify(f.api.example));
        for (const selected of ['soft-workbench', skin.id]) {
            f.api.choose(selected, [skin]);
            assert.equal(f.selected, selected === 'soft-workbench' ? 'soft-workbench-night' : selected);
            assert.equal(f.preference, preference);
        }
        assert.deepEqual(f.themeWrites, []);
        f.dispose();
    }
});

test('从其他皮肤返回官方家族后继续跟随系统，选择家族不会锁定当前明暗', () => {
    const f = fixture({ darkSystem: true });
    f.api.choose('soft-workbench');
    assert.equal(f.selected, 'soft-workbench-night');
    assert.equal(f.preference, 'system');
    f.setSystemDark(false);
    assert.equal(f.selected, 'soft-workbench');
    f.api.choose('night-monitor');
    assert.equal(f.selected, 'graphite');
    assert.equal(f.preference, 'system');
    f.setSystemDark(true);
    assert.equal(f.selected, 'night-monitor');
    f.api.choose('graphite');
    assert.equal(f.selected, 'night-monitor');
    assert.equal(f.preference, 'system');
    f.clickAppearance('system');
    assert.equal(f.selected, 'night-monitor');
    assert.equal(f.preference, 'system');
    f.setSystemDark(false);
    assert.equal(f.selected, 'graphite');
    assert.deepEqual(f.themeWrites, ['system']);
    assert.equal(f.styles.size, 0);
    f.dispose();
});

test('自定义皮肤在原生浅色偏好下，再点同值浅色也会切回官方日间', () => {
    const f = fixture({ saved: stored('graphite', { themeLinked: true }), preference: 'light' });
    const skin = JSON.parse(JSON.stringify(f.api.example));
    f.api.choose(skin.id, [skin]);
    assert.equal(f.selected, skin.id);
    assert.equal(f.preference, 'light');
    f.clickAppearance('light');
    assert.equal(f.selected, 'graphite');
    assert.equal(f.styles.size, 0);
    assert.equal(f.api.appearance.skins.length, 1);
    f.dispose();
});

test('自定义与人文皮肤启动后，字体和令牌事件都保留当前皮肤', () => {
    const soft = fixture({ saved: stored('soft-workbench'), preference: 'dark' });
    soft.changeFonts(); soft.changeTokenOverrides();
    assert.equal(soft.selected, 'soft-workbench-night');
    soft.dispose();
    const bootstrap = fixture({ preference: 'light' });
    const skin = JSON.parse(JSON.stringify(bootstrap.api.example));
    bootstrap.dispose();
    const f = fixture({ saved: stored(skin.id, { skins: [skin] }), preference: 'light' });
    f.changeFonts(); f.changeTokenOverrides();
    assert.equal(f.selected, skin.id);
    assert.equal(f.styles.get('--skin-surface'), skin.colors.surface);
    f.dispose();
});

test('卸载恢复原生外观组件、移除监听并清理夜间样式', () => {
    const f = fixture({ saved: stored('night-monitor', { themeLinked: true }), preference: 'dark' });
    assert.equal(f.originalAppearanceRestored, false);
    assert.ok(f.listenerCount > 0);
    assert.ok(f.styles.size > 0);
    f.dispose();
    assert.equal(f.originalAppearanceRestored, true);
    assert.equal(f.listenerCount, 0);
    assert.equal(f.styles.size, 0);
    assert.equal(f.attributes.has('data-blueprint-night-monitor'), false);
});

test('原生外观 slot 晚注册后也能处理同值点击，卸载时恢复原组件', () => {
    const f = fixture({ preference: 'light', appearanceRegistered: false });
    const skin = JSON.parse(JSON.stringify(f.api.example));
    f.api.choose(skin.id, [skin]);
    assert.equal(f.originalAppearanceRestored, true);
    f.registerAppearance();
    assert.equal(f.originalAppearanceRestored, false);
    f.clickAppearance('light');
    assert.equal(f.selected, 'graphite');
    f.dispose();
    assert.equal(f.originalAppearanceRestored, true);
    assert.equal(f.listenerCount, 0);
});

test('本地缓存被禁用时仍能跟随原生外观切换，写失败不破坏当前样式', () => {
    const f = fixture({ preference: 'system', darkSystem: true, failRead: true, failWrite: true });
    assert.equal(f.selected, 'night-monitor');
    assert.equal(f.preference, 'system');
    f.setSystemDark(false);
    assert.equal(f.selected, 'graphite');
    f.clickAppearance('dark');
    assert.equal(f.selected, 'night-monitor');
    assert.equal(f.attributes.has('data-blueprint-night-monitor'), true);
    f.dispose();
    assert.equal(f.listenerCount, 0);
});

test('AI 娘及旧企业皮肤退役后，保留原生外观和已导入皮肤', () => {
    for (const id of ['character-studio', 'corporate-organization']) {
        for (const preference of ['light', 'dark', 'system']) {
            const f = fixture({ saved: stored(id), preference, darkSystem: true });
            const selected = preference === 'light' ? 'graphite' : 'night-monitor';
            assert.equal(f.selected, selected);
            assert.equal(f.saved.selected, selected);
            assert.equal(f.saved.themeLinked, true);
            assert.ok(!f.skinOptions().includes(id));
            assert.throws(() => f.api.validate({ ...f.api.example, id }), /format/);
            assert.equal(f.preference, preference);
            assert.deepEqual(f.themeWrites, []);
            f.dispose();
        }
    }
    const sample = fixture();
    const skin = JSON.parse(JSON.stringify(sample.api.example));
    sample.dispose();
    const f = fixture({ saved: stored('character-studio', { skins: [skin] }), preference: 'dark' });
    assert.deepEqual(f.skinOptions(), ['graphite', 'blueprint-minimal', 'soft-workbench', skin.id]);
    assert.equal(f.saved.skins[0].id, skin.id);
    f.dispose();
});

test('旧企业皮肤迁移写入失败时，界面仍跟随明暗偏好', () => {
    const f = fixture({ saved: stored('corporate-organization'), preference: 'system', darkSystem: true, failWrite: true });
    assert.equal(f.selected, 'night-monitor');
    f.setSystemDark(false);
    assert.equal(f.selected, 'graphite');
    assert.deepEqual(f.themeWrites, []);
    f.dispose();
});

test('人文柔和合并为一个选项，固定明暗和系统变化都保留人文家族', () => {
    const f = fixture({ saved: stored('soft-workbench-night'), preference: 'system', darkSystem: false });
    assert.equal(f.selected, 'soft-workbench');
    assert.equal(f.skinOptions().filter(id => id === 'soft-workbench').length, 1);
    assert.ok(!f.skinOptions().includes('soft-workbench-night'));
    f.setSystemDark(true);
    assert.equal(f.selected, 'soft-workbench-night');
    assert.ok(f.attributes.has('data-blueprint-soft-night'));
    assert.equal(f.styles.get('--skin-canvas'), '#191919');
    assert.equal(f.styles.get('--skin-reading'), '#1C1C1C');
    assert.equal(f.styles.get('--skin-raised'), '#2B2B2B');
    assert.equal(f.styles.get('--skin-st-run-rail'), '#14A177');
    assert.equal(f.saved.selected, 'soft-workbench-night');
    f.changeFonts();
    assert.equal(f.selected, 'soft-workbench-night');
    f.clickAppearance('light');
    assert.equal(f.selected, 'soft-workbench');
    assert.ok(!f.attributes.has('data-blueprint-soft-night'));
    assert.ok(!f.attributes.has('data-blueprint-night-monitor'));
    assert.equal(f.styles.get('--skin-canvas'), '#F7F7F6');
    assert.equal(f.styles.get('--skin-reading'), '#FFFFFF');
    assert.equal(f.styles.get('--skin-panel'), '#F6F6F5');
    assert.ok(!f.styles.has('--skin-st-run-rail'));
    assert.ok(!f.styles.has('--skin-primary'));
    f.setSystemDark(true);
    assert.equal(f.selected, 'soft-workbench');
    f.clickAppearance('dark');
    assert.equal(f.selected, 'soft-workbench-night');
    f.clickAppearance('system');
    f.setSystemDark(false);
    assert.equal(f.selected, 'soft-workbench');
    f.api.choose('graphite');
    assert.equal(f.selected, 'graphite');
    assert.equal(f.styles.size, 0);
    f.setSystemDark(true);
    assert.equal(f.selected, 'night-monitor');
    f.api.choose('soft-workbench');
    assert.equal(f.selected, 'soft-workbench-night');
    assert.equal(f.preference, 'system');
    f.dispose();
});

test('人文日夜刷新按当前原生外观恢复，兼容旧的独立日夜选择', () => {
    for (const saved of ['soft-workbench', 'soft-workbench-night']) {
        for (const preference of ['light', 'dark']) {
            const f = fixture({ saved: stored(saved), preference });
            assert.equal(f.selected, preference === 'dark' ? 'soft-workbench-night' : 'soft-workbench');
            assert.equal(f.preference, preference);
            assert.deepEqual(f.themeWrites, []);
            assert.equal(f.saved.themeLinked, true);
            f.dispose();
        }
    }
});

test('皮肤按 Blueprint、极简、人文排列，导入皮肤接在内置皮肤后', () => {
    const f = fixture();
    const builtin = ['graphite', 'blueprint-minimal', 'soft-workbench'];
    assert.deepEqual(f.skinOptions(), builtin);
    const skin = JSON.parse(JSON.stringify(f.api.example));
    f.api.choose(skin.id, [skin]);
    assert.deepEqual(f.skinOptions(), [...builtin, skin.id]);
    f.dispose();
});

test('淘汰的三个内置皮肤回退到 Blueprint 并沿用日夜偏好', () => {
    for (const retired of ['editorial-paper', 'engineering-blueprint', 'cinema-night']) {
        const f = fixture({ saved: stored(retired, { themeLinked: true }), preference: 'system', darkSystem: true });
        assert.equal(f.selected, 'night-monitor');
        assert.equal(f.preference, 'system');
        assert.ok(!f.skinOptions().includes(retired));
        assert.throws(() => f.api.validate({ ...f.api.example, id: retired }), /format/);
        f.setSystemDark(false);
        assert.equal(f.selected, 'graphite');
        assert.deepEqual(f.themeWrites, []);
        f.dispose();
    }
});

test('极简仅切换图纸，明暗、刷新和切回经典都沿用原生偏好', () => {
    const f = fixture(), classic = fixture();
    f.api.choose('blueprint-minimal');
    for (const dark of [false, true, false]) {
        f.setSystemDark(dark);
        classic.setSystemDark(dark);
        assert.equal(f.saved.selected, dark ? 'blueprint-minimal-night' : 'blueprint-minimal');
        assert.deepEqual(f.styles, classic.styles);
        assert.deepEqual(f.attributes, new Set([...classic.attributes, 'data-blueprint-minimal']));
        const restored = fixture({ saved: JSON.stringify(f.saved), darkSystem: dark });
        assert.equal(restored.selected, f.selected);
        assert.deepEqual(restored.attributes, f.attributes);
        assert.throws(() => f.api.validate({ ...f.api.example, id: f.selected }), /format/);
        restored.dispose();
    }
    f.clickAppearance('dark');
    assert.equal(f.selected, 'blueprint-minimal-night');
    f.api.choose('graphite');
    assert.equal(f.selected, 'night-monitor');
    assert.ok(!f.attributes.has('data-blueprint-minimal'));
    classic.dispose();
    f.dispose();
});
