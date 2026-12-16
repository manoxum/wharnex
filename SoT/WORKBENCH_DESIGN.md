# Wharnex workbench design system

## Scope and authority

The operator requested a progressive UX redesign on 2026-10-15. This document
defines its information architecture and shared interaction rules. It extends
`UI_UX.md`; execution, authentication, IPC, terminal and data contracts are
unchanged. `TABS.md` continues to govern every tab and its resource exceptions.

## Audit and information architecture

| Responsibility | Existing owners | Presentation |
| --- | --- | --- |
| Project and repository | WorkspaceShell, WorkspaceTopbar, ProjectTabs, ProjectGitBadge | Global context; preserve project bindings and Git confirmations |
| Development | AgentProjectExplorer, EditorWorkspace, EditorSearchPalette, GitDrawer, ExecutionErrorsDrawer | Files, search, review and diagnostics near the editor |
| Intelligence | AgentWorkspace, ChatPanel, CodexPanel, AgentRuntimeDrawer, ChatManagementDrawer | Conversation in the centre; configuration separated from messages |
| Operations | ProjectTasksDrawer, EvolutionEvidenceDrawer | Running, waiting, attention and history with progressive evidence |
| Project resources | ArtifactExplorerPanel, ProjectKnowledgeDrawer, ProjectTodoPanel | Contextual collections with search, empty states and actions |
| Tools | UITestingPanel, DockerServicesPanel, DatabaseExplorerPanel | Contextual panels; preserve explicit human operations |
| Human execution | TerminalWorkspace | Persistent real Host PTYs in the bottom workbench |
| Remote surfaces | ChatGPTDesktopPane, BrowserMonitor, InspectorEngineSurface | Preserve owned mirrors, direct-human/automation separation and narrow IPC |
| Administration | ProjectSettings, appearance, language, tunnel and storage settings | Stable categories; progressive advanced settings and explicit saving |

Structural causes: navigation split across two default rails; unrelated tools
with equal emphasis; panel font/reload actions permanently competing with domain
actions; configuration controls sharing the conversation toolbar; duplicated
headers/empty states; technical queue configuration preceding useful work;
legacy cascade rules overriding new utilities; tiny independent text sizes.

The default launcher groups development, intelligence and project tools on one
left rail. The right side is auxiliary; existing customized ordering, pinning and
cross-side dragging are retained. Group separators describe consecutive groups
without silently sorting a saved user layout. Overflow scrolls inside the rail.
Editor and Agent remain first-class workspaces with state preserved
when switching. Codex remains a human CLI engine choice, never a second execution
implementation or a protocol planner.

## Foundations

- Use existing theme/accent tokens and user typography preferences. Introduce
  explicit workbench tokens for readable labels, body text, titles, control
  height, spacing, radii and motion; keep code and resource-tab typography intact.
- Surfaces progress from background, sidebar and content to elevated menus.
  Blue identifies primary actions and selected content
  tabs. Success, warning, error and information always include words or icons.
- Use the existing Icon vocabulary. Controls have accessible names, visible
  focus, disabled states and consistent target sizes.
- Shared workbench primitives own button, icon action, field, header, semantic
  badge, empty state and contextual popover appearance. New surfaces use Tailwind.
- Shared legacy element defaults still serve unmigrated modules. New primitives
  explicitly override those defaults with important utilities; this is the
  bounded shared-cascade exception in FRONTEND_STYLING §3. Dedicated legacy
  selectors are removed when their owner migrates.

### Shared scale

Typography tokens multiply by the persisted `--ui-font-scale`; they never replace
the user's font family, zoom or density preferences. The existing default scale
is 1.2 (the stored scale of 1 multiplied by the font baseline). Resource tabs, Monaco, Quill and xterm retain their dedicated contracts.

| Token / dimension | Value | At default scale |
| --- | --- | --- |
| `text-whx-caption` | 10 px × scale | 12 px |
| `text-whx-label` | 10.5 px × scale | 12.6 px |
| `text-whx-body` | 11.5 px × scale | 13.8 px |
| `text-whx-title` | 15 px × scale | 18 px |
| `text-whx-heading` | 20 px × scale | 24 px |
| Spacing | 4, 8, 12, 16, 24, 32 px | Fixed layout rhythm |
| Control / list row / panel heading | 36 (32 compact) / 36 / minimum 40 px | Content may grow |
| Control / elevated surface radius | 8 / 12 px | Shared Tailwind utilities |
| Hover transition | 150 ms | Disabled with reduced motion |

Semantic colours resolve through the selected theme, including custom accents.
`whx-muted` is a surface; secondary text uses `whx-faint`. Selection in content
tabs remains blue; resource strips retain their explicit theme-accent exceptions.

## Interaction and layout

- Keep primary work visible. Panel zoom/reload live in a named options popover;
  close remains directly accessible. Preserve lazy loading and mounted drawers.
- Context popovers close on Escape, outside pointer/focus and trigger activation;
  Escape restores trigger focus. Their contents use normal keyboard navigation.
  They are nonmodal, labelled dialogs when they contain form controls.
- Layout actions toggle side/bottom panels, offer reversible concentration and
  restore defaults explicitly. Concentration must not close terminals, discard
  tabs or overwrite the saved working layout. Resizing remains project-scoped.
- Narrow layouts prioritize the central activity and use overflow inside tools;
  saved panel geometry must not be destroyed by a temporary viewport change.
- Composer engine and safety permissions remain visible. Model and reasoning
  remain immediately usable; automation budget and transport configuration may
  use an explicit settings disclosure. No account state is inferred from an
  absent or loading status response.
- Task operational settings are disclosures. Empty queues are explicit empty
  states, never loading indicators. Existing task evidence and retry actions stay.
- The bottom workbench follows the compact operator reference (2026-12-04):
  one full-width 30px bottom strip with Terminal, Problems and Run output, an expand/collapse
  chevron and real diagnostic counts when known. Workspace status, budget and
  layout actions share this same row. There is no second status bar and Terminal
  is never rendered in side navigation, even from persisted tool layouts.
  Expanded content sits above the single row. Terminal instance
  resource tabs keep their original chrome.
  Tool selection and collapse never unmount the real terminal. Explicit human
  terminal activation/run requests reveal that tool; switching tools sends no
  input. Output merges durable execution history with live events, including when
  the snapshot no longer contains the last execution. Selection is project-scoped.
- Git review gives the code the largest region, with selectable files and real
  inline/side-by-side Monaco comparisons. Confirmation remains a separate action.
- Simple confirmations use existing small application dialogs; complex review
  and settings use resizable/maximizable workspaces, never fake modal controls.
- Motion is short and respects reduced-motion preferences. Async progress is
  driven by real requests; stale useful content stays visible during refresh.
- The standalone browser monitor uses the same theme and controls. It collapses
  contextual columns at narrow widths and offers reversible browser focus, while
  retaining the selected native view. The location is an honest read-only label;
  no general remote navigation/reload IPC is introduced. Policies remain beside
  the native view, including their inline confirmations. Diagnostics and the
  state legend are progressive details, never extra permanent monitoring bars.
- Appearance, language, composer, workspace, limits and local data share the
  settings page/group pattern. Connection pages share their introduction, catalog
  action, saving and restart status. Existing credential/provider editors retain
  their scoped legacy form contract during the incremental migration. Loading
  failures in language/provider pages end progress and offer explicit retry.

## Migration and validation

### Visual consistency review (2026-12-04)

The operator's design review refines shared panel headings, empty states,
controls, settings navigation/pages, command search, the editor welcome and the
workspace status bar. Use quiet theme-derived surfaces, bounded icon frames,
clear text hierarchy and separated navigation groups. Preserve compact heading
heights, icon-only workspace switches, resource tabs, existing shortcuts and
settings descriptions exposed through heading metadata. Running work keeps a
labelled live status. Settings and status chrome must wrap at constrained widths.
The existing shared-cascade exception for important Tailwind utilities continues
to apply; no dedicated legacy selectors are introduced or retained for these
already migrated surfaces. Execution and persistence contracts are unchanged.

The subsequent operator correction explicitly requests a more substantial,
project-wide visual direction, beginning with Git, Docker, runtime, chat
management, plans, diagnostics and UI testing. These tools share an outcome
summary band, separate action/search toolbars, readable list rows and themed
detail surfaces. Content tabs share scaled label typography and a restrained
blue selection fill alongside their existing blue underline; all resource and
icon-only exceptions in `TABS.md` remain intact.

Git prioritizes changed files and keeps commit controls in a stable bottom tray.
Docker and agent inspection use bounded inventory/detail regions that stack
within narrow tool containers. Agent actions precede the selected instance's
details. Chat reading is an explicit keyboard-accessible action, independent of
archive, delete and restore. UI tests group scenarios by environment with the
same summary and action hierarchy. Plans retain their complete approval and
impact evidence; unknown diagnostic totals remain unknown while loading.
Legacy selectors for migrated tool surfaces are removed, and visual regression
assertions move to the components that now own their Tailwind contracts.
Stored expansion/layout keys, durable history, native interaction bounds and
every operation's approval/confirmation boundary remain compatible.
The maintained runtime metric tests and their shared fixtures are extracted to
`agent/runtime/inspection`; the remaining legacy `AgentRuntimeDrawer.test.tsx`
scenarios are named follow-up debt for future domain-by-domain extraction.

### Product polish: spatial priority

The primary workspace owns the remaining space; supporting tools keep their
preferred sizes only while that leaves a useful primary region. Explorer,
review and operational tools have separate readable bounds. Temporary viewport
constraints never overwrite preferred sizes. If both tools cannot fit beside
the primary workspace, the right tool becomes an overlay with an explicit close
action. This is a presentation change, not a panel lifecycle change.
A single supporting tool also overlays when its readable minimum would consume
the primary reserve in a compact window.
Explicit resizing gives the adjusted side priority over the other supporting
tool's slack. Remember that priority per project so reopening restores the same
manual layout; viewport-only projections still do not write preferred widths.

The bottom utility strip remains available when its content is collapsed.
Choosing a bottom tool or resizing explicitly expands the strip and is
remembered per project. Switching tools preserves terminal instances and sends no input.
Unknown/failed diagnostics are never presented as zero. Maximize/restore is
temporary and must not replace the saved manual height. Hidden terminal instances
remain mounted. Separators support keyboard adjustment and pointer cancellation.

Concentration is temporary, applies to the current main activity, and leaves
panel selection, geometry, drafts and sessions untouched. Escape exits it only
when a higher priority dialog/popover has not consumed the key.

Semantic surfaces resolve through the current theme: app, workspace, side,
raised, control, hover, selection and popover. Brand accent identifies intent;
success, running, warning, error and selection have independent semantic tokens.
State must remain readable through text or symbols as well as colour.

Persisted keys, archived conversations, Git/executor APIs and native permissions
are compatibility boundaries. Existing preferences are loaded without reset.
Only the explicit restore command replaces launcher/layout customization.

The redesign is incremental by owner, with focused interaction tests, frontend
typecheck/lint/test/build and browser checks at narrow/wide widths in light/dark
themes and scaled typography. Failures must be compared with the initial dirty
working tree; pre-existing work is preserved. Refactoring follows extract-on-touch,
the 200-line limit and named domain boundaries.

### Professional IDE polish: tool surfaces and distraction-free presentation

Supporting tool windows reuse the existing dock/width owners. Their common
options menu exposes temporary maximize/restore, existing left/right move and
stripe pin operations when the owner supports them. Maximization covers only
the primary row, leaves resources mounted, and never writes preferred width.
Escape restores a maximized tool after nested dialogs/menus have consumed it;
opening another tool retires temporary maximization.

Distraction-free (Zen) is a temporary presentation state selected through the
command palette. It hides supporting tools, utility chrome, the top toolbar and
status bar without changing persisted panel selections or dimensions. An
explicit exit control and Escape restore the preceding presentation. Ordinary
focus mode remains available independently. Deferred Monaco mount/reveal work
must not take focus away from an already active external dialog or menu.

Search Everywhere keeps real commands and project file results in the existing
palette. Matching covers names, paths and action descriptions, is insensitive
to diacritics, and requires every query term. Initial rendering is bounded;
additional matching results remain reachable through an explicit action. File
loading or failure does not block the command catalogue. No discovery result
executes an operation until explicitly selected.

UI testing uses compact environment groups and test rows, icon/text status,
recorded completed-run durations and expandable strategies. Rerun failed uses
the existing run operation with the exact failed IDs and existing configuration
checks. UI-only work does not invent Debug or Stop operations absent from the
runtime contract. Evolution events retain original order, filtering, selection,
bounded batches and lazy payload expansion in a flat technical timeline.

## Operator reference board (2026-12-04)

The follow-up structural redesign is normative in
[Desktop design standard](DESKTOP_DESIGN_STANDARD.md). Its destination
compositions govern default docking while the interaction and ownership rules
above still apply.

The twelve supplied UI references and `PROMPT-PARA-CODEX.txt` refine the existing
workbench rather than introducing a replacement application. The native Original
palette uses background #13161b, surface #1b2028, raised #242b35, border #323b48
and text #edf1f7. Blue primary actions and violet native selection distinguish
actions from navigation. Saved theme families, accents, density and zoom remain
user choices. Content tabs retain the blue underline required by TABS.md, even
where the reference proposes purple cards.

Shared headers, fields, metrics, empty states and action targets carry this
hierarchy through Git, runtime, Docker, chat archives, plans, diagnostics and UI
tests. Library filters, storage measurements, knowledge catalogue and reader,
account cards, appearance previews and local data cards follow the same rhythm.
The composer exposes execution, transport and effort controls alongside context
and provider reasoning; CLI selection still represents a human Host PTY.

Only supported options and real backend measurements appear. Missing storage
measurements display a dash; no free capacity is inferred from usage. Loading and
empty collections are exclusive. Account authentication and destructive-action
confirmations retain their existing boundaries. Theme thumbnails are decorative
previews of supported themes, not additional settings.

Browser reference checks cover 1920×1080, 1440×900 and 1280×800. Existing narrower
workbench checks continue to cover local overflow and independent panel scrolling.
Dedicated retired theme-chooser CSS is removed; remaining legacy rules serve
unmigrated owners. The library helpers move into its catalogue domain so the
presentation owner stays below 200 lines. This pass changes presentation only;
protocol, persistence, terminal and execution authority are unchanged.

The reference composition groups project identity and Git context at the leading
edge of the global toolbar. The chat transcript uses role-labelled cards and
shows a project-specific welcome only when there is no transcript or active
work. The Engine uses the shared icon actions and a wrapping, read-only address
row around the existing Desktop mirror. The compact project name in an empty
composer remains outside the draft. The FIFO keeps the execution state and the
existing order visible while concurrency remains a disclosure.

Context settings start with the snapshot, inventory and reconstruction action.
The existing inclusion, exclusion and session controls sit in a configuration
disclosure. The inventory uses local two-axis scrolling and leaves protected
entries read-only. Git Insights connects the daily contribution map and weekly
charts to its existing repository data, with a compact contributor ranking.
Monaco and xterm retain their own colour definitions because their renderers
consume theme objects. Their dark surfaces use the native workbench palette.

## Operator refinements — 2026-12-04

Container Logs expands the reading region while retaining a compact selectable
resource catalogue. Its dark console, timestamps and severity emphasis belong to
real container output. Search and severity filters compose; refresh preserves the
selected container. Avoid stacking duplicate log headings and filter toolbars.
The Git branch popover separates branch identity, repository scope, branch
selection and synchronization actions. Long branch names remain readable; copy,
local/remote selection and the existing operation review remain available.
The direct ChatGPT heading shortcut is removed at the operator's request.
Canvas and panel display headings are removed; accessible headings remain.
Each managed panel has one compact in-flow bar with existing actions and a More
menu for close, geometry and text settings. Floating settings/close pairs are
not permitted. Overlays and maximized tools respect the current navigation width.

Navigation opens one destination at a time. Opening Library replaces Docker (or
any other active destination) rather than composing two active navigation tools.
Assistant opens without an automatic task sidebar; Tasks has its own destination.
Restoring older two-panel layouts keeps a single active destination. Resident
editors, drafts, terminals and tool state are retained when their view is hidden.

The top search uses a compact neutral field and a quiet shortcut key.
Self-evolution is a readable, subdued status badge; pending restart and host
access retain their distinct warning/danger meaning. Workspace settings and
close remain available through one actions menu beside appearance/notifications.
Docker details prioritize the resource name and image over opaque identifiers.
Full IDs remain available to inspect/copy; Compose project operations keep their
existing protection and confirmation boundaries in quieter icon controls.

Container details use one compact strip: Overview/Logs at the leading edge and
accessible icon actions for Start/Stop, Restart and Terminal at the trailing edge.
Keep the strip on one row as tab density adapts, preserving operation guards.

## Project entry — 2026-12-04

The project home places searchable recent projects beside one active Open/Create/Clone
flow. Keep welcome and form headings compact. Creating starts with a project name
and a browsable location; an optional brief retains the existing composer request
settings and startup contract. Do not show the large briefing composer by default.
Desktop uses its native directory chooser. The local browser uses a directory-only
picker rooted at the host user's home, excluding hidden folders, files and escaping
symlinks. Folder navigation does not open a project until explicit confirmation.
GitHub accounts come from the local user's authenticated GitHub CLI profiles; the
selected identity lists accessible repositories and can clone without switching the
user's globally active account. Tokens stay in the credential boundary and child
environment, never browser responses, argv, project config or logs. Discovery is
local-only. Other Git providers remain available through the repository URL flow.

When the backend is containerized, account discovery, repository discovery and
selected-account cloning use the restricted host Git socket. Only metadata and
checkout paths cross the socket. The host Git companion remains independent of
the durable terminal daemon; Desktop reuses an already running companion.

## Editor and human file management — 2026-12-04

The Explorer combines the measured Git inventory of the project and its initialized
nested repositories. A change keeps its owning repository and repository-relative
path; displayed paths are project-relative. Diff requests target that exact owner.
Unavailable repositories are reported rather than presented as clean. Aggregate
submodule directory markers are separate from the count of changed source files.
File filtering and a changed-files filter reveal matching descendants and ancestors.

Explicit human file management supports copying, pasting and duplicating saved
files or directory trees. Destinations are exclusive: existing items are never
overwritten. Preflight rejects symlinks, excluded metadata/secrets, traversal and
recursive self-copy before creation; failed copies clean up only their own output.
The internal item clipboard is scoped to the project. Full and relative paths are
separate actions, using the native clipboard where available. Copying an item does
not discard or substitute an unsaved editor draft.

An initialized, measured Git submodule beneath vendor is visible and editable in
the trusted human Editor. This exception is confined to workspace file operations;
vendor remains excluded from model context and sandbox bundles. Explicit ignore
patterns and protected directories apply throughout the ancestor chain. Existing
human-only environment-file editing remains separate from copying secret files.

File-name, confirmation, search and diff dialogs share native dialog containment,
compact headers, visible locations, Escape cancellation and a single close action.
Search keeps keyboard selection and the existing matching controls. The code
canvas uses readable line spacing and quieter chrome; minimap, wrapping and sticky
headings are adjustable without remounting models. File metadata stays in the
context strip instead of adding another permanent footer. Concurrent file opening
and workspace restoration deduplicate tabs and preserve active unsaved drafts.

## Local editor history

Successful editor writes retain the previous on-disk version and the newly
saved content when they differ from the last recorded version. Manual saves,
autosaves and explicit project-search replacements use the same write boundary.
The context strip opens a read-only diff between saved versions or a saved
version and the current disk file. Local history is scoped to the project and
relative file path. It lives in private backend runtime state, independent of
Git, sandbox copies and exports. Paths excluded from context for security,
including editor-only environment files, are not tracked. The retention window
defaults to 30 days, is configurable under Local Data, and is enforced at
startup and hourly. Cleanup removes version snapshots only.

## Header Git and project navigation — 2026-12-04

The header Git popover separates overview, branch selection and measured repository inventory into shared workbench tabs. Only the central region scrolls; branch confirmation and Fetch/Pull/Push remain outside it. Repository inventory is informational: target selection and preflight review still belong to the existing operation flow. Choosing a branch is a draft selection, never a switch until the human requests the operation. Branch search, keyboard navigation, full-path tooltips and copy actions remain available. Background refresh preserves a selected branch while it still exists.

The project identity in a standalone browser workspace is an actionable project switcher. It reuses the shared searchable project inventory, favorites and recent-project removal, offers the existing native/fallback directory picker, copy-path and project settings, and routes new/clone access to the existing project launcher. A browser selection reuses normal project opening; embedded Desktop renderers continue to request activation through the owning shell. Selection never closes durable terminal processes. Project and Git popovers close each other through the existing header-popover coordination.

## Composer @ reference presentation — 2026-12-04

Reference previews and inline Quill directive embeds retain distinct roles. Preview cards open the existing viewer; the atomic inline embed retains opening, configuration, removal, canonical data attributes and serialization. Visual refinement uses neutral theme surfaces, compact type badges and stable icon controls without changing autocomplete, keyboard/caret handling, reference resolution, scope or transport. Long labels truncate visually while preserving the complete directive and accessible action names. The Quill embed presentation is isolated in the reference domain; cards do not import the editor runtime.

## Reference shelf and inline mentions — 2026-12-04

Canonical @ references show once in the message as compact mentions. Their preview controls move behind an explicit, counted References disclosure to avoid a second permanent row repeating every label. Expanding the shelf retains each existing viewer and removal action. Uploaded-file previews remain directly visible. Inline project mentions use @ and file mentions a file glyph; configuration and removal controls reveal on hover or focus within the token. Their data attributes, delegated actions, atomic Quill values, autocomplete and canonical transport remain unchanged. Disclosure state is presentation-only and does not affect the included reference set.

## Project switcher hierarchy — 2026-12-04

The project switcher prioritizes project names and short parent locations. Full paths remain available in the per-project actions view with a copy control. A single row action opens pin/unpin, close-bound-project and remove-from-recent commands instead of keeping several tiny action icons on every row. Existing open/activate/focus-window, favorite storage and unlink/removal callbacks remain authoritative. The shared switcher preserves keyboard search, locale continuity and viewport clamping. The browser footer separates folder/new-project actions from path/settings utilities.


## System-aware Original and dark-first refinement — 2026-12-04

The operator supersedes the previous forced-light Original/fixed graphite navigation. Original follows the OS light/dark preference, including live changes, while explicit IDE families and content overrides remain independent. Navigation and controls derive from semantic theme surfaces; Original dark uses restrained mint accents on neutral charcoal. Shared control/panel/popover radii are 8/12/12 px. Theme tokens and foundational radius variables are named CSS exceptions; touched account components use Tailwind. Accounts retains all profile, login, usage, default, session import/export and chat selection behavior in a responsive card catalogue with a compact settings toolbar.

Git operation repository selection uses a visible compact operation heading, searchable content-sized rows, restrained selection tint and readable ahead/behind counts. Filtering never changes the selected targets; only explicit confirmation invokes the existing operation callback.

Compact operational tabs now compose the shared TabBar/TabButton keyboard behavior and keep the single bottom status outlet, resident terminals and panel resizing unchanged. Standard workbench tabs use rounded 8 px hit areas; resource tab appearances retain their own geometry.


## Electron and browser header parity — 2026-12-05

Both compositions share WorkbenchHeader, ProjectTrigger and HeaderActions. Desktop adds only its native window controls. Navigation collapse updates both the resident project frame and the title-bar brand through the existing same-origin storage subscription; the shell reserves the actual header height rather than 48 px. Projects use a single current-project identity and the shared searchable switcher; bound, recent and other-window projects remain available, with guarded close, pin, forget, open and link actions. Legacy mode/project/tunnel/settings buttons leave the title bar and remain accessible through its single action menu. This supersedes the linked-project tab-strip requirement for the main Desktop title bar; other resource tabs retain their behavior. Explicit saved theme families remain respected: Darcula is not silently converted to Original. Native window controls and all new header styling use Tailwind; obsolete owned desktop-header CSS is removed.


## Compact desktop launch and navigation reset — 2026-12-05

The v10 navigation key intentionally ignores all earlier placements once per browser/Desktop profile. New customizations persist normally afterward. Main and More tools are explicit exclusive destinations; moving a tool removes it from every prior destination. Problems, Run output and Terminal belong exclusively to the bottom operational bar and are filtered at both persistence and rendering boundaries. A fresh layout has no right rail or pinned operational tools. The More tools launcher stays available as a drop target even when empty. Account and library overview components use compact rows and measured summaries, with detailed account actions and usage still available. Native splash CSS remains the documented no-frontend-build exception; startup logging, clipboard, failure, follow, close and native expand/collapse contracts remain intact.

Close-window confirmation uses a compact radio choice and explicit submit, while the native main process alone decides whether a regular workspace is the last one. Other windows close without this prompt. Background preserves agents and terminals; ending terminal processes remains a separate explicit checkbox. The @ selector, configuration, attachment-rule editor and local/remote viewers use shared themed ContentWindow chrome; viewport positioning clamps on both axes. The media-edit state, export/download behavior and canonical reference/rule grammar remain unchanged.

### Project home with large inventories (operator review, 2026-12-05)

The initial Open composition prioritizes a full-width recent-project catalogue after a compact Open/Create/Clone action area. At wide widths the catalogue uses multiple compact columns with legible names and parent locations. Its search, result count and order controls stay outside its own scrolling inventory: adding projects must not increase the page height or scroll the launch actions away. Create and Clone keep their mounted drafts and use an independently scrolling setup pane beside the catalogue on desktop; narrow windows stack the two bounded panes. Sorting is view-local and never changes the stored recent-project order. All existing open/focus-window, logo, remove-from-recents and guarded trash actions remain available.

### Editor assistant and message-context inspection (operator review, 2026-12-05)

The editor's companion assistant is a compact presentation of the resident conversation, with the same conversation icon as Assistant chat. A quiet directional control hides it; an icon-only editor-corner launcher restores it without closing the conversation. The companion uses a conversation selector instead of the main destination's wide resource tabs. This is a scoped compact-navigation exception; the main conversation tab strip, reordering and detachment keep their existing treatment. The companion has no standalone Host terminal affordance or Execution inspector tab. Existing Host PTYs stay resident and recover in the main workspace; the selected CLI engine still owns its native CLI surface. Engine choice, attachments, references, send and safety/runtime controls remain available, with secondary activity/options disclosed on demand. Compact composer resizing is view-local and must not overwrite main-workspace geometry.

Message-context inspection uses the shared themed internal window and its real controls. The source summary, source tabs and inventory filters remain outside the scrolling file rows. Inclusion rules open as a separate panel, with protected exclusions disabled and explained. Search/status filtering covers every entry returned by the engine, including entries after the former 200-row cutoff; page controls bound rendering rather than silently hiding the tail. Backend truncation remains an explicit incomplete-source warning. Marker serialization, per-request rules and read-only inspection boundaries remain authoritative; stale inspection responses must never replace a subsequently selected source.

### Shared rounded tabs and one-row assistant header (2026-12-05)

The operator requested replacing the application's tab treatment as a whole. Standard and resource tabs now share a rounded selected surface, thin themed selection border and soft background; the earlier bottom-underline paint is superseded. Natural resource widths, independent close/save controls, drag/detach, badges, responsive density, keyboard behavior and resident state remain unchanged. The editor's shared surface adds a clipped 12px contour so its upper-left edge matches the project explorer. Open-file popovers inherit the same rounded controls and clearer file hierarchy.

The compact assistant's conversation chooser is a title button and searchable menu in the existing assistant header; a second strip and native select are removed. Only WHX/Manual show the relevant inspector views. The editor companion groups those views in a named menu; Codex/Claude expose none of those non-functional view shortcuts. Hidden editor companions retain their compact presentation to avoid initializing a Host terminal merely when being hidden.

### Main canvas boundary — operator refinement, 2026-12-05

All managed tools share a flush, full-width content boundary immediately after their heading and tabs. No per-tool outer margin, padding or maximum-width wrapper may inset the canvas. Editor and companion panels meet this same boundary; rounded inner surfaces remain. Toolbars and form fields retain internal padding for legibility, and each content pane owns its bounded scrolling. Database connection and Git settings forms use the available width rather than a narrow card stack. Docker catalogue and details meet at a thin divider, with no outer gutters.

### Minimal canvas inset — operator refinement, 2026-12-05

Supersedes the previous zero-gap paint: use a consistent 4px content inset and a small separation between editor panes to reveal rounded contours without wasting workspace. Document tabs sit vertically centered inside their strip (28px in 34px chrome; compact 26px in 32px chrome). Selection and its close action share a fully visible perimeter; active-document reveal retains a 4px horizontal inset when the available width changes. Navigation, drafts, save/close and drag semantics are unchanged.

### Packaged startup API origin — 2026-12-05

Production frontend builds default to the serving gateway origin when VITE_API_URL is absent, just as when it is explicitly empty. Development retains the direct localhost API default. API requests and operational exports share this one resolution rule so opening projects cannot silently depend on a build-shell variable.

### Resize, resource tabs and theme consistency — 2026-12-05

Resize ceilings count only in-flow visible siblings; operational footer and task overlays cannot consume horizontal capacity. Git review offers an independently resizable file list (260–700px, bounded by preview space), with pointer and keyboard controls. Terminal and conversation resource titles use centered 28px groups so the selected perimeter remains fully visible. Project home uses aligned full-width rows with names, locations and preserved actions. Compact UI density is retired: stored compact values migrate to Normal, and density controls are removed. Theme, selection, primary actions and focus share the active preset accent; custom accents apply after presets. The retained `accent=brand` preference is System: it follows the operating system's accent when available and falls back to the preset colour. Manual colour choices remain authoritative. Semantic status colours retain their meaning.

### Desktop chooser, startup and editor CLI — operator refinement 2026-12-05

Project chooser windows use fixed 720 × 520 geometry at startup and after closing the final project in a workspace. Opening, creating or cloning a different project from an active project offers to replace the current window, open a separate window, or cancel. Replacing closes the original window and its linked project views after the destination owns the project and its frontend has loaded; durable terminal sessions are preserved. An already-open project keeps its owning window. A failed transfer keeps the source available. Project workspaces remain resizable and restore their saved maximized state. A replacement inherits the original window’s placement. A separate new workspace inherits the placement of the last closed workspace when it has no saved placement of its own. Choosers never replace saved workspace placement. A project window shows the workspace loading canvas while its project is restored. The desktop title bar uses single-square maximize and overlapping-square restore controls. Each control reads its own native window state on mount and follows native changes, including window-manager actions. Detached workspace windows share the same controls. Header branding and navigation use matching 224/48 pixel border-box widths and a shared theme-derived right border that delimits the main menu through the brand header. Only initial project-home loading replaces the initial catalogue; busy operations keep loaded content visible. Workspace loading holds the missing canvas with a subdued themed placeholder. Codex and Claude retain the owned engine terminal alongside the compact editor composer; editor mode alone cannot suspend a CLI. Inactive projects, hidden companions and modal overlays remain gated. In the side assistant a Composer/Terminal switch shows one of the composer or the session's Host terminal at a time; the Host terminal starts only when the operator selects it and is retained, with the composer draft, while switching back.


### Desktop startup and frontend assets — 2026-12-07

The selected project frame starts before background projects when restoring a window. Other bound frames start at a staggered pace after the selected frame reports readiness, with a bounded timer when readiness is delayed. Explicit project selection starts that frame immediately. Started frames stay resident until the project is unbound. Reading optional shell configuration runs alongside project restoration. The project attention refresh keeps one bounded polling cadence when the active chat or its session snapshot changes.

The Desktop frontend serves content-hashed build assets with immutable browser caching. The HTML entry point stays fresh on navigation and missing assets return 404. API data continues to use its existing revalidation and access boundaries.

### System accent — 2026-12-07

The Theme accent follows the operating system accent exposed by Electron in every theme preset, including high contrast and subsequent system changes. When the platform supplies no valid accent, the selected preset supplies the fallback. Explicit accent choices use their configured colors.

### Workbench pane boundaries and interface locales — 2026-12-07

The main navigation owns its continuous right boundary. Adjacent supporting drawers use a single trailing divider, with flat account list/detail panes and a flat editor canvas. The companion assistant owns the divider beside its content.

The interface offers English and Portuguese, with English as the default and unsupported saved interface locales resolving to English. Each authored label follows the selected interface locale. Account names and document bodies retain their authored content. Markdown translation targets remain independently configured.

## Explorer generated-file visibility — 2026-12-07

The Project Explorer panel options offer one per-project “Show hidden files” toggle for generated
folders (`dist`, `build`, `coverage`, `.next`, `.vite`) and their files. These
folders remain hidden by default; the toggle reveals them together, without a
per-folder selector. Preferences persist locally per project,
without changing Git ignores, context exports or sandbox inclusion. Revealed
entries are bounded to 5,000 per listing, with an explicit truncation notice.
The human Editor may open and save eligible generated text files through its
normal containment, symlink, UTF-8, size and optimistic-hash checks. Protected
metadata, secret names, archives and explicit project ignore rules remain
excluded. File-management operations retain their existing exclusions.

## Editor run directory — 2026-12-07

Editor Run actions resolve their project-relative working directory against the
owning terminal session's absolute project root. Every dispatched human command
first enters that absolute directory, even in a freshly created PTY already
opened there. Reusing a shell, manual directory changes, restoration and
reconnection must not duplicate a relative path or execute in another package.
Failure to enter the requested directory must prevent running the command.
A reused tab retains its PTY startup directory metadata; a run request is not a
PTY recreation or an observation of the shell's current directory.

### Terminal numbering and compact navigation (2026-12-08)

The first default terminal is labelled `Terminal`, followed by `Terminal 2`,
`Terminal 3`, and so on. Closing an instance does not reuse its number while
siblings remain. Closing the final instance leaves no replacement PTY and
collapses the terminal panel. Reopening starts a fresh `Terminal` sequence.
Project picker rows use 40px minimum height with 28px icons, compact search
and footers; project actions and Git quick navigation use compact spacing
and bounded scrollable inventories while retaining accessible names and
shared workbench tab primitives.

### Quiet field focus and opening preference (2026-12-08)

Shared workbench text fields and selects show focus through their existing
one-pixel semantic focus border, without an outer ring or offset. The project
opening dialog places its optional remember-choice switch in the footer beside
Cancel, retaining the opening actions as the primary content. The preference
remains reversible in Settings → Workspace.

### Pending commits and project actions (2026-12-08)

Pending commits use natural content heights with a 42px minimum, anchored at
the top of their scrollable inventory; free panel height never stretches rows.
Branch, count and push actions share one wrapping toolbar. Project actions
use a compact title/back row and a single truncated path with a copy action,
without repeating the project-list header or enclosing the path in a card.

### Docker lifecycle evidence (2026-12-08)

Docker overview adds optional `expected_running` on containers and the
`completed` condition for an inspected successful exit. An exit is completion
of the process, not proof that an arbitrary service was intended to stop.
Persistent restart policies (`always`, `unless-stopped`) establish service
intent. An explicit `io.wharnex.lifecycle=task|service` label overrides that
inference without depending on container names. Nonzero exits, daemon errors,
OOM, dead and unhealthy states are failures. Missing inspection evidence stays
neutral; a count mismatch alone must never produce a stack warning. A completed
process alongside active services does not degrade the stack; a known required
service stopped or restarting does. Unknown inactive members remain neutral.
Indicators use small state icons and short localized labels (Active, Finished,
Stopped, Failed). Compose stop actions are neutral until invoked, not permanent
warning indicators. The API change is additive; clients without lifecycle
metadata retain neutral aggregate states rather than guessing intent.

### Git inspection and task capture (2026-12-08)

Git inspection selects one repository's history or contributor dashboard at a
time. The collapsed inventory describes the main repository and submodules;
operation destinations still belong to the existing explicit review boundary.
Branch action tabs preserve creation and merge drafts, and tag rows align the
version, date and copy action without nested cards. Task lists use a scrolling
flexible region with a fixed-size add action and bounded bottom capture form,
including when workbench chrome suppresses the local panel header.

### Git working-file empty state (2026-12-08)

The changes canvas splits into inventory and diff only when files exist.
Without local changes it presents one concise state with branch and available
latest-commit context, separately naming known unpublished/incoming commits.
Read-only history and pending-commit actions do not publish anything. Unknown
repository state and active Git operations must not be painted as clean.
The single-repository disclosure and zero-count change-scope badges are omitted.
Multi-repository operation review, selection and remembered file-pane width
remain unchanged. A diff selection is cleared when its file leaves the working
inventory; a late response cannot restore it after that transition or closing.

### Editor diagnostics and execution incidents (2026-12-08)

The bottom Problems pane includes live Monaco errors and warnings for the owning
project, with relative file paths and structured line/column navigation. Runtime
execution incidents remain a separate, explicitly expandable section with their
durable logs, filters and resolution history. The strip observes code markers
before the pane is opened, so a new editor error is discoverable immediately.
The count combines known code markers and execution incidents; an unavailable
execution total must not be advertised as a known zero. The terminal stays
mounted while either diagnostics surface is viewed.

Conversation overflow is measured on the committed strip before paint, not
only on an animation frame that a background window may defer. Observation
is rebound when the strip or conversation IDs change and released on unmount;
nonstructural renders retain the existing binding.
