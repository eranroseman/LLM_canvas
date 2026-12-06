# Critique Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Address all 18 critique findings while preserving selection, evidence scope, and the current interface.

**Architecture:** Extend the existing reactive conversation with cancellable requests, versioned browser-local recovery, and per-selection drafts. Keep the document parser and semantic table/exchange renderer; wrap tables in readable scroll regions and refine the existing Bootstrap components.

**Tech Stack:** Vue 3, Bootstrap 5, localStorage, AbortController, Playwright; no added dependencies.

**Spec:** `docs/superpowers/specs/2026-12-06-critique-fixes-design.md`.

## Global Constraints

- Preserve Vue 3, Bootstrap 5, the current visual identity, semantic Markdown, the glossary, and ADR-0001/0002.
- Add no dependencies or backend behavior.
- Save one current conversation in this browser using localStorage key `llm-canvas:conversation:v1`.
- Store versioned JSON containing original Markdown and plain values; reparse through the existing sanitizer.
- Main and follow-up pending requests expose Stop; impose a 60-second deadline.
- On coarse pointers, controls have hit areas of at least 44×44 CSS pixels.
- Forms fit at 320px and 390px with no popup-internal horizontal scrolling.
- After a reply, the main composer label is “Continue the conversation”; keep the original empty-state label.
- Set desktop prose measure to 65ch and inspect actual rendered lines.
- Preserve unrelated user changes; stage only task files. Recheck the current branch before execution and use a feature branch; do not assume the branch used during planning is still checked out.

## Review Focus

1. Reload with nested or dismissed exchanges, corrupt JSON, or blocked/full storage: restore recoverable work without losing Undo; remain usable when recovery fails. Task 2 owns these tests.
2. Cancellation, timeout, reset, and immediate resubmission races: old completion/finally callbacks cannot add answers or unlock newer requests. Tasks 1–2 own these tests.
3. Nested-answer scope and later dismissals: labels and retry payloads use the original group and current eligible evidence. Tasks 2–3 own these tests.
4. Closing/changing a selection or editing during an earlier request: separate drafts survive; success only clears the unchanged submitted custom draft. Tasks 2–3 own these tests.
5. Long/merged tables and late delivery while reading elsewhere: controls remain reachable, source offsets remain valid, and scroll/focus stay stable after arrival. Task 4 owns these tests, with the existing exchange/selection suites.

## Current Evidence

The 33 existing Playwright tests passed before changes using `PLAYWRIGHT_BROWSERS_PATH=/tmp/llm-canvas-playwright npm test -- --workers=2 --reporter=line`. Log: `/tmp/llm-canvas-critique-baseline.log`. No application code has changed. Chromium/local servers require approved execution outside the restricted sandbox in this environment.

## File Responsibilities and Shared Interfaces

- `client/src/chat/requests.js`: existing evidence/request construction and HTTP delivery. Add `postChat(payload, signal?)` cancellation/deadline support and `selectionScope(state, anchor)` shared by payload construction and scope UI.
- `client/src/chat/session.js` (new): `loadSession() → {snapshot: SessionSnapshot|null, notice: string}` and `saveSession(snapshot: SessionSnapshot|null) → {ok: boolean, notice: string}` wrap versioned JSON/localStorage access and shape validation. `SessionSnapshot` is the plain version-1 shape in Task 2. Passing `null` removes the saved conversation. Failed load returns `snapshot:null` with an explanatory notice; failed write returns `ok:false`. Successful writes report “Saved in this browser.” Keep document parsing and reactive state reconstruction in `conversation.js`.
- `client/src/chat/conversation.js`: own recovery, request tokens/controllers, announcements, and drafts. Add `draft: string`, `followUpDrafts: Record<string, {question: string, includeGroup: boolean}>`, `storageNotice: string`, `draftFor(anchor)`, `cancel(turnId?)`, and `reset()`. Keep existing `retry(turnId)`. Add transient `revealTurnId: string|null`, set only on accepted explicit follow-up submission and excluded from persistence.
- `draftFor(anchor)` keys by existing item identity or block/start/end occurrence; source IDs are already part of these identifiers. It returns a reactive draft object. `sendFollowUp(...)` resolves to `true` only for a ready answer; failed/stopped requests return `false`.
- `selectionScope(state, anchor)` returns `null` without a concrete original table/list group, otherwise `{groupId, kind, active, count, fromExchange}`. `kind` is `row` or `item`; `active` is the existing eligible evidence array; `count` includes the selected eligible item. Reuse this group resolution in `buildSelectionRequest`, preserving its automatic-question regex and existing no-group fallback.
- `Chat.vue`: bind the main input to `conversation.draft`; own main feedback and session controls. `SelectionActions.vue`: use `draftFor` and `selectionScope`. `ReplyContent.js`: own table wrapper, source-associated pending cue, and excluded stub. `ExchangePanel.vue`: own pending reveal, Stop, and Retry presentation. `DrawSelection.vue`: clarify available selection methods.

Task order is 1 → 2 → 3 → 4, then verification. Tasks share files/interfaces; do not implement them concurrently against one checkout.

---

### Task 1: Bound and Cancel Requests; Explain Failures — F15, F16

**Files:** Modify `client/src/chat/requests.js`, `client/tests/fixture.js`, and the error assertion in `client/tests/replies.spec.js`; create `client/tests/requests.spec.js`.

**Interfaces:** Consumes existing payloads/fixture routing. Produces `postChat(payload, signal?) → Promise<string>` with unchanged successful output, a 60,000ms deadline, and user-readable errors. The optional signal is an AbortSignal. Cancellation before/after fetch and while reading the body must reject; always clear timers/listeners. Preserve `chat.respond(index, message, status=200)` and add `chat.respondRaw(index, body, status=200)` plus `chat.fail(index)` for malformed-body/transport coverage; retain CORS handling. Clean abandoned routes during teardown without swallowing unrelated fixture errors.

- [x] **Step 1: Add failing request regressions.** Use browser-side module import and the existing routed API, not a mock of `postChat`. Test names and assertions:

  | Test | Required assertions |
  |---|---|
  | `request errors preserve recovery instructions` | A routed 503 rejects with `expect(message).toContain('unavailable')`; a network abort contains `connect`; empty/invalid response has an understandable retry instruction. The error does not require interpreting HTTP codes. |
  | `stopping a request prevents a late successful result` | Abort the supplied controller while a routed request is held; `expect(result.ok).toBe(false)` and `expect(result.message).toContain('stopped')`; later fulfillment cannot resolve successfully. |
  | `a stalled request ends after sixty seconds` | Install Playwright's clock, hold a request, advance 60,001ms, then `expect(result.message).toContain('too long')`; an already-aborted signal sends no request. |

  Change only the existing 503 assertion in `replies.spec.js` to the new human-readable recovery message.
- [x] **Step 2: Confirm RED.** Run `PLAYWRIGHT_BROWSERS_PATH=/tmp/llm-canvas-playwright npm test -- tests/requests.spec.js tests/replies.spec.js --workers=2 --reporter=line`. Expected: new assertions fail because cancellation/deadline/plain-language recovery are absent, with existing unrelated assertions still valid.
- [x] **Step 3: Implement `postChat(payload, signal?)`.** Use a local AbortController connected to the external signal plus a 60-second timer; distinguish stopped, timeout, connection, service, and invalid-answer failures. Preserve request URL, payload, and successful response behavior.
- [x] **Step 4: Verify GREEN.** Rerun the focused command, then the full suite. Expected: all pass; timers do not keep tests alive.
- [x] **Step 5: Commit only Task 1 files.** Suggested message: `fix: bound chat requests and explain failures`.

### Task 2: Recover Conversations and Own Drafts — F4, F6, F7, F16

**Files:** Create `client/src/chat/session.js` and `client/tests/recovery.spec.js`; modify `client/src/chat/conversation.js`, main-input/session controls in `client/src/components/Chat.vue`, and refresh expectation in `client/tests/replies.spec.js`.

**Interfaces:** Consumes Task 1 delivery. Produces the conversation/session interfaces above. `cancel()` aborts the main request; `cancel(turnId)` aborts that follow-up. `reset()` invalidates/aborts every request and clears saved conversation/drafts/exclusions. Main failures retain `draft`; existing Send retries it. Do not add a main retry-history abstraction.

- [x] **Step 1: Add failing recovery/race regressions.** Continue using the current fixture's real UI and intercepted responses. Where race state cannot yet be reached through the UI, import `useConversation` inside the browser and exercise the real reactive object. Add:

  | Test | Required assertions |
  |---|---|
  | `reload restores roots nested exchanges and Undo` | Create two roots, a follow-up with a nested explanation, dismiss its origin, and reload; `expect(rootArticles).toHaveCount(2)`, the dismissed title and Undo persist, Undo reveals both earlier answers, and a new follow-up has a unique turn ID. |
  | `restored retry rebuilds eligible original evidence` | Fail an older-root comparison, create a newer root, dismiss one older item, reload, retry; `expect(retry.originQuestion).toBe(originalQuestion)` and `expect(retry.active).toEqual(originalEligibleItemsWithoutDismissedItem)`. |
  | `reload retains drafts and makes interrupted requests retryable` | Persist a main draft and separate follow-up drafts; reload while requests are pending. `expect(mainInput).toBeEditable()`, its value is retained, no pending spinner remains indefinitely, and the interrupted follow-up retains its question and Retry. |
  | `invalid or unavailable storage leaves chat usable` | Exercise malformed JSON, unsupported version, structurally invalid anchors, and throwing storage get/set; `expect(mainInput).toBeEditable()`, sending succeeds, and `expect(saveNotice).not.toContain('Saved')` when saving fails. Do not silently claim successful persistence. |
  | `cancel and reset ignore late work and stale finally callbacks` | For this race test only, wrap browser fetch to ignore its supplied signal. Stop request A, start B, deliver A, and assert `expect(state.pending).toBe(true)` until B finishes. Reset during main/follow-up work, then deliver old responses; `expect(state.roots).toHaveLength(0)` and `expect(state.exchanges).toHaveLength(0)`. The persisted session also remains empty. Also run concurrent main/follow-up requests and assert stopping one leaves the other pending and able to complete. |

  Replace the existing “refresh starts fresh” expectation with restored sanitized content, preserving the Markdown/XSS assertions. New conversation, rather than reload, now starts fresh.
- [x] **Step 2: Confirm RED.** Run `PLAYWRIGHT_BROWSERS_PATH=/tmp/llm-canvas-playwright npm test -- tests/recovery.spec.js tests/replies.spec.js --workers=2 --reporter=line`. Expected: restoration/interface/race regressions fail for the missing behavior.
- [x] **Step 3: Implement storage, reconstruction, and state methods.** Store `{version:1, roots, exchanges, dismissedIds, draft, followUpDrafts, expandedExchangeId, pending, error}`. Roots retain `{id,question,markdown}`; turns retain IDs/numbers, anchors/actions/questions/scope and Markdown/status/error. Do not persist `revealTurnId` or transient DOM/visibility state. Preserve stable IDs and derive the next turn number from restored turns. Reparse all ready documents, rebuild every source and its original root, validate ancestry with dismissals temporarily empty, then restore dismissed IDs. Reject duplicate source IDs, impossible references, cyclic ancestry and invalid phrase ranges before passing them to recursive anchor lookup. Pending turns become failed/interrupted; never automatically resend.

  Watch a plain persistence projection, not the entire cyclic reactive graph. Write draft changes before a reload can discard them. Handle invalid/full/blocked storage within the helper and surface an honest notice. Invalidate per-request identity tokens before abort/reset; check identity in success, catch, and finally. Announce main waiting/completion/errors with distinguishable messages. Clear a successful custom draft only if it still matches the submitted snapshot; do not clear drafts on Explain/More details.
- [x] **Step 4: Bind recovery UI.** Bind `#inputText` to `conversation.draft`, add browser-local save notice and New conversation, and reset the visual composer with state. Avoid automatic focus changes during restoration.
- [x] **Step 5: Verify GREEN.** Run the focused command and full suite; expect all pass, including existing dismissal, ancestry, delayed-display, and sanitization assertions.
- [x] **Step 6: Commit only Task 2 files.** Suggested message: `feat: recover the current conversation and drafts`.

### Task 3: Fit Selection Composition and Explain Scope — F2, F7, F8, F11, F12, F14, F17

**Files:** Modify `client/src/components/SelectionActions.vue`, `client/src/chat/requests.js`, checkbox lookup in `client/tests/exchanges.spec.js`; create `client/tests/composer.spec.js`.

**Interfaces:** Consumes Task 2 draft and send-result APIs; produces `selectionScope(state, anchor)` and uses it in both `buildSelectionRequest` and the scope UI. Keep current selection positioning, native text selection, expansion, focus restoration, and Escape semantics.

- [x] **Step 1: Add failing composer regressions.**

  | Test | Required assertions |
  |---|---|
  | `phone selection composer fits its reference editor and actions` | At touch-enabled 320×844 and 390×844, open a long paper reference/custom form. `expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth + 1)`; textarea, Send and Cancel bounds stay within panel/viewport; coarse-pointer hit width/height are each at least 44. |
  | `selection drafts survive closing switching and late completion` | Type different drafts for two rows and two occurrences of a phrase; outside click/Escape/Cancel preserve values and scope independently. Failed/stopped sends retain them; successful custom send clears its unchanged draft; edits made while that request is pending survive its completion. |
  | `scope preview matches eligible original group evidence` | For a four-paper table, label says `Include all 4 papers in this table`; after dismissal it says 3. Submit and `expect(post.active).toHaveLength(3)`. A nested-answer question names/counts the original table, not an answer-local list. A standalone paragraph has no manual group checkbox. Preserve automatic question-based fallback and header-group tests. |

  Update the existing exact checkbox copy lookup to match the new group-specific label; retain its payload and deferred-delivery assertions.
- [x] **Step 2: Confirm RED.** Run `PLAYWRIGHT_BROWSERS_PATH=/tmp/llm-canvas-playwright npm test -- tests/composer.spec.js tests/selection.spec.js tests/exchanges.spec.js --workers=2 --reporter=line`. Expected: new geometry/draft/scope assertions fail for recorded defects.
- [x] **Step 3: Implement shared scope and draft binding.** Resolve an exchange's original group exactly as existing request construction does. Use `activeEvidence`/`doc.eligible` so descendants and dismissed items are treated identically in label and payload. Count all included items, including the selection. Use `draftFor(anchor)` instead of wiping local text on every anchor change; preserve focus-return behavior after send.
- [x] **Step 4: Refine the existing popup.** Read Impeccable's craft floor immediately before edits. Give grid/form children `min-width:0`, constrain the editor to available width, and wrap scope/actions into rows. Use Bootstrap `form-control` and visible focus. Add adjacent exclusion scope copy and the evidence explanation: “Answers use this reply and any source passage you paste. Papers are not looked up automatically.” Invite pasting a passage in the custom-question field when needed; do not add source-attachment state. Enlarge coarse-pointer hit areas and associated cell/list padding without selector overlap. Keep `Not relevant`, Send, Cancel, Explain, and More details labels.
- [x] **Step 5: Verify GREEN.** Rerun the focused command and full suite. Expected: phone bounds and all existing selection/copy/keyboard/source-offset assertions pass.
- [x] **Step 6: Commit only Task 3 files.** Suggested message: `fix: fit selection composition and clarify its scope`.

### Task 4: Make Reading and Delivery Discoverable — F1, F3, F5, F8, F9, F10, F11, F13, F17, F18

**Files:** Modify `client/src/components/Chat.vue`, `DrawSelection.vue`, `ExchangePanel.vue`, `ReplyContent.js`; update deliberate label assertions in `client/tests/replies.spec.js`; create `client/tests/usability.spec.js`.

**Interfaces:** Consumes `draft`, `cancel(turnId?)`, existing pending-turn state, and reconstructed conversation. Table/exchange DOM keeps all existing `data-source-id`, `data-block-id`, `data-item-id`, turn IDs, rowspans and colspans.

- [x] **Step 1: Add failing usability regressions.**

  | Test | Required assertions |
  |---|---|
  | `phone tables preserve readable columns inside their own scroll region` | At 320px/390px, document width does not exceed viewport, the table region overflows horizontally, `Venue` fits one line and `VIS 2021` stays readable, while later prose/main composer fit normally. Region is keyboard-focusable with a scroll cue; selectors still open the matching row. |
  | `sending reveals pending exchange without moving focus` | Use a tall row and the existing merged-row fixture. Send a follow-up; `expect(waiting).toBeInViewport()` and selector/focused origin is preserved. All source rowspans and inserted exchange colspans remain unchanged. |
  | `scrolling away preserves the reader through delayed delivery` | Send at 390px, then scroll to downstream text without changing selection. Capture its y-coordinate, resolve an answer of fifteen paragraphs, and assert its coordinate differs by less than 1px, focus remains unchanged, and a compact Show answer control exists. Also retain the existing test that selects/types downstream while an answer arrives. |
  | `main requests expose waiting Stop and completion status` | Hold a main request; `expect(form).toHaveAttribute('aria-busy','true')`, waiting text is visible and announced. Stop retains the question and restores editing. Submit again; main completion changes the live-region message and the composer label becomes `Continue the conversation`. |

  Update existing previous-question label lookups to the stable continuation label or `#inputText`; replace brittle “last button” send helpers with the named Send button. Preserve exact payload assertions. Verify short copy/style refinements visually rather than creating tests that merely mirror literal markup.
- [x] **Step 2: Confirm RED.** Run `PLAYWRIGHT_BROWSERS_PATH=/tmp/llm-canvas-playwright npm test -- tests/usability.spec.js tests/replies.spec.js tests/drawing.spec.js tests/dismissal.spec.js --workers=2 --reporter=line`. Expected: new presentation/status assertions fail before fixes.
- [x] **Step 3: Implement table and reading presentation.** Read the craft floor. Wrap each rendered table, not all `.reply-content`, in an accessible scroll region with an adjacent cue shown for actual overflow. Keep `bodyChildren` span-boundary placement unchanged. Use readable cell minimums and normal word wrapping; bound inline exchange controls to the visible reading width even inside a wider table. Set prose to 65ch.
- [x] **Step 4: Implement discoverability and pending UI.** Add the empty-state sentence and relevant example prompt. Explain row circles, phrase highlighting, and mouse/pen drawing without claiming touch drawing. Add main waiting/Stop and per-turn Stop. Style Retry consistently and enlarge remaining coarse-pointer controls, including Undo. Excluded stubs say “Excluded from follow-ups in this conversation” with Undo.

  Consume and clear `revealTurnId` in its owning exchange after DOM update, revealing that pending turn once using nearest scrolling without focus movement; never reveal on restoration, reopening, or later answer arrival. Before ready content expands, measure the existing pending slot; if the reader has scrolled it offscreen, set `deferDisplay` and leave compact Show answer feedback instead. Preserve the existing selection-based deferral too. Keep the single polite live region outside the busy composer. A compact source pending cue must not insert text into indexed source blocks: text would corrupt phrase offsets/copy/drawing. Use a nontext spinner with an accessible label; keep actual status text in the exchange/live region. Do not relocate exchange rows across spanning source cells.
- [x] **Step 5: Verify GREEN.** Run the focused command and full suite; expect all pass, particularly keyboard focus, repeated-phrase offsets, merged tables, drawing, nested dismissal and deferred arrival.
- [x] **Step 6: Commit only Task 4 files.** Suggested message: `fix: make selected replies readable and delivery visible`.

### Task 5: Verify the Complete Change and Land It

**Files:** Implementation files above; update this plan's progress checks. No new feature scope.

- [x] **Step 1: Run final gates.** From `client`, run `PLAYWRIGHT_BROWSERS_PATH=/tmp/llm-canvas-playwright npm test -- --workers=2 --reporter=line`, then `npm run build`. Expected: all original/added tests pass, production build exits 0. Investigate failures before claiming completion.
- [x] **Step 2: Inspect rendered states in one batched pass.** Capture 320×844, 390×844 and 1440×1000 empty, populated, selected, composing, pending, failed, stopped, restored and dismissed states with fixture responses. Inspect actual images, geometry, readable prose, focus indicators, scroll regions, long references and coarse-pointer targets. Reuse Impeccable `shot` when it supports these seeded states; otherwise use a temporary Playwright script and remove it afterward. No real API calls.
- [x] **Step 3: Run the final source detector once.** `.agents/skills/impeccable/scripts/impeccable detect --json client/src`; expected exit 0 or 2 with every finding assessed. Run injected/browser line-length detection against the inspected desktop prose. An empty result does not replace visual checks. Stop temporary servers without modifying entry files.
- [x] **Step 4: Request independent whole-change review.** Supply this spec/plan, final diff and test evidence; review recovery validation, request races, source offsets, original scope, focus/scroll and phone bounds. Resolve material findings and rerun only affected checks plus required final gates when code changes.
- [x] **Step 5: Inspect and land only task changes.** Review `git diff --check`, the task diff, and staged paths. Preserve unrelated user work. Fetch origin before making claims about its state; reconcile feature/main safely. When ready, merge to local `main` and push `main` to `origin` in the same motion, as repository instructions require. Do not use a blanket stash or destructive clean to move user changes.
- [x] **Step 6: Report evidence and coverage limits.** Report all 18 finding statuses, actual suite/build results, browser sizes and any unresolved review finding. Name unavailable physical-device, Safari/Firefox and screen-reader checks. Do not invent a higher critique score without a new critique.


## Final verification

F1–F18 are implemented. All 63 Playwright tests pass, including six regressions added after independent whole-change review. The production build succeeds. Final Chromium inspection covered 320×844, 390×844 and 1440×1000 with intercepted API replies; no page or composer horizontal overflow or uncaught browser errors occurred. Source detection returned no findings; the injected desktop detector reported no anti-patterns. Sampled contrast ratios were Send 4.53:1, evidence helper 7.74:1 and placeholder 6.78:1.

The independent review's evidence-scope, long-question delivery, pending-announcement and focus-loss findings are fixed. Its first-draft reactivity finding was treated as a persistence/data-loss issue and fixed too, with a dedicated regression. One minor copy issue is deferred: a generic `Title` header can label non-paper rows as “papers”; the count and actual evidence remain correct.

Execution decisions: the existing scripted-selection helper now reveals the source before selecting, matching real drag/touch use; offscreen scripted selection is not covered by that helper. Draft reactivity was fixed rather than deferred because retained objects must continue saving edits. Recovery remains browser-local with no cross-tab conflict resolution or cross-device backup. Stop aborts the client request and makes no upstream-computation cancellation promise. Physical phone keyboards, Safari/Firefox and spoken screen-reader output were unavailable; Chromium emulation and DOM/focus assertions are the evidence. Temporary preview/detector servers and browser scripts are removed after verification; screenshots and measurements remain under `/tmp/llm-canvas-final-*`.
