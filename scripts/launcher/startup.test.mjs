import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { startupFixture } from './startup-fixture.mjs'

for (const blocker of ['rollback_failed', 'terminal']) {
  for (const entry of ['launcher', 'start']) {
    test(`${entry} preserves the previous runtime on repeated ${blocker} migration blocks`, t => {
      const fixture = startupFixture(t, { blocker })
      for (let attempt = 0; attempt < 2; attempt++) {
        const result = fixture.run(entry)
        assert.equal(result.status, entry === 'launcher' ? 0 : 23, result.stdout + result.stderr)
      }
      const trace = fixture.trace()
      assert.doesNotMatch(trace, /make (build|stop)|Nova versão pronta/)
      assert.equal(readFileSync(join(fixture.state, 'source-success.sha256'), 'utf8'), 'previous fingerprint\n')
      assert.equal(existsSync(join(fixture.home, '.wharnex/project')), false)
      if (entry === 'launcher') assert.equal(trace.match(/make start previous=1/g)?.length, 2)
      else assert.equal(trace.match(/stack ensure-previous/g)?.length, 2)
    })
  }
}

for (const entry of ['launcher', 'start']) {
  test(`${entry} reports a blocked migration without a previous build`, t => {
    const fixture = startupFixture(t, { previous: false })
    const result = fixture.run(entry)
    assert.equal(result.status, 1, result.stdout + result.stderr)
    assert.doesNotMatch(fixture.trace(), /make (build|stop|start)|stack /)
    const log = entry === 'launcher' ? readFileSync(join(fixture.state, 'logs/launcher.log'), 'utf8') : result.stderr
    assert.match(log, /No previous successful Wharnex build.*Resolve pending self-evolution/)
  })

  test(`${entry} does not claim activation after a stage-only successful build`, t => {
    const fixture = startupFixture(t, { blocker: null })
    const result = fixture.run(entry, { STAGE_ONLY: '1' })
    assert.equal(result.status, entry === 'launcher' ? 0 : 23, result.stdout + result.stderr)
    assert.equal(fixture.trace().match(/make build/g)?.length, 1)
    assert.doesNotMatch(fixture.trace(), /make stop|Nova versão pronta/)
    assert.match(fixture.trace(), entry === 'launcher' ? /make start previous=1/ : /stack ensure-previous/)
    assert.equal(readFileSync(join(fixture.home, '.wharnex/project/source-success.sha256'), 'utf8'), 'previous fingerprint\n')
  })
}

test('launcher resumes activation once the migration blocker clears, then starts without rebuilding', t => {
  const fixture = startupFixture(t)
  assert.equal(fixture.run().status, 0)
  unlinkSync(join(fixture.state, 'self-evolution/status'))
  const result = fixture.run()
  assert.equal(result.status, 0, result.stderr)
  assert.equal(existsSync(fixture.state), false)
  assert.match(fixture.trace(), /Nova versão pronta/)
  assert.match(fixture.trace(), /make stop previous=0/)
  assert.match(fixture.trace(), /make start previous=0/)
  assert.equal(fixture.run().status, 0)
  assert.equal(fixture.trace().match(/make build/g)?.length, 1)
})

test('direct startup resumes normal activation after the migration blocker clears', t => {
  const fixture = startupFixture(t)
  assert.equal(fixture.run('start').status, 23)
  unlinkSync(join(fixture.state, 'self-evolution/status'))
  const result = fixture.run('start')
  assert.equal(result.status, 23, result.stdout + result.stderr)
  assert.equal(existsSync(fixture.state), false)
  assert.match(fixture.trace(), /^stack ensure$/m)
  assert.equal(fixture.trace().match(/make build/g)?.length, 1)
})
