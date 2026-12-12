import { 保存手动项目名称, 保存项目说明 } from './借来的/项目名称.js'

export function 项目名称HTTP(json, { projectRootOf, workspaceOf }) {
  return async (req, res) => {
    try {
      const chunks = []; let size = 0
      for await (const chunk of req) {
        size += Buffer.byteLength(chunk)
        if (size > 4096) return json(res, 413, { ok: false, message: '项目名称请求过长' })
        chunks.push(Buffer.from(chunk))
      }
      const want = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
      // 项目按文件夹（`项目`，零节点的项目只能这样认）或会话认；认不出、不是 Blueprint 项目，projectRootOf 会抛。
      const root = await projectRootOf({ 项目: want.项目, session: want.session })
      // 名字、说明（11-28）各自可以只给一样；都给就先存名字。
      let value = null
      if (want.name !== undefined) value = await 保存手动项目名称(root, want.name, await workspaceOf(root))
      if (want.说明 !== undefined) value = await 保存项目说明(root, want.说明)
      if (!value) throw new Error('没说要改什么')
      return json(res, 200, { ok: true, value })
    } catch (error) { return json(res, 200, { ok: false, message: error.message }) }
  }
}
