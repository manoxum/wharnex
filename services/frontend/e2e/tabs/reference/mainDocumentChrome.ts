// Independent visual reference for the rounded document contract in SoT/TABS.md
// and WORKBENCH_DESIGN.md (2026-12-04), replacing the superseded underline chrome.
export const mainDocumentChrome = String.raw`
* { box-sizing: border-box; }
.editor-tabs-scroll { display:flex; align-items:center; height:34px; overflow-x:auto; }
.editor-document { display:flex; flex:0 0 auto; align-items:center; width:max-content; max-width:230px; height:28px; gap:0; border:1px solid transparent; border-radius:8px; background:transparent; color:var(--theme-text-muted); }
.editor-document.active { border-color:color-mix(in srgb,var(--theme-tab-active) 38%,var(--theme-border)); background:color-mix(in srgb,var(--theme-tab-active) 9%,var(--theme-surface)); color:var(--theme-text); }
.editor-document > button { display:inline-flex; flex:1 1 0%; min-width:0; align-items:center; height:100%; gap:8px; overflow:hidden; white-space:nowrap; padding:0 0 0 8px; border:0; border-radius:8px; background:transparent; color:inherit; font:500 calc(11px * var(--ui-font-scale))/1 var(--ui-font-family); letter-spacing:normal; }
.editor-document [data-title] { min-width:0; max-width:150px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.editor-document [data-icon] { display:inline-flex; flex-shrink:0; }
.file-glyph { display:inline-grid; flex:0 0 18px; width:18px; height:18px; place-items:center; }
.file-glyph-mark { display:inline-grid; width:17px; height:17px; place-items:center; }
.editor-dirty { display:inline-flex; flex-shrink:0; align-items:center; gap:6px; }
.dirty-dot { width:6px; height:6px; margin-left:2px; border-radius:50%; background:var(--theme-warning); }
.editor-tab-close { display:grid; flex-shrink:0; place-items:center; width:24px; height:24px; margin-left:2px; }
`
