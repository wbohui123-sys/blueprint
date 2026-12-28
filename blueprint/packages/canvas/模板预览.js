// 主页点模板先只画预览（12-02 用户：「点开模板，一个对话都没启动，那么就不默认新建项目」「改名加节点不算开始」）：
// 点模板＝进空白页（layout 的空白页状态，回首页、开别的项目就没了），图上照模板画一棵预览树，不建文件夹。
// 点卡片只选中，加、改、挪、删只改预览。开始或对节点说话时，才请 layout 按改过的预览建项目。
// 预览：{ 名, 节点们: [{ 键, 名字, 类型, 大师, 接在, 描述（卡上一行）, 完整?（改过、新加的整段）, 外部模型?, 序 }], 模型? }。
// 卡上的号就是键：开始、暂停、全部开始这些按钮照号发；模板里的键本来就是 N0、N1 这样，新加的接着往下编。
import { 译 } from '../../../viewer/界面语言.js';
import { 图纸关系, 图纸独占后续 } from '../defaults/src/内核/图纸关系.js';
import { 读取拖放关系, 计算图纸拖放, 拖放位置, 核对图纸拖放 } from '../defaults/src/内核/图纸拖放.js';
import { 台树, 先后, 并行排位, 并行接入范围, 并行接入预排 } from './台树.js';

const 预览卡上一行 = 话 => String(话 || '').split('\n').map(行 => 行.trim()).find(Boolean)?.slice(0, 80) || '';

/** 模板（后台 模板行：{ 名, 节点们: [{ 键, 名字, 类型, 大师, 接在, 描述 }] }）→ 预览。 */
export function 开预览(模) {
  const 节点们 = (模.节点们 || []).map((x, i) => ({ 键: String(x.键), 名字: x.名字 || '', 类型: x.类型 || '普通', 大师: x.大师 || '',
    接在: x.接在 != null ? String(x.接在) : null, 描述: x.描述 || '', 序: i,
    ...(x.模型 ? { 模型: x.模型 } : {}), ...(x.外部模型 ? { 外部模型: x.外部模型 } : {}),
    ...(x.卡片偏移 ? { 卡片偏移: x.卡片偏移 } : {}),
    ...(x.并行母组 ? { 并行母组: x.并行母组 } : {}),
    ...(x.接在 == null && x.独立摆放 ? { 独立摆放: x.独立摆放 } : {}) }));
  const 结构线 = 预览结构线(节点们), 连线们 = 模.连线们 ?? 结构线;
  const 直连 = 图纸关系(节点们, 连线们) !== 图纸关系(节点们, 结构线);
  return { 名: 模.名, 图纸方向: 模.图纸方向 ?? '横', 模型: null, 节点们, 连线们, ...(直连 ? { 直连: true } : {}) };
}

/** 预览 → 后台树的样子（台树 认的 `节点们`），全都没开始。 */
export function 预览树Of(预) {
  return { project: '', 预览: 预.名, 图纸方向: 预.图纸方向, 连线们: 预.连线们, 直连编辑: !!预.直连, 节点们: Object.fromEntries(预.节点们.map(x => [x.键, { 编号: x.键, 号: x.键, 类型: x.类型, 名字: x.名字, 描述: x.描述,
    上一层: x.接在, 序: x.序, 大师: x.大师, 状态: '没开始',
    ...(x.模型 ? { 模型: x.模型 } : {}), ...(x.外部模型 ? { 外部模型: x.外部模型 } : {}),
    ...(x.并行母组 ? { 并行母组: x.并行母组 } : {}),
    ...(x.卡片偏移 ? { 卡片偏移: x.卡片偏移 } : {}),
    ...(x.独立摆放 ? { 独立摆放: x.独立摆放 } : {}) }])) };
}

const 预览下面们 = (节们, 键) => { const 出 = [键]; for (let i = 0; i < 出.length; i++) for (const x of 节们) if (x.接在 === 出[i]) 出.push(x.键); return 出; };
// 新建组使用新卡键作为组号，删掉该卡后仍存活的组号也要避开。
const 预览新键 = 节们 => `N${Math.max(-1, ...节们.flatMap(x => [x.键, x.并行母组])
  .map(键 => /^N(\d+)$/.exec(键)?.[1]).filter(v => v != null).map(Number)) + 1}`;
const 预览末序 = (节们, 接在) => Math.max(-1, ...节们.filter(x => (x.接在 || null) === (接在 || null)).map(x => Number(x.序) || 0)) + 1;
const 预览同组 = (节们, 节) => 节.并行母组
  ? 节们.filter(x => x.并行母组 === 节.并行母组).sort((a, b) => a.序 - b.序) : [节];
function 预览主母(节们, 键) {
  if (!键) return null;
  const 母 = 节们.find(x => x.键 === 键);
  if (!母) throw new Error(译('预览里没有这个节点'));
  const 组 = 预览同组(节们, 母);
  return 组.find(x => 节们.some(子 => 子.接在 === x.键)) ?? 组[0];
}
function 预览结构线(节们) {
  const 母们 = new Map();
  return 节们.flatMap(x => {
    if (!x.接在) return [];
    if (!母们.has(x.接在)) {
      const 母 = 节们.find(n => n.键 === x.接在);
      母们.set(x.接在, 母 ? 预览同组(节们, 母) : []);
    }
    return 母们.get(x.接在).map(母 => ({ 从: 母.键, 到: x.键 }));
  });
}

/** 只调整这次变化的结构线，保留旧图上单独连接的边及原有先后。 */
function 更新预览线(原们, 新们, 线们) {
  const 键Of = 线 => JSON.stringify([线.从, 线.到]);
  const 旧 = new Set(预览结构线(原们).map(键Of));
  const 新 = new Map(预览结构线(新们).map(线 => [键Of(线), 线]));
  const 留 = [];
  for (const 线 of 线们) {
    const 键 = 键Of(线);
    if (新.has(键) || !旧.has(键)) 留.push(线);
    新.delete(键);
  }
  for (const { 从, 到 } of 新.values()) {
    if (预览可到(留, 到).has(从)) throw new Error(译('不能挪到它自己后面'));
    留.push({ 从, 到 });
  }
  return 留;
}

/** 一位母节点移出或删除，孩子交给留在组里的母节点。 */
function 移出预览母组(节们, 它) {
  if (!它.并行母组) return 节们;
  const 余 = 预览同组(节们, 它).filter(x => x.键 !== 它.键);
  if (!余.length) return 节们;
  return 节们.map(x => {
    if (x.接在 === 它.键) return { ...x, 接在: 余[0].键 };
    if (x.键 === 它.键 || (余.length === 1 && x.键 === 余[0].键)) {
      const { 并行母组, ...其余 } = x;
      return 其余;
    }
    return x;
  });
}
const 预览位置 = ({ x, y }) => {
  if (![x, y].every(n => Number.isSafeInteger(n) && Math.abs(n) <= 10_000_000)) throw new Error(译('图纸位置无效'));
  return { x, y };
};
const 预览可到 = (线们, 起, 双向 = false) => {
  const 可到 = new Set([起]);
  for (const id of 可到) for (const { 从, 到 } of 线们) {
    if (从 === id) 可到.add(到);
    if (双向 && 到 === id) 可到.add(从);
  }
  return 可到;
};
const 预览同行根们 = (节们, 线们, 号) => {
  const 同行 = 预览可到(线们, 号, true);
  return new Set(节们.filter(x => x.接在 == null && x.键 !== 号 && 同行.has(x.键)).map(x => x.键));
};
const 摆预览根 = (节们, 线们, 号, 位置, 同行位置) => {
  const 坐标 = new Map([[号, 位置]]);
  if (同行位置.length) {
    const 根们 = 预览同行根们(节们, 线们, 号);
    for (const 点 of 同行位置) {
      if (!根们.delete(点?.编号)) throw new Error(译('图纸位置无效'));
      坐标.set(点.编号, 预览位置(点));
    }
  }
  return 节们.map(x => 坐标.has(x.键) ? { ...x, 独立摆放: 坐标.get(x.键) } : x);
};

function 保留模板根位置(原们, 新们, 位置们) {
  if (位置们 == null) return 新们;
  if (!Array.isArray(位置们)) throw new Error(译('图纸位置无效'));
  const 原根们 = new Set(原们.filter(n => n.接在 == null).map(n => n.键));
  const 新根们 = new Set(新们.filter(n => n.接在 == null).map(n => n.键));
  const 位置 = new Map(位置们.map(点 => {
    if (!原根们.delete(点?.编号) || !新根们.has(点.编号)) throw new Error(译('图纸结构已变化，请重试'));
    return [点.编号, 预览位置(点)];
  }));
  return 新们.map(n => 位置.has(n.键) ? { ...n, 独立摆放: 位置.get(n.键) } : n);
}

function 左加预览节点(节们, 线们, 目标, 新) {
  const 原母 = 目标.接在 ?? 线们.find(线 => 线.到 === 目标.键)?.从;
  const 母 = 预览主母(节们, 原母);
  const 目标组 = 预览同组(节们, 目标);
  const 首 = 目标组[0];
  if (!母) {
    新.序 = 首.序;
    if (首.独立摆放) 新.独立摆放 = 首.独立摆放;
    const 子序 = 预览末序(节们, 新.键);
    return [...节们.map(x => 目标组.includes(x)
      ? { ...x, 接在: 新.键, 序: 子序 + 目标组.indexOf(x), 独立摆放: undefined } : x), 新];
  }
  // 旧图可能只留了指向根节点的入线。先把它纳入原母的子树，再扩展同组。
  if (!目标.接在) 节们 = 旧根接入预排(节们, 母, 目标组);
  return 并行预览节点(节们, 节们.find(x => x.键 === 母.键), 新, false);
}

function 旧根接入预排(节们, 母, 目标组) {
  const 序 = 预览末序(节们, 母.键), 首 = 目标组[0];
  return 节们.map(x => {
    if (目标组.includes(x)) return { ...x, 接在: 母.键, 序: 序 + 目标组.indexOf(x), 独立摆放: undefined };
    if (x === 母 && !母.接在 && (母.独立摆放 || !序)) return { ...x, 序: 首.序, 独立摆放: 首.独立摆放 };
    return x;
  });
}

/** 末端卡只共享上一层。根、已有母组或有直接子节点的卡，加入同一母组。 */
function 并行预览节点(节们, 目标, 新, 继承偏移 = true) {
  const 组末 = 预览同组(节们, 目标).at(-1);
  新.接在 = 目标.接在;
  新.序 = 组末.序 + 1;
  if (继承偏移 && 组末.卡片偏移) 新.卡片偏移 = 组末.卡片偏移;
  if (!目标.接在 || 目标.并行母组 || 节们.some(x => x.接在 === 目标.键)) 新.并行母组 = 目标.并行母组 ?? 新.键;
  return [...节们.map(x => {
    if (x.键 === 目标.键 && 新.并行母组) return { ...x, 并行母组: 新.并行母组 };
    return x.接在 === 新.接在 && x.序 >= 新.序 ? { ...x, 序: x.序 + 1 } : x;
  }), 新];
}

/** 画布试排与模板编辑复用挂接规则，保留真实卡的数据。 */
export function 前置节点试排(树, 目标号, 虚号, 卡片) {
  return 新节点试排(树, 目标号, 虚号, 卡片, '前置');
}
export function 并行节点试排(树, 目标号, 虚号, 卡片) {
  return 新节点试排(树, 目标号, 虚号, 卡片, '并行');
}
export function 下级节点试排(树, 目标号, 虚号, 卡片) {
  return 新节点试排(树, 目标号, 虚号, 卡片, '下级');
}

function 直连新节点试排(树, 目标, 虚号, 卡片, 方式) {
  const 目标号 = 目标.node_id;
  const 上游 = 方式 === '并行' ? 树.连线们.filter(l => l.到 === 目标号).map(l => l.从)
    : 方式 === '下级' ? [目标号] : [];
  const 上一层 = 上游.includes(目标.上一层) ? 目标.上一层 : 上游[0] ?? null;
  const 并排 = 方式 === '并行';
  const 顶层前置 = 方式 === '前置' && !目标.上一层;
  const 序 = 并排 ? 目标.序 + 1 : Math.max(-1, ...树.nodes.filter(n => !n.灰 && !n.队员 && n.上一层 === 上一层).map(n => n.序)) + 1;
  const nodes = 树.nodes.map(n => {
    if (顶层前置 && n === 目标) return { ...n, 上一层: 虚号, 独立摆放: undefined };
    if (并排 && !n.灰 && !n.队员 && n.上一层 === 上一层 && n.序 >= 序) return { ...n, 序: n.序 + 1 };
    return n;
  });
  nodes.push({ ...卡片, node_id: 虚号, 上一层, 序, ...(顶层前置 ? { 独立摆放: 目标.独立摆放 } : {}) });
  const 新线 = 方式 === '前置' ? [{ 从: 虚号, 到: 目标号 }] : 上游.map(从 => ({ 从, 到: 虚号 }));
  return 台树({ ...树, nodes, 连线们: [...树.连线们, ...新线] });
}

/** 复用左加的规则，把一张已有卡放到根的入线侧。旧图的单独入线也沿用原来的母节点。 */
export function 前置接入预排(nodes, 连线们, 编号, 目标号) {
  const 转预览 = ({ node_id, 上一层, ...n }) => ({ ...n, 键: node_id, 接在: 上一层 ?? null });
  const 节们 = nodes.filter(n => !n.灰 && !n.队员).map(转预览);
  const 源 = 节们.find(n => n.键 === 编号), 目标 = 节们.find(n => n.键 === 目标号);
  if (!源 || !目标 || 源 === 目标 || 目标.接在 != null || !并行接入范围(nodes, 连线们, 编号)) return null;
  const 旧母 = 连线们.find(l => l.到 === 目标号)?.从;
  if (旧母) {
    const 母 = 预览主母(节们, 旧母);
    const 接好 = 旧根接入预排(节们, 母, 预览同组(节们, 目标));
    const 按键 = new Map(接好.map(n => [n.键, n]));
    const 挂接 = nodes.map(n => {
      const x = 按键.get(n.node_id);
      return x ? { ...n, 上一层: x.接在, 序: x.序, 独立摆放: x.独立摆放,
        ...(n.node_id === 编号 ? { 卡片偏移: undefined } : {}) } : n;
    });
    return 并行接入预排(挂接, 更新预览线(节们, 接好, 连线们), 编号, 母.键);
  }
  const 新 = { ...源, 接在: null, 独立摆放: undefined, 卡片偏移: undefined, 并行母组: undefined };
  const 新们 = 左加预览节点(节们.filter(n => n !== 源), 连线们, 目标, 新);
  const 调整 = new Map(新们.map(({ 键, 接在, 序, 并行母组, 独立摆放, 卡片偏移 }) =>
    [键, { 上一层: 接在, 序, 并行母组, 独立摆放, 卡片偏移 }]));
  const 留线 = 连线们.filter(l => l.到 !== 编号);
  return { nodes: nodes.map(n => 调整.has(n.node_id) ? { ...n, ...调整.get(n.node_id) } : n),
    连线们: 更新预览线(节们, 新们, 留线) };
}

function 新节点试排(树, 目标号, 虚号, 卡片, 方式) {
  const 正式 = 树.nodes.filter(n => !n.灰 && !n.队员);
  const 目标卡 = 正式.find(n => n.node_id === 目标号);
  if (!目标卡) return 树;
  if (树.直连编辑) return 直连新节点试排(树, 目标卡, 虚号, 卡片, 方式);
  const 节们 = 正式.map(n => ({ 键: n.node_id, 接在: n.上一层, 序: n.序,
    并行母组: n.并行母组, 独立摆放: n.独立摆放, 卡片偏移: n.卡片偏移 }));
  const 目标 = 节们.find(n => n.键 === 目标号);
  const 号们 = new Set(节们.map(n => n.键));
  const 正式线 = 树.连线们.filter(线 => 号们.has(线.从) && 号们.has(线.到));
  const 接在 = 方式 === '下级' ? 预览主母(节们, 目标号).键 : null;
  const 新 = { 键: 虚号, 接在, 序: 接在 == null ? 0 : 预览末序(节们, 接在) };
  const 新们 = 方式 === '下级' ? [...节们, 新]
    : 方式 === '并行' ? 并行预览节点(节们, 目标, 新) : 左加预览节点(节们, 正式线, 目标, 新);
  const 调整 = new Map(新们.map(n => [n.键, n]));
  const 挂上 = (n, { 接在, 序, 并行母组, 独立摆放 }) => ({ ...n, 上一层: 接在, 序, 并行母组, 独立摆放 });
  const nodes = 树.nodes.map(n => 调整.has(n.node_id) ? 挂上(n, 调整.get(n.node_id)) : n);
  nodes.push(挂上({ ...卡片, node_id: 虚号, 卡片偏移: 新.卡片偏移 }, 新));
  const 连线们 = 更新预览线(节们, 新们, 树.连线们);
  return 台树({ ...树, nodes, 连线们 });
}

/**
 * 在预览上做一个动作：加、改、挪、删（和删之前问会一起删哪些）、项目模型、外部模型都只改预览，回 { 预览, 值 }；
 * 暂停、标记、开对话（点卡片）在预览上没东西可做；开始、对节点说这些真要干活的回 null，调用的先建项目再做。
 */
export function 预览做(预, 要) {
  if (要.动作 === '改节点连线') return 预览做(预, { ...要,
    关系落点: { 直连: true, 编辑: 要.方向, 节点们: 要.节点们 } });
  if (要.关系落点) {
    const 图 = 读取拖放关系(预.节点们, 预.连线们);
    if (图纸关系(图.节点们, 图.连线们) !== 要.拖放验证?.之前) throw new Error(译('图纸结构已变化，请重试'));
    const 计划 = 计算图纸拖放(图, 要.编号, 要.关系落点);
    核对图纸拖放(计划, 要.拖放验证);
    const 位置 = 拖放位置(计划, 预.节点们, 要.根位置们);
    const 关系 = new Map(计划.节点们.map(({ node_id, 上一层, ...n }) => [node_id, { ...n, 接在: 上一层 }]));
    const 节点们 = 预.节点们.map(n => ({ ...n, ...关系.get(n.键), ...位置.get(n.键) }));
    const 值 = 要.关系落点.拆成独立 ? { 位置: 位置.get(要.编号)?.独立摆放 } : { 挪了: true };
    return { 预览: { ...预, 节点们, 连线们: 计划.连线们, ...(要.关系落点.直连 ? { 直连: true } : {}) }, 值 };
  }
  if (要.拖放验证) {
    const { 拖放验证, ...动作 } = 要;
    const 读关系 = 图 => 图 && 图纸关系(图.节点们, 图.连线们);
    if (读关系(预) !== 拖放验证.之前) throw new Error(译('图纸结构已变化，请重试'));
    const 结果 = 预览做(预, 动作);
    if (读关系(结果?.预览) !== 拖放验证.之后) throw new Error(译('图纸结构已变化，请重试'));
    return 结果;
  }
  const 节们 = 预.节点们, 号 = 要.编号 != null ? String(要.编号) : null, 它 = 号 ? 节们.find(x => x.键 === 号) : null;
  const 换 = (新们, 连线们 = 预.连线们) => ({ ...预, 节点们: 新们, 连线们 });
  const 要它 = () => { if (!它) throw new Error(译('预览里没有这个节点')); return 它; };
  switch (要.动作) {
    case '新建并行节点':
    case '添加前置节点':
    case '插入前置节点':
    case '加节点': {
      const 并行 = 要.动作 === '新建并行节点', 目标号 = 并行 ? 要.并行目标 : 要.插在前面;
      const 目标 = 目标号 == null ? null : 节们.find(x => x.键 === String(目标号));
      if ((要.动作 !== '加节点' || 目标号 != null) && !目标) throw new Error(译('预览里没有这个节点'));
      const 母号 = 并行 && 要.上一层 === undefined ? 目标.接在 : 要.上一层;
      const 接在 = (目标 && !并行) || 母号 == null ? null : 预览主母(节们, String(母号))?.键 ?? null;
      if (并行 && 目标.接在 !== 接在) throw new Error(译('图纸结构已变化，请重试'));
      const 键 = 预览新键(节们);
      const 完整 = String(要.关键信息 || '').trim() || String(要.描述 || '').trim();
      const 描述 = String(要.描述 ?? '').trim() || 预览卡上一行(完整);
      const 新 = { 键, 名字: String(要.名字 || '').trim(), 类型: 要.类型 || '普通', 大师: 要.类型 === '专家' ? 要.大师 || '' : '',
        接在, 描述, 完整, 序: 预览末序(节们, 接在),
        ...(要.模型 ? { 模型: 要.模型 } : {}), ...(要.外部模型 ? { 外部模型: 要.外部模型 } : {}) };
      if (接在 == null && !目标 && 要.独立) 新.独立摆放 = 要.独立位置 == null ? {} : 预览位置(要.独立位置);
      const 新们 = 并行 ? 并行预览节点(节们, 目标, 新) : 目标 ? 左加预览节点(节们, 预.连线们, 目标, 新) : [...节们, 新];
      return { 预览: 换(新们, 更新预览线(节们, 新们, 预.连线们)), 值: { 编号: 键 } };
    }
    case '改节点': {
      const 新 = { ...要它() };
      if (要.类型) {
        if (要.类型 !== 新.类型) {
          delete 新.外部模型;
          if (要.类型 !== '普通' && 要.类型 !== '专家') delete 新.模型;
        }
        新.类型 = 要.类型; 新.大师 = 要.类型 === '专家' ? 要.大师 || '' : '';
      }
      if (要.名字 != null && String(要.名字).trim()) 新.名字 = String(要.名字).trim();
      if (要.关键信息 != null) { 新.完整 = String(要.关键信息).trim(); 新.描述 = 预览卡上一行(新.完整); }
      else if (要.描述 != null) 新.描述 = String(要.描述).trim();
      if (要.外部模型) 新.外部模型 = 要.外部模型;
      else if (要.外部模型 === null) delete 新.外部模型;
      if (要.模型) 新.模型 = 要.模型;
      else if (要.模型 === null) delete 新.模型;
      return { 预览: 换(节们.map(x => x.键 === 号 ? 新 : x)), 值: {} };
    }
    case '设外部模型': 要它(); return { 预览: 换(节们.map(x => x.键 === 号 ? { ...x, 外部模型: 要.外部模型 } : x)), 值: {} };
    case '摆放单张卡片': {
      要它();
      const 偏移 = 预览位置(要);
      const 卡片偏移 = 偏移.x || 偏移.y ? 偏移 : undefined;
      return { 预览: 换(节们.map(x => x.键 === 号 ? { ...x, 卡片偏移 } : x)), 值: { 偏移 } };
    }
    case '摆放分支卡片': {
      要它();
      const 应移动 = new Set(预览同组(节们, 它).length > 1 ? [号] : 预览下面们(节们, 号));
      if (!Array.isArray(要.偏移们) || 要.偏移们.length !== 应移动.size) throw new Error(译('图纸结构已变化，请重试'));
      const 偏移们 = new Map(要.偏移们.map(点 => {
        if (!应移动.delete(点?.编号)) throw new Error(译('图纸结构已变化，请重试'));
        const 偏移 = 预览位置(点);
        return [点.编号, 偏移.x || 偏移.y ? 偏移 : undefined];
      }));
      return { 预览: 换(节们.map(x => 偏移们.has(x.键) ? { ...x, 卡片偏移: 偏移们.get(x.键) } : x)), 值: { 摆了: true } };
    }
    case '挪成母节点': {
      要它();
      const 目标 = 节们.find(x => x.键 === 要.插在前面);
      const 原母 = 预.连线们.find(l => l.到 === 目标?.键)?.从 ?? null;
      if (!目标 || 目标.接在 != null || 原母 !== 要.原母) throw new Error(译('图纸结构已变化，请重试'));
      const nodes = 节们.map(x => ({ ...x, node_id: x.键, 号: x.键, 上一层: x.接在 }));
      const 接好 = 前置接入预排(nodes, 预.连线们, 号, 目标.键);
      if (!接好) throw new Error(译('请选择要接到的节点'));
      if (要.目标根位置 != null) {
        const 前排 = new Map(nodes.map(n => [n.node_id, n]));
        let 原根 = 前排.get(原母 ?? 目标.键);
        const 经过 = new Set();
        while (原根?.上一层 && !经过.has(原根.node_id)) { 经过.add(原根.node_id); 原根 = 前排.get(原根.上一层); }
        const 原代表 = 原根 && 并行排位(nodes).代表(原根.node_id);
        if (!原根 || 原根.上一层 || (要.目标根位置.编号 !== 原根.node_id && 要.目标根位置.编号 !== 原代表)) {
          throw new Error(译('图纸位置无效'));
        }
        const 新根 = 原母 ? 并行排位(接好.nodes).代表(原根.node_id) : 号;
        const i = 接好.nodes.findIndex(n => n.node_id === 新根);
        接好.nodes[i] = { ...接好.nodes[i], 独立摆放: 预览位置(要.目标根位置) };
      }
      const 新们 = 接好.nodes.map(({ node_id, 号: 显示号, 上一层, ...x }) => ({ ...x, 接在: 上一层 }));
      return { 预览: 换(新们, 接好.连线们), 值: { 挪了: true } };
    }
    case '并行接入': {
      要它();
      const 目标 = String(要.并行目标 ?? '');
      const nodes = 节们.map(x => ({ ...x, node_id: x.键, 号: x.键, 上一层: x.接在 }));
      if (要.插在前面 != null) {
        const 子 = 节们.find(x => x.键 === 要.插在前面);
        if (!子?.接在 || 并行排位(nodes).代表(子.接在) !== 并行排位(nodes).代表(目标)) {
          throw new Error(译('图纸结构已变化，请重试'));
        }
      }
      const 排 = 并行接入预排(nodes, 预.连线们, 号, 目标, 要.并行侧);
      if (!排) throw new Error(译('请选择要接到的节点'));
      if (要.目标根位置 != null) {
        const 按号 = new Map(排.nodes.map(n => [n.node_id, n]));
        const { 代表 } = 并行排位(排.nodes);
        const 经过 = new Set();
        let 根 = 按号.get(目标);
        while (根?.上一层 && !经过.has(根)) { 经过.add(根); 根 = 按号.get(根.上一层); }
        if (!根 || 根.上一层) throw new Error(译('图纸位置无效'));
        const 根号 = 代表(根.node_id);
        const 原根号 = 并行排位(nodes).代表(根.node_id);
        if (要.目标根位置.编号 !== 原根号 && 要.目标根位置.编号 !== 根.node_id) throw new Error(译('图纸位置无效'));
        const i = 排.nodes.indexOf(按号.get(根号));
        排.nodes[i] = { ...排.nodes[i], 独立摆放: 预览位置(要.目标根位置) };
      }
      const 新们 = 排.nodes.map(({ node_id, 号: 显示号, 上一层, ...x }) => {
        if (node_id === 号 && 要.清除卡片偏移) x.卡片偏移 = 排.nodes.find(n => n.node_id === 目标).卡片偏移;
        return { ...x, 接在: 上一层 };
      });
      return { 预览: 换(保留模板根位置(节们, 新们, 要.保留根位置), 排.连线们), 值: { 挪了: true } };
    }
    case '摆放独立节点':
    case '接入独立节点':
    case '挪节点': {
      要它();
      const 位置 = 要.动作 === '摆放独立节点' ? 预览位置(要) : null;
      const 拆成独立 = !!位置 && 要.拆成独立 === true;
      if (位置 && 要.只摆放整组 && (它.接在 != null || 要.断开前置 || 拆成独立)) throw new Error(译('图纸结构已变化，请重试'));
      const 目标 = 位置 || 要.上一层 == null ? null : String(要.上一层);
      const 接在 = 预览主母(节们, 目标)?.键 ?? null;
      const 断开 = 要.断开前置 === true && 它.接在 == null && (位置 || 接在);
      let 调整 = 拆成独立 || 断开 || 接在 !== 它.接在 ? 移出预览母组(节们, 它) : 节们;
      let 线们 = 预.连线们;
      if (拆成独立) {
        调整 = 调整.map(x => x.键 === 号 ? { ...x, 并行母组: undefined, 卡片偏移: undefined } : x);
        const 子树 = new Set(预览下面们(调整, 号));
        线们 = 线们.filter(({ 从, 到 }) => 子树.has(从) === 子树.has(到));
      } else if (断开) {
        const 子树 = new Set(预览下面们(调整, 号));
        线们 = 线们.filter(线 => 线.从 !== 号 || 子树.has(线.到));
      }
      const { 同行位置 = [] } = 要;
      if (位置 && (!Array.isArray(同行位置) || (它.接在 != null && 要.断开前置 === true))) throw new Error(译('图纸位置无效'));
      if (位置 && 它.接在 == null) {
        return { 预览: 换(摆预览根(调整, 线们, 号, 位置, 同行位置), 线们), 值: { 位置 } };
      }
      if (要.动作 === '接入独立节点' && (它.接在 != null || !接在)) throw new Error(译('请选择要接到的节点'));
      const 按键 = new Map(调整.map(x => [x.键, x]));
      if (目标 === 号 || (接在 && 预览下面们(调整, 号).includes(接在))) throw new Error(译('不能挪到它自己后面'));
      const 同层 = 调整.filter(x => x.接在 === 接在).map(x => ({ 号: x.键, 序: x.序 })).sort(先后);
      const 原位 = 同层.findIndex(x => x.号 === 号);
      if (原位 >= 0) 同层.splice(原位, 1);
      const 序 = 位置 || 要.序 == null ? 同层.length : Math.min(同层.length, Math.max(0, Math.trunc(要.序) || 0));
      if (序 === 原位) return { 预览: 预, 值: { 挪了: false } };
      同层.splice(序, 0, { 号 });
      const 序号 = new Map(同层.map((x, i) => [x.号, i]));
      const 同行归位 = 位置 || 要.同行归位 === undefined ? [] : 要.同行归位;
      if (!Array.isArray(同行归位) || (同行归位.length && !接在)) throw new Error(译('图纸位置无效'));
      let 根 = 按键.get(接在);
      while (根?.接在) 根 = 按键.get(根.接在);
      if (接在 !== 它.接在 && 同行归位.length) {
        const 分 = 调整.map(x => x.键 === 号 ? { ...x, 接在: null } : x);
        const 同行 = 预览同行根们(分, 更新预览线(节们, 分, 线们), 号);
        if (同行.has(根.键) || 同行归位.some(键 => !同行.delete(键))) throw new Error(译('图纸位置无效'));
      }
      const 归位 = new Set(接在 !== 它.接在 ? 同行归位 : []);
      const 起点 = 要.归位分支 && 它.卡片偏移;
      const 归位分支 = new Set(起点 && 预览同组(节们, 它).length === 1 ? 预览下面们(节们, 号) : []);
      const 新们 = 调整.map(x => {
        if (x.键 === 号) return { ...x, 接在, 序, 独立摆放: 接在 == null ? x.独立摆放 : undefined,
          卡片偏移: 要.清除卡片偏移 ? undefined : x.卡片偏移 };
        if (归位分支.has(x.键)) {
          const { x: 原X = 0, y: 原Y = 0 } = x.卡片偏移 ?? {};
          const 偏移 = 预览位置({ x: 原X - 起点.x, y: 原Y - 起点.y });
          return { ...x, 卡片偏移: 偏移.x || 偏移.y ? 偏移 : undefined };
        }
        if (归位.has(x.键)) return { ...x, 独立摆放: {} };
        return 序号.has(x.键) ? { ...x, 序: 序号.get(x.键) } : x;
      });
      if (!拆成独立 && 接在 !== 它.接在) 线们 = 更新预览线(节们, 新们, 线们);
      if (位置) return { 预览: 换(摆预览根(新们, 线们, 号, 位置, 同行位置), 线们), 值: { 位置 } };
      if (要.目标根位置 != null) {
        const 代表 = 根 && (预览同组(调整, 根)[0] ?? 根);
        if (!根 || (根.键 !== 要.目标根位置.编号 && 代表.键 !== 要.目标根位置.编号)) throw new Error(译('图纸位置无效'));
        const i = 新们.findIndex(n => n.键 === 代表.键);
        新们[i] = { ...新们[i], 独立摆放: 预览位置(要.目标根位置) };
      }
      return { 预览: 换(保留模板根位置(节们, 新们, 要.保留根位置), 线们), 值: { 挪了: true } };
    }
    case '整理独立节点': return { 预览: 换(节们.map(x => x.独立摆放 || x.卡片偏移
      ? { ...x, 独立摆放: x.独立摆放 && {}, 卡片偏移: undefined } : x)), 值: {} };
    case '删节点预览':
    case '删节点': {
      要它();
      let 调整 = 移出预览母组(节们, 它);
      const 键们 = 预.直连 ? [...图纸独占后续(预.连线们, 号)] : 预览下面们(调整, 号);
      if (要.动作 === '删节点预览') return { 预览: 预, 值: { 编号们: 键们, 名字们: 键们.map(k => 节们.find(x => x.键 === k)?.名字 || '') } };
      const 去 = new Set(键们);
      if (预.直连) for (const 节 of 节们) if (节 !== 它 && 去.has(节.键) && 节.并行母组) 调整 = 移出预览母组(调整, 节);
      const 剩下 = 调整.filter(x => !去.has(x.键)).map(x => 去.has(x.接在) ? { ...x, 接在: null } : x);
      return { 预览: 换(剩下, 预.连线们.filter(({ 从, 到 }) => !去.has(从) && !去.has(到))), 值: {} };
    }
    case '设图纸方向': return { 预览: { ...预, 图纸方向: 要.方向 }, 值: {} };
    case '设模型': return { 预览: { ...预, 模型: { provider: 要.provider, model: 要.model, ...(要.reasoningEffort ? { reasoningEffort: 要.reasoningEffort } : {}) } }, 值: {} };
    // 预览里打开对话不算开始。
    case '暂停': case '标记': case '开对话': return { 预览: 预, 值: {} };
    default: return null;
  }
}

/** 建项目时交给后台的节点们：同一层照序先后；没改过整段的不带描述（后台照模板里同一个键补整段）。 */
export function 预览交出(预) {
  // 序只在同一个父节点下面有意义。按层交出，避免拖动后排第一的子节点跑到父节点前面。
  const 按键 = new Map(预.节点们.map(x => [x.键, x]));
  const 排好 = [...预.节点们].sort((a, b) => (Number(a.序) || 0) - (Number(b.序) || 0));
  const 键们 = 预览下面们(排好, null).slice(1);
  if (键们.length !== 排好.length) throw new Error(译('预览里没有这个节点'));
  return 键们.map(键 => 按键.get(键))
    .map(x => ({ 键: x.键, 名字: x.名字, 类型: x.类型, 大师: x.大师 || null, 接在: x.接在 || null, ...(x.完整 != null ? { 描述: x.完整 } : {}),
      ...(x.独立摆放 ? { 独立摆放: x.独立摆放 } : {}), ...(x.卡片偏移 ? { 卡片偏移: x.卡片偏移 } : {}),
      ...(x.并行母组 ? { 并行母组: x.并行母组 } : {}),
      ...(x.模型 ? { 模型: x.模型 } : {}), ...(x.外部模型 ? { 外部模型: x.外部模型 } : {}) }));
}
