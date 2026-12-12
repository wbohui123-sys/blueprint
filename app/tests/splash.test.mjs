import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import config from '../electron-builder.cjs'

const main = readFileSync(new URL('../desktop/main.cjs', import.meta.url), 'utf8')
const page = readFileSync(new URL('../desktop/splash.html', import.meta.url), 'utf8')

test('启动页随包分发，只有 Logo 和一句话，不跑脚本', () => {
  assert.ok(config.files.includes('desktop/**'))
  assert.ok(main.includes("loadFile(join(__dirname, 'splash.html'))"))
  assert.ok(page.includes('一张蓝图，掌控全局'))
  assert.match(page, /script-src 'none'/)
  assert.doesNotMatch(page, /<script|<a\s|<button|<progress|<input/i)
})

test('启动页窗口不能跳转、不能开窗、不带 preload；主窗口画好或启动失败时关掉', () => {
  const splash = main.slice(main.indexOf('function showSplash()'), main.indexOf('function focusSplash()'))
  assert.match(splash, /contextIsolation: true, sandbox: true/)
  assert.match(splash, /nodeIntegration: false/)
  assert.doesNotMatch(splash, /preload/)
  assert.ok(splash.includes("on('will-navigate', event => event.preventDefault())"))
  assert.ok(splash.includes("setWindowOpenHandler(() => ({ action: 'deny' }))"))
  assert.ok(main.includes("window.once('ready-to-show', () => { window.show(); closeSplash() })"))
  const fail = main.slice(main.indexOf('function fail('))
  assert.ok(fail.indexOf('closeSplash()') >= 0 && fail.indexOf('closeSplash()') < fail.indexOf('dialog.showErrorBox'))
  assert.ok(main.indexOf('showSplash()', main.indexOf('async function start()')) < main.indexOf('spawn(node'))
})
