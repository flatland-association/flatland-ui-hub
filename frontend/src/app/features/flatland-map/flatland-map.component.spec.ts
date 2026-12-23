import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiConfigService } from '../../core/config/ui-config.service';
import { SessionStore } from '../../core/session.store';
import type { ContentionGroup } from '../../core/events/event-types';
import { CurrentDelayService } from '../../core/timetable/current-delay.service';
import { provideTranslocoTesting } from '../../testing/transloco-testing';
import { FlatlandMapComponent } from './flatland-map.component';

/** The "×" on a train's option strip (docs/plans/plan-b-small-changes.md,
 *  item 6, finding F-7). */
describe('FlatlandMapComponent — closing a train\'s option strip', () => {
  let c: FlatlandMapComponent;
  let store: SessionStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [FlatlandMapComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(SessionStore);
    c = TestBed.createComponent(FlatlandMapComponent).componentInstance;
  });

  it('keeps the train selected when its strip is closed', () => {
    c.toggleSelect(3);
    expect(store.selectedHandle()).toBe(3);
    c.closeTrainOptions(3);
    TestBed.tick();
    expect(c.trainOptionsClosedFor()).toBe(3);
    expect(store.selectedHandle()).toBe(3);
  });

  it('brings the strip back on the next click on that train, still selected', () => {
    c.toggleSelect(3);
    c.closeTrainOptions(3);
    TestBed.tick();
    c.toggleSelect(3);
    TestBed.tick();
    expect(c.trainOptionsClosedFor()).toBeNull();
    expect(store.selectedHandle()).toBe(3);
  });

  it('still deselects a train on a second click while its strip is open', () => {
    c.toggleSelect(3);
    c.toggleSelect(3);
    expect(store.selectedHandle()).toBeNull();
  });

  it('opens the strip of another train on a click on it', () => {
    c.toggleSelect(3);
    c.closeTrainOptions(3);
    TestBed.tick();
    c.toggleSelect(5);
    TestBed.tick();
    expect(c.trainOptionsClosedFor()).toBeNull();
    expect(store.selectedHandle()).toBe(5);
  });

  it('marks only mapped cells of the selected conflict, even with the layer hidden', () => {
    store.state.set({ rail_tiles: [{ r: 1, c: 2 }, { r: 1, c: 3 }] } as never);
    const conflict: ContentionGroup = {
      kind: 'blocked', step: 10, handles: [1, 2], position: [1, 2],
      window: [[1, 2], [1, 3], [9, 9]],
    };
    store.selectedContention.set(conflict);
    expect(c.selectedContentionCells().length).toBe(2);
    store.selectedContention.set({ ...conflict, window: [] });
    expect(c.selectedContentionCells().length).toBe(1);
    store.selectedContention.set({ ...conflict, window: [], position: null });
    expect(c.selectedContentionCells()).toEqual([]);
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

/** docs/plans/plan-b-round2-recommendation.md, item 3. */
describe('FlatlandMapComponent — actions at the trains', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('offers them unless the layout hides control.mapTrainActions', () => {
    TestBed.configureTestingModule({
      imports: [FlatlandMapComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    const c = TestBed.createComponent(FlatlandMapComponent).componentInstance;
    expect(c.trainActionsShown()).toBeTrue();
    TestBed.inject(UiConfigService).apply({ hidden: ['control.mapTrainActions'] });
    expect(c.trainActionsShown()).toBeFalse();
    expect(c.trainOptions()).toBeNull();
  });
});

/** Review of #253: the labels follow what is measured, not a fixed estimate. */
describe('FlatlandMapComponent — conflict label and option strip', () => {
  const wait = () => new Promise((resolve) => setTimeout(resolve, 60));
  const frame = (handles: number[]) => ({
    kind: 'contention', handles, step: 9, position: null,
    location: { name: 'WAL 2', kind: 'at' }, window: [[1, 11], [1, 13]],
  });

  async function setup() {
    TestBed.configureTestingModule({
      imports: [FlatlandMapComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    const store = TestBed.inject(SessionStore);
    const fixture = TestBed.createComponent(FlatlandMapComponent);
    const host = fixture.nativeElement as HTMLElement;
    host.style.cssText = 'display:block;width:400px;height:auto;position:relative';
    document.body.appendChild(host);
    const c = fixture.componentInstance;
    const stub = c as unknown as Record<string, unknown>;
    const strip = signal(false);
    const lanes = signal<unknown[]>([]);
    stub['showOptionLanes'] = strip;
    stub['optionLanes'] = lanes;
    stub['viewBox'] = () => '0 0 200 100';
    (stub as { cellSize: number }).cellSize = 10;
    store.session.set({ id: 's', width: 20, height: 10 } as never);
    store.contentions.set([frame([1, 2, 3])] as never);
    const settle = async () => {
      for (let i = 0; i < 3; i++) { fixture.detectChanges(); await wait(); }
    };
    await settle();
    const svg = host.querySelector('svg.flatland-svg') as SVGElement;
    svg.style.cssText = 'flex:none;width:400px;height:300px;min-height:0';
    await settle();
    const inset = () => (stub['svgInset'] as () => { top: number } | null)()!.top;
    const actual = () => svg.getBoundingClientRect().top - host.getBoundingClientRect().top;
    return { c, host, strip, lanes, settle, inset, actual };
  }

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('measures the SVG again when the strip appears and leaves', async () => {
    const { strip, settle, inset, actual } = await setup();
    const before = actual();
    strip.set(true);
    await settle();
    expect(actual()).toBeGreaterThan(before);
    expect(inset()).toBeCloseTo(actual(), 0);
    strip.set(false);
    await settle();
    expect(actual()).toBeCloseTo(before, 0);
    expect(inset()).toBeCloseTo(before, 0);
  });

  it('places the conflict sentence by its own width, so it stays in the row', async () => {
    const { c, host, strip, settle } = await setup();
    strip.set(true);
    await settle();
    // The bar ends at 70 % of a 400 px row: the estimate says "after".
    expect(c.optionLaneContention()!.note.placement).not.toBe('after');
    const note = host.querySelector('.option-lanes__note--conflict')!.getBoundingClientRect();
    const row = host.querySelector('.option-lanes__row--conflict')!.getBoundingClientRect();
    expect(note.right).toBeLessThanOrEqual(row.right + 1);
    expect(note.left).toBeGreaterThanOrEqual(row.left - 1);
  });
});
