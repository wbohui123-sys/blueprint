import { 译 } from '../../../viewer/界面语言.js';
import { 商店搜索栏, 个人作品卡, 用作品互动 } from '../../../viewer/商店浏览.js';
import { 示例模板字, 灰树取景, 图纸缩略规格, 图纸缩略图 } from './首页.js';

function 我的模板({ 关, 开商店, 模板们, 模板星们, 星模板, 用模板, 编模板, 删模板, 恢复模板, 预览模板, 刷新模板, 入口忙, 内嵌 = false, 只看星标, 我的收藏 }) {
  const [分类, set分类] = React.useState(我的收藏 ? 'favorites' : 只看星标 ? '星标' : '全部'), [搜索, set搜索] = React.useState('');
  const [回收, set回收] = React.useState(null), [重读, set重读] = React.useState(0);
  const [草稿列表,set草稿列表] = React.useState([]);
  React.useEffect(() => {
    const 请求 = new AbortController();
    fetch('/studio/api/platform?图纸草稿=1',{credentials:'same-origin',cache:'no-store',signal:请求.signal})
      .then(回 => 回.json()).then(data => {
        if (!请求.signal.aborted && data.ok && Array.isArray(data.value)) set草稿列表(data.value);
      }).catch(() => {});
    return () => 请求.abort();
  }, []);
  const [待删, set待删] = React.useState(''), [命名, set命名] = React.useState(null);
  const [话, set话] = React.useState(''), [错, set错] = React.useState(''), [忙, set忙] = React.useState(false);
  const 返回 = React.useRef(null), 操作中 = React.useRef(false);
  const 在回收站 = 分类 === '回收站';
  const 禁用 = 忙 || 入口忙;
  const 封面们 = use个人封面(React, 'blueprint', 在回收站 ? null : 模板们);
  const 互动Of = 用作品互动(React,'blueprint');
  use核对审核(React, 'blueprint', 模板们, 刷新模板);
  React.useEffect(() => { 返回.current?.focus(); }, []);
  React.useEffect(() => {
    if (!在回收站) return;
    const controller = new AbortController();
    set回收(null);
    set错('');
    async function 读回收站() {
      const response = await fetch('/studio/api/platform?模板回收站=1', { credentials: 'same-origin', cache: 'no-store', signal: controller.signal });
      const data = await response.json();
      if (!data.ok || !Array.isArray(data.value)) throw new Error(data.message || 译('没办成'));
      if (!controller.signal.aborted) set回收(data.value);
    }
    读回收站().catch(error => { if (!controller.signal.aborted) set错(error.message); });
    return () => controller.abort();
  }, [在回收站, 重读, 模板们]);

  const 来源 = 模 => (模.原作 || 模.商店版本 && !模.改编自) ? '商店' : '个人';
  const 类名 = { 全部: 译('全部'), 个人: 译('我的创作'), favorites:译('我的收藏'), recent:译('最近使用'), 已发:译('已发布'), 修改:译('有未发布修改'), 更新:译('有可用更新'), 商店: 译('来自 Printhub'), 星标: 译('星标'), 回收站: 译('回收站') };
  const 词 = 搜索.trim().toLocaleLowerCase();
  const 草稿 = ['全部','个人'].includes(分类) ? 草稿列表.filter(x => !词 || x.名.toLocaleLowerCase().includes(词)) : [];
  const 书架 = use作品书架(React,h,'blueprint',在回收站 ? null : 模板们,分类,互动Of);
  const 作品 = 书架.rows;
  // 首次使用时只保留基础筛选，出现相应作品后再显示发布和更新状态。
  const 筛选项 = Object.keys(类名).filter(键=>键===分类 ||
    (键==='已发' ? 模板们.some(x=>x.已公开 || x.待审核) :
      键==='修改' ? 模板们.some(x=>x.有未发布修改) : 键!=='更新' || 作品.some(x=>x.有更新)));
  const 可见 = (在回收站 ? 回收 || [] : 作品).filter(模 => {
    if (分类 === '已发' && !模.已公开 && !模.待审核) return false;
    if (分类 === '修改' && !模.有未发布修改) return false;
    if (分类 === '更新' && !模.有更新) return false;
    if (分类 === '星标' && !模板星们.has(模.名)) return false;
    if (['个人', '商店'].includes(分类) && 来源(模) !== 分类) return false;
    return !词 || [模.显示名,模.原作?.author,模.名, 模.一句, 示例模板字(模.名), 示例模板字(模.一句), ...模.节点们.map(节 => 节.名字)].some(文 => 文?.toLocaleLowerCase().includes(词));
  });
  if (!在回收站 && 分类!=='recent') 可见.sort((甲, 乙) => Number(模板星们.has(乙.名)) - Number(模板星们.has(甲.名)));
  const 操作 = async 做 => {
    if (操作中.current || 入口忙) return;
    操作中.current = true;
    set忙(true); set待删(''); set错(''); set话('');
    try { await 做(); }
    catch (error) { set错(error.message || String(error)); }
    finally { 操作中.current = false; set忙(false); }
  };
  const 副本已创建 = name => 操作(async () => {
    await 刷新模板(name);
    set分类('个人'); set搜索('');
    set话(译('已创建「{name}」', { name }));
  });
  const 恢复 = 模 => 操作(async () => {
    await 恢复模板(模.回收键);
    set回收(原 => 原?.filter(项 => 项.回收键 !== 模.回收键));
    set话(译('已恢复「{name}」', { name: 示例模板字(模.显示名 || 模.名) }));
  });
  const 丢弃 = 稿 => {
    if (!window.confirm(译('丢弃这份本机草稿？'))) return;
    return 操作(async () => {
      const response = await fetch('/studio/api/platform',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({ 动作:'丢弃图纸草稿', 草稿键:稿.草稿键, 时间:稿.时间 }) });
      const data = await response.json();
      if (!data.ok || !Array.isArray(data.value)) throw new Error(data.message || 译('没办成'));
      set草稿列表(data.value);
    });
  };
  const 按钮 = (文, 点, 主 = false) => h('button', { type: 'button', className: 'bpc-store-control' + (主 ? ' is-primary' : ''), disabled: 禁用, onClick: 点 }, 文);
  const 卡片 = 模 => {
    if (模.引用) {
      const 排 = 模.市场?.nodes && 商店图纸排(模.市场.nodes,图纸缩略规格,模.市场.links,模.市场.direction);
      return 书架.卡(模, h(图纸缩略图,{排:排 || 灰树取景(模.节点们,图纸缩略规格,模.连线们,模.图纸方向)}),
        个人作品封面(模,封面们),async 名=>{await 刷新模板(名);await 用模板(名);},编模板);
    }
    const 名 = 示例模板字(模.显示名 || 模.名), 已星标 = 模板星们.has(模.名);
    const 星名 = 已星标 ? 译('取消星标') : 译('加星标');
    const 来源字 = [类名[来源(模)], 模.已修改 && 译('已修改')].filter(Boolean).join(' · ');
    return 个人作品卡(h, {
      资源:模, 类型:'blueprint', 刷新:() => 刷新模板(模.名), 互动:互动Of(模),
      键:模.回收键 || 模.名, 名, 禁用, 来源:来源字, 简介:示例模板字(模.一句),
      结构:h(图纸缩略图, { 排:灰树取景(模.节点们, 图纸缩略规格, 模.连线们, 模.图纸方向) }),
      封面:个人作品封面(模,封面们), 节点数:译('{n} 个节点', { n:模.节点们.length }),
      标签:译('预览「{name}」', { name:名 }), 打开:!在回收站 && (() => 操作(() => 预览模板(模))),
      星标:分类==='favorites' ? 书架.星(模) : !在回收站 && { 'aria-pressed':已星标, title:星名, 'aria-label':星名 + ' ' + 名, onClick:() => 星模板(模.名) },
      可发布:!在回收站 && !模.受保护,
      使用:() => 操作(() => 用模板(模.名)), 修改:() => 操作(() => 编模板(模.名)),
      副本:() => set命名({ 原名:模.名 }), 删除:() => set待删(模.名),
      恢复:在回收站 && (() => 恢复(模)), 删除时间:模.删除时间 ? new Date(模.删除时间).toLocaleString() : '',
    });
  };
  return h('section', { className: 内嵌 ? 'bpc-library bpc-resource-view' : 'bpc-store-page bpc-store-list-page bpc-library', 'aria-label': 译('我的图纸') },
    待删 && h(资源回收确认框, { React, 名:示例模板字(模板们.find(x=>x.名===待删)?.显示名 || 待删), 禁用,
      关闭:() => set待删(''), 确认:() => 操作(() => 删模板(待删)) }),
    命名 && h(资源命名框, { kind:'blueprint', ...命名, 列表:模板们,
      关闭:() => set命名(null), 完成:副本已创建 }),
    h('div', { className: 'bpc-store-content' },
      !内嵌 && h('header', { className: 'bpc-store-list-header' },
        h('button', { ref: 返回, type: 'button', className: 'bpc-store-back', 'aria-label': 译('返回主页'), title: 译('返回主页'), onClick: 关 }, '←'),
        h('button', { type: 'button', className: 'bpc-store-switch', onClick: 开商店 }, 'Printhub'), h('h1', null, 译('我的图纸'))),
      h('div', { className:'bp-market-tools' },
        h('nav', { className: 'bp-market-tabs', 'aria-label': 译('筛选模板') },
          筛选项.slice(0,4).map(键 => h('button', { type: 'button', key: 键, 'aria-pressed': 分类 === 键,
            onClick: () => { set分类(键); set待删(''); set话(''); if (分类 !== 键) set错(''); } }, 类名[键])),
          h('span', { className: 'bp-market-count', 'aria-live': 'polite' }, 译('本机 · {n} 个模板', { n: 可见.length }))),
        h('div', { className: 'bp-market-bar' },
          商店搜索栏(h, { value: 搜索, 'aria-label': 译('搜索模板'), placeholder: 译('搜索模板或节点'),
            onChange: e => { set搜索(e.target.value); set待删(''); } }),
          h('select',{className:'bp-library-filter',value:分类,'aria-label':译('按类筛选'),onChange:e=>{set分类(e.target.value);set话('');set错('');}},
            筛选项.filter((键,i)=>i===0 || i>=4 || 键===分类).map(键=>h('option',{key:键,value:键},类名[键]))),
          按钮(译('新建模板'), () => 操作(() => 编模板('')), true))),
      书架.夹栏,
      错 ? h('div', { className: 'bpc-store-feedback is-error', role: 'alert' }, 错,
        在回收站 ? 按钮(译('重试'), () => set重读(n => n + 1)) : null) : null,
      话 ? h('p', { className: 'bpc-store-feedback', role: 'status' }, 话) : null,
      草稿.length > 0 && h('div', { className:'bpc-store-feedback' },
        草稿.map(稿 => h('span', { key:稿.草稿键 },
          按钮(译('继续编辑草稿 · {name}', { name:稿.名 || 译('未命名图纸') }), () => 操作(() => 编模板({ 草稿键:稿.草稿键 }))),
          h('button', { type:'button', className:'bpc-store-control', disabled:禁用, 'aria-label':译('丢弃草稿'),
            title:译('丢弃草稿'), onClick:() => 丢弃(稿) }, '×')))),
      在回收站 && !回收 ? 错 ? null : h('p', { role: 'status' }, 译('正在读取…'))
        : 可见.length ? h('div', { className: 'bp-market-grid' }, 可见.map(卡片))
          : !草稿.length && h('p', { className: 'bpc-store-empty' }, 在回收站 && !词 ? 译('回收站为空') : 译('没有匹配的模板'))));
}
