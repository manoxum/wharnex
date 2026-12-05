import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { ComposerAttachmentPanel } from '../ComposerAttachmentPanel'
import { api } from '../../../../lib/transport/http/api'
import { parseDirectives } from '../../../../lib/chat/composer/composerDirectives'
import type { AttachmentInspection } from '../../../../types'
const inspection: AttachmentInspection = { root: '/work/demo', kind: 'directory', auto_exclude: true, include: [], include_overrides: [], exclude: [], included_files: 240, included_bytes: 8000, excluded_items: 1, truncated: false, max_file_bytes: 10000, max_total_bytes: 50000, max_files: 500, entries: [...Array.from({ length: 240 }, (_, i) => ({ path: `src/file-${i + 1}.ts`, kind: 'file', status: 'included', size: 20 })), { path: '.env', kind: 'file', status: 'excluded', configurable: false, reason: 'mandatory security exclusion' }] }
beforeEach(() => { vi.restoreAllMocks(); vi.spyOn(api, 'referenceInspection').mockResolvedValue(inspection); vi.spyOn(api, 'attachmentInspection').mockResolvedValue(inspection) })
it('searches beyond the old 200-entry cutoff, pages the inventory and locks protected exclusions', async () => {
  const changed = vi.fn(); render(<ComposerAttachmentPanel sessionId="test" message="@{[ref]demo}" onMessage={changed} onClose={vi.fn()}/>)
  await screen.findByRole('checkbox', { name: 'Exclude src/file-1.ts' })
  expect(screen.queryByRole('checkbox', { name: 'Exclude src/file-200.ts' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Next file page' }))
  await screen.findByRole('checkbox', { name: 'Exclude src/file-81.ts' })
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search attachment files' }), { target: { value: 'file-240.ts' } })
  expect(screen.getByRole('checkbox', { name: 'Exclude src/file-240.ts' })).toBeTruthy()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } })
  fireEvent.change(screen.getByRole('combobox', { name: 'Attachment file status' }), { target: { value: 'excluded' } })
  const protectedFile = screen.getByRole('checkbox', { name: 'Include .env' }) as HTMLInputElement
  expect(protectedFile.disabled).toBe(true); fireEvent.click(protectedFile); expect(changed).not.toHaveBeenCalled()
})
it('preserves exact prompt marker rules and surrounding text when changing the selection', async () => {
  let latest = ''
  function Editor() { const [message, setMessage] = useState('Keep this @{[ref]demo} and @{[file]src/index.ts}.'); return <ComposerAttachmentPanel sessionId="test" message={message} onMessage={next => { latest = next; setMessage(next) }} onClose={vi.fn()}/> }
  render(<Editor/>); await screen.findByRole('checkbox', { name: 'Exclude src/file-1.ts' })
  fireEvent.click(screen.getByRole('checkbox', { name: 'Exclude src/file-1.ts' }))
  await waitFor(() => expect(parseDirectives(latest)[0].rules?.exclude).toContain('src/file-1.ts'))
  expect(latest.startsWith('Keep this ')).toBe(true); expect(latest.endsWith(' and @{[file]src/index.ts}.')).toBe(true)
  await waitFor(() => expect(screen.getByRole('button', { name: 'Rules' })).toBeTruthy())
  fireEvent.click(screen.getByRole('button', { name: 'Rules' }))
  const patterns = screen.getByRole('textbox', { name: 'Only include patterns' })
  fireEvent.change(patterns, { target: { value: 'src/**\nsrc/**\n docs/** ' } }); fireEvent.blur(patterns)
  await waitFor(() => expect(parseDirectives(latest)[0].rules?.include).toEqual(['src/**', 'docs/**']))
})
it('ignores an inspection that completes after another source was selected', async () => {
  let finish: (value: AttachmentInspection) => void = () => {}
  vi.mocked(api.referenceInspection).mockImplementation((_id, marker) => marker.includes('first') ? new Promise(resolve => { finish = resolve }) : Promise.resolve({ ...inspection, root: '/work/second', entries: [{ path: 'second.ts', kind: 'file', status: 'included', size: 10 }] }))
  render(<ComposerAttachmentPanel sessionId="test" message="@{[ref]first} @{[ref]second}" onMessage={vi.fn()} onClose={vi.fn()}/>)
  fireEvent.click(screen.getByRole('tab', { name: 'second' })); await screen.findByRole('checkbox', { name: 'Exclude second.ts' })
  finish(inspection)
  await waitFor(() => expect(screen.getByTitle('/work/second')).toBeTruthy())
  expect(screen.queryByRole('checkbox', { name: 'Exclude src/file-1.ts' })).toBeNull()
})
it('keeps incomplete-source warnings and preserves the entire marker on removal', async () => {
  vi.mocked(api.referenceInspection).mockResolvedValue({ ...inspection, truncated: true })
  const changed = vi.fn(), close = vi.fn()
  render(<ComposerAttachmentPanel sessionId="test" message="Before @{[ref]demo} after" onMessage={changed} onClose={close}/>)
  expect(await screen.findByRole('alert')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: /^Remover o anexo/ }))
  expect(changed).toHaveBeenCalledWith('Before after'); expect(close).toHaveBeenCalledOnce()
})
