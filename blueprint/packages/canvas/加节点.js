// 加一个节点（自由蓝图设计稿第五节；工单段一 E4）：点加号——空图中间那个、根那一排旁边那个、卡上的 ➕——右边弹出一块面板（不是浮层）。
// 先选左边一张；有可继承的母节点时，「新建对话分支」排在 DeepSeek Harness 上面。dsh 里再挑通用、spark、plan 或一位专家；「＋ 新建大师」就地写一位；
// 再写名字、一句话描述（卡上那一行）、几句关键信息（写进这个节点自己的文件）。建好不开工：你点开始、或直接对它说话，它才动。
// POST `{动作:'加节点', 上一层, 类型, 名字, 描述, 关键信息, 大师?}`（接口 2.5）。
// 模板不在这里（11-23 用户：「模板不是在新建节点这里面的，而是一个单独的启动路径」）：在主页左边一列（首页.js），存成模板在顶栏蓝图名下拉里。
// 11-14 到 11-21 的"加号往右长出来的小框、只填名字、先灰着等上一级定章程"那一版搬进了 `回收站/驾驶舱-2026-11-22/`。
import { 译 } from '../../../viewer/界面语言.js';
import { 外部Agent们, Agent按类型 } from '../defaults/src/外部agent/目录.js';
import { 类型字 } from './台树.js';

const 外部卡片说明 = key => ({
  codex: 译('交给 Codex 做：在它自己的程序里跑，用你的 ChatGPT 账号。'),
  claudeCode: 译('交给 Claude Code 做：在它自己的程序里跑，用你的 Claude 账号。'),
  antigravity: 译('在 Antigravity 中运行，可选模型和思考强度。'),
  pi: 译('使用 Pi 的账号，可选模型和思考强度。'),
  kimiCode: 译('使用 Kimi Code 的账号和模型。'),
  miniMaxCode: 译('使用 MiniMax Code 的账号和模型。'),
  grok: 译('使用 Grok Build 的账号和模型。'),
})[key];

/**
 * 左边几张（11-24 用户定的工作流：「用户不知道我要的东西应该是什么样……开 spark」「用户知道要什么，需要系统实现……开 plan」
 * 「用户知道要什么，想要直接做……开执行节点（run）」）。按你自己心里有几成数分：spark 想清楚要什么、plan 想清楚怎么做、worker 直接做。
 * spark、plan 是系统自带的两张专家卡，不放进专家目录。
 * 11-27 用户：「通用变成专家目录中一种特殊的专家」「通用不在左边，他是 worker 里面的最一般的默认选项」「外置节点不在这里显示，如果点开 codex/Claudecode
 * 其中一个，左边列表就变成四张卡，如果都打开，就变成五张卡」「主悬浮界面 agent 选择 tab 里面的开关」——worker 里不再分通用／专家／外置三格：
 * 打开先是列表（最上面是通用、标着默认），挑一种才填名字，「换一个」回到列表；Codex、Claude Code 各是左边单独的一张，「Agent 选择」里开启且就绪才有（`外部可选`）。
 * 改一个已经是 Codex／Claude Code 的节点（换类型、改方案里的一项）时，开关关着也给它那张，好看得到它现在是什么。
 * `名` 是卡顶标签，`题` 是卡上名字那一行。11-24 起的「通用、专家、外置」三格、11-23 那版四格、原来的「总管节点」都撤了。
 * 11-30 起 spark、plan 不再各占左边一张，自定义节点那张改叫 dsh（见下面）。
 */
export function 类型选项们(选项 = null, 现在的 = null) {
  const 外置 = 外部Agent们.filter(项 => 外部可选(选项, 项.类型) || 现在的 === 项.类型);
  return [
    // 11-30 用户：「dsh，codex，Claude code并列，然后 dsh 点开之后就是图二的界面，然后 spark 和 plan 都是一种系统内置节点类型」——
    // 左边只剩 dsh（键照旧是 run）和两家外置；spark、plan 挪进 dsh 的列表，排在通用后面、标「系统自带」。
    { 键: 'run', 名: 'dsh', 题: 'DeepSeek Harness', 说: 译('在这里跑：默认通用，也能挑 spark、plan 或一个自定义节点。'), 能: true },
    ...外置.map(项 => ({ 键: 项.类型, 名: 项.名, 题: 项.名, 说: 外部卡片说明(项.key), 能: true })),
  ];
}
/** 系统自带的两种（11-24 用户定的工作流：不知道要什么开 spark、知道要什么要分工开 plan）：在 dsh 列表里通用后面，不进专家目录、不带星。 */
export const 单列大师 = ['spark', 'plan'];
export const 内置们 = () => [
  { 名: 'spark', 题: 'spark' + 译('（想清楚）'), 说: 译('还说不清要什么时开它：不动手，陪你想清楚，写成一份设计文件。') },
  { 名: 'plan', 题: 'plan' + 译('（计划清楚）'), 说: 译('知道要什么、要分工时开它：一起排出顺序和结构，写成执行方案。') },
];
/** 一个节点在左边哪一张：Codex、Claude Code 各是自己那张，别的（通用、spark、plan、专家）都在 dsh（键 run）。 */
const 是外部 = 类型 => Object.hasOwn(Agent按类型, 类型);
const 外部模型干净 = (类型, 选) => 是外部(类型) && (选?.model || 选?.effort)
  ? { model: 选.model || '', effort: 选.effort || '' } : null;
export const 落在哪张 = 类型 => 是外部(类型) ? 类型 : 'run';

/* 大师星标（11-23 用户：「这个地方可以星标一个专家，星标的就排在上面，plan 默认带星标」）：大师所有项目共用，星标也记在这台电脑上、不分项目；
   只记你动过的（`{ 名: true|false }`），没动过的照默认——plan 默认带星。存不进照样能点，只是下次打开不记得。 */
// 和左窗「大师」页签的收藏是同一份（11-23 起都记在 `blueprint.masterStars`，一列名字）；早先面板自己那份（`blueprint.masters.star`）读进来并上。
const 星键 = 'blueprint.masterStars', 旧星键 = 'blueprint.masters.star';
export const 读星 = () => {
  const 星 = {};
  try { const 旧 = JSON.parse(localStorage.getItem(旧星键) || '{}'); for (const [名, 亮] of Object.entries(旧 || {})) if (亮 === true) 星[名] = true; } catch {}
  try { const 们 = JSON.parse(localStorage.getItem(星键) || '[]'); if (Array.isArray(们)) for (const 名 of 们) 星[String(名)] = true; } catch {}
  return 星;
};
const 记星 = 星 => { try { localStorage.setItem(星键, JSON.stringify(Object.keys(星).filter(名 => 星[名] === true))); localStorage.removeItem(旧星键); } catch {} };
/** 这一位带不带星：你动过就照你的，没动过都不带（plan 11-24 起不在专家目录里了，原来它默认带星）。 */
export const 有星 = (星, 名) => typeof 星?.[名] === 'boolean' ? 星[名] : false;

/** 大师列表：带星的排最上面；同样带星（或同样不带）的，系统自带的（接口里 `系统: true`）在前，其余照原来的先后。 */
export const 排大师 = (们, 星 = {}) => [...(们 || [])].map((x, i) => [x, i])
  .sort(([a, i], [b, j]) => Number(有星(星, b.名)) - Number(有星(星, a.名)) || Number(!!b.系统) - Number(!!a.系统) || i - j).map(([x]) => x);

/** 面板标题：加在谁后面，还是最上面一排新开一个；方案里的（段二）是改一项、往方案里加一项。 */
export const 加在哪 = (上一层, 名字, 方案 = null) => 方案?.键 != null ? 译('改方案里的「{name}」', { name: 方案.名字 || 方案.键 })
  : 方案 ? 译('往方案里加一个') + (名字 ? ' · ' + 译('接在「{name}」后面', { name: 名字 }) : '')
  : 上一层 == null ? 译('新开一个节点') : 译('接在「{name}」后面', { name: 名字 || 上一层 });

/** 面板顶上一行：粗的是在做什么（新开、改方案、往方案里加），后面灰的是放在哪（最上面一排、接在谁后面）。 */
export const 面板题 = (上一层, 名字, 方案 = null) => ({
  题: 方案?.键 != null ? 译('改方案里的「{name}」', { name: 方案.名字 || 方案.键 }) : 方案 ? 译('往方案里加一个') : 译('新开一个节点'),
  位: 方案?.键 != null ? '' : 上一层 == null ? 译('最上面一排') : 译('接在「{name}」后面', { name: 名字 || 上一层 }),
});

/**
 * 建好以后它会是几号（11-23 用户：「写常规和专家的那个地方，写上这个节点建成之后的编号」）：后台给的 `下一个编号`（它记着删掉的最大号，和内核建节点同一套算法）
 * 和图上现有最大号加一，取大的；没给就只看图上。灰的（方案里的）不算。
 */
export function 预计编号(nodes = [], 后台 = '') {
  const 号们 = nodes.filter(n => n && !n.灰).map(n => Number(String(n.号 ?? n.node_id ?? '').replace(/^N/, ''))).filter(Number.isInteger);
  // 第一个节点是 N0（11-26 用户）：图上一个都没有就是 0。后台给的 N0 也认（原来只认大于 0 的，空白图上显示成 N1，11-30 用户：「这个界面应该是 n0，为什么显示 n1」）。
  const 图上 = 号们.length ? Math.max(...号们) + 1 : 0, 后 = String(后台 || '').trim() ? Number(String(后台).replace(/^N/, '')) : NaN;
  // 后台的号是面板打开时取的；开着期间别处又建了节点（比如方案确认了），图上的号更新就用图上的。
  return 'N' + (Number.isInteger(后) && 后 >= 0 ? Math.max(后, 图上) : 图上);
}

/** 卡上那一行描述：不再让你另写（11-22 晚用户：「去掉可自己编写节点类型描述的部分」），取关键信息的第一行，长了截到 25 字（11-26：卡上写满两行，和 propose_nodes 的简介上限一样）。 */
export const 描述Of = 关键信息 => [...(String(关键信息 || '').split('\n').map(行 => 行.trim()).find(Boolean) || '')].slice(0, 25).join('');

const 分支名字上限 = 60;
/** 分支默认名从母节点编号起算，已改名的分支也计入。 */
function 默认分支名字({ 上一层, 节点们 = [] }) {
  const 前缀 = 上一层 + '.';
  let 数量 = 0, 最大序号 = 0;
  for (const 节 of 节点们) {
    if (节.上一层 !== 上一层 || 节.灰 || 节.队员) continue;
    const 子名 = 节.改前?.名字 || 节.名字 || '';
    const 序号 = 子名.startsWith(前缀) ? Number(子名.slice(前缀.length)) : 0;
    const 有序号 = Number.isSafeInteger(序号) && 序号 > 0 && 子名 === 前缀 + 序号;
    if (节.分支 || 有序号) 数量++;
    if (有序号) 最大序号 = Math.max(最大序号, 序号);
  }
  return 前缀 + (Math.max(数量, 最大序号) + 1);
}

/** 交出去的那一份；缺东西 → { 错 }。支持模型设置的外部节点带上 `外部模型`。 */
/** 交出去的那一份；`继承上下文`（只对接在某个节点后面的有用）：新节点开工时带上那个节点的对话（11-23 用户：「新建下级节点的时候右上角有一个开关，继承 context」）。 */
/** `模型`（12-04）：dsh 节点（通用、专家）自己的模型 `{ provider, model, reasoningEffort? }`；不给＝跟项目。 */
export function 加节点要(上一层, { 类型, 大师, 名字, 描述, 关键信息, 外部模型, 继承上下文 = false, 分支 = false, 模型 = null }) {
  const 名 = String(名字 || '').trim();
  if (!类型) return { 错: 译('先选一种') };
  if (类型 === '专家' && !大师) return { 错: 译('要挑一个自定义节点') };
  if (!名) return { 错: 译('要写名字') };
  const 外模型 = 外部模型干净(类型, 外部模型);
  return { 动作: '加节点', 上一层: 上一层 ?? null, 类型, 名字: 名, 描述: 描述 != null ? String(描述).trim() : 描述Of(关键信息), 关键信息: String(关键信息 || '').trim(),
    ...(类型 === '专家' ? { 大师 } : {}),
    ...(外模型 ? { 外部模型: 外模型 } : {}),
    ...(!是外部(类型) && 模型?.provider && 模型?.model ? { 模型: 模型干净(模型) } : {}),
    ...(上一层 != null && 继承上下文 ? { 继承上下文: true, ...(分支 ? { 分支: true } : {}) } : {}) };
}

/**
 * 换类型（11-26 用户：「我希望没启动的节点，用户可以点击节点上的按钮，来切换节点类型」；又：「不要显示只换名字，而是和新建节点的界面都一样，但是文字设定已经写好了」）：
 * 图上还没开工的节点，卡顶一个钮打开和新建节点同一块面板，名字、关键信息填好它现在的（`初.名字`、`初.关键信息`），类型、名字、关键信息都能改。
 * 交出去 `{动作:'改节点', 编号, 类型, 大师, 名字?, 关键信息?}`（大师给空串＝不是专家；名字、关键信息改了才带）；外部的两种带上选的模型，画布接着存。什么都没改 → { 错 }。
 */
/** 卡上给不给「换类型」钮：还没开工（后台状态「没开始」：没点过开始、它的对话也没跑过一轮）的才给；方案里的灰卡不给。 */
export const 能换类型 = node => !!node && !node.灰 && !node.队员 && node.状态 === '没开始';
export function 换类型要(编号, 初, { 类型, 大师, 名字, 关键信息, 外部模型, 模型 = null } = {}) {
  if (!类型) return { 错: 译('先选一种') };
  if (类型 === '专家' && !大师) return { 错: 译('要挑一个自定义节点') };
  const 名 = 名字 === undefined ? String(初?.名字 || '') : String(名字).trim();
  if (!名) return { 错: 译('要写名字') };
  const 改名 = 名 !== String(初?.名字 || ''), 改字 = 关键信息 !== undefined && String(关键信息).trim() !== String(初?.关键信息 ?? '').trim();
  const 换了 = 类型 !== (初?.类型 || '普通') || (类型 === '专家' && 大师 !== (初?.大师 || null));
  // 模型（12-04）：dsh 节点挑的和它原来的不一样才带；null＝改回跟项目。
  const dsh = !是外部(类型), 新模型 = dsh && 模型?.provider && 模型?.model ? 模型干净(模型) : null;
  const 改模型 = dsh && JSON.stringify(新模型) !== JSON.stringify(初?.模型 ? 模型干净(初.模型) : null);
  const 外模型 = 外部模型干净(类型, 外部模型);
  const 改外模型 = 是外部(类型) && JSON.stringify(外模型) !== JSON.stringify(外部模型干净(初?.类型, 初?.外部模型));
  if (!换了 && !改名 && !改字 && !改模型 && !改外模型) return { 错: 译('还没改什么') };
  return { 动作: '改节点', 编号: String(编号), 类型, 大师: 类型 === '专家' ? 大师 : '',
    ...(改名 ? { 名字: 名 } : {}), ...(改字 ? { 关键信息: String(关键信息).trim() } : {}), ...(改模型 ? { 模型: 新模型 } : {}),
    ...(改外模型 ? { 外部模型: 外模型 } : {}) };
}

/* ── dsh 节点的模型（12-04 用户：「新建节点阶段，DeepSeek harness 节点的选项里面，可以有方便的切换不同的模型的前端，包括 DeepSeek，glm，minimax，Kimi」）：
   模型、思考强度两个下拉框；模型按服务商分组，清单来自 dsh 的模型目录（RPC llm.models）。只有接上了的服务商才有模型。
   挑了就存成这个节点自己的模型（内核 节点模型），开会话时盖过别的；「默认」就不带：自定义节点卡上设了模型就照卡上的，没设照项目的。
   12-04 用户又：「自定义节点，模型和思考等级应该也是可以被选择的，不同自定义节点可以有不同的模型和思维等级」——左窗「自定义节点」页和这里的「新建自定义节点」
   用的也是这一块（`模型挑选`，挂在 __blueprintShared 上给 media 包）。会话开起来以后，在对话里换模型照旧是 dsh 自己那一套。 ── */
export const 模型家们 = [
  { 键: 'deepseek', 名: 'DeepSeek', 认: /deepseek/i, 服务商: 'deepseek' },
  { 键: 'glm', 名: 'GLM', 认: /glm|zhipu|bigmodel|^zai\b|z\.ai/i, 服务商: 'zai' },
  { 键: 'minimax', 名: 'MiniMax', 认: /minimax/i, 服务商: 'minimax-cn / minimax' },
  { 键: 'kimi', 名: 'Kimi', 认: /kimi|moonshot/i, 服务商: 'moonshotai-cn / moonshotai' },
];
const 模型干净 = 选 => ({ provider: String(选.provider), model: String(选.model), ...(选.reasoningEffort ? { reasoningEffort: String(选.reasoningEffort) } : {}) });
/** dsh 模型目录里的一组（一个服务商）算哪一家：看服务商的编号和名字；认不出、而它的模型全是同一家的（自定义接口接的 GLM 之类）也算那家；都不是 → 'other'。 */
export function 家Of(组) {
  const 名 = `${组?.id || ''} ${组?.name || ''}`, 们 = 组?.models || [];
  return (模型家们.find(x => x.认.test(名)) || (们.length ? 模型家们.find(x => 们.every(m => x.认.test(String(m?.id || '')))) : null))?.键 || 'other';
}
/** 按家分好的模型目录：{ 家键: [组…] }，没有模型的组不算。 */
export function 分家(目录) {
  const 表 = {};
  for (const 组 of 目录?.groups || []) if (组?.models?.length) (表[家Of(组)] ||= []).push(组);
  return 表;
}
/** 新挑一个模型时默认哪档思考：照节点种类偏的那一档（spark、plan 偏 low，别的偏 high），这个模型没有那一档就用它自己的默认；没有档 → ''。 */
export function 起始档(模型, 偏 = 'high') {
  return (模型?.reasoning?.efforts || []).find(x => x.id === 偏)?.id || 模型?.reasoning?.defaultEffort || '';
}
/** 模型的名字（目录里有就用它写的，没有就用编号）。 */
export const 模型名Of = (目录, 选) => (目录?.groups || []).find(g => g.id === 选?.provider)?.models?.find(m => m.id === 选?.model)?.name || 选?.model || '';
/** 打开 dsh 的模型设置（layout 听 `blueprint-open-model-settings`）。 */
const 去API页 = () => window.dispatchEvent(new CustomEvent('blueprint-open-left-tab', { detail: { tab: 'media' } }));
/** 读 dsh 的模型目录（和图纸工具条同一条 RPC）。 */
export async function 读模型目录() {
  const response = await fetch('/studio/api/rpc', { method: 'POST', credentials: 'same-origin', cache: 'no-store',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ method: 'llm.models', payload: {} }) });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.ok) throw new Error(data?.message || 译('模型目录读取失败'));
  return data.value;
}

/** 面板里 dsh 那张的「模型」一块。`选`：null＝默认，或 { provider, model, reasoningEffort? }；`目录`：dsh 模型目录（null＝还在读）；`偏档`：新挑模型时默认的思考档。
    `默认的`：点「默认」时实际用哪个（{ 模型, 从 }：从＝自定义节点卡的名字，没有＝项目）。 */
function 节点模型块({ 目录, 目录错, 选, set选, 默认的 = null, 偏档, 只选模型 = false, 默认项 = 译('默认') }) {
  const 组们 = (目录?.groups || []).filter(g => g.models?.length);
  const 实际选 = 选 || 默认的?.模型;
  const 现模型 = 组们.find(g => g.id === 实际选?.provider)?.models.find(m => m.id === 实际选?.model);
  const 档们 = 现模型?.reasoning?.efforts || [];
  const 说明 = 目录错 ? 译('模型目录读取失败：{error}', { error: 目录错 })
    : !目录 ? 译('正在读模型目录…')
    : !选 && !只选模型 ? (默认的?.模型?.model ? (() => { const name = 模型名Of(目录, 默认的.模型) + (默认的.模型.reasoningEffort ? ' · ' + 默认的.模型.reasoningEffort : '');
        return 默认的.从 ? 译('照「{from}」设的：{name}', { from: 默认的.从, name }) : 译('跟项目：{name}', { name }); })()
      : 默认的?.说 || 译('跟项目的模型')) : '';
  return h('div', { className: 'bpc-add-model' },
    h('div', { className: 'bpc-add-pick' },
      h('label', null, h('span', null, 译('模型')),
        h('select', { value: 选 ? 选.provider + '\n' + 选.model : '', onChange: e => {
          if (!e.target.value) { set选(null); return; }
          const [provider, model] = e.target.value.split('\n'), 模 = 组们.find(g => g.id === provider)?.models.find(m => m.id === model);
          set选({ provider, model, ...(只选模型 ? {} : { reasoningEffort: 起始档(模, 偏档) }) });
        } },
          h('option', { value: '' }, 默认项),
          选 && !组们.some(g => g.id === 选.provider && g.models.some(m => m.id === 选.model))
            ? h('option', { value: 选.provider + '\n' + 选.model }, 选.model) : null,
          组们.map(g => h('optgroup', { key: g.id, label: g.name || g.id },
            g.models.map(m => h('option', { key: m.id, value: g.id + '\n' + m.id }, m.name || m.id)))))),
      !只选模型 ? h('label', null, h('span', null, 译('思考强度')),
        h('select', { value: 实际选?.reasoningEffort || '', disabled: !档们.length, onChange: e => set选({ ...实际选, reasoningEffort: e.target.value }) },
          [h('option', { key: '__默认', value: '' }, 译('模型默认')), ...档们.map(档 => h('option', { key: 档.id, value: 档.id, title: 档.description || undefined }, 档.name || 档.id))])) : null),
    说明 ? h('p', { className: 'bpc-add-note' }, 说明) : null,
    目录 && !组们.length && !目录错 ? h('button', { type: 'button', className: 'bpc-add-goto', onClick: 去API页 }, 译('去 API 页')) : null);
}

/** 自己读目录的那一份：左窗「自定义节点」页（media 包）和这里的「新建自定义节点」用。`说`：点「默认」时的说明。 */
function 模型挑选({ 选, set选, 偏档 = 'high', 说 = '' }) {
  const [目录, set目录] = React.useState(null), [错, set错] = React.useState('');
  React.useEffect(() => {
    let 活 = true;
    const 读 = () => 读模型目录().then(果 => { if (活) { set目录(果 || { groups: [] }); set错(''); } }).catch(error => { if (活) set错(error?.message || String(error)); });
    void 读();
    window.addEventListener('blueprint-models-changed', 读);
    return () => { 活 = false; window.removeEventListener('blueprint-models-changed', 读); };
  }, []);
  return h(节点模型块, { 目录, 目录错: 错, 选, set选, 偏档, 默认的: { 说 } });
}
if (typeof globalThis !== 'undefined') (globalThis.__blueprintShared ||= {}).模型挑选 = 模型挑选;

/* ── Codex、Claude Code 的就绪（原来左窗「Agent 选择」页里那两张卡，11-22 晚并进来）：程序、登录、测试三盏灯，检测、去登录，模型和思考程度。
   接口照旧是 /studio/api/subagents（check、login、try、models）；开关、选择偏好是原来派活用的，撤了。 ── */
const 外部名 = 类型 => Agent按类型[类型]?.名 || 类型;
async function 读外部模型目录(key, { 项目路径, 会话, model } = {}) {
  const 查询 = '/studio/api/subagents/models?agent=' + encodeURIComponent(key)
    + (项目路径 ? '&project=' + encodeURIComponent(项目路径) : 会话 ? '&session=' + encodeURIComponent(会话) : '')
    + (model ? '&model=' + encodeURIComponent(model) : '');
  const response = await fetch(查询, { credentials: 'same-origin', cache: 'no-store' });
  const data = await response.json().catch(() => null);
  if (!data) throw new Error(译('这一页的服务还没加载，重启 Blueprint 后再打开'));
  if (!data.ok) throw new Error(data.message || 译('操作失败'));
  return data.value?.[key];
}
/** 后台只返回已开启且就绪的外部节点。 */
export const 外部可选 = (选项, 类型) => (选项?.外部们 || []).some(x => x.键 === Agent按类型[类型]?.executor);

export function 外部模型值(目录, 选, 继承模型, 类型) {
  const 当前 = 目录?.当前;
  const model = 选?.model || 继承模型?.model || 当前?.model || '';
  const 模型项 = 目录?.模型们?.find(row => row.id === model);
  const 通用档们 = model.startsWith('magpie:') || (类型 === 'antigravity' && 当前?.model !== model) ? [] : 目录?.档们;
  const 档们 = (模型项?.档们 ?? 通用档们 ?? []).filter(Boolean);
  const 继承档 = !继承模型?.model || 继承模型.model === model ? 继承模型?.effort : '';
  const 当前档 = (当前?.model || '') === model ? 当前?.effort : '';
  return { model, effort: 选?.effort || 继承档 || 当前档 || 模型项?.默认档 || '', 档们 };
}

export function useACP模型档(agent, model, 项目路径, 会话) {
  const [读取, set读取] = React.useState(null);
  const 键 = model ? JSON.stringify([agent, model, 项目路径, 会话]) : '';
  React.useEffect(() => {
    if (!键) return;
    let 活 = true;
    void 读外部模型目录(agent, { 项目路径, 会话, model }).then(目录 => {
      if (活) set读取({ 键, 目录: 目录?.当前?.model === model ? 目录 : null, 错: 目录?.错 });
    }).catch(error => { if (活) set读取({ 键, 错: error?.message || String(error) }); });
    return () => { 活 = false; };
  }, [键]);
  return 键 ? 读取?.键 === 键 ? 读取 : { 正在读: true } : null;
}

function 外部模型选择({ 类型, 选, set选, 可选, 只选模型 = false, 继承模型, 继承设置, 项目路径, 会话 }) {
  const { key, 驱动 } = Agent按类型[类型];
  const [目录, set目录] = React.useState(null), [话, set话] = React.useState('');
  React.useEffect(() => {
    let 活 = true, 次 = 0;
    const 读 = async () => {
      const 本次 = ++次;
      try {
        const 新 = await 读外部模型目录(key, { 项目路径, 会话 });
        if (活 && 本次 === 次) { set目录(新 || {}); set话(''); }
      } catch (error) {
        if (活 && 本次 === 次) { set目录({}); set话(error?.message || String(error)); }
      }
    };
    void 读();
    if (typeof window !== 'undefined') {
      window.addEventListener('blueprint-agents-changed', 读);
      window.addEventListener('blueprint-agents-readiness-changed', 读);
    }
    return () => {
      活 = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener('blueprint-agents-changed', 读);
        window.removeEventListener('blueprint-agents-readiness-changed', 读);
      }
    };
  }, [key, 项目路径, 会话]);
  const 模型们 = (目录?.模型们 || []).filter(row => row.id);
  const 网关模型们 = 模型们.filter(row => row.来源 === 'magpie');
  const 选项 = row => h('option', { key: row.id, value: row.id }, row.名字 || row.id);
  const 覆盖 = 选?.model || 选?.effort ? 选 : 继承设置;
  const 沿用 = 驱动 === 'ACP' && !目录?.设置?.model ? 继承模型 : null;
  const 选定模型 = 覆盖?.model || 沿用?.model;
  const 查询模型 = 驱动 === 'ACP' && 目录 && 选定模型 !== 目录.当前?.model ? 选定模型 : '';
  const 模型档 = useACP模型档(key, 查询模型, 项目路径, 会话);
  const 另选原生模型 = 驱动 === '原生' && 覆盖?.model && 覆盖.model !== 目录?.当前?.model;
  const 项目只选档 = 驱动 === 'ACP' && !覆盖?.model && !目录?.设置?.model;
  const 项目档 = !选定模型?.startsWith('magpie:') && (另选原生模型 || 项目只选档) ? 目录?.设置?.effort : '';
  const { model, effort, 档们 } = 外部模型值(模型档?.目录 || 目录, { ...覆盖, effort: 覆盖?.effort || 项目档 }, 沿用, 类型);
  const 说明 = 话 || 目录?.错 || 模型档?.错;
  const 未读 = 目录 ? 译('未读取到') : 译('正在读模型…');
  return h('div', { className: 'bpc-add-agent' },
    说明 ? h('p', { className: 'bpc-add-note', role: 'status' }, 说明) : null,
    h('div', { className: 'bpc-add-pick' },
      h('label', null, h('span', null, 译('模型')),
        h('select', { value: model, disabled: !可选 || !模型们.some(row => row.id !== model), onChange: e => {
          const model = e.target.value;
          const 新 = 外部模型值(目录, { model }, null, 类型);
          const effort = 新.档们.includes(选?.effort) ? 选.effort : '';
          set选(只选模型 && !effort ? { model } : { model, effort });
        } }, [!模型们.some(row => row.id === model) ? h('option', { key: model || '未报告', value: model, disabled: !model }, model || 未读) : null,
          ...模型们.filter(row => row.来源 !== 'magpie').map(选项),
          ...(网关模型们.length ? [h('optgroup', { key: 'magpie', label: 'Magpie' }, 网关模型们.map(选项))] : [])])),
      h('label', null, h('span', null, 译('思考强度')),
        h('select', { value: effort, disabled: !可选 || 只选模型 || !档们.some(档 => 档 !== effort),
          onChange: e => set选({ model: 选?.model || '', effort: e.target.value }) },
          [!档们.includes(effort) ? h('option', { key: effort || '未报告', value: effort, disabled: !effort }, effort || (模型档?.正在读 ? 译('正在读模型…') : 未读)) : null,
            ...档们.map(档 => h('option', { key: 档, value: 档 }, 档))]))));
}

/** 请左窗打开一个页签（框架.js 听 `blueprint-open-left-tab`）。 */
export const 去左窗页签 = (tab, detail = {}) => window.dispatchEvent(new CustomEvent('blueprint-open-left-tab', { detail: { tab, ...detail } }));

/**
 * 右边那块面板，任何地方的加号都打开它（段二 2.5）。`目标`：{ 上一层, 名字, 次 }（null＝关着）；
 * 方案里的（段二）多一栏 `方案: { 号, 键?, 名字?, 初? }`：有键＝改那一项（初＝它现在的值），没键＝往方案里加一项；方案里的没有关键信息（节点确认后自己写它的文件）。
 * `新增()`：改方案里的一项时，面板下面那个「新增节点」。`选项们()`：问后台 { 外部们, dsh, 大师们 }（GET platform?加节点=1）；
 * `提交(要)`：发 加节点，回编号；`关()`；`建好(编号)`：建好以后（画布拿去把镜头挪过去）。
 */
function 加节点面板(props) {
  const 草稿们 = React.useRef(new Map());
  const { 目标, 项目路径 } = props;
  if (!目标) return null;
  // 同一个加号保留草稿。每次打开仍重新读取可用 Agent 和模型。
  const 草稿键 = !目标.方案 && !目标.换类型
    ? JSON.stringify([项目路径, 目标.上一层, 目标.锚]) : null;
  const 草稿 = 草稿键 ? 草稿们.current.get(草稿键) : undefined;
  const 记草稿 = 草稿键 ? 值 => 草稿们.current.set(草稿键, 值) : null;
  const 清草稿 = () => { if (草稿键) 草稿们.current.delete(草稿键); };
  return h(加节点表单, { ...props, key: JSON.stringify([项目路径, 目标.锚, 目标.次]), 草稿, 记草稿, 清草稿 });
}

/** 导入卡跟着起始节点，右边为选项列和连线留出空间。 */
export function 导入卡位置(起点, 宽, 高, 右界 = Infinity) {
  return 起点 && 宽 && 高 ? { 左: Math.min(起点.l, 右界 - 宽), 上: 起点.t - 高 - 16 } : null;
}

function 加节点表单({ 面板Ref, 目标, 选项们, 提交, 关, 打开Agent管理, 建好, 新增, 改了, 读模型目录: 读模型目录Prop, 项目模型 = null, 项目路径, 草稿, 记草稿, 清草稿 }) {
  const 方案 = 目标.方案 || null, 换 = 目标.换类型 || null, 初 = 方案?.初 || 换?.初 || null;
  const 有母节点 = 目标.上一层 != null && !方案 && !换;
  const 母节点Agent = 是外部(目标.上一层类型) ? 目标.上一层类型 : '普通';
  const 能分支 = 有母节点 && !目标.模板预览;
  const 初张 = 落在哪张(初?.类型);
  const 草稿张 = 草稿?.张 === 'branch' && !能分支 ? null : 草稿?.张;
  const [选项, set选项] = React.useState(null);
  const 选项就绪 = 选项 !== null;
  const 能导入 = !!项目路径 && 选项?.导入会话 === true && !方案 && !换 && !目标.模板预览;
  const [类型, set类型] = React.useState(草稿?.类型 ?? 初?.类型 ?? '普通');
  const [挑着, set挑着] = React.useState((草稿张 && 草稿.挑着) ?? (!初 && 初张 === 'run')), [张, set张] = React.useState(草稿张 ?? 初张);
  const [大师, set大师] = React.useState(草稿?.大师 ?? 初?.大师 ?? null);
  const [输入名, set名字] = React.useState(草稿?.名字 ?? 初?.名字 ?? ''), [描述, set描述] = React.useState(初?.描述 ?? '');
  const [名字自动填, set名字自动填] = React.useState(草稿?.名字自动填 ?? false);
  const [关键信息, set关键信息] = React.useState(草稿?.关键信息 ?? 初?.关键信息 ?? '');
  const [错, set错] = React.useState(''), [忙, set忙] = React.useState(false);
  const [外部模型, set外部模型] = React.useState(草稿?.外部模型 ?? 初?.外部模型 ?? { model: '', effort: '' });
  const [模型, set模型] = React.useState(草稿?.模型 ?? 初?.模型 ?? null), [模型目录, set模型目录] = React.useState(null), [模型目录错, set模型目录错] = React.useState('');
  const [分支模型, set分支模型] = React.useState(草稿?.分支模型 ?? null);
  const [旧会话, set旧会话] = React.useState(null);
  const [导入来源们, set导入来源们] = React.useState([]);
  const 旧会话请求 = React.useRef(null);
  React.useEffect(() => () => 旧会话请求.current?.abort(), []);
  const 分支 = 张 === 'branch';
  const 导入 = 张 === 'import';
  const 分支名 = 译('新建对话分支');
  const 导入名 = 译('导入旧对话');
  const 名字 = 分支 && 名字自动填 ? 默认分支名字(目标) : 输入名;
  const 外部 = 是外部(类型);
  const 类们 = 类型选项们(选项, 初?.类型 || null);
  if (能分支) {
    const 预览Agent = 分支 ? 类型 : 母节点Agent;
    类们.unshift({ 键: 'branch', 名: Agent按类型[预览Agent]?.短名 || 'dsh',
      题: 分支名, 说: 译('从母节点最后完成的一轮接着聊。'), 能: true });
  }
  if (能导入) 类们.splice(能分支 ? 1 : 0, 0, { 键: 'import', 名: 'dsh', 题: 导入名,
    说: 译('把 Codex 或 Claude Code 的旧对话接到这里。'), 能: true });
  const 读旧会话 = ({ 来源 = 'codex', 搜索 = '', 追加 = false, 防抖 = false } = {}) => {
    if (追加 && (旧会话.读着 || !旧会话.更多)) return;
    旧会话请求.current?.abort();
    const 请求 = new AbortController(), { signal } = 请求;
    旧会话请求.current = 请求;
    const 页 = 追加 ? 旧会话.页 + 1 : 0;
    set旧会话(追加 ? { ...旧会话, 读着: true, 错: '' } : { 来源, 搜索, 页, 会话们: [], 读着: true, id: '' });
    const 更新 = 改 => {
      if (!signal.aborted) set旧会话(v => signal.aborted ? v : 改(v));
    };
    const 读取 = async () => {
      try {
        const 回 = await 读取外部会话列表(项目路径, 来源, 页, 搜索, signal);
        更新(v => {
          const 已显示 = new Set(v.会话们.map(项 => 项.id));
          return { ...v, 页, 读着: false, 更多: 回.更多, 会话们: [...v.会话们, ...回.会话们.filter(项 => !已显示.has(项.id))] };
        });
      } catch (error) { 更新(v => ({ ...v, 读着: false, 错: error.message })); }
    };
    if (防抖) {
      const 定时 = setTimeout(读取, 200);
      signal.addEventListener('abort', () => clearTimeout(定时), { once: true });
    } else void 读取();
  };
  const 找导入来源 = async () => {
    旧会话请求.current?.abort();
    const 请求 = new AbortController(), { signal } = 请求;
    旧会话请求.current = 请求;
    set导入来源们([]);
    set旧会话({ 读着: true });
    try {
      const 们 = await 读取导入来源(项目路径, signal);
      if (signal.aborted) return;
      set导入来源们(们);
      const 初 = 们.find(项 => 项.key === 'codex') ?? 们.find(项 => 项.key !== 'dsh') ?? 们[0];
      if (初) 读旧会话({ 来源: 初.key });
      else set旧会话({ 读着: false });
    } catch (error) { if (!signal.aborted) set旧会话({ 读着: false, 错: error.message }); }
  };
  const 名框 = React.useRef(null);
  React.useEffect(() => {
    let 活 = true;
    let 选项次 = 0;
    const 读选项 = () => { const 次 = ++选项次; return Promise.resolve(选项们?.()).then(果 => { if (活 && 次 === 选项次) set选项(果 || {}); }).catch(() => { if (活 && 次 === 选项次) set选项({}); }); };
    void 读选项();
    const 读目录 = () => Promise.resolve((读模型目录Prop || 读模型目录)()).then(果 => { if (活) { set模型目录(果 || { groups: [] }); set模型目录错(''); } })
      .catch(error => { if (活) set模型目录错(error?.message || String(error)); });
    void 读目录();
    window.addEventListener('blueprint-models-changed', 读目录);
    window.addEventListener('blueprint-agents-changed', 读选项);
    window.addEventListener('blueprint-agents-readiness-changed', 读选项);
    return () => {
      活 = false;
      window.removeEventListener('blueprint-models-changed', 读目录);
      window.removeEventListener('blueprint-agents-changed', 读选项);
      window.removeEventListener('blueprint-agents-readiness-changed', 读选项);
    };
  }, []);
  React.useEffect(() => {
    if (!选项 || 导入) return;
    if (分支) {
      if (外部 && 类型 !== 母节点Agent && !外部可选(选项, 类型)) { set类型(母节点Agent); set分支模型(null); }
      return;
    }
    if (张 === 'run' || 张 === 初?.类型 || 外部可选(选项, 张)) return;
    set张('run'); set类型('普通'); set大师(null); set挑着(true);
    set外部模型({ model: '', effort: '' });
  }, [选项, 张, 分支, 导入, 初?.类型, 类型, 母节点Agent, 外部]);
  const 自动焦点类型 = 分支 ? 'branch' : 类型;
  React.useEffect(() => { if (自动焦点类型 && (自动焦点类型 !== '专家' || 大师)) 名框.current?.focus({ preventScroll: true }); }, [自动焦点类型, 大师, 挑着, 张]);
  // 点图纸上的空白处就收起（11-22 晚用户：「点击空白处自动关闭这个界面」）：按下、松开没挪动（拖图纸不算），点在图纸里、不在面板里，
  // 也不在卡片、按钮、输入框、收件箱这些有东西的地方。收起时保留草稿。
  const 关Ref = React.useRef(关);
  关Ref.current = () => { if (!忙) 关(); };
  React.useEffect(() => {
    let 起 = null;
    const 空白 = t => t instanceof Element && t.closest('.bpc') && !面板Ref?.current?.contains(t)
      && !t.closest('button, a, input, textarea, select, label, [role=button], [contenteditable], .ntree, .bpc-inbox, .bpc-confirm-dialog');
    const 按 = e => { 起 = e.button === 0 && 空白(e.target) ? { x: e.clientX, y: e.clientY } : null; };
    const 松 = e => { if (起 && Math.hypot(e.clientX - 起.x, e.clientY - 起.y) < 5 && 空白(e.target)) 关Ref.current?.(); 起 = null; };
    document.addEventListener('pointerdown', 按, true); document.addEventListener('pointerup', 松, true);
    return () => { document.removeEventListener('pointerdown', 按, true); document.removeEventListener('pointerup', 松, true); };
  }, []);
  const [星, set星] = React.useState(读星);
  // 画布用表单数据更新虚线卡，也会在左侧卡片变化时重算连线。
  React.useLayoutEffect(() => { 改了?.({ 类型: 类型 || '普通', 大师: 大师 || '', 名字: 名字.trim() }); }, [类型, 大师, 名字, 张, 类们.length, 选项就绪]);
  // 就地新建一位大师（11-23 用户：「点击新建大师界面，现在是 bug，没有实现应该对应的状态」——空白蓝图上左窗是藏着的，原来跳「大师」页签什么也看不到）：
  // 右边换成一张小表（名称、给上级看的一句、给它自己看的岗位页），存好回到这里、自动挑上它。带的技能照旧在左窗「大师」页签里加。
  const [新大师, set新大师] = React.useState(草稿?.新大师 ?? null);
  React.useLayoutEffect(() => {
    if (导入) return;
    记草稿?.({ 类型, 挑着, 张, 大师, 名字: 输入名, 名字自动填, 关键信息, 模型, 外部模型, 分支模型, 新大师 });
  }, [导入, 类型, 挑着, 张, 大师, 输入名, 名字自动填, 关键信息, 模型, 外部模型, 分支模型, 新大师]);
  const 切星 = 名 => set星(previous => { const 新 = { ...previous, [名]: !有星(previous, 名) }; 记星(新); return 新; });
  // spark、plan 在列表里单独两行（内置们），不和专家目录混排（11-24、11-30）。
  const 大师们 = 排大师((选项?.大师们 || []).filter(x => !单列大师.includes(x.名)), 星);
  const 存新大师 = async () => {
    const 名 = String(新大师?.名 || '').trim();
    if (!名) { set错(译('要写名称')); return; }
    set忙(true); set错('');
    try {
      const response = await fetch('/studio/api/masters', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 动作: '存', 名, 一句: 新大师.一句 || '', 技能们: [], 岗位页: 新大师.岗位页 || '', 模型: 新大师.模型 || null }) });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) throw new Error(data?.message || 译('操作失败'));
      const 存的 = data.value?.大师?.名 || 名;
      set选项(当前 => ({ ...(当前 || {}), 大师们: data.value?.大师们 || [...(当前?.大师们 || []), { 名: 存的, 一句: 新大师.一句 || '', 模型: 新大师.模型 || null }] }));
      set新大师(null); 挑(存的);
    } catch (error) { set错(error?.message || String(error)); }
    finally { set忙(false); }
  };
  const 交 = async event => {
    event.preventDefault();
    if (忙 || (导入 && !旧会话?.id)) return;
    if (新大师) { await 存新大师(); return; }
    if (外部 && 类型 !== (分支 ? 母节点Agent : 初?.类型) && !外部可选(选项, 类型)) { set错(译('{name} 尚未启用或未就绪', { name: 外部名(类型) })); return; }
    if (换) {
      const 要 = 换类型要(换.编号, 初, { 类型, 大师, 名字, 关键信息, 外部模型, 模型 });
      if (要.错) { set错(要.错); return; }
      set忙(true); set错('');
      try { await 提交(要, 目标); 关(); 建好?.(null, 要); }
      catch (error) { set错(error?.message || String(error)); set忙(false); }
      return;
    }
    const 要 = 导入 ? { 动作: '导入外部会话', 上一层: 目标.上一层, 来源: 旧会话.来源, id: 旧会话.id } : 分支
      ? (名字.trim() ? { 动作: '新建对话分支', 上一层: 目标.上一层, 类型,
        ...(!名字自动填 ? { 名字: 名字.trim() } : {}),
        ...(分支模型?.model && 外部 ? { 外部模型: 分支模型 } : {}),
        ...(分支模型?.provider && 分支模型?.model && !外部 ? { 模型: 模型干净(分支模型) } : {}) } : { 错: 译('要写名字') })
      : 加节点要(目标.上一层, { 类型, 大师, 名字, 描述: 方案 ? 描述 : undefined, 关键信息, 外部模型, 模型: 方案 ? null : 模型 });
    if (要.错) { set错(要.错); return; }
    set忙(true); set错('');
    try { const 编号 = await 提交(要, 目标); 清草稿(); 关(); 建好?.(编号, 要); }
    catch (error) { set错(error?.message || String(error)); set忙(false); }
  };
  // 卡头上类型字后面写它建好后的编号，照图纸上节点卡的样子（常规 N3）；方案里的确认了才有号。
  const 号 = 换 ? String(换.编号) : 方案 ? (初?.编号 || 译('待定')) : 预计编号(目标.节点们, 选项?.下一个编号);
  const 卡模型 = 类型 === '专家' && 大师 ? (选项?.大师们 || []).find(x => x.名 === 大师)?.模型 || null : null;
  // dsh 里先挑一种再填，点「换一个」回到列表。
  const 步 = 张 === 'run' && 挑着 ? 'master' : 'info';
  const 题 = 换 ? { 题: 译('改节点「{name}」', { name: 初?.名字 || 换.编号 }), 位: 译('还没开工，类型也能换') } : 面板题(目标.上一层, 目标.名字, 方案);
  // 11-30 用户：「这里，最上面一排显示自定义节点」——在最上面一排新开、选的是 dsh 那张时，顶上灰字写「自定义节点」。
  // 又：「codex 和 Claude code 显示的最上面一排是什么东西，给我去掉」——这两张在最上面一排新开时不写灰字。
  if (!换 && !方案 && 目标.上一层 == null) 题.位 = 张 === 'run' ? 译('自定义节点') : '';
  // 左边选、右边填（11-22 晚样稿乙）；11-23 起左边那一列拆出面板、变成悬浮的节点卡（见下面 return 前的说明）。面板底下：左边一句提醒（有错就换成错），右边取消、建好。
  // 自动填进去的名字（上一位大师名、spark、plan）跟着换；spark、plan 默认就叫这个名字。
  const 能换名 = !名字.trim() || 名字 === 大师 || 单列大师.includes(名字) || (分支 && 名字自动填);
  const 换名 = 新 => { if (能换名) set名字(新); };
  const 挑 = 名 => {
    set挑着(false); set错('');
    set类型(名 ? '专家' : '普通'); set大师(名);
    换名(名 || '');
  };
  /** dsh 先开预设列表，对话分支和外部节点直接显示表单。 */
  const 选张 = k => {
    if (张 === k) { set错(''); return; }
    if (导入) 旧会话请求.current?.abort();
    set张(k); set挑着(k === 'run'); set新大师(null);
    set类型(k === 'branch' ? 母节点Agent : k === 'run' || k === 'import' ? '普通' : k); set大师(null);
    set名字自动填(k === 'branch' && 能换名);
    换名('');
    set外部模型({ model: '', effort: '' }); set分支模型(null); set错('');
    if (k === 'import') void 找导入来源();
  };
  const 行 = x => h('button', { key: x.键, type: 'button', className: 'bpc-add-kind',
    'data-import-card': x.键 === 'import' ? '' : undefined, 'aria-pressed': 张 === x.键, disabled: 忙 || !x.能, onClick: () => 选张(x.键) },
    // 11-23 用户：「这个界面的这个左侧列表本身就是四个和真实的节点一样的格式」——每一行画成图纸上的节点卡：左边一条脊、顶上一层类型字、名字一行、下面一行介绍。
    h('i', { className: 'bpc-add-kind-spine', 'aria-hidden': true }),
    // run 那张卡顶写它现在是哪一种（run · agent、run · Codex……）。
    h('span', { className: 'bpc-add-kind-head' }, x.键 === 'run' && 张 === 'run' ? `dsh · ${类型 === '专家' && 大师 ? 大师 : 类型字.普通}` : x.名, h('b', null, 号)),
    h('b', { className: 'bpc-add-kind-name' }, x.题),
    h('span', { className: 'bpc-add-kind-say' }, x.说));
  const 卡片们 = 类们.map(行);
  const 旧对话卡数 = Number(能分支) + Number(能导入);
  if (旧对话卡数) {
    const 标记 = 译('新建节点');
    卡片们.splice(旧对话卡数, 0, h('div', { key: '节点分割线', className: 'bpc-add-kind-divider', role: 'separator', 'aria-label': 标记,
      'data-import-only': 能分支 ? undefined : '' }, 标记));
  }
  const 改新 = (k, v) => set新大师(当前 => ({ ...当前, [k]: v }));
  const 名字栏 = h('label', null, h('span', null, 译('名字')),
    h('input', { ref: 名框, value: 名字, maxLength: 分支 ? 分支名字上限 : 40, autoComplete: 'off', placeholder: 译('几个字，比如：关卡设计'),
      onChange: e => { set名字自动填(false); set名字(e.target.value); } }));
  const 母节点 = 分支 && 类型 === 母节点Agent ? 目标.节点们?.find(n => n.node_id === 目标.上一层) : null;
  const 分支默认模型 = 类型 === 母节点Agent ? 译('沿用母节点模型') : 译('跟项目设置');
  const 分支Agent们 = 分支 ? 类型选项们(选项 ?? { 外部们: 外部 ? [{ 键: Agent按类型[类型].executor }] : [] }, 母节点Agent) : [];
  const 右 = 导入 ? h('div', { className: 'bpc-add-step bpc-add-import' }, ...外部会话选择(h, { ...旧会话, 忙, 来源们: 导入来源们 }, {
    选来源: 来源 => { set错(''); 读旧会话({ 来源, 搜索: 旧会话.搜索 }); },
    改搜索: 搜索 => { set错(''); 读旧会话({ 来源: 旧会话.来源, 搜索, 防抖: true }); },
    选会话: id => { set错(''); set旧会话(v => ({ ...v, id })); },
    加载更多: () => 读旧会话({ 来源: 旧会话.来源, 搜索: 旧会话.搜索, 追加: true }),
    重试: () => 旧会话.来源 ? 读旧会话({ 来源: 旧会话.来源, 搜索: 旧会话.搜索 }) : void 找导入来源(),
  })) : 分支 ? h('div', { className: 'bpc-add-step' },
    名字栏,
    h('div', { className: 'bpc-add-branch-options' },
      h('div', { className: 'bpc-add-pick' },
        h('label', null, h('span', null, 'Agent'),
          h('select', { value: 类型, disabled: 忙, onChange: e => {
            set类型(e.target.value); set分支模型(null); set错('');
          } }, 分支Agent们.map(项 =>
            h('option', { key: 项.键, value: 项.键 === 'run' ? '普通' : 项.键 }, 项.题))))),
      外部 ? h(外部模型选择, { key: 类型, 类型, 选: 分支模型, set选: set分支模型, 可选: !忙, 只选模型: true,
        继承模型: 母节点?.外部当前模型, 继承设置: 母节点?.外部模型, 项目路径, 会话: 母节点?.会话 })
        : h(节点模型块, { 目录: 模型目录, 目录错: 模型目录错, 选: 分支模型, set选: set分支模型, 只选模型: true, 默认项: 分支默认模型 })))
    : 步 === 'master' && 新大师 ? h('div', { className: 'bpc-add-step' },
      h('p', { className: 'bpc-add-lead' }, 译('新建自定义节点'),
        h('button', { type: 'button', className: 'bpc-add-back', onClick: () => { set新大师(null); set错(''); } }, 译('回到列表'))),
      h('label', null, h('span', null, 译('名称')),
        h('input', { value: 新大师.名, maxLength: 40, autoFocus: true, autoComplete: 'off', placeholder: 译('比如：PPT 制作'), onChange: e => 改新('名', e.target.value) })),
      h('label', null, h('span', null, 译('一句话'), h('small', null, 译('给派活的人看：它擅长什么'))),
        h('input', { value: 新大师.一句, maxLength: 600, autoComplete: 'off', placeholder: 译('比如：做演示文稿，大纲、版式、成品 .pptx'), onChange: e => 改新('一句', e.target.value) })),
      // 这一类节点默认用的模型和思考程度（12-04）：用它开的节点都照这个，开的时候还能单独换。
      h(模型挑选, { 选: 新大师.模型 || null, set选: v => 改新('模型', v), 说: 译('跟项目：用它开的节点照项目的模型') }),
      h('label', { className: 'bpc-add-grow' }, h('span', null, 译('岗位页'), h('small', null, 译('给它自己看：它是谁、怎么干活、交什么'))),
        h('textarea', { value: 新大师.岗位页, onChange: e => 改新('岗位页', e.target.value) })))
    : 步 === 'master' ? h('div', { className: 'bpc-add-step' },
      h('p', { className: 'bpc-add-lead' }, 译('挑一种')),
      h('div', { className: 'bpc-add-masters', role: 'list' },
        h('div', { key: '·通用', role: 'listitem', className: 'bpc-add-master', 'data-general': '' },
          h('button', { type: 'button', className: 'bpc-add-master-pick', 'aria-pressed': 类型 === '普通', onClick: () => 挑(null) },
            h('b', null, 译('通用'), h('small', { className: 'bpc-add-system' }, 译('默认'))), h('span', null, 译('无预设')))),
        // spark、plan：系统自带的两种，跟在通用后面，不带星（11-30）。
        内置们().map(x => h('div', { key: '·' + x.名, role: 'listitem', className: 'bpc-add-master', 'data-general': '' },
          h('button', { type: 'button', className: 'bpc-add-master-pick', 'aria-pressed': 类型 === '专家' && 大师 === x.名, onClick: () => 挑(x.名) },
            h('b', null, x.题, h('small', { className: 'bpc-add-system' }, 译('系统自带'))), h('span', null, x.说)))),
        大师们.map(x => { const 亮 = 有星(星, x.名); return h('div', { key: x.名, role: 'listitem', className: 'bpc-add-master', 'data-star': 亮 ? '' : undefined },
          h('button', { type: 'button', className: 'bpc-add-master-pick', 'aria-pressed': 类型 === '专家' && 大师 === x.名, onClick: () => 挑(x.名) },
            h('b', null, x.名, x.系统 ? h('small', { className: 'bpc-add-system' }, 译('系统自带')) : null), x.一句 ? h('span', null, x.一句) : null),
          h('button', { type: 'button', className: 'bpc-add-star', 'aria-pressed': 亮, 'aria-label': 亮 ? 译('取消星标「{name}」', { name: x.名 }) : 译('星标「{name}」', { name: x.名 }),
            title: 亮 ? 译('取消星标') : 译('星标：排到最上面'), onClick: () => 切星(x.名) }, 亮 ? '★' : '☆')); }),
        h('button', { type: 'button', 'data-new-master': '', onClick: () => { set新大师({ 名: '', 一句: '', 岗位页: '' }); set错(''); } }, 译('＋ 新建自定义节点'))),
      选项 && !大师们.length ? h('p', { className: 'bpc-add-note' }, 译('还没有别的自定义节点。点「新建自定义节点」写一个，存好就能挑。')) : null)
    : h('div', { className: 'bpc-add-step' },
      张 === 'run' ? h('p', { className: 'bpc-add-lead' }, ...(类型 === '专家' && 单列大师.includes(大师) ? [h('b', { key: 'b' }, 内置们().find(x => x.名 === 大师)?.题 || 大师)]
          : 类型 === '专家' && 大师 ? [译('自定义节点'), h('b', { key: 'b' }, 大师)] : [h('b', { key: 'b' }, 译('通用'))]),
        h('button', { type: 'button', className: 'bpc-add-back', onClick: () => { set挑着(true); set错(''); } }, 译('换一个'))) : null,
      外部 && !方案 ? h(外部模型选择, { key: 类型, 类型, 选: 外部模型, set选: set外部模型, 项目路径,
        继承模型: 初?.类型 === 类型 ? 初.外部当前模型 : null, 会话: 初?.类型 === 类型 ? 初.会话 : null,
        可选: 类型 === 初?.类型 || 外部可选(选项, 类型) }) : null,
      // dsh 那张（通用、spark、plan、自定义节点）：挑模型（12-04）。方案里的一项不在这里挑，确认后照项目的。
      张 === 'run' && !方案 ? h(节点模型块, { 目录: 模型目录, 目录错: 模型目录错, 选: 模型, set选: set模型,
        // 「默认」用哪个：挑的自定义节点卡上设了模型就照卡上的，不然跟项目。
        默认的: 卡模型 ? { 模型: 卡模型, 从: 大师 } : { 模型: 项目模型 },
        偏档: 类型 === '专家' && 单列大师.includes(大师) ? 'low' : 'high' }) : null,
      名字栏,
      // 卡上那一行描述不再另写（11-22 晚用户）：新建的取关键信息第一行；方案里的一项是提方案的节点写的，照旧能改。
      方案 ? h('label', null, h('span', null, 译('描述'), h('small', null, 译('一句话，写在卡上'))),
        h('input', { value: 描述, maxLength: 25, autoComplete: 'off', placeholder: 译('它管什么，比如：做每一关的地图和难度'), onChange: e => set描述(e.target.value) })) : null,
      方案 ? h('p', { className: 'bpc-add-note' }, 译('这是还没确认的方案：你点方案旁边的「确认」它才建出来，建好以后由提方案的那个节点给它写好文件、让它开工。'))
        : h('label', { className: 'bpc-add-grow' }, h('span', null, 译('关键信息'), h('small', null, 译('它一开始就会读到'))),
          h('textarea', { value: 关键信息, maxLength: 4000, placeholder: 译('要做成什么样、边界在哪、交什么。几句话就行'), onChange: e => set关键信息(e.target.value),
            onKeyDown: e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.currentTarget.form.requestSubmit(); } } })));
  // 11-23 用户：「把节点分开，变成一个磁块悬浮，最右侧还是一个界面……节点的设计与 blueprint 的节点完全一样」，挑了磁块样稿甲（`草稿/驾驶舱/加节点磁块样稿-2026-11-23.html`）：
  // 几种节点各是一张悬浮的节点卡、竖着一列，图纸从新节点（虚线卡）用直角线分给每一张；选中的那张再连一条直角线到右边的面板。
  // 外面这一层只管摆（画布按它定位、看点在不在它里面）；中间空着的地方点下去算点在图纸上。
  const 设置名 = 译('Agent 管理');
  return h('aside', { ref: 面板Ref, className: 'bpc-add-float', 'data-has-branch': 旧对话卡数 ? '' : undefined,
    'data-options-ready': 选项就绪 ? '' : undefined, 'aria-label': 译('加一个节点'),
    onKeyDown: event => { event.stopPropagation(); if (event.key === 'Escape') { event.preventDefault(); 关Ref.current(); } },
    onPointerDown: event => event.stopPropagation() },
    h('div', { className: 'bpc-add-kinds', role: 'group', 'aria-label': 译('选一种') }, 卡片们,
      h('button', { type: 'button', className: 'bpc-add bpc-add-agent-settings', title: 设置名, 'aria-label': 设置名,
        disabled: 忙, onClick: 打开Agent管理 }, '+')),
    h('section', { className: 'bpc-add-panel', 'data-branch': 分支 ? '' : undefined },
    h('header', null,
      h('strong', null, 导入 ? 导入名 : 分支 ? 分支名 : 题.题), 题.位 ? h('span', null, 题.位) : null,
      h('button', { type: 'button', disabled: 忙, onClick: () => 关Ref.current(), 'aria-label': 译('关闭') }, '×')),
    h('form', { className: 'bpc-add-body', onSubmit: 交, noValidate: true },
      h('div', { className: 'bpc-add-side' }, 右),
      h('div', { className: 'bpc-add-foot' },
        错 ? h('p', { className: 'bpc-add-error', role: 'alert' }, 错) : h('p', { className: 'bpc-add-note' }, 导入 ? 译('导入后，发一句话就能继续。') : 新大师 ? 译('所有项目共用；要带技能，去左窗「自定义节点」页签') : 换 ? 译('改好以后照旧停着，点开始它才动') : 方案 ? 译('方案确认后才建') : 译('建好先停着，点开始它才动')),
        方案?.键 != null && 新增 ? h('button', { type: 'button', className: 'bpc-add-more', onClick: 新增 }, 译('＋ 新增节点')) : null,
        h('button', { type: 'button', disabled: 忙, onClick: () => { 清草稿(); 关(); } }, 译('取消')),
        h('button', { type: 'submit', className: 'is-primary', disabled: 忙 || (导入 ? !旧会话?.id : 步 !== 'info' && !新大师) }, 导入 ? (忙 ? 译('正在导入…') : 译('导入为新节点')) : 新大师 ? (忙 ? 译('正在存…') : 译('存好'))
          : 忙 ? (换 ? 译('正在改…') : 译('正在建…')) : 换 ? 译('改好') : 方案?.键 != null ? 译('改好') : 方案 ? 译('加进方案') : 译('建好'))))));
}
