import { primaryAppearance } from '../../../shared/appearance/index.mjs'
import { startupThemeTokens } from './tokens.mjs'
import { readStartupPreferences } from './preferences.mjs'
export { startupThemeTokens } from './tokens.mjs'
export { readStartupPreferences } from './preferences.mjs'

const themes = ['original', 'jetbrains-darcula', 'jetbrains-light', 'vscode-dark', 'vscode-light', 'high-contrast']
const accents = ['brand', 'blue', 'violet', 'orange', 'rose', 'cyan']

export function startupAppearance({ preferences = {}, dark = false, systemAccent, tokens = startupThemeTokens() } = {}) {
  const theme = themes.includes(preferences.theme) ? preferences.theme : 'original'
  const accent = accents.includes(preferences.accent) ? preferences.accent : 'brand'
  const scheme = theme === 'original' ? (dark ? 'dark' : 'light') : ['jetbrains-light', 'vscode-light'].includes(theme) ? 'light' : 'dark'
  const nativeAccent = accent === 'brand' && /^#[0-9a-f]{6}$/i.test(systemAccent || '') ? `--theme-accent:${systemAccent};` : ''
  return {
    attributes: `data-ui-theme="${theme}" data-ui-accent="${accent}" data-theme="${scheme}"`,
    dark: scheme === 'dark',
    script: `Object.assign(document.documentElement.dataset,${JSON.stringify({ uiTheme: theme, uiAccent: accent, theme: scheme })});(${applyPrimaryAppearance.toString()})(${primaryAppearance.toString()});`,
    css: `${tokens}\n:root[data-theme][data-ui-theme][data-ui-accent]{${nativeAccent}}:root{color-scheme:${scheme};--bg:var(--theme-bg);--surface:var(--theme-surface);--raised:var(--theme-muted);--border:var(--theme-border);--text:var(--theme-text);--muted:var(--theme-text-muted);--accent:var(--theme-accent);--error:var(--theme-danger)}`,
  }
}

export function readStartupAppearance(options = {}) {
  return startupAppearance({ ...options, preferences: readStartupPreferences(options) })
}

function applyPrimaryAppearance(resolve) {
  const root = document.documentElement;
  const probe = document.createElement('span');
  probe.style.color = 'var(--theme-accent)';
  root.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  const match = color.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (!match) return;
  const appearance = resolve(match.slice(1, 4).map(Number));
  root.style.setProperty('--resolved-primary-color', appearance.background);
  root.style.setProperty('--resolved-accent-foreground', appearance.foreground);
}
