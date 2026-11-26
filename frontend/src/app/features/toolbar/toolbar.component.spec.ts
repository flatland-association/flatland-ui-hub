import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UiConfigService } from '../../core/config/ui-config.service';
import { TUTORIAL_PREVIEW } from '../../core/demo/tutorial-preview';
import { PolicyInfo, SessionInfo } from '../../core/models';
import { SessionStore } from '../../core/session.store';
import { provideTranslocoTesting } from '../../testing/transloco-testing';
import { ToolbarComponent } from './toolbar.component';

/** Four policies the session has enabled, as the backend would describe them. */
const POLICIES = [
  { id: 'deadlock_avoidance', label: 'DLA', is_default: true, show_in_ui: true },
  { id: 'shortest_path', label: 'Shortest path', show_in_ui: true },
  { id: 'goal_directed', label: 'Director planner', show_in_ui: true },
  { id: 'plan', label: 'Scripted plan', show_in_ui: false },
] as unknown as PolicyInfo[];

describe('ToolbarComponent — the policy selector', () => {
  let fixture: ComponentFixture<ToolbarComponent>;
  let cmp: ToolbarComponent;
  let store: SessionStore;
  let uiConfig: UiConfigService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ToolbarComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(ToolbarComponent);
    cmp = fixture.componentInstance;
    store = TestBed.inject(SessionStore);
    uiConfig = TestBed.inject(UiConfigService);

    (store as unknown as { _policies: { set(v: PolicyInfo[]): void } })._policies.set(POLICIES);
    cmp.enabledPolicyIds.set(POLICIES.map((p) => p.id));
  });

  const ids = () => cmp.selectablePolicies().map((p) => p.id);

  for (const actor of ['pf_ch_rl', 'uc2_rl'] as const) {
    it(`does not substitute a baseline for a blocked ${actor} selection`, () => {
      // The catalog marks the RL drivers as specialists (`PolicySpec.bundle`).
      (store as unknown as { _policies: { set(v: PolicyInfo[]): void } })._policies.set(
        [...POLICIES, { id: actor, label: actor, show_in_ui: true, specialist: true } as PolicyInfo]);
      store.setActivePolicy(actor);
      store.setEnabledControlPolicyIds(['deadlock_avoidance']);
      fixture.detectChanges();
      expect(cmp.policy()).toBe(actor);
      expect(cmp.missingRlSelection()).toBeTrue();
    });
  }

  it('offers every policy the session enabled when nothing is configured', () => {
    expect(ids()).toEqual(['deadlock_avoidance', 'shortest_path', 'goal_directed', 'plan']);
  });

  it('narrows the list to the allowlist', () => {
    uiConfig.apply({ policyAllowlist: ['deadlock_avoidance', 'plan'] });
    expect(ids()).toEqual(['deadlock_avoidance', 'plan']);
  });

  it('can only narrow — an allowlisted policy the session never enabled stays out', () => {
    cmp.enabledPolicyIds.set(['deadlock_avoidance']);
    uiConfig.apply({ policyAllowlist: ['deadlock_avoidance', 'goal_directed'] });
    expect(ids()).toEqual(['deadlock_avoidance']);
  });

  it('offers everything again once the restriction is dropped', () => {
    uiConfig.apply({ policyAllowlist: ['plan'] });
    uiConfig.apply({});
    expect(ids().length).toBe(4);
  });
});

describe('ToolbarComponent — hiding the selector', () => {
  let fixture: ComponentFixture<ToolbarComponent>;
  let cmp: ToolbarComponent;
  let store: SessionStore;
  let uiConfig: UiConfigService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ToolbarComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(ToolbarComponent);
    cmp = fixture.componentInstance;
    store = TestBed.inject(SessionStore);
    uiConfig = TestBed.inject(UiConfigService);

    (store as unknown as { _policies: { set(v: PolicyInfo[]): void } })._policies.set(POLICIES);
    cmp.enabledPolicyIds.set(POLICIES.map((p) => p.id));
    store.session.set({ id: 'test-session' } as never);
  });

  const selectShown = () => {
    fixture.detectChanges();
    return !!fixture.nativeElement.querySelector('.policy-select');
  };

  it('renders the dropdown while there is a choice', () => {
    uiConfig.apply({ policyAllowlist: ['deadlock_avoidance', 'plan'] });
    expect(selectShown()).toBeTrue();
  });

  // One allowed policy means nothing to pick, so the control is noise — and
  // naming that one policy is what says which the session runs (§4.3c).
  it('drops the dropdown when exactly one policy is allowed', () => {
    uiConfig.apply({ policyAllowlist: ['deadlock_avoidance'] });
    expect(selectShown()).toBeFalse();
  });

  it('drops the dropdown when the allowlist is empty', () => {
    uiConfig.apply({ policyAllowlist: [] });
    expect(selectShown()).toBeFalse();
  });
});

describe('ToolbarComponent — the run controls', () => {
  let fixture: ComponentFixture<ToolbarComponent>;
  let store: SessionStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ToolbarComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(ToolbarComponent);
    store = TestBed.inject(SessionStore);
    store.session.set({ id: 'sess-1' } as SessionInfo);
    fixture.detectChanges();
  });

  const logIds = () =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('[data-log]')).map((e) => e.getAttribute('data-log'));

  it('offers no step buttons (#167)', () => {
    expect(logIds()).toContain('toolbar.play');
    expect(logIds()).not.toContain('toolbar.step');
  });

  it('shows Play and the speed control by default', () => {
    expect(logIds()).toContain('toolbar.play');
    expect(logIds()).toContain('toolbar.speed');
  });

  it('hides Play/Pause and the speed control with control.playback (Plan B)', () => {
    TestBed.inject(UiConfigService).apply({ hidden: ['control.playback'] });
    fixture.detectChanges();
    expect(logIds()).not.toContain('toolbar.play');
    expect(logIds()).not.toContain('toolbar.pause');
    expect(logIds()).not.toContain('toolbar.speed');
  });

  it('says that the run stopped on an error, while it is stopped', () => {
    const notice = () => (fixture.nativeElement as HTMLElement).querySelector('.run-error');
    expect(notice()).toBeNull();
    store.runError.set({ message: 'policy raised', simStep: 40, at: 1 });
    store.playing.set(false);
    fixture.detectChanges();
    expect(notice()?.getAttribute('role')).toBe('alert');
    expect(notice()?.getAttribute('title')).toBe('policy raised');
    store.playing.set(true);
    fixture.detectChanges();
    expect(notice()).withContext('hidden while the run plays again').toBeNull();
  });

  it('draws the finish divider only when something stands left of the button', () => {
    fixture.componentRef.setInput('demoActive', true);
    fixture.detectChanges();
    const dividers = () => (fixture.nativeElement as HTMLElement).querySelectorAll('sbb-divider').length;
    expect(dividers()).toBe(1);
    TestBed.inject(UiConfigService).apply({ hidden: ['control.playback'] });
    fixture.detectChanges();
    expect(dividers()).toBe(0);
    store.message.set('Episode finished.');
    fixture.detectChanges();
    expect(dividers()).toBe(1);
  });
});

describe('ToolbarComponent — the policy it starts with', () => {
  it("starts from the session's policy, before any effect has run", () => {
    TestBed.configureTestingModule({
      imports: [ToolbarComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.inject(SessionStore).setActivePolicy('shortest_path');
    const fixture = TestBed.createComponent(ToolbarComponent);
    expect(fixture.componentInstance.policy()).toBe('shortest_path');
  });
});

describe('ToolbarComponent — the Plan B tutorial preview', () => {
  it('lets you pause and resume with the session policy without showing the speed control', () => {
    TestBed.configureTestingModule({
      imports: [ToolbarComponent],
      providers: [
        ...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting(),
        { provide: TUTORIAL_PREVIEW, useValue: true },
      ],
    });
    const store = TestBed.inject(SessionStore);
    const pause = spyOn(store, 'pause').and.callFake(() => store.playing.set(false));
    const play = spyOn(store, 'play');
    TestBed.inject(UiConfigService).apply({ hidden: ['control.playback'] });
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.setActivePolicy('deadlock_avoidance');
    store.playing.set(true);
    const fixture = TestBed.createComponent(ToolbarComponent);
    const element: HTMLElement = fixture.nativeElement;
    fixture.detectChanges();

    expect(element.querySelector('[data-log="toolbar.speed"]')).toBeNull();
    element.querySelector<HTMLElement>('[data-log="toolbar.pause"]')!.click();
    expect(pause).toHaveBeenCalledTimes(1);
    fixture.detectChanges();
    element.querySelector<HTMLElement>('[data-log="toolbar.play"]')!.click();
    expect(play).toHaveBeenCalledOnceWith('deadlock_avoidance', store.playSpeed());
  });

  it('shows Pause as a small icon-only button when compact', () => {
    TestBed.configureTestingModule({
      imports: [ToolbarComponent],
      providers: [
        ...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting(),
        { provide: TUTORIAL_PREVIEW, useValue: true },
      ],
    });
    const store = TestBed.inject(SessionStore);
    TestBed.inject(UiConfigService).apply({ hidden: ['control.playback'] });
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.playing.set(true);
    const fixture = TestBed.createComponent(ToolbarComponent);
    fixture.componentInstance.compact = true;
    fixture.detectChanges();

    const pause = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[data-log="toolbar.pause"]')!;
    expect(pause.getAttribute('size')).toBe('s');
    expect(pause.textContent!.trim()).toBe('');
    expect(pause.getAttribute('aria-label')).toBeTruthy();
  });
});

/** A refused finish says why, next to the finish button
 *  (docs/plans/reflection-inline.md §4.4, D6). */
describe('ToolbarComponent — reflections missing', () => {
  let fixture: ComponentFixture<ToolbarComponent>;
  let store: SessionStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ToolbarComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(ToolbarComponent);
    store = TestBed.inject(SessionStore);
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.interactionMode.set('co-learning');
  });

  const message = () => {
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('.reflections-missing');
  };

  it('shows nothing until a finish is refused', () => {
    store.recordProposalChoice(0, 'proceed');
    expect(message()).toBeNull();
  });

  it('alerts with the count after a refused finish, and goes once all are answered', () => {
    store.recordProposalChoice(0, 'proceed');
    store.refuseFinishForOpenReflections();
    expect(message()?.getAttribute('role')).toBe('alert');
    store.submitRationale({ rationale: 'x', response: 'yes' });
    TestBed.tick();
    expect(message()).toBeNull();
  });
});
