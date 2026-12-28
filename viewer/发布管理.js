// 管理窗口内的变化摘要只给作者看。市场预览和最终请求分别挑出允许公开的字段。
function 发行版本号(上版,重大=false) {
  if (!上版) return '1.0';
  const [主,次] = 上版.split('.').map(Number);
  return 重大 ? (主+1)+'.0' : 主+'.'+(次+1);
}

const 作品标签输入 = 字 => [...new Set((字 || '').split(/[、,，]/).map(x=>x.trim()).filter(Boolean))];

// 原文只在本机按节点查看，不混入公开简介、封面和推荐索引。
function 核对图纸文字({React,本机,请求}) {
  const [键,选] = React.useState(''), [内容,设置] = React.useState(null);
  React.useEffect(()=>{
    if (!键) return;
    let 有效=true;
    请求('reviewText',{nodeKey:键,hash:本机.hash}).then(值=>{
      if (!有效) return;
      const 段 = [值.description,值.role];
      for (const 块 of [...(值.slots || []),...(值.promptBlocks || []),...(值.skillTexts || [])])
        段.push([块.name,块.description,块.text].filter(Boolean).join('\n'));
      for (const 行 of 值.experience || [])
        段.push((行.role==='user'?译('创作者'):译('助手'))+'\n'+行.text);
      设置(段.filter(Boolean).join('\n\n') || 译('此节点没有文字记录'));
    }).catch(e=>{ if (有效) 设置(e.message); });
    return ()=>{有效=false;};
  },[键,本机.hash]);
  return h('div',{className:'bp-ed-review'},
    h('select',{'aria-label':译('查看节点原文'),value:键,onChange:e=>{设置(null);选(e.target.value);}},
      h('option',{value:''},译('查看节点原文')),
      本机.nodes.map(x=>h('option',{key:x.key,value:x.key},x.key+' · '+x.name))),
    键 && h('pre',{key:键},内容 ?? 译('加载中…')));
}

function 发布前预览({React,kind,表,作品,封面,返回}) {
  const [选中,切换]=React.useState(0), [节,选节]=React.useState('');
  const 图纸=kind==='blueprint';
  const 条目={name:表.name,author:表.author,version:表.version,access:表.access,
    summary:表.summary,preview:表.preview,releaseHistory:表.notes?[{version:表.version,notes:表.notes}]:[]};
  const 图片=[封面.图片,...(封面.展示图 || [])].map((src,index)=>({src,index,图注:封面.图注?.[index-1]})).filter(x=>x.src);
  const 能看图=图纸 && 表.access==='free' && 作品.nodes?.length;
  const 结构=能看图 ? h(历史图形,{React,图:作品,选中:节,选择:选节}) :
    h('span',{className:'bp-market-node'},!图纸 && 作品图标(h,'M3 3H17V17H3ZM3 7H17M6 11H14M6 14H10'),
      h('b',null,图纸?译('暂无图纸预览'):表.name));
  const 缩略=能看图 ? 作品图标(h,'M2 7H8V13H2ZM12 2H18V8H12ZM12 12H18V18H12ZM8 10H10V5H12M10 10V15H12')
    : 图纸 ? null : 结构;
  return h('div',{className:'bp-ed-market'},市场作品详情(h,{
    条目,类型:kind,结构,缩略,图名:图纸 ? 译('图纸结构'):译('节点预览'),
    返回:h('button',{type:'button',onClick:返回},'← '+译('返回编辑')),
    作者补充:图纸 && 译('{n} 个节点',{n:作品.nodes?.length || 作品.nodeCount || 0}),
    图库:{选中,切换,图片,介绍:封面.介绍,损坏:()=>切换(-1)},
    规格:[[译('运行要求'),作品.dependencies?.join(' · ') || 作品.agent]],
    标签:h('small',null,[表.category,...作品标签输入(表.tags)].filter(Boolean).join(' · ')),
    收藏:{进行中:new Set([undefined])},操作:h('button',{disabled:true},译('安装'))
  }));
}

function 作品发布管理({React,会话,关闭}) {
  const {kind,name,changed}=会话;
  const [云,设云]=React.useState(null),[本机,设本机]=React.useState(null);
  const [表,设表]=React.useState(null),[封面,设封面]=React.useState({});
  const [预览,设预览]=React.useState(false),[确认,设确认]=React.useState(null);
  const [忙,设忙]=React.useState(false),[错误,设错]=React.useState(''),[反馈,设反馈]=React.useState('');
  const 锁=React.useRef(false),有效=React.useRef(true);
  const 请求=(action,params={})=>版本请求(kind,name,action,{assetId:本机?.id || 会话.assetId,
    ...(会话.fromAccount && {fromAccount:true}),...params});
  const 上架=云?.live, 待审=云?.pending, 上版=云?.history.at(-1);
  const 打开页面 = id => {
    关闭();
    window.dispatchEvent(new CustomEvent('blueprint-open-left-tab',{detail:{tab:kind==='node'?'node-store':'商店',作品:id,浏览:true}}));
  };
  const 执行=async fn=>{
    if(锁.current) return;
    锁.current=true;设忙(true);设错('');设反馈('');
    try { await fn(); }
    catch(e) { 设错(e.message); }
    finally { 锁.current=false;设忙(false); }
  };
  const 编辑=async (data,local,展示=false)=>{
    const 旧=data.pending || data.live;
    const 资料=await 编辑图文(kind,name,旧,!!data.pending,local.id,local.remoteOnly);
    设封面(资料);
    const history=data.history, latest=history.at(-1);
    设表({
      展示,name:旧?.name || local.name, author:旧?.author || data.defaultAuthor || data.author || '',
      summary:旧?.summary || local.summary,category:旧?.categories?.join('、') || '',preview:旧?.preview || '',
      tags:旧?.tags?.join('、') || '',confirmText:false,
      access:旧?.access || latest?.access || 'free',version:展示 ? 旧.version : data.pending?.version || 发行版本号(latest?.version),
      notes:data.pending?.notes || '',publicConfirmed:false
    });
  };
  const 载入=async()=>{
    const data=await 请求('status',{authorDefault:true});
    if (!有效.current) return;
    if (会话.view && data.live) { 打开页面(data.live.id);return; }
    const local=data.remoteOnly ? {id:data.assetId,remoteOnly:true} : await 请求('briefing',{assetId:data.assetId});
    设云(data);设本机(local);
    if(!local.remoteOnly && !data.live && !data.pending && !data.history.length) await 编辑(data,local);
  };
  React.useEffect(()=>{
    有效.current=true;
    执行(载入);
    return ()=>{有效.current=false;};
  },[]);
  const 改=(key,value)=>设表(old=>({...old,[key]:value}));
  const 按钮=(文,fn,类='',禁用=false)=>h('button',{type:'button',className:类,disabled:忙||禁用,onClick:fn},文);
  const 输入=(key,名,max,rows)=>h('label',null,名,h(rows?'textarea':'input',{rows,maxLength:max,
    disabled:忙,value:表[key],onChange:e=>改(key,e.target.value)}));
  const 返回=()=>{
    设错('');设确认(null);
    if (预览) 设预览(false);
    else if(表 && (上架 || 上版 || 待审)) 设表(null);
    else 关闭();
  };
  const 保存结果=async (data,action)=>{
    设云(data);设表(null);设预览(false);设确认(null);
    设反馈(action==='withdraw'?译('已设为非公开'):action==='cancel'?译('已撤回'):data.pending?译('已提交审核'):译('已更新 Printhub 页面'));
    if (!本机.remoteOnly && (data.live || data.pending)) await 保存发布封面(kind,data,undefined,name);
    await changed?.(data);
    if (!本机.remoteOnly) 设本机(await 请求('briefing'));
  };
  const 提交=()=>执行(async()=>{
    const 旧=待审 || 上架;
    const display={name:表.name.trim(),summary:表.summary.trim(),preview:表.preview.trim(),author:表.author.trim(),
      tags:作品标签输入(表.tags),categories:作品标签输入(表.category)};
    if(display.tags.length>4 || display.tags.some(x=>x.length>24)) throw new Error(译('最多 4 个标签，每个不超过 24 字'));
    if(!云.textBlueprints) delete display.tags;
    if(!表.展示 && 本机.textCount!=null && !表.confirmText) return;
    if(!display.name || !display.summary || !display.author) throw new Error(译('请填写名称、简介和作者'));
    const 图文=await 提交图文(kind,name,封面,旧,本机.id,本机.remoteOnly);
    const action=表.展示?'showcase':'publish';
    const params=表.展示 ? {version:上架.version,...图文,...(云.managementSupported?{display}:{})} :
      {version:表.version,hash:本机.hash,listingName:display.name,summary:display.summary,preview:display.preview,
        tags:display.tags,confirmText:表.confirmText,
        author:display.author,category:display.categories[0],categories:display.categories,access:表.access,notes:表.notes.trim(),
        replaceRevision:待审?.revision,...图文};
    await 保存结果(await 请求(action,params),action);
  });
  const 确定操作=()=>执行(async()=>{
    const action=确认;
    设确认(null);
    await 保存结果(await 请求(action,action==='withdraw'?{version:上架.version}:{revision:待审.revision}),action);
  });
  const 标题=预览?译('预览 Printhub 页面'):表?.展示?译('编辑展示资料'):表?上版?译('发布更新'):译('发布到 Printhub'):译('管理发布');
  const 受限转公开=([待审,上架,上版].some(x=>x?.access==='restricted') && 表?.access==='free' && !表.展示);
  const 变化=本机?.changes || [];
  const 变化项=变化.length>0 && h('ul',null,变化.map((改动,i)=>h('li',{key:i},改动)));
  const 仅改资料=表?.展示 && !云?.managementSupported;
  const 管理=云 && 本机 && h(React.Fragment,null,
    h('div',{className:'bp-ed-content',inert:确认?true:undefined},
      h('section',null,h('div',{className:'bp-ed-row'},h('h2',null,上架?.name || 待审?.name || 本机?.name || name),
        上架 && 按钮(译('查看 Printhub 页面')+' ↗',()=>打开页面(上架.id))),
        h('small',null,上架 ? (上架.access==='free'?译('公开下载'):译('授权下载'))+' · v'+上架.version : 译('非公开'))),
      待审 && h('section',null,h('div',{className:'bp-ed-row'},h('b',null,译('待审核')+' · v'+待审.version),
        !本机.remoteOnly && !待审.mediaOnly && 按钮(译('修改投稿'),()=>执行(()=>编辑(云,本机))),
        按钮(译('撤回投稿'),()=>设确认('cancel')))),
      上架 && h('section',null,h('div',{className:'bp-ed-row'},h('b',null,译('展示资料')),
        按钮(译('编辑展示资料'),()=>执行(()=>编辑(云,本机,true)),'',!!待审 || !云.mediaSupported)),
        h('p',null,待审?译('审核结束或撤回后可修改展示资料。'):译('只更新 Printhub 上的展示资料，版本和下载权限不变。'))),
      本机.remoteOnly ? h('p',null,译('更新版本请回到保存原稿的设备。')) :
      h('section',null,h('div',{className:'bp-ed-row'},h('b',null,译('本机作品')),
        按钮(上架?译('发布更新'):译('发布到 Printhub'),()=>执行(()=>编辑(云,本机)),'is-action',!!待审)),
        h('small',null,本机.modified?译('有未发布修改'):上架 && !待审 ?译('与已发布版本一致'):译('仅自己可见')),
        变化项),
      上版 && h('section',null,h('b',null,译('发布记录')),
        [...云.history].reverse().map(x=>h('div',{className:'bp-ed-entry',key:x.revision},
          h('code',null,'v'+x.version),h('small',null,x.date),h('span',null,x.notes))))),
    h('footer',{inert:确认?true:undefined},上架 && 按钮(译('设为非公开'),()=>设确认('withdraw'),'is-danger'),按钮(译('完成'),关闭)));
  const 填写=表 && !预览 && h(React.Fragment,null,
    h('div',{className:'bp-ed-content'},
      h('section',{className:'bp-ed-fields'},
        h(发布封面选择,{React,封面,设置:设封面,忙}),
        !仅改资料 && h('div',null,输入('name',译('作品展示名'),40),输入('summary',译('公开简介'),600,3),
          输入('author',译('作者'),100),输入('category',译('分类'),200),云.textBlueprints && 输入('tags',译('标签（用逗号分隔）'),110),输入('preview',译('公开预览'),1000,2))),
      表.展示 ? h('p',null,译('只更新 Printhub 上的展示资料，版本和下载权限不变。')) :
        h('section',null,
          h('div',{className:'bp-ed-row'},h('b',null,上版?'v'+上版.version+' → v'+表.version:'v'+表.version),
            上版 && !待审 && h('label',null,h('input',{type:'checkbox',disabled:忙,checked:表.version===发行版本号(上版.version,true),
              onChange:e=>改('version',发行版本号(上版.version,e.target.checked))}),译('重大更新'))),
          变化项,
          上版 && 云.managementSupported && h('div',null,输入('notes',译('更新说明'),500,2),
            变化.length>0 && !表.notes && 按钮(译('使用变化摘要'),()=>改('notes',变化.join('，').slice(0,500)))),
          h('p',null,[kind==='blueprint' && 译('{n} 个节点',{n:本机.nodes.length}),本机.cards>0 && 译('附带 {n} 个自定义节点',{n:本机.cards}),
            译('{n} 个文字插槽',{n:本机.slots}),...本机.dependencies].filter(Boolean).join(' · ')),
          (上版?.access==='restricted' || 待审?.access==='restricted' || 云.openPublishing===false) &&
            h('label',null,h('input',{type:'checkbox',disabled:忙,checked:表.access==='restricted',
              onChange:e=>设表({...表,access:e.target.checked?'restricted':'free',publicConfirmed:false})}),译('授权下载')),
          表.access==='free' && h('p',null,译('任何人均可下载完整内容，包括岗位提示词和文字插槽。')),
          本机.textCount!=null && h(React.Fragment,null,
            h('p',null,译('将分享提示词、技能文本和 {n} 条原始对话。请检查是否包含密钥或私人信息。',{n:本机.textCount})),
            h(核对图纸文字,{React,本机,请求}),
            h('label',null,h('input',{type:'checkbox',checked:表.confirmText,disabled:忙,onChange:e=>改('confirmText',e.target.checked)}),译('我确认分享这些文字'))),
          上架?.access==='restricted' && h('p',null,译('新版发布后，旧授权码将失效。')),
          受限转公开 && h('label',null,h('input',{type:'checkbox',checked:表.publicConfirmed,disabled:忙,onChange:e=>改('publicConfirmed',e.target.checked)}),译('我确认将授权作品改为公开下载')),
          表.access==='restricted' && 云.openPublishing && h('p',null,译('Printhub 暂不接受授权版更新，可以单独修改展示资料。')))),
    h('footer',null,按钮(译('预览 Printhub 页面'),()=>设预览(true),'',封面.处理中),
      按钮(译('取消'),返回),按钮(表.展示?译('更新展示'):译('确认发布'),提交,'is-action',
        封面.处理中 || (受限转公开 && !表.publicConfirmed) || (!表.展示 && 本机.textCount!=null && !表.confirmText) || (!表.展示 && 表.access==='restricted' && 云.openPublishing))));
  return h(版本窗口,{React,市场:预览,标题,关闭:确认?()=>设确认(null):返回,忙,错误},
    反馈 && h('p',{role:'status'},反馈),
    预览 ? h(发布前预览,{React,kind,表,作品:表.展示?上架:本机,封面,返回}) : 表 ? 填写 : 管理,
    !云 && !忙 && h('footer',null,按钮(译('重试'),()=>执行(载入))),
    确认 && h('div',{className:'bp-ed-mask'},h('form',{onSubmit:e=>{e.preventDefault();确定操作();}},
      h('b',null,确认==='withdraw'?译('设为非公开'):译('撤回投稿')),
      h('p',null,确认==='withdraw'?译('将停止下载并撤销授权，同时移除待审稿。已下载的副本会保留。'):译('只撤回待审内容，已公开的版本保持不变。')),
      h('footer',null,按钮(译('取消'),()=>设确认(null)),h('button',{type:'submit',className:'is-action',disabled:忙},译('确认'))))));
}
