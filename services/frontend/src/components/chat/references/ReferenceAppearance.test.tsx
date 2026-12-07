import { setLocalePreference } from '../../../lib/workspace/localization'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { DirectiveChipBlot } from './chip'
import { ReferenceCard } from './ReferenceCard'
import { canonicalDirective } from '../../../lib/chat/composer/composerDirectives'
import { ComposerRichEditor } from '../composer/ComposerRichEditor'
const value={kind:'ref',value:'linked/src/a.ts',project:'linked',path:'src/a.ts'} as const
it('keeps each rich directive as one atomic token with its complete canonical value',()=>{
  const node=DirectiveChipBlot.create(value)
  expect(node.getAttribute('contenteditable')).toBe('false')
  expect(canonicalDirective(DirectiveChipBlot.value(node))).toBe(canonicalDirective(value))
  expect(node.querySelectorAll('[data-directive-chip-action=configure]')).toHaveLength(1)
  expect(node.querySelectorAll('[data-directive-chip-action=remove]')).toHaveLength(1)
  expect(node.querySelector('.composer-directive-chip-label')?.textContent).toContain('a.ts')
})
it('keeps inline opening, configuration and removal as separate delegated actions',()=>{
  const open=vi.fn(),configure=vi.fn(),remove=vi.fn()
  const view=render(<ComposerRichEditor value="@{[ref]linked/src/a.ts}" onChange={vi.fn()} onClickDirective={open} onConfigureDirective={configure} onRemoveDirective={remove}/>)
  fireEvent.click(view.container.querySelector('.composer-directive-chip-label')!)
  expect(open.mock.calls[0][0]).toMatchObject(value)
  fireEvent.click(screen.getByRole('button',{name:'Configurar referência'}))
  expect(configure.mock.calls[0][0]).toMatchObject(value);expect(remove).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button',{name:'Remover'}))
  expect(remove.mock.calls[0][0]).toMatchObject(value)
})
it('keeps preview and removal actions on the reference card without changing the directive',()=>{
  const open=vi.fn(),remove=vi.fn()
  render(<ReferenceCard directive={{...value,start:0,end:30}} onOpen={open} onRemove={remove}/>)
  fireEvent.click(screen.getByRole('button',{name:/Visualizar referência @ref/}));expect(open).toHaveBeenCalledOnce();expect(remove).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button',{name:/Remover referência @ref/}));expect(remove).toHaveBeenCalledOnce()
})

it('renders attach as a folder icon without overlapping the source label', () => {
  const value = { kind: 'attach' as const, value: '/home/user/Pictures', project: '', path: '/home/user/Pictures' }
  const chip = DirectiveChipBlot.create(value)
  const badge = chip.querySelector('.composer-directive-chip-badge')!
  expect(badge.querySelector('svg')).toBeTruthy()
  expect(badge.textContent).toBe('')
  expect(chip.querySelector('.composer-directive-chip-label')?.textContent).toBe('Pictures')
  expect(DirectiveChipBlot.value(chip)).toMatchObject(value)
})

it('switches chip action labels without replacing the inline directive', () => {
  const value = '@{[attach]/home/user/Pictures}'
  const view = render(<ComposerRichEditor value={value} onChange={vi.fn()} onClickDirective={vi.fn()} onConfigureDirective={vi.fn()} onRemoveDirective={vi.fn()}/>)
  const chip = view.container.querySelector<HTMLElement>('[data-directive-chip]')!
  expect(screen.getByRole('button', { name: 'Configurar referência' })).toBeTruthy()
  act(() => setLocalePreference('en'))
  expect(screen.getByRole('button', { name: 'Configure reference' })).toBeTruthy()
  expect(screen.getByRole('button', { name: /^Remove$/ })).toBeTruthy()
  expect(view.container.querySelector('[data-directive-chip]')).toBe(chip)
  expect(DirectiveChipBlot.value(chip).path).toBe('/home/user/Pictures')
})
