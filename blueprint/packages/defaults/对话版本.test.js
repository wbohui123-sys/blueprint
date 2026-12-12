// 外部节点的对话记录跟着版本走（11-28）：重置把现在这份收起来，切版本把那一版的换回来。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 换对话记录 } from './src/外部agent/对话版本.js'

test('换对话记录：重置收起现在这份；切版本收起现在的、拿出那一版的', t => {
  const 根 = mkdtempSync(join(tmpdir(), 'bp-对话版本-')); t.after(() => rmSync(根, { recursive: true, force: true }))
  const 夹 = join(根, '系统文档', '外部run', 'N5'); mkdirSync(夹, { recursive: true })
  const 现 = join(夹, '对话.jsonl')
  writeFileSync(现, 'v1\n')
  换对话记录(根, 'N5', 'T1')
  assert.equal(existsSync(现), false, '重置以后新的一版从空的开始')
  assert.equal(readFileSync(join(夹, '对话-T1.jsonl'), 'utf8'), 'v1\n')
  writeFileSync(现, 'v2\n')
  换对话记录(根, 'N5', 'T2', 'T1')
  assert.equal(readFileSync(现, 'utf8'), 'v1\n', '切回 v1')
  assert.equal(readFileSync(join(夹, '对话-T2.jsonl'), 'utf8'), 'v2\n')
  换对话记录(根, 'N5', 'T1', 'T2')
  assert.equal(readFileSync(现, 'utf8'), 'v2\n', '再切回 v2')
})
