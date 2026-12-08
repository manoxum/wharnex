import type { NativeAgentMessage } from '../../../lib/engine/subagents'

const RESULT_LINES = 12
const CALL_CHARS = 240

function oneLine(text: string, max: number) {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max)}…` : flat
}

function clock(value?: string) {
  const time = value ? Date.parse(value) : NaN
  return Number.isNaN(time) ? '' : new Date(time).toLocaleTimeString([], { hour12: false })
}

/** Terminal-style rendering of a native transcript: a prompt line per entry, tool output indented under its call. */
export function TerminalTranscript({ messages }: { messages: NativeAgentMessage[] }) {
  return <div className="font-mono text-whx-label leading-relaxed text-whx-text" data-testid="terminal-transcript">
    {messages.map((message, index) => {
      const time = clock(message.at)
      const stamp = time ? <time className="mr-2 text-whx-faint">{time}</time> : null
      if (message.role === 'user') return <div key={index} className="mt-2 whitespace-pre-wrap break-words text-whx-soft">{stamp}<span className="text-whx-accent">❯ </span>{message.text}</div>
      if (message.role === 'assistant') return <div key={index} className="mt-2 whitespace-pre-wrap break-words">{stamp}<span className="text-whx-success">● </span>{message.text}</div>
      if (message.role === 'tool_call') return <div key={index} className="mt-1 break-words text-whx-soft">{stamp}<span className="text-whx-warning">⏺ </span><strong className="font-medium">{message.tool || 'Ferramenta'}</strong><span className="text-whx-faint">({oneLine(message.text, CALL_CHARS)})</span></div>
      const lines = message.text.split('\n')
      const shown = lines.slice(0, RESULT_LINES)
      return <pre key={index} className="!m-0 whitespace-pre-wrap break-words pl-5 text-whx-faint"><span aria-hidden="true">⎿ </span>{shown.join('\n')}{lines.length > RESULT_LINES ? `\n… +${lines.length - RESULT_LINES} linhas` : ''}</pre>
    })}
  </div>
}
