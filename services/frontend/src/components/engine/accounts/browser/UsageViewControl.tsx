import { translate as uiText } from '../../../../lib/workspace/localization'
import type { UsageView } from '../../../../lib/engine'
export function UsageViewControl({view,onChange}:{view:UsageView;onChange:(view:UsageView)=>void}) {
  return <div role="group" aria-label={uiText("Vista do consumo")} className="flex items-center gap-1 text-whx-caption text-whx-faint">
    <span className="px-2">{uiText('Mostrar limites como')}</span>
    {(['remaining','used'] as const).map(id => <button key={id} type="button" aria-pressed={view===id} onClick={()=>onChange(id)} className={`!min-h-7 !cursor-pointer !rounded-lg !border !border-solid !px-2 !py-1 !text-whx-caption !shadow-none ${view===id?'!border-whx-accent/50 !bg-whx-accent/10 !text-whx-text':'!border-transparent !bg-transparent !text-whx-faint hover:!bg-whx-hover'}`}>{uiText(id==='remaining'?'Restante':'Usado')}</button>)}
  </div>
}
