import { InjectionToken } from '@angular/core';

export const PERSIST_SESSION_PREFERENCES = new InjectionToken<boolean>('Persist session preferences', {
  providedIn: 'root',
  factory: () => true,
});
