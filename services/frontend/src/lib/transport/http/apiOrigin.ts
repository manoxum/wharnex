/** Packaged pages reach the API through their gateway; only Vite dev defaults to 8888. */
export function resolveAPIOrigin(configured: string | undefined, production: boolean): string {
  return configured ?? (production ? '' : 'http://127.0.0.1:8888')
}
