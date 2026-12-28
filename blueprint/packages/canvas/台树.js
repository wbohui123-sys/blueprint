import { Agent按类型, 外部Agent们 } from '../defaults/src/外部agent/目录.js';
import { 摆放边界, 树框相对界, 排独立分支, 自由树坐标 } from './独立摆放.js';
import { 图纸邻接, 图纸可达, 图纸独占后续 } from '../defaults/src/内核/图纸关系.js';
// 图纸（自由蓝图，11-22，设计稿 `草稿/驾驶舱/自由蓝图设计稿-2026-11-22.md` 二到五节）：
// 一张蓝图就是一张图，节点全部平级，只有"接在谁后面"。最上面一排是各个"第一个节点"（根），并排；每个节点后面接的节点排在它下面一排，
// 照"序"从左往右。线表示节点的先后关系。
// 11-17 到 11-22 的组织图（Chief of Staff 小头、DEPARTMENTS 区、Platform 栏）搬进了 `回收站/驾驶舱-2026-11-22/`。
// 列缝：同一排占位之间；层距：上下两排之间；根缝：两棵树之间。
export const 台树规格 = { 列缝: 28, 行缝: 28, 层距: 56, 根缝: 56, 顶: 80, 左: 40, 加号边: 18, 加号缝: 5 };
export const 前加号边距 = 8;
export const 树框边距 = 12;
export const 柔和台树规格 = { ...台树规格, 列缝: 30, 行缝: 30, 加号缝: 6, 层距: 64, 根缝: 64 };
export const 极简台树规格 = { ...台树规格, 列缝: 24, 行缝: 24, 加号缝: 3, 层距: 50, 横层距: 54, 根缝: 36 };
export const harness标签 = n => Agent按类型[n.类型]?.短名 || 'dsh';
export const 工程台树规格 = { ...台树规格, 列缝: 26, 行缝: 26, 加号缝: 4, 层距: 50, 根缝: 44 };

/** 四种节点类型（后台的键不变）。卡顶写的字（11-23 用户定的叫法）：普通＝agent，外置的照产品名；自定义节点（键是专家）11-30 起写它那一类的名字，`专家: 'expert'` 只在没有名字时兜底。 */
export const 类型们 = ['普通', '专家', ...外部Agent们.map(项 => 项.类型)];
export const 类型字 = { 普通: 'agent', 专家: 'expert', ...Object.fromEntries(外部Agent们.map(项 => [项.类型, 项.名])),
  antigravity: Agent按类型.antigravity.短名 };
/**
 * 一个节点的叫法，卡顶标签用（和内核 `节点叫法` 同一套）：agent、它那一类的名字（plan、Blender 建模……）、Codex、Claude Code。
 * plan 是系统自带的一张专家卡、叫法特殊；superagent（总管）11-23 晚撤了：用户「第一个节点本身就可以成为 superagent」，收件箱归最上面一排第一个节点（后台 `树.总管`）。
 */
// 11-30 用户：「图上卡顶的 expert 也改」「我觉得就是节点名字，类型的名字」——自定义节点卡顶只写它那一类的名字（Blender 建模），和 spark、plan 一样。
export const 节点叫法 = n => n?.类型 === '专家' && n.大师 ? n.大师 : 类型字[n?.类型] ?? 类型字.普通;

const 串 = v => v == null || v === '' ? null : String(v);

/** 后台给的状态（段二 2.7 五个＋段五加回的「等节点」：它放的一件交给了第一个节点、还没回）折成渲染器的状态带：颜色、符号照原来那套。 */
export const 状态带 = { 没开始: 'idle', 在做: 'run', 等你: 'ask', 等节点: 'wait', 停了: 'stop', 交了: 'done' };

/**
 * 后台给的树（接口 2.5：`{ 根们, 节点们: { 编号: { 编号, 类型, 名字, 描述, 上一层, 序, 下一层们, 状态, 会话, 大师 } } }`）
 * 折成渲染器认的样子：`{ project, roots, nodes: [{ node_id, 号, 种类: 'node', 类型, 名字, 描述, 上一层, 序, 下一层们, 会话, 大师, 状态, 带们 }] }`。
 * 已经是这个样子的（有 nodes 数组）原样补齐。状态只照后台给的那个字（没开始、在做、等你、等节点、停了、交了），界面不自己猜。
 * 每张卡只有一条带：会话、状态（照 `状态带` 折）、一行＝描述；`节点状态` 给渲染器写第二行右边的状态字。渲染器不自己按上下级画线，所以 children 清空、roots 是全部卡（先后照树），
 * 真的根们在 `根们`。不改原树。
 */
export function 台树(tree) {
  if (!tree) return { project: '', roots: [], nodes: [] };
  // 已经折过的树再折一次：先拿掉上回画进去的方案节点，下面照 方案们 重画。
  // 上回照方案改成"待改"样子的真卡，换回原样；画成"待删"的去掉标记（方案取消了就恢复）。
  const 原们 = Array.isArray(tree.nodes) ? tree.nodes.filter(n => !n.方案).map(({ 待改, 改前, 待删, 待删根, ...n }) => 改前 ? { ...n, ...改前 } : n)
    : Object.values(tree.节点们 || {}).map(节 => ({ ...节, node_id: 串(节.编号), 号: 串(节.编号) }));
  // 等节点等的是谁：收件箱归的那个节点（后台 `树.总管`，最上面一排第一个）；卡上写「等 N1」。
  const 等谁 = 串(tree.总管?.编号);
  const nodes = 原们.map(节 => {
    const id = 串(节.node_id ?? 节.编号 ?? 节.号);
    const 会话 = 节.会话 ?? 节.带们?.find(b => b.会话)?.会话 ?? null;
    const 状态 = 状态带[节.状态] ? 节.状态 : '没开始';
    return { ...节, node_id: id, 号: 串(节.号 ?? 节.编号) || id, 种类: 'node', 类型: 类型们.includes(节.类型) ? 节.类型 : '普通',
      // 队员（11-27，节点自己开的子 agent，编号 N5.1）排在父节点自己的下一层后面，照开出来的先后（编号最后一段）；方案里的灰卡（100000 起）还在它们后面。
      名字: 节.名字 || '', 描述: 节.描述 || '', 上一层: 串(节.上一层), 序: 节.队员 ? 50000 + (Number(String(节.编号 ?? 节.号 ?? '').split('.').pop()) || 0) : Number(节.序) || 0, 会话, 大师: 节.大师 || 节.专家 || '',
      状态, 节点状态: 状态, ...(状态 === '等节点' ? { 等谁 } : {}), children: [], parent: null,
      带们: [{ 会话, 状态: 状态带[状态], 一行: 节.描述 || '', 二行: '' }] };
  });
  const 在 = new Set(nodes.map(n => n.node_id));
  // 待定的分工方案（段二，接口 2.4 的 方案们）：方案里的节点按接在的位置画成灰的，排在同一层真节点的后面。
  // 带 `改`（已有节点的编号）的一项是改那个节点（11-25）：不画新灰卡，那张真卡画成"待改"——虚线框，卡上写改完的名字、类型、简介；
  // 原来的放在 `改前`，再折一次时换回来。被改的那张不在图上就不画。
  const 号Of = new Map(nodes.map(n => [n.node_id, n]));
  for (const 案 of tree.方案们 || []) {
    const 号 = 串(案.号);
    for (const x of 案.节点们 || []) {
      const 它 = 串(x.改) && 号Of.get(串(x.改));
      if (!它 || 它.待改) continue;
      const 改前 = { 名字: 它.名字, 描述: 它.描述, 类型: 它.类型, 大师: 它.大师, 带们: 它.带们 };
      const 描述 = x.描述 ?? 它.描述;
      Object.assign(它, { 名字: x.名字 || 它.名字, 描述, 类型: 类型们.includes(x.类型) ? x.类型 : 它.类型, 大师: x.大师 || '',
        带们: 它.带们.map((b, i) => i ? b : { ...b, 一行: 描述 }), 待改: 号, 改前 });
    }
  }
  // 带 `删`（已有节点的编号）的一项是删那个节点（11-26 用户：「给节点删节点的接口」）：不画新灰卡；那张真卡连同接在它后面的整片画成"待删"，
  // 最上面那张记 `待删根`（卡上给「不删了」）。只加标记不改字，再折一次时去掉标记就是原样。不在图上就不画。
  for (const 案 of tree.方案们 || []) {
    const 号 = 串(案.号);
    for (const x of 案.节点们 || []) {
      const 它 = 串(x.删) && 号Of.get(串(x.删));
      if (!它) continue;
      const 范围 = tree.直连编辑 ? 图纸独占后续(tree.连线们 ?? [], 它.node_id) : 连下面(nodes, 它.node_id);
      for (const id of 范围) { const n = 号Of.get(id); if (n && !n.待删) n.待删 = 号; }
      它.待删根 = true;
    }
  }
  for (const 案 of tree.方案们 || []) {
    const 号 = 串(案.号), 新们 = (案.节点们 || []).filter(x => !串(x.改) && !串(x.删)), 键们 = new Set(新们.map(x => 串(x.键)));
    // 新的一项接在方案里"改"的那一项（键）后面＝接在被改的那个节点后面。
    const 改到 = new Map((案.节点们 || []).filter(x => 串(x.改)).map(x => [串(x.键), 串(x.改)]));
    新们.forEach((x, i) => {
      const 接 = 改到.get(串(x.接在)) ?? 串(x.接在);
      const 上 = 接 && 键们.has(接) && !在.has(接) ? 方案节点号(号, 接) : 接 || 串(案.提的);
      const id = 方案节点号(号, x.键);
      // 11-26 用户：「我需要这个标号与节点高度固定」——方案一摆出来后台就给新建的每一项发好号（`编号`，确认时就用它建）；卡顶照真卡写 N15。旧方案没有号就空着。
      nodes.push({ node_id: id, 号: 串(x.编号) || '', 种类: 'node', 类型: 类型们.includes(x.类型) ? x.类型 : '普通', 名字: x.名字 || '', 描述: x.描述 || '',
        大师: x.大师 || '', 上一层: 上, 序: 100000 + i, 会话: null, 状态: '待定', 灰: true, 方案: 号, 键: 串(x.键),
        children: [], parent: null, 带们: [{ 会话: null, 状态: 'idle', 一行: x.描述 || '', 二行: '' }] });
      在.add(id);
    });
  }
  // 上一层不在图上（后台给错、删到一半）的当根画，不丢。
  for (const n of nodes) {
    if (n.上一层 && !在.has(n.上一层)) n.上一层 = null;
    n.类型显示 = Object.hasOwn(类型字, n.类型) ? 类型字[n.类型] : '';
    n.名字显示 = n.类型 === 'antigravity' && n.名字 === Agent按类型.antigravity.名 ? n.类型显示 : n.名字;
  }
  // 渲染器只顺着 roots 走、不按上下级画线（线由 排台树 给）：每张卡都当它的根，照树的先后（先根，再一层层往下）。
  const 序们 = 层次(nodes), 全 = [];
  const 走 = n => { 全.push(n.node_id); for (const k of 序们.下.get(n.node_id)) 走(k); };
  for (const r of 序们.根们) 走(r);
  // 旧服务没有连线列表。方案灰卡则始终在这里临时补上。
  const { 组员 } = 并行排位(nodes);
  const 连线们 = [...(tree.连线们 ?? 旧图连线(nodes.filter(n => !n.灰))),
    ...nodes.flatMap(n => n.灰 && n.上一层 ? (tree.直连编辑 ? [n.上一层] : 组员(n.上一层)).map(从 => ({ 从, 到: n.node_id })) : [])]
    .filter(({ 从, 到 }) => 在.has(从) && 在.has(到));
  const 唯一线 = new Map(连线们.map(线 => [连线键(线.从, 线.到), 线]));
  // 用完整图判断，收起目标卡时也能认出已经接上的分支。
  const 归属 = 连线分组(nodes, 唯一线.values());
  const 多树 = new Set(归属.values()).size > 1;
  for (const n of nodes) {
    n.树根 = 归属.get(n.node_id);
    n.可接入 = 多树 && n.树根 === n.node_id && !n.上一层 && !n.灰 && !n.队员;
  }
  return { ...tree, project: tree.project ?? '', 根们: 序们.根们.map(n => n.node_id), roots: 全, nodes, 连线们: [...唯一线.values()] };
}

/** 上一层只管树内排版。树的范围由全部连线决定，前置卡和它所接的目标始终同组。
 *  收起时仍沿完整连线查找，避免经过隐藏节点的连接被拆成多个框。 */
export function 连线分组(nodes, 线们) {
  const 邻 = new Map(), 前置 = new Set();
  const 按号 = new Map(nodes.map(n => [n.node_id, n]));
  const { 代表 } = 并行排位(nodes);
  const 记 = (从, 到) => {
    if (!邻.has(从)) 邻.set(从, new Set());
    邻.get(从).add(到);
  };
  for (const n of nodes) if (n.上一层) {
    记(n.上一层, n.node_id); 记(n.node_id, n.上一层);
  }
  for (const n of nodes) {
    const id = 代表(n.node_id);
    if (id !== n.node_id) { 记(id, n.node_id); 记(n.node_id, id); }
  }
  for (const { 从, 到 } of 线们) {
    记(从, 到); 记(到, 从);
    if (按号.has(到) && 代表(按号.get(到).上一层) !== 代表(从)) 前置.add(代表(从));
  }
  const 归属 = new Map();
  for (const n of nodes) {
    if (归属.has(n.node_id)) continue;
    const 们 = new Set([n.node_id]);
    for (const id of 们) for (const 另 of 邻.get(id) || []) 们.add(另);
    const 根们 = [...们].map(id => 按号.get(id)).filter(x => x && !x.上一层 && 代表(x.node_id) === x.node_id).sort(先后);
    // 收起后看不到目标卡的上一层，无法区分前置线和父子线时，沿用完整图的根。
    const 候选 = 根们.filter(x => !前置.has(x.node_id));
    const 根 = (候选.find(x => x.树根 === x.node_id) ?? 候选[0] ?? 根们[0] ?? n).node_id;
    for (const id of 们) 归属.set(id, 根);
  }
  return 归属;
}

export function 合并树框(主, vis, 线们) {
  主.分支框们 = 主.树框们;
  主.归属 = 连线分组(vis, 线们);
  const 各树 = new Map();
  for (const 框 of 主.分支框们) {
    const 根 = 主.归属.get(框.根);
    if (!各树.has(根)) 各树.set(根, []);
    各树.get(根).push(框);
  }
  主.树框们 = [...各树].map(([根, 框们]) => {
    if (框们.length === 1) return 框们[0];
    const { x0, y0, x1, y1 } = 摆放边界(框们);
    return { 根, 们: 框们.flatMap(框 => 框.们), x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  });
}

/** 独立摆放的分支可以带自己的子树。连向分支外的卡时，以那张卡为摆放参考。 */
function 摆放参考Of(按号, 连线们, 代表) {
  const 参考们 = new Map();
  for (const { 从, 到 } of 连线们) {
    const 目标 = 按号.get(到);
    const 根 = 代表(从);
    if (目标 && 代表(目标.上一层) !== 根 && !参考们.has(根)) 参考们.set(根, 目标);
  }
  return 参考们;
}

const 连线键 = (从, 到) => `${从}\u0000${到}`;
const 旧图连线 = nodes => nodes.flatMap(n => [
  ...(n.上一层 ? [{ 从: n.上一层, 到: n.node_id }] : []),
  ...(n.前置目标 ? [{ 从: n.node_id, 到: n.前置目标 }] : []),
]);

/** 方案节点在图上的 id：`方案:<号>:<键>`。 */
export const 方案节点号 = (号, 键) => `方案:${号}:${键}`;

/** 同一层的先后：后台给的「序」，一样就按编号（N2 < N10）。 */
export const 先后 = (a, b) => (Number(a.序) || 0) - (Number(b.序) || 0)
  || String(a.号).localeCompare(String(b.号), 'en', { numeric: true });

/** 同组的母节点各有自己的卡，排版、收起和追加子节点共用一个位置。 */
export function 并行排位(nodes) {
  const 按组 = new Map(), 按号 = new Map();
  for (const n of nodes) if (n.并行母组) {
    if (!按组.has(n.并行母组)) 按组.set(n.并行母组, []);
    按组.get(n.并行母组).push(n);
  }
  for (const 们 of 按组.values()) {
    if (们.length < 2) continue;
    const 号们 = 们.sort(先后).map(n => n.node_id);
    for (const id of 号们) 按号.set(id, 号们);
  }
  return { 代表: id => 按号.get(id)?.[0] ?? id, 组员: id => 按号.get(id) ?? [id] };
}

// 用完整图检查。直属子树可以随行，队员保留原归属。
export function 并行接入范围(nodes, 连线们, 编号) {
  const 按号 = new Map(nodes.map(n => [n.node_id, n]));
  const { 代表, 组员 } = 并行排位(nodes);
  const 正式 = n => n && !n.灰 && !n.队员;
  const 源 = 按号.get(编号);
  if (!正式(源) || 组员(编号).length > 1) return null;
  const 原母 = new Set(源.上一层 ? 组员(源.上一层) : []);
  if (连线们.some(({ 从, 到 }) => 从 === 编号 ? 按号.get(到)?.上一层 !== 编号 : 到 === 编号 && !原母.has(从))) return null;

  const 子们 = new Map(), 不可用 = new Set([编号]);
  for (const n of nodes) {
    const 组 = 代表(n.node_id), 母 = 代表(n.上一层);
    if (!正式(n) || (按号.get(组).上一层 ?? null) !== (n.上一层 ?? null)
      || (母 && (母 === 组 || !正式(按号.get(母))))) 不可用.add(组);
    if (!母 || n === 源 || !正式(n)) continue;
    if (!子们.has(母)) 子们.set(母, []);
    子们.get(母).push(n.node_id);
  }
  const 下游 = new Map();
  for (const { 从, 到 } of 连线们) {
    if (!下游.has(从)) 下游.set(从, []);
    下游.get(从).push(到);
  }
  const 可到 = new Set(连下面(nodes, 编号));
  for (const id of 可到) for (const 到 of 下游.get(id) || []) 可到.add(到);
  const 可接 = id => 按号.has(id) && !不可用.has(代表(id)) && !组员(id).some(号 => 可到.has(号))
    && (子们.has(代表(id)) || 子们.has(编号));
  return { 按号, 代表, 组员, 子们, 正式, 可接 };
}

/** 拿起一张卡时构建一次，随后用目标编号判断能否并行接入。 */
export function 并行接入判定(nodes, 连线们, 编号) {
  return 并行接入范围(nodes, 连线们, 编号)?.可接 ?? (() => false);
}

/** 并行后共享双方的直属子树，目标组保持原归属和原顺序。 */
export function 并行接入预排(nodes, 连线们, 编号, 并行目标, 并行侧) {
  const 范围 = 并行接入范围(nodes, 连线们, 编号);
  if (!范围?.可接(并行目标)) return null;
  const { 按号, 代表, 组员, 子们, 正式 } = 范围;
  const 目标 = 按号.get(并行目标), 上一层 = 目标.上一层 ?? null;
  const 组 = 组员(并行目标), 同层 = nodes.filter(n => 正式(n) && n.node_id !== 编号 && (n.上一层 ?? null) === 上一层).sort(先后);
  const 参照 = 并行侧 ? 并行目标 : 组.at(-1);
  同层.splice(同层.indexOf(按号.get(参照)) + (并行侧 === '前' ? 0 : 1), 0, 按号.get(编号));
  const 序号 = new Map(同层.map((n, i) => [n.node_id, i]));
  let 并行母组 = 目标.并行母组;
  if (!并行母组) {
    // 预览中旧组可能仍沿用已移出成员的编号，避免意外合并两个组。
    const 已用 = new Set(nodes.map(n => n.并行母组));
    并行母组 = 编号;
    while (已用.has(并行母组)) 并行母组 += ':并行';
  }
  const 原子 = (子们.get(代表(并行目标)) ?? []).map(id => 按号.get(id));
  const 带子 = (子们.get(编号) ?? []).map(id => 按号.get(id)).sort(先后);
  const 共享子 = [...组.flatMap(母 => 原子.filter(n => n.上一层 === 母).sort(先后)), ...带子];
  const 归属 = 组.find(母 => 原子.some(n => n.上一层 === 母)) ?? 组[0];
  const 子序 = new Map(共享子.map((n, i) => [n.node_id, i]));
  const 新节点 = nodes.map(n => {
    const 序 = 序号.get(n.node_id);
    if (n.node_id === 编号) {
      const { 独立摆放, ...其余 } = n;
      return { ...其余, 上一层, 序, 并行母组 };
    }
    if (n === 目标) return { ...n, 序, 并行母组 };
    if (带子.length && 子序.has(n.node_id)) return { ...n, 上一层: 归属, 序: 子序.get(n.node_id) };
    return 序 != null && 序 !== n.序 ? { ...n, 序 } : n;
  });
  const 缺母 = new Set(上一层 ? 组员(上一层) : []);
  const 新线 = 连线们.filter(({ 从, 到 }) => 到 !== 编号 || 缺母.delete(从));
  const 下游 = new Map();
  for (const { 从, 到 } of 新线) {
    if (!下游.has(从)) 下游.set(从, new Set());
    下游.get(从).add(到);
  }
  const 补线 = (从, 到) => {
    if (下游.get(从)?.has(到)) return true;
    const 可到 = new Set([到]);
    for (const id of 可到) {
      if (id === 从) return false;
      for (const 后 of 下游.get(id) || []) 可到.add(后);
    }
    if (!下游.has(从)) 下游.set(从, new Set());
    下游.get(从).add(到);
    新线.push({ 从, 到 });
    return true;
  };
  for (const 从 of 缺母) if (!补线(从, 编号)) return null;
  for (const 从 of [编号, ...组]) for (const 子 of 共享子) if (!补线(从, 子.node_id)) return null;
  return { nodes: 新节点, 连线们: 新线 };
}

/** 预览和提交都以所点节点的直接母节点为准，历史单线只在没有结构母节点时作为入口。 */
export function 左加范围(树) {
  if (树.直连编辑) {
    const { 上游 } = 图纸邻接(树.连线们);
    return id => ({ 母们: [...(上游.get(id) ?? [])], 子们: [id] });
  }
  const { 代表, 组员 } = 并行排位(树.nodes);
  const 按号 = new Map(树.nodes.map(n => [n.node_id, n]));
  const 来自 = new Map(), 子们 = new Map();
  for (const { 从, 到 } of 树.连线们) if (!来自.has(到)) 来自.set(到, 从);
  for (const n of 树.nodes) {
    if (n.灰 || n.队员 || !n.上一层) continue;
    const 号 = 代表(n.上一层);
    if (!子们.has(号)) 子们.set(号, []);
    子们.get(号).push(n.node_id);
  }
  return id => {
    const 母 = 按号.get(id)?.上一层 || 来自.get(id);
    if (!母) return { 母们: [], 子们: 组员(id) };
    const 子 = 子们.get(代表(母)) || [];
    return { 母们: 组员(母), 子们: 子.includes(id) ? 子 : [...子, ...组员(id)] };
  };
}

/** 每个节点后面接的（照先后），和根们（照先后）。 */
export function 层次(vis) {
  const 在 = new Set(vis.map(n => n.node_id));
  const 下 = new Map(vis.map(n => [n.node_id, []]));
  const 根们 = [];
  for (const n of vis) (n.上一层 && 在.has(n.上一层) ? 下.get(n.上一层) : 根们).push(n);
  for (const 们 of 下.values()) 们.sort(先后);
  根们.sort(先后);
  return { 根们, 下 };
}

/** 收起（11-28）：`收起们` 里的卡后面整棵不画（连后面的后面）；卡自己照旧。树的样子不变，只少几张。 */
export function 收起树(树, 收起们, 显示节点 = null) {
  if (!树 || !收起们?.size) return 树;
  if (树.直连编辑 && 树.连线们) {
    const { 上游 } = 图纸邻接(树.连线们);
    if (显示节点) {
      const 要展开 = 图纸可达(上游, 上游.get(显示节点) ?? []);
      收起们 = new Set([...收起们].filter(id => !要展开.has(id)));
    }
    const 线 = 树.连线们.filter(l => !收起们.has(l.从));
    const 根 = 树.nodes.filter(n => !上游.has(n.node_id)).map(n => n.node_id);
    const 可见 = 图纸可达(图纸邻接(线).下游, 根);
    const nodes = 树.nodes.filter(n => 可见.has(n.node_id)).map(n => 可见.has(n.上一层) && !收起们.has(n.上一层) ? n : { ...n, 上一层: null });
    return { ...树, nodes, roots: (树.roots || []).filter(id => 可见.has(id)), 连线们: 线.filter(l => 可见.has(l.从) && 可见.has(l.到)) };
  }
  const 藏 = new Set(), { 组员 } = 并行排位(树.nodes);
  if (显示节点) {
    const 上一层 = new Map(树.nodes.map(n => [n.node_id, n.上一层]));
    收起们 = new Set(收起们);
    for (let 父 = 上一层.get(显示节点); 父; 父 = 上一层.get(父))
      for (const 号 of 组员(父)) 收起们.delete(号);
  }
  const { 下 } = 层次(树.nodes);
  const 隐藏 = id => {
    for (const k of 下.get(id) || []) { 藏.add(k.node_id); 隐藏(k.node_id); }
  };
  for (const id of 收起们) for (const 号 of 组员(id)) 隐藏(号);
  if (!藏.size) return 树;
  return { ...树, nodes: 树.nodes.filter(n => !藏.has(n.node_id)), roots: (树.roots || []).filter(id => !藏.has(id)) };
}

/** 每张卡后面一共有几个（连后面的后面）：`Map(node_id → 几)`，没有后面的不记。 */
export function 后面几个Of(nodes, 真实线) {
  if (真实线) {
    const { 下游 } = 图纸邻接(真实线);
    return new Map(nodes.map(n => [n.node_id, 图纸可达(下游, [n.node_id]).size - 1]));
  }
  const { 下 } = 层次(nodes), 几 = new Map();
  const 数 = id => { let n = 0; for (const k of 下.get(id) || []) n += 1 + 数(k.node_id); if (n) 几.set(id, n); return n; };
  for (const n of nodes) if (!几.has(n.node_id)) 数(n.node_id);
  const { 代表, 组员 } = 并行排位(nodes);
  for (const { node_id: id } of nodes) if (代表(id) === id && 组员(id).length > 1) {
    const 总 = 组员(id).reduce((和, 号) => 和 + (几.get(号) || 0), 0);
    if (总) for (const 号 of 组员(id)) 几.set(号, 总);
  }
  return 几;
}

/** 这个节点和它后面所有的（自己在最前）。 */
export function 连下面(vis, id) {
  // 单独拖走或删除一位母节点时，共享的子树留给其余母节点。
  if (并行排位(vis).组员(id).length > 1) return [id];
  const { 下 } = 层次(vis), 们 = [];
  const 走 = x => { 们.push(x); for (const k of 下.get(x) || []) 走(k.node_id); };
  if (下.has(id)) 走(id);
  return 们;
}

/**
 * 摆图纸。两种排法（用户 11-22 晚要的「横向排列还是纵向排列」，工具条上一个钮切，`方向`）：
 * - 竖（默认）：根们在最上面一排并排，每棵树自上而下；父卡对着它下面那一排居中。同一深度的卡在同一排（排高取这一排最高的卡）。
 * - 横：根们在最左边一列竖着排，每棵树从左往右；父卡对着它右边那一列居中（11-14～11-21 组织图的走向）。
 * 下面用"深"（一层层往后长的方向）和"交"（同一层并排的方向）两根轴写，竖排时深＝y、交＝x，横排时反过来。
 * `尺` 给 `宽(n)`、`高(n)`。返回：
 * - `pos`、`w`、`h`、`界`（取景范围）、`线们`（直角线，在两层正中拐弯：竖排 `竖: true` 下边出上边进，横排右边出左边进）
 * - `前加号们`、`组加号们`：每张可编辑卡的母节点、并行节点入口 `[{ 节点, x, y }]`，随卡片移动
 * - `组们`：拖放用，每组是同一个上一层的那一排 `{上一层, 们: [id…], 深起, 深长, 交起, 交止}`（竖排另带 y、h、x0、x1）；根们也是一组（上一层 null）
 * - `树框们`：按可见卡片和收件箱绘制的外框。悬浮加号只计入自动排版的占位。
 * - `方向`、`框们: []`（渲染器认得出这是宿主排的台树）
 */
export function 排台树(vis, 尺, 规格 = 台树规格, 连线们 = 旧图连线(vis)) {
  const 按号 = new Map(vis.map(n => [n.node_id, n]));
  const { 代表, 组员 } = 并行排位(vis);
  const 摆放参考 = 摆放参考Of(按号, 连线们, 代表);
  const 本高 = n => 尺.本高?.(n) ?? 尺.高(n);
  const { 根们, 下 } = 层次(vis);
  const 有连线 = new Set(连线们.flatMap(({ 从, 到 }) => [从, 到]));
  const 旧独立偏移 = new Map();
  const 分支们 = 根们.filter(n => 代表(n.node_id) === n.node_id).map(根 => {
    const 们 = [];
    const 收 = n => { 们.push(n); for (const 子 of 下.get(n.node_id)) 收(子); };
    for (const 号 of 组员(根.node_id)) 收(按号.get(号));
    const 排 = 排节点树(们, 尺, 规格);
    const 目标 = 摆放参考.get(根.node_id);
    // 旧版的单卡偏移只在它确实独立时仍计入位置，树内按关系排版。
    const 偏移 = 们.length === 1 && !有连线.has(根.node_id) && 根.卡片偏移;
    if (偏移) 旧独立偏移.set(根.node_id, 规格.方向 === '横' ? 偏移 : { x: 偏移.y, y: 偏移.x });
    return { 根, 排, 偏移: 旧独立偏移.get(根.node_id), 参考: 目标?.node_id, 参考高: 目标 && 本高(目标), 宽: 尺.宽(根), 高: 本高(根) };
  });
  const 主 = 排独立分支(分支们, 规格);
  主.旧独立偏移 = 旧独立偏移;
  合并树框(主, vis, 连线们);
  const 折距们 = new Map(主.线们.map(({ 从, 到, 折距 }) => [连线键(从, 到), 折距]));
  const 竖 = 主.方向 === '竖';
  const 中线 = 号 => 竖 ? 主.pos[号].x + 尺.宽(按号.get(号)) / 2 : 主.pos[号].y + 本高(按号.get(号)) / 2;
  主.线们 = 连线们.filter(({ 从, 到 }) => 主.pos[从] && 主.pos[到]).map(({ 从, 到 }) => {
    const 折距 = 折距们.get(连线键(代表(从), 到));
    const 们 = 组员(从);
    const 共用 = 们.length > 1 && !按号.get(到).队员 && 代表(按号.get(到).上一层) === 代表(从);
    const 汇合 = 共用 ? (中线(们[0]) + 中线(们.at(-1))) / 2 - 中线(从) : null;
    return { 从, 到, ...(竖 ? { 竖: true } : {}), ...(折距 == null ? {} : { 折距 }), ...(共用 ? { 汇合 } : {}), 色: 'ink' };
  });
  主.连线们 = 连线们;
  return 主;
}

// 拖出时只需知道跟着手走的那一支有多大，每次排布为它算一次。
const 拖出几何 = new WeakMap();
export function 拖出占位({ 果, 尺, 拖的, vis, 规格 = 台树规格 }) {
  let 几何 = 拖出几何.get(果);
  if (几何?.拖的 !== 拖的) {
    let 相对界 = 果.自由分支.get(拖的);
    if (!相对界) {
      const 支 = new Set(连下面(vis, 拖的));
      const 图规 = { ...台树规格, ...规格, 方向: 果.方向 };
      const 排 = 排节点树(vis.filter(n => 支.has(n.node_id)), 尺, 图规);
      相对界 = 树框相对界(排, 拖的);
    }
    几何 = { 拖的, 相对界 };
    拖出几何.set(果, 几何);
  }
  return 几何;
}

export const 自由落位 = 自由树坐标;

export function 台树加号(vis, pos, 尺, { 方向, 加号边, 加号缝 }) {
  const 竖 = 方向 !== '横';
  const 前加号们 = [], 组加号们 = [];
  for (const n of vis) {
    if (n.队员 || n.灰 || n.待删 != null) continue;
    const 节点 = n.node_id, { x, y } = pos[节点], 宽 = 尺.宽(n), 高 = 尺.本高?.(n) ?? 尺.高(n);
    const 中x = x + Math.round((宽 - 加号边) / 2), 中y = y + Math.round((高 - 加号边) / 2);
    前加号们.push({ 节点, x: 竖 ? 中x : x - 加号边 - 前加号边距, y: 竖 ? y - 加号边 - 6 : 中y });
    组加号们.push({ 节点, x: 竖 ? x + 宽 + 加号缝 : 中x, y: 竖 ? 中y : y + 高 + 加号缝 });
  }
  return { 前加号们, 组加号们 };
}

function 排节点树(vis, 尺, 规格) {
  const 竖 = (规格.方向 || '竖') !== '横';
  const { 顶, 左, 加号边, 加号缝 } = 规格;
  const 交缝 = 竖 ? 规格.列缝 : (规格.行缝 ?? 台树规格.行缝), 层距 = 竖 ? 规格.层距 : (规格.横层距 ?? 72);
  const 卡长 = n => 竖 ? 尺.宽(n) : 尺.高(n), 深长 = n => 竖 ? 尺.高(n) : 尺.宽(n);
  const 交原 = 竖 ? 左 : 顶, 深原 = 竖 ? 顶 : 左;
  const 落 = (深, 交) => 竖 ? { x: 交, y: 深 } : { x: 深, y: 交 };
  const pos = {}, 线们 = [], 组们 = [];
  // 先把并行母节点作为一排参与轮廓计算，共享子树只摆一次。落位时再展开成各自的卡。
  const { 代表, 组员 } = 并行排位(vis), 按号 = new Map(vis.map(n => [n.node_id, n]));
  const 成员 = n => 组员(n.node_id).map(id => 按号.get(id));
  const 排们 = vis.filter(n => 代表(n.node_id) === n.node_id);
  const { 根们, 下 } = 层次(排们.map(n => 代表(n.上一层) === n.上一层 ? n : { ...n, 上一层: 代表(n.上一层) }));
  const 深 = new Map(), 并行层 = new Set();
  const 记深 = (n, d) => {
    for (const k of 成员(n)) 深.set(k.node_id, d);
    if (组员(n.node_id).length > 1) 并行层.add(d);
    for (const k of 下.get(n.node_id)) 记深(k, d + 1);
  };
  for (const r of 根们) 记深(r, 0);
  // 每一层的厚：这一层最厚的卡；层起一路往后累。
  // `尺.本高(n)`（可选）：卡本身的高；`尺.高` 里多出来的是贴在卡下面的东西（第一个节点卡下面的收件箱）。竖排时同一层的卡按本身的高居中对齐、顶对得上，
  // 层厚照算上贴着的那一截，下一层让开。
  const 本深 = n => 竖 && 尺.本高 ? 尺.本高(n) : 深长(n);
  const 层厚 = [], 本厚 = [];
  for (const n of vis) { const d = 深.get(n.node_id) ?? 0; 层厚[d] = Math.max(层厚[d] || 0, 深长(n)); 本厚[d] = Math.max(本厚[d] || 0, 本深(n)); }
  const 层起 = []; let 累 = 深原;
  for (let d = 0; d < 层厚.length; d++) {
    层起[d] = 累;
    累 += 层厚[d] + (并行层.has(d) ? Math.max(层距, 竖 ? 80 : 100) : 层距);
  }

  // 横排时交轴是高：第一个节点卡下面贴着收件箱，`尺.高` 算上了它。卡对着后面那一列居中要按卡本身的高，
  // 不然卡比后面的高出半截收件箱、线中间拐一下（11-25 用户：「不要有中间的断线」）；收件箱那一截照样在这棵树的地方里让开。
  const 偏移 = new Map(), 排长 = new Map(), 排中心 = new Map();
  const 卡中心 = n => (!竖 && 尺.本高 ? 尺.本高(n) : 卡长(n)) / 2;
  for (const n of 排们) {
    let 长 = 0;
    const 们 = 成员(n);
    for (const k of 们) {
      if (长) 长 += 交缝;
      偏移.set(k.node_id, 长);
      长 += 卡长(k);
    }
    const 末 = 们.at(-1);
    排长.set(n.node_id, 长);
    排中心.set(n.node_id, (卡中心(n) + 偏移.get(末.node_id) + 卡中心(末)) / 2);
  }
  const 交长 = n => 排长.get(n.node_id);
  /** 一棵树的轮廓：每一层（深度）上它在交轴上占的那一段 `[lo, hi]`，从这棵树的起点量。
   * 兄弟们挨个往后放，每一棵只和前面那些在同一层上真正占着的地方让开 交缝——不再给整棵树留一整条（11-26 用户：
   * 「这些节点的中间距离都可以缩窄，不被后续节点影响，保证不碰撞且有合适的间距就行」）：没有后面节点的卡可以贴着兄弟放，
   * 哪怕兄弟后面的树在更后面几列铺得很开。
   * 卡对着后面那一排的卡居中：第一张卡的中线和最后一张卡的中线正中（只有一张就和它对齐，线是直的）。
   * 不按后面那几棵树的整段居中——那一段里还有它们自己的加号、下面贴着的收件箱，会让卡错开半截（11-25 用户：「还尼玛是歪的」）。
   * 每对相邻卡之间的交缝都能放一个并行加号，不再给组尾多留一格。
   * 返回 `{ 卡偏, 子偏们, 轮 }`：卡从哪起、后面每一棵从哪起、轮廓。 */
  const 段缓 = new Map();
  function 段(n) {
    if (段缓.has(n.node_id)) return 段缓.get(n.node_id);
    const d = 深.get(n.node_id), 们 = 下.get(n.node_id), 轮 = new Map();
    const 并 = (层, lo, hi) => { const o = 轮.get(层); 轮.set(层, o ? [Math.min(o[0], lo), Math.max(o[1], hi)] : [lo, hi]); };
    let 卡偏 = 0, 子偏们 = [];
    if (!们.length) 并(d, 0, 交长(n));
    else {
      for (const k of 们) {
        const 子 = 段(k);
        let 移 = 子偏们.length ? -Infinity : 0;
        if (子偏们.length) for (const [层, [lo]] of 子.轮) { const o = 轮.get(层); if (o) 移 = Math.max(移, o[1] + 交缝 - lo); }
        子偏们.push(移);
        for (const [层, [lo, hi]] of 子.轮) 并(层, lo + 移, hi + 移);
      }
      const 中 = i => 子偏们[i] + 段(们[i]).卡偏 + 排中心.get(们[i].node_id);
      卡偏 = (中(0) + 中(们.length - 1)) / 2 - 排中心.get(n.node_id);
      并(d, 卡偏, 卡偏 + 交长(n));
    }
    const 起 = Math.min(...[...轮.values()].map(([lo]) => lo));
    if (起) { 卡偏 -= 起; 子偏们 = 子偏们.map(x => x - 起); for (const [层, [lo, hi]] of 轮) 轮.set(层, [lo - 起, hi - 起]); }
    const 值 = { 卡偏, 子偏们, 轮 };
    段缓.set(n.node_id, 值);
    return 值;
  }
  /** 把 n 这棵树摆在交轴上从 c0 起的那一段里。 */
  function 摆(n, c0) {
    const d = 深.get(n.node_id), 们 = 下.get(n.node_id), { 卡偏, 子偏们 } = 段(n);
    for (const k of 成员(n)) pos[k.node_id] = 落(层起[d] + Math.round((本厚[d] - 本深(k)) / 2), Math.round(c0 + 卡偏 + 偏移.get(k.node_id)));
    if (!们.length) return;
    们.forEach((k, i) => 摆(k, c0 + 子偏们[i]));
    // 竖排（11-27 用户：「竖版的收件箱会不会有可能与节点重合？」）：线从卡本身的下边出，分叉横线落在两排正中——
    // 这一层厚算上了第一个节点卡下面的收件箱，从卡下边量半个层距会从收件箱里横穿过去；同一排矮一点的卡也一样落在正中。
    const 折距 = 竖 ? Math.round(层起[d] + 层厚[d] + (层起[d + 1] - 层起[d] - 层厚[d]) / 2 - (pos[n.node_id].y + 本深(n)))
      : Math.round((层起[d + 1] - (层起[d] + 层厚[d])) / 2);
    for (const k of 们.flatMap(成员)) 线们.push({ 从: n.node_id, 到: k.node_id, ...(竖 ? { 竖: true } : {}), 折距, 色: 'ink' });
  }
  摆(根们[0], 交原);

  // 拖放用的组：根们一组，每个有后面的节点一组。
  const 交位 = id => 竖 ? pos[id].x : pos[id].y;
  const 组 = (上一层, 们) => {
    if (!们.length) return;
    const d = 深.get(们[0].node_id);
    const g = { 上一层, 们: 们.map(n => n.node_id), 深起: 层起[d], 深长: 层厚[d],
      交起: Math.min(...们.map(n => 交位(n.node_id))), 交止: Math.max(...们.map(n => 交位(n.node_id) + 卡长(n))) };
    组们.push(竖 ? { ...g, y: g.深起, h: g.深长, x0: g.交起, x1: g.交止 } : g);
  };
  组(null, 根们.flatMap(成员));
  for (const n of 排们) 组(n.node_id, 下.get(n.node_id).flatMap(成员));

  const { 前加号们, 组加号们 } = 台树加号(vis, pos, 尺, 规格);
  const 盒们 = vis.map(n => ({ x: pos[n.node_id].x, y: pos[n.node_id].y, w: 尺.宽(n), h: 尺.高(n) }));
  const 卡界 = 摆放边界(盒们);
  for (const 加 of [...前加号们, ...组加号们]) 盒们.push({ x: 加.x, y: 加.y, w: 加号边, h: 加号边 });
  for (const n of vis) if (!n.队员) {
    const p = pos[n.node_id], 本高 = 尺.本高?.(n) ?? 尺.高(n), 宽 = 尺.宽(n);
    盒们.push({ x: 竖 ? p.x + 宽 / 2 - 加号边 / 2 : p.x + 宽 + 8,
      y: 竖 ? p.y + 本高 + 6 : p.y + 本高 / 2 - 加号边 / 2, w: 加号边, h: 加号边 });
  }
  // 收窄外框不改变自动排版，也给悬停才出现的加号留出原先的空间。
  const 界 = 摆放边界(盒们);
  const 占位 = { x0: Math.min(卡界.x0 - 30, 界.x0 - 4), y0: Math.min(卡界.y0 - 24, 界.y0 - 4),
    x1: Math.max(卡界.x1 + 30, 界.x1 + 4), y1: Math.max(卡界.y1 + 24, 界.y1 + 4) };
  const 边距 = 树框边距;
  const 框 = { x0: 卡界.x0 - 边距, y0: 卡界.y0 - 边距, x1: 卡界.x1 + 边距, y1: 卡界.y1 + 边距 };
  return { pos, 界, 框, 占位, 线们, 前加号们, 组加号们, 组们,
    ...(竖 ? { 排顶: 层起, 排高: 层厚 } : {}) };
}
