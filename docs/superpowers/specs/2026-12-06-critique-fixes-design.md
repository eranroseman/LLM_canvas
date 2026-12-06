# Design: address the 18 interface findings

The user requested all 18 findings from the December 6 Impeccable critique, then invoked the writing-plans workflow. The user approved the implementation plan for native execution. The findings define the scope; the implementation choices below are complete and verified.

Original evidence: `.impeccable/critique/2026-12-06T21-05-10Z__client-src-components-chat-vue.md`. That local archive is optional context; this spec and its implementation plan carry the requirements needed to execute elsewhere.

## Intent and constraints

Make reading and selecting an LLM reply, asking about the selection, and finding its answer reliable on desktop and phones. Preserve Vue 3, Bootstrap 5, the current visual identity, semantic Markdown, the glossary, and ADR-0001/0002. Add no dependencies or backend behavior. Keep the existing evidence rules: supplied replies/source passages only, item-specific dismissal within one conversation, and Undo.

## Approaches

- **Proposed: focused component changes, local conversation recovery, and readable scrollable tables.** Reuse the current parser, anchors, exchange placement, and Bootstrap styles. This is the smallest approach that addresses the recorded defects and preserves complex table semantics.
- **Alternative: convert phone tables to labeled paper cards.** Convenient for the fixture, but a second renderer must preserve arbitrary Markdown tables, merged cells, row selection, and attached exchanges. Its additional complexity is unnecessary for these findings.
- **Alternative: explain that sessions are temporary.** Smaller than saving them, but leaves accidental refresh destructive. Prefer local recovery with a clear browser-local save notice and an explicit new-conversation action.

## Required behavior

| Finding | Result |
|---|---|
| F1 | Each overflowing table has readable column minimums, its own keyboard-accessible horizontal scroll region, and an adjacent scrolling cue. Prose and controls outside the table remain within the viewport. |
| F2 | Selection reference, question field, checkbox, Send, and Cancel fit at 320px and 390px with no popup-internal horizontal scrolling. |
| F3 | Sending a follow-up reveals its pending exchange without stealing focus. A compact pending cue remains associated with the originating item. Later answer arrival respects reader scroll/focus and existing delayed-display behavior. |
| F4 | Reload restores roots, exchanges including nested turns, dismissals, and drafts. A new-conversation action clears them and cancels outstanding work. Interrupted requests become recoverable failures rather than permanent spinners. |
| F5 | Main requests visibly say “Waiting for answer…” and expose a busy state. |
| F6 | The polite live region announces main waiting/completion/error/cancellation as well as follow-up status, without reading entire answers. Success announcements distinguish repeated answers. |
| F7 | Follow-up drafts are separate per selected row/item/phrase occurrence. Outside click, Escape, and Cancel preserve text and scope. Successful custom-question completion clears only the unchanged submitted draft; errors/cancellation and newer edits retain it. |
| F8 | On coarse pointers, selectors, action buttons, Undo, Retry, Stop, and Send have hit areas of at least 44×44 CSS pixels without overlapping source text or adjacent selectors. |
| F9 | After a reply, the main composer label is “Continue the conversation”; it no longer repeats the preceding question. Keep the original empty-state label. |
| F10 | The empty state explains “Ask a question, then select part of the answer to explore it.” Supply one relevant example prompt without inventing claims. |
| F11 | Keep “Not relevant” and Undo, with adjacent copy explaining exclusion from future follow-ups in this conversation. The excluded stub repeats that scope. |
| F12 | Scope controls name/count the actual eligible original table/list items, including the selected item. Counts exclude dismissed items and match the request payload. For nested answers, name the original group. Hide the manual control when no concrete group exists; preserve existing automatic question-based scope behavior. |
| F13 | Guidance teaches row/item circles and phrase highlighting. Mouse/pen drawing guidance does not imply touch drawing. |
| F14 | Explain that answers use this reply and any source passage pasted into a custom question, and that paper lookup is not automatic. There is no separate source-attachment/availability field; do not invent one or promise access to unavailable passages. |
| F15 | Network, service, timeout, empty-response, and cancellation messages explain recovery in plain language. Keep the question. Follow-ups retain Retry; main failures use the existing editable composer and Send. |
| F16 | Main and follow-up pending requests expose Stop. Abort the client request and impose a 60-second deadline. Stopped, timed-out, superseded, or reset requests cannot append late answers or unlock a newer request. Stopping a client request makes no claim about stopping upstream model computation. |
| F17 | Follow-up textarea and Retry use the established Bootstrap input/button treatment with visible focus. |
| F18 | Set desktop prose measure to 65ch and inspect actual rendered lines. Treat the detector's ~93-character line-length report as advisory rather than a reason to distort the layout. |

## Recovery boundary

Save one current conversation in this browser using localStorage key `llm-canvas:conversation:v1`. Store versioned JSON containing original Markdown and plain values, never parsed document objects, DOM ranges, Maps, Sets, AbortControllers, or response promises. Reparse through the existing sanitizer on recovery.

Recover stable source IDs, turn numbers, original anchors, error states, draft values, dismissals, and the expanded exchange. Rebuild every ready source before resolving nested ancestry. Validate structure before applying dismissals so an excluded exchange remains recoverable through Undo. Invalid or unsupported saved data starts a usable empty conversation with an explanatory notice. Blocked/full storage leaves chat usable in memory and changes the save notice; never claim unsaved work was saved.

Transient native text selection, pointer strokes, scroll position, and DOM ranges need not survive reload. Do not add accounts, conversation history, multi-tab synchronization, export, source retrieval, or a new visual design.

## Acceptance and risks

Use the existing Playwright API interception; no real model calls. Add regression coverage for restoration, request races, per-selection drafts, nested scope, phone geometry, and visibility/focus. Preserve the existing tests for source offsets, copying, rowspans, scoped dismissal, nested exchanges, and delayed delivery.

Verify rendered empty, populated, selected, composing, pending, failed, cancelled, restored, and dismissed states at 320×844, 390×844, and 1440×1000. Physical phone keyboards, Safari/Firefox, and actual screen-reader behavior require separate coverage if unavailable in this environment. Browser-local persistence does not provide cross-device backup.
