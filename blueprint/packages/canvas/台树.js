import { Agent按类型, 外部Agent们 } from '../defaults/src/外部agent/目录.js';
// 图纸（自由蓝图，11-22，设计稿 `草稿/驾驶舱/自由蓝图设计稿-2026-11-22.md` 二到五节）：
// 一张蓝图就是一张图，节点全部平级，只有"接在谁后面"。最上面一排是各个"第一个节点"（根），并排；每个节点后面接的节点排在它下面一排，
// 照"序"从左往右。线只表示位置和关系，不表示谁管谁。空图中间一个加号（画布画）；有根以后，根那一排最右边旁边再一个加号，加又一个根。
// 11-17 到 11-22 的组织图（Chief of Staff 小头、DEPARTMENTS 区、Platform 栏）搬进了 `回收站/驾驶舱-2026-11-22/`。
// 列缝：同一排两张卡之间；层距：上下两排之间（线在中间拐弯）；根缝：两棵树之间；加号边、加号缝：根那一排旁边那个加号。
export const 台树规格 = { 列缝: 24, 层距: 56, 根缝: 56, 顶: 80, 左: 40, 加号边: 18, 加号缝: 12 };
export const 柔和台树规格 = { ...台树规格, 列缝: 28, 层距: 64, 根缝: 64 };
export const 工程台树规格 = { ...台树规格, 列缝: 18, 层距: 48, 根缝: 44 };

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
      for (const id of 连下面(nodes, 它.node_id)) { const n = 号Of.get(id); if (n && !n.待删) n.待删 = 号; }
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
  return { ...tree, project: tree.project ?? '', 根们: 序们.根们.map(n => n.node_id), roots: 全, nodes };
}

/** 方案节点在图上的 id：`方案:<号>:<键>`。 */
export const 方案节点号 = (号, 键) => `方案:${号}:${键}`;

/** 同一层的先后：后台给的「序」，一样就按编号（N2 < N10）。 */
export const 先后 = (a, b) => (Number(a.序) || 0) - (Number(b.序) || 0)
  || String(a.号).localeCompare(String(b.号), 'en', { numeric: true });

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
export function 收起树(树, 收起们) {
  if (!树 || !收起们?.size) return 树;
  const 藏 = new Set();
  for (const id of 收起们) for (const k of 连下面(树.nodes, id).slice(1)) 藏.add(k);
  if (!藏.size) return 树;
  return { ...树, nodes: 树.nodes.filter(n => !藏.has(n.node_id)), roots: (树.roots || []).filter(id => !藏.has(id)) };
}

/** 每张卡后面一共有几个（连后面的后面）：`Map(node_id → 几)`，没有后面的不记。 */
export function 后面几个Of(nodes) {
  const { 下 } = 层次(nodes), 几 = new Map();
  const 数 = id => { let n = 0; for (const k of 下.get(id) || []) n += 1 + 数(k.node_id); if (n) 几.set(id, n); return n; };
  for (const n of nodes) if (!几.has(n.node_id)) 数(n.node_id);
  return 几;
}

/** 这个节点和它后面所有的（自己在最前）。 */
export function 连下面(vis, id) {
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
 * - `根加号`：根那一排（列）最后一个旁边那个加号的位置 `{x, y}`；空图是 null（画布在中间画）
 * - `组加号们`：每个有后面节点的卡，它后面那一排（列）最后一个旁边也有一个加号，加同一层的又一个（11-24）：`[{ 上一层, x, y }]`；
 *   排版时给它留出地方（那一排后面多留一个加号的位置），不和下一棵树挤在一起
 * - `组们`：拖放用，每组是同一个上一层的那一排 `{上一层, 们: [id…], 深起, 深长, 交起, 交止}`（竖排另带 y、h、x0、x1）；根们也是一组（上一层 null）
 * - `方向`、`框们: []`（渲染器认得出这是宿主排的台树）
 */
export function 排台树(vis, 尺, 规格 = 台树规格) {
  const 竖 = (规格.方向 || '竖') !== '横';
  const { 根缝, 顶, 左, 加号边, 加号缝 } = 规格;
  const 交缝 = 竖 ? 规格.列缝 : (规格.行缝 ?? 16), 层距 = 竖 ? 规格.层距 : (规格.横层距 ?? 72);
  const 交长 = n => 竖 ? 尺.宽(n) : 尺.高(n), 深长 = n => 竖 ? 尺.高(n) : 尺.宽(n);
  const 交原 = 竖 ? 左 : 顶, 深原 = 竖 ? 顶 : 左;
  const 落 = (深, 交) => 竖 ? { x: 交, y: 深 } : { x: 深, y: 交 };
  const pos = {}, 线们 = [], 组们 = [];
  const { 根们, 下 } = 层次(vis);
  const 深 = new Map();
  const 记深 = (n, d) => { 深.set(n.node_id, d); for (const k of 下.get(n.node_id)) 记深(k, d + 1); };
  for (const r of 根们) 记深(r, 0);
  // 每一层的厚：这一层最厚的卡；层起一路往后累。
  // `尺.本高(n)`（可选）：卡本身的高；`尺.高` 里多出来的是贴在卡下面的东西（第一个节点卡下面的收件箱）。竖排时同一层的卡按本身的高居中对齐、顶对得上，
  // 层厚照算上贴着的那一截，下一层让开。
  const 本深 = n => 竖 && 尺.本高 ? 尺.本高(n) : 深长(n);
  const 层厚 = [], 本厚 = [];
  for (const n of vis) { const d = 深.get(n.node_id) ?? 0; 层厚[d] = Math.max(层厚[d] || 0, 深长(n)); 本厚[d] = Math.max(本厚[d] || 0, 本深(n)); }
  const 层起 = []; let 累 = 深原;
  for (let d = 0; d < 层厚.length; d++) { 层起[d] = 累; 累 += (层厚[d] || 0) + 层距; }

  // 横排时交轴是高：第一个节点卡下面贴着收件箱，`尺.高` 算上了它。卡对着后面那一列居中要按卡本身的高，
  // 不然卡比后面的高出半截收件箱、线中间拐一下（11-25 用户：「不要有中间的断线」）；收件箱那一截照样在这棵树的地方里让开。
  const 本交 = n => !竖 && 尺.本高 ? 尺.本高(n) : 交长(n);
  /** 一棵树的轮廓：每一层（深度）上它在交轴上占的那一段 `[lo, hi]`，从这棵树的起点量。
   * 兄弟们挨个往后放，每一棵只和前面那些在同一层上真正占着的地方让开 交缝——不再给整棵树留一整条（11-26 用户：
   * 「这些节点的中间距离都可以缩窄，不被后续节点影响，保证不碰撞且有合适的间距就行」）：没有后面节点的卡可以贴着兄弟放，
   * 哪怕兄弟后面的树在更后面几列铺得很开。
   * 卡对着后面那一排的卡居中：第一张卡的中线和最后一张卡的中线正中（只有一张就和它对齐，线是直的）。
   * 不按后面那几棵树的整段居中——那一段里还有它们自己的加号、下面贴着的收件箱，会让卡错开半截（11-25 用户：「还尼玛是歪的」）。
   * 有后面节点的卡，后面那一排最后一张卡后面留出一个加号的位置（11-24）。
   * 返回 `{ w, 卡偏, 子偏们, 轮 }`：整棵树在交轴上多宽、卡从哪起、后面每一棵从哪起、轮廓。 */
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
      const 中 = i => 子偏们[i] + 段(们[i]).卡偏 + 本交(们[i]) / 2;
      卡偏 = (中(0) + 中(们.length - 1)) / 2 - 本交(n) / 2;
      并(d, 卡偏, 卡偏 + 交长(n));
      const 末 = 们.length - 1;
      并(d + 1, 0, 子偏们[末] + 段(们[末]).卡偏 + 交长(们[末]) + 加号缝 + 加号边);
      const 起 = Math.min(...[...轮.values()].map(([lo]) => lo));
      if (起) { 卡偏 -= 起; 子偏们 = 子偏们.map(x => x - 起); for (const [层, [lo, hi]] of 轮) 轮.set(层, [lo - 起, hi - 起]); }
    }
    const 值 = { w: Math.max(...[...轮.values()].map(([, hi]) => hi)), 卡偏, 子偏们, 轮 };
    段缓.set(n.node_id, 值);
    return 值;
  }
  const 树宽 = n => 段(n).w;
  /** 把 n 这棵树摆在交轴上从 c0 起的那一段里。 */
  function 摆(n, c0) {
    const d = 深.get(n.node_id), 们 = 下.get(n.node_id), { 卡偏, 子偏们 } = 段(n);
    pos[n.node_id] = 落(层起[d] + Math.round((本厚[d] - 本深(n)) / 2), Math.round(c0 + 卡偏));
    if (!们.length) return;
    们.forEach((k, i) => 摆(k, c0 + 子偏们[i]));
    // 竖排（11-27 用户：「竖版的收件箱会不会有可能与节点重合？」）：线从卡本身的下边出，分叉横线落在两排正中——
    // 这一层厚算上了第一个节点卡下面的收件箱，从卡下边量半个层距会从收件箱里横穿过去；同一排矮一点的卡也一样落在正中。
    const 折距 = 竖 ? Math.round(层起[d] + 层厚[d] + (层起[d + 1] - 层起[d] - 层厚[d]) / 2 - (pos[n.node_id].y + 本深(n)))
      : Math.round((层起[d + 1] - (层起[d] + 层厚[d])) / 2);
    for (const k of 们) 线们.push({ 从: n.node_id, 到: k.node_id, ...(竖 ? { 竖: true } : {}), 折距, 色: 'ink' });
  }
  let c = 交原;
  for (const r of 根们) { 摆(r, c); c += 树宽(r) + 根缝; }


  // 拖放用的组：根们一组，每个有后面的节点一组。
  const 交位 = id => 竖 ? pos[id].x : pos[id].y;
  const 组 = (上一层, 们) => {
    if (!们.length) return;
    const d = 深.get(们[0].node_id);
    const g = { 上一层, 们: 们.map(n => n.node_id), 深起: 层起[d], 深长: 层厚[d],
      交起: Math.min(...们.map(n => 交位(n.node_id))), 交止: Math.max(...们.map(n => 交位(n.node_id) + 交长(n))) };
    组们.push(竖 ? { ...g, y: g.深起, h: g.深长, x0: g.交起, x1: g.交止 } : g);
  };
  组(null, 根们);
  for (const n of vis) 组(n.node_id, 下.get(n.node_id));

  const 末根 = 根们[根们.length - 1];
  const 根加号 = 末根 ? 落(层起[0] + Math.round(((竖 ? 本厚[0] : 层厚[0]) - 加号边) / 2), 交位(末根.node_id) + 交长(末根) + 加号缝) : null;
  const 组加号们 = [];
  for (const n of vis) {
    const 们 = 下.get(n.node_id);
    if (!们.length || n.灰) continue;
    const 末 = 们[们.length - 1], d = 深.get(末.node_id);
    组加号们.push({ 上一层: n.node_id, ...落(层起[d] + Math.round(((竖 ? 本厚[d] : 层厚[d]) - 加号边) / 2), 交位(末.node_id) + 交长(末) + 加号缝) });
  }
  const 盒们 = vis.map(n => ({ x: pos[n.node_id].x, y: pos[n.node_id].y, w: 尺.宽(n), h: 尺.高(n) }));
  for (const 加 of [根加号, ...组加号们]) if (加) 盒们.push({ x: 加.x, y: 加.y, w: 加号边, h: 加号边 });
  const 右边 = Math.max(左, ...盒们.map(盒 => 盒.x + 盒.w));
  const 下边 = Math.max(顶, ...盒们.map(盒 => 盒.y + 盒.h));
  const 界 = { x0: 左 - 20, y0: 顶 - 20, x1: 右边 + 20, y1: 下边 + 20 };
  return { pos, w: 右边 + 400, h: 下边 + 300, 界, 根: null, 线们, 框们: [], 接口: null, 根加号, 组加号们, 组们, 方向: 竖 ? '竖' : '横',
    ...(竖 ? { 排顶: 层起, 排高: 层厚 } : {}) };
}
