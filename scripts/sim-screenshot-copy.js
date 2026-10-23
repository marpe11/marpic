// Simulates the screenshot module's Copy flow (Caso B): writes a PNG to the
// clipboard AND inserts a `screenshot` clipping directly via storage, exactly
// like src/main/screenshot/capture.ts:copyScreenshotToClipboard does.
const { app, clipboard, ClipboardItem, nativeImage } = require('electron')
const { createHash } = require('node:crypto')
const { writeFileSync, mkdirSync } = require('node:fs')
const { join } = require('node:path')

function makePng(color) {
  const size = 24
  const buf = Buffer.alloc(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    buf[i * 4] = color[0]
    buf[i * 4 + 1] = color[1]
    buf[i * 4 + 2] = color[2]
    buf[i * 4 + 3] = 255
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size }).toPNG()
}

app.whenReady().then(async () => {
  const userData = process.env.MARPIC_USERDATA ?? app.getPath('userData')
  const png = makePng([255, 200, 0]) // yellow — distinct pixels from other tests
  const hash = createHash('sha256').update(png).digest('hex')

  await clipboard.write([
    new ClipboardItem({ 'image/png': new Blob([new Uint8Array(png)], { type: 'image/png' }) })
  ])

  const dir = join(userData, 'blobs')
  mkdirSync(dir, { recursive: true })
  const filePath = join(dir, `screenshot-${Date.now()}-${hash.slice(0, 8)}.png`)
  writeFileSync(filePath, png)

  const Database = require('better-sqlite3')
  const db = new Database(join(userData, 'marpic.db'))
  db.prepare(
    `INSERT OR IGNORE INTO clippings
       (types, content, source_app, created_at, hash, sensitive, blob_path, content_preview)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?)`
  ).run(JSON.stringify(['screenshot']), filePath, 'Screenshot', Date.now(), hash, filePath, filePath)
  db.close()

  console.log('SIMSHOT: inserted screenshot clipping hash=' + hash.slice(0, 12) + ' file=' + filePath)
  // Hold 3s so the app's watcher (500ms polls) gets several chances to recapture.
  setTimeout(() => app.quit(), 3000)
})
