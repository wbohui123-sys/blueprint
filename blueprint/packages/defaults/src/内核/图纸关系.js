// 拖放前后的关系约定。节点状态、队员的运行状态、折叠和坐标不参与比对。
export function 图纸关系(nodes, 连线们) {
  const 同层 = new Map(), 母组 = new Map(), 正式 = new Set();
  for (const n of nodes) {
    if (n.灰 || n.队员 || n.隐藏) continue;
    const id = n.node_id ?? n.编号 ?? n.键;
    const 母 = n.上一层 ?? n.接在 ?? '';
    正式.add(id);
    if (!同层.has(母)) 同层.set(母, []);
    同层.get(母).push([id, n.序 ?? 0]);
    if (!n.并行母组) continue;
    if (!母组.has(n.并行母组)) 母组.set(n.并行母组, []);
    母组.get(n.并行母组).push(id);
  }
  const 层 = [...同层.keys()].sort().map(母 => [母, 同层.get(母)
    .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0], 'en', { numeric: true })).map(([id]) => id)]);
  const 组 = [...母组.values()].filter(们 => 们.length > 1).map(们 => 们.sort()).sort((a, b) => a[0].localeCompare(b[0]));
  const 线 = 连线们.filter(l => 正式.has(l.从) && 正式.has(l.到)).map(l => [l.从, l.到]).sort();
  return JSON.stringify([层, 组, 线]);
}

export function 图纸邻接(连线们) {
  const 上游 = new Map(), 下游 = new Map();
  for (const { 从, 到 } of 连线们) {
    if (!上游.has(到)) 上游.set(到, new Set());
    if (!下游.has(从)) 下游.set(从, new Set());
    上游.get(到).add(从);
    下游.get(从).add(到);
  }
  return { 上游, 下游 };
}

export function 图纸可达(下游, 起点) {
  const 到过 = new Set(起点);
  for (const id of 到过) for (const 子 of 下游.get(id) ?? []) 到过.add(子);
  return 到过;
}

export function 图纸独占后续(连线们, 编号) {
  const { 上游, 下游 } = 图纸邻接(连线们);
  const 带走 = new Set([编号]);
  const 剩余 = new Map();
  for (const id of 带走) for (const 子 of 下游.get(id) ?? []) {
    const 几 = (剩余.get(子) ?? 上游.get(子).size) - 1;
    剩余.set(子, 几);
    if (!几) 带走.add(子);
  }
  return 带走;
}

export function 图纸层级(编号们, 连线们) {
  const 在 = new Set(编号们), 层 = new Map(编号们.map(id => [id, 0]));
  const { 上游, 下游 } = 图纸邻接(连线们.filter(({ 从, 到 }) => 在.has(从) && 在.has(到)));
  const 剩余 = new Map(编号们.map(id => [id, 上游.get(id)?.size ?? 0]));
  const 队列 = 编号们.filter(id => !剩余.get(id));
  for (const id of 队列) for (const 子 of 下游.get(id) ?? []) {
    层.set(子, Math.max(层.get(子), 层.get(id) + 1));
    const 几 = 剩余.get(子) - 1;
    剩余.set(子, 几);
    if (!几) 队列.push(子);
  }
  if (队列.length !== 编号们.length) throw new Error('连线不能接成一个圈');
  return 层;
}

/** 每个连通图按真实上游分层。同层顺序使用持久化的序，允许跨母节点换位。 */
export function 图纸图层(nodes, 线们) {
  const 按号 = new Map(nodes.map(n => [n.node_id, n]));
  const 邻 = new Map(nodes.map(n => [n.node_id, new Set()]));
  for (const { 从, 到 } of 线们) if (邻.has(从) && 邻.has(到)) {
    邻.get(从).add(到);
    邻.get(到).add(从);
  }
  const 深 = 图纸层级([...按号.keys()], 线们);
  const 已收 = new Set(), 图们 = [];
  const 先来 = (a, b) => (Number(a.序) || 0) - (Number(b.序) || 0)
    || a.node_id.localeCompare(b.node_id, 'en', { numeric: true });
  for (const id of [...按号.keys()].sort()) {
    if (已收.has(id)) continue;
    const 层们 = [];
    for (const k of 图纸可达(邻, [id])) {
      已收.add(k);
      (层们[深.get(k)] ??= []).push(按号.get(k));
    }
    for (const 们 of 层们) 们.sort(先来);
    图们.push(层们);
  }
  return 图们;
}

export function 图纸层序(nodes, 线们) {
  const 正式 = nodes.filter(n => !n.灰 && !n.队员 && !n.隐藏)
    .map(n => ({ node_id: n.node_id ?? n.编号 ?? n.键, 序: n.序 }));
  return JSON.stringify(图纸图层(正式, 线们).map(组件 => 组件.map(层 => 层.map(n => n.node_id))));
}
