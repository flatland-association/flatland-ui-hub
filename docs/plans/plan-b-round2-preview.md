# Plan B round 2, PR E: preview of a course before taking it

Status: implemented, 29 November 2026 (branch `feature/plan-b-round2-preview`).
Target: `main`. Builds on PR D (#238), so it is the last PR of the round 2 stack.
Overview: [plan-b-round2.md](plan-b-round2.md).

Before taking the KI plan or their own option, the operator can see the
course in the ZWL and in the Streckenspiegel, and switch that view on and
off **(decided: wanted for round 2, own PR)**.

## What exists

Before this PR (line numbers as on PR D):

- The Handlungsoptionen already get every train's positions per step for
  each course: `ProposalVariant.trajectories` (`core/events/event-types.ts`,
  `WhatIfTrajById` :188), computed in the backend from the branch runs
  (`backend/app/api/overrides.py`).
- `ProposalCompareComponent.drawPreview()` wrote
  `store.whatIfPreview = {baseline: ai ?? plan, branch: human ?? plan, handles: [handle]}`
  after every load.
- The map draws that signal as dashed paths for the selected train
  (`whatIfPreviewSegments`, `flatland-map.component.ts:717`, template
  `.html:214`, `--app-whatif-ai` / `--app-whatif-human`). This happened
  always, with no toggle.
- The ZWL did not read `whatIfPreview`. Its lines are the executed past and
  the contention forecast (`zwl.component.ts`, `lines` :770).

## Change

### 1. A "Vorschau" switch per box

- The KI box and the Mensch box get a small switch "Vorschau" (en
  "Preview"), Lyne's `sbb-toggle-check` at size `xs`, above the take button
  **(decided 29 November: a switch, not a pill)**. The "Kein Eingriff" box needs none:
  its course is the forecast already drawn.
- In the Recommendation screen (PR C) only the KI box, and so only its
  toggle, exists **(decided)**.
- Both can be on at once. The Mensch switch appears once an option is
  chosen and its course is computed; the empty Mensch box has nothing to
  preview and shows no switch **(as built, instead of a disabled one)**. Default off **(default)**; they go
  off when another train is selected, when the session changes (a new
  scenario starts its handles at 0 again) and when a course is taken, so a
  preview is only ever on after a click on it (review finding F-1).
- Once a course is taken ("übernommen"), both switches are hidden: there is
  nothing left to choose (follow-up to #231).
- New state in `ProposalChoiceService` (`core/proposals/proposal-choice.service.ts`):
  `preview` (`{ ai, human }`), `setPreview(course, on)` and `clearPreview()`,
  which taking a course and an effect on train and session call.
- New `data-log` ids `proposals.previewAi`, `proposals.previewHuman` (their
  translation keys), so the study data shows who looked before deciding.
  Each click carries `object: {kind: 'preview', handle, course, on}`, since
  the id alone can't tell on from off (review finding F-7;
  `docs/experiment-logging.md`).

### 2. What is drawn

- **Map:** an effect in the panel calls `drawPreview()` whenever the
  switches or the shown courses change (another option, a selected KI
  alternative, a course being recomputed). It sets only the slots whose
  switch is on: `baseline` = KI course, `branch` = Mensch course, the other
  slot empty (`{}`). With both off, `whatIfPreview` is `null` and the map
  shows nothing extra. That changes today's always-on overlay into an opt-in
  one, in every preset that shows the Handlungsoptionen **(decided:
  everywhere)**. The map draws routes, not times: a KI course that only
  changes the timing (e.g. one minute's wait in uc2-2) lies on the train's
  forecast and is told apart in the ZWL.
- **ZWL:** a new computed `previewLines` (`zwl.component.ts:801`) maps
  `whatIfPreview`'s trajectories through `onAxis` (as `points` does) and
  draws, from the train's last executed point, for the
  selected train, the part after `now` as a dashed line in
  `--app-whatif-ai` or `--app-whatif-human`, above the train's own line.
  Since PR A made the forecast solid, dashed now means "not taken yet".
- **All trains or one?** The course changes other trains too (a KI replan
  moves several). First version: the selected train only, like the map
  today **(decided)**. Showing every train whose course differs is a
  follow-up.
- The legend of the ZWL gets "Vorschau KI" / "Vorschau Mensch" entries
  while a preview is shown.
- The What-if Compare widget (`whatif-compare`, User Study 2) writes the
  same signal, but its baseline can be the timetable plan, and it keeps its
  preview across a train change. The ZWL draws only the Handlungsoptionen's
  (`whatIfPreview.source === 'proposals'`) and only for the selected train,
  so User Study 2's screens show no new element (review finding F-6). The
  map draws What-if Compare's courses as before.

### 3. Lifetime

`whatIfPreview` is already cleared on train change, session change, taking
a course and on destroy (`proposal-compare.component.ts:154, 284, 335, 345,
379, 403`); the switches reset with another train and on taking a course.
Exception since #231: a KI course taken while the simulation plays is
installed some seconds later (`pendingActivation`), and until then the
forecast still shows the old course. A KI preview that is on stays drawn for
that wait, so the ZWL shows the coming course until the solid line takes it
over; it ends when the course takes over, is rejected or is cancelled. The
Mensch preview goes on the click, as that course was not taken. The kept
preview is the course taken, drawn at the click: inspecting an alternative or
asking another option during the wait stays possible (the course can still be
changed) and changes the panel, but not the coming course in the ZWL.
A failed recompute of the Mensch course keeps a KI preview that is on, since
plan and KI stay shown. The courses are computed at one step and not
refreshed while the simulation runs, so the box says "Stand Schritt n" /
"Stand Minute n" (`proposals.previewAsOf`, from the result's `source_step`
or `step`) while its preview is on.

## New files

| File | Adds |
| --- | --- |
| — | No new files |

## Modified files

| File | Change |
| --- | --- |
| `frontend/src/app/core/proposals/proposal-choice.service.ts` | `preview`, `setPreview()`, `clearPreview()`, per train |
| `frontend/src/app/features/proposal-compare/proposal-compare.component.{ts,html,scss}` | Two switches; `drawPreview()` driven by an effect and gated by them; "Stand …" line |
| `frontend/src/app/features/zwl/zwl.component.{ts,html,scss}` | `previewLines`, `previewLegend`, dashed preview paths, legend entries |
| `frontend/src/app/features/flatland-map/flatland-map.component.ts` | None: an empty slot draws nothing (checked in the running app) |
| `frontend/src/app/core/time-unit/time-unit.service.ts` | `proposals.previewAsOf` gets a minute sibling |
| `frontend/public/i18n/{en,de,fr}.json` | `proposals.previewAi`, `proposals.previewHuman`, `proposals.previewAsOf(Min)`, `zwd.legend.previewAi/Human` |
| `docs/experiment-logging.md` | The two new click ids in the generated table |
| `…/proposal-choice.service.spec.ts`, `…/proposal-compare.component.spec.ts`, `…/zwl.component.spec.ts` | Per-train state; switches gate the signal; the ZWL draws the courses |

## Open points

None. All answered by the study lead on 27 November 2026.
