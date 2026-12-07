import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ShellChrome } from './ShellChrome'

it('identifies Wharnex in the leading navigation column and keeps project switching available', () => {
  const { container } = render(<ShellChrome projects={['/tmp/alpha', '/tmp/gamma']} activeProject="/tmp/gamma" mode="agent" busy={false} onActivate={vi.fn()} onMode={vi.fn()} onSettings={vi.fn()} onUnbind={vi.fn()} onNewWindow={vi.fn()}/>)
  const bar = container.querySelector('.multi-project-bar')
  const brand = container.querySelector('[data-studio-brand]')
  const switcher = screen.getByRole('button', { name: 'Switch project: gamma' })
  expect(bar?.firstElementChild?.contains(brand!)).toBe(true)
  expect(brand?.textContent).toBe('Wharnex')
  expect(brand?.querySelector('.signal-core')).toBeTruthy()
  expect(bar?.children[1]?.contains(switcher)).toBe(true)
  expect(switcher.textContent).toContain('gamma')
  expect(switcher.getAttribute('aria-expanded')).toBe('false')
})

it('delimits the brand column with the shared navigation border', () => {
  const { container } = render(<ShellChrome projects={['/tmp/alpha']} activeProject="/tmp/alpha" mode="agent" busy={false} onActivate={vi.fn()} onMode={vi.fn()} onSettings={vi.fn()} onUnbind={vi.fn()} onNewWindow={vi.fn()}/>)
  const brand = container.querySelector('[data-studio-brand]')!
  expect(brand.classList.contains('!border-r')).toBe(true)
  expect(brand.classList.contains('!border-whx-border')).toBe(true)
})
