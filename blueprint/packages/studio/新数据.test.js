import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import * as info from '../defaults/src/index.js'
import * as 视图 from './src/名册视图.js'
import { 读节点信息, 节点信息HTTP } from './src/节点信息.js'
import { 树Of, 读名册 } from './src/新名册.js'
import { 节点动作, 平台HTTP, 版本视图, 加节点选项, 大师HTTP, 大师插槽视图, 大师插槽动作, 平台视图, 块现在的字 } from './src/平台入口.js'
import { 节点外部模型Of } from '../host/src/大师.js'
import { 初始化项目名称, 读项目名称, 保存手动项目名称, 同步项目名称 } from './src/借来的/项目名称.js'
import { 接上 as 接上宿主 } from '../host/src/启停.js'
import { 记对话, 读Codex对话 } from '../defaults/src/外部agent/Codex会话.js'
import { 外部Agent们 } from '../defaults/src/外部agent/目录.js'
import { 开场段 } from '../defaults/src/看得到.js'

/**
 * 一张小蓝图（11-22 自由蓝图）：两个根——「游戏」（普通）和「策划」（plan：类型专家、大师 plan）；游戏后面接一个 Codex「美术」、一个专家「建模」，
 * 美术后面再接一个「boss」。游戏、美术有会话（美术是外部节点，会话不算）。
 */
async function 小蓝图(t) {
  const 根 = await mkdtemp(join(tmpdir(), 'studio-new-'))
  t.after(() => { info.关信息库(根); return rm(根, { recursive: true, force: true }) })
  const 库 = info.开信息库(根, { 新建: true, 项目名: '塔防' })
  await 初始化项目名称(根, '塔防')
  const 游戏 = info.开节点(库, { 类型: '普通', 名字: '游戏', 描述: '做初版' })
  const 策划 = info.开节点(库, { 类型: '专家', 名字: '策划', 专家: 'plan' })
  const 美术 = info.开节点(库, { 类型: 'codex', 名字: '美术', 上一层: 游戏 })
  const 建模 = info.开节点(库, { 类型: '专家', 名字: '建模', 上一层: 游戏, 专家: '建模师' })
  const boss = info.开节点(库, { 类型: '普通', 名字: 'boss', 上一层: 美术 })
  info.记会话(库, 游戏, 's-游戏')
  return { 根, 库, 游戏, 策划, 美术, 建模, boss }
}

test('树（工单 2.5）：多根、每个节点带类型、描述、上一层、序、下一层们、状态、会话、大师、版本数、缩略', async t => {
  const { 根, 游戏, 策划, 美术, 建模, boss } = await 小蓝图(t)
  const 树 = 树Of(根, 节 => 节.编号 === 游戏)
  assert.deepEqual(树.根们, [游戏, 策划])
  assert.deepEqual(树.节点们[游戏], { 编号: 游戏, 类型: '普通', 名字: '游戏', 描述: '做初版', 上一层: null, 序: 0, 下一层们: [美术, 建模], 状态: '在做', 会话: 's-游戏', 大师: '', 版本数: 1, 当前版: 1, 缩略: '', 标记: false })
  assert.deepEqual([树.节点们[建模].类型, 树.节点们[建模].大师, 树.节点们[建模].上一层, 树.节点们[建模].序], ['专家', '建模师', 游戏, 1])
  assert.deepEqual([树.节点们[美术].下一层们, 树.节点们[boss].状态, 树.节点们[策划].类型, 树.节点们[策划].大师], [[boss], '没开始', '专家', 'plan'])
  assert.equal(Object.keys(树.节点们).length, 5)
  assert.equal(树Of(join(根, '不存在')), null)
})

test('零节点的项目：树是空的，名册是空的，不是 null', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'studio-empty-'))
  t.after(() => { info.关信息库(根); return rm(根, { recursive: true, force: true }) })
  info.开信息库(根, { 新建: true, 项目名: '空' })
  assert.deepEqual(树Of(根), { 根们: [], 节点们: {}, 方案们: [], 收件们: [], 模型: null, 总管: null })
  assert.deepEqual(await 读名册(根), { rows: [] })
})

test('名册：一个节点一行（对话页、项目分组起标题还在读）；项目会话给会话带上项目文件夹和节点编号，不再有 0 号和项目根会话', async t => {
  const { 根, 游戏, 美术 } = await 小蓝图(t)
  const m = await 读名册(根)
  assert.deepEqual(m.rows.map(r => [r.id, r.kind, r.parent, r.session]).slice(0, 2), [[游戏, '普通', null, 's-游戏'], [美术, 'codex', 游戏, '']])
  const 会话们 = await 视图.项目会话([{ id: 's-游戏', cwd: 根 }, { id: 's-别的', cwd: 根 }, { id: 's-外', cwd: join(根, '不存在') }])
  assert.deepEqual(会话们.map(r => [r.id, r.项目, r.项目名称, r.节点, r.projectRootSession]), [
    ['s-游戏', 根, '塔防', 游戏, undefined], ['s-别的', 根, '塔防', undefined, undefined], ['s-外', undefined, undefined, undefined, undefined],
  ])
  assert.equal(await 读名册(join(根, '不存在')), null)
})

test('节点信息：它是谁写类型（自定义节点写它那一类的名字）、接在谁后面、描述；它的文件；接在它后面的', async t => {
  const { 根, 游戏, 策划, 美术, 建模 } = await 小蓝图(t)
  await info.写节点文件(根, 游戏, '做一个塔防的初版，能玩一关')
  const 游 = await 读节点信息(根, 游戏, 节 => 节.编号 === 游戏)
  assert.deepEqual([游.name, 游.kind, 游.state, 游.parent], ['游戏', '普通', '在做', null])
  assert.deepEqual(游.segments.map(段 => 段.title), ['它是谁', '它的文件', '接在它后面的'])
  assert.match(游.segments[0].text, /普通节点，在最上面一排。\n描述：做初版/)
  assert.equal(游.segments[1].text, '做一个塔防的初版，能玩一关')
  assert.deepEqual(游.list.map(x => [x.id, x.status]), [[美术, '没开始'], [建模, '没开始']])
  const 策 = await 读节点信息(根, 策划)
  assert.deepEqual(策.segments.map(段 => 段.title), ['它是谁', '它的文件'])
  assert.match(策.segments[0].text, /，plan节点，/, '11-30 起写它那一类的名字，不说专家节点、大师')
  assert.equal((await 读节点信息(根, 美术)).parent.id, 游戏)
  await assert.rejects(读节点信息(根, 'N99'), /没有节点 N99/)
})

test('节点动作（工单 2.5）：加节点写节点的文件、不开工；改、挪（不能挪进自己后面）、删节点预览列出会一起删的、删节点连后面一起删', async t => {
  const { 根, 库, 游戏, 美术, boss } = await 小蓝图(t)
  const { 编号 } = await 节点动作(根, { 动作: '加节点', 上一层: 游戏, 类型: '普通', 名字: '昼夜', 描述: '昼夜系统', 关键信息: '白天造塔，晚上出怪' })
  assert.deepEqual([info.节点Of(库, 编号).上一层, info.节点Of(库, 编号).会话], [游戏, null], '建好不开工：没有会话')
  assert.equal(String(await info.节点文件(根, 编号)).trim(), '白天造塔，晚上出怪')
  await assert.rejects(节点动作(根, { 动作: '加节点', 类型: '专家', 名字: '没大师' }), /大师/)
  assert.deepEqual(await 节点动作(根, { 动作: '改节点', 编号, 名字: '昼夜循环' }), { 改了: ['名字'] })
  assert.deepEqual(await 节点动作(根, { 动作: '挪节点', 编号, 上一层: null }), { 挪了: true })
  assert.equal(info.节点Of(库, 编号).上一层, null, '上一层给 null 就成根')
  await assert.rejects(节点动作(根, { 动作: '挪节点', 编号: 游戏, 上一层: boss }), /后面/)
  assert.deepEqual(await 节点动作(根, { 动作: '删节点预览', 编号: 美术 }), { 编号们: [美术, boss], 名字们: ['美术', 'boss'] })
  const 删 = await 节点动作(根, { 动作: '删节点', 编号: 美术 })
  assert.deepEqual([...删.编号们].sort(), [美术, boss].sort())
  assert.equal(info.节点Of(库, boss), null)
  assert.equal(await 节点动作(根, { 动作: '装' }), undefined, '插槽页的动作不归这里')
})

test('回收站通过平台接口列出、恢复和永久删除节点及队员', async t => {
  const { 根, 库, 游戏, 美术, boss } = await 小蓝图(t)
  const 队员 = info.记队员(库, { 父: 游戏, 会话: 'recycled-worker', 名字: '队员' })
  const api = 平台HTTP((_, code, body) => ({ code, body }), { projectRootOf: async ({ 项目 }) => 项目 })
  const get = () => api({ method: 'GET', headers: {}, url: '/studio/api/platform?' + new URLSearchParams({ 项目: 根, 节点回收站: '1' }) }, {})
  const post = (动作, 编号) => {
    const req = Readable.from([JSON.stringify({ 项目: 根, 动作, 编号 })])
    req.method = 'POST'; req.headers = { 'content-type': 'application/json' }
    return api(req, {})
  }
  assert.equal((await post('删节点', 美术)).code, 200)
  assert.equal((await post('删节点', 队员)).code, 200)
  assert.deepEqual(new Set((await get()).body.value.map(项 => 项.编号)), new Set([美术, boss, 队员]))
  assert.deepEqual((await post('恢复节点', 美术)).body.value.编号们, [美术, boss])
  assert.deepEqual((await post('恢复节点', 队员)).body.value.编号们, [队员])
  assert.equal(info.节点Of(库, 美术).上一层, 游戏)
  assert.equal(info.队员们(库, 游戏).some(员 => 员.编号 === 队员), true)
  assert.deepEqual((await get()).body.value, [])
  assert.equal((await post('永久删除节点', 美术)).body.ok, false)
  assert.equal((await post('删节点', 美术)).code, 200)
  assert.equal((await post('删节点', 队员)).code, 200)
  assert.deepEqual((await post('永久删除节点', 美术)).body.value.编号们, [美术])
  assert.deepEqual((await post('永久删除节点', 队员)).body.value.编号们, [队员])
  assert.deepEqual((await get()).body.value.map(项 => 项.编号), [boss])
  assert.equal((await post('恢复节点', 美术)).body.ok, false)
  assert.equal((await post('恢复节点', 队员)).body.ok, false)
  assert.deepEqual((await post('恢复节点', boss)).body.value.编号们, [boss])
  assert.equal(info.节点Of(库, boss).上一层, null)
  assert.deepEqual((await get()).body.value, [])
})

test('加节点带 继承上下文（11-23）：接在节点后面才请宿主从上一层分叉；分不了照样建好、继承了是 false；根、外部节点、没勾都不请', async t => {
  const { 根, 游戏 } = await 小蓝图(t)
  const 请了 = []
  const 继承 = async (根0, 编号, 从) => { 请了.push([编号, 从]); return 从 === 游戏 ? 's-分叉' : null }
  const 甲 = await 节点动作(根, { 动作: '加节点', 上一层: 游戏, 类型: '普通', 名字: '甲', 继承上下文: true }, { 继承 })
  assert.deepEqual([甲.继承了, 请了.at(-1)], [true, [甲.编号, 游戏]])
  const 乙 = await 节点动作(根, { 动作: '加节点', 上一层: 甲.编号, 类型: '普通', 名字: '乙', 继承上下文: true }, { 继承 })
  assert.equal(乙.继承了, false, '分不了：节点照样建好')
  const 次数 = 请了.length
  assert.deepEqual(await 节点动作(根, { 动作: '加节点', 上一层: null, 类型: '普通', 名字: '根', 继承上下文: true }, { 继承 }), { 编号: 'N' + (Number(乙.编号.slice(1)) + 1) }, '根：不请')
  await 节点动作(根, { 动作: '加节点', 上一层: 游戏, 类型: 'codex', 名字: '外', 继承上下文: true }, { 继承 })
  await 节点动作(根, { 动作: '加节点', 上一层: 游戏, 类型: '普通', 名字: '没勾' }, { 继承 })
  assert.equal(请了.length, 次数, '根、外部节点、没勾：都不请')
  await 节点动作(根, { 动作: '加节点', 上一层: 游戏, 类型: '普通', 名字: '出错', 继承上下文: true }, { 继承: async () => { throw new Error('宿主还没起来') } })
    .then(回 => assert.equal(回.继承了, false, '宿主出错：节点照样建好'))
})

test('图纸能识别已手动改名的对话分支及旧分支，普通继承节点不算分支', async t => {
  const { 根, 库, 游戏 } = await 小蓝图(t)
  const 继承 = async () => 's-分叉'
  const 母 = { 动作: '加节点', 上一层: 游戏, 类型: '普通' }
  const { 编号: 新 } = await 节点动作(根, { ...母, 名字: '调查路线', 分支: true, 继承上下文: true }, { 继承 })
  const { 编号: 普通 } = await 节点动作(根, { ...母, 名字: '普通继承', 继承上下文: true }, { 继承 })
  const { 编号: 根节点 } = await 节点动作(根, { ...母, 上一层: null, 名字: '根节点', 分支: true, 继承上下文: true }, { 继承 })
  const { 编号: 未继承 } = await 节点动作(根, { ...母, 名字: '未继承', 分支: true }, { 继承 })
  const 旧们 = ['对话分支', 'Conversation branch', '游戏 · 分支'].map(名字 => info.开节点(库, { 名字, 上一层: 游戏 }))
  const 外置旧 = info.开节点(库, { 类型: 'codex', 名字: '已改过名的外部分支', 上一层: 游戏 })
  info.改外部(库, 外置旧, () => ({ 线程: 'old-fork', 分支: true }))
  for (const 编号 of [新, ...旧们]) info.改节点(库, 编号, { 名字: `改名后的 ${编号}` })
  info.改节点(库, 游戏, { 名字: '新的母节点名' })
  const 节点们 = 树Of(根).节点们
  for (const 编号 of [新, ...旧们, 外置旧]) assert.equal(节点们[编号].分支, true)
  for (const 编号 of [普通, 根节点, 未继承]) assert.equal(节点们[编号].分支, undefined)
})

test('外部对话分支按指定轮次保存独立会话和历史，母节点保持原样', async t => {
  const { 根, 库, 美术 } = await 小蓝图(t)
  for (const [类型, 母, 字段] of [['codex', 美术, '线程'], ['claude-code', info.开节点(库, { 类型: 'claude-code', 名字: '文本' }), '会话']]) {
    const 原会话 = `${类型}-母会话`
    info.改外部(库, 母, () => ({ [字段]: 原会话, state: 'done', model: 'later-model', effort: 'medium' }))
    await 记对话(根, 母, { 谁: '系统', 类: '结束', 状态: 'completed', at: '2026-12-13T12:00:00.000Z', 分叉锚: '第一轮', model: 'first-model', effort: 'high' })
    const HTTP = 平台HTTP((res, code, body) => Object.assign(res, { code, body }), { projectRootOf: async () => 根 })
    const res = {}
    await HTTP({ method: 'GET', headers: {}, url: '/studio/api/platform?' + new URLSearchParams({ 分支来源: 母 }) }, res)
    assert.deepEqual(res.body.value, { 可继承: true, 源会话: 原会话, 时间: Date.parse('2026-12-13T12:00:00.000Z'), 截至: '2026-12-13T12:00:00.000Z' })
    await 记对话(根, 母, { 谁: '系统', 类: '结束', 状态: 'completed', at: '2026-12-13T12:01:00.000Z', 分叉锚: '第二轮' })
    const { 编号: 子 } = await 节点动作(根, { 动作: '外部对话分支', 上一层: 母, ...res.body.value }, {
      外部分叉: { [类型]: async (_根, source, anchor) => {
        assert.equal(source.外部[字段], 原会话)
        assert.equal(anchor, '第一轮')
        return { 会话: `${类型}-子会话`, 锚点: new Map([['第一轮', '新第一轮']]) }
      } },
    })
    const 节 = info.节点Of(库, 子)
    assert.deepEqual([节.上一层, 节.类型, 节.外部[字段], 节.外部.state], [母, 类型, `${类型}-子会话`, undefined])
    assert.deepEqual([节.外部.model, 节.外部.effort, 节.外部.模型], ['first-model', 'high', undefined])
    assert.equal(info.事件们(库, { 种类: '开节点', 节点: 子 })[0].带.分支, true)
    assert.deepEqual((await 读Codex对话(根, 子)).map(条 => 条.分叉锚), ['新第一轮'])
    assert.deepEqual((await 读Codex对话(根, 母)).map(条 => 条.分叉锚), ['第一轮', '第二轮'])
    assert.equal(info.节点Of(库, 母).外部[字段], 原会话)
  }
})

const 对话事件 = [
  { type: 'user/message', data: { source: { kind: 'plugin' }, content: [{ type: 'text', text: '母节点专用设置' }] } },
  { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '把城门设在东面' }] } },
  { type: 'assistant/message', data: { message: { content: [{ type: 'text', text: '城门已定在东面' }, { type: 'reasoning', text: '内部思考' }] } } },
  { type: 'turn/end', seq: 3, time: 100, data: { reason: { kind: 'completed' } } },
  { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '下一轮还未完成' }] } },
]

test('对话分支选用自己的模型并继承原生会话，默认名按已建分支递增', async t => {
  const { 根, 库, 游戏, 美术 } = await 小蓝图(t)
  const 模型 = { provider: 'deepseek', model: 'branch-model', reasoningEffort: 'high' }
  const 新建 = { 动作: '新建对话分支', 上一层: 游戏, 类型: '普通', 模型 }
  const 依赖 = {
    读母会话: async () => 对话事件,
    继承: async (_根, 编号, 从, 截面) => {
      assert.equal(从, 游戏)
      assert.deepEqual(截面, { 截至: 3, 源会话: 's-游戏' })
      assert.deepEqual(info.节点模型(库, 编号), 模型)
      return `child-${编号}`
    },
  }
  const 母会话模型 = { provider: 'deepseek', model: 'parent-model', reasoningEffort: 'low' }
  const HTTP = 平台HTTP((res, code, body) => Object.assign(res, { code, body }), {
    projectRootOf: async () => 根,
    ctx: { get: 键 => 键 === 'sessionQuery' ? { observeSession: async () => ({
      events: [...对话事件, { type: 'model/selection', data: 母会话模型 }],
      [Symbol.dispose]() {},
    }) } : null },
  })
  const 预览 = {}
  await HTTP({ method: 'GET', headers: {}, url: '/studio/api/platform?' + new URLSearchParams({ 分支来源: 游戏 }) }, 预览)
  assert.equal(预览.code, 200, 预览.body.message)
  assert.deepEqual(预览.body.value.模型, 母会话模型)
  const 甲 = await 节点动作(根, { ...新建, 源会话: 's-游戏', 截至序号: 3 }, {
    ...依赖, 读母会话: async () => [...对话事件, { type: 'turn/end', seq: 5, data: { reason: { kind: 'completed' } } }],
  })
  assert.match(甲.编号, /^N\d+$/)
  assert.deepEqual([甲.名字, 甲.会话, 甲.继承了], ['游戏分支1', `child-${甲.编号}`, true])
  info.改节点(库, 甲.编号, { 名字: '手动改名' })
  assert.equal((await 节点动作(根, 新建, 依赖)).名字, '游戏分支2')
  assert.equal(info.节点模型(库, 游戏), null)
  const 数量 = info.节点们(库).length
  await assert.rejects(节点动作(根, 新建, { 读母会话: async () => [] }), /已完成对话/)
  assert.equal(info.节点们(库).length, 数量)

  const 母模型 = { model: 'parent-model', effort: 'high' }
  info.改外部(库, 美术, () => ({ 线程: 'parent', 模型: 母模型 }))
  await 记对话(根, 美术, { 谁: '系统', 类: '结束', 状态: 'completed', 分叉锚: '轮次' })
  const 外 = await 节点动作(根, { 动作: '新建对话分支', 上一层: 美术, 类型: 'codex', 外部模型: { model: 'child-model' } }, {
    外部分叉: { codex: async () => ({ 会话: 'child', 锚点: new Map() }) },
  })
  assert.deepEqual(info.节点Of(库, 外.编号).外部, { 线程: 'child', 分支: true, 模型: { model: 'child-model', effort: '' } })
  assert.deepEqual(info.节点Of(库, 美术).外部.模型, 母模型)
})

test('换 Agent 的对话分支带上已经完成的对话及继承的前文', async t => {
  const { 根, 库, 游戏 } = await 小蓝图(t)
  const 回们 = []
  let 已释放 = false, 已刷新 = false
  const http = 平台HTTP((_res, 码, 体) => 回们.push([码, 体]), {
    projectRootOf: async () => 根, onChange: 路径 => { 已刷新 = 路径 === 根 },
    外部状态: async () => ({ 开关: { pi: true }, 就绪: { pi: true } }),
    ctx: { get: 键 => 键 === 'sessionQuery' ? { observeSession: async 会话 => {
      assert.equal(会话, 's-游戏')
      return { events: 对话事件, [Symbol.dispose]() { 已释放 = true } }
    } } : null },
  })
  const req = Readable.from([JSON.stringify({ 项目: 根, 动作: '新建对话分支', 上一层: 游戏, 类型: 'pi', 外部模型: { model: 'test/selected-model' } })])
  req.method = 'POST'
  await http(req, {})
  const [[码, 回]] = 回们
  assert.equal(码, 200, 回.message)
  assert.equal(已释放 && 已刷新, true)
  const 甲 = 回.value
  assert.deepEqual([甲.名字, 甲.继承了], ['游戏分支1', true])
  assert.deepEqual(info.节点Of(库, 甲.编号).外部, { 模型: { model: 'test/selected-model', effort: '' } })
  const 给Pi = 开场段(根, 甲.编号)
  assert.match(给Pi, /把城门设在东面/)
  assert.match(给Pi, /城门已定在东面/)
  assert.doesNotMatch(给Pi, /母节点专用设置|内部思考|下一轮还未完成/)
  info.改外部(库, 甲.编号, 外 => ({ ...外, 会话: '独立的-Pi-会话', state: 'done' }))
  await 记对话(根, 甲.编号, { 谁: 'pi', 类: '话', 文: '东面加一道吊桥' })
  await 记对话(根, 甲.编号, { 谁: '系统', 类: '结束', 状态: 'completed' })
  await 记对话(根, 甲.编号, { 谁: '你', 类: '话', 文: '没有完成的城墙修改' })

  const 乙 = await 节点动作(根, { 动作: '新建对话分支', 上一层: 甲.编号, 类型: '普通' })
  assert.deepEqual([乙.名字, 乙.继承了], ['游戏分支1分支1', true])
  assert.equal(info.节点Of(库, 乙.编号).会话, null)
  assert.equal(info.节点模型(库, 乙.编号), null)
  const 给内置 = 开场段(根, 乙.编号)
  assert.match(给内置, /城门已定在东面[\s\S]+东面加一道吊桥/)
  assert.doesNotMatch(给内置, /没有完成的城墙修改/)
  assert.equal(info.节点Of(库, 甲.编号).外部.会话, '独立的-Pi-会话')
})

test('加节点选项带 下一个编号（11-23）：照内核的"编号到"算，删掉过最大号的不会少一；还没项目是 N0（11-26）', async t => {
  const { 根, 库 } = await 小蓝图(t)
  const 号们 = info.节点们(库).map(节 => Number(节.编号.slice(1)))
  const 最大 = Math.max(...号们)
  assert.equal(加节点选项(根).下一个编号, `N${最大 + 1}`)
  const { 编号 } = await 节点动作(根, { 动作: '加节点', 上一层: null, 类型: '普通', 名字: '临时' })
  await 节点动作(根, { 动作: '删节点', 编号 })
  assert.equal(加节点选项(根).下一个编号, `N${最大 + 2}`, '删掉的号不再用')
  const 再 = await 节点动作(根, { 动作: '加节点', 上一层: null, 类型: '普通', 名字: '再一个' })
  assert.equal(再.编号, `N${最大 + 2}`, '真建出来的就是显示的那个')
  assert.equal(加节点选项(null).下一个编号, 'N0')
})

test('外部 Agent 自定义节点保存岗位页、继承模型并限制高级插槽', async t => {
  const 夹 = await mkdtemp(join(tmpdir(), 'blueprint-agent-presets-'))
  const 原 = process.env.BLUEPRINT_MASTERS_DIR
  process.env.BLUEPRINT_MASTERS_DIR = 夹
  t.after(() => {
    if (原 === undefined) delete process.env.BLUEPRINT_MASTERS_DIR; else process.env.BLUEPRINT_MASTERS_DIR = 原
    return rm(夹, { recursive: true, force: true })
  })
  const 回们 = []
  const http = 大师HTTP((_res, 码, 体) => 回们.push({ 码, 体 }))
  const 名 = 'PPT 制作'
  const 外模 = { model: 'gpt-5', effort: 'high' }
  const 存 = async (Agent, 原名) => {
    const req = Readable.from([JSON.stringify({ 动作: '存', 名, 原名, Agent, 一句: '做演示文稿', 岗位页: '先列出幻灯片大纲。',
      ...(原名 ? {} : { 外部模型们: { codex: 外模 } }) })])
    req.method = 'POST'
    await http(req, {})
    assert.equal(回们.at(-1).码, 200)
  }
  await 存('codex')
  assert.throws(() => 大师插槽视图(名), /仅适用于 DeepSeek Harness/)
  await assert.rejects(大师插槽动作({ 大师: 名, 动作: '新条' }), /仅适用于 DeepSeek Harness/)
  const { 根, 库 } = await 小蓝图(t)
  const { 编号 } = await 节点动作(根, { 动作: '加节点', 类型: 'codex', 名字: 名, 大师: 名 })
  const 节 = info.节点Of(库, 编号)
  assert.equal(节.专家, 名)
  assert.deepEqual(节点外部模型Of(节), 外模)
  assert.match(开场段(根, 编号), /岗位页[\s\S]+先列出幻灯片大纲/)
  assert.equal(加节点选项(根).大师们.find(大 => 大.名 === 名).Agent, 'codex')
  await 存('dsh', 名)
  assert.equal(大师插槽视图(名).大师, 名)
  assert.equal(info.节点Of(库, 编号).类型, 'codex')
  await 存('codex', 名)
  assert.deepEqual(回们.at(-1).体.value.大师.外部模型们.codex, 外模)
})

test('专家那一层的插槽（11-23；11-24 逐层查找）：?大师= 读、{大师} 写；用户那层只放改过的块、下面是自带卡带的（只读）；项目里这位专家的节点收到，插槽页看得到来自哪', async t => {
  const 夹 = await mkdtemp(join(tmpdir(), 'bp-masters-'))
  const 原 = process.env.BLUEPRINT_MASTERS_DIR
  process.env.BLUEPRINT_MASTERS_DIR = 夹
  t.after(() => { if (原 === undefined) delete process.env.BLUEPRINT_MASTERS_DIR; else process.env.BLUEPRINT_MASTERS_DIR = 原; return rm(夹, { recursive: true, force: true }) })
  const 空 = 大师插槽视图('plan')
  // 12-02 随包的 plan 换成用户现在用的那份：轮前只剩 vision、divide（ground 标了不要，dialogue 没了）。
  const 自带 = ['builtin-master:plan/轮前/10-vision', 'builtin-master:plan/轮前/30-divide']
  assert.deepEqual([空.大师, 空.节点们.length, 空.节点们[0].编号], ['plan', 1, 'master:plan'])
  assert.deepEqual(空.节点们[0].线, ['builtin', 'everywhere', 'builtin-kind:专家', 'everywhere-kind:专家', 'builtin-master:plan', 'master:plan'])
  const 专家的 = 们 => 们.map(项 => 项.plugin).filter(号 => /^(builtin-)?master:/.test(号))
  assert.deepEqual(专家的(空.节点们[0].插件们), 自带, '读自带卡带的那几页')
  assert.ok(空.节点们[0].插件们.some(项 => 项.plugin.startsWith('builtin/')), '所有节点那几层也在（11-24 逐层查找）')
  assert.ok(空.目录.some(行 => String(行.名 ?? 行.plugin ?? '').length), '目录里有架子')
  const 写 = await 大师插槽动作({ 大师: 'plan', 动作: '新条', 标题: '先问预算', 时刻: 'start', 文字: '开工前先问清预算' })
  const 号 = 写.结果.插件
  assert.ok(号.startsWith('master:plan/节点前/'), 号)
  assert.deepEqual(专家的(写.节点们[0].插件们).sort(), [号, ...自带].sort(), '新写一条：自带的几页照旧读自带的，不拷')
  assert.ok(!existsSync(join(夹, 'plan', '框架', '轮前')), '用户那层没有拷自带的')
  const 改页 = await 大师插槽动作({ 大师: 'plan', 动作: '改条', 插件: 自带[0], 标题: 'Vision（改）' })
  assert.equal(改页.结果.插件, 'master:plan/轮前/10-vision', '改自带的一页：拷到用户那层再改')
  assert.equal(改页.节点们[0].插件们.find(项 => 项.plugin === 改页.结果.插件).盖范围, 'builtin-master:plan')
  const 改 = await 大师插槽动作({ 大师: 'plan', 动作: '改条', 插件: 号, 标题: '先问预算和时间' })
  assert.equal(改.结果.插件, 号)
  const { 根, 库 } = await 小蓝图(t)
  const plan节点 = info.开节点(库, { 类型: '专家', 专家: 'plan', 名字: '策划' })
  const 视图 = await 平台视图(根)
  const 它 = 视图.节点们.find(节 => 节.编号 === plan节点)
  assert.ok(它.插件们.some(项 => 项.plugin === 号 && 项.来自 === '专家 plan' && 项.范围 === 'master:plan'), '项目插槽页里 plan 节点收到、看得到来自专家 plan')
  assert.deepEqual(它.线, ['builtin', 'everywhere', 'project', 'builtin-kind:专家', 'everywhere-kind:专家', 'kind:专家', 'builtin-master:plan', 'master:plan', `node:${plan节点}`], '项目插槽页给每个节点带上它的线')
  await assert.rejects(大师插槽动作({ 大师: 'plan', 动作: '卸', 插件: 'project/节点前/x' }), /不是这位专家那一层/)
  await assert.rejects(大师插槽动作({ 大师: '没有这位', 动作: '卸', 插件: 号 }), /没有这位专家/)
  const 卸 = await 大师插槽动作({ 大师: 'plan', 动作: '卸', 插件: 号 })
  assert.ok(!卸.节点们[0].插件们.some(项 => 项.plugin === 号))
  const 不要 = await 大师插槽动作({ 大师: 'plan', 动作: '卸', 插件: 自带[1] })
  assert.ok(!不要.节点们[0].插件们.some(项 => 项.plugin === 自带[1]) && 不要.节点们[0].不要们.some(项 => 项.plugin === 自带[1]), '删自带的一页＝用户那层说不要')
  const 回们 = []
  const http = 平台HTTP((res, 码, 体) => 回们.push([码, 体]), { projectRootOf: async () => null })
  await http({ method: 'GET', url: '/studio/api/platform?大师=plan' }, {})
  assert.equal(回们[0][1].value.大师, 'plan', 'GET ?大师= 不用项目')
})

test('插槽页看得到开场和插进来的话（11-24「所有 prompt 类的都必须出现在这个界面」）；dsh 自带那块没会话时照实说', async t => {
  const { 根, 库 } = await 小蓝图(t)
  const 号 = info.开节点(库, { 类型: '普通', 名字: '美术' })
  const 开场 = await 块现在的字({}, 根, 号, '@open')
  assert.match(开场, /美术/)
  assert.match(开场, /第一次开工/)
  const 事件 = await 块现在的字({}, 根, 号, '@events')
  for (const 何时 of ['图上的结构变了', '收件箱']) assert.ok(事件.includes(何时), 何时)
  assert.ok(!/【/.test(事件), '只放段的正文，不带段名记号')
  assert.match(await 块现在的字({}, 根, 号, '@dsh'), /还没开工/)
})

test('插槽的 dsh 预览从服务读取活跃会话，并区分未加载与尚未开工', async t => {
  const { 根, 游戏 } = await 小蓝图(t)
  let 活跃 = true
  const agent = {
    loopCtx: { get: key => key === 'systemPrompt' ? { assemble({ agent: 本次, scope }) {
      assert.equal(本次, agent)
      assert.equal(scope, agent)
      return { sections: [{ text: '测试系统提示' }], contexts: [], tools: [{ name: 'example', description: '测试工具' }], variables: {} }
    } } : null },
  }
  const ctx = {
    get root() { throw new Error('cannot get property "root" without inject') },
    get: key => key === 'agents' ? { get: id => 活跃 && id === 's-游戏' ? agent : undefined } : undefined,
  }
  const 回们 = []
  const http = 平台HTTP((res, 码, 体) => 回们.push([码, 体]), { ctx, projectRootOf: async () => 根 })
  const 读 = () => http({ method: 'GET', url: '/studio/api/platform?' + new URLSearchParams({ 看: 游戏, 块: '@dsh' }) }, {})
  await 读()
  assert.equal(回们[0][0], 200)
  assert.match(回们[0][1].value.文, /测试系统提示/)
  assert.match(回们[0][1].value.文, /测试工具/)
  活跃 = false
  await 读()
  assert.equal(回们[1][0], 200)
  assert.match(回们[1][1].value.文, /会话当前未加载/)
})

test('插槽页「存到所有项目」走接口（11-24 逐层查找）：改自带的一块、到 everywhere，只写用户那层一份；另一个没改过的项目马上看到，本项目那层没有', async t => {
  const 夹 = await mkdtemp(join(tmpdir(), 'bp-presets-'))
  const 原 = process.env.BLUEPRINT_PRESETS_DIR
  process.env.BLUEPRINT_PRESETS_DIR = 夹
  t.after(() => { if (原 === undefined) delete process.env.BLUEPRINT_PRESETS_DIR; else process.env.BLUEPRINT_PRESETS_DIR = 原; return rm(夹, { recursive: true, force: true }) })
  const 甲 = await 小蓝图(t), 乙 = await 小蓝图(t)
  const 回们 = [], 改过 = []
  const http = 平台HTTP((res, 码, 体) => 回们.push([码, 体]), { projectRootOf: async ({ 项目 }) => 项目, onChange: 根 => 改过.push(根), 项目根们: async () => [甲.根, 乙.根] })
  const 体 = { 项目: 甲.根, 动作: '改条', 编号: 甲.游戏, 插件: 'builtin/节点前/20-system-guide', 到: 'everywhere', 字们: { '结构.md': '到处都用这一版' } }
  const req = { method: 'POST', url: '/studio/api/platform', async *[Symbol.asyncIterator]() { yield Buffer.from(JSON.stringify(体)) } }
  await http(req, {})
  assert.equal(回们[0][0], 200, JSON.stringify(回们[0][1]))
  assert.equal(回们[0][1].value.结果.插件, 'everywhere/节点前/20-system-guide')
  assert.equal(readFileSync(join(夹, 'default', '框架', '所有节点', '节点前', '20-system-guide', '结构.md'), 'utf8').trim(), '到处都用这一版', '用户那层的 default 预设')
  assert.ok(!existsSync(join(甲.根, '系统文档', '框架', '所有节点', '节点前', '20-system-guide')), '本项目那层没有')
  const 乙的 = (await 平台视图(乙.根)).节点们.find(节 => 节.编号 === 乙.游戏).插件们.find(项 => 项.plugin.endsWith('/20-system-guide'))
  assert.equal(乙的.范围, 'everywhere', '没改过的项目马上看到')
  assert.ok(改过.includes(乙.根), '别的项目也推图纸')
})

test('专家页改「系统说明」能存到所有项目（11-24 用户：「我改的是系统说明文件，为什么他只让我保存在 spark？」）：到 everywhere 写用户那层，专家那层不留一份；到不在线上的照旧存专家那层', async t => {
  const 预 = await mkdtemp(join(tmpdir(), 'bp-presets-')), 大 = await mkdtemp(join(tmpdir(), 'bp-masters-'))
  const 原 = [process.env.BLUEPRINT_PRESETS_DIR, process.env.BLUEPRINT_MASTERS_DIR]
  process.env.BLUEPRINT_PRESETS_DIR = 预; process.env.BLUEPRINT_MASTERS_DIR = 大
  t.after(() => { [['BLUEPRINT_PRESETS_DIR', 原[0]], ['BLUEPRINT_MASTERS_DIR', 原[1]]].forEach(([k, v]) => v === undefined ? delete process.env[k] : process.env[k] = v)
    return Promise.all([rm(预, { recursive: true, force: true }), rm(大, { recursive: true, force: true })]) })
  const 回 = await 大师插槽动作({ 大师: 'plan', 动作: '改条', 插件: 'builtin/节点前/20-system-guide', 到: 'everywhere', 字们: { '结构.md': '所有节点都用这一版' } })
  assert.equal(回.结果.插件, 'everywhere/节点前/20-system-guide')
  assert.equal(readFileSync(join(预, 'default', '框架', '所有节点', '节点前', '20-system-guide', '结构.md'), 'utf8').trim(), '所有节点都用这一版')
  assert.ok(!existsSync(join(大, 'plan', '框架', '节点前', '20-system-guide')), '专家那层不留一份')
  const 歪 = await 大师插槽动作({ 大师: 'plan', 动作: '改条', 插件: 'builtin/轮中/10-talk-reminder', 到: 'project', 标题: '提醒（改）' })
  assert.equal(歪.结果.插件, 'master:plan/轮中/10-talk-reminder', '不在这条线上的层不认，存这位专家那层')
  // 走接口存：开着的项目都推一下图纸（11-24 用户：「存到所有项目后开着的项目也要刷新」）。
  const 甲 = await 小蓝图(t), 乙 = await 小蓝图(t), 回们 = [], 改过 = []
  const http = 平台HTTP((res, 码, 体) => 回们.push([码, 体]), { projectRootOf: async ({ 项目 }) => 项目, onChange: 根 => 改过.push(根), 项目根们: async () => [甲.根, 乙.根] })
  const 体 = { 大师: 'plan', 动作: '改条', 插件: 'everywhere/节点前/20-system-guide', 到: 'everywhere', 字们: { '结构.md': '再改一版' } }
  await http({ method: 'POST', url: '/studio/api/platform', async *[Symbol.asyncIterator]() { yield Buffer.from(JSON.stringify(体)) } }, {})
  assert.equal(回们[0][0], 200, JSON.stringify(回们[0][1]))
  assert.deepEqual(改过.sort(), [甲.根, 乙.根].sort(), '两个项目都推了')
  // 每块只有一份（11-24 用户：「改吧，就一个保存键，没有那么多」）：删掉作用在它住的那一份——所有项目那层的删了，所有节点都不再收到（自带那份还在，留不要记号）。
  await 大师插槽动作({ 大师: 'plan', 动作: '拿走', 插件: 'everywhere/节点前/20-system-guide', 层: 'everywhere' })
  assert.ok(!(await 平台视图(乙.根)).节点们.find(节 => 节.编号 === 乙.游戏).插件们.some(项 => 项.plugin.endsWith('/20-system-guide')), '乙也不收到了')
  await 大师插槽动作({ 大师: 'plan', 动作: '放回', 插件: 'builtin/节点前/20-system-guide', 层: 'everywhere' })
  assert.ok((await 平台视图(乙.根)).节点们.find(节 => 节.编号 === 乙.游戏).插件们.some(项 => 项.plugin === 'builtin/节点前/20-system-guide'), '放回来是自带那份')
})

test('分工方案（段二 2.4）：树带待定的方案们；改方案整份换掉；确认方案真的建节点、不开工、回新节点们；撤方案以后树里没有它', async t => {
  const { 根, 库, 游戏 } = await 小蓝图(t)
  assert.deepEqual(树Of(根).方案们, [])
  const 号 = info.提方案(库, 游戏, [{ 键: '地图', 名字: '地图', 类型: '普通', 描述: '关卡地图' }, { 键: '怪', 名字: '怪物', 类型: 'codex', 描述: '画怪', 接在: '地图' }])
  const 方 = 树Of(根).方案们
  assert.deepEqual(方.map(x => [x.号, x.提的, x.节点们.map(n => n.键)]), [[号, 游戏, ['地图', '怪']]])
  assert.ok(方[0].时间)
  assert.deepEqual(await 节点动作(根, { 动作: '改方案', 号, 节点们: [{ 键: '地图', 名字: '大地图', 类型: '普通', 描述: '关卡地图' }] }), { 改了: true })
  assert.deepEqual(树Of(根).方案们[0].节点们.map(n => n.名字), ['大地图'])
  await assert.rejects(节点动作(根, { 动作: '改方案', 号, 节点们: '不是一列' }), /一列/)
  const { 新节点们 } = await 节点动作(根, { 动作: '确认方案', 号 })
  assert.deepEqual(新节点们.map(n => [n.键, n.名字]), [['地图', '大地图']])
  const 新 = info.节点Of(库, 新节点们[0].编号)
  assert.deepEqual([新.上一层, 新.会话], [游戏, null], '接在提的那个节点后面，不开工')
  assert.deepEqual(树Of(根).方案们, [], '确认了就不是待定的')
  const 号2 = info.提方案(库, 游戏, [{ 键: '音效', 名字: '音效', 类型: '普通', 描述: '' }])
  assert.deepEqual(await 节点动作(根, { 动作: '撤方案', 号: 号2 }), { ok: true })
  assert.deepEqual(树Of(根).方案们, [])
  await assert.rejects(节点动作(根, { 动作: '确认方案' }), /哪份方案/)
})

test('收件箱（段二 2.6）：树带待你的收件们；回收件以后它就不在了；没写话、没写号回错', async t => {
  const { 根, 库, 游戏, 建模 } = await 小蓝图(t)
  assert.deepEqual(树Of(根).收件们, [])
  const 问 = info.放收件(库, 游戏, '答', '塔要几种？')
  info.放收件(库, 建模, '看', '炮塔模型做好了')
  const 件们 = 树Of(根).收件们
  assert.deepEqual(件们.map(件 => [件.号, 件.节点, 件.类, 件.内容]), [[问, 游戏, '答', '塔要几种？'], [件们[1].号, 建模, '看', '炮塔模型做好了']])
  assert.ok(件们[0].时间)
  await assert.rejects(节点动作(根, { 动作: '回收件', 号: 问, 话: '  ' }), /回什么/)
  await assert.rejects(节点动作(根, { 动作: '回收件', 话: '三种' }), /哪一件/)
  assert.deepEqual(await 节点动作(根, { 动作: '回收件', 号: 问, 话: '三种' }), { ok: true })
  assert.deepEqual(树Of(根).收件们.map(件 => 件.节点), [建模])
})

test('关闭收件提醒解除节点等待，但不唤醒节点，旧请求重试不影响新问题', async t => {
  const { 根, 库, 游戏, 建模 } = await 小蓝图(t)
  const 唤醒 = [], 推送 = []
  t.after(接上宿主({ 会话: {
    活着的: () => null, 拿: async id => ({ agent: { id } }), 唤醒: (...参数) => 唤醒.push(参数),
  } }, {}))
  const 问 = info.放收件(库, 游戏, '答', '塔要几种？')
  const 别的提醒 = info.放收件(库, 建模, '定', '看一下模型')
  const 方案 = info.提方案(库, 游戏, [{ 键: '地图', 名字: '地图' }])
  const HTTP = 平台HTTP((res, code, body) => Object.assign(res, { code, body }), { projectRootOf: async () => 根, onChange: 根 => 推送.push(根) })
  const 关 = async () => {
    const req = Object.assign(Readable.from([Buffer.from(JSON.stringify({ 动作: '关闭收件提醒', 号们: [问, 方案] }))]), { method: 'POST', headers: {} })
    const res = {}
    await HTTP(req, res)
    assert.equal(res.code, 200)
    assert.equal(res.body.ok, true)
    await info.排完(根, 游戏)
  }
  assert.equal(树Of(根).节点们[游戏].等你什么, '回答')
  await 关()
  assert.deepEqual(唤醒, [])
  assert.deepEqual(推送, [根])
  assert.equal(info.收件Of(库, 问).回的话, null)
  info.关信息库(根)
  const 重开 = info.开信息库(根)
  const 树 = 树Of(根)
  assert.equal(树.节点们[游戏].状态, '交了')
  assert.equal(树.节点们[游戏].等你什么, undefined)
  assert.deepEqual(树.收件们.map(件 => 件.号), [别的提醒])
  assert.equal(树.方案们[0].提醒已关闭, true)
  assert.equal(info.方案Of(重开, 方案).状态, '待定')
  const 新问 = info.放收件(重开, 游戏, '答', '炮塔要不要升级？')
  await 关()
  assert.equal(树Of(根).节点们[游戏].等你什么, '回答')
  assert.deepEqual(树Of(根).收件们.map(件 => 件.号), [别的提醒, 新问])
  assert.deepEqual(唤醒, [])
})

test('旧项目里尚未开启的外部节点会话可以切回已保存的版本', async t => {
  const { 根, 库 } = await 小蓝图(t)
  for (const 类型 of ['codex', 'claude-code']) {
    const 编号 = info.开节点(库, { 类型, 名字: `${类型} 版本状态回归` })
    const 会话键 = 类型 === 'codex' ? '线程' : '会话'
    const 当前 = () => 树Of(根).节点们[编号]
    info.改外部(库, 编号, () => ({ 模型: { model: 'test-model' }, [会话键]: `${类型}-旧版`, state: 'done', attempt: 1 }))
    info.标记(库, 编号, true)
    assert.equal(当前().状态, '交了')
    info.改外部(库, 编号, () => ({ 模型: { model: 'test-model' } }))
    info.记事件(库, { 种类: '重置', 节点: 编号, 带: { 旧会话: `${类型}-旧版` } })
    assert.equal(当前().状态, '没开始')
    assert.equal(当前().当前版, 2)
    await 节点动作(根, { 动作: '切版本', 编号, 第几版: 1 })
    assert.equal(当前().当前版, 1)
    assert.equal(当前().状态, '交了', `${类型} 的旧版本跑过，不能因重置历史误判成没开始`)
    assert.equal(当前().标记, true, '用户的小旗标记独立于运行状态')
  }
})

test('节点标记按黄、红、无循环，红色持久化；切版保留标记，连续点击不漏档', async t => {
  const { 根, 库, 游戏, 美术 } = await 小蓝图(t)
  for (const 编号 of [游戏, 美术]) {
    const 当前 = () => 树Of(根).节点们[编号]
    const 原状态 = 当前().状态, 事件数 = info.事件们(库).length
    await 节点动作(根, { 动作: '标记', 编号, 循环: true })
    assert.equal(当前().标记, true)
    assert.equal(当前().标记色, undefined, '旧的黄色标记继续兼容')
    await 节点动作(根, { 动作: '标记', 编号, 循环: true })
    assert.equal(当前().标记色, 'red')
    assert.equal(当前().状态, 原状态, '颜色不改变运行状态')
    assert.equal(info.事件们(库).length, 事件数, '标记不产生工作事件')
    await 节点动作(根, { 动作: '标记', 编号, 循环: true })
    assert.equal(当前().标记, false)
    assert.equal(当前().标记色, undefined)
    await Promise.all(Array.from({ length: 5 }, () => 节点动作(根, { 动作: '标记', 编号, 循环: true })))
    assert.equal(当前().标记色, 'red', '五次点击后是红色，不依赖前端重画')
  }
  info.关信息库(根)
  const 再开 = info.开信息库(根)
  for (const 编号 of [游戏, 美术]) {
    assert.equal(info.节点Of(再开, 编号).标记色, 'red')
    assert.equal(树Of(根).节点们[编号].标记色, 'red')
  }
  info.切版本(再开, 游戏, 1)
  assert.equal(树Of(根).节点们[游戏].标记色, 'red')
  await 节点动作(根, { 动作: '标记', 编号: 游戏, 开: false })
  assert.equal(树Of(根).节点们[游戏].标记, false, '旧的显式取消接口保持可用')
})

test('十个版本停在 V7，关闭项目库再打开仍是 V7；仍能切回 V1', async t => {
  const { 根, 库 } = await 小蓝图(t)
  const 编号们 = []
  for (const 类型 of ['普通', 'codex', 'claude-code']) {
    const 编号 = info.开节点(库, { 类型, 名字: `${类型} 十版选择保留` })
    编号们.push(编号)
    for (let 版 = 1; 版 <= 10; 版++) {
      if (类型 === '普通') info.记会话(库, 编号, `${类型}-版本-${版}`)
      else info.改外部(库, 编号, () => ({ [类型 === 'codex' ? '线程' : '会话']: `${类型}-版本-${版}`, state: 'done' }))
    }
    info.切版本(库, 编号, 7)
  }
  info.关信息库(根)
  const 树 = 树Of(根)
  for (const 编号 of 编号们) {
    assert.equal(树.节点们[编号].版本数, 10)
    assert.equal(树.节点们[编号].当前版, 7)
    info.切版本(info.开信息库(根), 编号, 1)
    assert.equal(树Of(根).节点们[编号].当前版, 1)
  }
})

test('加节点要的（大师、外部 agent）没项目也照常回：主页空白蓝图时 项目 是空字符串；外部 agent 照本机默认', async () => {
  const 回们 = []
  const json = (_res, code, body) => 回们.push([code, body])
  const 认不出 = async () => { throw new Error('没说看哪个项目') }
  const http = 平台HTTP(json, { projectRootOf: 认不出, 外部状态: async () => ({ 开关: { dsh: true, codex: true, claudeCode: true }, 就绪: { codex: true, claudeCode: false } }) })
  await http({ method: 'GET', url: '/studio/api/platform?项目=&加节点=1' }, {})
  const [code, body] = 回们[0]
  assert.equal(code, 200)
  assert.deepEqual([body.ok, body.value.外部们, body.value.dsh], [true, [{ 键: 'codex', 名字: 'Codex' }], true])
  assert.ok(body.value.大师们.some(大 => 大.名 === 'plan' && 大.系统), '系统自带的 plan 在里面')
  assert.ok(!body.value.大师们.some(大 => 大.名 === '总管'), '总管那张卡撤了（11-23 晚撤了 superagent）')
  assert.ok(!('能开总管' in body.value) && !('总管名' in body.value), '加节点选项不再有总管')
  await http({ method: 'GET', url: '/studio/api/platform?项目=' }, {})
  assert.equal(回们[1][1].ok, false, '别的读法没项目照旧回错')
})

test('状态（段二 2.7）：没开始／在做／等你／停了／交了；没有"等节点"', async t => {
  const { 根, 库, 游戏, 策划, 美术, 建模, boss } = await 小蓝图(t)
  const 状态 = (在跑 = () => false) => Object.fromEntries(Object.values(树Of(根, 在跑).节点们).map(节 => [节.编号, 节.状态]))
  assert.deepEqual(状态(), { [游戏]: '交了', [策划]: '没开始', [美术]: '没开始', [建模]: '没开始', [boss]: '没开始' }, '游戏有会话、没在跑、没别的：交了；其余没跑过')
  assert.equal(状态(节 => 节.编号 === 美术)[美术], '在做', '外部节点看它的进程')
  info.记会话(库, 建模, 's-建模')
  info.记事件(库, { 谁: info.你, 种类: '开始', 节点: 建模 })
  info.记事件(库, { 谁: info.你, 种类: '暂停', 节点: 建模 })
  assert.equal(状态()[建模], '停了', '最后一次是暂停')
  info.记事件(库, { 谁: info.你, 种类: '开始', 节点: 建模 })
  assert.equal(状态()[建模], '交了', '又开始过、自己停下')
  const 件 = info.放收件(库, 游戏, '答', '塔要几种？')
  assert.equal(状态()[游戏], '等你', '收件箱里有它的一件')
  assert.equal(状态(节 => 节.编号 === 游戏)[游戏], '在做', '在跑压过等你')
  info.回收件(库, 件, '三种')
  assert.equal(状态()[游戏], '交了')
  info.提方案(库, 游戏, [{ 键: '地图', 名字: '地图', 类型: '普通', 描述: '' }])
  assert.equal(状态()[游戏], '等你', '它提的方案还待定')
  assert.equal(状态()[策划], '没开始')
})

test('状态（11-23 真跑）：会话开了、一轮都没开过（点卡进对话先开好会话）算没开始，不写交了；读不到会话就照旧', async t => {
  const { 根, 游戏 } = await 小蓝图(t)
  const 状态 = 跑过 => 树Of(根, () => false, 跑过).节点们[游戏].状态
  assert.equal(状态(() => false), '没开始', '有会话、没开过一轮、也没点过开始')
  assert.equal(状态(() => true), '交了', '跑过一轮')
  assert.equal(状态(undefined), '交了', '不给就当跑过')
})

test('状态（11-24 真跑）：在对话里按停（dsh 会话最后一轮没善终、内核没记暂停）算停了，不写交了', async t => {
  const { 根, 游戏 } = await 小蓝图(t)
  const 状态 = 断了 => 树Of(根, () => false, () => true, 断了).节点们[游戏].状态
  assert.equal(状态(节 => 节.编号 === 游戏), '停了', '最后一轮没善终')
  assert.equal(状态(() => false), '交了', '最后一轮善终')
  assert.equal(状态(undefined), '交了', '不给就当没断')
})

test('项目模型为新节点提供建议，修改它不改变已有节点的模型', async t => {
  const { 根, 库, 游戏 } = await 小蓝图(t)
  assert.equal(树Of(根).模型, null)
  const 节点模型 = { provider: 'deepseek', model: 'v4', reasoningEffort: 'low' }
  info.设节点模型(库, 游戏, 节点模型)
  assert.deepEqual((await 节点动作(根, { 动作: '设模型', provider: 'deepseek', model: 'v4', reasoningEffort: 'high' })).换了, [])
  assert.deepEqual(树Of(根).模型, { provider: 'deepseek', model: 'v4', reasoningEffort: 'high' })
  assert.deepEqual(JSON.parse(info.项目信息(库, '模型')), { provider: 'deepseek', model: 'v4', reasoningEffort: 'high' }, '存成一段 JSON，宿主照这个读')
  await assert.rejects(节点动作(根, { 动作: '设模型', provider: 'deepseek' }), /provider 和 model/)
  const ctx = { sessions: { get: id => id === 's-游戏' ? { header: { cwd: 根 } } : null }, get: () => undefined }
  assert.deepEqual(await 视图.全局模型(ctx, 's-游戏'), { provider: 'deepseek', model: 'v4', reasoningEffort: 'high' })
  await 视图.改模型(ctx, 's-游戏', { provider: 'deepseek', model: 'v4-flash' })
  assert.deepEqual(树Of(根).模型, { provider: 'deepseek', model: 'v4-flash' })
  assert.deepEqual(info.节点模型(库, 游戏), 节点模型)
  await assert.rejects(视图.改模型(ctx, 's-不在', { provider: 'x', model: 'y' }), /哪个项目/)
})

test('版本（段三 2.3）：树带版本数；可读取并切换历史版本，已移除的重置操作不会改动当前节点', async t => {
  const { 根, 库, 游戏, 建模 } = await 小蓝图(t)
  await info.写节点文件(根, 游戏, '旧的关键信息')
  info.记事件(库, { 谁: info.你, 种类: '开始', 节点: 游戏 })
  info.记事件(库, { 谁: info.你, 种类: '暂停', 节点: 游戏 })
  assert.equal(树Of(根).节点们[游戏].版本数, 1, '记会话就是一版')
  assert.equal(树Of(根).节点们[游戏].状态, '停了')
  assert.equal(树Of(根).节点们[建模].版本数, 0)
  info.记会话(库, 游戏, 's-游戏2')
  const 版 = await 版本视图(根, 游戏, id => id === 's-游戏2' ? { 标题: '新的一版', 在跑: true } : {})
  assert.deepEqual(版.版本们.map(v => [v.第几版, v.会话, v.当前, v.标题, v.在跑]), [[1, 's-游戏', false, undefined, false], [2, 's-游戏2', true, '新的一版', true]])
  assert.equal(树Of(根).节点们[游戏].版本数, 2)
  assert.deepEqual(await 节点动作(根, { 动作: '切版本', 编号: 游戏, 第几版: 1 }), { ok: true })
  assert.equal(info.节点Of(库, 游戏).会话, 's-游戏')
  assert.equal(树Of(根).节点们[游戏].状态, '交了', '切回第一版：它跑过，切版本以后没暂停过')
  await assert.rejects(节点动作(根, { 动作: '切版本', 编号: 游戏, 第几版: 0 }), /1 起的整数/)
  const 回们 = []
  const http = 平台HTTP((_res, code, body) => 回们.push([code, body]), { projectRootOf: async () => 根 })
  const req = Readable.from([JSON.stringify({ 动作: '重置', 编号: 游戏, 描述: '重做初版', 节点文件: '新的关键信息' })])
  req.method = 'POST'
  await http(req, {})
  assert.equal(回们[0][0], 400)
  assert.equal(回们[0][1].ok, false)
  assert.equal(info.节点Of(库, 游戏).会话, 's-游戏')
  assert.equal(info.节点Of(库, 游戏).描述, '做初版')
  assert.equal(String(await info.节点文件(根, 游戏)).trim(), '旧的关键信息')
  await http({ method: 'GET', url: `/studio/api/platform?项目=x&版本=${游戏}` }, {})
  assert.deepEqual(回们[1][1].value.版本们.map(v => v.当前), [true, false])
})

test('加节点（11-22 晚）：没给描述用关键信息第一行；外部节点的 外部模型 存进「外部」那一栏的 模型，名字不安全回错；只存模型不算跑过', async t => {
  const { 根, 库, 游戏 } = await 小蓝图(t)
  const { 编号 } = await 节点动作(根, { 动作: '加节点', 上一层: 游戏, 类型: 'codex', 名字: '美术2', 关键信息: '\n  重画三种塔  \n第二行', 外部模型: { model: 'gpt-6-astra', effort: 'high' } })
  const 节 = info.节点Of(库, 编号)
  assert.equal(节.描述, '重画三种塔')
  assert.deepEqual(节.外部, { 模型: { model: 'gpt-6-astra', effort: 'high' } })
  assert.equal(树Of(根).节点们[编号].状态, '没开始', '「外部」那一栏只存了模型：还是没开始')
  const 普 = (await 节点动作(根, { 动作: '加节点', 类型: '普通', 名字: '昼夜', 描述: '写了的照用', 关键信息: '白天造塔', 外部模型: { model: 'x' } })).编号
  assert.deepEqual([info.节点Of(库, 普).描述, info.节点Of(库, 普).外部], ['写了的照用', null], '普通节点不收外部模型')
  await assert.rejects(节点动作(根, { 动作: '加节点', 类型: 'claude-code', 名字: '坏', 外部模型: { model: 'a; rm -rf' } }), /模型名字不对/)
  const 空 = (await 节点动作(根, { 动作: '加节点', 类型: 'claude-code', 名字: '没选', 外部模型: { model: '', effort: '' } })).编号
  assert.equal(info.节点Of(库, 空).外部, null, '都空就不存')
})

test('Pi 节点保存并回显所选模型和档位，可以只覆盖思考强度或恢复默认', async t => {
  const { 根, 库, 游戏 } = await 小蓝图(t)
  const 初选 = { model: 'gateway/vendor/model', effort: 'xhigh' }
  const { 编号 } = await 节点动作(根, { 动作: '加节点', 上一层: 游戏, 类型: 'pi', 名字: 'Pi 测试', 外部模型: 初选 })
  assert.deepEqual(树Of(根).节点们[编号].外部模型, 初选)
  assert.equal(树Of(根).节点们[编号].状态, '没开始')
  await assert.rejects(节点动作(根, { 动作: '改节点', 编号, 名字: '新名字', 外部模型: { model: '缺少服务商' } }), /服务商/)
  assert.equal(info.节点Of(库, 编号).名字, 'Pi 测试')
  await 节点动作(根, { 动作: '改节点', 编号, 外部模型: { effort: 'off' } })
  assert.deepEqual(info.节点Of(库, 编号).外部.模型, { model: '', effort: 'off' })
  await 节点动作(根, { 动作: '改节点', 编号, 外部模型: null })
  assert.equal(树Of(根).节点们[编号].外部模型, undefined)
})

test('外置节点的输入框（11-26）：设外部模型 存成节点自己的模型、null 清掉、普通节点不收；对节点说带附件、外部模型——附件存进 素材/Brief、模型先存上', async t => {
  const { 根, 库, 游戏 } = await 小蓝图(t)
  const { 编号 } = await 节点动作(根, { 动作: '加节点', 上一层: 游戏, 类型: 'claude-code', 名字: '架构' })
  assert.deepEqual(await 节点动作(根, { 动作: '设外部模型', 编号, 外部模型: { model: 'opus', effort: 'high' } }), { ok: true, 模型: { model: 'opus', effort: 'high' } })
  assert.deepEqual(info.节点Of(库, 编号).外部.模型, { model: 'opus', effort: 'high' })
  await 节点动作(根, { 动作: '设外部模型', 编号, 外部模型: { model: 'claude-opus-5[1m]', effort: 'high' } })
  assert.deepEqual(树Of(根).节点们[编号].外部模型, { model: 'claude-opus-5[1m]', effort: 'high' })
  await 节点动作(根, { 动作: '设外部模型', 编号, 外部模型: null })
  assert.equal(info.节点Of(库, 编号).外部?.模型, undefined, 'null＝跟项目')
  await assert.rejects(节点动作(根, { 动作: '设外部模型', 编号: 游戏, 外部模型: { model: 'x' } }), /不是外置节点/)
  await assert.rejects(节点动作(根, { 动作: '设外部模型', 编号, 外部模型: { model: 'a b' } }), /模型名字不对/)
  // 程序起不来（假路径）：话送不出去，但附件和模型在送之前已经存好。
  const { 程序覆盖 } = await import('../defaults/src/外部agent/程序.js')
  程序覆盖.set('claudeCode', { 命令: [join(根, '没有这个程序')] }); t.after(() => 程序覆盖.delete('claudeCode'))
  await 节点动作(根, { 动作: '对节点说', 编号, 话: '看图', 附件们: [{ name: '草图.png', data: Buffer.from('png').toString('base64') }], 外部模型: { model: 'sonnet', effort: 'low' } }, { 说: async () => {} }).catch(() => {})
  assert.equal(readFileSync(join(根, '素材/Brief/草图.png'), 'utf8'), 'png')
  assert.deepEqual(info.节点Of(库, 编号).外部.模型, { model: 'sonnet', effort: 'low' })
  const 记 = JSON.parse(readFileSync(join(根, '系统文档', '外部run', 编号, '对话.jsonl'), 'utf8').trim().split('\n')[0])
  assert.deepEqual([记.谁, 记.类, 记.文, 记.附件们], ['你', '话', '看图', [{ name: '草图.png', path: '素材/Brief/草图.png' }]], '记录里原话和附件分开')
})

test('总 agent（段五的总管；11-23 晚撤了 superagent）：树的 总管＝最上面一排第一个；对总管说送给它；它开的节点放的收件直接给你（11-24）；图上没有节点就先在最上面一排开一个通用节点（11-24）', async t => {
  const { 根, 库, 游戏 } = await 小蓝图(t)
  assert.equal(树Of(根).总管.编号, 游戏)
  const 送了 = []
  const 依赖 = { 说: async (会话, 话) => 送了.push([会话, 话]), 开: async (_根, 编号) => { info.记会话(库, 编号, `s-${编号}`); return `s-${编号}` } }
  await assert.rejects(节点动作(根, { 动作: '对总管说', 话: '  ' }, 依赖), /说什么/)
  assert.deepEqual(await 节点动作(根, { 动作: '对总管说', 话: '做一个塔防' }, 依赖), { 编号: 游戏, 会话: `s-${游戏}` })
  assert.deepEqual(送了, [[`s-${游戏}`, '做一个塔防']])
  assert.deepEqual([树Of(根).总管.编号, 树Of(根).总管.会话], [游戏, `s-${游戏}`])
  const 它开的 = info.开节点(库, { 类型: '普通', 名字: '地图', 开它的: 游戏, 上一层: 游戏 })
  info.记会话(库, 它开的, 's-地图')
  info.放收件(库, 它开的, '答', '地图多大？')
  assert.deepEqual(树Of(根).收件们.map(件 => 件.节点), [它开的], '11-24 收件箱和总 agent 没关系：它开的节点放的也直接给你')
  for (const 节 of info.根们(库)) info.删节点(库, 节.编号)
  assert.equal(树Of(根).总管, null)
  const 回 = await 节点动作(根, { 动作: '对总管说', 话: '重新来' }, 依赖)
  const 新 = info.节点Of(库, 回.编号)
  assert.deepEqual([新.类型, 新.专家, 新.上一层], ['普通', null, null], '没有节点就先开一个通用节点')
  assert.equal(树Of(根).总管.编号, 回.编号)
})

test('会话的模型：读 dsh 给会话记的 modelSelection；还没跑过一轮照 dsh 默认；会话读不出 → null', async () => {
  const 记的 = {
    's-0': { lastUsed: { provider: 'deepseek', model: 'v4' }, next: { provider: 'deepseek', model: 'v4', reasoningEffort: 'high' } },
    's-新': { lastUsed: null, next: null },
  }
  const 读法 = []
  let 放回 = 0
  const ctx = {
    get: name => name !== 'sessionQuery' ? undefined : {
      async observeSession(id, options) {
        读法.push(options.projectionMode)
        if (!(id in 记的)) throw new Error('没有这个会话')
        return { header: {}, projections: { values: { modelSelection: 记的[id] } }, [Symbol.dispose]() { 放回++ } }
      },
    },
    agentDefaultModel: { currentSelection: () => ({ provider: 'deepseek', model: 'v4-flash' }) },
  }
  assert.deepEqual(await 视图.会话的模型(ctx, 's-0'), { provider: 'deepseek', model: 'v4', reasoningEffort: 'high' })
  assert.deepEqual(await 视图.会话的模型(ctx, 's-新'), { provider: 'deepseek', model: 'v4-flash' })
  assert.equal(await 视图.会话的模型(ctx, 's-不在'), null)
  assert.equal(await 视图.会话的模型(ctx, ''), null)
  assert.deepEqual(读法, ['all', 'all', 'all'], '要带投影读，才拿得到 modelSelection')
  assert.equal(放回, 2, '读到的两次都把观察放回去，不留着冷会话')
  const 默认坏了 = { ...ctx, agentDefaultModel: { currentSelection() { throw new Error('没配默认模型') } } }
  assert.equal(await 视图.会话的模型(默认坏了, 's-新'), null, '画树也调它：出事只回 null，不抛')
})

test('对节点说（11-23 主页输入框）：先开好它的会话，再把话当用户的话送进去；没话、没这个节点都退回', async t => {
  const { 根, 库, 游戏 } = await 小蓝图(t)
  const 送了 = []
  const 依赖 = { 说: async (会话, 话) => 送了.push([会话, 话]), 开: async (_根, 编号) => { info.记会话(库, 编号, `s-${编号}`); return `s-${编号}` } }
  await assert.rejects(节点动作(根, { 动作: '对节点说', 编号: 游戏, 话: ' ' }, 依赖), /说什么/)
  await assert.rejects(节点动作(根, { 动作: '对节点说', 编号: 'N99', 话: '做' }, 依赖), /没有节点/)
  assert.deepEqual(await 节点动作(根, { 动作: '对节点说', 编号: 游戏, 话: '做一个塔防' }, 依赖), { 编号: 游戏, 会话: `s-${游戏}` })
  assert.deepEqual(送了, [[`s-${游戏}`, '做一个塔防']])
  const 文 = Buffer.from('关卡表').toString('base64')
  await 节点动作(根, { 动作: '对节点说', 编号: 游戏, 话: '照这个做', 附件们: [{ name: '关卡.txt', data: 文 }] }, 依赖)
  assert.equal(readFileSync(join(根, '素材', 'Brief', '关卡.txt'), 'utf8'), '关卡表', '附件存进 素材/Brief/')
  assert.match(送了.at(-1)[1], /^照这个做\n\n.*\[关卡\.txt\]\(.*\/Brief\/.*\.txt\)/s, '话后面附上链接')
  await assert.rejects(节点动作(根, { 动作: '对节点说', 编号: 游戏, 话: '坏', 附件们: [{ name: '../x', data: 文 }] }, 依赖), /文件名无效/)
})

test('第一句话起名（11-25）：项目名还是默认（文件夹名）时，第一个节点收到话以后单调一次模型，名字给它和项目、简介截到 25 个字（11-26 由 12 改 25）；起过一次不再起；不是第一个节点不起', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'studio-起名-'))
  t.after(() => { info.关信息库(根); return rm(根, { recursive: true, force: true }) })
  const 库 = info.开信息库(根, { 新建: true })
  await 初始化项目名称(根, 根.split('/').at(-1))
  const 首 = info.开节点(库, { 类型: '专家', 名字: '做一个保卫罐头', 专家: 'plan' }), 次 = info.开节点(库, { 类型: '普通', 名字: '第二' })
  const 问过 = [], 标过 = []
  const 摘 = 接上宿主({ 会话: {
    活着的: id => ({ id }),
    判官Of: () => async (系统, 话) => { 问过.push([系统, 话]); return '好的：{"name": "猫粮保卫战", "summary": "猫守住最后一罐猫粮的塔防小游戏，每一关都更难，最后来一只大猫老板"}' },
    标: (_agent, 题) => 标过.push(题),
  } }, {})
  t.after(() => 摘())
  const 依赖 = { 说: async () => {}, 开: async (_根, 编号) => `s-${编号}` }
  await 节点动作(根, { 动作: '对节点说', 编号: 次, 话: '别的' }, 依赖)
  await 节点动作(根, { 动作: '对节点说', 编号: 首, 话: '做一个保卫罐头版本的游戏' }, 依赖)
  for (let i = 0; i < 100 && info.节点Of(库, 首).名字 !== '猫粮保卫战'; i++) await new Promise(好 => setTimeout(好, 10))
  // 项目名在 改节点 之后、排在项目名称的队列里才写（采用起的名）：节点名先变，项目名晚一步，等它写好再查（11-27 这里时序撞过）。
  for (let i = 0; i < 100 && (await 读项目名称(根))?.source !== 'automatic'; i++) await new Promise(好 => setTimeout(好, 10))
  assert.equal(问过.length, 1, '只问第一个节点那一次')
  assert.match(问过[0][0], /不超过 25 个字/); assert.equal(问过[0][1], '做一个保卫罐头版本的游戏')
  assert.equal(info.节点Of(库, 首).名字, '猫粮保卫战')
  assert.equal(info.节点Of(库, 首).描述, [...'猫守住最后一罐猫粮的塔防小游戏，每一关都更难，最后来一只大猫老板'].slice(0, 25).join(''))
  assert.equal([...info.节点Of(库, 首).描述].length, 25)
  assert.deepEqual(await 读项目名称(根), { version: 1, node: '0', name: '猫粮保卫战', source: 'automatic' })
  assert.deepEqual(标过, [`${首} 猫粮保卫战`])
  await 节点动作(根, { 动作: '对节点说', 编号: 首, 话: '再说一句' }, 依赖)
  await new Promise(好 => setTimeout(好, 30))
  assert.equal(问过.length, 1, '起过一次不再起')
})

test('新项目的初始名字＝第一个节点的名字（11-29）：只认第一个；改过项目名的、打开的已有文件夹不动；首页第一句随后起的正式名项目跟着换一次', async t => {
  const 夹 = await mkdtemp(join(tmpdir(), 'studio-首节点名-'))
  const 开 = async 名 => {
    const 根 = join(夹, 名)
    mkdirSync(根)
    info.开信息库(根, { 新建: true })
    await 初始化项目名称(根, 名)
    t.after(() => info.关信息库(根))
    return 根
  }
  t.after(() => rm(夹, { recursive: true, force: true }))
  const 名字 = async 根 => (await 读项目名称(根)).name

  const 甲 = await 开('新项目 28')
  const { 编号 } = await 节点动作(甲, { 动作: '加节点', 上一层: null, 类型: 'codex', 名字: '天宫云境' })
  assert.equal(await 名字(甲), '天宫云境')
  await 节点动作(甲, { 动作: '加节点', 上一层: null, 类型: '普通', 名字: '第二个' })
  await 节点动作(甲, { 动作: '改节点', 编号, 名字: '改过名的节点' })
  assert.equal(await 名字(甲), '天宫云境', '初始名字：以后加节点、改节点名都不再跟')

  const 乙 = await 开('新项目 2')
  await 保存手动项目名称(乙, '我自己起的')
  await 节点动作(乙, { 动作: '加节点', 上一层: null, 类型: '普通', 名字: '节点' })
  assert.equal(await 名字(乙), '我自己起的')

  const 丙 = await 开('别人的仓库')
  await 节点动作(丙, { 动作: '加节点', 上一层: null, 类型: '普通', 名字: '节点' })
  assert.equal(await 名字(丙), '别人的仓库')

  // 首页第一句：节点先叫话的第一行，项目跟着；模型起了正式名，两个一起换；dsh 工作区标题上的旧名是我们写的，不当成手改。
  const 丁 = await 开('新项目')
  const 首 = (await 节点动作(丁, { 动作: '加节点', 上一层: null, 类型: '普通', 名字: '帮我做一个保卫罐头' })).编号
  assert.equal(await 名字(丁), '帮我做一个保卫罐头')
  const 工作区 = { title: '新项目', setTitle: async 题 => { 工作区.title = 题 } }
  await 同步项目名称(丁, 工作区)
  assert.equal(工作区.title, '帮我做一个保卫罐头')
  const 摘 = 接上宿主({ 会话: { 活着的: id => ({ id }), 判官Of: () => async () => '{"name": "猫粮保卫战"}', 标: () => {} } }, {})
  t.after(() => 摘())
  await 节点动作(丁, { 动作: '对节点说', 编号: 首, 话: '帮我做一个保卫罐头版本的游戏' }, { 说: async () => {}, 开: async () => 's' })
  for (let i = 0; i < 100 && await 名字(丁) !== '猫粮保卫战'; i++) await new Promise(好 => setTimeout(好, 10))
  await 同步项目名称(丁, 工作区)
  assert.deepEqual([await 名字(丁), 工作区.title, (await 读项目名称(丁)).source], ['猫粮保卫战', '猫粮保卫战', 'automatic'])
})

test('看过后，确认项可清除，尚未回答的问题仍在图纸收件箱', async t => {
  const { 根, 库, 游戏, 策划 } = await 小蓝图(t)
  info.记会话(库, 策划, 's-策划')
  info.放收件(库, 游戏, '定', ''); info.放收件(库, 策划, '答', '')
  const 树 = 树Of(根)
  assert.equal(树.节点们[游戏].等你什么, '确认')
  assert.equal(树.节点们[策划].等你什么, '回答')
  assert.deepEqual((await 节点动作(根, { 动作: '看过', 编号: 游戏 }, {})).看过.length, 1)
  assert.deepEqual((await 节点动作(根, { 动作: '看过', 编号: 策划 }, {})).看过, [])
  const 后 = 树Of(根)
  assert.equal(后.节点们[游戏].等你什么, undefined)
  assert.notEqual(后.节点们[游戏].状态, '等你')
  assert.equal(后.节点们[策划].等你什么, '回答')
  assert.equal(后.节点们[策划].状态, '等你')
  assert.deepEqual(后.收件们.map(件 => 件.节点), [策划])
  info.你开口(库, 策划, '按这个做')
  assert.equal(树Of(根).收件们.length, 0)
})

test('换类型（11-26 卡顶的「换类型」）：只换类型和大师，名字、描述、写给它的那份不变；开工过的不给换，改名照旧能改', async t => {
  const { 根, 库, 游戏, 美术, boss } = await 小蓝图(t)
  await info.写节点文件(根, boss, '最后一关的大怪')
  info.改节点(库, boss, { 描述: '做 boss 战' })
  const 改了 = await 节点动作(根, { 动作: '改节点', 编号: boss, 类型: '专家', 大师: '建模师' })
  assert.deepEqual([...改了.改了].sort(), ['专家', '类型'].sort())
  let 节 = info.节点Of(库, boss)
  assert.deepEqual([节.类型, 节.专家, 节.名字, 节.描述], ['专家', '建模师', 'boss', '做 boss 战'])
  assert.equal(String(await info.节点文件(根, boss)).trim(), '最后一关的大怪', '写给它的那份不动')
  // 面板里改了关键信息（和新建节点同一块面板，11-26）：写回它的文件。
  assert.ok((await 节点动作(根, { 动作: '改节点', 编号: boss, 类型: '专家', 大师: '建模师', 关键信息: '最后一关的大怪，三段血' })).改了.includes('关键信息'))
  assert.equal(String(await info.节点文件(根, boss)).trim(), '最后一关的大怪，三段血')
  assert.equal(info.节点Of(库, boss).名字, 'boss')
  await 节点动作(根, { 动作: '改节点', 编号: boss, 类型: 'codex', 大师: '' })
  节 = info.节点Of(库, boss)
  assert.deepEqual([节.类型, 节.专家, 节.名字, 节.描述], ['codex', null, 'boss', '做 boss 战'], '换成专家以外的，大师清掉')
  const 设定 = '最后一关的大怪，三段血'
  const 请求 = new URL('http://localhost/studio/api/node-information?' + new URLSearchParams({ 项目: 根, id: boss }))
  const 读设定 = 节点信息HTTP((_res, status, data) => {
    assert.equal(status, 200)
    assert.equal(data.value.文件, 设定)
  }, { 项目根Of: async ({ 项目 }) => 项目 === 根 ? 根 : null })
  for (const 类型 of [...外部Agent们.map(agent => agent.类型), '普通']) {
    await 节点动作(根, { 动作: '改节点', 编号: boss, 类型, 大师: '' })
    await 读设定({ method: 'GET' }, {}, 请求)
    assert.equal(info.节点文件(根, boss), 设定)
    assert.ok(开场段(根, boss).includes(设定), 类型)
  }
  // 开过会话（保守判法：有会话就算开工过）、外部程序跑过的，都不给换；名字照旧能改。
  await assert.rejects(节点动作(根, { 动作: '改节点', 编号: 游戏, 类型: '专家', 大师: 'plan' }), /已经开工过/)
  info.改外部(库, 美术, e => ({ ...e, state: 'done', attempt: 1 }))
  await assert.rejects(节点动作(根, { 动作: '改节点', 编号: 美术, 类型: '普通' }), /已经开工过/)
  assert.equal(info.节点Of(库, 美术).类型, 'codex')
  assert.deepEqual(await 节点动作(根, { 动作: '改节点', 编号: 游戏, 名字: '游戏初版' }), { 改了: ['名字'] }, '不换类型的改动不受影响')
  // 图纸后台传进来的判法（会话开了但一轮没跑过＝还没开工）照它的。
  assert.deepEqual((await 节点动作(根, { 动作: '改节点', 编号: 游戏, 类型: 'claude-code' }, { 没开始: () => true })).改了, ['类型'])
})

test('改方案时删的项原样留着（11-26 界面整份交回）；拿掉它就是不删了；确认后连后面的一起删', async t => {
  const { 根, 库, 游戏, 美术, boss, 建模 } = await 小蓝图(t)
  const 号 = info.提方案(库, 游戏, [{ 删: 美术 }, { 键: '音效', 名字: '音效', 类型: '普通', 描述: '' }])
  const 现 = () => info.待定方案们(库).find(方 => 方.号 === 号).节点们
  assert.deepEqual(现().find(x => x.删), { 键: `删:${美术}`, 删: 美术, 名字: '美术' })
  // 界面改了音效那一项，整份交回：删的项照旧在
  await 节点动作(根, { 动作: '改方案', 号, 节点们: 现().map(x => x.键 === '音效' ? { ...x, 名字: '配乐' } : x) })
  assert.deepEqual(现().map(x => x.删 || x.名字), [美术, '配乐'])
  // 不删了：拿掉那一项
  await 节点动作(根, { 动作: '改方案', 号, 节点们: 现().filter(x => !x.删) })
  assert.deepEqual(现().map(x => x.名字), ['配乐'])
  await 节点动作(根, { 动作: '改方案', 号, 节点们: [...现(), { 删: 美术 }] })
  await 节点动作(根, { 动作: '确认方案', 号 })
  assert.equal(info.节点Of(库, 美术), null); assert.equal(info.节点Of(库, boss), null, '接在美术后面的一起删')
  assert.ok(info.节点Of(库, 建模), '别的不动')
})

test('摆方案（11-26，Codex、Claude Code 节点经 MCP 服务来）：和普通节点的 propose_nodes 同一份校验和回执，提的就是那个外部节点、当场发号', async t => {
  const { 根, 库, 美术 } = await 小蓝图(t)
  const { 文 } = await 节点动作(根, { 动作: '摆方案', 编号: 美术, nodes: [{ key: 'a', name: '场景', type: '普通', description: '六个地标' }] })
  const [方] = info.待定方案们(库)
  assert.equal(方.提的, 美术)
  const 号 = 方.节点们[0].编号
  assert.ok(文.startsWith(`方案 ${方.号} 摆给用户了。`) && 文.includes(`- a → ${号}「场景」：.blueprint/节点/${号}.md`), 文)
  await assert.rejects(节点动作(根, { 动作: '摆方案', 编号: 美术, nodes: [{ key: 'b', name: 'b', type: 'codex' }] }), /codex 现在开不了/, '外部类型照样要这个项目打开了才能派')
  await assert.rejects(节点动作(根, { 动作: '摆方案', 编号: 美术, nodes: [{ key: 'c', name: 'c', description: '一二三四五六七八九十一二三四五六七八九十一二三四五六' }] }), /简介不超过/)
})
