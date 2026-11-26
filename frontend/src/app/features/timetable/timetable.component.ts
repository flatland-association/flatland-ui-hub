import { Component, CUSTOM_ELEMENTS_SCHEMA, HostBinding, Input, computed, inject } from '@angular/core';
import { SessionStore } from '../../core/session.store';
import { AgentColorService } from '../../core/agent-color.service';
import { TrainIdentityService } from '../../core/train-identity.service';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '../../core/i18n/language.service';
import type { DecisionLogEntry } from '../../core/decision-log';
import { REROUTE_ACTION } from '../../core/models';
import type { ActionInt } from '../../core/models';

/** One schedule row. `from`/`to` are the shared station labels (S{n}) — the same
 *  labels the map stations layer renders, so a stop can be read across both.
 *  `now`/`status`/`tone` are the live progress: where the train is and how it is
 *  doing right now (derived from position/state/delay — no backend change). */
interface TimetableRow {
  handle: number;
  color: string;
  from: string;
  to: string;
  /** Intermediate stop labels (ECML), origin/target excluded; '' if none. */
  via: string;
  departure: number | null;
  arrival: number | null;
  /** Where it is now: a station label if at a stop, else en route / waiting / arrived. */
  now: string;
  /** How it is going: on time / +N late / dep in N / ⚠ malfunction / arrived. */
  status: string;
  /** Current human override only; the log is used to distinguish it from a system hold. */
  actionStatus: string | null;
  tone: 'ok' | 'late' | 'warn' | 'muted';
}

/**
 * Timetable (Fahrplan) — Context widget. Tabular departure/arrival board keyed
 * to the shared station registry. Mode-invariant (same in all three modes); see
 * docs/plans/widget-timetable.md. Basic variant uses only data the store already
 * exposes — no backend change. Source: from-scratch, deliberately.
 */
@Component({
  selector: 'app-timetable',
  standalone: true,
  imports: [TranslocoPipe],
  templateUrl: './timetable.component.html',
  styleUrl: './timetable.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class TimetableComponent {
  @Input() embedded = false;

  @HostBinding('class.embedded')
  get embeddedClass(): boolean {
    return this.embedded;
  }

  private store = inject(SessionStore);
  private colors = inject(AgentColorService);
  private i18n = inject(LanguageService);
  /** Shared train naming, so a row reads the same as the map, the ZWL and
   *  the action packages (core/train-identity.service.ts). */
  readonly identity = inject(TrainIdentityService);

  readonly rows = computed<TimetableRow[]>(() => {
    const latestActions = new Map<number, DecisionLogEntry>();
    for (const entry of this.store.decisionLog()) {
      if (entry.handle >= 0 && ['hold', 'reroute', 'proceed'].includes(entry.action)) {
        latestActions.set(entry.handle, entry);
      }
    }

    return this.store.agents().map((a) => {
      const to = this.store.stationLabelForCell(a.target) ?? '—';
      const done = (a.state ?? '').includes('DONE');
      const atStop = this.store.stationLabelForCell(a.position);
      const delay = a.delay ?? 0;

      // Where it is now.
      let now: string;
      if (done) now = `${to} ✓`;
      else if (!a.position) now = this.i18n.t('timetable.now.waiting');   // still off-map before departure
      else now = atStop ?? this.i18n.t('timetable.now.enRoute');

      // How it is going.
      let status: string;
      let tone: TimetableRow['tone'];
      if (a.is_malfunctioning) {
        status = `⚠ ${a.malfunction_remaining}`;
        tone = 'warn';
      } else if (done) {
        status = this.i18n.t('timetable.status.arrived');
        tone = 'ok';
      } else if (!a.position) {
        status = a.eta_to_depart != null && a.eta_to_depart > 0
          ? this.i18n.t('timetable.status.depIn', { n: a.eta_to_depart })
          : this.i18n.t('timetable.status.ready');
        tone = 'muted';
      } else if (delay > 0) {
        status = this.i18n.t('train.late', { n: delay });
        tone = 'late';
      } else {
        status = this.i18n.t('train.onTime');
        tone = 'ok';
      }

      // Intermediate stops = the ordered stops minus origin (first) and target
      // (last); label each via the shared station registry.
      const via = (a.stops ?? [])
        .slice(1, -1)
        .map((s) => this.store.stationLabelForCell(s.cell))
        .filter((label): label is string => !!label)
        .join(' · ');

      return {
        handle: a.handle,
        color: this.colors.getColor(a.handle),
        from: this.store.stationLabelForCell(a.initial_position) ?? '—',
        to,
        via,
        departure: a.earliest_departure,
        arrival: a.latest_arrival,
        now,
        status,
        actionStatus: this.overrideStatus(a.override_action, latestActions.get(a.handle)),
        tone,
      };
    });
  });

  private overrideStatus(action: ActionInt | null, decision?: DecisionLogEntry): string | null {
    if (decision?.accountableOwner !== 'human') return null;
    if (action === 4 && decision.action === 'hold') return this.i18n.t('timetable.status.heldByYou');
    if (
      (action === 1 || action === 2 || action === 3 || action === REROUTE_ACTION)
      && decision.action === 'reroute'
    ) {
      return this.i18n.t('timetable.status.reroutedByYou');
    }
    return null;
  }

  // ── Cross-linking with the map (shared selection/hover in the store) ──────
  isSelected(handle: number): boolean {
    return this.store.selectedHandles().has(handle);
  }

  isHovered(handle: number): boolean {
    return this.store.notificationHoverHandles().has(handle);
  }

  /** Click a row → select that train (the map focuses/highlights it). */
  onRowClick(handle: number): void {
    this.store.toggleAgentSelection(handle);
  }

  /** Hover a row → highlight that train on the map. */
  onRowEnter(handle: number): void {
    this.store.setAgentHoverAgent(handle);
  }

  onRowLeave(): void {
    this.store.clearAgentHoverAgents();
  }
}
