import { 译 } from '../../../viewer/界面语言.js';

// 保存仅写入本机。公开前在 Printhub 逐节点检查文字。
export function 保存图纸入口({ React, 项目, 项目名, 保存, 打开旧稿, 提示 }) {
  const h = React.createElement;
  const 面板 = React.useRef(null), 输入 = React.useRef(null), 说明 = React.useRef(null), 提交中 = React.useRef(false);
  const [忙,设忙] = React.useState(false), [错,设错] = React.useState('');
  const [草稿,设草稿] = React.useState(null);
  const 打开 = async () => {
    设错('');
    面板.current.showModal();
    输入.current.value = (项目名 || '').slice(0,40);
    说明.current.value = '';
    输入.current.select();
    // 以前提炼的草稿仍可打开，不启动新会话。
    if (!打开旧稿) return;
    try {
      const 回 = await fetch('/studio/api/blueprint-master?' + new URLSearchParams({ 项目 }), { credentials:'same-origin' });
      const data = await 回.json();
      if (data?.ok) 设草稿(data.value?.草稿 || null);
    } catch { /* 无旧稿也可直接保存。 */ }
  };
  const 提交 = async e => {
    e.preventDefault();
    const 名 = 输入.current.value.trim();
    if (!名 || 提交中.current) return;
    提交中.current = true;
    设忙(true);
    设错('');
    try {
      const 结果 = await 保存({ 项目, 动作:'保存文字图纸', 名, 一句:说明.current.value.trim() });
      if (面板.current) {
        面板.current.close();
        提示(译('已存入「我的图纸」 · {n} 条对话', { n:结果.对话条数 }));
      }
    } catch (error) { 设错(error.message); }
    finally { 提交中.current = false; 设忙(false); }
  };
  return h('div', { className:'bpc-master-actions' },
    h('button', { type:'button', className:'bpc-direction', onClick:打开 }, 译('保存为图纸')),
    h('dialog', { ref:面板, className:'bpc-confirm-dialog', 'aria-label':译('保存为图纸'), onCancel:e=>{if (忙) e.preventDefault();} },
      h('form', { onSubmit:提交 },
        h('h2', null, 译('保存为图纸')),
        h('input', { ref:输入, required:true, maxLength:40, readOnly:忙, 'aria-label':译('图纸名称'), placeholder:译('图纸名称') }),
        h('input', { ref:说明, maxLength:600, readOnly:忙, 'aria-label':译('一句话说明（选填）'), placeholder:译('一句话说明（选填）') }),
        h('p', null, 译('保留节点、连线、提示词、技能文本和文字对话。仅存本机，不含附件。')),
        错 && h('p', {role:'alert'}, 错),
        h('footer', null,
          草稿?.id && h('button', { type:'button', disabled:忙, title:草稿.名字, onClick:async()=>{
            try { await 打开旧稿(项目, 草稿.id, new AbortController().signal); 面板.current?.close(); }
            catch (error) { 设错(error.message); }
          } }, 译('打开图纸草稿')),
          h('button', { type:'button', disabled:忙, onClick:()=>面板.current.close() }, 译('取消')),
          h('button', { type:'submit', disabled:忙 }, 译('保存'))))));
}
