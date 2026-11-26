import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { DecisionLogEntry } from '../../core/decision-log';
import { AgentDTO, SessionState } from '../../core/models';
import { SessionStore } from '../../core/session.store';
import { provideTranslocoTesting } from '../../testing/transloco-testing';
import { TimetableComponent } from './timetable.component';

function agent(overrideAction: AgentDTO['override_action']): AgentDTO {
  return {
    handle: 0,
    state: 'MOVING',
    position: [1, 2],
    initial_position: [1, 2],
    initial_direction: 0,
    target: [2, 3],
    direction: 0,
    speed: 1,
    earliest_departure: 0,
    latest_arrival: 150,
    eta_to_depart: null,
    time_to_deadline: 40,
    delay: 0,
    delay_color_intensity: 0,
    cell_type: 'FORWARD_ONLY',
    is_visible: true,
    malfunction_remaining: 0,
    is_malfunctioning: false,
    override_action: overrideAction,
    next_decision: null,
    stops: [],
  } as AgentDTO;
}

function decision(action: DecisionLogEntry['action'], owner: DecisionLogEntry['accountableOwner']): DecisionLogEntry {
  return {
    seq: 1,
    t: 1,
    simStep: 1,
    mode: 'co-learning',
    handle: 0,
    accountableOwner: owner,
    action,
    aiSuggestion: null,
    decisionTimeMs: null,
  };
}

describe('TimetableComponent current action', () => {
  let fixture: ComponentFixture<TimetableComponent>;
  let store: SessionStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TimetableComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(TimetableComponent);
    store = TestBed.inject(SessionStore);
  });

  it('shows a current human action, clears it on release, and does not attribute a system hold to the human', () => {
    store.state.set({ agents: [agent(4)] } as SessionState);
    store.decisionLog.set([decision('hold', 'human')]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.tt-action')?.textContent).toContain('Your hold command is active');

    store.state.set({ agents: [agent(null)] } as SessionState);
    store.decisionLog.set([decision('hold', 'human'), { ...decision('proceed', 'human'), seq: 2 }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.tt-action')).toBeNull();

    store.state.set({ agents: [agent(4)] } as SessionState);
    store.decisionLog.set([{ ...decision('hold', 'system'), seq: 3 }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.tt-action')).toBeNull();
  });

  it('labels an active human reroute without replacing the train status', () => {
    store.state.set({ agents: [agent(5)] } as SessionState);
    store.decisionLog.set([decision('reroute', 'human')]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.tt-action')?.textContent).toContain('Your reroute is active');
    expect(fixture.nativeElement.querySelector('.tt-status > span')?.textContent?.trim().toLowerCase()).toContain('on time');
  });
});
