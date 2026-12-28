import { randomUUID } from 'node:crypto'
import { 开信息库, 节点Of, 项目信息, 记项目信息, 事务 } from '../../defaults/src/内核/index.js'
import { 图纸大师名 } from './大师.js'
import { 认模板名, 规整节点们 } from './模板.js'

const 最新草稿键 = '图纸大师:最新草稿'
const 草稿键 = id => `图纸大师:草稿:${id}`
const 草稿号有效 = id => typeof id === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id)
const 读取名 = 'read_blueprint_evidence'
const 提交名 = 'submit_blueprint_draft'

export const 是图纸大师 = 节 => 节?.类型 === '专家' && 节.专家 === 图纸大师名 && !节.隐藏
export const 图纸大师允许工具 = 名 => 名 === 读取名 || 名 === 提交名 || 名 === 'ask_user_question'

// Studio 持有产物和会话投影，宿主只向已经核对过的项目会话提供只读查询。
let 证据服务 = null
export function 接图纸大师证据(服务) {
  证据服务 = 服务
  return () => { if (证据服务 === 服务) 证据服务 = null }
}

const 文字段 = (maxLength, description) => ({ type: 'string', minLength: 1, maxLength, description })
const 读参数 = { type: 'object', additionalProperties: false, properties: { id: 文字段(200, '已列出的项目来源编号。省略时读取项目概览。') } }
const 提交参数 = {
  type: 'object', additionalProperties: false, required: ['name', 'summary', 'nodes'], properties: {
    name: 文字段(40, '这张可复用图纸的名字。'),
    summary: 文字段(200, '一句话说明适用情境和希望取得的结果。'),
    nodes: { type: 'array', minItems: 1, maxItems: 24, items: {
      type: 'object', additionalProperties: false, required: ['key', 'name', 'description'], properties: {
        key: 文字段(60, '图内唯一的短标识。'), name: 文字段(60, '岗位或工作阶段名。'),
        description: 文字段(1800, '目标、必要输入、交付对象和需要用户判断的地方。'),
        after: 文字段(60, '上一级的 key。根节点省略。'),
        parallelGroup: 文字段(60, '共享下一层的一组并行节点写同一组名；单独节点省略。'),
      },
    } },
    evidence: { type: 'array', maxItems: 16, items: 文字段(200, '实际读到的项目来源编号。') },
    unverified: { type: 'array', maxItems: 8, items: 文字段(240, '留给预览确认的未验证交接或做法。') },
  },
}

function 文(值, 名, 上限) {
  const 字 = typeof 值 === 'string' ? 值.trim() : ''
  if (!字 || 字.length > 上限 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(字)) throw new Error(`${名}须为 1 到 ${上限} 字的文字`)
  return 字
}

function 文列表(值, 名, 个数, 上限) {
  if (值 === undefined) return []
  if (!Array.isArray(值) || 值.length > 个数) throw new Error(`${名}最多 ${个数} 项`)
  return [...new Set(值.map(项 => 文(项, 名, 上限)))]
}

function 图内键(值, 名) {
  const 键 = 文(值, 名, 60)
  if (!/^[\p{L}\p{N}_-]+$/u.test(键)) throw new Error(`${名}只使用文字、数字、下划线或短横线`)
  return 键
}

export function 存提炼图纸(库, 编号, 参数, 有效来源) {
  if (!是图纸大师(节点Of(库, 编号))) throw new Error('只有本项目中可见的图纸大师能提交图纸草稿')
  const 名字 = 认模板名(文(参数?.name, '图纸名称', 40))
  const 一句 = 文(参数?.summary, '适用情境', 200)
  if (!Array.isArray(参数.nodes) || 参数.nodes.length < 1 || 参数.nodes.length > 24) throw new Error('图纸需要 1 到 24 个节点')
  const 节点们 = 规整节点们(参数.nodes.map(项 => ({
    key: 图内键(项?.key, '节点标识'), name: 文(项.name, '岗位名', 60), description: 文(项.description, '岗位交接说明', 1800),
    ...(项.after == null ? {} : { after: 图内键(项.after, '上游标识') }),
    ...(项.parallelGroup == null ? {} : { parallelGroup: 图内键(项.parallelGroup, '并行组标识') }),
  })))
  const 来源 = 文列表(参数.evidence, '项目来源', 16, 200)
  if (来源.some(id => !有效来源.has(id))) throw new Error('项目来源中有未读取的编号，请使用项目证据工具返回的编号')
  const 待验证 = 文列表(参数.unverified, '待验证事项', 8, 240)
  const 草稿 = { id: randomUUID(), 名字, 一句, 节点们, 来源, 待验证, 节点: 编号 }
  事务(库, () => {
    记项目信息(库, 草稿键(草稿.id), JSON.stringify(草稿))
    记项目信息(库, 最新草稿键, 草稿.id)
  })
  return 草稿
}

export function 读提炼图纸(库, id = 项目信息(库, 最新草稿键)) {
  return 草稿号有效(id) ? JSON.parse(项目信息(库, 草稿键(id)) ?? 'null') : null
}

export function 图纸大师工具们(定义) {
  let 来源们 = null
  return [
    定义(读取名, 读参数, async ({ 根, 节点 }, { id }) => {
      const 库 = 开信息库(根)
      if (!库 || !是图纸大师(节点Of(库, 节点.编号)) || !证据服务) throw new Error('当前图纸大师会话的项目证据服务不可用')
      if (id !== undefined) {
        if (!来源们?.has(id)) throw new Error('请先读取项目概览，再使用它列出的来源编号')
        return JSON.stringify(await 证据服务.读(根, 节点.编号, id))
      }
      const { 概览, 来源 } = await 证据服务.概览(根, 节点.编号)
      来源们 = new Set(来源)
      return JSON.stringify(概览)
    }, '读取当前项目的只读概览与来源索引，或查阅其中一条来源。'),
    定义(提交名, 提交参数, ({ 根, 节点 }, 参数) => {
      if (!来源们) throw new Error('请先读取当前项目概览，再提交图纸草稿')
      const 草稿 = 存提炼图纸(开信息库(根), 节点.编号, 参数, 来源们)
      return `图纸草稿「${草稿.名字}」已生成。可在当前项目工具栏选择「打开图纸草稿」，预览、编辑并保存为模板。`
    }, '提交一次独立的可编辑图纸草稿，由用户在当前项目中打开和保存。'),
  ]
}
