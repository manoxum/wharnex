const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { tmpdir } = require('node:os');
const { openSplash } = require('../../src/startup/splash.cjs');

// Exercise the source-checkout path; packaging supplies the same palette module.
test('Desk bootstrap loads a themed isolated page before showing and releases its timer', async () => {
  const touched = [];
  const data = fs.mkdtempSync(path.join(tmpdir(), 'wharnex-desk-theme-'));
  fs.mkdirSync(path.join(data, 'state'));
  fs.writeFileSync(path.join(data, 'state/ui-preferences.json'), JSON.stringify({ theme: 'vscode-light', accent: 'violet' }));
  class Window extends EventEmitter {
    constructor(options) {
      super(); this.options = options;
      this.webContents = new EventEmitter();
      this.webContents.isLoading = () => false;
      this.webContents.executeJavaScript = async () => {};
    }
    async loadURL(url) { this.html = decodeURIComponent(url.split(',').slice(1).join(',')); }
    show() { this.shown = true; }
    isDestroyed() { return false; }
  }
  const win = await openSplash({ BrowserWindow: Window, nativeTheme: { shouldUseDarkColors: true }, systemPreferences: { getAccentColor: () => '112233ff' },
    data, touch: value => touched.push(value) });
  try {
    assert.equal(win.options.webPreferences.sandbox, true);
    assert.equal(win.options.webPreferences.nodeIntegration, false);
    assert.match(win.html, /data-ui-theme="vscode-light"/);
    assert.match(win.html, /data-ui-accent="violet"/);
    assert.equal(win.options.backgroundColor, '#f3f5f4');
    assert.equal(win.shown, undefined);
    win.emit('ready-to-show');
    assert.equal(win.shown, true);
    assert.equal(touched.length, 1);
  } finally { win.emit('closed'); fs.rmSync(data, { recursive: true, force: true }); }
});
