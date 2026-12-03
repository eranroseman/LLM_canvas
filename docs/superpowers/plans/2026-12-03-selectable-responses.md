# Selectable Responses Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a reader select an occurrence in a live Markdown reply, ask about it, and resume reading at the same paper row, list item, or paragraph.

**Architecture:** Vue keeps each question and its original Markdown in tab memory. One renderer indexes the sanitized source for both root replies and follow-up answers. The client resolves each request against those sources at send time, and stateless Flask turns the resulting evidence into messages for the configured model.

**Tech Stack:** Vue 3, Vite, marked, DOMPurify, browser Selection/Range and Pointer Events, Flask, the existing OpenAI-compatible gateway, Python unittest, and Playwright for real-browser tests.

**Spec:** [Selectable chat responses — first prototype](../specs/2026-12-03-selectable-responses-design.md). Read it alongside the [evidence decision](../../adr/0001-answer-from-available-evidence.md) and [dismissal decision](../../adr/0002-scope-dismissal-to-one-item.md).

## Global Constraints

- “Only one target is selected at a time.” “Only one exchange is expanded at a time.”
- Keep the exact command labels **Explain**, **Ask a question**, **Send**, **Use whole row**, **Use whole item**, **More details**, **Not relevant**, **Undo**, and **Draw to select**. Selecting, expanding, copying, drawing, dismissing, undoing, and reopening are local actions.
- “Keep the conversation in memory in the current tab. A refresh starts fresh.” Keep Flask stateless and preserve `POST /api/chat` with `{text}` → `{message}` for standalone questions.
- “Continue sanitizing model output after rendering Markdown.” Apply this to every root and answer.
- “Automatic paper lookup and reusable attachments are outside this first version.” A pasted excerpt and its source link travel with the question exactly as entered.

## Review Focus

1. Two identical phrases, one split by emphasis, still identify two occurrences after focus changes. Copying either phrase sends zero requests. Tasks 3–4.
2. An answer arriving after its row is dismissed is saved there. The current exchange, focus, and reading position survive. Task 5.
3. Selecting words in an earlier answer carries that turn’s question and excerpt, even when a sibling exchange on the same row has newer evidence. Task 4.
4. A failed comparison retried after dismissal uses the saved question and current active rows of the intended table, even when a newer reply repeats a paper title. Task 5.
5. A stroke around two unrelated passages, an interrupted stroke, or a touch drag produces no accidental command. Task 6.

---

## File map

| Files | Responsibility |
|---|---|
| `server/app.py`, new `server/chat_messages.py` | HTTP boundary and model-message construction |
| `client/src/components/Chat.vue`, new `client/src/chat/conversation.js` | Main composer and tab-local replies, selection, exchanges, and pending turns |
| New `client/src/chat/document.js`, `client/src/components/ReplyContent.js` | Source index and semantic Vue rendering shared by roots and answers |
| New `client/src/chat/requests.js` | Active evidence and transport to the existing endpoint |
| New `client/src/chat/selection.js`, `client/src/components/SelectionActions.vue` | Range capture, visible target, keyboard access, and command composer |
| New `client/src/components/ExchangePanel.vue`, `client/src/components/DrawSelection.vue` | Inline turns and opt-in passage drawing |
| New `server/tests/test_chat.py`, `client/playwright.config.js`, `client/tests/` | Gateway contract and browser acceptance tests |

Run the commands below from the repository root. For the Flask tests use a Python environment with `python -m pip install -r server/requirements.txt`. Browser tests intercept the gateway request and run the real Vue app.

### Task 1: Preserve standalone chat and add grounded follow-up requests

**Files:** Modify `server/app.py:20-29`. Create `server/chat_messages.py` and `server/tests/test_chat.py`.

**Interfaces:** `build_messages(payload: dict) -> list[dict[str, str]]` accepts the following wire contract. All IDs are opaque strings. Offsets are half-open UTF-16 positions in the identified block’s rendered text.

| Request | Fields |
|---|---|
| Standalone | `{text: string}` |
| Main composer with a previous reply | `{kind: "reply", originQuestion, question, active: Evidence[]}` |
| Selected follow-up | `{kind: "selection", originQuestion, action: "Explain" \| "More details" \| "Ask a question", target: Target, question?, active?: Evidence[], parent?: {origin: Target, question: string}}` |

`Evidence` is a row `{kind:"row",itemId,cells:[{label,value}]}`, a list item `{kind:"item",itemId,text}`, or a prose block `{kind:"text",blockId,text}`. A `Target` is a row, item, or `{kind:"phrase",blockId,start,end,quote,sentence,sentenceStart,owner?}`. The sentence starts at `sentenceStart` within the block, so offsets distinguish repeated words even inside one sentence. Include the enclosing row or item as `owner` when present. Ordered cells preserve duplicate column labels. `parent` is present for selections in answers. Its `origin` identifies the exchange and its `question` is the input that produced the selected answer, including any pasted passage. For an immediate command, use its display label as the producing question.

- [ ] **1. Write Flask route tests.** Patch `app.OpenAI`, set the mocked completion content to `"answer"`, and use Flask’s test client. In the assertions below, `messages` is the SDK call’s `messages` argument. Each structured request has a distinct data-only JSON user message.

  ```python
  # test_standalone_preserves_sdk_call_and_response
  self.assertEqual(messages, [{"role": "user", "content": "Hello"}])
  self.assertEqual(response.get_json(), {"message": "answer"})
  # test_selection_preserves_pasted_evidence_and_answer_parent
  self.assertEqual(messages[0]["role"], "system")
  self.assertIn("Say which requested details are missing.", messages[0]["content"])
  self.assertIn("Preserve supplied source links when attributing excerpts.", messages[0]["content"])
  self.assertEqual(json.loads(messages[1]["content"]), payload)
  # test_scoped_reply_accepts_empty_active_list
  self.assertEqual(json.loads(messages[1]["content"])["active"], [])
  # test_missing_target_or_blank_custom_question_returns_400
  self.assertEqual(response.status_code, 400)
  mock_openai.assert_not_called()
  ```

- [ ] **2. Run** `(cd server && python -m unittest discover -s tests -v)`. The legacy case passes. The structured requests fail on the existing `data["text"]` path.
- [ ] **3. Implement** `build_messages` and call it before creating the SDK client in `echo_message()`. Validate the request variant, required fields, target shape, and nonblank custom question. Return JSON with HTTP 400 for invalid input. Keep `KILO_MODEL` and the success envelope. The structured system message tells the model to answer about the identified occurrence, use only supplied evidence, name missing details, and preserve supplied links when attributing excerpts. Treat titles and URLs as identifiers. Pass the structured fields verbatim as user data.
- [ ] **4. Rerun** the unittest command. Expect all cases to pass without credentials or gateway traffic.
- [ ] **5. Commit** `git add server/app.py server/chat_messages.py server/tests/test_chat.py && git commit -m "Support grounded follow-up requests in Flask"`.

### Task 2: Retain and render live replies with stable source identities

**Files:** Replace the single `reply` flow in `client/src/components/Chat.vue:1-43`. Create `client/src/chat/{document,conversation,requests}.js`, `client/src/components/ReplyContent.js`, `client/playwright.config.js`, `client/tests/{fixture,replies.spec}.js`. Update `client/package.json` and its lockfile.

**Interfaces:** `parseDocument(sourceId, markdown) → {sourceId,nodes,blocks,items}`. Each selectable text block has `{blockId,text,itemId?,groupId?}`. Items and table/list groups are keyed by source ID plus original structural path. `ReplyContent` consumes that document and exposes a scoped `after({anchorId})` slot. `useConversation() → state` owns ordered root records `{id,question,markdown,doc}`. `activeEvidence(doc, dismissedIds, groupId?) → Evidence[]` and `postChat(payload) → Promise<string>` live in `requests.js`. Initialize `dismissedIds` as an empty set.

- [ ] **1. Set up the browser fixture.** From `client/`, run `npm ci && npm install -D @playwright/test && npx playwright install chromium`. Add `"test": "playwright test"` and configure Chromium with a Vite `webServer` on port 5173. In `fixture.js`, read the assignment’s four-row Markdown table and original question from [the brief](../../lecture-21-assignment-3.md). Intercept `**/api/chat`, allow the cross-origin preflight, and expose POST bodies and individually releasable success/error responses. This lets tests finish pending calls in any order.
- [ ] **2. Write** `replies.spec.js`. Send the fixture question, answer with its table and a Markdown paragraph, then ask “Which remaining papers used interviews?” and return a second table. Use a harmless disallowed HTML element in a separate fixture to check sanitization. Pin these assertions.

  ```js
  // 'roots retain their source and scope the main composer'
  expect(posts[0]).toEqual({ text: originalQuestion })
  expect(posts[1]).toMatchObject({ kind: 'reply', originQuestion: originalQuestion })
  expect(posts[1].active.filter(x => x.kind === 'row')).toHaveLength(4)
  await expect(page.getByRole('columnheader', { name: 'Venue' })).toHaveCount(2)
  await expect(page.getByLabel('Which remaining papers used interviews?', {exact:true})).toBeVisible()
  // 'rendering preserves Markdown semantics and refresh starts fresh'
  await expect(page.locator('article iframe')).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('table')).toHaveCount(0)
  ```

- [ ] **3. Run** `npm --prefix client test -- replies.spec.js`. Expect failures on the second POST’s scope, retained tables, and composer label.
- [ ] **4. Implement source indexing and rendering.** Parse the complete Markdown once with marked, sanitize the result with DOMPurify, and walk the sanitized fragment. Assign IDs before inserting controls or filtering. Preserve inline formatting, links, headings, blockquotes, and code. Give each cell a text block, each body row its ordered headers and values, and each list item its own wording and nested items. Use the same source text and original paths for evidence and DOM range mapping. Assign application-owned IDs in the renderer. Render native `table/thead/th[scope=col]/tbody/tr/td`, `ol/ul/li`, and paragraphs.
- [ ] **5. Implement the main composer.** Keep the current standalone label for the first question. Thereafter label the composer with the latest root’s question and build its request from that root’s active evidence in document order. The new question becomes the label when its reply succeeds. Have `postChat` reject network errors, non-success responses, and missing message text. Keep a failed input editable, serialize main sends while pending, and append successful roots. Mount `ReplyContent` in an `article` with the originating question for each root.
- [ ] **6. Rerun** the browser command and `npm --prefix client run build`. Expect passing tests and a successful Vite build.
- [ ] **7. Commit** `git add client/package*.json client/playwright.config.js client/src client/tests/*.js && git commit -m "Retain and index live Markdown replies"`.

### Task 3: Capture a phrase and expand it with mouse, touch, or keyboard

**Files:** Create `client/src/chat/selection.js`, `client/src/components/SelectionActions.vue`, and `client/tests/selection.spec.js`. Modify `ReplyContent.js`, `Chat.vue`, and `conversation.js` at the paths above.

**Interfaces:** A local `Anchor` is `{kind:"phrase",blockId,start,end,quote}` or `{kind:"row"|"item",itemId}`. `captureRange(range, doc) → Anchor|null` reads a browser Range. `resolveTarget(anchor, doc, dismissedIds) → Target|null` reconstructs evidence. `state.selection` holds one anchor. Structural selections and phrase selections in the same row have distinct identities.

- [ ] **1. Write** `selection.spec.js`. Render `Read design fixation. Compare **design** fixation again.` in a cell. Select the second occurrence backwards across the inline boundary, copy using the platform shortcut with Chromium clipboard permission, and expand. Repeat expansion on bullet and numbered items via keyboard. For a stale anchor use the real resolver with the saved offsets and a mismatching source quote.

  ```js
  // 'copy and expand the second occurrence'
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('design fixation')
  expect(posts).toHaveLength(1) // only the root request, including after expansion
  // 'resolve an occurrence by offset'
  expect(target).toMatchObject({start:30, end:45, quote:'design fixation', sentenceStart:22, sentence:'Compare design fixation again.'})
  expect(resolveTarget({...anchor, quote:'different'}, doc, new Set())).toBeNull()
  // 'keyboard expansion targets the focused list item'
  await expect(page.getByRole('button', {name:'Use whole item'})).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(selectedReference).toHaveText(fullItemWording)
  ```

- [ ] **2. Run** `npm --prefix client test -- selection.spec.js`. Expect missing selection controls and resolver.
- [ ] **3. Implement** the two functions and bind document `selectionchange` to selectable source text, including touch-handle adjustments. Measure ordered endpoints across text nodes, then verify the saved slice on resolution. Extract the sentence containing those offsets (the enclosing sentences if the range crosses a sentence boundary). Capture the source before a toolbar or composer takes focus. For a range spanning multiple cells of one row, still offer whole-row expansion. Leave unrelated multi-item ranges available for native copy.
- [ ] **4. Implement local controls.** Offer **Use whole row** or **Use whole item** on the enclosing unit. Display the selected quote or item label while controls have focus. Paint the range using non-interactive rectangles from `Range.getClientRects()`, updating on layout changes, or style the selected structural item. Leave source text nodes in place during native selection. Provide a focus-revealed **Select text** button on each block that opens a read-only textarea of its exact text. Map keyboard selections from `selectionStart/selectionEnd` to the same anchor. A new selection replaces the previous highlight. A failed resolution asks the reader to reselect.
- [ ] **5. Rerun** the selection suite. Verify native clipboard contents, local-only request count, row highlight, and item expansion for both list types.
- [ ] **6. Commit** `git add client/src client/tests/selection.spec.js && git commit -m "Capture exact passages and expand selections locally"`.

### Task 4: Send commands and keep their answers in flat, inline exchanges

**Files:** Create `client/src/components/ExchangePanel.vue` and `client/tests/exchanges.spec.js`. Modify `conversation.js`, `requests.js`, `ReplyContent.js`, `SelectionActions.vue`, and `Chat.vue`.

**Interfaces:** `buildSelectionRequest(state, anchor, action, question?, includeGroup = false) → payload|null` resolves the current target. `state.sendFollowUp(anchor, action, question?, includeGroup = false) → Promise<void>` reserves a turn. `state.retry(turnId) → Promise<void>` rebuilds its request. Each exchange stores `{id,origin,anchorId,turns}`, where `origin` is the first local anchor and `anchorId` locates its display slot. Each turn stores `{id,anchor,action,question,includeGroup,status,markdown,doc}`. Index each answer document by its producing turn. The only expanded panel is `state.expandedExchangeId`.

- [ ] **1. Write** `exchanges.spec.js`. Use the repeated-phrase fixture for two exchanges under one row, and the assignment table for **More details** and **Ask a question**. Paste a two-line question with an excerpt and URL. Select “They” in that answer after creating a newer turn. Count POSTs before Send and before reopening.

  ```js
  // 'commands bind to the occurrence and custom questions wait for Send'
  expect(explainBody).toMatchObject({action:'Explain', target:{start:30,end:45}})
  expect(detailsBody.target.cells[1]).toEqual({label:'Venue',value:'VIS 2021'})
  expect(posts.length).toBe(countBeforeOpeningComposer)
  await expect(openPanel.locator('xpath=ancestor::td[1]')).toHaveAttribute('colspan','3')
  // 'answer selections use their producing turn'
  expect(nextBody.parent).toEqual({origin:firstBody.target, question:pastedQuestion})
  expect(nextBody.target).toMatchObject({quote:'They',sentence:'They interviewed 15 practitioners.'})
  expect(JSON.stringify(nextBody)).not.toContain(siblingExcerpt)
  // 'reselecting an occurrence reopens its saved sequence'
  expect(posts.length).toBe(countBeforeReopening)
  await expect(openPanel.getByText(pastedQuestion, {exact:true})).toBeVisible()
  ```

- [ ] **2. Run** `npm --prefix client test -- exchanges.spec.js`. Expect missing command buttons and panels.
- [ ] **3. Wire the commands.** **Explain** sends a phrase and **More details** sends a whole item immediately. **Ask a question** opens a multiline composer with the saved target visible. Send preserves the entered text, including pasted newlines and URLs. Resolve the anchor before every send or retry and show a reselection prompt for an unresolved target. For explicit references such as “remaining papers”, “other rows”, or “compare these items”, include active evidence from the originating table/list, falling back to the originating reply for prose. An optional **Include surrounding items** checkbox sets `includeGroup` for other wording. Ordinary single-target questions omit `active`.
- [ ] **4. Implement exchange identity and delivery.** Key the first selection by source plus item ID or block/offsets. Reselecting it reveals its saved exchange locally. An answer selection inherits its originating exchange and points to the exact producing turn. Insert a pending turn in send order and settle by captured turn ID. Keep failed questions and their target for Retry in that slot. Opening or sending at another source collapses the previous exchange. Completion only updates the reserved turn and a persistent polite live region.
- [ ] **5. Render** an expand/collapse button per exchange labelled by the selected words or first question, with `aria-expanded`. Use an adjacent `tr > td[colspan]` after a source row, a panel inside its owning `li` after its text, or a sibling after a prose block. Keep the root row visible. Render answers through `ReplyContent`. Select inside them to append to the original flat sequence. Check DOM placement, order, one expanded panel, sanitized answer markup, and focus on the reader’s current control during delayed delivery.
- [ ] **6. Rerun** the exchange suite. Expect all tests to pass, including reopening either phrase exchange without a POST.
- [ ] **7. Commit** `git add client/src client/tests/exchanges.spec.js && git commit -m "Keep selected follow-ups in inline exchanges"`.

### Task 5: Dismiss one item and rebuild evidence on Send and Retry

**Files:** Modify `document.js`, `conversation.js`, `requests.js`, `SelectionActions.vue`, `ReplyContent.js`, and `ExchangePanel.vue`. Create `client/tests/dismissal.spec.js`.

**Interfaces:** `state.setDismissed(itemId, dismissed) → void`. Both `resolveTarget` at dispatch and `activeEvidence` consult current eligibility, including dismissed ancestors. Preserve original document IDs and stored turns across Undo.

- [ ] **1. Write** `dismissal.spec.js`. Hold a request on paper A, dismiss A, focus B’s composer, and release A’s answer. Reopen A after Undo. Separately, fail an older table’s “remaining papers” request, create a newer root with the same title, dismiss a sibling in the older table, and Retry. For the main composer comparison, fail the first scoped POST so the same root is latest on both sends, undo, then repeat the question. Also run both successful comparisons by selecting a surviving row in the original table.

  ```js
  // 'late answer survives dismissal and leaves the reader in place'
  await expect(currentComposer).toBeFocused()
  await expect(stub.getByRole('button', {name:'Undo'})).toBeVisible()
  expect(await currentSource.boundingBox()).toMatchObject({y: readingPositionBeforeDelivery})
  // 'retry rebuilds the original scope and retains the draft'
  expect(retryBody.question).toBe(failedBody.question)
  expect(retryBody.originQuestion).toBe(olderQuestion)
  expect(retryBody.active.map(x => x.itemId)).toEqual(remainingOlderRowIds)
  // 'main scope follows dismissal and Undo'
  expect(JSON.stringify(whileDismissed)).not.toContain(uniqueDismissedTitle)
  expect(JSON.stringify(whileDismissed)).not.toContain(privateExchangeExcerpt)
  expect(afterUndo.active.filter(x => x.kind === 'row')).toHaveLength(4)
  ```

- [ ] **2. Run** `npm --prefix client test -- dismissal.spec.js`. Expect **Not relevant** and **Undo** to be missing.
- [ ] **3. Implement** dismissal on whole rows and list items. Replace only that item with its title or identifying wording, excluded status, and **Undo**. Hide its saved exchanges and clear its current selection. Retain pending turn ownership. Undo restores the source and its exchange controls. Traverse active source units when serializing rows, list wording, phrase owners, and wider context; exclude dismissed descendants from a parent’s text. Construct payloads from the named fields so full Markdown, stubs, and unrelated exchange history cannot reintroduce dismissed content. Rebuild on each retry and preserve the original turn order.
- [ ] **4. Rerun** the dismissal and exchange suites. Check the sibling paper on the same topic remains eligible, nested dismissed list wording is absent from the parent’s evidence, Undo exposes the saved answer, and retry produces a single completed turn.
- [ ] **5. Commit** `git add client/src client/tests/dismissal.spec.js && git commit -m "Apply reversible item dismissal to outgoing evidence"`.

### Task 6: Preview a drawn passage and evaluate the reading workflow

**Files:** Create `client/src/components/DrawSelection.vue` and `client/tests/drawing.spec.js`. Modify `Chat.vue` and `selection.js`.

**Interfaces:** `anchorFromStroke(points, sourceElement, doc) → Anchor|null` accepts viewport coordinates. The component emits the Task 3 anchor through the same selection path as native dragging.

- [ ] **1. Write** `drawing.spec.js`. Circle “design fixation” using its browser text rectangles, redraw around a whole row, then send and move to another passage before releasing the answer. Exercise mouse and pen, a stroke spanning unrelated blocks, pointer cancellation, and touch. Toggle draw mode off and select normally.

  ```js
  // 'circle previews and redraw replaces the target'
  await expect(selectedQuote).toHaveText('design fixation')
  // After redrawing around all cells
  await expect(page.getByRole('button', {name:'More details'})).toBeVisible()
  expect(posts).toHaveLength(1)
  // 'ambiguous or cancelled strokes issue no command'
  expect(posts.length).toBe(beforeStroke)
  await expect(page.getByRole('button', {name:'Undo'})).toHaveCount(0)
  // 'ordinary selection works after drawing'
  expect(await page.evaluate(() => getSelection().toString())).toBe('design fixation')
  ```

- [ ] **2. Run** `npm --prefix client test -- drawing.spec.js`. Expect missing draw mode.
- [ ] **3. Implement** an `aria-pressed` toggle and pointer capture only for mouse/pen strokes in draw mode. Draw a temporary SVG polyline. A loop closes when its endpoints are within 25% of its longest side. Hit-test word-rectangle centers inside the polygon. If they cover exactly one complete row or list item, select the item. For a contiguous run in one block, resolve the first-to-last offsets. Empty, open, or ambiguous loops clear the preview and invite another try. Cancel safely on pointer cancellation or mode exit. Touch keeps native text selection and scrolling. A valid loop only previews a target.
- [ ] **4. Run the full checks.** Run `npm --prefix client test`, `npm --prefix client run build`, and `(cd server && python -m unittest discover -s tests -v)`. Expect all to exit zero.
- [ ] **5. Evaluate factual support.** Start Flask and Vite as in the [README](../../../README.md). Seed only the first reply with the assignment table using the Task 2 fixture, then route requests to the live model. On the VIS 2021 row alone, ask for participant count (15) and recruitment (unspecified). Ask about recruitment again with a clearly labelled test excerpt, “We recruited through a mailing list,” and `https://example.org/study`. Check the answer against the supplied passage and attribution.
- [ ] **6. Run the reading comparison.** Reset to the seeded table for each matched trial. In the inline condition include the surrounding items. In the main composer quote the same target and use the same model, question, active table, and excerpt. Select words in the answer, ask again, and resume reading at the next row with keyboard and touch. Record paper identity and factual support separately, extra prompts, accidental activations during copying, and time from answering to resuming comparison. Report live observations alongside the deterministic test results.
- [ ] **7. Commit** `git add client/src client/tests/drawing.spec.js && git commit -m "Preview drawn passages before asking a follow-up"`. Integrate the completed work by fetching origin, merging locally into `main`, and pushing `main` to `origin` in the same motion.
