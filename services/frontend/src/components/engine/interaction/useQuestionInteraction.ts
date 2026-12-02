import { useCallback, useEffect, useRef, useState } from 'react'
import type { CliEngine } from '../../../lib/engine'
import type { TerminalHumanHandle } from '../../terminal/interaction'
import { subscribeCliQuestions, subscribeCliCompaction } from './requests'
import { useCliActivity } from '../../../lib/engine/activity'

export function useQuestionInteraction(chatId: string, engine: CliEngine, visible: boolean, connected: boolean) {
  const terminal = useRef<TerminalHumanHandle>(null)
  const root = useRef<HTMLElement>(null)
  const [open, setOpen] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [commandError, setCommandError] = useState('')
  const busy = useRef(false)
  const activity = useCliActivity(chatId)
  const onOpen = useCallback(() => {
    if (!visible || !connected || busy.current) return
    setOpen(true)
    if (engine === 'codex') terminal.current?.key('questions')
    else terminal.current?.focus()
  }, [engine, visible, connected])
  useEffect(() => visible && connected ? subscribeCliQuestions(chatId, onOpen) : undefined, [chatId, onOpen, visible, connected])
  useEffect(() => subscribeCliCompaction(chatId, () => {
    if (!visible || !connected || busy.current) return
    if (open || activity !== 'idle') { setCommandError('Feche os controlos de perguntas e aguarde a CLI ficar livre para compactar.'); return }
    if (!terminal.current) return
    busy.current = true
    setCommandError('')
    void terminal.current.reply('/compact').then((sent) => {
      if (!sent) setCommandError('A compactação não foi enviada. Verifique a ligação da CLI.')
    }).catch(() => setCommandError('Não foi possível enviar /compact à CLI.')).finally(() => { busy.current = false })
  }), [chatId, visible, connected, open, activity])
  useEffect(() => {
    const changed = () => setFullscreen(document.fullscreenElement === root.current)
    document.addEventListener('fullscreenchange', changed)
    return () => { document.removeEventListener('fullscreenchange', changed) }
  }, [])
  useEffect(() => {
    if (!visible && document.fullscreenElement === root.current) void document.exitFullscreen().catch(() => undefined)
  }, [visible])
  return { terminal, root, open, fullscreen, commandError, onOpen, onClose: () => setOpen(false),
    onFullscreen: typeof document.documentElement.requestFullscreen === 'function' ? () => {
      const operation = fullscreen ? document.exitFullscreen() : root.current?.requestFullscreen()
      void operation?.then(() => terminal.current?.focus()).catch(() => terminal.current?.focus())
    } : undefined,
  }
}
