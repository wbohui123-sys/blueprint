import { 译, 地区 } from './界面语言.js';

// 预览页和内置目录不访问作者身份。只有打开联网市场的具体作品，才加载这件作品的评价。
export function use市场评价(React, h, kind, 条目, 来源, 安装钮, 请求 = fetch, 互动) {
  const [概览, 设概览] = React.useState(null);
  if (!条目) return null;
  if (来源 !== 'remote') return { 内容:译('连接 Printhub 后可查看和发表评价。') };
  const { id, version, installedVersion } = 条目;
  const key = JSON.stringify([kind,id,version,installedVersion]);
  const 统计 = 概览?.key === key && 概览.统计;
  const 数量 = 统计?.total;
  const 锚点 = 数量 ? 译('{n} 条评价',{n:数量}) : 译('用户评价');
  const 调用 = async (内容, signal) => {
    const response = await 请求('/studio/api/store/reviews', { method:'POST', credentials:'same-origin', cache:'no-store',
      headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ kind, id, ...内容 }), signal });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.ok || !data.value) throw Object.assign(new Error(data?.message || 译('评价服务暂不可用')), {status:response.status});
    return data.value;
  };
  const 跳转 = 互动?.kind === kind && 互动.id === id ? 互动 : null;
  return { 数量, 锚点, 内容:h(作品评价区, { key, React, h, 调用, 安装钮, 跳转, 名称:条目.name, 汇总:统计 => 设概览({key,统计}) }) };
}

function 评价点赞图标(h) {
  return h('svg', { viewBox:'0 0 20 20', width:14, height:14, fill:'none', stroke:'currentColor',
    strokeWidth:1.55, strokeLinecap:'round', strokeLinejoin:'round', 'aria-hidden':true },
    h('path', { d:'M2 8h3v9H2z M5 8c2-1 4-3.5 4.3-6 2.4 0 3.2 1.3 2 5H16c1.4 0 2.2 1.2 1.9 2.5l-1.5 6A2 2 0 0 1 14.5 17H5' }));
}

const 评价初选 = { sort:'likes', filter:'all', period:'all', page:1 };

function 评价翻页(h, 数据, 翻, 忙) {
  const { page, pages } = 数据;
  return pages > 1 && h('div',{className:'bp-rv-pager'},
    h('button',{type:'button', disabled:忙 || page <= 1, onClick:() => 翻(page-1)},'← ',译('上一页')),
    h('span',null,page,' / ',pages),
    h('button',{type:'button', disabled:忙 || page >= pages, onClick:() => 翻(page+1)},译('下一页'),' →'));
}

function 评价时间(h, 项) {
  const 日期 = new Date(项.updatedAt);
  return h('time',{dateTime:日期.toISOString(), title:日期.toLocaleString(地区())},
    项.updatedAt > 项.createdAt && 译('已编辑') + ' · ', 日期.toLocaleDateString(地区()));
}

// 只观察正文。收起回复时，父评价即使已经滚入视口也不能代替回复发出已读回执。
function 评价进入视口(正文, 看过) {
  if (typeof IntersectionObserver !== 'function') return;
  const 文档 = 正文.ownerDocument;
  let 已离开 = false;
  const 观察 = new IntersectionObserver(记录 => {
    const 末次 = 记录.at(-1);
    if (已离开 || 文档.hidden || !正文.isConnected || !末次?.isIntersecting || 末次.intersectionRatio < .2) return;
    if (正文.checkVisibility?.({visibilityProperty:true,opacityProperty:true}) === false) return;
    断开();
    看过();
  },{threshold:.2});
  const 同步 = () => {
    观察.disconnect();
    if (!文档.hidden) 观察.observe(正文);
  };
  const 断开 = () => {
    已离开 = true;
    文档.removeEventListener('visibilitychange',同步);
    观察.disconnect();
  };
  文档.addEventListener('visibilitychange',同步);
  同步();
  return 断开;
}

// 评价与回复各自分页。切换筛选或作品会中断旧的读取，写入成功后重新计算本页和总览。
function 作品评价区({ React, h, 调用, 名称, 汇总, 安装钮, 跳转 }) {
  const [条件, 设条件] = React.useState(评价初选), [数据, 设数据] = React.useState(null);
  const [弹窗, 打开] = React.useState(null), [忙, 设忙] = React.useState(false);
  const [错, 设错] = React.useState(''), [消息, 设消息] = React.useState('');
  const [楼, 展开] = React.useState(null), [回复, 设回复] = React.useState(null), [回复错, 设回复错] = React.useState('');
  const [刷新, 更新] = React.useState(0), [展开文, 设展开文] = React.useState(new Set());
  const 写入中 = React.useRef(false), 顶 = React.useRef(null), 定位 = React.useRef(false);
  const 待跳 = React.useRef(跳转), 目标正文 = React.useRef(null), 已读 = React.useRef(null);
  // 菜单点击只读到当时那一批，后续到达的新消息留在菜单中。
  const 互动 = 跳转 || 数据?.activity;
  const 目标 = 互动?.replyId || 互动?.reviewId;
  const 定位失效 = () => {
    待跳.current = null;
    globalThis.__blueprintInteractions?.refresh();
  };
  const 读取失败 = (错误,提示) => {
    if (待跳.current && (错误.status === 403 || 错误.status === 404)) 定位失效();
    提示(错误.message || 译('评价服务暂不可用'));
  };

  React.useEffect(() => {
    const 控制 = new AbortController();
    设错(''); 设忙(true);
    const 指向 = 待跳.current;
    调用({action:'list',...条件,focusReviewId:指向?.reviewId},控制.signal).then(结果 => {
      if (控制.signal.aborted) return;
      if (!结果.summary || !Array.isArray(结果.items)) throw new Error(译('评价服务暂不可用'));
      设数据(结果); 汇总(结果.summary);
      if (指向) {
        const 项 = 结果.items.find(评 => 评.id === 指向.reviewId && !评.hidden);
        if (!项 || (指向.replyId && !项.replyCount)) 定位失效();
        else if (指向.replyId) 展开({reviewId:项.id,focusReplyId:指向.replyId});
      }
      if (定位.current) {
        顶.current?.focus({preventScroll:true});
        顶.current?.scrollIntoView({block:'start'});
        定位.current = false;
      }
    }).catch(e => { if (!控制.signal.aborted) 读取失败(e,设错); })
      .finally(() => { if (!控制.signal.aborted) 设忙(false); });
    return () => 控制.abort();
  }, [条件,刷新]);

  React.useEffect(() => {
    if (!楼) return;
    const 控制 = new AbortController();
    设回复错(''); 设回复(null);
    调用({action:'replies',...楼},控制.signal).then(结果 => {
      if (控制.signal.aborted) return;
      if (待跳.current?.replyId && !结果.items.some(项 => 项.id === 待跳.current.replyId && !项.hidden)) 定位失效();
      设回复({...结果,来源:楼});
    }).catch(e => { if (!控制.signal.aborted) 读取失败(e,设回复错); });
    return () => 控制.abort();
  }, [楼]);

  React.useEffect(() => {
    const 节 = 目标正文.current;
    if (!互动 || !节 || 忙 || 错 || 弹窗 || 已读.current === 互动.through) return;
    if (互动.replyId && (回复错 || 回复?.来源 !== 楼 || 楼?.reviewId !== 互动.reviewId)) return;
    if (待跳.current) {
      节.focus({preventScroll:true});
      节.scrollIntoView({block:'center',inline:'nearest'});
      待跳.current = null;
    }
    return 评价进入视口(节,() => {
      已读.current = 互动.through;
      globalThis.__blueprintInteractions?.read(互动);
    });
  },[互动,数据,楼,回复,忙,错,回复错,弹窗]);

  const 筛选 = 变更 => {
    待跳.current = null;
    设条件({...条件,page:1,...变更}); 设消息(''); 展开(null); 设展开文(new Set());
    定位.current = !!变更.page;
  };
  const 写入 = async (请求, 成功) => {
    if (写入中.current) return;
    写入中.current = true;
    设忙(true); 设错(''); 设消息('');
    try {
      const 结果 = await 调用(请求);
      打开(null); 设消息(成功);
      if (请求.action === 'save') {
        设条件({...评价初选,sort:'newest'}); 展开(null);
      } else if (请求.action === 'delete') 展开(null);
      else if (请求.action === 'reply' && !请求.replyId) {
        展开({reviewId:请求.reviewId,page:结果.page || 1});
      } else if (楼?.reviewId === 请求.reviewId && 请求.action !== 'vote') {
        展开({reviewId:楼.reviewId, page:结果.page || 回复?.page || 楼.page || 1});
      }
      if (请求.action !== 'save' && 数据.page !== 条件.page) 设条件({...条件, page:数据.page});
      更新(n => n+1);
    } catch(e) {
      设忙(false);
      if (弹窗) throw e;
      设错(e.message || 译('评价服务暂不可用'));
    } finally { 写入中.current = false; }
  };
  const 按钮 = (字, 点击, 属性) => h('button',{ type:'button',disabled:忙,onClick:点击,...属性 },字);
  const 错误 = 错 && h('div',{role:'alert',className:'bp-rv-line'},错,按钮(译('重试'),() => 更新(n => n+1)));
  if (!数据) return h('div',{className:'bp-reviews'},错误 || h('span',{role:'status'},译('正在读取评价…')));

  const { items, operator, isAuthor, mine, installedVersion, summary } = 数据;
  const { total } = summary;
  const 可评价 = !isAuthor && !!installedVersion;
  const 去使用 = () => {
    安装钮.current?.focus({preventScroll:true});
    安装钮.current?.scrollIntoView({block:'center'});
  };
  const 筛选中 = 条件.filter !== 'all' || 条件.period !== 'all';
  const 运营 = operator && (数据.reportedCount > 0 || 条件.filter === 'reported');
  const 选择 = (名称, 属性, 选项) => h('select',{ 'aria-label':名称, value:条件[属性], disabled:忙,
    onChange:e => 筛选({[属性]:e.target.value}) },选项.map(([值,名]) => h('option',{ key:值,value:值 },名)));
  const 筛选栏 = (total > 0 || 运营 || 筛选中) && h('div',{className:'bp-rv-controls'},
    选择(译('评价排序'),'sort',[['likes',译('点赞最多')],['newest',译('最新评价')]]),
    选择(译('评价范围'),'period',[['all',译('全部版本')],['current',译('当前版本')],['recent',译('近 30 天')]]),
    筛选中 && 按钮(译('清除筛选'),() => 筛选({ filter:'all',period:'all' })),
    运营 && 条件.filter !== 'reported' && 按钮(译('举报与隐藏（{n}）',{n:数据.reportedCount}),() => 筛选({filter:'reported',period:'all'}),{className:'bp-rv-end'}));
  const 总览 = h('div',{className:'bp-rv-summary'},
    筛选栏 || 可评价 && !mine && h('span',null,译('成为第一个分享使用体验的人。')),
    mine ? h('div',{className:'bp-rv-line'},
      mine.hidden ? h('span',null,译('你的评价已隐藏')) :
        按钮(译('修改我的评价'),() => 打开({action:'save',评:mine}),{className:'bp-rv-outline'}),
      按钮(译('删除'),() => 打开({action:'delete',评:mine})))
      : 可评价 ? 按钮(译('写评价'),() => 打开({action:'save'}),{className:'bp-rv-primary'})
      : isAuthor ? h('span',null,total ? 译('你是作品作者，可以回复评价。') : 译('还没有人评价你的作品。收到评价后，你可以在这里回复。'))
      : h('div',{className:'bp-rv-line'},total ? 译('使用后即可写评价。') : 译('使用后，写下第一条评价。'),
          按钮(译('去使用'),去使用,{className:'bp-rv-outline'})));

  const 操作 = (评, 回) => {
    const 项 = 回 || 评;
    const 询问 = (action,decision) => () => 打开({ action,评,回,decision });
    return h('div',{className:'bp-rv-line bp-rv-end'},
      回?.mine && !回.hidden && !评.hidden && 按钮(译('编辑'),询问('reply')),
      回?.mine && 按钮(译('删除'),询问('deleteReply')),
      !项.mine && !项.hidden && !operator && (项.reported ? h('span',null,译('已举报')) : 按钮(译('举报'),询问('report'))),
      operator && 项.reportCount > 0 && h('span',null,译('{n} 次举报',{n:项.reportCount})),
      operator && 项.reportCount > 0 && 按钮(译('忽略举报'),询问('moderate','dismiss')),
      operator && (项.hidden ? 按钮(译('恢复显示'),询问('moderate','restore')) : 按钮(译('隐藏'),询问('moderate','hide'))));
  };
  const 正文 = 项 => {
    const 行 = 项.text.split('\n');
    const 截断 = 项.text.length > 340 || 行.length > 8;
    const 展 = 展开文.has(项.id);
    const 命中 = 项.id === 目标 && !项.hidden;
    return h('div',{className:'bp-rv-text',ref:命中 ? 目标正文 : null,tabIndex:命中 && 跳转 ? -1 : undefined},
      h('p',{dir:'auto'},截断 && !展 ? Array.from(行.slice(0,8).join('\n')).slice(0,340).join('').trimEnd()+'…' : 项.text),
      截断 && 按钮(展 ? 译('收起') : 译('展开全文'),() => 设展开文(原 => {
        const 新 = new Set(原); if (展) 新.delete(项.id); else 新.add(项.id); return 新;
      }),{'aria-expanded':展}));
  };
  const 署名 = 项 => h('div',{className:'bp-rv-by'},
    h('bdi',null,项.author), 项.isAuthor && h('span',{className:'bp-rv-author'},译('作品作者')),
    项.mine && h('span',null,译('我')), 项.hidden && h('span',null,译('已隐藏')),
    项.version && h('span',null,'v',项.version), 评价时间(h,项));
  const 回帖 = 评 => h('div',{className:'bp-rv-replies'},
    回复错 ? h('div',{className:'bp-rv-line',role:'alert'},回复错,按钮(译('重试'),() => 展开({...楼})))
      : !回复 ? h('span',{role:'status'},译('正在读取回复…'))
      : [回复.items.map(回 => h('section',{key:回.id,className:'bp-rv-reply'},
          h('div',{className:'bp-rv-line'},署名(回),操作(评,回)),正文(回))),
        h('div',{key:'page'},评价翻页(h,回复,page => 展开({reviewId:评.id,page}),忙))]);
  const 一条 = 评 => {
    const 展 = 楼?.reviewId === 评.id;
    const 已赞 = 评.vote === 1;
    const 赞数 = 译('{n} 赞',{n:评.helpful});
    const 赞操作 = 已赞 ? 译('取消点赞') : 译('点赞');
    return h('article',{key:评.id,className:'bp-rv-item'},
      署名(评),
      正文(评),
      h('div',{className:'bp-rv-actions'},
        !评.mine && !评.hidden ? h('button',{type:'button',disabled:忙,className:'bp-rv-like',
          'aria-pressed':已赞,'aria-label':赞操作+' · '+赞数,title:赞操作,
          onClick:() => 写入({action:'vote',reviewId:评.id,vote:已赞 ? 0 : 1},'')},
          评价点赞图标(h),评.helpful || 译('赞'))
          : 评.helpful > 0 && h('span',null,赞数),
        评.replyCount > 0 && 按钮(展 ? 译('收起回复') : 译('{n} 条回复',{n:评.replyCount}),
          () => { 设回复(null); 展开(展 ? null : {reviewId:评.id,page:1}); },{'aria-expanded':展}),
        !评.hidden && 按钮(译('回复'),() => 打开({action:'reply',评})), 操作(评)),
      展 && 评.replyCount > 0 && 回帖(评));
  };
  return h('div',{className:'bp-reviews',ref:顶,tabIndex:-1,'aria-busy':忙},
    总览, mine?.hidden && !items.some(x => x.mine) && 正文(mine),
    错误, 消息 && h('span',{role:'status'},消息),
    items.map(一条), !items.length && 筛选中 && !忙 && h('p',null,译('没有符合条件的评价。')),
    评价翻页(h,数据,page => 筛选({page}),忙),
    弹窗 && h(评价操作窗,{React,h,弹窗,名称,数据,写入,忙,关闭:() => 打开(null)}));
}

function 评价操作窗({ React,h,弹窗,名称,数据,写入,忙,关闭 }) {
  const {action,评,回,decision} = 弹窗;
  const 表单 = action === 'save' || action === 'reply';
  const 旧 = action === 'reply' ? 回 : 评;
  const 目标 = 回 || 评;
  const [文字,设文字] = React.useState(旧?.text || '');
  const [署名,设署名] = React.useState((旧?.author || 数据.defaultAuthor || '').slice(0,60));
  const [错,设错] = React.useState('');
  const 框 = React.useRef(null);
  React.useEffect(() => {
    const el = 框.current;
    el.showModal();
    return () => el.close();
  },[]);
  const 操作 = {
    save:[评 ? 译('修改我的评价') : 译('写评价'),评 ? 译('保存修改') : 译('发表评价'),译('评价已发布')],
    reply:[回 ? 译('修改回复') : 译('回复「{name}」',{name:评?.author}),回 ? 译('保存修改') : 译('发表回复'),译('回复已发布')],
    delete:[译('删除这条评价？'),译('删除'),译('评价已删除'),译('相关回复和点赞也会被删除，无法撤销。')],
    deleteReply:[译('删除这条回复？'),译('删除'),译('回复已删除'),译('删除后无法恢复。')],
    report:[译('举报这条内容？'),译('提交举报'),译('举报已提交'),译('举报会交给 Printhub 管理员处理。')],
    hide:[译('隐藏这条内容？'),译('隐藏'),译('内容已隐藏'),译('隐藏后仅本人和管理员可见。')],
    restore:[译('恢复公开显示？'),译('恢复显示'),译('已恢复显示')],
    dismiss:[译('忽略这条内容的举报？'),译('忽略举报'),译('举报已处理')]
  };
  const [标题,确定,完成,提醒] = 操作[decision || action];
  const 上限 = action === 'save' ? 2000 : 1000;
  const 禁用 = 忙 || (表单 && !文字.trim());
  const 提交 = async e => {
    e.preventDefault();
    if (禁用) return;
    设错('');
    try {
      const 参数 = { action,reviewId:评?.id,replyId:回?.id,decision };
      if (表单) {
        Object.assign(参数,{text:文字.trim(),author:署名.trim(),updatedAt:旧?.updatedAt});
      } else if (action === 'delete' || action === 'deleteReply') 参数.updatedAt = 目标.updatedAt;
      await 写入(参数,完成);
    } catch(e) { 设错(e.message || 译('操作失败')); }
  };
  return h('dialog',{ref:框,className:'bp-rv-dialog','aria-label':标题,'data-shortcut-modal':'',
    onKeyDown:e => e.stopPropagation(),onCancel:e => { e.preventDefault(); if (!忙) 关闭(); }},
    h('form',{onSubmit:提交},
      h('header',null,h('strong',null,标题),h('span',null,名称,
        action === 'save' && ' · v' + (数据.installedVersion || 评?.version))),
      表单 ? h('div',{className:'bp-rv-form'},
        h('textarea',{rows:action === 'save'?6:4,maxLength:上限,required:true,value:文字,disabled:忙,
          'aria-label':action === 'save'?译('评价内容'):译('回复内容'),
          placeholder:action === 'save'?译('用它做了什么？哪些地方好用，哪些还需要改进？'):译('写下你的回复…'),
          onChange:e => 设文字(e.target.value)}),
        h('div',{className:'bp-rv-line'},
          h('label',null,译('公开署名'),h('input',{type:'text',value:署名,disabled:忙,maxLength:60,
            placeholder:译('留空使用 BP 短号'),onChange:e => 设署名(e.target.value)})),
          h('span',{className:'bp-rv-end'},文字.length,' / ',上限)))
        : h('div',{className:'bp-rv-form'},提醒 && h('span',null,提醒),h('blockquote',{dir:'auto'},目标.text)),
      错 && h('p',{role:'alert'},错),
      h('footer',null,
        h('button',{type:'button',disabled:忙,onClick:关闭},译('取消')),
        h('button',{type:'submit',className:'bp-rv-primary',disabled:禁用},忙 ? 译('处理中…') : 确定))));
}
