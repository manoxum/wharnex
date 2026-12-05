// Named resource exceptions share semantics and keyboard behavior with standard tabs.
export type TabAppearance = 'workbench' | 'terminal' | 'conversation' | 'project' | 'document'

const workbenchChrome = `
  rounded-lg border border-solid border-transparent shadow-none font-medium! min-h-8 gap-2 px-3 py-1.5
  text-whx-label! text-whx-faint hover:bg-whx-hover hover:text-whx-text focus-visible:outline-[var(--theme-tab-active)]!
  aria-selected:border-[color-mix(in_srgb,var(--theme-tab-active)_38%,var(--theme-border))]
  aria-selected:bg-[color-mix(in_srgb,var(--theme-tab-active)_9%,var(--theme-surface))]
  aria-selected:text-whx-text aria-selected:font-semibold!
`

export const tabButtonAppearance: Record<TabAppearance, string> = {
  terminal: `
    rounded-lg border-0 shadow-none h-full min-h-0 min-w-0 flex-1 justify-start gap-[7px] font-semibold! py-0
    pl-[10px] pr-[7px] text-[length:calc(10.2px*var(--ui-font-scale))]! text-inherit
    focus-visible:outline-[var(--theme-accent)]!
  `,
  conversation: `
    rounded-lg border-0 shadow-none h-full min-h-0 min-w-0 max-w-[182px] gap-[7px] py-0 pl-[9px] pr-[7px]
    text-[length:calc(11px*var(--ui-font-scale))]! font-normal! normal-case tracking-normal text-whx-soft hover:text-whx-text
    aria-selected:text-whx-text aria-selected:font-semibold! focus-visible:outline-[var(--theme-accent)]!
    [.agent-chat-switcher_&]:h-full
  `,
  project: `
    h-[30px] shrink-0 items-center gap-1.5 overflow-visible cursor-pointer border border-solid border-transparent rounded-lg
    transition-[border-color,box-shadow,background,color] duration-160 ease-[ease]
    py-0 pl-2 pr-[30px] text-[length:calc(9px*var(--ui-font-scale))]! font-medium! text-whx-faint
    hover:bg-whx-hover hover:text-whx-text focus-visible:outline-[var(--theme-tab-active)]!
    aria-selected:border-[color-mix(in_srgb,hsl(var(--project-hue)_70%_48%)_38%,var(--theme-border))]
    aria-selected:bg-[color-mix(in_srgb,hsl(var(--project-hue)_70%_48%)_9%,var(--theme-surface))]
    aria-selected:text-whx-text
  `,
  document: `
    rounded-lg border-0 shadow-none h-full min-h-0 min-w-0 flex-1 justify-start gap-1.5
    py-0 pl-2 pr-0 text-[length:calc(11px*var(--ui-font-scale))]! font-medium! normal-case tracking-normal text-inherit
    focus-visible:outline-[var(--theme-accent)]!
  `,
  workbench: `${workbenchChrome} shrink-0 grow-0 justify-center`,
}
