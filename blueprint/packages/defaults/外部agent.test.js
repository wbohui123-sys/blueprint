/**
 * 外部节点（11-22 自由蓝图）：类型是 codex、claude-code 的节点由官方命令行来跑。用户点开始，宿主把【开场】＋【开工】交进来；
 * 做完记在节点的「外部」；出错分类；暂停停进程。用假程序测，不碰真的 Codex／Claude Code。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, mkdirSync, readFileSync, existsSync, realpathSync } from 'node:fs'
import { mkdtemp, writeFile, chmod, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 开信息库, 关信息库, 节点Of, 开节点, 事件们, 改外部, 记项目信息 } from './src/index.js'
import { 写子代理开关 } from './src/外部agent/开关.js'
import { 外部环境, 程序覆盖 } from './src/外部agent/程序.js'
import { 外部worker设置, 是外部worker, 外部执行者Of, 开工外部worker, 停外部worker, 外部worker在跑, 外部worker清单, 分类, 节点的模型 } from './src/外部agent/外部worker.js'
import { 解析过程记录 } from './src/外部agent/过程.js'

// 原话流水夹换成临时的（开场段读 dreaming 两页、你说话时会记一句），不碰真的 ~/.blueprint/流水/。
process.env.BLUEPRINT_STREAM_DIR = join(mkdtempSync(join(tmpdir(), 'bp-流水夹-')), '流水')

const 在mac = process.platform === 'darwin'

test('Codex 临时状态目录支持 Windows 的 TEMP 和 TMP，优先沿用沙箱设置的 TMPDIR', t => {
  const 根 = mkdtempSync(join(tmpdir(), 'Blueprint-Codex临时环境-'))
  t.after(() => rmSync(根, { force: true, recursive: true }))
  const env = { TEMP: join(根, 'Windows Temp'), TMP: join(根, '备用临时目录') }
  const 用TEMP = 外部环境('codex', env)
  assert.equal(用TEMP.CODEX_SQLITE_HOME, join(env.TEMP, 'codex-state'))
  assert.ok(existsSync(用TEMP.CODEX_SQLITE_HOME))
  assert.equal(外部环境('codex', { TMPDIR: '', TMP: env.TMP }).CODEX_SQLITE_HOME, join(env.TMP, 'codex-state'))
  const TMPDIR = join(根, '沙箱指定临时目录')
  assert.equal(外部环境('codex', { ...env, TMPDIR }).CODEX_SQLITE_HOME, join(TMPDIR, 'codex-state'))
  assert.equal(外部环境('claudeCode', env).CLAUDE_CODE_TMPDIR, env.TEMP)
  assert.equal(外部环境('claudeCode', { ...env, TMPDIR }).CLAUDE_CODE_TMPDIR, TMPDIR)
})

/** 一个项目：放在临时目录的下一层（项目的上一级是护住的，假程序、临时目录不能和它并排）。 */
function 新项目(t) {
  const 外 = mkdtempSync(join(tmpdir(), 'bp-外部-')), 根 = join(realpathSync(外), '项目')
  mkdirSync(根)
  t.after(async () => { await Promise.all(外部worker清单().filter(x => x.根 === 根).map(x => 停外部worker(根, x.id, '测试收尾'))); 关信息库(根); rmSync(外, { recursive: true, force: true }) })
  const 库 = 开信息库(根, { 新建: true })
  记项目信息(库, '编号到', 0) // N0 当它已经发过：这份测试照旧从 N1 数（11-26 起第一个节点是 N0，内核.test.js 另有一条测它）
  开节点(库, { 名字: '游戏' })
  return { 根, 库 }
}
const 第一句 = '你是图上的「地图」，Codex节点。\n\n用户让你开工了。'

/**
 * 假 Codex／Claude Code。剧本：第 N 次启动用第 N 幕（多出来的用最后一幕）。一幕可以有：
 * write（{文件: 内容} 写进当前目录）、commands（[[命令, 退出码]]）、say（最后说的话）、fail（{status, message}）、exit（退出码）、hang（一直不结束）。
 */
async function 装假程序(t, key, 剧本) {
  const 夹 = realpathSync(await mkdtemp(join(tmpdir(), '外部假程序-')))
  const 记 = join(夹, 'calls.jsonl'), 计数 = join(夹, 'count'), 剧本文件 = join(夹, 'script.json')
  await writeFile(剧本文件, JSON.stringify(剧本)); await writeFile(计数, '0')
  const 程序 = join(夹, key === 'codex' ? 'codex.mjs' : 'claude.mjs')
  await writeFile(程序, `#!${process.execPath}
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs'

const n = Number(readFileSync(${JSON.stringify(计数)}, 'utf8')) + 1
writeFileSync(${JSON.stringify(计数)}, String(n))
const 剧本 = JSON.parse(readFileSync(${JSON.stringify(剧本文件)}, 'utf8')), 幕 = 剧本[Math.min(n, 剧本.length) - 1]
const argv = process.argv.slice(2), 格式 = argv.indexOf('--output-schema')
appendFileSync(${JSON.stringify(记)}, JSON.stringify({ n, argv, cwd: process.cwd(), TMPDIR: process.env.TMPDIR, 状态库: process.env.CODEX_SQLITE_HOME || null, claude临时: process.env.CLAUDE_CODE_TMPDIR || null,
  格式读得到: 格式 >= 0 ? (() => { try { return !!JSON.parse(readFileSync(argv[格式 + 1], 'utf8')).required } catch { return false } })() : null }) + '\\n')
const out = v => process.stdout.write(JSON.stringify(v) + '\\n')
const codex = ${JSON.stringify(key === 'codex')}
if (幕.hang) { out(codex ? { type: 'thread.started', thread_id: 't' } : { type: 'system', subtype: 'init' }); setInterval(() => {}, 1e9) }
else {
  if (codex) { out({ type: 'thread.started', thread_id: 't' + n }); out({ type: 'turn.started' }) }
  else out({ type: 'system', subtype: 'init', tools: ['Bash'] })
  for (const [f, v] of Object.entries(幕.write || {})) {
    writeFileSync(f, v)
    if (codex) out({ type: 'item.completed', item: { id: 'f' + f, type: 'file_change', changes: [{ path: process.cwd() + '/' + f }] } })
    else out({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'w' + f, name: 'Write', input: { file_path: process.cwd() + '/' + f } }] } })
  }
  ;(幕.commands || []).forEach(([c, code], i) => {
    if (codex) { out({ type: 'item.started', item: { id: 'c' + i, type: 'command_execution', command: c } }); out({ type: 'item.completed', item: { id: 'c' + i, type: 'command_execution', command: c, exit_code: code } }) }
    else { out({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'u' + i, name: 'Bash', input: { command: c } }] } }); out({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'u' + i, is_error: code !== 0 }] } }) }
  })
  if (codex) {
    if (幕.fail) { out({ type: 'error', message: JSON.stringify({ type: 'error', status: 幕.fail.status, error: { message: 幕.fail.message } }) }); out({ type: 'turn.failed', error: { message: 幕.fail.message } }); process.exit(1) }
    if (幕.say) out({ type: 'item.completed', item: { id: 'a', type: 'agent_message', text: 幕.say } })
    out({ type: 'turn.completed', usage: { input_tokens: 120000, cached_input_tokens: 100000, output_tokens: 700 } })
    process.exit(幕.exit ?? 0)
  } else {
    out({ type: 'result', subtype: 'success', is_error: !!幕.fail, ...(幕.fail ? { api_error_status: 幕.fail.status, result: 幕.fail.message } : {}),
      ...(幕.say ? { result: 幕.say } : {}),
      usage: { input_tokens: 30, cache_read_input_tokens: 9000, cache_creation_input_tokens: 9000, output_tokens: 400 }, total_cost_usd: 0.11, num_turns: 3 })
    process.exit(幕.fail ? 1 : 幕.exit ?? 0)
  }
}
`)
  await chmod(程序, 0o755)
  程序覆盖.set(key, { 命令: key === 'codex' ? [process.execPath, 程序] : [程序] })
  t.after(() => { 程序覆盖.delete(key); rmSync(夹, { recursive: true, force: true }) })
  return { 调用们: async () => { try { return (await readFile(记, 'utf8')).trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) } catch { return [] } } }
}
async function 等到(fn, 说明, 时限 = 15000) {
  const 起 = Date.now()
  for (;;) {
    const v = await fn()
    if (v) return v
    if (Date.now() - 起 > 时限) throw new Error(`等不到：${说明}`)
    await new Promise(r => setTimeout(r, 40))
  }
}
const 输入Of = (根, 编号, 次) => 解析过程记录(readFileSync(join(根, '系统文档', '外部run', 编号, `第${次}次.jsonl`), 'utf8')).find(行 => 行.blueprint === 'input')

const 态Of = (库, 编号) => 节点Of(库, 编号).外部 || {}

test('按类型认外部节点：codex、claude-code 是，普通、专家不是', t => {
  const { 库 } = 新项目(t)
  const c = 开节点(库, { 名字: 'c', 类型: 'codex' }), cc = 开节点(库, { 名字: 'cc', 类型: 'claude-code' }), e = 开节点(库, { 类型: '专家', 专家: 'plan' })
  assert.equal(外部执行者Of(节点Of(库, c)).名字, 'Codex')
  assert.equal(外部执行者Of(节点Of(库, cc)).名字, 'Claude Code')
  assert.equal(是外部worker(节点Of(库, 'N1')), false)
  assert.equal(是外部worker(节点Of(库, e)), false)
})

test('出错怎么分：完成、自动再试、停着等处理、照实没做到', () => {
  const 执 = { 名字: 'Codex' }, 空 = { 静默: false, 失败: '', 错: '', 失败码: null, 最后说: '', code: 1 }
  assert.deepEqual(分类(执, {}, { ...空, code: 0, 最后说: ' 做完了 ' }), { 类: '完成', 说: '做完了' })
  assert.equal(分类(执, {}, { ...空, 失败: 'stream disconnected' }).类, '重试')
  assert.match(分类(执, {}, { ...空, 失败码: 401, 失败: 'Unauthorized' }).原因, /登录过期了或没登录.*「Agent 选择」页重新登录/)
  assert.equal(分类(执, {}, { ...空, 失败: 'usage limit reached' }).类, '等用户')
  assert.match(分类(执, { model: 'gpt-x' }, { ...空, 失败: 'The model gpt-x does not exist' }).原因, /用不了选的模型（gpt-x）/)
  assert.match(分类(执, {}, { ...空, code: 0 }).原因, /没说结果就结束了（退出码 0/)
  assert.match(分类(执, {}, { ...空, code: 0, 最后说: '做完了', 静默: true }).原因, /很久没有动静/)
})

test('Codex 节点：宿主交来的第一句话原样当 prompt，在项目里跑；做完它说的和系统看到的记进「外部」；再开始是新的一次', { skip: !在mac && '项目边界只在 macOS 上做得到' }, async t => {
  const { 根, 库 } = 新项目(t)
  const 假 = await 装假程序(t, 'codex', [{ write: { '地图.txt': '三条路' }, commands: [['npm test', 0], ['ls nope', 2]], say: '地图做在 地图.txt，跑了 npm test。' }, { say: '加好了岔路。' }])
  const 号 = 开节点(库, { 名字: '地图', 类型: 'codex', 上一层: 'N1' })
  改外部(库, 号, 旧 => ({ ...旧, 模型: { model: 'gpt-6-astra', effort: 'medium' } }))
  assert.equal(await 开工外部worker(根, 号, ''), false, '没有话不开')
  assert.equal(await 开工外部worker(根, 'N1', 第一句), false, '不是外部节点不开')
  // 11-25 用户：「用户可以随便构建外置节点」——「Agent 选择」页的开关只管节点分工，开关关着也照开。

  assert.equal(await 开工外部worker(根, 号, 第一句), true)
  assert.equal(节点Of(库, 号).会话, null, '没有 DeepSeek 会话')
  assert.equal(await 开工外部worker(根, 号, 第一句), false, '在跑：不再开一个')
  await 等到(() => 态Of(库, 号).state === 'done', '做完')
  const 外 = 态Of(库, 号)
  assert.equal(外.result, 'achieved'); assert.equal(外.attempt, 1); assert.equal(外.model, 'gpt-6-astra'); assert.equal(外.executor, 'codex')
  assert.equal(外.lastHandoff, '地图做在 地图.txt，跑了 npm test。')
  assert.match(外.lastReport, /^结论：做到了\n\n地图做在 地图.txt，跑了 npm test。\n\n——以下由系统补上——\n执行者：Codex · gpt-6-astra · medium · 第 1 次 · 用时 /)
  assert.match(外.lastReport, /它改过的文件（1，照它报的；跑命令改的不在里面）：地图.txt/)
  assert.match(外.lastReport, /跑过的命令（2 条，没成功的在前）：\n- 失败（2）：ls nope\n- 成功：npm test/)
  assert.match(外.lastReport, /用量：输入 12.0 万 token（其中缓存 10.0 万），输出 700/)
  assert.equal(外部worker在跑(根, 号), false)
  assert.equal(readFileSync(join(根, '地图.txt'), 'utf8'), '三条路', '它在项目里写的文件')
  assert.equal(事件们(库, { 种类: ['开始', '暂停'] }).length, 0, '开始、暂停的事件由宿主记')

  const 入 = 输入Of(根, 号, 1)
  assert.equal(入.prompt, 第一句)
  const [调] = await 假.调用们()
  assert.equal(调.cwd, 根)
  assert.equal(调.argv[0], 'exec')
  assert.ok(调.argv.includes('--ignore-user-config') && 调.argv.includes('--ephemeral') && 调.argv.includes('--json'))
  assert.ok(!调.argv.includes('--output-schema'), '不再要它按格式交回')
  assert.deepEqual(调.argv.slice(1, 5), ['-c', 'model="gpt-6-astra"', '-c', 'model_reasoning_effort="medium"'])
  assert.equal(调.argv.at(-1), 第一句)
  assert.ok(调.TMPDIR.endsWith(`/blueprint/${号}`) && 调.状态库 === join(调.TMPDIR, 'codex-state'))

  assert.equal(await 开工外部worker(根, 号, '用户让你接着做。'), true)
  await 等到(() => 态Of(库, 号).attempt === 2 && 态Of(库, 号).state === 'done', '第二次做完')
  assert.equal(态Of(库, 号).lastHandoff, '加好了岔路。')
  assert.equal(输入Of(根, 号, 2).prompt, '用户让你接着做。')
})

test('Claude Code 节点：一样记下；它报的花费记进报告', { skip: !在mac && '项目边界只在 macOS 上做得到' }, async t => {
  const { 根, 库 } = 新项目(t)
  const 假 = await 装假程序(t, 'claudeCode', [{ say: '只做了一半：缺素材。' }])
  await 写子代理开关('claudeCode', true, 根)
  const 号 = 开节点(库, { 名字: '立绘', 类型: 'claude-code' })
  改外部(库, 号, 旧 => ({ ...旧, 模型: { model: 'sonnet', effort: 'medium' } }))
  assert.equal(await 开工外部worker(根, 号, 第一句), true)
  await 等到(() => 态Of(库, 号).state === 'done', '做完')
  assert.match(态Of(库, 号).lastReport, /^结论：做到了\n\n只做了一半：缺素材。\n\n——以下由系统补上——\n执行者：Claude Code · sonnet · medium · 第 1 次/)
  assert.match(态Of(库, 号).lastReport, /它自己估约 0.11 美元/)
  const [调] = await 假.调用们()
  assert.equal(调.argv[0], '-p'); assert.equal(调.argv[1], 第一句)
  assert.ok(调.argv.includes('bypassPermissions') && 调.argv.includes('--no-session-persistence') && !调.argv.includes('--json-schema'))
  assert.equal(调.claude临时, 调.TMPDIR)
})

test('登录过期这类要用户处理的：停着、记下原因；用户再点开始重新开一次；没说结果就退出的照实记没做到', { skip: !在mac && '项目边界只在 macOS 上做得到' }, async t => {
  const { 根, 库 } = 新项目(t)
  await 装假程序(t, 'codex', [{ fail: { status: 401, message: 'Unauthorized: token expired' } }, { exit: 3 }])
  await 写子代理开关('codex', true, 根)
  const 号 = 开节点(库, { 名字: 'a', 类型: 'codex' })
  改外部(库, 号, 旧 => ({ ...旧, 模型: { model: 'gpt-6-astra', effort: 'medium' } }))
  await 开工外部worker(根, 号, 第一句)
  await 等到(() => 态Of(库, 号).state === 'blocked', '停着')
  assert.match(态Of(库, 号).reason, /Codex 的登录过期了或没登录（Unauthorized: token expired）：要用户到左窗「Agent 选择」页重新登录/)
  await 开工外部worker(根, 号, 第一句)
  await 等到(() => 态Of(库, 号).state === 'done', '第二次结束')
  assert.equal(态Of(库, 号).result, 'unmet')
  assert.equal(态Of(库, 号).reason, undefined, '重新开的时候原因清掉了')
  assert.match(态Of(库, 号).lastReport, /^结论：没做到\n\nCodex 没说结果就结束了（退出码 3）。/)
})

test('暂停：停进程、记下停因，不自己再开；再点开始重新开一次', { skip: !在mac && '项目边界只在 macOS 上做得到' }, async t => {
  const 原 = { ...外部worker设置 }
  Object.assign(外部worker设置, { 收尾等: 500 }); t.after(() => Object.assign(外部worker设置, 原))
  const { 根, 库 } = 新项目(t)
  const 假 = await 装假程序(t, 'codex', [{ hang: true }, { say: '接着做完了。' }])
  await 写子代理开关('codex', true, 根)
  const 号 = 开节点(库, { 名字: 'b', 类型: 'codex' })
  改外部(库, 号, 旧 => ({ ...旧, 模型: { model: 'gpt-6-astra', effort: 'medium' } }))
  await 开工外部worker(根, 号, 第一句)
  assert.equal(外部worker在跑(根, 号), true)
  assert.deepEqual(外部worker清单().filter(x => x.根 === 根).map(x => [x.id, x.执行者]), [[号, 'Codex']])
  await 等到(async () => (await 假.调用们()).length === 1, '第 1 次启动起来')
  assert.equal(await 停外部worker(根, 号, '用户点了暂停'), true)
  assert.equal(外部worker在跑(根, 号), false)
  assert.equal(态Of(库, 号).stopReason, '用户点了暂停')
  assert.equal(态Of(库, 号).state, 'running', '停下的不算做完')
  assert.equal(await 停外部worker(根, 号, 'x'), false, '没在跑')
  await 开工外部worker(根, 号, '用户让你接着做。')
  await 等到(() => 态Of(库, 号).state === 'done', '第二次做完')
  assert.equal(态Of(库, 号).attempt, 2)
  assert.equal(态Of(库, 号).stopReason, undefined)
  assert.ok(existsSync(join(根, '系统文档', '外部run', 号, '第2次.jsonl')))
})

test('节点自己选的模型：「外部」的 模型 有 model 或 effort 就整份用它，名字不合的那格当没写；缺档位时要求配置', { skip: !在mac && '项目边界只在 macOS 上做得到' }, async t => {
  assert.equal(节点的模型({ 外部: null }), null)
  assert.equal(节点的模型({ 外部: { 模型: { model: '', effort: ' ' } } }), null)
  assert.deepEqual(节点的模型({ 外部: { 模型: { model: 'gpt-x"; rm', effort: 'high' } } }), { model: '', effort: 'high' })
  const { 根, 库 } = 新项目(t)
  const 假 = await 装假程序(t, 'codex', [{ say: '一' }, { say: '二' }])
  await 写子代理开关('codex', true, 根)
  const 号 = 开节点(库, { 名字: '地图', 类型: 'codex' })
  改外部(库, 号, 旧 => ({ ...旧, 模型: { model: 'gpt-6-mini', effort: 'low' } }))
  await 开工外部worker(根, 号, 第一句)
  await 等到(() => 态Of(库, 号).state === 'done', '第一次做完')
  assert.deepEqual([态Of(库, 号).model, 态Of(库, 号).effort], ['gpt-6-mini', 'low'])
  assert.deepEqual(态Of(库, 号).模型, { model: 'gpt-6-mini', effort: 'low' }, '开工时记账不冲掉这一栏')
  assert.match(态Of(库, 号).lastReport, /执行者：Codex · gpt-6-mini · low · 第 1 次/)
  const [一] = await 假.调用们()
  assert.deepEqual(一.argv.slice(1, 5), ['-c', 'model="gpt-6-mini"', '-c', 'model_reasoning_effort="low"'])
  改外部(库, 号, 旧 => ({ ...旧, 模型: { model: '', effort: '' } }))
  await assert.rejects(开工外部worker(根, 号, 第一句), /请选择此节点的模型和思考强度/)
  assert.equal((await 假.调用们()).length, 1)
})

test('Codex 程序（11-25）：随包的和 ChatGPT 桌面版自带的哪个新用哪个；桌面版没有、或更旧，照旧用随包的', async t => {
  const { 程序位置, ChatGPT里的Codex } = await import('./src/外部agent/程序.js')
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import('node:fs')
  const { join } = await import('node:path')
  const { tmpdir } = await import('node:os')
  const 原 = process.env.BLUEPRINT_CHATGPT_CODEX_DIR
  const 夹 = mkdtempSync(join(tmpdir(), 'bp-chatgpt-codex-'))
  t.after(() => { if (原 === undefined) delete process.env.BLUEPRINT_CHATGPT_CODEX_DIR; else process.env.BLUEPRINT_CHATGPT_CODEX_DIR = 原; rmSync(夹, { recursive: true, force: true }) })
  process.env.BLUEPRINT_CHATGPT_CODEX_DIR = 夹
  let 随包
  try { 随包 = 程序位置('codex') } catch { t.skip('这台机器没装随包的 Codex 提供方'); return }
  assert.equal(随包.来源, undefined, '桌面版不在，用随包的')
  mkdirSync(join(夹, 'bin')); writeFileSync(join(夹, 'bin', 'codex'), '#!/bin/sh\n')
  writeFileSync(join(夹, 'codex-package.json'), JSON.stringify({ version: '999.0.0-alpha.1', entrypoint: 'bin/codex' }))
  assert.deepEqual(ChatGPT里的Codex(), { 版本: '999.0.0-alpha.1', 程序: join(夹, 'bin', 'codex') })
  const 新 = 程序位置('codex')
  assert.equal(新.来源, 'ChatGPT'); assert.deepEqual(新.命令, [join(夹, 'bin', 'codex')]); assert.deepEqual(新.状态, ['login', 'status'])
  writeFileSync(join(夹, 'codex-package.json'), JSON.stringify({ version: '0.0.1', entrypoint: 'bin/codex' }))
  assert.equal(程序位置('codex').来源, undefined, '桌面版更旧，用随包的')
})
