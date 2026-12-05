import { describe, expect, it } from 'vitest'
import { drawerResizeCeiling, WORKBENCH_CENTRE_MIN_PX, WORKBENCH_SIDE_PANEL_MIN_PX } from './workbenchResize'

// jsdom reports every rect as zero, so widths are stubbed per element.
function row(widths: { cls: string; width: number }[], available: number) {
  const body = document.createElement('div')
  body.className = 'workspace-body'
  const main = document.createElement('div')
  main.className = 'workspace-main-row'
  Object.defineProperty(main, 'getBoundingClientRect', { value: () => ({ width: available }) })
  for (const { cls, width } of widths) {
    const child = document.createElement('div')
    child.className = cls
    Object.defineProperty(child, 'getBoundingClientRect', { configurable: true, value: () => ({ width }) })
    main.appendChild(child)
  }
  body.appendChild(main)
  return { body, main }
}

describe('drawerResizeCeiling', () => {
  // The defect: each splitter derived its ceiling from a partial picture of
  // the row. The left one measured the opposite drawer only by
  // `.workspace-side-drawer-*`, so it never saw the Database panel; the right
  // one ignored the left drawer entirely. Whenever they disagreed the row
  // overflowed, and because the centre is flex-basis 0 it takes no share of
  // the shrinking - so the overflow came out of the *other* drawer, which read
  // as one panel pushing the panel on the far side.
  it('counts every sibling except the production centre wrapper and dragged panel', () => {
    const { body, main } = row([
      { cls: 'agent-activity-bar', width: 44 },
      { cls: 'agent-drawer workspace-side-drawer workspace-side-drawer-left', width: 400 },
      { cls: 'agent-drawer-splitter', width: 6 },
      { cls: 'workspace-center-column', width: 900 },
      { cls: 'workspace-right-splitter', width: 6 },
      { cls: 'workspace-right-drawer', width: 500 },
      { cls: 'workspace-right-rail', width: 44 },
    ], 1900)
    const left = main.querySelector('.workspace-side-drawer-left') as HTMLElement
    // `.workspace-center-column` is the direct flex child in App. Counting its
    // live width here would turn the current centre size into a false drag cap.
    // Everything except the centre and the dragged left drawer: 44+6+6+500+44.
    expect(drawerResizeCeiling(body, left, 240)).toBe(1900 - 600 - WORKBENCH_CENTRE_MIN_PX)

    const right = main.querySelector('.workspace-right-drawer') as HTMLElement
    // The Database splitter now counts the left drawer, which it never did.
    expect(drawerResizeCeiling(body, right, 360)).toBe(1900 - (44 + 400 + 6 + 6 + 44) - WORKBENCH_CENTRE_MIN_PX)
  })

  it('keeps only a small recoverable reserve for centre and side panels', () => {
    expect(WORKBENCH_SIDE_PANEL_MIN_PX).toBe(160)
    expect(WORKBENCH_CENTRE_MIN_PX).toBe(160)
  })

  it('never returns less than the panel minimum', () => {
    const { body, main } = row([
      { cls: 'workspace-side-drawer-left', width: 400 },
      { cls: 'workspace-center-column', width: 100 },
      { cls: 'workspace-right-drawer', width: 900 },
    ], 1000)
    const left = main.querySelector('.workspace-side-drawer-left') as HTMLElement
    expect(drawerResizeCeiling(body, left, 240)).toBe(240)
  })

  it('leaves the centre exactly its reserve and no more', () => {
    const { body, main } = row([
      { cls: 'workspace-side-drawer-left', width: 300 },
      { cls: 'workspace-center-column', width: 700 },
    ], 1000)
    const left = main.querySelector('.workspace-side-drawer-left') as HTMLElement
    // The centre must be free to shrink all the way down to the reserve, which
    // is far below the half-width it used to be pinned at.
    expect(drawerResizeCeiling(body, left, 240)).toBe(1000 - WORKBENCH_CENTRE_MIN_PX)
    expect(WORKBENCH_CENTRE_MIN_PX).toBeLessThan(500)
  })
})

// The bottom utility bar and task outlet are full-width overlays, not columns.
it('allows shrinking and growing again while full-width operational overlays are mounted', () => {
  const { body, main } = row([{ cls: 'rail', width: 48 }, { cls: 'panel', width: 360 }, { cls: 'splitter', width: 6 }, { cls: 'workspace-center-column', width: 866 }, { cls: 'utility', width: 1280 }, { cls: 'task-outlet', width: 1280 }], 1280)
  document.body.append(body)
  const panel = main.querySelector<HTMLElement>('.panel')!
  main.querySelector<HTMLElement>('.utility')!.style.position = 'absolute'
  main.querySelector<HTMLElement>('.task-outlet')!.style.position = 'absolute'
  expect(drawerResizeCeiling(body, panel, 200, 360)).toBe(866)
  Object.defineProperty(panel, 'getBoundingClientRect', { configurable: true, value: () => ({ width: 200 }) })
  expect(drawerResizeCeiling(body, panel, 200, 360)).toBe(866)
  body.remove()
})
