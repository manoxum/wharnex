export { WorkspaceWindowLoading } from './WorkspaceWindowLoading'

export function desktopWindowRole() {
  return new URLSearchParams(window.location.search).get('wharnexWindowRole')
}
