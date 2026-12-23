# Simple experiment designer: build a small experiment by clicking

> **Status:** Draft for discussion, 2026-12-20. Nothing built yet. Open questions in §9.
> **Issue:** [#154](https://github.com/flatland-association/flatland-ui-hub/issues/154) (AMLD workshop, 11 March 2027).
> **Belongs to:** [Workshop "Supportive AI & Co-Learning"](workshop-supportive-ai-colearning.md), Part 4.
> **Builds on:** [experiment workflow](experiment-workflow.md) (`StudyCondition`, guided runs) and
> [workshop entry profile](workshop-entry-profile.md) (one installation that shows only what the workshop needs).
> **Replaces, if accepted:** the workbench in the entry profile (§4.4 there), which is this plan's fallback.

## 1. Goal

A group without programming skills builds a small experiment in the browser in
about 20 minutes, and a person from another group can run it right away.

**Today** the choices are spread over four places: "Build your own" (mode,
network, layout), the Layout Designer, the galleries and the session settings
(questionnaire). None of them knows the word "experiment", and nothing
connects two versions that should be compared.

**Success criteria**

1. Someone new to the hub gets from the start screen to a running experiment
   in 10 minutes, without help.
2. The experiment has two versions that differ in exactly one thing.
3. A run ends with the chosen questionnaire, and its record says which
   experiment and which version it belongs to.
4. No installation, no account, no code, no JSON.

## 2. The idea in one picture

```
 Question ─► 1 What differs ─► 2 Mode ─► 3 Scenario ─► 4 Screen ─► 5 Questionnaire ─► Run A / Run B
 (free text)  mode | incident     │          │            │              │                │
              | screen            └──────────┴── the part that differs ──┘          share as link
                                        shows two choices: A and B
```

The group first picks **what differs**. Only that step then asks for a version
A and a version B. Every other step has one choice, shared by both. The form
itself therefore teaches the most important rule of the
[design canvas](../workshop/experiment-design-canvas.md): change one thing.

## 3. What each step offers

| Step | Choices in the workshop | Default |
|---|---|---|
| **Question** | One sentence, free text, plus a name for the experiment | empty |
| **1 What differs** | Interaction mode, incident, or screen | Interaction mode |
| **2 Mode** | Recommendation, Co-Learning | A: Recommendation, B: Co-Learning |
| **3 Scenario** | Walensee line with one of two incidents: a train breaks down in Weesen, or a train stops in the single-track section | Weesen |
| **4 Screen** | The ready-made screen of the mode, with switches to show or hide single widgets | all shown |
| **5 Questionnaire** | Workload (NASA-TLX), trust, understanding, user experience (UEQ-S), open feedback, each with its length in minutes | workload and trust |

A summary stays visible next to the steps: what differs, what stays the same,
how long a run takes. From there the group starts version A or B.

### 3.1 Why the screen step only shows and hides

The Layout Designer has 2,154 lines of component code, with rows, columns,
drag and drop and resizing. Simplifying it is a project of its own. For the
workshop, switches on a ready-made screen are enough: "Does it help to see
how uncertain the AI is?" is answered by hiding one widget.

- Widgets a run cannot do without are always on and shown as locked: the map
  and the widget that offers the decision (`recommendations` or
  `proposal-compare`).
- The widgets that can be switched come from the layout itself. A wider
  palette and moving widgets are a later step (§8).

### 3.2 When the mode differs

Each mode has its own ready-made screen, so a comparison of modes also changes
the screen. This is the same limit as in the workshop's own experiment
([workshop plan §2](workshop-supportive-ai-colearning.md)). The summary says
so in one sentence, because it is worth discussing in Part 4.

## 4. Technical design

### 4.1 A design is data for the runner we already have

A new type `ExperimentDesign` holds the group's choices. A pure function turns
it into two `StudyCondition`s. Briefing, run, questionnaire, saved record and
resume are then the existing guided flow. **No second experiment runner.**

```ts
export interface ExperimentDesign {
  version: 1;
  id: string;                          // generated once, part of the condition ids
  name: string;
  question: string;
  differs: 'mode' | 'incident' | 'screen';
  a: DesignVariant;
  b: DesignVariant;                    // equal to `a` except for what differs
  surveyParts: string[];               // ids from SURVEY_PARTS
}

export interface DesignVariant {
  mode: 'recommendation' | 'co-learning';
  incidentId: 'ws-weesen' | 'ws-single-track';   // an existing ExperimentLeg
  hiddenWidgets: string[];                        // widget types, e.g. 'risk-uncertainty'
}
```

| `StudyCondition` field | Filled from |
|---|---|
| `id` | `custom-<design id>-a` or `-b` |
| `layoutId` | the mode: `preset-recommendation-trust` or `preset-colearning-interview` |
| `legs` | the existing legs `WS_WEESEN` or `WS_SINGLE_TRACK` |
| `policy` | `'plan'`, as in the workshop's own runs |
| `surveyParts` | the chosen parts |
| `briefingIds` | two new neutral briefings (§4.4) |
| `ui` (new) | `{ hidden: ['widget.<type>', …] }` |
| `shiftSummary` | `false` for both, so the versions do not differ in length by design |

### 4.2 Finding a condition that is not in the code

Today six places look a condition up in the constant `STUDY_CONDITIONS`
(start screen, deep link, resume, replay and replay badge). A small service
`ConditionRegistry` answers for both: the built-in conditions and the designs
stored in this browser. The six lookups go through it.

### 4.3 Hiding widgets

`UiConfigService` already knows `widget.<type>` ids and writes what was hidden
into the session record. Two things are missing:

1. **A condition cannot bring its own restrictions.** Only a layout can.
   `StudyCondition` gets an optional `ui`, merged with the layout's own.
2. **Gap found while planning:** designed layouts ignore hidden widgets. The
   template renders every panel of the layout without asking
   `UiConfigService`; only the default layout asks. `runtimeColumns()` has to
   leave hidden panels out, and a column that becomes empty gives its width to
   the others. The entry profile's widget list needs the same fix.

### 4.4 Briefings

The existing workshop briefings have a guide strip whose hints name single
widgets. With a widget hidden, a hint would point at nothing. Two new
briefings, one per mode, therefore keep the intro card and leave the guide
strip out. The text names the line, the goal (keep delays small) and that a
disruption will occur, but not the question or what differs, so the test
person is not influenced.

### 4.5 Saving and sharing

- **Saving:** automatically in the browser (`localStorage`), like saved
  layouts. The start page of the designer lists the group's designs.
- **Piloting:** the test person sits down at the group's laptop. This is what
  the [participant guide](../workshop/participant-guide.md) describes, and it
  needs no sharing.
- **Sharing:** "Copy link" puts the design, compressed, into the address:
  `#/try/<design>/<a|b>`. A design holds only ids and two short texts, so the
  link stays short. Nothing is stored on the server. The text is limited in
  length, and a note asks people not to enter names.
- **Opening a link:** the design is checked first (version, known ids, text
  length). Unknown content is refused with a short message. The link never
  starts a run by itself.

### 4.6 Records

- The session header gets an optional `experimentDesign`, a copy of the
  design. A record then explains itself, also on another computer, and replay
  works without the design being stored there.
- The existing header fields stay as they are; the condition id carries the
  version (`-a`, `-b`).
- `scripts/workshop_results.py` reads only `ws-*` records, so the groups'
  pilots never mix with the results of Part 2.

## 5. Where it lives

- Page: `#/experiment-designer`, next to the other full-page views.
- Entry: a button "Design your own experiment" in the Workshop door. The menu
  entry follows `control.menuAreas`.
- Language: English first, with keys in `en`, `de` and `fr`, as everywhere.
- Components: SBB Lyne, colours from tokens, the existing widget titles.

## 6. Files

### New files

| File | What it adds |
|---|---|
| `frontend/src/app/core/demo/experiment-design.ts` | `ExperimentDesign`, its validation, and `toStudyConditions()` |
| `frontend/src/app/core/demo/experiment-design.spec.ts` | One thing differs; invalid input refused; every design gives two valid conditions |
| `frontend/src/app/core/demo/experiment-design-link.ts` (+ spec) | Design to link and back, with the browser's own `CompressionStream` |
| `frontend/src/app/core/demo/condition-registry.service.ts` (+ spec) | Built-in conditions plus stored designs, lookup by id |
| `frontend/src/app/features/experiment-designer/` | The page: steps, summary, list of designs |
| `frontend/e2e/experiment-designer.spec.ts` | Build a design, hide a widget, run A and B, open a shared link, refuse a broken one |

### Modified files

| File | What changes |
|---|---|
| `frontend/src/app/core/demo/study-conditions.ts` | `StudyCondition.ui` (optional) |
| `frontend/src/app/core/demo/tour-briefings.ts` | Two neutral briefings without a guide strip |
| `frontend/src/app/app.component.ts`, `.html` | Route, entry in the Workshop door, lookups through the registry, `ui` applied at start, hidden panels left out of designed layouts |
| `frontend/src/app/core/replay/replay.service.ts`, `features/replay/replay-badge.component.ts` | Lookup through the registry, else the design in the record |
| `frontend/src/app/core/interaction-log/session-record.ts`, `interaction-log.service.ts` | Optional `experimentDesign` in the run context and header |
| `frontend/public/i18n/{en,de,fr}.json` | Texts of the page, names of the two incidents, the briefings |
| `docs/workshop/participant-guide.md`, `facilitator-guide.md` | Part 4 uses the designer |
| `docs/experiment-logging.md` | The new header field |

**Not touched:** the backend, the `ws-*` and Plan B conditions, the Layout
Designer, stored or logged ids, and the do-not-touch list of brief §6.

## 7. Steps

Each step is a PR of its own against `explore_db` and useful without the next.

| # | Step | Done when | Proposed date |
|---|---|---|---|
| 1 | Foundation: hidden widgets work in designed layouts, `StudyCondition.ui`, registry | A hidden widget is gone in a designed layout; Plan B and the `ws-*` runs behave as before | 5 February |
| 2 | Designer page: five steps, saving, run A and B | Success criteria 1 to 3 | 19 February |
| 3 | Sharing by link, design in the record, replay | A link opens on a second computer; its record replays | 26 February |
| 4 | Dry run with two people new to the hub, then only fixes | Both finish without help | 4 March |

The dates leave a week before the workshop, and steps 1 and 2 overlap with the
D3.3 deadline on 10 February. **Go or no-go on 19 February:** if step 2 is not
usable by then, the workshop uses the fallback: the reduced "Build your own"
from the entry profile and the paper canvas. Step 1 is needed for both, so it
is never wasted.

## 8. Not in this version

- Moving and resizing widgets, or adding any widget from the catalogue
- Director mode, other networks, own incidents
- Choosing the algorithm (see question 4)
- More than two versions, random assignment, participant lists
- Own questionnaire items
- Short codes or a shared library on a server

## 9. Open questions

1. **Which scenario?** Recommendation: the Walensee line with the two
   incidents from Part 2, since participants already know it. The drawback:
   pilots are not their first contact with the situation.
2. **May groups see the result of their pilot?** Recommendation for this
   version: only the answers and the delay of the run just finished, no
   statistics. One pilot proves nothing, and the workshop says so.
3. **Are pilots recorded on the server?** This depends on the consent decision
   in the [workshop plan §8](workshop-supportive-ai-colearning.md).
   Recommendation: in the browser only.
4. **Should the algorithm be something that can differ?** The entry profile
   suggests it. On the Walensee incidents the trained policy and the planner
   gave the same result, so a group would compare two identical runs.
   Recommendation: leave it out until a scenario shows a difference.
5. **Who builds it?** The FHNW student project
   ([#153](https://github.com/flatland-association/flatland-ui-hub/issues/153))
   ends in late February, too late for the workshop. Its ideas could feed the
   next version, for example moving widgets.
6. **Name.** "Experiment designer" fits the workshop text. Does it clash with
   the Layout Designer for participants?

## 10. Risks

| Risk | What to do |
|---|---|
| Hidden widgets now also disappear in existing layouts whose settings list them | List every `widget.*` id the presets hide today, and compare those screens before and after step 1 |
| A combination leaves the test person unable to decide | Locked widgets (§3.1); a test starts every mode with everything switchable hidden |
| Groups spend their time on the tool, not on the question | Question first, defaults everywhere, the paper canvas before the screen |
| 20 groups start runs at the same moment | Part of the load test already planned in the facilitator guide |
