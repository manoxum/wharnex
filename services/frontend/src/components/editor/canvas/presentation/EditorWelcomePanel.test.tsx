import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { EditorWelcomePanel } from '../EditorWelcomePanel'
import { setLocalePreference } from '../../../../lib/workspace/localization'

afterEach(() => setLocalePreference('pt'))
it.each(['pt', 'en'] as const)('localizes editor entry actions and preserves their callbacks in %s', locale => {
  setLocalePreference(locale)
  const find = vi.fn(), search = vi.fn()
  render(<EditorWelcomePanel onFindFile={find} onSearch={search}/>)
  const title = locale === 'pt' ? 'Abra um ficheiro para começar a editar' : 'Open a file to start editing'
  expect(screen.getByText(title)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: locale === 'pt' ? 'Pesquisar ficheiros Shift ×2' : 'Find file Shift ×2' }))
  fireEvent.click(screen.getByRole('button', { name: locale === 'pt' ? 'Pesquisar no projeto' : 'Search project' }))
  expect(find).toHaveBeenCalledOnce()
  expect(search).toHaveBeenCalledOnce()
})
