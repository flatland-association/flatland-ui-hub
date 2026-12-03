"""Specialist actor checks and actor-switch transactions; no training runtime.

Which policies are specialists is the registry's (`PolicySpec.bundle`). The
worker, the playback telemetry and the stop signal are `dispatcher_driver`'s;
the lock is the session's one `command_lock`.
"""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import HTTPException

from app.core.dispatcher_driver import broadcast_playback, request_stop
from app.core.play_manager import play_manager
from app.policies.registry import get_policy_spec, is_specialist_policy

__all__ = ["actor_transaction", "command_transaction", "is_specialist_policy", "preflight_policy"]


def preflight_policy(env, policy_id: str) -> None:
    spec = get_policy_spec(policy_id)
    bundle = spec.bundle if spec is not None else None
    if bundle is None:
        return
    error = bundle.compatibility_error(env)
    if error is not None:
        raise HTTPException(400, error)
    try:
        bundle.verify_bundle()
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc


def involves_specialist(session, requested: str | None = None) -> bool:
    """Whether the session's actor, its playing actor or `requested` is a specialist."""
    previous = play_manager.get(session.id)
    return any(is_specialist_policy(policy) for policy in (
        getattr(session, "policy", None), getattr(previous, "policy", None), requested))


@asynccontextmanager
async def command_transaction(session):
    """Hold the session's one `command_lock` for an endpoint's live mutation.

    A synthetic-dispatcher session's middleware already holds it around every
    request (`DispatcherControlMiddleware`); the lock is not reentrant, so the
    endpoint then takes none.
    """
    if getattr(session, "dispatcher", None):
        yield
        return
    async with session.command_lock:
        yield


@asynccontextmanager
async def actor_transaction(session, requested: str):
    """The transaction of a request that may switch the actor (`/play`, `/step`,
    `/policy`), entered once FastAPI validated the request.

    When the requested policy changes a running specialist actor (to or from
    one), the old actor is signalled to stop *before* the wait for the command
    lock, so the inference in flight drops its actions instead of applying them
    after the switch. Yields whether the actor changes; the endpoint stops the
    old play loop under the lock if it has to.

    Human sessions without a specialist pass without the lock, as before (their
    play loop takes it per step). A synthetic-dispatcher session's middleware
    already holds the lock (`DispatcherControlMiddleware`), so this takes none.
    """
    if getattr(session, "dispatcher", None) or not involves_specialist(session, requested):
        yield False
        return
    previous = play_manager.get(session.id)
    actor_change = (previous is not None and requested != previous.policy
                    and (previous.running or getattr(session, "command_busy", False))
                    and any(is_specialist_policy(policy) for policy in (requested, previous.policy)))
    if actor_change:
        request_stop(session)
        await broadcast_playback(session)
    async with command_transaction(session):
        yield actor_change
