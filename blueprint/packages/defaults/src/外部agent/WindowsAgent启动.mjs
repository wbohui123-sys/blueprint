import { 完整路径 } from '../项目路径.js'
import { execFileSync } from 'node:child_process'
import { lstatSync, realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const 同路径 = (甲, 乙) => relative(甲, 乙) === ''
function 在下面(根, 路径) {
  const 相对 = relative(根, 路径)
  return 相对 !== '' && 相对 !== '..' && !相对.startsWith('..' + sep) && !isAbsolute(相对)
}
const 包含 = (根, 路径) => 同路径(根, 路径) || 在下面(根, 路径)

function 真目录(路径) {
  if (!完整路径(路径)) throw new Error('Windows Agent 沙箱需要绝对目录')
  const 实际 = realpathSync(路径)
  if (!同路径(实际, 路径) || !lstatSync(路径).isDirectory()) {
    throw new Error('Windows Agent 沙箱不接受链接目录：' + 路径)
  }
  return 实际
}

// icacls 需要把 SID 映射到账户。DSH 以目录哈希生成的 SID 没有对应账户。
const 保护命令 = Buffer.from(`
$ErrorActionPreference = 'Stop'
$sid = [System.Security.Principal.SecurityIdentifier]::new($env:BLUEPRINT_ACL_WRITE_SID)
$rights = [System.Security.AccessControl.FileSystemRights]'WriteData, AppendData, WriteExtendedAttributes, WriteAttributes, Delete, DeleteSubdirectoriesAndFiles, ChangePermissions, TakeOwnership'
$inheritance = [System.Security.AccessControl.InheritanceFlags]'ContainerInherit, ObjectInherit'
$rule = [System.Security.AccessControl.FileSystemAccessRule]::new($sid, $rights, $inheritance, 'None', 'Deny')
foreach ($path in (ConvertFrom-Json -InputObject $env:BLUEPRINT_ACL_PROTECTED_DIRS)) {
  $attributes = [System.IO.File]::GetAttributes($path)
  if (($attributes -band [System.IO.FileAttributes]::ReparsePoint) -or -not ($attributes -band [System.IO.FileAttributes]::Directory)) {
    throw "Invalid protected directory: $path"
  }
  $acl = [System.IO.Directory]::GetAccessControl($path, 'Access')
  $existing = $acl.GetAccessRules($true, $false, [System.Security.Principal.SecurityIdentifier]) | Where-Object {
    $_.IdentityReference.Value -eq $sid.Value -and $_.AccessControlType -eq 'Deny' -and
    ($_.FileSystemRights -band $rights) -eq $rights -and $_.InheritanceFlags -eq $inheritance -and $_.PropagationFlags -eq 'None'
  }
  if (-not $existing) {
    $acl.SetAccessRule($rule)
    [System.IO.Directory]::SetAccessControl($path, $acl)
  }
}
`, 'utf16le').toString('base64')

function 禁止写入(目录们, writeSid) {
  const 系统根 = process.env.SystemRoot || process.env.WINDIR
  if (!完整路径(系统根)) throw new Error('找不到 Windows 系统目录，无法保护项目系统文档')
  const PowerShell = join(系统根, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  // 只拒绝此沙箱的能力 SID。该 SID 不属于启动器和用户的常规令牌。
  execFileSync(PowerShell, ['-NoProfile', '-NonInteractive', '-EncodedCommand', 保护命令], {
    env: { ...process.env, BLUEPRINT_ACL_WRITE_SID: writeSid, BLUEPRINT_ACL_PROTECTED_DIRS: JSON.stringify(目录们) },
    windowsHide: true,
    timeout: 30_000,
  })
  for (const 路径 of 目录们) 真目录(路径)
}

export async function 运行WindowsAgent(范围, argv, ACL, 保护 = 禁止写入) {
  const 项目 = 真目录(范围.项目)
  const cwd = 真目录(范围.cwd)
  const tempDir = 真目录(范围.临时目录)
  const writableDirs = [...new Set(范围.可写目录.map(真目录))]
  const [command, ...args] = argv
  if (!command || !包含(项目, cwd)) throw new Error('Windows Agent 沙箱缺少项目内的工作目录或程序')
  if ([项目, ...writableDirs].some(路径 => 包含(路径, tempDir) || 包含(tempDir, 路径))) {
    throw new Error('Windows Agent 沙箱的私有临时目录必须与项目和各可写目录分开')
  }
  const 保护目录 = 范围.禁写目录.flatMap(路径 => {
    if (!完整路径(路径) || !在下面(项目, 路径)) {
      throw new Error('Windows Agent 沙箱只能保护当前项目内的目录')
    }
    // 查模型等流程没有授予项目写权，避免改动项目 ACL。
    if (!writableDirs.some(根 => 包含(根, 路径))) return []
    const 实际 = 真目录(路径)
    if (!在下面(项目, 实际) || writableDirs.some(根 => 包含(实际, 根))) {
      throw new Error('Windows Agent 沙箱的保护目录与可写目录重叠')
    }
    return [实际]
  })

  const 提供方 = 范围.写权身份
  if (提供方 !== undefined && (typeof 提供方 !== 'string' || !/^[a-z][a-z0-9]{0,30}$/i.test(提供方))) {
    throw new Error('Windows Agent 沙箱的提供方身份无效')
  }
  // DSH 持久保留工作区 ACL。不同提供方不能共用能写入原生会话目录的 SID。
  const writeSid = ACL.workspaceWriteSid(提供方 ? `${项目}\0blueprint-agent\0${提供方}` : 项目)
  if (保护目录.length) 保护(保护目录, writeSid)
  const 沙箱 = new ACL.AclSandbox({ writableDirs, tempDir, writeSid, tempWriteSid: ACL.tempWriteSid(tempDir), mode: 'workspace-write' })
  await 沙箱.init()
  // 让 DSH 在改环境之前用系统临时目录协调同一写目录的 ACL 锁。
  const 临时键们 = ['TEMP', 'TMP', 'TMPDIR']
  const 原临时位置 = 临时键们.map(键 => process.env[键])
  try {
    for (const 键 of 临时键们) process.env[键] = tempDir
    // 包的 pipe 模式只在进程退出后返回输出。继承外层 Node 的管道才能实时收发 RPC。
    const 子进程 = 沙箱.spawn({ command, args, cwd, stdio: 'inherit' })
    return (await 子进程.wait()).exitCode
  } finally {
    for (const [i, 键] of 临时键们.entries()) {
      if (原临时位置[i] === undefined) delete process.env[键]
      else process.env[键] = 原临时位置[i]
    }
    沙箱.dispose()
  }
}

const ACL包 = '@deepseek-ai/dsh-sandbox-windows-acl'

function 从DSH解析ACL(入口) {
  const require = createRequire(入口)
  try { return require.resolve(ACL包) } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error
  }
  try {
    return createRequire(require.resolve('@deepseek-ai/dsh-sandbox-local')).resolve(ACL包)
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error
    return null
  }
}

export async function 加载WindowsACL(宿主入口, 资源目录 = process.resourcesPath) {
  // 桌面 DSH 将沙箱放在应用内，CLI 则从当前宿主的依赖树取。
  const 入口们 = [资源目录 && join(资源目录, 'app.asar', 'dsh', 'package.json'), 宿主入口]
  for (const 入口 of 入口们) {
    if (!完整路径(入口)) continue
    const ACL路径 = 从DSH解析ACL(入口)
    if (ACL路径) return import(pathToFileURL(ACL路径).href)
  }
  // 源码环境和既有独立桌面构建可以从自身依赖解析。
  try { return await import(ACL包) } catch (error) {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error
    throw new Error('找不到 DeepSeek Harness 的 Windows 沙箱组件。请使用内置 Windows 沙箱的 DSH 版本运行外部节点。', { cause: error })
  }
}

if (process.argv[1] && 同路径(fileURLToPath(import.meta.url), resolve(process.argv[1]))) {
  try {
    const 范围 = JSON.parse(process.argv[2])
    const ACL = await 加载WindowsACL(范围.宿主入口, 范围.宿主资源)
    process.exitCode = await 运行WindowsAgent(范围, process.argv.slice(3), ACL)
  } catch (error) {
    console.error('Windows Agent 沙箱启动失败：' + (error instanceof Error ? error.message : String(error)))
    process.exitCode = 127
  }
}
