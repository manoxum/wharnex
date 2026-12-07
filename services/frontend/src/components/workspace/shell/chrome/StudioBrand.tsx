import { SignalCore } from '../../../presentation/chrome/SignalCore'

/** The brand occupies the same column as the named project navigation. */
export function StudioBrand({ collapsed = false }: { collapsed?: boolean }) {
  return <div data-studio-brand className={`!box-border !min-w-0 !flex !h-full !min-h-0 ${collapsed ? '!w-[48px] !justify-center !px-2' : '!w-[224px] !px-5'} !shrink-0 !items-center !gap-3 !self-stretch !border-y-0 !border-l-0 !border-r !border-solid !border-whx-border !bg-[var(--theme-navigation)] !text-[var(--theme-navigation-text)] max-[900px]:!w-[48px] max-[900px]:!min-h-0 max-[900px]:!justify-center max-[900px]:!px-2`} title="Wharnex">
    <span className={collapsed ? 'block' : 'hidden max-[900px]:block'}><SignalCore size="regular" decorative/></span>
    <span className={`${collapsed ? 'hidden' : ''} text-[calc(23px*var(--ui-font-scale))] font-semibold tracking-tight max-[900px]:hidden`}>Wharnex</span>
  </div>
}
