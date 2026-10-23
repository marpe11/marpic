// Fade verification probe: opens a real overlay window with a fake capture and
// samples the canvas center pixel brightness over time. The veil fade should
// darken the pixel progressively from ~full brightness to ~half.
const { app, BrowserWindow, ipcMain } = require('electron')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')

app.whenReady().then(async () => {
  const png = readFileSync('/tmp/fade-test.png').toString('base64')
  ipcMain.handle('overlay:getCapture', () => ({
    displayId: 1,
    dataUrl: 'data:image/png;base64,' + png,
    width: 800,
    height: 600,
    scaleFactor: 1
  }))

  const win = new BrowserWindow({
    width: 800,
    height: 600,
    frame: false,
    transparent: true,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../out/preload/index.js'),
      sandbox: false,
      contextIsolation: true
    }
  })

  const t0 = Date.now()
  await win.loadFile(join(__dirname, '../out/renderer/overlay/index.html'), {
    hash: 'displayId=1'
  })
  win.show()

  const samples = []
  for (const target of [80, 160, 240, 320, 480, 700]) {
    const wait = target - (Date.now() - t0)
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    const px = await win.webContents.executeJavaScript(`(() => {
      const c = document.querySelector('canvas')
      if (!c) return null
      const ctx = c.getContext('2d')
      const d = ctx.getImageData(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1).data
      return [d[0], d[1], d[2], d[3]]
    })()`)
    samples.push({ t: Date.now() - t0, rgba: px })
  }
  console.log(JSON.stringify(samples))
  app.exit(0)
})
