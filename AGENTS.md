# AGENTS.md — Flatland Dispatcher (Human-AI Teaming Playground)

The single instruction file for every AI coding tool: Codex, GitHub Copilot,
Goose, Kiro, Cursor, Claude Code (via `CLAUDE.md`, which imports this file) and
others. Humans start at [`CONTRIBUTING.md`](CONTRIBUTING.md). Both say the
same thing, so follow either.

More specific rules sit next to the code: [`frontend/AGENTS.md`](frontend/AGENTS.md)
and [`backend/AGENTS.md`](backend/AGENTS.md). The nearest file applies on top
of this one.

## What this repo is

A modular HMI for interactive railway-dispatching experiments, part of
**AI4REALNET** (EU Horizon).

- `frontend/`: Angular (standalone components + signals) with SBB Lyne web components
- `backend/`: FastAPI + Flatland-RL

It is **not** React, `lyne-react` or Tailwind, so ignore advice aimed at those.
Architecture: [`docs/reference/architecture.md`](docs/reference/architecture.md).
Doc index: [`docs/README.md`](docs/README.md).

## Commands

```bash
scripts/setup-dev.sh                          # install backend + frontend deps + Playwright Chromium (idempotent)
cd backend && uvicorn app.main:app --reload --port 8000
cd frontend && npm run start                  # http://localhost:4200, proxies to :8000
./start-demo.sh                               # build + serve everything on :8000
```

Checks. CI runs all four and every PR must pass them:

```bash
cd frontend && npm run lint:styles            # no hardcoded colours
cd frontend && npm run i18n:check             # translation keys used in src/ exist in en.json
cd frontend && npx ng build --configuration production
cd backend && pytest -q                       # unit + integration; slow tiers run nightly (backend/AGENTS.md)
```

End-to-end tests (Playwright, local only, not in CI yet). `npm run e2e` builds
the frontend and starts one backend per worker on :8100 and up; nothing needs to
run beforehand:

```bash
cd frontend && npm run e2e                    # headless; e2e:headed, e2e:ui, e2e:report
```

How to run one test, read a failure and add a test:
[`docs/reference/e2e-testing.md`](docs/reference/e2e-testing.md).

## Current focus — three human-AI interaction modes

The three collaboration modes have to be **behaviourally distinct and
switchable**:

- `recommendation` → WP 3.1. The AI suggests **with** a recommendation, the human decides.
- `co-learning` → WP 3.3. The AI offers **neutral** options. The human decides, reflects and simulates what-ifs.
- `director` → WP 3.4. The AI runs autonomously on high-level directives and the human supervises (**adjustable autonomy**).

**Read [`docs/reference/interaction-modes-brief.md`](docs/reference/interaction-modes-brief.md)
before touching mode behaviour.** It is the authoritative spec. It maps the
consortium-validated interaction flows onto files and signals here
(`SessionStore.interactionMode`, `recommendations-panel`, `agent-inspector`,
`co-learning-reflection`, `setOverride`, `conflict_detector`, …), lists what
exists and what is missing, and has the do-not-touch list. Per-panel mode
behaviour: [`docs/reference/panel-mode-matrix.md`](docs/reference/panel-mode-matrix.md).

## Reuse, don't reinvent

Before building a capability, check the consortium and upstream code in
**[`docs/reference/ecosystem.md`](docs/reference/ecosystem.md)**, and align
naming and semantics with it. In short:

- **AI4REALNET org** is the reference for algorithms and interaction
  concepts:
  - `flatland-blackbox` (CBS/PP solver) for the Director's PP/CBS layer
  - `agent-as-a-service-trace-rl` (A3S/TraceRL) for what-if compare
  - `RL_agent_failure_forecast` for uncertainty
  - T2.3 for explaining action alternatives
  - `hmisurveys` for validated survey items
  - `flatland-blackbox` for the CBS/PP solver
- **flatland-association org** is the reference for the environment,
  scenarios and timetables (`flatland-scenarios` JSON format), the sibling
  HMI `flatland-hmi`, and the WP4 KPIs. The AI4REALNET forks of these are
  stale, so always read the flatland-association originals.
- **Check the installed `flatland-rl` first.** Trajectory forking, targeted
  malfunctions and multi-objective rewards already exist.
- **Building our own algorithm is the exception.** Do it only as an explicit,
  written decision (e.g. in the widget spec's open questions), never by
  omission. Presentation and HMI framing stay ours.
- **If a consortium repo names something differently**, follow the consortium
  and note the divergence in the PR.

## Guardrails

The full list is in brief §6.

- **Keep mode semantics in the `InteractionMode` union.** No parallel flags.
  The few per-briefing adjustments allowed for study conditions are listed,
  with their reason, in brief §6.
- **Leave these alone:** trajectory compression
  (`session.store.ts _recordTrajectory`), the scenario-refresh throttling in
  `scenario-panel`, and the `_recoverPolicyAndRetry*` fallbacks.
- **Policy is global per session.** Per-agent policy doesn't exist yet
  (brief §4.4), so don't assume it.
- **Keep the stack.** Frontend stays Angular standalone + signals + SBB Lyne,
  backend stays FastAPI + Flatland. Gate presentation in the frontend rather
  than reshaping payloads.
- **No hardcoded colours.** Never write raw hex, `rgb()` or `rgba()` in SCSS
  or templates.
  - Use Lyne tokens (`--sbb-color-*`), the app tokens in
    `frontend/src/styles.scss` (`--app-*`, `--color-*`, `--layer-color-*`) or
    `light-dark(a, b)`.
  - A new colour means a new token. Agent colours stay in `AgentColorService`.
  - Only the token layer (`frontend/src/styles.scss`) may hold literal
    colours. The stylelint gate guards every other file.
- **No inline user-facing text.** Every string in the start screen, tours,
  working screen, widgets and shell is a key in
  `frontend/public/i18n/{en,de,fr}.json`.
  - English is the source and the fallback.
  - Logic compares ids, never displayed labels.
  - German uses Swiss spelling and the informal *du*. French drafts need a
    native reviewer.
  - Internal tools and questionnaires stay English.
  - Translation keys used as `data-log` click ids are part of the study
    data. Don't rename, move or delete them: change the wording in
    `public/i18n/*.json` and keep the key. A control whose meaning changes
    gets a new key, and with it a new id. `npm run i18n:check` checks them.
- **Don't rename stored or logged IDs**, even when their wording is outdated
  (e.g. the widget type `zug-weg-diagramm`, #173). That covers widget types,
  UI-config ids, tour, briefing, preset and panel ids, and ActionOrigins.
  They live in saved designs, `ui-config.json` files, deep links and the
  study data. Rename the code symbols and the prose around them instead.
- **Keep `backend/tests/` green** and add tests for new backend gating.

The full frontend rules are in
[`docs/reference/frontend-lyne-conventions.md`](docs/reference/frontend-lyne-conventions.md).

## How to work here

- **`main` is the only working branch, and every change goes through a PR.**
  Everyone, maintainers included, branches off `main` and opens a PR against
  it; nobody commits on `main` directly. Only maintainers merge. A release is a
  tag on `main` (e.g. `plan-b-r2`); studies and workshops run from a tag, not
  from the moving `main`. Commits use `type(scope): summary`, e.g.
  `feat(zwl): …`.
- **Write the spec before the code** for anything larger than a fix, as a plan
  in `docs/plans/`. Issues stay short: a summary, acceptance criteria and a
  link to the plan.
- **A plan must say which files/services/methods/components/constants are new
  and which are modifications to existing ones.** A design section that only
  names symbols in prose reads as uniformly new even when most of it is a
  one-line change to existing code — list new and modified files separately
  (e.g. two short tables: "New files" / "Modified files", each with what it
  adds or what changes), not just the symbols mentioned inline in the prose.
- **Never discard work you didn't create.** Other humans or agents may have
  uncommitted changes in the same checkout. No `git reset --hard`,
  `git checkout .`, `git clean` or `git stash` over the whole tree. Restore
  single paths, and stage only the files you changed.
- **Skills** live in [`.agents/skills/`](.agents/skills/) (open `SKILL.md`
  format). `.claude/skills` and `.kiro/skills` are symlinks to it. Use
  `create-widget` for any new widget or panel, and `e2e-tests` to add E2E
  coverage or fix a failing E2E test. If your tool
  can't load skills, read the `SKILL.md` and follow it by hand.
- **Verify in the running app** for anything visible, not just with the build.
- **Run `npm run e2e` before a PR** and keep it green. Only the tests of open
  [Known bugs](docs/reference/e2e-testing.md#known-bugs) may fail: they fail red
  on purpose until their bug is fixed, and are never marked as expected
  failures. A failure names the setup that broke. Read it as described in
  [`docs/reference/e2e-testing.md`](docs/reference/e2e-testing.md) before you
  change a test.
- **Good practice, not required: show requirements and results in the PR's
  "What and why".** Under the `### Summary`, `### Carried out` and
  `### Remaining` sections, add a `### Requirements` table with one row per
  requirement of the issue: `# | Requirement | Result | Screenshot`. Skip it
  where it doesn't fit, such as a docs-only PR or a small fix, or where the
  overhead isn't worth it.
  - Screenshots are optional. Use them where a picture shows the result
    better than words, and leave the column out otherwise.
  - Keep a requirement that was dropped or changed by decision in the table,
    and give the reason.
  - Take the screenshots in the running app (production build served by the
    backend), on the case that exercises the feature. For example, use an
    experiment with several scenarios, not one.
  - Commit the images next to the plan, as `docs/plans/<plan>/<N>-<slug>.png`,
    where `<N>` is the row.
  - Embed them as `<img src="https://raw.githubusercontent.com/<owner>/<repo>/<commit-sha>/docs/plans/<plan>/<N>-<slug>.png" width="420">`.
    Pin the commit, not the branch, so the links survive the branch being
    deleted after the merge.
  - Facts the images don't show, such as a downloaded file's name or a count
    read from the page, go in a short table below.
  - Examples:
    - [#146](https://github.com/flatland-association/flatland-ui-hub/pull/146)
      has one screenshot pair per requirement (default against Plan B) and a
      table of values read from the running page.
    - [#156](https://github.com/flatland-association/flatland-ui-hub/pull/156)
      has the requirements table in "What and why", with the screenshots
      linked to a commit and a requirement dropped by decision kept in the
      table.

## Consortium deliverables

D3.1 (§7 Director System, §3 A3S/TraceRL audit trail) and D3.2 (WP3 code per
task) are public at https://ai4realnet.eu/deliverables/. Read them before
designing Director or logging work. There is a summary in
[`docs/reference/ecosystem.md`](docs/reference/ecosystem.md#consortium-deliverables--d31-and-d32-are-public-checked-2026-08-19).

## Keeping the instruction files in sync

This file is the single source for agents. The conventions doc is the single
source for frontend rules. `CLAUDE.md` and `.github/copilot-instructions.md`
only point here, so edit the source, not the pointers.
