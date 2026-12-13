import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { 准备PiWindows配置 } from './src/外部agent/PiWindows配置.js'

const 写 = (文件, 内容) => writeFileSync(文件, JSON.stringify(内容))
const 读 = 文件 => JSON.parse(readFileSync(文件, 'utf8'))
const 旧OAuth = { type: 'oauth', access: 'old-access', refresh: 'old-refresh', expires: 100, accountId: 'original-account' }
const 新OAuth = { type: 'oauth', access: 'new-access', refresh: 'new-refresh', expires: 200 }

function 准备(t) {
  const 根 = mkdtempSync(join(tmpdir(), 'Blueprint-Pi配置测试-'))
  t.after(() => rmSync(根, { recursive: true, force: true }))
  const 登录 = join(根, '账号目录'), 私有 = join(根, '私有临时目录')
  mkdirSync(登录)
  mkdirSync(私有)
  const 凭证 = join(登录, 'auth.json')
  写(凭证, { oauth: 旧OAuth, local: { type: 'api_key', key: 'unchanged' } })
  写(join(登录, 'settings.json'), { defaultModel: 'fixture' })
  写(join(登录, 'models.json'), { providers: {} })
  writeFileSync(join(登录, 'example-extension.mjs'), 'export default () => {}')
  return { 登录, 凭证, ...准备PiWindows配置(登录, 私有) }
}

test('Pi Windows 只暂存配置数据，只合并已存在账号的 OAuth 续期', t => {
  const { 登录, 凭证, 路径, 保存续期 } = 准备(t)
  assert.deepEqual(readdirSync(路径).sort(), ['auth.json', 'models.json', 'settings.json'])
  写(join(路径, 'settings.json'), { defaultModel: 'must-not-persist' })
  写(join(路径, 'auth.json'), {
    oauth: { ...新OAuth, accountId: 'must-not-change' },
    local: { type: 'api_key', key: 'must-not-persist' },
    unexpected: 新OAuth,
  })
  保存续期()
  assert.deepEqual(读(凭证), { oauth: { ...旧OAuth, ...新OAuth }, local: { type: 'api_key', key: 'unchanged' } })
  assert.deepEqual(读(join(登录, 'settings.json')), { defaultModel: 'fixture' })
})

test('Pi Windows 的迟到续期不覆盖用户刚更换的登录', t => {
  const { 凭证, 路径, 保存续期 } = 准备(t)
  写(join(路径, 'auth.json'), { oauth: 新OAuth })
  const 重新登录 = { oauth: { ...旧OAuth, access: 'changed-by-login' } }
  写(凭证, 重新登录)
  保存续期()
  assert.deepEqual(读(凭证), 重新登录)
})
