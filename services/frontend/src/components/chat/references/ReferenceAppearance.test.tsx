import { fireEvent, render, screen } from '@testing-library/react'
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
