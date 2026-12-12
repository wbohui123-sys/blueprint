// router 的连线和入口上的数字（11-05）。
import test from 'node:test'
import assert from 'node:assert/strict'
import { router去向, router线路 } from './router连线.js'

const 节点 = (id, name = '') => ({ id, name, kind: 'dock' })

test('router去向：数字是在等你回答的问题；连线连到问你的节点和手上有你交代的事的节点，一个节点一条，问你的标出来', () => {
  const 去 = router去向({
    asks: [{ id: 'Q1', node: 节点('1.2', '特效') }],
    reviews: [{ id: 'Q2', node: 节点('1.3', '界面') }],
    todo: [{ id: 'L1', node: 节点('1.2', '特效') }, { id: 'L3', node: 节点('0', '星陨') }],
    doing: [{ id: 'L1', node: 节点('1', '总控') }],
    done: [{ id: 'L2', node: 节点('1.1', '角色') }],
  })
  assert.equal(去.asks, 1)
  assert.equal(去.reviews, 1, '待看单列计数，未停下的审核不画待答线')
  assert.equal(去.件, 3)
  assert.deepEqual([去.待办, 去.在做, 去.达成], [2, 1, 1], '命令栏下面那行数字')
  assert.deepEqual(去.去向, [{ id: '1.2', ask: true, 件: 1 }, { id: '0', ask: false, 件: 1 }, { id: '1', ask: false, 件: 1 }], '做完的不连')
  assert.deepEqual(router去向(null), { asks: 0, reviews: 0, 件: 0, 待办: 0, 在做: 0, 达成: 0, 去向: [] })
})

test('router线路：从入口右边出去、弯到节点左边；离得近也留出 48 的弯', () => {
  assert.equal(router线路({ x: 100, y: 40 }, { x: 500, y: 300 }), 'M100 40C300 40,300 300,500 300')
  assert.equal(router线路({ x: 100, y: 40 }, { x: 120, y: 60 }), 'M100 40C148 40,72 60,120 60')
})
