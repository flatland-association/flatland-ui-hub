import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, Input, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UiConfigService } from '../../../../core/config/ui-config.service';
import { TourGuideService } from '../../../../core/demo/tour-guide.service';
import { PanelFrameService, PanelInstance } from '../../../../core/layout';
import { LAYOUT_PRESETS } from '../../../../core/layout/layout-presets';
import { provideTranslocoTesting } from '../../../../testing/transloco-testing';
import { PanelPluginHostComponent } from '../panel-plugin-host/panel-plugin-host.component';
import { PanelShellComponent } from './panel-shell.component';

/** Stands in for the plugin host, so the shell renders no real panel. */
@Component({ selector: 'app-panel-plugin-host', standalone: true, template: '' })
class PluginHostStub {
  @Input() panel: PanelInstance | null = null;
}

describe('PanelShellComponent — a hidden title (#168)', () => {
  let fixture: ComponentFixture<PanelShellComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PanelShellComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    }).overrideComponent(PanelShellComponent, {
      remove: { imports: [PanelPluginHostComponent] },
      add: { imports: [PluginHostStub] },
    });
    fixture = TestBed.createComponent(PanelShellComponent);
    fixture.componentRef.setInput('panel', {
      id: 'pb-views',
      type: 'view-tabs',
      title: 'Streckenspiegel & ZWL',
      collapsed: false,
    } as PanelInstance);
  });

  const el = () => fixture.nativeElement as HTMLElement;

  it('frames the panel with its title and a collapsible header by default', () => {
    fixture.detectChanges();
    expect(el().querySelector('sbb-expansion-panel-header')).not.toBeNull();
    expect(el().querySelector('.layout-panel-shell__title')).not.toBeNull();
  });

  it('drops the header, and with it the collapse, when the layout hides the title', () => {
    TestBed.inject(UiConfigService).apply({ hidden: ['widget.view-tabs.title'] });
    fixture.detectChanges();
    expect(el().querySelector('sbb-expansion-panel')).toBeNull();
    expect(el().querySelector('.layout-panel-shell__title')).toBeNull();
    expect(el().querySelector('.layout-panel-shell--headerless app-panel-plugin-host'))
      .withContext('the content still renders')
      .not.toBeNull();
  });

  it('keeps the title of other panel types', () => {
    TestBed.inject(UiConfigService).apply({ hidden: ['widget.view-tabs.title'] });
    fixture.componentRef.setInput('panel', { id: 'tt', type: 'timetable', title: 'Fahrplan', collapsed: false } as PanelInstance);
    fixture.detectChanges();
    expect(el().querySelector('sbb-expansion-panel-header')).not.toBeNull();
  });

  it('places the proposal explanation in an info tooltip beside the title', () => {
    fixture.componentRef.setInput('panel', {
      id: 'pb-whatif',
      type: 'proposal-compare',
      title: 'Plan / KI / Mensch',
      collapsed: false,
    } as PanelInstance);
    fixture.detectChanges();

    const trigger = el().querySelector('.layout-panel-shell__info-trigger');
    const tooltip = el().querySelector('sbb-tooltip');
    expect(trigger).not.toBeNull();
    expect(tooltip?.textContent).toContain('Three courses for the chosen train');
    trigger?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.isExpanded()).toBeTrue();
  });
});

describe('PanelShellComponent — static plugin overflow', () => {
  it('lets the box body scroll content from the real plugin host', () => {
    TestBed.configureTestingModule({
      imports: [PanelShellComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(PanelShellComponent);
    fixture.componentRef.setInput('panel', {
      id: 'overflow-test', type: 'situation-summary', title: 'Situation', zone: 'left', order: 0,
      sizeMode: 'fixed', hidden: false, collapsed: false, collapsible: false, height: 200,
    } satisfies PanelInstance);
    fixture.nativeElement.style.width = '213px';
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const plugin = root.querySelector<HTMLElement>('.panel-plugin-host--scroll')!;
    const tallContent = document.createElement('div');
    tallContent.style.height = '600px';
    plugin.appendChild(tallContent);
    const body = root.querySelector<HTMLElement>('.layout-panel-shell__body--scroll')!;
    expect(root.getBoundingClientRect().height).toBe(200);
    expect(getComputedStyle(plugin).overflowY).toBe('visible');
    expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
    expect(body.scrollWidth).toBeLessThanOrEqual(body.clientWidth);
  });
});

/** A frame follows requests for its panel type (docs/plans/reflection-inline.md
 *  §4.8, D25): closed after a choice, opened for new options. */
describe('PanelShellComponent — open and close on request', () => {
  let fixture: ComponentFixture<PanelShellComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PanelShellComponent],
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    }).overrideComponent(PanelShellComponent, {
      remove: { imports: [PanelPluginHostComponent] },
      add: { imports: [PluginHostStub] },
    });
    fixture = TestBed.createComponent(PanelShellComponent);
    fixture.componentRef.setInput('panel', { id: 'pb-whatif', type: 'proposal-compare', title: 'Plan / KI / Mensch', collapsed: false } as PanelInstance);
    fixture.detectChanges();
  });

  it('closes and opens again for its own type, and drops its content while closed', () => {
    const frames = TestBed.inject(PanelFrameService);
    frames.setExpanded('proposal-compare', false);
    fixture.detectChanges();
    expect(fixture.componentInstance.isExpanded()).toBeFalse();
    expect(fixture.nativeElement.querySelector('app-panel-plugin-host')).toBeNull();
    frames.setExpanded('proposal-compare', true);
    fixture.detectChanges();
    expect(fixture.componentInstance.isExpanded()).toBeTrue();
  });

  it('ignores requests for other panel types', () => {
    TestBed.inject(PanelFrameService).setExpanded('decision-log', false);
    fixture.detectChanges();
    expect(fixture.componentInstance.isExpanded()).toBeTrue();
  });

  it('follows its layout, not a request made before it existed', () => {
    TestBed.inject(PanelFrameService).setExpanded('proposal-compare', false);
    const later = TestBed.createComponent(PanelShellComponent);
    later.componentRef.setInput('panel', { id: 'pb-whatif-2', type: 'proposal-compare', title: 'Plan / KI / Mensch', collapsed: false } as PanelInstance);
    later.detectChanges();
    expect(later.componentInstance.isExpanded()).toBeTrue();
  });

  it('shows the count its panel reports in the title, and keeps the impact panel mounted while closed', () => {
    const impact = TestBed.createComponent(PanelShellComponent);
    impact.componentRef.setInput('panel', { id: 'pb-impact', type: 'impact', title: 'Lage: Risiko & Auswirkung', collapsed: true } as PanelInstance);
    TestBed.inject(PanelFrameService).setCount('impact', 0);
    impact.detectChanges();
    const root = impact.nativeElement as HTMLElement;
    expect(root.querySelector('.layout-panel-shell__title')?.textContent).toMatch(/\(0\)$/);
    expect(impact.componentInstance.isExpanded()).toBeFalse();
    expect(root.querySelector('app-panel-plugin-host')).withContext('it watches for affected trains').not.toBeNull();
  });

  it('keeps Plan B frames mounted and open, including saved collapsed frames', () => {
    const preset = LAYOUT_PRESETS.find(layout => layout.id === 'preset-plan-b')!;
    const frames = TestBed.inject(PanelFrameService);
    for (const column of preset.layout.columns) {
      for (const panel of column.panels) {
        const box = TestBed.createComponent(PanelShellComponent);
        box.componentRef.setInput('panel', {
          ...panel, zone: column.zone!, order: 0, sizeMode: 'fixed', hidden: false, collapsed: true,
        } satisfies PanelInstance);
        box.detectChanges();
        frames.setExpanded(panel.type, false);
        box.detectChanges();
        const root = box.nativeElement as HTMLElement;
        expect(root.querySelector('sbb-expansion-panel-header')).withContext(panel.type).toBeNull();
        expect(root.querySelector('app-panel-plugin-host')).withContext(panel.type).not.toBeNull();
        expect(box.componentInstance.expanded()).withContext(panel.type).toBeTrue();
        root.querySelector('.layout-panel-shell__box-header')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        box.detectChanges();
        expect(box.componentInstance.isExpanded()).withContext(panel.type).toBeTrue();
      }
    }
  });

  it('reserves the impact box height as its count and content grow', () => {
    const panel = LAYOUT_PRESETS.find(layout => layout.id === 'preset-plan-b')!
      .layout.columns.flatMap(column => column.panels).find(panel => panel.type === 'impact')!;
    fixture.componentRef.setInput('panel', {
      ...panel, zone: 'left', order: 0, sizeMode: 'fixed', hidden: false, collapsed: false,
    } satisfies PanelInstance);
    const frames = TestBed.inject(PanelFrameService);
    frames.setCount('impact', 0);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const height = root.getBoundingClientRect().height;
    expect(height).toBeCloseTo(panel.height!, 0);
    expect(root.querySelector('.layout-panel-shell__title')?.textContent).toMatch(/\(0\)$/);
    const body = root.querySelector<HTMLElement>('.layout-panel-shell__body--scroll')!;
    const tallContent = document.createElement('div');
    tallContent.style.height = '600px';
    body.appendChild(tallContent);
    frames.setCount('impact', 3);
    frames.setExpanded('impact', false);
    fixture.detectChanges();
    expect(root.querySelector('.layout-panel-shell__title')?.textContent).toMatch(/\(3\)$/);
    expect(root.getBoundingClientRect().height).toBe(height);
    expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
    expect(getComputedStyle(body).overflowY).toBe('auto');
  });
});

describe('PanelShellComponent — the guide points at a counted panel', () => {
  const focus = signal<string | null>(null);

  beforeEach(() => {
    focus.set(null);
    TestBed.configureTestingModule({
      imports: [PanelShellComponent],
      providers: [
        ...provideTranslocoTesting(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: TourGuideService, useValue: { highlightPanelType: focus } },
      ],
    }).overrideComponent(PanelShellComponent, {
      remove: { imports: [PanelPluginHostComponent] },
      add: { imports: [PluginHostStub] },
    });
  });

  function impactShell(count: number) {
    const fixture = TestBed.createComponent(PanelShellComponent);
    fixture.componentRef.setInput('panel', { id: 'pb-impact', type: 'impact', title: 'Betroffene Züge', collapsed: true } as PanelInstance);
    TestBed.inject(PanelFrameService).setCount('impact', count);
    fixture.detectChanges();
    focus.set('impact');
    fixture.detectChanges();
    return fixture;
  }

  it('stays closed while no train is affected', () => {
    expect(impactShell(0).componentInstance.isExpanded()).toBeFalse();
  });

  it('opens once a train is affected', () => {
    expect(impactShell(1).componentInstance.isExpanded()).toBeTrue();
  });
});
