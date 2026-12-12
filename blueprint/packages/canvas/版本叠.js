// 节点的版本（段三 2.4；11-24 用户挑了样稿乙「原地上下翻」，又说「把动画做好」；样稿 https://claude.ai/artifact/AcRLZCYQeaeYEUvvpKSggT）。
// 点卡顶的「v3」：这张卡原地变成一摞——现在这一版在原位，前几版叠在上面、一张露一条边，最底下垫一张灰的「重置」。
// 滚轮或 ↑↓ 一张一张翻，翻到哪张它就挪到原位、展开；停在一版上一会儿就切到那一版（图上这个位置换成它，点卡进的就是它的对话）。
// 最底下那张灰的「重置」：点一下这个位置就直接换成一个干净的新版本（不开工，等你开始或开口），旧的都留在版本里、还能翻回去
// （11-25 用户：「不要这个界面，点击直接变成新的节点」——原来那张改描述、改写给它的话的小表撤了）。
// 打开时一摞从卡后面散开，关时收回卡里（Esc、点外面、点卡上的 v 钮）。这一层放在图纸的 scene 里，跟着拖动、缩放走。
// 用户原话：「他的版本选择应该类似点一下那个按钮，然后跳出一个框，上下可以切换很多版本的节点上下翻动」「我重置就是为了拒绝哪些旧的东西……他要继承的只是这个位置」。
import { 译 } from '../../../viewer/界面语言.js';

/** 几何：上下各最多露 3 张；露出来的一条高 54、相邻两条叠 8（叠住的那 8 下面没有字）；离原位越远越小越淡。 */
export const 版本叠尺寸 = Object.freeze({ 露: 3, 条高: 54, 叠: 8, 间: 8, 缩: 0.035, 淡: 0.2, 切等: 650 });

/**
 * 一摞里每一张：版本们照第几版从小到大，最后一张是重置。没有哪一版是当前（刚重置、还没开始）就补一张「v(N+1) 新的，还没开始」当当前。
 * 有了「新的」就不垫重置。回 { 张们: [{ 键, 种: '版'|'新'|'重置', 版? }], 起: 一开始停在哪张 }。
 */
export function 版本张们(版们 = []) {
  const 排 = [...版们].sort((a, b) => a.第几版 - b.第几版);
  const 张们 = 排.map(版 => ({ 键: 'v' + 版.第几版, 种: '版', 版 }));
  let 起 = 排.findIndex(版 => 版.当前);
  // 刚重置、还没开始的那一版本来就是干净的：补一张「新的」当当前，不再垫重置（再点也是同一个干净的版本）。
  if (起 < 0) { 张们.push({ 键: '新', 种: '新', 版: { 第几版: 排.length + 1, 当前: true } }); return { 张们, 起: 张们.length - 1 }; }
  张们.push({ 键: '重置', 种: '重置' });
  return { 张们, 起 };
}

/**
 * 第 i 张在焦点 焦 时摆在哪（相对卡的左上角，图纸坐标）：焦点那张在原位、整张（高 H）；
 * 上面的往上一条一条叠，下面的往下；离得越远越小越淡，超过 3 张就收在第 4 条的位置、看不见。回 { top, height, scale, opacity, z, 露 }。
 */
export function 版本张位(i, 焦, H, 尺 = 版本叠尺寸) {
  const d = i - 焦, k = Math.min(Math.abs(d), 尺.露 + 1);
  if (d === 0) return { top: 0, height: H, scale: 1, opacity: 1, z: 20, 露: 'mid' };
  const 步 = 尺.条高 - 尺.叠, scale = 1 - k * 尺.缩, opacity = Math.abs(d) > 尺.露 ? 0 : 1 - (k - 1) * 尺.淡;
  if (d < 0) return { top: -尺.间 - 尺.叠 - k * 步, height: 尺.条高, scale, opacity, z: 20 - k, 露: 'up' };
  return { top: H + 尺.间 + (k - 1) * 步, height: 尺.条高, scale, opacity, z: 20 - k, 露: 'down' };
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
 * `卡`：那张卡在图纸上的 { x, y, w, h }；`号`、`名字`、`描述`：这个位置；
 * `读版本()` → 版本们；`切(第几版, 那一版的会话, 这个位置所有版本的会话们)`、`重置(会话们)` 回 Promise（会话们给画布认左边是不是正开着这个位置）；`关()`；`提示(字)`：图上轻轻提一句。
 */
function 版本叠({ 卡, 号, 名字 = '', 读版本, 切, 重置, 关, 提示, 收起Ref }) {
  const 尺 = 版本叠尺寸, H = Math.max(84, 卡.h);
  const [版们, set版们] = React.useState(null), [焦, set焦] = React.useState(0), [展, set展] = React.useState(false), [收, set收] = React.useState(false);
  const [忙, set忙] = React.useState(false), [话, set话] = React.useState('');
  const 根 = React.useRef(null), 滚 = React.useRef({ 积: 0, 时: 0 }), 等切 = React.useRef(null), 关着 = React.useRef(false);
  const 切链 = React.useRef(Promise.resolve());
  const 已用 = React.useRef(null);
  const { 张们, 起 } = React.useMemo(() => 版本张们(版们 || []), [版们]);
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
  const 收起 = async (保留选择 = true) => {
    if (关着.current) return;
    关着.current = true; clearTimeout(等切.current);
    try {
      if (保留选择 && 这张?.种 === '版') await 应用版本(这张.版);
      else await 切链.current.catch(() => {});
    } catch (error) { 关着.current = false; set话(error?.message || String(error)); return; }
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
    if (!展 || 关着.current || 这张?.种 !== '版' || 这张.版.当前) return;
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
  const 翻 = 步 => set焦(i => Math.max(0, Math.min(张们.length - 1, i + 步)));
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
    else if (e.key === 'Enter' && 这张?.种 === '重置') { e.preventDefault(); void 交重置(); }
  };
  const 交重置 = async () => {
    if (忙) return;
    set忙(true); set话(''); clearTimeout(等切.current);
    try {
      await 切链.current.catch(() => {});
      await 重置((版们 || []).map(v => v.会话).filter(Boolean));
      提示?.(译('{name} 重置好了：第 {n} 版从干净的开始，点开始或对它说话', { name: 名字 || 号, n: 下一版 }));
      void 收起(false);
    } catch (error) { set话(error?.message || String(error)); set忙(false); }
  };
  const 总 = (版们 || []).length, 下一版 = 总 + 1;
  const 读中 = 版们 === null;
  const 张 = (张, i) => {
    const 位 = 展 ? 版本张位(i, 焦, H, 尺) : { top: 0, height: H, scale: 1, opacity: i === 焦 ? 1 : 0, z: i === 焦 ? 20 : 10, 露: i === 焦 ? 'mid' : 'up' };
    const 是焦 = i === 焦, 版 = 张.版, 远 = Math.abs(i - 焦);
    const style = { top: 位.top + 'px', height: 位.height + 'px', transform: `scale(${位.scale})`, opacity: 位.opacity, zIndex: 位.z,
      transitionDelay: 展 && !收 ? '0s' : `${Math.min(远, 3) * 0.03}s`, pointerEvents: 位.opacity ? 'auto' : 'none' };
    const 点 = () => { if (!是焦) set焦(i); };
    if (张.种 === '重置') {
      // 点一下（不管翻没翻到它）就直接重置成下一版；翻到它时多一行说清会怎样。
      return h('div', { key: 张.键, className: 'bpc-vs-card is-reset', 'data-at': 位.露, 'data-busy': 忙 ? '' : undefined, style, role: 'button', tabIndex: -1,
          'aria-label': 译('重置成 v{n}', { n: 下一版 }), onClick: () => void 交重置() },
        h('div', { className: 'bpc-vs-head' }, h('i', null, '↺'), h('b', null, 忙 ? 译('正在重置…') : 译('重置成 v{n}', { n: 下一版 }))),
        是焦 ? h('p', { className: 'bpc-vs-meta' }, 译('点一下就换成干净的一版，只继承这个位置；旧的 {n} 版留在上面', { n: 总 })) : null);
    }
    const 新 = 张.种 === '新';
    const 时 = 新 ? 译('刚重置，还没开始') : 版本时间(版.时间);
    const 动 = 新 ? '' : 版.最后动 ? 译('最后动 {t}', { t: 多久前(版.最后动) }) : '';
    return h('div', { key: 张.键, className: 'bpc-vs-card' + (版.当前 ? ' is-current' : '') + (新 ? ' is-fresh' : ''), 'data-at': 位.露, style, onClick: 点,
        role: 'button', 'aria-label': 译('第 {n} 版', { n: 版.第几版 }), 'aria-current': 版.当前 ? 'true' : undefined },
      h('div', { className: 'bpc-vs-head' },
        h('i', null, 'v' + 版.第几版),
        h('span', null, 时),
        版.当前 ? h('em', null, 译('正在用')) : 版.在跑 ? h('em', { className: 'is-run' }, 译('在后台跑')) : null),
      h('b', { className: 'bpc-vs-title' }, 新 ? (名字 || 号) : 版.标题 || 译('第 {n} 版的对话', { n: 版.第几版 })),
      是焦 ? h('p', { className: 'bpc-vs-meta' }, [动, 版.当前 ? 译('图上现在用的就是这一版') : 新 ? '' : 译('停在这里一会儿就切到这一版')].filter(Boolean).join(' · ')) : null);
  };
  return h('div', { className: 'bpc-vs', 'data-open': 展 ? '' : undefined, 'data-closing': 收 ? '' : undefined },
    h('div', { className: 'bpc-vs-dim', onPointerDown: e => { e.stopPropagation(); 收起(); } }),
    h('div', { ref: 根, className: 'bpc-vs-stack', tabIndex: -1, role: 'dialog', 'aria-label': 译('{name} 的版本', { name: 名字 || 号 }),
        style: { left: 卡.x + 'px', top: 卡.y + 'px', width: 卡.w + 'px', height: H + 'px' },
        onKeyDown: 键, onPointerDown: e => e.stopPropagation(), onClick: e => e.stopPropagation() },
      读中 ? h('div', { className: 'bpc-vs-card is-current', style: { top: 0, height: H + 'px' } }, h('div', { className: 'bpc-vs-head' }, h('span', null, 译('正在读版本…')))) : 张们.map(张),
      读中 ? null : h('div', { className: 'bpc-vs-rail', style: { left: 卡.w + 12 + 'px' } },
        h('button', { type: 'button', disabled: 焦 <= 0, 'aria-label': 译('上一张'), onClick: () => 翻(-1) }, '↑'),
        h('b', null, 这张?.种 === '重置' ? '↺' : `${焦 + 1} / ${张们.filter(x => x.种 !== '重置').length}`),
        h('button', { type: 'button', disabled: 焦 >= 张们.length - 1, 'aria-label': 译('下一张'), onClick: () => 翻(1) }, '↓'),
        h('span', { className: 'bpc-vs-dots', 'aria-hidden': true }, 张们.map((x, i) => h('i', { key: x.键, 'data-on': i === 焦 ? '' : undefined, 'data-reset': x.种 === '重置' ? '' : undefined, onClick: () => set焦(i) }))),
        h('small', null, h('span', null, 译('滚轮或 ↑↓ 翻')), h('span', null, 译('Esc 收起')))),
      话 ? h('p', { className: 'bpc-vs-msg', role: 'alert', style: { top: H + 8 + 'px' } }, 话) : null));
}
