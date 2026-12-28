// 市场和作品卡共用一份快照。只在 Blueprint 可见且有订阅时读取，不保存消息历史。
export function 创建商店互动(窗口, 文档, 请求) {
  const 听众 = new Set(), 写入 = new Set()
  let 列表 = [], 读取中, 定时, 导航 = 0, 世代 = 0, 上次 = 0
  const 发布 = items => {
    if (JSON.stringify(items) === JSON.stringify(列表)) return
    列表 = items
    for (const fn of 听众) fn()
  }
  const 访问 = async body => {
    const 回 = await 请求('/studio/api/store/reviews', {
      method:'POST', credentials:'same-origin', cache:'no-store', signal:AbortSignal.timeout(15000),
      headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
    })
    if (!回.ok) return
    const data = await 回.json()
    return data?.ok ? data.value : null
  }
  const refresh = () => {
    if (!听众.size || 文档.hidden) return
    if (读取中) return 读取中
    const 当前 = 世代
    上次 = Date.now()
    const 任务 = 访问({action:'activity'}).then(data => {
      if (!Array.isArray(data?.items)) return false
      if (当前 === 世代) 发布(data.items)
      return true
    }).catch(() => false).finally(() => { if (读取中 === 任务) 读取中 = null })
    return 读取中 = 任务
  }
  const 唤醒 = () => {
    窗口.clearTimeout(定时)
    if (文档.hidden || !听众.size) return
    if (Date.now() - 上次 > 4000) refresh()
    定时 = 窗口.setTimeout(唤醒, 60000)
  }
  function subscribe(fn) {
    听众.add(fn)
    if (听众.size === 1) {
      窗口.addEventListener('focus', 唤醒)
      文档.addEventListener('visibilitychange', 唤醒)
      唤醒()
    }
    return () => {
      听众.delete(fn)
      if (!听众.size) {
        窗口.removeEventListener('focus', 唤醒)
        文档.removeEventListener('visibilitychange', 唤醒)
        窗口.clearTimeout(定时)
      }
    }
  }
  async function read({kind,id,through}) {
    if (文档.hidden) return
    const 标识 = [kind,id,through].join('/')
    if (写入.has(标识)) return
    写入.add(标识)
    try {
      const 结果 = await 访问({action:'seen',kind,id,through})
      if (结果?.ok) {
        // 让旧的在途列表失效。新到的互动序号更大，仍保留提示。
        世代++
        读取中 = null
        发布(列表.filter(x => x.kind !== kind || x.id !== id || x.through > through))
        await refresh()
      }
    } catch { /* 未确认送达时保留提示，下次真正看到内容时再确认。 */ }
    finally { 写入.delete(标识) }
  }
  function open(item,触发) {
    窗口.dispatchEvent(new 窗口.CustomEvent('blueprint-open-left-tab', { detail:{
      tab:item.kind === 'node' ? 'node-store' : '商店', 作品:item.id, 浏览:true, 触发,
      互动:{...item,导航:++导航}
    } }))
  }
  return {subscribe, getSnapshot:() => 列表, refresh, open, read}
}
