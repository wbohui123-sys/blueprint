/** 左窗「软件」页的接口：常用软件这台电脑装没装、一键安装（10-24 用户：跟 skill 页差不多 —— 类别、名称、装没装、一键安装）。
 * 装没装＝命令在不在 PATH 里，跟技能的依赖检查同一个办法：不启动程序、不弹窗。装＝后台跑安装工具，一次只跑一个，其余排队。
 * 安装工具按系统选（11-30 插件版要 Windows 也能用）：macOS 用 Homebrew，Windows 用系统自带的 winget。
 * 只收一条命令装得上、不用登录的软件，不收 AI 模型（10-24 用户定）。再加一款只加一行。 */
import { spawn } from 'node:child_process'
import { accessSync, constants, statSync, readdirSync } from 'node:fs'
import { delimiter, isAbsolute, join } from 'node:path'
import { homedir } from 'node:os'
import { Service } from '@deepseek-ai/cordis'
import { Windows环境变量, Windows路径段 } from '../../defaults/src/外部agent/Windows程序.js'
import { 译 } from './界面语言.js'
import { 开终端跑 } from './借来的/开终端.js'

// Windows 上装到哪（winget 装带界面的软件多半不加进 PATH）：%ProgramFiles% 下的固定位置，或 winget 解压的包目录。路径里的 * 匹配版本号那一段。
const 程序目录 = (...段) => ({ 在: 'ProgramFiles', 段 })
const 包目录 = (id, ...段) => ({ 在: 'WinGetPackages', 段: [`${id}_*`, ...段] })
// 页面按这里的先后分组、排行。cask＝带图形界面的 App：装进「应用程序」，brew 顺带放好命令。
// win：winget 的软件编号、Windows 上的命令名（和 Mac 不一样才写）、装完常在的位置；没有 win 的在 Windows 上不能一键装。
const 软 = (key, 类别, 名, 说, 命令, 包, cask = false, win = null) => ({ key, get 类别() { return 类别() }, 名, get 说() { return 说() }, 命令, 包, cask, win })
export const 软件们 = [
  软('ffmpeg', () => 译('基础工具'), 'FFmpeg', () => 译('做视频、处理声音时装：剪切、转码、抽帧、混音都靠它'), 'ffmpeg', 'ffmpeg', false,
    { id: 'Gyan.FFmpeg', 位置们: [包目录('Gyan.FFmpeg', 'ffmpeg-*', 'bin', 'ffmpeg.exe')] }),
  软('imagemagick', () => 译('基础工具'), 'ImageMagick', () => 译('批量处理图片时装：改尺寸、拼图、转格式'), 'magick', 'imagemagick', false,
    { id: 'ImageMagick.ImageMagick', 位置们: [程序目录('ImageMagick-*', 'magick.exe')] }),
  软('poppler', () => 译('基础工具'), 'Poppler', () => 译('要读 PDF 时装：取出文字，或把页面转成图片'), 'pdftotext', 'poppler', false,
    { id: 'oschwartz10612.Poppler', 位置们: [包目录('oschwartz10612.Poppler', 'poppler-*', 'Library', 'bin', 'pdftotext.exe')] }),
  软('uv', () => 译('基础工具'), 'uv', () => 译('要用 Python 小工具时装：按需取得，不弄乱电脑上已有的 Python'), 'uv', 'uv', false,
    { id: 'astral-sh.uv', 位置们: [包目录('astral-sh.uv', 'uv.exe')] }),
  软('godot', () => 译('游戏'), 'Godot', () => 译('做游戏时装：开源游戏引擎，2D、3D 都能做，能导出成可玩的程序'), 'godot', 'godot', true,
    { id: 'GodotEngine.GodotEngine', 位置们: [包目录('GodotEngine.GodotEngine', 'Godot_v*_win64_console.exe'), 包目录('GodotEngine.GodotEngine', 'Godot_v*_win64.exe')] }),
  软('tiled', () => 译('游戏'), 'Tiled', () => 译('做 2D 关卡时装：摆地块、画地图，Godot 能直接读'), 'tiled', 'tiled', true,
    { id: 'Tiled.Tiled', 位置们: [程序目录('Tiled', 'tiled.exe')] }),
  软('blender', () => 译('3D'), 'Blender', () => 译('做 3D 时装：建模、动画、渲染，也能转换 3D 文件格式'), 'blender', 'blender', true,
    { id: 'BlenderFoundation.Blender', 位置们: [程序目录('Blender Foundation', 'Blender *', 'blender.exe')] }),
  软('openscad', () => 译('3D'), 'OpenSCAD', () => 译('要尺寸精确的零件时装：用代码建模，适合 3D 打印和产品外壳'), 'openscad', 'openscad@snapshot', true,
    { id: 'OpenSCAD.OpenSCAD', 位置们: [程序目录('OpenSCAD', 'openscad.exe')] }),
  软('yt-dlp', () => 译('视频与音乐'), 'yt-dlp', () => 译('要参考网上的视频时装：下载视频和音频，研究别人怎么剪、怎么配乐'), 'yt-dlp', 'yt-dlp', false,
    { id: 'yt-dlp.yt-dlp', 位置们: [包目录('yt-dlp.yt-dlp', 'yt-dlp.exe')] }),
  软('musescore', () => 译('视频与音乐'), 'MuseScore', () => 译('做音乐时装：打谱，把乐谱或 MIDI 导出成 PDF 和音频'), 'mscore', 'musescore', true,
    { id: 'Musescore.Musescore', 命令: 'MuseScore4', 位置们: [程序目录('MuseScore 4', 'bin', 'MuseScore4.exe')] }),
  软('lilypond', () => 译('视频与音乐'), 'LilyPond', () => 译('要印刷品质的乐谱时装：用文字写谱，排成 PDF，也能出 MIDI'), 'lilypond', 'lilypond', false,
    { id: 'LilyPond.LilyPond', 位置们: [包目录('LilyPond.LilyPond', 'lilypond-*', 'bin', 'lilypond.exe')] }),
  软('inkscape', () => 译('设计与图表'), 'Inkscape', () => 译('做图标、标志、海报时装：编辑矢量图，导出 PNG 和 PDF'), 'inkscape', 'inkscape', true,
    { id: 'Inkscape.Inkscape', 位置们: [程序目录('Inkscape', 'bin', 'inkscape.exe')] }),
  软('graphviz', () => 译('设计与图表'), 'Graphviz', () => 译('要画流程图、关系图时装：写下要连的东西，自动排好版'), 'dot', 'graphviz', false,
    { id: 'Graphviz.Graphviz', 位置们: [程序目录('Graphviz', 'bin', 'dot.exe')] }),
  软('typst', () => 译('文档'), 'Typst', () => 译('要出 PDF 文档时装：报告、简历、海报的排版'), 'typst', 'typst', false,
    { id: 'Typst.Typst', 位置们: [包目录('Typst.Typst', 'typst-*', 'typst.exe')] }),
  软('pandoc', () => 译('文档'), 'Pandoc', () => 译('要转换文档格式时装：Markdown、Word、网页、电子书互转'), 'pandoc', 'pandoc', false,
    { id: 'JohnMacFarlane.Pandoc', 位置们: [{ 在: 'LOCALAPPDATA', 段: ['Pandoc', 'pandoc.exe'] }, 程序目录('Pandoc', 'pandoc.exe')] }),
  软('libreoffice', () => 译('文档'), 'LibreOffice', () => 译('要交 Word、PPT、Excel 时装：打开和转换办公文件，转成 PDF 或图片检查效果'), 'soffice', 'libreoffice', true,
    { id: 'TheDocumentFoundation.LibreOffice', 位置们: [程序目录('LibreOffice', 'program', 'soffice.exe')] }),
]

/** 这台电脑上这款软件的命令名（Windows 上个别不一样）。 */
export const 命令名 = (row, platform = process.platform) => platform === 'win32' && row.win?.命令 || row.命令

const 能执行 = (path, platform) => {
  try {
    if (platform === 'win32') { accessSync(path); return true } // WindowsApps 里的执行别名 stat 不出文件，只看在不在
    if (!statSync(path).isFile()) return false
    accessSync(path, constants.X_OK); return true
  } catch { return false }
}

/** 一段带 * 的相对路径在 base 下展开成存在的文件，版本号大的在前。 */
function 展开(base, 段) {
  let 们 = [base]
  for (const 名 of 段) {
    if (!名.includes('*')) { 们 = 们.map(dir => join(dir, 名)); continue }
    const re = new RegExp('^' + 名.split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$', 'i')
    们 = 们.flatMap(dir => { try { return readdirSync(dir).filter(n => re.test(n)).sort((a, b) => b.localeCompare(a, 'en', { numeric: true })).map(n => join(dir, n)) } catch { return [] } })
  }
  return 们
}

/**
 * 找命令：先看 PATH，再看常见的安装目录；跟桌面 App 给后台的 PATH 同一组目录（app/desktop/environment.cjs），开发时从终端起的服务没带上也照样找得到。
 * Windows：照 PATHEXT 认 .exe／.cmd，另看 winget 放命令的 Links 目录；给了 位置们 再到装好的位置去找。
 */
export function 找命令(command, 环境 = process.env, { platform = process.platform, 位置们 = [] } = {}) {
  if (platform === 'win32') {
    const 取 = 名 => Windows环境变量(环境, 名)
    const home = 取('USERPROFILE') || 取('HOME') || homedir()
    const 本地 = 取('LOCALAPPDATA') || join(home, 'AppData', 'Local')
    const ProgramFiles = [取('ProgramW6432'), 取('ProgramFiles') || 'C:\\Program Files', 取('ProgramFiles(x86)')].filter(Boolean)
    const dirs = [...(取('PATH') || '').split(delimiter).map(Windows路径段),
      join(本地, 'Microsoft', 'WinGet', 'Links'), ...ProgramFiles.map(dir => join(dir, 'WinGet', 'Links')),
      join(本地, 'Microsoft', 'WindowsApps'), join(home, '.local', 'bin')]
    const 后缀们 = /\.[a-z0-9]+$/i.test(command) ? [''] : (取('PATHEXT') || '.COM;.EXE;.BAT;.CMD').split(';').map(后缀 => 后缀.trim()).filter(Boolean)
    for (const dir of new Set(dirs.filter(isAbsolute))) for (const 后缀 of 后缀们) { const path = join(dir, command + 后缀); if (能执行(path, platform)) return path }
    const 根 = { ProgramFiles, LOCALAPPDATA: [本地], WinGetPackages: [join(本地, 'Microsoft', 'WinGet', 'Packages'), ...ProgramFiles.map(dir => join(dir, 'WinGet', 'Packages'))] }
    for (const 位 of 位置们) for (const dir of new Set(根[位.在])) for (const path of 展开(dir, 位.段)) if (能执行(path, platform)) return path
    return null
  }
  const home = 环境.USERPROFILE || 环境.HOME || homedir()
  const dirs = [...(环境.PATH || '').split(delimiter), '/opt/homebrew/bin', '/usr/local/bin', join(home, '.local/bin'), join(home, '.npm-global/bin')]
  for (const dir of new Set(dirs.filter(isAbsolute))) {
    const path = join(dir, command)
    if (能执行(path, platform)) return path
  }
  return null
}

/** 安装工具失败时只留最后几行给页面；常见的几种换成人话。 */
function 失败说明(code, tail, 工具 = 'Homebrew') {
  const 原文 = tail.join('\n').trim()
  if (/already an App at/i.test(原文)) return 译('「应用程序」里已经有这个 App，但不是用 Homebrew 装的，所以找不到它的命令。把旧的移到废纸篓后再点重试。')
  if (/another active Homebrew process|has already locked/i.test(原文)) return 译('Homebrew 正在别处装东西，等它结束后再点重试。')
  if (/Could not resolve host|Failed to connect|Connection timed out|curl: \(\d+\)|0x80072ee7|0x80072efd|InternetOpenUrl/i.test(原文)) return 译('下载失败，检查网络后再点重试。')
  return 原文.split('\n').slice(-6).join('\n') || 译('{tool} 退出码 {code}', { tool: 工具, code })
}

// Homebrew 官方的安装命令；要输开机密码，所以放进终端里让用户看着装。
const 装brew命令 = '/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"'
async function 开终端装brew() {
  if (process.platform !== 'darwin') throw new Error(译('只支持在 macOS 上打开终端'))
  await 开终端跑({ 名字: '安装-Homebrew', 开头: '正在安装 Homebrew，过程中要输入开机密码……', 命令: 装brew命令,
    结尾: '结束后回到 Blueprint，「软件」页会自动刷新。这个窗口可以关掉。' })
}

/**
 * 安装队列：软件页的一键安装和节点的 install_software 共用这一份（11-06），一次只装一个，其余排队。
 * 环境：查命令用的 PATH；brew位置：找安装工具（Mac 上是 Homebrew，Windows 上是 winget，名字沿用）；开终端：Mac 上没有 Homebrew 时打开终端装它。测试换假的用。
 */
export function 软件安装器({ 清单 = 软件们, 环境 = process.env, platform = process.platform,
  brew位置 = () => 找命令(platform === 'win32' ? 'winget' : 'brew', 环境, { platform }), 开终端 = 开终端装brew } = {}) {
  const 是Win = platform === 'win32', 工具名 = 是Win ? 'winget' : 'Homebrew'
  // key → { 状态: '排队' | '安装中' | '失败', 说明? }；装好的就删掉，以找得到命令为准。
  const 任务 = new Map(), 队 = [], 等着 = new Map()
  let 在装 = null
  const 查 = key => 清单.find(item => item.key === key) || null
  const 能装 = row => !是Win || !!row.win?.id
  const 找 = row => 找命令(命令名(row, platform), 环境, { platform, 位置们: 是Win ? row.win?.位置们 || [] : [] })
  const 位置 = key => { const row = 查(key); return row ? 找(row) : null }
  // 这一款有了结果（装好或失败）：叫醒在等它的节点。
  const 有结果 = key => { const 们 = 等着.get(key); 等着.delete(key); for (const 醒 of 们 || []) 醒() }
  const 读 = () => {
    const brew = brew位置()
    // 管家：页面上写的安装工具名；能自己装＝没有它时能不能点按钮装（Windows 的 winget 是系统自带的「应用安装程序」，不替用户装）。
    return { brew: { 在: !!brew, ...(brew ? { 位置: brew } : {}) }, 管家: { 名: 工具名, 能自己装: !是Win }, 软件们: 清单.map(row => {
      const 在哪 = 找(row)
      return { key: row.key, 类别: row.类别, 名: row.名, 说: row.说, 命令: 命令名(row, platform), 在: !!在哪, ...(在哪 ? { 位置: 在哪 } : {}), 能装: 能装(row), 装: 任务.get(row.key) || null }
    }) }
  }
  // 装的那条命令：不接标准输入，要交互的步骤直接失败，不会卡住等人。
  const 安装参数 = row => 是Win
    ? ['install', '--id', row.win.id, '--exact', '--source', 'winget', '--silent', '--disable-interactivity', '--accept-package-agreements', '--accept-source-agreements']
    : ['install', ...(row.cask ? ['--cask'] : []), row.包]
  const 下一个 = () => {
    if (在装 || !队.length) return
    const key = 队.shift(), row = 查(key), brew = brew位置()
    if (!brew) { 任务.set(row.key, { 状态: '失败', 说明: 是Win ? 译('这台电脑还没有 winget') : 译('这台电脑还没有 Homebrew') }); 有结果(row.key); return 下一个() }
    在装 = row.key
    任务.set(row.key, { 状态: '安装中' })
    const tail = []
    const 收 = chunk => {
      for (const line of String(chunk).split(/\r?\n/)) if (line.trim()) tail.push(line)
      tail.splice(0, Math.max(0, tail.length - 40))
    }
    const 完 = (code, 出错) => {
      if (在装 !== row.key) return
      在装 = null
      if (code === 0 && 找(row)) 任务.delete(row.key)
      else 任务.set(row.key, { 状态: '失败', 说明: 出错 || (code === 0 ? 译('装完了，但没找到 {command} 命令', { command: 命令名(row, platform) }) : 失败说明(code, tail, 工具名)) })
      有结果(row.key)
      下一个()
    }
    const child = spawn(brew, 安装参数(row), {
      env: { ...环境, HOMEBREW_NO_ENV_HINTS: '1', NONINTERACTIVE: '1' }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
    child.stdout.on('data', 收); child.stderr.on('data', 收)
    child.on('error', error => 完(-1, error.message))
    child.on('close', code => 完(code ?? -1))
  }
  /** 排进队：已经装好、正在排或正在装的不重复排；上次失败的重新排。这台电脑上装不了的直接记失败。 */
  const 装 = key => {
    const row = 查(key)
    if (!row) throw new Error(译('没有这款软件'))
    if (!能装(row)) { 任务.set(key, { 状态: '失败', 说明: 译('这款软件在这台电脑上还不能一键安装') }); 有结果(key); return }
    const 现在 = 任务.get(key)
    if (!找(row) && (!现在 || 现在.状态 === '失败')) { 任务.set(key, { 状态: '排队' }); 队.push(key); 下一个() }
  }
  /** 等这一款有结果：装好回 { 装好: true, 位置 }，失败回 { 装好: false, 说明 }；signal 断了就不等了（安装照常在后台跑完）。 */
  const 等 = async (key, signal) => {
    const row = 查(key)
    if (!row) throw new Error(译('没有这款软件'))
    for (;;) {
      signal?.throwIfAborted()
      const 在哪 = 找(row), 现在 = 任务.get(key)
      if (在哪) return { 装好: true, 位置: 在哪 }
      if (!现在) return { 装好: false, 说明: 译('没有在装') }
      if (现在.状态 === '失败') return { 装好: false, 说明: 现在.说明 }
      await new Promise((醒, 断) => {
        const 们 = 等着.get(key) || new Set()
        const 停 = () => { 们.delete(好了); 断(signal.reason ?? new Error('aborted')) }
        const 好了 = () => { signal?.removeEventListener('abort', 停); 醒() }
        们.add(好了); 等着.set(key, 们)
        signal?.addEventListener('abort', 停, { once: true })
      })
    }
  }
  const 装brew = async () => {
    if (brew位置()) return
    if (是Win) throw new Error(译('这台电脑没有 winget。请在 Microsoft Store 里安装或更新「应用安装程序」，装好后回到这里点「重新检测」。'))
    await 开终端()
  }
  return { 清单, 查, 位置, 读, 装, 等, 装brew, 有brew: () => !!brew位置() }
}

/** 节点的 install_software 经这个服务拿到同一个安装器（`ctx.get('blueprintSoftware').安装器`），node 不 import studio。 */
export class 软件服务 extends Service {
  constructor(ctx, 安装器) { super(ctx, 'blueprintSoftware'); this.安装器 = 安装器 }
}

/** 软件页的接口；安装器省略时自己建一个（测试用），studio 传入跟节点共用的那一个。 */
export function 软件HTTP(json, { 安装器, ...选项 } = {}) {
  const 器 = 安装器 || 软件安装器(选项)
  const 体 = async req => { let body = ''; for await (const chunk of req) body += chunk; return JSON.parse(body || '{}') }
  return async (req, res, rel) => {
    try {
      if (rel === '/api/software' && req.method === 'GET') return json(res, 200, { ok: true, value: 器.读() })
      if (rel === '/api/software/install' && req.method === 'POST') {
        器.装((await 体(req)).key)
        return json(res, 200, { ok: true, value: 器.读() })
      }
      if (rel === '/api/software/brew' && req.method === 'POST') {
        await 器.装brew()
        return json(res, 200, { ok: true, value: 器.读() })
      }
      return json(res, 404, { ok: false, message: '没有这条软件页的接口' })
    } catch (error) { return json(res, 200, { ok: false, message: error.message }) }
  }
}
