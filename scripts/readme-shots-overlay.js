// Generates README screenshots for the screenshot overlay editor and the
// Window Shot picker. Standalone (does NOT boot the app bundle): mocks the
// IPC channels those renderers need, exactly like scripts/probe-fade.js.
// Usage: npx electron scripts/readme-shots-overlay.js
const { app, BrowserWindow, ipcMain } = require('electron')
const { mkdirSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')

const outDir = join(__dirname, '../docs/screenshots')
mkdirSync(outDir, { recursive: true })
const preload = join(__dirname, '../out/preload/index.js')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Renders an HTML page in a hidden window and returns it as a PNG data URL —
// used to fabricate a pretty "captured screen" without touching the real one.
// Note: windows are hidden, not destroyed — destroying a webContents on
// Windows makes the next loadFile fail with ERR_FAILED (Electron quirk).
const keepAlive = []
async function renderToDataUrl(width, height, html) {
  const win = new BrowserWindow({ width, height, show: false })
  keepAlive.push(win)
  await win.loadURL('data:text/html;base64,' + Buffer.from(html).toString('base64'))
  await sleep(400)
  const png = await win.webContents.capturePage()
  return 'data:image/png;base64,' + png.toPNG().toString('base64')
}

const editorHtml = `<!doctype html><html><body style="margin:0;background:#1e1e2e;font-family:Consolas,monospace">
<div style="display:flex;height:800px">
  <div style="width:220px;background:#181825;color:#6c7086;padding:16px;font-size:14px;line-height:1.9">
    <div style="color:#cba6f7;font-weight:bold;margin-bottom:8px">MARPIC</div>
    ▸ src<br>&nbsp;&nbsp;▸ main<br>&nbsp;&nbsp;▾ renderer<br>
    &nbsp;&nbsp;&nbsp;&nbsp;<span style="color:#89b4fa">history</span><br>
    &nbsp;&nbsp;&nbsp;&nbsp;<span style="color:#89b4fa">overlay</span><br>
    &nbsp;&nbsp;▸ shared<br>▸ docs<br>&nbsp;&nbsp;SPEC.md
  </div>
  <div style="flex:1;padding:24px;font-size:15px;line-height:1.8;color:#cdd6f4">
    <div style="color:#6c7086;margin-bottom:12px">src/main/screenshot/capture.ts</div>
<pre style="margin:0">
<span style="color:#cba6f7">import</span> { desktopCapturer } <span style="color:#cba6f7">from</span> <span style="color:#a6e3a1">'electron'</span>

<span style="color:#cba6f7">export async function</span> <span style="color:#89b4fa">captureScreen</span>() {
  <span style="color:#cba6f7">const</span> sources = <span style="color:#cba6f7">await</span> desktopCapturer.<span style="color:#89b4fa">getSources</span>({
    types: [<span style="color:#a6e3a1">'screen'</span>],
    thumbnailSize: { width: <span style="color:#fab387">1920</span>, height: <span style="color:#fab387">1080</span> }
  })
  <span style="color:#6c7086">// um overlay frameless por monitor</span>
  <span style="color:#cba6f7">return</span> sources.<span style="color:#89b4fa">map</span>(<span style="color:#fab387">s</span> => s.thumbnail.<span style="color:#89b4fa">toDataURL</span>())
}
</pre>
  </div>
</div></body></html>`

const browserHtml = `<!doctype html><html><body style="margin:0;background:#ffffff;font-family:Segoe UI,sans-serif">
<div style="background:#dee1e6;padding:10px 14px;display:flex;gap:8px;align-items:center">
  <div style="width:12px;height:12px;border-radius:50%;background:#ff5f57"></div>
  <div style="width:12px;height:12px;border-radius:50%;background:#febc2e"></div>
  <div style="width:12px;height:12px;border-radius:50%;background:#28c840"></div>
  <div style="flex:1;background:#fff;border-radius:14px;padding:4px 12px;font-size:12px;color:#555">github.com/marpic</div>
</div>
<div style="padding:28px">
  <div style="font-size:24px;font-weight:700;color:#1f2328">Marpic</div>
  <div style="color:#59636e;margin-top:6px">Clipboard manager + screenshot tool</div>
  <div style="margin-top:20px;height:12px;width:70%;background:#e8ebee;border-radius:6px"></div>
  <div style="margin-top:10px;height:12px;width:55%;background:#e8ebee;border-radius:6px"></div>
  <div style="margin-top:10px;height:12px;width:62%;background:#e8ebee;border-radius:6px"></div>
</div></body></html>`

const terminalHtml = `<!doctype html><html><body style="margin:0;background:#0c0c0c;color:#cccccc;font-family:Consolas,monospace;font-size:14px;padding:18px;line-height:1.7">
PS C:\\marpic&gt; npm run dist<br>
<span style="color:#4ec9b0">✓ built main, preload, renderer</span><br>
<span style="color:#4ec9b0">✓ electron-builder — Marpic Setup 0.1.0.exe</span><br>
PS C:\\marpic&gt; <span style="background:#cccccc;color:#0c0c0c">&nbsp;</span>
</body></html>`

app.whenReady().then(async () => {
  const W = 1280, H = 800
  const desktop = await renderToDataUrl(W, H, editorHtml)

  ipcMain.handle('overlay:getCapture', () => ({
    displayId: 1, dataUrl: desktop, width: W, height: H, scaleFactor: 1
  }))
  ipcMain.handle('overlay:close', () => {})

  const overlay = new BrowserWindow({
    width: W, height: H, show: false, frame: false, transparent: true,
    backgroundColor: '#00000000', resizable: false,
    webPreferences: { preload, sandbox: false, contextIsolation: true }
  })
  await overlay.loadFile(join(__dirname, '../out/renderer/overlay/index.html'), {
    hash: 'displayId=1'
  })
  overlay.show()
  await sleep(1200) // veil fade (~160ms) + canvas paint

  // Drag out a selection with synthetic input events.
  const wc = overlay.webContents
  wc.sendInputEvent({ type: 'mouseDown', x: 300, y: 200, button: 'left', clickCount: 1 })
  for (let i = 1; i <= 8; i++) {
    wc.sendInputEvent({ type: 'mouseMove', x: 300 + i * 70, y: 200 + i * 45, button: 'left' })
    await sleep(30)
  }
  wc.sendInputEvent({ type: 'mouseUp', x: 860, y: 560, button: 'left', clickCount: 1 })
  await sleep(500) // toolbars appear around the finished selection

  writeFileSync(join(outDir, 'overlay.png'), (await wc.capturePage()).toPNG())
  console.log('saved docs/screenshots/overlay.png')
  overlay.hide() // keep alive — destroying breaks the next loadFile on Windows

  // --- Window Shot picker ---------------------------------------------------
  const thumbEditor = await renderToDataUrl(480, 300, editorHtml)
  const thumbBrowser = await renderToDataUrl(480, 300, browserHtml)
  const thumbTerminal = await renderToDataUrl(480, 300, terminalHtml)

  ipcMain.handle('windowshot:list', () => [
    { id: 'w1', name: 'capture.ts — Visual Studio Code', appIconDataUrl: null, thumbnailDataUrl: thumbEditor },
    { id: 'w2', name: 'Marpic · GitHub — Google Chrome', appIconDataUrl: null, thumbnailDataUrl: thumbBrowser },
    { id: 'w3', name: 'Windows PowerShell', appIconDataUrl: null, thumbnailDataUrl: thumbTerminal }
  ])
  ipcMain.handle('windowshot:pick', () => {})
  ipcMain.handle('windowshot:close', () => {})

  const picker = new BrowserWindow({
    width: 580, height: 440, show: false, frame: false, resizable: false,
    webPreferences: { preload, sandbox: false, contextIsolation: true }
  })
  await picker.loadFile(join(__dirname, '../out/renderer/winshot/index.html'))
  picker.show()
  await sleep(900)
  writeFileSync(join(outDir, 'winshot.png'), (await picker.webContents.capturePage()).toPNG())
  console.log('saved docs/screenshots/winshot.png')

  app.exit(0)
}).catch((e) => {
  console.error(e)
  app.exit(1)
})
