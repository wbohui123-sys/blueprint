import test from 'node:test'
import assert from 'node:assert/strict'
import { 装提供方 } from './src/借来的/装提供方.js'

// 假的 dsh 插件管理：listBundles 里官方按需的那一条带当前版本的安装目标；installBundle 记下怎么装的。
const 假管理 = (条们, 结果 = { changed: true, application: 'applied', stage: 'install', version: '0.2.2-rc.5' }) => {
  const 装过 = []
  return { 装过, listBundles: async () => 条们, installBundle: async (spec, options) => { 装过.push({ spec, options }); return 结果 } }
}
const 没装 = { name: '@deepseek-ai/dsh-subagent-codex', official: true, availability: 'missing', installed: false, enabled: false,
  installTarget: { spec: '@deepseek-ai/dsh-subagent-codex@0.2.2-rc.5', version: '0.2.2-rc.5' } }

test('没装：照官方目标装同版本那一份，只装包不启用', async () => {
  const pm = 假管理([没装])
  assert.deepEqual(await 装提供方(pm, 'codex'), { 装了: true, 版本: '0.2.2-rc.5' })
  assert.deepEqual(pm.装过, [{ spec: '@deepseek-ai/dsh-subagent-codex@0.2.2-rc.5', options: { enabled: false, saveExact: true } }])
})

test('已经装了（不管启没启用官方插件）：不重装', async () => {
  for (const enabled of [true, false]) {
    const pm = 假管理([{ ...没装, availability: 'profile', installed: true, enabled, version: '0.2.2-rc.5' }])
    assert.deepEqual(await 装提供方(pm, 'codex'), { 装了: false, 版本: '0.2.2-rc.5' })
    assert.equal(pm.装过.length, 0)
  }
})

test('装不了的几种：说清去插件页', async () => {
  await assert.rejects(装提供方(undefined, 'codex'), /插件/)
  await assert.rejects(装提供方(假管理([]), 'claudeCode'), /官方插件列表里没有/)
  await assert.rejects(装提供方(假管理([没装], { application: 'failed', stage: 'install', error: { code: 'network' } }), 'codex'), /没装上（network）/)
  await assert.rejects(装提供方(假管理([没装], { application: 'failed', stage: 'install', pendingBuilds: ['@openai/codex'] }), 'codex'), /批准 @openai\/codex/)
  await assert.rejects(装提供方(假管理([没装]), 'nope'), /没有这家/)
})
