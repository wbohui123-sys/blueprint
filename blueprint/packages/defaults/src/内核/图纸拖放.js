// 拖放只提交落点意图。画布和数据库都在断开旧关系后计算新的节点、顺序和连线。
import { 图纸关系, 图纸层序, 图纸邻接, 图纸可达, 图纸独占后续, 图纸层级 } from './图纸关系.js';

const 正式节点 = n => !n.灰 && !n.队员 && !n.隐藏;
const 边键 = ({ 从, 到 }) => JSON.stringify([从, 到]);
const 拖放先后 = (a, b) => a.序 - b.序 || a.node_id.localeCompare(b.node_id, 'en', { numeric: true });
const 无效落点 = () => { throw new Error('请选择要接到的节点'); };

export function 读取拖放关系(nodes, 连线们) {
  const 节点们 = nodes.filter(正式节点).map(n => ({
    node_id: n.node_id ?? n.编号 ?? n.键, 上一层: n.上一层 ?? n.接在 ?? null,
    序: Number(n.序) || 0, 并行母组: n.并行母组 ?? null,
  }));
  const 正式 = new Set(节点们.map(n => n.node_id));
  return { 节点们, 连线们: 连线们.filter(l => 正式.has(l.从) && 正式.has(l.到)) };
}

function 同图范围(线们, 起点) {
  const 相邻 = new Map();
  for (const { 从, 到 } of 线们) {
    if (!相邻.has(从)) 相邻.set(从, []);
    if (!相邻.has(到)) 相邻.set(到, []);
    相邻.get(从).push(到);
    相邻.get(到).push(从);
  }
  return 图纸可达(相邻, [起点]);
}

const 同一棵树 = (线们, 从, 到) => 同图范围(线们, 从).has(到);

export function 计算图纸拖放(原图, 编号, 意图) {
  if (!意图 || typeof 意图 !== 'object' || Array.isArray(意图) || ('方向' in 意图 && 意图.拆成独立)) 无效落点();
  if (意图.直连 === true) return 计算直连拖放(原图, 编号, 意图);
  const 节点们 = 原图.节点们.map(n => ({ ...n }));
  const 按号 = new Map(节点们.map(n => [n.node_id, n]));
  const 取 = 号 => 按号.get(号) ?? 无效落点();
  const 源 = 取(编号);
  const 同层 = 上 => 节点们.filter(n => n.上一层 === 上).sort(拖放先后);
  const 同组 = n => n?.并行母组 ? 节点们.filter(x => x.并行母组 === n.并行母组).sort(拖放先后) : n ? [n] : [];
  const 子们 = 组 => 组.flatMap(n => 同层(n.node_id));
  const 主母 = n => 同组(n).find(x => 节点们.some(k => k.上一层 === x.node_id)) ?? 同组(n)[0];
  const 重排 = 们 => 们.forEach((n, i) => { n.序 = i; });
  const 结构线 = () => {
    const 母们 = new Map();
    return 节点们.flatMap(n => {
      if (!母们.has(n.上一层)) 母们.set(n.上一层, 同组(按号.get(n.上一层)));
      return 母们.get(n.上一层).map(母 => ({ 从: 母.node_id, 到: n.node_id }));
    });
  };
  const 原结构 = 结构线();
  const 原结构线 = new Set(原结构.map(边键));
  const 原上线 = 源.上一层, 原母组 = 同组(源);
  // 四条边只表达方向。分辨同层、母组和空白摆放用的是同一份拓扑。
  const 解读方向 = ({ 目标: 号, 方向 }) => {
    const 目标 = 取(号), 目标组 = 同组(目标);
    if (目标 === 源) 无效落点();
    const 前置 = 原上线 == null && 原图.连线们.some(l => l.从 === 编号 && !原结构线.has(边键(l)));
    const 旧前置 = 前置 ? { 断开前置: true } : {};
    if (方向 === '下游') return { 上一层: 号, ...旧前置 };
    if (方向 === '上游') {
      if (目标.上一层 == null) return { 插在前面: 号, 原母: 原图.连线们.find(l => l.到 === 号)?.从 ?? null };
      const 目标母组 = 同组(取(目标.上一层));
      return 目标母组.includes(源) ? { 回原位: true } : { 插在前面: 号, 并行目标: 目标母组[0].node_id };
    }
    if (方向 !== '并排前' && 方向 !== '并排后') 无效落点();
    const 侧 = 方向 === '并排前' ? '前' : '后';
    const 同组换序 = 目标组.includes(源);
    const 同一层 = 原上线 != null && 同组(按号.get(原上线)).some(n => n.node_id === 目标.上一层);
    const 原组的子 = 原母组.length > 1 && 原母组.some(n => n.node_id === 目标.上一层);
    if (!同组换序 && !原组的子 && (目标组.length > 1 || (!同一层 && 子们(目标组).length))) {
      return { 并行目标: 号, 并行侧: 侧 };
    }
    if (!同组换序 && 目标.上一层 == null) {
      return 原上线 == null && 同一棵树([...原结构, ...原图.连线们], 编号, 号) ? { 回原位: true } : { 根旁: 侧 };
    }
    return { 同层目标: 号, 同层侧: 侧, ...(目标.上一层 != null ? 旧前置 : {}) };
  };
  const 落 = '方向' in 意图 ? 解读方向(意图) : 意图;
  if (落.拆成独立 && (落.上一层 != null || 落.同层目标 || 落.并行目标 || 落.插在前面)) 无效落点();
  const 之前 = 图纸关系(原图.节点们, 原图.连线们);
  if (落.回原位 || 落.根旁) {
    return { ...原图, 落点: 落, 加线: [], 删线: [], 位置信息: new Map(), 拖放验证: { 之前, 之后: 之前 } };
  }
  const 位置信息 = new Map(), 补线 = new Set();
  const 放下原组 = () => {
    if (原母组.length < 2) return;
    const 余母 = 原母组.find(n => n !== 源);
    for (const 子 of 同层(编号)) 子.上一层 = 余母.node_id;
    if (原上线 == null && 原母组[0] === 源) 位置信息.set(余母.node_id, { 继承根位置: 编号 });
    源.并行母组 = null;
  };
  const 挪入 = (上, 序) => {
    if (上 === 编号) 无效落点();
    const 其余 = 同层(上).filter(n => n !== 源);
    其余.splice(序 ?? 其余.length, 0, 源);
    源.上一层 = 上;
    重排(其余);
  };
  const 加入母组 = (目标, 侧) => {
    const 组 = 同组(目标);
    if (组.includes(源) || 组.some(n => n.上一层 !== 目标.上一层)) 无效落点();
    const 归属 = 主母(目标).node_id;
    const 共享 = [...子们(组).filter(n => n !== 源), ...同层(编号)];
    if (!共享.length) 无效落点();
    const 末位 = 侧 ? 目标 : 组.at(-1);
    const 序 = 同层(目标.上一层).filter(n => n !== 源).indexOf(末位) + (侧 === '前' ? 0 : 1);
    挪入(目标.上一层, 序);
    let 组号 = 目标.并行母组;
    if (!组号) {
      组号 = '拖放:' + 编号;
      while (节点们.some(n => n.并行母组 === 组号)) 组号 += ':并行';
    }
    源.并行母组 = 目标.并行母组 = 组号;
    for (const 子 of 共享) 子.上一层 = 归属;
    重排(共享);
    for (const 母 of [源, ...组]) for (const 子 of 共享) 补线.add(边键({ 从: 母.node_id, 到: 子.node_id }));
    位置信息.set(编号, { 独立摆放: null, 卡片偏移: null });
  };

  if (落.并行目标 || 落.插在前面) 放下原组();
  if (落.并行目标) {
    const 目标 = 取(落.并行目标);
    if (落.插在前面 && 主母(按号.get(取(落.插在前面).上一层)) !== 主母(目标)) 无效落点();
    加入母组(目标, 落.并行侧);
  } else if (落.插在前面) {
    const 目标 = 取(落.插在前面), 目标组 = 同组(目标);
    const 旧母 = 原图.连线们.find(l => l.到 === 目标.node_id)?.从 ?? null;
    if (目标 === 源 || 目标.上一层 != null || 旧母 !== (落.原母 ?? null)) 无效落点();
    if (旧母) {
      const 母 = 取(旧母), 归属 = 主母(母).node_id;
      const 子列 = [...同层(归属), ...目标组];
      for (const n of 目标组) {
        n.上一层 = 归属;
        位置信息.set(n.node_id, { 独立摆放: null });
      }
      重排(子列);
      加入母组(母);
    } else {
      const 首 = 目标组[0];
      const 根序 = 同层(null).flatMap(n => n === 首 ? [源] : n === 源 || 目标组.includes(n) ? [] : [n]);
      源.上一层 = null;
      源.并行母组 = null;
      const 子列 = [...同层(编号), ...目标组];
      for (const n of 目标组) {
        n.上一层 = 编号;
        位置信息.set(n.node_id, { 独立摆放: null });
      }
      重排(子列);
      重排(根序);
      位置信息.set(编号, { 继承根位置: 首.node_id, 卡片偏移: null });
    }
  } else {
    const 同层卡 = 落.同层目标 ? 取(落.同层目标) : null;
    const 目标母 = 同层卡 ? 同层卡.上一层 : 落.上一层 ?? null;
    const 原归属 = 主母(按号.get(原上线))?.node_id ?? null;
    const 目标原归属 = 目标母 ? 主母(取(目标母)).node_id : null;
    if (同层卡 === 源 || (!同层卡 && 目标母 === 编号)) 无效落点();
    if (落.拆成独立 || 原归属 !== 目标原归属) 放下原组();
    // 退出母组后再找目标那一层的归属。旧代表可能就是被拖的节点。
    const 上 = 目标母 ? 主母(取(同层卡 ? 同层卡.上一层 : 目标母)).node_id : null;
    let 序 = 落.序;
    if (同层卡) {
      const 组 = 同组(同层卡);
      const 参照 = 组.includes(源) ? 同层卡 : 落.同层侧 === '后' ? 组.at(-1) : 组[0];
      if (参照.上一层 !== 上) 无效落点();
      序 = 同层(上).filter(n => n !== 源).indexOf(参照) + (落.同层侧 === '后' ? 1 : 0);
    }
    if (落.拆成独立) {
      源.并行母组 = null;
      位置信息.set(编号, { 卡片偏移: null });
    }
    if (上 !== 原上线 || 序 != null) 挪入(上, 序);
    if (上 && 原上线 == null) 位置信息.set(编号, { 独立摆放: null });
  }

  const 随行 = new Set([编号]);
  if (落.拆成独立 || 落.断开前置) {
    const 子层 = new Map();
    for (const n of 节点们) {
      if (!子层.has(n.上一层)) 子层.set(n.上一层, []);
      子层.get(n.上一层).push(n.node_id);
    }
    for (const id of 随行) for (const 子 of 子层.get(id) ?? []) 随行.add(子);
  }
  const 新结构 = new Map(结构线().map(l => [边键(l), l]));
  const 线们 = new Map();
  for (const l of 原图.连线们) {
    const key = 边键(l);
    if (落.拆成独立 && 随行.has(l.从) !== 随行.has(l.到)) continue;
    if (落.断开前置 && 原上线 == null && 源.上一层 && l.从 === 编号 && !随行.has(l.到)) continue;
    if (!原结构线.has(key) || 新结构.has(key)) 线们.set(key, l);
  }
  for (const [key, l] of 新结构) if (!原结构线.has(key) || 补线.has(key)) 线们.set(key, l);
  const 连线们 = [...线们.values()];
  const 原边 = new Set(原图.连线们.map(边键));
  const 加线 = 连线们.filter(l => !原边.has(边键(l)));
  const 删线 = 原图.连线们.filter(l => !线们.has(边键(l)));
  // 同时检查可见连线和结构父子关系，旧图即使缺了部分线也不能把自己放到后代下。
  const 下游 = new Map();
  for (const { 从, 到 } of [...连线们, ...新结构.values()]) {
    if (!下游.has(从)) 下游.set(从, new Set());
    下游.get(从).add(到);
  }
  const 新边 = new Map(加线.map(l => [边键(l), l]));
  for (const [key, 边] of 新结构) if (!原结构线.has(key)) 新边.set(key, 边);
  for (const { 从, 到 } of 新边.values()) {
    const 可到 = new Set([到]);
    for (const id of 可到) {
      if (id === 从) throw new Error('连线不能接成一个圈');
      for (const 子 of 下游.get(id) ?? []) 可到.add(子);
    }
  }
  const 之后 = 图纸关系(节点们, 连线们);
  return { 节点们, 连线们, 落点: 落, 加线, 删线, 位置信息, 拖放验证: { 之前, 之后 } };
}

/** 图上的每条真实边独立编辑。旧的单父字段只提供归属和排序。 */
function 计算直连拖放(原图, 编号, 意图) {
  const 节点们 = 原图.节点们.map(n => ({ ...n }));
  const 按号 = new Map(节点们.map(n => [n.node_id, n]));
  const 源 = 按号.get(编号) ?? 无效落点();
  const 原边 = new Map(原图.连线们.map(l => [边键(l), l]));
  const 新边 = new Map(原边);
  const { 上游, 下游 } = 图纸邻接(原图.连线们);
  const 位置信息 = new Map();
  let 落 = { ...意图 };
  const 验号 = id => { if (!按号.has(id) || id === 编号) 无效落点(); };
  const 加 = (从, 到) => { const 线 = { 从, 到 }; 新边.set(边键(线), 线); };
  const 换 = (方向, 往来) => {
    if (!Array.isArray(往来)) 无效落点();
    const 所选 = new Set(往来);
    for (const id of 所选) 验号(id);
    for (const id of (方向 === '上游' ? 上游 : 下游).get(编号) ?? []) if (!所选.has(id)) {
      新边.delete(边键(方向 === '上游' ? { 从: id, 到: 编号 } : { 从: 编号, 到: id }));
    }
    for (const id of 所选) if (方向 === '上游') 加(id, 编号); else 加(编号, id);
  };
  if (意图.编辑) {
    if (!['上游', '下游'].includes(意图.编辑)) 无效落点();
    换(意图.编辑, 意图.节点们);
  } else if (意图.拆成独立) {
    const 分支 = 图纸独占后续(原图.连线们, 编号);
    for (const [key, { 从, 到 }] of 新边) if (分支.has(从) !== 分支.has(到)) 新边.delete(key);
    位置信息.set(编号, { 卡片偏移: null });
  } else {
    const { 目标, 方向 } = 意图;
    验号(目标);
    const 卡 = 按号.get(目标);
    if (方向 === '下游' || 方向 === '共同下游') {
      const 母们 = 方向 === '共同下游' ? [...(上游.get(目标) ?? [])] : [目标];
      if (方向 === '共同下游' && 母们.length < 2) 无效落点();
      换('上游', 母们);
      落 = { ...落, 上一层: 母们.includes(源.上一层) ? 源.上一层 : 母们[0] };
    } else if (方向 === '上游') {
      加(编号, 目标);
      落 = { ...落, 插在前面: 目标, 原母: 卡.上一层 };
      if (!卡.上一层 && !源.上一层 && !上游.has(目标)) 位置信息.set(编号, { 继承根位置: 目标, 卡片偏移: null });
    } else if (方向 === '并排前' || 方向 === '并排后') {
      const 层 = 图纸层级([...按号.keys()], 原图.连线们);
      const 目标图 = 同图范围(原图.连线们, 目标);
      const 同树 = 目标图.has(编号);
      const 同层 = 同树 && 层.get(编号) === 层.get(目标);
      if (!同层) 换('上游', [...(上游.get(目标) ?? [])]);
      if (!同树 && !上游.has(编号) && !上游.has(目标)) {
        落 = { ...落, 根旁: 方向 === '并排前' ? '前' : '后' };
      } else {
        const 其余 = 节点们.filter(n => n !== 源 && 目标图.has(n.node_id) && 层.get(n.node_id) === 层.get(目标)).sort(拖放先后);
        其余.splice(其余.indexOf(卡) + Number(方向 === '并排后'), 0, 源);
        其余.forEach((n, i) => { n.序 = i; });
        落 = { ...落, 同层目标: 目标, 同层侧: 方向 === '并排前' ? '前' : '后' };
      }
    } else 无效落点();
  }
  const 连线们 = [...新边.values()];
  const 加线 = 连线们.filter(l => !原边.has(边键(l)));
  const 删线 = 原图.连线们.filter(l => !新边.has(边键(l)));
  图纸层级([...按号.keys()], 连线们);
  const 当前上游 = 图纸邻接(连线们).上游;
  const 变动组 = new Set(), 变动子 = new Set();
  for (const { 从, 到 } of [...加线, ...删线]) {
    for (const id of [从, 到]) if (按号.get(id)?.并行母组) 变动组.add(按号.get(id).并行母组);
    变动子.add(到);
  }
  for (const n of 节点们) {
    if (变动组.has(n.并行母组)) n.并行母组 = null;
    if (!变动子.has(n.node_id)) continue;
    const 母们 = 当前上游.get(n.node_id) ?? new Set();
    if (母们.has(n.上一层)) continue;
    const 原母 = n.上一层;
    n.上一层 = [...母们].sort()[0] ?? null;
    if (n.上一层 && 原母 == null) 位置信息.set(n.node_id, { 独立摆放: null, 卡片偏移: null });
    if (n.上一层 !== 原母 && !(n === 源 && 落.同层目标)) {
      n.序 = Math.max(-1, ...节点们.filter(x => x !== n && x.上一层 === n.上一层).map(x => x.序)) + 1;
    }
  }
  const 之前 = 图纸关系(原图.节点们, 原图.连线们), 之后 = 图纸关系(节点们, 连线们);
  const 拖放验证 = { 之前, 之后 };
  // 跨母节点换序时，母子关系与各母自己的子卡顺序可能完全相同。
  if (落.同层目标 && 之前 === 之后) {
    const 原序 = 图纸层序(原图.节点们, 原图.连线们), 新序 = 图纸层序(节点们, 连线们);
    if (原序 !== 新序) 拖放验证.层序 = { 之前: 原序, 之后: 新序 };
  }
  return { 节点们, 连线们, 落点: 落, 加线, 删线, 位置信息, 拖放验证 };
}

// 布局锚点与拓扑分开处理，两端使用同样的校验和旧位置继承规则。
export function 拖放位置(计划, 原节点们, 根位置们 = []) {
  const 按号 = new Map(计划.节点们.map(n => [n.node_id, n]));
  const 原按号 = new Map(原节点们.map(n => [n.node_id ?? n.编号 ?? n.键, n]));
  const 结果 = new Map();
  for (const [号, { 继承根位置, ...位置 }] of 计划.位置信息) {
    结果.set(号, 继承根位置 ? { ...位置, 独立摆放: 原按号.get(继承根位置)?.独立摆放 ?? null } : 位置);
  }
  const 保存过 = new Set();
  if (!Array.isArray(根位置们)) throw new Error('图纸位置无效');
  for (const { 编号, x, y } of 根位置们) {
    if (!按号.has(编号) || 按号.get(编号).上一层 != null || 保存过.has(编号)
      || ![x, y].every(n => Number.isSafeInteger(n) && Math.abs(n) <= 10_000_000)) throw new Error('图纸位置无效');
    保存过.add(编号);
    结果.set(编号, { ...结果.get(编号), 独立摆放: { x, y } });
  }
  return 结果;
}

export function 核对图纸拖放(计划, 已显示) {
  const { 之前, 之后, 层序 } = 计划.拖放验证;
  if (之前 !== 已显示?.之前 || 之后 !== 已显示?.之后
      || (已显示.层序 && (层序?.之前 !== 已显示.层序.之前 || 层序?.之后 !== 已显示.层序.之后))) {
    throw new Error('图纸结构已变化，请重试');
  }
}
