/**
 * Tour briefings — the opening and closing pages a tour can wrap around its
 * modes. Content only; rendered by `features/tour-briefing`. A tour opts in via
 * `Tour.briefingId`.
 *
 * The first briefing frames the expert interviews for the CAS thesis "Evaluating
 * AI-Based Co-Learning Extensions for Railway Traffic Management Using Monte
 * Carlo Simulation" (D. Boos, iimt / Uni Fribourg). Module list, Kolb mapping and
 * the two loops follow that thesis' Tables 1 and 2.
 */

import { InteractionMode } from '../events/event-types';
import { ModeIntro } from './mode-intro-configs';
import { MARL_LAB_BRIEFINGS } from './marl-lab-briefings';

export interface BriefingSection {
  /** Absent: the section runs on without a heading. */
  heading?: string;
  /** In the opening page, `body`, `items` and the `lead` may mark
   *  `**bold**` and `__emphasis__` in italics (`InlineMarksPipe`). */
  body?: string;
  items?: string[];
  /** Highlighted as the goal. Absent: the second section is (the briefings'
   *  convention so far). */
  goal?: boolean;
  ordered?: boolean;
  /** A screenshot or a short video, e.g. of the working screen in an
   *  experiment's global briefing. `src` is under `frontend/public/`; the alt
   *  text is an i18n key. */
  media?: { kind: 'image' | 'video'; src: string; altKey: string };
}

export type ModuleStatus = 'live' | 'partial' | 'concept';

export interface BriefingModule {
  name: string;
  area: string;
  kolbPhase: string;
  does: string;
  inTour: string;
  status: ModuleStatus;
  statusNote: string;
}

export interface KolbPhase {
  name: string;
  supported: boolean;
  note: string;
}

export interface LoopStep {
  actor: string;
  action: string;
}

export type GuideStepId =
  | 'detect'
  | 'assess'
  | 'alternatives'
  | 'decide'
  | 'execute'
  | 'reflect'
  | 'shift-summary'
  | 'event-simulation'
  | 'ai-learns'
  // Kolb tour (docs/plans/colearning-kolb-tour.md): a staged disposition is
  // released with a written expectation, the experiment of Kolb's fourth phase.
  | 'expect'
  // MARL lab tours (docs/plans/marl-lab-tour.md): one loop over three legs.
  | 'watch-ai'
  | 'ai-pick'
  | 'intervene'
  | 'compare'
  | 'train'
  | 'replay'
  // Online learning (docs/plans/online-ppo-learning.md): the learner runs, a
  // first version is accepted, you drive with it, watch it, step in.
  | 'learn-start'
  | 'learn-update'
  | 'learn-drive'
  | 'learn-watch'
  | 'learn-intervene';

export type GuideLoop = 'operational' | 'learning';

/** One step of the tour's interaction flow, shown in the guide strip. */
export interface TourGuideStep {
  id: GuideStepId;
  loop: GuideLoop;
  title: string;
  /** What to do or look at while this is the current step. */
  hint: string;
  /** Panel to highlight while this step is current. */
  panelType?: string;
  /** A Co-Learning module, as opposed to the TMS base. */
  module?: boolean;
  /** Takes place after the episode (sandbox); never ticked during the run. */
  afterEpisode?: boolean;
  /**
   * The leg of the tour (index of `Tour.modes`) this step belongs to. A guide
   * whose steps name legs is one flow over the whole tour: ticks survive the
   * new session of the next leg, and a step only ticks in its own leg.
   */
  leg?: number;
}

/** A section of the tour debrief. */
export type DebriefSectionId = 'shift-summary' | 'event-simulation' | 'ai-learns' | 'lab-train';

export interface TourBriefing {
  id: string;
  /** The interaction flow as a checklist that ticks itself during the run. */
  guide?: TourGuideStep[];
  /** After the shift, show the tour debrief (steps 7-9) instead of the Director review. */
  debrief?: boolean;
  /** Restrict the debrief to these sections, in order; omit for all three
   *  (shift-summary, event-simulation, ai-learns). A survey-based experiment
   *  that skips the sandbox stops at 'shift-summary'. */
  debriefSections?: DebriefSectionId[];
  /**
   * Per leg (index of `Tour.modes`), the debrief sections of that leg; wins
   * over `debriefSections`. The MARL lab tour trains between leg 2 and 3
   * ('lab-train') and only summarises the others.
   */
  legDebriefSections?: (DebriefSectionId[] | undefined)[];
  /**
   * How the debrief's Event Simulation works. 'precomputed' (the default, the
   * interview tour) shows the cards of `sandbox-outcomes.generated.ts`; 'live'
   * keeps a checkpoint of the episode at the decision moment and lets the person
   * play options from it (`features/sandbox-replay`, backend `app/api/sandbox.py`).
   */
  sandbox?: 'precomputed' | 'live';
  /**
   * Which precomputed card set the Event Simulation shows, by the tour's
   * incident (`SANDBOX_OUTCOMES_BY_INCIDENT`). Omitted: the interview tour's
   * follower case.
   */
  sandboxIncident?: string;
  /**
   * Where the "why?" prompt's condition comes from. Omitted: the scenario
   * panel's KPI proxies (connection, delay, knock-on), as in the experiments.
   * 'impact': the impact analysis' facts about the decided train (when the
   * section clears, how soon the train gets there, whether a reroute exists),
   * so the learning card shows what the person actually saw.
   */
  learningContext?: 'impact';
  /**
   * Scripted disturbances of the scenario played as never-experienced test
   * cases when the person checks a rule after a shift (WP3). Requires
   * `sandbox: 'live'`, which also brings the rule section into the debrief.
   */
  ruleTestCases?: string[];
  /** Run the tour under a fresh operator id, so interviewees never inherit each other's preferences. */
  freshOperatorProfile?: boolean;
  /**
   * Ask for a reflection after each decision, below the entries of the decision
   * log, while the run goes on; a reflection can be filled in later from the
   * same log, and finishing waits until every decision has one. The name is from when this was a pausing dialog
   * (docs/plans/reflection-inline.md D1).
   */
  reasonDialog?: boolean;
  /**
   * Pause the run while a reflection is shown, and play on once none is — only
   * if it was this pause that stopped it. Off by default (docs/plans/reflection-inline.md
   * D14); only together
   * with `reasonDialog`. A tour that sets it needs its own `reflect` guide
   * hint: the shared one says the run keeps going
   * (docs/plans/reflection-inline.md §4.7, D14).
   */
  pauseOnReflection?: boolean;
  /**
   * Keep the impact panel to the assessment and leave the options to the
   * proposals panel — the split of thesis Table 1, where "Risk & Impact
   * Assessment" and the "Alternatives Module" are two modules. Off elsewhere, so
   * the study conditions keep the panel that decides and assesses in one place.
   */
  assessmentOnly?: boolean;
  /**
   * How a new conflict engages the human, where it differs from the mode's
   * default (`ImpactPanelComponent.modeBehavior`). `'hold'` holds the affected
   * trains while the rest runs on, in Recommendation too: no global pause and
   * no countdown that applies the AI's option. Plan B round 2's control group,
   * so both groups decide under the same conditions (#201 D-7,
   * docs/plans/plan-b-round2-recommendation.md, item 4).
   *
   * Acts in Recommendation only: Co-Learning holds already, Director has no
   * decision moment. A recorded exception to "mode semantics stay in the
   * mode" (docs/reference/interaction-modes-brief.md §6).
   */
  decisionMoment?: 'hold';
  /**
   * The app language while this tour runs. Tour-owned text keeps its own
   * language, but the panels follow the app setting — without this a German
   * tour started from the English default shows a mix. The previous language
   * comes back when the tour ends.
   */
  language?: 'en' | 'de' | 'fr';
  /**
   * Name every train on the map and give it a larger click target. On a long
   * corridor shown at about 0.4 scale a train is a dot of a few pixels, and the
   * interview's first pilot run lost time hitting it.
   */
  mapTrainLabels?: boolean;
  /** «Szenario starten» on the mode intro also starts the run, as its label says. */
  autoStart?: boolean;
  /** Replaces the default intro of a mode while this tour runs. */
  modeIntros?: Partial<Record<InteractionMode, ModeIntro>>;
  /** Per leg of the tour (index of `Tour.modes`), an intro that wins over
   *  `modeIntros` — for a tour that runs the same mode twice, e.g. two shifts. */
  legIntros?: (ModeIntro | undefined)[];
  /** Panel type → module name: these panels carry a "Co-Learning" badge. */
  moduleBadges?: Record<string, string>;
  /** Section the ZWL opens on, as two station codes of the
   *  scenario's geography (e.g. Olten: towards Bern → towards Basel). Set for
   *  every session the tour starts; the person can change it. */
  zwlRoute?: { from: string; to: string };
  /** Page before the first mode intro. Optional: a short tour can go straight
   *  to its mode intro. */
  opening?: {
    eyebrow?: string;
    title?: string;
    lead: string;
    byline?: string;
    /** `stack`: one section under the other, in reading order; default: columns. */
    layout?: 'columns' | 'stack';
    sections: BriefingSection[];
    proceedLabel: string;
  };
  /** Overview after the last mode; without it the generic end page shows. */
  closing?: {
    eyebrow: string;
    title: string;
    lead: string;
    /** Plain sections, as on the opening page (the MARL lab tour's closing). */
    sections?: BriefingSection[];
    /** The interview's theory block: Kolb phases, the two loops, the modules.
     *  Optional so a closing can be plain sections only. */
    kolbIntro?: string;
    kolb?: KolbPhase[];
    loops?: { name: string; steps: LoopStep[] }[];
    loopsNote?: string;
    modules?: BriefingModule[];
    statusLabels?: Record<ModuleStatus, string>;
    estimationReminder?: string;
    disclaimer: string;
    sources: string;
  };
}

const PROTOTYPE_DISCLAIMER =
  'Das ist ein Prototyp: Aussehen und Texte der Panels sind nicht endgültig. Es geht darum, was die Funktionen leisten, nicht wie sie aussehen.';

const CO_LEARNING_COST_BENEFIT_DE: TourBriefing = {
    id: 'co-learning-cost-benefit',
    debrief: true,
    freshOperatorProfile: true,
    // Step 6 is asked in the decision log after each decision. The interview
    // layout has no reflection panel, so switching this off needs that panel
    // back in the preset.
    reasonDialog: true,
    assessmentOnly: true,
    // The learning card's condition comes from the impact analysis the person
    // saw (when the section clears, how soon the train gets there, whether a
    // reroute exists). The default reads the scenario panel's KPIs, which this
    // layout does not have, so the card showed "—" for all three (§6b #3).
    learningContext: 'impact',
    language: 'de',
    mapTrainLabels: true,
    autoStart: true,
    // Steps 1-9 of the thesis' interaction flow (Table 2): operational loop 1-5,
    // learning loop 6-9, with shift summary and event simulation after the episode.
    guide: [
      {
        id: 'detect',
        loop: 'operational',
        title: 'Konflikt erkennen',
        hint: 'Die Simulation läuft. Beobachte die Strecke: Nach kurzer Zeit bleibt ein Zug im Einspurabschnitt stehen, und das TMS meldet die Störung links.',
      },
      {
        id: 'assess',
        loop: 'operational',
        module: true,
        panelType: 'impact',
        title: 'Risiko & Auswirkung',
        hint: 'Neu: «Lage: Risiko & Auswirkung» zeigt, welcher Zug betroffen ist, wie lange er stehen würde und welche Massnahmen möglich sind. Entschieden wird hier nicht; der Zug wartet.',
      },
      {
        id: 'alternatives',
        loop: 'operational',
        module: true,
        panelType: 'proposal-compare',
        title: 'Alternativen',
        hint: 'Neu: Die KI bietet Optionen an, ohne eine zu empfehlen. Unter «Handlungsoptionen» siehst du vorab, was kein Eingriff, der KI-Vorschlag und deine eigene Wahl für den Zug bedeuten.',
      },
      {
        id: 'decide',
        loop: 'operational',
        panelType: 'proposal-compare',
        title: 'Entscheiden',
        hint: 'Wähle unter «Handlungsoptionen» eine Option für den betroffenen Zug und übernimm sie.',
      },
      {
        id: 'execute',
        loop: 'operational',
        title: 'Umsetzen',
        hint: 'Das TMS setzt deine Wahl um. Lass die Simulation weiterlaufen.',
      },
      {
        id: 'reflect',
        loop: 'learning',
        module: true,
        title: 'Reflexion',
        hint: 'Neu: Nach deiner Entscheidung fragt das «Entscheidungsprotokoll» rechts nach deinem Grund, während die Simulation weiterläuft. Wähle einen Grund, danach «Ja, als Regel» oder «Nur diesmal». Offene Reflexionen sind dort markiert; vor dem Abschluss müssen alle beantwortet sein.',
      },
      {
        id: 'shift-summary',
        loop: 'learning',
        module: true,
        afterEpisode: true,
        title: 'Schichtbilanz',
        hint: 'Nach der Episode: alle Massnahmen und ihre Wirkung über die ganze Schicht.',
      },
      {
        id: 'event-simulation',
        loop: 'learning',
        module: true,
        afterEpisode: true,
        title: 'Event-Simulation',
        hint: 'Nach der Episode, in der Sandbox: den erlebten Vorfall mit einer anderen Entscheidung nochmals durchspielen.',
      },
      {
        id: 'ai-learns',
        loop: 'learning',
        module: true,
        title: 'KI lernt',
        hint: 'Neu: Die KI übernimmt bestätigte Gründe in ihr Modell. Nach der Schicht siehst du das als Lern-Karte.',
      },
    ],
    // Panels that belong to the Co-Learning extension: they carry the violet
    // edge. The name is the tooltip and the wording used in the closing
    // overview — the panels themselves are no longer labelled.
    moduleBadges: {
      impact: 'Risiko- und Auswirkungsanalyse',
      'proposal-compare': 'Auswirkungsanalyse: kein Eingriff, KI-Vorschlag und deine Wahl',
      'decision-log': 'Grundlage für Reflexion und Lernen',
    },
    modeIntros: {
      'co-learning': {
        mode: 'co-learning',
        wp: 'Co-Learning · Walensee',
        title: 'Eine Störung am Einspurabschnitt',
        tagline: 'Die KI zeigt Auswirkungen und Optionen. Du entscheidest und lernst daraus.',
        whatHappens:
          'Strecke Pfäffikon SZ–Chur am Walensee, von Ziegelbrücke bis Walenstadt, mit einem einspurigen Abschnitt. Drei Züge fahren nach Fahrplan. Nach kurzer Zeit bleibt ein Zug mitten im Einspurabschnitt stehen, und der Zug dahinter läuft auf ihn auf. Wie es weitergeht, entscheidest du.',
        focusView:
          'In der Mitte Streckenspiegel und Zeit-Weg-Liniendiagramm (ZWL) als Tabs, darunter der Fahrplan. Den Streckenspiegel ziehst du mit der Maus seitlich, mit dem Mausrad zoomst du. Rechts liegen die Co-Learning-Module.',
        yourRole:
          'Du disponierst. Die KI rankt nichts und empfiehlt nichts: Du wählst selbst, vergleichst danach mit einer Alternative und denkst über deine Entscheidung nach.',
        whatYouCanControl: [
          'Die Simulation starten, pausieren oder schrittweise laufen lassen',
          'Für einen betroffenen Zug eine Option wählen',
          'Unter «Handlungsoptionen» vorab vergleichen: kein Eingriff, KI-Vorschlag und deine eigene Wahl',
          'Nach einer Entscheidung den Grund angeben, als Regel oder nur für diesmal',
        ],
        watchFor: [
          'Panels mit violettem Rand sind die neue Erweiterung. Alles andere steht für das TMS als Ganzes.',
          'Optionen erscheinen ohne Ranking und ohne «empfohlen»',
          'Blau steht für deine Entscheidung, gelb für die Variante der KI',
          'Oben führt ein Leitfaden durch die neun Schritte. Das jeweils nächste Modul wird hervorgehoben.',
        ],
        goal:
          'Es geht nicht um die perfekte Disposition, sondern um ein Gefühl dafür, was die Module leisten, als Grundlage für deine Schätzung.',
        note: PROTOTYPE_DISCLAIMER,
        labels: {
          stepPrefix: 'Modus',
          stepOf: 'von',
          whatHappens: 'Was passiert',
          focusView: 'Wohin du schaust',
          yourRole: 'Deine Rolle',
          control: 'Was du tun kannst',
          watchFor: 'Worauf du achtest',
          goal: 'Ziel',
          start: 'Szenario starten',
          exit: 'Tour beenden',
        },
      },
    },
    opening: {
      eyebrow: 'Experteninterview · Co-Learning',
      title: 'Co-Learning in der Disposition erleben',
      lead:
        'Eine Viertelstunde Co-Learning zum Ausprobieren, als gemeinsame Grundlage für das Interview danach.',
      byline: 'Daniel Boos · CAS Financial Decision Making, iimt Universität Freiburg · im Rahmen von AI4REALNET',
      sections: [
        {
          heading: 'Das Projekt',
          body:
            'AI4REALNET erforscht die Zusammenarbeit von Mensch und KI in sicherheitskritischen Netzen, mit MARL-Algorithmen (Multi-Agent Reinforcement Learning: mehrere lernende KI-Agenten). Co-Learning ist ein Aspekt davon.',
        },
        {
          heading: 'Worum es geht',
          body:
            'Co-Learning heisst: Disponentin und KI lernen voneinander. Die KI zeigt Auswirkungen und Alternativen, du entscheidest und begründest, die KI passt sich an. Es geht um eine Erweiterung des TMS, nicht um ein KI-gesteuertes System.',
        },
        {
          heading: 'Was wir von dir brauchen',
          body:
            'Deine Schätzungen fliessen in eine Kosten-Nutzen-Rechnung, die viele mögliche Verläufe über zehn Jahre durchspielt (Monte-Carlo-Simulation).',
          items: [
            'Pro Kosten- und Nutzenposition drei Werte: Maximum, Minimum, wahrscheinlichster Wert, in Personenmonaten oder CHF',
            'Bezug ist ein fertiges, im Betrieb eingeführtes System, nicht dieser Prototyp',
            'Eine breite Spanne ist eine gültige Antwort',
          ],
        },
        {
          heading: 'Wer entscheidet was',
          items: [
            'TMS: plant den Fahrplan und passt ihn mit seinem Optimierungsalgorithmus an',
            'KI: schlägt für die konkrete Lage Abweichungen vor, gedacht als MARL-Agenten; im Prototyp rechnet noch ein klassischer Planer',
            'Du: entscheidest als Fachperson, und daraus lernt die KI',
          ],
        },
        {
          heading: 'Zum Prototyp',
          body:
            'Flatland ist eine bewusst vereinfachte Bahnsimulation: keine Signale, keine Fahrdynamik. Die neuen Co-Learning-Module haben einen violetten Rand. ' +
            PROTOTYPE_DISCLAIMER,
        },
      ],
      proceedLabel: 'Weiter zur Tour',
    },
    closing: {
      eyebrow: 'Übersicht · Grundlage für die Schätzung',
      title: 'Die Co-Learning-Module im Überblick',
      lead:
        'Sechs Module stützen den gemeinsamen Lernprozess von Disponentin und KI. Sie sind entlang des Lernzyklus nach Kolb angeordnet.',
      kolbIntro:
        'Lernen aus Erfahrung verläuft in vier Phasen. Drei davon kann ein Co-Learning-System unterstützen. Die abstrakte Begriffsbildung bleibt heute beim Menschen.',
      kolb: [
        { name: 'Konkrete Erfahrung', supported: true, note: 'Eine Situation erleben: Auswirkungen und Handlungsoptionen' },
        { name: 'Reflexion', supported: true, note: 'Zurückblicken: Was ist passiert, warum habe ich so entschieden?' },
        { name: 'Abstrakte Begriffsbildung', supported: false, note: 'Eigene Regeln ableiten, technisch nicht unterstützt' },
        { name: 'Aktives Experimentieren', supported: true, note: 'Ausprobieren: Alternativen und Vorfälle in der Sandbox' },
      ],
      loops: [
        {
          name: 'Operativer Loop',
          steps: [
            { actor: 'TMS', action: 'erkennt einen Konflikt oder eine Störung' },
            { actor: 'KI', action: 'bewertet Risiko und Auswirkungen' },
            { actor: 'KI', action: 'schlägt Alternativen vor' },
            { actor: 'Disponent/in', action: 'prüft und entscheidet' },
            { actor: 'TMS', action: 'setzt um, aktualisiert Netz und KPIs' },
          ],
        },
        {
          name: 'Lern-Loop',
          steps: [
            { actor: 'KI', action: 'regt Reflexion an, bündelt ähnliche Situationen' },
            { actor: 'KI / TMS', action: 'fasst Massnahmen und KPI-Wirkung der Schicht zusammen' },
            { actor: 'Disponent/in', action: 'übt bekannte und neue Hochrisiko-Fälle in der Sandbox' },
            { actor: 'KI', action: 'aktualisiert ihr Modell aus dem Feedback' },
          ],
        },
      ],
      loopsNote:
        'In der Praxis wird auch im operativen Loop gelernt. Die Trennung vereinfacht die Kostenschätzung.',
      modules: [
        {
          name: 'Risiko- & Auswirkungsanalyse',
          area: 'Impact Analysis',
          kolbPhase: 'Konkrete Erfahrung',
          does: 'Zeitpuffer berechnen, nötige Massnahmen und betroffene Sektoren zeigen, Wirkung auf betroffene Züge abschätzen',
          inTour: 'Panel «Lage: Risiko & Auswirkung» rechts, sobald die Störung wirkt',
          status: 'partial',
          statusNote: 'Betroffene Züge, Zeitpuffer, Art der Massnahmen und betroffener Abschnitt live; der Abschnitt ist nur zwischen zwei Orten benannt, nicht nach Stellwerksektoren',
        },
        {
          name: 'Alternativen',
          area: 'Alternative Actions',
          kolbPhase: 'Konkrete Erfahrung',
          does: 'Von der KI berechnete Handlungsalternativen',
          inTour: 'Panel «Handlungsoptionen»: kein Eingriff, KI-Neuplanung und deine Wahl im Vergleich, auch direkt am Zug auf der Karte',
          status: 'live',
          statusNote: 'Erlebbar; die KI rechnet mit einem klassischen Planer statt mit gelernten Agenten',
        },
        {
          name: 'Reflexion',
          area: 'Reflection',
          kolbPhase: 'Reflexion',
          does: 'Reflexionsfragen stellen, ähnliche Situationen bündeln, automatisch zusammenfassen, anonymisiert im Team teilen',
          inTour: 'Dialog «Warum diese Entscheidung?» direkt nach dem Entscheid (Schritt 6)',
          status: 'partial',
          statusNote: 'Fragen und Rückspiegelung live, Teilen im Team nicht gebaut',
        },
        {
          name: 'Schichtbilanz',
          area: 'Sandbox',
          kolbPhase: 'Aktives Experimentieren',
          does: 'Alle Massnahmen, betroffenen Züge und KPIs einer Schicht zusammenfassen',
          inTour: 'Nach der Schicht (Schritt 7)',
          status: 'live',
          statusNote: 'Erlebbar; fasst hier eine Episode zusammen, nicht eine ganze Schicht',
        },
        {
          name: 'Event-Simulation',
          area: 'Sandbox',
          kolbPhase: 'Aktives Experimentieren',
          does: 'Erlebte Vorfälle mit anderen Massnahmen durchspielen, nie erlebte Hochrisiko-Fälle üben',
          inTour: 'Nach der Schicht in der Sandbox (Schritt 8)',
          status: 'partial',
          statusNote: 'Varianten mit dem Simulator vorberechnet, noch nicht selbst durchspielbar',
        },
        {
          name: 'System-Co-Learning',
          area: 'Co-Learning AI',
          kolbPhase: 'KI-seitig',
          does: 'Empfehlungsmodell aus dem Feedback anpassen, Input für TMS-Algorithmen liefern',
          inTour: 'Lern-Karten nach der Schicht (Schritt 9)',
          status: 'partial',
          statusNote: 'Präferenzmodell live, Rückfluss ins TMS nur Konzept',
        },
      ],
      statusLabels: {
        live: 'erlebbar',
        partial: 'teilweise',
        concept: 'Konzept',
      },
      estimationReminder:
        'Bitte schätze für ein fertiges, im Betrieb eingeführtes System, nicht für diesen Prototyp: Maximum, Minimum, wahrscheinlichster Wert.',
      disclaimer: PROTOTYPE_DISCLAIMER,
      sources: 'Grundlagen: Hamouche et al. (2026), Mussi et al. (2025), Bessa et al. (2026), AI4REALNET.',
    },
};

/**
 * Survey-based sibling of the interview briefing: same scenario, same layout,
 * same Co-Learning mechanics — but no interview instrument. It skips the
 * Monte-Carlo-Simulation `opening` page (goes straight to the situation-only
 * mode intro), trims the guide and the debrief to the operational loop plus
 * the shift summary (no Event-Simulation sandbox, no AI-lernt card), and has
 * no `closing` page — `finishDemoMode()` opens the post-session survey instead
 * (`Tour.surveyAfterEachMode`), since a survey-enabled tour without a debrief
 * question doesn't need the thesis' Kolb overview.
 */
const CO_LEARNING_EXPERIMENT_DE: TourBriefing = {
  id: 'colearning-experiment',
  debrief: true,
  debriefSections: ['shift-summary'],
  freshOperatorProfile: true,
  reasonDialog: true,
  assessmentOnly: true,
  language: 'de',
  mapTrainLabels: true,
  autoStart: true,
  guide: CO_LEARNING_COST_BENEFIT_DE.guide?.filter((s) => s.id !== 'event-simulation' && s.id !== 'ai-learns'),
  moduleBadges: CO_LEARNING_COST_BENEFIT_DE.moduleBadges,
  modeIntros: {
    'co-learning': {
      ...CO_LEARNING_COST_BENEFIT_DE.modeIntros!['co-learning']!,
      // Seven steps here, not nine: no Event-Simulation, no AI-lernt card.
      watchFor: CO_LEARNING_COST_BENEFIT_DE.modeIntros!['co-learning']!.watchFor!.map((line) =>
        line.replace('neun Schritte', 'sieben Schritte'),
      ),
    },
  },
  // No `opening` (no MCS explanation) and no `closing` — the tour goes
  // straight to the situation mode intro, and finishes into the survey.
};

/**
 * The guided experiment with two scenarios (docs/plans/experiment-workflow.md):
 * the same flags and steps as `colearning-experiment`, plus the global
 * briefing before the first scenario, with a picture of the working screen.
 * Used by `plan-b-uc2`.
 */
const CO_LEARNING_EXPERIMENT_2X_DE: TourBriefing = {
  ...CO_LEARNING_EXPERIMENT_DE,
  id: 'colearning-experiment-2x',
  // Two legs: the strip is one leg's and shows six steps, the operational
  // loop and the reflection; step 7, after the episode, it hides. Plan B has
  // no Schichtbilanz (#174), so the guide leaves step 7 out altogether.
  guide: CO_LEARNING_EXPERIMENT_DE.guide?.filter((s) => s.id !== 'shift-summary'),
  modeIntros: {
    'co-learning': {
      ...CO_LEARNING_EXPERIMENT_DE.modeIntros!['co-learning']!,
      watchFor: CO_LEARNING_EXPERIMENT_DE.modeIntros!['co-learning']!.watchFor!.map((line) =>
        line.replace('sieben Schritte', 'sechs Schritte'),
      ),
    },
  },
  opening: {
    eyebrow: 'Experiment · Co-Learning',
    title: 'Zwei Szenarien am Walensee',
    lead:
      'Du disponierst nacheinander zwei Lagen auf derselben Strecke. Am Schluss folgt ein Fragebogen.',
    byline: 'AI4REALNET · Flatland Dispatcher',
    sections: [
      {
        heading: 'Die Arbeitsansicht',
        body:
          'Links die Lage, in der Mitte der Streckenspiegel, rechts die Co-Learning-Module: Lage-Analyse, Optionen und Begründung. Oben führt ein Leitfaden durch die Schritte.',
        media: { kind: 'image', src: 'experiments/arbeitsansicht.png', altKey: 'experimentRun.media.workingScreenAlt' },
      },
      {
        heading: 'Ablauf',
        ordered: true,
        items: [
          'Pro Szenario: die Lage lesen, «Szenario starten», disponieren',
          'Mit «Szenario abschliessen» beendest du ein Szenario, wann immer du fertig bist',
          'Nach dem letzten Szenario: der Fragebogen',
        ],
      },
    ],
    proceedLabel: 'Weiter',
  },
};

/** The guide strip's hints in Plan B, by step id. */
const PLAN_B_GUIDE_HINTS: Record<string, string> = {
  detect: 'Die Simulation läuft. Beobachte die Strecke und die Meldungen des TMS links. Sobald etwas den Fahrplan stört, meldet es das TMS.',
  assess: '«Lage: Risiko & Auswirkung» zeigt, welcher Zug betroffen ist und was das für ihn bedeutet. Hier wird noch nichts entschieden.',
  alternatives: 'Die KI bietet Optionen an, ohne eine zu empfehlen. Unter «Handlungsoptionen» siehst du, was jede Option für den Zug bedeutet.',
  decide: 'Entscheide unter «Handlungsoptionen», wie es für den betroffenen Zug weitergeht.',
  execute: 'Das TMS setzt deine Entscheidung um. Die Simulation läuft weiter.',
  reflect: 'Nach deiner Entscheidung fragt das «Entscheidungsprotokoll» rechts nach deinem Grund, während die Simulation weiterläuft. Offene Reflexionen sind dort markiert; beantworte alle, bevor das Szenario endet.',
};

/**
 * Plan B (`plan-b-p01` … `plan-b-p10`, docs/plans/experiment-scenario-import.md §4):
 * the flags and the six steps of `colearning-experiment-2x` (no Schichtbilanz,
 * #174), with the global briefing before the tutorial: the sector, the goal
 * (delay only), what follows. German only, like the study.
 */
const PLAN_B_DE: TourBriefing = {
  ...CO_LEARNING_EXPERIMENT_2X_DE,
  id: 'plan-b',
  // The same six steps, with hints that fit every scenario, the tutorial
  // included: no Walensee breakdown, no "Neu:" (plan §4).
  guide: CO_LEARNING_EXPERIMENT_2X_DE.guide?.map((step) => ({ ...step, hint: PLAN_B_GUIDE_HINTS[step.id] ?? step.hint })),
  opening: {
    title: 'Einführung',
    layout: 'stack',
    lead:
      'Du bist für die Disposition im Sektor Walenstadt zuständig. Die Abbildung zeigt den Streckenverlauf in deinem Zuständigkeitsbereich.',
    sections: [
      {
        media: { kind: 'image', src: 'experiments/Walensee.png', altKey: 'experimentRun.media.sectorWalenstadtAlt' },
        goal: false,
      },
      {
        body:
          '**Dein Ziel**: Halte die __entstehenden Verspätungen möglichst gering__. Die Verspätung ist die einzige Zielgrösse in diesem Experiment. Kriterien wie Anschlüsse oder andere Kriterien existieren hier nicht.',
        goal: true,
      },
      {
        body:
          'Wenn du nun auf «Weiter» klickst, beginnt die technische Einführung, bevor du anschliessend mit der Aufgabe startest.',
      },
      { body: 'Falls du Fragen hast, kannst du dich jederzeit bei der Versuchsleitung melden.' },
    ],
    proceedLabel: 'Weiter',
  },
};

/**
 * Plan B round 2, the Co-Learning group (`plan-b-r2-colearning-pNN` and its
 * tutorial; docs/plans/plan-b-round2-experiments.md item 3): `plan-b` without
 * the opening page, so the first scenario's card opens directly. The
 * Schichtbilanz comes back (no `shiftSummary: false` on the conditions), with
 * the reflection overview (#201).
 */
const { opening: _planBOpening, ...PLAN_B_WITHOUT_OPENING } = PLAN_B_DE;
const PLAN_B_R2_COLEARNING_DE: TourBriefing = {
  ...PLAN_B_WITHOUT_OPENING,
  id: 'plan-b-r2-colearning',
};

/**
 * Plan B round 2, the Recommendation group (the control group; #201 D-7,
 * D-12, D-22; docs/plans/plan-b-round2-recommendation.md): the same, but no
 * reflection after a decision, so no `reflect` step and no column
 * "Reflexion" in the Schichtbilanz; the affected trains are held as in
 * Co-Learning instead of the countdown; no Co-Learning module badges; and
 * Plan B's card for the Recommendation mode too.
 */
const PLAN_B_R2_RECOMMENDATION_DE: TourBriefing = {
  ...PLAN_B_R2_COLEARNING_DE,
  id: 'plan-b-r2-recommendation',
  reasonDialog: false,
  decisionMoment: 'hold',
  guide: PLAN_B_R2_COLEARNING_DE.guide?.filter((step) => step.id !== 'reflect'),
  moduleBadges: undefined,
  // Plan B's card; its step count follows the guide, which has no `reflect` step here.
  modeIntros: {
    recommendation: {
      ...PLAN_B_DE.modeIntros!['co-learning']!,
      watchFor: PLAN_B_DE.modeIntros!['co-learning']!.watchFor!.map((line) => line.replace('sechs Schritte', 'fünf Schritte')),
    },
  },
};

/** The goal line of the interview briefings points at the cost estimate;
 *  without the interview it points at the questionnaire instead. */
function withoutInterview(b: TourBriefing, id: string, goal: string): TourBriefing {
  const intro = b.modeIntros!['co-learning']!;
  const { opening: _opening, closing: _closing, ...rest } = b;
  return { ...rest, id, modeIntros: { 'co-learning': { ...intro, goal } } };
}

const PROTOTYPE_DISCLAIMER_EN =
  'This is a prototype: the look and wording of the panels are not final. What matters is what the functions do, not how they look.';

/**
 * English twin of the interview briefing, for showing the tour to an English
 * audience. Same flags, same scenario, same steps; only the tour-owned text is
 * translated (the German one stays the interview instrument).
 */
const CO_LEARNING_COST_BENEFIT_EN: TourBriefing = {
  ...CO_LEARNING_COST_BENEFIT_DE,
  id: 'co-learning-cost-benefit-en',
  language: 'en',
  guide: [
    {
      id: 'detect',
      loop: 'operational',
      title: 'Detect conflict',
      hint: 'The simulation is running. Watch the line: after a short while a train stops in the single-track section, and the TMS reports the disruption on the left.',
    },
    {
      id: 'assess',
      loop: 'operational',
      module: true,
      panelType: 'impact',
      title: 'Risk & impact',
      hint: 'New: «Situation: risk & impact» shows which train is affected, how long it would wait and which measures are possible. Nothing is decided here; the train waits.',
    },
    {
      id: 'alternatives',
      loop: 'operational',
      module: true,
      panelType: 'proposal-compare',
      title: 'Alternatives',
      hint: 'New: the AI offers options without recommending one. Under «Action options» you see in advance what no intervention, the AI proposal and your own choice mean for the train.',
    },
    {
      id: 'decide',
      loop: 'operational',
      panelType: 'proposal-compare',
      title: 'Decide',
      hint: 'Pick an option for the affected train under «Action options» and apply it.',
    },
    {
      id: 'execute',
      loop: 'operational',
      title: 'Execute',
      hint: 'The TMS carries out your choice. Let the simulation run on.',
    },
    {
      id: 'reflect',
      loop: 'learning',
      module: true,
      title: 'Reflection',
      hint: 'New: after your decision the «Decision log» on the right asks for your reason while the simulation keeps running. Pick a reason, then «Yes, as a rule» or «Just this once». Open reflections are marked there; all of them must be answered before you finish.',
    },
    {
      id: 'shift-summary',
      loop: 'learning',
      module: true,
      afterEpisode: true,
      title: 'Shift summary',
      hint: 'After the episode: all measures and their effect over the whole shift.',
    },
    {
      id: 'event-simulation',
      loop: 'learning',
      module: true,
      afterEpisode: true,
      title: 'Event simulation',
      hint: 'After the episode, in the sandbox: replay the incident you just had with a different decision.',
    },
    {
      id: 'ai-learns',
      loop: 'learning',
      module: true,
      title: 'AI learns',
      hint: 'New: the AI takes confirmed reasons into its model. After the shift you see this as a learning card.',
    },
  ],
  moduleBadges: {
    impact: 'Risk and impact analysis',
    'proposal-compare': 'Impact analysis: no intervention, AI proposal and your choice',
    'decision-log': 'Basis for reflection and learning',
  },
  modeIntros: {
    'co-learning': {
      mode: 'co-learning',
      wp: 'Co-Learning · Walensee',
      title: 'A disruption in the single-track section',
      tagline: 'The AI shows impacts and options. You decide and learn from it.',
      whatHappens:
        'The Pfäffikon SZ–Chur line along the Walensee, from Ziegelbrücke to Walenstadt, with a single-track section. Three trains run to the timetable. After a short while one train stops in the middle of the single-track section, and the train behind it runs up on it. What happens next is up to you.',
      focusView:
        'In the centre, the track diagram and the train path diagram as tabs, the timetable below. Drag the track diagram sideways with the mouse, zoom with the wheel. The Co-Learning modules are on the right.',
      yourRole:
        'You dispatch. The AI ranks nothing and recommends nothing: you choose yourself, then compare with an alternative and think about your decision.',
      whatYouCanControl: [
        'Start, pause or step the simulation',
        'Choose an option for an affected train',
        'Compare in advance under «Action options»: no intervention, AI proposal and your own choice',
        'After a decision, give your reason, as a rule or just for this time',
      ],
      watchFor: [
        'Panels with a violet edge are the new extension. Everything else stands for the TMS as a whole.',
        'Options appear without ranking and without «recommended»',
        'Blue stands for your decision, yellow for the AI’s variant',
        'A guide at the top leads through the nine steps. The next module is highlighted.',
      ],
      goal:
        'This is not about perfect dispatching, but about getting a feel for what the modules do, as a basis for your estimate.',
      note: PROTOTYPE_DISCLAIMER_EN,
      labels: {
        stepPrefix: 'Mode',
        stepOf: 'of',
        whatHappens: 'What happens',
        focusView: 'Where to look',
        yourRole: 'Your role',
        control: 'What you can do',
        watchFor: 'What to watch for',
        goal: 'Goal',
        start: 'Start scenario',
        exit: 'End tour',
      },
    },
  },
  opening: {
    eyebrow: 'Expert interview · Co-Learning',
    title: 'Experience Co-Learning in dispatching',
    lead: 'A quarter of an hour of Co-Learning to try out, as a shared basis for the interview that follows.',
    byline: 'Daniel Boos · CAS Financial Decision Making, iimt University of Fribourg · as part of AI4REALNET',
    sections: [
      {
        heading: 'The project',
        body:
          'AI4REALNET researches how humans and AI work together in safety-critical networks, with MARL algorithms (multi-agent reinforcement learning: several learning AI agents). Co-Learning is one aspect of it.',
      },
      {
        heading: 'What it is about',
        body:
          'Co-Learning means the dispatcher and the AI learn from each other. The AI shows impacts and alternatives, you decide and give your reasons, the AI adapts. It is an extension of the TMS, not an AI-controlled system.',
      },
      {
        heading: 'What we need from you',
        body:
          'Your estimates feed a cost-benefit calculation that plays through many possible courses over ten years (Monte Carlo simulation).',
        items: [
          'Three values per cost and benefit item: maximum, minimum, most likely value, in person-months or CHF',
          'The reference is a finished system in operation, not this prototype',
          'A wide range is a valid answer',
        ],
      },
      {
        heading: 'Who decides what',
        items: [
          'TMS: plans the timetable and adjusts it with its optimisation algorithm',
          'AI: proposes deviations for the concrete situation, intended as MARL agents; in the prototype a classic planner still does the computing',
          'You: decide as the expert, and the AI learns from that',
        ],
      },
      {
        heading: 'About the prototype',
        body:
          'Flatland is a deliberately simplified railway simulation: no signals, no train dynamics. The new Co-Learning modules have a violet edge. ' +
          PROTOTYPE_DISCLAIMER_EN,
      },
    ],
    proceedLabel: 'Continue to the tour',
  },
  closing: {
    eyebrow: 'Overview · basis for the estimate',
    title: 'The Co-Learning modules at a glance',
    lead:
      'Six modules support the shared learning process of dispatcher and AI. They are arranged along Kolb’s learning cycle.',
    kolbIntro:
      'Learning from experience runs through four phases. A Co-Learning system can support three of them. Abstract conceptualisation stays with the human today.',
    kolb: [
      { name: 'Concrete experience', supported: true, note: 'Living through a situation: impacts and options for action' },
      { name: 'Reflective observation', supported: true, note: 'Looking back: what happened, why did I decide that way?' },
      { name: 'Abstract conceptualisation', supported: false, note: 'Deriving your own rules, not supported technically' },
      { name: 'Active experimentation', supported: true, note: 'Trying things out: alternatives and incidents in the sandbox' },
    ],
    loops: [
      {
        name: 'Operational loop',
        steps: [
          { actor: 'TMS', action: 'detects a conflict or disruption' },
          { actor: 'AI', action: 'assesses risk and impact' },
          { actor: 'AI', action: 'proposes alternatives' },
          { actor: 'Dispatcher', action: 'reviews and decides' },
          { actor: 'TMS', action: 'executes, updates network and KPIs' },
        ],
      },
      {
        name: 'Learning loop',
        steps: [
          { actor: 'AI', action: 'prompts reflection, groups similar situations' },
          { actor: 'AI / TMS', action: 'summarises the shift’s measures and KPI effect' },
          { actor: 'Dispatcher', action: 'practises known and new high-risk cases in the sandbox' },
          { actor: 'AI', action: 'updates its model from the feedback' },
        ],
      },
    ],
    loopsNote:
      'In practice there is learning in the operational loop too. The split simplifies the cost estimate.',
    modules: [
      {
        name: 'Risk & impact analysis',
        area: 'Impact Analysis',
        kolbPhase: 'Concrete experience',
        does: 'Compute time buffers, show required measures and affected sectors, estimate the effect on affected trains',
        inTour: 'Panel «Situation: risk & impact» on the right, as soon as the disruption takes effect',
        status: 'partial',
        statusNote: 'Affected trains, time buffer, kind of measure and affected section live; the section is only named between two places, not by interlocking sector',
      },
      {
        name: 'Alternatives',
        area: 'Alternative Actions',
        kolbPhase: 'Concrete experience',
        does: 'Options for action computed by the AI',
        inTour: 'Panel «Action options»: no intervention, AI replan and your choice side by side, also directly at the train on the map',
        status: 'live',
        statusNote: 'Hands-on; the AI computes with a classic planner instead of learned agents',
      },
      {
        name: 'Reflection',
        area: 'Reflection',
        kolbPhase: 'Reflective observation',
        does: 'Ask reflection questions, group similar situations, summarise automatically, share anonymised in the team',
        inTour: 'Dialog «Why this decision?» right after the decision (step 6)',
        status: 'partial',
        statusNote: 'Questions and feedback live, team sharing not built',
      },
      {
        name: 'Shift summary',
        area: 'Sandbox',
        kolbPhase: 'Active experimentation',
        does: 'Summarise all measures, affected trains and KPIs of a shift',
        inTour: 'After the shift (step 7)',
        status: 'live',
        statusNote: 'Hands-on; summarises one episode here, not a whole shift',
      },
      {
        name: 'Event simulation',
        area: 'Sandbox',
        kolbPhase: 'Active experimentation',
        does: 'Replay incidents you had with other measures, practise high-risk cases never experienced',
        inTour: 'After the shift in the sandbox (step 8)',
        status: 'partial',
        statusNote: 'Variants precomputed with the simulator, not yet playable yourself',
      },
      {
        name: 'System co-learning',
        area: 'Co-Learning AI',
        kolbPhase: 'AI side',
        does: 'Adapt the recommendation model from feedback, provide input for TMS algorithms',
        inTour: 'Learning cards after the shift (step 9)',
        status: 'partial',
        statusNote: 'Preference model live, feedback into the TMS concept only',
      },
    ],
    statusLabels: {
      live: 'hands-on',
      partial: 'partial',
      concept: 'concept',
    },
    estimationReminder:
      'Please estimate for a finished system in operation, not for this prototype: maximum, minimum, most likely value.',
    disclaimer: PROTOTYPE_DISCLAIMER_EN,
    sources: 'Sources: Hamouche et al. (2026), Mussi et al. (2025), Bessa et al. (2026), AI4REALNET.',
  },
};

/**
 * Olten: explore the time-distance diagram — a short Recommendation-mode tour on a
 * real Swiss node (flatland-scenarios), in its own layout
 * (`preset-olten-zug-weg`), on `olten-dense`: the hour's timetable compressed
 * threefold, so trains get in each other's way without a scripted breakdown
 * (the original ran ~3 trains at a time, too few for strategies to differ).
 * No opening or closing page: the mode intro frames it.
 */
const OLTEN_ZWL_BASE = {
  zwlRoute: { from: 'P-BERN', to: 'P-BASEL' },
  autoStart: true,
} as const;

const OLTEN_ZWL_EN: TourBriefing = {
  ...OLTEN_ZWL_BASE,
  id: 'olten-zug-weg-en',
  language: 'en',
  modeIntros: {
    recommendation: {
      mode: 'recommendation',
      wp: 'Recommendation · Olten',
      title: 'Explore the time-distance diagram',
      tagline: 'A real node, run busy. The AI simulates the strategies; you decide and steer.',
      whatHappens:
        'Olten: ten platform tracks and six lines leaving towards Basel, Sissach, Aarau, Solothurn, Bern and Luzern. The hour’s 52 trains are compressed into about twenty minutes, so some nine run at once; trains also break down at random now and then. After about two minutes the node fills up and trains start to get in each other’s way.',
      focusView:
        'In the centre: the track diagram on the left, the time-distance diagram on the right with the timetable below. The diagram opens on the section towards Bern → towards Basel; choose any other section — or click a station on the map — with From / To above it. Events are on the left, Combined Actions and the train detail on the right.',
      yourRole:
        'You dispatch. When trains block each other, Combined Actions simulates three strategies for the whole network — keep course, switch strategy, re-plan all trains (PP, AI4REALNET) — and marks the best with its confidence; you choose, reorder the re-plan or keep course — and you can steer single trains yourself.',
      whatYouCanControl: [
        'Start, pause or step the simulation',
        'Choose the section the time-distance diagram shows (From / To, swap)',
        'Pick a train in the diagram, on the map or in the timetable, then steer it in the train detail',
        'Choose, reorder or reject the AI’s package in Combined Actions',
      ],
      watchFor: [
        'Up to “now” the line shows what happened, after it the forecast; grey dotted ribbons = a forecast conflict on the section',
        'A train picked in one view is highlighted in all three',
        'Trains enter and leave the diagram where they join or leave the chosen section',
        'Olten has no timetable plan, so there is no target line and no delay marks here — the Walensee tours show those',
      ],
      goal: 'Get a feel for reading traffic along a section of a network, seeing a conflict coming in the forecast, and resolving it with the AI’s ranked options at hand.',
      note: 'This is a prototype: the look and wording of the panels are not final.',
      labels: {
        stepPrefix: 'Mode',
        stepOf: 'of',
        whatHappens: 'What happens',
        focusView: 'Where to look',
        yourRole: 'Your role',
        control: 'What you can do',
        watchFor: 'What to watch for',
        goal: 'Goal',
        start: 'Start scenario',
        exit: 'End tour',
      },
    },
  },
};

const OLTEN_ZWL_DE: TourBriefing = {
  ...OLTEN_ZWL_BASE,
  id: 'olten-zug-weg-de',
  language: 'de',
  modeIntros: {
    recommendation: {
      mode: 'recommendation',
      wp: 'Recommendation · Olten',
      title: 'Das Zeit-Weg-Liniendiagramm erkunden',
      tagline: 'Ein echter Knoten, voll ausgelastet. Die KI simuliert die Strategien; du entscheidest und steuerst.',
      whatHappens:
        'Olten: zehn Bahnsteiggleise und sechs Linien Richtung Basel, Sissach, Aarau, Solothurn, Bern und Luzern. Die 52 Züge einer Stunde sind auf etwa zwanzig Minuten gestaucht, rund neun fahren gleichzeitig; ab und zu fällt zufällig einer aus. Nach etwa zwei Minuten füllt sich der Knoten, und die Züge kommen sich in die Quere.',
      focusView:
        'In der Mitte links der Streckenspiegel, rechts das Zeit-Weg-Liniendiagramm (ZWL) mit dem Fahrplan darunter. Das Diagramm zeigt zuerst den Abschnitt Richtung Bern → Richtung Basel; mit Von / Nach darüber — oder per Klick auf eine Station im Streckenspiegel — wählst du jeden anderen. Links die Ereignisse, rechts Combined Actions und das Zug-Detail.',
      yourRole:
        'Du disponierst. Blockieren sich Züge, simuliert Combined Actions drei Strategien fürs ganze Netz — weiter wie bisher, Strategie wechseln, alle Züge neu planen (PP, AI4REALNET) — und markiert die beste mit ihrer Sicherheit; du wählst, ordnest die Neuplanung um oder bleibst dabei — und kannst einzelne Züge selbst steuern.',
      whatYouCanControl: [
        'Die Simulation starten, pausieren oder schrittweise laufen lassen',
        'Den Abschnitt des Zeit-Weg-Liniendiagramms (ZWL) wählen (Von / Nach, Richtung tauschen)',
        'Einen Zug im Diagramm, auf der Karte oder im Fahrplan anklicken und im Zug-Detail steuern',
        'Das Paket der KI in Combined Actions wählen, umordnen oder ablehnen',
      ],
      watchFor: [
        'Bis «jetzt» zeigt die Linie, was passiert ist, danach die Prognose; graue, gepunktete Bänder = ein prognostizierter Konflikt auf dem Abschnitt',
        'Ein gewählter Zug ist in allen drei Ansichten hervorgehoben',
        'Züge erscheinen und verschwinden dort, wo sie in den gewählten Abschnitt ein- oder aus ihm herausfahren',
        'Olten hat keinen Soll-Fahrplan, darum fehlen hier Soll-Linie und Verspätungsmarken — die zeigen die Walensee-Touren',
      ],
      goal: 'Ein Gefühl dafür bekommen, wie man Verkehr entlang eines Abschnitts in einem Netz liest, einen Konflikt in der Prognose kommen sieht und ihn mit den gerankten Optionen der KI löst.',
      note: 'Das ist ein Prototyp: Aussehen und Texte der Panels sind nicht endgültig.',
      labels: {
        stepPrefix: 'Modus',
        stepOf: 'von',
        whatHappens: 'Was passiert',
        focusView: 'Wohin du schaust',
        yourRole: 'Deine Rolle',
        control: 'Was du tun kannst',
        watchFor: 'Worauf du achtest',
        goal: 'Ziel',
        start: 'Szenario starten',
        exit: 'Tour beenden',
      },
    },
  },
};

/**
 * Walensee: strategies on the time-distance diagram — the corridor twin of the Olten
 * tour, where the simulated strategies actually differ. Its own breakdown
 * (`strategy-e1-breakdown-weesen`): the train due first through the
 * single-track section stops in Weesen; keeping the plan makes the others wait
 * (~50 min), a PP re-plan lets them go first (~24 min), Shortest Path
 * deadlocks the section.
 */
const WALENSEE_ZWL_BASE = {
  zwlRoute: { from: 'ZB', to: 'WAL' },
  mapTrainLabels: true,
  autoStart: true,
} as const;

const WALENSEE_ZWL_EN: TourBriefing = {
  ...WALENSEE_ZWL_BASE,
  id: 'walensee-zug-weg-en',
  language: 'en',
  modeIntros: {
    recommendation: {
      mode: 'recommendation',
      wp: 'Recommendation · Walensee',
      title: 'Strategies for a single-track conflict',
      tagline: 'The first train for the single-track section breaks down. The AI simulates the strategies; you choose.',
      whatHappens:
        'The Pfäffikon SZ–Chur line along the Walensee, Ziegelbrücke to Walenstadt, with a single-track section between Mühlehorn and Tiefenwinkel. Three trains run to the timetable; IC_703 is due through the section first. After about 20 seconds it breaks down in Weesen, just before the section — and the timetable still has the others wait for it. The run stops by itself once the conflict is forecast, so you can read the strategies.',
      focusView:
        'In the centre: the track diagram on top, the time-distance diagram below it (opening on Ziegelbrücke → Walenstadt) and the timetable. On the right, Combined Actions compares three strategies, each simulated to the same horizon; below it the train detail.',
      yourRole:
        'You dispatch. The AI marks the strategy with the best simulated outcome and says how sure it is; you choose, reorder the re-plan, or keep course — and you can steer single trains in the diagram yourself.',
      whatYouCanControl: [
        'Start, pause or step the simulation',
        'Compare the strategies: keep course, switch strategy, re-plan all trains (PP, AI4REALNET)',
        'Reorder the trains of the re-plan: the planner re-solves your order',
        'Apply a strategy — it drives all trains until you change it',
        'Pick a train and steer it at its next switch, in the diagram or in the train detail',
      ],
      watchFor: [
        'Keep course means waiting for IC_703; the re-plan lets ICE_42 overtake in Weesen and RE_18 through first',
        'Decide early: the longer you wait, the less the re-plan can still save',
        'A strategy can cost time: “↑ n min” — or deadlock the section entirely',
        'The confidence says how clearly the best strategy beats the runner-up',
        'Up to “now” = what happened, after it = the forecast, thin = the timetable',
      ],
      goal: 'See what re-planning is worth against the timetable, why deciding early matters — and why a strategy switch that sounds harmless can block a single-track section.',
      note: 'This is a prototype: the look and wording of the panels are not final.',
      labels: {
        stepPrefix: 'Mode', stepOf: 'of', whatHappens: 'What happens', focusView: 'Where to look', yourRole: 'Your role',
        control: 'What you can do', watchFor: 'What to watch for', goal: 'Goal', start: 'Start scenario', exit: 'End tour',
      },
    },
  },
};

const WALENSEE_ZWL_DE: TourBriefing = {
  ...WALENSEE_ZWL_BASE,
  id: 'walensee-zug-weg-de',
  language: 'de',
  modeIntros: {
    recommendation: {
      mode: 'recommendation',
      wp: 'Recommendation · Walensee',
      title: 'Strategien für einen Einspur-Konflikt',
      tagline: 'Der erste Zug für den Einspurabschnitt fällt aus. Die KI simuliert die Strategien; du wählst.',
      whatHappens:
        'Strecke Pfäffikon SZ–Chur am Walensee, Ziegelbrücke bis Walenstadt, mit einem Einspurabschnitt zwischen Mühlehorn und Tiefenwinkel. Drei Züge fahren nach Fahrplan; IC_703 soll als Erster durch den Abschnitt. Nach etwa 20 Sekunden fällt er in Weesen aus, kurz vor dem Abschnitt — und der Fahrplan lässt die anderen weiter auf ihn warten. Sobald der Konflikt prognostiziert ist, hält die Simulation von selbst an, damit du die Strategien lesen kannst.',
      focusView:
        'In der Mitte oben der Streckenspiegel, darunter das Zeit-Weg-Liniendiagramm (ZWL, startet mit Ziegelbrücke → Walenstadt) und der Fahrplan. Rechts vergleicht Combined Actions drei Strategien, jede bis zum selben Horizont simuliert; darunter das Zug-Detail.',
      yourRole:
        'Du disponierst. Die KI markiert die Strategie mit dem besten simulierten Ergebnis und sagt, wie sicher sie ist; du wählst, ordnest die Neuplanung um oder bleibst beim bisherigen Kurs — und kannst einzelne Züge im Diagramm selbst steuern.',
      whatYouCanControl: [
        'Die Simulation starten, pausieren oder schrittweise laufen lassen',
        'Die Strategien vergleichen: weiter wie bisher, Strategie wechseln, alle Züge neu planen (PP, AI4REALNET)',
        'Die Züge der Neuplanung umordnen: der Planer rechnet deine Reihenfolge neu',
        'Eine Strategie übernehmen — sie gilt für alle Züge, bis du sie änderst',
        'Einen Zug wählen und an seiner nächsten Weiche steuern, im Diagramm oder im Zug-Detail',
      ],
      watchFor: [
        'Weiter wie bisher heisst: auf IC_703 warten; die Neuplanung lässt ICE_42 in Weesen überholen und RE_18 zuerst durch',
        'Früh entscheiden: Je länger du wartest, desto weniger kann die Neuplanung noch sparen',
        'Eine Strategie kann Zeit kosten: «↑ n min» — oder den Abschnitt ganz blockieren',
        'Die Sicherheit sagt, wie klar die beste Strategie die zweitbeste schlägt',
        'Bis «jetzt» = was passiert ist, danach die Prognose, dünn = der Fahrplan',
      ],
      goal: 'Sehen, was eine Neuplanung gegenüber dem Fahrplan wert ist, warum frühes Entscheiden zählt — und warum ein Strategiewechsel, der harmlos klingt, einen Einspurabschnitt blockieren kann.',
      note: 'Das ist ein Prototyp: Aussehen und Texte der Panels sind nicht endgültig.',
      labels: {
        stepPrefix: 'Modus', stepOf: 'von', whatHappens: 'Was passiert', focusView: 'Wohin du schaust', yourRole: 'Deine Rolle',
        control: 'Was du tun kannst', watchFor: 'Worauf du achtest', goal: 'Ziel', start: 'Szenario starten', exit: 'Tour beenden',
      },
    },
  },
};

/**
 * Walensee · recommendation and uncertainty — the same Weesen breakdown as the
 * strategy tour, read through the Recommendation layout with the AI's
 * uncertainty next to its recommendation (`preset-recommendation-trust`): the
 * triaged event feed (C2), Impact, the policy-level recommendations and Risk &
 * Uncertainty (A1). The guide walks detect → assess → alternatives → decide →
 * execute; "decide" points at A1, because judging how far to rely on the
 * recommendation is the step this tour is about.
 */
const WALENSEE_RECOMMENDATION_TRUST_BASE = {
  zwlRoute: { from: 'ZB', to: 'WAL' },
  mapTrainLabels: true,
  autoStart: true,
} as const;

const WALENSEE_RECOMMENDATION_TRUST_EN: TourBriefing = {
  ...WALENSEE_RECOMMENDATION_TRUST_BASE,
  id: 'walensee-recommendation-trust-en',
  language: 'en',
  guide: [
    {
      id: 'detect',
      loop: 'operational',
      panelType: 'triaged-events',
      title: 'Notice the event',
      hint: 'The simulation runs. After about 20 seconds IC_703 breaks down in Weesen. The event feed on the left sorts it under “Act now”, above everything that can wait.',
    },
    {
      id: 'assess',
      loop: 'operational',
      panelType: 'impact',
      title: 'Whom it affects',
      hint: 'Impact shows which trains the breakdown holds up and by how much.',
    },
    {
      id: 'alternatives',
      loop: 'operational',
      panelType: 'recommendations',
      title: 'Read the recommendation and its uncertainty',
      hint: 'The AI ranks its options with a score and a confidence. Below, Risk & Uncertainty shows how sure the AI is and how far its options disagree. Low confidence or a wide band is a reason to look closer before you accept or reject.',
    },
    {
      id: 'decide',
      loop: 'operational',
      panelType: 'impact',
      title: 'Decide for the affected train',
      hint: 'In Impact, choose a measure for the train that is held up: hold, change its route or let it proceed. If you don’t, the AI decides after the countdown.',
    },
    {
      id: 'execute',
      loop: 'operational',
      title: 'Watch it run',
      hint: 'Let the simulation continue and watch in the time-distance diagram whether the decision pays off.',
    },
  ],
  modeIntros: {
    recommendation: {
      mode: 'recommendation',
      wp: 'Recommendation · Walensee',
      title: 'The recommendation and how sure the AI is',
      tagline: 'A train breaks down before the single-track section. The AI recommends — and shows how far to rely on it. You decide.',
      whatHappens:
        'The Pfäffikon SZ–Chur line along the Walensee, Ziegelbrücke to Walenstadt, with a single-track section between Mühlehorn and Tiefenwinkel. Three trains run to the timetable; IC_703 is due through the section first. After about 20 seconds it breaks down in Weesen, just before the section, and the others have to wait for it.',
      focusView:
        'Left: the situation and the event feed, sorted into act now, act soon and observe. Centre: the track map on top, the time-distance diagram below it (Ziegelbrücke → Walenstadt). Right, read top to bottom: Impact, the AI’s recommendation, Risk & Uncertainty, and the train detail.',
      yourRole:
        'You dispatch. The AI recommends an option and says how sure it is; you judge whether to rely on it, and accept or override.',
      whatYouCanControl: [
        'Start, pause or step the simulation',
        'Pick an event in the feed to select the train it concerns',
        'Compare the AI’s ranked options and accept one',
        'Override the recommendation and choose differently',
        'Open “what is uncertain” in Risk & Uncertainty for the reasons behind the number',
      ],
      watchFor: [
        'Which event the feed puts under “Act now”, and why',
        'Score is how good an option is; confidence is how sure the AI is that it beats the current course',
        'A wide band means the AI’s options disagree — then the recommendation is less certain than its rank suggests',
        'The confidence is model-reported, not yet calibrated against outcomes',
      ],
      goal: 'See a recommendation together with its uncertainty, and notice when that makes you accept it, look closer or override it.',
      note: 'This is a prototype: the look and wording of the panels are not final.',
      labels: {
        stepPrefix: 'Mode', stepOf: 'of', whatHappens: 'What happens', focusView: 'Where to look', yourRole: 'Your role',
        control: 'What you can do', watchFor: 'What to watch for', goal: 'Goal', start: 'Start scenario', exit: 'End tour',
      },
    },
  },
};

const WALENSEE_RECOMMENDATION_TRUST_DE: TourBriefing = {
  ...WALENSEE_RECOMMENDATION_TRUST_BASE,
  id: 'walensee-recommendation-trust-de',
  language: 'de',
  guide: [
    {
      id: 'detect',
      loop: 'operational',
      panelType: 'triaged-events',
      title: 'Ereignis erkennen',
      hint: 'Die Simulation läuft. Nach etwa 20 Sekunden fällt IC_703 in Weesen aus. Der Ereignis-Feed links ordnet das unter «Jetzt handeln» ein, über allem, was warten kann.',
    },
    {
      id: 'assess',
      loop: 'operational',
      panelType: 'impact',
      title: 'Wen es betrifft',
      hint: 'Impact zeigt, welche Züge der Ausfall aufhält und um wie viel.',
    },
    {
      id: 'alternatives',
      loop: 'operational',
      panelType: 'recommendations',
      title: 'Empfehlung und Unsicherheit lesen',
      hint: 'Die KI ordnet ihre Optionen mit Score und Konfidenz. Darunter zeigt Risk & Uncertainty, wie sicher die KI ist und wie stark ihre Optionen auseinanderliegen. Tiefe Konfidenz oder ein breites Band heisst: genauer hinschauen, bevor du übernimmst oder ablehnst.',
    },
    {
      id: 'decide',
      loop: 'operational',
      panelType: 'impact',
      title: 'Für den betroffenen Zug entscheiden',
      hint: 'Wähle in Impact eine Massnahme für den aufgehaltenen Zug: halten, Fahrweg ändern oder weiterfahren lassen. Tust du es nicht, entscheidet die KI nach Ablauf des Countdowns.',
    },
    {
      id: 'execute',
      loop: 'operational',
      title: 'Wirkung verfolgen',
      hint: 'Lass die Simulation weiterlaufen und schau im Zeit-Weg-Liniendiagramm, ob sich die Entscheidung auszahlt.',
    },
  ],
  modeIntros: {
    recommendation: {
      mode: 'recommendation',
      wp: 'Recommendation · Walensee',
      title: 'Die Empfehlung und wie sicher die KI ist',
      tagline: 'Ein Zug fällt vor dem Einspurabschnitt aus. Die KI empfiehlt — und zeigt, wie weit du dich darauf verlassen kannst. Du entscheidest.',
      whatHappens:
        'Strecke Pfäffikon SZ–Chur am Walensee, Ziegelbrücke bis Walenstadt, mit einem Einspurabschnitt zwischen Mühlehorn und Tiefenwinkel. Drei Züge fahren nach Fahrplan; IC_703 soll als Erster durch den Abschnitt. Nach etwa 20 Sekunden fällt er in Weesen aus, kurz vor dem Abschnitt, und die anderen müssen auf ihn warten.',
      focusView:
        'Links die Lage und der Ereignis-Feed, sortiert nach «Jetzt handeln», «Bald handeln» und «Beobachten». In der Mitte oben der Streckenspiegel, darunter das Zeit-Weg-Liniendiagramm (Ziegelbrücke → Walenstadt). Rechts von oben nach unten: Impact, die Empfehlung der KI, Risk & Uncertainty und das Zug-Detail.',
      yourRole:
        'Du disponierst. Die KI empfiehlt eine Option und sagt, wie sicher sie ist; du beurteilst, ob du dich darauf verlässt, und nimmst an oder übersteuerst.',
      whatYouCanControl: [
        'Die Simulation starten, pausieren oder schrittweise laufen lassen',
        'Ein Ereignis im Feed anklicken, um den betroffenen Zug auszuwählen',
        'Die geordneten Optionen der KI vergleichen und eine übernehmen',
        'Die Empfehlung übersteuern und anders entscheiden',
        'In Risk & Uncertainty «Was ist unsicher» öffnen, um die Gründe hinter der Zahl zu sehen',
      ],
      watchFor: [
        'Welches Ereignis der Feed unter «Jetzt handeln» einordnet, und warum',
        'Der Score sagt, wie gut eine Option ist; die Konfidenz, wie sicher die KI ist, dass sie den bisherigen Kurs schlägt',
        'Ein breites Band heisst: Die Optionen der KI liegen auseinander — die Empfehlung ist unsicherer, als ihr Rang vermuten lässt',
        'Die Konfidenz meldet das Modell selbst; sie ist noch nicht an echten Ergebnissen kalibriert',
      ],
      goal: 'Eine Empfehlung zusammen mit ihrer Unsicherheit sehen — und merken, wann du deshalb annimmst, genauer hinschaust oder übersteuerst.',
      note: 'Das ist ein Prototyp: Aussehen und Texte der Panels sind nicht endgültig.',
      labels: {
        stepPrefix: 'Modus', stepOf: 'von', whatHappens: 'Was passiert', focusView: 'Wohin du schaust', yourRole: 'Deine Rolle',
        control: 'Was du tun kannst', watchFor: 'Worauf du achtest', goal: 'Ziel', start: 'Szenario starten', exit: 'Tour beenden',
      },
    },
  },
};

/**
 * Corridor · Director — Director on the PF–CH corridor with intermediate stops
 * (16 trains). The Walensee case was tried first and dropped: with three trains
 * and no stops all three focuses plan the same, so the choice would show
 * nothing; here trains meet at stations, and delay / connections / stability
 * plan differently (docs/plans/tours-experiments-cleanup.md §1). Built on the
 * Director map surfaces of PR #96 — contention tint and label, option bars.
 */
const CORRIDOR_DIRECTOR_BASE = {
  mapTrainLabels: true,
} as const;

const CORRIDOR_DIRECTOR_EN: TourBriefing = {
  ...CORRIDOR_DIRECTOR_BASE,
  id: 'corridor-director-en',
  language: 'en',
  modeIntros: {
    director: {
      mode: 'director',
      wp: 'Director · PF–CH corridor',
      title: 'The AI dispatches, you set the goal',
      tagline: 'Sixteen trains with stops along the line — the AI plans them all; you decide what it optimises for.',
      whatHappens:
        'The Pfäffikon SZ–Chur line with sixteen trains that call at stations on the way, so trains meet and connections exist. The AI dispatches every train and re-plans as the situation changes — you do not dispatch single trains here. Planning takes time: about half a minute for the first plan, and each option is planned as its own run.',
      focusView:
        'Above the map: the strategy tiles A/B/C — minimise delay, keep connections, maximise stability. The option bars over the map show where along the line each option departs from the plan that is driving; the orange tint marks a forecast conflict and its label names the place.',
      yourRole:
        'You supervise. You choose what the plan optimises for and decide whether to commit an option; the AI does the rest.',
      whatYouCanControl: [
        'Choose the objective (A, B or C) and preview it before committing it',
        'Commit an option — it drives all trains from then on',
        'Pause, resume or end the shift',
      ],
      watchFor: [
        'The options differ here: a different number of trains changes route under each objective',
        'Where the option bars start: that is where an objective still makes a difference',
        'The AI-activity feed: what the planner decided and when it re-planned',
        'The three option plans take about a minute together; the running session is not touched meanwhile',
      ],
      goal: 'See what it means to hand dispatching to the AI and steer by objective only — and where you feel the pull to intervene.',
      note: 'This is a prototype: the look and wording of the panels are not final.',
      labels: {
        stepPrefix: 'Mode', stepOf: 'of', whatHappens: 'What happens', focusView: 'Where to look', yourRole: 'Your role',
        control: 'What you can do', watchFor: 'What to watch for', goal: 'Goal', start: 'Start scenario', exit: 'End tour',
      },
    },
  },
};

const CORRIDOR_DIRECTOR_DE: TourBriefing = {
  ...CORRIDOR_DIRECTOR_BASE,
  id: 'corridor-director-de',
  language: 'de',
  modeIntros: {
    director: {
      mode: 'director',
      wp: 'Director · Korridor PF–CH',
      title: 'Die KI disponiert, du gibst das Ziel vor',
      tagline: 'Sechzehn Züge mit Halten entlang der Strecke — die KI plant sie alle; du entscheidest, worauf sie optimiert.',
      whatHappens:
        'Die Strecke Pfäffikon SZ–Chur mit sechzehn Zügen, die unterwegs an Stationen halten; so treffen sich Züge, und es gibt Anschlüsse. Die KI disponiert alle Züge und plant um, wenn sich die Lage ändert — einzelne Züge disponierst du hier nicht. Planen braucht Zeit: etwa eine halbe Minute für den ersten Plan, und jede Option wird als eigener Lauf geplant.',
      focusView:
        'Über der Karte: die Strategie-Kacheln A/B/C — Verspätung minimieren, Anschlüsse halten, Stabilität maximieren. Die Options-Balken über der Karte zeigen, wo entlang der Strecke jede Option vom laufenden Plan abweicht; die orange Fläche markiert einen prognostizierten Konflikt, sein Label nennt den Ort.',
      yourRole:
        'Du überwachst. Du wählst, worauf der Plan optimiert, und entscheidest, ob du eine Option umsetzt; den Rest macht die KI.',
      whatYouCanControl: [
        'Das Ziel wählen (A, B oder C) und es vor dem Umsetzen in der Vorschau ansehen',
        'Eine Option umsetzen — sie fährt ab dann alle Züge',
        'Die Schicht pausieren, fortsetzen oder beenden',
      ],
      watchFor: [
        'Die Optionen unterscheiden sich hier: Je nach Ziel werden unterschiedlich viele Züge umgeleitet',
        'Wo die Options-Balken beginnen: dort macht ein Ziel noch einen Unterschied',
        'Den KI-Aktivitätsfeed: was der Planer entschieden hat und wann er neu geplant hat',
        'Die drei Options-Pläne brauchen zusammen etwa eine Minute; die laufende Session bleibt dabei unberührt',
      ],
      goal: 'Erleben, was es heisst, die Disposition der KI zu überlassen und nur über das Ziel zu steuern — und wo es dich drängt einzugreifen.',
      note: 'Das ist ein Prototyp: Aussehen und Texte der Panels sind nicht final.',
      labels: {
        stepPrefix: 'Modus', stepOf: 'von', whatHappens: 'Was passiert', focusView: 'Wohin du schaust', yourRole: 'Deine Rolle',
        control: 'Was du tun kannst', watchFor: 'Worauf du achtest', goal: 'Ziel', start: 'Szenario starten', exit: 'Tour beenden',
      },
    },
  },
};

/**
 * Director oversight (docs/plans/tour-director-oversight.md): the same
 * Director, read as supervision. Who decides what (Autonomy Map) and how far to
 * trust the plan that drives (Optimization Monitor).
 */
const DIRECTOR_OVERSIGHT_EN: TourBriefing = {
  id: 'director-oversight-en',
  language: 'en',
  mapTrainLabels: true,
  modeIntros: {
    director: {
      mode: 'director',
      wp: 'Director · Walensee',
      title: 'Supervise the AI: who decides, and how good is the plan?',
      tagline: 'The AI dispatches on its own. You watch what it decides and how far its plan can be trusted.',
      whatHappens:
        'Three trains on the Walensee corridor; one runs late into the single-track section. The AI plans every train, re-plans when the situation changes, and drives on its plan — you do not dispatch single trains here.',
      focusView:
        'Left, the Autonomy Map: for each kind of decision, who takes it in this mode. Right, the Optimization Monitor: what kind of plan drives the trains, since when, what the last re-plan did, and what the model cannot see. The A/B/C tiles below it stay your lever.',
      yourRole:
        'You supervise. You read who is in charge and how sound the plan is, and decide whether to change the objective — the AI does the rest.',
      whatYouCanControl: [
        'Choose the objective (A, B or C) and commit it',
        'Click a train listed as stuck in the Optimization Monitor to select it',
        'Pause, resume or end the shift',
      ],
      watchFor: [
        'Autonomy Map: conflicts and routine running are the AI\'s here; the objective is yours',
        'Optimization Monitor: whether the plan is a searched plan or a fallback — and that “searched” is not “optimal”',
        'What the last re-plan did: replaced the plan, or kept it because the new one was not better',
        'The list of what the model does not see: breakdowns, signals, dwell times',
        'The decision record: how often you, the AI and the system actually decided',
      ],
      goal: 'Judge from the screen, not from trust alone, when to let the AI run and when to step in.',
      note: 'This is a prototype: the look and wording of the panels are not final.',
      labels: {
        stepPrefix: 'Mode', stepOf: 'of', whatHappens: 'What happens', focusView: 'Where to look', yourRole: 'Your role',
        control: 'What you can do', watchFor: 'What to watch for', goal: 'Goal', start: 'Start scenario', exit: 'End tour',
      },
    },
  },
};

const DIRECTOR_OVERSIGHT_DE: TourBriefing = {
  id: 'director-oversight-de',
  language: 'de',
  mapTrainLabels: true,
  modeIntros: {
    director: {
      mode: 'director',
      wp: 'Director · Walensee',
      title: 'Die KI beaufsichtigen: Wer entscheidet, und wie gut ist der Plan?',
      tagline: 'Die KI disponiert selbstständig. Du siehst, was sie entscheidet und wie weit du ihrem Plan trauen kannst.',
      whatHappens:
        'Drei Züge auf dem Walensee-Korridor; einer fährt verspätet in den Einspurabschnitt. Die KI plant alle Züge, plant um, wenn sich die Lage ändert, und fährt nach ihrem Plan — einzelne Züge disponierst du hier nicht.',
      focusView:
        'Links die Autonomie-Karte: für jede Art von Entscheidung, wer sie in diesem Modus trifft. Rechts der Optimierungs-Monitor: welche Art von Plan die Züge fährt, seit wann, was der letzte Neuplan bewirkt hat und was das Modell nicht sieht. Die Kacheln A/B/C darunter bleiben dein Hebel.',
      yourRole:
        'Du beaufsichtigst. Du liest, wer am Zug ist und wie solide der Plan ist, und entscheidest, ob du das Ziel änderst — den Rest macht die KI.',
      whatYouCanControl: [
        'Das Ziel wählen (A, B oder C) und umsetzen',
        'Einen Zug, den der Optimierungs-Monitor als festgefahren listet, anklicken und auswählen',
        'Die Schicht pausieren, fortsetzen oder beenden',
      ],
      watchFor: [
        'Autonomie-Karte: Konflikte und der normale Betrieb liegen hier bei der KI, das Ziel bei dir',
        'Optimierungs-Monitor: ob ein gesuchter Plan fährt oder ein Rückfallplan — und dass «gesucht» nicht «optimal» heisst',
        'Was der letzte Neuplan bewirkt hat: Plan ersetzt, oder behalten, weil der neue nicht besser war',
        'Die Liste, was das Modell nicht sieht: Störungen, Signale, Haltezeiten',
        'Das Entscheidungsprotokoll: wie oft du, die KI und das System tatsächlich entschieden haben',
      ],
      goal: 'Am Bildschirm beurteilen, nicht nur aus Vertrauen, wann du die KI laufen lässt und wann du eingreifst.',
      note: 'Das ist ein Prototyp: Aussehen und Texte der Panels sind nicht final.',
      labels: {
        stepPrefix: 'Modus', stepOf: 'von', whatHappens: 'Was passiert', focusView: 'Wohin du schaust', yourRole: 'Deine Rolle',
        control: 'Was du tun kannst', watchFor: 'Worauf du achtest', goal: 'Ziel', start: 'Szenario starten', exit: 'Tour beenden',
      },
    },
  },
};

/**
 * Live variants (docs/plans/live-tours-shift-rounds.md §2): the same tour with
 * random breakdowns instead of the scripted one. Only what the story told
 * changes — what happens, the tagline, what to watch for; where to look and
 * what you can do stay the scripted tour's.
 */
function liveVariant(
  base: TourBriefing,
  id: string,
  mode: InteractionMode,
  patch: Pick<ModeIntro, 'tagline' | 'whatHappens' | 'watchFor'>,
): TourBriefing {
  const intro = base.modeIntros?.[mode];
  if (!intro) throw new Error(`Briefing ${base.id} has no ${mode} intro`);
  return { ...base, id, modeIntros: { ...base.modeIntros, [mode]: { ...intro, ...patch } } };
}

const WALENSEE_ZWL_LIVE_EN = liveVariant(WALENSEE_ZWL_EN, 'walensee-zug-weg-live-en', 'recommendation', {
  tagline: 'Live: trains break down at random. The AI simulates the strategies; you choose.',
  whatHappens:
    'The Walensee line from Ziegelbrücke to Walenstadt, with the single-track section between Mühlehorn and Tiefenwinkel, and three trains to the timetable. Nothing is scripted: breakdowns happen at random, so you do not know which train, where or when. The run stops by itself at the first forecast conflict. The seed in the footer replays exactly this run.',
  watchFor: [
    'Whether a breakdown matters at all: only one that meets the single-track section forces a decision',
    'Decide early: the longer you wait, the less a re-plan can still save',
    'A strategy can cost time: “↑ n min” — or deadlock the section entirely',
    'The confidence says how clearly the best strategy beats the runner-up',
  ],
});
const WALENSEE_ZWL_LIVE_DE = liveVariant(WALENSEE_ZWL_DE, 'walensee-zug-weg-live-de', 'recommendation', {
  tagline: 'Live: Züge fallen zufällig aus. Die KI simuliert die Strategien; du wählst.',
  whatHappens:
    'Die Walensee-Strecke von Ziegelbrücke bis Walenstadt, mit dem Einspurabschnitt zwischen Mühlehorn und Tiefenwinkel, und drei Züge nach Fahrplan. Nichts ist geskriptet: Ausfälle passieren zufällig, du weisst also nicht, welcher Zug wo und wann. Beim ersten prognostizierten Konflikt hält die Simulation von selbst an. Mit dem Seed unten in der Leiste lässt sich genau dieser Lauf wiederholen.',
  watchFor: [
    'Ob ein Ausfall überhaupt zählt: Nur einer, der auf den Einspurabschnitt trifft, erzwingt eine Entscheidung',
    'Früh entscheiden: Je länger du wartest, desto weniger kann eine Neuplanung noch retten',
    'Eine Strategie kann Zeit kosten: «↑ n min» — oder den Abschnitt ganz blockieren',
    'Die Konfidenz sagt, wie deutlich die beste Strategie die zweitbeste schlägt',
  ],
});

const OLTEN_ZWL_LIVE_EN = liveVariant(OLTEN_ZWL_EN, 'olten-zug-weg-live-en', 'recommendation', {
  tagline: 'Live: a busy Olten where trains break down at random. The AI simulates the strategies; you decide.',
  whatHappens:
    'Olten with the hour’s timetable compressed threefold — about nine trains on the map at once. On top, trains break down at random: which one, where and when is not scripted. The run stops by itself at the first forecast conflict. The seed in the footer replays exactly this run.',
  watchFor: [
    'A breakdown in the node spreads: watch which lines in the time-distance diagram bend after it',
    'The conflict label names the place, on the map and in the diagram alike',
    'Which strategy wins changes with the situation — it is simulated each time, not looked up',
  ],
});
const OLTEN_ZWL_LIVE_DE = liveVariant(OLTEN_ZWL_DE, 'olten-zug-weg-live-de', 'recommendation', {
  tagline: 'Live: ein volles Olten, in dem Züge zufällig ausfallen. Die KI simuliert die Strategien; du entscheidest.',
  whatHappens:
    'Olten mit dem Stundenfahrplan auf ein Drittel gestaucht — etwa neun Züge gleichzeitig auf der Karte. Dazu fallen Züge zufällig aus: welcher, wo und wann, ist nicht geskriptet. Beim ersten prognostizierten Konflikt hält die Simulation von selbst an. Mit dem Seed unten in der Leiste lässt sich genau dieser Lauf wiederholen.',
  watchFor: [
    'Ein Ausfall im Knoten breitet sich aus: Achte darauf, welche Linien im ZWL danach abknicken',
    'Das Konflikt-Label nennt den Ort, auf der Karte und im Diagramm gleich',
    'Welche Strategie gewinnt, hängt von der Lage ab — sie wird jedes Mal simuliert, nicht nachgeschlagen',
  ],
});

const CORRIDOR_DIRECTOR_LIVE_EN = liveVariant(CORRIDOR_DIRECTOR_EN, 'corridor-director-live-en', 'director', {
  tagline: 'Live: sixteen trains, random breakdowns — the AI re-plans on its own; you decide what it optimises for.',
  whatHappens:
    'The Pfäffikon SZ–Chur line with sixteen trains that stop on the way. Trains break down at random, and the AI re-plans around each breakdown on its own — you do not dispatch single trains here. Planning takes time: about half a minute for the first plan, each option is planned as its own run. The seed in the footer replays exactly this run.',
  watchFor: [
    'After a breakdown: does the AI re-plan, and do the options start to differ?',
    'Where the option bars start: that is where an objective still makes a difference',
    'The AI-activity feed: what the planner decided and when it re-planned',
  ],
});
const CORRIDOR_DIRECTOR_LIVE_DE = liveVariant(CORRIDOR_DIRECTOR_DE, 'corridor-director-live-de', 'director', {
  tagline: 'Live: sechzehn Züge, zufällige Ausfälle — die KI plant selbst um; du entscheidest, worauf sie optimiert.',
  whatHappens:
    'Die Strecke Pfäffikon SZ–Chur mit sechzehn Zügen, die unterwegs halten. Züge fallen zufällig aus, und die KI plant jeden Ausfall selbst um — einzelne Züge disponierst du hier nicht. Planen braucht Zeit: etwa eine halbe Minute für den ersten Plan, jede Option wird als eigener Lauf geplant. Mit dem Seed unten in der Leiste lässt sich genau dieser Lauf wiederholen.',
  watchFor: [
    'Nach einem Ausfall: Plant die KI um, und beginnen sich die Optionen zu unterscheiden?',
    'Wo die Options-Balken beginnen: dort macht ein Ziel noch einen Unterschied',
    'Den KI-Aktivitätsfeed: was der Planer entschieden hat und wann er neu geplant hat',
  ],
});

/**
 * The whole interview walk-through (all nine steps, the full debrief with
 * Event-Simulation and AI-lernt) without the interview around it: no
 * Monte-Carlo opening page, no closing overview. The tour ends in a short
 * questionnaire instead — Co-Learning items, NASA-TLX and UEQ-S
 * (`Tour.surveyParts`).
 */
const CO_LEARNING_WALKTHROUGH_SURVEY_DE = withoutInterview(
  CO_LEARNING_COST_BENEFIT_DE,
  'colearning-walkthrough-survey',
  'Es geht nicht um die perfekte Disposition, sondern um ein Gefühl dafür, was die Module leisten. Danach folgt ein kurzer Fragebogen.',
);

const CO_LEARNING_WALKTHROUGH_SURVEY_EN = withoutInterview(
  CO_LEARNING_COST_BENEFIT_EN,
  'colearning-walkthrough-survey-en',
  'This is not about perfect dispatching, but about getting a feel for what the modules do. A short questionnaire follows.',
);

/**
 * The advanced Co-Learning tour (docs/plans/colearning-advanced-tour.md): the
 * walk-through without the interview, where the Event Simulation is played
 * rather than read — a checkpoint at the decision moment, options played from
 * it. The interview tour stays as it is. Later work packages give it a harder
 * scenario and a second shift.
 */
function advanced(
  b: TourBriefing,
  id: string,
  goal: string,
  whatHappens: string,
  detectHint: string,
  shift2: { wp: string; title: string; whatHappens: string; goal: string },
): TourBriefing {
  const base = withoutInterview(b, id, goal);
  const intro = base.modeIntros!['co-learning']!;
  return {
    ...base,
    sandbox: 'live',
    learningContext: 'impact',
    // A long block with a reroute available where the reroute gains nothing.
    ruleTestCases: ['advanced-test-w1-breakdown-no-gain'],
    modeIntros: { 'co-learning': { ...intro, whatHappens } },
    // Shift 2 (WP4): another incident of the same pattern; a rule confirmed in
    // shift 1 shows up in the impact analysis where it fits.
    legIntros: [undefined, { ...intro, ...shift2 }],
    guide: base.guide?.map((step) => (step.id === 'detect' ? { ...step, hint: detectHint } : step)),
  };
}

// The counter-train case (`advanced-e2-breakdown-counter-train`): a train stops
// inside the single-track section while another comes the other way. Holding and
// proceeding cost the same; the reroute — and the AI's replan — save the
// oncoming train's delay. Shared by the advanced tour and the interview variant.
const COUNTER_TRAIN_INCIDENT = 'advanced-e2-breakdown-counter-train';
const COUNTER_TRAIN_SITUATION_DE =
  'Strecke Pfäffikon SZ–Chur am Walensee, von Ziegelbrücke bis Walenstadt, mit einem einspurigen Abschnitt. Drei Züge fahren nach Fahrplan. Nach einer Weile bleibt ein Zug mitten im Einspurabschnitt stehen, und aus der Gegenrichtung fährt ein Zug auf den Abschnitt zu. Wie es weitergeht, entscheidest du.';
const COUNTER_TRAIN_DETECT_DE =
  'Die Simulation läuft. Beobachte die Strecke: Nach einer Weile bleibt ein Zug im Einspurabschnitt stehen, ein Gegenzug fährt darauf zu, und das TMS meldet die Störung links.';
const COUNTER_TRAIN_SITUATION_EN =
  'The Pfäffikon SZ–Chur line along the Walensee, from Ziegelbrücke to Walenstadt, with a single-track section. Three trains run to the timetable. After a while one train stops in the middle of the single-track section, and a train from the other direction is heading for it. What happens next is up to you.';
const COUNTER_TRAIN_DETECT_EN =
  'The simulation is running. Watch the line: after a while a train stops in the single-track section, a train comes the other way towards it, and the TMS reports the disruption on the left.';

const CO_LEARNING_ADVANCED_DE = advanced(
  CO_LEARNING_COST_BENEFIT_DE,
  'colearning-advanced',
  'Nach der Schicht spielst du deinen Entscheidungsmoment in der Sandbox selbst nochmals durch, mit anderen Entscheidungen, und vergleichst sie mit deinem Lauf.',
  COUNTER_TRAIN_SITUATION_DE,
  COUNTER_TRAIN_DETECT_DE,
  {
    wp: 'Co-Learning · Walensee · Schicht 2',
    title: 'Zweite Schicht: eine ähnliche Lage',
    whatHappens:
      'Dieselbe Strecke, eine neue Schicht. Wieder bleibt ein Zug im Einspurabschnitt lange stehen, diesmal läuft der Zug dahinter auf ihn auf. Hast du in Schicht 1 eine Regel bestätigt, die hier passt, zeigt sie die Lage-Analyse an. Die Optionen bleiben gleichwertig: Entscheiden musst du.',
    goal: 'Am Schluss vergleichst du beide Schichten: deine Entscheidungen, wie lange du dafür gebraucht hast und was sie gekostet haben.',
  },
);

const CO_LEARNING_ADVANCED_EN = advanced(
  CO_LEARNING_COST_BENEFIT_EN,
  'colearning-advanced-en',
  'After the shift you replay your decision moment in the sandbox yourself, with other decisions, and compare them with your run.',
  COUNTER_TRAIN_SITUATION_EN,
  COUNTER_TRAIN_DETECT_EN,
  {
    wp: 'Co-Learning · Walensee · Shift 2',
    title: 'Second shift: a similar situation',
    whatHappens:
      'The same line, a new shift. Again a train stops in the single-track section for a long time, this time the train behind runs up on it. If you confirmed a rule in shift 1 that fits here, the situation analysis shows it. The options stay equal: the decision is yours.',
    goal: 'At the end you compare both shifts: your decisions, how long you took for them and what they cost.',
  },
);

/**
 * The Kolb tour (docs/plans/colearning-kolb-tour.md): the advanced tour's
 * scenario, sandbox and second shift, with the guide ordered by Kolb's cycle —
 * concrete experience (detect, assess), reflective observation (alternatives),
 * abstract conceptualisation (decide, reason), active experimentation (a staged
 * disposition released with a written expectation). The debrief follows the
 * cycle too: what happened, what the AI took from it, then trying it out.
 */
interface KolbText {
  phase: { ce: string; ro: string; ac: string; ae: string };
  detect: string;
  expectTitle: string;
  expectHint: string;
  focusView: string;
  /** The situation text: the Kolb scenario adds a connecting train at Weesen. */
  whatHappens: string;
  badges: { radar: string; occupancy: string; staged: string; connections: string };
}

function kolb(b: TourBriefing, id: string, t: KolbText): TourBriefing {
  const phaseOf: Partial<Record<GuideStepId, string>> = {
    detect: t.phase.ce,
    assess: t.phase.ce,
    alternatives: t.phase.ro,
    'shift-summary': t.phase.ro,
    decide: t.phase.ac,
    execute: t.phase.ac,
    reflect: t.phase.ac,
    'ai-learns': t.phase.ac,
    expect: t.phase.ae,
    'event-simulation': t.phase.ae,
  };
  const expect: TourGuideStep = {
    id: 'expect',
    loop: 'learning',
    module: true,
    panelType: 'staged-dispositions',
    title: t.expectTitle,
    hint: t.expectHint,
  };
  const steps = (b.guide ?? []).map((s) =>
    s.id === 'detect' ? { ...s, panelType: 'deviation-radar', hint: t.detect } : s,
  );
  const at = steps.findIndex((s) => s.id === 'shift-summary');
  steps.splice(at < 0 ? steps.length : at, 0, expect);
  const order: GuideStepId[] = ['shift-summary', 'ai-learns', 'event-simulation'];
  const live = steps.filter((s) => !order.includes(s.id));
  const after = order.map((o) => steps.find((s) => s.id === o)).filter((s): s is TourGuideStep => !!s);
  const intro = b.modeIntros!['co-learning']!;
  return {
    ...b,
    id,
    guide: [...live, ...after].map((s) => ({ ...s, title: `${phaseOf[s.id] ?? ''} · ${s.title}` })),
    debriefSections: order as DebriefSectionId[],
    modeIntros: { 'co-learning': { ...intro, focusView: t.focusView, whatHappens: t.whatHappens } },
    legIntros: b.legIntros?.map((l) => (l ? { ...l, focusView: t.focusView } : l)),
    moduleBadges: {
      ...b.moduleBadges,
      'deviation-radar': t.badges.radar,
      'track-occupancy': t.badges.occupancy,
      'staged-dispositions': t.badges.staged,
      'connection-watch': t.badges.connections,
    },
  };
}

const CO_LEARNING_KOLB_DE = kolb(CO_LEARNING_ADVANCED_DE, 'colearning-kolb', {
  phase: { ce: 'Erleben', ro: 'Beobachten', ac: 'Verstehen', ae: 'Ausprobieren' },
  detect:
    'Die Simulation läuft. Links im Abweichungsradar siehst du, welcher Zug zurückfällt und ob die Verspätung wächst. Nach einer Weile bleibt ein Zug im Einspurabschnitt stehen.',
  expectTitle: 'Erwartung prüfen',
  expectHint:
    'Neu: Merke rechts unter «Vorgemerkt» eine Massnahme vor, schreibe auf, was du erwartest, und gib sie frei. Ein paar Schritte später zeigt das Panel, ob deine Erwartung eingetroffen ist.',
  focusView:
    'Links nur Überblick: Lage, Abweichungsradar und Meldungen. In der Mitte Streckenspiegel, Zeit-Weg-Liniendiagramm (ZWL) und Gleisbelegung als Tabs, darunter der Fahrplan. Rechts entscheidest du: Analyse, Optionen, vorgemerkte Dispositionen und Anschlüsse.',
  whatHappens:
    'Strecke Pfäffikon SZ–Chur am Walensee, von Ziegelbrücke bis Walenstadt, mit einem einspurigen Abschnitt. Vier Züge fahren nach Fahrplan. In Weesen hat W1 Anschluss an W2 Richtung Ziegelbrücke. Nach einer Weile bleibt ein Zug mitten im Einspurabschnitt stehen, und aus der Gegenrichtung fährt ein Zug auf den Abschnitt zu. Wie es weitergeht, entscheidest du.',
  badges: {
    radar: 'Abweichungen und ihr Trend auf einen Blick',
    occupancy: 'Demo · Welcher Zug wann an welchem Gleis steht (nur Anzeige)',
    staged: 'Demo · Vormerken, Erwartung festhalten, freigeben, überprüfen',
    connections: 'Anschlüsse und ihre Reserve',
  },
});

const CO_LEARNING_KOLB_EN = kolb(CO_LEARNING_ADVANCED_EN, 'colearning-kolb-en', {
  phase: { ce: 'Experience', ro: 'Observe', ac: 'Understand', ae: 'Try out' },
  detect:
    'The simulation is running. On the left, the deviation radar shows which train falls behind and whether its delay grows. After a while a train stops in the single-track section.',
  expectTitle: 'Check your expectation',
  expectHint:
    'New: on the right under «Staged Dispositions», stage a measure, write down what you expect, and release it. A few steps later the panel shows whether your expectation came true.',
  focusView:
    'Left is overview only: situation, deviation radar and notifications. In the centre the track map, the time-distance diagram and track occupancy as tabs, the timetable below. On the right you decide: analysis, options, staged dispositions and connections.',
  whatHappens:
    'The Pfäffikon SZ–Chur line along the Walensee, from Ziegelbrücke to Walenstadt, with a single-track section. Four trains run to the timetable. At Weesen, W1 connects to W2 towards Ziegelbrücke. After a while one train stops in the middle of the single-track section, and a train from the other direction is heading for it. What happens next is up to you.',
  badges: {
    radar: 'Deviations and their trend at a glance',
    occupancy: 'Demo · Which train stands at which track when (display only)',
    staged: 'Demo · Stage, record an expectation, release, check',
    connections: 'Connections and their margin',
  },
});

/**
 * The interview tour with the harder incident (docs/plans/
 * colearning-monte-carlo-interviews-tour.md §6c): everything as in the interview
 * tour — opening, nine steps, debrief, closing — except the incident. Here the AI
 * proposes something other than the plan, which the follower case never does.
 * The Event Simulation shows that incident's cards, with the follower case as the
 * one not experienced.
 */
function withIncident(
  b: TourBriefing,
  id: string,
  sandboxIncident: string,
  whatHappens: string,
  detectHint: string,
): TourBriefing {
  const intro = b.modeIntros!['co-learning']!;
  return {
    ...b,
    id,
    sandboxIncident,
    modeIntros: { ...b.modeIntros, 'co-learning': { ...intro, whatHappens } },
    guide: b.guide?.map((step) => (step.id === 'detect' ? { ...step, hint: detectHint } : step)),
  };
}

const CO_LEARNING_INTERVIEW_COUNTER_TRAIN_DE = withIncident(
  CO_LEARNING_COST_BENEFIT_DE,
  'co-learning-cost-benefit-counter-train',
  COUNTER_TRAIN_INCIDENT,
  COUNTER_TRAIN_SITUATION_DE,
  COUNTER_TRAIN_DETECT_DE,
);

const CO_LEARNING_INTERVIEW_COUNTER_TRAIN_EN = withIncident(
  CO_LEARNING_COST_BENEFIT_EN,
  'co-learning-cost-benefit-counter-train-en',
  COUNTER_TRAIN_INCIDENT,
  COUNTER_TRAIN_SITUATION_EN,
  COUNTER_TRAIN_DETECT_EN,
);

/**
 * Walensee · online learning (docs/plans/online-ppo-learning.md). The online
 * PPO learner practises the single-track conflict in the background, starting
 * from the ECML policy (one of three trains through on its own). The guide
 * ticks itself from the learner's status: running, first accepted version,
 * driving with it, watching it in the ZWL, stepping in.
 */
const WALENSEE_ONLINE_LEARNING_BASE = {
  zugWegRoute: { from: 'ZB', to: 'WAL' },
  mapTrainLabels: true,
};

const WALENSEE_ONLINE_LEARNING_EN: TourBriefing = {
  ...WALENSEE_ONLINE_LEARNING_BASE,
  id: 'walensee-online-learning-en',
  language: 'en',
  guide: [
    {
      id: 'learn-start',
      loop: 'learning',
      module: true,
      panelType: 'online-learning',
      title: 'Start the learner',
      hint: 'Online PPO learns in the background once it is started. If the Learning Monitor shows it as not running, press “Start learning”: it then keeps running across experiments until it is stopped. The Walensee scenario is part of its shared curriculum. Check the learner status and its saved source settings here.',
    },
    {
      id: 'learn-update',
      loop: 'learning',
      module: true,
      panelType: 'online-learning',
      title: 'Watch a version being accepted',
      hint: 'Each candidate is evaluated against the last stable version and the baseline before it can be published. The table shows what was accepted, kept for training or rolled back.',
    },
    {
      id: 'learn-drive',
      loop: 'operational',
      title: 'Drive with the learned policy',
      hint: 'At the top, under Policy, choose “Online PPO (v…)” to drive with the latest stable version. The learner keeps training while this experiment runs.',
    },
    {
      id: 'learn-watch',
      loop: 'operational',
      panelType: 'view-tabs',
      title: 'Watch it in the time-distance diagram',
      hint: 'Press Play. In the ZWL (Ziegelbrücke → Walenstadt) the three trains take the single-track section between Mühlehorn and Tiefenwinkel one after the other instead of blocking it. The pretrained AI alone gets only one of them through.',
    },
    {
      id: 'learn-intervene',
      loop: 'learning',
      module: true,
      panelType: 'agent-inspector',
      title: 'Step in',
      hint: 'Pick a train and choose another action at its next switch. If human interactions and counterfactual evaluations are enabled, an override in an Online PPO session is compared in a fork and may become an auxiliary lesson. It never becomes a PPO rollout.',
    },
  ],
  modeIntros: {
    recommendation: {
      mode: 'recommendation',
      wp: 'Online learning · Walensee',
      title: 'An AI that learns while you watch',
      tagline: 'Once started, Online PPO learns continuously across the shared scenario curriculum, which includes this scenario. You can watch its tests, manage its data sources and drive with a stable version.',
      whatHappens:
        'Pfäffikon SZ–Chur along the Walensee, Ziegelbrücke to Walenstadt, with a single-track section between Mühlehorn and Tiefenwinkel. Three trains meet there. Once started, Online PPO runs continuously in a separate process, trains on a shared curriculum that includes this scenario, and publishes a new stable version only after evaluation.',
      focusView:
        'In the middle the time-distance diagram (ZWL, Ziegelbrücke → Walenstadt), with the track diagram as the second tab. On the right the Learning Monitor (state, versions, tests) and the train detail.',
      yourRole:
        'You monitor learning and its enabled sources, choose when to drive with the stable Online PPO policy, and step in where you think it is wrong. Eligible interventions are evaluated separately; human actions never enter the PPO loss.',
      whatYouCanControl: [
        'Enable or disable learning data sources in the Learning Monitor; settings persist across experiments',
        'Reset Online PPO to scratch if you want to discard its learned weights',
        'Choose the policy that drives: the stable “Online PPO (v…)”, “Learned PPO (pretrained)”, or DLA',
        'Run the simulation, pause it, step through it',
        'Pick a train and choose its action at the next switch',
      ],
      watchFor: [
        '“Policy updated to v…”: a version beat the last stable one on the test episodes',
        'Kept training: not better, not much worse — learning goes on, the stable version stays',
        'Rolled back: worse — the learner returns to the last stable version',
        'In the ZWL: do the trains wait for each other before the single-track section, or meet head-on inside it?',
      ],
      goal: 'See how a continuously learning policy is evaluated, how the shared data sources contribute through separate paths, and how the stable version can be used in a session.',
      note: 'This is a prototype: the panels’ look and wording are not final.',
    },
  },
};

const WALENSEE_ONLINE_LEARNING_DE: TourBriefing = {
  ...WALENSEE_ONLINE_LEARNING_BASE,
  id: 'walensee-online-learning-de',
  language: 'de',
  guide: [
    {
      id: 'learn-start',
      loop: 'learning',
      module: true,
      panelType: 'online-learning',
      title: 'Lerner starten',
      hint: 'Online PPO lernt im Hintergrund, sobald es gestartet ist. Zeigt der Learning Monitor, dass es nicht läuft, drück «Lernen starten»: Es läuft dann über alle Experimente weiter, bis es gestoppt wird. Das Walensee-Szenario gehört zu seinem gemeinsamen Curriculum. Hier siehst du den Status und kannst die gespeicherten Datenquellen einstellen.',
    },
    {
      id: 'learn-update',
      loop: 'learning',
      module: true,
      panelType: 'online-learning',
      title: 'Zusehen, wie eine Version übernommen wird',
      hint: 'Jeder Kandidat wird vor der Veröffentlichung gegen die letzte stabile Version und die Baseline geprüft. Die Tabelle zeigt, was übernommen, weitertrainiert oder zurückgerollt wurde.',
    },
    {
      id: 'learn-drive',
      loop: 'operational',
      title: 'Mit der gelernten Policy fahren',
      hint: 'Oben unter Policy «Online PPO (v…)» wählen, um mit der neuesten stabilen Version zu fahren. Der Lerner trainiert weiter, während dieses Experiment läuft.',
    },
    {
      id: 'learn-watch',
      loop: 'operational',
      panelType: 'view-tabs',
      title: 'Im Zeit-Weg-Liniendiagramm zuschauen',
      hint: 'Auf Play drücken. Im ZWL (Ziegelbrücke → Walenstadt) befahren die drei Züge den Einspurabschnitt Mühlehorn–Tiefenwinkel nacheinander, statt ihn zu blockieren. Die vortrainierte KI allein bringt nur einen von ihnen durch.',
    },
    {
      id: 'learn-intervene',
      loop: 'learning',
      module: true,
      panelType: 'agent-inspector',
      title: 'Eingreifen',
      hint: 'Einen Zug wählen und an seiner nächsten Weiche eine andere Aktion geben. Wenn menschliche Eingriffe und Gegenfaktual-Simulationen aktiv sind, wird ein Eingriff in einer Online-PPO-Session separat verglichen und kann als Hilfsziel dienen. Er wird nie zu einem PPO-Rollout.',
    },
  ],
  modeIntros: {
    recommendation: {
      mode: 'recommendation',
      wp: 'Online-Lernen · Walensee',
      title: 'Eine KI, die beim Zuschauen lernt',
      tagline: 'Einmal gestartet, lernt Online PPO laufend mit dem gemeinsamen Szenario-Curriculum, zu dem auch dieses Szenario gehört. Du kannst die Tests beobachten, Datenquellen einstellen und mit einer stabilen Version fahren.',
      whatHappens:
        'Strecke Pfäffikon SZ–Chur am Walensee, Ziegelbrücke bis Walenstadt, mit einem Einspurabschnitt zwischen Mühlehorn und Tiefenwinkel. Dort treffen sich drei Züge. Einmal gestartet, läuft Online PPO kontinuierlich in einem eigenen Prozess, trainiert mit einem gemeinsamen Curriculum, zu dem dieses Szenario gehört, und veröffentlicht eine neue stabile Version erst nach einer Evaluation.',
      focusView:
        'In der Mitte das Zeit-Weg-Liniendiagramm (ZWL, Ziegelbrücke → Walenstadt), der Streckenspiegel als zweiter Tab. Rechts der Learning Monitor (Zustand, Versionen, Tests) und das Zug-Detail.',
      yourRole:
        'Du beobachtest das Lernen und die aktivierten Quellen, wählst, wann du mit der stabilen Online-PPO-Policy fährst, und greifst ein, wo du sie für falsch hältst. Geeignete Eingriffe werden separat geprüft; menschliche Aktionen fliessen nie direkt in den PPO-Loss ein.',
      whatYouCanControl: [
        'Lernquellen im Learning Monitor aktivieren oder deaktivieren; die Einstellungen gelten auch für neue Experimente',
        'Online PPO auf Scratch zurücksetzen, wenn du die gelernten Gewichte verwerfen willst',
        'Wählen, welche Policy fährt: die stabile «Online PPO (v…)», «Learned PPO (pretrained)» oder DLA',
        'Die Simulation laufen lassen, pausieren, schrittweise fahren',
        'Einen Zug wählen und seine Aktion an der nächsten Weiche bestimmen',
      ],
      watchFor: [
        '«Policy auf v… aktualisiert»: eine Version hat die letzte stabile auf den Testepisoden geschlagen',
        'Weitertrainiert: nicht besser, nicht viel schlechter — das Lernen geht weiter, die stabile Version bleibt',
        'Zurückgerollt: schlechter — der Lerner kehrt zur letzten stabilen Version zurück',
        'Im ZWL: Warten die Züge vor dem Einspurabschnitt aufeinander, oder treffen sie sich darin frontal?',
      ],
      goal: 'Sehen, wie eine laufend lernende Policy evaluiert wird, wie die gemeinsamen Datenquellen in getrennten Lernpfaden beitragen und wie du die stabile Version in einer Session nutzt.',
      note: 'Das ist ein Prototyp: Aussehen und Texte der Panels sind nicht endgültig.',
      labels: {
        stepPrefix: 'Modus', stepOf: 'von', whatHappens: 'Was passiert', focusView: 'Wohin du schaust', yourRole: 'Deine Rolle',
        control: 'Was du tun kannst', watchFor: 'Worauf du achtest', goal: 'Ziel', start: 'Szenario starten', exit: 'Tour beenden',
      },
    },
  },
};

// ── Workshop "Supportive AI & Co-Learning" (docs/plans/workshop-supportive-ai-colearning.md) ──
// Two briefings, one per interaction concept, for the four `ws-*` conditions.
// Each mode runs on both Walensee incidents (crossed over two groups), so no
// text here names the incident: both groups read the same card and hints.

const WORKSHOP_OPENING_SECTIONS: BriefingSection[] = [
  {
    heading: 'Your task',
    body:
      'You dispatch three trains on the line along the Walensee, which has a single-track section. At some point a disruption occurs. **Your goal**: keep the delay of all trains as small as possible.',
    goal: true,
  },
  {
    heading: 'How it runs',
    goal: false,
    ordered: true,
    items: [
      'Read the next page, then «Start scenario»: the simulation starts by itself',
      'A guide at the top leads through the steps',
      'When the trains have arrived or you are done, finish the scenario',
      'Answer the questionnaire (about 4 minutes). Your answers are stored without your name.',
    ],
  },
];

/** The guide's hints without the incident, by step id. */
const WORKSHOP_RECOMMENDATION_HINTS: Record<string, string> = {
  detect:
    'The simulation runs. Watch the line. When something disturbs the timetable, the event feed on the left sorts it under “Act now”, above everything that can wait.',
};

const WORKSHOP_RECOMMENDATION_EN: TourBriefing = {
  ...WALENSEE_RECOMMENDATION_TRUST_EN,
  id: 'workshop-recommendation',
  freshOperatorProfile: true,
  guide: WALENSEE_RECOMMENDATION_TRUST_EN.guide?.map((step) => ({
    ...step,
    hint: WORKSHOP_RECOMMENDATION_HINTS[step.id] ?? step.hint,
  })),
  modeIntros: {
    recommendation: {
      ...WALENSEE_RECOMMENDATION_TRUST_EN.modeIntros!.recommendation!,
      wp: 'Workshop · Supportive AI',
      title: 'A supportive AI that recommends',
      tagline: 'A disruption occurs. The AI recommends a course and shows how sure it is. You decide.',
      whatHappens:
        'The Pfäffikon SZ–Chur line along the Walensee, Ziegelbrücke to Walenstadt, with a single-track section between Mühlehorn and Tiefenwinkel. Three trains run to the timetable. After a short while a disruption occurs, and the other trains are affected by it.',
      goal: 'Keep the delay of all trains as small as possible. Notice when you accept the recommendation, look closer or override it.',
      labels: { ...WALENSEE_RECOMMENDATION_TRUST_EN.modeIntros!.recommendation!.labels!, exit: 'End experiment' },
    },
  },
  opening: {
    eyebrow: 'Workshop · Experience',
    title: 'Dispatching with a supportive AI',
    lead: 'One scenario of about eight minutes, then a short questionnaire.',
    byline: 'AI4REALNET · Flatland UI Hub',
    sections: WORKSHOP_OPENING_SECTIONS,
    proceedLabel: 'Continue',
  },
};

/** The guide's hints without the incident, by step id. */
const WORKSHOP_CO_LEARNING_HINTS: Record<string, string> = {
  detect:
    'The simulation is running. Watch the line and the messages of the TMS on the left. When something disturbs the timetable, the TMS reports it.',
};

const WORKSHOP_CO_LEARNING_STEPS = ['detect', 'assess', 'alternatives', 'decide', 'execute', 'reflect', 'shift-summary'];

const WORKSHOP_CO_LEARNING_EN: TourBriefing = {
  ...withoutInterview(
    CO_LEARNING_COST_BENEFIT_EN,
    'workshop-colearning',
    'Keep the delay of all trains as small as possible. Notice what you learn about the situation, and about working with the AI.',
  ),
  // As `colearning-experiment`: the debrief stops at the shift summary, with no
  // event simulation and no AI-learns card, so the run fits the workshop slot.
  debriefSections: ['shift-summary'],
  guide: CO_LEARNING_COST_BENEFIT_EN.guide
    ?.filter((step) => WORKSHOP_CO_LEARNING_STEPS.includes(step.id))
    .map((step) => ({ ...step, hint: WORKSHOP_CO_LEARNING_HINTS[step.id] ?? step.hint })),
  opening: {
    eyebrow: 'Workshop · Experience',
    title: 'Dispatching with a co-learning AI',
    lead: 'One scenario of about eight minutes with a short review, then a short questionnaire.',
    byline: 'AI4REALNET · Flatland UI Hub',
    sections: WORKSHOP_OPENING_SECTIONS,
    proceedLabel: 'Continue',
  },
};
// The card's own text, after `withoutInterview` set the goal.
WORKSHOP_CO_LEARNING_EN.modeIntros = {
  'co-learning': {
    ...WORKSHOP_CO_LEARNING_EN.modeIntros!['co-learning']!,
    wp: 'Workshop · Co-Learning AI',
    title: 'A co-learning AI that offers options',
    whatHappens:
      'The Pfäffikon SZ–Chur line along the Walensee, Ziegelbrücke to Walenstadt, with a single-track section between Mühlehorn and Tiefenwinkel. Three trains run to the timetable. After a short while a disruption occurs, and the other trains are affected by it.',
    watchFor: CO_LEARNING_COST_BENEFIT_EN.modeIntros!['co-learning']!.watchFor!.map((line) =>
      line.replace('nine steps', 'seven steps'),
    ),
    labels: { ...CO_LEARNING_COST_BENEFIT_EN.modeIntros!['co-learning']!.labels!, exit: 'End experiment' },
  },
};

export const TOUR_BRIEFINGS: TourBriefing[] = [
  WORKSHOP_RECOMMENDATION_EN,
  WORKSHOP_CO_LEARNING_EN,
  CO_LEARNING_COST_BENEFIT_DE,
  CO_LEARNING_COST_BENEFIT_EN,
  CO_LEARNING_INTERVIEW_COUNTER_TRAIN_DE,
  CO_LEARNING_INTERVIEW_COUNTER_TRAIN_EN,
  CO_LEARNING_EXPERIMENT_DE,
  CO_LEARNING_EXPERIMENT_2X_DE,
  PLAN_B_DE,
  PLAN_B_R2_COLEARNING_DE,
  PLAN_B_R2_RECOMMENDATION_DE,
  CO_LEARNING_WALKTHROUGH_SURVEY_DE,
  CO_LEARNING_WALKTHROUGH_SURVEY_EN,
  CO_LEARNING_ADVANCED_DE,
  CO_LEARNING_ADVANCED_EN,
  CO_LEARNING_KOLB_DE,
  CO_LEARNING_KOLB_EN,
  OLTEN_ZWL_EN,
  OLTEN_ZWL_DE,
  WALENSEE_ZWL_EN,
  WALENSEE_ZWL_DE,
  WALENSEE_RECOMMENDATION_TRUST_EN,
  WALENSEE_RECOMMENDATION_TRUST_DE,
  CORRIDOR_DIRECTOR_EN,
  CORRIDOR_DIRECTOR_DE,
  DIRECTOR_OVERSIGHT_EN,
  DIRECTOR_OVERSIGHT_DE,
  WALENSEE_ZWL_LIVE_EN,
  WALENSEE_ZWL_LIVE_DE,
  OLTEN_ZWL_LIVE_EN,
  OLTEN_ZWL_LIVE_DE,
  CORRIDOR_DIRECTOR_LIVE_EN,
  CORRIDOR_DIRECTOR_LIVE_DE,
  ...MARL_LAB_BRIEFINGS,
  WALENSEE_ONLINE_LEARNING_EN,
  WALENSEE_ONLINE_LEARNING_DE,
];

export function briefingById(id: string | undefined): TourBriefing | undefined {
  return id ? TOUR_BRIEFINGS.find((b) => b.id === id) : undefined;
}
