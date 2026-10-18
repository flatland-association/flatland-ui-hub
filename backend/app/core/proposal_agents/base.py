"""Proposal-agent seam — the "KI" column of Plan / KI / Mensch.

A proposal agent answers "how would you run the trains from here?" with one or
more courses. It only **proposes**: the API simulates every course with the
same branch runner and scores it with the same figures as the plan and the
operator's choice, so no agent grades its own work and a new agent cannot
change how the comparison reads.

Engines behind this seam (plan: docs/plans/proposal-agents-roadmap.md):
  - Stage 2: Prioritized Planning replans over priority orders — built
    (`pp_replan`).
  - Stage 3: learning agents (MARL policies) — planned. They plug in here
    without touching the API or the `proposal-compare` widget.

This is the sibling of the tactical `InterventionRecommender` seam
(`app/core/recommenders`): that one assesses who is affected, this one proposes
what to do about it.
"""
from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Dict, List, Optional, Sequence, Tuple

from flatland.envs.rail_env import RailEnv
from flatland.envs.rail_trainrun_data_structures import TrainrunDict

from app.core.catalog_meta import CatalogMeta


@dataclass(frozen=True)
class Proposal:
    """One proposed course for the trains not yet arrived.

    ``trainruns`` is followed by `PlanPolicy`, both when the course is simulated
    and when the operator accepts it. ``priority`` is the order of trains the
    course gives way to — shown to the operator and sent back on accept, where
    `ProposalAgent.resolve` re-derives the same course from the then-current env.
    """

    priority: Tuple[int, ...]
    trainruns: TrainrunDict
    candidate_id: str | None = None
    intervention: dict | None = None


class ProposalAgent(CatalogMeta, ABC):
    """Proposes courses for the current env state.

    The `CatalogMeta` fields describe the agent in the Algorithm Gallery.
    """

    #: stable id; also the ``source`` of the ``ai`` variants in `/proposals`
    id: str = "base"
    #: short human label
    label: str = "Base"
    #: one-line description
    description: str = ""
    #: whether the agent's courses keep the operator's standing overrides on the
    #: other trains (only the selected train's own decision is up for change).
    #: False: a course answers for every train, and accepting it clears them all.
    respects_overrides: bool = False

    def forecast_horizon(self, env: RailEnv) -> int:
        """How many steps every course is simulated, the plan's and the operator's included.

        Bounded by default, so an ordinary forecast stays cheap: the rest of the
        episode, at least 50 and at most 250 steps (200 without a limit).
        """
        elapsed = int(getattr(env, "_elapsed_steps", 0) or 0)
        max_ep = int(getattr(env, "_max_episode_steps", 0) or 0)
        return min(max(50, max_ep - elapsed) if max_ep else 200, 250)

    def available(self, env: RailEnv) -> bool:
        """Whether this agent can propose for `env` (e.g. a model bound to its fixtures)."""
        return True

    def propose_for(self, env: RailEnv, handle: int,
                    overrides: Optional[Dict[int, int]] = None) -> List[Proposal]:
        """Handle-aware seam; existing priority-order agents stay compatible.

        ``overrides`` are the standing overrides a course must keep (see
        `respects_overrides`): the other trains' only, the selected train's own
        is dropped by the caller. Agents that don't respect them ignore it.
        """
        return self.propose(env)

    def resolve_for(
        self, env: RailEnv, priority: Sequence[int], handle: int,
        candidate_id: str | None = None, overrides: Optional[Dict[int, int]] = None,
    ) -> Optional[TrainrunDict]:
        """Legacy resolution; exact preview acceptance can cache the course."""
        return self.resolve(env, priority)

    @abstractmethod
    def propose(self, env: RailEnv) -> List[Proposal]:
        """Distinct proposals for the current state, in no particular order.

        Empty when the agent has nothing to offer (no trains left, or no
        feasible course). Ranking is the caller's job.
        """
        raise NotImplementedError

    @abstractmethod
    def resolve(self, env: RailEnv, priority: Sequence[int]) -> Optional[TrainrunDict]:
        """The course for ``priority`` from the current state, for accepting it.

        ``None`` when no feasible course exists from here any more.
        """
        raise NotImplementedError
