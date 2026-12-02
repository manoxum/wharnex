import { IconButton } from '../../presentation/workbench/controls'
import { useCliActivity } from '../../../lib/engine/activity'
import { requestCliQuestions, useCliQuestionReady } from './requests'

export function ComposerQuestionControl({ chatId }: { chatId: string }) {
  const blocked = useCliActivity(chatId) === 'blocked'
  const ready = useCliQuestionReady(chatId)
  return <IconButton label="Responder perguntas na CLI" icon="list" tone={blocked ? 'primary' : 'quiet'}
    disabled={!ready} title="Abrir as perguntas e responder diretamente no terminal da CLI" onClick={() => requestCliQuestions(chatId)}/>
}
