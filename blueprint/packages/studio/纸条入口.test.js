/**
 * 纸条走平台入口（12-01：原来三种纸条动作写在队员那一段里，节点递纸条报「不认识的动作：递纸条」）。
 * 12-01 构 211 起递了就送：这里递给一个没开过会话的普通节点，宿主没起来就送不到、纸条作废、报回给递的节点；送到那条路在 host 的测试里。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as info from '../defaults/src/index.js'
import { 节点动作 } from './src/平台入口.js'

test('纸条：Claude Code 节点经平台入口递纸条，认得这个动作；送不到报回去、纸条作废', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'studio-note-'))
  t.after(() => { info.关信息库(根); return rm(根, { recursive: true, force: true }) })
  const 库 = info.开信息库(根, { 新建: true })
  const 甲 = info.开节点(库, { 类型: 'claude-code', 名字: '废土王国' })
  const 乙 = info.开节点(库, { 类型: '普通', 名字: '素材流水线' })
  await assert.rejects(() => 节点动作(根, { 动作: '递纸条', 编号: 甲, to: 乙, text: '营地要重摆', reply: true }), /纸条没送到/)
  assert.equal(info.纸条Of(库, 'P1').状态, '不送')
  assert.equal(info.纸条Of(库, 'P1').要回, true, 'reply 带到了')
})
