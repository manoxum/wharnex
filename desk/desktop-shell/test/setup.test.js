const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const setup = require('../src/setup');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'wd-setup-'));
const base = () => setup.defaults();

test('defaults são válidos (docker por omissão, sem consentimento local)', () => {
  assert.deepStrictEqual(setup.validate(base()), {});
  assert.strictEqual(base().HARNESS_SANDBOX, 'docker');
  assert.strictEqual(base().HARNESS_ALLOW_LOCAL_SANDBOX, 'false');
});

test('modo local exige consentimento explícito', () => {
  assert.ok(setup.validate({ ...base(), HARNESS_SANDBOX: 'local' }).HARNESS_ALLOW_LOCAL_SANDBOX);
  assert.deepStrictEqual(setup.validate({ ...base(), HARNESS_SANDBOX: 'local', HARNESS_ALLOW_LOCAL_SANDBOX: 'true' }), {});
});

test('planeador openai exige chave', () => {
  assert.ok(setup.validate({ ...base(), HARNESS_PLANNER: 'openai' }).OPENAI_API_KEY);
  assert.deepStrictEqual(setup.validate({ ...base(), HARNESS_PLANNER: 'openai', OPENAI_API_KEY: 'sk-x' }), {});
});

test('portas: intervalo, distintas e fora das internas', () => {
  assert.ok(setup.validate({ ...base(), WHARNEX_PORT_GATEWAY: '99999' }).WHARNEX_PORT_GATEWAY);
  assert.ok(setup.validate({ ...base(), WHARNEX_PORT_REMOTE: '6969' }).WHARNEX_PORT_REMOTE);
  assert.ok(setup.validate({ ...base(), WHARNEX_PORT_GATEWAY: '6981' }).WHARNEX_PORT_GATEWAY);
  assert.deepStrictEqual(setup.validate({ ...base(), WHARNEX_PORT_GATEWAY: '7000', WHARNEX_PORT_REMOTE: '7001' }), {});
});

test('DOCKER_HOST só aceita unix, npipe ou tcp em loopback', () => {
  for (const ok of ['', 'unix:///var/run/docker.sock', 'npipe:////./pipe/docker_engine', 'tcp://127.0.0.1:2375', 'tcp://localhost:2375'])
    assert.deepStrictEqual(setup.validate({ ...base(), WHARNEX_DOCKER_HOST: ok }), {}, ok);
  for (const bad of ['tcp://10.0.0.5:2375', 'ssh://u@h', 'http://x', 'unix://'])
    assert.ok(setup.validate({ ...base(), WHARNEX_DOCKER_HOST: bad }).WHARNEX_DOCKER_HOST, bad);
});

test('rejeita etiqueta, imagem, URL com credenciais e quebras de linha', () => {
  assert.ok(setup.validate({ ...base(), WHARNESS_INSTANCE_ID: 'a b' }).WHARNESS_INSTANCE_ID);
  assert.ok(setup.validate({ ...base(), HARNESS_RUNNER_IMAGE: 'x;rm -rf' }).HARNESS_RUNNER_IMAGE);
  assert.ok(setup.validate({ ...base(), OPENAI_BASE_URL: 'https://u:p@h/v1' }).OPENAI_BASE_URL);
  assert.ok(setup.validate({ ...base(), OPENAI_MODEL: 'a\nB=1' }).OPENAI_MODEL);
});

test('concorrência 1-8', () => {
  assert.ok(setup.validate({ ...base(), WHARNESS_PROJECT_EXECUTION_CONCURRENCY: '9' }).WHARNESS_PROJECT_EXECUTION_CONCURRENCY);
  assert.ok(setup.validate({ ...base(), WHARNESS_PROJECT_EXECUTION_CONCURRENCY: '0' }).WHARNESS_PROJECT_EXECUTION_CONCURRENCY);
});

test('save/isConfigured/load/gatewayUrl fazem round-trip e o ficheiro é 0600', () => {
  const d = tmp();
  assert.strictEqual(setup.isConfigured(d), false);
  assert.strictEqual(setup.gatewayUrl(d), 'http://127.0.0.1:6969');
  setup.save(d, { OPENAI_API_KEY: 'k=ey', WHARNEX_PORT_GATEWAY: '7100', WHARNEX_PORT_REMOTE: '7101' });
  assert.strictEqual(setup.isConfigured(d), true);
  assert.strictEqual(setup.load(d).OPENAI_API_KEY, 'k=ey');
  assert.strictEqual(setup.gatewayUrl(d), 'http://127.0.0.1:7100');
  if (process.platform !== 'win32') assert.strictEqual(fs.statSync(setup.envFile(d)).mode & 0o777, 0o600);
});

test('save recusa valores inválidos e não escreve nada', () => {
  const d = tmp();
  assert.throws(() => setup.save(d, { HARNESS_SANDBOX: 'local' }), /inválida/);
  assert.strictEqual(fs.existsSync(setup.envFile(d)), false);
});

test('todos os campos do template de serviços existem no esquema', () => {
  const tpl = fs.readFileSync(path.join(__dirname, '..', '..', 'config', 'supervisor.template.json'), 'utf8');
  for (const f of setup.FIELDS) assert.ok(tpl.includes('${' + f.key + '}'), `${f.key} não é usado pelo supervisor.template.json`);
});
