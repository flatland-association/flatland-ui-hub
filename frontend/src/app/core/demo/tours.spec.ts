import {
  PLAY_SPEED_DEFAULT_LEVEL,
  playSpeedForLevel,
} from '../play-speed';
import { TOURS, TOUR_GROUPS, TOUR_ALIASES, TRAINED_POLICY, tourBriefingId, tourById, tourLegPolicy } from './tours';
import { briefingById } from './tour-briefings';
import { DEFAULT_SANDBOX_INCIDENT } from './sandbox-outcomes';
import { LAYOUT_PRESETS } from '../layout/layout-presets';
import { SANDBOX_OUTCOMES_BY_INCIDENT } from './sandbox-outcomes.generated';

describe('tours', () => {
  it('lists every Introduction tour in a group, and no other tour', () => {
    for (const tour of TOURS) {
      if ((tour.door ?? 'tour') === 'tour') {
        expect(TOUR_GROUPS).withContext(`${tour.id} has no group`).toContain(tour.group as never);
      } else {
        expect(tour.group).withContext(`${tour.id} is not in the list`).toBeUndefined();
      }
    }
    for (const group of TOUR_GROUPS) {
      expect(TOURS.some((t) => t.group === group)).withContext(`${group} is empty`).toBeTrue();
    }
  });

  it('has one picker entry per tour, not one per language', () => {
    const ids = TOURS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.some((id) => /-(en|de|fr)$/.test(id))).toBeFalse();
  });

  it('picks the briefing by language, English when the language has none', () => {
    const olten = tourById('olten-zug-weg')!;
    expect(tourBriefingId(olten, 'de')).toBe('olten-zug-weg-de');
    expect(tourBriefingId(olten, 'en')).toBe('olten-zug-weg-en');
    expect(tourBriefingId(olten, 'fr')).toBe('olten-zug-weg-en');
  });

  it('every briefing a tour names exists', () => {
    for (const tour of TOURS) {
      for (const lang of ['en', 'de', 'fr'] as const) {
        const id = tourBriefingId(tour, lang);
        if (id) expect(briefingById(id)).withContext(`${tour.id}/${lang}`).toBeDefined();
      }
    }
  });

  it('a live variant has its own briefing in every language, and a scripted run keeps the story', () => {
    const live = TOURS.filter((t) => t.live);
    expect(live.map((t) => t.id)).toEqual(jasmine.arrayContaining(['walensee-zug-weg', 'olten-zug-weg', 'corridor-director']));
    for (const tour of live) {
      for (const lang of ['en', 'de', 'fr'] as const) {
        const id = tourBriefingId(tour, lang, 'live')!;
        expect(briefingById(id)).withContext(`${tour.id}/${lang}`).toBeDefined();
        expect(id).not.toBe(tourBriefingId(tour, lang, 'scripted')!);
      }
    }
    // A tour without a live variant falls back to its scripted briefing.
    const interview = tourById('colearning-interview')!;
    expect(tourBriefingId(interview, 'de', 'live')).toBe(tourBriefingId(interview, 'de'));
  });

  it('the MARL lab tours pin the learned policy and drive the last run with the trained model', () => {
    for (const id of ['marl-lab-colearning', 'marl-lab-director']) {
      const tour = tourById(id)!;
      expect(tour.modes.length).toBe(3);
      expect(new Set(tour.modes).size).withContext(id).toBe(1);
      expect(tour.legPolicies?.[2]).toBe(TRAINED_POLICY);
      // Run 3 adds a breakdown; runs 1 and 2 stay undisturbed.
      expect(tour.legDisturbanceIds).toEqual([[], [], ['w1-door-fault']]);
      expect(tourLegPolicy(tour, 0, null)).toBe('learned_ppo');
      expect(tourLegPolicy(tour, 2, null)).withContext('no model yet').toBe('learned_ppo');
      expect(tourLegPolicy(tour, 2, 'lab:tour-x-1')).toBe('lab:tour-x-1');
      for (const lang of ['en', 'de'] as const) {
        const b = briefingById(tourBriefingId(tour, lang))!;
        expect(b.language).toBe(lang);
        expect(b.legIntros?.length).toBe(3);
        expect(b.legDebriefSections?.[1]).toEqual(['lab-train']);
        expect(b.guide?.map((s) => s.id)).toEqual(['watch-ai', 'ai-pick', 'intervene', 'compare', 'train', 'replay']);
      }
    }
    // Every other tour leaves the policy to the mode.
    expect(tourLegPolicy(tourById('director-only')!, 0, 'lab:tour-x-1')).toBeUndefined();
  });

  it('old per-language links still find their tour', () => {
    for (const [old, { id }] of Object.entries(TOUR_ALIASES)) {
      expect(tourById(old)?.id).withContext(old).toBe(id);
    }
  });

  it('the walk-through with survey is the interview walk without its pages, ending in a short questionnaire', () => {
    const tour = tourById('colearning-walkthrough-survey')!;
    const interview = tourById('colearning-interview')!;
    expect(tour.surveyAfterEachMode).toBeTrue();
    expect(tour.surveyParts).toEqual(['mode', 'nasa-tlx', 'ueq-s']);
    expect(tour.infrastructureId).toBe(interview.infrastructureId);
    expect(tour.disturbanceIds).toEqual(interview.disturbanceIds);
    for (const lang of ['de', 'en'] as const) {
      const b = briefingById(tourBriefingId(tour, lang))!;
      const original = briefingById(tourBriefingId(interview, lang))!;
      expect(b.opening).withContext(lang).toBeUndefined();
      expect(b.closing).withContext(lang).toBeUndefined();
      expect(b.guide).withContext(lang).toEqual(original.guide);
      expect(b.debriefSections).withContext(lang).toBeUndefined();
      expect(b.language).toBe(original.language);
    }
  });
});

/**
 * Data assertions, not behaviour: these are the facts a Director tour has to hold
 * for its own point — that the operator chooses the objective — to be reachable.
 */
describe('interview tour learning card', () => {
  it('takes its condition from the impact analysis, in every interview variant', () => {
    for (const id of ['colearning-interview', 'colearning-interview-counter-train', 'colearning-walkthrough-survey']) {
      const tour = tourById(id)!;
      for (const lang of ['de', 'en'] as const) {
        expect(briefingById(tourBriefingId(tour, lang))!.learningContext).withContext(`${id} ${lang}`).toBe('impact');
      }
    }
  });
});

describe('interview tour with the counter-train', () => {
  const original = tourById('colearning-interview')!;
  const variant = tourById('colearning-interview-counter-train')!;

  it('plays the counter-train incident in the interview tour\'s layout', () => {
    expect(variant.disturbanceIds).toEqual(['advanced-e2-breakdown-counter-train']);
    expect(variant.layout).toBe(original.layout);
    expect(variant.infrastructureId).toBe(original.infrastructureId);
  });

  it('keeps the interview pages and steps, and changes only the incident', () => {
    for (const lang of ['de', 'en'] as const) {
      const a = briefingById(tourBriefingId(original, lang))!;
      const b = briefingById(tourBriefingId(variant, lang))!;
      expect(b.guide!.map((s) => s.id)).toEqual(a.guide!.map((s) => s.id));
      expect(b.debrief).toBe(a.debrief);
      expect(b.modeIntros!['co-learning']!.whatHappens).not.toBe(a.modeIntros!['co-learning']!.whatHappens);
      expect(b.sandboxIncident).toBe('advanced-e2-breakdown-counter-train');
      expect(a.sandboxIncident).toBeUndefined();
    }
  });

  it('has precomputed cards for both incidents, each with a case not experienced', () => {
    const sets = [SANDBOX_OUTCOMES_BY_INCIDENT[DEFAULT_SANDBOX_INCIDENT], SANDBOX_OUTCOMES_BY_INCIDENT['advanced-e2-breakdown-counter-train']];
    for (const set of sets) {
      expect(set).toBeDefined();
      expect(set.cases.map((c) => c.kind)).toEqual(['experienced', 'novel']);
    }
    // The counter-train case is where a reroute exists and beats holding.
    const counter = sets[1].cases[0];
    const reroute = counter.variants.find((v) => v.id === 'reroute')!;
    const hold = counter.variants.find((v) => v.id === 'hold-release')!;
    expect(reroute.totalDelayVsPlan).toBeLessThan(hold.totalDelayVsPlan);
  });
});

describe('Director oversight tour', () => {
  it('runs in a layout that holds the Autonomy Map and the Optimization Monitor', () => {
    const tour = tourById('director-oversight')!;
    expect(tour.modes).toEqual(['director']);
    const preset = LAYOUT_PRESETS.find((p) => p.id === tour.layout)!;
    expect(preset).withContext(tour.layout).toBeDefined();
    const types = preset.layout.columns.flatMap((c) => c.panels.map((p) => p.type));
    expect(types).toEqual(jasmine.arrayContaining(['autonomy-map', 'optimization-monitor', 'strategy-options']));
    for (const lang of ['en', 'de'] as const) {
      expect(briefingById(tourBriefingId(tour, lang))!.language).toBe(lang);
    }
  });
});

describe('Director tours', () => {
  // Director-only. `three-modes-original` also visits Director, but it runs all
  // three modes on the generated network in one go: pinning a tempo there would
  // slow its Recommendation and Co-Learning legs too, and its network is not the
  // corridor the Director map surfaces are built for. Left alone deliberately.
  const director = TOURS.filter(
    // A tour that pins a trained driver (the PF-CH RL tour) is watched, not
    // planned in: it makes no Director decisions and keeps its own tempo.
    (tour) => tour.modes.length === 1 && tour.modes[0] === 'director' && !tour.dispatcherDemo && !tour.policy,
  );

  it('exist', () => {
    expect(director.length).toBeGreaterThan(0);
  });

  it('run at a tempo that leaves time to decide', () => {
    // One set of A/B/C plans costs 25–45 s. At the interactive default of
    // 3 steps/s the corridor's 180–212 steps take 60–70 s, so Director-only
    // tours start at Normal (0.5 steps/s) to leave a useful decision window.
    for (const tour of director) {
      const tempo = playSpeedForLevel(tour.playSpeedLevel ?? PLAY_SPEED_DEFAULT_LEVEL);
      expect(tempo).withContext(`${tour.id} runs too fast to decide in`).toBeLessThanOrEqual(0.5);
    }
  });

  it('run on a corridor, which is what the Director map surfaces assume', () => {
    // The option bars are indexed by column, which is a position along the route
    // only on a line; on the generated 36 x 24 network all three options occupied
    // the same columns at every sampled step.
    for (const tour of director) {
      expect(tour.infrastructureId)
        .withContext(`${tour.id} is not on a PF-CH corridor scenario`)
        .toMatch(/^pf-ch-/);
    }
  });

  it('uses the interactive default except for Director-only decision tours', () => {
    expect(PLAY_SPEED_DEFAULT_LEVEL).toBe(4);
    expect(playSpeedForLevel(PLAY_SPEED_DEFAULT_LEVEL)).toBe(3);
    expect(tourById('three-modes-original')?.playSpeedLevel).toBeUndefined();

    for (const tour of TOURS) {
      expect(tour.playSpeedLevel)
        .withContext(`${tour.id} should use the interactive default unless it is Director-only`)
        .toBe(director.includes(tour) ? 2 : undefined);
    }
  });

  it('opens the single-conflict tour past the step where the objectives still agree', () => {
    // Measured on `pf-ch-wn-wal-long-approach` with `e1-late-into-the-section`,
    // driven under goal_directed from step 1: the three options differ pairwise
    // from step 8 on, and from step 20 on none of them is empty. Opening earlier
    // shows three tiles that all say the objective changes nothing — which is
    // true there, and is what made the screen look broken.
    const tour = tourById('director-only')!;
    expect(tour.infrastructureId).toBe('pf-ch-wn-wal-long-approach');
    expect(tour.disturbanceIds).toEqual(['e1-late-into-the-section']);
    expect(tour.openAtStep).toBeGreaterThanOrEqual(20);
  });

  it('pins an opening step only where the scenario was measured for one', () => {
    // Not a style rule: the step is a property of one scenario's traffic, so
    // carrying a number to another tour would be an unmeasured claim.
    for (const tour of TOURS.filter((t) => t.id !== 'director-only')) {
      expect(tour.openAtStep)
        .withContext(`${tour.id} pins an opening step without a measurement`)
        .toBeUndefined();
    }
  });
});


describe('trained PF-CH RL tour', () => {
  it('pins the bundled driver and the trained service horizon without a synthetic dispatcher', () => {
    const tour = tourById('pf-ch-rl-corridor')!;
    expect(tour.policy).toBe('pf_ch_rl');
    expect(tour.infrastructureId).toBe('pf-ch-corridor-stops');
    expect(tour.maxEpisodeSteps).toBe(320);
    expect(tour.disturbanceIds).toEqual(['corridor-shift-incidents']);
    expect(tour.dispatcherDemo).toBeUndefined();
    expect(tourLegPolicy(tour, 0, null)).toBe('pf_ch_rl');
  });
});
