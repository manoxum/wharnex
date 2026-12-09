import { existsSync, readFileSync, mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer, request, type IncomingMessage, type ServerResponse } from 'node:http'
import { once } from 'node:events'
import { afterEach, expect, it } from 'vitest'
import type { ViteDevServer } from 'vite'
import { monacoRuntimePlugin } from './runtimePlugin'

const temporary: string[] = []
afterEach(() => { for (const path of temporary.splice(0)) rmSync(path, { recursive: true, force: true }) })

it('serves unchanged local Monaco bytes while denying traversal and non-asset files', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'wharnex-monaco-'))
  temporary.push(folder)
  const root = join(folder, 'vs')
  mkdirSync(root)
  const code = 'define([], () => ({ version: "fixture" }));\n'
  writeFileSync(join(root, 'loader.js'), code)
  writeFileSync(join(root, 'private.txt'), 'not a public asset')
  writeFileSync(join(folder, 'outside.js'), 'outside distribution')
  let middleware: (req: IncomingMessage, res: ServerResponse, next: () => void) => void = () => {}
  const plugin = monacoRuntimePlugin(root)
  const configure = plugin.configureServer
  if (typeof configure !== 'function') throw new Error('expected a configureServer function')
  configure.call({} as never, { middlewares: { use: (handler: typeof middleware) => { middleware = handler } } } as unknown as ViteDevServer)
  const server = createServer((req, res) => middleware(req, res, () => { res.statusCode = 404; res.end() }))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('missing test server address')
  const read = (path: string, method = 'GET') => new Promise<{ status: number; body: string; type?: string }>((resolve, reject) => {
    const req = request({ hostname: '127.0.0.1', port: address.port, path, method }, res => {
      let body = ''
      res.setEncoding('utf8')
      res.on('data', chunk => { body += chunk })
      res.on('end', () => resolve({ status: res.statusCode || 0, body, type: res.headers['content-type'] }))
    })
    req.on('error', reject)
    req.end()
  })
  try {
    expect(await read('/monaco/vs/loader.js')).toEqual({ status: 200, body: code, type: 'text/javascript; charset=utf-8' })
    expect((await read('/monaco/vs/loader.js', 'HEAD')).body).toBe('')
    expect((await read('/monaco/vs/loader.js', 'POST')).status).toBe(405)
    for (const path of ['../outside.js', '%2e%2e/outside.js', '%2Foutside.js', 'private.txt', '%00.js', '%ZZ.js', '..%5coutside.js']) {
      expect((await read('/monaco/vs/' + path)).status, path).toBe(404)
    }
    if (process.platform !== 'win32') {
      symlinkSync(join(folder, 'outside.js'), join(root, 'escape.js'))
      expect((await read('/monaco/vs/escape.js')).status).toBe(404)
    }
  } finally { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())) }
})

it('copies vendor bytes only after an actual bundle write', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'wharnex-monaco-build-'))
  temporary.push(folder)
  const root = join(folder, 'vs'), outDir = join(folder, 'output')
  mkdirSync(root)
  writeFileSync(join(root, 'loader.js'), 'original distribution')
  const plugin = monacoRuntimePlugin(root)
  if (typeof plugin.configResolved !== 'function' || typeof plugin.writeBundle !== 'function') throw new Error('missing build hooks')
  await plugin.configResolved.call({} as never, { command: 'build', build: { outDir } } as never)
  expect(existsSync(outDir)).toBe(false)
  expect(plugin.closeBundle).toBeUndefined()
  await plugin.writeBundle.call({} as never, {} as never, {} as never)
  expect(readFileSync(join(outDir, 'monaco/vs/loader.js'), 'utf8')).toBe('original distribution')
})
