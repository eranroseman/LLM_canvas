# Critique fixes implementation plan

> **For agentic workers:** Use the existing Vue/Bootstrap components and focused browser regression tests. Independent tasks may run in parallel with disjoint file ownership.

**Goal:** Address all 18 findings in the critique, as requested by the user.

**Architecture:** Preserve the current components, semantic tables, document parser, and evidence rules. Add small conversation-state extensions for local recovery, drafts, cancellation, and announcements. Use readable horizontal table scrolling on phones rather than a second renderer.

**Tech stack:** Vue 3, Bootstrap 5, browser localStorage/AbortController, Playwright.

**Spec:** `.impeccable/critique/2026-12-06T21-05-10Z__client-src-components-chat-vue.md`, approved scope: all 18 findings.

## Constraints and interfaces

- Preserve glossary vocabulary and ADR-0001/0002 evidence and dismissal behavior.
- Add no dependencies. Preserve existing unrelated documentation changes.
- `useConversation()` exposes `draft` (main input string), `followUpDrafts`, `draftFor(anchor)` returning a reactive `{question, includeGroup}`, `cancel(turnId?)`, and `reset()`.
- `cancel()` cancels the main request; `cancel(turnId)` cancels a follow-up. Existing failed-turn retry also handles cancellation/interruption.
- Local recovery stores Markdown and plain state, reconstructing parsed documents/maps on load. Never store AbortControllers or serialized DOM. Interrupted requests become recoverable failures; storage errors must not break chat.
- Persist dismissals within the restored conversation; an explicit new conversation clears them. Keep sent/error questions available for retry.
- Selection scope counts come from existing eligible document evidence and the same group boundary used for requests.
- New exchanges reveal pending feedback at send time. Answer arrival must preserve deliberately moved focus/scroll.
- Phone controls have at least 44px hit dimensions; forms fit at 320px and 390px; table cells retain readable widths.

## Review focus

- Restored nested exchanges retain their original roots and anchors; retry uses current eligible evidence.
- Malformed/unavailable/full localStorage cannot prevent a new conversation.
- Cancelled and timed-out requests cannot append late answers or leave the main input locked.
- Switching selections/closing a popup retains separate custom-question drafts.
- Revealing pending exchanges does not steal focus or disrupt later reader activity.

## Tasks

### 1. Conversation recovery and request lifecycle — F4, F6, F15, F16

Files: `client/src/chat/conversation.js`, `client/src/chat/requests.js`, optional focused session helper; `client/tests/recovery.spec.js`.

- [ ] Add regressions for reload of roots/exchanges/dismissals/drafts, interrupted requests, cancellation with late delivery, malformed storage, and plain-language errors.
- [ ] Run the regressions and confirm expected failures before implementing.
- [ ] Implement the interfaces above, bounded requests, and main/follow-up status announcements.
- [ ] Run focused tests and report results.

### 2. Selection composer and scope — F2, F7, F8, F11, F12, F14, F17

Files: `client/src/components/SelectionActions.vue`; `client/tests/composer.spec.js`.

- [ ] Add regressions for phone composer bounds, retained per-selection drafts, and eligible surrounding-item counts.
- [ ] Confirm regressions fail before implementing.
- [ ] Use `draftFor(anchor)` for text/scope; retain outside/Escape/Cancel drafts and clear only submitted drafts.
- [ ] Constrain form/grid widths, wrap actions, explain evidence/exclusion scope, style input, and enlarge coarse-pointer hit targets.
- [ ] Run focused tests and report results.

### 3. Reading, discoverability, and delivery — F1, F3, F5, F8, F9, F10, F11, F13, F17, F18

Files: `client/src/components/Chat.vue`, `DrawSelection.vue`, `ExchangePanel.vue`, `ReplyContent.js`; `client/tests/usability.spec.js`; update existing tests only for deliberate label/error changes.

- [ ] Add regressions for readable phone tables, pending exchange visibility, pending main feedback, and main composer continuation.
- [ ] Confirm regressions fail before implementing.
- [ ] Add initial selection guidance, stable continuation label, local-save notice/new conversation action, main waiting/Stop UI, and follow-up Stop/Retry styling.
- [ ] Add table scrolling cue/readable cell widths; narrow desktop prose to a measured readable line length; enlarge remaining coarse-pointer controls.
- [ ] Explain excluded-item scope and row-circle selection.
- [ ] Reveal newly requested exchanges without moving focus or auto-scrolling on later arrival.
- [ ] Run focused tests.

### 4. Integration, visual verification, review, and landing

- [ ] Run the full existing and added Playwright suite and production build.
- [ ] Inspect fresh desktop, 320px, and 390px captures for table/form bounds, real copy, pending/error states, and controls; run the detector once against final sources.
- [ ] Obtain independent diff review; resolve material findings and rerun affected checks.
- [ ] Inspect final diff. Commit only task files. Merge to local main and push origin/main together, preserving the user's unrelated work.
- [ ] Report completed scope, actual checks, and unavailable hardware/browser coverage.
