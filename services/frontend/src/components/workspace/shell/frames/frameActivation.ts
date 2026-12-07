export function publishActivation(frame: HTMLIFrameElement, active: boolean, projects: string[]) {
  try { frame.contentWindow?.postMessage({ type: 'wharness:project-active', active, projects }, window.location.origin) } catch { /* same-origin best effort */ }
}
