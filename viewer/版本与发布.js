// 两个编辑器只负责刷写自己的草稿。历史与发布面板由常驻的布局层承载。
function 版本操作栏({ React, kind, name, dirty, disabled, changed, ensureSaved, onRestored, revision }) {
  const [状态, set状态] = React.useState(null);
  const [忙, set忙] = React.useState(false);
  const [错误, set错误] = React.useState('');
  const [轮, set轮] = React.useState(0);
  React.useEffect(() => {
    let 有效 = true;
    版本请求(kind,name,'badge').then(data => { if (有效) set状态(data); }).catch(() => {});
    return () => { 有效 = false; };
  }, [kind,name,轮,revision]);
  const 打开 = async 历史 => {
    if (忙 || disabled) return;
    set忙(true); set错误('');
    try {
      if (ensureSaved) await ensureSaved();
      else if (dirty?.()) throw new Error(译('请先保存修改'));
      window.dispatchEvent(new CustomEvent(历史 ? 'blueprint-asset-history' : 'blueprint-asset-release',{
        detail:{kind,name,onRestored,changed:data => { set轮(n => n+1); return changed?.(data); }}
      }));
    } catch (e) { set错误(e.message); }
    finally { set忙(false); }
  };
  const 标题 = 状态?.pending || 状态?.needsSync ? 译('管理发布') : 状态?.live
    ? 状态.modified ? 译('发布更新') : 译('管理发布') : 译('发布');
  return h('div',{className:'bp-rev'},
    错误 && h('span',{role:'alert'},错误),
    h('button',{type:'button',title:译('历史版本'),'aria-label':译('历史版本'),disabled:忙 || disabled,onClick:()=>打开(true)},
      h('svg',{width:16,height:16,viewBox:'0 0 20 20',fill:'none',stroke:'currentColor',strokeWidth:1.5,'aria-hidden':true},
        h('path',{d:'M3 3v5h5M3 8a7.3 7.3 0 1 1 .6 5M10 5.6V10l3 2'}))),
    !状态?.protected && h('button',{type:'button',className:'bp-rev-select',disabled:忙 || disabled,onClick:()=>打开(false)},标题));
}
