// Wharnex Desk (Electron).
//   wharnex-desk-app --splash  janela de progresso do arranque (controlada pelo launcher)
//   wharnex-desk-app           assistente de setup inicial (se necessário) → aplicação
//
// Depois do setup, a aplicação é o Desktop completo do Wharnex (pasta ./wharnex, copiada de services/desktop no
// empacotamento), apontado para o gateway local. WHARNEX_DESK_SHELL=simple abre apenas uma janela com o gateway.
const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { execFile, spawn } = require('child_process');
const setup = require('./setup');

// Linux: o launcher passa --no-sandbox quando o helper chrome-sandbox não está configurado (o Chromium decide isso
// antes de este código correr); ao arrancar o executável à mão sem helper setuid use também --no-sandbox.

const isWin = process.platform === 'win32';
const DATA = process.env.WHARNEX_DESK_DATA
  || (isWin ? path.join(process.env.LOCALAPPDATA || app.getPath('userData'), 'WharnexDesk')
    : path.join(process.env.XDG_DATA_HOME || path.join(app.getPath('home'), '.local', 'share'), 'wharnex-desk'));
const LAUNCHER = process.env.WHARNEX_DESK_LAUNCHER
  || (process.env.WHARNEX_DESK_ROOT ? path.join(process.env.WHARNEX_DESK_ROOT, isWin ? 'wharnex-desk.exe' : 'wharnex-desk') : '');
const isSplash = process.argv.includes('--splash');
const currentUrl = () => process.env.WHARNEX_DESK_URL || setup.gatewayUrl(DATA);

const touch = (f) => { if (f) try { fs.writeFileSync(f, ''); } catch { /* best effort */ } };
const webPrefs = (extra = {}) => ({ contextIsolation: true, sandbox: true, nodeIntegration: false, ...extra });

// ---------- splash ----------
function openSplash() {
  const statusFile = process.env.WHARNEX_DESK_SPLASH_STATUS_FILE;
  const win = new BrowserWindow({
    width: 460, height: 300, frame: false, resizable: false, show: false, alwaysOnTop: true, center: true,
    backgroundColor: '#0f172a', webPreferences: webPrefs(),
  });
  win.loadFile(path.join(__dirname, 'splash.html'));
  win.once('ready-to-show', () => { win.show(); touch(process.env.WHARNEX_DESK_SPLASH_READY_FILE); });
  let last = '';
  const tick = () => {
    if (win.isDestroyed()) return;
    let msg = '';
    try { msg = fs.readFileSync(statusFile, 'utf8').trim(); } catch { /* ainda não existe */ }
    const failed = !!statusFile && fs.existsSync(statusFile + '.failed');
    const key = msg + failed;
    if (key !== last && !win.webContents.isLoading()) {
      last = key;
      win.webContents.executeJavaScript(`window.render(${JSON.stringify(msg)}, ${failed})`).catch(() => {});
    }
  };
  setInterval(tick, 300);
  win.webContents.on('did-finish-load', tick);
}

// ---------- aplicação ----------
function restartServices() {
  return new Promise((resolve, reject) => {
    if (!LAUNCHER) return reject(new Error('launcher não localizado (WHARNEX_DESK_LAUNCHER).'));
    execFile(LAUNCHER, ['--restart'], { windowsHide: true, timeout: 600000 }, (err, _o, stderr) =>
      err ? reject(new Error((stderr || err.message).trim())) : resolve());
  });
}

function wharnexMain() {
  const file = path.join(__dirname, '..', 'wharnex', 'main.mjs');
  return process.env.WHARNEX_DESK_SHELL === 'simple' || !fs.existsSync(file) ? null : file;
}

// O Desktop completo configura o processo antes de o Electron estar "ready" (aceleração, flags, lock), por isso
// tem de ser importado à entrada; daí que o setup termine com um relançamento em vez de abrir a app no mesmo processo.
function importFullApp() {
  const file = wharnexMain();
  if (!file) return null;
  const url = currentUrl();
  const values = { ...setup.defaults(), ...setup.load(DATA) };
  // Perfil próprio: não partilha userData nem o bloqueio de instância única com outro Wharnex instalado na máquina.
  // (sempre definido aqui, mesmo que o ambiente herdado traga outro: nunca partilhar o perfil de um Wharnex já instalado)
  process.env.WHARNESS_DESKTOP_USER_DATA_DIR = process.env.WHARNEX_DESK_USER_DATA_DIR || path.join(DATA, 'electron');
  process.env.WHARNESS_FRONTEND_URL = url; // o gateway serve frontend e /api
  process.env.WHARNESS_API_URL = url;
  if (values.WHARNESS_INSTANCE_ID) process.env.WHARNESS_INSTANCE_ID = values.WHARNESS_INSTANCE_ID;
  return import(pathToFileURL(file).href);
}

function openSimple(url) {
  const win = new BrowserWindow({ width: 1366, height: 860, show: false, autoHideMenuBar: true, webPreferences: webPrefs() });
  const load = () => win.loadURL(url);
  win.once('ready-to-show', () => { win.show(); touch(process.env.WHARNEX_DESK_DESKTOP_READY_FILE); });
  // Reintenta se o gateway ainda não responde.
  win.webContents.on('did-fail-load', (_e, code, _d, failed, isMain) => {
    if (isMain && failed.startsWith(url) && code !== -3) setTimeout(() => { if (!win.isDestroyed()) load(); }, 3000);
  });
  // Só o gateway local; links externos abrem no browser do sistema.
  win.webContents.setWindowOpenHandler(({ url: target }) => {
    if (/^https?:\/\//.test(target) && !target.startsWith(url)) require('electron').shell.openExternal(target);
    return { action: 'deny' };
  });
  load();
}

function openSetup() {
  const win = new BrowserWindow({
    width: 1000, height: 760, show: false, autoHideMenuBar: true,
    webPreferences: webPrefs({ preload: path.join(__dirname, 'preload.js') }),
  });
  win.once('ready-to-show', () => { win.show(); touch(process.env.WHARNEX_DESK_DESKTOP_READY_FILE); });
  win.loadFile(path.join(__dirname, 'setup.html'));

  const own = (e) => e.sender === win.webContents;
  ipcMain.handle('setup:init', (e) => (own(e) ? { steps: setup.STEPS, values: { ...setup.defaults(), ...setup.load(DATA) } } : null));
  ipcMain.handle('setup:validate', (e, values) => (own(e) ? setup.validate({ ...setup.defaults(), ...values }) : {}));
  ipcMain.handle('setup:diagnose', async (event, values) => {
    if (!own(event)) throw new Error('Origem inválida.');
    return require('./setup/diagnostics.cjs').diagnose(values);
  });
  ipcMain.handle('setup:save', async (e, values) => {
    if (!own(e)) return { ok: false, error: 'origem inválida' };
    let file;
    try { file = setup.save(DATA, values); } catch (err) { return { ok: false, errors: err.errors, error: err.message }; }
    restrictFile(file);
    win.webContents.send('setup:progress', 'A aplicar a configuração e a reiniciar os serviços…');
    try { await restartServices(); } catch (err) { return { ok: false, error: `Configuração gravada, mas o reinício dos serviços falhou: ${err.message}` }; }
    setTimeout(() => { app.relaunch(); app.exit(0); }, 300);
    return { ok: true };
  });
}

// setup.env pode conter a chave da API: só o próprio utilizador lê (Linux/macOS 0600; Windows ACL do utilizador).
function restrictFile(file) {
  if (!isWin) { fs.chmod(file, 0o600, () => {}); return; }
  const user = process.env.USERNAME;
  if (user) execFile('icacls', [file, '/inheritance:r', '/grant:r', `${user}:F`], { windowsHide: true }, () => {});
}

const configured = !isSplash && setup.isConfigured(DATA);
const fullApp = configured ? importFullApp() : null;
if (!isSplash && !fullApp && !app.requestSingleInstanceLock()) app.quit();
app.whenReady().then(async () => {
  if (isSplash) return openSplash();
  if (!configured) return openSetup();
  if (fullApp) {
    try {
      await fullApp;
      // A janela é criada pelo Desktop completo; dá-lhe tempo antes de o launcher fechar o splash.
      return setTimeout(() => touch(process.env.WHARNEX_DESK_DESKTOP_READY_FILE), 1500);
    } catch (err) {
      console.error('Desktop completo indisponível, a abrir a janela simples:', err);
    }
  }
  openSimple(currentUrl());
});
// «Sair» (tray ou fecho explícito) encerra o Desktop completo e, com ele, todos os serviços do desk (supervisor,
// base de dados, armazenamento, backend). O `--stop` corre desacoplado para sobreviver a este processo. O
// reinício pós-setup usa app.exit() (sem will-quit), por isso não derruba os serviços que acabou de reiniciar.
if (fullApp && LAUNCHER) {
  app.on('will-quit', () => {
    try { spawn(LAUNCHER, ['--stop'], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); }
    catch (err) { console.error('Não foi possível parar os serviços ao sair:', err); }
  });
}
// O Desktop completo gere o seu próprio ciclo de vida (janelas internas); o shell só encerra pelas suas janelas.
if (!fullApp) app.on('window-all-closed', () => app.quit());
