import { 计算图纸拖放, 读取拖放关系 } from '../defaults/src/内核/图纸拖放.js';
import { 图纸可达, 图纸邻接 } from '../defaults/src/内核/图纸关系.js';
import { 译 } from '../../../viewer/界面语言.js';

export function 开始连线编辑(树, 编号, 方向) {
  const 图 = 读取拖放关系(树.nodes, 树.连线们);
  const { 上游, 下游 } = 图纸邻接(图.连线们);
  const 候选 = new Set(图.节点们.map(n => n.node_id));
  const 成环 = 图纸可达(方向 === '上游' ? 下游 : 上游, [编号]);
  for (const id of 成环) 候选.delete(id);
  const 初选 = new Set((方向 === '上游' ? 上游 : 下游).get(编号));
  return { 项目: 树.project, 编号, 方向, 图, 候选, 初选, 已选: 初选 };
}

export function 切换连线候选(稿, id) {
  if (!稿?.候选.has(id) || 稿.忙) return 稿;
  const 已选 = new Set(稿.已选);
  if (!已选.delete(id)) 已选.add(id);
  return { ...稿, 已选, 错: '' };
}

export function 连线编辑计划(稿) {
  return 计算图纸拖放(稿.图, 稿.编号, { 直连: true, 编辑: 稿.方向, 节点们: [...稿.已选] });
}

export function 呈现连线卡(砖, 节点, 稿, 切换) {
  const id = 节点.node_id;
  const 目标 = 稿?.编号 === id, 候选 = !!稿?.候选.has(id);
  砖.classList.toggle('bpc-edge-target', 目标);
  砖.classList.toggle('bpc-edge-unavailable', !!稿 && !目标 && !候选);

  let 点 = 砖.querySelector(':scope > .bpc-edge-card-hit');
  let 框 = 砖.querySelector(':scope > .bpc-edge-target-ring');
  if (!候选) { 点?.remove(); 点 = null; }
  if (!目标) { 框?.remove(); 框 = null; }
  for (const 部分 of 砖.children) {
    if (部分 === 点 || 部分 === 框) continue;
    if (稿 && !部分.inert) {
      部分.dataset.bpcEdgePaused = '';
      部分.inert = true;
    } else if (!稿 && 部分.hasAttribute('data-bpc-edge-paused')) {
      部分.inert = false;
      部分.removeAttribute('data-bpc-edge-paused');
    }
  }
  if (目标 && !框) {
    框 = 砖.ownerDocument.createElement('span');
    框.className = 'bpc-edge-target-ring';
    框.setAttribute('aria-hidden', 'true');
    砖.appendChild(框);
  }
  if (!候选) return;
  if (!点) {
    点 = 砖.ownerDocument.createElement('button');
    点.type = 'button';
    点.className = 'bpc-edge-card-hit';
    点.addEventListener('click', e => { e.stopPropagation(); 切换(id); });
    砖.appendChild(点);
  }
  const 上游 = 稿.方向 === '上游', 已选 = 稿.已选.has(id);
  const 操作 = 上游 ? 译('设为上游') : 译('设为下游');
  点.setAttribute('aria-label', `${操作} · ${id}${节点.名字 ? ` ${节点.名字}` : ''}`);
  点.setAttribute('aria-pressed', String(已选));
  点.disabled = !!稿.忙;
}
