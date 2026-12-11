import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, copyFileSync, rmSync, writeFileSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const lib = join(dirname(fileURLToPath(import.meta.url)), 'connectivity.sh');
const run = (script, env = {}) =>
  spawnSync('sh', ['-c', `. "${lib}"; ${script}`], { env: { PATH: process.env.PATH, HOME: process.env.HOME, ...env } }).status;

test('WHARNEX_OFFLINE overrides the probe in both directions', () => {
  assert.equal(run('wharnex_registry_reachable', { WHARNEX_OFFLINE: '1' }), 1);
  assert.equal(run('wharnex_registry_reachable', { WHARNEX_OFFLINE: '0' }), 0);
});

test('an unreachable host is reported offline', () => {
  assert.notEqual(run('wharnex_registry_reachable', { WHARNEX_CONNECTIVITY_HOST: 'nonexistent.invalid' }), 0);
});

test('the last build is usable only with a stamp and Electron installed', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'whx-conn-'));
  const home = mkdtempSync(join(tmpdir(), 'wharnex-conn-home-'));
  t.after(() => { rmSync(root, { recursive: true, force: true }); rmSync(home, { recursive: true, force: true }) });
  mkdirSync(join(root, 'scripts/project-state'), { recursive: true });
  copyFileSync(new URL('../project-state/location.sh', import.meta.url), join(root, 'scripts/project-state/location.sh'));
  const check = (script) => run(script, { HOME: home });
  assert.equal(check(`wharnex_last_build_usable "${root}"`), 1);
  const state = join(home, '.wharnex', root.split('/').at(-1));
  mkdirSync(state, { recursive: true });
  writeFileSync(join(state, '.wharnex-project'), root);
  writeFileSync(join(state, 'build-success'), '');
  assert.equal(check(`wharnex_last_build_usable "${root}"`), 1);
  const bin = join(root, 'services/desktop/node_modules/.bin');
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, 'electron'), '#!/bin/sh\n');
  chmodSync(join(bin, 'electron'), 0o755);
  assert.equal(check(`wharnex_last_build_usable "${root}"`), 0);
});
