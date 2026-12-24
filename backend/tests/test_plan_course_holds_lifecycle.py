"""The trains held when an AI course was taken (`note_course_holds`) belong to
that course: a forecast fork sees them as the live env does, and a new or
reverted plan starts without them (`PlanPolicy._drop_exhausted_course` reads
them to tell a run cut short by a hold from a complete one)."""
from types import SimpleNamespace

from app.core.route_overrides import carry_to_fork
from app.policies.plan_policy import accept_trainrun_plan, note_course_holds, revert_accepted_plan


def _env_with_a_course_taken_while_train_1_was_held():
    env = SimpleNamespace(_accepted_trainrun_plan=True, _trainrun_plan={}, _baseline_trainrun_plan={},
                          _plan_off_plan=set(), _plan_course_routes={})
    note_course_holds(env, {1})
    return env


def test_a_forecast_fork_keeps_the_holds_of_the_course():
    live = _env_with_a_course_taken_while_train_1_was_held()
    fork = SimpleNamespace()
    carry_to_fork(live, fork)
    assert fork._plan_course_holds == {1}
    fork._plan_course_holds.add(2)  # a copy: the fork's run can't change the live env
    assert live._plan_course_holds == {1}


def test_another_accepted_plan_starts_without_the_holds():
    env = _env_with_a_course_taken_while_train_1_was_held()
    accept_trainrun_plan(env, {})  # e.g. the Director's «pp», which notes no holds
    assert env._plan_course_holds == set()


def test_reverting_the_accepted_plan_drops_the_holds():
    env = _env_with_a_course_taken_while_train_1_was_held()
    revert_accepted_plan(env)
    assert env._plan_course_holds == set()
