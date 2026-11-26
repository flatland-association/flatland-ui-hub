import { HttpInterceptorFn, provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, mergeApplicationConfig, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { TranslocoPipe } from '@jsverse/transloco';
import { throwError } from 'rxjs';
import { presentationConfig } from '../../app.config';
import { TourContextService } from '../../core/demo/tour-context.service';
import { ProposalVariant } from '../../core/events/event-types';
import { UiStateRegistry } from '../../core/interaction-log/ui-state-registry.service';
import { PERSIST_SESSION_PREFERENCES } from '../../core/session-preferences';
import { SessionStore } from '../../core/session.store';
import { TrainIdentityService } from '../../core/train-identity.service';
import { DecisionReviewComponent } from './decision-review.component';

const staticAssetsOnly: HttpInterceptorFn = (request, next) => {
  if (request.method === 'GET' && /^(?:\/i18n\/(?:en|de|fr)\.json|ui-config\.json)$/.test(request.url)) {
    return next(request);
  }
  const error = new Error(`Decision review preview blocked ${request.method} ${request.url}`);
  console.error(error);
  return throwError(() => error);
};

const sampleTrainNames: Pick<TrainIdentityService, 'nameFor'> = {
  nameFor: (handle) => ['AB', 'BA'][handle] ?? `#${handle}`,
};
const previewUiState: Pick<UiStateRegistry, 'register'> = { register: () => () => {} };

export function startPreview() {
  document.documentElement.lang = 'de';
  return bootstrapApplication(DecisionReviewPreviewComponent, mergeApplicationConfig(presentationConfig('de'), {
    providers: [
      provideHttpClient(withFetch(), withInterceptors([staticAssetsOnly])),
      { provide: PERSIST_SESSION_PREFERENCES, useValue: false },
      { provide: TrainIdentityService, useValue: sampleTrainNames },
      { provide: UiStateRegistry, useValue: previewUiState },
    ],
  }));
}

@Component({
  selector: 'app-root',
  imports: [DecisionReviewComponent, TranslocoPipe],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <header>
      <strong>{{ 'log.previewLabel' | transloco }}</strong>
      @if (completed()) {
        <span role="status">{{ 'log.previewCompleted' | transloco }}</span>
      }
      <sbb-secondary-button size="s" (click)="reset()">{{ 'log.resetPreview' | transloco }}</sbb-secondary-button>
    </header>
    <app-decision-review (continued)="continuePreview()"></app-decision-review>
  `,
  styles: `
    :host { display: flex; flex-direction: column; height: 100vh; }
    header {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      padding: 8px 24px;
      border-bottom: 1px solid var(--app-border);
    }
    sbb-secondary-button { margin-inline-start: auto; }
  `,
})
class DecisionReviewPreviewComponent {
  private readonly store = inject(SessionStore);
  readonly completed = signal(false);

  constructor() {
    // No session id: the review can use the real local queue without connecting to a simulation.
    inject(TourContextService).set({ id: 'decision-review-preview', reasonDialog: true });
    this.store.demoActive.set(true);
    this.store.setInteractionMode('co-learning');
    this.store.queueReflections.set(true);
    const state = {
      width: 0, height: 0, num_agents: 2, max_episode_steps: 180,
      agents: [], rail_grid: [], rail_tiles: [], episode_done: true,
    };

    for (const { handle, step, applied, option, delays } of [
      { handle: 0, step: 18, applied: 'plan', option: 'proceed', delays: [0, 3, 0] },
      { handle: 1, step: 36, applied: 'ai', option: null, delays: [6, 2, 9] },
    ] as const) {
      this.store.state.set({ ...state, elapsed_steps: step });
      this.store.recordProposalChoice(handle, applied === 'plan' ? 'proceed' : 'accept');
      this.store.openReflections.update((list) => list.map((reflection) => reflection.handle === handle
        ? { ...reflection, context: { ...reflection.context, hasScenario: true, connectionCritical: false, lowDelay: false, lowRipple: false } }
        : reflection));
      const variants: ProposalVariant[] = (['plan', 'ai', 'human'] as const).map((id, i) => {
        const delay = delays[i];
        const plannedArrival = step + 30;
        return {
          id,
          source: id === 'human' ? 'operator' : id === 'ai' ? 'policy' : 'plan',
          train: {
            handle, arrived: true, deadlocked: false, delay, delay_vs_plan: delay,
            planned_arrival: plannedArrival, arrival_step: plannedArrival + delay,
          },
          system: { deadlocks: 0, done: 2, total: 2, delay },
          metrics: { lateness: delay, not_arrived: 0, time_in_network: 65 + delay },
          ...(id === 'human' && option ? { choice: option } : {}),
        };
      });
      this.store.keepProposalSnapshot({
        handle, applied, option,
        result: {
          session_id: 'preview', handle, step, horizon: 60, ai_available: true,
          ai_matches_plan: false, variants, ai_alternatives: [],
        },
      });
    }
  }

  continuePreview(): void {
    if (!this.store.refuseFinishForOpenReflections()) this.completed.set(true);
  }

  reset(): void {
    window.location.reload();
  }
}
