const fs = require('node:fs');
const path = require('node:path');
const { loadStartupAppearance } = require('./appearance.cjs');

async function openSplash({ BrowserWindow, nativeTheme, systemPreferences, data, touch, directory = path.resolve(__dirname, '..') }) {
  const statusFile = process.env.WHARNEX_DESK_SPLASH_STATUS_FILE;
  let appearance;
  try { appearance = await loadStartupAppearance({ data, nativeTheme, systemPreferences, directory }); } catch { /* Bootstrap still opens if installed assets are incomplete. */ }
  const win = new BrowserWindow({
    width: 460, height: 300, frame: false, resizable: false, show: false, alwaysOnTop: true, center: true,
    backgroundColor: appearance?.dark === false ? '#f3f5f4' : '#13161b',
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  let html = fs.readFileSync(path.join(directory, 'splash.html'), 'utf8');
  if (appearance) html = html.replace('<html lang="pt">', `<html lang="pt" ${appearance.attributes}>`).replace('</style>', `${appearance.css}</style>`).replace('<script>', `<script>${appearance.script}`);
  win.once('ready-to-show', () => { win.show(); touch(process.env.WHARNEX_DESK_SPLASH_READY_FILE); });
  let last = '';
  const tick = () => {
    if (win.isDestroyed()) return;
    let msg = '';
    try { msg = fs.readFileSync(statusFile, 'utf8').trim(); } catch { /* The launcher has not produced status yet. */ }
    const failed = !!statusFile && fs.existsSync(statusFile + '.failed');
    const key = msg + failed;
    if (key !== last && !win.webContents.isLoading()) {
      last = key;
      win.webContents.executeJavaScript(`window.render(${JSON.stringify(msg)}, ${failed})`).catch(() => {});
    }
  };
  const timer = setInterval(tick, 300);
  win.once('closed', () => clearInterval(timer));
  win.webContents.on('did-finish-load', tick);
  await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  return win;
}
module.exports = { openSplash };
