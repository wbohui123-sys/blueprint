import { watch, watchFile, unwatchFile } from 'node:fs'
import { stat, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { 文档夹名, 名册文件名 } from './新名册.js'

const fileStamp = async path => {
  try {
    const s = await stat(path, { bigint: true })
    return [s.dev, s.ino, s.size, s.mtimeNs, s.ctimeNs].join(':')
  } catch (error) { if (error.code === 'ENOENT') return ''; throw error }
}
const contentHash = async path => {
  try { return createHash('sha256').update(await readFile(path)).digest('hex') }
  catch (error) { if (error.code === 'ENOENT') return ''; throw error }
}

/** 图纸的树通过现有 stream 推送（11-22 起按项目文件夹盯：`root` 是项目文件夹，树是 `{ 根们, 节点们 }`）。
 *  节点跑着时系统文档一直在变：一阵变动并成一次读，同一项目最多 `间隔` 读一次；读出来跟上次推的一样就不推（11-09）。
 *  节点的会话在跑／停了（`update(会话)`）也重读一次：卡上的状态跟着变。 */
const 会话们Of = tree => new Set(Object.values(tree?.节点们 || {}).map(节 => 节.会话).filter(Boolean))
export function 创建图纸实时({ read, send, 间隔 = 1000, 合并 = 250, now = Date.now }) {
  const projects = new Map()
  function schedule(item) {
    if (item.timer) return // 已排上的那一趟开读时读的就是最新
    const wait = Math.max(合并, 间隔 - (now() - (item.readAt ?? -Infinity)))
    item.timer = setTimeout(run, wait, item)
  }
  async function run(item) {
    item.timer = null
    if (item.reading) { item.again = true; return }
    item.reading = true
    item.readAt = now()
    try {
      const tree = await read(item.root, item.cwd)
      if (projects.get(item.root) !== item) return
      item.tree = tree
      item.ids = 会话们Of(tree)
      const text = JSON.stringify(tree)
      if (text === item.sent) return
      item.sent = text
      send({ type: 'blueprint.tree', 项目: item.root, root: item.root, tree })
    } catch (error) {
      item.sent = undefined // 报过错，下一份好树照推
      send({ type: 'blueprint.tree_error', root: item.root, message: error.message })
    } finally { item.reading = false; if (item.again) { item.again = false; schedule(item) } }
  }
  function remove(item) {
    clearTimeout(item.timer); item.watcher?.close()
    if (item.checkRoster) unwatchFile(item.path, item.checkRoster)
    projects.delete(item.root)
  }
  return {
    async track(root, cwd, tree, rows = null, supplement = false) {
      const ids = rows ? new Set(rows.map(r => r.id)) : 会话们Of(tree)
      const prior = projects.get(root)
      if (prior) { prior.tree = tree; prior.ids = ids; if (supplement) schedule(prior); return }
      // 名册在 `系统文档/信息.db`（SQLite，每次提交都改主文件），照旧按文件签和内容盯着它。
      const directory = join(cwd, 文档夹名), path = join(directory, 名册文件名)
      const item = { root, cwd, tree, path, ids, stamp: await fileStamp(path), hash: await contentHash(path) }
      projects.set(root, item)
      item.checkRoster = () => {
        void fileStamp(path).then(async stamp => {
          if (projects.get(root) !== item || stamp === item.stamp) return
          item.stamp = stamp
          const hash = await contentHash(path)
          if (projects.get(root) !== item) return
          if (hash !== item.hash) { item.hash = hash; send({ type: 'blueprint.roster_changed', root }) }
        }).catch(error => send({ type: 'blueprint.tree_error', root, message: error.message }))
      }
      // 名册单文件签轮询也覆盖 sandbox 中不投递原生目录事件的环境。
      watchFile(path, { persistent: false, interval: 250 }, item.checkRoster)
      try {
        item.watcher = watch(directory, { recursive: true }, () => {
          item.checkRoster()
          schedule(item) // 总图景、纸条、模型等只读投影也随文件变化推送。
        })
        item.watcher.on('error', error => send({ type: 'blueprint.tree_error', root, message: error.message }))
      } catch (error) { send({ type: 'blueprint.tree_error', root, message: error.message }) }
      if (supplement) schedule(item)
      while (projects.size > 16) remove(projects.values().next().value)
    },
    update(session) {
      // 平台入口改完节点传的是项目文件夹：根本身也认。
      for (const item of projects.values()) if (!session || item.ids.has(String(session)) || item.root === String(session)) schedule(item)
    },
    forget(root) { const item = projects.get(root); if (item) remove(item) },
    snapshots() { return [...projects.values()].map(item => ({ type: 'blueprint.tree', 项目: item.root, root: item.root, tree: item.tree })) },
    dispose() { for (const item of [...projects.values()]) remove(item) },
  }
}
