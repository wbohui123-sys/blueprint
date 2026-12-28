import { ELK路径 } from './ELK排版.js';

// 静态分段已经包含共享线、跨线缺口和 ELK 折点。只让这些坐标跟随卡片，
// 不在运动中从逻辑边再猜一次路径。同一主干上的拐点和黑点共用坐标。
export function 生成跟线帧(排) {
  const { 卡们, 线路组 } = 排.记录;
  const [主, 侧, 宽, 高] = 排.方向 === '横' ? ['x', 'y', 'w', 'h'] : ['y', 'x', 'h', 'w'];
  const 按目标 = new Map();
  for (const 组 of 线路组) for (const id of 组.目标们) 按目标.set(id, 组);
  const 归组 = 排.路径们.map(l => 按目标.get(l.真实边[0].到));
  const 原点 = { x: 0, y: 0 };
  const 近 = (a, b) => Math.abs(a - b) < .01;

  function 变换(组, 偏移) {
    const ids = [...组.源们, ...组.目标们];
    if (!ids.some(id => 偏移.has(id))) return null;
    const 偏 = id => 偏移.get(id) ?? 原点;
    const 平均 = k => ids.reduce((和, id) => 和 + 偏(id)[k], 0) / ids.length;
    const 干移 = 平均(主), 侧移 = 平均(侧);
    const 端口 = (id, 出) => {
      const c = 卡们[id];
      return { id, 轴: c[主] + (出 ? c[宽] : 0), 行: c[侧] + c[高] / 2, 卡: c };
    };
    const 出口 = 组.源们.map(id => 端口(id, true)), 入口 = 组.目标们.map(id => 端口(id, false));
    const 端们 = [...出口, ...入口];
    const 移点 = p => {
      const 同行 = 端们.find(端 => 近(端.行, p[侧]));
      return { [主]: p[主] + 干移, [侧]: p[侧] + (同行 ? 偏(同行.id)[侧] : 侧移) };
    };
    // ELK 允许同一张卡有多个出端口，保留其原始偏心量。
    const 贴卡 = (p, 端们) => {
      const 端 = 端们.find(({ 轴, 卡 }) => 近(轴, p[主]) && p[侧] >= 卡[侧] && p[侧] <= 卡[侧] + 卡[高]);
      return 端 && { x: p.x + 偏(端.id).x, y: p.y + 偏(端.id).y };
    };
    const 路径 = ([a, b]) => {
      if (a[主] === b[主]) return ELK路径([移点(a), 移点(b)]);
      const 首 = 贴卡(a, 出口), 尾 = 贴卡(b, 入口);
      const p = 首 || 移点(a), q = 尾 || 移点(b);
      if (近(p[侧], q[侧])) return ELK路径([p, q]);
      // 原来对齐的端口在移动中错开时，沿既有拐点补一小段。
      const 折 = 首 && 尾 ? (p[主] + q[主]) / 2 : 首 ? q[主] : p[主];
      const [进, 转] = 主 === 'x' ? ['H', 'V'] : ['V', 'H'];
      return `M${p.x},${p.y}${进}${折}${转}${q[侧]}${进}${q[主]}`;
    };
    return { 移点, 路径 };
  }
  return 偏移 => {
    if (!偏移.size) return 排;
    const 动 = new Map(线路组.map(g => [g, 变换(g, 偏移)]));
    const 路径们 = 排.路径们.map((l, i) => {
      const 变 = 动.get(归组[i]);
      return 变 ? { ...l, d: 变.路径(l.点们) } : l;
    });
    const 接点们 = 线路组.flatMap(g => 动.get(g) ? g.接点们.map(动.get(g).移点) : g.接点们);
    return { 路径们, 接点们 };
  };
}
