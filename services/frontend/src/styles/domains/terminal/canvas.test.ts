import chatGroup from '../../../components/chat/navigation/chatTabChrome.ts?raw'
import { chatTabsSource, tabBarSource, tabButtonSource } from '../../cascade/tabStyles'
import { describe, expect, it } from 'vitest'
import { terminalSource } from '../../cascade/styleRules'

describe('terminal canvas and Agent chat strip refinement', () => {
  it('keeps the terminal inset on the active terminal theme instead of a dark frame', () => {
    expect(terminalSource).toContain('style={{ background: activeTerminalTheme().background }}')
    expect(terminalSource).toContain('const theme = activeTerminalTheme()')
    expect(terminalSource).toContain('terminalRootRef.current.style.background = theme.background')
  })

  it('centres a 28px conversation group within the scrollable switcher', () => {
    expect(chatTabsSource).toContain('<TabBar appearance="conversation" label={uiText("Conversas abertas")}')
    expect(tabButtonSource).toContain('[.agent-chat-switcher_&]:h-full')
    expect(tabBarSource).toContain('min-h-10')
    expect(chatGroup).toContain('${resourceGroupAppearance}')
    expect(chatGroup).toContain('max-w-[210px] h-7 min-h-7')

  })
})
