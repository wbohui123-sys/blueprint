import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'

/** 外部节点用独立的回环连接，只能代对应节点调用分工服务。 */
export function 开分工服务(平台, 报错 = () => {}) {
  const 密钥 = randomBytes(32)
  const 签名 = 内容 => createHmac('sha256', 密钥).update(内容).digest()
  const 拒绝 = res => {
    res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ ok: false, message: '当前 MCP 会话无权访问分工接口' }))
  }
  const 服务器 = createServer((req, res) => {
    const port = 服务器.address()?.port
    const 匹配 = /^Bearer ([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization || '')
    if (req.headers.host !== `127.0.0.1:${port}` || req.headers.origin || !匹配 ||
        !timingSafeEqual(签名(匹配[1]), Buffer.from(匹配[2], 'base64url'))) return 拒绝(res)
    if (!['GET', 'POST'].includes(req.method) || req.url?.split('?')[0] !== '/tools') return 拒绝(res)
    const [根, 编号] = JSON.parse(Buffer.from(匹配[1], 'base64url').toString('utf8'))
    void 平台(req, res, { 根, 编号 })
  })
  服务器.on('error', 报错)
  服务器.listen(0, '127.0.0.1').unref()
  return {
    连接(根, 编号) {
      const port = 服务器.address()?.port
      if (!port) return null
      const 内容 = Buffer.from(JSON.stringify([String(根), String(编号)])).toString('base64url')
      return { 地址: `http://127.0.0.1:${port}/tools`, 凭据: `${内容}.${签名(内容).toString('base64url')}` }
    },
    关闭() { 服务器.close(); 服务器.closeAllConnections() },
  }
}
