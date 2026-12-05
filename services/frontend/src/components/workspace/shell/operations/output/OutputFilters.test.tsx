import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { OutputBrowser } from './OutputBrowser'

it('keeps advanced output filters reachable while the initial toolbar stays compact', () => {
  render(<OutputBrowser events={[]}/>)
  expect(screen.queryByLabelText('Nível da saída')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Output filters' }))
  expect(screen.getByLabelText('Nível da saída')).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Nível da saída'), { target: { value: 'error' } })
  expect((screen.getByLabelText('Nível da saída') as HTMLSelectElement).value).toBe('error')
  expect(screen.getByLabelText('Data da saída (UTC)')).toBeTruthy()
})
