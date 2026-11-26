# Local comparison: decision log after the scenario

For the first Plan B participant 01 scenario (the tutorial), keep recording decisions during
the run but show the decision log and queued reflections only after the
scenario ends, whether naturally or by the finish controls. Pause the run
before review; require the queued reflections before continuing to the existing
shift summary and questionnaire. Other experiments, tours and replay retain
their existing behaviour. In the review, show decisions in chronological order
as prominent cards, with each reflection or saved comparison inside its card.
Keep the summary statistics collapsed below the decisions.
The review also offers two independently selectable responses: the participant
does not remember the decision, and the decision was not what they wanted.
Saving either settles that reflection without confirming or rejecting a preference
hypothesis; it keeps the original decision and records stable response IDs.
The review identifies the applied plan or option when a decision snapshot is
available and distinguishes simulation steps
from the guide. Hypothesis choices are selected in the hypothesis box and saved
with a separate reflection action.

### Decision-first, sequential review

For this tutorial review only, show the train and a prominent sentence describing
the actually applied choice. A separate, non-interactive option pill shows the
human option selected for comparison before applying the plan, AI course or human
option, when the saved snapshot records one. Do not infer an initial option from
the applied action or present the previewed option as having been executed.
Keep the saved alternatives collapsed beside the decision, outside the questions.

Ask one question at a time: decision concerns, factors, the existing configured
question order, then the hypothesis. Show progress and Back/Next controls, allow
unanswered questions to be passed, and retain answers and the current question
per decision when closed or switched. Concern responses keep their separate save
path. A positive hypothesis still needs a factor; provide a way back to that
question. Preserve question/answer IDs, the separate final save, and the original
all-at-once flow outside this tutorial review.

Keep the review free of the preview explanation, standalone forecast, per-card
reflection status/actions, reflection eyebrow, optional-answer hint and close
button. Retain the decision number and simulation step, initial option pill,
applied decision, collapsed alternatives and question progress. Reflections
advance through their existing save flow; live logs retain their close/reopen
controls.

### Standalone preview

Open [the decision review preview](http://127.0.0.1:4201/decision-review-preview)
on the local comparison frontend. If it is not running, start it from
`frontend` with `npm start -- --port 4201`. The development-only page opens
the same review screen as the tutorial with two sample decisions: keeping the
plan after previewing Proceed, and applying the AI proposal directly. It
uses no simulation, real participant data or saved responses.
**Reset preview** starts those examples over. Continue checks for open
reflections and then marks the preview complete, without advancing an experiment.

### Standalone live tutorial preview

Open [the Plan B tutorial preview](http://tutorial-preview.localhost:4201/plan-b-tutorial-preview)
on the same development server. The separate local origin keeps browser state
apart from the experiment. This preview skips welcome and the experiment
briefing, then runs the actual tutorial and its decision review with a fresh
simulation. Continue ends the preview instead of launching the next scenario.
The preview toolbar has Pause/Resume to stop and restart playback without
ending the scenario. The regular Plan B experiment still hides playback controls.
The preview creates no study records, resume checkpoints, or operator-profile
updates. Reset starts again at the scenario intro.

| Change | Files |
| --- | --- |
| New: preview-only injection token | `frontend/src/app/core/demo/tutorial-preview.ts` |
| Modified: dev-only entry and existing tutorial flow | `frontend/src/main.ts`, `frontend/src/app/app.component.ts` and `.html` |
| Modified: opt out of experiment and study recording | `frontend/src/app/core/demo/experiment-run.service.ts`, `frontend/src/app/core/interaction-log/interaction-log.service.ts` |
| Modified: preview labels | `frontend/public/i18n/{en,de,fr}.json` |

### Betroffene Züge next to Ereignisse

In Plan B, the impact panel moved from the right column to below
**Ereignisse** and is titled **Betroffene Züge (n)**. Its frame stays closed
until a train is affected in the original accordion layout; the stable boxes
below supersede this in Plan B. The panel's own heading and count badge are
gone. The click id `panels.riskAndImpact` is unchanged. In accordion layouts,
the panel stays mounted while closed, because it polls the impact and drives
the decision moment.

| Change | Files |
| --- | --- |
| Modified: count for a frame's title | `frontend/src/app/core/layout/panel-frame.ts` |
| Modified: title count, impact kept mounted, wrapping titles | `frontend/src/app/features/layout/components/panel-shell/` |
| Modified: reports count and opens/closes its frame; no own heading | `frontend/src/app/features/impact-panel/` |
| Modified: panel placement, closed by default | `frontend/src/app/core/layout/layout-presets.ts` |
| Modified: title wording | `frontend/public/i18n/{en,de,fr}.json` |

### Stable panel boxes and aligned comparison headers

In the Plan B working layout, replace collapsible frames with always-open
boxes. Headers retain their titles, counts and information tooltip, but are
not controls. The affected-train box stays visible when empty, and accepting
a course does not close Handlungsoptionen. Recording, reflection and mode
semantics do not change. Existing accordion layouts still follow their
open/close requests.

Reuse the layout's existing `collapsible` flag; explicit `false` selects a
static frame, while absent or `true` preserves the legacy accordion. Reserve
210 px for Lagebild, 220 px for Ereignisse, 240 px for Betroffene Züge,
200 px for Fahrplan, 520 px for Handlungsoptionen and 220 px for the decision
log when it is present. These are total frame heights, not content minimums.
Overflow scrolls inside the box. Handlungsoptionen still fills its column
when it is the only panel there; the centre view fills the space above the
timetable. Short screens retain column scrolling rather than clipping boxes.
Stored panel, layout and click IDs stay unchanged.

Human, AI and Plan comparison cards share a content-sized header grid track.
The longest wrapped subtitle determines all three header heights, so metric
rows start at the same position. Keep the editable Human subtitle and its
anchored dropdown; opening the dropdown must not resize the headers.

No new files.

| Modified file | Change |
| --- | --- |
| `frontend/src/app/core/layout/models/layout.models.ts` | Carry the optional collapse capability on runtime panel instances. |
| `frontend/src/app/core/layout/layout-presets.ts` | Declare Plan B's static frames and total height budgets. |
| `frontend/src/app/features/layout/components/panel-shell/panel-shell.component.{ts,html,scss,spec.ts}` | Render and size static boxes, ignore collapse requests for them, and preserve existing accordion behavior. |
| `frontend/src/app/features/layout/components/panel-plugin-host/panel-plugin-host.component.scss` | Expose content plugins' natural height so the fixed frame can scroll instead of clipping them. |
| `frontend/src/app/features/situation-summary/situation-summary.component.scss` | Fit summary tiles within narrow static frames without horizontal overflow. |
| `frontend/src/app/features/proposal-compare/proposal-compare.component.{html,scss,spec.ts}` | Share the header track across the cards and retain actions within each card's body. |
| This plan | Record the revised local layout and acceptance checks. |

Acceptance: Plan B contains no accordion headers; empty impact and accepted
Human courses do not change box heights. At narrow comparison widths, all
three headers and first metric rows align, including a long selected Human
action and an open dropdown. Legacy accordion tests continue to pass.

### Run controls in the progress bar

In a multi-scenario run, the toolbar no longer takes its own row: its controls
sit at the right of the progress bar, in place of the "scenarios left" count
the stepper already shows. Pause/Resume is a small icon-only button (label in
`aria-label`/`title`); **Tutorial abschliessen** keeps its label. Below the
guide strip, the toolbar stays where it was. Click ids are unchanged.

| Change | Files |
| --- | --- |
| Modified: `compact` input, icon-only play/pause | `frontend/src/app/features/toolbar/` |
| Modified: `controls` input projecting the toolbar | `frontend/src/app/features/experiment-progress/` |
| Modified: `toolbarInProgress()` placement | `frontend/src/app/app.component.ts` and `.html` |

### Keep the timetable visible

When a runtime centre column has both a view and a timetable, it now fills its
row's available height. The view grows to fill the space above the timetable;
the timetable keeps its natural height at the bottom. For Plan B this removes
the 560 px view-body floor that left blank space below the 40-step tutorial's
chart. The headerless tab card passes its remaining height to the active
view. The Streckenspiegel fills this area without stretching the tracks; the
ZWL plot can shrink on shorter screens and scrolls inside its own viewport.
At viewport heights of 800 px or less, the centre column itself scrolls:
the view keeps at least 520 px of height, and the timetable remains reachable
below it. Taller screens keep the timetable visible without column scrolling.

| Change | Files |
| --- | --- |
| Modified: identify a centre column containing both view and timetable | `frontend/src/app/app.component.ts` |
| Modified: fill available height while preserving timetable height | `frontend/src/app/app.component.scss`, `frontend/src/app/features/layout/components/panel-shell/panel-shell.component.scss` |
| Modified: remove the Plan B view's fixed body-height floor | `frontend/src/app/core/layout/layout-presets.ts` |
| Modified: map background follows the visible viewport | `frontend/src/app/features/flatland-map/` |
| Modified: ZWL plot can shrink in a bounded tab card | `frontend/src/app/features/zwl/zwl.component.scss` |

The session footer starts collapsed in the tutorial preview to leave more room
for the views. The session-status toggle restores the details; elsewhere the
footer starts expanded. Survey, finish and export actions and recording
warnings remain visible even when the status details are collapsed.

### One place to choose an action

Clicking a train on the Streckenspiegel selects it without showing a popup.
Choosing, previewing and confirming are all in **Handlungsoptionen**;
drawing a route still happens on the map.
When the panel is alone in a viewport-filling runtime column, its expanded
frame uses the column's full available height. Only its body scrolls if needed.

| Change | Files |
| --- | --- |
| Modified: remove the train action popup without changing selection | `frontend/src/app/features/flatland-map/` |
| Modified: give the expanded frame the column's height | `frontend/src/app/features/layout/components/panel-shell/` |

### Remember, reflect, confirm, optionally make a rule

In the shared tutorial review, first ask whether the decision is remembered.
Yes opens questions 2–5 in sequence; No offers saving "not remembered" without
asking for reasons or deriving a preference. Keep the "not intended" response
available at this first step. Preserve the draft, including memory and rule choices.
After the questions, show the preference hypothesis as a result, with the selected
factors/answers for context. The answer details offer an edit button that returns
to the factors question without clearing the draft. Bold the initial option from
the decision card in the hypothesis; if none was selected, use the final choice
instead. Confirming correctness is separate from making a rule: confirming alone
uses the existing one-off (`once`) record, while an explicit rule opt-in uses
`yes`. A rejected hypothesis cannot become a rule.
The preview uses synthetic situation context to demonstrate a detailed hypothesis;
it does not run an inference model or send rules to the backend.

## New files

| File | Purpose |
| --- | --- |
| This plan | Scope and behaviour of the local comparison. |
| `frontend/src/app/features/decision-log/decision-review.component.*` | Review screen shared by the tutorial and preview. |
| `frontend/src/app/features/decision-log/decision-review-preview.component.ts` | Local-only bootstrap, synthetic decisions and reset. |
| `frontend/src/app/core/session-preferences.ts` | Opt-out for browser persistence of session preferences in the preview. |

## Modified files

| File | Change |
| --- | --- |
| `frontend/src/app/app.component.ts` and `.html` / `.scss` | Mount the shared review before experiment advancement. |
| `frontend/src/main.ts` and `frontend/src/app/app.config.ts` | Enter the preview only in development and reuse the app's localization and theme setup. |
| `frontend/src/app/core/learning-store.service.ts` and `session.store.ts` | Keep preview learning and visual preferences in memory. |
| `frontend/src/app/core/demo/experiment-run.service.ts` | Identify the experiment using the deferred review. |
| `frontend/src/app/features/tour-guide/tour-guide.component.ts` and `.html` | Allow the guided finish to enter the review and update its reflection hint. |
| `frontend/src/app/features/decision-log/decision-log-panel.component.ts`, `.html`, `.scss` and `.spec.ts` | Present decision cards and their associated reflection in the post-scenario review only. |
| `frontend/src/app/features/reflection-prompt/reflection-prompt.component.ts`, `.html`, `.scss` and `.spec.ts` | Offer and save the two review-only responses, and guide the tutorial review one question at a time, including drafts. |
| `frontend/src/app/core/decision-log.ts`, `session.store.ts`, `operator-model-bridge.service.ts` and related tests | Record the responses without treating the disputed decision as preference evidence. |
| `frontend/public/i18n/{en,de,fr}.json` | Label the review and its continue action. |
| `frontend/src/app/app.component.spec.ts` and `frontend/src/app/features/tour-guide/tour-guide.component.spec.ts` | Cover manual and natural completion and the reflection gate. |
