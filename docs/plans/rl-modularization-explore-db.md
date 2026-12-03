# #215's modularization on explore_db's RL runtime

> **Status:** plan of 2026-11-29. Branch `feat/port-215-modularization` off `explore_db` db6c1a85, PR against
> `explore_db`. Follows the decision of 2026-11-26: the merge of `main` into `explore_db` (826bbe2e) kept
> explore_db's RL runtime and left out the refactors of PR
> [#215](https://github.com/flatland-association/flatland-ui-hub/pull/215); this PR brings their intent in, so
> releasing `explore_db` into `main` (#124) no longer drops them.
>
> **Why:** on `explore_db` the four review findings F-2, F-3, F-4 and F-9 of #196
> ([pf-ch-rl-main-integration.md](pf-ch-rl-main-integration.md)) are open again: a second policy registry in
> `pf_ch_control.py`, UC2 grid checks in `overrides.py`, hardcoded preset and policy ids in the frontend, and a
> middleware that parses request bodies. Main's plan for the same work is [rl-modularization.md](rl-modularization.md).

## 1. Scope

Port the **ideas** of five commits of #215, not main's runtime. explore_db's runtime stays:
`backend/app/core/dispatcher_driver.py` (`run_in_worker`, `request_stop`, `broadcast_playback`),
`DispatcherControlMiddleware` (`backend/app/api/dispatcher.py`), **one** lock per session (`session.command_lock`), the
session-opening machinery in `session.store.ts` (`sessionCreationRevision`, `sessionOpening`) and `Tour.policy`.
No `PFChControlMiddleware`, no second lock. No logged or stored id changes.

| # | #215 commit | Intent | On explore_db |
|---|---|---|---|
| 1 | f6cc59db | Learned drivers are described on `PolicySpec.bundle`; the catalog serves `specialist`. | Same: `PolicySpec.bundle` + `specialist`, `registry.is_specialist_policy`; `pf_ch_control` re-exports it, `_SPECIALIST_BUNDLES` goes; `_policy_factory_for` asks the spec. |
| 2 | 2968e566 | `ProposalAgent.forecast_horizon`; no UC2 grid checks in the yardstick. | Same, in `overrides._evaluate_proposals_unchecked`. The two other bounded horizons in `overrides.py` (what-if and ranking forecasts, not proposal agents) stay. |
| 3 | d27f0096 | The endpoints that may switch the actor decide it; no body-parsing middleware. | `actor_transaction(session, requested)` in `pf_ch_control.py` on **`session.command_lock`**. `DispatcherControlMiddleware`'s human branch stops parsing bodies and leaves `/play`, `/step`, `/policy` and `/proposals/apply` to their endpoints. Synthetic-dispatcher sessions keep the middleware's lock (the endpoint then takes none). Leftovers of main's runtime that the merge carried in go: `PFChControlMiddleware` (not mounted), `command_lock()` / `_pf_ch_command_lock` (a second lock, used by `GET /proposals` and `/proposals/apply`), `run_inference` / `_pf_ch_busy` / duplicates of `dispatcher_driver`'s helpers, the duplicated switch block in `websockets.play`. |
| 4 | 6684b149 | Frontend asks the catalog (`isSpecialistPolicy`) and the presets (`ui.hidden`, `headerToolbar`) instead of hardcoded ids; a pinned policy wins over Director's switch. | Same idea, on explore_db's store: the tour's pin is `Tour.policy` (`opts.policy`), the study condition's `opts.pinnedPolicy`; both pin. A tour with `policy` waits for the catalog before opening (deep link). Study legs do not wait (their pin is never a specialist check). |
| 5 | 2b61dc18 | An accepted course never becomes the yardstick. | Same, in `plan_policy.install_trainrun_plan`. |

## 2. Design

### New files

| File | Adds |
|---|---|
| `backend/tests/test_policy_specialists.py` | Specs name their bundles; `is_specialist_policy` reads the registry; forecasts follow a specialist's branch factory; `/policies` serves `specialist` (from #215). |
| `backend/tests/test_proposal_forecast_seams.py` | `forecast_horizon` of PP and UC2; an accepted course is never the yardstick, with and without a shipped plan (from #215, incl. 2b61dc18). |
| `docs/plans/rl-modularization-explore-db.md` | This plan. |

### Modified files

| File | Change |
|---|---|
| `backend/app/policies/registry.py` | `PolicySpec.bundle` (+ `specialist` property) on `uc2_rl` / `pf_ch_rl`; `is_specialist_policy` lives here; `driving_policy_id` no longer imports it back from core. Drop the duplicated imports. |
| `backend/app/core/pf_ch_control.py` | Keeps `preflight_policy` (asks `spec.bundle`) and re-exports `is_specialist_policy`; adds `actor_transaction` on `session.command_lock`; loses `_SPECIALIST_BUNDLES`, `command_lock`, `run_inference`, its own `broadcast_playback` / `request_stop`, `PFChControlMiddleware`. |
| `backend/app/api/policies.py` | `PolicyInfo.specialist`. |
| `backend/app/api/overrides.py` | `_policy_factory_for` asks `spec.specialist`; `agent.forecast_horizon(env)`; `proposal_arrival_reference` without grid sizes; `GET /proposals` and `/proposals/apply` take `session.command_lock`. |
| `backend/app/core/proposal_agents/base.py`, `uc2_rl.py` | `forecast_horizon` (bounded default; UC2: rest of the episode). |
| `backend/app/policies/plan_policy.py` | `install_trainrun_plan` never stashes an accepted course. |
| `backend/app/api/dispatcher.py` | Human branch of `DispatcherControlMiddleware`: no body parsing (`_requested_human_policy` goes), passes the transaction endpoints through. |
| `backend/app/api/sessions.py`, `backend/app/api/websockets.py` | `/step`, `/policy` (now `async`) and `/play` enter `actor_transaction` once validated; the duplicated block in `play` goes. |
| `backend/tests/test_pf_ch_request_control.py`, `test_proposal_preview_acceptance.py`, `test_uc2_roam_runtime.py` | Follow the single lock and the moved actor-change decision. |
| `frontend/src/app/core/models.ts` | `PolicyInfo.specialist`; `isFixedActorPolicy` goes. |
| `frontend/src/app/core/session.store.ts` | `isSpecialistPolicy`, `_whenPoliciesKnown`, `_pinnedPolicy`; `_fixedActor*` → `_specialist*`. |
| `frontend/src/app/core/layout/layout-presets.ts` | `LayoutPreset.headerToolbar`; RL presets hide `widget.director-directive` and keep the toolbar. |
| `frontend/src/app/app.component.{ts,html}` | `presetHeaderToolbar` replaces `directDriverControls`; directive bar by `panelAvailable` alone; footer survey by the demo's survey setting. |
| `frontend/src/app/features/toolbar/toolbar.component.ts` | `store.isSpecialistPolicy`. |
| `frontend/src/app/features/shift-review/shift-review.component.ts` | Asks for the plan check as for any driver (a 400 leaves it out), as on main. |
| Affected frontend specs (`pf-ch-session`, `uc2-session`, `pinned-policy`, `app.component`, `toolbar`, `shift-review`) | Know the catalog; new cases from #215. |
| `docs/reference/panel-mode-matrix.md` | "Director mode with any driver" (from #215). |
| `docs/plans/pf-ch-rl-main-integration.md` | F-2/F-3/F-4/F-9: fixed on `main` (#215), open on `explore_db` until this PR, fixed here. |

## 3. Differences from main, on purpose

- One lock: `session.command_lock` (explore_db) instead of `_pf_ch_command_lock`. `actor_transaction` takes it only
  for human sessions; a synthetic-dispatcher session's middleware already holds it.
- `actor_transaction` runs for human sessions whose actor involves a specialist; other human sessions pass without a
  lock as before (explore_db's human play loop takes the lock per step itself).
- The tour pin is `Tour.policy`, not `pinnedPolicy`; the catalog wait applies to it only.
- `pf_ch_control.py` keeps its name (F-18 stays a follow-up, as on main).

## 4. Verification

`pytest -q`, `npm run lint:styles`, `npm run i18n:check`, `npx ng build --configuration production`, `npm run e2e`,
plus the affected Angular specs. In the running app: the UC2 RL and PF-CH RL tours open, play and pause; the header
toolbar is there and the directive bar is not.
