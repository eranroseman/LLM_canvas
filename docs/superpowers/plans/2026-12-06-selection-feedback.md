# Selection feedback fixes

**Goal:** Make dismissed items visibly gray, let readers collapse nested follow-ups, and make drawing mode explicit and reliable with a trackpad or touchscreen.

**Approach:** Preserve the Vue/Bootstrap interface, source anchors, evidence eligibility and ADR-0001/0002. Root implements natively; independent agents investigate and review. No dependencies or backend changes. Browser checks use port 5174 so the user's launcher on 5173 is untouched.

## Dismissed items

- [x] Keep the original sanitized item content visible, with a neutral gray background/text and an explicit excluded status plus readable Undo.
- [x] Render dismissed content without selection controls/indexed source blocks; it remains excluded from request evidence. Preserve source cell spans and Markdown formatting.
- [x] Verify retained content, request exclusion and Undo; inspect gray-state contrast and desktop/phone appearance.

## Nested follow-ups

- [x] Add an independent disclosure for a turn whose source is another turn. Collapsing its answer also hides descendant turns, retaining ancestors and siblings.
- [x] Store optional `turn.collapsed` in the existing version-1 snapshot; absent values mean expanded for old sessions. Collapse is a rendering concern and must not alter evidence eligibility.
- [x] Preserve child choices when the outer exchange closes/reopens, while pending answers arrive, and across reload/dismissal/Undo. Reopening clears that turn's deferred-display flag without another request.
- [x] Keep keyboard focus on the relevant disclosure/recovery control. Do not reveal or expand an intentionally collapsed turn on delivery.
- [x] Test parent/child/grandchild/sibling behavior, pending success/error, reload and old snapshots.

## Drawing

- [x] Replace the button with a labeled native switch and explicit drawing/highlighting instructions; maintain keyboard operation and a visible focus state.
- [x] While enabled, disable native text selection and touch scrolling only on reply drawing surfaces; restore normal behavior on switch-off/unmount.
- [x] Capture starts in reply/card padding and nested-answer padding; accept real touch, mouse and pen input while protecting controls.
- [x] Tolerate a small closure gap (35% of the largest stroke dimension instead of 25%); retain rejection of open strokes, ambiguous multi-block selections and dismissed items.
- [x] Test margin-start circles, curved near-closed strokes, real CDP touch, native highlighting/scrolling when disabled, nested sources and cancellation.

## Verification and landing

- [x] Confirm new behavioral regressions fail before implementation, then pass.
- [x] Run the full client suite and production build. Inspect desktop and phone captures, including gray dismissal, nested disclosure and draw switch states.
- [x] Obtain an independent focused review, resolve material issues, and inspect the final diff. Remove only owned temporary tooling after landing.
- [x] Confirm the branch is ready for local merge to main and push to origin/main in the same motion. Report actual checks and physical-device limitations.

## Verification evidence

- New dismissed-content, nested-collapse, margin-start, near-closed-circle and touch regressions failed before their fixes. An additional touch regression exposed a 21px status-message layout shift; the final hint keeps passage geometry stable.
- Final client tree: all 70 browser tests passed (38.0s), all 12 focused drawing/feedback tests passed, and the production build passed.
- Inspected desktop (1440px) and phones (390px, 320px), with no page-wide overflow. Dismissed text contrast is 5.44:1; Undo is 6.95:1. Retained content stays unindexed and excluded from follow-up evidence.
- Independent review: no actionable findings. Reviewer also verified real CDP touch drawing from nested-answer padding.
- Browser responses were mocked. Touch used Chromium CDP input; physical trackpad/touchscreen hardware was unavailable. The user's services on 5173/5001 were left running; verification used an owned Vite server on 5174.
