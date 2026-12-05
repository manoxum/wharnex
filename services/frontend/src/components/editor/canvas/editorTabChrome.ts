import { resourceGroupAppearance } from '../../presentation/tabs'
// Open documents use the shared resource tab semantics with compact IDE chrome.
export const editorTabBarChrome = 'flex h-[34px] min-w-0 flex-[0_0_34px] [[data-density=compact]_&]:h-8 [[data-density=compact]_&]:basis-8 items-center overflow-hidden border-0 border-b border-solid border-whx-border-soft rounded-t-xl bg-whx-bg p-0'

export const editorDocumentChrome = `
  ${resourceGroupAppearance} group/document relative flex h-7 [[data-density=compact]_&]:h-[26px] w-max min-w-0 max-w-[230px] shrink-0 items-center gap-0
`

export const editorCloseChrome = `
  ml-0.5 grid size-6 shrink-0 place-items-center rounded-md border-0 bg-transparent p-0 text-whx-faint opacity-0
  transition-[opacity,color,background-color] duration-[var(--motion-fast)] group-hover/document:opacity-100 group-focus-within/document:opacity-100
  group-data-[selected=true]/document:opacity-100 focus-visible:opacity-100 hover:bg-whx-hover hover:text-whx-text
`
