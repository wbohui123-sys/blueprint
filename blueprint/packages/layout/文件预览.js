// layout 和 files 共用。DSH 旧版和新版都能读绝对路径，项目内的相对路径只在预览时展开。
const 是预览绝对路径 = value => /^(?:\/|[A-Za-z]:[\\/]|\\\\)/.test(String(value || ''));
const 预览路径拼写 = value => String(value || '').replace(/\\/g, '/').replace(/\/+$/, '');

// 只用原生会话授权。借用其他项目的会话时，文件仍按原项目的根目录定位。
function 借读文件会话(节点们, 根, 会话们) {
    const 节 = Object.values(节点们 || {}).find(节 => 节?.会话 && 节.类型 !== 'codex' && 节.类型 !== 'claude-code');
    if (节) return 节.会话;
    const 夹 = 预览路径拼写(根), win = /^(?:[A-Za-z]:|\/\/)/.test(夹);
    const 同目录 = 行 => win ? 预览路径拼写(行?.cwd).toLowerCase() === 夹.toLowerCase() : 预览路径拼写(行?.cwd) === 夹;
    const 时间 = 行 => new Date(行?.lastActive || 行?.updatedAt || 行?.createdAt || 0).getTime() || 0;
    const [首选] = Object.entries(会话们 || {}).sort(([, a], [, b]) => 同目录(b) - 同目录(a) || 时间(b) - 时间(a));
    if (!首选) throw new Error(译('DeepSeek Harness 里还没有任何对话，打不开文件'));
    return 首选[0];
}
function 对话材料文件地址(session, path) {
    const segment = value => encodeURIComponent(value).replace(/%3A/gi, ':');
    return 'dsh-resource://file/session/' + segment(session) + '/' + path.replace(/\\/g, '/').replace(/^(?:\.\/)+/, '').split('/').map(segment).join('/');
}
async function 有这个文件(绝对路径) {
    try {
        const url = new URL("api/file?path=" + encodeURIComponent(绝对路径), location.href).href;
        let r = await fetch(url, { method: "HEAD", credentials: "same-origin" });
        if (r.status === 405) r = await fetch(url, { credentials: "same-origin", headers: { Range: "bytes=0-0" } });
        return r.ok;
    } catch { return false; }
}
/** 是文件夹或音视频就交给系统打开，打开了回 true；别的或出错回 false（照原样进预览）。 */
async function 系统打开文件夹(位, 发 = globalThis.fetch) {
    try {
        const 查 = await 发("/studio/api/artifact-entry?session=" + encodeURIComponent(位.session) + "&path=" + encodeURIComponent(位.path), { credentials: "same-origin" });
        const 项 = 查.ok ? (await 查.json())?.item : null;
        if (!(项?.directory === true || (项?.opening === "system" && ["audio", "video"].includes(项.kind)))) return false;
        const r = await 发("/studio/api/artifact-open", {
            method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
            body: JSON.stringify(位),
        });
        return r.ok && (await r.json())?.ok === true;
    } catch { return false; }
}

async function 预览文件地址(session, path, cwd, { 文件来源, 远程 = false, 有 = 有这个文件 } = {}) {
    const 路 = String(path || '').replace(/\\/g, '/').replace(/^(?:\.\/)+/, '');
    if (!session || !路 || /[\0\r\n]/.test(路)) throw new Error(译('文件入口缺少项目或路径'));
    if (是预览绝对路径(路)) return 对话材料文件地址(session, 路);
    if (/^[A-Za-z]:/.test(路) || 路.split('/').includes('..')) throw new Error(译('文件入口缺少项目或路径'));
    // 旧会话可能已不在当前列表里。只按原会话查目录，不能借用正在查看的项目。
    if (!是预览绝对路径(cwd)) {
        const response = await fetch('/studio/api/history?' + new URLSearchParams({ session, 要: '目录' }), { credentials: 'same-origin' });
        const data = response.ok && await response.json();
        cwd = data?.sessions?.find(row => row.id === session)?.cwd;
        if (!是预览绝对路径(cwd)) throw new Error(译('文件入口缺少项目或路径'));
    }
    const 根 = 预览路径拼写(cwd) + '/';
    let 目标 = 根 + 路;
    // 指向执行主机的链接只交给该主机，不能在本机打开同名目录或查找记忆文件。
    if (远程) return 对话材料文件地址(session, 目标);
    if (文件来源 && await 系统打开文件夹({ session: 文件来源, path: 路 })) return null;
    if (!路.startsWith('.blueprint/') && !(await 有(目标))) {
        const 记忆 = 根 + '.blueprint/memory/' + 路;
        if (await 有(记忆)) 目标 = 记忆;
    }
    return 对话材料文件地址(session, 目标);
}
