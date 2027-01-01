import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import netlify from '@netlify/vite-plugin'
import { defineConfig, loadEnv } from 'vite'

const rootDir = dirname(fileURLToPath(import.meta.url))

function createCleanRoutesPlugin() {
  const attachCleanRoutes = (server) => {
    server.middlewares.use((req, _res, next) => {
      if (!req.url) return next()
      const [pathname, query] = req.url.split('?')
      if (pathname === '/login' || pathname === '/login/') {
        req.url = `/login/index.html${query ? `?${query}` : ''}`
      } else if (pathname === '/notes' || pathname === '/notes/') {
        req.url = `/notes/index.html${query ? `?${query}` : ''}`
      } else if (pathname === '/admin' || pathname === '/admin/') {
        req.url = `/admin/index.html${query ? `?${query}` : ''}`
      }
      next()
    })
  }

  return {
    name: 'uninote-clean-routes',
    configureServer: attachCleanRoutes,
    configurePreviewServer: attachCleanRoutes
  }
}

export default defineConfig(({ command, mode }) => {
  if (command === 'serve') {
    const fileEnv = loadEnv(mode, rootDir, '')
    for (const [key, value] of Object.entries(fileEnv)) {
      if (process.env[key] === undefined) {
        process.env[key] = value
      }
    }
  }

  return {
    appType: 'mpa',
    plugins: [netlify(), createCleanRoutesPlugin()],
    build: {
      rollupOptions: {
        input: {
          main: resolve(rootDir, 'index.html'),
          login: resolve(rootDir, 'login/index.html'),
          notes: resolve(rootDir, 'notes/index.html'),
          admin: resolve(rootDir, 'admin/index.html')
        }
      }
    }
  }
})
