import { defineConfig } from 'vite'
import { resolve, join } from 'node:path'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'

// Scrive nel service worker dell'app la versione di questa build e l'elenco dei file da tenere sul telefono:
// a ogni pubblicazione il telefono vede una versione nuova e propone "Aggiorna".
function appServiceWorker() {
  let outDir = 'dist'
  return {
    name: 'sylverra-app-sw',
    apply: 'build',
    configResolved(c) { outDir = c.build.outDir },
    closeBundle() {
      const sw = join(outDir, 'app/sw.js'), html = join(outDir, 'app/index.html')
      if (!existsSync(sw) || !existsSync(html)) return
      const page = readFileSync(html, 'utf8')
      const files = [...page.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1])
      const precache = ['/app/', '/app/manifest.webmanifest', '/app/icons/icon-192.png', '/app/icons/icon-512.png', ...new Set(files)]
      const version = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)
      const code = readFileSync(sw, 'utf8').replace('__BUILD__', version)
      writeFileSync(sw, `self.__PRECACHE__ = ${JSON.stringify(precache)};\n` + code)
    },
  }
}

export default defineConfig({
  plugins: [appServiceWorker()],
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        site: resolve(import.meta.dirname, 'index.html'),
        clima: resolve(import.meta.dirname, 'clima.html'),
        lavoro: resolve(import.meta.dirname, 'lavoro.html'),
        scuole: resolve(import.meta.dirname, 'scuole.html'),
        app: resolve(import.meta.dirname, 'app/index.html'),
        preview: resolve(import.meta.dirname, 'app-preview/index.html'),
      },
    },
  },
})
