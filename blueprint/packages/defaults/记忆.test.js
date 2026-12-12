/**
 * 记忆的离线测试：原话流水（11-27，取代记忆页：记一句、删一句；开场 11-30 起不摆原话）；缩略由机器从每轮最后的话取（11-30，影子撤了）；
 * 隔离里流水夹只读；dreaming（问是假的，不调模型）。项目里的记忆夹段四撤了，影子和转录两把工具 11-30 撤了。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, existsSync, utimesSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { 开信息库, 关信息库, 记项目信息 } from './src/内核/库.js'
import { 开节点, 记会话, 节点Of, 删节点 } from './src/内核/节点.js'
import { 分工表文字, 记缩略 } from './src/内核/分工表.js'
import * as 记忆 from './src/记忆/index.js'
import { tools, hooks } from './src/记忆/index.js'
import { 流水夹路径, 流水文件Of, 记原话, 记一轮, 全部原话, 原话行, 删原话, 缩略Of } from './src/记忆/流水.js'
import { 梦设置, 设做梦的问, 做梦, 该做吗, 欠的, 拼, 拆梦, 读项目记忆, 读用户这个人, 项目记忆文件Of, 用户这个人文件, 等梦, 停梦 } from './src/记忆/梦.js'
import { 开场段, 系统说明文件Of } from './src/看得到.js'
import { 范围Of, 许可 } from './src/隔离.js'

// 流水夹换成临时的，不碰真的 ~/.blueprint/流水/。每个测试前清空。
process.env.BLUEPRINT_STREAM_DIR = join(mkdtempSync(join(tmpdir(), 'bp-流水夹-')), '流水')
const 清记忆 = () => rmSync(流水夹路径(), { recursive: true, force: true })

/** 一个项目：N1「塔防」（根）、N2「美术」（接在 N1 后面），各有会话。 */
async function 项目(t) {
  清记忆()
  const 根 = await mkdtemp(join(tmpdir(), 'bp-记忆-'))
  const 库 = 开信息库(根, { 新建: true })
  记项目信息(库, '编号到', 0) // N0 当它已经发过：这份测试照旧从 N1 数（11-26 起第一个节点是 N0，内核.test.js 另有一条测它）
  t.after(async () => { 关信息库(根); await rm(根, { recursive: true, force: true }) })
  const N1 = 开节点(库, { 名字: '塔防' }), N2 = 开节点(库, { 名字: '美术', 上一层: N1, 描述: '画面' })
  记会话(库, N1, 's-N1'); 记会话(库, N2, 's-N2')
  return { 根, 库, N1, N2 }
}

test('撤掉的：800 字经验、项目里的记忆夹、影子、转录两把工具都没了；记忆底座没有钩子、没有工具', () => {
  assert.deepEqual(hooks, {})
  assert.deepEqual(tools, [])
  for (const 名 of ['apply', '变动', '开场注入', '读页', '记忆夹']) assert.equal(记忆[名], undefined, 名)
  for (const 文件 of ['./src/记忆/经验.js', './src/记忆/文件.js', './src/记忆接口.js', './src/记忆/影子.js', './src/记忆/原文.js', './src/记忆/工具.js']) assert.equal(existsSync(new URL(文件, import.meta.url)), false, 文件)
})

test('缩略（11-30）：节点做完一轮，机器取它最后说的第一段，去掉链接加粗、截到 80 字，进节点和分工表；三种节点都有；一样就不重写', async t => {
  const { 根, 库, N2 } = await 项目(t)
  记一轮(根, N2, { 它说: '**炮塔画完了**，看 [对比图](截图/a.png) 和 `炮塔.gd`。\n还有一行\n\n第二段不要' })
  assert.equal(节点Of(库, N2).缩略, '炮塔画完了，看 对比图 和 炮塔.gd。 还有一行')
  assert.match(分工表文字(根), /N2「美术」（agent，接在 N1「塔防」后面）：炮塔画完了，看 对比图/, '有缩略写缩略，不写描述')
  const 外 = 开节点(库, { 名字: '外包', 类型: 'codex' })
  记一轮(根, 外, { 它说: '字'.repeat(100) })
  assert.equal(节点Of(库, 外).缩略, '字'.repeat(80) + '…', 'Codex 节点也有；长的截断')
  assert.equal(缩略Of(''), '')
  assert.equal(记缩略(根, N2, '炮塔画完了，看 对比图 和 炮塔.gd。 还有一行'), false, '一样就不重写')
})

test('原话流水：记一句（你说、它说、时间、项目、文件夹、节点）；你说空不记；一个项目一个文件、一行一条；全部从新到旧；按号删一句', async t => {
  const { 根, N1, N2 } = await 项目(t)
  assert.deepEqual(全部原话(), [])
  assert.equal(记原话(根, N1, { 你说: '  ' }), null)
  const 一 = 记原话(根, N2, { 你说: '别用红色，太吵', 它说: '炮塔我先用了红色', 节点名: '美术', 时间: '2026-11-26T06:00:00.000Z' })
  assert.match(一.时间, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}[+-]\d\d:\d\d$/, '存本机时间带时区')
  assert.equal(Date.parse(一.时间), Date.parse('2026-11-26T06:00:00.000Z'), '还是那一刻')
  assert.deepEqual({ ...一, 号: undefined, 时间: undefined }, { 号: undefined, 时间: undefined, 项目: 根.split('/').at(-1), 文件夹: 根, 节点: N2, 节点名: '美术', 它说: '炮塔我先用了红色', 你说: '别用红色，太吵' })
  assert.match(一.号, /^[A-Za-z0-9-]{12}$/)
  记原话(根, N1, { 你说: '开始', 节点名: '塔防', 时间: '2026-11-26T07:00:00.000Z' })
  记原话(根, N1, { 你说: '长的', 它说: '字'.repeat(30_000), 时间: '2026-11-26T05:00:00.000Z' })
  assert.deepEqual(全部原话().map(条 => 条.你说), ['开始', '别用红色，太吵', '长的'], '从新到旧')
  assert.equal(全部原话()[2].它说.length, 20_000, '它说太长只留前面')
  assert.equal(readFileSync(流水文件Of(根), 'utf8').trim().split('\n').length, 3, '一个项目一个文件，一行一条')
  assert.ok(流水文件Of(根).startsWith(流水夹路径()))
  assert.equal(删原话(一.号), true)
  assert.equal(删原话(一.号), false)
  assert.deepEqual(全部原话().map(条 => 条.你说), ['开始', '长的'])
})

test('原话行（dreaming 附的那段用）：时间 · 项目 · 节点｜它：开头｜你：原话；开场不摆原话（11-30 撤了，要求账记 34）', async t => {
  const { 根, N1, N2 } = await 项目(t)
  const 别处 = await mkdtemp(join(tmpdir(), 'bp-别的项目-'))
  t.after(() => rm(别处, { recursive: true, force: true }))
  记原话(别处, 'N7', { 你说: '写实\n质感', 它说: '我把   武器做成了卡通风格，你看看这几张对比图怎么样', 节点名: '武器', 时间: '2026-11-26T05:00:00.000Z' })
  记原话(根, N2, { 你说: '好', 节点名: '美术', 时间: '2026-11-26T06:00:00.000Z' })
  const 本地 = 时 => { const d = new Date(时); const 两 = n => String(n).padStart(2, '0'); return `${两(d.getMonth() + 1)}-${两(d.getDate())} ${两(d.getHours())}:${两(d.getMinutes())}` }
  assert.deepEqual(全部原话().map(条 => 原话行(条)), [
    `- ${本地('2026-11-26T06:00:00.000Z')} · ${根.split('/').at(-1)} · N2「美术」｜你：「好」`,
    `- ${本地('2026-11-26T05:00:00.000Z')} · ${别处.split('/').at(-1)} · N7「武器」｜它：「我把 武器做成了卡通风格，你看看这几张对比图怎么样」｜你：「写实 质感」`,
  ])
  const 开 = 开场段(根, N1)
  assert.ok(!开.includes('写实') && !开.includes('你：「好」') && !开.includes('最近说过的话'), '开场不摆原话')
  assert.doesNotMatch(开, /\{[^{}\s]+\}/)
})

test('隔离：~/.blueprint/流水/ 节点只读得到、写不进', async t => {
  const { 根, 库, N1 } = await 项目(t)
  // 临时目录本来就许写；流水夹换到包旁边（真的 ~/.blueprint/流水/ 也不在临时目录里）。
  const 原 = process.env.BLUEPRINT_STREAM_DIR, 夹 = fileURLToPath(new URL('./.台试验/', import.meta.url))
  mkdirSync(夹, { recursive: true })
  process.env.BLUEPRINT_STREAM_DIR = join(mkdtempSync(join(夹, '流水-')), '流水')
  t.after(() => { rmSync(dirname(process.env.BLUEPRINT_STREAM_DIR), { recursive: true, force: true }); process.env.BLUEPRINT_STREAM_DIR = 原 })
  记原话(根, N1, { 你说: '别用红色' })
  const 范围 = 范围Of(库, 根, 节点Of(库, N1))
  assert.ok(许可(范围, 流水文件Of(根)), '读得到')
  assert.throws(() => 许可(范围, 流水文件Of(根), true), /WORKSPACE/, '写不进')
})

// ── dreaming（11-27 段二）：不调模型，问是假的 ──
const 原设置 = { ...梦设置 }
function 装梦(t, 回 = '【项目】（一）\n核心诉求：做塔防（11-26 · N1）\n【用户这个人】（二）\n加：他要「先能玩再好看」（11-26 · N1）', 改 = {}) {
  const 问过 = [], 喊过 = []
  Object.assign(梦设置, 改)
  设做梦的问(async (根, 系统, 文) => { 问过.push({ 根, 系统, 文 }); return typeof 回 === 'function' ? 回(问过.length) : 回 }, (说, e) => 喊过.push(说 + (e ? ` ${e.message}` : '')))
  t.after(async () => { await 等梦(); 停梦(); 设做梦的问(null); Object.assign(梦设置, 原设置) })
  return { 问过, 喊过 }
}

test('dreaming：没有问就不做；拼（这个项目两边、按时间从旧到新，后面附他这个人那页和他新说的话）；拆格子；写两份文件、开场摆出来；没有新的不再做', async t => {
  const { 根, N1, N2 } = await 项目(t)
  记原话(根, N1, { 你说: '做一个塔防', 节点名: '塔防', 时间: '2026-11-26T01:00:00.000Z' })
  assert.equal(await 做梦(根), null, '宿主没交问：不做')
  const { 问过 } = 装梦(t, undefined, { 静等: 1e12 })
  记原话(根, N2, { 你说: '别用红色', 它说: '炮塔我先用了红色', 节点名: '美术', 时间: '2026-11-26T02:00:00.000Z' })
  const 别处 = await mkdtemp(join(tmpdir(), 'bp-别的项目-'))
  t.after(() => rm(别处, { recursive: true, force: true }))
  记原话(别处, 'N9', { 你说: '要写实', 时间: '2026-11-25T00:00:00.000Z' })
  const 文 = 拼(根)
  assert.ok(文.indexOf('做一个塔防') < 文.indexOf('别用红色'), '从旧到新')
  assert.match(文, /N2「美术」\n它：炮塔我先用了红色\n他：别用红色/)
  assert.match(文, /# "他这个人"还没有那页/)
  assert.match(文, /# 他上次整理以后在所有项目里新说的话（3 句，来自 2 个项目：「[^」]+」2 句、「[^」]+」1 句）\n\n- .*你：「要写实」\n/, '附着他新说的话，写明各项目占多少句')
  assert.equal(文.split('# "他这个人"')[0].includes('要写实'), false, '别的项目的不进这个项目那段')
  assert.deepEqual(拆梦('```\n【项目】（下面写一）\n甲\n乙\n【用户这个人】（下面写二）\n丙\n```'), { 项目: '甲\n乙', 这个人: '丙' })
  assert.deepEqual(拆梦('【项目】……\n【用户这个人】……'), { 项目: '', 这个人: '' })
  const 两份 = await 做梦(根, '测试')
  assert.deepEqual(两份, { 项目: '核心诉求：做塔防（11-26 · N1）', 这个人: '加：他要「先能玩再好看」（11-26 · N1）' })
  assert.equal(问过.length, 1)
  assert.match(问过[0].系统, /项目「[^」]+」里各个节点的全部对话/)
  assert.match(问过[0].系统, /【项目】（下面写一）/)
  assert.doesNotMatch(问过[0].系统, /\{[^{}\s]+\}/)
  assert.equal(读项目记忆(根).文, '核心诉求：做塔防（11-26 · N1）')
  assert.ok(existsSync(项目记忆文件Of(根)) && 项目记忆文件Of(根).endsWith('/.blueprint/项目记忆.md'))
  assert.equal(读用户这个人().文, '- 他要「先能玩再好看」（11-26 · N1）')
  assert.ok(用户这个人文件().startsWith(流水夹路径()))
  const 页 = readFileSync(项目记忆文件Of(根), 'utf8')
  assert.match(页, /^---\nname: 项目记忆：[^\n]+\ndescription: 核心诉求：做塔防（11-26 · N1）\nmetadata: dreaming \S+，系统读原话流水整理的\n---\n\n核心诉求/, '普通记忆的页头（11-30 记 43）')
  assert.match(readFileSync(用户这个人文件(), 'utf8'), /^---\nname: 用户这个人\ndescription: 用户怎么判断、怎么跟他协作/)
  const 开 = 开场段(根, N1)
  assert.ok(开.includes('核心诉求：做塔防'), '开场：这个项目那页全文')
  assert.match(开, /这个项目到现在的样子，是系统读你们和用户的全部对话整理的（\d+ 月 \d+ 日 \d\d:\d\d）/)
  // 11-30 记 48：开场只留一句指向 .blueprint/系统.md；他这个人那页、原话在哪、快照都在那个文件里，不在开场里。
  assert.ok(!开.includes('他要「先能玩再好看」') && !开.includes(用户这个人文件()) && !开.includes(流水文件Of(根)) && !开.includes('git --git-dir'), '开场里没有那些路径')
  assert.match(开, /要退回旧版本、查用户的原话、参考别的项目，看 `\.blueprint\/系统\.md`/)
  const 系 = readFileSync(系统说明文件Of(根), 'utf8')
  assert.ok(系.includes(`- 用户这个人：用户怎么判断、怎么跟他协作（换个项目也成立的）（${用户这个人文件()}）`) && 系.includes(流水文件Of(根)) && 系.includes('git --git-dir'), '系统.md 里有目录、原话在哪、快照')
  assert.doesNotMatch(系, /\{[^{}\s]+\}/)
  assert.doesNotMatch(开, /\{[^{}\s]+\}/)
  assert.equal(欠的(根).新们.length, 0, '做完记到最后一句')
  assert.equal(await 做梦(根), null, '没有新的不做')
  assert.equal(问过.length, 1)
})

test('记忆目录（11-30 记 43）：他这个人那页、别的项目整理过的那页各一行（名字、第一行那句、在哪）；这个项目自己的不列', async t => {
  const { 根, N1 } = await 项目(t)
  const 别处 = await mkdtemp(join(tmpdir(), 'bp-别的项目-'))
  t.after(() => rm(别处, { recursive: true, force: true }))
  装梦(t, '【项目】（一）\n**风之旅人式探索 demo**，三幕可玩\n细节\n【用户这个人】（二）\n加：先讨论再动手', { 静等: 1e9 })
  记原话(别处, 'N0', { 你说: '做一个探索游戏', 时间: '2026-11-26T01:00:00.000Z' })
  await 做梦(别处)
  assert.equal(读项目记忆(别处).说, '风之旅人式探索 demo，三幕可玩', 'description 是第一行，去掉记号')
  记原话(根, N1, { 你说: '做塔防', 时间: '2026-11-27T01:00:00.000Z' })
  await 做梦(根)
  开场段(根, N1)
  const 开 = readFileSync(系统说明文件Of(根), 'utf8')
  assert.ok(开.includes(`- 项目「${别处.split('/').at(-1)}」：风之旅人式探索 demo，三幕可玩（${项目记忆文件Of(别处)}）`), '别的项目一行（在 系统.md 里）')
  assert.ok(开.includes('- 用户这个人：'), '他这个人一行')
  assert.ok(!开.includes(`项目「${根.split('/').at(-1)}」：`), '这个项目自己的不在目录里')
  assert.match(开, /别的项目那页说的是那个项目，不是这个项目的要求/)
})

test('dreaming 什么时候做：他又说够字数、他一阵子没说话，满足一个就做（节点话多不算，11-30）；两次之间隔不够就等；记原话以后自己查', async t => {
  const { 根, N1 } = await 项目(t)
  const { 问过 } = 装梦(t, '【项目】（一）\n甲\n【用户这个人】（二）\n乙', { 用户字: 10, 静等: 60_000, 间隔: 60_000 })
  const 现在 = Date.now()
  assert.equal(该做吗(根, 现在), null, '没有新的')
  记原话(根, N1, { 你说: '一二三', 时间: new Date(现在 - 1000).toISOString() })
  assert.equal(该做吗(根, 现在), null, '字数不够、也没闲下来')
  assert.match(该做吗(根, 现在 + 60_000).做, /分钟没再说话/, '一阵子没说话')
  记一轮(根, N1, { 它说: '字'.repeat(30_000), 时间: new Date(现在 - 800).toISOString() })
  assert.equal(该做吗(根, 现在), null, '节点说得再多也不算（2 万字那条撤了）')
  记原话(根, N1, { 你说: '四五六七八九十', 时间: new Date(现在 - 500).toISOString() })
  await 等梦()
  assert.equal(问过.length, 1, '他说够字数了：记原话以后自己查、做了')
  记原话(根, N1, { 你说: '这一句有十个字吧对吧', 时间: new Date(现在).toISOString() })
  await 等梦()
  assert.equal(问过.length, 1, '刚做过：隔不够不做')
  assert.ok(该做吗(根).等 > 0, '要等')
  assert.match(该做吗(根, Date.now() + 61_000).做, /又说了 10 字/, '隔够了：他又说够字数')
})

test('dreaming 没做成：问出错、没照格子回，都不写文件、不往前记，喊一声', async t => {
  const { 根, N1 } = await 项目(t)
  const { 喊过 } = 装梦(t, 次 => { if (次 === 1) throw new Error('模型忙'); return '随便说说' }, { 静等: 1e12 })
  记原话(根, N1, { 你说: '做一个塔防', 时间: '2026-11-26T01:00:00.000Z' })
  assert.equal(await 做梦(根), null)
  assert.equal(await 做梦(根), null)
  assert.equal(existsSync(项目记忆文件Of(根)), false)
  assert.equal(读用户这个人(), null)
  assert.equal(欠的(根).新们.length, 1, '没往前记')
  assert.equal(喊过.length, 2)
  assert.match(喊过[0], /没做成 模型忙/)
  assert.match(喊过[1], /没照格子回/)
})

test('做完一轮、建节点时写的：流水都记，建节点写的标出来；dreaming 送进去时分得清，做完那段不和他接着说的重复', async t => {
  const { 根, N1, N2 } = await 项目(t)
  assert.equal(记一轮(根, N1, { 它说: '  ' }), null, '没说话不记')
  记原话(根, N1, { 你说: '做一个水墨塔防', 节点名: '塔防', 类: '写给节点', 时间: '2026-11-26T01:00:00.000Z' })
  const 交 = 记一轮(根, N2, { 它说: '炮塔画好了，用的红色', 节点名: '美术', 时间: '2026-11-26T02:00:00.000Z' })
  assert.deepEqual({ 类: 交.类, 你说: 交.你说, 它说: 交.它说 }, { 类: '一轮', 你说: '', 它说: '炮塔画好了，用的红色' })
  记原话(根, N2, { 你说: '别用红色', 它说: '炮塔画好了，用的红色', 节点名: '美术', 时间: '2026-11-26T03:00:00.000Z' })
  assert.equal(全部原话().length, 3, '做完一轮那条也在流水里')
  assert.match(原话行(全部原话().find(条 => 条.类 === '写给节点')), /N1「塔防」｜你（建节点时写给它）：「做一个水墨塔防」/)
  const 文 = 拼(根)
  assert.match(文, /N1「塔防」\n他（建节点时写给它）：做一个水墨塔防/)
  assert.match(文, /N2「美术」\n它（做完一轮）：炮塔画好了，用的红色\n\n### .* · N2「美术」\n他：别用红色/, '他接着说的那句，"它"和刚做完那轮一样就不重复')
  assert.match(文, /# 项目「[^」]+」里的对话（3 条）/)
  assert.match(文, /# 他上次整理以后在所有项目里新说的话（2 句，/, '后面那段只有他说的')
})

test('dreaming 附的他新说的话只带最近的（11-30 记 36）：数整行，段头写明一共多少、带了多少；这个项目那段照旧', async t => {
  const { 根, N1 } = await 项目(t)
  装梦(t, undefined, { 静等: 1e9, 他话上限: 300 })
  const 别处 = await mkdtemp(join(tmpdir(), 'bp-老项目-'))
  t.after(() => rm(别处, { recursive: true, force: true }))
  for (let i = 0; i < 10; i++) 记原话(别处, 'N9', { 你说: `老项目第${i}句` + '话'.repeat(40), 时间: new Date(Date.parse('2026-11-01T00:00:00Z') + i * 1000).toISOString() })
  记原话(根, N1, { 你说: '这个项目最早的一句', 时间: '2026-11-02T00:00:00.000Z' })
  记原话(根, N1, { 你说: '这个项目最新的一句', 时间: '2026-11-30T00:00:00.000Z' })
  const 文 = 拼(根)
  const [本段, 他段] = 文.split('# 他上次整理以后')
  assert.ok(本段.includes('这个项目最早的一句') && 本段.includes('这个项目最新的一句'), '这个项目那段照旧全带')
  assert.match(他段, /一共 12 句，这里只带最近的 \d+ 句/)
  assert.ok(他段.includes('这个项目最新的一句') && 他段.includes('老项目第9句') && !他段.includes('老项目第0句'), '留新的、去老的')
  const 行们 = 他段.split('\n').filter(行 => 行.startsWith('- '))
  assert.ok(行们.reduce((和, 行) => 和 + [...行].length, 0) <= 300, '不超上限')
  assert.ok(他段.indexOf('老项目第9句') < 他段.indexOf('这个项目最新的一句'), '还是从旧到新')
})

test('dreaming 他这个人（11-30 记 41、45）：送现在那页和上次以后的新话；模型只回加、删，程序在页上改；没有新话不改；回空的算不用改；送过的新话算整理过了', async t => {
  const { 根, N1 } = await 项目(t)
  const 回们 = ['【项目】（一）\n甲\n【用户这个人】（二）\n加：他要先能玩（11-26 · N1）\n加：先讨论再动手', '【项目】（一）\n乙\n【用户这个人】（二）\n加：不该写', '【项目】（一）\n丙\n【用户这个人】（二）\n', '【项目】（一）\n丁\n【用户这个人】（二）\n删：他要先能玩（11-26 · N1）\n加：他要先能玩，画面要写实（11-28 · N1，替掉 11-26 那条）\n画面要写实（只回了一句，不是加删：不当整页）']
  const { 问过 } = 装梦(t, 次 => 回们[次 - 1], { 静等: 1e9 })
  记原话(根, N1, { 你说: '先能玩再好看', 时间: '2026-11-26T01:00:00.000Z' })
  await 做梦(根)
  assert.equal(读用户这个人().文, '- 他要先能玩（11-26 · N1）\n- 先讨论再动手')
  记一轮(根, N1, { 它说: '地图做好了', 时间: '2026-11-26T02:00:00.000Z' })
  await 做梦(根)
  assert.match(问过[1].文, /# "他这个人"现在那页\n\n- 他要先能玩（11-26 · N1）/, '送现在那页')
  assert.match(问过[1].文, /没有新说的话：二这次不写/)
  assert.equal(读用户这个人().文, '- 他要先能玩（11-26 · N1）\n- 先讨论再动手', '没有新话：回了也不写')
  记原话(根, N1, { 你说: '嗯', 时间: '2026-11-27T01:00:00.000Z' })
  await 做梦(根)
  assert.match(问过[2].文, /新说的话（1 句，[\s\S]*你：「嗯」/, '只送上次以后的新话')
  assert.doesNotMatch(问过[2].文.split('# 他上次整理以后')[1], /先能玩再好看/, '整理过的不再送')
  assert.equal(读用户这个人().文, '- 他要先能玩（11-26 · N1）\n- 先讨论再动手', '回空的：不用改')
  记原话(根, N1, { 你说: '画面要写实', 时间: '2026-11-28T01:00:00.000Z' })
  await 做梦(根)
  assert.doesNotMatch(问过[3].文.split('# 他上次整理以后')[1], /「嗯」/, '回空的那次也算整理过了')
  assert.equal(读用户这个人().文, '- 先讨论再动手\n- 他要先能玩，画面要写实（11-28 · N1，替掉 11-26 那条）', '删照抄的那条、加新的；没提到的留着；不是加删的那句不当整页')
  assert.equal(读项目记忆(根).文, '丁', '项目那页每次整份换')
})

test('dreaming：节点又做完够轮数也做；没说话、字数都不够时靠它', async t => {
  const { 根, N1 } = await 项目(t)
  const { 问过 } = 装梦(t, '【项目】（一）\n甲\n【用户这个人】（二）\n乙', { 轮: 3, 静等: 1e12 })
  const 现在 = Date.now()
  记一轮(根, N1, { 它说: '一', 时间: new Date(现在 - 3000).toISOString() })
  记一轮(根, N1, { 它说: '二', 时间: new Date(现在 - 2000).toISOString() })
  await 等梦()
  assert.equal(问过.length, 0, '两轮：还没到')
  assert.equal(欠的(根).轮, 2)
  记一轮(根, N1, { 它说: '三', 时间: new Date(现在 - 1000).toISOString() })
  await 等梦()
  assert.equal(问过.length, 1, '三轮：做了')
  assert.equal(欠的(根).轮, 0, '做完从头数')
})

test('dreaming 重开（11-30）：等着的记下来；宿主重新交进问以后接上，早该做的马上做；没等过的、文件夹没了的不碰', async t => {
  const { 根, N1 } = await 项目(t)
  const 旧 = await 项目(t)
  const 读态 = () => JSON.parse(readFileSync(join(流水夹路径(), '.梦.json'), 'utf8'))
  装梦(t, '【项目】（一）\n甲\n【用户这个人】（二）\n乙', { 静等: 1e12, 重开等: 1e12 })
  记原话(根, N1, { 你说: '做一个塔防', 时间: new Date(Date.now() - 5000).toISOString() })
  assert.equal(读态()[根].等, true, '有没做的：记下等着')
  const 没了 = join(tmpdir(), `bp-早删了-${Date.now()}`)
  const 态 = 读态(); 态[没了] = { 等: true }; writeFileSync(join(流水夹路径(), '.梦.json'), JSON.stringify(态))
  停梦(); 设做梦的问(null)                                    // 重开：定时器都没了
  记原话(旧.根, 旧.N1, { 你说: '很早以前说的', 时间: '2026-11-01T00:00:00.000Z' })  // 没交问时记的：没查过、没记等
  const { 问过 } = 装梦(t, '【项目】（一）\n甲\n【用户这个人】（二）\n乙', { 静等: 1000, 重开等: 20 })
  await new Promise(好 => setTimeout(好, 80)); await 等梦()
  assert.equal(问过.length, 1, '重开以后接上，做了一次')
  assert.equal(问过[0].根, 根)
  assert.equal(读态()[根].等, false, '做完没有新的：不等了')
  assert.equal(欠的(旧.根).新们.length, 1, '没等过的旧项目不碰')
})
