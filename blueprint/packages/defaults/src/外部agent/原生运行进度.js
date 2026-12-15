import { randomUUID } from 'node:crypto'

export const 建原生运行进度 = () => ({ 阶段: '连接', 正文: new Map(), 工具: new Map() })

export function 接正文分片(进度, 谁, id, 分片) {
  if (typeof id !== 'string' || !id || typeof 分片 !== 'string') return
  进度.阶段 = '输出'
  if (!分片) return
  const 条 = 进度.正文.get(id)
  进度.正文.set(id, 条 ? { ...条, 文: 条.文 + 分片 } : {
    谁, 类: '话', 文: 分片, 步骤ID: randomUUID(), at: new Date().toISOString(),
  })
}

export function 原生运行现场(进度) {
  const 工具名们 = [...进度.工具.values()]
  const 条们 = [...进度.正文.values()].map(条 => ({ ...条, 流式: true }))
  if (工具名们.length) 条们.push({ 类: '工具过程', 步骤ID: '原生正在运行的工具', 工具们: 工具名们.map(名 => ({ 名, 状态: '执行中' })) })
  return { 条们, 运行进度: { 阶段: 工具名们.length && 进度.阶段 !== '重试' ? '工具' : 进度.阶段, 工具名们 } }
}
