/**
 * DeepSeek 账户余额（11-28 用户：「DeepSeek 把余额放上去」「官方登录的时候不是会显示账户余额吗」）：
 * 照 dsh 自己账号设置页那条路读——dsh 的 `deepseekAccount` 服务 `getBalance`（Platform get_user_summary：充值钱包、赠金钱包分开）。
 * 官方账号登录了才有；只填了 API key、没登录时它回 null，顶栏就不画这一格。不碰 key、不调模型。
 * 回 { 充值: [{ 币, 数 }], 赠金: [{ 币, 数 }]（只留正的） } ｜ { 失败: true } ｜ null。一分钟内再问回上一份，同时只读一个。
 */
export const DeepSeek余额设置 = { 新鲜: 60_000 }
const 缓 = { 时: 0, 值: undefined }
let 读中 = null

/** 和 dsh 账号设置页带的一样（ui-settings-account 的 accountClientMetadata）：版本、语言、时区（秒，东为正）。 */
const 客户端 = () => ({ version: process.env.DSH_CLIENT_VERSION || '0.0.0', locale: 'zh-CN', timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60 })
const DeepSeek账号 = ctx => ctx?.get?.('deepseekAccount') ?? ctx?.root?.get?.('deepseekAccount')

/** 与原生头像共用账户资料，只读取用于公开署名的显示名。 */
export async function 读DeepSeek署名(ctx) {
  try {
    const 账号 = DeepSeek账号(ctx)
    const 资料 = await 账号?.getProfile?.(客户端())
    const 名 = 资料?.status === 'ready' && typeof 资料.value?.name === 'string' ? 资料.value.name : ''
    return 名.replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, 100).replace(/[\uD800-\uDBFF]$/, '')
  } catch { return '' }
}

/** dsh 回的 AccountDetails['balance'] → 顶栏用的样子。 */
export function 规整DeepSeek余额(b) {
  if (!b) return null
  if (b.status !== 'ready') return { 失败: true }
  const 钱包 = 们 => (Array.isArray(们) ? 们 : []).map(w => ({ 币: w?.currency, 数: Number(w?.balance) }))
    .filter(w => (w.币 === 'CNY' || w.币 === 'USD') && Number.isFinite(w.数))
  return { 充值: 钱包(b.value), 赠金: 钱包(b.bonusWallets).filter(w => w.数 > 0) }
}

export async function 读DeepSeek余额(ctx, now = Date.now()) {
  const 账号 = DeepSeek账号(ctx)
  if (typeof 账号?.getBalance !== 'function') return null
  if (缓.值 !== undefined && now - 缓.时 < DeepSeek余额设置.新鲜) return 缓.值
  读中 ||= Promise.resolve().then(() => 账号.getBalance(客户端())).then(规整DeepSeek余额, () => ({ 失败: true }))
    .then(值 => { 缓.时 = Date.now(); 缓.值 = 值; return 值 }).finally(() => { 读中 = null })
  return 读中
}

/** 测试用：清掉上一份。 */
export function 清DeepSeek余额() { 缓.时 = 0; 缓.值 = undefined; 读中 = null }
