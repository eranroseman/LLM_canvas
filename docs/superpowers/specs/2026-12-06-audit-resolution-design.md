# Resolve the six frontend audit findings

Status: proposed; awaiting user approval before implementation.

## Intent

Resolve all six confirmed findings in the Impeccable audit of client commit `e72a540`. Keep the familiar chat flow and direct response selection (DR1–DR4), while improving accessibility and minimizing distraction (DR5). The existing Vue/Bootstrap appearance, concise action labels and conversation semantics remain the design baseline.

## Approach

Use focused repairs in the current components, one active palette stylesheet and small inline SVGs. All six findings have identified causes that fit the existing implementation. A broader control-library extraction would introduce additional interfaces across this small application; the current controls already provide the needed native semantics. The focused approach is the proposed choice, pending approval of this document.

Continue the user's established native execution preference: the primary agent implements, with an independent review before landing. Keep Bootstrap CSS and its existing buttons, forms and cards.

## Observable behavior

### 1. Drawing-switch contrast

Give the off-state thumb and any required track/border indicator at least 3:1 contrast against their adjacent surfaces. Use the existing readable neutral palette, with `#5f6368` as the proposed off-state thumb color on white. The checked state remains green with a contrasting thumb. Keep the native checkbox/switch, keyboard operation, visible focus, persistent live region, touch targets and cancellation behavior. Control colors come from the shared palette.

### 2. Page identity

Set the browser title to **LLM Chat Canvas**, matching the existing application heading. The application has one view, so there is no new title-management system.

### 3. Keyboard focus through selection and dismissal

- Opening selection from a row/item selector or keyboard Select text control records that exact source control as the return destination.
- Escape or a submitted follow-up returns focus to the originating source control when focus was inside the selection panel. Promotion to a whole row/item preserves a valid return destination.
- Choosing Not relevant moves focus to that item's newly rendered Undo button. Undo moves focus to the restored row/item selector.
- Cancel inside the custom-question composer continues to preserve its draft and return focus to Write a question.
- Use Vue's post-render timing before focusing replacement controls. Keep focus ownership in the renderer/selection UI; DOM references do not enter persisted conversation state or request payloads.
- A late answer, background rerender, pointer selection elsewhere or unrelated action must not pull focus away from the reader. If a recorded control was removed, use a connected equivalent within the same source/item when available; never jump to an unrelated item.

The implementation must handle root replies and nested answers, rows and list items, repeated phrases, whole-item expansion, dismissal/Undo, and pending delivery while retaining exact selection offsets.

### 4. Readable composer on narrow screens and with enlarged text

Let the main question editor take the full available row when the editor and Send cannot fit comfortably beside each other. Put Send below it, aligned to the end. Keep the present side-by-side arrangement when enough space is available.

```text
Continue the conversation
[ Question editor — full available width ]
                                   [Send]
```

At a 320px viewport with text enlarged to 200%, the editor spans the form's available width and has at least 160 CSS pixels of usable text area, rather than the audited 52px. Adjust the main composer's spacing if needed to meet this condition. Keep text enlargement, normal scrolling, keyboard submission, multiline entry, pending/Stop, error recovery and drafts. No page-wide horizontal scrolling is introduced. The selection-question composer, reply tables and nested disclosures retain their behavior.

### 5. Smaller initial download

Remove the unused Bootstrap JavaScript import while retaining Bootstrap CSS. Replace the send arrow and disclosure chevrons with the corresponding small inline SVG shapes, inheriting current text color. Decorative SVGs remain hidden from assistive technology; buttons retain their accessible names and disclosure states. Preserve the current visual icon family and geometry.

Remove the full icon-font stylesheet import so the production app no longer requests the icon font. Verify application imports before removing any directly unused icon package entry. Do not turn this into a general dependency-pruning task. Compare the final production assets with the audit baseline: approximately 298kB JavaScript, 319kB CSS and a 134kB WOFF2 request; actual build output establishes the savings.

### 6. One active semantic palette

Introduce a small stylesheet imported after Bootstrap CSS. Define project CSS variables for the existing accent/focus colors, selected content, muted text, source borders, subtle surfaces, dismissed items, popup surface/shadow and switch state. Reuse Bootstrap variables where they already express the same role. Replace custom literal color use in Chat, SelectionActions, DrawSelection and ExchangePanel with these shared values.

Keep the current light palette and visible dismissed status/Undo. This centralizes existing styling; it does not introduce a new visual theme or a theme switch. SVG stroke/fill and control styling must respond to the same active semantic values. Legacy, unimported Vue starter styles are not the active palette.

## Scope and constraints

- Preserve the source parsing, anchors, request evidence, dismissal scope, nested-collapse persistence and old saved sessions defined by GLOSSARY and ADR-0001/0002.
- Keep the recent Explain / More details, Write a question, Send question and optional-help interaction.
- No backend changes, new runtime dependencies, paper retrieval, conversation migration or visual redesign.
- The audit's long, densely formatted paragraph timing is a recorded stress observation, not one of the six confirmed findings. It is not a separate optimization deliverable in this pass.
- Preserve unrelated working-tree files and the user's services on ports 5173/5001. Use a separate owned verification server.

## Verification and completion

- Add focused regressions for keyboard source return, whole-item expansion, dismissal-to-Undo-to-selector focus, root/nested sources, pending delivery and focus staying with an unrelated active control.
- Measure switch-state contrast and verify focus indication. Check the title and meaningful accessible control names.
- Inspect 320px, 390px, tablet and desktop layouts, plus 200% text; measure useful editor width as well as page overflow.
- Exercise mouse/keyboard and synthesized touch drawing, cancellation and normal scrolling when drawing is off. Preserve status-node stability and passage geometry between circles.
- Run the complete client browser suite and production build; verify that Bootstrap runtime code and the icon-font requests are absent and record actual asset changes.
- Inspect the final rendered result and diff, obtain an independent review, and repeat the relevant technical audit to check that all six findings are resolved. Report any physical-device or screen-reader checks that could not run.
- Once implementation is approved and verified, merge locally to main and push origin/main according to the repository instructions.

## Builder discretion

The implementer chooses the smallest focus-reference mechanism, responsive CSS rule, token names, and whether a tiny shared SVG component avoids useful duplication. These choices must meet the observable conditions above without adding a general component framework. The exact failing regressions and file-by-file changes belong in the implementation plan after design approval.
