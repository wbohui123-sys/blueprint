/** 外部节点（类型是 codex／claude-code，交给它们的程序跑）的 Chat：历次实际启动输入与执行过程，只读。
 * GET /studio/api/external-run?项目=<项目文件夹>|session=<项目里任一会话>&id=<节点编号>
 * 11-22：不再有任务表；节点按类型认，状态看进程在不在跑、有没有交回（defaults 的 外部agent/外部worker.js 记在节点的「外部」那一栏）。 */
import { readFile, readdir, realpath } from 'node:fs/promises'
import { join } from 'node:path'
import { 开信息库, 节点Of } from '../../defaults/src/index.js'
import { 外部执行者Of, 外部worker在跑, 外部worker收尾中, 外部记录夹相对, 系统补线 } from '../../defaults/src/外部agent/外部worker.js'
import { 过程步骤, 解析过程记录 } from '../../defaults/src/外部agent/过程.js'
import { 外部run实时产物 } from './外部run产物.js'
import { 读子代理开关 } from '../../defaults/src/外部agent/开关.js'
import { 节点外部模型Of } from '../../host/src/大师.js'

/** 页面认的三档：在跑 → 开工；做完了（state done）→ 完成；跑过、停着 → 开工（停着的原因另写）；没跑过 → 待做。 */
const 三档 = (在跑, e) => 在跑 ? '开工' : e.state === 'done' ? '完成' : e.attempt ? '开工' : '待做'

/** 只读已落盘的输入快照，不用当前请求或提示模板重建历史。 */
async function 历次过程(根, 节, 空间) {
  const e = 节.外部 || {}, 夹 = join(根, 外部记录夹相对(节.编号))
  const 文件们 = await readdir(夹, { withFileTypes: true }).catch(error => { if (error.code === 'ENOENT') return []; throw error })
  const 次数们 = 文件们.filter(file => file.isFile() && /^第[1-9]\d*次\.jsonl$/.test(file.name)).map(file => Number(file.name.slice(1, -7)))
  if (e.attempt && !次数们.includes(e.attempt)) 次数们.push(e.attempt)
  return Promise.all(次数们.sort((a, b) => a - b).map(async 次 => {
    const 记录 = await readFile(join(夹, `第${次}次.jsonl`), 'utf8').catch(error => { if (error.code === 'ENOENT') return ''; throw error })
    const 行们 = 解析过程记录(记录), 输入 = 行们.find(row => row.blueprint === 'input' && typeof row.prompt === 'string')
    const 当前 = 次 === e.attempt
    const 开始 = 输入?.startedAt || (当前 ? e.startedAt : undefined)
    return { 次, 执行者: 输入?.executor || (当前 ? 外部执行者Of(节).名字 : ''),
      model: 输入?.model ?? (当前 ? e.model || '' : ''), effort: 输入?.effort ?? (当前 ? e.effort || '' : ''),
      输入: 输入 ? { prompt: 输入.prompt, 交回格式: 输入.outputSchema || null } : null,
      任务: 输入?.task && typeof 输入.task.name === 'string' && typeof 输入.task.goal === 'string' ? { 名字: 输入.task.name, 目标: 输入.task.goal } : null,
      步骤: 过程步骤(行们, { 开始, 空间 }),
      正文步骤: 过程步骤(行们, { 开始, 空间, 完整: true }) }
  }))
}

/** 一个外部节点此刻的样子：头一行的事实、每一步、交回、停着的原因、额度、接在谁后面。 */
export async function 外部run过程(根, id) {
  const 库 = 开信息库(根)
  if (!库) throw new Error('这个项目没有节点表')
  const 节 = 节点Of(库, String(id)), 执行者 = 外部执行者Of(节)
  if (!执行者) throw new Error(`${id} 不是 Codex／Claude Code 节点`)
  const e = 节.外部 || {}
  const 空间 = await realpath(根).catch(() => 根)
  const [历次, 实时产物] = await Promise.all([历次过程(根, 节, 空间), 外部run实时产物(根, 节.编号)])
  const 在跑 = 外部worker在跑(根, 节.编号)
  const 起 = Date.parse(e.startedAt || ''), 止 = 在跑 ? Date.now() : Date.parse(e.endedAt || '')
  const 爹 = 节.上一层 ? 节点Of(库, 节.上一层) : null
  const 交了 = !在跑 && e.state === 'done'
  // 交回的那一段记在节点的「外部」那一栏；系统补的接在补线后面。
  const 交回文 = String(e.lastHandoff || e.lastReport || '')
  const 正文 = 交回文.split(`\n\n${系统补线}\n`)[0], 补 = 交回文.split(`\n\n${系统补线}\n`)[1] || ''
  const 请求 = 节.描述 || ''
  return {
    号: 节.编号, 名字: 节.名字, 执行者: 执行者.名字, 短名: 执行者.短名, model: e.model || '', effort: e.effort || '', 次: e.attempt || 0,
    // 对话页输入框的模型、强度（11-26）：节点自己选的（外部.模型，没有＝跟项目），和项目「Agent 选择」那一格。
    选模型: 节点外部模型Of(节) || null, 项目模型: (() => {
      try { const model = 读子代理开关(根).模型?.[执行者.开关]?.model; return model ? { model } : null } catch { return null }
    })(),
    // 停着等处理（登录、额度、模型）的，节点状态是停了；页面照 blocked 画「停着：原因」，所以这里的三档算开工。
    state: e.state || '', 在跑, 收尾: 外部worker收尾中(根, 节.编号), 状态: 三档(在跑, e), result: e.result || '', startedAt: e.startedAt || '', endedAt: e.endedAt || '',
    任务: { 名字: 节.名字, 目标: 请求 }, 实时产物,
    用时: Number.isFinite(起) && Number.isFinite(止) ? Math.max(0, 止 - 起) : null,
    历次, 步骤: 历次.find(次 => 次.次 === e.attempt)?.步骤 || [],
    交回: 交了 ? { 结论: e.result === 'achieved' ? '已交回·达成' : e.result === 'unmet' ? '已交回·未达成' : '已交回', 正文: (正文 || '').trim(), 系统补: (补 || '').trim() } : null,
    问题: 交了 ? e.lastQuestion || '' : '', 原因: e.reason || '', 停因: e.stopReason || '', 额度: e.quota || null,
    已验证: 交了 ? e.lastChecked || '' : '', 未验证: '',
    交付异常: null,
    母节点: 爹 ? { 号: 爹.编号, 名字: 爹.名字, 会话: 爹.会话 || '', 文档: '' } : null,
  }
}

/** 路由：项目文件夹或会话认项目，号认那个节点。 */
export function 外部run视图HTTP(json, { 项目根Of }) {
  return async (req, res, url) => {
    if (req.method !== 'GET') return json(res, 405, { ok: false, message: '只能读' })
    try {
      const 根 = await 项目根Of({ 项目: url.searchParams.get('项目'), session: url.searchParams.get('session') })
      const value = await 外部run过程(根, url.searchParams.get('id'))
      // 工作界面只接收可阅读的任务与执行记录；原始输入接口继续供诊断调用方使用。
      const result = url.searchParams.get('视图') === '工作' ? { ...value,
        历次: value.历次.map(({ 输入, 正文步骤, 步骤, ...attempt }) => ({ ...attempt, 步骤: 正文步骤 })),
        步骤: value.历次.find(attempt => attempt.次 === value.次)?.正文步骤 || [],
        交回: value.交回 ? { 结论: value.交回.结论, 正文: value.交回.正文 } : null } : value
      return json(res, 200, { ok: true, value: result })
    } catch (error) {
      return json(res, 200, { ok: false, message: String(error?.message || error) })
    }
  }
}
