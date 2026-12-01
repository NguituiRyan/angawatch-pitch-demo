import { build, preview } from 'vite'
import react from '@vitejs/plugin-react'
import { writeStandalone } from './standalone.mjs'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const mode = process.argv[2] ?? 'dev'
const portIndex = process.argv.indexOf('--port')
const port = portIndex >= 0 ? Number(process.argv[portIndex + 1]) : 5180
// Avoid esbuild's directory probes outside this restricted workspace.
// Development uses Rollup watch and the same local static preview as the pitch.
const options = { root, configFile: false, plugins: [react()], preview: { port, host: '127.0.0.1', strictPort: true } }
if (mode === 'build') { await build(options); writeStandalone() }
else {
  let previewOptions = options
  if (mode === 'dev') {
    const watcher = await build({ ...options, build: { outDir: '.dev', watch: {}, minify: false } })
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
