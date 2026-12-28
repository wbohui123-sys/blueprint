import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'


const source = ['../../../viewer/资源操作.js','../../../viewer/商店浏览.js', './我的模板.js'].map(file =>
  readFileSync(new URL(file, import.meta.url),'utf8').replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
const walk = node => node?.children ? [node,...node.children.flat(Infinity).flatMap(walk)] : []

test('示例模板有普通模板的操作，星标实时置前，授权内容保留原有公开限制', async () => {
  const requests = [], stars = [], refresh = [], states = [], events = []
  const 模板星们 = new Set()
  let index = 0
  const view = runInNewContext(source+'\n我的模板', {
    window:{dispatchEvent:e=>events.push(e)},CustomEvent:class {constructor(type,{detail}){this.type=type;this.detail=detail}},
    示例模板字: 文 => 文, 译:(text,args) => text.replace('{name}',args?.name).replace('{n}',args?.n),
    h:(type,props,...children) => ({type,props:props || {},children}),
    React:{useEffect(){},useState(value) {
      const key = index++
      if (!(key in states)) states[key] = value
      return [states[key], next => { states[key] = next }]
    },useRef:current => ({current})},
    图纸缩略图:'svg', 灰树取景:()=>null, 图纸缩略规格:{},
    fetch:async (url,options) => {
      const data = JSON.parse(options.body)
      requests.push(data)
      return {ok:true,json:async () => ({ok:true,value:{name:data.newName}})}
    }
  })
  const 模板们 = [{名:'短片'}, {名:'短片（副本）',已公开:true,发布状态:'公开'},
    {名:'示例',系统:true},{名:'研究',受保护:true,商店版本:'1.2'}].map(模 => ({节点们:[], ...模}))
  const render = () => {
    index = 0
    return walk(view({模板们, 模板星们, 星模板:name => {
      stars.push(name)
      if (!模板星们.delete(name)) 模板星们.add(name)
    },
      删模板:async name => 模板们.splice(模板们.findIndex(模 => 模.名 === name), 1),
      刷新模板:async name => refresh.push(name)}))
  }
  const cards = render().filter(x => x.type === 'article')
  const buttons = i => walk(cards[i]).filter(x => x.type === 'button')
  const actions = i => buttons(i).filter(x => typeof x.children[0] === 'string').map(x => x.children[0])
  assert.equal(walk(cards[0]).find(x => x.props.popover === 'auto').props['aria-label'], '「短片」的更多操作')
  assert.ok(walk(cards[0]).find(x => x.props.className === 'bp-market-cover'))
  assert.deepEqual(actions(0), ['使用','修改','新建副本','历史版本','发布到 Printhub','删除'])
  assert.deepEqual(actions(2), ['使用','修改','新建副本','历史版本','发布到 Printhub','删除'])
  assert.ok(!actions(3).includes('发布到 Printhub'))
  assert.ok(actions(1).includes('管理发布'))
  assert.ok(actions(1).includes('查看 Printhub 页面'))
  buttons(2).find(x => x.props['aria-label'] === '加星标 示例').props.onClick()
  const 名次 = () => render().filter(x => x.type === 'article').map(x => x.props['aria-label'])
  assert.deepEqual(名次(), ['示例','短片','短片（副本）','研究'])
  const 示例卡 = render().find(x => x.type === 'article' && x.props['aria-label'] === '示例')
  walk(示例卡).find(x => x.props['aria-label'] === '取消星标 示例').props.onClick()
  assert.deepEqual(名次(), ['短片','短片（副本）','示例','研究'])
  assert.deepEqual(stars,['示例','示例'])
  assert.equal(requests.length,0)
  buttons(0).find(x=>x.children[0]==='发布到 Printhub').props.onClick()
  assert.equal(events.at(-1).detail.name,'短片')
  await events.at(-1).detail.changed()
  buttons(1).find(x=>x.children[0]==='管理发布').props.onClick()
  assert.equal(events.at(-1).type,'blueprint-asset-release')
  await events.at(-1).detail.changed()
  buttons(0).find(x=>x.children[0]==='历史版本').props.onClick()
  assert.equal(events.at(-1).type,'blueprint-asset-history')
  await buttons(0).find(x => x.children[0] === '新建副本').props.onClick()
  assert.equal(requests.length,0)
  const dialog = render().find(x => x.type?.name === '资源命名框')
  assert.equal(dialog.props.kind, 'blueprint')
  assert.equal(dialog.props.原名, '短片')
  dialog.props.关闭()
  assert.equal(render().some(x => x.type?.name === '资源命名框'), false)
  await dialog.props.完成('自选名字')
  assert.deepEqual(refresh,['短片','短片（副本）','自选名字'])
  render().find(x => x.children[0] === '全部').props.onClick()
  render().find(x => x.children[0] === '删除').props.onClick()
  const 确认框 = () => render().find(x => x.type?.name === '资源回收确认框')
  assert.equal(确认框().props.名,'短片')
  assert.equal(render().some(x => x.children[0] === '移入回收站'),false)
  确认框().props.关闭()
  assert.equal(确认框(),undefined)
  assert.equal(名次().length,4)
  render().find(x => x.children[0] === '删除').props.onClick()
  await 确认框().props.确认()
  assert.equal(确认框(),undefined)
  assert.deepEqual(名次(), ['短片（副本）','示例','研究'])
  assert.equal(render().some(x => x.props.role === 'status'), false)
})

for (const kind of ['blueprint','node']) test(kind+' 副本命名预选可用名，允许同名，空名和取消不提交，出错可修改后再试', async () => {
  const calls = [], created = [], states = [], refs = []
  let i, j, closed = 0, selected = 0, 公开 = false
  const dialog = runInNewContext(source+'\n资源命名框', {
    译:(text,args) => text.replace('{n}',args?.n),
    h:(type,props,...children) => ({type,props:props || {},children}),
    React:{
      useRef(value) { return refs[j++] ||= {current:value ?? { showModal(){}, close(){}, focus(){}, select(){ selected++ } }} },
      useLayoutEffect(fn) { if (!selected) fn() },
      useState(initial) {
        const index = i++
        if (!(index in states)) states[index] = typeof initial === 'function' ? initial() : initial
        return [states[index],value => { states[index] = value }]
      }
    },
    fetch:async (_,options) => {
      const body = JSON.parse(options.body)
      calls.push(body)
      if (body.action === 'upload') return {ok:true,json:async () => ({ok:true,value:{file:'暂存封面'}})}
      if (body.visible && !body.listingName) return {ok:true,json:async () => ({ok:true,value:{nameConflict:true,suggestedName:'短片（2）'}})}
      if (calls.length === 1) return { ok:false,json:async () => ({message:'名称冲突'}) }
      return { ok:true,json:async () => ({ok:true,value:{name:body.newName}}) }
    }
  })
  const render = () => {
    i = j = 0
    return dialog({ kind,公开,原名:'短片',列表:[{名:'短片'},{名:'短片（副本）'},{名:'Video'}],
      关闭:()=>{closed++},完成:name=>created.push(name) })
  }
  const field = type => walk(render()).find(x => x.type === type).props
  const type = value => field('input').onChange({target:{value}})
  const event = {preventDefault(){}}
  const submit = () => field('form').onSubmit(event)
  assert.equal(field('input').value,'短片（副本 2）')
  assert.equal(selected,1)
  render().props.onCancel(event)
  assert.equal(closed,1)
  type('  '); await submit()
  assert.equal(calls.length,0)
  type('短片'); await submit()
  assert.equal(calls[0].newName,'短片')
  assert.ok(field('input')['aria-invalid'])
  assert.equal(field('input').value,'短片')
  assert.equal(field('p').role,'alert')
  assert.equal(closed,1)
  type('  城市短片  ')
  await Promise.all([submit(),submit()])
  assert.equal(calls.length,2)
  assert.deepEqual(calls.at(-1),{kind,name:'短片',action:'copy',newName:'城市短片'})
  assert.deepEqual(created,['城市短片'])
  assert.equal(closed,2)
  公开 = true
  states.length = refs.length = selected = 0
  assert.equal(render().props['aria-label'],kind === 'node' ? '是否公开节点？' : '是否公开图纸？')
  const 上传 = () => walk(render()).find(x => x.type?.name === '发布封面选择')
  assert.ok(上传())
  render().props.onCancel(event)
  assert.equal(calls.length,2)
  上传().props.设置({图片:'测试本机图片',处理中:true})
  await submit()
  assert.equal(calls.length,2)
  上传().props.设置({图片:'测试本机图片'})
  await submit()
  assert.deepEqual(calls.at(-2),{kind,name:'短片',action:'upload',image:'测试本机图片'})
  const showcase = {cover:'暂存封面',images:[],description:''}
  assert.deepEqual(calls.at(-1),{kind,name:'短片',action:'visibility',visible:true,access:'free',showcase})
  assert.equal(上传().props.封面.图片,'测试本机图片')
  assert.equal(field('input').value,'短片（2）')
  type('城市分镜')
  await submit()
  assert.deepEqual(calls.at(-1),{kind,name:'短片',action:'visibility',visible:true,access:'free',showcase,listingName:'城市分镜'})
  assert.equal(created.at(-1),'短片')
})


test('编辑器的另存命名框预选可用名，回车提交当前画布，不请求复制旧文件', async () => {
  const refs = [], input = {select(){}}, result = []
  const react = {
    useRef: value => { const ref = {current:value}; refs.push(ref); return ref },
    useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}],
    useLayoutEffect: run => { refs[0].current = {showModal(){},close(){}}; refs[1].current=input; run() }
  }
  const dialog = runInNewContext(source+'\n资源命名框', {
    译:(text,args) => text.replace('{n}',args?.n),
    h:(type,props,...children) => ({type,props:props || {},children})
  })
  const nodes = walk(dialog({React:react, 原名:'短片',列表:[{名:'短片（副本）'}],
    另存:async name => {result.push(name); return {name}},关闭:()=>result.push('关闭'),完成:name=>result.push(name)}))
  assert.equal(nodes[0].props['aria-label'],'另存为副本')
  assert.equal(nodes.find(x => x.type === 'input').props.value,'短片（副本 2）')
  await nodes.find(x => x.type === 'form').props.onSubmit({preventDefault(){}})
  assert.deepEqual(result,['短片（副本 2）','关闭','短片（副本 2）'])
})

test('封面按 16:9 居中取景，拒绝损坏、过大或不支持的文件', async () => {
  const calls = [], ctx = {
    fillRect(){}, drawImage(_bitmap, ...位置){calls.push(位置)}
  }
  const canvas = {getContext:()=>ctx, toDataURL:type=>type}
  const 生成 = runInNewContext(source+'\n生成市场封面', {
    译:text=>text, document:{createElement:()=>canvas},
    createImageBitmap:async file=>{
      if (!file.width) throw new Error('decode')
      return {...file,close(){calls.push('已释放')}}
    }
  })
  const png = {type:'image/png',size:12000,width:480,height:480}
  assert.equal(await 生成(png),'image/webp')
  assert.deepEqual([canvas.width,canvas.height],[960,540])
  assert.deepEqual(calls,[[0,-210,960,960],'已释放'])
  await 生成({...png, width:1200, height:2400}, true)
  assert.deepEqual([canvas.width,canvas.height],[800,1600])
  assert.deepEqual(calls.slice(-2),[[0,0,800,1600],'已释放'])
  await assert.rejects(生成({...png,type:'video/mp4'},true),/JPG/)
  await assert.rejects(生成({...png,size:11*1024*1024}),/10 MB/)
  await assert.rejects(生成({...png,type:'image/svg+xml'}),/JPG/)
  await assert.rejects(生成({...png,width:0}),/无法读取图片/)
})

test('本地封面跟随待审核版本，恢复结构图不更改线上版本和发布数据', async () => {
  const 保存 = []
  const 写入 = runInNewContext(source+`
    本机市场封面 = async (kind, [item], image) => 保存.push([kind,item.id,item.version,image])
    保存发布封面`, {保存})
  const data = {pending:{id:'mine',version:'1.1'},live:{id:'mine',version:'1.0'}}
  await 写入('node',data,'本机封面')
  await 写入('node',data,'')
  await 写入('blueprint',{live:data.live},undefined)
  assert.deepEqual(JSON.parse(JSON.stringify(保存)),[['node','mine','1.1','本机封面'],['node','mine','1.1','']])
  assert.deepEqual(data,{pending:{id:'mine',version:'1.1'},live:{id:'mine',version:'1.0'}})
})

test('个人库用本机名关联封面，区分图纸、节点、安装版本和上架版本', async () => {
  const 记录 = []
  const api = runInNewContext(source+`
    本机市场封面 = async (kind, [item], image, key) => 记录.push([item.id, item.version, key])
    use市场封面 = (_, kind, items) => items.map(x => x.本机键)
    ;({ 保存发布封面, 关联安装封面, use个人封面 })`, { 记录, indexedDB:{} })
  const live = {id:'listing',version:'1.0',name:'不同的商店名'}
  await api.保存发布封面('blueprint',{live},'自选图片','短片')
  await api.关联安装封面('node',live,'短片')
  const 个人 = {名:'短片',发布状态:'公开'}, 安装 = {名:'短片',商店版本:'1.0'}
  const 读键 = (kind, item) => api.use个人封面(null, kind, [item])[0]
  assert.deepEqual(记录[0][2],读键('blueprint',个人))
  assert.deepEqual(记录[1][2],读键('node',安装))
  assert.notDeepEqual(记录[0][2],读键('node',个人))
  assert.notDeepEqual(记录[1][2],读键('node',{...安装,商店版本:'1.1'}))
  assert.equal(读键('blueprint',{名:'短片'}),undefined)
})

test('本机介绍、图注与图片一同保存，兼容旧版图片数组和纯文字介绍', () => {
  const { 发布图片值, 展示资料 } = runInNewContext(source+'\n;({发布图片值,展示资料})')
  const 图片 = ['第一张','第二张']
  assert.equal(展示资料(图片).展示图,图片)
  assert.equal(发布图片值({图片:'旧封面'}),'旧封面')
  assert.equal(发布图片值({介绍:'  一段说明  '}).介绍,'一段说明')
  const 值 = 发布图片值({图片:'封面',展示图:图片,介绍:'作品',图注:['用途','效果'],处理中:true})
  assert.deepEqual(JSON.parse(JSON.stringify(值)),{图片:'封面',展示图:图片,介绍:'作品',图注:['用途','效果']})
})

test('图纸和节点只给已安装的旧版本提示更新，保留副本或离线不影响原库',async()=>{
  for (const kind of ['blueprint','node']) {
    let 目录=null,次数=0,离线=false
    const 源=readFileSync(new URL('../../../viewer/资源操作.js',import.meta.url),'utf8')
    const 更新=runInNewContext(源+'\n;use市场更新',{AbortController,fetch:async()=>{
      次数++
      if (离线) throw new Error('离线')
      return {ok:true,json:()=>({ok:true,value:{[kind==='node'?'nodes':'blueprints']:[{id:'market',version:'2.0'}]}})}
    }})
    const hooks={useState:()=>[目录,x=>{目录=x}],useEffect:fn=>fn()}
    const 私人={名:'本机作品'}
    更新(hooks,kind,[私人])
    assert.equal(次数,0)
    const 原版={名:'原来安装的副本',商店编号:'market',商店版本:'1.0'}
    const 库=[原版,私人]
    assert.equal(更新(hooks,kind,库),库)
    await new Promise(ok=>setImmediate(ok))
    assert.equal(更新(hooks,kind,库)[0].有更新,true)
    assert.equal(原版.有更新,undefined)
    assert.equal(更新(hooks,kind,[...库,{...原版,商店版本:'2.0'}])[0],原版)
    await new Promise(ok=>setImmediate(ok))
    目录=null;离线=true
    assert.equal(更新(hooks,kind,库),库)
    await new Promise(ok=>setImmediate(ok))
    assert.equal(目录,null)
  }
})

test('个人库改名保留封面，清除封面后不再使用旧缓存',()=>{
  const 封面=runInNewContext(source+'\n;个人作品封面')
  const 缓存=new Map([['原名','旧缓存']])
  const 作品封面={id:'listing',key:'preview'}
  assert.equal(封面({名:'原名'},缓存),'旧缓存')
  assert.equal(封面({名:'新名',作品封面},缓存),'/studio/api/store/media/listing/preview/0')
  assert.equal(封面({名:'新名',待审核:true,作品封面},缓存),'/studio/api/store/draft/listing/preview/0')
  assert.equal(封面({名:'原名',作品封面:null},缓存),'')
})
