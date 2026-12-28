import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const backend = process.env.AMPLIFY_BACKEND_URL ?? ''
const local = existsSync('amplify.local.json') ? JSON.parse(readFileSync('amplify.local.json', 'utf8')).local?.endpoint : undefined

// Amplify has no headers setting for static sites, so the policy goes in the page. Built pages only: the dev server needs inline scripts.
const csp = ["default-src 'none'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self'", "font-src 'self' data:", "img-src 'self' data:", "media-src 'self' data: blob:",
  `connect-src 'self' ${backend && new URL(backend).origin}`, "worker-src 'self'", "base-uri 'none'", "form-action 'none'"].join('; ')

export default defineConfig({
  plugins: [react(), {
    name: 'csp', apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' }],
  }, {
    // The host serves these uncompressed. src/lib/pose.ts asks for the packed copy and unpacks it.
    name: 'pack', apply: 'build', closeBundle: () => { for (const f of globSync('dist/{assets/*.wasm,pose/*.task}')) writeFileSync(`${f}.packed`, gzipSync(readFileSync(f), { level: 9 })) },
  }],
  build: { target: 'es2022' },
  preview: { proxy: local ? { '/rest': local } : undefined }, // browser tests run the built app against the local backend
  define: {
    'import.meta.env.AMPLIFY_BACKEND_URL': JSON.stringify(backend),
    'import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY': JSON.stringify(process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? ''),
  },
})
