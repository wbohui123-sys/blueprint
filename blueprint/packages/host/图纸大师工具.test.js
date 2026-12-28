import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 开信息库, 关信息库, 开节点 } from '../defaults/src/内核/index.js'
import { 图纸大师名 } from './src/大师.js'
import { 存提炼图纸, 读提炼图纸 } from './src/图纸大师工具.js'

test('图纸大师只保存合格图纸与当前项目来源，失败后原草稿仍可打开', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'blueprint-master-tools-'))
  const 库 = 开信息库(根, { 新建: true })
  t.after(async () => { 关信息库(根); await rm(根, { recursive: true, force: true }) })
  const 来源节点 = 开节点(库, { 名字: '内容策划' })
  const 大师 = 开节点(库, { 名字: 图纸大师名, 类型: '专家', 专家: 图纸大师名 })
  const 来源号 = `节点:${来源节点}`
  const 原案 = { name: '个人网站', summary: '把已有内容做成可验收的网站',
    nodes: [{ key: '内容', name: '整理内容', description: '从项目目标整理栏目和文案。' },
      { key: '实现', name: '建设网站', after: '内容', description: '接到确认过的内容后制作网站。' }],
    evidence: [来源号], unverified: ['上线渠道待确认'] }
  const 有效来源 = new Set([来源号])
  assert.throws(() => 存提炼图纸(库, 来源节点, 原案, 有效来源), /只有本项目/)
  const 草稿 = 存提炼图纸(库, 大师, 原案, 有效来源)
  assert.deepEqual(读提炼图纸(库), 草稿)
  assert.deepEqual(草稿.来源, [来源号])
  assert.throws(() => 存提炼图纸(库, 大师, { ...原案, evidence: ['另一个项目'] }, 有效来源), /未读取的编号/)
  assert.throws(() => 存提炼图纸(库, 大师, { ...原案, nodes: 原案.nodes.map(节点 => ({ ...节点, after: 节点.key })) }, 有效来源), /根节点/)
  const 新稿 = 存提炼图纸(库, 大师, { ...原案, name: '第二张网站图纸' }, 有效来源)
  assert.equal(读提炼图纸(库).id, 新稿.id)
  assert.equal(读提炼图纸(库, 草稿.id).名字, '个人网站')
})
