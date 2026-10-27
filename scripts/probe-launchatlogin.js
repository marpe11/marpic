// Probe: toggles "Launch at login" in the real settings window and checks the
// value persisted in the DB. (applyLaunchAtLogin itself is a no-op in dev —
// the OS registration only happens in packaged builds.)
const { app, BrowserWindow } = require('electron')
const { rmSync, mkdirSync } = require('node:fs')
const { join } = require('node:path')
const { tmpdir } = require('node:os')
const Database = require('better-sqlite3')

const userData = join(tmpdir(), 'marpic-probe-lal')
rmSync(userData, { recursive: true, force: true })
mkdirSync(userData, { recursive: true })
app.setPath('userData', userData)

require('../out/main/index.js')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

app.whenReady().then(async () => {
  await sleep(500)
  const win = new BrowserWindow({
    width: 420, height: 560, show: false, frame: false,
    webPreferences: {
      preload: join(__dirname, '../out/preload/index.js'),
      sandbox: false, contextIsolation: true
    }
  })
  await win.loadFile(join(__dirname, '../out/renderer/settings/index.html'))
  win.show()
  await sleep(900)

  const read = () => new Database(join(userData, 'marpic.db'), { readonly: true })
    .prepare("SELECT value FROM settings WHERE key = 'launchAtLogin'").get()

  console.log('initial row (undefined = default false):', JSON.stringify(read()))
  await win.webContents.executeJavaScript(`document.querySelector('.settings-toggle').click()`)
  await sleep(300)
  console.log('after 1st toggle:', JSON.stringify(read()))
  const ariaOn = await win.webContents.executeJavaScript(
    `document.querySelector('.settings-toggle').getAttribute('aria-checked')`)
  await win.webContents.executeJavaScript(`document.querySelector('.settings-toggle').click()`)
  await sleep(300)
  console.log('after 2nd toggle:', JSON.stringify(read()), '| aria-checked while on:', ariaOn)
  app.exit(0)
}).catch((e) => { console.error(e); app.exit(1) })
