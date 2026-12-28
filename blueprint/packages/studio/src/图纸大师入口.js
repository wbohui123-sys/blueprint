import { realpathSync } from 'node:fs'
import { 开信息库, 节点们, 节点Of, 开节点, 事务 } from '../../defaults/src/内核/index.js'
import { 设独立摆放 } from '../../defaults/src/内核/节点.js'
import { 图纸大师名 } from '../../host/src/大师.js'
import { 开始 } from '../../host/src/启停.js'
import { 是图纸大师, 读提炼图纸 } from '../../host/src/图纸大师工具.js'
import { validateConnectionRequest } from './连接.js'

export function 图纸大师HTTP(json, { 认项目, 读请求, 在跑, 打开草稿, 通知项目, 启动 = 开始 }) {
  const 开始中 = new Map()
  const 图纸大师们 = 库 => 节点们(库).filter(是图纸大师)

  function 提炼(根, 库) {
    const 正开始 = 开始中.get(根)
    if (正开始) return 正开始
    const 开工 = async () => {
      const 编号 = 事务(库, () => {
        const 现有 = 图纸大师们(库)
        const 使用 = 现有.find(节 => 在跑(根, 节)) ?? 现有[0]
        if (使用) return 使用.编号
        if (!节点们(库).length) throw new Error('当前项目还没有工作节点。打开有项目内容的图纸后再提炼。')
        const 号 = 开节点(库, { 类型: '专家', 专家: 图纸大师名, 名字: 图纸大师名, 描述: '把当前项目提炼成可复用的图纸' })
        设独立摆放(库, 号, {})
        return 号
      })
      try {
        await 启动(根, 编号, { 开工信息: '请读取当前项目的最新证据，把已形成的协作经验提炼成一张新的可编辑图纸草稿。' })
        const 会话 = 节点Of(库, 编号)?.会话
        if (!会话) throw new Error('图纸大师的会话还没打开，请重试')
        return { 编号, 会话 }
      } finally { 通知项目?.(根) }
    }
    const 此次 = 开工().finally(() => { 开始中.delete(根) })
    开始中.set(根, 此次)
    return 此次
  }

  return async (req, res, url) => {
    try {
      validateConnectionRequest(req)
      if (req.method !== 'GET' && req.method !== 'POST') return json(res, 405, { ok: false, message: '不支持的图纸大师操作' })
      const 要 = req.method === 'GET' ? { 项目: url.searchParams.get('项目') } : await 读请求(req, res, 16 * 1024)
      if (要 === undefined) return
      if (!要 || typeof 要.项目 !== 'string' || !要.项目.trim()) throw new Error('请先打开要提炼的 Blueprint 项目')
      const 根 = realpathSync(await 认项目({ 项目: 要.项目 }))
      const 库 = 开信息库(根)
      if (!库) throw new Error('找不到要提炼的项目')
      if (req.method === 'GET') {
        const 们 = 图纸大师们(库), 跑着 = 们.find(节 => 在跑(根, 节))
        const 节 = 跑着 ?? 们[0], 草稿 = 读提炼图纸(库)
        return json(res, 200, { ok: true, value: { 编号: 节?.编号, 会话: 节?.会话, 运行中: !!跑着 || 开始中.has(根),
          草稿: 草稿 ? { id: 草稿.id, 名字: 草稿.名字, 一句: 草稿.一句, 待验证: 草稿.待验证 } : null } })
      }
      if (要.动作 === '打开草稿') {
        const 草稿 = typeof 要.草稿ID === 'string' ? 读提炼图纸(库, 要.草稿ID) : null
        if (!草稿) return json(res, 404, { ok: false, message: '找不到这张图纸草稿，请刷新当前项目' })
        return json(res, 200, { ok: true, value: await 打开草稿(草稿) })
      }
      if (要.动作 !== undefined && 要.动作 !== '提炼') return json(res, 400, { ok: false, message: '不认识的图纸大师操作' })
      return json(res, 200, { ok: true, value: await 提炼(根, 库) })
    } catch (error) { return json(res, 400, { ok: false, message: error.message || String(error) }) }
  }
}
