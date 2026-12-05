# Tabs SoT

This is normative for all Wharnex tabs, including Desktop/local panels and the
independent paired webapp when it exposes tabs. Version Control is the visual
reference. `AGENTS.md` and `SoT/UI_UX.md` require agents to apply this contract
whenever creating or maintaining a tab surface.

## Appearance

- The operator requested a shared rounded redesign on 2026-12-05. This appearance supersedes the earlier flat/underline and original-resource paint requirements; their geometry and behavior contracts remain in force.
- Use one quiet, rounded visual system across the application. Standard tabs use 8px corners, readable icon/label spacing and a selected surface with a thin perimeter border and soft background derived from `--theme-tab-active`. The selected text and focus indicator remain legible in every theme.
- Resource tabs group the title and independent close/save controls inside the same rounded selection surface. Their natural widths, bounded title truncation and horizontal scrolling remain as specified below. Selected resources use the same border/background model; long bottom underlines are replaced by the bounded selected surface.
- Every tab retains its meaningful icon and accessible label. Counts and concise status remain visible when density allows; zero is a valid count. Per-panel active-color grammars are not allowed.

## Adaptation to available space

- Measure the owning strip and its intrinsic content, not the viewport. All tabs
  in one strip MUST progress together through: icon + label + badge; icon + badge;
  icon only. Badges are omitted when inapplicable.
- Labels disappear only when the full content cannot fit; badges disappear only
  when icon + badge cannot fit. Resizing, changed counts, new tabs and UI font
  scaling MUST recompute density and MUST restore content when space returns.
- If even icons cannot fit, retain horizontal scrolling and keyboard reachability;
  never wrap, overlap, clip away a tab or shrink its icon to conceal overflow.
- The Agent surface density exception is the Agent/Chat surface strip **Chat, Ficheiros,
  Plano, Execução, Engine**: it MUST remain icon-only at every width (`iconsOnly`).
  In Codex and Claude mode these WHX-only inspector controls are absent. The editor companion uses a labelled view menu in its single header instead of an icon strip. Its alert state remains visible through icon emphasis, counts and accessible tooltips.
  Conversation/resource titles follow their separate exception below.
- Collapsing visual content MUST preserve full accessible names, tooltips and the
  current selection. Distinguish repeated resource icons with the resource title.

## Explicit resource exceptions

The operator requested restoration of the original resource chrome on 2026-10-06.
The following resource strips have named exceptions to the standard rules:

- **Terminal instances** retain 34px chrome, connection status, title, close action,
  restrained theme-accent selection and horizontal overflow.
  Compact UI density retains its original 24px tab height.
- **Open chat conversations** retain their title and trailing ChatGPT-link dot,
  original theme-accent selection/background, separate save/archive actions and
  horizontal overflow. Tabs occupy the full Agent switcher height; standalone
  chat tabs retain 31px chrome. No generic chat icon or UI badge is added.
- **Linked projects** retain their 30px rounded project buttons, stable project
  hue, project mark, active-menu chevron, inset unlink action and composer attention.
  Their strip retains the original width limit and horizontal overflow. Following
  the operator correction on 2026-10-06, restore the main-branch natural tab
  width and show the complete project name without ellipsis or a title-width cap.

- **Open editor documents** restore main-branch 36px chrome, file glyphs, unboxed
  Git/dirty state, restrained close actions and theme-accent selected treatment.
  Their natural width is bounded at 230px, with a 150px ellipsized title.

Following the operator's 2026-10-06 request to restore all four resource strips
from `main`, fixed 160px sizing is superseded. Terminal tabs use only the width their content needs, with a 240px maximum
and no artificial minimum, in every UI density; conversation groups
have a 210px maximum with a 182px maximum selection control. Document tabs have
a 230px maximum. Linked project names stay complete without a title-width cap.
These limits do not stretch tabs to fill spare space; overflow scrolls horizontally.

Names remain visible with full accessible titles and ellipsis where bounded.
Resource strips MUST NOT collapse to generic icons. Preserve the main-branch
appearances through the shared primitives' named `terminal`, `conversation`,
`project` and `document` appearances, including original theme-accent selection.
Other panels and the icon-only Chat/Ficheiros/Plano/Execução/Engine strip retain
their standard contracts.

## Behavior and implementation

- Desktop code MUST reuse `components/presentation/tabs` (`WorkbenchTabs`, or
  `TabBar` + `TabButton` for resource chrome). The webapp MUST own an equivalent
  local implementation when needed; it remains an independently built service.
  Agents MUST NOT fork CSS, sizing logic or keyboard behavior per panel. The named
  resource appearances above are shared exceptions, not new panel variants.
- Use `tablist`, `tab`, `aria-selected`, a single selected tab stop and visible
  keyboard focus. Left/Right wrap through enabled tabs; Home/End select the first
  and last. Disabled tabs are skipped. Preserve existing panel IDs/ARIA links.
- Resource tabs retain explicit close/save/rename, drag, dirty state, overflow,
  persistence and detach behavior. Resource actions MUST remain separate controls;
  navigation MUST NOT trigger those actions or tear down inactive resources.
- A content strip MUST mark exactly one active tab. In single-pane Agent mode,
  choosing Chat MUST clear the visual selection of Ficheiros/Plano/Execução/Engine;
  the remembered Inspector tab is retained only for returning to that surface.
- Tool launchers, list selections, command buttons and view-option toggles that do
  not represent mutually exclusive content panels are not tabs. Agent surface
  tabs retain the alert/activity behavior specified in `UI_UX.md`.
- Changes MUST migrate touched tab chrome to Tailwind and delete superseded legacy
  selectors, with extraction/domain limits enforced by the quality normatives.

## Verification

Automated tests MUST cover the three densities and widening recovery, optional
and zero badges, accessible labels, selected themed border and rounded surface, keyboard navigation,
selection callbacks, disabled tabs and resource actions. Browser verification MUST
exercise wide/narrow owning containers in Light/Dark and non-default UI scale.
New tab surfaces MUST be included in the shared-implementation coverage gate.

## Document density refinement (operator request, 2026-10-16)

Open editor documents keep the document appearance, natural widths bounded at
230px and 150px title truncation. Normal density remains 36px; Compact uses
32px. Both use UI-scaled 12px labels. Pin/dirty/Git states, overflow and
keyboard navigation remain visible; document lists add path search.

Git Insights may use a vertical strip of the same semantic tabs as part of
the Desktop composition standard. The strip declares its orientation and
uses Up/Down in place of Left/Right. Home/End, disabled-tab skipping, accessible
labels, width-based density and the shared selected border/background still apply.

## Native Studio v2 selection

The current approved native Studio direction uses teal through the existing
semantic selection/action tokens. The selected surface, accessible labels, keyboard
controls, density rules and resource-tab exceptions remain unchanged. Other
IDE theme families keep their own selection palette.

## Editor companion and open-file selectors (2026-12-05)

The editor assistant has one shared header outlet: conversation title/menu, relevant WHX view menu and hide control. A native form select and a second navigation row are not used. Conversation change/new/restore/save/archive/export callbacks retain their current ownership. Codex/Claude present their own engine without Files/Plan/Execution/Engine shortcuts that only control WHX. WHX's main destination retains its shared icon-only strip; its editor companion presents named views on demand.

The editor canvas clips its shared tabs and content to a 12px outer contour, including its upper-left corner. Open-file selectors use the common rounded popover, a themed search field, readable file glyphs, file/parent hierarchy and a single current-file indication. Search, keyboard selection, dirty state and focus return remain available in every editor surface.

### Minimal canvas inset — operator refinement, 2026-12-05

Supersedes the previous zero-gap paint: use a consistent 4px content inset and a small separation between editor panes to reveal rounded contours without wasting workspace. Document tabs sit vertically centered inside their strip (28px in 34px chrome; compact 26px in 32px chrome). Selection and its close action share a fully visible perimeter; active-document reveal retains a 4px horizontal inset when the available width changes. Navigation, drafts, save/close and drag semantics are unchanged.

### Resize, resource tabs and theme consistency — 2026-12-05

Resize ceilings count only in-flow visible siblings; operational footer and task overlays cannot consume horizontal capacity. Git review offers an independently resizable file list (260–700px, bounded by preview space), with pointer and keyboard controls. Terminal and conversation resource titles use centered 28px groups so the selected perimeter remains fully visible. Project home uses aligned full-width rows with names, locations and preserved actions. Compact UI density is retired: stored compact values migrate to Normal, and density controls are removed. Theme, selection, primary actions and focus share the active preset accent; custom accents apply after presets and Theme restores the preset colour. Semantic status colours retain their meaning.
