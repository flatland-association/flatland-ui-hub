import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTranslocoTesting } from '../testing/transloco-testing';
import { SessionInfo } from './models';
import { SessionStore } from './session.store';
import { WebSocketService } from './websocket.service';
import { proposalSnapshot } from '../testing/proposal-snapshot';
import { DECISION_LOG_CAP } from './decision-log';

/** A run error: the server's play loop raised and sent a WebSocket `error`
 *  (docs/plans/toolbar-under-guide.md D7, D12). */
describe('SessionStore — run errors', () => {
  let store: SessionStore;
  let ws: WebSocketService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(SessionStore);
    ws = TestBed.inject(WebSocketService);
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.playing.set(true);
  });

  it('stops the run and remembers the error, apart from other failures', () => {
    store.error.set('Forecast failed');
    TestBed.tick();
    expect(store.runError()).toBeNull();

    ws.lastMessage.set({ type: 'error', message: 'policy raised' } as never);
    TestBed.tick();
    expect(store.playing()).toBeFalse();
    expect(store.runError()?.message).toBe('policy raised');
    expect(store.runError()?.simStep).toBe(0);
  });

  it('forgets it when the session ends', () => {
    ws.lastMessage.set({ type: 'error', message: 'x' } as never);
    TestBed.tick();
    store.endSession();
    expect(store.runError()).toBeNull();
  });
});

/** Open reflections without the pause (docs/plans/reflection-inline.md §4.1):
 *  decisions overlap, so none may be lost or replace the one being typed. */
describe('SessionStore — open reflections', () => {
  let store: SessionStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(SessionStore);
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.interactionMode.set('co-learning');
    store.queueReflections.set(true);
  });

  const decide = (handle: number) => store.recordProposalChoice(handle, 'proceed');
  const seqs = () => store.openReflections().map((r) => r.handle);

  // docs/plans/plan-b-control-group.md §4.5: "Plan behalten" and the human's
  // own "Weiterfahren" both log as `proceed`.
  it('records which Handlungsoptionen course was taken', () => {
    store.recordProposalChoice(0, 'proceed');
    store.recordProposalChoice(1, 'accept');
    expect(store.decisionLog().map((e) => [e.action, e.proposal])).toEqual([['proceed', 'plan'], ['accept', 'ai']]);
  });

  // docs/plans/plan-b-control-group.md D-21
  it('keeps the disturbance messages open at a decision with it', () => {
    store.notifications.set([
      { id: 'n1', kind: 'error', title: 'Malfunction', message: 'Train 3 …', timestamp: 4, relatedElement: { kind: 'train', id: '3' }, code: 'train.malfunction', params: { train: 3, steps: 9 } },
      { id: 'n2', kind: 'info', title: 'Decision pending', message: '…', timestamp: 4, relatedElement: { kind: 'train', id: '0' }, code: 'train.decisionPending' },
    ]);
    decide(0);
    expect(store.decisionLog()[0].events?.map((e) => e.code)).toEqual(['train.malfunction']);
    store.notifications.set([]);
    decide(1);
    expect(store.decisionLog()[1].events).toBeUndefined();
  });

  it('shows the first decision and lets a second one wait', () => {
    decide(0);
    decide(1);
    expect(seqs()).toEqual([0, 1]);
    expect(store.pendingRationale()?.handle).toBe(0);
  });

  it('shows the waiting one once the shown one is answered, and stamps the answer', () => {
    decide(0);
    decide(1);
    const first = store.pendingRationale()!.decisionSeq;
    store.submitRationale({ rationale: 'x', response: 'yes' });
    expect(seqs()).toEqual([1]);
    expect(store.pendingRationale()?.handle).toBe(1);
    const entry = store.decisionLog().find((e) => e.seq === first)!;
    expect(entry.reflectedAt).toEqual(jasmine.any(Number));
    expect(entry.reflectedAtStep).toBe(0);
  });

  it('counts a bare «Nein» as answered (Q2)', () => {
    decide(0);
    store.submitRationale({ rationale: '', response: 'no' });
    expect(store.openReflections()).toEqual([]);
  });

  it('keeps a closed reflection open and offers it back by decision', () => {
    decide(0);
    const seq = store.pendingRationale()!.decisionSeq;
    store.dismissRationale();
    expect(store.pendingRationale()).toBeNull();
    expect(store.canReopenRationale()).toBeTrue();
    expect(store.openReflectionSeqs().has(seq)).toBeTrue();
    store.reopenRationale(seq);
    expect(store.pendingRationale()?.decisionSeq).toBe(seq);
  });

  it('shows a waiting decision when the shown one is closed, but not the closed one again', () => {
    decide(0);
    decide(1);
    store.dismissRationale();
    expect(store.pendingRationale()?.handle).toBe(1);
    store.dismissRationale();
    expect(store.pendingRationale()).toBeNull();
    store.reopenRationale();
    expect(store.pendingRationale()?.handle).toBe(1);
  });

  it('refuses to finish while reflections are open, and forgets the refusal once they are answered', () => {
    expect(store.refuseFinishForOpenReflections()).toBeFalse();
    decide(0);
    expect(store.refuseFinishForOpenReflections()).toBeTrue();
    expect(store.reflectionsMissing()).toBe(1);
    store.submitRationale({ rationale: 'x', response: 'once' });
    TestBed.tick();
    expect(store.reflectionsMissing()).toBe(0);
  });

  it('counts the missing reflections down as they are answered, not the ones decided later', () => {
    decide(0);
    decide(1);
    decide(2);
    store.refuseFinishForOpenReflections();
    expect(store.reflectionsMissing()).toBe(3);
    store.submitRationale({ rationale: 'x', response: 'once' });
    store.submitRationale({ rationale: 'x', response: 'once' });
    expect(store.reflectionsMissing()).toBe(1);
    decide(3);
    expect(store.reflectionsMissing()).toBe(1);
    store.submitRationale({ rationale: 'x', response: 'once' });
    expect(store.reflectionsMissing()).toBe(0);
  });

  it('starts a new leg without open reflections', () => {
    decide(0);
    store.refuseFinishForOpenReflections();
    store.clearDecisionLog();
    expect(store.openReflections()).toEqual([]);
    expect(store.pendingRationale()).toBeNull();
    expect(store.reflectionsMissing()).toBe(0);
  });

  // docs/plans/reflection-inline.md D16: no panel in the layout can show it.
  it('asks nothing where no place can show it, but still logs the decision', () => {
    store.reflectionPlaceInLayout.set(false);
    decide(0);
    expect(store.openReflections()).toEqual([]);
    expect(store.pendingRationale()).toBeNull();
    expect(store.decisionLog().length).toBe(1);
  });

  it('asks nothing in Director', () => {
    store.interactionMode.set('director');
    decide(0);
    expect(store.openReflections()).toEqual([]);
  });
});

/** Outside a tour that asks for reasons the prompt asks about the latest
 *  decision only, as before the reflection moved into the decision panel
 *  (docs/plans/reflection-inline.md §4.1). */
describe('SessionStore — reflections without a queue', () => {
  let store: SessionStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(SessionStore);
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.interactionMode.set('co-learning');
  });

  const decide = (handle: number) => store.recordProposalChoice(handle, 'proceed');

  it('asks about the latest decision: a new one replaces the shown one', () => {
    decide(0);
    decide(1);
    expect(store.pendingRationale()?.handle).toBe(1);
    expect(store.openReflections().map((r) => r.handle)).toEqual([1]);
  });

  it('drops a closed prompt, so nothing stays open', () => {
    decide(0);
    store.dismissRationale();
    expect(store.pendingRationale()).toBeNull();
    expect(store.openReflections()).toEqual([]);
    expect(store.canReopenRationale()).toBeFalse();
  });

  it('derives the shown reflection from the list: an emptied log shows none', () => {
    decide(0);
    store.clearDecisionLog();
    expect(store.pendingRationale()).toBeNull();
  });
});

/** What «Handlungsoptionen» showed, kept per decision for its reflection
 *  (docs/plans/reflection-inline.md §4.8, D26). */
describe('SessionStore — decided options', () => {
  let store: SessionStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(SessionStore);
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.interactionMode.set('co-learning');
  });

  it('files them under the newest decision taken in the panel for that train, without the map data', () => {
    store.recordProposalChoice(0, 'proceed');
    store.recordProposalChoice(0, 'accept');
    store.keepProposalSnapshot(proposalSnapshot('ai'));
    const seq = store.decisionLog().at(-1)!.seq;
    const kept = store.proposalSnapshots().get(seq)!;
    expect(store.proposalSnapshots().size).toBe(1);
    expect(kept.applied).toBe('ai');
    expect(kept.result.variants.every((v) => v.trajectories === undefined)).toBeTrue();
    expect(kept.result.ai_alternatives).toEqual([]);
  });

  it('keeps nothing without such a decision, and forgets them with the log', () => {
    store.keepProposalSnapshot(proposalSnapshot());
    expect(store.proposalSnapshots().size).toBe(0);
    store.recordProposalChoice(0, 'proceed');
    store.keepProposalSnapshot(proposalSnapshot());
    store.clearDecisionLog();
    expect(store.proposalSnapshots().size).toBe(0);
  });
});

describe('SessionStore — unsent reflections', () => {
  let store: SessionStore;
  const draft = { factors: ['delay'], gut: 'fit', missing: [], tradeoff: 'x' };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(SessionStore);
    store.session.set({ id: 'sess-1' } as SessionInfo);
    store.interactionMode.set('co-learning');
    store.queueReflections.set(true);
  });

  it('keeps a draft per decision until its reflection is sent, or the log is cleared', () => {
    store.recordProposalChoice(0, 'proceed');
    store.recordProposalChoice(1, 'proceed');
    const [first, second] = store.openReflections().map((r) => r.decisionSeq);
    store.keepReflectionDraft(first, draft);
    store.keepReflectionDraft(second, draft);
    store.dismissRationale();
    expect(store.reflectionDraft(first)).withContext('closed, not sent').toEqual(draft);
    store.reopenRationale(first);
    store.submitRationale({ rationale: '', response: 'no' });
    expect(store.reflectionDraft(first)).toBeNull();
    expect(store.reflectionDraft(second)).toEqual(draft);
    store.clearDecisionLog();
    expect(store.reflectionDraft(second)).toBeNull();
  });

  it('forgets the draft of a reflection that is dropped, outside reason tours', () => {
    store.queueReflections.set(false);
    store.recordProposalChoice(0, 'proceed');
    const first = store.pendingRationale()!.decisionSeq;
    store.keepReflectionDraft(first, draft);
    store.recordProposalChoice(1, 'proceed');
    expect(store.reflectionDraft(first)).withContext('replaced by the next decision').toBeNull();
    const second = store.pendingRationale()!.decisionSeq;
    store.keepReflectionDraft(second, draft);
    store.dismissRationale();
    expect(store.reflectionDraft(second)).withContext('closed with ×').toBeNull();
  });

  it('forgets drafts and decided options of entries cut from the log', () => {
    store.recordProposalChoice(0, 'proceed');
    const first = store.decisionLog()[0].seq;
    store.keepReflectionDraft(first, draft);
    store.keepProposalSnapshot(proposalSnapshot());
    for (let i = 0; i < DECISION_LOG_CAP; i++) store.recordProposalChoice(1, 'proceed');
    expect(store.decisionLog()[0].seq).toBeGreaterThan(first);
    expect(store.reflectionDraft(first)).toBeNull();
    expect(store.proposalSnapshots().has(first)).toBeFalse();
  });

  it('sets the shown reflection aside without showing the next one, keeping its draft', () => {
    store.recordProposalChoice(0, 'proceed');
    store.recordProposalChoice(1, 'proceed');
    const [first] = store.openReflections().map((r) => r.decisionSeq);
    store.keepReflectionDraft(first, draft);
    store.setAsideRationale();
    expect(store.pendingRationale()).toBeNull();
    expect(store.openReflections().length).toBe(2);
    expect(store.reflectionDraft(first)).toEqual(draft);
    store.reopenRationale(first);
    expect(store.pendingRationale()?.decisionSeq).toBe(first);
  });
});

/** plan-b-log-findings.md §4.4: a decision window left open in one leg must not time the next leg's
 *  decision for the same train number. */
describe('SessionStore — decision time across legs', () => {
  let store: SessionStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...provideTranslocoTesting(), provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(SessionStore);
    store.session.set({ id: 'sess-1' } as SessionInfo);
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date(1_000_000));
  });

  afterEach(() => jasmine.clock().uninstall());

  it('times a decision from its own window', () => {
    store.openDecisionWindow(1);
    jasmine.clock().tick(5_000);
    store.clearOverride(1);
    expect(store.decisionLog().at(-1)?.decisionTimeMs).toBe(5_000);
  });

  it('starts the next leg without the previous leg\'s open windows', () => {
    store.openDecisionWindow(1);
    jasmine.clock().tick(600_000);
    store.clearDecisionLog(); // a new leg
    store.clearOverride(1);
    expect(store.decisionLog().at(-1)?.decisionTimeMs).toBeNull();
  });
});
