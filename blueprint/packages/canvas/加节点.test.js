import test from 'node:test';
import assert from 'node:assert/strict';
import { 类型选项们, 内置们, 落在哪张, 加节点要, 加在哪, 排大师, 有星, 描述Of, 外部可选, 预计编号, 换类型要, 能换类型, 家Of, 分家, 起始档, 模型名Of } from './加节点.js';

test('左边：dsh、Codex、Claude Code 并列（11-30）；Codex／Claude Code 照旧「Agent 选择」里开启且就绪才有；spark、plan 进 dsh 的列表，是系统自带的两种', () => {
  const 们 = 类型选项们();
  assert.deepEqual(们.map(x => x.键), ['run'])
  assert.deepEqual(们.map(x => x.名), ['dsh']);
  assert.match(们[0].说, /默认通用/);
  assert.deepEqual(类型选项们({ 外部们: [{ 键: 'codex' }] }).map(x => x.键), ['run', 'codex'], '开了一个：两张');
  assert.deepEqual(类型选项们({ 外部们: [{ 键: 'codex' }, { 键: 'claude_code' }] }).map(x => x.键), ['run', 'codex', 'claude-code'], '都开了：三张');
  assert.deepEqual(类型选项们({ 外部们: [{ 键: 'claude_code' }] }).map(x => x.名), ['dsh', 'Claude Code']);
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
