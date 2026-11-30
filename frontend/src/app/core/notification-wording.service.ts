import { Injectable, inject } from '@angular/core';
import { AppNotification } from './events/event-types';
import { LanguageService } from './i18n/language.service';
import { TimeUnitService } from './time-unit/time-unit.service';
import { TrainIdentityService } from './train-identity.service';

/**
 * How a notification reads on screen, shared by every panel that lists them.
 *
 * A notification with a code is worded from translation keys in the viewer's
 * language; the English title/message from the backend is the fallback, for
 * codes a language does not cover and for notifications without a code.
 * Scripted disturbances carry their authored text under
 * `disturbances.<file>.events.<index>`.
 */
@Injectable({ providedIn: 'root' })
export class NotificationWordingService {
  private readonly i18n = inject(LanguageService);
  private readonly identity = inject(TrainIdentityService);
  private readonly time = inject(TimeUnitService);

  titleOf(n: AppNotification): string {
    const p = n.params ?? {};
    if (n.code === 'disturbance.event' && p['disturbance'] != null) {
      return this.i18n.t(`disturbances.${p['disturbance']}.events.${p['event']}.label`, undefined, this.named(n.title));
    }
    if (n.code) return this.i18n.t(`notifications.${n.code}.title`, this.resolvedParams(n), this.named(n.title));
    return this.named(n.title);
  }

  /** `nameFor` names the trains, by default as this session does; another
   *  scenario's messages pass that scenario's names (`TrainIdentityService.nameIn`). */
  messageOf(n: AppNotification, nameFor: (handle: number) => string = (h) => this.identity.nameFor(h)): string {
    const p = n.params ?? {};
    if (n.code === 'disturbance.event' && p['disturbance'] != null) {
      return this.i18n.t(`disturbances.${p['disturbance']}.events.${p['event']}.description`, undefined, this.named(n.message, nameFor));
    }
    if (n.code) return this.counted(n, `notifications.${n.code}.message`, this.named(n.message, nameFor), nameFor);
    return this.named(n.message, nameFor);
  }

  /**
   * The message without the train, for a card titled with the train (#150):
   * `notifications.<code>.short`. Null when the code has no short wording,
   * e.g. scripted disturbances, whose authored label stays the title.
   */
  shortMessageOf(n: AppNotification): string | null {
    if (!n.code) return null;
    return this.counted(n, `notifications.${n.code}.short`, '') || null;
  }

  /** The key's wording, from its `…One` variant when the notification counts
   *  one step and that variant exists ("noch 1 Schritt"), as the repo's other
   *  `…One` keys do. */
  private counted(
    n: AppNotification, key: string, fallback: string,
    nameFor: (handle: number) => string = (h) => this.identity.nameFor(h),
  ): string {
    const params = this.resolvedParams(n, nameFor);
    // In minutes the key has its own sibling ("noch 1 min"), which has no
    // singular to pick.
    const inMinutes = this.time.key(key) !== key;
    const one = n.params?.['steps'] === 1 && !inMinutes ? this.i18n.t(`${key}One`, params, '') : '';
    return one || this.i18n.t(key, params, fallback);
  }

  /** Backend texts name trains by handle; show the shared name instead. */
  named(text: string | null | undefined, nameFor?: (handle: number) => string): string {
    return this.identity.withTrainNames(text ?? '', nameFor);
  }

  /** Values as the sentence shows them: the train's shared name instead of its
   *  handle, and direction / cell type in the viewer's language. */
  private resolvedParams(n: AppNotification, nameFor: (handle: number) => string = (h) => this.identity.nameFor(h)): Record<string, unknown> {
    const p: Record<string, unknown> = { ...(n.params ?? {}) };
    if (p['train'] != null && Number.isFinite(Number(p['train']))) {
      p['train'] = nameFor(Number(p['train']));
    }
    if (typeof p['direction'] === 'string') {
      p['direction'] = this.i18n.t(`notifications.direction.${p['direction']}`, undefined, String(p['direction']).toUpperCase());
    }
    if (typeof p['cell'] === 'string') {
      p['cell'] = this.i18n.t(`notifications.cell.${p['cell']}`, undefined, String(p['cell']));
    }
    return p;
  }
}
