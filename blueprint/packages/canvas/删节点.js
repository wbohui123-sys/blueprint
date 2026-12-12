// 删除（自由蓝图设计稿第三节）：后面还有节点的，一起删。先弹一个框列出会一起删掉的节点（POST 删节点预览），你确认才删。
// 框的样子照旧 Studio 的确认框（生成器从 studio.html 截它的样式，类名 bpc-confirm-dialog）。
import { 译 } from '../../../viewer/界面语言.js';

/** 删节点预览回的 `{ 编号们, 名字们 }` 折成框里的字：标题、说明、一行一个。 */
export function 删除说明({ 编号们 = [], 名字们 = [] } = {}) {
  const 行们 = 编号们.map((号, i) => ({ 号: String(号), 名字: 名字们[i] || '' }));
  const 首 = 行们[0];
  return {
    标题: 首 ? 译('删除「{name}」？', { name: 首.名字 || 首.号 }) : 译('删除这个节点？'),
    说明: 行们.length > 1 ? 译('它后面的 {n} 个节点会一起删掉，正在跑的会先停下。对话记录留着，文件夹里的文件不动。删了不能撤回。', { n: 行们.length - 1 })
      : 译('正在跑的话会先停下。对话记录留着，文件夹里的文件不动。删了不能撤回。'),
    行们,
  };
}

/** 弹框问一句；确认 → true。 */
export function 确认删节点(预览) {
  const { 标题, 说明, 行们 } = 删除说明(预览);
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'bpc-confirm-dialog';
    dialog.setAttribute('aria-labelledby', 'bpc-delete-title');
    dialog.innerHTML = '<form method="dialog"><h2 id="bpc-delete-title"></h2><p></p><ul class="bpc-delete-list"></ul><footer><button value="cancel" autofocus></button><button value="delete"></button></footer></form>';
    dialog.querySelector('h2').textContent = 标题;
    dialog.querySelector('p').textContent = 说明;
    const 单 = dialog.querySelector('ul');
    for (const 行 of 行们) {
      const li = document.createElement('li');
      const b = document.createElement('b'); b.textContent = 行.号;
      li.append(b, document.createTextNode(' ' + 行.名字));
      单.appendChild(li);
    }
    if (行们.length < 2) 单.remove();
    const [否, 是] = dialog.querySelectorAll('button');
    否.textContent = 译('取消'); 是.textContent = 行们.length > 1 ? 译('一起删除') : 译('删除');
    dialog.addEventListener('close', () => { dialog.remove(); resolve(dialog.returnValue === 'delete'); }, { once: true });
    document.body.appendChild(dialog);
    dialog.showModal();
  });
}
