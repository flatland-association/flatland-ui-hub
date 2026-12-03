import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTranslocoTesting } from '../../testing/transloco-testing';
import { ReplayService } from '../../core/replay/replay.service';
import { UiConfigService } from '../../core/config/ui-config.service';
import type { SessionRecord } from '../../core/interaction-log/session-record';
import { ReplayShiftSummaryComponent } from './replay-shift-summary.component';
import type { TourBriefing } from '../../core/demo/tour-briefings';

/** A recorded session with one decision on a train; `legId` set for an experiment's leg. */
function record(legId: string | null, scenarioId = 'leg-a'): SessionRecord {
  return {
    header: { sessionId: `s-${legId}`, startedAt: 1, legId, scenarioId },
    decisions: [{ seq: 1, t: 0, simStep: 12, mode: 'co-learning', handle: 0, accountableOwner: 'human', action: 'hold', aiSuggestion: null, decisionTimeMs: 1 }],
    states: [],
  } as unknown as SessionRecord;
}

/** The replay's Schichtbilanz (docs/plans/plan-b-control-group.md §4.5, F-7). */
describe('ReplayShiftSummaryComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ReplayShiftSummaryComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  const render = (records: SessionRecord[]) => {
    TestBed.inject(ReplayService).legs.set(records);
    const fixture = TestBed.createComponent(ReplayShiftSummaryComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('shows the reflection overview in the replay of an experiment', () => {
    const el = render([record('leg-a'), record('leg-b', 'leg-b')]);
    const rows = el.querySelectorAll('app-reflection-overview tbody tr');
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain('Step 12');
  });

  it('shows none in the replay of a tour, as live', () => {
    const el = render([record(null)]);
    expect(el.querySelector('.replay-summary__table')).not.toBeNull();
    expect(el.querySelector('app-reflection-overview')).toBeNull();
  });

  // docs/plans/plan-b-control-group.md D-22: as live.
  it('leaves out the column "Reflexion" where the recorded condition asks for no reflection', () => {
    const replay = TestBed.inject(ReplayService);
    const cols = () => render([record('leg-a'), record('leg-b', 'leg-b')]).querySelectorAll('app-reflection-overview thead th').length;
    expect(cols()).withContext('no known condition: shown').toBe(4);
    spyOn(replay, 'briefing').and.returnValue({ id: 'no-reflection' } as TourBriefing);
    expect(cols()).toBe(3);
  });

  // Review finding F-8 on #238: the delay column counts in the replayed unit, as the overview does.
  it('heads the delay column in minutes where the replayed layout says so', () => {
    TestBed.inject(UiConfigService).apply({ timeUnit: 'minutes' });
    const el = render([record('leg-a'), record('leg-b', 'leg-b')]);
    const heads = [...el.querySelectorAll('.replay-summary__table thead th')].map((h) => h.textContent!.trim());
    expect(heads).toContain('minutes of delay in total');
    expect(el.querySelector('app-reflection-overview tbody tr')!.textContent).toContain('Minute 12');
  });
});
