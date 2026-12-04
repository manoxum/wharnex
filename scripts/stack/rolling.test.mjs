import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const source = fileURLToPath(new URL('./rolling.sh', import.meta.url))

// A fake Docker whose containers live in files: state/<id> holds
// "<status> <health>", logs/<id> the container log, labels/<id>.<key> a label.
const fakeDocker = `#!/bin/sh
d=$ROLL_TEST_DIR
case "$1" in
  inspect)
    format=$3; id=$4
    case "$format" in
      *wharnex.handover*) cat "$d/labels/$id.handover" 2>/dev/null ;;
      *wharnex.gateway-resolution*) cat "$d/labels/$id.gateway" 2>/dev/null ;;
      *State.Status*) [ -f "$d/state/$id" ] && cat "$d/state/$id" || { echo gone; exit 1; } ;;
    esac ;;
  logs) for last; do :; done; cat "$d/logs/$last" 2>/dev/null ;;
  stop) echo "stop $4" >>"$d/actions"; echo 'exited ' >"$d/state/$4"
        # The standby takes over once the owner leaves, or dies doing so.
        if [ -n "$FAIL_AFTER_STOP" ]; then echo 'exited ' >"$d/state/new"; else echo 'running healthy' >"$d/state/new"; fi ;;
  start) echo "start $2" >>"$d/actions"; echo 'running healthy' >"$d/state/$2" ;;
  rm) shift; [ "$1" = -f ] && shift; echo "rm $1" >>"$d/actions"; rm -f "$d/state/$1"; grep -vx "$1" "$d/ps" >"$d/ps.next"; mv "$d/ps.next" "$d/ps" ;;
esac
`

function scenario({ gateway = 'dynamic', handover = 'v1', newState = 'running starting', newLog = 'runtime handover: preloaded 3 sessions in 1ms', failAfterStop = '' } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'wharnex-rolling-'))
  for (const sub of ['bin', 'state', 'logs', 'labels']) mkdirSync(path.join(dir, sub))
  writeFileSync(path.join(dir, 'bin', 'docker'), fakeDocker, { mode: 0o700 })
  writeFileSync(path.join(dir, 'ps'), 'old\n')
  writeFileSync(path.join(dir, 'state', 'old'), 'running healthy\n')
  writeFileSync(path.join(dir, 'state', 'gw'), 'running healthy\n')
  writeFileSync(path.join(dir, 'labels', 'gw.gateway'), `${gateway}\n`)
  writeFileSync(path.join(dir, 'labels', 'old.handover'), `${handover}\n`)
  const compose = `compose() {
    case "$1 $2" in
      'ps -q') [ "$3" = gateway ] && echo gw || cat "$ROLL_TEST_DIR/ps" ;;
      'up -d') echo new >>"$ROLL_TEST_DIR/ps"; echo up >>"$ROLL_TEST_DIR/actions"
               printf '%s\\n' "$NEW_STATE" >"$ROLL_TEST_DIR/state/new"; printf '%s\\n' "$NEW_LOG" >"$ROLL_TEST_DIR/logs/new" ;;
    esac
  }`
  const result = spawnSync('sh', ['-c', `${compose}; . "$1"; roll_service backend 2`, 'roll', source], {
    env: { ...process.env, PATH: `${path.join(dir, 'bin')}:${process.env.PATH}`, ROLL_TEST_DIR: dir,
      WHARNEX_ROLL_DNS_SETTLE: '0', NEW_STATE: newState, NEW_LOG: newLog, FAIL_AFTER_STOP: failAfterStop },
    encoding: 'utf8',
  })
  const actions = existsSync(path.join(dir, 'actions')) ? readFileSync(path.join(dir, 'actions'), 'utf8').trim().split('\n') : []
  rmSync(dir, { recursive: true, force: true })
  return { status: result.status, actions, stderr: result.stderr }
}

test('a stack that cannot roll is left to the recreate path untouched', () => {
  assert.deepEqual(scenario({ gateway: '' }), { status: 2, actions: [], stderr: '' })
  assert.deepEqual(scenario({ handover: '' }), { status: 2, actions: [], stderr: '' },
    'a backend without the runtime lock must not get a concurrent replacement')
})

test('the replacement waits in standby, then the old backend stops and is removed', () => {
  const run = scenario({ newState: 'running starting' })
  assert.equal(run.status, 0, run.stderr)
  assert.deepEqual(run.actions, ['up', 'stop old', 'rm old'])
})

test('a replacement that never reaches standby is removed and the running backend kept', () => {
  const run = scenario({ newState: 'exited ', newLog: 'boom' })
  assert.equal(run.status, 1)
  assert.deepEqual(run.actions, ['up', 'rm new'])
})

test('a replacement that fails after takeover is removed and the previous backend restarted', () => {
  const run = scenario({ newState: 'running starting', failAfterStop: '1' })
  assert.equal(run.status, 1)
  assert.deepEqual(run.actions, ['up', 'stop old', 'rm new', 'start old'])
})

test('a replacement that found no owner to wait for is accepted once healthy', () => {
  const run = scenario({ newState: 'running healthy', newLog: 'kernl backend listening on :8080' })
  assert.equal(run.status, 0, run.stderr)
  assert.deepEqual(run.actions, ['up', 'stop old', 'rm old'])
})
