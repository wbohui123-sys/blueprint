import test from 'node:test'
import assert from 'node:assert/strict'
import { 藏外部委派工具, 不给节点的工具 } from './src/外部委派.js'

// 假的 ctx.tools：照 rc.5 的 restrict，点名还没有的全局工具就报错。
const 假tools = 已有 => {
  const 拿掉 = [], 守卫 = []
  return {
    拿掉, 守卫,
    restrict({ deny }) {
      const 不认 = deny.filter(名 => !已有.includes(名))
      if (不认.length) throw new Error(`tools.restrict() names unknown global tool "${不认[0]}"`)
      拿掉.push(...deny)
    },
    guard(fn) { 守卫.push(fn) },
  }
}

test('官方 Codex 插件启用了：节点身上拿掉 subagent_codex；Claude Code 没装就跳过，不报错', () => {
  const tools = 假tools(['subagent_codex', 'bash'])
  藏外部委派工具({ tools })
  assert.deepEqual(tools.拿掉, ['subagent_codex'])
})

test('执行时再拦一道：两把都拒，别的工具照常', () => {
  const tools = 假tools([])
  藏外部委派工具({ tools })
  assert.equal(tools.守卫.length, 1)
  for (const 名 of 不给节点的工具) assert.match(tools.守卫[0]({ name: 名 }), /上不了蓝图/)
  assert.equal(tools.守卫[0]({ name: 'bash' }), undefined)
})

test('没有 restrict 以外的接口也不出错', () => {
  assert.doesNotThrow(() => 藏外部委派工具({ tools: { restrict() { throw new Error('x') } } }))
  assert.doesNotThrow(() => 藏外部委派工具({}))
})
