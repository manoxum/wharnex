export function projectName(path:string){return path.split(/[\\/]/).filter(Boolean).at(-1)||path}
export function projectLocation(path:string){
  const parts=path.replace(/\\/g,'/').split('/');parts.pop()
  const parent=parts.join('/').replace(/^\/home\/[^/]+/,'~')||'/'
  return parent.length>36?`…/${parts.filter(Boolean).slice(-2).join('/')}`:parent
}
