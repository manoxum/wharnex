import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CliLimitBanner, CliPauseControl } from './CliRunControls'

describe('CLI run controls', () => {
  it('pauses a running CLI and resumes a paused one', () => {
    const onPause = vi.fn(); const onResume = vi.fn()
    const { rerender } = render(<CliPauseControl working onPause={onPause} onResume={onResume}/>)
    fireEvent.click(screen.getByRole('button', { name: /Pausar a CLI/ }))
    expect(onPause).toHaveBeenCalledOnce()
    rerender(<CliPauseControl hold={{ kind: 'paused', since: 1 }} onPause={onPause} onResume={onResume}/>)
    const resume = screen.getByRole('button', { name: /Retomar/ })
    expect(resume.textContent).toBe('')
    expect(resume.querySelector('svg')).toBeTruthy()
    fireEvent.click(resume)
    expect(onResume).toHaveBeenCalledOnce()
  })
  it('disables pause after the engine finishes its turn', () => {
    const onPause = vi.fn()
    render(<CliPauseControl working={false} onPause={onPause}/>)
    const pause = screen.getByRole('button', { name: /Pausar a CLI/ })
    expect(pause.hasAttribute('disabled')).toBe(true)
    fireEvent.click(pause)
    expect(onPause).not.toHaveBeenCalled()
  })
  it('hides the pause control while a usage limit holds the chat', () => {
    const { container } = render(<CliPauseControl hold={{ kind: 'limit', since: 1, message: 'limit' }}/>)
    expect(container.innerHTML).toBe('')
  })
  it('offers to resume now or automatically when the allowance returns', () => {
    const onResume = vi.fn(); const onAuto = vi.fn()
    render(<CliLimitBanner hold={{ kind: 'limit', since: 1, message: '5-hour limit reached', resetAt: Date.now() + 2 * 3_600_000 }} auto={false} onResume={onResume} onAuto={onAuto}/>)
    expect(screen.getByText(/Limite de uso atingido/)).toBeTruthy()
    expect(screen.getByText(/em 2h/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Retomar agora/ }))
    expect(onResume).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('checkbox', { name: /Retomar automaticamente/ }))
    expect(onAuto).toHaveBeenCalledWith(true)
  })
  it('says so when the CLI gave no reset time', () => {
    render(<CliLimitBanner hold={{ kind: 'limit', since: 1, message: 'Usage limit reached' }} auto onResume={vi.fn()} onAuto={vi.fn()}/>)
    expect(screen.getByText(/não indicou quando repõe/)).toBeTruthy()
  })
})
