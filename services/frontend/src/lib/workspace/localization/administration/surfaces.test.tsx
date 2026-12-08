import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { setLocalePreference } from '../locale'
import { DockerImageDetail } from '../../../../components/docker/services/resources/ResourceDetails'
import { SettingsGroup } from '../../../../components/project/settings/presentation/SettingsPage'

afterEach(() => { cleanup(); setLocalePreference('pt') })

it('localizes Docker labels without translating image names or runtime values', () => {
  setLocalePreference('en')
  render(<DockerImageDetail image={{ id: 'sha256:abc', repository: 'Imagem', tag: 'Criada', size: '150MB', created_since: '2 days ago', in_use: false }}/>)
  expect(screen.getByText('Image ID')).toBeTruthy()
  expect(screen.getByText('Created')).toBeTruthy()
  expect(screen.getByText('Imagem:Criada')).toBeTruthy()
  expect(screen.getByText('2 days ago')).toBeTruthy()
  expect(screen.queryByText('Criada', { selector: 'span.text-whx-caption' })).toBeNull()
})

it('localizes settings titles and descriptions passed as authored strings', () => {
  setLocalePreference('en')
  render(<SettingsGroup title="Histórico local do editor" description="Retenção do histórico local guardada."><span>path/Histórico</span></SettingsGroup>)
  expect(screen.getByRole('heading', { name: 'Local editor history' })).toBeTruthy()
  expect(screen.getByText('Local history retention saved.')).toBeTruthy()
  expect(screen.getByText('path/Histórico')).toBeTruthy()
})
