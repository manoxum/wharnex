import { describe, expect, it } from 'vitest'
import { selectDeskMode, selectDeskTool, type DeskSelection } from './navigation'

const agent: DeskSelection = { mode: 'agent', left: 'tasks', right: '' }

describe('workspace compositions', () => {
  it('routes Git to the editor without opening an unrelated library and replaces the previous destination', () => {
    const review = selectDeskTool(agent, 'git', 'left', true)
    expect(review).toEqual({ mode: 'editor', left: 'git', right: '' })
    expect(selectDeskTool(review, 'library', 'left', true)).toEqual({ ...review, left: '', right: 'library' })
    expect(selectDeskTool({ ...agent, left: '', right: 'docker' }, 'git', 'left', true).right).toBe('')
    expect(selectDeskTool(review, 'git', 'left', true)).toEqual({ ...review, left: '' })
  })

  it('gives knowledge and accounts room beside the same Agent and preserves right docking for the library', () => {
    const knowledge = selectDeskTool(agent, 'knowledge', 'right', true)
    expect(knowledge).toEqual({ mode: 'agent', left: 'knowledge', right: '' })
    expect(selectDeskTool(knowledge, 'cli-accounts', 'left', true)).toEqual({ ...knowledge, left: 'cli-accounts' })
    expect(selectDeskTool(agent, 'library', 'left', true)).toEqual({ mode: 'agent', left: '', right: 'library' })
    expect(selectDeskTool(agent, 'docker', 'right', false)).toEqual({ ...agent, left: '', right: 'docker' })
  })

  it('switches the task and explorer rails with the primary mode while closing auxiliary destinations', () => {
    const editor = selectDeskMode({ ...agent, left: '', right: 'docker' }, 'editor')
    expect(editor).toEqual({ mode: 'editor', left: 'project', right: '' })
    expect(selectDeskMode(editor, 'agent')).toEqual({ ...agent, left: '', right: '' })
  })
})
