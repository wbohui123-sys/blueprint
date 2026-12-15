// 拖动（自由蓝图设计稿第四节；横排时同一层是一列，排先后照上下）：「拖动就是拖动，就是系统节点图的系统运维的那个结构变了」）：
// 拖到另一张卡上＝挪到它后面（排在最后）；拖到最上面一排＝成又一个根；拖到同一排两张卡之间＝排先后。它后面的节点跟着走。
// 拖动只改图上的结构（POST 挪节点），节点不停、不重开。照 DESIGN_GUIDE「拖动跟手，停下再吸附」：拿起来离纸，整棵子树跟着手走，
// 落点那张卡描一圈、或两张卡之间亮一道竖条；松手滑过去，等新的一版画出来原地换成真位置；没挪成就滑回去。
import { 连下面 } from './台树.js';
import { 译 } from '../../../viewer/界面语言.js';

const 能排位 = 节 => !!节 && !节.灰 && !节.队员;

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
  if (!能排位(我)) return null;
  const 盒 = id => { const p = 果.pos[id], n = byId.get(id); return p && n ? { x: p.x, y: p.y, w: 尺.宽(n), h: 尺.高(n) } : null; };
  const 交 = 竖 ? 点.x : 点.y, 深 = 竖 ? 点.y : 点.x;
  const 中点 = b => 竖 ? b.x + b.w / 2 : b.y + b.h / 2;
  const 组们 = (果.组们 || []).filter(组 => 组.上一层 === null || !不能.has(组.上一层))
    .map(组 => ({ ...组, 们: 组.们.filter(id => id === 拖的 || !byId.get(id)?.灰) })).filter(组 => 组.们.length);
  const 原上 = 我.上一层 ?? null;
  /** 排进 `组` 的第 `序` 个；和原来一样就算没挪。 */
  const 排进 = (组, 序) => 组.上一层 === 原上 && 组.们.filter(id => 能排位(byId.get(id))).indexOf(拖的) === 序 ? null : { 上一层: 组.上一层, 序 };
  const 序Of = 组 => 组.们.filter(id => id !== 拖的 && 能排位(byId.get(id))).filter(id => { const b = 盒(id); return b && 中点(b) < 交; }).length;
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
  const 余 = 组.们.filter(id => id !== 拖的 && 能排位(byId.get(id)));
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
  const 组 = (果.组们 || []).find(组 => 组.上一层 === (落.上一层 ?? null));
  const 余 = (组?.们 || []).filter(id => id !== 拖的 && !byId.get(id)?.灰 && 盒(id));
  if (落.序 == null && !余.length) {
    const 父 = 盒(落.上一层);
    if (!父) return null;
    const 中 = 竖 ? 父.x + 父.w / 2 : 父.y + 父.h / 2;
    return { ...座(中 - 我交 / 2, (竖 ? 父.y + 父.h : 父.x + 父.w) + 层距), 让: [] };
  }
  if (!组) return null;
  // 队员始终排在正式节点后面。预览保留它们的卡位，提交的序号只算正式节点。
  const 序 = Math.min(落.序 ?? Infinity, 余.filter(id => 能排位(byId.get(id))).length);
  // 同一排里调顺序：它原来那个位子合上（后面的往前补），再给虚座位让开一个位子；看上去就是在换位置。
  const 移 = 我交 + 缝, 原位 = 组.们.indexOf(拖的), 同排 = 原位 >= 0 && 果.pos[拖的];
  const 补 = id => 同排 && 起(盒(id)) > 起(盒(拖的)) ? -移 : 0;
  const 交 = !余.length ? 组.交起 : 序 < 余.length ? 起(盒(余[序])) + 补(余[序]) : 止(盒(余[余.length - 1])) + 补(余[余.length - 1]) + 缝;
  const 让 = [];
  const 不动 = new Set(连下面(vis, 拖的));
  余.forEach((id, k) => {
    const d = 补(id) + (k >= 序 ? 移 : 0);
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
  const 生命周期 = new AbortController();
  const 慢 = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const 座 = document.createElement('div');
  座.className = 'bpc-drop-seat';
  座.setAttribute('aria-hidden', 'true');
  const 提示 = document.createElement('span');
  提示.className = 'bpc-team-drag-note';
  提示.setAttribute('role', 'status');
  let 砖们 = new Map(), 让开的 = new Map(), 描框 = null, 上次预览 = null;
  let 帧 = 0, 等待计时 = 0, 显钮 = 0, 提示计时 = 0, 回完 = null;
  const 场 = 手 => ({ ...现, 拖的: 手.id, 规格: 规格() });

  function 标(手) {
    const 落 = 手?.落, 目标 = 落?.序 == null && 落 ? 砖们.get(落.上一层) : null;
    if (描框 !== 目标) {
      描框?.classList.remove('bpc-drop-target');
      目标?.classList.add('bpc-drop-target');
      描框 = 目标;
    }
    const 键 = 落 ? JSON.stringify([手.id, 落.上一层, 落.序]) : '';
    if (上次预览?.现 === 现 && 上次预览.键 === 键) return 上次预览.位;
    const 位 = 落 ? 虚座位(落, 场(手)) : null;
    上次预览 = { 现, 键, 位 };
    const 要让 = new Map();
    for (const { id, dx, dy } of 位?.让 || []) {
      const el = 砖们.get(id);
      if (el) 要让.set(el, `translate3d(${dx}px,${dy}px,0)`);
    }
    for (const el of 让开的.keys()) if (!要让.has(el)) {
      el.style.transform = '';
      el.classList.remove('bpc-make-room');
    }
    for (const [el, transform] of 要让) if (让开的.get(el) !== transform) {
      el.classList.add('bpc-make-room');
      el.style.transform = transform;
    }
    让开的 = 要让;
    if (位) {
      座.style.cssText = `left:${位.x}px;top:${位.y}px;width:${位.w}px;height:${位.h}px`;
      if (!座.isConnected) stage.appendChild(座);
      座.classList.add('is-on');
    } else 座.remove();
    return 位;
  }

  function 显示提示(手) {
    const 卡 = 砖们.get(手.id);
    if (!卡) return;
    clearTimeout(提示计时);
    const 视口 = stage.closest('.bpc-viewport');
    提示.toggleAttribute('data-below', !!视口 && 卡.getBoundingClientRect().top - 视口.getBoundingClientRect().top < 36);
    提示.textContent = 译('team 节点无法拖动');
    卡.appendChild(提示);
    提示计时 = setTimeout(() => 提示.remove(), 1600);
  }

  function 跟手(手) {
    const transform = `translate3d(${手.dx}px,${手.dy}px,0)`;
    for (const [id, el] of 手.砖们) {
      el.classList.add(id === 手.id ? 'bpc-lift' : 'bpc-shift');
      if (el.style.transform !== transform) el.style.transform = transform;
    }
  }

  function 收(手, 退回 = false) {
    标(null);
    stage.classList.remove('bpc-dragging');
    stage.classList.add('bpc-drag-settle');
    clearTimeout(显钮);
    const 顺 = 退回 && !慢();
    for (const el of 手.砖们.values()) {
      if (顺) el.classList.add('bpc-settle');
      else el.classList.remove('bpc-lift', 'bpc-shift');
      el.style.transform = '';
    }
    回完 = () => {
      clearTimeout(显钮);
      for (const el of 手.砖们.values()) el.classList.remove('bpc-settle', 'bpc-lift', 'bpc-shift');
      stage.classList.remove('bpc-drag-settle');
      跟线(false);
      回完 = null;
    };
    显钮 = setTimeout(回完, 顺 ? 300 : 0);
  }

  function 更新拖动(手) {
    const 卡 = 现.vis.find(n => n.node_id === 手.id), 原 = 现.果?.pos?.[手.id];
    if (!原 || !卡 || !现.尺) { 手.落 = null; 标(手); return; }
    const z = 缩放() || 1;
    手.dx = (手.到x - 手.x) / z;
    手.dy = (手.到y - 手.y) / z;
    跟手(手);
    const { 宽, 高, 本高 = 高 } = 现.尺;
    手.落 = 落点({ x: 原.x + 手.dx + 宽(卡) / 2, y: 原.y + 手.dy + 本高(卡) / 2 }, 场(手));
    标(手);
  }

  function 刷新砖(手) {
    手.砖们 = new Map(连下面(现.vis, 手.id).map(id => [id, 砖们.get(id)]).filter(([, el]) => el));
  }

  function 清手() {
    const 手 = 拖;
    拖 = null;
    cancelAnimationFrame(帧);
    帧 = 0;
    手.监听.abort();
    if (stage.hasPointerCapture(手.pid)) stage.releasePointerCapture(手.pid);
    return 手;
  }

  function 结束等待(退回) {
    const 手 = 等;
    等 = null;
    clearTimeout(等待计时);
    收(手, 退回);
  }

  function 放下(e, 提交 = false) {
    if (!拖 || (e.pointerId != null && e.pointerId !== 拖.pid)) return;
    const 手 = 清手();
    if (!手.起) return;
    if (e.type === 'pointerup') {
      // 只拦截这次拖动紧接着产生的 click。按一下卡片仍然会打开对话。
      const 吞 = ev => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', 吞, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', 吞, true), 0);
    }
    if (手.队员) return;
    if (提交) {
      手.到x = e.clientX;
      手.到y = e.clientY;
      更新拖动(手);
    }
    const 位 = 提交 && 标(手);
    if (!位) { 收(手, true); return; }
    // 松手就吸附到预览座位。后台确认或回滚前，鼠标的后续移动不再推动卡片。
    const 原 = 现.果.pos[手.id];
    手.dx = 位.x - 原.x;
    手.dy = 位.y - 原.y;
    跟手(手);
    等 = 手;
    等待计时 = setTimeout(() => 结束等待(true), 4000);
    void Promise.resolve(挪(手.id, 手.落)).then(果 => {
      if (等 === 手 && 果?.挪了 === false) 结束等待(true);
    }, error => {
      if (等 !== 手) return;
      结束等待(true);
      window.alert?.(error?.message || String(error));
    });
  }

  function 移动(e) {
    const 手 = 拖;
    if (e.pointerId !== 手?.pid) return;
    if (!(e.buttons & 1)) { 放下(e); return; }
    if (!手.起) {
      if (Math.hypot(e.clientX - 手.x, e.clientY - 手.y) < 6) return;
      手.起 = true;
      // 画布可因节点状态更新重建卡片，把指针捕获放在常驻的舞台上。
      try { stage.setPointerCapture(手.pid); } catch {}
      if (手.队员) { 显示提示(手); return; }
      回完?.();
      刷新砖(手);
      stage.classList.add('bpc-dragging');
      跟线(true);
    }
    if (手.队员) return;
    手.到x = e.clientX;
    手.到y = e.clientY;
    if (!帧) 帧 = requestAnimationFrame(() => { 帧 = 0; 更新拖动(手); });
  }

  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0 || 拖 || e.target.closest('button, a, input, textarea, select, details, form')) return;
    const 砖 = e.target.closest('.nbrick');
    const 节 = 现.vis.find(n => n.node_id === 砖?.dataset.brick);
    if (!节 || 节.灰 || (等 && !节.队员)) return;
    // 避免浏览器把从卡片正文开始的手势当成文字选择。
    e.preventDefault();
    const 监听 = new AbortController();
    拖 = { id: 节.node_id, 队员: !!节.队员, x: e.clientX, y: e.clientY, 起: false, pid: e.pointerId, 落: null, 监听 };
    const 选项 = { capture: true, signal: 监听.signal };
    window.addEventListener('pointermove', 移动, 选项);
    window.addEventListener('pointerup', e => 放下(e, true), 选项);
    window.addEventListener('pointercancel', e => 放下(e), 选项);
    window.addEventListener('blur', e => 放下(e), { signal: 监听.signal });
    stage.addEventListener('lostpointercapture', e => { if (e.target === stage) 放下(e); }, 选项);
  }, { signal: 生命周期.signal });

  function 摆(结果) {
    const 换项目 = 现.project !== 结果.project;
    现 = 结果;
    if (换项目 || (拖 && !现.vis.some(n => n.node_id === 拖.id))) {
      if (拖) 放下({ type: 'reset' });
      if (换项目) {
        if (等) 结束等待(false);
        提示.remove();
      }
    }
    砖们 = new Map([...stage.querySelectorAll(':scope > .nbrick')].map(el => [el.dataset.brick, el]));
    if (拖?.起 && !拖.队员) {
      刷新砖(拖);
      更新拖动(拖);
    }
    if (!等) return;
    const n = 现.vis.find(x => x.node_id === 等.id);
    const 组 = 现.果?.组们.find(g => g.上一层 === (等.落.上一层 ?? null));
    const 正式 = new Set(现.vis.filter(能排位).map(n => n.node_id));
    const 序 = 组?.们.filter(id => 正式.has(id)).indexOf(等.id);
    const 到了 = n && (n.上一层 ?? null) === (等.落.上一层 ?? null) && (等.落.序 == null || 序 === 等.落.序);
    if (!n || 到了) { 结束等待(false); return; }
    刷新砖(等);
    跟手(等);
    标(等);
  }

  function 清理() {
    生命周期.abort();
    if (拖) 放下({ type: 'reset' });
    if (等) 结束等待(false);
    回完?.();
    clearTimeout(提示计时);
    提示.remove();
  }
  return { 摆, 清理, 拖着: () => !!(拖?.起 && !拖.队员) || !!等 };
}
