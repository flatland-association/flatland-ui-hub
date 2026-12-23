# Workshop entry profile: one installation that shows only what the workshop needs

> **Status:** Plan, 2026-11-29. Nothing built yet.
> **Belongs to:** [Workshop "Supportive AI & Co-Learning"](workshop-supportive-ai-colearning.md).
> **Builds on:** [configurable UI](configurable-ui-plan.md) (`ui-config.json`, `hidden`, `policyAllowlist`).

## 1. Problem

The hub has grown into a research playground: 72 feature folders, 26 tours
and conditions, every scenario preset, eleven policies, three modes and a
Layout Designer with the full widget catalogue. Workshop participants see all
of it on the start screen, in the menu, in the galleries and in "Build your
own". In 165 minutes that is noise, and in Part 4 (Design, 20 minutes of
building) it is in the way.

We want an **entry version**: the same app, which on one installation shows
only what the workshop uses. The rest of the app stays as it is everywhere
else.

## 2. What the workshop promised, and what this plan does for it

The AMLD description promises: experience supportive AI and co-learning,
measure with validated questionnaires, switch from participant to designer,
two domains (railway, power grid), everything in the browser and nothing to
install.

The maintainer added three learning goals. They are checked against that
promise here:

| Learning goal | Covered today? | What this plan does |
|---|---|---|
| What is an RL algorithm in Flatland | **No.** The four `ws-*` runs pin `policy: 'plan'`, a scripted planner. Participants never meet a learned agent, but may think they have. Training your own agent (`backend/lab/marl/`) runs on the command line, which breaks "nothing to install" and the time budget. RL is not part of the AMLD promise. | No hands-on training. A **five-minute facilitator demo** of a learned policy, plus a **policy lever** in the workbench (§4.4), so a group can design a human–RL experiment instead of a human–planner one. The facilitator guide says plainly that Part 2's AI is a planner. |
| What happens when a human interacts | Yes, Part 2. | Nothing. The `ws-*` conditions are study conditions and stay unchanged. |
| How to design a new human–RL experiment | Partly, Part 4. "Build your own" exposes the whole app. | A **workbench**: the Build door reduced to a few levers (§4.4), with the Layout Designer and galleries restricted to the same set. |

The power-grid domain (GridOps) stays a demo outside the hub. This plan does
not touch it.

## 3. Decision: a deployment profile, not a separate tree

A stripped-down branch or fork was considered and rejected:

- It drifts. Every fix to the runs, translations, E2E tests and study logging
  would have to be made twice, in the weeks right before the workshop.
- The mechanism exists in part: `ui-config.json` is loaded once at startup
  (`app.config.ts`), applies to the start screen and to every full-page
  surface, and `start-demo.sh` already serves an alternative file with
  `UI_CONFIG=…` (that is how Plan B runs).

What is missing is a **positive list**. Today the deployment file can only
subtract (`hidden`). Describing the workshop as "hide 60 of 72 widgets" is
brittle: every new widget would show up in the workshop automatically. The
plan adds an `allow` block: *show only this*.

## 4. Design

### 4.1 File format

A new deployment-only key `allow` in `ui-config.json`. Each list is optional;
an absent list means "everything", so every existing deployment behaves as
before.

```json
{
  "$schema": "/ui-config.schema.json",
  "studyLogging": true,
  "policyAllowlist": ["plan", "pf_ch_rl"],
  "allow": {
    "doors": ["workshop", "build"],
    "tours": [],
    "conditions": ["ws-a1-rec-weesen", "ws-a2-col-single-track", "ws-b1-col-weesen", "ws-b2-rec-single-track"],
    "scenarios": ["pf-ch-wn-wal-long-approach"],
    "layouts": ["preset-recommendation-trust", "preset-colearning-interview"],
    "modes": ["recommendation", "co-learning"],
    "widgets": ["…about twelve, see §4.3"]
  }
}
```

Rules:

- **Deployment only**, like `studyLogging`. A condition's `ui` block cannot
  set or widen it; `apply()` warns and ignores it.
- **The more restrictive wins**, as for the existing keys: what is visible is
  `allow` minus `hidden` (from the file and the running condition).
- **Ids, never labels.** All lists hold the stored ids (door values, tour and
  condition ids, preset ids, widget types, `InteractionMode` values). No id
  is renamed.
- Unknown ids warn and are ignored, as `resolveIds` does today.

### 4.2 Gate points

| Surface | Today | With `allow` |
|---|---|---|
| Start screen doors | introduction, build, experiments, workshop | only `allow.doors`. With one door left, it opens by itself. |
| Tour list (Introduction door) | `TOURS` with door `tour` | intersected with `allow.tours` |
| Condition lists (Experiments, Workshop doors) | `STUDY_CONDITIONS` by door | intersected with `allow.conditions` |
| Network / scenario picker (Build door) | guided demo, random, every preset | `allow.scenarios`; "random" and "guided demo" only if listed |
| Layout picker (Build door) | every runtime layout | `allow.layouts` |
| Mode tabs and mode choice | three modes | `allow.modes` |
| Policy dropdown | `policyAllowlist` | unchanged, already works |
| Panels in a run | `isPanelAvailable` + `hidden` | also `allow.widgets` |
| Layout Designer palette | full catalogue | `allow.widgets` |
| Widget gallery `#/widgets` | `WIDGET_CATALOG` | `allow.widgets` |
| Scenario gallery `#/scenarios` | every preset | `allow.scenarios` |
| Menu "Areas" (Contribute, algorithms gallery, …) | `control.menuAreas` | unchanged: hide what is not needed with `hidden` |
| Deep link to something not allowed | opens it | refuses with a short notice and falls back to the start screen |

The UI is gated in the frontend. The backend payloads stay as they are
(AGENTS.md: gate presentation, don't reshape payloads).

### 4.3 The workshop profile, concretely

`frontend/public/ui-configs/workshop.json` today only sets
`studyLogging: true`. It becomes the profile:

| Area | Visible |
|---|---|
| Doors | Workshop (the four `ws-*` runs), Build (the workbench) |
| Scenarios | `pf-ch-wn-wal-long-approach`; optionally one small generic network for the workbench (open question 3) |
| Modes | Recommendation, Co-Learning |
| Layouts | `preset-recommendation-trust`, `preset-colearning-interview`, plus at most one plain layout to start a design from |
| Policies | `plan` and one learned policy (open question 2) |
| Widgets | the union of the panels the two workshop layouts place, plus map, time-distance diagram and timetable, about twelve |
| Hidden controls | `control.menuAreas` except the Layout Designer and the two galleries (open question 5), `control.contrast` |

A unit test checks that the profile is consistent: every widget the allowed
layouts place is in `allow.widgets`, and every allowed condition uses an
allowed layout, scenario and mode. Without that test, one missing widget id
would silently empty a panel in a study run.

### 4.4 The workbench (Build door under the profile)

Four levers, each one a dropdown that already exists, only with fewer
entries:

1. **Mode:** Recommendation or Co-Learning.
2. **Layout:** one of the allowed layouts, or a design saved in the Layout
   Designer.
3. **Scenario:** the Walensee line (and the optional small network).
4. **Policy (the AI):** the planner or the learned policy. This lever turns
   the group's experiment into a human–RL experiment.

Plus the questionnaire parts in the session settings, as today. Who
dispatches (human, synthetic, digital shift partner) is hidden under the
profile (open question 4).

### 4.5 The RL demo (Part 1 or start of Part 4)

A facilitator demo on the projector, about five minutes, not a door for
participants:

1. One slide: observation → shared policy network → one action per train
   per step, learned from a reward (arrival, delay, no deadlock).
2. The learned policy runs the Walensee line alone (run 1 of the MARL lab
   tour, or the workbench with policy "learned").
3. The honest point: every Flatland challenge was won by planning, not by RL.
   A learned policy is fast but not reliable on unseen situations, which is
   one reason the human stays in the loop.

The facilitator runs it on the full installation, so the profile does not
need to list the MARL lab tour.

### 4.6 Deployment

- Locally and for the dry run: `UI_CONFIG=frontend/public/ui-configs/workshop.json ./start-demo.sh`.
- For the workshop: an own installation (its own HF Space or server) whose
  `ui-config.json` is the workshop profile. The links on the participants'
  cards point there. The usual installation keeps everything.
- The session record already stores the applied restrictions
  (`UiConfigService.snapshot()`). It also stores `allow`, so the study data
  says which profile a run ran under.

## 5. Files

### New files

| File | What it adds |
|---|---|
| `frontend/e2e/workshop-profile.spec.ts` | Serves the workshop profile in place of `ui-config.json` (Playwright `page.route`) and checks: two doors only, the four runs, workbench levers with the allowed entries, a disallowed deep link refused, galleries restricted |
| `frontend/src/app/core/config/workshop-profile.spec.ts` | The consistency test of §4.3 against `public/ui-configs/workshop.json` |

### Modified files

| File | What changes |
|---|---|
| `frontend/src/app/core/config/ui-config.service.ts` | `UiConfig.allow`; read in `load()`, deployment-only in `apply()`; new `isAllowed(kind, id)`; `allow` in `snapshot()` |
| `frontend/src/app/core/config/ui-config.service.spec.ts` | Tests for `allow`: absent = all, intersection with `hidden`, ignored in a condition block, unknown ids warned |
| `frontend/public/ui-config.schema.json` | The `allow` object and its lists |
| `frontend/public/ui-configs/workshop.json` | Becomes the profile of §4.3 |
| `frontend/src/app/app.component.ts` | Filters doors, tours, conditions, scenarios, layouts and modes through `isAllowed`; one remaining door opens by itself; disallowed deep links refused |
| `frontend/src/app/app.component.html` | Doors and pickers rendered from the filtered lists |
| `frontend/src/app/features/layout-designer/layout-designer.component.ts` | Palette filtered by `allow.widgets` |
| `frontend/src/app/features/widgets-gallery/widgets-gallery.component.ts` | Catalogue filtered by `allow.widgets` |
| `frontend/src/app/features/scenario-gallery/scenario-gallery.component.ts` | Presets filtered by `allow.scenarios` |
| Panel gate where `hidden` is checked today (`isPanelAvailable` in `app.component.ts`) | Also checks `allow.widgets` |
| `frontend/src/app/core/interaction-log/session-record.ts` | Record field for `allow`, if `snapshot()` alone does not carry it |
| `frontend/public/i18n/{en,de,fr}.json` | One notice for a refused deep link |
| `frontend/e2e/support/pages.ts` | Page object for the profile (doors present or absent) |
| `docs/plans/configurable-ui-plan.md` | Short note: `allow` added as the positive counterpart of `hidden` |
| `docs/plans/workshop-supportive-ai-colearning.md`, `docs/workshop/facilitator-guide.md` | Workshop installation and the RL demo; "Part 2's AI is a planner" |
| `docs/workshop/participant-guide.md` | Part 4 describes the four levers instead of the full Build door |

Not touched: the `ws-*` conditions, their briefings and layouts, the
backend, and the do-not-touch list of brief §6.

## 6. Measured: how `pf_ch_rl` drives the PF-CH scenarios (2026-11-29)

Run headless with `python -m lab.marl.evaluate_pf_ch` (seed 42), against
`pp-replan` (the PP planner, which the RL policy imitates) and
`deadlock_avoidance` (a rule-based heuristic). "3/3" means trains arrived
of trains; X means the mission was not completed (deadlock until the
horizon). Local machine with torch 2.15; not yet checked in the UI.

| Case | `pf_ch_rl` | `pp-replan` | `deadlock_avoidance` |
|---|---|---|---|
| Walensee, no incident / `strategy-e1-breakdown-weesen` / `interview-e1-breakdown-single-track` (the workshop runs) | 3/3, no lateness | 3/3, no lateness | 3/3, no lateness |
| Walensee, the four other published incidents | 3/3 | 3/3 | 3/3, once 10 steps late |
| WN↔WAL conflict, `e1-station-hold`, `w1-door-fault` | 3/3, no lateness | 3/3, no lateness | 3/3, 19 steps late |
| Connections at Weesen, three incidents | 4/4 | 4/4 | 4/4 |
| Walensee, **E1 delayed ≥ 10 steps** (at step 1, 10 or 18; inline `train_delay`) | **1/3 X** (four of four cases) | 3/3 | 3/3 |
| Walensee, E2 or W1 delayed 8 to 25 steps | 3/3 | 3/3 | 3/3 |
| Walensee, timetable shifted 10 to 20 steps for one train | 1/3 X in three of five cases | 3/3 | 3/3 |
| Corridor (double track, 16 trains), no incident | 16/16 | 16/16 | 11/16 X |
| Corridor with stops, `corridor-shift-incidents` (16 trains) | **16/16**, 32 steps late | **0/16 X** | 15/16 X |

What it means:

- On the published fixtures, `pf_ch_rl` drives exactly like the planner
  (same step counts). It was trained on these fixtures, so this shows that it
  reproduces them, not that it generalises.
- One step outside them, it breaks: a delay of 10 steps or more on E1, or a
  shifted timetable, ends in a deadlock with one train arrived. The planner
  and the simple heuristic both manage.
- On the dense corridor with incidents it is the other way round: the RL
  policy completes the mission and the planner does not.
- So the Walensee workshop runs cannot tell the policies apart, and the
  workshop's "AI" could be either. That is fine for Part 2, which compares
  interaction concepts, not algorithms.

### 6.1 The Plan B scenarios (tutorial, `uc2-1` to `uc2-4`)

Same evaluator, `uc2_rl` (the trained UC2 model) against the same two:

| Scenario | `uc2_rl` | `pp-replan` | `deadlock_avoidance` |
|---|---|---|---|
| `tutorial` (2 trains, 40 steps) | 2/2, 9 late | 2/2, 9 late | **1/2 X**, 26 late |
| `uc2-1` Mühlehorn–Tiefenwinkel | 3/3, 19 | 3/3, 19 | 3/3, 31 |
| `uc2-2` Türstörung | 3/3, 24 | 3/3, 25 | 3/3, 24 |
| `uc2-3` Verschobene Kreuzung an der Einspur | 3/3, 20 | **X, no valid plan** | 3/3, 39 |
| `uc2-4` Blockierte Fahrbahn | 3/3, 30 | **X, no valid plan** | 3/3, 64 |

On its own scenarios the learned model is the best of the three. Together
with §6 that is the RL lesson in two pictures: excellent where it was trained,
brittle one step beside it.

### 6.2 What Plan B already taught us (from its plans)

- **Plan B is a human–RL design.** The trains run on `deadlock_avoidance`;
  the trained model is the adviser in the "KI" column of *Plan / KI /
  Mensch*; the human decides whether to take its course
  ([uc2-rl-proposal-agent.md](uc2-rl-proposal-agent.md)). It is the worked
  example for Part 4.
- **The human changes what the AI sees.** The adviser starts from states the
  human and DLA produced, which it never saw in training. On `uc2-1` asked at
  step 30 its course was 72 steps late against the planner's 19. After a
  human stopped a train, the adviser first ignored that decision
  ([uc2-rl-keep-human-decisions.md](uc2-rl-keep-human-decisions.md)), and
  unusual commands needed their own recovery training
  ([uc2-rl-user-command-recovery.md](uc2-rl-user-command-recovery.md)). This
  is the answer to "what happens when a human interacts" seen from the AI.
- **Generalisation is measured, not assumed.** On 50 unseen timetable
  variants the model completed 48, the planner 50
  ([uc2-rl-performance.md](uc2-rl-performance.md)).
- **Experiment hygiene.** A scenario is a drawn `.pkl` that holds the whole
  simulation, nothing on top at run time; a fixed random order per
  participant; one questionnaire at the end; no scenario names or guide strip
  for participants; a confirmation before "finish", because one mis-click
  broke a run; no shift summary in an experiment; a codebook for all
  questionnaires ([experiment-scenario-import.md](experiment-scenario-import.md),
  [hide-scenario-bar.md](hide-scenario-bar.md),
  [confirm-finish-scenario.md](confirm-finish-scenario.md),
  [remove-shift-summary.md](remove-shift-summary.md),
  [plan-b-small-changes.md](plan-b-small-changes.md)). This is the checklist
  for the design canvas in Part 4.
- **A path to a new scenario without code:** draw it in the Flatland
  Environment Drawing Tool, export with `flatland-scenarios`'
  `scenario_generator`, drop the folder in. Part 5 can show it.

Caveats for workshop use: the Plan B scenario texts are German only (one
language per `scenario.json`), the tutorial text refers to a video, and the
scenarios are `experiment_only`, so they need their own workbench entry.

## 7. Open questions

1. **Director in the workbench?** Recommendation: no. It is not promised,
   adds a third concept to explain, and its directives make the 20-minute
   build harder. It stays on the framework slides.
2. **Which learned policy?** `pf_ch_rl`: it drives the Walensee line
   cleanly on every published incident (§6). It needs torch on the
   installation (`show_in_ui`); still to check whether the workshop Space
   has it.
3. **Scenarios for the RL demo and the workbench.** Candidates, from §6:
   - *Walensee, E1 +12 steps* (a new incident fixture, one `train_delay`):
     the learned AI deadlocks, the planner does not. The RL demo in one
     picture, and a workbench case where the human has to step in.
   - *Corridor with stops and the shift incidents* (16 trains): the learned
     AI completes, the planner fails. The counterpart; dense, about six
     minutes at tempo "Normal".
   - *WN↔WAL conflict with `w1-door-fault`*: planner and RL on time, the
     heuristic 19 steps late. Short (under 75 steps), for the policy lever.
   - *Connections at Weesen*: all policies complete; the interest is the
     trade-off between punctuality and the connection, a Co-Learning case.
     Not measured: whether the connection is kept (`served_calls` does not
     cover it).
   - *Plan B `tutorial` and `uc2-3`* (§6.1): short, already used with
     people, and the learned adviser wins where the planner finds no plan.
     Needs English texts.

   A workbench set that covers the RL lesson: `tutorial` (start),
   `uc2-3` (RL adviser better), Walensee E1 +12 (RL driver breaks).
4. **"Who dispatches"** (synthetic dispatcher, digital shift partner) hidden
   under the profile? Recommendation: yes, it is a research lever beyond the
   workshop.
5. **Menu areas:** keep Layout Designer, widget gallery and scenario gallery;
   hide Contribute, the algorithms gallery and the rest. Needs either a finer
   id than `control.menuAreas` or an `allow.areas` list.
6. **Reuse beyond the workshop.** The same mechanism can give the SBB team or
   the consortium an entry version. Is a second profile wanted now, or later?
