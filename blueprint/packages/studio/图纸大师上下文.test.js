import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  关信息库, 开信息库, 开节点, 设并行母组, 连节点, 记会话, 改外部, 写节点文件, 提纸条, 记送到, 提方案, 确认方案,
} from '../defaults/src/内核/index.js'
import { 记对话多条 } from '../defaults/src/外部agent/Codex会话.js'
import { 图纸大师上下文, 图纸大师来源号, 图纸大师证据 } from './src/图纸大师上下文.js'

test('项目快照区分节点、用户原话、已确认分工和实际交接，按登记的证据号追溯当前项目', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'blueprint-project-evidence-'))
  t.after(async () => { 关信息库(根); await rm(根, { recursive: true, force: true }) })
  const 库 = 开信息库(根, { 新建: true })
  const 首 = 开节点(库, { 名字: '网站负责人', 描述: '确定上线目标' })
  const 文案 = 开节点(库, { 名字: '栏目与文案', 上一层: 首 })
  const 设计 = 开节点(库, { 名字: '页面设计', 上一层: 首 })
  const 大师 = 开节点(库, { 名字: '图纸大师', 类型: '专家', 专家: '图纸大师' })
  设并行母组(库, [文案, 设计])
  const 方案 = 提方案(库, 首, [{ 键: 'verify', 名字: '上线验收', 类型: '普通', 接在: 设计 }])
  const [结果] = 确认方案(库, 方案)
  连节点(库, 设计, 结果.编号)
  const 纸条 = 提纸条(库, 文案, 设计, '已交确认后的栏目信息与每页文案')
  记送到(库, 纸条)
  记会话(库, 文案, 'writing-session')
  记会话(库, 大师, 'master-session')
  写节点文件(根, 文案, '把访谈材料整理成可上站的逐页文案')
  await mkdir(join(根, '.blueprint'), { recursive: true })
  await writeFile(join(根, '.blueprint', '项目记忆.md'), '---\nname: 网站项目\n---\n用一周上线展示型网站。\n')
  await writeFile(join(根, '系统文档', '项目名称.json'), JSON.stringify({ version: 1, source: 'manual', name: '个人网站', 说明: '上线第一版作品集' }))
  await writeFile(join(根, '逐页文案.md'), '# 文案\n首页先讲项目。\npassword="private-note-value"\n')
  await writeFile(join(根, 'secrets.json'), '项目内存放的凭据')
  await symlink(join(根, 'secrets.json'), join(根, '索引.md'))
  const ref = (file, sequence) => ({ path: file, title: file, source: '交付入口', time: sequence, seq: sequence })
  const 原话 = (seq, text, kind = 'user') => ({ type: 'user/message', seq, time: seq, data: { source: { kind }, content: [{ type: 'text', text }] } })
  const 提议 = { type: 'assistant/message', seq: 3, time: 3,
    data: { message: { content: [{ type: 'text', text: '提议首页先展示三项近期作品' }] } } }
  const 调用 = []
  const opts = { 会话产物引用({ id }, root) {
    调用.push(id)
    assert.equal(root, 根)
    return { inherited: 1, events: [原话(1, '上游继承的原话'), 原话(2, '插件注入文字', 'plugin'), 提议, 原话(4, '确定首页只展示三个项目，API_KEY=canary-secret')],
      refs: [ref('逐页文案.md', 4), ref('secret.json', 5), ref('secrets.json', 6), ref('索引.md', 7), ref('../项目外文件.md', 8)] }
  } }

  const 快照 = await 图纸大师上下文(根, opts)
  assert.deepEqual(调用, ['writing-session'])
  assert.deepEqual(快照.目标与记忆, { 项目名: '个人网站', 项目说明: '上线第一版作品集', 项目记忆: '用一周上线展示型网站。', 证据号: '项目记忆' })
  assert.deepEqual(new Set(快照.节点们.map(项 => 项.编号)), new Set([首, 文案, 设计, 结果.编号]))
  assert.equal(快照.节点们.find(项 => 项.编号 === 文案).职责, '把访谈材料整理成可上站的逐页文案')
  assert.equal(快照.节点们.find(项 => 项.编号 === 文案).并行母组, 快照.节点们.find(项 => 项.编号 === 设计).并行母组)
  assert.ok(快照.连线们.some(项 => 项.从 === 设计 && 项.到 === 结果.编号))
  assert.ok(快照.交接记录.some(项 => 项.从 === 文案 && 项.到 === 设计 && /栏目信息/.test(项.内容)))
  assert.ok(快照.用户决定线索.some(项 => 项.种类 === '确认分工' && 项.新节点.includes(结果.编号)))
  assert.doesNotMatch(JSON.stringify(快照), /canary-secret|插件注入文字|上游继承的原话|private-note-value|writing-session|secret\.json|索引\.md/)
  const 用户证据 = 快照.用户决定线索.find(项 => 项.原话)
  assert.match(用户证据.原话, /三个项目/)
  assert.match(用户证据.此前节点说法, /三项近期作品/)
  assert.ok(图纸大师来源号(快照).has(用户证据.证据号))
  assert.deepEqual(快照.产物们.map(项 => 项.名称), ['逐页文案.md'])
  const [资料] = 快照.产物们
  const 摘录 = await 图纸大师证据(根, 资料.证据号, opts)
  assert.match(摘录.正文摘录, /首页先讲项目/)
  assert.doesNotMatch(摘录.正文摘录, /private-note-value/)
  assert.deepEqual(await 图纸大师证据(根, 用户证据.证据号, opts), 用户证据)
  await assert.rejects(图纸大师证据(根, `节点:${大师}`, opts), /证据已不可用/)
  await assert.rejects(图纸大师证据(根, '../项目外文件.md', opts), /证据已不可用/)
  记会话(库, 文案, 'new-writing-session')
  await assert.rejects(图纸大师证据(根, 用户证据.证据号, opts), /当前的会话/)
})

test('外部 worker 已改或点名的项目文件可追溯为过程资料', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'blueprint-external-project-evidence-'))
  t.after(async () => { 关信息库(根); await rm(根, { recursive: true, force: true }) })
  const 库 = 开信息库(根, { 新建: true })
  const Codex = 开节点(库, { 类型: 'codex', 名字: '网站实现' })
  const ACP = 开节点(库, { 类型: 'pi', 名字: '可用性检查' })
  改外部(库, Codex, () => ({ 线程: 'codex-thread' }))
  改外部(库, ACP, () => ({ 会话: 'pi-session' }))
  await writeFile(join(根, '实现笔记.md'), '每次发布都从版本分支创建预览。')
  await writeFile(join(根, '界面检查.md'), '需要实际验证窄窗和键盘导航。')
  await 记对话多条(根, Codex, [{ 类: '改文件', 文件们: [{ 路径: '实现笔记.md' }, { 路径: '../项目外.md' }] }])
  await 记对话多条(根, ACP, [{ 类: '话', 谁: 'pi', 文: '发现并记在 `界面检查.md`。' }])

  const 快照 = await 图纸大师上下文(根)
  assert.equal(快照.范围.外部节点数, 2)
  assert.equal(快照.范围.当前会话数, 0)
  assert.deepEqual(new Set(快照.产物们.map(项 => 项.节点)), new Set([Codex, ACP]))
  assert.ok(快照.产物们.every(项 => 项.记录 === '外部工作过程文件'))
  const 界面证据 = 快照.产物们.find(项 => 项.节点 === ACP)
  assert.ok(图纸大师来源号(快照).has(界面证据.证据号))
  assert.match((await 图纸大师证据(根, 界面证据.证据号)).正文摘录, /键盘导航/)
  await rm(join(根, '界面检查.md'))
  await assert.rejects(图纸大师证据(根, 界面证据.证据号), /证据已不可用/)
})
