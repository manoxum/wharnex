import { IconButton } from '../../presentation/workbench/controls'
import { useCliActivity } from '../../../lib/engine/activity'
import { requestCliQuestions, useCliQuestionReady } from './requests'

export function ComposerQuestionControl({ chatId }: { chatId: string }) {
  const blocked = useCliActivity(chatId) === 'blocked'
  const ready = useCliQuestionReady(chatId)
  return <IconButton label="Responder perguntas na CLI" icon="list" tone={blocked ? 'primary' : 'quiet'}
    disabled={!ready} title={blocked ? 'A CLI aguarda uma resposta. Abrir perguntas no terminal' : 'Abrir perguntas no terminal da CLI'} onClick={() => requestCliQuestions(chatId)}/>
}
