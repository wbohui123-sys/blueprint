import { 摆放边界, 独立空位 } from './独立摆放.js';
import { 先后 } from './台树.js';

const ELK点 = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);
const ELK边键 = ({ 从, 到 }) => `${从}\u0000${到}`;
export const ELK路径 = ([a, b]) => `M${a.x},${a.y}${a.x === b.x ? `V${b.y}` : `H${b.x}`}`;

export function 直连分组(编号们, 连线们) {
  const 按号 = new Set(编号们);
  const 上游 = new Map();
  for (const { 从, 到 } of 连线们) if (按号.has(从) && 按号.has(到)) {
    if (!上游.has(到)) 上游.set(到, new Set());
    上游.get(到).add(从);
  }
  const 组们 = new Map();
  for (const id of 编号们) {
    if (!上游.has(id)) continue;
    const 源们 = [...上游.get(id)].sort();
    const key = JSON.stringify(源们);
    if (!组们.has(key)) 组们.set(key, { id: `汇合:${组们.size}`, 源们, 目标们: [] });
    组们.get(key).目标们.push(id);
  }
  return [...组们.values()];
}

/** 一个完整上游集合对应一个虚拟汇合点。每个虚拟点使用普通二元边。 */
export function ELK图纸输入(节点们, 连线们, 尺, 规格) {
  const 横 = 规格.方向 === '横';
  const children = [...节点们].sort(先后).map(n => ({ id: n.node_id, width: 尺.宽(n), height: 尺.高(n) }));
  const 按号 = new Map(children.map(n => [n.id, n]));
  const 组们 = 直连分组([...按号.keys()], 连线们), 路径归属 = new Map(), edges = [];
  const 端口 = (n, 名, 出) => {
    n.layoutOptions = { 'elk.portConstraints': 'FIXED_SIDE' };
    const id = `${n.id}:${名}`;
    (n.ports ??= []).push({ id, width: 0, height: 0, layoutOptions: { 'elk.port.side': 横 ? 出 ? 'EAST' : 'WEST' : 出 ? 'SOUTH' : 'NORTH' } });
    return id;
  };
  const 接 = (组, source, target, 真实边) => {
    const id = `路线:${edges.length}`;
    edges.push({ id, sources: [source], targets: [target] });
    路径归属.set(id, { 组: 组.id, 真实边 });
  };
  for (const 组 of 组们) {
    const 长 = 组.源们.length > 1 ? 18 : 1;
    const n = { id: 组.id, width: 横 ? 长 : 1, height: 横 ? 1 : 长 };
    children.push(n);
    const 入 = 端口(n, '入', false), 出 = 端口(n, '出', true);
    for (const 从 of 组.源们) 接(组, 端口(按号.get(从), `出:${组.id}`, true), 入, 组.目标们.map(到 => ({ 从, 到 })));
    for (const 到 of 组.目标们) 接(组, 出, 端口(按号.get(到), '入', false), 组.源们.map(从 => ({ 从, 到 })));
  }
  return { 图: { id: '图纸', children, edges, layoutOptions: {
    'elk.algorithm': 'layered', 'elk.direction': 横 ? 'RIGHT' : 'DOWN', 'elk.edgeRouting': 'ORTHOGONAL',
    'elk.layered.layering.strategy': 'LONGEST_PATH_SOURCE', 'elk.layered.considerModelOrder.strategy': 'PREFER_NODES',
    'elk.layered.considerModelOrder.crossingCounterNodeInfluence': '0.1',
    'elk.layered.nodePlacement.bk.fixedAlignment': 'BALANCED', 'elk.layered.mergeEdges': 'false',
    'elk.spacing.nodeNode': String(横 ? 规格.行缝 : 规格.列缝), 'elk.spacing.edgeNode': '12',
    'elk.layered.spacing.nodeNodeBetweenLayers': String(Math.round((横 ? 规格.横层距 ?? 72 : 规格.层距) / 2)),
    'elk.layered.spacing.edgeNodeBetweenLayers': '12', 'elk.layered.spacing.edgeEdgeBetweenLayers': '9',
    'elk.randomSeed': '1',
  } }, 路径归属, 组们 };
}

export function ELK分段(线们) {
  const 同道 = new Map();
  for (const { 点们, 组, 真实边, 汇合 } of 线们) for (let i = 1; i < 点们.length; i++) {
    const a = 点们[i - 1], b = 点们[i];
    if (!ELK点(a) || !ELK点(b)) throw new Error('图纸路线无效');
    const 横 = Math.abs(a.y - b.y) < 0.001;
    if (!横 && Math.abs(a.x - b.x) >= 0.001) throw new Error('图纸路线不是正交线');
    const 固 = Math.round((横 ? a.y : a.x) * 1000) / 1000;
    const 起 = Math.min(横 ? a.x : a.y, 横 ? b.x : b.y), 止 = Math.max(横 ? a.x : a.y, 横 ? b.x : b.y);
    if (止 - 起 < 0.001) continue;
    const key = JSON.stringify([组, 横, 固]);
    if (!同道.has(key)) 同道.set(key, { 组, 横, 固, 们: [] });
    同道.get(key).们.push({ 起, 止, 真实边, 汇合 });
  }
  const 段们 = [];
  for (const { 组, 横, 固, 们 } of 同道.values()) {
    const 断点 = [...new Set(们.flatMap(l => [l.起, l.止]))].sort((a, b) => a - b);
    for (let i = 1; i < 断点.length; i++) {
      const 起 = 断点[i - 1], 止 = 断点[i];
      const 覆盖 = 们.filter(l => l.起 <= 起 && l.止 >= 止);
      const 真实边 = [...new Map(覆盖.flatMap(l => l.真实边).map(l => [ELK边键(l), l])).values()];
      if (真实边.length) 段们.push({ 起, 止, 固, 横, 组, 真实边, 汇合: 覆盖.some(l => l.汇合) });
    }
  }
  const 横们 = 段们.filter(l => l.横), 竖们 = 段们.filter(l => !l.横);
  const 里面 = (x, l) => x > l.起 + .01 && x < l.止 - .01;
  const 边上 = (x, l) => Math.abs(x - l.起) < .01 || Math.abs(x - l.止) < .01;
  return 段们.flatMap(l => {
    const 过线 = (l.横 ? 竖们 : 横们).filter(k => k.组 !== l.组 && 里面(k.固, l) && (l.横 ? 边上(l.固, k) : 里面(l.固, k)));
    let 起 = l.起;
    const 片 = [];
    const 放 = 止 => {
      if (止 - 起 < .01) return;
      const 点们 = [起, 止].map(x => l.横 ? { x, y: l.固 } : { x: l.固, y: x });
      片.push({ 点们, 真实边: l.真实边, 汇合: l.汇合 });
    };
    for (const k of 过线.sort((a, b) => a.固 - b.固)) {
      放(Math.max(起, k.固 - 3));
      起 = Math.max(起, k.固 + 3);
    }
    放(l.止);
    return 片;
  });
}

export function ELK图纸输出(输入, 结果) {
  const 对象 = new Map(结果.children.map(n => [n.id, n]));
  const 虚点 = new Set(输入.组们.map(g => g.id));
  const pos = Object.fromEntries(结果.children.filter(n => !虚点.has(n.id)).map(({ id, x, y }) => [id, { x, y }]));
  if (Object.values(pos).some(p => !ELK点(p))) throw new Error('图纸坐标无效');
  const 线们 = [], 接点 = new Map(), 汇合落点们 = [], 线路组 = [];
  if (结果.edges.length !== 输入.路径归属.size) throw new Error('图纸路线不完整');
  for (const e of 结果.edges) {
    const 属于 = 输入.路径归属.get(e.id);
    if (!属于 || !e.sections?.length) throw new Error('图纸路线不完整');
    for (const s of e.sections) 线们.push({ ...属于, 点们: [s.startPoint, ...(s.bendPoints ?? []), s.endPoint] });
    for (const 点 of e.junctionPoints ?? []) if (ELK点(点)) 接点.set(`${点.x},${点.y}`, { ...点, 组: 属于.组 });
  }
  for (const { id, 源们, 目标们 } of 输入.组们) {
    const n = 对象.get(id);
    const 点们 = n.ports.map(p => ({ x: n.x + p.x, y: n.y + p.y }));
    const 汇合 = 源们.length > 1;
    线们.push({ 组: id, 点们, 汇合, 真实边: 源们.flatMap(从 => 目标们.map(到 => ({ 从, 到 }))) });
    线路组.push({ 源们, 目标们, 线们: 线们.filter(l => l.组 === id), 接点们: [...接点.values()].filter(p => p.组 === id) });
    if (汇合) 汇合落点们.push({ 点们, 源们, 目标们 });
  }
  return { pos, 线路组, 路径们: ELK分段(线们), 接点们: [...接点.values()], 汇合落点们 };
}

export function ELK图纸组件(vis, 线们, 尺, 规格) {
  const 按号 = new Map(vis.map(n => [n.node_id, n]));
  const 邻 = new Map(vis.map(n => [n.node_id, new Set()]));
  for (const { 从, 到 } of 线们) if (邻.has(从) && 邻.has(到)) { 邻.get(从).add(到); 邻.get(到).add(从); }
  const 已到 = new Set(), 组件们 = [];
  for (const n of vis) {
    if (已到.has(n.node_id)) continue;
    const ids = new Set([n.node_id]);
    for (const id of ids) for (const 另 of 邻.get(id)) ids.add(另);
    for (const id of ids) 已到.add(id);
    const 节点们 = [...ids].map(id => 按号.get(id));
    const 线 = 线们.filter(({ 从, 到 }) => ids.has(从) && ids.has(到));
    const 输入 = ids.size > 1 ? ELK图纸输入(节点们, 线, 尺, 规格) : null;
    组件们.push({ 节点们, 输入, key: 输入 && JSON.stringify(输入.图) });
  }
  return 组件们;
}

function 整理组件(基, 组件们, 结果们, 尺) {
  const pos = {}, 线路组 = [], 占位 = [];
  for (const { 节点们, key } of 组件们) {
    const 解 = key ? 结果们.get(key) : null;
    const 按号 = new Map(节点们.map(n => [n.node_id, n]));
    const 基根 = 节点们.find(n => n.独立摆放?.x != null) ?? 节点们.find(n => 基.归属.get(n.node_id) === n.node_id) ?? 节点们[0];
    const 根 = 基根.node_id, 锚 = 基.pos[根], 原 = 解?.pos[根] ?? 锚;
    const 盒 = Object.entries(解?.pos ?? { [根]: 锚 }).map(([id, p]) => ({ ...p, w: 尺.宽(按号.get(id)), h: 尺.高(按号.get(id)) }));
    const 界 = 摆放边界(盒);
    const 相对界 = { x0: 界.x0 - 原.x - 18, x1: 界.x1 - 原.x + 18, y0: 界.y0 - 原.y - 18, y1: 界.y1 - 原.y + 18 };
    const 落 = 独立空位(锚, 相对界, 占位, { 首选: 锚 }) ?? 锚;
    const 移 = p => ({ x: p.x + 落.x - 原.x, y: p.y + 落.y - 原.y });
    for (const n of 节点们) { pos[n.node_id] = 移(解?.pos[n.node_id] ?? 基.pos[n.node_id]); }
    for (const g of 解?.线路组 ?? []) 线路组.push({ ...g, 接点们: g.接点们.map(移),
      线们: g.线们.map(l => ({ ...l, 点们: l.点们.map(移) })) });
    占位.push({ x: 落.x + 相对界.x0, y: 落.y + 相对界.y0,
      w: 相对界.x1 - 相对界.x0, h: 相对界.y1 - 相对界.y0 });
  }
  return { pos, 线路组 };
}

/** 仅响应「整理画布」。所有组件算完再一次交付，取消或失败不替换当前图。 */
export function 创建ELK图纸服务(Worker类型 = globalThis.Worker) {
  let 取消;
  return {
    关() { 取消?.(); },
    async 排(基, vis, 尺, 规格, 线们) {
      取消?.();
      const 组件们 = ELK图纸组件(vis, 线们, 尺, 规格);
      const 结果们 = new Map();
      if (!组件们.some(c => c.key)) return 整理组件(基, 组件们, 结果们, 尺);
      const worker = new Worker类型('/studio/assets/elk-worker-0.12.2.min.js');
      let id = 0, 计时;
      try {
        worker.postMessage({ id: 0, cmd: 'register', algorithms: ['layered'] });
        for (const { key, 输入 } of 组件们) if (key) {
          const data = await new Promise((resolve, reject) => {
            取消 = worker.onerror = () => reject(new Error('ELK 排版失败'));
            计时 = setTimeout(取消, 20000);
            worker.onmessage = ({ data }) => {
              if (data.error) 取消();
              else if (data.id === id) resolve(data.data);
            };
            worker.postMessage({ id: ++id, cmd: 'layout', graph: 输入.图, options: { logging: false, measureExecutionTime: false } });
          });
          clearTimeout(计时);
          结果们.set(key, ELK图纸输出(输入, data));
        }
        return 整理组件(基, 组件们, 结果们, 尺);
      } finally {
        clearTimeout(计时);
        worker.terminate();
        取消 = null;
      }
    },
  };
}
