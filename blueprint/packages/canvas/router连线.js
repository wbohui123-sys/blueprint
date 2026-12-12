// 工作清单的计数与去向。图纸从 Blueprint 连到有用户事项或等待回答的其他节点。

/** 三栏数据 → 入口上的数字和要连的节点：问你的（ask）优先，其次是手上有用户交代的事没做完的。 */
export function router去向(value) {
  const 去向 = new Map()
  const 记 = (node, ask) => {
    if (!node?.id) return
    const 有 = 去向.get(String(node.id)) || { id: String(node.id), ask: false, 件: 0 }
    if (ask) 有.ask = true; else 有.件 += 1
    去向.set(有.id, 有)
  }
  for (const q of value?.asks || []) 记(q.node, true)
  for (const t of [...(value?.todo || []), ...(value?.doing || [])]) 记(t.node, false)
  const 待办 = (value?.todo || []).length, 在做 = (value?.doing || []).length, 达成 = (value?.done || []).length
  return { asks: (value?.asks || []).length, reviews: (value?.reviews || []).length, 件: 待办 + 在做, 待办, 在做, 达成, 去向: [...去向.values()] }
}

/** 一条线：从入口右边中点出发，横着出去再弯到节点铭牌左边；直角端点一个小方块。坐标都是相对画线那一层。 */
export function router线路(起, 终) {
  const dx = Math.max(48, Math.abs(终.x - 起.x) / 2)
  return `M${起.x} ${起.y}C${起.x + dx} ${起.y},${终.x - dx} ${终.y},${终.x} ${终.y}`
}
