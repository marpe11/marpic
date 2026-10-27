// Generates README screenshots for the history and settings windows.
// Boots the REAL compiled app (out/main/index.js) with an isolated userData,
// seeds a varied set of clippings, then captures both windows with
// webContents.capturePage (no OS screen permission needed).
// Usage: npx electron scripts/readme-shots-history.js
const { app, BrowserWindow, nativeImage } = require('electron')
const { rmSync, mkdirSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { tmpdir } = require('node:os')
const { createHash } = require('node:crypto')

const outDir = join(__dirname, '../docs/screenshots')
const userData = join(tmpdir(), 'marpic-readme-shots')
rmSync(userData, { recursive: true, force: true })
mkdirSync(userData, { recursive: true })
mkdirSync(outDir, { recursive: true })
app.setPath('userData', userData)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Simple vertical-gradient PNG so image/screenshot clippings have thumbnails.
function makeGradientPng(w, h, c0, c1) {
  const buf = Buffer.alloc(w * h * 4)
  for (let y = 0; y < h; y++) {
    const t = y / (h - 1)
    const r = Math.round(c0[0] + (c1[0] - c0[0]) * t)
    const g = Math.round(c0[1] + (c1[1] - c0[1]) * t)
    const b = Math.round(c0[2] + (c1[2] - c0[2]) * t)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = 255
    }
  }
  return nativeImage.createFromBitmap(buf, { width: w, height: h }).toPNG()
}

require('../out/main/index.js')

app.whenReady().then(async () => {
  await sleep(600) // bundle's whenReady: db, IPC, tray, shortcuts

  const Database = require('better-sqlite3')
  const db = new Database(join(userData, 'marpic.db'))
  const blobsDir = join(userData, 'blobs')
  mkdirSync(blobsDir, { recursive: true })

  const insert = db.prepare(
    `INSERT INTO clippings
       (types, content, source_app, window_title, created_at, favorite, collection_id, hash, sensitive, blob_path, content_preview)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
  )
  const addCollection = db.prepare('INSERT INTO collections (name, created_at) VALUES (?, ?)')
  const colWork = Number(addCollection.run('Trabalho', Date.now()).lastInsertRowid)
  addCollection.run('Links', Date.now())

  const now = Date.now()
  const MIN = 60_000
  const HOUR = 3_600_000
  const DAY = 86_400_000

  const seedHashes = []
  const clip = (types, content, app_, title, age, opts = {}) => {
    const hash = createHash('sha256').update(content + age).digest('hex')
    seedHashes.push(hash)
    insert.run(
      JSON.stringify(types), content, app_, title, now - age,
      opts.favorite ? 1 : 0, opts.collection ?? null, hash,
      opts.blob ?? null, opts.preview ?? content.slice(0, 120)
    )
  }

  const pngA = makeGradientPng(480, 300, [99, 102, 241], [168, 85, 247])
  const pngB = makeGradientPng(480, 300, [14, 165, 233], [34, 197, 94])
  const blobA = join(blobsDir, 'shot-a.png'); writeFileSync(blobA, pngA)
  const blobB = join(blobsDir, 'shot-b.png'); writeFileSync(blobB, pngB)

  clip(['screenshot'], blobA, 'Screenshot', null, 2 * MIN, { blob: blobA, preview: 'Screenshot 1280×800' })
  clip(['text'], 'npm run dist && gh release create v0.1.0', 'Windows Terminal', 'PowerShell', 8 * MIN)
  clip(['url'], 'https://github.com/marpic/marpic/releases', 'Google Chrome', 'Releases · marpic', 24 * MIN, { favorite: 1, collection: colWork })
  clip(['color'], '#7C3AED', 'Figma', 'Design System', 40 * MIN, { favorite: 1 })
  clip(['image'], blobB, 'Google Chrome', 'Dribbble — inspiração', 1 * HOUR, { blob: blobB, preview: 'imagem 480×300' })
  clip(['text'], 'function clamp(v, min, max) {\n  return Math.min(Math.max(v, min), max)\n}', 'VS Code', 'math.ts — marpic', 2 * HOUR, { collection: colWork })
  clip(['email'], 'suporte@marpic.app', 'Outlook', 'Caixa de entrada', 3 * HOUR)
  clip(['text'], 'Reunião de planejamento às 14h — pauta: roadmap do upload (fase 2)', 'Slack', '#geral', 5 * HOUR)
  clip(['file'], 'C:\\Users\\SuperFast\\Documents\\relatorio-q3.pdf', 'Explorer', null, 1 * DAY)
  clip(['url'], 'https://www.electronjs.org/docs/latest/api/desktop-capturer', 'Google Chrome', 'desktopCapturer | Electron', 1 * DAY + 2 * HOUR)
  clip(['text'], 'Atalho novo do painel: Ctrl+Alt+V', 'Notepad', null, 3 * DAY)

  // Drop anything the live clipboard watcher captured from the real machine —
  // only the seeded rows belong in a README screenshot.
  db.prepare(
    `DELETE FROM clippings WHERE hash NOT IN (${seedHashes.map(() => '?').join(',')})`
  ).run(...seedHashes)
  db.close()

  const preload = join(__dirname, '../out/preload/index.js')

  // --- History window -------------------------------------------------------
  const history = new BrowserWindow({
    width: 720,
    height: 480,
    show: false,
    frame: false,
    skipTaskbar: true,
    webPreferences: { preload, sandbox: false, contextIsolation: true }
  })
  await history.loadFile(join(__dirname, '../out/renderer/history/index.html'))
  history.show()
  history.focus()
  await sleep(1500) // React mount + facets + blob thumbnails
  writeFileSync(join(outDir, 'history.png'), (await history.webContents.capturePage()).toPNG())
  console.log('saved docs/screenshots/history.png')

  // --- Settings window ------------------------------------------------------
  const settings = new BrowserWindow({
    width: 420,
    height: 560,
    show: false,
    frame: false,
    webPreferences: { preload, sandbox: false, contextIsolation: true }
  })
  await settings.loadFile(join(__dirname, '../out/renderer/settings/index.html'))
  settings.show()
  await sleep(1000)
  writeFileSync(join(outDir, 'settings.png'), (await settings.webContents.capturePage()).toPNG())
  console.log('saved docs/screenshots/settings.png')

  app.exit(0)
}).catch((e) => {
  console.error(e)
  app.exit(1)
})
