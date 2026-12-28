import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const source = readFileSync(new URL('./文件预览.js', import.meta.url), 'utf8') + '\n' + readFileSync(new URL('./对话材料.js', import.meta.url), 'utf8');
const 界面语言 = readFileSync(new URL('../../../viewer/界面语言.js', import.meta.url), 'utf8').replace(/^export /gm, '');
function helpers(extra = {}) {
  const context = { react: { createContext: () => ({}) }, URL, URLSearchParams, encodeURIComponent, Set, Map,
    window: {}, location: { href: 'http://127.0.0.1:3090/' }, ...extra };
  vm.runInNewContext(界面语言 + '\n' + source + '\nthis.api={查询:文件查询,index:对话材料索引,group:过程材料,prose:正文材料,signature:材料变更签,read:读取对话材料,address:对话材料文件地址,preview:对话材料预览,open:打开对话材料};', context);
  return context.api;
}
const plain = value => JSON.parse(JSON.stringify(value));
const material = (path, refs) => ({ path, title: path, kind: 'image', available: true, history: refs });
const ref = (callId, seq = 1, extra = {}) => ({ session: 'current', callId, seq, source: '读取', ...extra });
const toolNode = root => ({ key: 'tool', kind: 'tool-call', data: { root } });
const snapshot = nodes => ({ nodes: { get: key => nodes.find(node => node.key === key), values: () => nodes } });

test('按真实 callId 匹配过程材料，含递归子调用，同一组同一路径只显示一次', () => {
  const h = helpers(), index = h.index([
    material('诊断.png', [ref('inner'), ref('outer', 2)]),
    material('网页记录', [ref('web')]),
    material('其他会话.png', [ref('inner', 3, { session: 'other' })]),
    material('上下文目录', [ref('outer', 4, { source: '上下文引用' })]),
  ], 'current');
  const root = { callId: 'outer', kind: 'tool-result', subCalls: [
    { callId: 'inner', kind: 'tool-result' }, { callId: 'inner', kind: 'tool-result' }, { callId: 'web', kind: 'tool-result' },
  ] };
  assert.deepEqual(plain(h.group(index, snapshot([toolNode(root)]), [{ key: 'tool' }])).map(entry => entry.item.path), ['诊断.png', '网页记录']);
});

test('运行中和失败的调用不能冒充成功取得材料，旧的其他步骤不挂到当前组', () => {
  const h = helpers(), index = h.index([material('诊断.png', [ref('call')])], 'current');
  for (const root of [{ callId: 'call' }, { callId: 'call', kind: 'tool-result', isError: true }, { callId: 'different', kind: 'tool-result' }])
    assert.deepEqual(plain(h.group(index, snapshot([toolNode(root)]), [{ key: 'tool' }])), []);
});

test('对话只画交付、写出、点名和亲眼看的画面声音；列目录、读文字、网页记录留在文件廊', () => {
  const h = helpers(), at = (path, kind, source) => ({ ...material(path, [ref('step', 1, { source })]), kind });
  const index = h.index([
    at('截图.png', 'image', '读取'), at('试听.wav', 'audio', '读取'), at('说明.md', 'document', '读取'),
    at('列出来的.png', 'image', '输出引用'), at('改了的.gd', 'document', '写入'), at('交付.mp4', 'video', '交付入口'),
    at('https://example.com/a', 'web', '读取网页'), at('https://example.com/b', 'web', '检索候选'),
  ], 'current');
  const root = { callId: 'step', kind: 'tool-result' };
  assert.deepEqual(plain(h.group(index, snapshot([toolNode(root)]), [{ key: 'tool' }])).map(entry => entry.item.path),
    ['截图.png', '试听.wav', '改了的.gd', '交付.mp4']);
});

test('正文与人类输入用持久 seq，思考和响应分段不重复画卡；上下文引用不穿透', () => {
  const h = helpers(), index = h.index([
    material('正文文件', [ref(null, 48, { source: '引用' })]),
    material('人类输入', [ref(null, 16, { source: '输入材料' })]),
    material('上下文路径', [ref(null, 48, { source: '上下文引用' })]),
  ], 'current');
  const node = { kind: 'assistant-step', data: { finalNode: { seq: 48 } } };
  assert.equal(h.prose(index, node, 'response').length, 1);
  assert.equal(h.prose(index, node, 'process').length, 0);
  assert.equal(h.prose(index, { ...node, data: {} }).length, 0);
  assert.equal(h.prose(index, { kind: 'user', data: { seq: 16 } }).length, 1);
});

test('分页读取超过一百项，重复路径合并来源，使用原只读接口和中断信号', async () => {
  const h = helpers(), signal = new AbortController().signal, requests = [];
  const pages = [
    { ok: true, items: [material('重复.png', [ref('first')]), material('第一页.png', [ref('page-one')])], offset: 0, limit: 100, more: true },
    { ok: true, items: [material('重复.png', [ref('second')]), material('第二页.png', [ref('page-two')])], offset: 100, limit: 100, more: false },
  ];
  const result = await h.read('current', { signal, fetcher: async (url, options) => {
    const parsed = new URL(url, 'http://local'); requests.push(parsed.searchParams.get('offset'));
    assert.equal(parsed.pathname, '/studio/api/materials'); assert.equal(parsed.searchParams.get('view'), 'used');
    assert.equal(parsed.searchParams.get('scope'), 'self'); assert.equal(parsed.searchParams.get('session'), 'current');
    assert.equal(options.signal, signal); assert.equal(options.credentials, 'same-origin');
    return { ok: true, json: async () => pages.shift() };
  } });
  assert.deepEqual(requests, ['0', '100']); assert.equal(result.items.length, 3);
  assert.equal(result.items[0].history.length, 2);
});

test('接口失败、不前进的分页和撤销都明确结束，不把空数据当成功', async () => {
  const h = helpers();
  await assert.rejects(h.read('current', { fetcher: async () => ({ ok: false, status: 503 }) }), /HTTP 503/);
  await assert.rejects(h.read('current', { fetcher: async () => ({ ok: true, json: async () => ({ ok: true, items: [], more: true, offset: 0, limit: 0 }) }) }), /分页/);
  const abort = Object.assign(new Error('cancelled'), { name: 'AbortError' });
  await assert.rejects(h.read('current', { fetcher: async () => { throw abort; } }), error => error === abort);
});

test('刷新签只跟来源落盘和历史窗口变化，不跟每片思考文字变化', () => {
  // 原生存储里节点一变就换新对象（chat-snapshot-builder 按对象认改动），这里照样每次给新节点。
  const h = helpers(), root = { callId: 'call' };
  const before = h.signature(snapshot([toolNode(root)]));
  assert.equal(h.signature(snapshot([toolNode({ ...root, detail: '更多流式文字' })])), before);
  assert.notEqual(h.signature(snapshot([toolNode({ ...root, kind: 'tool-result' })])), before);
  const settled = h.signature(snapshot([toolNode({ ...root, kind: 'tool-result' })]));
  assert.notEqual(h.signature(snapshot([toolNode({ ...root, kind: 'tool-result', isError: true })])), settled);
});

test('刷新签按节点对象记住各自的数，同一个节点对象不再重算', () => {
  const h = helpers();
  let reads = 0;
  const root = { callId: 'call', get kind() { reads++; return 'tool-result'; } }, node = toolNode(root);
  const first = h.signature(snapshot([node])), counted = reads;
  assert.equal(h.signature(snapshot([node])), first);
  assert.equal(reads, counted);
});

test('打开图片沿当前记录会话，网页走原浏览器入口，危险协议不能打开', async () => {
  const resources = [], browsers = [], h = helpers();
  const sessions = { list: { getSnapshot: () => ({ byId: { 'session-原始': { cwd: '/work' } } }) } };
  const dock = { openResource: value => resources.push(value), openTab: (kind, args) => browsers.push({ kind, args }) };
  const ctx = { get: key => key === 'sessions' ? sessions : dock };
  await h.open(ctx, { available: true, session: 'session-原始', path: '作品空间/诊断 图.png', kind: 'image' });
  assert.equal(resources[0], 'dsh-resource://file/session/session-%E5%8E%9F%E5%A7%8B//work/%E4%BD%9C%E5%93%81%E7%A9%BA%E9%97%B4/%E8%AF%8A%E6%96%AD%20%E5%9B%BE.png');
  await h.open(ctx, { available: true, url: 'https://docs.phaser.io/', kind: 'web' });
  assert.equal(browsers[0].kind, 'browser'); assert.equal(browsers[0].args.params.url, 'https://docs.phaser.io/');
  await assert.rejects(h.open(ctx, { available: true, url: 'javascript:alert(1)', kind: 'web' }), /网页地址/);
});

test('Windows 的会话文件地址与网页预览都按目录分段编码', () => {
  const paths = [], web = helpers(), desktop = helpers({ window: { blueprintDesktop: { previewURL: (...args) => { paths.push(args); return 'http://localhost:3090/signed'; } } } });
  const path = '素材\\Web #1\\index.html';
  assert.equal(web.address('s', 'D:\\' + path), 'dsh-resource://file/session/s/D:/%E7%B4%A0%E6%9D%90/Web%20%231/index.html');
  assert.equal(web.address('s', '\\\\host\\share\\readme.md'), 'dsh-resource://file/session/s///host/share/readme.md');
  assert.equal(web.address('s', '.\\readme.md'), 'dsh-resource://file/session/s/readme.md');
  assert.equal(web.preview('s', path), 'http://localhost:3090/studio/preview/s/%E7%B4%A0%E6%9D%90/Web%20%231/index.html');
  assert.equal(desktop.preview('s', path), 'http://localhost:3090/signed');
  assert.deepEqual(paths, [['s', '素材/Web #1/index.html']]);
});

test('每个文件要么在 Blueprint 里看、要么交给电脑上的应用：音视频交系统播放器，dsh 桌面版里网页文件交系统浏览器，预览栏没加载也交系统（11-22）', async () => {
  const posts = [];
  const fetch = async (url, init) => { posts.push([url, JSON.parse(init.body)]); return { ok: true, json: async () => ({ ok: true, revealed: posts.length === 99 }) }; };
  const browsers = [], resources = [];
  const ctx = { get: () => ({ openTab: (_kind, options) => browsers.push(options.params.url), openResource: value => resources.push(value) }) };
  const desktop = helpers({ fetch, location: new URL('dsh-app://app/') });
  for (const item of [{ kind: 'video', path: 'shots/d2/run.mp4', opening: 'system' }, { kind: 'video', path: 'a.mp4', opening: 'preview' },
    { kind: 'audio', path: 'b.wav' }, { kind: 'web', path: '灰盒/index.html', opening: 'browser' }])
    await desktop.open(ctx, { available: true, session: 's', ...item });
  assert.deepEqual(posts.map(([url, body]) => [url, body.path]), [['/studio/api/artifact-open', 'shots/d2/run.mp4'], ['/studio/api/artifact-open', 'a.mp4'],
    ['/studio/api/artifact-open', 'b.wav'], ['/studio/api/artifact-open', '灰盒/index.html']]);
  assert.deepEqual(browsers, []); assert.deepEqual(resources, []);
  const web = helpers({ fetch, location: new URL('http://127.0.0.1:3090/') });
  await web.open(ctx, { available: true, session: 's', kind: 'web', path: '灰盒/index.html', opening: 'browser' });
  assert.equal(new URL(browsers[0]).pathname, '/studio/preview/s/%E7%81%B0%E7%9B%92/index.html', '网页能开预览地址时仍在侧栏浏览器里看');
  await desktop.open({ get: () => undefined }, { available: true, session: 's', kind: 'image', path: 'a.png' });
  assert.equal(posts.at(-1)[1].path, 'a.png', '预览栏没加载好也交给系统');
  await assert.rejects(desktop.open(ctx, { available: true, url: 'javascript:alert(1)', kind: 'web' }), /网页地址/, '外部危险地址仍拒绝');
  const 选中 = helpers({ fetch: async () => ({ ok: true, json: async () => ({ ok: true, revealed: true }) }), location: new URL('dsh-app://app/') });
  assert.deepEqual({ ...await 选中.open(ctx, { available: true, session: 's', kind: 'file', path: 'x.glb', opening: 'system' }) }, { revealed: true }, '没有应用能开时告诉卡片已在文件夹里选中');
});

test('写过又删掉的文件：dsh 回 404 才算删了，查不了的当在；同一路径只问一次；项目根下没有、记忆夹里有的算在', async () => {
  const h = helpers(), 问过 = []
  const 有 = new Set(['/p/项目/在.md', '/p/项目/.blueprint/memory/notes/记.md'])
  const 坏 = new Set(['/p/项目/坏.md'])
  const 发 = async (url, init) => {
    const path = new URL(url).searchParams.get('path'); 问过.push([path, init.method])
    if (坏.has(path)) throw new Error('网断了')
    return { status: 有.has(path) ? 200 : 404, ok: 有.has(path) }
  }
  const 查 = h.查询('/p/项目/', 发)
  assert.equal(await 查('在.md'), true)
  assert.equal(await 查('./在.md'), true)
  assert.equal(await 查('.blueprint/节点/N3-城市地图.md'), false)
  assert.equal(await 查('notes/记.md'), true, '点开会去记忆夹那一份')
  assert.equal(await 查('坏.md'), null, '查不了的不说删了')
  assert.equal(await 查('/别处/x.md'), false, '绝对路径照原样问')
  assert.equal(await 查('../外面.md'), null)
  assert.equal(问过.filter(([path]) => path === '/p/项目/在.md').length, 1, '同一路径只问一次')
  assert.ok(问过.every(([, method]) => method === 'HEAD'))
})

test('Windows 文件查询认识相对反斜杠和 UNC 绝对路径，也能查记忆夹', async () => {
  const h = helpers(), requests = [];
  const 查 = h.查询('D:\\Work\\蓝图\\', async url => {
    const path = new URL(url).searchParams.get('path');
    requests.push(path);
    const ok = ['D:/Work/蓝图/.blueprint/memory/notes/稿.md', '//host/share/截图.png'].includes(path);
    return { ok, status: ok ? 200 : 404 };
  });
  assert.equal(await 查('.\\notes\\稿.md'), true);
  assert.equal(await 查('\\\\host\\share\\截图.png'), true);
  assert.equal(await 查('..\\外部.png'), null);
  assert.deepEqual(requests, ['D:/Work/蓝图/notes/稿.md', 'D:/Work/蓝图/.blueprint/memory/notes/稿.md', '//host/share/截图.png']);
});

test('外部节点对话里的卡（项目文件夹当 session、给了进文件页的回调）：「启动」的交系统打开，不进文件页；普通文件进文件页（11-26）', async () => {
  const posts = [], 预览们 = [], resources = []
  const fetch = async (url, init) => { posts.push([url, JSON.parse(init.body)]); return { ok: true, json: async () => ({ ok: true }) } }
  const ctx = { get: () => ({ openTab: () => {}, openResource: value => resources.push(value) }) }
  const h = helpers({ fetch })
  const 根 = '/p/新项目 26', 预览 = item => { 预览们.push(item.path) }
  await h.open(ctx, { available: true, session: 根, kind: 'playable', path: '打开雨夜光影样街.command' }, 预览)
  await h.open(ctx, { available: true, session: 根, kind: 'file', path: 'x.glb', opening: 'reveal' }, 预览)
  await h.open(ctx, { available: true, session: 根, kind: 'document', path: '设计/03.md' }, 预览)
  assert.deepEqual(posts.map(([url, body]) => [url, body.session, body.path]), [['/studio/api/artifact-open', 根, '打开雨夜光影样街.command'], ['/studio/api/artifact-reveal', 根, 'x.glb']])
  assert.deepEqual(预览们, ['设计/03.md'])
  assert.deepEqual(resources, [], '不拼 dsh 会话地址')
})
