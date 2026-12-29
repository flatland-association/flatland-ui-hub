"""
Override API: User can set/clear per-agent action overrides.
"""
import copy
import logging
import math
from types import SimpleNamespace

from fastapi import APIRouter, HTTPException
from flatland.envs.rail_env_action import RailEnvActions
from pydantic import BaseModel

from app.core.session_manager import session_manager
from app.core.dispatcher import require_human
from app.core.scenario_cache import scenario_cache
from app.core import intervention_log, lab_session
from app.core.override_manager import override_manager
from app.core.notification_manager import notification_manager
from app.core.proposal_agents.registry import proposal_agent_for
from app.core.pf_ch_control import command_transaction
from app.core import proposal_preview
from app.core.route_overrides import (
    REROUTE_ACTION,
    LeftDrawnRoute,
    commit_route,
    drop_route,
    route_around_blocks,
    route_through,
)
from app.policies.plan_policy import (
    PlanPolicy,
    accept_trainrun_plan,
    note_course_holds,
    note_course_routes,
    plan_accepted,
    plan_branch_factory,
    planned_arrival_steps,
)
from app.policies.registry import PLAN_POLICY_ID, get_policy_spec, scenario_policy_factories
from app.policies.switch_policy import SwitchAtStepPolicy

router = APIRouter()


class OverrideRequest(BaseModel):
    action: int  # 0=DO_NOTHING, 1=LEFT, 2=FORWARD, 3=RIGHT, 4=STOP, 5=REROUTE
    # Optional context for the MARL lab's intervention log (intervention_log.py):
    # the interaction mode the HMI was in, and who decided (human / system).
    mode: str | None = None
    owner: str | None = None
    via: list[list[int]] | None = None  # REROUTE: the cells the operator drew through
    start: list[int] | None = None  # REROUTE with via: [row, col, heading] the drawing began at
    # "system": the HMI set it (the automatic hold of an affected train), not
    # the operator; the notifications say so
    # (docs/plans/plan-b-log-findings.md §4.4).
    source: str | None = None


def _policy_factory_for(policy_id: str):
    # Specialists are deliberately excluded from the general scenario
    # catalogue, but a forecast must still follow the actual selected Driver.
    spec = get_policy_spec(policy_id)
    if spec is not None and spec.specialist:
        return spec.branch_factory
    factories = scenario_policy_factories()
    return factories.get(policy_id, factories["deadlock_avoidance"])


def _policy_factory_for_session(session):
    """The factory that reproduces what actually drives this session.

    A Director-driven session's what-if branches roll out the committed
    Director plan (model-free replay), and a plan-driven session's branches
    follow its scenario plan — never a proxy policy. Fallback to the scenario
    policies only when no such plan exists, and for ordinary sessions."""
    policy_id = getattr(session, "policy", None) or "deadlock_avoidance"
    if policy_id == "goal_directed":
        from app.policies.goal_directed_policy import director_replay_factory

        factory = director_replay_factory(session.env)
        if factory is not None:
            return factory
    if policy_id == PLAN_POLICY_ID:
        factory = plan_branch_factory(session.env)
        if factory is not None:
            return factory
    return _policy_factory_for(policy_id)


def _baseline_source(session) -> str:
    """What the what-if baseline follows, so the HMI can name it honestly:
    the scenario plan, a committed Director plan, or a dispatching policy."""
    policy_id = getattr(session, "policy", None)
    if policy_id == PLAN_POLICY_ID and plan_branch_factory(session.env) is not None:
        return "plan"
    if policy_id == "goal_directed":
        from app.policies.goal_directed_policy import director_replay_factory

        if director_replay_factory(session.env) is not None:
            return "director"
    return "policy"


def _estimate_branch_kpis(env, policy_factory, overrides: dict, horizon: int) -> tuple[int, int]:
    from app.core.scenario_runner import TrajectoryBranchRunner

    runner = TrajectoryBranchRunner(env, policy_factory)
    res = runner.run_branch(overrides=overrides, max_steps=horizon)
    deadlocks = int(res.kpis.get("deadlocks", res.kpis.get("num_deadlock_cycles", 0)) or 0)
    done = int(res.success_count or 0)
    return deadlocks, done


def _branch_kpis_full(env, policy_factory, overrides: dict, horizon: int) -> dict:
    """Forward-simulate a branch and return the KPIs Co-Learning feedback
    needs: deadlocks, arrived (done), total trains, and total delay."""
    res = _branch_run(env, policy_factory, overrides, horizon)
    return _kpis_from_result(res)


def _branch_run(env, policy_factory, overrides: dict, horizon: int, release_at: dict | None = None,
                routes: dict | None = None):
    """Run a what-if branch and return the full BranchResult (system KPIs
    + per-agent outcomes + snapshots for trajectory extraction)."""
    from app.core.scenario_runner import TrajectoryBranchRunner

    runner = TrajectoryBranchRunner(env, policy_factory)
    return runner.run_branch(overrides=overrides, max_steps=horizon, release_at=release_at, routes=routes)


def _kpis_from_result(res) -> dict:
    return {
        "deadlocks": int(res.kpis.get("deadlocks", res.kpis.get("num_deadlock_cycles", 0)) or 0),
        "done": int(res.success_count or 0),
        "total": int(res.total_agents or 0),
        "delay": int(res.kpis.get("total_delay", 0) or 0),
    }


def _train_outcome(res, handle: int, planned_arrival: int | None = None) -> dict:
    """The overridden train's own fate on this branch: arrived / delay /
    deadlocked, plus when it arrives and how that compares to the plan.
    Falls back to all-zero if the handle is missing."""
    o = res.agent_outcomes.get(int(handle)) or {
        "arrived": False,
        "deadlocked": False,
        "delay": 0,
    }
    arrival = o.get("arrival_step")
    return {
        "arrived": bool(o.get("arrived", False)),
        "delay": int(o.get("delay", 0) or 0),
        "deadlocked": bool(o.get("deadlocked", False)),
        "arrival_step": None if arrival is None else int(arrival),
        "planned_arrival": planned_arrival,
        "delay_vs_plan": (
            None if arrival is None or planned_arrival is None else int(arrival) - int(planned_arrival)
        ),
        "stops_served": int(o.get("stops_served", 0) or 0),
        "stops_total": int(o.get("stops_total", 0) or 0),
    }


def _branch_trajectories(res) -> dict:
    """Per-agent trajectories from a branch's snapshots, in the same shape
    scenarios use ({handle_str: [{step, row, col, ...}]}), so the map overlay
    can draw them with the existing forecast machinery."""
    from app.core.hmi_scenario_adapter import _extract_trajectories

    return _extract_trajectories(res.snapshots)


def _whatif_summary(baseline: dict, branch: dict, train: dict | None = None) -> str:
    """Plain-language consequence of the human's proposed action vs. the
    current course (baseline). Mirrors the framing used in recommendations."""
    parts: list[str] = []

    # The selected train's arrival first: two routes that both arrive inside a
    # wide latest-arrival window differ only here.
    if train:
        before = train["baseline"].get("arrival_step")
        after = train["branch"].get("arrival_step")
        if before is not None and after is not None and before != after:
            diff = after - before
            unit = "step" if abs(diff) == 1 else "steps"
            parts.append(f"arrives {abs(diff)} {unit} {'later' if diff > 0 else 'earlier'}")

    d_delay = branch["delay"] - baseline["delay"]
    if d_delay < 0:
        parts.append(f"saves {abs(d_delay)} steps")
    elif d_delay > 0:
        parts.append(f"+{d_delay} steps delay")

    d_dl = branch["deadlocks"] - baseline["deadlocks"]
    if d_dl < 0:
        parts.append(f"avoids {abs(d_dl)} deadlock(s)")
    elif d_dl > 0:
        parts.append(f"risks {d_dl} deadlock(s)")

    d_done = branch["done"] - baseline["done"]
    if d_done > 0:
        parts.append(f"{d_done} more train(s) arrive")
    elif d_done < 0:
        parts.append(f"{abs(d_done)} fewer train(s) arrive")

    return " · ".join(parts) if parts else "no measurable change vs. current course"


#: Env actions 0–4 plus REROUTE (5), which `OverridePolicy` turns into a route.
_OVERRIDE_VALUES = (0, 1, 2, 3, 4, REROUTE_ACTION)


def _require_route(env, handle: int) -> None:
    if route_around_blocks(env, handle) is None:
        raise HTTPException(409, f"No reroute is available for train {handle} now")


#: More via cells than any drawing on the map produces (one per switch passed,
#: and the last cell); each one costs a shortest-path search over the rail graph.
MAX_VIA_CELLS = 64


def _parse_via(via: str | list | None) -> list[tuple[int, int]]:
    """Via cells from ``"r,c;r,c"`` (query) or ``[[r, c], ...]`` (body); 400 if malformed."""
    if not via:
        return []
    cells = [part.split(",") for part in via.split(";") if part.strip()] if isinstance(via, str) else list(via)
    if len(cells) > MAX_VIA_CELLS:
        raise HTTPException(400, f"via takes at most {MAX_VIA_CELLS} cells")
    try:
        if any(len(cell) != 2 for cell in cells):
            raise ValueError
        return [(int(cell[0]), int(cell[1])) for cell in cells]
    except (TypeError, ValueError):
        raise HTTPException(400, "via must be cells 'row,col;row,col'") from None


def _parse_start(start: str | list | None) -> tuple[int, int, int] | None:
    """The cell and heading a drawing began at, from ``"r,c,h"`` (query) or
    ``[r, c, h]`` (body); None when absent (older clients), 400 if malformed."""
    if start is None or start == "":
        return None
    parts = start.split(",") if isinstance(start, str) else list(start)
    try:
        if len(parts) != 3:
            raise ValueError
        row, col, heading = (int(p) for p in parts)
        if heading not in range(4):
            raise ValueError
        return row, col, heading
    except (TypeError, ValueError):
        raise HTTPException(400, "start must be a cell and heading 'row,col,heading'") from None


def _left_drawn_route(handle: int) -> HTTPException:
    return HTTPException(409, f"Train {handle} has already left the drawn route; draw it again")


def _drawn_route(env, handle: int, via: list, start: tuple | None = None) -> list:
    try:
        route = route_through(env, handle, via, start)
    except LeftDrawnRoute:
        raise _left_drawn_route(handle) from None
    if route is None:
        raise HTTPException(400, f"No route for train {handle} through the drawn cells")
    return route


def _commit_override(env, session_id: str, handle: int, action: int, policy_factory=None, *,
                     via: list | None = None, start: tuple | None = None) -> None:
    """Set `action` as the train's standing override; a reroute fixes its route
    now: through the drawn `via` cells, or around the blocks, timed against the
    session's course when `policy_factory` is given."""
    if action == REROUTE_ACTION:
        if via:
            try:
                committed = commit_route(env, handle, via=via, start=start)
            except LeftDrawnRoute:
                raise _left_drawn_route(handle) from None
        else:
            committed = commit_route(env, handle, policy_factory, override_manager.get_all(session_id))
        if committed is None:
            raise HTTPException(409, f"No reroute is available for train {handle} now")
    else:
        drop_route(env, handle)
    scenario_cache.clear_session(session_id)
    override_manager.set(session_id, handle, action)


@router.post("/{session_id}/agent/{handle}/override")
def set_override(session_id: str, handle: int, req: OverrideRequest):
    session = session_manager.get(session_id)
    if not session:
        raise HTTPException(404, f"Session {session_id} not found")
    require_human(session)

    if handle < 0 or handle >= len(session.env.agents):
        raise HTTPException(404, f"Agent {handle} not found")

    if req.action not in _OVERRIDE_VALUES:
        raise HTTPException(400, f"Invalid action {req.action}")

    # MARL lab: the first human override of a learned-policy session forks the
    # env before it takes effect — "AI alone" starts there (lab_session.py).
    lab_session.note_origin(session, req.owner)
    # Online learning: a session running lab:online-ppo hands its human
    # overrides to the learner (a snapshot file; no-op otherwise).
    try:
        from app.core.online_learning.manager import manager as online_manager
        online_manager.note_override(session, handle, req.action, req.mode, req.owner)
    except Exception:
        # Learning is best-effort; an override must never fail over it.
        logging.getLogger(__name__).warning("online learning: override not recorded", exc_info=True)

    # Keep current overrides for before/after impact estimate.
    before_overrides = dict(override_manager.get_all(session_id))
    via = _parse_via(req.via) if req.action == REROUTE_ACTION else []
    start = _parse_start(req.start) if via else None
    _commit_override(session.env, session_id, handle, req.action, _policy_factory_for_session(session),
                     via=via, start=start)
    intervention_log.note_request(
        session_id, handle, req.action,
        step=int(getattr(session.env, "_elapsed_steps", 0) or 0), mode=req.mode, owner=req.owner,
    )
    if req.source == "system":
        override_manager.set(session_id, handle, req.action, system=True)
    # The new decision is in: it replaces a KI course still waiting for its step.
    # A refused one (bad route, no reroute) leaves that course waiting.
    proposal_preview.clear_pending(session, handle)

    # Estimate impact of the new override from the current env state.
    # If deadlocks increase or done-count drops, emit a warning notification.
    try:
        env = session.env
        elapsed = int(getattr(env, "_elapsed_steps", 0) or 0)
        max_ep = int(getattr(env, "_max_episode_steps", 0) or 0)
        horizon = min(max(50, max_ep - elapsed) if max_ep else 200, 250)
        policy_factory = _policy_factory_for_session(session)

        before_deadlocks, before_done = _estimate_branch_kpis(env, policy_factory, before_overrides, horizon)
        after_overrides = dict(override_manager.get_all(session_id))
        after_deadlocks, after_done = _estimate_branch_kpis(env, policy_factory, after_overrides, horizon)

        if after_deadlocks > before_deadlocks:
            notification_manager.add(
                session_id,
                kind="warning",
                title="Override risk increase",
                message=(
                    f"Train {handle}: deadlocks may increase "
                    f"({before_deadlocks} -> {after_deadlocks})."
                ),
                timestamp=elapsed,
                related_kind="train",
                related_id=str(handle),
                ttl_steps=40,
                code="override.riskIncrease",
                params={"train": int(handle), "before": int(before_deadlocks), "after": int(after_deadlocks)},
            )

        if after_done < before_done:
            notification_manager.add(
                session_id,
                kind="warning",
                title="Override reduces arrivals",
                message=(
                    f"Train {handle}: fewer agents may finish "
                    f"({before_done} -> {after_done})."
                ),
                timestamp=elapsed,
                related_kind="train",
                related_id=str(handle),
                ttl_steps=40,
                code="override.fewerArrivals",
                params={"train": int(handle), "before": int(before_done), "after": int(after_done)},
            )
    except Exception:
        # Best-effort only; override setting must never fail due to alert logic.
        pass

    # The answer echoes the decision as taken, so the call log has it whole.
    return {
        "session_id": session_id,
        "handle": handle,
        "action": req.action,
        "via": [list(cell) for cell in via],
        "start": None if start is None else list(start),
        "step": int(getattr(session.env, "_elapsed_steps", 0) or 0),
    }


class WhatIfRequest(BaseModel):
    """A hypothetical proposal: handle → action int. Not committed."""
    overrides: dict[int, int]


@router.post("/{session_id}/what-if-override")
def what_if_override(session_id: str, req: WhatIfRequest):
    """Read-only Co-Learning feedback: forward-simulate the human's PROPOSED
    action(s) against the current course (committed overrides) and return the
    KPI delta + a plain-language consequence — without committing anything.

    This is the reciprocal half of co-learning: the human proposes, the AI
    gives feedback on the proposal before it is applied."""
    session = session_manager.get(session_id)
    if not session:
        raise HTTPException(404, f"Session {session_id} not found")

    env = session.env
    n = len(env.agents)
    for h, a in req.overrides.items():
        if h < 0 or h >= n:
            raise HTTPException(404, f"Agent {h} not found")
        if a not in _OVERRIDE_VALUES:
            raise HTTPException(400, f"Invalid action {a}")
        if a == REROUTE_ACTION:
            _require_route(env, h)

    elapsed = int(getattr(env, "_elapsed_steps", 0) or 0)
    max_ep = int(getattr(env, "_max_episode_steps", 0) or 0)
    horizon = min(max(50, max_ep - elapsed) if max_ep else 200, 250)
    policy_factory = _policy_factory_for_session(session)

    # Baseline = current course (already-committed overrides). Branch = baseline
    # plus the proposed override(s), which win on conflicting handles.
    baseline_overrides = dict(override_manager.get_all(session_id))
    branch_overrides = dict(baseline_overrides)
    branch_overrides.update({int(h): int(a) for h, a in req.overrides.items()})

    baseline_res = _branch_run(env, policy_factory, baseline_overrides, horizon)
    branch_res = _branch_run(env, policy_factory, branch_overrides, horizon)

    baseline = _kpis_from_result(baseline_res)
    branch = _kpis_from_result(branch_res)

    # Per-train outcome for the operator's selected handle (the first override
    # key — the UI sends exactly one). Primary content; system KPIs above are
    # the secondary "local action → global effect" context.
    affected_handles = [int(h) for h in req.overrides.keys()]
    planned = planned_arrival_steps(env)
    train = None
    if affected_handles:
        h = affected_handles[0]
        train = {
            "handle": h,
            "baseline": _train_outcome(baseline_res, h, planned.get(h)),
            "branch": _train_outcome(branch_res, h, planned.get(h)),
        }

    # Per-agent trajectories for BOTH branches (baseline = AI, branch = human),
    # in scenario shape so the map overlay draws them with the forecast code.
    baseline_traj = _branch_trajectories(baseline_res)
    branch_traj = _branch_trajectories(branch_res)

    return {
        "horizon": horizon,
        "baseline": baseline,
        "branch": branch,
        "delta": {
            "delay": branch["delay"] - baseline["delay"],
            "deadlocks": branch["deadlocks"] - baseline["deadlocks"],
            "done": branch["done"] - baseline["done"],
        },
        "summary": _whatif_summary(baseline, branch, train),
        "train": train,
        "baseline_source": _baseline_source(session),
        "baseline_trajectories": baseline_traj,
        "branch_trajectories": branch_traj,
        "handles": affected_handles,
    }


def _proposal_variant(vid: str, source: str, res, handle: int, planned: dict) -> dict:
    return {
        "id": vid,
        "source": source,
        "train": _train_outcome(res, handle, planned.get(handle)),
        "system": _kpis_from_result(res),
        "trajectories": _branch_trajectories(res),
    }


PROPOSAL_OPTIONS = ("hold", "hold_until_clear", "proceed", "reroute")
_NOT_ARRIVED_PENALTY = 1000
#: A train that arrived without standing at one of its stops skipped a station.
_MISSED_STOP_PENALTY = 100


def _impact_item(env, handle: int) -> dict | None:
    """The impact analysis' entry for `handle`, if the train is affected now."""
    from app.core.recommenders.registry import active_recommender

    for item in active_recommender().recommend(env):
        if int(item.get("handle", -1)) == int(handle):
            return item
    return None


def _course_score(res, planned: dict) -> int:
    """Lower is better: summed arrival delay against the plan (raw arrival step
    without a plan), a heavy penalty per train that does not arrive, and one per
    stop an arrived train skipped."""
    score = 0
    for handle, outcome in res.agent_outcomes.items():
        if outcome.get("arrived"):
            missed = int(outcome.get("stops_total", 0) or 0) - int(outcome.get("stops_served", 0) or 0)
            score += _MISSED_STOP_PENALTY * max(0, missed)
        arrival = outcome.get("arrival_step")
        if arrival is None:
            if not outcome.get("arrived"):
                score += _NOT_ARRIVED_PENALTY
            continue
        reference = planned.get(handle)
        score += max(0, int(arrival) - int(reference)) if reference is not None else int(arrival)
    return score


def _arrivals(res) -> dict:
    return {h: o.get("arrival_step") for h, o in sorted(res.agent_outcomes.items())}


def proposal_arrival_reference(env) -> dict[int, int]:
    """The yardstick of every course: the trains' deadlines, and the arrivals of
    the plan the scenario shipped.

    An accepted AI course is never the yardstick, or it would grade itself. On a
    scenario that shipped no plan (the native UC2 ones), accepting one stashes no
    timetable (`install_trainrun_plan`), so the deadlines stay the only reference.
    """
    deadlines = {}
    for agent in env.agents:
        latest = getattr(agent, "latest_arrival", None)
        if latest is not None and math.isfinite(float(latest)):
            deadlines[int(agent.handle)] = int(latest)
    if plan_accepted(env) and getattr(env, "_baseline_trainrun_plan", None) is None:
        return deadlines
    planned = dict(planned_arrival_steps(env))
    return {**deadlines, **planned}


def _variant_metrics(res, planned: dict, now: int, horizon: int) -> dict:
    """The few numbers the three courses can be compared on.

    - ``lateness``: summed minutes-late against the timetable, arrived trains
      only. Early arrivals do not offset lateness — a train that gains time does
      not repay the one that lost it.
    - ``time_in_network``: summed steps the trains are still running from now on,
      the closest thing this simulation has to resource use (longer occupancy,
      more energy). Trains that never arrive count the full horizon.
    - ``not_arrived``: trains still out at the horizon, which is what makes the
      other two numbers incomparable if it differs between courses.
    - ``stops_missed``: intermediate stops arrived trains passed without standing
      at them — a skipped station.
    """
    lateness = 0
    time_in_network = 0
    not_arrived = 0
    stops_missed = 0
    for handle, outcome in res.agent_outcomes.items():
        if outcome.get("arrived"):
            stops_missed += max(0, int(outcome.get("stops_total", 0) or 0) - int(outcome.get("stops_served", 0) or 0))
        arrival = outcome.get("arrival_step")
        if arrival is None:
            if outcome.get("arrived"):
                continue  # DONE before the fork: no remaining network time
            not_arrived += 1
            time_in_network += int(horizon)
            continue
        reference = planned.get(int(handle))
        if reference is not None:
            lateness += max(0, int(arrival) - int(reference))
        time_in_network += max(0, int(arrival) - int(now))
    return {
        "lateness": int(lateness),
        "time_in_network": int(time_in_network),
        "not_arrived": int(not_arrived),
        "stops_missed": int(stops_missed),
    }


def proposal_rank(res, planned: dict, now: int, horizon: int) -> tuple[int, int, int]:
    """Completion first; early trains cannot cancel another train's lateness."""
    metrics = _variant_metrics(res, planned, now, horizon)
    return metrics["not_arrived"], metrics["lateness"], metrics["time_in_network"]


def _human_course(env, handle: int, committed: dict, elapsed: int, action, option, via: list | None = None,
                  start: tuple | None = None):
    """Overrides, release steps and drawn routes for the operator's choice, and its label."""
    overrides = dict(committed)
    release: dict = {}
    routes: dict = {}
    handle = int(handle)
    if option is not None:
        if option not in PROPOSAL_OPTIONS:
            raise HTTPException(400, f"Invalid option {option!r}; one of {', '.join(PROPOSAL_OPTIONS)}")
        if option == "proceed":
            overrides.pop(handle, None)
        elif option in ("hold", "hold_until_clear"):
            overrides[handle] = 4
            if option == "hold_until_clear":
                item = _impact_item(env, handle)
                clears = int(item["clears_in_steps"]) if item else 0
                release[handle] = elapsed + max(1, clears)
        elif via:  # reroute along the cells the operator drew
            routes[handle] = _drawn_route(env, handle, via, start)
            overrides[handle] = REROUTE_ACTION
        else:  # reroute: a whole route around the blocks (app.core.route_overrides)
            _require_route(env, handle)
            overrides[handle] = REROUTE_ACTION
        return overrides, release, routes, option
    overrides[handle] = int(action)
    return overrides, release, routes, f"action:{int(action)}"


def _kept_overrides(agent, overrides: dict, handle: int) -> dict:
    """The standing overrides an agent's course keeps: every train's but the
    selected one's, for an agent that `respects_overrides`; none otherwise.
    Plan: docs/plans/uc2-rl-keep-human-decisions.md."""
    if not getattr(agent, "respects_overrides", False):
        return {}
    return {int(h): int(a) for h, a in overrides.items() if int(h) != int(handle)}


class ProposalApplyRequest(BaseModel):
    """Which of the three courses the operator takes for real."""
    variant: str            # 'plan' | 'ai' | 'human'
    handle: int
    option: str | None = None      # human: hold | hold_until_clear | proceed | reroute
    priority: list[int] | None = None  # ai: the order this replan was computed for
    candidate_id: str | None = None
    preview_token: str | None = None
    source_step: int | None = None
    via: list[list[int]] | None = None  # human reroute: the cells the operator drew through
    start: list[int] | None = None  # human reroute with via: [row, col, heading] the drawing began at


def apply_proposal(session_id: str, req: ProposalApplyRequest):
    """Commit one of Plan / KI / Mensch to the running session.

    - ``plan``: drop this train's override — it follows the timetable again.
    - ``ai``: re-solve the replan for `priority` and make it the plan the session
      runs on (`install_trainrun_plan`), with the standing overrides cleared,
      because they were answers to the course the replan just replaced. An
      agent that `respects_overrides` (uc2_rl) clears only the selected train's
      own: its whole course becomes the plan, the trains with a decision
      included, and their overrides stay, because the course was simulated with
      them. Accepting another course later replaces the whole plan. The
      timetable stays the yardstick for "delay vs plan".
    - ``human``: the operator's option as an override, exactly what the what-if
      simulated.

    The read-only sibling is `GET /proposals`. Plan: docs/plans/proposal-agents-roadmap.md.
    """
    session = session_manager.get(session_id)
    if not session:
        if req.preview_token is not None:
            raise HTTPException(409, "This proposal preview's session no longer exists; load proposals again")
        raise HTTPException(404, f"Session {session_id} not found")
    require_human(session)

    env = session.env
    handle = int(req.handle)
    if handle < 0 or handle >= len(env.agents):
        if req.preview_token is not None:
            raise HTTPException(409, "This proposal preview belongs to another train")
        raise HTTPException(404, f"Agent {handle} not found")

    if req.preview_token is not None and req.variant != "ai":
        raise HTTPException(409, "A proposal preview token can only accept its AI course")

    step = int(getattr(env, "_elapsed_steps", 0) or 0)
    # Whatever is taken replaces a KI course still waiting for its step, once
    # it is accepted: `_finish_apply` and the pending path drop it after
    # validation, so a refused token or option leaves the waiting course alone.

    if req.variant == "plan":
        override_manager.clear(session_id, handle)
        drop_route(env, handle)
        label = "Plan behalten"

    elif req.variant == "ai":
        agent = proposal_agent_for(session)
        if req.preview_token is not None:
            lead = proposal_preview.lead_course(
                session, req.preview_token, handle=handle, candidate_id=req.candidate_id,
                source_step=req.source_step, priority=req.priority)
            if lead is not None:
                return _accept_lead_course(session, agent, lead)
        kept = _kept_overrides(agent, override_manager.get_all(session_id), handle)
        if kept and req.preview_token is None and req.candidate_id is None:
            # The courses with kept decisions are ranked by `/proposals`; which
            # one the operator took can't be re-derived without its id.
            raise HTTPException(400, "Name the AI course (candidate_id or preview_token): "
                                     "other trains keep standing decisions")
        if req.preview_token is not None:
            trainruns = proposal_preview.exact_course(
                session, req.preview_token, handle=handle, candidate_id=req.candidate_id,
                source_step=req.source_step, priority=req.priority)
        else:
            # Existing clients and PP priority orders retain their resolver.
            trainruns = agent.resolve_for(
                env, req.priority or (), handle, candidate_id=req.candidate_id, overrides=kept)
        if not trainruns:
            raise HTTPException(409, "The planner found no collision-free plan from here")
        _install_ai_course(session, agent, handle, trainruns)
        label = "KI-Plan übernommen"

    elif req.variant == "human":
        if not req.option:
            raise HTTPException(400, "variant 'human' needs an option")
        via = _parse_via(req.via) if req.option == "reroute" else []
        start = _parse_start(req.start) if via else None
        overrides, _release, _routes, choice = _human_course(env, handle, {}, step, None, req.option, via, start)
        action = overrides.get(handle)
        if action is None:
            override_manager.clear(session_id, handle)
            drop_route(env, handle)
        else:
            _commit_override(env, session_id, handle, int(action), _policy_factory_for_session(session),
                             via=via, start=start)
        label = f"Mensch: {choice}"

    else:
        raise HTTPException(400, f"Unknown variant {req.variant!r}")

    _finish_apply(session)

    return {
        "applied": req.variant,
        "label": label,
        "step": step,
        "policy": getattr(session, "policy", None) or "",
    }


def _install_ai_course(session, agent, handle: int, trainruns) -> None:
    """Make an AI course the plan the session runs on (see `apply_proposal`)."""
    env = session.env
    accept_trainrun_plan(env, trainruns)  # also puts every train on plan again
    session.trainrun_plan = trainruns
    session.policy = PLAN_POLICY_ID
    if getattr(agent, "respects_overrides", False):
        # The last decision wins per train: the course answers the selected
        # train's question; the other trains keep the operator's decision,
        # on top of the course that was simulated with it.
        override_manager.clear(session.id, handle)
        drop_route(env, handle)
    else:
        # The overrides answered the old course; leaving them would fight the
        # replan the operator just accepted.
        override_manager.clear_all(session.id)
        env._route_overrides = {}
        env._route_times = {}
    # The routes still committed are the ones the course was simulated with,
    # the holds still committed the trains it has stand.
    note_course_routes(env, getattr(env, "_route_overrides", None))
    note_course_holds(env, {int(h) for h, a in override_manager.get_all(session.id).items()
                            if int(a) == RailEnvActions.STOP_MOVING.value})


def _finish_apply(session) -> None:
    proposal_preview.clear_previews(session)
    from app.api.sessions import _invalidate_scenario_forecasts
    _invalidate_scenario_forecasts(session.id)


def _course_still_works(session, agent, course) -> bool:
    """The live run left the course's forecast (or the step passed): replay the
    course from where the trains are now. `PlanPolicy` follows it by position
    and order, so it usually still works; take it only if it gets at least as
    many trains home, with no more deadlocks, as the preview promised."""
    env = session.env
    kept = _kept_overrides(agent, override_manager.get_all(session.id), course.handle)
    res = _branch_run(env, lambda: PlanPolicy(None, course.trainruns), kept, agent.forecast_horizon(env))
    return (int(res.success_count or 0) >= course.arrived
            and _kpis_from_result(res)["deadlocks"] <= course.deadlocks)


def _accept_lead_course(session, agent, course) -> dict:
    """Accept a KI course computed for a step ahead
    (docs/plans/plan-b-log-findings.md §4.3).

    Before its step, with the run where the forecast put it: pending, installed
    by the step loop when the step is reached (`activate_pending_course`). At
    its step, likewise exact. Otherwise (the run diverged, or the step passed):
    re-checked from the live state, installed now or refused with 409.
    """
    step = int(getattr(session.env, "_elapsed_steps", 0) or 0)
    on_forecast = proposal_preview.matches_forecast(session, course)
    reply = {"applied": "ai", "step": step, "activation_step": course.activation_step}
    if step < course.activation_step and on_forecast:
        proposal_preview.clear_previews(session)
        proposal_preview.set_pending(session, course)
        return {**reply, "label": "KI-Plan vorgemerkt", "pending": True,
                "policy": getattr(session, "policy", None) or ""}
    if not (step == course.activation_step and on_forecast) and not _course_still_works(session, agent, course):
        where = (f"step {step} is past its step {course.activation_step}" if step > course.activation_step
                 else f"at step {step} the run left the forecast")
        raise proposal_preview.stale(f"{where}, and the re-check from the live state failed")
    _install_ai_course(session, agent, course.handle, copy.deepcopy(course.trainruns))
    _finish_apply(session)
    return {**reply, "label": "KI-Plan übernommen", "pending": False,
            "policy": getattr(session, "policy", None) or ""}


def activate_pending_course(session) -> dict | None:
    """Called by the step loop after every step: install a pending KI course
    once its step is reached. Exact when the run is where the forecast put it,
    else re-checked; dropped if the re-check fails. The outcome is kept on the
    session (`course_activation` in the state) so the HMI can say so."""
    course = proposal_preview.pending_course(session)
    if course is None:
        return None
    step = int(getattr(session.env, "_elapsed_steps", 0) or 0)
    if step < course.activation_step:
        return None
    proposal_preview.clear_pending(session)
    outcome = "rejected"
    try:
        agent = proposal_agent_for(session)
        if step == course.activation_step and proposal_preview.matches_forecast(session, course):
            outcome = "installed"
        elif _course_still_works(session, agent, course):
            outcome = "rechecked"
        if outcome != "rejected":
            _install_ai_course(session, agent, course.handle, copy.deepcopy(course.trainruns))
            _finish_apply(session)
    except Exception:  # never break the step loop over a suggestion
        import logging
        logging.getLogger(__name__).exception("Activating the pending KI course failed")
        outcome = "rejected"
    result = {"handle": course.handle, "step": step, "activation_step": course.activation_step, "outcome": outcome}
    session._course_activation = result
    return result


MAX_LEAD_STEPS = 60


def _capture_proposal_source(session, handle, action, option, alternatives, via=None, start=None, lead_steps=0):
    """Capture synchronously on ASGI while the session's command lock protects the live state."""
    if handle < 0 or handle >= len(session.env.agents):
        raise HTTPException(404, f"Agent {handle} not found")
    if action is not None and action not in (0, 1, 2, 3, 4):
        raise HTTPException(400, f"Invalid action {action}")
    if option is not None and option not in PROPOSAL_OPTIONS:
        raise HTTPException(400, f"Invalid option {option!r}")
    drawn_via = _parse_via(via) if option == "reroute" else []
    drawn = (drawn_via, _parse_start(start) if drawn_via else None)

    # A Director factory normally snapshots its live player when invoked. Bind
    # that replay now, before the live Driver advances during worker rollouts.
    replay = None
    if session.policy == "goal_directed":
        replay = _policy_factory_for_session(session)()
    root = copy.deepcopy(session.env)
    snapshot = SimpleNamespace(env=root, policy=session.policy,
                               proposal_agent_id=getattr(session, "proposal_agent_id", None),
                               # The scheduled disturbances as they stand now, for the forecast.
                               disturbance_scheduler=copy.deepcopy(getattr(session, "disturbance_scheduler", None)))
    factory = ((lambda: copy.deepcopy(replay)) if replay is not None
               else _policy_factory_for_session(snapshot))
    return (root, factory, dict(override_manager.get_all(session.id)),
            _baseline_source(session), proposal_preview.source_state(session),
            snapshot, handle, action, option, max(1, min(int(alternatives), 8)), drawn,
            max(0, min(int(lead_steps or 0), MAX_LEAD_STEPS)))


def _roll_forward(env, policy_factory, committed: dict, steps: int, scheduler=None):
    """Step a copy of `env` `steps` steps the way the session drives it now (its
    policy with the standing overrides, holds included) and return the copy with
    the fingerprint of every step from now to then.

    A deep copy rather than the branch runner's fork: it keeps everything the
    adviser reads off the env, and the breakdown generator's state with it, so a
    breakdown under way keeps its down-time and a scheduled one still comes.
    A private copy of the session's disturbance `scheduler` is ticked after each
    step, as `step_env` ticks the live one, so a delay or closure scheduled
    inside the lead is in the forecast too; it notifies nobody.
    """
    from flatland.envs.step_utils.states import TrainState

    from app.core.scenario_runner import TrajectoryBranchRunner

    future = copy.deepcopy(env)
    scheduler = copy.deepcopy(scheduler) if scheduler else None
    expected = [(int(future._elapsed_steps), proposal_preview.fingerprint(future))]
    runner = TrajectoryBranchRunner(future, policy_factory)
    policy, temp_id = runner._make_override_policy(future, committed)
    try:
        policy.start_episode()
        for _ in range(steps):
            if all(getattr(a, "state", None) == TrainState.DONE for a in future.agents):
                break
            handles = future.get_agent_handles()
            policy.start_step()
            actions = policy.act_many(handles, {h: future for h in handles})
            try:
                future.step(actions)
            except Exception as e:
                policy.end_step()
                if "Episode is done" in str(e):
                    break
                raise
            policy.end_step()
            if scheduler is not None:
                scheduler.tick(future, int(future._elapsed_steps))
            expected.append((int(future._elapsed_steps), proposal_preview.fingerprint(future)))
    finally:
        override_manager.clear_all(temp_id)
    return future, tuple(expected)


def _evaluate_proposals(captured):
    from app.core.native_env_cache import clear_native_environment_caches

    try:
        return _evaluate_proposals_unchecked(captured)
    finally:
        clear_native_environment_caches()


def _evaluate_proposals_unchecked(captured):
    """Plan / KI / Mensch for one train, each simulated to the same horizon.

    - ``plan``: what drives the session now (its plan, a Director plan or a
      policy) with the committed overrides — the course if nobody steps in.
    - ``ai``: the best of the active proposal agent's courses
      (`app.core.proposal_agents`, the session's agent — Prioritized Planning over
      priority orders by default, the trained UC2 model where a study condition asks for it), each followed by `PlanPolicy` and ranked by delay against the
      plan; the next best come back as ``ai_alternatives``. Each carries its
      ``priority`` order and ``score``. The agent only proposes — the scoring
      here is the same for plan, AI and human.
    - ``human``: the plan course with the operator's choice — an ``option``
      (hold, hold_until_clear, proceed, reroute) or a raw ``action`` — when given.
      A reroute with ``via`` (``"row,col;row,col"``) follows the cells the
      operator drew, then the shortest way to the target (set-route-on-map).
      With ``start`` (``"row,col,heading"``, where the drawing began) it is the
      drawn line from where the train is now; 409 when the train has left it.

    Read-only, like the what-if. Plan: docs/plans/proposal-agents-roadmap.md (2a/2c).
    """
    env, plan_factory, committed, baseline_source, source, snapshot, handle, action, option, alternatives, drawn, lead_steps = captured

    agent = proposal_agent_for(snapshot)
    elapsed = int(getattr(env, "_elapsed_steps", 0) or 0)
    horizon = agent.forecast_horizon(env)
    planned = proposal_arrival_reference(env)

    plan_res = _branch_run(env, plan_factory, committed, horizon)
    variants = [_proposal_variant("plan", baseline_source, plan_res, handle, planned)]
    variants[0]["score"] = _course_score(plan_res, planned)
    variants[0]["metrics"] = _variant_metrics(plan_res, planned, elapsed, horizon)

    # Each course is scored the way it runs once accepted: the whole course as
    # the plan, with the other trains' standing overrides on top.
    kept = _kept_overrides(agent, committed, handle)
    # With a lead (plan-b-log-findings.md §4.3) the adviser proposes from
    # the forecast state at the step the course can still be taken at, and each
    # course is simulated from now: the current driver until that step, then
    # the course, the overrides the acceptance drops released at that step.
    future, expected = (_roll_forward(env, plan_factory, committed, lead_steps,
                                      getattr(snapshot, "disturbance_scheduler", None))
                        if lead_steps else (env, ()))
    activation = int(getattr(future, "_elapsed_steps", elapsed) or elapsed) if lead_steps else None
    if activation == elapsed:
        activation = None  # nothing to run ahead of (episode over)
    dropped = {int(h): activation for h in committed if int(h) not in kept} if activation else {}
    ranked = []
    for proposal in agent.propose_for(future, handle, kept):
        if activation is None:
            res = _branch_run(env, lambda tr=proposal.trainruns: PlanPolicy(None, tr), kept, horizon)
        else:
            res = _branch_run(
                env, lambda tr=proposal.trainruns: SwitchAtStepPolicy(plan_factory(), PlanPolicy(None, tr), activation),
                committed, horizon, release_at=dropped)
        ranked.append((proposal_rank(res, planned, elapsed, horizon), proposal, res))
    ranked.sort(key=lambda entry: entry[0])

    ai_alternatives = []
    courses = []
    for rank, (_, proposal, res) in enumerate(ranked[:alternatives]):
        variant = _proposal_variant("ai" if rank == 0 else f"ai-{rank + 1}", agent.id, res, handle, planned)
        variant["priority"] = list(proposal.priority)
        variant["candidate_id"] = proposal.candidate_id
        variant["intervention"] = proposal.intervention
        variant["matches_plan"] = _arrivals(res) == _arrivals(plan_res)
        variant["score"] = _course_score(res, planned)
        variant["metrics"] = _variant_metrics(res, planned, elapsed, horizon)
        variant["activation_step"] = activation
        lead = None if activation is None else {
            "activation_step": activation, "expected": expected,
            "committed": tuple(sorted((int(h), int(a)) for h, a in committed.items())),
            "arrived": int(res.success_count or 0),
            "deadlocks": _kpis_from_result(res)["deadlocks"],
        }
        courses.append((variant, proposal, lead))
        if rank == 0:
            variants.append(variant)
        else:
            ai_alternatives.append(variant)

    if action is not None or option is not None:
        overrides, release, routes, choice = _human_course(env, handle, committed, elapsed, action, option, *drawn)
        human_res = _branch_run(env, plan_factory, overrides, horizon, release_at=release, routes=routes)
        variant = _proposal_variant("human", "operator", human_res, handle, planned)
        variant["choice"] = choice
        variant["score"] = _course_score(human_res, planned)
        variant["metrics"] = _variant_metrics(human_res, planned, elapsed, horizon)
        variants.append(variant)

    return {
        "handle": int(handle),
        "step": elapsed,
        "source_step": source.step,
        "horizon": horizon,
        "ai_agent": {"id": agent.id, "label": agent.label},
        # Accepting keeps standing overrides of other trains: only when there are
        # some (an agent that doesn't respect them leaves `kept` empty).
        "ai_keeps_overrides": bool(kept),
        "ai_available": bool(ranked),
        # The step the AI courses take over at, when computed with a lead; until
        # then the trains run as they do now. None: they take over at once.
        "ai_activation_step": activation,
        # The best replan keeps every arrival of the plan: the AI would not change course.
        "ai_matches_plan": bool(ranked) and _arrivals(ranked[0][2]) == _arrivals(plan_res),
        "variants": variants,
        "ai_alternatives": ai_alternatives,
    }, courses


def _publish_proposals(session, captured, evaluated):
    payload, courses = evaluated
    # Evaluated off the lock: a reset meanwhile cleared the cache and started
    # another episode, which these courses don't belong to.
    if not proposal_preview.same_episode(session, captured[4]):
        raise HTTPException(409, "This proposal preview's session was reset; load proposals again")
    for variant, proposal, lead in courses:
        variant["preview_token"] = proposal_preview.remember_course(
            session, captured[4], captured[6], proposal, lead)
    payload["session_id"] = session.id
    return payload


def get_proposals(session_id: str, handle: int, action: int | None = None,
                  option: str | None = None, alternatives: int = 3, via: str | None = None,
                  start: str | None = None, lead_steps: int = 0):
    """Synchronous service entry for callers that already own the live state."""
    session = session_manager.get(session_id)
    if session is None:
        raise HTTPException(404, f"Session {session_id} not found")
    captured = _capture_proposal_source(session, handle, action, option, alternatives, via, start, lead_steps)
    return _publish_proposals(session, captured, _evaluate_proposals(captured))


@router.get("/{session_id}/proposals")
async def get_proposals_endpoint(session_id: str, handle: int, action: int | None = None,
                                 option: str | None = None, alternatives: int = 3,
                                 via: str | None = None, start: str | None = None,
                                 lead_steps: int = 0):
    session = session_manager.get(session_id)
    if session is None:
        raise HTTPException(404, f"Session {session_id} not found")
    async with command_transaction(session):
        if session_manager.get(session_id) is not session:
            raise HTTPException(404, f"Session {session_id} not found")
        captured = _capture_proposal_source(session, handle, action, option, alternatives, via, start, lead_steps)
    evaluated = await proposal_preview.run_preview_work(lambda: _evaluate_proposals(captured))
    if session_manager.get(session_id) is not session:
        raise HTTPException(409, "This proposal preview's session no longer exists")
    return _publish_proposals(session, captured, evaluated)


@router.post("/{session_id}/proposals/apply")
async def apply_proposal_endpoint(session_id: str, req: ProposalApplyRequest):
    session = session_manager.get(session_id)
    if session is None:
        return apply_proposal(session_id, req)
    # Middleware leaves this endpoint's single transaction to us. Validation
    # and installation are synchronous on ASGI, without an intervening await;
    # the session's one command lock serializes them with the play loop's step.
    async with command_transaction(session):
        return apply_proposal(session_id, req)


@router.delete("/{session_id}/agent/{handle}/override")
def clear_override(session_id: str, handle: int):
    session = session_manager.get(session_id)
    if not session:
        raise HTTPException(404, f"Session {session_id} not found")
    require_human(session)

    proposal_preview.clear_pending(session, handle)
    scenario_cache.clear_session(session_id); override_manager.clear(session_id, handle)
    drop_route(session.env, handle)
    return {"session_id": session_id, "handle": handle, "cleared": True}


@router.get("/{session_id}/overrides")
def get_overrides(session_id: str):
    session = session_manager.get(session_id)
    if not session:
        raise HTTPException(404, f"Session {session_id} not found")

    return {
        "session_id": session_id,
        "overrides": override_manager.get_all(session_id),
    }
