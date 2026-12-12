import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 技能根们, 扫技能, 接插件技能, 改开关, 读技能头, 项目根Of } from './src/技能总表.js'

const 技能 = (名, 说, 多 = '') => `---\nname: ${名}\ndescription: ${说}\n${多}---\n正文 ${名}\n`

async function 环境(t) {
  const 根 = await mkdtemp(join(tmpdir(), 'bp-skills-'))
  t.after(() => rm(根, { recursive: true, force: true }))
  const 原 = process.env.BLUEPRINT_SKILLS_DIR
  process.env.BLUEPRINT_SKILLS_DIR = join(根, 'dsh', 'skills')
  t.after(() => { if (原 === undefined) delete process.env.BLUEPRINT_SKILLS_DIR; else process.env.BLUEPRINT_SKILLS_DIR = 原 })
  const 放 = async (夹, 名, 文) => { await mkdir(join(夹, 名), { recursive: true }); await writeFile(join(夹, 名, 'SKILL.md'), 文) }
  return { 根, 放, env: { DSH_AGENTS_HOME: join(根, 'agents') } }
}

test('照 dsh 的先后扫：项目 .dsh → 项目 .agents → ~/.dsh → ~/.agents，同名先到的赢，标上来源', async t => {
  const { 根, 放, env } = await 环境(t)
  const 项目 = join(根, 'repo', '蓝图')
  await mkdir(join(根, 'repo', '.git'), { recursive: true })
  await mkdir(项目, { recursive: true })
  assert.equal(项目根Of(项目), join(根, 'repo'), '项目根是含 .git 的那一层')
  await 放(join(根, 'repo', '.dsh', 'skills'), 'a', 技能('a', '项目的 a'))
  await 放(join(根, 'repo', '.agents', 'skills'), 'b', 技能('b', '项目 agents 的 b'))
  await 放(join(根, 'dsh', 'skills'), 'a', 技能('a', '用户的 a，被项目的盖住'))
  await 放(join(根, 'dsh', 'skills'), 'c', 技能('c', '用户的 c', 'disable-model-invocation: true\n'))
  await 放(join(根, 'agents', 'skills'), 'd', 技能('d', 'agents 的 d'))
  await writeFile(join(根, 'agents', 'skills', 'e.md'), 技能('e', '平铺的 e'))
  await 放(join(根, 'dsh', 'skills'), '.system', 技能('s', '系统的不列'))
  await 放(join(根, 'dsh', 'skills'), 'bad', '---\nname: bad\n---\n没有说明\n')
  const 行们 = await 扫技能(技能根们({ 项目, env, home: 根 }))
  assert.deepEqual(行们.map(r => [r.名, r.来源, r.开]), [
    ['a', 'project-dsh', true], ['b', 'project-agents', true], ['c', 'user-dsh', false], ['d', 'user-agents', true], ['e', 'user-agents', true]])
  assert.equal(行们[0].说, '项目的 a')
  assert.ok(行们.every(r => r.可改 && r.文件.endsWith('.md')))
  const 没项目 = await 扫技能(技能根们({ env, home: 根 }))
  assert.deepEqual(没项目.map(r => r.名), ['a', 'c', 'd', 'e'], '没给项目就只有用户那两处')
})

test('链接进来的技能文件夹也认（npx skills 之类常这么装）', async t => {
  const { 根, 放, env } = await 环境(t)
  await 放(join(根, 'store'), 'linked', 技能('linked', '链接来的'))
  await mkdir(join(根, 'agents', 'skills'), { recursive: true })
  await symlink(join(根, 'store', 'linked'), join(根, 'agents', 'skills', 'linked'))
  assert.deepEqual((await 扫技能(技能根们({ env, home: 根 }))).map(r => r.名), ['linked'])
})

test('多行 YAML 的说明照样读出来', () => {
  assert.equal(读技能头('---\nname: x\ndescription: >\n  第一行\n  第二行\n---\n')?.description, '第一行 第二行\n')
  assert.equal(读技能头('没有开头'), null)
})

test('插件带的技能接在后面：文件里有同名的不重复，插件的不能改', () => {
  const 行们 = [{ 名: 'a', 说: '文件的', 开: true, 文件: '/x/a/SKILL.md', 来源: 'user-dsh', 可改: true }]
  const 合 = 接插件技能(行们, [
    { name: 'a', description: '插件的 a', invocation: { modelInvocable: true }, source: 'bundled', provider: 'p' },
    { name: 'docx', description: 'Word', invocation: { modelInvocable: false }, source: 'bundled', provider: 'dsh-office', path: '/pkg/docx/SKILL.md' },
    { name: 'badge', description: '徽章', invocation: { modelInvocable: true }, source: 'runtime', provider: 'runtime' },
  ])
  assert.deepEqual(合.map(r => [r.名, r.来源, r.可改, r.开]), [['a', 'user-dsh', true, true], ['badge', 'runtime', false, true], ['docx', 'bundled', false, false]])
  assert.equal(合.find(r => r.名 === 'badge').文件, 'plugin:runtime/badge')
})

test('拨开关只动那一行', () => {
  const 文 = '---\r\nname: a\r\ndescription: 说\r\n---\r\n正文\r\n'
  const 关 = 改开关(文, false)
  assert.equal(关, '---\r\nname: a\r\ndescription: 说\r\ndisable-model-invocation: true\r\n---\r\n正文\r\n')
  assert.equal(改开关(关, true), 文)
  assert.equal(改开关('没有开头', false), null)
})
