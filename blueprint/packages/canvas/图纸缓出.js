// 镜头滑动的缓动：与图纸 CSS 的 cubic-bezier(.22,1,.36,1) 使用同一条曲线。
export function 图纸缓出(progress) {
  const x = Math.max(0, Math.min(1, progress));
  if (x === 0 || x === 1) return x;
  const position = t => 3 * (1 - t) ** 2 * t * .22 + 3 * (1 - t) * t ** 2 * .36 + t ** 3;
  let lo = 0, hi = 1;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (position(mid) < x) lo = mid; else hi = mid;
  }
  return 1 - (1 - (lo + hi) / 2) ** 3;
}
