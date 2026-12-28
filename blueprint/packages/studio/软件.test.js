import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile, chmod, readFile } from 'node:fs/promises'
import { delimiter, join } from 'node:path'
import { tmpdir } from 'node:os'
import { Readable } from 'node:stream'
import { 找命令, 软件HTTP, 软件安装器, 软件们 } from './src/软件.js'

const 款 = (key, 命令, cask = false) => ({ key, 类别: '测试', 名: key.toUpperCase(), 说: `${key} 的说明`, 命令, 包: 命令, cask })
const 清单 = [款('a', 'bp-tool-a'), 款('b', 'bp-tool-b', true), 款('broken', 'bp-broken'), 款('app', 'bp-app', true), 款('nocmd', 'bp-nocmd')]

// 假 Homebrew：装哪个包就在 bin 里放同名命令；几个特殊包名模拟常见的失败。每次开始、结束记一行，看是不是一次只跑一个。
const 假brew = `#!/bin/sh
for pkg; do :; done
echo "start $*" >> "$LOG"
sleep 0.2
case "$pkg" in
  bp-broken) echo "==> Downloading bp-broken"; echo "Error: bp-broken: no bottle available" >&2; exit 1 ;;
  bp-app) echo "Error: It seems there is already an App at '/Applications/BP.app'." >&2; exit 1 ;;
  bp-nocmd) echo "end $pkg" >> "$LOG"; exit 0 ;;
esac
printf '#!/bin/sh\\n' > "$BIN/$pkg"; chmod +x "$BIN/$pkg"
echo "end $pkg" >> "$LOG"
`

async function 场地(t, { 有brew = true } = {}) {
  const root = await mkdtemp(join(tmpdir(), 'blueprint-software-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const bin = join(root, 'bin'), brew = join(root, 'brew'), log = join(root, 'brew.log'), 开过 = []
  await mkdir(bin)
  await writeFile(brew, 假brew); await chmod(brew, 0o755)
  await writeFile(join(bin, 'bp-tool-a'), '#!/bin/sh\n'); await chmod(join(bin, 'bp-tool-a'), 0o755)
  const 器 = 软件安装器({ 清单, 环境: { PATH: `${bin}:/usr/bin:/bin`, LOG: log, BIN: bin }, brew位置: () => 有brew ? brew : null, 开终端: async () => { 开过.push(true) } })
  const 接口 = 软件HTTP((res, _status, body) => { res.body = body }, { 安装器: 器 })
  const request = async (path, body) => {
    const req = Readable.from(body === undefined ? [] : [JSON.stringify(body)]); req.method = body === undefined ? 'GET' : 'POST'; req.url = path
    const res = {}; await 接口(req, res, path); return res.body
  }
  const 行 = (value, key) => value.软件们.find(row => row.key === key)
  const 等装完 = async () => {
    for (let i = 0; i < 100; i++) {
      const { value } = await request('/api/software')
      if (!value.软件们.some(row => row.装 && row.装.状态 !== '失败')) return value
      await new Promise(done => setTimeout(done, 50))
    }
    throw new Error('假 brew 一直没装完')
  }
  return { 器, request, 行, 等装完, 日志: async () => (await readFile(log, 'utf8').catch(() => '')).trim().split('\n'), 开过 }
}

test('装没装看命令在不在 PATH 里；类别、名称、说明照清单给', async t => {
  const f = await 场地(t)
  const { ok, value } = await f.request('/api/software')
  assert.equal(ok, true)
  assert.equal(value.brew.在, true)
  assert.deepEqual(value.软件们.map(row => row.key), ['a', 'b', 'broken', 'app', 'nocmd'])
  assert.equal(f.行(value, 'a').在, true)
  assert.match(f.行(value, 'a').位置, /bp-tool-a$/)
  assert.equal(f.行(value, 'b').在, false)
  assert.equal(f.行(value, 'b').装, null)
  assert.equal(f.行(value, 'b').类别, '测试')
})

test('一键安装在后台跑 brew，一次只跑一个，其余排队；装好就算已安装', async t => {
  const f = await 场地(t)
  let { value } = await f.request('/api/software/install', { key: 'b' })
  assert.equal(f.行(value, 'b').装.状态, '安装中')
  ;({ value } = await f.request('/api/software/install', { key: 'nocmd' }))
  assert.equal(f.行(value, 'nocmd').装.状态, '排队')
  // 装着的时候再点一次不会重复排队
  ;({ value } = await f.request('/api/software/install', { key: 'b' }))
  value = await f.等装完()
  assert.equal(f.行(value, 'b').在, true)
  assert.equal(f.行(value, 'b').装, null)
  assert.deepEqual(await f.日志(), ['start install --cask bp-tool-b', 'end bp-tool-b', 'start install bp-nocmd', 'end bp-nocmd'])
  // brew 说装好了，命令却找不到：不能显示已安装
  assert.equal(f.行(value, 'nocmd').在, false)
  assert.equal(f.行(value, 'nocmd').装.状态, '失败')
  assert.match(f.行(value, 'nocmd').装.说明, /bp-nocmd/)
})

test('已经装好的不再跑 brew', async t => {
  const f = await 场地(t)
  const { value } = await f.request('/api/software/install', { key: 'a' })
  assert.equal(f.行(value, 'a').装, null)
  assert.deepEqual(await f.日志(), [''])
})

test('失败留下最后几行；已有 App 换成人话；失败后能重试', async t => {
  const f = await 场地(t)
  await f.request('/api/software/install', { key: 'broken' })
  await f.request('/api/software/install', { key: 'app' })
  let value = await f.等装完()
  assert.equal(f.行(value, 'broken').装.状态, '失败')
  assert.match(f.行(value, 'broken').装.说明, /no bottle available/)
  assert.match(f.行(value, 'app').装.说明, /不是用 Homebrew 装的/)
  ;({ value } = await f.request('/api/software/install', { key: 'broken' }))
  assert.equal(f.行(value, 'broken').装.状态, '安装中')
  await f.等装完()
  assert.equal((await f.日志()).filter(line => line === 'start install bp-broken').length, 2)
})

test('没有 Homebrew：安装直接说缺 Homebrew；装 Homebrew 打开终端', async t => {
  const f = await 场地(t, { 有brew: false })
  let { value } = await f.request('/api/software')
  assert.equal(value.brew.在, false)
  ;({ value } = await f.request('/api/software/install', { key: 'b' }))
  assert.equal(f.行(value, 'b').装.状态, '失败')
  assert.match(f.行(value, 'b').装.说明, /Homebrew/)
  await f.request('/api/software/brew', {})
  assert.equal(f.开过.length, 1)
  const 错 = await f.request('/api/software/install', { key: '不存在' })
  assert.equal(错.ok, false)
})

test('节点和软件页共用一条队列：等到有结果才回话，装好给命令位置，失败给原因，停下只是不等', async t => {
  const f = await 场地(t)
  assert.deepEqual(await f.器.等('a'), { 装好: true, 位置: f.器.位置('a') }, '已经装好的当场回')
  assert.equal((await f.器.等('b')).装好, false, '没排进队的不等')
  f.器.装('b')
  assert.equal(f.行((await f.request('/api/software')).value, 'b').装.状态, '安装中', '节点排的，软件页看得到')
  const 好 = await f.器.等('b')
  assert.equal(好.装好, true); assert.match(好.位置, /bp-tool-b$/)
  f.器.装('broken')
  const 坏 = await f.器.等('broken')
  assert.equal(坏.装好, false); assert.match(坏.说明, /no bottle available/)
  f.器.装('nocmd')
  const 停 = new AbortController(), 等着 = f.器.等('nocmd', 停.signal)
  停.abort()
  await assert.rejects(等着)
  const value = await f.等装完()
  assert.equal(f.行(value, 'nocmd').装.状态, '失败', '停下不等之后，安装照常跑完')
  assert.deepEqual((await f.日志()).filter(line => line.startsWith('start')), ['start install --cask bp-tool-b', 'start install bp-broken', 'start install bp-nocmd'])
})

test('没有 Homebrew：节点排进去当场就有结果，不会一直等', async t => {
  const f = await 场地(t, { 有brew: false })
  f.器.装('b')
  const 结果 = await f.器.等('b')
  assert.equal(结果.装好, false); assert.match(结果.说明, /Homebrew/)
})

test('正式清单：键和命令不重复，同一类挨在一起，命令名只用安全字符', () => {
  const keys = 软件们.map(row => row.key), 命令们 = 软件们.map(row => row.命令)
  assert.equal(new Set(keys).size, keys.length)
  assert.equal(new Set(命令们).size, 命令们.length)
  for (const row of 软件们) {
    assert.match(row.命令, /^[\w.-]+$/)
    assert.match(row.包, /^[\w.@-]+$/)
    assert.ok(row.类别 && row.名 && row.说, row.key)
  }
  const 类别们 = 软件们.map(row => row.类别).filter((类别, i, all) => 类别 !== all[i - 1])
  assert.equal(new Set(类别们).size, 类别们.length, '同一类要挨在一起，页面才不会分成两段')
})

// Windows（11-30）：安装工具是 winget，命令名照 PATHEXT 找 .exe；带界面的软件装到 Program Files 下带版本号的文件夹，不进 PATH。
// 在 Mac 上跑：只把 platform 换成 win32，路径分隔符照本机的，查的逻辑一样。
const 假winget = `#!/bin/sh
echo "$*" >> "$LOG"
id=""; prev=""
for a; do [ "$prev" = "--id" ] && id="$a"; prev="$a"; done
case "$id" in
  BP.Gui) mkdir -p "$PF/BP Gui 2.1/bin"; printf '' > "$PF/BP Gui 2.1/bin/bpgui.exe" ;;
  BP.Cli) printf '' > "$BIN/bp-cli.exe" ;;
esac
`
test('Windows：用 winget 装，带界面的软件到安装位置去找；没有 winget 编号的不让装', async t => {
  const root = await mkdtemp(join(tmpdir(), 'blueprint-software-win-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const bin = join(root, 'bin'), pf = join(root, 'Program Files'), winget = join(root, 'winget'), log = join(root, 'winget.log')
  await mkdir(bin); await mkdir(pf)
  await writeFile(winget, 假winget); await chmod(winget, 0o755)
  const 清单 = [
    { ...款('cli', 'bp-cli'), win: { id: 'BP.Cli' } },
    { ...款('gui', 'bp-gui', true), win: { id: 'BP.Gui', 命令: 'bpgui', 位置们: [{ 在: 'ProgramFiles', 段: ['BP Gui *', 'bin', 'bpgui.exe'] }] } },
    款('mac-only', 'bp-mac'),
  ]
  const 器 = 软件安装器({ 清单, platform: 'win32', 环境: { PATH: `${bin}:/usr/bin:/bin`, PATHEXT: '.EXE;.CMD', ProgramFiles: pf, LOCALAPPDATA: join(root, 'local'), LOG: log, BIN: bin, PF: pf }, brew位置: () => winget })
  let value = 器.读()
  assert.equal(value.管家.名, 'winget')
  assert.equal(value.管家.能自己装, false)
  assert.equal(value.软件们.find(r => r.key === 'gui').命令, 'bpgui')
  assert.equal(value.软件们.find(r => r.key === 'mac-only').能装, false)
  器.装('mac-only')
  assert.match(器.读().软件们.find(r => r.key === 'mac-only').装.说明, /不能一键安装/)
  器.装('cli'); 器.装('gui')
  assert.equal((await 器.等('cli')).装好, true)
  const gui = await 器.等('gui')
  assert.equal(gui.装好, true)
  assert.match(gui.位置, /BP Gui 2\.1.+bpgui\.exe$/)
  const 记 = (await readFile(log, 'utf8')).trim().split('\n')
  assert.match(记[0], /^install --id BP\.Cli --exact --source winget /)
  assert.match(记[1], /--id BP\.Gui/)
})

test('Windows：识别带引号的 PATH、系统 WinGet 和 32 位应用安装目录', async t => {
  const root = await mkdtemp(join(tmpdir(), 'blueprint-software-win-paths-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const 本地 = join(root, 'local'), bin = join(root, 'other bin')
  const 程序目录 = join(root, 'Program Files'), 程序目录32 = join(root, 'Program Files (x86)')
  const wingetLinks = join(程序目录, 'WinGet', 'Links'), 应用目录 = join(程序目录32, 'Test 2.1', 'bin')
  await Promise.all([bin, wingetLinks, 应用目录].map(dir => mkdir(dir, { recursive: true })))
  const cli = join(bin, 'tool.exe'), winget = join(wingetLinks, 'ffmpeg.exe'), 应用 = join(应用目录, 'test-gui.exe')
  await Promise.all([cli, winget, 应用].map(file => writeFile(file, '')))
  const env = { path: ` "${bin}" ${delimiter}${join(root, 'absent')}`, pathext: '.com; .exe', localappdata: 本地,
    programw6432: 程序目录, 'programfiles(x86)': 程序目录32 }
  const windows = { platform: 'win32' }
  assert.equal(找命令('tool', env, windows), cli)
  assert.equal(找命令('ffmpeg', env, windows), winget)
  assert.equal(找命令('test-gui', env, { ...windows, 位置们: [{ 在: 'ProgramFiles', 段: ['Test *', 'bin', 'test-gui.exe'] }] }), 应用)
})
