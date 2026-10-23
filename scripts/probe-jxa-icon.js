const { app, nativeImage } = require('electron')
const { execFile } = require('child_process')
const { writeFileSync } = require('fs')

const ICON_JXA = `
ObjC.import('AppKit');
const path = $.NSProcessInfo.processInfo.arguments.lastObject.js;
const img = $.NSWorkspace.sharedWorkspace.iconForFile($(path));
img.size = $.NSMakeSize(128, 128);
const rep = $.NSBitmapImageRep.imageRepWithData(img.TIFFRepresentation);
const png = rep.representationUsingTypeProperties($.NSBitmapImageFileTypePNG, $());
png.base64EncodedStringWithOptions(0).js;
`

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout: 5000, maxBuffer: 16 * 1024 * 1024 }, (err, stdout) => (err ? reject(err) : resolve(stdout)))
  })
}

app.whenReady().then(async () => {
  for (const [label, p] of [
    ['chrome', '/Applications/Google Chrome.app'],
    ['whatsapp', '/Applications/WhatsApp.app']
  ]) {
    const base64 = (await run('osascript', ['-l', 'JavaScript', '-e', ICON_JXA, p])).trim()
    const image = nativeImage.createFromBuffer(Buffer.from(base64, 'base64'))
    const png = image.resize({ width: 32, height: 32 }).toPNG()
    writeFileSync(`/tmp/jxa-icon32-${label}.png`, png)
    console.log(label, 'empty?', image.isEmpty(), 'bytes32:', png.length)
  }
  app.exit(0)
})
