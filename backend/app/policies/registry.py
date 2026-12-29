"""Central policy registry for runtime creation + UI metadata.

Single source of truth for:
- available policy ids
- policy labels/descriptions for /policies
- runtime construction for step/play/scenario APIs
"""
from __future__ import annotations

import importlib.util
from dataclasses import dataclass
from pathlib import Path
from types import ModuleType
from typing import Callable

from flatland.envs.rail_env import RailEnv

from app.policies.base import Policy
from app.policies.learned import lab_checkpoints, pf_ch_bundle, uc2_bundle, uc2_roam_bundle
from app.policies.deadlock_avoidance_policy import DeadLockAvoidancePolicy
from app.policies.goal_directed_policy import GoalDirectedPolicy
from app.policies.shortest_path_policy import ShortestPathPolicy
from app.policies.forward_only_policy import ForwardOnlyPolicy
from app.policies.do_nothing_policy import DoNothingPolicy
from app.policies.plan_policy import PlanPolicy, trainruns_from_env
from app.policies.random_policy import RandomPolicy


PolicyFactory = Callable[[RailEnv], Policy]
PolicyBranchFactory = Callable[[], Policy]


@dataclass(frozen=True)
class PolicySpec:
    """Runtime construction + catalog metadata for one algorithm.

    The catalog fields exist so the Algorithm Gallery can *describe* an
    algorithm rather than just name it: before it, the UI offered a dropdown of
    five labels and nothing else — no way to tell rule-based from learned, what
    a policy does when two trains contend, or whether it may be published.

    They live HERE rather than in a frontend catalog on purpose. This registry
    is already the single source of truth for runtime behaviour; a second copy
    in the frontend is exactly the drift the widget catalog has to guard against
    with a consistency check.
    """

    id: str
    label: str
    description: str
    is_default: bool
    show_in_ui: bool
    supports_scenarios: bool
    runtime_factory: PolicyFactory
    branch_factory: PolicyBranchFactory

    # ── catalog metadata ────────────────────────────────────────────────
    #: How it decides: rule-based | search-based | learned | hybrid.
    family: str = "rule-based"
    #: Same env + same seed -> same actions?
    deterministic: bool = True
    #: Why it is in the list: operational | baseline | diagnostic.
    role: str = "operational"
    #: The ObservationBuilder it ships via build_observation_builder().
    observation: str = "DummyObservationBuilder"
    #: The operationally interesting bit: behaviour when trains contend.
    at_conflict: str = ""
    #: Where the implementation comes from.
    provenance: str = ""
    #: Licence of the source. Blocking question for any open-source release.
    licence: str = "Flatland (base set)"
    #: Why this exists — a source, a paper, or control-room practice.
    grounding: str = ""
    #: Other places in the playground that run the same algorithm.
    used_in: tuple[str, ...] = ()

    # ── runtime needs ───────────────────────────────────────────────────
    #: A specialist's bundle module (``compatibility_error(env)``,
    #: ``verify_bundle()``): a trained network bound to the infrastructures it
    #: learned on. It is checked before it may drive (``core/pf_ch_control.py``
    #: ``preflight_policy``), its inference runs in the worker under the
    #: session's command lock, and the browser never swaps it for a fallback.
    #: None for every other policy.
    bundle: ModuleType | None = None

    @property
    def specialist(self) -> bool:
        return self.bundle is not None


def _mk_deadlock(env: RailEnv) -> Policy:
    return DeadLockAvoidancePolicy()


def _mk_shortest(env: RailEnv) -> Policy:
    return ShortestPathPolicy(env)


def _mk_random(env: RailEnv) -> Policy:
    try:
        action_size = int(env.action_space[0])
    except Exception:
        action_size = 5
    return RandomPolicy(action_size=action_size)


def _mk_forward(env: RailEnv) -> Policy:
    return ForwardOnlyPolicy()


def _mk_do_nothing(env: RailEnv) -> Policy:
    return DoNothingPolicy()


def _mk_goal_directed(env: RailEnv) -> Policy:
    return GoalDirectedPolicy(env)


def _mk_plan(env: RailEnv) -> Policy:
    return PlanPolicy(env, trainruns_from_env(env))


# torch is a dev/lab dependency, not a runtime one: the production image
# installs requirements.txt only. So the learned policy is imported lazily and
# offered only where torch is installed — importing the registry at app startup
# must never touch torch (same rule as goal_directed_policy's dials).
_LEARNED_PPO_CHECKPOINT = Path(__file__).parent / "learned" / "checkpoints" / "ecml2026_ppo.pt"
# Offered only where both torch and the checkpoint are there. The Space image
# has both (deploy/hf/Dockerfile), and so do the root and backend Dockerfiles.
_TORCH_AVAILABLE = importlib.util.find_spec("torch") is not None
_LEARNED_PPO_AVAILABLE = _TORCH_AVAILABLE and _LEARNED_PPO_CHECKPOINT.is_file()


def _mk_learned_ppo(env: RailEnv) -> Policy:
    from app.policies.learned.learned_ppo_policy import LearnedPpoPolicy
    return LearnedPpoPolicy(env)


def _mk_learned_ppo_branch() -> Policy:
    from app.policies.learned.learned_ppo_policy import LearnedPpoPolicy
    return LearnedPpoPolicy()


def _mk_pf_ch_rl(env: RailEnv) -> Policy:
    pf_ch_bundle.require_compatible(env)
    pf_ch_bundle.verify_bundle()
    from app.policies.learned.learned_ppo_policy import LearnedPpoPolicy
    policy = LearnedPpoPolicy(checkpoint=pf_ch_bundle.CHECKPOINT)
    # The actor captures its own compact features. Do not compute unused
    # GlobalObs arrays or inherit Flatland's shared default builder while a
    # different session/forecast rebinds it. Physics and other drivers use env
    # state directly, so switching back remains available.
    builder = policy.build_observation_builder()
    builder.reset(env)
    env.obs_builder = builder
    return policy


def _branch_pf_ch_rl() -> Policy:
    pf_ch_bundle.verify_bundle()
    from app.policies.learned.learned_ppo_policy import LearnedPpoPolicy
    return LearnedPpoPolicy(checkpoint=pf_ch_bundle.CHECKPOINT)


def _mk_uc2_rl(env: RailEnv) -> Policy:
    uc2_roam_bundle.require_compatible(env)
    uc2_roam_bundle.verify_bundle()
    from app.policies.learned.uc2_roam_policy import UC2RoamPolicy

    policy = UC2RoamPolicy(checkpoint=uc2_bundle.CHECKPOINT, specialists=True)
    # As with PF-CH, each session owns a tiny native builder while the actor
    # independently captures compact context; no GlobalObs arrays are needed.
    builder = policy.build_observation_builder()
    builder.reset(env)
    env.obs_builder = builder
    return policy


def _branch_uc2_rl() -> Policy:
    uc2_roam_bundle.verify_bundle()
    from app.policies.learned.uc2_roam_policy import UC2RoamPolicy

    return UC2RoamPolicy(checkpoint=uc2_bundle.CHECKPOINT, specialists=True)


_REGISTRY: dict[str, PolicySpec] = {
    "uc2_rl": PolicySpec(
        id="uc2_rl",
        label="UC2 RL (trained demos)",
        description="One trained neural driver per infrastructure (Tutorial track, UC2 track) with joint movement checks for the native Tutorial and UC2-1 to UC2-4 scenarios.",
        is_default=False,
        show_in_ui=uc2_roam_bundle.available() and importlib.util.find_spec("torch") is not None,
        supports_scenarios=False,
        runtime_factory=_mk_uc2_rl,
        branch_factory=_branch_uc2_rl,
        family="learned",
        bundle=uc2_roam_bundle,
        deterministic=True,
        role="operational",
        observation="UC2ObservationBuilder (313 current-state features + 5 action masks)",
        at_conflict="Selects neural actions from current train and mission state, then checks the joint movement with ROAM before human overrides.",
        provenance="Verified native planner demonstrations, declared safe corrections, user-command recovery and distillation of the UC2 scenario specialists into one scenario-blind UC2-track model; joint ROAM adapted from the MIT ECML starter kit.",
        licence="MIT (ECML starter-kit network/observation code); bundled trained weights.",
        grounding="One model per infrastructure, blind to the scenario identity, with native faults and fractional speeds; independent variation results are reported separately.",
    ),
    "pf_ch_rl": PolicySpec(
        id="pf_ch_rl",
        label="PF-CH RL (trained demos)",
        description="A trained PPO actor specialised for the published PF-CH demos; no PP fallback.",
        is_default=False,
        show_in_ui=pf_ch_bundle.available() and importlib.util.find_spec("torch") is not None,
        supports_scenarios=False,
        runtime_factory=_mk_pf_ch_rl,
        branch_factory=_branch_pf_ch_rl,
        family="learned",
        bundle=pf_ch_bundle,
        deterministic=True,
        role="operational",
        observation="PFChObservationBuilder (272 features + 5 action masks)",
        at_conflict="Selects a masked action from the trained network; reliability on unseen timetables is not established.",
        provenance="PP demonstrations, imitation warm start and PPO; specialised for PF-CH demo fixtures.",
        licence="MIT (ECML starter-kit network/observation code); bundled trained weights.",
        grounding="Verified PF-CH demo specialist, not a generally superior or optimal dispatcher.",
    ),
    "deadlock_avoidance": PolicySpec(
        id="deadlock_avoidance",
        label="DLA (Default)",
        description="Avoids deadlocks proactively by checking opponent paths.",
        is_default=True,
        show_in_ui=True,
        supports_scenarios=True,
        runtime_factory=_mk_deadlock,
        branch_factory=DeadLockAvoidancePolicy,
        family="rule-based",
        deterministic=True,
        role="operational",
        observation="FullEnvObservation",
        at_conflict=(
            "Looks ahead along opponent shortest paths and holds a train back rather than letting it enter a section that would deadlock. The only base policy that reasons about other trains at all."
        ),
        provenance=(
            "flatland-baselines (deadlock_avoidance_heuristic), adapted to the local Policy base class."
        ),
        grounding=(
            "Flatland 3 Challenge baseline — the standard reference heuristic for deadlock-free operation."
        ),
    ),
    "shortest_path": PolicySpec(
        id="shortest_path",
        label="Shortest Path",
        description="Each agent picks the action that minimises distance to its target.",
        is_default=False,
        show_in_ui=True,
        supports_scenarios=True,
        runtime_factory=_mk_shortest,
        branch_factory=ShortestPathPolicy,
        family="rule-based",
        deterministic=True,
        role="baseline",
        observation="DummyObservationBuilder",
        at_conflict=(
            "Nothing. Each train minimises its own distance to target and ignores the others, so contention turns into a deadlock. That is what makes it the useful contrast to DLA."
        ),
        provenance=(
            "Flatland baseline heuristic; reads env.distance_map directly."
        ),
        grounding=(
            "The canonical single-agent-optimal, multi-agent-naive baseline."
        ),
    ),
    "random": PolicySpec(
        id="random",
        label="Random",
        description="Picks a random valid action per agent.",
        is_default=False,
        show_in_ui=True,
        supports_scenarios=True,
        runtime_factory=_mk_random,
        branch_factory=RandomPolicy,
        family="rule-based",
        deterministic=False,
        role="baseline",
        observation="DummyObservationBuilder",
        at_conflict=(
            "Nothing — actions are drawn uniformly from the valid set."
        ),
        provenance=(
            "Flatland baseline."
        ),
        grounding=(
            "Lower bound / control condition: any algorithm worth running must beat it."
        ),
    ),
    "forward_only": PolicySpec(
        id="forward_only",
        label="Forward Only",
        description="Always MOVE_FORWARD; ignores switches.",
        is_default=False,
        show_in_ui=True,
        supports_scenarios=False,
        runtime_factory=_mk_forward,
        branch_factory=ForwardOnlyPolicy,
        family="rule-based",
        deterministic=True,
        role="diagnostic",
        observation="DummyObservationBuilder",
        at_conflict=(
            "Nothing, and it ignores switches too — every train drives straight until the environment stops it."
        ),
        provenance=(
            "Flatland baseline."
        ),
        grounding=(
            "Diagnostic: isolates what the rail topology alone forces, with no routing decision involved."
        ),
    ),
    "do_nothing": PolicySpec(
        id="do_nothing",
        label="Do Nothing",
        description="All agents stay still (DO_NOTHING).",
        is_default=False,
        show_in_ui=False,
        supports_scenarios=False,
        runtime_factory=_mk_do_nothing,
        branch_factory=DoNothingPolicy,
        family="rule-based",
        deterministic=True,
        role="diagnostic",
        observation="DummyObservationBuilder",
        at_conflict=(
            "Nothing happens at all — every train holds."
        ),
        provenance=(
            "Flatland baseline."
        ),
        grounding=(
            "Diagnostic floor: the run where the AI contributes nothing, used to check the harness itself moves nothing."
        ),
    ),
    # Plans once per env (seconds, not per-step), so what-if branching —
    # which forks envs freely — stays off here. Director-mode rollouts
    # still follow the committed plan on forks via the model-free
    # `goal_directed_policy.director_replay_factory` (see overrides/hmi).
    "goal_directed": PolicySpec(
        id="goal_directed",
        label="Director Planner",
        description=(
            "Plans all trains with the weighted model-guided search "
            "(punctuality / connections / stability), then drives the plan."
        ),
        is_default=False,
        show_in_ui=True,
        supports_scenarios=False,
        runtime_factory=_mk_goal_directed,
        branch_factory=GoalDirectedPolicy,
        family="hybrid",
        deterministic=True,
        role="operational",
        observation="DummyObservationBuilder",
        at_conflict=(
            "Plans all trains up front against weighted goals (punctuality / connections / stability), then drives the plan. A malfunction of consequence — or a weight change mid-run — triggers a residual re-plan, spliced in only when it out-scores continuing the committed plan. A train it cannot route holds rather than guessing."
        ),
        provenance=(
            "Own implementation. Optional torch checkpoints (evaluator / connection model); without them it falls back to plan_avoiding_overlaps and records that in the plan info — degraded, never broken."
        ),
        licence="Own implementation",
        grounding=(
            "Director mode (WP 3.4): the human steers by goal weights, the planner re-plans against them."
        ),
    ),
    # The first learned policy (docs/plans/marl-lab-plan.md, step 1). Offered
    # everywhere so the human can work with it in all three modes; it is a
    # practice partner, not the default. Measured on the project scenarios it
    # does well on its own ECML topology and short PF-CH approaches, and
    # deadlocks like Shortest Path on the corridors and Olten — that gap is
    # what the lab's training steps are for.
    "learned_ppo": PolicySpec(
        id="learned_ppo",
        label="Learned PPO (pretrained)",
        description=(
            "A multi-agent RL policy: one network shared by all trains, trained with PPO "
            "for the Flatland challenge 2026. Greedy, so the same state gives the same actions."
        ),
        is_default=False,
        show_in_ui=_LEARNED_PPO_AVAILABLE,
        # Off on purpose: scenario_policy_factories() feeds every session's
        # what-if scenarios (and so the recommendations) from this flag, with or
        # without show_in_ui. Adding a PPO branch to all sessions would change
        # every mode's recommendations, and crash where torch is missing.
        supports_scenarios=False,
        runtime_factory=_mk_learned_ppo,
        branch_factory=_mk_learned_ppo_branch,
        family="learned",
        deterministic=True,
        role="baseline",
        observation="FastTreeObs (36 features + action mask, built by the policy itself)",
        at_conflict=(
            "Nothing explicit: it sees opposing and same-direction trains a few branches ahead "
            "and learned when to stop. Off the topology it was trained on, it deadlocks on "
            "single-track corridors."
        ),
        provenance=(
            "Flatland challenge 2026 starter kit (flatland-association): pretrained checkpoint, observation "
            "builder and network, vendored in app/policies/learned/."
        ),
        licence="MIT (Flatland challenge 2026 starter kit)",
        grounding=(
            "Flatland challenge 2026 (Real-World Baselines, RL track) starter policy. "
            "The playground's first learned policy, for practising human-AI collaboration "
            "(docs/plans/marl-lab-plan.md)."
        ),
    ),
    # Only meaningful for a scenario that ships a plan file, so it is hidden
    # by default and enabled per session by `Session.__init__` when the env
    # carries one — otherwise the picker would offer "follow the plan" for
    # environments that have no plan to follow. What-if branching is out for
    # the same reason as the Director planner: a forked env has no plan.
    "plan": PolicySpec(
        id="plan",
        label="Scripted Plan",
        description=(
            "Drives every train along the scenario's premade plan; trains the "
            "plan does not cover, or that the operator overrode, fall back to "
            "deadlock avoidance."
        ),
        is_default=False,
        show_in_ui=False,
        supports_scenarios=False,
        runtime_factory=_mk_plan,
        branch_factory=PlanPolicy,
        family="rule-based",
        deterministic=True,
        role="operational",
        observation="DummyObservationBuilder",
        at_conflict=(
            "Does not resolve conflicts itself: it follows the trainruns it is given, "
            "step by step. A train the plan does not cover, or one the operator "
            "overrode, falls back to deadlock avoidance."
        ),
        provenance="Own implementation (app/policies/plan_policy.py).",
        licence="Own implementation",
        grounding=(
            "Executes premade plans of a scenario, and every course a planner produces: "
            "the plan is the decision, this only carries it out."
        ),
        used_in=(
            "Simulating and accepting PP proposals (/proposals)",
            "Rolling forward the contention strategies pp and priority",
        ),
    ),
}

# ── MARL lab checkpoints (docs/plans/marl-lab-plan.md, step 3) ──────────
# Every backend/lab/checkpoints/<name>.pt is offered as "lab:<name>", with the
# rules of learned_ppo: torch only imported when a session builds the policy,
# show_in_ui only where torch is installed, never in the what-if scenarios.
# Listed on each lookup (one directory glob), so a checkpoint the lab has just
# written appears in the next session without restarting the backend.

def _lab_spec(path: Path) -> PolicySpec:
    meta = lab_checkpoints.read_meta(path)
    kind = meta.get("kind")
    base = Path(meta["base"]).stem if meta.get("base") else None
    if kind == "online":
        how = f"online learning, version {meta.get('version', '?')} (evaluated against the last stable version and DLA)"
    elif kind == "hg-dagger":
        how = f"fine-tuned on {meta.get('interventions', '?')} human interventions (HG-DAgger)"
    elif kind == "pp-bc":
        how = f"behaviour cloning from {meta.get('samples', '?')} validated PP teacher decisions"
    elif kind == "ppo":
        how = f"PPO, {meta.get('iterations', '?')} iterations on {', '.join(meta.get('scenarios') or ['?'])}"
    else:
        how = "trained in the MARL lab"
    if base:
        how += f", from {base}"

    def _runtime(env: RailEnv) -> Policy:
        from app.policies.learned.learned_ppo_policy import LearnedPpoPolicy
        return LearnedPpoPolicy(env, checkpoint=path)

    def _branch() -> Policy:
        from app.policies.learned.learned_ppo_policy import LearnedPpoPolicy
        return LearnedPpoPolicy(checkpoint=path)

    # Label and description name a local file, so they are data rather than
    # UI copy; the frontend falls back to them (no i18n key per checkpoint).
    return PolicySpec(
        id=lab_checkpoints.policy_id(path),
        label=str(meta.get("label") or f"Lab: {path.stem}"),
        description=f"Learned PPO from the MARL lab: {how}. Greedy, same network as Learned PPO.",
        is_default=False,
        # A tour's checkpoint is asked for by id by the tour that trained it
        # (see `selectable_policy_ids`), not offered to everyone.
        show_in_ui=_TORCH_AVAILABLE and (
            not lab_checkpoints.is_tour_checkpoint(path) or lab_checkpoints.tour_checkpoints_visible()
        ),
        supports_scenarios=False,
        runtime_factory=_runtime,
        branch_factory=_branch,
        family="learned",
        deterministic=True,
        role="baseline",
        observation=f"{meta.get('observation_schema', 'FastTreeObs')} ({meta.get('obs_size', 36)} features + action mask)",
        at_conflict=_REGISTRY["learned_ppo"].at_conflict,
        provenance=f"Local checkpoint backend/lab/checkpoints/{path.name}, trained with backend/lab/marl/.",
        licence="Own training; network and observation MIT (Flatland challenge 2026 starter kit)",
        grounding="MARL lab (docs/plans/marl-lab-plan.md): practise with a policy you trained yourself.",
    )


def _lab_specs() -> dict[str, PolicySpec]:
    specs = (_lab_spec(path) for path in lab_checkpoints.list_checkpoints())
    return {spec.id: spec for spec in specs}


def _all_specs() -> dict[str, PolicySpec]:
    return {**_REGISTRY, **_lab_specs()}


# Policies that no session offers unless something about that session unlocks
# them. Keeps `show_in_ui` meaning "offer everywhere" rather than "offer never".
PLAN_POLICY_ID = "plan"


def policy_ids(*, include_hidden: bool = True) -> list[str]:
    return [spec.id for spec in policy_specs(include_hidden=include_hidden)]


def policy_specs(*, include_hidden: bool = True) -> list[PolicySpec]:
    specs = _all_specs().values()
    if include_hidden:
        return list(specs)
    return [spec for spec in specs if spec.show_in_ui]


def selectable_policy_ids(requested: set[str] | None = None) -> set[str]:
    """What a session may enable: every policy offered in the UI, plus a hidden
    lab checkpoint the client names explicitly (the MARL lab tour's own
    `lab:tour-…` model), where torch is there to run it."""
    available = {spec.id for spec in policy_specs(include_hidden=True) if spec.show_in_ui}
    if _TORCH_AVAILABLE:
        available |= {pid for pid in (requested or set()) if lab_checkpoints.path_for_policy_id(pid) is not None}
    return available


def get_policy_spec(policy_id: str) -> PolicySpec | None:
    spec = _REGISTRY.get(policy_id)
    path = lab_checkpoints.path_for_policy_id(policy_id) if spec is None else None
    if path is not None:
        spec = _lab_spec(path)
    return spec


def is_specialist_policy(policy_id: str | None) -> bool:
    """Whether `policy_id` is a specialist (`PolicySpec.bundle`); unknown ids are not."""
    spec = _REGISTRY.get(policy_id) if policy_id else None
    return spec is not None and spec.specialist


def create_runtime_policy(policy_id: str, env: RailEnv) -> Policy:
    spec = get_policy_spec(policy_id)
    if spec is None:
        raise KeyError(policy_id)
    policy = spec.runtime_factory(env)
    policy.reset(env)
    return policy


def driving_policy_id(policy_id: str, env: RailEnv) -> str:
    """What actually drives a live step or play requested with `policy_id`.

    After the operator accepted an AI plan (`plan_policy.accept_trainrun_plan`),
    a request for an ordinary dispatching policy keeps following that plan: the
    client may pin its policy on every request (the study conditions do), and the
    accepted course must not be dropped by the next step. RL drivers are left
    alone; they never follow trainruns.
    """
    from app.policies.plan_policy import plan_accepted

    if policy_id != PLAN_POLICY_ID and not is_specialist_policy(policy_id) and plan_accepted(env):
        return PLAN_POLICY_ID
    return policy_id


def create_driving_policy(policy_id: str, env: RailEnv, factory=None) -> tuple[str, Policy]:
    """`(effective id, policy)` for a live step or play; see `driving_policy_id`.

    Following an accepted plan, the requested policy drives the trains that are
    not on it (overridden by the operator, or not covered). `factory` builds the
    requested policy (default `create_runtime_policy`; callers pass their own seam).
    """
    factory = factory or create_runtime_policy
    effective = driving_policy_id(policy_id, env)
    if effective == policy_id:
        return policy_id, factory(policy_id, env)
    fallback = factory(policy_id, env)
    policy = PlanPolicy(env, trainruns_from_env(env), fallback=fallback)
    policy.reset(env)
    return effective, policy


def scenario_policy_factories() -> dict[str, PolicyBranchFactory]:
    return {
        spec.id: spec.branch_factory
        for spec in _REGISTRY.values()
        if spec.supports_scenarios
    }
