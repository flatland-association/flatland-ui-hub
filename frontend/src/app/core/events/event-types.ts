export type LayerVisibility = {
  grid: boolean;
  nextDecisions: boolean;
  agentTrajectory: boolean;
  trajectoryCellInfo: boolean;
  switches: boolean;
  signals: boolean;
  /** Neutral station markers (icon + shared label) at every stop used by the
   *  trains. Same labels are referenced by the timetable tile so map and
   *  schedule can be cross-read. */
  stations: boolean;
  /** The forecast contentions ahead (`/hmi/contentions`): the contended cells
   *  tinted, and a bracket over each contended stretch. The counterpart to the
   *  Director's option overlay — that one shows what a focus changes, this one what
   *  it is changing things for. */
  contentions: boolean;
  /**
   * Every planned route of every train, as dashed lines.
   *
   * Its own layer rather than the fallback of the A/B/C look-ahead. Clicking an
   * option that deviates nowhere used to draw all of them, which answered "where is
   * everyone headed" with the picture reserved for "what would change" — and said
   * it with eight long lines where the option strip already says it in a word. Off
   * by default: it is a question someone has to ask.
   */
  allPlannedRoutes: boolean;
};

export type KpiPriorities = {
  time: number;
  energy: number;
  platformRouting: number;
  trainRouting: number;
};

/** Normalised KPI weights (each in [0,1], summing to 1). Derived from the
 *  raw KpiPriorities sliders. This is the value consumers should read so the
 *  KPI filter has a single, well-defined effect surface. */
export type KpiWeights = KpiPriorities;

/**
 * Human-AI collaboration mode the operator is currently working in.
 * Maps to the AI4REALNET work packages:
 *  - 'recommendation' = WP 3.1 (AI suggests, human decides)
 *  - 'co-learning'    = WP 3.3 (human and AI adapt to each other)
 *  - 'director'       = WP 3.4 (AI acts autonomously on high-level directives)
 */
export type InteractionMode = 'recommendation' | 'co-learning' | 'director';

export type NotificationKind = 'info' | 'warning' | 'error';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  message: string;
  timestamp: number;
  relatedElement?: { kind: 'train' | 'switch' | 'signal'; id: string };
  /** Stable code + values for wording the notification in the viewer's
   *  language (i18n plan, phase 4). `title`/`message` stay the fallback. */
  code?: string;
  params?: Record<string, string | number>;
}

export interface ScenarioKpis {
  totalDelay: number;
  deadlocks: number;
  done: number;
  meanDelay: number;
  /** How many steps the branch ran (until all_done or horizon). */
  episodeSteps: number;
  /** True if all agents reached their target; false if horizon hit. */
  episodeFinished: boolean;
}

export interface TrajectoryPoint {
  step: number;
  row: number;
  col: number;
  /** 0=N, 1=E, 2=S, 3=W */
  dir: number;

  /** Optional backend-enriched Marey/topology metadata. */
  handle?: number | null;
  agent_id?: number | null;
  marey_topology?: 'straight' | 'switch' | 'merge' | 'switch_merge' | 'diamond' | 'unknown' | string | null;
  marey_svg?: string | null;
  marey_debug?: Record<string, unknown> | null;
  marey_switch?: {
    taken?: number | null;
    not_taken?: number[];
    possible_exits?: number[];
    [key: string]: unknown;
  } | null;
  marey_merge?: {
    arrived_from?: number | null;
    other_inputs?: number[];
    possible_inputs?: number[];
    [key: string]: unknown;
  } | null;
}

export interface ScenarioOption {
  id: string;
  title: string;
  description: string;
  /** Per-agent trajectories over the simulated horizon. Keys are
   *  string-encoded handle ids (JSON-friendly). Used by the Marey
   *  chart to draw lines per agent per branch. */
  trajectories?: { [handle: string]: TrajectoryPoint[] };
  /** Legacy fields kept for backward compat with mock data. */
  kpiDelta: { time?: number; energy?: number };
  /** Real KPIs (filled by adapter when scenario is real). Optional
   *  because the mock fallback doesn't populate them. */
  kpis?: ScenarioKpis;
  /** Deltas relative to baseline; positive means worse for delay/deadlocks,
   *  positive means better for done. Only meaningful for non-baseline. */
  kpiDeltas?: ScenarioKpis;
  isRecommended?: boolean;
  /** True for the currently active policy's scenario. */
  isBaseline?: boolean;
  /** Score in roughly [-1, 1]; higher is better. */
  score?: number;
  /** "recommended" | "avoid" | undefined */
  tag?: string;
}

export interface Recommendation {
  id: string;
  title: string;
  description: string;
  /** 0..1 — estimated P(this option beats the course currently being flown).
   *  NOT a measure of how good the outcome is; that is `utilityScore`. */
  confidence: number;
  countdownSeconds: number;
  scenarioId?: string;
  /** 0..1 — outcome quality on the weighted KPI scale the sliders define. */
  utilityScore?: number;
  /** Option score minus current-course score (the evidence for `confidence`). */
  margin?: number;
  /** Spread of scores across the evaluated policies (how much they disagree). */
  dispersion?: number;
  /** Provenance of `confidence`: 'ensemble-margin' | 'prior-only' | 'mock'. */
  confidenceBasis?: string;
}

/** One tactical option for an affected train. */
export interface ImpactOption {
  action: 'hold' | 'reroute' | 'proceed';
  label: string;
  available: boolean;
  recommended: boolean;
}

/** Forward-sim feedback on a proposed override (Co-Learning reciprocity). */
export interface WhatIfKpis {
  deadlocks: number;
  done: number;
  total: number;
  delay: number;
}

/** The selected train's own fate on one branch (primary what-if content). */
export interface WhatIfTrainSide {
  arrived: boolean;
  delay: number;
  deadlocked: boolean;
  /** Step the train arrives within the branch; null if it does not. */
  arrival_step?: number | null;
  /** Arrival step the scenario plan gives the train; null without a plan. */
  planned_arrival?: number | null;
  /** `arrival_step - planned_arrival`; null when either is missing. */
  delay_vs_plan?: number | null;
  /** Intermediate stops served (stood on) out of the train's total. */
  stops_served?: number;
  stops_total?: number;
}
export interface WhatIfTrainOutcome {
  handle: number;
  baseline: WhatIfTrainSide; // AI course
  branch: WhatIfTrainSide;   // human-influenced ("My plan")
}

/** One forecast point of a per-agent branch trajectory (scenario shape). */
export interface WhatIfTrajectoryPoint {
  step: number;
  row: number;
  col: number;
}
/** Per-agent trajectories keyed by handle (string) — same shape scenarios use. */
export type WhatIfTrajById = Record<string, WhatIfTrajectoryPoint[]>;

export interface WhatIfResult {
  horizon: number;
  baseline: WhatIfKpis;
  branch: WhatIfKpis;
  delta: { delay: number; deadlocks: number; done: number };
  summary: string;
  /** The operator's selected train: its own outcome on both branches. */
  train?: WhatIfTrainOutcome | null;
  /** Per-agent forecast paths for BOTH branches, so the map can draw
   *  blue (human = branch) vs yellow (AI = baseline). Scenario shape. */
  baseline_trajectories?: WhatIfTrajById;
  branch_trajectories?: WhatIfTrajById;
  /** Handles the override applies to (the affected trains to draw). */
  handles?: number[];
  /** What the baseline follows: the scenario plan, a committed Director plan,
   *  or a dispatching policy. */
  baseline_source?: 'plan' | 'director' | 'policy';
}

/** What the operator can propose for one train in the Plan / KI / Mensch compare. */
export type ProposalOption = 'hold' | 'hold_until_clear' | 'proceed' | 'reroute';

/** The few numbers the three courses are compared on. Lower is better for all
 *  three; `not_arrived` says when the other two are not comparable. */
export interface ProposalMetrics {
  /** Summed lateness against the timetable, arrived trains only. */
  lateness: number;
  /** Summed steps the trains are still running from now on. */
  time_in_network: number;
  /** Trains still out at the horizon. */
  not_arrived: number;
  /** Intermediate stops arrived trains passed without standing at them. */
  stops_missed?: number;
}

/** One simulated course of the whole system: the plan running on, an AI replan,
 *  or the operator's choice. `train` is the selected train's own fate. */
export interface ProposalVariant {
  /** 'plan' | 'ai' | 'ai-2', 'ai-3' … | 'human'. */
  id: string;
  /** What produced it: 'plan' | 'director' | 'policy' | 'pp_replan' | 'operator'. */
  source: string;
  train: WhatIfTrainSide & { handle: number };
  system: WhatIfKpis;
  trajectories?: WhatIfTrajById;
  /** AI variants: the priority order the replan gave the trains. */
  priority?: number[];
  /** Stable model-lookahead choice; independent of PP priority orders. */
  candidate_id?: string | null;
  /** Exact executable course from this preview, validated again on accept. */
  preview_token?: string;
  /** AI variants computed with a lead: the step the course takes over at
   *  (plan-b-log-findings.md §4.3); null when it takes over at once. */
  activation_step?: number | null;
  matches_plan?: boolean;
  intervention?: {
    kind: 'rl' | 'branch' | 'wait';
    handle?: number;
    step?: number;
    action?: number | null;
    wait_steps?: number;
  } | null;
  /** Summed arrival delay against the plan; lower is better. */
  score?: number;
  /** Human variant: the option (or `action:<int>`) behind it. */
  choice?: string;
  /** System-wide numbers for the comparison bars. */
  metrics?: ProposalMetrics;
}

/** `GET /session/{id}/proposals` — the Plan / KI / Mensch compare (widget B1). */
export interface ProposalsResult {
  session_id: string;
  handle: number;
  step: number;
  source_step?: number;
  horizon: number;
  ai_available: boolean;
  /** True when the best replan keeps every arrival of the plan: the AI would
   *  not change course. */
  ai_matches_plan: boolean;
  /** True when other trains have standing decisions (stop, turn, reroute)
   *  that taking the AI course keeps; false: none, or the agent clears them all. */
  ai_keeps_overrides?: boolean;
  /** With a lead: the step the AI courses take over at, and the last step at
   *  which taking one is still exact. Null: computed for now. */
  ai_activation_step?: number | null;
  /** plan, the best AI order, and the human's choice when one is given. */
  variants: ProposalVariant[];
  /** Further AI priority orders, ranked after the best one. */
  ai_alternatives: ProposalVariant[];
}

/** One affected train from the Phase-1 impact analysis (malfunction fallout). */
export interface ImpactItem {
  handle: number;
  blocked_by: number;
  blocked_cell: [number, number];
  eta_steps: number;
  clears_in_steps: number;
  can_reroute: boolean;
  /** Override action that takes the alternative branch at the next switch
   *  (RailEnvActions: LEFT=1, FORWARD=2, RIGHT=3); null if no reroute exists. */
  reroute_action?: number | null;
  /** Cell of the switch where the reroute override applies, for context. */
  reroute_cell?: [number, number] | null;
  recommended_action: 'reroute' | 'hold';
  options?: ImpactOption[];
  severity: 'high' | 'medium';
}

/** One contention group ahead in the forecast, for the Combined Actions panel.
 *  A coordinated action answers one such group — the trains contending for the
 *  same resource — so the panel builds its packages from `handles`. */
export interface ContentionGroup {
  /** Forecast step the contention is first expected to engage. */
  step: number;
  /** A representative cell (the earliest conflict's position), or null. */
  position: [number, number] | null;
  /** The multi-agent conflict kind: blocked queue, face-to-face swap, or
   *  deadlock cycle. */
  kind: 'blocked' | 'swap_attempt' | 'deadlock_cycle';
  /** Every contending train handle — every chip on every package resolves to
   *  one of these, never a phantom. Unchanged across versions — the existing
   *  Combined Actions variant reads this field alone. */
  handles: number[];
  /** The contended cell set — the same path-overlap that defined the
   *  contention. Empty for kinds that don't compute it. */
  window?: [number, number][];
  /** Where the contention bites: a station name where the window overlaps a
   *  named station, else the representative cell; never invented. */
  location?: ContentionLocation;
  /** The four derived quantities per handle, all from the one forecast
   *  branch (no second run_branch). Each is `{value, unavailable_reason}` — a
   *  quantity not derivable in the horizon is null with a reason, never a
   *  silent zero. Times are in simulation steps; convert via MINUTES_PER_STEP. */
  perHandle?: PerHandleMeasures[];
}

/** A derived quantity: a value when derivable, or null + a reason when not. */
export interface DerivedMeasure {
  value: number | null;
  unavailable_reason: string | null;
}

/** Where the contention bites — a station it overlaps, a named place close by
 *  (`near`), else the cell. */
export interface ContentionLocation {
  kind: 'station' | 'near' | 'cell' | 'none';
  name: string | null;
  cell: [number, number] | null;
}

/** The four quantities the panel derives per contending handle (Task 1). */
export interface PerHandleMeasures {
  /** The handle — train names stay frontend, so this is a handle, not a name. */
  agentHandle: number;
  /** Step the handle first enters a window cell (null if it never does). */
  baselineOrder: DerivedMeasure;
  /** Steps the handle occupies window cells (null if it never enters). */
  headway: DerivedMeasure;
  /** Overdue steps vs. latest_arrival (the serializer.py formula; 0 while not
   *  overdue or already arrived). */
  entryDelay: DerivedMeasure;
  /** latest_arrival at the waypoint nearest the window minus elapsed. */
  slack: DerivedMeasure;
}

/** Response of `GET /hmi/contentions`: the contention groups plus the
 *  forecast budget the panel states on screen.
 *
 *  `horizonSteps` is a **compute budget** — how far the forecast branch
 *  looked ahead — not a reliability statement. The strategy-forecast panel's
 *  `horizonMinutes` (which shrinks with load) is the reliability statement;
 *  the two are deliberately different (spec §8). The panel renders this budget
 *  in minutes via the shared `MINUTES_PER_STEP` convention. */
export interface ContentionsResponse {
  /** How far `run_branch` looked ahead, in simulation steps. */
  horizonSteps: number;
  /** Contention groups, most-urgent first. Empty when the network runs to plan. */
  groups: ContentionGroup[];
  /** Only with `?trajectories=true`: the forecast branch's train positions per
   *  handle — the course the contentions were found on. */
  trajectories?: { [handle: string]: { step: number; row: number; col: number; dir?: number }[] };
}

export type AppEvent =
  | { type: 'SIMULATION_TIME_CHANGED'; time: number }
  | { type: 'FOCUS_INFRASTRUCTURE_ELEMENT'; kind: 'switch' | 'signal' | 'train'; id: string }
  | { type: 'KPI_FILTER_CHANGED'; priorities: KpiPriorities }
  | { type: 'SCENARIO_CONFIRMED'; scenarioId: string }
  | { type: 'SCENARIO_SIMULATED'; scenarioId: string }
  | { type: 'LAYER_VISIBILITY_CHANGED'; layers: LayerVisibility }
  | { type: 'NOTIFICATION_RAISED'; notification: AppNotification }
  | { type: 'NOTIFICATION_DISMISSED'; notificationId: string }
  | { type: 'RECOMMENDATION_FEEDBACK'; recId: string; thumbsUp: boolean }
  | { type: 'RECOMMENDATION_ACCEPTED'; recId: string };

export type AppEventType = AppEvent['type'];
