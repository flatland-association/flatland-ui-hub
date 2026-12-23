"""The Director planner as a session policy.

Plans every train once per env with the weighted model-guided search
(`director_plan`), then drives the plan with `SchedulePlayer`. The three
weights — punctuality, connections, stability — are the Director-mode
dials; scoring happens at plan time, so changing them takes effect on the
next planned env, no retraining involved.

Mid-episode the plan is not fixed: a malfunction of consequence — or a
weight change while trains are already on the map — triggers a *residual*
re-plan (`replan.py`) from the captured current state, spliced into the
live player only when it out-scores continuing the committed plan. Every
re-plan is recorded in the plan info under `"replans"`.

Session APIs rebuild the Policy object on every request, so nothing
useful can live on the instance: the plan, the player's progress and the
plan's provenance are cached per *env* (weak-keyed — a dropped env takes
its plan with it). `reset(env)` plans only when the env has no plan yet.

torch is imported lazily and only when checkpoints are actually found
(`GOAL_DIRECTED_EVALUATOR` / `GOAL_DIRECTED_CONNECTION_MODEL`, defaulting
to `backend/models/goal_directed/`). Without models the policy still
tries the existing model-free planners. Every initial plan and residual
adoption must pass a real execution/mission check. When none qualifies,
the plan info records the failure and trains hold rather than driving an
unchecked partial plan.
"""
from __future__ import annotations

import os
import weakref
from pathlib import Path
from typing import Dict, Optional, Tuple

from flatland.core.env_observation_builder import (
    DummyObservationBuilder,
    ObservationBuilder,
)
from flatland.envs.rail_env import RailEnv
from flatland.envs.rail_env_action import RailEnvActions

from app.policies.base import Policy
from app.policies.goal_based_policies.infrastructure_graph import (
    build_decision_point_graph,
)
from app.policies.goal_based_policies.schedule import (
    SchedulePlayer,
    line_stops,
    plan_line,
)


def director_graph(env: RailEnv):
    """The decision-point graph the Director plans on, with every stop of
    every train's line as a node. Without the intermediate stops a leg to a
    waypoint that is neither a switch decision nor an origin/target cell has
    nothing to route to (the ECML scene: no train routable at all).
    Whoever replays the committed schedules needs the same nodes."""
    stops = {
        stop for handle in range(len(env.agents))
        for stop in line_stops(env, handle)
    }
    return build_decision_point_graph(env, extra_station_cells=stops)


_MODELS_DIR = Path(__file__).resolve().parents[2] / "models" / "goal_directed"
DEFAULT_EVALUATOR = os.environ.get(
    "GOAL_DIRECTED_EVALUATOR", str(_MODELS_DIR / "evaluator.ckpt"))
DEFAULT_CONNECTION_MODEL = os.environ.get(
    "GOAL_DIRECTED_CONNECTION_MODEL", str(_MODELS_DIR / "connection.ckpt"))

# Process-wide default dials; a session's own dials (set via the
# `/session/{id}/director/weights` endpoint) override them per env.
# Plain floats so importing this module — which the policy registry does
# at app startup — never touches torch.
_WEIGHTS: Tuple[float, float, float] = (1.0, 1.0, 1.0)

_PLAYERS: "weakref.WeakKeyDictionary[RailEnv, SchedulePlayer]" = (
    weakref.WeakKeyDictionary())
_PLAN_INFO: "weakref.WeakKeyDictionary[RailEnv, Dict[str, object]]" = (
    weakref.WeakKeyDictionary())
_ENV_WEIGHTS: "weakref.WeakKeyDictionary[RailEnv, Tuple[float, float, float]]" = (
    weakref.WeakKeyDictionary())
_SCHEDULES: "weakref.WeakKeyDictionary[RailEnv, list]" = (
    weakref.WeakKeyDictionary())
# `env.num_resets` (Flatland) increments on every genuine RailEnv.reset()
# call and nowhere else — unlike `_elapsed_steps`, which is 0 both for an
# env that has never been stepped yet AND for one that was just reset, so
# it cannot tell "still the same episode" from "reset happened". The
# session API reuses the same env object across a reset (see
# api/sessions.py's reset_session), so without this, `reset()` below saw
# `env in _PLAYERS` and kept driving a fully-consumed SchedulePlayer
# forever — every train frozen (DO_NOTHING) after any Director-mode reset.
_RESET_GEN: "weakref.WeakKeyDictionary[RailEnv, int]" = (
    weakref.WeakKeyDictionary())
# Marks an env whose planning failed (unroutable). Without this, an
# unroutable env re-ran the full model-guided search on every single
# `reset()` call — and every request rebuilds the policy and calls
# `reset()` on it (see api/sessions.py's `_build_policy`) — turning a
# per-episode cost into a per-request one.
_UNROUTABLE: "weakref.WeakKeyDictionary[RailEnv, bool]" = (
    weakref.WeakKeyDictionary())
# Per-env re-planning state: which malfunctions were
# already reacted to, when the next reaction is allowed, and whether a
# mid-episode weight change is waiting to be applied.
_REPLAN_STATE: "weakref.WeakKeyDictionary[RailEnv, Dict[str, object]]" = (
    weakref.WeakKeyDictionary())
_MODELS: Optional[Tuple[object, object]] = None
_MODELS_FAILED = False

# Steps to sit out after a re-plan before reacting to the next
# malfunction — the fresh plan captured the world as-is, and planning
# costs seconds. Weight changes bypass the cooldown: the user asked.
REPLAN_COOLDOWN = 10


def forget_env(env: RailEnv) -> None:
    """Release a deleted session's plan and its player-to-env back-reference.

    Weak keys alone cannot collect a value whose SchedulePlayer owns the key.
    This lifecycle hook changes no plan of any still-live environment.
    """
    for cache in (_PLAYERS, _PLAN_INFO, _ENV_WEIGHTS, _SCHEDULES,
                  _RESET_GEN, _UNROUTABLE, _REPLAN_STATE):
        cache.pop(env, None)


def _validated(
    punctuality: float, connections: float, stability: float
) -> Tuple[float, float, float]:
    if min(punctuality, connections, stability) < 0:
        raise ValueError("weights must be non-negative")
    if punctuality + connections + stability <= 0:
        raise ValueError("at least one weight must be positive")
    return (float(punctuality), float(connections), float(stability))


def set_director_weights(
    punctuality: float, connections: float, stability: float
) -> None:
    """Set the process default for envs planned from now on;
    already-planned envs keep their plan."""
    global _WEIGHTS
    _WEIGHTS = _validated(punctuality, connections, stability)


def director_weights() -> Tuple[float, float, float]:
    return _WEIGHTS


def set_env_weights(
    env: RailEnv, punctuality: float, connections: float, stability: float
) -> None:
    """This env's own dials — the point of moving a slider mid-session.

    Before the episode has stepped, the cached plan is simply dropped and
    the next action request plans afresh under the new weights. Once
    trains are on the map a from-scratch plan would start them at their
    origins again — so a running episode instead marks the weights dirty
    and the next action request re-plans *from the current state*
    (`replan_now`), keeping every train where it actually is.
    """
    _ENV_WEIGHTS[env] = _validated(punctuality, connections, stability)
    elapsed = int(getattr(env, "_elapsed_steps", 0) or 0)
    if env not in _PLAYERS or elapsed == 0:
        _PLAYERS.pop(env, None)
        _PLAN_INFO.pop(env, None)
        _SCHEDULES.pop(env, None)
        _UNROUTABLE.pop(env, None)
        return
    _replan_state(env)["weights_dirty"] = True


def env_weights(env: RailEnv) -> Tuple[float, float, float]:
    return _ENV_WEIGHTS.get(env, _WEIGHTS)


def plan_info(env: RailEnv) -> Optional[Dict[str, object]]:
    """Provenance of the plan driving `env`, for the HMI: source, weighted
    score, per-axis utilities, weights in force, decision trace. None
    before planning."""
    return _PLAN_INFO.get(env)


def plan_schedules(env: RailEnv):
    """The full schedules the plan committed — what verification replays.
    (The player's own copy is consumed as it drives.) None before
    planning or when the env was unroutable."""
    return _SCHEDULES.get(env)


def plan_player(env: RailEnv) -> Optional[SchedulePlayer]:
    """The live player driving this env's plan — the what-if endpoint
    copies its progress onto a forked env. None before planning."""
    return _PLAYERS.get(env)


def plan_paths(env: RailEnv) -> Optional[Dict[int, list]]:
    """The committed plan as drawable per-train cell paths: for each
    handle, `{step, row, col}` points in driving order — only what is
    still *ahead*, read from the live player's own progress
    (`SchedulePlayer.future_path`), so the chain starts at the train's
    actual position and stays contiguous on the rails however delayed
    the episode runs. A train that is done or off its plan gets an
    empty path. None before planning."""
    schedules = _SCHEDULES.get(env)
    player = _PLAYERS.get(env)
    if schedules is None or player is None:
        return None
    return {
        int(schedule.handle): player.future_path(schedule.handle)
        for schedule in schedules
    }


def _replan_state(env: RailEnv) -> Dict[str, object]:
    state = _REPLAN_STATE.get(env)
    if state is None:
        state = {
            "last_step": -1,
            "known": set(),
            "cooldown_until": 0,
            "weights_dirty": False,
            "job": None,  # in-flight background re-plan, at most one
        }
        _REPLAN_STATE[env] = state
    return state


def replan_now(
    env: RailEnv, reason: str = "manual", gate: bool = True
) -> Optional[Dict[str, object]]:
    """Re-plan the episode's remainder from the current state and splice
    the result into the live player.

    With `gate` (the default for recovery re-plans), a "research" result
    is committed only when a paired forward simulation on forks confirms
    it actually beats continuing — the models over-choose "research"
    (see `replan.rollout_gate`), so recovery is judged on simulated
    outcomes, not scores. Weight changes pass `gate=False`:
    the user changed the objective, and trading delay away may be
    exactly what the new dials ask for.

    Returns the re-plan event recorded in the plan info, or None when
    there is nothing to re-plan (no committed plan, no models) or the
    residual planner failed — in which case the current plan keeps
    driving: degraded, never broken.
    """
    player = _PLAYERS.get(env)
    schedules = _SCHEDULES.get(env)
    models = _load_models()
    if player is None or schedules is None or models is None:
        return None
    try:
        from app.policies.goal_based_policies.ensemble import DirectorWeights
        from app.policies.goal_based_policies.replan import residual_plan

        plan = residual_plan(
            env, player.graph, DirectorWeights(*env_weights(env)), *models,
            player=player, schedules=schedules, reason=reason,
        )
    except Exception:
        return None
    # A synchronous result supersedes any in-flight background job.
    _replan_state(env)["job"] = None
    return _finish_replan(env, plan, gate=gate)


def _finish_replan(
    env: RailEnv, plan, gate: bool
) -> Optional[Dict[str, object]]:
    """Apply a computed residual plan to the live player, **re-anchored
    to a fresh capture** — the trains kept driving the current plan
    while the search ran (background job, or step requests racing an
    endpoint), so the plan's own tails may describe positions the trains
    have already left. Applying those blindly strands trains off-plan
    (they hold forever); this was the frozen-trains bug.

    Per train: if its freshly captured pinned prefix is still a prefix
    of the new schedule's route (it kept driving the shared part), it
    joins the new plan with fresh wait bookkeeping; if it already drove
    past a point where the new plan chose differently, it keeps its
    current plan. The rollout gate — when it applies — judges the
    re-anchored splice at application time, on the world as it is now.
    """
    player = _PLAYERS.get(env)
    old = _SCHEDULES.get(env)
    if player is None or old is None:
        return None
    try:
        now = int(getattr(env, "_elapsed_steps", 0) or 0)
        generation = int(getattr(env, "num_resets", 0) or 0)
        weights = env_weights(env)
        prepared = _prepare_replan_candidate(env, player, old, plan, gate)
        prepared["weights"] = weights
        event = prepared["event"]
        if "validation" in event and (
            int(getattr(env, "_elapsed_steps", 0) or 0) != now
            or int(getattr(env, "num_resets", 0) or 0) != generation
            or env_weights(env) != weights
            or _PLAYERS.get(env) is not player
            or _SCHEDULES.get(env) is not old
        ):
            # A legacy human request can race playback while the proof runs.
            # Never install tails proved against a world/plan that has moved.
            prepared["committed"] = False
            event["gate"] = "execution-stale"
    except Exception:
        return None

    return _adopt_replan_candidate(env, player, old, plan, prepared)


def _prepare_replan_candidate(env, player, old, plan, gate: bool) -> dict:
    """Build and check the exact splice, without writing the driving player.

    Shared by normal residual adoption and the prepared demo's frozen preview.
    The latter runs this existing mission/execution gate on its captured fork.
    """
    from copy import deepcopy
    from dataclasses import replace

    from app.planners.plan_validation import validate_player
    from app.policies.goal_based_policies.replan import capture_progress, rollout_gate, splice_entries
    from app.policies.goal_based_policies.schedule import TrainSchedule

    now = int(getattr(env, "_elapsed_steps", 0) or 0)
    weights = env_weights(env)
    event = plan.event()
    event["step"] = now
    committed = plan.source == "research"
    tails: dict[int, list] = {}
    chosen = list(old)
    candidate = SchedulePlayer(player.graph, env)
    candidate.restore(player.snapshot())
    if committed:
        fresh = capture_progress(env, player.graph, player, old, now=now)
        new_by = {s.handle: s for s in plan.schedules}
        old_by = {s.handle: s for s in old}
        chosen = []
        for handle in sorted(old_by):
            tail = splice_entries(fresh[handle], new_by[handle]) if handle in fresh and handle in new_by else None
            if tail is not None:
                tails[handle] = tail
                chosen.append(new_by[handle])
                candidate.set_schedule(TrainSchedule(handle=handle, entries=tail))
            else:
                chosen.append(old_by[handle])
        event["changed"] = sorted(tails)
        if not tails:
            committed = False
    if committed:
        validation = validate_player(env, candidate)
        event["validation"] = validation.to_dict()
        committed = validation.accepted
        if not committed:
            event["gate"] = "execution-veto"
    if committed and gate:
        verdict = rollout_gate(env, player, replace(plan, tails=tails))
        committed = verdict["commit"]
        event["gate"] = "rollout-pass" if committed else "rollout-veto"
    return {"event": event, "committed": bool(committed), "chosen": deepcopy(chosen), "weights": weights,
            "snapshot": deepcopy(candidate.snapshot()),
            "paths": {int(s.handle): candidate.future_path(int(s.handle)) for s in old}}


def _adopt_replan_candidate(env, player, old, plan, prepared: dict) -> dict:
    """Record a checked native splice; never search or simulate a second time."""
    from copy import deepcopy

    event = deepcopy(prepared["event"])
    committed = prepared["committed"]

    # Whatever triggered this, the plan now reflects the current weights —
    # a pending weights-dirty flag is satisfied, not still owed.
    if _PLAYERS.get(env) is not player or _SCHEDULES.get(env) is not old:
        event["source"] = "continue"
        return event  # another request/reset owns the current provenance
    _replan_state(env)["weights_dirty"] = (
        event.get("gate") == "execution-stale"
        and (event.get("reason") == "weights change" or env_weights(env) != prepared["weights"])
    )
    info = _PLAN_INFO.get(env) or {}
    info.setdefault("replans", []).append(event)
    info["weights"] = list(env_weights(env))
    if committed:
        player.restore(deepcopy(prepared["snapshot"]))
        # The committed plan changed: its provenance, score and trace
        # change too. A "continue" (or vetoed) verdict keeps the original
        # plan driving and only records the event.
        chosen = deepcopy(prepared["chosen"])
        _SCHEDULES[env] = chosen
        info["validation"] = event["validation"]
        info["not_before"] = {
            int(s.handle): int(s.entries[0].not_before)
            for s in chosen if s.entries
        }
        info["source"] = "replan-research"
        info["weighted"] = plan.score.weighted
        info["utilities"] = dict(plan.score.breakdown["utilities"])
        # Keep the display figures in sync with the utilities; without this a
        # re-planned session shows the new score against stale reported numbers.
        from app.policies.goal_based_policies.search import _reported
        info["reported"] = _reported(plan.score.breakdown)
        info["decisions"] = plan.decisions
        info["trace"] = plan.trace or []
    else:
        event["source"] = "continue"
    _PLAN_INFO[env] = info
    return event


def adopt_prepared_replan(env, player, old, plan, prepared: dict, weights) -> dict:
    """Atomically install one checked frozen candidate, with no new planning.

    The caller owns the session transaction and proves the captured world is
    unchanged. Preserve every driving cache if installation cannot match the
    exact player paths that were checked and shown.
    """
    from copy import deepcopy

    if _PLAYERS.get(env) is not player or _SCHEDULES.get(env) is not old:
        raise ValueError("Prepared plan no longer owns the native player")
    previous_snapshot = deepcopy(player.snapshot())
    previous_info = deepcopy(_PLAN_INFO.get(env))
    previous_weights = env_weights(env)
    previous_replan = dict(_replan_state(env))
    try:
        set_env_weights(env, *weights)
        event = _adopt_replan_candidate(env, player, old, plan, prepared)
        if event.get("source") == "continue" or plan_paths(env) != prepared["paths"]:
            raise ValueError("Prepared plan installation did not match checked paths")
        _replan_state(env)["job"] = None
        return event
    except Exception:
        player.restore(previous_snapshot)
        _PLAYERS[env] = player
        _SCHEDULES[env] = old
        if previous_info is None:
            _PLAN_INFO.pop(env, None)
        else:
            _PLAN_INFO[env] = previous_info
        _ENV_WEIGHTS[env] = previous_weights
        _REPLAN_STATE[env] = previous_replan
        raise


def _start_replan_job(env: RailEnv, reason: str, gate: bool) -> None:
    """Kick off a background re-plan: capture the state *now* (atomic
    with the step loop), then search on a thread while the current plan
    keeps driving. The search reads only immutable env facts (rail,
    timetable, the captured progress), so the live env may step freely
    meanwhile; `_maybe_replan` picks the result up and applies it
    re-anchored (`_finish_replan`)."""
    if getattr(env, "_director_synchronous_replanning", False):
        replan_now(env, reason=reason, gate=gate)
        return
    import threading

    player = _PLAYERS.get(env)
    schedules = _SCHEDULES.get(env)
    models = _load_models()
    if player is None or schedules is None or models is None:
        return
    try:
        from app.policies.goal_based_policies.ensemble import DirectorWeights
        from app.policies.goal_based_policies.replan import capture_progress

        graph = player.graph
        progress = capture_progress(env, graph, player, schedules)
        weights = DirectorWeights(*env_weights(env))
    except Exception:
        return

    job: Dict[str, object] = {"gate": gate, "reason": reason, "plan": None}

    def run() -> None:
        try:
            from app.policies.goal_based_policies.replan import residual_plan

            job["plan"] = residual_plan(
                env, graph, weights, *models,
                player=player, schedules=schedules, reason=reason,
                progress=progress,
            )
        except Exception:
            job["plan"] = None

    thread = threading.Thread(target=run, daemon=True, name="director-replan")
    job["thread"] = thread
    _replan_state(env)["job"] = job
    thread.start()


def _maybe_replan(env: RailEnv) -> None:
    """Once per env step: react to a fresh malfunction or a pending
    weight change by *starting* a background re-plan — the current plan
    keeps driving while the search runs — and apply a finished job's
    result, re-anchored to the current state."""
    if _PLAYERS.get(env) is None or _load_models() is None:
        return
    state = _replan_state(env)
    now = int(getattr(env, "_elapsed_steps", 0) or 0)

    job = state.get("job")
    if job is not None:
        if job["thread"].is_alive():
            return  # still computing; the committed plan drives on
        state["job"] = None
        state["cooldown_until"] = now + REPLAN_COOLDOWN
        plan = job.get("plan")
        if plan is not None:
            _finish_replan(env, plan, gate=bool(job["gate"]))
        return

    if state["last_step"] == now and not state["weights_dirty"]:
        return
    state["last_step"] = now

    reason, gate = None, True
    if state["weights_dirty"]:
        state["weights_dirty"] = False
        reason, gate = "weights change", False
    elif now >= state["cooldown_until"]:
        from app.policies.goal_based_policies.replan import new_malfunctions

        fresh = new_malfunctions(env, state["known"], now=now)
        if fresh:
            handle, end = fresh[0]
            reason = f"malfunction on train {handle} until t={end}"
    if reason is None:
        return
    _start_replan_job(env, reason, gate)


def loaded_models() -> Optional[Tuple[object, object]]:
    """The (evaluator, connection transformer) pair driving the planner,
    loaded on first use — what the what-if endpoint plans forks with.
    None when no checkpoints are installed."""
    return _load_models()


def _load_models() -> Optional[Tuple[object, object]]:
    global _MODELS, _MODELS_FAILED
    if _MODELS is not None or _MODELS_FAILED:
        return _MODELS
    if not (os.path.exists(DEFAULT_EVALUATOR)
            and os.path.exists(DEFAULT_CONNECTION_MODEL)):
        _MODELS_FAILED = True
        return None
    try:
        from app.policies.goal_based_policies.connection_model import (
            ConnectionTransformer,
        )
        from app.policies.goal_based_policies.evaluator import ScheduleEvaluator

        _MODELS = (
            ScheduleEvaluator.load(DEFAULT_EVALUATOR),
            ConnectionTransformer.load(DEFAULT_CONNECTION_MODEL),
        )
    except Exception:
        _MODELS_FAILED = True
        return None
    return _MODELS


class DirectorPlanReplayPolicy(Policy):
    """Continues a committed Director plan on a *forked* env.

    The rollout baseline for Director-driven sessions: scenario forecasts, recommendation baselines and
    override what-ifs must show the future the committed plan actually
    drives, not a proxy policy's. Model-free — it only replays the live
    player's remaining schedule from the fork's current state — so a
    branch costs milliseconds, unlike a fresh `GoalDirectedPolicy`
    plan."""

    def __init__(self, graph, snapshot):
        self._graph = graph
        self._snapshot = snapshot
        self._player: Optional[SchedulePlayer] = None

    def reset(self, env: RailEnv) -> None:
        player = SchedulePlayer(self._graph, env)
        player.restore(self._snapshot)
        self._player = player

    def act_for_handle(self, handle, observation=None, eps=0.0):
        if self._player is None:
            return RailEnvActions.DO_NOTHING
        return self._player.act(int(handle))

    def build_observation_builder(self) -> ObservationBuilder:
        return DummyObservationBuilder()

    def get_name(self) -> str:
        return "DirectorPlanReplayPolicy"


def director_replay_factory(env: RailEnv):
    """Zero-arg policy factory (the `TrajectoryBranchRunner` contract)
    that continues `env`'s committed Director plan on forked envs.

    Each call snapshots the live player at that moment, so a branch
    forked now replays the plan from exactly the progress the trains
    have now. None when `env` has no committed plan yet — the only case
    a caller may fall back to an ordinary scenario baseline."""
    if _PLAYERS.get(env) is None:
        return None

    def factory() -> DirectorPlanReplayPolicy:
        player = _PLAYERS.get(env)
        if player is None:  # plan vanished since the check — hold safely
            return DirectorPlanReplayPolicy(
                director_graph(env), {})
        return DirectorPlanReplayPolicy(player.graph, player.snapshot())

    return factory


class GoalDirectedPolicy(Policy):
    """Search-planned schedules, executed step by step."""

    def __init__(self, env: Optional[RailEnv] = None):
        self._env: Optional[RailEnv] = None
        if env is not None:
            self.reset(env)

    def reset(self, env: RailEnv) -> None:
        self._env = env
        gen = int(getattr(env, "num_resets", 0) or 0)
        if _RESET_GEN.get(env) != gen:
            # First time we've seen this env, or Flatland's own reset() ran
            # on it since we last planned (session APIs reuse the same env
            # object across a reset, see `_RESET_GEN`'s comment) — any
            # cached plan describes a world that no longer exists.
            _PLAYERS.pop(env, None)
            _PLAN_INFO.pop(env, None)
            _SCHEDULES.pop(env, None)
            _UNROUTABLE.pop(env, None)
            _RESET_GEN[env] = gen
        elif env in _PLAYERS or env in _UNROUTABLE:
            return
        graph = director_graph(env)
        schedules, info = self._plan(env, graph)
        if schedules is not None and (
            int(getattr(env, "_elapsed_steps", 0) or 0)
            != info.get("validation", {}).get("start_step")
            or int(getattr(env, "num_resets", 0) or 0) != gen
            or list(env_weights(env)) != info.get("weights")
        ):
            # Retry at the next action boundary; do not cache a permanent
            # unroutable verdict for a merely stale successful proof.
            _PLAN_INFO[env] = {
                "source": "no-executable-plan", "weights": list(env_weights(env)),
                "validation": {"accepted": False, "reason": "execution_stale"},
            }
            return
        if schedules is None:
            _PLAN_INFO[env] = info
            _UNROUTABLE[env] = True
            return
        _PLAYERS[env] = SchedulePlayer(graph, env, schedules)
        _PLAN_INFO[env] = info
        _SCHEDULES[env] = list(schedules)

    def _plan(self, env: RailEnv, graph):
        from app.policies.goal_based_policies.dataset import plan_all_lines
        from app.policies.goal_based_policies.schedule import (
            plan_avoiding_overlaps,
        )

        weights = env_weights(env)
        from app.planners.plan_validation import validate_schedules

        rejected = {}
        pp_attempted = False

        def admit(name, schedules, info):
            validation = validate_schedules(env, graph, schedules)
            if not validation.accepted:
                rejected[name] = validation.to_dict()
                return None
            return schedules, {
                **info, "validation": validation.to_dict(),
                "rejected": dict(rejected),
                "not_before": {
                    int(s.handle): int(s.entries[0].not_before)
                    for s in schedules if s.entries
                },
            }

        models = _load_models()
        # Step 0 of a known scenario plans the same every run: keep it
        # (goal_based_policies/step0_cache.py), so a tour starts ready.
        from app.policies.goal_based_policies import step0_cache

        step0_key = (
            step0_cache.fingerprint(env, weights, "first-plan")
            if models is not None and step0_cache.in_start_window(env) else None
        )
        if step0_key:
            stored = step0_cache.load_plan(step0_key)
            if stored is not None:
                accepted = admit("cache", *stored)
                if accepted is not None:
                    return accepted
        if models is not None:
            try:
                from app.policies.goal_based_policies.ensemble import (
                    DirectorWeights,
                )
                from app.policies.goal_based_policies.search import (
                    _reported,
                    director_plan,
                )

                plan = director_plan(
                    env, graph, DirectorWeights(*weights), *models)
                result = plan.schedules, {
                    "source": plan.source,
                    "weighted": plan.score.weighted,
                    "utilities": {
                        "punctuality": plan.score.punctuality,
                        "connections": plan.score.connections,
                        "stability": plan.score.stability,
                    },
                    # Operator-readable counterparts of the two utilities that
                    # are unreadable by construction — see `search._reported`.
                    "reported": _reported(plan.score.breakdown),
                    "weights": list(weights),
                    "decisions": plan.decisions,
                    # Per decision: every option's scores and the chosen
                    # one — the HMI's "why this route" material.
                    "trace": plan.trace,
                    "portfolio_validation": plan.validation,
                }
                accepted = admit("portfolio", *result)
                if accepted is not None:
                    if step0_key:
                        step0_cache.save_plan(step0_key, *accepted)
                    return accepted
            except Exception as exc:
                # A rejected learned plan must not escape through a cache or
                # model-free fallback; those have their own mandatory check.
                rejected["portfolio"] = {
                    "accepted": False, "reason": type(exc).__name__,
                    "candidates": getattr(exc, "reports", {}),
                }
                pp_attempted = bool(getattr(exc, "pp_attempted", False))

        # Model-free candidates obey the same complete-mission contract.
        base = plan_all_lines(env, graph)
        unroutable: list = []
        if base is None:
            base = []
            for handle in range(len(env.agents)):
                schedule = plan_line(graph, env, handle)
                if schedule is None or len(schedule.entries) < 2:
                    unroutable.append(handle)
                else:
                    base.append(schedule)
        if base:
            info = {"source": "avoidance (no models)", "weights": list(weights)}
            if unroutable:
                info["unroutable"] = unroutable
            accepted = admit("avoidance", plan_avoiding_overlaps(env, graph, base), info)
            if accepted is not None:
                return accepted

        # Reuse the consortium PP solver, with required stops retained. Only
        # schedules faithfully expressible by the native player are offered.
        from app.planners.director_pp import candidate_schedules

        try:
            pp_candidates = [] if pp_attempted else candidate_schedules(env, graph)
        except Exception as exc:
            rejected["pp"] = {"accepted": False, "reason": type(exc).__name__}
            pp_candidates = []
        for order, schedules in pp_candidates:
            accepted = admit("pp:" + ",".join(map(str, order)), schedules, {
                "source": "pp (no models)", "weights": list(weights),
                "priority": list(order),
            })
            if accepted is not None:
                return accepted
        return None, {
            "source": "no-executable-plan", "weights": list(weights),
            "validation": {"accepted": False, "reason": "no_executable_plan"},
            "rejected": rejected,
        }

    def act_for_handle(self, handle, observation=None, eps=0.0):
        env = self._env
        if env is None:
            return RailEnvActions.DO_NOTHING
        _maybe_replan(env)
        player = _PLAYERS.get(env)
        if player is None:
            return RailEnvActions.STOP_MOVING.value
        return player.act(int(handle))

    def build_observation_builder(self) -> ObservationBuilder:
        # The player reads positions straight from the env.
        return DummyObservationBuilder()

    def get_name(self) -> str:
        return "GoalDirectedPolicy"
