export function appendDocument<T extends {path:string}>(documents: T[], incoming: T): T[] {
  return documents.some(document => document.path === incoming.path) ? documents : [...documents,incoming]
}
export function mergeRestoredDocuments<T extends {path:string}>(restored: T[], current: T[]): T[] {
  return [...new Map([...restored,...current].map(document => [document.path,document])).values()]
}
