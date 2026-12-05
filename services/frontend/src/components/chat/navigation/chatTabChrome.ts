import { resourceGroupAppearance } from '../../presentation/tabs'

// A bounded selection perimeter leaves breathing room above and below the title.
export const chatGroupChrome = `
  ${resourceGroupAppearance} group/conversation relative inline-flex max-w-[210px] h-7 min-h-7 shrink-0 items-center overflow-hidden
  [&[draggable=true]_[role=tab]]:cursor-grab
`
export const chatActionChrome = `
  inline-grid h-6 w-6 shrink-0 place-items-center rounded-md border-0
  bg-transparent px-1 py-px text-whx-faint opacity-0 transition-[opacity,color,background] duration-120
  group-hover/conversation:opacity-100 group-data-[selected=true]/conversation:opacity-100
  focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[var(--theme-accent)]
  focus-visible:outline-offset-[-2px] disabled:cursor-default disabled:opacity-45
  hover:bg-whx-hover hover:text-whx-text [[data-theme=dark]_&]:text-whx-faint
`
