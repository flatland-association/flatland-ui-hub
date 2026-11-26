# Local comparison: decision log after the scenario

For the first Plan B participant 01 scenario (the tutorial), keep recording decisions during
the run but show the decision log and queued reflections only after the
scenario ends, whether naturally or by the finish controls. Pause the run
before review; require the queued reflections before continuing to the existing
shift summary and questionnaire. Other experiments, tours and replay retain
their existing behaviour. In the review, show decisions in chronological order
as prominent cards, with each reflection or saved comparison inside its card.
Keep the summary statistics collapsed below the decisions.
The review also offers two independently selectable responses: the participant
does not remember the decision, and the decision was not what they wanted.
Saving either settles that reflection without confirming or rejecting a preference
hypothesis; it keeps the original decision and records stable response IDs.
The review identifies the applied plan or option when a decision snapshot is
available and distinguishes simulation steps
from the guide. Hypothesis choices are selected in the hypothesis box and saved
with a separate reflection action.

### Decision-first, sequential review

For this tutorial review only, show the train and a prominent sentence describing
the actually applied choice. A separate, non-interactive option pill shows the
human option selected for comparison before applying the plan, AI course or human
option, when the saved snapshot records one. Do not infer an initial option from
the applied action or present the previewed option as having been executed.
Keep the saved alternatives collapsed beside the decision, outside the questions.

Ask one question at a time: decision concerns, factors, the existing configured
question order, then the hypothesis. Show progress and Back/Next controls, allow
unanswered questions to be passed, and retain answers and the current question
per decision when closed or switched. Concern responses keep their separate save
path. A positive hypothesis still needs a factor; provide a way back to that
question. Preserve question/answer IDs, the separate final save, and the original
all-at-once flow outside this tutorial review.

Keep the review free of the preview explanation, standalone forecast, per-card
reflection status/actions, reflection eyebrow, optional-answer hint and close
button. Retain the decision number and simulation step, initial option pill,
applied decision, collapsed alternatives and question progress. Reflections
advance through their existing save flow; live logs retain their close/reopen
controls.

### Standalone preview

Open [the decision review preview](http://127.0.0.1:4201/decision-review-preview)
on the local comparison frontend. If it is not running, start it from
`frontend` with `npm start -- --port 4201`. The development-only page opens
the same review screen as the tutorial with two sample decisions: keeping the
plan after previewing Proceed, and applying the AI proposal after previewing
Hold. It uses no simulation, real participant data or saved responses.
**Reset preview** starts those examples over. Continue checks for open
reflections and then marks the preview complete, without advancing an experiment.

### Remember, reflect, confirm, optionally make a rule

In the shared tutorial review, first ask whether the decision is remembered.
Yes opens questions 2–5 in sequence; No offers saving "not remembered" without
asking for reasons or deriving a preference. Keep the "not intended" response
available at this first step. Preserve the draft, including memory and rule choices.
After the questions, show the preference hypothesis as a result, with the selected
factors/answers for context. The answer details offer an edit button that returns
to the factors question without clearing the draft. Bold the initial option from
the decision card in the hypothesis; if none was selected, use the final choice
instead. Confirming correctness is separate from making a rule: confirming alone
uses the existing one-off (`once`) record, while an explicit rule opt-in uses
`yes`. A rejected hypothesis cannot become a rule.
The preview uses synthetic situation context to demonstrate a detailed hypothesis;
it does not run an inference model or send rules to the backend.

## New files

| File | Purpose |
| --- | --- |
| This plan | Scope and behaviour of the local comparison. |
| `frontend/src/app/features/decision-log/decision-review.component.*` | Review screen shared by the tutorial and preview. |
| `frontend/src/app/features/decision-log/decision-review-preview.component.ts` | Local-only bootstrap, synthetic decisions and reset. |
| `frontend/src/app/core/session-preferences.ts` | Opt-out for browser persistence of session preferences in the preview. |

## Modified files

| File | Change |
| --- | --- |
| `frontend/src/app/app.component.ts` and `.html` / `.scss` | Mount the shared review before experiment advancement. |
| `frontend/src/main.ts` and `frontend/src/app/app.config.ts` | Enter the preview only in development and reuse the app's localization and theme setup. |
| `frontend/src/app/core/learning-store.service.ts` and `session.store.ts` | Keep preview learning and visual preferences in memory. |
| `frontend/src/app/core/demo/experiment-run.service.ts` | Identify the experiment using the deferred review. |
| `frontend/src/app/features/tour-guide/tour-guide.component.ts` and `.html` | Allow the guided finish to enter the review and update its reflection hint. |
| `frontend/src/app/features/decision-log/decision-log-panel.component.ts`, `.html`, `.scss` and `.spec.ts` | Present decision cards and their associated reflection in the post-scenario review only. |
| `frontend/src/app/features/reflection-prompt/reflection-prompt.component.ts`, `.html`, `.scss` and `.spec.ts` | Offer and save the two review-only responses, and guide the tutorial review one question at a time, including drafts. |
| `frontend/src/app/core/decision-log.ts`, `session.store.ts`, `operator-model-bridge.service.ts` and related tests | Record the responses without treating the disputed decision as preference evidence. |
| `frontend/public/i18n/{en,de,fr}.json` | Label the review and its continue action. |
| `frontend/src/app/app.component.spec.ts` and `frontend/src/app/features/tour-guide/tour-guide.component.spec.ts` | Cover manual and natural completion and the reflection gate. |
