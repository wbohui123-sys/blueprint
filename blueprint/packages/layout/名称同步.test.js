import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('./框架.js', import.meta.url), 'utf8');
const 界面语言 = readFileSync(new URL('../../../viewer/界面语言.js', import.meta.url), 'utf8').replace(/^export /gm, '');
const start = source.indexOf('        function NodeNameplate('), end = source.indexOf('        // 节点信息＝', start);
function header(node) {
    const slots = [], refs = [];
    let state = 0, ref = 0;
    const scope = { h: (tag, props, ...children) => ({ tag, props, children }), useNodeOfSession: () => ({ node }),
        react: { useId: () => 'rename-error', useEffect() {},
            useRef: initial => refs[ref++] ||= { current: initial },
            useState(initial) { const i = state++; if (!(i in slots)) slots[i] = initial; return [slots[i], value => { slots[i] = value; }]; },
        } };
    vm.runInNewContext(界面语言 + '\n' + source.slice(start, end) + '\nthis.render = NodeNameplate; this.editor = NodeNameEditor;', scope);
    return {
        plate: (doc, options) => scope.render({ doc, sessionId: 'avatar', sessionTitle: '旧会话标题', tree: {}, ...options }),
        editor: props => { state = ref = 0; return scope.editor(props); },
    };
}
const nameplate = (doc, node) => header(node).plate(doc);
test('模型更新简介后，铭牌采用当前树的名称，打开时的占位标题不覆盖它', () => {
    const doc = { id: '5', nodeSession: 'avatar', title: '5 新分身' };
    const current = { id: '5', nodeSession: 'avatar', title: '5 存档与恢复', kind: 'run', mode: 'co-create', 外部: { 短名: 'codex' } };
    const plate = nameplate(doc, current);
    // 12-02 用户：「加一个 codex 或者 Claude code 的节点类型显示就行了」——外置节点编号和名字中间写是哪一家。
    assert.equal(plate.props['aria-label'], '当前节点：5 · 存档与恢复 · codex');
    assert.deepEqual(plate.children.filter(Boolean).map(child => child.children[0]), ['5', 'codex', '存档与恢复']);
    assert.equal(doc.title, '5 新分身');
});
test('不属于当前会话的旧树不能覆盖正在查看的节点标题', () => {
    const doc = { id: '5', nodeSession: 'avatar', title: '5 当前工作' };
    assert.equal(nameplate(doc, { id: '9', nodeSession: 'other', title: '9 另一工作' }).props['aria-label'], '当前节点：5 · 当前工作');
});

test('普通节点的铭牌不写类型', () => {
    const plate = nameplate({ id: '3', nodeSession: 'avatar', title: '3 地形' }, { id: '3', nodeSession: 'avatar', title: '3 地形' });
    assert.deepEqual(plate.children.filter(Boolean).map(child => child.children[0]), ['3', '地形']);
});

const doc = { root: '/项目/海岸', id: 'N48', title: 'N48 故事与人', nodeSession: 'avatar' };
const event = () => ({ preventDefault() {}, stopPropagation() {} });
const field = (form, tag) => form.children.find(child => child?.tag === tag);

test('节点铭牌铅笔打开就地编辑，保存只提交节点的新名字', async () => {
    const requests = [];
    let release;
    const reply = new Promise(resolve => { release = resolve; });
    const service = readFileSync(new URL('./项目服务.js', import.meta.url), 'utf8');
    const sandbox = { require: () => ({ createSnapshotStore: value => ({ getSnapshot: () => value }) }),
        createBlueprintSeatDrafts: () => ({}), createBlueprintAssistant: () => ({}), createBlueprintModelSettings: () => ({}), AbortController,
        fetch: async (url, options) => { requests.push({ url, method: options.method, body: JSON.parse(options.body) }); return reply; } };
    vm.runInNewContext(service + '\nthis.api = createBlueprintProjects({ inject() {}, effect() {} });', sandbox);
    const view = header(null), options = { rename: sandbox.api.renameBlueprintNode };
    const plate = view.plate(doc, options);
    assert.equal(plate.children[0].children[0], 'N48');
    const editor = () => view.editor(plate.children.at(-1).props);
    const pencil = editor();
    assert.equal(pencil.tag, 'button');
    assert.equal(field(pencil, 'b').children[0], '故事与人');
    assert.equal(pencil.props['aria-label'], '重命名节点');
    pencil.props.onClick();
    const input = field(editor(), 'input');
    assert.equal(input.props.value, '故事与人');
    assert.equal(input.props.autoFocus, true);
    input.props.onChange({ target: { value: '  故事梗概  ' } });
    const submit = editor().props.onSubmit, saved = submit(event());
    await submit(event());
    assert.equal(field(editor(), 'button').props.disabled, true);
    assert.deepEqual(requests, [{ url: '/studio/api/platform', method: 'POST', body: { 项目: doc.root, 动作: '改节点', 编号: 'N48', 名字: '故事梗概' } }]);
    release({ ok: true, json: async () => ({ ok: true }) }); await saved;
    assert.equal(editor().tag, 'button');
    assert.equal(field(editor(), 'b').children[0], '故事梗概');
    const updated = view.plate(doc, { ...options, tree: { project: doc.root, nodes: [{ 号: 'N48', 名字: '故事梗概' }] } });
    assert.equal(updated.props['aria-label'], '当前节点：N48 · 故事梗概');
    assert.equal(updated.children.at(-1).props.name, '故事梗概');
});

test('节点改名失败保留输入，Esc 可取消，留空时提示填写', async () => {
    const view = header(null), plate = view.plate(doc, { rename: async () => { throw new Error('写入失败'); } });
    const editor = () => view.editor(plate.children.at(-1).props);
    editor().props.onClick();
    field(editor(), 'input').props.onChange({ target: { value: '   ' } });
    await editor().props.onSubmit(event());
    assert.equal(field(editor(), 'p').children[0], '要写名字');
    field(editor(), 'input').props.onChange({ target: { value: '新名字' } });
    await editor().props.onSubmit(event());
    assert.equal(field(editor(), 'p').children[0], '写入失败');
    assert.equal(field(editor(), 'input').props.value, '新名字');
    editor().props.onKeyDown({ ...event(), key: 'Escape' });
    assert.equal(editor().tag, 'button');
    assert.equal(field(editor(), 'b').children[0], '故事与人');
});

test('没有原生会话的节点按项目和编号刷新名字，队员没有节点改名入口', () => {
    const view = header(null), rename = async () => {};
    const external = { ...doc, nodeSession: null, 外部: { 短名: 'Codex' } };
    const tree = { project: doc.root, nodes: [{ 号: 'N48', 名字: '已更新' }] };
    assert.equal(view.plate(external, { rename, tree }).children.at(-1).props.name, '已更新');
    assert.equal(view.plate(external, { rename, tree: { ...tree, project: '/另一个项目' } }).children.at(-1).props.name, '故事与人');
    assert.equal(view.plate({ ...external, 队员: true }, { rename, tree }).children.at(-1).tag, 'b');
});
