import { mkdirSync, createWriteStream } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react(), {
    name: 'save-recordings', apply: 'serve', // development only: bench.html stores test runs in ./recordings
    configureServer(server) {
      server.middlewares.use('/save/', (req, res) => {
        const name = (req.url ?? '').replace(/^\//, '')
        if (req.method !== 'POST' || req.headers['sec-fetch-site'] !== 'same-origin' || !/^[a-z0-9-]+\.(json|webm|mp4)$/.test(name)) { res.statusCode = 400; res.end(); return }
        mkdirSync('recordings', { recursive: true })
        req.pipe(createWriteStream(`recordings/${name}`)).on('finish', () => res.end('ok')).on('error', () => { res.statusCode = 500; res.end() })
      })
    },
  }],
  build: { target: 'es2020' },
})
