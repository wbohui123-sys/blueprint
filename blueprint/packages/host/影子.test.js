// 分叉写（11-18 起经验的影子用；记忆底座 触发.js 经宿主 api 调）：从节点做完的那几轮分叉，照一段话写一份字，等整轮做完，回它最后写的字。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { 分叉写, 影子们, 影子号头 } from './src/影子.js'

/** 假的 dsh：开出来的会话收到话以后过一会儿才写字、才有 turn/end（whenIdle 先回了也得等到）。 */
function 假dsh({ 写 = '用户要「水墨」，别用红色。' } = {}) {
  const 会话们 = new Map(), 开过 = [], 改名 = []
  let 关了 = 0
  const agents = {
    get: id => 会话们.get(id),
    async create(选) {
      开过.push(选)
      const 自己 = []
      const 叉 = {
        id: 选.sessionId, status: 'idle', ctx: {}, options: 选.agentOptions,
        session: { id: 选.sessionId, ownEvents: () => 自己, snapshotEvents: () => [...(选.seed || []), ...自己] },
        followup(m) {
          自己.push({ type: 'user/message', data: { content: m.content } })
          setTimeout(() => {
            if (写) 自己.push({ type: 'assistant/message', data: { message: { content: [{ type: 'text', text: 写 }] } } })
            自己.push({ type: 'turn/end', data: {} })
          }, 30)
        },
        async whenIdle() {}, cancel() {},
      }
      会话们.set(选.sessionId, 叉)
      await 选.setup({ get: 名 => 名 === 'agentPresets' ? { composeFrom() {} } : undefined })
      return { agent: 叉, async dispose() { 关了 += 1 } }
    },
  }
  const ctx = { root: { agents }, get: 名 => 名 === 'sessionTitle' ? { rename: (会话, 标题) => 改名.push([会话.id, 标题]) } : undefined }
  return { ctx, 开过, 改名, 会话们, 关了: () => 关了 }
}

const 节点会话 = 事件们 => ({ options: { provider: 'deepseek', model: 'm', reasoningEffort: 'high', 别的: 1 }, ctx: {}, session: { id: 's-0', snapshotEvents: () => 事件们, ownEvents: () => 事件们 } })

test('分叉写：带着节点到上一个 turn/end 为止的对话；工具照节点收；等这一轮做完才回它最后写的字；做完关掉、不删；跑的时候算影子（调工具会被拦）', async () => {
  const 事件们 = [{ type: 'user/message', seq: 0 }, { type: 'assistant/message', seq: 1 }, { type: 'turn/end', seq: 2 }, { type: 'user/message', seq: 3 }]
  const d = 假dsh()
  const 收过 = []
  const 约 = 分叉写(d.ctx, { agent: 节点会话(事件们), 根: '/项目', 文: '改写经验', 标题: 'D1 的经验', 收: 叉 => 收过.push(叉.id) })
  await new Promise(好 => setTimeout(好, 5))
  const [开] = d.开过
  assert.ok(开.sessionId.startsWith(影子号头) && 影子们.has(开.sessionId), '号头是 shadow-（studio 认它，不单独列、不算进 LIVE）；跑的时候在影子名单里：宿主不给它跑钩子、调工具一律拦下')
  assert.equal(await 约, '用户要「水墨」，别用红色。')
  assert.deepEqual([开.seed.length, 开.inheritedEventCount, 开.meta.parentSession, 开.meta.cwd, 开.meta.isSeeded, 开.meta.delegationDepth], [3, 3, 's-0', '/项目', true, 1], '这一轮还没做完的那一句不带')
  assert.deepEqual(开.agentOptions, { provider: 'deepseek', model: 'm', reasoningEffort: 'high' }, '模型、思考照节点的')
  assert.deepEqual([收过, d.改名, d.关了()], [[开.sessionId], [[开.sessionId, 'D1 的经验']], 1])
  assert.equal(d.会话们.get(开.sessionId).session.ownEvents()[0].data.content[0].text, '改写经验')
  assert.ok(!影子们.has(开.sessionId), '做完了从名单里拿掉')
})

test('分叉写：节点还没做完过一轮就不带 seed；它没写出字来回空', async () => {
  const d = 假dsh({ 写: '' })
  assert.equal(await 分叉写(d.ctx, { agent: 节点会话([{ type: 'user/message', seq: 0 }]), 根: '/项目', 文: '改写经验' }), '')
  const [开] = d.开过
  assert.deepEqual(['seed' in 开, 开.meta.isSeeded, d.关了()], [false, false, 1])
})
