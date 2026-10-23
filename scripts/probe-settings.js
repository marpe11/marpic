// End-to-end probe for the Preferences window: boots the REAL compiled app
// (tray, watcher, IPC handlers, global shortcuts) with an isolated userData,
// then opens the settings renderer with the real preload and drives the UI:
//   1. history limit input → settings:set → DB + eviction of oldest clippings
//   2. shortcut recorder → settings:set → globalShortcut re-registered
//   3. login button stays disabled
// Saves a screenshot to /tmp/marpic-settings.png at the end.
const { app, BrowserWindow, globalShortcut } = require('electron')
const { rmSync, writeFileSync, mkdirSync } = require('node:fs')
const { join } = require('node:path')
const Database = require('better-sqlite3')

const userData = '/tmp/marpic-probe-settings'
rmSync(userData, { recursive: true, force: true })
mkdirSync(userData, { recursive: true })
app.setPath('userData', userData)

// Boot the real app bundle (registers IPC handlers on whenReady, before ours).
require('../out/main/index.js')

const dbPath = join(userData, 'marpic.db')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let failures = 0
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`)
  if (!ok) failures += 1
}

app.whenReady().then(async () => {
  await sleep(500) // let the bundle's whenReady finish (db, ipc, shortcuts)

  // Seed 10 clippings directly (schema: types/content/created_at/hash required).
  const seed = new Database(dbPath)
  const insert = seed.prepare(
    'INSERT INTO clippings (types, content, created_at, hash) VALUES (?, ?, ?, ?)'
  )
  for (let i = 0; i < 10; i++) {
    insert.run(JSON.stringify(['text']), `clip-${i}`, 1000 + i, `hash-${i}`)
  }
  seed.close()

  const win = new BrowserWindow({
    width: 420,
    height: 560,
    show: false,
    frame: false,
    transparent: true,
    vibrancy: 'popover',
    backgroundColor: '#00000000',
    webPreferences: {
      preload: join(__dirname, '../out/preload/index.js'),
      sandbox: false,
      contextIsolation: true
    }
  })
  await win.loadFile(join(__dirname, '../out/renderer/settings/index.html'))
  win.show()
  await sleep(800) // React mounts + getSettings resolves

  const js = (code) => win.webContents.executeJavaScript(code)

  // --- 1. History limit ---------------------------------------------------
  const initialLimit = await js(`document.querySelector('.settings-number').value`)
  check('limit input shows default 500', initialLimit === '500', `got ${initialLimit}`)

  await js(`(() => {
    const input = document.querySelector('.settings-number')
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    setter.call(input, '5')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  })()`)
  await sleep(300)

  const read = new Database(dbPath, { readonly: true })
  const limitRow = read.prepare("SELECT value FROM settings WHERE key = 'historyLimit'").get()
  check('historyLimit persisted as 5', limitRow?.value === '5', `got ${limitRow?.value}`)
  const { n } = read.prepare('SELECT COUNT(*) AS n FROM clippings').get()
  check('eviction kept only 5 clippings', n === 5, `got ${n}`)
  // The live watcher may capture the real clipboard during the probe, so just
  // assert the oldest seeded clippings were the ones evicted.
  const remaining = read
    .prepare("SELECT content FROM clippings WHERE content LIKE 'clip-%'")
    .all()
    .map((r) => r.content)
  const evictedOldest = ['clip-0', 'clip-1', 'clip-2', 'clip-3', 'clip-4'].every(
    (c) => !remaining.includes(c)
  )
  check('oldest clippings were the ones deleted', evictedOldest, remaining.join(','))

  // --- 2. Shortcut recorder ------------------------------------------------
  const before = globalShortcut.isRegistered('CommandOrControl+Alt+V')
  check('default history shortcut registered at boot', before)

  await js(`document.querySelectorAll('.shortcut-recorder')[0].click()`)
  await sleep(100)
  const recording = await js(
    `document.querySelectorAll('.shortcut-recorder')[0].textContent`
  )
  check('recorder entered recording state', recording === 'Type shortcut…', `got "${recording}"`)

  await js(
    `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, shiftKey: true }))`
  )
  await sleep(300)

  const shortcutRow = read
    .prepare("SELECT value FROM settings WHERE key = 'shortcuts'")
    .get()
  const saved = shortcutRow ? JSON.parse(shortcutRow.value) : null
  check(
    'new shortcut persisted',
    saved?.historyPanel === 'Command+Shift+K',
    `got ${saved?.historyPanel}`
  )
  check(
    'new accelerator registered globally',
    globalShortcut.isRegistered('Command+Shift+K')
  )
  check(
    'old accelerator unregistered',
    !globalShortcut.isRegistered('CommandOrControl+Alt+V')
  )
  const display = await js(
    `document.querySelectorAll('.shortcut-recorder')[0].textContent`
  )
  check('recorder shows ⌘⇧K', display === '⌘⇧K', `got "${display}"`)

  // --- 3. Login button ------------------------------------------------------
  const loginDisabled = await js(`document.querySelector('.login-button').disabled`)
  check('login button disabled', loginDisabled === true)

  // --- screenshot -----------------------------------------------------------
  const shot = await win.webContents.capturePage()
  writeFileSync('/tmp/marpic-settings.png', shot.toPNG())
  console.log('screenshot saved to /tmp/marpic-settings.png')

  read.close()
  console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`)
  app.exit(failures === 0 ? 0 : 1)
})
