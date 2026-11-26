import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LanguageService } from '../../core/i18n/language.service';
import { SessionInfo } from '../../core/models';
import { SessionStore } from '../../core/session.store';
import { provideTranslocoTesting } from '../../testing/transloco-testing';
import { UiConfigService } from '../../core/config/ui-config.service';
import { REFLECTION_QUESTION_POOL } from '../../core/reflection-questions';
import { reflectionAnswers, ReflectionPromptComponent } from './reflection-prompt.component';
import { proposalSnapshot } from '../../testing/proposal-snapshot';
import { LearningStore } from '../../core/learning-store.service';
import { PERSIST_SESSION_PREFERENCES } from '../../core/session-preferences';

/** The same order after every decision, not one drawn per decision
 *  (docs/plans/reflection-question-order.md). */
describe('reflection-prompt: question order', () => {
  afterEach(() => {
    jasmine.clock().uninstall();
    TestBed.resetTestingModule();
  });

  it('asks the questions in the same order for decisions taken at different times', () => {
    TestBed.configureTestingModule({
      imports: [ReflectionPromptComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    const store = TestBed.inject(SessionStore);
    const i18n = TestBed.inject(LanguageService);
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.interactionMode.set('co-learning');
    store.queueReflections.set(true);
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date(1726000000000));
    store.recordProposalChoice(0, 'proceed');
    jasmine.clock().mockDate(new Date(1726000123457));
    store.recordProposalChoice(1, 'proceed');
    const [first, second] = store.openReflections().map((r) => r.decisionSeq);
    expect(store.openReflections()[0].timestamp).not.toBe(store.openReflections()[1].timestamp);

    const fixture = TestBed.createComponent(ReflectionPromptComponent);
    const el: HTMLElement = fixture.nativeElement;
    const labels = () => [...el.querySelectorAll('.rp-q > .rp-q-label')].slice(1).map((l) => l.textContent?.trim());
    for (const seq of [first, second]) {
      store.reopenRationale(seq);
      fixture.detectChanges();
      expect(fixture.componentInstance.shown()).withContext(`decision ${seq}`).toEqual([...REFLECTION_QUESTION_POOL]);
      expect(labels()).toEqual(REFLECTION_QUESTION_POOL.map((q) => i18n.t(`reflectionPrompt.q.${q}`)));
    }
  });

  // Through the real service and its signal, from the deployment file to the
  // prompt: the order follows when the file is read after the prompt showed.
  it('asks them in the order the deployment file sets', async () => {
    TestBed.configureTestingModule({
      imports: [ReflectionPromptComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    const store = TestBed.inject(SessionStore);
    const config = TestBed.inject(UiConfigService);
    const http = TestBed.inject(HttpTestingController);
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.interactionMode.set('co-learning');
    store.recordProposalChoice(0, 'proceed');
    const fixture = TestBed.createComponent(ReflectionPromptComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.shown()).toEqual([...REFLECTION_QUESTION_POOL]);

    const loaded = config.load('ui-config.json');
    http.expectOne('ui-config.json').flush({ reflectionPromptQuestionOrder: ['tradeoff'] });
    await loaded;
    fixture.detectChanges();
    expect(fixture.componentInstance.shown()).toEqual(['tradeoff', 'gut', 'missing']);
  });
});

describe('reflection-prompt: serialised answers', () => {
  it('omits every unanswered question', () => {
    expect(reflectionAnswers(null, new Set(), '   ')).toEqual({});
  });

  describe('reflection-prompt: decision concerns in review', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('records both concerns without a preference response and keeps the original decision', () => {
      TestBed.configureTestingModule({
        imports: [ReflectionPromptComponent],
        providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
      });
      const store = TestBed.inject(SessionStore);
      store.session.set({ id: 'sess-1' } as SessionInfo);
      store.interactionMode.set('co-learning');
      store.queueReflections.set(true);
      store.recordProposalChoice(0, 'proceed');
      store.recordProposalChoice(1, 'hold');
      const first = store.decisionLog()[0];
      const fixture = TestBed.createComponent(ReflectionPromptComponent);
      fixture.componentInstance.review = true;
      fixture.detectChanges();

      fixture.componentInstance.toggleConcern('notRemembered');
      fixture.componentInstance.toggleConcern('notIntended');
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.rp-hypothesis')).toBeNull();
      fixture.componentInstance.submitConcerns();
      fixture.detectChanges();

      const entry = store.decisionLog()[0];
      expect(entry.action).toBe(first.action);
      expect(entry.reflection?.['decisionConcern']).toBe('notRemembered,notIntended');
      expect(entry.hypothesisResponse).toBeUndefined();
      expect(entry.preferenceHypothesis).toBeUndefined();
      expect(entry.reflectedAt).toEqual(jasmine.any(Number));
      expect(store.openReflections().length).toBe(1);
      expect(store.pendingRationale()?.handle).toBe(1);
    });

    it('keeps an unsent concern when the prompt closes and reopens', () => {
      TestBed.configureTestingModule({
        imports: [ReflectionPromptComponent],
        providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
      });
      const store = TestBed.inject(SessionStore);
      store.session.set({ id: 'sess-1' } as SessionInfo);
      store.interactionMode.set('co-learning');
      store.queueReflections.set(true);
      store.recordProposalChoice(0, 'proceed');
      const seq = store.pendingRationale()!.decisionSeq;
      const fixture = TestBed.createComponent(ReflectionPromptComponent);
      fixture.componentInstance.review = true;
      fixture.detectChanges();
      fixture.componentInstance.toggleConcern('notIntended');
      fixture.detectChanges();
      fixture.destroy();
      store.reopenRationale(seq);
      const again = TestBed.createComponent(ReflectionPromptComponent);
      again.componentInstance.review = true;
      again.detectChanges();
      expect([...again.componentInstance.concerns()]).toEqual(['notIntended']);
      again.componentInstance.submitConcerns();
      expect(store.decisionLog()[0].reflection?.['decisionConcern']).toBe('notIntended');
    });
  });

  it('stores chip answers as ids and the trade-off trimmed', () => {
    expect(reflectionAnswers('against', new Set(['duration', 'otherTrains']), '  later arrival  ')).toEqual({
      gut: 'against',
      missing: 'duration,otherTrains',
      tradeoff: 'later arrival',
    });
  });

  it('keeps a partial answer partial', () => {
    expect(reflectionAnswers(null, new Set(['nothing']), '')).toEqual({ missing: 'nothing' });
  });
});

/** A choice in the decision panel stores a placeholder action; the prompt
 *  names the logged choice (docs/plans/reflection-inline.md D8). */
describe('reflection-prompt: the decision it names', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('reads «Plan behalten» as proceeding, not as rerouting', () => {
    TestBed.configureTestingModule({
      imports: [ReflectionPromptComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    const store = TestBed.inject(SessionStore);
    const i18n = TestBed.inject(LanguageService);
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.interactionMode.set('co-learning');
    store.recordProposalChoice(0, 'proceed');
    const prompt = TestBed.createComponent(ReflectionPromptComponent).componentInstance;
    expect(prompt.strategyLabel()).toBe(i18n.t('proposals.option.proceed', undefined, 'Proceed'));
    expect(prompt.strategyLabel()).not.toBe(i18n.t('proposals.option.reroute', undefined, 'Reroute'));
  });

  (['hold', null] as const).forEach((option) => {
    it(`in review, shows and saves the same hypothesis with initial option ${option}`, () => {
      TestBed.configureTestingModule({
        imports: [ReflectionPromptComponent],
        providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
      });
      const store = TestBed.inject(SessionStore);
      store.session.set({ id: 'sess-1' } as SessionInfo);
      store.interactionMode.set('co-learning');
      store.queueReflections.set(true);
      store.recordProposalChoice(0, 'proceed');
      store.keepProposalSnapshot({ ...proposalSnapshot('plan'), option });
      const fixture = TestBed.createComponent(ReflectionPromptComponent);
      fixture.componentInstance.review = true;
      fixture.detectChanges();
      fixture.componentInstance.setRemembered('yes');
      for (let n = 0; n < 5; n++) fixture.componentInstance.moveReview(1);
      fixture.detectChanges();
      const el: HTMLElement = fixture.nativeElement;
      const yes = el.querySelector<HTMLButtonElement>('[data-log="reflectionPrompt.correctYes"]')!;
      const no = el.querySelector<HTMLButtonElement>('[data-log="reflectionPrompt.correctNo"]')!;
      const save = el.querySelector<HTMLButtonElement>('[data-log="reflectionPrompt.saveReview"]')!;
      const hypothesis = el.querySelector('.rp-hypothesis > p')!;
      const displayedHypothesis = hypothesis.textContent;
      const i18n = TestBed.inject(LanguageService);
      expect(el.querySelector('.rp--review > .rp-head, .rp--review > p')).toBeNull();
      expect(el.querySelector('.rp-hypothesis .rp-q-label')?.textContent).toBe(i18n.t('rationale.hypothesisLabel'));
      expect(hypothesis.querySelector('strong')?.textContent)
        .toBe(i18n.t(option ? 'proposals.option.hold' : 'log.reviewKeptPlan'));
      expect(yes.closest('.rp-hypothesis')).toBeTruthy();
      expect(no.closest('.rp-hypothesis')).toBeTruthy();
      expect(save.disabled).toBeTrue();
      expect(yes.disabled).toBeFalse();
      no.click();
      fixture.detectChanges();
      expect(store.openReflections().length).toBe(1);
      expect(no.getAttribute('aria-pressed')).toBe('true');
      expect(save.disabled).toBeFalse();
      save.click();
      fixture.detectChanges();
      expect(store.openReflections().length).toBe(0);
      expect(store.decisionLog()[0].hypothesisResponse).toBe('no');
      expect(store.decisionLog()[0].preferenceHypothesis).toBe(displayedHypothesis);
    });
  });

    it('requires a factor to save a rule, and keeps the selected answer in a draft', () => {
      TestBed.configureTestingModule({
        imports: [ReflectionPromptComponent],
        providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
      });
      const store = TestBed.inject(SessionStore);
      store.session.set({ id: 'sess-1' } as SessionInfo);
      store.interactionMode.set('co-learning');
      store.queueReflections.set(true);
      store.recordProposalChoice(0, 'proceed');
      const fixture = TestBed.createComponent(ReflectionPromptComponent);
      fixture.componentInstance.review = true;
      fixture.detectChanges();
      fixture.componentInstance.setRemembered('yes');
      fixture.componentInstance.moveReview(1);
      fixture.componentInstance.toggleFactor('delay');
      for (let n = 0; n < 4; n++) fixture.componentInstance.moveReview(1);
      fixture.componentInstance.hypothesisResponse.set('yes');
      fixture.componentInstance.toggleRule();
      fixture.detectChanges();
      fixture.destroy();
      const again = TestBed.createComponent(ReflectionPromptComponent);
      again.componentInstance.review = true;
      again.detectChanges();
      expect(again.componentInstance.hypothesisResponse()).toBe('yes');
      expect(again.componentInstance.remembersDecision()).toBe('yes');
      expect(again.componentInstance.makeRule()).toBeTrue();
      expect(again.componentInstance.currentQuestion()).toBe('hypothesis');
      again.componentInstance.toggleFactor('delay');
      again.detectChanges();
      expect(again.componentInstance.canSaveReview()).toBeFalse();
      again.componentInstance.saveReview();
      expect(store.openReflections().length).toBe(1);
      again.componentInstance.toggleFactor('delay');
      again.detectChanges();
      again.componentInstance.saveReview();
      expect(store.openReflections().length).toBe(0);
      expect(store.decisionLog()[0].hypothesisResponse).toBe('yes');
    });

  it('asks one question at a time, keeps Back answers, and preserves the configured order', async () => {
    TestBed.configureTestingModule({
      imports: [ReflectionPromptComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    const store = TestBed.inject(SessionStore);
    const config = TestBed.inject(UiConfigService);
    const loaded = config.load('review-ui-config.json');
    TestBed.inject(HttpTestingController).expectOne('review-ui-config.json')
      .flush({ reflectionPromptQuestionOrder: ['tradeoff', 'gut', 'missing'] });
    await loaded;
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.interactionMode.set('co-learning');
    store.queueReflections.set(true);
    store.recordProposalChoice(0, 'proceed');
    const fixture = TestBed.createComponent(ReflectionPromptComponent);
    fixture.componentInstance.review = true;
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const prompt = fixture.componentInstance;
    expect(prompt.currentQuestion()).toBe('concerns');
    expect(el.querySelectorAll('.rp-q').length).toBe(1);
    expect(el.querySelector('.rp-hypothesis')).toBeNull();
    expect(el.querySelector<HTMLButtonElement>('[data-log="reflectionPrompt.reviewNext"]')!.disabled).toBeTrue();
    prompt.moveReview(1);
    expect(prompt.currentQuestion()).toBe('concerns');
    prompt.setRemembered('yes');
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('[data-log="reflectionPrompt.reviewNext"]')!.click();
    fixture.detectChanges();
    expect(prompt.currentQuestion()).toBe('factors');
    prompt.toggleFactor('delay');
    prompt.moveReview(1);
    fixture.detectChanges();
    expect(prompt.currentQuestion()).toBe('tradeoff');
    expect(el.querySelectorAll('.rp-q').length).toBe(1);
    prompt.tradeoff.set('A later arrival');
    prompt.moveReview(-1);
    fixture.detectChanges();
    expect([...prompt.selectedFactors()]).toEqual(['delay']);
    prompt.moveReview(1);
    fixture.detectChanges();
    expect(el.querySelector<HTMLInputElement>('.rp-text')?.value).toBe('A later arrival');
    prompt.moveReview(1);
    prompt.moveReview(1);
    prompt.moveReview(1);
    fixture.detectChanges();
    expect(prompt.currentQuestion()).toBe('hypothesis');
    expect(el.querySelectorAll('.rp-q').length).toBe(0);
    expect(el.querySelector('.rp-hypothesis')).toBeTruthy();
    expect(store.openReflections().length).toBe(1);
    expect(el.querySelector('[data-log="reflectionPrompt.reviewBack"]')).toBeNull();
    const answers = el.querySelector<HTMLDetailsElement>('.rp-result-answers')!;
    answers.open = true;
    answers.querySelector<HTMLButtonElement>('[data-log="reflectionPrompt.editAnswers"]')!.click();
    fixture.detectChanges();
    expect(prompt.currentQuestion()).toBe('factors');
    expect([...prompt.selectedFactors()]).toEqual(['delay']);
    expect(el.querySelector('[data-log="reflectionPrompt.reviewBack"]')).toBeTruthy();
    prompt.moveReview(1);
    fixture.detectChanges();
    expect(el.querySelector<HTMLInputElement>('.rp-text')?.value).toBe('A later arrival');
    prompt.tradeoff.set('A longer wait');
    for (let n = 0; n < 3; n++) prompt.moveReview(1);
    fixture.detectChanges();
    expect(el.querySelector('.rp-result-answers')?.textContent).toContain('A longer wait');
    prompt.hypothesisResponse.set('no');
    prompt.saveReview();
    expect(store.decisionLog()[0].reflection).toEqual({ tradeoff: 'A longer wait' });
  });
});

describe('reflection-prompt: memory gate and explicit rule opt-in', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ReflectionPromptComponent],
      providers: [
        ...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting(),
        { provide: PERSIST_SESSION_PREFERENCES, useValue: false },
      ],
    });
    const store = TestBed.inject(SessionStore);
    store.interactionMode.set('co-learning');
    store.queueReflections.set(true);
    store.recordProposalChoice(0, 'hold');
  });
  afterEach(() => TestBed.resetTestingModule());

  it('saves No without showing follow-up questions or creating preference evidence', () => {
    const fixture = TestBed.createComponent(ReflectionPromptComponent);
    fixture.componentInstance.review = true;
    fixture.detectChanges();
    const prompt = fixture.componentInstance;
    const store = TestBed.inject(SessionStore);
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.rp-title')?.textContent).toContain(TestBed.inject(LanguageService).t('reflectionPrompt.rememberQuestion'));
    el.querySelector<HTMLButtonElement>('[data-log="reflectionPrompt.rememberNo"]')!.click();
    fixture.detectChanges();
    prompt.moveReview(1);
    fixture.detectChanges();
    expect(prompt.currentQuestion()).toBe('concerns');
    expect(el.querySelector('.rp-hypothesis')).toBeNull();
    expect(el.querySelector('[data-log="reflectionPrompt.reviewNext"]')).toBeNull();
    el.querySelector<HTMLButtonElement>('[data-log="reflectionPrompt.concern.save"]')!.click();
    expect(store.openReflections()).toEqual([]);
    expect(store.decisionLog()[0].reflection?.['decisionConcern']).toBe('notRemembered');
    expect(store.decisionLog()[0].preferenceHypothesis).toBeUndefined();
    expect(TestBed.inject(LearningStore).records()).toEqual([]);
  });

  it('confirmation alone records a one-off, not a rule', () => {
    const fixture = TestBed.createComponent(ReflectionPromptComponent);
    fixture.componentInstance.review = true;
    fixture.detectChanges();
    const prompt = fixture.componentInstance;
    prompt.setRemembered('yes');
    for (let n = 0; n < 5; n++) prompt.moveReview(1);
    prompt.setHypothesisResponse('yes');
    fixture.detectChanges();
    expect(prompt.canSaveReview()).toBeTrue();
    expect(fixture.nativeElement.querySelector('[data-log="reflectionPrompt.makeRule"]').disabled).toBeTrue();
    prompt.saveReview();
    expect(TestBed.inject(SessionStore).decisionLog()[0].hypothesisResponse).toBe('once');
    expect(TestBed.inject(LearningStore).confirmedCount()).toBe(0);
    expect(TestBed.inject(LearningStore).records()[0].once).toBeTrue();
  });

  it('only creates a rule when explicitly opted in and drops that opt-in on rejection', () => {
    const fixture = TestBed.createComponent(ReflectionPromptComponent);
    fixture.componentInstance.review = true;
    fixture.detectChanges();
    const prompt = fixture.componentInstance;
    prompt.setRemembered('yes');
    prompt.toggleFactor('delay');
    for (let n = 0; n < 5; n++) prompt.moveReview(1);
    prompt.setHypothesisResponse('yes');
    prompt.toggleRule();
    expect(prompt.makeRule()).toBeTrue();
    prompt.setHypothesisResponse('no');
    fixture.detectChanges();
    expect(prompt.makeRule()).toBeFalse();
    expect(fixture.nativeElement.querySelector('[data-log="reflectionPrompt.makeRule"]')).toBeNull();
    prompt.setHypothesisResponse('yes');
    expect(prompt.makeRule()).toBeFalse();
    prompt.toggleRule();
    prompt.saveReview();
    expect(TestBed.inject(SessionStore).decisionLog()[0].hypothesisResponse).toBe('yes');
    expect(TestBed.inject(LearningStore).confirmedCount()).toBe(1);
  });
});

/** Every question shows at once; a "more questions" link was overlooked
 *  (docs/plans/reflection-inline.md D18). */
describe('reflection-prompt: the questions it shows', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('shows the reason chips and every question of the pool, with no link for more', () => {
    TestBed.configureTestingModule({
      imports: [ReflectionPromptComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    const store = TestBed.inject(SessionStore);
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.interactionMode.set('co-learning');
    store.setReflectionQuestionLimit(1);
    store.recordProposalChoice(0, 'proceed');
    const fixture = TestBed.createComponent(ReflectionPromptComponent);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(fixture.componentInstance.shown().length).toBe(REFLECTION_QUESTION_POOL.length);
    expect(el.querySelectorAll('.rp-q').length).toBe(1 + REFLECTION_QUESTION_POOL.length);
    expect(el.querySelector('.rp-more')).toBeNull();
  });
});

/** What is typed and not sent is kept per decision, so showing another one,
 *  or the panel going away, loses nothing (docs/plans/reflection-inline.md D30). */
describe('reflection-prompt: unsent answers', () => {
  let store: SessionStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ReflectionPromptComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(SessionStore);
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.interactionMode.set('co-learning');
    store.queueReflections.set(true);
    store.recordProposalChoice(0, 'proceed');
    store.recordProposalChoice(1, 'proceed');
  });

  afterEach(() => TestBed.resetTestingModule());

  function type(fixture: ReturnType<typeof TestBed.createComponent<ReflectionPromptComponent>>) {
    const prompt = fixture.componentInstance;
    prompt.toggleFactor('delay');
    prompt.setGut('fit');
    prompt.toggleMissing('duration');
    prompt.tradeoff.set('Folgezug wartet');
    fixture.detectChanges();
  }

  function expectTyped(prompt: ReflectionPromptComponent) {
    expect([...prompt.selectedFactors()]).toEqual(['delay']);
    expect(prompt.gut()).toBe('fit');
    expect([...prompt.missing()]).toEqual(['duration']);
    expect(prompt.tradeoff()).toBe('Folgezug wartet');
  }

  it('starts from them when its decision is shown again', () => {
    const [first, second] = store.openReflections().map((r) => r.decisionSeq);
    const fixture = TestBed.createComponent(ReflectionPromptComponent);
    fixture.detectChanges();
    type(fixture);
    store.reopenRationale(second);
    fixture.detectChanges();
    const prompt = fixture.componentInstance;
    expect(prompt.selectedFactors().size).withContext('the other decision starts empty').toBe(0);
    expect(prompt.tradeoff()).toBe('');
    store.reopenRationale(first);
    fixture.detectChanges();
    expectTyped(prompt);
  });

  it('keeps them when the prompt goes away and comes back', () => {
    const fixture = TestBed.createComponent(ReflectionPromptComponent);
    fixture.detectChanges();
    type(fixture);
    fixture.destroy();
    const again = TestBed.createComponent(ReflectionPromptComponent);
    again.detectChanges();
    expectTyped(again.componentInstance);
  });

  /** docs/plans/plan-b-small-changes.md, item 7: no "Nur diesmal", and fixed
   *  click ids so the log doesn't read the buttons by position. */
  it('offers "as a rule" and "no" only, each with its click id', () => {
    const fixture = TestBed.createComponent(ReflectionPromptComponent);
    fixture.detectChanges();
    const ids = [...fixture.nativeElement.querySelectorAll('.rp-actions button')]
      .map((b: HTMLElement) => b.getAttribute('data-log'));
    expect(ids).toEqual(['rationale.yes', 'rationale.no']);
  });

  it('drops them once sent', () => {
    const first = store.openReflections()[0].decisionSeq;
    const fixture = TestBed.createComponent(ReflectionPromptComponent);
    fixture.detectChanges();
    type(fixture);
    fixture.componentInstance.submit('yes');
    fixture.detectChanges();
    expect(store.reflectionDraft(first)).toBeNull();
    expect(fixture.componentInstance.selectedFactors().size).withContext('the next decision starts empty').toBe(0);
  });
});
