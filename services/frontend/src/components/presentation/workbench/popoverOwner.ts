import { createContext, useContext } from 'react'

export const PopoverOwner = createContext('')
export const usePopoverOwner = () => useContext(PopoverOwner)

/** Nested overlays are portalled to the body, so DOM containment alone cannot identify them. */
export function belongsToPopover(target: EventTarget | null, id: string): boolean {
  if (!(target instanceof Element)) return false
  for (let node: Element | null = target; node; node = node.parentElement) {
    if (node.getAttribute('data-popover-owner')?.split(' ').includes(id)) return true
  }
  return false
}
