// 拖动（自由蓝图设计稿第四节；横排时同一层是一列，排先后照上下）：「拖动就是拖动，就是系统节点图的系统运维的那个结构变了」）：
// 拖到另一张卡上＝挪到它后面（排在最后）；拖到最上面一排＝成又一个根；拖到同一排两张卡之间＝排先后。它后面的节点跟着走。
// 拖动只改图上的结构（POST 挪节点），节点不停、不重开。照 DESIGN_GUIDE「拖动跟手，停下再吸附」：拿起来离纸，整棵子树跟着手走，
// 落点那张卡描一圈、或两张卡之间亮一道竖条；松手滑过去，等新的一版画出来原地换成真位置；没挪成就滑回去。
import { 连下面 } from './台树.js';

/**
 * 手在 `点`（图纸坐标）松开会落在哪：`{ 上一层, 序? }`（上一层 null＝根；序是挪过去以后在那一排里排第几，从 0 起），落不了 → null。
 * `果` 是 `排台树` 的结果；`尺` 给宽高；`拖的` 是拿起来那张卡的 id；`vis` 是图上的节点。
 * 11-24 用户：「我放在右边的时候才应该在右边出现，我放在这里应该是上下调顺序」——
 * 1. 手在一张卡上（不是自己、不是自己后面的）→ 排进那张卡所在的那一排：手过了卡的中线排在它后面，没过排在它前面。
 * 2. 手在一张还没有后面节点的卡的后面那块空地上（竖排是下面，横排是右边，一张卡那么远）→ 接到它后面。
 * 3. 手在某一排的高度里、左右落在那一排的范围里（两头各多放一张拖着的卡那么远）→ 那一排的上一层，序照手左边有几张卡（不算自己）。
 *    好几排都够得着，挑离手最近的那一排。比最上面一排还高，也算最上面一排（成根）。
 * 11-26 用户：「这个识别区域极小，我放到这么明显的意图位置都没有对应的位置出来」——画布传进来的 `点` 是拖着的那张卡的中心，不是鼠标那一点；
 * 两头只多放半道缝时，卡挨着一排的头尾放，中心早出了那一排。
 * 挪完和原来一样（同一个上一层、同一个位置）→ null。
 */
export function 落点(点, { 果, 尺, 拖的, vis, 规格 = {} }) {
  if (!果?.pos || !拖的) return null;
  const 竖 = (果.方向 || '竖') !== '横';
  const 不能 = new Set(连下面(vis, 拖的));
  // 方案里的灰节点（段二）还没建出来：拖不动，也不能落到它们上面、不算进排位。
  // 队员（11-27）也不能当落点：它后面不接节点。
  for (const n of vis) if (n.灰 || n.队员) 不能.add(n.node_id);
  const byId = new Map(vis.map(n => [n.node_id, n]));
  const 我 = byId.get(拖的);
  if (!我 || 我.灰 || 我.队员) return null;
  const 盒 = id => { const p = 果.pos[id], n = byId.get(id); return p && n ? { x: p.x, y: p.y, w: 尺.宽(n), h: 尺.高(n) } : null; };
  const 交 = 竖 ? 点.x : 点.y, 深 = 竖 ? 点.y : 点.x;
  const 中点 = b => 竖 ? b.x + b.w / 2 : b.y + b.h / 2;
  const 组们 = (果.组们 || []).filter(组 => 组.上一层 === null || !不能.has(组.上一层))
    .map(组 => ({ ...组, 们: 组.们.filter(id => id === 拖的 || !byId.get(id)?.灰) })).filter(组 => 组.们.length);
  const 原上 = 我.上一层 ?? null;
  /** 排进 `组` 的第 `序` 个；和原来一样就算没挪。 */
  const 排进 = (组, 序) => 组.上一层 === 原上 && 组.们.indexOf(拖的) === 序 ? null : { 上一层: 组.上一层, 序 };
  const 序Of = 组 => 组.们.filter(id => id !== 拖的).filter(id => { const b = 盒(id); return b && 中点(b) < 交; }).length;
  // 1. 在卡上：排进那张卡的那一排
  for (const n of vis) {
    if (不能.has(n.node_id)) continue;
    const b = 盒(n.node_id);
    if (!b || 点.x < b.x || 点.x > b.x + b.w || 点.y < b.y || 点.y > b.y + b.h) continue;
    const 组 = 组们.find(组 => 组.们.includes(n.node_id));
    return 组 ? 排进(组, 序Of(组)) : null;
  }
  // 2. 在一张还没有后面节点的卡后面那块空地上：接到它后面
  const 层距 = (竖 ? 规格.层距 : 规格.横层距) ?? (竖 ? 56 : 72), 我深 = 竖 ? 尺.高(我) : 尺.宽(我);
  for (const n of vis) {
    if (不能.has(n.node_id)) continue;
    if (组们.some(组 => 组.上一层 === n.node_id && 组.们.some(id => id !== 拖的))) continue;
    const b = 盒(n.node_id);
    if (!b) continue;
    const 交起 = 竖 ? b.x : b.y, 交止 = 交起 + (竖 ? b.w : b.h), 深止 = 竖 ? b.y + b.h : b.x + b.w;
    if (交 >= 交起 && 交 <= 交止 && 深 > 深止 && 深 <= 深止 + 层距 + 我深) return n.node_id === 原上 ? null : { 上一层: n.node_id };
  }
  // 3. 在某一排（横排时是某一列）里：深＝往后长的方向，交＝同一层并排的方向。
  const 缝 = ((竖 ? 规格.列缝 : 规格.行缝) ?? (竖 ? 24 : 16)) + (竖 ? 尺.宽(我) : 尺.高(我)), 层余 = 层距 / 2;
  const 离 = 组 => Math.max(0, 组.交起 - 交, 交 - 组.交止);
  let 中 = 组们.filter(组 => 深 >= 组.深起 - 层余 && 深 <= 组.深起 + 组.深长 + 层余 && 离(组) <= 缝)
    .sort((a, b) => 离(a) - 离(b))[0];
  const 根组 = 组们.find(组 => 组.上一层 === null);
  if (!中 && 根组 && 深 <= 根组.深起 + 根组.深长) 中 = 根组;
  if (!中) return null;
  return 排进(中, 序Of(中));
}

/** 落点那一道条画在哪（图纸坐标）：那一排第 `序` 张卡前面的缝里；序在最后就在最后一张后面。竖排是竖条，横排是横条。 */
export function 竖条位(落, { 果, 尺, 拖的, vis, 规格 = {} }) {
  if (!落 || 落.序 == null) return null;
  const 竖 = (果.方向 || '竖') !== '横';
  const 组 = (果.组们 || []).find(组 => 组.上一层 === 落.上一层);
  if (!组) return null;
  const byId = new Map(vis.map(n => [n.node_id, n]));
  const 余 = 组.们.filter(id => id !== 拖的 && !byId.get(id)?.灰);
  const 半 = ((竖 ? 规格.列缝 : 规格.行缝) ?? (竖 ? 24 : 16)) / 2;
  const 起 = id => 竖 ? 果.pos[id].x : 果.pos[id].y, 止 = id => 起(id) + (竖 ? 尺.宽(byId.get(id)) : 尺.高(byId.get(id)));
  const c = !余.length ? 组.交起 - 半 : 落.序 < 余.length ? 起(余[落.序]) - 半 : 止(余[余.length - 1]) + 半;
  return 竖 ? { x: Math.round(c), y: 组.深起, h: 组.深长 } : { y: Math.round(c), x: 组.深起, w: 组.深长 };
}

/**
 * 虚座位（11-24 用户：「放在哪里哪里就出现一个虚的座位，让用户知道现在拖到哪里了」）：松手以后它会坐在哪，画成和它一样大的一张虚卡（图纸坐标）。
 * 回 `{ x, y, w, h, 让: [{ id, dx, dy }] }`；`让` 是给虚座位腾地方要挪开的卡（插进一排时，后面的卡连同它们后面的节点往后让一个位子）。
 * - 落在一张卡上（挪到它后面、排最后）：它后面已经有节点，就坐在那一排最后一张的后面；还没有，就坐在它正后面一层、和它对齐。
 * - 落在一排里第 `序` 个：坐在原来第 `序` 张卡的位置，那张和它右边（横排是下边）的都让开。
 */
export function 虚座位(落, { 果, 尺, 拖的, vis, 规格 = {} }) {
  if (!落 || !果?.pos) return null;
  const 竖 = (果.方向 || '竖') !== '横';
  const byId = new Map(vis.map(n => [n.node_id, n]));
  const 我 = byId.get(拖的);
  if (!我) return null;
  const w = 尺.宽(我), h = 尺.高(我), 我交 = 竖 ? w : h;
  const 缝 = (竖 ? 规格.列缝 : 规格.行缝) ?? (竖 ? 24 : 16), 层距 = (竖 ? 规格.层距 : 规格.横层距) ?? (竖 ? 56 : 72);
  const 盒 = id => { const p = 果.pos[id], n = byId.get(id); return p && n ? { x: p.x, y: p.y, w: 尺.宽(n), h: 尺.高(n) } : null; };
  const 起 = b => 竖 ? b.x : b.y, 止 = b => 竖 ? b.x + b.w : b.y + b.h;
  const 座 = (交, 深) => 竖 ? { x: Math.round(交), y: Math.round(深), w, h } : { x: Math.round(深), y: Math.round(交), w, h };
  const 组Of = 上 => (果.组们 || []).find(组 => 组.上一层 === 上);
  const 余Of = 组 => (组?.们 || []).filter(id => id !== 拖的 && !byId.get(id)?.灰 && 果.pos[id]);
  if (落.序 == null) {
    const 父 = 盒(落.上一层);
    if (!父) return null;
    const 组 = 组Of(落.上一层), 余 = 余Of(组);
    if (余.length) return { ...座(止(盒(余[余.length - 1])) + 缝, 组.深起), 让: [] };
    const 中 = 竖 ? 父.x + 父.w / 2 : 父.y + 父.h / 2;
    return { ...座(中 - 我交 / 2, (竖 ? 父.y + 父.h : 父.x + 父.w) + 层距), 让: [] };
  }
  const 组 = 组Of(落.上一层 ?? null);
  if (!组) return null;
  const 余 = 余Of(组);
  // 同一排里调顺序：它原来那个位子合上（后面的往前补），再给虚座位让开一个位子；看上去就是在换位置。
  const 移 = 我交 + 缝, 原位 = 组.们.indexOf(拖的), 同排 = 原位 >= 0 && 果.pos[拖的];
  const 补 = id => 同排 && 起(盒(id)) > 起(盒(拖的)) ? -移 : 0;
  const 交 = !余.length ? 组.交起 : 落.序 < 余.length ? 起(盒(余[落.序])) + 补(余[落.序]) : 止(盒(余[余.length - 1])) + 补(余[余.length - 1]) + 缝;
  const 让 = [];
  const 不动 = new Set(连下面(vis, 拖的));
  余.forEach((id, k) => {
    const d = 补(id) + (k >= 落.序 ? 移 : 0);
    if (d) for (const 跟 of 连下面(vis, id)) if (!不动.has(跟)) 让.push(竖 ? { id: 跟, dx: d, dy: 0 } : { id: 跟, dx: 0, dy: d });
  });
  return { ...座(交, 组.深起), 让 };
}

/**
 * 装到图纸的 stage 上。`缩放()` 给镜头倍数；`挪(编号, { 上一层, 序? })` 发 挪节点，成了 resolve；
 * `跟线(开)` 拖着时让连线跟着砖走。每次画完调一次 `摆({ 果, 尺, vis })`。
 */
export function 创建拖节点({ stage, 缩放 = () => 1, 挪, 跟线 = () => {}, 规格 = () => ({}) }) {
  let 现 = { 果: null, 尺: null, vis: [] }, 拖 = null, 等 = null;
  const 慢 = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 虚座位：一张和拖着的卡一样大的虚线卡，落点变了就滑过去；插进一排时后面的卡让开（`bpc-make-room`）。
  const 座 = document.createElement('div');
  座.className = 'bpc-drop-seat';
  座.setAttribute('aria-hidden', 'true');
  let 让开的 = [], 座键 = '';
  const 砖Of = id => [...stage.querySelectorAll('.nbrick')].find(el => el.dataset.brick === id);
  const 场 = 拖的 => ({ ...现, 拖的: 拖的 ?? 拖?.id, 规格: 规格() });
  function 标(落, 拖的) {
    for (const el of stage.querySelectorAll('.bpc-drop-target')) el.classList.remove('bpc-drop-target');
    const 位 = 落 ? 虚座位(落, 场(拖的)) : null;
    const 键 = 位 ? `${位.x},${位.y},${位.w},${位.h}` : '';
    if (落?.序 == null && 落) 砖Of(落.上一层)?.classList.add('bpc-drop-target');
    // 让开的卡：这一次不用让的先回原位，要让的挪过去。
    const 要让 = new Map((位?.让 || []).map(r => [r.id, r]));
    for (const el of 让开的) if (!要让.has(el.dataset.brick)) { el.style.transform = ''; el.classList.remove('bpc-make-room'); }
    让开的 = [];
    for (const [id, r] of 要让) { const el = 砖Of(id); if (!el) continue; el.classList.add('bpc-make-room'); el.style.transform = `translate3d(${r.dx}px,${r.dy}px,0)`; 让开的.push(el); }
    if (!位) { 座.remove(); 座键 = ''; return; }
    if (键 === 座键 && 座.isConnected) return;
    const 新 = !座.isConnected;
    座.style.cssText = `left:${位.x}px;top:${位.y}px;width:${位.w}px;height:${位.h}px`;
    if (新) { 座.classList.remove('is-on'); stage.appendChild(座); void 座.offsetWidth; }
    座.classList.add('is-on');
    座键 = 键;
  }
  // 卡外的加号、收起钮（12-02 用户：「拖动节点的时候……按钮总是慢半拍……能不能让按钮在拖动的时候消失，拖动到位的时候浮现，没有移动的过程」）：
  // 放下时卡已经在新位置（让位的卡拖着时就让好了），钮只藏到这一版摆完就出来，不滑、0.1s 淡入（12-02 又：「卡停稳之后直接出来，不要等」「淡入淡出有，速度快一点就行」）；
  // 没放成、卡弹回原位的，等弹回那 .28s。
  let 显钮 = 0;
  function 收(els, { 回 = false } = {}) {
    标(null);
    stage.classList.remove('bpc-dragging');
    stage.classList.add('bpc-drag-settle');
    clearTimeout(显钮);
    // 放成了：这一版的钮位置是紧接着在同一次重画里摆的，等这次重画跑完（下一个 0ms）再亮。
    显钮 = setTimeout(() => stage.classList.remove('bpc-drag-settle'), 回 && !慢() ? 300 : 0);
    for (const el of els) {
      if (回 && !慢()) {
        el.classList.add('bpc-settle'); el.style.transform = '';
        setTimeout(() => el.classList.remove('bpc-settle', 'bpc-lift', 'bpc-shift'), 300);
      } else { el.classList.remove('bpc-lift', 'bpc-shift', 'bpc-settle'); el.style.transform = ''; }
    }
    setTimeout(() => 跟线(false), 回 && !慢() ? 320 : 0);
  }

  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0 || 等 || e.target.closest('button, a, input, textarea, select, details, form')) return;
    const 砖 = e.target.closest('.nbrick');
    // 队员（11-27，节点自己开的子 agent）拖不动：用户「只能删除或者开始暂停」。
    if (!砖 || !现.vis.some(n => n.node_id === 砖.dataset.brick && !n.灰 && !n.队员)) return;
    拖 = { id: 砖.dataset.brick, 砖, x: e.clientX, y: e.clientY, 起: false, pid: e.pointerId, 落: null };
  });
  stage.addEventListener('pointermove', e => {
    if (!拖 || e.pointerId !== 拖.pid) return;
    if (!拖.起) {
      if (Math.hypot(e.clientX - 拖.x, e.clientY - 拖.y) < 6) return;
      拖.起 = true;
      try { 拖.砖.setPointerCapture(e.pointerId); } catch {}
      拖.els = 连下面(现.vis, 拖.id).map(砖Of).filter(Boolean);
      for (const el of 拖.els) el.classList.add(el === 拖.砖 ? 'bpc-lift' : 'bpc-shift');
      跟线(true);
      // 卡下面的小加号不跟着卡走，拖着时先藏起来，免得留在原地看着像空位。
      stage.classList.add('bpc-dragging');
    }
    const z = 缩放() || 1, dx = (e.clientX - 拖.x) / z, dy = (e.clientY - 拖.y) / z;
    for (const el of 拖.els) el.style.transform = `translate3d(${dx}px,${dy}px,0)`;
    // 照拖着的那张卡的中心判落在哪（用户看的是卡压到了哪，不是鼠标在卡上的哪一点）；量不到卡就照手。
    const 图 = stage.getBoundingClientRect(), 原 = 现.果?.pos?.[拖.id], 我 = 现.vis.find(n => n.node_id === 拖.id);
    const 点 = 原 && 我 && 现.尺 ? { x: 原.x + dx + 现.尺.宽(我) / 2, y: 原.y + dy + (现.尺.本高 ? 现.尺.本高(我) : 现.尺.高(我)) / 2 }
      : { x: (e.clientX - 图.left) / z, y: (e.clientY - 图.top) / z };
    拖.落 = 落点(点, 场());
    标(拖.落, 拖.id);
  });
  const 放下 = e => {
    if (!拖 || e.pointerId !== 拖.pid) return;
    const 手 = 拖;
    拖 = null;
    if (!手.起) return;
    // 拖过就不算点：吞掉这次松手后的 click（不进对话）。
    const 吞 = ev => { ev.stopPropagation(); ev.preventDefault(); };
    window.addEventListener('click', 吞, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', 吞, true), 0);
    if (e.type === 'pointercancel' || !手.落) { 收(手.els, { 回: true }); return; }
    // 松手以后虚座位和让开的卡先留着，等新的一版画出来（`摆`）再一起收，免得先弹回去再挪过去。
    等 = { els: 手.els, id: 手.id, 落: 手.落 };
    const 本 = 等;
    const 退 = () => { if (等 !== 本) return; 等 = null; 收(本.els, { 回: true }); };
    Promise.resolve(挪(手.id, 手.落)).then(() => setTimeout(退, 2000), error => { 退(); window.alert?.(error?.message || String(error)); });
  };
  stage.addEventListener('pointerup', 放下);
  stage.addEventListener('pointercancel', 放下);

  /** 每次画完：挪成了（新的一版里它的上一层变了、或排位变了）就原地收尾，砖已经在新位置。 */
  function 摆(果) {
    现 = { ...现, ...果 };
    if (!等) return;
    const n = 现.vis.find(x => x.node_id === 等.id);
    if (!n) { const els = 等.els; 等 = null; 收(els); return; }
    const 组 = (现.果?.组们 || []).find(g => g.上一层 === (等.落.上一层 ?? null));
    const 到了 = (n.上一层 ?? null) === (等.落.上一层 ?? null) && (等.落.序 == null || 组?.们.indexOf(等.id) === 等.落.序);
    if (到了) { const els = 等.els; 等 = null; 收(els); }
  }
  return { 摆 };
}
