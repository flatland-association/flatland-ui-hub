import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { SessionStore } from '../session.store';
import { OperatorModelService } from '../operator-model.service';
import { Lang, LanguageService } from '../i18n/language.service';
import { InteractionMode } from '../events/event-types';
import { ModeIntro } from './mode-intro-configs';
import { TourBriefing } from './tour-briefings';
import { SandboxOutcome } from './sandbox-replay';
import { ShiftDecision, ShiftKpis } from '../shift-review';
import type { ExperimentLeg } from './study-conditions';
import { ScenarioPreset } from '../models';
import { backendHttpBase } from '../backend-origin';
import { UiConfigService } from '../config/ui-config.service';

/** An experiment scenario's intro card, from its `scenario.json`
 *  (docs/plans/experiment-scenario-import.md §3.3). */
export interface ScenarioCard {
  title: string;
  /** The description, split at blank lines. */
  paragraphs: string[];
  imageUrl: string | null;
  /** Shown below the text, the card's full width. */
  videoUrl: string | null;
}

/** How a guided condition's leg ended: the finish button, the guide's "Schicht
 *  beenden", the episode's end (all trains arrived or the horizon reached), or
 *  leaving the run. */
export type LegFinishReason = 'clicked' | 'endShift' | 'episodeEnd' | 'aborted';

/** One finished shift of a multi-shift tour (advanced Co-Learning, WP4). */
export interface ShiftRecord {
  /** 0-based leg of the tour. */
  leg: number;
  /** The shift's session — its sandbox checkpoints stay playable for the rule check. */
  sessionId: string | null;
  /** The run as played, to the end of the episode (`GET /sandbox`), or null
   *  when the sandbox could not be read. */
  played: SandboxOutcome | null;
  /** The person's decisions on single trains, in order. A guided condition's
   *  leg also keeps each one's stated reason, reflection answers and the
   *  disturbance messages open at it, for the Schichtbilanz's overview
   *  (docs/plans/plan-b-control-group.md §4.5); absent in older records. */
  decisions: ShiftDecision[];
  /** Hypotheses confirmed as rules in this shift. */
  rules: string[];
  /** A rule from an earlier shift that fitted this shift's situation, and
   *  whether the person then decided as it says. */
  ruleApplied: { hypothesis: string; followed: boolean } | null;
  // A guided condition's leg (docs/plans/experiment-workflow.md §6), set by the
  // experiment run at the leg's end:
  /** The leg's identity across conditions; `leg` stays its position in this run. */
  legId?: string;
  /** Snapshotted at the leg's end, for the Schichtbilanz over all legs. */
  kpis?: ShiftKpis;
  interventions?: number;
  finishReason?: LegFinishReason;
  startedAt?: number;
  finishedAt?: number;
  /** The guide steps ticked in this leg. */
  guideDone?: string[];
  /** The run stopped on a run error in this leg; absent when it did not
   *  (docs/plans/toolbar-under-guide.md D12). */
  runError?: { message: string; simStep: number; at: number };
  /** The leg's finish confirmation (#180): `confirmed` when it ended with "Ja",
   *  `backs` how often the dialog was closed without it. Absent when the
   *  condition turned the dialog off. */
  finishConfirm?: FinishConfirmRecord;
}

/** What a leg's record says about the finish dialog (docs/plans/confirm-finish-scenario.md §4.5). */
export interface FinishConfirmRecord {
  confirmed: boolean;
  backs: number;
}

/**
 * The running tour's briefing, for surfaces outside the tour pages: the mode
 * intro, the Co-Learning module badges on panels, the map fit. Everything here
 * is gated on `demoActive`, so experiments and free sessions never see it.
 */
@Injectable({ providedIn: 'root' })
export class TourContextService {
  private readonly store = inject(SessionStore);
  private readonly _briefing = signal<TourBriefing | null>(null);

  /** The guided condition's current leg: its intro card, map range and
   *  time-distance section win over the briefing's. */
  private readonly _leg = signal<ExperimentLeg | null>(null);

  readonly briefing = computed(() => (this.store.demoActive() ? this._briefing() : null));
  /** The columns the map opens on: the session's scenario's own range
   *  (`map_focus_cols` of its preset), in a tour, an experiment or a free
   *  session alike. A range is columns of one grid, so it lives with it. */
  readonly mapFocusCols = computed(() => this.sessionPreset()?.map_focus_cols ?? null);
  readonly hasDebrief = computed(() => !!this.briefing()?.debrief);
  /** null means all three debrief sections — see TourBriefing.debriefSections;
   *  a leg's own list (`legDebriefSections`) wins. */
  readonly debriefSections = computed(() => {
    const b = this.briefing();
    return b?.legDebriefSections?.[this.store.demoStepIndex()] ?? b?.debriefSections ?? null;
  });
  /** The debrief numbers its sections 1, 2, … instead of the thesis' steps 7-9. */
  readonly debriefPerLeg = computed(() => !!this.briefing()?.legDebriefSections);

  /**
   * The model trained in this run of the tour (`lab:tour-…`), which a leg with
   * `Tour.legPolicies` = `TRAINED_POLICY` runs under. Set by the debrief's
   * training section; cleared when a tour starts.
   */
  readonly trainedPolicyId = signal<string | null>(null);
  /** The debrief's Event Simulation is played from a checkpoint, not precomputed. */
  readonly liveSandbox = computed(() => this.briefing()?.sandbox === 'live');
  readonly reasonDialog = computed(() => !!this.briefing()?.reasonDialog);
  /**
   * Refuse to finish while reflections are open, in a tour that asks for
   * reasons (docs/plans/reflection-inline.md §4.4, D6, D13). Called by the
   * toolbar's finish (`AppComponent.finishDemoMode`), the guide's «Schicht
   * beenden» and a guided leg's episode end (`AppComponent._legEndsWithEpisode`,
   * which runs again once the last one is answered). The other ways to end
   * need no gate: the Director's «Schicht
   * beenden» runs in Director, where no reflection is asked,
   * and `finishExperiment` only once the leg is finished. Returns true when
   * finishing has to wait.
   */
  refuseFinish(): boolean {
    return this.reasonDialog() && this.store.refuseFinishForOpenReflections();
  }
  /** Pause while a reflection is shown; only in a tour that asks for reasons. */
  readonly pauseOnReflection = computed(() => this.reasonDialog() && !!this.briefing()?.pauseOnReflection);
  /** Impact panel shows the assessment only; the options live in the proposals panel. */
  readonly assessmentOnly = computed(() => !!this.briefing()?.assessmentOnly);
  /** The briefing's decision moment, where it overrides the mode's (`TourBriefing.decisionMoment`). */
  readonly decisionMoment = computed(() => this.briefing()?.decisionMoment ?? null);
  /** Name the trains on the map and enlarge their click targets. */
  readonly mapTrainLabels = computed(() => !!this.briefing()?.mapTrainLabels);
  /** Starting the scenario from the mode intro also starts the run. */
  readonly autoStart = computed(() => !!this.briefing()?.autoStart);

  private readonly operatorModel = inject(OperatorModelService);
  private operatorIdBeforeTour: string | null = null;
  private readonly language = inject(LanguageService);
  private readonly uiConfig = inject(UiConfigService);
  private langBeforeTour: Lang | null = null;

  /**
   * The tour's closing page is open. It shows after the demo has ended, so the
   * gated `briefing` is already null there; the tour's language has to hold
   * until that page is left, or the page would sit in a shell of another language.
   */
  readonly closingOpen = signal(false);

  constructor() {
    // A tour may open the ZWL on a given section; set it for each
    // session the tour creates (one per mode), leaving later changes alone.
    let routedSession: string | null = null;
    effect(() => {
      const route = (this.briefing() ? this._leg()?.zwlRoute : null) ?? this.briefing()?.zwlRoute;
      const sid = this.store.session()?.id ?? null;
      untracked(() => {
        if (!route || !sid || sid === routedSession) return;
        routedSession = sid;
        this.store.zwlRoute.set({ sessionId: sid, from: route.from, to: route.to });
      });
    });

    effect(() => {
      this.store.session()?.id;
      untracked(() => this.shiftStartedAt.set(Date.now()));
    });

    // The "why?" context of the running tour; experiments keep the default.
    effect(() => {
      const source = this.briefing()?.learningContext ?? 'scenario';
      untracked(() => this.store.rationaleContextSource.set(source));
    });

    // The operator model keys preferences by operator id, not by session. A tour
    // that asks for it runs under its own id and hands the previous one back
    // when the tour ends.
    effect(() => {
      const fresh = !!this.briefing()?.freshOperatorProfile;
      untracked(() => {
        if (fresh && this.operatorIdBeforeTour === null) {
          this.operatorIdBeforeTour = this.operatorModel.operatorId();
          this.operatorModel.operatorId.set(`interview-${Date.now()}`);
        } else if (!fresh && this.operatorIdBeforeTour !== null) {
          this.operatorModel.operatorId.set(this.operatorIdBeforeTour);
          this.operatorIdBeforeTour = null;
        }
      });
    });

    // Same swap for the app language: a tour that names one runs in it, and the
    // operator's own choice comes back afterwards.
    effect(() => {
      const wanted =
        (this.briefing() ?? (this.closingOpen() ? this._briefing() : null))?.language ?? null;
      untracked(() => {
        if (wanted && this.langBeforeTour === null) {
          this.langBeforeTour = this.language.lang();
          if (this.langBeforeTour !== wanted) this.language.setLang(wanted);
        } else if (!wanted && this.langBeforeTour !== null) {
          if (this.language.lang() !== this.langBeforeTour) this.language.setLang(this.langBeforeTour);
          this.langBeforeTour = null;
        }
      });
    });
  }

  set(briefing: TourBriefing | undefined): void {
    this._briefing.set(briefing ?? null);
    this.runStartedAt.set(Date.now());
    this.shiftHistory.set([]);
    this.ruleShown.set(null);
    this.trainedPolicyId.set(null);
  }

  /**
   * When this tour run started. Learning records persist in the browser, so a
   * rule from an earlier visitor must not count as one this person confirmed
   * (`matchingRule` only looks at records made since).
   */
  readonly runStartedAt = signal(0);
  /** When the current session (the current shift) started. */
  readonly shiftStartedAt = signal(0);

  /** An experiment condition is running (set by the app, like its map focus). */
  readonly experimentActive = signal(false);

  /**
   * The learning cards to show. Confirmed cards persist in the browser, so in a
   * tour or an experiment — where the next person sits at the same machine —
   * only the cards of the current session count; earlier visitors' cards stay
   * stored but out of sight. A free session shows all of them: there they are
   * the operator's own rules.
   */
  readonly cardsInView = computed(() => {
    const all = this.store.learningRecords();
    if (!this.store.demoActive() && !this.experimentActive()) return all;
    const since = this.shiftStartedAt();
    return all.filter((r) => r.createdAt >= since);
  });

  /** The finished shifts of this tour run, for the shift 1 ↔ 2 comparison. */
  readonly shiftHistory = signal<ShiftRecord[]>([]);

  /** The rule from an earlier shift that the impact analysis showed in the
   *  current session, with the measure it names (`rule-match.ts`). */
  readonly ruleShown = signal<{ sessionId: string; hypothesis: string; measure: string } | null>(null);

  /** One entry per session: a guided leg is recorded at its end and again by
   *  the debrief after the last one, so a second record merges into the first. */
  recordShift(shift: ShiftRecord): void {
    this.shiftHistory.update((list) => {
      const at = shift.sessionId ? list.findIndex((s) => s.sessionId === shift.sessionId) : -1;
      if (at < 0) return [...list, shift];
      const next = [...list];
      next[at] = { ...list[at], ...shift };
      return next;
    });
  }

  /** The backend's scenario presets, set by the app once loaded: experiment
   *  scenarios bring their card and their name from there. */
  readonly scenarioPresets = signal<ScenarioPreset[]>([]);
  private readonly _presetsById = computed(() => new Map(this.scenarioPresets().map((p) => [p.id, p])));

  /** A preset of the list by id; null for none, an unknown id or a list not loaded yet. */
  presetById(id: string | null | undefined): ScenarioPreset | null {
    return id ? (this._presetsById().get(id) ?? null) : null;
  }

  /** The running session's preset: what belongs to its scenario (map range,
   *  train names, pace) is read from here. */
  readonly sessionPreset = computed(() => this.presetById(this.store.session()?.scenario_preset_id));

  /** The scenario card of a leg without its own intro whose scenario has a title. */
  scenarioCardFor(leg: ExperimentLeg | null | undefined): ScenarioCard | null {
    if (!leg || leg.intro) return null;
    const preset = this.presetById(leg.scenarioId);
    if (!preset?.title) return null;
    return {
      title: preset.title,
      paragraphs: (preset.description ?? '').split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean),
      imageUrl: preset.image_url ? `${backendHttpBase()}${preset.image_url}` : null,
      videoUrl: preset.video_url ? `${backendHttpBase()}${preset.video_url}` : null,
    };
  }

  /** The running leg's scenario card, if it has one. */
  readonly scenarioCard = computed(() => (this.briefing() ? this.scenarioCardFor(this._leg()) : null));

  /** A leg's name in "⟨name⟩ (k/N)": its `nameKey`, else its scenario's title, else its id. */
  legName(leg: ExperimentLeg): string {
    if (leg.nameKey) return this.language.t(leg.nameKey, undefined, leg.id);
    return this.presetById(leg.scenarioId)?.title ?? leg.id;
  }

  /** Whether the condition hides the scenarios' names (`control.legNames`). */
  readonly legNamesHidden = computed(() => this.uiConfig.isHidden('control.legNames'));

  /**
   * "⟨name⟩ (k/N)" for a leg at `index` of `count`, wherever a leg is shown
   * (stepper, finish button, footer, intro card, Schichtbilanz), live and in a
   * replay. Where the condition hides the names (`control.legNames`), "Szenario
   * k/N" (docs/plans/hide-scenario-bar.md §4.3).
   */
  legLabel(leg: ExperimentLeg, index: number, count: number): string {
    if (this.legNamesHidden()) return this.language.t('experimentRun.legUnnamed', { k: index + 1, n: count });
    return this.language.t('experimentRun.legLabel', { name: this.legName(leg), k: index + 1, n: count });
  }

  setLeg(leg: ExperimentLeg | null): void {
    this._leg.set(leg);
  }

  clear(): void {
    this._briefing.set(null);
    this._leg.set(null);
  }

  modeIntroFor(mode: InteractionMode): ModeIntro | null {
    const own = this.briefing() ? this._leg()?.intro : undefined;
    const card = own ? own[this.language.lang()] ?? own.en ?? Object.values(own)[0] : undefined;
    if (card) return card;
    const leg = this.briefing()?.legIntros?.[this.store.demoStepIndex()];
    if (leg?.mode === mode) return leg;
    return this.briefing()?.modeIntros?.[mode] ?? null;
  }

  /** Module name when this panel type is one of the tour's highlighted modules. */
  moduleFor(panelType: string | undefined): string | null {
    if (!panelType) return null;
    return this.briefing()?.moduleBadges?.[panelType] ?? null;
  }
}
