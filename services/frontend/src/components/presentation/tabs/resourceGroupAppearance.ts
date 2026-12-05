/** Resource titles and their close/save actions share one rounded selection surface. */
export const resourceGroupAppearance = `
  rounded-lg border border-solid border-transparent bg-transparent text-whx-faint shadow-none
  transition-colors hover:bg-whx-hover hover:text-whx-text
  data-[selected=true]:border-[color-mix(in_srgb,var(--theme-tab-active)_38%,var(--theme-border))]
  data-[selected=true]:bg-[color-mix(in_srgb,var(--theme-tab-active)_9%,var(--theme-surface))]
  data-[selected=true]:text-whx-text
`
