import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { 接项目自动停止 } from './src/项目自动停止.js'

async function fixture(t) {
  const base = await mkdtemp(join(tmpdir(), 'blueprint-auto-stop-'))
  const a = join(base, 'a'), b = join(base, 'b')
  await Promise.all([a, b].map(root => mkdir(join(root, '系统文档'), { recursive: true })))
  const monitors = [], stops = [], clocks = new Map(), costs = new Map(), errors = []
  const create = (overrides = {}) => {
    const monitor = 接项目自动停止({
      intervalMs: 60000, now: () => now,
      readClock: async root => ({ workedMs: clocks.get(root) || 0, known: true, running: true }),
      readCost: async root => ({ deepseek: { cost: costs.get(root) || 0 } }),
      stop: async (root, id) => { stops.push([root, id]); return true },
      report: error => errors.push(error.message), ...overrides,
    })
    monitors.push(monitor)
    return monitor
  }
  let now = 0
  t.after(async () => {
    for (const monitor of monitors) monitor.dispose()
    await rm(base, { recursive: true, force: true })
  })
  return { a, b, create, stops, clocks, costs, errors, advance: () => { now += 10000 } }
}

const flush = () => new Promise(resolve => setImmediate(resolve))

test('费用或累计运行时长先到就停该项目，停完只记录一次', async t => {
  const f = await fixture(t)
  const monitor = f.create()
  monitor.configure(f.a, 'a-root', { costLimit: 20, minutes: 120 })
  monitor.configure(f.b, 'b-root', { costLimit: null, minutes: 120 })
  await flush()
  f.advance()
  f.costs.set(f.a, 20)
  f.clocks.set(f.a, 60000)
  await monitor.check(f.a)
  await monitor.check(f.a)
  assert.deepEqual(f.stops, [[f.a, 'a-root']])
  assert.deepEqual(monitor.read(f.a, 'a-root').trigger, { reason: 'cost', measured: 20, at: 10000 })
  assert.equal(monitor.read(f.b, 'b-root').state, 'armed')
  f.clocks.set(f.b, 7200000)
  await monitor.check(f.b)
  assert.deepEqual(f.stops, [[f.a, 'a-root'], [f.b, 'b-root']])
  assert.equal(monitor.read(f.b, 'b-root').trigger.reason, 'time')
})

test('规则恢复后会继续停止，未停稳不会提前标成已停止', async t => {
  const f = await fixture(t)
  let passes = 0
  const first = f.create({ stop: async () => { passes++; return false } })
  f.costs.set(f.a, 20.1)
  first.configure(f.a, 'a-root', { costLimit: 20, minutes: null })
  await flush()
  assert.equal(passes, 1)
  assert.equal(first.read(f.a, 'a-root').state, 'stopping')
  assert.throws(() => first.configure(f.a, 'a-root', { costLimit: null, minutes: null }), /正在自动停止/)
  first.dispose()
  const second = f.create()
  second.restore(f.a)
  await flush()
  assert.deepEqual(f.stops, [[f.a, 'a-root']])
  assert.equal(second.read(f.a, 'a-root').state, 'stopped')
  assert.throws(() => second.read(f.a, 'other-root'), /其他项目会话/)
})

test('关闭规则会使正在读取的费用结果失效，无效上限不会修改已存的规则', async t => {
  const f = await fixture(t)
  let completeCost
  const monitor = f.create({ readCost: () => new Promise(resolve => { completeCost = resolve }) })
  assert.throws(() => monitor.configure(f.a, 'a-root', { costLimit: -1, minutes: null }), /大于 0/)
  monitor.configure(f.a, 'a-root', { costLimit: 20, minutes: null })
  await flush()
  monitor.configure(f.a, 'a-root', { costLimit: null, minutes: null })
  completeCost({ deepseek: { cost: 25 } })
  await flush()
  assert.deepEqual(f.stops, [])
  assert.equal(monitor.read(f.a, 'a-root').state, 'off')
})
