const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

// The wizard shares the packaged Desktop's public runtime contract; it never forwards planner secrets.
async function diagnose(values) {
  const packaged = path.join(__dirname, '..', '..', 'wharnex', 'native-runtime');
  const source = path.join(__dirname, '..', '..', '..', '..', 'services', 'desktop', 'native-runtime');
  const directory = fs.existsSync(path.join(packaged, 'probe.mjs')) ? packaged : source;
  const { decodeConfiguration, validateConfiguration } = await import(pathToFileURL(path.join(directory, 'config.mjs')).href);
  const { probeRuntime } = await import(pathToFileURL(path.join(directory, 'probe.mjs')).href);
  const keys = ['WHARNEX_DOCKER_ENABLED','WHARNEX_DOCKER_HOST','WHARNEX_DOCKER_CONTEXT','WHARNEX_TERMINAL_SHELL','WHARNEX_TOOLS_DIR','HARNESS_RUNNER_IMAGE'];
  const text = keys.map(key => `${key}=${String(values?.[key] ?? '')}`).join('\n');
  for (const key of keys) if (/[\p{Cc}]/u.test(String(values?.[key] ?? ''))) throw new Error('Valor inválido.');
  return probeRuntime(validateConfiguration(decodeConfiguration(text)));
}
module.exports = { diagnose };
