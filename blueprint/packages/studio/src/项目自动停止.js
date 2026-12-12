import { readFileSync, writeFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'

const 规则文件 = root => join(root, '系统文档', '自动停止.json')
const 停止状态 = new Set(['off', 'armed', 'stopping', 'stopped'])
const 要监控 = rule => rule?.state === 'armed' || rule?.state === 'stopping'

function 验上限(value, label) {
  if (value === null) return null
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0
      || !Number.isSafeInteger(Math.round(value * 60000))) throw new Error(label)
  return value
}

export function 接项目自动停止({ readClock, readCost, stop, report, now = Date.now, intervalMs = 2000 }) {
  const rules = new Map(), running = new Set(), errors = new Map(), nextCostRead = new Map()
  let disposed = false

  function load(root) {
    let rule
    try { rule = JSON.parse(readFileSync(规则文件(root), 'utf8')) }
    catch (error) { if (error.code === 'ENOENT') return null; throw error }
    if (rule?.version !== 1 || typeof rule.projectSessionId !== 'string' || !rule.projectSessionId
        || !停止状态.has(rule.state)) throw new Error('自动停止记录无效')
    验上限(rule.costLimit, '自动停止费用无效')
    验上限(rule.minutes, '自动停止时长无效')
    return rule
  }

  function save(root, rule) {
    const path = 规则文件(root)
    writeFileSync(path + '.tmp', JSON.stringify(rule) + '\n', { mode: 0o600 })
    renameSync(path + '.tmp', path)
    rules.set(root, rule)
  }

  function read(root, projectSessionId) {
    const rule = rules.get(root) || load(root)
    if (rule && rule.projectSessionId !== projectSessionId) throw new Error('自动停止记录属于其他项目会话')
    if (rule) rules.set(root, rule)
    return { ...(rule || { state: 'off', costLimit: null, minutes: null }), error: errors.get(root) || '' }
  }

  function configure(root, projectSessionId, { costLimit, minutes }) {
    if (read(root, projectSessionId).state === 'stopping') throw new Error('当前项目正在自动停止')
    costLimit = 验上限(costLimit, '费用上限必须大于 0')
    minutes = 验上限(minutes, '时长上限必须大于 0')
    save(root, { version: 1, projectSessionId, costLimit, minutes, state: costLimit || minutes ? 'armed' : 'off' })
    errors.delete(root)
    nextCostRead.delete(root)
    void check(root)
    return read(root, projectSessionId)
  }

  async function check(root) {
    let rule = rules.get(root)
    if (disposed || running.has(root) || !要监控(rule)) return
    running.add(root)
    const current = () => !disposed && rules.get(root) === rule
    try {
      if (rule.state === 'armed') {
        let reason, measured
        const clock = await readClock(root)
        if (!current()) return
        const clockError = rule.minutes && !clock?.known ? '项目运行时长暂不可用' : ''
        if (rule.minutes && clock?.known && clock.workedMs >= rule.minutes * 60000) {
          reason = 'time'; measured = clock.workedMs
        } else if (rule.costLimit && now() >= (nextCostRead.get(root) || 0)) {
          nextCostRead.set(root, now() + (clock?.running ? 4000 : 10000))
          const usage = await readCost(root, rule.projectSessionId)
          if (!current()) return
          if (usage.deepseek.cost >= rule.costLimit) {
            reason = 'cost'; measured = usage.deepseek.cost
          } else {
            const missing = usage.unread || usage.missingUsage || usage.ledgerError || usage.deepseek.unknownTokens
              || usage.total > usage.deepseek.tokens
            errors.set(root, clockError || (missing ? '部分费用尚未计入' : ''))
          }
        } else if (clockError || !rule.costLimit) errors.set(root, clockError)
        if (!reason) return
        const triggered = { ...rule, state: 'stopping', trigger: { reason, measured, at: now() } }
        save(root, triggered)
        rule = triggered
      }
      errors.delete(root)
      if (await stop(root, rule.projectSessionId) && current()) save(root, { ...rule, state: 'stopped' })
    } catch (error) {
      if (current()) {
        if (errors.get(root) !== error.message) report(error)
        errors.set(root, error.message)
      }
    } finally { running.delete(root) }
  }

  const timer = setInterval(() => { for (const root of rules.keys()) void check(root) }, intervalMs)
  timer.unref?.()
  return {
    read, configure, check,
    restore(root) {
      if (rules.has(root)) return
      const rule = load(root)
      if (要监控(rule)) { rules.set(root, rule); void check(root) }
    },
    forget(root) { rules.delete(root); errors.delete(root); nextCostRead.delete(root) },
    dispose() { disposed = true; clearInterval(timer) },
  }
}
