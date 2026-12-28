// 项目工具条、空图和卡旁的加号共用新建面板。
// 手动新建可直接选自定义节点创建，也可选 Agent、填写名字和关键信息后创建。
// 模板、方案、换类型和会话导入/分支沿用各自的编辑表单。
// POST `{动作:'加节点', 上一层, 类型, 名字, 描述, 关键信息, 大师?}`（接口 2.5）。
// 模板不在这里（11-23 用户：「模板不是在新建节点这里面的，而是一个单独的启动路径」）：在主页左边一列（首页.js），存成模板在顶栏蓝图名下拉里。
// 11-14 到 11-21 的"加号往右长出来的小框、只填名字、先灰着等上一级定章程"那一版搬进了 `回收站/驾驶舱-2026-11-22/`。
import { 当前语言, 译, 译境 } from '../../../viewer/界面语言.js';
import { 外部Agent们, Agent按类型 } from '../defaults/src/外部agent/目录.js';
import { 分支默认名称, 分支名字上限 } from '../defaults/src/内核/分支命名.js';
import { 类型字, 节点叫法 } from './台树.js';

const 外部卡片说明 = ({ key, 名 }) => ({
  codex: 译('交给 Codex 做：在它自己的程序里跑，用你的 ChatGPT 账号。'),
  claudeCode: 译('交给 Claude Code 做：在它自己的程序里跑，用你的 Claude 账号。'),
  antigravity: 译('在 Antigravity 中运行，可选模型和思考强度。'),
  pi: 译('使用 Pi 的账号，可选模型和思考强度。'),
  kimiCode: 译('使用 Kimi Code 的账号和模型。'),
  miniMaxCode: 译('使用 MiniMax Code 的账号和模型。'),
  grok: 译('使用 Grok Build 的账号和模型。'),
  zcode: 译('使用 ZCode 的账号和模型。'),
  doubaoWork: 译('使用豆包工作的账号。'),
})[key] || 译('使用 {name} 的账号和模型。', { name: 名 });

/** Agent 卡：外部 Agent 已就绪或正被编辑时才显示。 */
export function 类型选项们(选项 = null, 现在的 = null) {
  const 外置 = 外部Agent们.filter(项 => 外部可选(选项, 项.类型) || 现在的 === 项.类型);
  return [
    { 键: 'run', 类型: '普通', 名: 'dsh', 题: 'DeepSeek Harness', 说: 译('使用 DeepSeek Harness，可选模型和思考强度。'), 能: true },
    ...外置.map(项 => ({ 键: 项.类型, 类型: 项.类型, 名: 类型字[项.类型], 题: 类型字[项.类型], 说: 外部卡片说明(项), 能: true })),
  ];
}
const 是外部 = 类型 => Object.hasOwn(Agent按类型, 类型);
const 外部模型干净 = (类型, 选) => 是外部(类型) && (选?.model || 选?.effort)
  ? { model: 选.model || '', effort: 选.effort || '' } : null;
export const 落在哪张 = (类型, 大师) => 大师 && 类型 !== '普通' ? 'presets' : 是外部(类型) ? 类型 : 'run';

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
/** 用已保存的星标，没动过的默认不带星。 */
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

function 默认分支名字({ 上一层, 名字, 节点们 = [] }) {
  const 母节点 = 节点们.find(节 => 节.node_id === 上一层);
  const 子们 = 节点们.filter(节 => 节.上一层 === 上一层 && !节.灰 && !节.队员)
    .map(节 => ({ 名字: 节.改前?.名字 || 节.名字, 分支: 节.分支 }));
  return 分支默认名称({ 编号: 上一层, 名字: 母节点?.名字 || 名字 }, 子们);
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
    ...(大师 && 类型 !== '普通' ? { 大师 } : {}),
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
  const 选的大师 = 类型 === '普通' ? '' : (大师 || '');
  const 换了 = 类型 !== (初?.类型 || '普通') || 选的大师 !== (初?.大师 || '');
  // 模型（12-04）：dsh 节点挑的和它原来的不一样才带；null＝改回跟项目。
  const dsh = !是外部(类型), 新模型 = dsh && 模型?.provider && 模型?.model ? 模型干净(模型) : null;
  const 改模型 = dsh && JSON.stringify(新模型) !== JSON.stringify(初?.模型 ? 模型干净(初.模型) : null);
  const 外模型 = 外部模型干净(类型, 外部模型);
  const 改外模型 = 是外部(类型) && JSON.stringify(外模型) !== JSON.stringify(外部模型干净(初?.类型, 初?.外部模型));
  if (!换了 && !改名 && !改字 && !改模型 && !改外模型) return { 错: 译('还没改什么') };
  return { 动作: '改节点', 编号: String(编号), 类型, 大师: 选的大师,
    ...(改名 ? { 名字: 名 } : {}), ...(改字 ? { 关键信息: String(关键信息).trim() } : {}), ...(改模型 ? { 模型: 新模型 } : {}),
    ...(改外模型 ? { 外部模型: 外模型 } : {}) };
}

/* ── dsh 节点的模型（12-04 用户：「新建节点阶段，DeepSeek harness 节点的选项里面，可以有方便的切换不同的模型的前端，包括 DeepSeek，glm，minimax，Kimi」）：
   模型、思考强度两个下拉框；模型按服务商分组，清单来自 dsh 的模型目录（RPC llm.models）。只有接上了的服务商才有模型。
   挑了就存成这个节点自己的模型（内核 节点模型），开会话时盖过别的；没另选就沿用自定义节点卡或项目的模型。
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

const 模型键 = 选 => 选?.provider && 选?.model ? 选.provider + '\n' + 选.model : '';

function 节点模型值(目录, 选, 建议) {
  const 路 = 选 || 建议 || 目录?.default;
  if (!模型键(路)) return null;
  const 模型 = 目录?.groups?.find(g => g.id === 路.provider)?.models?.find(m => m.id === 路.model);
  const effort = 选?.reasoningEffort || 模型?.reasoning?.defaultEffort || '';
  return { provider: 路.provider, model: 路.model, ...(effort ? { reasoningEffort: effort } : {}) };
}

/** `选`为空时直接显示沿用的模型；表单仍只提交手动选择。 */
function 节点模型块({ 目录, 目录错, 选, set选, 继承模型, 偏档, 说 = '', 节点级 = false }) {
  const 组们 = (目录?.groups || []).filter(g => g.models?.length);
  const 实际选 = 节点级 ? 节点模型值(目录, 选, 继承模型) : 选 || 继承模型;
  const 当前键 = 模型键(实际选);
  const 继承键 = 模型键(继承模型);
  const 找模型 = (provider, model) => 组们.find(g => g.id === provider)?.models.find(m => m.id === model);
  const 现模型 = 找模型(实际选?.provider, 实际选?.model);
  const 档们 = 现模型?.reasoning?.efforts || [];
  const 说明 = 目录错 ? 译('模型目录读取失败：{error}', { error: 目录错 })
    : 目录 && !选 ? 说 : '';
  return h('div', { className: 'bpc-add-model' },
    h('div', { className: 'bpc-add-pick' },
      h('label', null, h('span', null, 译('模型')),
        h('select', { value: 当前键, disabled: !组们.length, onChange: e => {
          const 键 = e.target.value;
          if (!键) return;
          if (!节点级 && 键 === 继承键) { set选(null); return; }
          const [provider, model] = 键.split('\n'), 模 = 找模型(provider, model);
          set选({ provider, model, reasoningEffort: 节点级 ? 模?.reasoning?.defaultEffort || '' : 起始档(模, 偏档) });
        } },
          !当前键 ? h('option', { value: '', disabled: true }, 目录错 ? 译('未读取到')
            : !目录 ? 译('正在读模型…') : 组们.length ? 译('请选择模型') : 译('暂时没有可选的模型'))
            : !现模型 ? h('option', { value: 当前键 }, 模型名Of(目录, 实际选)) : null,
          继承键 && 继承键 !== 当前键 && !找模型(继承模型.provider, 继承模型.model)
            ? h('option', { value: 继承键 }, 继承模型.model) : null,
          组们.map(g => h('optgroup', { key: g.id, label: g.name || g.id },
            g.models.map(m => h('option', { key: m.id, value: g.id + '\n' + m.id }, m.name || m.id)))))),
      h('label', null, h('span', null, 译('思考强度')),
        h('select', { value: 实际选?.reasoningEffort || '', disabled: !档们.length, onChange: e => set选({ ...实际选, reasoningEffort: e.target.value }) },
          [h('option', { key: '__默认', value: '', disabled: 节点级 && !!档们.length }, 节点级 && 档们.length ? 译('请选择思考强度') : 译('模型默认')),
            ...档们.map(档 => h('option', { key: 档.id, value: 档.id, title: 档.description || undefined }, 档.name || 档.id))]))),
    说明 ? h('p', { className: 'bpc-add-note' }, 说明) : null,
    目录 && !组们.length && !目录错 ? h('button', { type: 'button', className: 'bpc-add-goto', onClick: 去API页 }, 译('去 API 页')) : null);
}

/** 自己读目录的那一份，由左窗「自定义节点」页使用。 */
function 模型挑选({ 选, set选, 偏档 = 'high', 说 = '' }) {
  const [目录, set目录] = React.useState(null), [错, set错] = React.useState('');
  React.useEffect(() => {
    let 活 = true;
    const 读 = () => 读模型目录().then(果 => { if (活) { set目录(果 || { groups: [] }); set错(''); } }).catch(error => { if (活) set错(error?.message || String(error)); });
    void 读();
    window.addEventListener('blueprint-models-changed', 读);
    return () => { 活 = false; window.removeEventListener('blueprint-models-changed', 读); };
  }, []);
  return h(节点模型块, { 目录, 目录错: 错, 选, set选, 偏档, 说, 继承模型: 目录?.default });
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

function use外部模型档(agent, model, 项目路径, 会话) {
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

function 外部模型选择({ 类型, 选, set选, 可选, 分支 = false, 配置预设 = false, 继承模型, 继承设置, 项目路径, 会话, 节点值Ref }) {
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
  const 选项 = row => h('option', { key: row.id, value: row.id }, row.名字 === '原生默认模型' ? 译('原生默认模型') : row.名字 || row.id);
  const 覆盖 = 选?.model || 选?.effort ? 选 : 继承设置;
  const 沿用 = 驱动 === 'ACP' && !目录?.设置?.model ? 继承模型 : null;
  const 选定模型 = 覆盖?.model || 沿用?.model;
  const 查网关档 = 选定模型?.startsWith('magpie:') && !覆盖?.effort;
  const 查询模型 = (驱动 === 'ACP' || 查网关档 || (节点值Ref && !覆盖?.effort))
    && 目录 && 选定模型 !== 目录.当前?.model ? 选定模型 : '';
  const 模型档 = use外部模型档(key, 查询模型, 项目路径, 会话);
  const 另选原生模型 = 驱动 === '原生' && 覆盖?.model && 覆盖.model !== 目录?.当前?.model;
  const 项目只选档 = 驱动 === 'ACP' && !覆盖?.model && !目录?.设置?.model;
  const 项目档 = !选定模型?.startsWith('magpie:') && (另选原生模型 || 项目只选档) ? 目录?.设置?.effort : '';
  const 本次目录 = 模型档?.目录 || 目录;
  const 显示设置 = { ...覆盖, effort: 覆盖?.effort || (节点值Ref ? '' : 项目档) };
  const { model, effort: 显示档, 档们 } = 外部模型值(本次目录, 显示设置, 沿用, 类型);
  const 模型项 = 本次目录?.模型们?.find(项 => 项.id === model);
  const effort = 节点值Ref ? 显示设置.effort || 模型项?.默认档 || (档们.length === 1 ? 档们[0] : '') : 显示档;
  const 档位已知 = Array.isArray(模型项?.档们) || (本次目录?.当前?.model === model && Array.isArray(本次目录?.档们));
  React.useEffect(() => {
    if (!节点值Ref) return;
    节点值Ref.current = { 类型, model, effort, 待选档: !effort && (!档位已知 || 档们.length > 0) };
  }, [节点值Ref, 类型, model, effort, 档位已知, 档们.length]);
  const 说明 = 话 || 目录?.错 || 模型档?.错;
  const 未读 = 目录 ? 译('未读取到') : 译('正在读模型…');
  const 已知模型 = 模型们.some(row => row.id === model) || (model && (模型档?.目录 || 目录)?.当前?.model === model);
  const 档位占位 = 模型档?.正在读 ? 译('正在读模型…') : 档们.length ? 译('模型默认') : 已知模型 && !说明 ? 译('未提供档位') : 未读;
  const 档名 = 档 => 档 === 'off' ? 译('关闭思考') : 档 === 'default' ? 译('模型默认') : 档;
  return h('div', { className: 'bpc-add-agent' },
    说明 ? h('p', { className: 'bpc-add-note', role: 'status' }, 说明) : null,
    h('div', { className: 'bpc-add-pick' },
      h('label', null, h('span', null, 译('模型')),
        h('select', { value: model, disabled: !可选 || !模型们.some(row => row.id !== model), onChange: e => {
          const model = e.target.value;
          const 新 = 外部模型值(目录, { model }, null, 类型);
          const 默认档 = 目录?.模型们?.find(row => row.id === model)?.默认档;
          const effort = 新.档们.includes(选?.effort) ? 选.effort : 默认档 || '';
          set选({ model, effort });
        } }, [!模型们.some(row => row.id === model) ? h('option', { key: model || '未报告', value: model, disabled: !model }, model || 未读) : null,
          ...模型们.filter(row => row.来源 !== 'magpie').map(选项),
          ...(网关模型们.length ? [h('optgroup', { key: 'magpie', label: 'Magpie' }, 网关模型们.map(选项))] : [])])),
      (!配置预设 || 档们.length || effort) ? h('label', null, h('span', null, 译('思考强度')),
        h('select', { value: effort, disabled: !可选 || !档们.some(档 => 档 !== effort),
          onChange: e => set选({ model: 节点值Ref || 分支 ? model : 选?.model || 继承设置?.model || '', effort: e.target.value }) },
          [!档们.includes(effort) ? h('option', { key: effort || '未报告', value: effort, disabled: !effort }, effort ? 档名(effort) : 档位占位) : null,
            ...档们.map(档 => h('option', { key: 档, value: 档 }, 档名(档)))])) : null));
}
if (typeof globalThis !== 'undefined') (globalThis.__blueprintShared ||= {}).外部模型选择 = 外部模型选择;

// 入口留在画布上，表单关闭时仍可复用。实时结果优先于预读，连续点开共用同一次检查。
export function 创建加节点选项源(项目路径, 请求 = fetch) {
  let 入口 = null, 在读 = null, 版本 = 0;
  const 订阅者 = new Set();
  async function 查询(仅入口, 次) {
    const 参数 = new URLSearchParams({ 项目: 项目路径, 加节点: '1' });
    if (仅入口) 参数.set('仅入口', '1');
    const 响应 = await 请求('/studio/api/platform?' + 参数, { credentials: 'same-origin', cache: 'no-store' });
    const 数据 = await 响应.json();
    const 值 = 数据?.ok ? 数据.value : null;
    if (次 === 版本 && Array.isArray(值?.外部们)) {
      if (!仅入口) 版本++;
      入口 = { 外部们: 值.外部们, 导入会话: 值.导入会话 };
      for (const 通知 of 订阅者) 通知();
    }
    return 值;
  }
  return {
    取: () => 入口,
    订阅(fn) { 订阅者.add(fn); return () => 订阅者.delete(fn); },
    预读() {
      在读 = null;
      return 查询(true, ++版本).catch(() => null);
    },
    读取(强制 = false) {
      if (在读 && !强制) return 在读;
      if (强制) 版本++;
      const 本次 = 查询(false, 版本).finally(() => { if (在读 === 本次) 在读 = null; });
      在读 = 本次;
      return 本次;
    },
  };
}

/**
 * 右边那块面板，任何地方的加号都打开它（段二 2.5）。`目标`：{ 上一层, 名字, 次 }（null＝关着）；
 * 方案里的（段二）多一栏 `方案: { 号, 键?, 名字?, 初? }`：有键＝改那一项（初＝它现在的值），没键＝往方案里加一项；方案里的没有关键信息（节点确认后自己写它的文件）。
 * `新增()`：改方案里的一项时，面板下面那个「新增节点」。
 * `提交(要)`：发 加节点，回编号；`关()`；`建好(编号)`：建好以后（画布拿去把镜头挪过去）。
 */
function 加节点面板(props) {
  const 草稿们 = React.useRef(new Map());
  const { 目标, 项目路径 } = props;
  const 源 = React.useMemo(() => 创建加节点选项源(项目路径), [项目路径]);
  const 入口 = React.useSyncExternalStore(源.订阅, 源.取);
  React.useEffect(() => { void 源.预读(); }, [源]);
  React.useEffect(() => {
    if (目标) return; // 打开时由表单更新完整选项。
    window.addEventListener('blueprint-agents-changed', 源.预读);
    window.addEventListener('blueprint-agents-readiness-changed', 源.预读);
    return () => {
      window.removeEventListener('blueprint-agents-changed', 源.预读);
      window.removeEventListener('blueprint-agents-readiness-changed', 源.预读);
    };
  }, [源, !!目标]);
  if (!目标) return null;
  // 同一个加号保留需要填写的表单草稿。
  const 草稿键 = !目标.选用大师 && !目标.方案 && !目标.换类型
    ? JSON.stringify([项目路径, 目标.上一层, 目标.锚]) : null;
  const 草稿 = 草稿键 ? 草稿们.current.get(草稿键) : undefined;
  const 记草稿 = 草稿键 ? 值 => 草稿们.current.set(草稿键, 值) : null;
  const 清草稿 = () => { if (草稿键) 草稿们.current.delete(草稿键); };
  return h(加节点表单, { ...props, key: JSON.stringify([项目路径, 目标.锚, 目标.次]), 入口, 选项们: 源.读取, 草稿, 记草稿, 清草稿 });
}

/** 对话入口共用一行，居中贴在卡片下方。 */
export const 对话操作宽 = (卡宽, 可用宽) => Math.min(可用宽, Math.max(208, 卡宽));
export function 对话操作位置(起点, 可用宽) {
  if (!起点) return null;
  const 宽 = 对话操作宽(起点.w, 可用宽);
  return { 左: 起点.l + (起点.w - 宽) / 2, 上: 起点.b + 8, 宽 };
}

// 所有从节点出发的新建入口都使用这两个距离和一个屏幕尺寸固定的加号。
export const 加节点出线距 = 64;
export const 加节点选项间距 = 56;
const 加号宽 = 18, 加号右移 = 8;
export function 节点加号锚点(卡) {
  const l = 卡.r + 加号右移, t = 卡.t + (卡.h - 加号宽) / 2;
  return { l, t, r: l + 加号宽, b: t + 加号宽, w: 加号宽, h: 加号宽 };
}

// 12px 网格间距，面板两侧各 18px 内距及边框。
const 预设网格间距 = 12, 预设板边距 = 38;
/** 专家选择板使用固定节点卡尺寸，宽度只取决于可用空间，最多三列。 */
export function 预设网格尺寸(可用宽, 卡宽) {
  const 列数 = Math.max(1, Math.min(3, Math.floor((可用宽 - 预设板边距 + 预设网格间距) / (卡宽 + 预设网格间距))));
  return { 列数, 宽: 列数 * 卡宽 + (列数 - 1) * 预设网格间距 + 预设板边距 };
}

// 只选类型时加号居中。展开后按整组的可见宽度居中，尺寸始终从画布算，避免平移时反复改列宽。
export function 首页加节点尺寸(画布宽, 入口宽, 标准卡宽, 预设网格, 等选择, 导入宽 = 0) {
  const 侧宽 = Math.floor((画布宽 - 入口宽) / 2 - 12);
  const 左伸 = 等选择 ? 0 : Math.max(0, (导入宽 - 入口宽) / 2);
  const 卡宽 = Math.min(标准卡宽, 侧宽 - 预设板边距 - 8 - Math.ceil(左伸 / 2));
  const 线距 = Math.min(加节点出线距, 侧宽 - 卡宽 - 左伸 / 2);
  if (等选择) return { 卡宽, 线距, 宽: 0, 偏移: 0 };
  const 右伸 = 线距 + 卡宽;
  const 余宽 = Math.floor(侧宽 * 2 - 右伸);
  const 最小宽 = Math.max(320, 卡宽 + 预设板边距);
  const 左展 = 余宽 - 左伸 < 最小宽 + 20;
  const 间距 = 左展 ? Math.max(左伸 + 8, Math.min(线距, 余宽 - 最小宽)) : Math.min(加节点选项间距, 余宽 - 左伸 - 最小宽);
  const 板宽 = 余宽 - 间距 - (左展 ? 0 : 左伸);
  const 板 = 预设网格 ? 预设网格尺寸(板宽, 卡宽) : { 宽: Math.min(440, 板宽) };
  const 偏移 = 左展 ? (板.宽 + 间距 - 右伸) / 2 : (左伸 - 右伸 - 间距 - 板.宽) / 2;
  return { 卡宽, 线距, 左展, 间距, 偏移, ...板 };
}

/** 起始卡、加号、候选卡列和右侧表单统一按可见画布空间布局。 */
export function 加节点面板尺寸(可用宽, 标准卡宽, 预设网格, 等选择 = false) {
  const 固定空位 = 加号右移 + 加号宽 + 加节点出线距 + (等选择 ? 0 : 加节点选项间距);
  const 表单余宽 = 卡宽 => {
    const 对话外伸 = Math.max(0, (对话操作宽(卡宽, 可用宽) - 卡宽) / 2);
    return Math.floor(可用宽 - 2 * 卡宽 - 固定空位 - 对话外伸 - 2);
  };
  const 最小宽 = 卡宽 => 等选择 ? 0 : 预设网格 ? 卡宽 + 预设板边距 : 320;
  let 卡宽 = 标准卡宽;
  while (卡宽 > 104 && 表单余宽(卡宽) < 最小宽(卡宽)) 卡宽--;
  const 余宽 = 表单余宽(卡宽);
  return { 卡宽, ...(等选择 ? { 宽: 0 } : 预设网格 ? 预设网格尺寸(余宽, 卡宽) : { 宽: Math.min(440, Math.max(180, 余宽)) }) };
}

function 加节点表单({ 面板Ref, 目标, 入口, 选项们, 提交, 关, 打开Agent管理, 新建自定义节点, 打开专家商店, 重摆面板, 建好, 新增, 改了, 读模型目录: 读模型目录Prop, 节点标志, 项目模型 = null, 项目路径 = '', 草稿, 记草稿, 清草稿 }) {
  const 方案 = 目标.方案 || null, 换 = 目标.换类型 || null, 初 = 方案?.初 || 换?.初 || null;
  const 直接新建 = !方案 && !换 && !目标.模板预览;
  const 插在前面 = 目标.插在前面;
  const 有母节点 = 目标.上一层 != null && !方案 && !换 && 插在前面 == null;
  const 同层 = 有母节点 && 目标.同层;
  const 母节点名 = 目标.名字 || 目标.上一层;
  const 母节点Agent = 是外部(目标.上一层类型) ? 目标.上一层类型 : '普通';
  const 能分支 = 有母节点 && !目标.模板预览;
  const 初张 = 落在哪张(初?.类型, 初?.大师);
  const 草稿张 = 草稿?.张 === 'branch' && !能分支 ? null : 草稿?.大师 ? 落在哪张(草稿.类型, 草稿.大师) : 草稿?.张;
  const [选项, set选项] = React.useState(null);
  const 选项就绪 = 选项 !== null;
  const 候选 = 选项 ?? 入口;
  const 能导入 = 候选?.导入会话 === true && !方案 && !换 && !目标.模板预览;
  const [类型, set类型] = React.useState(草稿?.类型 ?? 初?.类型 ?? '普通');
  const [挑着, set挑着] = React.useState(草稿张 === 'presets' && !!草稿.挑着), [张, set张] = React.useState(目标.选用大师 ? 'presets' : 草稿张 ?? (直接新建 ? null : 初张));
  const [大师, set大师] = React.useState(草稿?.大师 ?? 初?.大师 ?? null);
  const [输入名, set名字] = React.useState(草稿?.名字 ?? 初?.名字 ?? ''), [描述, set描述] = React.useState(初?.描述 ?? '');
  const [名字自动填, set名字自动填] = React.useState(草稿?.名字自动填 ?? false);
  const [关键信息, set关键信息] = React.useState(草稿?.关键信息 ?? 初?.关键信息 ?? '');
  const [错, set错] = React.useState(''), [忙, set忙] = React.useState(false);
  const [外部模型, set外部模型] = React.useState(草稿?.外部模型 ?? 初?.外部模型 ?? { model: '', effort: '' });
  const [模型, set模型] = React.useState(草稿?.模型 ?? 初?.模型 ?? null), [模型目录, set模型目录] = React.useState(null), [模型目录错, set模型目录错] = React.useState('');
  const [分支模型, set分支模型] = React.useState(草稿?.分支模型 ?? null);
  const 外部节点值 = React.useRef(null);
  const 外部默认请求 = React.useRef(null);
  const 表单活着 = React.useRef(true);
  const 读外部默认 = 型 => {
    if (外部默认请求.current?.型 === 型) return 外部默认请求.current.结果;
    const 请求 = { 型 };
    外部默认请求.current = 请求;
    请求.结果 = 读外部模型目录(Agent按类型[型].key, { 项目路径 }).catch(() => null);
    return 请求.结果;
  };
  const [旧会话, set旧会话] = React.useState(null);
  const [导入来源们, set导入来源们] = React.useState([]);
  const [分支来源, set分支来源] = React.useState(null);
  const 旧会话请求 = React.useRef(null);
  const 会话预览请求 = React.useRef(null);
  React.useEffect(() => {
    表单活着.current = true;
    return () => {
      表单活着.current = false;
      旧会话请求.current?.abort();
      会话预览请求.current?.abort();
      外部默认请求.current = null;
    };
  }, []);
  const 分支 = 张 === 'branch';
  const 导入 = 张 === 'import';
  const 等选择 = 直接新建 && 张 == null;
  const 预设快建 = 直接新建 && 张 === 'presets';
  const 预设网格 = 等选择 || 预设快建;
  const 分支名 = 译('新建对话分支');
  const 导入名 = 译('导入对话');
  const 名字 = 分支 && 名字自动填 ? 默认分支名字(目标) : 输入名;
  const 外部 = 是外部(类型);
  const 自定义节点 = 译('自定义节点');
  const 类们 = 类型选项们(候选, 初?.类型 || null);
  类们.unshift({ 键: 'presets', 名: '', 题: 自定义节点, 说: 译('按岗位选预设，沿用它的 Agent 和模型。'), 能: true });
  const 开会话预览 = () => {
    会话预览请求.current?.abort();
    const 请求 = new AbortController();
    会话预览请求.current = 请求;
    return 请求.signal;
  };
  const 选旧会话 = async id => {
    const signal = 开会话预览();
    const 来源 = 旧会话.来源;
    set错('');
    set旧会话(v => ({ ...v, id, 设置: { 读着: true } }));
    try {
      const 设置 = await 读取导入会话设置(项目路径, 来源, id, signal);
      if (!signal.aborted) set旧会话(v => v?.id === id ? { ...v, 设置: 设置?.agent ? 设置 : { 错: true } } : v);
    } catch {
      if (!signal.aborted) set旧会话(v => v?.id === id ? { ...v, 设置: { 错: true } } : v);
    }
  };
  const 读分支来源 = async () => {
    const signal = 开会话预览();
    set分支来源({ 读着: true });
    try {
      const 来源 = await 读取分支来源(项目路径, 目标.上一层, signal);
      if (!signal.aborted) set分支来源(来源);
    } catch {
      if (!signal.aborted) set分支来源(null);
    }
  };
  React.useEffect(() => { if (草稿张 === 'branch') void 读分支来源(); }, []);
  const 读旧会话 = ({ 来源 = 'codex', 搜索 = '', 追加 = false, 防抖 = false } = {}) => {
    if (追加 && (旧会话.读着 || !旧会话.更多)) return;
    if (!追加) 会话预览请求.current?.abort();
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
    const 读选项 = async 事件 => {
      const 次 = ++选项次;
      const 果 = await 选项们(!!事件).catch(() => null);
      if (活 && 次 === 选项次) set选项(果 || {});
    };
    void 读选项();
    const 读目录 = () => Promise.resolve((读模型目录Prop || 读模型目录)()).then(果 => { if (活) { set模型目录(果 || { groups: [] }); set模型目录错(''); } })
      .catch(error => { if (活) set模型目录错(error?.message || String(error)); });
    void 读目录();
    window.addEventListener('blueprint-models-changed', 读目录);
    window.addEventListener('blueprint-agents-changed', 读选项);
    window.addEventListener('blueprint-agents-readiness-changed', 读选项);
    window.addEventListener('blueprint-masters-changed', 读选项);
    return () => {
      活 = false;
      window.removeEventListener('blueprint-models-changed', 读目录);
      window.removeEventListener('blueprint-agents-changed', 读选项);
      window.removeEventListener('blueprint-agents-readiness-changed', 读选项);
      window.removeEventListener('blueprint-masters-changed', 读选项);
    };
  }, []);
  React.useEffect(() => {
    if (!选项 || 导入) return;
    if (分支) {
      if (外部 && 类型 !== 母节点Agent && !外部可选(选项, 类型)) { set类型(母节点Agent); set分支模型(null); }
      return;
    }
    if (张 == null || 张 === 'run' || 张 === 'presets' || 张 === 初?.类型 || 外部可选(选项, 张)) return;
    set张(直接新建 ? null : 'run'); set类型('普通'); set大师(null); set挑着(false);
    set外部模型({ model: '', effort: '' });
  }, [选项, 张, 分支, 导入, 初?.类型, 类型, 母节点Agent, 外部, 直接新建]);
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
  // 虚线卡显示预计编号、当前填写的名字或选中的导入会话。
  const 号 = 换 ? String(换.编号) : 方案 ? (初?.编号 || 译('待定')) : 预计编号(目标.节点们, 选项?.下一个编号);
  const 导入标题 = 导入 ? 旧会话?.会话们?.find(会话 => 会话.id === 旧会话.id)?.title || '' : '';
  const 预览类型 = 导入 ? (外部Agent们.find(Agent => Agent.key === 旧会话?.来源)?.类型 || '普通') : 类型;
  const 预览大师 = 导入 ? '' : 大师 || '';
  const 预览名字 = 导入 ? 导入标题 : 名字.trim();
  React.useLayoutEffect(() => { 改了?.({ 类型: 预览类型 || '普通', 大师: 预览大师, 名字: 预览名字, 号 }); }, [预览类型, 预览大师, 预览名字, 号]);
  React.useLayoutEffect(() => {
    if (导入) return;
    if (预设网格) { 清草稿(); return; }
    记草稿?.({ 类型, 挑着, 张, 大师, 名字: 输入名, 名字自动填, 关键信息, 模型, 外部模型, 分支模型 });
  }, [导入, 预设网格, 类型, 挑着, 张, 大师, 输入名, 名字自动填, 关键信息, 模型, 外部模型, 分支模型]);
  const 切星 = 名 => set星(previous => { const 新 = { ...previous, [名]: !有星(previous, 名) }; 记星(新); return 新; });
  const 大师们 = 排大师(选项?.大师们, 星);
  const 所选预设 = 大师 ? 大师们.find(卡 => 卡.名 === 大师) : null;
  const 预设类型 = 预设 => 是外部(预设?.Agent) ? 预设.Agent : '专家';
  const 执行者名 = 型 => Agent按类型[型]?.名 || 'DeepSeek Harness';
  const Agent可用 = 型 => !是外部(型) || 型 === 初?.类型 || 外部可选(选项, 型);
  const 步 = 张 === 'presets' && 挑着 ? 'presets' : 'info';
  const 提交锁 = React.useRef(false);
  const 交新节点 = async (要, { 导入 = false, 分支 = false } = {}) => {
    if (提交锁.current) return;
    if (要.错) { set错(要.错); return; }
    提交锁.current = true;
    set忙(true); set错('');
    const 请求 = 目标.并行目标 ? { ...要, 并行目标: 目标.并行目标, 动作: 导入 ? '导入并行会话' : 分支 ? '新建并行对话分支' : '新建并行节点' }
      : 插在前面 != null && !方案 ? { ...要, 动作: 导入 ? '导入前置会话' : '添加前置节点', 插在前面 }
      : 目标.独立 ? { ...要, 独立: true } : 要;
    try { const 编号 = await 提交(请求, 目标); 清草稿(); 建好?.(编号, 请求); 关(); }
    catch (error) { set错(error?.message || String(error)); set忙(false); 提交锁.current = false; }
  };
  const 取创建外部模型 = (目录, 选, 型) => {
    const { model, effort, 档们 } = 外部模型值(目录, 选, null, 型);
    return { model, effort: effort || (目录?.当前?.model === model ? 目录?.默认档 : '') || (档们.length === 1 ? 档们[0] : '') };
  };
  const 直接建 = async 预设 => {
    if (!预设快建 || !预设 || 忙 || 提交锁.current) return;
    const 型 = 预设类型(预设);
    if (!Agent可用(型)) { set错(译('{name} 尚未启用或未就绪', { name: 外部名(型) })); return; }
    let 外选 = 预设.外部模型们?.[型];
    if (是外部(型) && (!外选?.model || !外选?.effort)) {
      提交锁.current = true; set忙(true); set错('');
      const 目录 = await 读外部默认(型);
      if (!表单活着.current) return;
      let 值 = 取创建外部模型(目录, 外选, 型);
      if (外选?.model && !值.effort && 目录?.当前?.model !== 外选.model) {
        const 专门目录 = await 读外部模型目录(Agent按类型[型].key, { 项目路径, model: 外选.model }).catch(() => null);
        if (!表单活着.current) return;
        if (专门目录?.当前?.model === 外选.model) 值 = 取创建外部模型(专门目录, 外选, 型);
      }
      外选 = { model: 值.model, effort: 值.effort };
      提交锁.current = false;
    }
    const 要 = 加节点要(目标.上一层, { 类型: 型, 大师: 预设.名, 名字: 预设.显示名 || 预设.名, 外部模型: 外选 });
    set类型(型); set大师(预设.名); set名字(要.名字 || '');
    await 交新节点(要);
  };
  const 缺分支来源 = 分支 && 分支来源?.可继承 === false;
  const 不能提交 = 忙 || 步 !== 'info' || 缺分支来源 || (分支 && 分支来源?.读着 === true)
    || (!导入 && !选项就绪 && 外部 && 类型 !== (分支 ? 母节点Agent : 初?.类型))
    || (导入 && (!旧会话?.id || 旧会话.设置?.读着 === true));
  const 交 = async event => {
    event.preventDefault();
    if (不能提交) return;
    if (张 === 'presets' && 大师 !== 初?.大师 && (!所选预设 || 预设类型(所选预设) !== 类型)) {
      set错(译('这个预设已更新，请重新选择。')); set挑着(true); return;
    }
    if (!导入 && 外部 && 类型 !== (分支 ? 母节点Agent : 初?.类型) && !外部可选(选项, 类型)) { set错(译('{name} 尚未启用或未就绪', { name: 外部名(类型) })); return; }
    const 必须选模型 = !导入 && !方案 && (!换 || 类型 !== 初?.类型 || 大师 !== 初?.大师);
    const 原外选 = 分支 ? 分支模型 : 外部模型;
    const 外选解析 = 外部 && 外部节点值.current?.类型 === 类型 ? 外部节点值.current : null;
    const 外选 = 外选解析 ? { model: 外选解析.model, effort: 外选解析.effort } : 原外选;
    const 当前内选 = 分支 ? 分支模型 : 模型;
    const 分支原选 = 分支 && 类型 === 母节点Agent ? 分支来源?.模型 : null;
    const 内选 = 外部 ? null : 节点模型值(模型目录, 当前内选 || 分支原选, (换 ? 初?.模型 : null)
      || (类型 === '专家' ? 所选预设?.模型 : null) || 项目模型);
    const 内选档 = 模型目录?.groups?.find(g => g.id === 内选?.provider)?.models?.find(m => m.id === 内选?.model)?.reasoning?.efforts;
    const 需要外选 = 必须选模型 || (原外选?.model || '') !== (初?.外部模型?.model || '') ||
      (原外选?.effort || '') !== (初?.外部模型?.effort || '');
    if (外选解析 && 需要外选 && (!外选.model || 外选解析.待选档)) {
      set错(外选.model ? 译('请选择思考强度') : 译('请选择模型')); return;
    }
    if (必须选模型 && !外部 && 模型目录 && (!内选 || (内选档?.length && !内选.reasoningEffort))) {
      set错(内选 ? 译('请选择思考强度') : 译('请选择模型')); return;
    }
    if (换) {
      const 要 = 换类型要(换.编号, 初, { 类型, 大师, 名字, 关键信息,
        外部模型: 需要外选 ? 外选 : 初.外部模型, 模型: 必须选模型 || 模型 !== 初?.模型 ? 内选 : 初.模型 });
      if (要.错) { set错(要.错); return; }
      set忙(true); set错('');
      try { await 提交(要, 目标); 关(); 建好?.(null, 要); }
      catch (error) { set错(error?.message || String(error)); set忙(false); }
      return;
    }
    const 要 = 导入 ? { 动作: '导入外部会话', 上一层: 目标.上一层, 来源: 旧会话.来源, id: 旧会话.id } : 分支
      ? (名字.trim() ? { 动作: '新建对话分支', 上一层: 目标.上一层, 类型,
        ...(!名字自动填 ? { 名字: 名字.trim() } : {}),
        ...(分支来源?.源会话 ? { 源会话: 分支来源.源会话 } : {}),
        ...(分支来源?.截至 ? { 截至: 分支来源.截至 } : {}),
        ...(分支来源?.截至序号 != null ? { 截至序号: 分支来源.截至序号 } : {}),
        ...(外部 && (外选?.model || 外选?.effort) ? { 外部模型: 外选 } : {}),
        ...(!外部 && 内选 ? { 模型: 内选 } : {}) } : { 错: 译('要写名字') })
      : 加节点要(目标.上一层, { 类型, 大师, 名字, 描述: 方案 ? 描述 : undefined, 关键信息, 外部模型: 外选, 模型: 方案 ? null : 内选 });
    await 交新节点(要, { 导入, 分支 });
  };
  const 卡模型 = 类型 === '专家' ? 所选预设?.模型 : null;
  const 前加目标 = 插在前面 == null ? null : 目标.节点们?.find(n => n.node_id === 目标.前加目标);
  const 前加标题 = 目标.前加范围?.母们.length ? 译('添加并行母节点') : 译('新建上一层');
  const 子数 = 目标.前加范围?.子们.length ?? 1;
  const 前置预览 = 插在前面 == null ? '' : `${预览名字 || 译('新节点')} → ${子数 > 1 ? 译('{n} 个子节点', { n: 子数 }) : 前加目标?.名字 || 目标.名字 || 插在前面}`;
  const 题 = 换 ? { 题: 译('改节点「{name}」', { name: 初?.名字 || 换.编号 }), 位: 译('还没开工，类型也能换') }
    : 插在前面 != null ? { 题: 前加标题 }
    : 目标.独立 ? { 题: 译('新建独立 Agent') }
    : 目标.并行目标 && !有母节点 ? { 题: 译('新建并行节点') }
    : 有母节点 && 目标.母数 > 1 ? { 题: 同层 ? 译('新建并行节点') : 译('新建子节点'), 位: 译('连接 {n} 个母节点', { n: 目标.母数 }) }
    : 同层 ? { 题: 译('新建并行节点'), 位: 译('母节点「{name}」', { name: 母节点名 }) } : 面板题(目标.上一层, 目标.名字, 方案);
  if (!换 && !方案 && 目标.上一层 == null) 题.位 = '';
  // 左边选、右边填（11-22 晚样稿乙）；11-23 起左边那一列拆出面板、变成悬浮的节点卡（见下面 return 前的说明）。面板底下：左边一句提醒（有错就换成错），右边取消、建好。
  const 能换名 = !名字.trim() || 名字 === 所选预设?.显示名 || 名字 === 大师 || (分支 && 名字自动填);
  const 换名 = 新 => { if (能换名) set名字(新); };
  const 挑预设 = 预设 => {
    const 型 = 预设类型(预设);
    if (!Agent可用(型)) { set错(译('{name} 尚未启用或未就绪', { name: 外部名(型) })); return; }
    set类型(型); set大师(预设.名); set挑着(false); set错('');
    set模型(null); set外部模型({ model: '', effort: '' });
    换名(预设.显示名 || 预设.名);
  };
  const 已选用 = React.useRef(false);
  React.useEffect(() => {
    if (!目标.选用大师 || 已选用.current || !选项就绪) return;
    已选用.current = true;
    const 卡 = 大师们.find(x => x.名 === 目标.选用大师);
    if (!卡) { set错(译('没有这位专家：{name}', { name:目标.选用大师 })); return; }
    if (预设快建) void 直接建(卡);
    else 挑预设(卡);
  }, [目标.选用大师, 选项就绪]);
  const 选张 = k => {
    if (张 === k) {
      set错('');
      if (分支 && (错 || 缺分支来源)) void 读分支来源();
      return;
    }
    if (导入) 旧会话请求.current?.abort();
    会话预览请求.current?.abort();
    set张(k); set挑着(k === 'presets');
    set类型(k === 'branch' ? 母节点Agent : 是外部(k) ? k : '普通'); set大师(null);
    set名字自动填(k === 'branch' && 能换名);
    换名('');
    set外部模型({ model: '', effort: '' }); set分支模型(null); set错('');
    if (k === 'import') void 找导入来源();
    if (k === 'branch') void 读分支来源();
  };
  const 行 = x => {
    const 标志 = x.类型 && 节点标志?.(x.类型);
    const 名 = x.键 === 'run' && 张 === 'run' ? `dsh · ${大师 || 类型字.普通}`
      : x.键 === 'presets' && 张 === 'presets' && 大师 && !挑着 ? 执行者名(类型) : x.名;
    return h('button', { key: x.键, type: 'button', className: 'bpc-add-kind',
      'data-preset-card': x.键 === 'presets' ? '' : undefined,
      'aria-pressed': 张 === x.键, disabled: 忙 || !x.能, onClick: () => 选张(x.键) },
      h('i', { className: 'bpc-add-kind-spine', 'aria-hidden': true }),
      h('span', { className: 'bpc-add-kind-head' }, 名, h('b', null, 号)),
      h('b', { className: 'bpc-add-kind-name' + (标志 ? ' has-agent-logo' : ''),
        style: 标志 ? { '--node-agent-logo': `url(${标志})` } : undefined }, x.题),
      h('span', { className: 'bpc-add-kind-say' }, x.说));
  };
  const 卡片们 = 类们.map(行);
  const 对话操作 = (键, 名称, 说明, 图标) => h('button', {
    type: 'button', className: 'bpc-add-conversation-action', 'data-conversation-action': 键,
    'aria-pressed': 张 === 键, title: 说明, disabled: 忙, onClick: () => 选张(键),
  }, h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', 'aria-hidden': true, focusable: 'false' },
    h('path', { d: 图标, fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' })),
  h('span', null, 名称));
  const 名字栏 = h('label', null, h('span', null, 译('名字')),
    h('input', { ref: 名框, value: 名字, maxLength: 分支 ? 分支名字上限 : 40, autoComplete: 'off', placeholder: 译('几个字，比如：关卡设计'),
      onChange: e => { set名字自动填(false); set名字(e.target.value); } }));
  const 母节点 = 分支 && 类型 === 母节点Agent ? 目标.节点们?.find(n => n.node_id === 目标.上一层) : null;
  const 继承项目模型 = 项目模型 || 模型目录?.default;
  const 分支Agent们 = 分支 ? 类型选项们(选项 ?? { 外部们: 外部 ? [{ 键: Agent按类型[类型].executor }] : [] }, 母节点Agent) : [];
  const 导入设置 = 旧会话?.设置;
  const 导入Agent = 导入设置?.agent || 导入来源们.find(项 => 项.key === 旧会话?.来源)?.名;
  React.useLayoutEffect(() => { 重摆面板?.(); }, [张, 挑着, 类们.length, 能导入, 能分支, 选项就绪, 大师们.length, 错, 忙]);
  const 显示模型 = 设置 => [设置?.model, 设置?.reasoningEffort || 设置?.effort].filter(Boolean).join(' · ');
  const 预设卡 = 预设 => {
    const 亮 = 有星(星, 预设.名);
    const 题名 = 预设.显示名 || 预设.题 || 预设.名, 简介 = (预设.原作 ? '@'+(预设.原作.author || 译('原作者'))+' · ' : 预设.改编自 ? '@'+译('我')+' · ' : '')+(预设.一句 || '');
    const 型 = 预设类型(预设);
    const 设置 = 显示模型(是外部(型) ? 预设.外部模型们?.[型] : 预设.模型);
    const 未就绪 = !Agent可用(型) ? 译('{name} 尚未启用或未就绪', { name: 外部名(型) }) : '';
    const 标志 = 节点标志?.(型);
    return h('div', { key: 预设.名, role: 'listitem', className: 'bpc-add-preset-card' },
      h('button', { type: 'button', className: 'bpc-add-kind bpc-add-preset-pick', disabled: 忙,
        title: [题名, 简介, 设置, 未就绪].filter(Boolean).join('\n'), onClick: () => 直接建(预设) },
        h('i', { className: 'bpc-add-kind-spine', 'aria-hidden': true }),
        h('span', { className: 'bpc-add-kind-head' },
          h('span', { className: 'bpc-add-preset-type' }, 节点叫法({ 类型: 型, 大师: 预设.名 })), h('b', null, 号)),
        h('b', { className: 'bpc-add-kind-name' + (标志 ? ' has-agent-logo' : ''),
          style: 标志 ? { '--node-agent-logo': `url(${标志})` } : undefined }, 题名),
        h('span', { className: 'bpc-add-kind-say bpc-add-preset-details' },
          简介 ? h('span', { className: 'bpc-add-preset-summary', title: 简介 }, 简介) : null,
          未就绪 || 设置 ? h('span', { className: 'bpc-add-preset-model', title: 未就绪 || 设置 }, 未就绪 || 设置) : null)),
      h('button', { type: 'button', className: 'bpc-add-star bpc-add-preset-star', disabled: 忙, 'aria-pressed': 亮,
        'aria-label': 亮 ? 译('取消星标「{name}」', { name: 预设.名 }) : 译('星标「{name}」', { name: 预设.名 }),
        title: 亮 ? 译('取消星标') : 译('星标：排到最上面'), onClick: () => 切星(预设.名) }, 亮 ? '★' : '☆'));
  };
  const 更多专家卡 = () => h('div', { role: 'listitem', className: 'bpc-add-preset-card', 'data-more-experts': '' },
    h('button', { type: 'button', className: 'bpc-add-kind bpc-add-preset-pick bpc-add-preset-more', disabled: 忙,
      onClick: 打开专家商店, title: 'Printhub' },
      h('svg', { width: 20, height: 20, viewBox: '0 0 16 16', 'aria-hidden': true, focusable: 'false' },
        h('path', { d: 'M3.5 8h9m-3.5-3.5L12.5 8 9 11.5', fill: 'none', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round', strokeLinejoin: 'round' })),
      h('b', { className: 'bpc-add-preset-more-label' }, 译('更多专家节点'))));
  const 右 = 预设网格 ? (预设快建 ? h('div', { className: 'bpc-add-step bpc-add-presets bpc-add-preset-picker' },
    h('div', { className: 'bpc-add-preset-grid', role: 'list', 'aria-label': 自定义节点 },
      ...(选项 ? 大师们.map(预设卡) : []), 更多专家卡()),
    !选项 ? h('p', { className: 'bpc-add-note', role: 'status' }, 译('正在读取…')) : null) : null)
    : 导入 ? h('div', { className: 'bpc-add-step bpc-add-import' }, ...外部会话选择(h, { ...旧会话, 忙, 来源们: 导入来源们 }, {
    选来源: 来源 => { set错(''); 读旧会话({ 来源, 搜索: 旧会话.搜索 }); },
    改搜索: 搜索 => { set错(''); 读旧会话({ 来源: 旧会话.来源, 搜索, 防抖: true }); },
    选会话: 选旧会话,
    加载更多: () => 读旧会话({ 来源: 旧会话.来源, 搜索: 旧会话.搜索, 追加: true }),
    重试: () => 旧会话.来源 ? 读旧会话({ 来源: 旧会话.来源, 搜索: 旧会话.搜索 }) : void 找导入来源(),
  }), 旧会话?.id ? h('div', { className: 'bpc-add-conversation-summary', role: 'status' },
    h('dl', null,
      h('div', null, h('dt', null, 'Agent'), h('dd', null, 导入Agent)),
      !导入设置?.读着 && !导入设置?.错 ? [
        h('div', { key: 'model' }, h('dt', null, 译('模型')), h('dd', null, 导入设置?.model || 译('历史未记录'))),
        h('div', { key: 'effort' }, h('dt', null, 译('思考强度')), h('dd', null, 导入设置?.effort || 译('历史未记录'))),
      ] : null),
    导入设置?.读着 || 导入设置?.错 ? h('p', { className: 'bpc-add-note' },
      导入设置.读着 ? 译('正在读取会话设置…') : 译('暂时无法读取历史模型设置。')) : null) : null) : 分支 ? h('div', { className: 'bpc-add-step' },
    h('p', { className: 'bpc-add-conversation-summary', role: 'status' },
      分支来源?.读着 ? 译('正在读取分支来源…') : 缺分支来源 ? 译('此节点还没有完成过一轮对话。')
        : 译('承接「{name}」最后完成的一轮对话', { name: 母节点名 }),
      Number.isFinite(分支来源?.时间) ? h('time', { dateTime: new Date(分支来源.时间).toISOString() },
        new Date(分支来源.时间).toLocaleString(地区(), { dateStyle: 'short', timeStyle: 'short' })) : null),
    名字栏,
    h('div', { className: 'bpc-add-branch-options' },
      h('div', { className: 'bpc-add-pick' },
        h('label', null, h('span', null, 'Agent'),
          h('select', { value: 类型, disabled: 忙, onChange: e => {
            set类型(e.target.value); set分支模型(null); set错('');
          } }, 分支Agent们.map(项 =>
            h('option', { key: 项.键, value: 项.类型 }, 项.题))))),
      外部 ? h(外部模型选择, { key: 类型, 类型, 选: 分支模型, set选: set分支模型, 可选: !忙, 分支: true, 节点值Ref: 外部节点值,
        继承模型: 母节点?.外部当前模型, 继承设置: 母节点?.外部模型, 项目路径, 会话: 母节点?.会话 })
        : h(节点模型块, { 目录: 模型目录, 目录错: 模型目录错, 选: 分支模型 || (类型 === 母节点Agent ? 分支来源?.模型 || 母节点?.模型 : null), set选: set分支模型, 节点级: true,
            继承模型: (类型 === 母节点Agent ? 分支来源?.模型 || 母节点?.模型 : null) || 继承项目模型 })))
    : 步 === 'presets' ? h('div', { className: 'bpc-add-step bpc-add-presets' },
      h('div', { className: 'bpc-add-lead bpc-add-preset-heading' }, h('b', null, 自定义节点),
        h('button', { type: 'button', className: 'bpc-add-new-preset', onClick: 新建自定义节点 }, 译('＋ 新建自定义节点'))),
      !选项 ? h('p', { className: 'bpc-add-note', role: 'status' }, 译('正在读取…'))
        : h('div', { className: 'bpc-add-masters', role: 'list', 'aria-label': 自定义节点 },
          大师们.map(预设 => {
            const 型 = 预设类型(预设), 亮 = 有星(星, 预设.名);
            return h('div', { key: 预设.名, role: 'listitem', className: 'bpc-add-master', 'data-star': 亮 ? '' : undefined },
              h('button', { type: 'button', className: 'bpc-add-master-pick', 'aria-pressed': 大师 === 预设.名, onClick: () => 挑预设(预设) },
                h('b', null, 预设.显示名 || 预设.题 || 预设.名,
                  预设.系统 ? h('small', { className: 'bpc-add-system' }, 译('系统自带')) : null,
                  h('small', { className: 'bpc-add-system' }, 执行者名(型), Agent可用(型) ? '' : ' · ' + 译('未就绪'))),
                预设.一句 ? h('span', null, 预设.一句) : null),
              h('button', { type: 'button', className: 'bpc-add-star', 'aria-pressed': 亮, 'aria-label': 亮 ? 译('取消星标「{name}」', { name: 预设.名 }) : 译('星标「{name}」', { name: 预设.名 }),
                title: 亮 ? 译('取消星标') : 译('星标：排到最上面'), onClick: () => 切星(预设.名) }, 亮 ? '★' : '☆'));
          })))
    : h('div', { className: 'bpc-add-step' },
      张 === 'presets' ? h('p', { className: 'bpc-add-lead' },
        h('b', null, 所选预设?.题 || 大师), h('span', null, 执行者名(类型)),
        h('button', { type: 'button', className: 'bpc-add-back', onClick: () => { set挑着(true); set错(''); } }, 译('换一个'))) : null,
      外部 && !方案 ? h(外部模型选择, { key: 类型, 类型, 选: 外部模型, set选: set外部模型, 项目路径, 节点值Ref: 外部节点值, 继承设置: 所选预设?.外部模型们?.[类型],
        继承模型: 初?.类型 === 类型 ? 初.外部当前模型 : null, 会话: 初?.类型 === 类型 ? 初.会话 : null,
        可选: 类型 === 初?.类型 || 外部可选(候选, 类型) }) : null,
      !外部 && !方案 ? h(节点模型块, { 目录: 模型目录, 目录错: 模型目录错, 选: 模型, set选: set模型, 节点级: true,
        继承模型: 初?.模型 || 卡模型 || 继承项目模型,
        偏档: 'high' }) : null,
      名字栏,
      // 卡上那一行描述不再另写（11-22 晚用户）：新建的取关键信息第一行；方案里的一项是提方案的节点写的，照旧能改。
      方案 ? h('label', null, h('span', null, 译('描述'), h('small', null, 译('一句话，写在卡上'))),
        h('input', { value: 描述, maxLength: 25, autoComplete: 'off', placeholder: 译('它管什么，比如：做每一关的地图和难度'), onChange: e => set描述(e.target.value) })) : null,
      方案 ? h('p', { className: 'bpc-add-note' }, 译('这是还没确认的方案：你点方案旁边的「确认」它才建出来，建好以后由提方案的那个节点给它写好文件、让它开工。'))
        : h('label', { className: 'bpc-add-grow' }, h('span', null, 译('节点 Prompt'), h('small', null, 译('它一开始就会读到'))),
          h('textarea', { value: 关键信息, maxLength: 4000, placeholder: 译('要做成什么样、边界在哪、交什么。几句话就行'), onChange: e => set关键信息(e.target.value),
            onKeyDown: e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.currentTarget.form.requestSubmit(); } } })));
  // 11-23 用户：「把节点分开，变成一个磁块悬浮，最右侧还是一个界面……节点的设计与 blueprint 的节点完全一样」，挑了磁块样稿甲（`草稿/驾驶舱/加节点磁块样稿-2026-11-23.html`）：
  // 几种节点各是一张悬浮的节点卡、竖着一列，图纸从新节点（虚线卡）用直角线分给每一张；选中的那张再连一条直角线到右边的面板。
  // 外面这一层只管摆（画布按它定位、看点在不在它里面）；中间空着的地方点下去算点在图纸上。
  const 设置名 = 译('Agent 管理');
  return h('aside', { ref: 面板Ref, className: 'bpc-add-float', 'data-has-conversation-actions': 能导入 || 能分支 ? '' : undefined,
    'data-preset-picker': 预设网格 ? '' : undefined,
    'data-awaiting-choice': 等选择 ? '' : undefined,
    'data-options-ready': 选项就绪 ? '' : undefined, 'aria-label': 译('加一个节点'),
    onKeyDown: event => { event.stopPropagation(); if (event.key === 'Escape') { event.preventDefault(); 关Ref.current(); } },
    onPointerDown: event => event.stopPropagation() },
    h('div', { className: 'bpc-add-choices' },
      能导入 || 能分支 ? h('div', { className: 'bpc-add-conversation-actions' },
        能导入 ? 对话操作('import', 译境('节点按钮', '导入对话'), 译('把旧对话导入为一个节点。'), 'M8 2v7m-3-3 3 3 3-3M2.5 9.5v3a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-3') : null,
        能分支 ? 对话操作('branch', 当前语言() === 'en' ? 译('分支') : 目标.母数 > 1 ? 译('从「{name}」分支', { name: 母节点名 }) : 同层 ? 译('从母节点分支') : 译('从此节点分支'),
          译('承接「{name}」最后完成的一轮对话', { name: 母节点名 }), 'M4 3v10m0-4c0-3 2-4 4-4h4m-2.5-2.5L12 5 9.5 7.5') : null) : null,
      h('div', { className: 'bpc-add-kinds', role: 'group', 'aria-label': 译('选一种'), onScroll: 重摆面板 }, 卡片们,
        h('button', { type: 'button', className: 'bpc-add bpc-add-agent-settings', title: 设置名, 'aria-label': 设置名,
          disabled: 忙, onClick: 打开Agent管理 },
          h('svg', { width: 12, height: 12, viewBox: '0 0 16 16', 'aria-hidden': true, focusable: 'false' },
            h('path', { d: 'M10.6 2.2a3.4 3.4 0 0 0-3.9 4.5L2.4 11a1.3 1.3 0 0 0 1.9 1.9l4.3-4.3a3.4 3.4 0 0 0 4.5-3.9l-2 2-1.9-.5-.5-1.9Z',
              fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinejoin: 'round' })),
          设置名))),
    h('section', { className: 'bpc-add-panel', 'data-branch': 分支 ? '' : undefined, 'data-preset-picker': 预设网格 ? '' : undefined,
      style: 等选择 ? { visibility: 'hidden' } : undefined, 'aria-hidden': 等选择 ? true : undefined },
    h('header', null,
      h('strong', { title: 预设网格 ? [题.题, 题.位].filter(Boolean).join(' · ') : undefined }, 导入 ? 导入名 : 分支 ? 分支名 : 题.题),
      题.位 ? h('span', { title: 预设网格 ? 题.位 : undefined }, 题.位) : null,
      预设快建 ? h('button', { type: 'button', className: 'bpc-add-preset-new', disabled: 忙,
        onClick: 新建自定义节点, title: 译('＋ 新建自定义节点') }, 译('＋ 新建自定义节点')) : null,
      h('button', { type: 'button', disabled: 忙, onClick: () => 关Ref.current(), 'aria-label': 译('关闭') }, '×')),
    预设网格 ? h('div', { className: 'bpc-add-body' },
      h('div', { className: 'bpc-add-side' }, 右),
      (错 || 忙 || 前置预览) ? h('div', { className: 'bpc-add-foot' },
        错 ? h('p', { className: 'bpc-add-error', role: 'alert' }, 错) : h('p', { className: 'bpc-add-note', role: 'status' }, 忙 ? 译('正在建…') : 前置预览)) : null)
    : h('form', { className: 'bpc-add-body', onSubmit: 交, noValidate: true },
      h('div', { className: 'bpc-add-side' }, 右),
      h('div', { className: 'bpc-add-foot' },
        错 ? h('p', { className: 'bpc-add-error', role: 'alert' }, 错) : h('p', { className: 'bpc-add-note' }, 前置预览 || (导入 ? 译('导入后，发一句话就能继续。') : 换 ? 译('改好以后照旧停着，点开始它才动') : 方案 ? 译('方案确认后才建') : 译('建好先停着，点开始它才动'))),
        方案?.键 != null && 新增 ? h('button', { type: 'button', className: 'bpc-add-more', onClick: 新增 }, 译('＋ 新增节点')) : null,
        h('button', { type: 'button', disabled: 忙, onClick: () => { 清草稿(); 关(); } }, 译('取消')),
        h('button', { type: 'submit', className: 'is-primary', disabled: 不能提交 }, 导入 ? (忙 ? 译('正在导入…') : 插在前面 == null ? 译('导入为新节点') : 译('导入为母节点'))
          : 忙 ? (换 ? 译('正在改…') : 译('正在建…')) : 换 ? 译('改好') : 方案?.键 != null ? 译('改好') : 方案 ? 译('加进方案') : 译('建好'))))));
}
