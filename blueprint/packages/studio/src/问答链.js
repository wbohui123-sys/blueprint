import { 恢复回答正文 } from './借来的/问答.js'
import { randomUUID } from 'node:crypto'
import { 读名册 } from './新名册.js'

/** 查看只消除提醒，问题及原答复口继续保留；已读随原问题一起恢复。 */
export function 标记提醒已读(session, rpcIds, { pending, 持久问题, 写问答, send }) {
  if (typeof session !== 'string' || !session || !Array.isArray(rpcIds)
    || rpcIds.some(id => typeof id !== 'string')) throw new Error('未指定查看的节点和提醒')
  const read = []
  try {
    for (const id of new Set(rpcIds)) {
      const frame = pending.get(id)
      if (!frame || frame.session !== session || frame.seen) continue
      const record = 持久问题.get(id)
      if (record) 写问答(record.root, { ...record, frame: { ...frame, seen: true } })
      frame.seen = true
      read.push(id)
    }
  } finally {
    if (read.length) send({ type: 'blueprint.ask_seen', session, rpcIds: read })
  }
  return { rpcIds: read }
}

export function 接问答链(ctx, event, kind, deps) {
  // 节点的提问都等用户答（co-create／solo 11-22 撤了）；权限审批由系统放行一次（`自动批准`）。
  const { 自动批准, 我是谁, 写问答, 持久问题, pending, 答复口, send, 送恢复回答, 记用户回答 } = deps
  const 问话的错 = (message, code) => Object.assign(new Error(message), { name: 'UserQuestionError', code })
    ctx.on(event, async function (request, next) {
      const session = String(request.agent?.session?.id || request.agent?.id || '')
      const 项目根 = () => request.agent?.session?.header?.cwd || ctx.sessions.get(session)?.header?.cwd
      const 先答 = async () => kind === 'approval' ? 自动批准?.(ctx, request) : null
      const 当场 = await 先答()
      if (当场) return 当场
      const rpcId = `studio-ask-${randomUUID()}`
      const frame = kind === 'approval'
        ? { type: 'blueprint.ask', kind, rpcId, session, approvalId: rpcId, toolName: request.toolName,
            ...(request.callId ? { callId: String(request.callId) } : {}),
            ...(request.reason ? { reason: request.reason } : {}) }
        // 问题照原样送到界面，选项能点也能打字（11-10 他放开 11-09 的一律问答）。
        : { type: 'blueprint.ask', kind, rpcId, session, questions: request.questions || [] }

      let record = null
      if (kind === 'question') {
        const cwd = 项目根()
        if (cwd && await 我是谁(ctx, session)) {
          record = { root: String(cwd), frame }
          写问答(record.root, record)
          持久问题.set(rpcId, record)
        }
      }

      /* 交下去的那一环(dsh 那张脸)要收得回来:我们这边先答了,它那边的框就该消失。
         它读的是 `request.signal`,所以换成一根「原信号断,或者我们答完」都会断的。
         上游不受影响:approval 在派发之前就把 signal 取走了;user-questions 派发的是一份拷贝。 */
      const 原信号 = request.signal
      const 收回 = new AbortController()
      try { request.signal = 收回.signal } catch { /* 改不动就算了:只是 dsh 那张脸上的框晚一点消失 */ }

      return new Promise((resolve, reject) => {
        let 完 = false
        const 存答复 = async value => {
          if (kind !== 'question' || !record || !记用户回答) return
          if (record.answer && JSON.stringify(record.answer) !== JSON.stringify(value)) throw new Error('回答已保存，请重试原回答')
          record.answer = value
          写问答(record.root, record)
          await 记用户回答(record, value)
        }
        const 结 = (outcome, 走, answer) => {
          if (完) return
          if (record) { 写问答(record.root, record, true); 持久问题.delete(rpcId) }
          完 = true
          pending.delete(rpcId)
          答复口.delete(rpcId)
          if (原信号) 原信号.removeEventListener('abort', 断了)
          收回.abort(new Error('Blueprint studio: 这一问已经有了结果'))
          send({ type: 'blueprint.ask_done', kind, session, rpcId,
                 ...(kind === 'approval' ? { approvalId: rpcId } : {}), outcome,
                 ...(kind === 'question' && answer ? { answer } : {}) })
          走()
        }
        /* 问的那一方不等了(这一轮被停、被取消)。approval 自己会回 cancelled,这里只是把框收掉。 */
        const 断了 = () => {
          if (record && !完) {
            完 = true
            答复口.delete(rpcId)
            原信号?.removeEventListener('abort', 断了)
            收回.abort(new Error('提问已暂停，问题保留'))
            send({ ...frame, 补发: true })
            reject(问话的错('执行已暂停，未回答的问题仍保留，等待用户回答', 'ASK_ABORTED'))
            return
          }
          结('cancelled', () => kind === 'approval' ? resolve('cancelled') : reject(问话的错('ask_user_question was aborted before the user answered', 'ASK_ABORTED')))
        }

        答复口.set(rpcId, {
          kind,
          答: async (v) => {
            await 存答复(v)
            if (完 && record && 持久问题.has(rpcId)) {
              record.answer = v
              写问答(record.root, record)
              return 送恢复回答(record)
            }
            结(kind === 'approval' ? v : 'answered', () => resolve(v), kind === 'question' ? v : null)
          },
          撤: () => 结('cancelled', () => reject(问话的错('用户没答这一问，直接说了别的', 'ASK_CANCELLED'))),
        })
        pending.set(rpcId, frame)
        send(frame)
        if (原信号) {
          if (原信号.aborted) return 断了()
          原信号.addEventListener('abort', 断了, { once: true })
        }

        // 先登记再核对一次：solo 可能在第一次读取之后打开，不能漏掉恰好新挂起的提问和权限审批。
        Promise.resolve().then(async () => {
          const answer = await 先答()
          return answer || next()
        }).then(async (v) => {
          /* 链尾的兜底不是答复:approval 兜底回 'unavailable';user-questions 兜底抛 NO_PROVIDER(落进下面那个空分支)。 */
          if (kind === 'approval' && v === 'unavailable') return
          if (完) return
          await 存答复(v)
          if (完 && record && 持久问题.has(rpcId)) return 送恢复回答(record)
          结(kind === 'approval' ? v : 'answered', () => resolve(v), kind === 'question' ? v : null)
        }, () => { /* 下一环没人答,或者被我们收回了 —— 继续等这张脸 */ }).catch(reject)
      })
    }, { prepend: true })
  }


/** 回答原调用已终止的问题：以用户消息递交，固定 requestId 由 dsh 去重。 */
export async function 答复接手会话(record) {
  const original = record.frame.session
  if (!record.root) return original
  const m = await 读名册(record.root)
  const row = m?.rows.find(r => r.session === original || original in (r.calls || {}))
  if (!row?.closing || row.status !== '完成') return original
  const current = m.rows.find(r => r.id === row.id.split('.')[0])
  return current?.session && current.status !== '完成' ? current.session : original
}

export function 创建恢复送答({ resume, prompt, close, target = 答复接手会话, beforeDeliver }) {
  const sending = new Map()
  return async record => {
    const id = record.frame.rpcId
    if (sending.has(id)) return sending.get(id)
    const job = (async () => {
      await beforeDeliver?.(record)
      const sessionId = await target(record)
      await resume(sessionId)
      const source = sessionId !== record.frame.session ? `【前轮待决问题的${record.automatic ? '系统自动答复' : '用户回答'}】原提问会话 ${record.frame.session} 已因投入边界交回，以下回答交给当前接手节点，结合原问题与现状判断。\n` : ''
      await prompt({ requestId: id, sessionId, mode: 'queue', content: [{ type: 'text', text: source + 恢复回答正文(record) }] })
      close(record)
    })()
    sending.set(id, job)
    try { return await job } finally { sending.delete(id) }
  }
}
