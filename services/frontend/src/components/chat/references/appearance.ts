import type { DirectiveKind } from '../../../lib/chat/composer/composerDirectives'
export function referenceTone(kind: DirectiveKind) {
  if (kind === 'ref') return 'bg-whx-info/10 text-whx-info'
  if (kind === 'attach' || kind === 'todo') return 'bg-whx-warning/10 text-whx-warning'
  if (kind === 'see') return 'bg-whx-success/10 text-whx-success'
  return 'bg-whx-primary/10 text-whx-primary'
}
export const referenceChipClass = 'group/reference-token !relative !inline-flex !h-7 !min-h-7 !max-w-[min(440px,calc(100vw-96px))] !min-w-0 !flex-row !flex-nowrap !items-center !gap-1 !overflow-hidden !rounded-md !border !border-transparent !bg-whx-primary/10 !px-1.5 !py-0 !align-middle !text-whx-primary !shadow-none !whitespace-nowrap !leading-none !mx-1 cursor-pointer select-none motion-safe:transition-colors hover:!border-whx-primary/25 hover:!bg-whx-primary/15 [&>span[contenteditable=false]]:!inline-flex [&>span[contenteditable=false]]:!min-w-0 [&>span[contenteditable=false]]:!flex-row [&>span[contenteditable=false]]:!flex-nowrap [&>span[contenteditable=false]]:!items-center'
export const referenceLabelClass = '!block !min-w-0 !max-w-[16ch] !flex-[0_1_auto] !truncate !font-sans !text-whx-label !font-medium !leading-5 !text-whx-primary'
export const referenceActionClass = '!grid !size-4 !min-h-0 !min-w-0 !shrink-0 !place-items-center !rounded !border-0 !bg-transparent !p-0 !text-whx-faint !shadow-none !leading-none hover:!bg-whx-primary/10 hover:!text-whx-primary focus-visible:!outline-whx-focus'

export const referenceActionsClass = 'inline-grid min-w-0 w-0 shrink-0 overflow-hidden opacity-0 motion-safe:transition-[width,opacity] motion-safe:duration-150 group-hover/reference-token:w-9 group-hover/reference-token:opacity-100 group-focus-within/reference-token:w-9 group-focus-within/reference-token:opacity-100 pointer-coarse:w-9 pointer-coarse:opacity-100'

export const referenceCardClass = 'relative flex w-fit min-w-0 max-w-[min(190px,100%)] flex-none items-center gap-1 overflow-hidden rounded-md border border-whx-border-soft bg-whx-surface pr-1 motion-safe:transition-colors hover:border-whx-primary/30'
export const referenceOpenClass = 'flex min-h-10 min-w-0 items-center gap-2 rounded-md !border-0 !bg-transparent px-2 py-1 text-left text-whx-text focus-visible:outline-whx-focus'
