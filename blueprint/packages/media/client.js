window.__ModuleLoader__.load({
  id: "@blueprint/media",
  factory: (require) => {
    // 旧「管理 API」原件（viewer/connections.js）由 生成.mjs 原样嵌在这里。它只认全局的
    // document、window、location、fetch，这四样由参数换成本页签自己的一份。
    function 旧连接界面(document, window, location, fetch) {
/* API 管理界面：只保留当前弹窗的草稿，Key 不写入浏览器存储。 */
(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  const trashIcon = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>'
  const state = { data: null, draft: null, selected: null, busy: false, dirty: false, discovered: [], returnFocus: null }
  const dialog = document.createElement('dialog')
  dialog.id = 'api-dialog'; dialog.setAttribute('aria-labelledby', 'api-title')
  dialog.innerHTML = `<div class="api-shell"><header class="api-header"><div class="api-heading"><h2 id="api-title">${esc(译('API 连接'))}</h2><div class="api-muted">${esc(译('管理对话、图片、视频、音频服务'))}</div></div><button type="button" class="api-primary" data-action="new">${esc(译('＋ 添加连接'))}</button><button type="button" class="api-close" data-action="close" aria-label="${esc(译('关闭 API 管理'))}">×</button></header><div class="api-workspace"><aside class="api-sidebar"><div class="api-sidebar-top"><label for="api-search">${esc(译('已添加的 API'))}</label><input id="api-search" class="api-search" type="search" placeholder="${esc(译('搜索连接'))}" aria-label="${esc(译('搜索 API 连接'))}"></div><div class="api-connections" id="api-connections"></div><div class="api-side-note">${esc(译('连接配置全局共用，所有项目的节点都能按任务调用。'))}</div></aside><main class="api-main"><div class="api-content" id="api-content"></div><footer class="api-footer"><div class="api-status" id="api-status" role="status" aria-live="polite"></div><div id="api-actions"></div></footer></main></div></div>`
  document.body.append(dialog)
  const $ = id => document.getElementById(id)
  const base = new URL('api/connections', location.href).pathname
  async function request(action = '', body) {
    const response = await fetch(base + (action ? '/' + action : ''), {
      method: body ? 'POST' : 'GET', cache: 'no-store',
      ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
    })
    let data
    try { data = await response.json() } catch { throw new Error(译('API 管理服务尚未加载，请重新启动 Blueprint 后刷新页面')) }
    if (!response.ok || !data.ok) throw new Error(data.message || 译('操作失败'))
    return data.value
  }
  function status(message = '', error = false) { $('api-status').textContent = message; $('api-status').dataset.error = String(error) }
  const disabledBefore = new WeakMap()
  function setBusy(busy) {
    state.busy = busy
    dialog.setAttribute('aria-busy', String(busy))
    dialog.querySelectorAll('button:not([data-action="close"]),input,select,textarea').forEach(el => {
      if (busy) { disabledBefore.set(el, el.disabled); el.disabled = true }
      else if (disabledBefore.has(el)) { el.disabled = disabledBefore.get(el); disabledBefore.delete(el) }
    })
  }
  async function run(message, fn) {
    if (state.busy) return
    status(message); setBusy(true)
    try { await fn() } catch (error) { status(error.message, true) } finally { setBusy(false) }
  }
  function notify() { window.dispatchEvent(new CustomEvent('blueprint:apis-updated')) }
  async function load(selected = state.selected, { welcome = false } = {}) {
    state.data = await request(); state.selected = selected
    paintSidebar()
    if (welcome) { state.selected = null; state.draft = null; welcomeView(); return }
    const provider = state.data.providers.find(p => p.id === selected)
    if (provider) edit(provider)
    else { state.selected = null; state.draft = null; welcomeView() }
  }
  function paintSidebar() {
    const search = $('api-search').value.toLowerCase()
    const providers = (state.data?.providers || []).filter(p => `${p.id} ${p.name}`.toLowerCase().includes(search))
    $('api-connections').innerHTML = providers.map(p => {
      const isDefault = state.data.default?.provider === p.id
      const reason = deletionReason(p)
      return `<div class="api-connection-card" data-selected="${state.selected === p.id}"><button type="button" class="api-connection" data-provider="${esc(p.id)}" aria-current="${state.selected === p.id}"><span class="api-connection-name"><i class="api-dot ${p.active && p.key.configured ? '' : 'hollow'}" aria-hidden="true"></i>${esc(p.name)}${isDefault ? '<span class="api-badge">' + esc(译('默认')) + '</span>' : ''}</span><div class="api-connection-detail">${p.kind === 'media' ? 译('多模态 · ') : ''}${esc(译('{n} 个模型', { n: p.models.length }))} · ${p.key.configured ? 译('Key 已配置') : 译('Key 未配置')}</div><div class="api-connection-detail api-mono">${esc(p.id)}</div></button><button type="button" class="api-connection-delete" data-action="delete" data-delete-provider="${esc(p.id)}" aria-label="${esc(译('删除 {name} API 连接', { name: p.name }))}" title="${esc(reason || 译('删除 {name}', { name: p.name }))}"${!p.deletable || p.editable === false ? ' disabled' : ''}>${trashIcon}</button></div>`
    }).join('') || '<div class="api-muted" style="padding:15px">' + esc(译('没有匹配的连接')) + '</div>'
  }
  function deletionReason(p) {
    return p.editable === false ? 译('配置只读，不能删除') : ''
  }
  function welcomeView() {
    const presets = state.data?.presets || []
    $('api-content').innerHTML = `<div class="api-welcome"><div class="api-welcome-mark" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 2v5m8-5v5M6 7h12v3a6 6 0 0 1-12 0V7zm6 9v6"/></svg></div><h3>${esc(译('把多模态服务接入 Blueprint'))}</h3><p>${esc(译('添加图片、视频、音频的生成或理解服务，填写地址与 Key，再添加模型。保存后由节点按任务自主调用。'))}</p><div class="api-preset-grid">${presets.map(p => `<button type="button" class="api-preset" data-preset="${esc(p.id)}">${esc(p.name)}<small>${esc(p.baseURL || 译('兼容 OpenAI 或 Anthropic 的接口'))}</small></button>`).join('')}</div></div>`
    $('api-actions').innerHTML = '<button type="button" data-action="refresh">' + esc(译('刷新连接')) + '</button>'
    status(译('{n} 个连接 · Key 保存在本机凭据存储，不回传到页面', { n: state.data?.providers.length || 0 }))
  }
  function abandon() {
    if (state.busy) return false
    return !state.dirty || window.confirm(译('放弃当前未保存的连接修改？'))
  }
  function edit(p) {
    state.selected = p.id; state.dirty = false; state.discovered = []
    state.draft = { ...p, existing: true, apiKey: '', models: p.models.map(m => ({ ...m, ...(m.operations ? {operations:[...m.operations]} : {}) })) }
    paintSidebar(); renderForm()
    $('api-content').scrollTop = 0
    status(p.error || (p.kind === 'media' ? 译('已保存的媒体服务供所有项目按任务自主调用') : p.projects.length ? 译('{n} 个项目正在使用此连接', { n: p.projects.length }) : 译('保存修改后，后续模型请求使用新配置')))
  }
  function create(presetId = 'custom') {
    const preset = state.data.presets.find(p => p.id === presetId) || state.data.presets.at(-1)
    const suggested = preset.id === 'custom' ? 'my-api' : preset.id === 'local' ? 'local-api' : preset.id
    let id = suggested, n = 2
    while (state.data.providers.some(p => p.id === id)) id = suggested + '-' + n++
    state.selected = null; state.discovered = []; state.dirty = false
    state.draft = { id, name: preset.name, baseURL: preset.baseURL, api: preset.api, kind:preset.kind || 'chat', apiKey: '', existing: false, native: false, preset: preset.id, models: presetModels(preset), key: { configured: false }, editable: state.data.writable, defaultContextWindow: '', defaultMaxTokens: '' }
    paintSidebar(); renderForm()
    status(state.draft.models.length ? 译('已填入模板模型，确认用途并填写 Key 后保存') : 译('填写连接信息后，获取模型或手动添加模型 ID'))
    $('api-name').focus()
  }
  function presetModels(preset) {
    return (preset.models || []).map(m=>({...m,operations:[...(m.operations || [])],defaults:typeof m.defaults === 'string' ? m.defaults : JSON.stringify(m.defaults || {},null,2)}))
  }
  function field(label, id, value, { hint = '', type = 'text', readonly = false, placeholder = '', mono = false } = {}) {
    return `<div class="api-field"><label for="${id}">${label}</label><input id="${id}" type="${type}" value="${esc(value)}" ${readonly ? 'readonly' : ''} ${mono ? 'class="api-mono"' : ''} placeholder="${esc(placeholder)}" ${type === 'number' ? 'min="1" max="10000000"' : ''}>${hint ? `<div class="api-hint">${hint}</div>` : ''}</div>`
  }
  function renderForm() {
    const d = state.draft
    if (!d) return
    if (d.kind === 'media') { renderMediaForm(); return }
    const readonly = d.editable === false
    const nativeNotice = d.native ? '<div class="api-notice">' + esc(译('这是 Blueprint 的内置 DeepSeek 连接。已有配置会保留；填写新 Key 可替换当前连接使用的 Key。')) + '</div>' : ''
    $('api-content').innerHTML = `<form id="api-form"><div class="api-form-title"><h3>${d.existing ? esc(d.name) : 译('添加 API 连接')}</h3>${d.existing ? `<button type="button" class="api-small api-danger" data-action="delete"${!d.deletable || readonly ? ` disabled title="${esc(deletionReason(d))}"` : ''}>${trashIcon}${esc(译('删除此 API'))}</button>` : ''}</div><div id="api-delete-host"></div>${nativeNotice}${!d.existing ? `<div class="api-field"><label for="api-preset">${esc(译('服务商模板'))}</label><select id="api-preset">${presetOptions(d.preset)}</select></div>` : ''}<div class="api-grid">${field(译('连接名称'), 'api-name', d.name, { readonly: d.native, placeholder: 译('例如：我的 OpenAI') })}${field(译('连接标识'), 'api-id', d.id, { readonly: d.existing, hint: d.existing ? 译('保存后保持固定，供项目引用') : 译('小写字母、数字与连字符'), mono: true })}</div>${field(译('API 地址'), 'api-url', d.baseURL, { placeholder: 'https://api.example.com/v1', mono: true, hint: 译('填写服务商提供的基础地址，不包含 /chat/completions 或 /responses。') })}<div class="api-field"><label for="api-protocol">${esc(译('接口协议'))}</label><select id="api-protocol"${d.native ? ' disabled' : ''}>${[['openai-completions', 译('OpenAI Chat Completions · 通用兼容接口')], ['openai-responses', 'OpenAI Responses'], ['anthropic-messages', 'Anthropic Messages']].map(([id, name]) => `<option value="${id}"${id === d.api ? ' selected' : ''}>${name}</option>`).join('')}</select></div><div class="api-field"><label for="api-key">API Key ${d.key?.configured ? '<span class="api-muted">' + esc(译('· 已配置')) + '</span>' : ''}</label><div class="api-key-wrap"><input id="api-key" type="password" class="api-mono" autocomplete="new-password" spellcheck="false" value="${esc(d.apiKey)}" placeholder="${d.key?.configured ? 译('留空保留现有 Key，填写则替换') : 译('填写 API Key；本地无认证服务可留空')}"><button type="button" class="api-key-eye" data-action="show-key" aria-label="${esc(译('显示 API Key'))}">${esc(译('显示'))}</button></div><div class="api-hint">${d.key?.configured ? esc(译('当前来源：{source}。', { source: d.key.source === 'environment' || /env/i.test(d.key.source) ? 译('环境配置') : 译('本机凭据存储') })) : ''}${esc(译('Key 只用于本机保存和所选 API 的请求，不写入浏览器存储。'))}</div></div><section class="api-section"><div class="api-section-heading"><h4>${esc(译('模型'))} <span class="api-muted" id="api-model-count"></span></h4><button type="button" class="api-small" data-action="discover">${esc(译('获取模型'))}</button><button type="button" class="api-small" data-action="add-model">${esc(译('＋ 手动添加'))}</button></div><div id="api-picker-host"></div><div class="api-models" id="api-models"></div></section>${!d.native ? `<details class="api-advanced"><summary>${esc(译('高级选项'))}</summary><div class="api-grid">${field(译('默认上下文长度'), 'api-context', d.defaultContextWindow, { type: 'number', placeholder: 译('由模型目录决定'), hint: 译('仅作为未声明模型容量时的默认值') })}${field(译('默认最大输出'), 'api-output', d.defaultMaxTokens, { type: 'number', placeholder: 译('由模型目录决定'), hint: 译('单位为 token，按接口实际限制填写') })}</div></details>` : ''}${d.existing ? '<div class="api-saved-actions"><select id="api-use-model" aria-label="' + esc(译('要使用的模型')) + '"></select><button type="button" class="api-small" data-action="default">' + esc(译('设为新项目默认')) + '</button><button type="button" class="api-small" data-action="apply" id="api-apply-current">' + esc(译('用于当前项目')) + '</button></div>' : ''}</form>`
    $('api-actions').innerHTML = `<button type="button" data-action="cancel-edit">${d.existing ? 译('还原修改') : 译('取消')}</button><button type="button" data-action="test" title="${esc(译('发送少量 token 的真实模型请求'))}">${esc(译('测试连接'))}</button><button type="button" class="api-primary" data-action="save" ${readonly ? 'disabled data-readonly="true"' : ''}>${d.existing ? 译('保存修改') : 译('保存连接')}</button>`
    paintModels()
    if (d.existing) {
      const sel = $('api-use-model')
      sel.innerHTML = d.models.map(m => `<option value="${esc(m.id)}">${esc(m.name || m.id)}</option>`).join('')
      if (state.data.default?.provider === d.id && d.models.some(m => m.id === state.data.default.model)) sel.value = state.data.default.model
      const hasCurrent = !!window.BlueprintAPI?.currentProject?.()
      $('api-apply-current').hidden = !hasCurrent
    }
  }
  function presetOptions(selected) {
    return [['chat',译('对话模型')],['media',译('图片、视频、音频')]].map(([kind,label])=>`<optgroup label="${label}">${state.data.presets.filter(p=>(p.kind || 'chat') === kind).map(p=>`<option value="${esc(p.id)}"${p.id === selected ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</optgroup>`).join('')
  }
  function renderMediaForm() {
    const d=state.draft, readonly=d.editable === false
    $('api-content').innerHTML=`<form id="api-form"><div class="api-form-title"><h3>${d.existing ? esc(d.name) : 译('添加多模态 API')}</h3>${d.existing ? `<button type="button" class="api-small api-danger" data-action="delete"${readonly ? ' disabled' : ''}>${trashIcon}${esc(译('删除此 API'))}</button>` : ''}</div><div id="api-delete-host"></div><div class="api-notice">${esc(译('保存后，各节点可以根据任务自主选择这里的图片、视频、音频服务。生成的文件会保存到当前项目。'))}</div>${!d.existing ? `<div class="api-field"><label for="api-preset">${esc(译('服务商模板'))}</label><select id="api-preset">${presetOptions(d.preset)}</select></div>` : ''}<div class="api-grid">${field(译('连接名称'),'api-name',d.name,{placeholder:译('例如：我的图片服务')})}${field(译('连接标识'),'api-id',d.id,{readonly:d.existing,mono:true,hint:译('供节点识别这项媒体服务')})}</div>${field(译('API 地址'),'api-url',d.baseURL,{mono:true,placeholder:译('服务商提供的基础地址')})}<div class="api-field"><label for="api-protocol">${esc(译('服务接口'))}</label><select id="api-protocol">${state.data.mediaProtocols.map(p=>`<option value="${esc(p.id)}"${d.api === p.id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select><div id="api-media-hint" class="api-hint">${esc(state.data.mediaProtocols.find(p=>p.id === d.api)?.hint)}</div></div><div class="api-field"><label for="api-key">API Key ${d.key?.configured ? '<span class="api-muted">' + esc(译('· 已配置')) + '</span>' : ''}</label><div class="api-key-wrap"><input id="api-key" type="password" class="api-mono" autocomplete="new-password" spellcheck="false" value="${esc(d.apiKey)}" placeholder="${d.key?.configured ? 译('留空保留现有 Key') : 译('填写 API Key')}"><button type="button" class="api-key-eye" data-action="show-key">${esc(译('显示'))}</button></div><div class="api-hint">${esc(译('Key 保存在本机凭据存储，节点通过服务调用，不会取得 Key。'))}</div></div><section class="api-section"><div class="api-section-heading"><h4>${esc(译('媒体模型'))} <span class="api-muted" id="api-model-count"></span></h4><button type="button" class="api-small" data-action="discover"${d.api === 'fal-queue' ? ' disabled' : ''}>${esc(译('获取模型'))}</button><button type="button" class="api-small" data-action="add-model">${esc(译('＋ 手动添加'))}</button></div><div id="api-picker-host"></div><div id="api-models" class="api-models"></div></section></form>`
    $('api-actions').innerHTML=`<button type="button" data-action="cancel-edit">${d.existing ? 译('还原修改') : 译('取消')}</button><button type="button" data-action="test">${esc(译('检查配置'))}</button><button type="button" class="api-primary" data-action="save"${readonly ? ' disabled data-readonly="true"' : ''}>${d.existing ? 译('保存修改') : 译('保存连接')}</button>`
    paintMediaModels()
  }
  function paintMediaModels() {
    const d=state.draft, operations=state.data.mediaProtocols.find(p=>p.id === d.api)?.operations || []
    $('api-model-count').textContent=`· ${d.models.length}`
    if ($('api-media-hint')) $('api-media-hint').textContent=state.data.mediaProtocols.find(p=>p.id === d.api)?.hint || ''
    $('api-models').innerHTML=d.models.map((m,i)=>`<div class="api-model" data-model-index="${i}"><div class="api-model-top"><input data-field="id" class="api-mono" aria-label="${esc(译('模型 {n} ID', { n: i+1 }))}" placeholder="${esc(译('服务商提供的模型 ID'))}" value="${esc(m.id)}"><button type="button" class="api-model-remove" data-action="remove-model" data-index="${i}" aria-label="${esc(译('移除模型 {n}', { n: i+1 }))}">×</button></div><fieldset class="api-media-operations"><legend>${esc(译('这个模型能做什么'))}</legend>${operations.map(o=>`<label><input type="checkbox" data-operation="${esc(o)}"${m.operations?.includes(o) ? ' checked' : ''}>${esc(state.data.mediaOperations[o])}</label>`).join('')}</fieldset><details><summary>${esc(译('名称、用途说明与默认参数'))}</summary><div class="api-model-options"><div class="api-field"><label>${esc(译('显示名称'))}</label><input data-field="name" aria-label="${esc(译('模型 {n} 显示名称', { n: i+1 }))}" value="${esc(m.name)}" placeholder="${esc(译('默认使用模型 ID'))}"></div><div class="api-field"><label>${esc(译('用途说明'))}</label><input data-field="description" aria-label="${esc(译('模型 {n} 用途说明', { n: i+1 }))}" value="${esc(m.description)}" placeholder="${esc(译('帮助节点选择，例如：产品图、中文配音'))}"></div></div><div class="api-field"><label>${esc(译('默认参数（可选）'))}</label><textarea data-field="defaults" class="api-mono" aria-label="${esc(译('模型 {n} 默认参数', { n: i+1 }))}" rows="3" placeholder='{"size":"1024x1024"}'>${esc(m.defaults || '{}')}</textarea><div class="api-hint">${esc(译('需要固定尺寸、时长或声音时，可按服务商说明填写。节点调用时可以调整。'))}</div></div></details></div>`).join('') || '<div class="api-empty">' + esc(译('添加媒体模型，并勾选它实际支持的用途。保存后节点会自动发现。')) + '</div>'
  }
  function paintModels() {
    const d = state.draft
    if (d.kind === 'media') { paintMediaModels(); return }
    $('api-model-count').textContent = `· ${d.models.length}`
    $('api-models').innerHTML = d.models.map((m, i) => `<div class="api-model" data-model-index="${i}"><div class="api-model-top"><input data-field="id" aria-label="${esc(译('模型 {n} ID', { n: i + 1 }))}" class="api-mono" placeholder="${esc(译('接口实际使用的模型 ID'))}" value="${esc(m.id)}"><button type="button" class="api-model-remove" data-action="remove-model" data-index="${i}" aria-label="${esc(译('移除模型 {n}', { n: i + 1 }))}">×</button></div><details><summary>${esc(译('名称与模型能力'))}</summary><div class="api-model-options"><div class="api-field"><label>${esc(译('显示名称'))}</label><input data-field="name" aria-label="${esc(译('模型 {n} 显示名称', { n: i + 1 }))}" value="${esc(m.name)}" placeholder="${esc(译('默认使用模型 ID'))}"></div><div class="api-field"><label>${esc(译('上下文长度'))}</label><input data-field="contextWindow" aria-label="${esc(译('模型 {n} 上下文长度', { n: i + 1 }))}" type="number" min="1" value="${esc(m.contextWindow)}" placeholder="${esc(译('使用默认值'))}"></div><div class="api-field"><label>${esc(译('最大输出 token'))}</label><input data-field="maxTokens" aria-label="${esc(译('模型 {n} 最大输出', { n: i + 1 }))}" type="number" min="1" value="${esc(m.maxTokens)}" placeholder="${esc(译('使用默认值'))}"></div>${!d.native ? `<div class="api-field"><label>${esc(译('图片输入'))}</label><select data-field="input" aria-label="${esc(译('模型 {n} 图片输入', { n: i + 1 }))}">${[['auto', 译('继承默认能力')], ['text', 译('不接收图片')], ['image', 译('文本与图片')]].map(([k, v]) => `<option value="${k}"${(m.input || 'auto') === k ? ' selected' : ''}>${v}</option>`).join('')}</select></div><div class="api-field"><label>${esc(译('思考档位'))}</label><select data-field="reasoning" aria-label="${esc(译('模型 {n} 思考档位', { n: i + 1 }))}">${[['auto', 译('继承默认能力')], ['off', 译('无思考档位')], ['on', 译('支持 Low / Medium / High')]].map(([k, v]) => `<option value="${k}"${(m.reasoning || 'auto') === k ? ' selected' : ''}>${v}</option>`).join('')}</select></div>` : ''}</div></details></div>`).join('') || '<div class="api-empty">' + esc(译('还没有模型。可以从接口获取列表，也可以填写服务商提供的模型 ID。')) + '</div>'
  }
  function collect() {
    const d = state.draft
    if (!d || !$('api-form')) return d
    for (const [field, id] of [['name', 'api-name'], ['id', 'api-id'], ['baseURL', 'api-url'], ['api', 'api-protocol'], ['apiKey', 'api-key'], ['defaultContextWindow', 'api-context'], ['defaultMaxTokens', 'api-output']]) {
      if ($(id)) d[field] = $(id).value
    }
    dialog.querySelectorAll('[data-model-index]').forEach(row => {
      const model = d.models[Number(row.dataset.modelIndex)]
      row.querySelectorAll('[data-field]').forEach(input => { model[input.dataset.field] = input.value })
      if (d.kind === 'media') model.operations = [...row.querySelectorAll('[data-operation]:checked')].map(input=>input.dataset.operation)
    })
    return d
  }
  function selectionModel() {
    const selected = $('api-use-model')?.value, models = state.draft?.models || []
    return models.some(m => m.id === selected) ? selected : models.find(m => m.id?.trim())?.id || ''
  }
  function showPicker(models) {
    state.discovered = models
    const existing = new Set(state.draft.models.map(m => m.id))
    $('api-picker-host').innerHTML = `<div class="api-picker"><div class="api-picker-head"><strong>${esc(译('选择要添加的模型 · {n} 个', { n: models.length }))}</strong><button type="button" class="api-small" data-action="picker-all">${esc(译('全选'))}</button><button type="button" class="api-small" data-action="picker-none">${esc(译('清空'))}</button><button type="button" class="api-small" data-action="picker-close">${esc(译('收起'))}</button></div><input class="api-search" id="api-model-search" type="search" placeholder="${esc(译('搜索模型 ID'))}" aria-label="${esc(译('搜索可添加模型'))}"><div class="api-picker-list">${models.map((m, i) => `<label class="api-picker-row" data-search="${esc(`${m.id} ${m.name || ''}`.toLowerCase())}"><input type="checkbox" data-discovered-index="${i}" ${existing.has(m.id) ? 'checked disabled' : ''}><span class="api-mono">${esc(m.id)}</span>${existing.has(m.id) ? '<span class="api-muted">' + esc(译('已添加')) + '</span>' : ''}</label>`).join('')}</div><button type="button" class="api-primary api-small" data-action="picker-add">${esc(译('添加所选模型'))}</button></div>`
  }
  function close() {
    if (!abandon()) return
    dialog.close()
  }
  async function open() {
    if (dialog.open) return
    state.returnFocus = document.activeElement
    if (!dialog.open) dialog.showModal()
    $('api-content').innerHTML = '<div class="api-muted">' + esc(译('正在读取连接…')) + '</div>'
    $('api-actions').innerHTML = '<button type="button" data-action="refresh">' + esc(译('重新读取')) + '</button>'; status('')
    await run(译('正在读取连接…'), () => load(null, { welcome: true }))
    $('api-search').focus()
  }
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close() }
  })
  dialog.addEventListener('cancel', event => { event.preventDefault(); close() })
  dialog.addEventListener('close', () => {
    state.draft = null; state.dirty = false; state.discovered = []
    $('api-content').replaceChildren(); $('api-search').value = ''
    state.returnFocus?.focus()
    // 本机配置也可能在弹窗之外更新；返回项目时重新同步模型选择器。
    notify()
  })
  dialog.addEventListener('input', event => {
    if (event.target.id === 'api-search') { paintSidebar(); return }
    if (event.target.id === 'api-model-search') {
      const term = event.target.value.toLowerCase()
      dialog.querySelectorAll('.api-picker-row').forEach(row => { row.hidden = !row.dataset.search.includes(term) })
      return
    }
    if (event.target.closest('#api-form') && event.target.id !== 'api-use-model' && !event.target.closest('#api-picker-host')) state.dirty = true
  })
  dialog.addEventListener('change', event => {
    if (event.target.id === 'api-preset') { collect(); const preset = state.data.presets.find(p => p.id === event.target.value); const kind=preset.kind || 'chat'; if (state.draft.kind !== kind && state.draft.models.length) { status(译('对话和媒体模型用途不同，请通过“添加连接”新建对应连接'),true); event.target.value=state.draft.preset; return }; Object.assign(state.draft, { preset: preset.id, kind, baseURL: preset.baseURL, api: preset.api }); if (!state.draft.models.length) state.draft.models=presetModels(preset); if (!state.draft.name || state.data.presets.some(p => p.name === state.draft.name)) state.draft.name = preset.name; renderForm(); state.dirty = true }
    if (event.target.id === 'api-protocol' && state.draft.kind === 'media') { collect(); const allowed=state.data.mediaProtocols.find(p=>p.id === state.draft.api)?.operations || []; for(const m of state.draft.models) m.operations=(m.operations || []).filter(o=>allowed.includes(o)); paintMediaModels(); dialog.querySelector('[data-action="discover"]').disabled=state.draft.api === 'fal-queue'; state.dirty=true }
  })
  dialog.addEventListener('submit', event => { event.preventDefault() })
  dialog.addEventListener('click', async event => {
    const button = event.target.closest('button')
    if (!button || state.busy) return
    const action = button.dataset.action
    if (button.dataset.provider) {
      if (!abandon()) return
      edit(state.data.providers.find(p => p.id === button.dataset.provider)); return
    }
    if (button.dataset.preset) { if (abandon()) create(button.dataset.preset); return }
    if (action === 'close') return close()
    if (action === 'new') { if (abandon() && state.data) create(); return }
    if (action === 'refresh') return run(译('正在刷新…'), async () => { await load(null, { welcome: true }); notify() })
    if (action === 'cancel-edit') {
      if (!abandon()) return
      if (state.draft.existing) edit(state.data.providers.find(p => p.id === state.draft.id)); else { state.draft = null; state.dirty = false; welcomeView() }
      return
    }
    if (action === 'show-key') { const input = $('api-key'); input.type = input.type === 'password' ? 'text' : 'password'; button.textContent = input.type === 'password' ? 译('显示') : 译('隐藏'); button.setAttribute('aria-label', input.type === 'password' ? 译('显示 API Key') : 译('隐藏 API Key')); return }
    if (action === 'add-model') { collect(); state.draft.models.push({ id: '', name: '', input: 'auto', reasoning: 'auto', operations:[], description:'', defaults:'{}' }); paintModels(); state.dirty = true; dialog.querySelector('[data-model-index]:last-child input').focus(); return }
    if (action === 'remove-model') { collect(); state.draft.models.splice(Number(button.dataset.index), 1); paintModels(); state.dirty = true; return }
    if (action?.startsWith('picker-')) {
      if (action === 'picker-close') { $('api-picker-host').replaceChildren(); return }
      if (action === 'picker-all' || action === 'picker-none') dialog.querySelectorAll('[data-discovered-index]:not(:disabled)').forEach(input => { if (!input.closest('label').hidden) input.checked = action === 'picker-all' })
      if (action === 'picker-add') {
        collect(); const existing = new Set(state.draft.models.map(m => m.id))
        dialog.querySelectorAll('[data-discovered-index]:checked').forEach(input => { const m = state.discovered[Number(input.dataset.discoveredIndex)]; if (!existing.has(m.id)) { state.draft.models.push({ ...m, input: 'auto', reasoning: 'auto', operations:[], description:'', defaults:'{}' }); existing.add(m.id) } })
        $('api-picker-host').replaceChildren(); paintModels(); state.dirty = true; status(译('模型已加入草稿，请保存连接'))
      }
      return
    }
    if (action === 'delete') {
      const id = button.dataset.deleteProvider || state.draft?.id
      const p = state.data.providers.find(p => p.id === id)
      if (!p || !p.deletable || p.editable === false) return
      if (state.selected !== p.id) { if (!abandon()) return; edit(p) }
      const message = esc(译('确认删除「{name}」？此连接和它的专用托管 Key 将被移除。', { name: p.name }))
      $('api-delete-host').innerHTML = `<div class="api-delete-confirm" role="region" aria-label="${esc(译('删除 API 连接确认'))}"><strong>${esc(译('删除 API 连接'))}</strong><p>${message}</p><button type="button" class="api-primary api-small" data-action="confirm-delete">${esc(译('确认删除此 API'))}</button> <button type="button" class="api-small" data-action="cancel-delete">${esc(译('取消'))}</button></div>`
      $('api-content').scrollTop = 0
      $('api-delete-host').querySelector('[data-action="cancel-delete"]')?.focus()
      return
    }
    if (action === 'cancel-delete') { $('api-delete-host').replaceChildren(); dialog.querySelector(`[data-delete-provider="${CSS.escape(state.draft.id)}"]`)?.focus(); return }
    if (action === 'confirm-delete') return run(译('正在删除连接…'), async () => {
      const d = collect(), result = await request('delete', { id: d.id, revision: d.revision })
      state.dirty = false; await load(null, { welcome: true }); notify(); status(result.warning || 译('连接已删除'))
    })
    if (action === 'discover') return run(译('正在获取模型列表…'), async () => { const result = await request('discover', collect()); showPicker(result.models); status(result.message) })
    if (action === 'test') return run(state.draft.kind === 'media' ? 译('正在检查媒体配置…') : 译('正在发送少量 token 的测试请求…'), async () => {
      const d = collect(), result = await request('test', { ...d, model: selectionModel() })
      status(d.kind === 'media' ? result.message : 译('连接正常 · {model} · {s} 秒\n已验证认证与模型响应；测试会使用少量 token。', { model: result.model, s: (result.latency / 1000).toFixed(2) }))
    })
    if (action === 'save') return run(译('正在保存连接…'), async () => {
      const result = await request('save', collect()); state.dirty = false
      await load(result.id); notify(); status(result.warning || (state.draft.kind === 'media' ? 译('媒体连接已保存，节点可按任务自主调用') : 译('连接已保存，已加入模型选择列表')))
    })
    if (action === 'default' || action === 'apply') {
      if (state.dirty) { status(译('请先保存修改，再应用模型'), true); return }
      return run(译('正在应用模型…'), async () => {
        const d = state.draft, model = selectionModel()
        if (action === 'default') { await request('default', { id: d.id, model }); await load(d.id); window.BlueprintAPI?.rememberDefault?.(d.id, model); notify(); status(译('已设为新项目默认模型，已有项目继续使用各自选择的模型')) }
        else { await window.BlueprintAPI.applyCurrent(d.id, model); notify(); status(译('当前项目的模型已切换')) }
      })
    }
  })
  document.addEventListener('click', event => {
    if (event.target.closest('[data-api-open]')) { event.preventDefault(); open() }
  })
  window.BlueprintConnections = { open }
})()

    }
    const React = require("react");
    const h = React.createElement;

/* 界面语言（2026-10-19）：用户看得见的文字跟着 dsh 的中英切换（Settings → General → Language）。

   中文原句就是键：译('删除') 在中文下原样返回；英文下查各包登记的英文表，查不到照中文显示。
   占位写 {name}，名字只用英文字母、数字、下划线（和 dsh 的 t 同一写法）：译('节点 {n} 已从头开始', { n: 号 })。
   键必须是字面量，界面语言.test.js 靠它核对每一句都有英文。同一句意思不同时用 译境()，见下面。

   当前语言认 dsh 的 locale：layout 包 apply 时 接上语言(ctx)。没接上（旧页面、Node 测试）一律中文。
   切换时通知 订语言() 的订阅者：React 组件用 use界面语言(React) 重画，命令式画的那几块自己订阅后重画。

   各包生成器经 界面语言生成.mjs 把这份去掉 export 嵌进 client.js；
   整页共用 globalThis 上同一份英文表和语言，哪个包先登记都一样。
   用 var：canvas 把它放在 client.js 顶层（渲染器也在顶层），几个顶层脚本重复声明也不冲突。 */
var 界面语言 = globalThis.__blueprint界面语言 ??= { 英文: new Map(), locale: null, 听众: new Set(), 接上数: 0, 退订: null, 上次: 'zh' }

// dsh 之外的语言包（ja 等）退到英文：Blueprint 只备中英两份。
function 当前语言() {
  const active = 界面语言.locale?.getLocale?.().active
  return active && !/^zh/i.test(active) ? 'en' : 'zh'
}

// 日期、时间、数字的格式跟着语言：toLocaleTimeString(地区(), …)。
function 地区() {
  return 当前语言() === 'en' ? 'en-US' : 'zh-CN'
}

function 填(文, 参) {
  return 参 ? 文.replace(/\{(\w+)\}/g, (原样, 名) => 名 in 参 ? String(参[名]) : 原样) : 文
}

function 译(句, 参) {
  return 填(当前语言() === 'en' ? 界面语言.英文.get(句) ?? 句 : 句, 参)
}

// 同一句中文在不同地方意思不同（「停止」是状态还是按钮）：译境('状态', '停止')。
// 英文表的键写成「状态|停止」，中文照样显示「停止」。
function 译境(境, 句, 参) {
  return 填(当前语言() === 'en' ? 界面语言.英文.get(境 + '|' + 句) ?? 句 : 句, 参)
}

function 通知() {
  const 现在 = 当前语言()
  if (现在 === 界面语言.上次) return
  界面语言.上次 = 现在
  服务端语言就绪()
  for (const fn of [...界面语言.听众]) {
    try { fn(现在) } catch (error) { console.error('Blueprint 界面语言订阅者出错：', error) }
  }
}

// 英文表晚到时（某个包后加载），已经按英文画过的地方也要重画。
function 登记英文(表) {
  for (const [中, 英] of Object.entries(表)) 界面语言.英文.set(中, 英)
  if (当前语言() === 'en') for (const fn of [...界面语言.听众]) {
    try { fn('en') } catch (error) { console.error('Blueprint 界面语言订阅者出错：', error) }
  }
}

function 订语言(fn) {
  界面语言.听众.add(fn)
  return () => { 界面语言.听众.delete(fn) }
}

// 服务端拼给界面的句子（砖上状态句、报错）跟界面同一种语言：浏览器里接上 dsh 后、每次切换时报给 Blueprint 服务端。
// 同一种语言只报一次；要先报再重读的地方 await 它。不在浏览器里（服务端、测试）什么也不做。
function 服务端语言就绪() {
  if (typeof location === 'undefined' || typeof fetch !== 'function' || !界面语言.locale) return Promise.resolve()
  const 语 = 当前语言()
  if (界面语言.报过?.语 === 语) return 界面语言.报过.承诺
  const 承诺 = fetch('/studio/api/ui-language', { method: 'POST', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ 语言: 语 }) }).then(() => {}, () => {})
  界面语言.报过 = { 语, 承诺 }
  return 承诺
}

function use界面语言(React) {
  return React.useSyncExternalStore(订语言, 当前语言, 当前语言)
}

// 同一页里各个 ctx.locale 是同一个 dsh 服务；只订一次，最后一个卸载时退订。
function 接上语言(ctx) {
  ctx.effect(() => {
    if (!ctx.locale) return () => {}
    if (界面语言.接上数++ === 0) {
      界面语言.locale = ctx.locale
      界面语言.退订 = ctx.locale.subscribe(通知)
      通知()
      服务端语言就绪()
    }
    return () => {
      if (--界面语言.接上数 > 0) return
      界面语言.退订?.()
      界面语言.退订 = null
      界面语言.locale = null
      通知()
    }
  }, 'blueprint: 界面语言')
}

    const 接口 = "/studio/api/connections";
    // 12-04 起这一页叫「API」（用户：「多模态 API 的那个 tab，可以直接改成 API tab，用户可以高效的配置他可能要用的主流国产 API」）：
    // 上面一排常用服务商，一家填一把 Key 就接好（对话给节点挑模型，有媒体能力的同一把 Key 顺带接上媒体）；下面是所有连接（对话＋媒体），
    // 归某一家管的点开是那一家的快接表单，别的点开是原来的编辑表单；「添加连接」接别的（自定义接口、OpenAI 兼容……）。
    function 只留媒体(value) {
      const media = row => row?.kind === "media";
      return { ...value, providers: (value?.providers || []).filter(media), presets: (value?.presets || []).filter(media) };
    }
    // 同源请求。`只媒体` 时读列表那一趟换成只含媒体的一份（编辑媒体连接用）；保存、删除、获取模型、检查照原样转发，Key 只经这条线进 dsh 凭据。
    const 连接请求 = 只媒体 => async (url, options = {}) => {
      const response = await fetch(url, { credentials: "same-origin", ...options });
      if (!只媒体 || url !== 接口 || (options.method && options.method !== "GET") || !response.ok) return response;
      const data = await response.clone().json().catch(() => null);
      if (!data?.ok || !data.value) return response;
      return new Response(JSON.stringify({ ...data, value: 只留媒体(data.value) }),
        { status: response.status, statusText: response.statusText, headers: { "Content-Type": "application/json" } });
    };
    async function 接口发(动作, body) {
      const response = await fetch(接口 + "/" + 动作, { method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await response.json().catch(() => null);
      if (!data?.ok) throw new Error(data?.message || 译("操作失败"));
      return data.value;
    }
    // 把旧弹窗挂进宿主：弹窗不进全页顶层，非模态常开在页里；元素只在自己这份里找，免得和布局包那份同名 id 撞上。
    // 11-24 起旧界面只当编辑器用：选 是连接标识就直接打开那条的表单，没有就停在「挑一个模板」那一屏（添加连接）。
    function 挂载(host, 选, 只媒体) {
      const root = document.createElement("div");
      root.className = "bpm-root";
      host.append(root);
      // 页面常开：Esc 不再关掉旧弹窗（旧代码按 Esc 会 close）。
      root.addEventListener("keydown", event => { if (event.key === "Escape") event.stopPropagation(); }, true);
      const own = {};
      const doc = new Proxy(document, {
        get(target, key) {
          if (key === "createElement") return tag => {
            const element = target.createElement(tag);
            if (tag === "dialog") element.showModal = () => { if (!element.open) element.show(); };
            return element;
          };
          if (key === "body") return { append: (...nodes) => root.append(...nodes) };
          if (key === "getElementById") return id => root.querySelector("#" + CSS.escape(id));
          // 旧页面靠全页点击 data-api-open 开弹窗；页签本身就是这页，不接这条全页监听。
          if (key === "addEventListener") return () => {};
          const value = Reflect.get(target, key, target);
          return typeof value === "function" ? value.bind(target) : value;
        },
      });
      // 旧代码往 window 上挂 BlueprintConnections：留在自己这份，不盖掉布局包弹窗的那个。
      const win = new Proxy(window, {
        get(target, key) {
          if (Object.hasOwn(own, key)) return own[key];
          const value = Reflect.get(target, key, target);
          return typeof value === "function" ? value.bind(target) : value;
        },
        set(target, key, value) { own[key] = value; return true; },
      });
      旧连接界面(doc, win, { href: new URL("/studio/", location.href).href }, 连接请求(只媒体));
      // 旧代码的侧栏还在（藏着）：读完后点它那一条，就是打开那条的表单。
      void own.BlueprintConnections.open().then(() => {
        if (选) root.querySelector(`[data-provider="${CSS.escape(选)}"]`)?.click();
      });
      // 卸载时摘下；只摘下这份，旧代码还在路上的请求仍落在摘下的那份里。
      return () => root.remove();
    }
    function 连接编辑({ 选, 只媒体 = false }) {
      const ref = React.useRef(null);
      // 旧连接界面是命令式画的：切语言时摘下重挂一份。
      const 语言 = use界面语言(React);
      React.useEffect(() => 挂载(ref.current, 选, 只媒体), [语言, 选, 只媒体]);
      return h("div", { ref, className: "bpm" + (选 ? "" : " bpm-adding") });
    }
    const 打开外部 = url => { window.open(url, "_blank", "noopener,noreferrer"); };
    /** 一家的快接表单：Key（换 Key 才填）、地址（GLM）、模型（自定义的几家）、顺带接媒体；「保存并测试」。`好了()`：存进去以后重读清单。 */
    function 快接表单({ 家, 好了 }) {
      const [key, setKey] = React.useState("");
      const [地址, set地址] = React.useState(家.对话?.地址 ?? 家.地址们?.[0]?.url ?? "");
      const [模型字, set模型字] = React.useState((家.对话?.模型们 || []).join(", "));
      const [候选, set候选] = React.useState(null);
      const [带媒体, set带媒体] = React.useState(true);
      const [忙, set忙] = React.useState(""), [果, set果] = React.useState(null), [错, set错] = React.useState("");
      const 模型们 = 模型字.split(/[,，\s]+/).map(x => x.trim()).filter(Boolean);
      const 切模型 = id => set模型字((模型们.includes(id) ? 模型们.filter(x => x !== id) : [...模型们, id]).join(", "));
      async function 取列表() {
        set忙("列表"); set错("");
        try { const v = await 接口发("quick-models", { 键: 家.键, apiKey: key }); set候选(v.models || []); }
        catch (error) { set错(error.message); } finally { set忙(""); }
      }
      async function 存() {
        if (!key.trim() && !家.对话?.有Key) { set错(译("先把 API Key 粘进来")); return; }
        set忙("存"); set错(""); set果(null);
        try {
          set果(await 接口发("quick", { 键: 家.键, apiKey: key.trim(), ...(家.地址们 ? { 地址 } : {}), ...(家.自定义 ? { 模型们 } : {}), ...(家.媒体 ? { 带媒体 } : {}) }));
          setKey(""); 好了?.();
        } catch (error) { set错(error.message); } finally { set忙(""); }
      }
      return h("div", { className: "bpa-form" },
        h("label", null, h("span", null, "API Key", h("button", { type: "button", className: "bpa-link", onClick: () => 打开外部(家.Key页) }, 译("获取 Key ↗"))),
          h("input", { type: "password", value: key, autoComplete: "off", spellCheck: false,
            placeholder: 家.对话?.有Key ? 译("已保存，留空则不更换") : 译("粘贴 {name} 的 API Key", { name: 家.名 }), onChange: event => setKey(event.target.value) })),
        家.地址们 ? h("label", null, h("span", null, 译("接口地址")),
          h("select", { value: 地址, onChange: event => set地址(event.target.value) }, 家.地址们.map(x => h("option", { key: x.url || "·", value: x.url }, x.名)))) : null,
        家.自定义 ? h("div", { className: "bpa-models" },
          h("label", null, h("span", null, 译("模型"), h("button", { type: "button", className: "bpa-link", disabled: !!忙, onClick: () => void 取列表() }, 忙 === "列表" ? 译("正在获取…") : 译("获取列表"))),
            h("input", { value: 模型字, spellCheck: false, placeholder: 译("模型 ID，多个用逗号分隔"), onChange: event => set模型字(event.target.value) })),
          候选 ? h("ul", { className: "bpa-picks" }, 候选.map(m => h("li", { key: m.id },
            h("label", null, h("input", { type: "checkbox", checked: 模型们.includes(m.id), onChange: () => 切模型(m.id) }), h("span", null, m.name && m.name !== m.id ? `${m.name} · ${m.id}` : m.id))))) : null) : null,
        家.媒体 ? h("label", { className: "bpa-check" }, h("input", { type: "checkbox", checked: 带媒体, onChange: event => set带媒体(event.target.checked) }),
          h("span", null, 译("同时启用媒体能力"))) : null,
        错 ? h("p", { className: "bps-error", role: "alert" }, 错) : null,
        果 ? h("div", { className: "bpa-result", role: "status" },
          h("p", { "data-ok": 果.对话?.ok ? "" : undefined }, 果.对话?.ok ? 译("测试通过 · {model} · {s} 秒", { model: 果.对话.model, s: (果.对话.latency / 1000).toFixed(1) })
            : 译("Key 已保存，测试失败：{error}", { error: 果.对话?.错 || "" })),
          果.媒体 ? h("p", { "data-ok": 果.媒体.ok ? "" : undefined }, 果.媒体.ok ? 译("媒体已连接") : 译("媒体连接失败：{error}", { error: 果.媒体.错 || "" })) : null) : null,
        h("div", { className: "bpa-foot" },
          h("button", { type: "button", className: "bp-sk-primary", disabled: !!忙, onClick: () => void 存() }, 忙 === "存" ? 译("正在保存并测试…") : 译("保存并测试"))));
    }
    // 用途一排：按模型能做的事分（一个连接可以出现在几类里）；对话是 dsh 的对话模型。
    const 媒体类们 = () => [["chat", 译("对话")], ["image", 译("图片")], ["video", 译("视频")], ["audio", 译("音频")]];
    // 每家一句（后台表里的 说 只是中文备份）：写成字面量好对英文表。
    const 家说 = 键 => ({ mimo: 译("对话 · 多模态"), siliconflow: 译("对话 · 生图") })[键] || 译("对话");
    const 媒体能做 = p => p.kind === "media" ? [...new Set((p.models || []).flatMap(m => m.operations || []))] : ["chat"];
    // 媒体连接只有 blueprint-node 插件的 media_catalog／media_call 会读；对话连接是 dsh 的模型路由，节点挑模型时就有。
    // 11-24 用户：「把这四页的设计逻辑都向 skill 页对齐」——骨架照 Skill 页：标题＋一句说明、右上「刷新」「添加连接」；
    // 用途一排、搜索、按状态筛选带数；一行一个连接（名字、能做什么、Key 灯），点开就是编辑表单。
    function 媒体页({ active }) {
      const 语言 = use界面语言(React);
      const [清单, set清单] = React.useState(null);
      const [错, set错] = React.useState("");
      const [刷新, set刷新] = React.useState(0);
      const [读取中, set读取中] = React.useState(false);
      const [类, set类] = React.useState("all");
      const [筛选, set筛选] = React.useState("all");
      const [搜索, set搜索] = React.useState("");
      const [开, set开] = React.useState(null);
      const [快开, set快开] = React.useState(null);
      const [添加, set添加] = React.useState(false);
      const 上回 = React.useRef(null);
      React.useEffect(() => {
        if (!active) return;
        const 请求 = new AbortController();
        set错(""); set读取中(true);
        fetch(接口, { credentials: "same-origin", cache: "no-store", signal: 请求.signal }).then(response => response.json()).then(data => {
          if (请求.signal.aborted) return;
          if (!data?.ok) throw new Error(data?.message || 译("操作失败"));
          set清单(data.value);
        }).catch(error => { if (!请求.signal.aborted) set错(error.message); }).finally(() => { if (!请求.signal.aborted) set读取中(false); });
        return () => 请求.abort();
      }, [active, 刷新, 语言]);
      // 编辑器里保存、删除后旧代码会发 blueprint:apis-updated：重读清单。
      React.useEffect(() => {
        const 听 = () => set刷新(n => n + 1);
        window.addEventListener("blueprint:apis-updated", 听);
        return () => window.removeEventListener("blueprint:apis-updated", 听);
      }, []);
      const 连接们 = 清单?.providers || [];
      // 清单变了：刚添加的那条直接展开；展开着的那条被删了就收起。
      React.useEffect(() => {
        if (!清单) return;
        const 以前 = 上回.current, 现在 = 连接们.map(p => p.id);
        上回.current = 现在;
        if (添加 && 以前) { const 新 = 现在.find(id => !以前.includes(id)); if (新) { set添加(false); set开(新); return; } }
        if (开 && !现在.includes(开)) set开(null);
      }, [清单]);
      const 名 = 清单?.mediaOperations || {};
      const 家们 = 清单?.quick || [];
      const rows = 连接们.map(p => {
        const 能 = 媒体能做(p);
        return { ...p, 能, 状态: p.key?.configured ? "ready" : "nokey",
          说: [p.kind === "media" ? 能.map(o => 名[o] || o).join(" · ") : 译("对话"), 译("{n} 个模型", { n: (p.models || []).length })].filter(Boolean).join(" · ") };
      }).sort((a, b) => a.name.localeCompare(b.name));
      const 范围 = 类 === "all" ? rows : rows.filter(row => row.能.some(o => o === 类 || o.startsWith(类 + ".")));
      const 搜词 = 搜索.trim().toLocaleLowerCase();
      const 可见 = 范围.filter(row => (筛选 === "all" || row.状态 === 筛选)
        && (!搜词 || [row.name, row.id, row.说, row.baseURL].some(text => text?.toLocaleLowerCase().includes(搜词))));
      const 状态名 = { ready: 译("Key 已配置"), nokey: 译("Key 未配置") };
      const 过滤项 = [["all", 译("全部"), 范围.length], ...Object.entries(状态名).map(([key, label]) => [key, label, 范围.filter(row => row.状态 === key).length])];
      // 常用国产那一排：照用途筛（对话都有；图片、视频、音频看它带不带媒体），搜索也筛它。
      const 家可见 = 家们.filter(家 => (类 === "all" || 类 === "chat" || 家.媒体) && (!搜词 || [家.名, 家.说].some(text => text?.toLocaleLowerCase().includes(搜词))));
      const 家态 = 家 => 家.对话?.已接 ? "ready" : 家.对话?.有Key ? "warn" : "off";
      const 家态字 = { ready: 译("已接上"), warn: 译("有 Key，没通"), off: 译("未接") };
      const 开家 = 键 => { set快开(快开 === 键 ? null : 键); set开(null); set添加(false); };
      const 快开的 = 家们.find(家 => 家.键 === 快开);
      return h("div", { className: "bps-page bp-sk-page bpm-page" },
        h("header", { className: "bp-sk-top" },
          h("div", { className: "bp-sk-heading" },
            h("div", null,
              h("h2", null, "API"),
              h("p", { className: "bps-lede" }, 译("所有项目共用"))),
            h("div", { className: "bp-sk-actions" },
              h("button", { type: "button", disabled: 读取中, onClick: () => set刷新(n => n + 1) }, 读取中 ? 译("正在读取…") : 译("刷新")),
              清单 && h("button", { type: "button", className: "bp-sk-primary", "aria-expanded": 添加,
                onClick: () => { set添加(!添加); set开(null); set快开(null); } }, 译("添加连接")))),
          清单 && h("div", { className: "bp-sk-scenarios", role: "group", "aria-label": 译("用途") },
            [["all", 译("全部用途")], ...媒体类们()].map(([key, name]) =>
              h("button", { key, type: "button", "aria-pressed": 类 === key,
                onClick: () => { set类(key); set筛选("all"); set开(null); } }, name))),
          清单 && h("input", { type: "search", className: "bp-sk-search", value: 搜索,
            "aria-label": 译("搜索 API 连接"), placeholder: 译("搜索名称或说明"), onChange: event => set搜索(event.target.value) })),
        错 && h("p", { className: "bps-error", role: "alert" }, 错),
        !清单 && !错 && h("p", { className: "bps-lede", role: "status" }, 译("正在读取…")),
        清单 && h("div", { className: "bp-sk-results", "aria-busy": 读取中 },
          // 添加连接那一块放在滚动区最上面（表单长，放页头里会把列表挤没）。
          添加 && h("div", { className: "bp-sk-add bpm-add" },
            h("p", null, 译("选择接口类型，填写地址、Key 和模型。")),
            h(连接编辑, { 选: null })),
          (类 === "all" || 类 === "chat") && (!搜词 || "magpie".includes(搜词)) ? h(React.Fragment, null,
            h("h3", { className: "bpa-list-title" }, 译("共享模型来源")), h(Magpie连接, { active })) : null,
          家可见.length ? h("section", { className: "bpa-quick", "aria-label": 译("常用服务商") },
            h("h3", null, 译("常用服务商")),
            h("div", { className: "bpa-grid" }, 家可见.map(家 => h("button", { key: 家.键, type: "button", className: "bpa-card", "aria-expanded": 快开 === 家.键,
              "data-state": 家态(家), onClick: () => 开家(家.键) },
              h("strong", { title: 家.名 }, ({ kimi: "Kimi", qwen: "通义千问", doubao: "豆包" })[家.键] || 家.名), h("span", { title: 家.说 }, 家说(家.键)), h("em", null, h("i", { "aria-hidden": true }), 家态字[家态(家)])))),
            快开的 ? h("div", { className: "bpa-open" }, h("p", { className: "bpa-open-title" }, 快开的.名),
              h(快接表单, { key: 快开的.键, 家: 快开的, 好了: () => set刷新(n => n + 1) })) : null) : null,
          h("h3", { className: "bpa-list-title" }, 译("已配置连接")),
          h("div", { className: "bp-sk-filters", role: "group", "aria-label": 译("按状态筛选") },
            过滤项.map(([key, label, count]) => h("button", { key, type: "button", "aria-pressed": 筛选 === key,
              onClick: () => set筛选(key) }, label, h("span", null, count)))),
          可见.length ? h("ul", { className: "bp-sk-list" }, 可见.map(row => {
            const 展开 = 开 === row.id;
            return h("li", { className: "bp-sk-item", key: row.id },
              h("div", { className: "bp-sk-line" },
                h("button", { type: "button", className: "bp-sk-row", "aria-expanded": 展开,
                  // 归常用国产某一家管的：点开是上面那一家的快接表单（地址、模型照 dsh 目录，旧表单改不对）。
                  onClick: () => { if (row.quick) { 开家(row.quick); return; } set开(展开 ? null : row.id); set添加(false); set快开(null); } },
                  h("span", { className: "bp-sk-copy" }, h("strong", null, row.name), h("span", null, row.说)),
                  h("span", { className: "bp-sk-state", "data-state": row.状态 === "ready" ? "ready" : "archived" }, 状态名[row.状态]),
                  h("span", { className: "bp-sk-chevron", "aria-hidden": true }))),
              展开 && h("div", { className: "bp-sk-detail bpm-detail" }, h(连接编辑, { 选: row.id, 只媒体: row.kind === "media" })));
          })) : h("p", { className: "bp-sk-empty", role: "status" },
            搜词 ? 译("没有匹配的连接") : 连接们.length ? 译("这一类没有连接") : 译("暂无连接，选择服务商或添加连接。"))));
    }
const Agent管理目录 = [{"key":"dsh","名":"DeepSeek Harness","驱动":"内置"},{"key":"codex","名":"Codex","驱动":"原生","类型":"codex"},{"key":"claudeCode","名":"Claude Code","驱动":"原生","类型":"claude-code"},{"key":"antigravity","名":"Google Antigravity","驱动":"ACP","类型":"antigravity","安装页":"https://antigravity.google/docs/getting-started/?tab=cli#setup","安装目标":"CLI"},{"key":"pi","名":"Pi","驱动":"ACP","类型":"pi","安装页":"https://pi.dev/","登录提示":"在 Pi 终端输入 /login，选择 OpenCode Go、GitHub Copilot 或其他服务，再回到这里检测。"},{"key":"kimiCode","名":"Kimi Code","驱动":"ACP","类型":"kimi-code","安装页":"https://moonshotai.github.io/kimi-code/en/guides/getting-started","安装目标":"CLI"},{"key":"miniMaxCode","名":"MiniMax Code","驱动":"ACP","类型":"minimax-code","安装页":"https://github.com/MiniMax-AI/minimax-code/blob/main/docs/installation.md","安装目标":"CLI"},{"key":"grok","名":"Grok Build","驱动":"ACP","类型":"grok","安装页":"https://docs.grok.com/build/overview#install","安装目标":"CLI"}];
    // 左窗 Agent 管理。名单来自 Agent 目录，开关和就绪状态从 Studio 读取。
    const 子代理接口 = "/studio/api/subagents";
    async function 子代理请求(path = "", body) {
      const 时限 = path === "/try" ? 150_000 : path.startsWith("/models") ? 75_000 : path === "/check" || path.startsWith("/magpie") || !path || path.startsWith("?") ? 30_000 : 0;
      const signal = 时限 ? AbortSignal.timeout(时限) : undefined;
      const 超时 = () => new Error(译("Agent 检测超时，请重试。"));
      const response = await fetch(子代理接口 + path, { method: body ? "POST" : "GET", credentials: "same-origin", cache: "no-store",
        signal, ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) }).catch(error => {
        throw signal?.aborted ? 超时() : error;
      });
      const data = await response.json().catch(() => {
        if (signal?.aborted) throw 超时();
        return null;
      });
      if (!data) throw new Error(译("这一页的服务还没加载，重启 Blueprint 后再打开"));
      if (!data.ok) throw Object.assign(new Error(data.message || 译("操作失败")), { 状态: data.value });
      return data.value;
    }
    async function 模型请求(path, payload) {
      const response = await fetch("/studio/api/" + path, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json().catch(() => null);
      if (!data) throw new Error(译("这一页的服务还没加载，重启 Blueprint 后再打开"));
      if (!data.ok) throw new Error(data.message || 译("操作失败"));
      return data.value;
    }
    // 目录跨面板复用；刷新页面也先显示本窗口上次成功取到的列表，失败不清空旧列表。
    function 缓存模型目录(key, read, valid) {
      let value = null, pending = null;
      try { const saved = JSON.parse(sessionStorage.getItem(key)); if (valid(saved)) value = saved; } catch {}
      return { get value() { return value; }, read() {
        if (!pending) pending = read().then(next => {
          if (!valid(next)) throw Object.assign(new Error(next?.codex?.错 || next?.错 || 译("暂时没有可选的模型")), { 目录: next });
          value = next;
          try { sessionStorage.setItem(key, JSON.stringify(next)); } catch {}
          return next;
        }).finally(() => { pending = null; });
        return pending;
      } };
    }
    // 11-25 用户：「目录不是应该每次重新读吗」——每次打开都让后台重查（refresh=1，不吃后台十分钟的缓存），读回来之前先显示上次的。
    const 外部模型目录们 = new Map();
    function 外部模型目录Of(会话) {
      const q = 会话 ? "&session=" + encodeURIComponent(会话) : "";
      if (!外部模型目录们.has(q)) 外部模型目录们.set(q, 缓存模型目录("blueprint.subagent-models" + q,
        () => 子代理请求("/models?refresh=1" + q), next => [next?.codex, next?.claudeCode].some(agent => agent?.模型们?.length)));
      return 外部模型目录们.get(q);
    }
    const 项目模型目录 = 缓存模型目录("blueprint.project-models", () => 模型请求("rpc", { method: "llm.models", payload: {} }), next => !!next?.groups?.some(group => group.models?.length));
    const 可存设置 = value => ({ 模型: value?.模型,
      ...(value?.全局模型 ? { 全局模型: { provider: value.全局模型.provider, model: value.全局模型.model, ...(value.全局模型.reasoningEffort ? { reasoningEffort: value.全局模型.reasoningEffort } : {}) } } : {}) });
    const 登录提示Of = item => item.key === "pi" ? 译("在 Pi 终端输入 /login，选择 OpenCode Go、GitHub Copilot 或其他服务，再回到这里检测。")
      : item.登录提示 || 译("已打开终端，登录后点「检测」");
    const Magpie已选 = model => typeof model === "string" && model.startsWith("magpie:");
    function 设置行(标题, 内容, 操作 = null) {
      return h("div", { key: 标题, className: "bpa-field" },
        h("span", { className: "bpa-k" }, 标题),
        h("div", { className: "bpa-v" }, 内容, 操作));
    }
    function 连接步骤(文字, 通过, 当前 = false, 检测中 = false, 版本 = "") {
      return h("span", { className: "bpa-checkpoint", role: "listitem", "aria-current": 当前 ? "step" : undefined,
        "data-passed": 通过 ? "" : undefined, "data-checking": 检测中 ? "" : undefined,
      }, 文字, 版本 ? h("code", { className: "bpa-version", title: 版本 }, 版本) : null);
    }
    function 连接进度(步骤, 操作 = null, 说明 = "") {
      return 设置行(译("连接进度"), h(React.Fragment, null,
        h("div", { className: "bpa-readiness" },
          h("div", { className: "bpa-checkpoints", role: "list", "aria-live": "polite" }, 步骤), 操作),
        说明 ? h("p", { className: "bpa-diagnostic" }, 说明) : null));
    }
    const 状态 = (文字, 已启用 = false, id) => h("span", {
      id, className: "bpa-switch-status", "data-on": 已启用 ? "" : undefined,
    }, 文字);
    function Agent设置卡(item, 状态字, { id, 打开, 切换, 已启用, 开关, 详情, 消息 }) {
      const 状态ID = `${id}-status`;
      const 摘要 = h(React.Fragment, null, h("b", { className: "bpa-name" }, item.名), 状态(状态字, 已启用, 状态ID));
      const 横条 = 详情 ? h("button", {
        type: "button", className: "bpa-head bpa-expand",
        "aria-label": 译("{name} 的设置", { name: item.名 }), "aria-expanded": 打开,
        "aria-controls": id, "aria-describedby": 状态ID,
        onClick: 切换,
      }, 摘要, h("i", { "aria-hidden": true })) : h("div", { className: "bpa-head" }, 摘要);
      return h("section", { key: item.key, className: "bpa-agent", "aria-label": item.名 },
        h("header", { className: "bpa-agent-head" }, 横条, 开关),
        消息 ? h("p", { className: "bpa-row-message", role: 消息.bad ? "alert" : "status" }, 消息.text) : null,
        详情 ? h("div", { id: id, className: "bpa-detail", hidden: !打开 }, 详情) : null);
    }
    const Magpie可选模型 = 状态 => 状态?.已连接 === true && !状态.目录失败 && !!状态.模型们?.length;
    const Magpie状态更新 = "blueprint-magpie-connection-changed";
    let Magpie查询中 = null;
    let Magpie修改中 = false;
    let 上次可选共享模型 = "[]";
    function 通知共享模型变化(状态) {
      const 标识 = JSON.stringify(状态?.已启用 !== false && Magpie可选模型(状态) ? 状态.模型们 : []);
      if (标识 === 上次可选共享模型) return;
      上次可选共享模型 = 标识;
      window.dispatchEvent(new Event("blueprint-agents-readiness-changed"));
      window.dispatchEvent(new Event("blueprint-models-changed"));
    }
    function 通知Magpie连接(状态) {
      window.dispatchEvent(Object.assign(new Event(Magpie状态更新), { 状态 }));
      通知共享模型变化(状态);
    }
    function useMagpie连接(active) {
      const [状态, set状态] = React.useState(null);
      React.useEffect(() => {
        if (!active) return;
        let 当前 = true, 版本 = 0;
        const 接收 = event => { 版本++; set状态(event.状态); };
        const 查询 = () => {
          const 本次 = ++版本;
          Magpie查询中 ||= 子代理请求("/magpie?refresh=1").finally(() => { Magpie查询中 = null; });
          Magpie查询中.then(value => { if (当前 && 本次 === 版本) { set状态(value); 通知共享模型变化(value); } },
            () => { if (当前 && 本次 === 版本) set状态(旧 => 旧 ?? { 已连接: false }); });
        };
        查询();
        window.addEventListener("focus", 查询);
        window.addEventListener(Magpie状态更新, 接收);
        return () => {
          当前 = false;
          window.removeEventListener("focus", 查询);
          window.removeEventListener(Magpie状态更新, 接收);
        };
      }, [active]);
      return 状态;
    }
    function Magpie连接({ active }) {
      const id = React.useId();
      const Magpie = useMagpie连接(active);
      const Magpie启用 = Magpie?.已启用 !== false;
      const Magpie可开启 = Magpie可选模型(Magpie);
      const [展开, set展开] = React.useState(false);
      const [Magpie操作, setMagpie操作] = React.useState("");
      const [Magpie错误, setMagpie错误] = React.useState("");
      const alive = React.useRef(true);
      React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
      const 操作Magpie = async (操作, body) => {
        if (Magpie修改中) return;
        Magpie修改中 = true;
        setMagpie操作(操作); setMagpie错误("");
        try {
          const 结果 = await 子代理请求(操作 === "refresh" ? "/magpie?refresh=1" : "/magpie/" + 操作, body);
          通知Magpie连接(结果);
        } catch (error) {
          if (error.状态) 通知Magpie连接(error.状态);
          if (alive.current) {
            setMagpie错误(error.message === "请先连接 Magpie" ? 译("请先连接 Magpie")
              : error.message === "模型目录暂不可用" ? 译("模型目录暂不可用")
              : error.message === "还没有可用模型" ? 译("还没有可用模型") : error.message);
            set展开(true);
          }
        } finally {
          Magpie修改中 = false;
          if (alive.current) setMagpie操作("");
        }
      };
      const 已连接 = Magpie?.已连接 === true, 已安装 = 已连接 || Magpie?.已安装 === true;
      const 连接中 = Magpie操作 === "connect", 查目录 = Magpie操作 === "refresh";
      const 安装状态 = !Magpie ? 译("检测中…") : 已安装 ? 译("已安装")
        : Magpie.已安装 === false ? 译("未安装") : 译("状态暂不可用");
      const 连接状态 = 连接中 ? 译("正在连接 Magpie…") : 已连接 ? 译("已连接") : 译("未连接");
      const 模型状态 = 查目录 ? 译("检测中…") : !已连接 ? 译("待检测") : Magpie.目录失败 ? 译("模型目录暂不可用")
        : Magpie可开启 ? 译("Magpie 模型可用") : 译("还没有可用模型");
      const 状态字 = 连接中 ? 连接状态 : !Magpie || 查目录 ? 译("检测中…")
        : 已连接 ? Magpie可开启 ? (Magpie启用 ? 译("已连接") : 译("已停用")) : 模型状态
        : 已安装 ? 译("已安装，未连接") : 安装状态;
      const 提示 = Magpie?.连接问题 === "start-manually" ? 译("启动 Magpie 后再连接。")
        : Magpie?.连接问题 === "not-installed" ? 译("安装 Magpie 后再连接。")
        : Magpie?.连接问题 === "open-failed" ? 译("无法打开 Magpie，请手动打开。")
        : Magpie?.连接问题 ? 译("还没连上，请确认 Magpie 已运行后重试。") : "";
      const 查看步骤 = !Magpie可开启;
      const 开关 = h("button", { type: "button", role: "switch", className: "bpa-switch", "aria-label": 译("使用 Magpie"),
        "aria-checked": Magpie启用 && Magpie可开启, disabled: !!Magpie操作,
        "aria-controls": 查看步骤 ? id : undefined, title: 查看步骤 ? 译("查看连接步骤") : undefined,
        onClick: () => 查看步骤 ? set展开(true) : void 操作Magpie("switch", { on: !Magpie启用 }),
      }, h("i", { "aria-hidden": true }));
      const 步骤 = h(React.Fragment, null,
        连接步骤(安装状态, 已安装, !已安装 && !连接中, !Magpie),
        连接步骤(连接状态, 已连接, 连接中 || (已安装 && !已连接), 连接中),
        连接步骤(模型状态, Magpie可开启 && !查目录, 已连接 && (查看步骤 || 查目录), 查目录));
      const 操作 = h("div", { className: "bpa-diagnostics-actions" },
        Magpie?.已安装 === false ? h("a", { className: "bpa-btn", href: "https://usemagpie.ai/", target: "_blank", rel: "noopener noreferrer" }, 译("安装 Magpie")) : null,
        Magpie && !已连接 ? h("button", { type: "button", className: "bpa-btn", "aria-label": 译("连接 Magpie"), disabled: !!Magpie操作,
          title: 已安装 ? 译("打开 Magpie 后点连接") : undefined, onClick: () => void 操作Magpie("connect", {}),
        }, 译("连接")) : null,
        已连接 && 查看步骤 ? h("button", { type: "button", className: "bpa-btn", disabled: !!Magpie操作,
          onClick: () => void 操作Magpie("refresh") }, 译("刷新状态")) : null);
      const 说明 = Magpie错误 || 提示;
      return h("div", { className: "bpa-roster bpm-shared-source" },
        Agent设置卡({ key: "magpie", 名: "Magpie" }, 状态字, {
          id, 打开: 展开, 切换: () => set展开(!展开), 已启用: Magpie启用 && Magpie可开启, 开关,
          详情: 连接进度(步骤, 操作, 说明 ? h("span", { role: Magpie错误 ? "alert" : "status" }, 说明) : null),
        }));
    }
    function 子代理页({ sessionId, node, 系统设置 = false, active = true }) {
      const 会话 = 系统设置 ? null : (sessionId || node?.nodeSession || node?.session || null);
      const q = 会话 ? `?session=${encodeURIComponent(会话)}` : "";
      const 外部模型目录 = 外部模型目录Of(会话);
      use界面语言(React);
      const 页面ID = React.useId();
      const 详情ID = key => `${页面ID}-${key}-settings`;
      const [value, setValue] = React.useState(null);
      const [目录, set目录] = React.useState(() => 外部模型目录.value);
      const [ACP目录, setACP目录] = React.useState({});
      const [全局目录, set全局目录] = React.useState(() => 项目模型目录.value);
      const 全局目录序 = React.useRef(0);
      const Magpie = useMagpie连接(active);
      const Magpie可用 = Magpie?.已启用 !== false && Magpie可选模型(Magpie);
      const [busy, setBusy] = React.useState("");
      const [话, set话] = React.useState({});
      const [waiting, setWaiting] = React.useState("");
      const [编辑, set编辑] = React.useState(null);
      const [展开, set展开] = React.useState(() => new Set());
      const 要显示 = React.useRef("");
      const 展开Agent = key => {
        要显示.current = 详情ID(key);
        set展开(旧 => new Set(旧).add(key));
      };
      React.useEffect(() => {
        if (!要显示.current) return;
        globalThis.document?.getElementById(要显示.current)?.scrollIntoView({ block: "nearest", inline: "nearest" });
        要显示.current = "";
      }, [展开]);
      const [初检中, set初检中] = React.useState(true);
      // 先查程序和登录，必要时才发一条测试消息。
      const [阶段, set阶段] = React.useState({});
      const 到 = (key, name) => set阶段(old => ({ ...old, [key]: name }));
      const alive = React.useRef(true);
      React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
      const Magpie有模型 = id => Magpie可用 && Magpie.模型们.some(行 => 行.id === id);
      const 网关模型标识 = Magpie可用 ? JSON.stringify(Magpie.模型们 || []) : "";
      const 上次网关模型标识 = React.useRef("");
      React.useEffect(() => {
        if (!active || 上次网关模型标识.current === 网关模型标识) return;
        上次网关模型标识.current = 网关模型标识;
        void 读外部目录();
      }, [active, 网关模型标识]);
      React.useEffect(() => {
        if (!active) return;
        const 本次 = ++全局目录序.current;
        项目模型目录.read().then(next => {
          if (本次 === 全局目录序.current) set全局目录(next);
        }, error => {
          if (本次 === 全局目录序.current) set全局目录(上次 => ({ ...上次, ...error.目录, 错: error.message }));
        });
        return () => { 全局目录序.current++; };
      }, [active, 网关模型标识]);
      const 当前会话 = React.useRef(会话);
      当前会话.current = 会话;
      // 检测响应可能晚于保存返回：只更新就绪信息，不能拿旧配置覆盖已保存的文字。
      const 检测信息 = ({ 检查, 测试, 原生测试, 就绪, 可启用, 状态序 }) => ({ 检查, 测试, 原生测试, 就绪, 可启用, 状态序 });
      const 更新检测 = next => {
        setValue(current => current && (next.状态序 ?? 0) >= (current.状态序 ?? 0) ? { ...current, ...检测信息(next) } : current);
        try { window.dispatchEvent(new Event("blueprint-agents-readiness-changed")); } catch {}
      };
      // 检测信息留在对应卡片，整页保存信息放在页尾。
      const 可改 = 系统设置 || !!会话;
      const 说 = (key, step, text, bad = false) => set话(old => ({ ...old, [key]: text ? { step, text, bad } : null }));
      const run = async (key, step, fn) => {
        setBusy(`${key}:${step}`);
        try {
          const next = await fn();
          if (alive.current && 当前会话.current === 会话 && next) {
            if (step === "save") setValue(current => (current?.状态序 ?? 0) > (next.状态序 ?? 0) ? { ...next, ...检测信息(current) } : next);
            else 更新检测(next);
          }
        }
        catch (error) { if (alive.current && 当前会话.current === 会话) 说(key, step, error.message, true); }
        finally { if (alive.current && 当前会话.current === 会话) setBusy(""); }
      };
      // 打开就先读设置，再当场查一遍登录；可选的模型同时去取。
      React.useEffect(() => {
        let 本次 = true;
        set编辑(null); setValue(null); set话({}); setBusy(""); setWaiting(""); set阶段({});
        set目录(外部模型目录.value); setACP目录({});
        set初检中(true);
        子代理请求(q).then(async first => {
          if (!本次) return;
          setValue(first);
          const next = await 子代理请求("/check", { session: 会话 });
          if (本次) 更新检测(next);
        }).catch(error => { if (本次) 说("page", "page", error.message, true); })
          .finally(() => { if (本次) set初检中(false); });
        外部模型目录.read().then(next => { if (本次) set目录(next); },
          error => { if (本次) set目录({ ...外部模型目录.value, ...error.目录, 错: error.message }); });
        return () => { 本次 = false; };
      }, [会话, 系统设置]);
      const 上次可见 = React.useRef(active);
      React.useEffect(() => {
        const 重开 = active && !上次可见.current;
        上次可见.current = active;
        if (!active) return;
        let 可写 = true, 次 = 0;
        const 读开关 = async (检测 = false) => {
          const 本次 = ++次;
          try {
            const next = 检测 ? await 子代理请求("/check", {}) : await 子代理请求();
            if (!可写 || 本次 !== 次) return;
            setValue(old => old ? { ...old, 开关: next.开关, 共享能力: next.共享能力 } : old);
            set编辑(old => old ? { ...old, 开关: next.开关 } : old);
            更新检测(next);
          } catch (error) { if (可写 && 本次 === 次) 说("page", "ready", error.message, true); }
        };
        const 改了 = () => void 读开关();
        if (重开) void 读开关(true);
        if (typeof window !== "undefined") window.addEventListener("blueprint-agents-changed", 改了);
        return () => { 可写 = false; if (typeof window !== "undefined") window.removeEventListener("blueprint-agents-changed", 改了); };
      }, [会话, 系统设置, active]);
      const 基准 = value;
      const 设置 = 编辑 || 基准;
      const DSH模型 = (系统设置 ? null : 设置?.全局模型) || 全局目录?.default;
      // 默认目录决定顺序，后台返回的信息按键合并，更新开关和检测结果时卡片留在原位。
      const Agent表 = new Map(Agent管理目录.map(item => [item.key, item]));
      for (const item of value?.目录 || []) Agent表.set(item.key, { ...Agent表.get(item.key), ...item });
      const 子代理们 = [...Agent表.values()];
      const 可选Magpie = key => Magpie可用 && Magpie.适配执行者?.includes(key) && Magpie.模型们?.length > 0;
      const 展开的ACP = 子代理们.filter(({ key, 驱动 }) => 驱动 === "ACP" && 展开.has(key) && value?.检查?.[key]?.程序?.在
        && (可选Magpie(key) || Magpie已选(设置?.模型?.[key]?.model) || (value.检查[key].登录 !== false && !value.测试?.[key]?.需要登录))).map(item => item.key).join(",");
      const ACP设置 = JSON.stringify(展开的ACP.split(",").map(key => value?.模型?.[key] || null));
      React.useEffect(() => {
        if (!active || !展开的ACP) return;
        let 本次 = true;
        for (const key of 展开的ACP.split(",")) {
          const path = "/models?agent=" + encodeURIComponent(key) + "&refresh=1" + (q ? "&" + q.slice(1) : "");
          子代理请求(path).then(next => {
            if (本次) setACP目录(旧 => ({ ...旧, [key]: next?.[key] || {} }));
          }, error => {
            if (本次) setACP目录(旧 => ({ ...旧, [key]: { 错: error.message } }));
          });
        }
        return () => { 本次 = false; };
      }, [会话, 展开的ACP, ACP设置, value?.状态序, active, 网关模型标识]);
      // 开关和模型即时保存。失败时回到已保存的设置。
      const 最新修改 = React.useRef(null);
      const 读外部目录 = async () => {
        try {
          const next = await 外部模型目录.read();
          if (alive.current && 当前会话.current === 会话) set目录(next);
        } catch { /* 保存已经完成，目录会在下次打开时重新读取。 */ }
      };
      const 存 = (next, 开关变更 = {}) => run("page", "save", async () => {
        说("page", "save", "");
        const 原 = 可存设置(基准), 新 = 可存设置(next);
        const 改动 = { 开关: 开关变更, 模型: Object.fromEntries(Object.entries(新.模型)
          .filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(原.模型[key]))) };
        const body = { 改动, ...(JSON.stringify(新.全局模型) !== JSON.stringify(原.全局模型) ? { 全局模型: 新.全局模型 } : {}) };
        let saved;
        try { saved = 系统设置 ? await 子代理请求("/defaults", body) : await 子代理请求("/save", { session: 会话, ...body }); }
        catch (error) {
          const 启用项 = Object.keys(开关变更).find(key => key !== "dsh" && 开关变更[key]);
          const 实际 = body.全局模型 || 启用项 ? await 子代理请求(q).catch(() => null) : null;
          if (alive.current && 当前会话.current === 会话 && 最新修改.current === next) {
            set编辑(null);
            if (启用项) {
              if (实际) 更新检测(实际);
              展开Agent(启用项);
              说(启用项, "ready", error.message, true);
              return;
            }
            if (实际) setValue(current => ({ ...current, 全局模型: 实际.全局模型 }));
          }
          throw error;
        }
        if (alive.current && 当前会话.current === 会话) {
          if (最新修改.current === next) set编辑(null);
          if (saved.默认保存错误) 说("page", "save", 译("项目已保存，新建默认保存失败：{error}", { error: saved.默认保存错误 }), true);
          else 说("page", "save", 译("已保存"));
          if ("codex" in 改动.模型 || "claudeCode" in 改动.模型) void 读外部目录();
        }
        // 顶栏的额度（11-30 用户：「我把外置节点关掉，上面的剩余额度也消失，打开就出现」）：存好了就告诉它马上重查开着哪家，不等它每分钟那一次。
        if (Object.keys(开关变更).length) try { window.dispatchEvent(new Event("blueprint-agents-changed")); } catch {}
        return saved;
      });
      const 改设置 = (next, 开关变更) => { 最新修改.current = next; set编辑(next); 存(next, 开关变更); };
      const 改系统模型 = 模型 => run("page", "save", async () => {
        说("page", "save", "");
        const 存下的 = await 模型请求("connections/default", 模型);
        if (alive.current && 当前会话.current === 会话) {
          全局目录序.current++;
          set全局目录(旧 => ({ ...旧, default: 存下的 }));
          说("page", "save", 译("已保存"));
        }
      });
      // 在终端里登录时，每 4 秒查一次，登上就停；最多等 3 分钟。
      React.useEffect(() => {
        if (!waiting) return;
        let rounds = 0;
        const timer = setInterval(async () => {
          rounds++;
          const next = await 子代理请求("/check", { session: 会话 }).catch(() => null);
          if (!alive.current || 当前会话.current !== 会话) return;
          if (next) 更新检测(next);
          const done = next?.检查?.[waiting]?.登录 === true;
          if (done || rounds >= 45) {
            setWaiting("");
            if (done) void 检测(waiting);
            else 说(waiting, "ready", 译("还没看到登录成功，登录完点「检测」"), true);
          }
        }, 4000);
        return () => clearInterval(timer);
      }, [waiting]);
      const toggle = (item, on) => {
        说(item.key, "ready", "");
        改设置({ ...设置, 开关: { ...设置.开关, [item.key]: on } }, { [item.key]: on });
      };
      // 去登录：开终端跑原生登录。本来没登录的，每 4 秒查一次，登上就自动再检测；
      // 状态显示登着、是测试说登录失效的，查登录状态看不出区别，让用户登完自己点「检测」。
      const login = (item, region) => run(item.key, "ready", async () => {
        const 已登录 = value?.检查?.[item.key]?.登录 === true;
        try { await 子代理请求("/login", { key: item.key, region }); }
        catch (error) {
          const 命令 = region ? "" : value?.检查?.[item.key]?.登录命令;
          if (命令) throw new Error(error.message + 译("：") + 命令);
          throw error;
        }
        if (!alive.current || 当前会话.current !== 会话) return;
        if (!已登录 && item.驱动 !== "ACP") setWaiting(item.key);
        说(item.key, "ready", 已登录 || item.驱动 === "ACP" ? 登录提示Of(item) : "");
        return 子代理请求(q);
      });
      // 安装（11-30）：dsh 不随装 Codex、Claude Code。请 dsh 装和当前版本同一份的提供方包（只装包、不启用官方插件），装完后台重新检测这一家。
      const install = item => run(item.key, "ready", async () => {
        说(item.key, "ready", 译("正在安装，要下载一会儿……"));
        const next = await 子代理请求("/install", { key: item.key, session: 会话 });
        if (!alive.current || 当前会话.current !== 会话) return;
        说(item.key, "ready", next?.安装?.要重启 ? 译("装好了，退出 DeepSeek Harness 再打开后生效") : "");
        return next;
      });
      async function 检测(key, 只刷新 = false) {
        说(key, "ready", "");
        到(key, "程序");
        try {
          const next = await 子代理请求("/check", { key, session: 会话 });
          if (!alive.current || 当前会话.current !== 会话) return;
          更新检测(next);
          const c = next?.检查?.[key];
          if (!c) throw new Error(译("服务未返回此 Agent 的检测结果。"));
          if (只刷新 || !c.程序?.在) return;
          const ACP = 子代理们.some(item => item.key === key && item.驱动 === "ACP");
          const 已选 = 设置?.模型?.[key] || {};
          const 选的 = Magpie已选(已选.model) ? {} : 已选;
          if (c.登录 !== true && !(ACP && c.登录 == null)) return;
          到(key, "测试");
          const after = await 子代理请求("/try", { key, session: 会话, model: 选的.model || "", effort: 选的.effort || "" });
          if (alive.current && 当前会话.current === 会话) 更新检测(after);
        } catch (error) { if (alive.current && 当前会话.current === 会话) 说(key, "ready", error.message, true); }
        finally { if (alive.current && 当前会话.current === 会话) 到(key, ""); }
      }
      const 选模型 = (item, model, effort) => {
        说(item.key, "model", "");
        改设置({ ...设置, 模型: { ...设置.模型, [item.key]: { model, effort } } });
      };
      const 档名 = effort => effort === "off" ? 译("关闭思考") : effort === "default" ? 译("模型默认") : effort[0].toUpperCase() + effort.slice(1);
      const 模型选择 = (item, 灰 = false) => {
        const 选的 = 设置?.模型?.[item.key] || {}, 关 = 灰 || !value || !!busy || !可改;
        const ACP = item.驱动 === "ACP";
        const 目 = ACP ? ACP目录[item.key] : 目录?.[item.key], 当前 = 目?.当前;
        const 原生 = (目?.模型们 || []).filter(row => row.id && row.来源 !== "magpie");
        const 代理目录 = new Map((目?.模型们 || []).filter(行 => 行.来源 === "magpie").map(行 => [行.id, 行]));
        const 网关 = 可选Magpie(item.key) ? Magpie.模型们.map(行 => 代理目录.get(行.id) || { ...行, 档们: [] }) : [];
        const 模型们 = [...原生, ...网关];
        const 当前匹配 = 目?.设置 && 目.设置.model === (选的.model || "") && 目.设置.effort === (选的.effort || "");
        const 模型 = (当前匹配 ? 当前?.model : "") || 选的.model || 当前?.model || "";
        const 来自Magpie = Magpie已选(模型);
        const 该模型 = 模型们.find(row => row.id === 模型);
        const 配置模型 = 该模型 || (当前匹配 ? 模型们.find(row => row.id === 选的.model) : null);
        const 档 = (当前匹配 ? 当前?.effort : "") || 选的.effort || (模型 === 当前?.model ? 当前.effort : "") || 配置模型?.默认档 || "";
        const 档们 = (配置模型?.档们 ?? (来自Magpie || (ACP && 模型 !== 当前?.model) ? [] : 目?.档们) ?? []).filter(Boolean);
        const 有目录 = 模型们.length > 0 || 来自Magpie;
        const 错 = 目?.错 || (!ACP && (!目 || item.key === "codex") ? 目录?.错 : "");
        const 档位占位 = 档们.length ? 译("模型默认") : !目 && !错 && !灰 ? 译("正在读模型…")
          : 目 && !错 && (该模型 || (模型 && 当前?.model === 模型)) ? 译("未提供档位") : 译("未读取到");
        const 提示 = 来自Magpie && Magpie && !该模型 ? 译("此 Magpie 模型暂不可用，也可以改选原生模型。")
          : ACP && 灰 ? "" : 错 ? (有目录 ? 译("模型列表加载失败，仍显示上次的列表：{error}", { error: 错 }) : 译("模型列表加载失败：{error}", { error: 错 })) : !目 ? 译("正在加载模型列表…") : "";
        const 换模型 = model => {
          if (model === 模型 || (!model && !来自Magpie)) return;
          const row = 模型们.find(row => row.id === model);
          const effort = ACP || row?.来源 === "magpie" || 来自Magpie ? "" : item.key === "codex" ? row?.默认档 || "" : 选的.effort || "";
          选模型(item, model, effort);
        };
        return h(React.Fragment, null, h("span", { className: "bpa-pick", "aria-busy": !目 && !错 && (!ACP || !灰) },
          h("select", { "aria-label": 译("{name}用的模型", { name: item.名 }), title: 译("模型"),
            value: 模型, disabled: 关 || !有目录, onChange: event => 换模型(event.target.value) },
            [...(!该模型 ? [h("option", { key: 模型 || "未读", value: 模型, disabled: true }, 来自Magpie ? "Magpie · " + 模型.slice(7) : 模型 || 译("未读取到"))] : []),
              ...原生.map(row => h("option", { key: row.id, value: row.id }, row.名字 || row.id)),
              ...(网关.length ? [h("optgroup", { key: "magpie", label: "Magpie" }, 网关.map(row => h("option", { key: row.id, value: row.id }, row.名字 || row.id)))] : [])]),
          h("select", { "aria-label": 译("{name}的思考程度", { name: item.名 }), title: 译("思考程度"), value: 档,
            disabled: 关 || !档们.length,
            onChange: event => { if (event.target.value && event.target.value !== 档) 选模型(item, 选的.model || "", event.target.value); } },
            !档们.includes(档) ? h("option", { key: 档 || "未读", value: 档, disabled: true }, 档 ? 档名(档) : 档位占位) : null,
            ...档们.map(effort => h("option", { key: effort, value: effort }, 档名(effort))))),
          来自Magpie ? 按钮(译("恢复为 Agent 默认"), () => 换模型(""), 关) : null,
          提示 ? h("span", { className: "bpa-note", role: "status" }, 提示) : null);
      };
      // 系统设置服务原生 DSH 会话，项目里只提供新节点的模型建议。
      const 全局选择 = () => {
        const 值 = DSH模型, 有目录 = !!全局目录?.groups?.some(group => group.models?.length), 关 = !value || !!busy || !可改 || !有目录;
        const 单 = [];
        for (const g of 全局目录?.groups || []) {
          if (g.id === "blueprint-magpie" && !Magpie可用) continue;
          for (const m of g.models || [])
            单.push({ provider: g.id, model: m.id, 名字: m.name || m.id, 档们: (m.reasoning && m.reasoning.efforts) || [] });
        }
        let 当前 = 值 ? 单.find(x => x.provider === 值.provider && x.model === 值.model) : null;
        const 网关不可用 = 值?.provider === "blueprint-magpie" && !当前;
        if (值 && !当前) {
          当前 = { provider: 值.provider, model: 值.model, 名字: 值.model, 档们: [], disabled: 网关不可用 };
          单.unshift(当前);
        }
        const 档们 = 当前?.档们?.length ? 当前.档们 : (值?.reasoningEffort ? [{ id: 值.reasoningEffort }] : []);
        const 改 = (provider, model, effort) => {
          const 全局模型 = { provider, model, ...(effort ? { reasoningEffort: effort } : {}) };
          if (系统设置) 改系统模型(全局模型);
          else 改设置({ ...设置, 全局模型 });
        };
        const 换模型 = key => {
          const 选 = 单.find(x => `${x.provider}|${x.model}` === key);
          if (!选) return;
          // 换了模型，原来那档新模型也有就留着，没有就用它的默认档。
          const 档 = 系统设置 && 选.档们.some(x => x.id === 值?.reasoningEffort) ? 值.reasoningEffort : "";
          改(选.provider, 选.model, 档);
        };
        const 原生 = 单.filter(x => x.provider !== "blueprint-magpie");
        const 网关 = 单.filter(x => x.provider === "blueprint-magpie");
        const 选项 = x => h("option", { key: `${x.provider}|${x.model}`, value: `${x.provider}|${x.model}`, disabled: x.disabled }, x.名字);
        return h(React.Fragment, null, h("span", { className: "bpa-pick", "aria-busy": !有目录 && !全局目录?.错 },
          h("select", { "aria-label": 系统设置 ? 译("DSH 直接对话的默认模型") : 译("新节点的建议模型"), title: 全局目录?.错 ? 译("查不到可选的模型：{error}", { error: 全局目录.错 }) : 译("模型"), value: 当前 ? `${当前.provider}|${当前.model}` : "", disabled: 关, onChange: event => 换模型(event.target.value) },
            [!当前 ? h("option", { key: "无", value: "" }, 译("还没选模型")) : null, ...原生.map(选项),
              ...(网关.length ? [h("optgroup", { key: "magpie", label: "Magpie" }, 网关.map(选项))] : [])]),
          系统设置 ? h("select", { "aria-label": 译("DSH agent 的思考程度"), title: 译("思考程度"), value: 值?.reasoningEffort || "", disabled: 关 || !当前 || 网关不可用, onChange: event => 改(当前.provider, 当前.model, event.target.value) },
            [!值?.reasoningEffort ? h("option", { key: "default", value: "" }, 译("模型默认")) : null,
              ...档们.map(x => h("option", { key: x.id, value: x.id }, x.id))]) : null),
          网关不可用 && Magpie ? h("span", { className: "bpa-note", role: "status" }, 译("此 Magpie 模型暂不可用，也可以改选原生模型。"))
            : 全局目录?.错 || !有目录 ? h("span", { className: "bpa-note", role: "status" }, 全局目录?.错 ? (有目录 ? 译("模型列表加载失败，仍显示上次的列表：{error}", { error: 全局目录.错 }) : 译("模型列表加载失败：{error}", { error: 全局目录.错 })) : 译("正在加载模型列表…")) : null);
      };
      const 按钮 = (文字, onClick, disabled = false) => h("button", {
        type: "button", className: "bpa-btn",
        disabled: !!busy || disabled, onClick,
      }, 文字);
      const 拨钮 = (item, on, { disabled, title, 查看步骤 = false }) => h("button", {
        type: "button", role: "switch", className: "bpa-switch", "aria-checked": on,
        "aria-label": item.key === "dsh" ? 译("允许 Blueprint 把活交给 DSH agent") : 译("允许 Blueprint 把活交给 {name}", { name: item.名 }),
        "aria-controls": 查看步骤 ? 详情ID(item.key) : undefined,
        title, disabled: !查看步骤 && (!value || !!busy || !可改 || disabled),
        onClick: () => 查看步骤 ? 展开Agent(item.key) : toggle(item, !on),
      }, h("i", { "aria-hidden": true }));
      const 工具共享 = item => {
        const on = value?.共享能力?.[item.key] !== false;
        const id = `${页面ID}-${item.key}`;
        return h("div", { key: "share-tools", className: "bpa-share" },
          h("div", { className: "bpa-share-copy" },
            h("label", { htmlFor: id }, 译("共享 Blueprint 工具")),
            h("p", { id: `${id}-description` }, 译("允许此 Agent 在本机所有项目中使用分工、纸条和媒体工具。"))),
          h("button", { id, type: "button", role: "switch", className: "bpa-switch", "aria-checked": on,
            "aria-describedby": `${id}-description`, disabled: !value || !!busy, onClick: () => run("page", "save", async () => {
              说("page", "save", "");
              const saved = await 子代理请求("/switch", { session: 会话, key: "共享能力", agent: item.key, on: !on });
              if (alive.current && 当前会话.current === 会话) 说("page", "save", 译("已保存"));
              return saved;
            }),
          }, h("i", { "aria-hidden": true })));
      };
      const 行 = (item, 状态字, 选项) => Agent设置卡(item, 状态字, {
        ...选项, id: 详情ID(item.key), 打开: 展开.has(item.key),
        切换: () => set展开(旧 => {
          const 新 = new Set(旧);
          if (!新.delete(item.key)) 新.add(item.key);
          return 新;
        }),
      });
      const 内置行 = item => {
        const 外部开着 = 子代理们.some(x => x.驱动 !== "内置" && 设置?.开关?.[x.key]);
        const on = !外部开着 || 设置?.开关?.[item.key] !== false;
        const 提示 = !可改 ? 译("先打开一个项目") : !外部开着 ? 译("至少保留一个 Agent 启用。") : !on ? 译("DeepSeek Harness 仍可拆分和安排工作。") : "";
        return 行(item, on ? 译("已启用") : 译("未打开"), {
          已启用: on,
          开关: 拨钮(item, on, { disabled: !外部开着, title: 提示 }),
          详情: [连接进度(连接步骤(译("内置程序"), true)),
            设置行(译(系统设置 ? "默认模型" : "新节点的建议模型"), 全局选择())],
        });
      };
      const 外部行 = item => {
        const { key } = item, ACP = item.驱动 === "ACP";
        const c = value?.检查?.[key], on = !!设置?.开关?.[key];
        const 查着 = !!阶段[key], 等登录 = waiting === key, 安装中 = busy === key + ":ready" && !!c && !c.程序?.在;
        const 有程序 = c?.程序?.在 === true, 登录亮 = 有程序 && c.登录 === true;
        const { model, effort } = 设置?.模型?.[key] || {};
        const 走Magpie = Magpie已选(model);
        const Magpie模型可用 = Magpie有模型(model);
        const 选中模型测试 = value?.测试?.[key];
        const 共享模型测试 = 走Magpie && 选中模型测试?.model === model ? 选中模型测试 : null;
        const 测 = value?.原生测试 ? value.原生测试[key] : 共享模型测试 ? null : 选中模型测试;
        const 原生就绪 = 走Magpie ? 有程序 && (登录亮 || (ACP && c.登录 == null)) && 测?.通过 === true
          : value?.就绪?.[key] === true;
        const 可启用 = 有程序 && (value?.可启用?.[key] ?? (原生就绪 || 共享模型测试?.通过 === true));
        const 要登录 = 有程序 && (测?.需要登录 === true || c.登录 === false || (!ACP && !登录亮));
        const 禁用操作 = 查着 || 等登录;
        const 运行消息 = 话[key]?.step === "ready" && 话[key].text ? 话[key] : null;
        const 后端有Agent = value?.目录?.some(项 => 项.key === key) ?? Object.hasOwn(value?.开关 || {}, key);
        const 需重启 = !!item.安装页 && !!value && !c && (!后端有Agent || 运行消息?.text === "没有这家 Agent");
        const 未知状态 = 需重启 ? 译("需重启") : 初检中 ? 译("检测中…") : 译("状态暂不可用");
        const 未安装 = !!c && !有程序;
        const 安装CLI = item.安装目标 === "CLI";
        const 缺程序状态 = 安装CLI ? 译("未安装 CLI") : 译("未安装");
        const 状态字 = 安装中 ? 译("安装中…") : 查着 ? 译("检测中…") : 等登录 ? 译("等待登录…")
          : 需重启 ? 未知状态 : 未安装 ? 缺程序状态 : 可启用 ? (on ? 译("已启用") : 译("未打开"))
          : on ? 译("已开启，暂不可用") : !c ? 未知状态
          : 要登录 ? 译("待登录") : 测?.通过 === false ? 译("检测未通过") : 译("待检测");
        const 检测钮 = (只刷新 = false) => 按钮(!c ? 译("重试") : 只刷新 ? 译("刷新状态") : 译("检测"),
          () => 检测(key, 只刷新), !value || 禁用操作 || (!c && 初检中));
        const 登录钮 = (文字, region) => 按钮(文字, () => login(item, region), 禁用操作);
        const 安装钮 = () => item.安装页
          ? h("a", { className: "bpa-btn", href: item.安装页, target: "_blank", rel: "noopener noreferrer", title: 译("安装指南") }, 安装CLI ? 译("安装 CLI") : 译("安装"))
          : 按钮(译("安装"), () => install(item), 禁用操作);
        const 主操作 = 安装中 || 禁用操作 ? null
          : 需重启 ? 安装钮()
          : !c ? (value && !初检中 ? 检测钮(true) : null)
          : !有程序 ? 安装钮() : 要登录 ? 登录钮(译("登录")) : !原生就绪 ? 检测钮() : null;
        const 查程序 = 阶段[key] === "程序" || (!c && 初检中 && !需重启), 试跑中 = 阶段[key] === "测试";
        const 程序通过 = 有程序 && !查程序;
        const 登录通过 = 程序通过 && !要登录 && !等登录 && (登录亮 || 原生就绪);
        const 可试跑 = 程序通过 && !要登录 && !等登录;
        const 测试通过 = 原生就绪 && !禁用操作;
        const 程序状态 = 安装中 ? 译("安装中…") : 查程序 ? 译("检测中…") : !c ? 未知状态 : 有程序 ? 译("已安装") : 缺程序状态;
        const 登录状态 = 登录通过 ? 译("已登录") : 等登录 ? 译("等待登录…")
          : !程序通过 || 测?.需要登录 || c.登录 === false ? 译("待登录") : 译("登录状态未知");
        const 测试状态 = 试跑中 ? 译("测试中…") : 测试通过 ? 译("测试通过")
          : 可试跑 && 测?.通过 === false ? 译("检测未通过") : 译("待测试");
        const 消息 = 需重启 ? null : 运行消息;
        const 测试提示 = 测?.需要登录 && item.登录提示 ? 登录提示Of(item) : 测?.说明;
        // 登录状态未知的 ACP Agent 要试跑一轮，才能确认用户在终端登录后是否已可用。
        const 只刷新 = !有程序 || (要登录 && (!ACP || c.登录 != null));
        const 检测信息 = 需重启 ? 译("重启 Blueprint 后可检测此 Agent。")
          : !c ? (!初检中 && !查着 && !消息 ? 译("服务未返回此 Agent 的检测结果。") : "") : !有程序 ? c.程序?.说明 : 测?.通过 === false ? 测试提示
          : !ACP && c.登录 == null ? c.说明 : "";
        const 账号状态 = 走Magpie ? 译("原生账号：{status}", { status: 登录状态 }) : 登录状态;
        const 步骤 = h(React.Fragment, null,
          连接步骤(程序状态, 程序通过, !程序通过, 查程序 || 安装中, 程序通过 ? c.程序.版本 : ""),
          连接步骤(账号状态, 登录通过, 程序通过 && (要登录 || 等登录), 等登录),
          连接步骤(测试状态, 测试通过, 可试跑 && !测试通过, 试跑中));
        const 操作 = h("div", { className: "bpa-diagnostics-actions" },
          主操作,
          有程序 && key === "kimiCode" ? 登录钮(译("中国大陆登录"), "mainland-cn") : null,
          有程序 && !要登录 ? 登录钮(ACP && !原生就绪 ? 译("登录") : 译("重新登录")) : null,
          !需重启 && (原生就绪 || 要登录 || 未安装) ? 检测钮(只刷新) : null);
        const 模型消息 = 话[key]?.step === "model" ? 话[key].text : null;
        const 模型检测 = 走Magpie && Magpie模型可用 && 有程序 ? h("div", { className: "bpa-model-check" },
          h("span", { role: 模型消息 ? "alert" : "status" }, 模型消息 || (共享模型测试?.通过 === true ? 译("模型测试通过")
            : 共享模型测试?.通过 === false ? 译("模型测试未通过") : 译("模型待测试"))),
          按钮(busy === key + ":model" ? 译("测试中…") : 译("检测模型"), () => run(key, "model", () => {
            说(key, "model", "");
            return 子代理请求("/try", { key, session: 会话, model, effort: effort || "" });
          }), 禁用操作)) : null;
        const 详情 = [
          连接进度(步骤, 操作, 检测信息),
          ACP || !c || 有程序 ? 设置行(译("测试模型"), 模型选择(item, 查着 || (!有程序 || (!走Magpie && !可选Magpie(key)
            && (ACP ? 要登录 : !登录亮)))), 模型检测) : null,
          工具共享(item),
        ];
        const 查看步骤 = !on && (!可启用 || 禁用操作);
        const 开关 = 拨钮(item, on, { disabled: 查着, 查看步骤,
          title: 查看步骤 ? 译("查看连接步骤") : !可改 ? 译("先打开一个项目") : "" });
        return 行(item, 状态字, { 已启用: on && 可启用 && !禁用操作, 开关, 详情, 消息 });
      };
      const 保存状态 = busy === "page:save" ? 译("保存中…") : 话.page?.step === "save" && !话.page.bad ? 话.page.text : "";
      return h("div", { className: "bpa-page" },
        h("h2", { className: "bpa-title" }, 译("Agent 管理")),
        value?.错 || 话.page?.bad ? h("p", { className: "bpa-error", role: "alert" }, value?.错 || 话.page.text) : null,
        h("div", { className: "bpa-roster" }, 子代理们.map(item => {
          if (item.驱动 === "内置") return 内置行(item);
          if (item.驱动 === "待接入") return 行(item, 译("待接入"));
          return 外部行(item);
        })),
        h("span", { className: "bpa-save", role: "status" }, 保存状态));
    }
    // 左窗「软件」页（生成.mjs 原样嵌进 媒体页.js 的 factory，React 与 h 用那里的）。10-24 用户：跟 skill 页差不多 ——
    // 类别、名称、这台电脑装没装、一键安装。清单和装法在 studio 的 软件.js，本机共用、不分项目。
    // 11-24 用户：「把这四页的设计逻辑都向 skill 页对齐」——骨架照 Skill 页：标题＋一句说明、右上「重新检测」；
    // 类别一排（原来的分组）、搜索、按状态筛选带数；一行一款（名字、说明、状态灯、展开看命令和装在哪），最右是「安装」。
    const 软件接口 = "/studio/api/software";
    async function 软件请求(path = "", body) {
      const response = await fetch(软件接口 + path, { method: body ? "POST" : "GET", credentials: "same-origin", cache: "no-store",
        ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
      const data = await response.json().catch(() => null);
      if (!data) throw new Error(译("这一页的服务还没加载，重启 Blueprint 后再打开"));
      if (!data.ok) throw new Error(data.message || 译("操作失败"));
      return data.value;
    }
    // 装 Homebrew 是在终端里装的：每 4 秒查一次，看到就停，最多等 10 分钟。
    const 等brew上限 = 150;
    function 软件状态(row) {
      if (row.在) return { state: "on", text: 译("已安装") };
      if (row.装?.状态 === "排队") return { state: "busy", text: 译("排队中") };
      if (row.装?.状态 === "安装中") return { state: "busy", text: 译("安装中…") };
      if (row.装?.状态 === "失败") return { state: "bad", text: 译("安装失败") };
      return { state: "off", text: 译("未安装") };
    }
    // 筛选只分三种：装着的（排队、安装中）算在「未安装」里。
    const 软件筛选键 = state => state === "busy" ? "off" : state;
    function 软件页() {
      const 语言 = use界面语言(React);
      const [value, setValue] = React.useState(null);
      const [错, set错] = React.useState("");
      const [等brew, set等brew] = React.useState(0);
      const [读取中, set读取中] = React.useState(false);
      const [类别, set类别] = React.useState("all");
      const [筛选, set筛选] = React.useState("all");
      const [搜索, set搜索] = React.useState("");
      const [展开, set展开] = React.useState(null);
      const alive = React.useRef(true);
      React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
      const 收 = next => { if (alive.current) { setValue(next); set错(""); } };
      const 报错 = error => { if (alive.current) set错(error.message); };
      const 读 = () => { set读取中(true); return 软件请求().then(收, 报错).finally(() => { if (alive.current) set读取中(false); }); };
      // 类别和说明由服务端按当前语言给：换语言就重读一次。
      React.useEffect(() => { void 读(); }, [语言]);
      const 装着 = !!value?.软件们?.some(row => row.装 && row.装.状态 !== "失败");
      // 装着的时候每 2 秒悄悄刷一次进度，不动「重新检测」按钮（12-02 用户：装软件时按钮在「重新检测」和「正在检测…」之间一直闪）。
      React.useEffect(() => {
        if (!装着) return;
        const timer = setInterval(() => void 软件请求().then(收, 报错), 2000);
        return () => clearInterval(timer);
      }, [装着]);
      React.useEffect(() => {
        if (!等brew) return;
        let rounds = 0;
        const timer = setInterval(async () => {
          rounds++;
          const next = await 软件请求().catch(() => null);
          if (!alive.current) return;
          if (next) setValue(next);
          if (next?.brew?.在 || rounds >= 等brew上限) set等brew(0);
        }, 4000);
        return () => clearInterval(timer);
      }, [等brew]);
      const 安装 = key => 软件请求("/install", { key }).then(收, 报错);
      const 装brew = () => 软件请求("/brew", {}).then(next => { 收(next); if (!next.brew.在) set等brew(Date.now()); }, 报错);
      const rows = (value?.软件们 || []).map(row => ({ ...row, ...软件状态(row) })), 有brew = !!value?.brew?.在;
      // 安装工具按系统：Mac 是 Homebrew（没有能点按钮装），Windows 是自带的 winget（没有就请用户去商店装，11-30）。
      const 管家 = value?.管家?.名 || "Homebrew", 能自己装管家 = value?.管家?.能自己装 !== false;
      const 类别们 = [...new Set(rows.map(row => row.类别))];
      const 范围 = 类别 === "all" ? rows : rows.filter(row => row.类别 === 类别);
      const 搜词 = 搜索.trim().toLocaleLowerCase();
      const 可见 = 范围.filter(row => (筛选 === "all" || 软件筛选键(row.state) === 筛选)
        && (!搜词 || [row.名, row.说, row.命令].some(text => text?.toLocaleLowerCase().includes(搜词))));
      const 过滤项 = [["all", 译("全部"), 范围.length], ["on", 译("已安装")], ["off", 译("未安装")], ["bad", 译("安装失败")]]
        .map(([key, label, count]) => [key, label, count ?? 范围.filter(row => 软件筛选键(row.state) === key).length]);
      return h("div", { className: "bps-page bp-sk-page" },
        h("header", { className: "bp-sk-top" },
          h("div", { className: "bp-sk-heading" },
            h("div", null,
              h("h2", null, 译("软件")),
              h("p", { className: "bps-lede" }, 译("这台电脑共用 · 节点按任务调用，一键安装走 {name}", { name: 管家 }))),
            h("div", { className: "bp-sk-actions" },
              h("button", { type: "button", disabled: 读取中, onClick: () => void 读() }, 读取中 ? 译("正在检测…") : 译("重新检测")))),
          value && !有brew && !能自己装管家 ? h("div", { className: "bp-sk-add bps-brew" },
            h("p", null,
              h("strong", null, 译("一键安装要先有 {name}", { name: 管家 })),
              h("span", null, 译("winget 是 Windows 自带的软件安装工具（「应用安装程序」），这台电脑上没找到。请在 Microsoft Store 里安装或更新「应用安装程序」，装好后点「重新检测」。")))) : null,
          value && !有brew && 能自己装管家 ? h("div", { className: "bp-sk-add bps-brew" },
            h("p", null,
              h("strong", null, 译("一键安装要先有 Homebrew")),
              h("span", null, 等brew ? 译("正在等终端里的 Homebrew 装完，装好后这里会自动刷新。")
                : 译("Homebrew 是 Mac 上常用的软件安装工具，这台电脑还没有。点按钮会打开终端安装，过程中要输入开机密码。"))),
            h("button", { type: "button", className: "bp-sk-primary", disabled: !!等brew, onClick: () => void 装brew() }, 等brew ? 译("等待安装…") : 译("安装 Homebrew"))) : null,
          value && h("div", { className: "bp-sk-scenarios", role: "group", "aria-label": 译("软件类别") },
            [["all", 译("全部类别")], ...类别们.map(name => [name, name])].map(([key, name]) =>
              h("button", { key, type: "button", "aria-pressed": 类别 === key,
                onClick: () => { set类别(key); set筛选("all"); set展开(null); } }, name))),
          value && h("input", { type: "search", className: "bp-sk-search", value: 搜索,
            "aria-label": 译("搜索软件"), placeholder: 译("搜索名称或说明"), onChange: event => set搜索(event.target.value) }),
          value && h("div", { className: "bp-sk-filters", role: "group", "aria-label": 译("按状态筛选") },
            过滤项.map(([key, label, count]) => h("button", { key, type: "button", "aria-pressed": 筛选 === key,
              onClick: () => set筛选(key) }, label, h("span", null, count))))),
        错 ? h("p", { className: "bps-error", role: "alert" }, 错) : null,
        !value && !错 ? h("p", { className: "bps-lede", role: "status" }, 译("正在检查这台电脑装了哪些软件…")) : null,
        value && h("div", { className: "bp-sk-results", "aria-busy": 读取中 },
          可见.length ? h("ul", { className: "bp-sk-list" }, 可见.map(row => {
            const 开 = 展开 === row.key, 能装 = (row.state === "off" || row.state === "bad") && row.能装 !== false;
            return h("li", { key: row.key, className: "bp-sk-item bps-row", "data-state": row.state, "aria-label": row.名 },
              h("div", { className: "bp-sk-line" },
                h("button", { type: "button", className: "bp-sk-row", "aria-expanded": 开, onClick: () => set展开(开 ? null : row.key) },
                  h("span", { className: "bp-sk-copy" }, h("strong", null, row.名), row.说 && h("span", null, row.说)),
                  h("span", { className: "bp-sk-state", "data-state": row.state }, row.text),
                  h("span", { className: "bp-sk-chevron", "aria-hidden": true })),
                能装 ? h("button", { type: "button", className: "bp-sk-toggle", disabled: !有brew, title: 有brew ? undefined : 译("先安装 {name}", { name: 管家 }),
                  "aria-label": 译("安装 {name}", { name: row.名 }), onClick: () => void 安装(row.key) }, row.state === "bad" ? 译("重试") : 译("安装")) : h("span", { "aria-hidden": true })),
              row.state === "bad" && row.装?.说明 ? h("p", { className: "bps-why" }, row.装.说明) : null,
              开 && h("div", { className: "bp-sk-detail" },
                h("p", null, row.类别 + " · " + 译("命令") + " ", h("code", null, row.命令)),
                h("p", null, row.位置 ? 译("装在 {path}", { path: row.位置 }) : row.能装 === false ? 译("这款软件在这台电脑上还不能一键安装") : 译("这台电脑上还没找到它。"))));
          })) : h("p", { className: "bp-sk-empty", role: "status" }, 搜词 ? 译("没有匹配的软件") : 译("这一类没有软件"))));
    }
// 旧版任务类型用于浏览；同一 Skill 可以出现在多个情境里。
const 技能情境 = Object.freeze([
  { id: 'general', get name() { return 译('办公'); }, get description() { return 译('读取资料、处理数据，交付 Word、Excel、PPT 与图表。'); }, skills: ['office-docx', 'office-xlsx', 'office-pptx', 'resource-reuse', 'markitdown', 'pdf', 'uv', 'graphviz', 'visualize', 'look'] },
  { id: 'game', get name() { return 译('游戏'); }, get description() { return 译('制作可玩的 2D／3D 游戏，支持 Godot 工程与 Phaser 网页游戏。'); }, skills: ['godot', 'phaser', 'blender', 'resource-reuse', 'draw', 'imagemagick', 'ffmpeg', 'look'] },
  { id: 'design', get name() { return 译('设计'); }, get description() { return 译('制作网页、界面与图文，复用设计资料并检查实际画面。'); }, skills: ['impeccable', 'open-design', 'resource-reuse', 'draw', 'imagemagick', 'look'] },
  { id: 'video', get name() { return 译('视频'); }, get description() { return 译('制作动画时间轴，加工音视频与素材，检查关键画面。'); }, skills: ['html-video', 'ffmpeg', 'resource-reuse', 'draw', 'imagemagick', 'look'] },
  { id: 'novel', get name() { return 译('小说'); }, get description() { return 译('写作与修订小说，保持人物、前文事实和作者文风。'); }, skills: ['novel-context', 'novel-revision'] },
  { id: '3d', name: '3D', get description() { return 译('制作实时场景、模型查看与空间展示，支持 Godot、Three.js 与 Blender。'); }, skills: ['godot', 'threejs', 'blender', 'resource-reuse', 'draw', 'imagemagick', 'ffmpeg', 'look'] },
  { id: 'more', get name() { return 译('文档'); }, get description() { return 译('读取办公材料、处理数据，制作报告、演示文稿与图表。'); }, skills: ['office-docx', 'office-xlsx', 'office-pptx', 'markitdown', 'pdf', 'uv', 'graphviz', 'visualize', 'ppt', 'typst', 'look'] },
].map(type => Object.freeze(Object.assign(type, { skills: Object.freeze(type.skills) }))));
    // 当前蓝图文件夹（外壳放在 __blueprintShared，换项目时发 blueprint-current-project）：给了就连这个项目自己的技能一起列（12-02 全部畅通）。
    const 当前项目根 = () => globalThis.__blueprintShared?.当前项目根 || "";
    // 来源照 dsh 的名字：项目里的、dsh 的、agents 的、插件带的。
    const 来源名 = row => row.来源 === "project-dsh" || row.来源 === "project-agents" ? 译("本项目")
      : row.来源 === "user-dsh" ? "dsh" : row.来源 === "user-agents" ? "agents"
      : row.插件 ? 译("插件 {name}", { name: row.插件 }) : 译("插件");

    async function 技能请求(path, options) {
      const response = await fetch("/studio/api/" + path, { cache: "no-store", ...options });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) throw new Error(data?.message || 译("操作失败"));
      return data;
    }

    function 技能正文({ name, file }) {
      const [文, set文] = React.useState(null);
      const [错, set错] = React.useState("");
      React.useEffect(() => {
        const 请求 = new AbortController();
        const query = new URLSearchParams({ 名: name, 文件: file, 项目: 当前项目根() });
        技能请求("skills/body?" + query, { signal: 请求.signal }).then(
          data => { if (!请求.signal.aborted) set文(data.文); },
          error => { if (!请求.signal.aborted) set错(error.message); });
        return () => 请求.abort();
      }, [name, file]);
      if (错) return h("p", { role: "alert" }, 错);
      return 文 === null ? h("p", { role: "status" }, 译("正在读取…"))
        : h("pre", { className: "bp-sk-body" }, 文);
    }

    function 技能页({ active }) {
      const 语言 = use界面语言(React);
      const [清单, set清单] = React.useState(null);
      const [错, set错] = React.useState("");
      const [目录错, set目录错] = React.useState("");
      const [刷新, set刷新] = React.useState(0);
      const [正文, set正文] = React.useState(null);
      const [保存, set保存] = React.useState(null);
      const [保存错, set保存错] = React.useState("");
      const [情境, set情境] = React.useState("all");
      const [筛选, set筛选] = React.useState("all");
      const [搜索, set搜索] = React.useState("");
      const [添加, set添加] = React.useState(false);
      const [读取中, set读取中] = React.useState(false);
      const [项目, set项目] = React.useState(当前项目根);
      React.useEffect(() => {
        const 听 = () => set项目(当前项目根());
        window.addEventListener("blueprint-current-project", 听);
        return () => window.removeEventListener("blueprint-current-project", 听);
      }, []);
      React.useEffect(() => {
        if (!active || 保存) { set读取中(false); return; }
        const 请求 = new AbortController();
        set错("");
        set读取中(true);
        Promise.resolve(服务端语言就绪()).then(() => 技能请求("skills?" + new URLSearchParams({ 项目 }), { signal: 请求.signal })).then(
          data => { if (!请求.signal.aborted) set清单(data); },
          error => { if (!请求.signal.aborted) set错(error.message); }).finally(() => {
          if (!请求.signal.aborted) set读取中(false);
        });
        return () => 请求.abort();
      }, [active, 刷新, 语言, 保存, 项目]);

      const 打开目录 = () => {
        set目录错("");
        void 技能请求("skills/open-folder", { method: "POST" }).catch(error => set目录错(error.message));
      };
      async function 切换启用(row) {
        set保存(row.文件);
        set保存错("");
        try {
          const { 开 } = await 技能请求("skills", { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ 名: row.名, 文件: row.文件, 开: !row.开, 项目 }) });
          set清单(current => ({ ...current, 行们: current.行们.map(item =>
            item.文件 === row.文件 ? { ...item, 开 } : item) }));
        } catch (error) {
          set保存错(译("无法更新 {name} 的启用状态", { name: row.名 }) + " · " + error.message);
        } finally {
          set保存(null);
        }
      }

      const 状态名 = { ready: 译("已启用"), archived: 译("已停用"), blocked: 译("依赖未就绪") };
      const 状态顺序 = { ready: 0, blocked: 1, archived: 2 };
      const rows = (清单?.行们 || []).map(row => ({
        ...row, 状态: !row.开 ? "archived" : row.条件?.available === false ? "blocked" : "ready",
      })).sort((a, b) => 状态顺序[a.状态] - 状态顺序[b.状态] || a.名.localeCompare(b.名));
      const 当前情境 = 技能情境.find(type => type.id === 情境);
      const 范围 = 当前情境 ? rows.filter(row => 当前情境.skills.includes(row.名)) : rows;
      const 搜词 = 搜索.trim().toLocaleLowerCase();
      const 可见 = 范围.filter(row => (筛选 === "all" || row.状态 === 筛选)
        && (!搜词 || [row.名, row.说].some(value => value?.toLocaleLowerCase().includes(搜词))));
      const 过滤项 = [["all", 译("全部"), 范围.length], ...Object.entries(状态名).map(([key, label]) =>
        [key, label, 范围.filter(row => row.状态 === key).length])];
      return h("div", { className: "bps-page bp-sk-page" },
        h("header", { className: "bp-sk-top" },
          h("div", { className: "bp-sk-heading" },
            h("div", null,
              h("h2", null, "Skill"),
              h("p", { className: "bps-lede" }, 译("节点能用的全部 Skill · Agent 按任务自动调用"))),
            h("div", { className: "bp-sk-actions" },
              h("button", { type: "button", disabled: 读取中, onClick: () => set刷新(n => n + 1) }, 读取中 ? 译("正在读取…") : 译("刷新")),
              清单 && h("button", { type: "button", className: "bp-sk-primary", "aria-expanded": 添加,
                onClick: () => set添加(!添加) }, 译("添加 Skill")))),
          清单 && 添加 && h("div", { className: "bp-sk-add" },
            h("p", null, 译("把包含 SKILL.md 的整个文件夹放进下面的目录，然后点刷新。SKILL.md 开头需要填写 name 和 description。")),
            h("code", null, 清单.目录),
            清单.可打开目录 && h("button", { type: "button", onClick: 打开目录 }, 译("打开 Skill 文件夹")),
            目录错 && h("p", { role: "alert" }, 目录错)),
          清单 && h("div", { className: "bp-sk-scenarios", role: "group", "aria-label": 译("任务类型") },
            [{ id: "all", name: 译("全部情境") }, ...技能情境].map(type =>
              h("button", { key: type.id, type: "button", "aria-pressed": 情境 === type.id,
                onClick: () => { set情境(type.id); set筛选("all"); set正文(null); } }, type.name))),
          当前情境 && h("p", { className: "bps-lede" }, 当前情境.description),
          清单 && h("input", { type: "search", className: "bp-sk-search", value: 搜索,
            "aria-label": 译("搜索 Skill"), placeholder: 译("搜索名称或说明"), onChange: event => set搜索(event.target.value) }),
          清单 && h("div", { className: "bp-sk-filters", role: "group", "aria-label": 译("按状态筛选") },
            过滤项.map(([key, label, count]) => h("button", { key, type: "button", "aria-pressed": 筛选 === key,
              onClick: () => set筛选(key) }, label, h("span", null, count))))),
        保存错 && h("p", { className: "bps-error", role: "alert" }, 保存错),
        错 && h("p", { className: "bps-error", role: "alert" }, 错),
        !清单 && !错 && h("p", { className: "bps-lede", role: "status" }, 译("正在读取…")),
        清单 && h("div", { className: "bp-sk-results", "aria-busy": 读取中 },
          可见.length ? h("ul", { className: "bp-sk-list" }, 可见.map(row => {
            const 展开 = 正文 === row.文件;
            const 动作 = row.开 ? 译("停用此 Skill") : 译("启用此 Skill");
            return h("li", { className: "bp-sk-item", key: row.文件 },
              h("div", { className: "bp-sk-line" },
                h("button", { type: "button", className: "bp-sk-row", "aria-expanded": 展开,
                  onClick: () => set正文(展开 ? null : row.文件) },
                  h("span", { className: "bp-sk-copy" }, h("strong", null, row.名, h("em", { className: "bp-sk-source" }, 来源名(row))), row.说 && h("span", null, row.说)),
                  h("span", { className: "bp-sk-state", "data-state": row.状态 }, 状态名[row.状态]),
                  h("span", { className: "bp-sk-chevron", "aria-hidden": true })),
                h("button", { type: "button", className: "bp-sk-toggle", disabled: Boolean(保存) || row.可改 === false,
                  title: row.可改 === false ? 译("插件自带的 Skill，开关要到 DeepSeek Harness 的插件里管") : undefined,
                  "aria-label": 动作 + " · " + row.名, onClick: () => void 切换启用(row) },
                  保存 === row.文件 ? 译("保存中…") : 动作)),
              展开 && h("div", { className: "bp-sk-detail" },
                row.条件?.available === false && h("p", { className: "bp-sk-condition" },
                  [row.条件.message, row.条件.solution].filter(Boolean).join(" ")),
                h(技能正文, { name: row.名, file: row.文件 })));
          })) : h("p", { className: "bp-sk-empty", role: "status" },
            搜词 ? 译("没有匹配的 Skill") : 译("暂无 Skill"))));
    }
    // 左窗「大师」页签（11-21，用户：「然后再 tab 上增加一个增加专家节点的预设的功能」「所有项目共用」）。
    // 11-24 用户：「专家页也完全照 Skill 页改」——下面 11-23 的两个页签、两列节点卡、不要标题和刷新，都换成 Skill 页那样：
    //   标题＋一句说明、右上「刷新」「新建专家」；类别一排（按带的技能落在哪个 Skill 情境）、搜索、按类筛选带数；
    //   一行一位（名字、一句话、系统自带（只 plan、spark）／自定义），右边星标；点一行、「新建专家」换到编辑那一屏，顶上「← 专家列表」回来。
    // 以下是 11-23 的旧说明，编辑那一屏（收藏、删除、简单／高级、保存）照旧：
    // 11-23 用户：「这个界面改成左右两个 tab，左边是专家列表，右边是新建/修改专家」——上面两个页签：
    //   专家列表：第一行「＋ 新建专家」，下面一行一位（名字、一句、带的技能，系统自带的标出来，右边一颗星）；点哪行都跳到右边那个页签；
    //   新建／修改专家：右上收藏、删除，下面名称、一句话介绍、带的技能、岗位页，右下保存（11-23 用户：「新建专家是专家列表的第一行，
    //   点击任何专家自动跳到右侧的 tab，修改专家界面右上有删除和收藏按键，右下角有保存按键，专家列表可以给专家星标」）。
    // 星标记在本机（localStorage `blueprint.masterStars`，一列名字），加了星的排在最前面。
    // 存在 ~/.blueprint/masters/（host 的 大师.js），后台 /studio/api/masters；系统自带的在仓库 blueprint/大师/，改它就是在用户那一层另存一张同名的。
    // 图上加节点选「专家」时挑的就是这里的卡。
    // 加节点时先记下新建请求，等对应的编辑页显示再打开新表单。
    let 大师待新建 = false;
    const 大师新建听们 = new Set();
    const 请求新建大师 = () => {
      大师待新建 = true;
      for (const 听 of 大师新建听们) 听();
    };
    window.addEventListener("blueprint-master-create", 请求新建大师);
    window.addEventListener("blueprint-open-left-tab", event => {
      if (event?.detail?.tab === "masters" && event.detail.新建) 请求新建大师();
    });
    async function 大师请求(path, options) {
      const response = await fetch("/studio/api/" + path, { cache: "no-store", credentials: "same-origin", ...options });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) throw new Error(data?.message || 译("操作失败"));
      return data;
    }
    const 删图标 = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"/></svg>';
    const 星标键 = "blueprint.masterStars";
    const 读星标 = () => { try { const v = JSON.parse(localStorage.getItem(星标键) || "[]"); return Array.isArray(v) ? v.map(String) : []; } catch { return []; } };
    const 存星标 = 们 => { try { localStorage.setItem(星标键, JSON.stringify(们)); } catch {} };
    /** 加了星的排最前面，其余照原来的先后。 */
    function 排专家(们 = [], 星们 = []) {
      const 星 = new Set(星们);
      return [...们].map((x, i) => [x, i]).sort(([a, i], [b, j]) => Number(星.has(b.名)) - Number(星.has(a.名)) || i - j).map(([x]) => x);
    }
    // 系统自带的只有 plan、spark（11-24 用户：「只有 spark 和 plan 是系统预设，其他的都是自定义！」）。界面自己认名字，不靠后台给的标记——后台没重开时也标对。
    const 系统专家 = 大 => 大?.名 === "plan" || 大?.名 === "spark";
    const 空大师 = () => ({ 原名: null, 名: "", 一句: "", 技能们: [], 岗位页: "", Agent: "dsh", 模型: null, 外部模型们: {}, 系统: false, 仓库: false });
    const 大师Agent名 = 类型 => Agent管理目录.find(项 => (项.类型 || "dsh") === (类型 || "dsh"))?.名 || "DeepSeek Harness";

    function 大师页({ active }) {
      use界面语言(React);
      const [们, set们] = React.useState(null);
      const [技能表, set技能表] = React.useState([]);
      const [挑, set挑] = React.useState(false), [挑词, set挑词] = React.useState("");
      const [错, set错] = React.useState("");
      const [稿, set稿] = React.useState(空大师);
      const [页, set页] = React.useState("列表");
      const [看插槽, set看插槽] = React.useState(false);
      const [Agent状态, setAgent状态] = React.useState(null);
      const [忙, set忙] = React.useState(false);
      const [话, set话] = React.useState("");
      const [星们, set星们] = React.useState(读星标);
      const [筛选, set筛选] = React.useState("all");
      const [搜索, set搜索] = React.useState("");
      const [情境, set情境] = React.useState("all");
      const [刷新, set刷新] = React.useState(0);
      const [读取中, set读取中] = React.useState(false);
      const 切星 = 名 => set星们(们 => { const 新 = 们.includes(名) ? 们.filter(x => x !== 名) : [...们, 名]; 存星标(新); return 新; });
      React.useEffect(() => {
        if (!active) return;
        const 请求 = new AbortController();
        set错(""); set读取中(true);
        大师请求("masters", { signal: 请求.signal }).then(
          data => { if (!请求.signal.aborted) set们(data.value.大师们); },
          error => { if (!请求.signal.aborted) set错(error.message); }).finally(() => { if (!请求.signal.aborted) set读取中(false); });
        大师请求("skills", { signal: 请求.signal }).then(
          data => { if (!请求.signal.aborted) // 封藏的也列：带上的技能开工时整份读进去，和 Skill 页开没开无关（11-24 用户：「里面只能选一个 audio 为什么？」）。
            set技能表((data.行们 || []).map(row => ({ 名: row.名, 说: row.说 || "" })).sort((a, b) => a.名.localeCompare(b.名))); },
          () => {});
        return () => 请求.abort();
      }, [active, 刷新]);
      React.useEffect(() => {
        if (!active || 页 !== "编辑") return;
        const 请求 = new AbortController();
        let 次 = 0;
        const 读 = async () => {
          const 本次 = ++次;
          const 结果 = await 大师请求("subagents/status", { signal: 请求.signal }).catch(() => null);
          if (!请求.signal.aborted && 本次 === 次) setAgent状态(结果?.value || null);
        };
        void 读();
        window.addEventListener("blueprint-agents-changed", 读);
        window.addEventListener("blueprint-agents-readiness-changed", 读);
        return () => {
          请求.abort();
          window.removeEventListener("blueprint-agents-changed", 读);
          window.removeEventListener("blueprint-agents-readiness-changed", 读);
        };
      }, [active, 页]);
      // 从图纸的加节点面板点「新建大师」过来：到右边那个页签，开一张新的。
      React.useEffect(() => {
        if (!active) return;
        const 开新的 = () => { if (!大师待新建) return; 大师待新建 = false; 新建(); };
        大师新建听们.add(开新的);
        开新的();
        return () => { 大师新建听们.delete(开新的); };
      }, [active]);

      const 选 = 大 => { set话(""); set看插槽(false); set挑(false); set稿({ ...空大师(), ...大, 原名: 大.名 }); set页("编辑"); };
      const 新建 = () => { set话(""); set看插槽(false); set挑(false); set稿(空大师()); set页("编辑"); };
      const 改 = (键, 值) => set稿(当前 => ({ ...当前, [键]: 值 }));
      async function 存() {
        if (!稿.名.trim()) { set话(译("要写名称")); return; }
        set忙(true); set话("");
        try {
          const { 原名, 名, 一句, 技能们, 岗位页, Agent, 模型, 外部模型们 } = 稿;
          const data = await 大师请求("masters", { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ 动作: "存", 原名, 名, 一句, 技能们, 岗位页, Agent, 模型, 外部模型们 }) });
          set们(data.value.大师们);
          set稿({ ...空大师(), ...data.value.大师, 原名: data.value.大师.名 });
          set话(译("已保存"));
          window.dispatchEvent(new Event("blueprint-masters-changed"));
        } catch (error) { set话(error.message); } finally { set忙(false); }
      }
      /** 删一位专家：编辑那一屏右上的「删除」和列表每行星标右边的删除键（11-25 用户：「专家页，收藏按钮右边加删除键」）共用。
          plan、spark 删不了；随 Blueprint 带的其余几位删了是在这台电脑上藏起来（后台记一张藏单），再存一张同名的就又出来。 */
      async function 删专家(名) {
        if (!名 || !window.confirm(译("删掉自定义节点「{name}」？已经加在图上的节点留着，但开工时找不到这张卡了。", { name: 名 }))) return;
        set忙(true); set话("");
        try {
          const data = await 大师请求("masters", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ 动作: "删", 名 }) });
          set们(data.value.大师们);
          window.dispatchEvent(new Event("blueprint-masters-changed"));
          if (页 === "编辑" && 稿?.原名 === 名) { set稿(空大师()); set页("列表"); }
          set星们(们 => { if (!们.includes(名)) return 们; const 新 = 们.filter(x => x !== 名); 存星标(新); return 新; });
        } catch (error) { set话(error.message); } finally { set忙(false); }
      }
      const 删 = () => 删专家(稿?.原名);

      const 挑词小 = 挑词.trim().toLocaleLowerCase();
      const 可加技能 = 技能表.filter(row => !稿.技能们.includes(row.名) && (!挑词小 || (row.名 + " " + row.说).toLocaleLowerCase().includes(挑词小)));
      const 类之 = { star: 大 => 星们.includes(大.名), system: 大 => 系统专家(大), mine: 大 => !系统专家(大) };
      const 过滤项 = () => [["all", 译("全部"), 范围.length], ["star", 译("星标")], ["system", 译("系统自带")], ["mine", 译("自定义")]]
        .map(([key, label, count]) => [key, label, count ?? 范围.filter(类之[key]).length]);
      const 搜词 = 搜索.trim().toLocaleLowerCase();
      const 当前情境 = 技能情境.find(type => type.id === 情境);
      const 范围 = 当前情境 ? (们 || []).filter(大 => (大.技能们 || []).some(名 => 当前情境.skills.includes(名))) : (们 || []);
      const 可见 = 排专家(范围, 星们).filter(大 => (筛选 === "all" || 类之[筛选](大))
        && (!搜词 || [大.名, 大.一句, 大师Agent名(大.Agent), ...(大.技能们 || [])].some(text => text?.toLocaleLowerCase().includes(搜词))));
      const 列表 = h("div", { className: "bps-page bp-sk-page bp-ms-page" },
        h("header", { className: "bp-sk-top" },
          h("div", { className: "bp-sk-heading" },
            h("div", null,
              h("h2", null, 译("自定义节点")),  // 11-30 用户：「新建自定义节点／自定义节点/新建自定义节点」
              h("p", { className: "bps-lede" }, 译("新建节点预设，用于新建节点时快速选择节点类型"))),
            h("div", { className: "bp-sk-actions" },
              h("button", { type: "button", disabled: 读取中, onClick: () => set刷新(n => n + 1) }, 读取中 ? 译("正在读取…") : 译("刷新")),
              h("button", { type: "button", className: "bp-sk-primary", onClick: 新建 }, 译("新建")))),  // 11-30 用户：「新建两个字」
          们 && h("div", { className: "bp-sk-scenarios", role: "group", "aria-label": 译("任务类型") },
            [{ id: "all", name: 译("全部情境") }, ...技能情境].map(type =>
              h("button", { key: type.id, type: "button", "aria-pressed": 情境 === type.id,
                onClick: () => { set情境(type.id); set筛选("all"); } }, type.name))),
          当前情境 && h("p", { className: "bps-lede" }, 译("带着这类 Skill 的自定义节点：") + 当前情境.description),
          们 && h("input", { type: "search", className: "bp-sk-search", value: 搜索,
            "aria-label": 译("搜索自定义节点"), placeholder: 译("搜索名称、介绍或技能"), onChange: event => set搜索(event.target.value) }),
          们 && h("div", { className: "bp-sk-filters", role: "group", "aria-label": 译("按类筛选") },
            过滤项().map(([key, label, count]) => h("button", { key, type: "button", "aria-pressed": 筛选 === key,
              onClick: () => set筛选(key) }, label, h("span", null, count))))),
        错 && h("p", { className: "bps-error", role: "alert" }, 错),
        !们 && !错 && h("p", { className: "bps-lede", role: "status" }, 译("正在读取…")),
        们 && h("div", { className: "bp-sk-results", "aria-busy": 读取中 },
          可见.length ? h("ul", { className: "bp-sk-list" }, 可见.map(大 => {
            const 亮 = 星们.includes(大.名);
            const 模型 = (大.Agent || "dsh") === "dsh" ? 大.模型 : 大.外部模型们?.[大.Agent];
            return h("li", { className: "bp-sk-item bp-ms-item", key: 大.名, "data-star": 亮 ? "" : undefined },
              h("div", { className: "bp-sk-line" },
                // 11-24 用户：「点击专家之后直接跳转修改界面，把修改按键删掉，把现在点一下出来这个半拉的东西的结构删掉」。
                h("button", { type: "button", className: "bp-sk-row", "aria-label": 译("修改") + " · " + 大.名, onClick: () => 选(大) },
                  h("span", { className: "bp-sk-copy" }, h("strong", null, 大.名), h("span", null, 大.一句 || 译("还没写介绍"))),
                  // 这一类节点用的模型（12-04）：设了才写，没设就是跟项目。
                  h("span", { className: "bp-ms-model" }, 大师Agent名(大.Agent),
                    模型?.model ? h("small", { title: 译("用它开的节点默认用这个模型") }, 模型.model) : null),
                  h("span", { className: "bp-ms-kind" }, 系统专家(大) ? 大.名 + " · " + 译("系统自带") : 译("自定义")),
                  h("span", { className: "bp-sk-chevron", "aria-hidden": true })),
                h("div", { className: "bp-ms-acts" },
                  h("button", { type: "button", className: "bp-ms-star", "aria-pressed": 亮, title: 亮 ? 译("取消星标") : 译("加星标"),
                    "aria-label": (亮 ? 译("取消星标") : 译("加星标")) + " " + 大.名, onClick: () => 切星(大.名) }, 亮 ? "★" : "☆"),
                  // 星标右边的删除键（11-25）：plan、spark 删不了，键灰着。
                  (() => { const 锁 = 系统专家(大);
                    return h("button", { type: "button", className: "bp-ms-del", disabled: 忙 || 锁, title: 锁 ? 译("系统自带的删不了") : 译("删除"),
                      "aria-label": 译("删除") + " " + 大.名, onClick: () => void 删专家(大.名), dangerouslySetInnerHTML: { __html: 删图标 } }); })())));
          })) : h("p", { className: "bp-sk-empty", role: "status" }, 搜词 ? 译("没有匹配的自定义节点") : 译("这一类没有自定义节点")),
          // 列表这一屏删专家失败的话写在列表下面。
          话 && h("p", { className: "bp-ms-note", role: "status" }, 话)));
      const 插槽页 = globalThis.__blueprintShared?.专家插槽页;
      const 用dsh = 稿.Agent === "dsh";
      const 可配插槽 = 用dsh && 稿.原名 && 稿.名.trim() === 稿.原名 && (们?.find(大 => 大.名 === 稿.原名)?.Agent || "dsh") === "dsh";
      const 显示插槽 = 看插槽 && !!可配插槽;
      const 高级 = 插槽页 ? h("div", { className: "bp-ms-adv" }, h(插槽页, { key: 稿.原名, 大师: 稿.原名, active, 岗位: { 文: 稿.岗位页, 技能们: 稿.技能们, 改: v => 改("岗位页", v), 存, 忙 } }))
        : h("p", { className: "bp-ms-note" }, 译("插槽页还没加载，重开 Blueprint 后再打开。"));
      const 可运行 = 项 => !Agent状态 || (项.类型 ? Agent状态.开关?.[项.key] === true && Agent状态.就绪?.[项.key] === true : Agent状态.开关?.dsh !== false);
      const 当前Agent = Agent管理目录.find(项 => (项.类型 || "dsh") === 稿.Agent);
      const DSH模型 = globalThis.__blueprintShared?.模型挑选, 外部模型 = globalThis.__blueprintShared?.外部模型选择;
      const 外部所选 = 稿.外部模型们?.[稿.Agent];
      const 改外部模型 = 值 => set稿(当前 => ({ ...当前, 外部模型们: { ...当前.外部模型们, [稿.Agent]: 值 } }));
      const Agent标题 = 译("执行 Agent");
      const Agent栏 = 系统专家({ 名: 稿.名.trim() })
        ? h("div", { className: "bp-ms-field bp-ms-agent" }, h("span", null, Agent标题),
            h("details", { className: "bp-ms-fixed-agent" },
              h("summary", { "aria-label": 译("执行 Agent：{name}，查看说明", { name: 大师Agent名("dsh") }) },
                h("span", null, 大师Agent名("dsh")), h("span", { "aria-hidden": true }, "ⓘ")),
              h("p", { className: "bp-ms-note" }, 译("{name} 是 Blueprint 内置节点，固定使用 DeepSeek Harness。", { name: 稿.名.trim() }))))
        : h("div", { className: "bp-ms-field bp-ms-agent" },
            h("label", null, h("span", null, Agent标题),
              h("select", { value: 稿.Agent, onChange: event => { 改("Agent", event.target.value); set挑(false); set看插槽(false); set话(""); } }, Agent管理目录.map(项 =>
                h("option", { key: 项.key, value: 项.类型 || "dsh" }, 项.名 + (可运行(项) ? "" : " · " + 译("未就绪")))))),
            当前Agent && !可运行(当前Agent) ? h("button", { type: "button", className: "bp-ms-link", onClick: () =>
              window.dispatchEvent(new CustomEvent("blueprint-open-left-tab", { detail: { tab: "agents" } })) }, 译("去 Agent 管理")) : null);
      const 模型栏 = h("div", { className: "bp-ms-field bp-ms-model-field" },
        用dsh && DSH模型 ? h(DSH模型, { 选: 稿.模型, set选: v => 改("模型", v), 偏档: 系统专家(稿) ? "low" : "high",
          说: 译("跟项目：用它开的节点照项目的模型") })
          : !用dsh && 外部模型 ? h(外部模型, { key: 稿.Agent, 类型: 稿.Agent, 选: 外部所选, set选: 改外部模型,
            可选: !忙 && (!当前Agent || 可运行(当前Agent)), 配置预设: true })
            : h("p", { className: "bp-ms-note" }, 译("模型挑选还没加载，重开 Blueprint 后再打开。")),
        !用dsh ? (外部所选 ? h("button", { type: "button", className: "bp-ms-link", onClick: () => 改外部模型(null) }, 译("恢复为 Agent 默认"))
          : h("p", { className: "bp-ms-note" }, 译("跟随 Agent 的模型设置"))) : null);
      const 编辑 = h("div", { className: "bps-page bp-sk-page bp-ms-page" },
        h("header", { className: "bp-sk-top" },
          h("button", { type: "button", className: "bp-ms-back", disabled: 忙, onClick: () => {
            if (显示插槽) set看插槽(false); else { set话(""); set页("列表"); }
          } }, 显示插槽 ? 译("← 返回节点设置") : 译("← 自定义节点列表")),
          h("div", { className: "bp-sk-heading" },
            h("h2", null, 显示插槽 ? 译("高级插槽") : 稿.原名 ? 译("修改「{name}」", { name: 稿.原名 }) : 译("新建自定义节点")),
            !显示插槽 && (用dsh || 稿.原名) ? h("div", { className: "bp-sk-actions bp-ms-edit-acts" },
              用dsh ? h("button", { type: "button", className: "bp-ms-slot-entry", disabled: 忙,
                "aria-expanded": 可配插槽 ? undefined : 看插槽, onClick: () => set看插槽(可配插槽 ? true : !看插槽) },
                译("高级插槽"), h("span", { className: "bp-sk-chevron", "aria-hidden": true })) : null,
              稿.原名 ? h("button", { type: "button", "aria-pressed": 星们.includes(稿.原名), onClick: () => 切星(稿.原名) }, 星们.includes(稿.原名) ? 译("★ 已收藏") : 译("☆ 收藏")) : null,
              稿.原名 && !系统专家(稿) ? h("button", { type: "button", className: "bp-ms-danger", disabled: 忙, onClick: () => void 删() }, 译("删除")) : null) : null),
          用dsh && 看插槽 && !可配插槽 ? h("p", { className: "bp-ms-note", role: "status" }, 译("保存后进入高级插槽")) : null),
        h("section", { className: "bp-sk-results bp-ms-edit", inert: 忙 || undefined },
        ...(显示插槽 ? [高级] : [
        h("div", { className: "bp-ms-runtime" }, Agent栏, 模型栏),
        用dsh && 稿.仓库 && 稿.原名 && 稿.名.trim() && 稿.名.trim() !== 稿.原名 ? h("p", { className: "bp-ms-note" }, 译("改了名字会另存成一个新的自定义节点；「{name}」名下的插槽不会跟过去。", { name: 稿.原名 })) : null,
        h("label", null, h("span", null, 译("名称")),
          h("input", { value: 稿.名, maxLength: 40, placeholder: 译("比如：PPT 制作"), onChange: event => {
            const 名 = event.target.value;
            set稿(当前 => ({ ...当前, 名, ...(系统专家({ 名: 名.trim() }) ? { Agent: "dsh" } : {}) }));
          } })),
        h("label", null, h("span", null, 译("一句话介绍：什么时候选它、它做什么（加节点时看到的就是这句）")),
          h("textarea", { rows: 3, value: 稿.一句, maxLength: 600, placeholder: 译("比如：做演示文稿，大纲、版式、成品 .pptx。要出 PPT 的活交给它。"), onChange: event => 改("一句", event.target.value) })),
        h("label", { className: "bp-ms-grow" }, h("span", null, 译("岗位页")),
          h("textarea", { rows: 6, value: 稿.岗位页, placeholder: 译("它是谁、怎么干活、交什么样的东西。"), onChange: event => 改("岗位页", event.target.value) })),
        // 带的技能一块一块摆，学插槽页（11-24 用户：「设计应该学丙，但是是在简单页」）：点「＋」在下面列出全部技能，点一行带上；块上的 × 拿掉。
        用dsh ? h("div", { className: "bp-ms-field" }, h("span", null, 译("带的技能（开工时整份读进去）")),
          h("div", { className: "bp-ms-blocks" },
            稿.技能们.map(名 => h("span", { key: 名, className: "bp-ms-block", title: 技能表.find(row => row.名 === 名)?.说 || 名 }, 名,
              h("button", { type: "button", "aria-label": 译("拿掉 {name}", { name: 名 }), onClick: () => 改("技能们", 稿.技能们.filter(x => x !== 名)) }, "×"))),
            h("button", { type: "button", className: "bp-ms-block is-add", "aria-expanded": 挑, "aria-label": 译("加一份技能"), onClick: () => { set挑(!挑); set挑词(""); } }, "＋")),
          挑 && h("div", { className: "bp-ms-pick" },
            h("input", { type: "search", value: 挑词, autoFocus: true, "aria-label": 译("搜技能"), placeholder: 译("搜技能名或说明"), onChange: event => set挑词(event.target.value) }),
            可加技能.length ? h("ul", null, 可加技能.map(row => h("li", { key: row.名 },
              h("button", { type: "button", onClick: () => 改("技能们", [...稿.技能们, row.名]) }, h("strong", null, row.名), row.说 ? h("span", null, row.说) : null))))
              : h("p", { className: "bp-ms-note" }, 技能表.length ? 译("没有匹配的技能") : 译("还没有技能，去 Skill 页加")))) : null])),
        !显示插槽 || 话 ? h("footer", { className: "bp-ms-foot" },
          话 ? h("p", { className: "bp-ms-note", role: "status" }, 话) : null,
          !显示插槽 ? h("button", { type: "button", className: "bp-sk-primary", disabled: 忙, onClick: () => void 存() }, 忙 ? 译("保存中…") : 译("保存")) : null) : null);

      return 页 === "列表" ? 列表 : 编辑;
    }
    // 左窗工具页签：首次打开才挂载，切走只隐藏，草稿留着。
    function apply(ctx) {
      ctx.effect(() => ctx.slots.inject("blueprint.left.tab", () => ctx.slots.register(
        { name: "blueprint.left.tab", key: "media" }, 媒体页)), "media tab");
      // 11-25 用户：「把 1.18 版本的外置节点的页，开关，整个这一页的设计都加回来吧，这里打开就是能用，不打开就是不行」：「Agent 选择」页原样回来（子代理页.js）。
      ctx.effect(() => ctx.slots.inject("blueprint.left.tab", () => ctx.slots.register(
        { name: "blueprint.left.tab", key: "agents" }, 子代理页)), "agents tab");
      ctx.effect(() => ctx.slots.inject("blueprint.left.tab", () => ctx.slots.register(
        { name: "blueprint.left.tab", key: "skill" }, 技能页)), "skill tab");
      ctx.effect(() => ctx.slots.inject("blueprint.left.tab", () => ctx.slots.register(
        { name: "blueprint.left.tab", key: "masters" }, 大师页)), "masters tab");
      ctx.effect(() => ctx.slots.inject("blueprint.left.tab", () => ctx.slots.register(
        { name: "blueprint.left.tab", key: "software" }, 软件页)), "software tab");
    }
    return { name: "@blueprint/media", inject: ["slots"], apply };
  }
});

{ const tag = document.getElementById("blueprint-media/media.css") ?? document.createElement("style"); tag.id = "blueprint-media/media.css"; tag.textContent = "@scope (.bpm) { :scope {\n  --canvas:#FFFFFF; --surface:#FFFFFF; --canvas-overlay-fill:rgba(255,255,255,.72);\n  /* 左侧白色画布、右侧淡灰工作底、浅灰页签；全局顶栏单独使用黑白。 */\n  --workspace:#F6F6F6; --frame:#F0F0F0; --section:#E9E9E9;\n  --header-fill:#000000; --header-ink:#F5F5F5; --header-muted:#B8B8B8;\n  --header-line:#777777; --header-hover:#242424;\n  --anchor-fill:#595959; --anchor-hover:#656565; --anchor-muted:#D5D5D5;\n  --hairline:#E6E6E6; --line-strong:#CFCFCF;\n  --ink:#171717; --ink-2:#626262; --ink-3:#707070;\n  --sys-fill:#171717;  --sys-border:#9B9B9B;  --sys-ink:#FFFFFF;\n  /* 根位置用浅灰节点顶栏与中性边线；品牌、身份边线和选中提示各自取值。 */\n  --sys-head:#F0F0F0; --sys-muted:#C7C7C7;\n  --brand-border:#171717; --selection-line:#171717;\n  --topbar-h:44px; --tabs-h:32px; --trace-head-h:32px;\n  /* 工作清单、图纸、对话共用状态色。纸面留白，文字与小图标取深色。 */\n  --st-run-rail:#8FDDBD;  --st-run-paper:#FFFFFF;  --st-run-line:#171717;  --st-run-ink:#0B2820;\n  --st-done-rail:#14A177; --st-done-paper:#EAF4EF; --st-done-line:#C9E0D6; --st-done-ink:#183D2D;\n  --st-wait-rail:#E9A100; --st-wait-paper:#FFF7E2; --st-wait-line:#EFC24E; --st-wait-ink:#3A2600;\n  --st-idle-rail:#B4B4B4; --st-idle-paper:#E4E4E4; --st-idle-line:#B4B4B4; --st-idle-ink:#393E3A;\n  --st-ask-rail:#F2601C;  --st-ask-paper:#FFF0E6;  --st-ask-line:#F59A66;  --st-ask-ink:#3A1400;\n  --st-stop-rail:#D64535; --st-stop-paper:#FFF0EE; --st-stop-line:#F0897C; --st-stop-ink:#110300;\n  --st-dead-rail:#3C424A; --st-dead-paper:#22252A; --st-dead-line:#363B41; --st-dead-ink:#A7AFB7;\n  /* ===== 家具自己的「坏了 / 要你看一眼」—— **无色相** =====\n     颜色是节点状态的，家具一分不占。它靠明度、线宽说话：\n     正常文字 --ink-2，坏了的 --bad-ink（墨到底）；正常边线 --hairline，坏了的\n     --bad-line（重三档）；--bad-solid 是整块反白的错误卡。\n     2026-08-28：这一组是从 `--hold-*` 手里换下来的 —— 那是四角色时代节点身份的\n     粉色，被界面借去当\"出错\"，**一个颜色两个意思**，连同 --plan-* / --go-* /\n     --rise-* / --stop-card 一起删干净了。 */\n  --bad-fill:#F5F5F5; --bad-line:#707070; --bad-ink:#171717;\n  --bad-solid:#333333; --bad-solid-ink:#FFFFFF;\n  /* 轨迹表那几种 tag：靠**明度**分，不靠色相（原来借的是三种节点身份色）。 */\n  --tag-ctx:#EDEDED; --tag-msg:#F5F5F5; --tag-tool:#E0E0E0; --tag-line:#CFCFCF;\n  --pass:#2E7D43; --pass-tint:#E3F0E6;\n  --chip:#F5F5F5;\n  --edge-live:#B8B8B8; --edge-plan:#C8C8C8; --edge-dead:#4F4F4F;\n  --edge-goal:#8A8A8A;\n  --grid-minor:rgba(23,23,23,.035); --grid-major:rgba(23,23,23,.075);\n  --font-ui:-apple-system,system-ui,\"Segoe UI\",\"PingFang SC\",\"Microsoft YaHei UI\",\"Microsoft YaHei\",sans-serif;\n  --font-mono:ui-monospace,\"SF Mono\",Menlo,\"Cascadia Mono\",Consolas,monospace;\n  /* stream.css 要的四个别名(对话流渲染器用的那几个)。\n     色令牌两边同名,只有纸、两族字面、基线律在这边叫别的名字。 */\n  --paper:var(--canvas);\n  --font-text:var(--font-ui);\n  --font-mach:var(--font-mono);\n  --base:24px;    /* 一切竖向尺寸是它的整数倍或半数 */} #api-dialog{padding:0;border:1px solid var(--line-strong,#cfcfcf);background:var(--surface,#fff);color:var(--ink,#171717);width:min(1040px,94vw);height:min(780px,90dvh);max-width:none;max-height:none;box-shadow:0 24px 80px #0002;font:13px/1.5 system-ui,-apple-system,sans-serif}\n#api-dialog::backdrop{background:rgba(23,23,23,.28)}\n#api-dialog *{box-sizing:border-box}\n#api-dialog [hidden]{display:none!important}\n#api-dialog button,#api-dialog input,#api-dialog select{font:inherit;color:inherit}\n#api-dialog button{cursor:pointer;border:1px solid var(--line-strong,#cfcfcf);background:#fff;padding:7px 12px;line-height:1.3;border-radius:3px}\n#api-dialog button:hover{background:var(--chip,#f5f5f5);border-color:#9b9b9b}\n#api-dialog button:disabled{cursor:default;opacity:.45}\n#api-dialog button:focus-visible,#api-dialog input:focus-visible,#api-dialog select:focus-visible{outline:2px solid #171717;outline-offset:2px}\n#api-dialog .api-primary{background:#171717;color:#fff;border-color:#171717}\n#api-dialog .api-primary:hover{background:#333}\n.api-shell{height:100%;display:flex;flex-direction:column}\n.api-header{padding:20px 24px;display:flex;align-items:center;gap:16px;border-bottom:1px solid var(--hairline,#e6e6e6);flex-shrink:0}\n.api-header h2{font-size:18px;font-weight:650;margin:0 0 3px;letter-spacing:-.4px}\n.api-muted{font-size:12px;color:var(--ink-2,#626262)}\n.api-header .api-heading{flex:1}\n#api-dialog .api-close{border:0;font-size:22px;padding:4px 8px;background:transparent}\n.api-workspace{display:grid;grid-template-columns:246px minmax(0,1fr);min-height:0;flex:1}\n.api-sidebar{background:var(--workspace,#f6f6f6);border-right:1px solid var(--hairline,#e6e6e6);display:flex;flex-direction:column;min-height:0}\n.api-sidebar-top{padding:18px 16px 12px}\n.api-sidebar-top label{display:block;text-transform:uppercase;font-size:10px;font-weight:650;letter-spacing:1.3px;color:#626262;margin-bottom:9px}\n#api-dialog .api-search{width:100%;border:1px solid #ddd;background:#fff;padding:8px 10px;border-radius:3px}\n.api-connections{overflow:auto;padding:0 10px 14px;flex:1}\n.api-connection-card{position:relative;margin-bottom:8px;border:1px solid #ddd;background:#fff;border-radius:3px;overflow:hidden}\n.api-connection-card[data-selected=true]{border-color:#171717;box-shadow:inset 2px 0 #171717}\n#api-dialog .api-connection{display:block;width:100%;text-align:left;padding:10px 46px 10px 11px;border:0;border-radius:0;background:transparent}\n#api-dialog .api-connection:hover{background:#f5f5f5}\n#api-dialog .api-connection-delete{position:absolute;right:9px;top:50%;transform:translateY(-50%);display:flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;line-height:1}\n.api-connection-name{display:flex;gap:8px;align-items:center;font-weight:600;font-size:13px}\n.api-connection-detail{margin-top:5px;color:#626262;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.api-dot{width:6px;height:6px;border-radius:100%;background:#171717;flex-shrink:0}\n.api-dot.hollow{background:transparent;box-shadow:inset 0 0 0 1px #999}\n.api-badge{margin-left:auto;display:inline-block;white-space:nowrap;font-size:9px;letter-spacing:.2px;font-weight:500;border:1px solid #ddd;padding:1px 5px;color:#626262}\n.api-side-note{padding:13px 16px;border-top:1px solid #e6e6e6;font-size:11px;color:#707070}\n.api-main{min-width:0;display:flex;flex-direction:column;overflow:hidden}\n.api-content{flex:1;min-height:0;overflow:auto;padding:22px 28px}\n.api-form-title{display:flex;align-items:center;gap:12px;margin-bottom:20px}\n.api-form-title h3{font-size:16px;letter-spacing:-.3px;font-weight:600;margin:0;flex:1}\n.api-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}\n.api-field{display:flex;flex-direction:column;gap:6px;margin-bottom:16px;min-width:0}\n.api-field label{font-size:12px;font-weight:550}\n.api-field input,.api-field select{width:100%;padding:9px 10px;border:1px solid #cfcfcf;border-radius:3px;background:#fff;height:37px;min-width:0}\n.api-field input:read-only{background:#f6f6f6;color:#707070}\n.api-field .api-hint{color:#707070;font-size:11px;line-height:1.5}\n.api-mono{font-family:ui-monospace,SFMono-Regular,Menlo,\"Cascadia Mono\",Consolas,monospace!important;font-size:12px!important}\n.api-key-wrap{display:flex;border:1px solid #cfcfcf;border-radius:3px;overflow:hidden}\n.api-key-wrap input{border:0}\n#api-dialog .api-key-eye{border:0;border-left:1px solid #e6e6e6;flex-shrink:0;border-radius:0;font-size:11px}\n.api-section{padding-top:20px;margin-top:3px;border-top:1px solid #e6e6e6}\n.api-section-heading{display:flex;align-items:center;gap:8px;margin-bottom:12px}\n.api-section-heading h4{font-size:12px;margin:0;font-weight:600;flex:1}\n#api-dialog .api-small{padding:5px 9px;font-size:11px}\n.api-models{display:flex;flex-direction:column;gap:8px}\n.api-model{border:1px solid #e1e1e1;padding:10px;border-radius:3px}\n.api-model-top{display:flex;align-items:center;gap:8px}\n.api-model-top input{width:100%;min-width:0;border:1px solid #ddd;padding:7px 8px;border-radius:2px;height:32px}\n#api-dialog .api-model-remove{padding:4px 8px;font-size:18px;border:0;color:#707070;background:transparent}\n.api-model details{margin-top:8px}\n.api-model summary{cursor:pointer;color:#707070;font-size:11px}\n.api-media-operations{display:flex;flex-wrap:wrap;gap:10px 16px;border:0;padding:0;margin:12px 0 4px}\n.api-media-operations legend{font-size:11px;color:#626262;margin-bottom:8px}\n.api-media-operations label{display:flex;align-items:center;gap:5px;font-size:12px;cursor:pointer}\n.api-media-operations input{accent-color:#171717}\n.api-field textarea{width:100%;padding:9px 10px;min-height:72px;resize:vertical;border:1px solid #cfcfcf;border-radius:3px;background:#fff}\n.api-model-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:10px}\n.api-model-options .api-field{margin-bottom:0}\n.api-model-options .api-field label{font-size:11px;color:#626262}\n.api-model-options input,.api-model-options select{height:32px;padding:5px 7px;font-size:11px}\n.api-advanced{margin-top:17px;font-size:12px}\n.api-advanced summary{cursor:pointer;color:#626262;margin-bottom:12px}\n.api-footer{border-top:1px solid #e6e6e6;padding:14px 24px;display:flex;align-items:center;gap:9px;flex-wrap:wrap;flex-shrink:0;background:#fff}\n.api-status{flex:1;min-width:160px;font-size:11px;color:#626262;line-height:1.5;white-space:pre-line}\n.api-status[data-error=true]{color:#171717;font-weight:550}\n.api-welcome{padding:22px 0}\n.api-welcome-mark{width:42px;height:42px;display:flex;align-items:center;justify-content:center;background:#f0f0f0;border:1px solid #e6e6e6;margin-bottom:20px}\n.api-welcome h3{font-size:22px;font-weight:600;letter-spacing:-.6px;line-height:1.4;margin:0 0 10px}\n.api-welcome p{max-width:430px;color:#626262;font-size:13px;line-height:1.8;margin:0 0 24px}\n.api-preset-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}\n#api-dialog .api-preset{padding:17px 15px;text-align:left;border-color:#e1e1e1;background:#fff}\n.api-preset small{display:block;font-size:10px;margin-top:6px;color:#707070;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.api-saved-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding-top:18px;margin-top:18px;border-top:1px solid #e6e6e6}\n.api-saved-actions select{max-width:240px;min-width:120px;padding:6px;border:1px solid #cfcfcf;border-radius:3px;background:#fff}\n.api-picker{border:1px solid #171717;background:#fafafa;padding:12px;margin:10px 0}\n.api-picker-head{display:flex;align-items:center;gap:8px;margin-bottom:10px}\n.api-picker-head strong{flex:1;font-size:12px}\n.api-picker-list{max-height:220px;overflow:auto;background:#fff;border:1px solid #e6e6e6;margin:10px 0}\n.api-picker-row{display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid #f0f0f0;cursor:pointer}\n.api-picker-row span{overflow-wrap:anywhere}\n.api-empty{padding:16px;color:#707070;font-size:12px;border:1px dashed #ddd;line-height:1.7}\n.api-notice{font-size:11px;color:#626262;background:#f6f6f6;padding:10px 12px;margin-bottom:16px;line-height:1.7;border-left:2px solid #cfcfcf}\n.api-delete-confirm{padding:12px;background:#f6f6f6;border:1px solid #aaa;margin:14px 0;font-size:12px}\n.api-delete-confirm p{margin:8px 0 12px;line-height:1.7}\n#api-dialog .api-danger{border-color:#171717;color:#171717;font-weight:600;display:inline-flex;align-items:center;justify-content:center;gap:6px}\n.api-form-title .api-danger{padding:8px 12px!important;font-size:12px!important}\n@media(max-width:720px){#api-dialog{width:96vw;height:94dvh}.api-workspace{grid-template-columns:170px minmax(0,1fr)}.api-content{padding:18px 16px}.api-header{padding:16px}.api-grid,.api-preset-grid,.api-model-options{grid-template-columns:1fr;gap:0}.api-preset{margin-bottom:8px}.api-footer{padding:12px 16px}.api-sidebar-top{padding:14px 10px}.api-connection-name{font-size:12px}}\n@media(max-width:480px){.api-workspace{display:flex;flex-direction:column}.api-sidebar{max-height:155px;border-right:0;border-bottom:1px solid #ddd}.api-sidebar-top{padding:8px 10px}.api-sidebar-top label,.api-side-note{display:none}.api-connections{display:flex;overflow:auto;align-items:flex-start;gap:8px;padding:0 8px 6px;flex-shrink:0}.api-connection-card{min-width:175px;max-width:200px;flex-shrink:0}.api-main{flex:1;min-height:0}.api-header h2{font-size:16px}.api-header .api-muted{font-size:10px}.api-badge{display:none}.api-status{min-width:100%;order:2}}\n }\n.bpm{container:bpm/inline-size;min-width:0;width:100%}\n.bpm #api-dialog{position:relative;inset:auto;margin:0;width:100%;max-width:none;height:auto;border:0;box-shadow:none;z-index:auto;background:transparent}\n.bpm #api-dialog[open]{display:block}\n.bpm .api-shell{height:auto}\n.bpm :is(.api-header,.api-sidebar){display:none}\n.bpm .api-workspace{display:block}\n.bpm .api-main{overflow:visible}\n.bpm .api-content{overflow:visible;padding:6px 0 0}\n.bpm .api-footer{padding:10px 0 2px;border-top-color:var(--bp-line);background:none}\n.bpm #api-dialog button{height:auto;line-height:1.3}\n.bpm #api-dialog :is(button,input,select,textarea,.api-connection-card,.api-key-wrap,.api-model){border-radius:0}\n.bpm-adding .api-welcome{padding:0}\n.bpm-adding :is(.api-welcome-mark,.api-welcome h3,.api-welcome p){display:none}\n.bpm-adding .api-footer [data-action=refresh]{display:none}\n.bp-sk-add.bpm-add{margin:10px 14px;justify-items:stretch}\n.bpm-detail{padding:4px 14px 12px}\n@container bpm (max-width:640px){.bpm .api-grid,.bpm .api-preset-grid,.bpm .api-model-options{grid-template-columns:1fr;gap:0}.bpm .api-preset{margin-bottom:8px}}\n:is(.bpa-page,.bpm-shared-source) {\n  flex: 1;\n  min-width: 0;\n  min-height: 0;\n  overflow: auto;\n  container-type: inline-size;\n  padding: 16px;\n  background: var(--bp-surface);\n  color: var(--bp-ink);\n  font: 13px/1.5 var(--bp-font-ui);\n}\n.bpa-title {\n  margin: 0 0 12px;\n  font: 650 16px/1.4 var(--bp-font-ui);\n}\n.bpa-roster {\n  margin: 0;\n  border: 1px solid var(--bp-line);\n}\n.bpm-shared-source {\n  container-type: inline-size;\n  margin: 0 14px 12px;\n}\n.bpa-agent + .bpa-agent { border-top: 1px solid var(--bp-line); }\n.bpa-head {\n  box-sizing: border-box;\n  display: grid;\n  grid-template-columns: minmax(0, 1.6fr) minmax(68px, 1fr) auto;\n  align-items: center;\n  min-height: 48px;\n  column-gap: 10px;\n  padding: 4px 10px 4px 12px;\n}\n.bpa-name { font-weight: 650; overflow-wrap: anywhere; }\n.bpa-switch-status {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  color: var(--bp-secondary);\n  font-size: 12px;\n}\n.bpa-switch-status[data-on] { color: var(--bp-ink); }\n.bpa-switch-status[data-on]::before {\n  content: \"\";\n  flex: 0 0 6px;\n  height: 6px;\n  border-radius: 50%;\n  background: var(--st-run-rail, #14a177);\n}\n:is(.bpa-page,.bpm-shared-source) :where(button, a.bpa-btn) {\n  box-sizing: border-box;\n  height: 28px;\n  padding: 0 8px;\n  border: 1px solid var(--bp-control);\n  background: var(--bp-surface);\n  color: var(--bp-ink);\n  font: 500 12px/26px var(--bp-font-ui);\n  white-space: nowrap;\n  cursor: pointer;\n}\n:is(.bpa-page,.bpm-shared-source) a.bpa-btn { display: inline-block; text-decoration: none; }\n:is(.bpa-page,.bpm-shared-source) :is(button:not(:disabled), a.bpa-btn):hover { background: var(--bp-hover); }\n:is(.bpa-page,.bpm-shared-source) button:disabled { color: var(--bp-disabled); cursor: default; }\n:is(.bpa-page,.bpm-shared-source) :focus-visible { outline: 2px solid var(--bp-focus); outline-offset: 1px; }\n.bpa-agent-head {\n  --bpa-end: 10px;\n  --bpa-gap: 10px;\n  --bpa-chevron: 24px;\n  display: grid;\n}\n:is(.bpa-page,.bpm-shared-source) .bpa-expand {\n  grid-area: 1 / 1;\n  grid-template-columns: minmax(0, 1.6fr) minmax(68px, 1fr) 34px var(--bpa-chevron);\n  column-gap: var(--bpa-gap);\n  height: auto;\n  padding: 4px var(--bpa-end) 4px 12px;\n  border: 0;\n  background: transparent;\n  text-align: start;\n  white-space: normal;\n  font: inherit;\n}\n:is(.bpa-page,.bpm-shared-source) .bpa-expand:focus-visible { outline-offset: -2px; }\n.bpa-expand i {\n  grid-column: 4;\n  justify-self: center;\n  display: block;\n  width: 6px;\n  height: 6px;\n  color: var(--bp-secondary);\n  border-bottom: 1.5px solid currentColor;\n  border-right: 1.5px solid currentColor;\n  transform: translateY(-2px) rotate(45deg);\n}\n.bpa-expand[aria-expanded=true] i { transform: translateY(2px) rotate(225deg); }\n.bpa-detail { padding: 3px 12px 7px; border-top: 1px solid var(--bp-line); background: var(--bp-soft); }\n.bpa-detail[hidden] { display: none; }\n.bpa-field {\n  display: grid;\n  grid-template-columns: 74px minmax(0, 1fr);\n  align-items: start;\n  gap: 6px 8px;\n  padding: 8px 0;\n}\n.bpa-field + .bpa-field { border-top: 1px solid var(--bp-line); }\n.bpa-share {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr) auto;\n  align-items: start;\n  gap: 10px;\n  padding: 8px 0;\n  border-top: 1px solid var(--bp-line);\n}\n.bpa-share-copy { overflow-wrap: anywhere; }\n.bpa-share-copy label { font-weight: 650; }\n.bpa-share-copy p { margin: 2px 0 0; color: var(--bp-secondary); font-size: 12px; }\n.bpa-k { padding-top: 4px; font-weight: 600; }\n.bpa-v { min-width: 0; color: var(--bp-secondary); overflow-wrap: anywhere; }\n:is(.bpa-page,.bpm-shared-source) .bpa-switch {\n  grid-column: 2;\n  position: relative;\n  width: 34px;\n  height: 20px;\n  padding: 0;\n  background: var(--bp-soft);\n}\n:is(.bpa-page,.bpm-shared-source) .bpa-agent-head > .bpa-switch {\n  grid-area: 1 / 1;\n  align-self: center;\n  justify-self: end;\n  z-index: 1;\n  margin-inline-end: calc(var(--bpa-end) + var(--bpa-gap) + var(--bpa-chevron));\n}\n.bpa-switch i {\n  position: absolute;\n  top: 3px;\n  left: 3px;\n  width: 12px;\n  height: 12px;\n  background: var(--bp-control);\n}\n:is(.bpa-page,.bpm-shared-source) .bpa-switch[aria-checked=true] { background: var(--bp-ink); border-color: var(--bp-ink); }\n:is(.bpa-page,.bpm-shared-source) .bpa-switch[aria-checked=true]:hover:not(:disabled) { background: var(--bp-ink); }\n.bpa-switch[aria-checked=true] i { transform: translateX(14px); background: var(--bp-surface); }\n:is(.bpa-page,.bpm-shared-source) .bpa-switch:disabled { opacity: .5; }\n.bpa-pick { display: flex; flex-wrap: wrap; gap: 6px; }\n.bpa-pick select {\n  box-sizing: border-box;\n  min-width: 0;\n  border: 1px solid var(--bp-control);\n  background: var(--bp-surface);\n  color: var(--bp-ink);\n  font: 12px/1.5 var(--bp-font-ui);\n}\n.bpa-pick select { flex: 1 1 96px; height: 28px; padding: 0 5px; }\n:is(.bpa-page,.bpm-shared-source) select:disabled { color: var(--bp-disabled); }\n.bpa-readiness {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 5px 12px;\n  min-height: 28px;\n}\n.bpa-checkpoints {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  min-width: 0;\n  gap: 4px 14px;\n  font-size: 12px;\n}\n.bpa-checkpoint { display: inline-flex; align-items: center; gap: 5px; }\n.bpa-checkpoint::before {\n  content: \"\";\n  box-sizing: border-box;\n  flex: 0 0 9px;\n  height: 9px;\n  border: 1.5px solid var(--bp-control);\n  border-radius: 50%;\n}\n.bpa-checkpoint[aria-current] { font-weight: 600; color: var(--bp-ink); }\n.bpa-checkpoint[aria-current]::before { border-color: currentColor; }\n.bpa-checkpoint[data-passed] { color: var(--bp-ink); }\n.bpa-checkpoint[data-passed]::before { border-color: var(--st-run-rail, #14a177); background: var(--st-run-rail, #14a177); }\n.bpa-checkpoint[data-checking]::before {\n  border-color: var(--st-run-rail, #14a177);\n  background: color-mix(in srgb, var(--st-run-rail, #14a177) 35%, transparent);\n}\n@media (prefers-reduced-motion: no-preference) {\n  .bpa-checkpoint[data-checking]::before { animation: bpa-checking 1s ease-in-out infinite alternate; }\n  @keyframes bpa-checking { from { background: transparent; } }\n}\n.bpa-diagnostics-actions {\n  display: flex;\n  flex-wrap: wrap;\n  justify-content: flex-end;\n  margin-inline-start: auto;\n  gap: 5px;\n}\n.bpa-diagnostics-actions:empty { display: none; }\n.bpa-version {\n  max-width: 11ch;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  color: var(--bp-secondary);\n  font: 11px/1.5 var(--bp-font-mono);\n}\n.bpa-diagnostic { margin: 4px 0 0; font-size: 12px; }\n.bpa-note { display: block; margin-top: 4px; font-size: 12px; }\n.bpa-model-check { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 4px; font-size: 12px; }\n.bpa-row-message, .bpa-error { margin: 0; padding: 0 12px 8px; font-size: 12px; overflow-wrap: anywhere; }\n.bpa-row-message[role=alert], .bpa-error { font-weight: 600; }\n.bpa-error { padding: 0 0 8px; }\n.bpa-save { display: block; padding-top: 6px; color: var(--bp-secondary); font-size: 12px; text-align: right; }\n.bpa-save:empty { padding: 0; }\n@container (max-width: 330px) {\n  .bpa-head { grid-template-columns: minmax(0, 1fr) auto; gap: 0 5px; padding: 6px 8px 6px 10px; }\n  .bpa-agent-head { --bpa-end: 8px; --bpa-gap: 5px; }\n  :is(.bpa-page,.bpm-shared-source) .bpa-expand { grid-template-columns: minmax(0, 1fr) 34px var(--bpa-chevron); padding: 6px var(--bpa-end) 6px 10px; }\n  .bpa-expand i { grid-column: 3; grid-row: 1 / 3; }\n  .bpa-name { grid-column: 1; grid-row: 1; }\n  .bpa-switch-status { grid-column: 1; grid-row: 2; }\n  .bpa-field { grid-template-columns: 1fr; }\n}\n\n/* 四页共用的底子（.bps-page）：直角、黑白；按钮定高。Skill、软件、专家、媒体 API 都套它，再套 .bp-sk-page 的骨架。 */\n.bps-page{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:14px;padding:14px 16px 16px;background:var(--bp-surface);color:var(--bp-ink);font:12px/1.6 var(--bp-font-ui)}\n.bps-page button{flex:none;height:26px;padding:0 10px;border:1px solid var(--bp-control);background:var(--bp-surface);color:var(--bp-ink);font:500 12px/24px var(--bp-font-ui);cursor:pointer}\n.bps-page button:hover:not(:disabled){background:var(--bp-hover)}\n.bps-page button:active:not(:disabled){background:var(--bp-selected)}\n.bps-page button:disabled{color:var(--bp-disabled);cursor:default}\n.bps-page :focus-visible{outline:2px solid var(--bp-focus);outline-offset:1px}\n.bps-lede{flex:1;min-width:0;margin:0;color:var(--bp-secondary)}\n.bps-error{margin:0;padding:8px 10px;border:2px solid var(--bp-ink);font-weight:600}\n/* 软件页（11-24 照 Skill 页）：只有自己多出来的几样——Homebrew 提示放在页头里（同 Skill 的「添加」块），状态灯四种，失败原因常显。 */\n.bps-brew{grid-template-columns:minmax(0,1fr) auto;align-items:center}\n.bps-brew p{display:flex;flex-direction:column}\n.bps-brew strong{color:var(--bp-ink);font-weight:600}\n.bp-sk-state[data-state=on]::before{color:var(--st-run-rail,#14A177);background:currentColor}\n.bp-sk-state[data-state=busy]{color:var(--bp-ink)}\n.bp-sk-state[data-state=busy]::before{color:var(--st-run-rail,#14A177);animation:bps-lamp 1s ease-in-out infinite}\n.bp-sk-state[data-state=bad]{font-weight:600;color:var(--bp-ink)}\n/* 装好的没有按钮：留出同宽的一格，状态灯上下对齐。 */\n.bps-row .bp-sk-line{grid-template-columns:minmax(0,1fr) 46px}\n.bps-row .bp-sk-line .bp-sk-toggle{width:100%}\n.bps-why{margin:0;padding:0 14px 8px;color:var(--bp-ink);font-weight:600;line-height:17px;white-space:pre-wrap}\n.bp-sk-detail code{font:11px var(--bp-font-mono)}\n@keyframes bps-lamp{50%{background:color-mix(in srgb,var(--st-run-rail,#14A177) 45%,transparent)}}\n@media (prefers-reduced-motion:reduce){.bp-sk-state[data-state=busy]::before{animation:none;background:color-mix(in srgb,var(--st-run-rail,#14A177) 45%,transparent)}}\n\n.bp-sk-page{padding:0;gap:0;overflow:hidden}\n.bp-sk-top{display:grid;gap:10px;padding:12px 14px 10px;border-bottom:1px solid var(--bp-line)}\n.bp-sk-heading,.bp-sk-actions,.bp-sk-filters{display:flex;align-items:center;flex-wrap:wrap;gap:6px}\n.bp-sk-heading{justify-content:space-between}\n.bp-sk-heading h2{margin:0;font-size:16px;line-height:22px}\n.bp-sk-heading p{font-size:11px}\n.bps-page .bp-sk-primary,.bps-page .bp-sk-primary:is(:hover,:active):not(:disabled){background:var(--bp-ink);color:var(--bp-surface);border-color:var(--bp-ink)}\n.bp-sk-search{box-sizing:border-box;width:100%;min-width:0;height:30px;padding:0 8px;border:1px solid var(--bp-control);border-radius:0;background:var(--bp-surface);color:var(--bp-ink);font:inherit}\n.bp-sk-filters button[aria-pressed=true]{background:var(--bp-selected);border-color:var(--bp-ink)}\n.bp-sk-filters button span{margin-inline-start:5px;color:var(--bp-secondary);font-family:var(--bp-font-mono)}\n.bp-sk-add{display:grid;justify-items:start;gap:7px;padding:8px 10px;border:1px solid var(--bp-line);color:var(--bp-secondary);overflow-wrap:anywhere}\n.bp-sk-add p{margin:0}\n.bp-sk-results{flex:1;min-height:0;overflow:auto}\n.bp-sk-list{margin:0;padding:0;list-style:none}\n.bp-sk-item{border-bottom:1px solid var(--bp-line)}\n.bp-sk-item .bp-sk-row{display:grid;grid-template-columns:minmax(0,1fr) auto 8px;align-items:center;gap:8px;width:100%;height:auto;min-height:44px;padding:5px 14px;border:0;line-height:16px;text-align:left}\n.bp-sk-row:focus-visible{outline-offset:-2px}\n.bp-sk-row[aria-expanded=true]{background:var(--bp-selected)}\n.bp-sk-copy{display:grid;min-width:0;gap:1px}\n.bp-sk-copy strong{font:600 12px/16px var(--bp-font-mono);overflow-wrap:anywhere}\n/* 来源（12-02）：名字后面一个小字标，本项目／dsh／agents／插件。 */\n.bp-sk-source{margin-left:8px;padding:0 5px;border:1px solid var(--bp-line);color:var(--bp-secondary);font:500 10px/14px var(--bp-font-ui);font-style:normal;white-space:nowrap}\n.bp-sk-toggle:disabled[title]{cursor:not-allowed;opacity:.55}\n.bp-sk-copy>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--bp-secondary);font-weight:400}\n.bp-sk-row[aria-expanded=true] .bp-sk-copy>span{white-space:normal;overflow-wrap:anywhere}\n.bp-sk-state{display:inline-flex;align-items:center;gap:4px;font-size:10px;color:var(--bp-secondary)}\n.bp-sk-state::before{content:\"\";width:5px;height:5px;border:1px solid currentColor;border-radius:50%}\n.bp-sk-state[data-state=ready]::before{color:var(--st-run-rail,#14A177);background:currentColor}\n.bp-sk-state[data-state=blocked]{font-weight:600;color:var(--bp-ink)}\n.bp-sk-chevron{width:5px;height:5px;border-right:1px solid;border-bottom:1px solid;transform:rotate(-45deg)}\n.bp-sk-row[aria-expanded=true] .bp-sk-chevron{transform:rotate(45deg)}\n.bp-sk-detail{display:grid;gap:6px;padding:6px 14px 10px}\n.bp-sk-condition,.bp-sk-detail p{margin:0;color:var(--bp-secondary)}\n.bp-sk-body{margin:0;max-height:19rem;overflow:auto;padding:8px;border:1px solid var(--bp-line);font:11px/1.6 var(--bp-font-mono);white-space:pre-wrap;overflow-wrap:anywhere}\n.bp-sk-empty,.bp-sk-page>.bps-lede,.bp-sk-page>.bps-error{margin:10px 14px;color:var(--bp-secondary)}\n.bp-sk-page>.bps-lede{flex:none}\n\n.bp-sk-scenarios{display:flex;gap:4px;overflow:auto;padding:2px}\n.bp-sk-scenarios button{white-space:nowrap;border-color:transparent}\n.bp-sk-scenarios button[aria-pressed=true]{background:var(--bp-ink);color:var(--bp-surface);border-color:var(--bp-ink)}\n.bp-sk-line{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:6px;padding-right:10px}\n.bp-sk-item .bp-sk-row{padding-right:6px}\n.bp-sk-line .bp-sk-toggle{padding-inline:6px;font-size:11px}\n\n/* 专家页（11-24 完全照 Skill 页）：列表用 Skill 页的 .bp-sk-*；这里只有多出来的几样——行右边星标＋「修改」、编辑那一屏。直角、棱线、黑白。 */\n.bp-ms-acts{display:flex;align-items:center;gap:2px}\n.bp-ms-page .bp-ms-del{width:26px;height:26px;margin:0;padding:0;display:grid;place-items:center;border:0;background:none;color:var(--bp-muted,#b5b5b5);cursor:pointer}\n.bp-ms-page .bp-ms-del:hover:not(:disabled){color:var(--st-stop-ink,#a33)}\n.bp-ms-page .bp-ms-del:disabled{opacity:.35;cursor:default}\n.bp-ms-page .bp-ms-del svg{display:block}\n.bp-ms-page .bp-ms-star{width:26px;height:26px;margin:0;padding:0;border:0;background:none;color:var(--bp-muted,#b5b5b5);font-size:14px;line-height:26px;cursor:pointer}\n.bp-ms-page .bp-ms-star:hover:not(:disabled),.bp-ms-star[aria-pressed=true]{background:none;color:var(--bp-ink)}\n/* 系统自带／我建的：只是字，不带圆点（11-24 每张卡只有一张，没有原版和你那张之分）。 */\n.bp-ms-kind{font-size:10px;color:var(--bp-secondary);white-space:nowrap}\n.bp-ms-item .bp-sk-row{grid-template-columns:minmax(0,1fr) fit-content(10em) auto 8px}\n/* 编辑表单与单独打开的高级插槽。 */\n.bp-ms-page .bp-ms-back{justify-self:start;height:22px;margin:0 0 -4px;padding:0;border:0;background:none;color:var(--bp-secondary);font:500 11.5px/22px var(--bp-font-ui,inherit)}\n.bp-ms-page .bp-ms-back:hover:not(:disabled){background:none;color:var(--bp-ink)}\n.bp-ms-edit-acts button[aria-pressed=true]{border-color:var(--bp-ink);color:var(--bp-ink)}\n.bp-ms-edit-acts .bp-ms-danger{color:var(--st-stop-ink,#a33)}\n.bp-ms-edit{container:ms-edit/inline-size;display:grid;align-content:start;gap:8px;padding:12px 14px 14px}\n.bp-ms-edit label,.bp-ms-field{display:grid;gap:4px}\n.bp-ms-edit label>span,.bp-ms-field>span{font-size:11px;color:var(--bp-secondary)}\n.bp-ms-edit input,.bp-ms-edit textarea,.bp-ms-edit select{box-sizing:border-box;width:100%;min-width:0;padding:5px 8px;border:1px solid var(--bp-control);border-radius:0;background:var(--bp-surface);color:var(--bp-ink);font:12px/1.5 inherit;resize:vertical}\n.bp-ms-edit input{height:30px}\n.bp-ms-edit :is(input,textarea,select):focus{outline:0;border-color:var(--bp-ink)}\n.bp-ms-note{margin:0;font-size:11px;color:var(--bp-secondary)}\n.bp-ms-foot{flex:none;display:flex;align-items:center;justify-content:flex-end;gap:10px;padding:8px 14px;border-top:1px solid var(--bp-line)}\n.bp-ms-foot .bp-ms-note{flex:1;min-width:0;overflow-wrap:anywhere}\n.bp-ms-runtime{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.8fr);align-items:start;gap:8px}\n.bp-ms-runtime>:is(.bp-ms-agent,.bp-ms-model-field){min-width:0}\n.bp-ms-runtime :is(select,.bp-ms-fixed-agent summary){box-sizing:border-box;height:32px;font:12.5px/1.4 var(--bp-font-ui,system-ui)}\n.bp-ms-fixed-agent summary{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:0 8px;border:1px solid var(--bp-control);background:var(--bp-surface);color:var(--bp-ink);cursor:pointer;list-style:none}\n.bp-ms-fixed-agent summary::-webkit-details-marker{display:none}\n.bp-ms-fixed-agent summary:is(:hover,:focus-visible),.bp-ms-fixed-agent[open] summary{border-color:var(--bp-ink)}\n.bp-ms-fixed-agent summary>span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.bp-ms-fixed-agent summary>span:last-child{flex:none;color:var(--bp-secondary)}\n.bp-ms-fixed-agent .bp-ms-note{margin-top:4px;overflow-wrap:anywhere}\n.bp-ms-page .bp-ms-slot-entry{display:inline-flex;align-items:center;gap:8px;min-height:30px;border-color:var(--bp-control);background:var(--bp-soft);white-space:nowrap}\n.bp-ms-page .bp-ms-slot-entry:hover:not(:disabled){border-color:var(--bp-ink)}\n.bp-ms-page .bp-ms-link{justify-self:start;height:auto;min-height:24px;margin:0;padding:0;border:0;background:none;color:var(--bp-secondary);font:500 11px/1.5 var(--bp-font-ui,inherit);cursor:pointer}\n.bp-ms-page .bp-ms-link:hover{background:none;color:var(--bp-ink);text-decoration:underline}\n.bp-ms-adv{margin:0 -14px}\n@container ms-edit (max-width:390px){.bp-ms-runtime{grid-template-columns:minmax(0,1fr)}}\n/* 带的技能：一块一块摆，学插槽页的块（直角、细棱线）；「＋」是虚线块，点开下面列全部技能。 */\n.bp-ms-blocks{display:flex;flex-wrap:wrap;gap:6px;align-items:center}\n.bp-ms-block{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 4px 0 9px;border:1px solid var(--bp-ink);border-radius:0;background:var(--bp-surface);color:var(--bp-ink);font:12px/24px var(--bp-font-mono)}\n.bp-ms-page .bp-ms-block button{height:20px;width:18px;padding:0;border:0;background:none;color:var(--bp-secondary);font-size:13px;line-height:20px}\n.bp-ms-page .bp-ms-block button:hover:not(:disabled){background:none;color:var(--bp-ink)}\n.bp-ms-page .bp-ms-block.is-add{width:44px;padding:0;justify-content:center;border:1px dashed var(--bp-control);color:var(--bp-secondary);font:14px/24px var(--bp-font-ui)}\n.bp-ms-page .bp-ms-block.is-add[aria-expanded=true]{border-style:solid;border-color:var(--bp-ink);color:var(--bp-ink)}\n.bp-ms-pick{display:grid;gap:6px;margin-top:6px;padding:8px;border:1px solid var(--bp-ink)}\n.bp-ms-pick ul{max-height:240px;overflow:auto;margin:0;padding:0;list-style:none;border:1px solid var(--bp-control)}\n.bp-ms-pick li+li{border-top:1px solid var(--bp-line,#e6e6e6)}\n.bp-ms-page .bp-ms-pick li button{display:grid;width:100%;height:auto;padding:6px 8px;border:0;text-align:left;line-height:1.45;background:var(--bp-surface)}\n.bp-ms-pick li strong{font:500 12px var(--bp-font-mono)}\n.bp-ms-pick li span{color:var(--bp-secondary);font-weight:400;font-size:11.5px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}\n/* 这一类节点的模型（12-04）：列表行里一小段等宽字；编辑屏里那一块是图纸包的模型挑选（.bpc-add-model），这里只补字号和间距。 */\n.bp-ms-model{font:10px/1 var(--bp-font-mono,ui-monospace,monospace);color:var(--bp-secondary);white-space:nowrap;margin-right:8px}\n.bp-ms-model small{display:block;margin-top:4px;max-width:16ch;overflow:hidden;text-overflow:ellipsis;font:inherit}\n.bp-ms-model-field :is(.bpc-add-model,.bpc-add-agent){min-width:0;margin:0}\n.bp-ms-model-field .bpc-add-agent{display:flex;flex-direction:column}\n.bp-ms-model-field .bpc-add-agent>.bpc-add-pick{order:-1}\n.bp-ms-model-field .bpc-add-model-title{font-size:11px;color:var(--bp-secondary)}\n.bp-ms-model-field .bpc-add-note{margin:6px 0 0;font-size:11px;line-height:1.5;color:var(--bp-secondary)}\n.bp-ms-model-field .bpc-add-pick{display:grid;grid-template-columns:minmax(0,1fr) minmax(90px,30%);gap:8px;margin:0}\n.bp-ms-model-field .bpc-add-pick:has(>label:only-child){grid-template-columns:minmax(0,1fr)}\n\n/* API 快接：卡片随内容撑高，状态行对齐；窄栏自动减少列数。 */\n.bpa-quick{margin:10px 14px 4px}\n.bpm-page h3{display:flex;align-items:baseline;gap:8px;margin:0 0 8px;font:600 12px/1.4 var(--bp-font-ui,inherit);color:var(--bp-ink)}\n.bpm-page h3 small{font-weight:400;font-size:11px;color:var(--bp-secondary)}\n.bpm-page .bpa-list-title{margin:16px 14px 6px}\n.bpm-page .bpa-list-title+.bp-sk-filters{margin:0 14px 6px}\n.bpa-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,150px),1fr));gap:6px}\n.bps-page .bpa-card{box-sizing:border-box;display:grid;grid-template-rows:auto 1fr auto;align-content:start;gap:4px;min-width:0;height:auto;min-height:78px;margin:0;padding:8px 10px;border:1px solid var(--bp-control);border-radius:0;background:var(--bp-surface);color:var(--bp-ink);text-align:left;font:inherit;cursor:pointer}\n.bps-page .bpa-card:hover:not(:disabled){border-color:var(--bp-ink);background:var(--bp-surface)}\n.bps-page .bpa-card[aria-expanded=true]{border-color:var(--bp-ink);box-shadow:inset 0 0 0 1px var(--bp-ink)}\n.bpa-card strong{min-width:0;font-size:12.5px;font-weight:600;line-height:1.4;overflow-wrap:anywhere}\n.bpa-card span{min-width:0;overflow-wrap:anywhere;font-size:11px;line-height:1.4;color:var(--bp-secondary)}\n.bpa-card em{display:inline-flex;align-items:center;gap:5px;margin-top:2px;font:normal 10.5px/1.4 var(--bp-font-ui,inherit);color:var(--bp-secondary)}\n.bpa-card em i{flex:none;width:7px;height:7px;border:1px solid var(--bp-control);background:var(--bp-surface)}\n.bpa-card[data-state=ready] em{color:var(--bp-ink)}\n.bpa-card[data-state=ready] em i{border-color:var(--bp-ink);background:var(--bp-ink)}\n.bpa-card[data-state=warn] em i{border-color:var(--bp-ink);background:linear-gradient(135deg,var(--bp-ink) 50%,var(--bp-surface) 50%)}\n.bpa-open{min-width:0;margin-top:10px;padding:10px 12px 12px;border:1px solid var(--bp-ink)}\n.bpa-open-title{margin:0 0 8px;font-weight:600;font-size:12px}\n.bpa-form{display:grid;gap:10px}\n.bpa-form label{display:grid;gap:4px}\n.bpa-form label>span{display:flex;align-items:baseline;gap:8px;font-size:11px;color:var(--bp-secondary)}\n.bpa-form :is(input:not([type=checkbox]),select){box-sizing:border-box;width:100%;min-width:0;height:30px;padding:0 8px;border:1px solid var(--bp-control);border-radius:0;background:var(--bp-surface);color:var(--bp-ink);font:inherit}\n.bpa-form :is(input,select):focus{outline:0;border-color:var(--bp-ink)}\n.bps-page .bpa-link{height:auto;margin:0 0 0 auto;padding:0;border:0;background:none;color:var(--bp-ink);font:500 11px/1.4 var(--bp-font-ui,inherit);text-decoration:underline;text-underline-offset:2px;cursor:pointer}\n.bps-page .bpa-link:hover:not(:disabled){background:none}\n.bpa-picks{max-height:180px;overflow:auto;margin:4px 0 0;padding:4px 8px;border:1px solid var(--bp-line);list-style:none}\n.bpa-picks label{display:flex;align-items:center;gap:6px;padding:2px 0;font-size:11.5px;color:var(--bp-ink)}\n.bpa-form .bpa-check{display:flex;align-items:center;gap:6px;font-size:11.5px;color:var(--bp-ink)}\n.bpa-result p{margin:0;overflow-wrap:anywhere;font-size:11.5px;line-height:1.5;color:var(--st-stop-ink,#a33)}\n.bpa-result p[data-ok]{color:var(--bp-ink)}\n.bpa-foot{display:flex;justify-content:flex-end}\n\n.bpm-page .bp-sk-heading>div:first-child{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px 10px;min-width:0}\n.bpm-page .bp-sk-heading .bps-lede{flex:none}\n.bpm-page .bp-sk-top{flex:none}\n.bpm-page .bpa-card:focus-visible{outline-offset:2px}\n"; if (!tag.isConnected) document.head.appendChild(tag); }
