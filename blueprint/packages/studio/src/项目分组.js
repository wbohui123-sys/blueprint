import { 听名册 } from './新名册.js'
import { readdir, realpath } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { 完整路径 } from '../../defaults/src/项目路径.js'
import { 项目存储 } from './借来的/路径.js'
import { 项目删除中 } from './借来的/项目删除状态.js'
import { 创建名册读缓存 } from './名册读缓存.js'
import { 读项目名称, 项目显示名, 同步项目名称, 听项目名称 } from './借来的/项目名称.js'
import { 项目内产物路径 } from './借来的/产物.js'

/**
 * 只登记工作区和标题；不为会话分组恢复、叫醒 Agent。保存位置里每个 Blueprint 项目（有 信息.db 的文件夹，零节点的也算）登记成 dsh 的一个工作区，
 * 项目名单从这里列（index.js 的 项目们）。打开的已有文件夹在打开时登记，不在这里扫。
 */
export function 接项目分组(ctx, projectRoot) {
  ctx.inject(['workspaceRegistry', 'sessionTitle', 'sessions', 'sessionPersistence', 'sessionProjections'], scoped => {
    const readRoster = 创建名册读缓存()
    const roots = () => typeof projectRoot === 'function' ? projectRoot() : [projectRoot]
    const owns = directory => typeof directory === 'string' && roots().some(root => !!项目内产物路径(root, directory))
    let timer, reading = false, again = false, disposed = false
    const warn = error => scoped.logger.warn(`Blueprint 项目分组：${error.message}`)
    async function sync() {
      if (disposed) return
      if (reading) { again = true; return }
      reading = true
      try {
        const headers = new Map((await scoped.sessionPersistence.list()).map(row => [String(row.header.id), row.header]))
        for (const session of scoped.sessions.list()) headers.set(String(session.id), session.header)
        for (const base of roots()) for (const entry of await readdir(base, { withFileTypes: true }).catch(error => { if (error.code !== 'ENOENT') warn(error); return [] })) {
          if (!entry.isDirectory() || disposed) continue
          const directory = join(base, entry.name)
          if (项目删除中(directory)) continue
          try {
            const roster = await readRoster(directory)
            if (!roster) continue
            const canonical = await realpath(directory)
            if (项目删除中(directory)) continue
            const workspace = await scoped.workspaceRegistry.create(directory, 项目显示名(await 读项目名称(directory), entry.name))
            if (项目删除中(directory) || await realpath(directory).catch(() => '') !== canonical) {
              await scoped.workspaceRegistry.delete(workspace.id); continue
            }
            await 同步项目名称(directory, workspace)
            const members = new Set(workspace.sessionIds)
            // 0.4 允许多个工作区共用主目录。只按 cwd 补登记尚无归属的会话。
            for (const [id, header] of headers) {
              if (!完整路径(header.cwd) || members.has(id)) continue
              const cwd = await realpath(header.cwd).catch(() => null)
              if (!cwd || relative(cwd, canonical) !== '') continue
              if (!scoped.workspaceRegistry.resolveBySession?.(id)) await workspace.attachSession(id)
            }
            for (const row of roster.rows) {
              const session = row.session && scoped.sessions.get(String(row.session))
              if (!session || !row.name) continue
              // 原生 title 投影避免复制正文；用户或自动生成的已有标题照留。
              const title = scoped.get('sessionProjections')?.snapshot(session, ['title']).values.title
              if (!title && !scoped.sessionTitle.get(session)?.title) scoped.sessionTitle.rename(session, `${row.id} ${row.name}`)
            }
          } catch (error) { warn(error) }
        }
      } catch (error) { warn(error) }
      finally { reading = false; if (again && !disposed) { again = false; schedule() } }
    }
    function schedule() { if (disposed) return; clearTimeout(timer); timer = setTimeout(() => void sync(), 250) }
    scoped.on('session/created', schedule)
    const offRoster = 听名册(root => { if (owns(root)) schedule() })
    const offNames = 听项目名称(root => { if (owns(root)) schedule() })
    const offStorage = 项目存储.subscribe(schedule)
    void sync()
    scoped.on('dispose', () => { disposed = true; clearTimeout(timer); offRoster(); offNames(); offStorage() })
  })
}
