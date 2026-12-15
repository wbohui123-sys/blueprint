async function 读取导入数据(query, signal) {
    const response = await fetch('/studio/api/platform?' + query, { credentials: 'same-origin', signal });
    const data = await response.json().catch(() => null);
    if (!data?.ok) {
        if (data?.message) throw new Error(data.message);
        const 页面 = response.headers?.get('content-type')?.includes('text/html');
        if (response.status === 404 || response.status === 405 || (response.ok && 页面)) {
            throw new Error(译('导入服务未加载。请完全退出并重新打开 DeepSeek Harness。'));
        }
        throw new Error(response.status
            ? 译('无法读取外部会话（HTTP {status}）', { status: response.status })
            : 译('无法读取外部会话'));
    }
    return data.value;
}
async function 读取导入来源(项目, signal) {
    const 们 = await 读取导入数据(new URLSearchParams({ 项目, 导入来源: '1' }), signal);
    if (!Array.isArray(们)) throw new Error(译('导入服务未加载。请完全退出并重新打开 DeepSeek Harness。'));
    return 们;
}
async function 读取外部会话列表(项目, 来源, 页, 搜索, signal) {
    const query = new URLSearchParams({ 项目, 外部会话: 来源, 页 });
    if (搜索.trim()) query.set('搜索', 搜索.trim());
    return 读取导入数据(query, signal);
}
function 读取导入会话设置(项目, 来源, id, signal) {
    return 读取导入数据(new URLSearchParams({ 项目, 外部会话: 来源, 预览导入会话: id }), signal);
}
function 读取分支来源(项目, 编号, signal) {
    return 读取导入数据(new URLSearchParams({ 项目, 分支来源: 编号 }), signal);
}
function 外部会话选择(h, { 来源, 来源们 = [], 搜索 = '', 会话们 = [], id, 忙, 错, 读着, 更多 }, { 选来源, 改搜索, 选会话, 加载更多, 重试 }) {
    const 范围 = 来源们.find(项 => 项.key === 来源)?.范围;
    if (!来源们.length) return [
        错 ? h('p', { key: 'error', className: 'bpc-add-error', role: 'alert' }, 错)
            : h('p', { key: 'status', className: 'bpc-add-note', role: 'status' },
                读着 ? 译('正在检测本机 Agent…') : 译('未检测到可导入会话的 Agent')),
        错 ? h('button', { key: 'retry', type: 'button', className: 'bpc-import-more', onClick: 重试 }, 译('重试')) : null,
    ];
    return [
        h('label', { key: 'source' }, h('span', null, 译('会话来源')),
            h('select', { value: 来源, disabled: 忙, onChange: event => 选来源(event.target.value) },
                来源们.map(项 => h('option', { key: 项.key, value: 项.key }, 项.名)))),
        范围 === 'blueprint' ? h('p', { key: 'scope', className: 'bpc-add-note bpc-import-scope' }, 译('显示 Blueprint 保存的对话')) : null,
        h('label', { key: 'search', className: 'bpc-import-search' },
            h('input', { type: 'search', autoFocus: true, value: 搜索, disabled: 忙,
                'aria-label': 译('搜索对话'), placeholder: 译('搜索标题或项目路径'),
                onChange: event => 改搜索(event.target.value),
                onKeyDown: event => { if (event.key === 'Enter' && !event.isComposing) event.preventDefault(); } })),
        h('div', { key: JSON.stringify([来源, 搜索]), className: 'bpc-import-results' },
            h('ul', { className: 'bpc-import-list', 'aria-label': 译('选择要导入的会话'), 'aria-busy': !!读着 },
                会话们.map(项 => {
                    const 标题 = 项.title || 项.cwd || 项.id;
                    const 时间 = Number.isFinite(项.at) && 项.at ? new Date(项.at) : null;
                    return h('li', { key: 项.id },
                        h('button', { type: 'button', className: 'bpc-import-session', 'aria-pressed': id === 项.id,
                            disabled: 忙, onClick: () => 选会话(项.id) },
                            h('span', { className: 'bpc-import-name', title: 标题 }, 标题),
                            时间 ? h('time', { dateTime: 时间.toISOString() }, 时间.toLocaleString(地区(), { dateStyle: 'short', timeStyle: 'short' })) : null,
                            项.cwd && 项.cwd !== 标题 ? h('small', { title: 项.cwd }, 项.cwd) : null));
                })),
            错 ? h('p', { className: 'bpc-add-error', role: 'alert' }, 错)
                : 读着 || !会话们.length ? h('p', { className: 'bpc-add-note', role: 'status' },
                    读着 ? 译('正在读取外部会话…') : 搜索.trim() ? 译('没有找到匹配的对话') : 译('没有找到外部会话')) : null,
            更多 || 错 ? h('button', { type: 'button', className: 'bpc-import-more', disabled: 忙 || 读着, onClick: 更多 ? 加载更多 : 重试 },
                错 ? 译('重试') : 译('加载更多对话')) : null),
    ];
}
