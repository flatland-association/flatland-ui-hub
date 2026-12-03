import { CommonModule } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';
import { Component, CUSTOM_ELEMENTS_SCHEMA, computed, effect, inject, signal, untracked } from '@angular/core';
import { ReflectionDraft, SessionStore } from '../../core/session.store';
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
  { id: 'unknown', labelKey: 'rationale.chip.unknown' },
];

const GUT: Chip[] = [
  { id: 'fit', labelKey: 'reflectionPrompt.gut.fit' },
  { id: 'against', labelKey: 'reflectionPrompt.gut.against' },
  { id: 'none', labelKey: 'reflectionPrompt.gut.none' },
  { id: 'unknown', labelKey: 'reflectionPrompt.gut.unknown' },
];

const MISSING: Chip[] = [
  { id: 'duration', labelKey: 'reflectionPrompt.missing.duration' },
  { id: 'connections', labelKey: 'reflectionPrompt.missing.connections' },
  { id: 'otherTrains', labelKey: 'reflectionPrompt.missing.otherTrains' },
  { id: 'nothing', labelKey: 'reflectionPrompt.missing.nothing' },
  { id: 'other', labelKey: 'reflectionPrompt.missing.other' },
  { id: 'unknown', labelKey: 'reflectionPrompt.missing.unknown' },
];

/** Answers that rule out the others in a multiple-choice question: choosing one
 *  clears the rest, choosing another clears it (plan-b-round2-general.md, item 6). */
const FACTORS_EXCLUSIVE: ReadonlySet<string> = new Set(['unknown']);
const MISSING_EXCLUSIVE: ReadonlySet<string> = new Set(['nothing', 'unknown']);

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
 * rarely is one yet.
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
  readonly store = inject(SessionStore);
  private readonly uiConfig = inject(UiConfigService);
  private readonly i18n = inject(LanguageService);
  private readonly identity = inject(TrainIdentityService);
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

  /** The answers as typed so far, sent or not. */
  private readonly draft = computed<ReflectionDraft>(() => ({
    factors: [...this.selectedFactors()],
    gut: this.gut(),
    missing: [...this.missing()],
    tradeoff: this.tradeoff(),
  }));

  /** What was decided, in words (`SessionStore.rationaleLabel`). */
  private readonly label = computed(() => {
    const p = this.pending();
    return p ? this.store.rationaleLabel(p) : '';
  });

  readonly hypothesis = computed(() => {
    const p = this.pending();
    return p ? buildPreferenceHypothesis(p.context, this.label(), this.t) : '';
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

  toggleFactor(id: string): void {
    this.selectedFactors.update((set) => toggled(set, id, FACTORS_EXCLUSIVE));
  }

  toggleMissing(id: string): void {
    this.missing.update((set) => toggled(set, id, MISSING_EXCLUSIVE));
  }

  setGut(id: string): void {
    this.gut.set(this.gut() === id ? null : id);
  }

  /** A reason is what makes a hypothesis worth confirming; rejecting one needs
   *  none. "Weiss nicht" names no reason, so after it only "Nein" is left: a
   *  rule without a factor has no value axis to learn from (review finding
   *  F-10 on #233). */
  canConfirm(): boolean {
    return [...this.selectedFactors()].some((id) => id !== 'unknown');
  }

  submit(response: 'yes' | 'no'): void {
    if (!this.pending()) return;
    if (response !== 'no' && !this.canConfirm()) return;
    const ids = [...this.selectedFactors()];
    this.store.submitRationale({
      rationale: FACTORS.filter((c) => ids.includes(c.id))
        .map((c) => this.i18n.t(c.labelKey))
        .join('; '),
      valueAxis: valueAxisFromRationaleIds(ids),
      response,
      reflection: this.answers(),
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

/** `set` with `id` switched; an exclusive answer stands alone. */
export function toggled(set: ReadonlySet<string>, id: string, exclusive: ReadonlySet<string> = new Set()): Set<string> {
  if (set.has(id)) {
    const next = new Set(set);
    next.delete(id);
    return next;
  }
  if (exclusive.has(id)) return new Set([id]);
  const next = new Set([...set].filter((x) => !exclusive.has(x)));
  next.add(id);
  return next;
}
