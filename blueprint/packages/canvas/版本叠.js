import { 译 } from '../../../viewer/界面语言.js';
import { 状态带, 节点叫法 } from './台树.js';

// 焦点节点留在图纸原位。各版与图纸节点等大，版本信息占用原简介区。
export const 版本叠尺寸 = Object.freeze({ 间: 12, 翻页栏高: 236, 切等: 650 });

/**
 * 一摞里每一张：版本们照第几版从小到大，最后一张是重置。没有哪一版是当前（刚重置、还没开始）就补一张「v(N+1) 新的，还没开始」当当前。
 * 有了「新的」就不垫重置。回 { 张们: [{ 键, 种: '版'|'新'|'重置', 版? }], 起: 一开始停在哪张 }。
 */
export function 版本张们(版们 = []) {
  const 排 = [...版们].sort((a, b) => a.第几版 - b.第几版);
  const 张们 = 排.map(版 => ({ 键: 'v' + 版.第几版, 种: '版', 版 }));
  let 起 = 排.findIndex(版 => 版.当前);
  // 刚重置、还没开始的那一版本来就是干净的：补一张「新的」当当前，不再垫重置（再点也是同一个干净的版本）。
  // 底卡和它生成的版本共用同一个 DOM 元素，重置成功时沿用原来的滑动动画。
  const 第几版 = 排.length + 1, 键 = 'v' + 第几版;
  if (起 < 0) { 张们.push({ 键, 种: '新', 版: { 第几版, 当前: true } }); return { 张们, 起: 张们.length - 1 }; }
  张们.push({ 键, 种: '重置' });
  return { 张们, 起 };
}

export function 版本张位(i, 焦, H, 尺 = 版本叠尺寸) {
  const d = i - 焦, k = Math.min(Math.abs(d), 2);
  return { top: Math.sign(d) * k * (H + 尺.间), height: H,
    opacity: k <= 1 ? 1 : 0, z: 20 - k, 露: d === 0 ? 'mid' : d < 0 ? 'up' : 'down' };
}

// 留够上下翻页和右边操作条的空间。原来就看得全时保持镜头位置。
export function 版本取景(卡, 镜, { L, T, W, H }) {
  const 高 = 卡.h, 上 = Math.max(高 + 版本叠尺寸.间 + 6, (版本叠尺寸.翻页栏高 - 高) / 2);
  const z = Math.min(Math.max(1, 镜.z), W / (卡.w + 104), H / (高 + 2 * 上));
  if (!(z > 0)) return 镜;
  const left = Math.max(L + 6 * z, Math.min(镜.x + 卡.x * 镜.z, L + W - (卡.w + 98) * z));
  const top = Math.max(T + 上 * z, Math.min(镜.y + 卡.y * 镜.z, T + H - (高 + 上) * z));
  return { x: left - 卡.x * z, y: top - 卡.y * z, z };
}

// 同一个位置只换会话。当前版跟着图纸实时更新，历史版用切回后的状态，重置预览清空会话。
export function 版本节点(节点, 张, 下一版) {
  const 版 = 张.版;
  if (张.种 === '版' && 版.当前 && 节点.当前版 === 版.第几版) return 节点;
  const 状态 = 张.种 !== '版' ? '没开始' : 版.切换后状态 || (版.在跑 ? '在做' : null);
  const 会话 = 版?.会话 || null;
  return { ...节点, 会话, 当前版: 版?.第几版 ?? 下一版, 状态, 节点状态: 状态,
    带们: [{ ...节点.带们[0], 会话, 状态: 状态带[状态] || 'idle' }] };
}

// 直接填入渲染器留出的正文区。极简卡只有一行，版本号或重置操作跟在名字右边。
function 版本预览({ 节点, 张, 下一版, 画节点, 动作, 时, 说明 }) {
  const 容器 = React.useRef(null);
  React.useLayoutEffect(() => {
    const 砖 = 画节点(张 ? 版本节点(节点, 张, 下一版) : 节点);
    const 极简 = 砖.querySelector('.node-minimal');
    const 栏 = document.createElement('div');
    栏.className = 'bpc-vs-caption';
    const 写 = (父, 标签, 字, 类) => {
      const el = document.createElement(标签);
      el.textContent = 字;
      if (类) el.className = 类;
      父.appendChild(el);
      return el;
    };
    if (动作) {
      const 重置 = 写(栏, 'strong', '');
      写(重置, 'span', '↺');
      重置.append(动作);
    } else if (张) {
      const 行 = 写(栏, 'div', '', 'bpc-vs-head');
      写(行, 'i', 'v' + 张.版.第几版);
      if (!极简) {
        写(行, 'span', 时);
        if (张.版.当前) 写(行, 'em', 译('正在用'));
        else if (张.版.在跑) 写(行, 'em', 译('在后台跑'), 'is-run');
      }
    }
    if (说明 && (!极简 || !张)) 写(栏, 'span', 说明);
    (极简 || 砖.querySelector('.band')).appendChild(栏);
    容器.current.replaceChildren(砖);
  }, [节点, 张, 下一版, 画节点, 动作, 时, 说明]);
  return h('div', { ref: 容器, className: 'bpc-stage bpc-vs-preview', 'aria-hidden': true, inert: true });
}

const 两位 = n => String(n).padStart(2, '0');
/** 11-24 10:12（今年的不写年）；认 ISO 字符串和毫秒数。 */
export function 版本时间(时) {
  const t = typeof 时 === 'number' ? new Date(时) : new Date(String(时 || ''));
  if (Number.isNaN(t.getTime())) return '';
  const 年 = t.getFullYear() === new Date().getFullYear() ? '' : t.getFullYear() + '-';
  return `${年}${两位(t.getMonth() + 1)}-${两位(t.getDate())} ${两位(t.getHours())}:${两位(t.getMinutes())}`;
}
/** 最后动静：刚才、N 分钟前、N 小时前，再久写日期。 */
export function 多久前(时, 现在 = Date.now()) {
  const t = typeof 时 === 'number' ? 时 : new Date(String(时 || '')).getTime();
  if (!t || Number.isNaN(t)) return '';
  const 分 = Math.round((现在 - t) / 60000);
  if (分 < 2) return 译('刚才');
  if (分 < 60) return 译('{n} 分钟前', { n: 分 });
  if (分 < 24 * 60) return 译('{n} 小时前', { n: Math.round(分 / 60) });
  return 版本时间(t);
}

/**
 * `卡` 是原位尺寸，`画节点` 按图纸样式生成节点预览。
 * `读版本()` → 版本们；`切(第几版, 那一版的会话, 这个位置所有版本的会话们)`、`重置(会话们)` 回 Promise（会话们给画布认左边是不是正开着这个位置）；`关()`；`提示(字)`：图上轻轻提一句。
 */
function 版本叠({ 卡, 节点, 画节点, 号, 名字 = '', 读版本, 切, 重置, 打开对话, 关, 提示, 收起Ref }) {
  const 尺 = 版本叠尺寸, H = 卡.h;
  const [版们, set版们] = React.useState(null), [焦, set焦] = React.useState(0), [展, set展] = React.useState(false), [收, set收] = React.useState(false);
  const [忙, set忙] = React.useState(false), [话, set话] = React.useState('');
  const [刚重置到, set刚重置到] = React.useState(null);
  const 根 = React.useRef(null), 滚 = React.useRef({ 积: 0, 时: 0 }), 等切 = React.useRef(null), 关着 = React.useRef(false);
  const 切链 = React.useRef(Promise.resolve());
  const 已用 = React.useRef(null);
  const 重置中 = React.useRef(false);
  const { 张们, 起 } = React.useMemo(() => 版们?.length ? 版本张们(版们) : { 张们: [], 起: 0 }, [版们]);
  const 这张 = 张们[焦];
  // 切换按顺序落库，最后停留的版本不会被较慢的前一次请求覆盖。
  const 应用版本 = 版 => {
    const 请求 = 切链.current.catch(() => {}).then(async () => {
      if (已用.current === 版.第几版) return;
      await 切(版.第几版, 版.会话, (版们 || []).map(v => v.会话).filter(Boolean));
      已用.current = 版.第几版;
      set版们(们 => (们 || []).map(v => ({ ...v, 当前: v.第几版 === 版.第几版 })));
    });
    切链.current = 请求;
    return 请求;
  };
  // 读版本们；读到了停在现在用的那一版，下一帧散开（散开的动画从卡后面出来）。
  React.useEffect(() => {
    let 活 = true;
    读版本().then(们 => { if (!活) return; 已用.current = 们?.find?.(版 => 版.当前)?.第几版 ?? null; set版们(Array.isArray(们) ? 们 : []); }).catch(error => { if (活) { set版们([]); set话(error?.message || String(error)); } });
    return () => { 活 = false; };
  }, []);
  React.useEffect(() => { if (!版们) return; set焦(起); const 帧 = requestAnimationFrame(() => requestAnimationFrame(() => set展(true))); return () => cancelAnimationFrame(帧); }, [版们 === null]);
  React.useEffect(() => { 根.current?.focus({ preventScroll: true }); }, [版们 === null]);
  const 收起 = async (打开 = false) => {
    if (关着.current || 重置中.current) return;
    关着.current = true; clearTimeout(等切.current);
    try {
      if (这张?.种 === '版') await 应用版本(这张.版);
      else await 切链.current.catch(() => {});
    } catch (error) { 关着.current = false; set话(error?.message || String(error)); return; }
    if (打开) {
      // 翻回旧会话的请求已生效时，原先待开的空白卡不再是当前会话。
      if (这张.种 === '新' && 已用.current !== null) { 关着.current = false; return; }
      关(true);
      打开对话(这张.版);
      return;
    }
    set收(true); set展(false);
    setTimeout(() => 关(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260);
  };
  React.useEffect(() => {
    if (!收起Ref) return;
    收起Ref.current = () => void 收起();
    return () => { 收起Ref.current = null; };
  });
  // 停在一版上一会儿就切过去（不是现在用的那版才切）。
  React.useEffect(() => {
    clearTimeout(等切.current);
    if (!展 || 关着.current || 重置中.current || 这张?.种 !== '版' || 这张.版.当前) return;
    const 版 = 这张.版;
    等切.current = setTimeout(async () => {
      set话('');
      try {
        await 应用版本(版);
        提示?.(译('{name} 换成了第 {n} 版', { name: 名字 || 号, n: 版.第几版 }));
      } catch (error) { set话(error?.message || String(error)); }
    }, 尺.切等);
    return () => clearTimeout(等切.current);
  }, [焦, 展, 这张?.键, 这张?.版?.当前]);
  const 翻 = 步 => {
    if (!张们.length || 重置中.current || 关着.current) return;
    根.current?.focus({ preventScroll: true });
    set焦(i => Math.max(0, Math.min(张们.length - 1, i + 步)));
  };
  // 滚轮翻：攒够一格才翻一张，翻完歇一下，免得触控板一划翻过头；图纸自己的滚轮缩放这时不动（原生监听，先于图纸的）。
  React.useEffect(() => {
    const el = 根.current;
    if (!el) return;
    const 轮 = e => {
      e.preventDefault(); e.stopPropagation();
      const s = 滚.current, 现在 = performance.now();
      if (现在 - s.时 < 140) return;
      s.积 += e.deltaY;
      if (Math.abs(s.积) >= 40) { 翻(s.积 > 0 ? 1 : -1); s.积 = 0; s.时 = 现在; }
    };
    el.addEventListener('wheel', 轮, { passive: false });
    return () => el.removeEventListener('wheel', 轮);
  }, [张们.length]);
  const 键 = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); 收起(); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); 翻(-1); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); 翻(1); }
    else if (e.key === 'Enter' && e.target === e.currentTarget && 这张) {
      e.preventDefault();
      if (这张.种 === '重置') void 交重置();
      else if (!读中 && 打开对话) void 收起(true);
    }
  };
  const 交重置 = async () => {
    if (重置中.current || 关着.current) return;
    重置中.current = true;
    set忙(true); set话(''); clearTimeout(等切.current);
    try {
      await 切链.current.catch(() => {});
      await 重置((版们 || []).map(v => v.会话).filter(Boolean));
      // 对话栏已经打开时，重置也会建立新版会话。优先拿到它，方便随后切回。
      const 重置后 = await 读版本().catch(() => null);
      const 新版已开 = 重置后?.some(版 => 版.当前 && 版.第几版 === 下一版);
      const 更新 = 新版已开 ? 重置后 : 版们.map(版 => ({ ...版, 当前: false }));
      已用.current = 新版已开 ? 下一版 : null;
      set版们(更新);
      set焦(版本张们(更新).起);
      set刚重置到(下一版);
      根.current?.focus({ preventScroll: true });
    } catch (error) {
      set话(error?.message || String(error));
    } finally {
      重置中.current = false;
      set忙(false);
    }
  };
  const 下一版 = (版们 || []).length + 1;
  const 读中 = 版们 === null;
  const 身份 = [号, 节点 && 节点叫法(节点), 名字].filter(Boolean).join(' · ');
  const 张 = (张, i) => {
    if (Math.abs(i - 焦) > 2) return null;
    const 位 = 展 ? 版本张位(i, 焦, H, 尺) : { top: 0, height: H, opacity: i === 焦 ? 1 : 0, z: i === 焦 ? 20 : 10, 露: i === 焦 ? 'mid' : 'up' };
    const 是焦 = i === 焦, 版 = 张.版, 远 = Math.abs(i - 焦);
    const style = { top: 位.top + 'px', height: 位.height + 'px', opacity: 位.opacity, zIndex: 位.z,
      transitionDelay: 展 && !收 ? '0s' : `${Math.min(远, 3) * 0.03}s`, pointerEvents: 位.opacity ? 'auto' : 'none' };
    const 预览 = { 节点, 张, 下一版, 画节点 };
    const 共同 = { key: 张.键, 'data-at': 位.露, 'aria-hidden': !位.opacity || undefined, style, role: 'button' };
    if (张.种 === '重置') {
      const 动作 = 译('重置成 v{n}', { n: 下一版 });
      const 说明 = 译('在原位新开对话，旧版可切回');
      return h('div', { ...共同, className: 'bpc-vs-card is-reset', 'data-busy': 忙 ? '' : undefined,
          'aria-label': 动作, 'aria-description': 身份 + ' · ' + 说明, title: 身份 + ' · ' + 说明, onClick: () => void 交重置() },
        h(版本预览, { ...预览, 动作: 忙 ? 译('正在重置…') : 动作, 说明 }));
    }
    const 新 = 张.种 === '新', 可打开 = 是焦 && !!打开对话;
    const 点 = () => {
      if (重置中.current) return;
      if (可打开) void 收起(true);
      else if (!是焦) 翻(i - 焦);
    };
    const 刚重置 = 是焦 && 版.当前 && 版.第几版 === 刚重置到;
    const 时 = 新 || 刚重置 ? 译('尚未开始') : 版本时间(版.时间);
    const 动 = 版.最后动 ? 译('最后动 {t}', { t: 多久前(版.最后动) }) : '';
    const 提醒 = 是焦 && !版.当前 ? 译('停在这里一会儿就切到这一版') : '';
    const 说明 = 刚重置 ? 译('旧对话已保留，点击打开新对话') : 提醒 || 版.标题 || 动 || (可打开 ? 译('打开对话') : '');
    return h('div', { ...共同, className: 'bpc-vs-card' + (版.当前 ? ' is-current' : ''),
        'data-open-chat': 可打开 ? '' : undefined, title: [身份, 时, 版.标题, 动, 可打开 && 译('打开对话')].filter(Boolean).join(' · '), onClick: 点,
        'aria-label': 译('第 {n} 版', { n: 版.第几版 }), 'aria-description': [身份, 时, 说明].filter(Boolean).join(' · '), 'aria-current': 版.当前 ? 'true' : undefined },
      h(版本预览, { ...预览, 时, 说明 }),
      刚重置 ? h('span', { className: 'bpc-vs-live', role: 'status' }, 说明) : null);
  };
  return h('div', { className: 'bpc-vs', 'data-open': 展 ? '' : undefined, 'data-closing': 收 ? '' : undefined },
    h('div', { className: 'bpc-vs-dim', onPointerDown: e => { e.stopPropagation(); 收起(); } }),
    h('div', { ref: 根, className: 'bpc-vs-stack', tabIndex: -1, role: 'dialog', 'aria-busy': 忙, 'aria-label': 译('{name} 的版本', { name: 名字 || 号 }),
        style: { left: 卡.x + 'px', top: 卡.y + 'px', width: 卡.w + 'px', height: H + 'px' },
        onKeyDown: 键, onPointerDown: e => e.stopPropagation(), onClick: e => e.stopPropagation() },
      张们.length ? 张们.map(张) : h('div', { className: 'bpc-vs-card', style: { top: 0, height: H + 'px' },
          role: 读中 ? 'status' : 'alert', 'aria-label': 读中 ? 译('正在读版本…') : 话 || 译('读取失败') },
        h(版本预览, { 节点, 画节点, 说明: 读中 ? 译('正在读版本…') : 话 || 译('读取失败') })),
      !张们.length ? null : h('div', { className: 'bpc-vs-rail', style: { left: 卡.w + 12 + 'px' } },
        h('button', { type: 'button', disabled: 忙 || 焦 <= 0, 'aria-label': 译('上一张'), onClick: () => 翻(-1) }, '↑'),
        h('b', null, 这张?.种 === '重置' ? '↺' : `${焦 + 1} / ${张们.filter(x => x.种 !== '重置').length}`),
        h('button', { type: 'button', disabled: 忙 || 焦 >= 张们.length - 1, 'aria-label': 译('下一张'), onClick: () => 翻(1) }, '↓'),
        张们.length <= 30 && h('span', { className: 'bpc-vs-dots', style: { '--vs-count': 张们.length }, 'aria-hidden': true }, 张们.map((x, i) => h('i', { key: x.键, 'data-on': i === 焦 ? '' : undefined, 'data-reset': x.种 === '重置' ? '' : undefined, onClick: () => 翻(i - 焦) }))),
        h('small', null, h('span', null, 译('滚轮或 ↑↓ 翻')), h('span', null, 译('Esc 收起')))),
      张们.length && 话 ? h('p', { className: 'bpc-vs-msg', role: 'alert', style: { top: H + 8 + 'px' } }, 话) : null));
}
