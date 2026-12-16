import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createDesktopWindowLayout } from './layout.mjs'
import { readDesktopCompositionSource } from '../../composition/entry/source.mjs'

const display = { workArea: { x: 0, y: 0, width: 1920, height: 1080 } }

test('window layout persists normal bounds and maximized state per durable window', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'wharnex-window-layout-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const live = { id: 'primary', transientSurface: false, window: {
    isDestroyed: () => false,
    getNormalBounds: () => ({ x: 20, y: 30, width: 1540, height: 960 }),
    isMaximized: () => true,
  } }
  const transient = { id: 'surface', transientSurface: true, window: { isDestroyed: () => false } }
  const windows = new Map([[live.id, live], [transient.id, transient]])
  const layout = createDesktopWindowLayout({ userDataPath: () => dir, windows, displays: () => [display] })

  layout.persist()
  const saved = JSON.parse(await readFile(path.join(dir, 'wharness-window-layout.json'), 'utf8'))
  assert.deepEqual(saved, {
    version: 3, windows: ['primary'],
    bounds: { primary: { x: 20, y: 30, width: 1540, height: 960 } },
    maximized: { primary: true },
  })
  assert.deepEqual(layout.loadWindowLayout(), ['primary'])
  assert.deepEqual(layout.loadWindowPlacement('primary'), { ...saved.bounds.primary, maximized: true })
})

test('window layout keeps old sizes and avoids reopening a window off screen', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'wharnex-window-layout-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await writeFile(path.join(dir, 'wharness-window-layout.json'), JSON.stringify({
    windows: ['primary', '../invalid'], sizes: { primary: { x: 5000, y: 5000, width: 1200, height: 800 } },
  }))
  const layout = createDesktopWindowLayout({ userDataPath: () => dir, windows: new Map(), displays: () => [display] })
  assert.deepEqual(layout.loadWindowLayout(), ['primary'])
  assert.deepEqual(layout.loadWindowPlacement('primary'), { width: 1540, height: 960, maximized: false })
})

test('window creation still uses the layout module and persists live movement', async () => {
  const [main, runtime, assembly, creation, entry, layout, create] = await Promise.all([
    readDesktopCompositionSource(),
    readFile(new URL('../../composition/window/runtime.mjs', import.meta.url), 'utf8'),
    readFile(new URL('../../composition/window/assembly/runtime.mjs', import.meta.url), 'utf8'),
    readFile(new URL('../../composition/window/creation-runtime.mjs', import.meta.url), 'utf8'),
    readFile(new URL('../../composition/entry/runtime.mjs', import.meta.url), 'utf8'),
    readFile(new URL('./layout.mjs', import.meta.url), 'utf8'),
    readFile(new URL('../lifecycle/create/window.mjs', import.meta.url), 'utf8'),
  ])

  assert.match(main, /compose\(ctx, 'window-assembly', createDesktopWindowAssembly, \{/)
  assert.match(assembly, /createDesktopWindowRuntime\(\{/)
  assert.match(runtime, /const persistWindowLayout = desktopWindowLayout\.persist/)
  assert.match(runtime, /const loadWindowPlacement = desktopWindowLayout\.loadWindowPlacement/)
  assert.match(main, /compose\(ctx, 'entrypoint', \(deps\) => \(\{ desktopEntrypoint: createDesktopEntrypointRuntime\(deps\) \}\)/)
  assert.match(entry, /createDesktopWindowCreationRuntime\(\{ \.\.\.deps, \.\.\.monitor,/)
  assert.match(entry, /suspendNativeSurfacesForWindow: \(state\) => \{ if \(state\.id === 'browser-monitor'\) monitor\.releaseBrowserMonitor\(state\)/)
  assert.match(creation, /const createWindow = createDesktopWindowCreator\(\{[\s\S]*loadWindowPlacement[\s\S]*scheduleWindowLayoutPersistence/)
  assert.match(layout, /JSON\.stringify\(\{ version: 3, windows: validIds, bounds, maximized, lastWorkspace \}\)/)
  assert.match(layout, /getNormalBounds/)
  assert.match(layout, /function loadWindowPlacement\(id, restorePlacement = false\)/)
  assert.match(create, /const initialWindowPlacement = surface \? \{ width: 1280, height: 820, maximized: false \} : loadWindowPlacement\(launch\.placementFrom \|\| id, launch\.restorePlacement === true\)/)
  assert.match(create, /width: initialWindowPlacement\.width/)
  assert.match(create, /height: initialWindowPlacement\.height/)
  assert.match(create, /win\.on\('resize', scheduleWindowLayoutPersistence\)/)
  assert.match(create, /win\.on\('move', scheduleWindowLayoutPersistence\)/)
  assert.match(create, /if \(!surface && !homeOptions && initialWindowPlacement\.maximized\) win\.maximize\(\)/)
  assert.doesNotMatch(create, /windowStatePersistence/)
})

test('closing a maximized workspace preserves its placement across chooser creation and reopening', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'wharnex-window-layout-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const workspace = { id: 'workspace', window: {
    isDestroyed: () => false,
    getNormalBounds: () => ({ x: 40, y: 50, width: 1350, height: 810 }),
    isMaximized: () => true,
  } }
  const chooser = { id: 'chooser', projectHome: true, window: {
    isDestroyed: () => false, isMaximized: () => false,
    getNormalBounds: () => ({ x: 20, y: 30, width: 720, height: 520 }),
  } }
  const windows = new Map([[workspace.id, workspace], [chooser.id, chooser]])
  const layout = createDesktopWindowLayout({ userDataPath: () => dir, windows, displays: () => [display] })
  assert.deepEqual(layout.loadWindowPlacement(workspace.id), { x: 40, y: 50, width: 1350, height: 810, maximized: true })
  layout.persist(undefined, workspace)
  assert.equal(layout.loadWindowPlacement(workspace.id, true).restoringWorkspace, true)
  windows.delete(workspace.id)
  layout.persist()
  assert.deepEqual(layout.loadWindowLayout(), ['chooser'])
  assert.equal(layout.loadWindowPlacement(chooser.id, true).restoringWorkspace, undefined)
  assert.deepEqual(layout.loadWindowPlacement('another-workspace'), { x: 40, y: 50, width: 1350, height: 810, maximized: true })
})

test('startup layout skips stale chooser ids so only saved workspaces reopen', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'whx-layout-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await writeFile(path.join(dir, 'wharness-window-layout.json'), JSON.stringify({ version: 3, windows: ['chooser-a', 'ws-1', 'chooser-b', 'ws-2'], bounds: { 'ws-1': { width: 1200, height: 800 }, 'ws-2': { width: 1200, height: 800 } } }))
  const layout = createDesktopWindowLayout({ userDataPath: () => dir, windows: new Map(), displays: () => [] })
  assert.deepEqual(layout.loadWindowLayout(), ['ws-1', 'ws-2'])
})
