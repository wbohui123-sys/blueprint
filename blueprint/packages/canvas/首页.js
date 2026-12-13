// 空白蓝图上的首页。11-23 用户：「主界面是一张特殊的蓝图，但本质上还是蓝图……界面上的结构只有节点，按钮，以及一下简单的文字分割线之类的装饰」
// 「旧项目与模板本质上都是一种节点，把鼠标放在固有的旧项目上，或者模板上，就会复现这个节点对应过的结构」「从卡上长出来，标题留着，模板和旧项目都放左边」
// 「按窗口高度自动算」（样稿 https://claude.ai/artifact/LApzKKRRms7cmDuRTnxhQt 第 3 版；工单 `草稿/驾驶舱/主页与模板-工单-2026-11-22.md`）。
// - 正中：输入框，样子照 1.1.1 首页那个（11-23 用户：「样子照旧版搬，提交走新流程，新建项目按钮不要」）——白框、16px 的大字框，
//   框里底下一行：插入文件／图片（也能拖进来、粘贴图片，合计 20 MB）、打开文件夹、模型、思考程度，右边一个发送箭头钮
//   （11-23 用户：「把打开文件夹变成这里的一个文件夹的按钮，把选择模型和强度的部分缩窄……」「B 方标钮换成一个代表发送的箭头按钮，下面的……小字去掉」）。
//   提交走新流程：这张空白蓝图建成项目、设成选的模型，开第一个节点（通用节点；11-24 用户「第一句话开通用节点」，11-23 那版开的是 plan），把这段话（和附件的链接）当你对它说的第一句话送进去，打开它的对话。
//   上面是 slogan（11-23 用户：「替换上去」；11-28 换成「一张蓝图，掌控全局」／One blueprint. The whole picture.；同日用户挑了排版甲：去掉上面那行小字，英文放大当主句，中文缩成一行灰的副标）。在哪个文件夹干活看文件夹钮（选了边变墨色，停上去看路径）。
// - 左边一列节点卡（11-23 布局甲：贴左边的一条，竖线隔开，从顶上排下来），三组：星标、最近（蓝图）、模板。每组上面一行小字和分割线；星标全摆，最近、模板每组最多 4 张（11-24 用户：「星标无限显示，最近和模板最多显示 4 个」；窗口矮了最近、模板还会更少，按这块的高度算，`首页分配`；星标多到放不下，这一列自己滚），
//   多的最后一行是「还有 N 个」，点了这一组就地展开、别的组收成一行小字；展开组占满侧栏剩余高度，卡片尺寸不变，多的在组内滚动。
// - 鼠标停在一张卡上（或键盘落在上面）：它装着的那棵树从卡的右边长出来（灰的，分工方案那种画法），正中的标题、＋、按钮淡下去；移开缩回。
//   点蓝图卡进那张蓝图；点模板卡新建一个项目，照模板整棵开出来（都停着，根先开口；11-23 用户：「默认新建一个项目」）。
// 原来背后那张神经网络（`首页神经网络.js`）不再挂：界面上只有节点、按钮、字和分割线。第一个节点建好，首页整片收起。
import { 译 } from '../../../viewer/界面语言.js';
import { Agent按类型, 外部Agent们 } from '../defaults/src/外部agent/目录.js';
import { 外部模型值, useACP模型档 } from './加节点.js';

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
 * 最近那一组（11-28 用户：「这里加一个新建空白页」）：`有空白` 时第一行是「新建空白页」。
 */
export function 首页分组(蓝图们 = [], 模板们 = [], 当前 = '', { 模板星们 = new Set(), 有新建 = false, 有空白 = false } = {}) {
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
    { 键: '最近', 名: 译('最近'), 卡们: [...(有空白 ? [{ 种: '新建', key: '蓝图:＋', name: 译('新建空白页'), 一句: 译('一张空白图纸，自己加节点') }] : []),
      ...列.filter(p => !p.starred)] },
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

/** 第一个节点的名字：话的第一行，最多 20 个字。 */
export const 首个名字 = 话 => String(话 || '').split('\n').map(行 => 行.trim()).find(Boolean)?.slice(0, 20) || '';

/**
 * `开工(话)`：主页输入框交上来的话（回 Promise）；
 * `蓝图们`：layout 给的 [{ key, name, path, updated, 状态（run／ask／''）, starred }]；`模板们`：[{ 名, 一句, 系统, 节点们 }]；
 * `开蓝图(key)`、`星标(key, on)`、`删蓝图(key)`（确认、移进回收站都在 layout 那边，回 Promise）、`用模板(名)`（回 Promise）；`读树(path)`：回那张蓝图的节点们 [{ 键, 名字, 类型, 大师, 接在 }]；
 * `开着`：加节点面板开着没有；`开文件夹()`：输入框下面那个按钮；`路径`：这张空白蓝图已经有的文件夹（没有＝还没建）。
 */
function 空图首页({ 让方标 = false, 蓝图们 = [], 模板们 = [], 开蓝图, 星标, 删蓝图, 改蓝图, 用模板, 编模板, 开空白页, 删模板, 读树, 开工, 模型目录 = null, 外部模型目录 = null, 开着 = false, 开文件夹, 路径 = '', 左, 右 }) {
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
  const 三组 = 首页分组(蓝图们, 模板们, 路径, { 模板星们, 有新建: !!编模板, 有空白: !!开空白页 });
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
    if (卡.key === '蓝图:＋') { 开空白页(); return; }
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
        h(首页输入框, { 开工, 模型目录, 外部模型目录, 开文件夹, 路径 }),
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

/* ── 主页输入框：样子照 1.1.1 首页（layout 项目入口的 bp-home-form），提交走新流程（`开工(话, { 模型, 附件们 })`）。 ── */
export const 附件上限 = Object.freeze({ 个: 20, 字节: 20 * 1024 * 1024 });
const 首页模型键 = 项 => 项.类型 ? 'agent:' + JSON.stringify([项.类型, 项.model]) : 项.provider + '/' + 项.model;
export async function 读首页外部模型目录(signal, 请求 = fetch, 项目路径) {
  const 读 = async 路 => {
    const 回 = await 请求('/studio/api/subagents/' + 路, { credentials: 'same-origin', cache: 'no-store', signal });
    const 数据 = await 回.json().catch(() => null);
    return 数据?.ok ? 数据.value : null;
  };
  const 项目查询 = 项目路径 ? '?project=' + encodeURIComponent(项目路径) : '';
  const 目录 = await 读('home-models' + 项目查询);
  if (Array.isArray(目录?.外部们)) return 目录.外部们;
  // 桌面进程较早启动时，仍可读它已有的就绪状态和原生 Agent 目录。
  const 状态 = await 读('status');
  if (!状态) throw new Error(译('模型目录读取失败'));
  const 可用 = key => 状态.开关?.[key] === true && 状态.就绪?.[key] === true;
  const 原生 = 外部Agent们.some(项 => 项.驱动 === '原生' && 可用(项.key)) ? await 读('models' + 项目查询) : null;
  return 外部Agent们.map(({ key, 驱动 }) => ({
    key, 可用: 可用(key),
    模型们: 可用(key) ? (原生?.[key]?.模型们 || []).map(模型 => ({ ...模型, 档们: 模型.档们 || 原生[key].档们 || [] })) : [],
    ...(原生?.[key]?.当前 ? { 当前: 原生[key].当前 } : {}),
    ...(原生?.[key]?.档们 ? { 档们: 原生[key].档们 } : {}),
    ...(驱动 === 'ACP' && 可用(key) && !原生?.[key]?.模型们?.length ? { 目录待重启: true } : {}),
  }));
}
const 首页Pi套餐 = new Map([
  ['opencode-go', 'OpenCode Go'],
  ['github-copilot', 'GitHub Copilot'],
]);
// Grok Build 的套餐内模型。其余模型和自动路由的费用取决于账号。
const 首页Grok套餐模型 = new Set(['grok-4.7', 'grok-4.6', 'grok-4.5', 'composer-2.5']);
export function 首页外部模型条(目录) {
  const 按键 = new Map((目录 || []).map(项 => [项.key, 项]));
  return 外部Agent们.flatMap(({ key, 类型, 名 }) => {
    const 项 = 按键.get(key);
    const 组 = { 类型, 组: 名, 组键: 类型 };
    if (!项?.可用) return [{ ...组, model: '', 名: 目录 == null ? 译('正在读模型…') : 译('在 Agent 管理中启用后可用'), 禁用: true }];
    const 当前 = 项.当前?.model || '';
    const 模型们 = (项.模型们 || []).filter(模型 => 模型.id && 模型.id !== 当前);
    模型们.unshift((当前 && 项.模型们?.find(模型 => 模型.id === 当前)) || { id: 当前 });
    return 模型们.map(模型 => {
      const { effort, 档们 } = 外部模型值(项, { model: 模型.id }, null, 类型);
      let 名字 = 模型.名字 || 模型.id || 译('未读取到');
      const 网关 = 模型.来源 === 'magpie' || 模型.id.startsWith('magpie:');
      let 套餐;
      if (类型 === 'pi' && !网关) {
        const provider = 模型.provider || 模型.id.split('/')[0];
        const 后缀 = ' · ' + provider;
        套餐 = 首页Pi套餐.get(provider);
        if (套餐 && 名字.endsWith(后缀)) 名字 = 名字.slice(0, -后缀.length);
      } else if (类型 === 'grok' && 模型.id) {
        套餐 = 首页Grok套餐模型.has(模型.id) ? 译('Grok Build 套餐') : 译('Grok Build 账号计费');
      }
      return { ...组, ...(网关 ? { 组: 名 + ' · Magpie', 组键: 类型 + ':magpie' } : {}),
        model: 模型.id, 名: 套餐 ? 名字 + ' · ' + 套餐 : 名字,
        ...(当前 === 模型.id ? { 当前模型: true } : {}), ...(!模型.id ? { 未读: true } : {}),
        reasoning: { defaultEffort: effort || undefined, efforts: 档们.map(id => ({ id, name: id })) } };
    });
  });
}
/** 先选上次挑的可用项，再用项目默认项。外部目录刷新时按 Agent 和模型 ID 保持选择。 */
export function 模型单Of(目录, 记 = '', 外部条 = []) {
  const 单 = [];
  for (const g of 目录?.groups || []) for (const m of g.models || []) 单.push({ provider: g.id, model: m.id, 名: m.name || m.id, 组: g.name || g.id, 组键: 'dsh:' + g.id, reasoning: m.reasoning || null });
  const dsh占位 = !单.length && 外部条.length
    ? [{ provider: '', model: '', 名: 目录 ? 译('还没有可用的模型') : 译('正在读模型…'), 组: 'DeepSeek Harness', 组键: 'dsh:', 禁用: true }]
    : [];
  const 合 = [...dsh占位, ...单, ...外部条];
  let 选 = 记 ? 合.findIndex(x => !x.禁用 && 首页模型键(x) === 记) : -1;
  if (选 < 0 && 目录?.default) 选 = 单.findIndex(x => x.provider === 目录.default.provider && x.model === 目录.default.model);
  if (选 < 0) 选 = 单.findIndex(x => /flash/i.test(x.model));
  if (选 < 0) 选 = 合.findIndex(x => !x.禁用);
  return { 单: 合, 选 };
}
const 附件大小 = n => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.ceil(n / 1024) + ' KB';
const 读成base64 = file => new Promise((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => bad(r.error); r.readAsDataURL(file); });
const 文件夹图 = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M3 6.5h6l2 2h10v10H3z"/></svg>';
// 发送的箭头（向上，直角端点）：开始构建的钮。
const 发送箭头 = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true"><path d="M10 16V4M4.5 9.5 10 4l5.5 5.5"/></svg>';
const 回形针 = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="m20.5 11.5-8.3 8.3a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.6 8.6a1.8 1.8 0 0 1-2.5-2.5l7.9-7.9"/></svg>';
const 记模型键 = 'studio-新项目-模型';
/** 模式（11-24 用户：「这里加一个模式选择」；11-25 改成两种：「首页有两种模式，分别是，run 直接做，plan 想明白」；
 * 11-27 再加回 spark：「把 spark 加上去，plan（帮我分工）等于有三个」「spark 变成想明白」）：第一句话开哪种节点。记在这台电脑上，下次照上次的（记的是撤了的，回到 run）。 */
export const 首页模式们 = [
  { 键: '标准', 名: 'run', 开: '通用节点', 说: '直接做' },
  { 键: 'spark', 名: 'spark', 开: 'spark', 说: '想明白' },
  { 键: 'plan', 名: 'plan', 开: 'plan', 说: '帮我分工' },
];
/** 给人看的字（跟着界面语言）：翻译要写死文字，所以照键一句一句写在这里，和上面那张表同一份意思。 */
// `介绍`（11-27 用户：「多一点文字介绍吧，反正这么大地方，你写一个初稿，每个一句话」）：什么时候选它、选了会怎样。11-27 用户给了三句原话。
const 模式字 = 键 => 键 === 'spark' ? { 名: 'spark', 开: 'spark', 说: 译('想明白'), 介绍: 译('聊清楚要做成什么样再行动') }
  : 键 === 'plan' ? { 名: 'plan', 开: 'plan', 说: 译('帮我分工'), 介绍: 译('与你一起设计系统分工结构') }
  : { 名: 'run', 开: 译('通用节点'), 说: 译('直接做'), 介绍: 译('常规节点，直接开始') };
/** 模式 → 第一个节点交给后台的类型和大师（spark、plan 是系统自带的专家卡）。 */
export const 模式的节点 = 模式 => 模式 === 'plan' || 模式 === 'spark' ? { 类型: '专家', 大师: 模式 } : { 类型: '普通' };
export const 首页首节点 = (模式, 模型) => 模型?.类型 && Object.hasOwn(Agent按类型, 模型.类型)
  ? { 类型: 模型.类型, ...(模型.model || 模型.reasoningEffort ? { 外部模型: { model: 模型.model || '', effort: 模型.reasoningEffort || '' } } : {}) }
  : 模式的节点(模式);
const 记模式键 = 'studio-首页-模式';
const 下箭头 = '<svg width="10" height="6" viewBox="0 0 10 6" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M1 1l4 4 4-4"/></svg>';

function 首页输入框({ 开工, 模型目录, 外部模型目录, 开文件夹, 路径 = '' }) {
  const [字, set字] = React.useState(''), [附件们, set附件们] = React.useState([]), [忙, set忙] = React.useState(false), [话, set话] = React.useState('');
  const [拖着, set拖着] = React.useState(false), 文件 = React.useRef(null);
  const [选键, set选键] = React.useState(() => { try { return localStorage.getItem(记模型键) || ''; } catch { return ''; } });
  const { 单, 选 } = React.useMemo(() => 模型单Of(模型目录, 选键, 首页外部模型条(外部模型目录)), [模型目录, 外部模型目录, 选键]);
  const [档, set档] = React.useState('');
  const 模型 = 单[选] || null, 外部 = !!模型?.类型;
  const Agent = Agent按类型[模型?.类型];
  const 查模型档 = Agent?.驱动 === 'ACP' && !模型.当前模型 ? 模型.model : '';
  const 模型档 = useACP模型档(Agent?.key, 查模型档, 路径);
  const 实际档 = 模型档?.目录 ? 外部模型值(模型档.目录, { model: 查模型档 }, null, 模型.类型) : null;
  const 档们 = 实际档 ? 实际档.档们.map(id => ({ id })) : 模型?.reasoning?.efforts || [];
  const 默认档 = 实际档 ? 实际档.effort : 模型?.reasoning?.defaultEffort || '';
  const 当前档 = 档们.some(x => x.id === 档) ? 档 : 外部 ? 默认档 : '';
  const [模式, set模式] = React.useState(() => { try { const 记的 = localStorage.getItem(记模式键); return 首页模式们.some(x => x.键 === 记的) ? 记的 : '标准'; } catch { return '标准'; } });
  const 这模式 = 首页模式们.find(x => x.键 === (外部 ? '标准' : 模式)) || 首页模式们[0];
  // 模式面板：点钮打开，点外面、按 Esc、选了一个都收起。
  const [模式开, set模式开] = React.useState(false), 模式框 = React.useRef(null);
  React.useEffect(() => {
    if (!模式开) return;
    const 外 = e => { if (!模式框.current?.contains(e.target)) set模式开(false); };
    const 键 = e => { if (e.key === 'Escape') { e.stopPropagation(); set模式开(false); 模式框.current?.querySelector('.bpc-home-mode-btn')?.focus(); } };
    document.addEventListener('pointerdown', 外, true); document.addEventListener('keydown', 键, true);
    return () => { document.removeEventListener('pointerdown', 外, true); document.removeEventListener('keydown', 键, true); };
  }, [模式开]);
  const 加 = async 列 => {
    const 新 = [...列].filter(Boolean);
    if (!新.length) return;
    if (附件们.length + 新.length > 附件上限.个) { set话(译('最多插入 20 个文件')); return; }
    const 共 = [...附件们, ...新].reduce((n, x) => n + (x.size || x.file?.size || 0), 0);
    if (共 > 附件上限.字节) { set话(译('附件合计不能超过 20 MB')); return; }
    set话('');
    const 读好 = await Promise.all(新.map(async file => ({ file, name: file.name || 'image.png', size: file.size, data: await 读成base64(file).catch(() => null),
      预览: /^image\//.test(file.type) ? URL.createObjectURL(file) : '' })));
    set附件们(们 => [...们, ...读好]);
  };
  React.useEffect(() => () => 附件们.forEach(x => x.预览 && URL.revokeObjectURL(x.预览)), []);
  const 交 = async () => {
    const 文 = 字.trim();
    if (忙) return;
    if (!文) { set话(译('写下你想完成的事，再开始。')); return; }
    if (附件们.some(x => !x.data)) { set话(译('有附件没读出来，先移除它')); return; }
    set忙(true); set话('');
    try {
      const 外部未选模型 = 外部 && 模型.当前模型 && 选键 !== 首页模型键(模型);
      const 原生 = 外部 && Agent按类型[模型.类型].驱动 === '原生';
      const 指定档 = 档 === 当前档 ? 档 : '';
      if (模型 && !外部未选模型) { try { localStorage.setItem(记模型键, 首页模型键(模型)); } catch {} }
      try { localStorage.setItem(记模式键, 模式); } catch {}
      await 开工(文, { 模式: 这模式.键, 模型: 模型 ? { ...(外部 ? { 类型: 模型.类型 } : { provider: 模型.provider }),
        model: 外部未选模型 ? '' : 模型.model,
        reasoningEffort: 外部 ? 指定档 || (原生 && !外部未选模型 ? 默认档 : '') : 当前档 || 默认档 } : null,
        附件们: 附件们.map(x => ({ name: x.name, data: x.data })) });
      set字(''); 附件们.forEach(x => x.预览 && URL.revokeObjectURL(x.预览)); set附件们([]);
    } catch (error) { set话(error?.message || String(error)); }
    finally { set忙(false); }
  };
  const 组们 = new Map();
  for (const m of 单) {
    if (!组们.has(m.组键)) 组们.set(m.组键, { 名: m.组, 们: [] });
    组们.get(m.组键).们.push(m);
  }
  return h('form', { className: 'bpc-home-ask', 'data-busy': 忙 ? '' : undefined, 'data-drag': 拖着 ? '' : undefined, onSubmit: e => { e.preventDefault(); void 交(); },
      onDragOver: e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); set拖着(true); } },
      onDragLeave: e => { if (!e.currentTarget.contains(e.relatedTarget)) set拖着(false); },
      onDrop: e => { if (e.dataTransfer?.files?.length) { e.preventDefault(); set拖着(false); void 加(e.dataTransfer.files); } } },
    h('textarea', { rows: 3, value: 字, disabled: 忙, 'aria-label': 译('你希望完成什么？'), placeholder: 译('描述你想完成的事……'),
      onChange: e => { set字(e.target.value); if (话) set话(''); },
      onPaste: e => { const 图 = [...(e.clipboardData?.files || [])]; if (图.length) { e.preventDefault(); void 加(图); } },
      onKeyDown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); void 交(); } } }),
    附件们.length ? h('div', { className: 'bpc-home-files' }, 附件们.map((x, i) => h('span', { key: i + x.name, className: 'bpc-home-file', 'data-bad': x.data ? undefined : '' },
      x.预览 ? h('img', { src: x.预览, alt: '' }) : null,
      h('span', null, h('b', { title: x.name }, x.name), h('small', null, x.data ? 附件大小(x.size) : 译('读不出来'))),
      h('button', { type: 'button', disabled: 忙, 'aria-label': 译('移除 {name}', { name: x.name }), onClick: () => set附件们(们 => { 们[i]?.预览 && URL.revokeObjectURL(们[i].预览); return 们.filter((_, j) => j !== i); }) }, '×')))) : null,
    h('div', { className: 'bpc-home-ask-bar' },
      h('button', { type: 'button', className: 'bpc-home-attach', disabled: 忙, 'aria-label': 译('添加文件或图片'), title: 译('添加文件或图片 · 支持拖入、粘贴，合计最多 20 MB'),
        onClick: () => 文件.current?.click(), dangerouslySetInnerHTML: { __html: 回形针 } }),
      h('input', { ref: 文件, type: 'file', multiple: true, hidden: true, onChange: e => { void 加(e.target.files); e.target.value = ''; } }),
      h('button', { type: 'button', className: 'bpc-home-attach', disabled: 忙, 'aria-pressed': !!路径,
        'aria-label': 路径 ? 译('换一个文件夹') : 译('打开文件夹'), title: 路径 ? 译('在这个文件夹里干活：{path}', { path: 路径 }) + ' · ' + 译('点了换一个') : 译('打开一个已有的文件夹，节点就在里面干活；不选就开始时新建一个'),
        onClick: () => 开文件夹?.(), dangerouslySetInnerHTML: { __html: 文件夹图 } }),
      h('select', { className: 'bpc-home-model', value: 模型 ? 首页模型键(模型) : '', disabled: 忙, 'aria-label': 译('模型'), title: 模型 ? 模型.组 + ' · ' + 模型.名 : '',
        onChange: e => { set选键(e.target.value); set档(''); set模式开(false); } },
        !模型 ? h('option', { value: '', disabled: true }, 模型目录 && 外部模型目录 ? 译('还没有可用的模型') : 译('正在读模型…')) : null,
        [...组们].map(([键, g]) => h('optgroup', { key: 键, label: g.名 }, g.们.map(m => h('option', { key: 首页模型键(m), value: 首页模型键(m), disabled: m.禁用 || m.未读 }, m.名))))),
      外部 || 档们.length ? h('select', { className: 'bpc-home-model bpc-home-effort', value: 当前档, disabled: 忙 || !档们.length, 'aria-label': 译('思考强度'), onChange: e => set档(e.target.value) },
        外部 ? (!档们.some(x => x.id === 当前档) ? h('option', { value: 当前档, disabled: !当前档 }, 当前档 || (模型档?.正在读 ? 译('正在读模型…') : 译('未读取到'))) : null)
          : h('option', { value: '' }, 默认档 ? 译('默认') + ' · ' + (档们.find(x => x.id === 默认档)?.name || 默认档) : 译('默认')),
        档们.map(x => h('option', { key: x.id, value: x.id, title: x.description || undefined }, x.name || x.id))) : null,
      h('div', { ref: 模式框, className: 'bpc-home-mode' },
        h('button', { type: 'button', className: 'bpc-home-mode-btn', disabled: 忙 || 外部, 'aria-haspopup': 'listbox', 'aria-expanded': !外部 && 模式开,
          'aria-label': 译('模式') + ' · ' + 模式字(这模式.键).名, title: 外部 ? 译('外部 Agent 使用 run 模式') : 模式字(这模式.键).说, onClick: () => set模式开(!模式开) },
          h('span', null, 模式字(这模式.键).名), h('i', { 'aria-hidden': true, dangerouslySetInnerHTML: { __html: 下箭头 } })),
        模式开 && !外部 ? h('div', { className: 'bpc-home-modes', role: 'listbox', 'aria-label': 译('模式') },
          首页模式们.map(x => h('button', { key: x.键, type: 'button', role: 'option', 'aria-selected': x.键 === 模式,
            onClick: () => { set模式(x.键); set模式开(false); try { localStorage.setItem(记模式键, x.键); } catch {} } },
            h('b', null, 模式字(x.键).名, h('small', null, 模式字(x.键).开)),
            h('span', null, 模式字(x.键).说),
            h('p', null, 模式字(x.键).介绍),
            h('i', { 'aria-hidden': true }, x.键 === 模式 ? '✓' : '')))) : null),
      h('button', { type: 'submit', className: 'bpc-home-go', disabled: 忙, 'aria-label': 忙 ? 译('正在开始…') : 译('开始构建'), title: 译('开始构建（回车）'),
        dangerouslySetInnerHTML: { __html: 发送箭头 } })),
    话 ? h('p', { className: 'bpc-home-ask-msg', role: 'alert' }, 话) : null);
}

