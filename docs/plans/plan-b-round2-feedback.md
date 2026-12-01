# Plan B round 2: feedback on the working screen

Status: implemented, 1 December 2026 (branch `feature/plan-b-round2-feedback`).
Target: `main`. Overview: [plan-b-round2.md](plan-b-round2.md).

Feedback from the study lead after the round 2 stack (#233–#241) was merged.
Eight small changes to the round 2 screens; the decisions were taken on
1 December 2026. Item 9, a bug the study lead found while testing them, was
added to the same PR on request.

## Changes

### 1. The Streckenspiegel keeps a minimum height

The presets give the Streckenspiegel `minHeight: 340`, but the working screen
ignores a panel's `minHeight`: a map in the centre column gets a fixed
`min-height: 220px` (`app.component.scss`, `.runtime-design__column--center
app-panel-shell[data-panel-type='flatland-map']`). In a 1000 px high window
the panel is 220 px and the map 165 px, so zooming in with "+" soon cuts the
eight rows of track **(decided: map zoom, not browser zoom)**.

- New optional panel setting `minPanelHeight` (px) for the canvas panels
  (`flatland-map`, `graphic-timetable`): `PanelShellComponent` binds it as the
  host's `min-height`, above the 220 px floor. Opt-in, so no other layout
  changes; like `view-tabs`' `minBodyHeight`.
- The round 2 presets set `minPanelHeight: 300` on the Streckenspiegel: the
  track then fits up to about 270 % zoom. The column scrolls if the window is
  too low for both views.

### 2. Streckenspiegel above the ZWL

In both round 2 presets (`PLAN_B_COLEARNING`, `PLAN_B_RECOMMENDATION`) the
centre column lists the Streckenspiegel first. The ids stay. The purpose
texts (`layouts.planBColearning.purpose`) say so.

### 3. Train names in the ZWL before departure

`nowLabels` (`zwl.component.ts`) puts a train's name where its line crosses
the "jetzt" line, so a train that has not departed yet (or is not on this
axis yet) has none. Now such a train's name sits above the start of its
forecast line, at its first point on the axis, and stays there until the
"jetzt" line reaches it; from then on it moves with the "jetzt" line as
before. Arrived trains still have no name.

### 4. and 7. No train buttons on the Streckenspiegel in Plan B

The option box at the selected train ("Fahrweg ändern", "Halten",
"Weiterfahren") and the pills at a decision point ("← Links", "↑ Geradeaus",
"→ Rechts", "■ Halt") are both gated by `control.mapTrainActions`, which only
the round 2 Recommendation preset hides so far. It moves into `PLAN_B_UI`, so
every Plan B layout hides them: round 1, round 2 Co-Learning and round 2
Recommendation **(decided)**. The options stay in the Handlungsoptionen, and
"Fahrweg ändern" still draws on the map. Other layouts and tours keep the
buttons.

### 5. "Entscheidungsprotokoll" without "und Reflexion" in Recommendation

The Recommendation group has no reflection, so its log panel is titled
"Entscheidungsprotokoll" (en "Decision log", fr "Journal des décisions"). New
stock title `'Decision log (no reflection)'` → new key
`panels.decisionLogOnly`, used by `PLAN_B_RECOMMENDATION`. The panel title
key is also the header's click id, so this group's header clicks are logged
as `panels.decisionLogOnly`; the Co-Learning group keeps
`panels.decisionLog`. Keys are not renamed.

### 6. No "Lern-Loop" in the Schichtbilanz header

The debrief's eyebrow reads "Nach der Schicht · Lern-Loop". It now reads
"Nach der Schicht" (new key `tourUi.debrief.eyebrowShift`) when the debrief
has none of the learning-loop sections (`event-simulation`, `ai-learns`),
i.e. only the Schichtbilanz: Plan B and the survey-based Co-Learning
experiment. The demo tour, whose debrief has the loop, keeps it
**(decided: Plan B only)**.

### 8. The tutorial runs at 8 s per step

`backend/app/fixtures/plan-b/tutorial/scenario.json`: `seconds_per_step` 6 → 8.
uc2-1, uc2-2 and uc2-4 stay at 4 s **(decided)**.

### 9. The forecast follows a drawn route (bug)

In the tutorial (Co-Learning), when B is sent over the loop with "Fahrweg
ändern", the ZWL's dashed lines show both trains stopping, and the ZWL and
the Streckenspiegel show a "blocked" conflict on the bottom track (2,7)–(2,18).
In the actual run the trains pass at the loop and both arrive.

Cause: the ZWL's forecast lines and the conflict areas of both views come
from one forecast, `GET /hmi/contentions` (`hmi.py`, `get_contentions`). It
runs `run_branch(overrides={})`: operator decisions are left out on purpose,
because a stop answers an earlier situation, not the conflict ahead. A drawn
route is such a decision (override `REROUTE_ACTION`), so in the forecast B is
driven by the normal policy, along the bottom track straight at A.

- `get_contentions` passes the committed reroutes (overrides equal to
  `REROUTE_ACTION`, drawn or computed) to `run_branch`. Stops and the other
  overrides stay out, as before.
- `ContentionCache` keys on (session, step, reroutes): the reroutes and their
  routes (`env._route_overrides`) are part of the key, so committing,
  redrawing or dropping a route recomputes the forecast within the same
  step, whichever endpoint changed it.

## Question answered: a route drawn only part of the way

A route drawn on the map ("Fahrweg ändern") doesn't have to reach the
destination. The switches the drawing passes are kept as via points, in
order; after the last one the route goes on by the shortest way through the rail graph to the
train's target (`route_through`, `backend/app/core/route_overrides.py`). So
drawing a few cells to send the train to the right is enough, and nothing
drawn is discarded. Two caveats: the completed part is the shortest way by
distance and doesn't avoid blocked cells (the operator chose the switches);
and if the train has already moved past the start of the drawing, the route
is refused ("left the drawn route").

## New files

| File | Adds |
| --- | --- |
| `docs/plans/plan-b-round2-feedback.md` | This plan |

## Modified files

| File | Change |
| --- | --- |
| `frontend/src/app/features/layout/components/panel-shell/panel-shell.component.ts` | `minPanelHeight` setting as the host's `min-height` (item 1) |
| `frontend/src/app/core/layout/layout-presets.ts` | `minPanelHeight: 300`, map above ZWL in both round 2 presets; `control.mapTrainActions` in `PLAN_B_UI`; Recommendation's log title (items 1, 2, 4, 5, 7) |
| `frontend/src/app/core/i18n/panel-titles.ts` | Stock title `'Decision log (no reflection)'` → `panels.decisionLogOnly` (item 5) |
| `frontend/src/app/features/zwl/zwl.component.ts` | `nowLabels`: name at the start of a line not yet reached by "jetzt" (item 3) |
| `frontend/src/app/features/tour-debrief/tour-debrief.component.{ts,html}` | Eyebrow without the loop when the debrief has no loop sections (item 6) |
| `frontend/public/i18n/{en,de,fr}.json` | `panels.decisionLogOnly`, `tourUi.debrief.eyebrowShift`, round 2 purpose texts |
| `backend/app/fixtures/plan-b/tutorial/scenario.json` | `seconds_per_step: 8` (item 8) |
| `docs/experiment-logging.md` | The Recommendation log header's click id `panels.decisionLogOnly` (item 5) |
| `backend/app/api/hmi.py` | `get_contentions`: the committed reroutes in the forecast and in its cache key (item 9) |
| `backend/app/core/contention_cache.py` | Optional `variant` in the key (item 9) |
| `backend/tests/test_hmi_contentions.py` | The tutorial with a drawn route: forecast over the loop, no conflict (item 9) |
| specs of the files above | One per item |

## Open points

None.
