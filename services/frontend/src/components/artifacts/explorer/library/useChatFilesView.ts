import { useContext, useState } from 'react'
import { SimplifiedResourceContext } from '../../../presentation/workbench/resources/resourceContext'
export function useChatFilesView() {
  const simplified = useContext(SimplifiedResourceContext)
  return useState<'cards' | 'table'>(() => simplified ? 'table' : 'cards')
}
