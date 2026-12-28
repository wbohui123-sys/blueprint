import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { 官方服务, 官方程序, 执行官方CLI, 安装官方CLI, 已安装 } from './官方媒体CLI.js'

const ns = 'blueprint-media'
const descriptor = ctx => ctx.get('settings')?.describe().find(d => d.ns === ns)
const accounts = ctx => descriptor(ctx)?.value?.accounts || {}
const connection = id => 'member-' + id
const fingerprint = id => {
  if (!id) throw new Error('官方 CLI 未返回账号标识，请重新登录')
  return createHash('sha256').update(String(id)).digest('hex')
}
const text = value => String(value ?? '').slice(0, 100)
const kinds = { text_to_image: 'image', image_to_image: 'image', text_to_video: 'video', image_to_video: 'video', omni_ref_video: 'video', text_to_audio: 'audio' }
const klingFlags = ['aspectRatio','imgResolution','duration','resolution','enableAudio','mode','sound','keepOriginalSound','voice','negativePrompt']
const camel = key => key.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase())
const authArgs = ['auth', 'account']

function collect(models, row, kind, modes, params) {
  const id = text(row.model)
  if (!id || !modes.length) return
  const operation = kind + '.generate'
  let model = models.find(m => m.id === id && m.operations.includes(operation))
  if (!model) {
    model = { id, name: text(row.displayName || row.alias || id), operations: [operation], modes: [], params: [] }
    models.push(model)
  }
  model.modes = [...new Set([...model.modes, ...modes])]
  model.params = [...new Set([...model.params, ...params])]
}

async function inspect(spec, run) {
  const models = []
  if (!spec.jimeng) {
    const who = await run(['who_am_i'])
    const info = await run(['account'])
    const available = who.availableModels || who.available_models || {}
    for (const [mode, kind] of Object.entries(kinds)) {
      const entry = available[mode]
      for (const row of (Array.isArray(entry) ? entry : entry?.models || [])) {
        const flags = (row.arguments || []).map(p => camel(p.name)).filter(key => klingFlags.includes(key))
        collect(models, row, kind, [mode], flags)
      }
    }
    return { owner: fingerprint(who.user?.userId ?? who.user?.user_id), level: text(info.membershipType),
      credits: text(info.availableRemainCredits), models }
  }
  const info = await run(authArgs)
  const types = { image: ['t2i','i2i'], video: ['t2v','first_last_frame','m2v'], audio: ['tts','music'] }
  for (const [kind, supported] of Object.entries(types)) {
    const list = await run(['model','ls','--type',kind,'--refresh']).catch(() => null)
    for (const row of list?.items || []) {
      const modes = (row.modes || []).map(m => m.name)
      collect(models, row, kind, modes.length ? supported.filter(m => modes.includes(m)) : supported,
        kind === 'audio' ? ['mode','voiceId','scenario','duration'] : ['mode','ratio','resolution',...(kind === 'video' ? ['duration'] : [])])
    }
  }
  return { owner: fingerprint(info.userId), level: text(info.vipLevel || (info.isVip ? '会员' : '普通用户')),
    credits: text(info.availableCredits ?? info.credits?.available), models }
}

// 授权过程跨多次界面轮询。只保存可用模型、消费授权和账号指纹，不把登录结果写进项目。
export function 会员管理(ctx, { execute = 执行官方CLI, install = 安装官方CLI, installed = 已安装 } = {}) {
  const tasks = new Map()
  let writes = Promise.resolve()
  const save = (id, value) => {
    const next = writes.then(() => {
      const settings = ctx.get('settings'), current = descriptor(ctx)
      if (!current || !settings.writable) throw new Error('媒体设置只读或未加载')
      const path = ['accounts', id]
      return settings.mutate(ns, [value ? { op: 'set', path, value } : { op: 'unset', path }], current.revision)
    })
    writes = next.catch(() => {})
    return next
  }
  function state(id) {
    const item = accounts(ctx)[id], task = tasks.get(id)
    return { id, connected: !!item, ...(item && { credits: item.credits, level: item.level, updated: item.updated,
      count: item.models.length, ceiling: item.ceiling, models: item.models.map(m => m.id) }),
      phase: task?.phase || '', error: task?.error || '', url: task?.url || '', userCode: task?.userCode || '' }
  }
  async function work(id, action, ceiling, task) {
    const spec = 官方程序(id)
    const old = accounts(ctx)[id]
    const run = (args, opts) => execute(spec, args, { signal: task.controller.signal, ...opts })
    if (action === 'disconnect') {
      if (old) await save(id, null)
      if (await installed(spec)) await run(spec.jimeng ? ['auth','logout'] : ['logout']).catch(() => {
        throw new Error('已断开 Blueprint，官方 CLI 退出未确认，可重试退出')
      })
      return
    }
    if (action === 'limit') {
      if (!spec.jimeng || !old) throw new Error('请先连接即梦')
      await save(id, { ...old, ceiling })
      return
    }
    if (!await installed(spec)) {
      task.phase = 'install'
      await install(spec)
    }
    task.controller.signal.throwIfAborted()
    if (action === 'login') {
      task.phase = 'login'
      if (spec.jimeng) {
        const auth = await run(['auth','login'])
        if (auth.status === 'authorization_required') {
          const challenge = auth.challenge
          const url = new URL(challenge.verificationUriComplete || challenge.verificationUri)
          if (url.protocol === 'https:') task.url = url.href
          if (!challenge.verificationUriComplete) task.userCode = text(challenge.userCode)
          const wait = await run(['auth','wait','--device-code',challenge.deviceCode,'--timeout','5m'], { timeout: 310000 })
          if (wait.status !== 'logged_in') throw new Error('即梦授权未完成')
        } else if (auth.status !== 'logged_in') throw new Error('请重新登录即梦')
        await run(['space','use','personal'])
      } else await run(['login'], { timeout: 320000, onURL: url => { task.url = url } })
    }
    task.phase = 'check'
    task.url = task.userCode = ''
    const info = await inspect(spec, run)
    if (!info.models.length) throw new Error('未取得可用模型，请检查会员权限和网络后重试')
    if (action === 'refresh' && info.owner !== old?.owner) throw new Error('账号已变更，请断开并重新授权')
    task.controller.signal.throwIfAborted()
    await save(id, { ...info, updated: Date.now(), ...(spec.jimeng ? { ceiling: action === 'refresh' ? old.ceiling : ceiling } : {}) })
  }
  return async ({ id, action, ceiling }) => {
    if (!Object.hasOwn(官方服务, id)) throw new Error('未知会员服务')
    if (action === 'state') return state(id)
    const previous = tasks.get(id)
    if (action === 'cancel') {
      if (previous?.phase === 'login') previous.controller.abort()
      return state(id)
    }
    if (previous?.phase) return state(id)
    if (!['login','refresh','limit','disconnect'].includes(action)) throw new Error('未知会员操作')
    if (action === 'login' && accounts(ctx)[id]) throw new Error('请先断开当前账号')
    if (action === 'refresh' && !accounts(ctx)[id]) throw new Error('请先登录')
    if (id === 'jimeng-cn' && ['login','limit'].includes(action) && !(Number.isSafeInteger(ceiling) && ceiling > 0)) throw new Error('请设定即梦单次积分上限，填写正整数')
    const task = { phase: 'check', controller: new AbortController() }
    tasks.set(id, task)
    void work(id, action, ceiling, task).catch(e => {
      task.error = task.controller.signal.aborted ? '已取消登录' : e.message
    }).finally(() => { task.phase = task.url = task.userCode = '' })
    return state(id)
  }
}

export function 会员连接(ctx, name) {
  const id = Object.keys(官方服务).find(key => connection(key) === name)
  const item = id && accounts(ctx)[id]
  return item && { ...item, id, api: 'official-cli', name: 官方服务[id] }
}

export function 会员目录(ctx) {
  return Object.keys(官方服务).flatMap(id => {
    const profile = 会员连接(ctx, connection(id))
    if (!profile) return []
    return profile.models.map(m => ({
      provider: profile.name, connection: connection(id), protocol: profile.api, model: m.id, name: m.name,
      operations: m.operations, defaults: {}, modes: m.modes, options: m.params,
      description: (profile.ceiling ? '即梦个人积分，单次上限 ' + profile.ceiling + '。' : '可灵会员灵感值，参考文件将上传可灵。') +
        '按输入自动选择模式，可用 options.' + (profile.ceiling ? 'mode' : 'tool') + ' 指定。提交后用 status 查询原 job。'
    }))
  })
}

function remoteID(value) {
  if (typeof value !== 'string' || !/^[^\s\0-][^\s\0]{0,2047}$/.test(value)) throw new Error('官方任务或素材编号无效')
  return value
}
const failed = state => /^(fail(ed|ure)?|rejected|cancelled|canceled|error|expired|denied)$/i.test(state)
const done = state => /^(completed|partial_completed|success|succeed|succeeded|finished)$/i.test(state)
function terminal(job, message) {
  job.terminalError = message
  throw new Error(message)
}
function flags(options, keys, omit, jimeng) {
  const args = []
  for (const [key, value] of Object.entries(options)) {
    if (key === omit) continue
    if (!keys.includes(key) || !['number','boolean','string'].includes(typeof value) || String(value).includes('\0'))
      throw new Error('不支持此参数，请按 media_catalog 的 options 填写：' + text(key))
    args.push('--' + (jimeng && key === 'voiceId' ? 'voice-id' : key) + '=' + value)
  }
  return args
}

async function submit({ profile, job, prompt, input, options, run, spec, dir, saveReceipt }) {
  const kind = job.operation.split('.')[0], jimeng = spec.jimeng
  const model = profile.models.find(m => m.id === job.model && m.operations.includes(job.operation))
  const images = input.every(f => f.mimeType.startsWith('image/'))
  const has = !!input.length
  if (kind === 'image' && !images) throw new Error('参考生图仅支持图片文件')
  const files = []
  for (const [i, file] of input.entries()) {
    const ext = file.mimeType.split('/')[1].replace('jpeg','jpg').replace('quicktime','mov').replace('mpeg','mp3')
    if (!/^[a-z0-9]+$/i.test(ext)) throw new Error('不支持的参考素材格式')
    const path = join(dir, '参考素材-' + (i + 1) + '.' + ext)
    await writeFile(path, file.data, { mode: 0o600 })
    files.push(path)
  }
  if (!jimeng) {
    const tool = options.tool ?? (kind === 'image' ? (has ? 'image_to_image' : 'text_to_image')
      : kind === 'audio' ? 'text_to_audio' : !has ? 'text_to_video'
      : images && files.length <= 2 && model.modes.includes('image_to_video') ? 'image_to_video' : 'omni_ref_video')
    if (!Object.hasOwn(kinds, tool) || kinds[tool] !== kind || !model.modes.includes(tool)) throw new Error('当前模型不支持此可灵模式，请核对目录')
    if (tool.startsWith('text_') && has || !tool.startsWith('text_') && !has || tool === 'image_to_video' && (!images || files.length > 2))
      throw new Error('参考素材与可灵生成方式不符')
    const args = [tool,'--model',job.model,'--prompt=' + prompt,...flags(options,klingFlags,'tool',false)]
    files.forEach((file, i) => args.push('--' + (tool === 'image_to_video' && i === 1 ? 'tailImage' : input[i].mimeType.split('/')[0]),file))
    job.requestSentAt = new Date().toISOString()
    await saveReceipt()
    const result = await run(args)
    job.remoteId = remoteID(result.generationId ?? result.generation_id)
    if (Number.isFinite(result.creditsConsumed)) job.usage = { credits: result.creditsConsumed }
  } else {
    if (!Number.isSafeInteger(profile.ceiling) || profile.ceiling < 1) throw new Error('请在 API 页设置即梦单次积分上限')
    const mode = options.mode ?? (kind === 'image' ? (has ? 'i2i' : 't2i')
      : kind === 'audio' ? model.modes[0] : !has ? 't2v'
      : images && files.length <= 2 && model.modes.includes('first_last_frame') ? 'first_last_frame' : 'm2v')
    if (!model.modes.includes(mode) || (['t2i','t2v','music'].includes(mode) && has) ||
        (['i2i','m2v','first_last_frame'].includes(mode) && !has) || (mode === 'first_last_frame' && (!images || files.length > 2)))
      throw new Error('参考素材或当前模型与即梦生成模式不符')
    const args = ['node','create',kind,'--title=' + job.name,'--model',job.model,'--prompt=' + prompt,'--mode',mode,
      ...flags(options,['ratio','duration','resolution','scenario','voiceId'],'mode',true)]
    if (kind !== 'audio') args.push('--count','1')
    if (mode === 'tts' && options.scenario !== 'omni-dubbing' && !options.voiceId) {
      const voices = await run(['voice','ls','--model',job.model])
      const voice = voices.models?.[job.model]?.items?.find(v => v.voiceId)
      if (!voice) throw new Error('请指定即梦音色 voiceId')
      args.push('--voice-id',voice.voiceId)
    }
    const canvas = await run(['canvas','create','Blueprint · ' + job.name,'--project-id',job.id])
    job.canvas = remoteID(canvas.project?.projectId)
    const target = ['--project-id',job.canvas]
    for (const file of files) {
      const ref = await run(['resource','upload','--file',file,...target])
      args.push('--ref','res:' + remoteID(ref.resourceId))
    }
    // 提交前固定 ID。中断后仅对同一画布和 ID 做只读查询。
    job.remoteId = job.id
    job.requestSentAt = new Date().toISOString()
    await saveReceipt()
    const result = await run([...args,...target,'--run','--submit-id',job.remoteId,'--credit-ceiling',String(profile.ceiling)])
    if (failed(result.submission?.state)) terminal(job, '即梦未接受生成任务')
    job.remoteId = remoteID(result.submission?.submitId || job.remoteId)
  }
  job.status = 'queued'
  await saveReceipt()
}

async function poll({ job, spec, run, dir, asset, download }) {
  const id = remoteID(job.remoteId)
  if (!spec.jimeng) {
    const result = await run(['query_tasks',id])
    if (failed(result.status)) terminal(job, '可灵任务已失败或取消')
    if (!done(result.status)) return false
    for (const work of result.works || []) {
      if (failed(work.status)) continue
      const url = work.url || work.audio_mp3 || work.audio_wav
      if (url && url.startsWith('https://')) await download(url)
    }
  } else {
    const target = ['--project-id',remoteID(job.canvas)]
    const result = await run(['operation','status',id,...target])
    if (result.state === 'awaiting_confirmation') terminal(job, '即梦未提交，请在 API 页核对单次上限')
    if (failed(result.state) || failed(result.submissionOutcome) || failed(result.submission?.state)) terminal(job, '即梦任务已失败或取消')
    const resources = result.resources || []
    if (resources.length && resources.every(r => failed(r.state))) terminal(job, '即梦未生成可用资源')
    const ready = resources.filter(r => done(r.state) || (!r.state && done(result.state)))
    if (!ready.length && !done(result.state)) return false
    for (const [i, resource] of ready.entries()) {
      const file = join(dir, '即梦生成作品-' + (i + 1) + '.media')
      const result = await run(['resource','download',remoteID(resource.resourceId),...target,'--output',file])
      if ((await stat(file)).size > 256 * 1024 ** 2) throw new Error('即梦文件超过 256MB')
      await asset(await readFile(file),result.contentType?.split(';')[0])
    }
  }
  return true
}

export async function 会员任务(params, execute = 执行官方CLI) {
  const { profile, job, signal, query, saveReceipt } = params
  if (job.terminalError) throw new Error(job.terminalError)
  if (query && (!job.remoteId || job.owner !== profile.owner)) throw new Error('没有已提交任务或登录账号不匹配')
  const spec = 官方程序(profile.id)
  const run = args => execute(spec, args, { signal })
  const info = await run(spec.jimeng ? ['space','current'] : ['who_am_i'])
  if (spec.jimeng && info.kind?.toLowerCase() !== 'personal') throw new Error('即梦当前并非个人空间，请重新授权')
  const owner = fingerprint(spec.jimeng ? info.userId : info.user?.userId ?? info.user?.user_id)
  if (owner !== profile.owner) throw new Error('会员账号已变更，请在 API 页重新授权')
  job.owner = owner
  const dir = await mkdtemp(join(tmpdir(),'blueprint-会员媒体-'))
  try {
    const ctx = { ...params, run, spec, dir }
    if (query) {
      if (await poll(ctx)) return null
    } else {
      await submit(ctx)
    }
    return { job: job.id, status: query ? 'processing' : 'queued', files: [], ...(job.usage && { usage: job.usage }) }
  } catch (error) {
    if (/^即梦未扣费/.test(error.message)) job.terminalError = error.message
    throw error
  } finally { await rm(dir, { recursive: true, force: true }).catch(() => {}) }
}
