// 外部节点三盏灯（11-25）：检测查出程序不在或没登录，这家的测试记录作废（宿主靠"测试记录还通过"判能不能派这家）。
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile, mkdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { 子代理HTTP } from './src/子代理.js'
import { 平台HTTP } from './src/平台入口.js'
import { 创建Agent默认设置 } from '../defaults/src/外部agent/默认设置.js'
import { 读子代理开关, 写子代理设置 } from '../defaults/src/外部agent/开关.js'
import { 开信息库, 关信息库, 节点们 } from '../defaults/src/index.js'
import { 可派外置们, 测试记录文件 } from '../defaults/src/外部agent/可派.js'

const 假默认 = { read: async () => ({ 开关: {}, 模型: { codex: {}, claudeCode: {} } }), write: async () => {} }
const 请求 = (method, body) => ({ method, url: '/x', async *[Symbol.asyncIterator]() { if (body) yield JSON.stringify(body) } })

test('检测（11-25）：程序不在或没登录，这家的测试记录作废；三盏灯全绿的才进可派名单', async t => {
  const 夹 = await mkdtemp(join(tmpdir(), 'bp-agents-'))
  t.after(() => rm(夹, { recursive: true, force: true }))
  const 文件 = 测试记录文件(join(夹, 'sessions'))
  assert.equal(文件, join(夹, 'storages', 'blueprint_agents', '测试.json'))
  await mkdir(dirname(文件), { recursive: true })
  await writeFile(文件, JSON.stringify({ codex: { 通过: true }, claudeCode: { 通过: true } }))
  assert.deepEqual(可派外置们(文件), ['codex', 'claude-code'])
  const 状态 = { codex: { 程序: { 在: true }, 登录: true }, claudeCode: { 程序: { 在: true }, 登录: false } }
  const 回们 = []
  const 接口 = 子代理HTTP((res, code, body) => 回们.push(body), { 测试记录路径: 文件, 默认设置: 假默认, 项目根Of: async () => null, 检查: async key => 状态[key] })
  await 接口(请求('POST', { key: 'codex' }), {}, '/api/subagents/check')
  assert.ok(回们.at(-1).ok)
  assert.deepEqual(JSON.parse(await readFile(文件, 'utf8')).codex, { 通过: true }, '程序、登录都亮：codex 的记录留着')
  await 接口(请求('POST', { key: 'claudeCode' }), {}, '/api/subagents/check')
  const 记录 = JSON.parse(await readFile(文件, 'utf8'))
  assert.equal(记录.claudeCode, undefined, '没登录：Claude Code 的测试记录作废')
  assert.deepEqual(可派外置们(文件), ['codex'], '只有 codex 还在可派名单里')
  状态.codex = { 程序: { 在: false, 说明: '找不到' }, 登录: null }
  await 接口(请求('POST', {}), {}, '/api/subagents/check')
  assert.deepEqual(可派外置们(文件), [], '两家一起查：程序不在的也作废')
  assert.deepEqual(可派外置们(null), [], '没有记录文件：一家都不派')
})

test('初次使用时外置节点都关闭，在任一项目开启后跨项目和重启保留', async t => {
  const dataRoot = await mkdtemp(join(tmpdir(), 'blueprint-agent-state-'))
  const 甲 = join(dataRoot, '旧项目'), 乙 = join(dataRoot, '另一个项目'), 文件 = join(dataRoot, '测试.json')
  t.after(() => { 关信息库(甲); 关信息库(乙); return rm(dataRoot, { recursive: true, force: true }) })
  for (const 项目 of [甲, 乙]) {
    await mkdir(项目)
    开信息库(项目, { 新建: true })
  }
  const 默认 = 创建Agent默认设置(dataRoot)
  const 都关 = { dsh: true, codex: false, claudeCode: false }
  assert.deepEqual((await 默认.read()).开关, 都关)
  await 写子代理设置(甲, { 开关: { codex: false, claudeCode: true } })
  await 写子代理设置(乙, { 开关: { codex: true, claudeCode: false } })
  await writeFile(文件, JSON.stringify({ codex: { 通过: true }, claudeCode: { 通过: true } }))
  const 登录 = { codex: true, claudeCode: false }
  const json = (res, _code, body) => { res.body = body }
  const 重启 = () => {
    const agents = 子代理HTTP(json, { 默认设置: 创建Agent默认设置(dataRoot), 测试记录路径: 文件,
      项目根Of: async session => [甲, 乙].includes(session) ? session : null,
      检查: async key => ({ 程序: { 在: true }, 登录: 登录[key] }) })
    const platform = 平台HTTP(json, { projectRootOf: async ({ 项目 }) => 项目, 外部状态: agents.外部状态 })
    return { agents, platform }
  }
  const call = async (handler, url, body) => {
    const res = {}
    await handler({ ...请求(body ? 'POST' : 'GET', body), url }, res, url.split('?')[0].replace('/studio', ''))
    return res.body
  }
  const 首次 = 重启()
  await 首次.agents.刷新已有测试()
  assert.deepEqual((await call(首次.agents, '/api/subagents/status')).value.开关, 都关)
  const 读设置 = (agents, 项目 = '') => call(agents, `/api/subagents?session=${encodeURIComponent(项目)}`).then(response => response.value)
  const 可选 = (platform, 项目 = '') => call(platform, `/studio/api/platform?项目=${encodeURIComponent(项目)}&加节点=1`)
    .then(response => response.value.外部们.map(x => x.键))
  for (const 项目 of ['', 甲, 乙]) {
    assert.deepEqual((await 读设置(首次.agents, 项目)).开关, 都关)
    assert.deepEqual(await 可选(首次.platform, 项目), [])
  }
  const 保存偏好 = await call(首次.agents, '/api/subagents/save', { session: 甲, 改动: { 偏好: { dsh: '修改旧项目偏好' } } })
  assert.equal(保存偏好.ok, true)
  assert.deepEqual((await 默认.read()).开关, 都关)
  const 拒绝 = await call(首次.agents, '/api/subagents/save', { session: 甲, 改动: { 开关: { claudeCode: true } } })
  assert.equal(拒绝.ok, false)
  assert.match(拒绝.message, /还没登录/)
  assert.equal((await call(首次.agents, '/api/subagents?session=不存在')).ok, false)
  const 开启 = await call(首次.agents, '/api/subagents/save', { session: 甲, 改动: { 开关: { codex: true } } })
  assert.equal(开启.ok, true)
  const { agents, platform } = 重启()
  assert.deepEqual((await call(agents, '/api/subagents/status')).value, { 开关: { ...都关, codex: true }, 就绪: { codex: true, claudeCode: false } })
  for (const 项目 of ['', 甲, 乙]) {
    assert.deepEqual(await 可选(platform, 项目), ['codex'])
    assert.deepEqual((await 读设置(agents, 项目)).开关, { ...都关, codex: true })
  }
  assert.equal(读子代理开关(甲).开关.claudeCode, true, '不用改写旧项目的历史开关')
  const 创建 = (项目, 类型) => call(platform, '/studio/api/platform', { 项目, 动作: '加节点', 类型, 名字: '外置节点' })
  assert.equal((await 创建(乙, 'claude-code')).ok, false)
  assert.equal((await 创建(乙, 'codex')).ok, true)
  登录.codex = false
  assert.equal((await 创建(乙, 'codex')).ok, false)
  assert.equal(节点们(开信息库(乙)).length, 1)
  assert.equal((await call(agents, '/api/subagents/switch', { session: 乙, key: 'codex', on: false })).ok, true)
  assert.deepEqual((await call(agents, '/api/subagents/status')).value.开关, 都关)
  assert.deepEqual((await 读设置(agents, 甲)).开关, 都关)
  assert.deepEqual(await 可选(platform, 甲), [])
})
