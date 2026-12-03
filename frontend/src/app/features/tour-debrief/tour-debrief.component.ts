import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Output, computed, inject, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { DecisionAction } from '../../core/decision-log';
import { OperatorModelService } from '../../core/operator-model.service';
import { REFLECTION_CASE_LABELS, ReflectionCaseType } from '../../core/reflection-moments';
import { SessionStore } from '../../core/session.store';
import { OverviewLeg, ShiftIntervention, ShiftKpis, buildShiftReview, interventionsFrom, reflectionLines, shiftDecisionsFrom, shiftKpis } from '../../core/shift-review';
import { LanguageService } from '../../core/i18n/language.service';
import { ShiftRecord, TourContextService } from '../../core/demo/tour-context.service';
import { ApiService } from '../../core/api.service';
import { SandboxOutcome } from '../../core/demo/sandbox-replay';
import { TourGuideService } from '../../core/demo/tour-guide.service';
import { ExperimentRunService } from '../../core/demo/experiment-run.service';
import { DEFAULT_SANDBOX_INCIDENT, SandboxCase, SandboxVariant } from '../../core/demo/sandbox-outcomes';
import { SANDBOX_OUTCOMES_BY_INCIDENT } from '../../core/demo/sandbox-outcomes.generated';
import { TrainIdentityService } from '../../core/train-identity.service';
import { LearningRecordsComponent } from '../learning-records/learning-records.component';
import { SandboxReplayComponent } from '../sandbox-replay/sandbox-replay.component';
import { RuleBuilderComponent } from '../rule-builder/rule-builder.component';
import { LabTrainComponent } from '../lab-train/lab-train.component';
import { ReflectionOverviewComponent } from '../reflection-overview/reflection-overview.component';
import { TimeKeyPipe } from '../../core/time-unit/time-unit.service';

/** The sections that are steps of the tour guide (thesis flow 7-9). */
type GuideSection = 'shift-summary' | 'event-simulation' | 'ai-learns';
type DebriefSection = GuideSection | 'rule' | 'compare' | 'lab-train';

/** Titles live in i18n as `tourUi.debrief.section.<id>`. */
const SECTIONS: ReadonlyArray<{ id: GuideSection; n: number }> = [
  { id: 'shift-summary', n: 7 },
  { id: 'event-simulation', n: 8 },
  { id: 'ai-learns', n: 9 },
];

/** The MARL lab tour's training section (docs/plans/marl-lab-tour.md); only
 *  where a briefing lists it. */
const LAB_TRAIN: { id: DebriefSection; n: number } = { id: 'lab-train', n: 1 };

/** After a later shift of a multi-shift tour: this shift next to the earlier ones. */
const COMPARE: { id: DebriefSection; n: number | string } = { id: 'compare', n: 10 };

/** With the playable sandbox: turn the insight into a rule and check it (WP3),
 *  right after the sandbox it is checked against. */
const RULE: { id: DebriefSection; n: number | string } = { id: 'rule', n: '8b' };

/** A decision as the comparison lists it, and the measure it amounts to. */
const MEASURE_OF_ACTION: Record<string, string> = {
  hold: 'hold',
  reroute: 'reroute',
  proceed: 'proceed',
  accept: 'ai',
};

/**
 * Tour debrief — the learning loop after the shift (thesis flow steps 7-9):
 * shift summary, event simulation in the sandbox, what the AI learned.
 *
 * Shown in place of the Director review when the running tour asks for it
 * (`TourBriefing.debrief`). Built on the same pure builder as the Director
 * review (`buildShiftReview`), with the human's per-train interventions in place
 * of Director's goal choices.
 */
@Component({
  selector: 'app-tour-debrief',
  standalone: true,
  imports: [LearningRecordsComponent, SandboxReplayComponent, RuleBuilderComponent, LabTrainComponent, ReflectionOverviewComponent, TranslocoPipe, TimeKeyPipe],
  templateUrl: './tour-debrief.component.html',
  styleUrl: './tour-debrief.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class TourDebriefComponent {
  @Output() finish = new EventEmitter<void>();

  readonly store = inject(SessionStore);
  readonly guide = inject(TourGuideService);
  private readonly tourContext = inject(TourContextService);
  /** The Event Simulation is played from a checkpoint (advanced tour), not precomputed. */
  readonly liveSandbox = this.tourContext.liveSandbox;
  private readonly identity = inject(TrainIdentityService);
  private readonly model = inject(OperatorModelService);
  private readonly i18n = inject(LanguageService);

  /** Step 7's closing question, asked once for the whole shift rather than per
   *  decision: right after a decision there is rarely an insight yet. Kept for
   *  the interview; not stored with the run. */
  readonly insight = signal('');

  /** Restricted to the briefing's `debriefSections` when it sets one — see
   *  TourBriefing.debriefSections (a survey-based experiment stops after the
   *  shift summary, skipping the sandbox and the learning card). */
  readonly sections = computed(() => {
    const only = this.tourContext.debriefSections();
    const known: { id: DebriefSection; n: number | string }[] = [...SECTIONS, LAB_TRAIN];
    const base: { id: DebriefSection; n: number | string }[] = only
      ? only.map((id) => known.find((s) => s.id === id)).filter((s): s is { id: DebriefSection; n: number | string } => !!s)
      : [...SECTIONS];
    // A debrief per leg is not the thesis flow: its sections count from 1.
    if (this.tourContext.debriefPerLeg()) return base.map((s, i) => ({ ...s, n: i + 1 }));
    if (this.liveSandbox()) {
      const at = base.findIndex((s) => s.id === 'event-simulation');
      if (at >= 0) base.splice(at + 1, 0, RULE);
    }
    // A guided condition shows its legs side by side in the summary itself.
    if (this.run.active()) return base;
    return this.tourContext.shiftHistory().length > 0 ? [...base, COMPARE] : base;
  });

  private readonly run = inject(ExperimentRunService);

  /** A running experiment (a guided condition), not a tour: its Schichtbilanz
   *  is cut to the overview and leads on to the questionnaire
   *  (docs/plans/plan-b-control-group.md D-15, D-18). */
  readonly inExperiment = computed(() => this.run.active());
  /** An experiment without a questionnaire (a tutorial) ends here. */
  readonly hasFinalSurvey = computed(() => this.run.hasFinalSurvey());

  /** The overview's column "Reflexion", only where the run asks for
   *  reflections (docs/plans/plan-b-control-group.md D-22). */
  readonly showReflection = computed(() => this.tourContext.reasonDialog());

  /**
   * The record of the run's leg `i`: the last one, as a leg aborted and
   * resumed on a new session is recorded once per session (`recordShift`
   * keys by session), and only the last attempt was finished.
   */
  private legShift(i: number): ShiftRecord | undefined {
    const leg = this.run.legs()[i];
    return [...this.tourContext.shiftHistory()].reverse().find((s) => s.legId === leg?.id && s.leg === i);
  }

  /**
   * The Schichtbilanz over all legs of a guided condition (experiment-workflow
   * §2c): one row per leg, as snapshotted at its end, and the totals.
   */
  readonly legRows = computed(() => {
    if (!this.run.multiLeg()) return [];
    return this.run.legs().map((_, i) => {
      const shift = this.legShift(i);
      return { label: this.run.legLabel(i), kpis: shift?.kpis ?? null, interventions: shift?.interventions ?? 0 };
    });
  });

  /**
   * The reflection overview of an experiment (docs/plans/plan-b-control-group.md
   * §4.5): every leg's decisions as kept at its end, with their events and
   * reflections. Empty outside an experiment, where "Deine Eingriffe" lists
   * the session's decisions instead.
   */
  readonly overviewLegs = computed<OverviewLeg[]>(() => {
    if (!this.inExperiment()) return [];
    return this.run.legs().map((leg, i) => {
      const shift = this.legShift(i);
      return {
        label: this.run.legLabel(i),
        scenarioId: leg.scenarioId,
        decisions: (shift?.decisions ?? []).map((d) => ({
          step: d.simStep,
          handle: d.handle,
          action: d.action as DecisionAction,
          reason: d.reason ?? null,
          reflection: d.reflection ?? null,
          events: d.events ?? [],
          proposal: d.proposal ?? null,
        })),
      };
    });
  });

  readonly legTotals = computed(() =>
    this.legRows().reduce(
      (t, r) => ({
        total: t.total + (r.kpis?.total ?? 0),
        arrived: t.arrived + (r.kpis?.arrived ?? 0),
        delayed: t.delayed + (r.kpis?.delayed ?? 0),
        totalDelay: t.totalDelay + (r.kpis?.totalDelay ?? 0),
        malfunctions: t.malfunctions + (r.kpis?.malfunctions ?? 0),
        interventions: t.interventions + r.interventions,
      }),
      { total: 0, arrived: 0, delayed: 0, totalDelay: 0, malfunctions: 0, interventions: 0 },
    ),
  );

  private readonly api = inject(ApiService);
  /** A tour with several shifts keeps each one for the comparison. */
  private readonly multiShift = computed(() => this.store.demoSequence().length > 1);
  /** The run as played to the end of the episode, as the sandbox reports it. */
  readonly played = signal<SandboxOutcome | null>(null);

  /** This shift, as it will go into the tour's shift history. */
  readonly currentShift = computed<ShiftRecord>(() => {
    const decisions = shiftDecisionsFrom(this.store.decisionLog());
    const since = this.tourContext.shiftStartedAt();
    const rules = [
      ...this.store
        .decisionLog()
        .filter((e) => e.hypothesisResponse === 'yes' && e.preferenceHypothesis)
        .map((e) => e.preferenceHypothesis as string),
      // Rules formulated in this debrief (WP3).
      ...this.store.learningRecords().filter((r) => r.rule && r.createdAt >= since).map((r) => r.hypothesis),
    ];
    const sid = this.store.session()?.id;
    const shown = this.tourContext.ruleShown();
    const ruleApplied =
      shown && shown.sessionId === sid
        ? {
            hypothesis: shown.hypothesis,
            followed: decisions.length > 0 && MEASURE_OF_ACTION[decisions[0].action] === shown.measure,
          }
        : null;
    return { leg: this.store.demoStepIndex(), sessionId: sid ?? null, played: this.played(), decisions, rules, ruleApplied };
  });

  /** Earlier shifts first, this one last. */
  readonly compareShifts = computed<ShiftRecord[]>(() => {
    const current = this.currentShift();
    return [...this.tourContext.shiftHistory().filter((s) => !current.sessionId || s.sessionId !== current.sessionId), current];
  });
  /** A debrief per leg (MARL lab tour): its legs are runs, not shifts. */
  readonly perLeg = this.tourContext.debriefPerLeg;
  readonly active = signal<DebriefSection>(this.sections()[0]?.id ?? 'shift-summary');
  /** The header names the learning loop only where the debrief has its steps:
   *  a debrief with just the Schichtbilanz (Plan B) reads "Nach der Schicht"
   *  (docs/plans/plan-b-round2-feedback.md, item 6). */
  readonly eyebrowKey = computed(() =>
    this.sections().some((s) => s.id === 'event-simulation' || s.id === 'ai-learns')
      ? 'tourUi.debrief.eyebrow'
      : 'tourUi.debrief.eyebrowShift');

  readonly activeIndex = computed(() => this.sections().findIndex((s) => s.id === this.active()));
  readonly nextSection = computed(() => this.sections()[this.activeIndex() + 1] ?? null);

  constructor() {
    this.model.loadProfile().subscribe({ error: () => void 0 });
    const sid = this.store.session()?.id;
    if (sid && this.multiShift()) {
      this.api.getSandbox(sid).subscribe({ next: (s) => this.played.set(s.played), error: () => void 0 });
    }
  }

  readonly kpis = computed<ShiftKpis>(() => shiftKpis(this.store.agents()));

  readonly review = computed(() =>
    buildShiftReview({
      kpis: this.kpis(),
      ai: null,
      decisionLog: this.store.decisionLog(),
      learningRecords: this.tourContext.cardsInView(),
    }),
  );

  readonly interventions = computed(() => interventionsFrom(this.store.decisionLog()));
  readonly systemHolds = computed(
    () => this.store.decisionLog().filter((e) => e.accountableOwner === 'system').length,
  );

  /** This shift's cards; earlier visitors' stay out of the debrief. */
  readonly cards = this.tourContext.cardsInView;

  readonly valueProfile = computed(() => this.model.profile()?.valueProfile ?? null);

  /** The precomputed cards for this tour's incident; the follower case by default. */
  readonly sandbox = computed(
    () =>
      SANDBOX_OUTCOMES_BY_INCIDENT[this.tourContext.briefing()?.sandboxIncident ?? DEFAULT_SANDBOX_INCIDENT] ??
      SANDBOX_OUTCOMES_BY_INCIDENT[DEFAULT_SANDBOX_INCIDENT],
  );

  /**
   * Which sandbox variant the interviewee actually played, read from what
   * happened rather than from the last button pressed. A hold that was never
   * released is "hold without release"; a hold followed by a release is "hold,
   * then release". Both start as a 'hold' in the log, so the last action alone
   * cannot tell them apart — it marked "hold, then release" for a train that
   * was still standing when the shift ended.
   */
  private playedVariantOn(handle: number): string | null {
    const own = this.interventions()
      .filter((i) => i.handle === handle)
      .map((i) => i.action);
    if (own.length === 0) return null;
    const last = own[own.length - 1];
    if (last === 'reroute') return 'reroute';
    if (last === 'hold') return 'hold-no-release';
    if (last === 'proceed') return own.includes('hold') ? 'hold-release' : 'proceed';
    return null;
  }

  /** The guided reflection answers of an intervention, as short lines. */
  reflectionLines(i: ShiftIntervention): string[] {
    return reflectionLines(i.reflection, (key, params) => this.i18n.t(key, params));
  }

  isUserChoice(sandboxCase: SandboxCase, variant: SandboxVariant): boolean {
    return (
      sandboxCase.kind === 'experienced' &&
      variant.id === this.playedVariantOn(sandboxCase.decisionHandle)
    );
  }

  readonly saveState = signal<'idle' | 'saving' | 'saved' | 'error'>('idle');

  savePreferences(): void {
    if (this.saveState() === 'saving' || this.saveState() === 'saved') return;
    this.saveState.set('saving');
    this.model.endSession().subscribe({
      next: () => this.saveState.set('saved'),
      error: () => this.saveState.set('error'),
    });
  }

  /** Only while the episode could still go on; a debrief must not be a trap.
   *  Not in an experiment: its scenario is finished, there is no way back. */
  readonly canReopen = computed(() => !this.inExperiment() && !this.store.episodeDone() && this.store.shiftEnded());

  reopenShift(): void {
    this.store.reopenShift();
  }

  select(id: DebriefSection): void {
    this.active.set(id);
  }

  next(): void {
    const active = this.active();
    if (active !== 'compare' && active !== 'rule' && active !== 'lab-train') this.guide.markDone(active);
    const next = this.nextSection();
    if (next) {
      this.active.set(next.id);
    } else {
      if (this.multiShift()) this.tourContext.recordShift(this.currentShift());
      this.finish.emit();
    }
  }

  /** Ticked in the guide; the comparison is not a guide step. */
  isDone(id: DebriefSection): boolean {
    if (id === 'lab-train') return this.guide.done().has('train');
    return id !== 'compare' && id !== 'rule' && this.guide.done().has(id);
  }

  measureLabel(action: string): string {
    return this.i18n.t(`impact.rule.measure.${MEASURE_OF_ACTION[action] ?? 'proceed'}`);
  }

  seconds(ms: number | null): string {
    return ms == null ? '—' : String(Math.round(ms / 1000));
  }

  back(): void {
    const previous = this.sections()[this.activeIndex() - 1];
    if (previous) this.active.set(previous.id);
  }

  trainName(handle: number): string {
    return this.identity.nameFor(handle);
  }

  /** Replace the sandbox texts' `{T<handle>}` placeholders with shared train names. */
  fill(text: string): string {
    return text.replace(/\{T(\d+)\}/g, (_, handle: string) => this.trainName(Number(handle)));
  }

  /** Sandbox copy is generated in German (`sandbox-outcomes.generated.ts`);
   *  translations are keyed by case/variant id, the generated text is the
   *  fallback, so a regenerated case without keys still reads. */
  caseText(c: SandboxCase, field: 'title' | 'situation'): string {
    return this.fill(this.i18n.t(`tourUi.debrief.sandbox.${c.id}.${field}`, undefined, c[field]));
  }

  variantText(c: SandboxCase, v: SandboxVariant, field: 'label' | 'description'): string {
    return this.fill(this.i18n.t(`tourUi.debrief.sandbox.${c.id}.variants.${v.id}.${field}`, undefined, v[field]));
  }

  actionLabel(action: DecisionAction): string {
    return this.i18n.t(`tourUi.debrief.action.${action}`, undefined, action);
  }

  responseLabel(response: 'yes' | 'once' | 'no' | null): string | null {
    return response ? this.i18n.t(`tourUi.debrief.response.${response}`) : null;
  }

  caseLabel(caseType: ReflectionCaseType): string {
    return this.i18n.t(`tourUi.debrief.case.${caseType}`, undefined, REFLECTION_CASE_LABELS[caseType]);
  }
}
