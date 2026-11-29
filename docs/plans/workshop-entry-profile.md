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

## 6. Open questions

1. **Director in the workbench?** Recommendation: no. It is not promised,
   adds a third concept to explain, and its directives make the 20-minute
   build harder. It stays on the framework slides.
2. **Which learned policy?** `pf_ch_rl` is trained for the PF-CH demo
   fixtures and may suit the Walensee line; `learned_ppo` is the general
   Flatland 2026 agent. Both need torch on the installation (`show_in_ui`).
   To check: does either run the Walensee scenario sensibly, and does the
   workshop Space have torch?
3. **A second, small scenario** for the workbench, so a group can contrast a
   network where the learned policy does well with one where it does not?
4. **"Who dispatches"** (synthetic dispatcher, digital shift partner) hidden
   under the profile? Recommendation: yes, it is a research lever beyond the
   workshop.
5. **Menu areas:** keep Layout Designer, widget gallery and scenario gallery;
   hide Contribute, the algorithms gallery and the rest. Needs either a finer
   id than `control.menuAreas` or an `allow.areas` list.
6. **Reuse beyond the workshop.** The same mechanism can give the SBB team or
   the consortium an entry version. Is a second profile wanted now, or later?
