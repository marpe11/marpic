// Writes text+image in ONE ClipboardItem (browser-style copy) and quits.
const { app, clipboard, ClipboardItem, nativeImage } = require('electron')

app.whenReady().then(async () => {
  const size = 12
  const buf = Buffer.alloc(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    buf[i * 4 + 2] = 255 // red-ish
    buf[i * 4 + 1] = 120
    buf[i * 4 + 3] = 255
  }
  const png = nativeImage.createFromBitmap(buf, { width: size, height: size }).toPNG()
  await clipboard.write([
    new ClipboardItem({
      'image/png': new Blob([new Uint8Array(png)], { type: 'image/png' }),
      'text/plain': new Blob(['marpic-combined-e2e'], { type: 'text/plain' })
    })
  ])
  console.log('COMBINED: text+image written')
  setTimeout(() => app.quit(), 500)
})
