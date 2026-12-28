// 首页左列为最近项目，右列为收藏项目。已打开的空项目沿用原来的项目与模板入口。
import { 译, 地区 } from '../../../viewer/界面语言.js';
import { 画廊字标 } from '../../../viewer/产品字标.mjs';
import { 排台树, 台树规格, 并行排位, 类型字 } from './台树.js';

/** 自带示例模板的名字和简介：只在显示时翻译；模板名也是读写用的标识，数据照旧。用户自己写的字原样返回。 */
export const 示例模板字 = 文 => 文 === '3D 游戏开发（示例）' ? 译('3D 游戏开发（示例）')
  : 文 === '个人网站开发（示例）' ? 译('个人网站开发（示例）')
  : 文 === '想做一个 3D 小游戏：先把玩法做成立，再定美术风格、做模型' ? 译('想做一个 3D 小游戏：先把玩法做成立，再定美术风格、做模型') : 文;

/** 几何（24 格的图纸上）：每组最多几张（星标不限，最近、模板 4 张）；展开填满可用高度。卡 216×44、一行 52；组头一行 24、组间 24；「还有 N 个」一行 28；上下留 24（布局甲：贴左边的一条，从顶上排下来）。灰树节点 156×36、一行 46、一列 184，离卡 48。 */
export const 首页尺寸 = Object.freeze({ 每组: Object.freeze([Infinity, 4, 4]), 展开: 9, 卡宽: 216, 卡高: 44, 行: 52, 头: 24, 组间: 24, 更多: 28, 留: 24, 灰宽: 156, 灰高: 36, 灰行: 46, 灰列: 184, 离卡: 48, 拐: 24 });

/**
 * 每组摆几张（11-23 用户：「按窗口高度自动算」「每一类最多3个」）：`数们` 是每组有几张，`高` 是这块的高度。轮着一组一组加一张，加到放不下或到 3 张为止；
 * 有的组没摆全，最后要多一行「还有 N 个」，这一行也算进高度。空的组不占地方。回每组摆几张。
 */
export function 首页分配(数们, 高, 尺 = 首页尺寸) {
  const 顶 = i => Array.isArray(尺.每组) ? 尺.每组[i] ?? Infinity : 尺.每组;
  // 不限张数的组（星标）不看高度，全摆；别的组在剩下的高度里轮着分。
  const 摆 = 数们.map((数, i) => 顶(i) === Infinity ? 数 : 0);
  const 有 = 数们.map(数 => 数 > 0);
  const 组数 = 有.filter(Boolean).length;
  if (!组数) return 摆;
  const 可用 = 高 - 2 * 尺.留;
  const 量 = 们 => 们.reduce((h, n, i) => !有[i] ? h : h + 尺.头 + (n ? n * 尺.行 - (尺.行 - 尺.卡高) : 0) + (n < 数们[i] ? 尺.更多 : 0), 0) + (组数 - 1) * 尺.组间;
  for (let 动了 = true; 动了;) {
    动了 = false;
    for (let i = 0; i < 数们.length; i++) {
      if (摆[i] >= Math.min(数们[i], 顶(i))) continue;
      const 试 = 摆.slice(); 试[i]++;
      if (量(试) <= 可用) { 摆[i]++; 动了 = true; }
    }
  }
  // 再挤也每组至少一张，不然那一组只剩一行字。
  return 摆.map((n, i) => 有[i] ? Math.max(n, 1) : 0);
}

/**
 * 三组：星标、最近（没加星的蓝图）、模板。正在看的这张（空白蓝图的文件夹）不列。
 * 模板那一组（11-24 用户：「模板的部分增加一个新建模板，然后每个模板右边有修改，删除，星标，三个按钮」）：`有新建` 时第一行是「新建模板」；
 * `模板星们`（加了星的模板名）排在前面，别的照原来的先后。
 */
function 首页项目卡(蓝图们, 当前) {
  const 键 = String(当前 || '').replace(/\\/g, '/').replace(/\/+$/, '');
  const 列 = 蓝图们.filter(p => p && p.key !== 键).map(p => ({
    种: '蓝图', ...p, 路段: String(p.path || p.key || '').split(/[\\/]+/).filter(Boolean),
  }));
  const 按名 = new Map();
  for (const 卡 of 列) {
    if (!按名.has(卡.name)) 按名.set(卡.name, []);
    按名.get(卡.name).push(卡);
  }
  for (const 卡 of 列) {
    const 同名 = 按名.get(卡.name);
    let 段数 = 1;
    const 末尾 = (项, n) => 项.路段.slice(-n).join('/');
    while (段数 < 卡.路段.length && 同名.some(项 => 项 !== 卡 && 末尾(项, 段数) === 末尾(卡, 段数))) 段数++;
    const 位置 = 末尾(卡, 段数);
    卡.小字 = 同名.length > 1 ? 位置 || 卡.说明 : 卡.说明 || 位置;
  }
  return 列;
}

function 首页模板卡(模板们, 模板星们) {
  return 模板们.filter(t=>!t.按需准备 || 模板星们.has(t.名)).map(t => ({ 种: '模板', key: '模板:' + t.名, name: t.名, 显示名:t.显示名, 一句: t.原作 ? '@'+(t.原作.author || 译('原作者'))+' · '+t.一句 : t.改编自 ? '@'+译('我')+' · '+t.一句 : t.一句,
    updated: t.updated, 图纸方向: t.图纸方向, 节点们: t.节点们 || [], 连线们: t.连线们, starred: 模板星们.has(t.名) }))
    .sort((a, b) => Number(b.starred) - Number(a.starred));
}

/** 回首页先显示上次的目录，后台只在内容变化时替换模板和缩略图。 */
export function 创建首页模板目录() {
  const 订阅者 = new Set();
  let 们 = [], 原文 = '', 在读 = null;
  function 刷新(强制 = false) {
    if (在读 && !强制) return 在读;
    // 界面可以比宿主先更新。新版优先走模板目录，旧版仍能用同一次请求读到模板。
    const 请求 = fetch('/studio/api/platform?模板目录=1&加节点=1', { credentials: 'same-origin', cache: 'no-store' })
      .then(响应 => 响应.text()).then(文 => {
        if (在读 !== 请求) return 在读 || 们;
        if (文 === 原文) return 们;
        const 数据 = JSON.parse(文);
        if (!数据?.ok || !Array.isArray(数据.value?.模板们)) throw new Error(数据?.message || 译('读取失败'));
        原文 = 文;
        们 = 数据.value.模板们;
        for (const 通知 of 订阅者) 通知();
        return 们;
      }).finally(() => { if (在读 === 请求) 在读 = null; });
    在读 = 请求;
    return 请求;
  }
  return {
    订阅(fn) { 订阅者.add(fn); return () => 订阅者.delete(fn); },
    取: () => 们, 已读取: () => !!原文, 刷新,
    清空() { 在读 = null; 原文 = ''; 们 = []; 订阅者.clear(); },
  };
}

export function 首页分组(蓝图们 = [], 模板们 = [], 当前 = '', { 模板星们 = new Set(), 有新建 = false } = {}) {
  const 列 = 首页项目卡(蓝图们, 当前);
  return [
    { 键: '星标', 名: 译('星标'), 卡们: 列.filter(p => p.starred) },
    { 键: '最近', 名: 译('最近'), 卡们: 列.filter(p => !p.starred) },
    { 键: '模板', 名: 译('模板'), 卡们: [...(有新建 ? [{ 种: '新建', key: '模板:＋', name: 译('新建模板'), 一句: 译('打开一张空白页，自己搭') }] : []),
      ...首页模板卡(模板们, 模板星们)] },
  ];
}

const 首页类型字 = { ...类型字, 普通: '常规', 专家: '自定义节点' };
/** 灰树节点下面那行小字：自定义节点写它那一类的名字，其余写类型（11-30 起不再写「专家」）。 */
export const 节点小字 = 节 => 节.类型 === '专家' && 节.大师 ? 节.大师 : 首页类型字[节.类型] || 节.类型 || '';

function 灰树关系(节点们, 连线们) {
  // 首页卡临时作为共同的根。沿用图纸的并行排位，共享的子树只排一遍，缩略图不为加号留空。
  const 号 = new Map(节点们.map((节, i) => [节.键, `灰${i}`]));
  const 入线 = new Map();
  for (const { 从, 到 } of 连线们 || []) {
    if (!号.has(从) || !号.has(到)) continue;
    if (!入线.has(到)) 入线.set(到, []);
    入线.get(到).push(从);
  }
  const 卡号 = '首页卡';
  const 全 = [{ node_id: 卡号, 灰: true }, ...节点们.map((节, 序) => ({
    node_id: 号.get(节.键),
    上一层: 号.get(!连线们 || 入线.get(节.键)?.includes(节.接在) ? 节.接在 : 入线.get(节.键)?.[0]) ?? 卡号,
    并行母组: 节.并行母组, 序, 灰: true,
  }))];
  return { 号, 卡号, 全 };
}

/**
 * 从卡往右横着排一棵树：卡就是根（不画），`节点们` 是 [{ 键, 名字, 类型, 大师?, 接在, 并行母组? }]（接在空＝最上面一排）。
 * 下一层往右一列；叶子从上往下排，父节点对着它孩子的中间。`卡`：卡在这块里的 { x, y, w, h }；`高`：这块的高度，树整体挪进上下边以内。
 * 回 { 节点们: [{ 键, 名字, 小字, x, y, 层 }], 线们: [{ d, 长, 层 }] }。
 */
export function 灰树排(节点们 = [], 卡, 高, 尺 = 首页尺寸, 连线们, 竖 = false) {
  if (!节点们.length) return { 节点们: [], 线们: [] };
  const { 号, 卡号, 全 } = 灰树关系(节点们, 连线们);
  const { pos, 组们 } = 排台树(全, { 宽: () => 尺.灰宽, 高: () => 尺.灰高 }, {
    ...台树规格, 方向: '横', 顶: 0, 左: 0, 行缝: 尺.灰行 - 尺.灰高, 横层距: 尺.灰列 - 尺.灰宽, 加号边: 0, 加号缝: 0,
  });
  const { 组员 } = 并行排位(全);
  const 层们 = new Map([...new Set(Object.values(pos).map(p => p.x))].sort((a, b) => a - b).map((x, i) => [x, i]));
  const 卡中 = 卡.y + 卡.h / 2, 卡右 = 卡.x + 卡.w;
  const 底 = Math.max(...Object.values(pos).map(p => p.y)) + 尺.灰高;
  const 顶 = Math.max(8, Math.min(高 - 8 - 底, 卡中 - pos[卡号].y - 尺.灰高 / 2));
  const 位 = new Map(), 出 = [], 线 = [];
  for (const 节 of 节点们) {
    const id = 号.get(节.键), p = pos[id];
    if (!p) continue;
    const 层 = 层们.get(p.x), x = 卡右 + 尺.离卡 + (层 - 1) * 尺.灰列, y = 顶 + p.y;
    位.set(id, { x, y: y + 尺.灰高 / 2, 层 });
    出.push({ 键: 节.键, 名字: 节.名字, 小字: 节点小字(节), x, y, 层 });
  }
  const 画 = (x, y, 拐, 到, 层) => 线.push({
    d: 竖 ? `M${y} ${x}V${拐}H${到.y}V${到.x}` : `M${x} ${y}H${拐}V${到.y}H${到.x}`,
    拐, 长: Math.round(到.x - x + Math.abs(到.y - y)), 层,
  });
  for (const { 上一层, 们 } of 组们) {
    if (上一层 == null) continue;
    if (连线们 && 上一层 !== 卡号) continue;
    const 子们 = 们.map(id => 位.get(id)), { 层, x } = 子们[0];
    const 母们 = 上一层 === 卡号 ? [] : 组员(上一层).map(id => 位.get(id));
    const 右 = 母们.length ? 母们[0].x + 尺.灰宽 : 卡右;
    const 中 = 母们.length ? (母们[0].y + 母们.at(-1).y) / 2 : 卡中;
    // 并行母卡先汇合，再共用一条线分向子卡。
    if (母们.length > 1) {
      const 汇 = 右 + Math.round((x - 右) / 3);
      for (const 母 of 母们) 画(右, 母.y, 汇, { x: 汇, y: 中 }, 层);
      for (const 子 of 子们) 画(汇, 中, x - (汇 - 右), 子, 层);
    } else {
      for (const 子 of 子们) 画(右, 中, 右 + 尺.拐, 子, 层);
    }
  }
  for (const { 从, 到 } of 连线们 || []) {
    const 源 = 位.get(号.get(从)), 目标 = 位.get(号.get(到));
    if (!源 || !目标) continue;
    const 右 = 源.x + 尺.灰宽;
    if (目标.x > 源.x) 画(右, 源.y, Math.round((右 + 目标.x) / 2), 目标, 目标.层 + 1);
    else {
      const 目标右 = 目标.x + 尺.灰宽;
      画(右, 源.y, 右 + Math.max(8, 尺.拐 - 2), { ...目标, x: 目标右 }, 目标.层 + 1);
    }
  }
  return { 节点们: 出, 线们: 线 };
}

/** 模板的星标记在这台电脑上（和大师页的星一样放 localStorage）。 */
const 模板星键 = 'blueprint.templateStars';
function 读模板星() {
  const 旧 = 首页快照.取().模板星;
  if (旧) return new Set(旧);
  try {
    const 们 = JSON.parse(localStorage.getItem(模板星键) || '[]');
    return new Set(Array.isArray(们) ? 们.map(String) : []);
  } catch { return new Set(); }
}
const 笔图 = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true"><path d="M3 13l.6-2.6L10.8 3.2l2 2-7.2 7.2zM9.6 4.4l2 2"/></svg>';
const 删图 = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"/></svg>';

const 量块 = (el, 底) => { const a = el.getBoundingClientRect(), b = 底.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }; };

export const 首页图纸规格 = Object.freeze({ 灰宽: 40, 灰高: 16, 灰行: 22, 灰列: 64, 离卡: 0, 拐: 12, 边距: 2 });

/** 首页单独制图。除去图名和留白，276×166 的纸上给结构留 236×112。
 * 沿用画布的树轮廓排布，先收同层间距和末端刻度，极密的图才压缩放不下的轴。 */
export function 首页线稿排(节点们, 连线们, 方向 = '横') {
  if (!节点们.length) return null;
  const { 号, 卡号, 全 } = 灰树关系(节点们, 连线们);
  const { 代表, 组员 } = 并行排位(全);
  const 竖 = 方向 === '竖';
  const 有下游 = new Set(连线们 ? 连线们.filter(线 => 号.has(线.到)).map(线 => 号.get(线.从)) : 全.map(节 => 代表(节.上一层)));
  const 块们 = 全.slice(1).map((节, i) => {
    const 根 = 节.上一层 === 卡号;
    const 末端 = !根 && !有下游.has(连线们 ? 节.node_id : 代表(节.node_id));
    return { 键: 节点们[i].键, id: 节.node_id, 末端, 宽: 根 ? 21 : 末端 ? 13 : 18, 高: 根 ? 8 : 末端 ? 4 : 7 };
  });
  const 按号 = new Map(块们.map(块 => [块.id, 块]));
  const 容量 = 竖 ? 236 : 112;
  // 排台树会对位置取整，用十分之一格排版，避免同列节点和折线错位。
  function 摆(松紧) {
    const 厚 = new Map([[卡号, 0]]);
    for (const 块 of 块们) {
      if (块.末端) {
        if (竖) 块.宽 = 4 + 9 * 松紧;
        else 块.高 = 1.6 + 2.4 * 松紧;
      }
      厚.set(块.id, 竖 ? 块.宽 : 块.高);
    }
    const { pos } = 排台树(全, { 宽: () => 100, 高: 节 => 厚.get(节.node_id) * 10 }, {
      ...台树规格, 方向: '横', 顶: 0, 左: 0, 行缝: 11 + 74 * 松紧, 横层距: 100, 加号边: 0, 加号缝: 0,
    });
    let 起 = Infinity, 止 = -Infinity, 深 = 0;
    for (const 块 of 块们) {
      const 位 = pos[块.id];
      if (!位) return null;
      块.层 = 位.x / 200;
      深 = Math.max(深, 块.层);
      块.中 = 位.y / 10 + 厚.get(块.id) / 2;
      起 = Math.min(起, 位.y / 10);
      止 = Math.max(止, 位.y / 10 + 厚.get(块.id));
    }
    return { 中: (起 + 止) / 2, 长: 止 - 起, 深 };
  }
  let 界 = 摆(1);
  if (!界) return null;
  if (界.长 > 容量) 界 = 摆(Math.max(0, (容量 / 界.长 - .36) / .64));
  // 单根独占第一层，压密下游时仍保留根的尺寸和第一段出线。
  const 单根 = 块们.filter(块 => 块.层 === 1).length === 1;
  const 最小层距 = 竖 ? 12 : 26;
  const 跨度 = Math.min((竖 ? 25 : 40) * (界.深 - 1), 竖 ? 100 : 212);
  const 首距 = Math.max(最小层距, 跨度 / Math.max(1, 界.深 - 1));
  const 间距 = 界.深 > 2 ? (跨度 - 首距) / (界.深 - 2) : 首距;
  const 交比 = Math.min(1, 容量 / 界.长);
  const 深比 = Math.min(1, 间距 / 最小层距);
  const 齐 = n => Math.round(n * 100) / 100;
  for (const 块 of 块们) {
    const 根 = 块.层 === 1;
    const 深 = 根 ? -跨度 / 2 : 跨度 / 2 - (界.深 - 块.层) * 间距;
    const 边界 = (容量 - (竖 ? 块.宽 : 块.高)) / 2;
    const 交 = 根 && 单根 ? Math.max(-边界, Math.min(边界, (块.中 - 界.中) * 交比)) : (块.中 - 界.中) * 交比;
    const 横缩 = 根 && 单根 ? 1 : 交比, 纵缩 = 根 ? 1 : 深比;
    块.宽 = 齐(块.宽 * (竖 ? 横缩 : 纵缩));
    块.高 = 齐(块.高 * (竖 ? 纵缩 : 横缩));
    块.x = 齐(138 + (竖 ? 交 : 深) - 块.宽 / 2);
    块.y = 齐(61 + (竖 ? 深 : 交) - 块.高 / 2);
  }
  const 线们 = [];
  function 接(从, 到) {
    if (!从 || !到) return;
    const a = 竖 ? 从.y + 从.高 / 2 : 从.x + 从.宽 / 2, b = 竖 ? 到.y + 到.高 / 2 : 到.x + 到.宽 / 2;
    const 始 = 齐(竖 ? 从.x + 从.宽 / 2 : 从.y + 从.高 / 2), 终 = 齐(竖 ? 到.x + 到.宽 / 2 : 到.y + 到.高 / 2);
    const 前进 = 到.层 > 从.层;
    const 起 = 齐(a + (竖 ? 从.高 : 从.宽) / 2), 止 = 齐(b + (前进 ? -1 : 1) * (竖 ? 到.高 : 到.宽) / 2);
    const 拐 = 齐(前进 ? (a + b) / 2 : 起 + Math.min(8, 间距 / 3));
    线们.push({ 主: 从.层 === 1, d: 竖 ? `M${始} ${起}V${拐}H${终}V${止}` : `M${起} ${始}H${拐}V${终}H${止}` });
  }
  if (连线们) {
    for (const { 从, 到 } of 连线们) 接(按号.get(号.get(从)), 按号.get(号.get(到)));
  } else {
    for (const 节 of 全.slice(1)) {
      if (节.上一层 === 卡号) continue;
      for (const 母 of 组员(节.上一层)) 接(按号.get(母), 按号.get(节.node_id));
    }
  }
  return { 方向, 左: 0, 顶: 0, 宽: 276, 高: 122, 节点们: 块们, 线们, 线稿: true };
}

// 本机快照只供首页绘制。项目和模板仍从正式目录打开，不把节点正文、会话或配置写进去。
function 首页快照项({ key, name, 排, starred, starredAt }) {
  return { key, name, starred, starredAt, 图: 排 && {
    方向: 排.方向, 框: [排.左, 排.顶, 排.宽, 排.高],
    块: 排.节点们.map(节 => 排.线稿 ? [节.x, 节.y, 节.层, 节.宽, 节.高, Number(节.末端)] : [节.x, 节.y, 节.层]),
    主线: 排.线稿 ? 排.线们.filter(线 => 线.主).map(线 => 线.d).join(' ') : undefined,
    线: 排.线们.filter(线 => !线.主).map(线 => 线.d).join(' '),
  } };
}

const 首页每区首屏 = 4;
function 还原首页列(列) {
  if (!Array.isArray(列) || 列.length > 2 * 首页每区首屏) return [];
  return 列.flatMap(项 => {
    if (typeof 项?.key !== 'string' || typeof 项.name !== 'string') return [];
    const { key, name, 图 } = 项, starred = 项.starred === true, starredAt = Number.isFinite(项.starredAt) ? 项.starredAt : 0;
    if (图 === null) return [{ key, name, starred, starredAt, 排: null }];
    // 升级后首帧也能用旧的三元组，后台取到项目时再换成线稿。
    const 线稿 = 图?.主线 !== undefined;
    const 是路径 = d => typeof d === 'string' && /^[MHV0-9. -]*$/.test(d);
    if (!Array.isArray(图?.框) || 图.框.length !== 4 || !图.框.every(Number.isFinite) ||
        !Array.isArray(图.块) || !图.块.every(块 => Array.isArray(块) && 块.length === (线稿 ? 6 : 3) && 块.every(Number.isFinite)) ||
        !是路径(图.线) || (线稿 && !是路径(图.主线))) return [];
    const [左, 顶, 宽, 高] = 图.框;
    const 线们 = [{ d: 图.主线, 主: true }, { d: 图.线 }].filter(线 => 线.d);
    return [{ key, name, starred, starredAt, 排: { 方向: 图.方向 === '竖' ? '竖' : '横', 左, 顶, 宽, 高, 线们, 线稿,
      节点们: 图.块.map(([x, y, 层, 宽, 高, 末端], 键) => ({ 键, x, y, 层, 宽, 高, 末端: !!末端 })) } }];
  });
}

export function 创建首页快照() {
  const 键 = 'blueprint.homePreview.v1', 上限 = 512 * 1024;
  let 当前, 上次 = '', 待写 = false;
  function 取() {
    if (当前) return 当前;
    当前 = { 项目: [], 模板: [], 打开时间: new Map(), 隐藏: { 项目: new Map(), 模板: new Set() } };
    try {
      const 文 = globalThis.window?.blueprintDesktop?.readHomePreview?.() ?? localStorage.getItem(键);
      if (!文 || 文.length > 上限) return 当前;
      const 值 = JSON.parse(文);
      if (值?.版本 === 1) {
        for (const 栏 of ['项目', '模板']) {
          当前[栏] = 还原首页列(值[栏]);
          const 键们 = 值.隐藏?.[栏];
          if (!Array.isArray(键们)) continue;
          for (const 键 of 键们) {
            if (typeof 键 !== 'string') continue;
            if (栏 === '模板') 当前.隐藏.模板.add(键);
            else {
              // 旧版只记项目路径，视为在最近列隐藏，不能盖住此后加的星。
              const 时间 = 值.隐藏.收藏?.[键];
              当前.隐藏.项目.set(键, Number.isFinite(时间) ? 时间 : null);
            }
          }
        }
        if (Array.isArray(值.模板星)) 当前.模板星 = 值.模板星.filter(名 => typeof 名 === 'string');
        if (Array.isArray(值.打开时间)) 当前.打开时间 = new Map(值.打开时间.filter(项 =>
          Array.isArray(项) && typeof 项[0] === 'string' && Number.isFinite(项[1])));
        上次 = 文;
      }
    } catch { /* 本机数据不可用时照常读目录。 */ }
    return 当前;
  }
  async function 写入() {
    待写 = false;
    try {
      const 隐藏 = { 项目: [...当前.隐藏.项目.keys()], 模板: [...当前.隐藏.模板],
        收藏: Object.fromEntries([...当前.隐藏.项目].filter(([, 时间]) => 时间 !== null)) };
      const 文 = JSON.stringify({ 版本: 1, 隐藏, 模板星: 当前.模板星, 打开时间: [...当前.打开时间],
        项目: 当前.项目.map(首页快照项), 模板: 当前.模板.map(首页快照项) });
      if (文 === 上次 || 文.length > 上限 || new TextEncoder().encode(文).length > 上限) return;
      const 桌面 = globalThis.window?.blueprintDesktop;
      if (桌面?.writeHomePreview) {
        上次 = 文;
        if (!await 桌面.writeHomePreview(文) && 上次 === 文) 上次 = '';
      } else {
        localStorage.setItem(键, 文);
        上次 = 文;
      }
    } catch { /* 存储被禁用或空间不足时仍可使用内存中的图。 */ }
  }
  function 排队写入() {
    if (!待写) { 待写 = true; queueMicrotask(写入); }
  }
  function 记(栏, 列) {
    const 旧 = 取()[栏];
    if (列.length === 旧.length && 列.every(({ key, name, 排, starred, starredAt }, i) =>
      !!starred === 旧[i].starred && starredAt === 旧[i].starredAt &&
      key === 旧[i].key && name === 旧[i].name && 排 === 旧[i].排)) return;
    当前[栏] = 列.map(({ key, name, 排, starred, starredAt }) => ({ key, name, 排, starred: !!starred, starredAt }));
    排队写入();
  }
  function 记隐藏(栏, 键们) {
    取().隐藏[栏] = 键们;
    排队写入();
  }
  function 记打开(名) {
    const 时间 = 取().打开时间;
    时间.delete(名);
    时间.set(名, Date.now());
    if (时间.size > 64) 时间.delete(时间.keys().next().value);
    排队写入();
  }
  function 记模板星(星们) {
    const 旧 = 取().模板星;
    if (旧?.length === 星们.size && 旧.every(名 => 星们.has(名))) return;
    当前.模板星 = [...星们];
    排队写入();
  }
  return { 取, 记, 记隐藏, 记打开, 记模板星 };
}
const 首页快照 = 创建首页快照();

// 隐藏只针对当时所在的列和那一次收藏。重新加星后，旧的隐藏记录自动失效。
const 首页收藏时间 = 项 => 项.starred ? 项.starredAt || 0 : null;
function use首页隐藏(蓝图们) {
  const [记录, set记录] = React.useState(() => 首页快照.取().隐藏.项目);
  const 已隐藏 = React.useMemo(() => {
    if (!记录.size) return 记录;
    const 新 = new Map(记录);
    for (const 项 of 蓝图们) {
      if (项 && 新.has(项.key) && 新.get(项.key) !== 首页收藏时间(项)) 新.delete(项.key);
    }
    return 新.size === 记录.size ? 记录 : 新;
  }, [记录, 蓝图们]);
  function 保存(新) {
    首页快照.记隐藏('项目', 新);
    set记录(新);
  }
  React.useEffect(() => { if (已隐藏 !== 记录) 保存(已隐藏); }, [已隐藏, 记录]);
  return {
    已隐藏,
    隐藏: 项 => 保存(new Map(已隐藏).set(项.key, 首页收藏时间(项))),
    恢复: 键 => { const 新 = new Map(已隐藏); 新.delete(键); 保存(新); },
  };
}

export const 首页每区上限 = 10;
function 首页两组(列, 已隐藏) {
  const 星标 = [], 近期 = [], 已选 = new Set();
  for (const 卡 of 列) {
    if (!卡?.key || 已隐藏.has(卡.key) || 已选.has(卡.key)) continue;
    if (卡.starred) 星标.push(卡);
    else if (近期.length < 首页每区上限) 近期.push(卡);
    已选.add(卡.key);
  }
  // 先按加星时间排序再截取，旧收藏无时间时保留名册顺序。
  星标.sort((a, b) => (b.starredAt || 0) - (a.starredAt || 0));
  const 卡们 = 首页项目卡([...星标.slice(0, 首页每区上限), ...近期], '');
  const 收藏 = 卡们.filter(卡 => 卡.starred), 最近 = 卡们.filter(卡 => !卡.starred);
  const 组 = { 收藏, 最近, 首屏: [...收藏.slice(0, 首页每区首屏), ...最近.slice(0, 首页每区首屏)] };
  for (const [键, 时间] of 已隐藏) 组[时间 === null ? '恢复最近' : '恢复收藏'] = 键;
  return 组;
}

// 刻度贴着卡片外侧，不占用列表宽度。滚动时只移动刻度，不重绘项目树。
function 监听首页刻度(区, 刻度) {
  let 行程 = 0, 范围 = 0;
  const 定位 = () => {
    if (!范围) return;
    const 进度 = Math.max(0, Math.min(1, 区.scrollTop / 范围));
    刻度.style.transform = 'translateY(' + Math.round(行程 * 进度) + 'px)';
  };
  const 量 = () => {
    const 高 = 区.clientHeight, 总高 = 区.scrollHeight;
    const 样式 = getComputedStyle(区);
    const 可用 = 高 - parseFloat(样式.paddingTop) - parseFloat(样式.paddingBottom);
    const 卡们 = 区.querySelectorAll('.bpc-home-sheet-item');
    const 首 = 卡们[0], 末 = 卡们[卡们.length - 1];
    // 只有底部的项目库入口在屏外时，不暗示还有下一张项目卡。
    const 有余项 = 首 && 末 && 末.offsetTop + 末.offsetHeight - 首.offsetTop > 可用 + 1;
    范围 = 可用 > 0 && 有余项 && 总高 > 高 ? 总高 - 高 : 0;
    刻度.hidden = !范围;
    if (!范围) return;
    const 长 = Math.min(可用, Math.max(24, Math.round(可用 * 高 / 总高)));
    行程 = 可用 - 长;
    刻度.style.height = 长 + 'px';
    定位();
  };
  量();
  const 观察 = typeof ResizeObserver === 'function' ? new ResizeObserver(量) : null;
  观察?.observe(区);
  区.addEventListener('scroll', 定位, { passive: true });
  return () => { 观察?.disconnect(); 区.removeEventListener('scroll', 定位); };
}

// 先留出完整滚动高度。只为首屏与滚到的下一批卡片读树、排版。
function 首页项目列({ 收藏, 卡们, 撤销, 空提示, 打开, 禁用, 画卡, hidden, 提示 }) {
  const [数量, set数量] = React.useState(首页每区首屏);
  const 列表 = React.useRef(null), 刻度 = React.useRef(null);
  const 最新 = 收藏 ? 卡们[0]?.starredAt || 0 : 0;
  const 上次 = React.useRef(最新);
  React.useLayoutEffect(() => {
    if (最新 > 上次.current && 列表.current) 列表.current.scrollTop = 0;
    上次.current = 最新;
  }, [最新]);
  React.useLayoutEffect(() => {
    if (!hidden && 列表.current && 刻度.current) return 监听首页刻度(列表.current, 刻度.current);
  }, [hidden, 卡们.length]);
  const 滚动 = event => {
    const 区 = event.currentTarget;
    const 需要 = Math.min(卡们.length, 首页每区首屏 * (1 + Math.ceil(区.scrollTop / Math.max(1, 区.clientHeight))));
    if (需要 > 数量) set数量(需要);
  };
  const 跳转 = event => 打开(event.currentTarget, 收藏);
  const 区名 = 收藏 ? 译('收藏项目') : 译('最近项目');
  const 列名 = 译('项目库');
  const 入口 = 收藏 ? 译('星标') + ' · ' + 列名 : 列名;
  return h('nav', { className: 'bpc-home-sheets ' + (收藏 ? 'bpc-home-library' : 'bpc-home-local'),
    'aria-label': 区名, hidden, style: { '--home-rows': 首页每区首屏 } },
    h(首页分区标题, { 区名, 列名, 禁用, 打开: 跳转, 撤销 }),
    h('div', { ref: 列表, className: 'bpc-home-sheet-scroll', 'data-starred': 收藏 ? '' : undefined, onScroll: 滚动,
      onKeyDown: e => { if (e.key === 'Tab' && 数量 < 卡们.length) set数量(卡们.length); } },
      卡们.map((卡, i) => i < 数量 ? 画卡(卡)
        : h('div', { className: 'bpc-home-sheet-item', key: 卡.key, 'aria-hidden': true })),
      空提示 && !卡们.length ? h('p', { className: 'bpc-home-sheet-status', role: 'status' }, 空提示) : null,
      h('button', { type: 'button', className: 'bpc-home-sheet-more', disabled: 禁用, onClick: 跳转 }, 入口,
        h('svg', { 'aria-hidden': true, width: 12, height: 12, viewBox: '0 0 12 12', stroke: 'currentColor', strokeWidth: 1.25, fill: 'none' },
          h('path', { d: 'M1 6h9M6 2l4 4-4 4' })))),
    h('span', { ref: 刻度, className: 'bpc-home-scroll-tick', hidden: true, 'aria-hidden': true }),
    提示 ? h('p', { className: 'bpc-home-error', role: 'alert' }, 提示) : null);
}

/** 首页线稿与项目库共用卡片，项目库与旧快照沿用原取景。 */
export function 首页图纸结构(排, 首页预览) {
  if (!排) return null;
  if (首页预览 && 排.线稿) {
    const 路径 = 主 => {
      const d = 排.线们.filter(线 => !!线.主 === 主).map(线 => 线.d).join(' ');
      return d ? h('path', { d, 'data-trunk': 主 ? '' : undefined }) : null;
    };
    return h('svg', { className: 'bpc-home-linework', 'aria-hidden': true, viewBox: `0 0 ${排.宽} ${排.高}`, preserveAspectRatio: 'xMidYMid meet' },
      h('g', null, 路径(true), 路径(false)),
      排.节点们.map(({ 键, 层, x, y, 宽, 高, 末端 }) => h('g', { key: 键, 'data-level': 层, 'data-tip': 末端 ? '' : undefined },
        h('rect', { className: 'bpc-home-node', x, y, width: 宽, height: 高 }),
        层 === 1 ? h('rect', { className: 'bpc-home-rail', x: x - .5, y: y - .5, width: Math.min(3, 宽 / 4), height: 高 + 1 }) : null)));
  }
  const { 灰宽, 灰高 } = 首页图纸规格;
  const 宽 = 首页预览 ? Math.max(526, 排.宽 + 48) : 384, 高 = 首页预览 ? Math.max(232, 排.高 + 20) : 232;
  const 根 = 排.节点们.find(节 => 节.层 === 1);
  // 大图从第一层起笔，另一轴围绕根节点取景，两侧给完整节点留出余量。
  const 起点 = (起, 长, 视长, 根中) => 长 <= 视长 ? 起 + (长 - 视长) / 2
    : 根中 == null ? 起 : Math.max(起, Math.min(起 + 长 - 视长, 根中 - 视长 / 2));
  const 竖 = 排.方向 === '竖';
  const 左 = 起点(排.左, 排.宽, 宽, 竖 && 根 ? 根.x + 灰宽 / 2 : null);
  const 顶 = 起点(排.顶, 排.高, 高, !竖 && 根 ? 根.y + 灰高 / 2 : null);
  const viewBox = `${左} ${顶} ${宽} ${高}`;
  return h('svg', { 'aria-hidden': true, viewBox, preserveAspectRatio: 'xMidYMid meet' },
    排.线们.length ? h('path', { d: 排.线们.map(线 => 线.d).join(' ') }) : null,
    排.节点们.map(节 => h('g', { key: 节.键, 'data-level': 节.层 },
      h('rect', { className: 'bpc-home-node', x: 节.x, y: 节.y, width: 灰宽, height: 灰高 }),
      节.层 === 1 ? h('rect', { className: 'bpc-home-rail', x: 节.x, y: 节.y, width: 4, height: 灰高 }) : null)));
}

export function 首页图纸卡({ 名称, 说明, 排, 标记, 禁用, 打开, 选中, 首页预览 = false }) {
  const 结构 = React.useMemo(() => 首页图纸结构(排, 首页预览), [排, 首页预览]);
  const 状态 = 标记 === 'run' ? 译('正在运行') : 标记 === 'ask' ? 译('待你回应') : '';
  return h('button', { type: 'button', className: 'bpc-home-sheet', disabled: 禁用, onClick: 打开,
    'aria-label': 名称, 'aria-pressed': 选中, 'aria-description': [状态, 说明].filter(Boolean).join(' · ') || undefined },
    h('b', { className: 'bpc-home-sheet-name', 'data-state': 状态 ? 标记 : undefined }, 名称), 结构);
}

function 首页可隐藏图纸({ 隐藏, ...卡 }) {
  return h('div', { className: 'bpc-home-sheet-item' },
    h(首页图纸卡, { ...卡, 首页预览: true }),
    h('button', { type: 'button', className: 'bpc-home-sheet-hide', onClick: 隐藏,
      title: 译('隐藏'), 'aria-label': 译('隐藏') + ' ' + 卡.名称 },
      h('svg', { 'aria-hidden': true, width: 12, height: 12, viewBox: '0 0 12 12', stroke: 'currentColor', strokeWidth: 1.25 },
        h('path', { d: 'M2 2l8 8M10 2l-8 8' }))));
}

function 首页分区标题({ 区名, 列名, 打开, 禁用, 撤销 }) {
  return h('h2', { className: 'bpc-home-sheet-heading' },
    h('button', { type: 'button', className: 'bpc-home-expand', disabled: 禁用, onClick: 打开 },
      区名,
      h('svg', { 'aria-hidden': true, width: 12, height: 12, viewBox: '0 0 12 12', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 },
        h('path', { d: 'M4 2l4 4-4 4' }))),
    撤销 && h('button', { type: 'button', className: 'bpc-home-sheet-undo', onClick: 撤销,
      title: 译('恢复显示'), 'aria-label': 译('恢复显示') + ' · ' + 列名 },
      h('svg', { 'aria-hidden': true, width: 14, height: 14, viewBox: '0 0 16 16', stroke: 'currentColor', strokeWidth: 1.4, fill: 'none' },
        h('path', { d: 'M6 2L2 6l4 4M2 6h8a3.5 3.5 0 0 1 0 7H6' }))));
}

/** 预览只展示已生效的节点。旧图按父子关系排，显式空连线表表示已断开全部连线。 */
export function 首页项目结构(图, 有连线表) {
  const 节点们 = 图.nodes.filter(节 => !节.灰).map(节 => {
    const 原 = 节.改前 || 节;
    return { 键: 节.node_id, 名字: 原.名字, 类型: 原.类型, 大师: 原.大师, 接在: 节.上一层 || null, 并行母组: 节.并行母组 };
  });
  const 结构 = { 节点们, 图纸方向: 图.图纸方向 };
  if (!有连线表) return 结构;
  const 在 = new Set(节点们.map(节 => 节.键));
  return { ...结构, 连线们: 图.连线们.filter(({ 从, 到 }) => 在.has(从) && 在.has(到)) };
}

// 同一份项目树或模板节点沿用上次的取景，数据被替换后排版也可以一起回收。
const 首页排版缓存 = new WeakMap();
function 首页取景(图) {
  if (!图) return null;
  const 键 = 图.nodes || 图.节点们;
  const 旧 = 首页排版缓存.get(键);
  if (旧 && 旧.连线 === 图.连线们 && 旧.方向 === 图.图纸方向) return 旧.排;
  const { 节点们, 连线们 } = 图.nodes ? 首页项目结构(图, !图.无连线表) : 图;
  const 排 = 首页线稿排(节点们, 连线们, 图.图纸方向);
  首页排版缓存.set(键, { 连线: 图.连线们, 方向: 图.图纸方向, 排 });
  return 排;
}

function 最近项目取景(项目, 树) {
  return 树 ? 首页取景(树) : 首页快照.取().项目.find(项 => 项.key === 项目.key)?.排 ?? null;
}

function 首页项目图纸({ 项目, 项目源, 禁用, 打开, 隐藏 }) {
  const 树 = React.useSyncExternalStore(项目源.订阅, () => 项目源.取(项目.path));
  React.useEffect(() => {
    if (!树 && 项目.path) void 项目源.加载(项目.path).catch(() => {});
  }, [项目源, 项目.path, 项目.updated, 树]);
  const 排 = 最近项目取景(项目, 树);
  return h(首页可隐藏图纸, { 隐藏, 名称: 项目.name, 说明: 项目.小字, 标记: 项目.状态, 排, 禁用, 打开 });
}

export const 图纸缩略规格 = Object.freeze({ 灰宽: 100, 灰高: 22, 灰行: 31, 灰列: 128, 离卡: 0, 拐: 14, 边距: 8 });

/** 缩略图与详情裁到实际节点边界，去掉连接首页虚拟根的线。 */
export function 灰树取景(节点们, 规格, 连线们, 方向 = '横') {
  // 竖排交换深度轴和同层轴，保留节点块的宽高、层间距和原比例尺。
  const 竖 = 方向 === '竖';
  const 尺 = 竖 ? { ...规格, 灰宽: 规格.灰高, 灰高: 规格.灰宽,
    灰列: 规格.灰高 + 规格.灰列 - 规格.灰宽, 灰行: 规格.灰宽 + 规格.灰行 - 规格.灰高 } : 规格;
  const 排 = 灰树排(节点们, { x: 0, y: 0, w: 0, h: 0 }, 节点们.length * 尺.灰行 + 80, 尺, 连线们, 竖);
  if (!排.节点们.length) return null;
  const 线们 = 排.线们.filter(线 => 线.层 > 1);
  const 块 = 竖 ? 排.节点们.map(节 => ({ ...节, x: 节.y, y: 节.x })) : 排.节点们;
  const 左 = Math.min(...块.map(节 => 节.x)) - 规格.边距;
  const 顶 = Math.min(...块.map(节 => 节.y)) - 规格.边距;
  const 拐 = Math.max(...线们.map(线 => 线.拐));
  const 宽 = Math.max(...块.map(节 => 节.x + 规格.灰宽), 竖 ? -Infinity : 拐) + 规格.边距 - 左;
  const 高 = Math.max(...块.map(节 => 节.y + 规格.灰高), 竖 ? 拐 : -Infinity) + 规格.边距 - 顶;
  return { 节点们: 块, 线们, 方向, 左, 顶, 宽, 高 };
}

export function 图纸缩略图({ 排 }) {
  if (!排) return h('span', { className: 'bpc-store-no-tree' }, 译('暂无图纸预览'));
  const { 灰宽, 灰高 } = 图纸缩略规格;
  return h('svg', { viewBox: `${排.左} ${排.顶} ${排.宽} ${排.高}`, 'aria-hidden': true },
    排.线们.map((线, i) => h('path', { d: 线.d, key: i })),
    排.节点们.map(节 => h('g', { key: 节.键 },
      h('rect', { className: 'bpc-store-mini-node', x: 节.x, y: 节.y, width: 灰宽, height: 灰高 }),
      h('rect', { className: 'bpc-store-mini-rail', 'data-root': 节.层 === 1 ? '' : undefined, x: 节.x + 1, y: 节.y + 1, width: 7, height: 灰高 - 2 }),
      h('text', { x: 节.x + 13, y: 节.y + 14.5, className: 'bpc-store-mini-name' }, 节.名字?.length > 7 ? 节.名字.slice(0, 6) + '…' : 节.名字))));
}

/** 展开前记录各组实际高度；动画只改变容器高度和透明度，不缩放卡片。 */
export function 记录首页分组(列) {
  return new Map([...列.querySelectorAll(':scope > .bpc-home-group')].map(组 => {
    const 副本 = 组.cloneNode(true);
    副本.querySelectorAll('.bpc-home-motion-ghost').forEach(el => el.remove());
    return [组.dataset.group, { 高: 组.getBoundingClientRect().height, 副本, 收着: 组.hasAttribute('data-folded') }];
  }));
}

export function 过渡首页分组(列, 旧组们) {
  const 动画们 = [], 清理们 = [];
  const 播 = (el, 帧, 时长 = 320) => {
    const 动画 = el.animate(帧, { duration: 时长, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' });
    动画们.push(动画);
  };
  const 新组们 = [...列.querySelectorAll(':scope > .bpc-home-group')].map(组 => ({ 组, 新高: 组.getBoundingClientRect().height }));
  for (const { 组, 新高 } of 新组们) {
    const 旧 = 旧组们.get(组.dataset.group);
    if (!旧) continue;
    组.setAttribute('data-animating', '');
    清理们.push(() => 组.removeAttribute('data-animating'));
    播(组, [
      { height: 旧.高 + 'px', flex: '0 0 auto' },
      { height: 新高 + 'px', flex: '0 0 auto' },
    ]);
    // 收拢的组留下旧卡片的短暂淡出，避免内容先消失、空框再收缩。
    if (!旧.收着 && 组.hasAttribute('data-folded')) {
      const 影 = document.createElement('div');
      影.className = 'bpc-home-motion-ghost'; 影.setAttribute('aria-hidden', 'true'); 影.inert = true;
      旧.副本.style.height = 旧.高 + 'px'; 旧.副本.style.flex = 'none';
      影.append(旧.副本); 组.append(影);
      清理们.push(() => 影.remove());
      播(影, [{ opacity: 1 }, { opacity: 0 }], 160);
    } else {
      const 内容 = 组.querySelector('.bpc-home-cards');
      if (内容) 播(内容, [{ opacity: .35 }, { opacity: 1 }]);
      else if (旧.收着) for (const 卡 of 组.querySelectorAll(':scope > .bpc-home-card')) 播(卡, [{ opacity: 0 }, { opacity: 1 }]);
    }
  }
  let 完了 = false;
  const 清理 = () => { if (完了) return; 完了 = true; 动画们.forEach(动画 => 动画.cancel()); 清理们.forEach(做 => 做()); };
  void Promise.allSettled(动画们.map(动画 => 动画.finished)).then(清理);
  return 清理;
}

function 首节点入口({ 开着, 开面板 }) {
  const 名 = 译('开始新建节点');
  return h('button', { type: 'button', className: 'bpc-empty-action bpc-empty-add', 'aria-expanded': 开着, 'aria-label': 名, onClick: 开面板 },
    h('span', { 'aria-hidden': true },
      h('svg', { width: 16, height: 16, viewBox: '0 0 16 16', stroke: 'currentColor', strokeWidth: 2 },
        h('path', { d: 'M1 8H15M8 1V15' }))),
    h('small', null, 名));
}

function 互动摘要({ reviews, replies, helpful, likes }) {
  return [
    reviews && (reviews === 1 ? 译('1 条新评价') : 译('{n} 条新评价', { n:reviews })),
    replies && (replies === 1 ? 译('1 条新回复') : 译('{n} 条新回复', { n:replies })),
    likes && 译('{n} 人赞了作品', { n:likes }),
    helpful && 译('{n} 人赞了你的评价', { n:helpful }),
  ].filter(Boolean).join(' · ');
}

function 互动时间(日期) {
  const 分 = Math.floor((Date.now() - 日期) / 60000);
  if (分 < 1) return 译('刚才');
  if (分 < 60) return 译('{n} 分钟前', { n:分 });
  if (分 < 1440) return 译('{n} 小时前', { n:Math.floor(分 / 60) });
  return 日期.toLocaleDateString(地区(), { month:'short', day:'numeric' });
}

// 图纸、节点及个人库共用同一个市场入口。浏览列表不发送已读回执。
function 市场互动入口({ store }) {
  const 讨论 = React.useSyncExternalStore(store.subscribe, store.getSnapshot);
  const [点赞,设点赞] = React.useState([]);
  const 项目 = 讨论.concat(点赞);
  const 按钮 = React.useRef(null), 面板 = React.useRef(null);
  const [状态, 设状态] = React.useState('');
  const 亮点 = 项 => 项.reviews > 0 || 项.replies > 0;
  const 有新 = 项目.some(亮点);
  React.useLayoutEffect(() => {
    const 钮 = 按钮.current, 层 = 面板.current;
    钮.popoverTargetElement = 层;
    function 对齐() {
      const 位 = 钮.getBoundingClientRect();
      层.style.top = 位.bottom + 6 + 'px';
      层.style.right = Math.max(12, innerWidth - 位.right) + 'px';
    }
    function 切换(event) {
      if (event.newState === 'open') {
        对齐();
        window.addEventListener('resize', 对齐);
        设状态('loading');
        市场账号请求({action:'likeActivity'}).then(x=>设点赞(x.items)).catch(()=>设点赞([]));
        Promise.resolve(store.refresh()).then(ok => {
          if (层.matches(':popover-open')) 设状态(ok === false ? 'error' : '');
        });
      } else window.removeEventListener('resize', 对齐);
    }
    层.addEventListener('beforetoggle', 切换);
    return () => {
      层.removeEventListener('beforetoggle', 切换);
      window.removeEventListener('resize', 对齐);
    };
  }, [store]);
  const 打开 = 项 => {
    面板.current.hidePopover();
    if (项.likes) {
      const {kind,id,through}=项;
      window.dispatchEvent(new CustomEvent('blueprint-open-left-tab',{detail:{
        tab:kind==='node'?'node-store':'商店',作品:id,浏览:true,触发:按钮.current
      }}));
      市场账号请求({action:'seenLikes',kind,id,through}).then(()=>设点赞(旧=>旧.filter(x=>x!==项))).catch(()=>{});
    } else store.open(项, 按钮.current);
  };
  return h('div', { className:'bpc-activity' },
    h('button', { ref:按钮, type:'button', className:'bpc-activity-trigger', 'data-unread':有新 || undefined,
      'aria-label':有新 ? 译('新互动') : 译('互动'), title:译('互动') },
      h('svg', { width:16, height:16, viewBox:'0 0 20 20', fill:'none', stroke:'currentColor', strokeWidth:1.5, 'aria-hidden':true },
        h('path', { d:'M2.5 3.5h15v11H10L6 18v-3.5H2.5z M6 8h8 M6 11h5' })),
      译('互动')),
    h('div', { ref:面板, className:'bpc-activity-panel', popover:'auto', role:'region', 'aria-label':译('新互动'), 'data-shortcut-modal':'' },
      项目.length ? 项目.map(项 => {
        const 日期 = new Date(项.at), 小字 = 互动摘要(项);
        return h('button', { type:'button', key:项.kind + ':' + 项.id + (项.likes ? ':likes' : ''), 'data-unread':亮点(项) || undefined,
          title:项.name + '\n' + 小字, onClick:() => 打开(项) },
          h('bdi', null, 项.name), h('time', { dateTime:日期.toISOString() }, 互动时间(日期)),
          h('small', null, 小字));
      }) : h('p', { role:'status' }, 状态 === 'loading' ? 译('加载中…') : 状态 === 'error' ? 译('暂时无法获取互动') : 译('暂无新互动'))));
}

// SVG 只取自构建时生成的产品字标，按钮保留完整的可访问名称。
function 画廊标志(名) {
  return h('span',{className:'bpc-hub-wordmark','aria-hidden':true,dangerouslySetInnerHTML:{__html:画廊字标[名]}});
}

function 资源区页头({ 当前, 视图, 切页, 关, 导航 }) {
  const 工作区 = 当前 === '模板' || 当前 === 'masters';
  const [本人,设本人] = React.useState(null);
  const 资源页签 = 工作区
    ? [['模板',译('我的图纸')],['masters',译('我的节点')]]
    : [['商店','Printhub'],['manage','Printhub my'],['favorites','Myhub']];
  const 选中 = 工作区 ? 当前 : 视图 || '商店';
  const 前往 = 键 => 工作区 || 键 === '商店' ? 切页(键) : 导航(键,本人 || undefined);
  const 当前钮 = React.useRef(null);
  React.useEffect(() => { 当前钮.current?.focus({ preventScroll: true }); }, [选中]);
  return h('header', { className: 'bpc-store-list-header bpc-resource-header' },
    h('button', { type: 'button', className: 'bpc-store-back', 'aria-label': 译('返回'), onClick: 关 }, '←'),
    h('nav', { className: 'bpc-resource-tabs', 'aria-label': 工作区 ? 'Blueprint' : 'Printhub' },
      资源页签.map(([键, 名]) => h('button', { key: 键, ref: 选中 === 键 ? 当前钮 : undefined, type: 'button',
        'aria-current': 选中 === 键 ? 'page' : undefined, 'aria-label': 工作区 ? undefined : 名,
        onClick: () => 前往(键) }, 工作区 ? 名 : 画廊标志(名)))),
    !工作区 && globalThis.__blueprintInteractions ? h(市场互动入口, { store:globalThis.__blueprintInteractions }) : null,
    !工作区 && typeof 市场账号入口 === 'function' ? h(市场账号入口,{导航,设本人}) : null);
}

function 资源区({ 当前, 切页, 关, 内容, 画廊 }) {
  const 页 = React.useRef(null);
  const [个人页,设个人页] = React.useState(null);
  const 原位 = React.useRef(null);
  const [已切换,设已切换] = React.useState(false);
  const 导航 = (view,id) => { 原位.current=null; 设个人页({view,id}); };
  const 切到 = 键 => { 原位.current=null; 设个人页(null); 切页(键); };
  React.useLayoutEffect(() => {
    if (!页.current) return;
    if (!个人页 && 原位.current) {
      原位.current.区.scrollTop=原位.current.top;
      原位.current.焦点?.focus({preventScroll:true});
      原位.current=null;
    } else 页.current.scrollTop = 0;
  }, [当前,个人页]);
  React.useEffect(() => {
    if (typeof window === 'undefined' || !window.addEventListener) return;
    const 主页 = e => {
      if (!e.detail?.id || !页.current || 页.current.closest?.('[hidden]')) return;
      const 区=页.current.querySelector('.bpc-gallery-results') || 页.current;
      原位.current={区,top:区.scrollTop,焦点:document.activeElement};
      设个人页({view:'profile',id:e.detail.id,保留:true});
    };
    const 退出 = e => {
      if (e.detail?.常驻 || e.detail?.tab === '项目库') return;
      原位.current=null; 设个人页(null);
    };
    const 打开收藏 = e => {
      原位.current=null;
      设个人页(旧=>({view:'favorites',id:e.detail?.viewerId,入口:(旧?.入口 || 0)+1}));
    };
    const 检查 = e => { if (e.key==='blueprint-account-switch') 设已切换(true); };
    window.addEventListener('storage',检查);
    window.addEventListener('blueprint-market-profile',主页);
    window.addEventListener('blueprint-open-myhub',打开收藏);
    window.addEventListener('blueprint-open-left-tab',退出);
    return () => {
      window.removeEventListener('storage',检查);
      window.removeEventListener('blueprint-market-profile',主页);
      window.removeEventListener('blueprint-open-myhub',打开收藏);
      window.removeEventListener('blueprint-open-left-tab',退出);
    };
  },[]);
  return h('section', { ref: 页, className: 'bpc-store-page bpc-store-list-page bpc-resource-page' },
    h('div', { className: 'bpc-store-content bpc-resource-content','data-author-open':个人页?.保留 || undefined },
      已切换 ? h('div',{className:'bpc-resource-header',role:'status'},
        h('button',{type:'button',className:'bpc-store-back',onClick:关},'←'),
        译('Printhub 账号已切换，请刷新'),
        h('button',{type:'button',onClick:()=>location.reload()},译('刷新'))) :
      h(资源区页头, { 当前, 视图:个人页?.view, 导航,
        切页:切到, 关:个人页 ? ()=>设个人页(null) : 关 }),
      已切换 || (个人页 && !个人页.保留) ? null : 内容,
      !已切换 && 个人页 && h(市场主页,{...个人页,导航,画廊,key:个人页.view+(个人页.id || '')+'/'+(个人页.入口 || 0)})));
}

/**
 * `蓝图们`：layout 给的 [{ key, name, path, updated, 状态（run／ask／''）, starred }]；`模板们`：[{ 名, 一句, 节点们 }]；
 * `开蓝图(key)`、`星标(key, on)`、`删蓝图(key)`（确认、移进回收站都在 layout 那边，回 Promise）、`用模板(名)`（回 Promise）；`读树(path, signal)`：回 { 节点们, 连线们 }；
 * `路径`：当前蓝图的文件夹（没有＝还没建）。
 */
function 空图首页({ 语言 = 'zh', 让方标 = false, 蓝图们 = [], 项目就绪 = true, 模板们 = [], 开蓝图, 打开环境, 入口忙 = false, 星标, 删蓝图, 改蓝图, 用模板, 编模板, 删模板, 读树, 项目源, 开面板, 开着 = false, 路径 = '', 左, 右, 商店页, 商店开, 资源内容, 开项目库, 模板星们 = new Set(), 星模板 }) {
  const 底 = React.useRef(null), 列 = React.useRef(null), 树缓存 = React.useRef(new Map()), 指着 = React.useRef('');
  const 旧分组 = React.useRef(null), 停展开动画 = React.useRef(null);
  const [高, set高] = React.useState(640), [展开, set展开] = React.useState(null), [灰, set灰] = React.useState(null), [话, set话] = React.useState(''), [忙, set忙] = React.useState('');
  React.useEffect(() => {
    if (商店开) { 指着.current = ''; set灰(null); }
  }, [商店开]);
  // 模板卡的星（本机）；删除要点两下：第一下 待删 记下这张，鼠标移开或点别处就算了。
  const [待删, set待删] = React.useState('');
  // 蓝图卡的「修改」（11-28 用户：「这里加一个修改按钮，包括收藏里面的，可以修改项目名字，还有一些信息」）：卡就地换成一张小表——名称、一句话说明、文件夹（只看）。
  const [改着, set改着] = React.useState(null), [改错, set改错] = React.useState(''), [改忙, set改忙] = React.useState(false);
  const 开改 = 卡 => { set改错(''); set改着({ key: 卡.key, 名: 卡.name || '', 说明: 卡.说明 || '', 原名: 卡.name || '', 原说明: 卡.说明 || '', path: 卡.path || '' }); };
  const 存改 = async event => {
    event.preventDefault();
    if (!改着 || 改忙) return;
    const 名 = 改着.名.trim(), 说明 = 改着.说明.replace(/\s+/g, ' ').trim();
    if (!名) { set改错(译('名称不能空着')); return; }
    const 改 = { ...(名 !== 改着.原名 ? { name: 名 } : {}), ...(说明 !== 改着.原说明 ? { 说明 } : {}) };
    if (!Object.keys(改).length) { set改着(null); return; }
    set改忙(true); set改错('');
    try { await 改蓝图(改着.key, 改); set改着(null); }
    catch (error) { set改错(error?.message || String(error)); }
    finally { set改忙(false); }
  };
  const 改表 = 卡 => h('form', { key: 卡.key, className: 'bpc-home-edit', onSubmit: 存改, onClick: e => e.stopPropagation(),
      onKeyDown: e => { if (e.key === 'Escape') { e.preventDefault(); set改着(null); } } },
    h('label', null, h('span', null, 译('名称')),
      h('input', { value: 改着.名, maxLength: 60, autoFocus: true, onChange: e => set改着({ ...改着, 名: e.target.value }) })),
    h('label', null, h('span', null, 译('一句话说明（卡上名字下面显示）')),
      h('input', { value: 改着.说明, maxLength: 120, placeholder: 译('比如：塔防小游戏，第二版'), onChange: e => set改着({ ...改着, 说明: e.target.value }) })),
    h('p', { className: 'bpc-home-edit-path', title: 改着.path }, 译('文件夹'), h('code', null, 改着.path)),
    改错 ? h('p', { className: 'bpc-home-edit-err', role: 'alert' }, 改错) : null,
    h('div', { className: 'bpc-home-edit-acts' },
      h('button', { type: 'button', onClick: () => set改着(null) }, 译('取消')),
      h('button', { type: 'submit', className: 'is-primary', disabled: 改忙 }, 改忙 ? 译('保存中…') : 译('保存'))));
  /** 修改／新建模板（名空＝新建）、删除模板：等它做完，出错写在左边那列底下。 */
  const 等 = async (键, 做) => {
    if (忙) return;
    set忙(键); set话('');
    try { await 做(); } catch (error) { set话(error?.message || String(error)); } finally { set忙(''); }
  };
  React.useLayoutEffect(() => {
    const el = 底.current;
    if (!el) return;
    const 量 = () => set高(el.clientHeight || 640);
    量();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(量) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);
  const { 已隐藏, 隐藏: 隐藏项目, 恢复 } = use首页隐藏(蓝图们);
  const 项目分组 = React.useMemo(() => {
    if (路径) return null;
    const 旧 = 首页快照.取().项目;
    if (项目就绪 || !旧.length) return 首页两组(蓝图们, 已隐藏);
    // 目录未齐时也接收名册中的新收藏，旧快照只补全还没到的项目。
    const 合并 = new Map(旧.map(项 => [项.key, 项]));
    for (const 项 of 蓝图们) if (项?.key) 合并.set(项.key, 项);
    return 首页两组(合并.values(), 已隐藏);
  }, [路径, 蓝图们, 项目就绪, 已隐藏]);
  React.useEffect(() => {
    if (路径 || !项目就绪) return;
    const 保存 = () => 首页快照.记('项目', 项目分组.首屏.map(项 => ({
      key: 项.key, name: 项.name, starred: 项.starred, starredAt: 项.starredAt, 排: 最近项目取景(项, 项目源.取(项.path)),
    })));
    保存();
    return 项目源.订阅(保存);
  }, [路径, 项目就绪, 项目分组, 项目源]);
  const 三组 = 路径 ? 首页分组(蓝图们, 模板们, 路径, { 模板星们, 有新建: !!编模板 }) : [];
  const 三摆 = 首页分配(三组.map(g => g.卡们.length), 高 - (让方标 ? 64 : 0));
  const 组们 = 三组.filter(g => g.卡们.length), 摆们 = 三摆.filter((_, i) => 三组[i].卡们.length);
  const 长 = async (卡, el) => {
    if (卡.种 === '新建' || 商店开) return;
    指着.current = 卡.key; set话('');
    let 图 = 卡.种 === '模板' ? 卡 : 树缓存.current.get(卡.key);
    if (!图 && 读树) {
      try { 图 = await 读树(卡.path); 树缓存.current.set(卡.key, 图); } catch { 图 = null; }
      if (指着.current !== 卡.key) return;
    }
    if (!el.isConnected || !底.current) return;
    const 树 = 灰树排(图?.节点们, 量块(el, 底.current), 底.current.clientHeight, 首页尺寸, 图?.连线们);
    set灰(树.节点们.length ? { key: 卡.key, ...树 } : null);
  };
  const 缩 = key => { if (指着.current === key) { 指着.current = ''; set灰(null); } };
  const 点 = async 卡 => {
    if (忙) return;
    if (卡.种 === '蓝图') { 开蓝图?.(卡.key); return; }
    if (卡.种 === '新建') { void 等(卡.key, () => 编模板('')); return; }
    set忙(卡.key); set话('');
    try { await 用模板?.(卡.name); }
    catch (error) { set话(error?.message || String(error)); }
    finally { set忙(''); }
  };
  /** 模板卡右边三个钮：修改、移入回收站、星标。 */
  const 模板钮们 = 卡 => [
    h('button', { key: 'edit', type: 'button', className: 'bpc-home-tool', title: 译('修改'), 'aria-label': 译('修改模板 {name}', { name: 示例模板字(卡.显示名 || 卡.name) }),
      onClick: () => void 等(卡.key, () => 编模板(卡.name)), dangerouslySetInnerHTML: { __html: 笔图 } }),
    h('button', { key: 'del', type: 'button', className: 'bpc-home-tool', 'data-confirm': 待删 === 卡.key ? '' : undefined,
      title: 待删 === 卡.key ? 译('再点一下删除') : 译('删除'),
      'aria-label': 待删 === 卡.key ? 译('再点一下删除模板 {name}', { name: 示例模板字(卡.显示名 || 卡.name) }) : 译('删除模板 {name}', { name: 示例模板字(卡.显示名 || 卡.name) }),
      onClick: () => { if (待删 !== 卡.key) { set待删(卡.key); return; } set待删(''); void 等(卡.key, () => 删模板(卡.name)); },
      dangerouslySetInnerHTML: { __html: 删图 } }),
    h('button', { key: 'star', type: 'button', 'aria-pressed': !!卡.starred, title: 卡.starred ? 译('取消星标') : 译('加星标'),
      'aria-label': 卡.starred ? 译('取消星标') : 译('加星标'), onClick: () => 星模板(卡.name) }, 卡.starred ? '★' : '☆')];
  const 卡 = 卡 => 改着?.key === 卡.key && 卡.种 === '蓝图' ? 改表(卡) : 卡.种 === '新建' ? h('div', { key: 卡.key, className: 'bpc-home-card', role: 'button', tabIndex: 0, 'data-kind': 'new', 'data-busy': 忙 === 卡.key ? '' : undefined,
      'aria-label': 卡.name, onClick: () => void 点(卡), onKeyDown: e => { if (e.key === 'Enter' && e.target === e.currentTarget) { e.preventDefault(); void 点(卡); } } },
      h('i', { 'data-state': 'new', 'aria-hidden': true }, '+'),
      h('span', null, h('b', null, 卡.name), h('small', null, 忙 === 卡.key ? 译('正在开…') : 卡.一句))) :
    h('div', { key: 卡.key, className: 'bpc-home-card', role: 'button', tabIndex: 0, 'data-kind': 卡.种, 'data-busy': 忙 === 卡.key ? '' : undefined,
      'aria-label': (卡.种 === '模板' ? 译('模板 {name}', { name: 示例模板字(卡.显示名 || 卡.name) }) : 译('蓝图 {name}', { name: 卡.name })),
      onMouseEnter: e => void 长(卡, e.currentTarget), onFocus: e => void 长(卡, e.currentTarget),
      onMouseLeave: () => { 缩(卡.key); if (待删 === 卡.key) set待删(''); }, onBlur: e => { 缩(卡.key); if (待删 === 卡.key && !e.currentTarget.contains(e.relatedTarget)) set待删(''); },
      onClick: e => { if (!e.target.closest('button')) void 点(卡); },
      onKeyDown: e => { if (e.key === 'Enter' && e.target === e.currentTarget) { e.preventDefault(); void 点(卡); } } },
    h('i', { 'data-state': 卡.种 === '模板' ? 'tpl' : 卡.状态 || 'idle', 'aria-hidden': true }),
    h('span', null, h('b', { title: 卡.种 === '模板' ? 示例模板字(卡.显示名 || 卡.name) : 卡.name }, 卡.种 === '模板' ? 示例模板字(卡.显示名 || 卡.name) : 卡.name), h('small', { title: 卡.种 === '模板' ? 示例模板字(卡.一句) : 卡.path || 卡.key }, 卡.种 === '模板' ? (忙 === 卡.key ? 译('正在开…') : 待删 === 卡.key ? 译('再点一下删除') : 示例模板字(卡.一句) || '') : 卡.小字)),
    卡.种 === '模板' && 编模板 ? 模板钮们(卡) : null,
    // 11-27 用户：「收藏件左边加一个删除键，需要确认一次」——确认框和顶栏下拉里的删除是同一个（先停项目，再把文件夹移进回收站）。
    卡.种 === '蓝图' && 改蓝图 ? h('button', { type: 'button', className: 'bpc-home-tool', title: 译('修改'), 'aria-label': 译('修改「{name}」', { name: 卡.name }),
      onClick: () => 开改(卡), dangerouslySetInnerHTML: { __html: 笔图 } }) : null,
    卡.种 === '蓝图' && 删蓝图 ? h('button', { type: 'button', className: 'bpc-home-tool', title: 译('删除'), 'aria-label': 译('删除「{name}」', { name: 卡.name }),
      onClick: () => void 等(卡.key, () => 删蓝图(卡.key)), dangerouslySetInnerHTML: { __html: 删图 } }) : null,
    卡.种 === '蓝图' ? h('button', { type: 'button', 'aria-pressed': !!卡.starred, title: 卡.starred ? 译('取消星标') : 译('加星标'),
      'aria-label': 卡.starred ? 译('取消星标') : 译('加星标'), onClick: () => 星标?.(卡.key, !卡.starred) }, 卡.starred ? '★' : '☆') : null);
  const 展开组 = 键 => {
    const el = 列.current;
    el?.scrollTo?.({ top: 0 });
    旧分组.current = el && typeof el.animate === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 记录首页分组(el) : null;
    停展开动画.current?.();
    set展开(键);
  };
  React.useLayoutEffect(() => {
    if (!旧分组.current || !列.current) return;
    停展开动画.current = 过渡首页分组(列.current, 旧分组.current);
    旧分组.current = null;
  }, [展开]);
  React.useEffect(() => () => 停展开动画.current?.(), []);
  const 组 = (g, i) => {
    const 全 = 展开 === g.键, 收 = 展开 && !全, 摆 = 全 ? g.卡们.length : 摆们[i], 余 = g.卡们.length - 摆;
    return h('section', { key: g.键, className: 'bpc-home-group', 'data-group': g.键, 'data-folded': 收 ? '' : undefined, 'data-open': 全 ? '' : undefined },
      收 ? h('button', { type: 'button', className: 'bpc-home-label', onClick: () => 展开组(g.键) }, g.名, h('small', null, g.卡们.length))
        : h('p', { className: 'bpc-home-label' }, g.名),
      收 ? null : 全 ? h('div', { className: 'bpc-home-cards', onScroll: () => { if (指着.current) { 指着.current = ''; set灰(null); } } }, g.卡们.map(卡)) : g.卡们.slice(0, 摆).map(卡),
      全 ? h('button', { type: 'button', className: 'bpc-home-more', onClick: () => 展开组(null) }, 译('收起'))
        : !收 && 余 > 0 ? h('button', { type: 'button', className: 'bpc-home-more', onClick: () => 展开组(g.键) }, 译('还有 {n} 个', { n: 余 })) : null);
  };
  const 有灰 = !!灰;
  const 清灰 = () => { if (指着.current) { 指着.current = ''; set灰(null); } };
  const 显示资源 = 商店开 && 商店页;
  const 项目列 = 收藏 => {
    if (路径) return null;
    const 可恢复 = 收藏 ? 项目分组.恢复收藏 : 项目分组.恢复最近;
    return h(首页项目列, {
      收藏, 卡们: 收藏 ? 项目分组.收藏 : 项目分组.最近, 打开: 开项目库, 禁用: 入口忙,
      hidden: 开着 || !!显示资源, 提示: 收藏 ? '' : 话, 撤销: 可恢复 ? () => 恢复(可恢复) : null,
      空提示: !项目就绪 ? 译('正在读取…') : 收藏 ? 译('暂无收藏') : !蓝图们.length ? 译('暂无本地项目') : '',
      画卡: 项 => h(首页项目图纸, { key: 项.key, 项目: 项, 项目源, 隐藏: () => 隐藏项目(项),
        禁用: 入口忙 || (!项目就绪 && !项.path), 打开: () => 开蓝图?.(项.key) }),
    });
  };
  return h('div', { className: 'bpc-home', 'data-adding': 开着 ? '' : undefined },
    h('div', { ref: 底, className: 'bpc-home-body', 'data-blueprint-home': !路径 ? '' : undefined, 'data-store': 显示资源 ? '' : undefined, 'data-ghost': 有灰 && !商店开 ? '' : undefined, style: { left: 左 + 'px', right: 右 + 'px' } },
      h('div', { className: 'bpc-home-center', lang: 语言, 'data-home': !路径 ? '' : undefined },
        ...(显示资源 ? [资源内容] : [h('div', { className: 'bpc-home-heading' },
          h('h1', { lang: 'en' }, h('span', null, 'One blueprint.'), h('span', null, 'The whole picture.')),
          路径 && 语言 === 'zh' ? h('p', { className: 'bpc-home-chinese', lang: 'zh-CN' }, h('span', null, '一张蓝图，'), h('span', null, '掌控全局')) : null),
        打开环境 && !开着 ? h('button', { type: 'button', className: 'bpc-empty-action bpc-home-open', disabled: 入口忙, onClick: 打开环境 },
          h('span', { 'aria-hidden': true }, h('svg', { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinejoin: 'round' },
            h('path', { d: 'M2.5 19.5v-15h7l2.5 3h8v4M2.5 19.5l2.5-8h17l-2.5 8z' }))),
          h('small', null, 译('打开环境'))) : null,
        h(首节点入口, { 开着, 开面板 }),
        话 && 路径 && !组们.length ? h('p', { className: 'bpc-home-error bpc-home-where', role: 'alert' }, 话) : null])),
      项目列(false), 项目列(true),
      组们.length ? h('nav', { ref: 列, className: 'bpc-home-list', 'data-open': 展开 ? '' : undefined, 'data-under-mark': 让方标 ? '' : undefined, 'aria-label': 译('蓝图和模板'), onScroll: 清灰 },
        组们.map(组),
        话 ? h('p', { className: 'bpc-home-error', role: 'alert' }, 话) : null) : null,
      有灰 && !商店开 ? h('svg', { key: 灰.key, className: 'bpc-home-ghost', 'aria-hidden': true },
        灰.线们.map((l, i) => h('path', { key: 'l' + i, d: l.d, style: { '--len': l.长, '--d': ((l.层 - 1) * 0.14).toFixed(2) + 's' } })),
        灰.节点们.map(n => h('g', { key: n.键, style: { '--d': ((n.层 - 1) * 0.14 + 0.1).toFixed(2) + 's' } },
          h('rect', { className: 'box', x: n.x, y: n.y, width: 首页尺寸.灰宽, height: 首页尺寸.灰高 }),
          h('rect', { className: 'strip', x: n.x + 0.5, y: n.y + 0.5, width: 10, height: 首页尺寸.灰高 - 1 }),
          h('text', { x: n.x + 20, y: n.y + 16 }, n.名字),
          h('text', { className: 'k', x: n.x + 20, y: n.y + 29 }, n.小字)))) : null));
}
