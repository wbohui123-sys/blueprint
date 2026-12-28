export const blueprintSkinKey = 'blueprint.appearance.v1';
export const blueprintSoftSkin = {
    version: 1, id: 'soft-workbench', name: '人文/柔和',
    colors: { header: '#FBFBFA', canvas: '#F7F7F6', surface: '#FFFFFF', accent: '#A3452E' },
};
export const blueprintSoftNightSkin = {
    version: 1, id: 'soft-workbench-night', name: '人文/柔和·夜',
    colors: { header: '#202020', canvas: '#191919', surface: '#222222', accent: '#DADADA' },
};
export const blueprintNightSkin = {
    version: 1, id: 'night-monitor', name: 'Blueprint 夜间',
    colors: { header: '#000000', canvas: '#0B0B0B', surface: '#282828', accent: '#DADADA' },
};
export const blueprintMinimalSkin = { id: 'blueprint-minimal', nightId: 'blueprint-minimal-night' };
const blueprintBuiltinSkinIds = ['graphite', blueprintNightSkin.id, blueprintMinimalSkin.id, blueprintMinimalSkin.nightId, blueprintSoftSkin.id, blueprintSoftNightSkin.id];
const blueprintRetiredSkinIds = ['editorial-paper', 'engineering-blueprint', 'cinema-night', 'character-studio', 'corporate-organization'];
export const blueprintSkinFileLimit = 8192;
export const blueprintSkinExample = {
    version: 1, id: 'my-blueprint-skin', name: 'My Blueprint Skin',
    colors: { header: '#243447', canvas: '#F6F9FC', surface: '#FAFCFF', accent: '#285784' },
};
const blueprintSkinFields = ['header', 'canvas', 'surface', 'accent'];

function skinLuminance(hex) {
    const channels = hex.slice(1).match(/../g).map(channel => {
        const s = parseInt(channel, 16) / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
function skinContrast(a, b) {
    return (skinLuminance(a) + 0.05) / (skinLuminance(b) + 0.05);
}
export function validateBlueprintSkin(value) {
    if (!value || value.version !== 1) throw new Error('version');
    const { id, name, colors } = value;
    if (Object.keys(value).length !== 4 || typeof id !== 'string' || blueprintBuiltinSkinIds.includes(id) || blueprintRetiredSkinIds.includes(id) ||
        !/^[a-z][a-z0-9-]{1,47}$/.test(id) || typeof name !== 'string' || !name.trim() ||
        name.trim().length > 48 || !colors || Object.keys(colors).length !== blueprintSkinFields.length) {
        throw new Error('format');
    }
    const palette = {};
    for (const field of blueprintSkinFields) {
        if (typeof colors[field] !== 'string' || !/^#[0-9a-f]{6}$/i.test(colors[field])) throw new Error('format');
        palette[field] = colors[field].toUpperCase();
    }
    if (skinContrast('#C0C7D0', palette.header) < 4.5 ||
        skinContrast('#FFFFFF', palette.accent) < 4.5 ||
        [palette.canvas, palette.surface].some(color => skinContrast(color, '#68717B') < 4.5)) {
        throw new Error('contrast');
    }
    return { version: 1, id, name: name.trim(), colors: palette };
}
export function blueprintSkinTokens({ id, colors: { header, canvas, surface, accent } }) {
    const tint = (strength, base = surface) => `color-mix(in srgb, ${accent} ${strength}%, ${base})`;
    const soft = id === blueprintSoftSkin.id;
    const tokens = {
        '--skin-top': header,
        '--skin-top-hover': `color-mix(in srgb, ${header} 90%, white)`,
        '--skin-top-line': `color-mix(in srgb, ${header} 82%, white)`,
        '--skin-canvas': canvas, '--skin-surface': surface, '--skin-workspace': canvas,
        '--skin-soft': tint(4), '--skin-hover': tint(7), '--skin-selected': tint(11),
        '--skin-line': tint(15), '--skin-control': tint(34),
        '--skin-grid': tint(10, canvas), '--skin-wire': tint(60, canvas),
        '--skin-focus': accent, '--skin-action': accent,
        '--skin-action-hover': `color-mix(in srgb, ${accent} 85%, black)`,
    };
    if (soft) {
        Object.assign(tokens, {
            '--skin-ink': '#252524', '--skin-secondary': '#626260',
            '--skin-muted': '#6C6C68', '--skin-disabled': '#A0A09B',
            '--skin-reading': '#FFFFFF', '--skin-inset': '#F7F7F6',
            '--skin-nav': '#F7F7F6', '--skin-panel': '#F6F6F5', '--skin-raised': '#FFFFFF',
            '--skin-soft': '#F3F3F2', '--skin-hover': '#EEEEEC', '--skin-selected': '#E5E5E3',
            '--skin-line': '#E3E3E0', '--skin-control': '#C8C8C3',
            '--skin-top-hover': '#F0F0EE', '--skin-top-line': '#E3E3E0',
            '--skin-grid': 'transparent', '--skin-grid-minor': 'transparent', '--skin-wire': '#B7B7B2',
            '--skin-focus': '#777773', '--skin-link': '#484846',
            '--skin-spine': '#EFEFEC', '--skin-spine-ink': '#60605C',
        });
    }
    if (id === blueprintSoftNightSkin.id) {
        Object.assign(tokens, {
            '--skin-ink': '#E8E8E8', '--skin-secondary': '#B1B1B1',
            '--skin-muted': '#A5A5A5', '--skin-disabled': '#777777',
            '--skin-reading': '#1C1C1C', '--skin-inset': '#242424',
            '--skin-nav': '#202020', '--skin-panel': '#252525', '--skin-raised': '#2B2B2B',
            '--skin-soft': '#292929', '--skin-hover': '#303030', '--skin-selected': '#3B3B3B',
            '--skin-line': '#343434', '--skin-control': '#555555',
            '--skin-top-hover': '#2B2B2B', '--skin-top-line': '#343434',
            '--skin-grid': 'transparent', '--skin-grid-minor': 'transparent', '--skin-wire': '#656565',
            '--skin-focus': '#A0A0A0', '--skin-link': '#C8C8C8',
            '--skin-spine': '#292929', '--skin-spine-ink': '#D8D8D8',
            '--skin-primary': '#DADADA', '--skin-primary-hover': '#F0F0F0', '--skin-on-primary': '#202020',
            '--skin-action-hover': '#F0F0F0',
            '--skin-scheme': 'dark',
        });
        // 状态轨沿用 Blueprint 原色，深色底上的辅助文字使用对应浅色。
        const states = {
            run: ['#14A177', '#20342D', '#3D6655', '#A5D7C4'],
            done: ['#62B294', '#24342D', '#426752', '#B1D6C4'],
            wait: ['#E9A100', '#38301E', '#776337', '#E8CE91'],
            idle: ['#B4B4B4', '#292929', '#555555', '#C0C0C0'],
            ask: ['#F2601C', '#3A2A21', '#88573B', '#F8C6A5'],
            stop: ['#D64535', '#392525', '#89514C', '#F3B6AF'],
            dead: ['#424242', '#222222', '#555555', '#C2C2C2'],
        };
        for (const [state, values] of Object.entries(states)) {
            ['rail', 'paper', 'line', 'ink'].forEach((part, index) => {
                tokens[`--skin-st-${state}-${part}`] = values[index];
            });
        }
    }
    if (id === blueprintNightSkin.id) {
        Object.assign(tokens, {
            '--skin-ink': '#ECECEC', '--skin-secondary': '#C9C9C9',
            '--skin-muted': '#B5B5B5', '--skin-disabled': '#7A7A7A',
            '--skin-reading': '#1B1B1B', '--skin-inset': '#101010',
            '--skin-nav': '#151515', '--skin-panel': '#303030', '--skin-raised': '#3A3A3A',
            '--skin-soft': '#252525', '--skin-hover': '#404040', '--skin-selected': '#494949',
            '--skin-line': '#414141', '--skin-control': '#777777',
            '--skin-grid': '#1B1B1B', '--skin-grid-minor': 'transparent', '--skin-wire': '#909090',
            '--skin-focus': '#D6D6D6', '--skin-link': '#DADADA',
            '--skin-spine': '#484848', '--skin-spine-ink': '#E6E6E6',
        });
        const states = {
            run: ['#6FCDAE', '#213D36', '#4C937B', '#A0E3CB'],
            done: ['#79A995', '#293C35', '#4B6F5E', '#B1D6C4'],
            wait: ['#D1B66F', '#3D3627', '#9A844E', '#E4CD94'],
            idle: ['#8B8B8B', '#292929', '#535353', '#BEBEBE'],
            ask: ['#F1AD72', '#443328', '#BC875D', '#FFD0A4'],
            stop: ['#E58E86', '#402E32', '#AE706C', '#FFBBB5'],
            dead: ['#757575', '#212121', '#4C4C4C', '#BCBCBC'],
        };
        for (const [state, values] of Object.entries(states)) {
            ['rail', 'paper', 'line', 'ink'].forEach((part, index) => {
                tokens[`--skin-st-${state}-${part}`] = values[index];
            });
        }
    }
    return tokens;
}
export function readBlueprintSkins(raw) {
    try {
        const { selected, skins, themeLinked } = JSON.parse(raw);
        const library = new Map();
        for (const entry of skins) {
            try {
                const skin = validateBlueprintSkin(entry);
                library.set(skin.id, skin);
            } catch { /* 跳过无效条目。 */ }
        }
        return {
            selected: (blueprintBuiltinSkinIds.includes(selected) || library.has(selected)) ? selected : 'graphite',
            skins: [...library.values()],
            ...(themeLinked === true || blueprintRetiredSkinIds.includes(selected) ? { themeLinked: true } : {}),
        };
    } catch {
        return { selected: 'graphite', skins: [] };
    }
}
