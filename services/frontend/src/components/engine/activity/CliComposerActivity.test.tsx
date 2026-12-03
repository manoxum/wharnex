import type { ReactNode } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ownCliActivity } from '../../../lib/engine/activity'
import { CliComposerActivity } from './CliComposerActivity'
import { CliActivityDot } from './CliActivityDot'

vi.mock('../CliUsageMeters', () => ({ CliUsageMeters: ({ working, controls }: { working: boolean; controls: { id: string; content: ReactNode }[] }) => <><output data-testid="usage-active">{String(working)}</output>{controls.map(({ id, content }) => <div key={id}>{content}</div>)}</> }))

describe('composer and conversation share CLI lifecycle', () => {
  it('updates the pause control, usage polling and tab dot on work and completion', () => {
    const owner = ownCliActivity('activity-ui'), background = ownCliActivity('background-ui')
    const pause = vi.fn(), resume = vi.fn()
    const panel = (hold?: { kind: 'paused'; since: number }) => <>
      <CliComposerActivity chatId="activity-ui" sessionId="session" engine="codex" hold={hold} onPause={pause} onResume={resume}/>
      <CliActivityDot chatId="activity-ui" hold={hold}/><CliActivityDot chatId="background-ui"/>
    </>
    const { rerender, unmount } = render(panel())
    expect(screen.getByRole('button', { name: 'Pausar a CLI' }).hasAttribute('disabled')).toBe(true)
    act(() => { owner.report('working'); background.report('working') })
    expect(screen.getAllByRole('img', { name: 'Engine em execução' })).toHaveLength(2)
    expect(screen.getByTestId('usage-active').textContent).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'Pausar a CLI' }))
    expect(pause).toHaveBeenCalledOnce()
    rerender(panel({ kind: 'paused', since: 1 }))
    fireEvent.click(screen.getByRole('button', { name: 'Retomar a CLI' }))
    expect(resume).toHaveBeenCalledOnce()
    act(() => owner.report('idle'))
    // An explicit pause remains resumable after Escape has made the CLI idle.
    expect(screen.getByRole('button', { name: 'Retomar a CLI' })).toBeTruthy()
    rerender(panel())
    expect(screen.getByRole('button', { name: 'Pausar a CLI' }).hasAttribute('disabled')).toBe(true)
    expect(screen.getAllByRole('img', { name: 'Engine em execução' })).toHaveLength(1)
    expect(screen.getByTestId('usage-active').textContent).toBe('false')
    unmount(); owner.dispose(); background.dispose()
  })
})
