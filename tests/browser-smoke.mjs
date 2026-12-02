import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { spawn } from 'node:child_process'
const root = process.cwd(), out = path.join(root, '.qa')
const standaloneMode = process.argv.includes('--standalone')
fs.mkdirSync(out, { recursive: true })
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const browser = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
  '--headless=new','--no-sandbox','--disable-gpu-sandbox','--use-angle=swiftshader','--no-first-run','--no-default-browser-check','--disable-extensions',
  '--disable-background-networking','--remote-debugging-port=9231',
  '--user-data-dir=' + path.join(out, 'profile-' + Date.now()),'--window-size=1366,768',
  '--enable-unsafe-swiftshader','about:blank',
], { windowsHide: true, stdio: ['ignore','ignore','pipe'] })
let browserLog = ''
browser.stderr.on('data', data => { browserLog += data })
let ws, id = 0
const pending = new Map(), errors = [], requests = []
async function connect() {
  let targets
  for (let i = 0; i < 80; i++) {
    try { targets = await (await fetch('http://127.0.0.1:9231/json/list', { signal: AbortSignal.timeout(1000) })).json(); break } catch { await sleep(250) }
  }
  if (!targets) throw new Error('Headless browser did not start: ' + browserLog.slice(-2000))
  const target = targets.find(t => t.type === 'page')
  ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }) })
  ws.addEventListener('message', event => {
    const packet = JSON.parse(event.data)
    if (packet.id) {
      const job = pending.get(packet.id)
      if (job) { clearTimeout(job.timer); pending.delete(packet.id); packet.error ? job.reject(new Error(JSON.stringify(packet.error))) : job.resolve(packet.result) }
    } else if (packet.method === 'Runtime.exceptionThrown') errors.push(packet.params.exceptionDetails)
    else if (packet.method === 'Runtime.consoleAPICalled' && packet.params.type === 'error') errors.push(packet.params.args.map(a => a.value ?? a.description))
    else if (packet.method === 'Network.requestWillBeSent') requests.push(packet.params.request.url)
  })
}
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const next = ++id
    const timer = setTimeout(() => { pending.delete(next); reject(new Error('CDP timeout: ' + method)) }, 20000)
    pending.set(next, { resolve, reject, timer }); ws.send(JSON.stringify({ id: next, method, params }))
  })
}
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails))
  return result.result.value
}
async function until(expression, timeout = 15000) {
  const deadline = Date.now() + timeout; let lastProgress = Date.now()
  while (Date.now() < deadline) { if (await evaluate(expression)) return; if (timeout > 30000 && Date.now()-lastProgress > 8000) { lastProgress=Date.now(); console.log('Story: ' + await evaluate('document.querySelector(".sim-time").textContent + " / " + document.querySelector(".risk-badge").textContent + " / " + document.querySelector(".clock-graphic b").textContent')); } await sleep(120) }
  throw new Error('Condition not reached: ' + expression)
}
async function key(value) {
  const code = value === ' ' ? 'Space' : /[0-9]/.test(value) ? 'Digit' + value : 'Key' + value.toUpperCase()
  const windowsVirtualKeyCode = value === ' ' ? 32 : value.toUpperCase().charCodeAt(0)
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: value, code, windowsVirtualKeyCode })
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: value, code, windowsVirtualKeyCode })
}
async function viewport(width, height, mobile = false) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile })
  await sleep(400)
}
async function screenshot(name) {
  const result = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
  fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(result.data, 'base64'))
}
async function dimensions() {
  return evaluate('({width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,canvas:!!document.querySelector("canvas"),fallback:Array.from(document.querySelectorAll(".scene-fallback")).some(el=>!el.closest("canvas")),footerBottom:document.querySelector("footer").getBoundingClientRect().bottom,phoneHeight:document.querySelector(".phone").clientHeight})')
}
const report = {}
try {
  await connect()
  console.log('Browser connected'); await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable')
  await send('Page.bringToFront'); await viewport(1366,768)
  await send('Page.navigate', { url: standaloneMode ? pathToFileURL(path.join(root,'dist','AngaWatch-Live.html')).href : 'http://127.0.0.1:5181/live/' })
  await until('!!document.querySelector(".hour-cells")', 30000)
  await until('document.querySelectorAll(".incoming").length === 1', 15000)
  await sleep(1200)
  await key(' ')
  report.desktop = await dimensions(); console.log('Desktop rendered: ' + JSON.stringify(report.desktop))
  assert.equal(report.desktop.fallback, false, '3D view must render')
  assert.ok(report.desktop.scrollHeight <= 768, 'Desktop must fit without page scrolling')
  assert.ok(report.desktop.scrollWidth <= 1366, 'Desktop horizontal overflow')
  await screenshot('desktop-1366'); console.log('1366 x 768 screenshot captured')
  if (!standaloneMode) {
  await viewport(1920,1080)
  report.projector = await dimensions()
  assert.ok(report.projector.scrollHeight <= 1080)
  await screenshot('desktop-1920')
  await viewport(375,812,true)
  report.mobile = await dimensions()
  assert.ok(report.mobile.scrollWidth <= 375, 'Mobile horizontal overflow')
  await screenshot('mobile-375'); console.log('Mobile checked: ' + JSON.stringify(report.mobile))
  await key('l')
  assert.equal(await evaluate('document.documentElement.lang'), 'sw')
  assert.ok(await evaluate('document.querySelector(".incoming .message").textContent.includes("Habari za asubuhi")'))
  await key('l')
  await viewport(1366,768)
  await evaluate('Array.from(document.querySelectorAll(".phone-replies button")).find(b=>b.textContent.includes("HALI")).click()')
  await until('document.querySelectorAll(".incoming").length === 2')
  assert.ok(await evaluate('document.querySelector(".sms-thread").textContent.includes("Tunnel 2 now:")'))
  await evaluate('Array.from(document.querySelectorAll(".phone-replies button")).find(b=>b.textContent.includes("MSAADA")).click()')
  await until('document.querySelectorAll(".incoming").length === 3')
  assert.ok(await evaluate('document.querySelector(".sms-thread").textContent.includes("demo number")'))
  await key('r')
  await until('document.querySelectorAll(".message").length === 0')
  await key('2')
  const start = Date.now()
  await until('!!document.querySelector(".message.urgent")', 90000)
  report.highAfterSeconds = (Date.now() - start) / 1000; console.log('HIGH SMS at ' + report.highAfterSeconds + 's')
  assert.ok(await evaluate('document.querySelector(".risk-badge").textContent.includes("HIGH")'))
  await key('l')
  assert.ok(await evaluate('document.querySelector(".message.urgent").textContent.includes("Hatari ya baa")'))
  await key('l')
  await key('x')
  await until('!!document.querySelector(".what-if-caption.lost")')
  await sleep(3300)
  await screenshot('blight-what-if')
  await key('x')
  await until('!!document.querySelector(".what-if-caption.saved")')
  await until('document.querySelector(".sim-status").textContent.includes("Scenario complete")', 60000)
  report.storySeconds = (Date.now() - start) / 1000 - 3.3
  assert.ok(report.storySeconds >= 45 && report.storySeconds <= 62, "Default story should take about 45 to 60 seconds")
  assert.ok(await evaluate('document.querySelector(".risk-badge").textContent.includes("LOW")'))
  assert.equal(await evaluate('document.querySelectorAll(".incoming").length'), 3)
  assert.ok(await evaluate('document.querySelector(".sms-thread").textContent.includes("Good work")'))
  await screenshot('blight-protected')
  await key('x'); await until('!!document.querySelector(".what-if-caption.lost")')
  assert.ok(await evaluate('document.querySelector(".risk-badge").textContent.includes("HIGH")'))
  await key('x'); await until('document.querySelector(".risk-badge").textContent.includes("LOW")')
  report.postRecoveryWhatIf = true
  await key('p')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".scenario-dock")).display'), 'none')
  await screenshot('presenter')
  await key('p')
  await key('f'); await until('!!document.fullscreenElement', 5000)
  report.fullscreen = true
  await key('f'); await until('!document.fullscreenElement', 5000)
  await key('3'); await until('document.querySelector(".scenario-button:nth-child(3)").getAttribute("aria-pressed")==="true"')
  await key('4'); await until('document.querySelector(".scenario-button:nth-child(4)").getAttribute("aria-pressed")==="true"')
  await key('5'); await until('document.querySelector(".scenario-button:nth-child(5)").getAttribute("aria-pressed")==="true"')
  await key('1')
  }
  report.externalRequests = requests.filter(url => /^https?:/.test(url) && !url.startsWith('http://127.0.0.1:5181'))
  report.errors = errors
  assert.equal(report.externalRequests.length, 0, 'All assets must remain local')
  assert.equal(errors.length, 0, 'No browser console errors')
  report.passed = true
  report.standalone = standaloneMode
  console.log(JSON.stringify(report,null,2))
} finally {
  fs.writeFileSync(path.join(out, standaloneMode ? 'offline-report.json' : 'browser-report.json'), JSON.stringify({ ...report, errors, browserLog: browserLog.slice(-3000) },null,2))
  try { await send('Browser.close') } catch {}
  ws?.close(); browser.kill(); browser.stderr.destroy(); browser.unref()
}
