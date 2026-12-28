import { 译 } from '../../../viewer/界面语言.js';
import { 确认永久删除节点 } from './删节点.js';

export function 节点回收站({ React, 图上编号, 读, 提交 }) {
  const h = React.createElement;
  const 锚 = React.useRef(null), 钮 = React.useRef(null), 面板ID = React.useId();
  const [打开, set打开] = React.useState(false);
  const [条目, set条目] = React.useState(null);
  const [出错, set出错] = React.useState('');
  const [处理中, set处理中] = React.useState(false);
  const [刷新, set刷新] = React.useState(0);
  const 当前读取 = React.useRef(null);
  React.useEffect(() => {
    if (!打开) return;
    const 取消 = new AbortController();
    当前读取.current = 取消;
    set出错('');
    读(取消.signal).then(结果 => {
      if (!取消.signal.aborted) set条目(结果);
    }, error => { if (!取消.signal.aborted) set出错(error.message || 译('读取失败')); });
    return () => 取消.abort();
  }, [打开, 图上编号, 刷新]);
  React.useEffect(() => {
    if (!打开) return;
    const 确认框内 = event => event.target?.closest?.('.bpc-confirm-dialog');
    const 外点 = event => { if (!锚.current?.contains(event.target) && !确认框内(event)) set打开(false); };
    const 逃离 = event => {
      if (event.key !== 'Escape' || event.defaultPrevented || 确认框内(event)) return;
      event.preventDefault(); event.stopPropagation(); set打开(false); 钮.current?.focus();
    };
    document.addEventListener('pointerdown', 外点, true);
    document.addEventListener('keydown', 逃离, true);
    return () => {
      document.removeEventListener('pointerdown', 外点, true);
      document.removeEventListener('keydown', 逃离, true);
    };
  }, [打开]);
  const 操作 = async (动作, 项) => {
    set处理中(true);
    try {
      if (动作 === '永久删除节点' && !await 确认永久删除节点(项)) return;
      set出错('');
      const 编号们 = await 提交(动作, 项.编号);
      当前读取.current?.abort();
      set条目(旧 => 旧?.filter(项 => !编号们.includes(项.编号)) ?? null);
      set刷新(旧 => 旧 + 1);
    } catch (error) { set出错(error.message || 译('操作失败')); }
    finally { set处理中(false); }
  };
  const 名称 = 译('节点回收站');
  const 回收图标 = 'M2 4h12M6 4V2h4v2M3.5 4l.7 9.2a1 1 0 0 0 1 .8h5.6a1 1 0 0 0 1-.8l.7-9.2M6.5 6.5v5m3-5v5';
  const 图标 = d => h('svg', { viewBox: '0 0 16 16', 'aria-hidden': true, fill: 'none', stroke: 'currentColor',
    strokeWidth: 1.2, strokeLinecap: 'round', strokeLinejoin: 'round' }, h('path', { d }));
  return h('div', { ref: 锚, className: 'bpc-trash' },
    h('button', { ref: 钮, type: 'button', className: 'bpc-trash-toggle', title: 名称, 'aria-label': 名称,
      'aria-expanded': 打开, 'aria-controls': 面板ID, onClick: () => set打开(旧 => !旧) },
    图标(回收图标),
    h('span', null, 译('回收站'))),
    打开 ? h('section', { id: 面板ID, className: 'bpc-running-panel bpc-trash-panel', 'aria-label': 名称 },
      h('header', null, h('b', null, 名称), h('span', null, 译('这个项目'))),
      出错 ? h('p', { className: 'bpc-running-note', role: 'alert' }, 出错) : null,
      !条目 && !出错 ? h('p', { className: 'bpc-running-note', role: 'status' }, 译('正在读取…')) : null,
      条目?.length === 0 ? h('p', { className: 'bpc-running-note' }, 译('没有回收的节点')) : null,
      h('div', { className: 'bpc-running-list' }, (条目 || []).map(项 => {
        const 节点 = [项.编号, 项.名字].filter(Boolean).join(' ');
        const 旧记录 = 项.旧记录 ? 译('旧记录，仅能恢复基本信息') : '';
        return h('div', { className: 'bpc-trash-row', key: 项.编号 },
          h('div', { className: 'bpc-trash-info', title: 旧记录 ? 节点 + '\n' + 旧记录 : 节点 },
            h('b', null, 节点), 旧记录 ? h('small', null, 旧记录) : null),
          h('div', { className: 'bpc-trash-actions' },
            h('button', { type: 'button', disabled: 处理中, title: 译('恢复'), 'aria-label': 译('恢复 {name}', { name: 节点 }),
              onClick: () => void 操作('恢复节点', 项) }, 图标('M2 3v4h4M2 7a6 6 0 1 1 1 5')),
            h('button', { type: 'button', className: 'bpc-trash-permanent', disabled: 处理中, title: 译('永久删除'),
              'aria-label': 译('永久删除 {name}', { name: 节点 }),
              onClick: () => void 操作('永久删除节点', 项) }, 图标(回收图标))));
      }))) : null);
}
