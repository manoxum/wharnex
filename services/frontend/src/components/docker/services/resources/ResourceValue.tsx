import { useState } from 'react'
import { Icon } from '../../../presentation/chrome/Icon'

export function ResourceValue({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false)
  const identifier = /^(sha256:)?[a-f0-9]{40,}$/i.test(value)
  const text = identifier ? `${value.slice(0, 19)}…${value.slice(-10)}` : value
  return <span className="flex min-w-0 items-start gap-2">
    <strong title={value} className="min-w-0 flex-1 break-words font-mono text-whx-caption font-normal leading-relaxed text-whx-soft [overflow-wrap:anywhere]">{text}</strong>
    {identifier && <button type="button" aria-label={`Copy ${label}`} title={copied ? 'Copied' : 'Copy full value'} onBlur={() => setCopied(false)} onClick={() => { void navigator.clipboard?.writeText(value).then(() => setCopied(true)).catch(() => setCopied(false)) }} className="!grid !size-6 !min-h-6 !shrink-0 !place-items-center !rounded !border-0 !bg-transparent !p-0 !text-whx-faint hover:!bg-whx-hover focus-visible:!outline-whx-focus"><Icon name={copied ? 'check' : 'copy'} size={13}/></button>}
  </span>
}
