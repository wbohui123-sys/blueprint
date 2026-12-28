// Claude Code 自己开的队员上图（11-27）：工具里有 Agent、带 --forward-subagent-text；task_started 记成 N.1，转出来的话记在它自己的记录里；
// 卡上暂停送 stop_task；说话照 Claude Code 的规矩送给带它的节点。用一个假的 claude。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, mkdirSync, realpathSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 开信息库, 关信息库, 开节点, 改外部, 会话的队员 } from './src/index.js'
import { 程序覆盖 } from './src/外部agent/程序.js'
import { Claude说, Claude在跑, 读Claude对话, 关项目Claude, Claude队员在跑, Claude队员停, Claude队员说 } from './src/外部agent/Claude会话.js'

const 在mac = process.platform === 'darwin'
const 歇 = ms => new Promise(好 => setTimeout(好, ms))
async function 等到(条件, 说) { for (let i = 0; i < 300; i++) { if (await 条件()) return; await 歇(20) } throw new Error(`等不到：${说}`) }

test('Claude Code 队员：开出来记成 N.1、对话转进它自己的记录；暂停送 stop_task；对它说话送给带队的', { skip: !在mac && '项目边界只在 macOS 上做得到' }, async t => {
  const 外 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-claude队员-'))), 根 = join(外, '项目'), 夹 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-claude假-'))), 家 = realpathSync(mkdtempSync(join(tmpdir(), 'bp-claude家-')))
  mkdirSync(根)
  const 记 = join(夹, 'calls.jsonl'), 程序 = join(夹, 'claude.mjs')
  // 第一句：开一个队员（工具 a1 → task k1），转出它的一句话，挂着等 stop_task；停了以后带队的说一句收尾。之后的每句：照说一句就完。
  writeFileSync(程序, `
import { appendFileSync, readFileSync } from 'node:fs'
const out = m => process.stdout.write(JSON.stringify(m) + '\\n')
let 缓 = '', 第 = 0
process.stdin.on('data', d => { 缓 += d; let i; while ((i = 缓.indexOf('\\n')) >= 0) { const l = 缓.slice(0, i); 缓 = 缓.slice(i + 1); if (!l.trim()) continue
  const m = JSON.parse(l); appendFileSync(${JSON.stringify(记)}, JSON.stringify({ ...m, argv: process.argv.slice(2) }) + '\\n')
  if (m.type === 'control_request' && m.request.subtype === 'initialize') out({ type: 'control_response', response: { subtype: 'success', request_id: m.request_id, response: {} } })
  else if (m.type === 'control_request' && m.request.subtype === 'stop_task') {
    out({ type: 'control_response', response: { subtype: 'success', request_id: m.request_id } })
    out({ type: 'system', subtype: 'task_notification', task_id: m.request.task_id, tool_use_id: 'a1', status: 'stopped', output_file: '', summary: '被停了' })
    out({ type: 'assistant', message: { content: [{ type: 'text', text: '它停了，我先收着。' }] }, parent_tool_use_id: null })
    out({ type: 'result', subtype: 'success', is_error: false, result: '', session_id: 'S1' }) }
  else if (m.type === 'user' && readFileSync(${JSON.stringify(记)}, 'utf8').split('\\n').filter(x => x.includes('"type":"user"')).length === 1) {
    out({ type: 'system', subtype: 'init', session_id: 'S1' })
    out({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'a1', name: 'Agent', input: { description: '找素材', prompt: '去找十张雨夜街景' } }] }, parent_tool_use_id: null })
    out({ type: 'system', subtype: 'task_started', task_id: 'k1', tool_use_id: 'a1', description: '找素材', subagent_type: 'general-purpose', task_type: 'local_agent', prompt: '去找十张雨夜街景' })
    out({ type: 'system', subtype: 'task_started', task_id: 'w1', description: '盯着', task_type: 'local_bash', ambient: true })
    out({ type: 'assistant', message: { content: [{ type: 'text', text: '在找了。' }] }, parent_tool_use_id: 'a1' }) }
  else if (m.type === 'user') { out({ type: 'system', subtype: 'init', session_id: 'S1' }); out({ type: 'assistant', message: { content: [{ type: 'text', text: '好，我让它接着找。' }] }, parent_tool_use_id: null }); out({ type: 'result', subtype: 'success', is_error: false, result: '', session_id: 'S1' }) }
} })
process.stdin.on('end', () => setTimeout(() => process.exit(0), 10))
`)
  writeFileSync(记, '')
  程序覆盖.set('claudeCode', { 命令: [process.execPath, 程序] })
  const 原家 = process.env.CLAUDE_CONFIG_DIR; process.env.CLAUDE_CONFIG_DIR = 家
  t.after(async () => { 关项目Claude(根); await 歇(50); 程序覆盖.delete('claudeCode'); if (原家 === undefined) delete process.env.CLAUDE_CONFIG_DIR; else process.env.CLAUDE_CONFIG_DIR = 原家; 关信息库(根); for (const x of [外, 夹, 家]) rmSync(x, { recursive: true, force: true }) })
  const 库 = 开信息库(根, { 新建: true })
  const 号 = 开节点(库, { 类型: 'claude-code', 名字: '素材' })
  改外部(库, 号, 外 => ({ ...外, 模型: { model: 'sonnet', effort: 'low' } }))
  const 调用们 = () => readFileSync(记, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l))

  await Claude说(根, 号, '带个人去找素材')
  await 等到(() => 会话的队员(库, 'k1'), '队员记下')
  const 员 = 会话的队员(库, 'k1')
  assert.equal(员.编号, `${号}.1`); assert.equal(员.名字, '找素材'); assert.equal(员.由, 'claude-code')
  assert.equal(会话的队员(库, 'w1'), null, '后台盯着的那种不算队员')
  const argv = 调用们()[0].argv
  assert.ok(argv[argv.indexOf('--tools') + 1].split(',').includes('Agent'), '工具里有 Agent')
  assert.ok(argv.includes('--forward-subagent-text'))
  await 等到(async () => (await 读Claude对话(根, 员.编号)).length === 2, '队员的话转进它自己的记录')
  assert.deepEqual((await 读Claude对话(根, 员.编号)).map(x => [x.谁, x.文]), [['带队', '去找十张雨夜街景'], ['claude', '在找了。']])
  assert.ok(!(await 读Claude对话(根, 号)).some(x => x.文 === '在找了。'), '队员的话不记在带队的那里')
  assert.equal(Claude队员在跑(根, 员), true)
  assert.equal(await Claude队员停(根, 员), true)
  await 等到(() => 调用们().some(c => c.request?.subtype === 'stop_task'), '送到 stop_task')
  assert.equal(调用们().find(c => c.request?.subtype === 'stop_task').request.task_id, 'k1')
  await 等到(() => 会话的队员(库, 'k1').结束 === 'aborted' && !Claude在跑(根, 号), '队员停了、带队的这一轮做完')
  assert.equal(await Claude队员说(根, 员, '继续'), 'start')
  await 等到(() => 调用们().filter(c => c.type === 'user').length === 2, '话送到带队的')
  assert.equal(调用们().filter(c => c.type === 'user')[1].message.content[0].text, '用户在图上对你开的队员「找素材」说：继续')
  assert.equal((await 读Claude对话(根, 员.编号)).at(-1)?.文, '继续', '队员的记录里也记一笔')
})
