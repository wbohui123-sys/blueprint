// 空白蓝图上的首页。11-23 用户：「主界面是一张特殊的蓝图，但本质上还是蓝图……界面上的结构只有节点，按钮，以及一下简单的文字分割线之类的装饰」
// 「旧项目与模板本质上都是一种节点，把鼠标放在固有的旧项目上，或者模板上，就会复现这个节点对应过的结构」「从卡上长出来，标题留着，模板和旧项目都放左边」
// 「按窗口高度自动算」（样稿 https://claude.ai/artifact/LApzKKRRms7cmDuRTnxhQt 第 3 版；工单 `草稿/驾驶舱/主页与模板-工单-2026-11-22.md`）。
// - 正中：两行英文主标题、一行中文副标题，下方的加号打开加节点面板。
// - 左边一列节点卡（11-23 布局甲：贴左边的一条，竖线隔开，从顶上排下来），三组：星标、最近（蓝图）、模板。每组上面一行小字和分割线；星标全摆，最近、模板每组最多 4 张（11-24 用户：「星标无限显示，最近和模板最多显示 4 个」；窗口矮了最近、模板还会更少，按这块的高度算，`首页分配`；星标多到放不下，这一列自己滚），
//   多的最后一行是「还有 N 个」，点了这一组就地展开、别的组收成一行小字；展开组占满侧栏剩余高度，卡片尺寸不变，多的在组内滚动。
// - 鼠标停在一张卡上（或键盘落在上面）：它装着的那棵树从卡的右边长出来（灰的，分工方案那种画法），正中的标题、＋、按钮淡下去；移开缩回。
//   点蓝图卡进那张蓝图；点模板卡新建一个项目，照模板整棵开出来（都停着，根先开口；11-23 用户：「默认新建一个项目」）。
// 原来背后那张神经网络（`首页神经网络.js`）不再挂：界面上只有节点、按钮、字和分割线。第一个节点建好，首页整片收起。
import { 译 } from '../../../viewer/界面语言.js';

/** 几何（24 格的图纸上）：每组最多几张（星标不限，最近、模板 4 张）；展开填满可用高度。卡 216×44、一行 52；组头一行 24、组间 24；「还有 N 个」一行 28；上下留 24（布局甲：贴左边的一条，从顶上排下来）。灰树节点 156×36、一行 46、一列 184，离卡 48。 */
export const 首页尺寸 = Object.freeze({ 每组: Object.freeze([Infinity, 4, 4]), 展开: 9, 卡宽: 216, 卡高: 44, 行: 52, 头: 24, 组间: 24, 更多: 28, 留: 24, 灰宽: 156, 灰高: 36, 灰行: 46, 灰列: 184, 离卡: 48, 拐: 24 });

/**
 * 每组摆几张（11-23 用户：「按窗口高度自动算」「每一类最多3个」）：`数们` 是每组有几张，`高` 是这块的高度。轮着一组一组加一张，加到放不下或到 3 张为止；
 * 有的组没摆全，最后要多一行「还有 N 个」，这一行也算进高度。空的组不占地方。回每组摆几张。
 */
export function 首页分配(数们, 高, 尺 = 首页尺寸) {
  const 顶 = i => Array.isArray(尺.每组) ? 尺.每组[i] ?? Infinity : 尺.每组;
  // 不限张数的组（星标）不看高度，全摆；别的组在剩下的高度里轮着分。
  const 摆 = 数们.map((数, i) => 顶(i) === Infinity ? 数 : 0);
  const 有 = 数们.map(数 => 数 > 0);
  const 组数 = 有.filter(Boolean).length;
  if (!组数) return 摆;
  const 可用 = 高 - 2 * 尺.留;
  const 量 = 们 => 们.reduce((h, n, i) => !有[i] ? h : h + 尺.头 + (n ? n * 尺.行 - (尺.行 - 尺.卡高) : 0) + (n < 数们[i] ? 尺.更多 : 0), 0) + (组数 - 1) * 尺.组间;
  for (let 动了 = true; 动了;) {
    动了 = false;
    for (let i = 0; i < 数们.length; i++) {
      if (摆[i] >= Math.min(数们[i], 顶(i))) continue;
      const 试 = 摆.slice(); 试[i]++;
      if (量(试) <= 可用) { 摆[i]++; 动了 = true; }
    }
  }
  // 再挤也每组至少一张，不然那一组只剩一行字。
  return 摆.map((n, i) => 有[i] ? Math.max(n, 1) : 0);
}

/**
 * 三组：星标、最近（没加星的蓝图）、模板。正在看的这张（空白蓝图的文件夹）不列。
 * 模板那一组（11-24 用户：「模板的部分增加一个新建模板，然后每个模板右边有修改，删除，星标，三个按钮」）：`有新建` 时第一行是「新建模板」；
 * `模板星们`（加了星的模板名）排在前面，别的照原来的先后。
 */
export function 首页分组(蓝图们 = [], 模板们 = [], 当前 = '', { 模板星们 = new Set(), 有新建 = false } = {}) {
  const 键 = String(当前 || '').replace(/\\/g, '/').replace(/\/+$/, '');
  const 列 = 蓝图们.filter(p => p && p.key !== 键).map(p => ({
    种: '蓝图', ...p, 路段: String(p.path || p.key || '').split(/[\\/]+/).filter(Boolean),
  }));
  const 按名 = new Map();
  for (const 卡 of 列) {
    if (!按名.has(卡.name)) 按名.set(卡.name, []);
    按名.get(卡.name).push(卡);
  }
  for (const 卡 of 列) {
    const 同名 = 按名.get(卡.name);
    let 段数 = 1;
    const 末尾 = (项, n) => 项.路段.slice(-n).join('/');
    while (段数 < 卡.路段.length && 同名.some(项 => 项 !== 卡 && 末尾(项, 段数) === 末尾(卡, 段数))) 段数++;
    const 位置 = 末尾(卡, 段数);
    卡.小字 = 同名.length > 1 ? 位置 || 卡.说明 : 卡.说明 || 位置;
  }
  return [
    { 键: '星标', 名: 译('星标'), 卡们: 列.filter(p => p.starred) },
    { 键: '最近', 名: 译('最近'), 卡们: 列.filter(p => !p.starred) },
    { 键: '模板', 名: 译('模板'), 卡们: [...(有新建 ? [{ 种: '新建', key: '模板:＋', name: 译('新建模板'), 一句: 译('打开一张空白页，自己搭') }] : []),
      ...模板们.map(t => ({ 种: '模板', key: '模板:' + t.名, name: t.名, 一句: t.一句, 系统: t.系统, 节点们: t.节点们 || [], starred: 模板星们.has(t.名) }))
        .sort((a, b) => Number(b.starred) - Number(a.starred))] },
  ];
}

const 首页类型字 = { 普通: '常规', 专家: '自定义节点', codex: 'Codex', 'claude-code': 'Claude Code' };
/** 灰树节点下面那行小字：自定义节点写它那一类的名字，其余写类型（11-30 起不再写「专家」）。 */
export const 节点小字 = 节 => 节.类型 === '专家' && 节.大师 ? 节.大师 : 首页类型字[节.类型] || 节.类型 || '';

/**
 * 从卡往右横着排一棵树：卡就是根（不画），`节点们` 是 [{ 键, 名字, 类型, 大师?, 接在 }]（接在空＝最上面一排）。
 * 下一层往右一列；叶子从上往下排，父节点对着它孩子的中间。`卡`：卡在这块里的 { x, y, w, h }；`高`：这块的高度，树整体挪进上下边以内。
 * 回 { 节点们: [{ 键, 名字, 小字, x, y, 层 }], 线们: [{ d, 长, 层 }] }。
 */
export function 灰树排(节点们 = [], 卡, 高, 尺 = 首页尺寸) {
  const 有 = new Set(节点们.map(x => x.键));
  const 下 = 键 => 节点们.filter(x => (键 == null ? !x.接在 || !有.has(x.接在) : x.接在 === 键));
  let 叶 = 0;
  const 层们 = new Map(), 行们 = new Map();
  const 走 = (节, 层, 路) => {
    if (路.has(节.键)) return 叶;
    const 孩子 = 下(节.键), 新路 = new Set([...路, 节.键]);
    let 行;
    if (!孩子.length) 行 = 叶++;
    else { const 们 = 孩子.map(k => 走(k, 层 + 1, 新路)); 行 = (们[0] + 们[们.length - 1]) / 2; }
    层们.set(节.键, 层); 行们.set(节.键, 行);
    return 行;
  };
  const 根们 = 下(null);
  const 根行们 = 根们.map(节 => 走(节, 1, new Set()));
  if (!根们.length) return { 节点们: [], 线们: [] };
  const 中 = (根行们[0] + 根行们[根行们.length - 1]) / 2, 跨 = Math.max(0, 叶 - 1) * 尺.灰行 + 尺.灰高;
  const 顶 = Math.max(8, Math.min(高 - 8 - 跨, 卡.y + 卡.h / 2 - 中 * 尺.灰行 - 尺.灰高 / 2));
  const 位 = 键 => ({ x: 卡.x + 卡.w + 尺.离卡 + (层们.get(键) - 1) * 尺.灰列, y: 顶 + 行们.get(键) * 尺.灰行 });
  const 出 = [], 线 = [];
  const 画 = (节, 上) => {
    if (!层们.has(节.键) || 出.some(x => x.键 === 节.键)) return;
    const p = 位(节.键);
    出.push({ 键: 节.键, 名字: 节.名字, 小字: 节点小字(节), x: p.x, y: p.y, 层: 层们.get(节.键) });
    const a = 上 ? { x: 上.x + 尺.灰宽, y: 上.y + 尺.灰高 / 2 } : { x: 卡.x + 卡.w, y: 卡.y + 卡.h / 2 };
    const b = { x: p.x, y: p.y + 尺.灰高 / 2 }, 拐 = a.x + 尺.拐;
    线.push({ d: `M${a.x} ${a.y}H${拐}V${b.y}H${b.x}`, 长: Math.round((拐 - a.x) + Math.abs(b.y - a.y) + (b.x - 拐)), 层: 层们.get(节.键) });
    for (const k of 下(节.键)) 画(k, p);
  };
  for (const 节 of 根们) 画(节, null);
  return { 节点们: 出, 线们: 线 };
}

/** 模板的星标记在这台电脑上（和大师页的星一样放 localStorage）。 */
const 模板星键 = 'blueprint.templateStars';
const 读模板星 = () => { try { const 们 = JSON.parse(localStorage.getItem(模板星键) || '[]'); return new Set(Array.isArray(们) ? 们.map(String) : []); } catch { return new Set(); } };
const 笔图 = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><path d="M3 13l.6-2.6L10.8 3.2l2 2-7.2 7.2zM9.6 4.4l2 2"/></svg>';
const 删图 = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"/></svg>';

const 量块 = (el, 底) => { const a = el.getBoundingClientRect(), b = 底.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }; };

/** 展开前记录各组实际高度；动画只改变容器高度和透明度，不缩放卡片。 */
export function 记录首页分组(列) {
  return new Map([...列.querySelectorAll(':scope > .bpc-home-group')].map(组 => {
    const 副本 = 组.cloneNode(true);
    副本.querySelectorAll('.bpc-home-motion-ghost').forEach(el => el.remove());
    return [组.dataset.group, { 高: 组.getBoundingClientRect().height, 副本, 收着: 组.hasAttribute('data-folded') }];
  }));
}

export function 过渡首页分组(列, 旧组们) {
  const 动画们 = [], 清理们 = [];
  const 播 = (el, 帧, 时长 = 320) => {
    const 动画 = el.animate(帧, { duration: 时长, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' });
    动画们.push(动画);
  };
  const 新组们 = [...列.querySelectorAll(':scope > .bpc-home-group')].map(组 => ({ 组, 新高: 组.getBoundingClientRect().height }));
  for (const { 组, 新高 } of 新组们) {
    const 旧 = 旧组们.get(组.dataset.group);
    if (!旧) continue;
    组.setAttribute('data-animating', '');
    清理们.push(() => 组.removeAttribute('data-animating'));
    播(组, [
      { height: 旧.高 + 'px', flex: '0 0 auto' },
      { height: 新高 + 'px', flex: '0 0 auto' },
    ]);
    // 收拢的组留下旧卡片的短暂淡出，避免内容先消失、空框再收缩。
    if (!旧.收着 && 组.hasAttribute('data-folded')) {
      const 影 = document.createElement('div');
      影.className = 'bpc-home-motion-ghost'; 影.setAttribute('aria-hidden', 'true'); 影.inert = true;
      旧.副本.style.height = 旧.高 + 'px'; 旧.副本.style.flex = 'none';
      影.append(旧.副本); 组.append(影);
      清理们.push(() => 影.remove());
      播(影, [{ opacity: 1 }, { opacity: 0 }], 160);
    } else {
      const 内容 = 组.querySelector('.bpc-home-cards');
      if (内容) 播(内容, [{ opacity: .35 }, { opacity: 1 }]);
      else if (旧.收着) for (const 卡 of 组.querySelectorAll(':scope > .bpc-home-card')) 播(卡, [{ opacity: 0 }, { opacity: 1 }]);
    }
  }
  let 完了 = false;
  const 清理 = () => { if (完了) return; 完了 = true; 动画们.forEach(动画 => 动画.cancel()); 清理们.forEach(做 => 做()); };
  void Promise.allSettled(动画们.map(动画 => 动画.finished)).then(清理);
  return 清理;
}

function 首节点入口({ 开着, 开面板 }) {
  const 名 = 译('加第一个节点');
  return h('button', { type: 'button', className: 'bpc-empty-add', 'aria-expanded': 开着, 'aria-label': 名, onClick: 开面板 },
    h('span', { 'aria-hidden': true }, '+'), h('small', null, 名));
}

/**
 * `蓝图们`：layout 给的 [{ key, name, path, updated, 状态（run／ask／''）, starred }]；`模板们`：[{ 名, 一句, 系统, 节点们 }]；
 * `开蓝图(key)`、`星标(key, on)`、`删蓝图(key)`（确认、移进回收站都在 layout 那边，回 Promise）、`用模板(名)`（回 Promise）；`读树(path)`：回那张蓝图的节点们 [{ 键, 名字, 类型, 大师, 接在 }]；
 * `路径`：当前蓝图的文件夹（没有＝还没建）。
 */
function 空图首页({ 让方标 = false, 蓝图们 = [], 模板们 = [], 开蓝图, 星标, 删蓝图, 改蓝图, 用模板, 编模板, 删模板, 读树, 开面板, 开着 = false, 路径 = '', 左, 右 }) {
  const 底 = React.useRef(null), 列 = React.useRef(null), 树缓存 = React.useRef(new Map()), 指着 = React.useRef('');
  const 旧分组 = React.useRef(null), 停展开动画 = React.useRef(null);
  const [高, set高] = React.useState(640), [展开, set展开] = React.useState(null), [灰, set灰] = React.useState(null), [话, set话] = React.useState(''), [忙, set忙] = React.useState('');
  // 模板卡的星（本机）；删除要点两下：第一下 待删 记下这张，鼠标移开或点别处就算了。
  const [模板星们, set模板星们] = React.useState(读模板星), [待删, set待删] = React.useState('');
  // 蓝图卡的「修改」（11-28 用户：「这里加一个修改按钮，包括收藏里面的，可以修改项目名字，还有一些信息」）：卡就地换成一张小表——名称、一句话说明、文件夹（只看）。
  const [改着, set改着] = React.useState(null), [改错, set改错] = React.useState(''), [改忙, set改忙] = React.useState(false);
  const 开改 = 卡 => { set改错(''); set改着({ key: 卡.key, 名: 卡.name || '', 说明: 卡.说明 || '', 原名: 卡.name || '', 原说明: 卡.说明 || '', path: 卡.path || '' }); };
  const 存改 = async event => {
    event.preventDefault();
    if (!改着 || 改忙) return;
    const 名 = 改着.名.trim(), 说明 = 改着.说明.replace(/\s+/g, ' ').trim();
    if (!名) { set改错(译('名称不能空着')); return; }
    const 改 = { ...(名 !== 改着.原名 ? { name: 名 } : {}), ...(说明 !== 改着.原说明 ? { 说明 } : {}) };
    if (!Object.keys(改).length) { set改着(null); return; }
    set改忙(true); set改错('');
    try { await 改蓝图(改着.key, 改); set改着(null); }
    catch (error) { set改错(error?.message || String(error)); }
    finally { set改忙(false); }
  };
  const 改表 = 卡 => h('form', { key: 卡.key, className: 'bpc-home-edit', onSubmit: 存改, onClick: e => e.stopPropagation(),
      onKeyDown: e => { if (e.key === 'Escape') { e.preventDefault(); set改着(null); } } },
    h('label', null, h('span', null, 译('名称')),
      h('input', { value: 改着.名, maxLength: 60, autoFocus: true, onChange: e => set改着({ ...改着, 名: e.target.value }) })),
    h('label', null, h('span', null, 译('一句话说明（卡上名字下面显示）')),
      h('input', { value: 改着.说明, maxLength: 120, placeholder: 译('比如：塔防小游戏，第二版'), onChange: e => set改着({ ...改着, 说明: e.target.value }) })),
    h('p', { className: 'bpc-home-edit-path', title: 改着.path }, 译('文件夹'), h('code', null, 改着.path)),
    改错 ? h('p', { className: 'bpc-home-edit-err', role: 'alert' }, 改错) : null,
    h('div', { className: 'bpc-home-edit-acts' },
      h('button', { type: 'button', onClick: () => set改着(null) }, 译('取消')),
      h('button', { type: 'submit', className: 'is-primary', disabled: 改忙 }, 改忙 ? 译('保存中…') : 译('保存'))));
  const 星模板 = 名 => set模板星们(旧 => { const 新 = new Set(旧); 新.has(名) ? 新.delete(名) : 新.add(名); try { localStorage.setItem(模板星键, JSON.stringify([...新])); } catch {} return 新; });
  /** 修改／新建模板（名空＝新建）、删除模板：等它做完，出错写在左边那列底下。 */
  const 等 = async (键, 做) => {
    if (忙) return;
    set忙(键); set话('');
    try { await 做(); } catch (error) { set话(error?.message || String(error)); } finally { set忙(''); }
  };
  React.useLayoutEffect(() => {
    const el = 底.current;
    if (!el) return;
    const 量 = () => set高(el.clientHeight || 640);
    量();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(量) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);
  // 先按三组原来的位置分（每组的上限照位置认：星标不限、最近和模板 4 张），再去掉空的组——
  // 先去掉再分，星标空了「最近」就挪到第一位、拿到星标的"不限"（11-24 用户：星标全取消后最近全摊开了）。
  const 三组 = 首页分组(蓝图们, 模板们, 路径, { 模板星们, 有新建: !!编模板 });
  const 三摆 = 首页分配(三组.map(g => g.卡们.length), 高 - (让方标 ? 64 : 0));
  const 组们 = 三组.filter(g => g.卡们.length), 摆们 = 三摆.filter((_, i) => 三组[i].卡们.length);
  const 长 = async (卡, el) => {
    if (卡.种 === '新建') return;
    指着.current = 卡.key; set话('');
    let 节们 = 卡.种 === '模板' ? 卡.节点们 : 树缓存.current.get(卡.key);
    if (!节们 && 读树) {
      try { 节们 = await 读树(卡.path); 树缓存.current.set(卡.key, 节们); } catch { 节们 = []; }
      if (指着.current !== 卡.key) return;
    }
    if (!el.isConnected || !底.current) return;
    const 树 = 灰树排(节们 || [], 量块(el, 底.current), 底.current.clientHeight);
    set灰(树.节点们.length ? { key: 卡.key, ...树 } : null);
  };
  const 缩 = key => { if (指着.current === key) { 指着.current = ''; set灰(null); } };
  const 点 = async 卡 => {
    if (忙) return;
    if (卡.种 === '蓝图') { 开蓝图?.(卡.key); return; }
    if (卡.种 === '新建') { void 等(卡.key, () => 编模板('')); return; }
    set忙(卡.key); set话('');
    try { await 用模板?.(卡.name); }
    catch (error) { set话(error?.message || String(error)); }
    finally { set忙(''); }
  };
  /** 模板卡右边三个钮：修改（打开编辑模板那张蓝图，照它整棵开好）、删除（点两下；系统自带的是在这台电脑上藏起来）、星标。 */
  const 模板钮们 = 卡 => [
    h('button', { key: 'edit', type: 'button', className: 'bpc-home-tool', title: 卡.系统 ? 译('修改（存成你自己的一份同名模板）') : 译('修改'), 'aria-label': 译('修改模板 {name}', { name: 卡.name }),
      onClick: () => void 等(卡.key, () => 编模板(卡.name)), dangerouslySetInnerHTML: { __html: 笔图 } }),
    h('button', { key: 'del', type: 'button', className: 'bpc-home-tool', 'data-confirm': 待删 === 卡.key ? '' : undefined,
      title: 待删 === 卡.key ? 译('再点一下删除') : 译('删除'),
      'aria-label': 待删 === 卡.key ? 译('再点一下删除模板 {name}', { name: 卡.name }) : 译('删除模板 {name}', { name: 卡.name }),
      onClick: () => { if (待删 !== 卡.key) { set待删(卡.key); return; } set待删(''); void 等(卡.key, () => 删模板(卡.name)); },
      dangerouslySetInnerHTML: { __html: 删图 } }),
    h('button', { key: 'star', type: 'button', 'aria-pressed': !!卡.starred, title: 卡.starred ? 译('取消星标') : 译('加星标'),
      'aria-label': 卡.starred ? 译('取消星标') : 译('加星标'), onClick: () => 星模板(卡.name) }, 卡.starred ? '★' : '☆')];
  const 卡 = 卡 => 改着?.key === 卡.key && 卡.种 === '蓝图' ? 改表(卡) : 卡.种 === '新建' ? h('div', { key: 卡.key, className: 'bpc-home-card', role: 'button', tabIndex: 0, 'data-kind': 'new', 'data-busy': 忙 === 卡.key ? '' : undefined,
      'aria-label': 卡.name, onClick: () => void 点(卡), onKeyDown: e => { if (e.key === 'Enter' && e.target === e.currentTarget) { e.preventDefault(); void 点(卡); } } },
      h('i', { 'data-state': 'new', 'aria-hidden': true }, '+'),
      h('span', null, h('b', null, 卡.name), h('small', null, 忙 === 卡.key ? 译('正在开…') : 卡.一句))) :
    h('div', { key: 卡.key, className: 'bpc-home-card', role: 'button', tabIndex: 0, 'data-kind': 卡.种, 'data-busy': 忙 === 卡.key ? '' : undefined,
      'aria-label': (卡.种 === '模板' ? 译('模板 {name}', { name: 卡.name }) : 译('蓝图 {name}', { name: 卡.name })),
      onMouseEnter: e => void 长(卡, e.currentTarget), onFocus: e => void 长(卡, e.currentTarget),
      onMouseLeave: () => { 缩(卡.key); if (待删 === 卡.key) set待删(''); }, onBlur: e => { 缩(卡.key); if (待删 === 卡.key && !e.currentTarget.contains(e.relatedTarget)) set待删(''); },
      onClick: e => { if (!e.target.closest('button')) void 点(卡); },
      onKeyDown: e => { if (e.key === 'Enter' && e.target === e.currentTarget) { e.preventDefault(); void 点(卡); } } },
    h('i', { 'data-state': 卡.种 === '模板' ? 'tpl' : 卡.状态 || 'idle', 'aria-hidden': true }),
    h('span', null, h('b', { title: 卡.name }, 卡.name), h('small', { title: 卡.种 === '模板' ? 卡.一句 : 卡.path || 卡.key }, 卡.种 === '模板' ? (忙 === 卡.key ? 译('正在开…') : 待删 === 卡.key ? 译('再点一下删除') : 卡.一句 || '') : 卡.小字)),
    卡.种 === '模板' && 编模板 ? 模板钮们(卡) : null,
    // 11-27 用户：「收藏件左边加一个删除键，需要确认一次」——确认框和顶栏下拉里的删除是同一个（先停项目，再把文件夹移进回收站）。
    卡.种 === '蓝图' && 改蓝图 ? h('button', { type: 'button', className: 'bpc-home-tool', title: 译('修改'), 'aria-label': 译('修改「{name}」', { name: 卡.name }),
      onClick: () => 开改(卡), dangerouslySetInnerHTML: { __html: 笔图 } }) : null,
    卡.种 === '蓝图' && 删蓝图 ? h('button', { type: 'button', className: 'bpc-home-tool', title: 译('删除'), 'aria-label': 译('删除「{name}」', { name: 卡.name }),
      onClick: () => void 等(卡.key, () => 删蓝图(卡.key)), dangerouslySetInnerHTML: { __html: 删图 } }) : null,
    卡.种 === '蓝图' ? h('button', { type: 'button', 'aria-pressed': !!卡.starred, title: 卡.starred ? 译('取消星标') : 译('加星标'),
      'aria-label': 卡.starred ? 译('取消星标') : 译('加星标'), onClick: () => 星标?.(卡.key, !卡.starred) }, 卡.starred ? '★' : '☆') : null);
  const 展开组 = 键 => {
    const el = 列.current;
    el?.scrollTo?.({ top: 0 });
    旧分组.current = el && typeof el.animate === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 记录首页分组(el) : null;
    停展开动画.current?.();
    set展开(键);
  };
  React.useLayoutEffect(() => {
    if (!旧分组.current || !列.current) return;
    停展开动画.current = 过渡首页分组(列.current, 旧分组.current);
    旧分组.current = null;
  }, [展开]);
  React.useEffect(() => () => 停展开动画.current?.(), []);
  const 组 = (g, i) => {
    const 全 = 展开 === g.键, 收 = 展开 && !全, 摆 = 全 ? g.卡们.length : 摆们[i], 余 = g.卡们.length - 摆;
    return h('section', { key: g.键, className: 'bpc-home-group', 'data-group': g.键, 'data-folded': 收 ? '' : undefined, 'data-open': 全 ? '' : undefined },
      收 ? h('button', { type: 'button', className: 'bpc-home-label', onClick: () => 展开组(g.键) }, g.名, h('small', null, g.卡们.length))
        : h('p', { className: 'bpc-home-label' }, g.名),
      收 ? null : 全 ? h('div', { className: 'bpc-home-cards', onScroll: () => { if (指着.current) { 指着.current = ''; set灰(null); } } }, g.卡们.map(卡)) : g.卡们.slice(0, 摆).map(卡),
      全 ? h('button', { type: 'button', className: 'bpc-home-more', onClick: () => 展开组(null) }, 译('收起'))
        : !收 && 余 > 0 ? h('button', { type: 'button', className: 'bpc-home-more', onClick: () => 展开组(g.键) }, 译('还有 {n} 个', { n: 余 })) : null);
  };
  const 有灰 = !!灰;
  return h('div', { className: 'bpc-home', 'data-adding': 开着 ? '' : undefined },
    h('div', { ref: 底, className: 'bpc-home-body', 'data-ghost': 有灰 ? '' : undefined, style: { left: 左 + 'px', right: 右 + 'px' } },
      h('div', { className: 'bpc-home-center' },
        h('div', { className: 'bpc-home-heading' },
          h('h1', null, h('span', null, 'One blueprint.'), h('span', null, 'The whole picture.')),
          h('p', { className: 'bpc-home-chinese', lang: 'zh-CN' }, h('span', null, '一张蓝图，'), h('span', null, '掌控全局'))),
        h(首节点入口, { 开着, 开面板 }),
        话 && !组们.length ? h('p', { className: 'bpc-home-error bpc-home-where', role: 'alert' }, 话) : null),
      组们.length ? h('nav', { ref: 列, className: 'bpc-home-list', 'data-open': 展开 ? '' : undefined, 'data-under-mark': 让方标 ? '' : undefined, 'aria-label': 译('蓝图和模板'), onScroll: () => { if (指着.current) { 指着.current = ''; set灰(null); } } },
        组们.map(组),
        话 ? h('p', { className: 'bpc-home-error', role: 'alert' }, 话) : null) : null,
      有灰 ? h('svg', { key: 灰.key, className: 'bpc-home-ghost', 'aria-hidden': true },
        灰.线们.map((l, i) => h('path', { key: 'l' + i, d: l.d, style: { '--len': l.长, '--d': ((l.层 - 1) * 0.14).toFixed(2) + 's' } })),
        灰.节点们.map(n => h('g', { key: n.键, style: { '--d': ((n.层 - 1) * 0.14 + 0.1).toFixed(2) + 's' } },
          h('rect', { className: 'box', x: n.x, y: n.y, width: 首页尺寸.灰宽, height: 首页尺寸.灰高 }),
          h('rect', { className: 'strip', x: n.x + 0.5, y: n.y + 0.5, width: 10, height: 首页尺寸.灰高 - 1 }),
          h('text', { x: n.x + 20, y: n.y + 16 }, n.名字),
          h('text', { className: 'k', x: n.x + 20, y: n.y + 29 }, n.小字)))) : null));
}
