// Writes a real PNG to the clipboard and quits — used to feed the dev app's watcher.
const { app, clipboard, ClipboardItem, nativeImage } = require('electron')

app.whenReady().then(async () => {
  const size = 16
  const seed = Number(process.env.SEED ?? 0)
  const buf = Buffer.alloc(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      buf[i] = (255 - seed) & 0xff
      buf[i + 1] = (Math.round((x / size) * 255) + seed) & 0xff
      buf[i + 2] = (Math.round((y / size) * 255) + seed * 2) & 0xff
      buf[i + 3] = 255
    }
  }
  const png = nativeImage.createFromBitmap(buf, { width: size, height: size }).toPNG()
  await clipboard.write([
    new ClipboardItem({ 'image/png': new Blob([new Uint8Array(png)], { type: 'image/png' }) })
  ])
  console.log('WRITER: png written, bytes=' + png.length)
  // Hold briefly so the clipboard write is fully committed before exiting.
  setTimeout(() => app.quit(), 500)
})
