import { 译, use界面语言 } from '../../../viewer/界面语言.js';
import { 节点叫法 } from './台树.js';
// LIVE（11-28 用户：「这个 live 经常对不上，有没有比现在更简洁的方法，保证他更即时，更不会出错」）：
// 和卡片同一份数据——当前项目图上标「在做」的卡。图一推送就跟着变，不另外向后台要「此刻在跑什么」那张全表，
// 也就不会和卡片说得不一样（原来那张表要列全部会话、外部节点每说一句就重读一次、读到一半来新通知就作废，常卡在「—」）。
// 只管当前项目：别的项目在跑什么看首页那一列的绿点；Codex、Claude Code 和它们的队员都在图上，一样算。

/** 图上在做的卡（方案里还灰着的不算），照图上的先后。 */
export function 在做的卡(nodes) {
  return (nodes || []).filter(node => node && !node.灰 && node.状态 === '在做');
}

/**
 * 工具条上的 LIVE 和点开的那一列。`nodes`：当前项目图上的卡；`open(node)` 点一行＝点那张卡（进它的对话）；
 * `stop(node)` 和卡上的停同一个动作；`busy(node)` 这张卡的开始／暂停还在办。
 */
export function BlueprintRunningIndicator({ React, nodes, open: 打开, stop, busy = () => false }) {
  const h = React.createElement;
  use界面语言(React);
  const rows = 在做的卡(nodes);
  const [open, setOpen] = React.useState(false);
  const anchor = React.useRef(null), trigger = React.useRef(null), panelId = React.useId();
  React.useEffect(() => {
    if (!open) return;
    const dismiss = event => { if (!anchor.current?.contains(event.target)) setOpen(false); };
    const escape = event => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus();
    };
    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', dismiss, true);
      document.removeEventListener('keydown', escape, true);
    };
  }, [open]);
  const label = 译('这个项目正在做 {n} 个', { n: rows.length });
  const 名Of = node => [node.号, node.名字].filter(Boolean).join(' ');
  return h('div', { ref: anchor, className: 'bpc-running' },
    h('button', { ref: trigger, type: 'button', className: 'bpc-running-toggle',
      'data-active': rows.length ? '' : undefined, 'aria-label': label, title: label,
      'aria-expanded': open, 'aria-controls': panelId, onClick: () => setOpen(value => !value) },
      h('span', { className: 'bpc-running-mark', 'aria-hidden': true }, h('i'), h('i'), h('i')),
      h('span', { className: 'bpc-running-label' }, 'LIVE'), h('b', null, rows.length)),
    open ? h('section', { id: panelId, className: 'bpc-running-panel', 'aria-label': 译('当前运行详情') },
      h('header', null, h('b', null, 译('当前运行')), h('span', null, 译('这个项目'))),
      !rows.length ? h('p', { className: 'bpc-running-note' }, 译('没有正在运行的')) : null,
      h('div', { className: 'bpc-running-list' }, rows.map(node => {
        const 停着 = busy(node);
        return h('div', { key: node.node_id, className: 'bpc-running-row' },
          h('button', { type: 'button', className: 'bpc-running-main', title: 译('打开对应对话'), onClick: () => { setOpen(false); 打开?.(node); } },
            h('div', { className: 'bpc-running-row-head' }, h('b', { title: 名Of(node) }, 名Of(node)), h('span', null, 停着 ? 译('停止中') : 译('在做'))),
            h('div', { className: 'bpc-running-meta' },
              h('span', { className: 'bpc-running-kind' }, 节点叫法(node) || node.类型 || ''),  // 自定义节点写它那一类的名字（11-30）
              node.描述 ? h('p', { title: node.描述 }, node.描述) : null)),
          stop ? h('button', { type: 'button', className: 'bpc-running-stop', disabled: 停着,
            title: 译('停止'), 'aria-label': 译('停止 {name}', { name: 名Of(node) }),
            onClick: () => stop(node) }, h('i', { 'aria-hidden': true })) : null);
      }))) : null);
}
