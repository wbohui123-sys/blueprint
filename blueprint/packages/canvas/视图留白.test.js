import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { 视图留白, 图纸工作区, 跟随工作区 } from './视图留白.js';

function workspace(initial) {
  const frame = readFileSync(new URL('../layout/框架.js', import.meta.url), 'utf8');
  const start = frame.indexOf('const leftWidth = tiles.rects.left.w'), end = frame.indexOf('const conversation =', start);
  assert.ok(start > 0 && end > start);
  let memo, deps;
  const context = vm.createContext({
    react: { useRef: value => ({ current: value }), useMemo: (fn, next) => {
      if (!deps || next.some((value, i) => !Object.is(value, deps[i]))) { memo = fn(); deps = next; }
      return memo;
    } },
    renderSlot: (_name, props) => props, actions: {}, seatSelection: null, hideWorkbenchToolbar: false, setSeatProject() {}, TOP: 56,
    workListSession: null, workList: { data: null }, workspaceVisible: true, projects: [], projectSnapshot: { preferences: {} }, openProject() {}, 主页蓝图们: [], 主页Ref: { current: {} }, 空白页: false,
    BlueprintViewSwitch: 'ViewSwitch', h: (type, props) => ({ type, props }), switchView() {},
  });
  const render = state => {
    const tile = { corner: state.corner, w: state.width, top: state.corner[0] === 't' ? 56 : 180 };
    Object.assign(context, { view: 'canvas', displayedLeftOpen: state.open, tiles: { rects: { left: tile } },
      currentProject: state.projectName ? { name: state.projectName, path: '/p/' + state.projectName } : undefined });
    return vm.runInContext('{ ' + frame.slice(start, end) + '\nbackground; }', context);
  };
  return { first: render(initial), render };
}

test('框架左右双向停靠都更新槽位，右停靠保留面板真实宽度', () => {
  const page = workspace({ open: true, corner: 'tl', width: 520 });
  const left = 视图留白(page.first);
  assert.deepEqual(left, { canvasLeft: 560, canvasRight: 24, boardLeft: 548, boardRight: 16, boardTop: 20 });
  const rightProps = page.render({ open: true, corner: 'tr', width: 520, projectName: '塔防' });
  assert.equal(rightProps.leftWidth, 520);
  assert.equal(rightProps.projectName, '塔防');
  assert.equal(rightProps.projectPath, '/p/塔防', '画布拿文件夹路径认项目（11-22）');
  assert.equal(page.render({ open: true, corner: 'tr', width: 520, projectName: '星际塔防' }).projectName, '星际塔防');
    assert.equal(rightProps.leftAtTop, true);
    assert.equal(page.render({ open: true, corner: 'br', width: 520 }).leftAtTop, false);
  assert.deepEqual(视图留白(rightProps), { canvasLeft: 24, canvasRight: 560, boardLeft: 16, boardRight: 548, boardTop: 20 });
  assert.deepEqual(视图留白(page.render({ open: true, corner: 'tl', width: 520 })), left);
});

test('面板调宽、收放与刷新都使用当前左右占位', () => {
  for (const side of ['l', 'r']) {
    const page = workspace({ open: false, corner: 't' + side, width: 520 });
    assert.deepEqual(视图留白(page.first), { canvasLeft: 24, canvasRight: 24, boardLeft: 16, boardRight: 16, boardTop: 80 });
    const wide = 视图留白(page.render({ open: true, corner: 't' + side, width: 640 }));
    assert.equal(wide[side === 'l' ? 'canvasLeft' : 'canvasRight'], 680);
    assert.equal(wide[side === 'l' ? 'boardLeft' : 'boardRight'], 668);
  }
});

test('左到右与右到左精确平移，缩放、纵向位置及当前查看偏移不变', () => {
  const left = 图纸工作区(1454, 视图留白());
  const right = 图纸工作区(1454, 视图留白({ leftSide: 'r' }));
  const camera = { x: 550, y: -122, z: .55 };
  const moved = 跟随工作区(camera, left, right);
  assert.equal(moved.x, camera.x - 536);
  assert.equal(moved.z, camera.z); assert.equal(moved.y, camera.y);
  assert.equal((left.center - camera.x) / camera.z, (right.center - moved.x) / moved.z);
  assert.deepEqual(跟随工作区(moved, right, left), camera);
  assert.deepEqual(camera, { x: 550, y: -122, z: .55 });
});

test('收放及视口调宽保留同一工作区中心的世界坐标', () => {
  const original = 图纸工作区(1280, 视图留白());
  for (const area of [图纸工作区(1280, 视图留白({ leftOpen: false })), 图纸工作区(1600, 视图留白())]) {
    const camera = { x: 200, y: 100, z: .85 }, next = 跟随工作区(camera, original, area);
    assert.ok(Math.abs((original.center - camera.x) / camera.z - (area.center - next.x) / next.z) < 1e-8);
  }
});

test('隐藏、首帧与完全被覆盖的视口不产生无效镜头位移', () => {
  const camera = { x: 22, y: 13, z: .55 }, valid = 图纸工作区(1280, 视图留白());
  for (const previous of [null, 图纸工作区(0, 视图留白())]) assert.deepEqual(跟随工作区(camera, previous, valid), camera);
  assert.deepEqual(跟随工作区(camera, valid, 图纸工作区(320, 视图留白())), camera);
});

test('CanvasRoot 传递停靠侧，画布用双侧工作区', () => {
  const source = readFileSync(new URL('./画布.js', import.meta.url), 'utf8');
  const start = source.indexOf('function CanvasRoot('), end = source.indexOf('const inject =', start);
  const context = vm.createContext({});
  vm.runInContext(source.slice(start, end) + '\nthis.render = CanvasRoot;', context);
  const props = { leftOpen: true, leftWidth: 620, leftSide: 'r', leftAtTop: false, projectPath: '/p', onNeedProject() {} };
  const forwarded = context.render({ ...props, renderSlot: (_name, value) => value });
  for (const key of Object.keys(props)) assert.equal(forwarded[key], props[key]);
  assert.match(source, /移镜\(跟随工作区\(镜头目标\.current \|\| cam\.current, previous, next\), true, false\)/);
  assert.match(source, /if \(!width \|\| view !== "canvas"\) return/);
});

test('动画尚未落位就反向停靠，以目标镜头计算，不累积半途偏移', () => {
  const source = readFileSync(new URL('./画布.js', import.meta.url), 'utf8');
  const start = source.indexOf('const 上次工作区 ='), end = source.indexOf('/* ── 拖动平移、滚轮平移', start);
  const record = { current: null }, camera = { current: { x: 812.7, y: 28.5, z: .55 } }, target = { current: null };
  const scope = { reactUnused: null, React: { useRef: () => record, useLayoutEffect: fn => { fn(); } },
    viewportRef: { current: { getBoundingClientRect: () => ({ width: 1280 }) } },
    ResizeObserver: class { observe() {} disconnect() {} },
    view: 'canvas', project: 'project', projectPath: '/p', leftOpen: true, cam: camera, 镜头目标: target, 前镜头: { current: { ...camera.current } },
    自动取景Ref: { current: null }, latest: { current: {} }, focused: null,
    图纸工作区, 跟随工作区, 移镜: value => { target.current = value; },
  };
  const context = vm.createContext(scope);
  const render = side => { context.留白 = 视图留白({ leftWidth: 628, leftSide: side }); vm.runInContext('{ ' + source.slice(start, end) + ' }', context); };
  render('l'); render('r');
  assert.ok(Math.abs(target.current.x - 168.7) < 1e-8);
  camera.current = { x: 600, y: 28.5, z: .55 }; // 模拟仍在途中。
  render('l');
  assert.ok(Math.abs(target.current.x - 812.7) < 1e-8);
  assert.equal(target.current.y, 28.5); assert.equal(target.current.z, .55);
});

test('视口缩窄至被面板完全覆盖后再展开，不丢失镜头参考位置', () => {
  const source = readFileSync(new URL('./画布.js', import.meta.url), 'utf8');
  const start = source.indexOf('const 上次工作区 ='), end = source.indexOf('/* ── 拖动平移、滚轮平移', start);
  let width = 1280;
  const record = { current: null }, camera = { current: { x: 812.7, y: 28.5, z: .55 } }, target = { current: null };
  const context = vm.createContext({ React: { useRef: () => record, useLayoutEffect: fn => fn() },
    viewportRef: { current: { getBoundingClientRect: () => ({ width }) } }, ResizeObserver: class { observe() {} disconnect() {} },
    view: 'canvas', project: 'project', projectPath: '/p', leftOpen: true, 留白: 视图留白({ leftWidth: 628 }), cam: camera, 镜头目标: target,
    前镜头: { current: null }, 图纸工作区, 跟随工作区, 移镜: value => { target.current = value; } });
  context.自动取景Ref = { current: null }; context.latest = { current: {} }; context.focused = null;
  const render = () => vm.runInContext('{ ' + source.slice(start, end) + ' }', context);
  render(); width = 900; render();
  assert.ok(Math.abs(target.current.x - 622.7) < 1e-8);
  width = 320; render(); assert.ok(record.current.W > 0);
  camera.current = { x: 700, y: 28.5, z: .55 };
  width = 1280; render(); assert.ok(Math.abs(target.current.x - 812.7) < 1e-8);
});

test('定时取景静置时，工作台开合仍即时让位，保留手动缩放和纵向位置', () => {
  const source = readFileSync(new URL('./画布.js', import.meta.url), 'utf8');
  const start = source.indexOf('const 上次工作区 ='), end = source.indexOf('/* ── 拖动平移、滚轮平移', start);
  let width = 1280, updates = 0; const moves = [], record = { current: null };
  const context = vm.createContext({ React: { useRef: () => record, useLayoutEffect: fn => fn() },
    viewportRef: { current: { getBoundingClientRect: () => ({ width }) } }, ResizeObserver: class { observe() {} disconnect() {} },
    view: 'canvas', project: 'project', projectPath: '/p', focused: null, cam: { current: { x: 210, y: 80, z: .98 } }, 镜头目标: { current: null },
    前镜头: { current: null }, 自动取景Ref: { current: { isAuto: () => false } },
    latest: { current: { 更新取景: () => updates++ } }, 图纸工作区, 跟随工作区, 移镜: (...args) => moves.push(args) });
  const render = leftOpen => {
    Object.assign(context, { leftOpen, 留白: 视图留白({ leftOpen }) });
    vm.runInContext('{ ' + source.slice(start, end) + ' }', context);
  };
  render(false);
  render(true);
  assert.deepEqual(moves[0], [{ x: 478, y: 80, z: .98 }, true, false]);
  context.镜头目标.current = moves[0][0];
  render(false);
  assert.deepEqual(moves[1], [{ x: 210, y: 80, z: .98 }, true, false]);
  assert.equal(moves.length, 2);
  assert.equal(updates, 3);
});

test('从加节点切到 Agent 管理只恢复原镜头，跳过侧窗首次展开的位移', () => {
  const source = readFileSync(new URL('./画布.js', import.meta.url), 'utf8');
  const 切换 = source.slice(source.indexOf('const 打开Agent管理 ='), source.indexOf('const 可用 = ('));
  const 跟随 = source.slice(source.indexOf('const 上次工作区 ='), source.indexOf('/* ── 拖动平移、滚轮平移'));
  for (const leftSide of ['l', 'r']) {
    const 原位 = { x: 480, y: 96, z: .85 }, record = { current: null }, moves = [], events = [];
    const target = { current: null }, projectPath = '/p';
    const context = vm.createContext({
      leftOpen: false, projectPath, project: 'project', view: 'canvas',
      React: { useRef: () => record, useLayoutEffect: fn => fn() },
      viewportRef: { current: { getBoundingClientRect: () => ({ width: 1280 }) } }, ResizeObserver: class { observe() {} disconnect() {} },
      cam: { current: { x: -260, y: 220, z: .85 } }, 镜头目标: target,
      latest: { current: { 开前镜: 原位, 收了左: true, 不跟: true } },
      自动取景Ref: { current: { manual() { events.push('manual'); } } },
      set加在: value => events.push(['close', value]), 去左窗页签: tab => events.push(['tab', tab]),
      图纸工作区, 跟随工作区, 移镜: (...args) => { moves.push(args); target.current = args[0]; },
    });
    const render = leftOpen => {
      Object.assign(context, { leftOpen, 留白: 视图留白({ leftOpen, leftSide }) });
      vm.runInContext('{ ' + 跟随 + ' }', context);
    };
    render(false);
    vm.runInContext('{ ' + 切换 + '\n打开Agent管理(); }', context);
    render(true);
    assert.deepEqual(moves, [[原位, true, false, true]]);
    assert.deepEqual(events, ['manual', ['close', null], ['tab', 'agents']]);
    assert.equal(record.current.center, 图纸工作区(1280, 视图留白({ leftSide })).center);
    assert.equal(context.latest.current.收了左, false);
    assert.equal(context.latest.current.Agent开窗项目, null);
    render(false);
    render(true);
    assert.deepEqual(target.current, 原位);
    assert.equal(moves.length, 3);
  }
});
