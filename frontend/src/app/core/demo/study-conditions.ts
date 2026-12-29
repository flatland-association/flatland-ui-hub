import { InteractionMode } from '../events/event-types';
import { PolicyName } from '../models';
import { Lang } from '../i18n/language.service';
import { ModeIntro } from './mode-intro-configs';
import { briefingById } from './tour-briefings';
import { DEFAULT_SURVEY_PARTS, PLAN_B_FINAL_PART } from '../survey/survey-configs';

/**
 * Experiment conditions — the Experiments door of the start screen.
 *
 * A condition pins the layout and the mode it was designed for; Study 3 also
 * pins the scenario, its disturbance and where the map looks, so every
 * participant meets the same situation. Each ends in the same questionnaire
 * (`surveyParts`), built from the validated AI4REALNET/hmisurveys instruments
 * (docs/plans/tours-experiments-cleanup.md §3).
 *
 * A condition with `legs` is a guided condition (docs/plans/experiment-workflow.md):
 * a briefing, then one scenario after the other, the Schichtbilanz over all of
 * them (unless `shiftSummary: false`), the questionnaire, and one saved
 * record. One condition id is one execution by one expert; the order of the
 * scenarios is authored per condition, not computed.
 */
export interface StudyCondition {
  layoutId: string;
  /** Enforce "Study logging" on or off for this condition's runs, over the
   *  participant's setting (docs/experiment-logging.md). Unset: the setting decides. */
  studyLogging?: boolean;
  mode: InteractionMode;
  /** Shown in the picker; experiment names stay English, like the questionnaires. */
  label: string;
  /** Fixed scenario (preset id). Without one the Experiments door offers every scenario with a plan. */
  scenarioId?: string;
  /** Disturbances switched on with the fixed scenario. */
  disturbanceIds?: string[];
  /** Questionnaire parts, fixed per condition so every run answers the same items.
   *  For a guided condition: the final questionnaire, after the Schichtbilanz (if any). */
  surveyParts: readonly string[];
  /** Needed once several conditions share a layout; records and deep links use `conditionId()`. */
  id?: string;
  /** The start-screen door that offers this condition. Absent: the Experiments
   *  door. 'workshop': the Workshop door, so a workshop's runs are not mixed
   *  with the study conditions. The deep link stays `#/experiment/<id>`. */
  door?: 'workshop';
  /** i18n key of the name participants see (footer, picker); `label` stays the English fallback. */
  labelKey?: string;
  /** The briefing per language: opening pages, intro cards, guide, Schichtbilanz. Required with `legs`. */
  briefingIds?: Partial<Record<Lang, string>>;
  /** A guided condition: its scenarios in run order. One leg is valid ("⟨name⟩ (1/1)"). */
  legs?: ExperimentLeg[];
  /** Questionnaire after each leg; absent = none. */
  legSurveyParts?: readonly string[];
  /** The policy every leg runs, set at each leg's start; absent = the session's own. */
  policy?: PolicyName;
  /** The agent behind the KI column of Plan / KI / Mensch (backend `app.core.proposal_agents`),
   *  e.g. `uc2_rl` for the trained UC2 model; absent = the backend default (`pp_replan`).
   *  Legs the agent cannot serve (another infrastructure) fall back to the default
   *  (docs/plans/uc2-rl-proposal-agent.md). */
  proposalAgent?: string;
  /** The Schichtbilanz after the last leg; `false` = straight to the final
   *  questionnaire (#174, docs/plans/remove-shift-summary.md). Absent = shown.
   *  Only for a guided condition. */
  shiftSummary?: boolean;
  /** Ask "Aktuelles Szenario abschliessen?" before a leg is finished by hand;
   *  `false` = finish at once (#180, docs/plans/confirm-finish-scenario.md).
   *  Absent = ask. */
  finishConfirm?: boolean;
  /** Not offered in the picker, but still found by id: deep links, resume,
   *  replay and records (Plan B round 1's participants, kept for replay;
   *  docs/plans/plan-b-round2-experiments.md item 1). Absent = offered. */
  unlisted?: boolean;
}

/** One leg of a guided condition: one "Szenario" the participant works through.
 *  Layout and mode are the condition's, so every leg shares them. */
export interface ExperimentLeg {
  /** Stable, logged, never the displayed label. */
  id: string;
  /** i18n key (`experimentLegs.*`): shown as "⟨name⟩ (k/N)", kept in records.
   *  Absent: the scenario's title (an experiment scenario's `scenario.json`). */
  nameKey?: string;
  /** scenario_presets.py id, as on the condition. */
  scenarioId: string;
  /** One per leg (one Betrieb round per scenario). */
  disturbanceIds: string[];
  /** Pinned: what makes the leg reproducible. */
  seed: number;
  /** Own intro card per UI language, English as the fallback; otherwise the
   *  briefing's `modeIntros[mode]`. Carried by the leg, not by position, so a
   *  shared leg keeps it at any position. */
  intro?: Partial<Record<Lang, ModeIntro>>;
  /** Time-distance section; wins over the briefing's. */
  zwlRoute?: { from: string; to: string };
  playSpeedLevel?: number;
  openAtStep?: number;
}

/** The id records, deep links and the picker use: the four study conditions keep their layout id. */
export function conditionId(c: StudyCondition): string {
  return c.id ?? c.layoutId;
}

/** A condition with legs runs guided (briefing, intro cards, guide, Schichtbilanz if any). */
export function isGuidedCondition(c: StudyCondition | null | undefined): boolean {
  return !!c?.legs?.length;
}

/** A condition of the Workshop door (`door: 'workshop'`). */
export function isWorkshopCondition(c: StudyCondition | null | undefined): boolean {
  return c?.door === 'workshop';
}

/** The Schichtbilanz follows the last leg, unless the condition leaves it out (#174). */
export function hasShiftSummary(c: StudyCondition | null | undefined): boolean {
  return c?.shiftSummary !== false;
}

/** A hand-made finish asks first, unless the condition or tour turns it off (#180). */
export function hasFinishConfirm(c: { finishConfirm?: boolean } | null | undefined): boolean {
  return c?.finishConfirm !== false;
}

/** The final questionnaire follows, unless the condition has none (`surveyParts: []`,
 *  a tutorial; docs/plans/plan-b-round2-experiments.md item 5). */
export function hasFinalSurvey(c: StudyCondition | null | undefined): boolean {
  return (c?.surveyParts.length ?? 0) > 0;
}

/** The preset a condition starts on: its fixed scenario, or its first leg's. */
export function conditionScenarioId(c: StudyCondition): string | undefined {
  return c.legs?.[0]?.scenarioId ?? c.scenarioId;
}

/** TLX, Jian trust and perceived understanding, plus open feedback. */
const STUDY_SURVEY = ['nasa-tlx', 'trust', 'understanding', 'open'] as const;

/** The Walensee case where the strategies clearly differ (PP beats the plan). */
const WALENSEE = {
  scenarioId: 'pf-ch-wn-wal-long-approach',
  disturbanceIds: ['strategy-e1-breakdown-weesen'],
};

// ── Shared legs ────────────────────────────────────────────────────────────
// Written once, referenced by every condition that runs them, so `legId`
// names the same scenario across conditions. Placeholders until the six
// study networks exist (docs/plans/experiment-workflow.md §2b, Q13).

/** The guided studies' legs open at "Normal" (level 2), the tempo they were
 *  designed and run at. Pinned on the leg, so a change of the interactive
 *  default (`PLAY_SPEED_DEFAULT_LEVEL`, raised to 4 for online learning) does
 *  not speed up a study: a Plan B scenario's `seconds_per_step` is the pace at
 *  this level, and level 4 plays six times as fast. */
const STUDY_LEG_SPEED = 2;

/** Walensee, a train stops in the single-track section (today's guided experiment). */
export const WAL_SINGLE_TRACK: ExperimentLeg = {
  id: 'wal-single-track',
  nameKey: 'experimentLegs.walSingleTrack',
  scenarioId: 'pf-ch-wn-wal-long-approach',
  disturbanceIds: ['interview-e1-breakdown-single-track'],
  seed: 42,
  playSpeedLevel: STUDY_LEG_SPEED,
};

/** The guided experiment's own card, with this leg's situation. The briefing
 *  runs in German (`TourBriefing.language`), so German is the one language.
 *  From the two-leg briefing: it counts the six steps a leg's strip shows. */
const WAL_FOLLOWER_INTRO_DE: ModeIntro = {
  ...briefingById('colearning-experiment-2x')!.modeIntros!['co-learning']!,
  title: 'Ein Zug steht, der nächste läuft auf',
  whatHappens:
    'Dieselbe Strecke am Walensee, eine neue Lage. Ein Zug bleibt im Einspurabschnitt stehen, und der Zug dahinter läuft auf ihn auf. Wie es weitergeht, entscheidest du.',
};

/** Walensee, the second shift of the advanced tour: a follower runs up on the stopped train. */
export const WAL_FOLLOWER: ExperimentLeg = {
  id: 'wal-follower',
  nameKey: 'experimentLegs.walFollower',
  scenarioId: 'pf-ch-wn-wal-long-approach',
  disturbanceIds: ['advanced-shift2-e1-breakdown-follower'],
  seed: 42,
  playSpeedLevel: STUDY_LEG_SPEED,
  intro: { de: WAL_FOLLOWER_INTRO_DE },
};

// ── Plan B (issue #145, "user studies FHNW & SBB") ──────────────────────────
// docs/plans/experiment-scenario-import.md §4. One condition per participant,
// so each run is identifiable in the interaction log without a participant-id
// concept. All ten name the same layout, `preset-plan-b`, whose `ui` block is
// the restriction the study is about (docs/plans/configurable-ui-plan.md §5.2).
// Each runs the tutorial first, then the four UC2 scenarios in the
// participant's order; every scenario is a `.pkl` that holds the whole
// simulation, so no disturbances on top and one seed for all.

/** An experiment scenario as a leg: named by its `scenario.json` title. */
function scenarioLeg(scenarioId: string): ExperimentLeg {
  return { id: scenarioId, scenarioId, disturbanceIds: [], seed: 42, playSpeedLevel: STUDY_LEG_SPEED };
}

/** The practice scenario every Plan B participant starts with. */
export const PLAN_B_TUTORIAL: ExperimentLeg = scenarioLeg('tutorial');
export const UC2_LEGS: Record<string, ExperimentLeg> = Object.fromEntries(
  ['uc2-1', 'uc2-2', 'uc2-3', 'uc2-4'].map((id) => [id, scenarioLeg(id)]),
);

/** The four UC2 scenarios per participant, in run order after the tutorial.
 *  Drawn at random once (Python `random.Random(20261107).shuffle`, plan §4)
 *  and fixed here: a participant's order never changes between runs. */
export const PLAN_B_ORDERS: readonly (readonly string[])[] = [
  ['uc2-3', 'uc2-1', 'uc2-2', 'uc2-4'], // p01
  ['uc2-1', 'uc2-4', 'uc2-3', 'uc2-2'], // p02
  ['uc2-4', 'uc2-3', 'uc2-1', 'uc2-2'], // p03
  ['uc2-2', 'uc2-4', 'uc2-1', 'uc2-3'], // p04
  ['uc2-3', 'uc2-1', 'uc2-4', 'uc2-2'], // p05
  ['uc2-4', 'uc2-2', 'uc2-1', 'uc2-3'], // p06
  ['uc2-4', 'uc2-1', 'uc2-3', 'uc2-2'], // p07
  ['uc2-2', 'uc2-1', 'uc2-4', 'uc2-3'], // p08
  ['uc2-2', 'uc2-1', 'uc2-3', 'uc2-4'], // p09
  ['uc2-2', 'uc2-4', 'uc2-3', 'uc2-1'], // p10
];

/** `plan-b-p01` … `plan-b-p10`. Lab runs always record ("Study logging" enforced). */
const PLAN_B_CONDITIONS: StudyCondition[] = PLAN_B_ORDERS.map((order, i) => {
  const n = String(i + 1).padStart(2, '0');
  return {
    id: `plan-b-p${n}`,
    layoutId: 'preset-plan-b',
    mode: 'co-learning',
    label: `Plan B · participant ${n}`,
    labelKey: `tours.plan-b-p${n}.name`,
    studyLogging: true,
    briefingIds: { de: 'plan-b', en: 'plan-b' },
    policy: 'deadlock_avoidance',
    // The AI's suggestions come from the trained UC2 model (docs/plans/uc2-rl-proposal-agent.md).
    proposalAgent: 'uc2_rl',
    shiftSummary: false,
    // The study's own final questionnaire (plan §3.10), once, after the last scenario.
    surveyParts: [PLAN_B_FINAL_PART],
    legs: [PLAN_B_TUTORIAL, ...order.map((id) => UC2_LEGS[id])],
    // Round 1 is over: p01 stays offered as its example, the others only for
    // replay and deep links (docs/plans/plan-b-round2-experiments.md item 1).
    ...(i > 0 ? { unlisted: true } : {}),
  };
});

// ── Workshop "Supportive AI & Co-Learning" ──────────────────────────────────
// docs/plans/workshop-supportive-ai-colearning.md §3. Every participant runs
// two conditions back to back, one per interaction concept, on two different
// Walensee incidents. Group A: ws-a1 then ws-a2; group B: ws-b1 then ws-b2.
// Over both groups each concept meets each incident and each position once, so
// order and incident are balanced. The id says group, position, concept and
// incident, because it is all a record has to tell the four apart.

/** Both workshop legs open at "Normal" (level 2, one step every two seconds):
 *  first-time users need the time between the incident and its effect. */
const WORKSHOP_SPEED = 2;

/** Walensee, a train breaks down in Weesen, before the single-track section. */
export const WS_WEESEN: ExperimentLeg = {
  id: 'ws-weesen',
  nameKey: 'experimentLegs.wsWeesen',
  scenarioId: 'pf-ch-wn-wal-long-approach',
  disturbanceIds: ['strategy-e1-breakdown-weesen'],
  seed: 42,
  playSpeedLevel: WORKSHOP_SPEED,
};

/** Walensee, a train stops inside the single-track section, a follower behind it. */
export const WS_SINGLE_TRACK: ExperimentLeg = {
  id: 'ws-single-track',
  nameKey: 'experimentLegs.wsSingleTrack',
  scenarioId: 'pf-ch-wn-wal-long-approach',
  disturbanceIds: ['interview-e1-breakdown-single-track'],
  seed: 42,
  playSpeedLevel: WORKSHOP_SPEED,
};

/** Mode items, workload, trust, understanding and open feedback: about four minutes. */
const WORKSHOP_SURVEY = ['mode', 'nasa-tlx', 'trust', 'understanding', 'open'] as const;

function workshopCondition(
  slot: 'a1' | 'a2' | 'b1' | 'b2',
  mode: 'recommendation' | 'co-learning',
  leg: ExperimentLeg,
  incident: string,
): StudyCondition {
  const rec = mode === 'recommendation';
  const id = `ws-${slot}-${rec ? 'rec' : 'col'}-${incident}`;
  return {
    id,
    door: 'workshop',
    layoutId: rec ? 'preset-recommendation-trust' : 'preset-colearning-interview',
    mode,
    label: `Workshop ${slot.toUpperCase()} · ${rec ? 'Supportive AI (Recommendation)' : 'Co-Learning AI'}`,
    labelKey: `tours.${id}.name`,
    studyLogging: true,
    briefingIds: { en: rec ? 'workshop-recommendation' : 'workshop-colearning' },
    // Pinned, as in Plan B: every run starts on the scenario's premade plan,
    // whatever a later default is. It is the policy the incidents were built
    // on. A recommendation the participant accepts can still switch it.
    policy: 'plan',
    // The review after the run is a Co-Learning module; the supportive AI goes
    // from the scenario straight to the questionnaire.
    ...(rec ? { shiftSummary: false } : {}),
    surveyParts: WORKSHOP_SURVEY,
    legs: [leg],
  };
}

const WORKSHOP_CONDITIONS: StudyCondition[] = [
  workshopCondition('a1', 'recommendation', WS_WEESEN, 'weesen'),
  workshopCondition('a2', 'co-learning', WS_SINGLE_TRACK, 'single-track'),
  workshopCondition('b1', 'co-learning', WS_WEESEN, 'weesen'),
  workshopCondition('b2', 'recommendation', WS_SINGLE_TRACK, 'single-track'),
];

// ── Plan B round 2 (docs/plans/plan-b-round2.md) ────────────────────────────
// Two groups on the same three UC2 scenarios: Co-Learning and Recommendation
// (the control group), each on its own layout. No tutorial and no opening
// page: the first scenario's card opens directly; the tutorial is its own
// experiment per group. After the three scenarios the Schichtbilanz with the
// reflection overview (#201), then the study's questionnaire.

/** The scenario orders of round 2, participant n = row n, the same in both
 *  groups: the six orders of uc2-1, uc2-2, uc2-4 once, plus two repeats
 *  drawn with `random.Random(42).sample(perms, 2)` (07 = 06, 08 = 01). */
export const PLAN_B_R2_ORDERS: readonly (readonly string[])[] = [
  ['uc2-1', 'uc2-2', 'uc2-4'], // p01
  ['uc2-1', 'uc2-4', 'uc2-2'], // p02
  ['uc2-2', 'uc2-1', 'uc2-4'], // p03
  ['uc2-2', 'uc2-4', 'uc2-1'], // p04
  ['uc2-4', 'uc2-1', 'uc2-2'], // p05
  ['uc2-4', 'uc2-2', 'uc2-1'], // p06
  ['uc2-4', 'uc2-2', 'uc2-1'], // p07 (repeat of p06)
  ['uc2-1', 'uc2-2', 'uc2-4'], // p08 (repeat of p01)
];

/** One round 2 group: its layout, mode and briefing. */
interface PlanBR2Group {
  key: 'colearning' | 'recommendation';
  mode: InteractionMode;
  label: string;
}

const PLAN_B_R2_GROUPS: readonly PlanBR2Group[] = [
  { key: 'colearning', mode: 'co-learning', label: 'Co-Learning' },
  { key: 'recommendation', mode: 'recommendation', label: 'Recommendation' },
];

/** What every round 2 experiment of a group shares, the tutorial included. */
function planBR2Base(g: PlanBR2Group): Omit<StudyCondition, 'id' | 'label' | 'labelKey' | 'surveyParts' | 'legs'> {
  return {
    layoutId: `preset-plan-b-${g.key}`,
    mode: g.mode,
    studyLogging: true,
    briefingIds: { de: `plan-b-r2-${g.key}`, en: `plan-b-r2-${g.key}` },
    policy: 'deadlock_avoidance',
    proposalAgent: 'uc2_rl',
  };
}

/** `plan-b-r2-tutorial-colearning` / `-recommendation`: the tutorial
 *  scenario alone, then the Schichtbilanz, no questionnaire. */
const PLAN_B_R2_TUTORIALS: StudyCondition[] = PLAN_B_R2_GROUPS.map((g) => ({
  ...planBR2Base(g),
  id: `plan-b-r2-tutorial-${g.key}`,
  label: `Plan B round 2 · Tutorial ${g.label}`,
  labelKey: `tours.plan-b-r2-tutorial-${g.key}.name`,
  surveyParts: [],
  legs: [PLAN_B_TUTORIAL],
}));

/** `plan-b-r2-colearning-p01` … `p08`, then `plan-b-r2-recommendation-p01` … `p08`. */
const PLAN_B_R2_CONDITIONS: StudyCondition[] = PLAN_B_R2_GROUPS.flatMap((g) =>
  PLAN_B_R2_ORDERS.map((order, i) => {
    const n = String(i + 1).padStart(2, '0');
    return {
      ...planBR2Base(g),
      id: `plan-b-r2-${g.key}-p${n}`,
      label: `Plan B round 2 · ${g.label} · participant ${n}`,
      labelKey: `tours.plan-b-r2-${g.key}-p${n}.name`,
      surveyParts: [PLAN_B_FINAL_PART],
      legs: order.map((id) => UC2_LEGS[id]),
    };
  }),
);

/** The picker's order is this list's (it never sorts): round 2 first, round 1's example last. */
export const STUDY_CONDITIONS: readonly StudyCondition[] = [
  ...PLAN_B_R2_TUTORIALS,
  ...PLAN_B_R2_CONDITIONS,
  { layoutId: 'preset-recommendation-study2', mode: 'recommendation', label: 'Recommendation · User Study 2', surveyParts: STUDY_SURVEY },
  { layoutId: 'preset-colearning-study2', mode: 'co-learning', label: 'Co-Learning · User Study 2', surveyParts: STUDY_SURVEY },
  { layoutId: 'preset-recommendation-study3', mode: 'recommendation', label: 'Recommendation · User Study 3', ...WALENSEE, surveyParts: STUDY_SURVEY },
  { layoutId: 'preset-colearning-study3', mode: 'co-learning', label: 'Co-Learning · User Study 3', ...WALENSEE, surveyParts: STUDY_SURVEY },
  {
    // The guided experiment, as one leg (docs/plans/experiment-workflow.md §2a):
    // the Walensee disruption in Co-Learning mode, straight to the situation,
    // through the shift to the Schichtbilanz, then the questionnaire. It was
    // the tour of the same id; `#/tour/colearning-experiment` still opens it.
    id: 'colearning-experiment',
    layoutId: 'preset-colearning-interview',
    mode: 'co-learning',
    label: 'Co-Learning experiment (with survey)',
    labelKey: 'tours.colearning-experiment.name',
    briefingIds: { de: 'colearning-experiment', en: 'colearning-experiment' },
    // Pinned: the default of the Settings selection the tour used to read.
    surveyParts: DEFAULT_SURVEY_PARTS,
    legs: [WAL_SINGLE_TRACK],
  },
  ...PLAN_B_CONDITIONS.slice(1),
  ...WORKSHOP_CONDITIONS,
  {
    // A test run, not a participant condition: one drawn scenario (uc2-1)
    // and the two Walensee legs, with the NASA-TLX after each leg, so a
    // scenario from a .pkl and the built-in presets run side by side in one
    // Plan B run (docs/plans/experiment-scenario-import.md §4).
    id: 'plan-b-uc2',
    layoutId: 'preset-plan-b',
    mode: 'co-learning',
    label: 'Plan B · UC2-01',
    labelKey: 'tours.plan-b-uc2.name',
    studyLogging: true,
    briefingIds: { de: 'colearning-experiment-2x', en: 'colearning-experiment-2x' },
    policy: 'deadlock_avoidance',
    // The AI's suggestions come from the trained UC2 model (docs/plans/uc2-rl-proposal-agent.md).
    proposalAgent: 'uc2_rl',
    shiftSummary: false,
    legSurveyParts: ['nasa-tlx'],
    surveyParts: DEFAULT_SURVEY_PARTS,
    legs: [UC2_LEGS['uc2-1'], WAL_SINGLE_TRACK, WAL_FOLLOWER],
  },
  PLAN_B_CONDITIONS[0],
];
