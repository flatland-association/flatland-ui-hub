# Experiment logging: what is recorded, and how to collect it

For whoever runs a study: the facilitator, or the person who starts the
server. It says what the app records, how to switch each part on, and where
the files end up. The design and the open questions are in
[`plans/experiment-logging-frontend-and-replay.md`](plans/experiment-logging-frontend-and-replay.md)
(issue [#129](https://github.com/flatland-association/flatland-ui-hub/issues/129)).

> [!CAUTION]
> Recordings contain the participant's behaviour and free text (reflection
> notes, open questionnaire answers). Decide consent, retention and who holds
> the files before collecting data from real participants (plan §13, Q7).

## Quick start: a Plan B lab machine

Everything on, in one line, from the repository root:

```bash
UI_CONFIG=frontend/public/ui-configs/plan-b.json UVICORN_LOG_CONFIG=logging.study.json STUDY_TRAJECTORIES_ENABLED=1 STUDY_SINK_ENABLED=1 ./start-demo.sh
```

- `UI_CONFIG`: the Plan B restrictions, and "Study logging" always on in
  the browser ([Switching logging on](#switching-logging-on)).
- `UVICORN_LOG_CONFIG`: the server call log ([Server part](#server-part)).
- `STUDY_TRAJECTORIES_ENABLED`: the flatland-rl trajectories
  ([flatland-rl trajectories](#flatland-rl-trajectories)).
- `STUDY_SINK_ENABLED`: a server copy of every session record, in one
  folder per run under `backend/data/study-records/`
  ([Where the files are](#where-the-files-are)).

Add `8000 "" --rebuild` at the end after pulling new code: `start-demo.sh`
builds the frontend only when none is there yet. Then, on the start
screen: "Experimente", "Geführtes Experiment (mit Umfrage)", "Plan B ·
Teilnehmer:in 01". That condition enforces "Study logging" on its own too.

## Where the files are

### Server: one folder per run, one subfolder per session

With the study sink on (`STUDY_SINK_ENABLED=1`), the server keeps a copy of
every session record. Each session sits in the folder of the run it belongs
to, so all session folders are at the same depth:

```
backend/data/study-records/
  2026-10-29_08-03-12Z_plan-b-p03_run-mh2k9q-x7f3a1/   # guided condition: <run start>_<condition id>_<run id>
    2026-10-29_08-04-00Z_a1b2c3d4/                     # leg 1: <session start>_<session id>
      record.json
    2026-10-29_08-19-00Z_e5f6a7b8/                     # leg 2
      record.json
  2026-10-29_09-10-05Z_tour-colearning-intro_run-mh2m1c-k2p9d4/   # tour: <run start>_tour-<tour id>_<run id>
    2026-10-29_09-10-10Z_f1e2d3c4/
  2026-10-29_09-30-00Z_free_c9d0e1f2/                  # free session: a run of one
    2026-10-29_09-30-00Z_c9d0e1f2/
```

- **Times are UTC**, written `2026-10-29_08-03-12Z` (no `:`, so the names
  also work on Windows). Listings sort by time.
- **Find a participant's runs** by the condition id:
  `ls -d backend/data/study-records/*_plan-b-p03_*`.
- **A free session's reset** starts a new session, so it gets its own
  `free_<sid>` folder. Legs, resets and a leg resumed after a reload of a
  guided condition or tour stay in their run's folder.
- **Older records** (`backend/data/study-records/<sid>.json`, before this
  layout) stay where they are and are still listed and read.
- **Removing old data:** the app never deletes folders. They start with the
  time, so remove them by name, e.g. everything before `2026-10-01`.

## Code version

Every session record names the code it ran on, in `header.appVersion`: the
short git commit read from `/build-info.json`.

- **`./start-demo.sh` stamps the build** when it builds the frontend
  (first start, or `./start-demo.sh 8000 "" --rebuild`): commit, branch and
  build time go into the served `build-info.json`.
- **`-dirty`** (e.g. `45906a8-dirty`) means the checkout had uncommitted
  changes, so the commit alone does not describe the code. `start-demo.sh`
  prints a warning, and the start screen's Experiments door shows a note.
- **`dev`** means the build was never stamped (`npm run start`, or a
  `start-demo.sh` build older than this feature). The start screen shows the
  same note.
- For a study, run a clean, committed checkout and rebuild once:
  `git status` shows nothing, then `./start-demo.sh 8000 "" --rebuild`.

## Switching logging on

The browser records three high-volume streams: **backend calls**, **clicks**
and **train movements**. They are written only while **"Study logging"** is
on. Off is the default.

| Where | How | Wins over |
|---|---|---|
| Session Settings → Basic → "Study logging" | the participant's or facilitator's choice, remembered in this browser | the default (off) |
| the deployment, `frontend/public/ui-config.json` | `"studyLogging": false` (or `true`); the toggle then shows the value, disabled, with "Set for this installation." | the setting |
| a tour or condition definition | `studyLogging: true` (or `false`) on its `Tour` / `StudyCondition` entry; the toggle then shows the value, disabled, with "Set by this experiment." | the deployment and the setting |

```ts
// frontend/src/app/core/demo/study-conditions.ts
{ id: 'plan-b-p03', layoutId: 'preset-plan-b', mode: 'co-learning', label: 'Plan B · participant 03',
  studyLogging: true, legs: [ … ] }
```

A definition with `studyLogging: true` turns the streams on even where the
setting or the deployment is off: they stay in the participant's own
browser. The server parts are switched only at server start.

The deployment value goes in `ui-config.json`, the file that also hides UI
items (`docs/plans/configurable-ui-plan.md`). It is read once at startup.
`control.studyLogging` under `hidden` removes the toggle from Session
Settings altogether; the value still applies.

```jsonc
// Public installation (e.g. the Hugging Face Space): never record, no toggle.
{ "$schema": "/ui-config.schema.json", "studyLogging": false, "hidden": ["control.studyLogging"] }

// Lab machine: always record; the toggle stays visible, locked, as a reminder.
{ "$schema": "/ui-config.schema.json", "studyLogging": true }
```

To use one: `UI_CONFIG=lab.json ./start-demo.sh` (it replaces the shipped,
empty file, no rebuild). In the Docker image the file is
`/app/static/ui-config.json`; mount your own over it.

**"Off" still records** the small parts of the session record, as before:
the header, decisions, context events and questionnaire answers.

## Session export

- **Footer, "Sitzungsdaten exportieren"**: the current backend session,
  with its streams, as one gzipped file, e.g.
  `flatland-anon-plan-b-p03-2-a1b2c3d4.json.gz`. In a guided experiment that
  is the current leg.
- **Start screen, saved runs, "Download data"**: the selected runs'
  sessions, as one gzipped bundle (`records: [...]`), each record with its
  streams (see "Saved runs").
- **Guided experiment**: at its end the run file
  (`flatland-<condition>-<run>.json.gz`) is downloaded automatically, with
  every leg's record and streams. A leg cut off by a reload and resumed on a
  new session is in it too, under `interrupted`.
- **Delete selected** in the saved runs also deletes the streams.

The files are the same JSON as before, gzipped (record version 3). Unpack:

```bash
gunzip -k flatland-anon-plan-b-p03-2-a1b2c3d4.json.gz
```

```python
import gzip, json
record = json.load(gzip.open("flatland-anon-plan-b-p03-2-a1b2c3d4.json.gz", "rt"))
len(record.get("clicks", []))
```

**Where the streams live until export:** in the browser's IndexedDB
(`flatland_study_streams`), written through about every second, so a crash
loses at most the last second. A private window or a full disk stops them:
the footer then shows **"Logging incomplete"**. Export at once, then free
space (delete exported sessions) or leave the private window.

## Workflow transitions

**What is logged:** which screen the participant sees, from the moment a
session exists. Each change is one `view_enter` context event in the
session record; the time spent on a screen is the gap to the next one.
This is a context event, so it is recorded with "Study logging" off too.

```json
{ "seq": 14, "t": 1761725040000, "simStep": 0, "mode": "co-learning",
  "type": "view_enter",
  "payload": { "view": "session", "detail": { "centerTab": "map", "layoutId": "default" }, "from": "mode_intro" } }
```

| `view` | `detail` |
|---|---|
| `start` | – (only as the last screen of a record: the start screen itself is not logged) |
| `resume_prompt` | – |
| `experiment` | `{phase}` of a guided condition outside play (`briefing`, `legSurvey`, `review`, `finalSurvey`, `done`), with `legId`; no `review` for a condition without the Schichtbilanz (`shiftSummary: false`, Plan B since #174): its last leg is paused, not ended, so its record has no `shift_end` context event either |
| `tour_opening` | `{tourId}` |
| `mode_intro` | `{tourId, leg, mode}`, with `legId` in a guided condition |
| `session` | `{centerTab, layoutId}`, plus `centerView` (the centre tab's view type, e.g. `zug-weg-diagramm` for the ZWL or `flatland-map`; the ZWL's type keeps its old name for the study data, #173) in a layout with view tabs (records made before have only `centerTab`, which says `map` for the ZWL too), plus `guideStep` while the tour guide is open, plus `reflection` (`co-learning`, `rationale` or `strategy`) while a reflection waits |
| `survey` | `{legId}` in a guided condition |
| `finish_confirm` | `{legId}` in a guided condition: the dialog "Aktuelles Szenario abschliessen?" over the working screen (#180); the replay draws it from here |
| `shift_review` | `{debrief}` |
| `help` | – |
| `settings` | `{tab}` |
| `demo_complete` | `{tourId}` |
| `hidden` | – (the browser tab was hidden) |
| `page:<name>` | – (layout designer, galleries: outside experiments) |

Overlays (help, settings, a questionnaire) take precedence; when they close,
the screen below is entered again.

**Reflections.** A waiting reflection is not a screen: every place that shows
one is a panel, and the participant works on while it waits. It is
`reflection` in the working screen's detail, and a click meanwhile carries
`view: 'session'`. Records made before this change (#160) logged a screen
`reflection {kind}` instead, and clicks meanwhile carried `view:
'reflection'`. In them, read `reflection` as "a reflection waits": the
working screen is the last `session` entry before it, and a click's `panel`
says where it went. See `docs/plans/reflection-inline.md` D17.

**The order of the reflection prompt's questions.** After a decision, the
reflection prompt (`reflectionPrompt.q.*`; not the Co-Learning reflection,
which has questions of its own) asks, after «Welche Faktoren waren
wichtig?», its guided questions in one order for the whole installation:
`gut`, `missing`, `tradeoff` by default, or the order `ui-config.json` sets,
e.g. `"reflectionPromptQuestionOrder": ["missing", "gut", "tradeoff"]` (questions not listed follow in the default order). The header's
`reflectionPromptQuestionOrder` names the order in effect; it is written for
every session, whether or not the prompt appears. Records made before it
existed have no such field: there the order was drawn per decision, by
`pickQuestions(t, 3)` in
`frontend/src/app/features/reflection-prompt/reflection-prompt.component.ts`
(last at commit fd0c70c, removed since), seeded by the decision's `t`. To
re-derive an older record's order, run that function on each decision's
`t`. See `docs/plans/reflection-question-order.md`.

**Between sessions.** A record keeps receiving these events after its
session ended, until the next session starts. The questionnaire after
leg 1 is therefore in leg 1's record, after its `endedAt`. Each new record
starts with a `view_enter` for the screen already on display (e.g. the
next leg's intro), with `from: null`.

**Run and leg.** Every session of one guided condition or one tour carries
the same `header.experimentRunId`, and `header.legIndex` says which leg it
played (tours have no `legId`). A reset keeps both. `header.shiftSummary`
is `true` or `false` in every session of a guided condition: whether its run
ends with the Schichtbilanz. Tours and other sessions have no such field,
nor do records made before it existed (before #174), which all had the
Schichtbilanz. `header.finishConfirm` is `true` or `false` the same way:
whether a hand-made finish asks first (#180); absent in tours, other
sessions and records made before #180, which never asked. Group the legs of
a run:

```python
import gzip, json, pandas as pd
bundle = json.load(gzip.open("flatland-session-records-2026-10-29T10-00-00-000Z.json.gz", "rt"))
rows = [{"run": r["header"].get("experimentRunId"), "leg": r["header"].get("legIndex"),
         "t": e["t"], "view": e["payload"]["view"]}
        for r in bundle["records"] for e in r["context"] if e["type"] == "view_enter"]
views = pd.DataFrame(rows).sort_values("t")
views["seconds"] = views.groupby("run")["t"].diff(-1).abs() / 1000
views.groupby(["run", "view"])["seconds"].sum()
```

**Tempo.** `header.playSpeedLevel` is the play tempo level (1-5, 2 =
"Normal", one simulated minute every two seconds) at session start; every
change is a `speed_change` context event with `{from, to}`. Records made
before #167 have no header value; their start tempo is only in the `speed`
of the first `/play` call. A guided leg starts at its own level, else at
"Normal".

**Run errors.** When the server's play loop fails, the run stops and is not
resumed; the toolbar says so. A leg that saw such an error carries
`runError: {message, simStep, at}` in its `leg_finished` event and in its
entry of the run record's `legs`; without an error the field is absent. The
call stream has the moment itself, as a `WS` entry with
`body: {event: "error", message}`, and the replay shows the notice from there
on. `finishReason` stays how the leg was ended (`clicked`, `endShift`,
`aborted`).

**Finish confirmation.** A hand-made finish (the finish button) first asks
"Aktuelles Szenario abschliessen?" with "Ja" and "Zurück"; the simulation
pauses meanwhile (#180, `docs/plans/confirm-finish-scenario.md`). Each leg
then carries `finishConfirm: {confirmed, backs}` in its `leg_finished` event
and in its entry of the run record's `legs`: `confirmed` is `true` when the
leg ended with "Ja" (`finishReason: 'clicked'`), `false` when it ended
otherwise; `backs` counts how often the dialog was closed without "Ja"
(Zurück, Escape, the backdrop) in that leg. A condition with
`finishConfirm: false` finishes at once and its legs have no such field, nor
have records made before #180; `header.finishConfirm` tells the two apart. The two buttons are also clicks
(`experimentRun.finishConfirm.yes`, `experimentRun.finishConfirm.back`).

**Events at a decision.** Every decision entry (`decisions` of a session
record) carries `events`: the disturbance messages the TMS showed when the
decision was made, for any train, the decided train's own first, each as
`{code, params, title, message, relatedElement}` (`code` is
`train.malfunction` or `disturbance.event`; `title` and `message` are the
server's English text). Absent when none was open, and in records made
before 2026-11-25. A guided condition's leg also keeps its decisions with
them in its entry of the run record's `legs`: `decisions[]` gains
`reason` (the stated reason), `reflection` (the guided reflection
answers, question id → answer) and `events`. The Schichtbilanz's overview
Szenario | Ereignisse | Entscheidungen | Reflexion is built from these
(#209, `docs/plans/plan-b-control-group.md` §4.5).

**Course taken in the Handlungsoptionen.** A decision made with a course's
button in `proposal-compare` carries `proposal`: `plan` ("Plan behalten",
logged as `proceed`) or `ai` ("KI-Plan übernehmen", logged as `accept`). It
tells "Plan behalten" from the panel's own option "Weiterfahren", which is
also `proceed` with `origin: 'proposals'`. Absent on every other decision
and in records made before 2026-11-27; a leg's `decisions[]` in the run
record keeps it too.

### UI state: panels and viewports

Clicks don't show what was visible: a panel collapsed by default, or a
map zoomed with the mouse wheel. So the panel collapse and the map and
Marey viewports are logged as **state**: one `ui_state` context event per
settled change (fast changes such as wheel zoom or drag-pan settle into
one event after 300 ms of quiet), and a snapshot of every key when a
session starts; a panel that appears later (most do) records its value
when it appears. Like `view_enter`, they are recorded with "Study logging"
off too. Each is small (one key, one value), and there is one per panel
opened or closed and per zoom or pan.

```json
{ "seq": 31, "t": 1761725102000, "simStep": 42, "mode": "co-learning",
  "type": "ui_state", "payload": { "key": "map.viewport", "value": { "zoom": 2.5, "panX": -120, "panY": 40 } } }
```

| `key` | `value` |
|---|---|
| `panel.<panelId>.expanded` | `true` / `false`: a layout panel's accordion (every panel, by its id in the layout) |
| `panel.<type>.collapsed` | `true` / `false`: the inner collapse of `decision-log`, `recommendations`, `recommendations-classic`, `ai-activity`, `scenario`, `kpi-filter` |
| `panel.risk-uncertainty.expanded` | `true` / `false` |
| `panel.left-sidebar.collapsed` | `{MOVING, WAITING, DONE}`: the train groups |
| `panel.view-tabs.tab` | the tab picked in a view-tabs panel (e.g. `zug-weg-diagramm`, the ZWL); `null` is the mode's default |
| `selection` | the selected train's handle, or `null` |
| `map.viewport` | `{zoom, panX, panY}` |
| `marey.viewport` | `{xRange: {start, end}, yRange: {start, end}, axesSwapped}` |

**What was not there at all.** The header's `uiRestrictions` says what
the deployment (`ui-config.json`) and the condition's layout removed when
the session started, so a missing click on a hidden control reads as "not
there", not "not used". For a hidden stored setting it also has the value
in effect, read from the app, so a drift between machines shows. The time
unit (`control.timeUnit`, `steps` or `minutes`) is always there, hidden or
not, since every time on screen depends on it:

```json
"uiRestrictions": { "hidden": ["control.contrast", "control.studyLogging"], "collapsedByDefault": [],
                    "policyAllowlist": null,
                    "values": { "control.contrast": "default", "control.studyLogging": true, "control.timeUnit": "minutes" } }
```

A change during the session (a layout's restrictions applied or cleared)
is a `ui_state` event with the key `uiRestrictions` and the same shape.

A replay sets these back, so it shows the same panels, the same map
section and the same time unit (an older record without one: its layout's
unit, else steps). On a screen of another size the map is cropped slightly
differently, because the visible area follows the screen's proportions
(`header.screen` has the original size). The mouse cursor is not logged.

## Backend calls

### Browser part

**What is logged:** every call the app makes to the backend, as the browser
saw it, in the record's `calls` stream (only while "Study logging" is on).
A GET response identical to the previous one of the same call (polling) is
stored as a reference, `response_same_as`, instead of again; commands
(POST, PUT, DELETE) always keep their own response. WebSocket
connect, close, episode end and errors are entries with `method: "WS"`;
the state messages themselves are in the `states` stream.

```json
{ "seq": 1, "t": 1761725040000, "simStep": 12, "mode": "co-learning",
  "method": "POST", "url": "/session/s1/step", "body": { "n": 3 },
  "status": 200, "ms": 41, "response": { "ok": true } }
```

Translations, `ui-config.json` and the study sink's own uploads are not
logged.

**Correlation headers.** Each call carries `X-Client-Seq` (the entry's
`seq`), `X-Client-Time` and `X-Participant-Id` (the participant id, else the
condition id). The server's call log copies them into `client`, so a
browser entry and a server line can be joined, and the clock offset between
the two machines estimated. The headers are sent with logging off too; they
contain no answers.

**Privacy:** the bodies are decisions, settings and simulation state; the
app sends no questionnaire answers or free text to the backend. The
participant id is in every call's `X-Participant-Id` header.

### Server part

**What is logged:** every HTTP call the backend receives and every
WebSocket event, with request and response bodies, one JSON line each. It
is the safety net next to the browser's log: it also has calls whose
browser side was lost (a closed tab, a crashed browser).

```json
{"ts": 1761725040.12, "seq": 88, "sid": "s1", "method": "POST", "path": "/session/s1/step",
 "route": "/session/{session_id}/step", "query": {}, "body": {"n": 3}, "status": 200, "ms": 38.5,
 "response": {"ok": true}, "client": {"seq": 412, "t": 1761725040000, "participant": "P07"}}
```

A repeated identical GET response of the same call is written as
`"response_same_as": <seq>`; commands always keep their response. WebSocket events are lines with
`"method": "WS"` and `"event"` (`connect`, `disconnect`, `episode_done`,
`error`).

**Switching it on.** It is off unless the server starts with a logging
configuration that enables the logger `flatland.study.calls`; without it the
backend reads no bodies at all. The repository ships one,
`backend/logging.study.json`. It keeps uvicorn's normal console output.

```bash
# start-demo.sh
UVICORN_LOG_CONFIG=logging.study.json ./start-demo.sh

# uvicorn directly (from backend/)
uvicorn app.main:app --port 8000 --log-config logging.study.json

# Docker
docker run -e UVICORN_LOG_CONFIG=logging.study.json -p 8000:8000 flatland-dispatcher
```

The path is relative to `backend/`, the server's working directory.

**Where the files are.**

```
backend/data/study-records/<run folder>/<session folder>/backend-calls.jsonl   # one per session
backend/data/study-logs/sessionless/backend-calls.jsonl                       # calls without a session
```

The session file sits next to the session's `record.json` (see "Where the
files are"). Calls that belong to no session (`/policies`, the scenario
list, `/health`) go to the sessionless file.

**Retention.** Files, rotation and retention are standard Python `logging`
configuration in the same file; the app only adds one thing that
`dictConfig` cannot do: one file per session. That handler is described
under `flatland_session_handler` (a template: `{session_dir}` is replaced by
the session's folder). Change the `sessionless_file` handler, and the
template the same way:

```json
"sessionless_file": {
  "class": "logging.handlers.TimedRotatingFileHandler",
  "filename": "data/study-logs/sessionless/backend-calls.jsonl",
  "when": "midnight", "backupCount": 0, "utc": true, "encoding": "utf-8", "delay": true,
  "formatter": "line"
}
```

- **Keep everything** (shipped): `"backupCount": 0` keeps every rotated day.
- **Keep 30 days:** `"backupCount": 30`.
- **10 files of 100 MB:**
  `"class": "logging.handlers.RotatingFileHandler", "maxBytes": 104857600, "backupCount": 10`
  (drop `when` and `utc`).

Rotation in a session file only matters for a session that runs past
midnight. Old session folders are removed by name, like the records.

**Settings** (environment variables of the backend):

| Variable | Default | Meaning |
|---|---|---|
| `STUDY_CALL_LOG_EXCLUDE` | empty | route templates not to log, comma-separated, e.g. `/session/{session_id}/state` |
| `STUDY_CALL_LOG_OPEN_FILES` | `64` | session files kept open at once; the least recently used is closed first and reopened on its next call |

CORS preflight requests and the study sink's own uploads (`/study/…`) are
never logged.

**Library documentation:**
[Python `logging`](https://docs.python.org/3/library/logging.html),
[the `dictConfig` schema](https://docs.python.org/3/library/logging.config.html#logging-config-dictschema),
[handlers](https://docs.python.org/3/library/logging.handlers.html),
[logging cookbook](https://docs.python.org/3/howto/logging-cookbook.html)
(e.g. compressing rotated files),
[uvicorn logging settings](https://www.uvicorn.org/settings/#logging).

**Privacy:** the lines contain the participant id (`client.participant`) and
everything the browser sent; no questionnaire answers.

## flatland-rl trajectories

**What is logged:** every episode played in a session, as a flatland-rl
**Trajectory** in the flatland-association format: the applied actions, the
train positions, rewards and dones per step, the result at episode end, and
environment snapshots (`.pkl`) to restore any step. Two files of our own add
what the standard format has no column for: the AI's proposal next to the
applied action, and the scripted disturbances.

```
<run folder>/<session folder>/trajectory/
  meta.json                                        # session, run, scenario, seed, policy changes, versions, episodes
  event_logs/
    ActionEvents.discrete_action.tsv               # episode_id, env_time, agent_id, action
    TrainMovementEvents.trains_positions.tsv       # episode_id, env_time, agent_id, position
    TrainMovementEvents.trains_rewards_dones_infos.tsv
    TrainMovementEvents.trains_arrived.tsv         # success rate and normalised reward at episode end
    HmiEvents.action_provenance.tsv                # episode_id, env_time, agent_id, proposed_action, applied_action, source
    HmiEvents.disturbances.tsv                     # episode_id, env_time, agent_id, kind, params
  serialised_state/
    <ep_id>.pkl                                    # the env before the first recorded step
    <ep_id>_step0010.pkl                           # every 10 steps, and after each disturbance
```

`source` is `policy` (the AI's action was applied), `override` (a
dispatcher's decision at the next switch; a "hold" set by the app looks the
same here, the session record's decision log tells them apart), `reroute`
or `manual` (a single step by hand). A reset starts a new episode
(`ep_id`) in the same folder; `meta.json` lists them.

**Switching it on** (backend environment variables; never on the public
Space):

```bash
STUDY_TRAJECTORIES_ENABLED=1 ./start-demo.sh
STUDY_TRAJECTORIES_ENABLED=1 STUDY_SNAPSHOT_INTERVAL=5 uvicorn app.main:app --port 8000
docker run -e STUDY_TRAJECTORIES_ENABLED=1 -p 8000:8000 flatland-dispatcher
```

| Variable | Default | Meaning |
|---|---|---|
| `STUDY_TRAJECTORIES_ENABLED` | `0` | record trajectories |
| `STUDY_SNAPSHOT_INTERVAL` | `10` | a snapshot every N steps; `0` only the start (and after disturbances) |

The tables are written every 50 steps, at episode end, on reset, when
playback is paused (so a leg the participant finishes early is on disk at
once), when the session is deleted and when the server shuts down. Only
after a crash (or `kill -9`) can the rows of the last steps be missing; the
snapshots are not. Sandbox and what-if simulations
are not recorded.

**Loading** with flatland-rl:

```python
import json
from pathlib import Path
from flatland.trajectories.trajectories import Trajectory
from flatland.evaluators.trajectory_evaluator import TrajectoryEvaluator

folder = Path("backend/data/study-records/<run folder>/<session folder>/trajectory")
ep_id = json.load(open(folder / "meta.json"))["episodes"][0]["ep_id"]
trajectory = Trajectory.load_existing(folder, ep_id)
trajectory.actions.head()
env = trajectory.load_env(start_step=25)       # nearest snapshot, stepped forward with the recorded actions
TrajectoryEvaluator(trajectory).evaluate()     # replays the episode and checks it against the recording
```

Library documentation: `flatland/trajectories` in
[flatland-rl](https://github.com/flatland-association/flatland-rl) and its
documentation.

**Privacy:** no personal data; the run folder name carries the condition id.

### Browser part: train movements for replay

**What is logged:** every state the backend pushes over the WebSocket, as
a frame in the record's `states` stream (only while "Study logging" is on).
The first frame of a session carries the map and every train; later frames
only the trains that changed, plus `maxSteps` and `episodeDone` when they
change. This is what the replay plays back; it needs no server files.

```json
{ "seq": 2, "t": 1761725041000, "simStep": 1,
  "agents": [{ "handle": 0, "position": [2, 1], "direction": 1, "state": "MOVING", "delay": 0, "…": "the full train as the app shows it" }] }
```

Switching "Study logging" on in the middle of a session starts again with a
full frame.

## Clicks

**What is logged:** every click from the moment a session exists (not on
the start screen), in the record's `clicks` stream, only while "Study
logging" is on. Each click names what was clicked, in which panel and on
which screen:

```json
{ "seq": 1, "t": 1761725050000, "simStep": 7, "mode": "recommendation",
  "target": "decision.hold", "panel": "decision-log", "view": "session" }
```

- **`target`** is the control's `data-log` id where it has one (a
  translation key, so the same in every language); else its `id` (`#…`);
  else the tag with its position among its siblings, e.g. `sbb-button[1]`.
- **`panel`** is the panel the click was in (`data-panel-type`); `null` in
  the default layout, which has no panels.
- **Map and Marey clicks** also say what they were about and where they
  landed, independent of zoom and window size:

  ```json
  { "target": "app-flatland-map", "panel": "flatland-map", "view": "session",
    "object": { "kind": "agent", "handle": 3 }, "at": { "row": 12, "col": 40 } }
  { "target": "app-marey-chart", "panel": "view-tabs", "view": "session",
    "object": { "kind": "pill", "handle": 1, "action": "4" }, "at": { "step": 31, "pos": 17.5 } }
  ```

  `object` is a train (`agent`), a track cell (`cell`), a station
  (`station`), a decision pill (`pill`) or a proposed course (`option`);
  records made before #167 also carry `{"kind": "step", "n": 10}` from the
  since removed step buttons; `at`
  is the grid cell on the map
  and the sim step and position along the line on the Marey chart.
- **«Vorschau» switches** in «Handlungsoptionen» (`proposals.previewAi`,
  `proposals.previewHuman`) say what the click did, since a switch can be
  turned on and off:

  ```json
  { "target": "proposals.previewAi", "panel": "proposal-compare", "view": "session",
    "object": { "kind": "preview", "handle": 1, "course": "ai", "on": true } }
  ```

  The switches start off for every train and session and go off when a
  course is taken; those resets are not clicks and are not logged.
- **Text fields:** a click into one is logged with `"field": true`; what is
  typed is never logged.
- **The browser window** at session start is in the header,
  `header.screen` (`width`, `height` in CSS pixels, `dpr`).

Hovering, scrolling and keyboard shortcuts are not logged.

### Click ids

The controls that carry a `data-log` id. An id is the translation key of
the control's label, so it is the same in every language; `<…>` is filled
in per click (e.g. `actions.2`, the action's number; the reason chip's
key; a panel header's title key such as `panels.decisionLog`, which
expands or collapses it, or `panels.decisionLogOnly` for the same log in
Plan B round 2's Recommendation group, which has no reflection; a centre
tab's `views.map`). Other clicks are logged with the fallback `target`. The table is the
output of `node frontend/scripts/data-log-ids.mjs`; `npm run i18n:check`
fails when an id is not a translation key. Ids are not renamed between
studies: a control whose meaning changes gets a new one.

<!-- data-log-ids:start -->
| Click id (`target`) | Template |
|---|---|
| `<c.labelKey>` | `features/rationale-capture/rationale-capture.component.html` |
| `<chip.labelKey>` | `features/strategy-reflection/strategy-reflection.component.html` |
| `<collapsed() ? 'log.showEntries' : 'log.hideEntries'>` | `features/decision-log/decision-log-panel.component.html` |
| `<i18n.panelTitleKey(panel)>` | `features/layout/components/panel-shell/panel-shell.component.html` |
| `<t.labelKey>` | `features/view-tabs/view-tabs.component.html` |
| `<viewedSeq() === e.seq ? 'log.hideDecision' : 'log.viewDecision'>` | `features/decision-log/decision-log-panel.component.html` |
| `actions.<opt.action>` | `features/agent-inspector/agent-inspector.component.html` |
| `ca.card.apply` | `features/combined-actions/components/action-card/action-card.component.html` |
| `dispatcher.consent.approve` | `features/dispatcher-activity-overlay/dispatcher-activity-overlay.component.html` |
| `dispatcher.consent.decline` | `features/dispatcher-activity-overlay/dispatcher-activity-overlay.component.html` |
| `experimentRun.finishConfirm.back` | `app.component.html` |
| `experimentRun.finishConfirm.back` | `app.component.html` |
| `experimentRun.finishConfirm.yes` | `app.component.html` |
| `experimentRun.finishConfirm.yes` | `app.component.html` |
| `log.action.<opt.action>` | `features/impact-panel/impact-panel.component.html` |
| `log.reflectionOpen` | `features/decision-log/decision-log-panel.component.html` |
| `log.showOpenReflections` | `features/decision-log/decision-log-panel.component.html` |
| `map.closeTrainOptions` | `features/flatland-map/flatland-map.component.html` |
| `mode.<m.id>` | `app.component.html` |
| `panels.coLearningReflection` | `features/co-learning-reflection/co-learning-reflection.component.html` |
| `proposals.inspectCourse` | `features/proposal-compare/proposal-compare.component.html` |
| `proposals.keepPlan` | `features/proposal-compare/proposal-compare.component.html` |
| `proposals.previewAi` | `features/proposal-compare/proposal-compare.component.html` |
| `proposals.previewHuman` | `features/proposal-compare/proposal-compare.component.html` |
| `proposals.refreshCourses` | `features/proposal-compare/proposal-compare.component.html` |
| `proposals.takeAi` | `features/proposal-compare/proposal-compare.component.html` |
| `proposals.takeHuman` | `features/proposal-compare/proposal-compare.component.html` |
| `rationale.no` | `features/rationale-capture/rationale-capture.component.html` |
| `rationale.no` | `features/reflection-prompt/reflection-prompt.component.html` |
| `rationale.once` | `features/rationale-capture/rationale-capture.component.html` |
| `rationale.once` | `features/strategy-reflection/strategy-reflection.component.html` |
| `rationale.yes` | `features/rationale-capture/rationale-capture.component.html` |
| `rationale.yes` | `features/reflection-prompt/reflection-prompt.component.html` |
| `rec.accept` | `features/recommendations-classic/recommendations-classic.component.html` |
| `rec.accept` | `features/recommendations-panel/recommendations-panel.component.html` |
| `rec.reject` | `features/recommendations-classic/recommendations-classic.component.html` |
| `rec.reject` | `features/recommendations-panel/recommendations-panel.component.html` |
| `risk.accept` | `features/risk-uncertainty/risk-uncertainty-panel.component.html` |
| `risk.override` | `features/risk-uncertainty/risk-uncertainty-panel.component.html` |
| `savedRuns.deleteSelected` | `features/saved-runs/saved-runs-list.component.html` |
| `savedRuns.download` | `features/saved-runs/saved-runs-list.component.html` |
| `savedRuns.import` | `features/saved-runs/saved-runs-list.component.html` |
| `savedRuns.questionnaires` | `features/saved-runs/saved-runs-list.component.html` |
| `savedRuns.replay` | `features/saved-runs/saved-runs-list.component.html` |
| `savedRuns.replayRun` | `features/saved-runs/saved-runs-list.component.html` |
| `savedRuns.selectAll` | `features/saved-runs/saved-runs-list.component.html` |
| `savedRuns.summary` | `features/saved-runs/saved-runs-list.component.html` |
| `strategy.apply` | `features/strategy-options/strategy-options.component.html` |
| `strategy.onMap` | `features/strategy-options/strategy-options.component.html` |
| `strategy.simTitle` | `features/strategy-options/strategy-options.component.html` |
| `strategyReflection.asRule` | `features/strategy-reflection/strategy-reflection.component.html` |
| `strategyReflection.notTrue` | `features/strategy-reflection/strategy-reflection.component.html` |
| `strategyReflection.ownReason` | `features/strategy-reflection/strategy-reflection.component.html` |
| `surveyUi.back` | `features/survey/survey.component.html` |
| `surveyUi.next` | `features/survey/survey.component.html` |
| `surveyUi.submit` | `features/survey/survey.component.html` |
| `toolbar.pause` | `features/toolbar/toolbar.component.html` |
| `toolbar.play` | `features/toolbar/toolbar.component.html` |
| `toolbar.policy` | `features/toolbar/toolbar.component.html` |
| `toolbar.speed` | `features/toolbar/toolbar.component.html` |
| `zwd.toNow` | `features/zwl/zwl.component.html` |
<!-- data-log-ids:end -->

### Pointer movement

**What is logged:** where the pointer moves and rests, while "Study
logging" is on, in stream `pointer`, next to the clicks:

- a sample while the pointer moves, **at most every 200 ms** and only after
  4 px of movement; the last position of a movement is always written;
- nothing while the pointer rests, so the gap to the next sample is how
  long it rested there (dwell);
- `{"t": …, "out": true}` when the pointer leaves the window or the tab is
  hidden;
- mouse and pen only, no touch; nothing on the start screen.

```json
{ "t": 1793481271786, "x": 0.512, "y": 0.347, "panel": "proposal-compare", "px": 0.423, "py": 0.611 }
```

`x`, `y` are shares (0–1) of the window; `panel`, `px`, `py` the panel under
the pointer and the position within it. The window size is in the header
(`screen`), and a resize is a `ui_state` event with key `screen`. No
content and no keystrokes are recorded; movement patterns are behavioural
data, so mention them in the consent text.

**How much data** (raw, from the measured streams; plan §5.2.1):

| Stream | Per minute | 4 scenarios, 30 min | 4 scenarios, 60 min |
|---|---|---|---|
| Backend calls | 0.6 MB, plus 0.9 MB per scenario | 21.6 MB | 39.6 MB |
| Train movements | 78 kB | 2.3 MB | 4.7 MB |
| Clicks | 8 kB | 0.24 MB | 0.5 MB |
| Pointer, moving half the time | 12 kB | 0.36 MB | 0.72 MB |
| Pointer, moving all the time | 24 kB | 0.72 MB | 1.44 MB |
| **Browser total** | | **≈ 25 MB** | **≈ 46 MB** |
| Run file, gzipped | | ≈ 1.3 MB | ≈ 2.4 MB |
| Server folder (all server logging on) | | ≈ 25 MB | ≈ 45 MB |

The pointer adds 1.5–3 % to the browser data; it stays in the browser and
its exports, like the clicks.

## Questionnaires

**What is recorded:** the answers to every in-app questionnaire, in the
session record (`surveys`) and, in a guided condition, in the run file
(`questionnaires`), each with the language it was answered in (`lang`). In
a guided condition each answer set also names the leg it followed
(`afterLegId`, `null` for the final questionnaire). This is recorded with
"Study logging" off too. The post-session questionnaires (`post-session-<mode>`)
are in English; Plan B's final questionnaire (`plan-b-final`) is in German.

**Tables.** The saved-runs list on the start screen exports the answers as
tables (one `.xlsx` per run and one over all selected runs, see "Saved
runs"):

- **long**: one row per answer.

  ```
  condition_id,experiment_run_id,run_started_at,leg_index,leg_id,session_id,mode,survey_id,after,item_id,question,answer,scored_value,subscale,reverse,free_text,lang,submitted_at,participant_id
  plan-b-p03,run-mh2k9q-x7f3a1,2026-10-29T08:03:12.000Z,0,wal-single-track,a1b2c3d4,co-learning,post-session-co-learning,leg,und_2,The system’s predictions were confusing or unpredictable.,2,6,perceived,true,false,de,2026-10-29T08:18:40.000Z,
  ```

  `scored_value` is the answer as scored (reversed items turned round,
  e.g. 2 → 6 on 1..7); `after` is `leg` or `final`; `participant_id` is
  usually empty, since the condition id names the person.
- **wide**: one row per submitted questionnaire, one column per item (free
  text left out) and the scores as `<part>.<score>`, e.g. `nasa-tlx.raw`,
  `trust.trust`, `trust.distrust`, `ueq-s.pragmatic`, `understanding.perceived`.
  Scores are computed when exporting, with the app's own scoring. Plan B's
  questionnaire has item columns (`pb_1` … `pb_38`, `pb_ai_use`, `pb_age`,
  `pb_gender`, `pb_years`) but no scores: none are defined for it. Its
  agreement items can also hold `unknown` ("Weiss nicht", round 2 on);
  `pb_3` is only asked in round 1, so its column is empty from round 2 on.
- **codebook**: every item of every questionnaire the app can show, once:
  `survey_id, survey_part, page, item_id, question, type, min, max, step,
  unit, options, reverse, subscale, instrument, source, retired`.
  - `survey_id` names every questionnaire that asks the item, e.g.
    `post-session-recommendation, post-session-co-learning,
    post-session-director` for a shared building block, `plan-b-final` for
    Plan B's.
  - `options` lists a choice's answers (`nie | seltener als einmal pro
    Monat | …`) or a scale's labels with the value each is stored as
    (`1=stimme überhaupt nicht zu; …; 7=stimme voll und ganz zu`), and a
    matrix's "don't know" answer with its stored id (`…; unknown=Weiss
    nicht`). "Weiss nicht" is a string, so `scored_value` stays empty.
  - `retired` marks an item no longer asked but kept for answers recorded
    before it was dropped (`pb_3`, dropped for round 2).
  - `page` is the page of a paged questionnaire (Plan B's), `unit` and
    `step` belong to number fields.
  - `source` is the item's file and position in AI4REALNET `hmisurveys`,
    e.g. `trust/trust.html #7`, where the item comes from there.

**Privacy:** free-text answers (`free_text = true`, the "Open feedback"
part) can contain anything the participant typed. Remove those rows from the
long table before handing it on:

```python
import pandas as pd
long = pd.read_csv("all-runs_long.csv")
long[~long["free_text"]].to_csv("all-runs_long_no-free-text.csv", index=False)
```

## Saved runs

The start screen lists every run saved in this browser, and any imported
ones, under **"Saved runs: N"** (click to open it):

- **Grouping:** the sessions of one guided condition or tour are one run,
  each a scenario with its start time, duration and mode; a free session is
  a run of its own. Newest first.
- **Select** runs one by one or with **Select all**; a run is selected with
  all its sessions.
- **Download data**: the selected sessions with their streams, as one
  `.json.gz` (see "Session export").
- **Questionnaires (xlsx)**: one `.zip`, named after the export time,
  e.g. `2026-10-31_09-12-00Z_questionnaires.zip`, with
  - one workbook per run, named like the run's server folder,
    e.g. `2026-10-29_08-03-12Z_plan-b-p03_run-mh2k9q-x7f3a1.xlsx`
  - `all-runs.xlsx` over all selected runs
  - `all-runs_long.csv`, the long table for scripts

  Each workbook has the sheets `long`, `wide` and `codebook` (see
  "Questionnaires").
- **Delete selected** removes the selected sessions from this browser after
  a confirmation: records, streams, questionnaire answers and reflections.
  Copies on the server and the learning records stay. On a shared lab
  machine this removes one participant's data after hand-over without
  touching the others'.
- **Import files…** adds export files from other machines to the list:
  session exports, "Download data" files and guided-experiment run files,
  `.json` or `.json.gz`, several at once. They are marked "imported" and
  can be selected, downloaded and exported to xlsx with the local ones, so
  the questionnaires of several lab machines end up in one
  `all-runs.xlsx`. Imports are kept **in memory only**: nothing is written
  to this browser, and a reload clears them. A session already in the list
  is not added twice. Files that are not an export are named under the
  buttons.

**Storage:** everything listed here lives in this browser only. Download
the data before clearing the browser's site data or switching machines.

## Replay

A session recorded with **"Study logging" on** can be played back on the
normal working screen, as it looked to the participant.

1. Start screen → Experiments → **Saved runs** (import files from other
   machines first, if needed).
2. **Replay** next to a session (a leg of a run, or a free session), or
   **Replay run** next to a run of several legs: its scenarios one after
   the other, with the screens between them (the questionnaire after a
   leg, the next intro). Both are greyed out without train movements, i.e.
   when the session was recorded with "Study logging" off; in a run such
   legs are skipped. A guided experiment's run file is enough to replay
   the whole run: import it first.
3. The working screen opens with the recorded session's mode and layout.
   Top right, as on television: **REPLAY** with the recorded date and time
   of the moment shown, and the condition; below it **Play / Pause**, a
   **slider** to jump to any moment, the position in the recording
   (`2:10 / 14:35`), the **speed** (×0.5 to ×10) and **End replay**, which
   returns to the start screen.

   A jump forwards applies everything up to that moment at once; a jump
   back restarts the session and does the same, so the screen is the one
   the participant saw at that moment either way.

While a replay runs:

- **The trains move as recorded**, from the `states` stream; the Marey
  chart builds up as it did live.
- **Panels show what the participant saw:** each panel's request is
  answered from the recorded backend calls (`calls` stream), with the
  latest response at or before the moment shown. A request the
  participant's screen never made gets "not found", so a panel can stay
  empty, e.g. one that was collapsed live or that newer code asks
  differently.
- **Read-only:** no button, tab, map or chart takes clicks; panels still
  scroll. Only the replay controls work.
- **Screens and UI state follow the recording:** mode, layout, centre tab,
  the selected train, collapsed panels, the map and Marey viewport, the
  Co-Learning reflection dialog and the shift review change at the moment
  they changed live.
- **The screens of a guided run are drawn, read-only:** the briefing and
  each scenario's intro ("Szenario starten") in place of the working
  screen, as the participant saw them; a questionnaire while it was open,
  with the answers as submitted (the order in which they were given is not
  recorded); the Schichtbilanz after the shift's end, with each replayed
  scenario's trains at its end and its interventions. Other screens (help,
  Session Settings) are not drawn; the working screen stays visible.
- **The badge** top right shows "REPLAY", the recorded date and time, and
  the replayed experiment; only the time changes while it plays.
- **A veil with "REPLAY" across the screen** marks it as a replay.
- **Clicks appear as splashes**, a red ring that widens and fades where
  the participant clicked: on the clicked train, map cell or point in the
  Marey chart, else on the clicked control. A click whose place is not
  certain is left out, e.g. a questionnaire rating (the same button in
  every row).
- **The pointer appears as a cursor**, a dark arrow that moves where the
  participant's pointer moved and rests where it rested ("Pointer
  movement" above). Inside a panel it is placed within that panel, so it
  fits your window size. Your own cursor is never moved.
- **Nothing leaves the browser:** no request reaches the backend (the
  recording answers it), the WebSocket stays closed, and nothing is
  logged or saved, so a replay never adds to a real record.

## Data size and performance

Measured on 2026-10-31 with `scripts/measure-experiment-logging.mjs`
(plan §10.1): the two-scenario guided experiment
`colearning-experiment-2x`, clicked through in the German UI. (Since
replaced by `plan-b-p01`: the same two legs and questionnaires after each,
the Plan B layout, and "Study logging" enforced, so configuration A needs a
condition without that.) Each leg
plays 60 s at speed level 3 (one step per second), with scripted activity
every 3 s: a click on a train, a decision when one is offered (accept and
override in turn), and one switch of the centre tab. Then the leg is
finished, the questionnaire answered, and at the end the final
questionnaire, the run file and "Download data". Production build of
commit `b9ac5aa`, served by its own backend, which was restarted before
every run; Chromium in the sandbox; three runs per configuration, medians
reported. Per run: about 40 train clicks, 30–35 decisions, 2 tab switches.

| Configuration | Browser streams ("Study logging") | Server call log, trajectories, sink |
|---|---|---|
| **A** baseline | off | off |
| **B** browser | on | off |
| **C** full | on | on |

To repeat it:

```bash
./start-demo.sh                                   # or a backend serving the production build
npm i --prefix /tmp/pptr puppeteer-core
NODE_PATH=/tmp/pptr/node_modules CHROME=/usr/bin/chromium STUDY_LOGGING=1 LABEL=B1 node scripts/measure-experiment-logging.mjs /tmp/measure
# C: start the backend with all server logging, and add SERVER_RECORDS=backend/data/study-records to the line above
UVICORN_LOG_CONFIG=logging.study.json STUDY_TRAJECTORIES_ENABLED=1 STUDY_SINK_ENABLED=1 ./start-demo.sh
```

Each run writes `result.json` and `result.md` into
`<out>/<date>_<commit>_<label>/`, with the downloaded files.

### Baseline (A): what the record already costs

| | Size |
|---|---|
| Session record in `localStorage`, per leg | 6.9 kB |
| Footer export, per leg | 1.3 kB gzipped (5.2 kB raw) |
| Run file (2 legs, questionnaires) | 2.6 kB gzipped (17.8 kB raw) |
| "Download data" (2 legs) | 2.1 kB gzipped (13.9 kB raw) |
| Browser storage used (IndexedDB etc.) | 1.7 kB |

| Performance while playing, per leg (median) | A |
|---|---|
| Frame time p50 / p95 / max | 16.7 / 33.4 / 442 ms |
| Frames over 50 ms | 53 |
| Long tasks (count, total) | 45, 4.1 s |
| JS heap at start → end of a leg | 19.1 → 18.6 MB |
| Export (footer, run file, download): median, max | 15 ms, 67 ms |

### With logging (B, C): data

Per run of two legs (2 × 60 s of play), medians:

| | B | C |
|---|---|---|
| Browser stream `calls` | 318 entries, 2.99 MB | 325 entries, 2.96 MB |
| Browser stream `clicks` | 105 events, 16 kB | 110 events, 17 kB |
| Browser stream `states` | 28 frames, 155 kB | 26 frames, 145 kB |
| Session record in `localStorage`, per leg | 6.6 kB (unchanged) | 7.0 kB (unchanged) |
| Browser storage used (IndexedDB) | 2.2 MB | 2.4 MB |
| Footer export, per leg | 72 kB gzipped (1.48 MB raw) | 73 kB gzipped (1.50 MB raw) |
| Run file | 154 kB gzipped (3.18 MB raw) | 151 kB gzipped (3.14 MB raw) |
| "Download data" | 153 kB gzipped (3.17 MB raw) | 150 kB gzipped (3.14 MB raw) |
| Server folder of the run | – | 3.6 MB: `backend-calls.jsonl` 3.4 MB, trajectory 186 kB (pkl 118 kB, TSVs 64 kB, `meta.json` 4 kB), `record.json` 14 kB |

**Where the size comes from.** The call log is 95 % of it, and three
routes make almost all of that (one B run):

| Route | Share | Calls |
|---|---|---|
| `GET /session/{sid}/hmi/scenarios` | 60 % | 2, one per leg, ≈ 0.9 MB each |
| `GET /session/{sid}/state` | 23 % | 37 |
| `GET /session/{sid}/proposals` | 15 % | 40 |
| everything else | 2 % | 240 |

Deduplication already stores 242 of the 319 calls without their body
(`response_same_as`). Gzip shrinks the rest about 20×. The scenario list is
a fixed cost per leg; `/state` and `/proposals` grow with time and clicks.
`/state` repeats what the `states` stream holds; the server can leave a
route out of its call log with `STUDY_CALL_LOG_EXCLUDE`, the browser has no
such switch yet.

**Extrapolation** (linear, same activity rate): about 0.9 MB per leg plus
0.6 MB per minute of play, raw. A four-leg Plan B run with 10 minutes per
leg is then about **28 MB raw in the browser** (IndexedDB, far below its
quota), **1.4 MB gzipped** as a run file, and about **30 MB on the server**
with configuration C. Ten participants: about 300 MB of server disk and
15 MB of gzipped exports.

### With logging (B, C): performance

| Per leg (median) | A | B | C |
|---|---|---|---|
| Frame time p50 / p95 / max | 16.7 / 33.4 / 442 ms | 16.7 / 41.7 / 650 ms | 16.7 / 33.3 / 267 ms |
| Frames over 50 ms | 53 | 90 | 44 |
| Long tasks (count, total) | 45, 4.1 s | 75, 8.5 s | 42, 3.7 s |
| JS heap at start → end of a leg | 19 → 19 MB | 28 → 29 MB | 25 → 34 MB |

| The logging's own cost (all runs) | B | C |
|---|---|---|
| Stream flushes to IndexedDB: count, median, max | 111, 101 ms, 1.24 s | 115, 65 ms, 0.41 s |
| Export with gzip: median, max | 0.21 s, 1.38 s | 0.23 s, 1.14 s |
| Longest task during an export | 230 ms | 136 ms |
| Longest gap between frames during an export | 1.15 s | 0.97 s |

- **Playing is not measurably slower.** The median frame stays at 16.7 ms
  (60 fps) in all three. B looks worse than A, but C, which logs at least as
  much, matches A; the machine was shared with other work during the runs
  (load average 6 to 9, some B and C runs overlapped with test runs), so
  these differences are noise, not a cost of the logging.
- **The flush durations** are the time until IndexedDB confirms a write, not
  time the page is blocked; the writes run in the background.
- **The export is the one visible cost:** writing the run file with all
  streams can hold the page for up to about a second, once, at the end of a
  run or when "Download data" is clicked. The longest single task, 0.14 to
  0.23 s, is at the 0.2 s limit set for it (plan Q3).
- **Memory:** the streams add about 10 to 15 MB of JS heap.

**Server memory, unrelated to the logging:** the backend grew from 110 MB
to about 1.4 GB during one run in **all three** configurations, logging off
included, and a server that served several runs in a row stopped answering.
Its sessions are not freed when the browser moves on. Restart the backend
between participants until that is fixed.

**Completeness check:** the run file of a C run was replayed (Saved runs →
Import → Replay run): both legs, the trains, the panels from the recorded
calls, the screens between the legs (reflection dialog, questionnaire,
next intro) and the questionnaire at the end. Panel collapse and viewports
are not in these runs, which predate the UI state logging; a recording
made with it was replayed separately and ended with the same collapsed
panel, map zoom and ZWL tab as live.

**Verdict: go.** The data fits easily in the browser and on disk, playing
is not slowed down, and the only visible cost is a pause of up to about a
second when a full export is written.
