// 记忆页签的接口（11-27 起读原话流水，取代段四 2.5 的记忆页）：读、删一句都交给流水那边的函数；这里只排序、验号。
import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 记忆HTTP, 原话视图, 验号 } from './src/记忆入口.js'
import { 记原话, 全部原话 } from '../defaults/src/记忆/流水.js'
import { 节点动作 } from './src/平台入口.js'
import { 开信息库, 关信息库 } from '../defaults/src/index.js'

function 假流水() {
  const 们 = new Map([
    ['a1', { 号: 'a1', 时间: '2026-11-20T10:00:00Z', 项目: '塔防', 节点: 'N1', 节点名: '塔防', 它说: '入场动画做好了', 你说: '卡片别做入场动画' }],
    ['b2', { 号: 'b2', 时间: '2026-11-22T09:00:00Z', 项目: '驾驶舱', 节点: 'N3', 节点名: '界面', 它说: '', 你说: '界面要直角、黑白' }],
  ])
  const 调用 = []
  return { 调用, 原话们: () => [...们.values()], 删: 号 => { 调用.push(['删', 号]); return 们.delete(号) } }
}
const 请求 = (method, body) => Object.assign(Readable.from(body ? [JSON.stringify(body)] : []), { method })

test('原话们从新到旧；删一句交给流水函数；号先验', async () => {
  const 记 = 假流水(), 回们 = []
  assert.deepEqual((await 原话视图(记)).原话们.map(条 => 条.号), ['b2', 'a1'])
  const http = 记忆HTTP((_res, code, body) => 回们.push([code, body]), 记)
  await http(请求('GET'), {})
  assert.deepEqual(回们[0][1].value.原话们[0], { 号: 'b2', 时间: '2026-11-22T09:00:00Z', 项目: '驾驶舱', 文件夹: '', 节点: 'N3', 节点名: '界面', 它说: '', 你说: '界面要直角、黑白' })
  await http(请求('POST', { 动作: '删', 号: 'a1' }), {})
  assert.deepEqual(回们.at(-1)[1].value, { ok: true, 删了: true })
  assert.deepEqual(记.调用, [['删', 'a1']])
  for (const 坏 of [{ 动作: '删', 号: '../外面' }, { 动作: '删', 号: '' }, { 动作: '改', 号: 'b2' }]) {
    await http(请求('POST', 坏), {})
    assert.equal(回们.at(-1)[1].ok, false, JSON.stringify(坏))
  }
  assert.equal(记.调用.length, 1, '不合的一次都没交下去')
  assert.throws(() => 验号('a b'), /哪一句/)
})

test('接真的流水（流水夹换到临时目录，不碰真的流水）：记下的读得到，删了就不在了', async t => {
  const 夹 = await mkdtemp(join(tmpdir(), 'bp-流水-')), 根 = await mkdtemp(join(tmpdir(), 'bp-项目-'))
  const 原 = process.env.BLUEPRINT_STREAM_DIR
  process.env.BLUEPRINT_STREAM_DIR = 夹
  t.after(async () => { if (原 === undefined) delete process.env.BLUEPRINT_STREAM_DIR; else process.env.BLUEPRINT_STREAM_DIR = 原; await rm(夹, { recursive: true, force: true }); await rm(根, { recursive: true, force: true }) })
  const 回们 = [], http = 记忆HTTP((_res, code, body) => 回们.push(body))
  await http(请求('GET'), {})
  assert.deepEqual(回们[0].value.原话们, [], '文件夹还没有：空的')
  const 条 = 记原话(根, 'N2', { 你说: '界面要直角', 它说: '我画了圆角', 节点名: '界面' })
  await http(请求('GET'), {})
  assert.deepEqual(回们[1].value.原话们.map(x => [x.号, x.你说, x.它说, x.节点]), [[条.号, '界面要直角', '我画了圆角', 'N2']])
  await http(请求('POST', { 动作: '删', 号: 条.号 }), {})
  assert.equal(回们[2].ok, true, 回们[2].message)
  await http(请求('GET'), {})
  assert.deepEqual(回们[3].value.原话们, [])
})

test('加节点、改节点时你写的关键信息记进流水（建节点时写给它的）；改的时候没变就不再记', async t => {
  const 夹 = await mkdtemp(join(tmpdir(), 'bp-流水-')), 根 = await mkdtemp(join(tmpdir(), 'bp-项目-'))
  const 原 = process.env.BLUEPRINT_STREAM_DIR
  process.env.BLUEPRINT_STREAM_DIR = 夹
  开信息库(根, { 新建: true })
  t.after(async () => { 关信息库(根); if (原 === undefined) delete process.env.BLUEPRINT_STREAM_DIR; else process.env.BLUEPRINT_STREAM_DIR = 原; await rm(夹, { recursive: true, force: true }); await rm(根, { recursive: true, force: true }) })
  const { 编号 } = await 节点动作(根, { 动作: '加节点', 类型: 'codex', 名字: '风之旅人', 关键信息: '做一个类似风之旅人的探索游戏' })
  assert.deepEqual(全部原话().map(条 => [条.节点, 条.类, 条.你说]), [[编号, '写给节点', '做一个类似风之旅人的探索游戏']])
  await 节点动作(根, { 动作: '改节点', 编号, 关键信息: '做一个类似风之旅人的探索游戏' })
  assert.equal(全部原话().length, 1, '没变不再记')
  await 节点动作(根, { 动作: '改节点', 编号, 关键信息: '做一个类似风之旅人的探索游戏，要超高美术水准' })
  assert.equal(全部原话()[0].你说, '做一个类似风之旅人的探索游戏，要超高美术水准')
  await 节点动作(根, { 动作: '加节点', 类型: '普通', 名字: '空的' })
  assert.equal(全部原话().length, 2, '没写关键信息不记')
})
