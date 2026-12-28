// 保序回归（PAVA）。扣除前面卡片和间距后，只需令坐标非递减。
// 每次合并相邻逆序块，最后把各块的均值限制在两张固定邻卡之间。
export function 保序落点(序列, 间距, 起, 止) {
  const 块们 = [], 偏移 = [];
  let 长 = 0;
  for (const { y, h, 手调 } of 序列) {
    const 权 = 手调 ? 8 : 1;
    const 块 = { 首: 偏移.length, 权, 和: 权 * (y - 长) };
    偏移.push(长);
    长 += h + 间距;
    while (块们.length) {
      const 前 = 块们.at(-1);
      if (前.和 / 前.权 <= 块.和 / 块.权) break;
      块们.pop();
      块.首 = 前.首;
      块.和 += 前.和;
      块.权 += 前.权;
    }
    块们.push(块);
  }
  const 末 = 止 - 长;
  if (末 < 起) return null;
  for (const [i, 块] of 块们.entries()) {
    const y = Math.max(起, Math.min(末, 块.和 / 块.权));
    const 尾 = 块们[i + 1]?.首 ?? 序列.length;
    for (let j = 块.首; j < 尾; j++) 偏移[j] += y;
  }
  return 偏移;
}

// x 表示层深，y 表示层内位置。分支只做整体平移，其他列不参与让位。
export function 同层插位(卡, 间距, { 编号, 目标, 前, 分支, 可让, x, 微调 }) {
  const 源 = 卡.get(编号), 靶 = 卡.get(目标);
  if (!源 || !靶 || 分支.has(目标)) return null;
  const 靠近 = (a, b) => a.x < b.x + b.w + 24 && b.x < a.x + a.w + 24;
  const 插 = { id: 编号, x: x ?? 靶.x, w: 源.w, h: 源.h,
    y: 前 ? 靶.y - 源.h - 间距 : 靶.y + 靶.h + 间距 };
  const 列 = [];
  for (const [id, b] of 卡) {
    if (!分支.has(id) && (靠近(靶, b) || 靠近(插, b))) 列.push({ ...b, id });
  }
  列.sort((a, b) => a.y - b.y);
  const i = 列.findIndex(b => b.id === 目标);
  列.splice(前 ? i : i + 1, 0, 插);
  // 先只动目标，空间不足才沿源卡腾空的一侧逐张扩展。隐藏卡及别的图是固定边界。
  const 能推 = b => b && 可让(b.id) && Math.abs(b.x - 靶.x) < 靶.w / 2;
  function 尝试(向下) {
    let 首 = i, 尾 = i + 1, 长 = 源.h + 靶.h + 2 * 间距;
    while (true) {
      const 上 = 列[首 - 1], 下 = 列[尾 + 1];
      // 微调越过首末卡时复用端点槽位，避免整列在一次换位后向外漂移。
      const 起 = 上 ? 上.y + 上.h + 间距 : 微调 && 前 && 首 === i ? 靶.y : -Infinity;
      const 止 = 下 ? 下.y : 微调 && !前 && 尾 === i + 1 ? 靶.y + 靶.h + 间距 : Infinity;
      if (止 - 起 >= 长) {
        const 段 = 列.slice(首, 尾 + 1);
        const 位 = 保序落点(段, 间距, 起, 止);
        if (!位) return null;
        const 移 = new Map();
        for (const [j, b] of 段.entries()) {
          if (b === 插) {
            for (const id of 分支) {
              const p = 卡.get(id);
              if (p) 移.set(id, { ...p, x: p.x - 源.x + 插.x, y: p.y - 源.y + 位[j] });
            }
          } else if (位[j] !== b.y) 移.set(b.id, { ...b, y: 位[j] });
        }
        // 独占后续的轮廓也必须放得下。不可行时绝不跨过邻卡另找一个空位。
        for (const [id, a] of 移) for (const [k, 原] of 卡) {
          if (id === k || (分支.has(id) && 分支.has(k))) continue;
          const b = 移.get(k) ?? 原;
          if (靠近(a, b) && a.y < b.y + b.h + 间距 - .001 && b.y < a.y + a.h + 间距 - .001) return null;
        }
        return 移;
      }
      if (能推(下) && (向下 || !能推(上))) 长 += 列[++尾].h + 间距;
      else if (能推(上)) 长 += 列[--首].h + 间距;
      else return null;
    }
  }
  const 向下 = 源.y > 靶.y;
  return 尝试(向下) ?? 尝试(!向下);
}
