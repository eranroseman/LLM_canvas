# Selectable responses reading trial

On December 3, 2026, Chromium loaded the [assignment’s four-paper table](../../lecture-21-assignment-3.md) into a fresh conversation for each condition. The initial table was seeded for repeatability. Subsequent questions went through Flask to Kilo’s configured `deepseek/deepseek-v4-flash` model.

## Answers from the selected row

| Supplied evidence | Question | Observed answer |
|---|---|---|
| VIS 2021 row | How many practitioners took part? | 15 practitioners. |
| Same row | How were participants recruited? | The row gives no recruitment method. |
| Same row plus the synthetic excerpt “We recruited through a mailing list.” | How were participants recruited? | A mailing list, attributed to the supplied excerpt with its example.org source URL. |

The mailing-list sentence and its URL were test inputs. The assignment establishes the participant count.

## Inline exchange and quoted main question

One matched pair used the same question, source row, four active rows, model, and synthetic excerpt. The inline condition expanded the row and included its surrounding items. The main-composer condition quoted the row with its column labels. Both arms then asked about “mailing list” in the answer.

| Observation | Inline exchange | Quoted main question |
|---|---|---|
| Paper identity | Correct VIS 2021 paper | Correct VIS 2021 paper |
| Factual support | Attributed recruitment to the excerpt | Attributed recruitment to the excerpt |
| Follow-up about the excerpt | Returned its supplied URL | Returned its supplied URL |
| Extra prompts needed | 0 | 0 |
| Accidental requests when copying “design fixation” | 0 | 0 |
| Automated return to the next row after the first answer | 77 ms | 99 ms |
| Automated return after the follow-up | 63 ms | 54 ms |

The intervals run from receipt of the response to rendering and scrolling the next paper into view. Human reading speed and a comparative usability advantage cannot be inferred from this automation run.

## Keyboard and touch

Keyboard traversal selected a source cell, expanded the row, and sent a question. Returning by keyboard exposed a focus issue when the next source was below the viewport. The fix scrolls the source block into view and updates toolbar visibility before focusing the passage editor. A Chromium regression test tabbed to a source button, placed its cell below the viewport, pressed Enter and Control+A, and verified the focused editor and selected quotation. The disclosure now uses the first line of a multiline question, while the expanded turn keeps the full excerpt and URL. In Pixel 7 emulation, touch taps expanded the selected row, submitted the question, and returned to the table with zero unintended requests. Desktop Chromium’s mobile emulation required the harness to supply the initial text range. Native touch handles and clipboard behavior on a physical phone are still unverified.
