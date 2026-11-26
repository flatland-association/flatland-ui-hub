import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TourContextService } from '../../core/demo/tour-context.service';
import { SessionStore } from '../../core/session.store';
import { CurrentDelayService } from '../../core/timetable/current-delay.service';
import { provideTranslocoTesting } from '../../testing/transloco-testing';
import { FlatlandMapComponent } from './flatland-map.component';

describe('FlatlandMapComponent — viewport background', () => {
  it('covers the map viewport after panning and zooming', () => {
    TestBed.configureTestingModule({
      imports: [FlatlandMapComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    const store = TestBed.inject(SessionStore);
    const grid = { width: 25, height: 6, num_agents: 0 };
    store.session.set({ id: 'map-viewport', ...grid });
    store.state.set({
      ...grid, elapsed_steps: 0, max_episode_steps: 40, agents: [], rail_grid: [], rail_tiles: [], episode_done: false,
    });
    const fixture = TestBed.createComponent(FlatlandMapComponent);
    fixture.componentInstance.panY.set(-40);
    fixture.componentInstance.zoom.set(2);
    fixture.detectChanges();

    const map = (fixture.nativeElement as HTMLElement).querySelector<SVGSVGElement>('svg.flatland-svg')!;
    const bg = map.querySelector<SVGRectElement>('rect.bg')!;
    const viewport = map.viewBox.baseVal;
    expect([bg.x, bg.y, bg.width, bg.height].map(length => length.baseVal.value))
      .toEqual([viewport.x, viewport.y, viewport.width, viewport.height]);
  });
});

describe('FlatlandMapComponent — train selection', () => {
  it('selects and deselects a train without showing an action popup', () => {
    TestBed.configureTestingModule({
      imports: [FlatlandMapComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    spyOn(TestBed.inject(TourContextService), 'assessmentOnly').and.returnValue(true);
    const store = TestBed.inject(SessionStore);
    const grid = { width: 25, height: 6, num_agents: 1 };
    store.session.set({ id: 'map-selection', ...grid });
    store.state.set({
      ...grid, elapsed_steps: 4, max_episode_steps: 40, rail_grid: [], rail_tiles: [], episode_done: false,
      agents: [{
        handle: 3, position: [1, 2], direction: 1, initial_position: [1, 1], initial_direction: 1,
        target: [1, 5], state: 'MOVING', speed: 1, earliest_departure: 0, latest_arrival: 18,
        eta_to_depart: null, time_to_deadline: 14, delay: 0, is_visible: true, delay_color_intensity: 0,
        cell_type: 'FORWARD_ONLY', next_decision: null, override_action: null,
        malfunction_remaining: 0, is_malfunctioning: false,
      }],
    });
    const fixture = TestBed.createComponent(FlatlandMapComponent);
    fixture.detectChanges();

    const map = fixture.nativeElement as HTMLElement;
    const train = map.querySelector('.flatland-agent-marker')!;
    train.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect(store.selectedHandle()).toBe(3);
    expect(map.querySelector('.map-train-options')).toBeNull();

    train.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(store.selectedHandle()).toBeNull();
  });
});

/** A late train's plate on the map: "+5" on the plate, the unit in its
 *  tooltip and screen-reader name, as the map has no time axis (F-6). */
describe('FlatlandMapComponent — delay on a train plate', () => {
  it('says the unit where the plate itself is too small for it', () => {
    TestBed.configureTestingModule({
      imports: [FlatlandMapComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    spyOn(TestBed.inject(CurrentDelayService), 'label').and.callFake((h: number) => (h === 3 ? '+5' : ''));
    const c = TestBed.createComponent(FlatlandMapComponent).componentInstance;
    const stub = c as unknown as Record<string, unknown>;
    stub['trainLabelsOn'] = () => true;
    stub['viewBox'] = () => '0 0 100 100';
    stub['agents'] = () => [{ handle: 3, position: [1, 1] }, { handle: 4, position: [2, 2] }];
    stub['agentX'] = () => 50;
    stub['agentY'] = () => 50;
    const [late, onTime] = c.trainLabels();
    expect(late.delay).toBe('+5');
    expect(late.delayText).toBe('+5 steps');
    expect(onTime.delayText).toBe('');
  });
});

