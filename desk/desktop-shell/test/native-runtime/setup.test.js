const { test } = require('node:test');
const assert = require('node:assert/strict');
const setup = require('../../src/setup');
const { diagnose } = require('../../src/setup/diagnostics.cjs');

test('wizard exposes deferred native configuration and validates explicit overrides', () => {
 const values=setup.defaults();
 assert.equal(values.WHARNEX_DOCKER_ENABLED,'true');
 assert.equal(values.WHARNEX_TERMINAL_SHELL,'');
 assert.deepEqual(setup.validate({...values,WHARNEX_DOCKER_CONTEXT:'desktop-linux'}),{});
 assert.ok(setup.validate({...values,WHARNEX_DOCKER_CONTEXT:'default',WHARNEX_DOCKER_HOST:'unix:///tmp/docker.sock'}).WHARNEX_DOCKER_CONTEXT);
 assert.ok(setup.validate({...values,WHARNEX_TOOLS_DIR:'relative'}).WHARNEX_TOOLS_DIR);
});
test('wizard diagnosis validates before launching tools', async () => {
 await assert.rejects(diagnose({WHARNEX_DOCKER_CONTEXT:'default\nINJECT=1'}),/inválido/);
});
