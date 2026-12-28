import { watch, watchFile, unwatchFile } from 'node:fs'
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import { 文档夹名, 名册文件名 } from './新名册.js'

/** 同一冷会话只校验一次，跨项目限制同时解码的账本数。主动开图和重连绕过短缓存。 */
export function 创建图纸存档({ ctx, 摘要, 轮事实, now = Date.now, 并发 = 4 }) {
  const 事实 = new Map(), 在读 = new Map(), 队列 = []
  let 忙 = 0
  // 旧引擎每次 get 返回新的服务代理，用账本根识别同一存储。
  const 标识 = 盘 => 盘 && (盘.identity ?? 盘.root ?? ctx)
  const 查 = id => {
    const 项 = 事实.get(id)
    return 项 && 项.存储 === 标识(ctx.get('sessionPersistence')) ? 项 : undefined
  }
  const 失效 = id => { 事实.delete(id); 在读.delete(id) }
  function 接着读() {
    while (忙 < 并发 && 队列.length) {
      const 项 = 队列.shift()
      忙++
      void 核对(项).finally(() => {
        if (在读.get(项.id) === 项) 在读.delete(项.id)
        忙--
        项.完成()
        接着读()
      })
    }
  }
  async function 核对(项) {
    const { id, 盘, 存储 } = 项
    const 仍需读取 = () => 在读.get(id) === 项 && !ctx.sessions.get(id) && 标识(ctx.get('sessionPersistence')) === 存储
    try {
      if (!仍需读取()) return
      const 快照 = await 盘.stat(id)
      if (!仍需读取()) return
      const 旧 = 查(id), 版 = 快照?.revision
      let 值
      if (!快照) 值 = { 跑过: false, 断了: false }
      else if (版 != null && 旧?.版 === 版) 值 = 旧
      else 值 = 轮事实(await 摘要(id, null, 快照))
      if (仍需读取()) {
        事实.delete(id)
        事实.set(id, { ...值, 存储, 版, 核对于: now() })
        if (事实.size > 5000) 事实.delete(事实.keys().next().value)
      }
    } catch { /* 临时读取失败，保留上次核对的事实，下次重试 */ }
  }
  function 读(id, 后台) {
    if (ctx.sessions.get(id)) return
    const 盘 = ctx.get('sessionPersistence')
    if (!盘) return
    const 存储 = 标识(盘), 旧 = 查(id), 已排 = 在读.get(id)
    if (已排?.存储 === 存储) return 已排.读取
    if (后台 && 旧?.版 != null && now() - 旧.核对于 < 3000) return
    const 项 = { id, 盘, 存储 }
    项.读取 = new Promise(resolve => { 项.完成 = resolve })
    在读.set(id, 项)
    队列.push(项)
    接着读()
    return 项.读取
  }
  return { 查, 失效, 预读: (ids, 后台 = false) => Promise.all(ids.map(id => 读(id, 后台))) }
}

const fileStamp = async path => {
  try {
    const s = await stat(path, { bigint: true })
    return [s.dev, s.ino, s.size, s.mtimeNs, s.ctimeNs].join(':')
  } catch (error) { if (error.code === 'ENOENT') return ''; throw error }
}

// 图纸签保留每个节点和每个项目字段的上次内容。节点增删、顺序变化、字段移除时直接发全图。
function 图纸签(tree) {
  const nodes = new Map(), fields = new Map()
  for (const [id, node] of Object.entries(tree?.节点们 || {})) nodes.set(id, JSON.stringify(node))
  for (const [name, value] of Object.entries(tree || {})) if (name !== '节点们') fields.set(name, JSON.stringify(value))
  return { nodes, fields, order: JSON.stringify([...nodes.keys()]) }
}
function 变化(旧, 新, tree) {
  if (!旧 || !tree?.节点们 || 旧.order !== 新.order || [...旧.fields.keys()].some(键 => !新.fields.has(键))) return null
  const nodes = {}, fields = {}
  for (const [键, 值] of 新.nodes) if (旧.nodes.get(键) !== 值) nodes[键] = tree.节点们[键]
  for (const [键, 值] of 新.fields) if (旧.fields.get(键) !== 值) fields[键] = tree[键]
  return { nodes, fields }
}

/** 图纸的树通过现有 stream 推送（11-22 起按项目文件夹盯：`root` 是项目文件夹，树是 `{ 根们, 节点们 }`）。
 *  节点跑着时系统文档一直在变：一阵变动并成一次读，同一项目最多 `间隔` 读一次；读出来跟上次推的一样就不推（11-09）。
 *  节点的会话在跑／停了（`update(会话)`）也重读一次：卡上的状态跟着变。 */
const 会话们Of = tree => new Set(Object.values(tree?.节点们 || {}).map(节 => 节.会话).filter(Boolean))
export function 创建图纸实时({ read, send, 间隔 = 1000, 合并 = 250, now = Date.now }) {
  const projects = new Map()
  let revision = 0
  const 全图 = item => ({ type: 'blueprint.tree', 项目: item.root, root: item.root, treeRevision: item.revision, tree: item.tree })
  // HTTP 重读和后台推送共用一份版本。主动重读也会把变化告诉其他窗口，以免下一次增量跳过它。
  function publish(item, tree) {
    const 签 = 图纸签(tree), baseRevision = item.revision
    const patch = 变化(item.签, 签, tree)
    if (patch && !Object.keys(patch.nodes).length && !Object.keys(patch.fields).length) return
    // 早期节点表以 nodes 表示，保留全量发送和去重。
    if (!tree?.节点们 && item.签 && JSON.stringify(item.tree) === JSON.stringify(tree)) return
    item.tree = tree
    item.签 = 签
    item.ids = 会话们Of(tree)
    item.revision = ++revision
    send(全图(item), patch && { type: 'blueprint.tree_delta', 项目: item.root, root: item.root,
      baseRevision, treeRevision: item.revision, ...patch })
  }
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
    const 基线 = item.revision
    try {
      const tree = await read(item.root, item.cwd)
      if (projects.get(item.root) !== item) return
      // 读取期间用户操作已交回新版，当前这次不能把版本倒回去。
      if (item.revision !== 基线) { item.again = true; return }
      publish(item, tree)
    } catch (error) {
      if (projects.get(item.root) !== item || item.revision !== 基线) return
      item.签 = undefined // 报过错，下一份好树照推
      send({ type: 'blueprint.tree_error', root: item.root, message: error.message })
    } finally {
      item.reading = false
      if (item.again && projects.get(item.root) === item) { item.again = false; schedule(item) }
    }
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
      if (prior) {
        publish(prior, tree)
        prior.ids = ids
        if (supplement) schedule(prior)
        return prior.revision
      }
      // SQLite 提交修改主文件。用文件签触发合并读取，内容去重只看界面真正用到的图纸字段。
      const directory = join(cwd, 文档夹名), path = join(directory, 名册文件名)
      const item = { root, cwd, tree, path, ids, revision: ++revision, 签: tree?.节点们 ? 图纸签(tree) : undefined }
      projects.set(root, item)
      const 初版 = item.revision
      item.checkRoster = () => {
        void fileStamp(path).then(stamp => {
          if (projects.get(root) !== item || stamp === item.stamp) return
          item.stamp = stamp
          schedule(item)
          send({ type: 'blueprint.roster_changed', root, treeScheduled: true })
        }).catch(error => send({ type: 'blueprint.tree_error', root, message: error.message }))
      }
      // 名册单文件签轮询也覆盖 sandbox 中不投递原生目录事件的环境。
      watchFile(path, { persistent: false, interval: 250 }, item.checkRoster)
      const 目录监听失败 = error => {
        if (projects.get(root) !== item) return
        item.watcher?.close()
        // 系统监听额度或沙箱限制只影响目录通知。文件轮询仍生效，实际读图失败才需要前端重拉。
        if (['EMFILE', 'ENFILE', 'ENOSPC', 'ENOSYS', 'ENOTSUP', 'EPERM'].includes(error.code)) return
        send({ type: 'blueprint.tree_error', root, message: error.message })
      }
      try {
        item.watcher = watch(directory, { recursive: true }, () => {
          item.checkRoster()
          schedule(item) // 总图景、纸条、模型等只读投影也随文件变化推送。
        })
        item.watcher.on('error', 目录监听失败)
      } catch (error) { 目录监听失败(error) }
      if (supplement) schedule(item)
      while (projects.size > 16) remove(projects.values().next().value)
      item.stamp ??= await fileStamp(path)
      return 初版
    },
    update(session) {
      // 平台入口改完节点传的是项目文件夹：根本身也认。
      for (const item of projects.values()) if (!session || item.ids.has(String(session)) || item.root === String(session)) schedule(item)
    },
    forget(root) { const item = projects.get(root); if (item) remove(item) },
    snapshots() { return [...projects.values()].map(全图) },
    dispose() { for (const item of [...projects.values()]) remove(item) },
  }
}
