// DeepSeek 账户余额（11-28）：走 dsh 的 deepseekAccount.getBalance；没登录回 null、读失败回 { 失败 }、一分钟内回上一份、只留正的赠金。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { 读DeepSeek余额, 规整DeepSeek余额, 清DeepSeek余额 } from './src/DeepSeek余额.js'

const 账号ctx = getBalance => ({ get: name => name === 'deepseekAccount' ? { getBalance } : undefined })

test('规整：充值、赠金分开，赠金只留正的；不是 ready 当失败；null 原样', () => {
  assert.deepEqual(规整DeepSeek余额({ status: 'ready', value: [{ currency: 'CNY', balance: '12.5' }], bonusWallets: [{ currency: 'CNY', balance: '0E-16' }, { currency: 'USD', balance: '3' }] }),
    { 充值: [{ 币: 'CNY', 数: 12.5 }], 赠金: [{ 币: 'USD', 数: 3 }] })
  assert.deepEqual(规整DeepSeek余额({ status: 'failed' }), { 失败: true })
  assert.equal(规整DeepSeek余额(null), null)
})

test('读：没有账号服务、没登录回 null；一分钟内不再问；抛错回失败', async () => {
  清DeepSeek余额()
  assert.equal(await 读DeepSeek余额({ get: () => undefined }), null)
  let 问了 = 0
  const ctx = 账号ctx(async client => { 问了++; assert.equal(typeof client.version, 'string'); assert.equal(typeof client.timezoneOffsetSeconds, 'number'); return { status: 'ready', value: [{ currency: 'CNY', balance: '8' }], bonusWallets: [] } })
  assert.deepEqual(await 读DeepSeek余额(ctx), { 充值: [{ 币: 'CNY', 数: 8 }], 赠金: [] })
  await 读DeepSeek余额(ctx)
  assert.equal(问了, 1)
  清DeepSeek余额()
  assert.equal(await 读DeepSeek余额(账号ctx(async () => null)), null)
  清DeepSeek余额()
  assert.deepEqual(await 读DeepSeek余额(账号ctx(async () => { throw new Error('offline') })), { 失败: true })
  清DeepSeek余额()
})
