import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const types = { '.png':'image/png', '.woff2':'font/woff2', '.woff':'font/woff' }
function asset(url) { return path.join(dist, url.replace(/^\//,'')) }
function uri(url) {
  const file=asset(url)
  return 'data:' + (types[path.extname(file)] ?? 'application/octet-stream') + ';base64,' + fs.readFileSync(file).toString('base64')
}
export function writeStandalone() {
  let html=fs.readFileSync(path.join(dist,'live','index.html'),'utf8')
  html=html.replace(/<link\b[^>]*href="([^"]+\.css)"[^>]*>/g, (_,url) => {
    const css=fs.readFileSync(asset(url),'utf8').replace(/url\(([^)]+)\)/g, (match,value) => {
      const font=value.replace(/^['"]|['"]$/g,'')
      return font.startsWith('data:') ? match : 'url("' + uri(font) + '")'
    })
    return '<style>' + css + '</style>'
  })
  html=html.replace(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/g, (_,url) => {
    let js=fs.readFileSync(asset(url),'utf8')
    for(const logo of ['lockup-green.png','lockup-white.png','mark-green.png','app-icon.png']) js=js.replaceAll('/'+logo,uri('/'+logo))
    return '<script type="module">' + js.replace(/<\/script/gi,'<\\/script') + '</script>'
  })
  html=html.replace('href="/app-icon.png"','href="' + uri('/app-icon.png') + '"')
  fs.writeFileSync(path.join(dist,'AngaWatch-Live.html'),html)
  console.log('Offline single-file demo: dist/AngaWatch-Live.html')
}

// AngaWatch Stage as one HTML file. Images become data URIs (WebGL cannot use file:// images);
// the film stays beside it as film.mp4.
export function writeStageStandalone() {
  const out = fileURLToPath(new URL('../.stage-offline/', import.meta.url))
  const pub = fileURLToPath(new URL('../public/stage/', import.meta.url))
  const mime = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' }
  const data = (file) => 'data:' + (mime[path.extname(file)] ?? 'application/octet-stream') + ';base64,' + fs.readFileSync(file).toString('base64')
  const img = (s) => s.replace(/(["'`])img\/([\w.-]+)\1/g, (_, q, name) => q + data(path.join(pub, 'img', name)) + q)
  const local = (url) => path.join(out, url.replace(/^\.?\//, ''))
  let html = fs.readFileSync(path.join(out, 'stage', 'index.html'), 'utf8')
  html = html.replace(/<link\b[^>]*href="([^"]+\.css)"[^>]*>/g, (_, url) => {
    const css = fs.readFileSync(local(url.replace(/^\.\.\//, '')), 'utf8').replace(/url\(([^)]+)\)/g, (match, value) => {
      const v = value.replace(/^['"]|['"]$/g, '')
      return v.startsWith('data:') ? match : 'url("' + data(local(v.replace(/^\.\.?\//, 'assets/').replace(/^assets\/assets\//, 'assets/'))) + '")'
    })
    return '<style>' + css + '</style>'
  })
  html = html.replace(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/g, (_, url) => {
    const js = img(fs.readFileSync(local(url.replace(/^\.\.\//, '')), 'utf8'))
    return '<script type="module">' + js.replace(/<\/script/gi, '<\/script') + '</script>'
  })
  html = img(html).replace(/<link\b[^>]*rel="modulepreload"[^>]*>/g, '')
  fs.writeFileSync(path.join(dist, 'AngaWatch-Stage.html'), html)
  console.log('Offline single-file stage: dist/AngaWatch-Stage.html (put film.mp4 beside it)')
}
