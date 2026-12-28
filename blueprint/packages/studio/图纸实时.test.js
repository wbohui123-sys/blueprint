import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { 创建图纸实时, 创建图纸存档 } from './src/图纸实时.js'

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

test('首屏、主动重读和重连共用图纸版本，旧客户端接收全图，增量只含变化字段', async t => {
  const cwd = await 项目(t), frames = []
  const 旧 = { 根们: ['N0'], 节点们: { N0: { 编号: 'N0', 状态: '在做', 会话: '工作会话' }, N1: { 编号: 'N1', 状态: '交了' } },
    方案们: [], 收件们: [], 图纸方向: '横' }
  const 新 = structuredClone(旧)
  新.节点们.N0.状态 = '等你'
  新.收件们.push({ 节点: 'N0', 内容: '待确认' })
  const 流 = 创建图纸实时({ read: async () => 新, send: (全图, 增量) => frames.push({ 全图, 增量 }) })
  t.after(() => 流.dispose())
  const 初版 = await 流.track(cwd, cwd, 旧)
  assert.equal(await 流.track(cwd, cwd, structuredClone(旧)), 初版)
  assert.equal(frames.length, 0)
  const 新版 = await 流.track(cwd, cwd, 新)
  assert.ok(新版 > 初版)
  assert.deepEqual(frames[0].增量, { type: 'blueprint.tree_delta', root: cwd, 项目: cwd,
    baseRevision: 初版, treeRevision: 新版, nodes: { N0: 新.节点们.N0 }, fields: { 收件们: 新.收件们 } })
  assert.deepEqual(frames[0].全图, { type: 'blueprint.tree', root: cwd, 项目: cwd, treeRevision: 新版, tree: 新 })
  assert.deepEqual(流.snapshots(), [frames[0].全图])
  assert.equal(await 流.track(cwd, cwd, 新), 新版)
  assert.equal(frames.length, 1)

  const 删方向 = structuredClone(新)
  delete 删方向.图纸方向
  await 流.track(cwd, cwd, 删方向)
  const 换序 = { ...删方向, 节点们: { N1: 新.节点们.N1, N0: 新.节点们.N0 } }
  await 流.track(cwd, cwd, 换序)
  const 删节点 = { ...删方向, 节点们: { N0: 新.节点们.N0 } }
  await 流.track(cwd, cwd, 删节点)
  assert.deepEqual(frames.slice(1).map(f => f.全图.tree), [删方向, 换序, 删节点])
  assert.ok(frames.slice(1).every(f => !f.增量))
  流.forget(cwd)
  assert.deepEqual(流.snapshots(), [])
  assert.ok((await 流.track(cwd, cwd, 旧)) > frames.at(-1).全图.treeRevision)
})

test('文件签变化时服务端自己排队，未收到目录事件也不依赖新前端重拉', async t => {
  const cwd = await 项目(t), 文件 = join(cwd, '系统文档', '信息.db')
  await writeFile(文件, '旧内容')
  const 原图 = { 节点们: { N0: { 状态: '在做' } } }, 新图 = { 节点们: { N0: { 状态: '交了' } } }
  const 收到变更 = Promise.withResolvers(), 收到增量 = Promise.withResolvers()
  const 流 = 创建图纸实时({ read: async () => 新图, 间隔: 40, 合并: 15,
    send: (帧, 增量) => {
      if (帧.type === 'blueprint.roster_changed') 收到变更.resolve(帧)
      if (增量) 收到增量.resolve(增量)
    } })
  t.after(() => 流.dispose())
  const 版 = await 流.track(cwd, cwd, 原图)
  await writeFile(文件, '修改后的内容')
  const 守时 = setTimeout(() => 收到变更.reject(new Error('未收到变化通知')), 3000)
  const 等增量 = setTimeout(() => 收到增量.reject(new Error('未收到图纸增量')), 3000)
  t.after(() => { clearTimeout(守时); clearTimeout(等增量) })
  const [通知, 增量] = await Promise.all([收到变更.promise, 收到增量.promise])
  assert.equal(通知.treeScheduled, true)
  assert.equal(增量.baseRevision, 版)
  assert.deepEqual(增量.nodes, 新图.节点们)
})

test('冷会话合并并发请求，复用同版摘要，主动核对、超时、切换存储和卸载及时失效', async () => {
  let now = 0, stats = 0, reads = 0, busy = 0, max = 0, revision = '初版'
  const sessions = new Map()
  const 盘 = { identity: Symbol('旧库'), stat: async () => { stats++; return { revision } } }
  const 读 = 创建图纸存档({ ctx: { get: () => 盘, sessions }, now: () => now, 并发: 2,
    摘要: async (_, __, 快照) => {
      reads++
      max = Math.max(max, ++busy)
      await 等(1)
      busy--
      return 快照.revision
    }, 轮事实: 版 => ({ 跑过: true, 断了: 版 === '中断' }) })
  const ids = ['策划', '交付', '核验', '美术']
  await Promise.all([读.预读(ids), 读.预读(ids, true)])
  assert.deepEqual([stats, reads, max], [4, 4, 2])
  await 读.预读(ids, true)
  assert.equal(stats, 4)
  await 读.预读(ids)
  assert.deepEqual([stats, reads], [8, 4])
  revision = '中断'
  now += 3100
  await 读.预读(['策划'], true)
  assert.equal(读.查('策划').断了, true)
  assert.deepEqual([stats, reads], [9, 5])
  读.失效('策划')
  sessions.set('交付', {})
  await 读.预读(['策划', '交付'], true)
  assert.deepEqual([stats, reads], [10, 6])
  盘.identity = Symbol('新库')
  assert.equal(读.查('策划'), undefined)
  await 读.预读(['策划'], true)
  assert.equal(reads, 7)
})

test('冷读过程中会话唤醒或被卸载，不回填旧事实。失败可重试', async () => {
  let 尝试 = 0
  const sessions = new Map()
  const 盘 = { stat: async () => {
    if (++尝试 === 1) throw new Error('暂不可读')
    return { revision: '新版本' }
  } }
  const 正在读 = Promise.withResolvers(), 放行 = Promise.withResolvers()
  const 读 = 创建图纸存档({ ctx: { get: () => 盘, sessions },
    摘要: async () => { 正在读.resolve(); await 放行.promise; return [] },
    轮事实: () => ({ 跑过: false, 断了: false }) })
  await 读.预读(['编辑'])
  assert.equal(读.查('编辑'), undefined)
  const 在途 = 读.预读(['编辑', '后期'])
  await 正在读.promise
  sessions.set('编辑', {})
  读.失效('后期')
  放行.resolve()
  await 在途
  assert.equal(读.查('编辑'), undefined)
  assert.equal(读.查('后期'), undefined)
  await 读.预读(['后期'])
  assert.equal(读.查('后期').跑过, false)
})

test('旧引擎的同一存储经不同代理访问也能识别冷会话', async () => {
  let 校验 = 0
  const ctx = { sessions: new Map(), get: () => ({ root: '/同一账本根', stat: async () => { 校验++; return { revision: '同一版本' } } }) }
  const 读 = 创建图纸存档({ ctx, 摘要: async () => [], 轮事实: () => ({ 跑过: false, 断了: false }) })
  await 读.预读(['冷会话'])
  await 读.预读(['冷会话'], true)
  assert.equal(校验, 1)
  assert.equal(读.查('冷会话').跑过, false)
})

test('旧推送异步读到一半时主动重读，晚到的结果不能覆盖新图', async t => {
  const cwd = await 项目(t), 开始 = Promise.withResolvers(), 继续 = Promise.withResolvers()
  const 初 = { 节点们: { N0: { 状态: '在做' } } }, 新 = { 节点们: { N0: { 状态: '等你' } } }
  const 收到 = []
  let 次数 = 0
  const 流 = 创建图纸实时({ 间隔: 30, 合并: 5, send: f => 收到.push(f),
    read: async () => { if (++次数 > 1) return 新; 开始.resolve(); await 继续.promise; return 初 } })
  t.after(() => 流.dispose())
  await 流.track(cwd, cwd, 初)
  流.update(cwd)
  await 开始.promise
  const 最新版 = await 流.track(cwd, cwd, 新)
  继续.resolve()
  await 等(50)
  assert.equal(收到.length, 1)
  assert.equal(流.snapshots()[0].treeRevision, 最新版)
  assert.deepEqual(流.snapshots()[0].tree, 新)
})

test('真实 SSE 分发仅向显式订阅者发增量，所有连接初始化和重连都补全图', async () => {
  const source = await readFile(new URL('./src/index.js', import.meta.url), 'utf8')
  const send = source.slice(source.indexOf('  const clients = new Set()'), source.indexOf('  /* 等你回话的提醒'))
  const stream = source.slice(source.indexOf('  async function stream('), source.indexOf('  // 图纸推送只列这个项目'))
  const 旧 = { type: 'blueprint.tree', treeRevision: 2, tree: { 节点们: {} } }
  const 全 = { ...旧, treeRevision: 3 }, 增 = { type: 'blueprint.tree_delta', baseRevision: 2, treeRevision: 3 }
  const 服务 = runInNewContext(send + stream + '\n图纸流 = {snapshots: () => [旧]}; ({ stream, send })', {
    旧, 回话提醒: new Map(), 在跑几件: () => 0, setInterval: () => 0, clearInterval, AbortController,
  })
  const 接收 = () => ({
    帧: [], writeHead() {}, on() {},
    write(内容) { if (内容.startsWith('data: ')) this.帧.push(JSON.parse(内容.slice(6))) },
  })
  const 旧连接 = 接收(), 新连接 = 接收()
  await 服务.stream(旧连接, null)
  await 服务.stream(新连接, null, true)
  服务.send(全, 增)
  assert.deepEqual(旧连接.帧[1], 旧)
  assert.deepEqual(新连接.帧[1], 旧)
  assert.deepEqual(旧连接.帧.at(-1), 全)
  assert.deepEqual(新连接.帧.at(-1), 增)
  服务.send(全)
  assert.deepEqual(新连接.帧.at(-1), 全)
})
