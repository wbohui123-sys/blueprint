import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const 页 = readFileSync(new URL('./页.js', import.meta.url), 'utf8')
  .replace('共用.节点面板 = 插槽页;', 'globalThis.测试编辑 = 条编辑;');
const 正文框 = 页面 => 页面.children.find(x => x?.type === 'label' && x.children[1]?.type === 'textarea').children[1];

test('单节点读取插槽时先显示已到达的原文，配置到达后保持相同的编辑器结构', () => {
  const window = new EventTarget();
  const hooks = [];
  let index = 0;
  const React = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    Fragment: 'fragment', useLayoutEffect() {}, useEffect() {}, useRef: current => ({ current }),
    useState(value) {
      const i = index++;
      if (!(i in hooks)) hooks[i] = typeof value === 'function' ? value() : value;
      return [hooks[i], v => { hooks[i] = v; }];
    }
  };
  window.__ModuleLoader__ = { load: entry => entry.factory(() => React) };
  const 插槽页 = runInNewContext(页.replace('globalThis.测试编辑 = 条编辑;', 'globalThis.测试面板 = 插槽页;') + '\nglobalThis.测试面板;', {
    window, 译: x => x, use界面语言() {}
  });
  const 组件 = 插槽页({ node: { root: '/project', id: 'N8', 当前版: 1 }, active: true, renderDetail: part => part });
  assert.equal(组件.props.目标.单节点, '1');
  hooks.length = 0;
  const 渲染 = () => { index = 0; return 组件.type(组件.props); };
  const 初 = 渲染();
  assert.equal(初.props.className, 'bpp-slots');
  hooks[0] = { 节点们: [{ 编号: 'N8', 插件们: [], 不要们: [] }], 目录: [] };
  const 后 = 渲染();
  const 路径 = 视图 => {
    const 面板 = 视图.children[2], 详细 = 面板.children[1], 编辑区 = 详细.children[0];
    return [视图.type, 面板.type, 详细.type, 详细.props.className, 编辑区];
  };
  assert.equal(路径(初).at(-1), 'file');
  assert.deepEqual(路径(初), 路径(后));
});

function 编辑器(库存, 初值 = {}) {
  const window = new EventTarget();
  const timers = new Set(), hooks = [], 写入 = [];
  let cursor, mounted;
  const React = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useSyncExternalStore: (_, get) => get(),
    useState(initial) {
      const i = cursor++;
      if (!(i in hooks)) hooks[i] = typeof initial === 'function' ? initial() : initial;
      return [hooks[i], value => { hooks[i] = value; }];
    },
    useRef(value) { return hooks[cursor++] ||= { current:value }; },
    useEffect(effect, deps) {
      const i = cursor++, old = hooks[i];
      if (old && !deps.some((x, j) => x !== old.deps[j])) return;
      hooks[i] = { deps };
      mounted.push(() => { old?.cleanup?.(); hooks[i].cleanup = effect(); });
    },
  };
  window.__ModuleLoader__ = { load:entry => entry.factory(() => React) };
  const 条编辑 = runInNewContext(页 + '\nglobalThis.测试编辑;', {
    window, 译: x => x,
    localStorage: { getItem:k => 库存.get(k) || null, setItem:(k,v) => 库存.set(k,v), removeItem:k => 库存.delete(k) },
    setTimeout: fn => { timers.add(fn); return fn; }, clearTimeout: fn => timers.delete(fn),
  });
  const props = { active:true, 草稿键:'测试排期', 边:'prompt', 保存名:'保存', 插槽指纹:'当前',
    项:{ 插:{ 标题:'项目预算', 钩们:[{ 时机:'start' }], 字们:[{ 文件:'预算.md', 文:'检查预算' }] } },
    存: async x => { 写入.push(x); return true; }, ...初值 };
  function 渲染(变化 = {}) {
    cursor = 0;
    mounted = [];
    const 页面 = 条编辑({ ...props, ...变化 });
    mounted.forEach(run => run());
    return 页面;
  }
  const 填 = 文 => {
    正文框(渲染()).props.onChange({ target:{ value:文 } });
    渲染();
  };
  const 等待 = async () => {
    for (const timer of [...timers]) { timers.delete(timer); await timer(); }
    await new Promise(setImmediate);
  };
  return { window, 写入, 渲染, 填, 等待 };
}

test('个人高级插槽合并自动保存、切页立即写，项目覆盖层保持手动保存', async () => {
  const 库存 = new Map();
  const 个人 = 编辑器(库存);
  个人.填('先检查');
  个人.填('先检查项目预算');
  assert.equal(库存.size, 1);
  await 个人.等待();
  assert.equal(个人.写入.length, 1);
  assert.equal(个人.写入[0].字们['预算.md'], '先检查项目预算');
  assert.equal(个人.写入[0].基于, '当前');
  assert.equal(个人.写入[0].自动, true);
  assert.equal(库存.size, 0);
  个人.填('检查项目预算和里程碑');
  个人.渲染({ active:false });
  assert.equal(个人.写入.length, 2);
  await 个人.等待();
  assert.equal(库存.size, 0);
  const 项目 = 编辑器(库存, { 插槽指纹:undefined });
  项目.填('只在这个项目中改');
  项目.渲染({ active:false });
  await 项目.等待();
  assert.equal(项目.写入.length, 0);
  assert.equal(库存.size, 0);
});

test('高级插槽草稿重开可取回，有并发冲突时停止自动保存', async () => {
  const 库存 = new Map();
  编辑器(库存).填('检查分项预算');
  const 重开 = 编辑器(库存, { 插槽指纹:'已被其他窗口修改' });
  const 页面 = 重开.渲染();
  assert.ok(页面.children.some(x => x?.props?.role === 'alert'));
  assert.equal(正文框(页面).props.value, '检查分项预算');
  重开.填('继续整理分项预算');
  await 重开.等待();
  assert.equal(重开.写入.length, 0);
  assert.equal(库存.size, 1);
});
