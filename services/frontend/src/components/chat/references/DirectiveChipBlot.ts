import ReactQuill from 'react-quill-new'
import { canonicalDirective, directiveChipLabel } from '../../../lib/chat/composer/composerDirectives'
import { directiveChipBadge, type DirectiveChipValue } from '../../../lib/chat/composer/composerRichText'
import { referenceChipClass, referenceLabelClass, referenceActionClass } from './appearance'

type EmbedBlotConstructor = { new (...args: never[]): object; create(value?: unknown): HTMLElement }
const QuillRuntime = ReactQuill.Quill as unknown as { import: (path: string) => unknown; register: (path: string, def: unknown, overwrite?: boolean) => void }
const Embed = QuillRuntime.import('blots/embed') as EmbedBlotConstructor

export class DirectiveChipBlot extends Embed {
  static blotName = 'directive-chip'
  static tagName = 'span'
  static className = 'composer-directive-chip'

  static create(value: DirectiveChipValue) {
    const node = super.create() as HTMLElement
    node.setAttribute('contenteditable', 'false')
    node.setAttribute('spellcheck', 'false')
    node.className = `composer-directive-chip ${value.kind} ${referenceChipClass}`
    node.dataset.directiveChip = 'true'
    node.dataset.directiveKind = value.kind
    node.dataset.directiveValue = value.value
    node.dataset.directiveProject = value.project
    node.dataset.directivePath = value.path
    node.dataset.directiveRules = value.rules ? JSON.stringify(value.rules) : ''
    node.setAttribute('title', canonicalDirective(value))

    const badge = document.createElement('span')
    badge.className = 'composer-directive-chip-badge !inline-grid !size-4 !shrink-0 !place-items-center !bg-transparent !font-sans !text-[15px] !font-semibold !leading-none !text-whx-primary'
    badge.setAttribute('title', directiveChipBadge(value.kind))
    if (value.kind === 'file') badge.append(createFileIcon())
    else badge.textContent = value.kind === 'ref' ? '@' : directiveChipBadge(value.kind)
    node.append(badge)

    const label = document.createElement('span')
    label.className = `composer-directive-chip-label ${referenceLabelClass}`
    label.textContent = directiveChipLabel(value)
    node.append(label)

    const configure = document.createElement('button')
    configure.type = 'button'
    configure.className = `composer-directive-chip-configure ${referenceActionClass}`
    configure.tabIndex = -1
    configure.dataset.directiveChipAction = 'configure'
    configure.setAttribute('aria-label', 'Configurar referência')
    configure.setAttribute('title', 'Configurar referência')
    configure.append(createSettingsIcon())
    node.append(configure)

    const remove = document.createElement('button')
    remove.type = 'button'
    remove.className = `composer-directive-chip-remove ${referenceActionClass} hover:!bg-whx-danger/10 hover:!text-whx-danger`
    remove.tabIndex = -1
    remove.dataset.directiveChipAction = 'remove'
    remove.setAttribute('aria-label', 'Remover')
    remove.append(createCloseIcon())
    node.append(remove)

    return node
  }

  static value(node: HTMLElement): DirectiveChipValue {
    const rules = node.dataset.directiveRules
    return {
      kind: (node.dataset.directiveKind || '') as DirectiveChipValue['kind'],
      value: node.dataset.directiveValue || '',
      project: node.dataset.directiveProject || '',
      path: node.dataset.directivePath || '',
      rules: rules ? JSON.parse(rules) : undefined,
    }
  }
}

QuillRuntime.register('formats/directive-chip', DirectiveChipBlot, true)

function createSettingsIcon() {
  const namespace = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(namespace, 'svg')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('width', '12')
  svg.setAttribute('height', '12')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '1.9')
  svg.setAttribute('stroke-linecap', 'round')
  const paths = ['M4 7h10M18 7h2', 'M4 17h2M10 17h10', 'M14 4v6', 'M6 14v6']
  for (const data of paths) {
    const path = document.createElementNS(namespace, 'path')
    path.setAttribute('d', data)
    svg.append(path)
  }
  return svg
}

function createCloseIcon() {
  const svg = createSettingsIcon()
  svg.replaceChildren()
  const path = document.createElementNS('http://www.w3.org/2000/svg','path')
  path.setAttribute('d','M6 6l12 12M18 6L6 18');svg.append(path)
  return svg
}

function createFileIcon() {
  const svg = createSettingsIcon()
  svg.setAttribute('width','14');svg.setAttribute('height','14');svg.replaceChildren()
  const path = document.createElementNS('http://www.w3.org/2000/svg','path')
  path.setAttribute('d','M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6');svg.append(path)
  return svg
}
