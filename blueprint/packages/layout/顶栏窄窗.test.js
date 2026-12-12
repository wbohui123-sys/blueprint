// 11-22：窄窗口下顶栏挤出右边，点到靠边的按钮，整页连顶栏被卷走、右边露白。两层：外框只裁不卷；顶栏几档收窄让工具图标留在窗口里。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const frame = readFileSync(new URL('./框架.js', import.meta.url), 'utf8');
const css = frame.slice(frame.indexOf('const bpCss = `'), frame.indexOf('`;', frame.indexOf('const bpCss = `')));
const canvasStyle = readFileSync(new URL('../canvas/生成.mjs', import.meta.url), 'utf8');
const rule = (source, selector) => source.match(new RegExp('(?:^|\\n|\\})' + selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}'))?.[1] || '';

test('外框和图纸只裁不卷：overflow:clip 放在 hidden 后面，焦点、scrollIntoView 卷不动它们', () => {
    assert.match(rule(css, '.bp-frame'), /overflow:hidden;overflow:clip/);
    assert.match(rule(canvasStyle, '.bpc'), /overflow:hidden;overflow:clip/);
    assert.match(rule(canvasStyle, '.bpc-viewport'), /overflow:hidden;overflow:clip/);
});

test('用量那块放不下时自己收窄裁掉，右边工具图标不被挤出去', () => {
    assert.match(rule(css, '.bp-project-metrics'), /flex:0 1 auto;min-width:0/);
    assert.match(rule(css, '.bp-project-metrics-row'), /overflow:hidden/);
    assert.match(rule(css, '.bp-tools'), /flex:none/);
});

test('几档收窄的宽度按让出 80px 圆点、多了「切到 dsh」重算过；最窄一档「切到 dsh」留字', () => {
    const 档 = [...css.matchAll(/@media\(max-width:(\d+)px\)\{([^\n]*)\}/g)].map(m => ({ 宽: Number(m[1]), 体: m[2] }));
    const 找 = 宽 => 档.filter(d => d.宽 === 宽).map(d => d.体).join('');
    assert.ok(!档.some(d => [1050, 800, 620].includes(d.宽)), '旧的 1050／800／620 三档不该还在');
    assert.match(找(1100), /\.bp-project-metric>span\{display:none\}/, '用量的字到 1100 以下才收（11-28 用户：1280 就没了字看不懂）');
    assert.doesNotMatch(找(1280), /\.bp-project-metric>span\{display:none\}/);
    assert.match(找(1280), /\.bp-project-metric\[data-plain\]>span\{display:none\}/, '1280 以下先收「总用量」「运行」两个字，分得清是谁的字留着');
    assert.match(找(1100), /\.bp-blueprint-name\{max-width:160px\}/, '蓝图名是换蓝图的唯一入口，窄了只截短不收起');
    assert.ok(!档.some(d => /bp-blueprint-name\{[^}]*display:none/.test(d.体)), '哪一档都不能把蓝图名收起');
    assert.match(找(980), /\.bp-brand-compact\{display:block\}/);
    assert.match(找(820), /\.bp-top \.bp-project-entry\{font-size:0;width:38px/);
    assert.match(找(820), /\.bp-frame \.bp-top \.bp-project-entry\{min-width:0\}/, '顶栏文字钮的最小宽要在最窄一档放开');
    assert.match(找(820), /\.bp-project-entry\.bp-mode-to-dsh\{font-size:12px/, '「切到 dsh」没有图标，不能缩成空按钮');
    assert.match(找(820), /\.bp-project-entry\.bp-blueprint-name\{font-size:12px/, '蓝图名没有图标，不能缩成空按钮');
});
