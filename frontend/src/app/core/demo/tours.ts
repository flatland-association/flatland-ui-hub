import { InteractionMode } from '../events/event-types';
import { PolicyName } from '../models';
import { Lang } from '../i18n/language.service';
import { PreparedDispatcherDemoKey } from '../dispatcher';

/**
 * Tours — the guided walks, as data.
 *
 * Until now a tour was hardcoded in three unconnected places: the mode sequence
 * in `SessionStore.demoSequence`, the intro copy in `MODE_INTROS`, and the
 * environment in `AppComponent.guidedDemoEnvOpts()`. The "Director Demo" button
 * was a fourth, degenerate copy of the same idea. Adding a layout variant meant
 * editing code in all of them.
 *
 * A tour pins everything: which modes, in which order, in which layout, on which
 * environment, with or without the survey. That is what makes it the simplest
 * entry point on the start screen — there is nothing left to configure, so the
 * person chooses one thing and presses start.
 *
 * This is the first slice of the `Tour` entity in
 * docs/plans/scenario-infrastructure-gallery.md §4.6. Deliberately *not* here
 * yet: the `setupId` reference (Setups do not exist), the per-mode event re-draw
 * (the event budget is unbuilt), and `Experiment` (§4.7 — a different entity,
 * not a flag on this one).
 */
/** The groups of the Introduction door's tour list, in display order
 *  (docs/plans/tour-picker-groups.md D1). */
export const TOUR_GROUPS = ['introduction', 'recommendation', 'co-learning', 'director', 'learning', 'watch'] as const;
export type TourGroup = (typeof TOUR_GROUPS)[number];

export interface Tour {
  id: string;
  /** Enforce "Study logging" on or off for this tour's runs, over the
   *  participant's setting (docs/experiment-logging.md). Unset: the setting decides. */
  studyLogging?: boolean;
  /** Ask "Aktuelles Szenario abschliessen?" before a mode is finished by hand;
   *  `false` = finish at once (#180, docs/plans/confirm-finish-scenario.md).
   *  Absent = ask. */
  finishConfirm?: boolean;
  /** Shown in the picker. */
  name: string;
  /** One sentence: what this tour shows, and what it costs in minutes. */
  description: string;
  /**
   * Which start-screen door offers this tour. Omitted (or 'tour') means the
   * "Introduction" door's tour picker; 'experiments' moves it into the
   * Experiments door instead — for a tour whose point is its survey, that is
   * where a facilitator looks for it, alongside the study conditions.
   */
  door?: 'tour' | 'experiments';
  /** Where the Introduction door lists this tour. Required for that door. */
  group?: TourGroup;
  /**
   * The prepared dispatcher run this tour starts (the recipe is the backend's
   * `/dispatcher/demos`): the synthetic dispatcher alone, or `team`, where a
   * digital shift partner proposes and the human approves. It starts at once, with no opening pages, and
   * carries no run reference (docs/plans/tour-picker-groups.md D5, D6).
   */
  dispatcherDemo?: PreparedDispatcherDemoKey;
  /** The modes, in order. One entry is a legitimate tour, not a special case. */
  modes: InteractionMode[];
  /**
   * Which layout the tour runs in. `'system'` is the hardcoded default layout;
   * anything else is a preset id. This is the field that makes "the same tour in
   * the old and in the new layout" a choice instead of a code change.
   */
  layout: 'system' | string;
  /** Which environment, by the id the Infrastructure picker uses. */
  infrastructureId: string;
  /** Whether each mode ends with the post-session survey. */
  surveyAfterEachMode: boolean;
  /**
   * Which survey parts (`SURVEY_PARTS` ids) the tour's questionnaire asks.
   * Omitted means the selection in Settings.
   */
  surveyParts?: readonly string[];
  /** Rough wall-clock budget, so a facilitator can plan. */
  expectedMinutes: number;
  /** Scripted disturbances of the scenario to switch on, by id. */
  disturbanceIds?: string[];
  /**
   * Per leg (index of `modes`), the scripted disturbances of that leg. A tour
   * with this field starts every leg on a fresh session of the same scenario
   * with that leg's disturbances, instead of replaying the first one — two
   * shifts with two different incidents. Leg 0 overrides `disturbanceIds`.
   */
  legDisturbanceIds?: string[][];
  /**
   * Play tempo the tour opens on, as a level of the shared 1–5 scale
   * (`core/play-speed.ts`). Omitted means the interactive default, level 4 at
   * 3 steps/s. Director-only tours explicitly use level 2 at 0.5 steps/s to
   * leave time for the strategy plans to finish and for the human to decide.
   *
   * Only sets the starting tempo; the tempo control still belongs to the operator.
   */
  playSpeedLevel?: number;
  /** Fixed horizon used by a trained policy; also retained on restart. */
  maxEpisodeSteps?: number;
  /**
   * Elapsed step the tour opens on. The session steps there by itself before
   * handing over (`SessionStore` → `_autoAdvanceToOpeningState`); omitted means
   * the usual start, as soon as the first train moves.
   *
   * A Director tour needs this because its strategy options are a *re-plan* of a
   * plan already running: planned fresh, all three options are the plan the
   * Director just committed, so all three tiles read "changes nothing". Which
   * step is far enough is a property of the scenario, measured per tour.
   */
  openAtStep?: number;
  /** Opening/closing pages around the modes (`core/demo/tour-briefings.ts`). */
  briefingId?: string;
  /**
   * The same briefing written per language, picked by the app language (English
   * when the language has none). Wins over `briefingId`. A tour's pages are
   * authored text, not keys, so a tour shown in two languages carries two
   * briefings — but it is one tour, not two entries in the picker.
   */
  briefingIds?: Partial<Record<Lang, string>>;
  /**
   * The tour's **live** variant, when it has one: random breakdowns instead of
   * the scripted disturbance, reproducible by seed
   * (docs/plans/live-tours-shift-rounds.md §2). The rate is per train and step,
   * tuned per scenario to about one or two breakdowns in a run.
   */
  live?: TourLive;
  /**
   * The policy every leg runs under, by registry id (e.g. `learned_ppo`). Wins
   * over the mode's own choice — Director's planner included — so a tour about
   * a learned policy keeps it in every mode. Omitted: the mode decides, as
   * before. A tour with a policy starts every leg on a fresh session.
   */
  policy?: string;
  /**
   * Per leg (index of `modes`), a policy that wins over `policy`.
   * `TRAINED_POLICY` stands for the model trained in this run of the tour (the
   * MARL lab tour's debrief); before one exists, the leg falls back to `policy`.
   */
  legPolicies?: (string | undefined)[];
}

/** `Tour.legPolicies` sentinel: the model trained in this run of the tour. */
export const TRAINED_POLICY = '@trained';

/** The policy leg `leg` of `tour` runs under, or undefined when the mode decides. */
export function tourLegPolicy(tour: Tour, leg: number, trained: string | null): string | undefined {
  const wanted = tour.legPolicies?.[leg] ?? tour.policy;
  if (wanted === TRAINED_POLICY) return trained ?? tour.policy;
  return wanted;
}

export interface TourLive {
  malfunctionRate: number;
  minDuration: number;
  maxDuration: number;
  /** Briefings for the live variant: the situation, not the scripted plot. */
  briefingIds: Partial<Record<Lang, string>>;
}

export type TourVariant = 'scripted' | 'live';

/** Separate actor demos: the participant conditions retain their original driver. */
export const UC2_RL_TOURS: Tour[] = [
  ['uc2-rl-tutorial', 'tutorial', 'Tutorial'],
  ['uc2-rl-1', 'uc2-1', 'UC2-1'],
  ['uc2-rl-2', 'uc2-2', 'UC2-2'],
  ['uc2-rl-3', 'uc2-3', 'UC2-3'],
  ['uc2-rl-4', 'uc2-4', 'UC2-4'],
].map(([id, infrastructureId, label]) => ({
  id,
  name: `${label} · trained RL driver`,
  description: `The trained RL policy runs the original ${label} fixture with its native faults, speeds and timetable. No survey.`,
  modes: ['director'],
  group: 'watch' as const,
  layout: 'preset-uc2-rl',
  infrastructureId,
  policy: 'uc2_rl',
  surveyAfterEachMode: false,
  studyLogging: false,
  expectedMinutes: infrastructureId === 'tutorial' ? 1 : 3,
}));

/** The briefing a tour opens with in `lang`, for the scripted or the live run. */
export function tourBriefingId(
  tour: Pick<Tour, 'briefingIds' | 'briefingId' | 'live'>,
  lang: Lang,
  variant: TourVariant = 'scripted',
): string | undefined {
  if (variant === 'live' && tour.live) {
    return tour.live.briefingIds[lang] ?? tour.live.briefingIds.en;
  }
  return tour.briefingIds?.[lang] ?? tour.briefingIds?.en ?? tour.briefingId;
}

export const TOURS: Tour[] = [
  {
    id: 'three-modes-original',
    group: 'introduction',
    name: 'Three modes · original layout',
    description:
      'The same conflict handled in all three modes — Recommendation, Co-Learning, Director — in the hardcoded default layout, with a short survey after each.',
    modes: ['recommendation', 'co-learning', 'director'],
    layout: 'system',
    infrastructureId: 'guided-demo',
    surveyAfterEachMode: true,
    expectedMinutes: 20,
  },
  {
    // The Co-Learning interview (CAS thesis): the German briefing is the
    // interview instrument, the English one is for showing it. Old links
    // (`co-learning-monte-carlo-interviews`, `-en`) resolve here with their
    // language — see TOUR_ALIASES.
    id: 'colearning-interview',
    group: 'co-learning',
    name: 'Co-learning Monte Carlo Interviews',
    description:
      'Introduction to the topic and aim of the interview, then the Walensee disruption in Co-Learning mode with the modules marked, and finally all modules with learning theory. No survey: the interview asks the questions.',
    modes: ['co-learning'],
    layout: 'preset-colearning-interview',
    infrastructureId: 'pf-ch-wn-wal-long-approach',
    disturbanceIds: ['interview-e1-breakdown-single-track'],
    surveyAfterEachMode: false,
    expectedMinutes: 15,
    briefingIds: { de: 'co-learning-cost-benefit', en: 'co-learning-cost-benefit-en' },
  },
  {
    // The interview tour with the harder incident: a counter-train comes up to
    // the blocked single-track section, and the AI proposes something other than
    // the plan (docs/plans/colearning-monte-carlo-interviews-tour.md §6c). The
    // original above stays the thesis instrument.
    id: 'colearning-interview-counter-train',
    group: 'co-learning',
    name: 'Co-learning interviews · counter-train',
    description:
      'The interview walk-through with a harder incident: a train stops inside the Walensee single-track section while another comes the other way, and the AI proposes something other than the plan. No survey: the interview asks the questions.',
    modes: ['co-learning'],
    layout: 'preset-colearning-interview',
    infrastructureId: 'pf-ch-wn-wal-long-approach',
    disturbanceIds: ['advanced-e2-breakdown-counter-train'],
    surveyAfterEachMode: false,
    expectedMinutes: 15,
    briefingIds: { de: 'co-learning-cost-benefit-counter-train', en: 'co-learning-cost-benefit-counter-train-en' },
  },
  {
    // The interview walk-through without the interview: no Monte-Carlo
    // opening, no closing overview, but all nine steps and the full debrief,
    // then a short questionnaire (Co-Learning items, NASA-TLX, UEQ-S).
    id: 'colearning-walkthrough-survey',
    group: 'co-learning',
    name: 'Co-Learning: walk-through with survey',
    description:
      'The Walensee disruption in Co-Learning mode with the modules marked, through the shift summary, event simulation and AI-learns card, then a short questionnaire: Co-Learning, workload (NASA-TLX) and user experience (UEQ-S).',
    modes: ['co-learning'],
    layout: 'preset-colearning-interview',
    infrastructureId: 'pf-ch-wn-wal-long-approach',
    disturbanceIds: ['interview-e1-breakdown-single-track'],
    surveyAfterEachMode: true,
    surveyParts: ['mode', 'nasa-tlx', 'ueq-s'],
    expectedMinutes: 20,
    briefingIds: { de: 'colearning-walkthrough-survey', en: 'colearning-walkthrough-survey-en' },
  },
  {
    // The advanced Co-Learning tour: the walk-through without the interview,
    // where the Event Simulation is played from a checkpoint instead of read
    // from precomputed cards, then a second shift in which a rule confirmed in
    // the first one shows up. Plan: docs/plans/colearning-advanced-tour.md.
    id: 'colearning-advanced',
    group: 'co-learning',
    name: 'Co-Learning advanced: play the sandbox',
    description:
      'The Walensee single-track section with a train broken down in it and a counter-train approaching, in Co-Learning mode with the modules marked; after the shift the decision moment is replayed in the sandbox with other options (hold until a chosen step, proceed, reroute), each simulated to the end and compared with your run. No survey.',
    modes: ['co-learning', 'co-learning'],
    layout: 'preset-colearning-interview',
    infrastructureId: 'pf-ch-wn-wal-long-approach',
    disturbanceIds: ['advanced-e2-breakdown-counter-train'],
    // Shift 2: the same pattern (a long block, a reroute available), another
    // situation (a follower instead of a counter-train).
    legDisturbanceIds: [['advanced-e2-breakdown-counter-train'], ['advanced-shift2-e1-breakdown-follower']],
    surveyAfterEachMode: false,
    expectedMinutes: 30,
    briefingIds: { de: 'colearning-advanced', en: 'colearning-advanced-en' },
  },
  {
    // The advanced tour ordered by Kolb's learning cycle, with the Kolb
    // widgets: deviation radar left, track occupancy as a centre tab, staged
    // dispositions with an expectation and connections right.
    // Plan: docs/plans/colearning-kolb-tour.md.
    id: 'colearning-kolb',
    group: 'co-learning',
    name: 'Co-Learning Kolb: experience, observe, understand, try out',
    description:
      'The Walensee single-track disruption in Co-Learning mode, guided through Kolb’s four learning phases: watch deviations grow, compare options, decide and give a reason, then stage a measure with a written expectation and check it. Debrief in the same order: shift summary, what the AI learned, event simulation. No survey.',
    modes: ['co-learning', 'co-learning'],
    layout: 'preset-colearning-kolb',
    // Long approach plus W2 (WN→ZB) with a defined connection W1→W2 at Weesen,
    // so the connection watch has a real connection to watch.
    infrastructureId: 'pf-ch-wn-wal-connections',
    disturbanceIds: ['advanced-e2-breakdown-counter-train'],
    legDisturbanceIds: [['advanced-e2-breakdown-counter-train'], ['advanced-shift2-e1-breakdown-follower']],
    surveyAfterEachMode: false,
    expectedMinutes: 30,
    briefingIds: { de: 'colearning-kolb', en: 'colearning-kolb-en' },
  },
  {
    // Exploring the ZWL on a real node: track map, diagram and
    // timetable open side by side, recommendation and train control on the
    // right.
    id: 'olten-zug-weg',
    group: 'recommendation',
    name: 'Olten: explore the time-distance diagram',
    description:
      'Recommendation mode on a busy Olten (the hour’s timetable compressed threefold, ~9 trains at once): track map, time-distance diagram and timetable open at once; once trains get in each other’s way, Combined Actions simulates keep course, a strategy switch and a PP re-plan. The diagram opens on towards Bern → towards Basel. No survey.',
    modes: ['recommendation'],
    layout: 'preset-olten-zug-weg',
    infrastructureId: 'olten-dense',
    surveyAfterEachMode: false,
    expectedMinutes: 10,
    briefingIds: { en: 'olten-zug-weg-en', de: 'olten-zug-weg-de' },
    // ~52 trains, about nine on the map at once: ~2 breakdowns per 100 steps.
    live: { malfunctionRate: 0.0005, minDuration: 10, maxDuration: 30, briefingIds: { en: 'olten-zug-weg-live-en', de: 'olten-zug-weg-live-de' } },
  },
  {
    // The corridor twin of Olten: where the simulated strategies actually differ.
    id: 'walensee-zug-weg',
    group: 'recommendation',
    name: 'Walensee: strategies on the time-distance diagram',
    description:
      'Recommendation mode on the Walensee corridor: the train due first through the single-track section breaks down in Weesen. Combined Actions compares keep course, a strategy switch and a PP re-plan, each simulated — the re-plan saves about half the delay, a strategy switch deadlocks the section. No survey.',
    modes: ['recommendation'],
    layout: 'preset-zug-weg-corridor',
    infrastructureId: 'pf-ch-wn-wal-long-approach',
    disturbanceIds: ['strategy-e1-breakdown-weesen'],
    surveyAfterEachMode: false,
    expectedMinutes: 10,
    briefingIds: { en: 'walensee-zug-weg-en', de: 'walensee-zug-weg-de' },
    // Three trains that are through in about 60 steps: 0.003 often gave none.
    live: { malfunctionRate: 0.01, minDuration: 10, maxDuration: 30, briefingIds: { en: 'walensee-zug-weg-live-en', de: 'walensee-zug-weg-live-de' } },
  },
  {
    // Online learning on the Walensee corridor (docs/plans/online-ppo-learning.md):
    // Online PPO learns continuously once started (opt-in); the Walensee
    // scenario is in its default curriculum (online_learning/config.py).
    id: 'walensee-online-learning',
    group: 'learning',
    name: 'Walensee: an AI that learns while you watch',
    description:
      'Once started, Online PPO keeps learning in the background across experiments, on a shared curriculum that includes the Walensee single-track scenario. Start it, watch stable versions being evaluated, manage which data sources are enabled, then drive with the learned policy and see the trains pass in the time-distance diagram. About 10 min, no survey.',
    modes: ['recommendation'],
    layout: 'preset-online-learning-zwl',
    infrastructureId: 'pf-ch-wn-wal-conflict',
    surveyAfterEachMode: false,
    expectedMinutes: 10,
    briefingIds: { en: 'walensee-online-learning-en', de: 'walensee-online-learning-de' },
  },
  {
    // The Recommendation layout with the AI's uncertainty next to its
    // recommendation: the same Weesen breakdown as `walensee-zug-weg`, but read
    // through the triaged event feed (C2), Impact, the policy-level
    // recommendations and Risk & Uncertainty (A1) instead of Combined Actions.
    id: 'walensee-recommendation-trust',
    group: 'recommendation',
    name: 'Walensee: the recommendation and how sure the AI is',
    description:
      'Recommendation mode on the Walensee corridor: the train due first through the single-track section breaks down in Weesen. The triaged event feed sorts what needs acting on now, Impact shows whom it affects, the AI recommends a course — and Risk & Uncertainty shows how far to rely on it before you accept or override. No survey.',
    modes: ['recommendation'],
    layout: 'preset-recommendation-trust',
    infrastructureId: 'pf-ch-wn-wal-long-approach',
    disturbanceIds: ['strategy-e1-breakdown-weesen'],
    surveyAfterEachMode: false,
    expectedMinutes: 10,
    briefingIds: { en: 'walensee-recommendation-trust-en', de: 'walensee-recommendation-trust-de' },
  },
  {
    // Director on the PF-CH corridor with stops (16 trains): the one scenario
    // where the three focuses plan differently. Walensee was tried first — with
    // three trains and no stops all three give the same plan
    // (docs/plans/tours-experiments-cleanup.md §1). Needs encoder_max_trains 16.
    id: 'corridor-director',
    group: 'director',
    name: 'PF–CH corridor: the AI dispatches (Director)',
    description:
      'Director mode on the Pfäffikon SZ–Chur corridor with sixteen trains that stop on the way: the AI dispatches every train and re-plans on its own; you choose the objective (delay, connections, stability), preview it on the map and take it over. Planning takes about a minute. No survey.',
    modes: ['director'],
    // Three zones: what the system does | overview | the choice.
    layout: 'preset-director-three-zones',
    infrastructureId: 'pf-ch-corridor-stops',
    surveyAfterEachMode: false,
    expectedMinutes: 12,
    playSpeedLevel: 2,
    briefingIds: { en: 'corridor-director-en', de: 'corridor-director-de' },
    // Sixteen trains over ~210 steps.
    live: { malfunctionRate: 0.0007, minDuration: 10, maxDuration: 30, briefingIds: { en: 'corridor-director-live-en', de: 'corridor-director-live-de' } },
  },
  {
    // Supervising the Director (docs/plans/tour-director-oversight.md): the
    // Autonomy Map says who decides what, the Optimization Monitor how far to
    // trust the plan driving. The `director-only` scenario, because it is the
    // one measured for Director; its opening step is not carried over, since
    // the A/B/C choice is not this tour's point.
    id: 'director-oversight',
    group: 'director',
    name: 'Walensee: supervise the AI (Director)',
    description:
      'Director mode on the Walensee corridor with a train running late into the single-track section. The Autonomy Map shows who decides what in this mode, the Optimization Monitor what kind of plan drives the trains, when it was last replaced and what the model does not see. About 8 min, no survey.',
    modes: ['director'],
    layout: 'preset-director-oversight',
    infrastructureId: 'pf-ch-wn-wal-long-approach',
    disturbanceIds: ['e1-late-into-the-section'],
    surveyAfterEachMode: false,
    expectedMinutes: 8,
    playSpeedLevel: 2,
    briefingIds: { en: 'director-oversight-en', de: 'director-oversight-de' },
  },
  {
    // The MARL lab loop (docs/plans/marl-lab-tour.md, variant A), once per
    // mode: watch the learned policy alone, step in, train it on your
    // interventions from the browser, drive again with your model. The
    // wn–wal conflict is where the ECML policy deadlocks alone (1/3 arrive)
    // and one correction at the WN switch gets all three home.
    id: 'marl-lab-colearning',
    group: 'learning',
    name: 'MARL lab · Co-Learning: correct the AI and retrain it',
    description:
      'A learned AI policy drives the Walensee single-track conflict. Watch it alone, then step in where you judge it right — the options stay neutral — train the AI on your interventions in the browser (seconds), and drive again with your model. About 15 minutes, no survey.',
    modes: ['co-learning', 'co-learning', 'co-learning'],
    layout: 'preset-marl-lab',
    infrastructureId: 'pf-ch-wn-wal-conflict',
    policy: 'learned_ppo',
    legPolicies: [undefined, undefined, TRAINED_POLICY],
    // Run 3 adds a breakdown on top: W1 stands 8 steps in the single-track
    // section the person corrected. Measured: ECML alone 0/3, the model
    // trained on the one Weesen intervention (KL 3) 3/3.
    legDisturbanceIds: [[], [], ['w1-door-fault']],
    surveyAfterEachMode: false,
    expectedMinutes: 15,
    briefingIds: { en: 'marl-lab-colearning-en', de: 'marl-lab-colearning-de' },
  },
  {
    // The same loop in Director: the learned policy drives autonomously, the
    // person supervises and overrides a train where they would not let it go.
    id: 'marl-lab-director',
    group: 'learning',
    name: 'MARL lab · Director: supervise the AI and retrain it',
    description:
      'A learned AI policy drives the Walensee single-track conflict on its own. Watch it alone, then supervise and overrule it where it is about to go wrong, train the AI on your interventions in the browser (seconds), and let your model drive. About 15 minutes, no survey.',
    modes: ['director', 'director', 'director'],
    layout: 'preset-marl-lab-director',
    infrastructureId: 'pf-ch-wn-wal-conflict',
    policy: 'learned_ppo',
    legPolicies: [undefined, undefined, TRAINED_POLICY],
    // Run 3 adds a breakdown on top: W1 stands 8 steps in the single-track
    // section the person corrected. Measured: ECML alone 0/3, the model
    // trained on the one Weesen intervention (KL 3) 3/3.
    legDisturbanceIds: [[], [], ['w1-door-fault']],
    surveyAfterEachMode: false,
    expectedMinutes: 15,
    briefingIds: { en: 'marl-lab-director-en', de: 'marl-lab-director-de' },
  },
  {
    id: 'director-only',
    group: 'director',
    name: 'Director only',
    description:
      'Straight into the Director screen — strategy tiles, forecast, AI-activity feed — with no walk and no survey. For showing that screen on its own.',
    modes: ['director'],
    layout: 'system',
    // The PF-CH corridor rather than the generated demo network, because the
    // Director's map surfaces are built on a line and fall apart on a ring. On
    // the generated 36 x 24 network the deviating stretches of all three options
    // occupy the same columns (measured: 0..17 of 36 at every sampled step), so
    // the option bars would be three bars of equal length; on the corridor they
    // measure 40-45 of 191 and differ per option. The corridor also leaves the
    // vertical room the bars are drawn in — a 21:1 network in a wide panel makes
    // `viewBox()` stretch the height, a 1.5:1 one makes it stretch the width.
    // Needs the raised encoder caps (app/config.py); see there for what that is
    // and is not known to be safe.
    //
    // The long-approach variant, because this tour is about the choice between
    // the three objectives, and this is the scenario measured where the three
    // options are actually three plans. Sampled every few steps under
    // `goal_directed` from step 1, with `e1-late-into-the-section` on:
    //
    //   steps 1-6    A differs, B and C are the running plan or equal to it
    //   step 8 on    all three plans differ pairwise
    //   step 20 on   all three differ *and* none of them is empty
    //
    // `pf-ch-wn-wal-conflict`, which this tour used before, gives one plan under
    // all three objectives at every step sampled (1 to 50) — three identical
    // tiles, which is what the screen then reports. It was chosen for a different
    // reason: it is the scenario where the Director's planning beats the default
    // heuristic after a disruption (82 steps against 66). That comparison is not
    // what this tour shows, and here it is the other way round — undisturbed,
    // `deadlock_avoidance` gets the three trains home in 78 steps against the
    // Director's 90. The tour claims the choice, not the win.
    infrastructureId: 'pf-ch-wn-wal-long-approach',
    disturbanceIds: ['e1-late-into-the-section'],
    // Open where the three options are three plans and none of them empty — the
    // first such step measured on this scenario (see the table above). Before it
    // the screen is correct and useless: it says the objective changes nothing,
    // because at that point it does not.
    openAtStep: 20,
    surveyAfterEachMode: false,
    expectedMinutes: 6,
    playSpeedLevel: 2,
  },
  {
    id: 'dispatcher-recommendation',
    group: 'watch',
    dispatcherDemo: 'recommendation',
    name: 'Recommendation: breakdown and reroute',
    description: 'A train breaks down. Watch the dispatcher plan and accept a reroute after three decision ticks.',
    modes: ['recommendation'],
    layout: 'preset-recommendation-study3',
    infrastructureId: 'pf-ch-wn-wal-long-approach',
    surveyAfterEachMode: false,
    expectedMinutes: 3,
  },
  {
    id: 'dispatcher-director',
    group: 'watch',
    dispatcherDemo: 'director',
    name: 'Director: a goal change in the running plan',
    description: 'Watch the dispatcher set goal weights, then change punctuality priority. See when the controller plan adopts them.',
    modes: ['director'],
    layout: 'preset-director-three-zones',
    infrastructureId: 'pf-ch-wn-wal-long-approach',
    surveyAfterEachMode: false,
    expectedMinutes: 3,
  },
  {
    id: 'dispatcher-team',
    group: 'watch',
    dispatcherDemo: 'team',
    name: 'Team: you and a digital shift partner',
    description: 'A train breaks down. The digital shift partner proposes a reroute and waits: nothing happens until you approve or decline it.',
    modes: ['recommendation'],
    layout: 'preset-recommendation-study3',
    infrastructureId: 'pf-ch-wn-wal-long-approach',
    surveyAfterEachMode: false,
    expectedMinutes: 3,
  },
  {
    // A whole shift (docs/plans/dispatcher-shift-v2.md): 16 trains on the
    // corridor with several authored incidents. No map focus: the whole line matters.
    id: 'dispatcher-shift',
    group: 'watch',
    dispatcherDemo: 'shift',
    name: 'A whole shift: watch the dispatcher',
    description: '16 trains, several incidents. Watch the synthetic dispatcher work through a whole shift.',
    modes: ['recommendation'],
    layout: 'preset-recommendation-study3',
    infrastructureId: 'pf-ch-corridor-stops',
    surveyAfterEachMode: false,
    expectedMinutes: 6,
  },
  {
    id: 'dispatcher-shift-team',
    group: 'watch',
    dispatcherDemo: 'shift-team',
    name: 'A whole shift: you and the shift partner',
    description: '16 trains, several incidents. The digital shift partner proposes; you approve or decline each step.',
    modes: ['recommendation'],
    layout: 'preset-recommendation-study3',
    infrastructureId: 'pf-ch-corridor-stops',
    surveyAfterEachMode: false,
    expectedMinutes: 10,
  },
  {
    id: 'pf-ch-rl-corridor',
    group: 'watch',
    name: 'PF-CH · trained RL dispatcher',
    description: 'Sixteen trains, 48 required stops and four scripted faults. A trained RL policy drives this known demo. Other timetables are outside the demonstrated scope. About 3 minutes, no survey.',
    modes: ['director'],
    layout: 'preset-pf-ch-rl',
    infrastructureId: 'pf-ch-corridor-stops',
    disturbanceIds: ['corridor-shift-incidents'],
    policy: 'pf_ch_rl',
    maxEpisodeSteps: 320,
    surveyAfterEachMode: false,
    studyLogging: false,
    expectedMinutes: 3,
  },
  ...UC2_RL_TOURS,
];

/**
 * Ids of tours that used to be one entry per language. A link to one opens the
 * merged tour in that language, so links already handed out (interview
 * invitations, slides) keep showing what they showed.
 */
export const TOUR_ALIASES: Readonly<Record<string, { id: string; lang: Lang }>> = {
  'co-learning-monte-carlo-interviews': { id: 'colearning-interview', lang: 'de' },
  'co-learning-monte-carlo-interviews-en': { id: 'colearning-interview', lang: 'en' },
  'olten-zug-weg-en': { id: 'olten-zug-weg', lang: 'en' },
  'olten-zug-weg-de': { id: 'olten-zug-weg', lang: 'de' },
  'walensee-zug-weg-en': { id: 'walensee-zug-weg', lang: 'en' },
  'walensee-zug-weg-de': { id: 'walensee-zug-weg', lang: 'de' },
};

export function tourById(id: string): Tour | undefined {
  return TOURS.find((t) => t.id === (TOUR_ALIASES[id]?.id ?? id));
}
