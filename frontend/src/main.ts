import { inject, isDevMode, mergeApplicationConfig, provideAppInitializer } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';
import { TUTORIAL_PREVIEW } from './app/core/demo/tutorial-preview';
import { OperatorModelBridge } from './app/core/operator-model-bridge.service';
import { PERSIST_SESSION_PREFERENCES } from './app/core/session-preferences';

// Lyne Web Components - Side-Effect Imports
// Note: secondary/transparent/mini-button only exist as sub-paths in 4.13.x
import '@sbb-esta/lyne-elements/button.js';
import '@sbb-esta/lyne-elements/button/secondary-button.js';
import '@sbb-esta/lyne-elements/button/transparent-button.js';
import '@sbb-esta/lyne-elements/button/mini-button.js';
import '@sbb-esta/lyne-elements/divider.js';
import '@sbb-esta/lyne-elements/tag.js';
import '@sbb-esta/lyne-elements/card.js';
import '@sbb-esta/lyne-elements/menu.js';
import '@sbb-esta/lyne-elements/menu/menu-button.js';
import '@sbb-esta/lyne-elements/menu/menu-link.js';
import '@sbb-esta/lyne-elements/loading-indicator.js';
import '@sbb-esta/lyne-elements/loading-indicator-circle.js';
import '@sbb-esta/lyne-elements/icon.js';
import '@sbb-esta/lyne-elements/tooltip.js';

import '@sbb-esta/lyne-elements/checkbox.js';
import '@sbb-esta/lyne-elements/checkbox/checkbox-group.js';
import '@sbb-esta/lyne-elements/radio-button.js';
import '@sbb-esta/lyne-elements/radio-button/radio-button-group.js';
// Start screen doors: a radio panel whose sub-options open when chosen
// (Lyne Selection-Expansion-Panel, only valid inside a Radio-Button-Group).
import '@sbb-esta/lyne-elements/radio-button/radio-button-panel.js';
import '@sbb-esta/lyne-elements/selection-expansion-panel.js';

import '@sbb-esta/lyne-elements/form-field.js';
import '@sbb-esta/lyne-elements/expansion-panel.js';
import '@sbb-esta/lyne-elements/title.js';

const path = window.location.pathname.replace(/\/$/, '');
const tutorialPreview = isDevMode() && window.location.hostname === 'tutorial-preview.localhost'
  && path === '/plan-b-tutorial-preview';
const app = isDevMode() && path === '/decision-review-preview'
  ? import('./app/features/decision-log/decision-review-preview.component').then(({ startPreview }) => startPreview())
  : bootstrapApplication(AppComponent, tutorialPreview ? mergeApplicationConfig(appConfig, {
    providers: [
      { provide: TUTORIAL_PREVIEW, useValue: true },
      { provide: PERSIST_SESSION_PREFERENCES, useValue: false },
      provideAppInitializer(() => inject(OperatorModelBridge).disable()),
    ],
  }) : appConfig);

app.catch((err) => console.error(err));
