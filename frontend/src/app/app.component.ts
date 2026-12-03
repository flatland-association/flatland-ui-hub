import { DispatcherCommandsService } from './core/dispatcher-commands.service';
import { DispatcherConfigComponent } from './features/dispatcher-config/dispatcher-config.component';
import { DispatcherActivityOverlayComponent } from './features/dispatcher-activity-overlay/dispatcher-activity-overlay.component';
import { DispatcherConfig, DispatcherDemo, DispatcherOperatorType, PreparedDispatcherDemoKey } from './core/dispatcher';
import '@sbb-esta/lyne-elements/toggle-check.js';
import '@sbb-esta/lyne-elements/dialog.js';
import { Component, OnInit, CUSTOM_ELEMENTS_SCHEMA, ElementRef, HostListener, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { PLAY_SPEED_DEFAULT_LEVEL } from './core/play-speed';
import { ToolbarComponent } from './features/toolbar/toolbar.component';
import { ViewToggleComponent } from './features/view-toggle/view-toggle.component';
import { LayerVisibilityComponent } from './features/layer-visibility/layer-visibility.component';
import { CoLearningReflectionComponent } from './features/co-learning-reflection/co-learning-reflection.component';
import { GoalAchievementComponent } from './features/goal-achievement/goal-achievement.component';
import { StrategyForecastComponent } from './features/strategy-forecast/strategy-forecast.component';
import { StrategyOptionsComponent } from './features/strategy-options/strategy-options.component';
import { CoLearningEffectComponent } from './features/co-learning-effect/co-learning-effect.component';
import { StrategyReflectionComponent } from './features/strategy-reflection/strategy-reflection.component';
import { AiActivityComponent } from './features/ai-activity/ai-activity.component';
import { ShiftReviewComponent } from './features/shift-review/shift-review.component';
import { LearningRecordsComponent } from './features/learning-records/learning-records.component';
import { DirectorDirectiveComponent } from './features/director-directive/director-directive.component';
import { SurveyComponent } from './features/survey/survey.component';
import { ModeIntroComponent } from './features/mode-intro/mode-intro.component';
import { DemoCompleteComponent } from './features/demo-complete/demo-complete.component';
import { TourBriefingComponent } from './features/tour-briefing/tour-briefing.component';
import { briefingById } from './core/demo/tour-briefings';
import { LegFinishReason, TourContextService } from './core/demo/tour-context.service';
import { TourGuideService } from './core/demo/tour-guide.service';
import { TourGuideComponent } from './features/tour-guide/tour-guide.component';
import { TourDebriefComponent } from './features/tour-debrief/tour-debrief.component';
import { HelpAboutComponent } from './features/help-about/help-about.component';
import { OnlineLearningSourcesComponent } from './features/online-learning/online-learning-sources.component';
import { SURVEY_PARTS, DEFAULT_SURVEY_PARTS } from './core/survey/survey-configs';
import { ApiService } from './core/api.service';
import { UiConfigService } from './core/config/ui-config.service';
import { PolicyName, ScenarioDisturbance, ScenarioPreset } from './core/models';
import { SmoothMotionService } from './core/motion/smooth-motion.service';
import { SessionStore } from './core/session.store';
// NewSessionOpts: the exact options object accepted by SessionStore.newSession —
// so the welcome/demo session-opts builders stay in sync with the store signature.
import { LastSessionStart, NewSessionOpts, restartSessionOpts } from './core/restart-session-opts';

import {
  DEFAULT_VISUAL_ENCODING,
  VISUAL_ENCODING_PRESETS,
  VisualEncodingPresetId,
} from './core/visual-encoding';
import { InteractionMode } from './core/events/event-types';
import { INTERACTION_MODES } from './core/interaction-modes';
import { PanelInstance, isPanelAvailable } from './core/layout';
import { PanelShellComponent } from './features/layout/components/panel-shell/panel-shell.component';

import { LayoutDesignerComponent } from './features/layout-designer/layout-designer.component';
import { InfrastructureBuilderComponent } from './features/infrastructure-builder/infrastructure-builder.component';
import { InfrastructureScene, InfrastructureSceneSummary } from './features/infrastructure-builder/models/scene.model';
import { InfrastructureSceneStorageService } from './features/infrastructure-builder/services/infrastructure-scene-storage.service';
import { WidgetsGalleryComponent } from './features/widgets-gallery/widgets-gallery.component';
import { AlgorithmsGalleryComponent } from './features/algorithms-gallery/algorithms-gallery.component';
import { ScenarioGalleryComponent } from './features/scenario-gallery/scenario-gallery.component';
import { ContributeComponent } from './features/contribute/contribute.component';
import { TOURS, TOUR_GROUPS, tourLegPolicy, TOUR_ALIASES, Tour, TourVariant, tourBriefingId, tourById } from './core/demo/tours';
import { ExperimentLeg, STUDY_CONDITIONS, StudyCondition, conditionId, conditionScenarioId, hasFinalSurvey, hasFinishConfirm, hasShiftSummary, isGuidedCondition, isWorkshopCondition } from './core/demo/study-conditions';
import { ExperimentRunService, ExperimentRunState, SubmittedQuestionnaire, newExperimentRunId } from './core/demo/experiment-run.service';
import { ExperimentProgressComponent } from './features/experiment-progress/experiment-progress.component';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from './core/i18n/language.service';
import { PanelPluginHostComponent } from './features/layout/components/panel-plugin-host/panel-plugin-host.component';
import { ConfigShellComponent } from './features/config-shell/config-shell.component';
import { LAYOUT_PRESETS } from './core/layout/layout-presets';
import { BuildInfoService } from './core/build-info.service';
import { InteractionLogService } from './core/interaction-log/interaction-log.service';
import type { UiRestrictions } from './core/interaction-log/session-record';
import { ViewTracker } from './core/interaction-log/view-tracker.service';
import { StateLogService } from './core/interaction-log/state-log.service';
import { ClickLogService } from './core/interaction-log/click-log.service';
import { PointerLogService } from './core/interaction-log/pointer-log.service';
import { SavedRunsListComponent } from './features/saved-runs/saved-runs-list.component';
import { ReplayService } from './core/replay/replay.service';
import { ReplayBadgeComponent } from './features/replay/replay-badge.component';
import { ReplayControlsComponent } from './features/replay/replay-controls.component';
import { ReplayShiftSummaryComponent } from './features/replay/replay-shift-summary.component';
import { ReplayWatermarkComponent } from './features/replay/replay-watermark.component';
import { ReplayClicksComponent } from './features/replay/replay-clicks.component';
import { ReplayCursorComponent } from './features/replay/replay-cursor.component';
import { UiStateRegistry } from './core/interaction-log/ui-state-registry.service';
import { TimeKeyPipe, TimeUnit, TimeUnitService } from './core/time-unit/time-unit.service';
type RuntimeLayoutOption = {
  id: string;
  name: string;
  /** `preset` = shipped with the repo (core/layout/layout-presets.ts) and
   *  therefore reviewable; `user` = saved in this browser only. */
  kind: 'system' | 'preset' | 'user';
  /** Preset only: one sentence on what the layout is for. */
  purpose?: string;
  design?: any;
};

@Component({
  selector: 'app-root',
  standalone: true,
  // A replay is read-only (app.component.scss); only its own controls take clicks.
  host: { '[class.replay-readonly]': 'store.replayActive()' },
  imports: [DispatcherConfigComponent, DispatcherActivityOverlayComponent, TranslocoPipe,
    NgTemplateOutlet,
    SavedRunsListComponent,
    ReplayBadgeComponent,
    ReplayControlsComponent,
    ReplayShiftSummaryComponent,
    ReplayWatermarkComponent,
    ReplayClicksComponent,
    ReplayCursorComponent,
    PanelPluginHostComponent,
    LayoutDesignerComponent,
    InfrastructureBuilderComponent,
    WidgetsGalleryComponent,
    AlgorithmsGalleryComponent,
    ScenarioGalleryComponent,
    ContributeComponent,
    ToolbarComponent,
    LayerVisibilityComponent,
    CoLearningReflectionComponent,
    GoalAchievementComponent,
    StrategyForecastComponent,
    StrategyOptionsComponent,
    CoLearningEffectComponent,
    StrategyReflectionComponent,
    AiActivityComponent,
    ShiftReviewComponent,
    LearningRecordsComponent,
    DirectorDirectiveComponent,
    SurveyComponent,
    ViewToggleComponent,
    ModeIntroComponent,
    DemoCompleteComponent,
    TourBriefingComponent,
    TourGuideComponent,
    TourDebriefComponent,
    HelpAboutComponent,
    OnlineLearningSourcesComponent,
    PanelShellComponent,
    ConfigShellComponent,
    ExperimentProgressComponent, TimeKeyPipe,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class AppComponent implements OnInit {
  readonly dispatcherCommands = inject(DispatcherCommandsService);
  readonly dispatcherDraft = signal<DispatcherConfig | null>(null);
  readonly dispatcherOperatorType = signal<DispatcherOperatorType>('human');
  readonly dispatcherDemo = signal<DispatcherDemo | null>(null);
  readonly preparedDemoStarting = signal(false);

  /** Start a dispatcher tour: a complete condition from the backend's recipe,
   *  outside any tour run (docs/plans/tour-picker-groups.md D5, D6). `team` and
   *  `shift-team` pair a human with the digital shift partner
   *  (docs/plans/digital-shift-partner.md); `shift` and `shift-team` run a whole
   *  shift (docs/plans/dispatcher-shift-v2.md). */
  private startPreparedDispatcherDemo(tour: Tour, demoId: PreparedDispatcherDemoKey): void {
    const operatorType: DispatcherOperatorType = demoId === 'team' || demoId === 'shift-team'
      ? 'human_dispatcher_team' : 'synthetic_dispatcher';
    if (this.preparedDemoStarting() || this.store.loading()) return;
    this.preparedDemoStarting.set(true);
    this.api.preparedDispatcherDemos().subscribe({ next: demos => {
      const demo = demos[demoId];
      this.leaveExperiment();
      this.store.stopDemo();
      this.demoComplete.set(false);
      this.tourContext.clear();
      this.setRuntimeLayout(tour.layout);
      this.setSelectedRuntimeInfrastructure(demo.scenario_preset_id);
      this.selectedDisturbanceIds.set(new Set());
      this.dispatcherDemo.set(null);
      this.createSession({
        scenarioPresetId: demo.scenario_preset_id, disturbanceIds: demo.disturbance_ids,
        dispatcher: demo.dispatcher, operatorType, interactionMode: demo.interaction_mode,
        seed: demo.seed, openAtStep: demo.open_at_step,
        playSpeedLevel: demo.play_speed_level, autoPlay: true,
        maxSteps: demo.max_episode_steps, malfunctionRate: demo.malfunction_rate,
      });
      this.preparedDemoStarting.set(false);
    }, error: e => {
      this.preparedDemoStarting.set(false);
      this.store.error.set(e.message);
    } });
  }

  setDispatcherDemo(demo: DispatcherDemo | null): void {
    if (demo) {
      this.setSelectedRuntimeInfrastructure(demo.scenario_preset_id);
      this.selectedDisturbanceIds.set(new Set());
    }
    this.dispatcherDemo.set(demo);
  }


  get showLayoutDesigner(): boolean {
    return (
      window.location.pathname === '/designer' ||
      window.location.hash === '#/designer' ||
      window.location.hash.endsWith('/designer')
    );
  }

  get showInfrastructureBuilder(): boolean {
    return (
      window.location.pathname === '/infrastructure-builder' ||
      window.location.hash === '#/infrastructure-builder' ||
      window.location.hash.endsWith('/infrastructure-builder')
    );
  }

  get showWidgetsGallery(): boolean {
    return (
      window.location.pathname === '/widgets' ||
      window.location.hash === '#/widgets' ||
      window.location.hash.endsWith('/widgets')
    );
  }

  get showAlgorithmsGallery(): boolean {
    return (
      window.location.pathname === '/algorithms' ||
      window.location.hash === '#/algorithms' ||
      window.location.hash.endsWith('/algorithms')
    );
  }

  get showScenarioGallery(): boolean {
    return (
      window.location.pathname === '/scenarios' ||
      window.location.hash === '#/scenarios' ||
      window.location.hash.endsWith('/scenarios')
    );
  }

  get showContribute(): boolean {
    return (
      window.location.pathname === '/contribute' ||
      window.location.hash === '#/contribute' ||
      window.location.hash.endsWith('/contribute')
    );
  }


  /** The page outside the main app shown at this URL, for the view log; null on the main app. */
  private pageName(): string | null {
    if (this.showWidgetsGallery) return 'page:widgets';
    if (this.showAlgorithmsGallery) return 'page:algorithms';
    if (this.showScenarioGallery) return 'page:scenarios';
    if (this.showInfrastructureBuilder) return 'page:infrastructure-builder';
    if (this.showLayoutDesigner) return 'page:layout-designer';
    if (this.showContribute) return 'page:contribute';
    return null;
  }

  /** Hands the screen signals to the view log (`view_enter`, plan §5.3). */
  private attachViewTracker(): void {
    inject(ViewTracker).attach({
      sessionActive: computed(() => !!this.store.session()),
      tourId: computed(() => (this.store.demoActive() && !this.experimentRun.active() ? this.selectedTour().id : null)),
      layoutId: this.selectedRuntimeLayoutId,
      tourOpeningOpen: this.tourOpeningOpen,
      demoComplete: this.demoComplete,
      shiftScreenOpen: this.shiftScreenOpen,
      debrief: this.tourContext.hasDebrief,
      surveyActive: this.surveyActive,
      finishConfirmOpen: this.finishConfirmOpen,
      helpActive: this.helpActive,
      settingsMode: this.settingsMode,
      settingsTab: this.settingsTab,
      scenarioPolicyMode: this.scenarioPolicyMode,
      pendingResume: computed(() => !!this.pendingResume()),
      page: signal(this.pageName()).asReadonly(),
    });
  }

  private ensureDesignerSession(): void {
    if (!this.showLayoutDesigner || this.designerSessionRequested) {
      return;
    }

    this.designerSessionRequested = true;

    queueMicrotask(() => {
      try {
        Promise.resolve(this.onNewSession() as unknown).catch((error) => {
          console.error('Designer session creation failed', error);
        });
      } catch (error) {
        console.error('Designer session creation failed', error);
      }
    });
  }


  openLayoutDesigner(): void {
    window.location.href = '/designer';
  }

  store = inject(SessionStore);
  /** App language is needed while constructing the translated layout options. */
  readonly i18n = inject(LanguageService);
  readonly uiConfig = inject(UiConfigService);

  /** Build stamp for the footer — see BuildInfoService. */

  readonly buildInfo = inject(BuildInfoService);
  /** Study data capture: one record per session (docs/plans/interaction-logging-plan.md). */
  readonly interactionLog = inject(InteractionLogService);
  readonly replay = inject(ReplayService);

  private api = inject(ApiService);
  private infrastructureStorage = inject(InfrastructureSceneStorageService);

  readonly systemRuntimeLayoutId = 'system-default-runtime-layout';

  readonly selectedRuntimeLayoutId = signal<string>(this.systemRuntimeLayoutId);
  /** A runtime layout hides the header toolbar unless its preset keeps it
   *  (`LayoutPreset.headerToolbar`). */
  readonly presetHeaderToolbar = computed(() =>
    LAYOUT_PRESETS.find((preset) => preset.id === this.selectedRuntimeLayoutId())?.headerToolbar === true);
  /** A demo without its survey offers none in the footer either. */
  readonly footerSurveyAllowed = computed(() => !this.store.demoActive() || this.store.demoSurveyEnabled());

  readonly runtimeLayoutOptions = signal<RuntimeLayoutOption[]>(this.loadRuntimeLayoutOptions());
  readonly runtimeInfrastructureScenes = signal<InfrastructureSceneSummary[]>(this.infrastructureStorage.listScenes());
  /** Special Infrastructure choices (not saved scenes): the conflict-tuned
   *  Guided Demo Environment (fixed seed 42) and pure random generation.
   *  Default is the demo environment so the headline Guided Demo is reliable. */
  static readonly GUIDED_DEMO_INFRA_ID = 'guided-demo';
  readonly selectedRuntimeInfrastructureId = signal(AppComponent.GUIDED_DEMO_INFRA_ID);
  /** Prebuilt scenario presets (e.g. ECML 2026 scenes) offered in the same
   *  Infrastructure picker. Selecting one loads the env from file (network +
   *  traffic + goals baked in), bypassing the generator and scene builder. */
  // Shared with TourContextService: experiment scenarios bring their intro card and name from it.
  readonly scenarioPresets = inject(TourContextService).scenarioPresets;
  /** True once `listScenarioPresets` has answered (or failed). Until then a
   *  preset id can't be told from a missing scene, so Start waits. */
  readonly scenarioPresetsSettled = signal(false);
  /** Scripted disturbances ticked in the welcome picker, by id. Any subset of
   *  the selected scenario's own disturbances — none of them is the control
   *  condition. Reset whenever the Infrastructure choice changes, because the
   *  ids belong to one scenario. */
  readonly selectedDisturbanceIds = signal<ReadonlySet<string>>(new Set());

  /** The currently selected scenario preset, or null for a scene / random. */
  readonly selectedScenarioPreset = computed<ScenarioPreset | null>(() =>
    this.tourContext.presetById(this.selectedRuntimeInfrastructureId()),
  );

  /** The presets the free Infrastructure picker offers: experiment scenarios
   *  are run only by their conditions. */
  readonly pickerScenarioPresets = computed(() => this.scenarioPresets().filter((p) => !p.experiment_only));

  /** Disturbances offered by the selected scenario; empty when it ships none. */
  readonly selectedPresetDisturbances = computed<ScenarioDisturbance[]>(
    () => this.selectedScenarioPreset()?.disturbances ?? [],
  );

  private designerSessionRequested = false;

  // layout-runtime-bridge: panel shell based runtime layout
  // These are the first static runtime panel definitions. The later designer
  // will write equivalent configs dynamically.
  readonly panelSituationSummary: PanelInstance = {
    id: 'runtime-situation-summary',
    type: 'situation-summary',
    title: 'Situation Summary',
    zone: 'left',
    order: 10,
    collapsed: false,
    hidden: false,
    sizeMode: 'auto',
  };

  readonly panelNotifications: PanelInstance = {
    id: 'runtime-notifications',
    type: 'notifications',
    title: 'Notifications',
    zone: 'left',
    order: 20,
    collapsed: false,
    hidden: false,
    sizeMode: 'auto',
  };

  readonly panelAgents: PanelInstance = {
    id: 'runtime-agents',
    type: 'agents',
    title: 'Agents',
    zone: 'left',
    order: 30,
    collapsed: false,
    hidden: false,
    sizeMode: 'auto',
  };

  readonly panelFlatlandMap: PanelInstance = {
    id: 'runtime-flatland-map',
    type: 'flatland-map',
    title: 'Flatland Map',
    zone: 'center',
    order: 10,
    collapsed: false,
    hidden: false,
    sizeMode: 'fill',
  };

  readonly panelGraphicTimetable: PanelInstance = {
    id: 'runtime-graphic-timetable',
    type: 'graphic-timetable',
    title: 'Graphic Timetable',
    zone: 'center',
    order: 20,
    collapsed: false,
    hidden: false,
    sizeMode: 'fill',
  };

  readonly panelImpact: PanelInstance = {
    id: 'runtime-impact',
    type: 'impact',
    title: 'Impact',
    zone: 'right',
    order: 10,
    collapsed: false,
    hidden: false,
    sizeMode: 'auto',
  };

  readonly panelScenario: PanelInstance = {
    id: 'runtime-scenario',
    type: 'scenario',
    title: 'Scenario',
    zone: 'right',
    order: 20,
    // Collapsed by default in both hosting modes (Co-Learning, Director):
    // the compare surface opens on demand — in Director the Director
    // Weights panel is the directive lever (panel-mode-matrix.md).
    collapsed: true,
    hidden: false,
    sizeMode: 'auto',
  };

  readonly panelRecommendations: PanelInstance = {
    id: 'runtime-recommendations',
    type: 'recommendations',
    title: 'Recommendations',
    zone: 'right',
    order: 30,
    collapsed: false,
    hidden: false,
    sizeMode: 'auto',
  };

  /** Co-Learning §3.3 dual-path centrepiece: formulate your own action and
   *  compare it side-by-side with the AI plan (Widget B1). Placed in the
   *  co-learning right pane by the hardcoded default layout; available in every
   *  mode via the designer/gallery. */
  readonly panelWhatifCompare: PanelInstance = {
    id: 'runtime-whatif-compare',
    type: 'whatif-compare',
    title: 'What-if Compare',
    zone: 'right',
    order: 22,
    collapsed: false,
    hidden: false,
    sizeMode: 'auto',
  };

  readonly panelKpiFilter: PanelInstance = {
    id: 'runtime-kpi-filter',
    type: 'kpi-filter',
    title: 'KPI Filter',
    zone: 'right',
    order: 40,
    collapsed: false,
    hidden: false,
    sizeMode: 'auto',
  };

  readonly panelLearningMonitor: PanelInstance = {
    id: 'runtime-learning-monitor',
    type: 'online-learning',
    title: 'Learning Monitor',
    zone: 'right',
    order: 50,
    collapsed: true,
    hidden: false,
    sizeMode: 'auto',
  };

  readonly panelDirectorWeights: PanelInstance = {
    id: 'runtime-director-weights',
    type: 'director-weights',
    title: 'Director Weights',
    zone: 'right',
    order: 41,
    collapsed: false,
    hidden: false,
    sizeMode: 'auto',
  };

  /** Human-AI collaboration modes shown in the header switcher (WP 3.1/3.3/3.4).
   *  Single source of truth in core/interaction-modes so the switcher and the
   *  Help/About overlay can't drift apart. */
  readonly interactionModes = INTERACTION_MODES;

  /**
   * Whether a panel type is offered in the current interaction mode. Single
   * source of truth is PANEL_MODE_AVAILABILITY (see docs/reference/panel-mode-matrix.md);
   * reading interactionMode() here keeps it reactive in the template. Replaces
   * scattered isCoLearning()/aiInControl() gating for the mode-specific panels.
   */
  /** How many trains the look-ahead currently draws — the legend says it out
   *  loud, because "2 Züge" and "8 Züge" are very different pictures. */
  previewedTrainCount(): number {
    return Object.keys(this.store.directorPreviewPaths() ?? {}).length;
  }

  /** How many trains would take another route under the previewed option. */
  previewedBranchCount(): number {
    return Object.keys(this.store.directorPreviewDivergence()?.reroutes ?? {}).length;
  }

  panelAvailable(type: string): boolean {
    return isPanelAvailable(type, this.store.interactionMode(), this.uiConfig);
  }

  /**
   * The Schichtabschluss takes over the working area as its own screen.
   *
   * It first lived in the centre column above the map, where it had ~330px and
   * competed with a running simulation for attention. A debrief is not a panel:
   * it is what the operator looks at when the work is done.
   */
  readonly shiftScreenOpen = computed(
    () => (this.panelAvailable('shift-review') || this.tourContext.hasDebrief()) && this.store.shiftReviewOpen()
      // A guided condition has no Schichtbilanz between legs, and the one
      // after the last leg opens with the finish button, not with the episode.
      // A condition without it (#174) shows nothing behind the final questionnaire.
      && (!this.experimentRun.active() || this.experimentRun.phase() === 'review'
        || (this.experimentRun.phase() === 'finalSurvey' && this.experimentRun.hasShiftSummary()))
      // A refused finish brings the working screen back, also after the
      // episode ended: the open reflections are only reachable there
      // (docs/plans/reflection-inline.md §4.4). It opens again once all
      // are answered.
      && this.store.reflectionsMissing() === 0,
  );

  /** Label of the currently active collaboration mode (for the header dropdown). */
  currentModeLabel(): string {
    const id = this.store.interactionMode();
    return this.interactionModes.find((m) => m.id === id)?.label ?? id;
  }

  // Defaults match the conflict-tuned guided-demo env so an untouched
  // "Guided Demo" reliably produces conflicts; users can still change them.
  newWidth = signal(36);
  newHeight = signal(24);
  newAgents = signal(8);
  newMaxSteps = signal(400);

  /** Welcome-screen ceiling for grid size / agent count — comfortably inside
   *  what the hosted demo's free hardware (HF Spaces CPU basic: 2 vCPU, no
   *  paid upgrade) keeps responsive. Measured in
   *  docs/deploy-hugging-face-space.md: 80×40/15 agents runs ~20ms/step; the
   *  150×120 ECML preset already stretches serialize to ~58ms/step and
   *  /hmi/scenarios past a second, mostly from grid area, not agent count.
   *  These caps stay inside the first envelope with margin. The backend's own
   *  hard limits (25–200 / 20–150 / 1–50, see SessionCreateRequest) are
   *  unchanged and stay reachable from Session Properties → Basic for anyone
   *  who deliberately wants a bigger run. */
  static readonly WELCOME_GRID_LIMITS = {
    width: { min: 25, max: 100 },
    height: { min: 20, max: 60 },
    agents: { min: 1, max: 20 },
  } as const;

  private static clampTo(value: number, { min, max }: { min: number; max: number }): number {
    if (!Number.isFinite(value)) return min;
    return Math.min(max, Math.max(min, Math.round(value)));
  }

  setNewWidth(value: number): void {
    this.newWidth.set(AppComponent.clampTo(value, AppComponent.WELCOME_GRID_LIMITS.width));
  }

  setNewHeight(value: number): void {
    this.newHeight.set(AppComponent.clampTo(value, AppComponent.WELCOME_GRID_LIMITS.height));
  }

  setNewAgents(value: number): void {
    this.newAgents.set(AppComponent.clampTo(value, AppComponent.WELCOME_GRID_LIMITS.agents));
  }
  newSeed = signal(42);
  newLatestDepartureMax = signal(20);
  newSpeedProfile = signal('uniform_1_0');
  newMaxNumCities = signal(4);
  newMaxRailsBetweenCities = signal(2);
  newMaxRailPairsInCity = signal(2);
  newLineLength = signal(4);
  /** Malfunctions ON by default, at the rate the guided demo environment was
   *  already tuned to (0.02, 10–22 steps).
   *
   *  They used to be off, which quietly removed the subject of the whole
   *  application: with no disruptions the AI has nothing to absorb, the impact
   *  panel and the activity feed have nothing to report, and the three strategy
   *  focuses collapse onto the same plan because no situation trades punctuality
   *  against connections. Measured on a disruption-free run: 120 steps, zero
   *  notifications, zero impact items. Switch off in Settings for a clean
   *  baseline run. */
  newMalfunctionsEnabled = signal(true);
  newMalfunctionRate = signal(0.02);
  newMalfunctionMinDuration = signal(10);
  newMalfunctionMaxDuration = signal(22);

  settingsMode = signal(false);
  /** Session Settings dialog tabs. */
  settingsTab = signal<'basic' | 'advanced' | 'colours' | 'learning'>('basic');
  scenarioPolicyMode = signal(false);

  /** True while a round is running → Visual Encoding is locked (pre-session only).
   *  No existing settings field uses a disable-when-active convention, so this is
   *  the simple explicit check the colour-cleanup task asked for (no new gating). */
  readonly sessionActive = computed(() => !!this.store.session());
  /** Visual-Encoding preset presets (Default + one high-contrast alternate). */
  readonly visualEncodingPresets = VISUAL_ENCODING_PRESETS;
  /** Draft preset id (applied to the store on Save, like every other settings field). */
  draftVisualEncodingPreset = signal<VisualEncodingPresetId>('default');
  /** The encoding currently previewed in the dialog (derived from the draft). */
  readonly draftVisualEncoding = computed(() =>
    VISUAL_ENCODING_PRESETS.find((p) => p.id === this.draftVisualEncodingPreset())?.encoding
    ?? DEFAULT_VISUAL_ENCODING,
  );

  surveyActive = signal(false);
  helpActive = signal(false);
  demoComplete = signal(false);
  showLayoutSandbox = signal(false);

  toggleLayoutSandbox(): void {
    this.showLayoutSandbox.update((value) => !value);
  }

  /** The conflict-tuned Guided Demo Environment (fixed seed 42): bottlenecked
   *  corridors (few rails/pairs) + real malfunctions so decision moments
   *  reliably emerge, replayed identically across the three modes. Grid size /
   *  #agents / max steps still come from the welcome page / Settings. Selected
   *  via the Infrastructure dropdown ("Guided Demo Environment"); a fresh random
   *  environment is just the "Random · default" Infrastructure choice instead. */
  private guidedDemoEnvOpts() {
    return {
      width: this.newWidth(), height: this.newHeight(),
      agents: this.newAgents(), maxSteps: this.newMaxSteps(),
      seed: 42,
      maxNumCities: 3, maxRailsBetweenCities: 2, maxRailPairsInCity: 1,
      latestDepartureMax: 35, speedProfile: 'uniform_1_0', lineLength: 4,
      malfunctionRate: 0.02, malfunctionMinDuration: 10, malfunctionMaxDuration: 22,
      scenarioPolicyIds: this.welcomeScenarioPolicyIds(),
      policyControlIds: this.welcomeControlPolicyIds(),
    };
  }

  /** Start the guided demo. The environment comes from the selected
   *  Infrastructure (same resolution as "New Session"), so Layout +
   *  Infrastructure + grid/seed are honoured: "Guided Demo Environment" →
   *  tuned seed-42 env, "Random · default" → random, a saved scene → that scene.
   *  One env is created once and replayed across the three modes. */
  startDemoSession() {
    this.leaveExperiment();
    const opts = this.resolveWelcomeSessionOpts();
    if (!opts) return;
    this.store.stopDemo();
    this.demoComplete.set(false);
    this.tourContext.clear();
    this.createSession(opts);
    this.store.startDemo();
  }

  // ── Tours (core/demo/tours.ts) ───────────────────────────────────────────
  readonly tours = TOURS.filter((t) => (t.door ?? 'tour') === 'tour');
  readonly selectedTourId = signal<string>(TOURS[0].id);
  readonly selectedTour = computed<Tour>(() => tourById(this.selectedTourId()) ?? TOURS[0]);
  /** The Introduction door's list (docs/plans/tour-picker-groups.md D1). */
  readonly tourGroups = TOUR_GROUPS.map((id) => ({ id, tours: this.tours.filter((t) => t.group === id) }));

  /** The running tour's name for the footer; falls back to the generic label
   *  when a demo was started without naming a tour. */
  readonly activeTourName = computed(() => {
    const condition = this.activeExperiment();
    if (condition) return this.experimentRun.conditionName(condition);
    const tour = this.selectedTour();
    return tour ? this.tourLabel(tour) : this.i18n.t('footer.guidedDemo', undefined, 'Guided demo');
  });

  /** A tour's name and description are keyed by tour id; a tour without keys
   *  (e.g. the German interview tour) shows its own text in every language. */
  tourLabel(tour: Tour): string {
    return this.i18n.t(`tours.${tour.id}.name`, undefined, tour.name);
  }

  /** The name in the list: without what its group already says (plan D4). */
  tourShortLabel(tour: Tour): string {
    return this.i18n.t(`tours.${tour.id}.short`, undefined, this.tourLabel(tour));
  }

  tourDescription(tour: Tour): string {
    return this.i18n.t(`tours.${tour.id}.description`, undefined, tour.description);
  }

  readonly selectedTourMeta = computed(() => {
    const tour = this.selectedTour();
    const count = tour.modes.length;
    return [
      this.i18n.t(count === 1 ? 'welcome.tour.modeOne' : 'welcome.tour.modeMany', { count }),
      this.i18n.t('welcome.tour.minutes', { minutes: tour.expectedMinutes }),
      this.i18n.t(tour.surveyAfterEachMode ? 'welcome.tour.withSurvey' : 'welcome.tour.noSurvey'),
    ].join(' · ');
  });

  private modeLabel(mode: InteractionMode): string {
    return this.i18n.t(`mode.${mode}`, undefined, AppComponent.MODE_LABEL[mode]);
  }

  setSelectedTour(id: string): void {
    this.selectedTourId.set(id);
    if (!this.selectedTour().live) this.tourVariant.set('scripted');
  }

  /** Scripted (the tour's story) or live (random breakdowns, by seed). */
  readonly tourVariant = signal<TourVariant>('scripted');
  /** A seed typed in to replay a live run; empty = a new random one. */
  readonly liveSeedInput = signal<string>('');

  setTourVariant(variant: string): void {
    if (variant !== 'scripted' && variant !== 'live') return;
    this.tourVariant.set(variant === 'live' && this.selectedTour().live ? 'live' : 'scripted');
  }

  /** The seed the live run will use: the typed one, else a fresh one. */
  private liveSeedForStart(): number {
    const typed = parseInt(this.liveSeedInput().trim(), 10);
    return Number.isFinite(typed) && typed >= 0 ? typed : Math.floor(Math.random() * 100000);
  }

  /** Set by `startTour` for the session about to be created; read by `presetSessionOpts`. */
  private pendingLiveRun: { seed: number; rate: number; min: number; max: number } | null = null;

  /** The tour's pages in the app language — one tour, a briefing per language. */
  readonly activeBriefing = computed(() => {
    // A guided condition brings its own briefing (docs/plans/experiment-workflow.md §5).
    const condition = this.activeExperiment();
    if (condition?.briefingIds) return briefingById(tourBriefingId(condition, this.i18n.lang()));
    return briefingById(tourBriefingId(this.selectedTour(), this.i18n.lang(), this.tourVariant()));
  });
  readonly tourContext = inject(TourContextService);
  readonly tourGuide = inject(TourGuideService);
  /** The guide strip is on the working screen; the toolbar then sits under it
   *  (#167, docs/plans/toolbar-under-guide.md §4.1). A condition can hide the
   *  strip; the guide still ticks and logs, and the toolbar stays at the top
   *  (docs/plans/hide-scenario-bar.md §4.4). */
  readonly guideShown = computed(() =>
    this.tourGuide.stripShown() &&
    (this.replay.active() ? this.replay.guideVisible() : this.experimentRun.guideVisible()),
  );
  /** The toolbar's slot under the guide only exists with a session; until then
   *  (e.g. between legs) it stays at the top with its loading indicator. */
  readonly toolbarUnderGuide = computed(() => this.guideShown() && !!this.store.session());
  /** The tour's opening page is showing; it precedes the first mode intro. */
  readonly tourOpeningOpen = signal(false);

  closeTourOpening(): void {
    this.tourOpeningOpen.set(false);
    this.experimentRun.briefingDone();
  }

  exitTourFromOpening(): void {
    this.tourOpeningOpen.set(false);
    this.exitDemo();
  }

  /**
   * Start the selected tour. A tour pins everything — modes, layout,
   * environment, survey — so this is the one entry point on the start screen
   * that needs no other choice from the person (plan §4.6/§11).
   *
   * Order matters: the layout and the mode are set *before* the session is
   * created, because `newSession` reads the mode to pick the goal_directed
   * policy from step one, and because a Director leg has to be in the hardcoded
   * layout to show its own surfaces at all.
   */
  startTour(): void {
    const tour = this.selectedTour();
    if (tour.dispatcherDemo) {
      this.startPreparedDispatcherDemo(tour, tour.dispatcherDemo);
      return;
    }
    this.leaveExperiment();

    this.setRuntimeLayout(
      tour.layout === 'system' ? this.systemRuntimeLayoutId : tour.layout,
    );
    this.setSelectedRuntimeInfrastructure(tour.infrastructureId);
    // Live: random breakdowns take the place of the scripted disturbance.
    const live = this.tourVariant() === 'live' ? tour.live : undefined;
    const firstLeg = tour.legDisturbanceIds?.[0] ?? tour.disturbanceIds;
    // A tour with per-leg disturbances pins leg 0's set even when it is empty
    // (the MARL lab tour's first runs), so nothing ticked earlier leaks in.
    if (!live && (firstLeg?.length || tour.legDisturbanceIds)) {
      this.selectedDisturbanceIds.set(new Set(firstLeg ?? []));
    }
    this.pendingLiveRun = live
      ? { seed: this.liveSeedForStart(), rate: live.malfunctionRate, min: live.minDuration, max: live.maxDuration }
      : null;

    const opts = this.resolveWelcomeSessionOpts();
    this.pendingLiveRun = null;
    if (!opts) return;

    this.store.stopDemo();
    this.demoComplete.set(false);
    this.store.setInteractionMode(tour.modes[0]);
    // The opening step and the tempo travel with the session, not with the
    // tour: the store applies both before it hands over, so the first screen
    // the person sees is already the one the tour is about, at the tour's
    // tempo — not the global default, and not a policy read back before the
    // Director's own switch (below in `newSession`) has happened.
    // A tour about a learned policy pins it (Tour.policy), in every mode.
    const policy = tourLegPolicy(tour, 0, null);
    // A new run id for the tour, kept for all its legs and restarts (plan §4.2).
    this.tourRun = { tourId: tour.id, runId: newExperimentRunId(), startedAt: Date.now(), legIndex: 0, studyLogging: tour.studyLogging ?? null };
    this.createSession({
      ...opts,
      ...(tour.openAtStep != null ? { openAtStep: tour.openAtStep } : {}),
      ...(tour.maxEpisodeSteps != null ? { maxSteps: tour.maxEpisodeSteps } : {}),
      ...(tour.playSpeedLevel != null ? { playSpeedLevel: tour.playSpeedLevel } : {}),
      ...(policy ? { policy } : {}),
    }, true);
    this.tourContext.set(this.activeBriefing());
    this.store.startDemo(tour.modes, tour.surveyAfterEachMode);
    this.tourOpeningOpen.set(!!this.activeBriefing()?.opening);
  }

  /** Direct entry into the Director screen — Roman's & Gereon's design
   *  (strategy tiles, forecast, AI-activity feed, reflection, shift review),
   *  the one that's been live since `director-strategies-shift-review` /
   *  `goal_oriented_agents`. It is *not* a "Layout" option: those presets
   *  render through the generic panel grid, and per
   *  docs/plans/layout-grid-model-plan.md §2b, "activating a saved design
   *  loses all Director behaviour" — the bar, the tiles-above-map placement,
   *  the forecast's four columns, the shift-review takeover all live only in
   *  the hardcoded default layout. So this button does the two things that
   *  together guarantee that screen rather than a degraded stand-in:
   *  force the Default Layout, then switch into Director before the session
   *  is even created (`newSession` reads the mode to pick the goal_directed
   *  policy from step one). Skips the Guided Demo's Recommendation →
   *  Co-Learning walk and its survey — this is "show Director right now",
   *  not the full three-mode tour. */
  startDirectorSession() {
    const opts = this.resolveWelcomeSessionOpts();
    if (!opts) return;
    this.setRuntimeLayout(this.systemRuntimeLayoutId);
    this.store.setInteractionMode('director');
    this.createSession(opts);
  }

  // ── Welcome: three doors, one Start (plan §11) ───────────────────────────
  /**
   * Which door is open on the start screen. SBB Lyne forbids several primary
   * buttons on one page, so the three entry points are a selection and there is
   * exactly one Start — whose meaning follows the selection.
   */
  readonly welcomeDoor = signal<'introduction' | 'build' | 'experiments' | 'workshop' | null>(null);

  private static readonly MODE_LABEL: Record<InteractionMode, string> = {
    recommendation: 'Recommendation',
    'co-learning': 'Co-Learning',
    director: 'Director',
  };

  /** Experiment conditions (`core/demo/study-conditions.ts`): User Study 2 and 3. */
  readonly studyConditions = STUDY_CONDITIONS.filter((c) => !isGuidedCondition(c) && !c.unlisted);
  /** Guided conditions: the "Geführtes Experiment" of one participant each. */
  readonly guidedConditions = STUDY_CONDITIONS.filter((c) => isGuidedCondition(c) && !isWorkshopCondition(c) && !c.unlisted);
  /** The Workshop door's runs (`StudyCondition.door === 'workshop'`). */
  readonly workshopConditions = STUDY_CONDITIONS.filter((c) => isWorkshopCondition(c));
  readonly experimentRun = inject(ExperimentRunService);
  readonly conditionId = conditionId;
  readonly hasShiftSummary = hasShiftSummary;
  readonly hasFinalSurvey = hasFinalSurvey;
  /** Experiments door: a fixed study condition, or a guided condition
   *  ('tour', the "Geführtes Experiment (mit Umfrage)" choice). */
  readonly experimentKind = signal<'condition' | 'tour'>('condition');
  setExperimentKind(kind: string): void {
    if (kind !== 'condition' && kind !== 'tour') return;
    this.experimentKind.set(kind);
    const list = kind === 'tour' ? this.guidedPickerConditions() : this.studyPickerConditions();
    if (!list.some((c) => conditionId(c) === conditionId(this.selectedStudyCondition())) && list[0]) {
      this.setStudyCondition(conditionId(list[0]));
    }
  }
  /** The condition the running session was started as; null outside experiments. */
  readonly activeExperiment = signal<StudyCondition | null>(null);
  /** The selected condition's id (`conditionId()`). */
  private readonly _studyConditionId = signal<string>('preset-recommendation-study2');
  readonly selectedStudyCondition = computed(
    () => STUDY_CONDITIONS.find((c) => conditionId(c) === this._studyConditionId()) ?? STUDY_CONDITIONS[0],
  );
  /** What each picker offers: its listed conditions, plus an unlisted one of its
   *  kind while it is selected (a deep link such as `#/experiment/plan-b-p05`),
   *  so the picker names the condition Start runs and switching the kind back
   *  keeps it (review finding F-9 on #238). */
  readonly guidedPickerConditions = computed(() => this.withSelectedUnlisted(this.guidedConditions, true));
  readonly studyPickerConditions = computed(() => this.withSelectedUnlisted(this.studyConditions, false));
  private withSelectedUnlisted(listed: readonly StudyCondition[], guided: boolean): readonly StudyCondition[] {
    const selected = this.selectedStudyCondition();
    return selected.unlisted && isGuidedCondition(selected) === guided ? [...listed, selected] : listed;
  }
  /** Set by `applyWelcomeDeepLink()` from `#/experiment/<layoutId>/<scenarioId>`
   *  when the scenario presets have not loaded yet; applied once they have
   *  (planScenarioPresets needs them to validate the id). */
  private pendingExperimentScenarioId: string | null = null;
  /** Set by `applyWelcomeDeepLink()` for a `/start` link; run once the presets have loaded. */
  private pendingAutoStart: 'introduction' | 'experiments' | null = null;

  /** Only scenarios that ship a premade plan: that is what makes a run reproducible. */
  readonly planScenarioPresets = computed(() =>
    (this.scenarioPresets() as any[]).filter((preset) => preset?.has_plan),
  );
  private readonly _experimentScenarioId = signal<string>('');
  readonly selectedExperimentScenarioId = computed(() => {
    // A condition with a fixed scenario (Study 3, a guided condition) is not a choice.
    const fixed = conditionScenarioId(this.selectedStudyCondition());
    if (fixed) return fixed;
    const plans = this.planScenarioPresets();
    const chosen = this._experimentScenarioId();
    return plans.some((preset) => preset.id === chosen) ? chosen : (plans[0]?.id ?? '');
  });

  setWelcomeDoor(door: string): void {
    if (door !== 'introduction' && door !== 'build' && door !== 'experiments' && door !== 'workshop') return;
    this.welcomeDoor.set(door);
    // Experiments and Workshop share the selected condition: each door shows
    // only its own, so a condition of the other door gives way to this door's first.
    if (door === 'workshop' && !isWorkshopCondition(this.selectedStudyCondition()) && this.workshopConditions[0]) {
      this.setStudyCondition(conditionId(this.workshopConditions[0]));
    }
    if (door === 'experiments' && isWorkshopCondition(this.selectedStudyCondition())) {
      const list = this.experimentKind() === 'tour' ? this.guidedConditions : this.studyConditions;
      if (list[0]) this.setStudyCondition(conditionId(list[0]));
    }
    // The disturbance checkboxes follow the selected scenario, and both the
    // Build and the Experiments door read it — point it at the experiment's
    // scenario when that door opens.
    if (door === 'experiments' || door === 'workshop') {
      const id = this.selectedExperimentScenarioId();
      if (id && this.selectedRuntimeInfrastructureId() !== id) {
        this.setSelectedRuntimeInfrastructure(id);
      }
    }
  }

  setStudyCondition(id: string): void {
    this._studyConditionId.set(id);
    // Keep the scenario the door shows in step with the condition's own.
    if (this.welcomeDoor() === 'experiments' || this.welcomeDoor() === 'workshop') {
      const id = this.selectedExperimentScenarioId();
      if (id && this.selectedRuntimeInfrastructureId() !== id) this.setSelectedRuntimeInfrastructure(id);
    }
  }

  /** The scenario a fixed condition runs on, by name, for the start screen. */
  readonly fixedExperimentScenarioName = computed(() => {
    const id = conditionScenarioId(this.selectedStudyCondition());
    if (!id) return null;
    const preset = this.tourContext.presetById(id);
    return preset ? this.i18n.scenarioName(preset) : id;
  });

  setExperimentScenario(id: string): void {
    this._experimentScenarioId.set(id);
    this.setSelectedRuntimeInfrastructure(id);
  }

  // ── Deep links into the welcome screen ("send the current URL") ─────────
  /**
   * Reads a `#/tour/<tourId>` or `#/experiment/<layoutId>[/<scenarioId>]`
   * hash on load and preselects the matching door — a shared link (including
   * through the Hugging Face Space iframe, which forwards the parent's hash to
   * this app only on initial load) lands on the one-Start welcome screen with
   * the right choice already made.
   *
   * A trailing `/start` (`#/tour/<id>/start`) also presses that Start, for
   * links that should land straight in the run. The hash is rewritten without
   * `/start` by `syncWelcomeDeepLink()` right away, so a reload of the running
   * page returns to the preselected welcome screen instead of silently
   * starting a second session.
   *
   * The experiment scenario id can only be validated, and a run only started,
   * once the scenario presets have loaded (`planScenarioPresets`,
   * `resolveWelcomeSessionOpts`), so both are stashed in `pendingExperimentScenarioId`
   * / `pendingAutoStart` and applied from the `listScenarioPresets` callback in
   * `ngOnInit`.
   */
  private applyWelcomeDeepLink(): void {
    const segments = window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(safeDecode);
    const autoStart = segments[segments.length - 1] === 'start';
    if (autoStart) segments.pop();

    const [route, first, second, third] = segments;
    if (route === 'tour' && first && tourById(first)) {
      this.setWelcomeDoor('introduction');
      // A link to a former per-language tour opens the merged one in that language.
      const alias = TOUR_ALIASES[first];
      if (alias) this.i18n.setLang(alias.lang);
      this.setSelectedTour(tourById(first)!.id);
      // `#/tour/<id>/live[/<seed>]` — a live run, and with a seed exactly that one.
      if (second === 'live') {
        this.setTourVariant('live');
        if (third) this.liveSeedInput.set(third);
      }
      if (autoStart) this.pendingAutoStart = 'introduction';
    } else if ((route === 'experiment' || route === 'tour') && first
      && STUDY_CONDITIONS.some((c) => conditionId(c) === first)) {
      // `#/tour/<id>` of a guided experiment that used to be a tour lands here too.
      // A workshop run opens its own door; its link is an experiment link all the same.
      const workshop = isWorkshopCondition(STUDY_CONDITIONS.find((c) => conditionId(c) === first));
      this.setStudyCondition(first);
      this.setWelcomeDoor(workshop ? 'workshop' : 'experiments');
      if (!workshop) this.experimentKind.set(isGuidedCondition(this.selectedStudyCondition()) ? 'tour' : 'condition');
      if (second) this.pendingExperimentScenarioId = second;
      if (autoStart) this.pendingAutoStart = 'experiments';
    }
  }

  /**
   * Keeps the address bar's hash in sync with the welcome screen's
   * Introduction/Experiments selection, so copying the current URL reproduces
   * it — the counterpart to `applyWelcomeDeepLink()`. Only while the welcome
   * screen is actually showing (no session, and no other hash-routed view
   * such as `#/widgets`): once a session starts, the hash is free for other
   * deep links again.
   */
  private syncWelcomeDeepLink(): void {
    if (this.store.session()) return;
    if (this.showWidgetsGallery || this.showAlgorithmsGallery || this.showScenarioGallery
      || this.showInfrastructureBuilder || this.showLayoutDesigner || this.showContribute) return;

    const door = this.welcomeDoor();
    let next: string | null = null;
    if (door === 'introduction') {
      next = `#/tour/${encodeURIComponent(this.selectedTourId())}`;
      if (this.tourVariant() === 'live') {
        const seed = this.liveSeedInput().trim();
        next += `/live${seed ? `/${encodeURIComponent(seed)}` : ''}`;
      }
    } else if (door === 'experiments' || door === 'workshop') {
      const layoutId = encodeURIComponent(conditionId(this.selectedStudyCondition()));
      const scenarioId = this.selectedExperimentScenarioId();
      next = `#/experiment/${layoutId}${scenarioId ? `/${encodeURIComponent(scenarioId)}` : ''}`;
    }

    if (!next || window.location.hash === next) return;
    // Path and query spelled out rather than passing the bare `#…`: index.html
    // carries `<base href="/">`, so a fragment-only reference resolves against
    // *that*, not the current URL, and would drop the query string. Nothing
    // reads a query parameter today, so this is a guard rather than a fix: the
    // first one anyone adds would otherwise vanish from the address bar
    // seconds after load, with the next reload quietly behaving differently.
    window.history.replaceState(null, '', window.location.pathname + window.location.search + next);

    // Static/Docker Spaces don't sync the embedded app's hash back to the
    // huggingface.co address bar on their own (only forward parent → iframe,
    // and only on initial load) — this is the documented opt-in:
    // https://huggingface.co/docs/hub/spaces-handle-url-parameters
    if (window.parent !== window) {
      try {
        window.parent.postMessage({ hash: next }, 'https://huggingface.co');
      } catch {
        // Not embedded in a Space, or the host blocks it — hash still works locally.
      }
    }
  }

  /** The label of the one Start button, naming what it will start. */
  readonly welcomeStartLabel = computed(() => {
    switch (this.welcomeDoor()) {
      case 'introduction': return this.i18n.t('welcome.start.tour');
      case 'experiments':
      case 'workshop': return this.i18n.t('welcome.start.experiment');
      case 'build': return this.i18n.t('welcome.start.session');
      default: return this.i18n.t('welcome.start.none');
    }
  });

  /**
   * One sentence naming the resolved run before it starts (plan §11, rule 2):
   * the person sees the result of their choices before committing to them.
   */
  readonly welcomeSummary = computed(() => {
    switch (this.welcomeDoor()) {
      case 'introduction': {
        const tour = this.selectedTour();
        return this.i18n.t('welcome.summary.tour', {
          name: this.tourLabel(tour),
          modes: tour.modes.map((m) => this.modeLabel(m)).join(' → '),
          minutes: tour.expectedMinutes,
        });
      }
      case null: return this.i18n.t('welcome.summary.none');
      case 'workshop':
      case 'experiments': {
        const condition = this.selectedStudyCondition();
        if (isGuidedCondition(condition)) {
          const one = condition.legs!.length === 1;
          const key = !hasFinalSurvey(condition)
            ? (one ? 'experimentRun.summaryOneNoSurvey' : 'experimentRun.summaryNoSurvey')
            : hasShiftSummary(condition)
              ? (one ? 'experimentRun.summaryOne' : 'experimentRun.summary')
              : (one ? 'experimentRun.summaryOneNoShiftSummary' : 'experimentRun.summaryNoShiftSummary');
          return this.i18n.t(key, {
            name: this.experimentRun.conditionName(condition),
            n: condition.legs!.length,
            mode: this.modeLabel(condition.mode),
          });
        }
        const count = this.selectedDisturbanceIds().size;
        const disturbances = count === 0
          ? this.i18n.t('welcome.summary.noDisturbances')
          : count === 1
            ? this.i18n.t('welcome.summary.disturbanceOne')
            : this.i18n.t('welcome.summary.disturbanceMany', { count });
        return this.i18n.t('welcome.summary.experiment', {
          condition: condition.label,
          network: this.welcomeNetworkLabel(this.selectedExperimentScenarioId()),
          disturbances,
        });
      }
      default:
        return this.i18n.t('welcome.summary.build', {
          network: this.welcomeNetworkLabel(this.selectedRuntimeInfrastructureId()),
          layout: this.welcomeLayoutLabel(this.selectedRuntimeLayoutId()),
          mode: this.modeLabel(this.store.interactionMode()),
        });
    }
  });

  private welcomeNetworkLabel(id: string): string {
    if (id === AppComponent.GUIDED_DEMO_INFRA_ID) return this.i18n.t('welcome.summary.networkGuided');
    if (id === 'random') {
      return this.i18n.t('welcome.summary.networkRandom', { w: this.newWidth(), h: this.newHeight(), n: this.newAgents() });
    }
    const preset = this.tourContext.presetById(id);
    if (preset) return this.i18n.scenarioName(preset);
    return this.runtimeInfrastructureScenes().find((scene) => scene.id === id)?.name ?? id;
  }

  private welcomeLayoutLabel(id: string): string {
    if (!id || id === this.systemRuntimeLayoutId) return this.i18n.t('welcome.summary.layoutDefault');
    const name = this.runtimeLayoutOptions().find((layout) => layout.id === id)?.name;
    return name ? this.i18n.t('welcome.summary.layoutNamed', { name }) : this.i18n.t('welcome.summary.layoutDefault');
  }

  /** The one Start: dispatches on the selected door. */
  startFromWelcome(): void {
    if (!this.scenarioPresetsSettled()) return;
    switch (this.welcomeDoor()) {
      case 'introduction': this.startTour(); return;
      case 'experiments':
      case 'workshop': this.startExperiment(); return;
      case 'build': this.onWelcomeNewSession(); return;
      default: return; // No door chosen yet: Start is disabled.
    }
  }

  /**
   * Start a prepared condition. Layout and mode are set before the session is
   * created, for the same reason as a tour: `newSession` reads the mode.
   */
  startExperiment(): void {
    const condition = this.selectedStudyCondition();
    if (isGuidedCondition(condition)) {
      this.startGuidedCondition(condition);
      return;
    }
    const scenarioId = this.selectedExperimentScenarioId();
    if (!scenarioId) {
      this.store.error.set('No scenario with a premade plan is available for an experiment.');
      return;
    }
    this.setRuntimeLayout(condition.layoutId);
    // Only switch when needed: switching clears the disturbance ticks, which
    // are part of the condition the person just set up.
    if (this.selectedRuntimeInfrastructureId() !== scenarioId) {
      this.setSelectedRuntimeInfrastructure(scenarioId);
    }
    // A fixed condition brings its own disturbances; the ticks are not a choice.
    if (condition.scenarioId) {
      this.selectedDisturbanceIds.set(new Set(condition.disturbanceIds ?? []));
    }
    const opts = this.resolveWelcomeSessionOpts();
    if (!opts) return;
    this.store.stopDemo();
    this.demoComplete.set(false);
    this.tourContext.clear();
    this.tourContext.experimentActive.set(true);
    this.activeExperiment.set(condition);
    this.store.setInteractionMode(condition.mode);
    this.createSession(opts);
  }

  /**
   * A guided condition (docs/plans/experiment-workflow.md §5): what `startTour()`
   * does, from the condition and its first leg (or, resuming, the leg the run
   * broke off in). `startTour()` itself stays as it is.
   */
  private startGuidedCondition(condition: StudyCondition, resume: ExperimentRunState | null = null): void {
    const legs = condition.legs ?? [];
    // A scenario folder that did not load is left out of the list and logged
    // by the backend (scenario_presets.discover_scenarios): refuse here, before
    // the participant is in, not at the leg that needs it.
    const missing = this.missingLegScenario(legs);
    this.missingExperimentScenario.set(missing);
    if (missing) return;
    const legIndex = resume ? Math.min(Math.max(0, resume.legIndex), legs.length - 1) : 0;
    const leg = legs[legIndex];
    if (!leg) return;
    // Applies the layout's UI restrictions as well (#146).
    this.setRuntimeLayout(condition.layoutId);
    if (this.selectedRuntimeInfrastructureId() !== leg.scenarioId) {
      this.setSelectedRuntimeInfrastructure(leg.scenarioId);
    }
    this.selectedDisturbanceIds.set(new Set(leg.disturbanceIds));
    // Before the options: the leg's disturbances are offered through it.
    this.activeExperiment.set(condition);
    const opts = this.resolveWelcomeSessionOpts();
    if (!opts) {
      this.activeExperiment.set(null);
      return;
    }
    this.store.stopDemo();
    this.demoComplete.set(false);
    const briefing = briefingById(tourBriefingId(condition, this.i18n.lang()));
    if (resume) this.experimentRun.resume(condition, resume);
    else this.experimentRun.start(condition, !!briefing?.opening);
    this.store.setInteractionMode(condition.mode);
    this.tourContext.set(briefing);
    if (resume) this.tourContext.shiftHistory.set(resume.shiftHistory);
    this.tourContext.setLeg(leg);
    // One demo entry per leg: `demoStepIndex` is the leg index.
    this.store.startDemo(legs.map(() => condition.mode), false);
    for (let i = 0; i < legIndex; i++) this.store.advanceDemo();
    this.createSession(this.legSessionOpts(opts, leg, this.pinExperimentPolicy()));
    this.experimentRun.legStarted();
    this.tourOpeningOpen.set(!resume && !!briefing?.opening);
    // Broken off in a questionnaire: back to it, not to the leg's intro card.
    // The fresh session only lies behind it; a questionnaire already
    // submitted moves the run on, as its submit would have.
    if (resume && this.experimentRun.resumesInQuestionnaire(resume)) {
      this.store.dismissDemoIntro();
      this.advanceExperiment();
    }
  }

  /** The next leg on a fresh session of its own scenario; layout and mode stay. */
  private startConditionLeg(): void {
    const leg = this.experimentRun.currentLeg();
    if (!this.activeExperiment() || !leg) return;
    if (this.selectedRuntimeInfrastructureId() !== leg.scenarioId) {
      this.setSelectedRuntimeInfrastructure(leg.scenarioId);
    }
    this.selectedDisturbanceIds.set(new Set(leg.disturbanceIds));
    const opts = this.resolveWelcomeSessionOpts();
    if (!opts) return;
    this.tourContext.setLeg(leg);
    this.createSession(this.legSessionOpts(opts, leg, this.pinExperimentPolicy()));
    this.experimentRun.legStarted();
  }

  /** A condition's policy runs every leg: it is sent with every step, so it
   *  holds whatever the layout's allowlist offers. */
  /** Returns the pinned policy, for the leg's session options. */
  private pinExperimentPolicy(): PolicyName | undefined {
    const policy = this.activeExperiment()?.policy;
    if (policy) this.store.setActivePolicy(policy);
    return policy;
  }

  private legSessionOpts(opts: NewSessionOpts, leg: NonNullable<StudyCondition['legs']>[number], policy?: PolicyName): NewSessionOpts {
    // The pinned policy must be enabled on the session, or the backend refuses its steps.
    const controls = opts.policyControlIds;
    return {
      ...opts,
      ...(policy && controls?.length && !controls.includes(policy) ? { policyControlIds: [policy, ...controls] } : {}),
      // A scenario with a premade plan would switch to it; the pin wins.
      ...(policy ? { pinnedPolicy: policy } : {}),
      // The condition's AI behind the KI column (docs/plans/uc2-rl-proposal-agent.md).
      ...(this.activeExperiment()?.proposalAgent ? { proposalAgent: this.activeExperiment()!.proposalAgent } : {}),
      seed: leg.seed,
      ...(leg.openAtStep != null ? { openAtStep: leg.openAtStep } : {}),
      // Every leg starts at a known tempo, not at whatever an earlier session
      // in this tab left behind (docs/plans/toolbar-under-guide.md D8).
      playSpeedLevel: leg.playSpeedLevel ?? PLAY_SPEED_DEFAULT_LEVEL,
    };
  }

  /**
   * One step on in a guided condition: the finish button, the guide's "Schicht
   * beenden", the debrief's finish and a submitted questionnaire all land here.
   */
  private advanceExperiment(reason: Exclude<LegFinishReason, 'aborted'> = 'clicked'): void {
    const run = this.experimentRun;
    switch (run.phase()) {
      case 'briefing':
        return;
      case 'running':
        run.finishLeg(reason);
        if (run.hasLegSurvey()) {
          run.setPhase('legSurvey');
          this.openExperimentSurvey();
        } else {
          this.nextLegOrReview();
        }
        return;
      case 'legSurvey':
        if (run.questionnaireDone()) this.nextLegOrReview();
        else this.openExperimentSurvey();
        return;
      case 'review':
        // A tutorial ends with its Schichtbilanz (docs/plans/plan-b-round2-experiments.md item 5).
        if (!run.hasFinalSurvey()) {
          this.completeExperiment();
          return;
        }
        run.setPhase('finalSurvey');
        this.openExperimentSurvey();
        return;
      case 'finalSurvey':
        if (run.questionnaireDone()) this.completeExperiment();
        else this.openExperimentSurvey();
        return;
      case 'done':
        return;
    }
  }

  /** No Schichtbilanz between legs; after the last one, the one over all of them,
   *  or, for a condition without it (#174), the final questionnaire. */
  private nextLegOrReview(): void {
    const run = this.experimentRun;
    if (run.isLast()) {
      if (!run.hasShiftSummary() && !run.hasFinalSurvey()) {
        this.completeExperiment();
        return;
      }
      if (!run.hasShiftSummary()) {
        // Left paused, not ended: an ended shift opens the shift screen, live
        // and in the replay (docs/plans/remove-shift-summary.md D3).
        run.setPhase('finalSurvey');
        this.openExperimentSurvey();
        return;
      }
      run.setPhase('review');
      if (!this.store.shiftReviewOpen()) this.store.endShift();
      return;
    }
    this.store.advanceDemo();
    run.setPhase('running');
    this.startConditionLeg();
  }

  private openExperimentSurvey(): void {
    this.experimentRun.questionnaireOpened();
    this.surveyActive.set(true);
    this.blurActiveElement();
  }

  /** The record is saved, and the thank-you page shows, still in the run's
   *  language: the demo (and with it the briefing) ends with "Zurück zum Start". */
  private completeExperiment(): void {
    this.experimentRun.finish('completed');
  }

  /** A questionnaire of a guided condition was submitted. */
  onSurveySubmitted(submitted: SubmittedQuestionnaire): void {
    if (this.experimentRun.active()) this.experimentRun.completeQuestionnaire(submitted);
  }

  /** Only a tour that asks for reasons keeps every open reflection; elsewhere
   *  the prompt asks about the latest decision, as before the reflection
   *  moved into the decision panel (docs/plans/reflection-inline.md §4.1). */
  private readonly _queueReflections = effect(() => {
    const queue = this.tourContext.reasonDialog();
    untracked(() => this.store.queueReflections.set(queue));
  });

  /**
   * Whether the layout has a panel that can show a "why?", expanded or
   * collapsed: a collapsed panel is still on screen (docs/plans/reflection-inline.md
   * D16). The system layout has the mode's own panel; a designed layout or
   * preset has whatever it names, as long as the deployment config does not
   * hide it. The decision log shows one only in a tour that asks for reasons
   * (§4.2, D20).
   */
  readonly reflectionPlaceInLayout = computed(() => {
    const mode = this.store.interactionMode();
    if (!this.useSavedRuntimeLayout()) {
      if (mode === 'recommendation') return this.panelAvailable('recommendations');
      if (mode === 'co-learning') return this.panelAvailable('co-learning-reflection');
      return true;
    }
    const columns: any[] = this.activeRuntimeDesign()?.layout?.columns ?? [];
    const types = new Set(columns.flatMap((c) => (c?.panels ?? []).map((p: any) => String(p?.type ?? p?.panelType ?? ''))));
    const placed = (type: string) => types.has(type) && !this.uiConfig.isHidden(`widget.${type}`);
    if (placed('decision-log') && this.tourContext.reasonDialog() && mode !== 'director') return true;
    return ['recommendations', 'co-learning-reflection', 'reflection-prompt'].some(placed);
  });
  private readonly _reflectionPlace = effect(() => {
    const placed = this.reflectionPlaceInLayout();
    untracked(() => this.store.reflectionPlaceInLayout.set(placed));
  });

  /** A tour with `pauseOnReflection` stands while a reflection is shown, and
   *  plays on once none is, only if this pause stopped it and the shift is not
   *  over — the rule of the removed reflection dialog
   *  (docs/plans/reflection-inline.md §4.7). */
  private readonly reflectionPauses = computed(
    () =>
      this.tourContext.pauseOnReflection() &&
      this.store.interactionMode() !== 'director' &&
      this.store.pendingRationale() !== null,
  );
  private _reflectionShown = false;
  private _resumeAfterReflection = false;
  private readonly _pauseOnReflection = effect(() => {
    const shown = this.reflectionPauses();
    untracked(() => this.syncReflectionPause(shown));
  });

  private syncReflectionPause(shown: boolean): void {
    if (shown && !this._reflectionShown) {
      this._resumeAfterReflection = this.store.playing();
      if (this._resumeAfterReflection) this.store.pause();
    } else if (!shown && this._reflectionShown) {
      if (this._resumeAfterReflection && !this.store.shiftReviewOpen()) {
        this.store.play(this.store.activePolicy() || this.store.defaultPolicy(), this.store.playSpeed());
      }
      this._resumeAfterReflection = false;
    }
    this._reflectionShown = shown;
  }

  /** The guide's "Schicht beenden" finishes a leg like the toolbar's button (§5.2). */
  private readonly _legEndsWithShift = effect(() => {
    const ended = this.store.shiftEnded();
    untracked(() => {
      if (ended && this.experimentRun.active() && this.experimentRun.phase() === 'running' && !this.store.demoIntroPending()) {
        this.advanceExperiment('endShift');
      }
    });
  });

  /** A leg also ends with its episode (all trains arrived or the horizon
   *  reached), so a participant is never left on a finished simulation. Once
   *  per session: the next leg's session starts with the old state still shown.
   *  Waits while a rationale or strategy reflection is shown, and, in a tour
   *  that asks for reasons, refuses like the finish button while any reflection
   *  is open (`refuseFinish`, docs/plans/reflection-inline.md §4.4): the next
   *  leg's session would clear them, and the answers belong to the study data. */
  private episodeEndedSession: string | null = null;
  private readonly _legEndsWithEpisode = effect(() => {
    const done = this.store.episodeDone();
    const asking = !!this.store.pendingRationale() || !!this.store.pendingStrategyReflection();
    // Read here so an answer to the last open reflection runs this again.
    this.store.openReflections();
    this.tourContext.reasonDialog();
    untracked(() => {
      const sid = this.store.session()?.id ?? null;
      if (!done || asking || !sid || sid === this.episodeEndedSession || this.store.replayActive()) return;
      if (this.experimentRun.active() && this.experimentRun.phase() === 'running' && !this.store.demoIntroPending()) {
        if (this.tourContext.refuseFinish()) return;
        this.episodeEndedSession = sid;
        this.advanceExperiment('episodeEnd');
      }
    });
  });

  /** Leaving the guided run any other way (the intro's exit) aborts it, with a record. */
  private readonly _abortWithDemo = effect(() => {
    const demo = this.store.demoActive();
    untracked(() => {
      const run = this.experimentRun;
      if (!demo && run.active() && run.phase() !== 'done') run.abort();
    });
  });

  /** Thank-you page after a guided condition. */
  readonly experimentDone = computed(() => this.experimentRun.active() && this.experimentRun.phase() === 'done');

  /** An interrupted guided run in this browser, offered on the start screen (§5.3). */
  readonly pendingResume = signal<ExperimentRunState | null>(null);
  readonly pendingResumeCondition = computed(() => {
    const state = this.pendingResume();
    return state ? STUDY_CONDITIONS.find((c) => conditionId(c) === state.conditionId && isGuidedCondition(c)) ?? null : null;
  });

  /** A leg's scenario the backend does not offer, or null. Not checked while the
   *  list is empty (not loaded, or its request failed): then a missing
   *  scenario fails at its leg's POST /session. */
  readonly missingExperimentScenario = signal<string | null>(null);

  private missingLegScenario(legs: readonly ExperimentLeg[]): string | null {
    const presets = this.scenarioPresets();
    if (!presets.length) return null;
    return legs.find((leg) => !this.tourContext.presetById(leg.scenarioId))?.scenarioId ?? null;
  }

  resumeExperiment(): void {
    const state = this.pendingResume();
    const condition = this.pendingResumeCondition();
    this.pendingResume.set(null);
    if (state && condition) this.startGuidedCondition(condition, state);
  }

  discardResume(): void {
    this.pendingResume.set(null);
    this.experimentRun.clearPersisted();
  }

  /** End the experiment run and go to its questionnaire. */
  finishExperiment(): void {
    this.store.endShift();
    this.openSurvey();
  }

  /** What the questionnaire saves alongside the answers. */
  readonly surveyContext = computed(() => {
    const exp = this.activeExperiment();
    return {
      conditionId: exp ? conditionId(exp) : null,
      conditionLabel: exp?.label ?? null,
      liveSeed: this.store.session()?.live_seed ?? null,
      tourId: !exp && this.store.demoActive() ? this.selectedTour().id : null,
      scenarioId: this.selectedRuntimeInfrastructureId() || null,
      disturbanceIds: [...this.selectedDisturbanceIds()],
    };
  });

  /** An experiment answers a fixed instrument set, so can a tour; elsewhere Settings decides. */
  readonly experimentSurveyParts = computed(
    () =>
      this.experimentRun.surveyParts() ??
      this.activeExperiment()?.surveyParts ??
      (this.store.demoActive() ? this.selectedTour().surveyParts : undefined) ??
      null,
  );

  private leaveExperiment(): void {
    this.activeExperiment.set(null);
    this.tourContext.experimentActive.set(false);
    this.tourContext.setLeg(null);
    this.experimentRun.reset();
  }

  /** Finish the current tour leg. With the survey on, opening it advances on
   *  close; a tour that runs without one (the Director-only tour) has to
   *  advance here instead, or "Finish mode" would do nothing. */
  finishDemoMode() {
    // Every decision needs its reflection first, in a tour that asks for reasons.
    if (this.tourContext.refuseFinish()) return;
    const dialog = this.finishConfirmDialog()?.nativeElement;
    if (dialog && this.finishConfirmAsked()) {
      // Asking costs no simulated time (docs/plans/confirm-finish-scenario.md §4.3).
      this._resumeAfterFinishConfirm = this.store.playing();
      if (this._resumeAfterFinishConfirm) this.store.pause();
      this._finishConfirmSession = this.store.session()?.id ?? null;
      this.finishConfirmOpen.set(true);
      dialog.open();
      return;
    }
    this.finishDemoModeConfirmed();
  }

  /** The finish dialog (#180): asked before a hand-made finish ends a scenario. */
  private readonly finishConfirmDialog = viewChild<ElementRef<HTMLElement & { open(): void; close(): void }>>('finishConfirm');
  private _resumeAfterFinishConfirm = false;
  private _finishConfirmJustClosed = false;
  /** The session the dialog was opened on. */
  private _finishConfirmSession: string | null = null;
  /** The dialog never outlives its leg: the pause is a round trip, so a step
   *  under way can still end the episode and move the run on. It closes then
   *  without an answer, so a late "Ja" can't finish the next leg (§4.3). */
  private readonly _finishConfirmFollowsLeg = effect(() => {
    if (!this.finishConfirmOpen()) return;
    const run = this.experimentRun;
    const legOver = (run.active() && run.phase() !== 'running')
      || this.shiftScreenOpen()
      || (this.store.session()?.id ?? null) !== this._finishConfirmSession;
    untracked(() => {
      if (!legOver) return;
      this._resumeAfterFinishConfirm = false;
      this.finishConfirmOpen.set(false);
      this.finishConfirmDialog()?.nativeElement.close();
    });
  });
  /** Logged as the overlay view `finish_confirm`, so the replay can draw it;
   *  in the store, so the impact panel's countdown waits behind it. */
  readonly finishConfirmOpen = this.store.finishConfirmOpen;
  /** A run's leg in phase `running`, or a tour's mode, unless the condition or
   *  tour turns the dialog off. "Weiter zum Fragebogen" ends nothing and doesn't ask,
   *  nor does the Schichtabschluss screen (a tour's debrief): its shift is over. */
  private finishConfirmAsked(): boolean {
    if (this.shiftScreenOpen()) return false;
    const run = this.experimentRun;
    if (run.active()) return run.phase() === 'running' && run.hasFinishConfirm();
    return hasFinishConfirm(this.selectedTour());
  }

  /** "Ja" (result `confirm`) finishes; Zurück, Escape and the backdrop close without a result. */
  onFinishConfirmClose(event: Event): void {
    // Already closed with its leg (`_finishConfirmFollowsLeg`): no answer.
    if (!this.finishConfirmOpen()) return;
    this.finishConfirmOpen.set(false);
    // Until the keydown that closed it has reached every listener (`onEscapeDeselectAgent`).
    this._finishConfirmJustClosed = true;
    setTimeout(() => (this._finishConfirmJustClosed = false));
    const confirmed = (event as Event & { result?: unknown }).result === 'confirm';
    const resume = this._resumeAfterFinishConfirm;
    this._resumeAfterFinishConfirm = false;
    if (this.experimentRun.active()) {
      if (confirmed) this.experimentRun.finishConfirmYes();
      else this.experimentRun.finishConfirmBack();
    }
    // A run's leg stops anyway; a tour goes on as it did before the dialog.
    if (resume && !(confirmed && this.experimentRun.active())) {
      this.store.play(this.store.activePolicy() || this.store.defaultPolicy(), this.store.playSpeed());
    }
    if (confirmed) this.finishDemoModeConfirmed();
  }

  private finishDemoModeConfirmed(): void {
    if (this.experimentRun.active()) {
      this.advanceExperiment();
      return;
    }
    if (this.store.demoSurveyEnabled()) {
      this.openSurvey();
      return;
    }
    if (!this.store.advanceDemo()) {
      this.demoComplete.set(true);
      return;
    }
    this.startTourLeg();
  }

  /**
   * A tour with per-leg disturbances (two shifts) starts the next leg on a
   * fresh session of the same scenario with that leg's incident; the mode
   * intro of the leg shows first, as for any leg. Other tours keep running on
   * the session they have.
   */
  private startTourLeg(): void {
    const tour = this.selectedTour();
    const index = this.store.demoStepIndex();
    const leg = tour.legDisturbanceIds?.[index];
    // A tour that pins a policy also starts each leg fresh: the MARL lab tour
    // runs the same scenario under the base policy, then under the model the
    // person just trained (`TRAINED_POLICY`).
    const policy = tourLegPolicy(tour, index, this.tourContext.trainedPolicyId());
    if (!leg && !policy) return;
    if (leg) this.selectedDisturbanceIds.set(new Set(leg));
    const opts = this.resolveWelcomeSessionOpts();
    if (!opts) return;
    if (this.tourRun) this.tourRun = { ...this.tourRun, legIndex: this.store.demoStepIndex() };
    this.createSession({
      ...opts,
      ...(tour.playSpeedLevel != null ? { playSpeedLevel: tour.playSpeedLevel } : {}),
      ...(tour.maxEpisodeSteps != null ? { maxSteps: tour.maxEpisodeSteps } : {}),
      ...(policy ? { policy } : {}),
    }, true);
  }

  exitDemo() {
    this.store.stopDemo();
    this.demoComplete.set(false);
  }

  /** Menu action: end the session and return to the welcome screen (no reload). */
  exitToStart() {
    // A guided run saves what there is, the current leg marked aborted (§5.1).
    this.experimentRun.abort();
    this.leaveExperiment();
    this.store.stopDemo();
    this.demoComplete.set(false);
    this.settingsMode.set(false);
    this.scenarioPolicyMode.set(false);
    this.surveyActive.set(false);
    this.store.endSession();
  }

  /** Available survey building blocks + the draft selection edited in Settings. */
  readonly surveyParts = SURVEY_PARTS;
  draftSurveyParts = signal<string[]>([...DEFAULT_SURVEY_PARTS]);
  draftDemoMalfunctionTypes = signal(false);
  draftReflectionLimit = signal(2);
  draftDecisionCountdown = signal(10);
  draftRecommendationDuration = signal(0);
  draftAutoPauseOnConflict = signal(true);
  readonly draftDispatcherCommands = signal(false);
  /** Trains glide between steps (docs/plans/smooth-playback.md); remembered per browser. */
  draftSmoothMotion = signal(true);
  private readonly smoothMotion = inject(SmoothMotionService);
  /** Times in steps or minutes (docs/plans/plan-b-round2-colearning.md, item 2); remembered per browser. */
  draftTimeUnit = signal<TimeUnit>('steps');
  private readonly timeUnit = inject(TimeUnitService);

  isDraftSurveyPartEnabled(id: string): boolean {
    return this.draftSurveyParts().includes(id);
  }

  toggleDraftSurveyPart(id: string, enabled: boolean) {
    const cur = this.draftSurveyParts();
    const next = enabled
      ? Array.from(new Set([...cur, id]))
      : cur.filter((x) => x !== id);
    this.draftSurveyParts.set(next);
  }

  openHelp() {
    this.helpActive.set(true);
    this.blurActiveElement();
  }

  closeHelp() {
    this.helpActive.set(false);
    this.blurActiveElement();
  }

  openSurvey() {
    if (this.store.syntheticDispatcher()) return;
    // Answering is gated to the end of a run. In the guided demo, "Finish mode
    // & survey" is itself the deliberate end of that mode, so it is allowed even
    // before episodeDone; a regular session must have finished its episode — or
    // the operator must have ended the shift, which is the same statement.
    if (!this.store.shiftReviewOpen() && !this.store.demoActive() && !this.activeExperiment()) return;
    this.surveyActive.set(true);
    this.blurActiveElement();
  }

  closeSurvey() {
    this.surveyActive.set(false);
    // A guided condition goes on only once the questionnaire was submitted;
    // closed without it, the finish button opens it again.
    if (this.experimentRun.active()) {
      if (this.experimentRun.questionnaireDone()) this.advanceExperiment();
      return;
    }
    // In the guided demo, submitting a mode's survey advances to the next mode
    // (replaying the SAME environment) or finishes the demo.
    if (this.store.demoActive()) {
      const more = this.store.advanceDemo();
      if (more) {
        this.store.reset(); // same env, fresh start for the next mode
      } else {
        this.demoComplete.set(true);
      }
    }
  }
  draftWidth = signal(50);
  draftHeight = signal(20);
  draftAgents = signal(3);
  draftMaxSteps = signal(1000);
  draftSeed = signal(42);
  draftLatestDepartureMax = signal(20);
  draftSpeedProfile = signal('uniform_1_0');
  draftMaxNumCities = signal(4);
  draftMaxRailsBetweenCities = signal(2);
  draftMaxRailPairsInCity = signal(2);
  draftLineLength = signal(4);
  draftMalfunctionsEnabled = signal(false);
  draftMalfunctionRate = signal(0.001);
  draftMalfunctionMinDuration = signal(5);
  draftMalfunctionMaxDuration = signal(20);
  draftScenarioPolicyIds = signal<string[]>([]);
  draftControlPolicyIds = signal<string[]>([]);

  welcomeScenarioPolicyIds = signal<string[]>([]);
  welcomeControlPolicyIds = signal<string[]>([]);
  pendingScenarioPolicyIds = signal<string[] | null>(null);
  pendingScenarioPreviousSessionId = signal<string | null>(null);

  private readonly sessionSettingsStorageKey = 'flatland_ui_session_settings_v1';

  private normalizedMalfunctionMinDuration(): number {
    return Math.max(1, Math.floor(this.newMalfunctionMinDuration() || 1));
  }

  private normalizedMalfunctionMaxDuration(): number {
    return Math.max(
      this.normalizedMalfunctionMinDuration(),
      Math.floor(this.newMalfunctionMaxDuration() || this.normalizedMalfunctionMinDuration()),
    );
  }

  private effectiveMalfunctionRate(): number {
    if (!this.newMalfunctionsEnabled()) return 0;
    const rate = Number(this.newMalfunctionRate() || 0);
    return Math.max(0, Math.min(1, rate));
  }

  private persistSessionSettings(): void {
    try {
      localStorage.setItem(this.sessionSettingsStorageKey, JSON.stringify({
        width: this.newWidth(),
        height: this.newHeight(),
        agents: this.newAgents(),
        maxSteps: this.newMaxSteps(),
        seed: this.newSeed(),
        latestDepartureMax: this.newLatestDepartureMax(),
        speedProfile: this.newSpeedProfile(),
        maxNumCities: this.newMaxNumCities(),
        maxRailsBetweenCities: this.newMaxRailsBetweenCities(),
        maxRailPairsInCity: this.newMaxRailPairsInCity(),
        lineLength: this.newLineLength(),
        malfunctionsEnabled: this.newMalfunctionsEnabled(),
        malfunctionRate: this.newMalfunctionRate(),
        malfunctionMinDuration: this.newMalfunctionMinDuration(),
        malfunctionMaxDuration: this.newMalfunctionMaxDuration(),
        surveyParts: this.store.enabledSurveyParts(),
        demoMalfunctionTypes: this.store.demoMalfunctionTypes(),
        reflectionLimit: this.store.reflectionQuestionLimit(),
        decisionCountdown: this.store.decisionCountdownSeconds(),
        recommendationDuration: this.store.recommendationDurationSeconds(),
        autoPauseOnConflict: this.store.autoPauseOnConflict(),
      }));
    } catch {
      // localStorage can be unavailable in tests / private mode.
    }
  }

  private loadPersistedSessionSettings(): void {
    try {
      const raw = localStorage.getItem(this.sessionSettingsStorageKey);
      if (!raw) return;
      const cfg = JSON.parse(raw);

      if (cfg.width != null) this.newWidth.set(Number(cfg.width));
      if (cfg.height != null) this.newHeight.set(Number(cfg.height));
      if (cfg.agents != null) this.newAgents.set(Number(cfg.agents));
      if (cfg.maxSteps != null) this.newMaxSteps.set(Number(cfg.maxSteps));
      if (cfg.seed != null) this.newSeed.set(Number(cfg.seed));
      if (cfg.latestDepartureMax != null) this.newLatestDepartureMax.set(Number(cfg.latestDepartureMax));
      if (cfg.speedProfile != null) this.newSpeedProfile.set(String(cfg.speedProfile));
      if (cfg.maxNumCities != null) this.newMaxNumCities.set(Number(cfg.maxNumCities));
      if (cfg.maxRailsBetweenCities != null) this.newMaxRailsBetweenCities.set(Number(cfg.maxRailsBetweenCities));
      if (cfg.maxRailPairsInCity != null) this.newMaxRailPairsInCity.set(Number(cfg.maxRailPairsInCity));
      if (cfg.lineLength != null) this.newLineLength.set(Number(cfg.lineLength));

      if (cfg.malfunctionsEnabled != null) this.newMalfunctionsEnabled.set(Boolean(cfg.malfunctionsEnabled));
      if (cfg.malfunctionRate != null) this.newMalfunctionRate.set(Number(cfg.malfunctionRate));
      if (cfg.malfunctionMinDuration != null) this.newMalfunctionMinDuration.set(Number(cfg.malfunctionMinDuration));
      if (cfg.malfunctionMaxDuration != null) this.newMalfunctionMaxDuration.set(Number(cfg.malfunctionMaxDuration));
      if (Array.isArray(cfg.surveyParts)) this.store.setEnabledSurveyParts(cfg.surveyParts.map(String));
      if (cfg.demoMalfunctionTypes != null) this.store.setDemoMalfunctionTypes(Boolean(cfg.demoMalfunctionTypes));
      if (cfg.reflectionLimit != null) this.store.setReflectionQuestionLimit(Number(cfg.reflectionLimit));
      if (cfg.decisionCountdown != null) this.store.setDecisionCountdownSeconds(Number(cfg.decisionCountdown));
      if (cfg.recommendationDuration != null) this.store.setRecommendationDurationSeconds(Number(cfg.recommendationDuration));
      if (cfg.autoPauseOnConflict != null) this.store.setAutoPauseOnConflict(Boolean(cfg.autoPauseOnConflict));
    } catch {
      // Ignore malformed persisted settings.
    }
  }

  constructor() {
    this.loadPersistedSessionSettings();
    // Read any #/tour/… or #/experiment/… deep link before the sync effect
    // below runs its first pass — otherwise that effect's initial write would
    // overwrite the incoming hash with the (still default) welcome-door state.
    this.applyWelcomeDeepLink();
    effect(() => this.syncWelcomeDeepLink());
    this.attachViewTracker();
    // The study log's state stream, click and pointer listeners run from the start
    // (replay §5.4.1, clicks §5.2, pointer §5.2.1).
    inject(StateLogService);
    inject(ClickLogService);
    inject(PointerLogService);
    // The selected train decides what the inspector and comparison panels show; a replay needs it.
    inject(UiStateRegistry).register('selection', this.store.selectedHandle);
    // The tour's language holds on its closing page too (see TourContextService.closingOpen).
    effect(() => this.tourContext.closingOpen.set(this.demoComplete() && !!this.activeBriefing()?.closing));
    // A replay shows the recorded layout with the UI restrictions it was recorded
    // with, not the layout's block of today (docs/plans/hide-scenario-bar.md §4.5);
    // leaving it restores the layout chosen before, and that layout's restrictions.
    let layoutBeforeReplay: string | null = null;
    effect(() => {
      const layoutId = this.replay.layoutId();
      const active = this.replay.active();
      const recorded = this.replay.uiRestrictions();
      untracked(() => {
        if (active) {
          layoutBeforeReplay ??= this.selectedRuntimeLayoutId();
          this.setRuntimeLayout(layoutId ?? this.systemRuntimeLayoutId);
          // The unit the leg was recorded with, else its layout's, else steps: never
          // the viewer's own setting (review finding F-2 on #234). Records from
          // before the unit was recorded had steps unless the layout fixed minutes.
          const layoutUi = LAYOUT_PRESETS.find((preset) => preset.id === this.selectedRuntimeLayoutId())?.ui ?? {};
          const timeUnit = recordedTimeUnit(recorded) ?? layoutUi.timeUnit ?? 'steps';
          this.uiConfig.apply(recorded
            ? {
                hidden: recorded.hidden,
                collapsedByDefault: recorded.collapsedByDefault,
                policyAllowlist: recorded.policyAllowlist ?? undefined,
                timeUnit,
              }
            : { ...layoutUi, timeUnit });
        } else if (!active && layoutBeforeReplay !== null) {
          this.setRuntimeLayout(layoutBeforeReplay);
          layoutBeforeReplay = null;
        }
      });
    });
    effect(() => {
      const layoutId = this.selectedRuntimeLayoutId();
      untracked(() => this.interactionLog.noteLayout(layoutId));
    });
    effect(() => {
      const available = this.store.availablePolicies();
      if (available.length > 0 && this.welcomeScenarioPolicyIds().length === 0) {
        this.welcomeScenarioPolicyIds.set(available.filter((p) => p.supports_scenarios).map((p) => p.id));
      }
      if (available.length > 0 && this.welcomeControlPolicyIds().length === 0) {
        this.welcomeControlPolicyIds.set(available.filter((p) => p.show_in_ui).map((p) => p.id));
      }
    });

    effect(() => {
      const sid = this.store.session()?.id;
      const pending = this.pendingScenarioPolicyIds();
      const previousSid = this.pendingScenarioPreviousSessionId();
      if (!sid || !pending) return;

      // When resetting/recreating from an existing session, do not apply
      // pending settings to the old session. Wait until SessionStore exposes
      // the newly-created session id.
      if (previousSid !== null && sid === previousSid) return;

      this.pendingScenarioPolicyIds.set(null);
      this.pendingScenarioPreviousSessionId.set(null);
      this.api.setScenarioPolicies(sid, pending).subscribe({
        next: () => this.store.refreshForecasts(),
        error: (e) => this.store.error.set(this.i18n.t('status.failed.setScenarioPolicies', { reason: e.message })),
      });
    });
  }

  refreshRuntimeInfrastructures(): void {
    const scenes = this.infrastructureStorage.listScenes();
    this.runtimeInfrastructureScenes.set(scenes);
    const id = this.selectedRuntimeInfrastructureId();
    const isSpecial = id === 'random' || id === AppComponent.GUIDED_DEMO_INFRA_ID;
    const isPreset = this.scenarioPresets().some((preset) => preset.id === id);
    if (!isSpecial && !isPreset && !scenes.some((scene) => scene.id === id)) {
      this.selectedRuntimeInfrastructureId.set(AppComponent.GUIDED_DEMO_INFRA_ID);
    }
  }

  setSelectedRuntimeInfrastructure(id: string): void {
    if (this.dispatcherDemo()?.scenario_preset_id !== id) this.dispatcherDemo.set(null);
    this.selectedRuntimeInfrastructureId.set(id || 'random');
    // Disturbance ids belong to one scenario, so carrying a tick across a
    // change of Infrastructure would silently request a condition that the
    // new scenario does not have.
    this.selectedDisturbanceIds.set(new Set());
  }

  isDisturbanceSelected(id: string): boolean {
    return this.selectedDisturbanceIds().has(id);
  }

  toggleDisturbance(id: string): void {
    const next = new Set(this.selectedDisturbanceIds());
    if (!next.delete(id)) next.add(id);
    this.selectedDisturbanceIds.set(next);
  }

  onWelcomeNewSession(): void {
    this.leaveExperiment();
    const opts = this.resolveWelcomeSessionOpts();
    if (!opts) return;
    this.createSession(opts);
  }

  onInfrastructureBuilderSession(infrastructureScene: InfrastructureScene): void {
    // Leaves the builder's path behind but keeps the query. Nothing reads a
    // query parameter today; spelled out so the first one anyone adds is not
    // dropped here (see the `<base href>` note in `syncWelcomeDeepLink`).
    window.history.pushState({}, '', '/' + window.location.search);
    this.selectedRuntimeInfrastructureId.set(infrastructureScene.id);
    this.refreshRuntimeInfrastructures();
    this.onNewSession(infrastructureScene);
  }

  onNewSession(infrastructureScene?: InfrastructureScene) {
    this.createSession(this.sceneSessionOpts(infrastructureScene));
  }

  /** Resolve the session-creation opts from the selected Infrastructure choice.
   *  Shared by "New Session" and "Guided Demo" so both honour the same env:
   *  the tuned Guided Demo Environment, pure random, or a saved scene. Returns
   *  null (and surfaces an error) if a saved scene id can no longer be found. */
  private resolveWelcomeSessionOpts(): NewSessionOpts | null {
    const infrastructureId = this.selectedRuntimeInfrastructureId();

    if (infrastructureId === AppComponent.GUIDED_DEMO_INFRA_ID) {
      return this.guidedDemoEnvOpts();
    }

    if (this.scenarioPresets().some((preset) => preset.id === infrastructureId)) {
      return this.presetSessionOpts(infrastructureId);
    }

    const infrastructureScene = infrastructureId === 'random'
      ? undefined
      : this.infrastructureStorage.loadScene(infrastructureId) ?? undefined;
    if (infrastructureId !== 'random' && !infrastructureScene) {
      this.store.error.set('Selected infrastructure scene was not found. Save it in Infrastructure Builder, then select it again.');
      this.refreshRuntimeInfrastructures();
      return null;
    }
    return this.sceneSessionOpts(infrastructureScene);
  }

  /** Session-creation opts for a random env (no scene) or a saved scene, from
   *  the welcome page / Settings fields. */
  private sceneSessionOpts(infrastructureScene?: InfrastructureScene): NewSessionOpts {
    return {
      width: infrastructureScene ? undefined : this.newWidth(),
      height: infrastructureScene ? undefined : this.newHeight(),
      agents: infrastructureScene ? undefined : this.newAgents(),
      maxSteps: this.newMaxSteps(),
      seed: this.newSeed(),
      maxNumCities: this.newMaxNumCities(),
      maxRailsBetweenCities: this.newMaxRailsBetweenCities(),
      maxRailPairsInCity: this.newMaxRailPairsInCity(),
      latestDepartureMax: this.newLatestDepartureMax(),
      speedProfile: this.newSpeedProfile(),
      lineLength: this.newLineLength(),
      malfunctionRate: this.effectiveMalfunctionRate(),
      malfunctionMinDuration: this.normalizedMalfunctionMinDuration(),
      malfunctionMaxDuration: this.normalizedMalfunctionMaxDuration(),
      scenarioPolicyIds: this.welcomeScenarioPolicyIds(),
      policyControlIds: this.welcomeControlPolicyIds(),
      infrastructureScene,
    };
  }


  /** Session-creation opts for a prebuilt scenario preset (e.g. an ECML 2026
   *  scene). Grid, traffic, goals and disruptions come from the file, so none of
   *  the generator fields are sent — only the preset id, the ticked
   *  disturbances, and the chosen AI policies (which are orthogonal to the
   *  map). A plan, if the scenario ships one, needs nothing here: it travels
   *  with the scenario and the backend puts the session on it. */
  private presetSessionOpts(scenarioPresetId: string): NewSessionOpts {
    // A tour or a fixed experiment condition may pin a disturbance the picker
    // does not list (backend `tour_disturbances`); only starting one of them
    // puts those ids in the selection.
    const offered = new Set([
      ...this.selectedPresetDisturbances().map((d) => d.id),
      ...(this.selectedTour().disturbanceIds ?? []),
      ...(this.selectedTour().legDisturbanceIds ?? []).flat(),
      ...(this.welcomeDoor() === 'experiments' ? this.selectedStudyCondition().disturbanceIds ?? [] : []),
      ...(this.activeExperiment()?.legs ?? []).flatMap((leg) => leg.disturbanceIds),
    ]);
    const live = this.pendingLiveRun;
    // An experiment scenario's own pace is the slider's «normal» (§3.8 of
    // docs/plans/experiment-scenario-import.md); restarts keep it with the opts.
    const secondsPerStep = this.tourContext.presetById(scenarioPresetId)?.seconds_per_step;
    return {
      scenarioPresetId,
      ...(secondsPerStep != null ? { secondsPerStep } : {}),
      disturbanceIds: [...this.selectedDisturbanceIds()].filter((id) => offered.has(id)),
      scenarioPolicyIds: this.welcomeScenarioPolicyIds(),
      policyControlIds: this.welcomeControlPolicyIds(),
      ...(live
        ? { seed: live.seed, malfunctionRate: live.rate, malfunctionMinDuration: live.min, malfunctionMaxDuration: live.max }
        : {}),
    };
  }

  /** How the running session was created — what "Restart run" recreates. */
  private lastSessionStart: LastSessionStart | null = null;

  /** The tour run in progress (step 4 of docs/plans/experiment-logging-frontend-and-replay.md). */
  private tourRun: { tourId: string; runId: string; startedAt: number; legIndex: number; studyLogging: boolean | null } | null = null;

  /**
   * Persist settings, clear pending scenario state, and create the session.
   * `inTour`: the session belongs to the tour run in progress (a tour leg or a
   * restart during a tour); any other session ends that run.
   */
  private createSession(opts: NewSessionOpts, inTour = false): void {
    if (!inTour && this.welcomeDoor() === 'build' && !this.activeExperiment() && !opts.dispatcher && this.dispatcherDraft()) {
      opts = { ...opts, dispatcher: this.dispatcherDraft()!, operatorType: opts.operatorType ?? this.dispatcherOperatorType() };
      const demo = this.dispatcherDemo();
      if (demo && opts.scenarioPresetId === demo.scenario_preset_id) opts.disturbanceIds = [...demo.disturbance_ids];
    }
    if (!inTour) this.tourRun = null;
    const tour = this.tourRun;
    this.lastSessionStart = {
      opts,
      randomEnv: !opts.scenarioPresetId && !opts.infrastructureScene
        && this.selectedRuntimeInfrastructureId() !== AppComponent.GUIDED_DEMO_INFRA_ID,
    };
    this.persistSessionSettings();
    this.pendingScenarioPreviousSessionId.set(null);
    this.pendingScenarioPolicyIds.set(null);
    // Read when the new session arrives.
    const experiment = this.activeExperiment();
    const run = this.experimentRun;
    this.interactionLog.setRunContext({
      conditionId: experiment ? conditionId(experiment) : null,
      conditionLabel: experiment?.label ?? null,
      ...(run.active()
        ? run.runContext()
        : { experimentRunId: tour?.runId ?? null, legId: null, legIndex: tour?.legIndex ?? null, shiftSummary: null, finishConfirm: null }),
      layoutId: this.selectedRuntimeLayoutId(),
      tourId: tour?.tourId ?? null,
      scenarioId: this.selectedRuntimeInfrastructureId() || null,
      studyLogging: experiment?.studyLogging ?? tour?.studyLogging ?? null,
    });
    // The run the session belongs to names its study folder on the server.
    const runRef = run.active() && experiment && run.experimentRunId()
      ? { kind: 'condition' as const, id: conditionId(experiment), runId: run.experimentRunId()!, runStartedAt: run.runStartedAt() }
      : tour
        ? { kind: 'tour' as const, id: tour.tourId, runId: tour.runId, runStartedAt: tour.startedAt }
        : opts.run;
    this.store.newSession(runRef ? { ...opts, run: runRef } : opts);
  }


  private blurActiveElement() {
    setTimeout(() => {
      const el = document.activeElement as HTMLElement | null;
      el?.blur?.();
    });
  }

  openSettings() {
    this.draftWidth.set(this.newWidth());
    this.draftHeight.set(this.newHeight());
    this.draftAgents.set(this.newAgents());
    this.draftMaxSteps.set(this.newMaxSteps());
    this.draftSeed.set(this.newSeed());
    this.draftLatestDepartureMax.set(this.newLatestDepartureMax());
    this.draftSpeedProfile.set(this.newSpeedProfile());
    this.draftMaxNumCities.set(this.newMaxNumCities());
    this.draftMaxRailsBetweenCities.set(this.newMaxRailsBetweenCities());
    this.draftMaxRailPairsInCity.set(this.newMaxRailPairsInCity());
    this.draftLineLength.set(this.newLineLength());
    this.draftMalfunctionsEnabled.set(this.newMalfunctionsEnabled());
    this.draftMalfunctionRate.set(this.newMalfunctionRate());
    this.draftMalfunctionMinDuration.set(this.newMalfunctionMinDuration());
    this.draftMalfunctionMaxDuration.set(this.newMalfunctionMaxDuration());
    this.draftScenarioPolicyIds.set([...this.welcomeScenarioPolicyIds()]);
    this.draftSurveyParts.set([...this.store.enabledSurveyParts()]);
    this.draftDemoMalfunctionTypes.set(this.store.demoMalfunctionTypes());
    this.draftReflectionLimit.set(this.store.reflectionQuestionLimit());
    this.draftDecisionCountdown.set(this.store.decisionCountdownSeconds());
    this.draftRecommendationDuration.set(this.store.recommendationDurationSeconds());
    this.draftAutoPauseOnConflict.set(this.store.autoPauseOnConflict());
    this.draftSmoothMotion.set(this.smoothMotion.enabled());
    this.draftDispatcherCommands.set(this.dispatcherCommands.enabled());
    this.draftTimeUnit.set(this.timeUnit.preference());
    this.draftVisualEncodingPreset.set(this.store.visualEncodingPreset());
    this.scenarioPolicyMode.set(false);
    this.settingsTab.set('basic');
    this.settingsMode.set(true);
    this.blurActiveElement();
  }

  cancelSettings() {
    this.settingsMode.set(false);
    this.blurActiveElement();
  }

  applySettings() {
    this.newWidth.set(this.draftWidth());
    this.newHeight.set(this.draftHeight());
    this.newAgents.set(this.draftAgents());
    this.newMaxSteps.set(this.draftMaxSteps());
    this.newSeed.set(this.draftSeed());
    this.newLatestDepartureMax.set(this.draftLatestDepartureMax());
    this.newSpeedProfile.set(this.draftSpeedProfile());
    this.newMaxNumCities.set(this.draftMaxNumCities());
    this.newMaxRailsBetweenCities.set(this.draftMaxRailsBetweenCities());
    this.newMaxRailPairsInCity.set(this.draftMaxRailPairsInCity());
    this.newLineLength.set(this.draftLineLength());
    this.newMalfunctionsEnabled.set(this.draftMalfunctionsEnabled());
    this.newMalfunctionRate.set(this.draftMalfunctionRate());
    this.newMalfunctionMinDuration.set(Math.max(1, Math.floor(this.draftMalfunctionMinDuration() || 1)));
    this.newMalfunctionMaxDuration.set(Math.max(this.newMalfunctionMinDuration(), Math.floor(this.draftMalfunctionMaxDuration() || this.newMalfunctionMinDuration())));
    this.store.setEnabledSurveyParts(this.draftSurveyParts());
    this.store.setDemoMalfunctionTypes(this.draftDemoMalfunctionTypes());
    this.store.setReflectionQuestionLimit(this.draftReflectionLimit());
    this.store.setDecisionCountdownSeconds(this.draftDecisionCountdown());
    this.store.setRecommendationDurationSeconds(this.draftRecommendationDuration());
    this.store.setAutoPauseOnConflict(this.draftAutoPauseOnConflict());
    this.smoothMotion.set(this.draftSmoothMotion());
    this.dispatcherCommands.setEnabled(this.draftDispatcherCommands());
    this.timeUnit.setPreference(this.draftTimeUnit());
    this.store.setVisualEncodingPreset(this.draftVisualEncodingPreset());
    this.persistSessionSettings();
    this.settingsMode.set(false);
    this.blurActiveElement();
  }


  openScenarioPolicySettings() {
    this.draftScenarioPolicyIds.set([...this.welcomeScenarioPolicyIds()]);
    this.draftControlPolicyIds.set([...this.welcomeControlPolicyIds()]);
    this.settingsMode.set(false);
    this.scenarioPolicyMode.set(true);
    this.blurActiveElement();
  }

  cancelScenarioPolicySettings() {
    this.scenarioPolicyMode.set(false);
    this.blurActiveElement();
  }

  applyScenarioPolicySettings() {
    const enabledScenarios = [...this.draftScenarioPolicyIds()];
    const enabledControls = [...this.draftControlPolicyIds()];

    this.welcomeScenarioPolicyIds.set(enabledScenarios);
    this.welcomeControlPolicyIds.set(enabledControls);

    this.store.setEnabledScenarioPolicyIds(enabledScenarios);
    this.store.setEnabledControlPolicyIds(enabledControls);
    this.store.previewScenarioId.set(null);
    this.scenarioPolicyMode.set(false);
    this.blurActiveElement();

    const sid = this.store.session()?.id;
    if (!sid) return;

    const active = this.store.activePolicy();
    const fallbackPolicy =
      this.store.availablePolicies().find((p) => p.is_default && enabledControls.includes(p.id))?.id ??
      this.store.availablePolicies().find((p) => enabledControls.includes(p.id))?.id ??
      enabledControls[0];

    const activeWasRemoved = !enabledControls.includes(active);
    const nextPolicy = activeWasRemoved ? fallbackPolicy : active;

    if (activeWasRemoved && nextPolicy) {
      this.store.setActivePolicy(nextPolicy as any);
    }

    this.api.setScenarioPolicies(sid, enabledScenarios, enabledControls).subscribe({
      next: () => {
        if (activeWasRemoved && nextPolicy) {
          this.api.setPolicy(sid, nextPolicy as any).subscribe({
            next: () => {
              this.store.setActivePolicy(nextPolicy as any);
              this.store.refreshForecasts();
            },
            error: (e) => this.store.error.set(this.i18n.t('status.failed.setPolicy', { reason: e.message })),
          });
        } else {
          this.store.refreshForecasts();
        }
      },
      error: (e) => this.store.error.set(this.i18n.t('status.failed.setScenarioPolicies', { reason: e.message })),
    });
  }

  resetWithSettings() {
    if (this.settingsMode()) this.applySettings();
    if (this.scenarioPolicyMode()) this.applyScenarioPolicySettings();
    // The same world again — a tour's scene, trains, disturbance and seed —
    // not a random env from the Settings fields (control-room-reference Q2).
    this.createSession(restartSessionOpts(this.lastSessionStart, this.sceneSessionOpts()), !!this.tourRun && this.store.demoActive());
  }

  isWelcomeScenarioPolicyEnabled(policyId: string): boolean {
    return this.welcomeScenarioPolicyIds().includes(policyId);
  }

  toggleWelcomeScenarioPolicy(policyId: string, enabled: boolean) {
    const current = this.welcomeScenarioPolicyIds();
    const next = enabled
      ? Array.from(new Set([...current, policyId]))
      : current.filter((id) => id !== policyId);
    if (next.length === 0) return;
    this.welcomeScenarioPolicyIds.set(next);
  }

  isDraftScenarioPolicyEnabled(policyId: string): boolean {
    return this.draftScenarioPolicyIds().includes(policyId);
  }

  toggleDraftScenarioPolicy(policyId: string, enabled: boolean) {
    const current = this.draftScenarioPolicyIds();
    const next = enabled
      ? Array.from(new Set([...current, policyId]))
      : current.filter((id) => id !== policyId);
    if (next.length === 0) return;
    this.draftScenarioPolicyIds.set(next);
  }

  isDraftControlPolicyEnabled(policyId: string): boolean {
    return this.draftControlPolicyIds().includes(policyId);
  }

  toggleDraftControlPolicy(policyId: string, enabled: boolean) {
    const current = this.draftControlPolicyIds();
    const next = enabled
      ? Array.from(new Set([...current, policyId]))
      : current.filter((id) => id !== policyId);
    if (next.length === 0) return;
    this.draftControlPolicyIds.set(next);
  }
  @HostListener('window:keydown.escape', ['$event'])
  onEscapeDeselectAgent(event: Event): void {
    // ESC priority:
    // 1) close open settings dialogs/panels
    // 2) only if no dialog/panel was open, deselect selected agent

    // The finish dialog closes itself on Escape, as "Zurück" (Lyne's own
    // window listener, which prevents the default of every Escape, so that
    // can't tell). Without an animation it may have closed already.
    if (this.finishConfirmOpen() || this._finishConfirmJustClosed) return;

    if (this.helpActive()) {
      this.closeHelp();
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    if (this.surveyActive()) {
      this.closeSurvey();
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    if (this.settingsMode()) {
      this.cancelSettings();
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    if (this.scenarioPolicyMode()) {
      this.cancelScenarioPolicySettings();
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    if (this.store.selectedHandle() != null) {
      this.store.selectedHandle.set(null);
      event.preventDefault();
      event.stopPropagation();
    }
  }

  private readLocalStorage(key: string): string | null {
    try {
      return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private writeLocalStorage(key: string, value: string): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value);
      }
    } catch {
      // Ignore local storage errors.
    }
  }

  /** Where a layout comes from — a preset ships with the repo, a user layout
   *  only exists in this browser. Worth telling apart in the picker. */
  layoutKindSuffix(kind: RuntimeLayoutOption['kind']): string {
    switch (kind) {
      case 'system': return '';
      case 'preset': return ' · Preset';
      case 'user': return ' · user';
    }
  }

  loadRuntimeLayoutOptions(): RuntimeLayoutOption[] {
    const options: RuntimeLayoutOption[] = [
      {
        id: this.systemRuntimeLayoutId,
        name: 'Default Layout ✓ hardcoded',
        kind: 'system',
      },
    ];

    // Repo-shipped layouts come before browser-local ones: a preset is
    // versioned and reviewable, a saved design is one person's localStorage.
    for (const preset of LAYOUT_PRESETS) {
      options.push({
        id: preset.id,
        name: preset.nameKey ? this.i18n.t(preset.nameKey, undefined, preset.name) : preset.name,
        kind: 'preset',
        purpose: preset.purposeKey ? this.i18n.t(preset.purposeKey, undefined, preset.purpose) : preset.purpose,
        design: { id: preset.id, name: preset.name, layout: preset.layout },
      });
    }

    const candidateKeys = [
      'flatland.designer.designs.v1',
      'flatland.layoutDesigner.designs.v1',
      'flatland.layouts.v1',
    ];

    for (const key of candidateKeys) {
      try {
        const raw = this.readLocalStorage(key);
        const designs = raw ? JSON.parse(raw) : [];

        if (!Array.isArray(designs)) {
          continue;
        }

        for (const design of designs) {
          if (!design?.id || !design?.layout?.columns) {
            continue;
          }

          if (options.some((option) => option.id === String(design.id))) {
            continue;
          }

          options.push({
            id: String(design.id),
            name: String(design.name || 'User Layout'),
            kind: 'user',
            design,
          });
        }
      } catch {
        // Ignore invalid storage entries.
      }
    }

    return options;
  }

  refreshRuntimeLayouts(): void {
    this.runtimeLayoutOptions.set(this.loadRuntimeLayoutOptions());

    const selectedExists = this.runtimeLayoutOptions().some(
      (layout) => layout.id === this.selectedRuntimeLayoutId()
    );

    if (!selectedExists) {
      this.setRuntimeLayout(this.systemRuntimeLayoutId);
    }
  }

  setRuntimeLayout(id: string): void {
    const resolved = id || this.systemRuntimeLayoutId;
    this.selectedRuntimeLayoutId.set(resolved);

    // A study condition's UI restrictions travel with its layout
    // (docs/plans/configurable-ui-plan.md §4.1), so they are applied here
    // rather than in `startTour()`: this is the one funnel every path goes
    // through — a tour pinning its layout, a study condition, and the manual
    // picker in the session dialog. Selecting any other layout re-applies that
    // one's restrictions, or none, so a condition can't leak into the next
    // run. The deployment-wide config underneath is untouched.
    this.uiConfig.apply(LAYOUT_PRESETS.find((preset) => preset.id === resolved)?.ui ?? {});
  }

  activeRuntimeDesign(): any | null {
    const selectedId = this.selectedRuntimeLayoutId();

    // Important: the system/default layout is the hardcoded AppComponent layout.
    // It must never be loaded from designer storage.
    if (!selectedId || selectedId === this.systemRuntimeLayoutId) {
      return null;
    }

    const option = this.runtimeLayoutOptions().find((layout) => layout.id === selectedId);

    if (!option || option.kind === 'system') {
      return null;
    }

    return option.design ?? null;
  }

  useSavedRuntimeLayout(): boolean {
    return this.selectedRuntimeLayoutId() !== this.systemRuntimeLayoutId && !!this.activeRuntimeDesign();
  }

  runtimeGridTemplate(): string {
    const columns = this.activeRuntimeDesign()?.layout?.columns ?? [];

    if (!Array.isArray(columns) || !columns.length) {
      return '280px minmax(0, 1fr) 320px';
    }

    return columns
      .map((column: any) => {
        const width = Math.max(160, Number(column?.width ?? 280));
        return `minmax(160px, ${width}fr)`;
      })
      .join(' ');
  }

  runtimeColumnClass(column: any, index: number): string {
    const role = String(column?.role || column?.name || '').toLowerCase();

    if (role.includes('right')) {
      return 'right-pane runtime-design__column runtime-design__column--right';
    }

    if (role.includes('main') || role.includes('center') || role.includes('map') || index === 1) {
      return 'center-pane runtime-design__column runtime-design__column--center';
    }

    return 'left-pane runtime-design__column runtime-design__column--left';
  }

  toRuntimePanel(column: any, panel: any, order: number): PanelInstance {
    const type = this.toRuntimePanelType(String(panel?.type ?? 'unknown'));
    const zone = this.toRuntimeZone(column);

    return {
      id: `runtime-user-${panel?.id ?? order}`,
      type,
      title: String(panel?.title ?? type),
      zone,
      order,
      collapsed: panel?.expanded === false,
      hidden: false,
      sizeMode: zone === 'center' ? 'fill' : 'auto',
    } as PanelInstance;
  }

  /**
   * The panel a designed layout renders, carrying the zone of the column it
   * sits in. A design's panel objects have no `zone` of their own, so any
   * zone-derived rule — the read-only left column of the three-zone contract —
   * was inert on this path (docs/plans/mode-layouts-three-zones.md §2/§3).
   *
   * Resolution order: the column's declared `zone`, else the legacy
   * name-sniffing in `toRuntimeZone()` for designs saved before the field
   * existed.
   *
   * Cached per column+panel so the binding keeps a stable object reference
   * across change detection; a fresh literal each cycle would make every panel
   * look changed on every tick.
   */
  private readonly _zonedPanels = new Map<string, any>();

  runtimeZonedPanel(column: any, panel: any): any {
    const key = `${column?.id ?? '?'}/${panel?.id ?? '?'}`;
    const zone = column?.zone ?? this.toRuntimeZone(column);
    const cached = this._zonedPanels.get(key);

    if (cached && cached.__source === panel && cached.zone === zone) {
      return cached;
    }

    const zoned = {
      ...panel,
      zone,
      collapsed: panel?.collapsed ?? panel?.expanded === false,
      __source: panel,
    };
    this._zonedPanels.set(key, zoned);
    return zoned;
  }

  private toRuntimeZone(column: any): 'left' | 'center' | 'right' {
    const role = String(column?.role || column?.name || '').toLowerCase();

    if (role.includes('right')) {
      return 'right';
    }

    if (role.includes('main') || role.includes('center') || role.includes('map')) {
      return 'center';
    }

    return 'left';
  }

  private toRuntimePanelType(type: string): string {
    if (type === 'agents-list') {
      return 'agents';
    }

    if (type === 'flatland-map') {
      return 'flatland-map';
    }

    if (type === 'marey-chart') {
      return 'graphic-timetable';
    }

    return type;
  }




  ngOnInit(): void {
    this.pendingResume.set(this.experimentRun.readPersisted());
    this.ensureDesignerSession();
    this.refreshRuntimeInfrastructures();
    this.store.loadPolicies();
    this.api.listScenarioPresets().subscribe({
      next: (presets) => {
        this.scenarioPresets.set(presets ?? []);
        this.scenarioPresetsSettled.set(true);
        // Apply an #/experiment/… deep link's scenario id now that it can be
        // validated against the (plan-only) scenario list — see applyWelcomeDeepLink().
        const pending = this.pendingExperimentScenarioId;
        if (pending) {
          this.pendingExperimentScenarioId = null;
          if (this.planScenarioPresets().some((preset) => preset.id === pending)) {
            this.setExperimentScenario(pending);
          }
        }
        this.runPendingAutoStart();
      },
      error: () => {
        this.scenarioPresets.set([]);
        this.scenarioPresetsSettled.set(true);
        this.runPendingAutoStart();
      },
    });
  }

  /** Press the Start a `/start` deep link asked for — once, after the presets settled. */
  private runPendingAutoStart(): void {
    const door = this.pendingAutoStart;
    this.pendingAutoStart = null;
    if (!door || this.store.session()) return;
    if (door === 'introduction') this.startTour();
    else this.startExperiment();
  }

  runtimePanelZone(column: { id?: string; zone?: string } | null | undefined): string {
    const zone = String(column?.zone ?? column?.id ?? '').trim();
    return zone || 'custom';
  }

  runtimeColumnClassString(column: { id?: string; zone?: string } | null | undefined): string {
    const raw = this.runtimePanelZone(column).toLowerCase();

    const isLeft = raw === 'left';
    const isCenter = raw === 'center' || raw === 'middle' || raw === 'main';
    const isRight = raw === 'right';
    const isKnown = isLeft || isCenter || isRight;

    const classes = ['runtime-design__column'];

    if (isLeft) {
      classes.push('left-pane', 'runtime-design__column--left');
    } else if (isCenter) {
      classes.push('center-pane', 'runtime-design__column--center');
    } else if (isRight) {
      classes.push('right-pane', 'runtime-design__column--right');
    } else {
      classes.push('runtime-design__column--custom');
    }

    if (!isKnown) {
      classes.push('runtime-design__column--custom');
    }

    return Array.from(new Set(classes)).join(' ');
  }

  runtimeLayoutActive(): boolean {
    const self = this as any;
    return !!(
      self.activeLayout ||
      self.activeRuntimeLayout ||
      self.runtimeLayout ||
      self.selectedLayout ||
      self.currentLayout
    );
  }

  runtimeColumns(): any[] {
    const self = this as any;

    const candidateNames = [
      'activeRuntimeLayout',
      'selectedRuntimeLayout',
      'currentRuntimeLayout',
      'runtimeLayout',
      'savedRuntimeLayout',
      'activeLayout',
      'selectedLayout',
      'currentLayout',
      'userLayout',
      'design',
    ];

    for (const name of candidateNames) {
      const value = self[name];

      try {
        const resolved = typeof value === 'function' && value.length === 0
          ? value.call(this)
          : value;

        const columns = this.runtimeColumnsFrom(resolved);

        if (columns.length) {
          return columns;
        }
      } catch {
        // Ignore non-runtime candidates.
      }
    }

    const activeId = this.runtimeActiveLayoutId();

    const listCandidateNames = [
      'runtimeLayoutOptions',
      'designerLayoutOptions',
      'layoutOptions',
      'designs',
      'layouts',
    ];

    for (const name of listCandidateNames) {
      const value = self[name];

      try {
        const resolved = typeof value === 'function' && value.length === 0
          ? value.call(this)
          : value;

        if (!Array.isArray(resolved)) {
          continue;
        }

        const selected = activeId
          ? resolved.find((item: any) => String(item?.id) === activeId)
          : resolved.find((item: any) => item?.active || item?.selected) ?? resolved[0];

        const columns = this.runtimeColumnsFrom(selected);

        if (columns.length) {
          return columns;
        }
      } catch {
        // Ignore non-runtime candidates.
      }
    }

    return this.runtimeColumnsFromLocalStorage();
  }

  private runtimeActiveLayoutId(): string {
    const self = this as any;

    const idCandidateNames = [
      'activeRuntimeLayoutId',
      'selectedRuntimeLayoutId',
      'currentRuntimeLayoutId',
      'runtimeLayoutId',
      'selectedLayoutId',
      'activeLayoutId',
      'currentLayoutId',
    ];

    for (const name of idCandidateNames) {
      const value = self[name];

      try {
        const resolved = typeof value === 'function' && value.length === 0
          ? value.call(this)
          : value;

        if (resolved !== undefined && resolved !== null && String(resolved).trim()) {
          return String(resolved);
        }
      } catch {
        // Ignore.
      }
    }

    return '';
  }

  private runtimeColumnsFrom(value: any): any[] {
    const candidates = [
      value,
      value?.columns,
      value?.layout?.columns,
      value?.design?.layout?.columns,
      value?.runtimeLayout?.columns,
      value?.runtimeLayout?.layout?.columns,
      value?.selectedLayout?.columns,
      value?.selectedLayout?.layout?.columns,
    ];

    for (const candidate of candidates) {
      if (this.isRuntimeColumnArray(candidate)) {
        return candidate;
      }
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        const columns = this.runtimeColumnsFrom(item);

        if (columns.length) {
          return columns;
        }
      }
    }

    return [];
  }

  private isRuntimeColumnArray(value: any): value is any[] {
    return Array.isArray(value)
      && value.length > 0
      && value.some((item: any) =>
        item &&
        typeof item === 'object' &&
        (
          Array.isArray(item.panels) ||
          item.rowId !== undefined ||
          item.width !== undefined ||
          item.widthPx !== undefined
        )
      );
  }

  private runtimeColumnsFromLocalStorage(): any[] {
    try {
      const storage = globalThis.localStorage;

      if (!storage) {
        return [];
      }

      const activeId = this.runtimeActiveLayoutId();
      const parsedValues: any[] = [];

      for (let index = 0; index < storage.length; index++) {
        const key = storage.key(index);

        if (!key) {
          continue;
        }

        const raw = storage.getItem(key);

        if (!raw || (!raw.includes('columns') && !raw.includes('layout'))) {
          continue;
        }

        try {
          parsedValues.push(JSON.parse(raw));
        } catch {
          // Ignore non-json values.
        }
      }

      if (activeId) {
        for (const value of parsedValues) {
          const match = this.findRuntimeLayoutById(value, activeId);
          const columns = this.runtimeColumnsFrom(match);

          if (columns.length) {
            return columns;
          }
        }
      }

      for (const value of parsedValues) {
        const columns = this.runtimeColumnsFrom(value);

        if (columns.length) {
          return columns;
        }
      }
    } catch {
      // localStorage may be unavailable.
    }

    return [];
  }

  private findRuntimeLayoutById(value: any, id: string): any {
    if (!value || typeof value !== 'object') {
      return null;
    }

    if (String(value?.id ?? '') === id) {
      return value;
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        const found = this.findRuntimeLayoutById(item, id);

        if (found) {
          return found;
        }
      }

      return null;
    }

    for (const child of Object.values(value)) {
      const found = this.findRuntimeLayoutById(child, id);

      if (found) {
        return found;
      }
    }

    return null;
  }

  isToggleCompositeRuntimePanel(panel: any): boolean {
    const type = String(panel?.type ?? panel?.panelType ?? panel?.id ?? '').toLowerCase();

    return type === 'toggle-view'
      || type === 'layout-view-toggle'
      || type === 'layout-view-toggle-panel'
      || type === 'view-toggle';
  }


  runtimeRows(layoutOrColumns: any): Array<{ id: string; columns: any[]; heightPx: number | null }> {
    const columns: any[] = Array.isArray(layoutOrColumns)
      ? layoutOrColumns
      : Array.isArray(layoutOrColumns?.columns)
        ? layoutOrColumns.columns
        : Array.isArray(layoutOrColumns?.layout?.columns)
          ? layoutOrColumns.layout.columns
          : [];

    const rows: Array<{ id: string; columns: any[]; heightPx: number | null; order: number }> = [];
    const byId = new Map<string, { id: string; columns: any[]; heightPx: number | null; order: number }>();

    for (const [index, column] of columns.entries()) {
      const rowId = String(column?.rowId ?? column?.row ?? column?.rowKey ?? 'row-1');

      let row = byId.get(rowId);

      if (!row) {
        row = {
          id: rowId,
          columns: [],
          heightPx: this.runtimeColumnRowHeightPx(column),
          order: index,
        };

        byId.set(rowId, row);
        rows.push(row);
      }

      this.normalizeNonCollapsibleRuntimePanels(column);
      row.columns.push(column);

      const columnRowHeight = this.runtimeColumnRowHeightPx(column);

      if (columnRowHeight !== null) {
        row.heightPx = columnRowHeight;
      }
    }

    return rows.sort((a, b) => a.order - b.order);
  }

  runtimeColumnRowHeightPx(column: any): number | null {
    const raw =
      column?.rowHeightPx ??
      column?.rowHeight ??
      column?.heightPx ??
      null;

    const value = Number(raw);

    if (!Number.isFinite(value) || value <= 0) {
      return null;
    }

    return Math.max(72, Math.round(value));
  }

  runtimeRowHeightPx(row: { heightPx?: number | null } | null | undefined): number | null {
    const value = Number(row?.heightPx);

    if (!Number.isFinite(value) || value <= 0) {
      return null;
    }

    return Math.max(72, Math.round(value));
  }

  runtimeRowGridTemplate(row: { columns?: any[] } | null | undefined): string {
    const columns = row?.columns ?? [];

    if (!columns.length) {
      return 'minmax(0, 1fr)';
    }

    if (columns.length === 1) {
      return 'minmax(0, 100%)';
    }

    const bases: number[] = columns.map((column: any) => {
      const explicitPercent =
        column?.widthPercent ??
        column?.widthPct ??
        column?.percentWidth ??
        column?.percentageWidth;

      if (explicitPercent !== undefined && explicitPercent !== null) {
        const value = Number(explicitPercent);

        if (Number.isFinite(value) && value > 0) {
          return value;
        }
      }

      const width = Number(column?.width ?? column?.widthPx ?? column?.basis ?? 0);
      return Number.isFinite(width) && width > 0 ? width : 1;
    });

    const total = bases.reduce((sum: number, value: number) => sum + value, 0);

    if (!Number.isFinite(total) || total <= 0) {
      const equal = 100 / columns.length;
      return columns.map(() => `minmax(0, ${equal.toFixed(4)}%)`).join(' ');
    }

    let used = 0;

    return bases
      .map((basis: number, index: number) => {
        const percent =
          index === bases.length - 1
            ? Math.max(0, 100 - used)
            : Math.max(0, (basis / total) * 100);

        if (index !== bases.length - 1) {
          used += percent;
        }

        return `minmax(0, ${percent.toFixed(4)}%)`;
      })
      .join(' ');
  }

  private readonly nonCollapsibleRuntimePanelTypes = new Set<string>([
    'toggle-view',
    'layout-view-toggle',
    'layout-view-toggle-panel',
    'view-toggle',
  ]);

  isNonCollapsibleRuntimePanel(panel: any): boolean {
    const type = String(panel?.type ?? panel?.panelType ?? panel?.id ?? '').toLowerCase();
    return this.nonCollapsibleRuntimePanelTypes.has(type);
  }

  normalizeNonCollapsibleRuntimePanels(column: any): void {
    for (const panel of column?.panels ?? []) {
      if (!this.isNonCollapsibleRuntimePanel(panel)) {
        continue;
      }

      panel.collapsed = false;
      panel.isCollapsed = false;
      panel.expanded = true;
      panel.collapsible = false;
      panel.canCollapse = false;
    }
  }

}

/** `decodeURIComponent` for untrusted URL hashes: a malformed escape (`#/tour/%`)
 *  yields an empty segment that matches no tour or layout, instead of throwing
 *  while the app component is constructed. */
function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return '';
  }
}

/** The time unit a leg was recorded with (`uiRestrictions.values['control.timeUnit']`), if any. */
export function recordedTimeUnit(recorded: UiRestrictions | null): 'steps' | 'minutes' | null {
  const unit = recorded?.values?.['control.timeUnit'];
  return unit === 'steps' || unit === 'minutes' ? unit : null;
}
