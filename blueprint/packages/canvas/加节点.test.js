import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { 译 } from '../../../viewer/界面语言.js';
import { Agent按类型, 外部Agent们 } from '../defaults/src/外部agent/目录.js';
import { 类型选项们, 内置们, 落在哪张, 加节点要, 加在哪, 排大师, 有星, 描述Of, 外部可选, 预计编号, 换类型要, 能换类型, 家Of, 分家, 起始档, 模型名Of, 导入卡位置 } from './加节点.js';

test('左边：dsh、Codex、Claude Code 并列（11-30）；Codex／Claude Code 照旧「Agent 选择」里开启且就绪才有；spark、plan 进 dsh 的列表，是系统自带的两种', () => {
  const 们 = 类型选项们();
  assert.deepEqual(们.map(x => x.键), ['run'])
  assert.deepEqual(们.map(x => x.名), ['dsh']);
  assert.match(们[0].说, /默认通用/);
  assert.deepEqual(类型选项们({ 外部们: [{ 键: 'codex' }] }).map(x => x.键), ['run', 'codex'], '开了一个：两张');
  assert.deepEqual(类型选项们({ 外部们: [{ 键: 'codex' }, { 键: 'claude_code' }] }).map(x => x.键), ['run', 'codex', 'claude-code'], '都开了：三张');
  assert.deepEqual(类型选项们({ 外部们: [{ 键: 'antigravity' }, { 键: 'claude_code' }, { 键: 'pi' }] }).map(x => x.名), ['dsh', 'Claude Code', 'Google Antigravity', 'Pi']);
  assert.deepEqual(类型选项们({ 外部们: [] }, 'codex').map(x => x.键), ['run', 'codex'], '改一个本来就是 Codex 的节点：开关关着也给它那张');
  assert.deepEqual([落在哪张('专家', 'spark'), 落在哪张('专家', 'plan'), 落在哪张('专家', '建模大师'), 落在哪张('codex'), 落在哪张('claude-code'), 落在哪张('普通'), 落在哪张()],
    ['run', 'run', 'run', 'codex', 'claude-code', 'run', 'run']);
  assert.deepEqual(内置们().map(x => x.题), ['spark（想清楚）', 'plan（计划清楚）']);
  assert.ok(类型选项们({ 外部们: [{ 键: 'codex' }, { 键: 'claude_code' }] }).every(x => x.说 && x.题 && !/Chief|Owner|Worker|Platform/.test(x.说)));
  assert.ok(们.every(x => !/superagent|总管/.test(x.名 + x.题 + x.说)));
  assert.ok(加节点要(null, { 类型: '专家', 大师: 'plan', 名字: '' }).错);
});

test('卡上那一行描述不再另写：取关键信息第一行；外部的带上选的模型；方案里的一项照旧带描述', () => {
  assert.equal(描述Of('\n  做每一关的地图\n边界：只做地图'), '做每一关的地图');
  assert.equal(描述Of(''), '');
  const 要 = 加节点要('N1', { 类型: 'codex', 名字: '美术', 关键信息: '重做模型\n用 Blender', 外部模型: { model: 'gpt-5', effort: 'high' } });
  assert.deepEqual([要.描述, 要.外部模型], ['重做模型', { model: 'gpt-5', effort: 'high' }]);
  assert.equal('外部模型' in 加节点要('N1', { 类型: 'codex', 名字: '美术', 外部模型: { model: '' } }), false, '没选模型就照它自己的默认');
  assert.equal('外部模型' in 加节点要('N1', { 类型: '普通', 名字: 'x', 外部模型: { model: 'gpt-5' } }), false);
  assert.equal(加节点要('N1', { 类型: '普通', 名字: 'x', 描述: ' 方案里写的 ', 关键信息: '别的' }).描述, '方案里写的');
});

test('交出去的那一份：上一层（null＝根）、类型、名字、描述、关键信息；专家带大师；缺东西说缺什么', () => {
  assert.deepEqual(加节点要(null, { 类型: '普通', 名字: ' 游戏 ', 关键信息: '低多边形' }),
    { 动作: '加节点', 上一层: null, 类型: '普通', 名字: '游戏', 描述: '低多边形', 关键信息: '低多边形' });
  assert.deepEqual(加节点要('N1', { 类型: '专家', 大师: '建模大师', 名字: '炮塔' }),
    { 动作: '加节点', 上一层: 'N1', 类型: '专家', 名字: '炮塔', 描述: '', 关键信息: '', 大师: '建模大师' });
  assert.ok(加节点要('N1', { 类型: '专家', 名字: '炮塔' }).错);
  assert.ok(加节点要('N1', { 类型: '普通', 名字: '  ' }).错);
  assert.ok(加节点要('N1', { 名字: 'x' }).错);
});

test('面板标题：最上面一排新开，或接在谁后面', () => {
  assert.equal(加在哪(null), '新开一个节点');
  assert.equal(加在哪('N1', '游戏'), '接在「游戏」后面');
});

test('大师列表：系统自带的（plan 在里面）排最上面，其余照原来的先后；选 plan 交出去就是 专家 + 大师 plan', () => {
  const 们 = 排大师([{ 名: '建模大师' }, { 名: 'plan', 系统: true }, { 名: '剧情大师' }]);
  assert.deepEqual(们.map(x => x.名), ['plan', '建模大师', '剧情大师']);
  assert.deepEqual(排大师(undefined), []);
  const 要 = 加节点要(null, { 类型: '专家', 大师: 'plan', 名字: '规划' });
  assert.equal(要.类型, '专家');
  assert.equal(要.大师, 'plan');
});


test('大师星标：带星的排最上面；没动过都不带（plan 11-24 起不在专家目录里）；动过照你的', () => {
  const 们 = [{ 名: '建模大师' }, { 名: '视觉设计', 系统: true }, { 名: '剧情大师' }];
  assert.equal(有星({}, '建模大师'), false);
  assert.deepEqual(排大师(们, { 剧情大师: true }).map(x => x.名), ['剧情大师', '视觉设计', '建模大师']);
  assert.deepEqual(排大师(们, { 建模大师: true, 剧情大师: true }).map(x => x.名), ['建模大师', '剧情大师', '视觉设计']);
});

test('继承上下文：只有接在某个节点后面、开关开着才带上', () => {
  assert.equal(加节点要('N1', { 类型: '普通', 名字: '甲', 继承上下文: true }).继承上下文, true);
  assert.equal('继承上下文' in 加节点要('N1', { 类型: '普通', 名字: '甲' }), false);
  assert.equal('继承上下文' in 加节点要(null, { 类型: '普通', 名字: '甲', 继承上下文: true }), false);
});

const 表单源码 = (readFileSync(new URL('../../../viewer/外部会话选择.js', import.meta.url), 'utf8') + '\n' + readFileSync(new URL('./加节点.js', import.meta.url), 'utf8'))
  .replace(/^import .*$/gm, '').replace(/^export /gm, '');

const h = (type, props, ...children) => ({ type, props: props || {}, children: children.flat(Infinity).filter(x => x != null && x !== false) });

function 画表单(目标, 选项 = null, { 项目路径, fetch, 打开Agent管理 } = {}) {
  const 状态 = [选项], 引用 = [], 提交们 = [];
  let 下标 = 0, 引用下标 = 0;
  const React = {
    useState(初) {
      const i = 下标++;
      if (!(i in 状态)) 状态[i] = typeof 初 === 'function' ? 初() : 初;
      return [状态[i], 值 => { 状态[i] = typeof 值 === 'function' ? 值(状态[i]) : 值; }];
    },
    useRef: current => 引用[引用下标++] ||= { current }, useEffect() {}, useLayoutEffect() {},
  };
  const 表单 = runInNewContext(表单源码 + '\n加节点表单;', { React, h, 译, 类型字: { 普通: 'agent' }, Agent按类型, 外部Agent们, URLSearchParams,
    AbortController, setTimeout, clearTimeout, fetch });
  return {
    提交们,
    画() {
      下标 = 引用下标 = 0;
      return 表单({ 目标, 项目路径, 提交: 要 => { 提交们.push(要); return 'N2'; }, 关() {}, 打开Agent管理, 清草稿() {} });
    },
  };
}

function 找(节点, 匹配) {
  if (!节点 || typeof 节点 !== 'object') return undefined;
  if (匹配(节点)) return 节点;
  for (const 孩子 of 节点.children) {
    const 找到 = 找(孩子, 匹配);
    if (找到) return 找到;
  }
}

test('卡片列表底部的小加号直接打开 Agent 管理', () => {
  let 打开次数 = 0;
  const { 画, 提交们 } = 画表单({ 上一层: 'N1' }, { 外部们: [] }, { 打开Agent管理: () => 打开次数++ });
  const 列表 = 找(画(), n => n.props.className === 'bpc-add-kinds');
  const 设置 = 列表.children.at(-1);
  assert.equal(设置.props['aria-label'], 'Agent 管理');
  assert.equal(设置.props.type, 'button');
  assert.ok(设置.props.className.split(' ').includes('bpc-add'));
  assert.deepEqual(设置.children, ['+']);
  设置.props.onClick();
  assert.equal(打开次数, 1);
  assert.deepEqual(提交们, []);
});

const 有字的按钮 = (树, 字) => 找(树, n => n.type === 'button' && (n.children.includes(字) || n.children.some(c => c?.type === 'b' && c.children.includes(字))));
const 提交表单 = 树 => 找(树, n => n.type === 'form').props.onSubmit({ preventDefault() {} });
const 本机导入来源 = [{ key: 'codex', 名: 'Codex', 范围: 'local' }, { key: 'pi', 名: 'Pi', 范围: 'local-and-blueprint' }];

test('导入卡始终贴在起始节点上方，节点靠近画布边缘时也保持相对位置', () => {
  assert.deepEqual(导入卡位置({ l: 54, t: 247 }, 200, 88, 264), { 左: 54, 上: 143 });
  assert.deepEqual(导入卡位置({ l: -8, t: 40 }, 200, 88), { 左: -8, 上: -64 });
  assert.equal(导入卡位置(null, 200, 88), null);
  assert.equal(导入卡位置({ l: 54, t: 247 }, 200, 0), null);
});

test('缩小图纸时导入卡向左让出选项列和连线的空间', () => {
  const 列左 = 270, 预留 = 36, 卡宽 = 200;
  const 位 = 导入卡位置({ l: 70, t: 224 }, 卡宽, 88, 列左 - 预留);
  assert.equal(位.上, 120);
  assert.equal(列左 - (位.左 + 卡宽), 预留);
});

test('从加号导入旧对话，保留选中的母节点位置', async () => {
  const 目标 = { 上一层: 'N7', 名字: '声音 · 雨夜上海' };
  const 请求们 = [];
  const 设置 = { 项目路径: '/projects/雨夜上海', fetch: async url => {
    const 问 = Object.fromEntries(new URLSearchParams(url.split('?')[1]));
    请求们.push(问);
    if (问.导入来源) return { json: async () => ({ ok: true, value: 本机导入来源 }) };
    return { json: async () => ({ ok: true, value: { 会话们: [{ id: 'old-thread', title: '雨声素材' }], 更多: false } }) };
  } };
  const { 画, 提交们 } = 画表单(目标, { 导入会话: true }, 设置);
  const 卡片 = 找(画(), n => n.props.className === 'bpc-add-kinds');
  const 导入卡 = 有字的按钮(卡片, '导入旧对话');
  assert.equal(卡片.children[1], 导入卡);
  assert.equal(导入卡.props['data-import-card'], '');
  assert.equal(卡片.children[2].props.role, 'separator');
  导入卡.props.onClick();
  assert.equal(有字的按钮(画(), '导入为新节点').props.disabled, true);
  await new Promise(setImmediate);
  assert.deepEqual(请求们[0], { 项目: 设置.项目路径, 导入来源: '1' });
  assert.deepEqual(请求们[1], { 项目: 设置.项目路径, 外部会话: 'codex', 页: '0' });
  const 来源 = 找(画(), n => n.type === 'select');
  assert.deepEqual(Array.from(来源.children, 项 => 项.props.value), ['codex', 'pi']);
  assert.equal(有字的按钮(画(), '导入为新节点').props.disabled, true);
  const 对话列表 = 找(画(), n => n.props.className === 'bpc-import-list');
  assert.equal(对话列表.type, 'ul');
  const 对话行 = () => 找(画(), n => n.props.className === 'bpc-import-session');
  assert.equal(对话行().children[0].children[0], '雨声素材');
  对话行().props.onClick();
  assert.equal(对话行().props['aria-pressed'], true);
  assert.equal(有字的按钮(画(), '导入为新节点').props.disabled, false);
  await 提交表单(画());
  assert.deepEqual({ ...提交们[0] }, { 动作: '导入外部会话', 上一层: 'N7', 来源: 'codex', id: 'old-thread' });
  assert.equal(有字的按钮(画表单({ ...目标, 模板预览: true }, { 导入会话: true }, 设置).画(), '导入旧对话'), undefined);
  assert.equal(有字的按钮(画表单(目标, {}, 设置).画(), '导入旧对话'), undefined);
});

test('搜索外部会话后从第一页加载，追加结果不丢选中的对话', async () => {
  const 请求们 = [];
  const { 画 } = 画表单({ 上一层: 'N7' }, { 导入会话: true }, {
    项目路径: '/projects/雨夜上海',
    fetch: async url => {
      const 问 = Object.fromEntries(new URLSearchParams(url.split('?')[1]));
      if (问.导入来源) return { json: async () => ({ ok: true, value: 本机导入来源 }) };
      请求们.push(问);
      const 会话们 = 问.搜索 ? [{ id: `result-${问.页}`, title: `上海历史 ${问.页}` }] : [{ id: 'recent', title: '最近的对话' }];
      return { json: async () => ({ ok: true, value: { 会话们, 更多: 问.页 === '0' } }) };
    },
  });
  有字的按钮(画(), '导入旧对话').props.onClick();
  await new Promise(setImmediate);
  const 搜索框 = () => 找(画(), n => n.props.type === 'search');
  搜索框().props.onChange({ target: { value: '上' } });
  搜索框().props.onChange({ target: { value: '上海' } });
  assert.equal(搜索框().props.value, '上海');
  await new Promise(resolve => setTimeout(resolve, 220));
  assert.deepEqual(请求们.map(问 => [问.搜索, 问.页]), [[undefined, '0'], ['上海', '0']]);
  const 列表 = () => 找(画(), n => n.props.className === 'bpc-import-list');
  列表().children[0].children[0].props.onClick();
  有字的按钮(画(), '加载更多对话').props.onClick();
  await new Promise(setImmediate);
  assert.deepEqual([请求们[2].搜索, 请求们[2].页], ['上海', '1']);
  assert.deepEqual(Array.from(列表().children, 行 => 行.children[0].props['aria-pressed']), [true, false]);
});

test('导入服务未加载时提示重新打开应用', async () => {
  const { 画 } = 画表单({ 上一层: 'N7' }, { 导入会话: true }, {
    项目路径: '/projects/雨夜上海',
    fetch: async () => ({ status: 404, json: async () => { throw new SyntaxError('empty response'); } }),
  });
  有字的按钮(画(), '导入旧对话').props.onClick();
  await new Promise(setImmediate);
  const 提示 = 找(画(), n => n.props.role === 'alert');
  assert.deepEqual(提示.children, ['导入服务未加载。请完全退出并重新打开 DeepSeek Harness。']);
  assert.equal(有字的按钮(画(), '导入为新节点').props.disabled, true);
});

test('分割线区分对话分支与新建节点，分支默认沿用母节点 Agent 和模型', async () => {
  const { 画, 提交们 } = 画表单({ 上一层: 'N1', 上一层类型: '专家', 名字: '学校与昌国路' });
  const 初 = 画();
  const 卡片 = 找(初, n => n.props.className === 'bpc-add-kinds');
  const 列表 = 找(初, n => n.props.className === 'bpc-add-masters');
  const 分支 = 有字的按钮(卡片, '新建对话分支');
  assert.ok(分支);
  assert.equal(初.props['data-has-branch'], '');
  assert.equal(卡片.children[0], 分支);
  const 分割线 = 卡片.children.filter(x => x.props.role === 'separator');
  assert.deepEqual(分割线, [卡片.children[1]]);
  assert.deepEqual(分割线[0].children, ['新建节点']);
  assert.equal(卡片.children[2], 有字的按钮(卡片, 'DeepSeek Harness'));
  assert.equal(列表.children[0].children[0], 有字的按钮(列表, '通用'));
  assert.equal(有字的按钮(列表, '新建对话分支'), undefined);
  assert.equal(找(初, n => n.props.role === 'switch'), undefined);
  有字的按钮(列表, '通用').props.onClick();
  const 普通表单 = 画();
  找(普通表单, n => n.type === 'textarea').props.onChange({ target: { value: '普通节点的说明' } });
  找(普通表单, n => n.type?.name === '节点模型块').props.set选({ provider: 'deepseek', model: 'example-model' });
  有字的按钮(画(), '新建对话分支').props.onClick();
  const 填写 = 画();
  const 标题 = 找(填写, n => n.type === 'header');
  assert.equal(有字的按钮(填写, '新建对话分支').props['aria-pressed'], true);
  assert.equal(标题.children[0].children[0], '新建对话分支');
  assert.equal(找(填写, n => n.type === 'input').props.value, 'N1.1');
  assert.equal(找(填写, n => n.type === 'select').props.value, '普通');
  assert.equal(找(填写, n => n.type === 'textarea'), undefined);
  const 模型栏 = 找(填写, n => n.type?.name === '节点模型块');
  assert.equal(模型栏.props.只选模型, true);
  assert.equal(模型栏.props.默认项, '沿用母节点模型');
  assert.equal(模型栏.props.选, null, '普通节点表单选过的模型不进入分支');
  assert.equal(提交们.length, 0);
  await 提交表单(填写);
  assert.deepEqual({ ...提交们[0] }, { 动作: '新建对话分支', 上一层: 'N1', 类型: '普通' });
});

test('分支按母节点编号，已改名的分支算在内，手填名字会保留', async () => {
  const 节点们 = [{ node_id: 'N1', 名字: '学校与昌国路' },
    { node_id: 'N2', 上一层: 'N1', 名字: '街区方案' },
    { node_id: 'N3', 上一层: 'N2', 名字: 'N1.9', 分支: true },
    { node_id: 'N4', 上一层: 'N1', 名字: 'N1.9', 灰: true }];
  const { 画, 提交们 } = 画表单({ 上一层: 'N1', 名字: '学校与昌国路', 节点们 });
  有字的按钮(画(), '新建对话分支').props.onClick();
  const 输入 = () => 找(画(), n => n.type === 'input');
  assert.equal(输入().props.value, 'N1.1');
  节点们.push({ node_id: 'N5', 上一层: 'N1', 名字: '第一分支改名', 分支: true });
  assert.equal(输入().props.value, 'N1.2');
  节点们.push({ node_id: 'N6', 上一层: 'N1', 名字: 'N1.4', 分支: true });
  assert.equal(输入().props.value, 'N1.5');
  输入().props.onChange({ target: { value: '我自己的分支名' } });
  节点们.push({ node_id: 'N7', 上一层: 'N1', 名字: 'N1.5', 分支: true });
  assert.equal(输入().props.value, '我自己的分支名');
  await 提交表单(画());
  assert.equal(提交们[0].名字, '我自己的分支名');
});

test('从对话分支切回 DeepSeek Harness 再选通用，使用普通节点表单', async () => {
  const { 画, 提交们 } = 画表单({ 上一层: 'N1' });
  有字的按钮(画(), '新建对话分支').props.onClick();
  有字的按钮(画(), 'DeepSeek Harness').props.onClick();
  有字的按钮(画(), '通用').props.onClick();
  const 名字 = 找(画(), n => n.type === 'input');
  assert.equal(名字.props.value, '');
  名字.props.onChange({ target: { value: '接下来的工作' } });
  await 提交表单(画());
  assert.equal('继承上下文' in 提交们[0], false);
});

test('没有支持继承的母节点、编辑既有节点或预览模板时不提供对话分支', () => {
  for (const 目标 of [{ 上一层: null }, { 上一层: 'N1', 方案: {} }, { 上一层: 'N1', 模板预览: true }]) {
    const { 画 } = 画表单(目标);
    const 面板 = 画();
    assert.equal(有字的按钮(面板, '新建对话分支'), undefined);
    assert.equal(找(面板, n => n.props.role === 'separator'), undefined);
  }
  const { 画 } = 画表单({ 上一层: 'N1', 换类型: { 编号: 'N2', 初: { 类型: '普通', 名字: '现有节点' } } });
  assert.equal(有字的按钮(画(), '新建对话分支'), undefined);
});

test('外置对话分支默认沿用母节点的执行者，母节点 Agent 未启用时仍然可以选择', async () => {
  for (const 类型 of ['codex', 'claude-code', 'antigravity', 'pi']) {
    const 外部当前模型 = { model: 'reported-model', effort: 'medium' }, 外部模型 = { model: 'stored-model', effort: 'high' };
    const 节点们 = [{ node_id: 'N1', 外部当前模型, 外部模型 }];
    const { 画, 提交们 } = 画表单({ 上一层: 'N1', 上一层类型: 类型, 名字: '外置母节点', 节点们 }, { 外部们: [] });
    有字的按钮(画(), '新建对话分支').props.onClick();
    const 表单 = 画();
    assert.equal(找(表单, n => n.type === 'textarea'), undefined);
    const Agent栏 = 找(表单, n => n.type === 'select');
    assert.equal(Agent栏.props.value, 类型);
    assert.deepEqual(Agent栏.children.map(n => n.props.value), ['普通', 类型]);
    const 模型栏 = 找(表单, n => n.type?.name === '外部模型选择');
    assert.equal(模型栏.props.只选模型, true);
    assert.equal(模型栏.props.继承模型, 外部当前模型);
    assert.equal(模型栏.props.继承设置, 外部模型);
    await 提交表单(表单);
    assert.deepEqual({ ...提交们[0] }, { 动作: '新建对话分支', 上一层: 'N1', 类型 });
  }
});

test('切换对话分支的 Agent 会清空原 Agent 的模型选择，并提交新 Agent 的选定模型', async () => {
  for (const 类型 of ['普通', 'codex', 'pi']) {
    const { 画, 提交们 } = 画表单({ 上一层: 'N48', 上一层类型: 'claude-code', 名字: '故事与人' },
      { 外部们: [{ 键: 'codex' }, { 键: 'pi' }] });
    有字的按钮(画(), '新建对话分支').props.onClick();
    找(画(), n => n.type?.name === '外部模型选择').props.set选({ model: 'claude-model' });
    const Agent栏 = 找(画(), n => n.type === 'select');
    assert.deepEqual(Agent栏.children.map(n => n.props.value), ['普通', 'codex', 'claude-code', 'pi']);
    Agent栏.props.onChange({ target: { value: 类型 } });
    const 表单 = 画(), 外部 = 类型 !== '普通';
    const 模型栏 = 找(表单, n => n.type?.name === (外部 ? '外部模型选择' : '节点模型块'));
    assert.equal(模型栏.props.选, null);
    if (外部) assert.equal(模型栏.props.继承模型, undefined);
    else assert.equal(模型栏.props.默认项, '跟项目设置');
    const 模型 = 外部 ? { model: 'external-model' } : { provider: 'deepseek', model: 'internal-model' };
    模型栏.props.set选(模型);
    await 提交表单(画());
    const { 模型: 内置模型, 外部模型, ...要 } = 提交们[0];
    assert.deepEqual(要, { 动作: '新建对话分支', 上一层: 'N48', 类型 });
    assert.deepEqual({ ...(外部 ? 外部模型 : 内置模型) }, 模型);
    assert.equal(外部 ? 内置模型 : 外部模型, undefined);
  }
});

test('对话分支显示 Pi 母节点的实际模型和只读思考强度，切换模型才写入选择', async () => {
  const 请求们 = [], 状态 = [];
  let 下标 = 0, 初次 = true, 所选 = null;
  const React = {
    useState(初) {
      const i = 下标++;
      if (!(i in 状态)) 状态[i] = 初;
      return [状态[i], 值 => { 状态[i] = 值; }];
    },
    useEffect(读) { if (初次) 读(); },
  };
  const fetch = async 路 => {
    请求们.push(路);
    return { json: async () => ({ ok: true, value: { pi: {
      当前: { model: 'provider/example', effort: 'medium' },
      模型们: [{ id: 'provider/example', 名字: 'Example' }],
    } } }) };
  };
  const 模型块 = runInNewContext(表单源码 + '\n外部模型选择;', { React, h, 译, Agent按类型, fetch });
  const 画 = () => {
    下标 = 0;
    const 树 = 模型块({ 类型: 'pi', 选: 所选, set选: 值 => { 所选 = 值; }, 可选: true, 只选模型: true,
      继承模型: { model: 'provider/historical', effort: 'high' }, 项目路径: '/blueprint project' });
    初次 = false;
    return 树;
  };
  assert.equal(找(画(), n => n.type === 'select').props.disabled, true);
  await new Promise(setImmediate);
  assert.deepEqual(请求们, ['/studio/api/subagents/models?agent=pi&project=%2Fblueprint%20project']);
  const 树 = 画(), 下拉 = 找(树, n => n.type === 'select');
  assert.equal(下拉.props.disabled, false);
  assert.equal(下拉.props.value, 'provider/historical');
  assert.deepEqual(下拉.children.map(n => n.props.value), ['provider/historical', 'provider/example']);
  const 思考栏 = 找(树, n => n.type === 'label' && n.children[0]?.children.includes('思考强度')).children[1];
  assert.equal(思考栏.props.value, 'high');
  assert.equal(思考栏.props.disabled, true);
  assert.equal(所选, null);
  下拉.props.onChange({ target: { value: 'provider/example' } });
  assert.deepEqual({ ...所选 }, { model: 'provider/example' });
});

test('新建 Pi 显示实际模型和思考强度，只改思考档不会固定模型', async () => {
  const 请求们 = [], 状态 = [];
  let 下标 = 0, 初次 = true, 所选 = { model: '', effort: '' };
  const React = {
    useState(初) {
      const i = 下标++;
      if (!(i in 状态)) 状态[i] = 初;
      return [状态[i], 值 => { 状态[i] = 值; }];
    },
    useEffect(读) { if (初次) 读(); },
  };
  const fetch = async 路 => {
    请求们.push(路);
    return { json: async () => ({ ok: true, value: { pi: {
      当前: { model: 'company/first', effort: 'medium' },
      模型们: [
        { id: 'company/first', 名字: 'Test First', 档们: ['off', 'medium', 'high'] },
        { id: 'company/second', 名字: 'Test Second', 档们: ['off'], 默认档: 'off' },
      ],
    } } }) };
  };
  const 模型块 = runInNewContext(表单源码 + '\n外部模型选择;', { React, h, 译, Agent按类型, fetch });
  const 画 = () => {
    下标 = 0;
    const 树 = 模型块({ 类型: 'pi', 选: 所选, set选: 值 => { 所选 = 值; }, 可选: true });
    初次 = false;
    return 树;
  };
  assert.equal(找(画(), n => n.type === 'select').props.disabled, true);
  await new Promise(setImmediate);
  assert.deepEqual(请求们, ['/studio/api/subagents/models?agent=pi']);
  const 下拉 = 名 => 找(画(), n => n.type === 'label' && n.children[0]?.children.includes(名)).children[1];
  const 值们 = 名 => 下拉(名).children.map(n => n.props.value);
  const 选 = (名, value) => 下拉(名).props.onChange({ target: { value } });
  assert.equal(下拉('模型').props.value, 'company/first');
  assert.equal(下拉('思考强度').props.value, 'medium');
  assert.deepEqual(值们('模型'), ['company/first', 'company/second']);
  assert.deepEqual(值们('思考强度'), ['off', 'medium', 'high']);
  assert.deepEqual({ ...所选 }, { model: '', effort: '' });
  选('思考强度', 'high');
  assert.deepEqual({ ...所选 }, { model: '', effort: 'high' });
  选('模型', 'company/second');
  assert.deepEqual(值们('思考强度'), ['off']);
  assert.equal(下拉('思考强度').props.value, 'off');
  assert.deepEqual({ ...所选 }, { model: 'company/second', effort: '' });
});

test('新建其他外置节点也显示它们实际开启的模型和思考强度', async () => {
  for (const 类型 of ['codex', 'claude-code', 'antigravity']) {
    const { key } = Agent按类型[类型], 目录 = { 当前: { model: 'reported-model', effort: 'high' }, 模型们: [] };
    const 状态 = [];
    let 下标 = 0, 初次 = true;
    const React = {
      useState(初) { const i = 下标++; if (!(i in 状态)) 状态[i] = 初; return [状态[i], 值 => { 状态[i] = 值; }]; },
      useEffect(读) { if (初次) 读(); },
    };
    const fetch = async 路 => {
      assert.equal(路, '/studio/api/subagents/models?agent=' + key);
      return { json: async () => ({ ok: true, value: { [key]: 目录 } }) };
    };
    const 模型块 = runInNewContext(表单源码 + '\n外部模型选择;', { React, h, 译, Agent按类型, fetch });
    const 画 = () => { 下标 = 0; return 模型块({ 类型, 可选: true, set选() { assert.fail('显示实际设置不应写入选择'); } }); };
    画(); 初次 = false;
    await new Promise(setImmediate);
    const 树 = 画();
    const 下拉 = 名 => 找(树, n => n.type === 'label' && n.children[0]?.children.includes(名)).children[1];
    assert.equal(下拉('模型').props.value, 'reported-model');
    assert.equal(下拉('思考强度').props.value, 'high');
    assert.equal(下拉('模型').props.disabled, true);
    assert.equal(下拉('思考强度').props.disabled, true);
  }
});

test('新建 Codex 在同一个菜单里列出原生和 Magpie 模型', async () => {
  const 原生 = [{ id: 'gpt-6.3', 名字: 'GPT-6.3', 档们: ['high'] }, { id: 'gpt-6.2', 名字: 'GPT-6.2', 档们: ['medium', 'high'] }];
  const Magpie = 原生.map(row => ({ ...row, id: 'magpie:codex/' + row.id, 来源: 'magpie' }));
  const 目录 = { 当前: { model: Magpie[1].id, effort: 'high' }, 模型们: [...原生, ...Magpie] };
  let 所选;
  const React = { useState: initial => [initial === null ? 目录 : initial, () => {}], useEffect() {} };
  const 模型块 = runInNewContext(表单源码 + '\n外部模型选择;', { React, h, 译, Agent按类型 });
  const 树 = 模型块({ 类型: 'codex', 可选: true, set选: 值 => { 所选 = 值; } });
  assert.equal(找(树, n => n.type === 'span' && n.children.includes('模型来源')), undefined);
  const 下拉 = 找(树, n => n.type === 'select');
  assert.equal(下拉.props.value, Magpie[1].id);
  assert.deepEqual(下拉.children.filter(n => n.type === 'option').map(n => n.props.value), 原生.map(row => row.id));
  const 网关分组 = 下拉.children.find(n => n.type === 'optgroup');
  assert.equal(网关分组.props.label, 'Magpie');
  assert.deepEqual(网关分组.children.map(n => n.props.value), Magpie.map(row => row.id));
  下拉.props.onChange({ target: { value: 原生[1].id } });
  assert.deepEqual({ ...所选 }, { model: 原生[1].id, effort: '' });
});

test('Antigravity 换模型先等待新模型报告，再显示它的思考档', async () => {
  const 状态 = [], 副作用 = [], 请求们 = [];
  let 下标 = 0, 副作用下标 = 0, 所选;
  const React = {
    useState(初) { const i = 下标++; if (!(i in 状态)) 状态[i] = 初; return [状态[i], 值 => { 状态[i] = 值; }]; },
    useEffect(做, 依赖) {
      const i = 副作用下标++, 旧 = 副作用[i];
      if (旧 && 依赖.every((项, j) => 项 === 旧.依赖[j])) return;
      旧?.清理?.(); 副作用[i] = { 依赖, 清理: 做() };
    },
  };
  const fetch = async 路 => {
    请求们.push(路);
    const 切换 = 路.endsWith('&model=gemini-other');
    return { json: async () => ({ ok: true, value: { antigravity: {
      当前: { model: 切换 ? 'gemini-other' : 'gemini-current', effort: 切换 ? 'off' : 'high' },
      档们: 切换 ? ['off'] : ['high', 'medium'], 模型们: [{ id: 'gemini-current' }, { id: 'gemini-other' }],
    } } }) };
  };
  const 模型块 = runInNewContext(表单源码 + '\n外部模型选择;', { React, h, 译, Agent按类型, fetch });
  const 下拉 = 名 => {
    下标 = 0; 副作用下标 = 0;
    const 树 = 模型块({ 类型: 'antigravity', 可选: true, 选: 所选, set选: 值 => { 所选 = 值; } });
    return 找(树, n => n.type === 'label' && n.children[0]?.children.includes(名)).children[1];
  };
  下拉('模型');
  await new Promise(setImmediate);
  assert.equal(下拉('思考强度').props.value, 'high');
  下拉('模型').props.onChange({ target: { value: 'gemini-other' } });
  assert.equal(下拉('思考强度').props.value, '');
  assert.equal(下拉('思考强度').props.disabled, true);
  await new Promise(setImmediate);
  assert.equal(下拉('思考强度').props.value, 'off');
  assert.deepEqual(请求们, ['/studio/api/subagents/models?agent=antigravity', '/studio/api/subagents/models?agent=antigravity&model=gemini-other']);
});

test('Pi 新建节点和编辑节点只保存改过的模型设置', async () => {
  const 新建 = 画表单({ 上一层: 'N1' }, { 外部们: [{ 键: 'pi' }] });
  有字的按钮(新建.画(), 'Pi').props.onClick();
  const 表单 = 新建.画();
  找(表单, n => n.type === 'input').props.onChange({ target: { value: '材质核查' } });
  const 外模型栏 = 树 => 找(树, n => n.type?.name === '外部模型选择');
  外模型栏(表单).props.set选({ model: '', effort: 'medium' });
  await 提交表单(新建.画());
  assert.deepEqual({ ...新建.提交们[0].外部模型 }, { model: '', effort: 'medium' });
  const 已选 = { model: 'company/first', effort: 'high' };
  const 编辑 = 画表单({ 换类型: { 编号: 'N2', 初: { 类型: 'pi', 名字: '材质核查', 外部模型: 已选 } } }, { 外部们: [{ 键: 'pi' }] });
  const 选择 = 外模型栏(编辑.画());
  assert.equal(选择.props.选, 已选);
  选择.props.set选({ model: 'company/second', effort: '' });
  await 提交表单(编辑.画());
  assert.deepEqual(JSON.parse(JSON.stringify(编辑.提交们[0])), { 动作: '改节点', 编号: 'N2', 类型: 'pi', 大师: '', 外部模型: { model: 'company/second', effort: '' } });
});

test('建好后的编号：后台给了照后台；没给照图上最大号加一，灰的不算', () => {
  assert.equal(预计编号([{ 号: 'N1' }, { 号: 'N4' }, { 号: '待定', 灰: true }]), 'N5');
  assert.equal(预计编号([]), 'N0', '空白图上第一个是 N0');
  assert.equal(预计编号([], 'N0'), 'N0', '后台给 N0 也认（11-30）');
  assert.equal(预计编号([{ 号: 'N0' }], 'N1'), 'N1');
  assert.equal(预计编号([{ 号: 'N1' }], 'N7'), 'N7');
  assert.equal(预计编号([{ 号: 'N1' }, { 号: 'N7' }], 'N7'), 'N8');
});

test('外部节点只使用后台给出的可选名单', () => {
  const 选项 = { 外部们: [{ 键: 'codex', 名字: 'Codex' }] };
  assert.equal(外部可选(选项, 'codex'), true);
  assert.equal(外部可选(选项, 'claude-code'), false);
  assert.equal(外部可选({ 外部们: [{ 键: 'claude_code', 名字: 'Claude Code' }] }, 'claude-code'), true);
  assert.equal(外部可选(null, 'codex'), false);
});

test('换类型（11-26）：没开工的才给钮；交出去只带类型和大师（名字、描述不动），没换就提醒，外部的带上选的模型', () => {
  assert.equal(能换类型({ 状态: '没开始' }), true);
  assert.equal(能换类型({ 状态: '交了' }), false);
  assert.equal(能换类型({ 状态: '没开始', 灰: true }), false, '方案里的灰卡在方案里改');
  const 初 = { 类型: '普通', 大师: null, 名字: '关卡' };
  assert.deepEqual(换类型要('N3', 初, { 类型: '专家', 大师: '建模师' }), { 动作: '改节点', 编号: 'N3', 类型: '专家', 大师: '建模师' });
  assert.deepEqual(换类型要('N3', 初, { 类型: 'codex', 外部模型: { model: 'gpt-6-sol', effort: 'high' } }),
    { 动作: '改节点', 编号: 'N3', 类型: 'codex', 大师: '', 外部模型: { model: 'gpt-6-sol', effort: 'high' } });
  assert.ok(换类型要('N3', 初, { 类型: '普通' }).错, '还是原来那种');
  assert.ok(换类型要('N3', { 类型: '专家', 大师: 'plan' }, { 类型: '专家', 大师: 'plan' }).错);
  assert.ok(换类型要('N3', 初, { 类型: '专家' }).错, '专家要挑大师');
  assert.ok(!('名字' in 换类型要('N3', 初, { 类型: 'claude-code' })), '名字没改不带');
  // 面板和新建节点一样，名字、关键信息填好现在的；改了才带上，只改字不换类型也行。
  const 有字 = { ...初, 关键信息: '做三条街' };
  assert.deepEqual(换类型要('N3', 有字, { 类型: '普通', 名字: '关卡', 关键信息: '做三条街\n' }).错 ? 1 : 0, 1, '什么都没改');
  assert.deepEqual(换类型要('N3', 有字, { 类型: '普通', 名字: '街区', 关键信息: '做四条街' }), { 动作: '改节点', 编号: 'N3', 类型: '普通', 大师: '', 名字: '街区', 关键信息: '做四条街' });
  assert.ok(换类型要('N3', 有字, { 类型: '普通', 名字: '  ' }).错, '名字不能空');
});

test('dsh 节点的模型（12-04）：dsh 目录按家分（DeepSeek、GLM、MiniMax、Kimi、其他）；挑了就交 模型，跟项目不带；外部节点不带', () => {
  const 目录 = { groups: [
    { id: 'deepseek-official', name: 'DeepSeek', models: [{ id: 'deepseek-v4-flash', name: 'DeepSeek-V4.1-Flash', reasoning: { efforts: [{ id: 'high' }, { id: 'max' }], defaultEffort: 'high' } }] },
    { id: 'zai', name: 'Z.AI', models: [{ id: 'glm-5.3', reasoning: { efforts: [{ id: 'low' }, { id: 'medium' }], defaultEffort: 'medium' } }] },
    { id: 'minimax-cn', name: 'MiniMax CN', models: [{ id: 'MiniMax-M3' }] },
    { id: 'moonshotai-cn', name: 'Moonshot AI CN', models: [{ id: 'kimi-k3' }] },
    { id: 'my-api', name: '公司网关', models: [{ id: 'glm-5.2' }, { id: 'glm-5.3-flash' }] },
    { id: 'openrouter', name: 'OpenRouter', models: [{ id: 'deepseek/deepseek-v4' }, { id: 'anthropic/claude' }] },
    { id: 'empty', name: '空', models: [] },
  ] };
  assert.deepEqual(目录.groups.map(家Of), ['deepseek', 'glm', 'minimax', 'kimi', 'glm', 'other', 'other']);
  assert.deepEqual(Object.fromEntries(Object.entries(分家(目录)).map(([k, v]) => [k, v.map(g => g.id)])),
    { deepseek: ['deepseek-official'], glm: ['zai', 'my-api'], minimax: ['minimax-cn'], kimi: ['moonshotai-cn'], other: ['openrouter'] }, '没有模型的组不算');
  assert.deepEqual([起始档(目录.groups[0].models[0]), 起始档(目录.groups[1].models[0]), 起始档(目录.groups[1].models[0], 'low'), 起始档(目录.groups[2].models[0])], ['high', 'medium', 'low', '']);
  assert.equal(模型名Of(目录, { provider: 'deepseek-official', model: 'deepseek-v4-flash' }), 'DeepSeek-V4.1-Flash');
  const 选 = { provider: 'zai', model: 'glm-5.3', reasoningEffort: 'medium' };
  assert.deepEqual(加节点要('N1', { 类型: '普通', 名字: 'x', 模型: 选 }).模型, 选);
  assert.deepEqual(加节点要(null, { 类型: '专家', 大师: 'spark', 名字: 'x', 模型: { provider: 'zai', model: 'glm-5.3', reasoningEffort: '' } }).模型, { provider: 'zai', model: 'glm-5.3' });
  assert.equal('模型' in 加节点要('N1', { 类型: '普通', 名字: 'x' }), false, '跟项目');
  assert.equal('模型' in 加节点要('N1', { 类型: 'codex', 名字: 'x', 模型: 选 }), false, '外部节点用外部模型');
  const 初 = { 类型: '普通', 名字: 'x', 关键信息: '', 模型: 选 };
  assert.ok(换类型要('N2', 初, { 类型: '普通', 模型: { ...选 } }).错, '模型没变也算没改');
  assert.deepEqual(换类型要('N2', 初, { 类型: '普通', 模型: null }).模型, null, '改回跟项目');
  assert.deepEqual(换类型要('N2', { ...初, 模型: null }, { 类型: '普通', 模型: 选 }).模型, 选);
  assert.equal('模型' in 换类型要('N2', 初, { 类型: 'codex' }), false, '换成外部节点不带（后台清掉）');
});
