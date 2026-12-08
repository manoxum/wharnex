import { forwardRef, useContext, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'
import { ManagedHeaderActions } from './chrome'
import { Icon, type IconName } from '../chrome/Icon'

const focus = 'focus-visible:!outline-none focus-visible:!ring-2 focus-visible:!ring-whx-focus focus-visible:!ring-offset-2 focus-visible:!ring-offset-whx-surface'
const control = '!box-border !rounded-lg !border !border-solid !text-whx-label !font-medium !leading-tight !shadow-none transition-colors motion-reduce:transition-none disabled:!cursor-default disabled:!opacity-40 disabled:hover:!brightness-100'
const buttonControl = `${control} ${focus} !min-h-9 [[data-density=compact]_&]:!min-h-8`
const tones = {
  neutral: '!border-whx-border !bg-whx-control !text-whx-soft enabled:hover:!border-whx-faint enabled:hover:!bg-whx-hover enabled:hover:!text-whx-text',
  primary: '!border-whx-primary !bg-whx-primary !text-whx-on-primary enabled:hover:!brightness-110',
  danger: '!border-whx-danger !bg-whx-surface !text-whx-danger hover:!bg-whx-hover',
  quiet: '!border-transparent !bg-transparent !text-whx-faint hover:!bg-whx-hover hover:!text-whx-text',
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof tones; icon?: IconName }
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ tone = 'neutral', icon, children, className = '', type = 'button', ...props }, ref) {
  return <button {...props} ref={ref} type={type} className={`${buttonControl} !inline-flex !shrink-0 !items-center !justify-center !gap-2 !px-3 !py-1.5 ${tones[tone]} ${className}`}>
    {icon && <Icon name={icon} size={15}/>}<span>{children}</span>
  </button>
})

export const IconButton = forwardRef<HTMLButtonElement, Omit<ButtonProps, 'children'> & { label: string; icon: IconName; badge?: number; adornment?: ReactNode }>(function IconButton({ label, icon, badge, adornment, tone = 'quiet', className = '', type = 'button', ...props }, ref) {
  const managed = useContext(ManagedHeaderActions)
  if (managed && icon === 'close') return null
  const layout = adornment ? '!inline-flex !h-8 !w-auto !min-w-8 !shrink-0 !items-center !justify-center !gap-1.5 !px-1.5' : '!grid !size-8 !shrink-0 !place-items-center !p-0'
  return <button {...props} ref={ref} type={type} aria-label={label} title={props.title || label} className={`${buttonControl} relative ${layout} ${tones[tone]} ${className}`}><Icon name={icon} size={16}/>{adornment}{badge !== undefined && <b className="absolute -right-1 -top-1 grid min-w-3.5 place-items-center rounded-full bg-whx-accent px-0.5 font-mono text-[10px] leading-[14px] text-[color:var(--theme-bg)]" aria-hidden="true">{badge > 99 ? '99+' : badge}</b>}</button>
})

export const fieldClass = `${control} !min-w-0 !font-sans !border-whx-border !bg-whx-control !px-2.5 !text-whx-text placeholder:!text-whx-faint enabled:hover:!border-whx-faint focus:!border-whx-focus focus:!outline-none focus:!ring-0 focus:!shadow-none`
const singleLineField = '!h-8 !min-h-[calc(1em+8px)] !py-0 max-[760px]:!h-7'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className = '', ...props }, ref) {
  return <input {...props} ref={ref} className={`${fieldClass} ${singleLineField} ${className}`}/>
})
export function Select({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  const multiline = props.multiple || (props.size ?? 1) > 1
  return <select {...props} className={`${fieldClass} ${multiline ? '!py-2' : singleLineField} ${className}`}/>
}
export function Field({ label, description, children }: { label: string; description?: string; children: ReactNode }) {
  return <label className="grid min-w-0 gap-1.5 text-whx-label text-whx-text"><span className="font-medium">{label}</span>{children}{description && <small className="text-whx-caption leading-relaxed text-whx-faint">{description}</small>}</label>
}
