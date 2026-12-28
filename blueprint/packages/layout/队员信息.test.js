// 队员（11-27）的节点信息页：内核的节点表里没有它，照图纸的树拼一份（名字、编号、状态、谁开的），不去后台读、不报错。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
const 界面语言 = readFileSync(new URL('../../../viewer/界面语言.js', import.meta.url), 'utf8').replace(/^export /gm, '')

test('队员的节点信息照图上拼：名字、编号、状态、谁开的；不读后台', () => {
  const 读过 = []
  const ctx = vm.createContext({
    h: (type, props, ...children) => ({ type, props, children }),
    react: { useRef: v => ({ current: v }), useState: v => [v, () => {}], useLayoutEffect: () => {}, useEffect: f => { f() }, useSyncExternalStore: (_s, g) => g() },
    use界面语言: () => {}, readStudio: async (...参) => { 读过.push(参); return { value: {} } }, 节点状态: () => 'run', 项目状态名: {},
    renderNodeMarkdown: () => {},
  })
  vm.runInContext(界面语言 + '\n' + readFileSync(new URL('./节点信息.js', import.meta.url), 'utf8') + '\nthis.Body = NodeDocumentBody; this.Info = BlueprintNodeInformation; this.Header = BlueprintNodeHeader;', ctx)
  const tree = { nodes: [{ node_id: 'N1', 号: 'N1', 名字: '带队' }, { node_id: 'N1.1', 号: 'N1.1', 名字: '写测试', 上一层: 'N1', 状态: '在做', 队员: true, 会话: 'c1' }] }
  const 页 = ctx.Body({ doc: { root: '/p', id: 'N1.1', session: 'c1', 队员: true }, tree, status: new Map() })
  assert.equal(读过.length, 0, '不去后台读节点信息')
  const 信息 = 页.children.flatMap(c => c?.children || []).find(c => c?.type === ctx.Info)
  assert.ok(信息, '直接画信息，不是「正在读取」')
  const { info } = 信息.props
  assert.deepEqual([info.id, info.name, info.队员, info.state, info.parent?.id], ['N1.1', '写测试', true, '在做', 'N1'])
  const 文 = JSON.stringify(ctx.Info({ info, tree, status: new Map() })) + JSON.stringify(ctx.Header({ info, tree, status: new Map() }))
  assert.match(文, /队员/); assert.match(文, /谁开的/); assert.match(文, /N1 · 带队/); assert.match(文, /写测试/)
})
