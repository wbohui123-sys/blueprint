import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { 模板保存方向 } from './图纸读取.js';

const source = readFileSync(new URL('./蓝图切换.js', import.meta.url), 'utf8');
const component = source.slice(source.indexOf('function BlueprintTemplateSave('));

function editor({ name = '', suggestion = '', summary = '', notes = [], automatic = false, sync, save = async () => ({ ok: true }) } = {}) {
    const states = [], refs = [], home = [], saved = [], returnHomeRef = { current: null };
    const effects = [], timers = new Map(), listeners = new Map();
    const win = { addEventListener:(name,fn) => listeners.set(name,fn), removeEventListener:name => listeners.delete(name) };
    const doc = { ...win, querySelector:()=>null, hidden:false };
    let stateIndex, refIndex, effectIndex, revision = 0;
    const TemplateSave = runInNewContext(component + '\nBlueprintTemplateSave', {
        模板保存方向,
        window:win, document:doc, AbortController,
        setTimeout:(fn,ms) => { timers.set(fn,ms);return fn; }, clearTimeout:fn => timers.delete(fn),
        版本操作栏: 'release-bar', 资源命名框:'copy-dialog', 版本请求: sync, use界面语言() {}, 译: value => value,
        h: (type, props, ...children) => ({ type, props: props || {}, children: children.filter(Boolean) }),
        react: {
            useState(initial) {
                const index = stateIndex++;
                if (!(index in states)) states[index] = initial;
                return [states[index], value => { states[index] = value; }];
            },
            useRef: initial => refs[refIndex++] ||= { current: initial },
            useId: () => 'save-title', useLayoutEffect: effect => effect(),
            useEffect(effect,deps) {
                if (!automatic) return;
                const i = effectIndex++, old = effects[i];
                if (old && deps && deps.every((d,index) => d === old.deps[index])) return;
                old?.clear?.();
                effects[i] = { deps, clear:effect() };
            },
        },
        fetch: async (_url, options) => ({ json: async () => options.body ? save(JSON.parse(options.body),options) : {ok:true,value:[]} }),
    });
    function render() {
        stateIndex = refIndex = effectIndex = 0;
        return TemplateSave({
            project: { path: '/draft', 模板草稿: { 原名: name, 名字: suggestion, 一句: summary, 待验证: notes, 编辑号:automatic ? '编辑令牌' : '' } }, returnHomeRef,
            readRevision: () => revision, onHome: () => home.push(true), onSaved: (...args) => saved.push(args),
        });
    }
    const find = (node, predicate) => Array.isArray(node) ? node.map(child => find(child, predicate)).find(Boolean)
        : !node || typeof node !== 'object' ? null : predicate(node) ? node : node.children.map(child => find(child, predicate)).find(Boolean);
    const button = (node, text) => find(node, el => el.type === 'button' && el.children[0] === text);
    return { home, saved, returnHomeRef, render, find, button, edit: () => revision++, timers, listeners, doc };
}

test('图纸连续改动只写一次，快捷键、打开版本与切页均会提前刷写，未改动时不重复', async () => {
    const calls = [];
    const page = editor({name:'个人图纸',automatic:true,save:async (body,options) => {
        calls.push({...body,keepalive:options.keepalive});
        return {ok:true,value:{模板:{名:body.名}}};
    }});
    const wait = () => new Promise(resolve => setImmediate(resolve));
    const bar = () => page.find(page.render(),x => x.type === 'release-bar').props;
    assert.equal(bar().revision,0);
    for (let i=0;i<3;i++) { page.edit();page.render(); }
    assert.equal(page.timers.size,1);
    assert.equal(calls.length,0);
    for (const fn of page.timers.keys()) fn();
    await wait();
    assert.equal(calls.length,1);
    assert.equal(calls[0].自动,true);
    assert.equal(calls[0].编辑号,'编辑令牌');
    assert.equal(bar().revision,3);
    await bar().ensureSaved();
    assert.equal(calls.length,1);
    page.edit();
    await bar().ensureSaved();
    assert.equal(calls.length,2);
    for (const key of ['metaKey','ctrlKey']) {
        page.edit();page.render();
        let handled = false;
        page.listeners.get('keydown')({key:'s',[key]:true,preventDefault:()=>{handled=true;}});
        await wait();
        assert.ok(handled);
    }
    assert.equal(calls.length,4);
    page.edit();page.render();
    page.doc.hidden = true;
    page.listeners.get('visibilitychange')();
    page.listeners.get('pagehide')();
    await wait();
    assert.equal(calls.length,5);
    assert.equal(calls[4].keepalive,true);
    page.returnHomeRef.current();
    await wait();
    assert.equal(page.home.length,1);
    assert.equal(calls.length,5);
});

test('无名图纸离开时保留本机草稿，已命名图纸的无效草稿不能发布', async () => {
    const calls = [];
    const save = async body => { calls.push(body); return {ok:true,value:{仅草稿:true,提示:'图纸有断开的节点'}}; };
    const blank = editor({automatic:true,save});
    blank.render();blank.edit();blank.render();
    blank.returnHomeRef.current();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(blank.home.length,1);
    assert.equal(calls[0].名,'');
    const page = editor({name:'报告',automatic:true,save});
    page.render();page.edit();
    const bar = page.find(page.render(),x=>x.type==='release-bar');
    await assert.rejects(bar.props.ensureSaved(),/有断开的节点/);
    page.returnHomeRef.current();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(page.home.length,1);
    assert.equal(calls.length,2);
});

test('两个返回首页入口共用保存提示，取消保留草稿，不保存则返回', () => {
    const page = editor();
    page.button(page.render(), '返回主页').props.onClick();
    let dialog = page.find(page.render(), el => el.type === 'dialog');
    page.button(dialog, '取消').props.onClick();
    assert.equal(page.home.length, 0);
    page.render();
    page.returnHomeRef.current();
    dialog = page.find(page.render(), el => el.type === 'dialog');
    page.button(dialog, '不保存').props.onClick();
    assert.equal(page.home.length, 1);
});

test('改过模板后选择保存，存成才回首页', async () => {
    let attempts = 0;
    const page = editor({ name: '原模板', save: async body => {
        assert.equal(body.动作, '存图成模板');
        assert.equal(body.名, '原模板');
        return ++attempts === 1 ? { ok: false, message: '暂时存不了' } : { ok: true };
    } });
    page.render();
    page.edit();
    page.returnHomeRef.current();
    const dialog = page.find(page.render(), el => el.type === 'dialog');
    page.button(dialog, '保存').props.onClick();
    const submit = () => page.find(page.render(), el => el.type === 'form').props.onSubmit({ preventDefault() {} });
    submit();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(page.home.length, 0);
    assert.equal(page.find(page.render(), el => el.props.role === 'alert').children[0], '暂时存不了');
    submit();
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(page.saved, [['原模板', '']]);
    assert.equal(page.home.length, 1);
});

test('现有模板没有改动，可以直接返回首页', () => {
    const page = editor({ name: '原模板' });
    page.render();
    page.returnHomeRef.current();
    assert.equal(page.home.length, 1);
});

test('提炼草稿可查看待验证事项，建议名字用于新建而不覆盖同名模板', async () => {
    const page = editor({ suggestion: '网站交付', summary: '适用于新站上线', notes: ['核对上线权限'], save: async body => {
        assert.equal(body.原名, '');
        assert.equal(body.名, '网站交付');
        assert.equal(body.一句, '适用于新站上线');
        return { ok: true };
    } });
    const disclosure = page.find(page.render(), el => el.type === 'details');
    assert.equal(page.find(disclosure, el => el.type === 'li').children[0], '核对上线权限');
    page.button(page.render(), '保存模板').props.onClick();
    const form = page.find(page.render(), el => el.type === 'form');
    assert.ok(page.find(form, el => el.type === 'details'));
    await form.props.onSubmit({ preventDefault() {} });
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(page.saved, [['网站交付', '适用于新站上线']]);
});

test('已保存图纸在原工具栏提供下载权限，草稿改动后禁止发布', () => {
    const page = editor({ name: '个人模板' });
    const bar = page.find(page.render(), el => el.type === 'release-bar');
    assert.equal(bar.props.name, '个人模板');
    assert.equal(bar.props.kind, 'blueprint');
    assert.equal(bar.props.dirty(), false);
    page.edit();
    assert.equal(bar.props.dirty(), true);
    const blank = editor();
    assert.ok(!blank.find(blank.render(), el => el.type === 'release-bar'));
});

test('后台返回纯文本或 HTML 时保留友好提示，无 JSON 解析错误泄漏', async () => {
    const code = readFileSync(new URL('../../../viewer/资源操作.js', import.meta.url), 'utf8');
    for (const [status, body, expected] of [
        [404, 'studio: /api/store/manage 不是数据接口', /重启 Blueprint/],
        [502, '<html>Bad Gateway</html>', /Printhub 管理暂不可用/],
        [400, '{"ok":false,"message":"请先保存修改"}', /请先保存修改/],
    ]) {
        const request = runInNewContext(code + '\n版本请求', {
            译: key => key, fetch: async () => new Response(body, { status }),
        });
        await assert.rejects(request('node', '示例', 'local'), expected);
    }
});

test('保存模板只写本机，已上架及待审模板也需要单独发布', async () => {
    for (const 发布状态 of ['', '公开', '待审核']) {
        const calls = [];
        const page = editor({ name:'我的图纸', save:async () => ({ ok:true, value:{ 模板:{ 发布状态 } } }),
            sync:async (...args) => { calls.push(args); throw new Error('离线'); } });
        page.button(page.render(), '保存模板').props.onClick();
        const form = page.find(page.render(), el => el.type === 'form');
        form.props.onSubmit({ preventDefault() {} });
        await new Promise(resolve => setImmediate(resolve));
        assert.deepEqual(page.saved, [['我的图纸', '']]);
        assert.deepEqual(calls, []);
        assert.match(page.find(page.render(), el => el.props.role === 'status').children[0], /存好了/);
    }
});

test('另存为副本紧邻保存按钮，取消和重名时保留原稿，成功后继续保存到副本', async () => {
    const calls = [];
    const page = editor({name:'短片',summary:'分镜',save: async body => {
        calls.push(body);
        if (body.名 === '重名') return {ok:false,message:'名称已被使用'};
        return {ok:true,value:{模板:{名:body.名}}};
    }});
    const actions = page.render().children.filter(x => x.type === 'button');
    assert.deepEqual(Array.from(actions.slice(-2), x => x.children[0]), ['另存为副本','保存模板']);
    page.edit();
    const 命名 = () => {
        page.button(page.render(),'另存为副本').props.onClick();
        return page.find(page.render(), x => x.type === 'copy-dialog').props;
    };
    命名().关闭();
    assert.equal(calls.length,0);
    const dialog = 命名();
    assert.equal(dialog.原名,'短片');
    await assert.rejects(dialog.另存('重名'),/名称已被使用/);
    assert.equal(page.saved.length,0);
    const result = await dialog.另存('新片');
    dialog.关闭();
    dialog.完成(result.name);
    assert.deepEqual(calls[1],{项目:'/draft',动作:'另存模板副本',名:'新片',一句:'分镜',副本来源:'短片'});
    assert.deepEqual(page.saved,[['新片','分镜']]);
    const bar = page.find(page.render(), x => x.type === 'release-bar');
    assert.equal(bar.props.name,'新片');
    assert.equal(bar.props.dirty(),false);
    page.edit();
    page.button(page.render(),'保存模板').props.onClick();
    page.find(page.render(), x => x.type === 'form').props.onSubmit({preventDefault(){}});
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(calls[2].原名,'新片');
    assert.equal(calls[2].名,'新片');
});

test('从项目下拉离开模板，取消后留在原处，确认后执行指定去向', () => {
    const page = editor();
    const 去向 = [];
    page.render();
    page.returnHomeRef.current(() => 去向.push('A'));
    page.button(page.render(), '取消').props.onClick();
    assert.deepEqual(去向, []);
    page.render();
    page.returnHomeRef.current(() => 去向.push('B'));
    page.button(page.render(), '不保存').props.onClick();
    assert.deepEqual(去向, ['B']);
    assert.equal(page.home.length, 0);
});
