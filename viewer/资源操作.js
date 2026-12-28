async function 版本请求(kind, name, action, params = {}) {
  let response;
  try {
    response = await fetch('/studio/api/store/manage', {
      method:'POST', cache:'no-store', credentials:'same-origin', headers:{ 'Content-Type':'application/json' },
      body:JSON.stringify({ kind, name, action, ...params })
    });
  } catch { throw new Error(译('无法连接本机 Blueprint 服务')); }
  if (response.status === 404) throw new Error(译('当前后台未加载 Printhub 管理功能，请重启 Blueprint 后重试。'));
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.ok || !data.value) {
    throw new Error(typeof data?.message === 'string' ? data.message : 译('Printhub 管理暂不可用，请稍后重试。'));
  }
  return data.value;
}

const 副本名称键 = 名 => 名.trim().replace(/\s+/g, ' ').normalize('NFC').toLowerCase();
function 新副本名(原名, 列表) {
  const 已用 = new Set(列表.map(项 => 副本名称键(项.名)));
  for (let 序 = 1; ; 序++) {
    const 尾 = 序 === 1 ? 译('（副本）') : 译('（副本 {n}）', { n: 序 });
    const 名 = 原名.slice(0, 40 - 尾.length).replace(/[\uD800-\uDBFF]$/, '').trimEnd() + 尾;
    if (!已用.has(副本名称键(名))) return 名;
  }
}

// 本机缓存仅用于个人库和由作者主动导入的旧稿。商店以当前上架资料为准。
// 个人库只有本机名称。在发布或安装成功时记录对应的市场键，图片仍只存一份。
function 本机市场封面(kind, 条目们, 写入, 关联) {
  return new Promise((resolve, reject) => {
    const 打开 = indexedDB.open('blueprint-market-covers', 1);
    打开.onupgradeneeded = () => 打开.result.createObjectStore('covers');
    打开.onerror = () => reject(打开.error);
    打开.onsuccess = () => {
      const db = 打开.result, 结果 = new Map();
      try {
        const 事务 = db.transaction('covers', 写入 === undefined && !关联 ? 'readonly' : 'readwrite');
        事务.oncomplete = () => resolve(结果);
        事务.onabort = () => reject(事务.error);
        const 表 = 事务.objectStore('covers');
        const 读图 = (键, id) => {
          const 读 = 表.get(键);
          读.onsuccess = () => { if (读.result) 结果.set(id, 读.result); };
        };
        for (const { id, version, 本机键, 只读展示图, showcase } of 条目们) {
          if (本机键) {
            const 引用 = 表.get(本机键);
            引用.onsuccess = () => { if (引用.result) 读图(引用.result, id); };
            continue;
          }
          if (!id || !version) continue;
          const 键 = showcase ? [kind, id, version, showcase.key] : [kind, id, version];
          if (关联) 表.put(键, 关联);
          if (写入 !== undefined) {
            // 封面沿用原来的键，额外图片仅在打开详情或修改发布信息时读取。
            const { 图片, ...资料 } = typeof 写入 === 'string' ? { 图片:写入 } : 写入;
            if (图片) 表.put(图片, 键);
            else 表.delete(键);
            if (资料.展示图?.length || 资料.介绍) 表.put(资料, [...键, 'images']);
            else 表.delete([...键, 'images']);
          } else if (!关联) 读图(只读展示图 ? [...键, 'images'] : 键, id);
        }
      } catch (error) { reject(error); }
      finally { db.close(); }
    };
  });
}

const 商店图片路径 = (项,序,待审 = false) =>
  '/studio/api/store/' + (待审 ? 'draft' : 'media') + '/' + 项.id + '/' + 项.showcase.key + '/' + 序;

function 市场作品封面(x) {
  if (x.showcase?.cover) return 商店图片路径(x,0);
  if (!x.packaged && x.author === 'Blueprint 示例' && /^[a-z0-9-]+$/.test(x.id))
    return '/studio/assets/printhub/' + x.id + '.webp';
  return '';
}

function use市场封面(React, kind, 条目们, 本机列表) {
  const [缓存, set缓存] = React.useState(null);
  const 清单 = JSON.stringify(条目们.map(x => x.本机键).filter(Boolean));
  React.useEffect(() => {
    if (清单 === '[]' || typeof indexedDB === 'undefined') return;
    let active = true;
    本机市场封面(kind, 条目们).then(封面们 => {
      if (active) set缓存({ kind, 清单, 封面们 });
    }).catch(() => {});
    return () => { active = false; };
  }, [kind, 清单, 本机列表]);
  if (清单 === '[]') {
    const 封面们 = new Map();
    for (const x of 条目们) {
      const 封面=市场作品封面(x);
      if (封面) 封面们.set(x.id,封面);
    }
    return 封面们;
  }
  return 缓存?.kind === kind && 缓存.清单 === 清单 ? 缓存.封面们 : new Map();
}

const 个人封面键 = (kind, 名, 安装版本) => 安装版本
  ? [kind, 'installed', 名, 安装版本] : [kind, 'published', 名, ''];

// 仅读取公共目录。一个作品已经另装最新版时，保留下来的旧版无需再提示。
function use市场更新(React, kind, 列表) {
  const [目录,设目录] = React.useState(null);
  const 已装 = (列表 || []).filter(x => x.商店编号 && x.商店版本);
  const 名单 = JSON.stringify(已装.map(x=>[x.商店编号,x.商店版本]));
  React.useEffect(() => {
    if (名单 === '[]') return;
    const 请求 = new AbortController();
    fetch('/studio/api/store',{cache:'no-store',credentials:'same-origin',signal:请求.signal})
      .then(r=>r.ok ? r.json() : null).then(data=>{
        const 项 = data?.ok && data.value?.[kind==='node'?'nodes':'blueprints'];
        if (Array.isArray(项) && !请求.signal.aborted) 设目录(new Map(项.map(({id,version,showcase})=>[id,{id,version,showcase}])));
      }).catch(()=>{});
    return () => 请求.abort();
  },[kind,名单]);
  if (!目录 || !已装.length) return 列表 || [];
  const 最新 = new Set(已装.filter(x=>目录.get(x.商店编号)?.version===x.商店版本).map(x=>x.商店编号));
  return 列表.map(x=>{
    const 市场 = 目录.get(x.商店编号);
    if (!市场 || !x.商店版本) return x;
    if (!最新.has(x.商店编号)) return {...x,有更新:true};
    // 作者单独更换封面时，已安装的同版也显示最新图片。旧版继续用自己的封面。
    if (!x.发布状态 && 市场.version===x.商店版本 && 市场.showcase)
      return {...x,作品封面:市场.showcase.cover ? {id:市场.id,key:市场.showcase.key} : null};
    return x;
  });
}

// 公开资料按作品身份找回，避免本机改名后丢失。旧记录仍可读取按名称保存的封面。
function 个人作品封面(项,缓存) {
  const 图 = 项.作品封面;
  if (图 === undefined) return 缓存.get(项.名);
  return 图 ? 商店图片路径({id:图.id,showcase:图},0,项.待审核) : '';
}

function use个人封面(React, kind, 列表) {
  const 项们 = (列表 || []).filter(x => x.发布状态 || x.商店版本).map(x => ({
    id:x.名, 本机键:个人封面键(kind, x.名, x.发布状态 ? null : x.商店版本)
  }));
  return use市场封面(React, kind, 项们, 列表);
}

function 关联安装封面(kind, 项, 名) {
  if (typeof indexedDB === 'undefined') return;
  const 图片 = 项.showcase?.cover ? 商店图片路径(项,0) : '';
  return 本机市场封面(kind, [项], 项.showcase ? 图片 : undefined, 个人封面键(kind, 名, 项.version)).catch(() => {});
}

async function 保存发布封面(kind, data, 封面, 本机名) {
  const 项 = data.pending || data.live;
  if (!项 || (封面 === undefined && !本机名)) return;
  if (项.showcase) 封面 = 项.showcase.cover ? 商店图片路径(项,0,!!data.pending) : '';
  try { await 本机市场封面(kind, [项], 封面, 本机名 && 个人封面键(kind, 本机名)); }
  catch { if (封面 !== undefined) window.alert(译('发布已提交，但图片或介绍未能保存到本机。')); }
}

// 先逐张暂存，最后只提交该作品的图片标识。来自已发布资料的图片可以原样引用。
async function 提交图文(kind, name, 封面, 上次, assetId, remoteOnly) {
  if (!上次?.showcase && !封面.图片 && !封面.展示图?.length && !封面.介绍?.trim()) return {};
  const 取图 = async src => {
    if (封面.引用?.has(src)) return 封面.引用.get(src);
    const { file } = await 版本请求(kind,name,'upload',{ image:src,assetId,...(remoteOnly && {fromAccount:true}) });
    if (!file) throw new Error(译('图片上传失败，请重试'));
    return file;
  };
  const cover = 封面.图片 ? await 取图(封面.图片) : null;
  const images = [];
  for (const [i,src] of (封面.展示图 || []).entries()) {
    images.push({ file:await 取图(src),caption:封面.图注?.[i]?.trim() || '' });
  }
  return { previousKey:上次?.showcase?.key, showcase:{ cover, images, description:封面.介绍?.trim() || '' } };
}

async function 编辑图文(kind,name,上次,待审,assetId,remoteOnly) {
  if (!上次) return {};
  if (!上次.showcase) {
    if (remoteOnly) return {};
    const [旧封面, 旧图] = await Promise.all([
      本机市场封面(kind, [上次]), 本机市场封面(kind, [{ ...上次, 只读展示图:true }])
    ]).catch(() => []);
    const 图片 = 旧封面?.get(上次.id), 资料 = 旧图?.get(上次.id);
    return 图片 || 资料 ? { 本机稿:{ 图片,...展示资料(资料) } } : {};
  }
  const { cover,images,description } = await 版本请求(kind,name,'media',{ key:上次.showcase.key,assetId,...(remoteOnly && {fromAccount:true}) });
  const 引用 = new Map();
  const 地址 = (file,i) => {
    const src = 商店图片路径(上次,i,待审);
    引用.set(src,file);
    return src;
  };
  return { 引用, 图片:cover ? 地址(cover,0) : '', 介绍:description,
    展示图:images.map((x,i) => 地址(x.file,i+1)), 图注:images.map(x => x.caption) };
}

function 发布图片值({ 图片, 展示图, 介绍, 图注 }) {
  return 展示图?.length || 介绍 !== undefined ? { 图片, 展示图, 介绍:介绍?.trim(), 图注 } : 图片;
}

// 旧版本只在 images 键下保存展示图数组。
function 展示资料(值) {
  return Array.isArray(值) ? { 展示图:值 } : 值 || {};
}

async function 生成市场封面(file, 完整 = false) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)
    throw new Error(译('请选择不超过 10 MB 的 JPG、PNG 或 WebP 图片。'));
  const 图 = await createImageBitmap(file).catch(() => null);
  if (!图) throw new Error(译('无法读取图片，请更换文件。'));
  try {
    const 画布 = document.createElement('canvas');
    const 缩放 = Math.min(1, 1600 / Math.max(图.width, 图.height));
    画布.width = 完整 ? Math.max(1, Math.round(图.width * 缩放)) : 960;
    画布.height = 完整 ? Math.max(1, Math.round(图.height * 缩放)) : 540;
    const ctx = 画布.getContext('2d');
    const 比例 = Math.max(960 / 图.width, 540 / 图.height);
    const 宽 = 完整 ? 画布.width : 图.width * 比例, 高 = 完整 ? 画布.height : 图.height * 比例;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 画布.width, 画布.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(图, (画布.width - 宽) / 2, (画布.height - 高) / 2, 宽, 高);
    const 结果 = 画布.toDataURL('image/webp', .9);
    return 结果.length > 2048023 ? 画布.toDataURL('image/webp', .75) : 结果;
  } finally { 图.close(); }
}

function 发布封面选择({ React, 封面, 设置, 忙 }) {
  const 输入 = React.useRef(null), 当前 = React.useRef(null);
  React.useEffect(() => () => { 当前.current = null; }, []);
  const [错误, set错误] = React.useState('');
  const 添加 = React.useRef(null);
  const 展示图 = 封面.展示图 || [], 禁用 = 忙 || 封面.处理中;
  const 选择 = async (文件, 追加) => {
    if (!文件.length || 禁用 || 当前.current) return;
    if (展示图.length + 文件.length > (追加 ? 3 : 4)) {
      set错误(译('最多上传 1 张封面和 3 张展示图。')); return;
    }
    当前.current = 文件;
    设置({ ...封面, 处理中:true }); set错误('');
    try {
      const 图片 = 追加 ? 封面.图片 : await 生成市场封面(文件[0]);
      const 新图 = [];
      for (const file of 文件.slice(追加 ? 0 : 1)) 新图.push(await 生成市场封面(file, true));
      if (当前.current === 文件) 设置({ ...封面, 图片, 展示图:[...展示图, ...新图], 处理中:false });
    } catch (error) {
      if (当前.current === 文件) { 设置(封面); set错误(error.message); }
    } finally { if (当前.current === 文件) 当前.current = null; }
  };
  const 按钮名 = 封面.处理中 ? 译('处理图片中…') : 封面.图片 ? 译('更换封面') : 译('上传封面');
  const 文件框 = (ref, 追加) => h('input', { type:'file', hidden:true, multiple:true, ref, accept:'image/jpeg,image/png,image/webp',
    onChange:e => { const files = Array.from(e.target.files); e.target.value = ''; void 选择(files, 追加); } });
  return h('div', { className:'bp-cover-field' },
    文件框(输入, false), 文件框(添加, true),
    封面.本机稿 && !封面.图片 && !封面.介绍 && h('button', { type:'button',disabled:禁用,
      onClick:() => 设置(封面.本机稿) }, 译('从本机导入旧版图文')),
    h('button', { type:'button', className:'bp-cover-picker', disabled:忙 || 封面.处理中,
      onClick:() => 输入.current.click(), onDragOver:e => e.preventDefault(),
      onDrop:e => { e.preventDefault(); e.stopPropagation(); void 选择(Array.from(e.dataTransfer.files), false); } },
      封面.图片 && h('img', { src:封面.图片, alt:'' }),
      h('span', null, !封面.图片 && h('svg', { width:20, height:20, viewBox:'0 0 24 24', fill:'none',
        stroke:'currentColor', strokeWidth:1.6, 'aria-hidden':true }, h('path', { d:'M3 14v6h18v-6M12 15V3M7 8l5-5 5 5' })), 按钮名)),
    封面.图片 && h('div', { className:'bp-cover-strip' },
      展示图.map((src, i) => h('button', { type:'button', key:i, disabled:禁用, title:译('移除展示图 {n}', { n:i+1 }),
        'aria-label':译('移除展示图 {n}', { n:i+1 }), onClick:() => {
          设置({ ...封面, 展示图:展示图.filter((_, j) => i !== j), 图注:封面.图注?.filter((_, j) => i !== j) }); set错误('');
        } }, h('img', { src, alt:'' }), h('span', null, '×'))),
      展示图.length < 3 && h('button', { type:'button', disabled:禁用, onClick:() => 添加.current.click() }, 译('添加展示图'))),
    h('div', { className:'bp-cover-hint' }, h('span', null, '16:9 · JPG / PNG / WebP · ≤ 10 MB'),
      封面.图片 && h('button', { type:'button', disabled:忙 || 封面.处理中,
        onClick:() => { 设置({ ...封面, 图片:'', 展示图:[], 图注:[] }); set错误(''); } }, 译('恢复结构图'))),
    h('small', null, 译('公开后图片和介绍对所有人可见。首张为封面，可另加 3 张展示图。留空使用结构图。')),
    h('label', { className:'bp-cover-story' }, 译('图文介绍'),
      h('textarea', { rows:3, maxLength:4000, disabled:禁用, value:封面.介绍 || '', placeholder:译('介绍使用方法、创作案例或局限…'),
        onChange:e => 设置({ ...封面, 介绍:e.target.value }) })),
    展示图.map((src, i) => h('label', { key:i, className:'bp-cover-caption' },
      h('img', { src, alt:'' }), h('input', { type:'text', maxLength:200, disabled:禁用, value:封面.图注?.[i] || '',
        'aria-label':译('展示图 {n} 的说明', { n:i+1 }), placeholder:译('填写说明后，此图也将出现在介绍中'),
        onChange:e => 设置({ ...封面, 图注:展示图.map((_, j) => j === i ? e.target.value : 封面.图注?.[j] || '') }) }))),
    错误 && h('p', { role:'alert' }, 错误));
}

function 资源回收确认框({ React, 名, 关闭, 确认, 禁用 }) {
  const 框 = React.useRef(null);
  const 标题 = 译('将「{name}」移入回收站？', { name:名 });
  React.useLayoutEffect(() => {
    const dialog = 框.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return h('dialog', { ref:框, className:'bp-storage-dialog bp-copy-dialog', 'aria-label':标题,
    'data-shortcut-modal':'', onKeyDown:e => e.stopPropagation(), onCancel:e => { e.preventDefault(); 关闭(); } },
    h('form', { onSubmit:e => { e.preventDefault(); if (!禁用) return 确认(); } },
      h('h2', { style:{ overflowWrap:'anywhere' } }, 标题),
      h('div', { className:'bp-storage-actions' },
        h('button', { type:'button', autoFocus:true, onClick:关闭 }, 译('取消')),
        h('button', { type:'submit', disabled:禁用 }, 译('移入回收站')))));
}

function 资源命名框({ kind, 原名, 列表, 公开 = false, 关闭, 完成, 另存, React: hooks = React }) {
  const [商店名, set商店名] = hooks.useState('');
  const [封面, set封面] = hooks.useState({});
  const 标题 = 另存 ? 译('另存为副本') : 商店名 ? 译('设置作品展示名') : 公开 ? (kind === 'node' ? 译('是否公开节点？') : 译('是否公开图纸？')) : 译('新建副本');
  const 框 = hooks.useRef(null), 输入 = hooks.useRef(null), 提交中 = hooks.useRef(false);
  const [名称, set名称] = hooks.useState(() => 公开 ? 原名 : 新副本名(列表.find(x=>x.名===原名)?.显示名 || 原名, 列表));
  const [忙, set忙] = hooks.useState(false), [错, set错] = hooks.useState('');
  hooks.useLayoutEffect(() => {
    const dialog = 框.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  hooks.useLayoutEffect(() => { 输入.current?.select(); }, [商店名]);
  const 取消 = () => { if (!提交中.current) 关闭(); };
  const 确认 = async event => {
    event.preventDefault();
    const newName = 名称.trim().replace(/\s+/g, ' ');
    if (!newName || 提交中.current || 封面.处理中) return;
    提交中.current = true;
    set忙(true); set错('');
    let 结果;
    try {
      结果 = 另存 ? await 另存(newName) : 公开
        ? await 版本请求(kind, 原名, 'visibility', { visible:true, access:'free', ...await 提交图文(kind,原名,封面), ...(商店名 ? { listingName:newName } : {}) })
        : await 版本请求(kind, 原名, 'copy', { newName });
      if (结果.nameConflict) {
        提交中.current = false; set忙(false);
        set商店名(结果.suggestedName); set名称(结果.suggestedName);
        if (商店名) set错(译('名称已被使用，请换一个名字'));
        return;
      }
      if (公开) await 保存发布封面(kind, 结果, 发布图片值(封面), 原名);
    } catch (error) {
      提交中.current = false;
      set忙(false); set错(error.message);
      输入.current?.focus();
      return;
    }
    关闭();
    await 完成(公开 ? 原名 : 结果.name);
  };
  return h('dialog', { ref:框, className:'bp-storage-dialog bp-copy-dialog', 'aria-label':标题,
    'data-shortcut-modal':'', onKeyDown:e => e.stopPropagation(), onCancel:e => { e.preventDefault(); 取消(); } },
    h('form', { onSubmit:确认 },
      h('h2', null, 标题),
      商店名 && h('p', null, 译('该作者已有同名内容。请换个展示名，本机名称不变。')),
      公开 && !商店名 && h('p', null, 原名),
      公开 && h(发布封面选择, { React:hooks, 封面, 设置:set封面, 忙 }),
      (!公开 || 商店名) && h('input', { ref:输入, type:'text', 'aria-label':商店名 ? 译('作品展示名') : 译('副本名称'), 'aria-invalid':!!错,
        value:名称, maxLength:40, readOnly:忙, autoComplete:'off', spellCheck:false,
        onChange:e => { set名称(e.target.value); set错(''); } }),
      错 && h('p', { role:'alert' }, 错),
      h('div', { className:'bp-storage-actions' },
        h('button', { type:'button', autoFocus:公开, disabled:忙, onClick:取消 }, 译('取消')),
        h('button', { type:'submit', disabled:忙 || 封面.处理中 || !名称.trim() }, 另存 ? (忙 ? 译('保存中…') : 译('保存')) : 公开 ? 译('确认发布') : 忙 ? 译('创建中…') : 译('创建')))));
}

// 审核在另一台机器上发生。仅在打开列表时核对待审项，私有资产不联网。
function use核对审核(React, kind, 列表, 刷新) {
  const 名单 = JSON.stringify((列表 || []).filter(x => x.待审核 || x.发布状态 === '待确认').map(x => x.名));
  React.useEffect(() => {
    let 取消 = false;
    async function 核对() {
      let 改变;
      for (const 名 of JSON.parse(名单)) {
        if (取消) return;
        const 状态 = await 版本请求(kind, 名, 'status').catch(() => null);
        if (状态 && !状态.pending) {
          if (状态.live) await 保存发布封面(kind, 状态, undefined, 名);
          改变 = 名;
        }
      }
      if (!取消 && 改变) await 刷新(改变);
    }
    void 核对().catch(() => {});
    return () => { 取消 = true; };
  }, [kind, 名单]);
}

// 在详情页才加载其他图片，按版本隔离选择状态。图片读取失败时保留结构预览。
function use详情图库(React, kind, 条目, 封面们) {
  const 首图 = 封面们.get(条目?.id);
  const [图集,set图集] = React.useState(null);
  const [选择, set选择] = React.useState(null);
  const 键 = JSON.stringify([kind, 条目?.id, 条目?.version, 条目?.showcase?.key]);
  React.useEffect(() => {
    set选择(null);
    if (!条目?.showcase) return;
    let active = true;
    fetch(商店图片路径(条目,'info'),{cache:'no-store'}).then(回 => 回.ok ? 回.json() : null).then(资料 => {
      if (active && 资料) set图集({键,...资料});
    }).catch(() => {});
    return () => { active = false; };
  }, [键]);
  const 状态 = 选择?.键 === 键 ? 选择 : {};
  const { description:介绍, captions = [] } = 图集?.键 === 键 ? 图集 : {};
  const 图片 = [首图, ...captions.map((_,i) => 商店图片路径(条目,i+1))]
    .map((src,index) => ({ src,index,图注:captions[index-1]?.trim() }))
    .filter(x => x.src && !状态.坏图?.includes(x.index));
  return { 图片, 介绍, 选中:状态.选中 ?? 0,
    切换:(index = -1) => set选择({ ...状态, 键, 选中:index }),
    损坏:index => set选择(旧 => ({ ...旧, 键, 坏图:[...(旧?.坏图 || []), index] })) };
}
