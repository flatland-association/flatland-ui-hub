import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { SessionStore } from '../../core/session.store';
import { DecisionLogPanelComponent } from './decision-log-panel.component';

@Component({
  selector: 'app-decision-review',
  imports: [DecisionLogPanelComponent, TranslocoPipe],
  templateUrl: './decision-review.component.html',
  styleUrl: './decision-review.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class DecisionReviewComponent {
  readonly store = inject(SessionStore);
  readonly continued = output<void>();
}
