/**
 * Codex、Claude Code 的队员（11-27）：对话页按队员编号读它那一份 对话.jsonl（和外部节点同一个格式，多一种 谁:'带队'）；dsh 的队员没有这一份。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as info from '../defaults/src/index.js'
import { 记对话 } from '../defaults/src/外部agent/Codex会话.js'
import { 树Of } from './src/新名册.js'
import { 节点动作 } from './src/平台入口.js'

process.env.BLUEPRINT_STREAM_DIR = join(await mkdtemp(join(tmpdir(), 'bp-流水夹-')), '流水')

test('平台「Codex对话」按队员编号读：Codex、Claude Code 的队员读它自己那一份；dsh 的队员回空；树里队员照它那一家的类型', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'bp-队员对话-'))
  const 库 = info.开信息库(根, { 新建: true })
  t.after(async () => { info.关信息库(根); await rm(根, { recursive: true, force: true }) })
  const 号 = info.开节点(库, { 类型: 'claude-code', 名字: '架构' })
  const 员号 = info.记队员(库, { 父: 号, 会话: 'task-1', 由: 'claude-code', 名字: '查接口' })
  const 甲 = info.开节点(库, { 名字: '甲' }), 员乙 = info.记队员(库, { 父: 甲, 会话: 's-a' })
  await 记对话(根, 员号, { 谁: '带队', 类: '话', 文: '去查一下接口' })
  await 记对话(根, 员号, { 谁: 'claude', 类: '话', 文: '查好了' })
  const 回 = await 节点动作(根, { 动作: 'Codex对话', 编号: 员号 })
  assert.deepEqual(回.条们.map(条 => [条.谁, 条.文]), [['带队', '去查一下接口'], ['claude', '查好了']])
  assert.deepEqual((await 节点动作(根, { 动作: 'Codex对话', 编号: 员乙 })).条们, [])
  const 树 = await 树Of(根)
  assert.deepEqual([树.节点们[员号].类型, 树.节点们[员号].队员, 树.节点们[员号].由], ['claude-code', true, 'claude-code'])
})
