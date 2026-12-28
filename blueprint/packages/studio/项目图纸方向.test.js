import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 开信息库, 关信息库 } from '../defaults/src/index.js'
import { 节点动作 } from './src/平台入口.js'
import { 树Of } from './src/新名册.js'

test('图纸方向随项目保存，重开数据库互不影响，非法方向不会覆盖已有设置', async t => {
  const 新项目 = async 名 => {
    const 根 = await mkdtemp(join(tmpdir(), 名))
    t.after(() => { 关信息库(根); return rm(根, { recursive: true, force: true }) })
    开信息库(根, { 新建: true })
    return 根
  }
  const 网站 = await 新项目('网站图纸-'), 游戏 = await 新项目('游戏图纸-')
  const 设置 = (根, 方向) => 节点动作(根, { 动作: '设图纸方向', 方向 })
  assert.equal(树Of(网站).图纸方向, undefined)
  await 设置(网站, '横')
  assert.equal(树Of(游戏).图纸方向, undefined)
  await 设置(游戏, '竖')
  关信息库(网站)
  关信息库(游戏)
  assert.equal(树Of(网站).图纸方向, '横')
  assert.equal(树Of(游戏).图纸方向, '竖')
  await assert.rejects(设置(游戏, '斜'), /图纸方向/)
  assert.equal(树Of(游戏).图纸方向, '竖')
  await 设置(网站, '竖')
  assert.equal(树Of(网站).图纸方向, '竖')
})
