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
    function 会员卡({ id, 名称, active, 刷新 }) {
      const 即梦 = id === "jimeng-cn";
      const [状态, set状态] = React.useState({});
      const [展开, set展开] = React.useState(false);
      const [上限, set上限] = React.useState("");
      const [错误, set错误] = React.useState("");
      const [发送中, set发送中] = React.useState(false);
      const [轮次, set轮次] = React.useState(0);
      const 阶段 = { install: 译("正在安装官方 CLI…"), login: 译("请在浏览器中完成授权"), check: 译("正在核对账号…") };
      React.useEffect(() => {
        if (!active || 发送中) return;
        let 停止 = false, 定时;
        async function 查询() {
          try {
            const result = await 接口发("membership", { id, action: "state" });
            if (停止) return;
            set状态(result);
            if (result.phase) 定时 = setTimeout(查询, 1200);
            else if (result.connected) set上限(String(result.ceiling || ""));
          } catch (error) { if (!停止) set错误(error.message); }
        }
        void 查询();
        return () => { 停止 = true; clearTimeout(定时); };
      }, [active, 刷新, 轮次, 发送中, id]);
      async function 发(action) {
        set发送中(true); set错误("");
        try {
          const result = await 接口发("membership", { id, action, ceiling: Number(上限) });
          set状态(result); set轮次(n => n + 1);
        } catch (error) { set错误(error.message); }
        finally { set发送中(false); }
      }
      const 忙 = 发送中 || !!状态.phase, 已接 = 状态.connected;
      const 可用 = !即梦 || (Number.isSafeInteger(Number(上限)) && Number(上限) > 0);
      const 按钮 = (文, action, disabled = false) => h("button", { type: "button", key: action, disabled: 发送中 || disabled,
        className: action === "login" ? "bp-sk-primary" : "", onClick: () => 发(action) }, 文);
      const 余额 = 状态.credits ? (即梦 ? 译("{n} 积分", { n: 状态.credits }) : 译("{n} 灵感值", { n: 状态.credits })) : "";
      return h("div", { className: "bpa-member" },
        h("button", { type: "button", className: "bpa-card", "data-state": 已接 ? "ready" : "off", "aria-expanded": 展开, onClick: () => set展开(!展开) },
          h("strong", null, 名称), h("span", null, 已接 ? [状态.level, 余额].filter(Boolean).join(" · ") : 译("使用个人会员账号")),
          h("em", null, h("i"), 阶段[状态.phase] || (已接 ? 译("已连接") : 译("未连接")))),
        展开 && h("div", { className: "bpa-open bpa-form" },
          h("div", null, 已接 ? 译("已授权所有启用媒体工具的 Agent。") : 译("首次连接将安装官方 CLI 并打开浏览器。授权后，所有项目中启用媒体工具的 Agent 均可提交生成任务并消费余额。")),
          h("div", null, 即梦 ? 译("网页端无限生成活动不适用于 CLI。上限按每个任务单独计算。") : 译("可灵按实际生成扣除灵感值，未设单次上限。参考文件会上传至可灵。")),
          已接 && h("details", null, h("summary", null, 译("{n} 个模型", { n: 状态.count }) + " · " + new Date(状态.updated).toLocaleString(地区())),
            h("div", null, 状态.models.join(" · "))),
          即梦 && h("label", null, h("span", null, 译("单次积分上限")), h("input", { type: "number", min: 1, step: 1, value: 上限, disabled: 忙,
            onChange: e => set上限(e.target.value) })),
          状态.phase && h("div", { role: "status" }, 阶段[状态.phase], 状态.url && h("button", { type: "button", className: "bpa-link", onClick: () => 打开外部(状态.url) }, 译("打开授权页")), 状态.userCode),
          (错误 || 状态.error) && h("div", { role: "alert", className: "bps-error" }, 错误 || 状态.error),
          h("div", { className: "bp-sk-actions" },
            !已接 && 按钮(译("登录并授权"), "login", 忙 || !可用 || !状态.id),
            已接 && 按钮(译("更新余额和模型"), "refresh", 忙),
            已接 && 即梦 && 按钮(译("保存上限"), "limit", 忙 || !可用 || Number(上限) === 状态.ceiling),
            已接 && 按钮(译("断开并退出"), "disconnect", 忙),
            !已接 && 状态.error && 按钮(译("退出登录"), "disconnect", 忙),
            状态.phase === "login" && 按钮(译("取消登录"), "cancel"))));
    }
    function 会员区({ active, 刷新, 搜词 }) {
      const 列 = [["kling-cn", 译("可灵 · 中国区"), "kling"], ["kling-global", 译("可灵 · 国际版"), "kling"], ["jimeng-cn", 译("即梦 · 中国区"), "jimeng dreamina seedance seedream"]]
        .filter(([, 名称, 别名]) => (名称.toLowerCase() + " " + 别名).includes(搜词));
      return 列.length ? h("section", { className: "bpa-quick" },
        h("h3", null, 译("媒体会员账号"), h("small", null, 译("官方 CLI · 无需 API Key"))),
        h("div", { className: "bpa-grid" }, 列.map(([id, 名称]) => h(会员卡, { key: id, id, 名称, active, 刷新 })))) : null;
    }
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
          类 !== "chat" && h(会员区, { active, 刷新, 搜词 }),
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
const Agent管理目录 = [{"key":"dsh","名":"DeepSeek Harness","驱动":"内置"},{"key":"codex","名":"Codex","驱动":"原生","类型":"codex"},{"key":"claudeCode","名":"Claude Code","驱动":"原生","类型":"claude-code"},{"key":"antigravity","名":"Google Antigravity","驱动":"ACP","类型":"antigravity","安装页":"https://antigravity.google/docs/getting-started/?tab=cli#setup","安装目标":"CLI"},{"key":"pi","名":"Pi","驱动":"ACP","类型":"pi","安装页":"https://pi.dev/","登录提示":"在 Pi 终端输入 /login，选择 OpenCode Go、GitHub Copilot 或其他服务，再回到这里检测。"},{"key":"kimiCode","名":"Kimi Code","驱动":"ACP","类型":"kimi-code","安装页":"https://moonshotai.github.io/kimi-code/en/guides/getting-started","安装目标":"CLI"},{"key":"miniMaxCode","名":"MiniMax Code","驱动":"ACP","类型":"minimax-code","安装页":"https://github.com/MiniMax-AI/minimax-code/blob/main/docs/installation.md","安装目标":"CLI"},{"key":"grok","名":"Grok Build","驱动":"ACP","类型":"grok","安装页":"https://docs.grok.com/build/overview#install","安装目标":"CLI"},{"key":"zcode","名":"ZCode","驱动":"ACP","类型":"zcode","安装页":"https://www.npmjs.com/package/zcode-acp-server/v/0.69.2","安装目标":"CLI","登录提示":"在 ZCode 客户端登录并配置模型，再回到这里检测。"},{"key":"doubaoWork","名":"豆包工作","驱动":"ACP","类型":"doubao-work","安装页":"https://www.npmjs.com/package/@bytedance/doubao-cli","安装目标":"CLI"},{"key":"trae","名":"TRAE","驱动":"ACP","类型":"trae","安装页":"https://docs.trae.cn/cli_get-started-with-trae-cli","安装目标":"CLI","登录提示":"在 TRAE CLI 输入 /login，登录后回到这里检测。"},{"key":"qoder","名":"Qoder","驱动":"ACP","类型":"qoder","安装页":"https://docs.qoder.com/cli/installation","安装目标":"CLI","登录提示":"在 Qoder CLI 输入 /login，登录后回到这里检测。"},{"key":"codeBuddy","名":"CodeBuddy","驱动":"ACP","类型":"codebuddy","安装页":"https://www.codebuddy.cn/docs/cli/installation","安装目标":"CLI","登录提示":"在 CodeBuddy CLI 输入 /login，选择登录站点，登录后回到这里检测。"},{"key":"qwenCode","名":"Qwen Code","驱动":"ACP","类型":"qwen-code","安装页":"https://qwenlm.github.io/qwen-code-docs/en/users/quickstart/","安装目标":"CLI","登录提示":"在 Qwen Code 输入 /auth 选择服务，登录后回到这里检测。"},{"key":"copilot","名":"GitHub Copilot","驱动":"ACP","类型":"copilot","安装页":"https://docs.github.com/en/copilot/how-tos/copilot-cli/set-up-copilot-cli/install-copilot-cli","安装目标":"CLI"},{"key":"devin","名":"Devin","驱动":"ACP","类型":"devin","安装页":"https://docs.devin.ai/cli/index","安装目标":"CLI"},{"key":"openCode","名":"OpenCode","驱动":"ACP","类型":"opencode","安装页":"https://opencode.ai/docs/","安装目标":"CLI"}];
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
      : item.key === "zcode" ? 译("在 ZCode 客户端登录并配置模型，再回到这里检测。")
      : item.key === "trae" || item.key === "qoder" ? 译("在 {name} CLI 输入 /login，登录后回到这里检测。", { name: item.名 })
      : item.key === "codeBuddy" ? 译("在 CodeBuddy CLI 输入 /login，选择登录站点，登录后回到这里检测。")
      : item.key === "qwenCode" ? 译("在 Qwen Code 输入 /auth 选择服务，登录后回到这里检测。")
      : item.登录提示 || 译("已打开终端，登录后点「检测」");
    const Magpie已选 = model => typeof model === "string" && model.startsWith("magpie:");
    const Agent常驻变更 = "blueprint-agent-pins-changed";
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
    const 诊断 = 内容 => h("details", { key: "diagnostics", className: "bpa-diagnostics" },
      h("summary", null, 译("诊断")), 内容);
    const 状态 = (文字, 已启用 = false, id) => h("span", {
      id, className: "bpa-switch-status", "data-on": 已启用 ? "" : undefined,
    }, h("span", { className: "bpa-status-text", title: 文字 }, 文字));
    function Agent设置卡(item, 状态字, { id, 打开, 切换, 已启用, 开关, 主操作, 常驻框, 详情, 消息 }) {
      const 状态ID = `${id}-status`;
      const 摘要 = h(React.Fragment, null, h("b", { className: "bpa-name" }, item.名), 状态(状态字, 已启用, 状态ID));
      const 横条 = 详情 ? h("button", {
        type: "button", className: "bpa-head bpa-expand",
        "aria-label": 译("{name} 的设置", { name: item.名 }), "aria-expanded": 打开,
        "aria-controls": id, "aria-describedby": 状态ID,
        onClick: 切换,
      }, 摘要, h("i", { "aria-hidden": true })) : h("div", { className: "bpa-head" }, 摘要);
      return h("section", { key: item.key, className: "bpa-agent", "aria-label": item.名 },
        h("header", { className: "bpa-agent-head", "data-pin": 常驻框 ? "" : undefined },
          ...(常驻框 ? [常驻框] : []), 横条, 开关, 主操作 ? h("div", { className: "bpa-row-action" }, 主操作) : null),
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
      const [看目录, set看目录] = React.useState(false);
      const [搜索, set搜索] = React.useState("");
      const 已常驻 = key => value?.常驻?.[key] === true;
      const 页面 = React.useRef(null), 页面焦点 = React.useRef(null), 切页后聚焦 = React.useRef(false);
      const 切页 = 看 => {
        切页后聚焦.current = true;
        set看目录(看);
        set搜索("");
        set展开(new Set());
      };
      React.useEffect(() => {
        if (!切页后聚焦.current) return;
        切页后聚焦.current = false;
        if (页面.current) 页面.current.scrollTop = 0;
        页面焦点.current?.focus();
      }, [看目录]);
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
          return next;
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
            setValue(old => old ? { ...old, 开关: next.开关, 共享能力: next.共享能力, 常驻: next.常驻 } : old);
            set编辑(old => old ? { ...old, 开关: next.开关 } : old);
            更新检测(next);
          } catch (error) { if (可写 && 本次 === 次) 说("page", "ready", error.message, true); }
        };
        const 改了 = () => void 读开关();
        const 常驻改了 = event => setValue(old => old ? { ...old, 常驻: event.常驻 } : old);
        if (重开) void 读开关(true);
        window.addEventListener("blueprint-agents-changed", 改了);
        window.addEventListener(Agent常驻变更, 常驻改了);
        return () => {
          可写 = false;
          window.removeEventListener("blueprint-agents-changed", 改了);
          window.removeEventListener(Agent常驻变更, 常驻改了);
        };
      }, [会话, 系统设置, active]);
      const 基准 = value;
      const 设置 = 编辑 || 基准;
      const DSH模型 = (系统设置 ? null : 设置?.全局模型) || 全局目录?.default;
      // 主列表按目录顺序展示启用或常驻的 Agent，添加页优先显示本机已安装的 CLI。
      const Agent表 = new Map(Agent管理目录.map(item => [item.key, item]));
      for (const item of value?.目录 || []) Agent表.set(item.key, { ...Agent表.get(item.key), ...item });
      const 子代理们 = [...Agent表.values()];
      const 搜索词 = 搜索.trim().toLowerCase();
      const 可添加 = 子代理们.filter(item => item.驱动 !== "内置" && !value?.开关?.[item.key]);
      const 当前名单 = 看目录 ? 可添加.filter(item => [item.名, item.key, item.类型].some(词 => 词?.toLowerCase().includes(搜索词)))
        .sort((a, b) => Number(!!value?.检查?.[b.key]?.程序?.在) - Number(!!value?.检查?.[a.key]?.程序?.在))
        : 子代理们.filter(item => item.驱动 === "内置" || value?.开关?.[item.key] || 已常驻(item.key));
      const 可选Magpie = key => Magpie可用 && Magpie.适配执行者?.includes(key) && Magpie.模型们?.length > 0;
      const 展开的ACP = 当前名单.filter(({ key, 驱动 }) => 驱动 === "ACP" && 展开.has(key) && value?.检查?.[key]?.程序?.在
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
      const 改设置 = (next, 开关变更) => { 最新修改.current = next; set编辑(next); return 存(next, 开关变更); };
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
        return 改设置({ ...设置, 开关: { ...设置.开关, [item.key]: on } }, { [item.key]: on });
      };
      const 启用 = async item => {
        const saved = await toggle(item, true);
        if (saved?.开关?.[item.key] && alive.current && 当前会话.current === 会话) 切页(false);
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
        说(item.key, "login", 已登录 || item.驱动 === "ACP" ? 登录提示Of(item) : "");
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
              ...原生.map(row => h("option", { key: row.id, value: row.id }, row.名字 === "原生默认模型" ? 译("原生默认模型") : row.名字 || row.id)),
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
      const 按钮 = (文字, onClick, disabled = false, label) => h("button", {
        type: "button", className: "bpa-btn",
        disabled: !!busy || disabled, onClick, "aria-label": label,
      }, 文字);
      const 拨钮 = (item, on, { disabled, title }) => h("button", {
        type: "button", role: "switch", className: "bpa-switch", "aria-checked": on,
        "aria-label": item.key === "dsh" ? 译("允许 Blueprint 把活交给 DSH agent") : 译("允许 Blueprint 把活交给 {name}", { name: item.名 }),
        title, disabled: !value || !!busy || !可改 || disabled,
        onClick: () => toggle(item, !on),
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
      const 改常驻 = (key, on) => run(key, "pin", async () => {
        说(key, "pin", "");
        const next = await 子代理请求("/switch", { key: "常驻", agent: key, on, session: 会话 });
        if (alive.current && 当前会话.current === 会话) setValue(old => old ? { ...old, 常驻: next.常驻 } : old);
        window.dispatchEvent(Object.assign(new Event(Agent常驻变更), { 常驻: next.常驻 }));
      });
      const 常驻框 = item => 看目录 || 已常驻(item.key) ? h("label", { className: "bpa-pin", title: 译("常驻") },
        h("input", { type: "checkbox", checked: 已常驻(item.key), disabled: !value || !!busy,
          "aria-label": 译("常驻 {name}", { name: item.名 }), onChange: event => 改常驻(item.key, event.target.checked) })) : null;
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
        const 模型名 = 全局目录?.groups?.find(group => group.id === DSH模型?.provider)?.models?.find(row => row.id === DSH模型?.model)?.name;
        return 行(item, on ? 模型名 || DSH模型?.model || 译("已启用") : 译("未打开"), {
          已启用: on,
          开关: 拨钮(item, on, { disabled: !外部开着, title: 提示 }),
          详情: 设置行(系统设置 ? 译("默认模型") : 译("新节点的建议模型"), 全局选择()),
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
        const 登录已打开 = 话[key]?.step === "login";
        const 运行消息 = (登录已打开 || ["ready", "pin"].includes(话[key]?.step)) && 话[key].text ? 话[key] : null;
        const 后端有Agent = value?.目录?.some(项 => 项.key === key) ?? Object.hasOwn(value?.开关 || {}, key);
        const 需重启 = !!item.安装页 && !!value && !c && (!后端有Agent || 运行消息?.text === "没有这家 Agent");
        const 未知状态 = 需重启 ? 译("需重启") : 初检中 ? 译("检测中…") : 译("状态暂不可用");
        const 未安装 = !!c && !有程序;
        const 安装CLI = item.安装目标 === "CLI";
        const 缺程序状态 = 安装CLI ? 译("未安装 CLI") : 译("未安装");
        const 模型目录 = ACP ? ACP目录[key] : 目录?.[key];
        const 模型ID = model || 模型目录?.当前?.model;
        const 模型名 = 模型目录?.模型们?.find(row => row.id === 模型ID)?.名字;
        const 模型摘要 = 模型名 === "原生默认模型" || 模型ID === "blueprint:agent-default" ? 译("原生默认模型") : 模型名 || 模型ID;
        const 状态字 = 安装中 ? 译("安装中…") : 查着 ? 译("检测中…") : 等登录 ? 译("等待登录…")
          : 需重启 ? 未知状态 : 未安装 ? 缺程序状态 : 可启用 ? 模型摘要 || (on ? 译("已启用") : 看目录 ? "" : 译("未打开"))
          : !c ? 未知状态
          : 要登录 ? 译("待登录") : 测?.通过 === false ? 译("检测未通过") : 译("待检测");
        const 检测钮 = (只刷新 = false) => 按钮(!c ? 译("重试") : 只刷新 ? 译("刷新状态") : 译("检测"),
          () => 检测(key, 只刷新), !value || 禁用操作 || (!c && 初检中));
        const 登录钮 = (文字, region) => 按钮(文字, () => login(item, region), 禁用操作);
        const 安装钮 = () => item.安装页
          ? h("a", { className: "bpa-btn", href: item.安装页, target: "_blank", rel: "noopener noreferrer", title: 译("安装指南") }, 安装CLI ? 译("安装 CLI") : 译("安装"))
          : 按钮(译("安装"), () => install(item), 禁用操作);
        const 修复 = 安装中 || 禁用操作 ? null
          : 需重启 ? 安装钮()
          : !c ? (value && !初检中 ? 检测钮(true) : null)
          : !有程序 ? 安装钮() : 登录已打开 ? 检测钮()
          : 要登录 ? 登录钮(on ? 译("重新登录") : 译("登录")) : !可启用 ? 检测钮() : null;
        const 主操作 = 看目录 && 可启用 && !禁用操作
          ? 按钮(译("启用"), () => 启用(item), !可改, 译("启用 {name}", { name: item.名 }))
          : !可启用 ? 修复 : null;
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
          有程序 && key === "kimiCode" ? 登录钮(译("中国大陆登录"), "mainland-cn") : null,
          有程序 && (!要登录 || 登录已打开) ? 登录钮(ACP && !原生就绪 ? 译("登录") : 译("重新登录")) : null,
          !需重启 && (原生就绪 || 要登录 || 未安装 || !主操作) ? 检测钮(只刷新) : null);
        const 模型消息 = 话[key]?.step === "model" ? 话[key].text : null;
        const 模型检测 = 走Magpie && Magpie模型可用 && 有程序 ? h("div", { className: "bpa-model-check" },
          h("span", { role: 模型消息 ? "alert" : "status" }, 模型消息 || (共享模型测试?.通过 === true ? 译("模型测试通过")
            : 共享模型测试?.通过 === false ? 译("模型测试未通过") : 译("模型待测试"))),
          按钮(busy === key + ":model" ? 译("测试中…") : 译("检测模型"), () => run(key, "model", () => {
            说(key, "model", "");
            return 子代理请求("/try", { key, session: 会话, model, effort: effort || "" });
          }), 禁用操作)) : null;
        const 开关 = 看目录 || (!on && !可启用) ? null : 拨钮(item, on, { disabled: 查着, title: !可改 ? 译("先打开一个项目") : "" });
        const 详情 = [
          有程序 ? 设置行(on ? 译("新节点的建议模型") : 译("测试模型"), 模型选择(item, 查着 || (!走Magpie && !可选Magpie(key)
            && (ACP ? 要登录 : !登录亮))), 模型检测) : null,
          工具共享(item),
          主操作 && 开关 ? 设置行(译("启用"), 开关) : null,
          诊断(连接进度(步骤, 操作, 检测信息)),
        ];
        return 行(item, 状态字, { 已启用: on && 可启用 && !禁用操作, 开关: 主操作 ? null : 开关, 主操作, 常驻框: 常驻框(item), 详情, 消息 });
      };
      const 保存状态 = busy === "page:save" ? 译("保存中…") : 话.page?.step === "save" && !话.page.bad ? 话.page.text : "";
      return h("div", { className: "bpa-page", ref: 页面 },
        h("header", { className: "bpa-page-head" },
          看目录 ? h("button", { type: "button", onClick: () => 切页(false) }, 译("返回")) : null,
          h("h2", { className: "bpa-title" }, 看目录 ? 译("添加 Agent") : 译("Agent 管理")),
          看目录 ? null : h("button", { type: "button", className: "bpa-add", ref: 页面焦点, onClick: () => 切页(true) },
            h("span", { "aria-hidden": true }, "+"), 译("添加 Agent"))),
        看目录 ? h("div", { className: "bpa-catalog-tools" },
          h("input", { type: "search", value: 搜索, ref: 页面焦点, "aria-label": 译("搜索 Agent"), placeholder: 译("搜索 Agent"),
            onChange: event => set搜索(event.target.value) }),
          按钮(busy === "page:ready" ? 译("检测中…") : 译("刷新状态"), () => {
            说("page", "ready", "");
            return run("page", "ready", () => 子代理请求("/check", { session: 会话 }));
          }, !value || 初检中)) : null,
        value?.错 || 话.page?.bad ? h("p", { className: "bpa-error", role: "alert" }, value?.错 || 话.page.text) : null,
        当前名单.length ? h("div", { className: "bpa-roster" }, 当前名单.map(item => {
          if (item.驱动 === "内置") return 内置行(item);
          if (item.驱动 === "待接入") return 行(item, 译("待接入"));
          return 外部行(item);
        })) : h("p", { className: "bpa-empty", role: "status" }, 搜索词 ? 译("没有匹配的 Agent") : 译("没有可添加的 Agent")),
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
    const 节点商店情境名 = { general: "办公", game: "游戏", design: "设计", video: "视频", novel: "小说", "3d": "3D", more: "文档" };
    const 节点商店情境Of = 名 => 技能情境.find(项 => 项.id === 名 || 节点商店情境名[项.id] === 名);
    const 节点商店情境字 = 名 => 节点商店情境Of(名)?.name || 名;
    const 节点商店阶段字 = () => ({ 节点前: 译("节点前"), 轮前: 译("轮前"), 轮中: 译("轮中"), 轮后: 译("轮后") });
    const 节点商店图形们 = {
      cube: "M12 3 21 8v8l-9 5-9-5V8l9-5ZM3 8l9 5 9-5M12 13v8",
      slides: "M3 3h18v14H3zM12 17v4m-4 0h8M6.5 13l3-4 3 2 4-5",
      report: "M4 3h16v18H4zM8 8h4m-4 4h8m-8 4h5M18 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z",
      layout: "M3 4h18v16H3zM3 9h18M9 9v11M13 13h4m-4 3h4",
      film: "M3 4h18v16H3zM3 9h18M3 15h18M9 4v16M15 4v16",
      book: "M12 5c-3-2-5-2-9-1v15c4-1 6-1 9 1 3-2 5-2 9-1V4c-4-1-6-1-9 1Zm0 0v15M6 8h3m-3 4h3m6-4h3m-3 4h3",
      game: "M7 7h10a4 4 0 0 1 4 3l1 6a2.5 2.5 0 0 1-4 2l-2-2H8l-2 2a2.5 2.5 0 0 1-4-2l1-6a4 4 0 0 1 4-3ZM7 10v4m-2-2h4m7 0h.01m2-2h.01",
      node: "M3 4h18v16H3zM3 9h18M7 12h7m-7 4h10",
    };
    function 节点商店图标({ row }) {
      const 情境们 = row.categories.map(名 => 节点商店情境Of(名)?.id);
      const 图形 = [
        ["cube", 情境们.includes("3d")], ["film", 情境们.includes("video")], ["book", 情境们.includes("novel")],
        ["slides", row.access !== "restricted" && row.skills?.some(skill => /pptx?$/i.test(skill))], ["layout", 情境们.includes("design")],
        ["report", 情境们.includes("general") || 情境们.includes("more")], ["game", 情境们.includes("game")],
      ].find(([, 合适]) => 合适)?.[0] || "node";
      return h("span", { className: "bp-node-store-symbol", "aria-hidden": true },
        h("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" },
          h("path", { d: 节点商店图形们[图形] })));
    }
    function 节点封面结构(row) {
      return h("span", { className: "bp-market-node" }, h(节点商店图标, { row }), h("b", null, row.name));
    }
    // 两个视图共用页头和网格，切换时保留各自的关键词、筛选和滚动位置。
    function 节点列表框({ 本机 = false, 内嵌 = false, setTab, 新建, 刷新, 读取中, 就绪, 情境, set情境, 搜索, set搜索, 分区, 控件, 提示, 卡片, 空白 }) {
      const 商店 = "Printhub", 我的 = 译("我的节点");
      const 切换 = () => {
        if (本机) window.dispatchEvent(new Event("blueprint-node-store-browse"));
        else 请求大师页("列表");
        setTab(本机 ? "node-store" : "masters");
      };
      const 搜索提示 = 本机 ? 译("搜索名称、介绍或技能") : 译("搜索名称、职责或 Skill");
      const 操作 = h(React.Fragment, null,
        本机 && h("button", { type: "button", className: 内嵌 ? "bpc-store-control is-primary" : "bp-sk-primary", onClick: 新建 }, 内嵌 ? 译("新建节点") : 译境("按钮", "新建")),
        h("button", { type: "button", className: "bp-node-refresh", "aria-label": 译("刷新"), title: 译("刷新"), disabled: 读取中, onClick: 刷新 },
          h("svg", { viewBox: "0 0 20 20", width: 15, height: 15, fill: "none", stroke: "currentColor", strokeWidth: 1.5, "aria-hidden": true },
            h("path", { d: "M16.5 8a6.7 6.7 0 1 0 .1 4M12 8h5V3" }))));
      return h("div", { className: "bps-page bp-sk-page bp-node-store-page" + (本机 ? " bp-ms-page" : "") },
        h("header", { className: "bp-sk-top bp-node-store-list-head" },
          !内嵌 && h("div", { className: "bp-node-heading" },
            h("nav", { "aria-label": "Printhub" }, [[商店, !本机], [我的, 本机]].map(([标题, 选中]) =>
              h("button", { key: 标题, type: "button", "aria-pressed": 选中, onClick: 选中 ? undefined : 切换 }, 标题))),
            操作),
          h("div", { className: "bp-market-tools" },
            就绪 && (分区 || h("div", { className: "bp-market-tabs", role: "group", "aria-label": 译("任务类型") },
              [{ id: "all", name: 内嵌 ? 译("全部") : 译("全部情境") }, ...技能情境].map(type =>
                h("button", { key: type.id, type: "button", "aria-pressed": 情境 === type.id, onClick: () => set情境(type.id) }, type.name)),
              h("span", { className: "bp-market-count", "aria-live": "polite" }, 译("{n} 个节点", { n: 卡片.length })))),
            就绪 && h("div", { className: "bp-market-bar" },
              商店搜索栏(h, { value: 搜索, "aria-label": 本机 ? 译("搜索自定义节点") : 搜索提示, placeholder: 搜索提示,
                onChange: event => set搜索(event.target.value) }), 控件, 内嵌 && 操作))),
        提示,
        !就绪 && 读取中 && h("p", { className: "bps-lede", role: "status" }, 译("正在读取…")),
        就绪 && h("div", { className: "bp-sk-results", "aria-busy": 读取中 },
          卡片.length ? h(本机 ? "div" : "ul", { className: "bp-market-grid" }, 卡片) : h("p", { className: "bp-sk-empty", role: "status" }, 空白)));
    }

    // 加节点时记下进入专家列表或新建表单的请求，等对应页面显示再处理。
    let 大师待操作 = null;
    const 大师操作听们 = new Set();
    const 请求大师页 = 操作 => {
      大师待操作 = 操作;
      for (const 听 of 大师操作听们) 听();
    };
    window.addEventListener("blueprint-master-create", () => 请求大师页("新建"));
    window.addEventListener("blueprint-master-browse", () => 请求大师页("列表"));
    window.addEventListener("blueprint-open-left-tab", event => {
      if (event?.detail?.tab !== "masters") return;
      if (event.detail.新建) 请求大师页("新建");
      else if (event.detail.浏览) 请求大师页("列表");
    });
    async function 大师请求(path, options) {
      const response = await fetch("/studio/api/" + path, { cache: "no-store", credentials: "same-origin", ...options });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) throw Object.assign(new Error(data?.message || 译("操作失败")), { status:response.status });
      return data;
    }
    const 星标键 = "blueprint.masterStars";
    const 读星标 = () => { try { const v = JSON.parse(localStorage.getItem(星标键) || "[]"); return Array.isArray(v) ? v.map(String) : []; } catch { return []; } };
    const 存星标 = 们 => { try { localStorage.setItem(星标键, JSON.stringify(们)); } catch {} };
    /** 加了星的排最前面，其余照原来的先后。 */
    function 排专家(们 = [], 星们 = []) {
      const 星 = new Set(星们);
      return [...们].map((x, i) => [x, i]).sort(([a, i], [b, j]) => Number(星.has(b.名)) - Number(星.has(a.名)) || i - j).map(([x]) => x);
    }
    const 空大师 = () => ({ 原名: null, 名: "", 一句: "", 技能们: [], 岗位页: "", Agent: "dsh", 模型: null, 外部模型们: {}, 系统: false, 仓库: false });
    const 大师Agent名 = 类型 => Agent管理目录.find(项 => (项.类型 || "dsh") === (类型 || "dsh"))?.名 || "DeepSeek Harness";

    // 还没有有效名称或正在改名的内容，先以独立草稿留在本机。两个窗口不会共用一份编辑缓冲。
    const 节点草稿前缀 = "blueprint.masterDraft.";
    const 新节点草稿键 = () => 节点草稿前缀 + (globalThis.crypto?.randomUUID?.() || Date.now() + "-" + Math.random());
    const 节点可改字段 = ["名", "一句", "技能们", "岗位页", "Agent", "模型", "外部模型们"];
    const 节点有修改 = (旧, 新) => 节点可改字段.some(键 => JSON.stringify(旧[键]) !== JSON.stringify(新[键]));
    const 可自动写 = ({ 稿, 原件, 锁定 }) => !锁定 && 稿.名.trim() && !稿.仓库 &&
      (稿.原名 ? 稿.原名 === 稿.名.trim() && (!原件.岗位页 || 稿.岗位页.trim()) : 稿.岗位页.trim());
    function 写节点草稿(编辑, 稿) {
      try {
        // 同一份未完成草稿可能被另一个窗口继续编辑，保存或丢弃时不能清掉对方的新输入。
        if (localStorage.getItem(编辑.键) !== (编辑.记录 ?? null)) {
          if (!稿) return true;
          编辑.键 = 新节点草稿键();
        }
        if (!稿) { localStorage.removeItem(编辑.键); 编辑.记录 = null; }
        else {
          const 内容 = Object.fromEntries(["原名", "岗位指纹", "已有稿", "显示名", ...节点可改字段].map(k => [k,稿[k]]));
          const 记录 = JSON.stringify({ 时间:Date.now(), 内容 });
          localStorage.setItem(编辑.键, 记录);
          编辑.记录 = 记录;
        }
        return true;
      } catch { return false; }
    }
    function 读节点草稿() {
      const 们 = [];
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const 键 = localStorage.key(i);
          if (!键?.startsWith(节点草稿前缀)) continue;
          try {
            const 记录 = localStorage.getItem(键);
            const { 时间, 内容 } = JSON.parse(记录);
            if (typeof 内容?.名 === "string" && typeof 内容.岗位页 === "string" && Array.isArray(内容.技能们)) 们.push({ 键, 时间, 内容, 记录 });
          } catch {}
        }
      } catch {}
      return 们.sort((a,b) => b.时间 - a.时间);
    }

    function 大师页({ active, setTab, 内嵌 = false }) {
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
      const 待打开 = React.useRef("");
      const [只看星标, set只看星标] = React.useState(false);
      const [筛选, set筛选] = React.useState("all");
      const [回收, set回收] = React.useState([]);
      const [待删, set待删] = React.useState("");
      const [命名, set命名] = React.useState(null);
      const 在回收站 = 筛选 === "trash";
      const [搜索, set搜索] = React.useState("");
      const [情境, set情境] = React.useState("all");
      const [刷新, set刷新] = React.useState(0);
      const [读取中, set读取中] = React.useState(false);
      const 互动Of = 用作品互动(React,'node');
      use核对审核(React, 'node', active && 页 === "列表" ? 们 : null, () => set刷新(n => n+1));
      React.useEffect(() => { set待删(""); set命名(null); }, [active, 页, 搜索, 情境, 筛选, 只看星标]);
      const 切星 = 名 => set星们(们 => { const 新 = 们.includes(名) ? 们.filter(x => x !== 名) : [...们, 名]; 存星标(新); return 新; });
      React.useEffect(() => {
        if (!active) return;
        const 请求 = new AbortController();
        set错(""); set读取中(true);
        大师请求(在回收站 ? "masters?trash=1" : "masters", { signal: 请求.signal }).then(
          data => {
            if (请求.signal.aborted) return;
            set们(data.value.大师们); set回收(data.value.回收站 || []);
            if (待打开.current) {
              const 待编辑 = 待打开.current;
              const 目标 = data.value.大师们.find(x => x.名 === 待编辑);
              待打开.current = "";
              if (目标) 选(目标);
              else set话(译("没有这位专家：{name}", { name: 待编辑 }));
            }
          },
          error => { if (!请求.signal.aborted) set错(error.message); }).finally(() => { if (!请求.signal.aborted) set读取中(false); });
        大师请求("skills", { signal: 请求.signal }).then(
          data => { if (!请求.signal.aborted) // 封藏的也列：带上的技能开工时整份读进去，和 Skill 页开没开无关（11-24 用户：「里面只能选一个 audio 为什么？」）。
            set技能表((data.行们 || []).map(row => ({ 名: row.名, 说: row.说 || "" })).sort((a, b) => a.名.localeCompare(b.名))); },
          () => {});
        return () => 请求.abort();
      }, [active, 刷新, 在回收站]);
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
      // 从图纸进入：更多专家打开列表，新建自定义节点打开空表单。
      React.useEffect(() => {
        if (!active) return;
        const 打开 = () => {
          const 操作 = 大师待操作;
          if (!操作) return;
          大师待操作 = null;
          待打开.current = 操作.编辑 || "";
          if (当前.current) { void 存(当前.current, true); 当前.current = null; }
          if (操作 === "新建") 新建();
          else { if (操作.编辑) {set筛选('all');set刷新(n=>n+1);} set话(""); set看插槽(false); set挑(false); set页("列表"); }
        };
        大师操作听们.add(打开);
        打开();
        return () => { 大师操作听们.delete(打开); };
      }, [active]);

      const 当前 = React.useRef(null);
      const [草稿们, set草稿们] = React.useState(读节点草稿);
      const [冲突, set冲突] = React.useState(false);
      const 同步草稿 = () => set草稿们(读节点草稿());
      const 草稿状态 = 编辑 => {
        if (!编辑.落盘) return 译("草稿未能写入本机，请保存后再离开");
        if (编辑.稿.原名 && 编辑.稿.名.trim() !== 编辑.稿.原名) return 译("草稿已保留，保存后改名");
        return 译("草稿已保存");
      };
      // 计时器、请求和草稿都跟随本次打开的节点，不能把迟到的响应填进下一张卡。
      const 打开编辑 = (大, 草稿) => {
        const 原件 = 大 ? { ...空大师(), ...大, 原名:大.名 } : 空大师();
        const 内容 = 草稿 ? { ...原件, ...草稿.内容 } : 原件;
        const 锁定 = !!草稿 && !!内容.原名 && (!大 || 内容.岗位指纹 !== 大.岗位指纹);
        当前.current = { 键:草稿?.键 || 新节点草稿键(), 记录:草稿?.记录, 原件, 稿:内容, 锁定, 落盘:true };
        set话(锁定 ? 译("节点已在别处修改，本机草稿已保留") : 大?.原作 ? 译("修改会保存为你的私人作品") : "");
        set冲突(锁定); set看插槽(false); set挑(false); set稿(内容); set页("编辑");
      };
      const 选 = 大 => 打开编辑(大, 读节点草稿().find(x => x.内容.原名 === 大.名 && x.内容.岗位指纹 === 大.岗位指纹));
      const 新建 = () => 打开编辑();
      const 记草稿 = 编辑 => {
        const 有改动 = 编辑.正在写 || 编辑.锁定 || 节点有修改(编辑.原件, 编辑.稿);
        编辑.落盘 = 写节点草稿(编辑, 有改动 ? 编辑.稿 : null) || !有改动;
        if (当前.current !== 编辑) 同步草稿();
      };
      const 变更 = 更新 => {
        const 编辑 = 当前.current;
        编辑.稿 = 更新(编辑.稿);
        set稿(编辑.稿);
        记草稿(编辑);
        if (!编辑.锁定) set话(可自动写(编辑) && 编辑.落盘 ? "" : 草稿状态(编辑));
        if (编辑.定时) clearTimeout(编辑.定时);
        if (typeof setTimeout === 'function' && 可自动写(编辑)) {
          编辑.定时 = setTimeout(() => void 存(编辑, true), 1200);
        }
      };
      const 改 = (键, 值) => 变更(当前 => ({ ...当前, [键]: 值 }));
      const 停表 = 编辑 => {
        if (编辑.定时) clearTimeout(编辑.定时);
        编辑.定时 = null;
      };
      async function 存(编辑 = 当前.current, 自动 = false) {
        if (!编辑) return true;
        停表(编辑);
        while (编辑.正在写) if (!await 编辑.正在写) return false;
        if (编辑.锁定) return false;
        if (自动 && !可自动写(编辑)) return false;
        if (编辑.写插槽) { try { await 编辑.写插槽; } catch { return false; } }
        const 本次 = 编辑.稿;
        const { 原名, 名, 一句, 技能们, 岗位页, Agent, 模型, 外部模型们, 岗位指纹 } = 本次;
        const 在看 = () => 当前.current === 编辑;
        if (!名.trim()) { if (在看()) set话(译("要写名称")); return false; }
        if (原名 && !节点有修改(编辑.原件, 本次)) return true;
        if (在看()) { if (!自动) set忙(true); set话(译("保存中…")); }
        编辑.正在写 = (async () => {
          try {
            const data = await 大师请求("masters", { method: "POST", headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ 动作: "存", 原名, 名, 一句, 技能们, 岗位页, Agent, 模型, 外部模型们, 基于:岗位指纹, ...(!原名 ? {独立新建:true} : {}), 已有稿:本次.已有稿 || 编辑.原件.已有稿, 自动 }) });
            const 新名 = data.value.大师.名;
            const 首次创作 = 编辑.原件.原作 && 新名 !== 原名;
            if (!首次创作 && 原名 && 原名 !== 新名) set星们(旧星 => {
              if (!旧星.includes(原名)) return 旧星;
              const 新星 = [...new Set(旧星.map(名称 => 名称 === 原名 ? 新名 : 名称))];
              存星标(新星);
              return 新星;
            });
            编辑.原件 = { ...空大师(), ...data.value.大师, 原名:新名 };
            // 自动写入时不重排正在输入的空白符和光标。若有新输入，只接纳服务器的名称和基线。
            const 有新输入 = 编辑.稿 !== 本次;
            if (有新输入 || 自动) {
              编辑.稿 = { ...编辑.稿, 显示名:编辑.原件.显示名, 原作:编辑.原件.原作, 改编自:编辑.原件.改编自, 原名:新名, 岗位指纹:编辑.原件.岗位指纹 };
              if (编辑.稿.名 === 名) 编辑.稿.名 = 新名;
              if (!有新输入) 编辑.原件 = 编辑.稿;
            } else 编辑.稿 = 编辑.原件;
            set们(data.value.大师们);
            if (在看()) { set稿(编辑.稿); set话(有新输入 ? "" : 首次创作 ? 译("已保存到我的创作") : 自动 ? 译("已自动保存") : 译("已保存")); }
            window.dispatchEvent(new Event("blueprint-masters-changed"));
            return true;
          } catch (error) {
            if (error.status === 409) 编辑.锁定 = true;
            if (在看()) { set冲突(!!编辑.锁定); set话(error.message); }
            return false;
          } finally {
            编辑.正在写 = null;
            记草稿(编辑);
            if (!自动) set忙(false);
          }
        })();
        return 编辑.正在写;
      }
      async function 确保保存() {
        const 编辑 = 当前.current;
        if (!编辑 || 编辑.稿.原名 !== 编辑.稿.名.trim()) throw new Error(译("请先保存修改"));
        if (编辑.写插槽) await 编辑.写插槽;
        if (!await 存(编辑) || 编辑 !== 当前.current || 节点有修改(编辑.原件, 编辑.稿))
          throw new Error(译("请先保存修改"));
      }
      async function 已恢复() {
        const 编辑 = 当前.current;
        const data = await 大师请求("masters");
        set们(data.value.大师们);
        if (编辑 && 编辑 === 当前.current) {
          const 恢复后 = data.value.大师们.find(x => x.名 === 编辑.稿.原名);
          if (恢复后) 打开编辑(恢复后);
        }
        window.dispatchEvent(new Event("blueprint-masters-changed"));
      }
      async function 保留为副本() {
        const 编辑 = 当前.current;
        set忙(true);
        try {
          // 通过既有副本入口保留插槽和受保护的来源标记。
          const { name } = await 版本请求("node", 编辑.稿.原名, "copy", { newName:新副本名(编辑.稿.原名,们) });
          const { value } = await 大师请求("masters");
          set们(value.大师们);
          const 大 = value.大师们.find(x => x.名 === name);
          if (!大 || 当前.current !== 编辑) return;
          编辑.原件 = { ...空大师(), ...大, 原名:name };
          编辑.稿 = { ...编辑.稿, 名:name, 原名:name, 岗位指纹:大.岗位指纹 };
          编辑.锁定 = false;
          set稿(编辑.稿); set冲突(false); 记草稿(编辑);
          await 存(编辑);
        } catch (error) { set话(error.message); }
        finally { set忙(false); }
      }
      const 返回列表 = () => {
        const 编辑 = 当前.current;
        if (编辑 && !编辑.落盘 && !window.confirm(译("放弃未保存的修改？"))) return;
        if (编辑) void 存(编辑, true);
        当前.current = null; set话(""); set看插槽(false); set页("列表"); 同步草稿();
      };
      React.useEffect(() => {
        if (!active || 页 !== "编辑") return;
        const 刷写 = () => { if (当前.current?.定时) void 存(当前.current, true); };
        const 快捷键 = e => {
          if (e.defaultPrevented || e.isComposing || !(e.metaKey || e.ctrlKey) || e.key?.toLowerCase() !== "s" || e.altKey || e.shiftKey) return;
          e.preventDefault(); e.stopPropagation(); void 存();
        };
        window.addEventListener("pagehide", 刷写);
        window.addEventListener("keydown", 快捷键);
        return () => {
          window.removeEventListener("pagehide", 刷写);
          window.removeEventListener("keydown", 快捷键);
          刷写();
        };
      }, [active, 页]);
      React.useEffect(() => {
        if (active && 页 === "列表") 同步草稿();
      }, [active, 页]);
      const 副本已创建 = name => {
        set筛选("mine"); set只看星标(false); set情境("all"); set搜索("");
        set话(译("已创建「{name}」", { name }));
        set刷新(n => n+1);
        window.dispatchEvent(new Event("blueprint-masters-changed"));
      };
      async function 恢复回收节点(大) {
        if (忙) return;
        set忙(true); set话(""); set错("");
        try {
          const data = await 大师请求("masters", { method:"POST", headers:{ "Content-Type":"application/json" },
              body:JSON.stringify({ 动作:"恢复", 回收键:大.回收键 }) });
          set们(data.value.大师们); set回收(data.value.回收站); set话(译("已恢复「{name}」", { name:大.名 }));
          window.dispatchEvent(new Event("blueprint-masters-changed"));
        } catch (error) { set话(error.message); }
        finally { set忙(false); set刷新(n => n+1); }
      }
      async function 删专家(名) {
        if (!名 || (页 === "编辑" && !window.confirm(译("删掉自定义节点「{name}」？已经加在图上的节点留着，但开工时找不到这张卡了。", { name: 名 })))) return;
        set待删(""); set忙(true); set话("");
        try {
          const data = await 大师请求("masters", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ 动作: "删", 名 }) });
          set们(data.value.大师们); set话(译("「{name}」已移入回收站", { name: 名 }));
          window.dispatchEvent(new Event("blueprint-masters-changed"));
          if (页 === "编辑" && 稿?.原名 === 名) {
            if (当前.current) 停表(当前.current);
            当前.current = null; set稿(空大师()); set页("列表");
          }
          set星们(们 => { if (!们.includes(名)) return 们; const 新 = 们.filter(x => x !== 名); 存星标(新); return 新; });
        } catch (error) { set话(error.message); } finally { set忙(false); }
      }
      const 删 = () => 删专家(稿?.原名);

      const 挑词小 = 挑词.trim().toLocaleLowerCase();
      const 可加技能 = 技能表.filter(row => !稿.技能们.includes(row.名) && (!挑词小 || (row.名 + " " + row.说).toLocaleLowerCase().includes(挑词小)));
      const 来源 = 大 => 大.回收键 ? "trash" : 大.自带 ? "system" : (大.原作 || 大.商店版本 && !大.改编自) ? "store" : "mine";
      const 类名 = { all: 译("全部"), mine: 译("我的创作"), favorites:译("我的收藏"), recent:译("最近使用"), published:译("已发布"), changes:译("有未发布修改"), updates:译("有可用更新"), store: 译("来自 Printhub"), system: 译("系统自带"), trash: 译("回收站") };
      const 搜词 = 搜索.trim().toLocaleLowerCase();
      const 分类 = 大 => [...new Set([...(大.商店分类 || []), ...技能情境.filter(type =>
        (大.技能们 || []).some(名 => type.skills.includes(名))).map(type => type.id)])];
      const 书架 = use作品书架(React,h,'node',active && 页 === '列表' && !在回收站 ? 们 : null,筛选,互动Of);
      const 作品 = 书架.rows;
      const 范围 = (在回收站 ? 回收 : 筛选==='recent' ? 作品 : 排专家(作品, 星们)).filter(大 => (在回收站 || 情境 === "all" || 分类(大).some(名 => 节点商店情境Of(名)?.id === 情境))
        && (在回收站 || !只看星标 || 星们.includes(大.名))
        && (!搜词 || [大.显示名,大.原作?.author,大.名, 大.一句, 大师Agent名(大.Agent), ...(大.技能们 || []), ...分类(大).map(节点商店情境字)]
          .some(text => text?.toLocaleLowerCase().includes(搜词))));
      const 可见 = 范围.filter(大 => ["all","recent","favorites"].includes(筛选) || 来源(大) === 筛选 ||
        (筛选 === "published" && (大.已公开 || 大.待审核)) || (筛选 === "changes" && 大.有未发布修改) || (筛选 === "updates" && 大.有更新));
      const 封面们 = use个人封面(React, "node", active && 页 === "列表" && !在回收站 ? 们 : null);
      const 列表 = 页 === "列表" && 节点列表框({ 本机: true, setTab, 内嵌, 新建, 刷新: () => set刷新(n => n + 1), 读取中, 就绪: !!们,
        情境, set情境, 搜索, set搜索,
        分区: h('nav',{className:'bp-market-tabs'},['all','mine','favorites','recent'].map(key=>h('button',{
          type:'button',key,'aria-pressed':筛选===key,onClick:()=>{set筛选(key);set情境('all');set只看星标(false);}
        },类名[key])),h('span',{className:'bp-market-count'},译('{n} 个节点',{n:可见.length}))),
        控件: h("div", { className: "bp-market-actions" },
          !在回收站 && h('select',{value:情境,'aria-label':译('任务类型'),onChange:e=>set情境(e.target.value)},
            h('option',{value:'all'},译('全部情境')),技能情境.map(t=>h('option',{key:t.id,value:t.id},t.name))),
          h("select", { value: 筛选, "aria-label": 译("按类筛选"), onChange: event => set筛选(event.target.value) },
            Object.entries(类名).filter(([key])=>key===筛选 || !['mine','favorites','recent'].includes(key)).map(([key, label]) => h("option", { key, value:key }, label))),
          !在回收站 && 商店收藏筛选(h, 只看星标, set只看星标)),
        提示: h(React.Fragment,null,书架.夹栏,
          错 ? h("p", { className: "bps-error", role: "alert" }, 错) : 话 && h("p", { className: "bp-ms-note", role: "status" }, 话),
          ['all','mine'].includes(筛选) && !!草稿们.length && h("div",{ className:"bp-ms-drafts" }, 草稿们.map(({ 键, 内容, 时间, 记录 }) =>
            h("div", { key:键 }, h("button",{ type:"button", disabled:忙 || 读取中,
              onClick:() => 打开编辑(们?.find(x=>x.名 === 内容.原名), { 键,内容,记录 }) },
              译("继续编辑草稿 · {name}", { name:内容.名 || 内容.原名 || 译("未命名节点") })),
              h("time", null, new Date(时间).toLocaleString()),
              h("button", { type:"button", "aria-label":译("丢弃草稿"), title:译("丢弃草稿"),
                onClick:() => { if (window.confirm(译("丢弃这份本机草稿？"))) { 写节点草稿({键,记录},null); 同步草稿(); } } }, "×"))))),
        空白: 搜词 ? 译("没有匹配的自定义节点") : 译("这一类没有自定义节点"),
        卡片: 可见.map(大 => {
          if (大.引用) return 书架.卡(大,节点封面结构(大.市场 || {name:大.显示名,categories:分类(大),skills:大.技能们}),个人作品封面(大,封面们),
            名=>window.dispatchEvent(new CustomEvent('blueprint-use-master',{detail:{名}})),async 名=>{
              const 项们=(await 大师请求('masters')).value.大师们;
              const 项=项们.find(x=>x.名===名);
              if (!项) throw new Error(译('找不到节点'));
              set们(项们);选(项);
            });
          const 亮 = 星们.includes(大.名), 锁 = 来源(大) === "system" || 大.名 === "图纸大师";
          const 模型 = (大.Agent || "dsh") === "dsh" ? 大.模型 : 大.外部模型们?.[大.Agent];
          const 星名 = 亮 ? 译("取消星标") : 译("加星标");
          const row = { name:大.显示名 || 大.名, categories:分类(大), skills:大.技能们 };
          const 编辑 = !在回收站 && !锁 && (() => 选(大));
          return 个人作品卡(h, {
            资源:大, 类型:"node", 刷新:() => set刷新(n=>n+1), 互动:互动Of(大),
            键:大.回收键 || 大.名, 名:大.名, 禁用:忙 || 读取中, 分类:节点商店情境名[row.categories[0]] || row.categories[0],
            结构:节点封面结构(row), 封面:个人作品封面(大,封面们), 简介:大.一句 || 译("还没写介绍"),
            配置:[大师Agent名(大.Agent), 模型?.model, ...(大.技能们 || [])].filter(Boolean).join(" · "),
            来源:类名[来源(大)],
            标签:译("修改") + " · " + (大.显示名 || 大.名), 打开:编辑, 修改:编辑,
            星标:筛选==='favorites' ? 书架.星(大) : !在回收站 && { "aria-pressed":亮, title:星名, "aria-label":星名 + " " + 大.名, onClick:() => 切星(大.名) },
            可发布:!在回收站 && !锁 && !大.受保护,
            使用:() => window.dispatchEvent(new CustomEvent("blueprint-use-master", { detail:{ 名:大.名 } })),
            副本:() => set命名({ 原名:大.名 }), 删除:!锁 && (() => set待删(大.名)),
            恢复:在回收站 && (() => 恢复回收节点(大)),
          });
        }) });
      const 插槽页 = globalThis.__blueprintShared?.专家插槽页;
      const 用dsh = 稿.Agent === "dsh";
      const 可配插槽 = 用dsh && 稿.原名 && 稿.名.trim() === 稿.原名 && (们?.find(大 => 大.名 === 稿.原名)?.Agent || "dsh") === "dsh";
      const 显示插槽 = 看插槽 && !!可配插槽;
      const 所编辑 = 当前.current;
      const 写插槽 = 请求 => {
        if (!所编辑) return;
        所编辑.写插槽 = 请求;
        const 结束 = () => { if (所编辑.写插槽 === 请求) 所编辑.写插槽 = null; };
        请求.then(回 => {
          结束();
          if (回?.私人稿 && 所编辑 === 当前.current) {
            const 大 = 回.私人稿;
            所编辑.原件 = {...空大师(),...大,原名:大.名};
            const 未保存 = Object.fromEntries(节点可改字段.filter(k=>k!=='名').map(k=>[k,所编辑.稿[k]]));
            所编辑.稿 = {...所编辑.原件,...未保存};
            set稿(所编辑.稿); 记草稿(所编辑); set话(译("已保存到我的创作"));
          }
          set刷新(n => n + 1);
          window.dispatchEvent(new Event("blueprint-masters-changed"));
        }, error => { 结束(); if (所编辑 === 当前.current) set话(error.message); });
      };
      const 高级 = 插槽页 ? h("div", { className: "bp-ms-adv" }, h(插槽页, { key: 稿.原名, 大师: 稿.原名, active, 写插槽,
        岗位: { 文: 稿.岗位页, 技能们: 稿.技能们, 改: v => 改("岗位页", v), 存, 忙 } }))
        : h("p", { className: "bp-ms-note" }, 译("插槽页还没加载，重开 Blueprint 后再打开。"));
      const 可运行 = 项 => !Agent状态 || (项.类型 ? Agent状态.开关?.[项.key] === true && Agent状态.就绪?.[项.key] === true : Agent状态.开关?.dsh !== false);
      const 当前Agent = Agent管理目录.find(项 => (项.类型 || "dsh") === 稿.Agent);
      const DSH模型 = globalThis.__blueprintShared?.模型挑选, 外部模型 = globalThis.__blueprintShared?.外部模型选择;
      const 外部所选 = 稿.外部模型们?.[稿.Agent];
      const 改外部模型 = 值 => 变更(当前 => ({ ...当前, 外部模型们: { ...当前.外部模型们, [稿.Agent]: 值 } }));
      const Agent标题 = 译("执行 Agent");
      const Agent栏 = h("div", { className: "bp-ms-field bp-ms-agent" },
            h("label", null, h("span", null, Agent标题),
              h("select", { value: 稿.Agent, onChange: event => { 改("Agent", event.target.value); set挑(false); set看插槽(false); set话(""); } }, Agent管理目录.map(项 =>
                h("option", { key: 项.key, value: 项.类型 || "dsh" }, 项.名 + (可运行(项) ? "" : " · " + 译("未就绪")))))),
            当前Agent && !可运行(当前Agent) ? h("button", { type: "button", className: "bp-ms-link", onClick: () =>
              window.dispatchEvent(new CustomEvent("blueprint-open-left-tab", { detail: { tab: "agents", 临时: true } })) }, 译("去 Agent 管理")) : null);
      const 模型栏 = h("div", { className: "bp-ms-field bp-ms-model-field" },
        用dsh && DSH模型 ? h(DSH模型, { 选: 稿.模型, set选: v => 改("模型", v), 说: 译("跟项目：用它开的节点照项目的模型") })
          : !用dsh && 外部模型 ? h(外部模型, { key: 稿.Agent, 类型: 稿.Agent, 选: 外部所选, set选: 改外部模型,
            可选: !忙 && (!当前Agent || 可运行(当前Agent)), 配置预设: true })
            : h("p", { className: "bp-ms-note" }, 译("模型挑选还没加载，重开 Blueprint 后再打开。")),
        !用dsh ? (外部所选 ? h("button", { type: "button", className: "bp-ms-link", onClick: () => 改外部模型(null) }, 译("恢复为 Agent 默认"))
          : h("p", { className: "bp-ms-note" }, 译("跟随 Agent 的模型设置"))) : null);
      const 原稿 = 们?.find(x => x.名 === 稿.原名);
      const 有修改 = !!当前.current && 节点有修改(当前.current.原件, 稿);
      const 编辑 = h("div", { className: "bps-page bp-sk-page bp-ms-page", 'data-resource-detail': 内嵌 ? '' : undefined },
        h("header", { className: "bp-sk-top" },
          h("button", { type: "button", className: "bp-ms-back" , disabled: 忙, onClick: () => {
            if (显示插槽) set看插槽(false);
            else 返回列表();
          } }, 显示插槽 ? 译("← 返回节点设置") : "← " + 译("我的节点")),
          h("div", { className: "bp-sk-heading" },
            h("h2", null, 显示插槽 ? 译("高级插槽") : 稿.原名 ? 译("修改「{name}」", { name: 稿.显示名 || 稿.原名 }) : 译("新建自定义节点")),
            !显示插槽 && (用dsh || 稿.原名) ? h("div", { className: "bp-sk-actions bp-ms-edit-acts" },
              用dsh ? h("button", { type: "button", className: "bp-ms-slot-entry" , disabled: 忙,
                "aria-expanded": 可配插槽 ? undefined : 看插槽, onClick: () => set看插槽(可配插槽 ? true : !看插槽) },
                译("高级插槽"), h("span", { className: "bp-sk-chevron", "aria-hidden": true })) : null,
              稿.原名 ? h("button", { type: "button", "aria-pressed": 星们.includes(稿.原名), onClick: () => 切星(稿.原名) }, 星们.includes(稿.原名) ? 译("★ 已收藏") : 译("☆ 收藏")) : null,
              稿.原名 && !稿.原作 && !稿.仓库 ? h("button", { type: "button", className: "bp-ms-danger", disabled: 忙, onClick: () => void 删() }, 译("删除")) : null) : null),
          用dsh && 看插槽 && !可配插槽 ? h("p", { className: "bp-ms-note", role: "status" }, 译("保存后进入高级插槽")) : null),
        h("section", { className: "bp-sk-results bp-ms-edit", inert: 忙 || undefined },
        ...(显示插槽 ? [高级] : [
        h("div", { className: "bp-ms-runtime" }, Agent栏, 模型栏),
        用dsh && 稿.仓库 && 稿.原名 && 稿.名.trim() && 稿.名.trim() !== 稿.原名 ? h("p", { className: "bp-ms-note" }, 译("改了名字会另存成一个新的自定义节点；「{name}」名下的插槽不会跟过去。", { name: 稿.原名 })) : null,
        h("label", null, h("span", null, 译("名称")),
          h("input", { value: 稿.名 === 稿.原名 ? 稿.显示名 || 稿.名 : 稿.名, maxLength: 40, placeholder: 译("比如：PPT 制作"), onChange: event => {
            const 名 = event.target.value;
            改("名", 名 === 稿.显示名 ? 稿.原名 : 名);
          } })),
        h("label", null, h("span", null, 译("一句话介绍：什么时候选它、它做什么（加节点时看到的就是这句）")),
          h("textarea", { rows: 3, value: 稿.一句, maxLength: 600, placeholder: 译("比如：做演示文稿，大纲、版式、成品 .pptx。要出 PPT 的活交给它。"), onChange: event => 改("一句", event.target.value) })),
        h("label", { className: "bp-ms-grow" }, h("span", null, 译("岗位页")),
          h("textarea", { rows: 6, maxLength:20000, value: 稿.岗位页, placeholder: 译("它是谁、怎么干活、交什么样的东西。"), onChange: event => 改("岗位页", event.target.value) })),
        // 带的技能一块一块摆，学插槽页（11-24 用户：「设计应该学丙，但是是在简单页」）：点「＋」在下面列出全部技能，点一行带上；块上的 × 拿掉。
        用dsh ? h("div", { className: "bp-ms-field" }, h("span", null, 译("带的技能")),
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
          active && !显示插槽 && 原稿 && !原稿.原作 && !原稿.自带 && !原稿.受保护 && 稿.原名 !== "图纸大师" ? h(版本操作栏, {
            key: 稿.原名, React, kind: "node", name: 稿.原名, disabled: 忙, dirty: () => 有修改, revision:原稿.岗位指纹, ensureSaved:确保保存, onRestored:已恢复,
            changed: () => set刷新(n => n+1)
          }) : null,
          冲突 && 稿.原名 && h("button", { type:"button", disabled:忙, onClick:保留为副本 }, 译("另存为副本")),
          !显示插槽 ? h("button", { type: "button", className: "bp-sk-primary", disabled: 忙 || 冲突, onClick: () => void 存() }, 忙 ? 译("保存中…") : 译("保存")) : null) : null);

      return 页 === "列表" ? h(React.Fragment, null, 列表,
        active && 待删 && h(资源回收确认框, { React, 名:们?.find(x=>x.名===待删)?.显示名 || 待删, 禁用:忙 || 读取中,
          关闭:() => set待删(""), 确认:() => 删专家(待删) }),
        active && 命名 && h(资源命名框, { kind:"node", ...命名, 列表:们,
          关闭:() => set命名(null), 完成:副本已创建 })) : 编辑;
    }
async function 版本请求(kind, name, action, params = {}) {
  let response;
  try {
    response = await fetch('/studio/api/store/manage', {
      method:'POST', cache:'no-store', credentials:'same-origin', headers:{ 'Content-Type':'application/json' },
      body:JSON.stringify({ kind, name, action, ...params })
    });
  } catch { throw new Error(译('无法连接本机 Blueprint 服务')); }
  if (response.status === 404) throw new Error(译('当前后台未加载 Printhub 管理功能，请重启 Blueprint 后重试。'));
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.ok || !data.value) {
    throw new Error(typeof data?.message === 'string' ? data.message : 译('Printhub 管理暂不可用，请稍后重试。'));
  }
  return data.value;
}

const 副本名称键 = 名 => 名.trim().replace(/\s+/g, ' ').normalize('NFC').toLowerCase();
function 新副本名(原名, 列表) {
  const 已用 = new Set(列表.map(项 => 副本名称键(项.名)));
  for (let 序 = 1; ; 序++) {
    const 尾 = 序 === 1 ? 译('（副本）') : 译('（副本 {n}）', { n: 序 });
    const 名 = 原名.slice(0, 40 - 尾.length).replace(/[\uD800-\uDBFF]$/, '').trimEnd() + 尾;
    if (!已用.has(副本名称键(名))) return 名;
  }
}

// 本机缓存仅用于个人库和由作者主动导入的旧稿。商店以当前上架资料为准。
// 个人库只有本机名称。在发布或安装成功时记录对应的市场键，图片仍只存一份。
function 本机市场封面(kind, 条目们, 写入, 关联) {
  return new Promise((resolve, reject) => {
    const 打开 = indexedDB.open('blueprint-market-covers', 1);
    打开.onupgradeneeded = () => 打开.result.createObjectStore('covers');
    打开.onerror = () => reject(打开.error);
    打开.onsuccess = () => {
      const db = 打开.result, 结果 = new Map();
      try {
        const 事务 = db.transaction('covers', 写入 === undefined && !关联 ? 'readonly' : 'readwrite');
        事务.oncomplete = () => resolve(结果);
        事务.onabort = () => reject(事务.error);
        const 表 = 事务.objectStore('covers');
        const 读图 = (键, id) => {
          const 读 = 表.get(键);
          读.onsuccess = () => { if (读.result) 结果.set(id, 读.result); };
        };
        for (const { id, version, 本机键, 只读展示图, showcase } of 条目们) {
          if (本机键) {
            const 引用 = 表.get(本机键);
            引用.onsuccess = () => { if (引用.result) 读图(引用.result, id); };
            continue;
          }
          if (!id || !version) continue;
          const 键 = showcase ? [kind, id, version, showcase.key] : [kind, id, version];
          if (关联) 表.put(键, 关联);
          if (写入 !== undefined) {
            // 封面沿用原来的键，额外图片仅在打开详情或修改发布信息时读取。
            const { 图片, ...资料 } = typeof 写入 === 'string' ? { 图片:写入 } : 写入;
            if (图片) 表.put(图片, 键);
            else 表.delete(键);
            if (资料.展示图?.length || 资料.介绍) 表.put(资料, [...键, 'images']);
            else 表.delete([...键, 'images']);
          } else if (!关联) 读图(只读展示图 ? [...键, 'images'] : 键, id);
        }
      } catch (error) { reject(error); }
      finally { db.close(); }
    };
  });
}

const 商店图片路径 = (项,序,待审 = false) =>
  '/studio/api/store/' + (待审 ? 'draft' : 'media') + '/' + 项.id + '/' + 项.showcase.key + '/' + 序;

function 市场作品封面(x) {
  if (x.showcase?.cover) return 商店图片路径(x,0);
  if (!x.packaged && x.author === 'Blueprint 示例' && /^[a-z0-9-]+$/.test(x.id))
    return '/studio/assets/printhub/' + x.id + '.webp';
  return '';
}

function use市场封面(React, kind, 条目们, 本机列表) {
  const [缓存, set缓存] = React.useState(null);
  const 清单 = JSON.stringify(条目们.map(x => x.本机键).filter(Boolean));
  React.useEffect(() => {
    if (清单 === '[]' || typeof indexedDB === 'undefined') return;
    let active = true;
    本机市场封面(kind, 条目们).then(封面们 => {
      if (active) set缓存({ kind, 清单, 封面们 });
    }).catch(() => {});
    return () => { active = false; };
  }, [kind, 清单, 本机列表]);
  if (清单 === '[]') {
    const 封面们 = new Map();
    for (const x of 条目们) {
      const 封面=市场作品封面(x);
      if (封面) 封面们.set(x.id,封面);
    }
    return 封面们;
  }
  return 缓存?.kind === kind && 缓存.清单 === 清单 ? 缓存.封面们 : new Map();
}

const 个人封面键 = (kind, 名, 安装版本) => 安装版本
  ? [kind, 'installed', 名, 安装版本] : [kind, 'published', 名, ''];

// 仅读取公共目录。一个作品已经另装最新版时，保留下来的旧版无需再提示。
function use市场更新(React, kind, 列表) {
  const [目录,设目录] = React.useState(null);
  const 已装 = (列表 || []).filter(x => x.商店编号 && x.商店版本);
  const 名单 = JSON.stringify(已装.map(x=>[x.商店编号,x.商店版本]));
  React.useEffect(() => {
    if (名单 === '[]') return;
    const 请求 = new AbortController();
    fetch('/studio/api/store',{cache:'no-store',credentials:'same-origin',signal:请求.signal})
      .then(r=>r.ok ? r.json() : null).then(data=>{
        const 项 = data?.ok && data.value?.[kind==='node'?'nodes':'blueprints'];
        if (Array.isArray(项) && !请求.signal.aborted) 设目录(new Map(项.map(({id,version,showcase})=>[id,{id,version,showcase}])));
      }).catch(()=>{});
    return () => 请求.abort();
  },[kind,名单]);
  if (!目录 || !已装.length) return 列表 || [];
  const 最新 = new Set(已装.filter(x=>目录.get(x.商店编号)?.version===x.商店版本).map(x=>x.商店编号));
  return 列表.map(x=>{
    const 市场 = 目录.get(x.商店编号);
    if (!市场 || !x.商店版本) return x;
    if (!最新.has(x.商店编号)) return {...x,有更新:true};
    // 作者单独更换封面时，已安装的同版也显示最新图片。旧版继续用自己的封面。
    if (!x.发布状态 && 市场.version===x.商店版本 && 市场.showcase)
      return {...x,作品封面:市场.showcase.cover ? {id:市场.id,key:市场.showcase.key} : null};
    return x;
  });
}

// 公开资料按作品身份找回，避免本机改名后丢失。旧记录仍可读取按名称保存的封面。
function 个人作品封面(项,缓存) {
  const 图 = 项.作品封面;
  if (图 === undefined) return 缓存.get(项.名);
  return 图 ? 商店图片路径({id:图.id,showcase:图},0,项.待审核) : '';
}

function use个人封面(React, kind, 列表) {
  const 项们 = (列表 || []).filter(x => x.发布状态 || x.商店版本).map(x => ({
    id:x.名, 本机键:个人封面键(kind, x.名, x.发布状态 ? null : x.商店版本)
  }));
  return use市场封面(React, kind, 项们, 列表);
}

function 关联安装封面(kind, 项, 名) {
  if (typeof indexedDB === 'undefined') return;
  const 图片 = 项.showcase?.cover ? 商店图片路径(项,0) : '';
  return 本机市场封面(kind, [项], 项.showcase ? 图片 : undefined, 个人封面键(kind, 名, 项.version)).catch(() => {});
}

async function 保存发布封面(kind, data, 封面, 本机名) {
  const 项 = data.pending || data.live;
  if (!项 || (封面 === undefined && !本机名)) return;
  if (项.showcase) 封面 = 项.showcase.cover ? 商店图片路径(项,0,!!data.pending) : '';
  try { await 本机市场封面(kind, [项], 封面, 本机名 && 个人封面键(kind, 本机名)); }
  catch { if (封面 !== undefined) window.alert(译('发布已提交，但图片或介绍未能保存到本机。')); }
}

// 先逐张暂存，最后只提交该作品的图片标识。来自已发布资料的图片可以原样引用。
async function 提交图文(kind, name, 封面, 上次, assetId, remoteOnly) {
  if (!上次?.showcase && !封面.图片 && !封面.展示图?.length && !封面.介绍?.trim()) return {};
  const 取图 = async src => {
    if (封面.引用?.has(src)) return 封面.引用.get(src);
    const { file } = await 版本请求(kind,name,'upload',{ image:src,assetId,...(remoteOnly && {fromAccount:true}) });
    if (!file) throw new Error(译('图片上传失败，请重试'));
    return file;
  };
  const cover = 封面.图片 ? await 取图(封面.图片) : null;
  const images = [];
  for (const [i,src] of (封面.展示图 || []).entries()) {
    images.push({ file:await 取图(src),caption:封面.图注?.[i]?.trim() || '' });
  }
  return { previousKey:上次?.showcase?.key, showcase:{ cover, images, description:封面.介绍?.trim() || '' } };
}

async function 编辑图文(kind,name,上次,待审,assetId,remoteOnly) {
  if (!上次) return {};
  if (!上次.showcase) {
    if (remoteOnly) return {};
    const [旧封面, 旧图] = await Promise.all([
      本机市场封面(kind, [上次]), 本机市场封面(kind, [{ ...上次, 只读展示图:true }])
    ]).catch(() => []);
    const 图片 = 旧封面?.get(上次.id), 资料 = 旧图?.get(上次.id);
    return 图片 || 资料 ? { 本机稿:{ 图片,...展示资料(资料) } } : {};
  }
  const { cover,images,description } = await 版本请求(kind,name,'media',{ key:上次.showcase.key,assetId,...(remoteOnly && {fromAccount:true}) });
  const 引用 = new Map();
  const 地址 = (file,i) => {
    const src = 商店图片路径(上次,i,待审);
    引用.set(src,file);
    return src;
  };
  return { 引用, 图片:cover ? 地址(cover,0) : '', 介绍:description,
    展示图:images.map((x,i) => 地址(x.file,i+1)), 图注:images.map(x => x.caption) };
}

function 发布图片值({ 图片, 展示图, 介绍, 图注 }) {
  return 展示图?.length || 介绍 !== undefined ? { 图片, 展示图, 介绍:介绍?.trim(), 图注 } : 图片;
}

// 旧版本只在 images 键下保存展示图数组。
function 展示资料(值) {
  return Array.isArray(值) ? { 展示图:值 } : 值 || {};
}

async function 生成市场封面(file, 完整 = false) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)
    throw new Error(译('请选择不超过 10 MB 的 JPG、PNG 或 WebP 图片。'));
  const 图 = await createImageBitmap(file).catch(() => null);
  if (!图) throw new Error(译('无法读取图片，请更换文件。'));
  try {
    const 画布 = document.createElement('canvas');
    const 缩放 = Math.min(1, 1600 / Math.max(图.width, 图.height));
    画布.width = 完整 ? Math.max(1, Math.round(图.width * 缩放)) : 960;
    画布.height = 完整 ? Math.max(1, Math.round(图.height * 缩放)) : 540;
    const ctx = 画布.getContext('2d');
    const 比例 = Math.max(960 / 图.width, 540 / 图.height);
    const 宽 = 完整 ? 画布.width : 图.width * 比例, 高 = 完整 ? 画布.height : 图.height * 比例;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 画布.width, 画布.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(图, (画布.width - 宽) / 2, (画布.height - 高) / 2, 宽, 高);
    const 结果 = 画布.toDataURL('image/webp', .9);
    return 结果.length > 2048023 ? 画布.toDataURL('image/webp', .75) : 结果;
  } finally { 图.close(); }
}

function 发布封面选择({ React, 封面, 设置, 忙 }) {
  const 输入 = React.useRef(null), 当前 = React.useRef(null);
  React.useEffect(() => () => { 当前.current = null; }, []);
  const [错误, set错误] = React.useState('');
  const 添加 = React.useRef(null);
  const 展示图 = 封面.展示图 || [], 禁用 = 忙 || 封面.处理中;
  const 选择 = async (文件, 追加) => {
    if (!文件.length || 禁用 || 当前.current) return;
    if (展示图.length + 文件.length > (追加 ? 3 : 4)) {
      set错误(译('最多上传 1 张封面和 3 张展示图。')); return;
    }
    当前.current = 文件;
    设置({ ...封面, 处理中:true }); set错误('');
    try {
      const 图片 = 追加 ? 封面.图片 : await 生成市场封面(文件[0]);
      const 新图 = [];
      for (const file of 文件.slice(追加 ? 0 : 1)) 新图.push(await 生成市场封面(file, true));
      if (当前.current === 文件) 设置({ ...封面, 图片, 展示图:[...展示图, ...新图], 处理中:false });
    } catch (error) {
      if (当前.current === 文件) { 设置(封面); set错误(error.message); }
    } finally { if (当前.current === 文件) 当前.current = null; }
  };
  const 按钮名 = 封面.处理中 ? 译('处理图片中…') : 封面.图片 ? 译('更换封面') : 译('上传封面');
  const 文件框 = (ref, 追加) => h('input', { type:'file', hidden:true, multiple:true, ref, accept:'image/jpeg,image/png,image/webp',
    onChange:e => { const files = Array.from(e.target.files); e.target.value = ''; void 选择(files, 追加); } });
  return h('div', { className:'bp-cover-field' },
    文件框(输入, false), 文件框(添加, true),
    封面.本机稿 && !封面.图片 && !封面.介绍 && h('button', { type:'button',disabled:禁用,
      onClick:() => 设置(封面.本机稿) }, 译('从本机导入旧版图文')),
    h('button', { type:'button', className:'bp-cover-picker', disabled:忙 || 封面.处理中,
      onClick:() => 输入.current.click(), onDragOver:e => e.preventDefault(),
      onDrop:e => { e.preventDefault(); e.stopPropagation(); void 选择(Array.from(e.dataTransfer.files), false); } },
      封面.图片 && h('img', { src:封面.图片, alt:'' }),
      h('span', null, !封面.图片 && h('svg', { width:20, height:20, viewBox:'0 0 24 24', fill:'none',
        stroke:'currentColor', strokeWidth:1.6, 'aria-hidden':true }, h('path', { d:'M3 14v6h18v-6M12 15V3M7 8l5-5 5 5' })), 按钮名)),
    封面.图片 && h('div', { className:'bp-cover-strip' },
      展示图.map((src, i) => h('button', { type:'button', key:i, disabled:禁用, title:译('移除展示图 {n}', { n:i+1 }),
        'aria-label':译('移除展示图 {n}', { n:i+1 }), onClick:() => {
          设置({ ...封面, 展示图:展示图.filter((_, j) => i !== j), 图注:封面.图注?.filter((_, j) => i !== j) }); set错误('');
        } }, h('img', { src, alt:'' }), h('span', null, '×'))),
      展示图.length < 3 && h('button', { type:'button', disabled:禁用, onClick:() => 添加.current.click() }, 译('添加展示图'))),
    h('div', { className:'bp-cover-hint' }, h('span', null, '16:9 · JPG / PNG / WebP · ≤ 10 MB'),
      封面.图片 && h('button', { type:'button', disabled:忙 || 封面.处理中,
        onClick:() => { 设置({ ...封面, 图片:'', 展示图:[], 图注:[] }); set错误(''); } }, 译('恢复结构图'))),
    h('small', null, 译('公开后图片和介绍对所有人可见。首张为封面，可另加 3 张展示图。留空使用结构图。')),
    h('label', { className:'bp-cover-story' }, 译('图文介绍'),
      h('textarea', { rows:3, maxLength:4000, disabled:禁用, value:封面.介绍 || '', placeholder:译('介绍使用方法、创作案例或局限…'),
        onChange:e => 设置({ ...封面, 介绍:e.target.value }) })),
    展示图.map((src, i) => h('label', { key:i, className:'bp-cover-caption' },
      h('img', { src, alt:'' }), h('input', { type:'text', maxLength:200, disabled:禁用, value:封面.图注?.[i] || '',
        'aria-label':译('展示图 {n} 的说明', { n:i+1 }), placeholder:译('填写说明后，此图也将出现在介绍中'),
        onChange:e => 设置({ ...封面, 图注:展示图.map((_, j) => j === i ? e.target.value : 封面.图注?.[j] || '') }) }))),
    错误 && h('p', { role:'alert' }, 错误));
}

function 资源回收确认框({ React, 名, 关闭, 确认, 禁用 }) {
  const 框 = React.useRef(null);
  const 标题 = 译('将「{name}」移入回收站？', { name:名 });
  React.useLayoutEffect(() => {
    const dialog = 框.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return h('dialog', { ref:框, className:'bp-storage-dialog bp-copy-dialog', 'aria-label':标题,
    'data-shortcut-modal':'', onKeyDown:e => e.stopPropagation(), onCancel:e => { e.preventDefault(); 关闭(); } },
    h('form', { onSubmit:e => { e.preventDefault(); if (!禁用) return 确认(); } },
      h('h2', { style:{ overflowWrap:'anywhere' } }, 标题),
      h('div', { className:'bp-storage-actions' },
        h('button', { type:'button', autoFocus:true, onClick:关闭 }, 译('取消')),
        h('button', { type:'submit', disabled:禁用 }, 译('移入回收站')))));
}

function 资源命名框({ kind, 原名, 列表, 公开 = false, 关闭, 完成, 另存, React: hooks = React }) {
  const [商店名, set商店名] = hooks.useState('');
  const [封面, set封面] = hooks.useState({});
  const 标题 = 另存 ? 译('另存为副本') : 商店名 ? 译('设置作品展示名') : 公开 ? (kind === 'node' ? 译('是否公开节点？') : 译('是否公开图纸？')) : 译('新建副本');
  const 框 = hooks.useRef(null), 输入 = hooks.useRef(null), 提交中 = hooks.useRef(false);
  const [名称, set名称] = hooks.useState(() => 公开 ? 原名 : 新副本名(列表.find(x=>x.名===原名)?.显示名 || 原名, 列表));
  const [忙, set忙] = hooks.useState(false), [错, set错] = hooks.useState('');
  hooks.useLayoutEffect(() => {
    const dialog = 框.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  hooks.useLayoutEffect(() => { 输入.current?.select(); }, [商店名]);
  const 取消 = () => { if (!提交中.current) 关闭(); };
  const 确认 = async event => {
    event.preventDefault();
    const newName = 名称.trim().replace(/\s+/g, ' ');
    if (!newName || 提交中.current || 封面.处理中) return;
    提交中.current = true;
    set忙(true); set错('');
    let 结果;
    try {
      结果 = 另存 ? await 另存(newName) : 公开
        ? await 版本请求(kind, 原名, 'visibility', { visible:true, access:'free', ...await 提交图文(kind,原名,封面), ...(商店名 ? { listingName:newName } : {}) })
        : await 版本请求(kind, 原名, 'copy', { newName });
      if (结果.nameConflict) {
        提交中.current = false; set忙(false);
        set商店名(结果.suggestedName); set名称(结果.suggestedName);
        if (商店名) set错(译('名称已被使用，请换一个名字'));
        return;
      }
      if (公开) await 保存发布封面(kind, 结果, 发布图片值(封面), 原名);
    } catch (error) {
      提交中.current = false;
      set忙(false); set错(error.message);
      输入.current?.focus();
      return;
    }
    关闭();
    await 完成(公开 ? 原名 : 结果.name);
  };
  return h('dialog', { ref:框, className:'bp-storage-dialog bp-copy-dialog', 'aria-label':标题,
    'data-shortcut-modal':'', onKeyDown:e => e.stopPropagation(), onCancel:e => { e.preventDefault(); 取消(); } },
    h('form', { onSubmit:确认 },
      h('h2', null, 标题),
      商店名 && h('p', null, 译('该作者已有同名内容。请换个展示名，本机名称不变。')),
      公开 && !商店名 && h('p', null, 原名),
      公开 && h(发布封面选择, { React:hooks, 封面, 设置:set封面, 忙 }),
      (!公开 || 商店名) && h('input', { ref:输入, type:'text', 'aria-label':商店名 ? 译('作品展示名') : 译('副本名称'), 'aria-invalid':!!错,
        value:名称, maxLength:40, readOnly:忙, autoComplete:'off', spellCheck:false,
        onChange:e => { set名称(e.target.value); set错(''); } }),
      错 && h('p', { role:'alert' }, 错),
      h('div', { className:'bp-storage-actions' },
        h('button', { type:'button', autoFocus:公开, disabled:忙, onClick:取消 }, 译('取消')),
        h('button', { type:'submit', disabled:忙 || 封面.处理中 || !名称.trim() }, 另存 ? (忙 ? 译('保存中…') : 译('保存')) : 公开 ? 译('确认发布') : 忙 ? 译('创建中…') : 译('创建')))));
}

// 审核在另一台机器上发生。仅在打开列表时核对待审项，私有资产不联网。
function use核对审核(React, kind, 列表, 刷新) {
  const 名单 = JSON.stringify((列表 || []).filter(x => x.待审核 || x.发布状态 === '待确认').map(x => x.名));
  React.useEffect(() => {
    let 取消 = false;
    async function 核对() {
      let 改变;
      for (const 名 of JSON.parse(名单)) {
        if (取消) return;
        const 状态 = await 版本请求(kind, 名, 'status').catch(() => null);
        if (状态 && !状态.pending) {
          if (状态.live) await 保存发布封面(kind, 状态, undefined, 名);
          改变 = 名;
        }
      }
      if (!取消 && 改变) await 刷新(改变);
    }
    void 核对().catch(() => {});
    return () => { 取消 = true; };
  }, [kind, 名单]);
}

// 在详情页才加载其他图片，按版本隔离选择状态。图片读取失败时保留结构预览。
function use详情图库(React, kind, 条目, 封面们) {
  const 首图 = 封面们.get(条目?.id);
  const [图集,set图集] = React.useState(null);
  const [选择, set选择] = React.useState(null);
  const 键 = JSON.stringify([kind, 条目?.id, 条目?.version, 条目?.showcase?.key]);
  React.useEffect(() => {
    set选择(null);
    if (!条目?.showcase) return;
    let active = true;
    fetch(商店图片路径(条目,'info'),{cache:'no-store'}).then(回 => 回.ok ? 回.json() : null).then(资料 => {
      if (active && 资料) set图集({键,...资料});
    }).catch(() => {});
    return () => { active = false; };
  }, [键]);
  const 状态 = 选择?.键 === 键 ? 选择 : {};
  const { description:介绍, captions = [] } = 图集?.键 === 键 ? 图集 : {};
  const 图片 = [首图, ...captions.map((_,i) => 商店图片路径(条目,i+1))]
    .map((src,index) => ({ src,index,图注:captions[index-1]?.trim() }))
    .filter(x => x.src && !状态.坏图?.includes(x.index));
  return { 图片, 介绍, 选中:状态.选中 ?? 0,
    切换:(index = -1) => set选择({ ...状态, 键, 选中:index }),
    损坏:index => set选择(旧 => ({ ...旧, 键, 坏图:[...(旧?.坏图 || []), index] })) };
}

// 只使用当前可见目录。来源按编号和类型连接，作品换版不影响此前的引用。
const 推荐键 = x => (x.kind || '') + '/' + x.id;
const 来源键 = x => x.source?.id && (x.kind || '') + '/' + x.source.id;
function 创作家族(当前,列表) {
  const 自己 = 推荐键(当前), 库 = new Map(列表.map(x=>[推荐键(x),x]));
  const 下游 = new Map();
  for (const x of 列表) {
    const 键 = 来源键(x);
    if (!键 || !库.has(键) && 键!==自己) continue;
    if (!下游.has(键)) 下游.set(键,[]);
    下游.get(键).push(x);
  }
  const 祖先 = [], 衍生 = [], 同源 = [], 距离 = new Map([[自己,0]]);
  for (let x=库.get(来源键(当前)); x && !距离.has(推荐键(x)); x=库.get(来源键(x))) {
    祖先.push(x);
    距离.set(推荐键(x),祖先.length);
  }
  // 从本人和各代祖先向下遍历。每件作品只访问一次，损坏目录中的环也不会造成死循环。
  function 展开(起点,结果) {
    const 待看 = [...起点];
    for (const x of 待看) for (const 子 of 下游.get(推荐键(x)) || []) {
      const key = 推荐键(子);
      if (距离.has(key)) continue;
      距离.set(key,距离.get(推荐键(x))+1);
      结果.push(子);
      待看.push(子);
    }
  }
  展开([当前],衍生);
  展开(祖先,同源);
  return {来源:祖先[0] || null,祖先,衍生,同源,距离};
}
function 创作关系(当前,列表) {
  const {来源,祖先,衍生,同源} = 创作家族(当前,列表);
  return {来源,祖先,衍生,同源};
}

const 推荐计数 = n => Number.isFinite(n) && n>0 ? n : 0;
const 作品热度 = x => 0.7*Math.log1p(推荐计数(x.recentUses)) + 0.3*Math.log1p(
  推荐计数(x.acquisitions)+推荐计数(x.likes)+2*推荐计数(x.favorites));
const 按分排列 = (列表,评分) => 列表.map(x=>({x,分:评分(x)})).sort((a,b)=>b.分-a.分).map(v=>v.x);
function 热门作品(列表) {
  return 按分排列(列表,作品热度);
}
const 推荐标签 = s => s.trim().normalize('NFC').toLowerCase();
const 作品标签集 = x => new Set([...(x.tags || []),...(x.categories || [])].map(推荐标签));
const 标签交集数 = (标签,集合) => (标签 || []).filter(s=>集合.has(推荐标签(s))).length;
const 推荐日 = t => Math.floor(t/86400000);
function 推荐信号(列表,今日,兴趣,个性化) {
  const 偏好 = new Set(), 引用 = new Map();
  if (个性化) for (const s of 兴趣) 偏好.add(推荐标签(s));
  let 最高 = 0;
  for (const x of 列表) {
    最高 = Math.max(最高,作品热度(x));
    if (个性化 && (x.favorite || x.liked)) for (const s of 作品标签集(x)) 偏好.add(s);
    const k = 来源键(x);
    if (k) 引用.set(k,(引用.get(k) || 0)+1);
  }
  return x => {
    const 标签 = 作品标签集(x), 评 = x.reviewsSummary;
    const 天 = Math.max(0,推荐日(今日)-推荐日(Date.parse(x.publishedAt)));
    const 次数 = (引用.get(推荐键(x)) || 0)+(x.adoptedBy?.length || 0);
    return {
      兴趣:标签.size ? 标签交集数([...标签],偏好)/标签.size : 0,
      热度:最高 ? 作品热度(x)/最高 : 0,
      口碑:评?.total ? (评.positive+2)/(评.total+4) : 0.5,
      新鲜:Number.isFinite(天) ? 1/(1+天/14) : 0,
      复用:次数/(次数+3),
    };
  };
}

// 公共统计与本机兴趣分开。关闭个性化时完全忽略赞过、收藏过的条目及标签偏好。
function 推荐作品(列表,{兴趣=[],个性化=true,今日=Date.now()}={}) {
  const 信号 = 推荐信号(列表,今日,兴趣,个性化);
  return 按分排列(列表,x=>{
    const 分 = 信号(x);
    return 40*分.兴趣+25*分.热度+15*分.口碑+10*分.复用+10*分.新鲜;
  });
}
function 推荐相关作品(当前,列表,上限=8) {
  const {距离} = 创作家族(当前,列表);
  const 标签 = new Set((当前.tags || []).map(推荐标签)), 分类 = new Set((当前.categories || []).map(推荐标签));
  const 信号 = 推荐信号(列表,Date.now(),[],false);
  return 按分排列(列表.filter(x=>推荐键(x)!==推荐键(当前)),x=>{
    const 步 = 距离.get(推荐键(x));
    const 相同 = 标签交集数(x.tags,标签)*3+标签交集数(x.categories,分类)*2+Number(当前.author && x.author===当前.author || false);
    const 分 = 信号(x);
    return (步 ? 60/(1+步) : 0)+25*相同/(相同+3)+15*分.热度+15*分.口碑+10*分.复用+5*分.新鲜;
  }).slice(0,上限);
}


async function 市场账号请求(body) {
  const 回 = await fetch('/studio/api/store/account', {
    method:'POST', credentials:'same-origin', cache:'no-store', signal:AbortSignal.timeout(30000),
    headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
  });
  const 数据 = await 回.json().catch(() => null);
  if (!回.ok || !数据?.ok) throw new Error(数据?.message || 译('操作失败'));
  return 数据.value;
}

const 商店排序选项 = () => [
  ['recommended', 译('推荐')], ['popular', 译('热门')], ['newest', 译('最新')],
];

function 商店搜索栏(h, props) {
  return h('label', { className: 'bp-market-search' },
    h('svg', { viewBox: '0 0 20 20', width: 16, height: 16, 'aria-hidden': true },
      h('circle', { cx: 8.5, cy: 8.5, r: 5.5 }), h('path', { d: 'M12.5 12.5l5 5' })),
    h('input', { type: 'search', ...props }));
}

function 商店收藏筛选(h, 选中, 切换) {
  return h('button', { type: 'button', className: 'bp-market-favorites', 'aria-pressed': 选中, onClick: () => 切换(!选中) },
    h('svg', { viewBox: '0 0 20 20', width: 15, height: 15, 'aria-hidden': true },
      h('path', { d: 'M10 1.8l2.5 5.3 5.8.8-4.2 4.1 1 5.8-5.1-2.7-5.1 2.7 1-5.8-4.2-4.1 5.8-.8Z' })),
    译('只看收藏'));
}

function 商店筛选控件(h, 排序, set排序, 只看收藏, set只看收藏) {
  return h('div', { className: 'bp-market-actions' },
    h('div', { className: 'bp-market-sort', role: 'group', 'aria-label': 译('排序方式') },
      商店排序选项().map(([id, name]) => h('button', { type: 'button', key: id, 'aria-pressed': 排序 === id,
        onClick: () => set排序(id) }, name))),
    商店收藏筛选(h, 只看收藏, set只看收藏));
}

const 有效获取数 = 条目 => Number.isSafeInteger(条目.acquisitions) && 条目.acquisitions > 0 ? 条目.acquisitions : 0;
const 上架日期 = 条目 => typeof 条目.publishedAt === 'string' ? 条目.publishedAt : '';

function 排序商店结果(条目们, 排序, 只看收藏) {
  const 可见 = 只看收藏 ? 条目们.filter(条目 => 条目.favorite === true) : 条目们;
  if (排序 === 'popular') return 热门作品(可见);
  if (排序 === 'newest') return [...可见].sort((a, b) => 上架日期(b).localeCompare(上架日期(a)));
  return 可见;
}

function 商店作者(条目, 详情 = false) {
  const 名 = 条目.author?.trim();
  if (!名) return '';
  return 详情 ? 译('作者') + ' ' + 名 : (名.startsWith('@') ? 名 : '@' + 名);
}

function 商店获取次数(条目) {
  const n = 有效获取数(条目);
  return n ? 译('{n} 次获取', { n }) : '';
}

// 即便切页后原卡片已卸载，仍通知当前显示的画廊、Myhub 和工作区。
function 通知收藏变化(detail) {
  globalThis.window?.dispatchEvent?.(new CustomEvent('blueprint-favorites-changed',{detail}));
}

// 个人库把本机作品和收藏引用合并。仅按商店标识匹配，绝不按标题借用内容。
function use作品书架(React,h,kind,列表,筛选,互动Of,{仅收藏=false}={}) {
  const [库,设置] = React.useState(null), [目录,设目录] = React.useState(null);
  const [夹,选夹] = React.useState(''), [管理,设管理] = React.useState(null), [错误,报错] = React.useState('');
  const 请求 = async body=>{
    const 回 = await fetch('/studio/api/store',{credentials:'same-origin',cache:'no-store',...(body ? {
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,...body})
    } : {})});
    const data = await 回.json();
    if (!data.ok) throw new Error(data.message || 译('操作失败'));
    return data.value;
  };
  React.useEffect(()=>{
    if (!列表) {
      设置(null);
      设目录(null);
      return;
    }
    let 读次=0, 目录请求;
    const 读取=async e=>{
      const 变化=e?.detail;
      if (typeof 变化?.favorite==='boolean' && 变化.kind!==kind) return;
      const 次=++读次;
      try {
        const x=await 请求({action:'library',...(变化 ? {localOnly:true,expectedId:变化.viewerId} : {})});
        if (次!==读次 || !Array.isArray(x?.favorites)) return;
        设置(x);
        if (!x.favorites.length && (仅收藏 || !列表.some(x=>x.原作))) return;
        目录请求 ??= 请求().catch(e=>{目录请求=null;throw e;});
        const v=await 目录请求;
        if (次===读次) 设目录(new Map(v[kind==='node'?'nodes':'blueprints'].map(项=>[项.id,项])));
      } catch { /* 离线时保留本机书架。 */ }
    };
    globalThis.window?.addEventListener?.('blueprint-favorites-changed',读取);
    void 读取();
    return ()=>{
      读次++;
      globalThis.window?.removeEventListener?.('blueprint-favorites-changed',读取);
    };
  },[kind,!!列表,仅收藏]);
  const 全部 = 列表 || [], 收藏夹 = 筛选==='favorites', 最近 = 筛选==='recent';
  const 收藏 = new Map(库?.favorites.map(x=>[x.id,x]));
  const 本地 = new Map(), 自有=new Map(), 引用 = [];
  const 作品 = 全部.filter(x=>{
    if (x.发布编号) 自有.set(x.发布编号,x);
    if (!x.原作 || !库 || x.原作.store!==库.store) return !x.按需准备;
    const {id,version}=x.原作;
    const 旧 = 本地.get(id);
    if (!旧 || version.localeCompare(旧.原作.version,undefined,{numeric:true})>0) 本地.set(id,x);
    return false;
  });
  for (const id of new Set([...收藏.keys(),...本地.keys()])) {
    const 项 = 目录?.get(id), 记=收藏.get(id), 本=本地.get(id);
    if (自有.has(id) || !记 && 本?.按需准备) continue;
    if (收藏夹 && (!记 || 夹 && !记.folders.includes(夹))) continue;
    if (最近 || !['全部','all','favorites','store','商店','更新','updates','星标'].includes(筛选)) continue;
    if (!记 && 筛选==='星标') {作品.push(本);continue;}
    const 新版 = !!(本 && 项 && 本.原作.version!==项.version);
    if (['更新','updates'].includes(筛选) && !新版) continue;
    const 原 = 项 || 本?.原作 || {name:记.title || id,author:记.author,version:记.version};
    引用.push({...(本 || {}),名:本?.名 || 'store/'+id,显示名:原.name,一句:项?.summary || 本?.一句,
      原作:原,引用:id,已收藏:!!记,本地:本,市场:项,有更新:新版,商店编号:id,商店分类:项?.categories || 本?.商店分类,
      节点们:本?.节点们 || [],技能们:本?.技能们 || [],作品封面:项?.showcase?.cover ? {id,key:项.showcase.key} : 本?.作品封面});
  }
  let rows = [...作品,...引用];
  if (收藏夹) rows=rows.filter(x=>x.引用 || 收藏.get(x.发布编号)?.folders.some(key=>!夹 || key===夹));
  if (最近) rows=(库?.recent || []).flatMap(({id,version})=>{
    const x=全部.find(x=>x.作品标识===id || x.原作?.store===库.store && x.原作.id===id && x.原作.version===version);
    return x?.原作 ? [{...x,引用:id,本地:x,市场:目录?.get(id),已收藏:收藏.has(id)}] : x ? [x] : [];
  });
  const 执行中 = React.useRef(new Set());
  const 变更 = async 动作=>{
    try {
      报错('');
      const 身份 = typeof 库?.viewerId==='string' ? {expectedId:库.viewerId} : {};
      await 请求({action:'folder',...动作,...身份});
      if (动作.action==='favorite') {
        通知收藏变化({kind,id:动作.id,favorite:动作.favorite,viewerId:库.viewerId});
        设管理(null);
      } else 通知收藏变化({kind,viewerId:库.viewerId});
      if (动作.op==='delete' && 动作.key===夹) 选夹('');
    } catch(e){报错(e.message);}
  };
  const 星 = x=>{
    const id = x.引用 || x.发布编号;
    if (!收藏.has(id)) return null;
    return {'aria-pressed':true,'aria-label':译('更换收藏夹'),title:译('更换收藏夹'),onClick:()=>设管理(id)};
  };
  const 夹栏 = 库 && h(React.Fragment,null,收藏夹 && h('nav',{className:'bp-market-tabs bp-shelves'},
    [{key:'',name:译('全部')},...收藏夹列表(库)].map(x=>h('button',{type:'button',key:x.key,'aria-pressed':夹===x.key,onClick:()=>选夹(x.key)},x.name)),
    h('button',{type:'button',onClick:()=>设管理('')},译('管理收藏夹'))),
    管理!==null && 收藏管理(h,库,管理,变更,()=>{设管理(null);报错('');},管理 && (()=>变更({action:'favorite',favorite:false,id:管理})),错误));
  const 卡 = (x,结构,封面,用,改)=>{
    const 本=x.本地, 项=x.市场;
    const 打开 = ()=>window.dispatchEvent(new CustomEvent('blueprint-open-left-tab',{detail:{tab:kind==='node'?'node-store':'商店',作品:x.引用,浏览:true}}));
    const 执行 = async 编辑=>{
      if (执行中.current.has(x.引用)) return;
      执行中.current.add(x.引用);
      try {
        const 草 = 项?.ownName || 项?.drafts?.[0]?.name;
        if (编辑 && 草) return await 改(草);
        if (本 && 编辑 && !项) {
          const 私人 = 全部.find(y=>y.改编自?.id===本.原作.id && y.改编自.store===本.原作.store);
          if (私人) return await 改(私人.名);
        }
        if (本 && !x.有更新) return await (编辑 ? 改 : 用)(本.名);
        if (!项 || 项.access==='restricted') return 打开();
        const {name}=await 请求({action:'prepare',id:项.id,version:项.version});
        window.dispatchEvent(new Event('blueprint-masters-changed'));
        await (编辑 ? 改 : 用)(name);
      } catch(e){报错(e.message);} finally {执行中.current.delete(x.引用);}
    };
    return 个人作品卡(h,{键:'store/'+x.引用,资源:x,名:x.显示名,类型:kind,结构,封面,简介:x.一句,星标:星(x),互动:互动Of?.(x),
      打开:项 ? 打开 : 本 ? ()=>执行(false) : undefined,标签:x.显示名,使用:(项||本) && (()=>执行(false)),
      修改:(项||本) && (()=>执行(true)),来源:商店作者(x.原作),配置:!项 ? 本 ? 译('本机版本')+' v'+本.原作.version : (目录 ? 译('暂不可用') : 译('需要联网')) : ''});
  };
  return {rows,卡,星,夹栏:h(React.Fragment,null,夹栏,错误 && 管理===null && h('small',{role:'alert'},错误))};
}

function 市场修改入口(h,条目,忙,编辑,另建,用旧版,ref) {
  const [最近,...其他] = 条目.drafts || [];
  const 名 = 条目.ownName || 最近?.name;
  const 旧版 = 条目.ready && 条目.installedVersion !== 条目.version;
  return h('div',{className:'bp-fork'},
    h('button',{type:'button',ref,disabled:!!忙,onClick:名 ? ()=>编辑(名) : 另建},
      条目.ownName ? 译('编辑我的作品') : 名 ? 译('继续我的版本') : 译('修改')),
    (!!最近 || 旧版) && h('select',{'aria-label':译('选择版本'),disabled:!!忙,value:'',onChange:e=>{
      const v=e.target.value;
      if (v==='new') 另建();
      else if (v==='old') 用旧版();
      else if (v) 编辑(其他[Number(v)].name);
    }},h('option',{disabled:true,value:''},'⋯'),
      旧版 && h('option',{value:'old'},译('使用本机版本')+' v'+条目.installedVersion),
      !!最近 && h('option',{value:'new'},译('基于当前版另建')+' v'+条目.version),
      其他.map((x,i)=>h('option',{key:x.name,value:String(i)},x.title+' · v'+x.version+' · '+new Date(x.at).toLocaleString()))));
}

const 收藏夹列表 = 库 => [{key:'default',name:译('默认收藏夹')}, ...库.folders];
function 收藏管理(h,库,id,修改,关闭,取消,错误,忙=false) {
  const 当前 = 库.favorites.find(x=>x.id===id);
  return h('dialog',{className:'bp-folders',ref:el=>{if(el && !el.open)el.showModal();},onCancel:关闭,'aria-label':译('收藏夹')},
    h('header',null,译('收藏夹'),h('button',{type:'button',onClick:关闭,'aria-label':译('关闭')},'×')),
    收藏夹列表(库).map(({key,name})=>h('div',{key},
      h('label',null,当前 && h('input',{type:'checkbox',disabled:忙,checked:当前.folders.includes(key),
        onChange:e=>修改({op:'toggle',key,id,selected:e.target.checked})}),name),
      !当前 && key!=='default' && h('span',null,
        h('button',{type:'button',disabled:忙,onClick:()=>{const 文=window.prompt(译('重命名收藏夹'),name);if(文)修改({op:'rename',key,name:文});}},译('重命名')),
        h('button',{type:'button',disabled:忙,onClick:()=>{if(window.confirm(译('删除此收藏夹？作品仍会保留在收藏中。')))修改({op:'delete',key});}},译('删除'))))),
    h('form',{onSubmit:e=>{e.preventDefault();const 表=e.currentTarget;const name=表.elements.folder.value.trim();if(name){修改({op:'create',name,id});表.reset();}}},
      h('input',{name:'folder',disabled:忙,maxLength:40,placeholder:译('新建收藏夹'),'aria-label':译('新建收藏夹')}),h('button',{type:'submit',disabled:忙},译('创建'))),
    错误 && h('small',{role:'alert'},错误),
    h('footer',null,取消 && h('button',{type:'button',disabled:忙,onClick:取消},译('取消收藏')),h('button',{type:'button',onClick:关闭},译('完成'))));
}

/** 收藏由本机 Studio 保存，只有服务端确认后才更新目录里的状态。 */
// 画廊内的图纸和节点同时读取互动时，共用同一个请求。
let 互动读取;
function 用作品互动信息(React, kind, 联机) {
  const [作品,设作品] = React.useState(null), 批次 = React.useRef(null);
  React.useEffect(() => {
    设作品(null);
    if (!联机) return;
    const 批 = 批次.current = {写入中:new Set()};
    互动读取 ??= 市场账号请求({action:'social'}).finally(()=>{互动读取=null;});
    互动读取.then(({items,viewerId}) => {
      if (批次.current !== 批 || !Array.isArray(items)) return;
      批.viewerId = viewerId;
      设作品(new Map(items.filter(项=>项?.kind===kind).map(项=>[项.id,项])));
    }).catch(()=>{});
    return () => { 批次.current = null; };
  }, [kind,联机]);
  const 点赞 = async id => {
    const 批 = 批次.current, 项 = 作品?.get(id);
    if (!批 || 批.写入中.has(id) || 项?.mine !== false) return;
    const 更新 = 值 => {
      if (批次.current === 批) 设作品(旧=>new Map(旧).set(id,值));
    };
    批.写入中.add(id);
    更新({...项,忙:true,错误:''});
    try {
      const {item} = await 市场账号请求({action:'like',kind,id,liked:!项.liked,expectedId:批.viewerId});
      if (item?.kind !== kind || item.id !== id || item.liked !== !项.liked || !Number.isSafeInteger(item.likes))
        throw new Error(译('点赞更新失败'));
      更新(item);
    } catch (e) { 更新({...项,错误:e.message || 译('点赞更新失败')}); }
    finally { 批.写入中.delete(id); }
  };
  return { 作品:联机 ? 作品 : null, 点赞, viewerId:批次.current?.viewerId };
}

function 用商店收藏(React, kind, 请求, 写回, 联机 = false, 目录账号) {
  const 互动 = 用作品互动信息(React,kind,联机);
  const viewerId = 目录账号 ?? 互动.viewerId;
  const 身份 = viewerId ? {expectedId:viewerId} : {};
  const 未完成 = React.useRef(new Set());
  const [进行中, set进行中] = React.useState(() => new Set()), [失败, set失败] = React.useState(null);
  const [弹层,设弹层] = React.useState(null), [提示,设提示] = React.useState(null);
  const 定时 = React.useRef(null), 分组序号=React.useRef(0);
  const 关闭 = () => { 分组序号.current++; 设弹层(null); };
  const 分组 = async (id,动作) => {
    const 次=++分组序号.current;
    设提示(null); set失败(null);
    if (动作) 设弹层(旧=>旧 && {...旧,忙:true});
    try {
      const 库 = await 请求({action:动作?'folder':'library',kind,...动作,...身份});
      if (动作) 通知收藏变化({kind,viewerId:库.viewerId ?? viewerId});
      if (次===分组序号.current) 设弹层({id,库});
    } catch(e){
      if (次!==分组序号.current) return;
      set失败({id,text:e.message,重试:()=>分组(id,动作)});
      设弹层(null);
    }
  };
  const 面板 = h=>弹层 ? 收藏管理(h,弹层.库,弹层.id,动作=>分组(弹层.id,动作),关闭,()=>{
    关闭(); void 更新(弹层.id,false);
  },'',弹层.忙) : 提示 ? h('div',{className:'bp-filed',role:'status'},译('已收藏'),
    h('button',{type:'button',onClick:()=>window.dispatchEvent(new CustomEvent('blueprint-open-myhub',
      {detail:{viewerId}}))},译('查看 Myhub')),
    h('button',{type:'button',onClick:()=>分组(提示)},译('更换收藏夹'))) : null;
  const 更新 = async (id, favorite,条目) => {
    if (未完成.current.has(id)) return;
    未完成.current.add(id);
    set进行中(new Set(未完成.current));
    set失败(前 => 前?.id === id ? null : 前);
    try {
      const preview = 条目?.store && {name:条目.name,author:条目.author,version:条目.version};
      const 值 = await 请求({ action: 'favorite', kind, id, favorite,...(preview ? {preview} : {}),...身份 });
      if (值?.kind !== kind || 值.id !== id || 值.favorite !== favorite) throw new Error(译('收藏更新失败'));
      // 即使写入期间已离开画廊，也要让刚打开的 Myhub 重新读取。
      通知收藏变化({kind,id,favorite,viewerId});
      写回(id, 值.favorite, viewerId);
      if (preview && favorite) {
        设提示(id);
        clearTimeout(定时.current);
        定时.current = setTimeout(()=>设提示(null),3200);
      } else 设提示(旧=>旧===id ? null : 旧);
    } catch (error) {
      set失败({id,text:error?.message || 译('收藏更新失败'),重试:()=>更新(id,favorite,条目)});
    } finally {
      未完成.current.delete(id);
      set进行中(new Set(未完成.current));
    }
  };
  return { 进行中, 失败, 重试:失败?.重试, 更新, 分组, 面板, ...互动, viewerId };
}

function 商店收藏按钮属性(条目, 收藏) {
  const 已收藏 = 条目.favorite === true;
  const 标签 = 译('收藏「{name}」', { name: 条目.name });
  return { type: 'button', 'aria-pressed': 已收藏, 'aria-label': 标签,
    title: 已收藏 && 条目.store ? 译('更换收藏夹') : 已收藏 ? 译('取消收藏「{name}」', { name: 条目.name }) : 标签,
    disabled: 收藏.进行中.has(条目.id), onClick: () => 已收藏 && 条目.store ? 收藏.分组(条目.id) : void 收藏.更新(条目.id, !已收藏,条目) };
}

// 默认结构始终在图片下方，悬停和加载失败时都能直接显示。
function 作品封面(h, { 结构, 封面, 版本, 次数, 状态, 节点数 }) {
  // 内置作品的列表缩略图随应用发布，详情图库仍用原图。作者上传的地址原样保留。
  const 图片 = 封面?.startsWith('/studio/assets/printhub/') ? 封面.replace('/printhub/', '/printhub/thumb/') : 封面;
  return h('span', { className: 'bp-market-cover' },
    h('span', { className: 'bp-market-drawing', 'aria-hidden': true }, 结构),
    图片 && h('img', { key: 版本, src: 图片, alt: '', loading: 'lazy', decoding: 'async', draggable: false,
      onLoad: e => { e.currentTarget.hidden = false; }, onError: e => { e.currentTarget.hidden = true; } }),
    (次数 || 状态 || 节点数) && h('span', { className: 'bp-market-stats' },
      次数 && h('span', null, 作品图标(h, 'M10 2v10m-4-4 4 4 4-4M3 12v4h14v-4'), 次数),
      状态 && h('span', { className: 'bp-market-state' }, 状态), 节点数 && h('span', { className: 'bp-market-size' }, 节点数)));
}

const 作品配色 = { 游戏: 'mint', 开发: 'blue', 研究: 'sand', 视频: 'rose', 设计: 'violet', 写作: 'sand', 小说: 'sand', '3D': 'blue', 办公: 'mint' };
const 作品色 = 类别 => Object.hasOwn(作品配色, 类别) ? 作品配色[类别] : 'blue';
const 作品图标 = (h, d) => h('svg', { width: 15, height: 15, viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor',
  strokeWidth: 1.6, strokeLinejoin: 'round', strokeLinecap: 'round', 'aria-hidden': true }, h('path', { d }));
const 作品星标 = (h, props) => h('button', { ...props, type: 'button', className: 'bp-market-star' },
  作品图标(h, 'M10 1.8l2.5 5.3 5.8.8-4.2 4.1 1 5.8-5.1-2.7-5.1 2.7 1-5.8-4.2-4.1 5.8-.8Z'));

function 市场作者链接(h, 条目, 互动, 详情, 禁用) {
  const 名 = 商店作者(条目,详情);
  const id = 互动?.authorId;
  if (!名 || !id) return 名;
  const 标签 = 译('查看「{name}」的主页',{name:条目.author});
  return h('button',{type:'button',className:'bp-market-author',title:标签,'aria-label':标签,disabled:禁用,
    onClick:()=>window.dispatchEvent(new CustomEvent('blueprint-market-profile',{detail:{id}}))},名);
}

function 作品标签(h, 条目, 筛标签) {
  return 条目.tags?.length ? h('div', { className:'bp-market-tags' }, 条目.tags.map(名 =>
    h(筛标签 ? 'button' : 'span', { key:名, ...(筛标签 ? {type:'button',onClick:()=>筛标签(名)} : {}) }, '#'+名))) : null;
}

function 市场作品卡(h, { 条目, 结构, 封面, 节点数, 打开, 收藏, 禁用, 筛标签 }) {
  const 作者 = 商店作者(条目), 日期 = 上架日期(条目), 次数 = 商店获取次数(条目);
  const 互动 = 收藏.作品?.get(条目.id);
  const 状态 = 条目.store ? (条目.access==='restricted' && !条目.ready ? 译('需要授权') : '') : 条目.installedName
    ? 条目.installedVersion && 条目.installedVersion !== 条目.version ? 译('已安装 v{version}', { version: 条目.installedVersion }) : 译('已安装')
    : 条目.access === 'restricted' ? 译('需要授权') : '';
  return h('li', { key: 条目.kind ? 条目.kind+'/'+条目.id : 条目.id, className: 'bp-market-work', 'data-tone': 作品色(条目.categories?.[0]) },
    h('button', { type: 'button', className: 'bp-market-open', 'data-store-id': 条目.id, 'data-store-kind':条目.kind, disabled: 禁用, onClick: 打开 },
      作品封面(h, { 结构, 封面, 版本:条目.version, 次数, 状态, 节点数 }),
      h('strong', { title: 条目.name }, 条目.name)),
    (作者 || 日期) && h('span', { className: 'bp-market-byline' },
      作者 && (互动?.authorId ? 市场作者链接(h,条目,互动,false,禁用) : h('span', { title: 商店作者(条目, true) }, 作者)),
      作者 && 日期 && ' · ', 日期 && h('time', { dateTime: 日期 }, 日期)),
    作品标签(h, 条目, 筛标签),
    作品星标(h, 商店收藏按钮属性(条目, 收藏)));
}

// 个人库直接使用作品，更多操作由原生弹层承接，键盘和触屏都能打开。
// 发布编号与安装来源分开匹配，副本、同名作品不会继承蓝点。
function 用作品互动(React, 类型) {
  const store = globalThis.__blueprintInteractions;
  const items = store ? React.useSyncExternalStore(store.subscribe,store.getSnapshot) : [];
  const 作品 = new Map(items.filter(x => x.kind === 类型 && (x.reviews || x.replies)).map(x => [x.id,x]));
  return 资源 => {
    const 自作 = 作品.get(资源.发布编号), 安装 = 作品.get(资源.商店编号);
    return 自作?.isAuthor ? 自作 : 安装 && !安装.isAuthor ? 安装 : null;
  };
}

function 个人作品卡(h, { 键, 名, 分类, 结构, 封面, 节点数, 来源, 简介, 配置, 打开, 标签, 禁用, 星标, 可发布, 资源, 类型, 刷新, 互动,
  使用, 修改, 副本, 删除, 恢复, 删除时间 }) {
  名 = 资源?.显示名 || 名;
  if (资源?.原作) 来源 = (商店作者(资源.原作) || 译('原作者'))+' · '+(资源.已收藏 ? 译('已收藏') : 译('已获取'));
  else if (资源 && !资源.仓库 && !资源.系统) 来源 = '@'+译('我')+' · '+译('我的创作');
  const 更多 = 译('「{name}」的更多操作', { name: 名 });
  const 按钮 = (文, 点击, className) => 点击 && h('button', { type:'button', disabled:禁用, className, onClick:点击 }, 文);
  const 面板 = (history,view=false) => () => window.dispatchEvent(new CustomEvent(
    history ? 'blueprint-asset-history':'blueprint-asset-release',{detail:{kind:类型,name:资源.名,assetId:资源.作品标识,changed:刷新,view}}));
  const 管理 = 资源?.发布状态 || 资源?.已下架;
  const 状态 = 资源?.待审核 ? 译('待审核') : 资源?.有未发布修改 ? 译('有未发布修改')
    : 资源?.已公开 ? [译('已发布'),资源.上架版本 && 'v'+资源.上架版本].filter(Boolean).join(' ')
    : 资源?.已下架 ? 译('非公开') : 资源?.有更新 ? 译('有可用更新') : 资源?.发布状态;
  const 操作 = 资源?.引用 && !使用 && !修改 ? null : 恢复 ? 按钮(译('恢复'), 恢复, 'bp-library-use')
    : h('div', { className:'bp-library-actions' },
        按钮(译('使用'), 使用, 'bp-library-use'),
        h('button', { type:'button', className:'bp-library-more', disabled:禁用, title:更多, 'aria-label':更多 },
          作品图标(h, 'M3 10h.5m6.25 0h.5m6.25 0h.5')),
        h('div', { className:'bp-library-menu', popover:'auto', 'aria-label':更多, 'data-shortcut-modal':'',
          ref: el => { if (el) el.previousElementSibling.popoverTargetElement = el; },
          onClick: e => {
            if (!e.target.closest('button')) return;
            e.currentTarget.hidePopover();
            e.currentTarget.previousElementSibling.focus({ preventScroll:true });
          } },
          按钮(资源?.市场?.drafts?.length ? 译('继续我的版本') : 译('修改'), 修改), 按钮(译('新建副本'), 副本),
          资源 && !资源.原作 && 修改 && 按钮(译('历史版本'), 面板(true)),
          资源?.已公开 && 按钮(译('查看 Printhub 页面'), 面板(false,true)),
          !资源?.原作 && 可发布 && 按钮(管理 ? 译('管理发布') : 译('发布到 Printhub'), 面板(false)),
          资源?.改编自 && 按钮(译('查看原作')+' · @'+(资源.改编自.author || 译('原作者'))+' v'+资源.改编自.version,()=>window.dispatchEvent(new CustomEvent('blueprint-open-left-tab',
            {detail:{tab:类型==='node'?'node-store':'商店',浏览:true,作品:资源.改编自.id}}))),
          资源?.有更新 && 按钮(译('查看更新'),()=>window.dispatchEvent(new CustomEvent('blueprint-open-left-tab',
            {detail:{tab:类型==='node'?'node-store':'商店',浏览:true,作品:资源.商店编号}}))),
          按钮(译('删除'), 删除, 'bp-library-danger')));
  const 新互动 = !恢复 && 互动 && 译('查看「{name}」的新互动',{name:名});
  const 标题 = h('strong', { title:名 }, 名);
  const 入口 = h(打开 ? 'button' : 'div', { className:'bp-market-open', title:简介 || 名,
    ...(打开 ? { type:'button', disabled:禁用, 'aria-label':标签, onClick:打开 } : {}) },
    作品封面(h, { 结构, 封面, 节点数, 状态:!恢复 && 状态 }), !新互动 && 标题);
  return h('article', { key:键, className:'bp-market-work bp-library-work', 'data-tone':作品色(分类), 'aria-label':名 },
    新互动 ? h('div',{className:'bp-library-target'}, 入口,
      h('div',{className:'bp-library-title'}, 标题, h('button',{type:'button',className:'bp-library-unread',
        disabled:禁用, title:新互动,'aria-label':新互动,
        onClick:e=>globalThis.__blueprintInteractions.open(互动,e.currentTarget)}))) : 入口,
    星标 && 作品星标(h, 星标),
    h('div', { className:'bp-library-footer' },
      h('span', { className:'bp-market-byline', title:[来源, 删除时间, 配置].filter(Boolean).join(' · ') },
        h('span', null, 删除时间 || 来源), 配置 && h('span', null, 配置)),
      操作));
}

// 两个市场共用详情排版。授权、获取、使用等动作仍由各自页面负责。
function 市场详情行(h, 标题, 注记, 内容, 类名 = '') {
  return h('section', { tabIndex:-1, className:类名 ? 'bp-sheet-row ' + 类名 : 'bp-sheet-row' },
    h('h3', null, 标题, 注记 && h('span', null, 注记)),
    h('div', { className:'bp-sheet-body' }, 内容));
}

// 只给可见批次绘制缩略图。画廊和任意深度的衍生作品使用同一张网格。
function 画廊网格({React,h,作品,画卡,首屏=48}) {
  const [数量,设数量]=React.useState(首屏);
  return h(React.Fragment,null,h('ul',{className:'bp-market-grid'},作品.slice(0,数量).map(画卡)),
    作品.length>数量 && h('button',{type:'button',className:'bp-market-more',onClick:()=>设数量(n=>n+48)},译('显示更多')));
}

// 来源和衍生是确定的创作关系，不能被推荐排序淹没。
function 画廊关系(React,h, 当前, 目录, 画卡, 打开) {
  const {祖先,衍生} = 创作关系(当前,目录);
  const 已列 = new Set(祖先.map(x=>x.id)), 后代 = new Set(衍生.map(x=>x.id));
  const 相关 = 推荐相关作品(当前,目录,目录.length);
  const 推荐 = 相关.filter(x=>!已列.has(x.id) && !后代.has(x.id)).slice(0,4);
  const 成果 = 相关.filter(x=>后代.has(x.id));
  return {
    来源:祖先.length ? 市场详情行(h,译('创作来源'),null,h('div',{className:'bp-sheet-links'},
      祖先.map((x,i)=>h('button',{type:'button',key:x.id,onClick:()=>打开(x)}, x.name,
        h('small',null,'v'+((i ? 祖先[i-1] : 当前).source?.version || x.version)),h('span',{'aria-hidden':true},'↗'))))) : null,
    衍生:成果.length ? 市场详情行(h,译('衍生作品'),成果.length,
      h(画廊网格,{key:当前.id,React,h,作品:成果,画卡,首屏:4}),'bp-sheet-related') : null,
    推荐:推荐.map(画卡),
  };
}

function 定位市场章节(按钮, 类名) {
  const 区 = 按钮.closest('.bp-sheet').querySelector('.' + 类名);
  if (!区) return;
  区.focus({ preventScroll:true });
  区.scrollIntoView({ block:'nearest' });
}

function 详情图库(h, { 图库, 结构, 缩略, 图名, 职责 }, 独立结构) {
  const { 图片, 选中, 切换, 损坏 } = 图库;
  const 页 = 图片.map(({ src, index, 图注 }) => ({ src, index, 名:图注 || 译('展示图 {n}', { n:index+1 }) }));
  if (缩略 || !页.length) 页.push({ index:-1, 名:图名 });
  const 当前 = 页.find(x => x.index === 选中 && (!独立结构 || x.src)) || 页[0];
  return h('div', { className:'bp-sheet-gallery' },
    h('div', { className:'bp-sheet-frame' },
      h('div', { className:'bp-sheet-stage' }, 当前.src
        ? h('img', { src:当前.src, alt:当前.名, key:当前.index, onError:() => 损坏(当前.index) })
        : 结构)),
    页.length > 1 && h('div', { className:'bp-sheet-rail', role:'group', 'aria-label':译('切换预览') },
      页.map(项 => {
        const 跳图 = !项.src && 独立结构;
        return h('button', { key:项.index, type:'button', title:项.名, 'aria-label':项.名,
          'aria-pressed':跳图 ? undefined : 当前 === 项,
          onClick:e => 跳图 ? 定位市场章节(e.currentTarget, 'bpc-sheet-tree') : 切换(项.index) },
          项.src ? h('img', { src:项.src, alt:'', onError:() => 损坏(项.index) })
            : h('span', { className:'bp-market-drawing', 'aria-hidden':true }, 缩略));
      })),
    !当前.src && 职责);
}

function 作品介绍(h, { 条目, 图库, 类型, 成果 }, 首屏, 短情境) {
  const 节点 = 类型 === 'node', 受限 = 条目.access === 'restricted';
  const 去重 = new Set([首屏, 短情境, 条目.name].filter(Boolean).map(x => x.trim()));
  const 取文 = 文 => {
    if (typeof 文 !== "string" || !文.trim() || 去重.has(文.trim())) return '';
    去重.add(文.trim());
    return 文;
  };
  const 介绍 = 取文(图库.介绍), 预览 = 取文(条目.preview), 简介 = 取文(条目.summary);
  const 职责 = !受限 && 节点 && 取文(条目.role), 情境 = 取文(条目.scenario), 产出 = 取文(成果);
  const 图文 = 图库.图片.filter(x => x.图注);
  if (!介绍 && !预览 && !简介 && !职责 && !情境 && !产出 && !图文.length) return null;
  const 标题 = 受限 ? 译('公开预览') : 节点 ? 译('节点说明') : 译('关于这张图纸');
  return 市场详情行(h, 标题, null, h('div', { className:'bp-sheet-article' },
    h('div', { className:'bp-sheet-copy' },
      [简介, 介绍, 预览].map((文, i) => 文 && h('p', { key:i }, 文)),
      职责 && h('section', null, h('b', null, 译('岗位职责')), h('p', null, 职责))),
    (情境 || 产出) && h('div', { className:'bp-sheet-notes' },
      情境 && h('section', null, h('b', null, 译('适用情境')), h('p', null, 情境)),
      产出 && h('section', null, h('b', null, 节点 ? 译('交付') : 译('预期产出')), h('p', null, 产出))),
    图文.map(({ src, index, 图注 }) => h('figure', { key:index },
      h('img', { src, alt:图注, loading:'lazy', onError:() => 图库.损坏(index) }), h('figcaption', null, 图注)))));
}

function 作品点赞(h, 条目, 互动, 点赞) {
  if (!Number.isSafeInteger(互动?.likes) || 互动.likes < 0) return null;
  const {likes,liked,mine,忙} = 互动;
  const 数 = 译('{n} 赞',{n:likes});
  if (mine !== false) return likes > 0 ? h('span',null,数) : null;
  const 操作 = liked ? 译('取消点赞「{name}」',{name:条目.name}) : 译('点赞「{name}」',{name:条目.name});
  return h('button',{type:'button',className:'bp-sheet-like',disabled:忙,'aria-pressed':liked,
    title:操作,'aria-label':操作+' · '+数,onClick:()=>点赞(条目.id)},
    作品图标(h,'M10 17.5 3 10.6C-1.5 5.7 5.2-.3 10 5 14.8-.3 21.5 5.7 17 10.6Z'),likes || 译('赞'));
}

function 作品引用(h, 标题, 条目们) {
  if (!Array.isArray(条目们)) return null;
  const 公开 = 条目们.filter(项=>项?.id && 项.name && ['node','blueprint'].includes(项.kind));
  if (!公开.length) return null;
  return 市场详情行(h,标题,公开.length,h('div',{className:'bp-sheet-links'},
    公开.map(({kind,id,name,version})=>h('button',{key:kind+':'+id,type:'button',
      onClick:()=>window.dispatchEvent(new CustomEvent('blueprint-open-left-tab',{detail:{
        tab:kind==='node'?'node-store':'商店',作品:id,浏览:true
      }}))},name,version && h('small',null,'v'+version),h('span',{'aria-hidden':true},'↗')))));
}

function 市场作品详情(h, 参数) {
  const { 条目, 返回, 类型, 作者补充, 规格, 标签, 操作, 反馈, 内容, 收藏, 图库, 成果, 推荐, 摘要要求, 评价 } = 参数;
  const { id, version, installedVersion, installedName, access, rating } = 条目;
  const 互动 = 收藏.作品?.get(id);
  const reviews = Array.isArray(条目.reviews) ? 条目.reviews : [];
  const 次数 = 商店获取次数(条目), 日期 = 上架日期(条目);
  const 评价数 = 评价 ? 评价.数量 : 条目.reviewCount ?? reviews.length;
  const 评分 = Number.isFinite(rating) && rating > 0 && rating <= 5 ? rating.toFixed(1) : null;
  const 状态 = [条目.store ? (条目.ready && installedVersion!==version ? 译('本机版本')+' v'+installedVersion : '') : installedVersion ? 译('已安装 v{version}', { version:installedVersion }) : installedName ? 译('已安装') : '',
    access === 'restricted' ? installedName ? 译('公开预览') : 译('需要授权') : ''].filter(Boolean).join(' · ');
  const 首屏 = 成果 && 成果.length <= 140 ? 成果 : 条目.summary || 成果;
  const 短情境 = 条目.scenario?.length <= 85 && ![首屏, 条目.preview, 条目.summary].includes(条目.scenario) ? 条目.scenario : '';
  const 要求 = 规格.filter(([,值]) => 值);
  const 单独展示 = 类型 === 'blueprint' && 图库.图片.length > 0 && !!参数.缩略;
  return h('article', { className:'bp-sheet', key:id },
    h('div', { className:'bp-sheet-top' }, 返回),
    h('div', { className:'bp-sheet-hero' },
      详情图库(h, 参数, 单独展示),
      h('div', { className:'bp-sheet-info' },
        h(类型 === 'node' ? 'h2' : 'h1', null, 条目.name),
        h('div', { className:'bp-sheet-meta' },
          h('span',null,市场作者链接(h,条目,互动,true),
            [作者补充,次数].filter(Boolean).map((字,i)=>h('span',{key:i},条目.author || i ? ' · ' : '',字))),
          作品点赞(h,条目,互动,收藏.点赞),
          (评价?.锚点 || 评分 || 评价数) ? h('button', { type:'button', onClick:e => 定位市场章节(e.currentTarget, 'bp-sheet-reviews') },
            评价?.锚点 || [评分 && h('b', {key:'score'}, '★ ', 评分), 评价数 ? 译('{n} 条评价', { n:评价数 }) : 译('用户评价')]) : null),
        互动?.错误 && h('small',{role:'alert'},互动.错误),
        首屏 && h('div', { className:'bp-sheet-pitch' },
          首屏 === 成果 && h('small', null, 类型 === 'node' ? 译('交付') : 译('预期产出')),
          h('p', { className:'bp-sheet-summary' }, 首屏)),
        短情境 && h('p', { className:'bp-sheet-fit' }, 短情境),
        标签,
        h('div', { className:'bp-sheet-ready' },
          要求.length > 0 && h('button', { type:'button', className:'bp-sheet-jump', title:译('运行要求'), onClick:e => 定位市场章节(e.currentTarget, 'bp-sheet-requirements') },
            h('span', null, 摘要要求 || 译('运行要求')), h('span', { 'aria-hidden':true }, '↓')),
          状态 && h('div', { className:'bp-sheet-status' }, 状态)),
        h('div', { className:'bp-sheet-actions' }, 作品星标(h, 商店收藏按钮属性(条目, 收藏)), 操作),
        反馈)),
    h('div', { className:'bp-sheet-rows' },
      作品介绍(h, 参数, 首屏, 短情境),
      参数.来源,
      参数.衍生,
      单独展示 ? 市场详情行(h, 参数.图名, 作者补充,
        h('div', { className:'bp-sheet-diagram' }, 参数.结构, 参数.职责), 'bpc-sheet-tree') : null,
      作品引用(h,译('采用的节点'),互动?.sources),
      作品引用(h,译('公开引用'),互动?.adoptedBy),
      要求.length > 0 && 市场详情行(h, 译('运行要求'), null,
        h('dl', { className:'bp-sheet-spec' }, 要求.flatMap(([名, 值]) =>
          [h('dt', { key:名 }, 名), h('dd', { key:'value-' + 名 }, 值)])), 'bp-sheet-requirements'),
      内容,
      (评价 || reviews.length > 0) && 市场详情行(h, 译('用户评价'), 评价数 || null,
        评价 ? 评价.内容 : reviews.map((评, i) => h('section', { key:i },
          h('b', null, 评.author, 评.rating ? '   ★ ' + 评.rating : ''), h('p', null, 评.text))), 'bp-sheet-reviews'),
      version && 市场详情行(h, 译('更新记录'), null,
        h('div', null, h('span', { className:'bp-sheet-version', title:译('当前版本') }, 'v', version),
          日期 && h('time', { dateTime:日期 }, 日期),
          id && h('code',null,id),
          条目.releaseHistory?.map(x=>x.version===version ? x.notes && h('p',{key:x.version},x.notes)
            : h('p',{key:x.version},'v'+x.version+' · '+(x.date || ''),x.notes && '  '+x.notes)),
          installedVersion && installedVersion !== version && h('p', null, 条目.store ? 译('本机版本')+' v'+installedVersion : 译('已安装 v{version}', { version:installedVersion }))), 'bp-sheet-history'),
      推荐?.length > 0 && 市场详情行(h, 译('你可能也喜欢'), null,
        h('ul', { className:'bp-market-grid' }, 推荐), 'bp-sheet-related')));
}


// 预览页和内置目录不访问作者身份。只有打开联网市场的具体作品，才加载这件作品的评价。
function use市场评价(React, h, kind, 条目, 来源, 安装钮, 请求 = fetch, 互动) {
  const [概览, 设概览] = React.useState(null);
  if (!条目) return null;
  if (来源 !== 'remote') return { 内容:译('连接 Printhub 后可查看和发表评价。') };
  const { id, version, installedVersion } = 条目;
  const key = JSON.stringify([kind,id,version,installedVersion]);
  const 统计 = 概览?.key === key && 概览.统计;
  const 数量 = 统计?.total;
  const 锚点 = 数量 ? 译('{n} 条评价',{n:数量}) : 译('用户评价');
  const 调用 = async (内容, signal) => {
    const response = await 请求('/studio/api/store/reviews', { method:'POST', credentials:'same-origin', cache:'no-store',
      headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ kind, id, ...内容 }), signal });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.ok || !data.value) throw Object.assign(new Error(data?.message || 译('评价服务暂不可用')), {status:response.status});
    return data.value;
  };
  const 跳转 = 互动?.kind === kind && 互动.id === id ? 互动 : null;
  return { 数量, 锚点, 内容:h(作品评价区, { key, React, h, 调用, 安装钮, 跳转, 名称:条目.name, 汇总:统计 => 设概览({key,统计}) }) };
}

function 评价点赞图标(h) {
  return h('svg', { viewBox:'0 0 20 20', width:14, height:14, fill:'none', stroke:'currentColor',
    strokeWidth:1.55, strokeLinecap:'round', strokeLinejoin:'round', 'aria-hidden':true },
    h('path', { d:'M2 8h3v9H2z M5 8c2-1 4-3.5 4.3-6 2.4 0 3.2 1.3 2 5H16c1.4 0 2.2 1.2 1.9 2.5l-1.5 6A2 2 0 0 1 14.5 17H5' }));
}

const 评价初选 = { sort:'likes', filter:'all', period:'all', page:1 };

function 评价翻页(h, 数据, 翻, 忙) {
  const { page, pages } = 数据;
  return pages > 1 && h('div',{className:'bp-rv-pager'},
    h('button',{type:'button', disabled:忙 || page <= 1, onClick:() => 翻(page-1)},'← ',译('上一页')),
    h('span',null,page,' / ',pages),
    h('button',{type:'button', disabled:忙 || page >= pages, onClick:() => 翻(page+1)},译('下一页'),' →'));
}

function 评价时间(h, 项) {
  const 日期 = new Date(项.updatedAt);
  return h('time',{dateTime:日期.toISOString(), title:日期.toLocaleString(地区())},
    项.updatedAt > 项.createdAt && 译('已编辑') + ' · ', 日期.toLocaleDateString(地区()));
}

// 只观察正文。收起回复时，父评价即使已经滚入视口也不能代替回复发出已读回执。
function 评价进入视口(正文, 看过) {
  if (typeof IntersectionObserver !== 'function') return;
  const 文档 = 正文.ownerDocument;
  let 已离开 = false;
  const 观察 = new IntersectionObserver(记录 => {
    const 末次 = 记录.at(-1);
    if (已离开 || 文档.hidden || !正文.isConnected || !末次?.isIntersecting || 末次.intersectionRatio < .2) return;
    if (正文.checkVisibility?.({visibilityProperty:true,opacityProperty:true}) === false) return;
    断开();
    看过();
  },{threshold:.2});
  const 同步 = () => {
    观察.disconnect();
    if (!文档.hidden) 观察.observe(正文);
  };
  const 断开 = () => {
    已离开 = true;
    文档.removeEventListener('visibilitychange',同步);
    观察.disconnect();
  };
  文档.addEventListener('visibilitychange',同步);
  同步();
  return 断开;
}

// 评价与回复各自分页。切换筛选或作品会中断旧的读取，写入成功后重新计算本页和总览。
function 作品评价区({ React, h, 调用, 名称, 汇总, 安装钮, 跳转 }) {
  const [条件, 设条件] = React.useState(评价初选), [数据, 设数据] = React.useState(null);
  const [弹窗, 打开] = React.useState(null), [忙, 设忙] = React.useState(false);
  const [错, 设错] = React.useState(''), [消息, 设消息] = React.useState('');
  const [楼, 展开] = React.useState(null), [回复, 设回复] = React.useState(null), [回复错, 设回复错] = React.useState('');
  const [刷新, 更新] = React.useState(0), [展开文, 设展开文] = React.useState(new Set());
  const 写入中 = React.useRef(false), 顶 = React.useRef(null), 定位 = React.useRef(false);
  const 待跳 = React.useRef(跳转), 目标正文 = React.useRef(null), 已读 = React.useRef(null);
  // 菜单点击只读到当时那一批，后续到达的新消息留在菜单中。
  const 互动 = 跳转 || 数据?.activity;
  const 目标 = 互动?.replyId || 互动?.reviewId;
  const 定位失效 = () => {
    待跳.current = null;
    globalThis.__blueprintInteractions?.refresh();
  };
  const 读取失败 = (错误,提示) => {
    if (待跳.current && (错误.status === 403 || 错误.status === 404)) 定位失效();
    提示(错误.message || 译('评价服务暂不可用'));
  };

  React.useEffect(() => {
    const 控制 = new AbortController();
    设错(''); 设忙(true);
    const 指向 = 待跳.current;
    调用({action:'list',...条件,focusReviewId:指向?.reviewId},控制.signal).then(结果 => {
      if (控制.signal.aborted) return;
      if (!结果.summary || !Array.isArray(结果.items)) throw new Error(译('评价服务暂不可用'));
      设数据(结果); 汇总(结果.summary);
      if (指向) {
        const 项 = 结果.items.find(评 => 评.id === 指向.reviewId && !评.hidden);
        if (!项 || (指向.replyId && !项.replyCount)) 定位失效();
        else if (指向.replyId) 展开({reviewId:项.id,focusReplyId:指向.replyId});
      }
      if (定位.current) {
        顶.current?.focus({preventScroll:true});
        顶.current?.scrollIntoView({block:'start'});
        定位.current = false;
      }
    }).catch(e => { if (!控制.signal.aborted) 读取失败(e,设错); })
      .finally(() => { if (!控制.signal.aborted) 设忙(false); });
    return () => 控制.abort();
  }, [条件,刷新]);

  React.useEffect(() => {
    if (!楼) return;
    const 控制 = new AbortController();
    设回复错(''); 设回复(null);
    调用({action:'replies',...楼},控制.signal).then(结果 => {
      if (控制.signal.aborted) return;
      if (待跳.current?.replyId && !结果.items.some(项 => 项.id === 待跳.current.replyId && !项.hidden)) 定位失效();
      设回复({...结果,来源:楼});
    }).catch(e => { if (!控制.signal.aborted) 读取失败(e,设回复错); });
    return () => 控制.abort();
  }, [楼]);

  React.useEffect(() => {
    const 节 = 目标正文.current;
    if (!互动 || !节 || 忙 || 错 || 弹窗 || 已读.current === 互动.through) return;
    if (互动.replyId && (回复错 || 回复?.来源 !== 楼 || 楼?.reviewId !== 互动.reviewId)) return;
    if (待跳.current) {
      节.focus({preventScroll:true});
      节.scrollIntoView({block:'center',inline:'nearest'});
      待跳.current = null;
    }
    return 评价进入视口(节,() => {
      已读.current = 互动.through;
      globalThis.__blueprintInteractions?.read(互动);
    });
  },[互动,数据,楼,回复,忙,错,回复错,弹窗]);

  const 筛选 = 变更 => {
    待跳.current = null;
    设条件({...条件,page:1,...变更}); 设消息(''); 展开(null); 设展开文(new Set());
    定位.current = !!变更.page;
  };
  const 写入 = async (请求, 成功) => {
    if (写入中.current) return;
    写入中.current = true;
    设忙(true); 设错(''); 设消息('');
    try {
      const 结果 = await 调用(请求);
      打开(null); 设消息(成功);
      if (请求.action === 'save') {
        设条件({...评价初选,sort:'newest'}); 展开(null);
      } else if (请求.action === 'delete') 展开(null);
      else if (请求.action === 'reply' && !请求.replyId) {
        展开({reviewId:请求.reviewId,page:结果.page || 1});
      } else if (楼?.reviewId === 请求.reviewId && 请求.action !== 'vote') {
        展开({reviewId:楼.reviewId, page:结果.page || 回复?.page || 楼.page || 1});
      }
      if (请求.action !== 'save' && 数据.page !== 条件.page) 设条件({...条件, page:数据.page});
      更新(n => n+1);
    } catch(e) {
      设忙(false);
      if (弹窗) throw e;
      设错(e.message || 译('评价服务暂不可用'));
    } finally { 写入中.current = false; }
  };
  const 按钮 = (字, 点击, 属性) => h('button',{ type:'button',disabled:忙,onClick:点击,...属性 },字);
  const 错误 = 错 && h('div',{role:'alert',className:'bp-rv-line'},错,按钮(译('重试'),() => 更新(n => n+1)));
  if (!数据) return h('div',{className:'bp-reviews'},错误 || h('span',{role:'status'},译('正在读取评价…')));

  const { items, operator, isAuthor, mine, installedVersion, summary } = 数据;
  const { total } = summary;
  const 可评价 = !isAuthor && !!installedVersion;
  const 去使用 = () => {
    安装钮.current?.focus({preventScroll:true});
    安装钮.current?.scrollIntoView({block:'center'});
  };
  const 筛选中 = 条件.filter !== 'all' || 条件.period !== 'all';
  const 运营 = operator && (数据.reportedCount > 0 || 条件.filter === 'reported');
  const 选择 = (名称, 属性, 选项) => h('select',{ 'aria-label':名称, value:条件[属性], disabled:忙,
    onChange:e => 筛选({[属性]:e.target.value}) },选项.map(([值,名]) => h('option',{ key:值,value:值 },名)));
  const 筛选栏 = (total > 0 || 运营 || 筛选中) && h('div',{className:'bp-rv-controls'},
    选择(译('评价排序'),'sort',[['likes',译('点赞最多')],['newest',译('最新评价')]]),
    选择(译('评价范围'),'period',[['all',译('全部版本')],['current',译('当前版本')],['recent',译('近 30 天')]]),
    筛选中 && 按钮(译('清除筛选'),() => 筛选({ filter:'all',period:'all' })),
    运营 && 条件.filter !== 'reported' && 按钮(译('举报与隐藏（{n}）',{n:数据.reportedCount}),() => 筛选({filter:'reported',period:'all'}),{className:'bp-rv-end'}));
  const 总览 = h('div',{className:'bp-rv-summary'},
    筛选栏 || 可评价 && !mine && h('span',null,译('成为第一个分享使用体验的人。')),
    mine ? h('div',{className:'bp-rv-line'},
      mine.hidden ? h('span',null,译('你的评价已隐藏')) :
        按钮(译('修改我的评价'),() => 打开({action:'save',评:mine}),{className:'bp-rv-outline'}),
      按钮(译('删除'),() => 打开({action:'delete',评:mine})))
      : 可评价 ? 按钮(译('写评价'),() => 打开({action:'save'}),{className:'bp-rv-primary'})
      : isAuthor ? h('span',null,total ? 译('你是作品作者，可以回复评价。') : 译('还没有人评价你的作品。收到评价后，你可以在这里回复。'))
      : h('div',{className:'bp-rv-line'},total ? 译('使用后即可写评价。') : 译('使用后，写下第一条评价。'),
          按钮(译('去使用'),去使用,{className:'bp-rv-outline'})));

  const 操作 = (评, 回) => {
    const 项 = 回 || 评;
    const 询问 = (action,decision) => () => 打开({ action,评,回,decision });
    return h('div',{className:'bp-rv-line bp-rv-end'},
      回?.mine && !回.hidden && !评.hidden && 按钮(译('编辑'),询问('reply')),
      回?.mine && 按钮(译('删除'),询问('deleteReply')),
      !项.mine && !项.hidden && !operator && (项.reported ? h('span',null,译('已举报')) : 按钮(译('举报'),询问('report'))),
      operator && 项.reportCount > 0 && h('span',null,译('{n} 次举报',{n:项.reportCount})),
      operator && 项.reportCount > 0 && 按钮(译('忽略举报'),询问('moderate','dismiss')),
      operator && (项.hidden ? 按钮(译('恢复显示'),询问('moderate','restore')) : 按钮(译('隐藏'),询问('moderate','hide'))));
  };
  const 正文 = 项 => {
    const 行 = 项.text.split('\n');
    const 截断 = 项.text.length > 340 || 行.length > 8;
    const 展 = 展开文.has(项.id);
    const 命中 = 项.id === 目标 && !项.hidden;
    return h('div',{className:'bp-rv-text',ref:命中 ? 目标正文 : null,tabIndex:命中 && 跳转 ? -1 : undefined},
      h('p',{dir:'auto'},截断 && !展 ? Array.from(行.slice(0,8).join('\n')).slice(0,340).join('').trimEnd()+'…' : 项.text),
      截断 && 按钮(展 ? 译('收起') : 译('展开全文'),() => 设展开文(原 => {
        const 新 = new Set(原); if (展) 新.delete(项.id); else 新.add(项.id); return 新;
      }),{'aria-expanded':展}));
  };
  const 署名 = 项 => h('div',{className:'bp-rv-by'},
    h('bdi',null,项.author), 项.isAuthor && h('span',{className:'bp-rv-author'},译('作品作者')),
    项.mine && h('span',null,译('我')), 项.hidden && h('span',null,译('已隐藏')),
    项.version && h('span',null,'v',项.version), 评价时间(h,项));
  const 回帖 = 评 => h('div',{className:'bp-rv-replies'},
    回复错 ? h('div',{className:'bp-rv-line',role:'alert'},回复错,按钮(译('重试'),() => 展开({...楼})))
      : !回复 ? h('span',{role:'status'},译('正在读取回复…'))
      : [回复.items.map(回 => h('section',{key:回.id,className:'bp-rv-reply'},
          h('div',{className:'bp-rv-line'},署名(回),操作(评,回)),正文(回))),
        h('div',{key:'page'},评价翻页(h,回复,page => 展开({reviewId:评.id,page}),忙))]);
  const 一条 = 评 => {
    const 展 = 楼?.reviewId === 评.id;
    const 已赞 = 评.vote === 1;
    const 赞数 = 译('{n} 赞',{n:评.helpful});
    const 赞操作 = 已赞 ? 译('取消点赞') : 译('点赞');
    return h('article',{key:评.id,className:'bp-rv-item'},
      署名(评),
      正文(评),
      h('div',{className:'bp-rv-actions'},
        !评.mine && !评.hidden ? h('button',{type:'button',disabled:忙,className:'bp-rv-like',
          'aria-pressed':已赞,'aria-label':赞操作+' · '+赞数,title:赞操作,
          onClick:() => 写入({action:'vote',reviewId:评.id,vote:已赞 ? 0 : 1},'')},
          评价点赞图标(h),评.helpful || 译('赞'))
          : 评.helpful > 0 && h('span',null,赞数),
        评.replyCount > 0 && 按钮(展 ? 译('收起回复') : 译('{n} 条回复',{n:评.replyCount}),
          () => { 设回复(null); 展开(展 ? null : {reviewId:评.id,page:1}); },{'aria-expanded':展}),
        !评.hidden && 按钮(译('回复'),() => 打开({action:'reply',评})), 操作(评)),
      展 && 评.replyCount > 0 && 回帖(评));
  };
  return h('div',{className:'bp-reviews',ref:顶,tabIndex:-1,'aria-busy':忙},
    总览, mine?.hidden && !items.some(x => x.mine) && 正文(mine),
    错误, 消息 && h('span',{role:'status'},消息),
    items.map(一条), !items.length && 筛选中 && !忙 && h('p',null,译('没有符合条件的评价。')),
    评价翻页(h,数据,page => 筛选({page}),忙),
    弹窗 && h(评价操作窗,{React,h,弹窗,名称,数据,写入,忙,关闭:() => 打开(null)}));
}

function 评价操作窗({ React,h,弹窗,名称,数据,写入,忙,关闭 }) {
  const {action,评,回,decision} = 弹窗;
  const 表单 = action === 'save' || action === 'reply';
  const 旧 = action === 'reply' ? 回 : 评;
  const 目标 = 回 || 评;
  const [文字,设文字] = React.useState(旧?.text || '');
  const [署名,设署名] = React.useState((旧?.author || 数据.defaultAuthor || '').slice(0,60));
  const [错,设错] = React.useState('');
  const 框 = React.useRef(null);
  React.useEffect(() => {
    const el = 框.current;
    el.showModal();
    return () => el.close();
  },[]);
  const 操作 = {
    save:[评 ? 译('修改我的评价') : 译('写评价'),评 ? 译('保存修改') : 译('发表评价'),译('评价已发布')],
    reply:[回 ? 译('修改回复') : 译('回复「{name}」',{name:评?.author}),回 ? 译('保存修改') : 译('发表回复'),译('回复已发布')],
    delete:[译('删除这条评价？'),译('删除'),译('评价已删除'),译('相关回复和点赞也会被删除，无法撤销。')],
    deleteReply:[译('删除这条回复？'),译('删除'),译('回复已删除'),译('删除后无法恢复。')],
    report:[译('举报这条内容？'),译('提交举报'),译('举报已提交'),译('举报会交给 Printhub 管理员处理。')],
    hide:[译('隐藏这条内容？'),译('隐藏'),译('内容已隐藏'),译('隐藏后仅本人和管理员可见。')],
    restore:[译('恢复公开显示？'),译('恢复显示'),译('已恢复显示')],
    dismiss:[译('忽略这条内容的举报？'),译('忽略举报'),译('举报已处理')]
  };
  const [标题,确定,完成,提醒] = 操作[decision || action];
  const 上限 = action === 'save' ? 2000 : 1000;
  const 禁用 = 忙 || (表单 && !文字.trim());
  const 提交 = async e => {
    e.preventDefault();
    if (禁用) return;
    设错('');
    try {
      const 参数 = { action,reviewId:评?.id,replyId:回?.id,decision };
      if (表单) {
        Object.assign(参数,{text:文字.trim(),author:署名.trim(),updatedAt:旧?.updatedAt});
      } else if (action === 'delete' || action === 'deleteReply') 参数.updatedAt = 目标.updatedAt;
      await 写入(参数,完成);
    } catch(e) { 设错(e.message || 译('操作失败')); }
  };
  return h('dialog',{ref:框,className:'bp-rv-dialog','aria-label':标题,'data-shortcut-modal':'',
    onKeyDown:e => e.stopPropagation(),onCancel:e => { e.preventDefault(); if (!忙) 关闭(); }},
    h('form',{onSubmit:提交},
      h('header',null,h('strong',null,标题),h('span',null,名称,
        action === 'save' && ' · v' + (数据.installedVersion || 评?.version))),
      表单 ? h('div',{className:'bp-rv-form'},
        h('textarea',{rows:action === 'save'?6:4,maxLength:上限,required:true,value:文字,disabled:忙,
          'aria-label':action === 'save'?译('评价内容'):译('回复内容'),
          placeholder:action === 'save'?译('用它做了什么？哪些地方好用，哪些还需要改进？'):译('写下你的回复…'),
          onChange:e => 设文字(e.target.value)}),
        h('div',{className:'bp-rv-line'},
          h('label',null,译('公开署名'),h('input',{type:'text',value:署名,disabled:忙,maxLength:60,
            placeholder:译('留空使用 BP 短号'),onChange:e => 设署名(e.target.value)})),
          h('span',{className:'bp-rv-end'},文字.length,' / ',上限)))
        : h('div',{className:'bp-rv-form'},提醒 && h('span',null,提醒),h('blockquote',{dir:'auto'},目标.text)),
      错 && h('p',{role:'alert'},错),
      h('footer',null,
        h('button',{type:'button',disabled:忙,onClick:关闭},译('取消')),
        h('button',{type:'submit',className:'bp-rv-primary',disabled:禁用},忙 ? 译('处理中…') : 确定))));
}

// 两个编辑器只负责刷写自己的草稿。历史与发布面板由常驻的布局层承载。
function 版本操作栏({ React, kind, name, dirty, disabled, changed, ensureSaved, onRestored, revision }) {
  const [状态, set状态] = React.useState(null);
  const [忙, set忙] = React.useState(false);
  const [错误, set错误] = React.useState('');
  const [轮, set轮] = React.useState(0);
  React.useEffect(() => {
    let 有效 = true;
    版本请求(kind,name,'badge').then(data => { if (有效) set状态(data); }).catch(() => {});
    return () => { 有效 = false; };
  }, [kind,name,轮,revision]);
  const 打开 = async 历史 => {
    if (忙 || disabled) return;
    set忙(true); set错误('');
    try {
      if (ensureSaved) await ensureSaved();
      else if (dirty?.()) throw new Error(译('请先保存修改'));
      window.dispatchEvent(new CustomEvent(历史 ? 'blueprint-asset-history' : 'blueprint-asset-release',{
        detail:{kind,name,onRestored,changed:data => { set轮(n => n+1); return changed?.(data); }}
      }));
    } catch (e) { set错误(e.message); }
    finally { set忙(false); }
  };
  const 标题 = 状态?.pending || 状态?.needsSync ? 译('管理发布') : 状态?.live
    ? 状态.modified ? 译('发布更新') : 译('管理发布') : 译('发布');
  return h('div',{className:'bp-rev'},
    错误 && h('span',{role:'alert'},错误),
    h('button',{type:'button',title:译('历史版本'),'aria-label':译('历史版本'),disabled:忙 || disabled,onClick:()=>打开(true)},
      h('svg',{width:16,height:16,viewBox:'0 0 20 20',fill:'none',stroke:'currentColor',strokeWidth:1.5,'aria-hidden':true},
        h('path',{d:'M3 3v5h5M3 8a7.3 7.3 0 1 1 .6 5M10 5.6V10l3 2'}))),
    !状态?.protected && h('button',{type:'button',className:'bp-rev-select',disabled:忙 || disabled,onClick:()=>打开(false)},标题));
}
    // 内容来自 Studio 商店接口；获取完成后，同一份本机自定义节点库供所有蓝图使用。
    function 节点商店筛选(rows, 情境, 搜索) {
      const 搜词 = 搜索.trim().toLocaleLowerCase();
      return rows.filter(row => (情境 === "all" || row.categories.some(名 => 节点商店情境Of(名)?.id === 情境)) && (!搜词 ||
        [row.name, row.summary, row.preview, row.scenario, 商店作者(row), ...row.categories, ...row.categories.map(节点商店情境字),
          ...(row.access === "restricted" ? [] : [row.role, row.deliverable, 大师Agent名(row.agent), ...(row.skills || []), ...(row.software || [])])]
          .some(字 => 字?.toLocaleLowerCase().includes(搜词))));
    }
    const 节点商店模型字 = (模型, Agent) => (typeof 模型 === "string" ? 模型 : [模型?.provider, 模型?.model, 模型?.reasoningEffort || 模型?.effort].filter(Boolean).join(" · "))
      || (Agent && Agent !== "dsh" ? 译("沿用 Agent 的模型设置") : 译("沿用图纸的模型设置"));
    async function 节点商店请求(options = {}) {
      const response = await fetch("/studio/api/store", { cache: "no-store", credentials: "same-origin", ...options });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) throw new Error(data?.message || 译("操作失败"));
      return data.value;
    }
    const 节点商店提交 = 要 => 节点商店请求({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(要) });

    function 节点商店页({ active, setTab, 内嵌 = false, 初始节点 = null, 互动, 公共目录, 公共来源, 公共收藏, 返回画廊, 获取完成, 返回标题='Printhub' }) {
      use界面语言(React);
      const [本地目录, set目录] = React.useState(null);
      const [本地来源, set来源] = React.useState(null);
      const 目录=公共目录 || 本地目录, 来源=公共来源 || 本地来源;
      const [错, set错] = React.useState("");
      const [读取中, set读取中] = React.useState(false);
      const [刷新, set刷新] = React.useState(0);
      const [情境, set情境] = React.useState("all");
      const [搜索, set搜索] = React.useState("");
      const [排序, set排序] = React.useState("recommended"), [只看收藏, set只看收藏] = React.useState(false);
      const [所选, set所选] = React.useState(初始节点);
      const 入口互动 = React.useRef(互动);
      const [获取中, set获取中] = React.useState(null);
      const [获取错, set获取错] = React.useState(null);
      const [授权条目, set授权条目] = React.useState(null);
      const [授权码, set授权码] = React.useState("");
      const 请求中的节点 = React.useRef(null);
      const 收藏写入 = React.useRef(new Map()), 目录账号 = React.useRef();
      const 授权输入 = React.useRef(null), 获取钮 = React.useRef(null);
      const 关授权 = () => { set授权条目(null); set授权码(""); };
      const 已装本版 = node => !!node?.installedName && (node.installedVersion ?? node.version) === node.version;
      const 写回收藏 = (id, favorite, viewerId) => {
        收藏写入.current.set(id, {favorite,viewerId});
        if ((viewerId ?? '') !== (目录账号.current ?? '')) return;
        set目录(旧 => 旧?.some(节点 => 节点.id === id && 节点.favorite !== favorite)
          ? 旧.map(节点 => 节点.id === id ? { ...节点, favorite } : 节点) : 旧);
      };
      const 本地收藏 = 用商店收藏(React, "node", 节点商店提交, 写回收藏,
        active && !公共收藏 && 来源 === 'remote', 目录账号.current);
      const 收藏=公共收藏 || 本地收藏;
      React.useEffect(() => {
        if (!active || 公共目录) return;
        const 请求 = new AbortController();
        const 读取前收藏 = new Map(收藏写入.current);
        set错(""); set读取中(true);
        节点商店请求({ signal: 请求.signal }).then(value => {
          if (请求.signal.aborted) return;
          if (!Array.isArray(value?.nodes)) throw new Error(译("无法加载 Printhub 节点"));
          set来源(value.source);
          目录账号.current = value.viewerId;
          // 读取期间刚写入的收藏以写入结果为准，较早的目录响应不能把星标倒退。
          set目录(value.nodes.map(节点 => {
            const 写入 = 收藏写入.current.get(节点.id);
            return 写入 && 写入 !== 读取前收藏.get(节点.id) && (写入.viewerId ?? '') === (value.viewerId ?? '')
              ? { ...节点, favorite: 写入.favorite } : 节点;
          }));
          set所选(id => value.nodes.some(row => row.id === id) ? id : null);
        }).catch(error => {
          if (!请求.signal.aborted) set错(error.message);
        }).finally(() => {
          if (!请求.signal.aborted) set读取中(false);
        });
        return () => 请求.abort();
      }, [active, 刷新, !!公共目录]);
      React.useEffect(() => {
        if (!active || 公共目录) return;
        const 更新 = () => set刷新(n => n + 1);
        const 同步 = ({detail}) => {
          if (detail?.kind === 'node' && typeof detail.favorite === 'boolean') 写回收藏(detail.id,detail.favorite,detail.viewerId);
        };
        window.addEventListener("blueprint-masters-changed", 更新);
        window.addEventListener("blueprint-favorites-changed", 同步);
        return () => {
          window.removeEventListener("blueprint-masters-changed", 更新);
          window.removeEventListener("blueprint-favorites-changed", 同步);
        };
      }, [active, !!公共目录]);
      // 已打开过的页签从加节点面板再次进来时，也回到浏览列表。
      React.useEffect(() => {
        const 浏览 = () => { 入口互动.current = null; set所选(null); set获取错(null); 关授权(); };
        const 切页 = event => { if (event?.detail?.tab === "node-store" && event.detail.浏览) { 浏览(); set所选(event.detail.作品 || null); } };
        window.addEventListener("blueprint-node-store-browse", 浏览);
        window.addEventListener("blueprint-open-left-tab", 切页);
        return () => {
          window.removeEventListener("blueprint-node-store-browse", 浏览);
          window.removeEventListener("blueprint-open-left-tab", 切页);
        };
      }, []);

      const 去编辑 = 名 => { 请求大师页({编辑:名}); setTab('masters'); };
      const 去用 = 名 => window.dispatchEvent(new CustomEvent('blueprint-use-master',{detail:{名}}));
      async function 获取(row, accessCode, 动作='use') {
        if (请求中的节点.current) return;
        if (row.store && row.ready && 已装本版(row)) return 动作==='edit' ? 去编辑(row.installedName) : 去用(row.installedName);
        const 标记 = { id: row.id, version: row.version };
        请求中的节点.current = 标记;
        set获取中(标记); set获取错(null);
        try {
          const value = await 节点商店提交({ ...(row.store ? {action:"prepare"} : {}), kind: "node", ...标记, ...(accessCode ? { accessCode } : {}) });
          if (!value?.name) throw new Error(译("操作失败"));
          await 关联安装封面('node', row, value.name);
          const 次数 = Number.isSafeInteger(value.acquisitions) && value.acquisitions >= 0 ? { acquisitions: value.acquisitions } : {};
          const 安装 = 节点 => 节点.id === row.id && 节点.version === row.version
            ? { ...节点, ready:true, installedName: value.name, installedVersion: row.version, ...次数 } : 节点;
          if (获取完成) 获取完成(安装);
          else set目录(旧=>旧?.map(安装));
          关授权();
          window.dispatchEvent(new Event("blueprint-masters-changed"));
          if (row.store) 动作==="edit" ? 去编辑(value.name) : 去用(value.name);
        } catch (error) { set获取错({ ...标记, text: error.message }); if (accessCode) 授权输入.current?.focus(); }
        finally { 请求中的节点.current = null; set获取中(null); }
      }
      const 封面们 = use市场封面(React, 'node', 目录 || []);
      const row = 目录?.find(节点 => 节点.id === 所选);
      const 图库 = use详情图库(React, 'node', row, 封面们);
      const 评价 = use市场评价(React, h, 'node', active ? row : null, 来源, 获取钮, undefined, 入口互动.current);
      const 匹配 = (项, 节点 = row) => !!项 && !!节点 && 项.id === 节点.id && 项.version === 节点.version;
      React.useEffect(() => {
        if (!active || !row || (row.ready || !row.store) && 已装本版(row) || !匹配(授权条目)) 关授权();
      }, [active, row?.id, row?.version, row?.installedName, row?.installedVersion]);
      const 回列表 = () => { 入口互动.current = null; set所选(null); set获取错(null); 关授权(); 返回画廊?.(); };
      const 打开节点 = 节点 => {
        set所选(节点.id); set获取错(null); 关授权();
      };
      const 请求安装 = (节点,动作="use") => {
        if (请求中的节点.current || !节点.store && 已装本版(节点)) return;
        if (节点.access !== "restricted" || 节点.ready && 已装本版(节点)) { void 获取(节点,null,动作); return; }
        if (匹配(授权条目, 节点)) { 授权输入.current?.focus(); return; }
        set所选(节点.id);
        set授权条目({ 动作,id: 节点.id, version: 节点.version }); set授权码(""); set获取错(null);
      };
      const 安装文案 = 节点 => 匹配(获取中, 节点) ? 译("安装中…")
        : 已装本版(节点) ? 译("已安装") : 节点.installedName ? 译("获取新版") : 译("安装");
      const 取消授权 = () => { 获取钮.current?.focus(); 关授权(); set获取错(null); };
      const 提交授权 = event => {
        event.preventDefault();
        const code = 授权码.trim();
        if (!匹配(授权条目) || !code || 请求中的节点.current) return;
        set授权码("");
        void 获取(row, code,授权条目.动作);
      };
      const 重读 = h("button", { type: "button", disabled: 读取中, onClick: () => set刷新(n => n + 1) }, 读取中 ? 译("正在读取…") : 译("重试"));
      const 错误 = 错 && h("div", { className: "bp-node-store-error", role: "alert" }, h("p", null, 错), 重读);
      const 收藏错 = 收藏.面板?.(h) || 收藏.失败 && h("div", { className: "bp-node-store-error", role: "alert" }, h("p", null, 收藏.失败.text),
        h("button", { type: "button", onClick: 收藏.重试 }, 译("重试")));
      const 节点卡 = 节点 => 市场作品卡(h, {
        条目:节点, 封面:封面们.get(节点.id), 收藏, 打开:() => 打开节点(节点),
        禁用:!!获取中, 结构:节点封面结构(节点)
      });
      if (row) {
        const 已获取 = !!row.installedName;
        const 受限 = row.access === "restricted";
        const 显示授权 = 受限 && (!已装本版(row) || row.store && !row.ready) && 匹配(授权条目);
        const 获取错误 = 匹配(获取错) ? 获取错.text : "";
        const 阶段 = 节点商店阶段字();
        const 插槽 = row.slots || [];
        const 配置公开 = !受限 && !row.packaged;
        const 结构 = 节点封面结构(row);
        const 软件 = 配置公开 && row.software?.join(" · ");
        return h("div", { className:"bps-page bp-node-store-page bp-node-store-detail", 'data-resource-detail':内嵌 ? '' : undefined },
          h("div", { className:"bp-node-store-detail-body" }, 市场作品详情(h, {
            条目:row, 类型:'node', 作者补充:row.categories.map(节点商店情境字).join(" / "), 收藏, 图库, 评价,
            返回:h("button", { type:"button", className:"bp-node-store-back", onClick:回列表, autoFocus:true }, "← "+返回标题),
            结构, 缩略:结构, 图名:译("节点预览"), 成果:!受限 && row.deliverable,
            ...画廊关系(React,h,row,目录,节点卡,打开节点),
            标签:作品标签(h,row,返回画廊),
            摘要要求:软件 || (配置公开 && row.skills?.join(" · ")),
            规格:[
              ["Agent", (row.agent || 配置公开) && 大师Agent名(row.agent)],
              [译("AI 要求"), 配置公开 && row.model && 节点商店模型字(row.model, row.agent)],
              [译("软件要求"), 配置公开 && (软件 || 译("无需额外软件"))],
              ["Skill", 配置公开 && row.skills?.join(" · ")],
            ],
            操作:row.store ? h(React.Fragment,null,
              市场修改入口(h,row,获取中,去编辑,()=>请求安装(row,'edit'),()=>去用(row.installedName)),
              h('button',{ref:获取钮,type:'button',className:'is-primary',disabled:!!获取中,onClick:()=>请求安装(row)},
                获取中 ? 译('正在打开…') : 译('使用节点'))) : h(React.Fragment, null,
              h("button", { ref:获取钮, className:已获取 ? "" : "is-primary", type:"button", disabled:已装本版(row) || !!获取中,
                onClick:() => 请求安装(row) }, 获取错误 && !获取中 ? 译("重试") : 安装文案(row)),
              已获取 && h("button", { type:"button", className:"is-primary", onClick:() =>
                window.dispatchEvent(new CustomEvent("blueprint-use-master", { detail:{ 名:row.installedName } })) }, 译("使用"))),
            反馈:h(React.Fragment, null,
              显示授权 && h("form", { className: "bp-node-store-authorization", method: "post", autoComplete: "off", onSubmit: 提交授权 },
                h("label", null, h("span", null, 译("授权码")), h("input", { ref: 授权输入, type: "password", autoComplete: "off", autoFocus: true, value: 授权码,
                  readOnly: !!获取中, onChange: event => set授权码(event.target.value),
                  onKeyDown: event => { if (event.key === "Escape" && !获取中) { event.preventDefault(); 取消授权(); } } })),
                h("div", null,
                  h("button", { type: "button", disabled: !!获取中, onClick: 取消授权 }, 译("取消")),
                  h("button", { type: "submit", className: "bp-sk-primary", disabled: !!获取中 || !授权码.trim() }, 译("确认并获取")))),
              !row.store && 已获取 && h("div", { className:"bp-node-store-feedback", role:"status" },
                译("已添加到「我的节点」：{name}", { name:row.installedName }),
                h("button", { type:"button", onClick:() => { 请求大师页({ 编辑:row.installedName }); setTab("masters"); } }, 译("修改"))),
              获取错误 && h("p", { className:"bps-error", role:"alert" }, 获取错误), 错误, 收藏错,
              受限 && !已获取 && h("small", null, 译("输入授权码即可获取完整节点。"))),
            内容:!受限 && 插槽.length > 0 && 市场详情行(h, 译("高级插槽"), 插槽.length,
                h("div", { className:"bp-node-store-slots" }, Object.entries(阶段).flatMap(([key, label]) =>
                  插槽.filter(slot => slot.stage === key).map((slot, index) =>
                    h("section", { key:key + index, className:"bp-node-store-slot-entry" },
                      h("b", null, slot.name), h("span", null, label),
                      slot.cue && h("p", { className:"bp-node-store-cue" }, 译("触发情境"), " · ", slot.cue),
                      slot.text && h("p", null, slot.text)))))),
          })));
      }

      const 可见 = 排序商店结果(节点商店筛选(目录 || [], 情境, 搜索), 排序, 只看收藏);
      return 节点列表框({ setTab, 内嵌, 刷新: () => set刷新(n => n + 1), 读取中, 就绪: !!目录, 情境, set情境, 搜索, set搜索,
        控件: 商店筛选控件(h, 排序, set排序, 只看收藏, set只看收藏),
        提示: h(React.Fragment, null, 错误, 收藏错),
        空白: 只看收藏 ? 译("没有符合条件的收藏") : 搜索.trim() || 情境 !== "all" ? 译("没有匹配的节点") : 译("暂无节点"),
        卡片:可见.map(节点卡) });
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
        { name: "blueprint.left.tab", key: "node-store" }, 节点商店页)), "node store tab");
      ctx.effect(() => ctx.slots.inject("blueprint.left.tab", () => ctx.slots.register(
        { name: "blueprint.left.tab", key: "software" }, 软件页)), "software tab");
    }
    return { name: "@blueprint/media", inject: ["slots"], apply };
  }
});

{ const tag = document.getElementById("blueprint-media/media.css") ?? document.createElement("style"); tag.id = "blueprint-media/media.css"; tag.textContent = "@scope (.bpm) { :scope {\n  --canvas:#FFFFFF; --surface:#FFFFFF; --canvas-overlay-fill:rgba(255,255,255,.72);\n  /* 左侧白色画布、右侧淡灰工作底、浅灰页签；全局顶栏单独使用黑白。 */\n  --workspace:#F6F6F6; --frame:#F0F0F0; --section:#E9E9E9;\n  --header-fill:#000000; --header-ink:#F5F5F5; --header-muted:#B8B8B8;\n  --header-line:#777777; --header-hover:#242424;\n  --anchor-fill:#595959; --anchor-hover:#656565; --anchor-muted:#D5D5D5;\n  --hairline:#E6E6E6; --line-strong:#CFCFCF;\n  --ink:#171717; --ink-2:#626262; --ink-3:#707070;\n  --sys-fill:#171717;  --sys-border:#9B9B9B;  --sys-ink:#FFFFFF;\n  /* 根位置用浅灰节点顶栏与中性边线；品牌、身份边线和选中提示各自取值。 */\n  --sys-head:#F0F0F0; --sys-muted:#C7C7C7;\n  --brand-border:#171717; --selection-line:#171717;\n  --topbar-h:44px; --tabs-h:32px; --trace-head-h:32px;\n  /* 工作清单、图纸、对话共用状态色。纸面留白，文字与小图标取深色。 */\n  --st-run-rail:#8FDDBD;  --st-run-paper:#FFFFFF;  --st-run-line:#171717;  --st-run-ink:#0B2820;\n  --st-done-rail:#14A177; --st-done-paper:#EAF4EF; --st-done-line:#C9E0D6; --st-done-ink:#183D2D;\n  --st-wait-rail:#E9A100; --st-wait-paper:#FFF7E2; --st-wait-line:#EFC24E; --st-wait-ink:#3A2600;\n  --st-idle-rail:#B4B4B4; --st-idle-paper:#E4E4E4; --st-idle-line:#B4B4B4; --st-idle-ink:#393E3A;\n  --st-ask-rail:#F2601C;  --st-ask-paper:#FFF0E6;  --st-ask-line:#F59A66;  --st-ask-ink:#3A1400;\n  --st-stop-rail:#D64535; --st-stop-paper:#FFF0EE; --st-stop-line:#F0897C; --st-stop-ink:#110300;\n  --st-dead-rail:#3C424A; --st-dead-paper:#22252A; --st-dead-line:#363B41; --st-dead-ink:#A7AFB7;\n  /* ===== 家具自己的「坏了 / 要你看一眼」—— **无色相** =====\n     颜色是节点状态的，家具一分不占。它靠明度、线宽说话：\n     正常文字 --ink-2，坏了的 --bad-ink（墨到底）；正常边线 --hairline，坏了的\n     --bad-line（重三档）；--bad-solid 是整块反白的错误卡。\n     2026-08-28：这一组是从 `--hold-*` 手里换下来的 —— 那是四角色时代节点身份的\n     粉色，被界面借去当\"出错\"，**一个颜色两个意思**，连同 --plan-* / --go-* /\n     --rise-* / --stop-card 一起删干净了。 */\n  --bad-fill:#F5F5F5; --bad-line:#707070; --bad-ink:#171717;\n  --bad-solid:#333333; --bad-solid-ink:#FFFFFF;\n  /* 轨迹表那几种 tag：靠**明度**分，不靠色相（原来借的是三种节点身份色）。 */\n  --tag-ctx:#EDEDED; --tag-msg:#F5F5F5; --tag-tool:#E0E0E0; --tag-line:#CFCFCF;\n  --pass:#2E7D43; --pass-tint:#E3F0E6;\n  --chip:#F5F5F5;\n  --edge-live:#B8B8B8; --edge-plan:#C8C8C8; --edge-dead:#4F4F4F;\n  --edge-goal:#8A8A8A;\n  --grid-minor:rgba(23,23,23,.035); --grid-major:rgba(23,23,23,.075);\n  --font-ui:-apple-system,system-ui,\"Segoe UI\",\"PingFang SC\",\"Microsoft YaHei UI\",\"Microsoft YaHei\",sans-serif;\n  --font-mono:ui-monospace,\"SF Mono\",Menlo,\"Cascadia Mono\",Consolas,monospace;\n  /* stream.css 要的四个别名(对话流渲染器用的那几个)。\n     色令牌两边同名,只有纸、两族字面、基线律在这边叫别的名字。 */\n  --paper:var(--canvas);\n  --font-text:var(--font-ui);\n  --font-mach:var(--font-mono);\n  --base:24px;    /* 一切竖向尺寸是它的整数倍或半数 */} #api-dialog{padding:0;border:1px solid var(--line-strong,#cfcfcf);background:var(--surface,#fff);color:var(--ink,#171717);width:min(1040px,94vw);height:min(780px,90dvh);max-width:none;max-height:none;box-shadow:0 24px 80px #0002;font:13px/1.5 system-ui,-apple-system,sans-serif}\n#api-dialog::backdrop{background:rgba(23,23,23,.28)}\n#api-dialog *{box-sizing:border-box}\n#api-dialog [hidden]{display:none!important}\n#api-dialog button,#api-dialog input,#api-dialog select{font:inherit;color:inherit}\n#api-dialog button{cursor:pointer;border:1px solid var(--line-strong,#cfcfcf);background:#fff;padding:7px 12px;line-height:1.3;border-radius:3px}\n#api-dialog button:hover{background:var(--chip,#f5f5f5);border-color:#9b9b9b}\n#api-dialog button:disabled{cursor:default;opacity:.45}\n#api-dialog button:focus-visible,#api-dialog input:focus-visible,#api-dialog select:focus-visible{outline:2px solid #171717;outline-offset:2px}\n#api-dialog .api-primary{background:#171717;color:#fff;border-color:#171717}\n#api-dialog .api-primary:hover{background:#333}\n.api-shell{height:100%;display:flex;flex-direction:column}\n.api-header{padding:20px 24px;display:flex;align-items:center;gap:16px;border-bottom:1px solid var(--hairline,#e6e6e6);flex-shrink:0}\n.api-header h2{font-size:18px;font-weight:650;margin:0 0 3px;letter-spacing:-.4px}\n.api-muted{font-size:12px;color:var(--ink-2,#626262)}\n.api-header .api-heading{flex:1}\n#api-dialog .api-close{border:0;font-size:22px;padding:4px 8px;background:transparent}\n.api-workspace{display:grid;grid-template-columns:246px minmax(0,1fr);min-height:0;flex:1}\n.api-sidebar{background:var(--workspace,#f6f6f6);border-right:1px solid var(--hairline,#e6e6e6);display:flex;flex-direction:column;min-height:0}\n.api-sidebar-top{padding:18px 16px 12px}\n.api-sidebar-top label{display:block;text-transform:uppercase;font-size:10px;font-weight:650;letter-spacing:1.3px;color:#626262;margin-bottom:9px}\n#api-dialog .api-search{width:100%;border:1px solid #ddd;background:#fff;padding:8px 10px;border-radius:3px}\n.api-connections{overflow:auto;padding:0 10px 14px;flex:1}\n.api-connection-card{position:relative;margin-bottom:8px;border:1px solid #ddd;background:#fff;border-radius:3px;overflow:hidden}\n.api-connection-card[data-selected=true]{border-color:#171717;box-shadow:inset 2px 0 #171717}\n#api-dialog .api-connection{display:block;width:100%;text-align:left;padding:10px 46px 10px 11px;border:0;border-radius:0;background:transparent}\n#api-dialog .api-connection:hover{background:#f5f5f5}\n#api-dialog .api-connection-delete{position:absolute;right:9px;top:50%;transform:translateY(-50%);display:flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;line-height:1}\n.api-connection-name{display:flex;gap:8px;align-items:center;font-weight:600;font-size:13px}\n.api-connection-detail{margin-top:5px;color:#626262;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.api-dot{width:6px;height:6px;border-radius:100%;background:#171717;flex-shrink:0}\n.api-dot.hollow{background:transparent;box-shadow:inset 0 0 0 1px #999}\n.api-badge{margin-left:auto;display:inline-block;white-space:nowrap;font-size:9px;letter-spacing:.2px;font-weight:500;border:1px solid #ddd;padding:1px 5px;color:#626262}\n.api-side-note{padding:13px 16px;border-top:1px solid #e6e6e6;font-size:11px;color:#707070}\n.api-main{min-width:0;display:flex;flex-direction:column;overflow:hidden}\n.api-content{flex:1;min-height:0;overflow:auto;padding:22px 28px}\n.api-form-title{display:flex;align-items:center;gap:12px;margin-bottom:20px}\n.api-form-title h3{font-size:16px;letter-spacing:-.3px;font-weight:600;margin:0;flex:1}\n.api-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}\n.api-field{display:flex;flex-direction:column;gap:6px;margin-bottom:16px;min-width:0}\n.api-field label{font-size:12px;font-weight:550}\n.api-field input,.api-field select{width:100%;padding:9px 10px;border:1px solid #cfcfcf;border-radius:3px;background:#fff;height:37px;min-width:0}\n.api-field input:read-only{background:#f6f6f6;color:#707070}\n.api-field .api-hint{color:#707070;font-size:11px;line-height:1.5}\n.api-mono{font-family:ui-monospace,SFMono-Regular,Menlo,\"Cascadia Mono\",Consolas,monospace!important;font-size:12px!important}\n.api-key-wrap{display:flex;border:1px solid #cfcfcf;border-radius:3px;overflow:hidden}\n.api-key-wrap input{border:0}\n#api-dialog .api-key-eye{border:0;border-left:1px solid #e6e6e6;flex-shrink:0;border-radius:0;font-size:11px}\n.api-section{padding-top:20px;margin-top:3px;border-top:1px solid #e6e6e6}\n.api-section-heading{display:flex;align-items:center;gap:8px;margin-bottom:12px}\n.api-section-heading h4{font-size:12px;margin:0;font-weight:600;flex:1}\n#api-dialog .api-small{padding:5px 9px;font-size:11px}\n.api-models{display:flex;flex-direction:column;gap:8px}\n.api-model{border:1px solid #e1e1e1;padding:10px;border-radius:3px}\n.api-model-top{display:flex;align-items:center;gap:8px}\n.api-model-top input{width:100%;min-width:0;border:1px solid #ddd;padding:7px 8px;border-radius:2px;height:32px}\n#api-dialog .api-model-remove{padding:4px 8px;font-size:18px;border:0;color:#707070;background:transparent}\n.api-model details{margin-top:8px}\n.api-model summary{cursor:pointer;color:#707070;font-size:11px}\n.api-media-operations{display:flex;flex-wrap:wrap;gap:10px 16px;border:0;padding:0;margin:12px 0 4px}\n.api-media-operations legend{font-size:11px;color:#626262;margin-bottom:8px}\n.api-media-operations label{display:flex;align-items:center;gap:5px;font-size:12px;cursor:pointer}\n.api-media-operations input{accent-color:#171717}\n.api-field textarea{width:100%;padding:9px 10px;min-height:72px;resize:vertical;border:1px solid #cfcfcf;border-radius:3px;background:#fff}\n.api-model-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:10px}\n.api-model-options .api-field{margin-bottom:0}\n.api-model-options .api-field label{font-size:11px;color:#626262}\n.api-model-options input,.api-model-options select{height:32px;padding:5px 7px;font-size:11px}\n.api-advanced{margin-top:17px;font-size:12px}\n.api-advanced summary{cursor:pointer;color:#626262;margin-bottom:12px}\n.api-footer{border-top:1px solid #e6e6e6;padding:14px 24px;display:flex;align-items:center;gap:9px;flex-wrap:wrap;flex-shrink:0;background:#fff}\n.api-status{flex:1;min-width:160px;font-size:11px;color:#626262;line-height:1.5;white-space:pre-line}\n.api-status[data-error=true]{color:#171717;font-weight:550}\n.api-welcome{padding:22px 0}\n.api-welcome-mark{width:42px;height:42px;display:flex;align-items:center;justify-content:center;background:#f0f0f0;border:1px solid #e6e6e6;margin-bottom:20px}\n.api-welcome h3{font-size:22px;font-weight:600;letter-spacing:-.6px;line-height:1.4;margin:0 0 10px}\n.api-welcome p{max-width:430px;color:#626262;font-size:13px;line-height:1.8;margin:0 0 24px}\n.api-preset-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}\n#api-dialog .api-preset{padding:17px 15px;text-align:left;border-color:#e1e1e1;background:#fff}\n.api-preset small{display:block;font-size:10px;margin-top:6px;color:#707070;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.api-saved-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding-top:18px;margin-top:18px;border-top:1px solid #e6e6e6}\n.api-saved-actions select{max-width:240px;min-width:120px;padding:6px;border:1px solid #cfcfcf;border-radius:3px;background:#fff}\n.api-picker{border:1px solid #171717;background:#fafafa;padding:12px;margin:10px 0}\n.api-picker-head{display:flex;align-items:center;gap:8px;margin-bottom:10px}\n.api-picker-head strong{flex:1;font-size:12px}\n.api-picker-list{max-height:220px;overflow:auto;background:#fff;border:1px solid #e6e6e6;margin:10px 0}\n.api-picker-row{display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid #f0f0f0;cursor:pointer}\n.api-picker-row span{overflow-wrap:anywhere}\n.api-empty{padding:16px;color:#707070;font-size:12px;border:1px dashed #ddd;line-height:1.7}\n.api-notice{font-size:11px;color:#626262;background:#f6f6f6;padding:10px 12px;margin-bottom:16px;line-height:1.7;border-left:2px solid #cfcfcf}\n.api-delete-confirm{padding:12px;background:#f6f6f6;border:1px solid #aaa;margin:14px 0;font-size:12px}\n.api-delete-confirm p{margin:8px 0 12px;line-height:1.7}\n#api-dialog .api-danger{border-color:#171717;color:#171717;font-weight:600;display:inline-flex;align-items:center;justify-content:center;gap:6px}\n.api-form-title .api-danger{padding:8px 12px!important;font-size:12px!important}\n@media(max-width:720px){#api-dialog{width:96vw;height:94dvh}.api-workspace{grid-template-columns:170px minmax(0,1fr)}.api-content{padding:18px 16px}.api-header{padding:16px}.api-grid,.api-preset-grid,.api-model-options{grid-template-columns:1fr;gap:0}.api-preset{margin-bottom:8px}.api-footer{padding:12px 16px}.api-sidebar-top{padding:14px 10px}.api-connection-name{font-size:12px}}\n@media(max-width:480px){.api-workspace{display:flex;flex-direction:column}.api-sidebar{max-height:155px;border-right:0;border-bottom:1px solid #ddd}.api-sidebar-top{padding:8px 10px}.api-sidebar-top label,.api-side-note{display:none}.api-connections{display:flex;overflow:auto;align-items:flex-start;gap:8px;padding:0 8px 6px;flex-shrink:0}.api-connection-card{min-width:175px;max-width:200px;flex-shrink:0}.api-main{flex:1;min-height:0}.api-header h2{font-size:16px}.api-header .api-muted{font-size:10px}.api-badge{display:none}.api-status{min-width:100%;order:2}}\n }\n.bpm{container:bpm/inline-size;min-width:0;width:100%}\n.bpm #api-dialog{position:relative;inset:auto;margin:0;width:100%;max-width:none;height:auto;border:0;box-shadow:none;z-index:auto;background:transparent}\n.bpm #api-dialog[open]{display:block}\n.bpm .api-shell{height:auto}\n.bpm :is(.api-header,.api-sidebar){display:none}\n.bpm .api-workspace{display:block}\n.bpm .api-main{overflow:visible}\n.bpm .api-content{overflow:visible;padding:6px 0 0}\n.bpm .api-footer{padding:10px 0 2px;border-top-color:var(--bp-line);background:none}\n.bpm #api-dialog button{height:auto;line-height:1.3}\n.bpm #api-dialog :is(button,input,select,textarea,.api-connection-card,.api-key-wrap,.api-model){border-radius:0}\n.bpm-adding .api-welcome{padding:0}\n.bpm-adding :is(.api-welcome-mark,.api-welcome h3,.api-welcome p){display:none}\n.bpm-adding .api-footer [data-action=refresh]{display:none}\n.bp-sk-add.bpm-add{margin:10px 14px;justify-items:stretch}\n.bpm-detail{padding:4px 14px 12px}\n@container bpm (max-width:640px){.bpm .api-grid,.bpm .api-preset-grid,.bpm .api-model-options{grid-template-columns:1fr;gap:0}.bpm .api-preset{margin-bottom:8px}}\n:is(.bpa-page,.bpm-shared-source) {\n  flex: 1;\n  min-width: 0;\n  min-height: 0;\n  overflow: auto;\n  container-type: inline-size;\n  padding: 16px;\n  background: var(--bp-surface);\n  color: var(--bp-ink);\n  font: 13px/1.5 var(--bp-font-ui);\n}\n.bpa-page-head {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  margin-bottom: 12px;\n}\n.bpa-title {\n  flex: 1;\n  margin: 0;\n  font: 650 16px/1.4 var(--bp-font-ui);\n}\n.bpa-catalog-tools { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }\n.bpa-catalog-tools input {\n  flex: 1;\n  min-width: 0;\n  height: 30px;\n  box-sizing: border-box;\n  padding: 0 8px;\n  border: 1px solid var(--bp-control);\n  border-radius: 0;\n  background: var(--bp-surface);\n  color: var(--bp-ink);\n  font: inherit;\n}\n.bpa-empty { margin: 0; padding: 12px 0; color: var(--bp-secondary); }\n.bpa-roster {\n  margin: 0;\n  border: 1px solid var(--bp-line);\n}\n.bpm-shared-source {\n  container-type: inline-size;\n  margin: 0 14px 12px;\n}\n.bpa-agent + .bpa-agent { border-top: 1px solid var(--bp-line); }\n.bpa-head {\n  box-sizing: border-box;\n  display: grid;\n  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);\n  align-items: center;\n  min-height: 48px;\n  column-gap: 10px;\n  padding: 4px 10px 4px 12px;\n}\n.bpa-name { font-weight: 650; overflow-wrap: anywhere; }\n.bpa-switch-status {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  min-width: 0;\n  color: var(--bp-secondary);\n  font-size: 12px;\n}\n.bpa-status-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.bpa-switch-status[data-on] { color: var(--bp-ink); }\n.bpa-switch-status[data-on]::before {\n  content: \"\";\n  flex: 0 0 6px;\n  height: 6px;\n  border-radius: 50%;\n  background: var(--st-run-rail, #14a177);\n}\n:is(.bpa-page,.bpm-shared-source) :where(button, a.bpa-btn) {\n  box-sizing: border-box;\n  height: 28px;\n  padding: 0 8px;\n  border: 1px solid var(--bp-control);\n  background: var(--bp-surface);\n  color: var(--bp-ink);\n  font: 500 12px/26px var(--bp-font-ui);\n  white-space: nowrap;\n  cursor: pointer;\n}\n:is(.bpa-page,.bpm-shared-source) a.bpa-btn { display: inline-block; text-decoration: none; }\n:is(.bpa-page,.bpm-shared-source) :is(button:not(:disabled), a.bpa-btn):hover { background: var(--bp-hover); }\n:is(.bpa-page,.bpm-shared-source) button:disabled { color: var(--bp-disabled); cursor: default; }\n:is(.bpa-page,.bpm-shared-source) :focus-visible { outline: 2px solid var(--bp-focus); outline-offset: 1px; }\n.bpa-page .bpa-add {\n  display: flex;\n  align-items: center;\n  gap: 5px;\n  background: var(--bp-ink);\n  border-color: var(--bp-ink);\n  color: var(--bp-surface);\n}\n.bpa-page .bpa-add:hover:not(:disabled) { background: var(--bp-ink); opacity: .85; }\n.bpa-agent-head {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr) auto;\n  align-items: center;\n}\n.bpa-agent-head[data-pin] { grid-template-columns: 32px minmax(0, 1fr) auto; }\n.bpa-pin { display: grid; place-items: center; align-self: stretch; cursor: pointer; }\n.bpa-pin input { width: 14px; height: 14px; margin: 0; accent-color: var(--bp-ink); cursor: pointer; }\n:is(.bpa-page,.bpm-shared-source) .bpa-expand {\n  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) 14px;\n  height: auto;\n  padding: 4px 8px 4px 12px;\n  border: 0;\n  background: transparent;\n  text-align: start;\n  white-space: normal;\n  font: inherit;\n}\n:is(.bpa-page,.bpm-shared-source) .bpa-expand:focus-visible { outline-offset: -2px; }\n.bpa-expand i {\n  grid-column: 3;\n  justify-self: center;\n  display: block;\n  width: 6px;\n  height: 6px;\n  color: var(--bp-secondary);\n  border-bottom: 1.5px solid currentColor;\n  border-right: 1.5px solid currentColor;\n  transform: translateY(-2px) rotate(45deg);\n}\n.bpa-expand[aria-expanded=true] i { transform: translateY(2px) rotate(225deg); }\n.bpa-detail { padding: 3px 12px 7px; border-top: 1px solid var(--bp-line); background: var(--bp-soft); }\n.bpa-detail[hidden] { display: none; }\n.bpa-diagnostics { border-top: 1px solid var(--bp-line); }\n.bpa-diagnostics > summary { padding: 7px 0 2px; color: var(--bp-secondary); font-size: 12px; cursor: pointer; }\n.bpa-field {\n  display: grid;\n  grid-template-columns: 74px minmax(0, 1fr);\n  align-items: start;\n  gap: 6px 8px;\n  padding: 8px 0;\n}\n.bpa-field + .bpa-field { border-top: 1px solid var(--bp-line); }\n.bpa-share {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr) auto;\n  align-items: start;\n  gap: 10px;\n  padding: 8px 0;\n  border-top: 1px solid var(--bp-line);\n}\n.bpa-share-copy { overflow-wrap: anywhere; }\n.bpa-share-copy label { font-weight: 650; }\n.bpa-share-copy p { margin: 2px 0 0; color: var(--bp-secondary); font-size: 12px; }\n.bpa-k { padding-top: 4px; font-weight: 600; }\n.bpa-v { min-width: 0; color: var(--bp-secondary); overflow-wrap: anywhere; }\n:is(.bpa-page,.bpm-shared-source) .bpa-switch {\n  grid-column: 2;\n  position: relative;\n  width: 34px;\n  height: 20px;\n  padding: 0;\n  background: var(--bp-soft);\n}\n:is(.bpa-page,.bpm-shared-source) .bpa-agent-head > .bpa-switch {\n  grid-column: 2;\n  margin-inline-end: 10px;\n}\n.bpa-row-action { grid-column: 2; margin-inline-end: 10px; }\n.bpa-page .bpa-agent-head[data-pin] > .bpa-expand { grid-column: 2; padding-inline-start: 4px; }\n.bpa-page .bpa-agent-head[data-pin] > :is(.bpa-switch,.bpa-row-action) { grid-column: 3; }\n.bpa-switch i {\n  position: absolute;\n  top: 3px;\n  left: 3px;\n  width: 12px;\n  height: 12px;\n  background: var(--bp-control);\n}\n:is(.bpa-page,.bpm-shared-source) .bpa-switch[aria-checked=true] { background: var(--bp-ink); border-color: var(--bp-ink); }\n:is(.bpa-page,.bpm-shared-source) .bpa-switch[aria-checked=true]:hover:not(:disabled) { background: var(--bp-ink); }\n.bpa-switch[aria-checked=true] i { transform: translateX(14px); background: var(--bp-surface); }\n:is(.bpa-page,.bpm-shared-source) .bpa-switch:disabled { opacity: .5; }\n.bpa-pick { display: flex; flex-wrap: wrap; gap: 6px; }\n.bpa-pick select {\n  box-sizing: border-box;\n  min-width: 0;\n  border: 1px solid var(--bp-control);\n  background: var(--bp-surface);\n  color: var(--bp-ink);\n  font: 12px/1.5 var(--bp-font-ui);\n}\n.bpa-pick select { flex: 1 1 96px; height: 28px; padding: 0 5px; }\n:is(.bpa-page,.bpm-shared-source) select:disabled { color: var(--bp-disabled); }\n.bpa-readiness {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 5px 12px;\n  min-height: 28px;\n}\n.bpa-checkpoints {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  min-width: 0;\n  gap: 4px 14px;\n  font-size: 12px;\n}\n.bpa-checkpoint { display: inline-flex; align-items: center; gap: 5px; }\n.bpa-checkpoint::before {\n  content: \"\";\n  box-sizing: border-box;\n  flex: 0 0 9px;\n  height: 9px;\n  border: 1.5px solid var(--bp-control);\n  border-radius: 50%;\n}\n.bpa-checkpoint[aria-current] { font-weight: 600; color: var(--bp-ink); }\n.bpa-checkpoint[aria-current]::before { border-color: currentColor; }\n.bpa-checkpoint[data-passed] { color: var(--bp-ink); }\n.bpa-checkpoint[data-passed]::before { border-color: var(--st-run-rail, #14a177); background: var(--st-run-rail, #14a177); }\n.bpa-checkpoint[data-checking]::before {\n  border-color: var(--st-run-rail, #14a177);\n  background: color-mix(in srgb, var(--st-run-rail, #14a177) 35%, transparent);\n}\n@media (prefers-reduced-motion: no-preference) {\n  .bpa-checkpoint[data-checking]::before { animation: bpa-checking 1s ease-in-out infinite alternate; }\n  @keyframes bpa-checking { from { background: transparent; } }\n}\n.bpa-diagnostics-actions {\n  display: flex;\n  flex-wrap: wrap;\n  justify-content: flex-end;\n  margin-inline-start: auto;\n  gap: 5px;\n}\n.bpa-diagnostics-actions:empty { display: none; }\n.bpa-version {\n  max-width: 11ch;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  color: var(--bp-secondary);\n  font: 11px/1.5 var(--bp-font-mono);\n}\n.bpa-diagnostic { margin: 4px 0 0; font-size: 12px; }\n.bpa-note { display: block; margin-top: 4px; font-size: 12px; }\n.bpa-model-check { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 4px; font-size: 12px; }\n.bpa-row-message, .bpa-error { margin: 0; padding: 0 12px 8px; font-size: 12px; overflow-wrap: anywhere; }\n.bpa-row-message[role=alert], .bpa-error { font-weight: 600; }\n.bpa-error { padding: 0 0 8px; }\n.bpa-save { display: block; padding-top: 6px; color: var(--bp-secondary); font-size: 12px; text-align: right; }\n.bpa-save:empty { padding: 0; }\n@container (max-width: 330px) {\n  .bpa-head { grid-template-columns: minmax(0, 1fr); gap: 0 5px; padding: 6px 8px 6px 10px; }\n  :is(.bpa-page,.bpm-shared-source) .bpa-expand { grid-template-columns: minmax(0, 1fr) 12px; padding: 6px 6px 6px 10px; }\n  .bpa-expand i { grid-column: 2; grid-row: 1 / 3; }\n  .bpa-name { grid-column: 1; grid-row: 1; }\n  .bpa-switch-status { grid-column: 1; grid-row: 2; }\n  .bpa-field { grid-template-columns: 1fr; }\n}\n\n/* 四页共用的底子（.bps-page）：直角、黑白；按钮定高。Skill、软件、专家、媒体 API 都套它，再套 .bp-sk-page 的骨架。 */\n.bps-page{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:14px;padding:14px 16px 16px;background:var(--bp-surface);color:var(--bp-ink);font:12px/1.6 var(--bp-font-ui)}\n.bps-page button{flex:none;height:26px;padding:0 10px;border:1px solid var(--bp-control);background:var(--bp-surface);color:var(--bp-ink);font:500 12px/24px var(--bp-font-ui);cursor:pointer}\n.bps-page button:hover:not(:disabled){background:var(--bp-hover)}\n.bps-page button:active:not(:disabled){background:var(--bp-selected)}\n.bps-page button:disabled{color:var(--bp-disabled);cursor:default}\n.bps-page :focus-visible{outline:2px solid var(--bp-focus);outline-offset:1px}\n.bps-lede{flex:1;min-width:0;margin:0;color:var(--bp-secondary)}\n.bps-error{margin:0;padding:8px 10px;border:2px solid var(--bp-ink);font-weight:600}\n/* 软件页（11-24 照 Skill 页）：只有自己多出来的几样——Homebrew 提示放在页头里（同 Skill 的「添加」块），状态灯四种，失败原因常显。 */\n.bps-brew{grid-template-columns:minmax(0,1fr) auto;align-items:center}\n.bps-brew p{display:flex;flex-direction:column}\n.bps-brew strong{color:var(--bp-ink);font-weight:600}\n.bp-sk-state[data-state=on]::before{color:var(--st-run-rail,#14A177);background:currentColor}\n.bp-sk-state[data-state=busy]{color:var(--bp-ink)}\n.bp-sk-state[data-state=busy]::before{color:var(--st-run-rail,#14A177);animation:bps-lamp 1s ease-in-out infinite}\n.bp-sk-state[data-state=bad]{font-weight:600;color:var(--bp-ink)}\n/* 装好的没有按钮：留出同宽的一格，状态灯上下对齐。 */\n.bps-row .bp-sk-line{grid-template-columns:minmax(0,1fr) 46px}\n.bps-row .bp-sk-line .bp-sk-toggle{width:100%}\n.bps-why{margin:0;padding:0 14px 8px;color:var(--bp-ink);font-weight:600;line-height:17px;white-space:pre-wrap}\n.bp-sk-detail code{font:11px var(--bp-font-mono)}\n@keyframes bps-lamp{50%{background:color-mix(in srgb,var(--st-run-rail,#14A177) 45%,transparent)}}\n@media (prefers-reduced-motion:reduce){.bp-sk-state[data-state=busy]::before{animation:none;background:color-mix(in srgb,var(--st-run-rail,#14A177) 45%,transparent)}}\n\n.bp-sk-page{padding:0;gap:0;overflow:hidden}\n.bp-sk-top{display:grid;gap:10px;padding:12px 14px 10px;border-bottom:1px solid var(--bp-line)}\n.bp-sk-heading,.bp-sk-actions,.bp-sk-filters{display:flex;align-items:center;flex-wrap:wrap;gap:6px}\n.bp-sk-heading{justify-content:space-between}\n.bp-sk-heading h2{margin:0;font-size:16px;line-height:22px}\n.bp-sk-heading p{font-size:11px}\n.bps-page .bp-sk-primary,.bps-page .bp-sk-primary:is(:hover,:active):not(:disabled){background:var(--bp-ink);color:var(--bp-surface);border-color:var(--bp-ink)}\n.bp-sk-search{box-sizing:border-box;width:100%;min-width:0;height:30px;padding:0 8px;border:1px solid var(--bp-control);border-radius:0;background:var(--bp-surface);color:var(--bp-ink);font:inherit}\n.bp-sk-filters button[aria-pressed=true]{background:var(--bp-selected);border-color:var(--bp-ink)}\n.bp-sk-filters button span{margin-inline-start:5px;color:var(--bp-secondary);font-family:var(--bp-font-mono)}\n.bp-sk-add{display:grid;justify-items:start;gap:7px;padding:8px 10px;border:1px solid var(--bp-line);color:var(--bp-secondary);overflow-wrap:anywhere}\n.bp-sk-add p{margin:0}\n.bp-sk-results{flex:1;min-height:0;overflow:auto}\n.bp-sk-list{margin:0;padding:0;list-style:none}\n.bp-sk-item{border-bottom:1px solid var(--bp-line)}\n.bp-sk-item .bp-sk-row{display:grid;grid-template-columns:minmax(0,1fr) auto 8px;align-items:center;gap:8px;width:100%;height:auto;min-height:44px;padding:5px 14px;border:0;line-height:16px;text-align:left}\n.bp-sk-row:focus-visible{outline-offset:-2px}\n.bp-sk-row[aria-expanded=true]{background:var(--bp-selected)}\n.bp-sk-copy{display:grid;min-width:0;gap:1px}\n.bp-sk-copy strong{font:600 12px/16px var(--bp-font-mono);overflow-wrap:anywhere}\n/* 来源（12-02）：名字后面一个小字标，本项目／dsh／agents／插件。 */\n.bp-sk-source{margin-left:8px;padding:0 5px;border:1px solid var(--bp-line);color:var(--bp-secondary);font:500 10px/14px var(--bp-font-ui);font-style:normal;white-space:nowrap}\n.bp-sk-toggle:disabled[title]{cursor:not-allowed;opacity:.55}\n.bp-sk-copy>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--bp-secondary);font-weight:400}\n.bp-sk-row[aria-expanded=true] .bp-sk-copy>span{white-space:normal;overflow-wrap:anywhere}\n.bp-sk-state{display:inline-flex;align-items:center;gap:4px;font-size:10px;color:var(--bp-secondary)}\n.bp-sk-state::before{content:\"\";width:5px;height:5px;border:1px solid currentColor;border-radius:50%}\n.bp-sk-state[data-state=ready]::before{color:var(--st-run-rail,#14A177);background:currentColor}\n.bp-sk-state[data-state=blocked]{font-weight:600;color:var(--bp-ink)}\n.bp-sk-chevron{width:5px;height:5px;border-right:1px solid;border-bottom:1px solid;transform:rotate(-45deg)}\n.bp-sk-row[aria-expanded=true] .bp-sk-chevron{transform:rotate(45deg)}\n.bp-sk-detail{display:grid;gap:6px;padding:6px 14px 10px}\n.bp-sk-condition,.bp-sk-detail p{margin:0;color:var(--bp-secondary)}\n.bp-sk-body{margin:0;max-height:19rem;overflow:auto;padding:8px;border:1px solid var(--bp-line);font:11px/1.6 var(--bp-font-mono);white-space:pre-wrap;overflow-wrap:anywhere}\n.bp-sk-empty,.bp-sk-page>.bps-lede,.bp-sk-page>.bps-error{margin:10px 14px;color:var(--bp-secondary)}\n.bp-sk-page>.bps-lede{flex:none}\n\n.bp-sk-scenarios{display:flex;gap:4px;overflow:auto;padding:2px}\n.bp-sk-scenarios button{white-space:nowrap;border-color:transparent}\n.bp-sk-scenarios button[aria-pressed=true]{background:var(--bp-ink);color:var(--bp-surface);border-color:var(--bp-ink)}\n.bp-sk-line{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:6px;padding-right:10px}\n.bp-sk-item .bp-sk-row{padding-right:6px}\n.bp-sk-line .bp-sk-toggle{padding-inline:6px;font-size:11px}\n\n/* 编辑表单与单独打开的高级插槽。 */\n.bp-ms-page .bp-ms-back{justify-self:start;height:22px;margin:0 0 -4px;padding:0;border:0;background:none;color:var(--bp-secondary);font:500 11.5px/22px var(--bp-font-ui,inherit)}\n.bp-ms-page .bp-ms-back:hover:not(:disabled){background:none;color:var(--bp-ink)}\n.bp-ms-edit-acts button[aria-pressed=true]{border-color:var(--bp-ink);color:var(--bp-ink)}\n.bp-ms-edit-acts .bp-ms-danger{color:var(--st-stop-ink,#a33)}\n.bp-ms-edit{container:ms-edit/inline-size;display:grid;align-content:start;gap:8px;padding:12px 14px 14px}\n.bp-ms-edit label,.bp-ms-field{display:grid;gap:4px}\n.bp-ms-edit label>span,.bp-ms-field>span{font-size:11px;color:var(--bp-secondary)}\n.bp-ms-edit input,.bp-ms-edit textarea,.bp-ms-edit select{box-sizing:border-box;width:100%;min-width:0;padding:5px 8px;border:1px solid var(--bp-control);border-radius:0;background:var(--bp-surface);color:var(--bp-ink);font:12px/1.5 inherit;resize:vertical}\n.bp-ms-edit input{height:30px}\n.bp-ms-edit :is(input,textarea,select):focus{outline:0;border-color:var(--bp-ink)}\n.bp-ms-note{margin:0;font-size:11px;color:var(--bp-secondary)}\n.bp-ms-foot{flex:none;display:flex;align-items:center;justify-content:flex-end;gap:10px;padding:8px 14px;border-top:1px solid var(--bp-line)}\n.bp-ms-foot .bp-ms-note{flex:1;min-width:0;overflow-wrap:anywhere}\n.bp-ms-runtime{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.8fr);align-items:start;gap:8px}\n.bp-ms-runtime>:is(.bp-ms-agent,.bp-ms-model-field){min-width:0}\n.bp-ms-runtime :is(select,.bp-ms-fixed-agent summary){box-sizing:border-box;height:32px;font:12.5px/1.4 var(--bp-font-ui,system-ui)}\n.bp-ms-fixed-agent summary{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:0 8px;border:1px solid var(--bp-control);background:var(--bp-surface);color:var(--bp-ink);cursor:pointer;list-style:none}\n.bp-ms-fixed-agent summary::-webkit-details-marker{display:none}\n.bp-ms-fixed-agent summary:is(:hover,:focus-visible),.bp-ms-fixed-agent[open] summary{border-color:var(--bp-ink)}\n.bp-ms-fixed-agent summary>span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.bp-ms-fixed-agent summary>span:last-child{flex:none;color:var(--bp-secondary)}\n.bp-ms-fixed-agent .bp-ms-note{margin-top:4px;overflow-wrap:anywhere}\n.bp-ms-page .bp-ms-slot-entry{display:inline-flex;align-items:center;gap:8px;min-height:30px;border-color:var(--bp-control);background:var(--bp-soft);white-space:nowrap}\n.bp-ms-page .bp-ms-slot-entry:hover:not(:disabled){border-color:var(--bp-ink)}\n.bp-ms-page .bp-ms-link{justify-self:start;height:auto;min-height:24px;margin:0;padding:0;border:0;background:none;color:var(--bp-secondary);font:500 11px/1.5 var(--bp-font-ui,inherit);cursor:pointer}\n.bp-ms-page .bp-ms-link:hover{background:none;color:var(--bp-ink);text-decoration:underline}\n.bp-ms-adv{margin:0 -14px}\n@container ms-edit (max-width:390px){.bp-ms-runtime{grid-template-columns:minmax(0,1fr)}}\n/* 带的技能：一块一块摆，学插槽页的块（直角、细棱线）；「＋」是虚线块，点开下面列全部技能。 */\n.bp-ms-blocks{display:flex;flex-wrap:wrap;gap:6px;align-items:center}\n.bp-ms-block{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 4px 0 9px;border:1px solid var(--bp-ink);border-radius:0;background:var(--bp-surface);color:var(--bp-ink);font:12px/24px var(--bp-font-mono)}\n.bp-ms-page .bp-ms-block button{height:20px;width:18px;padding:0;border:0;background:none;color:var(--bp-secondary);font-size:13px;line-height:20px}\n.bp-ms-page .bp-ms-block button:hover:not(:disabled){background:none;color:var(--bp-ink)}\n.bp-ms-page .bp-ms-block.is-add{width:44px;padding:0;justify-content:center;border:1px dashed var(--bp-control);color:var(--bp-secondary);font:14px/24px var(--bp-font-ui)}\n.bp-ms-page .bp-ms-block.is-add[aria-expanded=true]{border-style:solid;border-color:var(--bp-ink);color:var(--bp-ink)}\n.bp-ms-pick{display:grid;gap:6px;margin-top:6px;padding:8px;border:1px solid var(--bp-ink)}\n.bp-ms-pick ul{max-height:240px;overflow:auto;margin:0;padding:0;list-style:none;border:1px solid var(--bp-control)}\n.bp-ms-pick li+li{border-top:1px solid var(--bp-line,#e6e6e6)}\n.bp-ms-page .bp-ms-pick li button{display:grid;width:100%;height:auto;padding:6px 8px;border:0;text-align:left;line-height:1.45;background:var(--bp-surface)}\n.bp-ms-pick li strong{font:500 12px var(--bp-font-mono)}\n.bp-ms-pick li span{color:var(--bp-secondary);font-weight:400;font-size:11.5px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}\n/* 这一类节点的模型（12-04）：列表行里一小段等宽字；编辑屏里那一块是图纸包的模型挑选（.bpc-add-model），这里只补字号和间距。 */\n.bp-ms-model-field :is(.bpc-add-model,.bpc-add-agent){min-width:0;margin:0}\n.bp-ms-model-field .bpc-add-agent{display:flex;flex-direction:column}\n.bp-ms-model-field .bpc-add-agent>.bpc-add-pick{order:-1}\n.bp-ms-model-field .bpc-add-model-title{font-size:11px;color:var(--bp-secondary)}\n.bp-ms-model-field .bpc-add-note{margin:6px 0 0;font-size:11px;line-height:1.5;color:var(--bp-secondary)}\n.bp-ms-model-field .bpc-add-pick{display:grid;grid-template-columns:minmax(0,1fr) minmax(90px,30%);gap:8px;margin:0}\n.bp-ms-model-field .bpc-add-pick:has(>label:only-child){grid-template-columns:minmax(0,1fr)}\n.bp-ms-drafts{flex:none;max-height:96px;overflow:auto;margin:2px 14px 8px}\n.bp-ms-drafts>div{display:flex;align-items:center;gap:8px;border-bottom:1px solid var(--bp-line);font-size:12px}\n.bp-ms-drafts>div>button{padding:4px;border:0;background:none;color:var(--bp-ink);font:inherit}\n.bp-ms-drafts>div>button:first-child{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;text-align:start}\n.bp-ms-drafts time{color:var(--bp-secondary);font-size:11px}\n\n/* 节点资源区的卡片与紧凑工具栏。 */\n.bps-page.bp-node-store-page{container:bp-node-store/inline-size;min-width:0;padding:0;gap:0;overflow:hidden}\n.bp-node-store-page .bp-node-store-list-head{grid-template-columns:minmax(0,1fr);padding:14px 14px 10px;gap:8px;border:0}\n.bp-node-heading,.bp-node-heading nav,.bp-node-store-feedback{display:flex;align-items:center;gap:8px}\n.bp-node-heading{flex-wrap:wrap}\n.bp-node-heading nav{margin-inline-end:auto;gap:0;min-width:0}\n.bp-node-heading nav button{height:30px;padding:0 12px;border:1px solid var(--bp-control);font-weight:600;background:var(--bp-surface)}\n.bp-node-heading nav button+button{border-inline-start:0}\n.bp-node-heading nav button[aria-pressed=true],.bp-node-heading nav button[aria-pressed=true]:hover:not(:disabled){border-color:var(--bp-ink);background:var(--bp-ink);color:var(--bp-surface)}\n.bp-node-store-page .bp-node-refresh{width:28px;padding:0;display:grid;place-items:center;border-color:transparent;color:var(--bp-secondary)}\n.bp-node-store-list-head{--market-ink:var(--bp-ink);--market-muted:var(--bp-secondary);--market-rule:var(--bp-control);--market-paper:var(--bp-surface);--market-font:var(--bp-font-ui)}\n.bp-market-actions select{min-height:26px;max-width:100%;border:0;border-radius:0;background:transparent;color:var(--bp-ink);font:inherit;cursor:pointer}\n.bp-node-store-page .bp-sk-results{padding:0 14px 16px}\n.bp-node-store-symbol{box-sizing:border-box;width:28px;height:28px;display:grid;place-items:center;border:1px solid var(--bp-line);background:var(--bp-surface);color:var(--bp-ink);flex:none}\n.bp-node-store-symbol svg{width:18px;height:18px;display:block}\n.bp-node-store-feedback{justify-content:space-between;flex-wrap:wrap}\n.bp-node-store-error{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 24px;color:var(--bp-secondary)}\n.bp-node-store-error p{margin:0;min-width:0;overflow-wrap:anywhere}\n.bp-node-store-detail-body{flex:1;min-height:0;overflow:auto;padding:24px;min-width:0;box-sizing:border-box}\n.bp-node-store-feedback{margin:0;font-size:12px;color:var(--bp-secondary);overflow-wrap:anywhere}\n.bp-node-store-authorization{display:flex;flex-wrap:wrap;align-items:end;gap:8px 10px;padding:10px;border:1px solid var(--bp-line);background:var(--bp-soft)}\n.bp-node-store-authorization label{display:grid;gap:4px;flex:1 1 150px;min-width:0;font-size:12px;font-weight:500}\n.bp-node-store-authorization input{box-sizing:border-box;width:100%;min-width:0;min-height:32px;padding:6px 8px;border:1px solid var(--bp-control);border-radius:0;background:var(--bp-surface);color:var(--bp-ink);font:inherit}\n.bp-node-store-authorization input:focus-visible{outline:1px solid var(--bp-focus);outline-offset:1px}\n.bp-node-store-authorization>div{display:flex;gap:6px;flex-wrap:wrap}\n.bp-node-store-detail-body .bp-node-store-error{padding:0}\n.bp-node-store-slots{display:grid;gap:14px var(--sheet-gap);grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))}\n.bp-node-store-slot-entry>span{margin-inline-start:9px;font-size:11px;color:var(--bp-secondary)}\n.bp-node-store-slot-entry p{color:var(--bp-secondary)}\n.bp-node-store-slot-entry .bp-node-store-cue{font-size:12px}\n@container bp-node-store (max-width:420px){\n  .bp-node-store-page .bp-node-store-list-head{padding:10px}\n  .bp-node-store-page .bp-sk-results{padding:0 10px 12px}\n  .bp-node-store-detail-body{padding:18px 14px}\n  .bp-node-store-error{padding:10px 14px}\n}\n\n@scope (.bp-node-store-page) { /* 商店与本机库共用。分类沿文字下划线，排序与收藏始终可见。 */\n.bp-market-tabs,.bp-market-bar,.bp-market-actions,.bp-market-sort,.bp-market-search{\n  display:flex;align-items:center;min-width:0;font:12px/1.4 var(--market-font);color:var(--market-muted)\n}\n.bp-market-tabs{flex-wrap:wrap;gap:2px clamp(12px,3cqi,24px)}\n.bp-market-count{margin-inline-start:auto;font-size:11.5px;white-space:nowrap;font-variant-numeric:tabular-nums}\n.bp-market-tabs button,.bp-market-actions button{\n  display:inline-flex;align-items:center;justify-content:center;gap:5px;white-space:nowrap;position:relative;\n  height:28px;margin:0;padding:0;border:0;border-radius:0;background:transparent;color:var(--market-muted);font:inherit;cursor:pointer\n}\n.bp-market-tabs button{font-size:13px}\n.bp-market-tabs button[aria-pressed=true],.bp-market-actions button[aria-pressed=true]{color:var(--market-ink);font-weight:600}\n.bp-market-tabs button[aria-pressed=true]::after{content:\"\";position:absolute;inset:auto 0 0;height:2px;background:currentColor}\n.bp-market-tabs button:is(:hover,:active):not(:disabled),.bp-market-actions button:is(:hover,:active):not(:disabled){background:transparent;color:var(--market-ink)}\n.bp-market-tabs button:focus-visible,.bp-market-actions button:focus-visible{outline:1px solid var(--market-ink);outline-offset:2px}\n\n.bp-market-bar{container:market-bar/inline-size;flex-wrap:wrap;gap:0 10px;background:var(--market-paper);border:1px solid var(--market-rule)}\n.bp-market-bar:has(input:focus){border-color:var(--market-ink)}\n.bp-market-search{flex:1 1 164px;height:32px;gap:8px;padding-inline:10px 0;cursor:text}\n.bp-market-search:focus-within{color:var(--market-ink)}\n.bp-market-search svg,.bp-market-favorites svg{flex:none;stroke:currentColor;stroke-width:1.5;fill:none;stroke-linejoin:round}\n.bp-market-search input[type=search]{\n  appearance:none;min-width:0;width:100%;height:100%;padding:0;margin:0;border:0;border-radius:0;background:transparent;\n  color:var(--market-ink);font:inherit;font-size:12.5px;cursor:text\n}\n/* 焦点由整条搜索栏承接，避免宿主再给输入框画一圈。 */\n.bp-market-search input[type=search]:focus{outline:none!important;box-shadow:none!important}\n.bp-market-search input::placeholder{color:var(--market-muted);opacity:1}\n.bp-market-search input::-webkit-search-cancel-button{cursor:pointer;filter:grayscale(1)}\n.bp-market-actions{margin-inline-start:auto;padding-inline:10px;flex-wrap:wrap;gap:0 14px}\n.bp-market-sort{flex-wrap:wrap;gap:0 12px}\n.bp-market-sort button::before{content:\"\";width:4px;height:4px}\n.bp-market-sort button[aria-pressed=true]::before{background:currentColor}\n.bp-market-actions .bp-market-favorites{padding-inline-start:14px}\n.bp-market-favorites::before{content:\"\";position:absolute;inset-inline-start:0;height:14px;width:1px;background:var(--market-rule)}\n.bp-market-favorites[aria-pressed=true] svg{fill:currentColor}\n@container (max-width:540px){\n  .bp-market-tabs{column-gap:12px}\n  .bp-market-tabs button{font-size:12px}\n  .bp-market-actions{column-gap:10px}\n  .bp-market-sort{column-gap:5px}\n  .bp-market-actions .bp-market-favorites{padding-inline-start:10px}\n}\n@container market-bar (max-width:560px){\n  .bpc-store-active-tag + .bp-market-actions{flex:1 1 100%;justify-content:space-between;border-top:1px solid var(--market-rule)}\n}\n@container market-bar (max-width:440px){\n  .bp-market-actions{flex:1 1 100%;justify-content:space-between;border-top:1px solid var(--market-rule)}\n  .bp-market-search{padding-inline-end:8px}\n}\n@container (max-width:440px){\n  .bp-market-tabs{column-gap:10px}\n}\n@container (max-width:310px){\n  .bp-market-tabs{column-gap:8px}\n  .bp-market-count{line-height:28px}\n  .bp-market-actions{padding-inline:6px;column-gap:5px}\n  .bp-market-actions .bp-market-favorites{padding-inline-start:5px}\n}\n\n/* 市场与个人库共用封面和网格。 */\n.bp-market-tools{display:flex;flex-wrap:wrap;align-items:center;gap:10px 28px;margin-bottom:18px}\n.bp-market-tools .bp-market-tabs{column-gap:clamp(12px,1.7cqi,24px);flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}\n.bp-market-tools .bp-market-tabs button:focus-visible{outline-offset:-1px}\n.bp-market-tools .bp-market-count{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}\n.bp-market-tools .bp-market-bar{flex:1 1 560px;justify-content:flex-end;border:0;background:transparent}\n.bp-market-tools .bp-market-search{box-sizing:border-box;flex:1 1 160px;max-width:320px;margin-inline-start:auto;border-radius:5px;background:color-mix(in srgb,var(--market-ink) 5%,var(--market-paper))}\n.bp-market-tools .bp-market-search:focus-within{outline:1px solid var(--market-muted)}\n.bp-market-tools .bp-market-actions{margin:0;padding-inline:4px}\n.bp-market-grid{\n  display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,242px),1fr));gap:26px clamp(14px,1.6cqi,24px);\n  margin:0;padding:0 0 24px;list-style:none;align-content:start;\n  --card-ink:var(--market-ink,var(--bp-ink));--card-paper:var(--market-paper,var(--bp-surface));\n  --card-font:var(--market-font,var(--bp-font-ui));--card-muted:var(--market-muted,var(--bp-secondary))\n}\n.bp-market-work{position:relative;min-width:0;--tint:#568ac2}\n.bp-market-work[data-tone=mint]{--tint:#339b87}\n.bp-market-work[data-tone=sand]{--tint:#cc913a}\n.bp-market-work[data-tone=rose]{--tint:#c66758}\n.bp-market-work[data-tone=violet]{--tint:#9172c9}\n.bp-market-work button.bp-market-open,.bp-market-work button.bp-market-open:is(:hover,:active):not(:disabled){\n  display:block;box-sizing:border-box;width:100%;height:auto;margin:0;padding:0;overflow:visible;white-space:normal;cursor:pointer;\n  color:var(--card-ink);background:none;border:0;text-align:start;font:14px/1.45 var(--card-font)\n}\n.bp-market-cover{\n  container:market-cover/inline-size;position:relative;display:block;isolation:isolate;width:100%;aspect-ratio:16/9;overflow:hidden;border-radius:6px;\n  --rule:color-mix(in srgb,var(--tint) 13%,transparent);\n  background-color:color-mix(in srgb,var(--tint) 12%,var(--card-paper));\n  background-image:linear-gradient(to right,var(--rule) 1px,transparent 1px),linear-gradient(to bottom,var(--rule) 1px,transparent 1px);\n  background-size:16px 16px;background-position:center\n}\n.bp-market-drawing{position:absolute;inset:8% 6% max(23px,16%);display:grid;grid-template-columns:minmax(0,1fr);place-items:center}\n.bp-market-drawing .bpc-store-no-tree{padding:0;border:0}\n.bp-market-drawing>svg{position:absolute;width:100%;height:100%;overflow:hidden}\n.bp-market-drawing>svg path{fill:none;stroke:color-mix(in srgb,var(--tint) 68%,var(--card-paper));stroke-width:1.3;vector-effect:non-scaling-stroke}\n.bp-market-drawing .bpc-store-mini-node{stroke:var(--tint)}\n.bp-market-drawing .bpc-store-mini-rail:not([data-root]){fill:var(--tint)}\n.bp-market-node{display:flex;position:relative;align-items:center;gap:9px;max-width:82%;min-width:0;box-sizing:border-box;padding:10px 14px 10px 10px;background:var(--card-paper);border:1px solid var(--tint);border-left:5px solid var(--tint);font-size:14px}\n.bp-market-node::before,.bp-market-node::after{content:'';position:absolute;top:50%;height:1px;width:11cqi;background:var(--tint);opacity:.55}\n.bp-market-node::before{right:100%}.bp-market-node::after{left:100%}\n.bp-market-node .bp-node-store-symbol{width:24px;height:24px;color:color-mix(in srgb,var(--tint) 75%,var(--card-ink));border:none}\n.bp-market-node .bp-node-store-symbol svg{width:100%;height:100%}\n.bp-market-node b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.bp-market-cover img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:opacity .18s ease}\n/* 首页线稿保持整幅取景。封面损坏时直接显示纸上的结构。 */\n.bp-market-cover>.bp-market-drawing:has(>.bpc-home-linework){\n  inset:0 0 5%;pointer-events:none;--ink:var(--card-ink);--sheet-stock:var(--card-paper)\n}\n.bp-market-cover:has(.bpc-home-linework)>img{\n  filter:brightness(var(--preview-light,100%));transition:filter .2s ease\n}\n.bp-market-cover:has(>img:not([hidden]))>.bp-market-drawing:has(>.bpc-home-linework){\n  --ink:#fff;--sheet-stock:#1b2026;z-index:1;\n  opacity:var(--preview-opacity,0);transition:opacity .16s ease var(--preview-wait,0s)\n}\n.bp-market-open:focus-visible .bp-market-cover{--preview-light:24%;--preview-opacity:1;--preview-wait:.08s}\n/* 先亮起根，再沿主干显示分支。移开时整张线稿一起淡出。 */\n@media(prefers-reduced-motion:no-preference){\n  .bp-market-cover:has(>img:not([hidden])) .bpc-home-linework :is(path,g[data-level]){\n    opacity:var(--preview-opacity,0);transition:opacity .12s ease;\n    transition-delay:calc(var(--preview-wait,0s) * var(--step,4))\n  }\n  .bpc-home-linework g[data-level=\"1\"]{--step:1}\n  .bpc-home-linework path[data-trunk]{--step:1.5}\n  .bpc-home-linework g[data-level=\"2\"]{--step:2}\n  .bpc-home-linework path:not([data-trunk]){--step:2.5}\n  .bpc-home-linework g[data-level=\"3\"]{--step:3}\n}\n.bp-market-stats{position:absolute;inset:auto 0 0;display:flex;align-items:center;gap:10px;padding:20px 10px 7px;color:var(--card-muted);font:500 12px/1.3 var(--card-font)}\n.bp-market-cover img:not([hidden])+.bp-market-stats{background:linear-gradient(transparent,#071424b8);color:white;text-shadow:0 1px 2px #0004}\n.bp-market-stats>span{display:flex;align-items:center;gap:4px;white-space:nowrap;overflow:hidden}\n.bp-market-stats .bp-market-size{flex:none;margin-inline-start:auto}\n@container market-cover (max-width:245px){\n  .bp-market-stats{gap:6px;padding:16px 7px 5px;font-size:11px}\n  .bp-market-stats:has(.bp-market-size) .bp-market-state:not(:first-child){display:none}\n  .bp-market-node{padding:7px;gap:6px;font-size:12px}\n}\n.bp-market-open>strong,.bp-library-title>strong{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;margin-top:8px;overflow:hidden;overflow-wrap:anywhere;font-size:15px;line-height:1.45;font-weight:600}\n.bp-market-byline{display:flex;align-items:baseline;gap:6px;margin-top:4px;font:12px/1.5 var(--card-font);color:var(--card-muted);white-space:nowrap}\n.bp-market-byline span{overflow:hidden;text-overflow:ellipsis}\n.bp-market-tags{display:flex;flex-wrap:wrap;align-items:baseline;gap:3px 9px;min-width:0;margin-top:5px;color:var(--market-muted,var(--bp-secondary))}\n.bp-market-tags :is(button,span){display:block;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis;background:none;border:0;color:inherit;padding:0;font:12px/1.5 var(--market-font,var(--bp-font-ui))}\n.bp-market-tags button{cursor:pointer}\n.bp-market-tags button:hover{text-decoration:underline;text-underline-offset:2px}\n.bp-market-more{display:block;cursor:pointer;margin:12px auto;padding:7px 15px;border:1px solid var(--market-rule);background:transparent;color:inherit;font:inherit}\n.bp-sheet-history code{overflow-wrap:anywhere;user-select:all;opacity:.8;font-size:11px;margin-inline-start:10px}\n.bp-market-byline button.bp-market-author,.bp-market-byline button.bp-market-author:hover:not(:disabled){\n  display:block;min-width:0;width:auto;height:auto;margin:0;padding:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;\n  border:0;border-radius:0;background:none;color:inherit;font:inherit;cursor:pointer\n}\n.bp-market-byline button.bp-market-author:hover:not(:disabled){color:var(--card-ink);text-decoration:underline;text-underline-offset:3px}\n.bp-market-work button:is(.bp-market-star,.bp-library-eye),.bp-market-work button:is(.bp-market-star,.bp-library-eye):is(:hover,:active):not(:disabled){\n  position:absolute;right:7px;top:7px;display:grid;place-items:center;width:28px;height:28px;min-height:0;padding:0;\n  background:#12191ec2;border:0;border-radius:5px;color:white;cursor:pointer;transition:opacity .15s\n}\n.bp-market-work .bp-market-star[aria-pressed=true] svg{fill:#ffda71;color:#ffda71}\n.bp-market-work button:focus-visible{outline:2px solid var(--card-ink);outline-offset:3px}\n@media(hover:hover) and (pointer:fine){\n  .bp-market-cover:hover{--preview-light:24%;--preview-opacity:1;--preview-wait:.08s}\n  .bp-market-work:not(:hover,:focus-within) :is(.bp-market-star,.bp-library-eye)[aria-pressed=false]{opacity:0}\n  .bp-market-open:hover .bp-market-cover:not(:has(.bpc-home-linework)) img{opacity:0;transition-delay:.55s}\n  .bp-market-open:hover>strong{color:color-mix(in srgb,var(--card-ink) 64%,#367de0)}\n}\n@media(prefers-reduced-motion:reduce){\n  .bp-market-cover img,.bp-market-work button:is(.bp-market-star,.bp-library-eye){transition:none}\n  .bp-market-cover:has(.bpc-home-linework)>:is(img,.bp-market-drawing){transition:none!important}\n}\n@container (max-width:1050px){.bp-market-tools .bp-market-search{margin-inline-start:0;max-width:none}}\n@container (max-width:510px){\n  .bp-market-tools{gap:6px;margin-bottom:12px}\n  .bp-market-tools .bp-market-tabs{column-gap:10px}\n  .bp-market-grid{grid-template-columns:repeat(auto-fill,minmax(min(100%,164px),1fr));row-gap:18px}\n  .bp-market-open>strong,.bp-library-title>strong{font-size:14px}\n  .bp-market-byline{gap:4px;font-size:11px}\n}\n@container market-bar (max-width:500px){\n  .bp-market-tools .bp-market-actions{order:1;flex:1 1 100%;justify-content:space-between;border-top:0;padding:0}\n}\n\n/* 个人库把直接使用和恢复放在卡片上，低频管理操作收在标题下的更多菜单。 */\n@container (min-width:1100px){\n  :is(.bpc-library,.bp-ms-page) .bp-market-tools .bp-market-count{position:static;clip-path:none;width:auto;height:auto}\n}\n.bp-library-work{display:flex;flex-direction:column}\n.bp-library-target{position:relative}\n.bp-library-target button.bp-market-open{position:static}\n.bp-library-target button.bp-market-open::after{content:\"\";position:absolute;inset:0}\n.bp-library-title{display:flex;align-items:flex-start;color:var(--card-ink);font-family:var(--card-font)}\n.bp-library-title>strong{min-width:0}\n.bp-library-target button.bp-market-open:hover+.bp-library-title>strong{color:color-mix(in srgb,var(--card-ink) 64%,#367de0)}\n.bp-library-work button.bp-library-unread,.bp-library-work button.bp-library-unread:is(:hover,:active):not(:disabled){\n  position:relative;display:grid;place-items:center;flex:0 0 24px;height:22px;min-height:0;margin:8px 0 0;padding:0;background:transparent;border:0;cursor:pointer\n}\n.bp-library-unread::before{content:\"\";width:6px;height:6px;border-radius:50%;background:#417ef2}\n.bp-library-unread:is(:focus-visible,:hover)::before{box-shadow:0 0 0 4px #4089f61c}\n.bp-library-work button.bp-library-eye,.bp-library-work button.bp-library-eye:is(:hover,:active):not(:disabled){right:auto;left:7px}\n.bp-library-work button.bp-library-eye[aria-pressed=mixed]{color:#ffda71}\n.bp-library-footer,.bp-library-actions{display:flex;align-items:center;gap:4px}\n.bp-library-footer{justify-content:space-between;margin-top:4px;min-height:28px}\n.bp-library-footer .bp-market-byline{min-width:0;margin:0;gap:0}\n.bp-library-footer .bp-market-byline span+span::before{content:'·';padding-inline:5px}\n.bp-library-footer .bp-market-byline span:first-child:not(:only-child){flex-shrink:0;max-width:72%}\n.bp-library-actions{flex:none}\n.bp-library-footer button{\n  box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;\n  height:28px;min-width:28px;padding:0 8px;border:none;border-radius:4px;background:transparent;\n  color:var(--card-ink);font:500 12px/1.4 var(--card-font);cursor:pointer\n}\n.bp-library-footer button.bp-library-use{background:color-mix(in srgb,var(--card-ink) 6%,var(--card-paper));padding-inline:11px;margin-inline-start:auto}\n.bp-library-footer button.bp-library-more{padding:0;color:var(--card-muted)}\n.bp-library-more svg{stroke-width:3.2;width:18px;height:18px}\n.bp-library-footer button:hover:not(:disabled),.bp-library-actions:has(:popover-open) .bp-library-more{background:color-mix(in srgb,var(--card-ink) 10%,var(--card-paper))}\n.bp-library-footer button.bp-library-use:hover:not(:disabled){background:var(--card-ink);color:var(--card-paper)}\n.bp-library-footer .bp-library-danger{color:var(--st-stop-ink,#b03832)}\n.bp-library-footer button:disabled{opacity:.5;cursor:default}\n.bp-library-menu{\n  box-sizing:border-box;width:min(220px,calc(100vw - 20px));max-height:min(340px,80vh);padding:5px;\n  background:var(--card-paper);border:1px solid color-mix(in srgb,var(--card-ink) 14%,transparent);\n  border-radius:7px;box-shadow:0 6px 24px #0002;color:var(--card-ink);font:12px/1.5 var(--card-font);\n  overflow:auto;overscroll-behavior:contain\n}\n@supports(position-area:bottom span-left){\n  .bp-library-menu{inset:auto;position-area:bottom span-left;position-try-fallbacks:flip-block,flip-inline,flip-block flip-inline;margin:4px 0}\n}\n.bp-library-menu button{width:100%;justify-content:start;height:32px}\n.bp-library-menu button:focus-visible{outline-offset:-1px}\n@container (max-width:510px){\n  .bp-library-footer .bp-market-byline span+span{display:none}\n  .bp-library-footer .bp-market-byline span:first-child:not(:only-child){max-width:100%}\n  .bp-library-footer button.bp-library-use{padding-inline:7px}\n  .bp-market-tools .bp-market-bar{row-gap:4px}\n}\n\n/* 工程图纸式详情。外层可以是画布全页，也可以是设置里的窄侧栏。 */\n.bp-sheet{\n  --sheet-ink:var(--market-ink,var(--bp-ink));--sheet-paper:var(--market-paper,var(--bp-surface));\n  --sheet-muted:var(--market-muted,var(--bp-secondary));--sheet-line:color-mix(in srgb,var(--sheet-ink) 17%,transparent);\n  --sheet-faint:color-mix(in srgb,var(--sheet-ink) 4%,transparent);\n  --sheet-columns:minmax(0,1.48fr) minmax(290px,1fr);--sheet-gap:clamp(24px,3.6cqi,36px);\n  container:market-sheet/inline-size;max-width:984px;margin-inline:auto;min-width:0;\n  color:var(--sheet-ink);font:13px/1.55 var(--market-font,var(--bp-font-ui,system-ui));overflow-wrap:anywhere;\n}\n.bp-sheet-top{display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid var(--sheet-line);padding-bottom:12px;font-size:12px}\n.bp-sheet .bp-sheet-top button,.bp-sheet .bp-sheet-meta button{\n  margin:0;flex:none;height:auto;padding:0;border:0;border-radius:0;background:none;color:inherit;font:inherit;cursor:pointer\n}\n.bp-sheet .bp-sheet-top button{font-weight:550}\n.bp-sheet :is(.bp-sheet-top,.bp-sheet-meta) button:hover:not(:disabled){color:inherit;background:none;text-decoration:underline;text-underline-offset:4px}\n.bp-sheet-hero{display:grid;grid-template-columns:var(--sheet-columns);gap:var(--sheet-gap);margin-block:22px 20px}\n.bp-sheet-gallery{min-width:0;align-self:start;padding:4px 6px;--tint:var(--sheet-muted);--card-paper:var(--sheet-paper);--card-ink:var(--sheet-ink)}\n.bp-sheet-frame{position:relative}\n.bp-sheet-frame::before{\n  content:'';position:absolute;inset:-8px;pointer-events:none;opacity:.45;\n  --cross:linear-gradient(currentColor,currentColor);\n  background:var(--cross) left top 4px,var(--cross) right top 4px,var(--cross) left bottom 4px,var(--cross) right bottom 4px,\n    var(--cross) left 4px top,var(--cross) right 4px top,var(--cross) left 4px bottom,var(--cross) right 4px bottom;\n  background-size:9px 1px,9px 1px,9px 1px,9px 1px,1px 9px,1px 9px,1px 9px,1px 9px;background-repeat:no-repeat\n}\n.bp-sheet-stage,.bp-sheet-rail button{\n  position:relative;display:grid;place-items:center;grid-template: minmax(0,1fr) / minmax(0,1fr);\n  background-color:var(--sheet-paper);background-image:linear-gradient(var(--sheet-faint) 1px,transparent 1px),linear-gradient(90deg,var(--sheet-faint) 1px,transparent 1px);background-size:18px 18px\n}\n.bp-sheet-stage{width:100%;min-width:0;aspect-ratio:16/9;min-height:200px;overflow:hidden;container-type:inline-size}\n.bp-sheet-stage:has(>.bpc-store-diagram-scroll,>.bp-market-node){aspect-ratio:2/1}\n.bp-sheet-stage>img,.bp-sheet-rail img{display:block;width:100%;height:100%;object-fit:contain;background:var(--sheet-paper)}\n.bp-sheet-stage>.bp-market-node{font-size:clamp(13px,2.7cqi,16px);padding:1em;gap:.75em;border-radius:0}\n.bp-sheet-stage>.bp-market-node .bp-node-store-symbol{width:1.6em;height:1.6em}\n.bp-sheet-rail{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:clamp(5px,1cqi,10px);margin-top:14px}\n.bp-sheet .bp-sheet-rail button{border:0;border-radius:0;height:auto;min-width:0;aspect-ratio:16/9;margin:0;padding:0;cursor:pointer;container-type:inline-size;color:inherit;box-shadow:inset 0 0 0 1px var(--sheet-line)}\n.bp-sheet-rail button[aria-pressed=true]::after{content:'';position:absolute;inset:auto 0 -5px;height:2px;background:#3265e8}\n.bp-sheet-rail button:not([aria-pressed])::after{content:'↓';position:absolute;right:3px;bottom:2px;color:var(--sheet-ink);font:13px/1 system-ui}\n.bp-sheet-rail button:hover{outline:1px solid var(--sheet-muted)}\n.bp-sheet-rail img{object-fit:cover}\n.bp-sheet-rail .bp-market-drawing{inset:6%;overflow:hidden}\n.bp-sheet-rail .bp-market-node{font-size:10cqi;padding:4cqi;gap:3cqi;border-radius:0}\n.bp-sheet-rail .bp-market-node .bp-node-store-symbol{width:14cqi;height:14cqi}\n.bp-sheet-info{display:flex;flex-direction:column;min-width:0;gap:8px;font-size:13px}\n.bp-sheet-info :is(h1,h2){font:600 clamp(21px,2.6cqi,26px)/1.26 var(--market-font,var(--bp-font-ui,system-ui));letter-spacing:-.015em;margin:0;color:inherit}\n.bp-sheet-meta,.bp-sheet-status{font-size:12px;color:var(--sheet-muted);font-variant-numeric:tabular-nums}\n.bp-sheet-meta{display:flex;align-items:baseline;gap:5px 12px;flex-wrap:wrap}\n.bp-sheet-meta b{color:var(--sheet-ink);margin-inline-end:6px}\n.bp-sheet .bp-sheet-meta .bp-market-author{display:inline;white-space:normal;overflow-wrap:anywhere;text-align:start}\n.bp-sheet .bp-sheet-meta .bp-sheet-like{display:inline-flex;align-items:center;gap:4px;min-height:20px}\n.bp-sheet-meta .bp-sheet-like[aria-pressed=true]{color:var(--sheet-ink)}\n.bp-sheet-like[aria-pressed=true] svg{fill:currentColor}\n.bp-sheet-links{display:flex;flex-wrap:wrap;gap:6px 20px}\n.bp-sheet .bp-sheet-links button,.bp-sheet .bp-sheet-links button:hover:not(:disabled){\n  display:inline-flex;align-items:baseline;gap:6px;min-width:0;max-width:100%;height:auto;margin:0;padding:1px 0;\n  background:none;border:0;border-radius:0;color:inherit;font:inherit;white-space:normal;overflow-wrap:anywhere;text-align:start;cursor:pointer\n}\n.bp-sheet .bp-sheet-links button:hover:not(:disabled){text-decoration:underline;text-underline-offset:4px}\n.bp-sheet-links :is(small,span){flex:none;color:var(--sheet-muted);font-size:11px}\n.bp-sheet-pitch{margin-block:12px 4px}\n.bp-sheet-pitch>small,.bp-sheet-info>small,.bp-sheet-hint{display:block;color:var(--sheet-muted);font-size:11.5px;line-height:17px}\n.bp-sheet-info .bp-sheet-summary{margin:4px 0 0;line-height:1.72;font-size:15px;white-space:pre-wrap;text-wrap:pretty}\n.bp-sheet-info .bp-sheet-fit{margin:0 0 5px;color:var(--sheet-muted);line-height:1.65;text-wrap:pretty}\n.bp-sheet-ready{margin-top:auto;padding-top:14px;display:grid;gap:5px}\n.bp-sheet-ready:empty{padding-top:0}\n.bp-sheet .bp-sheet-ready .bp-sheet-jump{\n  display:flex;align-items:center;justify-content:space-between;gap:8px;height:auto;text-align:start;min-width:0;\n  background:none;color:var(--sheet-muted);font:12px/1.6 var(--market-font,var(--bp-font-ui,system-ui));cursor:pointer;\n  border:none;border-top:1px solid var(--sheet-line);padding:10px 0 4px\n}\n.bp-sheet .bp-sheet-ready .bp-sheet-jump:hover:not(:disabled){background:none;color:var(--sheet-ink)}\n.bp-sheet-jump span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.bp-sheet-jump span:last-child{font-size:14px}\n.bp-sheet-spec{margin:0;display:grid;grid-template-columns:minmax(5.5em,auto) minmax(0,1fr);gap:6px 18px;font-size:12.5px;line-height:1.65}\n.bp-sheet-spec dt{color:var(--sheet-muted)}\n.bp-sheet-spec dd{margin:0;white-space:pre-line}\n.bp-sheet-actions{display:flex;align-items:center;gap:9px;padding:5px 0 4px}\n.bp-sheet .bp-sheet-actions button{\n  flex:1;display:flex;align-items:center;justify-content:center;gap:9px;min-width:0;padding:6px;\n  min-height:34px;height:auto;border:1px solid var(--sheet-line);border-radius:0;\n  font:500 13px/1.35 var(--market-font,var(--bp-font-ui,system-ui));background:none;color:inherit;cursor:pointer\n}\n.bp-sheet .bp-sheet-actions button:hover:not(:disabled){border-color:currentColor;background:var(--sheet-faint)}\n.bp-sheet .bp-sheet-actions button.is-primary{flex:1.45;background:var(--sheet-ink);border-color:var(--sheet-ink);color:var(--sheet-paper)}\n.bp-sheet .bp-sheet-actions button.is-primary:hover:not(:disabled){background:color-mix(in srgb,var(--sheet-ink) 84%,var(--sheet-paper));border-color:transparent}\n.bp-sheet-actions button.is-primary::after{content:'→';font-weight:400}\n.bp-sheet .bp-sheet-actions .bp-market-star{flex:0 0 30px;border-color:transparent;padding:0}\n.bp-sheet-actions .bp-market-star svg{width:17px;height:17px}\n.bp-sheet-actions .bp-market-star[aria-pressed=true] svg{fill:currentColor}\n.bp-sheet button:disabled{opacity:.58;cursor:default}\n.bp-sheet-rows{display:grid;grid-template-columns:var(--sheet-columns);column-gap:var(--sheet-gap)}\n.bp-sheet-row{grid-column:1/-1;min-width:0;border-top:1px solid var(--sheet-line);padding:17px 0 19px}\n.bp-sheet-row:focus{outline:none}\n.bp-sheet-row:focus-visible>h3{color:var(--sheet-ink);text-decoration:underline;text-underline-offset:4px}\n.bp-sheet-row>h3{display:flex;align-items:baseline;gap:10px;font:600 14px/20px var(--market-font,var(--bp-font-ui,system-ui));margin:0 0 11px}\n.bp-sheet-row>h3>span,.bp-sheet-history time{color:var(--sheet-muted);font:400 11px/1.5 var(--market-font,var(--bp-font-ui,system-ui));font-variant-numeric:tabular-nums}\n.bp-sheet-body{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;font-size:12.5px;line-height:1.65;user-select:text}\n.bp-sheet-body p{margin:3px 0 0;white-space:pre-wrap}\n.bp-sheet-body b{font-weight:550;color:var(--sheet-ink)}\n.bp-sheet-notes{display:grid;gap:10px}\n.bp-sheet-notes p,.bp-sheet-reviews .bp-sheet-body{color:var(--sheet-muted)}\n.bp-sheet-row:is(.bp-sheet-reviews,.bp-sheet-history){grid-column:auto}\n.bp-sheet-history time{margin-inline-start:14px}\n.bp-sheet-version{font:12px/1.5 ui-monospace,Menlo,monospace}\n.bp-sheet button:focus-visible{outline:2px solid #3265e8;outline-offset:2px}\n.bp-sheet-article{display:grid;gap:18px var(--sheet-gap);font-size:13.5px;line-height:1.85}\n.bp-sheet-copy{display:grid;gap:12px;align-content:start;max-width:76ch}\n.bp-sheet-copy:empty{display:none}\n.bp-sheet-copy>p{margin:0}\n.bp-sheet-article figure{margin:0;grid-column:1/-1}\n.bp-sheet-article figure img{display:block;max-width:100%;max-height:75vh;margin:0 auto}\n.bp-sheet-article figcaption{color:var(--sheet-muted);font-size:12px;margin-top:6px;text-align:center}\n.bp-sheet-notes{font-size:12.5px;line-height:1.65;align-content:start}\n.bp-sheet-diagram{display:grid;grid-template-columns:var(--sheet-columns);gap:var(--sheet-gap)}\n.bp-sheet-diagram .bpc-store-diagram-scroll{height:clamp(220px,30cqi,340px);background-color:var(--sheet-faint);\n  background-image:linear-gradient(var(--sheet-faint) 1px,transparent 1px),linear-gradient(90deg,var(--sheet-faint) 1px,transparent 1px);background-size:18px 18px}\n.bp-sheet-related .bp-market-grid{grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;padding-bottom:0}\n.bp-sheet-related .bp-market-open>strong{font-size:13px}\n.bp-sheet-related .bp-market-cover{border-radius:2px}\n@container market-sheet (min-width:761px){\n  .bp-sheet-article:has(.bp-sheet-copy:not(:empty)+.bp-sheet-notes){grid-template-columns:var(--sheet-columns)}\n}\n@container market-sheet (max-width:760px){\n  .bp-sheet-hero,.bp-sheet-rows,.bp-sheet-diagram{grid-template-columns:minmax(0,1fr)}\n  .bp-sheet-diagram{gap:10px}\n  .bp-sheet-related .bp-market-grid{grid-template-columns:repeat(2,minmax(0,1fr))}\n  .bp-sheet-pitch{margin-block:4px}\n  .bp-sheet-ready{padding-top:4px}\n  .bp-sheet-hero{gap:18px;margin-block:18px 14px}\n  .bp-sheet-spec{gap:5px 12px}\n  .bp-sheet-stage{min-height:0}\n  .bp-sheet-stage:has(.bpc-store-diagram-scroll){min-height:180px}\n  .bp-sheet-row{padding:14px 0}\n}\n\n@container market-sheet (max-width:360px){\n  .bp-sheet-related .bp-market-grid{grid-template-columns:minmax(0,1fr)}\n}\n\n/* 空白时与更新记录并排。有评价时，给正文和回复留出一整行。 */\n.bp-sheet-row.bp-sheet-reviews:has(.bp-rv-controls),\n.bp-sheet-reviews:has(.bp-rv-controls)+.bp-sheet-history{grid-column:1/-1}\n.bp-reviews{\n  --rv-error:color-mix(in srgb,var(--sheet-ink) 39%,#d85c42);\n  --rv-font:var(--market-font,var(--bp-font-ui,system-ui));\n  container:reviews/inline-size;min-width:0;outline:none;scroll-margin-top:12px;font-variant-numeric:tabular-nums\n}\n.bp-reviews *{box-sizing:border-box}\n.bp-reviews :is(.bp-rv-summary,.bp-rv-line,.bp-rv-by,.bp-rv-actions,.bp-rv-pager,.bp-rv-controls){\n  display:flex;align-items:center;flex-wrap:wrap;gap:5px 10px;min-width:0\n}\n.bp-reviews .bp-rv-summary{justify-content:space-between;gap:10px 16px}\n.bp-reviews .bp-rv-controls{gap:5px}\n.bp-reviews .bp-rv-summary:has(.bp-rv-controls){margin-bottom:10px}\n.bp-reviews .bp-rv-end{margin-inline-start:auto}\n.bp-reviews .bp-rv-end:empty{display:none}\n.bp-reviews .bp-rv-actions,.bp-reviews .bp-rv-by,.bp-reviews .bp-rv-controls,.bp-reviews .bp-rv-pager{font-size:12px}\n.bp-reviews .bp-rv-by{gap:2px 9px}\n.bp-rv-by bdi{color:var(--sheet-ink);font-weight:550}\n.bp-rv-author{padding:0 5px;color:var(--sheet-ink);background:var(--sheet-faint);border:1px solid var(--sheet-line);font-size:11px}\n.bp-reviews .bp-rv-line{gap:4px 7px}\n.bp-reviews .bp-rv-actions{gap:4px 12px;margin:5px 0 0 -5px}\n.bp-reviews .bp-rv-pager{justify-content:center;padding:10px 0 0;gap:16px}\n.bp-rv-item{margin:0;padding:15px 0 12px;border-top:1px solid var(--sheet-line)}\n.bp-rv-item:last-child{padding-bottom:0}\n.bp-rv-text{max-width:82ch;margin-top:6px;font-size:13px;color:var(--sheet-ink);line-height:1.78}\n.bp-rv-text[tabindex=\"-1\"]:focus{outline:none;box-shadow:-6px 0 var(--sheet-paper),-8px 0 #477ee8}\n.bp-rv-replies{padding-inline-start:14px;border-inline-start:2px solid var(--sheet-line);margin-block:8px 4px}\n.bp-rv-reply+.bp-rv-reply{margin-top:12px}\n.bp-rv-reply .bp-rv-text{margin:0;font-size:12.5px}\n.bp-sheet .bp-reviews :is(button,select){\n  display:inline-flex;align-items:center;justify-content:center;gap:5px;min-width:0;min-height:27px;max-width:100%;\n  height:auto;padding:3px 5px;margin:0;background:transparent;border:1px solid transparent;border-radius:3px;\n  font:500 12px/1.45 var(--rv-font);color:var(--sheet-muted);cursor:pointer;box-shadow:none;white-space:normal\n}\n.bp-sheet .bp-reviews select{color:var(--sheet-ink);background:var(--sheet-paper);border-color:var(--sheet-line);font-weight:400}\n.bp-sheet .bp-reviews :is(button,select):hover:not(:disabled){color:var(--sheet-ink);background:var(--sheet-faint)}\n.bp-sheet .bp-reviews :is(button,select,input,textarea):focus-visible{outline:2px solid #3265e8;outline-offset:2px}\n.bp-sheet .bp-reviews button.bp-rv-outline{border-color:var(--sheet-line);color:var(--sheet-ink);padding-inline:12px}\n.bp-sheet .bp-reviews button.bp-rv-primary{padding:6px 14px;background:var(--sheet-ink);color:var(--sheet-paper)}\n.bp-sheet .bp-reviews button.bp-rv-primary:hover:not(:disabled){color:var(--sheet-paper);background:color-mix(in srgb,var(--sheet-ink) 83%,var(--sheet-paper))}\n.bp-sheet .bp-reviews button[aria-pressed=true]{color:var(--sheet-ink);border-color:currentColor;background:var(--sheet-faint)}\n.bp-sheet .bp-reviews button.bp-rv-like[aria-pressed=true]{border-color:transparent;background:none}\n.bp-rv-like[aria-pressed=true] svg{fill:currentColor}\n.bp-reviews [role=alert]{color:var(--rv-error)}\n.bp-reviews svg{display:block;flex:none}\n.bp-reviews [role=alert],.bp-reviews [role=status]{display:block;margin-block:8px}\n.bp-reviews [role=alert] button{margin-inline-start:8px}\n.bp-sheet dialog.bp-rv-dialog{\n  position:fixed;inset:0;width:min(452px,calc(100vw - 28px));max-height:calc(100dvh - 36px);overflow:auto;\n  margin:auto;padding:0;background:var(--sheet-paper);color:var(--sheet-ink);border:1px solid var(--sheet-line);\n  box-shadow:0 12px 50px #0002;border-radius:6px;overscroll-behavior:contain;font:13px/1.6 var(--rv-font)\n}\n.bp-rv-dialog::backdrop{background:#12172048}\n.bp-rv-dialog :is(header,footer){display:flex;gap:8px 14px;align-items:baseline;flex-wrap:wrap;margin:0;padding:13px 18px}\n.bp-rv-dialog header{border-bottom:1px solid var(--sheet-line)}\n.bp-rv-dialog header strong{font-size:15px}\n.bp-rv-dialog footer{justify-content:flex-end;border-top:1px solid var(--sheet-line)}\n.bp-rv-dialog :is(header span,.bp-rv-line,.bp-rv-form>span){color:var(--sheet-muted);font-size:12px}\n.bp-rv-dialog .bp-rv-form{padding:16px 18px;display:grid;gap:12px;grid-template-columns:minmax(0,1fr)}\n.bp-rv-dialog blockquote{max-height:30vh;overflow:auto;margin:0;padding:8px 12px;white-space:pre-wrap;background:var(--sheet-faint);user-select:text}\n.bp-rv-form label{display:flex;gap:8px;flex-wrap:wrap;align-items:center}\n.bp-sheet .bp-rv-form :is(textarea,input){\n  padding:8px 10px;border:1px solid var(--sheet-line);border-radius:3px;\n  background:var(--sheet-paper);color:var(--sheet-ink);font:13px/1.65 var(--rv-font);margin:0;resize:vertical;min-width:0\n}\n.bp-sheet .bp-rv-form textarea{width:100%;height:auto;min-height:84px;max-height:40vh}\n.bp-sheet .bp-rv-form input{padding:4px 7px;max-width:100%;width:165px}\n.bp-rv-dialog [role=alert]{padding-inline:18px}\n@container reviews (max-width:470px){\n  .bp-reviews .bp-rv-by{gap:2px 6px}\n  .bp-reviews .bp-rv-actions{column-gap:6px}\n  .bp-reviews .bp-rv-replies{padding-inline-start:9px}\n}\n\n.bp-shelves{margin:0 0 14px;gap:12px}\n.bp-shelves button{font-size:12px}\n.bp-folders,.bp-filed{color:var(--market-ink,#222);background:var(--market-paper,#fff);border:1px solid var(--market-line,#ccc);box-shadow:0 8px 30px #0001;font-size:13px}\n.bp-folders{width:min(320px,90vw);padding:16px;max-height:70vh;overflow:auto;margin:auto}\n.bp-folders::backdrop{background:#10182024}\n.bp-folders :is(header,footer,form,div),.bp-filed{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:34px}\n.bp-folders header{font-weight:600;border-bottom:1px solid var(--market-line,#ddd);margin-bottom:6px}\n.bp-folders label{flex:1;cursor:pointer;overflow-wrap:anywhere}\n.bp-folders input[type=checkbox]{accent-color:currentColor;margin-right:10px}\n.bp-folders form input{min-width:0;flex:1;padding:6px;background:transparent;border:1px solid var(--market-line,#ccc);color:inherit}\n.bp-folders button,.bp-filed button{background:none;color:inherit;border:0;font:inherit;cursor:pointer;padding:5px}\n.bp-folders footer{margin-top:12px}\n.bp-folders footer button:last-child{margin-left:auto;background:var(--market-ink,#181818);color:var(--market-paper,#fff);padding:6px 14px}\n.bp-filed{position:fixed;bottom:32px;left:50%;transform:translateX(-50%);padding:5px 12px;z-index:50}\n.bp-filed button{text-decoration:underline}\n.bp-fork{display:flex;flex:1;align-items:stretch}\n.bp-fork select{width:26px;color:inherit;background:transparent;border:1px solid var(--sheet-line,#ddd);border-left:0;appearance:none;text-align:center;cursor:pointer}\n.bp-library-filter{background:transparent;color:var(--market-muted);font:inherit;border:0;max-width:115px;cursor:pointer}\n.bp-library-filter:focus-visible{outline:1px solid currentColor}\n }\n/* 编辑器内的操作保持紧凑，完整管理界面挂在布局层的原生对话框中。 */\n.bp-rev{display:flex;align-items:center;min-width:0;color:var(--bp-ink);font:12px/1.5 var(--bp-font-ui,system-ui)}\n.bp-rev button{display:inline-flex;align-items:center;min-height:28px;margin:0;padding:4px 9px;background:transparent;color:inherit;font:inherit;border:0;white-space:nowrap;cursor:pointer}\n.bp-rev button:hover:not(:disabled){background:var(--bp-hover)}\n.bp-rev [role=alert]{color:var(--st-stop-ink,#ab3828);white-space:normal}\n.bp-tsave-float{max-width:calc(100vw - 32px);flex-wrap:wrap;justify-content:flex-end}\n.bp-tsave-float>.bp-rev{border-inline:1px solid var(--bp-line)}\n.bp-tsave-float .bp-rev>button{padding-inline:13px}\n.bp-ms-foot{position:relative;flex-wrap:wrap;container-type:normal}\n.bp-ms-foot>.bp-rev{margin-inline-end:auto}\n.bp-ms-foot:has(.bp-rev)>.bp-ms-note{flex-basis:100%;margin:0}\n@media(max-width:510px){.bp-tsave-float>button,.bp-tsave-float .bp-rev>button{padding-inline:7px}}\n\n.bp-cover-field{margin:8px 0 12px;min-width:0;line-height:1.5}\n.bp-cover-field input[type=file][hidden]{display:none}\n.bp-cover-field button.bp-cover-picker{\n  position:relative;display:grid;place-items:center;width:100%;height:auto;aspect-ratio:16/9;box-sizing:border-box;\n  padding:0;overflow:hidden;cursor:pointer;border:1px dashed var(--bp-control,#aaa);background:var(--bp-soft,#f5f6f7);\n  font:500 13px/1.4 var(--bp-font-ui,system-ui);color:var(--bp-ink,#222)\n}\n.bp-cover-field button.bp-cover-picker:hover{border-color:currentColor}\n.bp-cover-picker img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}\n.bp-cover-picker span{position:relative;display:flex;align-items:center;gap:6px}\n.bp-cover-picker img+span{position:absolute;right:8px;bottom:8px;padding:4px 8px;color:white;background:#111a;border-radius:3px;font-size:12px}\n.bp-cover-hint{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px;margin-top:6px}\n.bp-cover-field :is(.bp-cover-hint,small){color:var(--bp-secondary,#676e78);font-size:11px}\n.bp-cover-field .bp-cover-hint button{padding:0;border:0;min-height:0;height:auto;background:none;text-decoration:underline;text-underline-offset:3px;font-size:12px}\n.bp-cover-strip{display:flex;gap:6px;margin-top:6px}\n.bp-cover-field .bp-cover-strip button{position:relative;min-width:0;flex:1;max-width:110px;height:46px;padding:0;border:1px solid var(--bp-control,#aaa);background:none;font-size:11px;cursor:pointer}\n.bp-cover-strip img{display:block;width:100%;height:100%;object-fit:cover}\n.bp-cover-strip span{position:absolute;right:0;top:0;color:white;background:#111b;width:18px;line-height:18px;font-size:14px}\n\n.bp-cover-field .bp-cover-story{display:grid;gap:5px;margin:12px 0 6px;font-size:12px}\n.bp-cover-field .bp-cover-caption{display:flex;align-items:center;gap:7px;margin:6px 0}\n.bp-cover-caption img{width:44px;height:30px;object-fit:cover}\n.bp-cover-field :is(.bp-cover-story textarea,.bp-cover-caption input){flex:1;min-width:0;width:100%;box-sizing:border-box;margin:0;padding:6px 8px;resize:vertical;border:1px solid var(--bp-control,#ccc);border-radius:0;background:var(--bp-surface,#fff);color:var(--bp-ink,#171717);font:12px/1.6 var(--bp-font-ui,system-ui)}\n\ndialog.bp-editions{\n  --ed-line:var(--bp-line,#dedfe1);--ed-tint:var(--bp-soft,#f5f6f7);--ed-bg:var(--bp-surface,#fff);\n  --ed-ink:var(--bp-ink,#181a1d);--ed-mute:var(--bp-secondary,#65696e);\n  width:min(640px,96vw);max-width:100vw;max-height:93dvh;margin:auto;padding:0;border:1px solid var(--ed-line);\n  color:var(--ed-ink);background:var(--ed-bg);font:13px/1.55 var(--bp-font-ui,system-ui);\n  box-shadow:0 12px 54px #0002;overflow-wrap:anywhere;text-align:start;-webkit-app-region:no-drag;\n}\ndialog.bp-editions[open]{display:flex;flex-direction:column}\ndialog.bp-editions::backdrop{background:rgba(24,26,29,.25)}\n.bp-editions *{box-sizing:border-box;min-width:0}\n.bp-editions :is(input,select,textarea,button){color:inherit;font:inherit;border-radius:3px}\n.bp-editions :is(input:not([type=checkbox]),select,textarea){display:block;width:100%;border:1px solid var(--bp-control,#cdd0d4);padding:6px 8px;background:var(--ed-bg);margin-block:5px;resize:vertical}\n.bp-editions button{border:1px solid transparent;background:transparent;cursor:pointer;padding:5px 9px;min-height:29px;white-space:normal}\n.bp-editions button:hover:not(:disabled),.bp-editions [aria-pressed=true]{background:var(--ed-tint)}\n.bp-editions button:disabled{opacity:.5;cursor:default}\n.bp-editions button.is-action,.bp-editions button.is-action:hover:not(:disabled){color:var(--ed-bg);background:var(--ed-ink);padding-inline:14px}\n.bp-editions :is(button,input,textarea,select):focus-visible{outline:2px solid #2f6feb;outline-offset:-2px}\n.bp-editions :is(p,small){font-size:12px;color:var(--ed-mute);margin:0}\n.bp-editions [role=alert],.bp-editions button.is-danger{color:var(--st-stop-ink,#ab3828)}\n.bp-editions>[role=alert]{padding:8px 20px}\n.bp-editions>header,.bp-editions footer,.bp-ed-row,.bp-ed-doc section>div{display:flex;gap:8px;align-items:center;flex-wrap:wrap}\n.bp-editions>header{border-bottom:1px solid var(--ed-line);padding:9px 14px 9px 22px;flex:none;font-size:14px}\n.bp-editions>header>strong,.bp-ed-row>:first-child,.bp-ed-doc section>div>b{margin-inline-end:auto}\n.bp-editions>header button{font:18px/1 system-ui}\n.bp-editions footer{justify-content:flex-end;padding:14px 18px;border-top:1px solid var(--ed-line)}\n.bp-editions footer button:not(.is-action){border-color:var(--ed-line)}\n.bp-editions .bp-ed-mask{position:absolute;inset:0;display:grid;place-items:center;background:#13182038;z-index:5}\n.bp-ed-mask>form{width:min(352px,92vw);padding:20px;background:var(--ed-bg);color:var(--ed-ink);box-shadow:0 5px 28px #0002}\n.bp-ed-mask>form>:nth-child(2){margin-block:14px}\n.bp-ed-mask footer{border:0;padding:7px 0 0}\ndialog.bp-editions.is-history{height:93dvh;width:min(1460px,96vw)}\n.bp-ed-split{flex:1;display:grid;grid-template-columns:minmax(0,1fr) min(300px,32vw);min-height:0}\n.bp-ed-split>aside,.bp-ed-read{min-height:0;display:flex;flex-direction:column;overflow:hidden}\n.bp-ed-split>aside{border-inline-start:1px solid var(--ed-line)}\n.bp-ed-read>.bp-ed-row,.bp-ed-split nav{padding:9px 15px;border-bottom:1px solid var(--ed-line);min-height:51px}\n.bp-ed-read>.bp-ed-row label{display:flex;gap:4px;align-items:center;color:var(--ed-mute);font-size:12px}\n.bp-ed-timeline{overflow:auto;flex:1;padding:10px}\n.bp-ed-timeline>button{position:relative;text-align:start;width:100%;display:grid;gap:3px;padding:12px 12px 12px 28px}\n.bp-ed-timeline>button::before{content:\"\";position:absolute;top:19px;left:11px;width:6px;height:6px;border:1px solid var(--ed-mute);border-radius:50%}\n.bp-ed-timeline>[aria-pressed=true]::before{background:var(--ed-ink);border-color:transparent}\n.bp-ed-timeline>p{padding:16px}\n.bp-ed-doc{padding:6px clamp(18px,4vw,64px) 22px;overflow:auto;flex:1;user-select:text;-webkit-user-select:text}\n.bp-ed-doc section{padding:16px 0;border-bottom:1px solid var(--ed-line)}\n.bp-ed-doc pre{font:13px/1.8 var(--bp-font-ui,system-ui);white-space:pre-wrap;overflow-wrap:anywhere;margin:7px 0 0}\n.bp-ed-doc pre[data-old],.bp-ed-doc pre[data-new]{padding:6px 10px;border-inline-start:2px solid #be7756;background:#bd60200d}\n.bp-ed-doc pre[data-new]{border-color:#388065;background:#3590640c}\n.bp-ed-map{position:relative;flex:1;min-height:128px;background-color:var(--ed-bg);background-image:linear-gradient(90deg,#8881 1px,transparent 1px),linear-gradient(#8881 1px,transparent 1px);background-size:18px 18px}\n.bp-ed-scroll{position:absolute;inset:0;display:flex;overflow:auto;overscroll-behavior:contain}\n.bp-ed-zoom{display:flex;position:absolute;right:10px;bottom:10px;background:var(--ed-bg);z-index:1;border:1px solid var(--ed-line)}\n.bp-ed-scroll svg{color:var(--ed-mute);opacity:.65}\n.bp-ed-scroll button{position:absolute;display:grid;text-align:left;background:var(--ed-bg);border:1px solid var(--bp-control,#ccc);border-inline-start-width:4px;border-radius:0;line-height:1.4}\n.bp-ed-scroll button[aria-pressed=true]{outline:2px solid var(--ed-ink);outline-offset:-1px}\n.bp-ed-scroll button>*{text-overflow:ellipsis;overflow:hidden;white-space:nowrap}\n.bp-ed-scroll button[data-change=added]{border-inline-start-color:#278464}\n.bp-ed-scroll button[data-change=removed]{border-inline-start-color:#b75e4b}\n.bp-ed-scroll button[data-change=changed]{border-inline-start-color:#4675a2}\n.bp-ed-inspector{border-top:1px solid var(--ed-line);max-height:36%;overflow:auto;padding:12px 24px}\n.bp-ed-inspector .bp-ed-doc{padding:0}\n.bp-ed-inspector section{padding:8px 0;border:0}\n@media(max-width:700px){\n  .bp-ed-split{grid-template-columns:1fr;grid-template-rows:1fr min(34dvh,270px)}\n  .bp-ed-split>aside{border:0;border-top:1px solid var(--ed-line)}\n  .bp-ed-read>.bp-ed-row,.bp-ed-split nav{font-size:12px;padding:4px 8px;min-height:0}\n  .bp-ed-split footer{padding:6px}\n  .bp-ed-inspector{padding:8px 10px}\n}\n\n.bp-editions>.bp-ed-content{overflow:auto;padding:0 22px 18px;overscroll-behavior:contain}\n.bp-ed-content>section{padding:18px 0}\n.bp-ed-content>section+section{border-top:1px solid var(--ed-line)}\n.bp-ed-content h2{font-size:18px;line-height:1.4;margin:0}\n.bp-ed-content section p{margin-top:8px}\n.bp-ed-content section .bp-ed-row+small{display:block;margin-top:3px}\n.bp-ed-content label{display:block;margin-top:10px;font-size:12px}\n.bp-ed-content label:first-child{margin-top:0}\n.bp-ed-content label:has(input[type=checkbox]){display:flex;align-items:center;gap:6px}\n.bp-ed-content input[type=checkbox]{margin:0}\n.bp-ed-content ul{padding-inline-start:18px;color:var(--ed-mute);font-size:12px}\n.bp-editions footer .is-danger,.bp-editions footer button:first-child:nth-last-child(3){margin-inline-end:auto}\n.bp-editions footer .is-danger{border-color:transparent!important}\n.bp-editions>[role=status]{background:var(--ed-tint);padding:7px 22px}\n.bp-ed-entry{display:grid;grid-template-columns:5em 7.5em 1fr;padding-top:10px;font-size:12px}\n.bp-ed-fields{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:20px}\n.bp-ed-fields>.bp-cover-field{margin:0}\n.bp-ed-content .bp-cover-caption input{width:0}\n.bp-ed-content .bp-cover-field:only-child{grid-column:1/-1;max-width:360px;margin:auto}\ndialog.bp-editions.is-market{width:min(1032px,96vw)}\n.bp-ed-market{overflow:auto;padding:0 24px 20px;container-type:inline-size;--market-font:var(--bp-font-ui,system-ui);--market-ink:var(--ed-ink);--market-muted:var(--ed-mute);--market-paper:var(--ed-bg)}\n.bp-ed-market .bp-sheet-stage>.bp-ed-map{width:100%;height:100%}\n.bp-ed-market .bp-sheet-diagram>.bp-ed-map{grid-column:1/-1;height:clamp(200px,32cqi,360px)}\n.bp-ed-market .bp-sheet-rail .bp-market-drawing>svg{width:48%;height:48%}\n.bp-ed-market .bp-sheet-rail .bp-market-node{font-size:9px}\n@media(max-width:620px){.bp-ed-fields{grid-template-columns:1fr;gap:12px}.bp-editions>.bp-ed-content{padding-inline:14px}}\n.bp-ed-review select{max-width:100%;margin-top:8px;padding:4px 6px;color:inherit;font:inherit;background:var(--ed-bg);border:1px solid var(--ed-line)}\n.bp-ed-review pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:30dvh;overflow:auto;padding:10px;background:var(--ed-tint);font:13px/1.6 var(--bp-font-ui,system-ui)}\n\n/* API 快接：卡片随内容撑高，状态行对齐；窄栏自动减少列数。 */\n.bpa-quick{margin:10px 14px 4px}\n.bpm-page h3{display:flex;align-items:baseline;gap:8px;margin:0 0 8px;font:600 12px/1.4 var(--bp-font-ui,inherit);color:var(--bp-ink)}\n.bpm-page h3 small{font-weight:400;font-size:11px;color:var(--bp-secondary)}\n.bpm-page .bpa-list-title{margin:16px 14px 6px}\n.bpm-page .bpa-list-title+.bp-sk-filters{margin:0 14px 6px}\n.bpa-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,150px),1fr));gap:6px}\n.bps-page .bpa-card{box-sizing:border-box;display:grid;grid-template-rows:auto 1fr auto;align-content:start;gap:4px;min-width:0;height:auto;min-height:78px;margin:0;padding:8px 10px;border:1px solid var(--bp-control);border-radius:0;background:var(--bp-surface);color:var(--bp-ink);text-align:left;font:inherit;cursor:pointer}\n.bps-page .bpa-card:hover:not(:disabled){border-color:var(--bp-ink);background:var(--bp-surface)}\n.bps-page .bpa-card[aria-expanded=true]{border-color:var(--bp-ink);box-shadow:inset 0 0 0 1px var(--bp-ink)}\n.bpa-card strong{min-width:0;font-size:12.5px;font-weight:600;line-height:1.4;overflow-wrap:anywhere}\n.bpa-card span{min-width:0;overflow-wrap:anywhere;font-size:11px;line-height:1.4;color:var(--bp-secondary)}\n.bpa-card em{display:inline-flex;align-items:center;gap:5px;margin-top:2px;font:normal 10.5px/1.4 var(--bp-font-ui,inherit);color:var(--bp-secondary)}\n.bpa-card em i{flex:none;width:7px;height:7px;border:1px solid var(--bp-control);background:var(--bp-surface)}\n.bpa-card[data-state=ready] em{color:var(--bp-ink)}\n.bpa-card[data-state=ready] em i{border-color:var(--bp-ink);background:var(--bp-ink)}\n.bpa-card[data-state=warn] em i{border-color:var(--bp-ink);background:linear-gradient(135deg,var(--bp-ink) 50%,var(--bp-surface) 50%)}\n.bpa-open{min-width:0;margin-top:10px;padding:10px 12px 12px;border:1px solid var(--bp-ink)}\n.bpa-open-title{margin:0 0 8px;font-weight:600;font-size:12px}\n.bpa-form{display:grid;gap:10px}\n.bpa-form label{display:grid;gap:4px}\n.bpa-form label>span{display:flex;align-items:baseline;gap:8px;font-size:11px;color:var(--bp-secondary)}\n.bpa-form :is(input:not([type=checkbox]),select){box-sizing:border-box;width:100%;min-width:0;height:30px;padding:0 8px;border:1px solid var(--bp-control);border-radius:0;background:var(--bp-surface);color:var(--bp-ink);font:inherit}\n.bpa-form :is(input,select):focus{outline:0;border-color:var(--bp-ink)}\n.bps-page .bpa-link{height:auto;margin:0 0 0 auto;padding:0;border:0;background:none;color:var(--bp-ink);font:500 11px/1.4 var(--bp-font-ui,inherit);text-decoration:underline;text-underline-offset:2px;cursor:pointer}\n.bps-page .bpa-link:hover:not(:disabled){background:none}\n.bpa-picks{max-height:180px;overflow:auto;margin:4px 0 0;padding:4px 8px;border:1px solid var(--bp-line);list-style:none}\n.bpa-picks label{display:flex;align-items:center;gap:6px;padding:2px 0;font-size:11.5px;color:var(--bp-ink)}\n.bpa-form .bpa-check{display:flex;align-items:center;gap:6px;font-size:11.5px;color:var(--bp-ink)}\n.bpa-result p{margin:0;overflow-wrap:anywhere;font-size:11.5px;line-height:1.5;color:var(--st-stop-ink,#a33)}\n.bpa-result p[data-ok]{color:var(--bp-ink)}\n.bpa-foot{display:flex;justify-content:flex-end}\n\n.bpm-page .bp-sk-heading>div:first-child{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px 10px;min-width:0}\n.bpm-page .bp-sk-heading .bps-lede{flex:none}\n.bpm-page .bp-sk-top{flex:none}\n.bpm-page .bpa-card:focus-visible{outline-offset:2px}\n.bpa-member{min-width:0}\n.bpa-member>.bpa-card{width:100%}\n.bpa-member:has(>.bpa-card[aria-expanded=true]){grid-column:1/-1}\n.bpa-member>.bpa-open{margin-top:0;border-top:0;overflow-wrap:anywhere;font-size:12px;line-height:1.55}\n.bpa-member .bp-sk-actions{flex-wrap:wrap}\n.bpa-member summary{cursor:pointer;color:var(--bp-secondary)}\n"; if (!tag.isConnected) document.head.appendChild(tag); }
