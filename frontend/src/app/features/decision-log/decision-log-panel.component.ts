import { CommonModule } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';
import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, HostBinding, Input, computed, effect, inject, signal, untracked, DestroyRef } from '@angular/core';
import { SessionStore } from '../../core/session.store';
import { UiConfigService } from '../../core/config/ui-config.service';
import { LanguageService } from '../../core/i18n/language.service';
import { DecisionAction, DecisionLogEntry, DecisionOwner } from '../../core/decision-log';
import { AgentColorService } from '../../core/agent-color.service';
import { TrainIdentityService } from '../../core/train-identity.service';
import { UiStateRegistry } from '../../core/interaction-log/ui-state-registry.service';
import { TourContextService } from '../../core/demo/tour-context.service';
import { ReflectionPromptComponent } from '../reflection-prompt/reflection-prompt.component';
import { ProposalCompareComponent } from '../proposal-compare/proposal-compare.component';
import { TimeKeyPipe } from '../../core/time-unit/time-unit.service';

/** Translation key per logged action (i18n plan, phase 3). */
const ACTION_KEY: Record<DecisionAction, string> = {
  hold: 'log.action.hold',
  proceed: 'log.action.proceed',
  reroute: 'log.action.reroute',
  accept: 'log.verb.accepted',
  override: 'log.verb.override',
  dismiss: 'log.verb.rejected',
  strategy: 'log.verb.directive',
};

/**
 * Tile A2 — Decision Log & Accountability Strip (spec:
 * docs/plans/tile-a2-decision-log.md). `kind` = Capitalization.
 *
 * A read model over decisions already captured at the existing choke-points
 * (setOverride / clearOverride / systemHold) in all three modes — no parallel
 * logging mechanism. Every entry has an `accountableOwner` (human / ai /
 * system) so "human in control" is an inspectable claim, not a slogan.
 *
 * Mode behaviour (single mode-aware component):
 *  - recommendation → each entry shows the AI suggestion alongside what the
 *    human chose (accept vs. override is the point).
 *  - co-learning    → entries show the human's chosen option neutrally; feeds
 *    the reflection prompt.
 *  - director       → mostly AI auto-decisions; the operator's entries are the
 *    rarer exception interventions — the strip makes this asymmetry visible.
 *
 * Owner colour-coding uses bare SBB tokens for now (human=blue, ai=amber,
 * system=granite) matching the planned visual-encoding registry's authorship
 * defaults. When the registry is wired to tiles, swap these to read
 * `store.visualEncoding()` instead — the registry will then own this colour
 * family (see docs/reference/colour-usage-audit.md §2/§3).
 *
 * In a tour that asks for a reason after each decision (`reasonDialog`), the
 * shown reflection is asked below the entries, one at a time, and the run
 * goes on meanwhile (docs/plans/reflection-inline.md §4.2, D20).
 */
/**
 * Scroll the panel body that holds `el` so `el` is in view, when it is not.
 * Only the panel's own body: `scrollIntoView` would also move every scrolling
 * ancestor, such as the column around the panel. Outside a panel nothing
 * scrolls.
 */
export function scrollIntoPanel(el: HTMLElement): void {
  const body = el.closest<HTMLElement>('.layout-panel-shell__body--scroll');
  if (!body) return;
  const top = el.getBoundingClientRect().top - body.getBoundingClientRect().top;
  if (top < 0 || top > body.clientHeight) body.scrollTop += top;
}

@Component({
  selector: 'app-decision-log-panel',
  standalone: true,
  imports: [CommonModule, TranslocoPipe, ReflectionPromptComponent, ProposalCompareComponent, TimeKeyPipe],
  templateUrl: './decision-log-panel.component.html',
  styleUrl: './decision-log-panel.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class DecisionLogPanelComponent {
  @Input() embedded = false;

  @HostBinding('class.embedded')
  get embeddedClass(): boolean {
    return this.embedded;
  }

  readonly store = inject(SessionStore);
  readonly uiConfig = inject(UiConfigService);
  private readonly i18n = inject(LanguageService);
  private readonly colors = inject(AgentColorService);
  private readonly identity = inject(TrainIdentityService);

  trainName(handle: number): string {
    return handle < 0 ? this.i18n.t('log.wholePlan') : this.identity.nameFor(handle);
  }

  actionLabel(action: DecisionAction): string {
    const key = ACTION_KEY[action];
    return key ? this.i18n.t(key, undefined, action) : action;
  }

  verbLabel(verb: 'accept' | 'override' | '—'): string {
    if (verb === '—') return verb;
    return this.i18n.t(verb === 'accept' ? 'log.verb.accepted' : 'log.verb.override');
  }

  /** Newest-first view of the rolling log (cap 200 for the strip). */
  readonly entries = computed<DecisionLogEntry[]>(() =>
    [...this.store.decisionLog()].slice(-200).reverse(),
  );

  /** Director: highlight that human interventions are the rare exception. */
  readonly humanCount = computed(() =>
    this.store.decisionLog().filter((e) => e.accountableOwner === 'human').length,
  );
  readonly aiCount = computed(() =>
    this.store.decisionLog().filter((e) => e.accountableOwner === 'ai').length,
  );
  /** The summary's counts, which read who chose the course rather than who
   *  clicked (plan-b-round2-general.md, item 8). The counts above stay by
   *  `accountableOwner`, for the override rate and the Director note. */
  readonly summary = computed(() => summaryCounts(this.store.decisionLog()));

  /** Override rate = human-owned decisions ÷ human+ai decisions (system excluded:
   *  a safe-default hold is neither an accept nor an override). */
  readonly overrideRate = computed<number | null>(() => {
    const human = this.humanCount();
    const ai = this.aiCount();
    const denom = human + ai;
    if (denom === 0) return null;
    // "Override" = a human decision whose action differs from the AI suggestion.
    const overrides = this.store
      .decisionLog()
      .filter((e) => e.accountableOwner === 'human' && e.aiSuggestion != null)
      .length;
    return Math.round((overrides / denom) * 100);
  });

  /** Mean human decision dwell (ms), null if none yet. */
  readonly meanDecisionMs = computed<number | null>(() => {
    const times = this.store
      .decisionLog()
      .map((e) => e.decisionTimeMs)
      .filter((t): t is number => t != null);
    if (!times.length) return null;
    return Math.round(times.reduce((a, b) => a + b, 0) / times.length);
  });

  readonly collapsed = signal<boolean>(this.uiConfig.isCollapsedByDefault('widget.decision-log'));
  private readonly _uiState = inject(UiStateRegistry).register('panel.decision-log.collapsed', this.collapsed, inject(DestroyRef));
  toggleCollapsed(): void {
    this.collapsed.update((v) => !v);
  }

  private readonly tour = inject(TourContextService);

  /** Open and answered reflections are marked only where the tour asks for
   *  them (docs/plans/reflection-inline.md §4.3, D5). */
  readonly reflectionsAsked = computed(() => this.tour.reasonDialog());
  readonly openCount = computed(() => (this.reflectionsAsked() ? this.store.openReflections().length : 0));

  /** «Offene Reflexionen anzeigen» was clicked (D10). */
  private readonly _showOpen = signal(false);
  /** One highlight for both ways in: the button, or a refused finish (§4.3). */
  readonly highlightOpen = computed(() => this.openCount() > 0 && (this._showOpen() || this.store.reflectionsMissing() > 0));

  /** The shown reflection is asked here, below the entries (§4.2, D20). */
  readonly reflectionShown = computed(
    () => this.reflectionsAsked() && this.store.interactionMode() !== 'director' && this.store.pendingRationale() !== null,
  );
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** What «Handlungsoptionen» showed for the shown reflection's decision,
   *  when it was taken there (§4.8, D26, D27). */
  readonly decidedOptions = computed(() => {
    const p = this.store.pendingRationale();
    return p ? (this.store.proposalSnapshots().get(p.decisionSeq) ?? null) : null;
  });
  readonly decidedStep = computed(() => this.store.pendingRationale()?.simStep ?? 0);

  constructor() {
    // Highlighting opens the entries; it ends with the last open reflection.
    effect(() => {
      const highlight = this.highlightOpen();
      untracked(() => {
        if (highlight) this.collapsed.set(false);
        else if (this.openCount() === 0) this._showOpen.set(false);
      });
    });
    // A reflection that appears takes the place of a decision viewed there:
    // one item at a time below the entries (D29).
    const shownSeq = computed(() => this.store.pendingRationale()?.decisionSeq ?? null);
    effect(() => {
      if (shownSeq() != null) untracked(() => this.viewedSeq.set(null));
    });
    // A reflection that appears is brought into view inside the panel; a
    // collapsed panel stays collapsed (D10), so there is nothing to scroll then.
    effect((onCleanup) => {
      const seq = this.viewedSeq() ?? (this.reflectionShown() ? this.store.pendingRationale()?.decisionSeq : null);
      if (seq == null) return;
      const timer = setTimeout(() => {
        const section = this.host.nativeElement.querySelector<HTMLElement>('.dl-reflection');
        if (section) scrollIntoPanel(section);
      });
      onCleanup(() => clearTimeout(timer));
    });
  }

  showOpenReflections(): void {
    this._showOpen.set(true);
  }

  isOpen(e: DecisionLogEntry): boolean {
    return this.reflectionsAsked() && this.store.openReflectionSeqs().has(e.seq);
  }

  isReflected(e: DecisionLogEntry): boolean {
    return this.reflectionsAsked() && e.reflectedAt != null;
  }

  reopenReflection(e: DecisionLogEntry): void {
    this.viewedSeq.set(null);
    this.store.reopenRationale(e.seq);
  }

  /** The past decision shown below the entries, where a reflection is asked;
   *  one item at a time, a reflection or a past decision
   *  (reflection-inline.md §4.8, D29). */
  readonly viewedSeq = signal<number | null>(null);
  readonly viewed = computed(() => {
    const seq = this.viewedSeq();
    const decided = seq == null ? undefined : this.store.proposalSnapshots().get(seq);
    const entry = decided ? this.entries().find((e) => e.seq === seq) : undefined;
    return decided && entry ? { decided, step: entry.simStep } : null;
  });

  /** What «Handlungsoptionen» showed when this decision was taken there. */
  decidedFor(e: DecisionLogEntry) {
    return this.store.proposalSnapshots().get(e.seq) ?? null;
  }

  /** «Ansehen» / «Ausblenden». Opening closes the shown reflection, as ×
   *  does: it stays open with what was typed (D30) and comes back with
   *  «Reflexion nachtragen». An entry with an open reflection has no
   *  «Ansehen», only «Reflexion nachtragen» (D29). */
  toggleView(e: DecisionLogEntry): void {
    if (this.viewedSeq() === e.seq) {
      this.viewedSeq.set(null);
      return;
    }
    if (this.reflectionsAsked()) this.store.setAsideRationale();
    this.viewedSeq.set(e.seq);
  }

  ownerClass(owner: DecisionOwner): string {
    return `dl-owner-${owner}`;
  }

  ownerLabel(owner: DecisionOwner): string {
    return this.i18n.t(owner === 'human' ? 'log.human' : owner === 'ai' ? 'log.ai' : 'log.system');
  }

  /** Accept vs. override (derived): a human entry whose action differs from the
   *  AI suggestion = override; same = accept. */
  decisionVerb(e: DecisionLogEntry): 'accept' | 'override' | '—' {
    if (e.accountableOwner === 'system') return '—';
    if (e.aiSuggestion == null) return '—';
    // Coarse heuristic: if the human's action text matches the AI suggestion
    // title fragment, call it accept; otherwise override.
    const ai = e.aiSuggestion.toLowerCase();
    const act = e.action;
    const accepts = (act === 'hold' && ai.includes('hold'))
      || (act === 'reroute' && ai.includes('reroute'))
      || (act === 'proceed' && ai.includes('proceed'));
    return accepts ? 'accept' : 'override';
  }

  agentColor(handle: number): string {
    return this.colors.getColorSolid(handle);
  }

  /** JSON export (reuses the download pattern from layout-designer). */
  exportJson(): void {
    const payload = {
      version: 1 as const,
      exportedAt: new Date().toISOString(),
      session: this.store.session()?.id ?? null,
      mode: this.store.interactionMode(),
      entries: this.store.decisionLog(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `flatland-decision-log-${payload.session ?? 'local'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  clear(): void {
    this.store.clearDecisionLog();
  }

  formatMs(ms: number | null): string {
    if (ms == null) return '—';
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  }

  formatTime(t: number): string {
    return new Date(t).toLocaleTimeString();
  }
}

/**
 * Mensch and KI as the decision log's summary shows them: the AI's answer
 * taken (`action: 'accept'`: a KI plan in «Handlungsoptionen», an unchanged AI
 * order in Combined Actions) and the KI's own decisions count as KI; every
 * other human decision — "Kein Eingriff", the human's own option, a changed
 * order, a click on the map — as Mensch. A system hold is neither. Display only: the
 * stored `accountableOwner` stays as recorded.
 */
export function summaryCounts(entries: readonly DecisionLogEntry[]): { human: number; ai: number } {
  let human = 0;
  let ai = 0;
  for (const e of entries) {
    if (e.accountableOwner === 'ai') ai++;
    else if (e.accountableOwner === 'human') {
      if (e.action === 'accept') ai++;
      else human++;
    }
  }
  return { human, ai };
}
