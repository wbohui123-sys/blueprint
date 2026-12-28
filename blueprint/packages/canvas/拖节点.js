// 松手只提交指针所在目标卡的四边落点。
import { 连下面, 排台树, 台树规格, 自由落位, 收起树, 并行排位 } from './台树.js';
import { 局部落位, 同层预排 } from './局部排版.js';
import { 拖动空位Of } from './独立摆放.js';
import { 读取拖放关系, 计算图纸拖放, 拖放位置 } from '../defaults/src/内核/图纸拖放.js';
import { 图纸关系, 图纸层序, 图纸独占后续 } from '../defaults/src/内核/图纸关系.js';
import { 译 } from '../../../viewer/界面语言.js';

const 能排位 = 节 => !!节 && !节.灰 && !节.队员;
const 在树框内 = (点, 框) => 点.x >= 框.x && 点.x <= 框.x + 框.w && 点.y >= 框.y && 点.y <= 框.y + 框.h;
const 相撞 = (甲, 乙) => 甲.x < 乙.x + 乙.w && 乙.x < 甲.x + 甲.w && 甲.y < 乙.y + 乙.h && 乙.y < 甲.y + 甲.h;
const 卡盒Of = (节点, 点, 尺) => ({ ...点, w: 尺.宽(节点), h: (尺.本高 ?? 尺.高)(节点) });

// 旧服务可改变节点关系，但不给普通根写位置。仅在它明确拒绝摆放时把坐标记在本机。
const 旧坐标键 = 项目 => 'blueprint.canvas.legacyPositions.' + 项目;
function 旧版坐标(项目) {
  try { return new Map(JSON.parse(localStorage.getItem(旧坐标键(项目)) || '[]')); }
  catch { return new Map(); }
}
export function 记旧版坐标(项目, 编号, 位置) {
  const 们 = 旧版坐标(项目);
  if (!位置 && !们.size) return;
  if (位置) 们.set(编号, 位置);
  else if (编号 == null) 们.clear();
  else if (!们.delete(编号)) return;
  if (们.size) localStorage.setItem(旧坐标键(项目), JSON.stringify([...们]));
  else localStorage.removeItem(旧坐标键(项目));
}
export function 补旧版坐标(树) {
  const 们 = 旧版坐标(树.project);
  if (们.size) for (const n of 树.nodes) {
    const p = 们.get(n.node_id);
    if (!n.上一层 && n.独立摆放?.x == null && Number.isSafeInteger(p?.x) && Number.isSafeInteger(p?.y)) n.独立摆放 = p;
  }
  return 树;
}

function 拖放关系Of(场, 落) {
  try {
    const { 果, 全图, vis, 拖的 } = 场;
    const 原图 = 读取拖放关系(全图?.nodes ?? vis, 全图?.连线们 ?? 果.连线们);
    return 计算图纸拖放(原图, 拖的, 落);
  } catch {
    return null;
  }
}

function 供排版的图(全部, 原线们, 计划) {
  const 关系 = new Map(计划.节点们.map(n => [n.node_id, n]));
  const 位置 = 拖放位置(计划, 全部);
  return {
    nodes: 全部.map(n => 关系.has(n.node_id) ? { ...n, ...关系.get(n.node_id), ...位置.get(n.node_id) } : n),
    连线们: [...计划.连线们, ...原线们.filter(l => !关系.has(l.从) || !关系.has(l.到))],
  };
}

// 整树按连通成员移动，分支按独有的后代移动。
export function 拖动范围({ 果, vis, 拖的, 全图 }) {
  const 节们 = 全图?.nodes || vis, 我 = 节们.find(n => n.node_id === 拖的);
  const { 组员 } = 并行排位(节们);
  const 余母 = 组员(拖的).find(id => id !== 拖的);
  const 正式 = new Set(节们.filter(能排位).map(n => n.node_id));
  const 线们 = 全图?.连线们 ?? 果.连线们;
  const 分支 = 全图?.直连编辑 ? 图纸独占后续(线们.filter(({ 到 }) => 正式.has(到)), 拖的) : new Set(连下面(节们, 拖的));
  const 队员们 = new Map();
  for (const n of 节们) if (n.队员) {
    if (!队员们.has(n.上一层)) 队员们.set(n.上一层, []);
    队员们.get(n.上一层).push(n.node_id);
  }
  for (const id of 分支) for (const 队员 of 队员们.get(id) ?? []) 分支.add(队员);
  const 随支 = new Set([...分支].filter(id => 正式.has(id)));
  const 跨支 = (从, 到) => 分支.has(从) !== 分支.has(到);
  const 需拆开 = 我.上一层 != null || (!全图?.直连编辑 && !!余母) || 线们.some(({ 从, 到 }) => 跨支(从, 到));
  return { 随支, 分支, 需拆开 };
}

// 卡内按卡片比例分为四区，卡外只有贴着边的窄区可命中。
const 落点边们 = [
  { 边: 'right', 轴: 'x', 后: true },
  { 边: 'bottom', 轴: 'y', 后: true },
  { 边: 'left', 轴: 'x', 后: false },
  { 边: 'top', 轴: 'y', 后: false },
];
const 边外 = 26;

// 跨图或跨层的并排也会有同层目标，但会更换上游，仍按改线处理。
function 只换序(计划) {
  return !!计划?.落点.同层目标 && !计划.加线.length && !计划.删线.length;
}

export function 命中接入(指针, 场) {
  const { 果, 尺, 拖的, vis } = 场;
  const 我 = vis.find(n => n.node_id === 拖的);
  if (!果?.pos?.[拖的] || !能排位(我)) return null;
  const 范围 = 场.范围 ?? 拖动范围(场);
  let 最近, 卡内;
  for (const n of vis) {
    if (n.node_id === 拖的 || !果.pos[n.node_id]) continue;
    const 盒 = 卡盒Of(n, 果.pos[n.node_id], 尺);
    if (指针.x < 盒.x - 边外 || 指针.x > 盒.x + 盒.w + 边外
        || 指针.y < 盒.y - 边外 || 指针.y > 盒.y + 盒.h + 边外) continue;
    const 里面 = 在树框内(指针, 盒);
    // 有遮挡时先取最上面的卡片，占着的正文不会透到下一张卡的边上。
    if (里面) 卡内 = n;
    let 近边;
    for (const { 边, 轴: 边轴, 后 } of 落点边们) {
      const [深, 交, 长, 宽] = 边轴 === 'x' ? [指针.x - 盒.x, 指针.y - 盒.y, 盒.w, 盒.h]
        : [指针.y - 盒.y, 指针.x - 盒.x, 盒.h, 盒.w];
      const 离边 = 后 ? 深 - 长 : -深;
      if (!里面 && (交 < 0 || 交 > 宽 || 离边 < 0 || 离边 > 边外)) continue;
      const 距 = Math.abs(离边) / (里面 ? 长 : 1);
      if (!近边 || 距 < 近边.距) 近边 = { n, 边, 后, 距 };
    }
    if (里面) 最近 = 近边;
    else if (!卡内 && 近边 && (!最近 || 近边.距 < 最近.距 || (近边.距 === 最近.距 && 近边.后 && !最近.后))) 最近 = 近边;
  }
  if (!最近) return null;

  const { n, 边 } = 最近;
  const 命中卡 = n.node_id;
  const 命中 = { 命中卡, 边 };
  const 回原位 = { ...命中, 回原位: true };
  if (!能排位(n) || 范围.分支.has(命中卡)) return 回原位;
  const 计划 = (场.计划Of ?? (落 => 拖放关系Of(场, 落)))(关系落点Of(命中, 果.方向, 场.全图?.直连编辑));
  if (计划?.落点.根旁) return { ...命中, ...计划.落点 };
  // 整理或手调后，显示顺序可能已与业务顺序不同。
  const 可插入 = 果.记录 && 场.全图?.直连编辑 && 只换序(计划);
  if (!计划 || (!可插入 && 计划.拖放验证.之前 === 计划.拖放验证.之后)) return 回原位;
  const 源 = 计划.节点们.find(x => x.node_id === 拖的);
  return { ...命中, ...计划.落点, ...(计划.落点.同层目标 ? { 上一层: 源.上一层, 序: 源.序 } : {}) };
}

const 横向落点 = { left: '上游', right: '下游', top: '并排前', bottom: '并排后' };
const 竖向落点 = { top: '上游', bottom: '下游', left: '并排前', right: '并排后' };
function 关系落点Of({ 命中卡, 边, 上一层, 序, ...意图 }, 方向, 直连) {
  if (命中卡 && 边) return { ...(直连 ? { 直连: true } : {}), 目标: 命中卡, 方向: (方向 === '横' ? 横向落点 : 竖向落点)[边] };
  return 意图.同层目标 ? 意图 : { ...意图, 上一层, 序 };
}

/** 用松手后的树排版预览。接入另一棵树时保留目标根的位置，避免它补到被拖走的树原来的位置。 */
export function 虚座位(落, 场) {
  const { 果, 尺, 拖的, vis, 规格 = 台树规格 } = 场;
  if (!落 || 落.回原位 || !果?.pos) return null;
  const 我 = vis.find(n => n.node_id === 拖的);
  if (!我) return null;
  const w = 尺.宽(我), h = 尺.本高?.(我) ?? 尺.高(我);
  const 范围 = 场.范围 ?? 拖动范围(场);
  const 关系落点 = 关系落点Of(落, 果.方向, 场.全图?.直连编辑);
  const 计划 = (场.计划Of ?? (意图 => 拖放关系Of(场, 意图)))(关系落点);
  if (!计划) return null;
  const 根换序 = 落.上一层 === null && 落.序 != null;
  const 目标 = 落.并行目标 ?? 落.原母 ?? 落.插在前面 ?? 落.上一层 ?? 落.命中卡;
  const 框 = 果.分支框们.find(b => b.们.includes(目标));
  if (!框) return null;
  const 全部 = 场.全图?.nodes ?? vis, 原线们 = 场.全图?.连线们 ?? 果.连线们;
  const { nodes, 连线们: 线们 } = 供排版的图(全部, 原线们, 计划);
  const 仍收起 = new Set(场.收起们), 展开 = [];
  const 新组位 = 并行排位(nodes);
  const 母们 = 根换序 ? [] : 新组位.组员(目标);
  if (!落.插在前面 && !(果.记录 && 关系落点.直连 && 只换序(计划))) for (const id of 母们) if (仍收起.delete(id)) 展开.push(id);
  if (场.全图?.直连编辑 && 落.插在前面 && 仍收起.delete(拖的)) 展开.push(拖的);
  if ((落.并行目标 || 落.插在前面) && 仍收起.delete(拖的)) 展开.push(拖的);
  const 预排图 = 收起树({ nodes, 连线们: 线们, 直连编辑: 场.全图?.直连编辑 }, 仍收起);
  const 预排 = 预排图.nodes;
  if (果.记录 && 关系落点.直连) {
    const 意图 = { ...关系落点, 编号: 拖的, 分支: 范围.分支 };
    const 提交 = { 意图, 展开, 根位置们: [], 关系落点, 拖放验证: 计划.拖放验证 };
    // 改线时仅需确认关系。换序仍需检查同层能否放下，松手后沿用计算好的位置。
    if (场.只标边 && !只换序(计划)) return 提交;
    const 原 = 果.记录.卡们, 参数 = { ...规格, 方向: 果.方向 };
    let pos;
    if (只换序(计划)) {
      const 可让 = new Set(vis.filter(n => 能排位(n) && 果.归属.get(n.node_id) === 果.归属.get(拖的)).map(n => n.node_id));
      pos = 同层预排(原, 参数, 意图, 线们, id => 可让.has(id));
      if (!pos) return null;
      意图.同层插入 = { 原, pos, 可让, 之后: 计划.拖放验证.之后 };
      if (场.只标边) return 提交;
    } else {
      const 旧 = {};
      for (const { node_id: id } of 预排) {
        const p = 原[id] ?? 果.记录.收纳?.[id];
        if (p) 旧[id] = p;
      }
      pos = 局部落位(预排, 预排图.连线们, 尺, 参数, 旧, 意图, { 全线: 线们, 记录: 果.记录 });
    }
    const 让 = vis.flatMap(({ node_id: id }) => {
      if (范围.分支.has(id) || !果.pos[id] || !pos[id]) return [];
      const dx = pos[id].x - 果.pos[id].x, dy = pos[id].y - 果.pos[id].y;
      return dx || dy ? [{ id, dx, dy }] : [];
    });
    const 同行落位 = new Map([...范围.分支].filter(id => pos[id]).map(id => [id, pos[id]]));
    const 图线 = 预排图.连线们.filter(l => pos[l.从] && pos[l.到]).map(l => ({ ...l, 竖: 果.方向 === '竖', 色: 'ink' }));
    return { ...提交, ...pos[拖的], w, h, 让, 图线, 根: 果.归属.get(框.根),
      有接线: 图线.some(l => l.从 === 拖的 || l.到 === 拖的), 同行落位 };
  }
  const 排版 = () => 排台树(预排, 尺, { ...台树规格, ...规格, 方向: 果.方向 }, 线们);
  let 排 = 排版(), 目标根位置;
  const 根位置们 = [];
  const 接在新一层 = 落.插在前面 && !落.并行目标 && !落.原母;
  const 仍在根层 = 预排.find(n => n.node_id === 框.根)?.上一层 == null;
  const 其余母 = 并行排位(全部).组员(框.根).find(id => id !== 拖的);
  const 根号 = 接在新一层 ? 拖的 : 并行排位(预排).代表(仍在根层 ? 框.根 : 其余母);
  // 加一层时保留被接入的卡片位置。原先的树根可能正是被拖走的那张卡。
  const 锚点 = 接在新一层 ? 目标 : 框.根;
  const i = 预排.findIndex(n => n.node_id === 根号), 原 = 果.pos[锚点], 新 = 排.pos[锚点];
  if (i >= 0 && (根换序 || !仍在根层 && 框.根 === 拖的) && 根号 !== 框.根) {
    const 位置 = 自由落位(原);
    根位置们.push({ 编号: 根号, ...位置 });
    预排[i] = { ...预排[i], 独立摆放: 位置 };
    排 = 排版();
  } else if (i >= 0 && (落.并行目标 || 落.插在前面 || !框.们.includes(拖的))
      && (根号 !== 锚点 || ((落.插在前面 || 果.旧独立偏移.has(锚点) || 预排[i].独立摆放?.x == null)
        && (新.x !== 原.x || 新.y !== 原.y)))) {
    const 根 = 排.pos[根号];
    const 位置 = 自由落位({ x: 根.x + 原.x - 新.x, y: 根.y + 原.y - 新.y });
    目标根位置 = { 编号: 锚点, ...位置 };
    根位置们.push({ 编号: 根号, ...位置 });
    预排[i] = { ...预排[i], 独立摆放: 位置 };
    排 = 排版();
  }
  const 跟着 = 范围.分支;
  const 让 = vis.flatMap(({ node_id: id }) => {
    if (跟着.has(id) || !果.pos[id] || !排.pos[id]) return [];
    const dx = 排.pos[id].x - 果.pos[id].x, dy = 排.pos[id].y - 果.pos[id].y;
    return dx || dy ? [{ id, dx, dy }] : [];
  });
  const q = 排.pos[拖的];
  const 图线 = 排.线们;
  const 有接线 = 图线.some(l => l.从 === 拖的 || l.到 === 拖的);
  const 同行落位 = new Map([...跟着].filter(id => 排.pos[id]).map(id => [id, 排.pos[id]]));
  return { ...q, w, h, 让, 展开, 图线, 目标根位置, 根位置们, 关系落点, 根: 果.归属.get(框.根), 有接线, 同行落位, 拖放验证: 计划.拖放验证 };
}

// 松手时仍命中刚显示的同一张卡、同一条边，才提交该落点。
export function 拖动释放计划(已预览, 松手时) {
  if (!已预览?.命中 || !已预览.边 || !已预览.落 || !松手时?.落
      || 已预览.边 !== 松手时.边 || 已预览.命中 !== 松手时.命中) return null;
  return JSON.stringify(已预览.落) === JSON.stringify(松手时.落) ? 已预览 : null;
}

/**
 * 装到图纸的 stage 上。`缩放()` 给镜头倍数；`挪(编号, { 上一层, 序? })` 发 挪节点，成了 resolve；
 * `开始拖动()` 退出自动取景。每次画完调一次 `摆({ 果, 尺, vis })`。
 */
export function 创建拖节点({ stage, 缩放 = () => 1, 挪, 调位, 开始拖动 = () => {}, 规格 = () => ({}), 可拖 = () => true }) {
  let 现 = { 果: null, 尺: null, vis: [] }, 拖 = null, 等 = null;
  const 生命周期 = new AbortController();
  const 边标 = document.createElement('div');
  边标.className = 'bpc-drop-edge';
  边标.setAttribute('aria-hidden', 'true');
  const 框们 = new Map();
  const 提示 = document.createElement('span');
  提示.className = 'bpc-team-drag-note';
  提示.setAttribute('role', 'status');
  let 砖们 = new Map(), 抑制点击 = null;
  let 帧 = 0, 等待计时 = 0, 提示计时 = 0;
  const 场 = 手 => {
    const 当前 = { ...现, 拖的: 手.id, 范围: 手.范围, 规格: 规格() };
    当前.计划Of = 落 => {
      const key = JSON.stringify(落);
      if (手.关系计划?.果 !== 现.果 || 手.关系计划.key !== key) {
        手.关系计划 = { 果: 现.果, key, 值: 拖放关系Of(当前, 落) };
      }
      return 手.关系计划.值;
    };
    return 当前;
  };
  const 当前关系 = () => 现.关系 ??= 图纸关系(现.全图?.nodes ?? 现.vis, 现.全图?.连线们 ?? 现.果.连线们);
  const 摆框 = (el, b) => {
    el.style.cssText = `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`;
  };
  const 图纸指针 = (x, y) => {
    const r = stage.getBoundingClientRect(), z = 缩放() || 1;
    return { x: (x - r.left) / z, y: (y - r.top) / z };
  };

  function 更新树框() {
    const 留 = new Set();
    const 卡盒们 = 现.果 && 现.尺 ? 现.vis.map(n => ({ id: n.node_id, ...卡盒Of(n, 现.果.pos[n.node_id], 现.尺) })) : [];
    for (const 框 of 现.果?.树框们 || []) {
      let el = 框们.get(框.根);
      if (!el) {
        el = document.createElement('div');
        el.className = 'bpc-tree-frame';
        el.dataset.root = 框.根;
        框们.set(框.根, el);
      }
      if (el.parentNode !== stage) stage.prepend(el);
      摆框(el, 框);
      const 成员 = new Set(框.们);
      el.classList.toggle('is-crowded', 卡盒们.some(b => !成员.has(b.id) && 相撞(框, b)));
      留.add(框.根);
    }
    for (const [id, el] of 框们) if (!留.has(id)) { el.remove(); 框们.delete(id); }
  }

  // 位移只作用在实际拖起的卡片上，命中仍使用自动排版的坐标。
  const 随手 = new Map();
  function 移随手卡(手) {
    const id = 手.id, 卡 = 砖们.get(id), p = 现.果.pos[id];
    if (!卡 || !p) return;
    const x = 手.指针.x - 手.抓偏.x, y = 手.指针.y - 手.抓偏.y;
    const 旧 = 随手.get(id);
    if (旧 && 旧.卡 !== 卡) {
      旧.卡.style.translate = '';
      旧.卡.classList.remove('bpc-pointer-card');
    }
    if (旧?.卡 !== 卡) for (const 动画 of 卡.getAnimations?.() ?? []) {
      if (动画.id === 'bpc-settle-card') 动画.cancel();
    }
    卡.classList.add('bpc-pointer-card');
    卡.style.translate = `${x - p.x}px ${y - p.y}px`;
    随手.set(id, { 卡, x, y });
  }

  function 松开随手卡(归位) {
    const 慢动画 = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    for (const [id, { 卡, x, y }] of 随手) {
      卡.style.translate = '';
      卡.classList.remove('bpc-pointer-card');
      const p = 现.果?.pos[id];
      if (归位 && p && !慢动画 && 卡.isConnected && 卡.animate && (p.x !== x || p.y !== y)) {
        const 动画 = 卡.animate([{ translate: `${x - p.x}px ${y - p.y}px` }, { translate: '0px 0px' }],
          { duration: 200, easing: 'cubic-bezier(.22,1,.36,1)' });
        动画.id = 'bpc-settle-card';
      }
    }
    随手.clear();
  }

  function 呈现(手) {
    if (手?.指针) 移随手卡(手);
    const 方案 = 手?.方案, id = 方案?.命中;
    const 卡 = 手?.按号.get(id), 位 = 现.果?.pos[id];
    if (!方案?.边 || !卡 || !位) { 边标.remove(); return; }
    摆框(边标, 卡盒Of(卡, 位, 现.尺));
    边标.dataset.edge = 方案.边;
    边标.dataset.node = id;
    if (!边标.isConnected) stage.appendChild(边标);
  }

  function 显示提示(手, 字 = 译('team 节点无法拖动')) {
    const 卡 = 砖们.get(手.id);
    if (!卡) return;
    clearTimeout(提示计时);
    const 视口 = stage.closest('.bpc-viewport');
    提示.toggleAttribute('data-below', !!视口 && 卡.getBoundingClientRect().top - 视口.getBoundingClientRect().top < 36);
    提示.textContent = 字;
    卡.appendChild(提示);
    提示计时 = setTimeout(() => 提示.remove(), 2400);
  }

  function 收(等落位 = false) {
    呈现(null);
    stage.classList.remove('bpc-dragging');
    if (!等落位) 松开随手卡(true);
  }

  function 计算拖动(手) {
    if (!现.果?.pos[手.id] || !现.尺) return null;
    手.指针 = 图纸指针(手.到x, 手.到y);
    const 视口 = stage.closest('.bpc-viewport')?.getBoundingClientRect();
    if (视口 && (手.到x < 视口.left || 手.到x > 视口.right || 手.到y < 视口.top || 手.到y > 视口.bottom)) return null;
    const 接入 = 命中接入(手.指针, 场(手));
    if (!接入) return null;
    const { 命中卡: 命中, 边 } = 接入;
    const 标记 = { 命中, 边 };
    if (接入.回原位) return 标记;
    const key = JSON.stringify(接入);
    if (手.预排?.果 === 现.果 && 手.预排.key === key) return 手.预排.方案;

    let 方案;
    if (接入.根旁) {
      const 位置 = 根旁位置(手, 接入);
      const 之前 = 当前关系();
      方案 = 位置 ? { ...标记, 落: { 位置, 拖放验证: { 之前, 之后: 之前 } } } : 标记;
    } else {
      const 位 = 虚座位(接入, { ...场(手), 只标边: true });
      if (位) {
        const { 关系落点, 根位置们, 拖放验证 } = 位;
        const 插入 = 位.意图?.同层插入;
        const 不变 = 插入 && 拖放验证.之前 === 拖放验证.之后 && !拖放验证.层序
          && Object.entries(插入.pos).every(([id, p]) => p.x === 插入.原[id]?.x && p.y === 插入.原[id]?.y);
        方案 = 不变 ? 标记 : { ...标记, 落: { 关系落点, 根位置们, 拖放验证 }, 位 };
      } else 方案 = 标记;
    }
    手.预排 = { 果: 现.果, key, 方案 };
    return 方案;
  }

  function 更新拖动(手) {
    手.方案 = 计算拖动(手);
    呈现(手);
  }

  function 根旁位置(手, { 命中卡, 根旁 }) {
    if (手.范围.需拆开) return null;
    const { 果, 尺, vis } = 现;
    const 原 = 果.pos[手.id], 目标卡 = 手.按号.get(命中卡);
    const 目标 = { ...卡盒Of(目标卡, 果.pos[命中卡], 尺), h: 尺.高(目标卡) };
    const 横 = 果.方向 === '横', 交 = 横 ? 'y' : 'x', 深 = 横 ? 'x' : 'y', 长 = 横 ? 'h' : 'w';
    const 移动 = [], 障碍 = [];
    for (const n of vis) {
      const b = { ...卡盒Of(n, 果.pos[n.node_id], 尺), h: 尺.高(n) };
      (手.范围.分支.has(n.node_id) ? 移动 : 障碍).push(b);
    }
    const 缝 = 横 ? 手.图规.行缝 : 手.图规.列缝;
    const 前 = 根旁 === '前';
    const 交向 = 前 ? 目标[交] - 缝 - Math.max(...移动.map(b => b[交] + b[长]))
      : 目标[交] + 目标[长] + 缝 - Math.min(...移动.map(b => b[交]));
    const 偏 = { [深]: 目标[深] - 原[深], [交]: 交向 };
    const dx = Math.round(偏.x), dy = Math.round(偏.y);
    if ((!dx && !dy) || !拖动空位Of(移动, 障碍)(dx, dy, 0)) return null;
    const 旧偏移 = 果.旧独立偏移.get(手.id) ?? { x: 0, y: 0 };
    return 自由落位({ x: 原.x + dx - 旧偏移.x, y: 原.y + dy - 旧偏移.y });
  }

  function 刷新砖(手) {
    手.范围 = 拖动范围({ ...现, 拖的: 手.id });
    手.按号 = new Map(现.vis.map(n => [n.node_id, n]));
    手.图规 = { ...台树规格, ...规格() };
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

  // 保存期间不能闪回旧连线。等实际位置过渡结束再露出新图，连续拖放只认最后一次。
  let 待显 = null;
  function 落位后显线() {
    if (!stage.getAnimations) {
      stage.classList.remove('bpc-drop-pending');
      return;
    }
    stage.classList.add('bpc-drop-pending');
    const 本次 = 待显 = requestAnimationFrame(async () => {
      if (本次 !== 待显) return;
      const 移动 = stage.getAnimations({ subtree: true }).filter(a =>
        a.id === 'bpc-settle-card' || ['left', 'top'].includes(a.transitionProperty) && a.effect?.target?.classList.contains('nbrick'));
      await Promise.allSettled(移动.map(a => a.finished));
      if (本次 !== 待显) return;
      待显 = null;
      stage.classList.remove('bpc-drop-pending');
    });
  }

  function 结束等待({ 继续 = true, 成功 = false } = {}) {
    松开随手卡(继续);
    if (成功 && 等.在拖) 落位后显线();
    else stage.classList.remove('bpc-drop-pending');
    等 = null;
    clearTimeout(等待计时);
    if (!继续) return;
    if (拖?.起 && !拖.在拖 && !拖.队员 && !拖.已取消 && 起图有效(拖)) {
      开始跟手(拖);
      更新拖动(拖);
    }
  }

  function 放下(e, 提交 = false) {
    if (!拖 || (e.pointerId != null && e.pointerId !== 拖.pid)) return;
    const 手 = 清手();
    if (提交 && !手.起 && Math.hypot(e.clientX - 手.x, e.clientY - 手.y) >= 3) 手.起 = true;
    if (!手.起) return;
    抑制点击 = 手.pid;
    if (手.队员 || 手.已取消) return;
    if (!提交) { if (手.在拖) 收(); return; }
    手.到x = e.clientX;
    手.到y = e.clientY;
    if (等) return;
    if (!起图有效(手)) return;
    if (!手.在拖) 开始跟手(手);
    手.方案 = 拖动释放计划(手.方案, 计算拖动(手));
    提交拖动(手);
  }

  function 提交拖动(手) {
    const 方案 = 手.方案;
    const 插入 = 方案?.位?.意图?.同层插入, 验证 = 方案?.落?.拖放验证;
    if (插入 && !验证.层序 && 验证.之前 === 验证.之后 && 调位) {
      const 卡们 = { ...插入.原 };
      for (const [id, p] of Object.entries(插入.pos)) 卡们[id] = { ...卡们[id], ...p };
      delete 卡们[手.id].手调;
      收();
      调位({ ...现.果.记录, 卡们 });
      落位后显线();
      return;
    }
    if (!方案?.落) { 收(); return; }
    收(true);
    保存(手, 方案.落);
  }

  function 保存(手, 提交落点) {
    等 = 手;
    if (手.在拖) {
      待显 = null;
      stage.classList.add('bpc-drop-pending');
    }
    void Promise.resolve(挪(手.id, 提交落点, 手.方案.位?.展开, 手.方案.位?.意图)).then(果 => {
      if (等 !== 手) return;
      if (果?.挪了 === false) 结束等待();
      else 等待计时 = setTimeout(() => 结束等待(), 4000);
    }, error => {
      if (等 !== 手) return;
      结束等待();
      const 字 = error?.message || String(error);
      if (字 === '图纸结构已变化，请重试' || 字 === 译('图纸结构已变化，请重试')) 显示提示(手, 译('图纸结构已变化，请重试'));
      else window.alert?.(字);
    });
  }

  function 开始跟手(手) {
    刷新砖(手);
    手.在拖 = true;
    stage.classList.add('bpc-dragging');
    开始拖动();
  }

  function 移动(e) {
    const 手 = 拖;
    if (e.pointerId !== 手?.pid) return;
    if (!(e.buttons & 1)) { 放下(e); return; }
    if (手.已取消) return;
    if (!手.起) {
      if (Math.hypot(e.clientX - 手.x, e.clientY - 手.y) < 3) return;
      手.起 = true;
      抑制点击 = 手.pid;
      // 画布可因节点状态更新重建卡片，把指针捕获放在常驻的舞台上。
      try { stage.setPointerCapture(手.pid); } catch {}
      if (手.队员) { 显示提示(手); return; }
    }
    if (手.队员) return;
    手.到x = e.clientX;
    手.到y = e.clientY;
    if (等 || !起图有效(手)) return;
    if (!手.在拖) 开始跟手(手);
    if (!帧) 帧 = requestAnimationFrame(() => { 帧 = 0; 更新拖动(手); });
  }

  function 取消跟手(手) {
    // 保留指针捕获到松手，避免松手误点打开卡片。
    手.已取消 = true;
    cancelAnimationFrame(帧);
    帧 = 0;
    if (手.在拖) 收();
  }

  function 起图有效(手) {
    const 插入 = 手.方案?.位?.意图?.同层插入;
    if (手.起图 === 当前关系() && 手.方向 === 现.果?.方向 && 可拖()) {
      if (!插入 || 手.预排?.果 === 现.果) return true;
      // 后台刷新可以改变状态文字，但不能在鼠标下悄悄换掉插入目标或坐标。
      const 起 = 手.预排.果, 新 = 现.果;
      if (新.记录 && Object.keys(起.pos).length === Object.keys(新.pos).length && Object.keys(起.pos).every(id => {
        const p = 插入.原[id], q = 新.记录.卡们[id];
        return 新.pos[id] && p.x === q.x && p.y === q.y && p.w === q.w && p.h === q.h;
      })) return true;
    }
    取消跟手(手);
    显示提示(手, 译('图纸结构已变化，请重试'));
    return false;
  }

  // 拖动产生的点击可能晚于松手事件。下一次真实按下时再恢复点卡。
  window.addEventListener('pointerdown', e => {
    if (e.pointerId === 抑制点击) 抑制点击 = null;
  }, { capture: true, signal: 生命周期.signal });
  stage.addEventListener('click', e => {
    if (e.detail === 0 || 抑制点击 == null || (e.pointerId > 0 && e.pointerId !== 抑制点击)) return;
    e.preventDefault();
    e.stopPropagation();
  }, { capture: true, signal: 生命周期.signal });

  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0 || 拖 || !可拖() || e.target.closest('button, a, input, textarea, select, details, form')) return;
    const 砖 = e.target.closest('.nbrick');
    const id = 砖?.dataset.brick;
    const 节 = 现.vis.find(n => n.node_id === id);
    if (!节 || 节.灰) return;
    // 避免浏览器把从卡片正文开始的手势当成文字选择。
    e.preventDefault();
    const 监听 = new AbortController();
    const 起点 = 图纸指针(e.clientX, e.clientY), 盒 = 砖?.getBoundingClientRect();
    const 卡起 = 盒 ? 图纸指针(盒.left, 盒.top) : 起点;
    拖 = { id: 节.node_id, 方向: 现.果.方向, 队员: !!节.队员,
      project: 现.project, x: e.clientX, y: e.clientY, 抓偏: { x: 起点.x - 卡起.x, y: 起点.y - 卡起.y },
      起: false, 起图: 当前关系(), pid: e.pointerId, 监听 };
    const 选项 = { capture: true, signal: 监听.signal };
    window.addEventListener('pointermove', 移动, 选项);
    window.addEventListener('pointerup', e => 放下(e, true), 选项);
    window.addEventListener('pointercancel', e => 放下(e), 选项);
    window.addEventListener('blur', e => 放下(e), { signal: 监听.signal });
    window.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !拖?.起 || 拖.已取消 || 拖.队员) return;
      e.preventDefault();
      e.stopPropagation();
      取消跟手(拖);
    }, 选项);
  }, { signal: 生命周期.signal });

  function 摆(结果) {
    const 换项目 = 现.project !== 结果.project;
    现 = 结果;
    if (换项目 || (拖 && !现.vis.some(n => n.node_id === 拖.id))) {
      if (拖) 放下({ type: 'reset' });
      if (换项目) {
        if (等) 结束等待({ 继续: false });
        提示.remove();
      }
    }
    更新树框();
    砖们 = new Map([...stage.querySelectorAll(':scope > .nbrick')].map(el => [el.dataset.brick, el]));
    if (拖?.在拖 && !拖.已取消 && 起图有效(拖)) {
      刷新砖(拖);
      更新拖动(拖);
    }
    if (!等) return;
    const 落 = 等.方案.落;
    const n = 现.vis.find(x => x.node_id === 等.id);
    let 到了;
    if (落.位置) {
      const { x, y } = 落.位置;
      到了 = n?.上一层 == null && n?.独立摆放?.x === x && n.独立摆放?.y === y;
    } else 到了 = true;
    if (到了) 到了 = 落.拖放验证.之后 === 当前关系();
    const 层序 = 落.拖放验证.层序;
    if (到了 && 层序) 到了 = 层序.之后 === 图纸层序(现.全图.nodes, 现.全图.连线们);
    if (!n || 到了) 结束等待({ 成功: 到了 });
  }

  function 清理() {
    生命周期.abort();
    待显 = null;
    stage.classList.remove('bpc-drop-pending');
    if (拖) 放下({ type: 'reset' });
    松开随手卡(false);
    if (等) 结束等待({ 继续: false });
    clearTimeout(提示计时);
    提示.remove();
    for (const el of 框们.values()) el.remove();
    框们.clear();
  }
  return { 摆, 清理, 拖着: () => !!(拖?.起 && !拖.队员) || !!等 };
}
