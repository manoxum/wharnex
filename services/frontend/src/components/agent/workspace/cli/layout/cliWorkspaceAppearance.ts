/** A CLI keeps its terminal above the composer at every width, including single-pane windows. */
export const cliWorkspaceAppearance = `
  !relative !grid !grid-cols-[minmax(0,1fr)] !grid-rows-[42px_minmax(0,1fr)_auto]
  [&>.agent-chat-switcher]:!col-start-1 [&>.agent-chat-switcher]:!col-end-2
  [&_.agent-surface-tabs]:!hidden
  [&>.agent-inspector-stage]:!col-start-1 [&>.agent-inspector-stage]:!row-start-2 [&>.agent-inspector-stage]:!row-end-3 [&>.agent-inspector-stage]:!flex
  [&>.agent-chat-stage]:!col-start-1 [&>.agent-chat-stage]:!row-start-3 [&>.agent-chat-stage]:!z-[6]
  [&>.agent-chat-stage]:!flex [&>.agent-chat-stage]:!h-auto [&>.agent-chat-stage]:!min-h-0
  [&>.agent-chat-stage]:!w-full [&>.agent-chat-stage]:!m-0 [&>.agent-chat-stage]:!px-0
  [&>.agent-chat-stage]:!pt-2 [&>.agent-chat-stage]:!justify-center [&>.agent-chat-stage]:!overflow-visible
  [&>.agent-chat-stage]:!border-0 [&>.agent-chat-stage]:!border-t [&>.agent-chat-stage]:!border-whx-border
  [&>.agent-chat-stage]:!bg-whx-bg [&>.agent-chat-stage]:!shadow-none
  [&>.agent-chat-stage_.composer]:!m-0 [&>.agent-chat-stage_.composer]:!min-h-0
`
