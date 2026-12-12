import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, basename } from 'node:path'
import { 读项目名称, 保存手动项目名称, 保存项目说明 } from './src/借来的/项目名称.js'

// 11-28 用户：「可以修改项目名字，还有一些信息」——首页卡上的「修改」存名字和一句话说明，都在 系统文档/项目名称.json。
test('项目说明：没记录时新建一份（名字照文件夹）；改名字不丢说明、改说明不动名字；空白压成一个空格；太长不收', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'bp-name-'))
  t.after(() => rm(根, { recursive: true, force: true }))
  await mkdir(join(根, '系统文档'))
  await 保存项目说明(根, '  塔防\n小游戏  ')
  assert.deepEqual(await 读项目名称(根), { version: 1, name: basename(根), source: 'automatic', node: '0', 说明: '塔防 小游戏' })
  await 保存手动项目名称(根, '街巷尸潮')
  assert.equal((await 读项目名称(根)).说明, '塔防 小游戏', '改名字不丢说明')
  await 保存项目说明(根, '第二版')
  assert.deepEqual([(await 读项目名称(根)).name, (await 读项目名称(根)).source], ['街巷尸潮', 'manual'], '改说明不动名字')
  await 保存项目说明(根, '')
  assert.equal((await 读项目名称(根)).说明, '')
  await assert.rejects(async () => 保存项目说明(根, '字'.repeat(121)), /120 字/)
})
