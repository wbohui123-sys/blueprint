// 模板（11-22 主页讨论）：一棵树存成模板、带上用户自己的大师卡；再用它开出一棵新的树，全部停着、根在最上面一排；已有的大师卡不覆盖。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 存大师, 大师们, 删大师 } from './src/大师.js'
import { 模板们, 存成模板, 存图成模板, 用模板, 删模板, 规整节点们, 自带模板夹 } from './src/模板.js'
import { 开信息库, 关信息库, 开节点, 删节点, 节点Of, 根们, 下一层们, 节点文件, 写节点文件 } from '../defaults/src/内核/index.js'

async function 环境(t) {
  const 夹们 = {}
  for (const [键, 变量] of [['大师', 'BLUEPRINT_MASTERS_DIR'], ['模板', 'BLUEPRINT_TEMPLATES_DIR']]) {
    夹们[键] = await mkdtemp(join(tmpdir(), 'bp-' + 键 + '-'))
    const 原 = process.env[变量]
    process.env[变量] = 夹们[键]
    t.after(() => { if (原 === undefined) delete process.env[变量]; else process.env[变量] = 原; return rm(夹们[键], { recursive: true, force: true }) })
  }
  const 新根 = async () => {
    const 根 = await mkdtemp(join(tmpdir(), 'bp-tpl-project-'))
    t.after(() => { 关信息库(根); return rm(根, { recursive: true, force: true }) })
    return 根
  }
  return { 夹们, 新根 }
}

test('模板：存一棵树（带用户的大师卡、不带自带的），再用它开一棵新的树', async t => {
  const { 夹们, 新根 } = await 环境(t)
  存大师({ 名: '建模师', 一句: '做模型', 岗位页: '原来的岗位页' })
  const 根 = await 新根()
  const 库 = 开信息库(根, { 新建: true })
  const 头 = 开节点(库, { 类型: '专家', 名字: 'plan', 专家: 'plan', 描述: '商量做什么' })
  开节点(库, { 类型: '专家', 名字: '建模', 专家: '建模师', 描述: '做模型', 上一层: 头 })
  const 程序 = 开节点(库, { 类型: 'claude-code', 名字: '程序', 上一层: 头 })
  开节点(库, { 名字: '关卡', 上一层: 程序 })
  开节点(库, { 名字: '另一棵' })

  assert.throws(() => 存成模板(根, 程序, { 名: '不行' }), /母节点/, '只能从母节点存')
  const 存好 = 存成模板(根, 头, { 名: '游戏开发', 一句: '从零做一个小游戏' })
  assert.deepEqual(存好.节点们.map(x => [x.名字, x.类型, x.大师]), [['plan', '专家', 'plan'], ['建模', '专家', '建模师'], ['程序', 'claude-code', null], ['关卡', '普通', null]])
  assert.deepEqual(存好.大师们, ['建模师'], '用户的卡带上，系统自带的 plan 不带')
  assert.ok(!存好.节点们.some(x => x.名字 === '另一棵'), '只存这一棵')
  assert.throws(() => 存成模板(根, 头, { 名: '游戏开发' }), /已经有/, '同名不覆盖')
  assert.equal(模板们().get('游戏开发')?.层, '用户')

  // 换一台"没有这张卡"的机器：删掉建模师，用模板时装回来；已有同名的不覆盖。
  删大师('建模师')
  const 新 = await 新根()
  const 新库 = 开信息库(新, { 新建: true })
  const 果 = await 用模板(新, '游戏开发')
  assert.equal(根们(新库).length, 1)
  assert.equal(节点Of(新库, 果.编号).名字, 'plan', '根就是先开口的那个')
  assert.equal(节点Of(新库, 果.编号).上一层, null)
  assert.deepEqual(下一层们(新库, 果.编号).map(x => x.名字), ['建模', '程序'])
  assert.equal(果.编号们.length, 4)
  assert.equal(大师们().get('建模师')?.岗位页, '原来的岗位页', '带来的卡装回来了')
  assert.match(节点文件(新, 果.编号), /商量做什么/, '写给节点的那份先放这个位置的描述')
  assert.ok(!existsSync(join(新, '.blueprint', '节点', 果.编号们[3] + '.md')) || 节点文件(新, 果.编号们[3]) === '', '没描述的不写')

  存大师({ 原名: '建模师', 名: '建模师', 一句: '改过的', 岗位页: '我自己改过' })
  await 用模板(新, '游戏开发')
  assert.equal(大师们().get('建模师')?.岗位页, '我自己改过', '已有的大师卡不覆盖')
  assert.equal(根们(新库).length, 2, '再用一次就是又一棵新树')

  const yaml = await readFile(join(夹们.模板, '游戏开发', 'TEMPLATE.yaml'), 'utf8')
  assert.match(yaml, /summary: 从零做一个小游戏/)
  删模板('游戏开发')
  assert.equal(模板们().has('游戏开发'), false)
})

test('模板的树：只能一个根、接得上、不成圈、专家要有大师', () => {
  assert.throws(() => 规整节点们([]), /一个节点都没有/)
  assert.throws(() => 规整节点们([{ key: 'a', name: 'A' }, { key: 'b', name: 'B' }]), /只能有一个/)
  assert.throws(() => 规整节点们([{ key: 'a', name: 'A' }, { key: 'b', name: 'B', after: 'x' }]), /没有它/)
  assert.throws(() => 规整节点们([{ key: 'a', name: 'A', type: '专家' }]), /哪位大师/)
  assert.throws(() => 规整节点们([{ key: 'a', name: 'A', type: 'plan' }]), /不认识/)
  assert.deepEqual(规整节点们([{ key: 'b', name: 'B', after: 'a' }, { key: 'a', name: 'A' }]).map(x => x.键), ['a', 'b'], '根排最前')
})

test('编辑模板那张蓝图上的保存（11-24）：图上只能一棵；名字没换就覆盖，换了名字删掉原来那个；改系统自带的存成一份同名的用户模板', async t => {
  const { 夹们, 新根 } = await 环境(t)
  const 根 = await 新根()
  const 库 = 开信息库(根, { 新建: true })
  assert.throws(() => 存图成模板(根, { 名: '空的' }), /还没有节点/)
  const 头 = 开节点(库, { 名字: '总策划' })
  开节点(库, { 名字: '玩法', 上一层: 头 })
  const 另 = 开节点(库, { 名字: '另一棵' })
  assert.throws(() => 存图成模板(根, { 名: '两棵' }), /2 棵/)
  删节点(库, 另)
  存图成模板(根, { 名: '小游戏', 一句: '一' })
  assert.throws(() => 存图成模板(根, { 名: '小游戏' }), /已经有/, '新建的撞了名字不悄悄覆盖')
  开节点(库, { 名字: '程序', 上一层: 头 })
  存图成模板(根, { 名: '小游戏', 一句: '二', 原名: '小游戏' })
  assert.equal(模板们().get('小游戏').节点们.length, 3, '同名覆盖')
  存图成模板(根, { 名: '小游戏二', 原名: '小游戏' })
  assert.ok(!existsSync(join(夹们.模板, '小游戏')) && existsSync(join(夹们.模板, '小游戏二')), '换了名字：原来那个删掉')
  存图成模板(根, { 名: '个人网站开发（示例）', 原名: '个人网站开发（示例）' })
  assert.equal(模板们().get('个人网站开发（示例）').层, '用户', '改自带的：存一份同名的用户模板，用户的优先')
  删模板('个人网站开发（示例）')
  assert.equal(模板们().get('个人网站开发（示例）').层, '自带', '删掉自己那份，自带的回来')
  删模板('个人网站开发（示例）')
  assert.equal(模板们().has('个人网站开发（示例）'), false, '删自带的（11-25）：在这台电脑上藏起来')
  assert.ok(existsSync(join(自带模板夹, '个人网站开发（示例）', 'TEMPLATE.yaml')), '仓库里那份不动')
  存图成模板(根, { 名: '个人网站开发（示例）' })
  assert.equal(模板们().get('个人网站开发（示例）').层, '用户', '存一个同名的，它又出来')
})

test('写给节点的话整段存进模板（11-24 修：原来只存卡上那一行）；开出来卡上一行、节点文件整段', async t => {
  const { 新根 } = await 环境(t)
  const 根 = await 新根()
  const 库 = 开信息库(根, { 新建: true })
  const 头 = 开节点(库, { 名字: '总策划', 描述: '第一行' })
  const 整段 = '第一行\n第二行：规则写到不会有两种理解\n第三行：数值放进表里'
  写节点文件(根, 头, 整段)
  存图成模板(根, { 名: '整段' })
  assert.equal(模板们().get('整段').节点们[0].描述, 整段)
  const 新 = await 新根(); 开信息库(新, { 新建: true })
  const { 编号 } = await 用模板(新, '整段')
  assert.equal(节点Of(开信息库(新), 编号).描述, '第一行')
  assert.equal(节点文件(新, 编号), 整段)
})

test('预览上改过再开（12-02）：改名、加、删、挪都照预览那份建；没写描述的照模板里同一个键补整段；可以好几个根；回 键→编号 的对照', async t => {
  const { 新根 } = await 环境(t)
  const 根 = await 新根()
  开信息库(根, { 新建: true })
  const { 规整预览节点们 } = await import('./src/模板.js')
  const 模 = { 节点们: [{ 键: 'N0', 描述: '第一行\n后面一整段' }, { 键: 'N1', 描述: '玩法' }] }
  const 排 = 规整预览节点们([
    { 键: 'N1', 名字: '玩法（改了名）', 类型: '普通', 接在: 'N0' },
    { 键: 'N0', 名字: '总策划', 类型: '普通' },
    { 键: 'new1', 名字: '新加的第一层', 类型: '普通', 描述: '我写的' },
  ], 模)
  assert.deepEqual(排.map(x => [x.键, x.接在]), [['N0', null], ['N1', 'N0'], ['new1', null]], '照树的先后，允许两个根')
  assert.equal(排[0].描述, '第一行\n后面一整段', '没写描述的照模板补整段')
  assert.equal(排[2].描述, '我写的')
  assert.throws(() => 规整预览节点们([{ 键: 'a', 名字: 'x', 类型: '专家' }], 模), /要写哪位大师/)
  assert.throws(() => 规整预览节点们([{ 键: 'a', 名字: 'x', 接在: 'b' }], 模), /可预览里没有它/)
  assert.throws(() => 规整预览节点们([{ 键: 'a', 名字: 'x', 接在: 'b' }, { 键: 'b', 名字: 'y', 接在: 'a' }], 模), /圈|接不到/)
})
