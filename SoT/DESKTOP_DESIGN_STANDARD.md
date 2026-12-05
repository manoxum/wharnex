# Wharnex Desktop design standard

The operator approved a structural redesign on 2026-12-04. The current 49-reference Studio v2 catalogue in `docs/design/studio-v2/`
defines the visual direction; the earlier twelve-image set is historical. This standard replaces the earlier default
of treating every panel as an equal-width auxiliary drawer. It extends
[WORKBENCH_DESIGN.md](WORKBENCH_DESIGN.md), [TABS.md](TABS.md) and
[FRONTEND_STYLING.md](FRONTEND_STYLING.md).

## Workspace composition

| Destination | Primary region | Supporting regions |
| --- | --- | --- |
| Agent | Conversation and composer | Project tasks at the left. Engine has its own header and resizable pane at the right. |
| Tasks | Full-width task catalogue on explicit Tasks navigation | FIFO, source and status filters remain available. Task details open at the right. Returning to Agent restores its supporting queue and mounted conversation. |
| Editor | Documents and Monaco | Explorer at the left. The Host terminal stays below the editor. The optional assistant occupies the right column. |
| Git changes | File inventory and inline diff review in a full Git canvas | Commit selection, history, branches, publication and settings retain their existing actions. The editor remains mounted underneath. |
| Git contributors | Contribution map, weekly activity and contributor ranking | Repository navigation at the left and the library at the right on wide windows. Returning to Changes restores the mounted editor. |
| Knowledge | Catalogue and document reader | An independently scrollable chat at the right. |
| Library | File and bundle catalogue in the right dock | Open beside the full conversation from Agent, or keep the Editor and Git in view during code review. Show measured usage distribution when totals reconcile. |
| CLI accounts | Account selection, authentication and usage | A chat beside the account panel. Put account creation and import after the account list. |

The Desktop has two workspaces, Editor and Agent. The destinations in the table
compose those workspaces and their existing tools. The main launcher names the
primary destinations where space permits. A launcher can be pinned or moved
independently of the destination's default dock. The highlight follows the open
tool wherever it is shown. Existing saved launcher order and user-sized panels
remain authoritative. The layout may project smaller widths for the viewport
without overwriting a saved width. A fresh workbench starts in Agent with Tasks.
A composition is entered through an explicit navigation action.

Desktop chrome uses the Signal Core app mark, project identity, branch and version
at the leading edge. One project-scoped search and the actual notification,
settings and runtime controls share the trailing edge. The conversation tab strip
uses the existing conversation resource chrome. In a split Agent view, the
icon-only Inspector tabs belong to the Inspector header. In a single pane, they
return to the conversation strip. Git Insights may use vertical workbench tabs
with Up/Down, Home/End and the shared rounded selected surface.

## Space, hierarchy and states

- Use native Original (Studio v2) as the fresh-install default and honour saved
  alternate theme, accent and scale choices. Studio uses canvas #f3f5f4, white
  surfaces, #18242b named navigation, #15262d text and #087f75 primary actions.
  Coding surfaces have their native dark palette; an explicit content-scheme
  choice still wins. Use theme tokens and the persisted scale on every surface.
- Give each pane a heading and one clearly placed primary action when there is
  one. Separate search and filters from the scrolling content. Button labels,
  focus rings, icons, and state text must work at narrow widths and with the
  keyboard. Use the existing semantic action token (teal in Studio), the theme selection accent and
  semantic status tones.
- On narrow windows, stack or overlay secondary regions with an accessible close
  action. Keep the editor, terminal, drafts and tool selection mounted while
  temporarily covered. Escape returns focus from task details to their launcher.
  Allow local scrolling and keep the viewport free of horizontal overflow.
- Context settings lead with the current inventory and rebuild action. Appearance
  puts a live, decorative preview beside the supported typography and density
  controls. Data settings show measured totals, retention, quotas and the
  existing session actions. The library's usage bar represents portions of
  measured usage. Missing measurements are shown as unavailable.
- A loading indicator, empty state and error message describe different states.
  Retain useful results during refresh. Task states, authentication and limits
  come from real runtime data. Keep the permission and confirmation boundaries
  around Git, account and execution actions. A compact pane can never make an
  unavailable action appear authorised.

## Shared components and states

Use the workbench typography tokens at the selected scale. At the default scale,
page titles are 24 px, section titles 18 px, body text approximately 14 px, and
supporting text approximately 12 px. Keep coding surfaces on their monospace
preferences. Use the 4 px spacing grid, with 8–12 px radii for controls and raised
surfaces. Use the shared heading, button, field, tab and empty-state components.

| State | Treatment |
| --- | --- |
| Primary action | Filled semantic primary colour, with a verb that describes the result. |
| Secondary action | Bordered or quiet, with an accessible name for icon actions. |
| Destructive action | Danger outline and label, with the relevant existing confirmation. |
| Disabled action | Dimmed and unavailable to activate. Explain the condition nearby when it affects the user's next step. |
| Keyboard focus | Visible focus indicator independent of the selected and hover states. |
| Queued, running, completed, failed, or requiring attention | Text paired with a semantic tone or icon. Use runtime evidence to distinguish completion, failure and inactivity. |
| Initial loading | Local skeleton or progress with an accessible description. |
| Empty, error, or ready | Show the actual result. Include an available next action, such as uploading a file or retrying a failed fetch. |

## Acceptance

Test the integrated compositions at 1920×1080, 1440×900 and 1280×800. Check
narrow overflow, keyboard access, theme changes, selected task inspection,
terminal placement and recovery of the editor after Git Insights. Verify that
the application uses its real panels and actions. Use fixture data and a stubbed
mirror and PTY in browser tests. Provider interiors remain native surfaces
subject to the existing usage and isolation policy.

## Studio v2 — current operator direction

The operator requested full-screen references and implementation of the v2
graphite navigation / light content / teal action direction. The 49-screen
catalogue is the visual inventory; runtime state and security contracts prevail.
Native `original` remains the persisted compatibility ID and is presented as
Studio: a light shell with independently dark coding surfaces. Explicit alternate
IDE themes, content schemes, scale, accent and customized tool placement remain
available. Named navigation expands to 224px from 900px viewport width; smaller
windows retain accessible icon controls and scrolling. Shared chrome is 64px.
Selecting Git no longer opens an unrelated empty library automatically; an
explicitly open supporting tool remains open. Task rows keep long metadata in
an accessible disclosure rather than filling the initial queue view.
The earlier table describes available compositions, not compulsory simultaneous
opening of every supporting pane. Native action/selection tokens are teal;
other theme families retain their own palette. No execution, approval, credential
or database contract changes are authorized by this visual update.

Knowledge, archives, TODO, accounts, browser agents, evolution, alerts, execution
errors, Database Studio, Docker and UI Lab now own the primary canvas while
selected. The editor/chat DOM stays mounted behind that destination, preserving
drafts, open documents and human PTYs. Returning to Editor/Agent reveals it.
Explicit supporting tools and saved placement remain available.

The reference catalogue is stored in `docs/design/studio-v2/`. Open its
`index.html` for the 49 examples and consult `COBERTURA.txt` for component
ownership. These mockups are design targets; their placeholder content does
not authorize new operations, fields, enums or authentication behavior.

## Reference fidelity pass

The wide Studio brand uses the Wharnex wordmark in the 224px navigation
column; compact windows retain the Signal Core app mark. Project and branch controls remain in the light header.
Main canvases use 16px gutters, rounded bordered panes and a clear destination
heading. Shared text tokens provide approximately 29px page headings, 20px
pane headings, 16px body, 14px labels and 12px captions at the default scale;
explicit scale and compact density choices remain available. Shared headers,
settings categories, browser fallback and account panels reuse these tokens.
The home page leads with project quick actions and readable recent-project
cards while retaining the first-request composer and every existing action.

Tasks is a catalogue destination when selected from navigation; Agent retains
the supporting queue. Navigation and task inspection keep the editor, drafts
and human terminals mounted. On narrow panes task cards stack; wide catalogues
use horizontal rows. The original mockups contain example content: real state,
availability and native provider surfaces continue to determine visible data.

## Reading-first refinement

The explicit Tasks destination uses inline operational counts, bounded search
and source controls, natural-width shared tabs and aligned catalogue columns
(task, state, source, updated time, open conversation). Supporting queues retain
stacked rows on narrow containers. One task-title inspection action replaces
duplicated Details controls; complete requests and metadata remain inspectable.
The named navigation exposes the active conversation workspace directly, with
saved/archived conversation management under More tools. Saved tool order and
placement remain unchanged. Empty right navigation rails do not reserve a dark
column; the direct ChatGPT shortcut belongs to the canvas heading instead.

The first named item is Chat assistente and selects the Agent conversation
workspace. CLI engines retain their real Host PTY, composer, question controls,
work/task controls and native session ownership. CLI output remains above the
composer at narrow widths and in detached chat surfaces. Local web rendering
may show the owned CLI without enabling embedded ChatGPT; historical identity
recovery still requires the existing verified native metadata boundary. A new
chat with no native conversation can retry without guessing another session.
The CLI header reports its actual connection and selected host permission.

## Whole-workbench refinement

Primary tool destinations use an unboxed canvas heading and a 24px content
gutter. Shared tool tabs use natural widths; resource strips keep their named
exceptions. Operational counts sit in compact labelled rows. Advanced tools
open in a bounded flyout, with Escape and focus restoration, so they never
push Chat assistente out of the primary navigation.

The operational dock remains mounted outside the temporarily covered chat/editor
canvas. Terminal, Problems and Execution output remain accessible below every
destination, including Tasks, Docker and Database Studio. The one dock's measured
height reserves the matching content space; resizes, maximization and existing
Host PTY ownership remain authoritative. The collapsed strip is always visible.

Task history still uses its shared legacy historical renderer. The inspector
applies scoped Tailwind typography to that renderer as a shared-cascade exception;
its persistence, audit content and inline consumers are unchanged.

Database Studio's connection and SQL surfaces use scaled Tailwind controls.
Connection fields are bounded to 1100px and adapt to their container; query
results use a readable scrolling table. Existing profile handling, ephemeral
passwords, read-only defaults and write confirmations remain unchanged.

## Mock alignment refinement (2026-12-04)

The operator requested navigation that explicitly collapses to icons, semantic outline icons matching the initial mocks, a full Git review canvas, visible primary account actions even while usage is unavailable, a Docker resource catalogue with a detail inspector, and quieter WHX composer controls. Collapse is independent of tool placement and must not unmount resident work. Advanced composer actions remain reachable through their named settings popover; the execution permission selector remains visible.

Git section tabs stay in a stable strip above the review canvas. The commit form belongs below the inline diff, leaving the changed-file inventory scrollable. History exposes its branch picker only in selected-branch mode. Explicit Assistant navigation restores its supporting Tasks queue and closes unrelated auxiliary destinations without unmounting resident work.

Migration boundaries in this refinement: navigation, account summaries/actions, Docker catalogue, Git studio frame/settings/history/branch typography, terminal actions and the WHX composer use Tailwind. Existing shared Git action/theme selectors used by untouched consumers and the saved-theme message palette selectors remain named shared exceptions; dedicated migrated selectors and obsolete branch typography are removed. Editor and terminal content palettes continue to honor their existing content-scheme contract.


## System-aware Original and dark-first refinement — 2026-12-04

The operator supersedes the previous forced-light Original/fixed graphite navigation. Original follows the OS light/dark preference, including live changes, while explicit IDE families and content overrides remain independent. Navigation and controls derive from semantic theme surfaces; Original dark uses restrained mint accents on neutral charcoal. Shared control/panel/popover radii are 8/12/12 px. Theme tokens and foundational radius variables are named CSS exceptions; touched account components use Tailwind. Accounts retains all profile, login, usage, default, session import/export and chat selection behavior in a responsive card catalogue with a compact settings toolbar.
