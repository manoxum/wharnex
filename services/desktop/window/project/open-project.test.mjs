import test from 'node:test'
import assert from 'node:assert/strict'
import { createProjectWindowOpening, projectWindowToReplace } from './open-project.mjs'

function fixture() {
  const events = []
  const windows = new Map()
  const scheduled = []
  let loaded, failed
  const initialLoad = new Promise((resolve, reject) => { loaded = resolve; failed = reject })
  function makeWindow(id, fields) {
    const state = { id, projects: new Set(), ...fields, window: {
      isDestroyed: () => !windows.has(id),
      isMinimized: () => false,
      show: () => events.push(['show', id]),
      focus: () => events.push(['focus', id]),
      close: () => { events.push(['close', id]); windows.delete(id) },
      destroy: () => { events.push(['destroy', id]); windows.delete(id) },
    } }
    windows.set(id, state)
    return state
  }
  const current = makeWindow('current', { projects: new Set(['/work/current']) })
  const flow = createProjectWindowOpening({
    desktopWindows: windows,
    createWindow: (_id, _persist, launch) => {
      const project = launch?.recovery?.activeProject
      events.push(['create', project || 'chooser'])
      return makeWindow(project ? 'project' : 'chooser', { initialLoad, projectHome: !project, projectOpener: launch?.projectOpener, hidden: launch?.hidden, placementFrom: launch?.placementFrom })
    },
    acquireProjectForWindow(state, path) { state.projects.add(path); events.push(['acquire', path]); return { ok: true } },
    releaseProjectForWindow(state, path) { events.push(['release', path]); return { ok: true, released: state.projects.delete(path), path } },
    sendToWindowState(state, _channel, { projectPath }) { events.push(['activate', state.id, projectPath]) },
    isProjectDirectory: (path) => path !== '/work/missing',
    schedule: (callback) => scheduled.push(callback),
  })
  return { ...flow, current, windows, events, loaded, failed, scheduled, makeWindow }
}

test('replacing waits for the destination load after claiming its project', async () => {
  const f = fixture()
  const result = f.open(f.current, { projectPath: '/work/next', replaceCurrent: true })
  assert.deepEqual(f.events, [['create', '/work/next'], ['acquire', '/work/next']])
  assert.equal(f.windows.get('project').placementFrom, 'current')
  assert.equal(f.scheduled.length, 0)
  f.loaded()
  assert.deepEqual(await result, { ok: true, windowId: 'project' })
  assert.equal(f.windows.has('current'), true)
  f.scheduled[0]()
  assert.deepEqual(f.events.slice(2), [['show', 'project'], ['focus', 'project'], ['close', 'current']])
})

test('the chooser retains its opener and a failed replacement leaves both windows available', async () => {
  const f = fixture()
  await f.open(f.current)
  const chooser = f.windows.get('chooser')
  assert.equal(projectWindowToReplace(chooser), f.current)
  const next = f.open(chooser, { projectPath: '/work/next', replaceCurrent: true })
  f.failed(new Error('load failed'))
  await assert.rejects(next, /load failed/)
  assert.equal(f.windows.has('current'), true)
  assert.equal(f.windows.has('chooser'), true)
  assert.equal(f.windows.has('project'), false)
  assert.equal(f.scheduled.length, 0)
})

test('opening separately leaves the original and repeated opens focus the existing owner', async () => {
  const f = fixture()
  const next = f.open(f.current, { projectPath: '/work/next', replaceCurrent: false })
  const duplicate = f.open(f.current, { projectPath: '/work/next', replaceCurrent: true })
  f.loaded()
  await next
  await duplicate
  assert.equal(f.windows.has('current'), true)
  assert.equal(f.scheduled.length, 0)
  assert.equal(f.events.filter(([event]) => event === 'create').length, 1)
  assert.ok(f.events.some(([event]) => event === 'activate'))
})

test('only releasing the last project transfers back to the compact chooser', async () => {
  const f = fixture()
  f.current.projects.add('/work/linked')
  await f.release(f.current, '/work/linked')
  assert.deepEqual(f.events, [['release', '/work/linked']])
  const result = f.release(f.current, '/work/current')
  assert.deepEqual(f.events.at(-1), ['create', 'chooser'])
  f.loaded()
  await result
  assert.equal(f.windows.get('chooser').projectHome, true)
  assert.equal(f.windows.get('chooser').hidden, true)
  assert.deepEqual(f.events.slice(-3), [['release', '/work/current'], ['show', 'chooser'], ['focus', 'chooser']])
  f.scheduled[0]()
  assert.equal(f.windows.has('current'), false)
})

test('a missing project cannot replace the current workspace', async () => {
  const f = fixture()
  await assert.rejects(f.open(f.current, { projectPath: '/work/missing', replaceCurrent: true }), /pasta do projeto/)
  assert.deepEqual(f.events, [])
  assert.equal(f.windows.has('current'), true)
})
test('empty workspaces asking for a chooser share the one already open', async () => {
  const { open, events, windows, makeWindow } = fixture()
  windows.delete('current')
  const emptyA = makeWindow('empty-a', {})
  const emptyB = makeWindow('empty-b', {})
  const first = await open(emptyA, {})
  const second = await open(emptyB, {})
  assert.equal(first.windowId, 'chooser')
  assert.equal(second.windowId, 'chooser')
  assert.equal(events.filter(([kind]) => kind === 'create').length, 1)
})
