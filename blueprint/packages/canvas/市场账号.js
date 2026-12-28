// 市场身份独立于宿主账号。只有用户主动选择带入昵称时才请求 dsh 资料。
function 市场用户头像({ profile }) {
  const 名 = profile?.name?.trim() || 'Blueprint';
  return h('span', { className:'bpc-id-avatar', 'aria-hidden':true },
    profile?.avatar ? h('img', { src:profile.avatar, alt:'' }) : Array.from(名)[0]);
}

async function 生成市场头像(file) {
  if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)
    throw new Error(译('请选择不超过 10 MB 的 JPG、PNG 或 WebP 图片。'));
  const 图 = await createImageBitmap(file).catch(() => null);
  if (!图) throw new Error(译('无法读取图片，请更换文件。'));
  try {
    const 边 = Math.min(图.width, 图.height), 长 = Math.min(边, 160);
    const 画 = document.createElement('canvas');
    画.width = 画.height = 长;
    const ctx = 画.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0,0,长,长);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(图,(图.width-边)/2,(图.height-边)/2,边,边,0,0,长,长);
    for (const 类型 of ['image/webp','image/jpeg']) {
      const 结果 = 画.toDataURL(类型,.88);
      if (结果.startsWith('data:' + 类型 + ';base64,') && 结果.length <= 65536) return 结果;
    }
    throw new Error(译('无法读取图片，请更换文件。'));
  } finally { 图.close(); }
}

function 市场账号名片({ profile }) {
  return h('div',{ className:'bpc-id-identity' }, h(市场用户头像,{profile}),
    h('div', null, h('bdi',{title:profile.name},profile.name), h('code',null,profile.id)));
}

function 市场账号统计({ stats, 前往 }) {
  if (!stats?.published) return null;
  const 项 = (名, 值, 页) => Number.isSafeInteger(值) && h('button',{type:'button',onClick:()=>前往(页)},
    h('strong', null, 值.toLocaleString(地区())), h('span',null,名));
  const 日 = stats.trend;
  const 总 = Array.isArray(日) && 日.length === 30 && 日.every(x=>Number.isSafeInteger(x) && x >= 0)
    ? 日.reduce((和,n)=>和+n,0) : 0;
  const 峰 = 总 && Math.max(...日);
  return h(React.Fragment,null,
    h('div',{className:'bpc-id-stats'},
      项(译('已发布'),stats.published,'manage'), 项(译('被收藏'),stats.favorites,'favoritesReceived'), 项(译('获赞'),stats.likes,'likes')),
    总 > 0 && h('button',{type:'button',className:'bpc-id-trend',onClick:()=>前往('profile')},
      译('近 30 天新增 {n} 次公开引用',{n:总.toLocaleString(地区())}),
      h('svg',{ viewBox:'0 0 270 24',preserveAspectRatio:'none','aria-hidden':true },
        h('path',{d:'M0 23.5H270',stroke:'var(--hairline)'}),
        日.map((n,i)=>n ? h('rect',{key:i,x:i*9+2,y:23-n/峰*22,width:5,height:n/峰*22,fill:'currentColor'}) : null))));
}

function 市场账号入口({ 导航,设本人 }) {
  const 钮 = React.useRef(null), 层 = React.useRef(null), 读次 = React.useRef(0);
  const [数据,设数据] = React.useState(null), [错,设错] = React.useState(''), [设置,设设置] = React.useState(null);
  const 读取 = async () => {
    const 次 = ++读次.current;
    设错('');
    try {
      const 值 = await 市场账号请求({action:'me'});
      if (次 === 读次.current) 设数据(值);
      return 值;
    } catch (e) {
      if (次 === 读次.current) 设错(e.message || 译('操作失败'));
    }
  };
  React.useLayoutEffect(() => {
    const 按钮 = 钮.current, 面板 = 层.current;
    按钮.popoverTargetElement = 面板;
    function 对齐() {
      const 位 = 按钮.getBoundingClientRect();
      面板.style.top = 位.bottom + 6 + 'px';
      面板.style.right = Math.max(12,innerWidth-位.right) + 'px';
      面板.style.maxHeight = Math.max(96, innerHeight-位.bottom-18) + 'px';
    }
    function 切换(e) {
      if (e.newState === 'open') {
        对齐();
        window.addEventListener('resize',对齐);
        读取();
      } else window.removeEventListener('resize',对齐);
    }
    面板.addEventListener('beforetoggle',切换);
    return () => {
      面板.removeEventListener('beforetoggle',切换);
      window.removeEventListener('resize',对齐);
    };
  },[]);
  React.useEffect(()=>{
    读取();
    const 更新 = () => 读取();
    const 编辑 = async () => {
      const 值 = await 读取();
      if (!钮.current?.isConnected) return;
      if (值?.profile) 设设置(值);
      else 层.current.showPopover();
    };
    window.addEventListener('blueprint-account-changed',更新);
    window.addEventListener('blueprint-edit-profile',编辑);
    return () => {
      读次.current++;
      window.removeEventListener('blueprint-account-changed',更新);
      window.removeEventListener('blueprint-edit-profile',编辑);
    };
  },[]);
  const 保存 = 值 => {
    读次.current++;
    设数据(值);
    设设置(null);
    window.dispatchEvent(new Event('blueprint-account-changed'));
  };
  const 资料 = 数据?.profile;
  React.useEffect(()=>{设本人?.(资料?.id);},[资料?.id,设本人]);
  const 前往 = 页 => {
    层.current.hidePopover();
    if (页 === 'settings') 设设置(数据);
    else 导航(页,资料.id);
  };
  const 行 = (名,页) => h('button',{type:'button',onClick:()=>前往(页)},名);
  return h('div',{className:'bpc-id'},
    h('button',{ref:钮,type:'button',className:'bpc-id-trigger','aria-label':译('Blueprint 账号'),title:资料?.name || 译('Blueprint 账号')},
      h(市场用户头像,{profile:资料}),h('bdi',null,资料?.name || 译('我的账号')),
      h('svg',{width:12,height:12,viewBox:'0 0 12 12','aria-hidden':true},
        h('path',{d:'m2.5 4.5 3.5 3.5 3.5-3.5',fill:'none',stroke:'currentColor',strokeWidth:1.4}))),
    h('div',{ref:层,className:'bpc-id-card',popover:'auto',role:'region','aria-label':译('Blueprint 账号'),'data-shortcut-modal':''},
      资料 && h(市场账号名片,{profile:资料}),
      (错 || 数据?.offline) ? h('div',{className:'bpc-id-status',role:'status'},
        h('span',null,错 || 译('暂时离线')),h('button',{type:'button',onClick:读取},译('重试')))
        : 资料 ? h(市场账号统计,{stats:数据.stats,前往}) : h('p',{className:'bpc-id-status',role:'status'},译('加载中…')),
      资料 && h('div',{className:'bpc-id-nav'},
        行(译('账号设置'),'settings'))),
    设置 && h(市场账号设置,{数据:设置,保存,关闭:()=>设设置(null)}));
}

// 恢复码只留在本次弹窗，先核对账号，再由用户确认切换。
function 市场账号设置({ 数据, 保存, 关闭 }) {
  const { profile, offline, recoverable } = 数据;
  const [名称,设名称] = React.useState(profile.name), [简介,设简介] = React.useState(profile.bio || '');
  const [头像,设头像] = React.useState(profile.avatar || ''), [页,设页] = React.useState('profile');
  const [候选,设候选] = React.useState([]), [目标,设目标] = React.useState(null);
  const [有恢复码,设有恢复码] = React.useState(数据.recovery);
  const [码,设码] = React.useState(''), [已复制,设已复制] = React.useState(false);
  const [错,设错] = React.useState(''), [忙,设忙] = React.useState(false);
  const 框 = React.useRef(null), 图片 = React.useRef(null), 锁 = React.useRef(false);
  const 标题 = {
    profile:译('账号设置'), generate:有恢复码 ? 译('更换恢复码') : 译('生成恢复码'),
    code:译('保存恢复码'), devices:译('切换账号'), confirm:译('确认切换账号')
  }[页];
  React.useLayoutEffect(()=>{
    const el = 框.current;
    el.showModal();
    return () => el.close();
  },[]);
  React.useLayoutEffect(()=>{
    框.current.scrollTop = 0;
    框.current.querySelector('header strong').focus({preventScroll:true});
  },[页]);
  const 执行 = async 做 => {
    if (锁.current) return;
    锁.current = true;
    设忙(true);
    设错('');
    try { await 做(); }
    catch (e) { 设错(e.message || 译('操作失败')); }
    finally { 锁.current = false; 设忙(false); }
  };
  const 请求 = (action,参数) => 市场账号请求({action,expectedId:profile.id,...参数});
  const 返回 = () => {
    设错(''); 设码(''); 设目标(null); 设已复制(false);
    设页(页 === 'confirm' ? 'devices' : 'profile');
  };
  const 按钮 = (名,点,禁用,样式) => h('button',{type:'button',className:样式,onClick:点,disabled:忙 || !!禁用},名);
  const 底部 = (名,点,禁用) => h('footer',null,
    按钮(页 === 'profile' ? 译('取消') : 译('返回'),页 === 'profile' ? 关闭 : 返回),
    h('button',{type:点 ? 'button' : 'submit',className:'bpc-id-primary',disabled:忙 || !!禁用,onClick:点},忙 ? 译('处理中…') : 名));
  const 存资料 = e => {
    e.preventDefault();
    if (页 !== 'profile' || !名称.trim() || offline) return;
    执行(async () => 保存(await 请求('saveProfile',{name:名称.trim(),bio:简介.trim(),avatar:头像})));
  };
  const 带入 = () => 执行(async ()=>{
    const {name} = await 市场账号请求({action:'dsh'});
    if (!name?.trim()) throw new Error(译('没有可用的 dsh 昵称'));
    设名称(name.trim().slice(0,32).replace(/[\uD800-\uDBFF]$/,''));
  });
  const 选择图片 = e => {
    const file = e.currentTarget.files[0];
    e.currentTarget.value = '';
    if (file) 执行(async()=>设头像(await 生成市场头像(file)));
  };
  const 生成 = () => 执行(async()=>{
    const {code} = await 请求('createRecovery');
    设有恢复码(true); 设码(code); 设页('code');
  });
  const 复制 = () => 执行(async()=>{
    try { await navigator.clipboard.writeText(码); 设已复制(true); }
    catch {
      框.current.querySelector('textarea').select();
      throw new Error(译('请手动复制恢复码'));
    }
  });
  const 切换 = () => 执行(async()=>{
    const {profiles} = await 市场账号请求({action:'devices'});
    设候选(profiles.filter(p=>p.id !== profile.id)); 设页('devices');
  });
  const 核对 = () => 执行(async()=>{
    const 账号 = await 请求('recover',{code:码.trim()});
    设目标(账号.profile); 设页('confirm');
  });
  const 换账号 = () => 执行(async()=>{
    if (码) await 请求('recover',{code:码.trim(),confirm:true});
    else await 请求('switch',{id:目标.id});
    try { localStorage.setItem('blueprint-account-switch',crypto.randomUUID()); } catch {}
    location.reload();
  });
  let 内容, 操作;
  if (页 === 'profile') {
    内容 = h(React.Fragment,null,
      h('div',{className:'bpc-id-row'},
        h(市场用户头像,{profile:{name:名称,avatar:头像}}),
        h('input',{ref:图片,type:'file',hidden:true,accept:'image/jpeg,image/png,image/webp',onChange:选择图片}),
        按钮(译('更换头像'),()=>图片.current.click(),offline),
        头像 && 按钮(译('移除头像'),()=>设头像(''),offline)),
      h('div',null,
        h('div',{className:'bpc-id-row'},h('label',{htmlFor:'bpc-id-name'},译('昵称')),
          按钮(译('使用 dsh 昵称'),带入,offline,'bpc-id-link')),
        h('input',{id:'bpc-id-name',value:名称,dir:'auto',maxLength:32,required:true,disabled:忙 || offline,onChange:e=>设名称(e.target.value)})),
      h('label',null,译('个人简介'),h('textarea',{rows:3,maxLength:120,value:简介,dir:'auto',disabled:忙 || offline,onChange:e=>设简介(e.target.value)})),
      h('div',{className:'bpc-id-security'},
        h('code',null,profile.id),
        h('div',{className:'bpc-id-row'},
          recoverable !== false && 按钮(有恢复码 ? 译('更换恢复码') : 译('生成恢复码'),()=>{设错('');设页('generate');},offline),
          按钮(译('切换账号'),切换)),
        offline && h('p',null,译('暂时离线')),
        recoverable === false && !offline && h('p',null,译('运营账号不可生成恢复码。'))));
    操作 = 底部(译('保存'),null,offline || !名称.trim() || 名称.length > 32);
  } else if (页 === 'generate') {
    内容 = h(React.Fragment,null, h(市场账号名片,{profile}),
      h('p',null,译('换设备时可凭恢复码找回账号。持码人可以使用你的账号，请勿分享。')),
      有恢复码 && h('p',null,译('生成新码后，原恢复码立即失效。')));
    操作 = 底部(译('生成恢复码'),生成);
  } else if (页 === 'code') {
    内容 = h(React.Fragment,null,
      h('p',null,译('恢复码仅显示一次。请保存在密码管理器中，勿与他人分享。')),
      h('textarea',{'aria-label':译('恢复码'),className:'bpc-id-code',value:码,rows:3,readOnly:true,onFocus:e=>e.currentTarget.select()}));
    操作 = h('footer',null,按钮(已复制 ? 译('已复制') : 译('复制恢复码'),复制),按钮(译('我已保存'),返回,false,'bpc-id-primary'));
  } else if (页 === 'devices') {
    内容 = h(React.Fragment,null,
      候选.length > 0 && h('div',{className:'bpc-id-devices'},候选.map(p=>h('button',{key:p.id,type:'button',disabled:忙,
        onClick:()=>{ 设码(''); 设目标(p); 设错(''); 设页('confirm'); }},h(市场账号名片,{profile:p})))),
      h('label',null,译('使用恢复码'),h('input',{type:'password',autoComplete:'off',maxLength:256,value:码,
        disabled:忙 || offline,onChange:e=>设码(e.target.value)})));
    操作 = 底部(译('核对账号'),核对,offline || !码.trim());
  } else {
    内容 = h(React.Fragment,null, h(市场账号名片,{profile:目标}),
      h('p',null,译('切换后页面会刷新。当前账号保留在本机，可随时切回。')));
    操作 = 底部(译('确认切换'),换账号);
  }
  return h('dialog',{ref:框,className:'bpc-id-dialog','aria-label':标题,'data-shortcut-modal':'',
    onKeyDown:e=>e.stopPropagation(),onCancel:e=>{e.preventDefault(); if (!锁.current) 关闭();}},
    h('form',{onSubmit:存资料,autoComplete:'off'},
      h('header',null,h('strong',{tabIndex:-1},标题),h('button',{type:'button','aria-label':译('关闭'),disabled:忙,onClick:关闭},'×')),
      h('div',{className:'bpc-id-content'},内容,错 && h('p',{role:'alert'},错)),操作));
}
