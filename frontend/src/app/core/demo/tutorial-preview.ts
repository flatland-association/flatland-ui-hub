import { InjectionToken } from '@angular/core';

export const TUTORIAL_PREVIEW = new InjectionToken<boolean>('Local Plan B tutorial preview', {
  providedIn: 'root',
  factory: () => false,
});
