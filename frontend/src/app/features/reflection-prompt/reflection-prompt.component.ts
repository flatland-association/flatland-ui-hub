import { CommonModule } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';
import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, Injector, Input, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { ReflectionDraft, SessionStore } from '../../core/session.store';
import { DecisionConcern } from '../../core/decision-log';
import { LanguageService } from '../../core/i18n/language.service';
import { TrainIdentityService } from '../../core/train-identity.service';
import { buildPreferenceHypothesis } from '../../core/learning-store.service';
import { valueAxisFromRationaleIds } from '../../core/operator-value-axis';
import { UiConfigService } from '../../core/config/ui-config.service';
import { ReflectionQuestionId } from '../../core/reflection-questions';

/** A quick-answer chip; the label is a translation key. */
interface Chip {
  id: string;
  labelKey: string;
}

type ReviewQuestion = 'concerns' | 'factors' | ReflectionQuestionId | 'hypothesis';

const STRATEGY_SLOT = '\uFFFC';

/** The factors are the reason chips of `rationale-capture`, same ids: the
 *  preference model reads the value axis from these ids. */
const FACTORS: Chip[] = [
  { id: 'connection', labelKey: 'rationale.chip.connection' },
  { id: 'delay', labelKey: 'rationale.chip.delay' },
  { id: 'ripple', labelKey: 'rationale.chip.ripple' },
  { id: 'deadlock', labelKey: 'rationale.chip.deadlock' },
  { id: 'critical', labelKey: 'rationale.chip.critical' },
  { id: 'experience', labelKey: 'rationale.chip.experience' },
  { id: 'other', labelKey: 'rationale.chip.other' },
];

const GUT: Chip[] = [
  { id: 'fit', labelKey: 'reflectionPrompt.gut.fit' },
  { id: 'against', labelKey: 'reflectionPrompt.gut.against' },
  { id: 'none', labelKey: 'reflectionPrompt.gut.none' },
];

const MISSING: Chip[] = [
  { id: 'duration', labelKey: 'reflectionPrompt.missing.duration' },
  { id: 'connections', labelKey: 'reflectionPrompt.missing.connections' },
  { id: 'otherTrains', labelKey: 'reflectionPrompt.missing.otherTrains' },
  { id: 'nothing', labelKey: 'reflectionPrompt.missing.nothing' },
  { id: 'other', labelKey: 'reflectionPrompt.missing.other' },
];

/**
 * Reflection with guided questions — the interview tour's "why?" prompt, a
 * variant of `rationale-capture` rather than a change to it (the experiments
 * keep theirs).
 *
 * Always asked: which factors mattered, as the reason chips, because they feed
 * the preference hypothesis and so "the AI learns". Beside it, a few of the
 * team's reflection questions, all of them, in the same order after every
 * decision, the one the deployment sets (`UiConfigService`,
 * docs/plans/reflection-question-order.md): a gut feeling (chips),
 * missing information (chips), and the drawback accepted on purpose (a few
 * words). None is hidden behind a "more questions" link,
 * which participants overlooked; `reflectionQuestionLimit` is the Co-Learning
 * reflection panel's, not this prompt's. Every question is optional. The "most important insight for next
 * time" is asked at the end of the shift instead — right after a decision there
 * rarely is one yet. The tutorial's post-scenario review asks the same questions
 * one at a time, with explicit navigation and a per-decision draft.
 */
@Component({
  selector: 'app-reflection-prompt',
  standalone: true,
  imports: [CommonModule, TranslocoPipe],
  templateUrl: './reflection-prompt.component.html',
  styleUrl: './reflection-prompt.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ReflectionPromptComponent {
  @Input() review = false;
  readonly store = inject(SessionStore);
  private readonly uiConfig = inject(UiConfigService);
  private readonly i18n = inject(LanguageService);
  private readonly identity = inject(TrainIdentityService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly t = (key: string, params?: Record<string, string>, fallback?: string) =>
    this.i18n.t(key, params, fallback);

  readonly factors = FACTORS;
  readonly gutChips = GUT;
  readonly missingChips = MISSING;

  readonly pending = computed(() => this.store.pendingRationale());

  /** Every question, in the deployment's order, the same for every decision. */
  readonly shown = computed<ReflectionQuestionId[]>(() =>
    this.pending() ? [...this.uiConfig.reflectionPromptQuestionOrder()] : [],
  );

  readonly selectedFactors = signal<Set<string>>(new Set());
  readonly gut = signal<string | null>(null);
  readonly missing = signal<Set<string>>(new Set());
  readonly tradeoff = signal('');
  readonly concerns = signal<Set<DecisionConcern>>(new Set());
  readonly hypothesisResponse = signal<'yes' | 'no' | null>(null);
  readonly remembersDecision = signal<'yes' | 'no' | null>(null);
  readonly makeRule = signal(false);
  readonly reviewStep = signal(0);
  readonly reviewQuestions = computed<ReviewQuestion[]>(() => ['concerns', 'factors', ...this.shown(), 'hypothesis']);
  readonly currentQuestion = computed(() => this.reviewQuestions()[this.reviewStep()]);

  /** The answers as typed so far, sent or not. */
  private readonly draft = computed<ReflectionDraft>(() => ({
    factors: [...this.selectedFactors()],
    gut: this.gut(),
    missing: [...this.missing()],
    tradeoff: this.tradeoff(),
    decisionConcerns: [...this.concerns()],
    hypothesisResponse: this.hypothesisResponse(),
    remembersDecision: this.remembersDecision(),
    makeRule: this.makeRule(),
    reviewStep: this.reviewStep(),
  }));

  /** In review, reflect on the initial option when one was previewed. */
  private readonly label = computed(() => {
    const p = this.pending();
    if (!p) return '';
    if (this.review) {
      const entry = this.store.decisionLog().find((e) => e.seq === p.decisionSeq);
      if (entry) {
        const label = this.store.reviewInitialOptionLabel(entry) ?? this.store.reviewDecisionLabel(entry);
        if (label) return label;
      }
    }
    return this.store.rationaleLabel(p);
  });

  readonly hypothesis = computed(() => {
    const p = this.pending();
    return p ? buildPreferenceHypothesis(p.context, this.label(), this.t) : '';
  });
  readonly reviewHypothesisParts = computed(() => {
    const p = this.pending();
    return p ? buildPreferenceHypothesis(p.context, STRATEGY_SLOT, this.t).split(STRATEGY_SLOT) : [];
  });
  readonly resultFactors = computed(() => FACTORS
    .filter((c) => this.selectedFactors().has(c.id))
    .map((c) => this.i18n.t(c.labelKey)).join(', '));
  readonly resultAnswers = computed(() => {
    const answers: { question: string; answer: string }[] = [];
    for (const q of this.shown()) {
      let answer = '';
      if (q === 'gut') {
        const chip = GUT.find((c) => c.id === this.gut());
        if (chip) answer = this.i18n.t(chip.labelKey);
      } else if (q === 'missing') {
        answer = MISSING.filter((c) => this.missing().has(c.id))
          .map((c) => this.i18n.t(c.labelKey)).join(', ');
      } else if (q === 'tradeoff') {
        answer = this.tradeoff().trim();
      }
      if (answer) answers.push({ question: this.i18n.t('reflectionPrompt.q.' + q), answer });
    }
    return answers;
  });

  constructor() {
    // A decision shown starts from what was typed for it and not sent, else
    // empty; what is typed is kept for it as a draft, so showing another
    // decision or closing the panel loses nothing (reflection-inline.md D30).
    let lastSeq: number | null = null;
    effect(() => {
      const seq = this.pending()?.decisionSeq ?? null;
      const draft = this.draft();
      untracked(() => {
        if (seq === null) return;
        if (seq !== lastSeq) {
          lastSeq = seq;
          this.load(this.store.reflectionDraft(seq));
        } else {
          this.store.keepReflectionDraft(seq, draft);
        }
      });
    });
  }

  trainName(handle: number): string {
    return this.identity.nameFor(handle);
  }

  strategyLabel(): string {
    return this.label();
  }

  moveReview(delta: number): void {
    const next = this.reviewStep() + delta;
    if (next < 0 || next >= this.reviewQuestions().length ||
      (delta > 0 && (this.concerns().size > 0 || this.remembersDecision() !== 'yes'))) return;
    this.showReviewQuestion(next);
  }

  setRemembered(response: 'yes' | 'no'): void {
    this.remembersDecision.set(response);
    this.concerns.update((current) => {
      const next = new Set(current);
      if (response === 'no') next.add('notRemembered');
      else next.delete('notRemembered');
      return next;
    });
    if (response === 'no') {
      this.hypothesisResponse.set(null);
      this.makeRule.set(false);
    }
  }

  setHypothesisResponse(response: 'yes' | 'no'): void {
    this.hypothesisResponse.set(response);
    if (response === 'no') this.makeRule.set(false);
  }

  toggleRule(): void {
    if (this.hypothesisResponse() === 'yes' && this.canConfirm()) this.makeRule.update((value) => !value);
  }

  editFactors(): void {
    this.showReviewQuestion(this.reviewQuestions().indexOf('factors'));
  }

  private showReviewQuestion(index: number): void {
    this.reviewStep.set(index);
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('.rp-step-title')?.focus(), { injector: this.injector });
  }

  toggleFactor(id: string): void {
    this.selectedFactors.update((set) => toggled(set, id));
  }

  toggleMissing(id: string): void {
    this.missing.update((set) => toggled(set, id));
  }

  setGut(id: string): void {
    this.gut.set(this.gut() === id ? null : id);
  }

  toggleConcern(id: DecisionConcern): void {
    this.concerns.update((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  submitConcerns(): void {
    const [first, ...rest] = this.concerns();
    if (!first || !this.pending()) return;
    this.store.submitDecisionConcerns([first, ...rest]);
    this.reset();
  }

  /** A reason is what makes a hypothesis worth confirming; rejecting one needs none. */
  canConfirm(): boolean {
    return this.selectedFactors().size > 0;
  }

  canSaveReview(): boolean {
    const response = this.hypothesisResponse();
    return this.remembersDecision() === 'yes' && this.concerns().size === 0 &&
      (response === 'no' || (response === 'yes' && (!this.makeRule() || this.canConfirm())));
  }

  saveReview(): void {
    const response = this.hypothesisResponse();
    if (!response || !this.canSaveReview()) return;
    this.submit(response === 'yes' && !this.makeRule() ? 'once' : response);
  }

  submit(response: 'yes' | 'once' | 'no'): void {
    if (!this.pending()) return;
    if (response === 'yes' && !this.canConfirm()) return;
    if (this.review && (this.remembersDecision() !== 'yes' || this.concerns().size > 0)) return;
    const ids = [...this.selectedFactors()];
    this.store.submitRationale({
      rationale: FACTORS.filter((c) => ids.includes(c.id))
        .map((c) => this.i18n.t(c.labelKey))
        .join('; '),
      valueAxis: valueAxisFromRationaleIds(ids),
      response,
      reflection: this.answers(),
      ...(this.review ? { strategyLabel: this.label() } : {}),
    });
    this.reset();
  }

  dismiss(): void {
    this.store.dismissRationale();
  }

  private answers(): Record<string, string> {
    return reflectionAnswers(this.gut(), this.missing(), this.tradeoff());
  }

  private reset(): void {
    this.load(null);
  }

  private load(draft: ReflectionDraft | null): void {
    this.selectedFactors.set(new Set(draft?.factors ?? []));
    this.gut.set(draft?.gut ?? null);
    this.missing.set(new Set(draft?.missing ?? []));
    this.tradeoff.set(draft?.tradeoff ?? '');
    this.concerns.set(new Set(draft?.decisionConcerns ?? []));
    this.hypothesisResponse.set(draft?.hypothesisResponse ?? null);
    this.remembersDecision.set(draft?.remembersDecision ?? null);
    this.makeRule.set(draft?.makeRule ?? false);
    this.reviewStep.set(this.remembersDecision() === 'yes'
      ? Math.max(0, Math.min(this.reviewQuestions().length - 1, draft?.reviewStep ?? 0)) : 0);
  }
}

/** Only what was answered, as it lands in the study data: chip answers as
 *  ids, the text trimmed as typed. Unanswered questions are absent, not empty. */
export function reflectionAnswers(gut: string | null, missing: ReadonlySet<string>, tradeoff: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (gut) out['gut'] = gut;
  if (missing.size > 0) out['missing'] = [...missing].join(',');
  const text = tradeoff.trim();
  if (text) out['tradeoff'] = text;
  return out;
}

function toggled(set: Set<string>, id: string): Set<string> {
  const next = new Set(set);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}
