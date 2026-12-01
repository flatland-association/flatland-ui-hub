"""Per-session memo for the `/hmi/contentions` forecast.

`run_branch(overrides={})` forks and simulates forward to find the conflicts
ahead, so it is too costly to re-run on every poll. The result depends only
on (session_id, current_step) — the env state at that step — so one compute
per step serves every poll within that step. When the env advances, the step
key changes and a fresh compute runs.

Deliberately separate from `scenario_cache`: that cache keys on step +
override hash + KPI weights and stores Scenario/options shapes; contentions
are a different signal (forecast conflicts, not scored scenarios) and a
different invalidation rule (the *predicted* course ignores operator stops by
design; only committed reroutes go in, and `variant` names them, so a new or
dropped route recomputes within the step — docs/plans/plan-b-round2-feedback.md
item 9).
"""
from typing import Any, Dict, List, Optional, Tuple


class ContentionCache:
    def __init__(self):
        # (session_id, step, variant) -> list of contention groups.
        self._cache: Dict[Tuple[str, int, str], List[Any]] = {}

    def get(self, session_id: str, step: int, variant: str = "") -> Optional[List[Any]]:
        return self._cache.get((session_id, step, variant))

    def put(self, session_id: str, step: int, groups: List[Any], variant: str = "") -> None:
        # Drop the session's other entries so the cache holds at most the
        # latest compute per session (one entry each, bounded by session count).
        self._cache = {k: v for k, v in self._cache.items() if k[0] != session_id}
        self._cache[(session_id, step, variant)] = groups

    def clear_session(self, session_id: str) -> None:
        self._cache = {k: v for k, v in self._cache.items() if k[0] != session_id}


contention_cache = ContentionCache()
