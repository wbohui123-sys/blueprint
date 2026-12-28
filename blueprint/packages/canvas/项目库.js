import { 译 } from '../../../viewer/界面语言.js';
import { 首页图纸卡, 首页图纸规格, 灰树取景 } from './首页.js';

// 名册已排除隐藏项目与模板草稿。没有打开记录的旧项目按最近活动时间排在后面。
export function 项目库目录(项目们, 搜索, 分类, 顺序, 语言) {
  const 字 = 搜索.trim().toLocaleLowerCase();
  const 匹配 = 字 ? 项目们.filter(项 => [项.name, 项.path, 项.说明].some(值 => 值?.toLocaleLowerCase().includes(字))) : 项目们;
  const 数 = { all: 匹配.length, star: 0, run: 0, ask: 0 };
  const 可见 = 匹配.filter(项 => {
    if (项.starred) 数.star++;
    if (项.状态 === 'run' || 项.状态 === 'ask') 数[项.状态]++;
    return 分类 === 'all' || (分类 === 'star' ? 项.starred : 项.状态 === 分类);
  });
  const 比名 = new Intl.Collator(语言, { numeric: true, sensitivity: 'base' }).compare;
  可见.sort((甲, 乙) => {
    if (顺序 === 'name') return 比名(甲.name, 乙.name);
    if (顺序 === 'recent') {
      const 差 = (乙.lastOpenedAt || 0) - (甲.lastOpenedAt || 0);
      if (差) return 差;
    }
    return (乙.updated || 0) - (甲.updated || 0) || 比名(甲.name, 乙.name);
  });
  return { 数, 可见 };
}

// 同名判断使用完整名册，避免切换分类或搜索时卡片上的位置提示变来变去。
export function 项目库说明(项目们) {
  const 同名 = new Map(), 说明 = new Map();
  for (const 项 of 项目们) {
    if (!同名.has(项.name)) 同名.set(项.name, []);
    同名.get(项.name).push(项);
    说明.set(项.key, (项.说明 || '').trim().replace(/\s+/g, ' '));
  }
  for (const 组 of 同名.values()) {
    if (组.length < 2) continue;
    const 路径 = 组.map(项 => (项.path || '').split(/[\\/]+/).filter(Boolean));
    组.forEach((项, i) => {
      if (说明.get(项.key)) return;
      const 段 = 路径[i];
      let 长 = 1;
      while (长 < 段.length && 路径.some(别 => 别 !== 段 && 别.slice(-长).join('/') === 段.slice(-长).join('/'))) 长++;
      说明.set(项.key, 段.slice(-长).join('/'));
    });
  }
  return 说明;
}

export function 项目库打开时间(语言, 现在) {
  const 相对 = new Intl.RelativeTimeFormat(语言, { numeric: 'auto', style: 'short' });
  const 日期 = new Intl.DateTimeFormat(语言, { month: 'short', day: 'numeric' });
  const 跨年 = new Intl.DateTimeFormat(语言, { dateStyle: 'short' });
  const 今天 = new Date(现在), 昨天 = new Date(现在);
  今天.setHours(0, 0, 0, 0);
  昨天.setDate(今天.getDate() - 1);
  昨天.setHours(0, 0, 0, 0);
  return 打开 => {
    if (!打开) return '';
    if (打开 >= 今天) {
      const 分 = Math.floor((现在 - 打开) / 60000);
      if (分 < 1) return 相对.format(0, 'second');
      return 分 < 60 ? 相对.format(-分, 'minute') : 相对.format(-Math.floor(分 / 60), 'hour');
    }
    if (打开 >= 昨天) return 相对.format(-1, 'day');
    return (new Date(打开).getFullYear() === 今天.getFullYear() ? 日期 : 跨年).format(打开);
  };
}

const 项目库线稿 = {
  search: 'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0Zm-2 4.5 5 5',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  list: 'M3 5h3m3 0h12M3 12h3m3 0h12M3 19h3m3 0h12',
  down: 'M5 9l7 7 7-7', check: 'M4 12l5 5L20 6', close: 'M5 5l14 14M19 5 5 19',
  star: 'm12 2 3 6.5 7 .9-5.2 5 1.4 7L12 18l-6.2 3.4 1.4-7L2 9.4l7-.9Z',
};
function 项目库图标(名, 宽 = 18, 实 = false) {
  return h('svg', { width: 宽, height: 宽, viewBox: '0 0 24 24', 'aria-hidden': true, fill: 实 ? 'currentColor' : 'none',
    stroke: 'currentColor', strokeWidth: 1.7 }, h('path', { d: 项目库线稿[名] }));
}

// 只在图纸接近可视区时读树。切换视图或筛选时复用本次打开期间已排好的结构。
function 项目库图纸({ 项, 说明, 最近, 缓存, 读树, 打开, 禁用, 已选, 多选 }) {
  const 位 = React.useRef(null);
  const [图, set图] = React.useState(null);
  const [重试, set重试] = React.useState(0);
  React.useEffect(() => {
    const 旧 = 缓存.get(项.key);
    if (旧 && 旧.版本 === 项.updated) { set图(旧); return; }
    if (!读树 || !项.path || !位.current) return;
    const 控 = new AbortController();
    let 观察;
    const 加载 = async () => {
      观察?.disconnect();
      try {
        const 树 = await 读树(项.path, 控.signal);
        if (控.signal.aborted) return;
        const 结果 = { 版本: 项.updated, 节点数: 树.节点们.length, 排: 灰树取景(树.节点们, 首页图纸规格, 树.连线们, 树.图纸方向) };
        缓存.set(项.key, 结果);
        set图(结果);
      } catch {
        if (!控.signal.aborted) set图({ 错: true });
      }
    };
    if (typeof IntersectionObserver === 'function') {
      观察 = new IntersectionObserver(记录 => {
        if (记录.some(条 => 条.isIntersecting)) void 加载();
      }, { rootMargin: '160px' });
      观察.observe(位.current);
    } else void 加载();
    return () => { 观察?.disconnect(); 控.abort(); };
  }, [项.key, 项.path, 项.updated, 读树, 缓存, 重试]);
  const 数 = 项.节点数 ?? 图?.节点数;
  const 规模 = 数 == null ? '' : 译('{n} 个节点', { n: 数 });
  const 状态 = 项.状态 === 'run' ? 译('运行中') : 项.状态 === 'ask' ? 译('待你回应') : '';
  const 描述 = [项.starred && 译('星标'), 说明, 规模, 状态, 最近 && 译('最近打开') + ' ' + 最近, 项.path].filter(Boolean).join(' · ');
  return h('div', { className: 'bpc-project-paper', ref: 位 },
    h(首页图纸卡, { 名称: 项.name, 说明: 描述, 排: 图?.排, 打开, 禁用, 选中: 多选 ? 已选 : undefined }),
    说明 && h('span', { className: 'bpc-project-summary', 'aria-hidden': true }, 说明),
    h('div', { className: 'bpc-project-meta', 'aria-hidden': true },
      规模 && h('span', null, 规模),
      状态 && h('span', { 'data-state': 项.状态 }, 状态),
      最近 && h('time', { dateTime: new Date(项.lastOpenedAt).toISOString() }, 最近)),
    图?.错 ? h('button', { className: 'bpc-project-retry', type: 'button', disabled: 禁用,
      onClick: () => { set图(null); set重试(n => n + 1); } }, 译('重新加载图纸')) : null);
}

function 项目库弹层({ 浮层, 关闭, 孩子 }) {
  const 框 = React.useRef(null);
  const 是菜单 = 浮层.种 === 'menu';
  React.useLayoutEffect(() => {
    const el = 框.current;
    el.showModal();
    if (是菜单) {
      const { width, height } = el.getBoundingClientRect();
      el.style.left = Math.max(8, Math.min(浮层.x, innerWidth - width - 8)) + 'px';
      el.style.top = Math.max(8, Math.min(浮层.y, innerHeight - height - 8)) + 'px';
    } else 框.current.querySelector('input')?.select();
    return () => el.close();
  }, [浮层]);
  return h('dialog', { ref: 框, className: 是菜单 ? 'bpc-project-menu' : 'bpc-project-dialog',
    'aria-label': 浮层.项?.name || 译('从列表移除'), onCancel: e => { e.preventDefault(); 关闭(); },
    onClick: e => { if (e.target === 框.current) 关闭(); } }, h('div', null, 孩子));
}

function 项目库({ 项目们, 语言, 读树, 关, 入口忙, 开项目, 新建, 管理, 修改, 移除, 只看星标 }) {
  const [搜索, set搜索] = React.useState(''), [分类, set分类] = React.useState(只看星标 ? 'star' : 'all');
  const [顺序, set顺序] = React.useState('recent'), [列表, set列表] = React.useState(false);
  const [选择, set选择] = React.useState(null), [浮层, set浮层] = React.useState(null);
  const [错误, set错误] = React.useState(''), [执行中, set执行中] = React.useState(false);
  const 返回 = React.useRef(null), 区 = React.useRef(null), 缓存 = React.useRef(new Map());
  const { 数, 可见 } = React.useMemo(() => 项目库目录(项目们, 搜索, 分类, 顺序, 语言), [项目们, 搜索, 分类, 顺序, 语言]);
  const 时间 = React.useMemo(() => new Intl.DateTimeFormat(语言, { dateStyle: 'medium', timeStyle: 'short' }), [语言]);
  const 说明表 = React.useMemo(() => 项目库说明(项目们), [项目们]);
  const [现在, set现在] = React.useState(Date.now);
  React.useEffect(() => {
    const 计时 = setInterval(() => set现在(Date.now()), 60000);
    return () => clearInterval(计时);
  }, []);
  const 最近打开 = React.useMemo(() => 项目库打开时间(语言, 现在), [语言, 现在]);
  const 多选 = !!选择, 选中 = 多选 ? 可见.filter(项 => 选择.has(项.key)) : [];
  const 忙 = 入口忙 || 执行中;
  React.useLayoutEffect(() => { 返回.current.focus({ preventScroll: true }); }, []);
  React.useLayoutEffect(() => { 区.current.scrollTop = 0; }, [分类, 顺序, 搜索, 列表]);
  const 结束 = () => { set浮层(null); set错误(''); };
  const 执行 = async 做 => {
    if (忙) return;
    set执行中(true); set错误('');
    try { await 做(); set浮层(null); }
    catch (e) { set错误(e.message || String(e)); }
    finally { set执行中(false); }
  };
  const 切选 = 项 => set选择(原 => {
    const 新 = new Set(原);
    if (!新.delete(项.key)) 新.add(项.key);
    return 新;
  });
  const 批量 = 动作 => 执行(async () => {
    await 管理(选中.map(项 => 项.key), 动作);
    set选择(null);
  });
  const 标星 = 项 => 执行(() => 管理([项.key], 项.starred ? 'unstar' : 'star'));
  const 右键 = (e, 项) => {
    e.preventDefault();
    if (忙) return;
    const 位 = e.currentTarget.getBoundingClientRect();
    const 指针 = e.type === 'contextmenu' && (e.clientX || e.clientY);
    set错误('');
    set浮层({ 种: 'menu', 项, x: 指针 ? e.clientX : 位.right - 174, y: 指针 ? e.clientY : 位.bottom });
  };
  const 按钮 = (文, 点, 属性 = {}) => h('button', { type: 'button', disabled: 忙, onClick: 点, ...属性 }, 文);
  const 图钮 = (名, 图, 点, 属性) => 按钮(图, 点, { 'aria-label': 名, title: 名, ...属性 });
  const 提示 = 错误 ? h('p', { role: 'alert', className: 'bpc-project-error' }, 错误) : null;
  const 弹层 = () => {
    if (!浮层) return null;
    const { 项, 种 } = 浮层;
    let 内容;
    if (种 === 'menu') {
      内容 = h(React.Fragment, null,
        按钮(译('打开项目'), () => { 结束(); 开项目(项.key); }),
        按钮(项.starred ? 译('取消星标') : 译('加星标'), () => 标星(项)),
        按钮(译('重命名'), () => set浮层({ 种: 'edit', 项 })),
        按钮(译('定位项目文件夹'), () => 执行(() => 管理([项.key], 'reveal'))),
        按钮(译('复制项目路径'), () => 执行(() => navigator.clipboard.writeText(项.path))),
        按钮(译('移除或删除…'), () => { 结束(); void 执行(() => 移除(项.key)); }), 提示);
    } else if (种 === 'edit') {
      内容 = h('form', { onSubmit: e => {
        e.preventDefault();
        const name = e.currentTarget.elements.namedItem('name').value.trim();
        if (!name) { set错误(译('名称不能空着')); return; }
        if (name === 项.name) { 结束(); return; }
        void 执行(() => 修改(项.key, { name }));
      } }, h('h2', null, 译('重命名')),
      h('input', { name: 'name', defaultValue: 项.name, 'aria-label': 译('项目名称'), maxLength: 60, required: true, disabled: 忙 }),
      h('p', null, 项.path), 提示,
      h('footer', null, 按钮(译('取消'), 结束), h('button', { type: 'submit', disabled: 忙 }, 译('保存'))));
    } else {
      内容 = h(React.Fragment, null, h('h2', null, 译('从列表移除 {n} 个项目？', { n: 选中.length })),
        h('p', null, 译('从列表移除只会隐藏项目，文件、对话和运行中的任务不受影响。可通过「打开环境」重新添加。')), 提示,
        h('footer', null, 按钮(译('取消'), 结束), 按钮(译('从列表移除'), () => 批量('unlist'), { disabled: 忙 || !选中.length })));
    }
    return h(项目库弹层, { key: 种, 浮层, 关闭: () => { if (!忙) 结束(); }, 孩子: 内容 });
  };
  const 分组 = [['all', 译('全部')], ['star', 译('星标')], ['run', 译('进行中')], ['ask', 译('待处理')]];
  const 排序项 = [['recent', 译('最近打开')], ['updated', 译('最近活动')], ['name', 译('项目名称')]];
  const 工具 = h('div', { className: 'bpc-project-tools' },
    h('div', { className: 'bpc-project-filters' }, 分组.map(([键, 名]) =>
      按钮([名, h('span', { key: 'count' }, 数[键])], () => { set分类(键); if (多选) set选择(new Set()); },
        { key: 键, 'aria-pressed': 分类 === 键 }))),
    h('div', { className: 'bpc-project-controls' },
      h('label', { className: 'bpc-project-search' }, 项目库图标('search', 16),
        h('input', { type: 'search', placeholder: 译('搜索项目'), 'aria-label': 译('搜索项目'), value: 搜索,
          onChange: e => { set搜索(e.target.value); if (多选) set选择(new Set()); } })),
      h('div', { className: 'bpc-project-actions' },
        h('label', { className: 'bpc-project-sort' },
          h('select', { value: 顺序, 'aria-label': 译('排序方式'), onChange: e => set顺序(e.target.value) },
            排序项.map(([值, 名]) => h('option', { key: 值, value: 值 }, 名))), 项目库图标('down', 13)),
        h('div', { className: 'bpc-project-views' },
          图钮(译('图纸视图'), 项目库图标('grid'), () => set列表(false), { 'aria-pressed': !列表 }),
          图钮(译('列表视图'), 项目库图标('list'), () => set列表(true), { 'aria-pressed': 列表 })),
        按钮(多选 ? 译('完成') : 译('管理'), () => set选择(多选 ? null : new Set()), { 'aria-pressed': 多选, className: 'bpc-project-manage' })),
      按钮(译('新建项目'), 新建, { className: 'bpc-project-new' })));
  const 项目项 = 项 => {
    const 已选 = !!选择?.has(项.key), 打开 = () => 多选 ? 切选(项) : 开项目(项.key);
    const 状态 = 项.状态 === 'run' ? 译('进行中') : 项.状态 === 'ask' ? 译('待处理') : 译('空闲');
    const 选择框 = 多选 ? h('span', { className: 'bpc-project-check', 'aria-hidden': true }, 已选 && 项目库图标('check', 13)) : null;
    const 更多 = 图钮(译('管理「{name}」', { name: 项.name }), '···', e => 右键(e, 项), { className: 'bpc-project-more', 'aria-haspopup': 'dialog' });
    return h('div', { key: 项.key, className: 列表 ? 'bpc-project-row' : 'bpc-project-tile',
      'data-selected': 已选 ? '' : undefined, onContextMenu: e => 右键(e, 项) },
      列表 ? h(React.Fragment, null,
        多选 ? 选择框 : 图钮(项.starred ? 译('取消星标「{name}」', { name: 项.name }) : 译('星标「{name}」', { name: 项.name }),
          项目库图标('star', 15, 项.starred), () => 标星(项), { 'aria-pressed': !!项.starred }),
        按钮(h(React.Fragment, null,
          h('span', { className: 'bpc-project-name' }, h('b', null, 项.name), h('small', null, 项.path)),
          h('span', { 'data-state': 项.状态 || 'idle' }, 状态),
          h('span', { className: 'bpc-project-count' }, 项.节点数 ?? '—'),
          h('span', { className: 'bpc-project-time' }, 项.lastOpenedAt ? 时间.format(项.lastOpenedAt) : '—')),
          打开, { className: 'bpc-project-fields', 'aria-pressed': 多选 ? 已选 : undefined, title: 项.path }), 更多)
        : h(React.Fragment, null,
          h(项目库图纸, { 项, 说明: 说明表.get(项.key), 最近: 最近打开(项.lastOpenedAt), 读树, 缓存: 缓存.current, 打开, 禁用: 忙, 已选, 多选 }),
          h('div', { className: 'bpc-project-marks' },
            项.starred && !多选 ? 项目库图标('star', 14, true) : null, 选择框, 更多)));
  };
  const 全选 = 选中.length > 0 && 选中.length === 可见.length;
  return h('section', { className: 'bpc-project-library', 'aria-label': 译('项目库'), onKeyDown: e => {
    if (e.key !== 'Escape' || e.nativeEvent.isComposing || 浮层 || 忙) return;
    e.preventDefault(); e.stopPropagation();
    if (搜索) { set搜索(''); if (多选) set选择(new Set()); }
    else if (多选) set选择(null);
    else 关();
  } },
    h('div', { className: 'bpc-project-body' },
      h('header', { className: 'bpc-store-list-header bpc-project-head' },
        图钮(译('返回'), '←', 关, { ref: 返回, className: 'bpc-store-back' }),
        h('h1', { className: 'bpc-project-title' }, 译('项目库'))),
      工具, !浮层 && 提示,
      h('div', { ref: 区, className: 'bpc-project-scroll', 'data-manage': 多选 ? '' : undefined },
        可见.length ? h('div', { className: 列表 ? 'bpc-project-list' : 'bpc-project-grid' },
          列表 ? h('div', { className: 'bpc-project-fields bpc-project-labels' },
            h('span', null, 译('项目名称')), h('span', null, 译('状态')),
            h('span', { className: 'bpc-project-count' }, 译('节点数')), h('span', { className: 'bpc-project-time' }, 译('最近打开'))) : null,
          可见.map(项目项)) : h('div', { className: 'bpc-project-empty' },
            h('p', null, 项目们.length ? 译('没有符合条件的项目') : 译('暂无本地项目')),
            搜索 || 分类 !== 'all' ? 按钮(译('查看全部项目'), () => { set分类('all'); set搜索(''); }) : null)),
      多选 ? h('footer', { className: 'bpc-project-batch' },
        h('span', { role: 'status' }, 译('已选 {n} 个', { n: 选中.length })),
        按钮(全选 ? 译('取消全选') : 译('全选'), () => set选择(new Set(全选 ? [] : 可见.map(项 => 项.key)))),
        按钮(译('加星标'), () => 批量('star'), { disabled: 忙 || !选中.length }),
        按钮(译('取消星标'), () => 批量('unstar'), { disabled: 忙 || !选中.length }),
        按钮(译('从列表移除'), () => set浮层({ 种: 'unlist' }), { disabled: 忙 || !选中.length }),
        图钮(译('退出管理'), 项目库图标('close', 16), () => set选择(null))) : null),
    弹层());
}
