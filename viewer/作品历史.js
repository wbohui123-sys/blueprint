// 使用只读数据绘制预览，不装入模板或运行节点。两个面板共享窗口、焦点管理和离开行为。
function 作品版本窗口({ React }) {
  const [会话,设置] = React.useState(null);
  React.useEffect(() => {
    const 打开 = event => {
      const 资料 = event.detail;
      if (!['node','blueprint'].includes(资料?.kind) || !(资料.name || 资料.id)) return;
      设置(old => old || { ...资料,历史:event.type === 'blueprint-asset-history' });
    };
    window.addEventListener('blueprint-asset-history',打开);
    window.addEventListener('blueprint-asset-release',打开);
    return () => {
      window.removeEventListener('blueprint-asset-history',打开);
      window.removeEventListener('blueprint-asset-release',打开);
    };
  },[]);
  if (!会话) return null;
  return h(会话.历史 ? 作品历史 : 作品发布管理, { React,会话,关闭:()=>设置(null) });
}

function 版本窗口({ React,历史,市场,标题,关闭,忙,错误,children }) {
  const 框 = React.useRef(null);
  React.useLayoutEffect(() => {
    const el = 框.current;
    el.showModal();
    return () => el.close();
  },[]);
  return h('dialog',{ref:框,'aria-label':标题,className:'bp-editions'+(历史 ? ' is-history':市场?' is-market':''),
    'data-shortcut-modal':'',onKeyDown:e=>e.stopPropagation(),onCancel:e=>{ e.preventDefault(); if (!忙) 关闭(); }},
    h('header',null,h('strong',null,标题),忙 && h('small',{role:'status'},译('处理中…')),
      h('button',{type:'button','aria-label':译('关闭'),disabled:忙,onClick:关闭},'×')),
    错误 && h('p',{role:'alert'},错误),children);
}

const 版本文字 = value => value == null ? '' : typeof value === 'object'
  ? (Array.isArray(value) ? value : Object.values(value)).map(版本文字).filter(Boolean).join(' · ') : String(value);
const 版本节点标识 = node => node.stableId || node.key;
function 版本差异(之前,现在) {
  const 按节点 = 图 => new Map((图.nodes || []).map(n => [版本节点标识(n),n]));
  const 旧 = 按节点(之前), 新 = 按节点(现在);
  const 比较 = (节点,集合) => {
    const { key,after,stableId,parallelGroup,...内容 } = 节点;
    const 身份 = k => 集合.nodes.find(x=>x.key===k)?.stableId || k || '';
    return JSON.stringify([内容,身份(after),身份(parallelGroup)]);
  };
  const 变更 = new Map();
  for (const [id,节] of 旧) {
    if (!新.has(id)) 变更.set(id,'removed');
    else if (比较(节,之前)!==比较(新.get(id),现在)) 变更.set(id,'changed');
  }
  for (const id of 新.keys()) if (!旧.has(id)) 变更.set(id,'added');
  return {旧,新,变更};
}

function 历史图形({React,图,选中,选择,变化}) {
  const [倍率,缩放] = React.useState(1);
  const 竖 = 图.direction === '竖' || 图.direction === 'vertical';
  const 原 = 图.nodes || [];
  const 节点 = 原.concat(变化 ? [...变化.新].filter(([id])=>!变化.旧.has(id)).map(([,n])=>n) : []);
  const 旧键 = new Map(原.map(n=>[n.key,版本节点标识(n)]));
  const 新键 = new Map([...(变化?.新 || [])].map(([id,n])=>[n.key,id]));
  const 位置 = new Map(), 排数 = new Map(), 深度 = new Map();
  const 上游 = new Map((图.links || []).map(x=>[x.to,x.from]));
  const 层 = (n,已访=new Set()) => {
    const id = 版本节点标识(n);
    if (深度.has(id)) return 深度.get(id);
    if (已访.has(id)) return 0;
    已访.add(id);
    const 父 = 原.find(x=>x.key===(n.after || 上游.get(n.key)));
    const v = 父 ? 层(父,已访)+1 : 0;
    深度.set(id,v);
    return v;
  };
  const 边 = (表,键) => {
    const 线 = 表.links?.length ? 表.links : 表.nodes.filter(n=>n.after).map(n=>({from:n.after,to:n.key}));
    return new Map(线.map(x=>[键.get(x.from),键.get(x.to)]).map(pair=>[JSON.stringify(pair),pair]));
  };
  const 旧线 = 边(图,旧键), 新线 = 变化 ? 边({nodes:[...变化.新.values()],links:变化.新线},新键) : 旧线;
  const 宽 = 134, 高 = 48;
  for (const n of 节点) {
    const i = 层(n), j = 排数.get(i) || 0;
    排数.set(i,j+1);
    位置.set(版本节点标识(n),{ i,j });
  }
  const 行 = Math.max(1,...排数.values());
  for (const p of 位置.values()) {
    const offset = p.j + (行 - 排数.get(p.i))/2;
    p.x = 24 + (竖 ? offset : p.i)*(竖 ? 154 : 184);
    p.y = 24 + (竖 ? p.i : offset)*(竖 ? 88 : 66);
  }
  // 手动挪动的节点在预览里保留相对位置。坐标异常或导致重叠时回到可读的分层布局。
  const 摆放 = 节点.map(n=>{
    const p=位置.get(版本节点标识(n));
    const 坐标 = k=>(Number.isFinite(n.position?.[k]) ? n.position[k]*.6 : p[k]) + (Number.isFinite(n.offset?.[k]) ? n.offset[k]*.6 : 0);
    return {p,x:坐标('x'),y:坐标('y')};
  });
  const 覆盖 = 摆放.some((a,i)=>Math.abs(a.x-a.p.x)>4096 || Math.abs(a.y-a.p.y)>4096 ||
    摆放.slice(0,i).some(b=>Math.abs(a.x-b.x)<宽+4 && Math.abs(a.y-b.y)<高+4));
  if (!覆盖) {
    const 左=Math.min(...摆放.map(a=>a.x)),顶=Math.min(...摆放.map(a=>a.y));
    for (const {p,x,y} of 摆放) { p.x=x-左+24; p.y=y-顶+24; }
  }
  const width = Math.max(0,...[...位置.values()].map(x=>x.x))+宽+24;
  const height = Math.max(0,...[...位置.values()].map(x=>x.y))+高+24;
  return h('div',{className:'bp-ed-map'},
    h('div',{className:'bp-ed-zoom'},
      h('button',{type:'button',onClick:()=>缩放(Math.max(.3,倍率-.15)),'aria-label':译('缩小')},'−'),
      h('button',{type:'button',onClick:()=>缩放(1)},Math.round(100*倍率)+'%'),
      h('button',{type:'button',onClick:()=>缩放(Math.min(2,倍率+.15)),'aria-label':译('放大')},'+')),
    h('div',{className:'bp-ed-scroll',tabIndex:0},
      h('div',{style:{width:width*倍率,height:height*倍率,margin:'auto',overflow:'hidden'}},
        h('div',{style:{position:'relative',width,height,transform:'scale('+倍率+')',transformOrigin:'top left'}},
          h('svg',{width,height,fill:'none','aria-hidden':true},[...new Map([...旧线,...新线])].map(([key,[from,to]])=>{
            const a=位置.get(from), b=位置.get(to);
            if (!a || !b) return null;
            const d=竖 ? 'M'+(a.x+宽/2)+' '+(a.y+高)+' V'+((a.y+b.y+高)/2)+' H'+(b.x+宽/2)+' V'+b.y
              : 'M'+(a.x+宽)+' '+(a.y+高/2)+' H'+((a.x+b.x+宽)/2)+' V'+(b.y+高/2)+' H'+b.x;
            return h('path',{key,d,stroke:!新线.has(key)?'#b75e4b':!旧线.has(key)?'#278464':'currentColor',strokeDasharray:新线.has(key)?null:'4 3'});
          })),
          节点.map(n=>{
            const id=版本节点标识(n),p=位置.get(id),状态=变化?.变更.get(id);
            return h('button',{key:id,type:'button',title:n.name,style:{left:p.x,top:p.y,width:宽,height:高},
              'data-change':状态,'aria-pressed':选中===id,onClick:()=>选择(id)},
              h('strong',null,n.name),h('small',null,状态==='removed'?译('已删除'):状态==='added'?译('新增加'):状态==='changed'?译('已修改'):n.master || n.type));
          })))));
}

function 版本节点详情({原,现,对比,恢复}) {
  const 字段 = (名,前,后,part,key=名) => {
    const 文=版本文字(前), 新=版本文字(后), 改=对比 && 文!==新;
    if (!文 && !改) return null;
    return h('section',{key},h('div',null,h('b',null,名),
      改 && part && 恢复 && h('button',{type:'button',onClick:()=>恢复(part,名)},译('恢复此项'))),
      文 && h('pre',{'data-old':改 || undefined},文),
      改 && h('pre',{'data-new':true},译('当前')+' · '+(新 || '—')));
  };
  const 文档 = 原?.card || 原 || {}, 当前 = 现?.card || 现 || {};
  const 模型 = (节点,资料) => [节点?.externalModel,节点?.model || 资料.model,资料.externalModels].map(版本文字).filter(Boolean).join(' · ');
  const 插槽 = new Map((当前.slots || []).map(x=>[x.key,x]));
  return h('div',{className:'bp-ed-doc'},
    字段(译('描述'),原?.description || 原?.summary,现?.description || 现?.summary),
    字段(译('岗位职责'),文档.role,当前.role,{field:'role'}),
    字段(译('Agent'),文档.agent,当前.agent,{field:'agent'}),
    字段(译('模型'),模型(原,文档),模型(现,当前),{field:'model'}),
    字段(译('技能'),文档.skills,当前.skills,{field:'skills'}),
    (文档.slots || []).map(x=>字段([x.stage,x.name].filter(Boolean).join(' · '),x.text,插槽.get(x.key)?.text,{slotKey:x.key},x.key)),
    对比 && [...插槽.values()].filter(x=>!文档.slots?.some(y=>y.key===x.key)).map(x=>字段(x.name,null,x.text,null,x.key)));
}

function 作品历史({React,会话,关闭}) {
  const {kind,name,key:定位,onRestored,changed} = 会话;
  const 图纸 = kind === 'blueprint';
  const [列表,设列表] = React.useState(null), [版本,设版本] = React.useState(定位 || 'current');
  const [预览,设预览] = React.useState(null), [节点,设节点] = React.useState('');
  const [差异,设差异] = React.useState(false), [范围,设范围] = React.useState('all');
  const [操作,设操作] = React.useState(null), [忙,设忙] = React.useState(false), [错误,设错] = React.useState('');
  const 锁 = React.useRef(false);
  const 请求 = (action,params={}) => 版本请求(kind,name,action,{assetId:列表?.id || 会话.id || 会话.assetId,...params});
  React.useEffect(()=>{
    let active=true;
    请求('history').then(data=>{if(active) 设列表(data);}).catch(e=>{if(active) 设错(e.message);});
    return ()=>{active=false;};
  },[]);
  React.useEffect(()=>{
    if (!列表) return;
    let active=true;
    设错(''); 设操作(null); 设节点('');
    if (版本 === 'current') 设预览(null);
    else 请求('revision',{key:版本,hash:列表.hash}).then(value=>{
      if(!active) return;
      // 旧图纸首次保存会重新编号。仅为渲染关联当前节点，恢复仍使用两版各自的真实键。
      if (图纸 && value.matches) {
        const 对齐 = new Map(value.matches);
        const 标识 = new Map(列表.current.nodes.map(n=>[n.key,版本节点标识(n)]));
        value.nodes = value.nodes.map(n=>({...n,stableId:标识.get(对齐.get(n.key)) || '\u0000'+n.key}));
      }
      设预览({key:版本,value});
    }).catch(e=>{if(active) 设错(e.message);});
    return ()=>{active=false;};
  },[版本,列表]);
  const 当前 = 版本==='current', 最新=列表?.current;
  const 图 = 当前 ? 最新 : 预览?.key===版本 ? 预览.value : null;
  const 对比 = !当前 && 差异;
  const 变化 = React.useMemo(()=>图纸 && 对比 && 图 ? {...版本差异(图,最新),新线:最新.links} : null,[图,最新,对比]);
  const 历史 = 列表?.history || [], 行 = 历史.find(x=>x.key===版本);
  const 选中 = 节点 || (图?.nodes?.length ? 版本节点标识(图.nodes[0]) : '');
  const 节 = 图?.nodes?.find(x=>版本节点标识(x)===选中), 今节 = 最新?.nodes?.find(x=>版本节点标识(x)===选中);
  const 日期 = x=>new Date(x.time).toLocaleString(undefined,{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
  const 按钮 = (文,fn,主=false) => h('button',{type:'button',disabled:忙,onClick:fn,className:主?'is-action':''},文);
  const 恢复 = (part,名) => 设操作({action:'restore',part,title:名?译('恢复「{name}」？',{name:名}):译('恢复此版本？')});
  const 执行 = async e=>{
    e.preventDefault();
    if (锁.current) return;
    锁.current=true; 设忙(true); 设错('');
    try {
      const {action,value,part}=操作;
      const 回=await 请求(action,{key:版本,hash:列表.hash,...(action==='label'?{label:value}:action==='copy'?{newName:value.trim()}:{part})});
      if (action==='label') {
        设列表(await 请求('history')); 设版本(回.key); 设范围('all');
      } else {
        if (action==='restore') await onRestored?.();
        await changed?.(回);
        关闭();
      }
      设操作(null);
    } catch(err) { 设错(err.message); }
    finally { 锁.current=false; 设忙(false); }
  };
  const 时间项 = row => h('button',{key:row.key,type:'button','aria-pressed':row.key===版本,disabled:忙,
    onClick:()=>设版本(row.key)},h('strong',null,row.label || (row.version ? 'v'+row.version : 日期(row))),
    (row.label||row.version) && h('small',null,[row.label && row.version && 'v'+row.version,日期(row)].filter(Boolean).join(' · ')),
    h('small',null,row.summary),row.projects?.length>0 && h('small',null,译('用在 {projects}',{projects:row.projects.join(' · ')})));
  const 筛选 = [['all',译('全部')],['named',译('已命名')],['released',译('已发布')]];
  const 可见 = 历史.filter(x=>范围==='all'||(范围==='named'?x.label:x.version));
  const 窗名 = (列表?.显示名 || 列表?.name || name || '')+'  /  '+译('历史版本');
  return h(版本窗口,{React,历史:true,标题:窗名,忙,关闭:操作?()=>{设操作(null);设错('');}:关闭,错误:操作?'':错误},
    h('div',{className:'bp-ed-split',inert:操作?true:undefined},
      h('main',{className:'bp-ed-read'},
        h('div',{className:'bp-ed-row'},h('b',null,当前?译('当前版本'):行?.label || (行 && 日期(行))),
          !当前 && h('label',null,h('input',{type:'checkbox',checked:差异,onChange:e=>设差异(e.target.checked)}),译('与当前版本比较')),
          图 && !会话.sourceProject && 按钮(行?.label?译('修改版本名称'):译('命名版本'),()=>设操作({title:译('命名版本'),action:'label',value:行?.label || ''}))),
        !图 ? h('p',null,错误?'':译('加载中…')) : 图纸 ? h(React.Fragment,null,
          h(历史图形,{React,图,选中,选择:设节点,变化}),
          (节 || 今节) && h('div',{className:'bp-ed-inspector'},
            h('div',{className:'bp-ed-row'},h('strong',null,(节 || 今节).name),
              !会话.sourceProject && !当前 && 节 && 今节 && 按钮(译('恢复此节点的配置'),()=>恢复({nodeKey:节.key,targetKey:今节.key},节.name))),
            h(版本节点详情,{原:节,现:今节,对比})))
          : h(版本节点详情,{原:图,现:最新,对比,恢复:当前 || 会话.sourceProject ? null:恢复})),
      h('aside',null,h('nav',null,筛选.map(([k,v])=>h('button',{type:'button',key:k,'aria-pressed':范围===k,
        onClick:()=>设范围(k)},v))),
        h('div',{className:'bp-ed-timeline'},
          h('button',{type:'button',disabled:忙,'aria-pressed':当前,onClick:()=>设版本('current')},h('strong',null,译('当前版本'))),
          可见.map(时间项),列表 && !可见.length && h('p',null,译('暂无历史记录'))),
        图 && h('footer',null,按钮(译('另存为副本'),()=>设操作({action:'copy',title:译('另存为副本'),value:(列表.显示名 || 列表.name).slice(0,32)+译('（副本）')})),
          !会话.sourceProject && !当前 && 按钮(译('恢复此版本'),()=>恢复(),true)))),
    操作 && h('div',{className:'bp-ed-mask'},h('form',{onSubmit:执行},
      h('b',null,操作.title),
      操作.action==='restore'?h('p',null,译('当前内容会保留在历史中。恢复只影响本机，Printhub 上的版本不变。')):
        h('input',{autoFocus:true,'aria-label':操作.title,maxLength:操作.action==='copy'?40:60,value:操作.value,
          required:操作.action==='copy'||!行?.label,onFocus:e=>e.currentTarget.select(),onChange:e=>设操作({...操作,value:e.target.value})}),
      错误 && h('p',{role:'alert'},错误),
      h('footer',null,按钮(译('取消'),()=>{设操作(null);设错('');}),
        h('button',{type:'submit',disabled:忙,className:'is-action'},操作.action==='restore'?译('恢复'):译('保存'))))));
}
