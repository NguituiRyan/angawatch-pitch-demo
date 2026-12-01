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
  let html=fs.readFileSync(path.join(dist,'index.html'),'utf8')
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
