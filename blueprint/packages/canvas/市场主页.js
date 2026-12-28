// Printhub 主页展示图纸和节点。私有稿件始终交给原来的发布窗口按稳定作品 ID 查找。
const 主页键 = x => x.kind+'/'+x.id;
function 主页作品(作品,置顶,视图) {
  const 位置 = new Map(置顶.map((x,i)=>[主页键(x),i]));
  const 权重 = x => 视图==='likes' ? -x.stats.likes : 视图==='favoritesReceived' ? -x.stats.favorites : 位置.get(主页键(x)) ?? 3;
  return [...作品].sort((x,y)=>权重(x)-权重(y));
}
function 主页收藏(书架,目录) {
  return Object.entries(书架).flatMap(([kind,库])=>库.favorites.map(({id,title,author,version,folders,savedOrder})=>({
    ...(目录?.get(主页键({kind,id})) || {kind,id,name:title || id,author,version,unavailable:true}),
    folders:folders || ['default'],savedOrder,
  }))).sort((a,b)=>(b.savedOrder || 0)-(a.savedOrder || 0));
}
function 市场主页({view,id,导航,画廊}) {
  const [数据,设数据]=React.useState(null), [夹,选夹]=React.useState(''), [整理,设整理]=React.useState(null);
  const [详情,查看]=React.useState(null);
  const [错,设错]=React.useState(''), [忙,设忙]=React.useState(false), [已复制,设复制]=React.useState(false);
  const [目录,设目录]=React.useState(null), [刷新号,设号]=React.useState(0);
  const 刷新=()=>设号(v=>v+1);
  const 收藏=view==='favorites', 管理=view==='manage', 主页=管理 || view==='profile';
  const 标题={favorites:'Myhub',likes:译('获赞'),favoritesReceived:译('被收藏')}[view];
  const works=收藏 && 数据 ? 主页收藏(数据.书架,目录) : (数据?.works || []).map(x=>({...目录?.get(主页键(x)),...x}));
  const 筛选=use画廊筛选(夹 ? works.filter(x=>x.folders?.includes(夹)) : works);
  const {作品区,记位置}=use画廊作品区({筛选,详情,夹});
  const 打开作品=x=>{记位置(x);查看(x);};
  React.useEffect(()=>{
    let active=true, 读次=0, 最新读取;
    设错('');
    const 读取目录=商店请求(null,undefined,收藏).then(值=>{
      const 表=new Map();
      for (const kind of ['blueprint','node']) for (const x of 值[kind==='node'?'nodes':'blueprints'])
        表.set(主页键({kind,id:x.id}),{...x,kind});
      if (active) 设目录(表);
      return 表;
    }).catch(()=>{
      const 表=new Map();
      if (active) 设目录(表);
      return 表;
    });
    // 卡片和详情页的写入可能在切进 Myhub 后才完成。只采纳最后一次书架读取。
    const 读书架=async()=>{
      const 次=++读次;
      try {
        const 书架=Object.fromEntries(await Promise.all(['blueprint','node'].map(async kind=>
          [kind,await 商店请求({action:'library',kind,expectedId:id,localOnly:true})])));
        if (!active || 次!==读次) return;
        设错('');设数据({书架});
        选夹(旧=>旧 && !收藏夹列表(书架.blueprint).some(x=>x.key===旧) ? '' : 旧);
        设整理(旧=>旧?.id && !书架[旧.kind].favorites.some(x=>x.id===旧.id) ? null : 旧);
        return 书架;
      } catch(e) { if (active && 次===读次) 设错(e.message); }
    };
    const 书架变化=e=>{
      if (id!=null && e?.detail?.viewerId!=null && e.detail.viewerId!==id) return;
      最新读取=读书架();
    };
    if (收藏) {
      window.addEventListener('blueprint-favorites-changed',书架变化);
      书架变化();
      // 离线也能先看已存的标题和分组。目录同步到其他设备的变化时，再从本机取一次。
      读取目录.then(async 表=>{
        const 书架=await 最新读取;
        if (!active || !书架) return;
        const 已存=new Set(Object.entries(书架).flatMap(([kind,库])=>库.favorites.map(x=>主页键({kind,id:x.id}))));
        for (const [键,项] of 表) if (typeof 项.favorite==='boolean' && 项.favorite!==已存.has(键)) {
          void 读书架();break;
        }
      });
    } else {
      市场账号请求(管理 ? {action:'manage',expectedId:id} : {action:'profile',id})
        .then(v=>{if(active) 设数据(v);}).catch(e=>{if(active) 设错(e.message);});
    }
    window.addEventListener('blueprint-account-changed',刷新);
    return ()=>{
      active=false;
      window.removeEventListener('blueprint-favorites-changed',书架变化);
      window.removeEventListener('blueprint-account-changed',刷新);
    };
  },[view,id,刷新号]);
  const 按钮=(名,点,属性={})=>h('button',{type:'button',disabled:忙,onClick:点,...属性},名);
  const 提示=错 && h('div',{role:'alert',className:'bpc-author-hint'},错,按钮(译('重试'),刷新));
  if (!数据) return h('section',{className:'bpc-author'},提示 || h('p',{role:'status'},译('加载中…')));
  const {profile,stats,mine,shareURL,书架}=数据;
  if (详情) return h('section',{className:'bpc-author','data-resource-detail':''},画廊({
    初始类型:详情.kind,初始图纸:详情.id,返回标题:标题 || profile.name,
    返回个人页:标签=>{查看(null); if (标签) 筛选.筛标签(标签); if (!收藏) 刷新();},
  }));
  const pins=profile?.pins || [];
  const 场景=收藏 ? 筛选.结果 : 主页作品(筛选.结果,pins,view);
  const 执行=async fn=>{
    if (忙) return;
    设忙(true);设错('');
    try { await fn(); } catch (e) { 设错(e.message); }
    finally { 设忙(false); }
  };
  const 置顶=(x,选中)=>执行(async()=>{
    const 新=选中 ? pins.filter(p=>主页键(p)!==主页键(x)) : [{kind:x.kind,id:x.id},...pins];
    if (新.length>3) throw new Error(译('最多置顶 3 件作品，请先取消一件。'));
    await 市场账号请求({action:'pins',pins:新,expectedId:profile.id});
    window.dispatchEvent(new Event('blueprint-account-changed'));
  });
  const 复制=()=>执行(async()=>{
    try { await navigator.clipboard.writeText(shareURL); 设复制(true); }
    catch { window.prompt(译('复制主页链接'),shareURL); }
  });
  const 取消=({kind,id:作品号})=>执行(async()=>{
    const viewerId=书架[kind].viewerId ?? id;
    await 商店请求({action:'favorite',kind,id:作品号,favorite:false,expectedId:viewerId});
    通知收藏变化({kind,id:作品号,favorite:false,viewerId});
  });
  // 收藏夹跨类型共享。写入期间另一张卡也可能变化，统一从本机重读，避免回填操作前的书架。
  const 改夹=动作=>执行(async()=>{
    const {kind}=整理,viewerId=书架[kind].viewerId ?? id;
    await 商店请求({action:'folder',kind,...动作,expectedId:viewerId});
    通知收藏变化({kind,viewerId});
  });
  const 夹栏=收藏 && h('nav',{className:'bp-market-tabs bp-shelves','aria-label':译('收藏夹')},
    [{key:'',name:译('全部')},...收藏夹列表(书架.blueprint)].map(x=>
      按钮(x.name,()=>选夹(x.key),{key:x.key,'aria-pressed':夹===x.key})),
    按钮(译('管理收藏夹'),()=>设整理({kind:'blueprint',id:''})));
  const 发布=x=>window.dispatchEvent(new CustomEvent('blueprint-asset-release',{detail:{
    kind:x.kind,name:x.name,assetId:x.id,fromAccount:true,changed:()=>window.dispatchEvent(new Event('blueprint-account-changed'))
  }}));
  const 作品卡=x=>{
    const k=主页键(x), 原=目录?.get(k), 图纸=x.kind==='blueprint';
    const 选中=pins.some(p=>主页键(p)===k);
    const 状态=x.unavailable ? (目录 ? 译('暂不可用') : 译('加载中…')) : x.pending ? 译('待审核') : x.status==='withdrawn' ? 译('非公开') : 选中 ? 译('已置顶') : '';
    const 可看=!x.unavailable && (!x.status || x.status==='live');
    const 排=图纸 && 原?.nodes?.length && 商店图纸排(原.nodes,图纸缩略规格,原.links,原.direction);
    const 结构=排 ? h(图纸缩略图,{排}) : h('span',{className:'bp-market-node'},
      作品图标(h,图纸?'M2 7H8V13H2ZM12 2H18V8H12ZM12 12H18V18H12ZM8 10H10V5H12M10 10V15H12':'M3 3H17V17H3ZM3 7H17M6 11H14M6 14H10'),
      h('b',null,x.name));
    const 注记=收藏 ? 商店作者(x) : [
      译('{n} 收藏',{n:x.stats.favorites}),译('{n} 赞',{n:x.stats.likes}),
      x.stats.adoptions>0 && 译('{n} 次引用',{n:x.stats.adoptions})
    ].filter(Boolean).join(' · ');
    return h('li',{key:k,className:'bp-market-work','data-tone':作品色(原?.categories?.[0] || (图纸?'开发':'办公'))},
      h('button',{type:'button',className:'bp-market-open','data-store-kind':x.kind,'data-store-id':x.id,
        disabled:!可看 && !mine,onClick:()=>可看 ? 打开作品(x) : 发布(x)},
        作品封面(h,{结构,封面:市场作品封面(x),版本:x.version,状态,节点数:图纸?译('图纸'):译('节点')}),
        h('strong',null,x.name)),
      作品标签(h,x,筛选.筛标签),
      h('div',{className:'bpc-author-foot'},h('small',null,注记),
        收藏 && 按钮(译('更换收藏夹'),()=>设整理(x)),
        收藏 && 按钮(译('取消收藏'),()=>取消(x),{'aria-label':译('取消收藏「{name}」',{name:x.name})}),
        主页 && mine && 可看 && 按钮(选中 ? 译('取消置顶') : 译('置顶'),()=>置顶(x,选中),{'aria-pressed':选中}),
        主页 && mine && 按钮(译('管理发布'),()=>发布(x))),
      x.adoptedBy?.length>0 && h('div',{className:'bpc-author-links'},译('公开引用'),
        x.adoptedBy.slice(0,3).map(y=>按钮(y.name,()=>打开作品(y),{key:主页键(y)})),
        x.adoptedBy.length>3 && 按钮(译('查看全部'),()=>打开作品(x))));
  };
  const 名片=主页 && h('div',{className:'bpc-author-head'},h(市场用户头像,{profile}),
    h('div',{className:'bpc-author-name'},h('h1',null,h('bdi',null,profile.name)),profile.bio && h('p',null,profile.bio),
      h('small',null,[译('{n} 件作品',{n:stats.published}),译('{n} 收藏',{n:stats.favorites}),译('{n} 赞',{n:stats.likes}),
        stats.adoptions>0 && 译('{n} 次引用',{n:stats.adoptions})].filter(Boolean).join('　'))),
    h('div',{className:'bpc-author-tools'},
      mine && 按钮(译('编辑资料'),()=>window.dispatchEvent(new Event('blueprint-edit-profile'))),
      (stats.published>0 || profile.bio || profile.avatar || profile.name!=='BP-'+profile.id.slice(3,11).toUpperCase()) &&
        按钮(已复制?译('已复制'):译('复制主页链接'),复制)));
  const 空态=h('p',{className:'bpc-author-hint'},works.length ? 译('没有匹配的作品') : 收藏 ? (目录 ? 译('暂无收藏') : 译('加载中…')) : 管理 ?
    译('在「我的图纸」或「我的节点」中，点作品旁的「⋯」选择「发布到 Printhub」。') : 译('暂无作品'));
  return h('section',{className:'bpc-author','aria-label':收藏 ? 标题 : undefined},
    名片 || (!收藏 && h('div',{className:'bpc-author-head'},h('h1',null,标题),
      按钮(画廊标志('Printhub my'),()=>导航('profile',id),{'aria-label':'Printhub my'}))),
    !整理 && 提示,
    (收藏 || works.length>0) && 筛选.栏(),夹栏,
    整理 && 收藏管理(h,书架[整理.kind],整理.id,改夹,()=>{设整理(null);设错('');},
      整理.id && (()=>取消(整理)),错,忙),
    收藏 || 管理 || 主页 && mine ? 作品区(标题 || 'Printhub my',场景,作品卡,空态)
      : 场景.length ? h(画廊网格,{React,h,作品:场景,画卡:作品卡}) : 空态);
}
