import { readFileSync } from 'node:fs'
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
      const suffix = query ? `?${query}` : ''
      if (pathname === '/login' || pathname === '/login/') {
        req.url = `/login/index.html${suffix}`
      } else if (pathname === '/notes' || pathname === '/notes/') {
        req.url = `/notes/index.html${suffix}`
      } else if (pathname === '/profile' || pathname === '/profile/') {
        req.url = `/profile/index.html${suffix}`
      } else if (pathname === '/docs' || pathname === '/docs/') {
        req.url = `/docs/index.html${suffix}`
      } else if (pathname === '/admin' || pathname === '/admin/') {
        req.url = `/admin/index.html${suffix}`
      } else if (pathname === '/privacy' || pathname === '/privacy/') {
        req.url = `/privacy/index.html${suffix}`
      } else if (pathname === '/terms' || pathname === '/terms/') {
        req.url = `/terms/index.html${suffix}`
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

function emitOpenApiSpecPlugin() {
  return {
    name: 'uninote-emit-openapi-spec',
    generateBundle() {
      const source = readFileSync(resolve(rootDir, 'docs/openapi.yaml'), 'utf8')
      this.emitFile({
        type: 'asset',
        fileName: 'docs/openapi.yaml',
        source
      })
    }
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
    plugins: [netlify(), createCleanRoutesPlugin(), emitOpenApiSpecPlugin()],
    build: {
      rollupOptions: {
        input: {
          main: resolve(rootDir, 'index.html'),
          login: resolve(rootDir, 'login/index.html'),
          notes: resolve(rootDir, 'notes/index.html'),
          profile: resolve(rootDir, 'profile/index.html'),
          docs: resolve(rootDir, 'docs/index.html'),
          admin: resolve(rootDir, 'admin/index.html'),
          privacy: resolve(rootDir, 'privacy/index.html'),
          terms: resolve(rootDir, 'terms/index.html')
        }
      }
    }
  }
})
