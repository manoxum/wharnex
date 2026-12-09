const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

async function loadStartupAppearance({ data, nativeTheme, systemPreferences, directory }) {
  const packaged = path.resolve(directory, '../wharnex');
  const desktop = fs.existsSync(path.join(packaged, 'splash/appearance/index.mjs')) ? packaged : path.resolve(directory, '../../../services/desktop');
  const { readStartupAppearance } = await import(pathToFileURL(path.join(desktop, 'splash/appearance/index.mjs')));
  const { readSystemAccent } = await import(pathToFileURL(path.join(desktop, 'window/appearance/index.mjs')));
  return readStartupAppearance({ stateDirectory: path.join(data, 'state'), dark: nativeTheme.shouldUseDarkColors, systemAccent: await readSystemAccent(systemPreferences) });
}

module.exports = { loadStartupAppearance };
