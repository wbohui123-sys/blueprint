import { 折叠让位, 收纳折叠卡 } from './折叠排版.js';
import { 同层插位 } from './同层插入.js';
import { 图纸层级, 图纸邻接, 图纸关系 } from '../defaults/src/内核/图纸关系.js';
import { 台树加号, 层次, 合并树框, 排台树, 先后 } from './台树.js';
import { 摆放边界, 拖动空位Of } from './独立摆放.js';
import { 直连分组, ELK分段, ELK路径 } from './ELK排版.js';

const 有坐标 = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);
const 同点 = (a, b) => a?.x === b?.x && a?.y === b?.y;
const 转点 = p => ({ x: p.y, y: p.x });
const 转盒 = b => ({ ...转点(b), w: b.h, h: b.w });
const 平移点 = (p, dx, dy) => ({ x: p.x + dx, y: p.y + dy });
const 取中 = 们 => (Math.max(...们) + Math.min(...们)) / 2;
export function 创建画布位置簿(极简 = false) {
  const 前缀 = 极简 ? 'blueprint.canvas.layout.minimal.v1.' : 'blueprint.canvas.layout.v1.';
  const 位置键 = (项目, 方向) => 前缀 + 方向 + '.' + 项目;
  let key, 记录, 内容;
  return {
    读(项目, 方向) {
      const k = 位置键(项目, 方向);
      if (key !== k) {
        key = k; 记录 = null; 内容 = null;
        try {
          内容 = localStorage.getItem(k);
          const data = JSON.parse(内容);
          if (data?.卡们 && Array.isArray(data.线路组)) 记录 = data;
        } catch { /* 禁用存储时仅沿用本次会话的位置。 */ }
      }
      return 记录;
    },
    记(项目, 方向, 新) {
      if (!项目 || key !== 位置键(项目, 方向)) return;
      记录 = 新;
      const json = JSON.stringify(新);
      if (json === 内容) return;
      内容 = json;
      try { localStorage.setItem(key, json); } catch { /* 保留内存中的位置。 */ }
    },
  };
}

// 交轴找最近的空档，距离相同优先放在下方（竖排为右侧）。拖放时按整支轮廓避让。
function 就近放(块, 障碍, 想放, 间距, 前后 = 0) {
  const 禁区 = [];
  for (const a of 块) for (const b of 障碍) {
    if (想放.x + a.x + a.w + 24 <= b.x || 想放.x + a.x >= b.x + b.w + 24) continue;
    禁区.push([b.y - a.y - a.h - 间距, b.y + b.h + 间距 - a.y]);
  }
  禁区.sort((a, b) => a[0] - b[0]);
  let 上 = 想放.y, 下 = 上;
  for (const [起, 止] of 禁区) if (起 < 下 && 下 < 止) 下 = 止;
  for (let i = 禁区.length - 1; i >= 0; i--) {
    const [起, 止] = 禁区[i];
    if (起 < 上 && 上 < 止) 上 = 起;
  }
  return { x: 想放.x, y: 前后 < 0 || (!前后 && 想放.y - 上 < 下 - 想放.y) ? 上 : 下 };
}

// 微调只修改布局记录。深度受两侧直连卡和原始层距约束，交轴允许换位。
export function 微调卡位(果, 规格, id, dx, dy, 恢复 = false) {
  const 记录 = 果?.记录, 原 = 记录?.卡们[id];
  if (!原 || (恢复 && !原.手调)) return null;
  const 横 = 果.方向 === '横', 变 = p => 横 ? p : 转点(p);
  const 层距 = 横 ? 规格.横层距 ?? 72 : 规格.层距, 间距 = 横 ? 规格.行缝 : 规格.列缝;
  const 卡 = new Map(Object.entries(记录.卡们).map(([k, p]) => [k, 横 ? p : 转盒(p)]));
  const b = 卡.get(id), 基 = 变(原.手调 ?? 原), 指 = 恢复 ? 基 : 变(平移点(原, dx, dy));
  let 左 = 基.x - 层距, 右 = 基.x + 层距;
  // 包括隐藏在折叠分支内的边，避免展开后层级倒置。
  const 邻卡 = k => 卡.get(k) ?? (记录.收纳?.[k] && (横 ? 记录.收纳[k] : 转盒(记录.收纳[k])));
  for (const { 从, 到 } of 果.全线) {
    if (到 === id && 邻卡(从)) 左 = Math.max(左, 邻卡(从).x + 邻卡(从).w + 44);
    if (从 === id && 邻卡(到)) 右 = Math.min(右, 邻卡(到).x - b.w - 44);
  }
  const x = Math.max(Math.min(左, b.x), Math.min(指.x, Math.max(右, b.x)));
  const 同列 = [...卡.keys()].filter(k => k !== id && 果.pos[k] && !记录.卡们[k].手调
    && 果.归属.get(k) === 果.归属.get(id) && Math.abs(卡.get(k).x - b.x) < b.w / 2);
  const 顺 = Math.sign(指.y - b.y);
  // 越过同列邻卡的半格时按普通拖动的插入规则让位。留有足够空白时，只有拖动的卡移动。
  const 经过 = 同列.filter(k => {
    const t = 卡.get(k), 差 = (t.y - b.y) * 顺;
    return 差 > 0 && 差 <= Math.abs(指.y - b.y) + (t.h + 间距) / 2;
  }).sort((a, c) => (卡.get(a).y - 卡.get(c).y) * 顺);
  const 让 = new Map();
  let y = 指.y;
  if (经过.length) {
    const 末 = 卡.get(经过.at(-1));
    if (y < 末.y + 末.h + 间距 && y + b.h + 间距 > 末.y) {
      const 移 = 同层插位(卡, 间距, { 编号: id, 目标: 经过.at(-1), 前: 顺 < 0,
        分支: new Set([id]), 可让: k => 同列.includes(k), x: b.x, 微调: true });
      if (!移 && !恢复) return null;
      if (移) {
        y = 移.get(id).y;
        for (const [k, t] of 移) if (k !== id) 让.set(k, t);
      }
    }
  }
  const 障碍 = [...卡].filter(([k]) => k !== id && !让.has(k)).map(([, t]) => t);
  障碍.push(...让.values());
  const 块 = [{ x: 0, y: 0, w: b.w, h: b.h }];
  const 点 = 就近放(块, 障碍, { x, y }, 间距);
  // 横向调间距时碰到隔壁列，宁可止步，也不把卡挤到另一行。
  if (x !== b.x && 点.y !== y) Object.assign(点, 就近放(块, 障碍, { x: b.x, y }, 间距));
  const 位 = 变(点);
  if (!恢复 && 同点(位, 原)) return null;
  const 卡们 = { ...记录.卡们 };
  for (const [k, p] of 让) 卡们[k] = { ...卡们[k], ...变({ x: p.x, y: p.y }) };
  const { 手调, ...自动 } = 原;
  卡们[id] = { ...自动, ...位 };
  if (!恢复 && !同点(点, 基)) 卡们[id].手调 = 手调 ?? { x: 原.x, y: 原.y };
  return { ...记录, 卡们 };
}

// 只处理关系层确认无需改线的并排拖放。保存时几何未变就直接复用预览。
export function 同层预排(旧, 规格, 意图, 线们, 可让) {
  const 横 = 规格.方向 === '横', 间距 = 横 ? 规格.行缝 : 规格.列缝;
  const 卡 = new Map(Object.entries(旧).map(([id, p]) => [id, 横 ? p : { ...转盒(p), 手调: p.手调 }]));
  const { 编号, 目标, 分支 } = 意图;
  const 参数 = { 编号, 目标, 分支, 前: 意图.方向 === '并排前', 可让 };
  // 手调可能使同层卡深度不同，贴齐目标不能挤占共享下游或跨过上游。
  const 原深 = 卡.get(编号)?.x, 新深 = 卡.get(目标)?.x;
  if (原深 == null || 新深 == null) return null;
  const 能平移 = 线们.every(({ 从, 到 }) => {
    if (分支.has(从) === 分支.has(到) || !卡.has(从) || !卡.has(到)) return true;
    const 余 = 卡.get(到).x - 卡.get(从).x - 卡.get(从).w;
    return 余 + (分支.has(到) ? 1 : -1) * (新深 - 原深) >= 44;
  });
  const 移 = 同层插位(卡, 间距, { ...参数, x: 能平移 ? 新深 : 原深 });
  if (!移) return null;
  const pos = {};
  for (const [id, p] of 卡) {
    const { x, y } = 移.get(id) ?? p;
    pos[id] = 横 ? { x, y } : { x: y, y: x };
  }
  return pos;
}

function 采用插入(nodes, 尺, 规格, 旧, 意图, 线们, 见, 全图) {
  const { 原, pos, 可让, 之后 } = 意图.同层插入;
  if (图纸关系(全图?.nodes ?? nodes, 全图?.连线们 ?? 线们) !== 之后) return null;
  const 现 = {};
  let 一致 = nodes.length === Object.keys(原).length;
  for (const n of nodes) {
    const id = n.node_id, p = 旧[id];
    if (!p) return null;
    现[id] = { ...p, w: 尺.宽(n), h: 尺.高(n) };
    if (可让.has(id) && !见.has(id) || !同点(p, 原[id]) || 现[id].w !== 原[id].w || 现[id].h !== 原[id].h) 一致 = false;
  }
  return 一致 ? pos : 同层预排(现, 规格, 意图, 线们, id => 见.has(id) && 可让.has(id));
}

/** 统一在从左到右的坐标系里找位置。用旧位置作参照，先让线向前走，再就近调整受影响的同层卡片。 */
export function 局部落位(vis, 线们, 尺, 规格, 旧, 拖放, { 全线 = 线们, 记录, 收起锚 } = {}) {
  const 横 = 规格.方向 === '横', 变 = p => 横 ? p : 转点(p);
  const 层距 = 横 ? 规格.横层距 ?? 72 : 规格.层距, 间距 = 横 ? 规格.行缝 : 规格.列缝;
  const 卡 = new Map(), 已放 = new Map(), 上 = new Map(), 下 = new Map();
  for (const n of vis) {
    const id = n.node_id;
    const b = { w: 尺.宽(n), h: 尺.高(n) };
    卡.set(id, 横 ? b : { w: b.h, h: b.w }); 上.set(id, []); 下.set(id, []);
  }
  for (const { 从, 到 } of 线们) if (卡.has(从) && 卡.has(到)) {
    上.get(到).push(从); 下.get(从).push(到);
  }
  const 放 = (id, 点) => 已放.set(id, { ...卡.get(id), x: 点.x, y: 点.y });
  const 本次 = 拖放?.分支 ?? new Set();
  const 手调 = id => 旧[id]?.手调 && id !== 拖放?.编号;
  const 新们 = [], 变大 = [];
  for (const n of vis) {
    const id = n.node_id, p = 旧[id];
    if (本次.has(id)) continue;
    if (!有坐标(p)) { 新们.push(n); continue; }
    const t = 卡.get(id);
    if (t.w > (横 ? p.w : p.h) || t.h > (横 ? p.h : p.w)) 变大.push(id);
    else 放(id, 变(p));
  }
  for (const id of 变大) 放(id, 就近放([{ ...卡.get(id), x: 0, y: 0 }], [...已放.values()], 变(旧[id]), 间距));

  function 插入(id, 目标, 方向, 分支 = new Set([id])) {
    const b = 卡.get(id), t = 已放.get(目标), 并 = 方向?.startsWith('并排') && t;
    const 上们 = 上.get(id).map(k => 已放.get(k)).filter(Boolean);
    const 下们 = 下.get(id).map(k => 已放.get(k)).filter(Boolean);
    let 点, 前后 = 0;
    if (并) {
      前后 = 方向 === '并排前' ? -1 : 1;
      点 = { x: t.x, y: t.y + (前后 < 0 ? -b.h - 间距 : t.h + 间距) };
    } else if (上们.length || 下们.length || t) {
      const 前置 = 方向 === '上游' || (!方向 && !上们.length);
      const 参考 = t && 方向 !== '共同下游' ? [t] : 前置 ? 下们 : 上们;
      const x = 前置 ? Math.min(...参考.map(p => p.x)) - b.w - 层距 : Math.max(...参考.map(p => p.x + p.w)) + 层距;
      点 = { x, y: 取中(参考.map(p => p.y + p.h / 2)) - b.h / 2 };
    } else 点 = 变({ x: 规格.左, y: 规格.顶 });
    const 块 = [], 原 = 旧[id] && 变(旧[id]);
    for (const 号 of 分支) {
      if (!卡.has(号) || (号 !== id && !旧[号])) continue;
      const p = 号 === id ? { x: 0, y: 0 } : 平移点(变(旧[号]), -原.x, -原.y);
      块.push({ ...p, ...卡.get(号), 号 });
    }
    const 落 = 就近放(块, [...已放.values()], 点, 间距, 前后);
    for (const a of 块) 放(a.号, 平移点(a, 落.x, 落.y));
  }
  // 新增一串节点时先放它们的上游。前插和并排沿用用户指定的参照卡。
  新们.sort(先后);
  while (新们.length) {
    const i = 新们.findIndex(n => 上.get(n.node_id).every(k => 已放.has(k)));
    const [n] = 新们.splice(Math.max(0, i), 1), id = n.node_id;
    if (有坐标(n.独立摆放)) {
      const p = 变(n.独立摆放);
      放(id, 拖动空位Of([{ ...卡.get(id), x: 0, y: 0 }], [...已放.values()], 12)(p.x, p.y));
    } else 插入(id);
  }
  if (拖放) 插入(拖放.编号, 拖放.目标, 拖放.方向, 本次);
  // 按真实依赖顺序检查位置。新增远端上游时只向前推被挡住的后续，别的列不重新编号。
  const 层 = 图纸层级([...卡.keys()], 线们);
  // 收起一条入线不会改变共享卡的真实上游，也不应触发换母后的重排。
  const { 上游, 下游 } = 图纸邻接(全线);
  const 母键 = id => JSON.stringify([...(上游.get(id) ?? [])].sort());
  const 变动 = new Set();
  const 除外 = ids => [...已放].filter(([k]) => !ids.has(k)).map(([, b]) => b);
  for (const id of [...卡.keys()].sort((a, b) => 层.get(a) - 层.get(b))) {
    const b = 已放.get(id), 母们 = 上.get(id).map(k => 已放.get(k));
    if (!b || !母们.length) continue;
    const key = 母键(id);
    const 换母 = 旧[id]?.母键 != null && 旧[id].母键 !== key;
    const 新增 = !旧[id] || 本次.has(id);
    const 末端 = Math.max(...母们.map(p => p.x + p.w));
    const 太近 = b.x < 末端 + Math.min(层距, 44);
    const 太远 = 换母 && b.x > 末端 + 层距 + b.w;
    if (!太近 && (手调(id) || (!太远 && !换母 && !新增))) continue;
    变动.add(key);
    if (!太近 && !太远 && (!换母 || 本次.has(id))) continue;
    const x = 太近 || 太远 ? 末端 + 层距 : b.x;
    const 中心 = 取中(母们.map(p => p.y + p.h / 2)) - b.h / 2;
    // 改线仍能顺走时限制横向扰动，跨层换位才重新贴近上游。
    const 限 = (b.h + 间距) / 2;
    const y = 手调(id) ? b.y : x !== b.x ? 中心 : b.y + Math.max(-限, Math.min(限, 中心 - b.y));
    const p = 就近放([{ ...b, x: 0, y: 0 }], 除外(new Set([id])), { x, y }, 间距);
    if (x !== b.x || Math.abs(p.y - 中心) < Math.abs(b.y - 中心)) 放(id, p);
  }
  // 同组增减时把同列兄弟向上游中心靠拢，旧卡最多让半个卡位，遇到其他分支即停。
  for (const [id, p] of Object.entries(旧)) if (p.母键 && (!卡.has(id) || p.母键 !== 母键(id))) 变动.add(p.母键);
  for (const key of 变动) {
    const ids = [...已放.keys()].filter(id => 上.get(id).length && 母键(id) === key).sort((a,b) => 已放.get(a).y - 已放.get(b).y);
    if (!ids.length || ids.some(手调) || ids.some(id => 本次.has(id) && 拖放?.方向?.startsWith('并排'))) continue;
    const 首 = 已放.get(ids[0]), 末 = 已放.get(ids.at(-1));
    if (ids.some(id => Math.abs(已放.get(id).x - 首.x) > 12)) continue;
    const 中心 = 取中(上.get(ids[0]).map(k => { const c = 已放.get(k); return c.y + c.h / 2; }));
    const 期望 = 中心 - (首.y + 末.y + 末.h) / 2;
    const 限 = (首.h + 间距) / 2;
    const 块 = ids.map(id => 已放.get(id));
    const 偏 = 就近放(块, 除外(new Set(ids)), { x: 0, y: Math.max(-限, Math.min(限, 期望)) }, 间距).y;
    if (Math.abs(偏) <= 限 && Math.abs(期望 - 偏) < Math.abs(期望)) for (const c of 块) c.y += 偏;
  }
  折叠让位(已放, 线们, 全线, 记录, 间距, 收起锚, 就近放);
  // 一对一末端没有其他分支要平衡。即使关系没变，也检查原来挡住直线的卡是否已移开。
  for (const [id, b] of 已放) {
    const 母们 = 上.get(id);
    if (手调(id) || 母们.length !== 1 || 上游.get(id)?.size !== 1 || 下游.has(id) || 下游.get(母们[0])?.size !== 1) continue;
    const 母 = 已放.get(母们[0]), 中线 = 母.y + 母.h / 2;
    const y = 中线 - b.h / 2;
    if (y === b.y || b.x <= 母.x + 母.w) continue;
    const 障碍 = 除外(new Set([id]));
    // 不越过同列卡片，不挤占其他卡片，也不为了对齐而让直线穿卡。
    const 经过 = { x: b.x, y: Math.min(y, b.y), w: b.w, h: b.h + Math.abs(y - b.y) };
    if (就近放([经过], 障碍, { x: 0, y: 0 }, 间距).y !== 0) continue;
    if (线避卡({ x: 母.x + 母.w, y: 中线 }, { x: b.x, y: 中线 }, 障碍)) b.y = y;
  }
  return Object.fromEntries([...已放].map(([id, p]) => [id, 变({ x: p.x, y: p.y })]));
}

// 直接折线走不通时才搜索卡片边缘构成的通道。每次沿直线扩展到障碍，优先少拐弯。
function 绕线(a, b, 盒们, 通) {
  const 拐 = { x: b.x, y: a.y };
  if (通(a, 拐) && 通(拐, b)) return [a, 拐, b];
  const 另 = { x: a.x, y: b.y };
  if (通(a, 另) && 通(另, b)) return [a, 另, b];
  const 轴 = (k, 长) => [...new Set([a[k], b[k], ...盒们.flatMap(c => [c[k], c[k] + c[长]])])]
    .sort((u, v) => Math.abs(b[k] - u) - Math.abs(b[k] - v));
  const xs = 轴('x', 'w'), ys = 轴('y', 'h');
  const 队 = [[a]], 到过 = new Set([a.x + ',' + a.y]);
  for (const 路 of 队) {
    const p = 路.at(-1);
    for (const k of ['x', 'y']) {
      if (路.length > 1 && 路.at(-2)[k] !== p[k]) continue;
      for (const 值 of k === 'x' ? xs : ys) {
        const q = { ...p, [k]: 值 }, key = q.x + ',' + q.y;
        if (到过.has(key) || !通(p, q)) continue;
        到过.add(key);
        if (同点(q, b)) return [...路, q];
        队.push([...路, q]);
      }
    }
  }
  return [a, 拐, b];
}

function 线避卡(a, b, 盒们) {
  return !盒们.some(c => Math.min(a.x, b.x) < c.x + c.w && Math.max(a.x, b.x) > c.x
    && Math.min(a.y, b.y) < c.y + c.h && Math.max(a.y, b.y) > c.y);
}

function 局部走线(卡们, 连线们, 方向, 旧组) {
  const 横 = 方向 === '横', 变 = p => 横 ? p : 转点(p);
  const 盒 = Object.fromEntries(Object.entries(卡们).map(([id, c]) => [id, 横 ? c : 转盒(c)]));
  const 盒们 = Object.values(盒);
  const 障碍 = 盒们.map(c => ({ x: c.x - 5, y: c.y - 5, w: c.w + 10, h: c.h + 10 }));
  const 通 = (a, b) => 线避卡(a, b, 障碍);
  const 组键 = g => JSON.stringify([g.源们, [...g.目标们].sort()]);
  const 旧 = new Map(旧组.map(g => [组键(g), g]));
  const 线路组 = [], 汇合落点们 = [], 全线 = [], 接点们 = [];
  const 组们 = 直连分组(Object.keys(卡们), 连线们);
  const 占道 = new Set();
  function 新路线({ 源们, 目标们 }) {
    const 出们 = 源们.map(id => 盒[id]).map(c => ({ x: c.x + c.w, y: c.y + c.h / 2 }));
    const 入们 = 目标们.map(id => 盒[id]).map(c => ({ x: c.x, y: c.y + c.h / 2 }));
    const 左 = Math.max(...出们.map(p => p.x)), 右 = Math.min(...入们.map(p => p.x));
    const 汇合 = 出们.length > 1, 长 = 汇合 ? 18 : 0;
    const y = 取中((汇合 || 入们.length > 1 ? 出们 : 入们).map(p => p.y));
    let x = (右 - 左 >= 44 ? (左 + 右) / 2 : 右 - 30) - 长 / 2;
    // 不同上游集合分开走，只有完全相同的集合可以共享汇合线。
    for (const 偏 of [0, 9, -9, 18, -18]) {
      if (!占道.has(x + 偏) && !占道.has(x + 偏 + 长) && 通({ x: x + 偏, y }, { x: x + 偏 + 长, y })) {
        x += 偏; break;
      }
    }
    const 首 = 拖动空位Of([{ x: 0, y: 0, w: 长, h: 0 }], 盒们, 6)(x, y);
    const 尾 = 平移点(首, 长, 0);
    const 线们 = [], 接点们 = [];
    const 加 = (点们, 真实边, 汇合 = false) => 线们.push({ 点们: 点们.map(变), 真实边, 汇合 });
    出们.forEach((p, i) => 加([p, ...绕线(平移点(p, 6, 0), 首, 障碍, 通)], 目标们.map(到 => ({ 从: 源们[i], 到 }))));
    if (汇合) 加([首, 尾], 源们.flatMap(从 => 目标们.map(到 => ({ 从, 到 }))), true);
    入们.forEach((p, i) => 加([p, ...绕线(平移点(p, -6, 0), 尾, 障碍, 通)], 源们.map(从 => ({ 从, 到: 目标们[i] }))));
    if (汇合) 接点们.push(变(首));
    if (入们.length > 1) 接点们.push(变(尾));
    return { 源们, 目标们, 线们, 接点们 };
  }
  for (const g of 组们) {
    const 原 = 旧.get(组键(g));
    const 几何 = [...g.源们, ...[...g.目标们].sort()].map(id => {
      const { x, y, w, h } = 卡们[id]; return [x, y, w, h];
    });
    const key = JSON.stringify(几何);
    // 复用手动整理和上次编辑留下的折点。只有端点变化或新障碍挡路才重走。
    const 沿用 = 原 && (!原.key || key === 原.key) && 原.线们.every(l =>
      l.点们.every((p, i, ps) => !i || 线避卡(变(ps[i - 1]), 变(p), 盒们)));
    const 组 = 沿用 ? 原 : 新路线(g);
    线路组.push({ ...组, key });
    接点们.push(...组.接点们);
    for (const l of 组.线们) {
      全线.push({ ...l, 组: g.id });
      if (l.汇合) 汇合落点们.push({ 点们: l.点们, 源们: g.源们, 目标们: g.目标们 });
      l.点们.forEach((p, i, ps) => {
        if (i && 变(p).x === 变(ps[i - 1]).x && !同点(p, ps[i - 1])) 占道.add(变(p).x);
      });
    }
  }
  const 路径们 = ELK分段(全线).map(l => ({ ...l, d: ELK路径(l.点们) }));
  return { 路径们, 接点们, 汇合落点们, 线路组 };
}

// 仅首次打开没有坐标的图、手动整理时需要树形起点。其余绘制都从卡片坐标反算控件和树框。
export function 图纸起点(nodes, 尺, 规格, 线们) {
  return 排台树(nodes.map(n => n.并行母组 ? { ...n, 并行母组: null } : n), 尺, 规格, 线们);
}

export function 局部排图(vis, 尺, 规格, 线们, 记录, { 全图, 落位, 试排, 整理, 收起锚 } = {}) {
  const 见 = new Set(vis.map(n => n.node_id));
  const 连线们 = 线们.filter(l => 见.has(l.从) && 见.has(l.到));
  const 全线 = 试排 ? 线们 : 全图?.连线们 ?? 线们;
  const { 根们, 下 } = 层次(vis);
  const 旧 = {};
  for (const id of 见) {
    const p = 记录?.卡们[id] ?? 记录?.收纳?.[id];
    if (p) 旧[id] = p;
  }
  // 根被用户拖动时，它的分支（含折叠中的卡）跟着平移。仅改连线、删除根不触发平移。
  function 移支(id, dx, dy) {
    if (旧[id]) {
      const p = 旧[id];
      旧[id] = { ...p, ...平移点(p, dx, dy), ...(p.手调 ? { 手调: 平移点(p.手调, dx, dy) } : {}) };
    }
    for (const n of 下.get(id) ?? []) 移支(n.node_id, dx, dy);
  }
  for (const n of 根们) {
    const id = n.node_id, p = 旧[id], 锚 = n.独立摆放;
    if (p && 有坐标(锚) && !同点(锚, p.锚) && !落位?.分支.has(id)) 移支(id, 锚.x - p.x, 锚.y - p.y);
  }
  const 初排 = !整理 && !vis.some(n => 有坐标(旧[n.node_id])) ? 图纸起点(vis, 尺, 规格, 连线们) : null;
  const 插入 = !整理 && !试排 && 落位?.同层插入;
  const 预览 = 插入 ? 采用插入(vis, 尺, 规格, 旧, 落位, 连线们, 见, 全图) : null;
  const 全位 = 预览 ?? 局部落位(vis, 连线们, 尺, 规格, 整理?.pos ?? 初排?.pos ?? 旧,
    插入 ? null : 试排 ?? 落位, { 全线, 记录: 整理 || 试排 ? null : 记录, 收起锚 });
  return 组装图纸(vis, 尺, 规格, 连线们, 全线, 全位, { 旧, 记录, 整理, 落位, 全图 });
}

function 组装图纸(vis, 尺, 规格, 连线们, 全线, 全位, { 旧 = {}, 记录, 整理, 落位, 全图 } = {}) {
  const 方向 = 规格.方向, 竖 = 方向 === '竖';
  const { 根们, 下 } = 层次(vis);
  const { 上游 } = 图纸邻接(全线);
  const pos = {}, 卡们 = {}, 旧独立偏移 = new Map();
  for (const n of vis) {
    const id = n.node_id, p = 全位[id];
    卡们[id] = { x: p.x, y: p.y, w: 尺.宽(n), h: 尺.高(n), 锚: n.独立摆放, 母键: JSON.stringify([...(上游.get(id) ?? [])].sort()) };
    if (!整理 && 旧[id]?.手调 && id !== 落位?.编号) 卡们[id].手调 = 旧[id].手调;
    pos[id] = p;
    if (n.卡片偏移 && !n.上一层) 旧独立偏移.set(id, 竖 ? 转点(n.卡片偏移) : n.卡片偏移);
  }
  const 主 = { pos, 方向, 连线们, 全线, 框们: [], 树框们: [], 组们: [], 旧独立偏移, 自由分支: new Map(),
    线们: 连线们.map(l => ({ ...l, 竖, 色: 'ink' })), ...台树加号(vis, pos, 尺, 规格) };
  for (const 根 of 根们) {
    const 们 = new Set([根.node_id]);
    for (const id of 们) for (const n of 下.get(id)) 们.add(n.node_id);
    const { x0, x1, y0, y1 } = 摆放边界([...们].map(id => 卡们[id]));
    主.树框们.push({ 根: 根.node_id, 们: [...们], x: x0 - 18, y: y0 - 18, w: x1 - x0 + 36, h: y1 - y0 + 36 });
  }
  合并树框(主, vis.map(n => n.并行母组 ? { ...n, 并行母组: null } : n), 连线们);
  for (const b of 主.树框们) {
    const p = pos[b.根], x0 = b.x - p.x, y0 = b.y - p.y;
    主.自由分支.set(b.根, { x0, y0, x1: x0 + b.w, y1: y0 + b.h });
  }
  主.占位 = Object.values(卡们);
  const 界 = 摆放边界(主.树框们) ?? { x0: 0, x1: 0, y0: 0, y1: 0 };
  // ELK 返回的原始路线还没有几何缓存键。对齐过的端点不能继续用移动前的折点。
  const 原线 = 整理 ? 整理.线路组.filter(g => [...g.源们, ...g.目标们].every(id => 同点(整理.pos[id], 全位[id])))
    : 记录?.线路组 ?? [];
  const { 线路组, ...路线 } = 局部走线(卡们, 连线们, 方向, 原线);
  const 收纳 = 收纳折叠卡(全图, 卡们, 记录);
  return { ...主, ...路线, 界, w: 界.x1 + 400, h: 界.y1 + 300, 记录: { 卡们, 线路组, 收纳 } };
}
