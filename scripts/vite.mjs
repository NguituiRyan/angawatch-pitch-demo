import { build, preview } from 'vite'
import react from '@vitejs/plugin-react'
import { writeStandalone, writeStageStandalone } from './standalone.mjs'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const mode = process.argv[2] ?? 'dev'
const portIndex = process.argv.indexOf('--port')
const port = portIndex >= 0 ? Number(process.argv[portIndex + 1]) : 5180
// Three pages: the scroll site for QR visitors (/), the presenter demo (/live/) and the AngaWatch Stage pitch (/stage/).
const input = { main: root + 'index.html', live: root + 'live/index.html', stage: root + 'stage/index.html' }
// Avoid esbuild's directory probes outside this restricted workspace.
// Development uses Rollup watch and the same local static preview as the pitch.
const options = { root, configFile: false, plugins: [react()], build: { rollupOptions: { input } }, preview: { port, host: '127.0.0.1', strictPort: true } }
if (mode === 'build') {
  await build(options)
  writeStandalone()
  // The stage again as one self-contained bundle, for the offline pitch file.
  await build({ root, configFile: false, base: './', publicDir: false, logLevel: 'warn', build: { outDir: '.stage-offline', emptyOutDir: true, assetsInlineLimit: 100000000, rollupOptions: { input: { stage: root + 'stage/index.html' }, output: { inlineDynamicImports: true } } } })
  writeStageStandalone()
}
else {
  let previewOptions = options
  if (mode === 'dev') {
    const watcher = await build({ ...options, build: { ...options.build, outDir: '.dev', watch: {}, minify: false } })
    await new Promise((resolve, reject) => watcher.on('event', event => {
      if (event.code === 'END') resolve()
      if (event.code === 'ERROR') reject(event.error)
    }))
    previewOptions = { ...options, build: { outDir: '.dev' } }
    console.log('Watching source files. Reload the browser after edits.')
  }
  const server = await preview(previewOptions)
  server.printUrls()
}
