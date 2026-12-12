// ThemePresenter 把令牌写在 body 的行内样式上。通过条件变量接入夜色，
// 菜单 portal、代码预览及原生控件才能和人文皮肤同步，并保留其他皮肤的原值。
export function 接入人文夜间(themeSource, tokens, blueprintTheme) {
  const dark = {};
  for (const match of themeSource.matchAll(/var [\w$]+_css_default = ("(?:[^"\\]|\\.)*");/g)) {
    for (const rule of JSON.parse(match[1]).split('}')) {
      const brace = rule.indexOf('{');
      if (rule.slice(0, brace).trim() !== 'body[data-ds-dark-theme]') continue;
      for (const declaration of rule.slice(brace + 1).split(';')) {
        const colon = declaration.indexOf(':');
        const name = declaration.slice(0, colon).trim();
        if (colon > 0 && name.startsWith('--')) dark[name] = declaration.slice(colon + 1).trim();
      }
    }
  }
  if (!dark['--dsw-alias-label-primary-foreground'] || !dark['--shiki-token-string']) {
    throw new Error('人文夜间：原生深色主题接缝不合');
  }
  // 结构灰阶去掉蓝紫倾向；状态色和代码语法色保留各自语义。
  for (const [name, value] of Object.entries(dark)) {
    if (!name.startsWith('--dsw-static-neutral-') || !/^#[\da-f]{6}$/i.test(value)) continue;
    const [r, g, b] = value.slice(1).match(/../g).map(channel => parseInt(channel, 16));
    const gray = Math.round(r * .2126 + g * .7152 + b * .0722).toString(16).padStart(2, '0');
    dark[name] = '#' + gray.repeat(3);
  }
  Object.assign(dark, {
    '--dsw-alias-bg-base': 'var(--skin-reading)',
    '--dsw-alias-bg-layer-1': 'var(--skin-reading)',
    '--dsw-alias-bg-layer-2': 'var(--skin-surface)',
    '--dsw-alias-bg-layer-3': 'var(--skin-raised)',
    '--dsw-alias-bg-document-preview': 'var(--skin-inset)',
    '--dsw-alias-label-document-preview': 'var(--skin-ink)',
    '--dsw-alias-bg-document-selection': 'var(--skin-selected)',
    '--dsw-alias-bg-module-platform': 'var(--skin-workspace)',
    '--dsw-alias-bg-multi-select': 'var(--skin-selected)',
    '--dsw-alias-bg-overlay': 'var(--skin-soft)',
    '--dsw-alias-bg-mask-drop': '#202020b3',
    '--dsw-alias-label-primary': 'var(--skin-ink)',
    '--dsw-alias-label-primary-bluish': 'var(--skin-ink)',
    '--dsw-alias-label-primary-dimmed': 'var(--skin-ink)',
    '--dsw-alias-label-primary-foreground': 'var(--skin-on-primary)',
    '--dsw-alias-label-primary-inverted': 'var(--skin-on-primary)',
    '--dsw-alias-label-secondary': 'var(--skin-secondary)',
    '--dsw-alias-label-tertiary': 'var(--skin-muted)',
    '--dsw-alias-label-caption': 'var(--skin-muted)',
    '--dsw-alias-label-dimmed': 'var(--skin-disabled)',
    '--dsw-alias-label-deep-diving': 'var(--skin-secondary)',
    '--dsw-alias-label-deep-diving-shimmer': 'var(--skin-ink)',
    '--dsw-alias-brand-primary': 'var(--skin-primary)',
    '--dsw-alias-brand-text': 'var(--skin-link)',
    '--dsw-alias-button-primary-fill': 'var(--skin-primary)',
    '--dsw-alias-button-primary-hover': 'var(--skin-primary-hover)',
    '--dsw-alias-button-primary-dimmed': 'var(--skin-selected)',
    '--dsw-alias-button-contrast-fill': 'var(--skin-primary)',
    '--dsw-alias-button-info-fill': 'var(--skin-primary)',
    '--dsw-alias-button-info-hover': 'var(--skin-primary-hover)',
    '--dsw-alias-button-elevated-fill': 'var(--skin-raised)',
    '--dsw-alias-button-floating-fill': 'var(--skin-raised)',
    '--dsw-alias-button-floating-hover': 'var(--skin-hover)',
    '--dsw-alias-button-ghost-active-fill': 'var(--skin-selected)',
    '--dsw-alias-button-ghost-active-hover': 'var(--skin-hover)',
    '--dsw-alias-button-ghost-active-border': 'var(--skin-control)',
    '--dsw-alias-switch-thumb': 'var(--skin-primary)',
    '--dsw-alias-interactive-bg-hover': 'var(--skin-hover)',
    '--dsw-alias-interactive-bg-hover-solid': 'var(--skin-hover)',
    '--dsw-alias-interactive-bg-hover-accent': 'var(--skin-hover)',
    '--dsw-alias-interactive-bg-active': 'var(--skin-selected)',
    '--dsw-alias-border-l1': 'var(--skin-line)',
    '--dsw-alias-border-l2': 'var(--skin-line)',
    '--dsw-alias-border-l2-darkmode-thin': 'var(--skin-line)',
    '--dsw-alias-border-l3': 'var(--skin-control)',
    '--dsw-alias-border-l4': 'var(--skin-control)',
    '--dsw-alias-menu-icon': 'var(--skin-secondary)',
    '--dsw-alias-menu-group-header-fill': 'var(--skin-panel)',
    '--dsw-specific-menu': 'var(--skin-raised)',
    '--dsw-menu-surface-fill': 'var(--skin-raised)',
    '--dsw-specific-input-major': 'var(--skin-inset)',
    '--dsw-specific-login-input': 'var(--skin-inset)',
    '--dsw-specific-selector': 'var(--skin-surface)',
    '--dsw-specific-sidebar-fill': 'var(--skin-nav)',
    '--dsw-specific-sidebar-nav-item-active': 'var(--skin-selected)',
    '--dsw-specific-sidebar-nav-item-active-accent': 'var(--skin-selected)',
    '--dsw-specific-sidebar-nav-item-hover': 'var(--skin-hover)',
    '--dsw-alias-link': 'var(--skin-link)',
    '--dsw-focus-ring-color': 'var(--skin-focus)',
    '--dsw-alias-state-business-primary': 'var(--skin-primary)',
    '--dsw-alias-state-business-tertiary': 'var(--skin-soft)',
    '--dsw-alias-markdown-code-block': 'var(--skin-inset)',
    '--dsw-alias-markdown-code-block-banner': 'var(--skin-soft)',
    '--dsw-alias-markdown-inline-code': 'var(--skin-soft)',
    '--dsw-alias-markdown-placeholder': 'var(--skin-soft)',
    '--dsw-alias-markdown-tag': 'var(--skin-soft)',
    '--dsw-alias-markdown-citation': 'var(--skin-surface)',
    '--dsw-alias-markdown-code-segment-selected': 'var(--skin-selected)',
    '--dsw-alias-markdown-code-segment-unselected': 'var(--skin-inset)',
    '--dsw-alias-tooltip-bg': 'var(--skin-raised)',
    '--dsw-alias-toast-bg': 'var(--skin-raised)',
    '--dsw-alias-toast-label': 'var(--skin-ink)',
    '--dsw-linear-gradient-think': 'linear-gradient(180deg,var(--skin-reading) 20%,transparent)',
    '--dsw-linear-think-select': 'linear-gradient(180deg,var(--skin-soft) 20%,transparent)',
    '--dsw-elevation-panel': '0 0 0 1px var(--skin-control),0 8px 24px #0006',
    '--dsw-elevation-soft': '0 0 0 1px var(--skin-line),0 4px 16px #0004',
    '--dsw-elevation-prominent': '0 0 0 1px var(--skin-control),0 16px 40px #0007',
  });
  const helpers = [];
  for (const [name, value] of Object.entries(dark)) {
    const fallback = blueprintTheme[name] ?? tokens[name]?.light;
    // :root 上的语法令牌没有 body 行内覆盖，直接限定在人文夜间；
    // 给它们追加行内默认值会抢掉其他皮肤的原生深色语法。
    if (fallback === undefined) {
      helpers.push(`${name}:${value}`);
      continue;
    }
    const helper = '--skin-human-native-' + name.slice(2);
    const bridged = `var(${helper}, ${fallback})`;
    tokens[name] = { light: bridged, dark: bridged };
    blueprintTheme[name] = bridged;
    helpers.push(`${helper}:${value}`);
  }
  return `html[data-blueprint-soft-night]:not([data-bp-mode=dsh]) :is(body,.bp-win){${helpers.join(';')}}`;
}
