import { UiConfig } from '../config/ui-config.service';

/**
 * Built-in runtime layouts, shipped with the repo.
 *
 * Until now a layout was either the one hardcoded default or something a user
 * had saved into `localStorage` from the Layout Designer. That makes a layout
 * we actually want to study unreviewable: it lives in one browser, nobody can
 * diff it, and clearing site data loses it. A preset is the same data structure
 * as a saved design, but versioned here — so a layout can be proposed, reviewed
 * and changed like any other piece of the product.
 *
 * Presets are offered alongside saved designs in the session dialog, and they
 * are also *pinned*: a tour names one in `layout` (`tours.ts`) and a
 * `StudyCondition` in `layoutId` (`study-conditions.ts`), both applied without
 * anyone picking from the dropdown, and both addressable as `#/tour/<id>` or
 * `#/experiment/<layoutId>`. What does not exist is a layout resolving from
 * `interactionMode` — a separate, unbuilt step, see
 * docs/plans/mode-scoped-layouts-plan.md.
 *
 * A preset may also carry `ui`: the UI items its condition removes
 * (docs/plans/configurable-ui-plan.md §4.1). That is how a study condition
 * declares restrictions that no arrangement can express — a button in the tour
 * strip, a figure inside one panel — scoped to runs of this layout and cleared
 * when the run ends.
 *
 * **Known gap, inherited:** the saved-layout runtime path does not consult
 * `panel-mode-availability`. So a preset naming a mode-restricted panel (the
 * reflection is `['co-learning']`) will render it in any mode. That is the same
 * bypass the mode-scoped-layouts plan describes in its §1, not something these
 * presets introduce — but it means a preset's *name* currently carries its
 * intended mode, and nothing enforces it. Choose the matching mode when using
 * one until the resolver exists.
 */

export interface LayoutPresetPanel {
  id: string;
  type: string;
  title: string;
  expanded: boolean;
  collapsible: boolean;
  minHeight: number;
  settings?: Record<string, unknown>;
}

export interface LayoutPresetColumn {
  id: string;
  rowId: string;
  name: string;
  /** Percent of the row. */
  width: number;
  role: 'sidebar' | 'main' | 'custom';
  /**
   * Which zone of the three-zone contract this column is
   * (docs/plans/mode-layouts-three-zones.md §1). Declared, not guessed: `role`
   * cannot carry it, because left and right are both `'sidebar'`, and the
   * name-sniffing fallback in `AppComponent.toRuntimeZone()` reads a column
   * called "Entscheidung" as `left`. Without this field a zone-derived rule —
   * the read-only left column — is simply inert in a preset, since the panel
   * objects a design renders carry no zone at all.
   *
   * Optional for backwards compatibility with designs saved before it existed;
   * absent falls back to the sniffing path.
   */
  zone?: 'left' | 'center' | 'right';
  panels: LayoutPresetPanel[];
}

export interface LayoutPreset {
  id: string;
  name: string;
  /** One sentence on what the layout is for, shown as the option's subtitle. */
  purpose: string;
  /** Optional translation keys; the saved design retains its stable English fallback. */
  nameKey?: string;
  purposeKey?: string;
  layout: { columns: LayoutPresetColumn[] };
  /**
   * UI items this condition removes, on top of whatever the layout places
   * (docs/plans/configurable-ui-plan.md §4.1). Merged over the deployment-wide
   * `ui-config.json` by "the more restrictive wins", so it can only subtract.
   * Absent — the usual case — means the preset is a layout and nothing else.
   */
  ui?: UiConfig;
  /**
   * Keep the header toolbar (play, pause, step, speed, policy, the demo's
   * finish) in this runtime layout; runtime layouts hide it otherwise. For a
   * condition whose driver is not steered by the Director's directives, where
   * these controls run the shift instead of the directive bar.
   */
  headerToolbar?: boolean;
}

/**
 * Co-Learning, User Study 2 — the layout proposed in the dispatcher review of
 * 2026-08-24 (docs/reading/2026-08-24-dispatcher-review-study2.md).
 *
 * Its point is **subtraction**: "Es braucht nicht alle Informationen, die das
 * Tool bietet." Agent Inspector, Impact, Scenario and Recommendations are all
 * absent — not because they are wrong, but because a study participant should
 * face one decision surface, not seven. What remains is the situation (left),
 * the network (centre) and the decision plus its reflection (right).
 */
const COLEARNING_STUDY2: LayoutPreset = {
  id: 'preset-colearning-study2',
  name: 'Co-Learning · User Study 2',
  purpose: 'Reduzierter Aufbau aus dem Dispatcher-Review: Lage, Streckenspiegel/ZWL, Entscheidung mit Reflexion.',
  layout: {
    columns: [
      {
        id: 'preset-s2-left',
        zone: 'left',
        rowId: 'preset-s2-row',
        name: 'Lage',
        width: 22,
        role: 'sidebar',
        panels: [
          {
            id: 'preset-s2-situation',
            type: 'situation-summary',
            title: 'Situation Summary',
            expanded: true,
            collapsible: true,
            minHeight: 120,
          },
          {
            id: 'preset-s2-notifications',
            type: 'notifications',
            title: 'Notifications',
            expanded: true,
            collapsible: true,
            minHeight: 160,
          },
          {
            id: 'preset-s2-trains',
            type: 'agents',
            title: 'Züge',
            expanded: true,
            collapsible: true,
            minHeight: 200,
          },
        ],
      },
      {
        id: 'preset-s2-center',
        zone: 'center',
        rowId: 'preset-s2-row',
        name: 'Netz',
        width: 50,
        role: 'main',
        panels: [
          {
            id: 'preset-s2-views',
            type: 'view-tabs',
            title: 'Streckenspiegel & ZWL',
            expanded: true,
            collapsible: false,
            minHeight: 520,
            // The review asked for the ZWL back as a peer of the network view,
            // not as a layer toggle — so both are tabs of one centre container.
            settings: { tabs: ['flatland-map', 'zug-weg-diagramm'] },
          },
        ],
      },
      {
        id: 'preset-s2-right',
        zone: 'right',
        rowId: 'preset-s2-row',
        name: 'Entscheidung',
        width: 28,
        role: 'sidebar',
        panels: [
          {
            id: 'preset-s2-whatif',
            type: 'whatif-compare',
            title: 'What-if Compare',
            expanded: true,
            collapsible: true,
            minHeight: 260,
          },
          {
            id: 'preset-s2-reflection',
            type: 'co-learning-reflection',
            title: 'Reflection',
            expanded: true,
            collapsible: true,
            minHeight: 220,
          },
        ],
      },
    ],
  },
};

/**
 * Recommendation, User Study 2 — the same reduction as the Co-Learning preset,
 * asked for in the same review ("die gleichen Kommentare bezüglich Ansicht").
 *
 * Only the right-hand column differs: Recommendation's one decision surface is
 * the ranked recommendation, where Co-Learning's is the what-if plus its
 * reflection. Everything else is deliberately identical, so a study can compare
 * the two conditions without the layout itself being a variable.
 *
 * **This preset does not isolate the modes.** The cross-mode Co-Learning
 * surfaces (`co-learning-effect`, `learning-records`, the confirmed-preference
 * line) render *inside* the recommendations panel, so no layout can remove
 * them — see docs/reading/2026-08-24-dispatcher-review-study2.md §6.
 */
const RECOMMENDATION_STUDY2: LayoutPreset = {
  id: 'preset-recommendation-study2',
  name: 'Recommendation · User Study 2',
  purpose: 'Gleicher reduzierter Aufbau wie Co-Learning, rechts die Empfehlung statt What-if und Reflexion.',
  layout: {
    columns: [
      {
        id: 'preset-r2-left',
        zone: 'left',
        rowId: 'preset-r2-row',
        name: 'Lage',
        width: 22,
        role: 'sidebar',
        panels: [
          {
            id: 'preset-r2-situation',
            type: 'situation-summary',
            title: 'Situation Summary',
            expanded: true,
            collapsible: true,
            minHeight: 120,
          },
          {
            id: 'preset-r2-notifications',
            type: 'notifications',
            title: 'Notifications',
            expanded: true,
            collapsible: true,
            minHeight: 160,
          },
          {
            id: 'preset-r2-trains',
            type: 'agents',
            title: 'Züge',
            expanded: true,
            collapsible: true,
            minHeight: 200,
          },
        ],
      },
      {
        id: 'preset-r2-center',
        zone: 'center',
        rowId: 'preset-r2-row',
        name: 'Netz',
        width: 50,
        role: 'main',
        panels: [
          {
            id: 'preset-r2-views',
            type: 'view-tabs',
            title: 'Streckenspiegel & ZWL',
            expanded: true,
            collapsible: false,
            minHeight: 520,
            settings: { tabs: ['flatland-map', 'zug-weg-diagramm'] },
          },
        ],
      },
      {
        id: 'preset-r2-right',
        zone: 'right',
        rowId: 'preset-r2-row',
        name: 'Entscheidung',
        width: 28,
        role: 'sidebar',
        panels: [
          {
            id: 'preset-r2-recommendations',
            type: 'recommendations',
            title: 'Empfehlung',
            expanded: true,
            collapsible: true,
            minHeight: 300,
          },
        ],
      },
    ],
  },
};

/**
 * Combined Actions — demo (widget E1, docs/plans/widget-e1-combined-actions.md).
 *
 * The situation and the timetable on the left, the network and the ZWL big in
 * the middle, and the coordinated actions down the right — next to the two views
 * they change. Point at an action and the map marks who is released in what
 * order while the ZWL shifts their lines in time.
 *
 * The centre is `view-tabs` rather than a bare map on purpose: an action's
 * *timing* consequence is only visible in the ZWL, its *ordering* consequence
 * only on the map, and neither alone answers the question.
 *
 * The right column is 32 %, not the 26 % it started at: below that the train
 * sequence gets under ~200 px, four chips wrap onto a second line, and the panel
 * can no longer fit its column without scrolling.
 */
const COMBINED_ACTIONS_DEMO: LayoutPreset = {
  id: 'preset-combined-actions-demo',
  name: 'Combined Actions · Demo',
  purpose: 'Lage und Fahrplan links, Netz/ZWL gross in der Mitte, rechts die kombinierten Aktionen zum Umsortieren.',
  layout: {
    columns: [
      {
        id: 'preset-ca-context',
        zone: 'left',
        rowId: 'preset-ca-row',
        name: 'Lage',
        // Left and right are deliberately equal: they carry the same weight in
        // the task (what is going on ↔ what to do about it), and an asymmetric
        // pair read as an accident rather than as a hierarchy.
        width: 24,
        role: 'sidebar',
        panels: [
          {
            id: 'preset-ca-situation',
            type: 'situation-summary',
            title: 'Situation Summary',
            expanded: true,
            collapsible: true,
            minHeight: 110,
          },
          {
            id: 'preset-ca-notifications',
            type: 'notifications',
            title: 'Notifications',
            expanded: true,
            collapsible: true,
            minHeight: 140,
          },
        ],
      },
      {
        id: 'preset-ca-network',
        zone: 'center',
        rowId: 'preset-ca-row',
        name: 'Netz & ZWL',
        // The centre is the widest thing on the screen by a clear margin: the
        // Streckenspiegel and the ZWL are what the operator actually reads, and
        // at 44 % both were cramped.
        width: 52,
        role: 'main',
        panels: [
          {
            id: 'preset-ca-views',
            type: 'view-tabs',
            title: 'Streckenspiegel & ZWL',
            expanded: true,
            collapsible: false,
            minHeight: 520,
            settings: { tabs: ['flatland-map', 'zug-weg-diagramm'] },
          },
          {
            // Context, not events: the timetable says what each train is
            // *supposed* to do, which is the frame you read the network view
            // against — so it belongs under it, not in the event column.
            id: 'preset-ca-timetable',
            type: 'timetable',
            title: 'Fahrplan',
            expanded: true,
            collapsible: true,
            minHeight: 180,
          },
        ],
      },
      {
        id: 'preset-ca-actions',
        zone: 'right',
        rowId: 'preset-ca-row',
        name: 'Kombinierte Aktionen',
        width: 24,
        role: 'sidebar',
        panels: [
          {
            id: 'preset-ca-combined',
            type: 'combined-actions',
            title: 'Combined Actions',
            expanded: true,
            collapsible: true,
            minHeight: 420,
          },
        ],
      },
    ],
  },
};

/**
 * Combined Actions · Package variant — the second answer to the same problem.
 *
 * Roman's variant is not a different *mode*, it is a different interface to the
 * same decision, so it gets a layout rather than a fourth `InteractionMode`.
 * The reading order is its argument: what is wrong on the left, the network in
 * the middle, the one action that answers it on the right — the dispatcher
 * reads left to right, from problem to remedy, instead of meeting three options
 * before knowing what they are for.
 *
 * The left column is wider than the demo preset's 24 %: the problem overview is
 * prose-shaped, and below ~28 % its sentences wrapped every three words.
 */
const COMBINED_ACTIONS_PACKAGE: LayoutPreset = {
  id: 'preset-combined-actions-package',
  name: 'Combined Actions · Package variant',
  purpose: 'Problem links, Netz/ZWL in der Mitte, rechts ein einzelnes Aktionspaket zum Umsortieren und Bestätigen.',
  layout: {
    columns: [
      {
        id: 'preset-cap-problem',
        zone: 'left',
        rowId: 'preset-cap-row',
        name: 'Problem',
        width: 28,
        role: 'sidebar',
        panels: [
          {
            id: 'preset-cap-overview',
            type: 'problem-overview',
            title: 'Problem Overview',
            expanded: true,
            collapsible: true,
            minHeight: 200,
          },
          {
            id: 'preset-cap-situation',
            type: 'situation-summary',
            title: 'Situation Summary',
            expanded: true,
            collapsible: true,
            minHeight: 110,
          },
        ],
      },
      {
        id: 'preset-cap-network',
        zone: 'center',
        rowId: 'preset-cap-row',
        name: 'Netz & ZWL',
        width: 44,
        role: 'main',
        panels: [
          {
            id: 'preset-cap-views',
            type: 'view-tabs',
            title: 'Streckenspiegel & ZWL',
            expanded: true,
            collapsible: true,
            minHeight: 320,
          },
        ],
      },
      {
        id: 'preset-cap-action',
        zone: 'right',
        rowId: 'preset-cap-row',
        name: 'Aktion',
        width: 28,
        role: 'sidebar',
        panels: [
          {
            id: 'preset-cap-package',
            type: 'combined-actions-package',
            title: 'Combined Actions',
            expanded: true,
            collapsible: true,
            minHeight: 420,
          },
        ],
      },
    ],
  },
};

/**
 * Guide Mode — the layout line, as a collection you can switch between.
 *
 * The three-zone contract (docs/plans/mode-layouts-three-zones.md) arrives in
 * generations, and comparing them is the point: a study or a demo should be able
 * to put the original next to what we changed, not just assert an improvement.
 *
 * - **V1 — the original** is *not* in this list, deliberately. It is the
 *   hardcoded `three-col` default ("Default Layout ✓ hardcoded" in the session
 *   dialog), and only it carries the per-mode right column, the reflection slot
 *   and the Director surfaces, because those live in `AppComponent`'s template
 *   rather than in any design. Re-creating it here would look identical and
 *   quietly lose the mode behaviour — the bypass this file's header warns about.
 * - **V2 — Guide Mode · Light** is below: the contract as far as it goes without
 *   any new widget. Left is status and events and, since P0, is read-only by
 *   zone; the centre is the three situation views as tabs; the right is one
 *   decision column.
 * - **V3 — the target** needs widgets that do not exist yet (`decision-tabs`,
 *   the "Was ändert sich" companion, the Fahrplan Δ column) and the mode-scoped
 *   resolver, so that a per-mode right column stops being a naming convention.
 *   It goes here when those land; until then this comment is the placeholder,
 *   not a broken preset.
 *
 * **Why this one is mode-neutral.** Every panel it names is available in all
 * three modes. That is a constraint, not a preference: the saved-layout path
 * does not consult `panel-mode-availability`, so a preset naming
 * `recommendations` would surface it in Co-Learning and Director too. The
 * mode-specific right column is exactly what V3 needs the resolver for.
 */
const GUIDE_MODE_LIGHT: LayoutPreset = {
  id: 'preset-guide-mode-light',
  name: 'Guide Mode · Light',
  purpose: 'Drei Zonen: links Status ohne Aktionen, Mitte Streckenplan/ZWL/Fahrplan, rechts die Entscheidungsspalte.',
  layout: {
    columns: [
      {
        id: 'preset-gml-left',
        zone: 'left',
        rowId: 'preset-gml-row',
        name: 'Lage',
        width: 22,
        role: 'sidebar',
        panels: [
          {
            id: 'preset-gml-situation',
            type: 'situation-summary',
            title: 'Situation',
            expanded: true,
            collapsible: true,
            minHeight: 120,
          },
          {
            id: 'preset-gml-notifications',
            type: 'notifications',
            title: 'Ereignisse',
            expanded: true,
            collapsible: true,
            minHeight: 160,
          },
          {
            // Renders read-only here: the zone rule strips the dispatch buttons
            // and points at the Agent Inspector on the right. Selecting a train
            // still works — view yes, act no.
            id: 'preset-gml-trains',
            type: 'agents',
            title: 'Züge',
            expanded: true,
            collapsible: true,
            minHeight: 200,
          },
        ],
      },
      {
        id: 'preset-gml-center',
        zone: 'center',
        rowId: 'preset-gml-row',
        name: 'Netz',
        width: 52,
        role: 'main',
        panels: [
          {
            // The three situation views as one tabbed surface: where the trains
            // are, how the plan runs over time, and what the plan says.
            id: 'preset-gml-views',
            type: 'view-tabs',
            title: 'Streckenplan · ZWL · Fahrplan',
            expanded: true,
            collapsible: false,
            minHeight: 520,
            settings: { tabs: ['flatland-map', 'zug-weg-diagramm', 'timetable'] },
          },
        ],
      },
      {
        id: 'preset-gml-right',
        zone: 'right',
        rowId: 'preset-gml-row',
        name: 'Entscheidung',
        width: 26,
        role: 'sidebar',
        panels: [
          {
            id: 'preset-gml-impact',
            type: 'impact',
            title: 'Folgen',
            expanded: true,
            collapsible: true,
            minHeight: 180,
          },
          {
            id: 'preset-gml-whatif',
            type: 'whatif-compare',
            title: 'What-if Compare',
            expanded: true,
            collapsible: true,
            minHeight: 240,
          },
          {
            // The action the left column gave up. Without it the zone rule would
            // take a capability away instead of moving it.
            id: 'preset-gml-inspector',
            type: 'agent-inspector',
            title: 'Zug-Detail',
            expanded: true,
            collapsible: true,
            minHeight: 200,
          },
          {
            id: 'preset-gml-learning-monitor',
            type: 'online-learning',
            title: 'Learning Monitor',
            expanded: false,
            collapsible: true,
            minHeight: 220,
          },
          {
            id: 'preset-gml-log',
            type: 'decision-log',
            title: 'Entscheidungsprotokoll',
            expanded: false,
            collapsible: true,
            minHeight: 160,
          },
        ],
      },
    ],
  },
};

/**
 * Co-Learning expert interviews (tour `co-learning-interview`). The study
 * layout plus the Fahrplan as a third centre tab and the Impact panel on the
 * right, because the interviews walk through every Co-Learning module, and
 * Impact is where the analysis and the neutral options live.
 */
const COLEARNING_INTERVIEW: LayoutPreset = {
  id: 'preset-colearning-interview',
  name: 'Co-Learning · Interview',
  purpose: 'Für die Experteninterviews: Lage links, Streckenspiegel/ZWL/Fahrplan in der Mitte, alle Co-Learning-Module rechts.',
  layout: {
    columns: [
      {
        id: 'preset-ci-left',
        zone: 'left',
        rowId: 'preset-ci-row',
        name: 'Lage',
        width: 20,
        role: 'sidebar',
        panels: [
          { id: 'preset-ci-situation', type: 'situation-summary', title: 'Situation Summary', expanded: true, collapsible: true, minHeight: 120 },
          { id: 'preset-ci-notifications', type: 'notifications', title: 'Notifications', expanded: true, collapsible: true, minHeight: 160 },
        ],
      },
      {
        id: 'preset-ci-center',
        zone: 'center',
        rowId: 'preset-ci-row',
        name: 'Netz',
        width: 50,
        role: 'main',
        panels: [
          {
            id: 'preset-ci-views',
            type: 'view-tabs',
            title: 'Streckenspiegel & ZWL',
            expanded: true,
            collapsible: false,
            minHeight: 520,
            // Low enough that the Fahrplan below is on screen too on a laptop.
            settings: { tabs: ['flatland-map', 'zug-weg-diagramm'], minBodyHeight: 340 },
          },
          // Open below the network views rather than a third tab: the timetable
          // is the overview that stays in sight while the map or ZWL is read.
          { id: 'preset-ci-timetable', type: 'timetable', title: 'Fahrplan', expanded: true, collapsible: true, minHeight: 160 },
        ],
      },
      {
        id: 'preset-ci-right',
        zone: 'right',
        rowId: 'preset-ci-row',
        name: 'Co-Learning',
        width: 30,
        role: 'sidebar',
        panels: [
          // Assessment only here (see TourBriefing.assessmentOnly): the options
          // are one panel down, in Plan / KI / Mensch.
          { id: 'preset-ci-impact', type: 'impact', title: 'Lage: Risiko & Auswirkung', expanded: true, collapsible: true, minHeight: 180 },
          { id: 'preset-ci-whatif', type: 'proposal-compare', title: 'Plan / KI / Mensch', expanded: true, collapsible: true, minHeight: 260 },
          // Every decision as it happens, the same entries the shift summary
          // recounts. No reflection panel of its own: the tour asks for the
          // reason below these entries (`reasonDialog`), on the right, where
          // the participant acts; below the decision panel, which closes once
          // a course is taken (docs/plans/reflection-inline.md D20, D23, D25).
          { id: 'preset-ci-decisions', type: 'decision-log', title: 'Entscheidungsprotokoll', expanded: true, collapsible: true, minHeight: 200 },
        ],
      },
    ],
  },
};

/**
 * Co-Learning · Kolb (tour `colearning-kolb`). The interview layout rebuilt
 * around the four Kolb phases, with a strict zone rule for the demo: left only
 * shows (deviation radar, its threshold a panel setting), centre shows and
 * selects (map, ZWL, track occupancy), right decides (impact, options, staged
 * dispositions with an expectation, connections). Spec: docs/plans/colearning-kolb-tour.md.
 */
const COLEARNING_KOLB: LayoutPreset = {
  id: 'preset-colearning-kolb',
  name: 'Co-Learning · Kolb',
  purpose: 'Kolb-Tour: links Lage und Abweichungen (nur lesen), Mitte Streckenspiegel/ZWL/Gleisbelegung, rechts Analyse, Optionen und vorgemerkte Entscheide.',
  layout: {
    columns: [
      {
        id: 'preset-ck-left',
        zone: 'left',
        rowId: 'preset-ck-row',
        name: 'Lage',
        width: 20,
        role: 'sidebar',
        panels: [
          { id: 'preset-ck-situation', type: 'situation-summary', title: 'Situation Summary', expanded: true, collapsible: true, minHeight: 120 },
          { id: 'preset-ck-radar', type: 'deviation-radar', title: 'Deviation Radar', expanded: true, collapsible: true, minHeight: 160, settings: { thresholdMinutes: 3 } },
          { id: 'preset-ck-notifications', type: 'notifications', title: 'Notifications', expanded: true, collapsible: true, minHeight: 160 },
        ],
      },
      {
        id: 'preset-ck-center',
        zone: 'center',
        rowId: 'preset-ck-row',
        name: 'Netz',
        width: 50,
        role: 'main',
        panels: [
          {
            id: 'preset-ck-views',
            type: 'view-tabs',
            title: 'Streckenspiegel & ZWL',
            expanded: true,
            collapsible: false,
            minHeight: 520,
            settings: { tabs: ['flatland-map', 'zug-weg-diagramm', 'track-occupancy'], minBodyHeight: 340 },
          },
          { id: 'preset-ck-timetable', type: 'timetable', title: 'Fahrplan', expanded: true, collapsible: true, minHeight: 160 },
        ],
      },
      {
        id: 'preset-ck-right',
        zone: 'right',
        rowId: 'preset-ck-row',
        name: 'Co-Learning',
        width: 30,
        role: 'sidebar',
        panels: [
          { id: 'preset-ck-impact', type: 'impact', title: 'Lage: Risiko & Auswirkung', expanded: true, collapsible: true, minHeight: 180 },
          { id: 'preset-ck-whatif', type: 'proposal-compare', title: 'Plan / KI / Mensch', expanded: true, collapsible: true, minHeight: 260 },
          // The tour asks for reasons, and they are given in the decision log,
          // below the decision panel (docs/plans/reflection-inline.md D21, D23).
          { id: 'preset-ck-decisions', type: 'decision-log', title: 'Entscheidungsprotokoll', expanded: true, collapsible: true, minHeight: 200 },
          { id: 'preset-ck-staged', type: 'staged-dispositions', title: 'Staged Dispositions', expanded: true, collapsible: true, minHeight: 180 },
          { id: 'preset-ck-connections', type: 'connection-watch', title: 'Connection Watch', expanded: false, collapsible: true, minHeight: 140 },
        ],
      },
    ],
  },
};

/**
 * What the Plan B study condition removes (issue #145, "user studies FHNW &
 * SBB" — docs/plans/configurable-ui-plan.md §5.2).
 *
 * Declared once, here, because all ten participant tours name the same layout:
 * a copy per tour would let one participant's run drift from the rest, which
 * is the one thing a study condition must not do.
 *
 * Only the items that exist *inside* a run are here. The contrast setting and
 * the menu's area links are reachable from the welcome screen, before any
 * preset is selected, so they belong to the deployment-wide `ui-config.json`
 * instead (§5.1).
 */
const PLAN_B_UI: UiConfig = {
  hidden: [
    'control.mapPan',                     // issue item 1b — pan arrows (zoom stays: control.mapZoom)
    'control.mapOpacity',                 // rail-opacity slider (docs/plans/plan-b-small-changes.md, item 2)
    'control.endShift',                   // issue item 4  — "Schicht beenden"
    'control.playback',                   // #167 — Play/Pause and speed (docs/plans/toolbar-under-guide.md)
    'widget.proposal-compare.axis.time',  // issue item 3  — "Zeit im Netz"
    'control.sessionInfo',                // "Loaded scenario preset: …"
    'control.modeTabs',                   // the interaction-mode strip
    'widget.view-tabs.title',             // #168, #150: the tabs name the views
    'widget.decision-log.actions',        // #150 item 2d — "JSON exportieren", "Leeren"
    'control.guide',                      // hide-scenario-bar.md — the guide strip; «Szenario abschliessen» stays in the toolbar
    'control.legNames',                   // hide-scenario-bar.md — "Szenario k/N" instead of the scenarios' names
    'control.mapTrainActions',            // plan-b-round2-feedback.md items 4, 7 — no buttons at the trains on the map
  ],
  // Not hidden, and not collapsed either (issue item 2 offered both): the
  // entries carry «Reflexion nachtragen», so the log starts open
  // (docs/plans/reflection-inline.md D4).
  // Issue item 5, "Policy not selectable": exactly one, so the selector does
  // not render and this is what the session runs (§4.3c). `deadlock_avoidance`
  // because it is the backend's own default (`is_default`) — the policy these
  // runs would have used anyway — while `plan` is `show_in_ui: false` and only
  // available at all on a scenario that ships a premade timetable. Swapping it
  // is a one-word change here; which policy the study should run is still
  // open (§6).
  policyAllowlist: ['deadlock_avoidance'],
};

/**
 * Plan B — the user-study condition (FHNW & SBB), issue #145.
 *
 * The Co-Learning interview arrangement, written out rather than shared with
 * `COLEARNING_INTERVIEW`: a study layout has to be reviewable on its own, and
 * editing the interview preset must not silently change what participants see.
 * What makes it the Plan B condition is `ui` — see `PLAN_B_UI` above.
 */
const PLAN_B: LayoutPreset = {
  id: 'preset-plan-b',
  name: 'Plan B · Nutzerstudie',
  purpose: 'Studienbedingung Plan B: Lage links, Streckenspiegel/ZWL/Fahrplan in der Mitte, Co-Learning-Module rechts — mit reduzierter Bedienung.',
  ui: PLAN_B_UI,
  layout: {
    columns: [
      {
        id: 'preset-pb-left',
        zone: 'left',
        rowId: 'preset-pb-row',
        name: 'Lage',
        width: 20,
        role: 'sidebar',
        panels: [
          { id: 'preset-pb-situation', type: 'situation-summary', title: 'Situation Summary', expanded: true, collapsible: true, minHeight: 120 },
          { id: 'preset-pb-notifications', type: 'notifications', title: 'Notifications', expanded: true, collapsible: true, minHeight: 160 },
        ],
      },
      {
        id: 'preset-pb-center',
        zone: 'center',
        rowId: 'preset-pb-row',
        name: 'Netz',
        width: 50,
        role: 'main',
        panels: [
          {
            id: 'preset-pb-views',
            type: 'view-tabs',
            title: 'Streckenspiegel & ZWL',
            expanded: true,
            collapsible: false,
            minHeight: 520,
            // #168: the ZWL first and open, the tabs big enough to stand in
            // for the title that PLAN_B_UI hides. The body is taller than
            // the default, so the ZWL shows more of its fixed-scale time axis
            // before it scrolls (docs/plans/plan-b-small-changes.md, item 1).
            settings: {
              tabs: ['zug-weg-diagramm', 'flatland-map'],
              defaultTab: 'zug-weg-diagramm',
              tabSize: 'l',
              minBodyHeight: 560,
            },
          },
          { id: 'preset-pb-timetable', type: 'timetable', title: 'Fahrplan', expanded: true, collapsible: true, minHeight: 160 },
        ],
      },
      {
        id: 'preset-pb-right',
        zone: 'right',
        rowId: 'preset-pb-row',
        name: 'Co-Learning',
        width: 30,
        role: 'sidebar',
        panels: [
          { id: 'preset-pb-impact', type: 'impact', title: 'Lage: Risiko & Auswirkung', expanded: true, collapsible: true, minHeight: 180 },
          { id: 'preset-pb-whatif', type: 'proposal-compare', title: 'Plan / KI / Mensch', expanded: true, collapsible: true, minHeight: 260 },
          // Placed, not omitted: the reflection is answered below its entries,
          // which reopen the open ones; below the decision panel, which closes
          // once a course is taken (docs/plans/reflection-inline.md D20, D23, D25).
          { id: 'preset-pb-decisions', type: 'decision-log', title: 'Entscheidungsprotokoll', expanded: true, collapsible: true, minHeight: 200 },
        ],
      },
    ],
  },
};

/**
 * Plan B round 2 — the Co-Learning group (docs/plans/plan-b-round2-colearning.md).
 *
 * A copy of `PLAN_B`, written out for the same reason `PLAN_B` is: a study
 * layout has to be reviewable on its own. `PLAN_B` stays as it was, because
 * round 1's conditions and replays use it. Differences: no Fahrplan, no
 * Lagebild; "Lage: Risiko & Auswirkung" moves to the left under the events;
 * the Streckenspiegel sits above the ZWL, both always visible, no tabs
 * (the order and its minimum height: docs/plans/plan-b-round2-feedback.md, items 1, 2).
 */
const PLAN_B_COLEARNING_UI: UiConfig = {
  ...PLAN_B_UI,
  // Minutes, fixed: the setting is hidden (plan item 2).
  hidden: [...(PLAN_B_UI.hidden ?? []), 'control.timeUnit'],
  timeUnit: 'minutes',
};

const PLAN_B_COLEARNING: LayoutPreset = {
  id: 'preset-plan-b-colearning',
  name: 'Plan B · Runde 2 · Co-Learning',
  nameKey: 'layouts.planBColearning.name',
  purpose: 'Plan B, Runde 2, Co-Learning-Gruppe: Ereignisse und Risiko links, Streckenspiegel über der ZWL in der Mitte, Handlungsoptionen und Entscheidungsprotokoll rechts.',
  purposeKey: 'layouts.planBColearning.purpose',
  ui: PLAN_B_COLEARNING_UI,
  layout: {
    columns: [
      {
        id: 'preset-pbc-left',
        zone: 'left',
        rowId: 'preset-pbc-row',
        name: 'Lage',
        width: 20,
        role: 'sidebar',
        panels: [
          { id: 'preset-pbc-notifications', type: 'notifications', title: 'Notifications', expanded: true, collapsible: true, minHeight: 160 },
          { id: 'preset-pbc-impact', type: 'impact', title: 'Lage: Risiko & Auswirkung', expanded: true, collapsible: true, minHeight: 180 },
        ],
      },
      {
        id: 'preset-pbc-center',
        zone: 'center',
        rowId: 'preset-pbc-row',
        name: 'Netz',
        width: 50,
        role: 'main',
        panels: [
          // Both views at once, the Streckenspiegel on top; no tabs. Tall
          // enough that the track still fits when zoomed in.
          { id: 'preset-pbc-trackmap', type: 'flatland-map', title: 'Streckenspiegel', expanded: true, collapsible: false, minHeight: 340, settings: { minPanelHeight: 300 } },
          { id: 'preset-pbc-zugweg', type: 'zug-weg-diagramm', title: 'Time-distance diagram', expanded: true, collapsible: false, minHeight: 380 },
        ],
      },
      {
        id: 'preset-pbc-right',
        zone: 'right',
        rowId: 'preset-pbc-row',
        name: 'Co-Learning',
        width: 30,
        role: 'sidebar',
        panels: [
          { id: 'preset-pbc-whatif', type: 'proposal-compare', title: 'Plan / KI / Mensch', expanded: true, collapsible: true, minHeight: 260 },
          // As in PLAN_B: the reflection is answered below its entries.
          { id: 'preset-pbc-decisions', type: 'decision-log', title: 'Entscheidungsprotokoll', expanded: true, collapsible: true, minHeight: 200 },
        ],
      },
    ],
  },
};

/**
 * Plan B round 2 — the Recommendation group, the control
 * (docs/plans/plan-b-round2-recommendation.md).
 *
 * The Co-Learning screen without the human's own option: the Handlungsoptionen
 * show "Kein Eingriff" and the KI, and the map offers no actions at the
 * trains. The rest is the same, so the two groups differ only there. Written
 * out like `PLAN_B_COLEARNING`, ids `preset-pbr-*`. The mode (recommendation),
 * the hold instead of the countdown and the absence of reflection come from
 * the experiment and its briefing, not from the layout.
 */
const PLAN_B_RECOMMENDATION_UI: UiConfig = {
  ...PLAN_B_COLEARNING_UI,
  // No map buttons at the trains either: every Plan B layout hides them (PLAN_B_UI).
  hidden: [...(PLAN_B_COLEARNING_UI.hidden ?? []), 'widget.proposal-compare.human'],
};

const PLAN_B_RECOMMENDATION: LayoutPreset = {
  id: 'preset-plan-b-recommendation',
  name: 'Plan B · Runde 2 · Recommendation',
  nameKey: 'layouts.planBRecommendation.name',
  purpose: 'Plan B, Runde 2, Recommendation-Gruppe: wie Co-Learning, aber ohne eigene Option des Menschen; die KI schlägt vor, der Mensch übernimmt oder greift nicht ein.',
  purposeKey: 'layouts.planBRecommendation.purpose',
  ui: PLAN_B_RECOMMENDATION_UI,
  layout: {
    columns: [
      {
        id: 'preset-pbr-left',
        zone: 'left',
        rowId: 'preset-pbr-row',
        name: 'Lage',
        width: 20,
        role: 'sidebar',
        panels: [
          { id: 'preset-pbr-notifications', type: 'notifications', title: 'Notifications', expanded: true, collapsible: true, minHeight: 160 },
          { id: 'preset-pbr-impact', type: 'impact', title: 'Lage: Risiko & Auswirkung', expanded: true, collapsible: true, minHeight: 180 },
        ],
      },
      {
        id: 'preset-pbr-center',
        zone: 'center',
        rowId: 'preset-pbr-row',
        name: 'Netz',
        width: 50,
        role: 'main',
        panels: [
          { id: 'preset-pbr-trackmap', type: 'flatland-map', title: 'Streckenspiegel', expanded: true, collapsible: false, minHeight: 340, settings: { minPanelHeight: 300 } },
          { id: 'preset-pbr-zugweg', type: 'zug-weg-diagramm', title: 'Time-distance diagram', expanded: true, collapsible: false, minHeight: 380 },
        ],
      },
      {
        id: 'preset-pbr-right',
        zone: 'right',
        rowId: 'preset-pbr-row',
        name: 'Recommendation',
        width: 30,
        role: 'sidebar',
        panels: [
          { id: 'preset-pbr-whatif', type: 'proposal-compare', title: 'Plan / KI / Mensch', expanded: true, collapsible: true, minHeight: 220 },
          // No reflection in this group: "Entscheidungsprotokoll" without
          // "und Reflexion" (plan-b-round2-feedback.md, item 5).
          { id: 'preset-pbr-decisions', type: 'decision-log', title: 'Decision log (no reflection)', expanded: true, collapsible: true, minHeight: 200 },
        ],
      },
    ],
  },
};

/**
 * Olten · ZWL — a Recommendation-mode layout for exploring the
 * ZWL on a real network (tour "Olten: explore the time-distance diagram").
 *
 * Keeps the three-zone contract (left: what happens · centre: where and when ·
 * right: what to do), with the centre split in two: Olten's network is portrait,
 * so the track map takes a narrow column of its own and the diagram, with the
 * timetable below it, the wide one. All three views stay open at once, so a
 * train picked in one is followed in the others — the exploring loop the tour
 * is about. Rows span the full width in this layout model, which is why the
 * timetable sits under the diagram rather than under both views.
 */
const OLTEN_ZWL: LayoutPreset = {
  id: 'preset-olten-zug-weg',
  name: 'Olten · ZWL',
  purpose: 'Events left, track map and time-distance diagram with timetable in the centre, Combined Actions and train control right.',
  layout: {
    columns: [
      {
        id: 'preset-oz-left',
        zone: 'left',
        rowId: 'preset-oz-row',
        name: 'Lage',
        width: 16,
        role: 'sidebar',
        panels: [
          { id: 'preset-oz-notifications', type: 'notifications', title: 'Notifications', expanded: true, collapsible: true, minHeight: 320 },
        ],
      },
      {
        id: 'preset-oz-map',
        zone: 'center',
        rowId: 'preset-oz-row',
        name: 'Netz',
        width: 22,
        role: 'main',
        panels: [
          { id: 'preset-oz-trackmap', type: 'flatland-map', title: 'Streckenspiegel', expanded: true, collapsible: false, minHeight: 640 },
        ],
      },
      {
        id: 'preset-oz-zwd',
        zone: 'center',
        rowId: 'preset-oz-row',
        name: 'ZWL',
        width: 38,
        role: 'main',
        panels: [
          // Decision pills on: steering from the diagram is what this tour is for.
          { id: 'preset-oz-zugweg', type: 'zug-weg-diagramm', title: 'Time-distance diagram', expanded: true, collapsible: false, minHeight: 440, settings: { decisionPills: true } },
          { id: 'preset-oz-timetable', type: 'timetable', title: 'Timetable', expanded: true, collapsible: true, minHeight: 200 },
        ],
      },
      {
        id: 'preset-oz-right',
        zone: 'right',
        rowId: 'preset-oz-row',
        name: 'Entscheidung',
        width: 24,
        role: 'sidebar',
        panels: [
          // Combined Actions rather than the policy-level recommendations
          // panel: it answers the contention on the section (the tour's
          // breakdown), ranked with confidence in Recommendation mode, and it is
          // fed by the same fast forecast branch as the diagram.
          // Strategies source: keep / switch policy / PP re-plan, simulated.
          { id: 'preset-oz-combined', type: 'combined-actions', title: 'Combined Actions', expanded: true, collapsible: true, minHeight: 300, settings: { packageSource: 'strategies' } },
          { id: 'preset-oz-inspector', type: 'agent-inspector', title: 'Zug-Detail', expanded: true, collapsible: true, minHeight: 260 },
          { id: 'preset-oz-learning-monitor', type: 'online-learning', title: 'Learning Monitor', expanded: false, collapsible: true, minHeight: 220 },
        ],
      },
    ],
  },
};

/**
 * ZWL · corridor — the Walensee twin of `preset-olten-zug-weg`, for a long,
 * flat corridor (191 × 9 cells): the track map runs full width on top of the
 * centre, the ZWL and the timetable below it. Same zones and the
 * same right column: Combined Actions with simulated strategies (keep / switch
 * policy / PP re-plan) and the train detail; decision pills on.
 */
const ZWL_CORRIDOR: LayoutPreset = {
  id: 'preset-zug-weg-corridor',
  name: 'ZWL · Korridor',
  purpose: 'Events left; track map, time-distance diagram and timetable stacked in the centre; simulated strategies and train control right.',
  layout: {
    columns: [
      {
        id: 'preset-zc-left',
        zone: 'left',
        rowId: 'preset-zc-row',
        name: 'Lage',
        width: 17,
        role: 'sidebar',
        panels: [
          { id: 'preset-zc-notifications', type: 'notifications', title: 'Notifications', expanded: true, collapsible: true, minHeight: 320 },
        ],
      },
      {
        id: 'preset-zc-center',
        zone: 'center',
        rowId: 'preset-zc-row',
        name: 'Netz',
        width: 57,
        role: 'main',
        panels: [
          { id: 'preset-zc-trackmap', type: 'flatland-map', title: 'Streckenspiegel', expanded: true, collapsible: false, minHeight: 200 },
          { id: 'preset-zc-zugweg', type: 'zug-weg-diagramm', title: 'Time-distance diagram', expanded: true, collapsible: false, minHeight: 420, settings: { decisionPills: true } },
          { id: 'preset-zc-timetable', type: 'timetable', title: 'Timetable', expanded: true, collapsible: true, minHeight: 160 },
        ],
      },
      {
        id: 'preset-zc-right',
        zone: 'right',
        rowId: 'preset-zc-row',
        name: 'Entscheidung',
        width: 26,
        role: 'sidebar',
        panels: [
          { id: 'preset-zc-combined', type: 'combined-actions', title: 'Combined Actions', expanded: true, collapsible: true, minHeight: 300, settings: { packageSource: 'strategies' } },
          { id: 'preset-zc-inspector', type: 'agent-inspector', title: 'Zug-Detail', expanded: true, collapsible: true, minHeight: 240 },
          { id: 'preset-zc-learning-monitor', type: 'online-learning', title: 'Learning Monitor', expanded: false, collapsible: true, minHeight: 220 },
        ],
      },
    ],
  },
};

/**
 * Recommendation · Empfehlung & Unsicherheit — the Recommendation layout read
 * top to bottom as one decision: what is happening, whom it affects, what the AI
 * recommends, and how far to rely on that.
 *
 * - Left: situation, the triaged event feed (C2: act now / soon / observe)
 *   instead of the flat notification list, and the trains.
 * - Centre: on the Walensee corridor the track map runs full width on top, the
 *   ZWL below it, the timetable collapsed.
 * - Right: Impact → Recommendations → Risk & Uncertainty (A1) → train detail.
 *   A1 sits directly under the recommendation because it judges exactly that
 *   recommendation (model-reported confidence plus the spread of the scenario
 *   scores) — the Trust kind next to its Decision Support.
 */
const RECOMMENDATION_TRUST: LayoutPreset = {
  id: 'preset-recommendation-trust',
  name: 'Recommendation · Empfehlung & Unsicherheit',
  purpose: 'Triagierte Ereignisse links, Streckenspiegel und ZWL in der Mitte, rechts Auswirkung, Empfehlung und wie sicher die KI ist.',
  layout: {
    columns: [
      {
        id: 'preset-rt-left', zone: 'left', rowId: 'preset-rt-row', name: 'Lage', width: 20, role: 'sidebar',
        panels: [
          { id: 'preset-rt-situation', type: 'situation-summary', title: 'Situation Summary', expanded: true, collapsible: true, minHeight: 120 },
          { id: 'preset-rt-events', type: 'triaged-events', title: "Triage'd Event Feed", expanded: true, collapsible: true, minHeight: 220 },
          { id: 'preset-rt-trains', type: 'agents', title: 'Trains', expanded: false, collapsible: true, minHeight: 160 },
        ],
      },
      {
        id: 'preset-rt-center', zone: 'center', rowId: 'preset-rt-row', name: 'Netz', width: 52, role: 'main',
        panels: [
          { id: 'preset-rt-trackmap', type: 'flatland-map', title: 'Streckenspiegel', expanded: true, collapsible: false, minHeight: 200 },
          { id: 'preset-rt-zugweg', type: 'zug-weg-diagramm', title: 'Time-distance diagram', expanded: true, collapsible: false, minHeight: 380 },
          { id: 'preset-rt-timetable', type: 'timetable', title: 'Timetable', expanded: false, collapsible: true, minHeight: 160 },
        ],
      },
      {
        id: 'preset-rt-right', zone: 'right', rowId: 'preset-rt-row', name: 'Entscheidung', width: 28, role: 'sidebar',
        panels: [
          { id: 'preset-rt-impact', type: 'impact', title: 'Impact', expanded: true, collapsible: true, minHeight: 160 },
          { id: 'preset-rt-recommendations', type: 'recommendations', title: 'Recommendations', expanded: true, collapsible: true, minHeight: 260 },
          { id: 'preset-rt-risk', type: 'risk-uncertainty', title: 'Risk & Uncertainty', expanded: true, collapsible: true, minHeight: 180 },
          { id: 'preset-rt-inspector', type: 'agent-inspector', title: 'Zug-Detail', expanded: false, collapsible: true, minHeight: 200 },
          { id: 'preset-rt-learning-monitor', type: 'online-learning', title: 'Learning Monitor', expanded: false, collapsible: true, minHeight: 220 },
        ],
      },
    ],
  },
};

/**
 * User Study 3 — the successor conditions of Study 2, side by side with them
 * (docs/plans/tours-experiments-cleanup.md §3). One fixed scenario (the Walensee
 * corridor with E1 broken down in Weesen), so the centre is laid out for a long
 * corridor: track map on top, ZWL below, as in
 * `preset-zug-weg-corridor`. Left and centre are identical in both conditions;
 * only the right column — the decision surface — differs, as in Study 2.
 */
function study3(
  prefix: string,
  id: string,
  name: string,
  purpose: string,
  right: LayoutPresetPanel[],
): LayoutPreset {
  return {
    id,
    name,
    purpose,
    layout: {
      columns: [
        {
          id: `${prefix}-left`, zone: 'left', rowId: `${prefix}-row`, name: 'Lage', width: 20, role: 'sidebar',
          panels: [
            { id: `${prefix}-situation`, type: 'situation-summary', title: 'Situation Summary', expanded: true, collapsible: true, minHeight: 120 },
            { id: `${prefix}-notifications`, type: 'notifications', title: 'Notifications', expanded: true, collapsible: true, minHeight: 200 },
          ],
        },
        {
          id: `${prefix}-center`, zone: 'center', rowId: `${prefix}-row`, name: 'Netz', width: 52, role: 'main',
          panels: [
            { id: `${prefix}-trackmap`, type: 'flatland-map', title: 'Streckenspiegel', expanded: true, collapsible: false, minHeight: 200 },
            { id: `${prefix}-zugweg`, type: 'zug-weg-diagramm', title: 'Time-distance diagram', expanded: true, collapsible: false, minHeight: 420 },
          ],
        },
        { id: `${prefix}-right`, zone: 'right', rowId: `${prefix}-row`, name: 'Entscheidung', width: 28, role: 'sidebar', panels: right },
      ],
    },
  };
}

const RECOMMENDATION_STUDY3 = study3(
  'preset-r3',
  'preset-recommendation-study3',
  'Recommendation · User Study 3',
  'Lage links, Streckenspiegel und ZWL in der Mitte, rechts die simulierten Strategien mit Empfehlung.',
  [
    { id: 'preset-r3-combined', type: 'combined-actions', title: 'Combined Actions', expanded: true, collapsible: true, minHeight: 300, settings: { packageSource: 'strategies' } },
    { id: 'preset-r3-inspector', type: 'agent-inspector', title: 'Zug-Detail', expanded: true, collapsible: true, minHeight: 200 },
    { id: 'preset-r3-learning-monitor', type: 'online-learning', title: 'Learning Monitor', expanded: false, collapsible: true, minHeight: 220 },
  ],
);

const COLEARNING_STUDY3 = study3(
  'preset-c3',
  'preset-colearning-study3',
  'Co-Learning · User Study 3',
  'Gleicher Aufbau wie Recommendation · Study 3, rechts Plan/KI/Mensch, Auswirkung und Reflexion.',
  [
    { id: 'preset-c3-proposals', type: 'proposal-compare', title: 'Plan / KI / Mensch', expanded: true, collapsible: true, minHeight: 260 },
    { id: 'preset-c3-impact', type: 'impact', title: 'Impact', expanded: true, collapsible: true, minHeight: 160 },
    { id: 'preset-c3-reflection', type: 'co-learning-reflection', title: 'Co-Learning Reflection', expanded: false, collapsible: true, minHeight: 200 },
  ],
);

/**
 * Director · three zones (docs/plans/mode-layouts-three-zones.md §3–§5.3), built
 * on the PF–CH corridor: left what the system does, centre the graphic overview,
 * right the choice. Until now Director rendered with no left column at all, the
 * A/B/C tiles above the map and the AI feed in the right column.
 *
 * - Left, read-only: situation, the AI-activity feed — what the autonomous plan
 *   decided and when it re-planned — and events. `goal-achievement`, which §3
 *   puts here too, is still a placeholder panel ("ready for runtime data") and
 *   stays out until it reads the run.
 * - Centre: the track map (with the contention anchor and the option bars) over
 *   the ZWL; on a corridor the time–distance view is the right
 *   instrument (§4).
 * - Right: the objective (A/B/C), its forecast, and reflection collapsed. 32 %
 *   rather than 26 %, the fallback §5.3 names so the tiles stay readable stacked.
 *
 * The Director bar (directive, run state, end of shift) is chrome and renders
 * above any designed layout.
 */
const DIRECTOR_THREE_ZONES: LayoutPreset = {
  id: 'preset-director-three-zones',
  name: 'Director · Drei Zonen',
  purpose: 'Links was das System tut, in der Mitte Streckenspiegel und ZWL, rechts die Wahl des Ziels.',
  layout: {
    columns: [
      {
        id: 'preset-d3-left', zone: 'left', rowId: 'preset-d3-row', name: 'Was das System tut', width: 22, role: 'sidebar',
        panels: [
          { id: 'preset-d3-situation', type: 'situation-summary', title: 'Situation Summary', expanded: true, collapsible: true, minHeight: 120 },
          { id: 'preset-d3-activity', type: 'ai-activity', title: 'AI Activity', expanded: true, collapsible: true, minHeight: 260 },
          { id: 'preset-d3-notifications', type: 'notifications', title: 'Notifications', expanded: true, collapsible: true, minHeight: 140 },
        ],
      },
      {
        id: 'preset-d3-center', zone: 'center', rowId: 'preset-d3-row', name: 'Überblick', width: 46, role: 'main',
        panels: [
          { id: 'preset-d3-trackmap', type: 'flatland-map', title: 'Streckenspiegel', expanded: true, collapsible: false, minHeight: 240 },
          // B6: the map says where an option departs, this says who and how.
          { id: 'preset-d3-changes', type: 'director-divergence', title: 'Was ändert sich', expanded: true, collapsible: true, minHeight: 150 },
          { id: 'preset-d3-zugweg', type: 'zug-weg-diagramm', title: 'Time-distance diagram', expanded: true, collapsible: false, minHeight: 380 },
        ],
      },
      {
        id: 'preset-d3-right', zone: 'right', rowId: 'preset-d3-row', name: 'Auswahl', width: 32, role: 'sidebar',
        panels: [
          { id: 'preset-d3-options', type: 'strategy-options', title: 'Strategy Options (A/B/C)', expanded: true, collapsible: false, minHeight: 320 },
          { id: 'preset-d3-forecast', type: 'strategy-forecast', title: 'Strategy Impact Forecast', expanded: true, collapsible: true, minHeight: 200 },
          { id: 'preset-d3-reflection', type: 'strategy-reflection', title: 'Strategy Reflection', expanded: false, collapsible: true, minHeight: 160 },
        ],
      },
    ],
  },
};

/**
 * Director · oversight (docs/plans/tour-director-oversight.md): the three-zone
 * Director layout read for *supervision* rather than for the choice of
 * objective. Left, who decides what (Autonomy Map) next to what the AI did;
 * right, how good the plan driving the trains is (Optimization Monitor) above
 * the A/B/C tiles, which stay so the person keeps the one lever Director gives.
 */
const DIRECTOR_OVERSIGHT: LayoutPreset = {
  id: 'preset-director-oversight',
  name: 'Director · Aufsicht',
  purpose: 'Links wer was entscheidet und was die KI tat, in der Mitte Streckenspiegel und ZWL, rechts wie gut der Plan ist und die Wahl des Ziels.',
  layout: {
    columns: [
      {
        id: 'preset-do-left', zone: 'left', rowId: 'preset-do-row', name: 'Wer entscheidet', width: 24, role: 'sidebar',
        panels: [
          { id: 'preset-do-situation', type: 'situation-summary', title: 'Situation Summary', expanded: true, collapsible: true, minHeight: 120 },
          { id: 'preset-do-autonomy', type: 'autonomy-map', title: 'Autonomy Map', expanded: true, collapsible: true, minHeight: 260 },
          { id: 'preset-do-activity', type: 'ai-activity', title: 'AI Activity', expanded: true, collapsible: true, minHeight: 220 },
        ],
      },
      {
        id: 'preset-do-center', zone: 'center', rowId: 'preset-do-row', name: 'Überblick', width: 44, role: 'main',
        panels: [
          { id: 'preset-do-trackmap', type: 'flatland-map', title: 'Streckenspiegel', expanded: true, collapsible: false, minHeight: 240 },
          { id: 'preset-do-zugweg', type: 'zug-weg-diagramm', title: 'Time-distance diagram', expanded: true, collapsible: false, minHeight: 380 },
        ],
      },
      {
        id: 'preset-do-right', zone: 'right', rowId: 'preset-do-row', name: 'Aufsicht', width: 32, role: 'sidebar',
        panels: [
          { id: 'preset-do-monitor', type: 'optimization-monitor', title: 'Optimization Monitor', expanded: true, collapsible: true, minHeight: 260 },
          { id: 'preset-do-options', type: 'strategy-options', title: 'Strategy Options (A/B/C)', expanded: true, collapsible: true, minHeight: 300 },
          { id: 'preset-do-forecast', type: 'strategy-forecast', title: 'Strategy Impact Forecast', expanded: false, collapsible: true, minHeight: 200 },
        ],
      },
    ],
  },
};

/**
 * MARL lab — everything the lab loop needs on one screen
 * (docs/plans/marl-lab-tour.md, variant A): the trains, the map, the train
 * detail where the learned policy marks its pick at the next switch, and the
 * AI Track Record (catalog A3) that compares "with you" against "AI alone".
 */
const MARL_LAB: LayoutPreset = {
  id: 'preset-marl-lab',
  name: 'MARL Lab',
  purpose: 'Learned policy: train detail with the AI\'s pick, AI Track Record, map and trains.',
  layout: {
    columns: [
      {
        id: 'preset-ml-left',
        zone: 'left',
        rowId: 'preset-ml-row',
        name: 'Lage',
        width: 22,
        role: 'sidebar',
        panels: [
          { id: 'preset-ml-situation', type: 'situation-summary', title: 'Situation Summary', expanded: true, collapsible: true, minHeight: 120 },
          { id: 'preset-ml-trains', type: 'agents', title: 'Züge', expanded: true, collapsible: true, minHeight: 200 },
        ],
      },
      {
        id: 'preset-ml-center',
        zone: 'center',
        rowId: 'preset-ml-row',
        name: 'Netz',
        width: 50,
        role: 'main',
        panels: [
          {
            id: 'preset-ml-views',
            type: 'view-tabs',
            title: 'Streckenspiegel & ZWL',
            expanded: true,
            collapsible: false,
            minHeight: 520,
            settings: { tabs: ['flatland-map', 'zug-weg-diagramm'] },
          },
        ],
      },
      {
        id: 'preset-ml-right',
        zone: 'right',
        rowId: 'preset-ml-row',
        name: 'KI & du',
        width: 28,
        role: 'sidebar',
        panels: [
          { id: 'preset-ml-inspector', type: 'agent-inspector', title: 'Zug-Detail', expanded: true, collapsible: true, minHeight: 200 },
          { id: 'preset-ml-online', type: 'online-learning', title: 'Learning Monitor', expanded: false, collapsible: true, minHeight: 260 },
          { id: 'preset-ml-track-record', type: 'ai-track-record', title: 'AI Track Record', expanded: true, collapsible: true, minHeight: 240 },
        ],
      },
    ],
  },
};

/**
 * The MARL lab layout for the Director build of the tour: the same screen
 * without the per-train list, which Director does not offer (the AI owns
 * single trains; panel-mode-matrix.md). Trains are picked on the map.
 */
const MARL_LAB_DIRECTOR: LayoutPreset = {
  ...MARL_LAB,
  id: 'preset-marl-lab-director',
  name: 'MARL Lab · Director',
  purpose: 'Learned policy in Director: map, train detail with what the AI will take, AI Track Record; no train list.',
  layout: {
    ...MARL_LAB.layout,
    columns: MARL_LAB.layout.columns.map((c) => ({
      ...c,
      id: c.id.replace('preset-ml-', 'preset-mld-'),
      panels: c.panels
        .filter((panel) => panel.type !== 'agents')
        .map((panel) => ({ ...panel, id: panel.id.replace('preset-ml-', 'preset-mld-') })),
    })),
  },
};

/**
 * Online learning on a corridor with a time-distance diagram
 * (docs/plans/online-ppo-learning.md, Walensee tour): the Zug-Weg-Diagramm is
 * the first tab, so you see the trains pass the single-track section one after
 * the other once the learner has learned it; the Learning Monitor and the train
 * detail on the right.
 */
const ONLINE_LEARNING_ZWL: LayoutPreset = {
  id: 'preset-online-learning-zwl',
  name: 'Online Learning · ZWL',
  purpose: 'Online PPO on a corridor: time-distance diagram first, Learning Monitor and train detail.',
  layout: {
    columns: [
      {
        id: 'preset-olz-left',
        zone: 'left',
        rowId: 'preset-olz-row',
        name: 'Lage',
        width: 20,
        role: 'sidebar',
        panels: [
          { id: 'preset-olz-situation', type: 'situation-summary', title: 'Situation Summary', expanded: true, collapsible: true, minHeight: 120 },
          { id: 'preset-olz-trains', type: 'agents', title: 'Züge', expanded: true, collapsible: true, minHeight: 200 },
        ],
      },
      {
        id: 'preset-olz-center',
        zone: 'center',
        rowId: 'preset-olz-row',
        name: 'Netz',
        width: 52,
        role: 'main',
        panels: [
          {
            id: 'preset-olz-views',
            type: 'view-tabs',
            title: 'ZWL & Streckenspiegel',
            expanded: true,
            collapsible: false,
            minHeight: 520,
            settings: { tabs: ['zug-weg-diagramm', 'flatland-map'], defaultTab: 'zug-weg-diagramm', decisionPills: true },
          },
        ],
      },
      {
        id: 'preset-olz-right',
        zone: 'right',
        rowId: 'preset-olz-row',
        name: 'Lernen',
        width: 28,
        role: 'sidebar',
        panels: [
          { id: 'preset-olz-inspector', type: 'agent-inspector', title: 'Zug-Detail', expanded: true, collapsible: true, minHeight: 200 },
          { id: 'preset-olz-online', type: 'online-learning', title: 'Learning Monitor', expanded: false, collapsible: true, minHeight: 300 },
        ],
      },
    ],
  },
};

/** The RL drivers take no directives: their tours run the shift from the
 *  header toolbar, without the directive bar. */
const RL_SUPERVISION_CONTROLS: Pick<LayoutPreset, 'ui' | 'headerToolbar'> = {
  ui: { hidden: ['widget.director-directive'] },
  headerToolbar: true,
};

/** Frozen RL supervision: show actual movement, not a PP objective planner. */
const PF_CH_RL: LayoutPreset = {
  id: 'preset-pf-ch-rl',
  name: 'PF-CH RL',
  purpose: 'Supervise the trained PF-CH policy: actual train state, map, timetable and manual inspection.',
  ...RL_SUPERVISION_CONTROLS,
  layout: {
    columns: [
      { id: 'pfch-rl-left', zone: 'left', rowId: 'pfch-rl-row', name: 'Situation', width: 20, role: 'sidebar', panels: [
        { id: 'pfch-rl-situation', type: 'situation-summary', title: 'Situation Summary', expanded: true, collapsible: true, minHeight: 120 },
        { id: 'pfch-rl-notifications', type: 'notifications', title: 'Notifications', expanded: true, collapsible: true, minHeight: 200 },
      ] },
      { id: 'pfch-rl-center', zone: 'center', rowId: 'pfch-rl-row', name: 'Network', width: 58, role: 'main', panels: [
        { id: 'pfch-rl-views', type: 'view-tabs', title: 'Map & Timetable', expanded: true, collapsible: false, minHeight: 520,
          settings: { tabs: ['flatland-map', 'zug-weg-diagramm'] } },
      ] },
      { id: 'pfch-rl-right', zone: 'right', rowId: 'pfch-rl-row', name: 'Train', width: 22, role: 'sidebar', panels: [
        { id: 'pfch-rl-inspector', type: 'agent-inspector', title: 'Train Detail', expanded: true, collapsible: true, minHeight: 260 },
      ] },
    ],
  },
};

/** Same compact supervision surfaces, with independent IDs and editable settings. */
const UC2_RL: LayoutPreset = {
  id: 'preset-uc2-rl',
  name: 'UC2 RL',
  nameKey: 'layouts.uc2Rl.name',
  purpose: 'Supervise the trained UC2/tutorial policy on the original native scenarios.',
  purposeKey: 'layouts.uc2Rl.purpose',
  ...RL_SUPERVISION_CONTROLS,
  layout: { columns: PF_CH_RL.layout.columns.map(column => ({
    ...column,
    id: column.id.replace('pfch-rl', 'uc2-rl'),
    rowId: column.rowId.replace('pfch-rl', 'uc2-rl'),
    panels: column.panels.map(panel => ({ ...panel,
      id: panel.id.replace('pfch-rl', 'uc2-rl'),
      ...(panel.settings ? { settings: structuredClone(panel.settings) } : {}),
    })),
  })) },
};

export const LAYOUT_PRESETS: readonly LayoutPreset[] = [
  PF_CH_RL,
  GUIDE_MODE_LIGHT,
  COLEARNING_STUDY2,
  COLEARNING_INTERVIEW,
  COLEARNING_KOLB,
  PLAN_B,
  PLAN_B_COLEARNING,
  PLAN_B_RECOMMENDATION,
  RECOMMENDATION_STUDY2,
  RECOMMENDATION_STUDY3,
  COLEARNING_STUDY3,
  COMBINED_ACTIONS_DEMO,
  COMBINED_ACTIONS_PACKAGE,
  OLTEN_ZWL,
  ZWL_CORRIDOR,
  RECOMMENDATION_TRUST,
  DIRECTOR_THREE_ZONES,
  DIRECTOR_OVERSIGHT,
  MARL_LAB,
  MARL_LAB_DIRECTOR,
  ONLINE_LEARNING_ZWL,
  UC2_RL,
];
