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
  '--user-data-dir=' + path.join(out, 'profile-' + Date.now()),'--window-size=1920,1080',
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
const spotlightVisible = 'getComputedStyle(document.querySelector(".sms-spotlight")).visibility==="visible" && Number(getComputedStyle(document.querySelector(".sms-spotlight")).opacity)>.95'
async function spotlightInfo() {
  return evaluate('(()=>{const card=document.querySelector(".sms-spotlight"),message=card.querySelector("p"),risk=document.querySelector(".risk-group"),clock=document.querySelector(".blight-clock");const box=el=>{const b=el.getBoundingClientRect();return {top:b.top,bottom:b.bottom,width:b.width,height:b.height}};return {key:card.dataset.messageKey,text:message.textContent,font:getComputedStyle(message).fontSize,weight:getComputedStyle(message).fontWeight,card:box(card),risk:box(risk),clock:box(clock),contentHeight:card.scrollHeight,visibleHeight:card.clientHeight}})()')
}
try {
  await connect()
  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable')
  await send('Page.bringToFront'); await viewport(1920,1080)
  await send('Page.navigate', { url: 'http://127.0.0.1:5181/live/' })
  await until('!!document.querySelector(".hour-cells")',30000)
  await until('document.querySelector(".sms-spotlight").dataset.messageKey==="allClear" && ' + spotlightVisible,20000)
  await key(' ')
  report.projector = await dimensions()
  report.smallText = await evaluate('Array.from(document.querySelectorAll(".app *")).filter(el=>Array.from(el.childNodes).some(n=>n.nodeType===3&&n.textContent.trim())&&el.getClientRects().length&&getComputedStyle(el).visibility!=="hidden"&&parseFloat(getComputedStyle(el).fontSize)<14).map(el=>({selector:el.className,text:el.textContent.slice(0,45),font:getComputedStyle(el).fontSize}))')
  await screenshot('projector-day')
  await sleep(5600)
  assert.equal(await evaluate(spotlightVisible),false,'Normal spotlight exits after five seconds')
  // Farmer outgoing bubbles must not replace or restart the spotlight.
  await evaluate('document.querySelector(".phone-replies button").click()')
  await sleep(300)
  assert.equal(await evaluate('document.querySelector(".sms-spotlight").dataset.messageKey'),'allClear')
  await key('2')
  await until('document.querySelector(".sim-time").textContent.includes("23:")',20000)
  await key(' ')
  await screenshot('projector-night-2300')
  report.night = await dimensions()
  await key(' ')
  await until('document.querySelector(".sms-spotlight").dataset.messageKey==="blightWatch" && ' + spotlightVisible,25000)
  await key(' ')
  report.watchEN = await spotlightInfo()
  await screenshot('projector-watch-en')
  await key('l')
  report.watchSW = await spotlightInfo()
  assert.ok(report.watchSW.text.includes('TAHADHARI'))
  await screenshot('projector-watch-sw')
  await key('l'); await key(' ')
  await until('document.querySelector(".sms-spotlight").dataset.messageKey==="blightHigh" && ' + spotlightVisible,25000)
  await key(' '); await key('p')
  await sleep(600)
  report.highEN = await spotlightInfo()
  await screenshot('projector-high-en')
  await key('l')
  report.highSW = await spotlightInfo()
  await screenshot('projector-high-sw')
  await sleep(5400)
  assert.ok(await evaluate(spotlightVisible),'Presenter holds the latest SMS')
  await key('s'); await sleep(350)
  assert.equal(await evaluate(spotlightVisible),false,'S hides spotlight')
  await key('s'); await sleep(600)
  assert.ok(await evaluate(spotlightVisible),'S restores spotlight')
  await key('l'); await key('p'); await key(' ')
  await until('!!document.querySelector(".action-toast") && document.querySelector(".action-toast").textContent.includes("Side vents opened")',20000)
  await sleep(2200)
  await key('s'); await sleep(400)
  await screenshot('projector-vent-outflow')
  await until('document.querySelector(".sim-status").textContent.includes("Scenario complete")',35000)
  await screenshot('projector-recovered')
  await key('s'); await key('r')
  await sleep(500)
  assert.equal(await evaluate(spotlightVisible),false,'Reset clears the previous spotlight')
  await key('1'); await sleep(700)
  await key(' ')
  await viewport(1366,768)
  report.compact = await dimensions()
  await screenshot('projector-1366')
  await viewport(375,812,true)
  report.mobile = await dimensions()
  await screenshot('projector-mobile')
  for (const [name,info] of Object.entries(report)) {
    if (!info?.card) continue
    assert.ok(info.card.top >= info.risk.bottom + 8,name + ': spotlight must not cover risk badge')
    assert.ok(info.card.bottom < info.clock.top,name + ': spotlight must not cover clock')
    assert.ok(info.contentHeight <= info.visibleHeight + 1,name + ': full SMS must fit')
    assert.equal(info.font,'32px')
    assert.equal(info.weight,'500')
  }
  assert.equal(report.projector.fallback,false,'WebGL must render')
  assert.ok(report.projector.scrollWidth<=1920 && report.projector.scrollHeight<=1080)
  assert.ok(report.compact.scrollWidth<=1366 && report.compact.scrollHeight<=768)
  assert.ok(report.mobile.scrollWidth<=375)
  assert.equal(report.smallText.length,0,'Desktop text minimum is 14px')
  report.externalRequests = requests.filter(url=>/^https?:/.test(url)&&!url.startsWith('http://127.0.0.1:5181'))
  assert.equal(report.externalRequests.length,0)
  assert.equal(errors.length,0,'No console errors')
  report.passed = true
  console.log(JSON.stringify(report,null,2))
} finally {
  fs.writeFileSync(path.join(out,'projector-report.json'),JSON.stringify({...report,errors,browserLog:browserLog.slice(-1500)},null,2))
  try { await send('Browser.close') } catch {}
  ws?.close(); browser.kill(); browser.stderr.destroy(); browser.unref()
}
