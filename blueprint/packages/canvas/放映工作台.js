// 放映工作台只投影当前图纸已有的节点和状态（11-22 收件箱撤了）。
export function BlueprintCinemaOverview({ React, tree, title, focus, onFocus, onLocate, onOpen }) {
  const h = React.createElement;
  const [filter, setFilter] = React.useState(null);
  const [query, setQuery] = React.useState('');
  const panelId = React.useId();
  const trigger = React.useRef(null);
  const panel = React.useRef(null);
  const nodes = React.useMemo(() => 台树(tree).nodes, [tree]);
  const labels = [
    ['ask', 译('待回答')], ['stop', 译('已停止')], ['run', 译('正在运行')],
    ['wait', 译('等待中')], ['done', 译('已完成')], ['idle', 译('未启动')], ['dead', 译('废掉')],
  ];
  const labelOf = new Map(labels);
  const stateOf = node => node.带们?.find(band => band.种类 !== 'sub')?.状态 || 'idle';
  const groups = new Map(labels.map(([state]) => [state, nodes.filter(node => stateOf(node) === state)]));
  const done = groups.get('done').length;
  const visible = nodes.filter(node => (!filter || filter === 'all' || stateOf(node) === filter) &&
    [node.号, node.名字, node.带们?.[0]?.一行].join(' ').toLowerCase().includes(query.toLowerCase()));
  function close() { setFilter(null); setQuery(''); trigger.current?.focus(); }
  React.useEffect(() => {
    if (!filter) return;
    const outside = event => {
      if (!panel.current?.contains(event.target) && !event.target.closest('.bpc-cinema-status,.bpc-cinema-directory')) setFilter(null);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [filter]);
  return h('section', { className: 'bpc-cinema-overview', 'aria-label': 译('项目概览') },
    h('div', { className: 'bpc-cinema-project' },
      h('div', { className: 'bpc-cinema-project-copy' },
        h('span', { className: 'bpc-cinema-eyebrow' }, 译('放映工作台')),
        h('h1', { title }, title || 译('未命名项目'))),
      h('div', { className: 'bpc-cinema-delivery' },
        h('span', null, 译('已交付节点')),
        h('strong', null, done, h('small', null, ' / ', nodes.length)),
        h('div', { className: 'bpc-cinema-meter', 'aria-hidden': true },
          labels.map(([state]) => h('i', { key: state, style: { flex: groups.get(state).length, background: `var(--st-${state}-rail)` } }))))),
    h('div', { className: 'bpc-cinema-navigation' },
      h('div', { className: 'bpc-cinema-status', role: 'group', 'aria-label': 译('按状态浏览节点') },
        labels.map(([state, label]) => {
          const count = groups.get(state).length;
          if (!count) return null;
          return h('button', { key: state, type: 'button', disabled: !count, 'aria-pressed': filter === state,
            'aria-controls': panelId, 'aria-expanded': filter === state,
            onClick: () => { setFilter(filter === state ? null : state); setQuery(''); },
            style: { '--cinema-status': `var(--st-${state}-rail)` } },
            h('i', { 'aria-hidden': true }), h('span', null, label), h('b', null, count));
        })),
      h('div', { className: 'bpc-cinema-actions' },
        h('button', { ref: trigger, type: 'button', className: 'bpc-cinema-directory',
          'aria-controls': panelId, 'aria-expanded': filter === 'all',
          onClick: () => { setFilter(filter === 'all' ? null : 'all'); setQuery(''); } }, 译('节点目录')),
        h('button', { type: 'button', 'aria-pressed': focus, onClick: () => onFocus(!focus) }, 译('专注阅读')))),
    filter ? h('div', { id: panelId, ref: panel, className: 'bpc-cinema-browser', onKeyDown: event => {
      if (event.key === 'Escape') { event.stopPropagation(); close(); }
    } },
      h('div', { className: 'bpc-cinema-browser-head' },
        h('strong', null, filter === 'all' ? 译('节点目录') : labelOf.get(filter)),
        h('span', null, visible.length),
        h('button', { type: 'button', onClick: close, 'aria-label': 译('关闭') }, '×')),
      h('input', { type: 'search', value: query, placeholder: 译('搜索节点名称或编号'), 'aria-label': 译('搜索节点名称或编号'),
        onChange: event => setQuery(event.target.value) }),
      h('div', { className: 'bpc-cinema-browser-list' },
        visible.length ? visible.map(node => {
          const state = stateOf(node), band = node.带们?.[0];
          return h('div', { key: node.node_id, className: 'bpc-cinema-node', style: { '--cinema-status': `var(--st-${state}-rail)` } },
            h('button', { type: 'button', className: 'bpc-cinema-node-open', onClick: () => { onOpen(band?.会话 || '节点:' + node.node_id); setFilter(null); } },
              h('code', null, node.号), h('strong', null, node.名字),
              h('span', { className: 'bpc-cinema-node-state' }, labelOf.get(state)),
              h('p', null, band?.二行 || band?.一行 || '')),
            h('button', { type: 'button', className: 'bpc-cinema-locate', 'aria-label': 译('定位节点 {name}', { name: node.名字 }),
              onClick: () => { onLocate([node.node_id]); setFilter(null); } }, '⌖'));
        }) : h('p', { className: 'bpc-cinema-empty' }, 译('没有匹配的节点'))),
      h('button', { className: 'bpc-cinema-locate-group', type: 'button', disabled: !visible.length,
        onClick: () => { onLocate(visible.map(node => node.node_id)); setFilter(null); } }, 译('在画布中查看这组节点'), ' ↗')) : null);
}
