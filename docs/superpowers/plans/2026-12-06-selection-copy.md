# Selection copy implementation plan

**Goal:** Reduce visible instructions and distinguish immediate explanations from composing a question (DR3/DR5).

**Design:** Retain the existing Vue/Bootstrap interface and selection behavior. Keep Explain / More details and Not relevant; rename the custom action to Write a question. Give its composer a visible Your question label and Send question button. Put repeated evidence and dismissal guidance in one native How follow-ups work disclosure. Show drawing instructions only while drawing is enabled, with stable status-message space.

**Approach:** Refine the existing controls. A new menu would add a step; removing context entirely would hide answer-source and dismissal consequences. No dependencies, backend, persistence, or domain-model changes. Native implementation and one independent final review follow the user's existing preference.

## Task 1: Clarify selection actions and reduce instructional copy

Files: `client/src/components/SelectionActions.vue`, `client/src/components/DrawSelection.vue`, existing affected browser tests, `client/tests/composer.spec.js`.

- [x] Update existing browser selectors for Write a question, Your question, and Send question; preserve the internal Ask a question action and payload.
- [x] Add a meaningful regression for keyboard-accessible collapsed help, composing without submitting, cancellation restoring focus/draft, and explicit question submission. Watch it fail before implementing.
- [x] Implement the copy and native disclosure; retain visible scope checkbox, selected reference, expansion, gray dismissal/Undo and nested follow-ups. Give the question action a ref so Cancel restores focus after rendering.
- [x] Remove drawing-off prose; keep guidance/status while enabled and reserve two lines to avoid moving text between circles.
- [x] Run the full browser suite and production build. Inspect mouse/keyboard and touch layouts at desktop and 320/390px, help expanded, composer, error states, and 200% zoom.
- [x] Get an independent focused review, inspect the final diff, fetch origin, and prepare the verified branch for local merge to main and push to origin/main. Stop only owned verification tooling after landing.

## Review focus

- Help is discoverable before submitting or dismissing and remains usable by keyboard/touch.
- The composer label is visible; Write a question submits nothing until Send question.
- Cancel preserves the draft and returns focus; the group scope choice remains visible.
- Enlarging help does not move the toolbar outside the viewport or overflow its scroll area.
- Drawing success/failure messages do not move the source text during repeated circles.

## Verification

- New disclosure/composer regression failed before implementation; 15 focused composer/drawing tests then passed.
- Independent review found that the drawing announcer must stay mounted while visually hidden. A regression failed for the missing node, then passed with a stable region updated when drawing starts. No other review findings.
- Final full browser suite: 71 passed (45.9s), exit 0. Production build passed.
- Rendered checks at 1440px, 390px, and 320px covered compact actions, keyboard/touch help, question composition/cancellation, service failure/recovery, and 200% text. No page or toolbar overflow; no browser page errors. Enlarged text revealed switch-label overflow, fixed by constraining its width while retaining the switch size.
- Requests were mocked. Physical touch/trackpad and screen-reader output were not tested. Status-node stability, accessible names, focus and keyboard disclosure operation were verified in Chromium.
