import { AgentDTO, SessionInfo } from '../models';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideTranslocoTesting } from '../../testing/transloco-testing';
import { SessionStore } from '../session.store';
import { InteractionLogService } from '../interaction-log/interaction-log.service';
import { ExperimentRunRecord } from '../interaction-log/experiment-run-record';
import { EXPERIMENT_RUN_STORAGE_KEY, ExperimentRunService, newExperimentRunId } from './experiment-run.service';
import { StudyCondition, WAL_FOLLOWER, WAL_SINGLE_TRACK } from './study-conditions';
import { TourContextService } from './tour-context.service';
import { UiConfigService } from '../config/ui-config.service';

const TWO_LEGS: StudyCondition = {
  id: 'spec-2x',
  layoutId: 'preset-colearning-interview',
  mode: 'co-learning',
  label: 'Spec experiment',
  briefingIds: { en: 'colearning-experiment' },
  legSurveyParts: ['nasa-tlx'],
  surveyParts: ['mode'],
  legs: [WAL_SINGLE_TRACK, WAL_FOLLOWER],
};

const ONE_LEG: StudyCondition = { ...TWO_LEGS, id: 'spec-1x', legSurveyParts: undefined, legs: [WAL_SINGLE_TRACK] };

/** Legs on experiment scenarios: named by the scenario's title, no Schichtbilanz. */
const SCENARIO_LEG_A = { id: 'scenario-a', scenarioId: 'scenario-a', disturbanceIds: [], seed: 1 };
const SCENARIO_LEG_B = { id: 'scenario-b', scenarioId: 'scenario-b', disturbanceIds: [], seed: 1 };
const NO_REVIEW: StudyCondition = {
  ...TWO_LEGS, id: 'spec-no-review', legSurveyParts: undefined, shiftSummary: false, legs: [SCENARIO_LEG_A, SCENARIO_LEG_B],
};
const PRESETS = [
  { id: 'scenario-a', name: 'A', title: 'Störung am Einspurabschnitt', description: 'Erster Absatz.\n\n  Zweiter Absatz. \n', image_url: '/session/scenario-presets/scenario-a/image', video_url: '/session/scenario-presets/scenario-a/video', width: 30, height: 30, agents: 2, experiment_only: true },
  { id: 'scenario-b', name: 'B', title: 'Zweite Lage', description: 'Nur einer.', width: 30, height: 30, agents: 2, experiment_only: true },
];

const SUBMITTED = { surveyId: 'post-session', answers: { q1: 3 }, scores: {}, submittedAt: '2026-10-28T10:00:00.000Z' };

/** The run with its legs as demo entries, as AppComponent starts it. */
function begin(run: ExperimentRunService, store: SessionStore, c: StudyCondition, withBriefing = false): void {
  run.start(c, withBriefing);
  store.startDemo(c.legs!.map(() => c.mode), false);
}

describe('ExperimentRunService', () => {
  let run: ExperimentRunService;
  let store: SessionStore;
  let tour: TourContextService;
  let log: InteractionLogService;

  beforeEach(() => {
    localStorage.removeItem(EXPERIMENT_RUN_STORAGE_KEY);
    TestBed.configureTestingModule({
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    run = TestBed.inject(ExperimentRunService);
    store = TestBed.inject(SessionStore);
    tour = TestBed.inject(TourContextService);
    log = TestBed.inject(InteractionLogService);
    spyOn(log, 'downloadRunRecord');
  });

  afterEach(() => localStorage.removeItem(EXPERIMENT_RUN_STORAGE_KEY));

  it('starts with the briefing when the briefing has an opening page, else with the first leg', () => {
    begin(run, store, TWO_LEGS, true);
    expect(run.phase()).toBe('briefing');
    run.briefingDone();
    expect(run.phase()).toBe('running');

    begin(run, store, TWO_LEGS, false);
    expect(run.phase()).toBe('running');
  });

  it('counts legs with the store: index, the current leg, and how many are left', () => {
    begin(run, store, TWO_LEGS);
    expect(run.legIndex()).toBe(0);
    expect(run.currentLeg()).toBe(WAL_SINGLE_TRACK);
    expect(run.legsLeft()).toBe(1);
    expect(run.isLast()).toBeFalse();
    expect(run.multiLeg()).toBeTrue();
    store.advanceDemo();
    expect(run.currentLeg()).toBe(WAL_FOLLOWER);
    expect(run.legsLeft()).toBe(0);
    expect(run.isLast()).toBeTrue();
  });

  it('labels a leg by its name and position', () => {
    begin(run, store, TWO_LEGS);
    expect(run.legLabel(1)).toBe('Walensee follower (2/2)');
    expect(run.currentLegLabel()).toBe(run.legLabel(0));
  });

  it('asks the leg questionnaire after each leg, the final one after the review', () => {
    begin(run, store, TWO_LEGS);
    expect(run.surveyParts()).toEqual(['mode']);
    run.setPhase('legSurvey');
    expect(run.surveyParts()).toEqual(['nasa-tlx']);
    expect(run.questionnaireDone()).toBeFalse();
    run.completeQuestionnaire(SUBMITTED);
    expect(run.questionnaireDone()).toBeTrue();
    run.setPhase('finalSurvey');
    expect(run.questionnaireDone()).toBeFalse();
    run.completeQuestionnaire(SUBMITTED);
    expect(run.questionnaireDone()).toBeTrue();
  });

  it('shows the guide strip with several legs only while a leg runs, with one leg throughout', () => {
    begin(run, store, TWO_LEGS, true);
    expect(run.guideVisible()).toBeFalse();
    run.briefingDone();
    expect(run.guideVisible()).toBeTrue();
    for (const phase of ['legSurvey', 'review', 'finalSurvey', 'done'] as const) {
      run.setPhase(phase);
      expect(run.guideVisible()).withContext(phase).toBeFalse();
    }

    begin(run, store, ONE_LEG);
    run.setPhase('review');
    expect(run.guideVisible()).toBeTrue();
  });

  // docs/plans/plan-b-control-group.md §4.5: what the Schichtbilanz's overview lists.
  it('keeps each decision of a leg with its reason, reflection and events', () => {
    begin(run, store, TWO_LEGS);
    const events = [{ code: 'train.malfunction', title: 'Malfunction', message: 'Train 2 …', params: { train: 2 } }];
    store.decisionLog.set([
      { seq: 1, t: 0, simStep: 31, mode: 'co-learning', handle: 1, accountableOwner: 'human', action: 'hold', aiSuggestion: null, decisionTimeMs: 900,
        rationale: 'Vermeide Deadlock', reflection: { gut: 'fit' }, events },
      { seq: 2, t: 0, simStep: 40, mode: 'co-learning', handle: 2, accountableOwner: 'system', action: 'hold', aiSuggestion: null, decisionTimeMs: null },
    ]);
    run.finishLeg('clicked');
    expect(tour.shiftHistory()[0].decisions).toEqual([
      { handle: 1, action: 'hold', simStep: 31, decisionTimeMs: 900, reason: 'Vermeide Deadlock', reflection: { gut: 'fit' }, events },
    ]);
  });

  it('records a finished leg once, with its id, KPIs and reason', () => {
    begin(run, store, TWO_LEGS);
    run.finishLeg('clicked');
    run.finishLeg('clicked');
    const history = tour.shiftHistory();
    expect(history.length).toBe(1);
    expect(history[0].legId).toBe(WAL_SINGLE_TRACK.id);
    expect(history[0].leg).toBe(0);
    expect(history[0].finishReason).toBe('clicked');
    expect(history[0].kpis).toEqual({ total: 0, arrived: 0, delayed: 0, malfunctions: 0, totalDelay: 0 });
  });

  for (const native of [true, false]) {
    it(`saves completed-train lateness in leg history and exported run (${native ? 'native' : 'legacy'} payload)`, () => {
      begin(run, store, ONE_LEG);
      store.session.set({ id: 'finished-late' } as SessionInfo);
      store.state.set({
        width: 78, height: 8, num_agents: 3, elapsed_steps: 128, max_episode_steps: 240,
        rail_grid: [], rail_tiles: [], episode_done: true,
        agents: [8, 12, 19].map((lateness, handle) => ({
          handle, state: 'DONE', delay: native ? 0 : lateness,
          ...(native ? { accrued_lateness: lateness } : {}),
        } as AgentDTO)),
      });
      run.finishLeg('episodeEnd');
      const expected = { total: 3, arrived: 3, delayed: 3, malfunctions: 0, totalDelay: 39 };
      expect(tour.shiftHistory()[0].kpis).toEqual(expected);
      run.finish('completed');
      const record = (log.downloadRunRecord as jasmine.Spy).calls.mostRecent().args[1] as ExperimentRunRecord;
      expect(record.legs[0].kpis).toEqual(expected);
    });
  }

  it('counts the trains that broke down during the leg, not only at its end', () => {
    begin(run, store, ONE_LEG);
    store.session.set({ id: 'broke-down' } as SessionInfo);
    const at = (step: number, broken: boolean) => store.state.set({
      width: 78, height: 8, num_agents: 2, elapsed_steps: step, max_episode_steps: 180,
      rail_grid: [], rail_tiles: [], episode_done: false,
      agents: [0, 1].map((handle) => ({
        handle, state: 'MOVING', delay: 0,
        is_malfunctioning: broken && handle === 0, malfunction_remaining: broken && handle === 0 ? 5 : 0,
      } as AgentDTO)),
    });
    at(20, true);
    TestBed.tick();
    at(60, false); // the breakdown is over when the leg ends
    TestBed.tick();
    run.finishLeg('clicked');
    expect(tour.shiftHistory()[0].kpis?.malfunctions).toBe(1);
  });

  it('does not carry a breakdown over into the next session', () => {
    begin(run, store, ONE_LEG);
    store.session.set({ id: 'first' } as SessionInfo);
    store.state.set({
      width: 78, height: 8, num_agents: 1, elapsed_steps: 20, max_episode_steps: 180,
      rail_grid: [], rail_tiles: [], episode_done: false,
      agents: [{ handle: 0, state: 'MALFUNCTION', delay: 0, is_malfunctioning: true, malfunction_remaining: 5 } as AgentDTO],
    });
    TestBed.tick();
    store.session.set({ id: 'second' } as SessionInfo);
    store.state.set({
      width: 78, height: 8, num_agents: 1, elapsed_steps: 3, max_episode_steps: 180,
      rail_grid: [], rail_tiles: [], episode_done: false,
      agents: [{ handle: 0, state: 'MOVING', delay: 0 } as AgentDTO],
    });
    TestBed.tick();
    run.finishLeg('clicked');
    expect(tour.shiftHistory()[0].kpis?.malfunctions).toBe(0);
  });

  it('records a run error on the leg, and nothing when there was none', () => {
    const noteLeg = spyOn(log, 'noteLegFinished');
    begin(run, store, TWO_LEGS);
    store.session.set({ id: 's1' } as SessionInfo);
    run.finishLeg('clicked');
    expect(tour.shiftHistory()[0].runError).toBeUndefined();
    expect(noteLeg.calls.mostRecent().args[0]['runError']).toBeUndefined();

    const err = { message: 'boom', simStep: 40, at: 1 };
    begin(run, store, ONE_LEG);
    store.session.set({ id: 's2' } as SessionInfo);
    store.runError.set(err);
    run.finishLeg('clicked');
    expect(tour.shiftHistory().at(-1)!.runError).toEqual(err);
    expect(noteLeg.calls.mostRecent().args[0]['runError']).toEqual(err);
  });

  it('names where the finish button leads', () => {
    begin(run, store, ONE_LEG);
    expect(run.finishLabel()).toBe('Finish scenario → shift summary');
    run.setPhase('review');
    expect(run.finishLabel()).toBe('On to the questionnaire');

    begin(run, store, TWO_LEGS);
    expect(run.finishLabel()).toBe('Finish scenario → questionnaire');
  });

  // docs/plans/plan-b-round2-experiments.md item 5: a tutorial ends with its Schichtbilanz.
  it('leads to "Finish" where the run has no questionnaire', () => {
    begin(run, store, { ...ONE_LEG, surveyParts: [] });
    expect(run.hasFinalSurvey()).toBeFalse();
    expect(run.finishLabel()).toBe('Finish scenario → shift summary');
    run.setPhase('review');
    expect(run.finishLabel()).toBe('Finish');
  });

  // docs/plans/hide-scenario-bar.md §4.3: Plan B names the next scenario by number only.
  it('names the next scenario by number where the condition hides the names', () => {
    const c = { ...TWO_LEGS, legSurveyParts: undefined };
    begin(run, store, c);
    expect(run.finishLabel()).toBe(`Finish scenario → ${run.legLabel(1)}`);
    expect(run.finishLabel()).not.toContain('Scenario 2/2');

    TestBed.inject(UiConfigService).apply({ hidden: ['control.legNames'] });
    expect(run.finishLabel()).toBe('Finish scenario → Scenario 2/2');
    // The footer and the intro card count the scenario the same way.
    expect(run.currentLegLabel()).toBe('Scenario 1/2');
    run.setPhase('legSurvey');
    expect(run.finishLabel()).toBe('Finish scenario → questionnaire');
  });

  it('has the Schichtbilanz unless the condition leaves it out (#174)', () => {
    begin(run, store, ONE_LEG);
    expect(run.hasShiftSummary()).toBeTrue();

    begin(run, store, { ...ONE_LEG, shiftSummary: false });
    expect(run.hasShiftSummary()).toBeFalse();
    // Without leg questionnaire and Schichtbilanz the last leg leads to the final one.
    expect(run.finishLabel()).toBe('Finish scenario → questionnaire');
    // A closed final questionnaire has its way back in the toolbar; with the
    // Schichtbilanz that is its own button.
    run.setPhase('finalSurvey');
    expect(run.finishLabel()).toBe('On to the questionnaire');
    begin(run, store, ONE_LEG);
    run.setPhase('finalSurvey');
    expect(run.finishLabel()).toBeNull();
  });

  // docs/plans/confirm-finish-scenario.md §4.5 (#180).
  it('records the finish dialog on the leg: confirmed with "Ja", the "Zurück"s, nothing when it is off', () => {
    const noteLeg = spyOn(log, 'noteLegFinished');
    begin(run, store, TWO_LEGS);
    expect(run.hasFinishConfirm()).toBeTrue();
    store.session.set({ id: 's1' } as SessionInfo);
    run.finishConfirmBack();
    run.finishConfirmBack();
    run.finishConfirmYes();
    run.finishLeg('clicked');
    expect(tour.shiftHistory()[0].finishConfirm).toEqual({ confirmed: true, backs: 2 });
    expect(noteLeg.calls.mostRecent().args[0]['finishConfirm']).toEqual({ confirmed: true, backs: 2 });

    // The next leg starts from scratch; an end without "Ja" is not confirmed,
    // also when it counts as a click (a resume into a questionnaire).
    store.advanceDemo();
    store.session.set({ id: 's2' } as SessionInfo);
    run.legStarted();
    run.finishLeg('clicked');
    expect(tour.shiftHistory()[1].finishConfirm).toEqual({ confirmed: false, backs: 0 });

    begin(run, store, { ...ONE_LEG, finishConfirm: false });
    expect(run.hasFinishConfirm()).toBeFalse();
    store.session.set({ id: 's3' } as SessionInfo);
    run.finishLeg('clicked');
    expect(tour.shiftHistory().at(-1)!.finishConfirm).toBeUndefined();
    expect(noteLeg.calls.mostRecent().args[0]['finishConfirm']).toBeUndefined();
  });

  it('records a leg ended by its episode as such', () => {
    begin(run, store, NO_REVIEW);
    run.finishLeg('episodeEnd');
    expect(tour.shiftHistory()[0].finishReason).toBe('episodeEnd');
  });

  it('names a leg without a nameKey by its scenario title, else by its id', () => {
    begin(run, store, NO_REVIEW);
    expect(run.legLabel(0)).toBe('scenario-a (1/2)');
    tour.scenarioPresets.set(PRESETS);
    expect(run.legLabel(0)).toBe('Störung am Einspurabschnitt (1/2)');
    expect(run.legLabel(1)).toBe('Zweite Lage (2/2)');
  });

  it('builds a scenario card from the preset: title, paragraphs, image under the API base', () => {
    tour.scenarioPresets.set(PRESETS);
    const card = tour.scenarioCardFor(SCENARIO_LEG_A)!;
    expect(card.title).toBe('Störung am Einspurabschnitt');
    expect(card.paragraphs).toEqual(['Erster Absatz.', 'Zweiter Absatz.']);
    expect(card.imageUrl).toMatch(/\/session\/scenario-presets\/scenario-a\/image$/);
    expect(card.videoUrl).toMatch(/\/session\/scenario-presets\/scenario-a\/video$/);
    expect(tour.scenarioCardFor(SCENARIO_LEG_B)!.imageUrl).toBeNull();
    expect(tour.scenarioCardFor(SCENARIO_LEG_B)!.videoUrl).toBeNull();
    // A leg with its own intro, or a scenario without a title, keeps the mode card.
    expect(tour.scenarioCardFor({ ...SCENARIO_LEG_A, intro: { en: WAL_FOLLOWER.intro!.de! } })).toBeNull();
    expect(tour.scenarioCardFor(WAL_SINGLE_TRACK)).toBeNull();
  });

  it("opens the map on the session's scenario's own column range", () => {
    tour.scenarioPresets.set([
      ...PRESETS,
      { id: 'walensee', name: 'W', width: 191, height: 9, agents: 3, map_focus_cols: [69, 126] },
    ]);
    const session = (id: string) => store.session.set({ id: 's', width: 1, height: 1, num_agents: 1, scenario_preset_id: id } as SessionInfo);
    session('walensee');
    expect(tour.mapFocusCols()).toEqual([69, 126]);
    // A scenario without a range opens whole, whatever the briefing or the leg.
    session('scenario-a');
    expect(tour.mapFocusCols()).toBeNull();
    store.session.set(null);
    expect(tour.mapFocusCols()).toBeNull();
  });

  it('keeps the run in localStorage until it is finished', () => {
    begin(run, store, TWO_LEGS);
    store.advanceDemo();
    run.legStarted();
    const state = run.readPersisted()!;
    expect(state.conditionId).toBe('spec-2x');
    expect(state.legIndex).toBe(1);
    expect(state.experimentRunId).toBe(run.experimentRunId()!);
  });

  it('resumes at the leg it broke off in and logs the break', () => {
    begin(run, store, TWO_LEGS);
    run.setPhase('legSurvey');
    const state = run.readPersisted()!;
    run.reset();
    run.resume(TWO_LEGS, state);
    expect(run.experimentRunId()).toBe(state.experimentRunId);
    expect(run.phase()).toBe('legSurvey');
    expect(run.readPersisted()!.resumedAt.length).toBe(1);
  });

  it('resumes a break in a questionnaire at the questionnaire, any other break at the leg', () => {
    const resumedIn = (phase: 'briefing' | 'running' | 'legSurvey' | 'review' | 'finalSurvey') => {
      begin(run, store, TWO_LEGS);
      run.setPhase(phase);
      const state = run.readPersisted()!;
      run.reset();
      run.resume(TWO_LEGS, state);
      return [run.resumesInQuestionnaire(state), run.phase()];
    };
    expect(resumedIn('briefing')).toEqual([false, 'running']);
    expect(resumedIn('running')).toEqual([false, 'running']);
    expect(resumedIn('legSurvey')).toEqual([true, 'legSurvey']);
    expect(resumedIn('review')).toEqual([false, 'running']);
    expect(resumedIn('finalSurvey')).toEqual([true, 'finalSurvey']);
  });

  it('pauses a leg when it is finished, before its questionnaire', () => {
    begin(run, store, TWO_LEGS);
    store.playing.set(true);
    const pause = spyOn(store, 'pause');
    run.finishLeg('clicked');
    expect(pause).toHaveBeenCalledTimes(1);
    // Finished already: a second click neither records nor pauses again.
    run.finishLeg('clicked');
    expect(pause).toHaveBeenCalledTimes(1);
  });

  it('hands the record its run fields, the Schichtbilanz flag included', () => {
    begin(run, store, { ...TWO_LEGS, shiftSummary: false });
    store.advanceDemo();
    expect(run.runContext()).toEqual({ experimentRunId: run.experimentRunId(), legId: 'wal-follower', legIndex: 1, shiftSummary: false, finishConfirm: true });
    begin(run, store, TWO_LEGS);
    expect(run.runContext().shiftSummary).toBeTrue();
  });

  it('saves one record at the end, then shows the thank-you page', () => {
    begin(run, store, ONE_LEG);
    run.finishLeg('clicked');
    run.setPhase('finalSurvey');
    run.completeQuestionnaire(SUBMITTED);
    run.finish('completed');
    expect(run.phase()).toBe('done');
    expect(run.readPersisted()).toBeNull();
    const [fileName, record] = (log.downloadRunRecord as jasmine.Spy).calls.mostRecent().args as [string, ExperimentRunRecord];
    expect(fileName).toMatch(/^flatland-spec-1x-run-/);
    expect(record.status).toBe('completed');
    expect(record.conditionId).toBe('spec-1x');
    expect(record.legs.map((l) => l.legId)).toEqual([WAL_SINGLE_TRACK.id]);
    expect(record.questionnaires.map((q) => q.afterLegId)).toEqual([null]);
    expect(record.questionnaires[0].lang).toMatch(/^(en|de|fr)$/);
  });

  it('an abort saves what there is, the current leg marked aborted', () => {
    begin(run, store, TWO_LEGS);
    run.abort();
    expect(run.active()).toBeFalse();
    const record = (log.downloadRunRecord as jasmine.Spy).calls.mostRecent().args[1] as ExperimentRunRecord;
    expect(record.status).toBe('aborted');
    expect(record.legs.length).toBe(0); // no session: nothing was played yet
  });

  it('run ids are unique and name their folder safely (tours use the same generator)', () => {
    const a = newExperimentRunId();
    const b = newExperimentRunId();
    expect(a).toMatch(/^run-[a-z0-9]+-[a-z0-9]+$/);
    expect(a).not.toBe(b);
  });
});
