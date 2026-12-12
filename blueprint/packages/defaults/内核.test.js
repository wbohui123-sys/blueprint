/**
 * 内核（11-22 自由蓝图）：节点、版本、事件三张表；分工表、节点的文件；节点看到的字（看得到.js）。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import {
  开信息库, 关信息库, 信息库路径, 信息库版本, 你, 事务, 听, 结构事件们,
  类型们, 节点Of, 节点们, 根们, 下一层们, 上一层们, 连下面, 开节点, 改节点, 挪节点, 删节点, 结构变了吗, 记看到结构, 记会话, 会话的节点, 改外部,
  记事件, 事件们, 最新序, 流水,
  分工表文字, 分工表路径, 节点文件, 写节点文件, 节点文件路径, 节点文件相对, 开着吗, 记缩略,
  开场段, 结构变了话, 开工话, 继续话, 位置Of, 钩子节点, 会话器Of, 会话号Of,
  方案Of, 待定方案们, 提方案, 改方案, 确认方案, 撤方案, 分工确认了话,
  收件Of, 待你的, 放收件, 回收件, 你开口, 用户回了话, 版本们, 重置, 切版本,
  总管Of, 归总管吗, 待总管的, 替你回, 转给你, 看过, 改收件类, 记项目信息, 下一个编号, 说话算开始, 标记, 记队员, 队员Of, 队员们, 节点模型, 设节点模型
} from './src/index.js'
import { 节点叫法 } from './src/内核/index.js'
import { 存大师 } from '../host/src/大师.js'

// 原话流水夹换成临时的（开场段读 dreaming 两页、你说话时会记一句），不碰真的 ~/.blueprint/流水/。
process.env.BLUEPRINT_STREAM_DIR = join(mkdtempSync(join(tmpdir(), 'bp-流水夹-')), '流水')

function 新项目(t) {
  const 根 = mkdtempSync(join(tmpdir(), 'bp-内核-'))
  const 库 = 开信息库(根, { 新建: true })
  记项目信息(库, '编号到', 0) // N0 当它已经发过：这份测试照旧从 N1 数（11-26 起第一个节点是 N0，内核.test.js 另有一条测它）
  t.after(() => { 关信息库(根); rmSync(根, { recursive: true, force: true }) })
  return { 根, 库 }
}
const 号们 = 们 => 们.map(节 => 节.编号)

test('新项目一个节点都没有；版本 16，八张表（11-27 加队员，11-29 加纸条）；版本不对的库改名放一边', t => {
  const { 根, 库 } = 新项目(t)
  assert.equal(信息库版本, 16)
  assert.deepEqual(节点们(库), [])
  const 表们 = 库.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`).all().map(行 => 行.name).sort()
  assert.deepEqual(表们, ['事件', '版本', '节点', '项目信息', '方案', '收件', '队员', '纸条'].sort())
  assert.equal(开信息库(join(根, '没有')), null, '没有库、不新建 → null')
  关信息库(根)
  const 旧 = new DatabaseSync(信息库路径(根))
  旧.prepare('UPDATE "项目信息" SET "值" = ? WHERE "键" = ?').run('15', '版本'); 旧.close()
  const 新 = 开信息库(根)
  assert.equal(新.prepare('SELECT "值" FROM "项目信息" WHERE "键" = ?').get('版本').值, '16')
})

test('开节点：编号 N 往上数、删了不复用；排在那一层最后；类型四个（没有 plan）；专家要大师；名字要写', t => {
  const { 库 } = 新项目(t)
  assert.deepEqual([...类型们], ['普通', '专家', 'codex', 'claude-code'])
  const a = 开节点(库, { 名字: '游戏', 描述: '做塔防' })
  const b = 开节点(库, { 名字: '第二个根', 类型: '专家', 专家: 'plan' })
  const c = 开节点(库, { 类型: 'codex', 名字: '美术', 上一层: a })
  const d = 开节点(库, { 类型: '专家', 专家: '建模大师', 上一层: a })
  assert.deepEqual([a, b, c, d], ['N1', 'N2', 'N3', 'N4'])
  assert.equal(节点Of(库, d).名字, '建模大师', '专家不写名字就用大师名')
  assert.deepEqual(节点Of(库, a), { ...节点Of(库, a), 类型: '普通', 描述: '做塔防', 上一层: null, 专家: null })
  assert.deepEqual(号们(根们(库)), [a, b])
  assert.deepEqual(号们(下一层们(库, a)), [c, d])
  assert.throws(() => 开节点(库, { 类型: 'plan', 名字: 'x' }), /类型只有/)
  assert.throws(() => 开节点(库, { 类型: '专家', 名字: 'x' }), /大师/)
  assert.throws(() => 开节点(库, { 名字: ' ' }), /要写名字/)
  assert.throws(() => 开节点(库, { 名字: 'x', 上一层: 'N99' }), /没有节点 N99/)
  删节点(库, d)
  assert.equal(开节点(库, { 名字: '又一个' }), 'N5', '删了的号不再用')
  const 开的 = 事件们(库, { 种类: '开节点' })
  assert.equal(开的.length, 5)
  assert.deepEqual({ 谁: 开的[2].谁, 节点: 开的[2].节点, 带: 开的[2].带 }, { 谁: 你, 节点: c, 带: { 类型: 'codex', 名字: '美术', 上一层: a } })
})

test('改节点：给什么改什么，没变不记；改成专家要大师，改走专家清掉大师；名字不能清', t => {
  const { 库 } = 新项目(t)
  const a = 开节点(库, { 名字: '游戏' })
  assert.deepEqual(改节点(库, a, { 描述: '做塔防', 名字: '游戏' }), ['描述'])
  assert.deepEqual(改节点(库, a, { 描述: '做塔防' }), [], '没变')
  assert.throws(() => 改节点(库, a, { 类型: '专家' }), /大师/)
  assert.deepEqual(改节点(库, a, { 类型: '专家', 专家: '建模大师' }).sort(), ['专家', '类型'].sort())
  assert.deepEqual(改节点(库, a, { 类型: 'claude-code' }).sort(), ['专家', '类型'].sort())
  assert.equal(节点Of(库, a).专家, null)
  assert.throws(() => 改节点(库, a, { 名字: '' }), /名字不能空/)
  assert.deepEqual(改节点(库, a, { 描述: '' }), ['描述'], '写空字符串是清掉')
  assert.equal(节点Of(库, a).描述, '')
  assert.deepEqual(事件们(库, { 种类: '改节点' }).map(事 => 事.带.改了.length), [1, 2, 2, 1])
})

test('挪节点：带着后面的走；拖成根；同一层换先后（序从 0 起）；不能挪到自己后面；没变不记', t => {
  const { 库 } = 新项目(t)
  const 游戏 = 开节点(库, { 名字: '游戏' })
  const 美术 = 开节点(库, { 名字: '美术', 上一层: 游戏 })
  const 建模 = 开节点(库, { 名字: '建模', 上一层: 游戏 })
  const boss = 开节点(库, { 名字: 'boss', 上一层: 美术 })
  assert.throws(() => 挪节点(库, 美术, { 上一层: boss }), /不能挪到它自己或它后面/)
  assert.throws(() => 挪节点(库, 美术, { 上一层: 美术 }), /不能挪到它自己或它后面/)
  assert.equal(挪节点(库, 美术, { 上一层: 建模 }), true)
  assert.deepEqual(上一层们(库, boss), [美术, 建模, 游戏], 'boss 跟着美术走')
  assert.equal(挪节点(库, 美术, { 上一层: null, 序: 0 }), true, '拖成根，排在最前')
  assert.deepEqual(号们(根们(库)), [美术, 游戏])
  assert.deepEqual(连下面(库, 美术), [美术, boss])
  assert.equal(挪节点(库, 美术, { 上一层: null, 序: 0 }), false, '没变')
  assert.equal(挪节点(库, 美术, { 上一层: null }), true, '序不写排最后')
  assert.deepEqual(号们(根们(库)), [游戏, 美术])
  const 二 = 开节点(库, { 名字: '二', 上一层: 游戏 }), 三 = 开节点(库, { 名字: '三', 上一层: 游戏 })
  assert.deepEqual(号们(下一层们(库, 游戏)), [建模, 二, 三])
  挪节点(库, 三, { 上一层: 游戏, 序: 1 })
  assert.deepEqual(号们(下一层们(库, 游戏)), [建模, 三, 二], '同一层换先后')
  挪节点(库, 建模, { 上一层: 游戏, 序: 99 })
  assert.deepEqual(号们(下一层们(库, 游戏)), [三, 二, 建模], '序太大排最后')
  assert.deepEqual(号们(节点们(库)), [游戏, 三, 二, 建模, 美术, boss], '节点们照树排')
  assert.deepEqual(事件们(库, { 种类: '挪节点' }).map(事 => 事.节点), [美术, 美术, 美术, 三, 建模])
})

test('删节点：连后面一起删，从最底下往上，各记一条；版本表一起删', t => {
  const { 库 } = 新项目(t)
  const a = 开节点(库, { 名字: '游戏' }), b = 开节点(库, { 名字: '美术', 上一层: a }), c = 开节点(库, { 名字: 'boss', 上一层: b }), d = 开节点(库, { 名字: '剧情', 上一层: a })
  库.prepare('INSERT INTO "版本" ("节点", "第几版", "会话", "时间") VALUES (?, 1, ?, ?)').run(c, 's1', 'x')
  assert.deepEqual(连下面(库, a), [a, b, c, d])
  assert.deepEqual(删节点(库, b), [c, b])
  assert.deepEqual(号们(节点们(库)), [a, d])
  assert.equal(库.prepare('SELECT COUNT(*) AS n FROM "版本"').get().n, 0)
  const 删的 = 事件们(库, { 种类: '删节点' })
  assert.deepEqual(删的.map(事 => [事.节点, 事.带.跟着 ?? null, 事.带.名字]), [[c, b, 'boss'], [b, null, '美术']])
  assert.throws(() => 删节点(库, b), /没有节点/)
})

test('结构变了吗：开、改、挪、删都算；开始、暂停不算；记看到结构以后不再算', t => {
  const { 库 } = 新项目(t)
  const a = 开节点(库, { 名字: '游戏' })
  assert.equal(结构变了吗(库, a), true, '新开的还没看过')
  记看到结构(库, a)
  assert.equal(结构变了吗(库, a), false)
  记事件(库, { 谁: 你, 种类: '开始', 节点: a })
  assert.equal(结构变了吗(库, a), false, '开始不算')
  for (const 做 of [() => 开节点(库, { 名字: 'b', 上一层: a }), () => 改节点(库, a, { 描述: 'x' }), () => 挪节点(库, 'N2', { 上一层: null }), () => 删节点(库, 'N2')]) {
    做()
    assert.equal(结构变了吗(库, a), true)
    记看到结构(库, a)
  }
  assert.equal(结构变了吗(库, 'N99'), false, '没有的节点')
})

test('事件：只认十四种；提交以后才发给听众，回滚不发；流水是带一句话的', t => {
  const { 库 } = 新项目(t)
  assert.throws(() => 记事件(库, { 谁: 你, 种类: '派' }), /没有这种事件/)
  assert.throws(() => 听('派', () => {}), /没有这种事件/)
  const 收到 = []
  const 停 = 听(['开节点', '开始'], 事 => 收到.push(事.种类))
  t.after(停)
  事务(库, () => { 开节点(库, { 名字: 'a' }); assert.deepEqual(收到, [], '事务里还没发') })
  assert.deepEqual(收到, ['开节点'])
  assert.throws(() => 事务(库, () => { 开节点(库, { 名字: 'b' }); throw new Error('不要了') }))
  assert.deepEqual(收到, ['开节点'], '回滚了不发')
  assert.equal(节点们(库).length, 1)
  记事件(库, { 谁: 你, 种类: '开始', 节点: 'N1', 一句话: '开工' })
  assert.deepEqual(收到, ['开节点', '开始'])
  assert.deepEqual(流水(库).map(事 => 事.一句话), ['开工'])
  assert.equal(最新序(库, { 种类: '开节点' }), 1)
})

test('会话、外部是别的部件记的账：不记事件', t => {
  const { 库 } = 新项目(t)
  const a = 开节点(库, { 名字: 'a', 类型: 'codex' })
  const 前 = 最新序(库)
  记会话(库, a, 's-1')
  assert.equal(会话的节点(库, 's-1').编号, a)
  assert.deepEqual(改外部(库, a, 旧 => ({ ...旧, state: 'running' })), { state: 'running' })
  assert.equal(节点Of(库, a).外部.state, 'running')
  记会话(库, a, null)
  assert.equal(节点Of(库, a).会话, null)
  assert.equal(最新序(库), 前)
})

test('分工表：机器跟着图写 .blueprint/分工表.md——按树排，类型、接在谁后面、状态（开始／暂停）、描述；结构变了、开始暂停了跟着重写', t => {
  const { 根, 库 } = 新项目(t)
  assert.equal(分工表文字(根), '')
  const a = 开节点(库, { 名字: '游戏', 描述: '做一个\n塔防游戏' })
  const b = 开节点(库, { 名字: '美术', 类型: 'codex', 上一层: a })
  const c = 开节点(库, { 类型: '专家', 专家: '建模大师', 上一层: a })
  开节点(库, { 名字: '想法', 类型: '专家', 专家: 'plan' })
  记事件(库, { 谁: 你, 种类: '开始', 节点: a })
  const 期望 = [
    '- N1「游戏」（agent）：做一个 塔防游戏',
    '  - N2「美术」（Codex，接在 N1「游戏」后面）',
    '  - N3「建模大师」（建模大师，接在 N1「游戏」后面）',
    '- N4「想法」（plan）',
  ].join('\n')
  assert.equal(分工表文字(根), 期望)
  assert.equal(readFileSync(分工表路径(根), 'utf8'), `${期望}\n`, '开始以后文件也是新的')
  记事件(库, { 谁: 你, 种类: '暂停', 节点: a })
  assert.equal(开着吗(库, a), false)
  assert.match(readFileSync(分工表路径(根), 'utf8'), /N1「游戏」（agent）/)
  挪节点(库, b, { 上一层: c })
  assert.match(readFileSync(分工表路径(根), 'utf8'), / {4}- N2「美术」（Codex，接在 N3「建模大师」后面）/)
  删节点(库, a)
  assert.equal(readFileSync(分工表路径(根), 'utf8'), '- N4「想法」（plan）\n')
})

test('节点的文件：.blueprint/节点/<编号>.md，读、写；删节点时跟着删（后面的也删）', t => {
  const { 根, 库 } = 新项目(t)
  const a = 开节点(库, { 名字: '游戏' }), b = 开节点(库, { 名字: '美术', 上一层: a })
  assert.equal(节点文件(根, a), '')
  写节点文件(根, a, '  做塔防，交可玩的版本  ')
  写节点文件(根, b, '重画炮塔')
  assert.equal(节点文件(根, a), '做塔防，交可玩的版本')
  assert.equal(readFileSync(join(根, '.blueprint', '节点', 'N1.md'), 'utf8'), '做塔防，交可玩的版本\n')
  删节点(库, a)
  assert.equal(existsSync(节点文件路径(根, a)), false)
  assert.equal(existsSync(节点文件路径(根, b)), false)
})

test('看得到：开场段填名字、类型、位置、文件夹、分工表、节点的文件（不记看到了结构，送出去的地方记，11-30）；结构变了才插新的分工表；开工、继续两句', t => {
  const { 根, 库 } = 新项目(t)
  const a = 开节点(库, { 名字: '游戏' })
  const b = 开节点(库, { 类型: '专家', 专家: '建模大师', 上一层: a })
  const c = 开节点(库, { 名字: 'boss', 类型: 'claude-code', 上一层: b })
  写节点文件(根, b, '做炮塔模型')
  assert.equal(位置Of(库, 节点Of(库, a)), '你的编号是 N1，在最上面一排；N2「建模大师」接在你后面。')
  assert.equal(位置Of(库, 节点Of(库, c)), '你的编号是 N3，接在 N2「建模大师」后面；还没有节点接在你后面。')
  const 开 = 开场段(根, b)
  for (const 片 of ['「建模大师」', '，建模大师节点。', '你的编号是 N2，接在 N1「游戏」后面；N3「boss」接在你后面。', 根, 分工表文字(根), '做炮塔模型']) assert.ok(开.includes(片), `开场里有 ${片}`)
  assert.doesNotMatch(开, /\{[^{}\s]+\}/, '变量都填上了')
  assert.equal(结构变了吗(库, b), true, '只算开场不记：调用方常先算好开场、没用上')
  记看到结构(库, b)
  assert.equal(结构变了话(根, b), '')
  改节点(库, c, { 名字: 'boss 战' })
  const 变 = 结构变了话(根, b)
  assert.ok(变.includes('N3「boss 战」'))
  assert.equal(结构变了话(根, b), '', '插过一次就记成看到了')
  assert.ok(开工话().length && 继续话().length && 开工话() !== 继续话())
  assert.equal(开场段(根, 'N99'), '')
  assert.deepEqual(钩子节点(节点Of(库, c)), { 编号: c, 类型: 'claude-code' })
  // 11-26：只有 Codex 节点的开场末尾说出的图系统已经拷进 素材/AI生成/。
  const d = 开节点(库, { 名字: '美术', 类型: 'codex', 上一层: b })
  assert.match(开场段(根, d), /素材\/AI生成\/[\s\S]*不用为了交给用户再把它拷进项目/)
  for (const 号 of [a, b, c]) assert.doesNotMatch(开场段(根, 号), /不用为了交给用户再把它拷进项目/, 'Codex 出图那段只给 Codex')
  for (const 号 of [c, d]) assert.match(开场段(根, 号), /media_catalog 看配了哪些服务/, '外部节点也能用媒体 API（11-30 构 206）')
  // 11-26：Codex、Claude Code 节点的开场末尾说能用 blueprint 的 propose_nodes（MCP）摆分工方案；普通节点没有这段。
  for (const 号 of [c, d]) assert.match(开场段(根, 号), /用 blueprint 的 propose_nodes 工具（MCP）/)
  for (const 号 of [a, b]) assert.doesNotMatch(开场段(根, 号), /propose_nodes 工具（MCP）/)
})

test('会话器：没有会话就开一个干净的（不分叉、不挂在谁下面）；有就接上；谁写了节点编号就用它的模型', async t => {
  const { 根, 库 } = 新项目(t)
  const a = 开节点(库, { 名字: '游戏' }), b = 开节点(库, { 名字: '美术', 上一层: a })
  const 拿过 = [], 活 = new Map()
  const api = {
    技能们Of: (_根, 节) => [节.类型],
    会话: {
      活着的: 号 => 活.get(号),
      async 拿(号, 选) { 拿过.push({ 号, ...选 }); const 会话 = 号 ?? 选.新号; const agent = { session: { id: 会话 } }; 活.set(会话, agent); return { agent, 会话 } },
      唤醒: () => {},
    },
  }
  const 器 = 会话器Of(api, 根)
  const 甲 = await 器.拿(a)
  assert.equal(节点Of(库, a).会话, 甲.session.id)
  assert.equal(会话号Of(根, a), 甲.session.id)
  assert.deepEqual(Object.keys(拿过[0]).sort(), ['号', '根', '调用者', '技能们', '新号', '思考', '团队'].sort(), '没有 叉自、种子')
  assert.equal(拿过[0].思考, 'high', '通用节点默认 high（11-24）')
  assert.equal(拿过[0].号, null); assert.equal(拿过[0].调用者, null, '不回落到谁'); assert.deepEqual(拿过[0].技能们, ['普通'])
  await 器.拿(b, { 谁: a })
  assert.equal(拿过[1].调用者, 甲, '谁写了节点编号，用它的会话（它的模型）')
  await 器.拿(a)
  assert.equal(拿过[2].号, 甲.session.id, '有会话就接上')
})

test('节点自己的模型（12-04）：存在项目信息里，没设＝跟项目；会话器新开时带上它，思考照挑的、没挑不硬塞 high', async t => {
  const { 根, 库 } = 新项目(t)
  const a = 开节点(库, { 名字: '文案' }), b = 开节点(库, { 名字: '想清楚', 类型: '专家', 专家: 'spark' })
  assert.equal(节点模型(库, a), null, '没设')
  assert.deepEqual(设节点模型(库, a, { provider: ' zai ', model: 'glm-5.3', reasoningEffort: '' }), { provider: 'zai', model: 'glm-5.3' })
  assert.deepEqual(节点模型(库, a), { provider: 'zai', model: 'glm-5.3' })
  assert.equal(设节点模型(库, a, { provider: 'zai' }), null, '缺 model 就是回到跟项目')
  assert.equal(节点模型(库, a), null)
  设节点模型(库, a, { provider: 'moonshotai-cn', model: 'kimi-k3', reasoningEffort: 'high' })
  设节点模型(库, b, { provider: 'minimax-cn', model: 'MiniMax-M3' })
  const 拿过 = []
  const api = { 技能们Of: () => [], 会话: { 活着的: () => undefined, async 拿(号, 选) { 拿过.push(选); return { agent: { session: { id: 选.新号 } }, 会话: 选.新号 } }, 唤醒: () => {} } }
  const 器 = 会话器Of(api, 根)
  await 器.拿(a); await 器.拿(b)
  assert.deepEqual([拿过[0].模型, 拿过[0].思考], [{ provider: 'moonshotai-cn', model: 'kimi-k3', reasoningEffort: 'high' }, 'high'])
  assert.deepEqual([拿过[1].模型, 拿过[1].思考], [{ provider: 'minimax-cn', model: 'MiniMax-M3' }, null], 'spark 挑了别家模型、没挑思考：用那个模型自己的默认，不硬塞 low')
})

test('自定义节点卡上的模型（12-04）：专家节点没单独挑就照卡上的；单独挑了照挑的；卡上没设跟项目', async t => {
  const { 根, 库 } = 新项目(t)
  const 夹 = mkdtempSync(join(tmpdir(), 'bp-masters-')), 原 = process.env.BLUEPRINT_MASTERS_DIR
  process.env.BLUEPRINT_MASTERS_DIR = 夹
  t.after(() => { if (原 === undefined) delete process.env.BLUEPRINT_MASTERS_DIR; else process.env.BLUEPRINT_MASTERS_DIR = 原; rmSync(夹, { recursive: true, force: true }) })
  存大师({ 名: '文案', 模型: { provider: 'moonshotai-cn', model: 'kimi-k3', reasoningEffort: 'high' } })
  存大师({ 名: '没设的' })
  const a = 开节点(库, { 名字: 'a', 类型: '专家', 专家: '文案' }), b = 开节点(库, { 名字: 'b', 类型: '专家', 专家: '文案' }), c = 开节点(库, { 名字: 'c', 类型: '专家', 专家: '没设的' })
  设节点模型(库, b, { provider: 'zai', model: 'glm-5.3' })
  const 拿过 = []
  const api = { 技能们Of: () => [], 会话: { 活着的: () => undefined, async 拿(号, 选) { 拿过.push(选); return { agent: { session: { id: 选.新号 } }, 会话: 选.新号 } }, 唤醒: () => {} } }
  const 器 = 会话器Of(api, 根)
  await 器.拿(a); await 器.拿(b); await 器.拿(c)
  assert.deepEqual(拿过.map(x => [x.模型?.model ?? null, x.思考]), [['kimi-k3', 'high'], ['glm-5.3', null], [null, 'high']])
})

test('分工方案：提方案查一遍（键、类型、大师、接在、成环）；同一个节点再提，旧的撤掉；改方案整份换', t => {
  const { 库 } = 新项目(t)
  const 游戏 = 开节点(库, { 名字: '游戏' })
  const 前 = 最新序(库, { 种类: 结构事件们 })
  const 坏 = [
    [[], /至少要有一个/],
    [[{ 名字: 'a' }], /没写键/],
    [[{ 键: 'a', 名字: 'a' }, { 键: 'a', 名字: 'b' }], /键「a」重复了/],
    [[{ 键: 'a', 名字: 'a', 类型: 'plan' }], /类型只能是/],
    [[{ 键: 'a', 类型: '专家' }], /要写是哪位大师/],
    [[{ 键: 'a' }], /没写名字/],
    [[{ 键: 'a', 名字: 'a', 接在: 'N99' }], /不是这份方案里的键，也不是图上的节点/],
    [[{ 键: 'a', 名字: 'a', 接在: 'b' }, { 键: 'b', 名字: 'b', 接在: 'a' }], /接成了环/],
  ]
  for (const [们, 错] of 坏) assert.throws(() => 提方案(库, 游戏, 们), 错)
  assert.throws(() => 提方案(库, 'N99', [{ 键: 'a', 名字: 'a' }]), /没有节点 N99/)
  const 号 = 提方案(库, 游戏, [{ 键: '美术', 名字: ' 美术 ', 类型: 'codex', 描述: '重画炮塔' }, { 键: 'boss', 类型: '专家', 大师: '建模大师', 接在: '美术' }])
  assert.equal(号, 'F1')
  assert.deepEqual(方案Of(库, 号), { ...方案Of(库, 号), 提的: 游戏, 状态: '待定', 结果: null,
    节点们: [{ 键: '美术', 编号: 'N2', 名字: '美术', 类型: 'codex', 描述: '重画炮塔' }, { 键: 'boss', 编号: 'N3', 名字: '建模大师', 类型: '专家', 大师: '建模大师', 描述: '', 接在: '美术' }] })
  assert.equal(下一个编号(库), 'N4', '摆方案时就占好编号（11-26 系统发号）')
  assert.equal(最新序(库, { 种类: 结构事件们 }), 前, '提方案不算结构事件、不建节点')
  assert.equal(节点们(库).length, 1)
  const 二 = 提方案(库, 游戏, [{ 键: 'x', 名字: '只要一个' }])
  assert.deepEqual(待定方案们(库).map(方 => 方.号), [二], '再提一份，旧的撤了')
  assert.equal(方案Of(库, 号).状态, '撤了')
  assert.deepEqual(事件们(库, { 种类: ['提分工', '撤分工'] }).map(事 => [事.种类, 事.带.号, 事.谁]), [['提分工', 'F1', 游戏], ['撤分工', 'F1', 游戏], ['提分工', 'F2', 游戏]])
  assert.throws(() => 改方案(库, 二, [{ 键: 'x', 名字: 'x', 类型: '常规' }]), /类型只能是/)
  改方案(库, 二, [{ 键: 'x', 名字: '改过了' }, { 键: 'y', 名字: '新增的', 接在: 'x' }])
  assert.deepEqual(方案Of(库, 二).节点们.map(项 => [项.名字, 项.编号]), [['改过了', 'N4'], ['新增的', 'N5']], '面板上改：原来占的号照旧，新加的当场补一个')
  改方案(库, 二, [{ 键: 'y', 编号: 'N5', 名字: '新增的' }, { 键: 'z', 编号: 'N2', 名字: '冒用' }])
  assert.deepEqual(方案Of(库, 二).节点们.map(项 => 项.编号), ['N5', 'N6'], '不是这份方案占的号不认，另发一个')
  assert.throws(() => 改方案(库, 号, [{ 键: 'x', 名字: 'x' }]), /已经撤了/)
})

test('确认方案：照接在的先后开节点（不开工），记结果和"确认分工"；分工表跟着变；撤方案什么都不建；提的节点删了，它待定的跟着撤', t => {
  const { 根, 库 } = 新项目(t)
  const 游戏 = 开节点(库, { 名字: '游戏' }), 剧情 = 开节点(库, { 名字: '剧情' })
  const 收到 = []
  t.after(听(['确认分工', '撤分工'], 事 => 收到.push([事.种类, 事.带])))
  // boss 写在美术前面、接在美术后面：照接在的先后，先建美术。
  const 号 = 提方案(库, 游戏, [
    { 键: 'boss', 名字: 'boss 战', 接在: '美术' },
    { 键: '美术', 名字: '美术', 类型: 'codex' },
    { 键: '台词', 名字: '台词', 类型: 'claude-code', 接在: 剧情 },
  ])
  assert.deepEqual(方案Of(库, 号).节点们.map(项 => 项.编号), ['N3', 'N4', 'N5'], '摆出来就照方案里的先后占好号')
  const 新 = 确认方案(库, 号)
  assert.deepEqual(新, [{ 键: 'boss', 编号: 'N3', 名字: 'boss 战' }, { 键: '美术', 编号: 'N4', 名字: '美术' }, { 键: '台词', 编号: 'N5', 名字: '台词' }], '用占好的号建；建的时候 boss 等美术建好')
  assert.equal(节点Of(库, 'N3').上一层, 'N4')
  assert.equal(节点Of(库, 'N4').上一层, 游戏, '不写接在＝接在提的后面')
  assert.equal(节点Of(库, 'N5').上一层, 剧情)
  assert.deepEqual(方案Of(库, 号), { ...方案Of(库, 号), 状态: '确认', 结果: { 美术: 'N4', 台词: 'N5', boss: 'N3' } })
  assert.deepEqual(收到, [['确认分工', { 号, 新节点们: 新 }]])
  assert.equal(事件们(库, { 种类: '开始' }).length, 0, '不开工')
  assert.equal(事件们(库, { 种类: '开节点' }).at(-1).谁, 你)
  assert.match(readFileSync(分工表路径(根), 'utf8'), / {4}- N3「boss 战」（agent，接在 N4「美术」后面）/)
  assert.throws(() => 确认方案(库, 号), /已经确认了/)
  assert.deepEqual(待定方案们(库), [])

  const 二 = 提方案(库, 游戏, [{ 键: 'a', 名字: 'a', 接在: 剧情 }])
  删节点(库, 剧情)
  assert.throws(() => 确认方案(库, 二), /不是这份方案里的键，也不是图上的节点/, '接在的节点删了，确认不了、整份不建')
  assert.equal(节点们(库).length, 3)
  撤方案(库, 二)
  assert.equal(方案Of(库, 二).状态, '撤了')
  assert.throws(() => 撤方案(库, 二), /已经撤了/)

  const 三 = 提方案(库, 'N4', [{ 键: 'b', 名字: 'b' }])
  删节点(库, 'N4')
  assert.equal(方案Of(库, 三).状态, '撤了', '提的节点删了，它待定的跟着撤')
  assert.equal(收到.at(-1)[1].因为, '提的节点删了')
})

const 有分工确认了段 = /【分工确认了】/.test(readFileSync(new URL('./提示词/开场.md', import.meta.url), 'utf8'))
test('分工确认了话：【分工确认了】的 {清单} 每个新节点一行——编号名字、类型、接在谁后面、文件写在哪；没确认的是空串', { skip: !有分工确认了段 && '提示词/开场.md 里还没有【分工确认了】（C 在写）' }, t => {
  const { 根, 库 } = 新项目(t)
  const 游戏 = 开节点(库, { 名字: '游戏' })
  const 号 = 提方案(库, 游戏, [{ 键: '美术', 名字: '美术', 类型: 'codex' }, { 键: 'boss', 类型: '专家', 大师: '建模大师', 接在: '美术' }])
  assert.equal(分工确认了话(根, 号), '', '还没确认')
  确认方案(库, 号)
  const 话 = 分工确认了话(根, 号)
  assert.ok(话.includes('- N2「美术」：Codex，接在 N1「游戏」后面；它的文件写在 .blueprint/节点/N2.md\n- N3「建模大师」：建模大师，接在 N2「美术」后面；它的文件写在 .blueprint/节点/N3.md'))
  assert.doesNotMatch(话, /\{[^{}\s]+\}/)
  assert.equal(分工确认了话(根, 'F99'), '')
})

test('收件箱：节点放答、定、看；用户回一件（记"回收件"）；用户直接对节点开口，它待你的都算回了（带 开口）；删节点它的收件一起删', t => {
  const { 库 } = 新项目(t)
  const a = 开节点(库, { 名字: '游戏' }), b = 开节点(库, { 名字: '美术', 上一层: a })
  assert.throws(() => 放收件(库, 'N99', '答', 'x'), /没有节点 N99/)
  assert.throws(() => 放收件(库, a, '活', 'x'), /三类/)
  const 一 = 放收件(库, a, '答', '画风要像素还是水墨？')
  const 二 = 放收件(库, a, '看', '第一关做好了，试玩一下')
  const 三 = 放收件(库, b, '定', '炮塔三种够不够')
  assert.deepEqual([一, 二, 三], ['Q1', 'Q2', 'Q3'])
  assert.deepEqual(收件Of(库, 一), { ...收件Of(库, 一), 节点: a, 类: '答', 内容: '画风要像素还是水墨？', 状态: '待你', 回的话: null, 回时: null })
  assert.deepEqual(待你的(库).map(件 => 件.号), [一, 二, 三])
  回收件(库, 一, ' 水墨 ')
  assert.deepEqual(收件Of(库, 一), { ...收件Of(库, 一), 状态: '回了', 回的话: '水墨' })
  assert.ok(收件Of(库, 一).回时)
  assert.throws(() => 回收件(库, 一, '再回'), /已经回了/)
  assert.throws(() => 回收件(库, 'Q99'), /没有收件/)
  assert.deepEqual(你开口(库, a, '别管第一关了，先做地图'), [二])
  assert.equal(收件Of(库, 二).回的话, '别管第一关了，先做地图')
  assert.deepEqual(你开口(库, a, '再说一句'), [], '没有待你的了')
  assert.deepEqual(事件们(库, { 种类: ['放收件', '回收件'] }).map(事 => [事.种类, 事.谁, 事.节点, 事.带]), [
    ['放收件', a, a, { 号: 一, 类: '答', 给: 你 }], ['放收件', a, a, { 号: 二, 类: '看', 给: 你 }], ['放收件', b, b, { 号: 三, 类: '定', 给: 你 }],
    ['回收件', 你, a, { 号: 一 }], ['回收件', 你, a, { 号: 二, 开口: true }],
  ])
  删节点(库, a)
  assert.equal(收件Of(库, 三), null, '删节点连后面的收件一起删')
  assert.deepEqual(待你的(库), [])
  const 丙 = 开节点(库, { 名字: '音效' })
  assert.equal(收件Of(库, 放收件(库, 丙, '答', '')).内容, '', '11-24 起内容在节点对话里，收件可以不带字')
})

const 有用户回了段 = /【用户回了】/.test(readFileSync(new URL('./提示词/开场.md', import.meta.url), 'utf8'))
test('用户回了话：【用户回了】填 {问} {回}；没回的是空串', { skip: !有用户回了段 && '提示词/开场.md 里还没有【用户回了】（C 在写）' }, t => {
  const { 根, 库 } = 新项目(t)
  const a = 开节点(库, { 名字: '游戏' })
  const 号 = 放收件(库, a, '答', '画风要像素还是水墨？')
  assert.equal(用户回了话(根, 号), '')
  回收件(库, 号, '水墨')
  const 话 = 用户回了话(根, 号)
  assert.ok(话.includes('画风要像素还是水墨？') && 话.includes('水墨'))
  assert.doesNotMatch(话, /\{[^{}\s]+\}/)
  assert.equal(用户回了话(根, 'Q99'), '')
})

test('版本：这个位置开过的每个会话都是一版（记会话顺手记）；重置清会话和结构到、只继承位置；切版本换指向；都不算结构事件；删节点连版本删', t => {
  const { 根, 库 } = 新项目(t)
  const a = 开节点(库, { 名字: '前端', 描述: '旧的描述' }), b = 开节点(库, { 名字: '按钮', 上一层: a })
  assert.deepEqual(版本们(库, a), [])
  记会话(库, a, 's1')
  记会话(库, a, 's1')
  assert.deepEqual(版本们(库, a).map(版 => [版.第几版, 版.会话, 版.当前]), [[1, 's1', true]], '同一个会话只记一版')
  记看到结构(库, a)
  const 结构前 = 最新序(库, { 种类: 结构事件们 })
  重置(库, a)
  assert.equal(节点Of(库, a).会话, null)
  assert.equal(节点Of(库, a).结构到, 0)
  assert.deepEqual(版本们(库, a).map(版 => 版.当前), [false], '旧的留在版本里，没有哪一版是当前的')
  assert.equal(最新序(库, { 种类: 结构事件们 }), 结构前, '不给描述：不算结构事件')
  assert.deepEqual(事件们(库, { 种类: '重置' }).at(-1).带, { 旧会话: 's1' })
  记会话(库, a, 's2')
  assert.deepEqual(版本们(库, a).map(版 => [版.第几版, 版.会话, 版.当前]), [[1, 's1', false], [2, 's2', true]], '重置后开的会话是第 2 版')
  重置(库, a, { 描述: '新的描述' })
  assert.equal(节点Of(库, a).描述, '新的描述', '给了描述先改描述（记改节点）')
  assert.equal(事件们(库, { 种类: '改节点' }).at(-1).节点, a)
  assert.deepEqual([节点Of(库, a).名字, 节点Of(库, a).上一层, 节点Of(库, b).上一层], ['前端', null, a], '名字、位置、后面的节点都不动')
  assert.equal(切版本(库, a, 1), true)
  assert.equal(节点Of(库, a).会话, 's1')
  assert.deepEqual(版本们(库, a).map(版 => 版.当前), [true, false])
  assert.equal(切版本(库, a, 1), false, '已经是那一版')
  assert.throws(() => 切版本(库, a, 9), /没有第 9 版/)
  assert.deepEqual(事件们(库, { 种类: '切版本' }).map(事 => 事.带), [{ 第几版: 1, 会话: 's1', 旧会话: null }])
  记会话(库, b, 'sb')
  assert.deepEqual(版本们(库, b).map(版 => 版.第几版), [1], '每个位置各自从 1 数')
  删节点(库, a)
  assert.equal(库.prepare('SELECT COUNT(*) AS n FROM "版本"').get().n, 0, '删节点连后面的版本一起删')
  assert.ok(根)
})

test('缩略（段四）：影子写进节点；分工表有缩略写缩略、没有写描述；和原来一样不写；不记事件、不算结构变了', t => {
  const { 根, 库 } = 新项目(t)
  const a = 开节点(库, { 名字: '游戏', 描述: '做塔防' })
  记看到结构(库, a)
  const 前 = 最新序(库)
  assert.equal(节点Of(库, a).缩略, '')
  assert.match(分工表文字(根), /N1「游戏」（agent）：做塔防/)
  assert.equal(记缩略(根, a, '  第一关能玩了  '), true)
  assert.equal(节点Of(库, a).缩略, '第一关能玩了')
  assert.match(readFileSync(分工表路径(根), 'utf8'), /N1「游戏」（agent）：第一关能玩了/)
  assert.equal(记缩略(根, a, '第一关能玩了'), false, '一样的不写')
  assert.equal(记缩略(根, a, ' '), false)
  assert.equal(记缩略(根, 'N99', 'x'), false)
  assert.equal(最新序(库), 前, '不记事件')
  assert.equal(结构变了吗(库, a), false)
})

test('总 agent（11-23 晚撤了 superagent）：就是最上面一排第一个，没有节点是 null，挪了先后就换人；叫法里没有 superagent；开它的默认是用户', t => {
  const { 根, 库 } = 新项目(t)
  assert.equal(总管Of(库), null)
  const a = 开节点(库, { 名字: '游戏' })
  assert.equal(节点Of(库, a).开它的, 你)
  assert.equal(总管Of(库).编号, a)
  const b = 开节点(库, { 名字: '音乐' })
  开节点(库, { 名字: '关卡', 上一层: a })
  assert.equal(总管Of(库).编号, a, '后开的、接在后面的都不是')
  挪节点(库, b, { 上一层: null, 序: 0 })
  assert.equal(总管Of(库).编号, b, '挪到第一个就是它')
  assert.doesNotMatch(开场段(根, b), /总 agent|assign_work/, '总 agent 的角色说明 11-25 撤了')
  assert.doesNotMatch(开场段(根, a), /总 agent/, '别的节点没有')
  assert.doesNotMatch(开场段(根, a), /\n{3,}/, '空着不留大空行')
  const p = 开节点(库, { 类型: '专家', 专家: 'plan' })
  assert.equal(节点叫法(节点Of(库, p)), 'plan')
  assert.equal(节点叫法({ 类型: '专家', 专家: '总管' }), '总管', '没有 superagent 这个叫法了；11-30 起自定义节点只写它那一类的名字')
  assert.doesNotMatch(分工表文字(根), /superagent/)
  assert.throws(() => 开节点(库, { 名字: 'x', 开它的: 'N99' }), /没有节点 N99/)
  assert.equal(节点Of(库, 开节点(库, { 名字: 'y', 开它的: a })).开它的, a)
})

test('确认方案记开它的；总 agent 提的方案，不写接在的接在它后面；归总管吗顺着开它的往上找', t => {
  const { 库 } = 新项目(t)
  const 总 = 开节点(库, { 名字: '总' })
  const 我开的 = 开节点(库, { 名字: '我开的' })
  const [甲, 乙] = 确认方案(库, 提方案(库, 总, [{ 键: '甲', 名字: '甲' }, { 键: '乙', 名字: '乙', 接在: '甲' }])).map(新 => 新.编号)
  assert.equal(节点Of(库, 甲).开它的, 总)
  assert.equal(节点Of(库, 甲).上一层, 总, '不写接在的接在它后面')
  assert.equal(节点Of(库, 乙).上一层, 甲)
  assert.deepEqual(根们(库).map(节 => 节.编号), [总, 我开的])
  const [丙] = 确认方案(库, 提方案(库, 甲, [{ 键: '丙', 名字: '丙' }])).map(新 => 新.编号)
  assert.equal(节点Of(库, 丙).开它的, 甲)
  assert.equal(节点Of(库, 丙).上一层, 甲)
  const [丁] = 确认方案(库, 提方案(库, 我开的, [{ 键: '丁', 名字: '丁', 接在: 甲 }])).map(新 => 新.编号)
  assert.deepEqual([甲, 乙, 丙].map(号 => 归总管吗(库, 号)), [true, true, true], '总管开的、它们再开的')
  assert.deepEqual([我开的, 丁, 总].map(号 => 归总管吗(库, 号)), [false, false, false], '你开的、你开的节点开的（接在哪不算）、总管自己')
})

test('分工方案改已有节点（11-25）：一项写了 改 就是改那个节点，只写要改的、其余照原来；不能写接在、不能改两次；确认时和新建一起生效、记在 改了们 里', t => {
  const { 库 } = 新项目(t)
  const 策 = 开节点(库, { 类型: '专家', 专家: 'plan', 名字: 'plan' })
  const 考 = 开节点(库, { 类型: '专家', 专家: '资料研究员', 名字: '考据', 描述: '查街', 上一层: 策 })
  const 设 = 开节点(库, { 名字: '设定', 描述: '世界观', 上一层: 策 })
  assert.throws(() => 提方案(库, 策, [{ 改: 'N99' }]), /不是图上的节点/)
  assert.throws(() => 提方案(库, 策, [{ 改: 考, 接在: 设 }]), /不换位置/)
  assert.throws(() => 提方案(库, 策, [{ 改: 设, 类型: '专家' }]), /要写是哪位大师/)
  assert.throws(() => 提方案(库, 策, [{ 改: 考, 大师: 'spark' }, { 改: 考, 名字: 'x' }]), /改了两次/)
  const 号 = 提方案(库, 策, [{ 改: 考, 大师: 'spark' }, { 改: 设, 类型: '专家', 大师: 'spark', 描述: '' }, { 键: '新', 名字: '声音' }])
  assert.deepEqual(方案Of(库, 号).节点们.slice(0, 2).map(项 => [项.改, 项.类型, 项.大师, 项.名字, 项.描述]),
    [[考, '专家', 'spark', '考据', '查街'], [设, '专家', 'spark', '设定', '世界观']], '没写的照原来')
  const 新 = 确认方案(库, 号)
  assert.deepEqual(新.map(x => x.名字), ['声音'], '回的只有新建的')
  assert.equal(节点Of(库, 考).专家, 'spark'); assert.equal(节点Of(库, 考).名字, '考据')
  assert.equal(节点Of(库, 设).类型, '专家'); assert.equal(节点Of(库, 设).专家, 'spark'); assert.equal(节点Of(库, 设).描述, '世界观')
  const 确 = 事件们(库, { 种类: ['确认分工'] }).at(-1)
  assert.deepEqual(确.带.改了们.map(x => x.编号), [考, 设])
})

test('看过只清除待确认，待回答留到用户回复', t => {
  const { 库 } = 新项目(t)
  const 甲 = 开节点(库, { 名字: '甲' }), 乙 = 开节点(库, { 名字: '乙' }), 丙 = 开节点(库, { 名字: '丙' })
  const 甲件 = 放收件(库, 甲, '定', ''), 乙件 = 放收件(库, 乙, '答', ''), 丙件 = 放收件(库, 丙, '答', '')
  assert.deepEqual(看过(库, 乙), [], '已读问题仍在收件箱')
  assert.deepEqual(看过(库, 甲), [甲件])
  assert.deepEqual(待你的(库).map(件 => 件.号), [乙件, 丙件])
  assert.equal(事件们(库, { 种类: ['回收件'] }).at(-1).带.看过, true)
  assert.deepEqual(你开口(库, 乙, '就按方案做'), [乙件])
  assert.deepEqual(待你的(库).map(件 => 件.号), [丙件])
  assert.equal(改收件类(库, 丙件, '定'), true)
  assert.equal(收件Of(库, 丙件).类, '定')
  assert.equal(改收件类(库, 丙件, '定'), false, '一样不动')
})

test('改类型换了跑它的程序（DeepSeek ↔ Codex ↔ Claude Code）：清掉旧会话，下次是干净的开头；旧版本换回去还在（11-26 真跑：改成 Codex 后图上显示交了）', t => {
  const { 库 } = 新项目(t)
  const a = 开节点(库, { 名字: '城市考据', 描述: '选城' })
  记会话(库, a, 'session-1')
  assert.deepEqual(改节点(库, a, { 类型: '专家', 专家: 'plan' }), ['类型', '专家'])
  assert.equal(节点Of(库, a).会话, 'session-1', '普通换专家还是 DeepSeek 跑，会话留着')
  改节点(库, a, { 类型: 'codex' })
  assert.equal(节点Of(库, a).会话, null, '换成 Codex：DeepSeek 的会话清掉')
  assert.equal(节点Of(库, a).结构到, 0)
  assert.equal(节点Of(库, a).名字, '城市考据'); assert.equal(节点Of(库, a).描述, '选城')
  assert.deepEqual(版本们(库, a), [], '外部节点不列 DeepSeek 时的旧版本')
  assert.throws(() => 切版本(库, a, 1), /没有第 1 版/)
  改外部(库, a, () => ({ 会话: 'thread-1', state: 'done' }))
  改节点(库, a, { 类型: 'claude-code' })
  assert.equal(节点Of(库, a).外部, null, '换成 Claude Code：Codex 的线程也清掉')
  改节点(库, a, { 类型: '普通' })
  assert.deepEqual(版本们(库, a).map(版 => [版.第几版, 版.会话, 版.当前]), [[1, 'session-1', false]], '换回 DeepSeek，旧版本还在，切得回去')
  assert.equal(切版本(库, a, 1), true)
  assert.equal(节点Of(库, a).会话, 'session-1')
})

test('节点的文件写成带名字的文件名（N4-剧情与流程.md）也认得到：读、写、删都走它，不会认到 N40（11-26 真跑：plan 起了带名字的文件名，开场和节点信息页都是空的）', async t => {
  const { writeFileSync, mkdirSync } = await import('node:fs')
  const { 根, 库 } = 新项目(t)
  const 号们 = Array.from({ length: 4 }, (_, i) => 开节点(库, { 名字: `节点${i + 1}` }))
  const 夹 = join(根, '.blueprint', '节点'); mkdirSync(夹, { recursive: true })
  writeFileSync(join(夹, `${号们[3]}-剧情与流程.md`), '你是叙事设计\n')
  writeFileSync(join(夹, `${号们[0]}0-别人的.md`), '不是我的\n')
  assert.equal(节点文件(根, 号们[3]), '你是叙事设计')
  assert.equal(节点文件相对(号们[3], 根), join('.blueprint', '节点', `${号们[3]}-剧情与流程.md`))
  assert.equal(节点文件(根, 号们[0]), '', `${号们[0]} 不会认到 ${号们[0]}0 开头的那份`)
  写节点文件(根, 号们[3], '改过的')
  assert.equal(readFileSync(join(夹, `${号们[3]}-剧情与流程.md`), 'utf8'), '改过的\n', '写回原来那份，不另起一份')
  assert.equal(existsSync(join(夹, `${号们[3]}.md`)), false)
  writeFileSync(join(夹, `${号们[3]}.md`), '正名的\n')
  assert.equal(节点文件(根, 号们[3]), '正名的', '有 <编号>.md 就认它')
  rmSync(join(夹, `${号们[3]}.md`))
  删节点(库, 号们[3])
  assert.equal(existsSync(join(夹, `${号们[3]}-剧情与流程.md`)), false, '删节点连带名字的那份一起删')
})

test('编号：新项目第一个节点是 N0，后面从 N1 往上数；删了不复用，删光了也不回到 N0（11-26）', t => {
  const 根 = mkdtempSync(join(tmpdir(), 'bp-n0-'))
  t.after(() => { 关信息库(根); rmSync(根, { recursive: true, force: true }) })
  const 库 = 开信息库(根, { 新建: true })
  assert.equal(下一个编号(库), 'N0')
  assert.equal(开节点(库, { 名字: '第一个' }), 'N0')
  assert.equal(下一个编号(库), 'N1')
  assert.equal(开节点(库, { 名字: '第二个', 上一层: 'N0' }), 'N1')
  删节点(库, 'N0')
  assert.equal(下一个编号(库), 'N2', '删光了也不回到 N0')
  assert.equal(开节点(库, { 名字: '再开' }), 'N2')
})

test('方案里删已有节点（11-26）：确认时先建、先改、最后删，连后面的一起删；删自己和上面的、又改又删、接进要删的那一片都退回', t => {
  const { 库 } = 新项目(t)
  const plan = 开节点(库, { 名字: '策划' })
  const 旧 = 开节点(库, { 名字: '城市考据', 上一层: plan }), 旧下 = 开节点(库, { 名字: '考据细项', 上一层: 旧 })
  const 留 = 开节点(库, { 名字: '城市地图', 上一层: plan })
  const 下 = 开节点(库, { 名字: '剧情', 上一层: plan })
  assert.throws(() => 提方案(库, 下, [{ 键: 'x', 删: plan }]), /你自己或在你上面/)
  assert.throws(() => 提方案(库, 下, [{ 键: 'x', 删: 下 }]), /你自己或在你上面/)
  assert.throws(() => 提方案(库, plan, [{ 键: 'x', 删: 'N99' }]), /不是图上的节点/)
  assert.throws(() => 提方案(库, plan, [{ 删: 旧 }, { 改: 旧下, 名字: '改名' }]), /要删的那一片/)
  assert.throws(() => 提方案(库, plan, [{ 删: 旧 }, { 键: 'n', 名字: '新', 接在: 旧下 }]), /要删掉/)
  assert.throws(() => 提方案(库, plan, [{ 删: 旧 }, { 键: 'a', 删: 旧 }]), /删了两次/)
  const 号 = 提方案(库, plan, [{ 删: 旧 }, { 改: 留, 类型: 'codex' }, { 键: 'n', 名字: '新考据', 类型: 'codex' }])
  assert.ok(节点Of(库, 旧), '没确认前不删')
  const 新们 = 确认方案(库, 号)
  assert.equal(节点Of(库, 旧), null); assert.equal(节点Of(库, 旧下), null, '连后面的一起删')
  assert.equal(节点Of(库, 留).类型, 'codex')
  assert.equal(节点Of(库, 新们[0].编号).名字, '新考据')
  assert.deepEqual(事件们(库, { 种类: '确认分工' }).at(-1).带.删了们, [旧下, 旧].sort((a, b) => a === 旧 ? 1 : -1))
})

test('说话算开始（11-26）：最后点的是暂停时，用户直接对它说话记一条开始（带 说话）；开着的、没点过的不记', t => {
  const { 库 } = 新项目(t)
  const a = 开节点(库, { 名字: '美术' })
  assert.equal(说话算开始(库, a), false, '没点过开始暂停不记')
  记事件(库, { 谁: 你, 种类: '开始', 节点: a })
  assert.equal(说话算开始(库, a), false, '开着的不记')
  记事件(库, { 谁: 你, 种类: '暂停', 节点: a })
  assert.equal(开着吗(库, a), false)
  assert.equal(说话算开始(库, a), true)
  assert.equal(开着吗(库, a), true)
  assert.equal(事件们(库, { 种类: '开始', 节点: a }).at(-1).带.说话, true)
  assert.equal(说话算开始(库, a), false, '再说话不重复记')
})

test('标记（11-27）：卡上的标记钮存进节点；不记事件、分工表不变；开始、暂停、重置、改节点、换会话、切版本、看过都不动它，只有再按才灭；关了库再开还在；旧库开的时候补上这一栏', t => {
  const { 根, 库 } = 新项目(t)
  const a = 开节点(库, { 名字: '游戏', 描述: '做塔防' }), b = 开节点(库, { 名字: '美术', 类型: 'codex', 上一层: a })
  assert.equal(节点Of(库, a).标记, false, '新节点没标记')
  const 分工表前 = 分工表文字(根), 序前 = 最新序(库)
  assert.equal(标记(库, a, true), true)
  assert.equal(节点Of(库, a).标记, true)
  assert.equal(节点Of(库, b).标记, false, '只标这一个')
  assert.equal(最新序(库), 序前, '不记事件（不叫醒、不进收件箱、不重写分工表）')
  assert.equal(分工表文字(根), 分工表前, '分工表里没有标记')
  assert.equal(标记(库, b, true), true, 'Codex 节点也能标')
  记事件(库, { 种类: '开始', 节点: a }); 记事件(库, { 种类: '暂停', 节点: a })
  记会话(库, a, 's1'); 重置(库, a, { 描述: '新描述' }); 记会话(库, a, 's2'); 切版本(库, a, 1)
  改节点(库, a, { 名字: '游戏2', 类型: '专家', 专家: 'plan' })
  const 件 = 放收件(库, a, '定', '看一下'); 看过(库, a)
  assert.ok(件)
  assert.equal(节点Of(库, a).标记, true, '别的动作都不消掉它')
  关信息库(根)
  const 再开 = 开信息库(根)
  assert.equal(节点Of(再开, a).标记, true, '关了库再开还在')
  assert.equal(标记(再开, a, false), false)
  assert.equal(节点Of(再开, a).标记, false, '再按一下才灭')
  assert.throws(() => 标记(再开, 'N99', true), /没有节点 N99/)
  // 旧库（这一栏还没有）：开的时候补上，节点都在、默认没标记，不换版本号、不放到一边。
  再开.exec('ALTER TABLE "节点" DROP COLUMN "标记"')
  关信息库(根)
  const 旧 = 开信息库(根)
  assert.deepEqual([节点Of(旧, a)?.名字, 节点Of(旧, a)?.标记, 节点Of(旧, b)?.标记], ['游戏2', false, false])
  assert.equal(标记(旧, b, true), true)
  assert.equal(节点Of(旧, b).标记, true)
})

test('外部节点也有版本（11-28 用户选「和 DeepSeek 节点完全一样」）：报来的会话号记成一版、按自己的程序从 v1 数；重置清掉会话号只留模型；切回旧版接上那条会话；队员只画现在这一版开的', t => {
  const { 库 } = 新项目(t)
  const a = 开节点(库, { 类型: 'codex', 名字: '素材' })
  记会话(库, a, null)
  改外部(库, a, () => ({ 线程: 'T1', state: 'done', 模型: { model: 'gpt-x' } }))
  assert.deepEqual(版本们(库, a).map(版 => [版.第几版, 版.会话, 版.当前]), [[1, 'T1', true]])
  const 员1 = 记队员(库, { 父: a, 会话: 'C1', 由: 'codex' })
  assert.equal(队员Of(库, 员1).版, 'T1', '没给就照父节点现在这条会话记')
  重置(库, a)
  assert.deepEqual(节点Of(库, a).外部, { 模型: { model: 'gpt-x' } }, '重置：忘掉会话号和做到哪，只留模型')
  assert.equal(事件们(库, { 种类: ['重置'] }).at(-1).带.旧会话, 'T1')
  assert.deepEqual(队员们(库), [], '新的一版还没开队员，旧版的不画')
  改外部(库, a, e => ({ ...e, 线程: 'T2' }))
  assert.deepEqual(版本们(库, a).map(版 => [版.第几版, 版.会话, 版.当前]), [[1, 'T1', false], [2, 'T2', true]])
  assert.equal(切版本(库, a, 1), true)
  assert.equal(节点Of(库, a).外部.线程, 'T1'); assert.deepEqual(节点Of(库, a).外部.模型, { model: 'gpt-x' })
  assert.deepEqual(事件们(库, { 种类: ['切版本'] }).at(-1).带, { 第几版: 1, 会话: 'T1', 旧会话: 'T2' })
  assert.deepEqual(队员们(库).map(员 => 员.编号), [员1], '切回旧版，它开的队员又画出来')
  assert.equal(切版本(库, a, 1), false, '已经是这一版')
})
