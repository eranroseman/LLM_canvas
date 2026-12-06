# Selectable chat responses — first prototype

**Design for review · December 3, 2026**

A reader comparing papers in a chat reply should be able to ask about one paper, inspect the answer, and resume reading at the same row. The prototype works on live Markdown replies. The paper table in the assignment provides a repeatable example for evaluation. [Project brief](../../lecture-21-assignment-3.md) · [Research survey](../../research/2026-12-01-selectable-llm-responses-survey.md) · [Domain glossary](../../../GLOSSARY.md)

## A reader’s first follow-up

The reader drags across *design fixation* in a table cell. They can copy those words, explain the phrase, or expand the selection to the whole paper row. They choose the row, then **Ask a question**, and type “How many practitioners took part?” The row itself supplies the answer.

```text
Paper                                  Venue      Key contribution
Fixation and Creativity in Data …      VIS 2021   Interviews with 15 practitioners
  ▾ How many practitioners took part?
    The authors interviewed 15 practitioners.
How Visualization Designers …          CHI 2025   Examines sources of inspiration …
```

The question and answer occupy space beneath the row. The paper title and contribution stay visible. The sketch uses shortened titles for space.

## Selection and commands

Only one target is selected at a time. The next selection replaces it. Selecting, expanding a selection, and copying are local actions. The reader chooses a command to send a request.

| What the reader does | What happens |
|---|---|
| Drags across words | Native text selection captures that exact occurrence. **Explain** sends immediately. **Ask a question** opens a composer showing the selected quote and waits for Send. |
| Chooses **Use whole row** or **Use whole item** | The highlight expands to the enclosing table row or bullet/numbered item. Offer the action when the selection falls within that unit. **More details** sends immediately. **Ask a question** and **Not relevant** act on the highlighted item. |
| Turns on **Draw to select** | A mouse or pen circle previews the passage it captured. The reader can inspect the highlight, choose an action, or redraw. Turning the mode off restores ordinary dragging. |
| Selects words inside a follow-up answer | The new question targets those words. Its turn appears next in the exchange beneath the original source. |

Keep a visible reference to the target while the composer has focus. Preserve native copying, offer the selection actions by keyboard, and keep the table’s headers associated with its cells. When an answer arrives, announce its availability and let a reader who has moved on keep their place.

## Exchanges and dismissal

A question about a new target opens an exchange beneath its source row, list item, or paragraph. Only one exchange is expanded at a time. Opening another collapses the previous one. Reopening shows its saved turns. Follow-ups on answers form one flat sequence there, even when successive questions select different words.

For the prototype, identify each exchange by the original selection. Two different phrases in the same source row can each have an exchange beneath that row, labelled by the selected words or first question. Selecting the same occurrence again leads back to its exchange.

**Not relevant** replaces one item with a stub identifying what was dismissed and offering **Undo**. Later requests in this conversation omit the item. Undo restores it for future requests. Other papers on the same topic stay eligible. This controls what the application sends. A model can still generate a mention independently. [Dismissal decision](../../adr/0002-scope-dismissal-to-one-item.md)

## What the model receives

Every selected follow-up includes the originating question, the requested action or custom question, and the exact target. For a row, pair each value with its column label. For a list item, include its wording. For a phrase, include its containing sentence and identify the selected occurrence. Include wider material when the reader explicitly refers to it, such as the remaining rows of the same table. Assemble that context from active items before sending. [Evidence decision](../../adr/0001-answer-from-available-evidence.md)

### Approaches to supplying evidence

| Approach | Trade-off |
|---|---|
| **Paste a passage into the question (selected for v1)** | In **Ask a question**, the reader can type their question and paste an excerpt into the same composer. The passage travels with that question and is visible when the turn is reopened. This uses the existing act of asking. |
| Attach a reusable passage to a row | Later questions about the row could reuse the passage automatically. The reader would also need a way to inspect, replace, or remove it. |

If the row reports interviews with 15 practitioners, it supports the participant count. If the reader asks for the interview questions, answer from the available material, including any excerpt they pasted. When the material lacks the questions, say that directly. Preserve a supplied source link when attributing an excerpt. A title or URL alone supplies no evidence about the interview protocol. Automatic paper lookup and reusable attachments are outside this first version.

## Fit with the current app

The Vue client currently replaces a single rendered reply after each request. Flask accepts `{text}` and returns `{message}` from the configured model. Extend that flow to retain the originating Markdown and to distinguish a normal chat turn from a selected follow-up. Continue sanitizing model output after rendering Markdown. [Chat client](../../../client/src/components/Chat.vue) · [Flask endpoint](../../../server/app.py)

**Proposed implementation defaults for review**

- Keep the conversation in memory in the current tab. A refresh starts fresh. Keep root replies, their exchanges, and dismissed items together for the lifetime of that conversation.
- Give each reply and structural item a stable identity. Record text selections with their source block, position, and quote so identical words can be distinguished after rendering again. A pending request keeps its target. If the reader moves on, save the result there without reopening the exchange or restoring a dismissed item. On failure, retain the draft for retry using the current dismissals. If the saved target cannot be identified, ask the reader to reselect it.
- Keep Flask stateless. The client supplies the selection and relevant active content. Flask constructs the model request. Preserve the existing plain-text request for a standalone question. Keep a dismissed item’s saved exchanges available for Undo and omit them from later model context while the item is dismissed.
- Scope the main composer to the latest top-level reply in the current conversation and show the originating question as its label. “Which remaining papers used interviews?” there uses that reply’s active items. To ask about an older table, select an item in that table and ask about the remaining rows. This keeps the source visible when two replies contain similar tables.
- For a question about words inside an answer, send the original selection that identifies the exchange, the question that produced the selected answer, and the new quote with its sentence. For example, selecting “they” in “They interviewed 15 practitioners” retains the identity of the paper being discussed. The preceding question travels as entered, including a pasted excerpt if present. A separate exchange on the same row uses the evidence supplied for that exchange.
- The builder can choose the component boundaries, request field names, highlight and stroke geometry, and keyboard bindings. A circle with no clear passage should invite the reader to try again. It should never trigger a request or dismissal by itself.

## Acceptance and evaluation

| Try this | Expected observation |
|---|---|
| Select the second occurrence of a phrase, copy it, then choose **Explain**. | Copy preserves the exact words. Only Explain issues a request. The request identifies the second occurrence and includes its sentence. |
| Select a few words in a paper row and in a numbered item. Expand each selection. | The highlight shows the full row or item. The row request includes the right header–value pairs. A custom question waits for Send. |
| Circle a passage. Move to a different passage while its answer is pending. | The circle previews its target. Once requested, the answer arrives at the original target without taking focus from the reader. |
| Ask about recruitment with only the example row, then ask again with an excerpt that answers the question. | The first answer identifies the missing detail. The second can use the supplied excerpt. Score the paper identity and the factual support separately. |
| Select words in that answer and ask again. Open a different exchange and return. | The follow-up stays with the first paper. Reopening restores the turns in order without another model call. |
| Dismiss a row, ask about the remaining papers, undo, and repeat the question. | Inspect both outgoing requests. The first omits the dismissed row and its exchange. After Undo the row is eligible again. |

For a reading comparison, use the same paper table, model, and evidence with both the prototype and a quoted selection in the main chat composer. Record wrong-target answers, extra prompts, accidental activation during copying, and time to resume comparing papers. Repeat the selection-and-return task with a keyboard and with touch. The central success criterion is that the reader gets a supported answer about the intended passage and can find their place again.
