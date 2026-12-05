import { expect, it } from 'vitest'
import { appendDocument, mergeRestoredDocuments } from './documents'
it('a second asynchronous open cannot create a duplicate tab or overwrite an unsaved draft', () => {
  const documents=[{path:'src/main.ts',draft:'unsaved'}]
  expect(appendDocument(documents,{path:'src/main.ts',draft:'disk copy'})).toBe(documents)
})
it('restoring tabs preserves documents already opened and edited during the restore', () => {
  expect(mergeRestoredDocuments([{path:'file.ts',draft:'stored'},{path:'other.ts',draft:'old'}],[{path:'file.ts',draft:'new unsaved'}])).toEqual([{path:'file.ts',draft:'new unsaved'},{path:'other.ts',draft:'old'}])
})
