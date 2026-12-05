import { splashStyles } from './styles.mjs'
import { splashRenderer } from './renderer.mjs'

export function splashPage(version = '') {
  const versionMarkup = /^v\d+\.\d+\.\d+\.\d+$/.test(version) ? `<br>VERSION ${version}` : ''
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:"><title>Wharnex · Starting</title><style>${splashStyles}</style><body><main>
  <header><span class="mark"><span class="core"></span></span><span class="brand">Wharnex<small>Desktop workspace</small></span><button id="close" aria-label="Close" title="Close"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header>
  <section class="content"><div class="eyebrow" id="phase">Preparing workspace</div><h1 class="title">Your workspace, ready.</h1><div class="status" id="status" role="status">Preparing your workspace…</div><div class="rail"><i></i></div></section>
  <section class="output collapsed" aria-label="Startup output"><div class="output-heading"><span class="output-title">Startup output</span><button type="button" id="copy-output" aria-label="Copy startup output" title="Copy startup output" disabled><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 9h11v11H9zM5 15H3V3h12v2"/></svg></button><button type="button" class="output-toggle" id="toggle-output" aria-expanded="false" aria-controls="logs" aria-label="Expand startup logs"><svg class="chevron" aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></button></div><div class="latest-output" id="latest-output" aria-label="Latest output"><span class="time"></span><span class="text">Waiting for process output…</span></div><div class="logs" id="logs" hidden tabindex="0" aria-label="Startup logs"><p class="waiting">Waiting for process output…</p></div></section>
  <footer><span id="follow-state">Following live output</span><span>LOCAL DESKTOP${versionMarkup}</span></footer>
  </main><script>${splashRenderer}</script></body></html>`
}
