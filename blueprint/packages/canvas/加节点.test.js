import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { 译 } from '../../../viewer/界面语言.js';
import { Agent按类型, 外部Agent们 } from '../defaults/src/外部agent/目录.js';
import { 类型字 } from './台树.js';
import { 分支默认名称, 分支名字上限 } from '../defaults/src/内核/分支命名.js';
import { 类型选项们, 内置们, 落在哪张, 加节点要, 加在哪, 排大师, 有星, 描述Of, 外部可选, 预计编号, 换类型要, 能换类型, 家Of, 分家, 起始档, 模型名Of, 对话操作位置 } from './加节点.js';

test('DeepSeek Harness 和就绪的外部 Agent 并列，已有预设归到自定义节点', () => {
  const 们 = 类型选项们();
  assert.deepEqual(们.map(x => x.键), ['run'])
  assert.deepEqual(们.map(x => x.名), ['dsh']);
  assert.equal(们[0].题, 'DeepSeek Harness');
  assert.deepEqual(类型选项们({ 外部们: [{ 键: 'codex' }] }).map(x => x.键), ['run', 'codex'], '开了一个：两张');
  assert.deepEqual(类型选项们({ 外部们: [{ 键: 'codex' }, { 键: 'claude_code' }] }).map(x => x.键), ['run', 'codex', 'claude-code'], '都开了：三张');
  assert.deepEqual(类型选项们({ 外部们: [{ 键: 'antigravity' }, { 键: 'claude_code' }, { 键: 'pi' }] }).map(x => x.名), ['dsh', 'Claude Code', 'Antigravity', 'Pi']);
  assert.deepEqual(类型选项们({ 外部们: [] }, 'codex').map(x => x.键), ['run', 'codex'], '改一个本来就是 Codex 的节点：开关关着也给它那张');
  assert.deepEqual([落在哪张('专家', 'spark'), 落在哪张('专家', 'plan'), 落在哪张('专家', '建模大师'), 落在哪张('codex', '演示文稿'), 落在哪张('codex'), 落在哪张('claude-code'), 落在哪张('普通'), 落在哪张()],
    ['presets', 'presets', 'presets', 'presets', 'codex', 'claude-code', 'run', 'run']);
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


test('大师星标：带星的排最上面，没动过的默认不带星', () => {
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

function 画表单(目标, 选项 = null, { 项目路径, 项目模型, fetch, 打开Agent管理, 新建自定义节点, 节点标志 } = {}) {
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
  const 表单 = runInNewContext(表单源码 + '\n加节点表单;', { React, h, 译, 类型字, Agent按类型, 外部Agent们, URLSearchParams,
    AbortController, setTimeout, clearTimeout, fetch, 分支默认名称, 分支名字上限 });
  return {
    提交们,
    画() {
      下标 = 引用下标 = 0;
      return 表单({ 目标, 项目路径, 项目模型, 节点标志, 提交: 要 => { 提交们.push(要); return 'N2'; }, 关() {}, 打开Agent管理, 新建自定义节点, 清草稿() {} });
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

const 有字的按钮 = (树, 字) => 找(树, n => n.type === 'button' && (n.children.includes(字)
  || n.children.some(c => (c?.type === 'b' || c?.type === 'span') && c.children.includes(字))));
const 标志Of = 卡 => 卡.children.find(项 => 项.type === 'b')?.props.style?.['--node-agent-logo'];

test('新建节点卡用各自的 Agent 标志，分支按钮使用独立的操作图标', () => {
  const { 画 } = 画表单({ 上一层: 'N1', 上一层类型: 'kimi-code' }, {
    外部们: 外部Agent们.map(项 => ({ 键: 项.executor })),
  }, { 节点标志: 类型 => 类型 });
  for (const [名称, 类型] of [['DeepSeek Harness', '普通'], ...外部Agent们.map(项 => [类型字[项.类型], 项.类型])]) {
    assert.equal(标志Of(有字的按钮(画(), 名称)), `url(${类型})`);
  }
  const 分支 = () => 有字的按钮(画(), '从此节点分支');
  assert.equal(分支().children[0].type, 'svg');
  assert.equal(标志Of(分支()), undefined);
  分支().props.onClick();
  找(画(), n => n.type === 'select').props.onChange({ target: { value: 'codex' } });
  assert.equal(标志Of(分支()), undefined);
});

test('扳手与「Agent 管理」一起显示，点击后保留新建节点表单', () => {
  let 打开次数 = 0;
  const { 画, 提交们 } = 画表单({ 上一层: 'N1', 名字: '母节点' }, { 外部们: [{ 键: 'codex' }] }, { 打开Agent管理: () => 打开次数++ });
  有字的按钮(画(), 'Codex').props.onClick();
  找(画(), n => n.type === 'input' && n.props.autoComplete === 'off').props.onChange({ target: { value: '节点草稿' } });
  const 管理钮 = 找(画(), n => n.props['aria-label'] === 'Agent 管理');
  assert.equal(管理钮.props.className, 'bpc-add bpc-add-agent-settings');
  assert.deepEqual(管理钮.children.map(项 => 项.type || 项), ['svg', 'Agent 管理']);
  管理钮.props.onClick();
  assert.equal(打开次数, 1);
  const 面板 = 画();
  assert.ok(找(面板, n => n.type === 'span' && n.children.includes('接在「母节点」后面')));
  assert.ok(找(面板, n => n.type === 'input' && n.props.value === '节点草稿'));
  assert.ok(找(面板, n => n.type === 'form'));
  assert.deepEqual(提交们, []);
});
const 提交表单 = 树 => 找(树, n => n.type === 'form').props.onSubmit({ preventDefault() {} });
const 本机导入来源 = [{ key: 'codex', 名: 'Codex', 范围: 'local' }, { key: 'pi', 名: 'Pi', 范围: 'local-and-blueprint' }];

test('新建节点使用目录公布的思考档并保存节点模型', async () => {
  const 项目模型 = { provider: 'deepseek', model: 'flash', reasoningEffort: 'low' };
  const { 画, 提交们 } = 画表单({ 上一层: null }, { dsh: true }, { 项目模型 });
  const 模型栏 = 找(画(), n => n.type?.name === '节点模型块');
  const 模型块 = runInNewContext(表单源码 + '\n节点模型块;', { h, 译, Agent按类型, 外部Agent们 });
  const 目录 = { groups: [{ id: 'deepseek', models: [
    { id: 'flash', name: 'DeepSeek-V4.1-Flash', reasoning: { efforts: [{ id: 'high', name: 'High' }], defaultEffort: 'high' } },
    { id: 'pro', name: 'DeepSeek Pro' },
  ] }] };
  const 树 = 模型块({ ...模型栏.props, 目录 });
  const 下拉 = 找(树, n => n.type === 'select');
  assert.equal(下拉.props.value, 'deepseek\nflash');
  assert.deepEqual(下拉.children.flatMap(组 => 组.children.map(项 => 项.children[0])), ['DeepSeek-V4.1-Flash', 'DeepSeek Pro']);
  assert.equal(找(树, n => n.type === 'select' && n !== 下拉).props.value, 'high');
  下拉.props.onChange({ target: { value: 'deepseek\npro' } });
  assert.equal(找(画(), n => n.type?.name === '节点模型块').props.选.model, 'pro');
  下拉.props.onChange({ target: { value: 'deepseek\nflash' } });
  找(画(), n => n.type === 'input').props.onChange({ target: { value: '游戏' } });
  await 提交表单(画());
  assert.equal(提交们.length, 1);
  assert.deepEqual({ ...提交们[0].模型 }, { provider: 'deepseek', model: 'flash', reasoningEffort: 'high' });
});

test('独立的自定义节点入口汇总不同 Agent 的预设，带入选中的 Agent 和模型', async () => {
  const 模型 = { model: 'gpt-5', effort: 'high' };
  const dsh模型 = { provider: 'deepseek', model: 'deepseek-chat' };
  let 打开次数 = 0;
  const { 画, 提交们 } = 画表单({ 上一层: 'N7' }, { dsh: true, 外部们: [{ 键: 'codex' }], 大师们: [
    { 名: 'PPT 制作', Agent: 'codex', 外部模型们: { codex: 模型 } }, { 名: '需求整理', Agent: 'dsh', 模型: dsh模型 },
    { 名: '写专栏', Agent: 'claude-code' },
  ] }, { 新建自定义节点: () => 打开次数++ });
  assert.equal(有字的按钮(画(), 'PPT 制作'), undefined);
  有字的按钮(画(), 'Codex').props.onClick();
  assert.equal(找(画(), n => n.type === 'select'), undefined);
  有字的按钮(画(), '自定义节点').props.onClick();
  有字的按钮(画(), '＋ 新建自定义节点').props.onClick();
  assert.equal(打开次数, 1);
  const 列表 = () => 找(画(), n => n.props.role === 'list' && n.props['aria-label'] === '自定义节点');
  找(列表(), n => n.props['aria-label'] === '星标「需求整理」').props.onClick();
  assert.equal(列表().children[0].props.key, '需求整理');
  assert.ok(找(有字的按钮(列表(), 'PPT 制作'), n => n.type === 'small' && n.children.includes('Codex')));
  有字的按钮(列表(), '写专栏').props.onClick();
  assert.deepEqual(找(画(), n => n.props.role === 'alert').children, ['Claude Code 尚未启用或未就绪']);
  await 提交表单(画());
  assert.deepEqual(提交们, []);
  有字的按钮(列表(), '需求整理').props.onClick();
  assert.equal(找(画(), n => n.type?.name === '节点模型块').props.继承模型, dsh模型);
  有字的按钮(画(), '换一个').props.onClick();
  有字的按钮(列表(), 'PPT 制作').props.onClick();
  const 编辑 = 画();
  assert.equal(找(编辑, n => n.type === 'input').props.value, 'PPT 制作');
  assert.equal(找(编辑, n => n.type?.name === '外部模型选择').props.继承设置, 模型);
  await 提交表单(编辑);
  assert.equal(提交们[0].大师, 'PPT 制作');
  assert.equal(提交们[0].类型, 'codex');
  assert.equal(提交们[0].上一层, 'N7');
});

test('spark 和 plan 只出现在自定义节点列表，沿用内置预设的 Agent 和模型', async () => {
  const 模型 = { provider: 'deepseek', model: 'deepseek-chat' };
  for (const [名, 标题] of [['spark', 'spark（想清楚）'], ['plan', 'plan（计划清楚）']]) {
    const { 画, 提交们 } = 画表单({ 上一层: 'N7' }, { 大师们: [{ 名, Agent: 'dsh', 模型, 系统: true }] });
    assert.equal(有字的按钮(画(), 标题), undefined);
    有字的按钮(画(), '自定义节点').props.onClick();
    const 列表 = 找(画(), n => n.props['aria-label'] === '自定义节点');
    assert.deepEqual(列表.children.map(n => n.props.key), ['spark', 'plan']);
    const 预设 = 有字的按钮(列表, 标题);
    assert.ok(找(预设, n => n.type === 'small' && n.children.includes('系统自带')));
    assert.ok(找(预设, n => n.type === 'small' && n.children.includes('DeepSeek Harness')));
    预设.props.onClick();
    const 表单 = 画();
    assert.equal(找(表单, n => n.type === 'input').props.value, 名);
    const 模型栏 = 找(表单, n => n.type?.name === '节点模型块');
    assert.equal(模型栏.props.继承模型, 模型);
    assert.equal(模型栏.props.偏档, 'low');
    await 提交表单(表单);
    assert.equal(提交们[0].类型, '专家');
    assert.equal(提交们[0].大师, 名);
  }
});

test('导入和分支各自在起始节点的上下居中', () => {
  const 起点 = { l: 54, t: 247, b: 319, w: 200 };
  assert.deepEqual(对话操作位置(起点, 110, 30, 264), { 左: 99, 上: 205 });
  assert.deepEqual(对话操作位置(起点, 110, 30, 264, true), { 左: 99, 上: 331 });
  assert.equal(对话操作位置(null, 110, 30), null);
  assert.equal(对话操作位置(起点, 110, 0), null);
});

test('对话动作向左让出选项列和连线的空间', () => {
  const 列左 = 270, 预留 = 36, 钮宽 = 150;
  const 位 = 对话操作位置({ l: 120, t: 224, w: 200 }, 钮宽, 30, 列左 - 预留);
  assert.equal(位.上, 182);
  assert.equal(列左 - (位.左 + 钮宽), 预留);
});

test('从加号导入旧对话，保留选中的母节点位置', async () => {
  const 目标 = { 上一层: 'N7', 名字: '声音 · 雨夜上海' };
  const 请求们 = [];
  const 设置 = { 项目路径: '/projects/雨夜上海', 节点标志: 类型 => 类型, fetch: async url => {
    const 问 = Object.fromEntries(new URLSearchParams(url.split('?')[1]));
    请求们.push(问);
    if (问.导入来源) return { json: async () => ({ ok: true, value: 本机导入来源 }) };
    if (问.预览导入会话) return { json: async () => ({ ok: true, value: { agent: 'Codex', model: 'gpt-6.2-sol', effort: 'high' } }) };
    return { json: async () => ({ ok: true, value: { 会话们: [{ id: 'old-thread', title: '雨声素材' }], 更多: false } }) };
  } };
  const { 画, 提交们 } = 画表单(目标, { 导入会话: true }, 设置);
  const 初 = 画();
  const 选择 = 找(初, n => n.props.className === 'bpc-add-choices');
  const [导入钮, 卡片, 分支钮] = 选择.children;
  const 面板 = 找(初, n => n.props.className === 'bpc-add-panel');
  assert.equal(导入钮, 有字的按钮(选择, '导入对话'));
  assert.equal(有字的按钮(面板, '导入对话'), undefined);
  assert.equal(有字的按钮(面板, '从此节点分支'), undefined);
  assert.equal(导入钮.props['data-conversation-action'], 'import');
  assert.equal(标志Of(导入钮), undefined);
  assert.equal(卡片.children[0], 有字的按钮(卡片, '自定义节点'));
  assert.equal(卡片.children[1].props.role, 'separator');
  assert.equal(分支钮.props['data-conversation-action'], 'branch');
  导入钮.props.onClick();
  assert.equal(有字的按钮(画(), '导入为新节点').props.disabled, true);
  await new Promise(setImmediate);
  assert.deepEqual(请求们[0], { 项目: 设置.项目路径, 导入来源: '1' });
  assert.deepEqual(请求们[1], { 项目: 设置.项目路径, 外部会话: 'codex', 页: '0' });
  assert.equal(标志Of(有字的按钮(画(), '导入对话')), undefined);
  const 来源 = 找(画(), n => n.type === 'select');
  assert.deepEqual(Array.from(来源.children, 项 => 项.props.value), ['codex', 'pi']);
  来源.props.onChange({ target: { value: 'pi' } });
  assert.equal(标志Of(有字的按钮(画(), '导入对话')), undefined);
  来源.props.onChange({ target: { value: 'codex' } });
  await new Promise(setImmediate);
  assert.equal(有字的按钮(画(), '导入为新节点').props.disabled, true);
  const 对话列表 = 找(画(), n => n.props.className === 'bpc-import-list');
  assert.equal(对话列表.type, 'ul');
  const 对话行 = () => 找(画(), n => n.props.className === 'bpc-import-session');
  assert.equal(对话行().children[0].children[0], '雨声素材');
  await 对话行().props.onClick();
  assert.equal(对话行().props['aria-pressed'], true);
  assert.deepEqual(请求们.at(-1), { 项目: 设置.项目路径, 外部会话: 'codex', 预览导入会话: 'old-thread' });
  const 摘要 = 找(画(), n => n.props.className === 'bpc-add-conversation-summary');
  for (const 值 of ['Codex', 'gpt-6.2-sol', 'high']) assert.ok(找(摘要, n => n.type === 'dd' && n.children.includes(值)));
  assert.equal(有字的按钮(画(), '导入为新节点').props.disabled, false);
  await 提交表单(画());
  assert.deepEqual({ ...提交们[0] }, { 动作: '导入外部会话', 上一层: 'N7', 来源: 'codex', id: 'old-thread' });
  assert.equal(有字的按钮(画表单({ ...目标, 模板预览: true }, { 导入会话: true }, 设置).画(), '导入对话'), undefined);
  assert.equal(有字的按钮(画表单(目标, {}, 设置).画(), '导入对话'), undefined);
});

test('首页与顶层加号可以导入旧对话，只有接在已有节点下面时才有分支', async () => {
  for (const 项目路径 of [undefined, '/projects/现有图纸']) {
    const 请求们 = [];
    const { 画, 提交们 } = 画表单({ 上一层: null }, { 导入会话: true }, {
      项目路径,
      fetch: async url => {
        const query = new URL(url, 'http://localhost').searchParams;
        请求们.push(query);
        const value = query.has('导入来源') ? [{ key: 'dsh', 名: 'DeepSeek Harness' }]
          : { 会话们: [{ id: 'old-thread', title: '旧任务' }], 更多: false };
        return { json: async () => ({ ok: true, value }) };
      },
    });
    const 面板 = 画();
    assert.equal(有字的按钮(面板, '从此节点分支'), undefined);
    有字的按钮(面板, '导入对话').props.onClick();
    await new Promise(setImmediate);
    assert.deepEqual(请求们.map(query => query.get('项目')), [项目路径 || '', 项目路径 || '']);
    const 旧对话 = 找(画(), n => n.props.className === 'bpc-import-session');
    assert.equal(旧对话.children[0].children[0], '旧任务');
    await 旧对话.props.onClick();
    await 提交表单(画());
    assert.deepEqual({ ...提交们[0] }, { 动作: '导入外部会话', 上一层: null, 来源: 'dsh', id: 'old-thread' });
  }
});

test('搜索外部会话后从第一页加载，追加结果不丢选中的对话', async () => {
  const 请求们 = [];
  const { 画 } = 画表单({ 上一层: 'N7' }, { 导入会话: true }, {
    项目路径: '/projects/雨夜上海',
    fetch: async url => {
      const 问 = Object.fromEntries(new URLSearchParams(url.split('?')[1]));
      if (问.导入来源) return { json: async () => ({ ok: true, value: 本机导入来源 }) };
      if (问.预览导入会话) return { json: async () => ({ ok: true, value: { agent: 'Codex' } }) };
      请求们.push(问);
      const 会话们 = 问.搜索 ? [{ id: `result-${问.页}`, title: `上海历史 ${问.页}` }] : [{ id: 'recent', title: '最近的对话' }];
      return { json: async () => ({ ok: true, value: { 会话们, 更多: 问.页 === '0' } }) };
    },
  });
  有字的按钮(画(), '导入对话').props.onClick();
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
  有字的按钮(画(), '导入对话').props.onClick();
  await new Promise(setImmediate);
  const 提示 = 找(画(), n => n.props.role === 'alert');
  assert.deepEqual(提示.children, ['导入服务未加载。请完全退出并重新打开 DeepSeek Harness。']);
  assert.equal(有字的按钮(画(), '导入为新节点').props.disabled, true);
});

test('分支使用独立按钮，沿用母节点 Agent 和模型并提交已预览的轮次', async () => {
  const 模型 = { provider: 'deepseek', model: 'historical-model', reasoningEffort: 'low' };
  const { 画, 提交们 } = 画表单({ 上一层: 'N1', 上一层类型: '专家', 名字: '学校与昌国路' }, null, {
    fetch: async () => ({ json: async () => ({ ok: true, value: { 可继承: true, 源会话: 'parent-session', 截至序号: 7, 模型 } }) }),
  });
  const 初 = 画();
  const 选择 = 找(初, n => n.props.className === 'bpc-add-choices');
  const [卡片, 分支] = 选择.children;
  assert.equal(分支, 有字的按钮(初, '从此节点分支'));
  assert.equal(有字的按钮(卡片, '从此节点分支'), undefined);
  assert.equal(分支.props['data-conversation-action'], 'branch');
  assert.equal(初.props['data-has-conversation-actions'], '');
  assert.equal(卡片.children[0], 有字的按钮(卡片, '自定义节点'));
  assert.equal(卡片.children[1].props.role, 'separator');
  assert.equal(卡片.children[2], 有字的按钮(卡片, 'DeepSeek Harness'));
  assert.equal(找(初, n => n.props.className === 'bpc-add-masters'), undefined);
  assert.ok(找(初, n => n.type === 'input'));
  assert.equal(找(初, n => n.props.role === 'switch'), undefined);
  const 普通表单 = 画();
  找(普通表单, n => n.type === 'textarea').props.onChange({ target: { value: '普通节点的说明' } });
  找(普通表单, n => n.type?.name === '节点模型块').props.set选({ provider: 'deepseek', model: 'example-model' });
  有字的按钮(画(), '从此节点分支').props.onClick();
  await new Promise(setImmediate);
  const 填写 = 画();
  const 标题 = 找(填写, n => n.type === 'header');
  assert.equal(有字的按钮(填写, '从此节点分支').props['aria-pressed'], true);
  assert.equal(标题.children[0].children[0], '新建对话分支');
  assert.equal(找(填写, n => n.type === 'input').props.value, '学校与昌国路分支1');
  assert.equal(找(填写, n => n.type === 'select').props.value, '普通');
  assert.equal(找(填写, n => n.type === 'textarea'), undefined);
  const 模型栏 = 找(填写, n => n.type?.name === '节点模型块');
  assert.equal(模型栏.props.继承模型, 模型);
  assert.equal(模型栏.props.选, 模型, '分支带入母节点明确选择的模型');
  const 模型块 = runInNewContext(表单源码 + '\n节点模型块;', { h, 译, Agent按类型, 外部Agent们 });
  const 目录 = { groups: [{ id: 'deepseek', models: [{
    id: 模型.model, reasoning: { efforts: [{ id: 'low' }, { id: 'high' }] },
  }] }] };
  const 思考栏 = 找(模型块({ ...模型栏.props, 目录 }), n => n.type === 'label' && n.children[0]?.children.includes('思考强度')).children[1];
  assert.equal(思考栏.props.disabled, false);
  assert.equal(思考栏.props.value, 'low');
  思考栏.props.onChange({ target: { value: 'high' } });
  assert.equal(提交们.length, 0);
  await 提交表单(画());
  assert.deepEqual({ ...提交们[0], 模型: { ...提交们[0].模型 } }, {
    动作: '新建对话分支', 上一层: 'N1', 类型: '普通', 源会话: 'parent-session', 截至序号: 7, 模型: { ...模型, reasoningEffort: 'high' },
  });
});

test('同级入口和子节点入口各自说明分支来源，预览和提交使用同一个母节点', async () => {
  const 节点们 = [
    { node_id: 'N0', 名字: '制作王国风格游戏 Demo' },
    { node_id: 'N1', 上一层: 'N0', 名字: '故事背景', 分支: true },
  ];
  for (const [同层, 母, 入口, 表单名, 位置] of [
    [true, 节点们[0], '从母节点分支', '新建同级节点', '母节点「制作王国风格游戏 Demo」'],
    [false, 节点们[1], '从此节点分支', '新开一个节点', '接在「故事背景」后面'],
  ]) {
    const 来源们 = [];
    const { 画, 提交们 } = 画表单({
      上一层: 母.node_id, 名字: 母.名字, 节点们, 同层,
    }, null, { fetch: async url => {
      来源们.push(new URL(url, 'http://blueprint.test').searchParams.get('分支来源'));
      return { json: async () => ({ ok: true, value: { 可继承: true } }) };
    } });
    const 标题 = () => 找(画(), n => n.type === 'header');
    assert.equal(标题().children[0].children[0], 表单名);
    assert.equal(标题().children[1].children[0], 位置);
    const 分支 = 有字的按钮(画(), 入口);
    assert.equal(分支.props.title, `承接「${母.名字}」最后完成的一轮对话`);
    分支.props.onClick();
    await new Promise(setImmediate);
    assert.deepEqual(来源们, [母.node_id]);
    assert.equal(标题().children[1].children[0], 位置);
    assert.equal(找(画(), n => n.type === 'input').props.value, `${母.名字}分支${同层 ? '2' : '1'}`);
    await 提交表单(画());
    assert.equal(提交们[0].上一层, 母.node_id);
  }
});

test('分支名由母节点名和序号生成，旧命名与已改名的分支都计入', async () => {
  const 节点们 = [{ node_id: 'N1', 名字: '学校与昌国路' },
    { node_id: 'N2', 上一层: 'N1', 名字: '街区方案' },
    { node_id: 'N3', 上一层: 'N2', 名字: 'N1.9', 分支: true },
    { node_id: 'N4', 上一层: 'N1', 名字: 'N1.9', 灰: true }];
  const { 画, 提交们 } = 画表单({ 上一层: 'N1', 名字: '学校与昌国路', 节点们 });
  有字的按钮(画(), '从此节点分支').props.onClick();
  await new Promise(setImmediate);
  const 输入 = () => 找(画(), n => n.type === 'input');
  assert.equal(输入().props.value, '学校与昌国路分支1');
  节点们.push({ node_id: 'N5', 上一层: 'N1', 名字: '第一分支改名', 分支: true });
  assert.equal(输入().props.value, '学校与昌国路分支2');
  节点们.push({ node_id: 'N6', 上一层: 'N1', 名字: 'N1.4', 分支: true });
  assert.equal(输入().props.value, '学校与昌国路分支5');
  节点们.push({ node_id: 'N8', 上一层: 'N1', 名字: '学校与昌国路分支7', 分支: true });
  assert.equal(输入().props.value, '学校与昌国路分支8');
  输入().props.onChange({ target: { value: '我自己的分支名' } });
  节点们.push({ node_id: 'N7', 上一层: 'N1', 名字: '学校与昌国路分支5', 分支: true });
  assert.equal(输入().props.value, '我自己的分支名');
  await 提交表单(画());
  assert.equal(提交们[0].名字, '我自己的分支名');
});

test('从对话分支切回 DeepSeek Harness，直接使用普通节点表单', async () => {
  const { 画, 提交们 } = 画表单({ 上一层: 'N1' });
  有字的按钮(画(), '从此节点分支').props.onClick();
  await new Promise(setImmediate);
  有字的按钮(画(), 'DeepSeek Harness').props.onClick();
  assert.equal(找(画(), n => n.props.className === 'bpc-add-masters'), undefined);
  const 名字 = 找(画(), n => n.type === 'input');
  assert.equal(名字.props.value, '');
  名字.props.onChange({ target: { value: '接下来的工作' } });
  await 提交表单(画());
  assert.equal(提交们[0].类型, '普通');
  assert.equal('大师' in 提交们[0], false);
  assert.equal('继承上下文' in 提交们[0], false);
});

test('没有支持继承的母节点、编辑既有节点或预览模板时不提供对话分支', () => {
  for (const 目标 of [{ 上一层: null }, { 上一层: 'N1', 方案: {} }, { 上一层: 'N1', 模板预览: true }]) {
    const { 画 } = 画表单(目标);
    const 面板 = 画();
    assert.equal(有字的按钮(面板, '从此节点分支'), undefined);
    assert.equal(找(面板, n => n.props.role === 'separator'), undefined);
  }
  const { 画 } = 画表单({ 上一层: 'N1', 换类型: { 编号: 'N2', 初: { 类型: '普通', 名字: '现有节点' } } });
  assert.equal(有字的按钮(画(), '从此节点分支'), undefined);
});

test('外置对话分支默认沿用母节点的执行者，母节点 Agent 未启用时仍然可以选择', async () => {
  for (const 类型 of ['codex', 'claude-code', 'antigravity', 'pi']) {
    const 外部当前模型 = { model: 'reported-model', effort: 'medium' }, 外部模型 = { model: 'stored-model', effort: 'high' };
    const 节点们 = [{ node_id: 'N1', 外部当前模型, 外部模型 }];
    const { 画, 提交们 } = 画表单({ 上一层: 'N1', 上一层类型: 类型, 名字: '外置母节点', 节点们 }, { 外部们: [] });
    有字的按钮(画(), '从此节点分支').props.onClick();
    await new Promise(setImmediate);
    const 表单 = 画();
    assert.equal(找(表单, n => n.type === 'textarea'), undefined);
    const Agent栏 = 找(表单, n => n.type === 'select');
    assert.equal(Agent栏.props.value, 类型);
    assert.deepEqual(Agent栏.children.map(n => n.props.value), ['普通', 类型]);
    const 模型栏 = 找(表单, n => n.type?.name === '外部模型选择');
    assert.equal(模型栏.props.分支, true);
    assert.equal(模型栏.props.继承模型, 外部当前模型);
    assert.equal(模型栏.props.继承设置, 外部模型);
    await 提交表单(表单);
    assert.deepEqual({ ...提交们[0] }, { 动作: '新建对话分支', 上一层: 'N1', 类型 });
  }
});

test('切换对话分支的 Agent 会清空原 Agent 的模型选择，并提交新 Agent 的选定模型', async () => {
  const 项目模型 = { provider: 'deepseek', model: 'project-model' };
  for (const 类型 of ['普通', 'codex', 'pi']) {
    const { 画, 提交们 } = 画表单({ 上一层: 'N48', 上一层类型: 'claude-code', 名字: '故事与人' },
      { 外部们: [{ 键: 'codex' }, { 键: 'pi' }] }, { 项目模型 });
    有字的按钮(画(), '从此节点分支').props.onClick();
    await new Promise(setImmediate);
    找(画(), n => n.type?.name === '外部模型选择').props.set选({ model: 'claude-model' });
    const Agent栏 = 找(画(), n => n.type === 'select');
    assert.deepEqual(Agent栏.children.map(n => n.props.value), ['普通', 'codex', 'claude-code', 'pi']);
    Agent栏.props.onChange({ target: { value: 类型 } });
    const 表单 = 画(), 外部 = 类型 !== '普通';
    const 模型栏 = 找(表单, n => n.type?.name === (外部 ? '外部模型选择' : '节点模型块'));
    assert.equal(模型栏.props.选, null);
    if (外部) assert.equal(模型栏.props.继承模型, undefined);
    else assert.equal(模型栏.props.继承模型, 项目模型);
    const 模型 = 外部 ? { model: 'external-model' } : { provider: 'deepseek', model: 'internal-model' };
    模型栏.props.set选(模型);
    await 提交表单(画());
    const { 模型: 内置模型, 外部模型, ...要 } = 提交们[0];
    assert.deepEqual(要, { 动作: '新建对话分支', 上一层: 'N48', 类型 });
    assert.deepEqual({ ...(外部 ? 外部模型 : 内置模型) }, 模型);
    assert.equal(外部 ? 内置模型 : 外部模型, undefined);
  }
});

test('Pi 对话分支可从母节点的思考强度改选其他档位', async () => {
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
      模型们: [{ id: 'provider/example', 名字: 'Example' }, { id: 'provider/historical', 名字: 'Historical', 档们: ['low', 'high'] }],
    } } }) };
  };
  const 模型块 = runInNewContext(表单源码 + '\n外部模型选择;', { React, h, 译, Agent按类型, fetch });
  const 画 = () => {
    下标 = 0;
    const 树 = 模型块({ 类型: 'pi', 选: 所选, set选: 值 => { 所选 = 值; }, 可选: true, 分支: true,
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
  assert.deepEqual(下拉.children.map(n => n.props.value), ['provider/example', 'provider/historical']);
  const 思考栏 = 找(树, n => n.type === 'label' && n.children[0]?.children.includes('思考强度')).children[1];
  assert.equal(思考栏.props.value, 'high');
  assert.equal(思考栏.props.disabled, false);
  assert.equal(所选, null);
  思考栏.props.onChange({ target: { value: 'low' } });
  assert.deepEqual({ ...所选 }, { model: 'provider/historical', effort: 'low' });
  下拉.props.onChange({ target: { value: 'provider/example' } });
  assert.deepEqual({ ...所选 }, { model: 'provider/example', effort: '' });
});

test('新建 Codex 节点切到默认 Low 的模型时，把 Low 一并存入节点', async () => {
  const 状态 = [], 目录 = { 当前: { model: 'codex-global', effort: 'ultra' },
    模型们: [{ id: 'codex-global', 档们: ['ultra'] }, { id: 'codex-target', 档们: ['low', 'ultra'], 默认档: 'low' }] };
  let 下标 = 0, 选 = { model: '', effort: '' };
  const React = {
    useState(初) {
      const i = 下标++;
      if (!(i in 状态)) 状态[i] = i === 0 ? 目录 : 初;
      return [状态[i], 值 => { 状态[i] = 值; }];
    },
    useEffect() {},
  };
  const 模型块 = runInNewContext(表单源码 + '\n外部模型选择;', { React, h, 译, Agent按类型 });
  const 画 = () => { 下标 = 0; return 模型块({ 类型: 'codex', 选, set选: 值 => { 选 = 值; }, 可选: true }); };
  const 档位 = () => 找(画(), n => n.type === 'label' && n.children[0]?.children.includes('思考强度')).children[1];
  assert.equal(档位().props.value, 'ultra');
  找(画(), n => n.type === 'select').props.onChange({ target: { value: 'codex-target' } });
  assert.equal(档位().props.value, 'low');
  assert.deepEqual(加节点要(null, { 类型: 'codex', 名字: '概念设计', 外部模型: 选 }).外部模型,
    { model: 'codex-target', effort: 'low' });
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
  assert.deepEqual({ ...所选 }, { model: 'company/second', effort: 'off' });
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
  const 目录 = { 当前: { model: Magpie[1].id, effort: '' }, 模型们: [...原生, ...Magpie] };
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
  const 档位下拉 = 找(树, n => n.type === 'label' && n.children[0]?.children.includes('思考强度')).children[1];
  assert.equal(档位下拉.props.disabled, false);
  assert.equal(档位下拉.children[0].children[0], '模型默认');
  assert.deepEqual(档位下拉.children.slice(1).map(n => n.props.value), ['medium', 'high']);
  Magpie[1].档们 = [];
  const 无档树 = 模型块({ 类型: 'codex', 可选: true, set选() {} });
  const 无档下拉 = 找(无档树, n => n.type === 'label' && n.children[0]?.children.includes('思考强度')).children[1];
  assert.equal(无档下拉.props.disabled, true);
  assert.equal(无档下拉.children[0].children[0], '未提供档位');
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

test('打开换类型表单时读回节点设定，切换 Agent 保留全文，主动编辑才提交正文', async () => {
  const 源码 = readFileSync(new URL('./画布.js', import.meta.url), 'utf8');
  const 开头 = 源码.indexOf('latest.current.开换类型 =');
  const 结尾 = 源码.indexOf('      /** 往方案里加一个', 开头);
  assert.ok(开头 >= 0 && 结尾 > 开头);
  const 片段 = 源码.slice(开头, 结尾);
  const 项目 = '/projects/设定项目', 正文 = '## 交付目标\n\n保留手写设定和场景边界。';
  const node = { node_id: 'N2', 号: 'N2', 名字: '场景美术', 类型: '普通', 状态: '没开始', 上一层: 'N1' };
  const latest = { current: { tree: { project: 项目, nodes: [node] }, 模板预览: null } };
  const 读取们 = [], 错误们 = [];
  let 应答 = { ok: true, value: { 文件: 正文 } };
  runInNewContext(片段, { latest, 图纸键: 项目, 能换类型, CSS: { escape: String }, URLSearchParams, 译,
    set版本开() {}, setNotice: error => 错误们.push(error),
    set加在: 更新 => { latest.current.加在 = typeof 更新 === 'function' ? 更新(latest.current.加在) : 更新; },
    fetch: async (path, options) => { 读取们.push([new URL(path, 'http://localhost'), options]); return { ok: true, json: async () => 应答 }; },
  });
  await latest.current.开换类型('N2');
  const [[url, options]] = 读取们;
  assert.equal(url.pathname, '/studio/api/node-information');
  assert.equal(url.searchParams.get('项目'), 项目);
  assert.equal(url.searchParams.get('id'), 'N2');
  assert.equal(options.cache, 'no-store');
  const 表单 = 画表单(latest.current.加在, { 外部们: 外部Agent们.map(项 => ({ 键: 项.executor })) });
  const 设定栏 = () => 找(表单.画(), n => n.type === 'textarea');
  assert.equal(设定栏().props.value, 正文);
  for (const agent of 外部Agent们) {
    有字的按钮(表单.画(), 类型字[agent.类型]).props.onClick();
    assert.equal(设定栏().props.value, 正文, agent.名);
  }
  await 提交表单(表单.画());
  assert.equal('关键信息' in 表单.提交们[0], false);

  const 修改中 = 画表单(latest.current.加在, { 外部们: [{ 键: 'pi' }] });
  const 修改栏 = () => 找(修改中.画(), n => n.type === 'textarea');
  修改栏().props.onChange({ target: { value: 正文 + '\n还要交源文件。' } });
  有字的按钮(修改中.画(), 'Pi').props.onClick();
  await 提交表单(修改中.画());
  assert.equal(修改中.提交们[0].关键信息, 正文 + '\n还要交源文件。');

  await latest.current.开换类型('N2');
  应答 = { ok: false, message: '节点读取失败' };
  await latest.current.开换类型('N2');
  assert.equal(latest.current.加在, null);
  assert.deepEqual(错误们, ['节点读取失败']);

  latest.current.模板预览 = { 节点们: [{ 键: 'N2', 描述: '卡片简介', 完整: 正文 }] };
  await latest.current.开换类型('N2');
  assert.equal(latest.current.加在.换类型.初.关键信息, 正文);
  assert.equal(读取们.length, 2, '预览使用本地草稿');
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
