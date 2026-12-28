import { 译 } from '../../../viewer/界面语言.js';
import { 独立空位 } from './独立摆放.js';
import { 树框边距 } from './台树.js';
import { 能换类型 } from './加节点.js';

// 只给后来加入的卡提供退出操作。旧图中另有前置线的卡，不能顺带断掉那些线。
export function 可退出并行(节点, 树, 组位) {
  const id = 节点.node_id, 母 = 组位.代表(id);
  if (母 === id || 节点.灰 || 节点.队员 || 节点.待删 != null) return false;
  const 子们 = new Set(树.nodes.filter(n => 组位.代表(n.上一层) === 母).map(n => n.node_id));
  return !树.连线们.some(({ 从, 到 }) => (从 === id && !子们.has(到))
    || (到 === id && 组位.代表(从) !== 组位.代表(节点.上一层)));
}

export function 退出并行位置(节点, 果, 尺) {
  const 边 = 树框边距;
  return 独立空位(果.pos[节点.node_id], {
    x0: -边, y0: -边, x1: 尺.宽(节点) + 边, y1: 尺.高(节点) + 边,
  }, 果.树框们);
}

/** 坐标相对未缩放的画布。贴边时优先翻到指针另一侧，并给工作台留出空间。 */
export function 节点菜单位置({ x, y }, 区, 宽, 高, 留白) {
  const 靠边 = (点, 长, 起, 止) => Math.round(Math.max(起, Math.min(止 - 长,
    点 + 4 + 长 <= 止 ? 点 + 4 : 点 - 4 - 长)));
  const 左 = Math.max(8, 留白.canvasLeft - 16), 右 = 区.width - Math.max(8, 留白.canvasRight - 16);
  const 足够 = 右 - 左 >= 宽;
  return { left: 靠边(x - 区.left, 宽, 足够 ? 左 : 8, 足够 ? 右 : 区.width - 8),
    top: 靠边(y - 区.top, 高, 8, 区.height - 8) };
}

function 极简卡操作(节点, 忙) {
  if (节点.灰) return [];
  const 在做 = 节点.状态 === '在做', n = 节点.号;
  const 版本数 = Number(节点.版本数) || 0;
  return [
    !忙 && !(节点.队员 && 节点.由 === 'codex') && (在做 ? ['停止', 译('停止节点 {n}', { n })] : ['启动', 译('启动节点 {n}', { n })]),
    !节点.队员 && ['标记', !节点.标记 ? 译('标为黄色') : 节点.标记色 === 'red' ? 译('取消标记') : 译('标为红色')],
    !节点.队员 && (版本数 > 1 || (版本数 > 0 && 节点.当前版 > 版本数)) && ['版本', 译('版本'), 'v' + (节点.当前版 || 版本数)],
    节点.待删 == null && 能换类型(节点) && ['换类型', 译('换类型')],
  ];
}

export function 节点菜单分组(节点, { 模板, 有信息, 来源版本, 可退出, 已调位, 后续, 收着, 极简, 忙 }) {
  const 实卡 = !模板 && !节点.灰;
  const 可编辑 = !节点.队员 && 节点.待删 == null;
  return [
    [
      实卡 && ['对话', 译('打开对话')],
      实卡 && 有信息 && ['信息', 译('节点信息')],
      实卡 && 来源版本 && ['来源版本', 译('查看来源版本')],
      节点.灰 && ['方案', 译('编辑方案节点')],
      可编辑 && !节点.灰 && 节点.待改 == null && ['改名', 译('重命名')],
      节点.号 && ['复制', 译('复制编号')],
    ],
    极简 ? 极简卡操作(节点, 忙) : [],
    [
      可编辑 && !节点.灰 && ['母节点', 译('新建母节点')],
      可编辑 && !节点.灰 && ['并行', 译('新建并行节点')],
      可编辑 && ['新建', 译('新建子节点')],
    ],
    [
      后续 > 0 && !节点.灰 && [收着 ? '展开' : '收起', 收着 ? 译('展开子节点') : 译('收起子节点'), 后续],
      可编辑 && 节点.可接入 && ['接入', 译('接到节点')],
      已调位 && ['恢复自动排版', 译('恢复自动排版')],
      可退出 && ['退出并行', 译('退出并行')],
    ],
    [
      节点.待删根 && ['撤销', 译('不删了')],
      (极简 || !节点.灰) && 节点.待删 == null && ['删除', 译('删除节点')],
    ],
  ].map(组 => 组.filter(Boolean)).filter(组 => 组.length);
}

const 节点菜单图标 = {
  启动: 'M5 3l11 7-11 7z',
  停止: 'M4 4h12v12H4z',
  标记: 'M4 18V3h12l-3 4 3 4H4',
  版本: 'M3 3h11v11H3z M7 17h10V7',
  换类型: 'M3 6h14l-3-3 M17 14H3l3 3',
  对话: 'M3 3h14v11H9l-5 3v-3H3z M6.5 7h7 M6.5 10h4',
  信息: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M10 9v5 M10 6v.4',
  来源版本: 'M4 5a8 8 0 1 1-1 8 M4 1v5h5 M10 6v5l3 2',
  改名: 'M3 13l10-10 4 4-10 10H3z M11 5l4 4',
  复制: 'M7 7h10v10H7z M4 13H3V3h10v1',
  方案: 'M3 13l10-10 4 4-10 10H3z M11 5l4 4',
  收起: 'M5 3l5 5 5-5 M5 17l5-5 5 5',
  展开: 'M5 8l5-5 5 5 M5 12l5 5 5-5',
  接入: 'M3 4v5a3 3 0 0 0 3 3h10 M12 8l4 4-4 4',
  恢复自动排版: 'M3 9a7 7 0 1 1 2 6 M3 4v5h5',
  退出并行: 'M3 3h6v5H3z M3 12h6v5H3z M11 14.5h7 M15 11.5l3 3-3 3',
  撤销: 'M7 4L3 8l4 4 M3 8h9a5 5 0 0 1 0 10H9',
  删除: 'M3 5h14 M7 5V3h6v2 M5 5l1 12h8l1-12 M8.5 8v6 M11.5 8v6',
};

// 方框是当前节点，＋在新节点所在的一侧。两者之间留空，避免小尺寸下加号和连线粘连。
const 新建图标角度 = {
  横: { 母节点: 180, 并行: 90, 新建: 0 },
  竖: { 母节点: -90, 并行: 0, 新建: 90 },
};
export function 菜单图标内容(h, 动作, 方向) {
  const 角度 = 新建图标角度[方向]?.[动作];
  if (角度 == null) return h('path', { d: 节点菜单图标[动作] });
  return h('g', { transform: `rotate(${角度} 10 10)` },
    h('rect', { x: 1.75, y: 6.75, width: 6.5, height: 6.5, rx: .7 }),
    h('path', { d: 'M12 10h6 M15 7v6' }));
}

export function 节点菜单({ React, 位置, 节点, 方向 = '竖', 组们, 留白, 执行, 关闭 }) {
  const h = React.createElement, 菜单 = React.useRef(null);
  const 名字 = 节点.名字 || 节点.类型显示 || 译('节点');
  React.useLayoutEffect(() => {
    const el = 菜单.current;
    const { left, top } = 节点菜单位置(位置, el.parentElement.getBoundingClientRect(), el.offsetWidth, el.offsetHeight, 留白);
    el.style.left = left + 'px';
    el.style.top = top + 'px';
  });
  React.useLayoutEffect(() => {
    const el = 菜单.current;
    (位置.键盘 ? el.querySelector('button') : el).focus({ preventScroll: true });
    const 外点 = e => { if (!el.contains(e.target)) 关闭(); };
    const 取消 = () => 关闭();
    const 监听 = new AbortController(), 选项 = { signal: 监听.signal, capture: true };
    for (const 事件 of ['pointerdown', 'focusin', 'wheel', 'gesturestart'])
      document.addEventListener(事件, 外点, 选项);
    window.addEventListener('resize', 取消, 选项);
    window.addEventListener('blur', 取消, { signal: 监听.signal });
    return () => 监听.abort();
  }, [位置]);
  const 按键 = e => {
    if (e.key === 'Escape' || e.key === 'Tab') {
      e.stopPropagation();
      if (e.key === 'Escape') e.preventDefault();
      关闭();
      位置.焦点?.focus({ preventScroll: true });
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    const 项们 = [...菜单.current.querySelectorAll('button')], i = 项们.indexOf(e.target);
    const 选 = e.key === 'Home' ? 0 : e.key === 'End' ? 项们.length - 1
      : e.key === 'ArrowDown' ? (i + 1) % 项们.length : i <= 0 ? 项们.length - 1 : i - 1;
    项们[选].focus();
  };
  return h('div', { className: 'bpc-node-menu', ref: 菜单, role: 'menu', tabIndex: -1,
    'aria-label': 译('节点操作') + ' ' + 名字, onContextMenu: e => e.preventDefault(), onKeyDown: 按键 },
    h('header', { role: 'presentation' },
      节点.号 && h('span', null, 节点.号), h('strong', { title: 名字 }, 名字)),
    组们.map(组 => h('div', { role: 'group', key: 组[0][0] }, 组.map(([动作, 字, 数]) =>
      h('button', { type: 'button', role: 'menuitem', key: 动作, tabIndex: -1, 'data-action': 动作,
        onClick: () => { 关闭(); 执行(动作); } },
      h('svg', { 'aria-hidden': true, viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.55, strokeLinecap: 'round', strokeLinejoin: 'round' }, 菜单图标内容(h, 动作, 方向)),
      字, 数 != null && h('span', { 'aria-hidden': true }, 数))))));
}
