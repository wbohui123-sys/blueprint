import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 创建图纸实时 } from './src/图纸实时.js'

const 等 = ms => new Promise(resolve => setTimeout(resolve, ms))

async function 项目(t) {
  const dir = await mkdtemp(join(tmpdir(), '图纸实时-'))
  await mkdir(join(dir, '系统文档'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return dir
}

test('一阵变动并成一次读，树没变就不推', async t => {
  const cwd = await 项目(t), sent = [], reads = []
  let tree = { nodes: [1], roots: [1] }
  const 流 = 创建图纸实时({ 间隔: 80, 合并: 20, send: frame => sent.push(frame),
    read: async (root, dir) => { reads.push([root, dir]); return tree } })
  t.after(() => 流.dispose())
  await 流.track('根', cwd, tree, [{ id: '根' }])
  for (let i = 0; i < 5; i++) 流.update('根')
  await 等(60)
  assert.deepEqual(reads, [['根', cwd]], '五次通知只读一次，读时带上项目文件夹')
  assert.equal(sent.filter(f => f.type === 'blueprint.tree').length, 1)

  流.update('根'); await 等(120)
  assert.equal(reads.length, 2)
  assert.equal(sent.filter(f => f.type === 'blueprint.tree').length, 1, '读出来一样就不再推')

  tree = { nodes: [1, 2], roots: [1] }
  流.update('根'); await 等(120)
  assert.equal(sent.filter(f => f.type === 'blueprint.tree').length, 2, '树变了照推')
  assert.deepEqual(流.snapshots()[0].tree, tree)
})

test('不停有变动时同一项目最多每个间隔读一次，最后一次变动之后还会补读', async t => {
  const cwd = await 项目(t), stamps = []
  let version = 0
  const 流 = 创建图纸实时({ 间隔: 100, 合并: 10, send: () => {},
    read: async () => { stamps.push(Date.now()); return { nodes: [version], roots: [] } } })
  t.after(() => 流.dispose())
  await 流.track('根', cwd, null, [{ id: '根' }])
  const 起 = Date.now()
  while (Date.now() - 起 < 450) { version++; 流.update('根'); await 等(5) }
  await 等(150)
  assert.ok(stamps.length >= 3 && stamps.length <= 6, `450ms 里读了 ${stamps.length} 次`)
  for (let i = 1; i < stamps.length; i++) assert.ok(stamps[i] - stamps[i - 1] >= 90, '两次读之间不短于间隔')
  assert.ok(stamps.at(-1) >= 起 + 450 - 20, '最后一次变动之后补读过')
})

test('读出错照报，之后同样的树再推一次', async t => {
  const cwd = await 项目(t), sent = []
  let fail = false
  const tree = { nodes: [], roots: [] }
  const 流 = 创建图纸实时({ 间隔: 30, 合并: 5, send: frame => sent.push(frame.type),
    read: async () => { if (fail) throw new Error('名册坏了'); return tree } })
  t.after(() => 流.dispose())
  await 流.track('根', cwd, tree, [{ id: '根' }])
  流.update('根'); await 等(40)
  fail = true; 流.update('根'); await 等(50)
  fail = false; 流.update('根'); await 等(50)
  assert.deepEqual(sent, ['blueprint.tree', 'blueprint.tree_error', 'blueprint.tree'])
})
