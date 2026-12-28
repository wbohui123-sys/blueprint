import { 图纸邻接, 图纸独占后续, 图纸层级 } from '../defaults/src/内核/图纸关系.js';

// 隐藏卡仅保留几何快照，不再是可见排版的障碍。每次跟随最近的上游平移，
// 因而折叠期间挪动整支或整理可见图后，重新展开仍能恢复支内相对位置。
export function 收纳折叠卡(全图, 卡们, 记录) {
  const 收纳 = {};
  if (!全图) return 收纳;
  const 号们 = 全图.nodes.map(n => n.node_id);
  if (号们.every(id => 卡们[id])) return 收纳;
  const 旧 = id => 记录?.卡们[id] ?? 记录?.收纳?.[id];
  const { 上游 } = 图纸邻接(全图.连线们);
  const 层 = 图纸层级(号们, 全图.连线们);
  for (const id of 号们.sort((a, b) => 层.get(a) - 层.get(b))) {
    if (卡们[id]) continue;
    const p = 旧(id);
    // 初次打开时已经折叠的卡尚未量过尺寸，等第一次展开时再排。
    if (!p) { 收纳[id] = null; continue; }
    const 母 = [...(上游.get(id) ?? [])].find(k => 旧(k) && (卡们[k] || 收纳[k]));
    if (!母) { 收纳[id] = p; continue; }
    const 后 = 卡们[母] ?? 收纳[母], 前 = 旧(母);
    const 随移 = q => ({ x: q.x + (后.x - 前.x), y: q.y + (后.y - 前.y) });
    收纳[id] = { ...p, ...随移(p), ...(p.手调 ? { 手调: 随移(p.手调) } : {}) };
  }
  return 收纳;
}

// 只处理这一帧发生可见性变化的兄弟组。横排沿 y 轴收放，竖排交换坐标轴。
export function 折叠让位(卡, 线们, 全线, 记录, 间距, 锚, 就近放) {
  if (!记录) return;
  const 旧 = 记录.卡们, 藏 = 记录.收纳 ?? {};
  const 重现 = new Set(Object.keys(藏).filter(id => 卡.has(id)));
  const 收起 = new Set(), 展开 = new Set();
  for (const { 从, 到 } of 全线) {
    if (!卡.has(从) || !旧[从]) continue;
    if (!卡.has(到) && 旧[到]) 收起.add(从);
    if (重现.has(到)) 展开.add(从);
  }
  if (!收起.size && !重现.size) return;
  const { 上游, 下游 } = 图纸邻接(线们);
  // 没有历史位置时，新展开的同组子卡以母卡为中心排开。
  for (const 母 of 展开) {
    const 子 = [...(下游.get(母) ?? [])];
    if (!子.length || !子.every(id => 重现.has(id) && !藏[id] && 上游.get(id).size === 1)) continue;
    const p = 卡.get(母);
    let y = p.y + (p.h + 间距 - 子.reduce((总, id) => 总 + 卡.get(id).h + 间距, 0)) / 2;
    for (const id of 子) { const b = 卡.get(id); b.y = y; y += b.h + 间距; }
  }
  const { 上游: 完整上游 } = 图纸邻接(全线);
  const 已排 = new Set();
  const 变化 = new Set([...收起, ...展开]);
  const 横跨 = (a, b) => a.x < b.x + b.w + 24 && b.x < a.x + a.w + 24;
  for (const id of 变化) {
    if (已排.has(id) || !上游.has(id)) continue;
    // 按完整上游集合分组，不能因为某条入线暂时隐藏就把共享卡当成独占分支。
    const 母们 = [...上游.get(id)];
    const 同母 = k => 完整上游.get(k)?.size === 母们.length && 母们.every(母 => 完整上游.get(k).has(母));
    if (!同母(id)) continue;
    const 同组 = [...下游.get(母们[0])].filter(k => 同母(k) && Math.abs(卡.get(k).x - 卡.get(id).x) < 12)
      .sort((a, b) => 卡.get(a).y - 卡.get(b).y);
    if (同组.length < 2) continue;
    for (const k of 同组) 已排.add(k);
    // 首次读取旧图可能一次收起多支，此时选离上游中心最近的一张作为锚。
    const 中心 = k => 卡.get(k).y + 卡.get(k).h / 2;
    const 参照 = 母们.reduce((和, k) => 和 + 中心(k), 0) / 母们.length;
    const 距 = k => Math.abs(中心(k) - 参照);
    const 中 = 同组.includes(锚) ? 锚 : 同组.filter(k => 变化.has(k)).sort((a, b) => 距(a) - 距(b))[0];
    const i = 同组.indexOf(中);
    const 块们 = 同组.map(k => {
      const 们 = new Set([...图纸独占后续(全线, k)].filter(号 => 卡.has(号)));
      const 盒 = [...们].map(号 => 卡.get(号));
      return { 们, 盒, 固定: [...们].some(号 => 旧[号]?.手调 || 藏[号]?.手调),
        起: Math.min(...盒.map(b => b.y)), 止: Math.max(...盒.map(b => b.y + b.h)) };
    });
    // 以点击卡为界分别向两侧计算。收起只向内消除空隙，展开只把冲突传到第一个空档。
    const 收 = 同组.some(k => 收起.has(k));
    for (const 顺 of [-1, 1]) {
      const 待移 = [];
      let 邻 = 块们[i];
      for (let j = i + 顺; 块们[j]; j += 顺) {
        const 块 = 块们[j];
        if (块.固定) break;
        const 差 = 顺 > 0 ? 邻.止 + 间距 - 块.起 : 邻.起 - 间距 - 块.止;
        if (!收 && 差 * 顺 <= 0) break;
        const 偏 = 收 && 差 * 顺 > 0 ? 0 : 差;
        待移.push({ ...块, 偏 });
        邻 = { 起: 块.起 + 偏, 止: 块.止 + 偏 };
      }
      // 收拢从内向外，展开从外向内。遇到别的分支或手调卡便停，不越过它换位。
      for (const 块 of 收 ? 待移 : 待移.reverse()) {
        let 偏 = 块.偏;
        if (!偏) continue;
        for (const [k, b] of 卡) {
          if (块.们.has(k) || 重现.has(k)) continue;
          for (const a of 块.盒) {
            if (!横跨(a, b)) continue;
            if (偏 > 0 && b.y >= a.y + a.h) 偏 = Math.min(偏, Math.max(0, b.y - a.y - a.h - 间距));
            if (偏 < 0 && a.y >= b.y + b.h) 偏 = Math.max(偏, Math.min(0, b.y + b.h + 间距 - a.y));
          }
        }
        for (const b of 块.盒) b.y += 偏;
      }
    }
  }
  // 其余列不动。共享后续、已手调的卡或别的树占用了旧位置时，只给重现的卡找空位。
  const 障碍 = [...卡].filter(([id]) => !重现.has(id)).map(([, b]) => b);
  for (const id of [...重现].sort((a, b) => 卡.get(a).y - 卡.get(b).y)) {
    const b = 卡.get(id);
    b.y = 就近放([{ ...b, x: 0, y: 0 }], 障碍, b, 间距).y;
    障碍.push(b);
  }
}
