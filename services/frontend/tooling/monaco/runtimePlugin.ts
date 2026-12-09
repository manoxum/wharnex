import { createReadStream, cpSync, realpathSync, statSync } from 'node:fs'
import { extname, isAbsolute, relative, resolve } from 'node:path'
import type { Plugin } from 'vite'

const baseURL = '/monaco/vs/'
const mime: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.json': 'application/json' }

// Monaco ships executable vendor assets, including its own AMD/ESM loading.
// Serve their original bytes in dev instead of feeding them through Vite's JS
// transforms and injected source maps. Production copies the same distribution.
export function monacoRuntimePlugin(runtimePath: string): Plugin {
  const root = realpathSync(runtimePath)
  let outputDirectory = ''
  let building = false
  return {
    name: 'wharnex-monaco-runtime',
    configResolved(config) { outputDirectory = config.build.outDir; building = config.command === 'build' },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const pathname = (request.url || '').split('?')[0]
        if (!pathname.startsWith(baseURL)) { next(); return }
        if (request.method !== 'GET' && request.method !== 'HEAD') { response.statusCode = 405; response.end(); return }
        try {
          const suffix = decodeURIComponent(pathname.slice(baseURL.length))
          if (suffix.includes('\\') || suffix.includes('\0')) throw new Error('invalid asset path')
          const candidate = realpathSync(resolve(root, suffix))
          const rel = relative(root, candidate)
          if (!rel || rel === '..' || rel.startsWith('../') || rel.startsWith('..\\') || isAbsolute(rel)) throw new Error('outside distribution')
          const type = mime[extname(candidate)]
          const stat = statSync(candidate)
          if (!type || !stat.isFile()) throw new Error('unsupported asset')
          response.setHeader('Content-Type', `${type}; charset=utf-8`)
          response.setHeader('Content-Length', stat.size)
          response.setHeader('Cache-Control', 'no-cache')
          response.setHeader('X-Content-Type-Options', 'nosniff')
          if (request.method === 'HEAD') { response.end(); return }
          createReadStream(candidate).on('error', () => response.destroy()).pipe(response)
        } catch { response.statusCode = 404; response.end('Monaco asset unavailable') }
      })
    },
    writeBundle() {
      if (building && outputDirectory) cpSync(root, resolve(outputDirectory, 'monaco/vs'), { recursive: true })
    },
  }
}
