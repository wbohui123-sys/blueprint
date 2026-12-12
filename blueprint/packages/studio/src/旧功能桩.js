/**
 * 旧功能的桩（2026-11-09 搬回 Blueprint 前端）：新系统里没有这些功能，接口和界面留着（他「保留所有前端」），
 * 这里只回一个不让调用方崩的值。以后要哪个，再接新系统。
 * 出处：旧 node 的 回答、人工审核、条件等待、纸条等待、会话（续工）、重启、项目隔离；旧 context 的 公共前缀。
 * 协作方式（co-create／solo）11-22 撤了。
 */
const 没有 = 功能 => { throw new Error(`新系统里没有${功能}`) }

// 人工审核、自动批准（权限审批：新版默认全权限、不审批）、条件等待
export const 读人工审核 = async () => ({ enabled: true, mode: '', solo: false })
export const 自动批准 = async () => null
export const 复查项目等待 = async () => 0

// 纸条、续工、重启
export const 停下等回条 = async () => ({ stopped: false, waitingForNotes: [] })
export const 准备节点续工 = async (_ctx, _root, id) => ({ id, resumable: true, completed: false, waitingForChildren: [] })
export const 重启节点 = async () => 没有('节点重启：要重做，对 Producer 说')

// 项目隔离：终端不再套项目沙箱
export const 在项目终端执行域 = (_ctx, _agent, fn) => fn()

// 外部节点（类型是 codex／claude-code，交给它们的程序跑）：实现在 defaults 的 外部agent/外部worker.js。这里只把旧名字对上，index.js 里用的地方不用改。
// 用整包导入再取名字：那边的函数改名、撤掉时这里退成空的，不会让整个后台起不来。
import * as 外部 from '../../defaults/src/外部agent/外部worker.js'
export const 外部run清单 = (...参数) => 外部.外部worker清单?.(...参数) ?? []
export const 听外部run变化 = fn => 外部.听外部worker变化?.(fn) ?? (() => {})
export const 停外部run = (...参数) => 外部.停外部worker?.(...参数)
export const 停项目外部run = async (...参数) => await 外部.停项目外部worker?.(...参数) ?? []
/** 这个外部节点的程序此刻在不在跑。 */
export const 外部在跑 = (根, 编号) => !!外部.外部worker在跑?.(根, 编号)

// 旧的公共前缀由宿主拼了（每个节点的开场）
export const 拼公共前缀 = () => ''
export const 节点提示身份 = s => s
