import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ResourceValue } from './ResourceValue'

it('keeps a long Docker identifier readable and copies its complete original value', async () => {
  const value = `sha256:${'a'.repeat(64)}`
  const writeText = vi.fn(async () => undefined)
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  render(<ResourceValue label="Image ID" value={value}/>)
  expect(screen.getByTitle(value).textContent).toContain('…')
  fireEvent.click(screen.getByRole('button', { name: 'Copy Image ID' }))
  await waitFor(() => expect(writeText).toHaveBeenCalledWith(value))
  expect(await screen.findByTitle('Copied')).toBeTruthy()
})
