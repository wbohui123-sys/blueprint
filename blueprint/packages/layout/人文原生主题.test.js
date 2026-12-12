import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { 接入人文夜间 } from './人文原生主题.mjs';

const require = createRequire(new URL('../../../.dsh/profiles/web/package.json', import.meta.url));
const themeSource = readFileSync(require.resolve('@deepseek-ai/dsh-client-ui-theme/client'), 'utf8');
function currentTokens() {
  const tokens = {};
  for (const match of themeSource.matchAll(/var [\w$]+_css_default = ("(?:[^"\\]|\\.)*");/g)) {
    for (const rule of JSON.parse(match[1]).split('}')) {
      const brace = rule.indexOf('{');
      if (rule.slice(0, brace).trim() !== 'body') continue;
      for (const declaration of rule.slice(brace + 1).split(';')) {
        const colon = declaration.indexOf(':');
        const key = declaration.slice(0, colon).trim(), value = declaration.slice(colon + 1).trim();
        if (colon > 0 && key.startsWith('--')) tokens[key] = { light: value, dark: value };
      }
    }
  }
  return tokens;
}

test('原生行内主题经人文夜间条件变量接入，其他皮肤继续取得原值', () => {
  const tokens = currentTokens();
  const original = structuredClone(tokens);
  const theme = { '--dsw-alias-button-primary-fill': 'var(--skin-action, #1D232A)' };
  const css = 接入人文夜间(themeSource, tokens, theme);
  assert.match(css, /^html\[data-blueprint-soft-night\]:not\(\[data-bp-mode=dsh\]\)/);
  assert.equal(css.includes('data-blueprint-night-monitor'), false);
  for (const name of ['--dsw-alias-label-primary-foreground', '--dsw-specific-sidebar-fill', '--dsw-alias-markdown-code-block', '--dsw-alias-link']) {
    assert.equal(tokens[name].light, tokens[name].dark);
    assert.ok(tokens[name].light.endsWith(`, ${original[name].light})`), name);
    assert.match(tokens[name].light, /^var\(--skin-human-native-/);
  }
  assert.ok(tokens['--dsw-alias-button-primary-fill'].light.endsWith(', var(--skin-action, #1D232A))'));
  assert.ok(css.includes('--skin-human-native-dsw-alias-label-primary-foreground:var(--skin-on-primary)'));
  assert.ok(css.includes('--skin-human-native-dsw-specific-sidebar-fill:var(--skin-nav)'));
});

test('夜间代码、差异和状态保留原生深色语义，家具灰阶无偏色', () => {
  const tokens = currentTokens();
  const css = 接入人文夜间(themeSource, tokens, {});
  assert.ok(css.includes('--shiki-token-string:#69db7c'));
  assert.equal(tokens['--shiki-token-string'], undefined);
  assert.ok(css.includes('--skin-human-native-dsw-alias-file-diff-added-bg:#1f3124'));
  assert.ok(css.includes('--skin-human-native-dsw-alias-file-diff-deleted-bg:#3c1f1b'));
  assert.ok(css.includes('--skin-human-native-dsw-alias-state-error-primary:var(--dsw-static-red-400)'));
  for (const match of css.matchAll(/--skin-human-native-dsw-static-neutral-[^:]+:#([\da-f]{6})(?:;|})/g)) {
    const [r, g, b] = match[1].match(/../g);
    assert.equal(r, g);
    assert.equal(g, b);
  }
});

test('原生主题结构改变时拒绝静默漏配', () => {
  assert.throws(() => 接入人文夜间('', {}, {}), /原生深色主题接缝不合/);
});
