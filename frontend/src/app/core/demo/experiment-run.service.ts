import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { SessionStore } from '../session.store';
import { AgentDTO } from '../models';
import { LanguageService } from '../i18n/language.service';
import { InteractionLogService } from '../interaction-log/interaction-log.service';
import {
  ExperimentQuestionnaire,
  buildExperimentRunRecord,
  experimentRunRecordFileName,
} from '../interaction-log/experiment-run-record';
import { shiftDecisionsFrom, shiftKpis } from '../shift-review';
import { LegFinishReason, ShiftRecord, TourContextService } from './tour-context.service';
import { TourGuideService } from './tour-guide.service';
import { ExperimentLeg, StudyCondition, conditionId, hasFinishConfirm, hasShiftSummary, hasFinalSurvey } from './study-conditions';

/**
 * Where a guided condition's run stands (docs/plans/experiment-workflow.md §5).
 * The intro card of a leg is the store's `demoIntroPending`, and the leg index
 * is the store's `demoStepIndex`; this keeps only what the store does not.
 */
export type ExperimentPhase = 'briefing' | 'running' | 'legSurvey' | 'review' | 'finalSurvey' | 'done';

/** What survives a reload (§5.3). */
export interface ExperimentRunState {
  conditionId: string;
  experimentRunId: string;
  startedAt: number;
  phase: ExperimentPhase;
  legIndex: number;
  legStartedAt: number;
  shiftHistory: ShiftRecord[];
  questionnaires: ExperimentQuestionnaire[];
  resumedAt: number[];
}

export const EXPERIMENT_RUN_STORAGE_KEY = 'flatland_experiment_run_v1';

/** What a submitted questionnaire hands over (`surveyRecord()`). */
export interface SubmittedQuestionnaire {
  surveyId: string;
  answers: Record<string, unknown>;
  scores: Record<string, Record<string, number | null>>;
  submittedAt: string;
}

/**
 * Runs one guided condition: one leg after the other on a fresh session each,
 * the leg questionnaires, the Schichtbilanz after the last leg, the final
 * questionnaire, and the saved record. The AppComponent starts sessions and
 * opens screens; this service decides what comes next and keeps the record.
 */
/** A new run id, shared by every session of one guided condition or tour run. */
export function newExperimentRunId(): string {
  return `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

@Injectable({ providedIn: 'root' })
export class ExperimentRunService {
  private readonly store = inject(SessionStore);
  private readonly tourContext = inject(TourContextService);
  private readonly guide = inject(TourGuideService);
  private readonly interactionLog = inject(InteractionLogService);
  private readonly i18n = inject(LanguageService);

  readonly condition = signal<StudyCondition | null>(null);
  readonly phase = signal<ExperimentPhase>('running');
  readonly experimentRunId = signal<string | null>(null);
  /** A questionnaire is open for the current phase and not yet submitted. */
  readonly questionnaireOpen = signal(false);

  private startedAt = 0;
  /** When the current run started (epoch ms; kept across a resume). */
  runStartedAt(): number {
    return this.startedAt;
  }
  private legStartedAt = 0;
  /** The trains seen broken down in the current session: the leg's KPI
   *  `malfunctions` counts these, not the trains broken down at the end of the
   *  leg, which was almost always 0 (plan-b-log-findings.md §4.4). */
  private brokeDown: { sessionId: string | null; handles: Set<number> } = { sessionId: null, handles: new Set() };
  private readonly _watchBreakdowns = effect(() => {
    const sessionId = this.store.session()?.id ?? null;
    const agents = this.store.agents();
    if (sessionId !== this.brokeDown.sessionId) this.brokeDown = { sessionId, handles: new Set() };
    for (const a of agents) if (a.is_malfunctioning || (a.malfunction_remaining ?? 0) > 0) this.brokeDown.handles.add(a.handle);
  });
  private questionnaires: ExperimentQuestionnaire[] = [];
  private resumedAt: number[] = [];

  readonly active = computed(() => this.condition() !== null);
  readonly legs = computed<ExperimentLeg[]>(() => this.condition()?.legs ?? []);
  readonly legCount = computed(() => this.legs().length);
  readonly legIndex = computed(() => this.store.demoStepIndex());
  readonly currentLeg = computed<ExperimentLeg | null>(() => this.legs()[this.legIndex()] ?? null);
  readonly isLast = computed(() => this.legIndex() >= this.legCount() - 1);
  /** Legs after the current one, before the Schichtbilanz (or the final questionnaire). */
  readonly legsLeft = computed(() => Math.max(0, this.legCount() - this.legIndex() - 1));
  readonly hasLegSurvey = computed(() => (this.condition()?.legSurveyParts?.length ?? 0) > 0);
  /** The Schichtbilanz comes after the last leg; a condition can leave it out (#174). */
  readonly hasShiftSummary = computed(() => hasShiftSummary(this.condition()));
  /** A final questionnaire follows; a tutorial has none (`surveyParts: []`). */
  readonly hasFinalSurvey = computed(() => hasFinalSurvey(this.condition()));
  /** A hand-made finish asks "Aktuelles Szenario abschliessen?" first (#180). */
  readonly hasFinishConfirm = computed(() => hasFinishConfirm(this.condition()));
  /** How often the finish dialog was closed without "Ja" in the current leg.
   *  Not persisted: a resumed leg restarts on a fresh session. */
  private finishConfirmBacks = 0;
  /** The current leg's finish dialog was answered with "Ja". */
  private finishConfirmYesGiven = false;
  /** The stepper and the guide's outer level show from two legs on. */
  readonly multiLeg = computed(() => this.legCount() > 1);
  /** With several legs the guide strip is a leg's subtree, so it shows only
   *  while a leg runs: not in the briefing, the questionnaires or the Schichtbilanz. */
  readonly guideVisible = computed(() => !this.multiLeg() || this.phase() === 'running');

  /** The questionnaire the current phase asks for. */
  readonly surveyParts = computed<readonly string[] | null>(() => {
    const c = this.condition();
    if (!c) return null;
    return this.phase() === 'legSurvey' ? c.legSurveyParts ?? null : c.surveyParts;
  });

  /** "⟨name⟩ (k/N)" for the leg at `index`, or "Szenario k/N" where names are hidden
   *  (docs/plans/hide-scenario-bar.md §4.3). */
  legLabel(index: number): string {
    const leg = this.legs()[index];
    if (!leg) return '';
    return this.tourContext.legLabel(leg, index, this.legCount());
  }

  readonly currentLegLabel = computed(() => {
    this.i18n.lang();
    return this.active() ? this.legLabel(this.legIndex()) : '';
  });

  /** The condition's name for participants (footer, picker). */
  conditionName(c: StudyCondition): string {
    return c.labelKey ? this.i18n.t(c.labelKey, undefined, c.label) : c.label;
  }

  /** What the toolbar's finish button says during a run: where it leads. */
  readonly finishLabel = computed<string | null>(() => {
    this.i18n.lang();
    if (!this.active()) return null;
    switch (this.phase()) {
      case 'running':
        if (this.hasLegSurvey()) return this.i18n.t('experimentRun.finish.toQuestionnaire');
        if (this.isLast()) {
          if (this.hasShiftSummary()) return this.i18n.t('experimentRun.finish.toReview');
          return this.i18n.t(this.hasFinalSurvey() ? 'experimentRun.finish.toQuestionnaire' : 'experimentRun.finish.complete');
        }
        return this.i18n.t('experimentRun.finish.toLeg', { next: this.legLabel(this.legIndex() + 1) });
      case 'legSurvey':
        return this.i18n.t('experimentRun.finish.toQuestionnaire');
      case 'review':
        return this.i18n.t(this.hasFinalSurvey() ? 'experimentRun.finish.toFinalSurvey' : 'experimentRun.finish.complete');
      case 'finalSurvey':
        // Without the Schichtbilanz the way back to a closed questionnaire is
        // this button (#174); with it, the Schichtbilanz's own button.
        return this.hasShiftSummary() ? null : this.i18n.t('experimentRun.finish.toFinalSurvey');
      default:
        return null;
    }
  });

  // ── Lifecycle ────────────────────────────────────────────────────────────

  /** A new run of `condition`. `withBriefing`: its briefing has an opening page. */
  start(condition: StudyCondition, withBriefing: boolean): void {
    this.condition.set(condition);
    this.experimentRunId.set(newExperimentRunId());
    this.startedAt = Date.now();
    this.legStartedAt = this.startedAt;
    this.finishConfirmBacks = 0;
    this.finishConfirmYesGiven = false;
    this.questionnaires = [];
    this.resumedAt = [];
    this.questionnaireOpen.set(false);
    this.phase.set(withBriefing ? 'briefing' : 'running');
    this.persist();
  }

  /** Continue an interrupted run (§5.3): the caller starts the leg's session. */
  resume(condition: StudyCondition, state: ExperimentRunState): void {
    this.condition.set(condition);
    this.experimentRunId.set(state.experimentRunId);
    this.startedAt = state.startedAt;
    this.legStartedAt = Date.now();
    this.questionnaires = [...state.questionnaires];
    this.resumedAt = [...state.resumedAt, Date.now()];
    this.questionnaireOpen.set(false);
    // A break inside a questionnaire comes back to that questionnaire; a break
    // in the briefing, a leg or the review restarts the leg on a fresh session.
    // The briefing is not shown twice.
    this.phase.set(this.resumesInQuestionnaire(state) ? state.phase : 'running');
    this.persist();
  }

  /** A run broken off in a questionnaire resumes in it, not in its leg (finding 12 of
   *  docs/plans/remove-shift-summary.md). */
  resumesInQuestionnaire(state: ExperimentRunState): boolean {
    return state.phase === 'legSurvey' || state.phase === 'finalSurvey';
  }

  /** What the run adds to the record of the session that starts now; `RunContext`'s run fields. */
  runContext(): { experimentRunId: string | null; legId: string | null; legIndex: number; shiftSummary: boolean; finishConfirm: boolean } {
    return {
      experimentRunId: this.experimentRunId(),
      legId: this.currentLeg()?.id ?? null,
      legIndex: this.legIndex(),
      shiftSummary: this.hasShiftSummary(),
      finishConfirm: this.hasFinishConfirm(),
    };
  }

  briefingDone(): void {
    if (this.phase() !== 'briefing') return;
    this.phase.set('running');
    this.persist();
  }

  /** Trains that broke down during the leg's session, the ones broken down now included. */
  private malfunctionsThisLeg(sessionId: string | null | undefined, agents: readonly AgentDTO[]): number {
    const handles = new Set(this.brokeDown.sessionId === (sessionId ?? null) ? this.brokeDown.handles : []);
    for (const a of agents) if (a.is_malfunctioning || (a.malfunction_remaining ?? 0) > 0) handles.add(a.handle);
    return handles.size;
  }

  /** A leg's session was started. */
  legStarted(): void {
    this.legStartedAt = Date.now();
    this.finishConfirmBacks = 0;
    this.finishConfirmYesGiven = false;
    this.persist();
  }

  setPhase(phase: ExperimentPhase): void {
    this.phase.set(phase);
    this.persist();
  }

  /** The finish dialog was closed without "Ja" (Zurück, Escape, backdrop). */
  finishConfirmBack(): void {
    this.finishConfirmBacks++;
  }

  /** The finish dialog was answered with "Ja"; the leg finishes next. */
  finishConfirmYes(): void {
    this.finishConfirmYesGiven = true;
  }

  /** Record the current leg as finished and log it. Safe to call twice. */
  finishLeg(reason: LegFinishReason): void {
    const leg = this.currentLeg();
    if (!leg) return;
    const sessionId = this.store.session()?.id ?? null;
    const done = this.tourContext.shiftHistory().find((s) => s.sessionId === sessionId && s.finishedAt);
    if (done && reason !== 'aborted') return;
    // The leg is over: it does not play on behind its questionnaire.
    if (this.store.playing()) this.store.pause();
    const agents = this.store.agents();
    // With the reasons, reflections and events, for the Schichtbilanz's overview
    // (docs/plans/plan-b-control-group.md §4.5): "Szenario abschliessen" waits
    // for open reflections, so they are complete here.
    const decisions = shiftDecisionsFrom(this.store.decisionLog());
    const finishedAt = Date.now();
    const runError = this.store.runError();
    // From the dialog itself, not from the reason: a `clicked` finish can also
    // come without it (a resume into a questionnaire).
    const finishConfirm = this.hasFinishConfirm() ? { confirmed: this.finishConfirmYesGiven, backs: this.finishConfirmBacks } : null;
    this.tourContext.recordShift({
      leg: this.legIndex(),
      sessionId,
      played: null,
      decisions,
      rules: this.store
        .decisionLog()
        .filter((e) => e.hypothesisResponse === 'yes' && e.preferenceHypothesis)
        .map((e) => e.preferenceHypothesis as string),
      ruleApplied: null,
      legId: leg.id,
      kpis: { ...shiftKpis(agents), malfunctions: this.malfunctionsThisLeg(sessionId, agents) },
      interventions: decisions.length,
      finishReason: reason,
      startedAt: this.legStartedAt,
      finishedAt,
      guideDone: [...this.guide.done()],
      ...(runError ? { runError } : {}),
      ...(finishConfirm ? { finishConfirm } : {}),
    });
    this.interactionLog.noteLegFinished({
      legId: leg.id,
      legIndex: this.legIndex(),
      reason,
      elapsedWallMs: finishedAt - this.legStartedAt,
      elapsedSteps: this.store.elapsedSteps(),
      episodeDone: this.store.episodeDone(),
      ...(runError ? { runError } : {}),
      ...(finishConfirm ? { finishConfirm } : {}),
    });
    this.persist();
  }

  questionnaireOpened(): void {
    this.questionnaireOpen.set(true);
  }

  completeQuestionnaire(submitted: SubmittedQuestionnaire): void {
    const afterLegId = this.phase() === 'legSurvey' ? this.currentLeg()?.id ?? null : null;
    const lang = this.i18n.lang();
    this.questionnaires = [
      ...this.questionnaires,
      {
        afterLegId,
        surveyId: submitted.surveyId,
        answers: submitted.answers,
        scores: submitted.scores,
        submittedAt: submitted.submittedAt,
        lang,
      },
    ];
    this.interactionLog.noteQuestionnaire({
      surveyId: submitted.surveyId,
      answers: submitted.answers,
      submittedAt: Date.parse(submitted.submittedAt) || null,
      lang,
      afterLegId,
    });
    this.questionnaireOpen.set(false);
    this.persist();
  }

  /** The questionnaire of the current phase has been submitted. */
  questionnaireDone(): boolean {
    const afterLegId = this.phase() === 'legSurvey' ? this.currentLeg()?.id ?? null : null;
    if (this.phase() === 'legSurvey') return this.questionnaires.some((q) => q.afterLegId === afterLegId && q.afterLegId !== null);
    return this.questionnaires.some((q) => q.afterLegId === null);
  }

  /** Save the record (download) and end the run: 'done' shows the thank-you page. */
  finish(status: 'completed' | 'aborted' = 'completed'): void {
    const c = this.condition();
    const runId = this.experimentRunId();
    if (!c || !runId) return;
    this.interactionLog.autosave();
    const header = this.interactionLog.header();
    const record = buildExperimentRunRecord(
      {
        experimentRunId: runId,
        conditionId: conditionId(c),
        conditionLabel: c.label,
        startedAt: this.startedAt,
        endedAt: Date.now(),
        status,
        resumedAt: this.resumedAt,
        appVersion: header?.appVersion ?? null,
        backendVersion: header?.backendVersion ?? this.interactionLog.backendVersion(),
        legs: this.tourContext.shiftHistory().filter((s) => !!s.legId),
        questionnaires: this.questionnaires,
      },
      (sid) => this.interactionLog.recordFor(sid),
    );
    void this.interactionLog.downloadRunRecord(experimentRunRecordFileName(record), record);
    this.clearPersisted();
    if (status === 'completed') {
      this.phase.set('done');
    } else {
      this.reset();
    }
  }

  /** The experimenter left the run: save what there is (§5.1). */
  abort(): void {
    if (!this.active() || this.phase() === 'done') {
      this.reset();
      return;
    }
    if (this.phase() === 'running' && this.store.session()) this.finishLeg('aborted');
    this.finish('aborted');
  }

  reset(): void {
    this.condition.set(null);
    this.experimentRunId.set(null);
    this.phase.set('running');
    this.questionnaireOpen.set(false);
    this.questionnaires = [];
    this.resumedAt = [];
  }

  // ── Persistence (§5.3) ───────────────────────────────────────────────────

  private persist(): void {
    const c = this.condition();
    const runId = this.experimentRunId();
    if (!c || !runId || this.phase() === 'done') return;
    const state: ExperimentRunState = {
      conditionId: conditionId(c),
      experimentRunId: runId,
      startedAt: this.startedAt,
      phase: this.phase(),
      legIndex: this.legIndex(),
      legStartedAt: this.legStartedAt,
      shiftHistory: this.tourContext.shiftHistory(),
      questionnaires: this.questionnaires,
      resumedAt: this.resumedAt,
    };
    try {
      localStorage.setItem(EXPERIMENT_RUN_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Quota or private mode: the run goes on, only a reload would lose it.
    }
  }

  /** An interrupted run in this browser, if any. */
  readPersisted(): ExperimentRunState | null {
    try {
      const raw = localStorage.getItem(EXPERIMENT_RUN_STORAGE_KEY);
      const state = raw ? (JSON.parse(raw) as ExperimentRunState) : null;
      return state && typeof state.conditionId === 'string' && typeof state.legIndex === 'number' ? state : null;
    } catch {
      return null;
    }
  }

  clearPersisted(): void {
    try {
      localStorage.removeItem(EXPERIMENT_RUN_STORAGE_KEY);
    } catch {
      // localStorage unavailable.
    }
  }
}
