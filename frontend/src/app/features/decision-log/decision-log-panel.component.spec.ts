import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { UiConfigService } from '../../core/config/ui-config.service';
import { LanguageService } from '../../core/i18n/language.service';
import { provideTranslocoTesting } from '../../testing/transloco-testing';
import { DecisionLogPanelComponent, scrollIntoPanel } from './decision-log-panel.component';
import { SessionStore } from '../../core/session.store';
import { SessionInfo } from '../../core/models';
import { provideTourContextStub } from '../../testing/tour-context-stub';
import { proposalSnapshot } from '../../testing/proposal-snapshot';

/**
 * `collapsedByDefault` seeds the panel's own `collapsed` signal, so it has to
 * be applied *before* the component is created — which is how it runs in the
 * app too (the config arrives with the layout, the panel is built after).
 */
function createWith(config: Parameters<UiConfigService['apply']>[0]) {
  TestBed.configureTestingModule({
    imports: [DecisionLogPanelComponent],
    providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
  });
  TestBed.inject(UiConfigService).apply(config);
  const fixture = TestBed.createComponent(DecisionLogPanelComponent);
  fixture.componentInstance.embedded = true;
  fixture.detectChanges();
  return fixture;
}

describe('DecisionLogPanelComponent — collapsed by default', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('starts open when nothing is configured', () => {
    const fixture = createWith({});
    expect(fixture.componentInstance.collapsed()).toBeFalse();
    expect(fixture.nativeElement.querySelector('.dl-summary')).toBeTruthy();
  });

  it('starts closed when the id is listed under collapsedByDefault', () => {
    const fixture = createWith({ collapsedByDefault: ['widget.decision-log'] });
    expect(fixture.componentInstance.collapsed()).toBeTrue();
    expect(fixture.nativeElement.querySelector('.dl-summary')).toBeFalsy();
  });

  // The point of collapsing rather than hiding: the participant still sees
  // that decisions are being recorded (§1.1 item 2).
  it('keeps its header and entry count visible while collapsed', () => {
    const fixture = createWith({ collapsedByDefault: ['widget.decision-log'] });
    expect(fixture.nativeElement.querySelector('.dl-panel-head')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.dl-count')).toBeTruthy();
  });

  // #150: before the head had a toggle, nothing in the page called
  // toggleCollapsed(), so a log that started collapsed stayed closed.
  it('is a default, not a lock — the participant can open it from the head', () => {
    const fixture = createWith({ collapsedByDefault: ['widget.decision-log'] });
    const toggle: HTMLButtonElement = fixture.nativeElement.querySelector('.dl-panel-head .dl-toggle');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('data-log')).toBe('log.showEntries');
    toggle.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.collapsed()).toBeFalse();
    expect(fixture.nativeElement.querySelector('.dl-summary')).toBeTruthy();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.getAttribute('data-log')).toBe('log.hideEntries');
  });

  it('can be closed again when it starts open', () => {
    const fixture = createWith({});
    fixture.nativeElement.querySelector('.dl-toggle').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.collapsed()).toBeTrue();
    expect(fixture.nativeElement.querySelector('.dl-summary')).toBeFalsy();
  });
});

describe('DecisionLogPanelComponent — export and clear buttons', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('shows them when nothing is configured', () => {
    const fixture = createWith({});
    expect(fixture.nativeElement.querySelector('.dl-actions')).toBeTruthy();
  });

  // #150 item 2d: Plan B hides them; the entries and the toggle stay.
  it('hides them under widget.decision-log.actions', () => {
    const fixture = createWith({ hidden: ['widget.decision-log.actions'] });
    expect(fixture.nativeElement.querySelector('.dl-actions')).toBeFalsy();
    expect(fixture.nativeElement.querySelector('.dl-summary')).toBeTruthy();
  });
});

/** Reflections in the log (docs/plans/reflection-inline.md §4.3): marked where
 *  the tour asks for them, reopened from the entry, highlighted on request. */
describe('DecisionLogPanelComponent — open reflections', () => {
  let store: SessionStore;

  function create(reasonDialog: boolean, config: Parameters<UiConfigService['apply']>[0] = {}) {
    TestBed.configureTestingModule({
      imports: [DecisionLogPanelComponent],
      providers: [
        ...provideTranslocoTesting(),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTourContextStub(reasonDialog),
      ],
    });
    TestBed.inject(UiConfigService).apply(config);
    store = TestBed.inject(SessionStore);
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.interactionMode.set('co-learning');
    store.queueReflections.set(reasonDialog);
    const fixture = TestBed.createComponent(DecisionLogPanelComponent);
    fixture.componentInstance.embedded = true;
    fixture.detectChanges();
    return fixture;
  }
  const q = (f: ReturnType<typeof create>, sel: string) => f.nativeElement.querySelector(sel);

  afterEach(() => TestBed.resetTestingModule());

  it('counts open reflections next to the toggle, also while collapsed', () => {
    const fixture = create(true, { collapsedByDefault: ['widget.decision-log'] });
    store.recordProposalChoice(0, 'proceed');
    fixture.detectChanges();
    expect(q(fixture, '.dl-panel-head .dl-open-count')).toBeTruthy();
    expect(q(fixture, '.dl-panel-head .dl-show-open').getAttribute('data-log')).toBe('log.showOpenReflections');
    expect(q(fixture, '.dl-toggle .dl-show-open')).toBeNull();
  });

  it('omits the open-reflection header in the post-scenario review but highlights an unfinished decision after Continue', () => {
    const fixture = create(true);
    fixture.componentInstance.review = true;
    store.recordProposalChoice(0, 'proceed');
    fixture.detectChanges();
    expect(q(fixture, '.dl-panel-head')).toBeNull();
    expect(q(fixture, '.dl-review-card')).toBeTruthy();
    expect(q(fixture, '.dl-review-card--missing')).toBeNull();

    store.refuseFinishForOpenReflections();
    TestBed.tick();
    fixture.detectChanges();

    expect(q(fixture, '.dl-review-card--missing')).toBeTruthy();
  });

  it('offers an open reflection back from its entry, and marks an answered one', () => {
    const fixture = create(true);
    store.recordProposalChoice(0, 'proceed');
    store.dismissRationale();
    fixture.detectChanges();
    const reflect: HTMLButtonElement = q(fixture, '.dl-entry .dl-reflect');
    expect(reflect.getAttribute('data-log')).toBe('log.reflectionOpen');
    reflect.click();
    expect(store.pendingRationale()?.handle).toBe(0);
    store.submitRationale({ rationale: 'x', response: 'yes' });
    fixture.detectChanges();
    expect(q(fixture, '.dl-entry .dl-reflect')).toBeNull();
    expect(q(fixture, '.dl-entry .dl-reflected')).toBeTruthy();
  });

  it('opens the entries and highlights the open ones on «Offene Reflexionen anzeigen»', () => {
    const fixture = create(true, { collapsedByDefault: ['widget.decision-log'] });
    store.recordProposalChoice(0, 'proceed');
    fixture.detectChanges();
    q(fixture, '.dl-show-open').click();
    TestBed.tick();
    fixture.detectChanges();
    expect(fixture.componentInstance.collapsed()).toBeFalse();
    expect(q(fixture, '.dl-entry.dl-entry--missing')).toBeTruthy();
  });

  it('does the same after a refused finish', () => {
    const fixture = create(true, { collapsedByDefault: ['widget.decision-log'] });
    store.recordProposalChoice(0, 'proceed');
    store.refuseFinishForOpenReflections();
    TestBed.tick();
    fixture.detectChanges();
    expect(q(fixture, '.dl-entry.dl-entry--missing')).toBeTruthy();
  });

  it('marks nothing in a tour that does not ask for reflections', () => {
    const fixture = create(false);
    store.recordProposalChoice(0, 'proceed');
    fixture.detectChanges();
    expect(q(fixture, '.dl-open-count')).toBeNull();
    expect(q(fixture, '.dl-reflect')).toBeNull();
  });
});

/** The reflection is asked below the entries, without pausing the run
 *  (docs/plans/reflection-inline.md §4.2, D20). */
describe('DecisionLogPanelComponent — the reflection', () => {
  let store: SessionStore;

  function create(reasonDialog: boolean) {
    TestBed.configureTestingModule({
      imports: [DecisionLogPanelComponent],
      providers: [
        ...provideTranslocoTesting(),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTourContextStub(reasonDialog),
      ],
    });
    store = TestBed.inject(SessionStore);
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.interactionMode.set('co-learning');
    store.queueReflections.set(reasonDialog);
    const fixture = TestBed.createComponent(DecisionLogPanelComponent);
    fixture.componentInstance.embedded = true;
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => TestBed.resetTestingModule());

  it('shows the open reflection below the entries, with its heading, and leaves the run playing', () => {
    const fixture = create(true);
    store.playing.set(true);
    store.recordProposalChoice(0, 'proceed');
    fixture.detectChanges();
    const section: HTMLElement = fixture.nativeElement.querySelector('.dl-reflection');
    expect(section).toBeTruthy();
    expect(section.querySelector('app-reflection-prompt .rp')).toBeTruthy();
    const list: HTMLElement = fixture.nativeElement.querySelector('.dl-list');
    expect(list.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(store.playing()).toBeTrue();
  });

  describe('DecisionLogPanelComponent — post-scenario review', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('places each reflection and saved comparison inside its own decision card', () => {
      TestBed.configureTestingModule({
        imports: [DecisionLogPanelComponent],
        providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting(), provideTourContextStub(true)],
      });
      const store = TestBed.inject(SessionStore);
      store.session.set({ id: 'sess-1' } as SessionInfo);
      store.interactionMode.set('co-learning');
      store.queueReflections.set(true);
      const fixture = TestBed.createComponent(DecisionLogPanelComponent);
      fixture.componentInstance.embedded = true;
      fixture.componentInstance.review = true;
      store.recordProposalChoice(0, 'proceed');
      store.keepProposalSnapshot(proposalSnapshot('plan'));
      store.submitRationale({ rationale: '', response: 'no' });
      store.recordProposalChoice(1, 'hold');
      store.keepProposalSnapshot({ ...proposalSnapshot('plan'), handle: 1 });
      fixture.detectChanges();

      const cards = fixture.nativeElement.querySelectorAll('.dl-review-card') as NodeListOf<HTMLElement>;
      expect(cards.length).toBe(2);
      expect(cards[0].querySelector('.dl-review-card__outcome')?.textContent)
        .toContain(TestBed.inject(LanguageService).t('log.reviewDecisionPlan'));
      expect(cards[1].querySelector('.dl-reflection-eyebrow')).toBeNull();
      expect(cards[1].querySelector('.dl-review-card__forecast')).toBeNull();
      expect(cards[1].querySelector('.dl-review-card__actions')).toBeNull();
      expect(cards[0].querySelector('.dl-review-card__number')?.textContent).toContain('#1');
      expect(cards[1].querySelector('.dl-review-card__number')?.textContent).toContain('#2');
      const summary = fixture.nativeElement.querySelector('.dl-review-summary') as HTMLDetailsElement;
      expect(summary.open).toBeFalse();
      expect(summary.querySelector('.dl-summary')).toBeTruthy();
      expect(cards[1].querySelector('app-reflection-prompt')).toBeTruthy();
      const alternatives = cards[1].querySelector<HTMLDetailsElement>('.dl-review-card__alternatives')!;
      expect(alternatives.open).toBeFalse();
      expect(alternatives.querySelector('app-proposal-compare')).toBeTruthy();
      expect(cards[0].querySelector('app-reflection-prompt')).toBeNull();
      expect(cards[0].querySelector('.dl-review-card__title')?.textContent)
        .toContain(fixture.componentInstance.trainName(0));
      expect(cards[1].querySelector('.rp-close')).toBeNull();
      expect(cards[1].querySelector('.rp-progress span')).toBeNull();
      store.submitRationale({ rationale: '', response: 'no' });
      fixture.detectChanges();
      expect(cards[1].querySelector('app-reflection-prompt')).toBeNull();
      expect(cards[0].querySelector('app-proposal-compare')).toBeTruthy();
      expect(store.openReflections().length).toBe(0);
    });

    it('separates the initial option pill from the actually applied plan, AI or human course', () => {
      TestBed.configureTestingModule({
        imports: [DecisionLogPanelComponent],
        providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting(), provideTourContextStub(true)],
      });
      const store = TestBed.inject(SessionStore);
      store.session.set({ id: 'sess-1' } as SessionInfo);
      store.interactionMode.set('co-learning');
      const i18n = TestBed.inject(LanguageService);
      store.recordProposalChoice(0, 'proceed');
      store.keepProposalSnapshot({ ...proposalSnapshot('plan'), option: 'proceed' });
      store.recordProposalChoice(0, 'accept');
      store.keepProposalSnapshot({ ...proposalSnapshot('ai'), option: 'hold' });
      store.recordProposalChoice(0, 'reroute');
      store.keepProposalSnapshot({ ...proposalSnapshot('human'), option: 'reroute' });
      store.recordProposalChoice(0, 'proceed');
      const fixture = TestBed.createComponent(DecisionLogPanelComponent);
      fixture.componentInstance.embedded = true;
      fixture.componentInstance.review = true;
      fixture.detectChanges();
      const cards = fixture.nativeElement.querySelectorAll('.dl-review-card') as NodeListOf<HTMLElement>;
      expect(cards[0].querySelector('.dl-option-pill')?.textContent).toBe(i18n.t('proposals.option.proceed'));
      expect(cards[0].querySelectorAll('.dl-review-card__number').length).toBe(1);
      expect(cards[0].querySelector('.dl-review-card__outcome')?.textContent).toContain(i18n.t('log.reviewDecisionPlan'));
      expect(cards[1].querySelector('.dl-option-pill')?.textContent).toBe(i18n.t('proposals.option.hold'));
      expect(cards[1].querySelector('.dl-review-card__outcome strong')?.textContent)
        .toContain(`(${i18n.t('proposals.aiSub')}).`);
      expect(cards[2].querySelector('.dl-review-card__outcome')?.textContent)
        .toContain(i18n.t('log.reviewDecisionHuman', { option: i18n.t('proposals.option.reroute') }));
      expect(cards[3].querySelector('.dl-option-pill')).toBeNull();
      expect(cards[3].querySelector('.dl-review-card__outcome')?.textContent).toContain(fixture.componentInstance.actionLabel('proceed'));
      expect(cards[0].querySelector('.dl-review-card__choice app-proposal-compare')).toBeTruthy();
      const steps = cards[0].querySelectorAll('.dl-review-card__sequence > .dl-review-step');
      expect(steps.length).toBe(2);
      expect(steps[0].classList).toContain('dl-review-card__initial');
      expect(steps[1].querySelector('.dl-review-step__label')?.textContent).toContain(i18n.t('log.reviewStepThen'));
      expect(cards[3].querySelectorAll('.dl-review-card__sequence > .dl-review-step').length).toBe(1);
    });
  });

  it('shows one at a time: a second decision only raises the open count', () => {
    const fixture = create(true);
    store.recordProposalChoice(0, 'proceed');
    store.recordProposalChoice(1, 'proceed');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.dl-reflection').length).toBe(1);
    expect(fixture.componentInstance.openCount()).toBe(2);
  });

  it('stays while the entries are hidden', () => {
    const fixture = create(true);
    store.recordProposalChoice(0, 'proceed');
    fixture.componentInstance.toggleCollapsed();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.dl-list')).toBeNull();
    expect(fixture.nativeElement.querySelector('.dl-reflection')).toBeTruthy();
  });

  it('is gone once answered', () => {
    const fixture = create(true);
    store.recordProposalChoice(0, 'proceed');
    store.submitRationale({ rationale: '', response: 'no' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.dl-reflection')).toBeNull();
  });

  it('shows the decided options between its heading and its questions, when they were kept', () => {
    const fixture = create(true);
    store.recordProposalChoice(0, 'proceed');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.dl-decided')).withContext('none kept').toBeNull();
    store.keepProposalSnapshot(proposalSnapshot('plan'));
    fixture.detectChanges();
    const section: HTMLElement = fixture.nativeElement.querySelector('.dl-reflection');
    const children = [...section.children].map((c) => c.className || c.tagName.toLowerCase());
    expect(children).toEqual(['dl-reflection-eyebrow', 'dl-decided', 'app-reflection-prompt']);
    expect(section.querySelector('.dl-decided app-proposal-compare .pc-take')).toBeNull();
  });

  it('is not shown in a tour that does not ask for reasons', () => {
    const fixture = create(false);
    store.recordProposalChoice(0, 'proceed');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.dl-reflection')).toBeNull();
  });
});

/** A past decision opened again with «Ansehen», where the reflection is
 *  asked, read-only, one at a time (docs/plans/reflection-inline.md §4.8, D29). */
describe('DecisionLogPanelComponent — opening a past decision', () => {
  let store: SessionStore;

  function create(reasonDialog = false) {
    TestBed.configureTestingModule({
      imports: [DecisionLogPanelComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting(), provideTourContextStub(reasonDialog)],
    });
    store = TestBed.inject(SessionStore);
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.interactionMode.set('co-learning');
    store.queueReflections.set(reasonDialog);
    const fixture = TestBed.createComponent(DecisionLogPanelComponent);
    fixture.componentInstance.embedded = true;
    fixture.detectChanges();
    return fixture;
  }

  const view = (el: HTMLElement) => el.querySelector<HTMLButtonElement>('.dl-view')!;

  afterEach(() => TestBed.resetTestingModule());

  it('offers «Ansehen» only where the options were kept, and shows them below the entries', () => {
    const fixture = create();
    store.recordProposalChoice(0, 'proceed');
    store.recordProposalChoice(1, 'proceed');
    store.keepProposalSnapshot(proposalSnapshot('plan'));
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const buttons = el.querySelectorAll<HTMLButtonElement>('.dl-view');
    expect(buttons.length).withContext('train 1 has none kept').toBe(1);
    expect(buttons[0].getAttribute('data-log')).toBe('log.viewDecision');
    buttons[0].click();
    fixture.detectChanges();
    const section = el.querySelector<HTMLElement>('.dl-reflection--viewed')!;
    expect(section).toBeTruthy();
    expect(el.querySelector('.dl-entry .dl-decided')).withContext('not inside the entry').toBeNull();
    expect(el.querySelector('.dl-list')!.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(section.querySelector('app-proposal-compare .pc-course--plan .pc-taken')).toBeTruthy();
    expect(section.querySelector('.pc-take')).toBeNull();
    expect(section.querySelector('app-reflection-prompt')).toBeNull();
    expect(view(el).getAttribute('data-log')).toBe('log.hideDecision');
    view(el).click();
    fixture.detectChanges();
    expect(el.querySelector('.dl-reflection--viewed')).toBeNull();
  });

  it('takes the place of the shown reflection, which stays open and comes back with «Reflexion nachtragen»', () => {
    const fixture = create(true);
    store.recordProposalChoice(0, 'proceed');
    store.keepProposalSnapshot(proposalSnapshot('plan'));
    store.submitRationale({ rationale: '', response: 'no' });
    store.recordProposalChoice(1, 'proceed');
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const open = store.pendingRationale()!.decisionSeq;
    expect(el.querySelector('.dl-reflection app-reflection-prompt')).toBeTruthy();
    view(el).click();
    fixture.detectChanges();
    expect(el.querySelectorAll('.dl-reflection').length).withContext('one item at a time').toBe(1);
    expect(el.querySelector('.dl-reflection--viewed')).toBeTruthy();
    expect(el.querySelector('app-reflection-prompt')).toBeNull();
    expect(store.pendingRationale()).withContext('closed, as with ×').toBeNull();
    expect(store.openReflectionSeqs().has(open)).withContext('still open').toBeTrue();
    expect(store.canReopenRationale()).withContext('the guide can bring it back').toBeTrue();
    view(el).click();
    fixture.detectChanges();
    expect(el.querySelector('.dl-reflection')).withContext('«Ausblenden» shows nothing').toBeNull();
    el.querySelector<HTMLButtonElement>('.dl-reflect')!.click();
    fixture.detectChanges();
    expect(store.pendingRationale()?.decisionSeq).toBe(open);
    expect(el.querySelector('.dl-reflection app-reflection-prompt')).toBeTruthy();
  });

  it('gives an entry with an open reflection only «Reflexion nachtragen»', () => {
    const fixture = create(true);
    store.recordProposalChoice(0, 'proceed');
    store.keepProposalSnapshot(proposalSnapshot('plan'));
    store.dismissRationale();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.dl-view')).toBeNull();
    expect(el.querySelector('.dl-reflect')).toBeTruthy();
  });

  it('gives way to «Reflexion nachtragen»', () => {
    const fixture = create(true);
    store.recordProposalChoice(0, 'proceed');
    store.keepProposalSnapshot(proposalSnapshot('plan'));
    store.submitRationale({ rationale: '', response: 'no' });
    store.recordProposalChoice(1, 'proceed');
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    view(el).click();
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('.dl-reflect')!.click();
    fixture.detectChanges();
    expect(el.querySelector('.dl-reflection--viewed')).toBeNull();
    expect(el.querySelector('.dl-reflection app-reflection-prompt')).toBeTruthy();
  });

  it('gives way to a new reflection', () => {
    const fixture = create(true);
    store.recordProposalChoice(0, 'proceed');
    store.keepProposalSnapshot(proposalSnapshot('plan'));
    store.submitRationale({ rationale: '', response: 'no' });
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    view(el).click();
    fixture.detectChanges();
    expect(el.querySelector('.dl-reflection--viewed')).toBeTruthy();
    store.recordProposalChoice(1, 'proceed');
    fixture.detectChanges();
    expect(el.querySelector('.dl-reflection--viewed')).toBeNull();
    expect(el.querySelector('.dl-reflection app-reflection-prompt')).toBeTruthy();
  });
});

/** A new reflection is brought into view inside its panel only
 *  (docs/plans/reflection-inline.md §4.2). */
describe('scrollIntoPanel', () => {
  let column: HTMLElement;

  afterEach(() => column.remove());

  it('scrolls the panel body to the reflection, and not the column around it', () => {
    column = document.createElement('div');
    column.style.cssText = 'height: 100px; overflow: auto';
    column.innerHTML = `
      <div class="layout-panel-shell__body--scroll" style="height: 150px; overflow: auto">
        <div style="height: 400px"></div>
        <section class="dl-reflection" style="height: 20px"></section>
      </div>
      <div style="height: 400px"></div>`;
    document.body.appendChild(column);
    const body = column.querySelector<HTMLElement>('.layout-panel-shell__body--scroll')!;
    scrollIntoPanel(column.querySelector<HTMLElement>('.dl-reflection')!);
    expect(body.scrollTop).toBeGreaterThan(0);
    expect(column.scrollTop).toBe(0);
  });

  it('leaves a reflection that is already in view where it is', () => {
    column = document.createElement('div');
    column.innerHTML = `
      <div class="layout-panel-shell__body--scroll" style="height: 150px; overflow: auto">
        <section class="dl-reflection" style="height: 20px"></section>
        <div style="height: 400px"></div>
      </div>`;
    document.body.appendChild(column);
    const body = column.querySelector<HTMLElement>('.layout-panel-shell__body--scroll')!;
    scrollIntoPanel(column.querySelector<HTMLElement>('.dl-reflection')!);
    expect(body.scrollTop).toBe(0);
  });
});
