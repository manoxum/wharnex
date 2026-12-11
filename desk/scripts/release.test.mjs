import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const source = join(dirname(fileURLToPath(import.meta.url)), 'release.sh');

test('Windows release packaging writes the zip outside its source directory', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'wharnex-release-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const desk = join(root, 'desk');
  const scripts = join(desk, 'scripts');
  const output = join(desk, 'dist/win32');
  mkdirSync(join(scripts, 'gh-shim'), { recursive: true });
  mkdirSync(join(output, 'bin'), { recursive: true });
  mkdirSync(join(output, 'config'), { recursive: true });
  writeFileSync(join(root, 'VERSION'), 'v1.2.3\n');
  for (const path of ['bin/wharnex-backend.exe', 'wharnex-desk.exe', 'VERSION', 'config/supervisor.template.json', 'config/deps.json']) {
    writeFileSync(join(output, path), 'fixture');
  }
  const script = join(scripts, 'release.sh');
  writeFileSync(script, readFileSync(source));
  const result = spawnSync('bash', [script], {
    cwd: root,
    env: { ...process.env, PLATFORM: 'windows-amd64', PUBLISH: '0' },
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const archive = join(desk, 'dist/release/wharnex-desk-1.2.3-windows-amd64.zip');
  assert.ok(statSync(archive).size > 0);
});
