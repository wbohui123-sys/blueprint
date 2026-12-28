// 模板（11-22 主页讨论）：一棵树存成模板、带上用户自己的大师卡；再用它开出一棵新的树，全部停着、根在最上面一排；已有的大师卡不覆盖。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, readFile } from 'node:fs/promises'
import { existsSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 存大师, 大师们, 删大师 } from './src/大师.js'
import { 模板们, 模板行, 存成模板, 存图成模板, 用模板, 删模板, 规整节点们, 自带模板夹, 回收模板们, 恢复模板 } from './src/模板.js'
import { 并行母组Of, 连线们, 连节点, 卡片偏移, 设卡片偏移, 节点模型, 设节点模型, 改外部 } from '../defaults/src/内核/节点.js'
import { 开信息库, 关信息库, 开节点, 删节点, 节点Of, 根们, 下一层们, 节点文件, 写节点文件, 项目信息, 记项目信息 } from '../defaults/src/内核/index.js'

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

test('模板继承项目方向，修改、另存、从预览创建和向已有项目追加各自独立', async t => {
  const { 新根 } = await 环境(t)
  const 根 = await 新根(), 库 = 开信息库(根, { 新建: true })
  const 头 = 开节点(库, { 名字: '起点' })
  记项目信息(库, '图纸方向', '竖')
  const 模板 = 存成模板(根, 头, { 名: '网站规划', 默认方向: '横' })
  assert.equal(模板行(模板).图纸方向, '竖')
  const 草稿 = await 新根(), 草稿库 = 开信息库(草稿, { 新建: true })
  await 用模板(草稿, 模板.名)
  assert.equal(项目信息(草稿库, '图纸方向'), '竖')
  记项目信息(草稿库, '图纸方向', '横')
  const 副本 = 存图成模板(草稿, { 名: '横向规划', 副本来源: 模板.名 })
  assert.equal(副本.图纸方向, '横')
  assert.equal(模板们().get(模板.名).图纸方向, '竖')
  const 新 = await 新根(), 新库 = 开信息库(新, { 新建: true })
  await assert.rejects(用模板(新, 模板.名, { 图纸方向: '斜' }), /方向/)
  await 用模板(新, 模板.名, { 图纸方向: '横' })
  assert.equal(项目信息(新库, '图纸方向'), '横')
  await 用模板(新, 模板.名)
  assert.equal(项目信息(新库, '图纸方向'), '横')
  assert.equal(存图成模板(草稿, { 名: 模板.名, 原名: 模板.名 }).图纸方向, '横')
})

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
  assert.deepEqual(存好.节点们.map(x => [x.名字, x.类型, x.大师]), [['未命名节点', '普通', null], ['建模', '专家', '建模师'], ['程序', 'claude-code', null], ['关卡', '普通', null]])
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
  assert.equal(节点Of(新库, 果.编号).名字, '未命名节点', '原预设名清除')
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
  const [已删] = 回收模板们()
  assert.equal(已删.名, '游戏开发')
  assert.equal(已删.夹, undefined)
  恢复模板(已删.回收键)
  assert.deepEqual(模板们().get('游戏开发').大师们, ['建模师'])
  assert.equal(await readFile(join(夹们.模板, '游戏开发', 'TEMPLATE.yaml'), 'utf8'), yaml)
  assert.throws(() => 恢复模板(已删.回收键), /找不到/)
})

test('回收站按删除记录恢复，同名模板不互相覆盖，示例也进入同一个回收站', async t => {
  const { 新根 } = await 环境(t)
  const 根 = await 新根()
  const 库 = 开信息库(根, { 新建: true })
  开节点(库, { 名字: '起点' })
  存图成模板(根, { 名: '个人图纸', 一句: '第一版' })
  存图成模板(根, { 名: '作品', 原名: '个人图纸', 一句: '第一版' })
  assert.equal(回收模板们().length, 0, '改名不产生回收副本')
  删模板('作品')
  const [第一版] = 回收模板们()
  存图成模板(根, { 名: '作品', 一句: '第二版' })
  assert.throws(() => 恢复模板(第一版.回收键), /同名/)
  assert.equal(模板们().get('作品').一句, '第二版')
  删模板('作品')
  assert.equal(回收模板们().length, 2)
  assert.throws(() => 恢复模板('../作品'), /找不到/)
  恢复模板(第一版.回收键)
  assert.equal(模板们().get('作品').一句, '第一版')
  assert.equal(回收模板们()[0].一句, '第二版')
  const 原名 = '个人网站开发（示例）'
  assert.equal(模板行(模板们().get(原名)).系统, false)
  删模板(原名)
  assert.ok(!模板们().has(原名))
  恢复模板(回收模板们().find(模 => 模.名 === 原名).回收键)
  assert.equal(模板们().get(原名).层, '用户')
})

test('旧版已隐藏的示例进入回收站，已有同名模板保留原内容', async t => {
  const { 夹们 } = await 环境(t)
  const 隐藏 = '3D 游戏开发（示例）', 同名 = '个人网站开发（示例）'
  writeFileSync(join(夹们.模板, '.删掉的.json'), JSON.stringify([隐藏]))
  await mkdir(join(夹们.模板, 同名))
  writeFileSync(join(夹们.模板, 同名, 'TEMPLATE.yaml'), JSON.stringify({
    name: 同名, nodes: [{ key: 'root', name: '之前改过的节点' }],
  }))
  assert.ok(!模板们().has(隐藏))
  assert.equal(模板们().get(同名).节点们[0].名字, '之前改过的节点')
  const [回收件] = 回收模板们()
  assert.equal(回收件.名, 隐藏)
  assert.equal(回收件.系统, false)
  恢复模板(回收件.回收键)
  assert.equal(模板们().get(隐藏).夹, join(夹们.模板, 隐藏))
  assert.deepEqual(回收模板们(), [])
})

test('模板的树：只能一个根、接得上、不成圈、专家要有大师', () => {
  assert.throws(() => 规整节点们([]), /一个节点都没有/)
  assert.throws(() => 规整节点们([{ key: 'a', name: 'A' }, { key: 'b', name: 'B' }]), /只能有一个/)
  assert.throws(() => 规整节点们([{ key: 'a', name: 'A' }, { key: 'b', name: 'B', after: 'x' }]), /没有它/)
  assert.throws(() => 规整节点们([{ key: 'a', name: 'A', type: '专家' }]), /哪位大师/)
  assert.throws(() => 规整节点们([{ key: 'a', name: 'A', type: 'plan' }]), /不认识/)
  assert.deepEqual(规整节点们([{ key: 'b', name: 'B', after: 'a' }, { key: 'a', name: 'A' }]).map(x => x.键), ['a', 'b'], '根排最前')
})

test('保存并复用带并行母组的模板，每次应用都生成独立的新组，嵌套关系延续', async t => {
  const { 新根 } = await 环境(t)
  const 根 = await 新根(), 库 = 开信息库(根, { 新建: true })
  const 策划 = 开节点(库, { 名字: '策划' })
  const 子们 = ['关卡', '玩法', '美术', '技术'].map(名字 => 开节点(库, { 名字, 上一层: 策划 }))
  const 并行 = 开节点(库, { 名字: '并行策划', 插在前面: 子们[1] })
  const 场景 = 开节点(库, { 名字: '场景', 上一层: 子们[2] })
  const 并行美术 = 开节点(库, { 名字: '并行美术', 插在前面: 场景 })
  const 模 = 存图成模板(根, { 名: '并行分工' })
  const 行 = 模板行(模)
  assert.equal(行.节点们.filter(x => x.并行母组).length, 4)
  const 新根目录 = await 新根(), 新库 = 开信息库(新根目录, { 新建: true })
  const 第一 = (await 用模板(新根目录, 模.名)).键们
  const 第二 = (await 用模板(新根目录, 模.名, { 节点们: 行.节点们, 连线们: 连线们(库) })).键们
  for (const 映射 of [第一, 第二]) {
    const 组 = 并行母组Of(新库, 映射[策划])
    assert.ok(组)
    assert.equal(组, 并行母组Of(新库, 映射[并行]))
    for (const 线 of 连线们(库)) assert.ok(连线们(新库).some(x => x.从 === 映射[线.从] && x.到 === 映射[线.到]))
    const 新子 = 开节点(新库, { 名字: '新图层', 上一层: 映射[并行美术] })
    assert.deepEqual(连线们(新库).filter(x => x.到 === 新子).map(x => x.从).sort(), [映射[子们[2]], 映射[并行美术]].sort())
  }
  assert.notEqual(并行母组Of(新库, 第一[策划]), 并行母组Of(新库, 第二[策划]))
  删节点(库, 并行)
  const 删后 = 存图成模板(根, { 名: '调整后分工' })
  assert.equal(删后.节点们.find(x => x.键 === 策划).并行母组, undefined)
})

test('模板保存只接受一张协作图，示例可以原地修改、改名和删除', async t => {
  const { 夹们, 新根 } = await 环境(t)
  const 根 = await 新根()
  const 库 = 开信息库(根, { 新建: true })
  assert.throws(() => 存图成模板(根, { 名: '空的' }), /还没有节点/)
  const 头 = 开节点(库, { 名字: '总策划' })
  开节点(库, { 名字: '玩法', 上一层: 头 })
  const 另 = 开节点(库, { 名字: '另一棵' })
  assert.throws(() => 存图成模板(根, { 名: '两棵' }), /多组未连接/)
  删节点(库, 另)
  存图成模板(根, { 名: '小游戏', 一句: '一' })
  assert.throws(() => 存图成模板(根, { 名: '小游戏' }), /已经有/, '新建的撞了名字不悄悄覆盖')
  开节点(库, { 名字: '程序', 上一层: 头 })
  存图成模板(根, { 名: '小游戏', 一句: '二', 原名: '小游戏' })
  assert.equal(模板们().get('小游戏').节点们.length, 3, '同名覆盖')
  存图成模板(根, { 名: '小游戏二', 原名: '小游戏' })
  assert.ok(!existsSync(join(夹们.模板, '小游戏')) && existsSync(join(夹们.模板, '小游戏二')), '换了名字：原来那个删掉')
  const 示例 = '个人网站开发（示例）', 改名 = '我的网站模板'
  assert.equal(模板们().get(示例).夹, join(夹们.模板, 示例))
  存图成模板(根, { 名: 示例, 原名: 示例, 一句: '已经编辑' })
  assert.equal(模板们().get(示例).一句, '已经编辑')
  存图成模板(根, { 名: 改名, 原名: 示例 })
  assert.ok(!模板们().has(示例))
  删模板(改名)
  assert.ok(!模板们().has(改名) && !模板们().has(示例))
  const [回收件] = 回收模板们()
  assert.equal(回收件.名, 改名)
  assert.ok(existsSync(join(自带模板夹, 示例, 'TEMPLATE.yaml')))
  存图成模板(根, { 名: 示例 })
  assert.equal(模板们().get(示例).节点们[0].名字, '总策划')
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

test('图纸改名后仍可恢复旧结构和附卡，使用时不覆盖本机节点', async t => {
  const { 版本操作 } = await import('../studio/src/版本发布.js')
  const { 新根 } = await 环境(t)
  const 根 = await 新根(), 库 = 开信息库(根, { 新建: true })
  存大师({ 名:'场景设计', 岗位页:'旧版岗位' })
  const 头 = 开节点(库,{ 类型:'专家', 名字:'主创', 专家:'场景设计' })
  存成模板(根,头,{ 名:'第一份草稿', 一句:'一人' })
  开节点(库,{ 名字:'美术', 上一层:头 })
  存大师({ 原名:'场景设计', 名:'场景设计', 岗位页:'新版岗位' })
  存图成模板(根,{ 原名:'第一份草稿', 名:'第二份草稿', 一句:'两人' })
  const 管 = (action, 其他) => 版本操作({ kind:'blueprint',name:'第二份草稿',action,...其他 })
  const { hash, history } = await 管('local')
  assert.equal(history.length,1)
  await 管('restore',{ key:history[0].key,hash })
  assert.equal(模板们().get('第二份草稿').节点们.length,1)
  assert.equal(模板们().has('第一份草稿'),false)
  const 项目 = await 新根(), 新库 = 开信息库(项目,{新建:true})
  const 应用 = async () => 节点Of(新库,(await 用模板(项目,'第二份草稿')).编号).专家
  const 使用名 = await 应用()
  assert.equal(大师们().get(使用名).岗位页,'旧版岗位')
  assert.equal(大师们().get('场景设计').岗位页,'新版岗位')
  assert.equal(await 应用(),使用名)
  const 当前 = await 管('local')
  await 管('restore',{ key:当前.history[0].key,hash:当前.hash })
  assert.equal(模板们().get('第二份草稿').节点们.length,2)
})

test('另存从当前画布生成新图，原件内容和身份不动，授权图纸的副本仍受保护', async t => {
  const { 节点动作 } = await import('../studio/src/平台入口.js')
  const { 资产指纹, 版本库, 发布标记 } = await import('./src/资产版本.js')
  const { 新根 } = await 环境(t)
  const 根 = await 新根(), 库 = 开信息库(根,{新建:true})
  const 头 = 开节点(库,{名字:'策划'})
  const 原 = 存图成模板(根,{名:'我的策划'})
  const 标记 = 版本库(原.夹)
  writeFileSync(join(标记.根,'上架.json'),JSON.stringify({active:true,live:{access:'restricted'}}))
  const 指纹 = 资产指纹(原.夹)
  开节点(库,{名字:'文案',上一层:头})
  const 另存 = 名 => 节点动作(根,{动作:'另存模板副本',名,一句:'新简介',副本来源:原.名})
  await assert.rejects(另存(原.名),/名称已被使用/)
  const { 模板 } = await 另存('新方案')
  assert.equal(模板.节点们.length,2)
  assert.equal(模板.一句,'新简介')
  assert.equal(模板.发布状态,undefined)
  assert.equal(版本库(模板们().get('新方案').夹,false),null)
  assert.equal(模板们().get(原.名).节点们.length,1)
  assert.equal(资产指纹(原.夹),指纹)
  assert.equal(发布标记(原.夹).active,true)
  await assert.rejects(另存('新方案'),/名称已被使用/)
  writeFileSync(join(原.夹,'.商店.json'),JSON.stringify({kind:'blueprint',id:'source',version:'1.0',protected:true}))
  const 受限 = await 另存('受限方案')
  assert.equal(受限.模板.受保护,true)
  assert.equal(受限.模板.发布状态,undefined)
})

test('保存和应用同一协作图，保留实际连接、摆放、模型和完整职责', async t => {
  const { 新根 } = await 环境(t)
  const 根 = await 新根(), 库 = 开信息库(根, { 新建:true })
  const 主 = 开节点(库, { 名字:'策划' })
  const 前置 = 开节点(库, { 名字:'收集素材' })
  const 写稿 = 开节点(库, { 名字:'写稿', 上一层:主 })
  const 审稿 = 开节点(库, { 名字:'审稿', 类型:'codex', 上一层:主 })
  连节点(库, 前置, 主)
  连节点(库, 写稿, 审稿)
  const 模型 = { provider:'example', model:'writing', reasoningEffort:'high' }
  设节点模型(库, 写稿, 模型)
  改外部(库, 审稿, () => ({ 模型:{ model:'gpt-5', effort:'high' } }))
  设卡片偏移(库, 写稿, { x:30, y:50 })
  写节点文件(根, 写稿, '第一行\n继续保留第二行')
  const 模 = 存图成模板(根, { 名:'内容制作模板' })
  assert.equal(模.节点们.length, 4)
  assert.equal(模.连线们.length, 4)
  const 新 = await 新根(), 新库 = 开信息库(新, { 新建:true })
  const { 键们 } = await 用模板(新, 模.名)
  assert.deepEqual(连线们(新库).map(x => [x.从, x.到]).sort(), 连线们(库).map(x => [键们[x.从], 键们[x.到]]).sort())
  assert.deepEqual(卡片偏移(新库, 键们[写稿]), { x:30, y:50 })
  assert.deepEqual(节点模型(新库, 键们[写稿]), 模型)
  assert.deepEqual(节点Of(新库, 键们[审稿]).外部.模型, { model:'gpt-5', effort:'high' })
  assert.match(节点文件(新, 键们[写稿]), /第二行/)
})
