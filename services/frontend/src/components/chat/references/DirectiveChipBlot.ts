import { applyReferenceActionLabels } from './referenceActionLabels'
import ReactQuill from 'react-quill-new'
import { canonicalDirective, directiveChipLabel } from '../../../lib/chat/composer/composerDirectives'
import { directiveChipBadge, type DirectiveChipValue } from '../../../lib/chat/composer/composerRichText'
import { referenceChipClass, referenceLabelClass, referenceActionClass, referenceActionsClass } from './appearance'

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
    badge.className = 'composer-directive-chip-badge !inline-grid !size-4 !shrink-0 !mr-1 !rounded-sm !place-items-center !bg-transparent !font-sans !text-[15px] !font-semibold !leading-none !text-whx-primary'
    badge.setAttribute('title', directiveChipBadge(value.kind))
    if (value.kind === 'see') badge.append(createEyeIcon())
    else if (value.kind === 'attach') badge.append(createFolderIcon())
    else if (value.kind === 'file') badge.append(createFileIcon())
    else if (value.kind === 'ref') badge.textContent = '@'
    else {
      badge.className = badge.className.replace('!size-4', '!h-4 !min-w-4 !px-0.5').replace('!text-[15px]', '!text-[9px]')
      badge.textContent = directiveChipBadge(value.kind)
    }
    node.append(badge)

    const label = document.createElement('span')
    label.className = `composer-directive-chip-label ${referenceLabelClass}`
    label.textContent = directiveChipLabel(value)
    node.append(label)

    const actions = document.createElement('span')
    actions.className = referenceActionsClass
    const actionRow = document.createElement('span')
    actionRow.className = 'flex w-9 items-center pl-1'

    const configure = document.createElement('button')
    configure.type = 'button'
    configure.className = `composer-directive-chip-configure ${referenceActionClass}`
    configure.dataset.directiveChipAction = 'configure'
    configure.setAttribute('aria-label', 'Configurar referência')
    configure.setAttribute('title', 'Configurar referência')
    configure.append(createSettingsIcon())
    actionRow.append(configure)

    const remove = document.createElement('button')
    remove.type = 'button'
    remove.className = `composer-directive-chip-remove ${referenceActionClass} hover:!bg-whx-danger/10 hover:!text-whx-danger`
    remove.dataset.directiveChipAction = 'remove'
    remove.setAttribute('aria-label', 'Remover')
    remove.append(createCloseIcon())
    actionRow.append(remove)
    actions.append(actionRow)
    node.append(actions)

    applyReferenceActionLabels(node)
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

const svgNamespace = 'http://www.w3.org/2000/svg'

function createIcon(size: number, paths: string[]) {
  const svg = document.createElementNS(svgNamespace, 'svg')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('width', String(size))
  svg.setAttribute('height', String(size))
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '1.9')
  svg.setAttribute('stroke-linecap', 'round')
  svg.setAttribute('stroke-linejoin', 'round')
  for (const data of paths) {
    const path = document.createElementNS(svgNamespace, 'path')
    path.setAttribute('d', data)
    svg.append(path)
  }
  return svg
}

function createSettingsIcon() {
  return createIcon(12, ['M4 7h10M18 7h2', 'M4 17h2M10 17h10', 'M14 4v6', 'M6 14v6'])
}

function createCloseIcon() {
  return createIcon(12, ['M6 6l12 12M18 6L6 18'])
}

function createFileIcon() {
  return createIcon(14, ['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6'])
}

function createEyeIcon() {
  const svg = createIcon(14, ['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z'])
  const pupil = document.createElementNS(svgNamespace, 'circle')
  pupil.setAttribute('cx', '12')
  pupil.setAttribute('cy', '12')
  pupil.setAttribute('r', '2.5')
  svg.append(pupil)
  return svg
}

function createFolderIcon() {
  return createIcon(14, ['M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z'])
}
