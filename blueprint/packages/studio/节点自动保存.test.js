import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { randomUUID } from 'node:crypto'
import { 开信息库, 关信息库, 节点Of } from '../defaults/src/index.js'
import { 大师Of, 存大师, 岗位指纹, 删大师, 回收大师们, 恢复大师 } from '../host/src/大师.js'
import { 线Of } from '../host/src/框架.js'
import { 版本库, 版本列表, 恢复快照, 历史源, 本地历史 } from '../host/src/资产版本.js'
import { 大师HTTP, 大师插槽视图, 大师插槽动作, 节点动作, 平台HTTP } from './src/平台入口.js'
import { 初始化项目名称 } from './src/借来的/项目名称.js'

async function 隔离(t) {
  const 夹 = await mkdtemp(join(tmpdir(), 'blueprint-node-autosave-'))
  const 根 = join(夹, '演示项目')
  await mkdir(根)
  t.after(() => rm(夹, { recursive:true, force:true }))
  for (const 键 of ['BLUEPRINT_DATA_HOME', 'BLUEPRINT_MASTERS_DIR', 'BLUEPRINT_TEMPLATES_DIR', 'BLUEPRINT_TEMPLATE_DRAFTS_DIR']) {
    const 旧 = process.env[键]
    process.env[键] = join(夹, 键)
    await mkdir(process.env[键])
    t.after(() => { if (旧 === undefined) delete process.env[键]; else process.env[键] = 旧 })
  }
  return 根
}
const 回应 = (_, code, body) => ({ code, body })
const 请求 = 参数 => 大师HTTP(回应)(Object.assign(Readable.from([JSON.stringify({ 动作:'存', ...参数 })]), { method:'POST' }), {})

test('新建节点不会覆盖无法解析的旧文件，已有卡用实际目录保存', async t => {
  await 隔离(t)
  const 夹 = join(process.env.BLUEPRINT_MASTERS_DIR, '旧文件夹')
  const 文件 = join(夹,'MASTER.md')
  await mkdir(夹)
  await writeFile(文件,'旧格式待修复')
  assert.throws(() => 存大师({ 名:'旧文件夹', 自动:true, 岗位页:'尝试保存' }), /同名/)
  assert.equal(await readFile(文件,'utf8'),'旧格式待修复')
  await writeFile(文件,'---\nname: 项目预算\n---\n\n准备预算')
  const 改 = 存大师({ 原名:'项目预算', 名:'项目预算', 自动:true, 岗位页:'检查预算' })
  assert.equal(改.夹,夹)
  assert.equal(大师Of(改.名).岗位页, '检查预算')
})

test('节点自动保存合并连续编辑，拒绝覆盖另一窗口保存的岗位页', async t => {
  await 隔离(t)
  const 名 = '项目排期'
  const 初 = (await 请求({ 名, 岗位页:'先了解工期', 自动:true })).body.value.大师
  assert.ok(初.岗位指纹)
  const 写入 = (基于, 岗位页) => 请求({ 原名:名, 名, 岗位页, 基于, 自动:true })
  const 中 = (await 写入(初.岗位指纹, '先了解截止日期')).body.value.大师
  assert.notEqual(中.岗位指纹, 初.岗位指纹)
  assert.equal((await 写入(初.岗位指纹, '这是另一个窗口的编辑')).code, 409)
  assert.equal((await 写入(中.岗位指纹, '先了解工期和人手')).code, 200)
  const 大 = 大师Of(名)
  assert.equal(大.岗位页, '先了解工期和人手')
  const { 根 } = 版本库(大.夹)
  assert.equal(本地历史(根).length, 1)
  assert.equal((await 请求({ 名, 原名:名, 岗位页:大.岗位页 })).code, 200)
  assert.equal(本地历史(根).length, 1)
  恢复快照(大, 历史源(大, 本地历史(根)[0]), false)
  assert.equal(大师Of(名).岗位页, 初.岗位页)
  assert.equal((await 写入(岗位指纹(大师Of(名)), '字'.repeat(20001))).code, 400)
})

test('节点插槽和基础信息独立校验，改名仍能从旧项目解析，历史可恢复全部内容', async t => {
  await 隔离(t)
  const 名 = '项目排期'
  const 初 = 存大师({ 名, 岗位页:'先了解工期' })
  const { id } = 版本库(初.夹)
  const 基于 = 岗位指纹(初)
  const 写 = await 大师插槽动作({ 大师:名, 动作:'新条', 标题:'时间表', 时刻:'start', 文字:'开工先确认预算', 基于:大师插槽视图(名).插槽指纹 })
  const 改 = { 大师:名, 动作:'改条', 插件:写.结果.插件, 标题:'时间和成本', 自动:true, 基于:写.插槽指纹 }
  const 变 = await 大师插槽动作(改)
  assert.notEqual(变.插槽指纹, 写.插槽指纹)
  await assert.rejects(大师插槽动作(改), { 码:409 })
  const 更 = 存大师({ 原名:名, 名, 岗位页:'评估工期与成本', 基于 })
  const 新 = 存大师({ 原名:名, 名:'产品排期', 岗位页:更.岗位页, 基于:岗位指纹(更) })
  const 现 = 存大师({ 原名:新.名, 名:'产品规划', 岗位页:新.岗位页 })
  assert.equal(版本库(现.夹).id, id)
  assert.equal(大师Of(名).名, 现.名)
  assert.equal(大师Of(新.名).名, 现.名)
  assert.ok(线Of({ 类型:'专家', 专家:名, 编号:'0' }).includes('master:' + 现.名))
  assert.equal(大师插槽视图(名).插槽指纹, 变.插槽指纹)
  assert.throws(() => 存大师({ 名 }), /旧名称/)
  assert.throws(() => 删大师(名), /没有大师/)
  assert.throws(() => 存大师({ 原名:名, 名, 基于, 自动:true }), { 码:409 })
  const 历史 = 版本列表(现, false).history
  恢复快照(现, 历史源(现, 历史.at(-1).key), false)
  assert.equal(大师Of(名).岗位页, 初.岗位页)
  assert.equal(大师插槽视图(名).插槽指纹, '')
  删大师(现.名)
  assert.equal(大师Of(名), null)
  恢复大师(回收大师们().find(x => x.名 === 现.名).回收键)
  assert.equal(大师Of(名).名, 现.名)
})

test('项目右键可回看添加自定义节点当时的版本，换成普通节点后清除来源', async t => {
  const 根 = await 隔离(t)
  const 库 = 开信息库(根, { 新建:true, 项目名:'产品原型' })
  await 初始化项目名称(根, '产品原型')
  const http = 平台HTTP(回应, { projectRootOf:async () => 根 })
  const 来源 = async 号 => {
    const { code, body } = await http({ method:'GET', url:'/studio/api/platform?' + new URLSearchParams({ 项目:根, 来源节点:号 }) }, {})
    assert.equal(code, 200)
    return body.value
  }
  try {
    const 名 = '原型测试'
    const 大 = 存大师({ 名, 岗位页:'报告问题' })
    const { 编号 } = await 节点动作(根, { 动作:'加节点', 类型:'专家', 名字:'测试', 大师:名 })
    const 原 = await 来源(编号)
    assert.equal(原.name, 名)
    assert.equal(原.id, 版本库(大.夹).id)
    assert.deepEqual(版本列表(大, false).history.find(x => x.key === 原.key).projects, ['产品原型'])
    存大师({ 原名:名, 名:'快速测试', 岗位页:'报告问题和建议' })
    assert.deepEqual(await 来源(编号), 原)
    assert.equal(节点Of(库, 编号).专家, 名)
    await 节点动作(根, { 动作:'改节点', 编号, 类型:'普通', 大师:null })
    assert.equal(await 来源(编号), null)
  } finally { 关信息库(根) }
})

test('编辑图纸时使用节点不会把工作草稿列作使用项目', async t => {
  await 隔离(t)
  const 根 = join(process.env.BLUEPRINT_TEMPLATE_DRAFTS_DIR, '图纸草稿-' + randomUUID())
  await mkdir(根)
  开信息库(根, { 新建:true })
  try {
    const 大 = 存大师({ 名:'工程核验', 岗位页:'核验工程' })
    await 节点动作(根, { 动作:'加节点', 类型:'专家', 名字:'核验', 大师:大.名 })
    assert.equal(版本列表(大, false).history.length, 0)
  } finally { 关信息库(根) }
})
