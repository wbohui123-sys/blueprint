// 平台入口「读Codex额度」（11-27）：存的那份新鲜就回它（不起程序）；读不到回 { 额度: null }，不报错。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as info from '../defaults/src/index.js'
import { 程序覆盖 } from '../defaults/src/外部agent/程序.js'
import { 节点动作 } from './src/平台入口.js'

test('读Codex额度：新鲜的存档直接回；没有存档、程序起不来回 null', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'studio-quota-')), 原 = process.env.BLUEPRINT_CODEX_LIMITS_FILE
  process.env.BLUEPRINT_CODEX_LIMITS_FILE = join(根, '额度.json')
  程序覆盖.set('codex', { 命令: ['/没有这个程序'] })
  t.after(() => { 程序覆盖.delete('codex'); if (原 === undefined) delete process.env.BLUEPRINT_CODEX_LIMITS_FILE; else process.env.BLUEPRINT_CODEX_LIMITS_FILE = 原; info.关信息库(根); return rm(根, { recursive: true, force: true }) })
  info.开信息库(根, { 新建: true })
  assert.deepEqual(await 节点动作(根, { 动作: '读Codex额度' }), { 额度: null, 时: null })
  const 额度 = { 窗们: [{ 用: 69, 剩: 31, 分钟: 10080, 重置: 1 }], 计划: 'prolite', 用完了: false }, 时 = Date.now()
  await writeFile(process.env.BLUEPRINT_CODEX_LIMITS_FILE, JSON.stringify({ 时, 桶: {}, 额度 }))
  assert.deepEqual(await 节点动作(根, { 动作: '读Codex额度' }), { 额度, 时 })
})

test('读Claude额度：程序起不来回 null；新鲜的存档直接回', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'studio-quota-c-')), 原 = process.env.BLUEPRINT_CLAUDE_LIMITS_FILE
  process.env.BLUEPRINT_CLAUDE_LIMITS_FILE = join(根, 'c.json')
  程序覆盖.set('claudeCode', { 命令: ['/没有这个程序'] })
  t.after(() => { 程序覆盖.delete('claudeCode'); if (原 === undefined) delete process.env.BLUEPRINT_CLAUDE_LIMITS_FILE; else process.env.BLUEPRINT_CLAUDE_LIMITS_FILE = 原; info.关信息库(根); return rm(根, { recursive: true, force: true }) })
  info.开信息库(根, { 新建: true })
  assert.deepEqual(await 节点动作(根, { 动作: '读Claude额度' }), { 额度: null, 时: null })
  const 额度 = { 窗们: [{ 用: 35, 剩: 65, 分钟: 300, 重置: 1 }], 计划: 'max', 用完了: false, 警告: false }, 时 = Date.now()
  await writeFile(process.env.BLUEPRINT_CLAUDE_LIMITS_FILE, JSON.stringify({ 时, 桶: {}, 额度 }))
  assert.deepEqual(await 节点动作(根, { 动作: '读Claude额度' }), { 额度, 时 })
})
