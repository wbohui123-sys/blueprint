import test from 'node:test'
import assert from 'node:assert/strict'
import { 豆包数据目录, 豆包程序路径, 解析豆包登录状态 } from './src/外部agent/DoubaoWork.js'
import { ACP配置模型目录, ACP配置模型 } from './src/外部agent/ACP模型.js'

test('豆包 CLI 使用系统应用数据目录和原生程序位置', () => {
  const mac = { 平台: 'darwin', 用户目录: '/Users/worker', 环境: {} }
  assert.equal(豆包数据目录(mac), '/Users/worker/Library/Application Support/doubao_cli')
  assert.equal(豆包程序路径(mac), '/Users/worker/Library/Application Support/doubao_cli/app/current/doubao')

  const windows = { 平台: 'win32', 用户目录: 'C:\\Users\\Worker', 环境: { LocalAppData: 'D:\\User Data' } }
  assert.equal(豆包数据目录(windows), 'D:\\User Data\\doubao_cli')
  assert.equal(豆包程序路径(windows), 'D:\\User Data\\doubao_cli\\app\\current\\doubao.exe')
  assert.equal(豆包数据目录({ ...windows, 环境: {} }), 'C:\\Users\\Worker\\AppData\\Local\\doubao_cli')

  const linux = { 平台: 'linux', 用户目录: '/home/worker', 环境: {} }
  assert.equal(豆包数据目录(linux), '/home/worker/.local/share/doubao_cli')
  assert.equal(豆包程序路径({ ...linux, 环境: { XDG_DATA_HOME: '/var/test/data' } }), '/var/test/data/doubao_cli/app/current/doubao')
  assert.equal(豆包数据目录({ ...linux, 环境: { XDG_DATA_HOME: 'relative' } }), null)
  assert.equal(豆包程序路径({ ...linux, 平台: 'freebsd' }), null)
})

test('豆包 CLI 的未登录状态与设备注册等异常分开', () => {
  assert.deepEqual(解析豆包登录状态({ code: 0, stdout: '登录成功' }), { 登录: true, 说明: '登录成功' })
  assert.equal(解析豆包登录状态({ code: 4 }).登录, false)
  assert.equal(解析豆包登录状态({ code: 4, stderr: 'login_required: 需要登录' }).登录, false)
  assert.deepEqual(解析豆包登录状态({ code: 1, stderr: 'auth_unavailable: 设备注册失败' }), { 登录: null, 说明: 'auth_unavailable: 设备注册失败' })
  assert.equal(解析豆包登录状态({ code: 0, 超时: true }).登录, null)
  assert.equal(解析豆包登录状态({ code: -1, 出错: 'ENOENT' }).登录, null)
})

test('豆包原生 ACP 的权限选项、模型和推理强度适用通用 ACP 模型协议', async () => {
  let model = 'base', effort = 'low'
  const 配置 = () => [
    { id: '_permissions', name: 'Permissions', type: 'select', currentValue: 'ask_always', options: [{ value: 'ask_always', name: 'Always ask' }] },
    { id: 'model', category: 'model', type: 'select', currentValue: model, options: [{ value: 'base' }, { value: 'advanced' }] },
    { id: 'effort', category: 'thought_level', type: 'select', currentValue: effort, options: [{ value: 'low' }, { value: 'high' }] },
  ]
  const 会话 = { sessionId: 'doubao-session', configOptions: 配置() }
  const 调用们 = []
  const 连接 = { 请: async (方法, 参数) => {
    调用们.push(参数)
    assert.equal(方法, 'session/set_config_option')
    assert.equal(参数.sessionId, 会话.sessionId)
    if (参数.configId === 'model') model = 参数.value
    else if (参数.configId === 'effort') effort = 参数.value
    else assert.fail('不应设置原生权限选项')
    return { configOptions: 配置() }
  } }
  const { 模型们, 档们 } = ACP配置模型目录(会话)
  assert.deepEqual(模型们.map(模型 => 模型.id), ['base', 'advanced'])
  assert.deepEqual(档们, ['low', 'high'])
  const 更新后 = await ACP配置模型(连接, 会话, { model: 'advanced', effort: 'high' })
  assert.deepEqual(ACP配置模型目录(更新后).当前, { model: 'advanced', effort: 'high' })
  assert.deepEqual(调用们.map(参数 => 参数.configId), ['model', 'effort'])
})
