/** Tool canvases keep navigation outside the conversation, including right-side tools. */
export function assistantDeskLayout(open: boolean) {
  return {
    root: '!flex-row [--desk-right-rail-width:0px] has-[>.workspace-side-rail-right]:[--desk-right-rail-width:48px] [[data-tool-rail=bottom]_&]:[--desk-right-rail-width:0px] [&>.workspace-side-rail-right]:!order-[30] [&>[data-panel-primary=true]]:!order-10 [&>[data-panel-tool=tasks]]:!order-10 [&>.workspace-side-splitter]:!hidden [&>[data-panel-primary=true][data-panel-overlay=true]]:!relative [&>[data-panel-primary=true][data-panel-overlay=true]]:!inset-auto [&>[data-panel-primary=true][data-panel-maximized=true]]:!relative [&>[data-panel-primary=true][data-panel-maximized=true]]:!inset-auto',
    centre: open ? '!flex !order-20 !z-[80] !flex-[0_0_var(--assistant-width,min(380px,38%))] !w-[var(--assistant-width,min(380px,38%))] !min-w-0 @max-[900px]/workbench:!absolute @max-[900px]/workbench:!top-0 @max-[900px]/workbench:!bottom-[var(--desk-utility-height)] @max-[900px]/workbench:!right-[var(--desk-right-rail-width)] @max-[900px]/workbench:!min-w-0 @max-[900px]/workbench:!w-[min(var(--assistant-width,380px),calc(100cqw-var(--desk-navigation-width)-var(--desk-right-rail-width)-8px))]' : '!hidden',
  }
}
