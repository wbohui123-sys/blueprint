import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, mkdir, writeFile, readFile } from 'node:fs/promises'
import { existsSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { 读取商店目录, 校验商店目录, 校验公开商店目录, 商店HTTP } from './src/商店入口.js'
import { 作者文件 } from './src/版本发布.js'
import { 读市场账号编号 } from './src/市场账号.js'
import { 大师Of, 大师们, 存大师 } from '../host/src/大师.js'
import { 模板Of, 模板行, 用模板, 存图成模板, 删模板, 恢复模板, 回收模板们 } from '../host/src/模板.js'
import { 层块们 } from '../host/src/框架.js'
import { 开信息库, 关信息库, 节点Of, 项目信息 } from '../defaults/src/内核/index.js'
import { 节点动作, 检查模板环境 } from './src/平台入口.js'

async function 隔离环境(t) {
  const 根 = await mkdtemp(join(tmpdir(), 'blueprint-store-test-'))
  const env = { BLUEPRINT_MASTERS_DIR: join(根, 'masters'), BLUEPRINT_TEMPLATES_DIR: join(根, 'templates'),
    BLUEPRINT_DATA_HOME: join(根, 'blueprint-data'), BLUEPRINT_STORE_IDENTITY_DIR:join(根,'market-identity'),
    BLUEPRINT_STORE_CATALOG_URL: undefined }
  const 原 = Object.fromEntries(Object.keys(env).map(键 => [键, process.env[键]]))
  for (const [键, 值] of Object.entries(env)) 值 === undefined ? delete process.env[键] : process.env[键] = 值
  t.after(async () => {
    for (const [键, 值] of Object.entries(原)) 值 === undefined ? delete process.env[键] : process.env[键] = 值
    await rm(根, { recursive: true, force: true })
  })
  return { 根, 大师夹: env.BLUEPRINT_MASTERS_DIR, 模板夹: env.BLUEPRINT_TEMPLATES_DIR, 数据根: env.BLUEPRINT_DATA_HOME }
}

function 客户端(选项) {
  const route = 商店HTTP((_, status, data) => ({ status, ...data }), 选项)
  return (method, data, headers = {}) => route(Object.assign(Readable.from(data === undefined ? [] : [JSON.stringify(data)]), { method, headers }), {})
}

test('画廊并发加载只读一次目录和排行，短时复用时仍显示当前收藏', async t => {
  await 隔离环境(t)
  const 目录 = await 读取商店目录()
  const 等待 = Promise.withResolvers(), 访问 = []
  const 调 = 客户端({ catalogUrl:'https://store.example.test/catalog.json', 请求:async url => {
    访问.push(url.pathname)
    if (url.pathname === '/ranking') return Response.json({})
    await 等待.promise
    return Response.json(目录)
  } })
  const 打开 = () => 调('GET', undefined, { 'x-blueprint-gallery':'1' })
  const 甲 = 打开(), 乙 = 打开()
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(访问, ['/catalog.json','/ranking'])
  等待.resolve()
  assert.equal((await 甲).status,200)
  assert.equal((await 乙).status,200)
  const {id} = 目录.blueprints[0]
  await 调('POST', { action:'favorite', kind:'blueprint', id, favorite:true })
  assert.equal((await 打开()).value.blueprints[0].favorite,true)
  assert.equal(访问.length,2)
  await 调('GET')
  assert.equal(访问.length,4)
})

test('匿名浏览不附带账号，首次读取目录期间自动建号可直接使用当前身份', async t => {
  await 隔离环境(t)
  const 目录 = await 读取商店目录()
  const catalogUrl = 'https://store.example.test/catalog.json', 访问 = []
  const 调 = 客户端({ catalogUrl, 请求:async url => {
    访问.push(url.pathname)
    return Response.json(url.pathname === '/catalog.json' ? 目录 : {})
  } })
  assert.equal(Object.hasOwn((await 调('GET')).value,'viewerId'),false)
  const 读取 = 调('GET')
  作者文件(new URL('manage',catalogUrl))
  const 回 = await 读取
  assert.equal(回.status,200)
  assert.equal(回.value.viewerId,读市场账号编号(catalogUrl))
  assert.deepEqual(访问,['/catalog.json','/ranking','/catalog.json','/ranking'])
})

test('画廊取目录失败不缓存错误，重试能直接恢复', async t => {
  await 隔离环境(t)
  const 目录 = await 读取商店目录()
  let 读取 = 0
  const 调 = 客户端({ catalogUrl:'https://store.example.test/catalog.json', 请求:async url => {
    if (url.pathname === '/ranking') return Response.json({})
    return ++读取 === 1 ? new Response(null,{ status:503 }) : Response.json(目录)
  } })
  const 打开 = () => 调('GET', undefined, { 'x-blueprint-gallery':'1' })
  assert.equal((await 打开()).status,502)
  assert.equal((await 打开()).status,200)
  assert.equal(读取,2)
})

for (const kind of ['node','blueprint']) test(kind+' 市场安装保留旧项目指向改名节点的引用', async t => {
  await 隔离环境(t)
  const 调 = 客户端()
  const { nodes, blueprints } = (await 调('GET')).value
  const 卡 = nodes.find(x => x.id === 'blender-modeling')
  const 资源 = kind === 'node' ? 卡 : blueprints.find(x => x.id === 'game-3d-development')
  const 我的节点 = '我的建模师'
  存大师({ 名:卡.name, 岗位页:'我的岗位' })
  存大师({ 原名:卡.name, 名:我的节点, 岗位页:'我的岗位' })
  const 下载 = await 调('POST', { kind, id:资源.id, version:资源.version })
  assert.equal(下载.status,200)
  const 已装节点名 = kind === 'node' ? 下载.value.name : 模板Of(下载.value.name).大师们[0]
  assert.notEqual(已装节点名,卡.name)
  assert.equal(大师Of(已装节点名).岗位页,卡.role)
  assert.equal(大师Of(卡.name).名,我的节点)
  assert.equal(大师Of(卡.name).岗位页,'我的岗位')
})

test('公开市场展示新版本说明，忽略旧目录缺少的字段、异常记录和私有信息', async t => {
  await 隔离环境(t)
  const 首版 = { version:'1.0', date:'2026-12-25', notes:'首版' }
  const 新版 = { version:'1.1', date:'2026-12-26', notes:'改进开场\n补充示例' }
  const listing = { name:'新版节点', summary:'职责\n简介', author:'作者', categories:[], id:'demo', version:'1.1', packaged:true, access:'free',
    releaseHistory:[{...新版,revision:'私有标识'}, { ...新版,date:'2026-99-32' }, null, 首版] }
  const 调 = 客户端({ catalogUrl:'https://store.example.test/catalog.json', 请求: async url =>
    Response.json(url.pathname.endsWith('ranking') ? {} : { nodes:[], blueprints:[], releases:{nodes:[listing]} }) })
  const 当前 = async () => (await 调('GET')).value.nodes[0]
  assert.deepEqual((await 当前()).releaseHistory,[新版,首版])
  assert.equal((await 当前()).summary,listing.summary)
  delete listing.releaseHistory
  assert.equal((await 当前()).version,listing.version)
  assert.equal((await 当前()).releaseHistory,undefined)
})

test('市场的旧版仍可用，201 节点的新版本可完整安装并应用', async t => {
  const 路 = await 隔离环境(t)
  let version = '1.0'
  const nodes = Array.from({ length:201 }, (_,i) => ({
    key:'role' + i, name:'岗位' + i, type:'普通', ...(i ? { after:'role0' } : {}),
  }))
  const 调 = 客户端({ catalogUrl:'https://store.example.test/catalog.json', 请求: async url =>
    Response.json(url.pathname.endsWith('ranking') ? {} : { nodes:[], blueprints:[{
      id:'team-graph', version, name:'协作图纸', summary:'适用情境', scenario:'分工', author:'示例作者',
      ...(version === '1.1' ? { direction: 'vertical' } : {}),
      categories:[], output:'协作成果', dependencies:[], nodes:version === '1.0' ? nodes.slice(0,1) : nodes,
    }] }) })
  const 请求 = () => ({ kind:'blueprint', id:'team-graph', version })
  const 旧 = (await 调('POST', 请求())).value
  version = '1.1'
  const [市场] = (await 调('GET')).value.blueprints
  assert.equal(市场.direction, 'vertical')
  assert.equal(市场.installedName, 旧.name)
  assert.equal(市场.installedVersion, '1.0')
  const 新 = (await 调('POST', 请求())).value
  assert.notEqual(新.name, 旧.name)
  assert.equal(模板Of(旧.name).节点们.length, 1)
  assert.equal(模板Of(旧.name).图纸方向, '横')
  assert.equal(模板行(模板Of(新.name)).图纸方向, '竖')
  const 根 = join(路.根, '套用新版')
  await mkdir(根)
  开信息库(根, { 新建:true })
  try {
    const result = await 节点动作(根, { 动作:'用模板', 名:新.name, 节点们:模板Of(新.name).节点们,
      连线们:nodes.slice(1).map(x => ({ 从:x.after, 到:x.key })) })
    assert.equal(result.编号们.length, 201)
    assert.equal(项目信息(开信息库(根), '图纸方向'), '竖')
  } finally { 关信息库(根) }
})

test('模板开工检查指出缺少的外部 Agent 或对话模型', async () => {
  const 节点们 = [{ 类型:'codex', 名字:'开发' }, { 类型:'普通', 名字:'验收', 模型:{ provider:'review', model:'chosen' } }]
  const 外部状态 = async () => ({ 开关:{ dsh:true, codex:true }, 就绪:{ codex:true } })
  const 模型目录 = async () => ({ routableProviders:['review'], groups:[{ id:'review', models:[{ id:'chosen' }] }] })
  assert.equal(await 检查模板环境(节点们, null, { 外部状态, 模型目录 }), null)
  const 缺Agent = await 检查模板环境(节点们, null, { 外部状态:async () => ({ 开关:{} }), 模型目录 })
  assert.equal(缺Agent.settingsTab, 'agents')
  assert.match(缺Agent.message, /Codex/)
  const 缺模型 = await 检查模板环境(节点们, null, { 外部状态, 模型目录:async () => ({ routableProviders:[] }) })
  assert.equal(缺模型.settingsTab, 'media')
  assert.match(缺模型.message, /验收/)
  const 专用模型 = [{ ...节点们[0], 外部模型:{ model:'unavailable' } }]
  const 缺外部模型 = await 检查模板环境(专用模型, null, { 外部状态, 模型目录,
    验外部模型:async () => { throw new Error('本机没有此模型') } })
  assert.equal(缺外部模型.settingsTab, 'agents')
  assert.match(缺外部模型.message, /开发.*本机没有此模型/)
})

test('本地目录以现有模板与节点格式安装，可直接使用，重复获取不覆盖同名用户内容', async t => {
  const 路 = await 隔离环境(t)
  const 调 = 客户端()
  const 初 = (await 调('GET')).value
  assert.equal(初.source, 'bundled')
  assert.equal(初.nodes.length, 6)
  assert.equal(初.blueprints.length, 6)
  assert.equal(初.nodes.every(项 => 项.installedName === null), true)
  assert.equal(existsSync(路.大师夹), false, '读取目录不安装商店节点')
  assert.equal(existsSync(路.模板夹), false)

  const 卡 = 初.nodes.find(项 => 项.id === 'blender-modeling')
  存大师({ 名: 卡.name, 一句: '我的节点', 岗位页: '由我自己编辑的角色' })
  const 节点请求 = { kind: 'node', id: 卡.id, version: 卡.version }
  const 节点名 = (await 调('POST', 节点请求)).value.name
  assert.notEqual(节点名, 卡.name)
  assert.equal(大师们().get(卡.name).岗位页, '由我自己编辑的角色')
  assert.equal(大师们().get(节点名).岗位页, 卡.role)
  assert.deepEqual(大师们().get(节点名).技能们, 卡.skills)
  assert.equal(层块们(null, `master:${节点名}`).size, 卡.slots.length, '实际安装纯文字插槽')
  assert.equal((await 调('POST', 节点请求)).value.name, 节点名)

  const 图 = 初.blueprints.find(项 => 项.id === 'game-3d-development')
  const 原夹 = join(路.模板夹, 图.name)
  await mkdir(原夹, { recursive: true })
  await writeFile(join(原夹, 'TEMPLATE.yaml'), JSON.stringify({ name: 图.name, nodes: [{ key: 'my', name: '我的节点', type: '普通' }] }))
  const 图请求 = { kind: 'blueprint', id: 图.id, version: 图.version }
  const 图纸名 = (await 调('POST', 图请求)).value.name
  assert.notEqual(图纸名, 图.name)
  assert.equal(模板Of(图.name).节点们[0].名字, '我的节点')
  const 模 = 模板Of(图纸名)
  assert.equal(模板行(模).商店版本, 图.version)
  assert.equal(模板行(模).已修改, false)
  assert.equal(模.节点们.length, 图.nodes.length)
  assert.deepEqual(模.大师们, [节点名], '模板里的岗位依赖指向无冲突的本地卡名')
  assert.equal(await readFile(join(模.夹, '大师', 节点名, 'MASTER.md'), 'utf8'), await readFile(join(路.大师夹, 节点名, 'MASTER.md'), 'utf8'))
  const 现 = (await 调('GET')).value
  assert.equal(现.blueprints.find(项 => 项.id === 图.id).installedName, 图纸名)
  assert.equal(现.nodes.find(项 => 项.id === 卡.id).installedName, 节点名)
  assert.equal((await 调('POST', 图请求)).value.name, 图纸名)
  assert.deepEqual(readdirSync(路.模板夹).filter(名 => !名.startsWith('.')).sort(),
    [图.name, 图纸名, '3D 游戏开发（示例）', '个人网站开发（示例）'].sort())
  assert.deepEqual(readdirSync(路.大师夹).filter(名 => !名.startsWith('.')).sort(),
    [卡.name, 节点名, 'Blender 建模（案例）', 'PPT 大师（案例）'].sort())

  const 项目 = join(路.根, 'project')
  await mkdir(项目)
  const 库 = 开信息库(项目, { 新建: true })
  t.after(() => 关信息库(项目))
  const 开图 = await 用模板(项目, 图纸名)
  assert.equal(开图.编号们.length, 图.nodes.length)
  const 建模 = 开图.编号们.map(号 => 节点Of(库, 号)).find(节点 => 节点.名字 === '三维建模')
  assert.equal(建模.专家, 节点名)
  const 改名 = '我修改的游戏模板'
  存图成模板(项目, { 原名: 图纸名, 名: 图纸名, 一句: 模.一句 })
  assert.equal(模板行(模板Of(图纸名)).已修改, false, '编辑器重排节点编号不算内容改动')
  存图成模板(项目, { 原名: 图纸名, 名: 改名, 一句: '我的分工' })
  assert.equal(模板Of(图纸名), null)
  assert.equal(模板行(模板Of(改名)).已修改, true)
  删模板(改名)
  const [回收] = 回收模板们()
  assert.equal(回收.商店版本, 图.version)
  恢复模板(回收.回收键)
  assert.equal(模板行(模板Of(改名)).已修改, true)
  assert.equal((await 调('GET')).value.blueprints.find(项 => 项.id === 图.id).installedName, 改名)
  assert.equal((await 调('POST', 图请求)).value.name, 改名, '编辑或改名后仍认得已获取的版本')
  关信息库(项目)
})

test('图纸带来的节点不会引用已修改的同版本本地岗位页', async t => {
  await 隔离环境(t)
  const 调 = 客户端()
  const 目录 = (await 调('GET')).value
  const 卡 = 目录.nodes.find(项 => 项.id === 'blender-modeling')
  const 原名 = (await 调('POST', { kind: 'node', id: 卡.id, version: 卡.version })).value.name
  存大师({ 原名, 名: 原名, 一句: '我修改过下载的卡', 岗位页: '用户的新岗位说明' })
  const 图 = 目录.blueprints.find(项 => 项.id === 'game-3d-development')
  const 图名 = (await 调('POST', { kind: 'blueprint', id: 图.id, version: 图.version })).value.name
  const 新名 = 模板Of(图名).大师们[0]
  assert.notEqual(新名, 原名)
  assert.equal(大师们().get(原名).岗位页, '用户的新岗位说明')
  assert.equal(大师们().get(新名).岗位页, 卡.role)
})

test('同名图纸与节点按作者展示，安装时使用图纸指定的节点 ID', async t => {
  await 隔离环境(t)
  const 目录 = await 读取商店目录({ catalogUrl:'' })
  const 图 = 目录.blueprints[0], 甲 = 目录.nodes.find(x => x.id === 'blender-modeling')
  const 乙 = { ...甲, id:'other-modeler', author:'另一位作者', role:'乙的模型岗位' }
  目录.nodes.unshift(乙)
  目录.blueprints.push({ ...图, id:'other-game', author:乙.author, masters:[{ id:乙.id, version:乙.version }] })
  const 调 = 客户端({ catalogUrl:'https://store.example.test/catalog.json', 请求:async url =>
    Response.json(url.pathname.endsWith('ranking') ? {} : 目录) })
  for (const [原图,节点] of [[图,甲],[目录.blueprints.at(-1),乙]]) {
    const 已装 = await 调('POST',{ kind:'blueprint', id:原图.id, version:原图.version })
    assert.equal(已装.status,200,已装.message)
    const 名 = 模板Of(已装.value.name).大师们[0]
    assert.equal(大师们().get(名).岗位页,节点.role)
  }
  目录.blueprints.at(-1).author = 图.author
  assert.throws(() => 校验商店目录(目录),/同一作者/)
})

test('校验目录拒绝未配岗位卡的图纸、错误 Agent、无效路径和依赖版本', async t => {
  await 隔离环境(t)
  const 原 = await 读取商店目录({ catalogUrl: '' })
  const 缺卡 = structuredClone(原)
  缺卡.nodes = 缺卡.nodes.filter(项 => 项.id !== 'blender-modeling')
  assert.throws(() => 校验商店目录(缺卡), /缺少节点/)
  const 错Agent = structuredClone(原)
  错Agent.blueprints[0].nodes.find(项 => 项.master).type = 'codex'
  assert.throws(() => 校验商店目录(错Agent), /Agent 和岗位卡不一致/)
  const 逃路 = structuredClone(原)
  逃路.nodes[0].name = '../outside'
  assert.throws(() => 校验商店目录(逃路))
  const 版本 = structuredClone(原)
  版本.blueprints[0].masters = [{ id: 'blender-modeling', version: '2.0.0' }]
  assert.throws(() => 校验商店目录(版本), /版本不匹配/)
  const 额外 = structuredClone(原)
  额外.nodes[0].slots[0].code = './code.js'
  额外.nodes[0].script = 'console.log("not a catalog field")'
  const 干净 = 校验商店目录(额外)
  assert.equal(干净.nodes[0].script, undefined)
  assert.equal(干净.nodes[0].slots[0].code, undefined)
})

test('远程目录由服务端配置读取，网络错误和过期版本反馈清楚，拒绝客户端路径', async t => {
  const 路 = await 隔离环境(t)
  const 目录 = await 读取商店目录()
  const 地址 = 'https://store.example.test/catalog.json'
  let 访问
  const 调 = 客户端({ catalogUrl: 地址, 请求: async (url, options) => {
    if (url.pathname.endsWith('/ranking')) return Response.json({ blueprints: {}, nodes: {} })
    访问 = [url.href, options.redirect]
    return Response.json(目录)
  } })
  assert.equal((await 调('GET')).value.source, 'remote')
  assert.deepEqual(访问, [地址, 'error'])
  const 卡 = 目录.nodes[0]
  assert.equal((await 调('POST', { kind: 'node', id: 卡.id, version: '0.0.1' })).status, 409)
  assert.equal((await 调('POST', { kind: 'node', id: 卡.id, version: 卡.version, path: 路.根 })).status, 400)
  assert.equal(existsSync(路.大师夹), false)
  assert.equal((await 调('POST', { kind: 'node', id: 卡.id, version: 卡.version })).ok, true)

  process.env.BLUEPRINT_STORE_CATALOG_URL = 'https://owner.example.test/store.json'
  await 调('GET')
  assert.equal(访问[0], process.env.BLUEPRINT_STORE_CATALOG_URL, '环境变量覆盖插件配置')
  const 失联 = 客户端({ catalogUrl: 地址, 请求: async () => { throw new Error('offline') } })
  assert.equal((await 失联('GET')).status, 502)
  assert.match((await 失联('GET')).message, /远程商店目录.*offline/)
  const 坏目录 = 客户端({ catalogUrl: 地址, 请求: async () => Response.json({ nodes: [] }) })
  assert.equal((await 坏目录('GET')).status, 502)
})

async function 授权样品() {
  const 免费 = await 读取商店目录()
  const 岗位 = { ...免费.nodes[0], id: 'core-modeler', name: '核心岗位', role: '仅授权岗位正文', publishedAt: '2024-02-29',
    slots: [{ stage: '轮中', name: '受限插槽', text: '仅授权插槽正文' }] }
  const 图纸 = { ...免费.blueprints[0], id: 'core-blueprint', name: '核心图纸', publishedAt: '2025-01-30',
    nodes: 免费.blueprints[0].nodes.map(节 => ({ ...节, ...(节.master ? { master: 岗位.name, description: '仅授权图纸分工' } : {}) })),
    masters: [{ id: 岗位.id, version: 岗位.version }] }
  const 公开图 = { ...图纸, access: 'restricted', preview: '预览示意', nodeCount: 图纸.nodes.length,
    nodes: [{ key: 'overview', name: '概览', type: '专家', master: 岗位.name, description: '应过滤的预览分工' }] }
  const 公开卡 = { ...岗位, access: 'restricted', preview: '岗位预览' }
  const 公布 = { blueprints: [...免费.blueprints, 公开图], nodes: [...免费.nodes, 公开卡] }
  return { 免费, 岗位, 图纸, 公开图, 公开卡, 公布 }
}

test('受限公开目录按字段过滤，免费图纸不能依赖受限岗位，空预览可正常发布', async t => {
  await 隔离环境(t)
  const { 岗位, 公开图, 公开卡, 公布 } = await 授权样品()
  delete 公开卡.scenario
  const 公开 = 校验公开商店目录(公布)
  const 图 = 公开.blueprints.at(-1), 卡 = 公开.nodes.at(-1)
  assert.deepEqual(Object.keys(图).sort(), ['access', 'author', 'categories', 'id', 'name', 'nodeCount', 'nodes', 'preview', 'publishedAt', 'scenario', 'summary', 'tags', 'version'])
  assert.deepEqual(图.tags, ['原型制作', '三维制作'])
  assert.deepEqual(图.nodes, [{ key: 'overview', name: '概览', type: '专家' }])
  assert.deepEqual(Object.keys(卡).sort(), ['access', 'author', 'categories', 'id', 'name', 'preview', 'publishedAt', 'summary', 'version'])
  assert.equal(公开.nodes[0].role, 公布.nodes[0].role, '免费目录维持旧格式')
  公布.blueprints[0].nodes.find(节 => 节.master).master = 岗位.name
  assert.throws(() => 校验公开商店目录(公布), /缺少节点/)
  assert.deepEqual(校验公开商店目录({ blueprints: [{ ...公开图, nodes: undefined }], nodes: [] }).blueprints[0].nodes, [])
})

test('受限图纸提供授权后可获取完整模板与岗位依赖，已安装不再次下载', async t => {
  const 路 = await 隔离环境(t)
  const { 岗位, 图纸, 公布 } = await 授权样品()
  const catalogUrl = 'https://owner.example.test/blueprint-store/catalog.json?release=current'
  const 授权码 = 'only_for_this_test_1'
  const 调走 = [], 排行事件 = []
  const 调 = 客户端({ catalogUrl, 请求: async (url, options) => {
    if (url.pathname.endsWith('/ranking')) {
      assert.equal(options.headers.Authorization, undefined)
      if (options.method === 'POST') 排行事件.push(JSON.parse(options.body))
      return Response.json({ blueprints: {}, nodes: {} })
    }
    if (options.method !== 'POST') {
      assert.equal(url.href, catalogUrl)
      assert.equal(options.headers.Authorization, undefined)
      return Response.json(公布)
    }
    调走.push({ url: url.href, method: options.method, redirect: options.redirect, auth: options.headers.Authorization, body: JSON.parse(options.body) })
    if (options.headers.Authorization !== `Bearer ${授权码}`) return Response.json({ message: `内部服务细节 ${options.headers.Authorization}` }, { status: 403 })
    return Response.json({ resource: 图纸, nodes: [岗位] })
  } })
  const 要 = { kind: 'blueprint', id: 图纸.id, version: 图纸.version }
  const 初 = (await 调('GET')).value
  assert.equal(初.blueprints.at(-1).access, 'restricted')
  assert.equal(初.blueprints.at(-1).installedName, null)
  assert.equal(JSON.stringify(初).includes('仅授权'), false)
  assert.equal(调走.length, 0)
  assert.equal((await 调('POST', 要)).status, 401)
  assert.equal((await 调('POST', { ...要, accessCode: 'test\r\ninjected' })).status, 400)
  assert.equal(调走.length, 0)
  const 被拒 = await 调('POST', { ...要, accessCode: 'wrong_authorization_code' })
  assert.equal(被拒.status, 403)
  assert.doesNotMatch(被拒.message, /wrong_authorization_code|内部服务细节/)
  assert.equal(existsSync(路.大师夹), false)
  assert.equal(existsSync(路.模板夹), false)

  存大师({ 名: 岗位.name, 一句: '项目原有同名节点', 岗位页: '保留这段本地内容' })
  const 下载 = await 调('POST', { ...要, accessCode: 授权码 })
  assert.equal(下载.ok, true, 下载.message)
  assert.deepEqual(调走.at(-1), { url: 'https://owner.example.test/blueprint-store/download', method: 'POST', redirect: 'error', auth: `Bearer ${授权码}`, body: 要 })
  const 模 = 模板Of(下载.value.name), 节点名 = 模.大师们[0]
  assert.notEqual(节点名, 岗位.name)
  assert.equal(大师们().get(岗位.name).岗位页, '保留这段本地内容')
  assert.equal(大师们().get(节点名).岗位页, 岗位.role)
  assert.equal(层块们(null, `master:${节点名}`).size, 1)
  assert.ok(模.节点们.some(节 => 节.描述 === '仅授权图纸分工' && 节.大师 === 节点名))
  const 安装记录 = await readFile(join(模.夹, '.商店.json'), 'utf8')
  assert.doesNotMatch(安装记录, /only_for_this_test_1|仅授权/)

  const 新公开 = (await 调('GET')).value
  assert.equal(新公开.blueprints.at(-1).installedName, 下载.value.name)
  assert.equal(新公开.nodes.at(-1).installedName, 节点名)
  assert.doesNotMatch(JSON.stringify(新公开), /仅授权/)
  assert.deepEqual((await 调('POST', 要)).value, 下载.value)
  assert.equal((await 调('POST', { kind: 'node', id: 岗位.id, version: 岗位.version })).value.name, 节点名)
  assert.equal(调走.length, 2, '一个拒绝请求和一次通过授权下载')
  assert.deepEqual(排行事件, [要], '只上报图纸请求，附卡及重复获取不计入排行')
})

test('授权下载核对完整性、拒绝超限和跳转，只有 HTTPS 或环回能发送授权码', async t => {
  const 路 = await 隔离环境(t)
  const { 岗位, 图纸, 公布 } = await 授权样品()
  const code = 'test-code'
  let 返回 = () => Response.json({ resource: { ...岗位, name: '另一个岗位' } })
  const 访问 = []
  const 请求 = async (url, options) => {
    访问.push({ url: url.href, method: options.method })
    if (url.pathname.endsWith('/ranking')) return Response.json({ blueprints: {}, nodes: {} })
    return options.method === 'POST' ? 返回() : Response.json(公布)
  }
  const 调 = 客户端({ catalogUrl: 'http://127.0.0.1:8080/path/catalog.json', 请求 })
  const 要节点 = { kind: 'node', id: 岗位.id, version: 岗位.version, accessCode: code }
  assert.equal((await 调('POST', 要节点)).status, 502, '同 id/版本但名字不同')
  返回 = () => Response.json({ resource: { ...岗位, version: '2.0.0' } })
  assert.equal((await 调('POST', 要节点)).status, 502, '版本不同')
  返回 = () => Response.json({ resource: { ...岗位, id: 'wrong-id' } })
  assert.equal((await 调('POST', 要节点)).status, 502, 'id 不同')
  返回 = () => Response.json({ resource: 图纸, nodes: [{ ...岗位, version: '1.1.0' }] })
  assert.equal((await 调('POST', { kind: 'blueprint', id: 图纸.id, version: 图纸.version, accessCode: code })).status, 502, '所附岗位版本不符')
  返回 = () => new Response('{}', { headers: { 'content-length': String(2 * 1024 * 1024 + 1) } })
  assert.equal((await 调('POST', 要节点)).status, 502)
  返回 = () => new Response(null, { status: 307, headers: { Location: 'https://elsewhere.example.test/download' } })
  assert.equal((await 调('POST', 要节点)).status, 502)
  assert.equal(访问.some(项 => 项.url.includes('elsewhere')), false)
  assert.equal(existsSync(路.大师夹), false)
  assert.equal(existsSync(路.模板夹), false)

  const 普通HTTP = 客户端({ catalogUrl: 'http://store.example.test/catalog.json', 请求 })
  const 不安全 = await 普通HTTP('POST', 要节点)
  assert.equal(不安全.status, 502)
  assert.match(不安全.message, /HTTPS/)
  assert.equal(访问.some(项 => 项.url.includes('store.example.test') && 项.method === 'POST'), false)
  返回 = () => Response.json({ resource: 岗位 })
  const 节点 = await 调('POST', 要节点)
  assert.equal(节点.ok, true, 节点.message)
  assert.equal(大师们().get(节点.value.name).岗位页, 岗位.role)
  assert.equal(访问.findLast(项 => 项.url.endsWith('/download')).url, 'http://127.0.0.1:8080/path/download')
})

test('没有账号时同一数据根的节点与图纸独立收藏，收藏操作不请求云端', async t => {
  const 路 = await 隔离环境(t)
  const 目录 = await 读取商店目录()
  const id = 目录.blueprints[0].id
  目录.nodes[0].id = id
  const 访问 = []
  const 选项 = { catalogUrl: 'https://store.example.test/catalog.json', 请求: async (url, opts) => {
    访问.push([url.pathname, opts.method])
    return Response.json(url.pathname.endsWith('/ranking') ? {} : 目录)
  } }
  const 调 = 客户端(选项)
  const 收藏图纸 = { action: 'favorite', kind: 'blueprint', id, favorite: true }
  assert.deepEqual((await 调('POST', 收藏图纸)).value, { kind: 'blueprint', id, favorite: true })
  assert.equal((await 调('POST', 收藏图纸)).ok, true)
  assert.equal(访问.length, 0)
  assert.equal(existsSync(join(路.数据根, '商店状态.db')), true)
  const 再开 = 客户端(选项)
  let 视图 = (await 再开('GET')).value
  assert.equal(视图.blueprints[0].favorite, true)
  assert.equal(视图.nodes[0].favorite, false)
  const 读取次数 = 访问.length
  assert.equal((await 再开('POST', { ...收藏图纸, kind: 'node' })).ok, true)
  assert.equal((await 再开('POST', { ...收藏图纸, favorite: false })).value.favorite, false)
  assert.equal((await 再开('POST', { ...收藏图纸, favorite: 'true' })).status, 400)
  assert.equal(访问.length, 读取次数)
  视图 = (await 调('GET')).value
  assert.equal(视图.blueprints[0].favorite, false)
  assert.equal(视图.nodes[0].favorite, true)
})

async function 收藏环境(t) {
  const {数据根} = await 隔离环境(t)
  const catalogUrl = 'https://store.example.test/market/catalog.json'
  const 目录 = await 读取商店目录()
  const 图纸 = {kind:'blueprint',id:目录.blueprints[0].id}, 节点 = {kind:'node',id:目录.nodes[0].id}
  const 新身份 = () => ({凭据:randomBytes(32).toString('base64url'),收藏:new Map()})
  const 甲 = 新身份(), 乙 = 新身份()
  const 切换 = async 谁=>{
    await writeFile(作者文件(new URL('manage',catalogUrl)),谁.凭据)
    return 读市场账号编号(catalogUrl)
  }
  const 访问 = [], 控制 = {}
  const 键 = ({kind,id})=>kind+'/'+id
  const 请求 = async (url,opts)=>{
    if (url.pathname==='/market/catalog.json') return Response.json(目录)
    if (url.pathname==='/market/ranking') return Response.json({})
    const 谁 = [甲,乙].find(x=>opts.headers.Authorization==='Bearer '+x.凭据)
    const body = JSON.parse(opts.body)
    访问.push({谁,url:url.href,body})
    if (控制.故障) return 控制.故障()
    if (控制.等待) await 控制.等待()
    for (const {kind,id,favorite} of body.changes) {
      const 项 = {kind,id}
      if (favorite && id!=='unlisted') 谁.收藏.set(键(项),项)
      else 谁.收藏.delete(键(项))
    }
    return Response.json({favorites:[...谁.收藏.values()]})
  }
  const 重新启动 = ()=>客户端({catalogUrl,请求})
  let 调 = 重新启动()
  const 操作 = (action,项,其他)=>调('POST',{action,...项,...其他})
  const 收藏 = (项,favorite=true,其他)=>操作('favorite',项,{favorite,...其他})
  const 书架 = async 项=>(await 操作('library',项)).value
  return {数据根,切换,甲,乙,图纸,节点,访问,控制,键,操作,收藏,书架,查看:()=>调('GET'),重启:()=>{调=重新启动()}}
}

test('首次同步增量合并，保留旧分组和下架预览，其他设备取消的收藏不会复活',async t=>{
  const {甲,切换,图纸,节点,访问,键,操作,收藏,书架,查看,重启} = await 收藏环境(t)
  const 旧 = {kind:'blueprint',id:'unlisted'}
  await 收藏(图纸,true,{preview:{name:'本机标题',author:'旧名',version:'1.0'}})
  await 收藏(旧,true,{preview:{name:'已下架'}})
  const 原库 = (await 操作('folder',图纸,{op:'create',name:'本机分组'})).value
  assert.equal(原库.viewerId,'')
  assert.equal(访问.length,0)
  甲.收藏.set(键(节点),节点)
  const viewerId = await 切换(甲)
  const {value} = await 查看()
  assert.equal(value.blueprints[0].favorite,true)
  assert.equal(value.nodes[0].favorite,true)
  assert.equal(访问.length,1)
  assert.equal(访问[0].url,'https://store.example.test/market/account')
  assert.deepEqual(访问[0].body,{action:'favorites',changes:[图纸,旧].map(x=>({...x,favorite:true}))})
  assert.deepEqual(await 书架(图纸),{...原库,viewerId})
  assert.deepEqual((await 书架(节点)).favorites[0].folders,['default'])
  甲.收藏.delete(键(图纸))
  重启()
  const 现有 = (await 书架(图纸)).favorites
  assert.deepEqual(现有.map(x=>x.title),['已下架'])
  assert.equal((await 查看()).value.blueprints[0].favorite,false)
  assert.ok(访问.slice(1).every(x=>x.body.changes.length===0))
  assert.equal(甲.收藏.has(键(图纸)),false)
  甲.收藏.set(键(图纸),图纸)
  assert.deepEqual((await 书架(图纸)).favorites.find(x=>x.id===图纸.id).folders,['default'])
})

test('离线更改跨进程保留，旧服务、损坏回包和断网不会清空本机收藏',async t=>{
  const {甲,切换,图纸,节点,控制,访问,键,收藏,书架,重启} = await 收藏环境(t)
  await 切换(甲)
  await 收藏(图纸)
  assert.ok(甲.收藏.has(键(图纸)))
  控制.故障 = ()=>{throw new Error('offline')}
  assert.equal((await 收藏(图纸,false)).status,200)
  assert.equal((await 收藏(节点)).status,200)
  重启()
  for (const 故障 of [()=>Response.json({},{status:404}),()=>Response.json({favorites:[{kind:'unknown',id:'bad'}]})]) {
    控制.故障 = 故障
    assert.deepEqual((await 书架(图纸)).favorites,[])
    assert.equal((await 书架(节点)).favorites[0].id,节点.id)
  }
  控制.故障 = null
  await 书架(图纸)
  assert.deepEqual(访问.at(-1).body.changes,[{...图纸,favorite:false},{...节点,favorite:true}])
  assert.deepEqual([...甲.收藏.values()],[节点])
  await 书架(节点)
  assert.deepEqual(访问.at(-1).body.changes,[])
})

test('切换身份时本机收藏、收藏夹与离线操作各自独立，拒绝旧页面写入',async t=>{
  const {甲,乙,切换,图纸,节点,控制,访问,操作,收藏,书架} = await 收藏环境(t)
  const 原账号 = await 切换(甲)
  控制.故障 = ()=>{throw new Error('offline')}
  await 收藏(图纸)
  const 甲夹 = (await 操作('folder',图纸,{op:'create',name:'常用'})).value.folders[0]
  await 切换(乙)
  控制.故障 = null
  assert.deepEqual((await 书架(图纸)).favorites,[])
  assert.deepEqual((await 书架(图纸)).folders,[])
  assert.equal((await 收藏(图纸,true,{expectedId:原账号})).status,409)
  assert.equal((await 操作('folder',图纸,{op:'delete',key:甲夹.key})).status,400)
  await 收藏(节点)
  const 乙夹 = (await 操作('folder',节点,{op:'create',name:'常用'})).value.folders[0]
  assert.notEqual(甲夹.key,乙夹.key)
  assert.ok(访问.filter(x=>x.谁===乙).every(x=>x.body.changes.every(y=>y.kind==='node')))
  await 切换(甲)
  const 原库 = await 书架(图纸)
  assert.deepEqual(原库.folders,[甲夹])
  assert.deepEqual(原库.favorites[0].folders,[甲夹.key])
  assert.deepEqual([...甲.收藏.values()],[图纸])
  assert.deepEqual([...乙.收藏.values()],[节点])
  assert.deepEqual((await 书架(节点)).favorites,[])
})

test('旧数据库按 200 项分批迁移，成功批次不重发',async t=>{
  const {数据根,甲,切换,图纸,控制,访问,书架} = await 收藏环境(t)
  await 书架(图纸)
  const 库 = new DatabaseSync(join(数据根,'商店状态.db'))
  try {
    库.exec('BEGIN')
    const 写 = 库.prepare('INSERT INTO favorites VALUES (?,?)')
    for (let i=0;i<217;i++) 写.run('blueprint','legacy-'+i)
    库.exec('COMMIT')
  } finally { 库.close() }
  await 切换(甲)
  控制.等待 = ()=>{if (访问.length===2) throw new Error('offline')}
  assert.equal((await 书架(图纸)).favorites.length,217)
  assert.equal(甲.收藏.size,200)
  assert.equal((await 书架(图纸)).favorites.length,217)
  assert.equal(甲.收藏.size,217)
  assert.deepEqual(访问.map(x=>x.body.changes.length),[200,17,17])
})

test('Myhub 本机读取无需等待收藏同步，也不能越过账号校验',async t=>{
  const {甲,切换,图纸,控制,访问,操作,收藏} = await 收藏环境(t)
  const expectedId = await 切换(甲)
  const 开始 = Promise.withResolvers(), 继续 = Promise.withResolvers()
  控制.等待 = ()=>{ 开始.resolve(); return 继续.promise }
  const 加入 = 收藏(图纸)
  await 开始.promise
  try {
    const 书架 = await 操作('library',图纸,{expectedId,localOnly:true})
    assert.equal(书架.value.favorites[0].id,图纸.id)
    assert.equal((await 操作('library',图纸,{expectedId:'other',localOnly:true})).status,409)
    assert.equal(访问.length,1)
  } finally {
    继续.resolve()
    await 加入
  }
})

test('回包等待期间再次点击收藏，较晚的本机操作优先',async t=>{
  const {甲,切换,图纸,控制,访问,收藏,书架} = await 收藏环境(t)
  await 切换(甲)
  const 开始 = Promise.withResolvers(), 继续 = Promise.withResolvers()
  控制.等待 = ()=>{ 开始.resolve(); return 继续.promise }
  const 加入 = 收藏(图纸)
  await 开始.promise
  const 取消 = 收藏(图纸,false)
  await new Promise(resolve=>setImmediate(resolve))
  继续.resolve()
  await Promise.all([加入,取消])
  assert.deepEqual(访问.map(x=>x.body.changes[0].favorite),[true,false])
  assert.deepEqual((await 书架(图纸)).favorites,[])
  assert.equal(甲.收藏.size,0)
})

test('读取目录期间切换账号，拒绝把新账号的收藏交给旧页面',async t=>{
  const {甲,乙,切换,节点,控制,查看,收藏,访问} = await 收藏环境(t)
  const 新账号 = await 切换(乙)
  await 收藏(节点)
  await 切换(甲)
  const 开始 = Promise.withResolvers(), 继续 = Promise.withResolvers()
  控制.等待 = ()=>{开始.resolve();return 继续.promise}
  const 读取 = 查看()
  await 开始.promise
  await 切换(乙)
  继续.resolve()
  const 旧 = await 读取
  assert.equal(旧.status,409)
  assert.equal(旧.value,undefined)
  const 新 = await 查看()
  assert.equal(新.value.viewerId,新账号)
  assert.equal(新.value.nodes[0].favorite,true)
  assert.deepEqual(访问.map(x=>x.谁),[乙,甲,乙])
})

test('同步期间切换账号，旧账号的回包不会进入新书架',async t=>{
  const {甲,乙,切换,图纸,节点,键,控制,操作,书架} = await 收藏环境(t)
  甲.收藏.set(键(图纸),图纸)
  乙.收藏.set(键(节点),节点)
  const expectedId = await 切换(甲)
  const 开始 = Promise.withResolvers(), 继续 = Promise.withResolvers()
  控制.等待 = ()=>{开始.resolve();return 继续.promise}
  const 读取 = 操作('library',图纸,{expectedId})
  await 开始.promise
  const 新账号 = await 切换(乙)
  继续.resolve()
  assert.equal((await 读取).status,409)
  const 书 = await 书架(图纸)
  assert.equal(书.viewerId,新账号)
  assert.deepEqual(书.favorites,[])
  assert.equal((await 书架(节点)).favorites[0].id,节点.id)
  await 切换(甲)
  assert.equal((await 书架(图纸)).favorites[0].id,图纸.id)
})

test('获取次数仅用榜单真实数据，已上架日期经过验证，榜单错误时返回零', async t => {
  await 隔离环境(t)
  const { 免费, 公布 } = await 授权样品()
  const 图 = 公布.blueprints[0], 卡 = 公布.nodes[0]
  图.publishedAt = '2024-02-29'
  图.acquisitions = 999
  卡.favorite = true
  assert.equal(校验商店目录(免费).blueprints[0].publishedAt, 图.publishedAt)
  assert.throws(() => 校验公开商店目录({ nodes: [], blueprints: [{ ...公布.blueprints.at(-1), publishedAt: '2025-02-29' }] }), /日期无效/)
  let 榜单故障 = false
  const 调 = 客户端({ catalogUrl: 'https://store.example.test/depot/catalog.json?feed=production', 请求: async (url, opts) => {
    if (!url.pathname.endsWith('/ranking')) return Response.json(公布)
    assert.equal(url.href, 'https://store.example.test/depot/ranking')
    assert.equal(opts.method, 'GET')
    assert.equal(opts.redirect, 'error')
    assert.equal(opts.headers.Authorization, undefined)
    if (榜单故障) throw new Error('offline')
    return Response.json({ blueprints: { [图.id]: 8, [公布.blueprints.at(-1).id]: -1 }, nodes: { [卡.id]: '25', [公布.nodes.at(-1).id]: 3 } })
  } })
  const 视图 = (await 调('GET')).value
  assert.equal(视图.blueprints[0].acquisitions, 8)
  assert.equal(视图.blueprints[0].publishedAt, '2024-02-29')
  assert.deepEqual(视图.blueprints[0].tags, 图.tags)
  assert.equal(视图.blueprints.at(-1).acquisitions, 0)
  assert.equal(视图.blueprints.at(-1).publishedAt, '2025-01-30')
  assert.equal(视图.nodes[0].acquisitions, 0)
  assert.equal(视图.nodes[0].favorite, false)
  assert.equal(视图.nodes.at(-1).acquisitions, 3)
  assert.equal(视图.nodes.at(-1).role, undefined)
  榜单故障 = true
  const 降级 = await 调('GET')
  assert.equal(降级.ok, true)
  assert.ok([...降级.value.nodes, ...降级.value.blueprints].every(项 => 项.acquisitions === 0))
})

test('首次获取只上报内容身份，重复与重装不重计，新版本获取独立记账', async t => {
  const 路 = await 隔离环境(t)
  const 目录 = await 读取商店目录()
  const 卡 = 目录.nodes[0], 事件 = []
  const 选项 = { catalogUrl: 'http://localhost:8080/store/catalog.json', 请求: async (url, opts) => {
    if (!url.pathname.endsWith('/ranking')) return Response.json(目录)
    assert.equal(url.href, 'http://localhost:8080/store/ranking')
    if (opts.method === 'POST') {
      assert.equal(opts.redirect, 'error')
      assert.equal(opts.headers.Authorization, undefined)
      事件.push(JSON.parse(opts.body))
      return Response.json({ message: 'server unavailable' }, { status: 503 })
    }
    return Response.json({ blueprints: {}, nodes: {} })
  } }
  const 调 = 客户端(选项)
  const 要取 = { kind: 'node', id: 卡.id, version: 卡.version }
  const [首次, 同时] = await Promise.all([调('POST', 要取), 调('POST', 要取)])
  assert.equal(首次.ok, true, 首次.message)
  assert.deepEqual(首次.value, 同时.value)
  assert.deepEqual(事件, [要取])
  await rm(join(路.大师夹, 首次.value.name), { recursive: true })
  const 再开 = 客户端(选项)
  assert.equal((await 再开('POST', 要取)).ok, true)
  assert.deepEqual(事件, [要取], '删除并重新安装同一版也不重计')
  卡.version = '2.0.0'
  const 旧版 = (await 再开('GET')).value.nodes.find(节点 => 节点.id === 卡.id)
  assert.equal(旧版.installedName, 首次.value.name)
  assert.equal(旧版.installedVersion, 要取.version)
  const 更新 = (await 再开('POST', { ...要取, version: 卡.version })).value
  assert.notEqual(更新.name, 首次.value.name, '保留旧版允许并存')
  assert.equal((await 再开('GET')).value.nodes.find(节点 => 节点.id === 卡.id).installedVersion, 卡.version)
  assert.ok(大师Of(首次.value.name), '旧副本仍在本机')
  assert.deepEqual(事件, [要取, { ...要取, version: 卡.version }])
})

test('两个市场共用主题收藏夹，按需准备与个人作品、旧获取次数隔离',async t=>{
  const 路 = await 隔离环境(t)
  const 调 = 客户端()
  const 操作 = async (kind,action,参数={})=>{
    const 回=await 调('POST',{kind,action,...参数})
    assert.ok(回.ok,回.message)
    return 回.value
  }
  let 夹
  const 目录=(await 调('GET')).value
  for (const [kind,项] of [['node',目录.nodes[0]],['blueprint',目录.blueprints[0]]]) {
    const {id,version}=项
    await 操作(kind,'favorite',{id,favorite:true,preview:{name:项.name}})
    assert.deepEqual((await 操作(kind,'library')).favorites[0].folders,['default'])
    if(!夹) 夹=(await 操作(kind,'folder',{op:'create',name:'创意'})).folders[0].key
    await 操作(kind,'folder',{op:'toggle',key:夹,id,selected:true})
    const 结果=await 操作(kind,'folder',{op:'create',name:kind,id})
    assert.equal(结果.favorites[0].folders.length,2)
    const 请求={id,version}
    const 本=await 操作(kind,'prepare',请求)
    assert.deepEqual(await 操作(kind,'prepare',请求),本)
    assert.equal((await 操作(kind,'library')).recent.length,0)
    assert.equal((await 调('GET')).value[kind+'s'][0].ready,true)
    await 操作(kind,'folder',{op:'delete',key:结果.folders.at(-1).key})
  }
  await 操作('node','folder',{op:'delete',key:夹})
  for (const kind of ['node','blueprint']) {
    const {favorites}=await 操作(kind,'library')
    assert.deepEqual(favorites[0].folders,['default'])
    await 操作(kind,'favorite',{id:favorites[0].id,favorite:false})
    assert.equal((await 操作(kind,'library')).favorites.length,0)
  }
})

import { 记录作品使用 } from './src/商店状态.js'
import { 本机安装版本 } from './src/商店入口.js'
test('准备、收藏和编辑不赋予评价资格，实际使用按项目事件去重，商店之间相互隔离', async t=>{
  const {根}=await 隔离环境(t)
  const 调=客户端(),目录=(await 调('GET')).value
  for(const [kind,项] of [['node',目录.nodes[0]],['blueprint',目录.blueprints[0]]]) {
    const {id,version}=项
    await 调('POST',{action:'favorite',kind,id,favorite:true})
    const {name}=(await 调('POST',{action:'prepare',kind,id,version})).value
    assert.equal(本机安装版本(kind,id),null)
    const 资产=kind==='node'?大师Of(name):模板Of(name)
    for(let i=0;i<2;i++) 记录作品使用(资产,kind,根,'一次成功')
    assert.equal(本机安装版本(kind,id),version)
    assert.equal(本机安装版本(kind,id,'https://other.example/catalog.json'),null)
    const {recent}=(await 调('POST',{action:'library',kind})).value
    assert.equal(recent[0].count,1)
    assert.equal(recent[0].id,id)
    assert.equal(JSON.stringify(recent).includes(根),false)
  }
})

import { 创建副本 } from './src/私人作品.js'
import { 作品身份,资产指纹 } from '../host/src/资产版本.js'
import { 商店视图,获取商店条目 } from './src/商店入口.js'
test('两位作者同名作品和新版原作可并存，继续编辑仅匹配准确来源',async t=>{
  await 隔离环境(t)
  for(const [kind,找] of [['node',大师Of],['blueprint',模板Of]]) {
    const 目录=await 读取商店目录()
    const 列=kind+'s'
    const 原=目录[列][0]
    const 同名={...原,id:'another-'+原.id,author:'另一位作者'}
    目录[列].push(同名)
    const 准备=项=>获取商店条目(目录,{kind,action:'prepare',id:项.id,version:项.version}).name
    const 甲=准备(原), 乙=准备(同名)
    assert.notEqual(甲,乙)
    const 初=资产指纹(找(甲).夹)
    const 私=创建副本(找(甲),kind==='blueprint',甲)
    const 稿=找(私.name)
    assert.equal(作品身份(稿.夹).显示名,原.name)
    const 新版={...原,version:'2.0.0'}
    目录[列][0]=新版
    assert.notEqual(准备(新版),甲)
    const 行=商店视图(目录)[列]
    assert.equal(行.find(x=>x.id===原.id).drafts[0].name,私.name)
    assert.equal(行.find(x=>x.id===同名.id).drafts.length,0)
    assert.equal(作品身份(稿.夹).改编自.version,原.version)
    assert.equal(资产指纹(找(甲).夹),初)
  }
})

test('实际写入项目后才出现节点使用记录，旧项目引用能追到当时版本',async t=>{
  const {根}=await 隔离环境(t)
  const 调=客户端(),目录=(await 调('GET')).value
  const {id,version}=目录.nodes.find(x=>x.agent==='dsh')
  const {name}=(await 调('POST',{action:'prepare',kind:'node',id,version})).value
  const 路=join(根,'验收项目')
  await mkdir(路)
  const 库=开信息库(路,{新建:true})
  try {
    assert.equal(本机安装版本('node',id),null)
    const {编号}=await 节点动作(路,{动作:'加节点',类型:'专家',大师:name,名字:'项目岗位'})
    assert.equal(节点Of(库,编号).专家,name)
    assert.ok(JSON.parse(项目信息(库,'来源节点:'+编号)).key)
    assert.equal(本机安装版本('node',id),version)
    assert.equal((await 调('POST',{action:'library',kind:'node'})).value.recent[0].count,1)
  } finally {关信息库(路)}
})
