"""The Director planner as a registry policy: gating, fallback, caching."""
import warnings

warnings.filterwarnings("ignore")

import pytest  # noqa: E402

import app.policies.goal_based_policies.dataset as dataset  # noqa: E402
import app.policies.goal_directed_policy as module  # noqa: E402
from app.policies.goal_directed_policy import (  # noqa: E402
    GoalDirectedPolicy,
    director_weights,
    plan_info,
    set_director_weights,
)
from app.policies.registry import (  # noqa: E402
    create_runtime_policy,
    get_policy_spec,
    policy_ids,
    scenario_policy_factories,
)
from app.utils.agent_compat import agent_position  # noqa: E402


@pytest.fixture(autouse=True)
def fresh_caches(monkeypatch):
    """Every test plans from scratch, with the default dials."""
    monkeypatch.setattr(module, "_PLAYERS", type(module._PLAYERS)())
    monkeypatch.setattr(module, "_PLAN_INFO", type(module._PLAN_INFO)())
    monkeypatch.setattr(module, "_SCHEDULES", type(module._SCHEDULES)())
    monkeypatch.setattr(module, "_RESET_GEN", type(module._RESET_GEN)())
    monkeypatch.setattr(module, "_UNROUTABLE", type(module._UNROUTABLE)())
    monkeypatch.setattr(module, "_ENV_WEIGHTS", type(module._ENV_WEIGHTS)())
    monkeypatch.setattr(module, "_REPLAN_STATE", type(module._REPLAN_STATE)())
    monkeypatch.setattr(module, "_MODELS", None)
    monkeypatch.setattr(module, "_MODELS_FAILED", False)
    monkeypatch.setattr(module, "_WEIGHTS", (1.0, 1.0, 1.0))


@pytest.fixture(scope="module")
def env():
    from app.policies.goal_based_policies.dataset import (
        Layout, build_layout_env,
    )

    return build_layout_env(Layout(index=0, seed=2001, size=30, cities=2), 4)


def test_the_policy_is_registered_and_gated_like_the_others():
    assert "goal_directed" in policy_ids()
    spec = get_policy_spec("goal_directed")
    assert spec.show_in_ui
    assert not spec.is_default  # DLA stays the default
    # Planning costs seconds; what-if branching forks envs freely, so the
    # policy must not be offered there until planning is cheap enough.
    assert "goal_directed" not in scenario_policy_factories()


def test_weights_are_validated_and_take_effect_for_new_plans():
    set_director_weights(2, 0, 1)
    assert director_weights() == (2.0, 0.0, 1.0)
    with pytest.raises(ValueError, match="non-negative"):
        set_director_weights(-1, 1, 1)
    with pytest.raises(ValueError, match="positive"):
        set_director_weights(0, 0, 0)


def test_without_checkpoints_the_policy_degrades_to_avoidance(monkeypatch, env):
    """No models must never mean no service: the fallback plans with
    `plan_avoiding_overlaps` and says so in the plan info."""
    monkeypatch.setattr(module, "DEFAULT_EVALUATOR", "/nonexistent.ckpt")
    policy = create_runtime_policy("goal_directed", env)
    info = plan_info(env)
    assert info["source"] == "avoidance (no models)"
    actions = {h: policy.act_for_handle(h) for h in range(4)}
    assert all(int(a) in range(5) for a in actions.values())


@pytest.mark.integration
def test_with_models_the_plan_carries_director_provenance(monkeypatch, env, tmp_path):
    """With checkpoints present the plan comes from the portfolio search,
    and the info payload is the HMI's provenance: source, score,
    utilities, the weights in force."""
    import torch

    from app.policies.goal_based_policies.connection_model import (
        ConnectionTransformer,
    )
    from app.policies.goal_based_policies.evaluator import ScheduleEvaluator

    torch.manual_seed(0)
    evaluator = tmp_path / "evaluator.ckpt"
    connection = tmp_path / "connection.ckpt"
    ScheduleEvaluator(
        hidden=16, rounds=1, trunk_layers=1, sequence_layers=1
    ).save(evaluator)
    ConnectionTransformer(
        hidden=16, rounds=1, layers=1, heads=2, dropout=0.0
    ).save(connection)
    monkeypatch.setattr(module, "DEFAULT_EVALUATOR", str(evaluator))
    monkeypatch.setattr(module, "DEFAULT_CONNECTION_MODEL", str(connection))
    set_director_weights(0, 0, 1)

    policy = create_runtime_policy("goal_directed", env)
    info = plan_info(env)
    assert info["source"] in {"search", "lines", "avoidance"}
    assert info["weights"] == [0.0, 0.0, 1.0]
    assert 0.0 <= info["weighted"] <= 1.0
    assert set(info["utilities"]) == {
        "punctuality", "connections", "stability"}
    assert policy.act_for_handle(0) is not None


def test_the_plan_and_its_progress_survive_policy_rebuilds(monkeypatch, env):
    """Session APIs rebuild the policy object on every request; the plan
    and the player's position along it must live with the env."""
    monkeypatch.setattr(module, "DEFAULT_EVALUATOR", "/nonexistent.ckpt")
    GoalDirectedPolicy(env)
    first_player = module._PLAYERS[env]
    GoalDirectedPolicy(env)  # a later request's fresh policy object
    assert module._PLAYERS[env] is first_player


def test_a_genuine_env_reset_replans_instead_of_freezing_forever(monkeypatch):
    """Regression: session APIs reuse the same env object across a Reset
    (see api/sessions.py's reset_session), so `env in _PLAYERS` alone can't
    tell "still the same episode" from "was just reset" — it used to keep
    driving the old, fully-consumed SchedulePlayer, and every train sat on
    DO_NOTHING forever. `env.num_resets` (bumped by Flatland's own
    RailEnv.reset(), and only by that) is the fix's actual signal."""
    from app.policies.goal_based_policies.dataset import Layout, build_layout_env

    monkeypatch.setattr(module, "DEFAULT_EVALUATOR", "/nonexistent.ckpt")
    fresh = build_layout_env(Layout(index=0, seed=2001, size=30, cities=2), 4)
    policy = GoalDirectedPolicy(fresh)
    first_player = module._PLAYERS[fresh]

    fresh.reset(regenerate_rail=False, regenerate_schedule=False)
    policy.reset(fresh)  # what `_build_policy` does on the next request

    assert module._PLAYERS[fresh] is not first_player
    # And the new player actually drives — not stuck on the old one's
    # exhausted schedule.
    assert policy.act_for_handle(0) is not None


def test_an_unroutable_env_is_not_replanned_on_every_request(monkeypatch, env):
    """Regression: every request rebuilds the policy and calls reset() on
    it (see api/sessions.py's _build_policy). Without caching the failure,
    an unroutable env re-ran the full model-guided search on every single
    request instead of once per episode."""
    monkeypatch.setattr(module, "DEFAULT_EVALUATOR", "/nonexistent.ckpt")
    calls = []

    def spy(*args, **kwargs):
        calls.append(1)
        return None  # unroutable

    monkeypatch.setattr(dataset, "plan_all_lines", spy)
    GoalDirectedPolicy(env)
    assert len(calls) == 1
    GoalDirectedPolicy(env)  # a later request's fresh policy object
    assert len(calls) == 1, "replanned an env already known to be unroutable"


@pytest.mark.integration
def test_a_malfunction_triggers_a_residual_replan(monkeypatch, tmp_path):
    """A fresh malfunction of consequence makes the next action request
    re-plan from the current state, once — the cooldown absorbs the
    next outage."""
    import torch

    from app.policies.goal_based_policies.connection_model import (
        ConnectionTransformer,
    )
    from app.policies.goal_based_policies.dataset import (
        Layout, build_layout_env,
    )
    from app.policies.goal_based_policies.evaluator import ScheduleEvaluator

    torch.manual_seed(0)
    evaluator = tmp_path / "evaluator.ckpt"
    connection = tmp_path / "connection.ckpt"
    ScheduleEvaluator(
        hidden=16, rounds=1, trunk_layers=1, sequence_layers=1
    ).save(evaluator)
    ConnectionTransformer(
        hidden=16, rounds=1, layers=1, heads=2, dropout=0.0
    ).save(connection)
    monkeypatch.setattr(module, "DEFAULT_EVALUATOR", str(evaluator))
    monkeypatch.setattr(module, "DEFAULT_CONNECTION_MODEL", str(connection))

    fresh = build_layout_env(Layout(index=0, seed=2001, size=30, cities=2), 4)
    policy = GoalDirectedPolicy(fresh)
    handles = list(range(4))
    for _ in range(5):
        fresh.step({h: policy.act_for_handle(h) for h in handles})

    running = next(a for a in fresh.agents if agent_position(a) is not None)
    running.malfunction_handler._set_malfunction_down_counter(10)
    # The trigger starts a *background* re-plan; the committed plan keeps
    # driving while the search runs, and a later action request applies
    # the result re-anchored to wherever the trains are by then.
    #
    # Wait for the search itself rather than stepping until it lands: on a
    # loaded machine (parallel test workers, CI) the episode ran out before
    # the search finished, and step() raised "Episode is done".
    actions = {h: policy.act_for_handle(h) for h in handles}
    job = module._replan_state(fresh).get("job")
    assert job is not None, "the malfunction did not start a re-plan"
    job["thread"].join(timeout=120)
    assert not job["thread"].is_alive(), "the re-plan did not finish"
    fresh.step(actions)  # the committed plan drove on meanwhile
    for h in handles:
        policy.act_for_handle(h)  # applies the finished re-plan
    replans = plan_info(fresh).get("replans") or []
    assert len(replans) == 1
    assert replans[0]["reason"].startswith(
        f"malfunction on train {running.handle}")
    assert replans[0]["source"] in ("research", "continue")

    # A second outage inside the cooldown does not re-plan again.
    fresh.step({h: policy.act_for_handle(h) for h in handles})
    other = next(
        a for a in fresh.agents if a.handle != running.handle
    )
    other.malfunction_handler._set_malfunction_down_counter(10)
    for h in handles:
        policy.act_for_handle(h)
    assert len(plan_info(fresh).get("replans") or []) == 1


# Large networks (E2E known bug 7, #121): the models don't fit them, so the
# model-free fallback has to plan — and must not drop every train because a
# few are unroutable.

def test_director_routes_the_intermediate_stops_of_the_ecml_scene():
    """The ECML scene's waypoints are no switch decision or origin/target
    cell; without them as graph nodes no train was routable."""
    from app.core.env_factory import load_preset_env

    env = load_preset_env("ecml2026-scene1-level0")
    GoalDirectedPolicy(env)

    assert plan_info(env)["source"] != "unroutable"
    planned = {s.handle for s in module.plan_schedules(env)}
    assert planned == set(range(len(env.agents)))


def test_only_the_unroutable_trains_hold_on_olten():
    from app.core.env_factory import load_preset_env

    env = load_preset_env("olten")
    GoalDirectedPolicy(env)

    info = plan_info(env)
    assert info["source"] != "unroutable"
    unroutable = set(info.get("unroutable", []))
    planned = {s.handle for s in module.plan_schedules(env)}
    assert planned | unroutable == set(range(len(env.agents)))
    assert not planned & unroutable
    # Most of the network drives; only a handful of trains can't be routed.
    assert len(unroutable) <= 4


# `/director/verify` on such plans (review of #253).

def test_verify_replays_a_plan_through_intermediate_stops():
    """The replay's graph lacked the stops the schedules name: KeyError."""
    from fastapi.testclient import TestClient

    from app.core.session_manager import session_manager
    from app.main import app

    client = TestClient(app)
    created = client.post(
        "/session", json={"scenario_preset_id": "ecml2026-scene1-level0"})
    assert created.status_code == 200, created.text
    sid = created.json()["id"]
    try:
        env = session_manager.get(sid).env
        assert len(env.agents) == 6  # the preset, not the default network
        GoalDirectedPolicy(env)
        response = client.post(f"/session/{sid}/director/verify")
        assert response.status_code == 200, response.text
    finally:
        client.delete(f"/session/{sid}")


def test_verify_counts_the_trains_the_plan_leaves_out():
    """A train without a route holds, so the fleet has not arrived, however
    well the scheduled trains do."""
    from app.policies.goal_based_policies.dataset import (
        Layout, build_layout_env, plan_all_lines,
    )
    from app.policies.goal_based_policies.search import verify_plan

    def verified(left_out):
        env = build_layout_env(Layout(index=0, seed=2001, size=30, cities=2), 4)
        graph = module.director_graph(env)
        schedules = [s for s in plan_all_lines(env, graph) if s.handle == 0]
        return verify_plan(env, graph, [], [] if left_out else schedules), env

    alone, env = verified(left_out=False)
    nobody, _ = verified(left_out=True)
    assert alone["all_arrived"] is False
    assert nobody["all_arrived"] is False
    # Every train of the env is charged until the end of the episode.
    expected = sum(
        max(0, int(env._max_episode_steps) - int(a.latest_arrival)) for a in env.agents)
    assert nobody["total_delay"] == expected > 0
    assert 0 < alone["total_delay"] < expected
