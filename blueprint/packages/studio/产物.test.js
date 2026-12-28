import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, mkdir, symlink, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { 产物路径, 产物引用, 产物范围, 汇集产物, 安全产物文件 } from './src/产物.js'
import { 外部话里点名, 外部run文件页 } from './src/外部run产物.js'
import { 开信息库, 关信息库, 开节点 } from '../defaults/src/index.js'
import { 外部Agent们 } from '../defaults/src/外部agent/目录.js'
import { 对话记录相对 } from '../defaults/src/外部agent/Codex会话.js'
const call = (seq, id, name, args) => ({type:'tool/call', seq, time:seq*1000, data:{callId:id,name,arguments:JSON.stringify(args)}})
const result = (seq, id, isError=false, text='ok') => ({type:'tool/result',seq,time:seq*1000,data:{message:{content:[{type:'tool-result',toolCallId:id,isError,content:[{type:'text',text}]}]}}})

test('当前认识的保存是节点状态，不生成文档产物卡，即使正文引用了证据文件', () => {
  const value = { node:'0', problem:'证据在 [试玩](试玩.md)', responsibility:'我负责验收，工程交给子节点' }
  assert.deepEqual(产物引用([call(1,'context','node_context',value),result(2,'context',false,JSON.stringify(value))],'s','/project'), [])
})

test('通用入口内的写入、显式展示与提问仍投影实际产物；失败不收录', () => {
  const events = [
    call(1, 'write-via-gateway', 'call_tool', { name: 'write', arguments: { file_path: '方案.md' } }),
    result(2, 'write-via-gateway'),
    call(3, 'failed-via-gateway', 'call_tool', { name: 'write', arguments: { file_path: '失败.md' } }),
    result(4, 'failed-via-gateway', true),
    call(5, 'present-via-gateway', 'call_tool', { name: 'present_artifact', arguments: {} }),
    result(6, 'present-via-gateway', false, JSON.stringify({ artifactVersion: 1, artifact: { declared: true, path: '方案.md', title: '方案' } })),
    call(7, 'ask-via-gateway', 'call_tool', { name: 'ask_user_question', arguments: { questions: [{ question: '看 [方案](方案.md)' }] } }),
  ]
  assert.deepEqual(产物引用(events, 's', '/project').map(r => [r.path, r.source]), [
    ['方案.md', '写入'], ['方案.md', '交付入口'], ['方案.md', '提问引用'],
  ])
})

// 11-07 起问题就是正文：正文里引用的文件照正文引用收（不再另从 ask_user 里找）。
test('节点提问（正文）和已完成清单项显式引用的文件进入对应轮次的材料', () => {
  const events = [
    { type: 'assistant/message', seq: 0, time: 0, data: { message: { content: [{ type: 'text', text: '看 [方案](方案.md)' }] } } },
    call(1, 'ask', 'next', { ask_user: true, items_done: [{ id: 'L1', look: '[未交回](未交回.html)' }] }),
    result(2, 'ask', false, '这一步先停下。（这一问记作 Q1。）'),
    call(3, 'done', 'finish', { items_done: [{ id: 'L1', look: '打开 [原型](游戏.html)' }] }),
    result(4, 'done'),
  ]
  assert.deepEqual(产物引用(events, 's', '/project', 0, { materials: true }).map(r => [r.path, r.callId, r.source]), [
    ['方案.md', null, '展示'], ['游戏.html', 'done', '展示'],
  ])
})

test('只收成功写入和明确引用，排除读取、失败和未完成的工具调用；同事件去重', () => {
  const events = [call(1,'a','write',{file_path:'稿.md'}),result(2,'a'),call(3,'b','write',{file_path:'失败.md'}),result(4,'b',true),call(5,'c','read',{file_path:'参考.md'}),result(6,'c'),call(7,'d','write',{file_path:'未完成.md'}),
    {type:'assistant/message',seq:8,time:8000,data:{message:{content:[{type:'reasoning',text:'`秘密.md`'},{type:'text',text:'[稿件](稿.md) 和 `稿.md`'}]}}}]
  const refs = 产物引用(events,'s','/project')
  assert.deepEqual(refs.map(r=>[r.path,r.seq,r.source]), [['稿.md',2,'写入'],['稿.md',8,'展示']])
  assert.equal(refs[0].callId,'a')
  assert.deepEqual(产物引用(events,'s','/project',events.length),[])
})
test('图片生成脚本回执、read_image 的实际路径、assistant 内嵌 tool-call 都可恢复', () => {
  const events = [call(1,'a','bash',{}),result(2,'a',false,'截好了 · 素材/样张.png（1280x720）\n'),
    call(3,'b','read_image',{file_path:'x.png'}), result(4,'b',false,'<path>/project/素材/样张.png</path>'),
    {type:'assistant/message',seq:5,data:{message:{content:[{type:'tool-call',id:'c',name:'edit',arguments:{file_path:'index.html'}}]}}},result(6,'c')]
  assert.deepEqual(产物引用(events,'s','/project').map(r=>r.path),['素材/样张.png','素材/样张.png','index.html'])
})
test('范围按名册与会话父链汇集：根、子树、当前节点、整项目，循环不死锁', () => {
  const sessions=[{id:'root'},{id:'plan'},{id:'run'},{id:'do',parentSession:'run'},{id:'other'},{id:'loop',parentSession:'loop'}]
  const roster=[{id:'0',会话:'root'},{id:'1',会话:'plan',交给:'0'},{id:'1.1',会话:'run',交给:'1'},{id:'2',会话:'other',交给:'0'}]
  assert.deepEqual(产物范围(sessions,'plan',roster).map(s=>s.id),['plan','run','do'])
  assert.deepEqual(产物范围(sessions,'run',roster,'self').map(s=>s.id),['run'])
  assert.equal(产物范围(sessions,'root',roster).length,5)
  assert.equal(产物范围(sessions,'root',roster,'project').length,6)
})
test('路径只在项目内，剔除系统账、远程网址和不支持的程序文件', () => {
  for(const p of ['../x.md','/outside/x.png','https://x/a.png','系统文档/账.md','.hidden/a.md','node_modules/a.html','script.js','%2e%2e/x.png']) assert.equal(产物路径('/project',p),null,p)
  assert.equal(产物路径('/project','/project/有 空格/稿.md:12').path,'有 空格/稿.md')
})
test('Windows 的写入和正文引用都折为项目相对路径，拒绝跨盘、跨共享和网址', () => {
  const root = 'D:\\工作 空间\\蓝图\\'
  const 稿 = { path: '文章/初稿.md', kind: 'document' }
  for (const 路 of ['d:\\工作 空间\\蓝图\\文章\\初稿.md', 'D:/工作%20空间/蓝图/文章/初稿.md#L9', '.\\文章\\初稿.md:12:3']) {
    assert.deepEqual(产物路径(root, 路), 稿, 路)
  }
  assert.deepEqual(产物路径(root, '初稿.md', { cwd: '文章' }), 稿)
  const 共享 = '\\\\资料库\\共享 目录\\蓝图'
  assert.deepEqual(产物路径(共享, 共享 + '\\文章\\初稿.md'), 稿)
  assert.equal(产物路径(共享, '\\\\资料库\\其他\\蓝图\\文章\\初稿.md'), null)
  for (const 路 of ['D:初稿.md', 'C:/工作 空间/蓝图/初稿.md', 'D:/工作 空间/蓝图副本/初稿.md', '..\\初稿.md',
    '%2e%2e%5c初稿.md', 'https://站点/初稿.md', 'file:///D:/工作 空间/蓝图/文章/初稿.md', '.blueprint\\记录.md', 共享 + '\\初稿.md']) {
    assert.equal(产物路径(root, 路, { any: true }), null, 路)
  }
  assert.equal(产物路径('/project', 'D:/工作 空间/蓝图/初稿.md'), null)
})
test('同文件合并来源、原文节选、删除标记、子代理归属与符号链接边界', async () => {
  const root=await mkdtemp(join(tmpdir(),'gallery-')), outside=await mkdtemp(join(tmpdir(),'outside-'))
  try {
    await writeFile(join(root,'稿.md'),'# 当前稿件\n全文'); await writeFile(join(outside,'外部.md'),'private')
    await symlink(join(outside,'外部.md'),join(root,'逃逸.md'))
    const refs=[{path:'稿.md',kind:'document',title:'稿',session:'do',seq:1,time:10,source:'写入'},
      {path:'稿.md',kind:'document',title:'稿',session:'do',seq:2,time:20,source:'写入'},
      {path:'删除.md',kind:'document',session:'do',seq:3,time:30,source:'写入'},
      {path:'虚构.md',kind:'document',session:'do',seq:4,time:40,source:'引用'},
      {path:'逃逸.md',kind:'document',session:'do',seq:5,time:50,source:'写入'}]
    const items=await 汇集产物(root,refs,[{id:'1',会话:'run',name:'执行'}],[{id:'do',parentSession:'run'}])
    assert.equal(items.length,3)
    const doc=items.find(a=>a.path==='稿.md');assert.equal(doc.history.length,2);assert.equal(doc.nodeName,'执行');assert.equal(doc.excerpt,'# 当前稿件\n全文')
    assert.equal(items.find(a=>a.path==='逃逸.md').available,false)
    assert.equal(items.find(a=>a.path==='删除.md').available,false)
    await assert.rejects(安全产物文件(root,'逃逸.md'))
  } finally {await rm(root,{recursive:true,force:true});await rm(outside,{recursive:true,force:true})}
})

test('网页封面只取安全的同名图片，标记旧封面；无封面仍保留网页', async () => {
  const root=await mkdtemp(join(tmpdir(),'gallery-cover-'))
  try {
    await writeFile(join(root,'demo.html'),'<title>网页</title>')
    await writeFile(join(root,'demo.png'),'cover')
    await writeFile(join(root,'plain.html'),'<title>无封面</title>')
    const {utimes}=await import('node:fs/promises')
    await utimes(join(root,'demo.png'),1,1)
    const refs=['demo.html','plain.html'].map(path=>({path,kind:'web',title:path,session:'s',seq:1,time:1,source:'写入'}))
    const items=await 汇集产物(root,refs,[],[])
    assert.equal(items.find(x=>x.path==='demo.html').cover.path,'demo.png')
    assert.equal(items.find(x=>x.path==='demo.html').cover.stale,true)
    assert.equal(items.find(x=>x.path==='plain.html').cover,undefined)
    assert.equal(items.find(x=>x.path==='plain.html').available,true)
  } finally { await rm(root,{recursive:true,force:true}) }
})

test('media_call 出的图一回来就算写出的文件（出一张认一张，不等话里点名）；回执不是 JSON 不认', () => {
  const events = [
    call(1, 'm1', 'media_call', { connection: 'c', model: 'img', prompt: '雨夜' }),
    result(2, 'm1', false, JSON.stringify({ ok: true, files: [{ path: '/project/素材/AI生成/雨夜-1.png', kind: 'image' }, { path: '/project/素材/AI生成/雨夜-2.png' }] })),
    call(3, 'm2', 'media_call', { job: 'j1' }),
    result(4, 'm2', false, '任务还在排队'),
  ]
  assert.deepEqual(产物引用(events, 's', '/project').map(r => [r.path, r.source, r.callId]), [
    ['素材/AI生成/雨夜-1.png', '写入', 'm1'], ['素材/AI生成/雨夜-2.png', '写入', 'm1'],
  ])
})

test('外部节点话里点名的文件：链接末尾的行号去掉，visualize 内嵌组件的 path 也算，认不出的组件不算', () => {
  const 根 = '/p/新项目 26'
  const 文 = `看 [《空间与六幕》](<${根}/设计/03-空间与六幕.md:21>)、[清单](./清单.md#L3-L9)、\`地图/a.md:4:2\`\n`
    + `visualize{"path":"${根}/地图/old-town.html"} 还有 别的{"path":"${根}/不算.html"}`
  assert.deepEqual(外部话里点名(文), [`${根}/地图/old-town.html`, `${根}/设计/03-空间与六幕.md`, './清单.md', '地图/a.md'])
  assert.deepEqual(外部话里点名('visualize{坏的}'), [])
})

test('文件廊从每种外部 Agent 已有的回复里收录项目文件', async t => {
  const 根 = await mkdtemp(join(tmpdir(), 'blueprint-external-gallery-'))
  const 库 = 开信息库(根, { 新建: true })
  t.after(async () => { 关信息库(根); await rm(根, { recursive: true, force: true }) })
  await mkdir(join(根, '文章'))
  const 草稿 = '文章/2027年，AI不会裁掉你，它只是不再招你.md'
  const 绝对路径 = join(根, 草稿)
  await Promise.all([草稿, '用户提到的文件.md'].map(路 => writeFile(join(根, 路), '# 正文')))
  for (const { key, 类型, 名 } of 外部Agent们) await t.test(名, async () => {
    const 谁 = 类型 === 'claude-code' ? 'claude' : key
    const id = 开节点(库, { 类型, 名字: 名 })
    const 日志 = join(根, 对话记录相对(id))
    await mkdir(dirname(日志), { recursive: true })
    const 记录 = [
      { 谁: '你', 类: '话', 文: '参考 `用户提到的文件.md`' },
      { 谁, 类: '话', 文: `初稿写好了，放在 [草稿](<${绝对路径}:1>)。也可以看 \`尚未写出的文件.md\`。` },
    ]
    await writeFile(日志, 记录.map(条 => JSON.stringify(条)).join('\n'))
    const 页 = await 外部run文件页(根, { id, session: 根 })
    assert.deepEqual(页.items.map(项 => [项.path, 项.available, 项.excerpt]), [[草稿, true, '# 正文']])
  })
})

test('PowerShell 回执的空格、中文、CRLF 和 UNC 路径完整保留，跨盘结果不退化为同名文件', () => {
  for (const root of ['D:\\工程\\Game Demo', '\\\\资料库\\共享 项目\\Game Demo']) {
    const events = [
      call(1, 'ps', 'pwsh', { workdir: '输出 目录' }),
      result(2, 'ps', false, [
        root + '\\图册\\作品 成品.png',
        'C:\\别处\\错误 成品.pdf',
        '生成了 "当前 报告.md"',
        'FullName : ' + root + "\\O'Brien\\新 文件.jpg",
        '"\\\\其他\\共享\\错 图.png"',
        '.\\说明 资料.pdf',
      ].join('\r\n')),
    ]
    for (const materials of [true, false]) assert.deepEqual(产物引用(events, 's', root, 0, { materials }).map(ref => ref.path),
      ['图册/作品 成品.png', '输出 目录/当前 报告.md', "O'Brien/新 文件.jpg", '输出 目录/说明 资料.pdf'])
  }
})
