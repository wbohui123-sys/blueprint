import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 开信息库, 关信息库, 改节点, 并行母组Of, 根们, 节点们, 节点文件 } from '../defaults/src/内核/index.js'
import { 存图成模板, 规整节点们 } from '../host/src/模板.js'
import { 打开提炼草稿, 选提炼草稿目录 } from './src/图纸大师草稿.js'
import { 打开文件夹 } from './src/新项目.js'
import { 读项目名称 } from './src/借来的/项目名称.js'

async function 临时模板目录(t) {
  const 模板目录 = await realpath(await mkdtemp(join(tmpdir(), 'blueprint-derived-draft-')))
  t.after(() => rm(模板目录, { recursive: true, force: true }))
  return 模板目录
}

function 草稿样本() {
  return {
    id: randomUUID(), 名字: '网站交付图纸', 一句: '从站点结构到体验验收', 待验证: ['还需要用户确认验收条件'],
    节点们: 规整节点们([
      { key: 'lead', name: '项目负责人', description: '确定验收条件。\n向团队交付目标页。' },
      { key: 'content', name: '内容策划', after: 'lead', parallelGroup: 'design-team' },
      { key: 'design', name: '界面设计', after: 'lead', parallelGroup: 'design-team' },
      { key: 'delivery', name: '网站实现', after: 'design', description: '接过文案和设计稿。' },
    ]),
  }
}

test('并发打开只安放一次，草稿可继续编辑并保存为个人模板', async t => {
  const 模板目录 = await 临时模板目录(t), 草稿 = 草稿样本()
  let 打开几次 = 0
  const 打开项目 = async 路径 => { 打开几次++; return 打开文件夹(路径) }
  const 入口 = { 模板目录, 打开项目 }
  const [第一次, 同时] = await Promise.all([打开提炼草稿(草稿, 入口), 打开提炼草稿(草稿, 入口)])
  assert.deepEqual(第一次, 同时)
  assert.equal(打开几次, 1)
  assert.equal(第一次.模板草稿.原名, '')
  assert.deepEqual(第一次.模板草稿.待验证, 草稿.待验证)
  assert.equal((await 读项目名称(第一次.路径)).name, 草稿.名字)

  const 库 = 开信息库(第一次.路径)
  t.after(() => 关信息库(第一次.路径))
  const [根] = 根们(库), 们 = 节点们(库)
  assert.equal(们.length, 4)
  assert.ok(们.every(节 => 节.类型 === '普通' && !节.会话))
  assert.match(节点文件(第一次.路径, 根.编号), /^确定验收条件。\n向团队交付目标页。$/)
  const [内容, 界面] = ['内容策划', '界面设计'].map(名字 => 们.find(节 => 节.名字 === 名字))
  assert.ok(并行母组Of(库, 内容.编号))
  assert.equal(并行母组Of(库, 内容.编号), 并行母组Of(库, 界面.编号))

  改节点(库, 根.编号, { 名字: '修改后的负责人' })
  assert.equal((await 打开提炼草稿(草稿, 入口)).路径, 第一次.路径)
  assert.equal(打开几次, 1)
  assert.equal(根们(库)[0].名字, '修改后的负责人')

  const 旧用户模板夹 = process.env.BLUEPRINT_TEMPLATES_DIR
  process.env.BLUEPRINT_TEMPLATES_DIR = join(模板目录, '个人模板')
  t.after(() => {
    if (旧用户模板夹 === undefined) delete process.env.BLUEPRINT_TEMPLATES_DIR
    else process.env.BLUEPRINT_TEMPLATES_DIR = 旧用户模板夹
  })
  const 保存后 = 存图成模板(第一次.路径, { 名: 草稿.名字, 一句: 草稿.一句 })
  assert.equal(保存后.节点们[0].名字, '修改后的负责人')
  assert.equal(保存后.节点们.length, 4)
  assert.deepEqual(await readdir(保存后.夹), ['TEMPLATE.yaml'])
  assert.doesNotMatch(await readFile(join(保存后.夹, 'TEMPLATE.yaml'), 'utf8'), /还需要用户确认验收条件/)
})

test('打开失败清理自己的临时目录，重试可恢复，已有目录不覆盖', async t => {
  const 模板目录 = await 临时模板目录(t), 草稿 = 草稿样本()
  await assert.rejects(打开提炼草稿(草稿, { 模板目录, 打开项目: async 路径 => {
    await 打开文件夹(路径)
    throw new Error('测试失败')
  } }), /测试失败/)
  assert.deepEqual(await readdir(选提炼草稿目录(模板目录)), [])

  const 之前的目录 = join(选提炼草稿目录(模板目录), 草稿.id)
  await mkdir(之前的目录)
  const 用户文件 = join(之前的目录, '用户的草稿.md')
  await writeFile(用户文件, '用户的草稿')
  await assert.rejects(打开提炼草稿(草稿, { 模板目录, 打开项目: 打开文件夹 }), /目录已被占用/)
  assert.equal(await readFile(用户文件, 'utf8'), '用户的草稿')

  const 新的 = await 打开提炼草稿({ ...草稿, id: randomUUID() }, { 模板目录, 打开项目: 打开文件夹 })
  assert.equal((await 读项目名称(新的.路径)).name, 草稿.名字)
  assert.equal(await readFile(用户文件, 'utf8'), '用户的草稿')
  await assert.rejects(打开提炼草稿({ ...草稿, id: '../外部目录' }, { 模板目录, 打开项目: 打开文件夹 }), /无法识别/)
})
