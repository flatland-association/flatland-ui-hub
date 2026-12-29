# Plan B at a glance: terms, roles and how they interact

Status: written 8 December 2026, on `main` c11f71d9 (after #247). It describes
round 2 as built. Plan B is the series of user studies on the UC2 Walensee
line in which a dispatcher works with a trained AI.

This page is the entry point. It defines the words, shows how the parts fit
together and walks through one decision from start to finish. The details are
in the plans it links to.

## Summary

- **The trains run themselves.** A built-in **Driver**, the *Deadlock
  Avoidance* policy (DLA), moves every train along its timetable. If nobody
  intervenes, the run is "Kein Eingriff".
- **A scheduled disturbance creates a conflict.** Every scenario is a fixed
  `.pkl` with one scheduled malfunction («Störung»). When a malfunctioning
  train blocks another train's path, the system stops the affected train
  («Vom System angehalten») and waits for the human. The rest of the line
  keeps running.
- **The human decides in «Handlungsoptionen».** There are up to three
  courses: **Kein Eingriff**, **KI** (the trained UC2 RL model, `uc2_rl`)
  and **Mensch** (Halten, Weiterfahren, Fahrweg ändern). Each course is
  simulated ahead, so it can be compared and previewed before it is taken.
- **Two groups in round 2.** In **Co-Learning** the human sees all three
  courses and is asked afterwards why they decided as they did
  («Reflexion»). In **Recommendation**, the control group, there is no
  Mensch course and no reflection: the human takes the KI course or does not
  intervene.
- **After the scenarios comes the «Schichtbilanz».** It shows the delay
  figures per scenario and every decision with its event (and the reflection
  in Co-Learning). Then comes the questionnaire. Everything is recorded.

## Terms

| Term (as in the UI) | Meaning | Code / id |
| --- | --- | --- |
| **Driver** | The policy that moves every train when nobody has intervened. In Plan B it is always Deadlock Avoidance. It is not the AI that gives suggestions. | `policy: 'deadlock_avoidance'` on the condition |
| **KI** («KI-Vorschlag») | The AI adviser. It simulates all trains ahead from the current state and proposes a complete course. It never acts on its own: a course runs only once the human takes it. | proposal agent `uc2_rl` (`backend/app/core/proposal_agents/uc2_rl.py`); fallback `pp_replan` |
| **Mensch** | The human's own option for the selected train: Halten, Weiterfahren or Fahrweg ändern. Co-Learning only. | `ProposalOption` `hold` / `proceed` / `reroute` |
| **Kein Eingriff** | The course with no intervention: the Driver goes on as it is. It used to be called "Plan". Its button is «Nicht eingreifen». | `proposals.plan`, `proposals.keepPlan` |
| **Kurs / Verlauf** | One simulated future for all trains (positions per step, arrivals, delay). Each of the three boxes shows one. | `ProposalVariant` |
| **Übernehmen** | Taking a course. KI: its course becomes the plan for every train. Mensch: an override is put on the selected train. | `/proposals/apply`, overrides |
| **Override** («Eingriff») | A human decision on one train: stop, a turn at a switch, or a drawn route. The last decision counts, per train. | `backend/app/api/overrides.py` |
| **Störung** | A scheduled malfunction: one train stands still for a fixed number of steps. | `config.json` `malfunctions.scheduled` |
| **Konflikt** («Störungskonflikt») | A train whose path is blocked by a malfunctioning train before the malfunction ends. It is drawn as a dotted grey area in the ZWL and on the map. | `/hmi/contentions`, `impact` |
| **Entscheidungsmoment** | The moment a conflict needs the human. In Plan B it is a hold (`hold`): only the affected trains wait. Nothing is decided automatically. | `decisionMoment: 'hold'` |
| **Schritt / Minute** | One simulation step. Round 2 shows a step as one minute. Only the wording changes. | `timeUnit: 'minutes'` |
| **Szenario** (leg) | One drawn situation: track, trains, timetable and one malfunction. | `ExperimentLeg`, `backend/app/fixtures/plan-b/<id>/` |
| **Experiment** (condition) | One participant's run: a layout, a mode, the scenarios in a fixed order, then the Schichtbilanz and the questionnaire. | `StudyCondition` in `study-conditions.ts` |
| **Tutorial** | A small practice scenario (two trains, stations A and B). In round 2 it is its own experiment for each group. | `plan-b-r2-tutorial-*` |
| **Preset / layout** | Which panels the working screen shows, where they sit and what they hide. | `preset-plan-b-colearning`, `preset-plan-b-recommendation` |
| **Briefing** | The text and flags around an experiment: intro cards, reflection on or off, decision moment, Schichtbilanz. | `plan-b-r2-colearning`, `plan-b-r2-recommendation` in `tour-briefings.ts` |
| **Reflexion** | Questions asked after a decision («Warum diese Entscheidung?»), answered in the decision log while the run goes on. Co-Learning only. | `reasonDialog: true` |
| **Schichtbilanz** | The summary after the last scenario. | `debriefSections: ['shift-summary']` |

## Who does what

```mermaid
flowchart LR
  subgraph Sim["Simulation (backend, Flatland)"]
    ENV["RailEnv<br/>from scenario.pkl"]
    DRV["Driver<br/>Deadlock Avoidance"]
    OVR["Overrides<br/>(human decisions)"]
    PLAN["Accepted KI plan<br/>(PlanPolicy)"]
  end
  KI["KI adviser<br/>uc2_rl (trained RL model)"]
  TMS["Detection<br/>Störung, Konflikt, Episode"]
  H(["Dispatcher<br/>(participant)"])

  DRV -->|moves trains without a decision| ENV
  OVR -->|wins for its train| ENV
  PLAN -->|moves trains after «KI-Plan übernehmen»| ENV
  ENV --> TMS
  TMS -->|«Ereignisse», «Lage: Risiko & Auswirkung»,<br/>affected train held| H
  KI -->|simulated course on a copy| H
  ENV -.->|copy of the current state| KI
  H -->|«Nicht eingreifen»| DRV
  H -->|«KI-Plan übernehmen»| PLAN
  H -->|Halten / Weiterfahren / Fahrweg ändern| OVR
```

- **Driver.** It runs all the time. Each scenario has its own timetable, and
  DLA drives along it without causing a deadlock. It does not solve a
  conflict well on its own: it waits.
- **KI adviser (`uc2_rl`).** It is a trained reinforcement-learning model,
  one per infrastructure (the UC2 line and the tutorial track,
  [uc2-rl-per-infrastructure.md](../plans/uc2-rl-per-infrastructure.md)).
  It plays the scenario forward on a copy, from the current state and with
  the other trains' standing decisions, and returns the best course and a few
  alternatives («Weitere KI-Verläufe»: take another branch, or wait n
  minutes). All courses are scored the same way (arrivals, delay). The KI
  does not grade itself
  ([uc2-rl-proposal-agent.md](../plans/uc2-rl-proposal-agent.md),
  [uc2-rl-adviser-lookahead.md](../plans/uc2-rl-adviser-lookahead.md),
  [uc2-rl-keep-human-decisions.md](../plans/uc2-rl-keep-human-decisions.md)).
- **Human.** The human picks a course for the held train. The last decision
  counts, per train. Taking a KI course installs the whole course as the plan
  and keeps the other trains' standing decisions. A Mensch option is an
  override on the selected train only.

### What the human can decide

| Choice | Where | Effect | Group |
| --- | --- | --- | --- |
| **Nicht eingreifen** | Box «Kein Eingriff» | Nothing changes. The Driver continues and the held train goes on when its path is free. | both |
| **KI-Plan übernehmen** | Box «KI» (or one of its alternatives) | The KI's course becomes the plan for all trains. If the simulation is playing, it is taken for a step ahead and starts when that step is reached ([plan-b-log-findings.md](../plans/plan-b-log-findings.md)). | both |
| **Halten** | Box «Mensch» | The train stops until the human releases it. | Co-Learning |
| **Weiterfahren** | Box «Mensch» | The train goes on without an intervention. | Co-Learning |
| **Fahrweg ändern** | Box «Mensch», then draw on the Streckenspiegel | The train follows the drawn switches. After the last one it takes the shortest way to its destination ([set-route-on-map.md](../plans/set-route-on-map.md)). | Co-Learning |
| **Vorschau** (switch) | KI and Mensch boxes | Shows the course as a dashed line in the ZWL and on the map before it is taken. This is not a decision, but each click is logged. | KI: both, Mensch: Co-Learning |
| **Reflexion** | «Entscheidungsprotokoll und Reflexion» | Factors, gut feeling, missing information ("Weiss nicht" is possible) and a free text. Optionally «Ja, als Regel». | Co-Learning |
| **Szenario abschliessen** | Footer, with a confirmation | Ends the scenario early. It also ends on its own when all trains arrive or time runs out. | both |

"Halten bis frei" was removed in round 2. Old logs still contain it.

## The working screen in round 2

```mermaid
flowchart LR
  subgraph L["Left 20%"]
    E["Ereignisse<br/>(Störung, Episode beendet)"]
    I["Lage: Risiko & Auswirkung<br/>(who is held, by whom, buffer)"]
  end
  subgraph C["Centre 50%"]
    M["Streckenspiegel<br/>(map, conflicts, Vorschau)"]
    Z["ZWL<br/>(time–distance, delay per train, Vorschau)"]
  end
  subgraph R["Right 30%"]
    P["Handlungsoptionen<br/>Kein Eingriff · KI · Mensch*<br/>+ Vergleich"]
    D["Entscheidungsprotokoll<br/>(und Reflexion*)"]
  end
  L --- C --- R
```

\* Co-Learning only. Recommendation has the same screen without the Mensch
box and without reflection. Both groups have no guide strip, no Fahrplan, no
playback controls, no scenario names and no train buttons on the map.

## A decision, step by step

Example: uc2-1 «Mühlehorn – Tiefenwinkel». Train S17 has a malfunction at
step 25 for 4 steps, and IC3 needs the track S17 is
blocking.

```mermaid
sequenceDiagram
  autonumber
  participant Sim as Simulation + Driver (DLA)
  participant UI as Ereignisse / Lage
  participant H as Dispatcher
  participant HO as Handlungsoptionen
  participant KI as KI adviser (uc2_rl)
  participant Log as Decision log / record

  Sim->>UI: Step 25: «Störung: S17 ist gestört (noch 4 min)»
  Sim->>UI: Conflict: IC3's path is blocked by S17
  Sim->>Sim: IC3 held («Vom System angehalten»), all other trains run on
  UI->>H: «Lage: Risiko & Auswirkung»: IC3 waits, reaches the spot in x min, free in y min
  H->>HO: Selects IC3
  HO->>KI: /proposals (current state + standing decisions)
  KI-->>HO: Courses: Kein Eingriff, KI (+ alternatives), each with arrivals and delay
  opt Co-Learning
    H->>HO: Mensch option, e.g. «Fahrweg ändern» (draws on the map)
    HO-->>H: Mensch course computed
  end
  opt Vorschau
    H->>HO: Switches on Vorschau KI / Mensch
    HO-->>H: Dashed course in ZWL + Streckenspiegel
  end
  H->>HO: Takes a course («KI-Plan übernehmen», «Nicht eingreifen» or own option)
  HO->>Sim: Plan or override installed, hold released
  HO->>Log: Decision recorded (who, what, step, course)
  opt Co-Learning
    Log->>H: «Warum diese Entscheidung?» (open in the log, run goes on)
    H->>Log: Factors, gut feeling, missing info, free text
  end
  Sim->>UI: Trains arrive → «Episode beendet» (or time is up)
  UI->>H: Next scenario card, or the Schichtbilanz after the last one
```

The courses are computed for the step at which they were asked for. While a
preview is on, the box says «Stand Minute n».

## What the Schichtbilanz shows

After the last scenario of an experiment (and after the tutorial):

1. **Table per scenario, with a total row:** trains arrived (n/N), trains
   delayed, **«Minuten Verspätung gesamt»**, trains still disrupted at the
   end, and the number of interventions.
2. **Overview of the decisions per scenario:** for each decision, the minute,
   the event it answered, what was decided (with the button's own wording,
   e.g. «Nicht eingreifen», «KI-Plan übernehmen», «Fahrweg ändern
   übernehmen») and, in Co-Learning only, the **«Reflexion»** column with the
   given reason and answers. Recommendation hides that column.
3. **Button:** «Weiter zum Fragebogen». In a tutorial it is «Abschliessen»,
   since a tutorial has no questionnaire.

The header reads "Nach der Schicht". Round 1 had no Schichtbilanz (#174);
round 2 brought it back with the reflection overview from #201.

**The decision log** («Entscheidungsprotokoll») during the run counts
decisions as **Mensch** (Nicht eingreifen, own option) and **KI** (a KI
course taken). This is a display count only; the stored `accountableOwner`
is unchanged.

## Where the scenarios come from

```mermaid
flowchart LR
  A["Drawing tool<br/>(flatland-scenarios)<br/>grid, stations, lines,<br/>train categories, timetables"] -->|Export All| B["draw.json"]
  C["config.json<br/>scheduled malfunction, seed 42"] --> G
  B --> G["scenario_generator<br/>generate_scenarios_for_ui_hub.py<br/>flatland-rl 4.3.0"]
  G --> P["scenario.pkl<br/>(whole simulation)"]
  G --> J["generator.json<br/>(train names)"]
  S["scenario.json (hand-written)<br/>title, description, seconds_per_step,<br/>locked, optional image/video"] --> F
  P --> F["backend/app/fixtures/plan-b/(id)/"]
  J --> F
  F --> K["UC2 RL bundle<br/>pins each .pkl's SHA-256"]
  F --> X["Experiment leg<br/>(scenarioId)"]
```

- A scenario is a **fixed `.pkl`**: the track, the trains, the timetable and
  the scheduled malfunction. With the same seed, a rebuild gives the same
  file. `locked: true` means the app adds nothing on top: no random
  malfunctions, no disturbances, no change to the episode length.
- Station names come from the drawing (via the `.pkl`), train names from
  `generator.json`.
- The ZWL reads each scenario as one corridor, from the left-most station to
  the right-most one.
- **A changed `.pkl` has to be re-pinned in the UC2 bundle.** Otherwise the KI
  can't give suggestions (`/proposals` fails). How to build and add a
  scenario: [experiment-scenarios.md](experiment-scenarios.md).

| Id | Title | Track | Trains | Störung | Pace | Used in round 2 |
| --- | --- | --- | --- | --- | --- | --- |
| `tutorial` | Tutorial | 6×25, Bahnhof A / B | AB, BA | AB, step 8, 4 steps | 8 s/step | Tutorials |
| `uc2-1` | Mühlehorn – Tiefenwinkel | UC2 Walensee, 8×78 | IC3, ICE, S17 | S17, step 25, 4 | 4 s | yes |
| `uc2-2` | Türstörung | UC2 | S17u, IR35, S17f | S17u, step 16, 20 | 4 s | yes |
| `uc2-3` | Verschobene Kreuzung an der Einspur | UC2 | G4, IC3, IR35 | IR35, step 25, 8 | 3 s | no (round 1 only) |
| `uc2-4` | Blockierte Fahrbahn | UC2 | ICE, IC3, IR35 | ICE, step 20, 20 | 4 s | yes |

The UC2 track runs Ziegelbrücke – Weesen – Mühlehorn – Murg – Unterterzen –
Walenstadt – Flums.

## Experiments and scenarios (the "tours")

```mermaid
flowchart TB
  subgraph Pick["Start screen › Experimente"]
    T1["Tutorial Co-Learning"]
    T2["Tutorial Recommendations"]
    C1["Runde 2 · Co-Learning · p01 … p08"]
    R1["Runde 2 · Recommendation · p01 … p08"]
    OLD["Plan B Runde 1 Beispiel (p01)<br/>p02 … p10 hidden, still replayable"]
  end
  subgraph Run["One experiment (e.g. Co-Learning p03)"]
    direction LR
    S1["Scenario card<br/>uc2-2 (1/3)"] --> W1["Working screen"] --> S2["uc2-1 (2/3)"] --> W2["…"] --> S3["uc2-4 (3/3)"] --> W3["…"]
    W3 --> SB["Schichtbilanz"] --> Q["Fragebogen<br/>plan-b-final"] --> REC["Saved record"]
  end
  C1 --> Run
```

| Experiment | Preset | Mode | Scenarios | After the last |
| --- | --- | --- | --- | --- |
| `plan-b-r2-tutorial-colearning` | `preset-plan-b-colearning` | co-learning | tutorial | Schichtbilanz, «Abschliessen» |
| `plan-b-r2-tutorial-recommendation` | `preset-plan-b-recommendation` | recommendation | tutorial | Schichtbilanz, «Abschliessen» |
| `plan-b-r2-colearning-p01` … `p08` | `preset-plan-b-colearning` | co-learning | uc2-1, uc2-2, uc2-4 in a balanced order | Schichtbilanz with reflection, questionnaire |
| `plan-b-r2-recommendation-p01` … `p08` | `preset-plan-b-recommendation` | recommendation | the same orders | Schichtbilanz without reflection, questionnaire |

All of them use the Driver `deadlock_avoidance`, the KI `uc2_rl` and study
logging switched on. Participant n gets the same order in both groups: the
six orders once, plus p07 = p06 and p08 = p01. There is no opening page; the
first scenario's card opens directly. The orders are in
[plan-b-round2-experiments.md](../plans/plan-b-round2-experiments.md).

**What a run records:** one record per scenario, grouped per run. It holds
every decision, preview click and reflection, the clicks (`data-log` ids),
the server call log, the flatland trajectories (if switched on) and the
questionnaire. How to switch it on and where the files are:
[experiment-logging.md](../experiment-logging.md).

## Changes in Plan B

### Round 1 (November 2026, `plan-b-p01` … `p10`)

One group (Co-Learning), `preset-plan-b`, the tutorial plus four UC2 scenarios
per participant, counted in steps, no Schichtbilanz.

| Change | Plan |
| --- | --- |
| Scenarios from `.pkl` files, as legs of a guided experiment | [experiment-scenario-import.md](../plans/experiment-scenario-import.md), [experiment-workflow.md](../plans/experiment-workflow.md) |
| The KI is the trained UC2 model (`uc2_rl`): alternatives, the exact course taken, the human's decisions kept | [uc2-rl-proposal-agent.md](../plans/uc2-rl-proposal-agent.md), [uc2-rl-adviser-lookahead.md](../plans/uc2-rl-adviser-lookahead.md), [uc2-rl-keep-human-decisions.md](../plans/uc2-rl-keep-human-decisions.md) |
| ZWL as the default view; event titles; decision log | [zwl-default.md](../plans/zwl-default.md), [information-display.md](../plans/information-display.md) |
| No playback controls, no guide strip, no scenario names | [toolbar-under-guide.md](../plans/toolbar-under-guide.md), [hide-scenario-bar.md](../plans/hide-scenario-bar.md) |
| Reflection in the decision log, without pausing; fixed question order | [reflection-inline.md](../plans/reflection-inline.md), [reflection-question-order.md](../plans/reflection-question-order.md) |
| No Schichtbilanz (#174); confirm «Szenario abschliessen» (#180) | [remove-shift-summary.md](../plans/remove-shift-summary.md), [confirm-finish-scenario.md](../plans/confirm-finish-scenario.md) |
| «Fahrweg ändern» drawn on the map; flash-ahead of set routes | [set-route-on-map.md](../plans/set-route-on-map.md), [flash-ahead-set-path.md](../plans/flash-ahead-set-path.md) |
| Ten small screen fixes | [plan-b-small-changes.md](../plans/plan-b-small-changes.md) |
| Logging findings: KI courses taken for a step ahead (no more "stale" 409s), logging bugs (#230) | [plan-b-log-findings.md](../plans/plan-b-log-findings.md) |

### Round 2 (late November – December 2026)

Overview: [plan-b-round2.md](../plans/plan-b-round2.md).

| PR | What changed |
| --- | --- |
| 0 | Scenarios rebuilt with a fixed seed; UC2 bundle re-pinned |
| A, general | Delay "0"/"+n" after every train name; forecast drawn solid like the past; conflicts dotted grey instead of red; "Episode beendet" says whether time ran out; "Weiss nicht" in the reflection; "Halten bis frei" removed; log counts Mensch/KI only; "Plan" → «Kein Eingriff» / «Nicht eingreifen» ([general](../plans/plan-b-round2-general.md)) |
| B, Co-Learning | New layout (events + Lage on the left, map and ZWL stacked, options + log on the right; no Fahrplan, no Lagebild); **minutes** instead of steps; the Mensch options inside the Mensch box ([colearning](../plans/plan-b-round2-colearning.md)) |
| C, Recommendation | Control group: no Mensch box, no train buttons on the map, hold instead of countdown, no reflection; «Vergleich» and «Lage» stay ([recommendation](../plans/plan-b-round2-recommendation.md)) |
| D, experiments | Two tutorial experiments, 8 + 8 participants on uc2-1/2/4; Schichtbilanz back with the reflection overview (#201); experiments without a questionnaire; round 1 hidden ([experiments](../plans/plan-b-round2-experiments.md)) |
| E, preview | «Vorschau» switches: the KI/Mensch course dashed in the ZWL and on the map before taking it ([preview](../plans/plan-b-round2-preview.md)) |
| Feedback | Map above the ZWL with a minimum height; train names in the ZWL before departure; no train buttons on the map in any Plan B layout; «Entscheidungsprotokoll» without "und Reflexion" in Recommendation; no "Lern-Loop" in the Schichtbilanz; tutorial at 8 s/step; the forecast follows a drawn route ([feedback](../plans/plan-b-round2-feedback.md)) |

## Related

- Mode semantics (authoritative): [interaction-modes-brief.md](interaction-modes-brief.md)
- Per-panel behaviour per mode: [panel-mode-matrix.md](panel-mode-matrix.md)
- Names of surfaces and zones: [visual-concept.md](visual-concept.md)
