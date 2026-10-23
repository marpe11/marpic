const { app } = require('electron')
const { writeFileSync } = require('fs')

app.whenReady().then(async () => {
  for (const [label, p] of [
    ['chrome', '/Applications/Google Chrome.app'],
    ['whatsapp', '/Applications/WhatsApp.app'],
    ['kimi', '/Applications/Kimi Code.app']
  ]) {
    try {
      const icon = await app.getFileIcon(p, { size: 'normal' })
      const png = icon.resize({ width: 32, height: 32 }).toPNG()
      writeFileSync(`/tmp/fileicon-${label}.png`, png)
      console.log(label, p, 'empty?', icon.isEmpty(), 'bytes', png.length)
    } catch (e) {
      console.log(label, 'ERROR', String(e))
    }
  }
  app.exit(0)
})
