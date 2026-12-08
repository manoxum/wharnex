import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { createDesktopWindowCreator } from './index.mjs'

function fixture({ loadError } = {}) {
  const events = []
  const desktopWindows = new Map()
  let mainWindow
  let quitting = false
  class FakeWindow extends EventEmitter {
    static all = []
    static getFocusedWindow() { return undefined }
    static getAllWindows() { return FakeWindow.all.filter((win) => !win.destroyed) }
    constructor(options) {
      super()
      this.options = options
      this.webContents = new EventEmitter()
      this.webContents.setWindowOpenHandler = (handler) => { this.openHandler = handler }
      this.webContents.replaceMisspelling = () => {}
      this.webContents.isDestroyed = () => this.isDestroyed()
      this.webContents.send = (...args) => events.push(args)
      this.webContents.session = { addWordToSpellCheckerDictionary() {} }
      FakeWindow.all.push(this)
      events.push('construct')
    }
    setTitle(title) { this.title = title }
    loadURL(url) {
      this.url = url
      events.push('load')
      return loadError ? Promise.reject(loadError) : Promise.resolve()
    }
    isDestroyed() { return Boolean(this.destroyed) }
    maximize() { this.maximized = true; events.push('maximize') }
    isMaximized() { return Boolean(this.maximized) }
    unmaximize() { events.push('unmaximize') }
    setFullScreen(fullscreen) { events.push(['fullscreen', fullscreen]) }
    setResizable(value) { events.push(['resizable', value]) }
    setMaximizable() {}
    setFullScreenable() {}
    setMaximumSize() {}
    setMinimumSize() {}
    setSize(width, height) { events.push(['size', width, height]) }
    center() {}
    flashFrame() {}
  }
  const createWindow = createDesktopWindowCreator({
    BrowserWindow: FakeWindow, Menu: { buildFromTemplate: () => ({ popup() {} }) },
    shell: { openExternal() {} }, randomUUID: () => 'generated', path: { join: (...parts) => parts.join('/') }, here: '/desktop',
    canonicalProjectPath: (value) => value, loadWindowPlacement: () => ({ width: 900, height: 600, maximized: true }),
    MIN_DESKTOP_WINDOW_SIZE: { width: 800, height: 500 }, desktopWindowTitle: (project) => `title:${project}`,
    DESKTOP_INSTANCE: 'test', DESKTOP_ICON: {}, securePreferences: (preferences) => preferences,
    desktopWindows, setMainWindow: (win) => { mainWindow = win }, getMainWindow: () => mainWindow,
    isQuitting: () => quitting, FRONTEND_URL: 'http://127.0.0.1:5173/', FRONTEND_RUNTIME_TOKEN: 'runtime',
    FRONTEND_ORIGIN: 'http://127.0.0.1:5173', installNativeSurfaceLifecycleGuard: () => events.push('guard'),
    suspendNativeSurfacesForWindow: () => events.push('suspend-surfaces'), spellcheckContextMenuTemplate: () => [],
    FRONTEND_RENDERER_RESTART_LIMIT: 5, publishChatGPTState: () => {},
    scheduleWindowLayoutPersistence: () => events.push('schedule-layout'),
    desktopWindowClose: { request: () => false, clear: () => events.push('clear-close') },
    rehomeChatGPTWorkers: () => events.push('rehome-workers'),
    closeInternalChatGPTBrowserForWindow: () => events.push('close-internal-browser'),
    closeChatGPTViewsForWindow: () => events.push('close-views'),
    releaseWindowProjects: () => events.push('release-projects'),
    persistWindowLayout: () => events.push('persist-layout'),
    refreshDesktopTray: () => events.push('refresh-tray'), isHTTPS: (url) => url.startsWith('https://'),
  })
  return { createWindow, events, desktopWindows, setQuitting: (value) => { quitting = value }, getMainWindow: () => mainWindow }
}

test('project windows retain saved maximized placement', () => {
  const { createWindow, events } = fixture()
  const state = createWindow('project-window', true, { recovery: { projects: ['/work/app'], activeProject: '/work/app' } })
  assert.ok(events.indexOf('maximize') < events.indexOf('load'))
  assert.ok(events.includes('maximize'))
  assert.equal(new URL(state.window.url).searchParams.get('wharnexWindowRole'), 'workspace')
  assert.notEqual(state.window.options.resizable, false)
  assert.equal(state.window.options.minWidth, 800)
})

test('created window loads the scoped local frontend after guards and persists its placement', () => {
  const { createWindow, events, desktopWindows, getMainWindow } = fixture()
  const state = createWindow('primary')
  assert.equal(state.id, 'primary')
  assert.equal(desktopWindows.get('primary'), state)
  assert.equal(getMainWindow(), state.window)
  assert.equal(state.window.options.frame, false)
  assert.equal(state.window.options.webPreferences.preload, '/desktop/preload.cjs')
  assert.deepEqual(events, ['construct', 'guard', 'load', 'persist-layout'])
  assert.equal(state.window.options.width, 720)
  assert.equal(state.window.options.resizable, false)
  const url = new URL(state.window.url)
  assert.equal(url.searchParams.get('wharnexWindowRole'), 'chooser')
  assert.equal(url.searchParams.get('wharnessWindow'), 'primary')
  assert.equal(url.searchParams.get('wharnessRuntime'), 'runtime')
  assert.equal(state.window.openHandler({ url: 'http://external.test/' }).action, 'deny')
  let blocked = false
  state.window.webContents.emit('will-navigate', { preventDefault() { blocked = true } }, 'https://external.test/')
  assert.equal(blocked, true)
})

test('close uses current quit state and releases owned resources in order', () => {
  const { createWindow, events, desktopWindows, setQuitting, getMainWindow } = fixture()
  const state = createWindow('primary')
  events.length = 0
  state.window.emit('close', {})
  assert.deepEqual(events, ['suspend-surfaces', 'rehome-workers'])
  setQuitting(true)
  state.window.destroyed = true
  state.window.emit('closed')
  assert.deepEqual(events, [
    'suspend-surfaces', 'rehome-workers', 'clear-close', 'close-internal-browser',
    'close-views', 'release-projects', 'refresh-tray',
  ])
  assert.equal(desktopWindows.size, 0)
  assert.equal(getMainWindow(), undefined)
})

test('a failed initial load reports a bounded error without including the runtime URL', async (t) => {
  const log = t.mock.method(console, 'error', () => {})
  const loadError = Object.assign(new Error('Could not open /?wharnessRuntime=private-value'), { code: 'ERR_CONNECTION_REFUSED' })
  const { createWindow } = fixture({ loadError })
  await assert.rejects(createWindow().initialLoad, { message: 'Não foi possível carregar a janela do Wharnex (ERR_CONNECTION_REFUSED).' })
  assert.doesNotMatch(log.mock.calls[0].arguments[0], /private-value/)
})

test('the chooser restores compact geometry after a window manager maximize or fullscreen action', () => {
  const { createWindow, events } = fixture()
  const state = createWindow('primary')
  events.length = 0
  state.window.emit('maximize')
  state.window.emit('enter-full-screen')
  assert.deepEqual(events, ['unmaximize', 'schedule-layout', ['fullscreen', false]])
})

test('acquiring a project in the chooser releases its fixed geometry and native guards', () => {
  const { createWindow, events } = fixture()
  const state = createWindow('primary')
  state.releaseProjectHome()
  assert.equal(state.projectHome, false)
  assert.equal(state.releaseProjectHome, undefined)
  assert.deepEqual(events.slice(-4), [['resizable', true], ['size', 900, 600], 'maximize', 'schedule-layout'])

  events.length = 0
  state.window.emit('maximize')
  state.window.emit('enter-full-screen')
  assert.deepEqual(events, ['schedule-layout', ['wharnex:windows:maximized', true]])
})
