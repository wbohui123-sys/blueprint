// 收件箱（段二 2.6；11-24 用户：「收件箱不需要显示内容，他只要显示节点名称，然后待回复，让他提供一个链接就好了」）：
// 一行一个等你回的节点——名字、「待回答」或「待确认」（11-25：它的收件有「答」就是待回答；只有「定」、分工方案待定是待确认），点了切到它的对话。内容都在那个节点的对话里，这里不写。
// 数据：树上的 `收件们`（待你的，`{ 号, 节点, … }`）和待定的分工方案（`方案们`，提的那个节点也在等你）。一件都没有就不画。
import { 译 } from '../../../viewer/界面语言.js';

/** 一个节点一行，先等的在上。号们记录该行包含的收件和方案提醒。 */
export function 收件分组(tree) {
  // 方案里待改的卡（11-25）画的是改完的名字；这里照它现在的名字（改前）。
  const 名 = new Map((tree?.nodes || []).filter(n => !n.灰).map(n => { const 字 = n.改前?.名字 || n.名字 || ''; return [String(n.node_id), { 谁: 字 ? `${n.号}「${字}」` : String(n.号), 号: String(n.号), 名: 字 }]; }));
  const 早 = 时 => { const t = typeof 时 === 'number' ? 时 : new Date(时).getTime(); return Number.isNaN(t) ? 0 : t; };
  const 件们 = [...(tree?.收件们 || []).map(条 => ({ 号: 条.号, 节点: String(条.节点 ?? ''), 时: 早(条.时间), 答: 条.类 === '答' })),
    ...(tree?.方案们 || []).filter(案 => !案.提醒已关闭).map(案 => ({ 号: 案.号, 节点: String(案.提的 ?? ''), 方案: String(案.号), 时: 早(案.时间) }))].sort((a, b) => a.时 - b.时);
  const 行们 = new Map();
  for (const 件 of 件们) {
    const 键 = 件.节点 || '方案:' + 件.方案;
    if (!行们.has(键)) { const 认 = 名.get(件.节点);
      行们.set(键, { 节点: 件.节点, 谁: 认?.谁 || 件.节点 || 译('分工方案'), 号: 认?.号 || 件.节点 || 件.方案 || '', 名: 认 ? 认.名 : 件.节点 ? '' : 译('分工方案'), 等: '确认', 号们: [], ...(件.方案 && !件.节点 ? { 方案: 件.方案 } : {}) }); }
    const 行 = 行们.get(键);
    if (件.号) 行.号们.push(件.号);
    if (件.答) 行.等 = '回答';
  }
  return [...行们.values()];
}
export const 收件总数 = 组 => 组?.length || 0;

/** 收件箱。`组`：收件分组(tree)；`开节点(编号)`：切到那个节点的对话；`开方案(号)`：没有提的节点的分工方案才用它。
 *  11-27 用户挑了样稿甲：一条表头写「等你 几件」和两类各几件，颜色照节点状态——有待回答是橙黄，只有待确认是浅黄；
 *  每行左边一个小方块（橙黄＝待回答，浅黄＝待确认），编号单列，名字不带书名号，右边一个箭头。 */
function 收件箱({ 组, 开节点, 开方案, 关闭提醒, 正在关闭 }) {
  if (!收件总数(组)) return null;
  const 答 = 组.filter(行 => 行.等 === '回答').length, 定 = 组.length - 答;
  return h('section', { className: 'bpc-inbox', 'data-level': 答 ? '回答' : '确认', 'aria-label': 译('收件箱'), onPointerDown: e => e.stopPropagation(), onKeyDown: e => e.stopPropagation() },
    h('header', { className: 'bpc-inbox-head' }, h('b', null, 译('等你 {n}', { n: 组.length })),
      h('span', null, 答 ? h('i', { 'data-wait': '回答' }, 译('待回答'), ' ', 答) : null, 答 && 定 ? ' · ' : null, 定 ? h('i', { 'data-wait': '确认' }, 译('待确认'), ' ', 定) : null)),
    组.map(行 => h('div', { key: 行.节点 || 行.方案, className: 'bpc-inbox-row' },
      h('button', { type: 'button', className: 'bpc-inbox-pick', 'data-wait': 行.等, title: (行.谁 || '') + ' · ' + (行.等 === '回答' ? 译('待回答') : 译('待确认')), onClick: () => 行.节点 ? 开节点(行.节点) : 开方案(行.方案) },
        h('i', { className: 'bpc-inbox-mark', 'aria-label': 行.等 === '回答' ? 译('待回答') : 译('待确认') }),
        h('code', null, 行.号), h('b', null, 行.名 || 行.谁), h('span', { 'aria-hidden': 'true' }, '→')),
      h('button', { type: 'button', className: 'bpc-inbox-dismiss', title: 译('关闭提醒'), 'aria-label': 译('关闭 {name} 的提醒', { name: 行.谁 }),
        disabled: !行.号们.length || 正在关闭(行), onClick: () => 关闭提醒(行) }, '×'))));
}
