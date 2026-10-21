// Probe 2 — TIFF-sourced clipboard image (simulates Preview) + frontmost app path variants.
const { app, clipboard, nativeImage } = require('electron')
const { execFileSync, execFile } = require('node:child_process')
const { writeFileSync } = require('node:fs')

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout: 3000 }, (err, stdout) => (err ? reject(err) : resolve(stdout)))
  })
}

app.whenReady().then(async () => {
  const out = {}

  // --- 1. Put a TIFF on the clipboard like Preview does ---
  try {
    const size = 8
    const buf = Buffer.alloc(size * size * 4)
    for (let i = 0; i < size * size; i++) {
      buf[i * 4 + 1] = 255 // green
      buf[i * 4 + 3] = 255
    }
    const png = nativeImage.createFromBitmap(buf, { width: size, height: size }).toPNG()
    writeFileSync('/tmp/marpic-probe.png', png)
    execFileSync('sips', ['-s', 'format', 'tiff', '/tmp/marpic-probe.png', '--out', '/tmp/marpic-probe.tiff'])
    // AppleScript: put TIFF picture on the clipboard (this is what Preview's copy produces)
    execFileSync('osascript', [
      '-e',
      'set the clipboard to (read (POSIX file "/tmp/marpic-probe.tiff") as TIFF picture)'
    ])
    out.tiffWritten = true
    out.hasPng = await clipboard.has('image/png')
    out.hasTiff = await clipboard.has('image/tiff')
    const items = await clipboard.read()
    out.itemTypes = items.map((i) => i.types)
    const item = items.find((i) => i.types.some((t) => t.startsWith('image/')))
    if (item) {
      const imageType = item.types.find((t) => t.startsWith('image/'))
      out.imageType = imageType
      const payload = await item.getType(imageType)
      const b = Buffer.from(await payload.arrayBuffer())
      out.payloadBytes = b.length
      out.payloadIsPng = b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))
      const dim = nativeImage.createFromBuffer(b).getSize()
      out.decodedSize = `${dim.width}x${dim.height}`
      out.decodedEmpty = dim.width === 0 && dim.height === 0
    } else {
      out.imageType = null
    }
    out.readText = JSON.stringify(await clipboard.readText())
  } catch (e) {
    out.tiffTest = 'FAIL: ' + e.message
  }

  // --- 2. Frontmost app path: JXA with ObjC.import ---
  try {
    const jxa = `ObjC.import('AppKit');
      const a = $.NSWorkspace.sharedWorkspace.frontmostApplication;
      JSON.stringify({ name: a.localizedName.js, path: a.bundleURL.path.js, bundle: a.bundleIdentifier.js });`
    out.jxa = JSON.parse((await run('osascript', ['-l', 'JavaScript', '-e', jxa])).trim())
  } catch (e) {
    out.jxa = 'FAIL: ' + e.message
  }

  // --- 3. Frontmost app path: System Events POSIX path ---
  try {
    const se = (
      await run('osascript', [
        '-e',
        'tell application "System Events" to get POSIX path of (file of first process whose frontmost is true)'
      ])
    ).trim()
    out.systemEventsPath = se
  } catch (e) {
    out.systemEventsPath = 'FAIL: ' + e.message
  }

  // --- 4. getFileIcon on the resolved path ---
  const path = out.jxa?.path ?? (typeof out.systemEventsPath === 'string' ? out.systemEventsPath : null)
  if (path) {
    try {
      const icon = await app.getFileIcon(path, { size: 'normal' })
      const resized = icon.resize({ width: 32, height: 32 })
      const png = resized.toPNG()
      out.icon = { path, bytes: png.length, empty: icon.isEmpty(), dataUrlLen: `data:image/png;base64,${png.toString('base64')}`.length }
    } catch (e) {
      out.icon = 'FAIL: ' + e.message
    }
  }

  console.log('PROBE_RESULT ' + JSON.stringify(out, null, 2))
  app.quit()
})
