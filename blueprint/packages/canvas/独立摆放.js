const 摆放网格 = 24;
const 摆放间距 = 12;
const 坐标向上 = n => Math.ceil(n / 摆放网格) * 摆放网格;
const 坐标向下 = n => Math.floor(n / 摆放网格) * 摆放网格;
const 靠网格 = n => Math.round(n / 摆放网格) * 摆放网格;

export function 摆放边界(盒们) {
  if (!盒们.length) return null;
  return { x0: Math.min(...盒们.map(b => b.x)), y0: Math.min(...盒们.map(b => b.y)),
    x1: Math.max(...盒们.map(b => b.x + b.w)), y1: Math.max(...盒们.map(b => b.y + b.h)) };
}

/** 图纸折线只用 M、H、V 和圆角 Q。按线段留空间，开放折线中间的空白。 */
export function 折线占位(d) {
  const 盒们 = [];
  let p;
  for (const [, 命令, 参数] of (d ?? '').matchAll(/([MHVQ])([^MHVQ]*)/g)) {
    const [a, b, c, e] = 参数.trim().split(/[\s,]+/).map(Number);
    if (命令 === 'M') { p = { x: a, y: b }; continue; }
    if (!p) continue;
    const 到 = 命令 === 'H' ? { x: a, y: p.y } : 命令 === 'V' ? { x: p.x, y: a } : { x: c, y: e };
    const 控 = 命令 === 'Q' ? { x: a, y: b } : 到;
    const x = Math.min(p.x, 控.x, 到.x), y = Math.min(p.y, 控.y, 到.y);
    const w = Math.max(p.x, 控.x, 到.x) - x, h = Math.max(p.y, 控.y, 到.y) - y;
    if (w || h) 盒们.push({ x, y, w, h });
    p = 到;
  }
  return 盒们;
}

/** 找离指针最近、不碰到其他占位的整体位移。 */
export function 拖动空位Of(移动, 留在原处, 间距 = 8) {
  const 禁区 = 移动.flatMap(a => 留在原处.map(b => ({
    左: Math.floor(b.x - a.x - a.w - 间距),
    右: Math.ceil(b.x + b.w - a.x + 间距),
    上: Math.floor(b.y - a.y - a.h - 间距),
    下: Math.ceil(b.y + b.h - a.y + 间距),
  }))).sort((a, b) => a.上 - b.上);
  const 在列内 = (b, x) => b.左 < x && x < b.右;
  return (x, y, 最大避让 = Infinity, 范围) => {
    const 左界 = Math.ceil(范围?.x0 ?? -Infinity), 右界 = Math.floor(范围?.x1 ?? Infinity);
    const 上界 = Math.ceil(范围?.y0 ?? -Infinity), 下界 = Math.floor(范围?.y1 ?? Infinity);
    if (左界 > 右界 || 上界 > 下界) return null;
    x = Math.min(右界, Math.max(左界, x));
    y = Math.min(下界, Math.max(上界, y));
    if (!禁区.some(b => 在列内(b, x) && b.上 < y && y < b.下)) return { x, y };
    const 附近 = 禁区.filter(b => b.左 < x + 最大避让 && b.右 > x - 最大避让
      && b.上 < y + 最大避让 && b.下 > y - 最大避让);
    const 竖边 = new Set(附近.flatMap(b => [b.左, b.右]));
    let 最近 = null, 最短 = 最大避让 ** 2;
    const 试一列 = 横 => {
      if (横 < 左界 || 横 > 右界) return;
      const 横距 = (横 - x) ** 2;
      if (横距 > 最短) return;
      const 障碍 = 附近.filter(b => 在列内(b, 横));
      let 上 = y, 下 = y;
      for (const b of 障碍) if (b.上 < 下 && 下 < b.下) 下 = b.下;
      for (let i = 障碍.length - 1; i >= 0; i--) {
        const b = 障碍[i];
        if (b.上 < 上 && 上 < b.下) 上 = b.上;
      }
      if (上 < 上界 && 下 > 下界) return;
      const 纵 = 下 > 下界 || (上 >= 上界 && y - 上 <= 下 - y) ? 上 : 下;
      const 距离 = 横距 + (纵 - y) ** 2;
      if (距离 <= 最短 && (!最近 || 距离 < 最短)) {
        最短 = 距离;
        最近 = { x: 横, y: 纵 };
      }
    };
    // 最近的点在经过指针的列上，或在某块禁区的竖边上。
    试一列(x);
    for (const 横 of 竖边) 试一列(横);
    return 最近;
  };
}

/** 自动排版用。搜索碰撞边缘上的网格点，优先试离原落点最近的。 */
export function 独立空位(想放, 相对界, 占着, { 最右 = Infinity, 同列范围 = 0, 首选, 顺排 } = {}) {
  const 上限 = 坐标向下(最右);
  const 始 = 首选 ?? { x: Math.min(靠网格(想放.x), 上限), y: 靠网格(想放.y) };
  const 禁区 = 占着.map(b => ({
    x0: b.x - 摆放间距 - 相对界.x1, y0: b.y - 摆放间距 - 相对界.y1,
    x1: b.x + b.w + 摆放间距 - 相对界.x0, y1: b.y + b.h + 摆放间距 - 相对界.y0,
  }));
  if (!同列范围 && !禁区.some(b => b.x0 < 始.x && 始.x < b.x1 && b.y0 < 始.y && 始.y < b.y1)) return 始;
  // 默认排位遇到手动摆放的树，沿原行或列向后找空位，避免新树挤到旁边。
  if (顺排) {
    const 轴 = 顺排 === '横' ? 'y' : 'x', 另 = 轴 === 'x' ? 'y' : 'x';
    const 开始 = 轴 + '0', 结束 = 轴 + '1';
    let 位 = 始[轴];
    for (const b of 禁区.filter(b => b[另 + '0'] < 始[另] && 始[另] < b[另 + '1']).sort((a, b) => a[开始] - b[开始])) {
      if (b[开始] < 位 && 位 < b[结束]) 位 = Math.ceil(b[结束]);
    }
    return { ...始, [轴]: 位 };
  }
  if (同列范围) {
    const x = Math.min(Math.round(想放.x), Math.floor(最右));
    const 同列 = 禁区.filter(b => b.x0 < x && x < b.x1);
    // 先试卡片中心线，吸附背景网格会把本来能直连的两张卡错开。
    if (!同列.some(b => b.y0 < 想放.y && 想放.y < b.y1)) return { x, y: 想放.y };
    const y = [始.y, ...同列.flatMap(b => [坐标向下(b.y0), 坐标向上(b.y1)])]
      .sort((a, b) => Number(a > 始.y) - Number(b > 始.y) || Math.abs(a - 想放.y) - Math.abs(b - 想放.y))
      .find(y => Math.abs(y - 想放.y) <= 同列范围 && !同列.some(b => b.y0 < y && y < b.y1));
    if (y != null) return { x, y };
  }
  const 候选 = [], 见过 = new Set();
  const 可试 = (x, y) => {
    x = Math.min(x, 上限);
    const key = `${x},${y}`;
    if (见过.has(key)) return;
    见过.add(key);
    候选.push({ x, y, 距: (x - 想放.x) ** 2 + (y - 想放.y) ** 2 });
  };
  可试(始.x, 始.y);
  while (候选.length) {
    候选.sort((a, b) => b.距 - a.距 || b.y - a.y || b.x - a.x);
    const { x, y } = 候选.pop();
    const 撞着 = 禁区.filter(b => b.x0 < x && x < b.x1 && b.y0 < y && y < b.y1);
    if (!撞着.length) return { x, y };
    for (const b of 撞着) {
      可试(坐标向下(b.x0), y);
      可试(坐标向上(b.x1), y);
      可试(x, 坐标向下(b.y0));
      可试(x, 坐标向上(b.y1));
    }
  }
  return 始;
}

export function 树框相对界({ pos, 框 }, 号, 界 = 框) {
  const { x, y } = pos[号];
  return { x0: 界.x0 - x, y0: 界.y0 - y, x1: 界.x1 - x, y1: 界.y1 - y };
}

/** 先在当前视野中找离中心最近的空位。放不下时，从同一中心就近找画外空位。 */
export function 视野独立空位(视野, 占位, 障碍) {
  const { x, y, w, h } = 占位;
  const 中心 = 自由树坐标({ x: (视野.x0 + 视野.x1 - w) / 2 - x, y: (视野.y0 + 视野.y1 - h) / 2 - y });
  const 放 = 拖动空位Of([占位], 障碍, 摆放间距);
  return 放(中心.x, 中心.y, Infinity, {
    x0: 视野.x0 - x, y0: 视野.y0 - y, x1: 视野.x1 - x - w, y1: 视野.y1 - y - h,
  }) ?? 放(中心.x, 中心.y);
}

export const 自由树坐标 = ({ x, y }) => ({ x: Math.round(x), y: Math.round(y) });

/** 每棵树先在本地排好，再整体平移到图纸。新旧根节点共用同一套默认位置和拖放规则。 */
export function 排独立分支(分支们, 规格) {
  const 横 = 规格.方向 === '横';
  const 主 = { pos: {}, 线们: [], 前加号们: [], 组加号们: [], 组们: [], 框们: [], 根: null, 接口: null,
    自由分支: new Map(), 占位: [], 树框们: [], 方向: 横 ? '横' : '竖', ...(!横 ? { 排顶: [], 排高: [] } : {}) };
  // 按根顺序保留自动位置，移动其中一棵时，别的树不用跟着挪。
  const 普通 = [], 靠节点 = [];
  let 起 = 横 ? 规格.顶 : 规格.左, 上框尾 = -Infinity;
  for (const 项 of 分支们) {
    const { 根, 参考, 排 } = 项, { 占位, 界 } = 排;
    const 原 = 排.pos[根.node_id], 相对界 = 树框相对界(排, 根.node_id, 占位);
    const 固定 = Number.isFinite(根.独立摆放?.x) && Number.isFinite(根.独立摆放?.y);
    const 移 = Math.max(起 - (横 ? 界.y0 : 界.x0), 上框尾 + 摆放间距 - (横 ? 占位.y0 : 占位.x0));
    const 默认 = 横 ? { x: 原.x, y: 原.y + 移 } : { x: 原.x + 移, y: 原.y };
    const 当前 = { ...项, 原, 相对界, 固定, 默认 };
    if (参考) { 靠节点.push(当前); continue; }
    普通.push(当前);
    起 = (横 ? 界.y1 : 界.x1) + 移 + 规格.根缝;
    上框尾 = (横 ? 占位.y1 : 占位.x1) + 移;
  }
  const 根组们 = [], 自动占位 = [];
  const 摆 = ({ 根, 排, 参考, 参考高, 宽, 高, 原, 相对界, 默认, 固定, 偏移 }) => {
    const 接到 = !固定 && 主.pos[参考];
    const 层距 = 规格.横层距 ?? 72;
    let p = 固定 ? 自由树坐标(根.独立摆放) : 默认;
    if (接到) p = 独立空位({ x: 接到.x - 层距 - 宽, y: 接到.y + (参考高 - 高) / 2 },
      相对界, 自动占位, { 最右: 接到.x - 层距 / 2 - 相对界.x1, 同列范围: 高 * 3 });
    if (偏移) p = { x: p.x + 偏移.x, y: p.y + 偏移.y };
    const dx = p.x - 原.x, dy = p.y - 原.y, 号 = 根.node_id;
    const 外框 = 树框相对界(排, 号);
    主.自由分支.set(号, 外框);
    for (const [id, 点] of Object.entries(排.pos)) 主.pos[id] = { x: 点.x + dx, y: 点.y + dy };
    主.线们.push(...排.线们);
    for (const 加 of 排.前加号们) 主.前加号们.push({ ...加, x: 加.x + dx, y: 加.y + dy });
    for (const 加 of 排.组加号们) 主.组加号们.push({ ...加, x: 加.x + dx, y: 加.y + dy });
    if (!横 && !主.排顶.length) {
      主.排顶 = 排.排顶.map(y => y + dy);
      主.排高 = 排.排高;
    }
    for (const 组 of 排.组们) {
      const d = 横 ? dx : dy, c = 横 ? dy : dx;
      const 列表 = 组.上一层 == null ? 根组们 : 主.组们;
      列表.push({ ...组, 深起: 组.深起 + d, 交起: 组.交起 + c, 交止: 组.交止 + c,
        ...(!横 ? { y: 组.y + dy, x0: 组.x0 + dx, x1: 组.x1 + dx } : {}) });
    }
    const 框Of = (点, 界 = 相对界) => ({ x: 点.x + 界.x0, y: 点.y + 界.y0, w: 界.x1 - 界.x0, h: 界.y1 - 界.y0 });
    const 框 = 框Of(p);
    // 前置卡按默认槽位排。移动一棵无关的树不会让前置卡跳走。
    if (!参考) 自动占位.push(框Of(默认));
    else if (!固定) 自动占位.push(框);
    主.占位.push({ 独立根: 号, ...框 });
    主.树框们.push({ 根: 号, 们: Object.keys(排.pos), ...框Of(p, 外框) });
  };
  for (const 项 of 普通) 摆(项);
  while (靠节点.length) {
    const i = 靠节点.findIndex(({ 参考, 固定 }) => 固定 || 主.pos[参考]);
    摆(靠节点.splice(Math.max(0, i), 1)[0]);
  }
  if (根组们.length) {
    const 深起 = Math.min(...根组们.map(g => g.深起)), 交起 = Math.min(...根组们.map(g => g.交起));
    const 深长 = Math.max(...根组们.map(g => g.深起 + g.深长)) - 深起, 交止 = Math.max(...根组们.map(g => g.交止));
    主.组们.unshift({ 上一层: null, 们: 分支们.flatMap(({ 排 }) => 排.组们[0].们), 深起, 深长, 交起, 交止,
      ...(!横 ? { y: 深起, h: 深长, x0: 交起, x1: 交止 } : {}) });
  }
  const 界 = 摆放边界(主.占位) ?? { x0: 规格.左, y0: 规格.顶, x1: 规格.左, y1: 规格.顶 };
  主.界 = { x0: 界.x0 - 20, y0: 界.y0 - 20, x1: 界.x1 + 20, y1: 界.y1 + 20 };
  主.w = Math.max(规格.左, 界.x1) + 400;
  主.h = Math.max(规格.顶, 界.y1) + 300;
  return 主;
}
