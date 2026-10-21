// Captures a screenshot of the history window via CDP (Chromium captures its own
// content — no macOS Screen Recording permission needed).
// Usage: node scripts/cdp-shot.js [outputPath]
const { writeFileSync } = require('node:fs')

async function main() {
  const out = process.argv[2] ?? '/tmp/marpic-window.png'
  const targets = await (await fetch('http://127.0.0.1:9222/json/list')).json()
  const page = targets.find((t) => t.url.includes('history/index.html'))
  if (!page) {
    console.error('CDP: history window target not found. Targets:', targets.map((t) => t.url))
    process.exit(1)
  }
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  let id = 0
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const msgId = ++id
      const onMessage = (event) => {
        const msg = JSON.parse(event.data)
        if (msg.id === msgId) {
          ws.removeEventListener('message', onMessage)
          msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result)
        }
      }
      ws.addEventListener('message', onMessage)
      ws.send(JSON.stringify({ id: msgId, method, params }))
    })

  await new Promise((resolve) => ws.addEventListener('open', resolve))
  await send('Page.enable')
  // Give React a moment to paint after window show.
  await new Promise((r) => setTimeout(r, 800))
  const { data } = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(out, Buffer.from(data, 'base64'))
  console.log('CDP: screenshot saved to', out)
  ws.close()
  process.exit(0)
}

main().catch((e) => {
  console.error('CDP failed:', e.message)
  process.exit(1)
})
