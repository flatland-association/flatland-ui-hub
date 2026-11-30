import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { UiConfigService } from '../../core/config/ui-config.service';
import { TestBed } from '@angular/core/testing';
import { provideTourContextStub } from '../../testing/tour-context-stub';
import { SessionInfo, SessionState } from '../../core/models';
import { SessionStore } from '../../core/session.store';
import { provideTranslocoTesting } from '../../testing/transloco-testing';
import { ProposalCompareComponent } from './proposal-compare.component';
import { PanelFrameService } from '../../core/layout/panel-frame';
import { ReplayService } from '../../core/replay/replay.service';
import { ClickLogService } from '../../core/interaction-log/click-log.service';
import { ProposalChoiceService } from '../../core/proposals/proposal-choice.service';
import { proposalSnapshot } from '../../testing/proposal-snapshot';

/** The reflection is asked in the decision log, not in this panel
 *  (docs/plans/reflection-inline.md §4.2, D20). */
describe('ProposalCompareComponent — the reflection', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('is not shown here, also in a tour that asks for reasons', () => {
    TestBed.configureTestingModule({
      imports: [ProposalCompareComponent],
      providers: [
        ...provideTranslocoTesting(),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTourContextStub(true),
      ],
    });
    const store = TestBed.inject(SessionStore);
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.interactionMode.set('co-learning');
    store.queueReflections.set(true);
    const fixture = TestBed.createComponent(ProposalCompareComponent);
    fixture.componentInstance.embedded = true;
    fixture.detectChanges();
    store.recordProposalChoice(0, 'proceed');
    fixture.detectChanges();
    expect(store.pendingRationale()).not.toBeNull();
    expect(fixture.nativeElement.querySelector('app-reflection-prompt')).toBeNull();
  });
});

/** The panel closes once a course is taken (docs/plans/reflection-inline.md
 *  §4.8, D25); opening again is `ProposalChoiceService`'s. */
describe('ProposalCompareComponent — closing its frame', () => {
  let setExpanded: jasmine.Spy;
  let store: SessionStore;

  function create(replaying = false) {
    TestBed.configureTestingModule({
      imports: [ProposalCompareComponent],
      providers: [
        ...provideTranslocoTesting(),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTourContextStub(false),
        ...(replaying ? [{ provide: ReplayService, useValue: { active: () => true } }] : []),
      ],
    });
    setExpanded = spyOn(TestBed.inject(PanelFrameService), 'setExpanded');
    store = TestBed.inject(SessionStore);
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.interactionMode.set('co-learning');
    const fixture = TestBed.createComponent(ProposalCompareComponent);
    fixture.componentInstance.embedded = true;
    store.selectedHandle.set(0);
    fixture.detectChanges();
    TestBed.inject(ProposalChoiceService).choose(0, 'hold');
    fixture.detectChanges();
    setExpanded.calls.reset();
    return fixture;
  }

  afterEach(() => TestBed.resetTestingModule());

  it('closes once the participant\'s own option is taken', () => {
    create().componentInstance.commit();
    expect(setExpanded).toHaveBeenCalledOnceWith('proposal-compare', false);
  });

  it('leaves its frame alone in a replay', () => {
    create(true).componentInstance.commit();
    expect(setExpanded).not.toHaveBeenCalled();
  });

  it('keeps the options shown at the click, also when another train is selected before the answer', () => {
    const fixture = create();
    const http = TestBed.inject(HttpTestingController);
    const shown = proposalSnapshot('ai').result;
    http.match((req) => req.url.endsWith('/proposals')).forEach((req) => req.flush(shown));
    fixture.detectChanges();
    fixture.componentInstance.take('ai');
    store.selectedHandle.set(1);
    fixture.detectChanges();
    http.match((req) => req.url.endsWith('/proposals/apply')).forEach((req) => req.flush({ applied: 'ai', label: '', step: 7, policy: '' }));
    const seq = store.decisionLog().at(-1)!.seq;
    const kept = store.proposalSnapshots().get(seq);
    expect(kept?.handle).toBe(0);
    expect(kept?.result.handle).withContext("train 0's courses, not train 1's").toBe(0);
    expect(kept?.option).toBe('hold');
  });
});

/** A decided choice, read-only: the courses and the comparison, nothing to
 *  pick or take (docs/plans/reflection-inline.md §4.8, D26). */
describe('ProposalCompareComponent — decided', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('shows the courses and the comparison, the taken one marked, and nothing to pick or take', () => {
    TestBed.configureTestingModule({
      imports: [ProposalCompareComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting(), provideTourContextStub(true)],
    });
    const store = TestBed.inject(SessionStore);
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.selectedHandle.set(1);
    const fixture = TestBed.createComponent(ProposalCompareComponent);
    fixture.componentInstance.embedded = true;
    fixture.componentRef.setInput('decided', proposalSnapshot('plan'));
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll('.pc-course').length).toBe(2);
    expect(el.querySelector('.pc-compare')).toBeTruthy();
    expect(el.querySelector('.pc-course--plan .pc-taken')).toBeTruthy();
    expect(el.querySelector('.pc-options')).toBeNull();
    expect(el.querySelector('.pc-take')).toBeNull();
    expect(el.querySelector('.pc-note')).toBeNull();
    expect(el.querySelector('.pc-toggle')).withContext('no alternatives').toBeNull();
    expect(el.querySelector('.pc-course--empty')).withContext('no empty MENSCH column').toBeNull();
  });
});

/** A forecast can offer distinct complete RL courses. Inspecting one does not
 *  actuate anything; acceptance sends the exact course token the human saw. */
describe('ProposalCompareComponent — future AI courses', () => {
  function create() {
    TestBed.configureTestingModule({
      imports: [ProposalCompareComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting(), provideTourContextStub(false)],
    });
    const store = TestBed.inject(SessionStore);
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.selectedHandle.set(0);
    store.interactionMode.set('co-learning');
    const fixture = TestBed.createComponent(ProposalCompareComponent);
    fixture.componentInstance.embedded = true;
    fixture.detectChanges();
    return { fixture, store, http: TestBed.inject(HttpTestingController), component: fixture.componentInstance };
  }

  afterEach(() => TestBed.resetTestingModule());

  function courses() {
    const result = proposalSnapshot('ai').result;
    result.source_step = 7;
    Object.assign(result.variants[1], {
      source: 'uc2_rl', candidate_id: 'rl', preview_token: 'shown-rl', intervention: { kind: 'rl' },
    });
    Object.assign(result.ai_alternatives[0], {
      source: 'uc2_rl', candidate_id: 'wait-13-3', preview_token: 'shown-wait', matches_plan: false,
      intervention: { kind: 'wait', handle: 0, step: 13, wait_steps: 3 },
    });
    return result;
  }

  it('inspects an alternative without applying, then accepts that exact shown course', () => {
    const { fixture, component, http, store } = create();
    const result = courses();
    http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush(result));
    fixture.detectChanges();
    component.selectAlternative(component.alternatives()[0]);
    fixture.detectChanges();
    expect(component.ai()?.candidate_id).toBe('wait-13-3');
    expect(component.courseText(component.ai()!)).toBe('Wait 3 steps from step 13');
    expect(component.alternatives()[0].candidate_id).toBe('rl');
    expect(http.match((r) => r.url.endsWith('/proposals/apply')).length).toBe(0);
    component.take('ai');
    const request = http.expectOne((r) => r.url.endsWith('/proposals/apply'));
    expect(request.request.body).toEqual({
      variant: 'ai', handle: 0, priority: undefined,
      preview_token: 'shown-wait', candidate_id: 'wait-13-3', source_step: 7,
    });
    request.flush({ applied: 'ai', label: '', step: 7, policy: 'plan' });
    expect(store.proposalSnapshots().get(store.decisionLog().at(-1)!.seq)?.result.variants[1].candidate_id).toBe('wait-13-3');
  });

  /** A course taken for a step ahead (docs/plans/plan-b-log-findings.md §4.3, §4.5). */
  function takePending(component: ProposalCompareComponent, http: HttpTestingController, store: SessionStore) {
    store.state.set({ elapsed_steps: 7 } as SessionState);
    http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush(courses()));
    component.take('ai');
    http.expectOne((r) => r.url.endsWith('/proposals/apply'))
      .flush({ applied: 'ai', label: '', step: 7, policy: '', pending: true, activation_step: 9 });
    store.state.set({ elapsed_steps: 7, pending_course: { handle: 0, activation_step: 9 } } as SessionState);
  }

  it('says the trains run by the AI course only once it has taken over', () => {
    const { fixture, component, http, store } = create();
    takePending(component, http, store);
    fixture.detectChanges();
    const caveat = 'The trains now run by the AI’s plan.';
    expect(fixture.nativeElement.textContent).toContain('Until then the trains run as they do now.');
    expect(fixture.nativeElement.textContent).not.toContain(caveat);
    store.state.set({ elapsed_steps: 9, pending_course: null,
      course_activation: { handle: 0, step: 9, activation_step: 9, outcome: 'installed' } } as SessionState);
    fixture.detectChanges();
    expect(component.pendingActivation()).toBeNull();
    expect(component.appliedVariant()).toBe('ai');
  });

  /** Follow-up to #231 on the «Vorschau» (docs/plans/plan-b-round2-preview.md §3). */
  it('keeps a KI preview that is on drawn until the taken course takes over, and hides the switches once taken', () => {
    const { fixture, component, http, store } = create();
    const result = courses();
    const aiCourse = { '0': [{ step: 8, row: 1, col: 2 }] };
    result.variants[1].trajectories = aiCourse;
    store.state.set({ elapsed_steps: 7 } as SessionState);
    http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush(result));
    fixture.detectChanges();
    component.setPreview('ai', true);
    component.take('ai');
    http.expectOne((r) => r.url.endsWith('/proposals/apply'))
      .flush({ applied: 'ai', label: '', step: 7, policy: '', pending: true, activation_step: 9 });
    store.state.set({ elapsed_steps: 7, pending_course: { handle: 0, activation_step: 9 } } as SessionState);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.pc-preview')).toBeNull();
    expect(store.whatIfPreview()).toEqual({ baseline: aiCourse, branch: {}, handles: [0], source: 'proposals' });

    store.state.set({ elapsed_steps: 9, pending_course: null,
      course_activation: { handle: 0, step: 9, activation_step: 9, outcome: 'installed' } } as SessionState);
    fixture.detectChanges();
    expect(component.preview()).toEqual({ ai: false, human: false });
    expect(store.whatIfPreview()).toBeNull();
  });

  it('ends the kept KI preview when the pending course is rejected', () => {
    const { fixture, component, http, store } = create();
    const result = courses();
    result.variants[1].trajectories = { '0': [{ step: 8, row: 1, col: 2 }] };
    store.state.set({ elapsed_steps: 7 } as SessionState);
    http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush(result));
    component.setPreview('ai', true);
    component.take('ai');
    http.expectOne((r) => r.url.endsWith('/proposals/apply'))
      .flush({ applied: 'ai', label: '', step: 7, policy: '', pending: true, activation_step: 9 });
    store.state.set({ elapsed_steps: 7, pending_course: { handle: 0, activation_step: 9 } } as SessionState);
    fixture.detectChanges();
    expect(store.whatIfPreview()).not.toBeNull();
    store.state.set({ elapsed_steps: 9, pending_course: null,
      course_activation: { handle: 0, step: 9, activation_step: 9, outcome: 'rejected' } } as SessionState);
    fixture.detectChanges();
    expect(component.preview()).toEqual({ ai: false, human: false });
    expect(store.whatIfPreview()).toBeNull();
    // A new course is asked for; its switch starts off again (F-1 on #240).
    http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush(courses()));
    fixture.detectChanges();
    expect(store.whatIfPreview()).toBeNull();
    expect((fixture.nativeElement as HTMLElement).querySelector('.pc-course--ai .pc-preview')).not.toBeNull();
  });

  it('keeps drawing the taken KI course while it waits, also when an alternative is inspected meanwhile', () => {
    const { fixture, component, http, store } = create();
    const result = courses();
    const taken = { '0': [{ step: 8, row: 1, col: 2 }] };
    result.variants[1].trajectories = taken;
    result.ai_alternatives[0].trajectories = { '0': [{ step: 8, row: 3, col: 4 }] };
    store.state.set({ elapsed_steps: 7 } as SessionState);
    http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush(result));
    fixture.detectChanges();
    component.setPreview('ai', true);
    component.take('ai');
    http.expectOne((r) => r.url.endsWith('/proposals/apply'))
      .flush({ applied: 'ai', label: '', step: 7, policy: '', pending: true, activation_step: 9 });
    store.state.set({ elapsed_steps: 8, pending_course: { handle: 0, activation_step: 9 } } as SessionState);
    fixture.detectChanges();
    // Changing course again stays possible: the alternative is shown in the panel ...
    component.selectAlternative(component.alternatives()[0]);
    fixture.detectChanges();
    expect(component.ai()?.candidate_id).toBe('wait-13-3');
    // ... but the course that is coming is still the one taken.
    expect(store.whatIfPreview()).toEqual({ baseline: taken, branch: {}, handles: [0], source: 'proposals' });
  });

  it('stops waiting and asks again, without a message, when the pending course is cancelled', () => {
    const { fixture, component, http, store } = create();
    takePending(component, http, store);
    fixture.detectChanges();
    http.match((r) => r.url.endsWith('/proposals'));  // the refresh after the accept
    store.state.set({ elapsed_steps: 8, pending_course: null,
      course_activation: { handle: 0, step: 8, activation_step: 9, outcome: 'cancelled' } } as SessionState);
    fixture.detectChanges();
    expect(component.pendingActivation()).toBeNull();
    expect(component.appliedVariant()).toBeNull();
    expect(component.courseRejected()).toBeFalse();
    expect(http.match((r) => r.url.endsWith('/proposals')).length).toBe(1);
  });

  it('counts the AI deadline down every second, never ahead of the run, and stops offering it at 0 s (Q-5)', () => {
    jasmine.clock().install();
    try {
      const { fixture, component, http, store } = create();
      store.playSpeedBase.set(1 / 3);  // 3 s per step, as in Plan B
      store.playing.set(true);
      store.state.set({ elapsed_steps: 7 } as SessionState);
      http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush({ ...courses(), ai_activation_step: 9 }));
      fixture.detectChanges();
      const seen = [component.aiSecondsLeft()];
      for (let i = 0; i < 4; i++) { jasmine.clock().tick(1000); fixture.detectChanges(); seen.push(component.aiSecondsLeft()); }
      expect(seen).toEqual([6, 5, 4, 3, 3]);  // waits at 3 s for step 8
      store.state.set({ elapsed_steps: 8 } as SessionState);
      fixture.detectChanges();
      for (let i = 0; i < 3; i++) { jasmine.clock().tick(1000); fixture.detectChanges(); }
      expect(component.aiSecondsLeft()).toBe(0);
      const take = fixture.nativeElement.querySelector('.pc-take--ai') as HTMLButtonElement;
      expect(take.disabled).toBeTrue();
      store.playing.set(false);
      fixture.detectChanges();
      expect(component.aiSecondsLeft()).toBeNull();
    } finally {
      jasmine.clock().uninstall();
    }
  });

  it('greys out the AI course that ran out while a new one is computed', () => {
    const { fixture, component, http } = create();
    http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush(courses()));
    fixture.detectChanges();
    component.load(component.chosenOption());
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.pc-course--ai').classList).toContain('is-stale');
    expect(fixture.nativeElement.textContent).toContain('Computing a new AI course…');
  });

  /** docs/plans/plan-b-round2-colearning.md, item 3; plan-b-round2-general.md, item 7. */
  it('offers the human\'s options inside the Mensch box, without «Halten bis frei»', () => {
    const { fixture, http } = create();
    http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush(courses()));
    fixture.detectChanges();
    const groups = fixture.nativeElement.querySelectorAll('.pc-options') as NodeListOf<HTMLElement>;
    expect(groups.length).toBe(1);
    expect(groups[0].closest('.pc-course--human')).not.toBeNull();
    expect([...groups[0].querySelectorAll('button')].map((b) => b.textContent!.trim())).toEqual(['Hold', 'Proceed', 'Change route']);
  });

  /** docs/plans/plan-b-round2-recommendation.md, item 2. */
  it('leaves the Mensch box, its options and its bar out where the layout hides the human\'s option', () => {
    const { fixture, component, http } = create();
    TestBed.inject(UiConfigService).apply({ hidden: ['widget.proposal-compare.human'] });
    http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush(courses()));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.pc-course--human')).toBeNull();
    expect(el.querySelector('.pc-options')).toBeNull();
    expect(el.querySelectorAll('.pc-course').length).toBe(2);
    expect(el.textContent).toContain('Two courses for the chosen train');
    expect(component.comparison()![0].bars.map((b) => b.id)).toEqual(['plan', 'ai']);
  });

  /** docs/plans/uc2-rl-keep-human-decisions.md: uc2_rl keeps the other trains' stops. */
  for (const [keeps, text] of [
    [true, 'trains with your decision (stop, turn, reroute) keep it'],
    [false, 'The trains now run by the AI’s plan. “vs. plan”'],
  ] as const) {
    it(`says after taking the AI course whether the other trains keep their decisions (${keeps})`, () => {
      const { fixture, component, http } = create();
      http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush({ ...courses(), ai_keeps_overrides: keeps }));
      fixture.detectChanges();
      component.take('ai');
      http.expectOne((r) => r.url.endsWith('/proposals/apply')).flush({ applied: 'ai', label: '', step: 7, policy: 'plan' });
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain(text);
    });
  }

  /** docs/plans/plan-b-round2-preview.md §1–§3. */
  it('draws a course in the map and the ZWL only while its «Vorschau» is on, and stops once a course is taken', () => {
    const { fixture, component, http, store } = create();
    const result = courses();
    const aiCourse = { '0': [{ step: 8, row: 1, col: 2 }] };
    result.variants[1].trajectories = aiCourse;
    http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush(result));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(store.whatIfPreview()).toBeNull();
    // KI only: the Mensch box has no course to preview before an option is picked.
    expect(el.querySelector('.pc-course--ai [data-log="proposals.previewAi"]')).not.toBeNull();
    expect(el.querySelector('[data-log="proposals.previewHuman"]')).toBeNull();

    component.setPreview('ai', true);
    fixture.detectChanges();
    expect(store.whatIfPreview()).toEqual({ baseline: aiCourse, branch: {}, handles: [0], source: 'proposals' });
    expect(el.querySelector('.pc-course--ai .pc-preview-asof')?.textContent).toContain('7');

    component.take('ai');
    http.expectOne((r) => r.url.endsWith('/proposals/apply')).flush({ applied: 'ai', label: '', step: 7, policy: 'plan' });
    fixture.detectChanges();
    expect(store.whatIfPreview()).toBeNull();
    expect(component.preview()).toEqual({ ai: false, human: false });
  });

  it('offers the Mensch preview once the option\'s course is computed', () => {
    const { fixture, component, http, store } = create();
    http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush(courses()));
    component.choose('hold');
    fixture.detectChanges();
    const human = { ...proposalSnapshot().result.variants[0], id: 'human', trajectories: { '0': [{ step: 9, row: 1, col: 1 }] } };
    http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush({ ...courses(), variants: [...courses().variants, human] }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.pc-course--human [data-log="proposals.previewHuman"]')).not.toBeNull();
    component.setPreview('human', true);
    fixture.detectChanges();
    expect(store.whatIfPreview()?.branch).toEqual(human.trajectories);
    expect(store.whatIfPreview()?.baseline).toEqual({});
  });

  /** Review finding F-7 on #240: the click log says which way the switch went. */
  it('tells the click log whether a «Vorschau» click switched on or off', () => {
    const { fixture, component, http } = create();
    http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush(courses()));
    fixture.detectChanges();
    const object = spyOn(TestBed.inject(ClickLogService), 'object');
    component.setPreview('ai', true);
    component.setPreview('ai', false);
    expect(object.calls.allArgs()).toEqual([
      [{ kind: 'preview', handle: 0, course: 'ai', on: true }],
      [{ kind: 'preview', handle: 0, course: 'ai', on: false }],
    ]);
  });

  it('drops the preview when another train is selected', () => {
    const { fixture, component, http, store } = create();
    http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush(courses()));
    fixture.detectChanges();
    component.setPreview('ai', true);
    fixture.detectChanges();
    expect(store.whatIfPreview()).not.toBeNull();
    store.selectedHandle.set(1);
    fixture.detectChanges();
    expect(component.preview()).toEqual({ ai: false, human: false });
    expect(store.whatIfPreview()).toBeNull();
  });

  it('replaces a stale preview on conflict with a new one, without recording an accepted decision', () => {
    // A 409 asks again by itself and says so,
    // instead of leaving the participant an error and a refresh button.
    const { fixture, component, http, store } = create();
    http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush(courses()));
    fixture.detectChanges();
    const before = store.decisionLog().length;
    component.take('ai');
    http.expectOne((r) => r.url.endsWith('/proposals/apply')).flush(
      { detail: 'stale forecast' }, { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();
    expect(store.decisionLog().length).toBe(before);
    expect(fixture.nativeElement.textContent).toContain('no longer fitted the situation');
    const again = http.match((r) => r.url.endsWith('/proposals'));
    expect(again.length).toBe(1);
    again[0].flush({ ...courses(), step: 9 });
    fixture.detectChanges();
    expect(component.result()?.step).toBe(9);
    expect(store.decisionLog().length).toBe(before);
  });

  it('keeps the newer train forecast when an earlier response arrives last', () => {
    const { fixture, component, http, store } = create();
    const older = http.match((r) => r.url.endsWith('/proposals'));
    store.selectedHandle.set(1);
    fixture.detectChanges();
    const newer = http.match((r) => r.url.endsWith('/proposals'));
    const next = { ...courses(), handle: 1 };
    newer.forEach((r) => r.flush(next));
    older.forEach((r) => r.flush(courses()));
    expect(component.result()?.handle).toBe(1);
  });

  it('does not accept or select a course while a new forecast is pending', () => {
    const { fixture, component, http } = create();
    http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush(courses()));
    fixture.detectChanges();
    const before = component.ai()?.candidate_id;
    component.load('hold');
    component.selectAlternative(component.alternatives()[0]);
    component.take('ai');
    expect(component.ai()?.candidate_id).toBe(before);
    expect(http.match((r) => r.url.endsWith('/proposals/apply')).length).toBe(0);
  });

  it('does not record an old session acceptance in the newly opened session', () => {
    const { fixture, component, http, store } = create();
    const frames = spyOn(TestBed.inject(PanelFrameService), 'setExpanded');
    http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush(courses()));
    fixture.detectChanges();
    component.take('ai');
    const accepted = http.expectOne((r) => r.url.endsWith('/proposals/apply'));
    store.session.set({ id: 'new-session' } as SessionInfo);
    fixture.detectChanges();
    const before = store.decisionLog().length;
    accepted.flush({ applied: 'ai', label: '', step: 7, policy: 'plan' });
    expect(store.decisionLog().length).toBe(before);
    expect(frames).not.toHaveBeenCalled();
    expect(component.shownApplied()).toBeNull();
  });

  /** Review finding F-3 on #234, in Recommendation: no Mensch box, also before the first courses. */
  it('shows no options before the first courses where the layout hides the human\'s option', () => {
    const { fixture, http } = create();
    TestBed.inject(UiConfigService).apply({ hidden: ['widget.proposal-compare.human'] });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.pc-course--human')).withContext('loading').toBeNull();
    http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush({ detail: 'boom' }, { status: 500, statusText: 'Error' }));
    fixture.detectChanges();
    expect(el.querySelector('[data-log="proposals.refreshCourses"]')).withContext('failed').not.toBeNull();
    expect(el.querySelector('.pc-options')).withContext('failed').toBeNull();
  });

  /** Review finding F-3 on #234: no courses yet must not mean no options. */
  it('offers the options while the first courses load, and after they failed, and asks again on a pick', () => {
    const { fixture, http } = create();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const options = () => [...el.querySelectorAll('.pc-course--human .pc-option')] as HTMLButtonElement[];
    expect(options().length).withContext('loading').toBe(3);
    expect(options().every((b) => b.disabled)).withContext('disabled while loading').toBeTrue();

    http.match((r) => r.url.endsWith('/proposals')).forEach((r) => r.flush({ detail: 'boom' }, { status: 500, statusText: 'Error' }));
    fixture.detectChanges();
    expect(el.querySelector('[data-log="proposals.refreshCourses"]')).not.toBeNull();
    expect(options().length).withContext('failed').toBe(3);
    expect(options()[0].disabled).toBeFalse();

    options()[0].click();
    fixture.detectChanges();
    const asked = http.match((r) => r.url.endsWith('/proposals'));
    expect(asked.length).withContext('a pick asks again').toBe(1);
    expect(asked[0].request.params.get('option')).toBe('hold');
  });
});
